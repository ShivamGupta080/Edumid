import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import 'parent_data.dart';
import 'parent_live_screens.dart';
import 'parent_screens.dart';

/// EdumID Parent app — a faithful port of the prototype
/// `02_DESIGN/Mobile_Design/parent_app_prototype.html` (`SCREENS` + `NAV` +
/// `appbarFor`).
///
/// The shell reproduces the prototype's screen router ([ParentApp.screens]
/// order, driving the `P#` screen-number badge), bottom nav ([_nav]: Home /
/// ID Card / Verify / More), app-bar titles + subtitles (`appbarFor`) and the
/// back-arrow set EXACTLY. The auth screens the prototype renders
/// (login/otp/forgot/resetpass) are intentionally NOT here: real sign-in is the
/// shared email/OTP flow whose JWT resolves the `parent` role server-side
/// (§13.5) — the app never decides its own role.
///
/// ── ENDPOINT / GUARD AUDIT (live backend 127.0.0.1:3000) ───────────────────
/// The `parent` role IS seeded (`04_DATABASE/migrations/0001_identity_tenancy.sql`)
/// but has NO dedicated controller and NO granted permission rows. Candidate
/// parent endpoints were each verified against the backend source:
///
///   • Ward list/detail  — NO `/parent/wards` (or similar) endpoint exists.
///                         `/clients/:id/students` is `@RequireScope('vendor')`
///                         (vendor-only); `/school/students` is the whole-school
///                         client-scoped roster. → HONEST-BLOCK / SAMPLE-DATA.
///   • Ward ID card / QR — `GET /student/id-card` is `@RequireScope('client')`
///                         but `StudentIdentityService.resolveStudentId` returns
///                         null for a non-`student` caller with no `?student_id`
///                         → 404; there is no guardian→student linkage and no
///                         parent card route. → HONEST-BLOCK / SAMPLE-DATA.
///   • Attendance        — `/attendance/*` all `@RequireScope('client')`
///                         school-role routes keyed by class_id; no parent
///                         permission, no parent→ward→class resolution.
///                         → HONEST-BLOCK / SAMPLE-DATA.
///   • Notices           — `/school/notices` is `@RequireScope('client')`; it
///                         passes only for a JWT carrying a `client` claim,
///                         which the parent role has no confirmed linkage to.
///                         → HONEST-BLOCK / SAMPLE-DATA.
///   • Verification      — no parent verify route; `POST /school/proofs/:id/
///                         sign-off` is Principal-only (`proof.approve`).
///                         → HONEST-BLOCK.
///   • Correction        — no `corrections` module / endpoint exists at all.
///                         → HONEST-BLOCK.
///   • LIVE (confirmed)  — `GET /notifications` + `POST /notifications/:id/read`
///                         (no @RequireScope / permission key → any authenticated
///                         role, user-scoped) and `POST /auth/logout`. These are
///                         the only real wires; see `parent_live_screens.dart`.
///
/// Every screen/action without a confirmed endpoint/permission honest-blocks
/// with the missing endpoint/rule named — never a fake success, never a dead
/// button, never an invented permission (R-1/R-2).
class ParentApp extends StatefulWidget {
  const ParentApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Parent';

  /// The prototype's SCREENS order (authoritative) — drives the `P#` badge.
  /// login/otp are excluded: they are the shared auth flow, not app screens.
  static const List<String> screens = [
    'home', 'idcard', 'verify', 'bus', 'notifications', 'correction',
    'attendance', 'notices', 'wards', 'ward-dash', 'more', 'social',
  ];

  @override
  State<ParentApp> createState() => _ParentAppState();
}

class _ParentAppState extends State<ParentApp> {
  /// The prototype's NAV (4 bottom-nav destinations); 'more' is a real screen.
  static const List<M3Destination> _nav = [
    M3Destination('home', 'Home', Icons.home_outlined),
    M3Destination('idcard', 'ID Card', Icons.badge_outlined),
    M3Destination('verify', 'Verify', Icons.verified_outlined),
    M3Destination('more', 'More', Icons.more_horiz),
  ];

  static const Set<String> _navIds = {'home', 'idcard', 'verify', 'more'};

  /// Screens that carry a back arrow in the prototype app-bar (`appbarFor`).
  static const Set<String> _backScreens = {
    'idcard', 'verify', 'bus', 'notifications', 'correction', 'attendance',
    'notices', 'wards', 'ward-dash', 'social',
  };

  /// The prototype's social header counters (`state.socShares` / `socReach`).
  static const int _socShares = 0;
  static const int _socReach = 18200;

  String _route = 'home';
  final List<String> _stack = [];
  int _wardIdx = 0; // the active ward (`setWard`) — default w1.
  int _unread = 0;
  List<dynamic> _liveWards = const []; // real wards from GET /parent/wards

  List<ParWard> get _wards => parWards;
  ParWard get _ward => _wards[_wardIdx.clamp(0, _wards.length - 1)];

  /// The real student id for the active ward (phone-matched via the backend),
  /// so the ward ID-card PDF download hits a real record. Empty when the
  /// school has no phone-matched student for this parent (design preview).
  String get _liveWardId {
    if (_liveWards.isEmpty) return '';
    final w = _liveWards[_wardIdx.clamp(0, _liveWards.length - 1)];
    return w is Map ? '${w['id'] ?? ''}' : '';
  }

  int get _screenNumber => ParentApp.screens.indexOf(_route) + 1;
  bool get _isNavTab => _navIds.contains(_route);
  bool get _showBack => _backScreens.contains(_route);

  @override
  void initState() {
    super.initState();
    _refreshBell();
    _loadLiveWards();
  }

  /// GET /parent/wards — real, phone-matched wards (real student ids). A
  /// failure leaves the mock preview (honest — never a fabricated ward).
  void _loadLiveWards() {
    widget.api.parentWards().then((w) {
      if (!mounted) return;
      setState(() => _liveWards = w);
    }).catchError((_) {});
  }

  void _go(String id) {
    if (id == _route) return;
    if (!ParentApp.screens.contains(id)) return;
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

  void _selectWard(int i) => setState(() => _wardIdx = i);

  void _blocked(String title, String reason) =>
      showBlockedDialog(context, title, reason);

  ParentActions get _actions =>
      ParentActions(onNav: _go, onBlocked: _blocked);

  /// Prime the bell badge from the LIVE user-scoped GET /notifications.
  /// Failures leave the count at 0 (honest — never a fabricated count).
  void _refreshBell() {
    widget.api.notifications().then((n) {
      final raw = n['unread'];
      if (!mounted) return;
      setState(() => _unread = raw is int ? raw : 0);
    }).catchError((_) {});
  }

  Future<void> _signOut() async {
    try {
      await widget.api.logout();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Signed out — please relaunch to sign in again.')));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Sign out failed: $e')));
    }
  }

  Widget _body() {
    final w = _ward;
    return switch (_route) {
      'home' => ParentHomeScreen(
          wards: _wards,
          selected: _wardIdx,
          actions: _actions,
          onSelectWard: _selectWard,
        ),
      'idcard' => ParentIdCardScreen(
          ward: w, actions: _actions, api: widget.api, liveWardId: _liveWardId),
      'verify' => ParentVerifyScreen(ward: w, actions: _actions),
      'bus' => ParentBusScreen(ward: w, actions: _actions),
      'notifications' => ParentNotificationsLiveScreen(
          api: widget.api, onBlocked: _blocked),
      'correction' => ParentCorrectionScreen(ward: w, actions: _actions),
      'attendance' => ParentAttendanceScreen(ward: w, actions: _actions),
      'notices' => ParentNoticesScreen(ward: w, actions: _actions),
      'wards' => ParentWardsScreen(
          wards: _wards,
          selected: _wardIdx,
          actions: _actions,
          onSelectWard: _selectWard,
        ),
      'ward-dash' => ParentWardDashScreen(
          wards: _wards,
          selected: _wardIdx,
          actions: _actions,
          onSelectWard: _selectWard,
        ),
      'social' => ParentSocialScreen(ward: w, actions: _actions),
      'more' => ParentMoreScreen(
          api: widget.api, ward: w, actions: _actions, onSignOut: _signOut),
      _ => ParentHomeScreen(
          wards: _wards,
          selected: _wardIdx,
          actions: _actions,
          onSelectWard: _selectWard,
        ),
    };
  }

  /// Title/subtitle reproduced exactly from the prototype's `appbarFor` map.
  (String, String) _titleFor(String id) {
    final w = _ward;
    return switch (id) {
      'home' => ('EdumID Parent', parParent.name),
      'idcard' => ('Student ID Card', 'Watermarked PDF · QR'),
      'verify' => ('Proof Verification', 'Review & confirm'),
      'bus' => ('Live Bus Tracking', w.bus.route),
      'notifications' => ('Notifications', 'ID card & bus'),
      'correction' => ('Correction Request', 'Student record'),
      'attendance' => ('Ward Attendance', '${w.firstName} · ${w.session}'),
      'notices' => ('Ward Notices', '${w.firstName} · ${w.school}'),
      'wards' => ('My Wards', '${_wards.length} linked to this parent'),
      'ward-dash' => ('Ward Dashboard', '${w.className} · ${w.school}'),
      'social' => ('Social & Recognition',
          '$_socShares shares · $_socReach reach'),
      'more' => ('More', 'Settings & account'),
      _ => ('EdumID Parent', parParent.name),
    };
  }

  @override
  Widget build(BuildContext context) {
    final t = _titleFor(_route);
    final idx = _screenNumber;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: idx <= 0 ? '' : 'P$idx',
        title: t.$1,
        body: _body(),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        unreadCount: _unread,
        onNotifications: () => _go('notifications'),
        // The prototype's `appbarFor` renders a back arrow on the drill-down
        // screens only.
        actions: _showBack
            ? [
                IconButton(
                  tooltip: 'Back',
                  onPressed: _back,
                  icon: const Icon(Icons.arrow_back_outlined),
                ),
              ]
            : null,
      ),
    );
  }
}
