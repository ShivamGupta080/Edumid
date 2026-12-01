import 'package:flutter/material.dart';

import 'sp_data.dart';
import 'sp_screens.dart';
import 'sp_screens_more.dart';
import 'sp_screens_ops.dart';
import 'sp_theme.dart';

/// Super Principal app — the ADR-004 multi-campus role.
///
/// Boots to a CAMPUS GATE (approved design): pick a campus (or ALL) and confirm
/// before any nav is reachable. The whole app then runs inside that scope.
/// The scope resolver drives every section — no base single-unit data leaks in.
class SuperPrincipalApp extends StatefulWidget {
  const SuperPrincipalApp({super.key});

  @override
  State<SuperPrincipalApp> createState() => _SuperPrincipalAppState();
}

class _SuperPrincipalAppState extends State<SuperPrincipalApp> {
  SpScope _scope = SpScope.notChosen();

  void _setScope(SpScope s) => setState(() => _scope = s);

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: SpTheme.light(),
      child: _scope.isNotChosen
          ? _CampusGate(
              onConfirm: (s) => _setScope(s),
            )
          : _SpShell(scope: _scope, onSelectScope: _setScope),
    );
  }
}

/// Campus gate — the NOT-CHOSEN sentinel screen. Confirm is disabled until a
/// campus (or ALL) is picked; the gate never fires when scope is ALL by default.
class _CampusGate extends StatefulWidget {
  const _CampusGate({required this.onConfirm});
  final ValueChanged<SpScope> onConfirm;

  @override
  State<_CampusGate> createState() => _CampusGateState();
}

class _CampusGateState extends State<_CampusGate> {
  String? _picked;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Super Principal · Select campus')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'You oversee multiple campuses. Pick which to work in, '
            'or All campuses for consolidated oversight.',
            style: theme.textTheme.bodyMedium,
          ),
          const SizedBox(height: 12),
          _campusCard(null, 'All campuses',
              'Consolidated oversight across ${spDemoCampuses.length} campuses'),
          for (final c in spDemoCampuses)
            _campusCard(c.code, c.name, '${c.code} · ${c.principal}'),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _picked == null
                ? null
                : () => widget.onConfirm(
                    _picked == SpScope.allScope
                        ? SpScope.all()
                        : SpScope.campus(_picked!)),
            child: const Text('Confirm scope'),
          ),
        ],
      ),
    );
  }

  Widget _campusCard(String? code, String title, String subtitle) {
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
class _SpShell extends StatefulWidget {
  const _SpShell({required this.scope, required this.onSelectScope});
  final SpScope scope;
  final ValueChanged<SpScope> onSelectScope;

  @override
  State<_SpShell> createState() => _SpShellState();
}

class _SpShellState extends State<_SpShell> {
  String _current = 'principal';

  static const List<String> _core = ['principal', 'campuses', 'attendance', 'proofs'];

  /// The full 36-screen inventory from the approved prototype SCREENS array.
  static const List<String> _allScreens = [
    'principal', 'campuses', 'campus', 'projects', 'studio', 'datahome', 'data',
    'classes', 'student', 'attendance', 'attdetail', 'proofs', 'orders',
    'delivery', 'reprints', 'complaints', 'notices', 'settings', 'formset',
    'profile', 'teachers', 'staff', 'transport', 'reports', 'products',
    'product', 'pupdates', 'social', 'access', 'activity', 'purchase',
    'requests', 'newrequest', 'newstudent', 'checkout', 'idcard',
  ];

  static const Map<String, String> _titles = {
    'principal': 'Dashboard',
    'campuses': 'Campuses',
    'attendance': 'Attendance',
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
    'projects': 'Projects',
    'studio': 'Design Studio',
    'requests': 'Requests',
    'social': 'Social',
    'activity': 'Activity',
    'access': 'Access',
    'purchase': 'Purchase',
    'idcard': 'ID Card',
    'classes': 'Classes',
    'student': 'Student',
    'data': 'Data',
    'checkout': 'Checkout',
  };

  SpAggregates get _agg =>
      SpAggregates(widget.scope.resolve(spDemoCampuses));

  void _openMore() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) {
        final more = _allScreens
            .where((s) => !_core.contains(s) && s != 'profile')
            .toList();
        return SafeArea(
          child: ListView(
            shrinkWrap: true,
            children: [
              for (final s in more)
                ListTile(
                  leading: const Icon(Icons.chevron_right),
                  title: Text(_titles[s] ?? s),
                  onTap: () {
                    Navigator.pop(ctx);
                    setState(() => _current = s);
                  },
                ),
            ],
          ),
        );
      },
    );
  }

  Widget _bodyFor(String id) {
    switch (id) {
      case 'principal':
        return SpDashboardScreen(agg: _agg);
      case 'campuses':
        return SpCampusesScreen(agg: _agg);
      case 'attendance':
        return SpAttendanceScreen(agg: _agg);
      case 'proofs':
        return SpProofsScreen(agg: _agg);
      case 'profile':
        return SpProfileScreen(
            scope: widget.scope, onSelectScope: () => _pickScope());
      case 'data':
        return SpDataScreen(agg: _agg);
      case 'classes':
        return SpClassesScreen(agg: _agg);
      case 'teachers':
        return SpTeachersScreen(agg: _agg);
      case 'staff':
        return SpStaffScreen(agg: _agg);
      case 'transport':
        return SpTransportScreen(agg: _agg);
      case 'orders':
        return SpOrdersScreen(agg: _agg);
      case 'delivery':
        return SpDeliveryScreen(agg: _agg);
      case 'reprints':
        return SpReprintsScreen(agg: _agg);
      case 'complaints':
        return SpComplaintsScreen(agg: _agg);
      case 'notices':
        return SpNoticesScreen(agg: _agg);
      case 'reports':
        return SpReportsScreen(agg: _agg);
      case 'settings':
        return SpSettingsScreen(agg: _agg);
      case 'campus':
        return SpCampusDetailScreen(agg: _agg);
      case 'projects':
        return SpProjectsScreen(agg: _agg);
      case 'studio':
        return SpStudioScreen(agg: _agg);
      case 'datahome':
        return SpDataHomeScreen(agg: _agg);
      case 'student':
        return SpStudentScreen(agg: _agg);
      case 'attdetail':
        return SpAttDetailScreen(agg: _agg);
      case 'formset':
        return SpFormsetScreen(agg: _agg);
      case 'products':
        return SpProductsScreen(agg: _agg);
      case 'product':
        return SpProductScreen(agg: _agg);
      case 'pupdates':
        return SpPUpdatesScreen(agg: _agg);
      case 'social':
        return SpSocialScreen(agg: _agg);
      case 'access':
        return SpAccessScreen(agg: _agg);
      case 'activity':
        return SpActivityScreen(agg: _agg);
      case 'purchase':
        return SpPurchaseScreen(agg: _agg);
      case 'requests':
        return SpRequestsScreen(agg: _agg);
      case 'newrequest':
        return SpNewRequestScreen(agg: _agg);
      case 'newstudent':
        return SpNewStudentScreen(agg: _agg);
      case 'checkout':
        return SpCheckoutScreen(agg: _agg);
      case 'idcard':
        return SpIdCardScreen(agg: _agg);
      default:
        return SpPlaceholderScreen(title: _titles[id] ?? id);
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
                widget.onSelectScope(SpScope.all());
              },
            ),
            for (final c in spDemoCampuses)
              ListTile(
                title: Text(c.name),
                subtitle: Text(c.code),
                onTap: () {
                  Navigator.pop(ctx);
                  widget.onSelectScope(SpScope.campus(c.code));
                },
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final scopeLabel = widget.scope.isAll
        ? 'All'
        : (widget.scope.isSingle ? widget.scope.value : '');
    return Scaffold(
      appBar: AppBar(
        title: Text('EdumID · Super Principal — ${_titles[_current] ?? _current}'),
        actions: [
          ActionChip(
            avatar: const Icon(Icons.apartment, size: 16),
            label: Text(scopeLabel),
            onPressed: _pickScope,
          ),
          IconButton(
            icon: const Icon(Icons.person),
            onPressed: () => setState(() => _current = 'profile'),
          ),
        ],
      ),
      body: _bodyFor(_current),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _core.contains(_current) ? _core.indexOf(_current) : 3,
        onDestinationSelected: (i) {
          if (i == 3) {
            _openMore();
          } else {
            setState(() => _current = _core[i]);
          }
        },
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.apartment), label: 'Campuses'),
          NavigationDestination(
              icon: Icon(Icons.fact_check), label: 'Attendance'),
          NavigationDestination(
              icon: Icon(Icons.verified_user), label: 'Proofs'),
          NavigationDestination(icon: Icon(Icons.more_horiz), label: 'More'),
        ],
      ),
    );
  }
}
