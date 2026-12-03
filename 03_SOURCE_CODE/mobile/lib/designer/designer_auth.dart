import 'package:flutter/material.dart';

import '../m3/m3_theme.dart' show M3Type;
import 'designer_data.dart';

/// The prototype's `D_ME` demo credentials — used ONLY to validate the two
/// identifier fields (registered mobile + Vendor/Admin code) the same way the
/// prototype's `D_authCheckIdentity` does. This is sample data, never a real
/// credential store; the app is already authenticated via the global server
/// login and every submit honest-blocks (no in-app re-auth endpoint).
const String _demoMobileRaw = '9810021042';
const String _demoOrgCode = 'VD-1042';

/// Returns null when both identifier fields match the demo record, else a
/// SPECIFIC error naming the wrong field — never a generic 'record not found'.
String? dsAuthCheckIdentity(String mobile, String orgCode) {
  if (mobile.trim() != _demoMobileRaw) return 'Mobile number not found';
  if (orgCode.trim() != _demoOrgCode) return 'Vendor/Admin code incorrect';
  return null;
}

/// Auth shell shared by login / forgot / otp / resetpass (D-021-A management
/// auth). Renders bare — no appbar / navbar (the prototype gates chrome on
/// `D_state.loggedIn`).
class DsAuthShell extends StatelessWidget {
  const DsAuthShell({
    super.key,
    required this.title,
    required this.subtitle,
    required this.child,
    this.step = 0,
    this.footer,
  });
  final String title;
  final String subtitle;
  final Widget child;
  final int step; // 0..3 (steps indicator)
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                color: cs.primaryContainer,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Icon(Icons.school_outlined, size: 34, color: cs.onPrimaryContainer),
            ),
          ),
          const SizedBox(height: 14),
          Center(
            child: Text(title,
                style: TextStyle(
                    fontSize: M3Type.heroName,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
          ),
          Center(
            child: Text(subtitle,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
          const SizedBox(height: 16),
          Center(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (var i = 0; i < 3; i++)
                  Container(
                    width: i == step ? 22 : 8,
                    height: 8,
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    decoration: BoxDecoration(
                      color: i <= step ? cs.primary : cs.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          child,
          if (footer != null) ...[const SizedBox(height: 20), footer!],
        ],
      ),
    );
  }
}

/// M3-style labelled field (`.field .f-box`).
class DsFieldBox extends StatelessWidget {
  const DsFieldBox({
    super.key,
    required this.label,
    required this.controller,
    this.icon,
    this.obscure = false,
    this.trailing,
    this.hint,
    this.keyboard,
  });
  final String label;
  final TextEditingController controller;
  final IconData? icon;
  final bool obscure;
  final Widget? trailing;
  final String? hint;
  final TextInputType? keyboard;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label,
              style: TextStyle(
                  fontSize: M3Type.chip,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface)),
          const SizedBox(height: 6),
          TextField(
            controller: controller,
            obscureText: obscure,
            keyboardType: keyboard,
            decoration: InputDecoration(
              hintText: hint,
              prefixIcon: icon != null ? Icon(icon, size: 18) : null,
              suffixIcon: trailing,
              filled: true,
              fillColor: cs.surfaceContainerHighest,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide.none,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// D-021-A · Login — Registered mobile + Vendor/Admin code + Password (no OTP).
class DsLoginScreen extends StatelessWidget {
  const DsLoginScreen({
    super.key,
    required this.onSignIn,
    required this.onForgot,
    required this.onBlocked,
  });
  final void Function(String? error) onSignIn;
  final VoidCallback onForgot;
  final void Function(String title, String reason) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final mob = TextEditingController(text: DesignerData.me.mobileRaw);
    final org = TextEditingController(text: DesignerData.me.orgCode);
    final pass = TextEditingController(text: 'edumid@2026');
    var show = false;

    return StatefulBuilder(
      builder: (context, setState) => DsAuthShell(
        title: 'EdumID Designer',
        subtitle: 'Management sign in · admin-issued credentials',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            DsFieldBox(
                label: 'Registered mobile number',
                controller: mob,
                icon: Icons.phone_outlined,
                keyboard: TextInputType.phone,
                hint: '98XXXXXXXX'),
            DsFieldBox(
                label: 'Vendor / Admin code',
                controller: org,
                icon: Icons.key_outlined,
                hint: 'e.g. VD-1042'),
            DsFieldBox(
              label: 'Password',
              controller: pass,
              icon: Icons.lock_outline,
              obscure: !show,
              hint: 'Password issued by admin / vendor',
              trailing: IconButton(
                icon: Icon(show ? Icons.visibility_off : Icons.visibility,
                    size: 18),
                onPressed: () => setState(() => show = !show),
              ),
            ),
            TextButton(
              onPressed: onForgot,
              child: const Text('Reset password'),
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: () {
                  final err = dsAuthCheckIdentity(mob.text, org.text);
                  if (err != null) {
                    onSignIn(err);
                  } else {
                    onSignIn(null);
                  }
                },
                icon: const Icon(Icons.login, size: 18),
                label: const Text('Sign in'),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.verified_user_outlined, size: 16, color: cs.onSurfaceVariant),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Management access — credentials issued after Main Vendor chain approval (C73 · web-only role). No open signup inside the app.',
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Center(
              child: Text('Rooted or modified devices are blocked (PRS §15.1 · C42)',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ),
          ],
        ),
      ),
    );
  }
}

/// D-021-A · Forgot — identifier fields only, then OTP.
class DsForgotScreen extends StatelessWidget {
  const DsForgotScreen({
    super.key,
    required this.onSend,
    required this.onBackLogin,
  });
  final void Function(String? error) onSend;
  final VoidCallback onBackLogin;

  @override
  Widget build(BuildContext context) {
    final mob = TextEditingController(text: DesignerData.me.mobileRaw);
    final org = TextEditingController(text: DesignerData.me.orgCode);
    return DsAuthShell(
      title: 'Reset password',
      subtitle: 'Verify your registered mobile + Vendor/Admin code',
      child: Column(
        children: [
          DsFieldBox(
              label: 'Registered mobile number',
              controller: mob,
              icon: Icons.phone_outlined,
              keyboard: TextInputType.phone,
              hint: '98XXXXXXXX'),
          DsFieldBox(
              label: 'Vendor / Admin code',
              controller: org,
              icon: Icons.key_outlined,
              hint: 'e.g. VD-1042'),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: () => onSend(dsAuthCheckIdentity(mob.text, org.text)),
              icon: const Icon(Icons.send_outlined, size: 18),
              label: const Text('Send verification code'),
            ),
          ),
          TextButton(
            onPressed: onBackLogin,
            child: const Text('Back to sign in'),
          ),
        ],
      ),
      step: 1,
    );
  }
}

/// D-021-A · OTP verification.
class DsOtpScreen extends StatelessWidget {
  const DsOtpScreen({
    super.key,
    required this.onVerify,
    required this.onBackLogin,
  });
  final void Function() onVerify;
  final VoidCallback onBackLogin;

  @override
  Widget build(BuildContext context) {
    return DsAuthShell(
      title: 'Enter OTP',
      subtitle: 'Code sent to your registered mobile + email',
      child: Column(
        children: [
          DsFieldBox(
              label: 'Verification code',
              controller: TextEditingController(),
              icon: Icons.pin_outlined,
              keyboard: TextInputType.number,
              hint: '6-digit code'),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: onVerify,
              icon: const Icon(Icons.verified_outlined, size: 18),
              label: const Text('Verify OTP'),
            ),
          ),
          TextButton(
            onPressed: onBackLogin,
            child: const Text('Back to sign in'),
          ),
        ],
      ),
      step: 2,
    );
  }
}

/// D-021-A · Reset password.
class DsResetPassScreen extends StatelessWidget {
  const DsResetPassScreen({
    super.key,
    required this.onUpdate,
    required this.onBackLogin,
  });
  final void Function(String? error) onUpdate;
  final VoidCallback onBackLogin;

  @override
  Widget build(BuildContext context) {
    final nw = TextEditingController();
    final cf = TextEditingController();
    return DsAuthShell(
      title: 'New password',
      subtitle: 'Min 10 characters — all other sessions signed out',
      child: Column(
        children: [
          DsFieldBox(
              label: 'New password',
              controller: nw,
              icon: Icons.lock_outline,
              obscure: true),
          DsFieldBox(
              label: 'Confirm new password',
              controller: cf,
              icon: Icons.lock_outline,
              obscure: true),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: () {
                if (nw.text.length < 10) {
                  onUpdate('Choose a stronger password (min 10 characters)');
                } else if (nw.text != cf.text) {
                  onUpdate('New passwords do not match');
                } else {
                  onUpdate(null);
                }
              },
              icon: const Icon(Icons.lock_reset, size: 18),
              label: const Text('Update password'),
            ),
          ),
          TextButton(
            onPressed: onBackLogin,
            child: const Text('Back to sign in'),
          ),
        ],
      ),
      step: 3,
    );
  }
}
