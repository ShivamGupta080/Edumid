import 'package:flutter/material.dart';

import '../api.dart';
import '../principal/principal_access.dart';
import '../principal/principal_addclass.dart';
import '../principal/principal_extras.dart';
import '../principal/principal_forms.dart';
import '../principal/principal_members.dart';
import '../principal/principal_ops.dart';
import '../principal/principal_roster.dart';
import '../principal/principal_vorder.dart';
import '../principal/principal_widgets.dart';
import 'sp_data.dart';
import 'sp_live.dart';
import 'sp_theme.dart';

/// Super Principal app — the ADR-004 multi-campus role.
///
/// LIVE (was sample-only): threads the real [Api] and boots to the CAMPUS GATE
/// (approved design) — pick a campus (or ALL) and confirm before any nav is
/// reachable; the whole app then runs inside that scope. The campus list is
/// discovered from the server (`GET /auth/contexts`), and every section reads the
/// client-scoped `/school/*`, `/client/*` and `/settings/*` endpoints the
/// super_principal role may call (each guard verified before wiring). Screens
/// with no confirmed endpoint/permission are honest-blocked — no cross-campus
/// leak, no fake success, no dead button (C22 / R-1 / R-2).
class SuperPrincipalApp extends StatefulWidget {
  const SuperPrincipalApp({super.key, required this.api, this.role});
  final Api api;

  /// The server-resolved role key (e.g. `super_principal`). Used to render the
  /// prototype's hero role line; never sent anywhere.
  final String? role;

  @override
  State<SuperPrincipalApp> createState() => _SuperPrincipalAppState();
}

class _SuperPrincipalAppState extends State<SuperPrincipalApp> {
  SpScope _scope = SpScope.notChosen();
  String _scopeLabel = '';

  void _setScope(SpScope s, String label) =>
      setState(() {
        _scope = s;
        _scopeLabel = label;
      });

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: SpTheme.light(),
      child: _scope.isNotChosen
          ? _CampusGate(api: widget.api, onConfirm: _setScope)
          : _SpShell(
              api: widget.api,
              role: widget.role,
              scope: _scope,
              scopeLabel: _scopeLabel,
              onSelectScope: _setScope,
            ),
    );
  }
}

/// Campus gate — the NOT-CHOSEN sentinel screen. The campus list is LIVE from
/// `GET /auth/contexts` (the SP's school memberships) — never a client-side
/// sample list. Confirm is disabled until a campus (or ALL) is picked.
class _CampusGate extends StatefulWidget {
  const _CampusGate({required this.api, required this.onConfirm});
  final Api api;
  final void Function(SpScope scope, String label) onConfirm;

  @override
  State<_CampusGate> createState() => _CampusGateState();
}

class _CampusGateState extends State<_CampusGate> {
  String? _picked; // null | '__ALL__' | campusId
  List<SpCampus> _campuses = const [];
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
      final memberships = await widget.api.schoolContexts();
      if (!mounted) return;
      setState(() {
        _campuses = [
          for (final m in memberships)
            if (m is Map && m['contextType'] == 'school')
              SpCampus.fromMembership(Map<String, dynamic>.from(m)),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load your campuses. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  void _confirm() {
    if (_picked == null) return;
    if (_picked == '__ALL__') {
      widget.onConfirm(SpScope.all(), 'All campuses');
    } else {
      final c = _campuses.firstWhere((c) => c.campusId == _picked);
      widget.onConfirm(SpScope.campus(c.campusId), c.name);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Super Principal · Select campus')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    PrError(message: _error!, onRetry: _load),
                  ],
                )
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Text(
                      'You oversee multiple campuses. Pick which to work in, '
                      'or All campuses for consolidated oversight.',
                      style: theme.textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 12),
                    _campusCard(
                        '__ALL__', 'All campuses', 'Consolidated oversight'),
                    for (final c in _campuses)
                      _campusCard(c.campusId, c.name, c.code),
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: _picked == null ? null : _confirm,
                      child: const Text('Confirm scope'),
                    ),
                  ],
                ),
    );
  }

  Widget _campusCard(String code, String title, String subtitle) {
    final selected = _picked == code;
    final scheme = Theme.of(context).colorScheme;
    return Card(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(
          color: selected ? scheme.primary : scheme.outlineVariant,
          width: selected ? 2 : 1,
        ),
      ),
      child: ListTile(
        leading: Icon(
          selected ? Icons.radio_button_checked : Icons.radio_button_off,
          color: selected ? scheme.primary : scheme.onSurfaceVariant,
        ),
        title: Text(title),
        subtitle: Text(subtitle),
        onTap: () => setState(() => _picked = code),
      ),
    );
  }
}

/// The in-scope shell: 5-item bottom nav (M3 cap) + More sheet for the rest.
/// Threads the real [Api] into every wired screen.
class _SpShell extends StatefulWidget {
  const _SpShell({
    required this.api,
    this.role,
    required this.scope,
    required this.scopeLabel,
    required this.onSelectScope,
  });
  final Api api;
  final String? role;
  final SpScope scope;
  final String scopeLabel;
  final void Function(SpScope scope, String label) onSelectScope;

  @override
  State<_SpShell> createState() => _SpShellState();
}

class _SpShellState extends State<_SpShell> {
  String _current = 'principal';
  final List<String> _stack = [];
  String _campusName = '';
  String _campusCode = '';
  String _productId = 'p1';
  Map<String, dynamic>? _student;

  /// Core bottom-nav destinations (M3 caps at 5; More sheet for the rest).
  /// The four bottom-nav tab routes (prototype NAV): Home / Campuses / Data /
  /// Attendance / More. `datahome` is the Data hub.
  static const List<String> _core = [
    'principal', 'campuses', 'datahome', 'attendance',
  ];

  static const Map<String, String> _titles = {
    'principal': 'Dashboard',
    'campuses': 'Campuses',
    'campus': 'Campus',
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
    'teachers': 'Teachers',
    'staff': 'Staff',
    'transport': 'Transport',
    'reports': 'Reports',
    'products': 'Products',
    'product': 'Product',
    'projects': 'Projects',
    'studio': 'Design Studio',
    'requests': 'Requests',
    'social': 'Social',
    'activity': 'Activity',
    'access': 'Access',
    'purchase': 'Purchase',
    'idcard': 'ID Card',
    'classes': 'Classes',
    'addclass': 'Add Class',
    'student': 'Students',
    'studentdetail': 'Student',
    'data': 'Student Data',
    'datahome': 'Data',
    'formset': 'Form Set',
    'checkout': 'Checkout',
    'newrequest': 'New Request',
    'newstudent': 'New Student',
    'newteacher': 'Add Teacher',
    'newstaff': 'Add Staff',
    'pupdates': 'Product Updates',
  };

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

  /// Honest blocked action for a reused screen's action button.
  void _blockedAction(String title, String reason) =>
      showBlockedDialog(context, title, reason);

  /// The prototype's MORE_ITEMS (20) in exact order and long label. Each route
  /// id exists in `_allScreens` and is handled by `_bodyFor`. Labels are the
  /// prototype's long labels, not the short `_titles` ones.
  static const List<(String, String)> _moreItems = [
    ('profile', 'My Profile'),
    ('teachers', 'Teachers'),
    ('staff', 'School Staff'),
    ('transport', 'Transport'),
    ('reports', 'School Reports'),
    ('projects', 'Projects'),
    ('orders', 'Order progress'),
    ('delivery', 'Delivery'),
    ('idcard', 'Student ID Cards'),
    ('reprints', 'Reprints'),
    ('complaints', 'Complaints'),
    ('notices', 'Notices'),
    ('settings', 'Settings'),
    ('products', 'Product Gallery'),
    ('pupdates', 'Product Updates'),
    ('social', 'Recognition'),
    ('access', 'User Access'),
    ('activity', 'App Activity'),
    ('purchase', 'Purchase Orders'),
    ('requests', 'Order Requests'),
  ];

  void _openMore() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final (route, label) in _moreItems)
              ListTile(
                leading: const Icon(Icons.chevron_right),
                title: Text(label),
                onTap: () {
                  Navigator.pop(ctx);
                  _go(route);
                },
              ),
          ],
        ),
      ),
    );
  }

  /// The prototype's `.hero-sub` role line ("Super Principal · Group Head"),
  /// derived from the server-resolved role key — never hard-coded. Falls back
  /// to the raw key if it is unexpected.
  String get _roleLabel => switch (widget.role?.toLowerCase()) {
        'super_principal' => 'Super Principal · Group Head',
        _ => widget.role ?? 'Super Principal',
      };

  Widget _bodyFor(String id) {
    switch (id) {
      case 'principal':
        return SpDashboardScreen(
            api: widget.api, roleLabel: _roleLabel, onOpen: _go);
      case 'campuses':
        return SpCampusesScreen(
          api: widget.api,
          onOpenCampus: (c) {
            _campusName = c.name;
            _campusCode = c.code;
            _go('campus');
          },
        );
      case 'campus':
        return SpCampusDetailScreen(
          api: widget.api,
          campusName: _campusName,
          campusCode: _campusCode,
          onBack: _back,
        );
      case 'attendance':
        return AttendanceScreen(api: widget.api);
      case 'attdetail':
        return AttDetailScreen(onBack: _back);
      case 'proofs':
        return SpProofsScreen(api: widget.api);
      case 'student':
        return _SpRosterScreen(
          api: widget.api,
          onOpenStudent: (s) {
            _student = s;
            _go('studentdetail');
          },
          onAddStudent: () => _go('newstudent'),
        );
      case 'classes':
        return ClassesScreen(
          api: widget.api,
          onAddClass: () => _go('addclass'),
        );
      case 'addclass':
        return AddClassScreen(api: widget.api);
      case 'teachers':
        return TeachersScreen(api: widget.api, onAdd: () => _go('newteacher'));
      case 'newteacher':
        return NewMemberScreen(
            api: widget.api, kind: 'teacher', onDone: _back);
      case 'staff':
        return StaffScreen(api: widget.api, onAdd: () => _go('newstaff'));
      case 'newstaff':
        return NewMemberScreen(api: widget.api, kind: 'staff', onDone: _back);
      case 'transport':
        return TransportScreen(api: widget.api);
      case 'reports':
        return ReportsScreen(api: widget.api);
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
        return SpSettingsScreen(api: widget.api);
      case 'formset':
        return FormsetScreen(api: widget.api);
      case 'newstudent':
        return NewStudentScreen(api: widget.api, onDone: _back);
      case 'profile':
        return ProfileScreen(api: widget.api);
      case 'products':
        return ProductsScreen(
          api: widget.api,
          onOpen: (pid) {
            _productId = pid;
            _go('product');
          },
        );
      case 'product':
        return ProductScreen(
          productId: _productId,
          onCheckout: () => _blockedAction(
            'Checkout',
            'Order checkout is a finance action (C22) — POST checkout places a '
                'billed order, and the Super Principal has no finance scope. '
                'The product catalogue is live (GET /public/catalog).',
          ),
          onBack: _back,
        );
      // ── LIVE: confirmed client-scoped endpoints for the Super Principal ──
      case 'projects':
        // GET /school/projects (client-scoped, no permission gate) — the
        // campus's design templates (master designs). The prototype's client-
        // project stage stats are not exposed by this endpoint and render as
        // the honest em-dash (C28), never a fabricated count.
        // Cross-campus (ODR-3): the SP is a multi-campus consolidation role —
        // read ALL their assigned campuses' projects, not just the single
        // client the old /school/projects endpoint was scoped to.
        return SpProjectsScreen(api: widget.api, crossCampus: true);
      case 'access':
        // GET /school/access + POST /school/access/:userId/… — the backend
        // NATIVE campus-authority set includes super_principal, so the SP may
        // govern access states on its own campus(es) (C61/C62/C66).
        return AccessScreen(api: widget.api);
      // ── LIVE: Principal's developed data section (client-scoped endpoints:
      // schoolOverview / schoolClasses / schoolTeachers / schoolStudents /
      // schoolProfile) — shared to the Super Principal per the owner ruling
      // "whatever Principal can do, the Super Principal / Owner / VP may also
      // do within their scope" + the prototype has 'data'/'datahome' in SCREENS.
      case 'data':
        return IdCardTrackerScreen(
          api: widget.api,
          onOpenStudent: (s) {
            _student = s;
            _go('studentdetail');
          },
        );
      case 'datahome':
        return DataHomeScreen(api: widget.api, onOpen: _go);
      case 'studentdetail':
        return StudentDetailScreen(
          api: widget.api,
          onBack: _back,
          student: _student ?? const <String, dynamic>{},
        );
      case 'studio':
      case 'pupdates':
      case 'social':
      case 'activity':
      case 'requests':
      case 'newrequest':
      case 'checkout':
      case 'idcard':
        return SpBlockedScreen(
          title: _titles[id] ?? id,
          reason: _blockedReason(id),
        );
      case 'purchase':
        // clientOrders IS client-scoped (@RequireScope('client')) — the SP
        // shares Principal's live PurchaseScreen (D5-adjacent ruling).
        return PurchaseScreen(api: widget.api);
      default:
        return SpBlockedScreen(
          title: _titles[id] ?? id,
          reason: 'No confirmed client-scoped endpoint for the Super Principal '
              'on this screen (R-1/R-2).',
        );
    }
  }

  /// Honest, per-screen reason for a screen with no confirmed endpoint.
  String _blockedReason(String id) {
    switch (id) {
      case 'studio':
        return 'Card Design Studio is a web-portal console — no client-scoped '
            'school endpoint (R-1).';
      case 'pupdates':
        return 'Production updates are reported by the vendor — no '
            'client-scoped school endpoint for the Super Principal (R-1).';
      case 'social':
        return 'Growth posts are authored on the web portal — no client-scoped '
            'school endpoint (R-1).';
      case 'activity':
        return 'Campus usage activity is a portal console — no client-scoped '
            'school endpoint (R-1).';
      case 'requests':
        return 'Vendor requests are vendor-facing — no client-scoped school '
            'endpoint for the Super Principal (R-1).';
      case 'newrequest':
        return 'New Request is a vendor-facing form — no client-scoped school '
            'endpoint for the Super Principal (R-1).';
      case 'checkout':
        return 'Order checkout is a finance action (C22) — the Super Principal '
            'has no finance scope (R-2).';
      case 'idcard':
        return 'Per-student ID-card printing is vendor-side — no client-scoped '
            'school endpoint for the Super Principal (R-1).';
      default:
        return 'No confirmed client-scoped endpoint for the Super Principal on '
            'this screen (R-1/R-2).';
    }
  }

  void _pickScope() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            ListTile(
              leading: const Icon(Icons.done),
              title: const Text('All campuses'),
              onTap: () {
                Navigator.pop(ctx);
                widget.onSelectScope(SpScope.all(), 'All campuses');
              },
            ),
            ListTile(
              title: Text(widget.scopeLabel),
              subtitle: const Text('Current campus in scope'),
              onTap: () => Navigator.pop(ctx),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(
              'EdumID · Super Principal — ${_titles[_current] ?? _current}'),
          actions: [
            ActionChip(
              avatar: const Icon(Icons.apartment, size: 16),
              label: Text(widget.scopeLabel),
              onPressed: _pickScope,
            ),
            IconButton(
              icon: const Icon(Icons.person),
              onPressed: () => _go('profile'),
            ),
          ],
        ),
        body: _bodyFor(_current),
        bottomNavigationBar: NavigationBar(
          selectedIndex:
              _core.contains(_current) ? _core.indexOf(_current) : _core.length,
          onDestinationSelected: (i) {
            // Last destination is the More sheet; the first _core.length are
            // real routes. Guard against index drift (M3 caps at 5).
            if (i >= _core.length) {
              _openMore();
            } else {
              _go(_core[i]);
            }
          },
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home), label: 'Home'),
            NavigationDestination(
                icon: Icon(Icons.apartment), label: 'Campuses'),
            NavigationDestination(icon: Icon(Icons.groups), label: 'Data'),
            NavigationDestination(
                icon: Icon(Icons.calendar_month), label: 'Attendance'),
            NavigationDestination(icon: Icon(Icons.more_horiz), label: 'More'),
          ],
        ),
      ),
    );
  }
}

/// Super Principal Students roster — reuses Principal's developed
/// `PrincipalRosterScreen` (search by name/admission/guardian, sort by
/// name/roll, status chip, Add student) per the owner ruling "show the most
/// developed shared screen to the other users within their scope". The raw map
/// is preserved (looked up by id) so the student detail opens with full fields.
class _SpRosterScreen extends StatefulWidget {
  const _SpRosterScreen({
    required this.api,
    required this.onOpenStudent,
    required this.onAddStudent,
  });
  final Api api;
  final ValueChanged<Map<String, dynamic>> onOpenStudent;
  final VoidCallback onAddStudent;

  @override
  State<_SpRosterScreen> createState() => _SpRosterScreenState();
}

class _SpRosterScreenState extends State<_SpRosterScreen> {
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
