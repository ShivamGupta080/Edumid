import 'package:flutter/material.dart';

import '../api.dart';
import '../login_screen.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_addclass.dart';
import '../principal/principal_extras.dart';
import '../principal/principal_forms.dart';
import '../principal/principal_home.dart';
import '../principal/principal_home_metrics.dart';
import '../principal/principal_members.dart';
import '../principal/principal_ops.dart';
import '../principal/principal_roster.dart';
import '../principal/principal_vorder.dart';
import '../principal/principal_widgets.dart';
import 'school_live.dart';
import 'school_theme.dart';

/// Config for a single-campus school role app.
class SchoolRoleConfig {
  const SchoolRoleConfig({
    required this.label,
    required this.seed,
    required this.finance,
  });
  final String label;
  final int seed;

  /// Principal sees invoices/quotes/quote; Vice Principal does not.
  final bool finance;
}

/// Single-campus school role app shell (Principal / Vice Principal).
/// No campus gate — these roles operate in exactly one campus (C22).
///
/// LIVE: the shell threads a real [Api] and wires every screen whose
/// school-scoped endpoint the role may call (verified server-side: each route
/// is client-scoped and the role holds the client tenant; the Vice Principal
/// is in the backend's SCHOOL_AUTHORITY_ROLES set). LIVE here: the dashboard,
/// the roster/attendance/orders/etc. reads, Projects (GET /school/projects)
/// and the Add Class / Add Teacher / Add Staff flows (POST /school/classes,
/// /school/teachers, /school/staff). Screens / actions with NO confirmed
/// endpoint or permission render the honest blocked state (R-1/R-2 — never a
/// fake success, never a dead button, never invented permission). Proof
/// sign-off (needs an ACTIVE `proof.approve` delegation — the VP is NOT a
/// native authority), settings save (needs `settings.manage`) and User Access
/// (GET /school/access is NATIVE-authority-only, NOT_DELEGATOR) are
/// honest-blocked here because the VP holds `settings.view` but not
/// `settings.manage`, sign-off is delegation-gated by AbacGuard, and access
/// states cannot be read by a non-native role.
class SchoolApp extends StatefulWidget {
  const SchoolApp(
      {super.key, required this.config, required this.api, this.role});
  final SchoolRoleConfig config;
  final Api api;
  final String? role;

  @override
  State<SchoolApp> createState() => _SchoolAppState();
}

class _SchoolAppState extends State<SchoolApp> {
  String _current = 'principal';
  String _productId = 'p1';
  Map<String, dynamic>? _student;
  final List<String> _stack = [];

  /// Prototype role line (never hard-coded on screen; derived from the
  /// server-resolved role key so the hero stays honest across roles).
  String? get _roleLabel => switch (widget.role?.toLowerCase()) {
        'vice_principal' || 'vp' => 'Vice Principal · Deputy to Principal',
        _ => null,
      };

  /// Core bottom-nav destinations (M3 caps at 5; More sheet for the rest).
  /// Matches the prototype NAV: Home / Data / Attendance / Correction requests.
  static const List<String> _core = [
    'principal', 'datahome', 'attendance', 'proofs',
  ];

  /// Full screen inventory (prototype SCREENS, minus the role's nav ids).
  static const List<String> _allScreens = [
    'principal', 'students', 'attendance', 'attdetail', 'proofs', 'orders',
    'delivery', 'reprints', 'complaints', 'notices', 'settings', 'profile',
    'classes', 'teachers', 'staff', 'transport', 'reports', 'data', 'datahome',
    'projects', 'studio', 'products', 'product', 'pupdates', 'social',
    'access', 'activity', 'purchase', 'requests', 'newrequest', 'newstudent',
    'checkout', 'formset', 'invoices', 'invoice', 'quotes', 'quote',
  ];

  static const Map<String, String> _titles = {
    'principal': 'Dashboard',
    'students': 'Students',
    'student': 'Student',
    'attendance': 'Attendance',
    'attdetail': 'Attendance Detail',
    'proofs': 'Proof Approvals',
    'orders': 'Orders',
    'delivery': 'Delivery',
    'reprints': 'Reprints',
    'complaints': 'Complaints',
    'notices': 'Notices',
    'settings': 'Settings',
    'profile': 'Profile',
    'classes': 'Classes',
    'addclass': 'Add Class',
    'teachers': 'Teachers',
    'staff': 'Staff',
    'transport': 'Transport',
    'reports': 'Reports',
    'data': 'Student Data',
    'datahome': 'Data',
    'projects': 'Projects',
    'studio': 'Design Studio',
    'products': 'Products',
    'product': 'Product',
    'pupdates': 'Product Updates',
    'social': 'Social',
    'access': 'Access',
    'activity': 'Activity',
    'purchase': 'Purchase',
    'requests': 'Requests',
    'newrequest': 'New Request',
    'newstudent': 'New Student',
    'newteacher': 'Add Teacher',
    'newstaff': 'Add Staff',
    'checkout': 'Checkout',
    'formset': 'Form Set',
    'invoices': 'Invoices',
    'invoice': 'Invoice',
    'quotes': 'Quotes',
    'quote': 'Quote',
  };

  List<String> get _screens => _allScreens
      .where((s) => widget.config.finance ||
          !(s == 'invoices' || s == 'invoice' || s == 'quotes' || s == 'quote'))
      .toList();

  void _go(String id) {
    if (id == _current) return;
    setState(() {
      _stack.add(_current);
      _current = id;
    });
  }

  void _back() {
    setState(() {
      if (_stack.isNotEmpty) _current = _stack.removeLast();
    });
  }

  /// Honest blocked action for a reused principal screen's action button.
  void _blockedAction(String title, String reason) =>
      showBlockedDialog(context, title, reason);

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

  void _openMore() {
    final more = _screens
        .where((s) => !_core.contains(s) && s != 'profile')
        .toList();
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final s in more)
              ListTile(
                leading: const Icon(Icons.chevron_right),
                title: Text(_titles[s] ?? s),
                onTap: () {
                  Navigator.pop(ctx);
                  _go(s);
                },
              ),
            const Divider(),
            ListTile(
              leading: Icon(Icons.logout,
                  color: Theme.of(ctx).colorScheme.error),
              title: Text('Sign out',
                  style: TextStyle(
                      color: Theme.of(ctx).colorScheme.error)),
              onTap: () {
                Navigator.pop(ctx);
                _signOut();
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _bodyFor(String id) {
    switch (id) {
      case 'principal':
        return _VpHomeHost(
            api: widget.api, onOpen: _go, roleLabel: _roleLabel);
      case 'students':
        return _VpRosterScreen(
          api: widget.api,
          onOpenStudent: (s) {
            _student = s;
            _go('student');
          },
          onAddStudent: () => _go('newstudent'),
        );
      case 'attendance':
        return AttendanceScreen(api: widget.api);
      case 'attdetail':
        return AttDetailScreen(onBack: _back);
      case 'proofs':
        return VpProofsScreen(api: widget.api);
      case 'orders':
        return OrdersScreen(api: widget.api);
      case 'delivery':
        return DeliveryScreen(api: widget.api);
      case 'reprints':
        return ReprintsScreen(api: widget.api);
      case 'complaints':
        return ComplaintsScreen(api: widget.api);
      case 'notices':
        return NoticesScreen(api: widget.api);
      case 'settings':
        return VpSettingsScreen(api: widget.api, onSignOut: _signOut);
      case 'profile':
        return ProfileScreen(api: widget.api);
      case 'classes':
        return ClassesScreen(
          api: widget.api,
          onAddClass: () => _go('addclass'),
        );
      case 'addclass':
        return AddClassScreen(api: widget.api);
      case 'teachers':
        return TeachersScreen(
          api: widget.api,
          onAdd: () => _go('newteacher'),
        );
      case 'newteacher':
        return NewMemberScreen(
            api: widget.api, kind: 'teacher', onDone: _back);
      case 'staff':
        return StaffScreen(
          api: widget.api,
          onAdd: () => _go('newstaff'),
        );
      case 'newstaff':
        return NewMemberScreen(api: widget.api, kind: 'staff', onDone: _back);
      case 'transport':
        return TransportScreen(api: widget.api);
      case 'reports':
        return ReportsScreen(api: widget.api);
      case 'products':
        return ProductsScreen(
          api: widget.api,
          onOpen: (id) {
            _productId = id;
            _go('product');
          },
        );
      case 'product':
        return ProductScreen(
          productId: _productId,
          onCheckout: () => _blockedAction(
            'Checkout',
            'Order checkout is a finance action (C22) — the Vice Principal '
                'has no finance scope. POST /public/checkout is public but '
                'places a billed order.',
          ),
          onBack: _back,
        );
      case 'formset':
        return FormsetScreen(api: widget.api);
      case 'newstudent':
        return NewStudentScreen(api: widget.api, onDone: _back);
      // ── LIVE: confirmed client-scoped endpoint for the Vice Principal ────
      case 'projects':
        // GET /school/projects (client-scoped, NO permission gate, no native
        // authority check) — the school's design templates (master designs).
        // The prototype's client-project stage stats are not exposed by this
        // endpoint and render as the honest em-dash (C28), never a fabricated
        // count.
        return SchoolProjectsScreen(api: widget.api);
      // ── LIVE: Principal's developed data section (client-scoped endpoints:
      // schoolOverview / schoolClasses / schoolTeachers / schoolStudents /
      // schoolProfile) — shared to the Vice Principal per the owner ruling
      // "whatever Principal can do, the Super Principal / Owner / VP may also
      // do within their scope" + the prototype has 'data'/'datahome' in SCREENS.
      case 'data':
        return IdCardTrackerScreen(
          api: widget.api,
          onOpenStudent: (s) {
            _student = s;
            _go('student');
          },
        );
      case 'datahome':
        return DataHomeScreen(api: widget.api, onOpen: _go);
      case 'student':
        return StudentDetailScreen(
          api: widget.api,
          onBack: _back,
          student: _student ?? const <String, dynamic>{},
        );
      case 'access':
        // GET /school/access is NATIVE campus-authority only — the service
        // throws 403 NOT_DELEGATOR for a non-native role (the Vice Principal),
        // so access states can be neither read nor governed. Honest-blocked
        // (R-1/R-2), never a fake read.
        return VpBlockedScreen(
          title: 'Access',
          reason: _blockedReason('access'),
        );
      case 'studio':
      case 'pupdates':
      case 'social':
      case 'activity':
      case 'purchase':
      case 'requests':
      case 'newrequest':
      case 'checkout':
        return VpBlockedScreen(
          title: _titles[id] ?? id,
          reason: _blockedReason(id),
        );
      default:
        return const VpBlockedScreen(
          title: 'Screen',
          reason: 'No confirmed school-scoped endpoint for this screen on the '
              'Vice Principal role (R-1/R-2).',
        );
    }
  }

  /// Honest, per-screen reason for a screen with no confirmed endpoint.
  String _blockedReason(String id) {
    switch (id) {
      case 'projects':
        // No longer reached — Projects is LIVE (GET /school/projects). Kept
        // for a defensive fallback only.
        return 'Projects are LIVE on GET /school/projects (client-scoped).';
      case 'studio':
        return 'Card Design Studio is a web-portal console — no client-scoped '
            'school endpoint (R-1).';
      case 'pupdates':
        return 'Production updates are reported by the vendor — no '
            'client-scoped school endpoint for the Vice Principal (R-1).';
      case 'social':
        return 'Growth posts are authored on the web portal — no client-scoped '
            'school endpoint (R-1).';
      case 'access':
        return 'GET /school/access is NATIVE campus-authority only — the '
            'service throws 403 NOT_DELEGATOR for a non-native role. The Vice '
            'Principal is not a native campus authority, so access states '
            'cannot be read or governed (R-1/R-2).';
      case 'activity':
        return 'Campus usage activity is a portal console — no client-scoped '
            'school endpoint (R-1).';
      case 'purchase':
        return 'Purchase orders are vendor-side (owner_vendor_id) — not a '
            'client-scoped school endpoint (R-1).';
      case 'requests':
        return 'Vendor requests are vendor-facing — no client-scoped school '
            'endpoint for the Vice Principal (R-1).';
      case 'newrequest':
        return 'New Request is a vendor-facing form — no client-scoped school '
            'endpoint for the Vice Principal (R-1).';
      case 'checkout':
        return 'Order checkout is a finance action (C22) — the Vice Principal '
            'has no finance scope (R-2).';
      default:
        return 'No confirmed school-scoped endpoint for the Vice Principal on '
            'this screen (R-1/R-2).';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: SchoolTheme.fromSeed(widget.config.seed),
      child: PopScope(
        canPop: false,
        onPopInvoked: (didPop) {
          if (!didPop && _stack.isNotEmpty) _back();
        },
        child: Scaffold(
          appBar: AppBar(
            title: Text(
                'EdumID · ${widget.config.label} — ${_titles[_current] ?? _current}'),
          ),
          body: _bodyFor(_current),
          bottomNavigationBar: NavigationBar(
            selectedIndex:
                _core.contains(_current) ? _core.indexOf(_current) : 4,
            onDestinationSelected: (i) {
              // Last destination is the More sheet; the first _core.length
              // are real routes. Guard against index drift (M3 caps at 5).
              if (i >= _core.length) {
                _openMore();
              } else {
                _go(_core[i]);
              }
            },
            destinations: const [
              NavigationDestination(icon: Icon(Icons.home), label: 'Home'),
              NavigationDestination(icon: Icon(Icons.storage), label: 'Data'),
              NavigationDestination(
                  icon: Icon(Icons.fact_check), label: 'Attendance'),
              NavigationDestination(
                  icon: Icon(Icons.verified_user), label: 'Correction requests'),
              NavigationDestination(icon: Icon(Icons.more_horiz), label: 'More'),
            ],
          ),
        ),
      ),
    );
  }
}

/// LIVE dashboard: fetches the real /school/overview + /school/students and
/// passes them to the presentational [PrincipalHomeScreen], surfacing
/// loading / error / retry (contract-backed home numbers, client-scoped).
class _VpHomeHost extends StatefulWidget {
  const _VpHomeHost(
      {required this.api, required this.onOpen, this.roleLabel});
  final Api api;
  final ValueChanged<String> onOpen;
  final String? roleLabel;

  @override
  State<_VpHomeHost> createState() => _VpHomeHostState();
}

class _VpHomeHostState extends State<_VpHomeHost> {
  Map<String, dynamic>? _overview;
  List<dynamic> _students = const [];
  List<dynamic> _classes = const [];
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
    final lists = await Future.wait<List<dynamic>>([
      _safeList(widget.api.schoolClasses),
      _safeList(widget.api.clientOrders),
      _safeList(widget.api.clientShipments),
      _safeList(widget.api.reprintRequests),
      _safeList(widget.api.schoolComplaints),
      _safeList(widget.api.transportDrivers),
      _safeList(widget.api.schoolAttendanceTrend),
      _safeList(widget.api.schoolNotices),
    ]);
    final att = await _safeMap(() => widget.api.attendanceSummary(const {}));
    if (!mounted) return;
    setState(() {
      _overview = ov;
      _students = st;
      _classes = lists[0];
      _orders = lists[1];
      _shipments = lists[2];
      _reprints = lists[3];
      _complaints = lists[4];
      _drivers = lists[5];
      _attTrend = lists[6];
      _notices = lists[7];
      _attSummary = att;
      _loading = false;
      _error = err;
    });
  }

  Future<List<dynamic>> _safeList(Future<List<dynamic>> Function() f) async {
    try {
      return await f();
    } catch (_) {
      return const [];
    }
  }

  Future<Map<String, dynamic>> _safeMap(
      Future<Map<String, dynamic>> Function() f) async {
    try {
      return await f();
    } catch (_) {
      return const {};
    }
  }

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
        roleLabel: widget.roleLabel,
        onRetry: _load,
        onOpenRoster: () => widget.onOpen('students'),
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

/// LIVE generic roster: fetches a client-scoped school collection and renders
/// it with the Pr async-state widgets (loading / error / empty / rows).
class _VpLiveList extends StatefulWidget {
  const _VpLiveList({
    required this.api,
    required this.fetch,
    required this.name,
    required this.sub,
    required this.emptyTitle,
    required this.emptySub,
  });
  final Api api;
  final Future<List<dynamic>> Function(Api) fetch;
  final String Function(Map<String, dynamic>) name;
  final String Function(Map<String, dynamic>) sub;
  final String emptyTitle;
  final String emptySub;

  @override
  State<_VpLiveList> createState() => _VpLiveListState();
}

class _VpLiveListState extends State<_VpLiveList> {
  List<dynamic> _items = const [];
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
    try {
      final r = await widget.fetch(widget.api);
      if (!mounted) return;
      setState(() {
        _items = r;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load this list.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.person_off_outlined,
            emptyTitle: widget.emptyTitle,
            emptySub: widget.emptySub,
            builder: (context, items) => Column(
              children: [
                for (final s in items) ...[
                  SectionCard(
                    flat: false,
                    padding: const EdgeInsets.all(14),
                    children: [
                      Row(
                        children: [
                          CircleAvatar(
                            radius: 22,
                            backgroundColor: cs.primaryContainer,
                            child: Icon(Icons.person_outline,
                                color: cs.onPrimaryContainer),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  widget.name(s as Map<String, dynamic>),
                                  style: TextStyle(
                                      fontSize: M3Type.listSub,
                                      fontWeight: FontWeight.w600,
                                      color: cs.onSurface),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  widget.sub(s),
                                  style: TextStyle(
                                      fontSize: M3Type.small,
                                      color: cs.onSurfaceVariant),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// VP Students roster — reuses Principal's developed `PrincipalRosterScreen`
/// (search by name/admission/guardian, sort by name/roll, status chip, Add
/// student) per the owner ruling "show the most developed shared screen to the
/// other users within their scope". The raw map is preserved (looked up by id)
/// so the student detail opens with its full fields, not the slim model.
class _VpRosterScreen extends StatefulWidget {
  const _VpRosterScreen({
    required this.api,
    required this.onOpenStudent,
    required this.onAddStudent,
  });
  final Api api;
  final ValueChanged<Map<String, dynamic>> onOpenStudent;
  final VoidCallback onAddStudent;

  @override
  State<_VpRosterScreen> createState() => _VpRosterScreenState();
}

class _VpRosterScreenState extends State<_VpRosterScreen> {
  List<dynamic> _students = const [];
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
    try {
      final s = await widget.api.schoolStudents();
      if (!mounted) return;
      setState(() {
        _students = s;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the student roster.';
        _loading = false;
      });
    }
  }

  /// Recover the full raw student map (for the detail screen) by matching the
  /// slim [StudentModel] to the fetched row; fall back to a map built from the
  /// model when no row matches (e.g. after a refresh).
  Map<String, dynamic> _rawFor(StudentModel m) {
    for (final e in _students) {
      if (e is Map) {
        final map = e.cast<String, dynamic>();
        if (map['id']?.toString() == m.id.toString() ||
            map['admissionNo']?.toString() == m.admissionNo.toString()) {
          return map;
        }
      }
    }
    return <String, dynamic>{
      'id': m.id,
      'admissionNo': m.admissionNo,
      'fullName': m.fullName,
      'rollNo': m.rollNo,
      'gender': m.gender,
      'guardian': m.guardian,
      'bloodGroup': m.bloodGroup,
      'status': m.status,
    };
  }

  @override
  Widget build(BuildContext context) {
    return PrincipalRosterScreen(
      api: widget.api,
      students: _students,
      loading: _loading,
      error: _error,
      onRetry: _load,
      onOpenStudent: (m) => widget.onOpenStudent(_rawFor(m)),
      onAddStudent: widget.onAddStudent,
    );
  }
}

/// VP Proofs — LIVE read of /school/proofs, honest-blocked sign-off.
/// `proof.approve` is RBAC-granted to the VP role, but the sign-off route is
/// also @Abac delegation-gated: an ACTIVE `proof.approve` delegation from the
/// Principal is required (C88/C89). We cannot confirm one statically, so the
/// Approve action honest-blocks rather than risking a 403 NOT_DELEGATED.
class VpProofsScreen extends StatefulWidget {
  const VpProofsScreen({super.key, required this.api});
  final Api api;

  @override
  State<VpProofsScreen> createState() => _VpProofsScreenState();
}

class _VpProofsScreenState extends State<VpProofsScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _filter = 'pending';
  final Set<String> _bulkSel = {};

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
    try {
      final r = await widget.api.schoolProofs();
      if (!mounted) return;
      setState(() {
        _items = r;
        _loading = false;
        _bulkSel.clear();
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load proofs.';
        _loading = false;
      });
    }
  }

  /// Honest-block: sign-off needs an ACTIVE `proof.approve` delegation (C88/C89).
  Future<void> _approve(Map<String, dynamic> p) => showBlockedDialog(
        context,
        'Proof sign-off',
        'Signing off a proof requires an ACTIVE `proof.approve` delegation '
            'from the Principal (C88/C89, @Abac delegated on '
            'POST /school/proofs/:id/sign-off). No such delegation is '
            'confirmed for this account, so sign-off is blocked (R-1/R-2). '
            'The proof queue itself is live (GET /school/proofs).',
      );

  void _showHistory(Map<String, dynamic> p) {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Proof history'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Student: ${p['student'] ?? '—'} · ${p['cls'] ?? ''}'),
            const SizedBox(height: 8),
            Text('Version ${p['version'] ?? '1'} · ${p['created_at'] ?? '—'}'),
            const SizedBox(height: 8),
            Text('Status: ${p['status'] ?? '—'}',
                style: TextStyle(
                    color: Theme.of(ctx).colorScheme.primary,
                    fontWeight: FontWeight.w700)),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(), child: const Text('Close')),
        ],
      ),
    );
  }

  List<dynamic> get _filtered {
    if (_filter == 'pending') {
      return _items
          .where((p) =>
              '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending')
          .toList();
    }
    return _items;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final pending = _items
        .where((p) =>
            '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending')
        .length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Correction request pending',
              trailing: StatusChip('$pending pending', tone: PillTone.warn, dot: true)),
          Text(
            'Proof queue is LIVE (GET /school/proofs). Final approval is '
            'delegation-gated (C88) — Approve is blocked until an active '
            '`proof.approve` delegation exists.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 10),
          Wrap(spacing: 8, runSpacing: 8, children: [
            M3Chip('Pending ($pending)',
                selected: _filter == 'pending',
                onTap: () => setState(() => _filter = 'pending')),
            M3Chip('All',
                selected: _filter == 'all', onTap: () => setState(() => _filter = 'all')),
          ]),
          const SizedBox(height: 10),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _filtered,
            onRetry: _load,
            emptyIcon: Icons.verified_user_outlined,
            emptyTitle: 'Queue clear',
            emptySub: _filter == 'pending'
                ? 'No proofs are waiting on your approval.'
                : 'No proofs on record.',
            builder: (context, items) => Column(
              children: [
                for (final p in items) ...[
                  _proofCard(context, p as Map<String, dynamic>),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
          if (pending > 0) ...[
            const SizedBox(height: 8),
            _bulkBar(context),
          ],
        ],
      ),
    );
  }

  Widget _proofCard(BuildContext context, Map<String, dynamic> p) {
    final cs = Theme.of(context).colorScheme;
    final pending = '${p['status']}'.toLowerCase() == 'pending';
    final tags = (p['tags'] as List?)?.cast<String>() ?? const <String>[];
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (pending) ...[
              IconButton(
                visualDensity: VisualDensity.compact,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                icon: Icon(
                  _bulkSel.contains('${p['id']}')
                      ? Icons.check_box
                      : Icons.check_box_outline_blank,
                  size: 22,
                  color: _bulkSel.contains('${p['id']}')
                      ? cs.primary
                      : cs.onSurfaceVariant,
                ),
                onPressed: () => setState(() {
                  final id = '${p['id']}';
                  if (_bulkSel.contains(id)) {
                    _bulkSel.remove(id);
                  } else {
                    _bulkSel.add(id);
                  }
                }),
              ),
              const SizedBox(width: 4),
            ],
            Container(
              width: 48,
              height: 48,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: pending ? cs.primaryContainer : cs.secondaryContainer,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(Icons.badge_outlined,
                  color: pending ? cs.onPrimaryContainer : cs.onSecondaryContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('${p['id']}',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(width: 8),
                      PrPill(p['status']),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text('${p['student']} · ${p['cls']} · Roll ${p['roll']} · ${p['admission']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('proof ${p['version']} · GET /school/proofs',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  if (tags.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Wrap(spacing: 6, runSpacing: 6, children: [
                      for (final t in tags) StatusChip(t, dot: true),
                    ]),
                  ],
                ],
              ),
            ),
          ],
        ),
        if ('${p['remarks']}'.isNotEmpty) ...[
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text('${p['remarks']}',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
        ],
        const SizedBox(height: 10),
        Wrap(spacing: 8, runSpacing: 8, children: [
          PrActionChip('History',
              icon: Icons.history_outlined, onTap: () => _showHistory(p)),
        ]),
        if (pending) ...[
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: PrButton(
              'Approve proof',
              icon: Icons.thumb_up_outlined,
              onTap: () => _approve(p),
            ),
          ),
        ],
      ],
    );
  }

  Widget _bulkBar(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final pendItems = _items
        .where((p) =>
            '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending')
        .toList();
    final sel = _bulkSel
        .where((id) => pendItems.any((p) => '${(p as Map<String, dynamic>)['id']}' == id))
        .toSet();
    final nSel = sel.length;
    final disabled = nSel == 0;
    final allOn = pendItems.isNotEmpty && nSel == pendItems.length;
    return Container(
      margin: const EdgeInsets.only(top: 6),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Row(
        children: [
          InkWell(
            onTap: () => setState(() {
              if (allOn) {
                _bulkSel.clear();
              } else {
                _bulkSel
                  ..clear()
                  ..addAll(pendItems.map((p) => '${(p as Map<String, dynamic>)['id']}'));
              }
            }),
            borderRadius: BorderRadius.circular(6),
            child: Icon(
              allOn ? Icons.check_box : Icons.check_box_outline_blank,
              color: cs.primary,
              size: 22,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'Approving $nSel of ${pendItems.length} pending proof${pendItems.length == 1 ? '' : 's'}',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
          PrButton(
            'Approve selected',
            icon: Icons.thumb_up_outlined,
            onTap: disabled
                ? null
                : () => showBlockedDialog(
                      context,
                      'Bulk sign-off',
                      'No batch sign-off endpoint exists '
                          '(POST /school/proofs/:id/sign-off is single-proof '
                          'and delegation-gated). Bulk approval is blocked '
                          '(R-1/R-2).',
                    ),
            small: true,
          ),
        ],
      ),
    );
  }
}

/// VP Settings — LIVE read of /settings/client (VP holds `settings.view`),
/// honest-blocked save (VP role seed grants `settings.view` but NOT
/// `settings.manage`, so PUT /settings/:scope would 403 FORBIDDEN).
class VpSettingsScreen extends StatefulWidget {
  const VpSettingsScreen(
      {super.key, required this.api, required this.onSignOut});
  final Api api;
  final VoidCallback onSignOut;

  @override
  State<VpSettingsScreen> createState() => _VpSettingsScreenState();
}

class _VpSettingsScreenState extends State<VpSettingsScreen> {
  static const _prefs = [
    ('notify.new_proofs', 'New proofs (C36)', true),
    ('notify.complaints', 'Complaints (C37)', true),
    ('notify.notices', 'Notices', true),
    ('notify.order_updates', 'Order updates (C70)', true),
    ('notify.delivery_receipts', 'Delivery receipts (C26)', false),
    ('notify.reprint_requests', 'Reprint requests (C25)', true),
  ];
  final Map<String, bool> _values = {};
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    for (final p in _prefs) {
      _values[p.$1] = p.$3;
    }
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.settingsGet('client');
      if (!mounted) return;
      setState(() {
        for (final r in rows) {
          if (r is Map && r['key'] is String) {
            _values[r['key']] =
                r['value'] is bool ? r['value'] as bool : _values[r['key']] ?? false;
          }
        }
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// Honest-block: settings save needs `settings.manage`; the VP role seed
  /// grants only `settings.view` (migration 0012), so PUT would 403.
  Future<void> _save(String key, bool v) => showBlockedDialog(
        context,
        'Save setting',
        'Saving notification preferences requires `settings.manage` '
            '(PUT /settings/:scope). The Vice Principal role holds '
            '`settings.view` only (migration 0012), so save is blocked '
            '(R-1/R-2). Reads are live (GET /settings/client).',
      );

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const SectionHead('Settings', trailing: StatusChip('C59', dot: true)),
        Text('Which notifications you receive (live read · GET /settings/client). '
                'Saving is blocked — VP holds `settings.view`, not `settings.manage`.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            if (_loading)
              const PrSkeletonList(rows: 4)
            else
              for (final p in _prefs)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(p.$2,
                            style: TextStyle(
                                fontSize: M3Type.listSub, color: cs.onSurface)),
                      ),
                      Switch(
                        value: _values[p.$1] ?? p.$3,
                        onChanged: (v) => _save(p.$1, v),
                        activeColor: cs.primary,
                      ),
                    ],
                  ),
                ),
          ],
        ),
        const PrBanner(
          icon: Icons.notifications_none_outlined,
          child: Text(
            'Changes require `settings.manage` (Principal / platform). '
            'The Vice Principal can view but not modify.',
          ),
        ),
        const SizedBox(height: 16),
        // ── Sign out (prototype: `btn error block` at the bottom of Settings) ──
        FilledButton.icon(
          onPressed: widget.onSignOut,
          style: FilledButton.styleFrom(
            backgroundColor: cs.errorContainer,
            foregroundColor: cs.onErrorContainer,
          ),
          icon: const Icon(Icons.logout, size: 18),
          label: const Text('Sign out'),
        ),
      ],
    );
  }
}

/// Honest blocked-state screen: a screen with NO confirmed school-scoped
/// endpoint for the role renders a clear explanation, and the reason dialog
/// (showBlockedDialog) names the missing endpoint / rule on tap.
class VpBlockedScreen extends StatelessWidget {
  const VpBlockedScreen({super.key, required this.title, required this.reason});
  final String title;
  final String reason;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        SectionHead(title,
            trailing: const StatusChip('Blocked', tone: PillTone.warn, dot: true)),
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
                color: cs.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(18),
              ),
              child: Icon(Icons.lock_outline, color: cs.onSurfaceVariant, size: 32),
            ),
            const SizedBox(height: 16),
            Text('$title is not available for the Vice Principal.',
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            const SizedBox(height: 8),
            Text(reason,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: PrButton(
                'Why is this blocked?',
                icon: Icons.info_outline,
                outlined: true,
                onTap: () => showBlockedDialog(context, title, reason),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
