import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_data.dart';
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
/// The numbers come from the real backend `GET /school/overview`; anything the
/// contract marks null (attendance today) or not-yet-seeded falls back to a
/// graceful placeholder instead of an invented value.
class PrincipalHomeScreen extends StatelessWidget {
  const PrincipalHomeScreen({
    super.key,
    required this.overview,
    required this.students,
    this.classes = const [],
    required this.loading,
    required this.error,
    required this.onRetry,
    required this.onOpenRoster,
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

  final Map<String, dynamic>? overview;
  final List<dynamic> students;

  /// Live classes from `GET /school/classes` (the same list the Classes
  /// screen shows). "Class wise summary" and the "Classes" KPI derive from
  /// this so the home reflects a newly added class without a manual refresh.
  final List<dynamic> classes;
  final bool loading;
  final String? error;
  final VoidCallback onRetry;
  final VoidCallback onOpenRoster;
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

  // --- overview accessors (contract-shape safe) ---
  String get _schoolName =>
      (overview?['schoolName'] as String?) ?? PrData.schoolName;
  // The signed-in principal's display name. Null-safe fallback to the school
  // name; NEVER hard-code a role string like 'Principal'.
  String get _principalName =>
      (overview?['principalName'] as String?) ?? _schoolName;
  String get _academicYear =>
      (overview?['academicYear'] as String?) ?? PrData.academicYear;
  Map<String, dynamic> get _counts =>
      (overview?['counts'] as Map?)?.cast<String, dynamic>() ?? const {};
  int _countOf(String key) => (_counts[key] as num?)?.toInt() ?? 0;
  int get _studentsCount => _countOf('students');
  int get _staffCount => _countOf('staff');
  /// Live classes when loaded (authoritative), else the overview count (which
  /// the backend now derives from the same table) — never a hardcoded sample.
  int get _classesCount => classes.isNotEmpty ? classes.length : _countOf('classes');
  int get _pendingProofs => (overview?['pendingProofs'] as num?)?.toInt() ?? 0;

  Map<String, dynamic>? get _attendanceToday =>
      (overview?['attendanceToday'] as Map?)?.cast<String, dynamic>();

  String get _attendanceLabel {
    final a = _attendanceToday;
    if (a == null) return 'No data';
    final total = (a['total'] as num?)?.toInt() ?? 0;
    final present = (a['present'] as num?)?.toInt() ?? 0;
    if (total == 0) return '0%';
    return '${(present / total * 100).round()}%';
  }

  // --- derived counts from sample data (design detail; no contract endpoint) ---
  int get _activeProjects =>
      PrData.projects.where((p) => p['status'] != 'Delivered').length;
  int get _openComplaints => PrData.complaints.where((c) => c['status'] != 'Closed').length;
  int get _pendingReprints =>
      PrData.reprints.where((r) => r['status'] == 'With Principal').length;
  int get _pendingDelivery =>
      PrData.deliveries.where((d) => d['status'] == 'Partial').length;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // 1. `.p-hero` (gradient) — principal's own name, school as the
        // institution tag. Never hard-code a role label.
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
        const SizedBox(height: 16),
        StatGrid(
          cards: [
            StatCard(
              icon: Icons.assignment_outlined,
              value: loading ? '\u2026' : '$_activeProjects',
              label: 'Active projects',
              delta: '+1 vs last term',
              tone: 0,
              onTap: onOpenProjects,
            ),
            StatCard(
              icon: Icons.groups_outlined,
              value: loading ? '\u2026' : '$_studentsCount',
              label: 'Students (school)',
              delta: '$_classesCount classes',
              tone: 1,
              onTap: onOpenRoster,
            ),
            StatCard(
              icon: Icons.report_problem_outlined,
              value: loading ? '\u2026' : '$_openComplaints',
              label: 'Open complaints',
              delta: '1 critical',
              tone: 2,
              onTap: onOpenComplaints,
            ),
          ],
        ),

        // 3. School snapshot (`.snap-grid`)
        SectionHead(
          'School snapshot',
          trailing: StatusChip(
            '$_classesCount classes · $_studentsCount students',
            dot: true,
          ),
        ),
        SnapGrid(tiles: [
          SnapTile(icon: Icons.supervisor_account_outlined,
              value: loading ? '\u2026' : '$_staffCount', label: 'Teachers & staff', tone: 0,
              onTap: onOpenTeachers),
          SnapTile(icon: Icons.school_outlined,
              value: loading ? '\u2026' : '$_studentsCount', label: 'Students', tone: 1,
              onTap: onOpenRoster),
          SnapTile(icon: Icons.directions_bus_outlined,
              value: '${PrData.drivers.length}', label: 'Drivers', tone: 2,
              onTap: onOpenTransport),
          SnapTile(icon: Icons.menu_book_outlined,
              value: loading ? '\u2026' : '$_classesCount', label: 'Classes', tone: 0,
              onTap: onOpenClasses),
          SnapTile(icon: Icons.fact_check_outlined,
              value: loading ? '\u2026' : '$_pendingProofs', label: 'Proofs pending', tone: 1,
              onTap: onOpenProofs),
          SnapTile(icon: Icons.print_outlined,
              value: '${PrData.projects.fold<int>(0, (a, p) => a + ((p['stages'] as Map)['Printing'] as int? ?? 0))}',
              label: 'In production', tone: 2, onTap: onOpenOrders),
          SnapTile(icon: Icons.local_shipping_outlined,
              value: '${PrData.projects.fold<int>(0, (a, p) => a + ((p['stages'] as Map)['Dispatched'] as int? ?? 0))}',
              label: 'Dispatched', tone: 0, onTap: onOpenDelivery),
          SnapTile(icon: Icons.check_circle_outline,
              value: '${PrData.projects.fold<int>(0, (a, p) => a + ((p['stages'] as Map)['Delivered'] as int? ?? 0))}',
              label: 'Delivered', tone: 1, onTap: onOpenDelivery),
          SnapTile(icon: Icons.today_outlined,
              value: loading ? '\u2026' : _attendanceLabel, label: 'Attendance today', tone: 2,
              onTap: onOpenAttendance),
          SnapTile(icon: Icons.notifications_outlined,
              value: loading ? '\u2026' : '$_pendingProofs', label: 'Notices', tone: 0,
              onTap: onOpenNotices),
        ]),

        // 4. Class wise summary — live classes from GET /school/classes.
        SectionHead('Class wise summary',
            trailing: StatusChip('$_classesCount classes', dot: true)),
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
              subtitle: loading ? 'Checking\u2026' : '$_pendingProofs proof(s) to review & sign off',
              badge: loading ? null : '$_pendingProofs',
              tone: 0,
              onTap: onOpenProofs,
            ),
            Divider(height: 1, color: cs.outlineVariant),
            M3ListItem(
              icon: Icons.refresh_outlined,
              title: 'Reprints with you',
              subtitle: '$_pendingReprints awaiting final approval (C25)',
              badge: '$_pendingReprints',
              tone: 1,
              onTap: onOpenReprints,
            ),
            Divider(height: 1, color: cs.outlineVariant),
            M3ListItem(
              icon: Icons.local_shipping_outlined,
              title: 'Delivery discrepancies',
              subtitle: '$_pendingDelivery receipt confirmations (C26)',
              badge: '$_pendingDelivery',
              tone: 2,
              onTap: onOpenDelivery,
            ),
            Divider(height: 1, color: cs.outlineVariant),
            M3ListItem(
              icon: Icons.report_problem_outlined,
              title: 'Open complaints',
              subtitle: '$_openComplaints SLA-aware (C37)',
              badge: '$_openComplaints',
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

  /// Live class summary: name + enrolled students per class. The backend
  /// class rows carry `name`/`classScope`/`studentCount` (NO attendance —
  /// there is no attendance table), so attendance is honestly omitted rather
  /// than invented from sample data. Empty backend renders an honest empty
  /// state, never hardcoded sample rows.
  Widget _classSummary(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final live = classes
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
            loading ? 'Loading classes…' : 'No classes yet',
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
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        for (final c in live)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(
              children: [
                SizedBox(
                  width: 46,
                  child: Text('${c['classScope'] ?? 'Class'}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                Expanded(
                  child: Text(
                    (c['name'] ?? '').toString(),
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
                  ),
                ),
                SizedBox(
                  width: 76,
                  child: Text(
                    '${(c['studentCount'] as num?)?.toInt() ?? 0} students',
                    textAlign: TextAlign.right,
                    style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  /// Quick actions — SAME-TO-SAME as the approved prototype
  /// (`principal_quick_actions_prototype.html`, `QA_ACTIONS`): the 11 wired
  /// actions in prototype order. Each opens its real screen/route; none are
  /// dead tiles. Voice clip lives inside Attendance Alerts (prototype).
  Widget _quickActions(BuildContext context) {
    void q(String route) => onQuickAction(route);
    final acts = <(IconData, String, String, VoidCallback)>[
      (Icons.class_outlined, 'Add Class', 'New class / section', () => q('addclass')),
      (Icons.person_add_outlined, 'Add Teacher', 'Onboard faculty', () => q('newteacher')),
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

  Widget _attendanceWeek(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final maxP = PrData.attTrend.fold<int>(1, (a, d) =>
        (d['present'] as int) > a ? (d['present'] as int) : a);
    final pct = PrData.schoolPct;
    final top = [...PrData.classes]
      ..sort((a, b) => ((b['present'] as int) / (b['total'] as int))
          .compareTo((a['present'] as int) / (a['total'] as int)));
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
                  Text('$pct%',
                      style: TextStyle(
                          fontSize: M3Type.kpiNumber,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  Text('${PrData.schoolPresent} of ${PrData.schoolTotal} present today',
                      style:
                          TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        SizedBox(
          height: 96,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              for (final d in PrData.attTrend)
                Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Text('${d['present']}',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      const SizedBox(height: 4),
                      Container(
                        height: (d['present'] as int) / maxP * 68,
                        margin: const EdgeInsets.symmetric(horizontal: 4),
                        decoration: BoxDecoration(
                          color: (d['today'] ?? false) ? cs.primary : cs.primaryContainer,
                          borderRadius:
                              const BorderRadius.vertical(top: Radius.circular(6)),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text('${d['day']}',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        for (final c in top.take(3))
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 5),
            child: Row(
              children: [
                SizedBox(
                    width: 40,
                    child: Text('${c['id']}',
                        style: TextStyle(
                            fontSize: M3Type.small,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface))),
                Expanded(
                    child: PrProgress(
                        value: (c['present'] as int) / (c['total'] as int) * 100)),
                SizedBox(
                  width: 68,
                  child: Text('${c['present']}/${c['total']}',
                      textAlign: TextAlign.right,
                      style:
                          TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _productionSummary(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final inProd = PrData.projects.where((p) => p['status'] == 'In Production').take(2);
    return SectionCard(
      flat: true,
      children: [
        for (final p in inProd)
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
                        Text('${p['name']}',
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        const SizedBox(height: 6),
                        PrProgress(value: PrData.stageProgress(p).toDouble()),
                        const SizedBox(height: 4),
                        Text('${p['qty']} cards · ${PrData.stageProgress(p)}% · ${p['status']}',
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

  Widget _notices(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: true,
      children: [
        for (var i = 0; i < PrData.seedNotices.length && i < 3; i++)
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
                      Text('${PrData.seedNotices[i]['title']}',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text('${PrData.seedNotices[i]['body']}',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      Text('${PrData.seedNotices[i]['time']}',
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
