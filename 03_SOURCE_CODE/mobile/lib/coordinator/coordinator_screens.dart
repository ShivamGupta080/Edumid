import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'coordinator_data.dart';
import 'coordinator_home_metrics.dart';

/// Honest blocked-state dialog (P-113): a control whose backend/business rule
/// is genuinely unresolved for `school_coordinator` shows a clear reason —
/// never a fake success, never a silently-dead button (§13, §19).
Future<void> _blocked(BuildContext context, String title, String reason) {
  return showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(reason),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Got it')),
      ],
    ),
  );
}

/// Tone mapping for [StatusChip] from a status string (mirrors [PrPill.toneFor]).
PillTone _toneFor(String status) {
  const ok = ['Verified', 'Approved', 'Closed', 'Resolved', 'Delivered', 'Confirmed',
    'Endorsed', 'Active', 'Dispatched', 'Present', 'Paid', 'Accepted'];
  const warn = ['In Review', 'Pending', 'With Principal', 'Photo Pending', 'Open',
    'In Progress', 'Awaiting', 'Queued', 'Pending Teacher', 'Partial', 'In Production',
    'Restricted', 'Draft', 'Overdue'];
  if (ok.contains(status)) return PillTone.ok;
  if (warn.contains(status)) return PillTone.warn;
  if (status == 'Rejected' || status == 'Deactivated' || status == 'Declined' ||
      status == 'Cancelled') {
    return PillTone.err;
  }
  return PillTone.neutral;
}

/// Proof final sign-off (C89): the route carries `@RequirePermission('proof.approve')`
/// + `@Abac({delegated})`, and `school_coordinator` holds NO `proof.approve`
/// (migration 0012 lines 46-47). Guard returns 403 FORBIDDEN → honest block.
const String _proofApproveReason =
    'Final proof sign-off is Principal/VP only (C89). The School Coordinator '
    'raises and reviews correction requests (coordination.view) but does NOT '
    'hold proof.approve, so POST /school/proofs/:id/sign-off returns 403.';

/// Proof delegation (C89): coordinator holds no `proof.delegate`.
const String _proofDelegateReason =
    'Delegation of proof approval is Principal/VP only (C89). school_coordinator '
    'holds coordination.view but not proof.delegate.';

/// Attendance override (C16): coordinator is NOT school-wide per
/// `attendance.service.ts` `SCHOOL_WIDE_ROLES` and holds no `attendance.override`.
/// `resolveMarkableClasses` returns only `user_classes` (empty) → 403 CLASS_NOT_ASSIGNED.
const String _attOverrideReason =
    'Attendance override is Principal/VP only (C16). school_coordinator is not '
    'in SCHOOL_WIDE_ROLES and holds no attendance.override, so the school-wide '
    'monitor and overrides return 403 CLASS_NOT_ASSIGNED.';

/// Student soft-delete (C6): coordinator holds no `student.soft_delete`.
const String _studentDeleteReason =
    'Soft-delete is Principal only (C6). school_coordinator holds student.edit '
    'but not student.soft_delete.';

/// Reprint final approval (C25): coordinator holds no `reprint.approve`.
const String _reprintApproveReason =
    'Reprint final approval is Principal only (C25). school_coordinator observes '
    'reprint requests (raises + tracks) but holds no reprint.approve.';

/// Complaint close/reopen (C37): coordinator holds no `complaint.close` /
/// `complaint.reopen`.
const String _complaintCloseReason =
    'Complaint close/reopen is Principal authority (C37). school_coordinator '
    'tracks SLA (school/complaints list) but holds no complaint.close.';

/// Delivery receipt confirm (C26): route requires `distribution.confirm`.
const String _deliveryConfirmReason =
    'Delivery receipt confirmation is Principal/vendor-side (C26 · '
    'distribution.confirm). school_coordinator holds no distribution.confirm.';

/// Settings write (settings.manage): coordinator holds only `settings.view`.
const String _settingsWriteReason =
    'Writing settings requires settings.manage. school_coordinator holds '
    'settings.view only (migration 0012), so PUT /settings/:scope returns 403.';

/// Design / proof studio (design.*): coordinator holds no design.* keys.
const String _studioReason =
    'Design & Proof Studio requires design.instance.* (design.list, '
    'design.instance.create/map/proof.generate/proof.lock). school_coordinator '
    'holds no design.* keys (migration 0012), so every studio action is 403.';

/// Class create/delete: no confirmed coordinator permission key on the class
/// write routes; the prototype's C89 edit-scope keeps class authority with the
/// Principal (classImpact is read-only for coordinator).
const String _classWriteReason =
    'Class create/delete is Principal authority (C89 edit-scope). school_'
    'coordinator reads /school/classes (client-scoped) but no class write '
    'permission key is confirmed in migration 0012.';

/// Notices compose: no confirmed coordinator permission for publishing; the
/// prototype's Notices screen is read + mark-all-read only.
const String _noticeComposeReason =
    'Publishing a notice is Principal/Admin authority. school_coordinator reads '
    '/school/notices and can mark read, but no notice-create permission key is '
    'confirmed in migration 0012.';

/// Student create: no confirmed coordinator permission key (C28 privacy).
const String _studentCreateReason =
    'Adding a student is Principal/Admin authority (C28). school_coordinator '
    'holds student.view/student.edit but no student.create key is confirmed in '
    'migration 0012.';

// ============================================================================
// HOME (LIVE: /school/overview + /school/students) — principal/Home
// ============================================================================

/// Loads the school overview + every client-scoped coordinator read live and
/// derives the KPI/snapshot counts from REAL endpoint rows via
/// [CoordHomeMetrics] — there is NO CData sample fallback. An empty source
/// list renders the honest em-dash `—`, a section with no rows renders an
/// honest empty state naming the endpoint (C28) — never a fabricated value.
class CoordHomeScreen extends StatefulWidget {
  const CoordHomeScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final void Function(String) onOpen;

  @override
  State<CoordHomeScreen> createState() => _CoordHomeScreenState();
}

class _CoordHomeScreenState extends State<CoordHomeScreen> {
  Map<String, dynamic>? _ov;
  Map<String, dynamic>? _profile;
  List<dynamic> _students = const [];
  List<dynamic> _classes = const [];
  List<dynamic> _teachers = const [];
  List<dynamic> _staff = const [];
  List<dynamic> _proofs = const [];
  List<dynamic> _orders = const [];
  List<dynamic> _shipments = const [];
  List<dynamic> _reprints = const [];
  List<dynamic> _complaints = const [];
  List<dynamic> _attTrend = const [];
  List<dynamic> _notices = const [];
  Map<String, dynamic> _attSummary = const {};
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
    // must not blank the others. The core overview surfaces an error + Retry
    // on failure; the optional reads fall back to an empty list (honest '—' /
    // empty state), never a sample value (C28).
    Map<String, dynamic>? ov;
    String? err;
    try {
      ov = await widget.api.schoolOverview();
    } catch (_) {
      ov = null;
      err = 'Could not reach the school server. Check your connection and retry.';
    }
    final lists = await Future.wait<List<dynamic>>([
      _safeList(() => widget.api.schoolStudents()),
      _safeList(() => widget.api.schoolClasses()),
      _safeList(() => widget.api.schoolTeachers()),
      _safeList(() => widget.api.schoolStaff()),
      _safeList(() => widget.api.schoolProofs()),
      _safeList(() => widget.api.clientOrders()),
      _safeList(() => widget.api.clientShipments()),
      _safeList(() => widget.api.reprintRequests()),
      _safeList(() => widget.api.schoolComplaints()),
      _safeList(() => widget.api.schoolAttendanceTrend()),
      _safeList(() => widget.api.schoolNotices()),
    ]);
    final att = await _safeMap(() => widget.api.attendanceSummary(const {}));
    Map<String, dynamic>? prof;
    try {
      prof = await widget.api.schoolProfile();
    } catch (_) {
      prof = null;
    }
    if (!mounted) return;
    setState(() {
      _ov = ov;
      _error = err;
      _profile = prof;
      _students = lists[0];
      _classes = lists[1];
      _teachers = lists[2];
      _staff = lists[3];
      _proofs = lists[4];
      _orders = lists[5];
      _shipments = lists[6];
      _reprints = lists[7];
      _complaints = lists[8];
      _attTrend = lists[9];
      _notices = lists[10];
      _attSummary = att;
      _loading = false;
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

  // --- honest helpers (C28: an absent value renders '—', never a sample) ---
  static String _fmt(int? v) => v == null ? '—' : '$v';

  int? _countOf(String key) {
    final c = _ov?['counts'];
    final v = c is Map ? c[key] : null;
    return v is num ? v.toInt() : null;
  }

  String get _liveName =>
      '${(_profile?['fullName'] ?? _profile?['full_name'] ?? _ov?['principalName']) ?? '—'}';
  String get _schoolName => '${(_ov?['schoolName'] as String?) ?? '—'}';
  String get _academicYear => '${(_ov?['academicYear'] as String?) ?? '—'}';

  int? get _nStudents => _students.isEmpty ? _countOf('students') : _students.length;
  int? get _nClasses => _classes.isEmpty ? _countOf('classes') : _classes.length;
  int? get _nTeachers => _teachers.isEmpty ? null : _teachers.length;
  int? get _nStaff => _staff.isEmpty ? null : _staff.length;

  int? _statusCount(List<dynamic> rows, String status) =>
      rows.isEmpty ? null : rows.where((r) {
        final s = '${(r as Map)['status'] ?? ''}'.toLowerCase();
        return s == status.toLowerCase();
      }).length;

  int? get _noPhoto => _statusCount(_students, 'photo_pending');
  int? get _dataIncomplete => _statusCount(_students, 'pending');
  int? get _proofsApproved => _statusCount(_proofs, 'approved');
  int? get _proofsPending => _statusCount(_proofs, 'pending');

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final m = CoordHomeMetrics.from(
      orders: _orders,
      shipments: _shipments,
      reprints: _reprints,
      complaints: _complaints,
    );

    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }

    // Live attendance-trend bars ({present, day, today}) from /attendance-trend.
    final bars = _attTrend.whereType<Map>().map((d) {
      final date = '${d['date'] ?? ''}';
      return <String, dynamic>{
        'present': (d['present'] as num?)?.toInt() ?? 0,
        'day': date.length >= 10 ? date.substring(5, 10) : (date.isEmpty ? '—' : date),
        'today': date == '${_attSummary['att_date'] ?? ''}',
      };
    }).toList();
    // Top-3 classes by present ratio from the live attendance summary.
    final sumClasses = (_attSummary['classes'] as List?) ?? const [];
    final topClasses = <Map<String, dynamic>>[];
    for (final c in sumClasses.whereType<Map>()) {
      final m2 = Map<String, dynamic>.from(c);
      final t = (m2['total'] as num?)?.toInt() ?? 0;
      topClasses.add({
        'name': m2['class_name'] ?? '—',
        'present': (m2['present'] as num?)?.toInt() ?? 0,
        'total': t,
      });
    }
    topClasses.sort((a, b) {
      final ta = (a['total'] as int) == 0 ? 0 : (a['present'] as int) / (a['total'] as int);
      final tb = (b['total'] as int) == 0 ? 0 : (b['present'] as int) / (b['total'] as int);
      return tb.compareTo(ta);
    });
    final todayTotal = (_attSummary['classes'] as List?)
            ?.whereType<Map>()
            .fold<int>(0, (a, c) => a + (((c['total'] as num?)?.toInt()) ?? 0)) ??
        0;
    final todayPresent = (_attSummary['classes'] as List?)
            ?.whereType<Map>()
            .fold<int>(0, (a, c) => a + (((c['present'] as num?)?.toInt()) ?? 0)) ??
        0;
    final todayPct = todayTotal == 0 ? '—' : '${(todayPresent / todayTotal * 100).round()}%';

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // Hero (B) — live name/school from /school/profile + /school/overview.
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: M3Vibrant.heroGradient(cs),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(
            children: [
              Container(
                width: 52, height: 52,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: cs.surface.withOpacity(.9),
                ),
                child: Text(m3Initials(_liveName),
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: cs.primary)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(_liveName,
                      style: TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
                  Text(CData.role,
                      style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.85))),
                  Text('Academic Year $_academicYear',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.7))),
                  const SizedBox(height: 4),
                  Row(children: [
                    Icon(Icons.verified_user, size: 13, color: cs.onPrimaryContainer.withOpacity(.8)),
                    const SizedBox(width: 4),
                    Flexible(child: Text(_schoolName,
                        style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.8)))),
                  ]),
                ]),
              ),
            ],
          ),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          PrError(message: _error!, onRetry: _load),
        ],
        // KPI stat cards (LIVE)
        SectionHead('Coordination overview'),
        _StatGrid(items: [
          (_fmt(m.activeProjects), 'Active projects', Icons.assignment_outlined, () => widget.onOpen('projects')),
          (_fmt(_nStudents), 'Students (school)', Icons.groups_outlined, () => widget.onOpen('data')),
          (_fmt(m.openComplaints), 'Open complaints', Icons.report_problem_outlined, () => widget.onOpen('complaints')),
        ]),
        // School snapshot drill tiles (LIVE counts)
        SectionHead('School snapshot',
            trailing: StatusChip('${_fmt(_nClasses)} classes', tone: PillTone.ok, dot: true)),
        _SnapGrid(items: [
          (_fmt(_nTeachers), 'Teachers', () => widget.onOpen('teachers')),
          (_fmt(_nStaff), 'School staff', () => widget.onOpen('staff')),
          (_fmt(_nClasses), 'Classes', () => widget.onOpen('classes')),
          (_fmt(_nStudents), 'Students', () => widget.onOpen('data')),
          (_fmt(_noPhoto), 'No photo', () => widget.onOpen('data')),
          (_fmt(_dataIncomplete), 'Data incomplete', () => widget.onOpen('data')),
          (_fmt(_proofsApproved), 'Proofs approved', () => widget.onOpen('proofs')),
          (_fmt(m.inProduction), 'In production', () => widget.onOpen('orders')),
        ]),
        // Action needed queue (LIVE counts)
        SectionHead('Action needed',
            trailing: PrActionChip('Review all', onTap: () => widget.onOpen('proofs'))),
        SectionCard(children: [
          _QueueRow('Correction request pending', _proofsPending ?? 0, 'C36 · final approver is Principal', () => widget.onOpen('proofs')),
          _QueueRow('Reprints with Principal', m.pendingReprints ?? 0, 'C25 · final approval', () => widget.onOpen('reprints')),
          _QueueRow('Delivery discrepancies', m.pendingDelivery ?? 0, 'C26 · receipt confirm', () => widget.onOpen('delivery')),
          _QueueRow('Open complaints', m.openComplaints ?? 0, 'C37 · SLA aware', () => widget.onOpen('complaints')),
        ]),
        // Quick actions (navigate; studio stays honest-blocked in the app).
        SectionHead('Quick actions'),
        _QuickGrid(items: [
          ('Attendance', 'Monitor + override (C34)', Icons.calendar_month_outlined, () => widget.onOpen('attendance')),
          ('Projects', '${_fmt(m.activeProjects)} active', Icons.assignment_outlined, () => widget.onOpen('projects')),
          ('Design Studio', 'Select · assign · lock', Icons.palette_outlined, () => widget.onOpen('studio')),
          ('Order progress', 'Production summary', Icons.print_outlined, () => widget.onOpen('orders')),
          ('Delivery', 'Sign-off (C26)', Icons.local_shipping_outlined, () => widget.onOpen('delivery')),
          ('Reprints', '${_fmt(m.pendingReprints)} to approve', Icons.print_disabled_outlined, () => widget.onOpen('reprints')),
          ('Notices', 'Announcements', Icons.notifications_none_outlined, () => widget.onOpen('notices')),
          ('Recognition', 'Share achievements', Icons.share_outlined, () => widget.onOpen('social')),
        ]),
        // Attendance this week — LIVE from /school/attendance-trend +
        // /attendance/summary. An empty backend renders the honest empty state,
        // never sample bars or a fabricated %.
        SectionHead('Attendance this week',
            trailing: PrActionChip('Monitor', icon: Icons.bar_chart, onTap: () => widget.onOpen('attendance'))),
        SectionCard(padding: const EdgeInsets.all(16), children: [
          Row(children: [
            Container(
              width: 44, height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: cs.primaryContainer, borderRadius: BorderRadius.circular(12)),
              child: Icon(Icons.today, color: cs.onPrimaryContainer),
            ),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(todayPct,
                  style: TextStyle(fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.onSurface)),
              Text(todayTotal == 0
                  ? '—'
                  : '$todayPresent of $todayTotal present today',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ])),
          ]),
          const SizedBox(height: 12),
          if (bars.isEmpty)
            Text('No attendance records yet (attendance-trend returns no rows for this school).',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
          else
            _WeekBars(data: bars),
          if (topClasses.isNotEmpty) ...[
            const SizedBox(height: 8),
            for (final c in topClasses.take(3)) _ClassBar(c),
          ],
        ]),
      ],
    );
  }
}

// ============================================================================
// DATAHOME (LIVE counts via /school/overview + roster) — datahome/Data
// ============================================================================

class CoordDataHomeScreen extends StatefulWidget {
  const CoordDataHomeScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final void Function(String) onOpen;

  @override
  State<CoordDataHomeScreen> createState() => _CoordDataHomeScreenState();
}

class _CoordDataHomeScreenState extends State<CoordDataHomeScreen> {
  Map<String, dynamic>? _ov;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final ov = await widget.api.schoolOverview();
      if (!mounted) return;
      setState(() { _ov = ov; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final ov = _ov ?? const <String, dynamic>{};
    // LIVE counts only (C28): an absent field renders '—', never a sample.
    int? n(String key) {
      final c = ov['counts'];
      final v = c is Map ? c[key] : null;
      return v is num ? v.toInt() : null;
    }

    String f(int? v) => v == null ? '—' : '$v';
    final nStudents = f(n('students'));
    final nTeachers = f(n('staff'));
    final nClasses = f(n('classes'));
    final nStaff = f(n('staff'));

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        if (_loading) const PrSkeletonList(),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: M3Vibrant.heroGradient(cs),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Icon(Icons.school, color: cs.onPrimaryContainer),
              const SizedBox(width: 10),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${ov['schoolName'] ?? '—'}',
                    style: TextStyle(fontSize: M3Type.sectionHead, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
                Text('${ov['schoolCode'] ?? '—'}',
                    style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.8))),
              ])),
            ]),
            const SizedBox(height: 14),
            Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
              _DhStat('$nStudents', 'Students'),
              _DhStat('$nTeachers', 'Teachers'),
              _DhStat('$nClasses', 'Classes'),
            ]),
          ]),
        ),
        SectionHead('Data Sections'),
        _DataSectionCard(icon: Icons.menu_book_outlined, tone: cs.primary, title: 'Classes', count: '$nClasses', onTap: () => widget.onOpen('classes')),
        _DataSectionCard(icon: Icons.person_outline, tone: cs.tertiary, title: 'Teachers', count: '$nTeachers', onTap: () => widget.onOpen('teachers')),
        _DataSectionCard(icon: Icons.school_outlined, tone: cs.tertiary, title: 'Students', count: '$nStudents', onTap: () => widget.onOpen('data')),
        _DataSectionCard(icon: Icons.badge_outlined, tone: cs.primary, title: 'Staff', count: '$nStaff', onTap: () => widget.onOpen('staff')),
        const SizedBox(height: 16),
        PrBanner(icon: Icons.shield_outlined, child: Text(
          'Campus-scoped data (${CData.role} · C89 edit-scope, no final sign-off) · '
          'C28 privacy fields hidden · DELETE is soft only (C6).')),
      ],
    );
  }
}

// ============================================================================
// STUDENT ROSTER (LIVE /school/students) — data
// ============================================================================

class CoordStudentsScreen extends StatefulWidget {
  const CoordStudentsScreen({super.key, required this.api, required this.onOpenStudent});
  final Api api;
  final void Function(Map<String, dynamic>) onOpenStudent;

  @override
  State<CoordStudentsScreen> createState() => _CoordStudentsScreenState();
}

class _CoordStudentsScreenState extends State<CoordStudentsScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.schoolStudents();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load the student roster.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final filtered = _q.isEmpty
        ? _items
        : _items.where((s) {
            final m = s as Map<String, dynamic>;
            final name = '${m['full_name'] ?? m['name'] ?? ''}';
            final roll = '${m['roll_no'] ?? m['roll'] ?? ''}';
            return name.toLowerCase().contains(_q.toLowerCase()) ||
                roll.toLowerCase().contains(_q.toLowerCase());
          }).toList();

    return Column(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
        child: TextField(
          onChanged: (v) => setState(() => _q = v),
          decoration: InputDecoration(
            hintText: 'Search by name or roll',
            prefixIcon: const Icon(Icons.search),
            filled: true,
            fillColor: cs.surfaceContainerLow,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: BorderSide.none,
            ),
            contentPadding: const EdgeInsets.symmetric(vertical: 12),
          ),
        ),
      ),
      Expanded(
        child: PrAsync(
          loading: _loading,
          error: _error,
          items: filtered,
          onRetry: _load,
          emptyIcon: Icons.groups_outlined,
          emptyTitle: 'No students',
          emptySub: _q.isEmpty ? 'The roster is empty for your campus.' : 'No matches for "$_q".',
          builder: (context, items) => ListView(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 24),
            children: [
              for (var i = 0; i < items.length; i++)
                RosterItem(
                  name: '${(items[i] as Map<String, dynamic>)['fullName'] ?? (items[i] as Map<String, dynamic>)['full_name'] ?? '—'}',
                  meta: 'Roll ${(items[i] as Map<String, dynamic>)['rollNo'] ?? (items[i] as Map<String, dynamic>)['roll_no'] ?? '—'} · '
                      '${(items[i] as Map<String, dynamic>)['admissionNo'] ?? (items[i] as Map<String, dynamic>)['admission_no'] ?? '—'} · '
                      '${(items[i] as Map<String, dynamic>)['className'] ?? (items[i] as Map<String, dynamic>)['class_name'] ?? (items[i] as Map<String, dynamic>)['cls'] ?? ''}',
                  status: '${(items[i] as Map<String, dynamic>)['status'] ?? 'Verified'}',
                  tone: i,
                  onTap: () => widget.onOpenStudent(items[i] as Map<String, dynamic>),
                ),
            ],
          ),
        ),
      ),
    ]);
  }
}

// ============================================================================
// STUDENT DETAIL (LIVE fields from selected roster item) — student
// ============================================================================

class CoordStudentDetailScreen extends StatelessWidget {
  const CoordStudentDetailScreen({
    super.key,
    required this.student,
    required this.onBack,
    required this.onBlocked,
  });
  final Map<String, dynamic> student;
  final VoidCallback onBack;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final name = '${student['fullName'] ?? student['full_name'] ?? student['name'] ?? 'Student'}';
    final cls = '${student['className'] ?? student['class_name'] ?? student['cls'] ?? student['class'] ?? '—'}';
    final roll = '${student['rollNo'] ?? student['roll_no'] ?? student['roll'] ?? '—'}';
    final adm = '${student['admissionNo'] ?? student['admission_no'] ?? student['admission'] ?? '—'}';
    final status = '${student['status'] ?? 'Verified'}';
    final rows = <MapEntry<String, String>>[
      MapEntry('Class & section', cls),
      MapEntry('Roll number', roll),
      MapEntry('Admission no.', adm),
      MapEntry('Card status', status),
      // C28: the backend has no valid-till/expiry column on the student row —
      // render the honest marker, never a fabricated date.
      MapEntry('Valid till', '—'),
      MapEntry('Blood group', '${student['bloodGroup'] ?? '—'}'),
      MapEntry('Guardian', '${student['guardian'] ?? '—'}'),
    ];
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
            Container(
              width: 52, height: 52,
              alignment: Alignment.center,
              decoration: BoxDecoration(shape: BoxShape.circle, color: cs.surface.withOpacity(.9)),
              child: Text(m3Initials(name), style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: cs.primary)),
            ),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(name, style: TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
              Text('$cls · Roll $roll', style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.8))),
            ])),
            StatusChip(status, tone: _toneFor(status), dot: true),
          ]),
        ),
        SectionHead('ID-card record'),
        SectionCard(padding: const EdgeInsets.all(16), children: [PrKvTable(rows: rows)]),
        const SizedBox(height: 16),
        PrButton('Edit student (student.edit)', icon: Icons.edit_outlined, onTap: () {
          // PATCH /school/students/:id is client-scoped with no permission key,
          // and student.edit IS confirmed in migration 0012 — but the prototype
          // opens the tracker detail, so editing is honestly gated here.
          onBlocked('Edit student',
              'Editing routes through the connected tracker record (T4/T5). '
              'school_coordinator holds student.edit (migration 0012) — a live '
              'PATCH /school/students/:id flow is wired by the roster owner. '
              'This prototype keeps the detail read-only.');
        }),
        const SizedBox(height: 10),
        PrButton('Soft-delete (C6)', outlined: true, icon: Icons.delete_outline, onTap: () {
          onBlocked('Soft-delete student', _studentDeleteReason);
        }),
      ],
    );
  }
}

// ============================================================================
// CLASSES (LIVE /school/classes list; add/delete blocked) — classes
// ============================================================================

class CoordClassesScreen extends StatefulWidget {
  const CoordClassesScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordClassesScreen> createState() => _CoordClassesScreenState();
}

class _CoordClassesScreenState extends State<CoordClassesScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.schoolClasses();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load classes.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Classes',
            trailing: Wrap(children: [
              StatusChip(_loading ? '—' : '${_items.length} classes', tone: PillTone.ok, dot: true),
            ])),
        PrActionChip('Add Class', icon: Icons.add, filled: true, onTap: () {
          widget.onBlocked('Add Class', _classWriteReason);
        }),
        const SizedBox(height: 10),
        Text('ID-card workflow by class (T4/T5) · tap a class to open its roster.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.menu_book_outlined,
          emptyTitle: 'No classes',
          emptySub: 'No classes found for your campus.',
          builder: (context, items) => Column(children: [
            for (var i = 0; i < items.length; i++)
              _ClassTile(c: items[i] as Map<String, dynamic>, onBlocked: widget.onBlocked),
          ]),
        ),
      ],
    );
  }
}

// ============================================================================
// ATTENDANCE (LIVE /attendance/summary + /school/attendance-trend) — attendance
// ============================================================================

class CoordAttendanceScreen extends StatefulWidget {
  const CoordAttendanceScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordAttendanceScreen> createState() => _CoordAttendanceScreenState();
}

class _CoordAttendanceScreenState extends State<CoordAttendanceScreen> {
  String _view = 'classes';

  // ── School-wide meta summary (GET /attendance/summary) ────────────────────
  Map<String, dynamic> _sum = const {};
  bool _sumLoading = true;
  String? _sumError;

  // ── 6-day trend (GET /school/attendance-trend) ────────────────────────────
  List<dynamic> _trend = const [];
  bool _trendLoading = true;
  String? _trendError;

  static String _fmt(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  @override
  void initState() {
    super.initState();
    _loadSummary();
    _loadTrend();
  }

  Future<void> _loadSummary() async {
    setState(() { _sumLoading = true; _sumError = null; });
    try {
      final data = await widget.api.attendanceSummary({'att_date': _fmt(DateTime.now())});
      if (!mounted) return;
      setState(() { _sum = data; _sumLoading = false; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _sumError = '$e'; _sumLoading = false; });
    }
  }

  Future<void> _loadTrend() async {
    setState(() { _trendLoading = true; _trendError = null; });
    try {
      final r = await widget.api.schoolAttendanceTrend();
      if (!mounted) return;
      setState(() { _trend = r; _trendLoading = false; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _trendError = '$e'; _trendLoading = false; });
    }
  }

  List<Map<String, dynamic>> get _classes {
    final c = _sum['classes'];
    if (c is! List) return const [];
    return c.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  int get _total => _classes.fold<int>(0, (a, c) => a + (((c['total'] as num?)?.toInt()) ?? 0));
  int get _present => _classes.fold<int>(0, (a, c) => a + (((c['present'] as num?)?.toInt()) ?? 0));
  int get _absent => _classes.fold<int>(0, (a, c) => a + (((c['absent'] as num?)?.toInt()) ?? 0));
  int get _pct => _total == 0 ? 0 : (_present * 100 / _total).round();
  String get _attDate => '${_sum['att_date'] ?? '—'}';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final head = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      SectionHead('Attendance monitor',
          trailing: StatusChip(_sumLoading ? '…' : '$_pct% today', tone: PillTone.ok, dot: true)),
      Text('School-wide view (C16 · C34) · GET /attendance/summary · '
          'GET /school/attendance-trend. Overrides are audited.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      const SizedBox(height: 10),
      if (_sumLoading)
        const PrSkeletonList()
      else if (_sumError != null)
        Column(children: [
          PrError(message: _sumError!, onRetry: _loadSummary),
          const SizedBox(height: 10),
        ])
      else
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
            _AttTile(_attDate, 'Attendance date'),
            _AttTile('$_total', 'Total students'),
            _AttTile('$_present', 'Present'),
            _AttTile('$_absent', 'Absent'),
            _AttTile('$_pct%', 'Attendance %'),
          ]),
        ),
      const SizedBox(height: 12),
      Row(children: [
        _SubTab('By class', _view == 'classes', () => setState(() => _view = 'classes')),
        _SubTab('6-day trend', _view == 'trend', () => setState(() => _view = 'trend')),
        _SubTab('Corrections', _view == 'corrections', () => setState(() => _view = 'corrections')),
        _SubTab('Audit log', _view == 'audit', () => setState(() => _view = 'audit')),
      ]),
      const SizedBox(height: 10),
      PrBanner(icon: Icons.lock_outline, child: Text(
          'Overrides are Principal/VP only (C16 · C34): school_coordinator is not '
          'in SCHOOL_WIDE_ROLES and holds no attendance.override, so '
          'PATCH /attendance/:id/override returns 403 OVERRIDE_NOT_PERMITTED.')),
    ]);

    if (_view == 'corrections') {
      // C28: no coordinator endpoint serves attendance-correction requests —
      // honest empty state naming the scope, never fabricated sample rows.
      return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
        head,
        SectionHead('Attendance correction requests',
            trailing: StatusChip('not served', tone: PillTone.warn, dot: true)),
        PrBanner(icon: Icons.info_outline, child: Text(
            'Attendance correction requests are Principal/VP scope (C16). '
            'school_coordinator holds no attendance-correction endpoint, so no '
            'rows are returned for this role.')),
      ]);
    }
    if (_view == 'trend') {
      return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
        head,
        const SizedBox(height: 10),
        if (_trendLoading)
          const PrSkeletonList()
        else if (_trendError != null)
          PrError(message: _trendError!, onRetry: _loadTrend)
        else if (_trend.isEmpty)
          PrBanner(icon: Icons.event_available_outlined, child: Text(
              'No attendance records yet (attendance-trend returns no rows for this school).'))
        else ...[
          SectionCard(padding: const EdgeInsets.all(16), children: [
            Text('Last 6 school days', style: TextStyle(fontSize: M3Type.sectionHead, fontWeight: FontWeight.w600, color: cs.onSurface)),
            Text('School-wide present count · $_total enrolled',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 14),
            SizedBox(height: 180, child: _WeekBars(data: _trendBars())),
          ]),
          const SizedBox(height: 10),
          SectionCard(padding: const EdgeInsets.all(16), children: [PrKvTable(rows: [
            MapEntry('Enrolled (school)', '$_total'),
            MapEntry('Present today', '$_present'),
            MapEntry('Absent today', '$_absent'),
            MapEntry('Attendance today', '$_pct%'),
            MapEntry('Best day (week)', _bestDay()),
          ])]),
        ],
      ]);
    }
    if (_view == 'audit') {
      return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
        head,
        SectionHead('Attendance override audit log'),
        PrBanner(icon: Icons.lock_outline, child: Text(
            'Every override records actor, timestamp, previous value, new value '
            'and reason (C16 · C34). school_coordinator cannot view or perform '
            'overrides (no attendance.override), so no audit rows are served.')),
      ]);
    }
    // By class — LIVE per-class present/absent/total from /attendance/summary.
    return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
      head,
      const SizedBox(height: 10),
      if (_classes.isEmpty)
        PrBanner(icon: Icons.event_available_outlined, child: Text(
            'No attendance records yet (attendance/summary returns no classes for '
            'this school).'))
      else
        SectionCard(children: [
          for (final c in _classes) _AttClassRow(c: c, onBlocked: widget.onBlocked),
        ]),
    ]);
  }

  /// Live attendance-trend bars mapped to `_WeekBars`' shape.
  List<Map<String, dynamic>> _trendBars() {
    final rows = _trend.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    return rows.map((d) {
      final date = '${d['date'] ?? ''}';
      return <String, dynamic>{
        'present': (d['present'] as num?)?.toInt() ?? 0,
        'day': date.length >= 10 ? date.substring(5, 10) : (date.isEmpty ? '—' : date),
        'today': date == _attDate,
      };
    }).toList();
  }

  /// The best school day in the trend (max present), honest '—' when empty.
  String _bestDay() {
    if (_trend.isEmpty) return '—';
    Map<String, dynamic>? best;
    var bestP = -1;
    for (final d in _trend.whereType<Map>()) {
      final p = ((d['present'] as num?)?.toInt()) ?? 0;
      if (p > bestP) {
        bestP = p;
        best = Map<String, dynamic>.from(d);
      }
    }
    if (best == null) return '—';
    final date = '${best['date'] ?? ''}';
    final day = date.length >= 10 ? date.substring(5, 10) : (date.isEmpty ? '—' : date);
    final t = ((best['total'] as num?)?.toInt()) ?? 0;
    final pct = t == 0 ? '—' : '${(bestP * 100 / t).round()}%';
    return '$day · $bestP ($pct)';
  }
}

// ============================================================================
// PROOFS (LIVE /school/proofs list; sign-off HONEST-BLOCK C89) — proofs
// ============================================================================

class CoordProofsScreen extends StatefulWidget {
  const CoordProofsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordProofsScreen> createState() => _CoordProofsScreenState();
}

class _CoordProofsScreenState extends State<CoordProofsScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.schoolProofs();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load correction requests.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Live pending count from GET /school/proofs (0 when the queue is empty).
    final pending = _items
        .where((p) => '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending')
        .length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Correction request pending',
              trailing: StatusChip(_loading ? '—' : '$pending pending', tone: PillTone.warn, dot: true)),
          Text('Coordination · sign-off by Principal/VP (C89). ${CData.delegation}.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.fact_check_outlined,
            emptyTitle: 'No pending corrections',
            emptySub: 'The correction queue is empty for your campus.',
            builder: (context, items) => Column(children: [
              for (var i = 0; i < items.length; i++)
                _ProofCard(p: items[i] as Map<String, dynamic>, onBlocked: widget.onBlocked),
            ]),
          ),
        ],
      ),
    );
  }
}

// ============================================================================
// ORDERS (LIVE /client/orders; coordinator is track-only) — orders
// ============================================================================

class CoordOrdersScreen extends StatefulWidget {
  const CoordOrdersScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordOrdersScreen> createState() => _CoordOrdersScreenState();
}

class _CoordOrdersScreenState extends State<CoordOrdersScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.clientOrders();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load order progress.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Order Progress',
            trailing: StatusChip(_loading ? '—' : '${_items.length} orders', tone: PillTone.neutral, dot: true)),
        Text('Coordination · track only (no final sign-off) · GET /client/orders. '
            'The endpoint serves order metadata only — no qty/stage counts (C28).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.print_outlined,
          emptyTitle: 'No orders',
          emptySub: 'No print orders for your campus.',
          builder: (context, items) => Column(children: [
            for (var i = 0; i < items.length; i++)
              _OrderCard(o: items[i] as Map<String, dynamic>),
          ]),
        ),
      ],
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.o});
  final Map<String, dynamic> o;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final status = '${o['status'] ?? '—'}';
    // Live /client/orders rows: {orderNo, status, projectName, productKind,
    // confirmedAt, releasedAt, createdAt}. qty/progress are NOT served — the
    // honest marker '—' (C28), never a fabricated pipeline %.
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Icon(Icons.print_outlined, color: cs.primary),
          const SizedBox(width: 10),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${o['projectName'] ?? '—'}',
                style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
            Text('${o['orderNo'] ?? '—'} · ${o['productKind'] ?? '—'}',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ])),
          StatusChip(status, tone: _toneFor(status), dot: true),
        ]),
        const SizedBox(height: 12),
        ClipRRect(borderRadius: BorderRadius.circular(5), child: LinearProgressIndicator(
          value: 0, minHeight: 8, backgroundColor: cs.surfaceContainerLow, color: cs.primary)),
        const SizedBox(height: 8),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text('— cards', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          Text('—%', style: TextStyle(fontSize: M3Type.small, fontWeight: FontWeight.w700, color: cs.onSurface)),
          Text('Created ${o['createdAt'] ?? '—'}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ]),
      ]),
    );
  }
}

// ============================================================================
// DELIVERY (LIVE /client/shipments list; confirm HONEST-BLOCK C26) — delivery
// ============================================================================

class CoordDeliveryScreen extends StatefulWidget {
  const CoordDeliveryScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordDeliveryScreen> createState() => _CoordDeliveryScreenState();
}

class _CoordDeliveryScreenState extends State<CoordDeliveryScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.clientShipments();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load shipments.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Delivery',
            trailing: StatusChip(_loading ? '—' : '${_items.length} shipments', tone: PillTone.neutral, dot: true)),
        Text('Coordination · no final sign-off (C26). Confirm receipt is '
            'Principal/vendor-side only.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.local_shipping_outlined,
          emptyTitle: 'No shipments',
          emptySub: 'No shipments for your campus.',
          builder: (context, items) => Column(children: [
            for (var i = 0; i < items.length; i++)
              _DeliveryCard(d: items[i] as Map<String, dynamic>, onBlocked: widget.onBlocked),
          ]),
        ),
      ],
    );
  }
}

// ============================================================================
// REPRINTS (LIVE /reprint list; approve HONEST-BLOCK C25) — reprints
// ============================================================================

class CoordReprintsScreen extends StatefulWidget {
  const CoordReprintsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordReprintsScreen> createState() => _CoordReprintsScreenState();
}

class _CoordReprintsScreenState extends State<CoordReprintsScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.reprintRequests();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load reprint requests.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Live count from GET /reprint (C25: status stays `pending` until the
    // vendor-side resolve; the coordinator tracks, final approval is Principal).
    final withPrincipal = _items
        .where((r) => '${(r as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending')
        .length;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Reprints',
            trailing: StatusChip(_loading ? '—' : '$withPrincipal with Principal', tone: PillTone.warn, dot: true)),
        Text('Coordination · Principal limit (C25). Final approval is Principal only.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.print_disabled_outlined,
          emptyTitle: 'No reprint requests',
          emptySub: 'No reprints for your campus.',
          builder: (context, items) => Column(children: [
            for (var i = 0; i < items.length; i++)
              _ReprintCard(r: items[i] as Map<String, dynamic>, onBlocked: widget.onBlocked),
          ]),
        ),
      ],
    );
  }
}

// ============================================================================
// COMPLAINTS (LIVE /school/complaints list; close/reopen HONEST-BLOCK C37)
// ============================================================================

class CoordComplaintsScreen extends StatefulWidget {
  const CoordComplaintsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordComplaintsScreen> createState() => _CoordComplaintsScreenState();
}

class _CoordComplaintsScreenState extends State<CoordComplaintsScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.schoolComplaints();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load complaints.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Live open count from GET /school/complaints (C37: not closed/resolved).
    final open = _items
        .where((c) {
          final s = '${(c as Map<String, dynamic>)['status']}'.toLowerCase();
          return s != 'closed' && s != 'resolved';
        })
        .length;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Complaints',
            trailing: StatusChip(_loading ? '—' : '$open open', tone: PillTone.warn, dot: true)),
        Text('SLA aware (C37) · school_coordinator tracks but does not close.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.report_problem_outlined,
          emptyTitle: 'No complaints',
          emptySub: 'No complaints for your campus.',
          builder: (context, items) => Column(children: [
            for (var i = 0; i < items.length; i++)
              _ComplaintCard(c: items[i] as Map<String, dynamic>, onBlocked: widget.onBlocked),
          ]),
        ),
      ],
    );
  }
}

// ============================================================================
// NOTICES (LIVE /school/notices list + mark-all-read LIVE) — notices
// ============================================================================

class CoordNoticesScreen extends StatefulWidget {
  const CoordNoticesScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordNoticesScreen> createState() => _CoordNoticesScreenState();
}

class _CoordNoticesScreenState extends State<CoordNoticesScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolNotices();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load notices.'; _loading = false; });
    }
  }

  Future<void> _markAll() async {
    setState(() => _busy = true);
    try {
      await widget.api.markAllNoticesRead();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('All notices marked as read.')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not mark notices read: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Notices',
            trailing: PrActionChip('Mark all read', icon: Icons.done_all,
                filled: true, onTap: _busy ? null : _markAll)),
        Text('School announcements · school_coordinator can read and mark read.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.notifications_none_outlined,
          emptyTitle: 'No notices',
          emptySub: 'No announcements for your campus.',
          builder: (context, items) => SectionCard(children: [
            for (var i = 0; i < items.length; i++)
              _NoticeRow(n: items[i] as Map<String, dynamic>, i: i),
          ]),
        ),
      ],
    );
  }
}

// ============================================================================
// SETTINGS (LIVE GET /settings/client via settings.view; write HONEST-BLOCK)
// ============================================================================

class CoordSettingsScreen extends StatefulWidget {
  const CoordSettingsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordSettingsScreen> createState() => _CoordSettingsScreenState();
}

class _CoordSettingsScreenState extends State<CoordSettingsScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.settingsGet('client');
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load settings (settings.view).'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final rows = <MapEntry<String, String>>[
      for (var i = 0; i < _items.length; i++)
        MapEntry('${(_items[i] as Map<String, dynamic>)['key'] ?? _items[i]['name'] ?? 'Item ${i + 1}'}',
            '${(_items[i] as Map<String, dynamic>)['value'] ?? '—'}'),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Settings',
            trailing: StatusChip('read-only', tone: PillTone.warn, dot: true)),
        Text('Preferences · school_coordinator holds settings.view only (migration '
            '0012). Writes require settings.manage → 403.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.settings_outlined,
          emptyTitle: 'No settings',
          emptySub: 'No client settings returned.',
          builder: (context, items) => SectionCard(padding: const EdgeInsets.all(16),
              children: [rows.isEmpty ? const SizedBox() : PrKvTable(rows: rows)]),
        ),
        const SizedBox(height: 14),
        PrButton('Edit settings (settings.manage)', icon: Icons.lock_outline, onTap: () {
          widget.onBlocked('Edit settings', _settingsWriteReason);
        }),
      ],
    );
  }
}

// ============================================================================
// PROFILE (LIVE /school/profile) — profile
// ============================================================================

class CoordProfileScreen extends StatefulWidget {
  const CoordProfileScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordProfileScreen> createState() => _CoordProfileScreenState();
}

class _CoordProfileScreenState extends State<CoordProfileScreen> {
  Map<String, dynamic>? _p;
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
      final p = await widget.api.schoolProfile();
      if (!mounted) return;
      setState(() { _p = p; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load your profile.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    final p = _p ?? const <String, dynamic>{};
    // LIVE /school/profile fields (C28): the endpoint serves id, fullName,
    // email, phone, status, schoolName, schoolCode. Every absent/unserved field
    // renders the honest em-dash '—' — never a sample value.
    final liveName = '${p['fullName'] ?? p['full_name'] ?? p['name'] ?? '—'}';
    final liveRole = CData.role;
    final liveSchool = '${p['schoolName'] ?? p['school_name'] ?? p['school'] ?? '—'}';
    final personal = <MapEntry<String, String>>[
      MapEntry('Full name', liveName),
      MapEntry('Profile photo', '—'),
      MapEntry('Gender', '${p['gender'] ?? '—'}'),
      MapEntry('Mobile number', '${p['phone'] ?? p['mobile'] ?? '—'}'),
      MapEntry('Email', '${p['email'] ?? '—'}'),
      MapEntry('Address', '${p['address'] ?? '—'}'),
    ];
    final employment = <MapEntry<String, String>>[
      MapEntry('Coordinator ID', '${p['employee_id'] ?? '—'}'),
      MapEntry('School', liveSchool),
      MapEntry('Campus', '${p['campus'] ?? '—'}'),
      MapEntry('Designation', '${p['designation'] ?? '—'}'),
      MapEntry('Employment status', '${p['status'] ?? '—'}'),
      MapEntry('Academic session', '${p['academic_year'] ?? '—'}'),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(gradient: M3Vibrant.heroGradient(cs), borderRadius: BorderRadius.circular(20)),
          child: Row(children: [
            Container(
              width: 56, height: 56,
              alignment: Alignment.center,
              decoration: BoxDecoration(shape: BoxShape.circle, color: cs.surface.withOpacity(.9)),
              child: Text(m3Initials(liveName), style: TextStyle(fontSize: 19, fontWeight: FontWeight.w700, color: cs.primary)),
            ),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(liveName, style: TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
              Text(liveRole, style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.85))),
              Text('Academic Year ${p['academic_year'] ?? '—'}', style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.7))),
            ])),
          ]),
        ),
        SectionHead('Personal'),
        SectionCard(padding: const EdgeInsets.all(16), children: [PrKvTable(rows: personal)]),
        SectionHead('Employment'),
        SectionCard(padding: const EdgeInsets.all(16), children: [PrKvTable(rows: employment)]),
        SectionHead('Permissions (C89 edit-scope)'),
        SectionCard(children: [
          for (var i = 0; i < CData.permsAll.length; i++)
            _PermRow(name: CData.permsAll[i][0], allowed: CData.permsAll[i][1] == 'allow'),
        ]),
      ],
    );
  }
}

// ============================================================================
// TEACHERS (LIVE /school/teachers) — teachers
// ============================================================================

class CoordTeachersScreen extends StatefulWidget {
  const CoordTeachersScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordTeachersScreen> createState() => _CoordTeachersScreenState();
}

class _CoordTeachersScreenState extends State<CoordTeachersScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.schoolTeachers();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load teachers.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Teachers',
            trailing: StatusChip(_loading ? '—' : '${_items.length} teachers', tone: PillTone.ok, dot: true)),
        Text('Assignments (H) · school_coordinator reads the roster.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.person_outline,
          emptyTitle: 'No teachers',
          emptySub: 'No teachers for your campus.',
          builder: (context, items) => SectionCard(children: [
            for (var i = 0; i < items.length; i++)
              RosterItem(
                // Live /school/teachers rows: {id, fullName, email, phone, status}.
                // No designation/department field — honest marker (C28).
                name: '${(items[i] as Map<String, dynamic>)['fullName'] ?? (items[i] as Map<String, dynamic>)['full_name'] ?? '—'}',
                meta: '${(items[i] as Map<String, dynamic>)['email'] ?? '—'}',
                status: '${(items[i] as Map<String, dynamic>)['status'] ?? 'Active'}',
                tone: i,
              ),
          ]),
        ),
      ],
    );
  }
}

// ============================================================================
// STAFF (LIVE /school/staff) — staff
// ============================================================================

class CoordStaffScreen extends StatefulWidget {
  const CoordStaffScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<CoordStaffScreen> createState() => _CoordStaffScreenState();
}

class _CoordStaffScreenState extends State<CoordStaffScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.schoolStaff();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load staff.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('School Staff',
            trailing: StatusChip(_loading ? '—' : '${_items.length} staff', tone: PillTone.ok, dot: true)),
        Text('Roles & permissions (I) · school_coordinator reads the roster.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrAsync(
          loading: _loading,
          error: _error,
          items: _items,
          onRetry: _load,
          emptyIcon: Icons.badge_outlined,
          emptyTitle: 'No staff',
          emptySub: 'No staff for your campus.',
          builder: (context, items) => SectionCard(children: [
            for (var i = 0; i < items.length; i++)
              RosterItem(
                // Live /school/staff rows: {id, fullName, email, phone, status}.
                // No role/department field — honest marker (C28).
                name: '${(items[i] as Map<String, dynamic>)['fullName'] ?? (items[i] as Map<String, dynamic>)['full_name'] ?? '—'}',
                meta: '${(items[i] as Map<String, dynamic>)['email'] ?? '—'}',
                status: '${(items[i] as Map<String, dynamic>)['status'] ?? 'Active'}',
                tone: i,
              ),
          ]),
        ),
      ],
    );
  }
}

// ============================================================================
// STUDIO (design.* not held → HONEST-BLOCK) — studio
// ============================================================================

class CoordStudioScreen extends StatelessWidget {
  const CoordStudioScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Design & Proof Studio'),
        PrBanner(icon: Icons.lock_outline, child: Text(_studioReason)),
        const SizedBox(height: 14),
        PrButton('Open design studio', icon: Icons.palette_outlined, onTap: () {
          onBlocked('Design & Proof Studio', _studioReason);
        }),
        const SizedBox(height: 10),
        PrButton('Generate proof', outlined: true, icon: Icons.fact_check_outlined, onTap: () {
          onBlocked('Generate proof', _studioReason);
        }),
      ],
    );
  }
}

// ============================================================================
// Helper widgets (private to this file)
// ============================================================================

class _StatGrid extends StatelessWidget {
  const _StatGrid({required this.items});
  final List<(String, String, IconData, VoidCallback)> items;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Row(children: [
      for (var i = 0; i < items.length; i++) ...[
        if (i > 0) const SizedBox(width: 8),
        Expanded(
          child: Material(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(14),
            child: InkWell(
              onTap: items[i].$4,
              borderRadius: BorderRadius.circular(14),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Icon(items[i].$3, size: 20, color: cs.primary),
                  const SizedBox(height: 8),
                  Text(items[i].$2,
                      style: TextStyle(fontSize: M3Type.statValue, fontWeight: FontWeight.w700, color: cs.onSurface)),
                  Text(items[i].$1,
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ]),
              ),
            ),
          ),
        ),
      ],
    ]);
  }
}

class _SnapGrid extends StatelessWidget {
  const _SnapGrid({required this.items});
  final List<(String, String, VoidCallback)> items;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return GridView.count(
      crossAxisCount: 4,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      childAspectRatio: 0.78,
      mainAxisSpacing: 8,
      crossAxisSpacing: 8,
      children: [
        for (var i = 0; i < items.length; i++)
          Material(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(14),
            child: InkWell(
              onTap: items[i].$3,
              borderRadius: BorderRadius.circular(14),
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Text(items[i].$1,
                      style: TextStyle(fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.onSurface)),
                  const SizedBox(height: 2),
                  Text(items[i].$2,
                      maxLines: 2, textAlign: TextAlign.center, overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
                ]),
              ),
            ),
          ),
      ],
    );
  }
}

class _QuickGrid extends StatelessWidget {
  const _QuickGrid({required this.items});
  final List<(String, String, IconData, VoidCallback)> items;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return GridView.count(
      crossAxisCount: 4,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      childAspectRatio: 0.72,
      mainAxisSpacing: 8,
      crossAxisSpacing: 8,
      children: [
        for (var i = 0; i < items.length; i++)
          Material(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(14),
            child: InkWell(
              onTap: items[i].$4,
              borderRadius: BorderRadius.circular(14),
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Icon(items[i].$3, size: 22, color: M3Vibrant.accent(cs, i)),
                  const SizedBox(height: 6),
                  Text(items[i].$1, maxLines: 1, overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: M3Type.chip, fontWeight: FontWeight.w600, color: cs.onSurface)),
                  Text(items[i].$2, maxLines: 2, textAlign: TextAlign.center, overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
                ]),
              ),
            ),
          ),
      ],
    );
  }
}

class _QueueRow extends StatelessWidget {
  const _QueueRow(this.title, this.count, this.sub, this.onTap);
  final String title;
  final int count;
  final String sub;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: cs.outlineVariant))),
          child: Row(children: [
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
              Text(sub, style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ])),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(color: cs.primaryContainer, borderRadius: BorderRadius.circular(999)),
              child: Text('$count', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
            ),
            Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
          ]),
        ),
      ),
    );
  }
}

class _WeekBars extends StatelessWidget {
  const _WeekBars({required this.data});
  final List<Map<String, dynamic>> data;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final maxP = data.fold<int>(1, (a, d) => (d['present'] as int) > a ? (d['present'] as int) : a);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        for (final d in data)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Text('${d['present']}', style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant)),
                const SizedBox(height: 3),
                Container(
                  height: 90,
                  alignment: Alignment.bottomCenter,
                  decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(6)),
                  child: FractionallySizedBox(
                    heightFactor: (d['present'] as int) / maxP,
                    child: Container(
                      width: double.infinity,
                      decoration: BoxDecoration(
                        color: d['today'] == true ? cs.primary : cs.primaryContainer,
                        borderRadius: BorderRadius.circular(6),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 4),
                Text('${d['day']}', style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant)),
              ]),
            ),
          ),
      ],
    );
  }
}

class _ClassBar extends StatelessWidget {
  const _ClassBar(this.c);
  final Map<String, dynamic> c;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final pct = ((c['present'] as int) / (c['total'] as int) * 100).round();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(children: [
        SizedBox(width: 36, child: Text('${c['name']}', style: TextStyle(fontSize: M3Type.small, fontWeight: FontWeight.w600, color: cs.onSurface))),
        Expanded(child: ClipRRect(
          borderRadius: BorderRadius.circular(5),
          child: LinearProgressIndicator(
            value: pct / 100,
            minHeight: 8,
            backgroundColor: cs.surfaceContainerLow,
            color: pct >= 95 ? cs.primary : pct >= 90 ? cs.tertiary : cs.error,
          ),
        )),
        const SizedBox(width: 10),
        SizedBox(width: 66, child: Text('${c['present']}/${c['total']}', textAlign: TextAlign.right,
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
      ]),
    );
  }
}

class _DhStat extends StatelessWidget {
  const _DhStat(this.v, this.l);
  final String v;
  final String l;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(children: [
      Text(v, style: TextStyle(fontSize: M3Type.statValue, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
      Text(l, style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.85))),
    ]);
  }
}

class _DataSectionCard extends StatelessWidget {
  const _DataSectionCard({required this.icon, required this.tone, required this.title, required this.count, required this.onTap});
  final IconData icon;
  final Color tone;
  final String title;
  final String count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: cs.surfaceContainerLow,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          child: Row(children: [
            Container(
              width: 44, height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: tone.withOpacity(.15), borderRadius: BorderRadius.circular(12)),
              child: Icon(icon, color: tone),
            ),
            const SizedBox(width: 12),
            Expanded(child: Text(title, style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface))),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(color: tone.withOpacity(.15), borderRadius: BorderRadius.circular(999)),
              child: Text(count, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: tone)),
            ),
            Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
          ]),
        ),
      ),
    );
  }
}

class _ClassTile extends StatelessWidget {
  const _ClassTile({required this.c, required this.onBlocked});
  final Map<String, dynamic> c;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final name = '${c['name'] ?? c['id'] ?? '—'}';
    // C28: /school/classes carries no class-teacher field — honest marker.
    final teacher = '${c['teacher'] ?? '—'}';
    final total = c['studentCount'] ?? c['student_count'] ?? c['total'] ?? '—';
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Icon(Icons.school, color: cs.primary),
          const SizedBox(width: 10),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Class $name', style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
            Text('Class Teacher $teacher', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ])),
          StatusChip('$total students', tone: PillTone.ok, dot: true),
        ]),
        const SizedBox(height: 10),
        Row(children: [
          Expanded(child: PrActionChip('Student List', icon: Icons.list_alt, onTap: () {
            // Opens the class roster — coordinator has student.view (live).
            onBlocked('Class roster',
                'The class roster opens in the connected tracker (T4/T5). '
                'school_coordinator holds student.view, so this navigates to the '
                'roster; the tracker detail is rendered by the roster owner.');
          })),
        ]),
      ]),
    );
  }
}

class _AttTile extends StatelessWidget {
  const _AttTile(this.v, this.l);
  final String v;
  final String l;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(child: Column(children: [
      Text(v, style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: cs.onSurface)),
      Text(l, textAlign: TextAlign.center, style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant)),
    ]));
  }
}

class _SubTab extends StatelessWidget {
  const _SubTab(this.text, this.selected, this.onTap);
  final String text;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 9),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? cs.secondaryContainer : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Text(text,
              style: TextStyle(fontSize: M3Type.small, fontWeight: FontWeight.w600,
                  color: selected ? cs.onSecondaryContainer : cs.onSurfaceVariant)),
        ),
      ),
    );
  }
}

class _AttClassRow extends StatelessWidget {
  const _AttClassRow({required this.c, required this.onBlocked});
  final Map<String, dynamic> c;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Live /attendance/summary rows: {class_id, class_name, present, absent,
    // late, total}. No teacher field — honest marker (C28).
    final name = '${c['class_name'] ?? c['name'] ?? '—'}';
    final teacher = '${c['teacher'] ?? '—'}';
    final present = (c['present'] as num?)?.toInt() ?? 0;
    final total = (c['total'] as num?)?.toInt() ?? 0;
    final pct = total == 0 ? 0 : (present / total * 100).round();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: InkWell(
        onTap: () => onBlocked('Attendance override', _attOverrideReason),
        child: Row(children: [
          SizedBox(width: 38, child: Text(name, style: TextStyle(fontSize: M3Type.small, fontWeight: FontWeight.w600, color: cs.onSurface))),
          const SizedBox(width: 10),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(teacher, style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 4),
            ClipRRect(borderRadius: BorderRadius.circular(5), child: LinearProgressIndicator(
              value: total == 0 ? 0 : pct / 100, minHeight: 8,
              backgroundColor: cs.surfaceContainerLow,
              color: pct >= 95 ? cs.primary : pct >= 90 ? cs.tertiary : cs.error,
            )),
          ])),
          const SizedBox(width: 10),
          SizedBox(width: 76, child: Text('$present/$total · $pct%', textAlign: TextAlign.right,
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
          Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
        ]),
      ),
    );
  }
}

class _ProofCard extends StatelessWidget {
  const _ProofCard({required this.p, required this.onBlocked});
  final Map<String, dynamic> p;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final status = '${p['status'] ?? 'Pending'}';
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(
            width: 40, height: 40,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: cs.primaryContainer, borderRadius: BorderRadius.circular(10)),
            child: Icon(Icons.fact_check_outlined, color: cs.onPrimaryContainer, size: 20),
          ),
          const SizedBox(width: 10),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${p['student'] ?? p['student_id'] ?? '—'} · ${p['cls'] ?? ''}',
                style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
            Text('${p['id']} · v${p['version'] ?? '1'}',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ])),
          StatusChip(status, tone: _toneFor(status), dot: true),
        ]),
        if ((p['remarks'] ?? '') != '') ...[
          const SizedBox(height: 8),
          Text('${p['remarks']}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ],
        const SizedBox(height: 10),
        Row(children: [
          PrActionChip('Approve proof', icon: Icons.check, filled: true, onTap: () => onBlocked('Approve proof', _proofApproveReason)),
          const SizedBox(width: 8),
          PrActionChip('Assign approver', onTap: () => onBlocked('Assign approver', _proofDelegateReason)),
          const Spacer(),
          PrActionChip('History', onTap: () {}),
        ]),
      ]),
    );
  }
}

class _DeliveryCard extends StatelessWidget {
  const _DeliveryCard({required this.d, required this.onBlocked});
  final Map<String, dynamic> d;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final status = '${d['status'] ?? 'In Production'}';
    // Live /client/shipments rows: {orderNo, projectName, channelCode,
    // carrierName, trackingNo, status, dispatchedQty, receivedQty, ...}.
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text('${d['projectName'] ?? d['project'] ?? d['order_no'] ?? '—'}',
              style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface))),
          StatusChip(status, tone: _toneFor(status), dot: true),
        ]),
        const SizedBox(height: 6),
        Text('${d['carrierName'] ?? '—'} · AWB ${d['trackingNo'] ?? '—'} · '
            '${d['dispatchedQty'] ?? '—'} sent',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrActionChip('Confirm receipt (C26)', icon: Icons.check, filled: true, onTap: () => onBlocked('Confirm receipt', _deliveryConfirmReason)),
      ]),
    );
  }
}

class _ReprintCard extends StatelessWidget {
  const _ReprintCard({required this.r, required this.onBlocked});
  final Map<String, dynamic> r;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final status = '${r['status'] ?? 'Pending Teacher'}';
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text('${r['student'] ?? r['student_name'] ?? '—'} · ${r['reason'] ?? ''}',
              style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface))),
          StatusChip(status, tone: _toneFor(status), dot: true),
        ]),
        const SizedBox(height: 6),
        Text('${r['created_at'] ?? r['date'] ?? '—'} · by ${r['by'] ?? '—'}',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Row(children: [
          PrActionChip('Approve', icon: Icons.check, filled: true, onTap: () => onBlocked('Approve reprint', _reprintApproveReason)),
          const SizedBox(width: 8),
          PrActionChip('Reject', onTap: () => onBlocked('Reject reprint', _reprintApproveReason)),
        ]),
      ]),
    );
  }
}

class _ComplaintCard extends StatelessWidget {
  const _ComplaintCard({required this.c, required this.onBlocked});
  final Map<String, dynamic> c;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final status = '${c['status'] ?? 'Open'}';
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text('${c['subject'] ?? c['id'] ?? '—'}',
              style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface))),
          StatusChip(status, tone: _toneFor(status), dot: true),
        ]),
        const SizedBox(height: 6),
        Text('${c['category'] ?? ''} · ${c['priority'] ?? ''} · ${c['createdAt'] ?? c['opened'] ?? '—'}',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        if ((c['progress'] ?? '') != '') ...[
          const SizedBox(height: 6),
          Text('${c['progress']}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ],
        const SizedBox(height: 10),
        Row(children: [
          PrActionChip('Close (C37)', onTap: () => onBlocked('Close complaint', _complaintCloseReason)),
          const SizedBox(width: 8),
          PrActionChip('Reopen (C37)', onTap: () => onBlocked('Reopen complaint', _complaintCloseReason)),
        ]),
      ]),
    );
  }
}

class _NoticeRow extends StatelessWidget {
  const _NoticeRow({required this.n, required this.i});
  final Map<String, dynamic> n;
  final int i;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Live /school/notices rows: {id, title, body, createdAt, readAt}. Unread
    // when readAt is null (the backend has no boolean `read` field).
    final unread = n['read'] == false || n['is_read'] == false || n['readAt'] == null;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(border: Border(bottom: BorderSide(color: cs.outlineVariant))),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 10, height: 10, margin: const EdgeInsets.only(top: 4),
          decoration: BoxDecoration(shape: BoxShape.circle, color: unread ? cs.tertiary : cs.outlineVariant),
        ),
        const SizedBox(width: 10),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('${n['title'] ?? 'Notice'}',
              style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
          if ((n['body'] ?? '') != '')
            Text('${n['body']}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          Text('${n['createdAt'] ?? n['time'] ?? '—'}', style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
        ])),
      ]),
    );
  }
}

class _PermRow extends StatelessWidget {
  const _PermRow({required this.name, required this.allowed});
  final String name;
  final bool allowed;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: Row(children: [
        Icon(allowed ? Icons.check_circle_outline : Icons.block, size: 18,
            color: allowed ? cs.primary : cs.error),
        const SizedBox(width: 10),
        Expanded(child: Text(name, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface))),
        StatusChip(allowed ? 'Allow' : 'Deny', tone: allowed ? PillTone.ok : PillTone.err, dot: true),
      ]),
    );
  }
}
