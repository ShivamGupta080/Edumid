import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import '../principal/principal_vorder.dart';
import 'owner_data.dart';
import 'owner_screens.dart';

/// Material You School Owner app — a faithful port of the EdumID
/// `owner_app_prototype.html` (OWNER_ namespace, top-auth Owner) using the
/// shared M3 toolkit. The role is `super_admin` (top-level Owner / Proprietor).
///
/// Nav structure, screen ids/titles, quick actions and screen hierarchy are
/// reproduced EXACTLY from the prototype's `SCREENS` / `NAV` / `MORE_ITEMS` /
/// `MORE_GROUPS` / `appbarFor()` / `OWNER_QA_ACTIONS` meta map (OW prefix, 40
/// routes). The role is server-side in production (login JWT) — this app NEVER
/// decides its own role and ships no demo role switcher.
///
/// LIVE endpoints are threaded wherever the controller guard confirms
/// `super_admin` access: PermissionsGuard returns true for `super_admin` and
/// ScopeGuard treats it as the platform principal, so it reaches `/school/*`,
/// `/client/*` (orders/quotes/shipments/invoices), `/reprint`, `/attendance/*`,
/// `/transport/*`, `/public/catalog`, `/forms`, `/settings/platform` and the
/// platform-scope `/audit` (activity). Every action whose endpoint does not
/// exist OR whose service hard-requires a campus the platform token does not
/// carry renders the honest blocked-state dialog ([showBlockedDialog]) — never
/// a fake success, never a dead button (R-1/R-2).
class OwnerApp extends StatefulWidget {
  const OwnerApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'School Owner';

  @override
  State<OwnerApp> createState() => _OwnerAppState();
}

class _OwnerAppState extends State<OwnerApp> {
  /// The prototype's SCREENS order (authoritative) — drives the OW badge.
  static const List<String> _screens = [
    'principal', 'projects', 'studio', 'datahome', 'data', 'classes',
    'addclass', 'student', 'attendance', 'attalerts', 'attdetail', 'proofs',
    'orders', 'delivery', 'reprints', 'complaints', 'notices', 'settings',
    'formset', 'profile', 'teachers', 'staff', 'transport', 'reports',
    'products', 'product', 'pupdates', 'social', 'access', 'activity',
    'purchase', 'invoices', 'invoice', 'requests', 'newrequest', 'newstudent',
    'newteacher', 'newstaff', 'checkout', 'quotes', 'quote',
  ];

  String _route = 'principal';
  Map<String, dynamic> _student = const <String, dynamic>{};
  Map<String, dynamic> _invoice = const <String, dynamic>{};
  Map<String, dynamic> _quote = const <String, dynamic>{};
  Map<String, dynamic> _product = const <String, dynamic>{};
  final List<String> _stack = [];

  // School-selection state (Owner = platform super_admin with multiple schools).
  String? _schoolId;
  String? _schoolName;
  List<dynamic> _schools = <dynamic>[];
  bool _loadingSchools = true;
  String? _schoolsError;

  @override
  void initState() {
    super.initState();
    _loadSchools();
  }

  Future<void> _loadSchools() async {
    setState(() { _loadingSchools = true; _schoolsError = null; });
    try {
      final s = await widget.api.ownerSchools();
      if (!mounted) return;
      setState(() { _schools = s; _loadingSchools = false; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _schoolsError = '$e'; _loadingSchools = false; });
    }
  }

  void _selectSchool(Map<String, dynamic> s) {
    final id = s['id'] as String?;
    if (id == null) return;
    widget.api.tenantClientId = id;
    setState(() {
      _schoolId = id;
      _schoolName = (s['name'] as String?) ?? 'School';
      _route = 'principal';
      _stack.clear();
    });
  }

  void _switchSchool() {
    widget.api.tenantClientId = null;
    setState(() {
      _schoolId = null;
      _schoolName = null;
      _route = 'principal';
      _stack.clear();
    });
  }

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
  /// Access & Orders · Communication · EdumID Products).
  static const List<M3Destination> _moreSheet = [
    M3Destination('profile', 'My Profile', Icons.assignment_ind_outlined),
    M3Destination('teachers', 'Teachers', Icons.supervisor_account_outlined),
    M3Destination('staff', 'School Staff', Icons.work_outline),
    M3Destination('transport', 'Transport', Icons.directions_bus_outlined),
    M3Destination('reports', 'School Reports', Icons.bar_chart_outlined),
    M3Destination('projects', 'Projects', Icons.assignment_outlined),
    M3Destination('orders', 'Order progress', Icons.print_outlined),
    M3Destination('delivery', 'Delivery', Icons.local_shipping_outlined),
    M3Destination('reprints', 'Reprints', Icons.refresh_outlined),
    M3Destination('complaints', 'Complaints', Icons.report_problem_outlined),
    M3Destination('notices', 'Notices', Icons.notifications_none_outlined),
    M3Destination('settings', 'Settings', Icons.settings_outlined),
    M3Destination('products', 'Product Gallery', Icons.storefront_outlined),
    M3Destination('pupdates', 'Product Updates', Icons.lightbulb_outlined),
    M3Destination('social', 'Social & Recognition', Icons.share_outlined),
    M3Destination('access', 'User Access', Icons.admin_panel_settings_outlined),
    M3Destination('activity', 'App Activity', Icons.timeline_outlined),
    M3Destination('purchase', 'Purchase Orders', Icons.receipt_long_outlined),
    M3Destination('requests', 'Order Requests', Icons.request_quote_outlined),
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

  /// Honest blocked-state: an action whose backend/rule is genuinely
  /// unresolved shows a clear reason (P-113 pattern) — never a fake success,
  /// never a dead button (R-1/R-2).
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

  void _openInvoice(Map<String, dynamic> i) {
    _invoice = i;
    _go('invoice');
  }

  void _openQuote(Map<String, dynamic> q) {
    _quote = q;
    _go('quote');
  }

  void _openProduct(Map<String, dynamic> p) {
    _product = p;
    _go('product');
  }

  /// The prototype's OWNER_QA_ACTIONS quick-actions sheet (FAB).
  void _openQuickActions() {
    final qa = [
      ('class', 'Add Class', 'New class / section', 'addclass'),
      ('teacher', 'Add Teacher', 'Onboard faculty', 'newteacher'),
      ('student', 'Add Student', 'Enrol new admission', 'newstudent'),
      ('staff', 'Add Staff', 'Non-teaching staff', 'newstaff'),
      ('notice', 'Add Notice', 'Post to classes', 'notices'),
      ('form', 'Form Settings', 'Custom ID-card fields', 'formset'),
      ('att', 'Attendance Alerts', 'SMS, call, summary', 'attalerts'),
    ];
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: Align(alignment: Alignment.centerLeft, child: Text('Quick actions')),
            ),
            ...qa.map((a) => ListTile(
                  leading: const Icon(Icons.bolt_outlined),
                  title: Text(a.$2),
                  subtitle: Text(a.$3),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {
                    Navigator.pop(ctx);
                    _go(a.$4);
                  },
                )),
          ],
        ),
      ),
    );
  }

  Widget _body() => switch (_route) {
        'principal' => OwnerHomeScreen(api: widget.api, onOpen: _go),
        'datahome' => OwnerHomeDataGate(api: widget.api, onOpenStudent: _openStudent),
        'data' => OwnerStudentsScreen(api: widget.api, onOpenStudent: _openStudent),
        'student' => OwnerStudentDetailScreen(
            student: _student, onBack: _back, onBlocked: _blocked),
        'classes' => OwnerClassesScreen(
            api: widget.api, onBlocked: _blocked, onAddClass: () => _go('addclass')),
        'addclass' => OwnerAddClassScreen(
            api: widget.api, onDone: _back, onBlocked: _blocked),
        'attendance' => OwnerAttendanceScreen(api: widget.api, onOpen: _go),
        'attdetail' => OwnerAttDetailScreen(onBlocked: _blocked),
        'proofs' => OwnerProofsScreen(api: widget.api, onBlocked: _blocked),
        'orders' => OwnerOrdersScreen(api: widget.api),
        'delivery' => OwnerDeliveryScreen(api: widget.api, onBlocked: _blocked),
        'reprints' => OwnerReprintsScreen(api: widget.api, onBlocked: _blocked),
        'complaints' => OwnerComplaintsScreen(api: widget.api, onBlocked: _blocked),
        'notices' => OwnerNoticesScreen(api: widget.api, onBlocked: _blocked),
        'settings' => OwnerSettingsScreen(api: widget.api, onBlocked: _blocked),
        'formset' => OwnerFormsetScreen(
            api: widget.api, onBack: _back, onBlocked: _blocked),
        'profile' => OwnerProfileScreen(api: widget.api),
        'teachers' => OwnerTeachersScreen(
            api: widget.api, onAdd: () => _go('newteacher')),
        'staff' => OwnerStaffScreen(api: widget.api, onAdd: () => _go('newstaff')),
        'transport' => OwnerTransportScreen(api: widget.api),
        'reports' => OwnerReportsScreen(api: widget.api),
        'products' => OwnerProductsScreen(api: widget.api, onOpenProduct: _openProduct),
        'product' => OwnerProductScreen(
            product: _product, onBack: _back, onBlocked: _blocked),
        'invoices' => OwnerInvoicesScreen(api: widget.api, onOpenInvoice: _openInvoice),
        'invoice' => OwnerInvoiceDetailScreen(
            invoice: _invoice, onBack: _back, onBlocked: _blocked),
        'requests' => OwnerQuotesScreen(api: widget.api, onOpenQuote: _openQuote),
        'quotes' => OwnerQuotesScreen(api: widget.api, onOpenQuote: _openQuote),
        'quote' => OwnerQuoteScreen(
            quote: _quote, onBack: _back, onBlocked: _blocked),
        'newstudent' => OwnerNewPersonScreen(
            api: widget.api, kind: 'student', onDone: _back),
        'newteacher' => OwnerNewPersonScreen(
            api: widget.api, kind: 'teacher', onDone: _back),
        'newstaff' => OwnerNewPersonScreen(
            api: widget.api, kind: 'staff', onDone: _back),
        'activity' => OwnerActivityScreen(api: widget.api),
        'access' => OwnerAccessScreen(api: widget.api),

        // ---- Honest-blocked routes (no confirmed endpoint / campus-scoped) ----
        // LIVE (ODR-3): cross-campus project READ via GET /projects. The Owner
        // is the top-level super_admin — the ABAC gate (campus.read +
        // RequireScopeAny) returns ALL campuses' projects. Previously honestly-
        // blocked (the client-scope route is not what the Owner token carries).
        'projects' => OwnerProjectsScreen(api: widget.api),
        'studio' => OwnerBlockedScreen(
            icon: Icons.palette_outlined, title: 'Design & Proof Studio',
            sub: 'Design · assign · approve', reason: kStudio, onBlocked: _blocked),
        'attalerts' => OwnerBlockedScreen(
            icon: Icons.notifications_active_outlined, title: 'Attendance Alerts',
            sub: 'SMS · call · summary', reason: kAttAlerts, onBlocked: _blocked),
        'pupdates' => OwnerBlockedScreen(
            icon: Icons.lightbulb_outlined, title: 'Product Updates',
            sub: 'Suggested to you', reason: kPupdates, onBlocked: _blocked),
        'social' => OwnerBlockedScreen(
            icon: Icons.share_outlined, title: 'Social & Recognition',
            sub: 'Share achievements', reason: kSocial, onBlocked: _blocked),
        'purchase' => PurchaseScreen(api: widget.api),
        'newrequest' => OwnerBlockedScreen(
            icon: Icons.request_quote_outlined, title: 'New Order Request',
            sub: 'Raise a request to the Principal',
            reason: kPurchase, onBlocked: _blocked),
        'checkout' => OwnerBlockedScreen(
            icon: Icons.shopping_cart_outlined, title: 'Checkout',
            sub: 'Cart · address · bill · payment', reason: kCheckout,
            onBlocked: _blocked),

        // Fallback for any route we don't yet render: home.
        _ => OwnerHomeScreen(api: widget.api, onOpen: _go),
      };

  /// Title/subtitle reproduced exactly from the prototype's `appbarFor()` map.
  (String, String) _titleFor(String id) {
    final school = OData.school;
    final role = OData.role;
    return switch (id) {
      'principal' => ('EdumID School Owner', school),
      'projects' => ('Projects', 'Client projects'),
      'studio' => ('Design & Proof Studio', 'Design · assign · approve'),
      'data' => ('School Data', 'School-wide roster'),
      'datahome' => ('School Data', 'School-wide roster'),
      'student' => ('Student', 'Connected detail'),
      'attendance' => ('Attendance', 'School-wide monitor'),
      'attalerts' => ('Attendance Alerts', 'SMS · call · summary'),
      'attdetail' => ('Attendance Record', 'Monthly · student-wise'),
      'proofs' => ('Correction request pending', 'C36 · final approver'),
      'orders' => ('Order Progress', 'Production summary'),
      'delivery' => ('Delivery', 'Receipt acknowledgement'),
      'reprints' => ('Reprints', 'Final approval'),
      'complaints' => ('Complaints', 'SLA aware'),
      'notices' => ('Notices', 'Announcements'),
      'settings' => ('Settings', 'Preferences'),
      'formset' => ('Form Settings', 'School ID-card form'),
      'profile' => ('Profile', 'Personal + employment'),
      'teachers' => ('Teachers', 'Management (H)'),
      'staff' => ('School Staff', 'Management (I)'),
      'transport' => ('Transport', 'Drivers & routes (J)'),
      'reports' => ('School Reports', 'Reporting (K)'),
      'products' => ('Product Gallery', '${OData.products.length} published products'),
      'product' => ('Product', 'Detail & order'),
      'pupdates' => ('Product Updates', '${OData.unreadSugs} unread suggestions'),
      'social' => ('Social & Recognition', 'Share achievements'),
      'access' => ('User Access', 'Users · RBAC · ABAC · sign-out'),
      'activity' => ('App Activity', 'Login & sensitive-action audit (C59)'),
      'purchase' => ('Purchase Orders', 'School-side product orders'),
      'invoices' => ('Invoices', 'School-facing · GST'),
      'invoice' => ('Invoice', 'Detail & payment'),
      'quotes' => ('Quotes', 'Supplier quotes · acceptance'),
      'quote' => ('Quote', 'Review & accept'),
      'requests' => ('Order Requests', 'Staff requests awaiting approval'),
      'newrequest' => ('New Order Request', 'Raise a request to the Principal'),
      'newstudent' => ('New Student', 'School admission form'),
      'newteacher' => ('New Teacher', 'Faculty onboarding form'),
      'newstaff' => ('New Staff', 'Staff onboarding form'),
      'checkout' => ('Checkout', 'Cart · address · bill · payment'),
      _ => ('EdumID School Owner', '$school · $role'),
    };
  }

  @override
  Widget build(BuildContext context) {
    // School-selection gate: Owner (platform super_admin) picks WHICH school
    // to manage before any school-scoped screen runs. Until a school is chosen
    // the data screens would render empty (no tenant scope).
    if (_schoolId == null) return _schoolPicker(context);

    final t = _titleFor(_route);
    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: _screenNumber <= 0 ? '' : 'OW$_screenNumber',
        title: t.$1,
        body: Column(
          children: [
            _schoolChip(),
            Expanded(child: _body()),
          ],
        ),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        onMoreSelected: _go,
        moreDestinations: _moreSheet,
        moreTitle: 'More',
        fab: FloatingActionButton(
          onPressed: _openQuickActions,
          child: const Icon(Icons.bolt_outlined),
        ),
        unreadCount: OData.unreadNotices,
        onNotifications: () => _go('notices'),
      ),
    );
  }

  /// Compact "managing school X · switch" bar above the scoped body.
  Widget _schoolChip() {
    final school = OData.school;
    return Container(
      width: double.infinity,
      color: const Color(0x1A000000),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Row(
        children: [
          const Icon(Icons.school_outlined, size: 18),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Managing: ${_schoolName ?? school}',
              style: const TextStyle(fontWeight: FontWeight.w600),
              overflow: TextOverflow.ellipsis,
            ),
          ),
          TextButton(
            onPressed: _switchSchool,
            child: const Text('Switch school'),
          ),
        ],
      ),
    );
  }

  /// School picker shown before any school is selected (Owner multi-school).
  Widget _schoolPicker(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: _loadingSchools
            ? const Center(child: CircularProgressIndicator())
            : _schoolsError != null
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.cloud_off_outlined, size: 40),
                          const SizedBox(height: 12),
                          Text('Could not load schools: $_schoolsError'),
                          const SizedBox(height: 12),
                          FilledButton.icon(
                            onPressed: _loadSchools,
                            icon: const Icon(Icons.refresh),
                            label: const Text('Retry'),
                          ),
                        ],
                      ),
                    ),
                  )
                : ListView(
                    children: [
                      const Padding(
                        padding: EdgeInsets.fromLTRB(20, 24, 20, 8),
                        child: Text(
                          'Select a school to manage',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                        ),
                      ),
                      const Padding(
                        padding: EdgeInsets.symmetric(horizontal: 20),
                        child: Text(
                          'You manage each school exactly like its Principal — '
                          'same screens, same options.',
                          style: TextStyle(color: Colors.grey),
                        ),
                      ),
                      const SizedBox(height: 8),
                      if (_schools.isEmpty)
                        const Padding(
                          padding: EdgeInsets.all(24),
                          child: Text('No schools found.'),
                        )
                      else
                        ..._schools.map((s) => ListTile(
                              leading: const Icon(Icons.apartment_outlined),
                              title: Text((s['name'] as String?) ?? 'School'),
                              subtitle: Text((s['school_code'] as String?) ?? ''),
                              trailing: const Icon(Icons.chevron_right),
                              onTap: () =>
                                  _selectSchool(Map<String, dynamic>.from(s as Map)),
                            )),
                      const SizedBox(height: 16),
                      Center(
                        child: TextButton.icon(
                          onPressed: _signOut,
                          icon: const Icon(Icons.logout),
                          label: const Text('Sign out'),
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}

/// `datahome` renders the same roster as `data` (the prototype's Data tab);
/// kept as a thin alias so both routes share one live loader.
class OwnerHomeDataGate extends StatelessWidget {
  const OwnerHomeDataGate({super.key, required this.api, required this.onOpenStudent});
  final Api api;
  final void Function(Map<String, dynamic>) onOpenStudent;

  @override
  Widget build(BuildContext context) =>
      OwnerStudentsScreen(api: api, onOpenStudent: onOpenStudent);
}
