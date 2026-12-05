// Shared store provider — same reducer, seed and persistence as the web.
// The web's cross-tab BroadcastChannel sync is dropped: a native app has one
// "tab". Persistence is debounced so large state changes don't block the JS thread.
import React, { createContext, useContext, useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { appReducer, buildInitialState } from './reducer';
import { loadPersistedState, savePersistedState } from './persist';
import { registerStoreBridge } from './bridge';

const AppDataContext = createContext(null);

const init = () => {
  const persisted = loadPersistedState();
  const seed = buildInitialState();
  if (!persisted) return seed;
  // Shallow-merge so new seed collections still appear for old persisted state.
  // Advertisements are always reloaded from the API.
  return { ...seed, ...persisted, advertisements: [], adsLoading: true };
};

export const AppDataProvider = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, undefined, init);
  const stateRef = useRef(state);

  // Keep the non-React bridge (used by the api layer) pointing at the latest committed state.
  useLayoutEffect(() => {
    stateRef.current = state;
    registerStoreBridge({ getState: () => stateRef.current, dispatch });
  });

  useEffect(() => {
    const t = setTimeout(() => savePersistedState(state), 400);
    return () => clearTimeout(t);
  }, [state]);

  return <AppDataContext.Provider value={{ state, dispatch }}>{children}</AppDataContext.Provider>;
};

export const useAppData = () => {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within an AppDataProvider');
  return ctx;
};
