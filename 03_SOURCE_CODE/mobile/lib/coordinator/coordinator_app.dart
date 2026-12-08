import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'coordinator_data.dart';
import 'coordinator_screens.dart';

/// Material You School Coordinator app — a faithful port of the EdumID
/// `school_coordinator_app_prototype.html` (B–I, 39 routes) using the shared M3
/// toolkit. The role is `school_coordinator` (C89: operational coordination,
/// edit-scope only, no final sign-off).
///
/// Nav structure, screen ids/titles, quick actions and screen hierarchy are
/// reproduced EXACTLY from the prototype's `NAV` / `RAIL` / `MORE_ITEMS` /
/// `appbarFor()` meta map. The role is server-side in production (login JWT) —
/// this app NEVER decides its own role and ships no demo role switcher.
///
/// LIVE endpoints are threaded wherever the controller guard confirms
/// `school_coordinator` access (client-scoped `/school/*` reads, `/reprint`
/// read, `/client/shipments`, `/settings/client` via `settings.view`). Every
/// action whose endpoint does not exist OR whose permission is not confirmed
/// for `school_coordinator` renders the honest blocked-state dialog
/// ([showBlockedDialog]) — never a fake success, never a dead button (R-1/R-2).
class CoordinatorApp extends StatefulWidget {
  const CoordinatorApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'School Coordinator';

  @override
  State<CoordinatorApp> createState() => _CoordinatorAppState();
}

class _CoordinatorAppState extends State<CoordinatorApp> {
  /// The prototype's SCREENS order (authoritative) — drives the CO badge.
  static const List<String> _screens = [
    'principal', 'projects', 'studio', 'datahome', 'data', 'classes',
    'addclass', 'student', 'attendance', 'attalerts', 'attdetail', 'proofs',
    'orders', 'delivery', 'reprints', 'complaints', 'notices', 'settings',
    'formset', 'profile', 'teachers', 'staff', 'transport', 'reports',
    'products', 'product', 'pupdates', 'social', 'access', 'activity',
    'purchase', 'requests', 'newrequest', 'newstudent', 'newteacher',
    'newstaff', 'checkout', 'idcard',
  ];

  String _route = 'principal';
  Map<String, dynamic>? _student;
  final List<String> _stack = [];

  int get _screenNumber => _screens.indexOf(_route) + 1;

  /// Bottom nav derived exactly like the prototype's `NAV` (5 entries: the 4
  /// top tabs + a More entry that opens the grouped sheet).
  static const List<M3Destination> _nav = [
    M3Destination('principal', 'Home', Icons.home_outlined),
    M3Destination('datahome', 'Data', Icons.groups_outlined),
    M3Destination('attendance', 'Attendance', Icons.calendar_month_outlined),
    M3Destination('proofs', 'Correction requests', Icons.fact_check_outlined),
    M3Destination('__more', 'More', Icons.apps_outlined),
  ];

  /// The prototype's MORE_ITEMS grouped sheet (School · Operations ·
  /// Communication · EdumID Products). Routes without a coordinator screen are
  /// shown but honestly explain the missing scope on tap.
  static const List<M3Destination> _moreSheet = [
    M3Destination('profile', 'My Profile', Icons.badge_outlined),
    M3Destination('teachers', 'Teachers', Icons.supervisor_account_outlined),
    M3Destination('staff', 'School Staff', Icons.work_outline),
    M3Destination('transport', 'Transport', Icons.directions_bus_outlined),
    M3Destination('reports', 'School Reports', Icons.bar_chart_outlined),
    M3Destination('projects', 'Projects', Icons.assignment_outlined),
    M3Destination('orders', 'Order progress', Icons.print_outlined),
    M3Destination('delivery', 'Delivery', Icons.local_shipping_outlined),
    M3Destination('reprints', 'Reprints', Icons.print_disabled_outlined),
    M3Destination('complaints', 'Complaints', Icons.report_problem_outlined),
    M3Destination('notices', 'Notices', Icons.notifications_none_outlined),
    M3Destination('settings', 'Settings', Icons.settings_outlined),
    M3Destination('products', 'Product Gallery', Icons.storefront_outlined),
    M3Destination('social', 'Social & Recognition', Icons.share_outlined),
    M3Destination('access', 'User Access', Icons.admin_panel_settings_outlined),
    M3Destination('activity', 'App Activity', Icons.timeline_outlined),
  ];

  void _go(String id) {
    if (id == '__more') return;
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

  bool get _isNavTab =>
      const {'principal', 'datahome', 'attendance', 'proofs'}.contains(_route);

  /// Honest blocked-state: an action whose coordinator backend/rule is
  /// genuinely unresolved shows a clear reason (P-113 pattern) — never a fake
  /// success, never a dead button (R-1/R-2).
  void _blocked(String title, String reason) =>
      showBlockedDialog(context, title, reason);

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

  void _openStudent(Map<String, dynamic> s) {
    _student = s;
    _go('student');
  }

  Widget _body() => switch (_route) {
        'principal' => CoordHomeScreen(api: widget.api, onOpen: _go),
        'datahome' => CoordDataHomeScreen(api: widget.api, onOpen: _go),
        'data' => CoordStudentsScreen(api: widget.api, onOpenStudent: _openStudent),
        'student' => CoordStudentDetailScreen(
            student: _student ?? const <String, dynamic>{},
            onBack: _back,
            onBlocked: _blocked),
        'classes' => CoordClassesScreen(api: widget.api, onBlocked: _blocked),
        'attendance' => CoordAttendanceScreen(api: widget.api, onBlocked: _blocked),
        'proofs' => CoordProofsScreen(api: widget.api, onBlocked: _blocked),
        'orders' => CoordOrdersScreen(api: widget.api, onBlocked: _blocked),
        'delivery' => CoordDeliveryScreen(api: widget.api, onBlocked: _blocked),
        'reprints' => CoordReprintsScreen(api: widget.api, onBlocked: _blocked),
        'complaints' => CoordComplaintsScreen(api: widget.api, onBlocked: _blocked),
        'notices' => CoordNoticesScreen(api: widget.api, onBlocked: _blocked),
        'settings' => CoordSettingsScreen(api: widget.api, onBlocked: _blocked),
        'profile' => CoordProfileScreen(api: widget.api, onBlocked: _blocked),
        'teachers' => CoordTeachersScreen(api: widget.api, onBlocked: _blocked),
        'staff' => CoordStaffScreen(api: widget.api, onBlocked: _blocked),
        'studio' => CoordStudioScreen(onBlocked: _blocked),
        // Routes the prototype's MORE_ITEMS lists but the coordinator cannot
        // reach (no confirmed endpoint/permission) — honest blocked-state.
        'transport' => _MoreBlockedScreen(
            icon: Icons.directions_bus_outlined,
            title: 'Transport',
            sub: 'Drivers & routes (J)',
            reason: 'Transport routing is Principal/vendor-side. school_coordinator '
                'holds no transport scope confirmed in migration 0012.',
            onBlocked: _blocked),
        'reports' => _MoreBlockedScreen(
            icon: Icons.bar_chart_outlined,
            title: 'School Reports',
            sub: 'Reporting (K)',
            reason: 'School reports are Principal/Admin scope (K). school_'
                'coordinator holds no reporting permission confirmed in '
                'migration 0012.',
            onBlocked: _blocked),
        'products' => _MoreBlockedScreen(
            icon: Icons.storefront_outlined,
            title: 'Product Gallery',
            sub: 'Browse & order',
            reason: 'Product gallery requires a vendor/product permission that '
                'school_coordinator does not hold.',
            onBlocked: _blocked),
        'social' => _MoreBlockedScreen(
            icon: Icons.share_outlined,
            title: 'Social & Recognition',
            sub: 'Share achievements',
            reason: 'Social & Recognition is a Principal/Staff feature. '
                'school_coordinator holds no social permission.',
            onBlocked: _blocked),
        'access' => _MoreBlockedScreen(
            icon: Icons.admin_panel_settings_outlined,
            title: 'User Access',
            sub: 'Restrict & force sign-out',
            reason: 'User access control is Admin/Principal scope. '
                'school_coordinator holds no user-access permission.',
            onBlocked: _blocked),
        'activity' => _MoreBlockedScreen(
            icon: Icons.timeline_outlined,
            title: 'App Activity',
            sub: 'Login & action audit (C59)',
            reason: 'App activity audit is Admin scope (C59). '
                'school_coordinator holds no audit permission.',
            onBlocked: _blocked),
        // Fallback for any route we don't yet render: home.
        _ => CoordHomeScreen(api: widget.api, onOpen: _go),
      };

  /// Title/subtitle reproduced exactly from the prototype's `appbarFor()` map.
  (String, String) _titleFor(String id) {
    final school = CData.school;
    final role = CData.role;
    return switch (id) {
      'principal' => ('EdumID School Coordinator', '$school \u00b7 $role'),
      'projects' => ('Projects', 'Client projects'),
      'studio' => ('Design & Proof Studio', 'Design \u00b7 assign \u00b7 approve'),
      'datahome' => ('School Data', 'School-wide roster'),
      'data' => ('School Data', 'School-wide roster'),
      'classes' => ('Classes', 'ID-card workflow by class'),
      'student' => ('Student', 'Connected detail'),
      'attendance' => ('Attendance', 'School-wide monitor'),
      'attdetail' => ('Attendance Record', 'Monthly \u00b7 student-wise'),
      'proofs' => ('Correction requests', 'Coordination \u00b7 sign-off by Principal/VP'),
      'orders' => ('Order Progress', 'Coordination \u00b7 track only'),
      'delivery' => ('Delivery', 'Coordination \u00b7 no final sign-off'),
      'reprints' => ('Reprints', 'Coordination \u00b7 Principal limit'),
      'complaints' => ('Complaints', 'SLA aware'),
      'notices' => ('Notices', 'Announcements'),
      'settings' => ('Settings', 'Preferences'),
      'profile' => ('Profile', 'Personal + employment'),
      'teachers' => ('Teachers', 'Management (H)'),
      'staff' => ('School Staff', 'Management (I)'),
      'transport' => ('Transport', 'Drivers & routes (J)'),
      'reports' => ('School Reports', 'Reporting (K)'),
      'products' => ('Product Gallery', 'Published products'),
      'social' => ('Social & Recognition', 'Share achievements'),
      'access' => ('User Access', 'Restrict access & force sign-out'),
      'activity' => ('App Activity', 'Login & sensitive-action audit (C59)'),
      _ => ('EdumID School Coordinator', '$school \u00b7 $role'),
    };
  }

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
        screenNumber: _screenNumber <= 0 ? '' : 'CO$_screenNumber',
        title: t.$1,
        body: _body(),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        onMoreSelected: _go,
        moreDestinations: _moreSheet,
        moreTitle: 'More',
        unreadCount: CData.unreadNotices,
        onNotifications: () => _go('notices'),
      ),
    );
  }
}

/// A More-sheet route the coordinator cannot reach: shows the honest reason
/// and blocks the primary action (R-1/R-2).
class _MoreBlockedScreen extends StatelessWidget {
  const _MoreBlockedScreen({
    required this.icon,
    required this.title,
    required this.sub,
    required this.reason,
    required this.onBlocked,
  });
  final IconData icon;
  final String title;
  final String sub;
  final String reason;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: M3Vibrant.heroGradient(cs),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(children: [
            Icon(icon, size: 30, color: cs.onPrimaryContainer),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
              Text(sub, style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.85))),
            ])),
          ]),
        ),
        const SizedBox(height: 16),
        PrBanner(icon: Icons.lock_outline, child: Text(reason)),
        const SizedBox(height: 14),
        PrButton('Open $title', icon: Icons.lock_outline, onTap: () => onBlocked(title, reason)),
      ],
    );
  }
}
