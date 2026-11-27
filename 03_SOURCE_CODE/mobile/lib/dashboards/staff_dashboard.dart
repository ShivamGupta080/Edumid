import 'package:flutter/material.dart';

import 'edumid_drawer.dart';
import 'notice_list.dart';

/// STAFF dashboard: notices + profile placeholder. role resolved server-side.
class StaffDashboard extends StatelessWidget {
  const StaffDashboard({super.key});
  static const String roleLabel = 'Staff';

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('EdumID — $roleLabel'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
      ),
      drawer: const EdumIdDrawer(currentRole: 'staff', roleLabel: roleLabel),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: scheme.surfaceContainerHighest,
                child: const Icon(Icons.person),
              ),
              title: const Text('Profile'),
              subtitle: const Text('Name: — · Role: Staff · Edit coming soon'),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
          const SizedBox(height: 24),
          const NoticeList(),
        ],
      ),
    );
  }
}
