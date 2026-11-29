import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useAppData } from '../../../shared/store/AppDataProvider';
import { api } from '../../../shared/services/api';
import { computeDiscount, isFirstBookingForCustomer } from '../../../shared/store/selectors';
import { getBestOfferForService } from '../../../shared/lib/offers';
import { dateKey } from '../../../shared/lib/time';
import { pickedStylistId } from '../../../shared/lib/stylist';

import { io } from 'socket.io-client';
import { requestFirebaseToken, messaging } from '../../../shared/lib/firebase';
import { onMessage } from 'firebase/messaging';
import { requestBrowserNotificationPermission, handleRealtimeBookingAlert } from '../../../shared/lib/soundNotification';
// locations and favourites in a private useState — which is exactly why
// the salon partner panel could never see a customer's booking or vice
// versa (Defect D7 in the SRS gap audit). It is now a thin view over the
// shared `AppDataProvider` store: bookings, locations and the customer
// profile all live there, this file just exposes them in the shape pages
// already expect. Cart contents and in-progress slot selection stay local
// — they're pre-booking scratch state, not data either app needs to see.

const CustomerContext = createContext();

export const CustomerProvider = ({ children }) => {
  const { state, dispatch } = useAppData();
  const draftSyncCustomerId = useRef(null);
  const skipDraftSaveForCustomer = useRef(null);

  // Make sure the customer app has the latest live DB data
  useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:6200/api';

    // Fetch all active salons
    fetch(`${API_BASE}/salons`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          // Add them to store
          // Default hours fallback for DB salons without weeklyHours
          json.data.forEach(salon => {
            const exists = state.salons.find(s => s.id === salon.id || s.id === salon._id);
            
            // Map DB openTime/closeTime to the weeklyHours structure the frontend expects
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
            
            if (!exists) {
              dispatch({ type: 'ADD_SALON', payload: salonWithDefaults });
            } else {
              dispatch({ type: 'PATCH_SALON', payload: { salonId: salonWithDefaults.id, patch: salonWithDefaults } });
            }
          });
        }
      })
      .catch(console.error);

    // Fetch all services
    fetch(`${API_BASE}/services`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          const mapped = json.data.map(s => ({ ...s, id: s._id, name: s.title || s.name }));
          dispatch({ type: 'SET_SERVICES', payload: mapped });
        }
      })
      .catch(console.error);

    // Fetch all staff members globally
    fetch(`${API_BASE}/staff`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          json.data.forEach(st => {
            const exists = state.staff.find(s => s.id === st.id || s.id === st._id);
            if (!exists) {
              dispatch({ type: 'ADD_STAFF', payload: { ...st, id: st._id || st.id } });
            } else {
              dispatch({ type: 'UPDATE_STAFF', payload: { staffId: st._id || st.id, patch: st } });
            }
          });
        }
      })
      .catch(console.error);

    // Fetch all ads
    api.ads.getAll().catch(console.error);

    // Fetch all categories
    fetch(`${API_BASE}/categories`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          const mappedCats = json.data.map(c => ({ ...c, id: c._id }));
          dispatch({ type: 'SET_CATEGORIES', payload: mappedCats });
        }
      })
      .catch(console.error);

    // Fetch live offers (approved, not expired) from DB — stored in state by listLive
    api.offers.listLive().catch(console.error);

    // Keep the customer logged in: restore the session from the saved login token (DB profile)
    api.customers.restoreSession().catch(() => {});

    // Fetch all coupons
    api.coupons.list().then(data => {
      if (Array.isArray(data)) {
        setAvailableCoupons(data.filter(c => c.isActive));
      }
    }).catch(console.error);

    // Fetch Editorial (Skincare & Trends)
    api.editorial.getSkincare().then((data) => {
      if (Array.isArray(data)) {
        dispatch({ type: 'SET_SKINCARE_ITEMS', payload: data.map(i => ({ ...i, id: i._id || i.id })) });
      }
    }).catch(console.error);

    api.editorial.getTrends().then((data) => {
      if (Array.isArray(data)) {
        dispatch({ type: 'SET_TRENDS_ITEMS', payload: data.map(i => ({ ...i, id: i._id || i.id })) });
      }
    }).catch(console.error);

    // Fetch platform settings for commercial rules
    api.platformSettings.get().catch(console.error);

    // Fetch dynamic notifications from DB for customer app
    fetch(`${API_BASE}/admin/notifications`)
      .then(res => res.json())
      .then(json => {
        if (json.success && Array.isArray(json.data)) {
          const mapped = json.data.map(n => ({
            ...n,
            id: n._id || n.id,
            time: new Date(n.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
          }));
          dispatch({ type: 'SET_NOTIFICATIONS', payload: mapped });
        }
      })
      .catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const user = useMemo(
    () => state.customers.find((c) => c.id === state.currentCustomerId) || state.customers[0] || null,
    [state.customers, state.currentCustomerId]
  );

  // Latest bookings / toast for the live socket listener (to spot "Pending → Confirmed")
  const bookingsRef = useRef(state.bookings);
  useEffect(() => { bookingsRef.current = state.bookings; }, [state.bookings]);
  const showToastRef = useRef(null);

  useEffect(() => {
    if (user?.id) {
      api.bookings.listByCustomer(user.id).catch(console.error);
    }

    const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:6200/api';
    const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_BASE.replace(/\/api\/?$/, '');

    const socket = io(SOCKET_URL);
    socket.on('system_broadcast', (broadcast) => {
      const isForCustomer = broadcast.audience === 'all' || broadcast.audience === 'customer' || broadcast.audience === 'customers';
      if (isForCustomer) {
        const item = {
          ...broadcast,
          id: broadcast._id || broadcast.id,
          time: 'Just now',
          createdAt: broadcast.createdAt || new Date().toISOString()
        };
        dispatch({ type: 'ADD_NOTIFICATION', payload: item });
        handleRealtimeBookingAlert({
          type: 'SYSTEM_BROADCAST',
          booking: { _id: item.id, customerName: broadcast.title || 'Announcement', salonName: broadcast.message || '' },
          role: 'customer'
        });
      }
    });

    // Salon updated one of MY bookings (Completed / Cancelled / No Show …) → show the new status
    // and refresh the wallet right away (cashback credited / wallet used refunded on the server).
    socket.on('booking_updated', (b) => {
      if (!b || !user?.id || String(b.customerId) !== String(user.id)) return;
      // Salon confirmed my waiting booking → confirmation sound + message
      const id = b._id || b.id;
      const before = (bookingsRef.current || []).find((x) => (x.id || x._id) === id);
      if (before?.status === 'Pending' && b.status === 'Confirmed') {
        handleRealtimeBookingAlert({ type: 'BOOKING_CONFIRMED', booking: b, role: 'customer' });
        showToastRef.current?.(`✅ ${b.salonName || 'Salon'} confirmed your booking for ${b.time}`);
      }
      dispatch({ type: 'SET_BOOKINGS', payload: [{ ...b, id: b._id || b.id }] });
      if (localStorage.getItem('instaatrim_token')) api.customers.fetchMyProfile().catch(() => {});
    });

    let unsubscribeFCM = null;
    if (messaging) {
      unsubscribeFCM = onMessage(messaging, (payload) => {
        const data = payload.data || {};
        const title = payload.notification?.title || data.title;
        const body = payload.notification?.body || data.body;
        if (title && body) {
          const item = {
            id: data.id || `fcm-${Date.now()}`,
            title,
            message: body,
            audience: data.audience || 'customer',
            createdAt: new Date().toISOString(),
            time: 'Just now'
          };
          dispatch({ type: 'ADD_NOTIFICATION', payload: item });
        }
      });
    }

    return () => {
      socket.disconnect();
      if (typeof unsubscribeFCM === 'function') unsubscribeFCM();
    };

  }, [user?.id]);

  // ---------------- Locations (shared store & persistent current location) ----------------
  // ---------------- Locations (shared store & persistent current location) ----------------
  const [currentLocation, setCurrentLocationState] = useState(() => {
    try {
      const saved = localStorage.getItem('instaatrim_current_location');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      id: 'loc-default',
      area: 'Detecting Location...',
      // No hardcoded city — filled from live GPS or the customer's chosen location
      city: '',
      landmark: '',
      address: 'Detecting your live location...',
      pincode: '',
      lat: null,
      lng: null,
      isGPS: true
    };
  });

  const setCurrentLocation = useCallback((loc, isManual = false) => {
    if (!loc) return;
    const cleanLoc = {
      id: loc.id || ('loc-' + Date.now()),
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
    try {
      localStorage.setItem('instaatrim_current_location', JSON.stringify(cleanLoc));
      if (isManual) {
        localStorage.setItem('instaatrim_manual_location_chosen', 'true');
      } else if (loc.isGPS) {
        localStorage.removeItem('instaatrim_manual_location_chosen');
      }
    } catch {}
    if (loc.id && api?.locations?.setCurrent) {
      api.locations.setCurrent(loc.id).catch(() => {});
    }
  }, []);

  // Auto-detect real live device location on initial load (only if user hasn't manually set a location)
  useEffect(() => {
    const isManual = localStorage.getItem('instaatrim_manual_location_chosen');
    // If user has explicitly selected a location (e.g. Agra, Bhopal), do NOT overwrite on refresh
    if (isManual === 'true') {
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      import('../../../shared/lib/geo').then(({ requestCurrentPosition, reverseGeocode }) => {
        requestCurrentPosition()
          .then(({ lat, lng }) => reverseGeocode(lat, lng))
          .then((detected) => {
            if (detected && detected.area) {
              setCurrentLocation({
                ...detected,
                isGPS: true
              }, false);
            }
          })
          .catch((err) => {
            console.log('[Location] Auto-detect notice:', err?.message || err);
          });
      });
    }
  }, [setCurrentLocation]);
  const savedLocations = useMemo(
    () => {
      const list = user ? state.locations.filter((l) => l.userId === user.id) : [];
      if (currentLocation && !list.some(l => l.id === currentLocation.id)) {
        return [currentLocation, ...list];
      }
      return list;
    },
    [state.locations, user?.id, currentLocation]
  );
  const addLocation = useCallback(
    async (data) => {
      if (!user) throw new Error('Not logged in');
      const loc = await api.locations.add(user.id, data);
      await api.locations.setCurrent(loc.id);
      return loc;
    },
    [user?.id]
  );

  // ---------------- Cart (transient, local to this checkout session) ----------------
  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = localStorage.getItem('instaatrim_cart');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [appliedCoupon, setAppliedCoupon] = useState(() => {
    try {
      const saved = localStorage.getItem('instaatrim_applied_coupon');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [isCartOpen, setIsCartOpen] = useState(() => {
    try {
      return localStorage.getItem('instaatrim_is_cart_open') === 'true';
    } catch { return false; }
  });

  const [bookingSlot, setBookingSlot] = useState(() => {
    // Default slot "Tomorrow" must carry tomorrow's real date (otherwise the booking is saved without a date)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const defaultSlot = { type: 'Scheduled', dateKey: dateKey(tomorrow), date: 'Tomorrow', time: '11:00 AM' };
    try {
      const saved = localStorage.getItem('instaatrim_booking_slot');
      if (!saved) return defaultSlot;
      const parsed = JSON.parse(saved);
      // Old saved slot without a real date, or a date already in the past → use the default
      if (parsed.type !== 'Instant' && (!parsed.dateKey || parsed.dateKey < dateKey(new Date()))) return defaultSlot;
      return parsed;
    } catch {
      return defaultSlot;
    }
  });

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('instaatrim_cart', JSON.stringify(cartItems));
  }, [cartItems]);

  useEffect(() => {
    if (appliedCoupon) {
      localStorage.setItem('instaatrim_applied_coupon', JSON.stringify(appliedCoupon));
    } else {
      localStorage.removeItem('instaatrim_applied_coupon');
    }
  }, [appliedCoupon]);

  useEffect(() => {
    localStorage.setItem('instaatrim_booking_slot', JSON.stringify(bookingSlot));
  }, [bookingSlot]);

  const [isSlotPickerOpen, setIsSlotPickerOpen] = useState(false);

  const [isReferModalOpen, setIsReferModalOpen] = useState(false);
  const [isEliteModalOpen, setIsEliteModalOpen] = useState(false);
  const [isBookingFlowOpen, setIsBookingFlowOpen] = useState(() => {
    try {
      return localStorage.getItem('instaatrim_is_booking_open') === 'true';
    } catch { return false; }
  });
  const [preferredProduct, setPreferredProduct] = useState(null);

  useEffect(() => {
    localStorage.setItem('instaatrim_is_cart_open', isCartOpen);
  }, [isCartOpen]);

  useEffect(() => {
    localStorage.setItem('instaatrim_is_booking_open', isBookingFlowOpen);
  }, [isBookingFlowOpen]);

  useEffect(() => {
    if (!user?.id || !user.isLoggedIn || !localStorage.getItem('instaatrim_token')) {
      draftSyncCustomerId.current = null;
      return;
    }

    if (draftSyncCustomerId.current === user.id) return;
    draftSyncCustomerId.current = user.id;
    skipDraftSaveForCustomer.current = user.id;

    const draftPatch = {};
    if (Array.isArray(user.cartItems) && user.cartItems.length > 0) {
      setCartItems(user.cartItems);
    } else {
      draftPatch.cartItems = cartItems;
    }
    if (user.bookingSlot) {
      setBookingSlot(user.bookingSlot);
    } else {
      draftPatch.bookingSlot = bookingSlot;
    }
    if (Object.keys(draftPatch).length) api.customers.updateProfile(draftPatch).catch(console.error);
  }, [user?.id, user?.isLoggedIn, cartItems, bookingSlot]);

  useEffect(() => {
    if (!user?.isLoggedIn || !localStorage.getItem('instaatrim_token')) return;
    if (draftSyncCustomerId.current !== user.id) return;
    if (skipDraftSaveForCustomer.current === user.id) {
      skipDraftSaveForCustomer.current = null;
      return;
    }
    api.customers.updateProfile({ cartItems, bookingSlot }).catch(console.error);
  }, [cartItems, bookingSlot, user?.id, user?.isLoggedIn]);

  // ---------------- Service Detail Modal-to-Fullscreen State ----------------
  const [activeDetailService, setActiveDetailService] = useState(null);
  const [serviceModalStage, setServiceModalStage] = useState('closed'); // 'closed' | 'modal' | 'fullscreen'

  const openServiceDetail = useCallback((service, initialStage = 'modal') => {
    setActiveDetailService(service);
    setServiceModalStage(initialStage);
  }, []);

  const closeServiceDetail = useCallback(() => {
    setServiceModalStage('closed');
    setTimeout(() => {
      setActiveDetailService(null);
    }, 280);
  }, []);

  const [toastMessage, setToastMessage] = useState(null);
  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);
  useEffect(() => { showToastRef.current = showToast; }, [showToast]);

  const addToCart = useCallback(
    (rawService, salon) => {
      // Apply the best live DB offer for this salon's real service (price shown = price charged)
      const offerSalonId = salon ? (salon._id || salon.id) : rawService.salonId;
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
            offerCashback: best.offerCashback // other half of the offer → wallet after service
          }
        : { ...rawService, basePrice };

      setCartItems((prev) => {
        const incomingSalonId = salon ? salon.id : service.salonId;
        const existingSalonId = prev[0]?.salonId;
        const base = existingSalonId && existingSalonId !== incomingSalonId ? [] : prev;
        
        const exists = base.find((item) => item.id === service.id);
        if (exists) {
          return base.map(item => 
            item.id === service.id 
              ? { ...item, quantity: (item.quantity || 1) + 1 } 
              : item
          );
        }

        if (base.length === 0 && prev.length > 0) {
          showToast(`Started a new cart for ${salon ? salon.name : service.salonName}`);
        } else {
          showToast(`Added ${service.name} to cart`);
        }
        return [
          ...base,
          {
            ...service,
            salonId: incomingSalonId,
            salonName: salon ? salon.name : service.salonName,
            // DB services use `duration` (in minutes as number), slot picker needs `durationMinutes`
            durationMinutes: service.durationMinutes || (typeof service.duration === 'number' ? service.duration : 30),
            quantity: 1
          }
        ];
      });
    },
    [showToast, state.offers]
  );

  // Admin / salon / other tabs share the same browser store and can overwrite the logged-in
  // customer. If a valid login token exists but the customer looks logged out, restore from DB.
  const restoringSessionRef = useRef(false);
  useEffect(() => {
    if (user?.isLoggedIn && /^[a-f0-9]{24}$/i.test(String(user?.id || ''))) return;
    if (!localStorage.getItem('instaatrim_token') || restoringSessionRef.current) return;
    restoringSessionRef.current = true;
    api.customers.restoreSession().finally(() => {
      restoringSessionRef.current = false;
    });
  }, [user?.isLoggedIn, user?.id]);

  // When live offers load / change, re-price items already in the cart so the cart always
  // matches what the server will charge (server re-checks prices at booking time).
  useEffect(() => {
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
          return prev.map(item => 
            item.id === serviceId 
              ? { ...item, quantity: item.quantity - 1 } 
              : item
          );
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
    localStorage.removeItem('instaatrim_cart');
    localStorage.removeItem('instaatrim_applied_coupon');
  }, []);

  const applyCoupon = useCallback(
    async (code) => {
      const coupon = await api.coupons.findByCode(code);
      if (coupon) {
        if (coupon.firstBookingOnly && !isFirstBookingForCustomer(state, user.id)) {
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

  const cartSummary = useMemo(() => {
    const subtotal = cartItems.reduce((acc, item) => acc + ((item.price || 0) * (item.quantity || 1)), 0);
    const originalSubtotal = cartItems.reduce((acc, item) => acc + ((item.originalPrice || item.price || 0) * (item.quantity || 1)), 0);
    let discount = 0;
    if (appliedCoupon && subtotal >= (appliedCoupon.minOrder || 0)) {
      discount = computeDiscount(appliedCoupon, subtotal);
    }
    
    // Dynamic rules from DB Platform Settings
    const settings = state.platformSettings || {};
    // Elite members get 0 convenience fee
    const convenienceFee = user?.is_elite ? 0 : (Number(settings.convenienceFee) || 0);
    const taxRatePercent = Number(settings.taxRatePercent) || 0;
    // Safety & Hygiene Kit fee per booking — set by admin in Platform Settings (0 = free)
    const safetyHygieneFee = cartItems.length > 0 ? Math.max(0, Number(settings.safetyHygieneFee) || 0) : 0;
    // Stylist fee — only when the customer picked a specific stylist ("Any Stylist" = no fee). Same rule as backend.
    const stylistName = cartItems.length > 0 && pickedStylistId(bookingSlot) ? bookingSlot.staffName : null;
    const stylistFee = stylistName ? Math.max(0, Number(settings.stylistFee) || 0) : 0;
    
    const taxableAmount = Math.max(0, subtotal - discount);
    const taxAmount = Math.round((taxableAmount * taxRatePercent) / 100);

    // Booking rewards — % set by admin in Platform Settings (0 = off). Same rules as the backend.
    const pct = (v, d) => (v === undefined || v === null || Number.isNaN(Number(v)) ? d : Math.max(0, Number(v)));
    const instantDiscountPercent = 0; // Instant discount removed — not applied on bookings (same as backend)
    const walletCashbackPercent = pct(settings.walletCashbackPercent, 20);
    const walletRedeemPercent = pct(settings.walletRedeemPercent, 50);
    const instantDiscount = Math.round((subtotal * instantDiscountPercent) / 100);
    // + wallet half of every applied offer (credited after the service, like the platform cashback)
    const offerWalletCashback = cartItems.reduce((acc, item) => acc + (Number(item.offerCashback) || 0) * (item.quantity || 1), 0);
    // Display only (not used in the payable): the instant half of the offers, already inside `subtotal`
    const offerInstantDiscount = cartItems.reduce((acc, item) => acc + (Number(item.offerSavings) || 0) * (item.quantity || 1), 0);
    const walletCashback = Math.round((subtotal * walletCashbackPercent) / 100) + offerWalletCashback;
    const walletBalance = Number(user?.wallet_balance) || 0;
    const walletRedeemed = Math.min(
      Math.round((walletBalance * walletRedeemPercent) / 100),
      Math.max(0, subtotal - instantDiscount - discount)
    );

    // What the customer actually pays (same everywhere: cart, checkout, booking)
    const payableBeforeTax = Math.max(0, subtotal - instantDiscount - discount - walletRedeemed + convenienceFee + safetyHygieneFee + stylistFee);
    const finalAmount = payableBeforeTax + taxAmount;
    const totalSavings = originalSubtotal - taxableAmount;

    return {
      subtotal, originalSubtotal, discount, taxAmount, taxRatePercent, convenienceFee, safetyHygieneFee, stylistFee, stylistName, finalAmount, totalSavings,
      instantDiscount, instantDiscountPercent, walletCashback, walletCashbackPercent, offerWalletCashback, offerInstantDiscount,
      walletBalance, walletRedeemed, walletRedeemPercent, payableBeforeTax
    };
  }, [cartItems, appliedCoupon, state.platformSettings, user?.is_elite, user?.wallet_balance, bookingSlot]);

  // ---------------- Bookings (shared store) ----------------
  const bookings = useMemo(() => user ? state.bookings.filter((b) => b.customerId === user.id) : [], [state.bookings, user?.id]);

  const createBooking = useCallback(
    async (bookingData) => {
      // Must be a real logged-in customer from DB (not a demo / fallback record),
      // otherwise the booking and wallet cashback go to the wrong account.
      if (!user?.isLoggedIn || !/^[a-f0-9]{24}$/i.test(String(user?.id || '')) || !localStorage.getItem('instaatrim_token')) {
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
        // other times (same day) the customer is OK with — the salon confirms one
        altTimes: bookingSlot.type === 'Instant' ? [] : (Array.isArray(bookingSlot.altTimes) ? bookingSlot.altTimes : []),
        services: cartItems.length > 0 ? cartItems.map((i) => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity || 1, duration: i.duration })) : bookingData.items || [],
        totalAmount: cartSummary.subtotal,
        discountAmount: cartSummary.discount,
        instantDiscount: cartSummary.instantDiscount,
        walletRedeemed: cartSummary.walletRedeemed,
        walletCashback: cartSummary.walletCashback,
        finalPaid: cartSummary.finalAmount,
        // same bill rows the customer saw in the cart → shown again in My Bookings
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
          // each service's price exactly as the cart showed it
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
      // Wallet changed on the server (wallet used + cashback earned) → pull the fresh balance
      api.customers.fetchMyProfile().catch(() => {});
      return booking;
    },
    [user?.id, user?.name, user?.phone, currentLocation, bookingSlot, cartItems, cartSummary, appliedCoupon, preferredProduct, clearCart]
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
    async (bookingId, dateKey, newTime, newDateLabel, altTimes = []) => {
      try {
        const updated = await api.bookings.reschedule(bookingId, { dateKey, time: newTime, altTimes });
        showToast(updated?.status === 'Pending'
          ? `New time sent to the salon (${newDateLabel || dateKey}, ${newTime}). The salon will confirm it within 15 mins.`
          : `Booking ${bookingId} rescheduled to ${newDateLabel || dateKey}, ${newTime}`);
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
    [user?.name, showToast]
  );

  // ---------------- Notifications & Broadcasts ----------------
  const notifications = useMemo(
    () => (state.notifications || []).filter(
      (n) => n.audience === 'all' || n.audience === 'customer' || n.audience === 'customers' || (user && n.audienceId === user.id)
    ),
    [state.notifications, user?.id]
  );

  const markNotificationRead = useCallback((notificationId) => {
    api.notifications.markRead(notificationId).catch(() => { });
  }, []);

  // ---------------- Support Tickets ----------------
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
          messages: [
            {
              sender: 'customer',
              senderName: user.name || 'Customer',
              text: messageText,
              timestamp: new Date().toISOString()
            }
          ]
        });
        showToast('Support ticket sent! Our team will respond shortly.');
      } catch (e) {
        showToast(e.message || 'Could not submit support ticket');
      }
    },
    [user, showToast]
  );

  // ---------------- Editorial Items & Elite Plan ----------------
  const skincareItems = state.skincareItems || [];
  const trendsItems = state.trendsItems || [];
  const elitePlan = state.elitePlan || {};

  // ---------------- Favourites (persisted on the customer profile) ----------------
  const favoriteSalonIds = user?.favoriteSalonIds || [];

  const toggleFavorite = useCallback(
    (salonId) => {
      const exists = favoriteSalonIds.includes(salonId);
      const next = exists ? favoriteSalonIds.filter((id) => id !== salonId) : [...favoriteSalonIds, salonId];
      api.customers.updateProfile({ favoriteSalonIds: next }).catch(() => { });
      showToast(exists ? 'Removed from favorites' : 'Saved to favorites');
    },
    [favoriteSalonIds, showToast]
  );

  // ---------------- Auth ----------------
  const login = useCallback(
    (phone, name = 'Customer') => {
      api.customers
        .loginWithPhone(phone, name)
        .then(() => showToast('Logged in successfully'))
        .catch(() => showToast('Login failed, please try again'));
    },
    [showToast]
  );

  const loginWithProvider = useCallback(
    (provider, profile) => {
      api.customers
        .loginWithProvider(provider, profile)
        .then(() => showToast(`Logged in with ${provider}`))
        .catch(() => showToast('Login failed, please try again'));
    },
    [showToast]
  );

  const logout = useCallback(() => {
    return api.customers
      .logout()
      .then(() => showToast('Logged out'))
      .catch(() => { });
  }, [showToast]);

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
      // Ignore errors silently
    }
  }, []);

  return (
    <CustomerContext.Provider
      value={{
        user,
        login,
        loginWithProvider,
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
      {toastMessage && (
        <div className="fixed top-16 lg:top-20 left-1/2 -translate-x-1/2 z-50 bg-stone-900/90 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg backdrop-blur-md transition-all animate-bounce">
          {toastMessage}
        </div>
      )}
    </CustomerContext.Provider>
  );
};

export const useCustomer = () => {
  const context = useContext(CustomerContext);
  if (!context) {
    throw new Error('useCustomer must be used within a CustomerProvider');
  }
  return context;
};
