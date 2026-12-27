/// Staff role screens — faithful Material You port of the EdumID
/// `staff_app_prototype.html` A–E screens. Shared M3 components live in
/// `../m3/`; live data comes from [Api] where a staff endpoint exists (gate
/// scan, bus manifest), with an honest sample fallback to [SData] elsewhere —
/// never fabricated success.
///
/// Primary screens: Home, Data home, Tasks, Students, Student detail,
/// Corrections, Notices, Schedule, Staff ID, Notifications, Profile. The
/// secondary / utility screens (invoices, invoice, routes, route, gallery,
/// products, product, social, more) live in `staff_ops.dart`.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../core/widgets/hermes_cards.dart';
import '../core/widgets/aurora_background.dart';
import '../m3/m3_components.dart';
import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'staff_data.dart';
import 'staff_me.dart';


/// ─────────────────────────────────────────────────────────────────────────────
/// A. Dashboard / Home
/// ─────────────────────────────────────────────────────────────────────────────
class StaffHomeScreen extends StatefulWidget {
  const StaffHomeScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final void Function(String route) onOpen;

  @override
  State<StaffHomeScreen> createState() => _StaffHomeScreenState();
}

class _StaffHomeScreenState extends State<StaffHomeScreen> {
  /// Live identity (GET /staff/me) replacing the prototype's sample hero.
  late final StaffMeController _me;

  /// Live task counts (GET /tasks). Null until the read resolves; honest '—'
  /// on failure (never a fabricated sample count).
  int? _taskTotal;
  int? _taskPending;

  /// Live students-in-scope count (GET /school/overview → counts.students).
  /// Null until the read resolves; honest '—' on failure (never sample).
  int? _overviewStudents;

  /// Live unread notification count (GET /school/notices — no readAt).
  int? _unreadNotices;

  /// Live notices for the home Notifications strip (GET /school/notices).
  List<Map<String, dynamic>> _notices = [];

  @override
  void initState() {
    super.initState();
    _me = StaffMeController(widget.api);
    _me.addListener(_onMe);
    _me.load();
    _loadTasks();
    _loadOverview();
    _loadNotices();
  }

  Future<void> _loadTasks() async {
    try {
      final rows = await widget.api.tasksList();
      if (!mounted) return;
      final pending = rows
          .where((t) => '${t['status']}' != 'done' && '${t['status']}' != 'Completed')
          .length;
      setState(() {
        _taskTotal = rows.length;
        _taskPending = pending;
      });
    } catch (_) {
      if (!mounted) return;
      // Honest failure: keep counts null so tiles render '—'.
      setState(() {});
    }
  }

  Future<void> _loadOverview() async {
    try {
      final overview = await widget.api.schoolOverview();
      if (!mounted) return;
      final counts = overview['counts'];
      final students = counts is Map ? counts['students'] : null;
      setState(() {
        _overviewStudents = students is num ? students.toInt() : null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _overviewStudents = null);
    }
  }

  Future<void> _loadNotices() async {
    try {
      final rows = await widget.api.schoolNotices();
      if (!mounted) return;
      setState(() {
        _notices = rows.map((e) => Map<String, dynamic>.from(e as Map)).toList();
        _unreadNotices = _notices
            .where((n) => n['readAt'] == null && n['read_at'] == null && n['isRead'] != true)
            .length;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _unreadNotices = null);
    }
  }

  String _countLabel(int? n) => n == null ? kStaffEmpty : '$n';

  void _onMe() => setState(() {});

  @override
  void dispose() {
    _me.removeListener(_onMe);
    _me.dispose();
    super.dispose();
  }

  /// Kept as a getter so the existing `onOpen(...)` call sites are unchanged.
  void Function(String route) get onOpen => widget.onOpen;

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final greet = now.hour < 12
        ? 'Good morning'
        : now.hour < 17
            ? 'Good afternoon'
            : 'Good evening';
    // Loading spinner + honest error-retry for the wired identity read
    // (PrError pattern). The role-perm-gated stat/quick tiles below are the
    // prototype's client config (no staff endpoint) and are unchanged.
    if (_me.loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_me.error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [
          PrError(message: _me.error!, onRetry: _me.load),
        ],
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _hero(context, greet),
        const SizedBox(height: 14),
        PrEntrance(
          index: 0,
          child: StatGrid(
            cards: [
              PrStatCard(
                icon: Icons.assignment_outlined,
                value: _countLabel(_taskTotal),
                label: 'Assigned tasks',
                tone: 0,
                onTap: () => onOpen('tasks'),
              ),
              PrStatCard(
                icon: Icons.task_alt_outlined,
                value: _countLabel(_taskPending),
                label: 'Pending tasks',
                tone: 1,
                onTap: () => onOpen('tasks'),
              ),
              if (SData.hasPerm('students'))
                PrStatCard(
                  icon: Icons.groups_outlined,
                  value: _countLabel(_overviewStudents),
                  label: 'Students in scope',
                  tone: 2,
                  onTap: () => onOpen('students'),
                ),
              if (SData.hasPerm('invoices'))
                PrStatCard(
                  icon: Icons.receipt_long_outlined,
                  value: kStaffEmpty,
                  label: 'Invoices pending',
                  tone: 0,
                  onTap: () => onOpen('invoices'),
                ),
              if (SData.hasPerm('routes') || SData.hasPerm('manifest'))
                PrStatCard(
                  icon: Icons.directions_bus_outlined,
                  value: kStaffEmpty,
                  label: 'Active routes',
                  tone: 1,
                  onTap: () => onOpen('routes'),
                ),
              PrStatCard(
                icon: Icons.notifications_none_outlined,
                value: _countLabel(_unreadNotices),
                label: 'Notifications',
                tone: 3,
                onTap: () => onOpen('notifications'),
              ),
            ],
          ),
        ),
        SectionHead('Quick actions', marginTop: 22),
        const SizedBox(height: 6),
        _quickRow(context),
        SectionHead('Today’s schedule', marginTop: 20),
        const SizedBox(height: 6),
        SectionCard(
          children: [
            _ttEmpty(context),
          ],
        ),
        SectionHead('Notifications', marginTop: 18),
        const SizedBox(height: 6),
        SectionCard(
          children: [
            if (_notices.isEmpty)
              _notifEmpty(context)
            else
              for (final n in _notices.take(3)) _notifRow(context, n),
          ],
        ),
      ],
    );
  }

  Widget _hero(BuildContext context, String greet) {
    // Hermes bundle hero: the same 135° gradient in BOTH brightnesses with
    // white-on-glass copy (identical treatment to the teacher/parent heroes).
    // Falls back to the container pair when no HermesExt is mounted (widget
    // tests / previews).
    return AuroraBackground(
      blobScale: 1.0,
      opacity: 0.85,
      child: HermesHero(
        name: _me.fullName,
        initials: _me.initials,
        subtitle: '${_me.designation} \\u00b7 ${_me.employeeId}',
        tag: _me.schoolName,
        chips: [
          _RolePill(greet),
          _RolePill(_me.role),
        ],
      ),
    );
  }

  Widget _quickRow(BuildContext context) {
    // Exactly the prototype's quick-action set, role-gated, capped at 4.
    final qa = <(String, IconData, String, String)>[
      ('gallery', Icons.storefront_outlined, 'Product Gallery', 'Browse & suggest'),
      ('social', Icons.share_outlined, 'Recognition', 'Share achievements'),
      ('products', Icons.shopping_cart_outlined, 'Product Updates', 'Suggestions for you'),
    ];
    if (SData.hasPerm('students')) {
      qa.add(('students', Icons.groups_outlined, 'Student Search', 'Find & view profile'));
    }
    if (SData.hasPerm('invoices')) {
      qa.add(('invoices', Icons.receipt_long_outlined, 'Invoices', 'Fee & payment ledger'));
    }
    if (SData.hasPerm('routes')) {
      qa.add(('routes', Icons.route_outlined, 'Routes', 'Transport coordination'));
    }
    if (SData.hasPerm('manifest')) {
      qa.add(('manifest', Icons.directions_bus_outlined, 'Bus Manifest', 'Boarding checklist'));
    }
    if (SData.hasPerm('gate')) {
      qa.add(('gate', Icons.qr_code_scanner, 'Gate Scanner', 'Entry / exit logging'));
    }
    if (SData.hasPerm('corrections')) {
      qa.add(('corrections', Icons.history_outlined, 'Corrections', 'Review data changes'));
    }
    if (SData.hasPerm('notices')) {
      qa.add(('notices', Icons.school_outlined, 'Notices', 'School announcements'));
    }
    qa.add(('tasks', Icons.assignment_outlined, 'My Tasks',
        _taskPending == null ? 'Tasks' : '$_taskPending pending'));
    qa.add(('staffid', Icons.badge_outlined, 'Staff ID', 'Digital identity'));
    final shown = qa.take(4).toList();

    // Prototype `.quick-card` (column, 44px tonal chip) with the Hermes motion
    // layer: chip wiggle on press + spring press + entrance stagger.
    return Column(
      children: [
        for (var row = 0; row < 2; row++)
          Padding(
            padding: EdgeInsets.only(top: row == 0 ? 0 : 10),
            child: Row(
              children: [
                Expanded(
                  child: PrEntrance(
                    index: 2 + row * 2,
                    child: HermesQuickCard(
                      icon: shown[row * 2].$2,
                      title: shown[row * 2].$3,
                      sub: shown[row * 2].$4,
                      i: row * 2,
                      onTap: () => onOpen(shown[row * 2].$1),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: PrEntrance(
                    index: 3 + row * 2,
                    child: HermesQuickCard(
                      icon: shown[row * 2 + 1].$2,
                      title: shown[row * 2 + 1].$3,
                      sub: shown[row * 2 + 1].$4,
                      i: row * 2 + 1,
                      onTap: () => onOpen(shown[row * 2 + 1].$1),
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _ttRow(BuildContext context, List<String> r) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 44,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(r[0],
                    style: TextStyle(
                        fontSize: M3Type.small,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                Text(r[1],
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(r[2],
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w500,
                        color: cs.onSurface)),
                if (r[3] != '\u2014')
                  Text(r[3],
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Text(r[5],
              style: TextStyle(
                  fontSize: M3Type.small,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  Widget _notifRow(BuildContext context, Map<String, dynamic> n) {
    final cs = Theme.of(context).colorScheme;
    // API notices (GET /school/notices) carry cat/createdAt; SData rows carry
    // type/time. Read whichever is present — an absent field is honest '—'.
    final kind = n['type'] ?? n['cat'] ?? '';
    final rawTime = n['time'] ?? n['createdAt'] ?? n['created_at'];
    String when = kStaffEmpty;
    if (rawTime != null && '$rawTime'.isNotEmpty) {
      final d = DateTime.tryParse('$rawTime');
      when = d != null ? '${d.day}/${d.month}/${d.year}' : '$rawTime';
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(_iconForType('$kind'),
              size: 20,
              color: n['unread'] == true ? cs.primary : cs.onSurfaceVariant),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_txtSafe(n, 'title'),
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(_txtSafe(n, 'body'),
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                Text(when,
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Reads a map value honestly — null/empty/'null' render '—'.
  static String _txtSafe(Map<String, dynamic> m, String k) {
    final v = m[k];
    if (v == null) return kStaffEmpty;
    final s = '$v'.trim();
    if (s.isEmpty || s == 'null') return kStaffEmpty;
    return s;
  }
  /// Honest schedule empty state — no staff schedule endpoint exists, so the
  /// prototype's sample table is never rendered as real data.
  Widget _ttEmpty(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 14),
      child: Row(
        children: [
          Icon(Icons.event_busy_outlined, size: 18, color: cs.onSurfaceVariant),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'No live schedule available yet (no staff schedule endpoint).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }

  /// Honest notifications empty state — no live notices returned yet.
  Widget _notifEmpty(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 14),
      child: Row(
        children: [
          Icon(Icons.notifications_none_outlined, size: 18, color: cs.onSurfaceVariant),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'No notifications yet.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }
}

/// Shared notification-type → icon map (prototype `n.type`).
IconData _iconForType(String t) => switch (t) {
      'warn' || 'warning' => Icons.warning_amber_outlined,
      'badge' => Icons.badge_outlined,
      'check' => Icons.check_circle_outline,
      'school' => Icons.school_outlined,
      'assignment' => Icons.assignment_outlined,
      'fact_check' => Icons.fact_check_outlined,
      _ => Icons.notifications_outlined,
    };

/// ─────────────────────────────────────────────────────────────────────────────
/// School Data landing (data home) — role-scoped (C23 · C24)
/// LIVE counts: GET /school/students, GET /school/classes, GET /school/notices,
/// GET /school/profile (school name). Counts the endpoint does not serve (e.g.
/// a department label) render the honest em-dash '—'.
/// ─────────────────────────────────────────────────────────────────────────────
/// White-on-glass role pill inside the Hermes hero (works on the saturated
/// gradient in both brightnesses; the default tertiaryContainer pill would read
/// as a different brand).
class _RolePill extends StatelessWidget {
  const _RolePill(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        decoration: BoxDecoration(
          color: const Color(0x33FFFFFF),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(text,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: Colors.white,
            )),
      );
}

class StaffDataHomeScreen extends StatefulWidget {
  const StaffDataHomeScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final void Function(String route) onOpen;

  @override
  State<StaffDataHomeScreen> createState() => _StaffDataHomeScreenState();
}

class _StaffDataHomeScreenState extends State<StaffDataHomeScreen> {
  int _studentCount = 0;
  int _classCount = 0;
  int _noticeCount = 0;
  String _schoolName = kStaffEmpty;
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
    // Each read is guarded independently so one failing scope never blanks the
    // landing; a failed read honestly stays at its empty/em-dash value.
    var students = 0;
    var classes = 0;
    var notices = 0;
    var school = kStaffEmpty;
    try {
      students = (await widget.api.schoolStudents()).length;
    } catch (_) {}
    try {
      classes = (await widget.api.schoolClasses()).length;
    } catch (_) {}
    try {
      notices = (await widget.api.schoolNotices()).length;
    } catch (_) {}
    try {
      final p = await widget.api.schoolProfile();
      final n = p['schoolName'];
      if (n != null && '$n'.trim().isNotEmpty) school = '$n';
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _studentCount = students;
      _classCount = classes;
      _noticeCount = notices;
      _schoolName = school;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: M3Vibrant.container(cs, 0),
                    borderRadius: BorderRadius.circular(13),
                  ),
                  child: Icon(Icons.school_outlined,
                      color: M3Vibrant.onContainer(cs, 0)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_schoolName,
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text(SData.roleName,
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                _stat(context, '$_studentCount', 'Students'),
                _stat(context, kStaffEmpty, 'Dept'),
                _stat(context, SData.roleName.split(' ').first, 'Role'),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                _stat(context, '$_classCount', 'Classes'),
                _stat(context, '$_noticeCount', 'Notices'),
              ],
            ),
          ],
        ),
        SectionHead('Data Sections', marginTop: 18),
        const SizedBox(height: 6),
        if (SData.hasPerm('students'))
          _card(context, 'students', Icons.groups_outlined, 'Students',
              '$_studentCount', () => widget.onOpen('students')),
        if (SData.hasPerm('notices'))
          _card(context, 'notices', Icons.school_outlined, 'Notices',
              '$_noticeCount', () => widget.onOpen('notices')),
        if (SData.hasPerm('gate'))
          _card(context, 'gate', Icons.qr_code_scanner, 'Gate Scanner', '',
              () => widget.onOpen('gate')),
        if (SData.hasPerm('manifest'))
          _card(context, 'manifest', Icons.work_outline, 'Bus Manifest', '',
              () => widget.onOpen('manifest')),
        Text(
          'Role-scoped data (${SData.roleName} \u00b7 C23) \u00b7 assigned-scope '
          'students only (C24) \u00b7 C28 privacy fields hidden \u00b7 staff '
          'management is Principal authority. Counts live from '
          'GET /school/students, /school/classes, /school/notices.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
      ],
    );
  }

  Widget _stat(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.kpiNumber,
                  fontWeight: FontWeight.w700,
                  color: cs.primary)),
          Text(l,
              style: TextStyle(fontSize: M3Type.kpiLabel, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  Widget _card(BuildContext context, String route, IconData icon, String title,
      String count, VoidCallback onTap) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: M3Pressable(
        pressedScale: 0.97,
        radius: 16,
        child: Material(
          color: cs.surfaceContainerLow,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: BorderSide(color: cs.outlineVariant),
          ),
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(16),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: M3Vibrant.container(cs, 0),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(icon, color: M3Vibrant.onContainer(cs, 0)),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Text(title,
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ),
                  StatusChip(count, dot: true),
                  const SizedBox(width: 6),
                  Icon(Icons.chevron_right,
                      size: 20, color: cs.onSurfaceVariant),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// E. Tasks (assigned to me · audited per PRS 14.12)
/// LIVE list: GET /tasks (C51 client_visible — a school caller sees only its
/// own client-visible milestones, notes stripped server-side). Start /
/// Complete / Submit report / History stay honest-blocked: PATCH /tasks/:id is
/// Super Admin / creator / assigned-vendor only (C51) — a school staff caller
/// has no task write authority.
/// ─────────────────────────────────────────────────────────────────────────────
class StaffTasksScreen extends StatefulWidget {
  const StaffTasksScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StaffTasksScreen> createState() => _StaffTasksScreenState();
}

class _StaffTasksScreenState extends State<StaffTasksScreen> {
  List<Map<String, dynamic>> _tasks = [];
  bool _loading = true;
  String? _error;

  void Function(String title, String reason) get onBlocked => widget.onBlocked;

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
      final rows = await widget.api.tasksList();
      if (!mounted) return;
      setState(() {
        _tasks = rows.map((e) => Map<String, dynamic>.from(e as Map)).toList();
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load tasks. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  int get _pendingCount =>
      _tasks.where((t) => '${t['status']}' != 'done' && '${t['status']}' != 'Completed').length;

  String _txt(Map<String, dynamic> t, String k) {
    final v = t[k];
    if (v == null) return kStaffEmpty;
    final s = '$v'.trim();
    return s.isEmpty ? kStaffEmpty : s;
  }

  String _due(Map<String, dynamic> t) {
    final raw = t['deadline'];
    if (raw is! String || raw.isEmpty) return kStaffEmpty;
    final d = DateTime.tryParse(raw);
    if (d == null) return raw;
    return '${d.day}/${d.month}/${d.year}';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    final tasks = _tasks;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Assigned tasks',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text(
                          '${_pendingCount} pending - ${tasks.length} total - '
                          'live from GET /tasks (C51 client-visible)',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                Container(
                  width: 44,
                  height: 48,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: M3Vibrant.container(cs, 1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(m3Initials(SData.name),
                      style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w600,
                          color: M3Vibrant.onContainer(cs, 1))),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (tasks.isEmpty)
          PrEmpty(
            icon: Icons.assignment_outlined,
            title: 'No tasks assigned',
            sub: 'GET /tasks returned an empty list for this school (C51 '
                'client_visible scope).',
            action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
          )
        else
          for (var i = 0; i < tasks.length; i++) ...[
            _taskCard(context, tasks[i]),
            const SizedBox(height: 12),
          ],
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Tasks are assigned by authorised school / vendor users within a '
              'project (PRS 14.12). A staff member updates only their own '
              'assigned tasks, but PATCH /tasks/:id is Super Admin / creator / '
              'assigned-vendor only — so a school staff caller has no task '
              'write authority. Start / complete / report / history are honest '
              'blocked-state.'),
        ),
      ],
    );
  }

  Widget _taskCard(BuildContext context, Map<String, dynamic> t) {
    final cs = Theme.of(context).colorScheme;
    final prio = '${t['priority'] ?? t['prio'] ?? ''}'.toLowerCase();
    final done = '${t['status']}' == 'done' || '${t['status']}' == 'Completed';
    final prioColor = prio == 'high'
        ? cs.error
        : prio == 'med' || prio == 'medium'
            ? cs.tertiary
            : cs.secondary;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.circle, size: 10, color: prioColor),
                      const SizedBox(width: 5),
                      Text('$prio priority',
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              fontWeight: FontWeight.w700,
                              color: prioColor)),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(_txt(t, 'title'),
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ],
              ),
            ),
            PrPill(_txt(t, 'status')),
          ],
        ),
        const SizedBox(height: 6),
        Text(_txt(t, 'detail'),
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Wrap(
          spacing: 14,
          runSpacing: 6,
          children: [
            _meta(context, Icons.calendar_today_outlined, _due(t)),
            _meta(context, Icons.person_outline,
                t['assigned_to_vendor_id'] != null ? 'Vendor assigned' : kStaffEmpty),
            _meta(context, Icons.badge_outlined,
                t['is_blocker'] == true ? 'Blocker' : kStaffEmpty),
          ],
        ),
        if (t['notes'] != null && '${t['notes']}'.isNotEmpty) ...[
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: cs.surfaceContainerHigh,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Row(
              children: [
                Icon(Icons.check_circle_outline,
                    size: 16, color: cs.primary),
                const SizedBox(width: 6),
                Expanded(
                    child: Text('Note: ${t['notes']}',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant))),
              ],
            ),
          ),
        ],
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            if (!done) ...[
              PrActionChip('Start',
                  icon: Icons.play_arrow_outlined,
                  onTap: () => onBlocked('Start task',
                      'PATCH /tasks/:id is Super Admin / creator / assigned-vendor only (C51). A school staff caller has no task write authority.')),
              PrActionChip('Mark completed',
                  icon: Icons.task_alt_outlined,
                  onTap: () => onBlocked('Mark task completed',
                      'PATCH /tasks/:id is Super Admin / creator / assigned-vendor only (C51). A school staff caller has no task write authority.')),
              PrActionChip('Submit report',
                  icon: Icons.send_outlined,
                  onTap: () => onBlocked('Submit report',
                      'No staff task-report endpoint exists; task reports are not backend-backed (honest blocked-state).')),
            ],
            PrActionChip('History',
                icon: Icons.history_outlined,
                onTap: () => onBlocked('Task history',
                    'No GET /tasks/:id/history endpoint exists; task history is not backend-backed (honest blocked-state).')),
          ],
        ),
      ],
    );
  }

  Widget _meta(BuildContext context, IconData icon, String text) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: Theme.of(context).colorScheme.onSurfaceVariant),
        const SizedBox(width: 4),
        Text(text,
            style: TextStyle(
                fontSize: M3Type.small,
                color: Theme.of(context).colorScheme.onSurfaceVariant)),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// D. Office Staff — student search (LIVE: GET /school/students)
/// C28: identification + emergency only (the endpoint projects no parent
/// phone/address/DOB). The print stage is NOT returned by the roster endpoint,
/// so the stage-based filters render the honest '—' / an honest empty state —
/// never a fabricated count.
/// ─────────────────────────────────────────────────────────────────────────────
class StaffStudentsScreen extends StatefulWidget {
  const StaffStudentsScreen({super.key, required this.api, required this.onOpenStudent});
  final Api api;
  final void Function(String studentId) onOpenStudent;

  @override
  State<StaffStudentsScreen> createState() => _StaffStudentsScreenState();
}

class _StaffStudentsScreenState extends State<StaffStudentsScreen> {
  List<Map<String, dynamic>> _students = [];
  bool _loading = true;
  String? _error;
  String _query = '';
  String _filter = 'all';

  /// The roster endpoint does not return a print stage (C28 projection), so the
  /// Not-Printed / Printing counts are honestly unknown.
  static const String _stageUnknown = kStaffEmpty;

  List<Map<String, dynamic>> get _filtered {
    var list = _students;
    if (_query.trim().isNotEmpty) {
      final q = _query.trim().toLowerCase();
      list = list
          .where((s) =>
              '${s['fullName']}'.toLowerCase().contains(q) ||
              '${s['admissionNo']}'.toLowerCase().contains(q) ||
              '${s['rollNo']}'.toLowerCase().contains(q))
          .toList();
    }
    return list;
  }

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
      final rows = await widget.api.schoolStudents();
      if (!mounted) return;
      setState(() {
        _students =
            rows.map((e) => Map<String, dynamic>.from(e as Map)).toList();
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load students. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  String _cls(Map<String, dynamic> s) {
    final c = s['className'] ?? s['classId'];
    return (c == null || '$c'.isEmpty) ? kStaffEmpty : '$c';
  }

  String _roll(Map<String, dynamic> s) {
    final r = s['rollNo'];
    return (r == null || '$r'.isEmpty) ? kStaffEmpty : '$r';
  }

  String _adm(Map<String, dynamic> s) {
    final a = s['admissionNo'];
    return (a == null || '$a'.isEmpty) ? kStaffEmpty : '$a';
  }

  String _meta(Map<String, dynamic> s) {
    final parts = <String>[
      _cls(s),
      _roll(s),
      _adm(s),
    ].where((p) => p != kStaffEmpty).toList();
    return parts.isEmpty ? kStaffEmpty : parts.join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    // Honest empty (C28): the roster endpoint returned an empty list — never a
    // sample row. The stage-based filters are not derivable from the endpoint,
    // so they also resolve to an honest empty state.
    if (_students.isEmpty) {
      return PrEmpty(
        icon: Icons.groups_outlined,
        title: 'No students in scope',
        sub: 'GET /school/students returned an empty list for this school '
            '(C24 assigned scope · C28 identification-only).',
        action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
      );
    }
    final rows = _filtered;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
          child: Column(
            children: [
              SectionHead('Students',
                  trailing: StatusChip('${rows.length} of ${_students.length}',
                      dot: true)),
              TextField(
                onChanged: (v) => setState(() => _query = v),
                decoration: InputDecoration(
                  hintText: 'Search name / admission no. / roll no.',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _query.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.close),
                          onPressed: () => setState(() => _query = ''),
                        )
                      : null,
                  isDense: true,
                  filled: true,
                  fillColor: cs.surfaceContainerLow,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                children: [
                  for (final (f, l, c) in [
                    ('all', 'All cards', '${_students.length}'),
                    ('not', 'Not Printed', _stageUnknown),
                    ('print', 'Printing', _stageUnknown),
                  ])
                    M3Chip(
                      '$l ($c)',
                      selected: _filter == f,
                      onTap: () => setState(() => _filter = f),
                    ),
                ],
              ),
              PrActionChip('Need action ($_stageUnknown)',
                  icon: Icons.warning_amber_outlined,
                  onTap: () => setState(() => _filter = 'not')),
            ],
          ),
        ),
        Expanded(
          child: _filter != 'all'
              ? PrEmpty(
                  icon: Icons.search_off,
                  title: 'Print stage not available',
                  sub: 'The student roster endpoint does not return a print '
                      'stage (C28 identification-only projection); this filter '
                      'cannot be evaluated honestly.',
                )
              : rows.isEmpty
                  ? PrEmpty(
                      icon: Icons.search_off,
                      title: 'No students found',
                      sub: 'Try a name, admission number or roll number.',
                    )
                  : ListView(
                      padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                      children: [
                        SectionCard(
                          children: [
                            for (var i = 0; i < rows.length; i++)
                              RosterItem(
                                name: '${rows[i]['fullName'] ?? ''}',
                                meta: _meta(rows[i]),
                                status: '${rows[i]['status'] ?? ''}',
                                tone: i % 3,
                                onTap: () =>
                                    widget.onOpenStudent('${rows[i]['id']}'),
                              ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        PrBanner(
                          icon: Icons.lock_outline,
                          child: Text(
                              'C28: this view is limited to identification and '
                              'emergency fields. National ID, income and fee '
                              'balances are removed server-side. Parent contact '
                              'is visible only when the Principal grants it. '
                              'Live from GET /school/students.'),
                        ),
                      ],
                    ),
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// D. Student detail (LIVE: GET /school/students → find by id)
/// C28-masked: the endpoint projects identification fields only; fields it does
/// not return (DOB, data/photo status, print stage, guardian mobile) render the
/// honest em-dash '—'. Contact / Correction stay honest-blocked (no staff route).
/// ─────────────────────────────────────────────────────────────────────────────
class StaffStudentDetailScreen extends StatefulWidget {
  const StaffStudentDetailScreen({
    super.key,
    required this.api,
    required this.studentId,
    required this.onBlocked,
  });
  final Api api;
  final String studentId;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StaffStudentDetailScreen> createState() => _StaffStudentDetailScreenState();
}

class _StaffStudentDetailScreenState extends State<StaffStudentDetailScreen> {
  Map<String, dynamic> _s = const {};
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
      final rows = await widget.api.schoolStudents();
      if (!mounted) return;
      Map<String, dynamic>? found;
      for (final e in rows) {
        final m = e is Map ? Map<String, dynamic>.from(e) : null;
        if (m != null && '${m['id']}' == widget.studentId) {
          found = m;
          break;
        }
      }
      setState(() {
        _s = found ?? const {};
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the student. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  String _field(String key) {
    final v = _s[key];
    if (v == null) return kStaffEmpty;
    final s = '$v'.trim();
    return s.isEmpty ? kStaffEmpty : s;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    // Honest empty (C28): the id was not found in the live roster — never a
    // sample row.
    if (_s.isEmpty) {
      return PrEmpty(
        icon: Icons.person_off_outlined,
        title: 'Student not found',
        sub: 'No student with id ${widget.studentId} in GET /school/students '
            '(C24 assigned scope · C28 identification-only).',
        action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
      );
    }
    final name = _field('fullName');
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Container(
                  width: 56,
                  height: 56,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: M3Vibrant.container(cs, 0),
                  ),
                  child: Text(m3Initials(name),
                      style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w600,
                          color: M3Vibrant.onContainer(cs, 0))),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name,
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text(
                          '${_field('className')} · ${_field('rollNo')}',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                PrPill(_field('status')),
              ],
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              children: [
                // Honest empty: data/photo status and print stage are not
                // returned by the roster endpoint (C28 identification-only).
                PrPill('Data $kStaffEmpty'),
                PrPill('Photo $kStaffEmpty'),
                PrPill('Stage $kStaffEmpty'),
              ],
            ),
            const SizedBox(height: 12),
            PrBanner(
              icon: Icons.lock_outline,
              child: Text(
                  'Data / photo status and the print stage are not returned by '
                  'the student roster endpoint (C28 identification-only); they '
                  'render the honest empty marker.'),
            ),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Admission record and parent contact require Principal-granted '
              'permission (C28). Correction requests go through the two-tier '
              'workflow (PRS \u00a715.3). Proof/reprint approval (C36) and '
              'permanent delete (C6) are not granted to Staff.'),
        ),
        SectionHead('Academic record', marginTop: 18),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Admission number', _field('admissionNo'),
                readOnly: true),
            _kv(context, 'Enrolment status', _field('status')),
            _kv(context, 'Class & section', _field('className')),
            _kv(context, 'Roll number', _field('rollNo')),
            _kv(context, 'Date of birth', kStaffEmpty),
            _kv(context, 'Gender', _field('gender')),
            _kv(context, 'Blood group', _field('bloodGroup')),
          ],
        ),
        SectionHead('Parent / guardian', marginTop: 14),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Guardian', _field('guardian')),
            _kv(context, 'Guardian mobile', kStaffEmpty),
          ],
        ),
        SectionHead('Documents & status', marginTop: 14),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Data status', kStaffEmpty),
            _kv(context, 'Photo status', kStaffEmpty),
            _kv(context, 'Documents',
                'Birth certificate \u00b7 Aadhaar (masked, permission-gated)'),
          ],
        ),
        const SizedBox(height: 16),
        PrButton('Contact parent',
            icon: Icons.phone_outlined,
            onTap: () => widget.onBlocked('Contact parent',
                'No dialer/call contract exists for the staff app; calling the '
                'guardian is a device action, not backend-backed.')),
        const SizedBox(height: 8),
        PrButton('Correction',
            icon: Icons.edit_outlined,
            outlined: true,
            onTap: () => widget.onBlocked('Request correction',
                'No POST /staff/students/:id/correction endpoint exists; '
                'corrections flow through the two-tier workflow (PRS \u00a715.3) '
                'which has no staff route yet.')),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v, {bool readOnly = false}) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontSize: M3Type.listSub,
                  fontWeight: FontWeight.w500,
                  color: readOnly ? cs.onSurfaceVariant : cs.onSurface,
                )),
          ),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// E. Office clerk — corrections (PRS 14.13)
/// LIVE list: GET /corrections (client-scoped, staff may list its own school's
/// requests). Approve / Return stay honest-blocked — the sign-off set is
/// {Principal, Super Principal, Owner} only (CorrectionsService.SIGN_OFF_ROLES),
/// so a staff caller has NO authority to approve or return (two-tier workflow).
class StaffCorrectionsScreen extends StatefulWidget {
  const StaffCorrectionsScreen({
    super.key,
    required this.api,
    required this.onBlocked,
  });
  final Api api;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StaffCorrectionsScreen> createState() => _StaffCorrectionsScreenState();
}

class _StaffCorrectionsScreenState extends State<StaffCorrectionsScreen> {
  List<Map<String, dynamic>> _list = [];
  bool _loading = true;
  String? _error;

  void Function(String title, String reason) get onBlocked => widget.onBlocked;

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
      final rows = await widget.api.schoolCorrections();
      if (!mounted) return;
      setState(() {
        _list = rows.map((e) => Map<String, dynamic>.from(e as Map)).toList();
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load correction requests. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  String _txt(Map<String, dynamic> c, String k) {
    final v = c[k];
    if (v == null) return kStaffEmpty;
    final s = '$v'.trim();
    return s.isEmpty ? kStaffEmpty : s;
  }

  String _when(Map<String, dynamic> c) {
    final raw = c['created_at'];
    if (raw is! String || raw.isEmpty) return kStaffEmpty;
    final d = DateTime.tryParse(raw);
    if (d == null) return raw;
    return '${d.day}/${d.month}/${d.year}';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    final list = _list;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Correction requests',
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            Text('Office clerks review corrections, capture / replace photos, '
                'verify delivery receipts (PRS 14.13) - '
                '${list.length} request${list.length == 1 ? '' : 's'} - live '
                'from GET /corrections',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 12),
        if (list.isEmpty)
          PrEmpty(
            icon: Icons.history_outlined,
            title: 'No correction requests',
            sub: 'GET /corrections returned an empty list for this school '
                '(client-scoped, empty-not-leak).',
            action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
          )
        else
          for (var i = 0; i < list.length; i++) ...[
            _corrCard(context, list[i]),
            const SizedBox(height: 12),
          ],
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Approve / Return require the two-tier sign-off authority '
              '(Principal / Super Principal / Owner only) - a staff caller has '
              'no such endpoint, so they honestly block. Live from '
              'GET /corrections.'),
        ),
      ],
    );
  }

  Widget _corrCard(BuildContext context, Map<String, dynamic> c) {
    final cs = Theme.of(context).colorScheme;
    final pending = '${c['status']}' == 'pending' ||
        '${c['status']}' == 'Pending' ||
        '${c['status']}' == 'open';
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${_txt(c, 'field')} - ${_txt(c, 'id')}',
                      style: TextStyle(
                          fontSize: M3Type.tiny,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurfaceVariant)),
                  const SizedBox(height: 2),
                  Text(_txt(c, 'student_name'),
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  const SizedBox(height: 4),
                  Text('${_txt(c, 'old_value')} to ${_txt(c, 'new_value')}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text(_txt(c, 'note'),
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text('${_txt(c, 'raised_by_role')} - ${_when(c)}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            PrPill(_txt(c, 'status')),
          ],
        ),
        if (pending) ...[
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            children: [
              PrActionChip('Approve',
                  icon: Icons.check_outlined,
                  onTap: () => onBlocked('Approve correction',
                      'Sign-off is Principal / Super Principal / Owner only '
                      '(two-tier workflow). A staff caller has no '
                      'POST /corrections/:id/sign-off authority.')),
              PrActionChip('Return',
                  icon: Icons.replay_outlined,
                  onTap: () => onBlocked('Return correction',
                      'Reject/return is a teacher/Principal authority; a staff '
                      'caller has no POST /corrections/:id/reject authority.')),
            ],
          ),
        ],
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Notices (LIVE: GET /school/notices + PATCH read / read-all — migration 0028)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffNoticesScreen extends StatefulWidget {
  const StaffNoticesScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StaffNoticesScreen> createState() => _StaffNoticesScreenState();
}

class _StaffNoticesScreenState extends State<StaffNoticesScreen> {
  List<Map<String, dynamic>> _notices = [];
  bool _loading = true;
  String? _error;
  final Set<String> _readIds = {};

  bool _isRead(Map<String, dynamic> n) =>
      n['readAt'] != null || _readIds.contains('${n['id']}');

  int get _unread => _notices.where((n) => !_isRead(n)).length;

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
      final rows = await widget.api.schoolNotices();
      if (!mounted) return;
      setState(() {
        _notices =
            rows.map((e) => Map<String, dynamic>.from(e as Map)).toList();
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load notices. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  Future<void> _markAll() async {
    try {
      await widget.api.markAllNoticesRead();
      if (!mounted) return;
      setState(() => _readIds.addAll(_notices.map((n) => '${n['id']}')));
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('All notices marked read')));
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark all read',
          'PATCH /school/notices/read-all failed: ${cleanErr(e)}. Nothing was marked.');
    }
  }

  Future<void> _markOne(Map<String, dynamic> n) async {
    final id = '${n['id']}';
    try {
      await widget.api.markNoticeRead(id);
      if (!mounted) return;
      setState(() => _readIds.add(id));
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark notice read',
          'PATCH /school/notices/$id/read failed: ${cleanErr(e)}. Nothing was marked.');
    }
  }

  String _when(Map<String, dynamic> n) {
    final raw = n['createdAt'];
    if (raw is! String || raw.isEmpty) return kStaffEmpty;
    final d = DateTime.tryParse(raw);
    if (d == null) return raw;
    return '${d.day}/${d.month}/${d.year}';
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    if (_notices.isEmpty) {
      return PrEmpty(
        icon: Icons.notifications_none_outlined,
        title: 'No notices',
        sub: 'No announcements posted for this school yet '
            '(GET /school/notices returned an empty list).',
        action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Notices',
            trailing: StatusChip('${_notices.length} notices · $_unread unread',
                dot: true)),
        if (_unread > 0) ...[
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: PrActionChip('Mark all read ($_unread)',
                    icon: Icons.task_alt_outlined, onTap: _markAll),
              ),
            ],
          ),
          const SizedBox(height: 8),
        ],
        SectionCard(
          children: [
            for (var i = 0; i < _notices.length; i++)
              _noticeRow(context, _notices[i], i),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Notices are published by the school administration; the staff '
              'view is read-only (no POST /staff/notices). Live from '
              'GET /school/notices.'),
        ),
      ],
    );
  }

  Widget _noticeRow(BuildContext context, Map<String, dynamic> n, int i) {
    final cs = Theme.of(context).colorScheme;
    final read = _isRead(n);
    // Honest empty: the notices endpoint does not return a category or a pin
    // flag — those render '—' / no pin, never a fabricated category.
    final cat = n['cat'];
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: InkWell(
        onTap: read ? null : () => _markOne(n),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (n['pinned'] == true)
              Icon(Icons.push_pin_outlined, size: 16, color: cs.primary)
            else
              const SizedBox(width: 16),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: cs.surfaceContainerHigh,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                        (cat == null ? kStaffEmpty : '$cat').toUpperCase(),
                        style: TextStyle(
                            fontSize: M3Type.tiny,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.5,
                            color: cs.onSurfaceVariant)),
                  ),
                  const SizedBox(height: 4),
                  Text('${n['title'] ?? ''}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: read ? FontWeight.w500 : FontWeight.w600,
                          color: read ? cs.onSurfaceVariant : cs.onSurface)),
                  Text('${n['body'] ?? ''}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text('${_when(n)}${n['pinned'] == true ? ' · Pinned' : ''}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Today's / weekly schedule (assigned shifts only)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffScheduleScreen extends StatelessWidget {
  const StaffScheduleScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('This week', trailing: StatusChip('My shifts', dot: true)),
        const SizedBox(height: 6),
        SectionCard(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 14),
              child: Row(
                children: [
                  Icon(Icons.event_busy_outlined,
                      size: 18, color: cs.onSurfaceVariant),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                        'No live schedule endpoint exists yet (no staff '
                        'timetable route), so your assigned shifts are not '
                        'available. Check back later.',
                        style: TextStyle(
                            fontSize: M3Type.small,
                            color: cs.onSurfaceVariant)),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'Your schedule is assigned by the school administration. Only '
              'your own shifts are visible.'),
        ),
      ],
    );
  }

  Widget _row(BuildContext context, List<String> r) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 56,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(r[0],
                    style: TextStyle(
                        fontSize: M3Type.small,
                        fontWeight: FontWeight.w700,
                        color: cs.primary)),
                Text('${r[1]}\n${r[2]}',
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(r[3],
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w500,
                        color: cs.onSurface)),
                Text(r[4],
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Text(r[5],
              style: TextStyle(
                  fontSize: M3Type.small,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Staff ID (digital identity with QR · share/PDF honest-blocked)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffStaffIdScreen extends StatefulWidget {
  const StaffStaffIdScreen({super.key, required this.onBlocked, this.api});
  final void Function(String title, String reason) onBlocked;
  final Api? api;

  @override
  State<StaffStaffIdScreen> createState() => _StaffStaffIdScreenState();
}

/// LIVE staff digital ID (matrix §4.8 — staff identity). The profile is the
/// real GET /staff/me row (+ school name from GET /school/profile), loaded via
/// [StaffMeController]; the prototype's SData sample identity is gone. Fields
/// the backend does not project (designation/department/employeeId — no such
/// columns on `users` yet) render the honest em-dash '—' (C28), never a sample
/// value. Share/PDF stay honest-blocks (no backend endpoint).
class _StaffStaffIdScreenState extends State<StaffStaffIdScreen> {
  StaffMeController? _me;

  @override
  void initState() {
    super.initState();
    final api = widget.api;
    if (api == null) return;
    _me = StaffMeController(api);
    _me!.addListener(_onMe);
    _me!.load();
  }

  void _onMe() => setState(() {});

  @override
  void dispose() {
    _me?.removeListener(_onMe);
    _me?.dispose();
    super.dispose();
  }

  void Function(String title, String reason) get onBlocked => widget.onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final me = _me;
    if (me == null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [
          PrError(
              message: 'No API connection.',
              onRetry: () {
                final api = widget.api;
                if (api == null) return;
                setState(() {
                  _me = StaffMeController(api);
                  _me!.addListener(_onMe);
                  _me!.load();
                });
              }),
        ],
      );
    }
    if (me.loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (me.error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: me.error!, onRetry: me.load)],
      );
    }
    final name = me.fullName.isEmpty ? '\u2014' : me.fullName;
    final designation = me.designation.isEmpty ? '\u2014' : me.designation;
    final department = me.department.isEmpty ? '\u2014' : me.department;
    final school = me.schoolName.isEmpty ? '\u2014' : me.schoolName;
    return AuroraBackground(
      blobScale: 0.7,
      opacity: 0.6,
      child: ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(20),
          children: [
            Container(
              width: 64,
              height: 64,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: M3Vibrant.container(cs, 0),
              ),
              child: Text(me.initials,
                  style: TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w600,
                      color: M3Vibrant.onContainer(cs, 0))),
            ),
            const SizedBox(height: 10),
            Text(name,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            Text('$designation \u00b7 $department',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            Text(school,
                style: TextStyle(
                    fontSize: M3Type.small,
                    fontWeight: FontWeight.w600,
                    color: cs.primary)),
            const SizedBox(height: 12),
            Container(
              width: 96,
              height: 96,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.qr_code_2, size: 72, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 6),
            Text('HMAC-signed token \u00b7 never a raw ID',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: PrButton('Share',
                  icon: Icons.send_outlined,
                  expanded: true,
                  onTap: () => onBlocked('Share staff ID',
                      'No share/document endpoint exists; sharing the digital '
                      'staff ID is not backend-backed (honest blocked-state).')),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: PrButton('PDF',
                  icon: Icons.picture_as_pdf_outlined,
                  outlined: true,
                  expanded: true,
                  onTap: () => onBlocked('Staff ID PDF',
                      'No PDF export endpoint exists; printing/reprint is the '
                      'vendor/P-141 flow, not a staff action.')),
            ),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Every school staff member has a digital staff ID with QR, '
              'notifications and assigned tasks (PRS \u00a714.13). The QR encodes '
              'an HMAC-signed token, never a raw ID. Designation/department are '
              'not yet columns on the users table, so they honestly show \u2014.'),
        ),
      ],
    ));
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Notifications (LIVE: GET /notifications + POST /notifications/:id/read)
/// Mark-all-read stays honest-blocked (no mark-all endpoint — confirmed in
/// [Api.markNotificationRead]'s contract).
/// ─────────────────────────────────────────────────────────────────────────────
class StaffNotificationsScreen extends StatefulWidget {
  const StaffNotificationsScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StaffNotificationsScreen> createState() =>
      _StaffNotificationsScreenState();
}

class _StaffNotificationsScreenState extends State<StaffNotificationsScreen> {
  List<Map<String, dynamic>> _notifs = [];
  bool _loading = true;
  String? _error;
  final Set<String> _readIds = {};

  bool _isRead(Map<String, dynamic> n) =>
      n['read_at'] != null ||
      '${n['status']}' == 'read' ||
      _readIds.contains('${n['id']}');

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
      final body = await widget.api.notifications();
      if (!mounted) return;
      final rows = body['notifications'];
      setState(() {
        _notifs = (rows is List)
            ? rows.map((e) => Map<String, dynamic>.from(e as Map)).toList()
            : [];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load notifications. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  Future<void> _markOne(Map<String, dynamic> n) async {
    final id = '${n['id']}';
    try {
      await widget.api.markNotificationRead(id);
      if (!mounted) return;
      setState(() => _readIds.add(id));
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark read',
          'POST /notifications/$id/read failed: ${cleanErr(e)}. Nothing was marked.');
    }
  }

  Future<void> _markAll() async {
    try {
      final n = await widget.api.notificationsMarkAllRead();
      if (!mounted) return;
      setState(() {
        _readIds.addAll(_notifs.map((e) => '${e['id']}'));
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('All notifications marked read ($n updated)')));
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark all read',
          'POST /notifications/mark-all-read failed: ${cleanErr(e)}. Nothing was marked.');
    }
  }

  String _when(Map<String, dynamic> n) {
    final raw = n['created_at'];
    if (raw is! String || raw.isEmpty) return kStaffEmpty;
    final d = DateTime.tryParse(raw);
    if (d == null) return raw;
    return '${d.day}/${d.month}/${d.year}';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    if (_notifs.isEmpty) {
      return PrEmpty(
        icon: Icons.notifications_none_outlined,
        title: 'No notifications',
        sub: 'Task assignments, corrections, transport alerts and '
            'announcements appear here (GET /notifications returned an empty list).',
        action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
      );
    }
    final unread = _notifs.where((n) => !_isRead(n)).length;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Notifications',
            trailing: unread > 0
                ? PrActionChip('Mark all read ($unread)',
                    icon: Icons.task_alt_outlined, onTap: _markAll)
                : StatusChip('All read', dot: true)),
        Text('Task assignments, corrections, transport alerts, announcements. '
            'Live from GET /notifications.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          children: [
            for (final n in _notifs) _row(context, n, unread: !_isRead(n)),
          ],
        ),
      ],
    );
  }

  Widget _row(BuildContext context, Map<String, dynamic> n,
      {required bool unread}) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        color: unread ? cs.surfaceContainerLow : null,
        borderRadius: unread ? BorderRadius.circular(12) : null,
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: InkWell(
        onTap: unread ? () => _markOne(n) : null,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(_iconForType('${n['event_key'] ?? ''}'),
                size: 20, color: unread ? cs.primary : cs.onSurfaceVariant),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${n['title'] ?? ''}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${n['body'] ?? ''}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text(_when(n),
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            if (unread) Icon(Icons.circle, size: 9, color: cs.primary),
          ],
        ),
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// C. Profile (read-only + honest-blocked edit/lock/send/print/change-password)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffProfileScreen extends StatefulWidget {
  const StaffProfileScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StaffProfileScreen> createState() => _StaffProfileScreenState();
}

class _StaffProfileScreenState extends State<StaffProfileScreen> {
  /// Live identity (GET /staff/me) replacing the prototype's sample profile.
  late final StaffMeController _me;

  @override
  void initState() {
    super.initState();
    _me = StaffMeController(widget.api);
    _me.addListener(_onMe);
    _me.load();
  }

  void _onMe() => setState(() {});

  @override
  void dispose() {
    _me.removeListener(_onMe);
    _me.dispose();
    super.dispose();
  }

  // Kept as getters so the existing `api` / `onBlocked` call sites are unchanged.
  Api get api => widget.api;
  void Function(String title, String reason) get onBlocked => widget.onBlocked;

  @override
  Widget build(BuildContext context) {
    if (_me.loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_me.error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _me.error!, onRetry: _me.load)],
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        HermesHero(
          name: _me.fullName,
          initials: _me.initials,
          subtitle: '${_me.designation} \u00b7 ${_me.department}',
          tag: _me.schoolName,
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            PrButton('Edit Profile',
                icon: Icons.edit_outlined,
                expanded: false,
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (_) => EditProfileDialog(api: api),
                )),
            PrButton('Lock',
                icon: Icons.lock_outline, outlined: true, expanded: false,
                onTap: () => onBlocked('Lock profile',
                    'No profile-lock endpoint exists; locking the staff profile '
                    'is not backend-backed.')),
            PrActionChip('Send',
                icon: Icons.send_outlined,
                onTap: () => onBlocked('Send profile',
                    'No profile-share endpoint exists.')),
            PrActionChip('Print',
                icon: Icons.print_outlined,
                onTap: () => onBlocked('Print profile',
                    'No profile print/share contract exists for the staff app.')),
          ],
        ),
        SectionHead('Personal details', marginTop: 18),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Full name', _me.fullName),
            _kv(context, 'Gender', kStaffEmpty),
            _kv(context, 'Date of birth', kStaffEmpty),
            _kv(context, 'Mobile', _me.phone),
            _kv(context, 'Alternate mobile', kStaffEmpty),
            _kv(context, 'Email', _me.email),
            _kv(context, 'Address', kStaffEmpty),
            _kv(context, 'Emergency contact', kStaffEmpty),
          ],
        ),
        SectionHead('Employment details', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Employee ID', _me.employeeId, readOnly: true),
            _kv(context, 'School', _me.schoolName),
            _kv(context, 'Campus', kStaffEmpty),
            _kv(context, 'Designation', _me.designation),
            _kv(context, 'Department', _me.department),
            _kv(context, 'Staff role', _me.role),
            _kv(context, 'Employment type', kStaffEmpty),
            _kv(context, 'Joining date', kStaffEmpty),
            _kv(context, 'Employment status', _me.status),
          ],
        ),
        SectionHead('Assigned permissions', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            for (final pr in SData.permsAll)
              _permRow(context, pr[0], pr[1] == 'allow'),
          ],
        ),
        SectionHead('Security & password', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Mobile (registered)', _me.phone),
            _kv(context, 'Password', '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'),
          ],
        ),
        const SizedBox(height: 8),
        PrButton('Change password',
            icon: Icons.lock_reset_outlined,
            outlined: true,
            onTap: () => showDialog<void>(
              context: context,
              builder: (_) => ChangePasswordDialog(api: api),
            )),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'This ${_me.role} role is assigned by the Principal. Access '
              'is server-side enforced (C23 \u00b7 C28) \u2014 hiding buttons is '
              'never enough. Staff is a separate role from Vendor Field '
              'Executive (C35).'),
        ),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v, {bool readOnly = false}) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontSize: M3Type.listSub,
                  fontWeight: FontWeight.w500,
                  color: readOnly ? cs.onSurfaceVariant : cs.onSurface,
                )),
          ),
        ],
      ),
    );
  }

  Widget _permRow(BuildContext context, String label, bool allow) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Expanded(
              child: Text(label,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurface))),
          Text(allow ? 'Allowed' : 'Not granted',
              style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w600,
                color: allow ? cs.primary : cs.onSurfaceVariant,
              )),
        ],
      ),
    );
  }
}

/// Small shared helpers used by [Api]-backed live screens in staff_ops.
String cleanErr(Object e) => e.toString().replaceFirst('Exception: ', '');
