// Customer-app API layer, ported from the web shared/services/api.js.
// Only the calls the customer app uses are kept; each one has the same name,
// endpoint, payload, response mapping and store dispatches as the web, so
// screens and the CustomerContext behave identically. All requests go
// through apiFetch (timeout + X-Customer-Token, no automatic retries).
//
// Admin / salon-partner methods are intentionally not ported (other apps).

import { getState, dispatch } from '../store/bridge';
import { withLatency, ApiError } from './latency';
import { newReviewId, newAddressId, newTicketId, newNotificationId } from '../lib/ids';
import { BOOKING_STATUS, canTransition } from '../lib/bookingStatus';
import { apiFetch as fetch } from './http';
import { storage, TOKEN_KEY, getCustomerToken } from './storage';
import { API_BASE } from '../../config';

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

const getAuthToken = () => getCustomerToken();
const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getAuthToken()}`
});

// =============================================================================
// Auth (phone OTP) — the web AuthPage called these endpoints inline
// =============================================================================
const auth = {
  sendOtp: async (phone) => {
    const res = await fetch(`${API_BASE}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new ApiError(json.message || 'Failed to send OTP', 'OTP_SEND_FAILED');
    return json; // { success, message, isNewUser }
  },

  verifyOtp: async (phone, otp) => {
    const res = await fetch(`${API_BASE}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, otp })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new ApiError(json.message || 'Invalid OTP', 'OTP_VERIFY_FAILED');
    return json; // { success, token, isNewUser, customer }
  },

  saveFcmToken: async (token, platform = 'android') => {
    if (!getAuthToken()) return false;
    const res = await fetch(`${API_BASE}/auth/save-fcm-token`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ token, platform })
    });
    return res.ok;
  }
};

// =============================================================================
// Salons
// =============================================================================
const salons = {
  get: async (salonId) => {
    try {
      const res = await fetch(`${API_BASE}/salons/${salonId}`);
      const json = await res.json();
      if (!res.ok) throw new ApiError(json.message || `Salon ${salonId} not found`, 'NOT_FOUND');
      const data = json.data;
      dispatch({ type: 'PATCH_SALON', payload: { salonId, patch: data } });
      return data;
    } catch (e) {
      const salon = (getState().salons || []).find((s) => s.id === salonId);
      if (!salon) throw new ApiError(`Salon ${salonId} not found`, 'NOT_FOUND');
      return clone(salon);
    }
  }
};

// No salon photo? Use the admin category banner (DB) — never a stock image.
const withServiceImage = (svc) => {
  if (!svc || svc.image) return svc;
  const cat = (getState().categories || []).find(
    (c) => (c.name || '').trim().toLowerCase() === String(svc.category || '').trim().toLowerCase()
  );
  return { ...svc, image: (cat && cat.image) || '' };
};

const services = {
  listBySalon: async (salonId) => {
    try {
      const res = await fetch(`${API_BASE}/services?salonId=${salonId}`);
      if (res.ok) {
        const json = await res.json();
        const mapped = (json.data || []).map((s) =>
          withServiceImage({
            ...s,
            id: s._id || s.id,
            name: s.name || s.title || 'Service',
            salonId: s.salonId ? s.salonId._id || s.salonId.id || s.salonId.toString() : salonId
          })
        );
        dispatch({ type: 'REPLACE_SALON_SERVICES', payload: { salonId, services: mapped } });
        return clone(mapped);
      }
    } catch (e) {
      // offline → cached list below
    }
    return clone(getState().services.filter((s) => s.salonId === salonId));
  },

  listAll: async () => {
    try {
      const res = await fetch(`${API_BASE}/services`);
      if (res.ok) {
        const json = await res.json();
        const mapped = json.data.map((s) =>
          withServiceImage({
            ...s,
            id: s._id,
            name: s.name || s.title || 'Service',
            salonId: s.salonId ? s.salonId._id || s.salonId.id || String(s.salonId) : s.salonId
          })
        );
        dispatch({ type: 'REPLACE_ALL_SERVICES', payload: mapped });
        return clone(mapped);
      }
    } catch (e) {
      // offline → cached list below
    }
    return clone(getState().services || []);
  }
};

// =============================================================================
// Bookings
// =============================================================================
const bookings = {
  listByCustomer: async (customerId) => {
    try {
      const res = await fetch(`${API_BASE}/bookings/customer/${customerId}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      const bks = json.data.map((b) => ({ ...b, id: b._id }));
      dispatch({ type: 'SET_BOOKINGS', payload: bks });
      return bks;
    } catch (e) {
      return clone(getState().bookings.filter((b) => b.customerId === customerId));
    }
  },

  // GET /bookings/:id (BookingConfirmationPage fallback when the booking isn't in the store)
  getRemote: async (bookingId) => {
    const res = await fetch(`${API_BASE}/bookings/${bookingId}`);
    const json = await res.json();
    if (json.success && json.data) return { ...json.data, id: json.data._id || json.data.id };
    return null;
  },

  create: async (payload) => {
    // A booking is confirmed ONLY when it is saved in DB. Never re-sent automatically.
    let res;
    try {
      res = await fetch(`${API_BASE}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      throw new ApiError('Could not reach the server. Please check your internet and try again.', 'NETWORK');
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success || !json.data?._id) {
      throw new ApiError(`Booking failed: ${json.message || 'Please try again.'}`, json.code || 'BOOKING_FAILED');
    }
    const newBooking = { ...json.data, id: json.data._id };
    dispatch({ type: 'ADD_BOOKING', payload: newBooking });
    return newBooking;
  },

  updateStatus: async (bookingId, status, extra = {}, { force = false } = {}) => {
    try {
      const res = await fetch(`${API_BASE}/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, ...extra })
      });
      const json = await res.json();
      if (res.status >= 400 && res.status < 500) throw new ApiError(json.message || 'Could not update booking', json.code || 'REJECTED');
      if (!json.success) throw new Error(json.message || 'Failed to update status');
      const updatedBooking = { ...json.data, id: json.data._id };
      dispatch({ type: 'UPDATE_BOOKING_STATUS', payload: { bookingId, status: updatedBooking.status, extra, force } });
      return updatedBooking;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      // Same fallback as the web: apply locally if the transition is legal
      const current = getState().bookings.find((b) => b.id === bookingId);
      if (!current) throw new ApiError(`Booking ${bookingId} not found`, 'NOT_FOUND');
      if (!force && !canTransition(current.status, status)) {
        throw new ApiError(`Cannot move booking from "${current.status}" to "${status}".`, 'ILLEGAL_TRANSITION');
      }
      dispatch({ type: 'UPDATE_BOOKING_STATUS', payload: { bookingId, status, extra, force } });
      return clone({ ...current, status, ...extra });
    }
  },

  reschedule: async (bookingId, { dateKey: newDateKey, time, altTimes = [] }) => {
    try {
      const res = await fetch(`${API_BASE}/bookings/${bookingId}/reschedule`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dateKey: newDateKey, time, altTimes })
      });
      const json = await res.json();
      if (res.status >= 400 && res.status < 500) throw new ApiError(json.message || 'Could not reschedule booking', json.code || 'REJECTED');
      if (!json.success) throw new Error(json.message || 'Failed to reschedule booking');
      const updatedBooking = { ...json.data, id: json.data._id };
      dispatch({ type: 'PATCH_BOOKING', payload: { bookingId, patch: updatedBooking } });
      return updatedBooking;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      const patch = { dateKey: newDateKey, time, status: BOOKING_STATUS.CONFIRMED };
      dispatch({ type: 'PATCH_BOOKING', payload: { bookingId, patch } });
      const current = getState().bookings.find((b) => b.id === bookingId);
      return clone({ ...current, ...patch });
    }
  },

  addRating: (bookingId, { rating, review }) =>
    withLatency(() => {
      dispatch({ type: 'PATCH_BOOKING', payload: { bookingId, patch: { rating, review } } });
      return true;
    })
};

// =============================================================================
// Offers & Coupons
// =============================================================================
const readOfferJson = async (res, fallback) => {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) throw new ApiError(json.message || fallback, 'OFFER_ERROR');
  return json;
};

const offers = {
  listLive: async (salonId) => {
    try {
      const qs = salonId ? `?salonId=${encodeURIComponent(salonId)}` : '';
      const res = await fetch(`${API_BASE}/offers${qs}`);
      const json = await readOfferJson(res, 'Could not load offers');
      const list = json.data || [];
      if (!salonId) dispatch({ type: 'SET_OFFERS', payload: list });
      return clone(list);
    } catch (e) {
      return clone(getState().offers || []);
    }
  }
};

const coupons = {
  list: async () => {
    try {
      const res = await fetch(`${API_BASE}/coupons`);
      const json = await res.json();
      return json.data || [];
    } catch (e) {
      return [];
    }
  },
  findByCode: async (code) => {
    try {
      const res = await fetch(`${API_BASE}/coupons`);
      const json = await res.json();
      return json.data?.find((c) => c.code.toLowerCase() === String(code).trim().toLowerCase()) || null;
    } catch (e) {
      return null;
    }
  }
};

// =============================================================================
// Reviews
// =============================================================================
const reviews = {
  listBySalon: async (salonId) => {
    try {
      const res = await fetch(`${API_BASE}/reviews/salon/${salonId}`);
      const json = await res.json();
      if (res.ok) {
        const data = (json.data || []).map((r) => ({ ...r, id: r._id || r.id }));
        dispatch({ type: 'SET_REVIEWS_BY_SALON', payload: { salonId, reviews: data } });
        return data;
      }
    } catch (e) {
      // offline → cached
    }
    return clone(getState().reviews.filter((r) => r.salonId === salonId));
  },

  add: async (salonId, data) => {
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ salonId, ...data })
      });
      const json = await res.json();
      if (res.ok && json.data) {
        const review = { ...json.data, id: json.data._id || json.data.id };
        dispatch({ type: 'ADD_REVIEW', payload: review });
        return clone(review);
      }
    } catch (e) {
      // fall through to the local copy, as on the web
    }
    const review = { id: newReviewId(), salonId, reply: null, verifiedBooking: true, date: 'Just now', ...data };
    dispatch({ type: 'ADD_REVIEW', payload: review });
    return clone(review);
  }
};

// =============================================================================
// Locations (saved on the customer profile)
// =============================================================================
const locations = {
  add: async (userId, data) => {
    const existing = getState().locations.filter((location) => location.userId === userId);
    const loc = { id: newAddressId(), userId, isCurrent: existing.length === 0, ...data };
    const next = [...existing, loc];
    dispatch({ type: 'SET_CUSTOMER_LOCATIONS', payload: { userId, locations: next } });
    await customers.updateProfile({ savedLocations: next });
    return clone(loc);
  },

  setCurrent: async (locationId) => {
    const current = getState().locations.find((location) => location.id === locationId);
    if (!current) return false;
    const next = getState()
      .locations.filter((location) => location.userId === current.userId)
      .map((location) => ({ ...location, isCurrent: location.id === locationId }));
    dispatch({ type: 'SET_CUSTOMER_LOCATIONS', payload: { userId: current.userId, locations: next } });
    await customers.updateProfile({ savedLocations: next });
    return true;
  }
};

// =============================================================================
// Holds — local slot locks (15-min TTL), exactly as on the web
// =============================================================================
const holds = {
  create: (hold) =>
    withLatency(() => {
      dispatch({ type: 'ADD_HOLD', payload: hold });
      return clone(hold);
    }),
  release: (holdId) =>
    withLatency(() => {
      dispatch({ type: 'REMOVE_HOLD', payload: { holdId } });
      return true;
    })
};

// =============================================================================
// Notifications (local read state, as on the web)
// =============================================================================
const notifications = {
  create: (data) =>
    withLatency(() => {
      const notification = { id: newNotificationId(), isRead: false, createdAt: new Date().toISOString(), ...data };
      dispatch({ type: 'ADD_NOTIFICATION', payload: notification });
      return clone(notification);
    }),
  markRead: (notificationId) =>
    withLatency(() => {
      dispatch({ type: 'MARK_NOTIFICATION_READ', payload: { notificationId } });
      return true;
    })
};

// =============================================================================
// Support tickets
// =============================================================================
const tickets = {
  create: async (data) => {
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(data)
      });
      const json = await res.json();
      if (res.ok && json.data) {
        const ticket = { ...json.data, id: json.data._id || json.data.id };
        dispatch({ type: 'ADD_TICKET', payload: ticket });
        return clone(ticket);
      }
    } catch (e) {
      // fall through to the local copy, as on the web
    }
    const ticket = { id: newTicketId(), status: 'Open', createdAt: new Date().toISOString(), messages: [], ...data };
    dispatch({ type: 'ADD_TICKET', payload: ticket });
    return clone(ticket);
  }
};

// =============================================================================
// Customers
// =============================================================================
const mapCustomerFromApi = (customer, fallback = {}) => ({
  ...fallback,
  id: String(customer.id || customer._id || fallback.id || ''),
  isLoggedIn: true,
  name: customer.name || fallback.name || 'Customer',
  phone: customer.phone || fallback.phone || '',
  email: customer.email || fallback.email || '',
  gender: customer.gender || fallback.gender || 'female',
  dob: customer.dob || fallback.dob || null,
  is_elite: customer.is_elite ?? fallback.is_elite ?? false,
  wallet_balance: customer.wallet_balance !== undefined ? customer.wallet_balance : fallback.wallet_balance || 0,
  referral_code: customer.referral_code || fallback.referral_code || null,
  favoriteSalonIds: (customer.favorite_salon_ids || fallback.favoriteSalonIds || []).map(String),
  savedLocations: (customer.saved_locations || fallback.savedLocations || []).map((location) => ({
    ...location,
    userId: String(customer.id || customer._id || fallback.id || location.userId)
  })),
  cartItems: customer.cart_items || fallback.cartItems || [],
  bookingSlot: customer.booking_slot || fallback.bookingSlot || null,
  authProvider: customer.auth_provider || fallback.authProvider || 'otp',
  notificationPrefs: fallback.notificationPrefs || { push: true, sms: true, email: true, whatsapp: false, marketing: false }
});

const clearLocalSession = () => {
  storage.removeItem(TOKEN_KEY);
  storage.removeItem('instaatrim_customer');
  dispatch({ type: 'LOGOUT_CUSTOMER' });
};

const customers = {
  // Called after OTP verified — syncs the real DB profile into the local store
  loginWithPhone: async (phone, name) => {
    const token = getAuthToken();
    if (token) {
      try {
        const res = await fetch(`${API_BASE}/customers/me`, { headers: authHeaders() });
        if (res.ok) {
          const data = await res.json();
          const record = mapCustomerFromApi(data.customer, { name, phone, email: `${phone}@drimstyle.com` });
          dispatch({ type: 'SET_CUSTOMER_LOCATIONS', payload: { userId: record.id, locations: record.savedLocations } });
          dispatch({ type: 'UPSERT_CUSTOMER', payload: record });
          storage.setItem('instaatrim_customer', JSON.stringify(data.customer));
          return clone(record);
        }
      } catch (_) {
        // fall through
      }
    }
    return null;
  },

  // App start: restore the logged-in customer from DB using the saved token.
  restoreSession: async () => {
    const token = getAuthToken();
    if (!token) return null;
    try {
      const res = await fetch(`${API_BASE}/customers/me`, {
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      });
      if (res.status === 401) {
        clearLocalSession(); // token expired / invalid → real logout
        return null;
      }
      if (!res.ok) return null; // server down → keep current state
      const data = await res.json();
      if (!data?.customer) return null;
      const record = mapCustomerFromApi(data.customer);
      dispatch({ type: 'SET_CUSTOMER_LOCATIONS', payload: { userId: record.id, locations: record.savedLocations } });
      dispatch({ type: 'UPSERT_CUSTOMER', payload: record });
      storage.setItem('instaatrim_customer', JSON.stringify(data.customer));
      return clone(record);
    } catch (_) {
      return null; // network error → don't log out
    }
  },

  logout: async () => {
    try {
      if (getAuthToken()) {
        await fetch(`${API_BASE}/auth/logout`, { method: 'POST', headers: authHeaders() });
      }
    } catch (_) {
      // proceed with local logout
    }
    clearLocalSession();
    return true;
  },

  clearLocalSession,

  updateProfile: async (patch) => {
    try {
      if (getAuthToken()) {
        const res = await fetch(`${API_BASE}/customers/me`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify(patch)
        });
        if (res.ok) {
          const data = await res.json();
          dispatch({ type: 'PATCH_CURRENT_CUSTOMER', payload: { ...patch, ...mapCustomerFromApi(data.customer) } });
          const state = getState();
          return clone(state.customers.find((c) => c.id === state.currentCustomerId));
        }
        const json = await res.json().catch(() => ({}));
        if (res.status >= 400 && res.status < 500) throw new ApiError(json.message || 'Could not update profile', 'PROFILE_REJECTED');
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
      // network → local update below (same as web)
    }
    dispatch({ type: 'PATCH_CURRENT_CUSTOMER', payload: patch });
    const state = getState();
    return clone(state.customers.find((c) => c.id === state.currentCustomerId));
  },

  fetchMyProfile: async () => {
    try {
      if (getAuthToken()) {
        const res = await fetch(`${API_BASE}/customers/me`, { headers: authHeaders() });
        if (res.ok) {
          const data = await res.json();
          const record = mapCustomerFromApi(data.customer);
          dispatch({ type: 'SET_CUSTOMER_LOCATIONS', payload: { userId: record.id, locations: record.savedLocations } });
          dispatch({ type: 'PATCH_CURRENT_CUSTOMER', payload: record });
        }
      }
    } catch (_) {
      // ignore
    }
    const state = getState();
    return clone(state.customers.find((c) => c.id === state.currentCustomerId));
  },

  // Elite membership activation after a verified payment (EliteModal on the web)
  activateElite: async (customerId) => {
    const res = await fetch(`${API_BASE}/customers/${customerId}/elite`, { method: 'PATCH' });
    const data = await res.json().catch(() => ({}));
    if (!data.success) throw new ApiError('Failed to update membership', 'ELITE_FAILED');
    return data;
  }
};

// =============================================================================
// Payments (Razorpay test mode) — order + signature verification on the server
// =============================================================================
const payments = {
  createOrder: async (amount) => {
    const res = await fetch(`${API_BASE}/payments/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount })
    });
    const data = await res.json().catch(() => ({}));
    if (!data.success) throw new ApiError(data.message || 'Failed to initialize payment', 'PAYMENT_INIT_FAILED');
    return data.data; // { id, amount, currency }
  },
  verify: async ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) => {
    const res = await fetch(`${API_BASE}/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ razorpay_order_id, razorpay_payment_id, razorpay_signature })
    });
    const data = await res.json().catch(() => ({}));
    if (!data.success) throw new ApiError('Payment verification failed', 'PAYMENT_VERIFY_FAILED');
    return data;
  }
};

// =============================================================================
// Catalogue / content
// =============================================================================
const ads = {
  getAll: async () => {
    dispatch({ type: 'SET_ADS_LOADING', payload: true });
    try {
      const res = await fetch(`${API_BASE}/ads`, { headers: authHeaders() });
      const json = await res.json();
      if (!res.ok || json.success !== true || !Array.isArray(json.data)) {
        throw new Error(json.message || `Ads request failed (${res.status})`);
      }
      const apiAds = json.data.map((ad) => ({
        ...ad,
        id: ad._id,
        image: ad.images && ad.images.length > 0 ? ad.images[0] : ad.image
      }));
      const heroBanners = apiAds.filter((ad) => ad.campaignType === 'hero_banner').map((ad) => ({ ...ad, desc: ad.description }));
      dispatch({ type: 'SET_HERO_BANNERS', payload: heroBanners });
      dispatch({ type: 'SET_ADVERTISEMENTS', payload: apiAds });
      dispatch({ type: 'SET_ADS_LOADING', payload: false });
      return apiAds;
    } catch (e) {
      // keep cached
    }
    dispatch({ type: 'SET_ADS_LOADING', payload: false });
    return clone(getState().advertisements || []);
  }
};

const categories = {
  list: async (filters = {}) => {
    try {
      const res = await fetch(`${API_BASE}/categories`, { headers: authHeaders() });
      if (res.ok) {
        const json = await res.json();
        const mapped = json.data.map((cat) => ({ ...cat, id: cat._id }));
        dispatch({ type: 'SET_CATEGORIES', payload: mapped });
        let result = mapped;
        if (filters.onlyActive) result = result.filter((c) => c.isActive !== false);
        if (filters.gender && filters.gender !== 'all') result = result.filter((c) => c.gender === 'unisex' || c.gender === filters.gender);
        return result;
      }
    } catch (e) {
      // fallback below
    }
    let result = clone(getState().categories || []);
    if (filters.onlyActive) result = result.filter((c) => c.isActive !== false);
    if (filters.gender && filters.gender !== 'all') result = result.filter((c) => c.gender === 'unisex' || c.gender === filters.gender);
    return result;
  }
};

const platformSettings = {
  get: async () => {
    try {
      const res = await fetch(`${API_BASE}/platform-settings`);
      const json = await res.json();
      const data = json.data || {};
      dispatch({ type: 'UPDATE_PLATFORM_SETTINGS', payload: data });
      return data;
    } catch (e) {
      return clone(getState().platformSettings);
    }
  }
};

const editorial = {
  getSkincare: async () => {
    try {
      const res = await fetch(`${API_BASE}/rituals?type=skincare`);
      const json = await res.json();
      return json.data || [];
    } catch (e) {
      return [];
    }
  },
  getTrends: async () => {
    try {
      const res = await fetch(`${API_BASE}/rituals?type=trend`);
      const json = await res.json();
      return json.data || [];
    } catch (e) {
      return [];
    }
  }
};

const campaigns = {
  elite: async () => {
    const res = await fetch(`${API_BASE}/page-campaigns/elite`);
    const data = await res.json();
    return data.success && data.data ? data.data : null;
  },
  midpage: async () => {
    const res = await fetch(`${API_BASE}/page-campaigns/midpage`);
    const data = await res.json();
    return data.success && data.data ? data.data : null;
  },
  referral: async () => {
    const res = await fetch(`${API_BASE}/referral/active`);
    const data = await res.json();
    return data.success ? data.data : null;
  }
};

const landing = {
  get: async () => {
    const res = await fetch(`${API_BASE}/landing`);
    const json = await res.json();
    if (!json.success) throw new ApiError(json.message || 'Failed to load landing content');
    return { content: json.data, updatedAt: json.updatedAt };
  }
};

// Raw JSON GET helper for the remaining list endpoints the web fetched inline
// (/salons, /services, /staff, /categories, /admin/notifications, /staff/salon/:id, /stations/salon/:id)
const getList = async (path) => {
  const res = await fetch(`${API_BASE}${path}`);
  return res.json();
};

export const api = {
  auth,
  salons,
  services,
  bookings,
  offers,
  coupons,
  reviews,
  locations,
  holds,
  notifications,
  tickets,
  customers,
  payments,
  ads,
  categories,
  platformSettings,
  editorial,
  campaigns,
  landing,
  getList
};
