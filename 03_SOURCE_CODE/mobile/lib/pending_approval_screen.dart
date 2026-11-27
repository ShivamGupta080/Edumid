import 'package:flutter/material.dart';

/// Shown for 'pending_applicant' or any unrecognized role. Display-only —
/// the server decides role; this screen never grants access.
class PendingApprovalScreen extends StatelessWidget {
  const PendingApprovalScreen({super.key, this.role});
  final String? role;
  static const String roleLabel = 'Pending';

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('EdumID — $roleLabel'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.hourglass_top, size: 64, color: scheme.primary),
              const SizedBox(height: 16),
              Text('Pending approval',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 8),
              Text(
                role == null
                    ? 'Your account is awaiting approval.'
                    : 'Role "$role" is awaiting approval or is not yet available.',
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              const Text('Please contact your school administrator.'),
            ],
          ),
        ),
      ),
    );
  }
}
