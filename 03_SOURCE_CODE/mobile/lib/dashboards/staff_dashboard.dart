import 'package:flutter/material.dart';

import '../api.dart';
import '../principal/principal_widgets.dart' show showBlockedDialog;
import '../staff/bus_manifest_screen.dart';
import '../staff/gate_scan_screen.dart';
import 'edumid_drawer.dart';
import 'notice_list.dart';

/// STAFF dashboard: notices + profile placeholder. role resolved server-side.
///
/// [api] is optional so the widget stays `const`-constructible (role_router
/// builds `const StaffDashboard()`); the gate-scan / bus-manifest entries need
/// a live [Api] and show a notice when none is available.
class StaffDashboard extends StatelessWidget {
  const StaffDashboard({super.key, this.api});
  static const String roleLabel = 'Staff';

  /// Live API client threaded from the router when available; may be null
  /// (e.g. `const StaffDashboard()`), in which case the action tiles show a
  /// notice instead of navigating.
  final Api? api;

  void _open(BuildContext context, Widget Function(Api) builder) {
    final a = api;
    if (a == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('API not available — please log in again.')),
      );
      return;
    }
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => builder(a)));
  }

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
              subtitle: const Text('Name: — · Role: Staff · Edit not backend-backed'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => showBlockedDialog(context, 'Profile',
                  'No PATCH /staff/profile or change-password route exists; profile editing is not backend-backed (honest blocked-state).'),
            ),
          ),
          const SizedBox(height: 24),
          Text('Staff operations', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          Card(
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: scheme.surfaceContainerHighest,
                child: const Icon(Icons.qr_code_scanner),
              ),
              title: const Text('Gate scan'),
              subtitle: const Text('Record a student entry / exit scan'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => _open(context, (a) => GateScanScreen(api: a)),
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: scheme.surfaceContainerHighest,
                child: const Icon(Icons.directions_bus),
              ),
              title: const Text('Bus manifest'),
              subtitle: const Text('View a route boarding checklist'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => _open(context, (a) => BusManifestScreen(api: a)),
            ),
          ),
          const SizedBox(height: 24),
          const NoticeList(),
        ],
      ),
    );
  }
}
