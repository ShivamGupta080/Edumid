import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import 'driver_data.dart';
import 'driver_screens.dart';

/// EdumID Driver app — a faithful port of the prototype
/// `driver_app_prototype.html` (`D_` namespace + `D_SCREENS` + `D_NAV`).
///
/// The shell reproduces the prototype's screen router ([DriverApp.screens]
/// order, driving the `D#` screen-number badge), bottom nav ([DriverApp._nav]:
/// Home / Route / Trip / Students / More), app-bar titles (`D_appbarFor`) and
/// the route → trip → students → incident workflow EXACTLY.
///
/// The role is server-side (login JWT resolves `driver`); this app never decides
/// its own role. LIVE endpoints are threaded ONLY where the controller guard
/// confirms the driver role:
///   • GET  /notifications            — auth-only, user-scoped (OWN rows);
///   • POST /notifications/:id/read   — auth-only, owner of the notification;
///   • GET  /transport/driver/me      — the driver's OWN registry row
///                                     (`transport.driver.view_own`, migration
///                                     0031) → home/route/vehicle/profile;
///   • GET  /driver/incidents         — honest-empty (no incidents table);
///   • GET  /driver/recognition-cards — honest-empty (no cards table);
///   • POST /auth/logout              — sign-out (C61).
/// Every other transport/GPS route (GET/POST /transport/locations, GET
/// /transport/drivers) and the staff bus-manifest are `@RequireScope('client')`
/// — a tenant-claim guard whose DRIVER linkage is a documented NOT-built
/// follow-up (migration 0026) — so they are honest-blocked, never assumed
/// (R-1/R-2). LIVE GPS movement is additionally B3-blocked (no legal/privacy
/// approval) and is NEVER simulated. Every other action whose endpoint or
/// permission is unconfirmed renders the honest blocked-state dialog
/// ([showBlockedDialog]).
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

  // Trip workflow state (prototype D_state) — device-local, faithful to the
  // prototype which keeps trip status in memory only. NOT presented as a
  // server-persisted record (no trip endpoint exists).
  String _tripStatus = 'Not Started';
  String _tripStart = '—';
  String _tripEnd = '—';
  int _tripPaused = 0;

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
    _refreshBell();
    _loadDriverMe();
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

  // ── Trip workflow (local state, faithful to the prototype) ────────────────
  void _onTrip(String action) {
    switch (action) {
      case 'start-trip':
        if (_tripStatus == 'Completed') {
          setState(() {
            _tripStatus = 'Not Started';
            _tripStart = '—';
            _tripEnd = '—';
            _tripPaused = 0;
          });
          _snack('New trip ready — tap Start Trip to begin');
        } else {
          setState(() {
            _tripStatus = 'Active';
            _tripStart = _now();
            _tripEnd = '—';
            _tripPaused = 0;
          });
          _snack('Trip started at $_tripStart · GPS is B3-blocked (not captured)');
        }
        break;
      case 'pause-trip':
        setState(() {
          _tripStatus = 'Paused';
          _tripPaused++;
        });
        _snack('Trip paused — $_tripPaused${_tripPaused == 1 ? ' time' : ' times'}');
        break;
      case 'resume-trip':
        setState(() => _tripStatus = 'Active');
        _snack('Trip resumed at ${_now()}');
        break;
      case 'end-trip':
        setState(() {
          _tripStatus = 'Completed';
          _tripEnd = _now();
        });
        _snack('Trip completed at $_tripEnd · timestamps kept locally, GPS B3-blocked');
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

  String _now() {
    final d = DateTime.now();
    return '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Widget _body() => switch (_route) {
        'home' => DriverHomeScreen(
            tripStatus: _tripStatus,
            unread: _unread,
            notes: _notes,
            driver: _driver,
            driverLoaded: _driverLoaded,
            onNav: _go,
            onTrip: _onTrip,
            onBlocked: _blocked,
          ),
        'route' => DriverRouteScreen(driver: _driver, driverLoaded: _driverLoaded, onBlocked: _blocked),
        'trip' => DriverTripScreen(
            tripStatus: _tripStatus,
            tripStart: _tripStart,
            tripEnd: _tripEnd,
            paused: _tripPaused,
            onTrip: _onTrip,
            onBlocked: _blocked,
          ),
        'students' => DriverStudentsScreen(
            tripStatus: _tripStatus,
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
          ),
        'vehicle' => DriverVehicleScreen(
            onBlocked: _blocked,
            driver: _driver,
            driverLoaded: _driverLoaded),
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
            tripStatus: _tripStatus,
            unread: _unread,
            notes: _notes,
            onNav: _go,
            onTrip: _onTrip,
            onBlocked: _blocked,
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
        body: _body(),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        unreadCount: _unread,
        onNotifications: () => _go('notifications'),
      ),
    );
  }
}