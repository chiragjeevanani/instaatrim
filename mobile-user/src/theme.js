// Design tokens taken from the web app: the Tailwind v3 config in frontend/index.html
// (brand colours, fonts, shadows) plus the Tailwind v3 default palette the screens use.
// Screens reference these instead of hard-coding values.

export const brand = {
  maroon: '#881337',
  darkMaroon: '#4c0519',
  berry: '#9f1239',
  berryLight: '#be123c',
  lightPink: '#fff1f2',
  gold: '#d97706',
  darkGold: '#b45309',
  badgeBg: '#1e1b18',
  textDark: '#1c1917',
  muted: '#78716c',
  primaryHover: '#700d2c',
  inputBorder: '#e7e5e4'
};

// Tailwind v3 default palette (only the families the customer app uses)
export const stone = { 50: '#fafaf9', 100: '#f5f5f4', 200: '#e7e5e4', 300: '#d6d3d1', 400: '#a8a29e', 500: '#78716c', 600: '#57534e', 700: '#44403c', 800: '#292524', 900: '#1c1917', 950: '#0c0a09' };
export const purple = { 50: '#faf5ff', 100: '#f3e8ff', 200: '#e9d5ff', 300: '#d8b4fe', 400: '#c084fc', 500: '#a855f7', 600: '#9333ea', 700: '#7e22ce', 800: '#6b21a8', 900: '#581c87', 950: '#3b0764' };
export const amber = { 50: '#fffbeb', 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d', 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706', 700: '#b45309', 800: '#92400e', 900: '#78350f', 950: '#451a03' };
export const emerald = { 50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7', 400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857', 800: '#065f46', 900: '#064e3b', 950: '#022c22' };
export const rose = { 50: '#fff1f2', 100: '#ffe4e6', 200: '#fecdd3', 300: '#fda4af', 400: '#fb7185', 500: '#f43f5e', 600: '#e11d48', 700: '#be123c', 800: '#9f1239', 900: '#881337' };
export const red = { 50: '#fef2f2', 100: '#fee2e2', 200: '#fecaca', 300: '#fca5a5', 400: '#f87171', 500: '#ef4444', 600: '#dc2626', 700: '#b91c1c', 800: '#991b1b' };
export const pink = { 50: '#fdf2f8', 100: '#fce7f3', 500: '#ec4899', 600: '#db2777', 700: '#be185d' };
export const green = { 100: '#dcfce7', 500: '#22c55e', 600: '#16a34a', 700: '#15803d' };
export const blue = { 50: '#eff6ff', 100: '#dbeafe', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8', 800: '#1e40af' };
export const indigo = { 50: '#eef2ff', 100: '#e0e7ff', 600: '#4f46e5', 700: '#4338ca' };
export const orange = { 50: '#fff7ed', 100: '#ffedd5', 500: '#f97316', 600: '#ea580c' };
export const white = '#ffffff';
export const black = '#000000';

// Alpha helper: withAlpha('#881337', 0.25) → 'rgba(136,19,55,0.25)'
export const withAlpha = (hex, a) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// Page background gradient used by every customer page: from-[#f8f4fb] via-[#f3ebf8] to-[#ede1f5]
export const pageGradient = ['#f8f4fb', '#f3ebf8', '#ede1f5'];
export const pillBg = '#eaddf3';
export const headerBg = 'rgba(248,244,251,0.95)'; // bg-[#f8f4fb]/95
export const bodyBg = '#faf9f8';

// Fonts — loaded in app/_layout.js via @expo-google-fonts
export const fonts = {
  sans: {
    400: 'PlusJakartaSans_400Regular',
    500: 'PlusJakartaSans_500Medium',
    600: 'PlusJakartaSans_600SemiBold',
    700: 'PlusJakartaSans_700Bold',
    800: 'PlusJakartaSans_800ExtraBold'
  },
  serif: {
    600: 'PlayfairDisplay_600SemiBold',
    700: 'PlayfairDisplay_700Bold',
    '600italic': 'PlayfairDisplay_600SemiBold_Italic'
  }
};

// Tailwind radius scale (px)
export const radius = { sm: 2, md: 6, lg: 8, xl: 12, '2xl': 16, '3xl': 24, full: 9999 };

// Shadows (Tailwind v3 + the custom ones in index.html), approximated for Android elevation
export const shadow = {
  sm: { shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  card: { shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  md: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  lg: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  xl: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 25, shadowOffset: { width: 0, height: 20 }, elevation: 10 },
  '2xl': { shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 50, shadowOffset: { width: 0, height: 25 }, elevation: 16 },
  nav: { shadowColor: brand.textDark, shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  soft: { shadowColor: brand.textDark, shadowOpacity: 0.05, shadowRadius: 20, shadowOffset: { width: 0, height: 4 }, elevation: 3 }
};

// Tailwind tracking: tracking-wider = 0.05em, tracking-widest = 0.1em → letterSpacing = fontSize * em
export const tracking = (fontSize, em) => fontSize * em;

export const theme = { brand, stone, purple, amber, emerald, rose, red, pink, green, blue, indigo, orange, white, black, fonts, radius, shadow, pageGradient, pillBg };
export default theme;
