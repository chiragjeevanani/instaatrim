import React, { useState, useEffect } from 'react';
import { StylistPicker } from '../components/StylistPicker';
import { isScheduledSlotPast, formatDateKeyFriendly } from '../../../shared/lib/time';
import { useNavigate } from 'react-router-dom';
import { useCustomer } from '../context/CustomerContext';
import { useAppData } from '../../../shared/store/AppDataProvider';
import { processPayment } from '../../../shared/lib/payments';
import { pickedStylistId } from '../../../shared/lib/stylist';
import { releaseHold, isHoldStillValid } from '../../../shared/lib/slotLock';
import { HoldCountdown } from '../components/HoldCountdown';
import {
  ArrowLeft,
  Calendar,
  Zap,
  MapPin,
  ShieldCheck,
  CreditCard,
  Smartphone,
  Banknote,
  Landmark,
  Wallet,
  AlertCircle,
  AlertTriangle,
  Sparkles
} from 'lucide-react';
import { motion } from 'framer-motion';
import { formatDuration } from '../../../shared/store/selectors';

export const CheckoutPage = () => {
  const navigate = useNavigate();
  const {
    cartItems,
    cartSummary,
    bookingSlot,
    setBookingSlot,
    preferredProduct,
    currentLocation,
    appliedCoupon,
    createBooking,
    showToast,
    user,
    setIsSlotPickerOpen
  } = useCustomer();
  const { state } = useAppData();

  const [paymentMethod, setPaymentMethod] = useState('Pay Online');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [showLoginRequired, setShowLoginRequired] = useState(false); // shown only after a guest taps Confirm
  // Real logged-in DB customer (not a demo / fallback record)
  const isRealCustomer = Boolean(
    user?.isLoggedIn && /^[a-f0-9]{24}$/i.test(String(user?.id || '')) && localStorage.getItem('instaatrim_token')
  );
  // Expired flag belongs to one hold: picking a new slot (new holdId) clears it automatically.
  const holdKey = bookingSlot.holdId || bookingSlot.holdExpiresAt || 'none';
  const [expiredHoldKey, setExpiredHoldKey] = useState(null);
  const holdExpired = expiredHoldKey === holdKey;
  const setHoldExpired = (val) => setExpiredHoldKey(val ? holdKey : null);
  // Picked time already over (e.g. old saved slot) → can't book it; re-checked every 30s while on this page
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const slotPassed = isScheduledSlotPast(bookingSlot, nowTick);
  const [showSuccessTick, setShowSuccessTick] = useState(false);

  // Exact Business Commercial Calculation (as per spreadsheet):
  // Salon Bill Value = cartSummary.subtotal
  // Customer Visible Discount = 40% of bill value
  // Instant Discount = 50% of visible discount (i.e. 20% of bill value)
  // Wallet Cashback Issued = 50% of visible discount (i.e. 20% of bill value)
  // All amounts come from cartSummary (admin Platform Settings in DB) — same as cart & booking
  const billValue = cartSummary.subtotal || 0;
  const instantDiscount = cartSummary.instantDiscount || 0;
  const walletCashbackIssued = cartSummary.walletCashback || 0;
  const walletBalance = cartSummary.walletBalance || 0;
  const couponDiscount = cartSummary.discount || 0;
  const convenienceFee = cartSummary.convenienceFee || 0;
  const walletRedeemed = cartSummary.walletRedeemed || 0;
  const walletCashbackLeft = Math.max(0, walletBalance - walletRedeemed);
  const totalDirectDiscount = instantDiscount + walletRedeemed + couponDiscount;
  const calculatedPayable = cartSummary.payableBeforeTax || 0;
  const newEndingWalletBalance = walletCashbackLeft + walletCashbackIssued;

  if (showSuccessTick) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-white">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15, stiffness: 200 }}
          className="flex flex-col items-center gap-4"
        >
          <div className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center shadow-lg">
            <svg
              className="w-12 h-12 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="3"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-black text-stone-900">
            Booking Confirmed!
          </h2>
        </motion.div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#f8f4fb] via-[#f3ebf8] to-[#ede1f5] max-w-[480px] mx-auto p-6 flex flex-col items-center justify-center text-center">
        <h2 className="text-sm font-bold text-stone-900">No Services to Checkout</h2>
        <p className="text-xs text-stone-500 mt-1">Please add services to your cart first.</p>
        <button
          onClick={() => navigate('/customer')}
          className="mt-4 px-5 py-2 bg-brand-maroon text-white font-bold text-xs rounded-xl shadow-xs"
        >
          Go to Home
        </button>
      </div>
    );
  }

  const paymentOptions = [
    { id: 'pay-online', name: 'Pay Online', sub: 'Cards, UPI, Wallets, NetBanking (via Razorpay)', icon: <Smartphone className="w-4 h-4 text-emerald-600" /> },
    { id: 'pay-at-salon', name: 'Pay at Salon (COD)', sub: 'Pay cash or card after service', icon: <Banknote className="w-4 h-4 text-amber-600" /> }
  ];

  const handleHoldExpire = () => {
    if (holdExpired) return;
    setHoldExpired(true);
    releaseHold(bookingSlot.holdId); // drop the expired hold so the customer can pick the same time again
    showToast('Your held slot expired. Please pick a new one.');
  };

  const confirmBookingAfterPayment = async (paymentStatus, transactionId) => {
    try {
      const newBooking = await createBooking({
        salonId: cartItems[0]?.salonId,
        salonName: cartItems[0]?.salonName || '',
        address: currentLocation?.area || currentLocation?.address || '',
        paymentMethod,
        paymentStatus,
        transactionId,
        holdId: bookingSlot.holdId,
        // only a stylist the customer picked ("Any Stylist" → salon assigns, no stylist fee) — same rule as the bill
        staffId: pickedStylistId(bookingSlot),
        staffName: pickedStylistId(bookingSlot) ? bookingSlot.staffName : null,
        finalPaid: calculatedPayable + (cartSummary.taxAmount || 0)
      });

      await releaseHold(bookingSlot.holdId);
      setBookingSlot((prev) => ({ ...prev, holdId: null, holdExpiresAt: null }));
      
      // Show Zomato-style success tick before navigating
      setShowSuccessTick(true);
      setTimeout(() => {
        setShowSuccessTick(false);
        navigate(`/customer/booking-confirmation/${newBooking.id}`);
      }, 2000);
      
    } catch (err) {
      setPaymentError(err?.message || 'Booking failed to save.');
      showToast(err?.message || 'Booking failed');
      setIsProcessing(false);
    }
  };

  const handlePayAndConfirm = async () => {
    setPaymentError(null);

    // Guest / demo record → show validation next to the button (must login / sign up first).
    // Checked BEFORE payment so money is never taken for a booking that can't be saved.
    if (!isRealCustomer) {
      setShowLoginRequired(true);
      return;
    }

    if (isScheduledSlotPast(bookingSlot)) {
      showToast('This time has already passed. Please pick a new slot.');
      return;
    }

    if (bookingSlot.holdId && !isHoldStillValid({ id: bookingSlot.holdId }, state.holds)) {
      setHoldExpired(true);
      releaseHold(bookingSlot.holdId);
      showToast('Your held slot has expired. Please choose a new slot.');
      return;
    }

    setIsProcessing(true);

    if (paymentMethod === 'Pay at Salon (COD)') {
      // Direct COD Flow
      await confirmBookingAfterPayment('Pending', null);
      return;
    }

    // Razorpay Flow
    try {
      const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:6200/api';
      
      // 1. Create order on backend
      const payableAmount = calculatedPayable + (cartSummary.taxAmount || 0);
      const res = await fetch(`${API_BASE}/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: payableAmount })
      });
      const data = await res.json();
      
      if (!data.success) throw new Error('Failed to initialize payment');

      const options = {
        key: 'rzp_test_S3IcSS1NbymL6D', // Updated test key
        amount: data.data.amount,
        currency: data.data.currency,
        name: 'DrimStyle',
        description: 'Salon Booking Payment',
        order_id: data.data.id,
        handler: async function (response) {
          // 2. Verify payment on backend
          try {
            const verifyRes = await fetch(`${API_BASE}/payments/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            });
            const verifyData = await verifyRes.json();
            
            if (verifyData.success) {
              await confirmBookingAfterPayment('Paid', response.razorpay_payment_id);
            } else {
              throw new Error('Payment verification failed');
            }
          } catch (verifyErr) {
            setPaymentError('Payment verification failed. Please contact support.');
            setIsProcessing(false);
          }
        },
        prefill: {
          name: 'Customer',
          email: 'customer@example.com',
          contact: '9999999999'
        },
        theme: {
          color: '#881337'
        },
        modal: {
          ondismiss: function() {
            setIsProcessing(false);
            showToast('Payment cancelled');
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response){
        setPaymentError('Payment failed: ' + response.error.description);
        setIsProcessing(false);
      });
      rzp.open();
    } catch (err) {
      setPaymentError(err?.message || 'Failed to start payment');
      showToast(err?.message || 'Payment failed');
      setIsProcessing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      className="w-full max-w-[480px] lg:max-w-6xl lg:px-6 lg:pt-8 min-w-0 bg-gradient-to-b from-[#f8f4fb] via-[#f3ebf8] to-[#ede1f5] lg:bg-none min-h-screen lg:min-h-0 pb-24 lg:pb-12 mx-auto border-x lg:border-x-0 border-purple-200/50 overflow-x-hidden box-border"
    >
      {/* Top Header */}
      <header className="sticky top-0 lg:static z-30 bg-[#f8f4fb]/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none px-3.5 lg:px-0 py-2.5 lg:pt-0 lg:pb-6 border-b lg:border-0 border-purple-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} aria-label="Go back" className="w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center text-stone-700 hover:bg-white/80 active:scale-95">
            <ArrowLeft className="w-4 h-4 stroke-[2]" />
          </button>
          <div>
            <h1 className="text-[15px] lg:text-[26px] lg:tracking-tight font-bold text-stone-900">Review &amp; Payment</h1>
            <p className="text-[11px] lg:text-[13px] text-stone-500">Secure Checkout</p>
          </div>
        </div>
        {bookingSlot.holdExpiresAt && !holdExpired && (
          <HoldCountdown expiresAt={bookingSlot.holdExpiresAt} onExpire={handleHoldExpire} />
        )}
      </header>

      {slotPassed && !holdExpired && (
        <div className="mx-3.5 lg:mx-0 mt-3 lg:mt-0 lg:mb-5 bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-red-800">This time has already passed</p>
            <p className="text-[10.5px] text-red-700 mt-0.5">{formatDateKeyFriendly(bookingSlot.dateKey)}, {bookingSlot.time} is over. Please pick a new slot.</p>
            <button
              onClick={() => setIsSlotPickerOpen(true)}
              className="mt-2 text-[11px] font-bold text-red-700 underline"
            >
              Pick a new slot
            </button>
          </div>
        </div>
      )}

      {holdExpired && (
        <div className="mx-3.5 lg:mx-0 mt-3 lg:mt-0 lg:mb-5 bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-red-800">Your slot hold expired</p>
            <p className="text-[10.5px] text-red-700 mt-0.5">Pick a slot again — someone else may now hold it.</p>
            <button
              onClick={() => setIsSlotPickerOpen(true)}
              className="mt-2 text-[11px] font-bold text-red-700 underline"
            >
              Pick a new slot
            </button>
          </div>
        </div>
      )}

      <main className="p-3.5 lg:p-0 space-y-3 lg:space-y-0 lg:grid lg:grid-cols-5 lg:gap-6 lg:items-start">
        <div className="lg:col-span-3 space-y-3 lg:space-y-4 min-w-0">
        {/* Appointment Slot & Venue Summary */}
        <div className="bg-white rounded-2xl p-3 border border-stone-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between pb-1.5 border-b border-stone-100">
            <span className="text-[10.5px] font-bold text-stone-400 uppercase tracking-wider">Appointment</span>
            <span
              className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full ${
                bookingSlot.type === 'Instant' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-brand-maroon'
              }`}
            >
              {bookingSlot.type === 'Instant' ? 'Express Instant' : 'Scheduled'}
            </span>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="p-1.5 bg-stone-100 rounded-lg text-stone-800 shrink-0">
              {bookingSlot.type === 'Instant' ? <Zap className="w-4 h-4 fill-amber-500 text-amber-500" /> : <Calendar className="w-4 h-4" />}
            </div>
            <div>
              <p className="text-xs font-bold text-stone-900">
                {bookingSlot.type === 'Instant' ? `Today (${bookingSlot.time})` : `${bookingSlot.dateKey ? formatDateKeyFriendly(bookingSlot.dateKey).split(',')[0] : bookingSlot.date} at ${bookingSlot.time}`}
              </p>
              {bookingSlot.type !== 'Instant' && bookingSlot.altTimes?.length > 0 && (
                <p className="text-[10.5px] text-stone-600 mt-0.5">Also OK: <b>{bookingSlot.altTimes.join(', ')}</b></p>
              )}
              {bookingSlot.type !== 'Instant' && (
                <p className="text-[10px] text-amber-700 font-semibold mt-0.5">The salon will confirm your time within 15 mins.</p>
              )}
              <p className="text-[10.5px] text-stone-500 mt-0.5 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-brand-maroon shrink-0" />
                {currentLocation?.area || currentLocation?.address || 'Location not set'}
              </p>
            </div>
          </div>

          {preferredProduct && (
            <div className="mt-2 pt-2 border-t border-stone-100 flex items-center justify-between text-xs bg-purple-50/70 p-2 rounded-xl border border-purple-200/60">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-brand-maroon" />
                <span className="text-[10.5px] font-bold text-purple-950">
                  Preferred Treatment: <span className="text-brand-maroon">{preferredProduct}</span>
                </span>
              </div>
              <span className="text-[9px] bg-white text-brand-maroon font-extrabold px-1.5 py-0.5 rounded shadow-xs">
                Requested
              </span>
            </div>
          )}
        </div>

        {/* Selected Services Summary */}
        <div className="bg-white rounded-2xl p-3 border border-stone-200 shadow-xs space-y-2">
          <span className="text-[10.5px] font-bold text-stone-400 uppercase tracking-wider block">
            Services ({cartItems.length})
          </span>
          <div className="divide-y divide-stone-100">
            {cartItems.flatMap((item) => 
              Array.from({ length: item.quantity || 1 }).map((_, idx) => (
              <div key={`${item.id}-${idx}`} className="py-1.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-stone-900 text-xs">
                    {item.name || item.title}
                  </p>
                  <p className="text-[10px] text-stone-500">{formatDuration(item.duration)}</p>
                  {/* Offer: half off now (in the bill), half to wallet after service */}
                  {Number(item.offerSavings) > 0 && Number(item.offerCashback) > 0 && (
                    <p className="text-[9.5px] text-amber-700 font-semibold">
                      ₹{item.offerSavings} off now + ₹{Number(item.offerCashback) || 0} in wallet after service
                    </p>
                  )}
                </div>
                {Number(item.offerSavings) > 0 ? (
                  // full offer discount shown on the item (same as cart)
                  <span className="text-right">
                    <span className="font-black text-stone-900 text-xs">₹{item.price}</span>{' '}
                    <span className="text-[10px] text-stone-400 line-through">₹{item.basePrice ?? item.originalPrice}</span>
                  </span>
                ) : (
                  <span className="font-black text-stone-900 text-xs">₹{item.price}</span>
                )}
              </div>
            )))}
          </div>
        </div>

        {/* Choose Stylist — salon's staff from DB */}
        <StylistPicker cartItem={cartItems[0]} />

        {/* Payment Method Selector */}
        <div className="bg-white rounded-2xl p-3 border border-stone-200 shadow-xs space-y-2">
          <span className="text-[10.5px] font-bold text-stone-400 uppercase tracking-wider block">
            Payment Method
          </span>
          <div className="space-y-1.5">
            {paymentOptions.map((opt) => (
              <label
                key={opt.id}
                onClick={() => setPaymentMethod(opt.name)}
                className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                  paymentMethod === opt.name ? 'border-brand-maroon bg-rose-50/50' : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 bg-white rounded-lg border border-stone-200 shadow-xs">{opt.icon}</div>
                  <div>
                    <p className="text-xs font-bold text-stone-900">{opt.name}</p>
                    <p className="text-[9.5px] text-stone-500">{opt.sub}</p>
                  </div>
                </div>
                <div
                  className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                    paymentMethod === opt.name ? 'border-brand-maroon bg-brand-maroon' : 'border-stone-400'
                  }`}
                >
                  {paymentMethod === opt.name && <div className="w-1 h-1 bg-white rounded-full" />}
                </div>
              </label>
            ))}
          </div>
        </div>

        {paymentError && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
            <p className="text-[10.5px] text-red-700 leading-snug">{paymentError}</p>
          </div>
        )}

        {/* Cancellation Notice */}
        <div className="bg-stone-200/60 rounded-xl p-2.5 flex items-start gap-2 text-xs text-stone-600">
          <AlertCircle className="w-3.5 h-3.5 text-brand-maroon shrink-0 mt-0.5" />
          <p className="text-[10.5px] text-stone-600 leading-snug">
            Free cancellation up to {state.platformSettings?.cancellationFreeHours || 1} hr before your slot with 100% full refund guarantee.
          </p>
        </div>

        </div>

        {/* Summary column — sticky beside the details on desktop */}
        <div className="lg:col-span-2 lg:sticky lg:top-24 space-y-3 lg:space-y-4">
        {/* Price Breakdown */}
        <div className="bg-white rounded-2xl p-3 lg:p-5 border border-stone-200 shadow-xs space-y-2 lg:space-y-2.5 text-xs">
          <span className="font-bold text-stone-800 block text-xs lg:text-sm">Price Details</span>
          <div className="flex justify-between text-stone-600 text-[11px]">
            <span>Salon Bill Value</span>
            <span>₹{billValue + (cartSummary.offerInstantDiscount || 0)}</span>
          </div>
          {/* other half of the offer → customer's wallet after the service */}
          {cartSummary.offerWalletCashback > 0 && (
            <p className="text-[10.5px] text-amber-700 font-semibold -mt-1">(50% Discount transferred to wallet — ₹{cartSummary.offerWalletCashback} after service)</p>
          )}

          {/* half of the offer is cut now; the other half goes to wallet after the service */}
          {cartSummary.offerInstantDiscount > 0 && (
            <div className="flex justify-between text-emerald-600 font-bold text-[11px]">
              <span>Instant Discount{cartSummary.offerWalletCashback > 0 ? ' (50% of offer)' : ''}</span>
              <span>-₹{cartSummary.offerInstantDiscount}</span>
            </div>
          )}

          {instantDiscount > 0 && (
            <div className="flex justify-between text-emerald-600 font-bold text-[11px]">
              <span>Instant Discount ({cartSummary.instantDiscountPercent}%)</span>
              <span>-₹{instantDiscount}</span>
            </div>
          )}

          {walletRedeemed > 0 && (
            <div className="flex justify-between text-emerald-600 font-bold text-[11px]">
              <span>Wallet Redeemed (50% of balance)</span>
              <span>-₹{walletRedeemed}</span>
            </div>
          )}

          {cartSummary.discount > 0 && appliedCoupon && (
            <div className="flex justify-between text-emerald-600 font-bold text-[11px]">
              <span>Coupon Savings ({appliedCoupon?.code})</span>
              <span>-₹{cartSummary.discount}</span>
            </div>
          )}

          {/* admin Platform Settings → Safety & Hygiene Fee (0 = free) */}
          <div className="flex justify-between text-stone-600 text-[11px]">
            <span>Safety &amp; Hygiene Kit</span>
            {cartSummary.safetyHygieneFee > 0 ? (
              <span>₹{cartSummary.safetyHygieneFee}</span>
            ) : (
              <span className="text-emerald-600 font-bold">FREE</span>
            )}
          </div>

          {/* admin Platform Settings → Staff / Stylist Fee, only when a stylist is picked */}
          {cartSummary.stylistFee > 0 && (
            <div className="flex justify-between text-stone-600 text-[11px]">
              <span>Stylist Fee ({cartSummary.stylistName})</span>
              <span>₹{cartSummary.stylistFee}</span>
            </div>
          )}

          <div className="flex justify-between text-stone-600 text-[11px]">
            <span>Platform Convenience Fee</span>
            {cartSummary.convenienceFee > 0 ? (
              <span>₹{cartSummary.convenienceFee}</span>
            ) : (
              <span className="text-emerald-600 font-bold">FREE</span>
            )}
          </div>

          <div className="flex justify-between text-stone-600 text-[11px]">
            <span>Taxes &amp; GST ({cartSummary.taxRatePercent ?? 0}%)</span>
            {cartSummary.taxAmount > 0 ? (
              <span>₹{cartSummary.taxAmount}</span>
            ) : (
              <span className="text-emerald-600 font-bold">₹0</span>
            )}
          </div>

          <div className="border-t border-stone-200 pt-1.5 lg:pt-3 flex justify-between text-xs lg:text-base font-black text-stone-900">
            <span>Customer Pays</span>
            <span>₹{Math.max(0, calculatedPayable + (cartSummary.taxAmount || 0))}</span>
          </div>

          {/* Cashback & Wallet Summary Box (Exact flow) */}
          <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-2.5 mt-2 space-y-1">
            {walletCashbackIssued > 0 && (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-amber-900 font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-600" /> Wallet Cashback (after service):
                </span>
                <span className="font-black text-amber-700">+₹{walletCashbackIssued}</span>
              </div>
            )}
            {/* where it comes from (only when an offer is applied) */}
            {cartSummary.offerWalletCashback > 0 && (
              <div className="text-[10px] text-amber-800/90 space-y-0.5">
                <div className="flex justify-between"><span>• Offer cashback (50% of offer)</span><span>₹{cartSummary.offerWalletCashback}</span></div>
                {walletCashbackIssued - cartSummary.offerWalletCashback > 0 && (
                  <div className="flex justify-between"><span>• DrimStyle cashback ({cartSummary.walletCashbackPercent}% of bill)</span><span>₹{walletCashbackIssued - cartSummary.offerWalletCashback}</span></div>
                )}
              </div>
            )}
            <div className="flex items-center justify-between text-[10px] text-amber-800 pt-0.5 border-t border-amber-200/60">
              <span>Wallet balance after booking:</span>
              <span className="font-bold">₹{walletCashbackLeft}</span>
            </div>
            {walletCashbackIssued > 0 && (
              <div className="flex items-center justify-between text-[10px] text-amber-800">
                <span>Wallet balance after service is completed:</span>
                <span className="font-bold">₹{newEndingWalletBalance}</span>
              </div>
            )}
            {walletCashbackIssued > 0 && (
              <p className="text-[9.5px] text-amber-700/90 leading-snug">
                Cashback is added to your wallet once the salon marks your service as completed. Not given if the booking is cancelled.
              </p>
            )}
          </div>
        </div>

        {/* Pay action: fixed bottom bar on mobile, inline under the price summary on desktop */}
        <div className="fixed lg:static bottom-0 left-0 right-0 w-full max-w-[480px] lg:max-w-none mx-auto px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:p-0 bg-white/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border-t lg:border-0 border-stone-200 z-40 shadow-soft-up lg:shadow-none box-border">
          {showLoginRequired && !isRealCustomer && (
            <p className="mb-2 text-[11.5px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-center">
              Please{' '}
              <button
                type="button"
                onClick={() => navigate('/customer/auth', { state: { redirectTo: '/customer/checkout' } })}
                className="font-bold underline cursor-pointer"
              >
                login / sign up
              </button>{' '}
              first to confirm your booking.
            </p>
          )}
          <button
            disabled={isProcessing || holdExpired || slotPassed}
            onClick={handlePayAndConfirm}
            className="w-full py-3.5 text-[13px] lg:text-sm bg-brand-maroon hover:bg-brand-darkMaroon active:scale-[0.985] text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <div className="flex items-center gap-2">
                <svg className="w-3.5 h-3.5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                <span>Processing...</span>
              </div>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Pay ₹{Math.max(0, calculatedPayable + (cartSummary.taxAmount || 0))} &amp; Confirm Booking</span>
              </>
            )}
          </button>
        </div>
        </div>
      </main>


    </motion.div>
  );
};
