# EdumID shared splash-screen starter

This starter contains the same EdumID mascot artwork and matching animated splash implementations for **Next.js** and **Flutter**.

## Included

- `nextjs/components/EdumIdSplash.tsx` and `edumid-splash.css`
- `nextjs/public/edumid-mascot.png`
- `flutter/lib/edumid_splash.dart`
- `flutter/lib/main_example.dart`
- `flutter/assets/edumid-mascot.png`

## Important animation note

The supplied mascot is a single flattened PNG. These examples animate the complete mascot as it enters, settles and gently bobs, while the portal and progress effects animate separately. The hands, arms, legs and shoes are part of the picture and therefore do **not** swing independently yet.

For a real walk cycle with independently moving arms and legs, the mascot must be rebuilt as separated transparent layers and rigged in Rive (or supplied as a Rive `.riv` file). The same Rive asset can then be embedded in both platforms. Do not expect CSS or Flutter transforms to animate limbs that are baked into one PNG.

## Next.js setup

1. Copy `nextjs/public/edumid-mascot.png` into your app's `public/` folder.
2. Copy both files from `nextjs/components/` into your components folder.
3. Import and render the splash from a client component:

```tsx
"use client";

import { useState } from "react";
import EdumIdSplash from "@/components/EdumIdSplash";

export default function AppShell() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <>
      {showSplash && (
        <EdumIdSplash
          ready={true} // replace with your actual startup-ready state
          onComplete={() => setShowSplash(false)}
        />
      )}
      {!showSplash && <YourExistingHomePage />}
    </>
  );
}
```

If your application needs to load a session or data first, pass `ready={false}` until that work finishes, then set it to `true`. Keep the splash mounted above the app while it loads.

## Flutter setup

1. Copy `flutter/assets/edumid-mascot.png` into your Flutter project's `assets/` folder.
2. Copy `flutter/lib/edumid_splash.dart` into `lib/`.
3. Add the asset to `pubspec.yaml`:

```yaml
flutter:
  assets:
    - assets/edumid-mascot.png
```

4. Use `EdumIdSplash` as the first Flutter screen. Pass your real startup work to `initializeApp`, and navigate to your existing home screen in `onFinished`.

See `flutter/lib/main_example.dart` for a small example. Adapt its `onFinished` callback to your existing navigation architecture rather than calling `runApp` a second time in a production app.

## Native launch screen

Android's native launch screen appears before Flutter can render. Keep that native screen simple (solid navy background and a small static EdumID mark), then show this animated Flutter splash immediately after startup. On the web, render the component as early as possible in your root layout/app shell.

## Backend

The splash itself does not require a particular backend. Connect your existing authentication/session/API initialization through `ready` on Next.js or `initializeApp` in Flutter.
