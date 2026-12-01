/// Super Principal screen set (foundation). Every screen derives its numbers
/// from the current scope via [SpAggregates] — never a base single-unit array.
library;

import 'package:flutter/material.dart';

import 'sp_data.dart';

/// Shared stat card for the dashboard.
class SpStatCard extends StatelessWidget {
  const SpStatCard({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
  });
  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: scheme.primary),
            const SizedBox(height: 6),
            Text(value,
                style: const TextStyle(
                    fontSize: 20, fontWeight: FontWeight.bold)),
            const SizedBox(height: 2),
            Text(label,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}

/// Dashboard: consolidated KPIs (scoped) + per-campus cards.
class SpDashboardScreen extends StatelessWidget {
  const SpDashboardScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Overview', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 1.4,
          children: [
            SpStatCard(
                icon: Icons.school, label: 'Students', value: '${agg.totalStudents}'),
            SpStatCard(
                icon: Icons.groups, label: 'Teachers', value: '${agg.totalTeachers}'),
            SpStatCard(
                icon: Icons.class_, label: 'Classes', value: '${agg.totalClasses}'),
            SpStatCard(
                icon: Icons.badge, label: 'Staff', value: '${agg.totalStaff}'),
          ],
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Icon(Icons.fact_check, color: theme.colorScheme.primary),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Attendance today',
                          style: theme.textTheme.titleSmall),
                      Text(
                          '${agg.presentToday} of ${agg.totalStudents} present'
                          ' (${agg.attendancePct.toStringAsFixed(1)}%)',
                          style: theme.textTheme.bodyMedium),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Text('Campuses in scope', style: theme.textTheme.titleMedium),
        const SizedBox(height: 8),
        for (final c in agg.scoped)
          Card(
            child: ListTile(
              leading: const Icon(Icons.apartment),
              title: Text(c.name),
              subtitle: Text('${c.code} · ${c.students} students · '
                  '${c.attendancePct.toStringAsFixed(0)}% present'),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
      ],
    );
  }
}

/// Campus list (scoped) — the oversight roster.
class SpCampusesScreen extends StatelessWidget {
  const SpCampusesScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Campuses', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        for (final c in agg.scoped)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(c.name, style: theme.textTheme.titleMedium),
                      ),
                      Chip(
                        label: Text(c.code),
                        visualDensity: VisualDensity.compact,
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text('Principal: ${c.principal}',
                      style: theme.textTheme.bodyMedium),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 12,
                    runSpacing: 4,
                    children: [
                      _kv(context, 'Students', '${c.students}'),
                      _kv(context, 'Classes', '${c.classes}'),
                      _kv(context, 'Teachers', '${c.teachers}'),
                      _kv(context, 'Staff', '${c.staff}'),
                      _kv(context, 'Present', '${c.attendanceToday}'),
                    ],
                  ),
                ],
              ),
            ),
          ),
        if (agg.scoped.isEmpty)
          const Padding(
            padding: EdgeInsets.all(16),
            child: Text('No campuses in the current scope.'),
          ),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v) => Text('$k: $v',
      style: Theme.of(context).textTheme.bodySmall);
}

/// Attendance monitor (scoped): today's present per campus.
class SpAttendanceScreen extends StatelessWidget {
  const SpAttendanceScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Attendance', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Today', style: theme.textTheme.titleSmall),
                const SizedBox(height: 6),
                LinearProgressIndicator(
                  value: agg.attendancePct / 100,
                  minHeight: 8,
                  borderRadius: BorderRadius.circular(4),
                ),
                const SizedBox(height: 6),
                Text(
                    '${agg.presentToday}/${agg.totalStudents} present'
                    ' (${agg.attendancePct.toStringAsFixed(1)}%)',
                    style: theme.textTheme.bodyMedium),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        for (final c in agg.scoped)
          ListTile(
            leading: const Icon(Icons.fact_check),
            title: Text(c.name),
            subtitle: Text('${c.attendanceToday}/${c.students} present'
                ' · ${c.attendancePct.toStringAsFixed(0)}%'),
            trailing: Text('${c.attendancePct.toStringAsFixed(0)}%',
                style: TextStyle(
                    fontWeight: FontWeight.bold,
                    color: c.attendancePct >= 90
                        ? Colors.green
                        : theme.colorScheme.error)),
          ),
      ],
    );
  }
}

/// Proofs queue (scoped): demo pending/approved proof counts per campus.
class SpProofsScreen extends StatelessWidget {
  const SpProofsScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Proof Approvals', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        for (final c in agg.scoped)
          Card(
            child: ListTile(
              leading: const Icon(Icons.verified_user),
              title: Text(c.name),
              subtitle: Text('Demo · ${c.students ~/ 40} pending · '
                  '${c.students ~/ 20} approved this week'),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
      ],
    );
  }
}

/// Profile: identity + scope switch.
class SpProfileScreen extends StatelessWidget {
  const SpProfileScreen({
    super.key,
    required this.scope,
    required this.onSelectScope,
  });
  final SpScope scope;
  final VoidCallback onSelectScope;

  @override
  Widget build(BuildContext context) {
    final scopeLabel =
        scope.isAll ? 'All campuses' : (scope.isSingle ? scope.value : '—');
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Card(
          child: ListTile(
            leading: const CircleAvatar(child: Icon(Icons.person)),
            title: const Text('Super Principal'),
            subtitle: Text('Scope: $scopeLabel'),
          ),
        ),
        const SizedBox(height: 8),
        Card(
          child: ListTile(
            leading: const Icon(Icons.swap_horiz),
            title: const Text('Change campus scope'),
            subtitle: const Text('Switch between consolidated and one campus'),
            onTap: onSelectScope,
          ),
        ),
        const SizedBox(height: 12),
        const Center(
          child: Text('Powered by EdumID',
              style: TextStyle(fontWeight: FontWeight.bold)),
        ),
      ],
    );
  }
}

/// Clearly-marked demo placeholder for a screen not yet ported.
class SpPlaceholderScreen extends StatelessWidget {
  const SpPlaceholderScreen({super.key, required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.construction, size: 48, color: theme.colorScheme.primary),
            const SizedBox(height: 12),
            Text(title, style: theme.textTheme.titleMedium),
            const SizedBox(height: 6),
            Text('Demo · this screen ports in a later pass.',
                style: theme.textTheme.bodySmall, textAlign: TextAlign.center),
          ],
        ),
      ),
    );
  }
}
