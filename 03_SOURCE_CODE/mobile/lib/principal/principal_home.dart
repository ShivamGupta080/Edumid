import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_home_metrics.dart';
import 'principal_widgets.dart';

/// The prototype's Principal HOME dashboard (`data-screen="principal"`),
/// rebuilt 1:1 with the same section order and components:
///
///   1. `.p-hero`            -> [HeroCard] (gradient · name / role / tag)
///   2. `.stat-grid`         -> 3 [StatCard]s (active projects / students /
///                              open complaints)
///   3. "School snapshot"    -> `.snap-grid` of [SnapTile]s
///   4. "Class wise summary" -> collapsible per-class table
///   5. "Action needed"      -> `.card.flat` of [M3ListItem]s (badge + chevron)
///   6. "Quick actions"      -> `.quick-row` of [KpiTile]-style action tiles
///   7. Attendance this week (bar chart + top classes) + Production summary
///      + Notices (two-column stack)
///
/// Every number is derived from LIVE endpoint rows via [PrincipalHomeMetrics]
/// (orders / shipments / reprints / complaints / drivers) and the live
/// `overview` + `classes` / `attTrend` / `attSummary` / `projects` / `notices`
/// lists. There is NO PrData sample fallback: an empty source list renders the
/// honest em-dash `—`, and a section with no rows renders an honest empty
/// state naming the endpoint — never a fabricated value (C28).
class PrincipalHomeScreen extends StatelessWidget {
  const PrincipalHomeScreen({
    super.key,
    required this.metrics,
    required this.overview,
    required this.students,
    this.classes = const [],
    this.attTrend = const [],
    this.attSummary = const {},
    this.projects = const [],
    this.notices = const [],
    required this.loading,
    required this.error,
    required this.onRetry,
    required this.onOpenRoster,
    required this.onOpenData,
    this.onOpenClass,
    required this.onOpenAttendance,
    required this.onOpenProofs,
    required this.onOpenNotices,
    required this.onOpenComplaints,
    required this.onOpenProjects,
    required this.onOpenOrders,
    required this.onOpenDelivery,
    required this.onOpenReprints,
    required this.onOpenProducts,
    required this.onOpenSocial,
    required this.onOpenStudio,
    required this.onOpenClasses,
    required this.onOpenTeachers,
    required this.onOpenStaff,
    required this.onOpenTransport,
    required this.onQuickAction,
    this.roleLabel,
  });

  /// Live-derived dashboard KPIs (C28: no sample fallback; empty source = null
  /// -> the honest `—` marker).
  final PrincipalHomeMetrics metrics;
  final Map<String, dynamic>? overview;
  final List<dynamic> students;

  /// Live classes from `GET /school/classes` (the same list the Classes
  /// screen shows). "Class wise summary" and the "Classes" KPI derive from
  /// this so the home reflects a newly added class without a manual refresh.
  final List<dynamic> classes;

  /// Live day-by-day attendance from `GET /school/attendance-trend`:
  /// rows of {date, present, absent, late, total}.
  final List<dynamic> attTrend;

  /// Live `GET /attendance/summary` map — `classes` carries the per-class
  /// present/total rows for the "top classes" list.
  final Map<String, dynamic> attSummary;

  /// Live print orders from `GET /client/orders` (production summary).
  final List<dynamic> projects;

  /// Live notices from `GET /school/notices` ({id,title,body,createdAt}).
  final List<dynamic> notices;

  final bool loading;
  final String? error;
  final VoidCallback onRetry;
  final VoidCallback onOpenRoster;

  /// Opens ONE class's roster (`classstudents` route) — the class-wise
  /// summary's Actions chevron.
  final void Function(Map<String, dynamic> cls)? onOpenClass;

  /// Opens the Data screen (`GET /school/students` tracker) — the prototype's
  /// `No photo` / `Data incomplete` snapshot tiles land there.
  final VoidCallback onOpenData;
  final VoidCallback onOpenAttendance;
  final VoidCallback onOpenProofs;
  final VoidCallback onOpenNotices;
  final VoidCallback onOpenComplaints;
  final VoidCallback onOpenProjects;
  final VoidCallback onOpenOrders;
  final VoidCallback onOpenDelivery;
  final VoidCallback onOpenReprints;
  final VoidCallback onOpenProducts;
  final VoidCallback onOpenSocial;
  final VoidCallback onOpenStudio;
  final VoidCallback onOpenClasses;
  final VoidCallback onOpenTeachers;
  final VoidCallback onOpenStaff;
  final VoidCallback onOpenTransport;
  final ValueChanged<String> onQuickAction;

  /// The prototype's `.hero-sub` role line ("Principal · School Admin"),
  /// derived from the server-resolved role by the home host. Null when the
  /// caller is a non-principal shell (e.g. the VP/campus shell), which then
  /// falls back to the school name as before.
  final String? roleLabel;

  // --- honest helpers (C28: an absent value renders '—', never a sample) ---
  static String _fmt(int? v) => v == null ? '—' : '$v';

  static String _titleCase(String s) => s
      .split(RegExp(r'[_\s]+'))
      .where((w) => w.isNotEmpty)
      .map((w) => w[0].toUpperCase() + w.substring(1))
      .join(' ');

  // --- overview accessors (contract-shape safe; null = absent -> '—') ---
  String get _schoolName => (overview?['schoolName'] as String?) ?? '—';
  // The signed-in principal's display name. Null-safe honest marker; NEVER a
  // hard-coded role string or a sample name.
  String get _principalName => (overview?['principalName'] as String?) ?? '—';
  String get _academicYear => (overview?['academicYear'] as String?) ?? '—';

  int? _countOf(String key) {
    final c = overview?['counts'];
    final v = c is Map ? c[key] : null;
    return v is num ? v.toInt() : null;
  }

  int? get _studentsCount => _countOf('students');
  /// Live classes when loaded (authoritative), else the overview count — never
  /// a hardcoded sample. Null when neither has a value (overview missing).
  int? get _classesCount =>
      classes.isNotEmpty ? classes.length : _countOf('classes');
  int? get _pendingProofs {
    final v = overview?['pendingProofs'];
    return v is num ? v.toInt() : null;
  }

  Map<String, dynamic>? get _attToday {
    final a = overview?['attendanceToday'];
    if (a is Map) return Map<String, dynamic>.from(a);
    // Latest attendance-trend row = the most recent school day.
    if (attTrend.isNotEmpty) {
      final last = attTrend.last;
      if (last is Map) return Map<String, dynamic>.from(last);
    }
    return null;
  }

  String get _attendanceLabel {
    final a = _attToday;
    if (a == null) return '—';
    final total = (a['total'] as num?)?.toInt() ?? 0;
    final present = (a['present'] as num?)?.toInt() ?? 0;
    if (total == 0) return '—';
    return '${(present / total * 100).round()}%';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final m = metrics;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // 1. `.p-hero` (gradient) — principal's own name, school as the
        // institution tag. Never hard-code a role label or a sample name.
        HeroCard(
          name: _principalName,
          subtitle: roleLabel ?? _schoolName,
          academicYear: _academicYear,
          tag: _schoolName,
        ),
        if (error != null) ...[
          const SizedBox(height: 12),
          PrError(message: error!, onRetry: onRetry),
        ],

        // 2. `.stat-grid` — Active projects / Students (school) / Open complaints
        // (the prototype's `+1 vs last term` / `1 critical` deltas are sample
        // copy — a fabricated delta is never shown; the delta slot carries a
        // real derived line or nothing).
        const SizedBox(height: 16),
        StatGrid(
          cards: [
            StatCard(
              icon: Icons.assignment_outlined,
              value: loading ? '…' : _fmt(m.activeProjects),
              label: 'Active projects',
              delta: '${_fmt(m.inProduction)} in production',
              tone: 0,
              onTap: onOpenProjects,
            ),
            StatCard(
              icon: Icons.groups_outlined,
              value: loading ? '…' : _fmt(_studentsCount),
              label: 'Students (school)',
              delta: '${_fmt(_classesCount)} classes · ${_fmt(m.nSections)} sections',
              tone: 1,
              onTap: onOpenRoster,
            ),
            StatCard(
              icon: Icons.report_problem_outlined,
              value: loading ? '…' : _fmt(m.openComplaints),
              label: 'Open complaints',
              delta: null,
              tone: 2,
              onTap: onOpenComplaints,
            ),
          ],
        ),

        // 3. School snapshot (`.snap-grid`) — the prototype's 12 tiles, in
        // prototype order. A tile whose source returns no rows renders `—`
        // (never a fabricated 0).
        SectionHead(
          'School snapshot',
          trailing: StatusChip(
            '${_fmt(_classesCount)} classes · ${_fmt(m.nSections)} sections',
            dot: true,
          ),
        ),
        SnapGrid(tiles: [
          SnapTile(icon: Icons.supervisor_account_outlined,
              value: loading ? '…' : _fmt(m.nTeachers), label: 'Teachers', tone: 0,
              onTap: onOpenTeachers),
          SnapTile(icon: Icons.work_outline,
              value: loading ? '…' : _fmt(m.nStaff), label: 'School staff', tone: 1,
              onTap: onOpenStaff),
          SnapTile(icon: Icons.directions_bus_outlined,
              value: loading ? '…' : _fmt(m.nDrivers), label: 'Drivers', tone: 2,
              onTap: onOpenTransport),
          SnapTile(icon: Icons.school_outlined,
              value: loading ? '…' : _fmt(_classesCount), label: 'Classes', tone: 0,
              onTap: onOpenClasses),
          SnapTile(icon: Icons.view_list_outlined,
              value: loading ? '…' : _fmt(m.nSections), label: 'Sections', tone: 1,
              onTap: onOpenClasses),
          SnapTile(icon: Icons.camera_alt_outlined,
              value: loading ? '…' : _fmt(m.noPhoto), label: 'No photo', tone: 2,
              onTap: onOpenData),
          SnapTile(icon: Icons.pending_outlined,
              value: loading ? '…' : _fmt(m.dataIncomplete), label: 'Data incomplete', tone: 0,
              onTap: onOpenData),
          SnapTile(icon: Icons.fact_check_outlined,
              value: loading ? '…' : _fmt(m.proofsApproved), label: 'Proofs approved', tone: 1,
              onTap: onOpenProofs),
          SnapTile(icon: Icons.print_outlined,
              value: loading ? '…' : _fmt(m.inProduction),
              label: 'In production', tone: 2, onTap: onOpenOrders),
          SnapTile(icon: Icons.local_shipping_outlined,
              value: loading ? '…' : _fmt(m.dispatched),
              label: 'Dispatched', tone: 0, onTap: onOpenDelivery),
          SnapTile(icon: Icons.check_circle_outline,
              value: loading ? '…' : _fmt(m.delivered),
              label: 'Delivered', tone: 1, onTap: onOpenDelivery),
          SnapTile(icon: Icons.today_outlined,
              value: loading ? '…' : _attendanceLabel, label: 'Attendance today', tone: 2,
              onTap: onOpenAttendance),
        ]),

        // 4. Class wise summary — live classes from GET /school/classes.
        SectionHead('Class wise summary',
            trailing: StatusChip('${_fmt(_classesCount)} classes', dot: true)),
        _classSummary(context),

        // 5. Action needed (`.card.flat` + `.list-item` queue)
        SectionHead('Action needed',
            trailing: PrActionChip('Review all', onTap: onOpenProofs)),
        SectionCard(
          flat: true,
          children: [
            M3ListItem(
              icon: Icons.fact_check_outlined,
              title: 'Card proofs awaiting approval',
              subtitle: loading ? 'Checking…' : '${_fmt(_pendingProofs)} proof(s) to review & sign off',
              badge: loading ? null : _fmt(_pendingProofs),
              tone: 0,
              onTap: onOpenProofs,
            ),
            Divider(height: 1, color: cs.outlineVariant),
            M3ListItem(
              icon: Icons.refresh_outlined,
              title: 'Reprints with you',
              subtitle: '${_fmt(m.pendingReprints)} awaiting final approval (C25)',
              badge: _fmt(m.pendingReprints),
              tone: 1,
              onTap: onOpenReprints,
            ),
            Divider(height: 1, color: cs.outlineVariant),
            M3ListItem(
              icon: Icons.local_shipping_outlined,
              title: 'Delivery discrepancies',
              subtitle: '${_fmt(m.pendingDelivery)} receipt confirmations (C26)',
              badge: _fmt(m.pendingDelivery),
              tone: 2,
              onTap: onOpenDelivery,
            ),
            Divider(height: 1, color: cs.outlineVariant),
            M3ListItem(
              icon: Icons.report_problem_outlined,
              title: 'Open complaints',
              subtitle: '${_fmt(m.openComplaints)} SLA-aware (C37)',
              badge: _fmt(m.openComplaints),
              tone: 0,
              onTap: onOpenComplaints,
            ),
          ],
        ),

        // 6. Quick actions (`.quick-row` of `.kpi-tile`)
        SectionHead('Quick actions', marginTop: 20),
        _quickActions(context),

        // 7. Attendance this week + Production summary / Notices
        SectionHead('Attendance this week',
            trailing: PrActionChip('Monitor', icon: Icons.bar_chart, onTap: onOpenAttendance)),
        _attendanceWeek(context),

        SectionHead('Production summary',
            trailing: PrActionChip('Orders', icon: Icons.arrow_forward, onTap: onOpenOrders)),
        _productionSummary(context),

        SectionHead('Notices', trailing: PrActionChip('See all', onTap: onOpenNotices)),
        _notices(context),
      ],
    );
  }

  /// Class wise summary — the prototype's `PR_classSummary()` panel:
  /// Class · Total · With photo · Without photo · Incomplete · In printing ·
  /// Delivered · Actions, plus its "Search by class name" box, the 5 stage
  /// chips and the TOTAL row under the table. Every cell is derived from live
  /// rows: the class list (`GET /school/classes`) + each student's BW2
  /// `cardStage` ({photoUploaded, dataComplete, sentForPrinting,
  /// deliveredToSchool}). A stage the read does not carry renders `—` (never a
  /// guessed 0); the Actions chevron opens that class's roster.
  Widget _classSummary(BuildContext context) => _ClassSummaryTable(
        classes: classes,
        students: students,
        loading: loading,
        onOpenClass: onOpenClass,
      );

  /// Quick actions — the prototype's manual-work actions
  /// (`principal_quick_actions_prototype.html`, `QA_ACTIONS`: 11 wired
  /// actions in prototype order) PLUS the Design Studio entry the home
  /// prototype's own `quick` row carries at its 3rd position
  /// (`principal_app_prototype.html:3641`
  /// `{ act:'design-studio', icon:'palette', title:'Design Studio',
  /// sub:'Select · assign · lock' }`). Without that tile the built PR3 studio
  /// was only reachable 2 taps deep inside Projects. Each tile opens its real
  /// screen/route; none are dead. Voice clip lives inside Attendance Alerts
  /// (prototype).
  Widget _quickActions(BuildContext context) {
    void q(String route) => onQuickAction(route);
    final acts = <(IconData, String, String, VoidCallback)>[
      (Icons.class_outlined, 'Add Class', 'New class / section', () => q('addclass')),
      (Icons.person_add_outlined, 'Add Teacher', 'Onboard faculty', () => q('newteacher')),
      // Prototype home `quick` row, 3rd entry (principal_app_prototype.html:3641).
      (Icons.palette_outlined, 'Design Studio', 'Select · assign · lock', () => q('studio')),
      (Icons.person_add_alt_1_outlined, 'Add Student', 'Enrol new admission', () => q('newstudent')),
      (Icons.group_add_outlined, 'Add Staff', 'Non-teaching staff', () => q('newstaff')),
      (Icons.notifications_active_outlined, 'Add Notice', 'Post to classes', () => q('notices')),
      (Icons.swap_horiz_outlined, 'Assign Class Teacher', 'Class → teacher map', () => q('assignct')),
      (Icons.tune_outlined, 'Form Settings', 'Custom ID-card fields', () => q('formset')),
      (Icons.share_outlined, 'Share Web App Link', 'Invite via link', () => q('sharelink')),
      (Icons.qr_code_2_outlined, 'Generate QR Code', 'With school branding', () => q('qrcode')),
      (Icons.mic_none_outlined, 'Voice Call Clip Upload', 'In-app call alert', () => q('attalerts')),
      (Icons.notifications_none_outlined, 'Attendance Alerts', 'SMS · call · summary', () => q('attalerts')),
    ];
    return Column(
      children: [
        for (var i = 0; i < acts.length; i += 2)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Row(
              children: [
                Expanded(child: _quickTile(context, acts[i])),
                if (i + 1 < acts.length) ...[
                  const SizedBox(width: 12),
                  Expanded(child: _quickTile(context, acts[i + 1])),
                ] else
                  const Spacer(),
              ],
            ),
          ),
      ],
    );
  }

  Widget _quickTile(BuildContext context, (IconData, String, String, VoidCallback) a) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: cs.surfaceContainerLow,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: a.$4,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 40, height: 40,
                decoration: BoxDecoration(
                  color: cs.primaryContainer,
                  borderRadius: BorderRadius.circular(12)),
                child: Icon(a.$1, size: 20, color: cs.onPrimaryContainer),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(a.$2,
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurface)),
                    const SizedBox(height: 2),
                    Text(a.$3,
                        style: TextStyle(
                            fontSize: M3Type.tiny,
                            color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              Icon(Icons.chevron_right, size: 18, color: cs.outline),
            ],
          ),
        ),
      ),
    );
  }

  /// Attendance this week — LIVE from GET /school/attendance-trend (day rows)
  /// + GET /attendance/summary (per-class rows for the top-3 list). An empty
  /// backend renders the honest empty state naming the endpoint — never sample
  /// bars or a fabricated %.
  Widget _attendanceWeek(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final trend = attTrend
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final top = _topClasses();
    if (trend.isEmpty && top.isEmpty) {
      return SectionCard(
        flat: true,
        children: [
          Padding(
            padding: const EdgeInsets.all(20),
            child: Row(
              children: [
                Icon(Icons.event_available_outlined, color: cs.onSurfaceVariant),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'No attendance records yet (attendance-trend returns no rows for this school).',
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
                  ),
                ),
              ],
            ),
          ),
        ],
      );
    }
    final today = _attToday;
    final total = (today?['total'] as num?)?.toInt() ?? 0;
    final present = (today?['present'] as num?)?.toInt() ?? 0;
    final pct = total == 0 ? '—' : '${(present / total * 100).round()}%';
    final maxP = trend.isEmpty
        ? 1
        : trend.fold<int>(1, (a, d) =>
            ((d['present'] as num?)?.toInt() ?? 0) > a
                ? (d['present'] as num?)!.toInt()
                : a);
    return SectionCard(
      flat: true,
      children: [
        Row(
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.primaryContainer,
                borderRadius: BorderRadius.circular(13),
              ),
              child: Icon(Icons.today, color: cs.onPrimaryContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(pct,
                      style: TextStyle(
                          fontSize: M3Type.kpiNumber,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  Text(total == 0
                      ? '—'
                      : '$present of $total present today',
                      style:
                          TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        if (trend.isNotEmpty) ...[
          const SizedBox(height: 16),
          SizedBox(
            height: 96,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                for (var i = 0; i < trend.length; i++)
                  Expanded(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        Text('${trend[i]['present'] ?? '—'}',
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                        const SizedBox(height: 4),
                        Container(
                          height: ((trend[i]['present'] as num?)?.toInt() ?? 0) / maxP * 68,
                          margin: const EdgeInsets.symmetric(horizontal: 4),
                          decoration: BoxDecoration(
                            color: (i == trend.length - 1) ? cs.primary : cs.primaryContainer,
                            borderRadius:
                                const BorderRadius.vertical(top: Radius.circular(6)),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(_dayLabel(trend[i]['date']),
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
        if (top.isNotEmpty) ...[
          const SizedBox(height: 8),
          for (final c in top)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 5),
              child: Row(
                children: [
                  SizedBox(
                      width: 40,
                      child: Text('${c['classId'] ?? c['className'] ?? '—'}',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface))),
                  Expanded(
                      child: PrProgress(value: _ratioPct(c))),
                  SizedBox(
                    width: 68,
                    child: Text('${_num(c['present'])}/${_num(c['total'])}',
                        textAlign: TextAlign.right,
                        style:
                            TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                  ),
                ],
              ),
            ),
        ],
      ],
    );
  }

  /// Top classes by attendance ratio, from the live attendance-summary rows.
  List<Map<String, dynamic>> _topClasses() {
    final c = attSummary['classes'];
    if (c is! List) return const [];
    final rows = c
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    rows.sort((a, b) => _ratio(b).compareTo(_ratio(a)));
    return rows.take(3).toList();
  }

  double _ratio(Map<String, dynamic> c) {
    final t = (c['total'] as num?)?.toInt() ?? 0;
    if (t == 0) return 0;
    return ((c['present'] as num?)?.toInt() ?? 0) / t;
  }

  double _ratioPct(Map<String, dynamic> c) => _ratio(c) * 100;

  int _num(dynamic v) => v is num ? v.toInt() : 0;

  static String _dayLabel(dynamic date) {
    final s = '$date';
    if (s.length >= 10) return s.substring(5, 10); // MM-DD
    return s.isEmpty ? '—' : s;
  }

  /// Production summary — LIVE in-production print orders from GET /client/orders
  /// ({projectName, orderNo, status}). C28: the endpoint returns NO qty/stages/
  /// progress, so those render the honest marker '—' — never a fabricated
  /// pipeline %. Empty backend renders the honest empty state.
  Widget _productionSummary(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final inProd = projects
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .where((o) {
      final s = '${o['status'] ?? ''}'.toLowerCase();
      return const {
        'queued', 'released', 'confirmed', 'printing', 'qc', 'in_production',
      }.contains(s);
    }).take(2).toList();
    if (inProd.isEmpty) {
      return SectionCard(
        flat: true,
        children: [
          Padding(
            padding: const EdgeInsets.all(20),
            child: Text(
              'No batches in production yet (client/orders returns no in-production order for this school).',
              style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
            ),
          ),
        ],
      );
    }
    return SectionCard(
      flat: true,
      children: [
        for (final o in inProd)
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: cs.primaryContainer,
                      borderRadius: BorderRadius.circular(13),
                    ),
                    child: Icon(Icons.print_outlined, color: cs.onPrimaryContainer),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${o['projectName'] ?? '—'}',
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        const SizedBox(height: 6),
                        Text('— cards · —% · ${_titleCase('${o['status'] ?? ''}')}',
                            style: TextStyle(
                                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
                ],
              ),
              Divider(height: 20, color: cs.outlineVariant),
            ],
          ),
      ],
    );
  }

  /// Notices — LIVE from GET /school/notices ({id,title,body,createdAt}).
  /// Empty backend renders the honest empty state, never sample seed notices.
  Widget _notices(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final live = notices
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    if (live.isEmpty) {
      return SectionCard(
        flat: true,
        children: [
          Padding(
            padding: const EdgeInsets.all(20),
            child: Text(
              'No notices posted yet (school/notices returns no rows for this school).',
              style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
            ),
          ),
        ],
      );
    }
    return SectionCard(
      flat: true,
      children: [
        for (var i = 0; i < live.length && i < 3; i++)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 8,
                  height: 8,
                  margin: const EdgeInsets.only(top: 6),
                  decoration: BoxDecoration(shape: BoxShape.circle, color: cs.primary),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${live[i]['title'] ?? '—'}',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text('${live[i]['body'] ?? ''}',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      Text('${live[i]['createdAt'] ?? '—'}',
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              color: cs.onSurfaceVariant.withOpacity(0.8))),
                    ],
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// BW2 `cardStage` flag of one student row (`true` only when the read says so).
bool _stageFlag(Map m, String k) {
  final s = m['cardStage'];
  return s is Map && s[k] == true;
}

/// One class's class-wise numbers. `null` = the read did not carry that stage,
/// which renders the honest `—` (never a guessed 0).
class _ClassStat {
  _ClassStat(Map<String, dynamic> c, List<Map> rows, bool known) : cls = c {
    final mine = rows
        .where((s) => '${s['classId']}' == '${c['id']}')
        .toList(growable: false);
    int? count(bool Function(Map) f) => known ? mine.where(f).length : null;
    total = count((_) => true);
    withPhoto = count((s) => _stageFlag(s, 'photoUploaded'));
    withoutPhoto = count((s) => !_stageFlag(s, 'photoUploaded'));
    incomplete = count((s) => !_stageFlag(s, 'dataComplete'));
    printing = count((s) => _stageFlag(s, 'sentForPrinting'));
    delivered = count((s) => _stageFlag(s, 'deliveredToSchool'));
  }

  final Map<String, dynamic> cls;
  late final int? total;
  late final int? withPhoto;
  late final int? withoutPhoto;
  late final int? incomplete;
  late final int? printing;
  late final int? delivered;

  String get name => '${cls['name'] ?? '—'}';
  String get scope => '${cls['classScope'] ?? ''}';
  String get label => scope.isEmpty ? name : '$name · $scope';
}

/// The prototype's class-wise summary panel (`PR_classSummary()`), with the
/// three affordances the first build was missing:
///
///   * the "Search by class name" box (`.cws-search`) — filters the live class
///     rows by class name,
///   * the 5 stage chips (`.cws-chips`): All · Complete photo · Photo pending ·
///     Incomplete data · In printing, filtering exactly like the prototype's
///     `pass()` predicate,
///   * the TOTAL row (`.cws-tr-total`) under the table: each column's sum over
///     the full school class list (the prototype's `T`), with `—` for a column
///     the read does not carry.
class _ClassSummaryTable extends StatefulWidget {
  const _ClassSummaryTable({
    required this.classes,
    required this.students,
    required this.loading,
    this.onOpenClass,
  });

  final List<dynamic> classes;
  final List<dynamic> students;
  final bool loading;
  final void Function(Map<String, dynamic> cls)? onOpenClass;

  @override
  State<_ClassSummaryTable> createState() => _ClassSummaryTableState();
}

class _ClassSummaryTableState extends State<_ClassSummaryTable> {
  final TextEditingController _search = TextEditingController();
  String _query = '';
  String _filter = 'all';

  /// Prototype chips, same ids + labels (`PR_classSummary` `chip(...)` calls).
  static const List<(String, String)> _filters = [
    ('all', 'All'),
    ('photo', 'Complete photo'),
    ('nophoto', 'Photo pending'),
    ('incomplete', 'Incomplete data'),
    ('printing', 'In printing'),
  ];

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  /// The prototype's `pass(r)` predicate, verbatim: an unknown (`—`) stage
  /// cannot satisfy a numeric condition, so it drops out of that filter.
  bool _pass(_ClassStat s) {
    switch (_filter) {
      case 'photo':
        return s.withoutPhoto == 0;
      case 'nophoto':
        return (s.withoutPhoto ?? 0) > 0;
      case 'incomplete':
        return (s.incomplete ?? 0) > 0;
      case 'printing':
        return (s.printing ?? 0) > 0;
    }
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final live = widget.classes
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    if (live.isEmpty) {
      return SectionCard(
        flat: false,
        padding: const EdgeInsets.all(20),
        children: [
          Icon(Icons.menu_book_outlined, color: cs.onSurfaceVariant),
          const SizedBox(height: 8),
          Text(
            widget.loading ? 'Loading classes…' : 'No classes yet',
            style: TextStyle(fontSize: M3Type.listTitle, color: cs.onSurface),
          ),
          const SizedBox(height: 4),
          Text(
            'Add a class from the Classes screen and it appears here.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ],
      );
    }

    final rows = widget.students.whereType<Map>().toList(growable: false);
    final known = widget.students.isNotEmpty;
    final stats = [for (final c in live) _ClassStat(c, rows, known)];

    final q = _query.trim().toLowerCase();
    final visible = stats
        .where((s) => (q.isEmpty || s.label.toLowerCase().contains(q)) && _pass(s))
        .toList(growable: false);

    /// Column sum over the FULL school class list (prototype `T`), `—` when the
    /// read carries no stage data at all.
    int? sum(int? Function(_ClassStat) f) {
      final vals = stats.map(f).whereType<int>().toList(growable: false);
      if (vals.isEmpty) return null;
      return vals.fold<int>(0, (a, b) => a + b);
    }

    const wClass = 112.0, wNum = 64.0, wAct = 52.0;

    Widget head(String t, double w, {bool left = false}) => SizedBox(
          width: w,
          child: Text(t,
              textAlign: left ? TextAlign.left : TextAlign.center,
              style: TextStyle(
                  fontSize: M3Type.tiny,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurfaceVariant)),
        );

    Widget numCell(int? v, double w, {Color? color, FontWeight? weight}) =>
        SizedBox(
          width: w,
          child: Text(v == null ? '—' : '$v',
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontSize: M3Type.small,
                  fontWeight: weight ?? FontWeight.w600,
                  color: color ??
                      (v == 0
                          ? cs.onSurfaceVariant.withOpacity(0.55)
                          : cs.onSurface))),
        );

    Widget rowFor(_ClassStat s) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(
          children: [
            SizedBox(
              width: wClass,
              child: Text(s.label,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
            numCell(s.total, wNum),
            numCell(s.withPhoto, wNum),
            numCell(s.withoutPhoto, wNum),
            numCell(s.incomplete, wNum),
            numCell(s.printing, wNum),
            numCell(s.delivered, wNum),
            SizedBox(
              width: wAct,
              child: IconButton(
                visualDensity: VisualDensity.compact,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                tooltip: 'Open ${s.name} roster',
                icon: Icon(Icons.chevron_right, size: 18, color: cs.primary),
                onPressed: widget.onOpenClass == null
                    ? null
                    : () => widget.onOpenClass!(s.cls),
              ),
            ),
          ],
        ),
      );
    }

    final totalRow = Container(
      padding: const EdgeInsets.symmetric(vertical: 6),
      decoration: BoxDecoration(
        color: cs.primaryContainer,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          SizedBox(
            width: wClass,
            child: Text('TOTAL',
                style: TextStyle(
                    fontSize: M3Type.tiny,
                    fontWeight: FontWeight.w800,
                    color: cs.onPrimaryContainer)),
          ),
          numCell(sum((s) => s.total), wNum,
              color: cs.onPrimaryContainer, weight: FontWeight.w800),
          numCell(sum((s) => s.withPhoto), wNum,
              color: cs.onPrimaryContainer, weight: FontWeight.w800),
          numCell(sum((s) => s.withoutPhoto), wNum,
              color: cs.onPrimaryContainer, weight: FontWeight.w800),
          numCell(sum((s) => s.incomplete), wNum,
              color: cs.onPrimaryContainer, weight: FontWeight.w800),
          numCell(sum((s) => s.printing), wNum,
              color: cs.onPrimaryContainer, weight: FontWeight.w800),
          numCell(sum((s) => s.delivered), wNum,
              color: cs.onPrimaryContainer, weight: FontWeight.w800),
          const SizedBox(width: wAct),
        ],
      ),
    );

    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        if (widget.students.isEmpty && !widget.loading)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Text(
              'GET /school/students returned no rows, so the stage columns show — '
              'instead of a guessed 0 (and the stage filters match nothing).',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
            ),
          ),
        TextField(
          controller: _search,
          onChanged: (v) => setState(() => _query = v),
          decoration: InputDecoration(
            hintText: 'Search by class name',
            prefixIcon: const Icon(Icons.search, size: 20),
            isDense: true,
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(999)),
            contentPadding:
                const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          ),
        ),
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final f in _filters) ...[
                ChoiceChip(
                  label: Text(f.$2),
                  selected: _filter == f.$1,
                  onSelected: (_) => setState(() => _filter = f.$1),
                ),
                const SizedBox(width: 6),
              ],
            ],
          ),
        ),
        const SizedBox(height: 4),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                head('Class', wClass, left: true),
                head('Total', wNum),
                head('With photo', wNum),
                head('Without photo', wNum),
                head('Incomplete', wNum),
                head('In printing', wNum),
                head('Delivered', wNum),
                head('Actions', wAct),
              ]),
              Divider(height: 12, color: cs.outlineVariant),
              if (visible.isEmpty)
                SizedBox(
                  width: wClass + wNum * 6 + wAct,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    child: Text('No class matches.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                            fontSize: M3Type.small,
                            color: cs.onSurfaceVariant)),
                  ),
                )
              else
                for (final s in visible) rowFor(s),
              const SizedBox(height: 4),
              totalRow,
            ],
          ),
        ),
      ],
    );
  }
}
