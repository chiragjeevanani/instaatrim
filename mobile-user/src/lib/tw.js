// Resolves Tailwind v3 colour class strings that live in shared data files
// (e.g. accentColor: 'from-rose-500 to-pink-600') into colours for LinearGradient.
import { stone, purple, amber, emerald, rose, red, pink, green, blue, indigo, orange } from '../theme';

const extra = {
  yellow: { 400: '#facc15', 500: '#eab308', 600: '#ca8a04', 700: '#a16207' },
  teal: { 400: '#2dd4bf', 500: '#14b8a6', 600: '#0d9488', 700: '#0f766e' },
  cyan: { 500: '#06b6d4', 600: '#0891b2', 700: '#0e7490' },
  sky: { 500: '#0ea5e9', 600: '#0284c7', 700: '#0369a1' },
  violet: { 500: '#8b5cf6', 600: '#7c3aed', 700: '#6d28d9' },
  fuchsia: { 500: '#d946ef', 600: '#c026d3' },
  slate: { 700: '#334155', 800: '#1e293b', 900: '#0f172a' },
  gray: { 700: '#374151', 800: '#1f2937', 900: '#111827' },
  zinc: { 800: '#27272a', 900: '#18181b' },
  lime: { 500: '#84cc16', 600: '#65a30d' }
};
const palette = { stone, purple, amber, emerald, rose, red, pink, green, blue, indigo, orange, ...extra };

export const twColor = (token, fallback = stone[700]) => {
  if (!token) return fallback;
  if (token === 'white') return '#ffffff';
  if (token === 'black') return '#000000';
  const m = /^([a-z]+)-(\d{2,3})$/.exec(token);
  if (!m) return fallback;
  return palette[m[1]]?.[m[2]] || palette[m[1]]?.[500] || fallback;
};

// 'from-rose-500 via-x to-pink-600' → ['#f43f5e', ..., '#db2777']
export const twGradient = (cls, fallback = [stone[700], stone[900]]) => {
  if (!cls) return fallback;
  const pick = (p) => (new RegExp(`(?:^|\\s)${p}-([a-z]+-\\d{2,3}|white|black)`).exec(cls) || [])[1];
  const from = pick('from');
  const via = pick('via');
  const to = pick('to');
  if (!from && !to) return fallback;
  return [twColor(from || to), ...(via ? [twColor(via)] : []), twColor(to || from)];
};
