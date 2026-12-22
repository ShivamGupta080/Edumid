Apply the EdumID Neon Portal Splash Screen files in this kit to both projects:

1. **Flutter (Android & Web):**
   - Ensure `assets/edumid-intro.gif` and `assets/edumid-mascot.png` exist in `assets/` and are registered in `pubspec.yaml` (see `flutter/pubspec_snippet.yaml`).
   - Write `lib/edumid_splash.dart` and wire it into `lib/main.dart` using the `_ready` StatefulWidget gate.
   - Set `#02082C` as the startup background in `android/app/src/main/res/drawable/launch_background.xml` (see `flutter/android_launch_background.xml`) and `web/index.html` (see `flutter/web_index_head_snippet.html`).
   - Run `flutter pub get` and `flutter analyze` to confirm zero errors.

2. **Next.js:**
   - Ensure `public/edumid-intro.gif` and `public/edumid-mascot.png` exist in `public/`.
   - Add `components/EdumIdSplash.tsx` and `components/edumid-splash.css`.
   - Mount `<EdumIdSplash />` in `app/layout.tsx` with `#02082C` on `<body>`.
   - Run `npm run build` or `npm run lint` to confirm zero errors.
