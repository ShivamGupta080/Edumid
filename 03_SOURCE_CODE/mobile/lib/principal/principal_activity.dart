import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// Faithful port of the prototype's **App Activity** screen
/// (`PR_screenActivity`, C59/C61 audit view).
///
/// The prototype:
///   KPIs (Events 7d · Sign-ins · Access changes) + a "Staff in-app usage
///   (last 7 days)" block + 7 filter chips (All / Sign-in / Sign-out / Access
///   changes / Approvals / Orders / Data views) + a filterable audit event list
///   (tinted icon per kind) + the C59/C61 audit-retention banner.
///
/// HONEST STATE (principal wave-2): the prototype renders `PR_AAA_EVENTS` /
/// `PR_AAA_STAFF_USAGE` sample arrays. The backend's only audit READ is
/// `GET /audit`, which is `@RequireScope('platform')` + `report.view_scoped` —
/// i.e. **Owner/super_admin only**. A Principal (`school_admin`) gets 403, and
/// there is no school-scoped audit or usage read yet. So this screen keeps the
/// prototype's layout but renders `—` KPIs and an explicit "activity not
/// tracked yet" state — never sample event rows.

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

class ActivityScreen extends StatefulWidget {
  const ActivityScreen({super.key});
  @override
  State<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends State<ActivityScreen> {
  String _filter = 'all';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        // KPI row — no school-scoped audit read exists, so every number is `—`.
        const Row(children: [
          Expanded(child: KpiTile(number: '—', label: 'Events (7d)')),
          SizedBox(width: 10),
          Expanded(child: KpiTile(number: '—', label: 'Sign-ins')),
          SizedBox(width: 10),
          Expanded(child: KpiTile(number: '—', label: 'Access changes')),
        ]),

        const SizedBox(height: 20),

        // Staff in-app usage block — the backend tracks no usage metrics.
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
              _usageMetric(cs, '—', 'Time on app'),
              _usageMetric(cs, '—', 'New records'),
              _usageMetric(cs, '—', 'Edited'),
              _usageMetric(cs, '—', 'Sent to print'),
            ]),
            const SizedBox(height: 14),
            Text(
              'Staff in-app usage is not tracked yet — the backend records no '
              'per-staff usage metrics for a school, so no rows are shown.',
              style: TextStyle(fontSize: M3Type.small, color: cs.outline),
            ),
          ],
        ),

        const SizedBox(height: 18),

        // Filter chips (prototype set)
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

        // Event list — honest empty state, never sample events.
        const PrEmpty(
          icon: Icons.timeline_outlined,
          title: 'Activity not tracked yet',
          sub: 'The backend has no school-scoped audit read — GET /audit is '
              'platform (Owner) scope only. Sign-in, sign-out, access and order '
              'actions are still written to the audit trail server-side, but '
              'this screen cannot list them yet.',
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
}
