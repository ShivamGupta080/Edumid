import 'package:flutter/material.dart';

import '../api.dart';
import '../auth_screens.dart';
import '../core/widgets/scroll_progress.dart';
import '../hm_animations.dart';
import '../login_screen.dart';
import '../m3/m3_components.dart';
import '../m3/m3_scaffold.dart';
import '../m3/m3_theme.dart';
import 'principal_extras.dart';
import 'principal_forms.dart';
import 'principal_formsettings.dart';
import 'principal_home.dart';
import 'principal_home_metrics.dart';
import 'principal_members.dart';
import 'principal_ops.dart';
import 'principal_quick.dart';
import 'principal_quick_flows.dart';
import 'principal_qrcode.dart';
import 'principal_activity.dart';
import 'principal_access.dart';
import 'principal_addclass.dart';
import 'principal_studio.dart';
import 'principal_social.dart';
import 'principal_vorder.dart';
import 'principal_vcard.dart';
import '../my_digital_vcard_screen.dart';
import '../bulk_upload/bulk_upload_screen.dart';

/// Material You Principal (school_admin) app — a faithful port of the EdumID
/// `principal_app_prototype.html` with the ENHANCED design (bigger type scale
/// + vibrant gradient/container colours). All 39 prototype screens are routed
/// here; every screen loads live from the backend and an absent value renders
/// the honest `—` (there is no sample-data class any more).
class PrincipalApp extends StatefulWidget {
  const PrincipalApp({super.key, required this.api, this.role});
  final Api api;

  /// The server-resolved role key (e.g. `school_admin`). Used to render the
  /// prototype's hero role line; never sent anywhere.
  final String? role;

  @override
  State<PrincipalApp> createState() => _PrincipalAppState();
}

class _PrincipalAppState extends State<PrincipalApp> {
  /// The 39 screens in the prototype's SCREENS order (authoritative).
  static const List<String> _screens = [
    'principal', 'projects', 'studio', 'datahome', 'data', 'classes', 'addclass',
    'attalerts', 'qrcode', 'assignct', 'sharelink', 'student', 'classstudents',
    'attendance', 'attdetail', 'proofs', 'orders', 'delivery', 'reprints',
    'complaints', 'notices', 'settings', 'formset', 'profile', 'teachers',
    'staff', 'transport', 'reports', 'products', 'product', 'pupdates',
    'social', 'vcard', 'access', 'activity', 'purchase', 'invoices', 'invoice',
    'requests', 'newrequest', 'newstudent', 'newteacher', 'newstaff',
    'checkout', 'quotes', 'quote', 'myvcard',
  ];

  static const List<M3Destination> _nav = [
    // Prototype NAV (mobile): Home / Data / Attendance / Correction
    // requests / More — the "Data" tab is the datahome hub, and the proofs
    // tab is labelled "Correction requests" (the prototype's exact wording).
    M3Destination('principal', 'Home', Icons.home_outlined),
    M3Destination('datahome', 'Data', Icons.groups_outlined),
    M3Destination('attendance', 'Attendance', Icons.event_available_outlined),
    M3Destination('proofs', 'Correction requests', Icons.fact_check_outlined),
    M3Destination('__more', 'More', Icons.apps_outlined),
  ];

  /// Bottom-nav "More" sheet: the prototype's full `MORE_ITEMS` inventory
  /// (19 items, prototype order). Every route exists in [_body]; none are dead.
  static const List<M3Destination> _moreSheet = [
    M3Destination('profile', 'My Profile', Icons.badge_outlined),
    M3Destination('myvcard', 'My Digital V-Card', Icons.credit_card_outlined),
    M3Destination('teachers', 'Teachers', Icons.person_outline),
    M3Destination('staff', 'School Staff', Icons.groups_outlined),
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
    M3Destination('pupdates', 'Product Updates', Icons.lightbulb_outlined),
    M3Destination('social', 'Social & Recognition', Icons.share_outlined),
    M3Destination('vcard', 'School Profile & V-Card', Icons.card_membership_outlined),
    M3Destination('access', 'User Access', Icons.admin_panel_settings_outlined),
    M3Destination('activity', 'App Activity', Icons.timeline_outlined),
    M3Destination('purchase', 'Purchase Orders', Icons.receipt_long_outlined),
    M3Destination('requests', 'Order Requests', Icons.inbox_outlined),
  ];

  String _route = 'principal';
  String _productId = 'p1';
  String _invoiceNo = 'INV-2041';
  String _quoteNo = 'Q-7788';
  Map<String, dynamic>? _student;
  String? _classFilter;
  String? _className;
  final List<String> _stack = [];

  int get _screenNumber => _screens.indexOf(_route) + 1;

  /// Remembers the student a card was opened for, so the `student` route can
  /// deep-link to the same PR8 popup (prototype `?student=<id>`,
  /// `tracker_mobile.html:1877`). Also the `student.edit` gate on the card.
  void _rememberStudent(Map<String, dynamic> s) {
    _student = s;
  }

  void _go(String id) {
    // PR8: `student` is a DEEP-LINK ENTRY, not a page — it opens the same
    // detail popup over the current screen (the old full page is deleted).
    if (id == 'student') {
      final s = _student;
      if (s != null) {
        StudentDetailPopup.show(
          context,
          api: widget.api,
          student: s,
          canEdit: true,
          canRequestEdit: true,
          role: 'school_admin',
          refreshStudent: (sid) => fetchStudentRow(widget.api, sid),
        );
        return;
      }
      // Nothing selected yet → the tracker is the entry point (prototype
      // `?student=` without an id lands on the list).
      id = 'data';
    }
    if (id == _route) return;
    setState(() {
      _stack.add(_route);
      _route = id;
    });
  }

  /// Open the shared Bulk Upload wizard for [section] (Principal is locked to
  /// its own campus — the backend resolves the campus from the token).
  void _openBulk(String section) {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => BulkUploadScreen(
        api: widget.api,
        section: section,
        roleKey: 'school_admin',
      ),
    ));
  }

  /// Sign out: clear the in-memory session (api.logout) and return to the
  /// login screen, replacing the whole route stack (the role app was pushed
  /// with pushReplacement, so LoginScreen is no longer on the stack).
  Future<void> _signOut() async {
    await widget.api.logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => LoginScreen(api: widget.api)),
      (route) => false,
    );
  }

  /// Quick Actions sheet selection: navigate to the built screen, or show the
  /// prototype's "quick workflow coming soon" toast for not-yet-built actions.
  void _onQuickAction(String route) {
    if (route.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Quick workflow coming soon')),
      );
      return;
    }
    _go(route);
  }

  void _back() {
    setState(() {
      if (_stack.isNotEmpty) _route = _stack.removeLast();
    });
  }

  bool get _isHome {
    // The four bottom-nav tab routes (prototype NAV): Home / Data /
    // Attendance / Correction requests. `datahome` replaced `classes` as the
    // second tab, so it is the one that must highlight when active.
    const homeTabs = {'principal', 'datahome', 'attendance', 'proofs'};
    return homeTabs.contains(_route) || !_screens.contains(_route);
  }

  Widget _body() => switch (_route) {
        'principal' => _HomeHost(
            api: widget.api,
            role: widget.role,
            onOpen: _go,
            onOpenClass: (c) {
              setState(() {
                _classFilter = '${c['id']}';
                _className = '${c['name']}';
              });
              _go('classstudents');
            }),
        'projects' => ProjectsScreen(
            api: widget.api,
            onOpenOrders: () => _go('orders'),
            onOpenStudio: () => _go('studio')),
        'studio' => StudioScreen(api: widget.api),
        'datahome' => DataHomeScreen(api: widget.api, onOpen: _go),
        'data' => IdCardTrackerScreen(api: widget.api,
            // Card tap → PR8 detail POPUP (opened by the tracker itself).
            // `onEditStudent` is the `student.edit` gate: the school-authority
            // principal carries it, so Edit Profile is offered.
            onEditStudent: _rememberStudent),
        'classes' => ClassesScreen(
            api: widget.api,
            onAddClass: () => _go('addclass'),
            onOpenStudents: (classId, className) {
              setState(() {
                _classFilter = classId;
                _className = className;
              });
              _go('classstudents');
            }),
        'classstudents' => IdCardTrackerScreen(
            api: widget.api,
            classFilter: _classFilter,
            className: _className,
            onEditStudent: _rememberStudent),
        'addclass' => AddClassScreen(api: widget.api),
        'attalerts' => AttendanceAlertsScreen(api: widget.api),
        'qrcode' => QrCodeScreen(api: widget.api),
        'assignct' => AssignClassTeacherScreen(api: widget.api),
        'sharelink' => ShareWebAppLinkScreen(api: widget.api),
        'attendance' => AttendanceScreen(api: widget.api),
        'attdetail' => AttDetailScreen(api: widget.api, onBack: _back),
        'proofs' => ProofsScreen(api: widget.api),
        'orders' => OrdersScreen(api: widget.api),
        'delivery' => DeliveryScreen(api: widget.api),
        'reprints' => ReprintsScreen(api: widget.api),
        'complaints' => ComplaintsScreen(api: widget.api),
        'notices' => NoticesScreen(api: widget.api, onOpen: _go),
        'settings' => SettingsScreen(api: widget.api, onNavigate: _go, onSignOut: _signOut),
        'formset' => FormsetScreen(api: widget.api, onBulk: _openBulk),
        'profile' => ProfileScreen(api: widget.api),
        'teachers' =>
            TeachersScreen(api: widget.api, onAdd: () => _go('newteacher')),
        'staff' => StaffScreen(api: widget.api, onAdd: () => _go('newstaff')),
        'transport' => TransportScreen(api: widget.api),
        'reports' => ReportsScreen(api: widget.api),
        'products' => ProductsScreen(api: widget.api, onOpen: (id) {
            _productId = id;
            _go('product');
          }),
        'product' => ProductScreen(
            api: widget.api,
            productId: _productId,
            onCheckout: () => _go('checkout'),
            onBack: _back),
        'pupdates' => PupdatesScreen(onOpen: _go),
        'social' => SocialScreen(api: widget.api, onBack: _back),
        'vcard' => PrincipalVcardScreen(api: widget.api),
        'myvcard' => MyDigitalVcardScreen(api: widget.api),
        'access' => AccessScreen(api: widget.api),
        'activity' => ActivityScreen(api: widget.api),
        'purchase' => PurchaseScreen(
            api: widget.api,
            onRaise: () => _go('products'),
            onInvoices: () => _go('invoices'),
            onQuotes: () => _go('quotes')),
        'invoices' => InvoicesScreen(api: widget.api, onOpen: (no) {
            _invoiceNo = no;
            _go('invoice');
          }),
        'invoice' =>
            InvoiceScreen(api: widget.api, invoiceNo: _invoiceNo, onBack: _back),
        'requests' =>
          RequestsScreen(api: widget.api, onNew: () => _go('newrequest')),
        'newrequest' =>
            NewRequestScreen(api: widget.api, onBrowse: () => _go('products')),
        'newstudent' => NewStudentScreen(
            api: widget.api,
            onDone: _back,
            onBulk: () => _openBulk('student')),
        'newteacher' => NewMemberScreen(
            api: widget.api,
            kind: 'teacher',
            onDone: _back,
            onBulk: () => _openBulk('teacher')),
        'newstaff' => NewMemberScreen(
            api: widget.api,
            kind: 'staff',
            onDone: _back,
            onBulk: () => _openBulk('staff')),
        'checkout' => CheckoutScreen(
            api: widget.api,
            onBrowse: () => _go('products'),
            onTrack: () => _go('purchase')),
        'quotes' => QuotesScreen(api: widget.api, onOpen: (no) {
            _quoteNo = no;
            _go('quote');
          }),
        'quote' =>
            QuoteScreen(api: widget.api, quoteId: _quoteNo, onBack: _back),
        'about' => const AboutScreen(),
        _ => _HomeHost(api: widget.api, onOpen: _go),
      };

  (String, String) _titleFor(String id) => switch (id) {
        'principal' => ('Home', 'Green Valley Public School'),
        'projects' => ('Projects', 'Project oversight'),
        'studio' => ('Studio', 'Card design studio'),
        'datahome' => ('Data', 'Data & documents'),
        'data' => ('Data', 'Data & documents'),
        'classes' => ('Classes', 'Roster & enrollment'),
        'addclass' => ('Add class', 'Class · section · course · batch'),
        'attalerts' => ('Attendance alerts', 'SMS, call, summary'),
        'qrcode' => ('Generate QR', 'School-branded QR'),
        'assignct' => ('Assign class teacher', 'Class to teacher map'),
        'sharelink' => ('Share web app link', 'Invite via link'),
        'student' => ('Student record', ''),
        'classstudents' => ('Class students', 'Class roster'),
        'attendance' => ('Attendance', 'School-wide monitor'),
        'attdetail' => ('Attendance record', ''),
        'proofs' => ('Proofs', 'Correction approvals'),
        'orders' => ('Orders', 'Production progress'),
        'delivery' => ('Delivery', 'Receipt acknowledgement'),
        'reprints' => ('Reprints', 'Final approval'),
        'complaints' => ('Complaints', 'SLA-aware tracking'),
        'notices' => ('Notices', 'Announcements'),
        'settings' => ('Settings', 'Notification preferences'),
        'formset' => ('Form set', 'Form-set configuration'),
        'profile' => ('My profile', ''),
        'teachers' => ('Teachers', 'Teacher directory'),
        'staff' => ('Staff', 'Staff directory'),
        'transport' => ('Transport', 'Routes & drivers'),
        'reports' => ('Reports', 'Monthly & custom reports'),
        'products' => ('Products', 'Vendor catalogue'),
        'product' => ('Product', ''),
        'pupdates' => ('Production updates', 'Vendor progress'),
        'social' => ('Social', 'Growth posts'),
        'vcard' => ('School Profile & V-Card', 'Digital V-Card config'),
        'access' => ('Access', 'Roles & permissions'),
        'activity' => ('Activity', 'Campus usage'),
        'purchase' => ('Purchase orders', 'Order history'),
        'invoices' => ('Invoices', 'Vendor billing'),
        'invoice' => ('Invoice', ''),
        'requests' => ('Requests', 'Vendor requests'),
        'newrequest' => ('New request', ''),
        'newstudent' => ('Add student', ''),
        'newteacher' => ('Add teacher', ''),
        'newstaff' => ('Add staff', ''),
        'checkout' => ('Checkout', 'Place order'),
        'quotes' => ('Quotes', 'Vendor quotes'),
        'quote' => ('Quote', ''),
        'about' => ('About Us', 'EdumID — one platform for school identity'),
        _ => ('Home', 'Green Valley Public School'),
      };

  void _openAllScreens() {
    final cs = Theme.of(context).colorScheme;
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: ListView(
          padding: const EdgeInsets.only(bottom: 12),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: Text('All screens',
                  style: TextStyle(
                      fontSize: M3Type.sectionHead,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
            for (var i = 0; i < _screens.length; i++)
              ListTile(
                dense: true,
                leading: ScreenNumBadge('PR${i + 1}'),
                title: Text(_titleFor(_screens[i]).$1,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        color: _route == _screens[i]
                            ? cs.primary
                            : cs.onSurface)),
                selected: _route == _screens[i],
                onTap: () {
                  Navigator.pop(ctx);
                  _go(_screens[i]);
                },
              ),
          ],
        ).hmSheet(),
      ),
    );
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
        screenNumber: 'PR$_screenNumber',
        title: t.$1,
        body: ScrollProgressLine(child: _body()),
        destinations: _nav,
        selectedId: _isHome ? _route : null,
        onDestinationSelected: _go,
        onMoreSelected: _go,
        moreDestinations: _moreSheet,
        moreTitle: 'More',
        unreadCount: 4,
        actions: [
          IconButton(
              tooltip: 'All screens',
              icon: const Icon(Icons.menu),
              onPressed: _openAllScreens),
        ],
        fab: QuickActionsFab(
          onOpen: () => showQuickActionsSheet(context, onSelect: _onQuickAction),
        ),
      ),
    );
  }
}

/// A faithful read-only view for portal-managed consoles (studio / access /
/// activity) so no prototype route renders as a dead placeholder.
class _StubScreen extends StatelessWidget {
  const _StubScreen({required this.title, required this.sub});
  final String title;
  final String sub;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead(title, trailing: StatusChip('Portal', dot: true)),
        Text(sub, style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(20),
          children: [
            Container(
              width: 64,
              height: 64,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                  gradient: M3Vibrant.heroGradient(cs),
                  borderRadius: BorderRadius.circular(18)),
              child: Icon(Icons.widgets_outlined, color: cs.onPrimary, size: 32),
            ),
            const SizedBox(height: 16),
            Text('$title is managed on the web portal.',
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            const SizedBox(height: 8),
            Text(sub,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            const SizedBox(height: 8),
            Text('This rebuild renders it read-only; open the portal for full editing.',
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ],
        ),
      ],
    );
  }
}

/// Home host: fetches the REAL /school/overview + /school/students and passes
/// them to the presentational [PrincipalHomeScreen], surfacing loading / error
/// / retry states (contract-backed home numbers).
class _HomeHost extends StatefulWidget {
  const _HomeHost(
      {required this.api,
      this.role,
      required this.onOpen,
      this.onOpenClass});
  final Api api;
  final String? role;
  final ValueChanged<String> onOpen;

  /// Opens ONE class's roster (the class-wise summary Actions chevron).
  final void Function(Map<String, dynamic> cls)? onOpenClass;

  @override
  State<_HomeHost> createState() => _HomeHostState();
}

class _HomeHostState extends State<_HomeHost> {
  Map<String, dynamic>? _overview;
  List<dynamic> _students = const [];
  List<dynamic> _classes = const [];
  List<dynamic> _teachers = const [];
  List<dynamic> _staff = const [];
  List<dynamic> _orders = const [];
  List<dynamic> _shipments = const [];
  List<dynamic> _reprints = const [];
  List<dynamic> _complaints = const [];
  List<dynamic> _drivers = const [];
  List<dynamic> _attTrend = const [];
  Map<String, dynamic> _attSummary = const {};
  List<dynamic> _notices = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    // Aggregation: each contract read is independent — one endpoint's 403/[]
    // must not blank the others. The core reads (overview / students) surface
    // an error + Retry on failure; the optional reads fall back to an empty
    // list (honest '—' / empty state), never a sample value (C28).
    Map<String, dynamic>? ov;
    List<dynamic> st = const [];
    String? err;
    try {
      ov = await widget.api.schoolOverview();
    } catch (_) {
      ov = null;
      err = 'Could not reach the school server. Check your connection and retry.';
    }
    try {
      st = await widget.api.schoolStudents();
    } catch (_) {
      st = const [];
      err = err ?? 'Could not reach the school server. Check your connection and retry.';
    }
    final fails = <String>[];
    final lists = await Future.wait<List<dynamic>>([
      _safeList(widget.api.schoolClasses, fails),
      _safeList(widget.api.schoolTeachers, fails),
      _safeList(widget.api.schoolStaff, fails),
      _safeList(widget.api.clientOrders, fails),
      _safeList(widget.api.clientShipments, fails),
      _safeList(widget.api.reprintRequests, fails),
      _safeList(widget.api.schoolComplaints, fails),
      _safeList(widget.api.transportDrivers, fails),
      _safeList(widget.api.schoolAttendanceTrend, fails),
      _safeList(widget.api.schoolNotices, fails),
    ]);
    final att = await _safeMap(() => widget.api.attendanceSummary(const {}), fails);
    if (!mounted) return;
    setState(() {
      _overview = ov;
      _students = st;
      _classes = lists[0];
      _teachers = lists[1];
      _staff = lists[2];
      _orders = lists[3];
      _shipments = lists[4];
      _reprints = lists[5];
      _complaints = lists[6];
      _drivers = lists[7];
      _attTrend = lists[8];
      _notices = lists[9];
      _attSummary = att;
      _loading = false;
      _error = err ??
          (fails.isEmpty
              ? null
              : '${fails.length} data source(s) could not be loaded. First error: ${fails.first}');
    });
  }

  Future<List<dynamic>> _safeList(Future<List<dynamic>> Function() f, List<String> fails) async {
    try {
      return await f();
    } catch (e) {
      fails.add('$e');
      return const [];
    }
  }

  Future<Map<String, dynamic>> _safeMap(
      Future<Map<String, dynamic>> Function() f, List<String> fails) async {
    try {
      return await f();
    } catch (e) {
      fails.add('$e');
      return const {};
    }
  }

  /// The prototype's `.hero-sub` role line ("Principal · School Admin"),
  /// derived from the server-resolved role key — never hard-coded to a
  /// fabricated role. Falls back to the raw key if it is unexpected.
  String get _roleLabel => switch (widget.role?.toLowerCase()) {
        'school_admin' || 'principal' => 'Principal · School Admin',
        _ => widget.role ?? 'School admin',
      };

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: PrincipalHomeScreen(
        metrics: PrincipalHomeMetrics.from(
          orders: _orders,
          shipments: _shipments,
          reprints: _reprints,
          complaints: _complaints,
          drivers: _drivers,
          teachers: _teachers,
          staff: _staff,
          classes: _classes,
          students: _students,
        ),
        overview: _overview,
        students: _students,
        classes: _classes,
        attTrend: _attTrend,
        attSummary: _attSummary,
        projects: _orders,
        notices: _notices,
        loading: _loading,
        error: _error,
        roleLabel: _roleLabel,
        onRetry: _load,
        onOpenRoster: () => widget.onOpen('classes'),
        onOpenData: () => widget.onOpen('data'),
        onOpenClass: widget.onOpenClass,
        onOpenAttendance: () => widget.onOpen('attendance'),
        onOpenProofs: () => widget.onOpen('proofs'),
        onOpenNotices: () => widget.onOpen('notices'),
        onOpenComplaints: () => widget.onOpen('complaints'),
        onOpenProjects: () => widget.onOpen('projects'),
        onOpenOrders: () => widget.onOpen('orders'),
        onOpenDelivery: () => widget.onOpen('delivery'),
        onOpenReprints: () => widget.onOpen('reprints'),
        onOpenProducts: () => widget.onOpen('products'),
        onOpenSocial: () => widget.onOpen('social'),
        onOpenStudio: () => widget.onOpen('studio'),
        onOpenClasses: () => widget.onOpen('classes'),
        onOpenTeachers: () => widget.onOpen('teachers'),
        onOpenStaff: () => widget.onOpen('staff'),
        onOpenTransport: () => widget.onOpen('transport'),
        onQuickAction: widget.onOpen,
      ),
    );
  }
}
