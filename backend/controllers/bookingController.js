const Booking = require('../models/Booking');
const Salon = require('../models/Salon');
const PlatformSettings = require('../models/PlatformSettings');
const { sendPushNotification } = require('../config/firebase');
const { identify } = require('../middlewares/accessControl');

// ── Who may see / change a booking ──
// admin → any; salon partner → its own salon's bookings; customer → their own bookings
const bookingAccess = (req, booking) => {
    const a = identify(req);
    if (a.admin) return 'admin';
    if (a.salonId && String(booking.salonId) === a.salonId) return 'salon';
    if (a.customerId && String(booking.customerId) === a.customerId) return 'customer';
    return null;
};
// Once a booking is finished it can't be moved back (stops Completed ↔ Cancelled wallet tricks)
const FINAL_STATUSES = ['Completed', 'Cancelled', 'No Show', 'No-Show', 'Refunded'];

// ── Online payment check: the Razorpay payment must be real, successful, unused and cover the bill ──
// → { ok: true } | { ok: false, message } | { ok: null } (Razorpay unreachable → save as payment Pending)
const verifyOnlinePayment = async (paymentId, finalPaid) => {
    if (!paymentId || typeof paymentId !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(paymentId)) {
        return { ok: false, message: 'Payment could not be verified. If money was deducted, please contact support.' };
    }
    const used = await Booking.exists({ transactionId: paymentId });
    if (used) return { ok: false, message: 'This payment is already used for another booking.' };
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return { ok: null };
    try {
        const Razorpay = require('razorpay');
        const rz = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
        const p = await rz.payments.fetch(paymentId);
        const paidEnough = Number(p.amount) >= Math.round((Number(finalPaid) || 0) * 100) - 100; // ₹1 rounding margin
        if (['captured', 'authorized'].includes(p.status) && p.currency === 'INR' && paidEnough) return { ok: true };
        return { ok: false, message: 'Payment could not be verified. If money was deducted, please contact support.' };
    } catch (e) {
        const code = e && (e.statusCode || (e.error && e.error.code));
        if (code === 400 || code === 404 || code === 'BAD_REQUEST_ERROR') {
            return { ok: false, message: 'Payment could not be verified. If money was deducted, please contact support.' };
        }
        console.error('[Booking] Razorpay payment check unavailable:', e && (e.message || e.error || e));
        return { ok: null };
    }
};

// ── Stylist time helpers (same rules as frontend shared/lib/availability.js) ──
const NON_BLOCKING_STATUSES = ['Cancelled', 'No Show', 'Refunded'];
// "11:00 AM" → 660; anything else → null
const clockToMinutes = (clock) => {
    const m = String(clock || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!m) return null;
    let h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (/pm/i.test(m[3]) && h !== 12) h += 12;
    if (/am/i.test(m[3]) && h === 12) h = 0;
    return h * 60 + min;
};
// "30" / "1 hr 15 mins" / 45 → minutes
const durationToMinutes = (input) => {
    if (typeof input === 'number' && input > 0) return input;
    const str = String(input || '').toLowerCase();
    const hr = str.match(/(\d+)\s*hr/);
    const mn = str.match(/(\d+)\s*min/);
    if (!hr && !mn) { const bare = str.match(/(\d+)/); return bare ? parseInt(bare[1], 10) : 30; }
    return (hr ? parseInt(hr[1], 10) * 60 : 0) + (mn ? parseInt(mn[1], 10) : 0);
};
// Scheduled booking whose date + time (India time) has already passed → true. Instant / unparsable → false.
const isPastIndiaSlot = (dateKeyStr, clock) => {
    const mins = clockToMinutes(clock);
    const d = String(dateKeyStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (mins === null || !d) return false;
    const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+5:30
    const startUtc = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Math.floor(mins / 60), mins % 60) - IST_OFFSET_MS;
    return startUtc <= Date.now();
};
const bookingDurationMinutes = (b) =>
    (b.services || []).reduce((sum, s) => sum + durationToMinutes(s.duration) * (Number(s.quantity) || 1), 0) || 30;

// Helper to safely get Socket.IO instance
const getSocketIO = () => {
    try {
        return require('../socket').getIO();
    } catch (e) {
        return null;
    }
};

// Helper to send FCM notifications to salon and admin
const notifyBookingFCM = async ({ salonId, title, body, data }) => {
    try {
        const tokens = new Set();

        // 1. Fetch salon tokens
        if (salonId) {
            const salon = await Salon.findById(salonId).select('fcmtoken fcmtokenweb');
            if (salon) {
                if (salon.fcmtokenweb) tokens.add(salon.fcmtokenweb);
                if (salon.fcmtoken) tokens.add(salon.fcmtoken);
            }
        }

        // 2. Fetch admin tokens
        const settings = await PlatformSettings.findOne().select('adminFcmTokens');
        if (settings && Array.isArray(settings.adminFcmTokens)) {
            settings.adminFcmTokens.forEach(t => {
                if (t && typeof t === 'string') tokens.add(t);
            });
        }

        if (tokens.size === 0) {
            console.log('[FCM] No tokens registered for salon or admin.');
            return;
        }

        // Send push notification to all collected tokens
        for (const token of tokens) {
            await sendPushNotification(token, title, body, data);
        }
    } catch (err) {
        console.error('[FCM] notifyBookingFCM error:', err.message);
    }
};

// Recalculate the bill from DB (service price + live offers + coupon) and compare with
// what the customer's app sent. Rejects any booking that tries to pay less than allowed.
// stylistPicked = customer chose a real, active stylist of this salon (→ Stylist fee from Platform Settings)
const verifyBookingPrices = async (data, { stylistPicked = false } = {}) => {
    const mongoose = require('mongoose');
    const Service = require('../models/Service');
    const Coupon = require('../models/Coupon');
    const { loadLiveOffersForSalon, bestOfferSplit } = require('../utils/offerPricing');
    const REFRESH = 'Prices have changed. Please refresh your cart and try again.';
    const TOL = 1; // ₹1 rounding tolerance

    const items = Array.isArray(data.services) ? data.services : [];
    if (!data.salonId || !mongoose.Types.ObjectId.isValid(String(data.salonId))) {
        return { ok: false, message: 'Invalid salon for this booking.' };
    }
    if (items.length === 0) return { ok: false, message: 'Your cart is empty.' };

    const offers = await loadLiveOffersForSalon(String(data.salonId));

    // 1) Every service: real DB price (+ best live offer) must match what the app sent
    let subtotal = 0;
    let offerCashback = 0; // wallet half of the offers (credited when the booking is Completed)
    for (const item of items) {
        const qty = Math.max(1, Math.min(10, Math.round(Number(item.quantity) || 1)));
        if (!mongoose.Types.ObjectId.isValid(String(item.id))) {
            return { ok: false, message: `"${item.name || 'A service'}" is no longer available. ${REFRESH}` };
        }
        const svc = await Service.findById(item.id).lean();
        if (!svc || String(svc.salonId) !== String(data.salonId) || svc.isActive === false) {
            return { ok: false, message: `"${item.name || 'A service'}" is no longer available. ${REFRESH}` };
        }
        const { price: serverPrice, cashback } = bestOfferSplit(svc, offers);
        if (Math.abs(Number(item.price) - serverPrice) > TOL) {
            return { ok: false, message: `Price of "${svc.title}" is ₹${serverPrice} now. ${REFRESH}` };
        }
        subtotal += serverPrice * qty;
        offerCashback += cashback * qty;
    }

    // 2) Bill total must match the server's total
    if (Math.abs(Number(data.totalAmount) - subtotal) > TOL) {
        return { ok: false, message: REFRESH };
    }

    // 3) Coupon: must be real & active, and discount can't exceed what it allows
    const discount = Math.max(0, Number(data.discountAmount) || 0);
    let allowedDiscount = 0;
    if (data.couponApplied) {
        const code = String(data.couponApplied).trim();
        const coupon = await Coupon.findOne({ code: { $regex: `^${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }).lean();
        if (!coupon || coupon.isActive === false || subtotal < (Number(coupon.minOrder) || 0)) {
            return { ok: false, message: 'This coupon is not valid for your cart. Please remove it and try again.' };
        }
        // same formula as the customer app (selectors.computeDiscount)
        if (coupon.discountPercent) allowedDiscount = (subtotal * Number(coupon.discountPercent)) / 100;
        else if (coupon.flatDiscount) allowedDiscount = Math.min(Number(coupon.flatDiscount), subtotal);
    }
    if (discount > allowedDiscount + TOL) {
        return { ok: false, message: 'Discount is not valid for this booking. Please refresh and try again.' };
    }

    // 4) Booking rewards from Platform Settings (admin-controlled; 0 = off)
    const PlatformSettings = require('../models/PlatformSettings');
    const Customer = require('../models/Customer');
    const s = (await PlatformSettings.findOne().lean()) || {};
    const pct = (v, d) => (v === undefined || v === null || Number.isNaN(Number(v)) ? d : Math.max(0, Number(v)));
    const instantPct = 0; // Instant discount removed — not applied on bookings (same as customer app)
    const cashbackPct = pct(s.walletCashbackPercent, 20);
    const redeemPct = pct(s.walletRedeemPercent, 50);
    const instantDiscount = Math.round((subtotal * instantPct) / 100);
    // platform cashback + wallet half of the offers
    const walletCashback = Math.round((subtotal * cashbackPct) / 100) + offerCashback;
    // Booking must belong to a real customer in DB (so wallet / cashback reach the right account)
    const cust = mongoose.Types.ObjectId.isValid(String(data.customerId))
        ? await Customer.findById(data.customerId).select('wallet_balance is_elite').lean()
        : null;
    if (!cust) {
        return { ok: false, message: 'Please login or sign up first to confirm your booking.' };
    }
    const walletBalance = Number(cust.wallet_balance) || 0;
    const maxRedeem = Math.min(Math.round((walletBalance * redeemPct) / 100), Math.max(0, subtotal - instantDiscount - allowedDiscount));
    const walletRedeemed = Math.max(0, Math.min(Number(data.walletRedeemed) || 0, maxRedeem));

    // 5) Amount paid can't be lower than the full bill — same formula as the customer app (CustomerContext.cartSummary):
    //    total − coupon − wallet used + convenience fee (0 for Elite) + Safety & Hygiene fee
    //    + Stylist fee (only when a specific stylist was picked) + GST on (total − coupon)
    const safetyHygieneFee = Math.max(0, Number(s.safetyHygieneFee) || 0);
    const stylistFee = stylistPicked ? Math.max(0, Number(s.stylistFee) || 0) : 0;
    const convenienceFee = cust.is_elite ? 0 : Math.max(0, Number(s.convenienceFee) || 0);
    const couponUsed = Math.min(discount, allowedDiscount);
    const taxAmount = Math.round((Math.max(0, subtotal - couponUsed) * (Number(s.taxRatePercent) || 0)) / 100);
    const minPayable = Math.max(0, subtotal - instantDiscount - couponUsed - walletRedeemed + convenienceFee + safetyHygieneFee + stylistFee) + taxAmount;
    if (Number(data.finalPaid) < minPayable - TOL) {
        return { ok: false, message: REFRESH };
    }

    return { ok: true, rewards: { instantDiscount, walletRedeemed, walletCashback, stylistFee } };
};

// Walk-in seated by the salon at the counter. Paid at the salon, so: the service's own menu
// price from DB (customer-app offers, platform fees, wallet & cashback are for app bookings
// only), never linked to a customer account, chair/stylist must belong to this salon.
const WALKIN_STATUSES = ['Confirmed', 'Checked-In', 'Service Started'];
exports.createWalkInBooking = async (req, res) => {
    try {
        const mongoose = require('mongoose');
        const Service = require('../models/Service');
        const Station = require('../models/Station');
        const Staff = require('../models/Staff');
        const auth = identify(req);
        const salonId = auth.salonId && auth.primary !== 'admin' ? auth.salonId : (req.body.salonId || auth.salonId);
        if (!salonId || !mongoose.Types.ObjectId.isValid(String(salonId))) {
            return res.status(400).json({ success: false, message: 'Invalid salon.' });
        }
        const salon = await Salon.findById(salonId).select('name area').lean();
        if (!salon) return res.status(404).json({ success: false, message: 'Salon not found.' });

        const items = Array.isArray(req.body.services) ? req.body.services : [];
        if (items.length === 0) return res.status(400).json({ success: false, message: 'Please pick a service.' });
        const services = [];
        let total = 0;
        for (const item of items) {
            const sid = String(item.id || item._id || '');
            const svc = mongoose.Types.ObjectId.isValid(sid) ? await Service.findById(sid).lean() : null;
            if (!svc || String(svc.salonId) !== String(salonId) || svc.isActive === false) {
                return res.status(400).json({ success: false, message: `"${item.name || item.title || 'This service'}" is not on your menu any more. Please refresh and try again.` });
            }
            const qty = Math.max(1, Math.min(10, Math.round(Number(item.quantity) || 1)));
            const price = Math.max(0, Number(svc.price) || 0);
            services.push({ id: String(svc._id), name: svc.title, price, quantity: qty, duration: svc.duration });
            total += price * qty;
        }

        let stationId = null;
        let stationStaff = null; // stylist assigned to the chosen chair
        if (req.body.stationId) {
            const st = mongoose.Types.ObjectId.isValid(String(req.body.stationId))
                ? await Station.findOne({ _id: req.body.stationId, salonId }).select('_id staffId').lean() : null;
            if (!st) return res.status(400).json({ success: false, message: 'That chair is not in your salon. Please refresh and try again.' });
            stationId = String(st._id);
            stationStaff = st.staffId ? String(st.staffId) : null;
        }
        let staffId = null, staffName = null;
        const wantStaff = req.body.staffId || stationStaff;
        if (wantStaff && mongoose.Types.ObjectId.isValid(String(wantStaff))) {
            const sf = await Staff.findOne({ _id: wantStaff, salonId, isActive: { $ne: false } }).select('name').lean();
            if (sf) { staffId = String(sf._id); staffName = sf.name; }
        }

        const count = await Booking.countDocuments();
        const booking = new Booking({
            _id: `IT-${220000 + count + 1}`,
            customerId: 'walk-in', // not a customer account (no wallet / cashback)
            customerName: String(req.body.customerName || 'Walk-In Guest').slice(0, 80),
            customerPhone: String(req.body.customerPhone || '').slice(0, 20),
            salonId: String(salonId),
            salonName: salon.name,
            address: salon.area,
            bookingMode: 'Instant',
            status: WALKIN_STATUSES.includes(req.body.status) ? req.body.status : 'Service Started',
            dateKey: req.body.dateKey,
            time: req.body.time,
            services,
            totalAmount: total,
            discountAmount: 0,
            finalPaid: total,
            paymentMethod: String(req.body.paymentMethod || 'Pay at Salon (Cash)').slice(0, 60),
            paymentStatus: 'Pending',
            notes: String(req.body.notes || 'Direct walk-in customer').slice(0, 500),
            stationId,
            staffId,
            staffName
        });
        const saved = await booking.save();
        const io = getSocketIO();
        if (io) io.emit('booking_created', saved);
        res.status(201).json({ success: true, data: saved });
    } catch (error) {
        console.error('Error creating walk-in booking:', error);
        res.status(500).json({ success: false, message: 'Could not create walk-in booking. Please try again.' });
    }
};

exports.createBooking = async (req, res) => {
    try {
        const bookingData = { ...req.body };

        // The booking always belongs to the logged-in customer (never an id sent by the app)
        bookingData.customerId = identify(req).customerId;
        // A new booking starts as Pending (scheduled: waits for the salon to confirm a time)
        // or Confirmed (instant seat) — never as Completed etc.
        bookingData.status = bookingData.bookingMode === 'Instant' ? 'Confirmed' : 'Pending';
        // Extra times the customer is OK with (same day, max 2, valid & not already passed)
        bookingData.altTimes = bookingData.bookingMode === 'Instant' ? [] : [...new Set((Array.isArray(bookingData.altTimes) ? bookingData.altTimes : [])
            .map((t) => String(t || '').trim())
            .filter((t) => clockToMinutes(t) !== null && t !== bookingData.time && !isPastIndiaSlot(bookingData.dateKey, t)))].slice(0, 2);

        // A time slot that has already passed can never be booked (e.g. an old saved "10:30 AM" reused later)
        if (bookingData.bookingMode !== 'Instant' && isPastIndiaSlot(bookingData.dateKey, bookingData.time)) {
            return res.status(409).json({ success: false, code: 'SLOT_PASSED', message: 'This time has already passed. Please pick a new slot.' });
        }

        // Stylist picked at checkout: must be an active staff of THIS salon; name always from DB
        let staffId = null;
        let staffName = null;
        if (bookingData.staffId && require('mongoose').Types.ObjectId.isValid(String(bookingData.staffId))) {
            const Staff = require('../models/Staff');
            const st = await Staff.findOne({ _id: bookingData.staffId, salonId: bookingData.salonId, isActive: { $ne: false } }).select('name').lean();
            if (st) {
                staffId = String(st._id);
                staffName = st.name;
            }
        }

        // ── Server-side price check: never trust prices sent by the customer's app ──
        const priceCheck = await verifyBookingPrices(bookingData, { stylistPicked: !!staffId });
        if (!priceCheck.ok) {
            return res.status(409).json({ success: false, code: 'PRICE_MISMATCH', message: priceCheck.message });
        }

        // Custom ID generation for "IT-XXXXXX"
        const count = await Booking.countDocuments();
        const customId = `IT-${220000 + count + 1}`; // Start from 220001

        // Picked stylist already booked at this time (scheduled slot) → don't double-book them
        const newStart = clockToMinutes(bookingData.time);
        if (staffId && bookingData.dateKey && newStart !== null) {
            const newEnd = newStart + bookingDurationMinutes(bookingData);
            const sameDay = await Booking.find({
                salonId: String(bookingData.salonId),
                staffId,
                dateKey: bookingData.dateKey,
                status: { $nin: NON_BLOCKING_STATUSES }
            }).select('time services.duration services.quantity').lean();
            const clash = sameDay.some((b) => {
                const s = clockToMinutes(b.time);
                return s !== null && newStart < s + bookingDurationMinutes(b) && s < newEnd;
            });
            if (clash) {
                return res.status(409).json({
                    success: false,
                    code: 'STYLIST_BUSY',
                    message: `${staffName} is already booked at ${bookingData.time}. Please pick another time or stylist.`
                });
            }
        }

        // "Paid online" is only accepted after Razorpay confirms the payment
        if (['Paid', 'Successful'].includes(bookingData.paymentStatus)) {
            const pay = await verifyOnlinePayment(bookingData.transactionId, bookingData.finalPaid);
            if (pay.ok === false) {
                return res.status(402).json({ success: false, code: 'PAYMENT_NOT_VERIFIED', message: pay.message });
            }
            if (pay.ok === null) bookingData.paymentStatus = 'Pending'; // saved, but not counted as paid until checked
        }

        const rewards = priceCheck.rewards || { instantDiscount: 0, walletRedeemed: 0, walletCashback: 0, stylistFee: 0 };
        const booking = new Booking({
            ...bookingData,
            staffId,
            staffName,
            stylistFee: rewards.stylistFee || 0, // server value (DB setting), never the app's
            // server-calculated rewards (never trusted from the app)
            instantDiscount: rewards.instantDiscount,
            walletRedeemed: rewards.walletRedeemed,
            walletCashback: rewards.walletCashback,
            cashbackPending: rewards.walletCashback > 0,
            cashbackCredited: false,
            walletRefunded: false,
            _id: customId // Optional: Use this as _id or keep standard ObjectId and add a custom id field
        });

        const savedBooking = await booking.save();

        // Wallet: only the wallet amount used on this booking is deducted now.
        // Cashback stays pending and is credited when the salon marks the service Completed.
        if (savedBooking.customerId && rewards.walletRedeemed > 0) {
            try {
                const Customer = require('../models/Customer');
                const customerDoc = await Customer.findById(savedBooking.customerId);
                if (customerDoc) {
                    customerDoc.wallet_balance = Math.max(0, (customerDoc.wallet_balance || 0) - rewards.walletRedeemed);
                    await customerDoc.save();
                }
            } catch (walletErr) {
                console.error('Wallet balance update error:', walletErr);
            }
        }

        // 1. Real-time Socket.io Broadcast to Salon & Admin
        const io = getSocketIO();
        if (io) {
            io.emit('booking_created', savedBooking);
        }

        // 2. Real-time Firebase Push Notification
        notifyBookingFCM({
            salonId: savedBooking.salonId,
            title: 'New Booking Received! 🎉',
            body: `${savedBooking.customerName || 'Customer'} booked for ${savedBooking.time || ''} on ${savedBooking.dateKey || ''} (#${savedBooking._id})`,
            data: {
                type: 'BOOKING_CREATED',
                bookingId: String(savedBooking._id),
                salonId: String(savedBooking.salonId || ''),
                sound: 'ringtone',
                tag: `booking-${savedBooking._id}`,
                link: '/salon/bookings'
            }
        });

        res.status(201).json({ success: true, data: savedBooking });
    } catch (error) {
        console.error('Error creating booking:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getAllBookings = async (req, res) => {
    try {
        const bookings = await Booking.find().sort({ createdAt: -1 });
        res.status(200).json({ success: true, data: bookings });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getBookingById = async (req, res) => {
    try {
        const { id } = req.params;
        const booking = await Booking.findById(id);
        if (!booking || !bookingAccess(req, booking)) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }
        res.status(200).json({ success: true, data: booking });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getCustomerBookings = async (req, res) => {
    try {
        const { customerId } = req.params;
        const bookings = await Booking.find({ customerId }).sort({ createdAt: -1 });
        res.status(200).json({ success: true, data: bookings });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// Customer slot picker: when the times one stylist is already booked on a date (no customer details).
// GET /api/bookings/salon/:salonId/staff/:staffId/busy?dateKey=YYYY-MM-DD
exports.getStaffBusy = async (req, res) => {
    try {
        const { salonId, staffId } = req.params;
        const dateKey = String(req.query.dateKey || '');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
            return res.status(400).json({ success: false, message: 'dateKey (YYYY-MM-DD) is required' });
        }
        const list = await Booking.find({
            salonId: String(salonId),
            staffId: String(staffId),
            dateKey,
            status: { $nin: NON_BLOCKING_STATUSES }
        }).select('time bookingMode createdAt services.duration services.quantity').lean();
        res.status(200).json({
            success: true,
            data: list.map((b) => ({
                time: b.time,
                bookingMode: b.bookingMode,
                createdAt: b.createdAt,
                durationMinutes: bookingDurationMinutes(b)
            }))
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getSalonBookings = async (req, res) => {
    try {
        const { salonId } = req.params;
        const bookings = await Booking.find({ salonId }).sort({ createdAt: -1 });
        res.status(200).json({ success: true, data: bookings });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateBookingStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, cancelReason } = req.body;

        const current = await Booking.findById(id).select('status salonId customerId dateKey time altTimes staffId staffName services.duration services.quantity').lean();
        const role = current ? bookingAccess(req, current) : null;
        if (!current || !role) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }
        if (role === 'customer' && status !== 'Cancelled') {
            return res.status(403).json({ success: false, code: 'ILLEGAL_TRANSITION', message: 'You can only cancel your booking.' });
        }
        if (role !== 'admin' && status !== current.status && FINAL_STATUSES.includes(current.status)) {
            return res.status(409).json({ success: false, code: 'ILLEGAL_TRANSITION', message: `This booking is already ${current.status}.` });
        }

        const updateData = { status };
        if (cancelReason) updateData.cancelReason = cancelReason;

        // Salon confirms a waiting (Pending) booking at one of the customer's times
        const confirmingPending = current.status === 'Pending' && status === 'Confirmed';
        if (confirmingPending) {
            const options = [current.time, ...(current.altTimes || [])].filter(Boolean);
            const pickedTime = req.body.time ? String(req.body.time).trim() : current.time;
            if (!options.includes(pickedTime)) {
                return res.status(400).json({ success: false, code: 'INVALID_TIME', message: 'Please pick one of the times the customer asked for.' });
            }
            if (isPastIndiaSlot(current.dateKey, pickedTime)) {
                return res.status(409).json({ success: false, code: 'SLOT_PASSED', message: `${pickedTime} has already passed. Please pick a later time or cancel the booking.` });
            }
            // Picked stylist already booked at the new time → don't double-book them
            const newStart = clockToMinutes(pickedTime);
            if (pickedTime !== current.time && current.staffId && current.dateKey && newStart !== null) {
                const newEnd = newStart + bookingDurationMinutes(current);
                const sameDay = await Booking.find({
                    _id: { $ne: id },
                    salonId: String(current.salonId),
                    staffId: current.staffId,
                    dateKey: current.dateKey,
                    status: { $nin: NON_BLOCKING_STATUSES }
                }).select('time services.duration services.quantity').lean();
                const clash = sameDay.some((b) => {
                    const s = clockToMinutes(b.time);
                    return s !== null && newStart < s + bookingDurationMinutes(b) && s < newEnd;
                });
                if (clash) {
                    return res.status(409).json({ success: false, code: 'STYLIST_BUSY', message: `${current.staffName || 'The stylist'} is already booked at ${pickedTime}. Please pick another time.` });
                }
            }
            updateData.time = pickedTime;
        }

        const booking = await Booking.findByIdAndUpdate(id, updateData, { new: true });

        if (!booking) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }

        // Wallet settlement (each happens only once per booking — flag is set atomically first)
        try {
            const Customer = require('../models/Customer');
            if (status === 'Completed' && Number(booking.walletCashback) > 0 && booking.customerId) {
                const claimed = await Booking.findOneAndUpdate(
                    { _id: id, cashbackPending: true, cashbackCredited: { $ne: true } },
                    { cashbackCredited: true, cashbackPending: false },
                    { new: true }
                );
                if (claimed) {
                    await Customer.updateOne({ _id: booking.customerId }, { $inc: { wallet_balance: Number(booking.walletCashback) } });
                    booking.cashbackCredited = true;
                    booking.cashbackPending = false;
                }
            }
            if ((status === 'Cancelled' || status === 'No-Show' || status === 'No Show') && booking.cashbackPending) {
                // service not taken → pending cashback is dropped
                await Booking.updateOne({ _id: id }, { cashbackPending: false });
                booking.cashbackPending = false;
            }
            if ((status === 'Cancelled' || status === 'No-Show' || status === 'No Show') && Number(booking.walletRedeemed) > 0 && booking.customerId) {
                const claimed = await Booking.findOneAndUpdate(
                    { _id: id, walletRefunded: { $ne: true } },
                    { walletRefunded: true },
                    { new: true }
                );
                if (claimed) {
                    await Customer.updateOne({ _id: booking.customerId }, { $inc: { wallet_balance: Number(booking.walletRedeemed) } });
                    booking.walletRefunded = true;
                }
            }
        } catch (walletErr) {
            console.error('Wallet settlement error:', walletErr);
        }

        const io = getSocketIO();
        if (io) {
            io.emit('booking_updated', booking);
            if (status === 'Cancelled') {
                io.emit('booking_cancelled', booking);
            }
        }

        // Customer's app: push (with sound) once the salon confirms their time
        if (confirmingPending && booking.customerId) {
            try {
                const Customer = require('../models/Customer');
                const cust = await Customer.findById(booking.customerId).select('fcmtoken fcmtokenweb').lean();
                const tokens = [...new Set([cust?.fcmtoken, cust?.fcmtokenweb].filter((t) => t && typeof t === 'string'))];
                for (const token of tokens) {
                    await sendPushNotification(token, 'Booking Confirmed ✅', `${booking.salonName || 'The salon'} confirmed your booking for ${booking.time} on ${booking.dateKey} (#${booking._id})`, {
                        type: 'BOOKING_CONFIRMED',
                        bookingId: String(booking._id),
                        salonId: String(booking.salonId || ''),
                        sound: 'ringtone',
                        tag: `confirm-${booking._id}`,
                        link: '/customer/bookings'
                    });
                }
            } catch (pushErr) {
                console.error('[FCM] customer confirm push error:', pushErr.message);
            }
        }

        if (status === 'Cancelled') {
            notifyBookingFCM({
                salonId: booking.salonId,
                title: 'Booking Cancelled ⚠️',
                body: `Booking #${booking._id} for ${booking.customerName || 'Customer'} has been cancelled.`,
                data: {
                    type: 'BOOKING_CANCELLED',
                    bookingId: String(booking._id),
                    salonId: String(booking.salonId || ''),
                    sound: 'alert',
                    tag: `cancel-${booking._id}`,
                    link: '/salon/bookings'
                }
            });
        }

        res.status(200).json({ success: true, data: booking });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.rescheduleBooking = async (req, res) => {
    try {
        const { id } = req.params;
        const { dateKey, time } = req.body;

        const current = await Booking.findById(id).select('status salonId customerId staffId staffName services.duration services.quantity').lean();
        const role = current ? bookingAccess(req, current) : null;
        if (!current || !role) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }
        if (FINAL_STATUSES.includes(current.status)) {
            return res.status(409).json({ success: false, code: 'ILLEGAL_TRANSITION', message: `This booking is already ${current.status}.` });
        }

        const byCustomer = role === 'customer';
        if (byCustomer) {
            // New time must be real and not already passed
            if (clockToMinutes(time) === null || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))) {
                return res.status(400).json({ success: false, code: 'INVALID_TIME', message: 'Please pick a valid new time.' });
            }
            if (isPastIndiaSlot(dateKey, time)) {
                return res.status(409).json({ success: false, code: 'SLOT_PASSED', message: 'This time has already passed. Please pick a new slot.' });
            }
            // Picked stylist already booked at the new time → don't double-book them
            if (current.staffId) {
                const newStart = clockToMinutes(time);
                const newEnd = newStart + bookingDurationMinutes(current);
                const sameDay = await Booking.find({
                    _id: { $ne: id },
                    salonId: String(current.salonId),
                    staffId: current.staffId,
                    dateKey,
                    status: { $nin: NON_BLOCKING_STATUSES }
                }).select('time services.duration services.quantity').lean();
                const clash = sameDay.some((b) => {
                    const s = clockToMinutes(b.time);
                    return s !== null && newStart < s + bookingDurationMinutes(b) && s < newEnd;
                });
                if (clash) {
                    return res.status(409).json({ success: false, code: 'STYLIST_BUSY', message: `${current.staffName || 'Your stylist'} is already booked at ${time}. Please pick another time.` });
                }
            }
        }

        // Customer changed the time → the salon must confirm the new time again (Pending, up to 3 times like a new booking)
        const altTimes = [...new Set((Array.isArray(req.body.altTimes) ? req.body.altTimes : [])
            .map((t) => String(t || '').trim())
            .filter((t) => clockToMinutes(t) !== null && t !== time && !isPastIndiaSlot(dateKey, t)))].slice(0, 2);
        const changes = byCustomer || current.status === 'Pending'
            ? { dateKey, time, status: 'Pending', altTimes: byCustomer ? altTimes : [] }
            : { dateKey, time, status: 'Confirmed' };
        const booking = await Booking.findByIdAndUpdate(id, changes, { new: true });

        if (!booking) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }

        // Salon: live update + ring / notification to confirm the new time
        if (byCustomer) {
            const io = getSocketIO();
            if (io) io.emit('booking_updated', booking);
            notifyBookingFCM({
                salonId: booking.salonId,
                title: 'Booking Rescheduled 🔁',
                body: `${booking.customerName || 'Customer'} moved #${booking._id} to ${booking.time} on ${booking.dateKey}. Please confirm the new time.`,
                data: {
                    type: 'BOOKING_RESCHEDULED',
                    bookingId: String(booking._id),
                    salonId: String(booking.salonId || ''),
                    sound: 'ringtone',
                    tag: `reschedule-${booking._id}`,
                    link: '/salon/bookings'
                }
            });
        }

        res.status(200).json({ success: true, data: booking });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
