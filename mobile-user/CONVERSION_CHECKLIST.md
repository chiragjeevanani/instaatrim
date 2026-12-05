# CONVERSION CHECKLIST — DrimStyle customer app

Every row has exactly one status:
- **Verified**: checked by actually running it (command output, or a live GET against the backend).
- **Built-not-tested**: code written and compiles into the Android bundle (`expo export` OK, lint 0 errors), but not run on a phone or emulator.
- **Blocked**: can't be done or checked without the item named in the row.

Last updated: 2026-12-04.

## Tooling / handover checks
| Check | Result | Status |
|---|---|---|
| `npx expo lint` | 0 errors, 36 warnings (unused vars in the copied web `shared/` code) | Verified |
| `npx expo-doctor` | 20/20 checks passed | Verified |
| `npx expo export --platform android` | Hermes bundle built (6.2 MB), all routes compiled | Verified |
| API GET checks against `https://drimstyle.com/api` | 16/16 returned 200 (see the API table) | Verified |
| No secrets in app source / `EXPO_PUBLIC_*` | grep for DB URLs, JWT/Razorpay secrets, service-account, SMTP: none. Only public values in `src/config.js` | Verified |
| No token/OTP console logs | Only `console.warn` of geocoder error messages, plus one `__DEV__`-only error log in ErrorBoundary | Verified |
| `eas.json` production → `buildType: "apk"` | present | Verified |
| Local release APK build (no Expo cloud) | `scripts/build-apk-local.ps1` → `build/DrimStyle-1.0.0.apk` (53.8 MB, arm64-v8a + armeabi-v7a, minSdk 24, signed with the upload key, `apksigner verify` OK) | Verified (built; not yet installed on a phone) |
| EAS cloud build (APK) | `eas whoami` → Not logged in. Not needed now that local builds work | Blocked: needs the owner's Expo login |
| Run on a device / emulator | no Android SDK, adb or device on this machine | Blocked: needs a phone or emulator |

## Screens (web route → native route)
| Web route | Native route | Status |
|---|---|---|
| /customer (Home) | `/` | Built-not-tested |
| /customer/location | `/location` | Built-not-tested |
| /customer/auth | `/auth` | Built-not-tested (OTP step Blocked: needs tester's phone) |
| /customer/salons | `/salons` | Built-not-tested |
| /customer/salons/:salonId | `/salons/[salonId]` | Built-not-tested |
| /customer/checkout | `/checkout` | Built-not-tested |
| /customer/booking-confirmation/:bookingId | `/booking-confirmation/[bookingId]` | Built-not-tested |
| /customer/bookings | `/bookings` | Built-not-tested |
| /customer/account | `/account` | Built-not-tested |
| /customer/profile, /customer/edit-profile | `/profile`, `/edit-profile` | Built-not-tested |
| /customer/skincare | `/skincare` | Built-not-tested |
| /customer/trends | `/trends` | Built-not-tested |
| /customer/privacy-policy, /privacy, /terms | `/privacy-policy`, `/privacy`, `/terms` | Built-not-tested |
| unknown route (`*` → home) | `+not-found` | Built-not-tested |

## App-wide sheets / modals
| Web component | Native | Status |
|---|---|---|
| CartDrawer | `src/components/CartDrawer.js` | Built-not-tested |
| BookingFlowModal (4 steps + upsell) | `BookingFlowModal.js` | Built-not-tested |
| SlotPickerModal | `SlotPickerModal.js` | Built-not-tested |
| ServiceDetailModal (modal / fullscreen) | `ServiceDetailModal.js` | Built-not-tested |
| ReferEarnModal | `ReferEarnModal.js` | Built-not-tested |
| EliteModal (Razorpay) | `EliteModal.js` | Blocked: needs login + must not take a real payment |
| RateReviewModal | `RateReviewModal.js` | Blocked: needs a completed booking on the test account |
| RescheduleModal | `RescheduleModal.js` | Blocked: needs a booking on the test account |
| CustomerSupportModal | `CustomerSupportModal.js` | Blocked: needs login (creates a ticket) |
| CustomerNotificationsSheet | `CustomerNotificationsSheet.js` | Built-not-tested |
| InfoSheet / ChooseSalonModal / AdOfferModal | ported | Built-not-tested |

## API calls
| Call | Method + endpoint | Status |
|---|---|---|
| Salons list | GET /salons | Verified (200, 13 salons) |
| Salon detail | GET /salons/:id | Verified (200) |
| Services | GET /services, GET /services?salonId= | Verified (200, 35 services) |
| Offers | GET /offers | Verified (200) |
| Coupons | GET /coupons | Verified (200) |
| Ads | GET /ads | Verified (200) |
| Categories | GET /categories | Verified (200) |
| Platform settings | GET /platform-settings | Verified (200) |
| Skincare / trends | GET /rituals?type=skincare, ?type=trend | Verified (200) |
| Campaigns | GET /page-campaigns/elite, /page-campaigns/midpage | Verified (200) |
| Referral campaign | GET /referral/active | Verified (200) |
| Legal / landing content | GET /landing | Verified (200) |
| Salon reviews | GET /reviews/salon/:id | Verified (200) |
| Send / verify OTP | POST /auth/send-otp, /auth/verify-otp | Blocked: real SMS, needs the tester's own phone |
| Save FCM token | POST /auth/save-fcm-token | Blocked: needs login on a device |
| Profile | GET/PUT /customers/me, POST /auth/logout | Blocked: needs login |
| Customer bookings | GET /bookings/customer/:id, GET /bookings/:id | Blocked: needs login |
| Create / cancel / reschedule booking | POST /bookings, PATCH /bookings/:id/status, /reschedule | Blocked: needs the test account (only on its own bookings) |
| Rate booking / add review | PATCH rating, POST /reviews | Blocked: needs the test account |
| Support ticket | POST /tickets | Blocked: needs the test account |
| Payments | POST /payments/create-order, /payments/verify | Blocked: never trigger a real payment (key is Razorpay **test** mode) |
| Elite activation | PATCH /customers/:id/elite | Blocked: follows a payment |

## Native features
| Feature | Implementation | Status |
|---|---|---|
| Token storage | expo-secure-store (`instaatrim_token`); everything else AsyncStorage | Built-not-tested |
| Single HTTP client (timeout 20 s, 401 → session cleared, no auto-retry of writes) | `src/shared/services/http.js` | Built-not-tested |
| App-level error boundary | `src/components/ErrorBoundary.js` | Built-not-tested |
| Push notifications (FCM via expo-notifications) | `google-services.json` + `soundNotification.js` | Blocked: needs a device and login |
| Location (current position + reverse geocode) | expo-location + `geo.js` fallbacks | Built-not-tested |
| Razorpay checkout | WebView (`RazorpayCheckout.js`), UPI intents via Linking | Blocked: no real payments |
| Share / clipboard / tel: / maps | RN Share, expo-clipboard, Linking | Built-not-tested |
| Notification sounds | expo-audio | Built-not-tested |
| Confetti on confirmation | native Animated burst | Built-not-tested |

## Test login
- Phone OTP only, with real SMS and no test OTP on the backend. Record the tester's own number here (never in app code): _not provided_.
