import 'package:flutter/material.dart';

import 'edumid_drawer.dart';
import 'notice_list.dart';

/// STUDENT dashboard. Material 3, navy primary. Shows a placeholder ID card
/// and an empty notices list. Data is display-only; role comes from the server.
class StudentDashboard extends StatelessWidget {
  const StudentDashboard({super.key});
  static const String roleLabel = 'Student';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('EdumID — $roleLabel'),
        backgroundColor: Theme.of(context).colorScheme.primary,
        foregroundColor: Theme.of(context).colorScheme.onPrimary,
      ),
      drawer: const EdumIdDrawer(currentRole: 'student', roleLabel: roleLabel),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          _IdCard(),
          SizedBox(height: 24),
          NoticeList(),
        ],
      ),
    );
  }
}

class _IdCard extends StatelessWidget {
  const _IdCard();

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      elevation: 2,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 72,
              height: 88,
              decoration: BoxDecoration(
                color: scheme.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.person, size: 40),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('My ID Card',
                      style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 8),
                  const Text('Name: —'),
                  const Text('Class: —'),
                  const Text('Admission No: —'),
                  const SizedBox(height: 8),
                  Container(
                    height: 40,
                    width: 120,
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    alignment: Alignment.center,
                    child: const Text('QR / Barcode'),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
