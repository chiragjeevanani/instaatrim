// The one HTTP client of the app. Same contract as window.fetch (returns a
// Response), so the code ported from the web keeps its exact parsing logic.
//
// - Adds `X-Customer-Token` to every call to our API — what the web's
//   installAuthFetch() did by patching window.fetch.
// - Every request has a timeout (REQUEST_TIMEOUT_MS) and fails with a clear
//   network error instead of hanging.
// - No automatic retries at all: POST / PUT / PATCH / DELETE are never re-sent.
// - 401 on a call made with an expired customer token ends the session
//   (onSessionExpired), like restoreSession() does on the web.
import { API_BASE, REQUEST_TIMEOUT_MS } from '../../config';
import { getCustomerToken } from './storage';

let sessionExpiredHandler = null;
export const onSessionExpired = (fn) => {
  sessionExpiredHandler = fn;
};

const tokenExp = (t) => {
  try {
    const part = String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')));
    return Number(json.exp) * 1000 || 0;
  } catch {
    return 0;
  }
};

export const isLiveToken = (t) => !!t && tokenExp(t) > Date.now();

export class NetworkError extends Error {
  constructor(message, code = 'NETWORK') {
    super(message);
    this.name = 'NetworkError';
    this.code = code;
  }
}

export const apiFetch = async (url, init = {}) => {
  const isOurApi = typeof url === 'string' && url.startsWith(API_BASE);
  const headers = { ...(init.headers || {}) };
  const customerToken = isOurApi ? getCustomerToken() : null;
  if (customerToken && !headers['X-Customer-Token']) headers['X-Customer-Token'] = customerToken;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeout || REQUEST_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(url, { ...init, headers, signal: controller.signal });
  } catch (e) {
    if (e?.name === 'AbortError') {
      throw new NetworkError('The server is taking too long to respond. Please try again.', 'TIMEOUT');
    }
    throw new NetworkError('Could not reach the server. Please check your internet and try again.');
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 401 && customerToken && !isLiveToken(customerToken) && sessionExpiredHandler) {
    try {
      sessionExpiredHandler();
    } catch {
      // never break the request because of this
    }
  }
  return res;
};

// Small helper for plain JSON GETs used outside api.js.
export const getJson = async (path) => {
  const res = await apiFetch(path.startsWith('http') ? path : `${API_BASE}${path}`);
  return res.json();
};
