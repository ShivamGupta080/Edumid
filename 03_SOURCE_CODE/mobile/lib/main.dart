import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'api.dart';
import 'app_theme_store.dart';
import 'file_picker_web_register_stub.dart'
    if (dart.library.js_interop) 'file_picker_web_register.dart';
import 'login_screen.dart';
import 'push/android_push.dart';
import 'role_router.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Device-local appearance choice (Settings → Preferences → Dark theme).
  await AppThemeStore.load();
  // On web, file_picker's singleton is not auto-registered (see
  // file_picker_web_register.dart) — must happen before any picker use.
  registerFilePickerWeb();
  // P13 "PUSH": Firebase is OPTIONAL — without android/app/google-services.json
  // initCallPush() returns false (honest log) and the app runs normally. The
  // local-notifications channel + action routing are set up either way.
  await initCallPush();
  runApp(const EdumIdApp());
}

/// EdumID root. The API base points at the host backend from the Android
/// emulator (10.0.2.2). The committed default is the production Railway
/// backend (as-shipped); `--dart-define=API_BASE_URL=...` overrides it for
/// local/device testing (e.g.
/// `flutter run --dart-define=API_BASE_URL=http://192.168.29.233:3000/api/v1`
/// to test against the local backend per §21.3(2)).
///
/// Session persistence (D-021): on startup we try to restore a persisted
/// session, re-validate it server-side via the refresh token, and land on the
/// role home (NOT the login screen) when it is valid — so a browser refresh or
/// an app close no longer logs the user out. A dead/expired session clears and
/// falls back to [LoginScreen].
class EdumIdApp extends StatefulWidget {
  const EdumIdApp({super.key});

  @override
  State<EdumIdApp> createState() => _EdumIdAppState();
}

class _EdumIdAppState extends State<EdumIdApp> {
  late final Api _api;
  bool _restoring = true;
  Widget? _home;

  @override
  void initState() {
    super.initState();
    _api = Api(
      baseUrl: const String.fromEnvironment(
        'API_BASE_URL',
        defaultValue: 'https://edumid-production.up.railway.app/api/v1',
      ),
    );
    _restore();
  }

  Future<void> _restore() async {
    Widget home;
    try {
      final role = await _api.restoreSession();
      if (role == null) {
        // No persisted session — go to login.
        home = LoginScreen(api: _api);
      } else {
        // Session found — re-validate against the server. If the refresh token
        // is still good we get a fresh role; otherwise the session clears and we
        // fall back to login.
        final freshRole = await _api.refreshSession();
        if (freshRole != null && !kIsWeb) {
          // P13 "PUSH": register this Android device's FCM token for the
          // restored session (honest failure — the app never blocks on it).
          try {
            await registerFcmToken(_api);
          } catch (_) {
            // initCallPush() already logged why Firebase is off.
          }
        }
        home = freshRole != null
            ? RoleRouter.homeFor(freshRole, api: _api, clientId: _api.clientId ?? '')
            : LoginScreen(api: _api);
      }
    } catch (_) {
      // Any storage/network failure during restore must never crash the app —
      // fall back to a clean login.
      home = LoginScreen(api: _api);
    }
    if (!mounted) return;
    setState(() {
      _home = home;
      _restoring = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    // EdumID-App-Prototype.html active seed (#4F5BFF) — the Material You
    // scheme the client signed off on. ColorScheme.fromSeed reproduces the
    // prototype's `--md-*` tokens 1:1 (same tonal-spot algorithm).
    const seed = Color(0xFF4F5BFF);
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: AppThemeStore.mode,
      builder: (context, themeMode, _) => MaterialApp(
        title: 'EdumID',
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: seed),
          useMaterial3: true,
        ),
        // Settings → Preferences → Dark theme is a REAL device-local toggle
        // (AppThemeStore): the prototype persists it on the device, not on the
        // school account. Default is light, so an untouched device renders the
        // approved light token set exactly as before.
        darkTheme: ThemeData(
          colorScheme: ColorScheme.fromSeed(
              seedColor: seed, brightness: Brightness.dark),
          useMaterial3: true,
        ),
        themeMode: themeMode,
        home: _restoring ? const _Splash() : (_home ?? LoginScreen(api: _api)),
      ),
    );
  }
}

class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.school, size: 56, color: cs.primary),
            const SizedBox(height: 16),
            const CircularProgressIndicator(),
            const SizedBox(height: 16),
            Text('Restoring session…',
                style: Theme.of(context).textTheme.bodyMedium),
          ],
        ),
      ),
    );
  }
}
