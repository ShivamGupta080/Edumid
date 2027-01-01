import 'dart:async';

import 'package:flutter/material.dart';

import 'api.dart';
import 'app_theme_store.dart';
import 'core/perf/perf_governor.dart';
import 'core/theme/hermes_theme.dart';
import 'file_picker_web_register_stub.dart'
    if (dart.library.js_interop) 'file_picker_web_register.dart';
import 'features/splash/edumid_portal_splash.dart';
import 'login_screen.dart';
import 'push/push_auto.dart';
import 'role_router.dart';

/// Splash is parked until every role UI matches the new prototypes
/// (owner ruling 2026-12-21). Flip to true to re-enable the Neon Portal splash.
const bool kSplashEnabled = false;

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Device-local appearance choice (Settings → Preferences → Dark theme).
  await AppThemeStore.load();
  // On web, file_picker's singleton is not auto-registered (see
  // file_picker_web_register.dart) — must happen before any picker use.
  registerFilePickerWeb();
  // P13 "PUSH": wire the platform push lane (Firebase/FCM on Android, the
  // /push/ service worker on web). Firebase stays OPTIONAL — without
  // android/app/google-services.json the lane reports `unsupported` and the app
  // runs normally. Never throws, never blocks startup.
  await initPushPlatform();
  // Hermes perf governor (owner ruling 2026-12-20): the ONE place that decides
  // Full / Low / Ultra. Auto-detects the device, remembers the user's override
  // (shared_preferences) and only ever demotes after the live FPS probe.
  final gov = PerfGovernor();
  await gov.init();
  runApp(PerfScope(governor: gov, child: const EdumIdApp()));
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

class _EdumIdAppState extends State<EdumIdApp> with WidgetsBindingObserver {
  late final Api _api;
  bool _restoring = true;
  Widget? _home;

  /// The cold-start splash already ran (HermesSplash §6) — never re-show it.
  bool _splashDone = false;

  @override
  void initState() {
    super.initState();
    const envBase = String.fromEnvironment(
      'API_BASE_URL',
      defaultValue: 'https://edumid-production.up.railway.app/api/v1',
    );
    // `same-origin` → derive from the page's own origin (web build served from
    // :8184) so one build works on any LAN IP / hotspot without a rebuild.
    final baseUrl = envBase == 'same-origin'
        ? '${Uri.base.origin}/api/v1'
        : envBase;
    _api = Api(baseUrl: baseUrl);
    // Hard-dead session (the refresh token itself was rejected) → back to login
    // from whatever role surface is on screen. Mid-session 401s are healed
    // inside Api (single-flight refresh + one retry), so this only fires for a
    // genuinely revoked/expired session.
    _api.onSessionExpired = _routeToLogin;
    WidgetsBinding.instance.addObserver(this);
    _restore();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Silent session check on resume: refresh the 15-minute access token if it
  /// aged past 12 minutes, and only fall back to login when the refresh token
  /// is dead.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed || _restoring) return;
    unawaited(_api.validateSession().then((alive) {
      if (!alive) _routeToLogin();
    }));
  }

  void _routeToLogin() {
    if (!mounted) return;
    setState(() => _home = LoginScreen(api: _api));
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
        if (freshRole != null) {
          // P13 "PUSH": register this device automatically for the restored
          // session — FCM token (Android) or the browser subscription (web).
          // Fire-and-forget: a failed registration never blocks the app.
          unawaited(PushAuto.register(_api));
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
    // Hermes palette (02_DESIGN/Hermes_UI_Handoff): light + dark ColorSchemes
    // from lib/core/theme/hermes_theme.dart. This is the SINGLE wiring point —
    // every screen that reads Theme.of(context).colorScheme re-themes itself,
    // no per-screen theme edits. `tier` gates motion/flatness (PerfScope
    // rebuilds this when Auto demotes or the user picks Full/Low/Ultra).
    final tier = PerfScope.maybeOf(context)?.tier ?? PerfTier.full;
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: AppThemeStore.mode,
      builder: (context, themeMode, _) => MaterialApp(
        title: 'EdumID',
        theme: buildHermesTheme(Brightness.light, tier),
        // Settings → Preferences → Dark theme is a REAL device-local toggle
        // (AppThemeStore): the prototype persists it on the device, not on the
        // school account. Default is DARK (owner ruling 2026-12-21) so an
        // untouched device renders the approved Hermes dark token set.
        darkTheme: buildHermesTheme(Brightness.dark, tier),
        themeMode: themeMode,
        // Cold-start splash: the owner's Neon Portal kit (GIF + mascot) driven by
        // the Hermes tiers — Full = full sequence (tap to skip), Low = same art
        // without entrance/bob, Ultra / reduce-motion = skipped entirely.
        // Only when a PerfScope is mounted (the real app root); widget tests and
        // previews go straight to content.
        // SPLASH IS PARKED (owner ruling 2026-12-21): finish the role UIs
        // first, do the splash last. The widget stays wired and tested — flip
        // kSplashEnabled to true to bring the Neon Portal splash back.
        home: kSplashEnabled &&
                !_splashDone &&
                PerfScope.maybeOf(context) != null &&
                tier != PerfTier.ultra
            ? EdumIdPortalSplash(
                // Measured, not guessed: the GIF's own frames carry the gold
                // wordmark and the white tagline (frame 8 = 18,524 gold px,
                // 7,021 of them in the bottom third), so the splash must not
                // draw that text a second time.
                showBrandText: false,
                onFinished: () => setState(() => _splashDone = true),
              )
            : (_restoring
                ? const _Splash()
                : (_home ?? LoginScreen(api: _api))),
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
