/// Super Principal operations screens (batch 2) — scope-aware, demo data.
library;

import 'package:flutter/material.dart';

import 'sp_data.dart';

/// Shared scoped list screen: a title + one tile per campus in scope, with a
/// scope-derived subtitle (never a hand-maintained master field).
class SpListScreen extends StatelessWidget {
  const SpListScreen({
    super.key,
    required this.title,
    required this.icon,
    required this.agg,
    required this.subtitleFor,
  });

  final String title;
  final IconData icon;
  final SpAggregates agg;
  final String Function(SpCampus c) subtitleFor;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text(title, style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        for (final c in agg.scoped)
          Card(
            child: ListTile(
              leading: Icon(icon, color: theme.colorScheme.primary),
              title: Text(c.name),
              subtitle: Text(subtitleFor(c)),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
      ],
    );
  }
}

/// Student data management (scope-aware, demo).
class SpDataScreen extends StatelessWidget {
  const SpDataScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Student Data',
        icon: Icons.folder,
        agg: agg,
        subtitleFor: (c) => '${c.students} students · '
            '${c.students ~/ 25} pending corrections (demo)',
      );
}

/// Class/section roster (scope-aware, demo).
class SpClassesScreen extends StatelessWidget {
  const SpClassesScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Classes',
        icon: Icons.class_,
        agg: agg,
        subtitleFor: (c) => '${c.classes} classes · '
            '${(c.students / c.classes).toStringAsFixed(1)} avg per class',
      );
}

/// Teacher roster (scope-aware, demo).
class SpTeachersScreen extends StatelessWidget {
  const SpTeachersScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Teachers',
        icon: Icons.groups,
        agg: agg,
        subtitleFor: (c) => '${c.teachers} teachers · '
            '${c.classes} class sections (demo)',
      );
}

/// Staff roster (scope-aware, demo).
class SpStaffScreen extends StatelessWidget {
  const SpStaffScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Staff',
        icon: Icons.badge,
        agg: agg,
        subtitleFor: (c) => '${c.staff} staff members · '
            '${(c.staff ~/ 2)} on duty today (demo)',
      );
}

/// Transport routes (scope-aware, demo).
class SpTransportScreen extends StatelessWidget {
  const SpTransportScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Transport',
        icon: Icons.directions_bus,
        agg: agg,
        subtitleFor: (c) => '${(c.students ~/ 40) + 2} routes · '
            '${(c.students ~/ 8)} boarders (demo)',
      );
}

/// ID card orders funnel (scope-aware, demo).
class SpOrdersScreen extends StatelessWidget {
  const SpOrdersScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Orders', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        for (final c in agg.scoped)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(c.name, style: theme.textTheme.titleMedium),
                  const SizedBox(height: 8),
                  LinearProgressIndicator(
                    value: 0.7,
                    minHeight: 6,
                    borderRadius: BorderRadius.circular(3),
                  ),
                  const SizedBox(height: 6),
                  Text(
                      'Demo · ${c.students} orders · 70% in production · '
                      '${c.students ~/ 10} delivered this week',
                      style: theme.textTheme.bodySmall),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// Delivery tracking (scope-aware, demo).
class SpDeliveryScreen extends StatelessWidget {
  const SpDeliveryScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Delivery',
        icon: Icons.local_shipping,
        agg: agg,
        subtitleFor: (c) =>
            '${c.students ~/ 20} in transit · ${c.students ~/ 15} delivered (demo)',
      );
}

/// Reprint requests (scope-aware, demo).
class SpReprintsScreen extends StatelessWidget {
  const SpReprintsScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Reprints',
        icon: Icons.content_copy,
        agg: agg,
        subtitleFor: (c) => '${c.students ~/ 30} reprint requests · '
            '${c.students ~/ 60} approved (demo)',
      );
}

/// Complaints inbox (scope-aware, demo).
class SpComplaintsScreen extends StatelessWidget {
  const SpComplaintsScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Complaints',
        icon: Icons.report,
        agg: agg,
        subtitleFor: (c) => '${c.students ~/ 50} open · '
            '${c.students ~/ 25} resolved this week (demo)',
      );
}

/// Notices / announcements (scope-aware, demo).
class SpNoticesScreen extends StatelessWidget {
  const SpNoticesScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Notices',
        icon: Icons.campaign,
        agg: agg,
        subtitleFor: (c) =>
            '${c.classes ~/ 4} active · ${c.classes ~/ 3} published (demo)',
      );
}

/// Reports dashboard (scope-aware, demo).
class SpReportsScreen extends StatelessWidget {
  const SpReportsScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Reports', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        for (final c in agg.scoped)
          Card(
            child: ListTile(
              leading: Icon(Icons.bar_chart, color: theme.colorScheme.primary),
              title: Text(c.name),
              subtitle: Text('Attendance ${c.attendancePct.toStringAsFixed(1)}% · '
                  '${c.students} students (demo)'),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
      ],
    );
  }
}

/// Settings (scope-aware demo list).
class SpSettingsScreen extends StatelessWidget {
  const SpSettingsScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Settings',
        icon: Icons.settings,
        agg: agg,
        subtitleFor: (c) => '${c.code} · ${c.principal} (demo)',
      );
}
