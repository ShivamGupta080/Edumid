import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import 'teacher_data.dart';
import 'teacher_ops.dart';
import 'teacher_proof_review.dart';
import 'teacher_screens.dart';
import '../my_digital_vcard_screen.dart';
// T4 (teacher 'students') renders the shared principal ID-card tracker — the
// prototype's `T_screenStudents()` embeds the same tracker iframe
// (teacher_app_hermes.html:3004) that the principal app ports as
// `IdCardTrackerScreen` (principal_extras.dart:320).
import '../principal/principal_extras.dart' show IdCardTrackerScreen;

/// Material You Teacher app — a faithful port of the EdumID
/// `teacher_app_prototype.html` (sections A–J, 26 routes) using the shared M3
/// toolkit (seed #4F46E5, RobotoFlex, enhanced type scale + vibrant surfaces).
///
/// Contract-backed screens (attendance via `/attendance/*`, students via
/// `/school/students`, proofs via `/school/proofs`, notices via
/// `/school/notices`, profile via `/school/profile`) load LIVE from the
/// backend and fall back to [TData] sample data when the endpoint returns
/// `[]` / a 403 — the honest fallback, never fabricated data. The teacher's
/// JWT carries `client` (their school), so `@RequireScope('client')` school
/// reads resolve; class-scoping is client-side via [TData.classes] / the
/// assigned-classes contract.
class TeacherApp extends StatefulWidget {
  const TeacherApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Teacher';

  @override
  State<TeacherApp> createState() => _TeacherAppState();
}

class _TeacherAppState extends State<TeacherApp> {
  /// The prototype's SCREENS order (authoritative, sections A–J).
  static const List<String> _screens = [
    'home', 'classes', 'datahome', 'students', 'student', 'attendance',
    'attdetail', 'verify', 'proof', 'proofdetail', 'reprint', 'corrections',
    'reprintdetail', 'corrdetail', 'timetable', 'reports', 'support',
    'notifications', 'profile', 'more', 'products', 'product', 'social',
    'addstudent', 'smssend', 'qrscan', 'noticenew', 'myvcard',
  ];

  /// Bottom nav: Home · Classes · Data · Attendance · More (5 = M3 cap).
  static const List<M3Destination> _nav = [
    M3Destination('home', 'Home', Icons.home_outlined),
    M3Destination('classes', 'Classes', Icons.school_outlined),
    M3Destination('datahome', 'Data', Icons.storage_outlined),
    M3Destination('attendance', 'Attendance', Icons.event_available_outlined),
    M3Destination('__more', 'More', Icons.apps_outlined),
  ];

  /// Bottom-nav "More" sheet: the prototype's T_MORE (11) in exact order and
  /// label. `Add student` is NOT in T_MORE (the prototype exposes it via its
  /// Quick-actions sheet) — it moved to the home quick-row instead, so the
  /// action stays reachable.
  static const List<M3Destination> _moreSheet = [
    M3Destination('products', 'Product Gallery', Icons.storefront_outlined),
    M3Destination('social', 'Social & Recognition', Icons.share_outlined),
    M3Destination('verify', 'Verify Students', Icons.fact_check_outlined),
    M3Destination('proof', 'Proof Review', Icons.badge_outlined),
    M3Destination('reprint', 'Reprint Requests', Icons.print_disabled_outlined),
    M3Destination('corrections', 'Corrections', Icons.edit_outlined),
    M3Destination('timetable', 'Timetable', Icons.calendar_today_outlined),
    M3Destination('reports', 'Reports', Icons.bar_chart_outlined),
    M3Destination('support', 'Support', Icons.support_agent_outlined),
    M3Destination('notifications', 'Notifications', Icons.notifications_none_outlined),
    M3Destination('profile', 'Profile', Icons.person_outline),
    M3Destination('myvcard', 'My Digital V-Card', Icons.credit_card_outlined),
  ];

  String _route = 'home';
  String _studentId = 'st1';
  String _classFilter = '';
  String _requestId = '';
  String _proofId = '';
  int _productId = 1;
  final List<String> _stack = [];

  // Live contract-backed collections (best-effort; empty -> honest empty).
  List<dynamic> _liveClasses = const [];
  bool _liveFetched = false;

  int get _screenNumber => _screens.indexOf(_route) + 1;

  void _go(String id) {
    if (id == _route) return;
    setState(() {
      _stack.add(_route);
      _route = id;
    });
  }

  /// Navigate with an optional class scope (from a class tile).
  void _goClass(String id, {String? cls}) {
    if (cls != null && cls.isNotEmpty) _classFilter = cls;
    _go(id);
  }

  void _back() {
    setState(() {
      if (_stack.isNotEmpty) _route = _stack.removeLast();
    });
  }

  bool get _isHome {
    const homeTabs = {'home', 'classes', 'datahome', 'attendance'};
    return homeTabs.contains(_route) || !_screens.contains(_route);
  }

  Widget _body() => switch (_route) {
        'home' => _HomeHost(
            api: widget.api,
            onOpen: _go,
            onLive: _onLive),
        'classes' => TeacherClassesScreen(
            onOpen: _goClass,
            classes: _liveClasses,
            live: _liveFetched && _liveClasses.isNotEmpty,
            api: widget.api),
        'datahome' => TeacherDataHomeScreen(onOpen: _go, api: widget.api),
        // T4: the shared ID-card tracker, teacher-scoped. The prototype's
        // `T_screenStudents()` embeds the tracker iframe with
        // `?role=teacher&scope=<classes>` (teacher_app_hermes.html:3004);
        // `teacherEndpoint:true` reads GET /teacher/students (assigned classes
        // only, server-scoped) — the native port of that same embed.
        // classFilter is the resolved CLASS ID (the tracker filters rows by
        // `classId`); `className` is the display name.
        'students' => IdCardTrackerScreen(
            api: widget.api,
            teacherEndpoint: true,
            classFilter: _classFilterId,
            className: _classFilter.isEmpty ? null : _classFilter,
            onOpenStudent: (s) => _openStudent('${s['id']}')),
        'student' => TeacherStudentDetailScreen(
            studentId: _studentId, api: widget.api),
        'attendance' => TeacherAttendanceScreen(
            api: widget.api,
            initialClass: _classFilter.isEmpty ? null : _classFilter),
        'attdetail' => TeacherAttDetailScreen(api: widget.api),
        'verify' => TeacherVerifyScreen(
            onOpenStudent: _openStudent, api: widget.api),
        'proof' => TeacherProofListScreen(
            api: widget.api,
            onOpenDetail: (id) {
              _proofId = id;
              _go('proofdetail');
            },
            onOpenVerify: () => _go('verify')),
        'proofdetail' => TeacherProofDetailScreen(
            api: widget.api, proofId: _proofId),
        'reprint' => TeacherReprintScreen(
            onOpenDetail: (id) {
              _requestId = id;
              _go('reprintdetail');
            },
            api: widget.api),
        'corrections' => TeacherCorrectionsScreen(
            onOpenDetail: (id) {
              _requestId = id;
              _go('corrdetail');
            },
            api: widget.api),
        'reprintdetail' => TeacherReprintDetailScreen(
            requestId: _requestId, api: widget.api),
        'corrdetail' => TeacherCorrDetailScreen(
            requestId: _requestId, api: widget.api),
        'timetable' => TeacherTimetableScreen(api: widget.api),
        'reports' => TeacherReportsScreen(api: widget.api),
        'support' => TeacherSupportScreen(api: widget.api),
        'notifications' => TeacherNotificationsScreen(api: widget.api),
        'profile' => TeacherProfileScreen(api: widget.api),
        'myvcard' => MyDigitalVcardScreen(api: widget.api),
        'products' => TeacherProductsScreen(onOpenProduct: (id) {
            _productId = id;
            _go('product');
          }),
        'product' => TeacherProductScreen(productId: _productId),
        'social' => TeacherSocialScreen(api: widget.api),
        'addstudent' => TeacherAddStudentScreen(api: widget.api),
        'smssend' => TeacherSmsSendScreen(api: widget.api),
        'qrscan' => TeacherQrScanScreen(api: widget.api),
        'noticenew' => TeacherNoticeNewScreen(api: widget.api),
        _ => _HomeHost(
            api: widget.api,
            onOpen: _go,
            onLive: _onLive),
      };

  void _onLive(List<dynamic> students, List<dynamic> classes) {
    _liveClasses = classes;
    _liveFetched = true;
  }

  void _openStudent(String id) {
    _studentId = id;
    _go('student');
  }

  /// Resolves the current class filter (a class NAME, e.g. 'Class 10-A' — what
  /// the class tile chips pass via `cls`) to the CLASS ID the tracker filters
  /// rows by (`IdCardTrackerScreen` matches `m['classId']`, not a name —
  /// principal_extras.dart:693). A class row from `GET /school/classes` carries
  /// both `id` and `name`. Returns null when there is no filter or no matching
  /// class, so the tracker shows the full assigned roster rather than an
  /// accidentally-empty one.
  String? get _classFilterId {
    if (_classFilter.isEmpty) return null;
    for (final c in _liveClasses) {
      if (c is Map && '${c['name'] ?? ''}' == _classFilter) {
        final id = c['id'];
        if (id != null) return '$id';
      }
    }
    return null;
  }

  (String, String) _titleFor(String id) => switch (id) {
        'home' => ('Home', 'Green Valley Public School'),
        'classes' => ('Classes', 'Assigned classes'),
        'datahome' => ('Data', 'Data & documents'),
        'students' => ('Students', 'Assigned roster'),
        'student' => ('Student record', ''),
        'attendance' => ('Attendance', 'Mark P / A / L'),
        'attdetail' => ('Attendance record', ''),
        'verify' => ('Verify students', 'Data verification'),
        'proof' => ('Proof Review', 'Assigned classes'),
        'proofdetail' => ('Proof detail', 'Assigned classes'),
        'reprint' => ('Reprint requests', 'Class-scoped'),
        'corrections' => ('Corrections', 'Data corrections'),
        'reprintdetail' => ('Reprint request', ''),
        'corrdetail' => ('Correction request', ''),
        'timetable' => ('Timetable', 'My week'),
        'reports' => ('Reports', 'Class completeness'),
        'support' => ('Support', 'Help desk'),
        'notifications' => ('Notifications', ''),
        'profile' => ('My profile', ''),
        'products' => ('Products', 'EdumID catalogue'),
        'product' => ('Product', ''),
        'social' => ('Recognition', 'Growth posts'),
        'addstudent' => ('Add student', ''),
        'smssend' => ('Send SMS', ''),
        'qrscan' => ('Scan QR', ''),
        'noticenew' => ('New notice', ''),
        _ => ('Home', 'Green Valley Public School'),
      };

  @override
  Widget build(BuildContext context) {
    final t = _titleFor(_route);
    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: 'T$_screenNumber',
        title: t.$1,
        body: _body(),
        destinations: _nav,
        selectedId: _isHome ? _route : null,
        onDestinationSelected: _go,
        onMoreSelected: _go,
        moreDestinations: _moreSheet,
        moreTitle: 'More',
        unreadCount: TData.unreadCount(),
        onNotifications: () => _go('notifications'),
      ),
    );
  }
}

/// Home host: fetches the REAL /school/overview + /school/students +
/// /school/proofs + /school/classes and passes them to the presentational
/// [TeacherHomeScreen] / the shared live collections (contract-backed home
/// numbers with honest fallback to [TData] sample data).
class _HomeHost extends StatefulWidget {
  const _HomeHost({
    required this.api,
    required this.onOpen,
    required this.onLive,
  });
  final Api api;
  final ValueChanged<String> onOpen;
  final void Function(List<dynamic>, List<dynamic>) onLive;

  @override
  State<_HomeHost> createState() => _HomeHostState();
}

class _HomeHostState extends State<_HomeHost> {
  Map<String, dynamic>? _overview;
  List<dynamic> _proofs = const [];
  List<dynamic> _classes = const [];
  List<dynamic> _verify = const [];
  bool _proofsLoaded = false;
  bool _classesLoaded = false;
  bool _verifyLoaded = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    Map<String, dynamic>? ov;
    List<dynamic> st = const [];
    List<dynamic> pf = const [];
    List<dynamic> cl = const [];
    List<dynamic> vf = const [];
    var pfOk = false;
    var clOk = false;
    var vfOk = false;
    try {
      ov = await widget.api.schoolOverview();
    } catch (_) {
      ov = null;
    }
    try {
      st = await widget.api.teacherStudents();
    } catch (_) {
      // students: best-effort (the roster screen loads its own live list).
    }
    try {
      pf = await widget.api.teacherProofQueue();
      pfOk = true;
    } catch (_) {
      // proofs: no answer -> the tile shows '—', never a sample count.
    }
    try {
      cl = await widget.api.schoolClasses();
      clOk = true;
    } catch (_) {
      // classes: no answer -> '—'.
    }
    try {
      vf = await widget.api.teacherVerifyQueue();
      vfOk = true;
    } catch (_) {
      // verify: no answer -> '—'.
    }
    if (!mounted) return;
    widget.onLive(st, cl);
    setState(() {
      _overview = ov;
      _proofs = pf;
      _classes = cl;
      _verify = vf;
      _proofsLoaded = pfOk;
      _classesLoaded = clOk;
      _verifyLoaded = vfOk;
    });
  }

  /// Live counts only: NULL when the contract call did not answer, so the tile
  /// renders '—' instead of a sample number (no fabricated 3 / 4 pending).
  int? get _attPending => _classesLoaded ? _classes.length : null;
  int? get _verPending => _verifyLoaded ? _verify.length : null;
  int? get _proofPending => _proofsLoaded ? _proofs.length : null;

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: TeacherHomeScreen(
        onOpen: widget.onOpen,
        attPending: _attPending,
        verPending: _verPending,
        proofPending: _proofPending,
        live: _overview != null,
        overview: _overview,
      ),
    );
  }
}
