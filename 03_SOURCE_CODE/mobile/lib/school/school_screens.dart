/// Shared single-campus school-role screens (Principal / Vice Principal).
/// Demo data, Material You, derived counts.
library;

import 'package:flutter/material.dart';

import 'school_data.dart';

/// Generic scoped-list screen: title + one tile per row built from the campus.
class SchoolListScreen extends StatelessWidget {
  const SchoolListScreen({
    super.key,
    required this.title,
    required this.icon,
    required this.agg,
    required this.subtitle,
  });

  final String title;
  final IconData icon;
  final SchoolAgg agg;
  final String Function(SchoolAgg) subtitle;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text(title, style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        Card(
          child: ListTile(
            leading: Icon(icon, color: theme.colorScheme.primary),
            title: Text(agg.c.name),
            subtitle: Text(subtitle(agg)),
            trailing: const Icon(Icons.chevron_right),
          ),
        ),
      ],
    );
  }
}

/// Dashboard: consolidated KPIs for the campus.
class SchoolDashboardScreen extends StatelessWidget {
  const SchoolDashboardScreen({super.key, required this.agg});
  final SchoolAgg agg;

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
            _Kpi(icon: Icons.school, label: 'Students', value: '${agg.totalStudents}'),
            _Kpi(icon: Icons.groups, label: 'Teachers', value: '${agg.totalTeachers}'),
            _Kpi(icon: Icons.class_, label: 'Classes', value: '${agg.totalClasses}'),
            _Kpi(icon: Icons.badge, label: 'Staff', value: '${agg.totalStaff}'),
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
                  child: Text(
                      'Attendance today: ${agg.presentToday}/${agg.totalStudents} '
                      '(${agg.attendancePct.toStringAsFixed(1)}%)',
                      style: theme.textTheme.bodyMedium),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// Students roster.
class SchoolStudentsScreen extends StatelessWidget {
  const SchoolStudentsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Students',
        icon: Icons.school,
        agg: agg,
        subtitle: (a) => '${a.totalStudents} enrolled · '
            '${(a.totalStudents * 0.48).round()} girls · '
            '${(a.totalStudents * 0.52).round()} boys (demo)',
      );
}

/// Attendance monitor.
class SchoolAttendanceScreen extends StatelessWidget {
  const SchoolAttendanceScreen({super.key, required this.agg});
  final SchoolAgg agg;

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
                LinearProgressIndicator(
                  value: agg.attendancePct / 100,
                  minHeight: 8,
                  borderRadius: BorderRadius.circular(4),
                ),
                const SizedBox(height: 6),
                Text('${agg.presentToday}/${agg.totalStudents} present '
                    '(${agg.attendancePct.toStringAsFixed(1)}%)',
                    style: theme.textTheme.bodyMedium),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        Text(
          'Overrides require the principal API',
          style: theme.textTheme.bodySmall,
        ),
      ],
    );
  }
}

/// Proof approvals.
class SchoolProofsScreen extends StatelessWidget {
  const SchoolProofsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Proof Approvals',
        icon: Icons.verified_user,
        agg: agg,
        subtitle: (a) => 'Demo · ${a.totalStudents ~/ 40} pending · '
            '${a.totalStudents ~/ 20} approved this week',
      );
}

/// Orders funnel.
class SchoolOrdersScreen extends StatelessWidget {
  const SchoolOrdersScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Orders', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(agg.c.name, style: theme.textTheme.titleMedium),
                const SizedBox(height: 8),
                LinearProgressIndicator(
                    value: 0.7,
                    minHeight: 6,
                    borderRadius: BorderRadius.circular(3)),
                const SizedBox(height: 6),
                Text('Demo · ${agg.totalStudents} orders · 70% in production',
                    style: theme.textTheme.bodySmall),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// Delivery tracking.
class SchoolDeliveryScreen extends StatelessWidget {
  const SchoolDeliveryScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Delivery',
        icon: Icons.local_shipping,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 20} in transit · '
            '${a.totalStudents ~/ 15} delivered (demo)',
      );
}

/// Reprint requests.
class SchoolReprintsScreen extends StatelessWidget {
  const SchoolReprintsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Reprints',
        icon: Icons.content_copy,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 30} requests · '
            '${a.totalStudents ~/ 60} approved (demo)',
      );
}

/// Complaints inbox.
class SchoolComplaintsScreen extends StatelessWidget {
  const SchoolComplaintsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Complaints',
        icon: Icons.report,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 50} open · '
            '${a.totalStudents ~/ 25} resolved (demo)',
      );
}

/// Notices.
class SchoolNoticesScreen extends StatelessWidget {
  const SchoolNoticesScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Notices',
        icon: Icons.campaign,
        agg: agg,
        subtitle: (a) => '${a.totalClasses ~/ 4} active · '
            '${a.totalClasses ~/ 3} published (demo)',
      );
}

/// Reports.
class SchoolReportsScreen extends StatelessWidget {
  const SchoolReportsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Reports',
        icon: Icons.bar_chart,
        agg: agg,
        subtitle: (a) =>
            'Attendance ${a.attendancePct.toStringAsFixed(1)}% · demo',
      );
}

/// Settings.
class SchoolSettingsScreen extends StatelessWidget {
  const SchoolSettingsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Settings',
        icon: Icons.settings,
        agg: agg,
        subtitle: (a) => '${a.c.code} · ${a.c.principal} (demo)',
      );
}

/// Profile.
class SchoolProfileScreen extends StatelessWidget {
  const SchoolProfileScreen({super.key, required this.agg, required this.label});
  final SchoolAgg agg;
  final String label;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Profile',
        icon: Icons.person,
        agg: agg,
        subtitle: (a) => '$label · ${a.c.principal} (demo)',
      );
}

/// Classes.
class SchoolClassesScreen extends StatelessWidget {
  const SchoolClassesScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Classes',
        icon: Icons.class_,
        agg: agg,
        subtitle: (a) => '${a.totalClasses} classes · '
            '${(a.totalStudents / a.totalClasses).toStringAsFixed(1)} avg per class',
      );
}

/// Teachers.
class SchoolTeachersScreen extends StatelessWidget {
  const SchoolTeachersScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Teachers',
        icon: Icons.groups,
        agg: agg,
        subtitle: (a) => '${a.totalTeachers} teachers · ${a.totalClasses} sections (demo)',
      );
}

/// Staff.
class SchoolStaffScreen extends StatelessWidget {
  const SchoolStaffScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Staff',
        icon: Icons.badge,
        agg: agg,
        subtitle: (a) => '${a.totalStaff} staff · ${a.totalStaff ~/ 2} on duty (demo)',
      );
}

/// Transport.
class SchoolTransportScreen extends StatelessWidget {
  const SchoolTransportScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Transport',
        icon: Icons.directions_bus,
        agg: agg,
        subtitle: (a) => '${(a.totalStudents ~/ 40) + 2} routes · '
            '${a.totalStudents ~/ 8} boarders (demo)',
      );
}

/// Data.
class SchoolDataScreen extends StatelessWidget {
  const SchoolDataScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Student Data',
        icon: Icons.folder,
        agg: agg,
        subtitle: (a) => '${a.totalStudents} records · '
            '${a.totalStudents ~/ 50} pending review (demo)',
      );
}

/// Data home.
class SchoolDataHomeScreen extends StatelessWidget {
  const SchoolDataHomeScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Data',
        icon: Icons.storage,
        agg: agg,
        subtitle: (a) => '${a.totalStudents} records (demo)',
      );
}

/// Projects.
class SchoolProjectsScreen extends StatelessWidget {
  const SchoolProjectsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Projects',
        icon: Icons.folder_open,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 20} active projects (demo)',
      );
}

/// Design studio.
class SchoolStudioScreen extends StatelessWidget {
  const SchoolStudioScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Design Studio',
        icon: Icons.palette,
        agg: agg,
        subtitle: (a) => '${a.totalClasses ~/ 3} templates (demo)',
      );
}

/// Products.
class SchoolProductsScreen extends StatelessWidget {
  const SchoolProductsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Products',
        icon: Icons.inventory_2,
        agg: agg,
        subtitle: (a) => '${(a.totalStudents ~/ 10) + 4} SKUs (demo)',
      );
}

/// Product detail.
class SchoolProductScreen extends StatelessWidget {
  const SchoolProductScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Product',
        icon: Icons.inventory_2,
        agg: agg,
        subtitle: (a) => 'Demo · ID card · ₹110 · Active',
      );
}

/// Product updates.
class SchoolPUpdatesScreen extends StatelessWidget {
  const SchoolPUpdatesScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Product Updates',
        icon: Icons.new_releases,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 35} updates this month (demo)',
      );
}

/// Social.
class SchoolSocialScreen extends StatelessWidget {
  const SchoolSocialScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Social',
        icon: Icons.share,
        agg: agg,
        subtitle: (a) => '${a.totalClasses ~/ 2} posts (demo)',
      );
}

/// Access.
class SchoolAccessScreen extends StatelessWidget {
  const SchoolAccessScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Access',
        icon: Icons.admin_panel_settings,
        agg: agg,
        subtitle: (a) => '${(a.totalTeachers + a.totalStaff) ~/ 3} roles (demo)',
      );
}

/// Activity.
class SchoolActivityScreen extends StatelessWidget {
  const SchoolActivityScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Activity',
        icon: Icons.history,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 15} events today (demo)',
      );
}

/// Purchase.
class SchoolPurchaseScreen extends StatelessWidget {
  const SchoolPurchaseScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Purchase',
        icon: Icons.shopping_cart,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 40} open POs (demo)',
      );
}

/// Requests.
class SchoolRequestsScreen extends StatelessWidget {
  const SchoolRequestsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Requests',
        icon: Icons.request_page,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 30} open (demo)',
      );
}

/// Invoices (finance — Principal only).
class SchoolInvoicesScreen extends StatelessWidget {
  const SchoolInvoicesScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Invoices',
        icon: Icons.receipt_long,
        agg: agg,
        subtitle: (a) => 'Demo · ${a.totalStudents ~/ 8} invoices · '
            '₹${a.totalStudents * 110}',
      );
}

/// Invoice detail (finance — Principal only).
class SchoolInvoiceScreen extends StatelessWidget {
  const SchoolInvoiceScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Invoice',
        icon: Icons.receipt_long,
        agg: agg,
        subtitle: (a) => 'Demo · ₹${a.totalStudents * 110} · GST included',
      );
}

/// Quotes (finance — Principal only).
class SchoolQuotesScreen extends StatelessWidget {
  const SchoolQuotesScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Quotes',
        icon: Icons.request_quote,
        agg: agg,
        subtitle: (a) => 'Demo · ${a.totalStudents ~/ 10} quotes open',
      );
}

/// Quote detail (finance — Principal only).
class SchoolQuoteScreen extends StatelessWidget {
  const SchoolQuoteScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Quote',
        icon: Icons.request_quote,
        agg: agg,
        subtitle: (a) => 'Demo · ID card · ₹110 · valid 30 days',
      );
}

/// Generic demo form screen (formset/newrequest/newstudent/checkout).
class SchoolFormScreen extends StatelessWidget {
  const SchoolFormScreen({
    super.key,
    required this.title,
    required this.icon,
    required this.fields,
    required this.submitLabel,
  });
  final String title;
  final IconData icon;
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
        FilledButton(onPressed: null, child: Text('$submitLabel (Demo)')),
      ],
    );
  }
}

class _Kpi extends StatelessWidget {
  const _Kpi({required this.icon, required this.label, required this.value});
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
                style:
                    const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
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
