import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';

import '../api.dart';
import '../core/perf/perf_governor.dart';
import '../core/widgets/scroll_progress.dart';
import '../features/splash/hermes_splash.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import '../push/notice_deeplink.dart';
import '../push/push_auto.dart';
import 'student_attendance_screen.dart';
import 'student_documents_screen.dart';
import 'student_home_screen.dart';
import 'student_idcard_screen.dart';
import 'student_live_screens.dart';
import 'student_more_screen.dart';
import 'student_notices_screen.dart';
import 'student_screens.dart' hide StudentSocialScreen;
import 'student_support_screen.dart';
import 'student_social_screen.dart';
import 'student_timetable_screen.dart';
import '../my_digital_vcard_screen.dart';

/// EdumID Student app — a faithful port of the prototype
/// `02_DESIGN/Mobile_Design/student_app_prototype.html` (`SCREENS` + `NAV` +
/// `appbarFor`).
///
/// The shell reproduces the prototype's screen router ([StudentApp.screens]
/// order, driving the `S#` screen-number badge), bottom nav ([StudentApp._nav]:
/// Home / ID Card / Verify / More), app-bar titles (`appbarFor`) and the
/// ID-card → QR-verify → vCard → reprint workflow EXACTLY.
///
/// Every screen below is wired to a student-reachable endpoint (probed live on
/// 127.0.0.1:3100 with a real student token, 2026-12-20):
///   • GET  /student/profile        — identity (name / class / roll / session);
///   • GET  /school/profile         — the school row (name + code) for the
///     app-bar subtitle, the ID-card header and the More hub;
///   • GET  /student/attendance, /timetable, /notices, /documents, /transport,
///     /school-extras, /social-cards, /reprints — one per screen section;
///   • GET  /student/id-card + /id-card/pdf — the digital card + watermarked PDF;
///   • GET  /student/vcard          — .vcf contact card (C28 projection);
///   • GET  /school/notices         — the caller's own school notices;
///   • PATCH /school/notices/:id/read + /read-all — mark read (migration 0028);
///   • GET  /notifications          — user-scoped in-app notifications;
///   • POST /auth/logout            — sign-out (C61).
/// What the backend genuinely does not expose to a student yet
/// (`/school/students/:id/card-events`, the reprint POST) renders an honest
/// blocked note naming the missing route — never a fake success (R-1/R-2).
class StudentApp extends StatefulWidget {
  const StudentApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Student';

  /// The prototype's SCREENS order (authoritative) — drives the `S#` badge.
  static const List<String> screens = [
    'student', 'idcard', 'qrverify', 'vcard', 'reprint', 'more', 'attendance',
    'notices', 'timetable', 'profile', 'documents', 'bus', 'social', 'support',
  ];

  @override
  State<StudentApp> createState() => _StudentAppState();
}

class _StudentAppState extends State<StudentApp> with AutoPushRegistration {
  /// P13 "PUSH": this device registers automatically after login (first frame)
  /// and on every app resume — no hidden tap. The backend fan-out
  /// (push.service.ts) then has a real token for a full-school voice-call
  /// notice. Fire-and-forget: a failure never blocks the app.
  @override
  Api get pushApi => widget.api;

  /// The prototype's NAV (4 bottom-nav destinations); 'more' is a real screen.
  static const List<M3Destination> _nav = [
    M3Destination('student', 'Home', Icons.home_outlined),
    M3Destination('idcard', 'ID Card', Icons.badge_outlined),
    M3Destination('qrverify', 'Verify', Icons.qr_code_2),
    M3Destination('more', 'More', Icons.more_horiz),
  ];

  static const Set<String> _navIds = {'student', 'idcard', 'qrverify', 'more'};

  /// Screens that carry a back button in the prototype app-bar (`appbarFor`).
  static const Set<String> _backScreens = {
    'idcard', 'qrverify', 'vcard', 'reprint', 'attendance', 'notices',
    'timetable', 'profile', 'documents', 'bus', 'social',
  };

  String _route = 'student';
  final List<String> _stack = [];

  /// Push deep link (`?noticeId=<id>`): start on the notification center and
  /// open that notice full-screen.
  String? _pendingNoticeId;

  // LIVE data.
  Map<String, dynamic>? _idCard;
  int _unread = 0;

  /// The school row (GET /school/profile — student-reachable) and the student's
  /// own profile. Both feed the prototype's app-bar subtitles and the ID-card
  /// header. A failed read leaves `—`, never a sample school.
  Map<String, dynamic>? _school;
  Map<String, dynamic>? _profile;

  int get _screenNumber => StudentApp.screens.indexOf(_route) + 1;
  bool get _isNavTab => _navIds.contains(_route);

  /// Tiered Hermes splash at cold start (Full 3.3 s skippable / Low 1.5 s /
  /// Ultra none) — shown once, before the first real screen.
  bool _splashDone = false;

  /// Offline / back-online notice (handoff §7.5) — a SnackBar, never a blocker.
  StreamSubscription<List<ConnectivityResult>>? _connSub;

  /// Screens that carry a back arrow in the prototype app-bar (`appbarFor`).
  bool get _showBack => _backScreens.contains(_route);

  String _or(String? v) =>
      (v is String && v.trim().isNotEmpty) ? v.trim() : '\u2014';

  String get _schoolName => _or(_school?['schoolName'] as String?);
  String get _schoolCode => _or(_school?['schoolCode'] as String?);
  String get _studentName => _or(_profile?['fullName'] as String?);
  String get _className => _or(_profile?['className'] as String?);
  String get _session {
    final p = _profile?['profile'];
    if (p is Map) return _or('${p['session'] ?? ''}');
    return '\u2014';
  }

  @override
  void initState() {
    super.initState();
    _pendingNoticeId = pendingNoticeId();
    if (_pendingNoticeId != null) _route = 'notices';
    _refreshBell();
    _loadIdentity();
    _watchConnectivity();
  }

  /// Offline / back-online SnackBar. Best-effort: a platform without the
  /// connectivity plugin (tests, restricted web) just never fires it.
  void _watchConnectivity() {
    try {
      _connSub = Connectivity().onConnectivityChanged.listen((results) {
        if (!mounted) return;
        final messenger = ScaffoldMessenger.maybeOf(context);
        if (messenger == null) return;
        final offline = results.isEmpty ||
            results.every((r) => r == ConnectivityResult.none);
        messenger.hideCurrentSnackBar();
        messenger.showSnackBar(SnackBar(
          content: Text(offline
              ? 'You are offline. Showing saved data'
              : 'Back online'),
          duration: const Duration(seconds: 3),
        ));
      }, onError: (Object _) {});
    } catch (_) {
      // No connectivity plugin on this platform — nothing to announce.
    }
  }

  @override
  void dispose() {
    _connSub?.cancel();
    super.dispose();
  }

  /// Real school + student identity for the app-bar subtitles (prototype
  /// `appbarFor`: school, class, name). Each read is isolated so one failure
  /// cannot blank the other.
  Future<void> _loadIdentity() async {
    Map<String, dynamic>? school;
    Map<String, dynamic>? profile;
    try {
      school = await widget.api.schoolProfile();
    } catch (_) {}
    try {
      profile = await widget.api.studentProfile();
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _school = school;
      _profile = profile;
    });
  }

  void _go(String id) {
    if (id == _route) return;
    if (!StudentApp.screens.contains(id)) return;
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

  void _blocked(String title, String reason) =>
      showBlockedDialog(context, title, reason);

  /// Prime the bell badge from the LIVE user-scoped GET /notifications.
  /// Failures leave the count at 0 (honest — never a fabricated count).
  void _refreshBell() {
    widget.api.notifications().then((n) {
      if (!mounted) return;
      setState(() => _unread = (n['unread'] as int? ?? 0));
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

  Widget _body() => switch (_route) {
        'student' => StudentHomeScreen(
            api: widget.api,
            schoolName: _schoolName,
            onBlocked: _blocked,
            onNav: _go,
          ),
        'idcard' => StudentIdCardScreen(
            api: widget.api,
            onBlocked: _blocked,
            schoolName: _schoolName,
            schoolCode: _schoolCode,
            onCard: (c) => setState(() => _idCard = c)),
        'qrverify' => StudentQrVerifyLiveScreen(card: _idCard, onBlocked: _blocked),
        'vcard' => StudentVcardLiveScreen(
            api: widget.api, schoolName: _schoolName, onBlocked: _blocked),
        'myvcard' => MyDigitalVcardScreen(api: widget.api),
        'reprint' => StudentReprintScreen(
            api: widget.api, schoolName: _schoolName, onBlocked: _blocked),
        'more' => StudentMoreScreen(
            schoolName: _schoolName,
            schoolCode: _schoolCode,
            studentName: _studentName,
            onBlocked: _blocked,
            onNav: _go,
            onSignOut: _signOut,
            onNotificationPrefs: () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => NotificationPrefsScreen(api: widget.api),
            )),
          ),
        'attendance' => StudentAttendanceScreen(
            api: widget.api, schoolName: _schoolName, onBlocked: _blocked),
        'notices' => StudentNoticesLiveScreen(
            api: widget.api,
            onBlocked: _blocked,
            schoolName: _schoolName,
            initialNoticeId: _pendingNoticeId),
        'timetable' => StudentTimetableScreen(
            api: widget.api, schoolName: _schoolName, onBlocked: _blocked),
        'profile' => StudentProfileScreen(
            api: widget.api, schoolName: _schoolName, onBlocked: _blocked),
        'documents' => StudentDocumentsScreen(
            api: widget.api, schoolName: _schoolName, onBlocked: _blocked),
        'bus' => StudentBusScreen(api: widget.api, schoolName: _schoolName),
        'social' => StudentSocialScreen(
            api: widget.api, schoolName: _schoolName, onBlocked: _blocked),
        'support' => StudentSupportScreen(
            api: widget.api, schoolName: _schoolName, onBlocked: _blocked),
        _ => StudentHomeScreen(
            api: widget.api,
            schoolName: _schoolName,
            onBlocked: _blocked,
            onNav: _go),
      };

  /// Title/subtitle reproduced exactly from the prototype's `appbarFor` map —
  /// subtitles now come from the REAL reads (school / class / name / session).
  (String, String) _titleFor(String id) => switch (id) {
        'student' => ('EdumID', _schoolName),
        'idcard' => ('Digital ID', 'Watermarked PDF · QR'),
        'qrverify' => ('QR Verify', 'Public signed link'),
        'vcard' => ('vCard', 'Contact card'),
        'myvcard' => ('My Digital V-Card', 'Live data · encrypted link'),
        'reprint' => ('Reprint', 'Class-scoped requests'),
        'more' => ('More', 'Settings & account'),
        'attendance' => ('Attendance', _session),
        'notices' => ('Notifications', 'School alerts'),
        'timetable' => ('Timetable', _className),
        'profile' => ('Profile', _studentName),
        'documents' => ('Documents', 'Permission-controlled'),
        'bus' => ('Live Bus Tracking', '\u2014'),
        'social' => ('Social', 'Recognition & sharing'),
        'support' => ('Support', 'Tickets & help'),
        _ => ('EdumID', _schoolName),
      };

  @override
  Widget build(BuildContext context) {
    // Hermes splash: once at cold start, only when the perf governor is
    // mounted (the real app root wraps the shell in PerfScope). Tests and
    // previews mount StudentApp directly and go straight to content.
    if (!_splashDone && PerfScope.maybeOf(context) != null) {
      final name = (_school?['schoolName'] as String?)?.trim();
      final code = (_school?['schoolCode'] as String?)?.trim();
      return HermesSplash(
        schoolName: (name == null || name.isEmpty) ? 'EdumID' : name,
        schoolCode: (code == null || code.isEmpty) ? '' : code,
        onDone: () => setState(() => _splashDone = true),
      );
    }
    final t = _titleFor(_route);
    final idx = _screenNumber;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: idx <= 0 ? '' : 'S$idx',
        title: t.$1,
        // Gradient scroll-progress line (Full + Low) on every scrolling body.
        body: ScrollProgressLine(child: _body()),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        unreadCount: _unread,
        onNotifications: () => _go('notices'),
        // The prototype's `appbarFor` renders a back arrow on the drill-down
        // screens (idcard, qrverify, vcard, reprint, attendance, notices,
        // timetable, profile, documents, bus, social).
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
