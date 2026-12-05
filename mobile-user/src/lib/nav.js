// Web route → native route. The web customer app lives under /customer/*;
// here the customer app is the whole app, so '/customer/salons' → '/salons'.
// `params` replaces the web's navigate(path, { state }) (passed as route params).
import { router } from 'expo-router';

export const toNative = (path) => {
  if (!path) return '/';
  const p = String(path).replace(/^\/customer(?=\/|$)/, '');
  return p === '' ? '/' : p;
};

const target = (path, params) => (params ? { pathname: toNative(path).split('?')[0], params: { ...queryOf(path), ...params } } : toNative(path));
const queryOf = (path) => {
  const q = String(path).split('?')[1];
  if (!q) return {};
  return Object.fromEntries(q.split('&').map((kv) => kv.split('=').map(decodeURIComponent)));
};

export const go = (path, params) => router.push(target(path, params));
export const replace = (path, params) => router.replace(target(path, params));
export const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
