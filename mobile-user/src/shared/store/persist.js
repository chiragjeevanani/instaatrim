// Persistence for the shared app store — same key and schema version as the web
// (localStorage there, the preloaded AsyncStorage-backed `storage` here).
// Wrapped in try/catch throughout: a storage failure must never crash the app.
import { storage } from '../services/storage';

const STORAGE_KEY = 'instaatrim_store_v1';
const SCHEMA_VERSION = 3;

export const loadPersistedState = () => {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION) return null;
    return parsed.data;
  } catch (e) {
    return null;
  }
};

export const savePersistedState = (data) => {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, savedAt: Date.now(), data }));
    return true;
  } catch (e) {
    return false;
  }
};

export const clearPersistedState = () => {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch (e) {
    // ignore
  }
};
