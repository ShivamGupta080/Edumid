import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';

/// Faithful port of the prototype's **App Activity** screen
/// (`PR_screenActivity`, C59/C61 audit view).
///
/// The prototype:
///   KPIs (Events 7d · Sign-ins · Access changes) + a "Staff in-app usage
///   (last 7 days)" block + 7 filter chips (All / Sign-in / Sign-out / Access
///   changes / Approvals / Orders / Data views) + a filterable audit event list
///   (tinted icon per kind) + the C59/C61 audit-retention banner.
///
/// The prototype renders this screen from its `PR_AAA_EVENTS` /
/// `PR_AAA_STAFF_USAGE` sample arrays (it labels the usage block "mock data for
/// the design prototype"). The backend `audit_events` are currently project/
/// platform-scoped (no client-scoped events for a school), so this port renders
/// the same faithful sample data. Data model for a school-scoped live audit is
/// a separate backend task.

// ─── prototype `PR_AAA_EVENTS` ───────────────────────────────────────────────
const List<({String t, String who, String act, String kind, String detail})>
    _events = [
  (t: 'Today 09:12', who: 'Dr. Rajesh Khanna', act: 'Restricted Meena Joshi (TCH-0103)', kind: 'restrict', detail: 'Session revoked · reason: under review'),
  (t: 'Today 08:47', who: 'Anita Desai', act: 'Signed in', kind: 'login', detail: 'Android 14 · Redmi · Noida'),
  (t: 'Today 08:30', who: 'Dr. Rajesh Khanna', act: 'Approved Order Request OR-118', kind: 'approve', detail: '40 PVC cards · routed to PO'),
  (t: 'Yesterday 17:52', who: 'Suresh Kumar', act: 'Placed Purchase Order PO-2041', kind: 'order', detail: '250 cards + 250 lanyards'),
  (t: 'Yesterday 16:10', who: 'Farhan Ali', act: 'Signed in', kind: 'login', detail: 'Android 13 · Realme · Noida'),
  (t: 'Yesterday 15:04', who: 'Dr. Rajesh Khanna', act: 'Signed out', kind: 'logout', detail: '365-day persistent login revoked (C61)'),
  (t: 'Yesterday 11:20', who: 'Vikram Joshi', act: 'Viewed student roster', kind: 'view', detail: 'Class 9-B · 36 records'),
  (t: '22 Nov 2026', who: 'Dr. Rajesh Khanna', act: 'Deactivated Geeta Sharma (STF-0206)', kind: 'restrict', detail: 'Access removed immediately (C62)'),
];

// ─── prototype `PR_AAA_STAFF_USAGE` ──────────────────────────────────────────
const List<({String name, String empID, String role, int mins, int newRec, int editedRec, int forPrint, String lastSeen})>
    _usage = [
  (name: 'Meera Pillai', empID: 'TCH-0104', role: 'Teacher', mins: 410, newRec: 22, editedRec: 14, forPrint: 19, lastSeen: 'Today 11:15'),
  (name: 'Anita Desai', empID: 'TCH-0091', role: 'Teacher', mins: 260, newRec: 12, editedRec: 5, forPrint: 8, lastSeen: 'Today 10:42'),
  (name: 'Sunita Rao', empID: 'TCH-0112', role: 'Teacher', mins: 180, newRec: 9, editedRec: 7, forPrint: 6, lastSeen: 'Today 08:12'),
  (name: 'Vikram Joshi', empID: 'TCH-0078', role: 'Teacher', mins: 95, newRec: 4, editedRec: 9, forPrint: 3, lastSeen: 'Today 09:58'),
  (name: 'Farhan Ali', empID: 'TCH-0066', role: 'Teacher', mins: 40, newRec: 1, editedRec: 2, forPrint: 0, lastSeen: 'Yesterday 18:30'),
];

/// prototype `PR_AAA_A_FILTERS`
const List<({String id, String label})> _filters = [
  (id: 'all', label: 'All'),
  (id: 'login', label: 'Sign-in'),
  (id: 'logout', label: 'Sign-out'),
  (id: 'restrict', label: 'Access changes'),
  (id: 'approve', label: 'Approvals'),
  (id: 'order', label: 'Orders'),
  (id: 'view', label: 'Data views'),
];

String _fmtMins(int m) {
  final h = m ~/ 60, r = m % 60;
  return h > 0 ? (r > 0 ? '${h}h ${r}m' : '${h}h') : '${r}m';
}

IconData _evIcon(String k) => switch (k) {
      'login' => Icons.person_outline,
      'logout' => Icons.logout,
      'restrict' => Icons.block,
      'approve' => Icons.check_circle_outline,
      'order' => Icons.receipt_long,
      _ => Icons.visibility_outlined,
    };

/// Event-row tint: restrict → error container, approve → tertiary (success
/// stand-in), else secondary container. Matches the prototype's kind tint.
(Color bg, Color fg) _kindTint(String k, ColorScheme cs) => switch (k) {
      'restrict' => (cs.errorContainer, cs.onErrorContainer),
      'approve' => (cs.tertiaryContainer, cs.onTertiaryContainer),
      _ => (cs.secondaryContainer, cs.onSecondaryContainer),
    };

class ActivityScreen extends StatefulWidget {
  const ActivityScreen({super.key});
  @override
  State<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends State<ActivityScreen> {
  String _filter = 'all';

  List<({String t, String who, String act, String kind, String detail})>
      get _filtered => _filter == 'all'
          ? _events
          : _events.where((e) => e.kind == _filter).toList();

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final nSignin = _events.where((e) => e.kind == 'login').length;
    final nRestrict = _events.where((e) => e.kind == 'restrict').length;
    final totMins = _usage.fold<int>(0, (a, u) => a + u.mins);
    final totNew = _usage.fold<int>(0, (a, u) => a + u.newRec);
    final totEdited = _usage.fold<int>(0, (a, u) => a + u.editedRec);
    final totPrint = _usage.fold<int>(0, (a, u) => a + u.forPrint);

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        // KPI row
        Row(children: [
          Expanded(
              child: KpiTile(number: '${_events.length}', label: 'Events (7d)')),
          const SizedBox(width: 10),
          Expanded(
              child: KpiTile(number: '$nSignin', label: 'Sign-ins')),
          const SizedBox(width: 10),
          Expanded(
              child: KpiTile(number: '$nRestrict', label: 'Access changes')),
        ]),

        const SizedBox(height: 20),

        // Staff in-app usage block
        SectionCard(
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Text('Staff in-app usage',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                Text('Last 7 days',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
            const SizedBox(height: 12),
            Row(children: [
              _usageMetric(cs, _fmtMins(totMins), 'Time on app'),
              _usageMetric(cs, '$totNew', 'New records'),
              _usageMetric(cs, '$totEdited', 'Edited'),
              _usageMetric(cs, '$totPrint', 'Sent to print'),
            ]),
            const SizedBox(height: 14),
            for (final u in _usage)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 7),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      radius: 16,
                      backgroundColor: cs.primaryContainer,
                      child: Text(m3Initials(u.name),
                          style: TextStyle(
                              fontSize: 12, color: cs.onPrimaryContainer)),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(u.name,
                              style: TextStyle(
                                  fontSize: M3Type.listTitle,
                                  fontWeight: FontWeight.w600,
                                  color: cs.onSurface)),
                          const SizedBox(height: 2),
                          Text(
                              '${u.role} · ${u.empID} · ${u.lastSeen}',
                              style: TextStyle(
                                  fontSize: M3Type.small,
                                  color: cs.onSurfaceVariant)),
                          const SizedBox(height: 5),
                          Row(children: [
                            _usageChip(cs, '+${u.newRec} new'),
                            const SizedBox(width: 6),
                            _usageChip(cs, '${u.editedRec} edited'),
                            const SizedBox(width: 6),
                            _usageChip(cs, '${u.forPrint} to print'),
                          ]),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(_fmtMins(u.mins),
                        style: TextStyle(
                            fontSize: M3Type.small,
                            color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            const SizedBox(height: 6),
            Text(
              'Time-on-app and record counts per staff member · mock data for the design prototype.',
              style: TextStyle(fontSize: M3Type.small, color: cs.outline),
            ),
          ],
        ),

        const SizedBox(height: 18),

        // Filter chips
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final f in _filters)
              _filterChip(cs, f.label, _filter == f.id,
                  () => setState(() => _filter = f.id)),
          ],
        ),

        const SizedBox(height: 12),

        // Event list
        SectionCard(
          children: [
            for (final e in _filtered)
              _eventRow(cs, e),
          ],
        ),

        const SizedBox(height: 14),

        // C59/C61 audit banner
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHigh,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.info_outline, color: cs.primary, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  'C59 · C61: Sign-in, sign-out, access changes, approvals and '
                  'order actions are audited with actor, role, timestamp and '
                  'device. Audit records are retained and cannot be edited.',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _usageMetric(ColorScheme cs, String n, String label) => Expanded(
        child: Column(
          children: [
            Text(n,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            const SizedBox(height: 2),
            Text(label,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: 10.5, color: cs.onSurfaceVariant)),
          ],
        ),
      );

  Widget _usageChip(ColorScheme cs, String text) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
          color: cs.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(text,
            style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
      );

  Widget _filterChip(ColorScheme cs, String label, bool selected,
          VoidCallback onTap) =>
      M3Pressable(
        pressedScale: 0.97,
        radius: 999,
        child: Material(
          color: selected ? cs.primary : cs.surfaceContainerHigh,
          shape: const StadiumBorder(),
          child: InkWell(
            onTap: onTap,
            customBorder: const StadiumBorder(),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              child: Text(label,
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w500,
                      color: selected ? cs.onPrimary : cs.onSurfaceVariant)),
            ),
          ),
        ),
      );

  Widget _eventRow(ColorScheme cs,
          ({String t, String who, String act, String kind, String detail}) e) =>
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: _kindTint(e.kind, cs).$1,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(_evIcon(e.kind),
                  size: 20, color: _kindTint(e.kind, cs).$2),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(e.act,
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  const SizedBox(height: 2),
                  Text('${e.who} · ${e.detail}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Text(e.t,
                textAlign: TextAlign.right,
                style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
          ],
        ),
      );
}
