import 'package:flutter/material.dart';

/// Shared navigation drawer shown on every role dashboard. The current role is
/// highlighted; entries are display-only placeholders for later milestones.
class EdumIdDrawer extends StatelessWidget {
  const EdumIdDrawer({super.key, required this.currentRole, required this.roleLabel});
  final String currentRole;
  final String roleLabel;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Drawer(
      child: ListView(
        padding: EdgeInsets.zero,
        children: [
          DrawerHeader(
            decoration: BoxDecoration(color: scheme.primary),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('EdumID',
                    style: TextStyle(color: Colors.white, fontSize: 24)),
                const SizedBox(height: 8),
                Text('Signed in as: $roleLabel',
                    style: const TextStyle(color: Colors.white70)),
              ],
            ),
          ),
          _item(context, Icons.dashboard, 'Dashboard', true, () {}),
          _item(context, Icons.notifications, 'Notices', false, () {}),
          _item(context, Icons.person, 'Profile', false, () {}),
          const Divider(),
          _item(context, Icons.logout, 'Sign out', false, () {
            Navigator.of(context).pop();
          }),
        ],
      ),
    );
  }

  Widget _item(BuildContext context, IconData icon, String label,
      bool selected, VoidCallback onTap) {
    return ListTile(
      leading: Icon(icon),
      title: Text(label),
      selected: selected,
      onTap: onTap,
    );
  }
}
