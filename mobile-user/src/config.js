// App-wide public configuration. Only client-side, publishable values belong here:
// no database URLs, JWT secrets, Razorpay secret keys, FCM server keys or SMTP/SMS passwords.

// Deployed backend (confirmed by the project owner). The web app reads VITE_API_URL.
export const API_BASE = 'https://drimstyle.com/api';

// socket.io lives on the same host without the /api suffix (same rule as the web app).
export const SOCKET_URL = API_BASE.replace(/\/api\/?$/, '');

// Razorpay *publishable* key id (test mode) — the same value the web CheckoutPage ships.
export const RAZORPAY_KEY_ID = 'rzp_test_S3IcSS1NbymL6D';

// Browser Google Maps key already shipped in the web bundle (shared/lib/geo.js).
// Used only for reverse-geocoding; if Google rejects it from the app, geo.js falls
// back to Photon / OSM / BigDataCloud exactly like the web.
export const GOOGLE_MAPS_KEY = 'AIzaSyCI-gh2Yu1N_rR7RGt0RYfcRQmSB3Qh1_w';

// Request timeout for every API call (ms).
export const REQUEST_TIMEOUT_MS = 20000;
