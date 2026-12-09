import 'package:flutter/material.dart';

/// Shown for the `school_accountant` role on MOBILE only.
///
/// Owner decision §20.5 (D5, 9 Dec 2026, verbatim: "a" = web only): the
/// Accountant is a WEB-ONLY surface. The mobile Accountant app was REMOVED in
/// the same reviewed commit that introduced this screen; an Accountant who
/// signs in on mobile sees a clear message to use the web console instead.
///
/// This screen never grants access and never fakes data — it is a routing
/// notice. The Accountant's functions are covered by the web console
/// (`03_SOURCE_CODE/web/src/app/accountant/` — finance dashboard + invoices),
/// which keeps web coverage intact (no delete-without-replace).
class AccountantWebOnlyScreen extends StatelessWidget {
  const AccountantWebOnlyScreen({super.key, this.role});
  final String? role;

  static const String roleLabel = 'Accountant';

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('EdumID — Accountant'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.desktop_windows_outlined,
                  size: 64, color: scheme.primary),
              const SizedBox(height: 16),
              Text('Use the web console',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 8),
              const Text(
                'The Accountant role is web-only. Please sign in on the '
                'EdumID web console to view billing, invoices and payments.',
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                role == null
                    ? 'Open the web console on a desktop or laptop browser.'
                    : 'Role "$role" is available on the web console only.',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
