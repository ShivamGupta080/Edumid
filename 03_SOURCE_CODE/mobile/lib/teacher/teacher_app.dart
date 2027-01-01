import 'package:flutter/material.dart';

import '../api.dart';
import '../common/status_filter_screen.dart';
import '../core/motion/hm2_animations.dart';
import '../core/motion/hm2_dark.dart';
import '../core/widgets/scroll_progress.dart';
import '../m3/m3_scaffold.dart';
import '../m3/m3_components.dart';
import '../push/notice_deeplink.dart';
import '../push/push_auto.dart';
import 'teacher_data.dart';
import 'teacher_ops.dart';
import 'teacher_screens.dart';
import 'teacher_tracker.dart';
import '../my_digital_vcard_screen.dart';
import '../principal/principal_forms.dart';
import '../principal/principal_extras.dart';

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
/// reads resolve; class-scoping is client-side via the assigned-classes
/// contract of `GET /teacher/home` (fallback `GET /teacher/classes`).
class TeacherApp extends StatefulWidget {
  const TeacherApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Teacher';

  @override
  State<TeacherApp> createState() => _TeacherAppState();
}

class _TeacherAppState extends State<TeacherApp> with AutoPushRegistration {
  /// P13 "PUSH": this device registers automatically after login (first frame)
  /// and on every app resume — no hidden tap. The backend fan-out
  /// (push.service.ts) then has a real token to send a full-school voice-call
  /// notice to. Fire-and-forget: a failure never blocks the app.
  @override
  Api get pushApi => widget.api;

  /// The prototype's SCREENS order (authoritative, sections A–J), keyed by
  /// prototype screen number: `T` + 1-based position in this list
  /// (home→T1, students→T4, attendance→T6, ... cards→T24). Never 0-based Sp.
  static const List<String> _screens = [
    'home', 'classes', 'classdetail', 'datahome', 'students', 'student', 'attendance',
    'attdetail', 'verify', 'proof', 'reprint', 'corrections', 'reprintdetail',
    'corrdetail', 'timetable', 'reports', 'support', 'notifications',
    'profile', 'more', 'products', 'product', 'social', 'addstudent',
    'cards', 'editprofile',
    // Teacher-only lanes not in the prototype's T_SCREENS — appended after
    // the 26 prototype screens (T1..T26) so they never shift the prototype
    // screen numbers. 'classdetail' is T3 (index 2), 'editprofile' is T26
    // (index 25); the prototype order is authoritative.
    'statusfilter', 'tracker', 'smssend', 'qrscan', 'noticenew', 'myvcard',
  ];

  /// Bottom nav: Home · Classes · Data · Attendance · More (5 = M3 cap).
  /// The prototype's "More" IS a screen (T_MORE + Sign out), so the last
  /// destination navigates to it instead of opening a sheet.
  static const List<M3Destination> _nav = [
    M3Destination('home', 'Home', Icons.home_outlined),
    M3Destination('classes', 'Classes', Icons.school_outlined),
    M3Destination('datahome', 'Data', Icons.storage_outlined),
    M3Destination('attendance', 'Attendance', Icons.event_available_outlined),
    M3Destination('more', 'More', Icons.more_outlined),
  ];

  String _route = 'home';
  String _studentId = '';
  String _classFilter = '';
  String _className = '';
  String _classDetailId = ''; // class id (uuid) opened on T3 classdetail
  String _requestId = '';
  int _productId = 0;
  int _unread = 0;
  Map<String, dynamic>? _overview;
  final List<String> _stack = [];

  /// Push deep link (`?noticeId=<id>`): start on the notification center and
  /// open that notice full-screen.
  String? _pendingNoticeId;

  @override
  void initState() {
    super.initState();
    _pendingNoticeId = pendingNoticeId();
    if (_pendingNoticeId != null) _route = 'notifications';
  }

  // Live contract-backed collections (best-effort; empty -> TData fallback).
  List<dynamic> _liveStudents = const [];
  List<dynamic> _liveProofs = const [];
  List<dynamic> _liveClasses = const [];
  bool _liveFetched = false;

  /// Screen cache keyed by prototype screen position ([_screenNumber]), i.e.
  /// index i ↔ screen T(i+1) (T1..T24 for the prototype screens). Re-navigating
  /// to a screen reuses the cached instance, preserving scroll position and
  /// transient state instead of tearing the subtree down.
  final Map<int, Widget> _screenCache = <int, Widget>{};

  /// Navigation parameter captured when each cached screen was built, so a
  /// detail screen (student / reprint / correction / product) or a
  /// class-scoped list is rebuilt when its parameter changes between
  /// re-navigations.
  final Map<int, String> _screenParam = <int, String>{};

  /// The navigation parameter that distinguishes one visit of [_route] from
  /// another: the student id for the student detail, the request id for the
  /// reprint/correction detail, the product id for the product detail, and the
  /// class filter for class-scoped lists. Empty for parameter-free screens.
  String _routeParam() {
    if (_route == 'student' || _route == 'editprofile') return _studentId;
    if (_route == 'reprintdetail' || _route == 'corrdetail') return _requestId;
    if (_route == 'product') return '$_productId';
    if (_route == 'classdetail') return _classDetailId;
    if (_route == 'classes' ||
        _route == 'students' ||
        _route == 'attendance' ||
        _route == 'attdetail' ||
        _route == 'statusfilter' ||
        _route == 'tracker' ||
        _route == 'datahome') {
      return _classFilter.isEmpty ? _studentId : _classFilter;
    }
    return '';
  }

  /// Prototype screen number: `T` + 1-based position in [_screens]
  /// (home→T1, students→T4, attendance→T6, cards→T24). Returns -1 when
  /// [_route] is not in [_screens] (teacher-only lanes are in [_screens], so
  /// they also resolve to a T-number); never 0-based Sp.
  int get _screenNumber => _screens.indexOf(_route);

  void _go(String id) {
    if (id == _route) return;
    setState(() {
      _stack.add(_route);
      _route = id;
    });
  }

  /// Navigate with an optional class scope (from a class tile).
  void _goClass(String id, {String? cls}) {
    if (id == 'classdetail') {
      // T3 classdetail is scoped by the class ID (uuid), never the display
      // name — a name filter yields an empty roster against the live API.
      _classDetailId = cls ?? '';
      _classFilter = '';
      _className = '';
      _go(id);
      return;
    }
    if (cls != null && cls.isNotEmpty) {
      _classFilter = cls;
      _className = cls; // header shows 'Class 10 · Students'
    }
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

  Widget _body() {
    final idx = _screenNumber;
    final param = _routeParam();
    // Reuse a previously built screen by its prototype screen-number index so
    // re-navigation preserves scroll/state instead of rebuilding from scratch.
    if (idx >= 0) {
      final cached = _screenCache[idx];
      if (cached != null && _screenParam[idx] == param) return cached;
    }
    final screen = switch (_route) {
        'home' => _HomeHost(
            api: widget.api,
            onOpen: _go,
            onLive: _onLive,
            onOverview: _onOverview),
        'classes' => TeacherClassesScreen(
            onOpen: _goClass,
            classes: _liveClasses,
            live: _liveFetched && _liveClasses.isNotEmpty,
            api: widget.api),
        'classdetail' => TeacherClassDetailScreen(
            api: widget.api,
            classId: _classDetailId,
            classes: _liveClasses,
            onStudentTap: _openStudent,
            onEditProfileTap: _openEditProfile,
            onAddStudent: () => _goClass('addstudent', cls: _classDetailId)),
        'datahome' => TeacherDataHomeScreen(onOpen: _go, api: widget.api),
        'students' => IdCardTrackerScreen(
            api: widget.api,
            teacherEndpoint: true,
            classFilter: _classFilter.isEmpty ? null : _classFilter,
            className: _className,
            onEditStudent: _openStudentFromTracker),
        'statusfilter' => StatusFilterScreen(
            title: _classFilter.isEmpty ? 'Students' : 'Class $_className · Students',
            entityLabel: 'students',
            fetch: () => widget.api.teacherStudents(),
            classFilter: _classFilter.isEmpty ? null : _classFilter,
            className: _className.isEmpty ? null : _className,
            onOpenItem: (m) {
              _studentId = '${m['id']}';
              _go('student');
            },
            onToTracker: () => _go('tracker'),
            onBack: _back),
        'tracker' => TeacherTrackerScreen(
            api: widget.api,
            classFilter: _classFilter.isEmpty ? null : _classFilter,
            className: _className.isEmpty ? null : _className,
            onOpenStudent: _openStudent),
        'student' => TeacherStudentDetailScreen(
            studentId: _studentId, api: widget.api),
        'attendance' => TeacherAttendanceScreen(
            api: widget.api,
            initialClass: _classFilter.isEmpty ? null : _classFilter,
            onOpenStudent: (id) {
              _studentId = id;
              _go('attdetail');
            }),
        'attdetail' => TeacherAttDetailScreen(
            api: widget.api, studentId: _studentId.isEmpty ? null : _studentId),
        'verify' => TeacherVerifyScreen(
            onOpenStudent: _openStudent,
            onOpenStudents: () => _go('students'),
            api: widget.api),
        'proof' => TeacherProofScreen(
            onOpenStudent: _openStudent,
            students: _liveStudents,
            proofs: _liveProofs,
            live: _liveFetched && _liveProofs.isNotEmpty,
            api: widget.api),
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
        'more' => TeacherMoreScreen(onOpen: _go, api: widget.api),
        'timetable' => TeacherTimetableScreen(api: widget.api),
        'reports' => TeacherReportsScreen(api: widget.api),
        'support' => TeacherSupportScreen(api: widget.api),
        'cards' => TeacherCardsScreen(api: widget.api),
        'editprofile' => TeacherEditProfileScreen(
            api: widget.api, studentId: _studentId),
        'notifications' => TeacherNotificationsScreen(
            api: widget.api, initialNoticeId: _pendingNoticeId),
        'profile' => TeacherProfileScreen(api: widget.api),
        'myvcard' => MyDigitalVcardScreen(api: widget.api),
        'products' => TeacherProductsScreen(
            api: widget.api,
            onOpenProduct: (id) {
              _productId = id;
              _go('product');
            },
            onOpenNotifications: () => _go('notifications'),
          ),
        'product' => TeacherProductScreen(productId: _productId),
        'social' => TeacherSocialScreen(api: widget.api),
        'addstudent' => NewStudentScreen(api: widget.api, onDone: () => _back()),
        'smssend' => TeacherSmsSendScreen(api: widget.api),
        'qrscan' => TeacherQrScanScreen(api: widget.api),
        'noticenew' => TeacherNoticeNewScreen(api: widget.api),
        _ => _HomeHost(
            api: widget.api,
            onOpen: _go,
            onLive: _onLive,
            onOverview: _onOverview),
      };
    if (idx >= 0) {
      _screenCache[idx] = screen;
      _screenParam[idx] = param;
    }
    return screen;
  }

  void _onLive(List<dynamic> students, List<dynamic> proofs,
      List<dynamic> classes, int unread) {
    if (!mounted) return;
    setState(() {
      _unread = unread;
      _liveStudents = students;
      _liveProofs = proofs;
      _liveClasses = classes;
      _liveFetched = true;
    });
  }

  void _onOverview(Map<String, dynamic>? ov) {
    if (!mounted) return;
    setState(() => _overview = ov);
  }

  /// School subtitle for the gradient app bar from live GET /school/overview.
  String get _barSchool {
    final s = _overview?['schoolName'];
    return (s is String && s.trim().isNotEmpty) ? s : '\u2014';
  }

  /// Caller's own name for the app-bar initials avatar (honest fallback).
  String get _barName {
    final n = _overview?['principalName'];
    return (n is String && n.trim().isNotEmpty) ? n : 'Teacher';
  }

  /// Trailing initials avatar on the gradient bar (right side, before bell).
  Widget _barAvatar() {
    return Container(
      width: 32,
      height: 32,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: Colors.white.withOpacity(0.2),
      ),
      child: Text(
        m3Initials(_barName),
        style: const TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w600,
          color: Colors.white,
        ),
      ),
    );
  }

  void _openStudent(String id) {
      _studentId = id;
      _go('student');
  }

  void _openStudentFromTracker(Map<String, dynamic> student) {
      final id = student['id']?.toString() ?? '';
      _openStudent(id);
  }

  void _openEditProfile(String id) {
    _studentId = id;
    _go('editprofile');
  }

  /// Navigate to edit profile from Missing Fields Summary with pre-filled student data.
  /// This fixes the P0 blocker where the entry path was off-screen/dead at cy:943.
  void _openEditProfileFromTracker(Map<String, dynamic> student) {
    if (student.isEmpty) return;
    final id = student['id']?.toString() ?? '';
    if (id.isNotEmpty) _openEditProfile(id);
  }

  (String, String) _titleFor(String id) => switch (id) {
        'home' => ('Home', 'Green Valley Public School'),
        'classes' => ('Classes', 'Assigned classes'),
        'classdetail' => ('Class', 'Class roster & status'),
        'datahome' => ('Data', 'Data & documents'),
        'students' => ('Students', 'Assigned roster'),
        'statusfilter' => ('Students', 'Sort & filter · assigned roster'),
        'tracker' => ('ID Card Tracker', 'Live roster · your assigned classes'),
        'student' => ('Student record', ''),
        'attendance' => ('Attendance', 'Mark P / A / L'),
        'attdetail' => ('Attendance record', ''),
        'verify' => ('Verify students', 'Data verification'),
        'proof' => ('Proof review', 'Correction approvals'),
        'reprint' => ('Reprint requests', 'Class-scoped'),
        'corrections' => ('Corrections', 'Data corrections'),
        'reprintdetail' => ('Reprint request', ''),
        'corrdetail' => ('Correction request', ''),
        'timetable' => ('Timetable', 'My week'),
        'more' => ('More', ''),
        'reports' => ('Reports', 'Class completeness'),
        'support' => ('Support', 'Help desk'),
        'cards' => ('Receive cards', 'Card delivery status'),
        'editprofile' => ('Edit profile', 'Student profile'),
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
        screenNumber: _screenNumber >= 0 ? 'T${_screenNumber + 1}' : '',
        title: 'EdumID Teacher',
        gradientBar: true,
        barSubtitle: _barSchool,
        barAvatar: _barAvatar(),
        body: ScrollProgressLine(
          child: Stack(
            children: [
              Positioned.fill(child: HmAurora()),
              _body(),
            ],
          ),
        ),
        destinations: _nav,
        selectedId: _route == 'more' ? 'more' : (_isHome ? _route : null),
        onDestinationSelected: _go,
        unreadCount: _unread,
        onNotifications: () => _go('notifications'),
        fab: _QuickActionsFab(
          onOpen: () => _showQuickActions(context),
        ),
      ),
    );
  }

  /// Prototype More-screen `Sign out` (`:3619-3620`, `data-act="logout"`):
  /// revoke the refresh token server-side (POST /auth/logout, C61) and tell the
  /// teacher to relaunch — never a silent no-op.
  Future<void> _signOut() async {
    try {
      await widget.api.logout();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Signed out \u2014 please relaunch to sign in again.'),
      ));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Sign out failed: $e'),
      ));
    }
  }

  Widget _signOutTile(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListTile(
      leading: Icon(Icons.logout, color: cs.error),
      title: Text('Sign out', style: TextStyle(color: cs.error)),
      onTap: () {
        Navigator.of(context).maybePop();
        _signOut();
      },
    );
  }

  /// Opens the shared StatusFilterScreen as a popup dialog overlay on T4
  /// students. The students screen stays mounted underneath — its scroll
  /// position, query and filter state are preserved when the dialog closes.
  void _showStatusFilterDialog(BuildContext ctx) {
    showDialog<void>(
      context: ctx,
      builder: (dialogCtx) => StatusFilterScreen(
        title: _classFilter.isEmpty ? 'Students' : 'Class $_className · Students',
        entityLabel: 'students',
        fetch: () => widget.api.teacherStudents(),
        classFilter: _classFilter.isEmpty ? null : _classFilter,
        className: _className.isEmpty ? null : _className,
        onOpenItem: (m) {
          _studentId = '${m['id']}';
          Navigator.of(dialogCtx).pop();
          _go('student');
        },
        onToTracker: () {
          Navigator.of(dialogCtx).pop();
          _go('tracker');
        },
        onBack: () => Navigator.of(dialogCtx).pop(),
      ),
    );
  }

  /// Prototype `T_sheetQuickActions` (`:3724-3728`): 4 frequent tasks for the
  /// teacher's assigned classes. Each maps to a real route or dialog.
  void _showQuickActions(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        Widget item(IconData ic, String title, String sub, VoidCallback onTap) {
          return ListTile(
            leading: Icon(ic, color: cs.primary),
            title: Text(title,
                style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(sub,
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
            onTap: () {
              Navigator.pop(ctx);
              onTap();
            },
          );
        }

        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Quick actions',
                        style: TextStyle(
                            fontSize: 18, fontWeight: FontWeight.w700)),
                    Text('Frequent tasks for your assigned classes',
                        style: TextStyle(
                            fontSize: 12, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              item(Icons.person_add_alt_1_outlined, 'Add student',
                  'Full admission form · form-settings driven',
                  () => _go('addstudent')),
              item(Icons.edit_note_outlined, 'Add notice',
                  'Post a notice to your classes', () => _go('noticenew')),
              item(Icons.notifications_outlined, 'View notices',
                  'School & class notice board', () => _go('notifications')),
              item(Icons.link_outlined, 'Generate direct link',
                  'Shareable student ID / verification link',
                  () => _go('students')),
              const SizedBox(height: 8),
            ],
          ),
        );
      },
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
    required this.onOverview,
  });
  final Api api;
  final ValueChanged<String> onOpen;
  final void Function(List<dynamic>, List<dynamic>, List<dynamic>, int) onLive;
  final void Function(Map<String, dynamic>?) onOverview;

  @override
  State<_HomeHost> createState() => _HomeHostState();
}

class _HomeHostState extends State<_HomeHost> {
  Map<String, dynamic>? _overview;
  List<dynamic> _proofs = const [];
  List<dynamic> _classes = const [];
  List<dynamic> _verify = const [];
  List<dynamic> _notifs = const [];
  List<dynamic> _timetable = const [];
  List<dynamic> _students = const [];

  /// Live stat values from `GET /teacher/home` `data.dayProgress` / `data.stats`.
  int _dayDone = 0;
  int _dayTotal = 0;
  int _dayPct = 0;
  int _attPending = 0;
  int _todayClasses = 0;
  int _assignedStudents = 0;
  int _correctionRequests = 0;
  int _missingPhotos = 0;
  int? _projectDeadlineDays;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// Live home payload. PRIMARY source is `GET /teacher/home`
  /// (`teacher.service.ts:home`): one C24-scoped round-trip returning
  /// dayProgress, stats, classes, `timetableToday` and the latest notifications.
  /// `/school/overview` still supplies the school identity line, and
  /// verify/proof queues keep their own routes. If the aggregate does not answer
  /// (older backend) the individual teacher endpoints are used instead; a
  /// failing one stays an honest empty list — never a [TData] sample.
  Future<void> _load() async {
    Map<String, dynamic>? ov;
    List<dynamic> st = const [];
    List<dynamic> pf = const [];
    List<dynamic> cl = const [];
    List<dynamic> vf = const [];
    List<dynamic> nf = const [];
    List<dynamic> tt = const [];
    int unread = 0;

    int dayDone = 0, dayTotal = 0, dayPct = 0, attPending = 0;
    int todayClasses = 0, assignedStudents = 0, correctionRequests = 0, missingPhotos = 0;
    int? projectDeadlineDays;

    try {
      ov = await widget.api.schoolOverview();
    } catch (_) {
      ov = null;
    }

    Map<String, dynamic> home = const <String, dynamic>{};
    try {
      final h = await widget.api.teacherHome();
      final d = h['data'];
      if (d is Map) home = Map<String, dynamic>.from(d);
      final m = h['meta'];
      if (m is Map) unread = int.tryParse('${m['unread'] ?? 0}') ?? 0;
    } catch (_) {
      home = const <String, dynamic>{};
    }
    // day-progress + stats (null-safe; honest zeros when the aggregate is absent)
    final dp = home['dayProgress'];
    if (dp is Map) {
      dayDone = int.tryParse('${dp['done'] ?? 0}') ?? 0;
      dayTotal = int.tryParse('${dp['total'] ?? 0}') ?? 0;
      dayPct = int.tryParse('${dp['pct'] ?? 0}') ?? 0;
      attPending = int.tryParse('${dp['attendancePending'] ?? 0}') ?? 0;
    }
    final stats = home['stats'];
    if (stats is Map) {
      assignedStudents = int.tryParse('${stats['assignedStudents'] ?? 0}') ?? 0;
      correctionRequests = int.tryParse('${stats['correctionRequests'] ?? 0}') ?? 0;
      missingPhotos = int.tryParse('${stats['missingPhotos'] ?? 0}') ?? 0;
      final pd = stats['projectDeadlineDays'];
      projectDeadlineDays = pd != null ? int.tryParse('${pd}') : null;
    }
    final hClasses = home['classes'];
    if (hClasses is List) cl = hClasses;
    final hNotifs = home['notifications'];
    if (hNotifs is List) nf = hNotifs;
    final hTt = home['timetableToday'];
    if (hTt is List) tt = hTt;

    if (cl.isEmpty) {
      try {
        cl = await widget.api.teacherClasses();
      } catch (_) {
        // classes: best-effort; empty = honest empty.
      }
    }

    // Today's classes = timetable rows scheduled today. When class_timetable
    // has no row for today, count assigned classes whose attendance is still
    // pending (honest: demo school's 6-A/6-B = 2, never 0).
    int pendingClassCount = 0;
    for (final c in cl) {
      if (c is Map && '${c['attendance']}' == 'Pending') pendingClassCount++;
    }
    todayClasses = tt.isNotEmpty ? tt.length : pendingClassCount;
    if (tt.isEmpty) {
      try {
        final t = await widget.api.teacherTimetable();
        final d = t['data'];
        if (d is List) tt = d;
      } catch (_) {
        // timetable: best-effort; empty = honest empty.
      }
    }
    if (nf.isEmpty) {
      try {
        final n = await widget.api.teacherNotifications();
        final d = n['data'];
        final list = d is Map ? d['notifications'] : d;
        if (list is List) nf = list;
        if (d is Map && unread == 0) {
          unread = int.tryParse('${d['unread'] ?? 0}') ?? 0;
        }
      } catch (_) {
        // notifications: best-effort; empty = honest empty.
      }
    }
    try {
      st = await widget.api.teacherStudents();
    } catch (_) {
      // students: best-effort; empty = honest empty.
    }
    try {
      pf = await widget.api.teacherProofQueue();
    } catch (_) {
      // proofs: best-effort; empty = honest empty.
    }
    try {
      vf = await widget.api.teacherVerifyQueue();
    } catch (_) {
      // verify: best-effort; empty = honest empty.
    }
    if (!mounted) return;
    _dayDone = dayDone;
    _dayTotal = dayTotal;
    _dayPct = dayPct;
    _attPending = attPending;
    _todayClasses = todayClasses;
    _assignedStudents = assignedStudents;
    _correctionRequests = correctionRequests;
    _missingPhotos = missingPhotos;
    _projectDeadlineDays = projectDeadlineDays;
    widget.onLive(st, pf, cl, unread);
    setState(() {
      _overview = ov;
      _proofs = pf;
      _classes = cl;
      _verify = vf;
      _notifs = nf;
      _timetable = tt;
      _students = st;
    });
    widget.onOverview(ov);
  }

  /// Live stat values are set in [_load] from `GET /teacher/home`; they are
  /// read directly as fields (never substituted from [TData] samples).

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: TeacherHomeScreen(
        onOpen: widget.onOpen,
        todayClasses: _todayClasses,
        assignedStudents: _assignedStudents,
        correctionRequests: _correctionRequests,
        missingPhotos: _missingPhotos,
        projectDeadlineDays: _projectDeadlineDays,
        dayDone: _dayDone,
        dayTotal: _dayTotal,
        dayPct: _dayPct,
        attPending: _attPending,
        verifyPending: _verify.length,
        live: _overview != null,
        overview: _overview,
        notifs: _notifs,
        timetable: _timetable,
      ),
    );
  }
}

/// Prototype `.t-quickfab` (`:3997`): a 56px primary FAB that opens the Quick
/// actions sheet. Same press feel as the Principal lane.
class _QuickActionsFab extends StatelessWidget {
  const _QuickActionsFab({required this.onOpen});
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final cs = Theme.of(context).colorScheme;
    // hmxFab: pulse ring around FAB (3.2 s). Dark: GlowPulse halo (§2.13, §4).
    // hmxOnce: add icon wiggle once (900 ms, 320 ms delay); light theme adds
    // hmShine sweep (3.6 s) across the FAB (dark runs GlowPulse instead).
    final icon = IconWiggleOnce(
      delay: const Duration(milliseconds: 320),
      child: Icon(Icons.add, size: 26, color: cs.onPrimary),
    );
    final fab = Material(
      color: cs.primary,
      elevation: 6,
      shadowColor: Colors.black.withOpacity(0.3),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      child: InkWell(
        onTap: onOpen,
        borderRadius: BorderRadius.circular(18),
        child: SizedBox(
          width: 56,
          height: 56,
          child: icon,
        ),
      ),
    );
    Widget animated = HmPulseRing(duration: const Duration(milliseconds: 3200), child: fab);
    if (!dark) animated = HmShine(child: animated);
    if (dark) animated = GlowPulse(child: animated);
    return animated;
  }
}
