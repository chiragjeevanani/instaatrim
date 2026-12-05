// Native port of web modules/customer/context/CustomerContext.jsx.
// Same state, same business formulas (cartSummary, createBooking payload, offers),
// same persistence keys. Differences, all platform-driven:
//   localStorage            → preloaded `storage` (AsyncStorage / SecureStore for the token)
//   navigator.geolocation   → expo-location (via shared/lib/geo)
//   Firebase web onMessage  → expo-notifications received listener
//   toast <div>             → native toast view (same position/colour/duration)
import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { io } from 'socket.io-client';
import { useAppData } from '../shared/store/AppDataProvider';
import { api } from '../shared/services/api';
import { storage, getCustomerToken } from '../shared/services/storage';
import { onSessionExpired } from '../shared/services/http';
import { computeDiscount, isFirstBookingForCustomer } from '../shared/store/selectors';
import { getBestOfferForService } from '../shared/lib/offers';
import { dateKey } from '../shared/lib/time';
import { pickedStylistId } from '../shared/lib/stylist';
import { requestCurrentPosition, reverseGeocode } from '../shared/lib/geo';
import { handleRealtimeBookingAlert } from '../shared/lib/soundNotification';
import { SOCKET_URL } from '../config';
import { Text } from '../components/ui/Text';

const CustomerContext = createContext();

const readJSON = (key, fallback) => {
  try {
    const v = storage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};

export const CustomerProvider = ({ children }) => {
  const { state, dispatch } = useAppData();
  const insets = useSafeAreaInsets();
  const draftSyncCustomerId = useRef(null);
  const skipDraftSaveForCustomer = useRef(null);
  const [availableCoupons, setAvailableCoupons] = useState([]);

  // Expired token rejected by the server → local logout (web: restoreSession on 401)
  useEffect(() => {
    onSessionExpired(() => api.customers.clearLocalSession());
    return () => onSessionExpired(null);
  }, []);

  // Make sure the customer app has the latest live DB data (same calls as the web)
  useEffect(() => {
    api
      .getList('/salons')
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          json.data.forEach((salon) => {
            const exists = state.salons.find((s) => s.id === salon.id || s.id === salon._id);
            const open = salon.openTime || '09:00 AM';
            const close = salon.closeTime || '09:00 PM';
            const dynamicHours = {
              Sunday: { open, close, closed: false },
              Monday: { open, close, closed: false },
              Tuesday: { open, close, closed: false },
              Wednesday: { open, close, closed: false },
              Thursday: { open, close, closed: false },
              Friday: { open, close, closed: false },
              Saturday: { open, close, closed: false }
            };
            const hasWeeklyHours = salon.weeklyHours && Object.keys(salon.weeklyHours).length > 0;
            const salonWithDefaults = {
              ...salon,
              id: salon._id || salon.id,
              weeklyHours: hasWeeklyHours ? salon.weeklyHours : dynamicHours,
              breaks: salon.breaks || [],
              holidays: salon.holidays || []
            };
            if (!exists) dispatch({ type: 'ADD_SALON', payload: salonWithDefaults });
            else dispatch({ type: 'PATCH_SALON', payload: { salonId: salonWithDefaults.id, patch: salonWithDefaults } });
          });
        }
      })
      .catch(() => {});

    api
      .getList('/services')
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          dispatch({ type: 'SET_SERVICES', payload: json.data.map((s) => ({ ...s, id: s._id, name: s.title || s.name })) });
        }
      })
      .catch(() => {});

    api
      .getList('/staff')
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          json.data.forEach((st) => {
            const exists = state.staff.find((s) => s.id === st.id || s.id === st._id);
            if (!exists) dispatch({ type: 'ADD_STAFF', payload: { ...st, id: st._id || st.id } });
            else dispatch({ type: 'UPDATE_STAFF', payload: { staffId: st._id || st.id, patch: st } });
          });
        }
      })
      .catch(() => {});

    api.ads.getAll().catch(() => {});

    api
      .getList('/categories')
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          dispatch({ type: 'SET_CATEGORIES', payload: json.data.map((c) => ({ ...c, id: c._id })) });
        }
      })
      .catch(() => {});

    api.offers.listLive().catch(() => {});
    api.customers.restoreSession().catch(() => {});

    api.coupons
      .list()
      .then((data) => {
        if (Array.isArray(data)) setAvailableCoupons(data.filter((c) => c.isActive));
      })
      .catch(() => {});

    api.editorial
      .getSkincare()
      .then((data) => {
        if (Array.isArray(data)) dispatch({ type: 'SET_SKINCARE_ITEMS', payload: data.map((i) => ({ ...i, id: i._id || i.id })) });
      })
      .catch(() => {});

    api.editorial
      .getTrends()
      .then((data) => {
        if (Array.isArray(data)) dispatch({ type: 'SET_TRENDS_ITEMS', payload: data.map((i) => ({ ...i, id: i._id || i.id })) });
      })
      .catch(() => {});

    api.platformSettings.get().catch(() => {});

    api
      .getList('/admin/notifications')
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          const mapped = json.data.map((n) => ({
            ...n,
            id: n._id || n.id,
            time: new Date(n.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
          }));
          dispatch({ type: 'SET_NOTIFICATIONS', payload: mapped });
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const user = useMemo(
    () => state.customers.find((c) => c.id === state.currentCustomerId) || state.customers[0] || null,
    [state.customers, state.currentCustomerId]
  );

  const bookingsRef = useRef(state.bookings);
  useEffect(() => {
    bookingsRef.current = state.bookings;
  }, [state.bookings]);
  const showToastRef = useRef(null);

  // Live updates: socket.io (same events as the web) + push received while the app is open
  useEffect(() => {
    if (user?.id) api.bookings.listByCustomer(user.id).catch(() => {});

    const socket = io(SOCKET_URL, { transports: ['websocket'] });
    socket.on('system_broadcast', (broadcast) => {
      const isForCustomer = broadcast.audience === 'all' || broadcast.audience === 'customer' || broadcast.audience === 'customers';
      if (isForCustomer) {
        const item = { ...broadcast, id: broadcast._id || broadcast.id, time: 'Just now', createdAt: broadcast.createdAt || new Date().toISOString() };
        dispatch({ type: 'ADD_NOTIFICATION', payload: item });
        handleRealtimeBookingAlert({
          type: 'SYSTEM_BROADCAST',
          booking: { _id: item.id, customerName: broadcast.title || 'Announcement', salonName: broadcast.message || '' },
          role: 'customer'
        });
      }
    });

    socket.on('booking_updated', (b) => {
      if (!b || !user?.id || String(b.customerId) !== String(user.id)) return;
      const id = b._id || b.id;
      const before = (bookingsRef.current || []).find((x) => (x.id || x._id) === id);
      if (before?.status === 'Pending' && b.status === 'Confirmed') {
        handleRealtimeBookingAlert({ type: 'BOOKING_CONFIRMED', booking: b, role: 'customer' });
        showToastRef.current?.(`✅ ${b.salonName || 'Salon'} confirmed your booking for ${b.time}`);
      }
      dispatch({ type: 'SET_BOOKINGS', payload: [{ ...b, id: b._id || b.id }] });
      if (getCustomerToken()) api.customers.fetchMyProfile().catch(() => {});
    });

    const sub = Notifications.addNotificationReceivedListener((n) => {
      const content = n?.request?.content || {};
      const data = content.data || {};
      const title = content.title || data.title;
      const body = content.body || data.body;
      if (title && body && n?.request?.trigger) {
        // remote push (local notifications have a null trigger and are already in the list)
        dispatch({
          type: 'ADD_NOTIFICATION',
          payload: { id: data.id || `fcm-${Date.now()}`, title, message: body, audience: data.audience || 'customer', createdAt: new Date().toISOString(), time: 'Just now' }
        });
      }
    });

    return () => {
      socket.disconnect();
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // ---------------- Locations ----------------
  const [currentLocation, setCurrentLocationState] = useState(() =>
    readJSON('instaatrim_current_location', {
      id: 'loc-default',
      area: 'Detecting Location...',
      city: '',
      landmark: '',
      address: 'Detecting your live location...',
      pincode: '',
      lat: null,
      lng: null,
      isGPS: true
    })
  );

  const setCurrentLocation = useCallback((loc, isManual = false) => {
    if (!loc) return;
    const cleanLoc = {
      id: loc.id || 'loc-' + Date.now(),
      area: loc.area || loc.city || 'My Location',
      city: loc.city || '',
      landmark: loc.landmark || '',
      address: loc.address || [loc.area, loc.city].filter(Boolean).join(', '),
      pincode: loc.pincode || '',
      lat: loc.lat != null && loc.lat !== '' ? Number(loc.lat) : null,
      lng: loc.lng != null && loc.lng !== '' ? Number(loc.lng) : null,
      isCurrent: true,
      isGPS: Boolean(loc.isGPS)
    };
    setCurrentLocationState(cleanLoc);
    storage.setItem('instaatrim_current_location', JSON.stringify(cleanLoc));
    if (isManual) storage.setItem('instaatrim_manual_location_chosen', 'true');
    else if (loc.isGPS) storage.removeItem('instaatrim_manual_location_chosen');
    if (loc.id) api.locations.setCurrent(loc.id).catch(() => {});
  }, []);

  // Auto-detect the live device location on start (unless the user chose one manually)
  useEffect(() => {
    if (storage.getItem('instaatrim_manual_location_chosen') === 'true') return;
    requestCurrentPosition()
      .then(({ lat, lng }) => reverseGeocode(lat, lng))
      .then((detected) => {
        if (detected && detected.area) setCurrentLocation({ ...detected, isGPS: true }, false);
      })
      .catch(() => {});
  }, [setCurrentLocation]);

  const savedLocations = useMemo(() => {
    const list = user ? state.locations.filter((l) => l.userId === user.id) : [];
    if (currentLocation && !list.some((l) => l.id === currentLocation.id)) return [currentLocation, ...list];
    return list;
  }, [state.locations, user, currentLocation]);

  const addLocation = useCallback(
    async (data) => {
      if (!user) throw new Error('Not logged in');
      const loc = await api.locations.add(user.id, data);
      await api.locations.setCurrent(loc.id);
      return loc;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.id]
  );

  // ---------------- Cart ----------------
  const [cartItems, setCartItems] = useState(() => readJSON('instaatrim_cart', []));
  const [appliedCoupon, setAppliedCoupon] = useState(() => readJSON('instaatrim_applied_coupon', null));
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [bookingSlot, setBookingSlot] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const defaultSlot = { type: 'Scheduled', dateKey: dateKey(tomorrow), date: 'Tomorrow', time: '11:00 AM' };
    const parsed = readJSON('instaatrim_booking_slot', null);
    if (!parsed) return defaultSlot;
    if (parsed.type !== 'Instant' && (!parsed.dateKey || parsed.dateKey < dateKey(new Date()))) return defaultSlot;
    return parsed;
  });

  useEffect(() => {
    storage.setItem('instaatrim_cart', JSON.stringify(cartItems));
  }, [cartItems]);
  useEffect(() => {
    if (appliedCoupon) storage.setItem('instaatrim_applied_coupon', JSON.stringify(appliedCoupon));
    else storage.removeItem('instaatrim_applied_coupon');
  }, [appliedCoupon]);
  useEffect(() => {
    storage.setItem('instaatrim_booking_slot', JSON.stringify(bookingSlot));
  }, [bookingSlot]);

  const [isSlotPickerOpen, setIsSlotPickerOpen] = useState(false);
  const [isReferModalOpen, setIsReferModalOpen] = useState(false);
  const [isEliteModalOpen, setIsEliteModalOpen] = useState(false);
  const [isBookingFlowOpen, setIsBookingFlowOpen] = useState(false);
  const [preferredProduct, setPreferredProduct] = useState(null);

  // Cart / slot drafts follow the customer across devices (saved on the profile), as on the web
  useEffect(() => {
    if (!user?.id || !user.isLoggedIn || !getCustomerToken()) {
      draftSyncCustomerId.current = null;
      return;
    }
    if (draftSyncCustomerId.current === user.id) return;
    draftSyncCustomerId.current = user.id;
    skipDraftSaveForCustomer.current = user.id;
    const draftPatch = {};
    // Intentional (ported 1:1 from web): adopt the server-side cart draft once per login.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Array.isArray(user.cartItems) && user.cartItems.length > 0) setCartItems(user.cartItems);
    else draftPatch.cartItems = cartItems;
    if (user.bookingSlot) setBookingSlot(user.bookingSlot);
    else draftPatch.bookingSlot = bookingSlot;
    if (Object.keys(draftPatch).length) api.customers.updateProfile(draftPatch).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.isLoggedIn, cartItems, bookingSlot]);

  useEffect(() => {
    if (!user?.isLoggedIn || !getCustomerToken()) return;
    if (draftSyncCustomerId.current !== user.id) return;
    if (skipDraftSaveForCustomer.current === user.id) {
      skipDraftSaveForCustomer.current = null;
      return;
    }
    api.customers.updateProfile({ cartItems, bookingSlot }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartItems, bookingSlot, user?.id, user?.isLoggedIn]);

  // ---------------- Service detail modal ----------------
  const [activeDetailService, setActiveDetailService] = useState(null);
  const [serviceModalStage, setServiceModalStage] = useState('closed');
  const openServiceDetail = useCallback((service, initialStage = 'modal') => {
    setActiveDetailService(service);
    setServiceModalStage(initialStage);
  }, []);
  const closeServiceDetail = useCallback(() => {
    setServiceModalStage('closed');
    setTimeout(() => setActiveDetailService(null), 280);
  }, []);

  // ---------------- Toast ----------------
  const [toastMessage, setToastMessage] = useState(null);
  const toastTimer = useRef(null);
  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), 3000);
  }, []);
  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  const addToCart = useCallback(
    (rawService, salon) => {
      const offerSalonId = salon ? salon._id || salon.id : rawService.salonId;
      const basePrice = Number(rawService.basePrice ?? rawService.price) || 0;
      const best = getBestOfferForService({ ...rawService, basePrice }, offerSalonId, state.offers || []);
      const service = best
        ? {
            ...rawService,
            basePrice,
            price: best.finalPrice,
            originalPrice: basePrice,
            discount: best.label,
            appliedOfferId: best.offer.id || best.offer._id,
            appliedOfferTitle: best.offer.title,
            offerSavings: best.savings,
            offerCashback: best.offerCashback
          }
        : { ...rawService, basePrice };

      setCartItems((prev) => {
        const incomingSalonId = salon ? salon.id : service.salonId;
        const existingSalonId = prev[0]?.salonId;
        const baseList = existingSalonId && existingSalonId !== incomingSalonId ? [] : prev;
        const exists = baseList.find((item) => item.id === service.id);
        if (exists) {
          return baseList.map((item) => (item.id === service.id ? { ...item, quantity: (item.quantity || 1) + 1 } : item));
        }
        if (baseList.length === 0 && prev.length > 0) showToast(`Started a new cart for ${salon ? salon.name : service.salonName}`);
        else showToast(`Added ${service.name} to cart`);
        return [
          ...baseList,
          {
            ...service,
            salonId: incomingSalonId,
            salonName: salon ? salon.name : service.salonName,
            durationMinutes: service.durationMinutes || (typeof service.duration === 'number' ? service.duration : 30),
            quantity: 1
          }
        ];
      });
    },
    [showToast, state.offers]
  );

  // Valid token but the customer looks logged out → restore from DB
  const restoringSessionRef = useRef(false);
  useEffect(() => {
    if (user?.isLoggedIn && /^[a-f0-9]{24}$/i.test(String(user?.id || ''))) return;
    if (!getCustomerToken() || restoringSessionRef.current) return;
    restoringSessionRef.current = true;
    api.customers.restoreSession().finally(() => {
      restoringSessionRef.current = false;
    });
  }, [user?.isLoggedIn, user?.id]);

  // Re-price cart items when live offers change
  useEffect(() => {
    // Intentional (ported 1:1 from web): external data (live offers) changed → re-derive cart prices.
    // The updater returns `prev` unchanged when nothing moved, so this never loops.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCartItems((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        if (item.isDealOffer) return item;
        const base = Number(item.basePrice ?? item.price) || 0;
        const best = getBestOfferForService({ ...item, basePrice: base }, item.salonId, state.offers || []);
        const price = best ? best.finalPrice : base;
        const offerId = best ? best.offer.id || best.offer._id : undefined;
        const cashback = best ? best.offerCashback : undefined;
        if (price === item.price && offerId === item.appliedOfferId && cashback === item.offerCashback) return item;
        changed = true;
        return best
          ? { ...item, basePrice: base, price, originalPrice: base, discount: best.label, appliedOfferId: offerId, appliedOfferTitle: best.offer.title, offerSavings: best.savings, offerCashback: cashback }
          : { ...item, basePrice: base, price: base, discount: undefined, appliedOfferId: undefined, appliedOfferTitle: undefined, offerSavings: undefined, offerCashback: undefined };
      });
      return changed ? next : prev;
    });
  }, [state.offers]);

  const removeFromCart = useCallback(
    (serviceId) => {
      setCartItems((prev) => {
        const exists = prev.find((item) => item.id === serviceId);
        if (exists && (exists.quantity || 1) > 1) {
          return prev.map((item) => (item.id === serviceId ? { ...item, quantity: item.quantity - 1 } : item));
        }
        showToast('Removed from cart');
        return prev.filter((item) => item.id !== serviceId);
      });
    },
    [showToast]
  );

  const clearCart = useCallback(() => {
    setCartItems([]);
    setAppliedCoupon(null);
    setPreferredProduct(null);
    setIsCartOpen(false);
    setIsBookingFlowOpen(false);
    storage.removeItem('instaatrim_cart');
    storage.removeItem('instaatrim_applied_coupon');
  }, []);

  const applyCoupon = useCallback(
    async (code) => {
      const coupon = await api.coupons.findByCode(code);
      if (coupon) {
        if (coupon.firstBookingOnly && !isFirstBookingForCustomer(state, user?.id)) {
          showToast(`${coupon.code} is valid on your first booking only`);
          return { success: false, message: 'First-booking coupon already used' };
        }
        setAppliedCoupon(coupon);
        showToast(`Applied promo coupon ${coupon.code}!`);
        return { success: true, message: `Coupon applied: ${coupon.code}` };
      }
      showToast('Invalid coupon code');
      return { success: false, message: 'Invalid or expired coupon' };
    },
    [showToast, state, user?.id]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    showToast('Coupon removed');
  }, [showToast]);

  // Same bill formula as the web (cart, checkout and the booking payload all read this)
  const cartSummary = useMemo(() => {
    const subtotal = cartItems.reduce((acc, item) => acc + (item.price || 0) * (item.quantity || 1), 0);
    const originalSubtotal = cartItems.reduce((acc, item) => acc + (item.originalPrice || item.price || 0) * (item.quantity || 1), 0);
    let discount = 0;
    if (appliedCoupon && subtotal >= (appliedCoupon.minOrder || 0)) discount = computeDiscount(appliedCoupon, subtotal);

    const settings = state.platformSettings || {};
    const convenienceFee = user?.is_elite ? 0 : Number(settings.convenienceFee) || 0;
    const taxRatePercent = Number(settings.taxRatePercent) || 0;
    const safetyHygieneFee = cartItems.length > 0 ? Math.max(0, Number(settings.safetyHygieneFee) || 0) : 0;
    const stylistName = cartItems.length > 0 && pickedStylistId(bookingSlot) ? bookingSlot.staffName : null;
    const stylistFee = stylistName ? Math.max(0, Number(settings.stylistFee) || 0) : 0;

    const taxableAmount = Math.max(0, subtotal - discount);
    const taxAmount = Math.round((taxableAmount * taxRatePercent) / 100);

    const pct = (v, d) => (v === undefined || v === null || Number.isNaN(Number(v)) ? d : Math.max(0, Number(v)));
    const instantDiscountPercent = 0;
    const walletCashbackPercent = pct(settings.walletCashbackPercent, 20);
    const walletRedeemPercent = pct(settings.walletRedeemPercent, 50);
    const instantDiscount = Math.round((subtotal * instantDiscountPercent) / 100);
    const offerWalletCashback = cartItems.reduce((acc, item) => acc + (Number(item.offerCashback) || 0) * (item.quantity || 1), 0);
    const offerInstantDiscount = cartItems.reduce((acc, item) => acc + (Number(item.offerSavings) || 0) * (item.quantity || 1), 0);
    const walletCashback = Math.round((subtotal * walletCashbackPercent) / 100) + offerWalletCashback;
    const walletBalance = Number(user?.wallet_balance) || 0;
    const walletRedeemed = Math.min(Math.round((walletBalance * walletRedeemPercent) / 100), Math.max(0, subtotal - instantDiscount - discount));

    const payableBeforeTax = Math.max(0, subtotal - instantDiscount - discount - walletRedeemed + convenienceFee + safetyHygieneFee + stylistFee);
    const finalAmount = payableBeforeTax + taxAmount;
    const totalSavings = originalSubtotal - taxableAmount;

    return {
      subtotal, originalSubtotal, discount, taxAmount, taxRatePercent, convenienceFee, safetyHygieneFee, stylistFee, stylistName, finalAmount, totalSavings,
      instantDiscount, instantDiscountPercent, walletCashback, walletCashbackPercent, offerWalletCashback, offerInstantDiscount,
      walletBalance, walletRedeemed, walletRedeemPercent, payableBeforeTax
    };
  }, [cartItems, appliedCoupon, state.platformSettings, user?.is_elite, user?.wallet_balance, bookingSlot]);

  // ---------------- Bookings ----------------
  const bookings = useMemo(() => (user ? state.bookings.filter((b) => b.customerId === user.id) : []), [state.bookings, user]);

  const createBooking = useCallback(
    async (bookingData) => {
      if (!user?.isLoggedIn || !/^[a-f0-9]{24}$/i.test(String(user?.id || '')) || !getCustomerToken()) {
        throw new Error('Please login or sign up first to confirm your booking');
      }
      const booking = await api.bookings.create({
        customerId: user.id,
        customerName: user.name || 'Customer',
        customerPhone: user.phone,
        salonId: bookingData.salonId,
        salonName: bookingData.salonName || '',
        address: bookingData.address || currentLocation?.area || currentLocation?.address || '',
        bookingMode: bookingSlot.type,
        dateKey: bookingSlot.dateKey,
        time: bookingSlot.type === 'Instant' ? 'Within 15 mins' : bookingSlot.time,
        altTimes: bookingSlot.type === 'Instant' ? [] : Array.isArray(bookingSlot.altTimes) ? bookingSlot.altTimes : [],
        services:
          cartItems.length > 0
            ? cartItems.map((i) => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity || 1, duration: i.duration }))
            : bookingData.items || [],
        totalAmount: cartSummary.subtotal,
        discountAmount: cartSummary.discount,
        instantDiscount: cartSummary.instantDiscount,
        walletRedeemed: cartSummary.walletRedeemed,
        walletCashback: cartSummary.walletCashback,
        finalPaid: cartSummary.finalAmount,
        billBreakdown: {
          itemTotal: (cartSummary.subtotal || 0) + (cartSummary.offerInstantDiscount || 0),
          offerInstantDiscount: cartSummary.offerInstantDiscount || 0,
          instantDiscountPercent: cartSummary.instantDiscountPercent || 0,
          walletRedeemPercent: cartSummary.walletRedeemPercent || 0,
          safetyHygieneFee: cartSummary.safetyHygieneFee || 0,
          convenienceFee: cartSummary.convenienceFee || 0,
          taxAmount: cartSummary.taxAmount || 0,
          taxRatePercent: cartSummary.taxRatePercent ?? 0,
          offerWalletCashback: cartSummary.offerWalletCashback || 0,
          walletCashbackPercent: cartSummary.walletCashbackPercent || 0,
          items: cartItems.map((i) => {
            const offer = Number(i.offerSavings) > 0;
            return {
              id: i.id,
              price: offer ? Number(i.price) - (Number(i.offerCashback) || 0) : Number(i.price) || 0,
              cutPrice: offer ? Number(i.basePrice ?? i.originalPrice) || 0 : Number(i.originalPrice) > Number(i.price) ? Number(i.originalPrice) : 0,
              discountLabel: offer && i.discount ? String(i.discount) : '',
              offerSavings: offer ? Number(i.offerSavings) : 0,
              offerCashback: offer ? Number(i.offerCashback) || 0 : 0
            };
          })
        },
        couponApplied: appliedCoupon ? appliedCoupon.code : null,
        preferredProduct: preferredProduct || bookingData.preferredProduct || null,
        paymentMethod: bookingData.paymentMethod || 'UPI (Google Pay)',
        paymentStatus: bookingData.paymentStatus || 'Successful',
        transactionId: bookingData.transactionId || null,
        holdId: bookingData.holdId || null,
        stationId: bookingData.stationId || null,
        staffId: bookingData.staffId || null,
        staffName: bookingData.staffName || null
      });
      clearCart();
      api.customers.fetchMyProfile().catch(() => {});
      return booking;
    },
    [user, currentLocation, bookingSlot, cartItems, cartSummary, appliedCoupon, preferredProduct, clearCart]
  );

  const cancelBooking = useCallback(
    (bookingId, reason = 'Cancelled by customer') => {
      api.bookings
        .updateStatus(bookingId, 'Cancelled', { cancelReason: reason })
        .then(() => showToast(`Booking ${bookingId} cancelled`))
        .catch((e) => showToast(e.message || 'Could not cancel booking'));
    },
    [showToast]
  );

  const rescheduleBooking = useCallback(
    async (bookingId, newDateKey, newTime, newDateLabel, altTimes = []) => {
      try {
        const updated = await api.bookings.reschedule(bookingId, { dateKey: newDateKey, time: newTime, altTimes });
        showToast(
          updated?.status === 'Pending'
            ? `New time sent to the salon (${newDateLabel || newDateKey}, ${newTime}). The salon will confirm it within 15 mins.`
            : `Booking ${bookingId} rescheduled to ${newDateLabel || newDateKey}, ${newTime}`
        );
        return updated;
      } catch (e) {
        showToast(e.message || 'Could not reschedule booking');
        throw e;
      }
    },
    [showToast]
  );

  const rateBooking = useCallback(
    async (bookingId, rating, reviewText, salonId, serviceName = '', extraFeedback = {}) => {
      try {
        await api.bookings.addRating(bookingId, { rating, review: reviewText });
        if (salonId) {
          await api.reviews.add(salonId, {
            customerName: user?.name || 'Verified Customer',
            rating: Number(rating),
            comment: reviewText,
            service: serviceName || 'Salon Service',
            bookingId,
            ...extraFeedback
          });
        }
        showToast('Thank you for your rating & review!');
      } catch {
        showToast('Could not submit review');
      }
    },
    [user, showToast]
  );

  // ---------------- Notifications ----------------
  const notifications = useMemo(
    () =>
      (state.notifications || []).filter(
        (n) => n.audience === 'all' || n.audience === 'customer' || n.audience === 'customers' || (user && n.audienceId === user.id)
      ),
    [state.notifications, user]
  );
  const markNotificationRead = useCallback((notificationId) => {
    api.notifications.markRead(notificationId).catch(() => {});
  }, []);

  // ---------------- Support tickets ----------------
  const createSupportTicket = useCallback(
    async (subject, category, messageText) => {
      if (!user) throw new Error('Not logged in');
      try {
        await api.tickets.create({
          userId: user.id,
          userName: user.name || 'Customer',
          userRole: 'customer',
          userContact: user.phone ? `+91 ${user.phone}` : user.email || 'customer',
          salonId: null,
          salonName: 'DrimStyle Customer Care',
          category: category || 'Customer Query',
          subject: subject || 'Customer Support Request',
          messages: [{ sender: 'customer', senderName: user.name || 'Customer', text: messageText, timestamp: new Date().toISOString() }]
        });
        showToast('Support ticket sent! Our team will respond shortly.');
      } catch (e) {
        showToast(e.message || 'Could not submit support ticket');
      }
    },
    [user, showToast]
  );

  const skincareItems = state.skincareItems || [];
  const trendsItems = state.trendsItems || [];
  const elitePlan = state.elitePlan || {};

  // ---------------- Favourites ----------------
  const favoriteSalonIds = useMemo(() => user?.favoriteSalonIds || [], [user?.favoriteSalonIds]);
  const toggleFavorite = useCallback(
    (salonId) => {
      const exists = favoriteSalonIds.includes(salonId);
      const next = exists ? favoriteSalonIds.filter((id) => id !== salonId) : [...favoriteSalonIds, salonId];
      api.customers.updateProfile({ favoriteSalonIds: next }).catch(() => {});
      showToast(exists ? 'Removed from favorites' : 'Saved to favorites');
    },
    [favoriteSalonIds, showToast]
  );

  // ---------------- Auth ----------------
  const login = useCallback(
    (phone, name = 'Customer') =>
      api.customers
        .loginWithPhone(phone, name)
        .then((r) => {
          showToast('Logged in successfully');
          return r;
        })
        .catch(() => showToast('Login failed, please try again')),
    [showToast]
  );

  const logout = useCallback(
    () =>
      api.customers
        .logout()
        .then(() => showToast('Logged out'))
        .catch(() => {}),
    [showToast]
  );

  const updateProfile = useCallback(
    async (patch) => {
      try {
        const updated = await api.customers.updateProfile(patch);
        showToast('Profile updated successfully');
        return updated;
      } catch (e) {
        showToast(e.message || 'Could not update profile');
        throw e;
      }
    },
    [showToast]
  );

  const fetchMyProfile = useCallback(async () => {
    try {
      await api.customers.fetchMyProfile();
    } catch (e) {
      // ignore
    }
  }, []);

  return (
    <CustomerContext.Provider
      value={{
        user,
        login,
        logout,
        updateProfile,
        fetchMyProfile,
        currentLocation,
        setCurrentLocation,
        savedLocations,
        addLocation,
        cartItems,
        availableCoupons,
        addToCart,
        removeFromCart,
        clearCart,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
        cartSummary,
        isCartOpen,
        setIsCartOpen,
        bookingSlot,
        setBookingSlot,
        isSlotPickerOpen,
        setIsSlotPickerOpen,
        isBookingFlowOpen,
        setIsBookingFlowOpen,
        preferredProduct,
        setPreferredProduct,
        isReferModalOpen,
        setIsReferModalOpen,
        isEliteModalOpen,
        setIsEliteModalOpen,
        activeDetailService,
        serviceModalStage,
        setServiceModalStage,
        openServiceDetail,
        closeServiceDetail,
        bookings,
        createBooking,
        cancelBooking,
        rescheduleBooking,
        rateBooking,
        favoriteSalonIds,
        toggleFavorite,
        notifications,
        markNotificationRead,
        createSupportTicket,
        skincareItems,
        trendsItems,
        offers: state.offers,
        elitePlan,
        toastMessage,
        showToast
      }}
    >
      {children}
      {toastMessage ? (
        <View pointerEvents="none" style={[styles.toastWrap, { top: insets.top + 64 }]}>
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        </View>
      ) : null}
    </CustomerContext.Provider>
  );
};

// fixed top-16 left-1/2 bg-stone-900/90 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg
const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 1000, elevation: 1000 },
  toast: {
    backgroundColor: 'rgba(28,25,23,0.9)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9999,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8
  },
  toastText: { color: '#fff', fontSize: 12, fontWeight: '600', textAlign: 'center' }
});

export const useCustomer = () => {
  const context = useContext(CustomerContext);
  if (!context) throw new Error('useCustomer must be used within a CustomerProvider');
  return context;
};
