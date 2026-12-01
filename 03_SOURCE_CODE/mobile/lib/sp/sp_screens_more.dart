/// Super Principal remaining screens (batch 3) — scope-aware, demo data.
library;

import 'package:flutter/material.dart';

import 'sp_data.dart';
import 'sp_screens_ops.dart' show SpListScreen;

/// Campus detail — one campus in depth (scope-aware, demo).
class SpCampusDetailScreen extends StatelessWidget {
  const SpCampusDetailScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final c = agg.scoped.firstOrNull;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text(c?.name ?? 'No campus in scope', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Principal: ${c?.principal ?? '—'}',
                    style: theme.textTheme.titleMedium),
                const SizedBox(height: 6),
                Text(
                    'Demo · ${c?.students ?? 0} students · ${c?.classes ?? 0} classes · '
                    '${c?.attendancePct.toStringAsFixed(1) ?? '0'}% present today',
                    style: theme.textTheme.bodyMedium),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// ID card projects (scope-aware, demo).
class SpProjectsScreen extends StatelessWidget {
  const SpProjectsScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Projects',
        icon: Icons.folder_open,
        agg: agg,
        subtitleFor: (c) => '${c.students ~/ 20} active projects (demo)',
      );
}

/// Design Studio (scope-aware, demo).
class SpStudioScreen extends StatelessWidget {
  const SpStudioScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Design Studio',
        icon: Icons.palette,
        agg: agg,
        subtitleFor: (c) => '${c.classes ~/ 3} templates · '
            '${c.students ~/ 40} in edit (demo)',
      );
}

/// Data home (scope-aware, demo).
class SpDataHomeScreen extends StatelessWidget {
  const SpDataHomeScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Data',
        icon: Icons.storage,
        agg: agg,
        subtitleFor: (c) => '${c.students} records · '
            '${c.students ~/ 50} pending review (demo)',
      );
}

/// Student detail (scope-aware, demo).
class SpStudentScreen extends StatelessWidget {
  const SpStudentScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Student',
        icon: Icons.person,
        agg: agg,
        subtitleFor: (c) => '${c.students} enrolled · '
            '${(c.students * 0.48).round()} girls · ${(c.students * 0.52).round()} boys (demo)',
      );
}

/// Attendance detail drill-down (scope-aware, demo).
class SpAttDetailScreen extends StatelessWidget {
  const SpAttDetailScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Attendance Detail',
        icon: Icons.fact_check,
        agg: agg,
        subtitleFor: (c) => '${c.attendanceToday}/${c.students} present today · '
            '${c.attendancePct.toStringAsFixed(1)}% (demo)',
      );
}

/// Form set builder (demo form).
class SpFormsetScreen extends StatelessWidget {
  const SpFormsetScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => _DemoFormScreen(
        title: 'Form Set',
        icon: Icons.article,
        agg: agg,
        fields: const ['Student name', 'Class', 'Section', 'Roll no'],
        submitLabel: 'Save form set',
      );
}

/// Products catalog (scope-aware, demo).
class SpProductsScreen extends StatelessWidget {
  const SpProductsScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Products',
        icon: Icons.inventory_2,
        agg: agg,
        subtitleFor: (c) => '${(c.students ~/ 10) + 4} SKUs · '
            '${c.students ~/ 12} in stock (demo)',
      );
}

/// Product detail (scope-aware, demo).
class SpProductScreen extends StatelessWidget {
  const SpProductScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Product', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Text(
                'Demo · ID card · ₹110 · Active in ${agg.scoped.length} campus(es)',
                style: theme.textTheme.bodyMedium),
          ),
        ),
      ],
    );
  }
}

/// Product updates feed (scope-aware, demo).
class SpPUpdatesScreen extends StatelessWidget {
  const SpPUpdatesScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Product Updates',
        icon: Icons.new_releases,
        agg: agg,
        subtitleFor: (c) => '${c.students ~/ 35} updates this month (demo)',
      );
}

/// Social feed (scope-aware, demo).
class SpSocialScreen extends StatelessWidget {
  const SpSocialScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Social',
        icon: Icons.share,
        agg: agg,
        subtitleFor: (c) => '${c.classes ~/ 2} posts · '
            '${c.students ~/ 10} engagements (demo)',
      );
}

/// Access control (scope-aware, demo).
class SpAccessScreen extends StatelessWidget {
  const SpAccessScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Access',
        icon: Icons.admin_panel_settings,
        agg: agg,
        subtitleFor: (c) => '${(c.teachers + c.staff) ~/ 3} roles · '
            '${c.staff ~/ 2} pending (demo)',
      );
}

/// Activity log (scope-aware, demo).
class SpActivityScreen extends StatelessWidget {
  const SpActivityScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Activity',
        icon: Icons.history,
        agg: agg,
        subtitleFor: (c) => '${c.students ~/ 15} events today (demo)',
      );
}

/// Purchase (scope-aware, demo).
class SpPurchaseScreen extends StatelessWidget {
  const SpPurchaseScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Purchase',
        icon: Icons.shopping_cart,
        agg: agg,
        subtitleFor: (c) => '${c.students ~/ 40} open POs · '
            '${c.students ~/ 25} delivered (demo)',
      );
}

/// Requests inbox (scope-aware, demo).
class SpRequestsScreen extends StatelessWidget {
  const SpRequestsScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => SpListScreen(
        title: 'Requests',
        icon: Icons.request_page,
        agg: agg,
        subtitleFor: (c) => '${c.students ~/ 30} open · '
            '${c.students ~/ 45} approved (demo)',
      );
}

/// New request (demo form).
class SpNewRequestScreen extends StatelessWidget {
  const SpNewRequestScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => _DemoFormScreen(
        title: 'New Request',
        icon: Icons.add_circle,
        agg: agg,
        fields: const ['Request type', 'Campus', 'Details'],
        submitLabel: 'Submit request',
      );
}

/// New student (demo form).
class SpNewStudentScreen extends StatelessWidget {
  const SpNewStudentScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) => _DemoFormScreen(
        title: 'New Student',
        icon: Icons.person_add,
        agg: agg,
        fields: const ['Full name', 'Class', 'Section', 'Guardian', 'Contact'],
        submitLabel: 'Add student',
      );
}

/// Checkout (scope-aware, demo).
class SpCheckoutScreen extends StatelessWidget {
  const SpCheckoutScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Checkout', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        for (final c in agg.scoped)
          Card(
            child: ListTile(
              leading: const Icon(Icons.payments),
              title: Text(c.name),
              subtitle: Text('Demo · ${c.students} students · '
                  '₹${c.students * 110} value'),
            ),
          ),
      ],
    );
  }
}

/// ID card detail (scope-aware, demo).
class SpIdCardScreen extends StatelessWidget {
  const SpIdCardScreen({super.key, required this.agg});
  final SpAggregates agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('ID Card', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        for (final c in agg.scoped)
          Card(
            child: ListTile(
              leading: const Icon(Icons.badge),
              title: Text(c.name),
              subtitle: Text('Demo · ${c.students} cards · '
                  '${c.students ~/ 12} printed'),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
      ],
    );
  }
}

/// Shared demo form screen for the form-entry screens (clearly marked demo).
class _DemoFormScreen extends StatelessWidget {
  const _DemoFormScreen({
    required this.title,
    required this.icon,
    required this.agg,
    required this.fields,
    required this.submitLabel,
  });
  final String title;
  final IconData icon;
  final SpAggregates agg;
  final List<String> fields;
  final String submitLabel;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Icon(icon, color: theme.colorScheme.primary),
            const SizedBox(width: 8),
            Text(title, style: theme.textTheme.titleLarge),
          ],
        ),
        const SizedBox(height: 8),
        for (final f in fields)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: TextField(
              decoration: InputDecoration(
                labelText: f,
                border: const OutlineInputBorder(),
              ),
            ),
          ),
        const SizedBox(height: 8),
        FilledButton(
          onPressed: null,
          child: Text('$submitLabel (Demo)'),
        ),
        const SizedBox(height: 8),
        Center(
          child: Text('Demo form · ${agg.scoped.length} campus(es) in scope',
              style: theme.textTheme.bodySmall),
        ),
      ],
    );
  }
}
