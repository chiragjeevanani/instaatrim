# MEMORY — DrimStyle customer app (Expo conversion)

Working notes for whoever continues this conversion. No secrets in this file: credentials are named by
the file they live in, never copied.

## What this is
- Native Android conversion of the **customer** part of the web app (`frontend/src/modules/customer`).
  Salon partner, admin and landing modules are other apps — out of scope.
- Spec = the web app rendered at 360–412 px wide. Conversion, not redesign.
- Expo SDK 58 (expo 58.1.x, React Native 0.88, React 19.3), JavaScript only, Expo Router (`app/`).
- Frontend and backend dependencies untouched. Backend treated as read-only (no backend changes made).

## Inputs discovered
| Input | Value / location |
|---|---|
| Backend base URL | `https://drimstyle.com/api` (given by the owner; in `src/config.js`) |
| Other URLs seen | `frontend/.env` → localhost; live web bundle → an AWS execute-api URL; `api.instaatrim.com` (does not resolve). Not used. |
| Socket.io | same host, `/api` stripped (`src/config.js` SOCKET_URL) |
| Android package | `com.drimstyle.customer` (web `LandingPage.jsx` ANDROID_APPS + `google-services.json`) |
| App name | DrimStyle |
| Firebase client config | `mobile-user/google-services.json` (copied from the owner's Downloads; client config, not a secret) |
| Firebase service account | `backend/config/drimstyle-48987-firebase-adminsdk-*.json` — **server secret, never copy into the app** |
| Razorpay | publishable test key id in `src/config.js` (same value the web ships). Secret stays in backend `.env`. |
| Google Maps | browser key already public in web `geo.js`; reused for reverse geocode with Photon/OSM/BigDataCloud fallback |
| Logo / sounds | `frontend/public/DrimStylelogo.png`, `frontend/src/assets/{ringtone,alert}.mp3` → `assets/` |
| Flutter wrapper | none exists; owner said continue without it |

## Architecture decisions
- `src/shared/**` = web `shared/**` business logic copied as-is (reducer, selectors, offers, availability,
  time, slotLock, stylist, serviceGroups, homeSections, bookingStatus, data files). Only edits: env/API base,
  sessionStorage → module variable (`ids.js`), navigator.geolocation → expo-location (`geo.js`).
- `src/shared/services/storage.js`: synchronous localStorage stand-in. Preloaded from AsyncStorage before the
  first render; login token (`instaatrim_token`) lives in **expo-secure-store** instead.
- `src/shared/services/http.js`: the single HTTP client (timeout, `X-Customer-Token`, no automatic retries,
  expired-token 401 → session cleared).
- `src/shared/services/api.js`: customer subset of web `api.js`, same names/endpoints/mappings.
- `src/context/CustomerContext.js`: port of web `CustomerContext.jsx` (same state, formulas, persistence keys).
- Store persisted under the same key/schema as web (`instaatrim_store_v1`, v3). Cross-tab broadcast dropped.
- Web-only features replaced: Firebase web messaging → expo-notifications (native FCM token sent to
  `POST /auth/save-fcm-token` with platform `android`); HTML Audio → expo-audio; Razorpay checkout.js →
  Razorpay checkout inside a WebView (the only WebView in the app); canvas-confetti → small native burst;
  navigator.share/clipboard → RN Share / expo-clipboard; `tel:`/maps links → Linking.
- Tailwind v3 CDN means v4-only classes in the web (`shadow-xs`, `shadow-2xs`, `aspect-16/10`, `backdrop-blur-xs`…)
  render as nothing on the web; they are treated as no-ops here too, so the native look matches what users see.

## Known facts about the backend (from reading its code)
- OTP is a random 4-digit code sent by real SMS; there is **no test OTP / bypass**. Authenticated flows can only be
  tested with a phone the tester owns. Do not send OTPs to numbers you don't own.
- Customer JWT lives 30 days, no refresh token.
- `PATCH /customers/:id/elite` and `POST /payments/*` are unauthenticated on the backend (as the web uses them).

## Changes made while getting checks green (2026-12-04)
- Added `react-dom` (19.3.0, same as react, as the Expo template does), `eslint` + `eslint-config-expo`, and `expo-asset`
  (peer of expo-audio flagged by expo-doctor). All via `npx expo install`, all in `mobile-user/` only.
- `src/shared/store/reducer.js`: removed 14 **unreachable duplicate `case` blocks** (ADD_SALON, PATCH_SALON, *_SERVICE,
  UPSERT_CUSTOMER, PATCH_CURRENT_CUSTOMER, LOGOUT_CUSTOMER, *_STAFF, *_REVIEW). The web reducer has the same duplicates;
  JS always runs the first match, so behaviour is unchanged. Worth fixing in the web too.
- React-Compiler lint rules: `useRef(new Animated.Value())` → `useState(() => new Animated.Value())[0]`; effect-based
  state resets → "store previous value" render pattern. Two CustomerContext effects (draft sync, offer re-price) keep the
  web logic with a commented `eslint-disable-next-line`.
- Dark-header screens (account, profile) use `src/lib/useLightStatusBar.js`.

## Web quirks kept on purpose (spec = web)
- ReferEarn reads `user.referralCode`, which the backend may not send → falls back to the campaign default.
- Checkout Razorpay prefill uses placeholder contact values, same as the web.
- The web's `alert()` after FCM save and its token `console.log`s were removed (security rule).
- Date of birth is a typed `YYYY-MM-DD` field (no native date input without adding a library).
- The toast renders at the root, so it doesn't show above an open RN Modal.

## Local Android build (Windows, no Expo cloud)
- Run `scripts/build-apk-local.ps1`. It syncs to `D:\dsb` (no spaces in the path), then runs npm ci, prebuild and gradle. The APK lands in `build/`.
- Toolchain, all installed user-level (no admin):
  - JDK 17 Temurin: `%LOCALAPPDATA%\Programs\Java`
  - Android SDK: `%LOCALAPPDATA%\Android\Sdk`, with platform 37, build-tools 37.0.0, NDK 27.1.12297006 and CMake 3.22.1 + 3.31.6
  - The new cmdline-tools use `android sdk install <pkg/ver>` instead of sdkmanager.
- Signing comes from `plugins/withReleaseSigning.js`. The keystore is `%USERPROFILE%\.drimstyle\drimstyle-upload.jks`; its passwords are in
  `%USERPROFILE%\.gradle\gradle.properties`. Both live outside the repo. **Back them up**: every future Play update needs this key.
- `plugins/withWindowsShortCmakePaths.js` only applies when prebuild runs on win32:
  - Why it's needed: the 260-char path limit broke the C++ build (gesture-handler object paths).
  - What it sets: `CMAKE_OBJECT_PATH_MAX=240` (it must be larger than the longest object dir, ~144 chars), CMake 3.31.6, and a shorter staging dir `.c/`.
- Shell gotchas:
  - `NoDefaultCurrentDirectoryInExePath=1`, so call `.\gradlew.bat`.
  - cmd.exe doesn't inherit PowerShell's cwd, so use `cd /d` first.
  - PowerShell 5.1 `Set-Content -Encoding utf8` adds a BOM that breaks Gradle files.

## Status / next steps
See `CONVERSION_CHECKLIST.md` for the per-feature status. Update both files as work progresses.
- Build: `npx eas-cli@latest login`, then `npx eas-cli@latest build -p android --profile production` (in `mobile-user/`).
- Then test the Blocked rows on a phone with the tester's own number.
