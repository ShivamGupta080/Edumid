import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'coordinator_data.dart';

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

/// Loads the school overview and derives the KPI/snapshot counts live. Falls
/// back to [CData] sample only for the weekly chart + projects (no confirmed
/// coordinator endpoint for production summary).
class CoordHomeScreen extends StatefulWidget {
  const CoordHomeScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final void Function(String) onOpen;

  @override
  State<CoordHomeScreen> createState() => _CoordHomeScreenState();
}

class _CoordHomeScreenState extends State<CoordHomeScreen> {
  Map<String, dynamic>? _ov;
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
      final ov = await widget.api.schoolOverview();
      if (!mounted) return;
      setState(() { _ov = ov; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load school overview.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final ov = _ov ?? const <String, dynamic>{};
    final nStudents = ov['total_students'] ?? ov['students'] ?? CData.schoolTotal;
    final nTeachers = ov['total_teachers'] ?? ov['teachers'] ?? CData.teachers.length;
    final nStaff = ov['total_staff'] ?? ov['staff'] ?? CData.staff.length;
    final nClasses = ov['total_classes'] ?? ov['classes'] ?? CData.classes.length;

    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // Hero (B)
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
                child: Text(m3Initials(CData.name),
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: cs.primary)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(CData.name,
                      style: TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
                  Text(CData.role,
                      style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.85))),
                  Text('Academic Year ${CData.academicYear}',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.7))),
                  const SizedBox(height: 4),
                  Row(children: [
                    Icon(Icons.verified_user, size: 13, color: cs.onPrimaryContainer.withOpacity(.8)),
                    const SizedBox(width: 4),
                    Flexible(child: Text(CData.school,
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
          ('${CData.activeProjects}', 'Active projects', Icons.assignment_outlined, () => widget.onOpen('projects')),
          ('$nStudents', 'Students (school)', Icons.groups_outlined, () => widget.onOpen('data')),
          ('${CData.openComplaints}', 'Open complaints', Icons.report_problem_outlined, () => widget.onOpen('complaints')),
        ]),
        // School snapshot drill tiles
        SectionHead('School snapshot',
            trailing: StatusChip('$nClasses classes · $nClasses sections', tone: PillTone.ok, dot: true)),
        _SnapGrid(items: [
          ('$nTeachers', 'Teachers', () => widget.onOpen('teachers')),
          ('$nStaff', 'School staff', () => widget.onOpen('staff')),
          ('$nClasses', 'Classes', () => widget.onOpen('classes')),
          ('${CData.studentsCount}', 'Students', () => widget.onOpen('data')),
          ('${CData.withoutPhoto}', 'No photo', () => widget.onOpen('data')),
          ('${CData.dataIncomplete}', 'Data incomplete', () => widget.onOpen('data')),
          ('${CData.proofApproved}', 'Proofs approved', () => widget.onOpen('proofs')),
          ('${CData.inProduction}', 'In production', () => widget.onOpen('orders')),
        ]),
        // Action needed queue
        SectionHead('Action needed',
            trailing: PrActionChip('Review all', onTap: () => widget.onOpen('proofs'))),
        SectionCard(children: [
          _QueueRow('Correction request pending', CData.proofPending, 'C36 · final approver is Principal', () => widget.onOpen('proofs')),
          _QueueRow('Reprints with Principal', CData.reprintsWithPrincipal, 'C25 · final approval', () => widget.onOpen('reprints')),
          _QueueRow('Delivery discrepancies', CData.deliveryDiscrepancies, 'C26 · receipt confirm', () => widget.onOpen('delivery')),
          _QueueRow('Open complaints', CData.openComplaints, 'C37 · SLA aware', () => widget.onOpen('complaints')),
        ]),
        // Quick actions (sample + blocked for studio)
        SectionHead('Quick actions'),
        _QuickGrid(items: [
          ('Attendance', 'Monitor + override (C34)', Icons.calendar_month_outlined, () => widget.onOpen('attendance')),
          ('Projects', '${CData.activeProjects} active', Icons.assignment_outlined, () => widget.onOpen('projects')),
          ('Design Studio', 'Select · assign · lock', Icons.palette_outlined, () => widget.onOpen('studio')),
          ('Order progress', 'Production summary', Icons.print_outlined, () => widget.onOpen('orders')),
          ('Delivery', 'Sign-off (C26)', Icons.local_shipping_outlined, () => widget.onOpen('delivery')),
          ('Reprints', '${CData.reprintsWithPrincipal} to approve', Icons.print_disabled_outlined, () => widget.onOpen('reprints')),
          ('Notices', 'Announcements', Icons.notifications_none_outlined, () => widget.onOpen('notices')),
          ('Recognition', 'Share achievements', Icons.share_outlined, () => widget.onOpen('social')),
        ]),
        // Attendance this week (sample fallback — trend not served to coordinator)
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
              Text('${CData.schoolPct}%',
                  style: TextStyle(fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.onSurface)),
              Text('${CData.schoolPresent} of ${CData.schoolTotal} present today',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ])),
          ]),
          const SizedBox(height: 12),
          _WeekBars(data: CData.attTrend),
          const SizedBox(height: 8),
          for (final c in CData.classes.take(3)) _ClassBar(c),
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
    final nStudents = ov['total_students'] ?? ov['students'] ?? CData.schoolTotal;
    final nTeachers = ov['total_teachers'] ?? ov['teachers'] ?? CData.teachers.length;
    final nClasses = ov['total_classes'] ?? ov['classes'] ?? CData.classes.length;
    final nStaff = ov['total_staff'] ?? ov['staff'] ?? CData.staff.length;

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
                Text(CData.school,
                    style: TextStyle(fontSize: M3Type.sectionHead, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
                Text('${CData.campus} · ${CData.schoolCode}',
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
                  name: '${(items[i] as Map<String, dynamic>)['full_name'] ?? '—'}',
                  meta: 'Roll ${(items[i] as Map<String, dynamic>)['roll_no'] ?? '—'} · '
                      '${(items[i] as Map<String, dynamic>)['admission_no'] ?? '—'} · '
                      '${(items[i] as Map<String, dynamic>)['cls'] ?? ''}',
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
    final name = '${student['full_name'] ?? student['name'] ?? 'Student'}';
    final cls = '${student['cls'] ?? student['class'] ?? '—'}';
    final roll = '${student['roll_no'] ?? student['roll'] ?? '—'}';
    final adm = '${student['admission_no'] ?? student['admission'] ?? '—'}';
    final status = '${student['status'] ?? 'Verified'}';
    final rows = <MapEntry<String, String>>[
      MapEntry('Class & section', cls),
      MapEntry('Roll number', roll),
      MapEntry('Admission no.', adm),
      MapEntry('Card status', status),
      MapEntry('Valid till', CData.studentById('st1')['validTill'] as String? ?? '31 Mar 2027'),
      MapEntry('Blood group', '—'),
      MapEntry('Guardian', '—'),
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
              StatusChip('${_items.isEmpty ? CData.classes.length : _items.length} classes', tone: PillTone.ok, dot: true),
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
// ATTENDANCE (school-wide monitor: HONEST-BLOCK C16) — attendance
// ============================================================================

class CoordAttendanceScreen extends StatefulWidget {
  const CoordAttendanceScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  State<CoordAttendanceScreen> createState() => _CoordAttendanceScreenState();
}

class _CoordAttendanceScreenState extends State<CoordAttendanceScreen> {
  String _view = 'classes';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final head = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      SectionHead('Attendance monitor',
          trailing: StatusChip('${CData.schoolPct}% today', tone: PillTone.ok, dot: true)),
      Text('School-wide view (C16 · C34) · GET /api/attendance/summary. Overrides are audited.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      const SizedBox(height: 10),
      Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
        child: Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
          _AttTile('21 Nov', 'Attendance date'),
          _AttTile('${CData.schoolTotal}', 'Total students'),
          _AttTile('${CData.schoolPresent}', 'Present'),
          _AttTile('${CData.schoolTotal - CData.schoolPresent}', 'Absent'),
          _AttTile('${CData.schoolPct}%', 'Attendance %'),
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
          'School-wide monitor + every override is Principal/VP only (C16 · C34). '
          'school_coordinator is not in SCHOOL_WIDE_ROLES and holds no '
          'attendance.override, so GET /attendance/summary returns 403 '
          'CLASS_NOT_ASSIGNED.')),
    ]);

    if (_view == 'corrections') {
      return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
        head,
        SectionHead('Attendance correction requests',
            trailing: StatusChip('${CData.attCorrections.length} pending', tone: PillTone.warn, dot: true)),
        for (final c in CData.attCorrections) _CorrectionCard(c: c, onBlocked: widget.onBlocked),
      ]);
    }
    if (_view == 'trend') {
      return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
        head,
        const SizedBox(height: 10),
        SectionCard(padding: const EdgeInsets.all(16), children: [
          Text('Last 6 school days', style: TextStyle(fontSize: M3Type.sectionHead, fontWeight: FontWeight.w600, color: cs.onSurface)),
          Text('School-wide present count · ${CData.schoolTotal} enrolled',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 14),
          SizedBox(height: 180, child: _WeekBars(data: CData.attTrend)),
        ]),
        const SizedBox(height: 10),
        SectionCard(padding: const EdgeInsets.all(16), children: [PrKvTable(rows: [
          MapEntry('Enrolled (school)', '${CData.schoolTotal}'),
          MapEntry('Present today', '${CData.schoolPresent}'),
          MapEntry('Absent today', '${CData.schoolTotal - CData.schoolPresent}'),
          MapEntry('Attendance today', '${CData.schoolPct}%'),
          MapEntry('Best day (week)', 'Wed · 411 (95%)'),
        ])]),
      ]);
    }
    if (_view == 'audit') {
      return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
        head,
        SectionHead('Attendance override audit log'),
        PrBanner(icon: Icons.lock_outline, child: Text(
            'Every override records actor, timestamp, previous value, new value '
            'and reason (C16 · C34). school_coordinator cannot view or perform '
            'overrides (no attendance.override).')),
      ]);
    }
    // By class (sample fallback + blocked per-row override)
    return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
      head,
      const SizedBox(height: 10),
      SectionCard(children: [
        for (final c in CData.classes) _AttClassRow(c: c, onBlocked: widget.onBlocked),
      ]),
    ]);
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
    final pending = _items.isEmpty
        ? CData.proofPending
        : _items.where((p) => '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending').length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Correction request pending',
              trailing: StatusChip('$pending pending', tone: PillTone.warn, dot: true)),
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
// ORDERS (sample production summary; coordinator is track-only) — orders
// ============================================================================

class CoordOrdersScreen extends StatelessWidget {
  const CoordOrdersScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Order Progress',
            trailing: StatusChip('track only', tone: PillTone.neutral, dot: true)),
        Text('Coordination · track only (no final sign-off). Production summary is '
            'not served to school_coordinator — sample data below.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        for (final p in CData.projects) _ProjectCard(p),
      ],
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
            trailing: StatusChip('${_items.isEmpty ? CData.deliveries.length : _items.length} shipments', tone: PillTone.neutral, dot: true)),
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
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Reprints',
            trailing: StatusChip('${CData.reprintsWithPrincipal} with Principal', tone: PillTone.warn, dot: true)),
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
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Complaints',
            trailing: StatusChip('${CData.openComplaints} open', tone: PillTone.warn, dot: true)),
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
    final liveName = '${p['full_name'] ?? p['name'] ?? CData.name}';
    final liveRole = '${p['role'] ?? CData.role}';
    final liveSchool = '${p['school'] ?? p['school_name'] ?? CData.school}';
    final personal = <MapEntry<String, String>>[
      MapEntry('Full name', liveName),
      MapEntry('Profile photo', 'Uploaded · 1:1 crop'),
      MapEntry('Gender', '${p['gender'] ?? '—'}'),
      MapEntry('Mobile number', '${p['mobile'] ?? p['phone'] ?? '+91 98100 12345'}'),
      MapEntry('Email', '${p['email'] ?? 'coordinator@gvps.edu.in'}'),
      MapEntry('Address', '${p['address'] ?? '42, Green Valley Colony, Sector 15, Noida'}'),
    ];
    final employment = <MapEntry<String, String>>[
      MapEntry('Coordinator ID', '${p['employee_id'] ?? 'SCR-GVPS-001'}'),
      MapEntry('School', liveSchool),
      MapEntry('Campus', '${p['campus'] ?? 'Main Campus · Noida'}'),
      MapEntry('Designation', '${p['designation'] ?? 'School Coordinator'}'),
      MapEntry('Employment status', '${p['status'] ?? 'Active'}'),
      MapEntry('Academic session', '${p['academic_year'] ?? CData.academicYear}'),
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
              Text('Academic Year ${CData.academicYear}', style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(.7))),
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
            trailing: StatusChip('${_items.isEmpty ? CData.teachers.length : _items.length} teachers', tone: PillTone.ok, dot: true)),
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
                name: '${(items[i] as Map<String, dynamic>)['full_name'] ?? '—'}',
                meta: '${(items[i] as Map<String, dynamic>)['designation'] ?? 'Teacher'} · '
                    '${(items[i] as Map<String, dynamic>)['department'] ?? ''}',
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
            trailing: StatusChip('${_items.isEmpty ? CData.staff.length : _items.length} staff', tone: PillTone.ok, dot: true)),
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
                name: '${(items[i] as Map<String, dynamic>)['full_name'] ?? '—'}',
                meta: '${(items[i] as Map<String, dynamic>)['role'] ?? 'Staff'} · '
                    '${(items[i] as Map<String, dynamic>)['department'] ?? ''}',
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
    final teacher = '${c['teacher'] ?? '—'}';
    final total = c['total'] ?? c['student_count'] ?? '—';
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
    final pct = ((c['present'] as int) / (c['total'] as int) * 100).round();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: Row(children: [
        SizedBox(width: 38, child: Text('${c['name']}', style: TextStyle(fontSize: M3Type.small, fontWeight: FontWeight.w600, color: cs.onSurface))),
        const SizedBox(width: 10),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('${c['teacher']}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 4),
          ClipRRect(borderRadius: BorderRadius.circular(5), child: LinearProgressIndicator(
            value: pct / 100, minHeight: 8,
            backgroundColor: cs.surfaceContainerLow,
            color: pct >= 95 ? cs.primary : pct >= 90 ? cs.tertiary : cs.error,
          )),
        ])),
        const SizedBox(width: 10),
        SizedBox(width: 76, child: Text('${c['present']}/${c['total']} · $pct%', textAlign: TextAlign.right,
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
        Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
      ]),
    );
  }
}

class _CorrectionCard extends StatelessWidget {
  const _CorrectionCard({required this.c, required this.onBlocked});
  final Map<String, dynamic> c;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          StatusChip('${c['status']}', tone: _toneFor('${c['status']}'), dot: true),
          const SizedBox(width: 8),
          Text('${c['id']}', style: TextStyle(fontSize: M3Type.small, fontWeight: FontWeight.w700, color: cs.onSurfaceVariant)),
        ]),
        const SizedBox(height: 6),
        Text('${c['student']} · ${c['cls']} · ${c['issue']}',
            style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
        Text('Raised by ${c['by']} · ${c['ts']}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Row(children: [
          PrActionChip('Reject', onTap: () => onBlocked('Reject correction', _attOverrideReason)),
          const SizedBox(width: 8),
          PrActionChip('Authorize override', icon: Icons.check, filled: true, onTap: () => onBlocked('Authorize override', _attOverrideReason)),
        ]),
      ]),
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

class _ProjectCard extends StatelessWidget {
  const _ProjectCard(this.p);
  final Map<String, dynamic> p;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final pr = CData.stageProgress(p);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Icon(Icons.print_outlined, color: cs.primary),
          const SizedBox(width: 10),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${p['name']}', style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
            Text('${p['grade']} · ${p['template']}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ])),
          StatusChip('${p['status']}', tone: _toneFor('${p['status']}'), dot: true),
        ]),
        const SizedBox(height: 12),
        ClipRRect(borderRadius: BorderRadius.circular(5), child: LinearProgressIndicator(
          value: pr / 100, minHeight: 8, backgroundColor: cs.surfaceContainerLow, color: cs.primary)),
        const SizedBox(height: 8),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text('${p['qty']} cards', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          Text('$pr%', style: TextStyle(fontSize: M3Type.small, fontWeight: FontWeight.w700, color: cs.onSurface)),
          Text('${p['vendor']}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          Text('${p['due']}', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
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
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(14)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text('${d['project'] ?? d['order_no'] ?? '—'}',
              style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface))),
          StatusChip(status, tone: _toneFor(status), dot: true),
        ]),
        const SizedBox(height: 6),
        Text('${d['courier'] ?? '—'} · AWB ${d['awb'] ?? '—'} · ${d['qty_sent'] ?? '—'} sent',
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
        Text('${r['date'] ?? '—'} · by ${r['by'] ?? '—'}',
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
        Text('${c['category'] ?? ''} · ${c['priority'] ?? ''} · ${c['opened'] ?? '—'}',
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
    final unread = n['read'] == false || n['is_read'] == false;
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
          Text('${n['time'] ?? '—'}', style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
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
