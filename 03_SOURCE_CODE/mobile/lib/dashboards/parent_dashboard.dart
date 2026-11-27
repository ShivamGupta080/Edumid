import 'package:flutter/material.dart';

import 'edumid_drawer.dart';
import 'notice_list.dart';

/// PARENT dashboard: "My Child" card + notices. Display-only; role resolved
/// server-side.
class ParentDashboard extends StatelessWidget {
  const ParentDashboard({super.key});
  static const String roleLabel = 'Parent';

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('EdumID — $roleLabel'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
      ),
      drawer: const EdumIdDrawer(currentRole: 'parent', roleLabel: roleLabel),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            elevation: 2,
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(32),
                    ),
                    child: const Icon(Icons.child_care, size: 32),
                  ),
                  const SizedBox(width: 16),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('My Child',
                            style: TextStyle(fontSize: 18,
                                fontWeight: FontWeight.bold)),
                        SizedBox(height: 6),
                        Text('Name: —'),
                        Text('Class: —'),
                        Text('ID status: —'),
                      ],
                    ),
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
