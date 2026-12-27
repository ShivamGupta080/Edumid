import 'package:flutter/material.dart';

import '../api.dart';
import '../core/widgets/scroll_progress.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import 'driver_data.dart';
import 'driver_live_map.dart';
import 'driver_screens.dart';
import 'trip/driver_location_service.dart';
import 'trip/trip_state.dart';

/// EdumID Driver app — a faithful port of the prototype
/// `driver_app_prototype.html` (`D_` namespace + `D_SCREENS` + `D_NAV`).
///
/// The shell reproduces the prototype's screen router ([DriverApp.screens]
/// order, driving the `D#` screen-number badge), bottom nav ([DriverApp._nav]:
/// Home / Route / Trip / Students / More), app-bar titles (`D_appbarFor`) and
/// the route → trip → students → incident workflow EXACTLY.
///
/// The role is server-side (login JWT resolves `driver`); this app never decides
/// its own role. LIVE endpoints threaded here:
///   • GET  /transport/driver/me       — own registry row (route/vehicle);
///   • POST /transport/consent         — safeguard 1 (recorded once, v1 notice);
///   • POST /transport/trips/start     — opens the ONE active trip;
///   • POST /transport/trips/:id/end   — closes it;
///   • POST /transport/locations       — 15 s GPS fix while the trip is active
///                                       (foreground service, own engine);
///   • GET  /notifications, POST /notifications/:id/read, POST /auth/logout.
/// Anything the backend genuinely does not have (pause/resume, boarding write,
/// emergency alert, one-tap call) renders the honest blocked-state dialog
/// ([showBlockedDialog]) — never a fake success. Live GPS is never simulated:
/// no fix means an honest "pehla fix ka wait" card.
class DriverApp extends StatefulWidget {
  const DriverApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Driver';

  /// The prototype's D_SCREENS order (authoritative) — drives the `D#` badge.
  /// The auth screens (login/forgot/otp/resetpass) are intentionally NOT here
  /// (the prototype renders them with no app-bar, outside D_SCREENS).
  static const List<String> screens = [
    'home', 'route', 'trip', 'students', 'incident', 'vehicle',
    'notifications', 'profile', 'more', 'social',
  ];

  @override
  State<DriverApp> createState() => _DriverAppState();
}

class _DriverAppState extends State<DriverApp> {
  /// The prototype's D_NAV (5 bottom-nav destinations). 'more' is a real screen
  /// (D_screenMore), so no More bottom-sheet is used.
  static const List<M3Destination> _nav = [
    M3Destination('home', 'Home', Icons.home_outlined),
    M3Destination('route', 'Route', Icons.route),
    M3Destination('trip', 'Trip', Icons.schedule),
    M3Destination('students', 'Students', Icons.person_outline),
    M3Destination('more', 'More', Icons.more_horiz),
  ];

  static const Set<String> _navIds = {'home', 'route', 'trip', 'students', 'more'};

  /// Screens that carry a back button in the prototype app-bar.
  static const Set<String> _backScreens = {'incident', 'vehicle', 'notifications', 'profile', 'social'};

  String _route = 'home';
  final List<String> _stack = [];

  // LIVE trip workflow + GPS (owner request 2026-12-21). The state machine and
  // the fix pipeline live in `trip/`; this shell only renders + triggers.
  late final DriverLocationService _loc;

  // Students roster (mutable pickup/drop mirrors D_students) + roster search.
  List<DriverStudent> _students = List.from(DriverData.students);
  String _studentView = 'pickup';
  String _search = '';

  // Incident / profile / social / prefs state.
  bool _emergencyFlag = false;
  bool _profileLocked = false;
  bool _socConsent = false;
  bool _notifPref = true;
  bool _bioPref = false;

  // LIVE notifications (GET /notifications).
  List<Map<String, dynamic>> _notes = [];
  int _unread = 0;

  // LIVE driver row (GET /transport/driver/me) — the signed-in driver's OWN
  // registry row (route/vehicle/status). Null until fetched or on failure →
  // the screens fall back to the prototype sample data (honest, never faked).
  Map<String, dynamic>? _driver;
  bool _driverLoaded = false;

  int get _screenNumber => DriverApp.screens.indexOf(_route) + 1;
  bool get _isNavTab => _navIds.contains(_route);
  bool get _showBack => _backScreens.contains(_route);

  @override
  void initState() {
    super.initState();
    _loc = DriverLocationService(api: widget.api);
    _loc.addListener(_onLiveTrip);
    _loc.restore();
    _refreshBell();
    _loadDriverMe();
  }

  void _onLiveTrip() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _loc.removeListener(_onLiveTrip);
    _loc.dispose();
    super.dispose();
  }

  DriverTripView get _trip => DriverTripView.of(_loc);

  void _retryLocation() {
    _loc.retryPermission();
  }

  void _retryWrites() {
    _loc.retryWrites();
    _snack('Fix bhejne ki koshish dobara…');
  }

  /// GET /transport/driver/me — the driver's own registry row. A failure (no
  /// linked row, 403) leaves [_driver] null so the home/route screens keep the
  /// sample-data path with the honest note — never a fabricated route.
  void _loadDriverMe() {
    widget.api.transportDriverMe().then((d) {
      if (!mounted) return;
      setState(() {
        _driver = d;
        _driverLoaded = true;
      });
    }).catchError((_) {});
  }

  void _go(String id) {
    if (id == _route) return;
    setState(() {
      _stack.add(_route);
      _route = id;
    });
  }

  void _back() {
    setState(() {
      if (_stack.isNotEmpty) _route = _stack.removeLast();
    });
  }

  void _blocked(String title, String reason) => showBlockedDialog(context, title, reason);

  /// Prime the bell badge + home notification preview from the LIVE
  /// GET /notifications (user-scoped, any authenticated role → OWN rows).
  /// Failures leave the counts at 0 (honest — never a fabricated count).
  void _refreshBell() {
    widget.api.notifications().then((n) {
      if (!mounted) return;
      final list = (n['notifications'] as List? ?? const [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      setState(() {
        _notes = list;
        _unread = (n['unread'] as int? ?? 0);
      });
    }).catchError((_) {});
  }

  // ── Trip workflow (LIVE: consent → start → fixes → end) ──────────────────
  Future<void> _onTrip(String action) async {
    switch (action) {
      case 'start-trip':
        if (_loc.phase == TripPhase.ended) _loc.resetTrip();
        final err = await _loc.startTrip();
        _snack(err == null
            ? 'Trip started · live GPS on (har 15 s fix) · trip id ${_loc.state.tripId}'
            : 'Trip start nahi hua — $err');
        break;
      case 'end-trip':
        final err = await _loc.endTrip();
        _snack(err == null
            ? 'Trip ended · live GPS band · end time ${_trip.endTime}'
            : 'Trip end fail — $err');
        break;
      case 'pause-trip':
      case 'resume-trip':
        _blocked(
            'Pause / Resume trip',
            'Backend par pause/resume endpoint nahi hai — trip sirf start aur '
                'end hoti hai, aur ek hi active trip ho sakti hai (409 '
                'ALREADY_ACTIVE). Isliye Pause koi fake state nahi banata. '
                'Rukna ho to End Trip karo aur dobara Start Trip.');
        break;
      case 'emergency':
        _blocked('Emergency alert',
            'Send an immediate emergency alert to the school transport desk? No '
            'emergency-alert endpoint is confirmed for the driver role, so this '
            'is honest-blocked rather than faked.');
        break;
      case 'report-incident':
        _go('incident');
        break;
    }
  }

  /// Student pickup/drop marking. The prototype stores this in local demo state,
  /// but a REAL boarding record needs persistence. The only candidate endpoint
  /// the prototype cites is `POST /staff/bus-manifest/:routeId`, but the live
  /// backend staff controller exposes bus-manifest as GET-only (read-only
  /// checklist) — there is NO pickup/drop write endpoint. So marking is
  /// honest-blocked, never faked as a recorded pickup/drop.
  void _onMark(String adm, String status) {
    _blocked('Record ${status == 'Absent' ? 'absent' : status.toLowerCase()}',
        'Recording pickup / drop / absent needs a boarding write endpoint. The '
        'prototype cites POST /staff/bus-manifest/:routeId, but the live backend '
        'exposes bus-manifest as GET-only (read-only checklist) — no pickup/drop '
        'write exists. The roster shown is the prototype\'s design sample, so '
        'this action is honest-blocked rather than faked.');
  }

  void _onCallGuardian(String name) {
    _blocked('One-tap guardian call',
        'Guardian contact is masked (C28 / PRS §14.13). No dial/call endpoint is '
        'confirmed for the driver role, so the one-tap call is honest-blocked '
        'rather than placing a call.');
  }

  Future<void> _signOut() async {
    try {
      await widget.api.logout();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Signed out — please relaunch to sign in again.')));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Sign out failed: $e')));
    }
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Widget _body() => switch (_route) {
        'home' => DriverHomeScreen(
            trip: _trip,
            unread: _unread,
            notes: _notes,
            driver: _driver,
            driverLoaded: _driverLoaded,
            onNav: _go,
            onTrip: _onTrip,
            onBlocked: _blocked,
            onRetry: _retryLocation,
            onRetryWrites: _retryWrites,
          ),
        'route' => DriverRouteScreen(
            driver: _driver,
            driverLoaded: _driverLoaded,
            trip: _trip,
            onBlocked: _blocked,
            onRetry: _retryLocation,
          ),
        'trip' => DriverTripScreen(
            trip: _trip,
            onTrip: _onTrip,
            onBlocked: _blocked,
            onRetry: _retryLocation,
          ),
        'students' => DriverStudentsScreen(
            tripStatus: _trip.statusLabel,
            view: _studentView,
            search: _search,
            students: _students,
            onSearch: (q) => setState(() => _search = q),
            onView: (v) => setState(() => _studentView = v),
            onMark: _onMark,
            onCallGuardian: _onCallGuardian,
            onBlocked: _blocked,
          ),
        'incident' => DriverIncidentScreen(
            api: widget.api,
            students: _students,
            emergencyFlag: _emergencyFlag,
            onToggleFlag: () => setState(() => _emergencyFlag = !_emergencyFlag),
            onBlocked: _blocked,
            driver: _driver,
            driverLoaded: _driverLoaded,
          ),
        'vehicle' => DriverVehicleScreen(
            onBlocked: _blocked,
            driver: _driver,
            driverLoaded: _driverLoaded,
            trip: _trip,
            onRetry: _retryLocation),
        'notifications' => DriverNotificationsScreen(
            api: widget.api,
            onChanged: _refreshBell,
            onBlocked: _blocked,
          ),
        'profile' => DriverProfileScreen(
            locked: _profileLocked,
            onEdit: () => showDialog<void>(
              context: context,
              builder: (_) => EditProfileDialog(api: widget.api),
            ),
            onLock: () => setState(() => _profileLocked = true),
            onBlocked: _blocked,
            driver: _driver,
            driverLoaded: _driverLoaded,
          ),
        'more' => DriverMoreScreen(
            notifPref: _notifPref,
            bioPref: _bioPref,
            notifCount: _notes.length,
            onNav: _go,
            onPref: (k, v) => setState(() {
              if (k == 'bio') _bioPref = v;
            }),
            onSignOut: _signOut,
            onBlocked: _blocked,
            trip: _trip,
            onRetry: _retryLocation,
            onNotificationPrefs: () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => NotificationPrefsScreen(api: widget.api),
            )),
          ),
        'social' => DriverSocialScreen(
            api: widget.api,
            consent: _socConsent,
            onConsent: () => setState(() {
              _socConsent = !_socConsent;
              _snack(_socConsent
                  ? 'Consent recorded · name, role and achievement only'
                  : 'Consent withdrawn — sharing disabled');
            }),
            onBlocked: _blocked,
          ),
        // Auth screens are reachable in the prototype hierarchy; here they are
        // rendered as design references whose submit honest-blocks (real
        // sign-in is the shared email/OTP flow with a server-resolved role).
        'login' => DriverLoginScreen(onBlocked: _blocked),
        'forgot' => DriverForgotScreen(onBlocked: _blocked),
        'otp' => DriverOtpScreen(onBlocked: _blocked),
        'resetpass' => DriverResetPassScreen(onBlocked: _blocked),
        _ => DriverHomeScreen(
            trip: _trip,
            unread: _unread,
            notes: _notes,
            onNav: _go,
            onTrip: _onTrip,
            onBlocked: _blocked,
            onRetry: _retryLocation,
            onRetryWrites: _retryWrites,
          ),
      };

  /// Title/subtitle reproduced exactly from the prototype's `D_appbarFor` map.
  (String, String) _titleFor(String id) => switch (id) {
        'home' => ('EdumID Transport', DriverData.school),
        'route' => ('Route', DriverData.routeName),
        'trip' => ('Trip', DriverData.tripId),
        'students' => ('Students', DriverData.routeName),
        'incident' => ('Report Incident', DriverData.routeName),
        'vehicle' => ('Vehicle', DriverData.vehicleNo),
        'notifications' => ('Notifications', 'Transport alerts'),
        'profile' => ('Profile', DriverData.driverName),
        'more' => ('More', 'Settings & account'),
        'social' => ('Recognition', 'Social & safe-trip reach'),
        _ => ('EdumID Transport', DriverData.school),
      };

  @override
  Widget build(BuildContext context) {
    final t = _titleFor(_route);
    final idx = _screenNumber;
    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: idx <= 0 ? '' : 'D$idx',
        title: t.$1,
        body: ScrollProgressLine(child: _body()),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        unreadCount: _unread,
        onNotifications: () => _go('notifications'),
      ),
    );
  }
}