// Synchronous key/value storage for the native app — a drop-in for the web's
// window.localStorage, so the ported store / context code keeps its synchronous
// reads (useState initialisers, guards like `if (storage.getItem(token))`).
//
// How: every key is loaded into memory once, before the first render
// (preloadStorage, awaited by the root layout). Reads hit memory; writes update
// memory immediately and are written through asynchronously.
//
//   Login token (SECURE_KEYS) → expo-secure-store (Android Keystore-backed)
//   everything else          → AsyncStorage
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export const TOKEN_KEY = 'instaatrim_token';
const SECURE_KEYS = new Set([TOKEN_KEY]);
// SecureStore keys may only contain [A-Za-z0-9._-]
const secureKeyOf = (k) => `ds_${k.replace(/[^A-Za-z0-9._-]/g, '_')}`;

const memory = new Map();
let ready = false;
const pendingWrites = new Map();
let flushTimer = null;

const flush = () => {
  flushTimer = null;
  const entries = Array.from(pendingWrites.entries());
  pendingWrites.clear();
  const sets = entries.filter(([, v]) => v !== null);
  const removes = entries.filter(([, v]) => v === null).map(([k]) => k);
  if (sets.length) AsyncStorage.multiSet(sets).catch(() => {});
  if (removes.length) AsyncStorage.multiRemove(removes).catch(() => {});
};

// Batches AsyncStorage writes (the store is persisted on every change).
const queueWrite = (key, value) => {
  pendingWrites.set(key, value);
  if (!flushTimer) flushTimer = setTimeout(flush, 250);
};

export const preloadStorage = async () => {
  if (ready) return;
  try {
    const keys = await AsyncStorage.getAllKeys();
    const pairs = await AsyncStorage.multiGet(keys);
    pairs.forEach(([k, v]) => {
      if (v !== null && v !== undefined) memory.set(k, v);
    });
  } catch {
    // storage unavailable — start empty, the app still works (just not persisted)
  }
  for (const k of SECURE_KEYS) {
    try {
      const v = await SecureStore.getItemAsync(secureKeyOf(k));
      if (v) memory.set(k, v);
    } catch {
      // keystore unavailable — treated as logged out
    }
  }
  ready = true;
};

export const storage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => {
    const str = String(value);
    memory.set(key, str);
    if (SECURE_KEYS.has(key)) {
      SecureStore.setItemAsync(secureKeyOf(key), str).catch(() => {});
    } else {
      queueWrite(key, str);
    }
  },
  removeItem: (key) => {
    memory.delete(key);
    if (SECURE_KEYS.has(key)) {
      SecureStore.deleteItemAsync(secureKeyOf(key)).catch(() => {});
    } else {
      queueWrite(key, null);
    }
  }
};

// Same "null / 'null' / 'undefined' mean nothing" rule as the web authFetch lsGet().
export const getCustomerToken = () => {
  const v = storage.getItem(TOKEN_KEY);
  return v && v !== 'null' && v !== 'undefined' ? v : null;
};
