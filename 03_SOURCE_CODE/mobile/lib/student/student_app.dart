import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import 'student_data.dart';
import 'student_live_screens.dart';
import 'student_notices_screen.dart';
import 'student_screens.dart';
import '../my_digital_vcard_screen.dart';

/// EdumID Student app — a faithful port of the prototype
/// `02_DESIGN/Mobile_Design/student_app_prototype.html` (`SCREENS` + `NAV` +
/// `appbarFor`).
///
/// The shell reproduces the prototype's screen router ([StudentApp.screens]
/// order, driving the `S#` screen-number badge), bottom nav ([StudentApp._nav]:
/// Home / ID Card / Verify / More), app-bar titles (`appbarFor`) and the
/// ID-card → QR-verify → vCard → reprint workflow EXACTLY. The auth screens the
/// prototype renders (login/signup/otp/forgot/resetpass) are intentionally NOT
/// here: real sign-in is the shared email/OTP flow whose JWT resolves the
/// `student` role server-side (§13.5) — the app never decides its own role.
///
/// LIVE endpoints are threaded ONLY where the controller guard confirms the
/// student role (verified against the live backend on 127.0.0.1:3000):
///   • GET   /student/id-card        — own digital ID + signed verify token;
///   • GET   /student/id-card/pdf    — watermarked Digital Copy PDF;
///   • GET   /student/vcard          — .vcf contact card (C28 projection);
///   • GET   /school/notices         — the caller's own school notices;
///   • PATCH /school/notices/:id/read + /read-all — mark read (migration 0028);
///   • GET   /notifications          — user-scoped in-app notifications;
///   • POST  /auth/logout            — sign-out (C61).
/// Every other action (attendance, reprint request, timetable/bus/documents/
/// profile writes, preferences, social share) honest-blocks with the missing
/// endpoint/rule named — never a fake success, never a dead button (R-1/R-2).
class StudentApp extends StatefulWidget {
  const StudentApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Student';

  /// The prototype's SCREENS order (authoritative) — drives the `S#` badge.
  static const List<String> screens = [
    'student', 'idcard', 'qrverify', 'vcard', 'reprint', 'more', 'attendance',
    'notices', 'timetable', 'profile', 'documents', 'bus', 'social',
  ];

  @override
  State<StudentApp> createState() => _StudentAppState();
}

class _StudentAppState extends State<StudentApp> {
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

  // LIVE data.
  Map<String, dynamic>? _idCard;
  int _unread = 0;

  int get _screenNumber => StudentApp.screens.indexOf(_route) + 1;
  bool get _isNavTab => _navIds.contains(_route);

  /// Screens that carry a back arrow in the prototype app-bar (`appbarFor`).
  bool get _showBack => _backScreens.contains(_route);

  @override
  void initState() {
    super.initState();
    _refreshBell();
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
            schoolName: stu.school,
            onBlocked: _blocked,
            onNav: _go,
          ),
        'idcard' => StudentIdCardLiveScreen(api: widget.api, onBlocked: _blocked,
            onCard: (c) => setState(() => _idCard = c)),
        'qrverify' => StudentQrVerifyLiveScreen(card: _idCard, onBlocked: _blocked),
        'vcard' => StudentVcardLiveScreen(
            api: widget.api, schoolName: stu.school, onBlocked: _blocked),
        'myvcard' => MyDigitalVcardScreen(api: widget.api),
        'reprint' => StudentReprintScreen(
            api: widget.api, schoolName: stu.school, onBlocked: _blocked),
        'more' => StudentMoreScreen(
            schoolName: stu.school,
            onBlocked: _blocked,
            onNav: _go,
            onSignOut: _signOut,
            onNotificationPrefs: () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => NotificationPrefsScreen(api: widget.api),
            )),
          ),
        'attendance' => StudentAttendanceScreen(
            api: widget.api, schoolName: stu.school, onBlocked: _blocked),
        'notices' => StudentNoticesLiveScreen(api: widget.api, onBlocked: _blocked),
        'timetable' => StudentTimetableScreen(
            api: widget.api, schoolName: stu.school, onBlocked: _blocked),
        'profile' => StudentProfileScreen(
            api: widget.api, schoolName: stu.school, onBlocked: _blocked),
        'documents' => StudentDocumentsScreen(
            api: widget.api, schoolName: stu.school, onBlocked: _blocked),
        'bus' => StudentBusScreen(api: widget.api, schoolName: stu.school),
        'social' => StudentSocialScreen(
            api: widget.api, schoolName: stu.school, onBlocked: _blocked),
        _ => StudentHomeScreen(
            api: widget.api,
            schoolName: stu.school,
            onBlocked: _blocked,
            onNav: _go),
      };

  /// Title/subtitle reproduced exactly from the prototype's `appbarFor` map.
  (String, String) _titleFor(String id) => switch (id) {
        'student' => ('EdumID', stu.school),
        'idcard' => ('Digital ID', 'Watermarked PDF · QR'),
        'qrverify' => ('QR Verify', 'Public signed link'),
        'vcard' => ('vCard', 'Contact card'),
        'myvcard' => ('My Digital V-Card', 'Live data · encrypted link'),
        'reprint' => ('Reprint', 'Class-scoped requests'),
        'more' => ('More', 'Settings & account'),
        'attendance' => ('Attendance', stu.session),
        'notices' => ('Notifications', 'School alerts'),
        'timetable' => ('Timetable', stu.className),
        'profile' => ('Profile', stu.name),
        'documents' => ('Documents', 'Permission-controlled'),
        'bus' => ('Live Bus Tracking', stuBus.route),
        'social' => ('Social', 'Recognition & sharing'),
        _ => ('EdumID', stu.school),
      };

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
        screenNumber: idx <= 0 ? '' : 'S$idx',
        title: t.$1,
        body: _body(),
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
