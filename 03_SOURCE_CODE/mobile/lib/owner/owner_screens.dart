import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../core/theme/hermes_theme.dart';
import '../core/widgets/count_up.dart';
import '../core/widgets/hermes_cards.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';
import '../core/widgets/aurora_background.dart';
import '../core/motion/edumid_glass_card.dart';
import '../core/motion/edumid_gradient_border.dart';
import '../core/motion/edumid_screen_enter.dart';
import '../core/motion/edumid_pressable.dart';
import '../core/motion/edumid_motion_theme.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'owner_data.dart';
import 'owner_home_metrics.dart';

// Honest reasons — each names the missing endpoint / rule. The Owner is the
// top-level `super_admin`; the guards PERMIT it, so a block here is only used
// where no endpoint exists at all, or where the service hard-requires a campus
// (`client`) scope the platform token does not carry (NO_CLIENT_SCOPE).

// NOTE: kProjects (the Owner Projects honest-block reason) was REMOVED — the
// Owner Projects tile is now LIVE via the cross-campus GET /projects route
// (OwnerProjectsScreen, ODR-3). Design & Proof Studio remains honestly-blocked
// (kStudio): no cross-campus design-batch/change-READ endpoint exists for the
// platform Owner yet.

const String kStudio =
    'Design & Proof Studio (design.*) endpoints DO exist and the Owner passes '
    'the guards, but the full 7-stage workflow (design list → instance create → '
    'field-map → proof generate → proof lock → batch release) needs a design '
    'project context that is not wired in this port yet.';

const String kAttAlerts =
    'No backend endpoint serves Attendance Alerts (SMS / call / summary '
    'broadcast). The notification module has no school-wide alert-send route '
    'confirmed for the Owner, so this screen is blocked.';

const String kPupdates =
    'No backend endpoint serves product suggestions. The prototype\u2019s '
    '"suggested to you" list has no /suggestions route in the backend, so '
    'Product Updates is blocked (sample list shown for structure only).';

const String kSocial =
    'No backend endpoint serves Social & Recognition (share / reach). There is '
    'no recognition or share route in the backend, so this screen is blocked '
    '(sample posts shown for structure only).';

const String kPurchase =
    'No backend endpoint serves school-side purchase-order placement. Ordering '
    'a product from the school side has no POST route (the catalog is read-only '
    'and order creation is vendor-side), so Purchase Orders is blocked.';

const String kCheckout =
    'No backend endpoint serves school-side checkout / order placement (the '
    'catalog is read-only; cart + payment are vendor-side). Checkout is '
    'blocked rather than faking an order.';

// ============================================================================
// Shared small building blocks
// ============================================================================

/// The prototype's `.stat-card` (icon + value + label + optional delta).
class _Stat extends StatelessWidget {
  const _Stat({required this.icon, required this.value, required this.label,
      this.delta, this.up = true, this.tone = 0, this.onTap});
  final IconData icon;
  final Object? value;
  final String label;
  final String? delta;
  final bool up;
  final int tone;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final accent = [HermesExt.cyan, HermesExt.violet, HermesExt.pink, HermesExt.mint][tone % 4];
    return PressScale(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: cs.surfaceContainerLow,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Row(children: [
          IconMotion(
            kind: IconMotionKind.float,
            child: Container(
              width: 40, height: 40,
              decoration: BoxDecoration(
                color: accent.withOpacity(.16),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, size: 20, color: accent),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            CountUpText('$value', style: TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w700, color: cs.onSurface)),
            Text(label, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            if (delta != null)
              Text(delta!, style: TextStyle(fontSize: M3Type.tiny, color: up ? cs.primary : cs.error)),
          ])),
        ]),
      ),
    );
  }
}

/// A 2-up grid of [_Stat] cards (`.stat-grid`).
class _StatGrid extends StatelessWidget {
  const _StatGrid({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (var i = 0; i < children.length; i += 2)
          Padding(
            padding: EdgeInsets.only(bottom: i + 2 < children.length ? 12 : 0),
            child: Row(children: [
              Expanded(child: children[i]),
              if (i + 1 < children.length) ...[
                const SizedBox(width: 12),
                Expanded(child: children[i + 1]),
              ] else
                const Expanded(child: SizedBox()),
            ]),
          ),
      ],
    );
  }
}

/// A section header (`.screen-head`): title + optional trailing action.
class _Head extends StatelessWidget {
  const _Head(this.title, {this.actionLabel, this.onAction, this.top = 22});
  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;
  final double top;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: EdgeInsets.only(top: top, bottom: 10),
      child: Row(children: [
        Expanded(child: Text(title, style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface))),
        if (actionLabel != null)
          PrActionChip(actionLabel!, onTap: onAction),
      ]),
    );
  }
}

/// The prototype's `snap-tile` grid cell: icon + value + label, tappable.
class _SnapTile extends StatelessWidget {
  const _SnapTile({required this.icon, required this.value, required this.label,
      required this.onTap});
  final IconData icon;
  final Object? value;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: cs.surfaceContainerLow,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, size: 20, color: cs.primary),
          const SizedBox(height: 8),
          Text('$value', style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
          Text(label, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ]),
      ),
    );
  }
}

/// A 3-column grid of [_SnapTile]s (`.snap-grid`).
class _SnapGrid extends StatelessWidget {
  const _SnapGrid({required this.tiles});
  final List<_SnapTile> tiles;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < tiles.length; i += 3) {
      final slice = <Widget>[...tiles.sublist(i, (i + 3).clamp(0, tiles.length))];
      while (slice.length < 3) {
        // Grid alignment filler: NOT a tappable tile. An empty _SnapTile would
        // render a tappable circle affordance that does nothing (dead control).
        slice.add(const SizedBox.shrink());
      }
      rows.add(Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(children: [
          for (var j = 0; j < slice.length; j++) ...[
            Expanded(child: slice[j]),
            if (j < slice.length - 1) const SizedBox(width: 10),
          ],
        ]),
      ));
    }
    return Column(children: rows);
  }
}

/// A quick-action KPI tile (`.kpi-tile`).
class _QuickTile extends StatelessWidget {
  const _QuickTile({required this.icon, required this.title, required this.sub,
      required this.onTap});
  final IconData icon;
  final String title;
  final String sub;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: cs.secondaryContainer,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, size: 22, color: cs.onSecondaryContainer),
          const SizedBox(height: 8),
          Text(title, style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSecondaryContainer)),
          Text(sub, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSecondaryContainer.withOpacity(.8))),
        ]),
      ),
    );
  }
}

/// A generic tappable list row with a trailing chevron.
class _ListRow extends StatelessWidget {
  const _ListRow({required this.icon, required this.title, this.sub,
      this.trailing, this.onTap});
  final IconData icon;
  final String title;
  final String? sub;
  final String? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListTile(
      onTap: onTap,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14),
      leading: Icon(icon, color: cs.primary),
      title: Text(title, style: TextStyle(fontSize: M3Type.listTitle, color: cs.onSurface)),
      subtitle: sub == null ? null : Text(sub!, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
      // No chevron when the row is not navigable — never show a dead-tappable
      // affordance. A disabled row renders as informational only.
      trailing: Row(mainAxisSize: MainAxisSize.min, children: [
        if (trailing != null) M3Badge(trailing!),
        if (onTap != null) const Icon(Icons.chevron_right),
      ]),
    );
  }
}

/// A blocked-screen hero (used for honest-block More-sheet routes).
class _BlockedScreen extends StatelessWidget {
  const _BlockedScreen({required this.icon, required this.title, required this.sub,
      required this.reason, required this.onBlocked});
  final IconData icon;
  final String title;
  final String sub;
  final String reason;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        HermesHero(
          initials: title.split(' ').map((w) => w.isNotEmpty ? w[0] : '').take(2).join(),
          name: title,
          subtitle: sub,
          avatarSize: 48,
        ),
        const SizedBox(height: 16),
        PrBanner(icon: Icons.lock_outline, child: Text(reason)),
        const SizedBox(height: 14),
        PrButton('Open $title', icon: Icons.lock_outline, onTap: () => onBlocked(title, reason)),
      ],
    );
  }
}

// ============================================================================
// HOME (LIVE: /school/overview) — principal
// ============================================================================

class OwnerHomeScreen extends StatefulWidget {
  const OwnerHomeScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final void Function(String) onOpen;

  @override
  State<OwnerHomeScreen> createState() => _OwnerHomeScreenState();
}

class _OwnerHomeScreenState extends State<OwnerHomeScreen> {
  Map<String, dynamic>? _ov;
  List<dynamic>? _proofs, _complaints, _reprints, _shipments, _orders,
      _staff, _drivers, _catalog, _notices;
  Map<String, dynamic>? _attendance;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    // Aggregation: each contract read is independent — one endpoint's 403/[]
    // must not blank the others (per-endpoint try/catch). _schoolList already
    // returns [] on 403/empty; the two map reads (overview / attendance) are
    // isolated so a failure leaves an empty map, not a fabricated count.
    final lists = await Future.wait<List<dynamic>>([
      _safeList(widget.api.schoolProofs),
      _safeList(widget.api.schoolComplaints),
      _safeList(widget.api.reprintRequests),
      _safeList(widget.api.clientShipments),
      _safeList(widget.api.clientOrders),
      _safeList(widget.api.schoolStaff),
      _safeList(widget.api.transportDrivers),
      _safeList(widget.api.catalog),
      _safeList(widget.api.schoolNotices),
    ]);
    final ov = await _safeMap(widget.api.schoolOverview);
    final att = await _safeMap(() => widget.api.attendanceSummary(const {}));
    if (!mounted) return;
    setState(() {
      _proofs = lists[0];
      _complaints = lists[1];
      _reprints = lists[2];
      _shipments = lists[3];
      _orders = lists[4];
      _staff = lists[5];
      _drivers = lists[6];
      _catalog = lists[7];
      _notices = lists[8];
      _ov = ov;
      _attendance = att;
      _loading = false;
    });
  }

  Future<List<dynamic>> _safeList(Future<List<dynamic>> Function() f) async {
    try { return await f(); } catch (_) { return const []; }
  }

  Future<Map<String, dynamic>> _safeMap(
      Future<Map<String, dynamic>> Function() f) async {
    try { return await f(); } catch (_) { return const {}; }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Every metric below is derived from the live rows fetched in _load() —
    // no sample (OData) fallback, so an empty backend renders 0 / an honest '—'.
    final m = OwnerHomeMetrics.from(
      overview: _ov ?? const <String, dynamic>{},
      proofs: _proofs ?? const [],
      complaints: _complaints ?? const [],
      reprints: _reprints ?? const [],
      shipments: _shipments ?? const [],
      orders: _orders ?? const [],
      attendance: _attendance ?? const <String, dynamic>{},
      staff: _staff ?? const [],
      drivers: _drivers ?? const [],
      catalog: _catalog ?? const [],
      notices: _notices ?? const [],
    );

    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }

    final queue = [
      _ListRow(icon: Icons.fact_check_outlined, title: 'Correction request pending',
          sub: 'C36 · default final approver', trailing: '${m.proofPending}',
          onTap: () => widget.onOpen('proofs')),
      _ListRow(icon: Icons.refresh_outlined, title: 'Reprints with you',
          sub: 'C25 · final approval', trailing: '${m.reprintsWithPrincipal}',
          onTap: () => widget.onOpen('reprints')),
      _ListRow(icon: Icons.local_shipping_outlined, title: 'Delivery discrepancies',
          sub: 'C26 · receipt confirm', trailing: '${m.deliveryDiscrepancies}',
          onTap: () => widget.onOpen('delivery')),
      _ListRow(icon: Icons.report_problem_outlined, title: 'Open complaints',
          sub: 'C37 · SLA aware', trailing: '${m.openComplaints}',
          onTap: () => widget.onOpen('complaints')),
    ];

    final quick = [
      _QuickTile(icon: Icons.calendar_month_outlined, title: 'Attendance', sub: 'Monitor + override', onTap: () => widget.onOpen('attendance')),
      _QuickTile(icon: Icons.assignment_outlined, title: 'Projects', sub: '${m.inProduction} in production', onTap: () => widget.onOpen('projects')),
      _QuickTile(icon: Icons.palette_outlined, title: 'Design Studio', sub: 'Select · assign · lock', onTap: () => widget.onOpen('studio')),
      _QuickTile(icon: Icons.print_outlined, title: 'Order progress', sub: 'Production summary', onTap: () => widget.onOpen('orders')),
      _QuickTile(icon: Icons.local_shipping_outlined, title: 'Delivery', sub: 'Sign-off (C26)', onTap: () => widget.onOpen('delivery')),
      _QuickTile(icon: Icons.refresh_outlined, title: 'Reprints', sub: '${m.reprintsWithPrincipal} to approve', onTap: () => widget.onOpen('reprints')),
      _QuickTile(icon: Icons.storefront_outlined, title: 'Products', sub: '${m.nProducts} published', onTap: () => widget.onOpen('products')),
      _QuickTile(icon: Icons.share_outlined, title: 'Recognition', sub: 'Share achievements', onTap: () => widget.onOpen('social')),
    ];

    final snapshot = _SnapGrid(tiles: [
      _SnapTile(icon: Icons.supervisor_account_outlined, value: '${m.nTeachers}', label: 'Teachers', onTap: () => widget.onOpen('teachers')),
      _SnapTile(icon: Icons.work_outline, value: '${m.nStaff}', label: 'School staff', onTap: () => widget.onOpen('staff')),
      _SnapTile(icon: Icons.directions_bus_outlined, value: '${m.nDrivers}', label: 'Drivers', onTap: () => widget.onOpen('transport')),
      _SnapTile(icon: Icons.school_outlined, value: '${m.nClasses}', label: 'Classes', onTap: () => widget.onOpen('classes')),
      _SnapTile(icon: Icons.view_list_outlined, value: '${m.nClasses}', label: 'Sections', onTap: () => widget.onOpen('data')),
      _SnapTile(icon: Icons.no_photography_outlined, value: '—', label: 'No photo', onTap: () => widget.onOpen('data')),
      _SnapTile(icon: Icons.pending_outlined, value: '—', label: 'Data incomplete', onTap: () => widget.onOpen('data')),
      _SnapTile(icon: Icons.fact_check_outlined, value: '${m.proofsApproved}', label: 'Proofs approved', onTap: () => widget.onOpen('proofs')),
      _SnapTile(icon: Icons.print_outlined, value: '${m.inProduction}', label: 'In production', onTap: () => widget.onOpen('orders')),
      _SnapTile(icon: Icons.local_shipping_outlined, value: '${m.dispatched}', label: 'Dispatched', onTap: () => widget.onOpen('delivery')),
      _SnapTile(icon: Icons.check_circle_outlined, value: '${m.delivered}', label: 'Delivered', onTap: () => widget.onOpen('delivery')),
      _SnapTile(icon: Icons.today_outlined, value: '${m.schoolPct}%', label: 'Attendance today', onTap: () => widget.onOpen('attendance')),
    ]);

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        AuroraBackground(
          blobScale: 1.0,
          opacity: 0.85,
          child: HermesHero(
            initials: OData.name.split(' ').map((w) => w[0]).take(2).join(),
            name: OData.name,
            subtitle: OData.role,
            tag: 'Academic Year ${OData.academicYear}',
          ),
        ),
        if (_error != null)
          Padding(padding: const EdgeInsets.only(top: 14), child: PrError(message: _error!, onRetry: _load)),
        Padding(
          padding: const EdgeInsets.only(top: 16),
          child: PrEntrance(index: 0, child: _StatGrid(children: [
            _Stat(icon: Icons.assignment_outlined, value: '${m.inProduction}', label: 'In production', delta: 'Live print orders', tone: 0, onTap: () => widget.onOpen('orders')),
            _Stat(icon: Icons.groups_outlined, value: '${m.nStudents}', label: 'Students (school)', delta: '${m.nClasses} classes', tone: 1, onTap: () => widget.onOpen('data')),
            _Stat(icon: Icons.report_problem_outlined, value: '${m.openComplaints}', label: 'Open complaints', delta: 'Live complaints', tone: 2, onTap: () => widget.onOpen('complaints')),
          ])),
        ),
        _Head('School snapshot'),
        snapshot,
        const PrBanner(
          icon: Icons.shield_outlined,
          child: Text('Multi-campus: every count is restricted to authorized '
              'schools. The consolidated multi-campus school-level view is not '
              'developed yet and is tracked as future scope (PRS \u00a715).'),
        ),
        _Head('Action needed', actionLabel: 'Review all', onAction: () => widget.onOpen('proofs')),
        Container(
          decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(16), border: Border.all(color: cs.outlineVariant)),
          child: Column(children: queue),
        ),
        _Head('Quick actions'),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.9,
          children: quick,
        ),
        _Head('Attendance today', actionLabel: 'Monitor', onAction: () => widget.onOpen('attendance')),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(16), border: Border.all(color: cs.outlineVariant)),
          child: Column(children: [
            Row(children: [
              Icon(Icons.today_outlined, size: 40, color: cs.primary),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${m.schoolPct}%', style: TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w700, color: cs.onSurface)),
                Text('${m.schoolPresent} of ${m.schoolTotal} present today', style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
              ])),
            ]),
            const SizedBox(height: 12),
            Text('Weekly trend needs per-day attendance records, which this app '
                'does not expose live (only GET /attendance/summary is wired).',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ]),
        ),
        _Head('Production summary', actionLabel: 'Orders', onAction: () => widget.onOpen('orders')),
        ...(_orders ?? const []).where((o) {
          if (o is! Map) return false;
          final s = '${o['status'] ?? ''}'.toLowerCase();
          return s == 'in_production' || s == 'production' || s == 'queued';
        }).take(2).map((o) {
          final om = o as Map;
          return _ListRow(icon: Icons.print_outlined, title: '${om['order_no'] ?? om['id'] ?? 'Order'}',
              sub: 'Qty ${om['qty'] ?? '—'} · ${om['status'] ?? '—'}', onTap: () => widget.onOpen('orders'));
        }),
        _Head('Notices', actionLabel: 'See all', onAction: () => widget.onOpen('notices')),
        ...m.notices.take(3).map((n) => _ListRow(
            icon: Icons.notifications_none_outlined, title: '${(n as Map)['title'] ?? ''}',
            sub: '${n['time'] ?? n['created_at'] ?? ''}',
            onTap: () => widget.onOpen('notices'))),
      ],
    );
  }
}

// ============================================================================
// SCHOOL DATA (LIVE: /school/students) — datahome / data / student
// ============================================================================

class OwnerStudentsScreen extends StatefulWidget {
  const OwnerStudentsScreen({super.key, required this.api, required this.onOpenStudent});
  final Api api;
  final void Function(Map<String, dynamic>) onOpenStudent;

  @override
  State<OwnerStudentsScreen> createState() => _OwnerStudentsScreenState();
}

class _OwnerStudentsScreenState extends State<OwnerStudentsScreen> {
  List<dynamic>? _students;
  bool _loading = true;
  String? _error;
  String _q = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final s = await widget.api.schoolStudents();
      if (!mounted) return;
      setState(() { _students = s; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load school students.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = (_students ?? const [])
        .where((s) {
          if (_q.isEmpty) return true;
          final m = s is Map ? s : const {};
          final name = '${m['fullName'] ?? m['name'] ?? ''}'.toLowerCase();
          return name.contains(_q.toLowerCase());
        })
        .toList();
    return PrAsync(
      loading: _loading,
      error: _error,
      items: items,
      onRetry: _load,
      emptyIcon: Icons.groups_outlined,
      emptyTitle: 'No students',
      emptySub: 'This school has no students yet (or the account holds no campus scope).',
      builder: (context, list) => Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: TextField(
            decoration: const InputDecoration(prefixIcon: Icon(Icons.search), hintText: 'Search students'),
            onChanged: (v) => setState(() => _q = v),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Text('${list.length} students', style: TextStyle(fontSize: M3Type.listSub, color: Theme.of(context).colorScheme.onSurfaceVariant)),
        ),
        ...list.map((s) {
          final m = s is Map ? s.cast<String, dynamic>() : <String, dynamic>{};
          final name = '${m['fullName'] ?? m['name'] ?? 'Student'}';
          final cls = '${m['className'] ?? m['cls'] ?? ''}';
          final roll = '${m['rollNo'] ?? m['roll'] ?? ''}';
          return _ListRow(
            icon: Icons.person_outline,
            title: name,
            sub: [if (cls.isNotEmpty) cls, if (roll.isNotEmpty) roll].join(' · '),
            onTap: () => widget.onOpenStudent(m),
          );
        }),
      ]),
    );
  }
}

class OwnerStudentDetailScreen extends StatefulWidget {
  const OwnerStudentDetailScreen({super.key, required this.student, required this.api,
      required this.onBack, required this.onBlocked});
  final Map<String, dynamic> student;
  final Api api;
  final VoidCallback onBack;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerStudentDetailScreen> createState() => _OwnerStudentDetailScreenState();
}

class _OwnerStudentDetailScreenState extends State<OwnerStudentDetailScreen> {
  bool _busy = false;

  /// OW4 — Send to print (card). The prototype shows "Send Print" on the card
  /// journey (`owner_decoded.html:5070-5072`, `PR_cardActions`, stage 3). The
  /// platform Owner is super_admin, which `SEND_FOR_PRINTING_ROLES` +
  /// the guard let through, so `POST /school/students/:id/send-print` is a REAL
  /// write here. Result is reported from the server response — never faked.
  Future<void> _sendPrint() async {
    if (_busy) return;
    final id = '${widget.student['id'] ?? ''}';
    if (id.isEmpty) {
      widget.onBlocked('Send to print',
          'This row carries no student id, so the send-print endpoint cannot be '
          'called. Reload the students list and try again.');
      return;
    }
    setState(() => _busy = true);
    try {
      await widget.api.sendForPrinting(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Sent to print (school sign-off recorded)')));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Send to print failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final student = widget.student;
    final cls = '${student['className'] ?? student['cls'] ?? '—'}';
    final rows = <MapEntry<String, String>>[
      MapEntry('Full name', '${student['fullName'] ?? student['name'] ?? '—'}'),
      MapEntry('Class', cls),
      MapEntry('Roll no.', '${student['rollNo'] ?? student['roll'] ?? '—'}'),
      MapEntry('Admission no.', '${student['admissionNo'] ?? student['admission'] ?? '—'}'),
      MapEntry('Gender', '${student['gender'] ?? '—'}'),
      MapEntry('Guardian', '${student['guardian'] ?? student['father'] ?? '—'}'),
      MapEntry('Blood group', '${student['bloodGroup'] ?? student['blood'] ?? '—'}'),
      MapEntry('Status', '${student['status'] ?? '—'}'),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('Student', actionLabel: 'Back', onAction: widget.onBack, top: 4),
        PrKvTable(rows: rows),
        const SizedBox(height: 14),
        PrButton('Send to print', icon: Icons.print_outlined,
            onTap: _busy ? null : _sendPrint),
        const SizedBox(height: 10),
        PrButton('Edit student', icon: Icons.edit_outlined, onTap: () =>
            widget.onBlocked('Edit student', 'PATCH /school/students/:id exists and the Owner '
                'passes the guard, but this port surfaces the record read-only; editing '
                'from the Owner device is not wired yet.')),
        const SizedBox(height: 10),
        PrButton('Soft-delete student', icon: Icons.delete_outline, error: true, onTap: () =>
            widget.onBlocked('Soft-delete student', 'Student soft-delete requires '
                'student.soft_delete (C6). The platform Owner is NOT campus-scoped, '
                'and DELETE-by-student is restricted to the campus Principal. '
                'super_admin is not expected to soft-delete an individual student.')),
      ],
    );
  }
}

// ============================================================================
// CLASSES (LIVE: /school/classes) + ADD CLASS (POST /school/classes)
// ============================================================================

class OwnerClassesScreen extends StatefulWidget {
  const OwnerClassesScreen({super.key, required this.api, required this.onBlocked,
      required this.onAddClass});
  final Api api;
  final void Function(String, String) onBlocked;
  final VoidCallback onAddClass;

  @override
  State<OwnerClassesScreen> createState() => _OwnerClassesScreenState();
}

class _OwnerClassesScreenState extends State<OwnerClassesScreen> {
  List<dynamic>? _classes;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final c = await widget.api.schoolClasses();
      if (!mounted) return;
      setState(() { _classes = c; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load classes.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _classes ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.school_outlined,
      emptyTitle: 'No classes',
      emptySub: 'This school has no classes yet.',
      emptyAction: PrButton('Add class', icon: Icons.add, onTap: widget.onAddClass),
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: Text('${items.length} classes', style: TextStyle(fontSize: M3Type.listSub, color: Theme.of(context).colorScheme.onSurfaceVariant)),
        ),
        ...items.map((c) {
          final m = c is Map ? c.cast<String, dynamic>() : <String, dynamic>{};
          final name = '${m['name'] ?? m['id'] ?? 'Class'}';
          final n = m['studentCount'] ?? m['count'] ?? '';
          return _ListRow(icon: Icons.school_outlined, title: name,
              sub: n == '' ? null : '$n students',
              onTap: () => widget.onBlocked('Class $name',
                  'Class detail (/school/classes/:id/impact) returns only the student '
                  'count. Full class management is read-only here.'));
        }),
      ]),
    );
  }
}

class OwnerAddClassScreen extends StatefulWidget {
  const OwnerAddClassScreen({super.key, required this.api, required this.onDone,
      required this.onBlocked});
  final Api api;
  final VoidCallback onDone;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerAddClassScreen> createState() => _OwnerAddClassScreenState();
}

class _OwnerAddClassScreenState extends State<OwnerAddClassScreen> {
  final _name = TextEditingController();
  final _scope = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _scope.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'Class name is required.');
      return;
    }
    setState(() { _busy = true; _error = null; });
    try {
      await widget.api.createClass({'name': _name.text.trim(), 'classScope': _scope.text.trim()});
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Class created')));
      widget.onDone();
    } catch (e) {
      if (!mounted) return;
      setState(() { _busy = false; _error = 'Create failed: $e'; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('New class / section', actionLabel: 'Back', onAction: widget.onDone, top: 4),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: TextField(controller: _name, decoration: const InputDecoration(labelText: 'Class name (e.g. 11A)')),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: TextField(controller: _scope, decoration: const InputDecoration(labelText: 'Class scope / section (optional)')),
        ),
        if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error))),
        const SizedBox(height: 14),
        PrButton('Create class', icon: Icons.add, onTap: _busy ? null : _save),
      ],
    );
  }
}

// ============================================================================
// ATTENDANCE (LIVE: /attendance/summary) — attendance / attdetail
// ============================================================================

class OwnerAttendanceScreen extends StatefulWidget {
  const OwnerAttendanceScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final void Function(String) onOpen;

  @override
  State<OwnerAttendanceScreen> createState() => _OwnerAttendanceScreenState();
}

class _OwnerAttendanceScreenState extends State<OwnerAttendanceScreen> {
  Map<String, dynamic>? _summary;
  bool _loading = true;
  String? _error;
  int _tab = 0;

  // OW5 — Corrections tab (prototype `owner_decoded.html:5176-5201`).
  List<dynamic>? _corr;
  bool _corrLoading = false;
  String? _corrError;
  String? _corrBusyId;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final s = await widget.api.attendanceSummary({});
      if (!mounted) return;
      setState(() { _summary = s; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load attendance summary.'; _loading = false; });
    }
  }

  Future<void> _loadCorr() async {
    setState(() { _corrLoading = true; _corrError = null; });
    try {
      final rows = await widget.api.schoolCorrections();
      if (!mounted) return;
      setState(() { _corr = rows; _corrLoading = false; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _corrError = 'GET /corrections failed: $e'; _corrLoading = false; });
    }
  }

  void _selectTab(int i) {
    setState(() => _tab = i);
    if (i == 1 && _corr == null && !_corrLoading) _loadCorr();
  }

  Future<void> _authorize(Map<String, dynamic> row) async {
    final id = '${row['id'] ?? ''}';
    if (id.isEmpty) return;
    setState(() => _corrBusyId = id);
    try {
      await widget.api.signOffCorrection(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Correction signed off (server recorded it)')));
      await _loadCorr();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Authorize failed: $e')));
    } finally {
      if (mounted) setState(() => _corrBusyId = null);
    }
  }

  Future<void> _reject(Map<String, dynamic> row) async {
    final id = '${row['id'] ?? ''}';
    if (id.isEmpty) return;
    final reason = await _askReason();
    if (reason == null || reason.trim().isEmpty) return;
    setState(() => _corrBusyId = id);
    try {
      await widget.api.rejectCorrection(id, reason.trim());
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Correction rejected')));
      await _loadCorr();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Reject failed: $e')));
    } finally {
      if (mounted) setState(() => _corrBusyId = null);
    }
  }

  Future<String?> _askReason() {
    final c = TextEditingController();
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reject correction'),
        content: TextField(
          controller: c,
          autofocus: true,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'Reason (sent to the school)'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, c.text), child: const Text('Reject')),
        ],
      ),
    );
  }

  Widget _tabs() => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(children: [
          for (final e in const [(0, 'Attendance'), (1, 'Corrections'), (2, 'Audit log')])
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: ChoiceChip(
                label: Text(e.$2),
                selected: _tab == e.$1,
                onSelected: (_) => _selectTab(e.$1),
              ),
            ),
        ]),
      );

  Widget _attendanceBody() {
    final s = _summary;
    final classes = (s?['classes'] as List?) ?? const [];
    if (_loading) return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (_error != null) PrError(message: _error!, onRetry: _load),
      if (s != null && classes.isEmpty)
        const PrEmpty(icon: Icons.calendar_month_outlined, title: 'No attendance today', sub: 'No class has submitted attendance yet (or the account holds no campus scope).'),
      ...classes.map((c) {
        final m = c is Map ? c.cast<String, dynamic>() : <String, dynamic>{};
        final total = (m['total'] ?? 0) as num;
        final present = (m['present'] ?? 0) as num;
        final pct = total == 0 ? 0 : (present / total * 100).round();
        return _ListRow(icon: Icons.calendar_month_outlined,
            title: '${m['class_name'] ?? m['classId'] ?? 'Class'}',
            sub: '$present / $total present · $pct%',
            onTap: () => widget.onOpen('attdetail'));
      }),
      const SizedBox(height: 14),
      PrBanner(icon: Icons.info_outline, child: Text(
          'The Owner views school-wide attendance (C34). Overrides require '
          'attendance.override on a campus the account is scoped to; the '
          'platform Owner monitor is read-only.')),
    ]);
  }

  /// Corrections — the prototype's Attendance → Corrections tab. Reads the live
  /// `GET /corrections` ledger; the two buttons are the real `POST
  /// /corrections/:id/sign-off` (Authorize override) and `POST
  /// /corrections/:id/reject`. The Owner is super_admin, which
  /// `isSignOffApprover` (`corrections.service.ts:82-87`) admits.
  Widget _correctionsBody() {
    if (_corrLoading) return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    if (_corrError != null) return PrError(message: _corrError!, onRetry: _loadCorr);
    final rows = _corr ?? const [];
    final pending = rows.where((r) => r is Map && '${r['status']}' == 'pending').length;
    if (rows.isEmpty) {
      return const PrEmpty(icon: Icons.history, title: 'No correction requests',
          sub: 'GET /corrections returned no rows for this account.');
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Text('$pending pending · GET /corrections · ${rows.length} rows',
            style: const TextStyle(fontSize: 12, color: Colors.grey)),
      ),
      ...rows.take(60).map((r) {
        final m = r is Map ? r.cast<String, dynamic>() : <String, dynamic>{};
        final id = '${m['id'] ?? ''}';
        final status = '${m['status'] ?? '—'}';
        final isPending = status == 'pending';
        final busy = _corrBusyId == id;
        return Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            border: Border.all(color: Colors.black12),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text('${m['student_name'] ?? m['studentName'] ?? 'Student'}',
                  style: const TextStyle(fontWeight: FontWeight.w600))),
              Text(status, style: const TextStyle(fontSize: 12)),
            ]),
            if ('${m['field'] ?? ''}'.isNotEmpty)
              Text('${m['field']} · ${m['old_value'] ?? '—'} → ${m['new_value'] ?? '—'}',
                  style: const TextStyle(fontSize: 12)),
            if (isPending) ...[
              const SizedBox(height: 8),
              Wrap(spacing: 8, children: [
                PrButton('Reject', onTap: busy ? null : () => _reject(m)),
                PrButton('Authorize override', onTap: busy ? null : () => _authorize(m)),
              ]),
            ],
          ]),
        );
      }),
    ]);
  }

  Widget _auditBody() => const PrEmpty(
        icon: Icons.receipt_long_outlined,
        title: 'Audit log',
        sub: 'The prototype shows an Audit log tab, but no school-scoped audit-log '
            'route exists in the backend for a platform Owner. Backend ask: '
            'GET /school/audit-log (campus + date range).',
      );

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('Attendance', actionLabel: 'Alerts', onAction: () => widget.onOpen('attalerts'), top: 4),
        _tabs(),
        if (_tab == 0) _attendanceBody(),
        if (_tab == 1) _correctionsBody(),
        if (_tab == 2) _auditBody(),
      ],
    );
  }
}

class OwnerAttDetailScreen extends StatelessWidget {
  const OwnerAttDetailScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    return _BlockedScreen(
      icon: Icons.date_range_outlined,
      title: 'Attendance Record',
      sub: 'Monthly · student-wise',
      reason: 'Student-wise monthly attendance needs GET /attendance/records?'
          'class_id=&att_date= for a specific class + date. This drill-down needs '
          'a class + month picker wired to that endpoint; it is not connected yet.',
      onBlocked: onBlocked,
    );
  }
}

// ============================================================================
// PROOFS (LIVE: /school/proofs + sign-off)
// ============================================================================

class OwnerProofsScreen extends StatefulWidget {
  const OwnerProofsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerProofsScreen> createState() => _OwnerProofsScreenState();
}

class _OwnerProofsScreenState extends State<OwnerProofsScreen> {
  List<dynamic>? _proofs;
  bool _loading = true;
  String? _error;
  final Set<String> _busy = {};
  final Set<String> _selectedProofIds = {};
  bool _bulkBusy = false;

  /// Live R-2 delegation ledger (`GET /school/delegations`) — the proofs header
  /// names the ACTIVE proof.approve delegate, or states honestly that the Owner
  /// is the final approver. Never a sample name (A1 honesty fix).
  List<dynamic> _delegations = const [];
  bool _delegLoaded = false;
  String? _delegError;

  @override
  void initState() {
    super.initState();
    _load();
    _loadDelegations();
  }

  /// Active delegations only (is_active AND not expired) — same shape the
  /// Principal proofs screen reads, no invented row.
  List<Map> get _activeDelegations {
    final now = DateTime.now();
    return _delegations.whereType<Map>().where((d) {
      if (d['is_active'] != true) return false;
      final exp = d['expires_at'];
      if (exp is String && exp.isNotEmpty) {
        final dt = DateTime.tryParse(exp);
        if (dt != null && dt.isBefore(now)) return false;
      }
      return true;
    }).toList(growable: false);
  }

  Future<void> _loadDelegations() async {
    try {
      final rows = await widget.api.schoolDelegations();
      if (!mounted) return;
      setState(() {
        _delegations = rows;
        _delegLoaded = true;
        _delegError = null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _delegLoaded = true;
        _delegError =
            'Could not read the delegation ledger (GET /school/delegations).';
      });
    }
  }

  /// The prototype's "Default final approver" line, built ONLY from live rows.
  String get _approverLine {
    if (_delegError != null) {
      return 'You are the final approver (C36). $_delegError';
    }
    if (!_delegLoaded) return 'Reading the delegation ledger…';
    final active = _activeDelegations;
    if (active.isEmpty) {
      return 'You are the final approver (C36). No proof.approve delegation is active.';
    }
    final who = active
        .map((d) => '${d['delegate_name'] ?? '—'} (${d['authority'] ?? '—'})')
        .join(', ');
    return 'You are the final approver (C36). Active delegation: $who.';
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final p = await widget.api.schoolProofs();
      if (!mounted) return;
      setState(() { _proofs = p; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load correction requests.'; _loading = false; });
    }
  }

  Future<void> _signOff(String id) async {
    setState(() => _busy.add(id));
    try {
      await widget.api.signOffProof(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Proof $id signed off')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Sign-off failed', '$e');
    } finally {
      if (mounted) setState(() => _busy.remove(id));
    }
  }

  void _toggleSelect(String id) {
    setState(() {
      if (!_selectedProofIds.add(id)) _selectedProofIds.remove(id);
    });
  }

  void _selectAllVisible(List<dynamic> items) {
    setState(() {
      for (final p in items) {
        final m = p is Map ? p.cast<String, dynamic>() : <String, dynamic>{};
        final id = '${m['id'] ?? m['proofId'] ?? ''}';
        if (id.isNotEmpty) _selectedProofIds.add(id);
      }
    });
  }

  Future<void> _bulkApprove() async {
    if (_selectedProofIds.isEmpty || _bulkBusy) return;
    final ids = _selectedProofIds.toList();
    setState(() => _bulkBusy = true);
    try {
      final r = await widget.api.bulkSignOffProof(ids);
      if (!mounted) return;
      int n(Map<String, dynamic> m, String k) => (m[k] as List?)?.length ?? 0;
      final approved = n(r, 'approved');
      final skipped = n(r, 'skipped');
      final rejected = n(r, 'rejected');
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(
              'Bulk sign-off: $approved approved, $skipped skipped, $rejected rejected')));
      _selectedProofIds.clear();
      await _load();
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Bulk sign-off failed', '$e');
    } finally {
      if (mounted) setState(() => _bulkBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _proofs ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.fact_check_outlined,
      emptyTitle: 'No correction requests',
      emptySub: 'No ID-card proofs are pending for this school.',
      builder: (context, items) {
        return SingleChildScrollView(
          child: Column(children: [
            // Live approver line (GET /school/delegations): names the ACTIVE
            // proof.approve delegate, or says honestly that you are the final
            // approver. No hardcoded delegate name (A1 honesty fix).
            Card(
              margin: const EdgeInsets.fromLTRB(16, 8, 16, 4),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(children: [
                  Icon(Icons.verified_user_outlined,
                      size: 18, color: Theme.of(context).colorScheme.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(_approverLine,
                        style: const TextStyle(fontSize: M3Type.listSub)),
                  ),
                ]),
              ),
            ),
            Card(
              margin: const EdgeInsets.fromLTRB(16, 8, 16, 4),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Selected: ${_selectedProofIds.length}',
                        style: const TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600)),
                    const SizedBox(height: 8),
                    Row(children: [
                      TextButton(
                          onPressed: () => _selectAllVisible(items),
                          child: const Text('Select all (visible)')),
                      const SizedBox(width: 8),
                      OutlinedButton(
                          onPressed: _selectedProofIds.isEmpty
                              ? null
                              : () => setState(() => _selectedProofIds.clear()),
                          child: const Text('Clear')),
                    ]),
                    if (_selectedProofIds.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      FilledButton.icon(
                        key: const ValueKey('bulk-approve'),
                        onPressed: _bulkBusy ? null : _bulkApprove,
                        icon: _bulkBusy
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                    strokeWidth: 2))
                            : const Icon(Icons.verified_outlined),
                        label: Text(
                            'Approve selected (${_selectedProofIds.length})'),
                      ),
                    ],
                  ],
                ),
              ),
            ),
            ...items.map((p) {
              final m = p is Map ? p.cast<String, dynamic>() : <String, dynamic>{};
              final id = '${m['id'] ?? m['proofId'] ?? ''}';
              final status = '${m['status'] ?? 'Pending'}';
              return Card(
                margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                child: ListTile(
                  // Row body drills into the correction request so the Owner can
                  // review it before sign-off. The leading Checkbox keeps its own
                  // onChanged, so bulk selection is unaffected.
                  onTap: () => _showOwnerDetail(context, 'proof', m),
                  leading: Checkbox(
                    value: _selectedProofIds.contains(id),
                    onChanged: _bulkBusy ? null : (_) => _toggleSelect(id),
                  ),
                  title: Text(id, style: const TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
                  subtitle: Text(m['remarks'] ?? '', style: const TextStyle(fontSize: M3Type.listSub)),
                  trailing: PrPill(status),
                ),
              );
            }),
            const SizedBox(height: 8),
            ...items.where((p) => '${(p as Map)['status'] ?? ''}'.toLowerCase() == 'pending').map((p) {
              final m = (p as Map).cast<String, dynamic>();
              final id = '${m['id'] ?? m['proofId'] ?? ''}';
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                child: PrButton('Sign off $id', icon: Icons.verified_outlined,
                    small: true, onTap: _busy.contains(id) ? null : () => _signOff(id)),
              );
            }),
            const SizedBox(height: 12),
          ]),
        );
      },
    );
  }
}

// ============================================================================
// NOTICES (LIVE: /school/notices + create + read-all)
// ============================================================================

class OwnerNoticesScreen extends StatefulWidget {
  const OwnerNoticesScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerNoticesScreen> createState() => _OwnerNoticesScreenState();
}

class _OwnerNoticesScreenState extends State<OwnerNoticesScreen> {
  List<dynamic>? _notices;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final n = await widget.api.schoolNotices();
      if (!mounted) return;
      setState(() { _notices = n; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load notices.'; _loading = false; });
    }
  }

  Future<void> _markAll() async {
    try {
      await widget.api.markAllNoticesRead();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('All notices marked read')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark-all-read failed', '$e');
    }
  }

  Future<void> _compose() async {
    final ctrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Post a notice'),
        content: TextField(controller: ctrl, decoration: const InputDecoration(labelText: 'Notice title / body')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Post')),
        ],
      ),
    );
    if (ok != true) return;
    final text = ctrl.text.trim();
    if (text.isEmpty) return;
    try {
      await widget.api.createNotice({'title': text, 'body': text});
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Notice posted')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Post notice failed', '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _notices ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.notifications_none_outlined,
      emptyTitle: 'No notices',
      emptySub: 'No announcements posted for this school yet.',
      emptyAction: PrButton('Post a notice', icon: Icons.add, onTap: _compose),
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(children: [
            Expanded(child: PrActionChip('Post notice', icon: Icons.add, onTap: _compose)),
            const SizedBox(width: 10),
            Expanded(child: PrActionChip('Mark all read', icon: Icons.done_all, onTap: _markAll)),
          ]),
        ),
        ...items.map((n) {
          final m = n is Map ? n.cast<String, dynamic>() : <String, dynamic>{};
          return _ListRow(icon: Icons.notifications_none_outlined,
              title: '${m['title'] ?? 'Notice'}', sub: '${m['body'] ?? ''}',
              onTap: () {
                final id = '${m['id'] ?? ''}';
                if (id.isNotEmpty) widget.api.markNoticeRead(id);
              });
        }),
      ]),
    );
  }
}

// ============================================================================
// COMPLAINTS (LIVE: /school/complaints + PATCH status)
// ============================================================================

class OwnerComplaintsScreen extends StatefulWidget {
  const OwnerComplaintsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerComplaintsScreen> createState() => _OwnerComplaintsScreenState();
}

class _OwnerComplaintsScreenState extends State<OwnerComplaintsScreen> {
  List<dynamic>? _complaints;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final c = await widget.api.schoolComplaints();
      if (!mounted) return;
      setState(() { _complaints = c; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load complaints.'; _loading = false; });
    }
  }

  Future<void> _close(String id) async {
    try {
      await widget.api.updateComplaintStatus(id, 'Closed');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Complaint $id closed')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Close failed', '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _complaints ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.report_problem_outlined,
      emptyTitle: 'No complaints',
      emptySub: 'No complaints logged for this school.',
      builder: (context, items) => Column(children: [
        ...items.map((c) {
          final m = c is Map ? c.cast<String, dynamic>() : <String, dynamic>{};
          final id = '${m['id'] ?? ''}';
          final status = '${m['status'] ?? 'Open'}';
          final closable = status.toLowerCase() != 'closed';
          return Card(
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text('${m['subject'] ?? m['category'] ?? 'Complaint'}',
                      style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600))),
                  PrPill(status),
                ]),
                if (closable)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: PrButton('Close complaint', icon: Icons.check_circle_outline,
                        small: true, onTap: () => _close(id)),
                  ),
              ]),
            ),
          );
        }),
      ]),
    );
  }
}

// ============================================================================
// ORDERS (LIVE: /client/orders) — order progress / production summary
// ============================================================================

class OwnerOrdersScreen extends StatefulWidget {
  const OwnerOrdersScreen({super.key, required this.api});
  final Api api;

  @override
  State<OwnerOrdersScreen> createState() => _OwnerOrdersScreenState();
}

class _OwnerOrdersScreenState extends State<OwnerOrdersScreen> {
  List<dynamic>? _orders;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final o = await widget.api.clientOrders();
      if (!mounted) return;
      setState(() { _orders = o; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load print orders.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _orders ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.print_outlined,
      emptyTitle: 'No print orders',
      emptySub: 'This school has no print orders (or the account holds no campus scope).',
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Text('${items.length} orders', style: TextStyle(fontSize: M3Type.listSub, color: Theme.of(context).colorScheme.onSurfaceVariant)),
        ),
        ...items.map((o) {
          final m = o is Map ? o.cast<String, dynamic>() : <String, dynamic>{};
          final status = '${m['status'] ?? 'Queued'}';
          return Card(
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: ListTile(
              title: Text('${m['order_no'] ?? m['id'] ?? 'Order'}',
                  style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
              subtitle: Text('${m['product'] ?? m['project'] ?? ''} · qty ${m['qty'] ?? m['quantity'] ?? '—'}',
                  style: TextStyle(fontSize: M3Type.listSub)),
              trailing: PrPill(status),
            ),
          );
        }),
      ]),
    );
  }
}

// ============================================================================
// DELIVERY (LIVE: /client/shipments)
// ============================================================================

class OwnerDeliveryScreen extends StatefulWidget {
  const OwnerDeliveryScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerDeliveryScreen> createState() => _OwnerDeliveryScreenState();
}

class _OwnerDeliveryScreenState extends State<OwnerDeliveryScreen> {
  List<dynamic>? _ship;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final s = await widget.api.clientShipments();
      if (!mounted) return;
      setState(() { _ship = s; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load deliveries.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _ship ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.local_shipping_outlined,
      emptyTitle: 'No deliveries',
      emptySub: 'No shipments recorded for this school.',
      builder: (context, items) => Column(children: [
        ...items.map((s) {
          final m = s is Map ? s.cast<String, dynamic>() : <String, dynamic>{};
          final status = '${m['status'] ?? 'Pending'}';
          return Card(
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: ListTile(
              title: Text('${m['awb'] ?? m['id'] ?? 'Shipment'}',
                  style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
              subtitle: Text('${m['courier'] ?? ''} · ${m['status'] ?? ''}',
                  style: TextStyle(fontSize: M3Type.listSub)),
              trailing: PrPill(status),
              onTap: () => widget.onBlocked('Delivery receipt',
                  'Receipt confirmation requires distribution.confirm (C26) on the '
                  'caller\u2019s campus. The platform Owner is not campus-scoped, so the '
                  'confirm action is campus-Principal scope.')),
          );
        }),
      ]),
    );
  }
}

// ============================================================================
// REPRINTS (LIVE: /reprint)
// ============================================================================

class OwnerReprintsScreen extends StatefulWidget {
  const OwnerReprintsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerReprintsScreen> createState() => _OwnerReprintsScreenState();
}

class _OwnerReprintsScreenState extends State<OwnerReprintsScreen> {
  List<dynamic>? _reprints;
  bool _loading = true;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.reprintRequests();
      if (!mounted) return;
      setState(() { _reprints = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load reprint requests.'; _loading = false; });
    }
  }

  /// A reprint is awaiting the school sign-off (C1=A stage 1) while it is
  /// `pending` or on `hold` — the two statuses the backend school-approve and
  /// cancel paths both accept. Approved / rejected / billed rows are terminal
  /// for this screen.
  static bool _awaiting(String status) {
    final s = status.toLowerCase();
    return s == 'pending' || s == 'hold' || s == 'with principal';
  }

  String _idOf(Map<String, dynamic> m) => '${m['id'] ?? m['reprint_id'] ?? ''}';

  /// C1=A stage 1 — the school sign-off. `POST /reprint/:id/school-approve`
  /// (reprint.school_approve). The platform Owner is super_admin, which the
  /// service lets bypass the campus grant (reprint.service.ts:592-604), so this
  /// is a REAL write for the Owner — the prototype's Approve button (C25).
  Future<void> _approve(Map<String, dynamic> m) async {
    if (_busy) return;
    setState(() => _busy = true);
    final id = _idOf(m);
    try {
      await widget.api.schoolApproveReprint(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Reprint approved (school sign-off)')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Approve failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Reject (C6=A cancel). `POST /reprint/:id/cancel` is requester-only EXCEPT
  /// for super_admin (reprint.service.ts:666) — so the platform Owner CAN
  /// cancel another requester's pending/hold reprint. A reason is required by
  /// the DTO (`cancel_reason`), so we collect one first.
  Future<void> _reject(Map<String, dynamic> m) async {
    if (_busy) return;
    final ctrl = TextEditingController();
    final reason = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reject reprint'),
        content: TextField(
          controller: ctrl,
          autofocus: true,
          maxLines: 2,
          decoration: const InputDecoration(
              labelText: 'Reason (required)', hintText: 'Why is this reprint rejected?'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              final t = ctrl.text.trim();
              if (t.isNotEmpty) Navigator.pop(ctx, t);
            },
            child: const Text('Reject'),
          ),
        ],
      ),
    );
    if (reason == null || reason.isEmpty) return;
    setState(() => _busy = true);
    final id = _idOf(m);
    try {
      await widget.api.cancelReprint(id, reason: reason);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Reprint rejected')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Reject failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// "Approve all" (C25 bulk). Loops the real school sign-off over every
  /// currently-visible awaiting reprint; a partial failure is reported as
  /// ok/failed — never a blanket fake success.
  Future<void> _approveAll() async {
    if (_busy) return;
    final targets = (_reprints ?? const [])
        .whereType<Map>()
        .map((r) => r.cast<String, dynamic>())
        .where((m) => _awaiting('${m['status'] ?? ''}'))
        .toList();
    if (targets.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('No reprints awaiting school sign-off.')));
      return;
    }
    setState(() => _busy = true);
    var ok = 0;
    var failed = 0;
    for (final m in targets) {
      try {
        await widget.api.schoolApproveReprint(_idOf(m));
        ok++;
      } catch (_) {
        failed++;
      }
    }
    if (!mounted) return;
    setState(() => _busy = false);
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(failed == 0
            ? 'Approved $ok reprint${ok == 1 ? '' : 's'} (school sign-off)'
            : 'Approved $ok reprint${ok == 1 ? '' : 's'}, $failed failed')));
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final list = _reprints ?? const [];
    final awaiting = list
        .whereType<Map>()
        .where((r) => _awaiting('${r['status'] ?? ''}'))
        .length;
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.refresh_outlined,
      emptyTitle: 'No reprint requests',
      emptySub: 'No reprints raised for this school.',
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
          child: Row(children: [
            Expanded(
              child: Text(
                awaiting > 0
                    ? '$awaiting awaiting your final approval (C25)'
                    : 'No reprints awaiting your approval',
                style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600),
              ),
            ),
            PrPill(awaiting > 0 ? 'With you' : 'Clear'),
          ]),
        ),
        if (awaiting > 0)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: PrButton('Approve all',
                icon: Icons.done_all, onTap: _busy ? null : _approveAll),
          ),
        ...items.map((r) {
          final m = r is Map ? r.cast<String, dynamic>() : <String, dynamic>{};
          final status = '${m['status'] ?? 'Pending'}';
          final showActions = _awaiting(status);
          return Card(
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Expanded(
                      child: Text('${m['id'] ?? m['reprint_id'] ?? 'Reprint'}',
                          style: TextStyle(
                              fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
                    ),
                    PrPill(status),
                  ]),
                  const SizedBox(height: 4),
                  Text(
                    '${m['student_name'] ?? m['student'] ?? ''} · '
                    '${m['reason'] ?? ''} · ${m['quantity'] ?? ''} card',
                    style: TextStyle(fontSize: M3Type.listSub),
                  ),
                  if (showActions) ...[
                    const SizedBox(height: 12),
                    Row(children: [
                      Expanded(
                        child: PrButton('Reject',
                            outlined: true, onTap: _busy ? null : () => _reject(m)),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: PrButton('Approve',
                            icon: Icons.check, onTap: _busy ? null : () => _approve(m)),
                      ),
                    ]),
                  ],
                ],
              ),
            ),
          );
        }),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: PrBanner(icon: Icons.info_outline, child: Text(
              'C25: Student \u2192 Teacher \u2192 school final approval. Printing '
              'starts only after approval and production release. Approve uses '
              'POST /reprint/:id/school-approve; Reject uses POST /reprint/:id/cancel.')),
        ),
      ]),
    );
  }
}

// ============================================================================
// REPORTS (LIVE: /school/reports)
// ============================================================================

class OwnerReportsScreen extends StatefulWidget {
  const OwnerReportsScreen({super.key, required this.api});
  final Api api;

  @override
  State<OwnerReportsScreen> createState() => _OwnerReportsScreenState();
}

class _OwnerReportsScreenState extends State<OwnerReportsScreen> {
  Map<String, dynamic>? _reports;
  bool _loading = true;
  bool _exporting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// REAL report export (C28): GET /school/reports/export?format=csv via
  /// [Api.exportSchoolReportsCsv]. The server's own CSV is handed to the user
  /// (mirrored to the clipboard, best-effort) and its real length reported —
  /// the same export contract the Teacher reports screen uses. The CSV is
  /// never fabricated; a non-200 surfaces as 'Export failed: ...'.
  Future<void> _export() async {
    if (_exporting) return;
    setState(() => _exporting = true);
    String msg;
    try {
      final csv = await widget.api.exportSchoolReportsCsv();
      try {
        await Clipboard.setData(ClipboardData(text: csv));
      } catch (_) {}
      msg = 'Report exported (${csv.length} chars)';
    } catch (e) {
      msg = 'Export failed: $e';
    }
    if (!mounted) return;
    setState(() => _exporting = false);
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolReports();
      if (!mounted) return;
      setState(() { _reports = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load reports.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    if (_error != null) return Padding(padding: const EdgeInsets.all(16), child: PrError(message: _error!, onRetry: _load));
    final r = _reports ?? const {};
    final groups = <MapEntry<String, dynamic>>[];
    r.forEach((k, v) => groups.add(MapEntry(k, v)));
    if (groups.isEmpty) {
      return const Padding(padding: EdgeInsets.all(16), child: PrEmpty(icon: Icons.bar_chart_outlined, title: 'No reports', sub: 'No report groups available for this school.'));
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('School Reports', top: 4,
            actionLabel: _exporting ? 'Exporting…' : 'Export',
            onAction: _exporting ? null : _export),
        ...groups.map((g) {
          final rows = (g.value as List?) ?? const [];
          return ExpansionTile(
            title: Text('${g.key}', style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
            children: [
              ...rows.map((row) {
                final m = row is Map ? row.cast<String, dynamic>() : <String, dynamic>{};
                final label = '${m['className'] ?? m['name'] ?? m['fullName'] ?? m['class_name'] ?? 'Row'}';
                final count = m['count'] ?? m['present'] ?? m['total'] ?? '';
                return ListTile(title: Text(label), trailing: Text('$count'));
              }),
            ],
          );
        }),
      ],
    );
  }
}

// ============================================================================
// TRANSPORT (LIVE: /transport/drivers + /transport/locations)
// ============================================================================

class OwnerTransportScreen extends StatefulWidget {
  const OwnerTransportScreen({super.key, required this.api});
  final Api api;

  @override
  State<OwnerTransportScreen> createState() => _OwnerTransportScreenState();
}

class _OwnerTransportScreenState extends State<OwnerTransportScreen> {
  List<dynamic>? _drivers;
  List<dynamic>? _locations;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final d = await widget.api.transportDrivers();
      List<dynamic> loc = const [];
      try {
        loc = await widget.api.transportLocations();
      } catch (_) {/* locations optional */}
      if (!mounted) return;
      setState(() { _drivers = d; _locations = loc; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load transport.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    final drivers = _drivers ?? const [];
    final locs = _locations ?? const [];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('Transport', top: 4),
        if (_error != null) PrError(message: _error!, onRetry: _load),
        if (drivers.isEmpty && locs.isEmpty)
          const PrEmpty(icon: Icons.directions_bus_outlined, title: 'No transport', sub: 'No drivers or live locations for this school (or the account holds no campus scope).'),
        if (locs.isNotEmpty) ...[
          PrSectionLabel('Live locations'),
          ...locs.map((l) {
            final m = l is Map ? l.cast<String, dynamic>() : <String, dynamic>{};
            return _ListRow(icon: Icons.my_location_outlined,
                title: '${m['name'] ?? m['driver_code'] ?? 'Driver'}',
                sub: '${m['route'] ?? ''} · ${m['status'] ?? ''} · ${m['speed'] ?? '—'} km/h');
          }),
        ],
        if (drivers.isNotEmpty) ...[
          PrSectionLabel('Drivers (${drivers.length})'),
          ...drivers.map((d) {
            final m = d is Map ? d.cast<String, dynamic>() : <String, dynamic>{};
            return _ListRow(icon: Icons.badge_outlined,
                title: '${m['name'] ?? m['fullName'] ?? 'Driver'}',
                sub: '${m['vehicle'] ?? ''} · ${m['route'] ?? ''} · ${m['status'] ?? ''}');
          }),
        ],
      ],
    );
  }
}

// ============================================================================
// INVOICES (LIVE: /client/invoices) + INVOICE DETAIL
// ============================================================================

class OwnerInvoicesScreen extends StatefulWidget {
  const OwnerInvoicesScreen({super.key, required this.api, required this.onOpenInvoice});
  final Api api;
  final void Function(Map<String, dynamic>) onOpenInvoice;

  @override
  State<OwnerInvoicesScreen> createState() => _OwnerInvoicesScreenState();
}

class _OwnerInvoicesScreenState extends State<OwnerInvoicesScreen> {
  List<dynamic>? _invoices;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final i = await widget.api.clientInvoices();
      if (!mounted) return;
      setState(() { _invoices = i; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load invoices.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _invoices ?? const [];
    final outstanding = list
        .where((i) => '${(i as Map)['status'] ?? ''}' != 'paid')
        .fold<num>(0, (a, i) => a + (((i as Map)['amount'] ?? 0) as num));
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.receipt_long_outlined,
      emptyTitle: 'No invoices',
      emptySub: 'No invoices issued to this school (or the account holds no campus scope).',
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: _Stat(icon: Icons.account_balance_wallet_outlined, value: '\u20b9$outstanding', label: 'Outstanding (excl. paid)'),
        ),
        ...items.map((i) {
          final m = i is Map ? i.cast<String, dynamic>() : <String, dynamic>{};
          final status = '${m['status'] ?? 'issued'}';
          final amt = m['amount'] ?? 0;
          final gst = m['gst_amount'] ?? 0;
          return Card(
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: ListTile(
              title: Text('${m['invoice_no'] ?? m['id'] ?? 'Invoice'}',
                  style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
              subtitle: Text('\u20b9$amt + GST \u20b9$gst · ${m['kind'] ?? ''}',
                  style: TextStyle(fontSize: M3Type.listSub)),
              trailing: PrPill(status),
              onTap: () => widget.onOpenInvoice(m),
            ),
          );
        }),
      ]),
    );
  }
}

class OwnerInvoiceDetailScreen extends StatelessWidget {
  const OwnerInvoiceDetailScreen({super.key, required this.invoice, required this.onBack,
      required this.onBlocked});
  final Map<String, dynamic> invoice;
  final VoidCallback onBack;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final rows = <MapEntry<String, String>>[
      MapEntry('Invoice no.', '${invoice['invoice_no'] ?? invoice['id'] ?? '—'}'),
      MapEntry('Kind', '${invoice['kind'] ?? '—'}'),
      MapEntry('Status', '${invoice['status'] ?? '—'}'),
      MapEntry('Amount', '\u20b9${invoice['amount'] ?? 0}'),
      MapEntry('GST', '\u20b9${invoice['gst_amount'] ?? 0}'),
      MapEntry('Currency', '${invoice['currency'] ?? 'INR'}'),
      MapEntry('Issued', '${invoice['issued_at'] ?? '—'}'),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('Invoice', actionLabel: 'Back', onAction: onBack, top: 4),
        PrKvTable(rows: rows),
        const SizedBox(height: 14),
        PrButton('Pay now', icon: Icons.payment_outlined, onTap: () => onBlocked(
            'Pay invoice', 'POST /client/payments/initiate requires the signed-in '
            'account to carry a campus claim (the service throws NO_CLIENT_SCOPE). '
            'The top-level Owner (super_admin) is a platform account with no single '
            'campus, so payment initiation is campus-scoped.')),
        const SizedBox(height: 10),
        const PrBanner(icon: Icons.verified_user_outlined, child: Text(
            'A payment is only marked successful by the verified gateway webhook '
            '(C87/BR-090); the client can never set it directly.')),
      ],
    );
  }
}

// ============================================================================
// PRODUCTS (LIVE: /public/catalog) + PRODUCT DETAIL
// ============================================================================

class OwnerProductsScreen extends StatefulWidget {
  const OwnerProductsScreen({super.key, required this.api, required this.onOpenProduct});
  final Api api;
  final void Function(Map<String, dynamic>) onOpenProduct;

  @override
  State<OwnerProductsScreen> createState() => _OwnerProductsScreenState();
}

class _OwnerProductsScreenState extends State<OwnerProductsScreen> {
  List<dynamic>? _catalog;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final c = await widget.api.catalog();
      if (!mounted) return;
      setState(() { _catalog = c; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load catalogue.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _catalog ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.storefront_outlined,
      emptyTitle: 'No products',
      emptySub: 'The catalogue is empty.',
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Text('${items.length} published products', style: TextStyle(fontSize: M3Type.listSub, color: Theme.of(context).colorScheme.onSurfaceVariant)),
        ),
        ...items.map((p) {
          final m = p is Map ? p.cast<String, dynamic>() : <String, dynamic>{};
          return _ListRow(icon: Icons.storefront_outlined,
              title: '${m['name'] ?? m['product'] ?? 'Product'}',
              sub: '${m['price'] ?? m['rate'] ?? ''}',
              onTap: () => widget.onOpenProduct(m));
        }),
      ]),
    );
  }
}

class OwnerProductScreen extends StatelessWidget {
  const OwnerProductScreen({super.key, required this.product, required this.onBack,
      required this.onBlocked});
  final Map<String, dynamic> product;
  final VoidCallback onBack;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final features = (product['features'] as List?) ?? const [];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('${product['name'] ?? 'Product'}', actionLabel: 'Back', onAction: onBack, top: 4),
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: Text('${product['desc'] ?? ''}', style: TextStyle(fontSize: M3Type.body, color: Theme.of(context).colorScheme.onSurface)),
        ),
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: Text('${product['price'] ?? product['rate'] ?? ''}',
              style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: Theme.of(context).colorScheme.primary)),
        ),
        if (features.isNotEmpty) PrSectionLabel('Features'),
        ...features.map((f) => Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(children: [
                const Icon(Icons.check_circle_outline, size: 18),
                const SizedBox(width: 8),
                Expanded(child: Text('$f', style: TextStyle(fontSize: M3Type.listSub))),
              ]),
            )),
        const SizedBox(height: 14),
        PrButton('Order this product', icon: Icons.shopping_cart_outlined,
            onTap: () => onBlocked('Order product', kCheckout)),
      ],
    );
  }
}

// ============================================================================
// ORDER REQUESTS / QUOTES (LIVE: /client/quotes)
// ============================================================================

class OwnerQuotesScreen extends StatefulWidget {
  const OwnerQuotesScreen({super.key, required this.api, required this.onOpenQuote});
  final Api api;
  final void Function(Map<String, dynamic>) onOpenQuote;

  @override
  State<OwnerQuotesScreen> createState() => _OwnerQuotesScreenState();
}

class _OwnerQuotesScreenState extends State<OwnerQuotesScreen> {
  List<dynamic>? _quotes;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final q = await widget.api.clientQuotes();
      if (!mounted) return;
      setState(() { _quotes = q; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load quotes.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _quotes ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.request_quote_outlined,
      emptyTitle: 'No quotes',
      emptySub: 'No supplier quotes for this school.',
      builder: (context, items) => Column(children: [
        ...items.map((q) {
          final m = q is Map ? q.cast<String, dynamic>() : <String, dynamic>{};
          final status = '${m['status'] ?? 'sent'}';
          return Card(
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            child: ListTile(
              title: Text('${m['quote_no'] ?? m['id'] ?? 'Quote'}',
                  style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
              subtitle: Text('\u20b9${m['amount'] ?? '—'} · ${m['project'] ?? ''}',
                  style: TextStyle(fontSize: M3Type.listSub)),
              trailing: PrPill(status),
              onTap: () => widget.onOpenQuote(m),
            ),
          );
        }),
      ]),
    );
  }
}

class OwnerQuoteScreen extends StatelessWidget {
  const OwnerQuoteScreen({super.key, required this.quote, required this.onBack,
      required this.onBlocked});
  final Map<String, dynamic> quote;
  final VoidCallback onBack;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final rows = <MapEntry<String, String>>[
      MapEntry('Quote no.', '${quote['quote_no'] ?? quote['id'] ?? '—'}'),
      MapEntry('Project', '${quote['project'] ?? '—'}'),
      MapEntry('Amount', '\u20b9${quote['amount'] ?? '—'}'),
      MapEntry('Status', '${quote['status'] ?? '—'}'),
      MapEntry('Valid', '${quote['valid'] ?? '—'}'),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('Quote', actionLabel: 'Back', onAction: onBack, top: 4),
        PrKvTable(rows: rows),
        const SizedBox(height: 14),
        PrButton('Accept quote', icon: Icons.thumb_up_outlined, onTap: () => onBlocked(
            'Accept quote', 'POST /client/quotes/:id/accept is campus (client)-scoped '
            'and the service resolves the caller\u2019s own school. The platform Owner '
            '(super_admin) carries no single campus claim, so acceptance resolves to '
            'no campus.')),
      ],
    );
  }
}

/// ---------------------------------------------------------------------------
/// OWNER DETAIL DRILL-IN (R-1/R-2: a real, data-driven detail — never a fake)
///
/// The teacher / staff / proof lists are LIVE, so each row opens a detail
/// dialog built from the fields ALREADY loaded on that row's map. A field the
/// endpoint does not return renders the honest em-dash placeholder (`—`), never
/// a fabricated value. The proof dialog lets the Owner review a correction
/// request before the existing single / bulk sign-off.
/// ---------------------------------------------------------------------------

/// One labelled value line inside [_OwnerDetailDialog].
class _DetailField {
  const _DetailField(this.label, this.value);
  final String label;
  final String value;
}

/// First non-empty string among [keys] in the row map, else null.
String? _detailStr(Map<String, dynamic> m, List<String> keys) {
  for (final k in keys) {
    final v = m[k];
    if (v == null) continue;
    final s = '$v'.trim();
    if (s.isNotEmpty) return s;
  }
  return null;
}

/// `camelCase` / `snake_case` -> `Camel Case` label for dynamically-shown keys.
String _detailLabel(String key) {
  var s = key.replaceAll(RegExp(r'[_\-\s]+'), ' ');
  s = s.replaceAllMapped(RegExp(r'([a-z0-9])([A-Z])'), (m) => '${m[1]} ${m[2]}');
  s = s.replaceAllMapped(RegExp(r'([A-Z]+)([A-Z][a-z])'), (m) => '${m[1]} ${m[2]}');
  s = s.trim();
  if (s.isEmpty) return key;
  return s[0].toUpperCase() + s.substring(1);
}

/// Every other REAL field the row map carries (present-only, nested maps
/// skipped, lists joined) so nothing the endpoint returned is hidden.
List<_DetailField> _detailExtraFields(
    Map<String, dynamic> m, Set<String> skip) {
  final out = <_DetailField>[];
  m.forEach((k, v) {
    if (skip.contains(k) || v == null) return;
    final String s;
    if (v is List) {
      s = v.map((e) => '$e').join(', ').trim();
    } else if (v is Map) {
      return; // nested object — not a reviewable scalar line
    } else {
      s = '$v'.trim();
    }
    if (s.isEmpty) return;
    out.add(_DetailField(_detailLabel(k), s));
  });
  return out;
}

/// Opens the data-driven detail dialog for a teacher / staff / proof row map.
Future<void> _showOwnerDetail(
    BuildContext context, String kind, Map<String, dynamic> m) async {
  final List<_DetailField> fields;
  final String title;
  if (kind == 'proof') {
    title = 'Correction request';
    fields = [
      _DetailField('ID', _detailStr(m, ['id', 'proofId']) ?? '—'),
      _DetailField('Status', _detailStr(m, ['status']) ?? '—'),
      // Every other real field schoolProofs() returned, present-only.
      ..._detailExtraFields(m, const {'id', 'proofId', 'status'}),
    ];
  } else {
    final isTeacher = kind == 'teacher';
    final name = _detailStr(m, ['fullName', 'name']);
    title = name ?? (isTeacher ? 'Teacher' : 'Staff');
    final curated = <_DetailField>[
      _DetailField('Name', name ?? '—'),
      if (isTeacher) ...[
        _DetailField('Email', _detailStr(m, ['email']) ?? '—'),
        _DetailField('Phone', _detailStr(m, ['phone']) ?? '—'),
        _DetailField(
            'Role', _detailStr(m, ['role', 'designation', 'subject']) ?? '—'),
      ] else ...[
        _DetailField('Role', _detailStr(m, ['role', 'designation']) ?? '—'),
        _DetailField('Phone', _detailStr(m, ['phone']) ?? '—'),
        _DetailField('Email', _detailStr(m, ['email']) ?? '—'),
      ],
      _DetailField('Status', _detailStr(m, ['status']) ?? '—'),
    ];
    fields = [
      ...curated,
      ..._detailExtraFields(m, const {
        'id', 'proofId', 'fullName', 'name', 'email', 'phone',
        'role', 'designation', 'subject', 'status',
      }),
    ];
  }
  await showDialog<void>(
    context: context,
    builder: (_) => _OwnerDetailDialog(title: title, fields: fields),
  );
}

/// The Owner's detail drill-in dialog: a labelled field list built from real
/// loaded row data (R-1/R-2 anti-fake). No static placeholder content.
class _OwnerDetailDialog extends StatelessWidget {
  const _OwnerDetailDialog({required this.title, required this.fields});
  final String title;
  final List<_DetailField> fields;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: Text(title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final f in fields)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: 120,
                      child: Text(f.label,
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              color: cs.onSurfaceVariant)),
                    ),
                    Expanded(
                      child: Text(f.value,
                          style: TextStyle(
                              fontSize: M3Type.listTitle, color: cs.onSurface)),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Close')),
      ],
    );
  }
}

// ============================================================================
// TEACHERS (LIVE: /school/teachers) + STAFF (LIVE: /school/staff)
// ============================================================================

class OwnerTeachersScreen extends StatefulWidget {
  const OwnerTeachersScreen({super.key, required this.api, required this.onAdd});
  final Api api;
  final VoidCallback onAdd;

  @override
  State<OwnerTeachersScreen> createState() => _OwnerTeachersScreenState();
}

class _OwnerTeachersScreenState extends State<OwnerTeachersScreen> {
  List<dynamic>? _teachers;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final t = await widget.api.schoolTeachers();
      if (!mounted) return;
      setState(() { _teachers = t; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load teachers.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _teachers ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.supervisor_account_outlined,
      emptyTitle: 'No teachers',
      emptySub: 'No teachers registered for this school.',
      emptyAction: PrButton('Add teacher', icon: Icons.person_add, onTap: widget.onAdd),
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(children: [
            Expanded(child: Text('${items.length} teachers', style: TextStyle(fontSize: M3Type.listSub, color: Theme.of(context).colorScheme.onSurfaceVariant))),
            PrActionChip('Add teacher', icon: Icons.person_add, onTap: widget.onAdd),
          ]),
        ),
        ...items.map((t) {
          final m = t is Map ? t.cast<String, dynamic>() : <String, dynamic>{};
          final status = '${m['status'] ?? 'Active'}';
          return _ListRow(icon: Icons.person_outline,
              title: '${m['fullName'] ?? m['name'] ?? 'Teacher'}',
              sub: '${m['email'] ?? ''} · ${m['phone'] ?? ''}',
              trailing: status,
              onTap: () => _showOwnerDetail(context, 'teacher', m)); // real data-driven detail (R-1/R-2)
        }),
      ]),
    );
  }
}

class OwnerStaffScreen extends StatefulWidget {
  const OwnerStaffScreen({super.key, required this.api, required this.onAdd});
  final Api api;
  final VoidCallback onAdd;

  @override
  State<OwnerStaffScreen> createState() => _OwnerStaffScreenState();
}

class _OwnerStaffScreenState extends State<OwnerStaffScreen> {
  List<dynamic>? _staff;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final s = await widget.api.schoolStaff();
      if (!mounted) return;
      setState(() { _staff = s; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load staff.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _staff ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.work_outline,
      emptyTitle: 'No staff',
      emptySub: 'No staff registered for this school.',
      emptyAction: PrButton('Add staff', icon: Icons.person_add, onTap: widget.onAdd),
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(children: [
            Expanded(child: Text('${items.length} staff', style: TextStyle(fontSize: M3Type.listSub, color: Theme.of(context).colorScheme.onSurfaceVariant))),
            PrActionChip('Add staff', icon: Icons.person_add, onTap: widget.onAdd),
          ]),
        ),
        ...items.map((s) {
          final m = s is Map ? s.cast<String, dynamic>() : <String, dynamic>{};
          final status = '${m['status'] ?? 'Active'}';
          return _ListRow(icon: Icons.work_outline,
              title: '${m['fullName'] ?? m['name'] ?? 'Staff'}',
              sub: '${m['role'] ?? m['designation'] ?? ''} · ${m['phone'] ?? ''}',
              trailing: status,
              onTap: () => _showOwnerDetail(context, 'staff', m)); // real data-driven detail (R-1/R-2)
        }),
      ]),
    );
  }
}

// ============================================================================
// NEW TEACHER / STAFF / STUDENT (LIVE: POST /school/teachers|staff|students)
// ============================================================================

/// Generic onboarding form used by newteacher / newstaff / newstudent. The
/// fields adapt to [kind]; the submit posts to the matching /school/* route.
class OwnerNewPersonScreen extends StatefulWidget {
  const OwnerNewPersonScreen(
      {super.key,
      required this.api,
      required this.kind,
      required this.onDone,
      this.onBulk});
  final Api api;
  final String kind; // 'teacher' | 'staff' | 'student'
  final VoidCallback onDone;

  /// When set, shows the "Bulk import" entry that opens the shared
  /// [BulkUploadScreen] for this section (Owner has Add perm for all three).
  final VoidCallback? onBulk;

  @override
  State<OwnerNewPersonScreen> createState() => _OwnerNewPersonScreenState();
}

class _OwnerNewPersonScreenState extends State<OwnerNewPersonScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _extra = TextEditingController();
  bool _busy = false;
  String? _error;

  String get _title => switch (widget.kind) {
        'teacher' => 'New Teacher',
        'staff' => 'New Staff',
        _ => 'New Student',
      };

  String get _extraLabel => switch (widget.kind) {
        'teacher' => 'Classes / subjects (optional)',
        'staff' => 'Role / designation (optional)',
        _ => 'Class (optional)',
      };

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _phone.dispose();
    _extra.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'Full name is required.');
      return;
    }
    setState(() { _busy = true; _error = null; });
    final body = <String, dynamic>{
      'fullName': _name.text.trim(),
      'email': _email.text.trim(),
      'phone': _phone.text.trim(),
    };
    if (_extra.text.trim().isNotEmpty) {
      body[widget.kind == 'student' ? 'className' : 'role'] = _extra.text.trim();
    }
    try {
      switch (widget.kind) {
        case 'teacher':
          await widget.api.createTeacher(body);
        case 'staff':
          await widget.api.createStaff(body);
        default:
          await widget.api.createStudent(body);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$_title created')));
      widget.onDone();
    } catch (e) {
      if (!mounted) return;
      setState(() { _busy = false; _error = 'Create failed: $e'; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head(_title, actionLabel: 'Back', onAction: widget.onDone, top: 4),
        Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: TextField(controller: _name, decoration: const InputDecoration(labelText: 'Full name'))),
        Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: TextField(controller: _email, decoration: const InputDecoration(labelText: 'Email'))),
        Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: TextField(controller: _phone, decoration: const InputDecoration(labelText: 'Phone (10-digit)'))),
        Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: TextField(controller: _extra, decoration: InputDecoration(labelText: _extraLabel))),
        if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error))),
        const SizedBox(height: 14),
        if (widget.onBulk != null) ...[
          Align(
            alignment: Alignment.centerLeft,
            child: PrActionChip('Bulk import (CSV)', icon: Icons.upload_file_outlined,
                onTap: widget.onBulk!),
          ),
          const SizedBox(height: 10),
        ],
        PrButton('Create', icon: Icons.person_add, onTap: _busy ? null : _save),
      ],
    );
  }
}

// ============================================================================
// PROFILE (LIVE: /school/profile) + SETTINGS (LIVE: /settings/platform)
// ============================================================================

class OwnerProfileScreen extends StatefulWidget {
  const OwnerProfileScreen({super.key, required this.api});
  final Api api;

  @override
  State<OwnerProfileScreen> createState() => _OwnerProfileScreenState();
}

class _OwnerProfileScreenState extends State<OwnerProfileScreen> {
  Map<String, dynamic>? _profile;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// Self-service password change (POST /auth/change-password, C61/§13.5).
  /// The dialog verifies the current password server-side and pops with `''`
  /// on success (-> confirmation SnackBar) or stays open with the server's
  /// error on failure — never a fabricated success.
  Future<void> _changePassword() async {
    final changed = await showDialog<String>(
      context: context,
      builder: (_) => _ChangePasswordDialog(api: widget.api),
    );
    if (changed != null && mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Password updated')));
    }
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final p = await widget.api.schoolProfile();
      if (!mounted) return;
      setState(() { _profile = p; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load profile.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    if (_error != null) return Padding(padding: const EdgeInsets.all(16), child: PrError(message: _error!, onRetry: _load));
    final p = _profile ?? const {};
    final rows = <MapEntry<String, String>>[
      MapEntry('Full name', '${p['fullName'] ?? OData.name}'),
      MapEntry('Email', '${p['email'] ?? OData.email}'),
      MapEntry('Phone', '${p['phone'] ?? OData.mobile}'),
      MapEntry('School', '${p['schoolName'] ?? OData.school}'),
      MapEntry('School code', '${p['schoolCode'] ?? OData.schoolCode}'),
      MapEntry('Status', '${p['status'] ?? 'Active'}'),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Head('Profile', top: 4),
        PrKvTable(rows: rows),
        const SizedBox(height: 14),
        Card(
          margin: EdgeInsets.zero,
          clipBehavior: Clip.antiAlias,
          child: M3ListItem(
            title: 'Change password',
            subtitle: 'Verify current, set a new one',
            icon: Icons.lock_reset_outlined,
            onTap: _changePassword,
          ),
        ),
        const SizedBox(height: 14),
        PrSectionLabel('Employment'),
        PrKvTable(rows: [
          MapEntry('Designation', 'School Owner · Proprietor'),
          MapEntry('Owner ID', 'OWN-GVPS-001'),
          MapEntry('Campus', '${OData.campus} · Noida'),
          MapEntry('Academic session', OData.academicYear),
        ]),
        const SizedBox(height: 14),
        PrSectionLabel('Capabilities'),
        ...OData.permsAll.map((e) => Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(children: [
                Expanded(child: Text(e[0], style: TextStyle(fontSize: M3Type.listSub))),
                PrPill(e[1] == 'allow' ? 'Approved' : 'Restricted'),
              ]),
            )),
      ],
    );
  }
}

/// Change-password dialog (prototype D-021 `OWNER_openChangePassword`):
/// verify the current password server-side, then set a new one (min 10
/// characters). On success it pops with `''` (the screen shows the
/// confirmation SnackBar); on failure it stays open and shows the server's
/// error message — never a fabricated success.
class _ChangePasswordDialog extends StatefulWidget {
  const _ChangePasswordDialog({required this.api});
  final Api api;

  @override
  State<_ChangePasswordDialog> createState() => _ChangePasswordDialogState();
}

class _ChangePasswordDialogState extends State<_ChangePasswordDialog> {
  final _curCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confCtrl = TextEditingController();
  String? _curErr;
  String? _newErr;
  String? _confErr;
  String? _apiErr;
  bool _busy = false;

  @override
  void dispose() {
    _curCtrl.dispose();
    _newCtrl.dispose();
    _confCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final cur = _curCtrl.text;
    final nw = _newCtrl.text;
    final cf = _confCtrl.text;
    setState(() {
      _curErr = cur.isEmpty ? 'Enter your current password' : null;
      _newErr =
          nw.length < 10 ? 'New password must be at least 10 characters' : null;
      _confErr = cf != nw ? 'Passwords do not match' : null;
      _apiErr = null;
    });
    if (_curErr != null || _newErr != null || _confErr != null) return;
    setState(() => _busy = true);
    final err = await widget.api.changePassword(cur, nw);
    if (!mounted) return;
    if (err == null) {
      Navigator.of(context).pop('');
      return;
    }
    setState(() {
      _busy = false;
      _apiErr = err;
    });
  }

  InputDecoration _dec(String label, String hint) => InputDecoration(
        labelText: label,
        hintText: hint,
        border: const OutlineInputBorder(),
      );

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Change password'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Verify your current password, then set a new one (min 10 characters).',
              style: TextStyle(fontSize: M3Type.small),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _curCtrl,
              obscureText: true,
              decoration: _dec('Current password', '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'),
            ),
            if (_curErr != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(_curErr!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: Theme.of(context).colorScheme.error)),
              ),
            const SizedBox(height: 8),
            TextField(
              controller: _newCtrl,
              obscureText: true,
              decoration: _dec('New password', 'Min 10 characters'),
            ),
            if (_newErr != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(_newErr!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: Theme.of(context).colorScheme.error)),
              ),
            const SizedBox(height: 8),
            TextField(
              controller: _confCtrl,
              obscureText: true,
              decoration: _dec('Confirm new password', 'Re-enter new password'),
            ),
            if (_confErr != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(_confErr!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: Theme.of(context).colorScheme.error)),
              ),
            if (_apiErr != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(_apiErr!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: Theme.of(context).colorScheme.error)),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: const Text('Update password'),
        ),
      ],
    );
  }
}

class OwnerSettingsScreen extends StatefulWidget {
  const OwnerSettingsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerSettingsScreen> createState() => _OwnerSettingsScreenState();
}

class _OwnerSettingsScreenState extends State<OwnerSettingsScreen> {
  List<dynamic>? _settings;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final s = await widget.api.settingsGet('platform');
      if (!mounted) return;
      setState(() { _settings = s; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load platform settings.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _settings ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.settings_outlined,
      emptyTitle: 'No platform settings',
      emptySub: 'No settings rows stored for the platform scope yet.',
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: PrBanner(icon: Icons.info_outline, child: Text(
              'The Owner reads/writes the platform settings scope '
              '(GET/PUT /settings/platform) — the only scope a top-level '
              'super_admin is permitted to reach (settings.controller.ts '
              'permits super_admin/admin for platform).')),
        ),
        ...items.map((s) {
          final m = s is Map ? s.cast<String, dynamic>() : <String, dynamic>{};
          return _ListRow(icon: Icons.tune_outlined,
              title: '${m['key'] ?? 'Setting'}',
              sub: '${m['value'] ?? ''}',
              onTap: () => widget.onBlocked('Edit ${m['key'] ?? 'setting'}',
                  'PUT /settings/platform requires settings.manage; the Owner '
                  'passes the guard, but editing values inline is not wired in '
                  'this port. Set the key via the platform console.'));
        }),
      ]),
    );
  }
}

// ============================================================================
// FORM SETTINGS (LIVE read: /forms) — edit honest-blocked
// ============================================================================

class OwnerFormsetScreen extends StatefulWidget {
  const OwnerFormsetScreen({super.key, required this.api, required this.onBack,
      required this.onBlocked});
  final Api api;
  final VoidCallback onBack;
  final void Function(String, String) onBlocked;

  @override
  State<OwnerFormsetScreen> createState() => _OwnerFormsetScreenState();
}

class _OwnerFormsetScreenState extends State<OwnerFormsetScreen> {
  List<dynamic>? _forms;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final f = await widget.api.forms();
      if (!mounted) return;
      setState(() { _forms = f; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load form settings.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _forms ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.assignment_outlined,
      emptyTitle: 'No form definitions',
      emptySub: 'No custom ID-card form fields defined for this school.',
      builder: (context, items) => Column(children: [
        _Head('Form Settings', actionLabel: 'Back', onAction: widget.onBack, top: 4),
        ...items.map((f) {
          final m = f is Map ? f.cast<String, dynamic>() : <String, dynamic>{};
          return _ListRow(icon: Icons.assignment_outlined,
              title: '${m['name'] ?? m['key'] ?? 'Field'}',
              sub: '${m['type'] ?? ''} · ${m['label'] ?? ''}',
              onTap: () => widget.onBlocked('Edit form field',
                  'GET /forms is available (client-scoped) but there is no '
                  'confirmed write route to edit custom ID-card form fields, so '
                  'editing is blocked rather than faked.'));
        }),
      ]),
    );
  }
}

// ============================================================================
// APP ACTIVITY (LIVE: /audit — platform scope, super_admin permitted)
// ============================================================================

class OwnerActivityScreen extends StatefulWidget {
  const OwnerActivityScreen({super.key, required this.api});
  final Api api;

  @override
  State<OwnerActivityScreen> createState() => _OwnerActivityScreenState();
}

class _OwnerActivityScreenState extends State<OwnerActivityScreen> {
  List<dynamic>? _events;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final e = await widget.api.auditRecent();
      if (!mounted) return;
      setState(() { _events = e; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load audit events.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _events ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.timeline_outlined,
      emptyTitle: 'No audit events',
      emptySub: 'No login / sensitive-action audit rows yet (C59).',
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: PrBanner(icon: Icons.verified_user_outlined, child: Text(
              'GET /audit is platform-scope only (@RequireScope platform + '
              'report.view_scoped) — the top-level Owner is the one role that '
              'reads the cross-campus action audit (C59).')),
        ),
        ...items.map((e) {
          final m = e is Map ? e.cast<String, dynamic>() : <String, dynamic>{};
          return _ListRow(icon: Icons.timeline_outlined,
              title: '${m['action'] ?? m['event'] ?? m['key'] ?? 'Event'}',
              sub: '${m['actor'] ?? m['actorId'] ?? ''} · ${m['ts'] ?? m['createdAt'] ?? ''}');
        }),
      ]),
    );
  }
}

// ============================================================================
// USER ACCESS (LIVE: /school/access — cross-campus read, P1-6 §20.12(6))
// Owner decision #6: the Owner reads access states across ALL campuses; the
// Super Principal across its OWN; every other role its single campus. This
// screen is READ-ONLY — write governance (restrict/deactivate) stays with the
// campus Principal and is not exposed here.
// ============================================================================

class OwnerAccessScreen extends StatefulWidget {
  const OwnerAccessScreen({super.key, required this.api});
  final Api api;

  @override
  State<OwnerAccessScreen> createState() => _OwnerAccessScreenState();
}

class _OwnerAccessScreenState extends State<OwnerAccessScreen> {
  List<dynamic>? _rows;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolAccess();
      if (!mounted) return;
      setState(() { _rows = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load user access states.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _rows ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.admin_panel_settings_outlined,
      emptyTitle: 'No users in scope',
      emptySub: 'No access states are returned for your campus scope (C22).',
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: PrBanner(icon: Icons.admin_panel_settings_outlined, child: Text(
              'GET /school/access is cross-campus read (P1-6): the Owner sees '
              'every campus, the Super Principal its own, every other role its '
              'single campus. Restrict / deactivate are Principal-only (C66) '
              'and are not exposed here.')),
        ),
        ...items.map((e) {
          final m = e is Map ? e.cast<String, dynamic>() : <String, dynamic>{};
          final name = (m['full_name'] ?? '') as String;
          final role = (m['role_key'] ?? '') as String;
          final status = (m['status'] ?? '') as String;
          final sessions = m['active_sessions'];
          return _ListRow(icon: Icons.person_outline,
              title: name.isNotEmpty ? name : '\u2014',
              sub: '$role \u00b7 $status \u00b7 active sessions: ${sessions ?? '\u2014'}');
        }),
      ]),
    );
  }
}

// ============================================================================
// HONEST-BLOCKED screens (no confirmed endpoint / campus-scoped service)
// ============================================================================

class OwnerBlockedScreen extends StatelessWidget {
  const OwnerBlockedScreen({super.key, required this.icon, required this.title,
      required this.sub, required this.reason, required this.onBlocked});
  final IconData icon;
  final String title;
  final String sub;
  final String reason;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) => _BlockedScreen(
      icon: icon, title: title, sub: sub, reason: reason, onBlocked: onBlocked);
}

/// Cross-campus project READ for the Owner (ODR-3). The Owner is the top-level
/// `super_admin`: the backend ABAC gate (campus.read + RequireScopeAny) returns
/// ALL projects across every campus. Reads GET /projects (cross-campus), NOT the
/// client-scoped GET /school/projects. This is the formerly honest-blocked Owner
/// Projects tile, now LIVE — the prototype referenced a client-scope route that
/// the Owner token cannot carry; the cross-campus route is the real one.
/// Honest field rule (C28): a null/absent value renders '—', never a sample.
class OwnerProjectsScreen extends StatefulWidget {
  const OwnerProjectsScreen({super.key, required this.api});
  final Api api;

  @override
  State<OwnerProjectsScreen> createState() => _OwnerProjectsScreenState();
}

class _OwnerProjectsScreenState extends State<OwnerProjectsScreen> {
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
      final r = await widget.api.listProjects();
      if (!mounted) return;
      setState(() {
        _items = r;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load projects.';
        _loading = false;
      });
    }
  }

  static String _fmt(Object? v) =>
      (v == null || '$v'.trim().isEmpty) ? '\u2014' : '$v';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final total = _items.length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Projects',
              marginTop: 8,
              trailing: StatusChip('$total project${total == 1 ? '' : 's'}',
                  tone: total == 0 ? PillTone.ok : PillTone.neutral, dot: true)),
          const SizedBox(height: 4),
          Text(
            'LIVE from GET /projects — ALL campuses consolidated (ODR-3). The '
            'Owner is the top-level super_admin, so the ABAC gate returns every '
            'project across all campuses; each card names its school.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 8),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.assignment_outlined,
            emptyTitle: 'No projects yet',
            emptySub: 'Cross-campus projects appear here as design work is created.',
            builder: (context, items) => Column(
              children: [
                for (final raw in items) ...[
                  _projectCard(context, Map<String, dynamic>.from(raw as Map)),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _projectCard(BuildContext context, Map<String, dynamic> p) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: Text(_fmt(p['name']),
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
            PrPill(_fmt(p['status'])),
          ],
        ),
        const SizedBox(height: 6),
        Text('${_fmt(p['product_kind'])} · school ${_fmt(p['client_name'])}',
            style: TextStyle(
                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
        const SizedBox(height: 2),
        Text('updated ${_fmt(p['updated_at'])}',
            style: TextStyle(
                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
    );
  }
}



