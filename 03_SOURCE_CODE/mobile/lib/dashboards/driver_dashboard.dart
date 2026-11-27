import 'package:flutter/material.dart';

import 'edumid_drawer.dart';
import 'notice_list.dart';

/// DRIVER dashboard: "My Route" placeholder + notices. role resolved
/// server-side.
class DriverDashboard extends StatelessWidget {
  const DriverDashboard({super.key});
  static const String roleLabel = 'Driver';

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('EdumID — $roleLabel'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
      ),
      drawer: const EdumIdDrawer(currentRole: 'driver', roleLabel: roleLabel),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            elevation: 2,
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.route, color: scheme.primary),
                      const SizedBox(width: 8),
                      Text('My Route',
                          style: Theme.of(context).textTheme.titleLarge),
                    ],
                  ),
                  const SizedBox(height: 12),
                  const Text('Assigned route: —'),
                  const Text('Vehicle: —'),
                  const Text('Stops: —'),
                  const SizedBox(height: 12),
                  Container(
                    height: 120,
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    alignment: Alignment.center,
                    child: const Text('Route map placeholder'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          const NoticeList(),
        ],
      ),
    );
  }
}
