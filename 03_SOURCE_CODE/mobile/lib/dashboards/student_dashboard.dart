import 'package:flutter/material.dart';

/// STUDENT role dashboard shell.
///
/// NOTE: the original file (committed at da20bfc) imported four screen files
/// (`student_home_screen.dart`, `student_idcard_screen.dart`,
/// `student_more_screen.dart`, `student_qrverify_screen.dart`) that were never
/// committed to any branch, so the app could not compile. This is a MINIMAL
/// unblock: the same shell (app bar + 4-tab NavigationBar + scan FAB) with
/// clearly-marked demo bodies per tab, so the project builds again. The real
/// student screens port from the prototype in a separate pass.
///
/// The app never decides authorization — it renders whatever the backend
/// returns; demo data fills in screens whose endpoints are still in flight.
class StudentDashboard extends StatefulWidget {
  const StudentDashboard({super.key});
  static const String roleLabel = 'Student';

  @override
  State<StudentDashboard> createState() => _StudentDashboardState();
}

class _StudentDashboardState extends State<StudentDashboard> {
  int _index = 0;

  static const _destinations = <String, IconData>{
    'Home': Icons.home_outlined,
    'ID Card': Icons.badge_outlined,
    'Verify': Icons.qr_code_scanner_outlined,
    'More': Icons.more_horiz,
  };

  static const _titles = <List<String>>[
    ['EdumID', 'Green Valley Public School'],
    ['Digital ID', 'Watermarked PDF · QR'],
    ['QR Verify', 'Public signed link'],
    ['More', 'Settings & account'],
  ];

  void openDetail(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final pages = <Widget>[
      const _DemoTab(icon: Icons.home_outlined, title: 'Welcome', subtitle: 'Demo'),
      const _DemoTab(
          icon: Icons.badge_outlined,
          title: 'Digital ID',
          subtitle: 'Demo · card ports with the student screens pass'),
      const _DemoTab(
          icon: Icons.qr_code_scanner_outlined,
          title: 'QR Verify',
          subtitle: 'Demo · public signed link'),
      const _DemoTab(
          icon: Icons.more_horiz,
          title: 'More',
          subtitle: 'Demo · settings & account'),
    ];

    return Scaffold(
      backgroundColor: scheme.surface,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(_titles[_index][0]),
            Text(_titles[_index][1],
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w400,
                    color: scheme.onSurfaceVariant)),
          ],
        ),
        actions: [
          if (_index == 0)
            IconButton(
              tooltip: 'Notifications',
              icon: const Icon(Icons.notifications_outlined),
              onPressed: () => openDetail(const _DemoTab(
                  icon: Icons.notifications_outlined,
                  title: 'Notices',
                  subtitle: 'Demo')),
            ),
          const SizedBox(width: 4),
        ],
      ),
      floatingActionButton: _index == 0
          ? FloatingActionButton(
              tooltip: 'Scan to verify',
              backgroundColor: scheme.primaryContainer,
              foregroundColor: scheme.onPrimaryContainer,
              shape: const StadiumBorder(),
              child: const Icon(Icons.qr_code_scanner),
              onPressed: () => setState(() => _index = 2),
            )
          : null,
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          for (final entry in _destinations.entries)
            NavigationDestination(
              icon: Icon(entry.value),
              selectedIcon: Icon(entry.value),
              label: entry.key,
            ),
        ],
      ),
    );
  }
}

/// Clearly-marked demo body for an unported student tab.
class _DemoTab extends StatelessWidget {
  const _DemoTab({
    required this.icon,
    required this.title,
    required this.subtitle,
  });
  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 48, color: scheme.primary),
            const SizedBox(height: 12),
            Text(title, style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 6),
            Text(subtitle,
                style: Theme.of(context).textTheme.bodySmall,
                textAlign: TextAlign.center),
          ],
        ),
      ),
    );
  }
}
