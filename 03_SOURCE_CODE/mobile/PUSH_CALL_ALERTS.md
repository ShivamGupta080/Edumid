# P13 "PUSH" — call alerts (notifications) on web + Android

App-side implementation (owner-approved "A+B", 2026-12-20). The backend lane is
built separately against the same contract:

    GET  /push/public-key   → VAPID application server key (base64url)
    POST /push/subscribe    → web push subscription {endpoint, keys{p256dh,auth}}
    POST /push/device       → {kind:'android', token, deviceLabel}

FCM data-push payload (data-only message):

    { type: 'voice_call', noticeId, school, title, body }

## A. Web (deployed target today)

| Piece | File | What it does |
|---|---|---|
| Service worker | `web/push_sw.js` | `push` → `showNotification` (requireInteraction, vibrate, Accept/Decline actions, tag per notice). `notificationclick`: Accept focuses the app + `postMessage({type:'edumid-voice-call'})` + navigates to `/?voiceCall=<noticeId>`; Decline closes only (no fake read write). No `fetch` handler — it never intercepts the app's network. |
| Registration | `web/index.html` | `navigator.serviceWorker.register('push_sw.js', {scope:'/push/'})`. Flutter's own `flutter_service_worker.js` keeps scope `/` (different prefix → no conflict, asset caching unchanged). |
| Dart web side | `lib/parent/parent_push_web.dart` | `enableWebPushAlerts(api)` → `Notification.requestPermission()` (user gesture only) → `GET /push/public-key` → `pushManager.subscribe({userVisibleOnly:true, applicationServerKey:<base64url>})` → `POST /push/subscribe`. Uses `callMethod` (never detached `callAsFunction`). `webPushStatus()` reads `Notification.permission` without prompting. |
| Deep link | `lib/parent/parent_app.dart` | `?voiceCall=<noticeId>` (via `pendingVoiceCallNoticeId()`) and the SW `postMessage` both ring `ParentIncomingCallScreen` for THAT notice; an id the backend does not return is dropped honestly. |
| Toggle | `lib/parent/parent_screens.dart` (`ParentMoreScreen` → Preferences) | "Call alerts (notifications)": `Not enabled · tap to allow` / `Enabled on this device` / `Blocked in browser settings` / `Not supported in this browser`. Banner in `ParentApp` (enable button + dismiss). |
| API | `lib/api.dart` | `pushPublicKey()`, `pushSubscribe()`, `pushRegisterDevice()`. |

**Chrome rule:** Web Push requires a SECURE CONTEXT — HTTPS or `localhost`.
Serving the web build over a LAN IP (`http://192.168.x.x`) has no
`navigator.serviceWorker` and no push; the toggle honestly shows
"Not supported in this browser". Test web push on `http://localhost:<port>` or
over HTTPS.

## B. Android (APK)

| Piece | File | What it does |
|---|---|---|
| Deps | `pubspec.yaml` | `firebase_core`, `firebase_messaging`, `flutter_local_notifications`, `permission_handler`. |
| Gradle | `android/build.gradle` + `android/app/build.gradle` | google-services classpath declared always; plugin APPLIED only when `android/app/google-services.json` exists. Missing file → Firebase OFF, APK still builds, honest log. |
| Manifest | `android/app/src/main/AndroidManifest.xml` | `POST_NOTIFICATIONS`, `USE_FULL_SCREEN_INTENT`, `WAKE_LOCK`, `VIBRATE`, `FOREGROUND_SERVICE`; FCM default channel `edumid_calls`; `edumid://call` intent filter for notification actions. |
| Native lane | `lib/push/android_push.dart` | `initCallPush()` (Firebase optional), channel `edumid_calls` (IMPORTANCE_MAX, device ringtone, vibration), background FCM handler `@pragma('vm:entry-point')` → `showCallNotification()` with `fullScreenIntent: true`, `AndroidNotificationCategory.call`, `ongoing: true`, Accept/Decline actions. Accept (background isolate) stores the notice id in SharedPreferences → the running app picks it up on resume; Decline cancels. `registerFcmToken()` → `POST /push/device` + `onTokenRefresh`; `enableCallAlertsAndroid()` requests `POST_NOTIFICATIONS` on the user gesture only. |
| Wiring | `lib/main.dart` | `initCallPush()` at startup (never blocks: honest off), FCM token registered after session restore. |
| Payload parse | `lib/push/push_model.dart` | `parsePushCallPayload` (camelCase + snake_case, rejects anything that is not `voice_call` with a notice id). |

## Tests

- `test/parent_push_alerts_test.dart` — payload parse (unit), `?voiceCall=` parse,
  deep-link rings the NAMED notice / unknown id rings nothing (widget),
  toggle 3 honest states + real enabler call (widget), handler registry.
- `test/push_registration_shape_test.dart` — the exact HTTP requests
  (`GET /push/public-key`, `POST /push/subscribe` body with the browser
  subscription JSON, `POST /push/device` body) against a mocked HttpClient.

## Unverified (needs a real device / owner)

- The lock-screen notification itself (Chrome push + Android full-screen intent)
  cannot be exercised on this machine: no phone attached, no Firebase project
  (`google-services.json` absent), and Chrome push needs HTTPS/localhost.
- `flutter build apk --release` proof is in the task report.
