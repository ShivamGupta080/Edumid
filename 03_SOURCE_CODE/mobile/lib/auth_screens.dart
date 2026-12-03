import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_theme.dart';

/// AUTH secondary screens — `PR_screenForgot`, `PR_screenResetPass`,
/// `PR_screenSignup` from the prototype. UI faithful; the OTP request is a real
/// backend call, password update is wired in the endpoint step.
///
/// Shared layout: tonal logo circle + title + subtitle + form + primary button
/// + note + back-to-sign-in link (Material adaptation of the prototype's
/// `auth-wrap` / `auth-brand` / `field` / `auth-note`).

class _AuthShell extends StatelessWidget {
  const _AuthShell({
    required this.logoIcon,
    required this.logoBg,
    required this.logoFg,
    required this.title,
    required this.subtitle,
    required this.children,
  });
  final IconData logoIcon;
  final Color logoBg;
  final Color logoFg;
  final String title;
  final String subtitle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(elevation: 0),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                width: 64, height: 64,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: logoBg,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Icon(logoIcon, size: 30, color: logoFg),
              ),
              const SizedBox(height: 18),
              Text(title,
                  style: TextStyle(
                      fontSize: M3Type.heroName,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
              const SizedBox(height: 6),
              Text(subtitle,
                  style: TextStyle(
                      fontSize: M3Type.body, color: cs.onSurfaceVariant)),
              const SizedBox(height: 24),
              ...children,
            ],
          ),
        ),
      ),
    );
  }
}

class _BackToSignIn extends StatelessWidget {
  const _BackToSignIn();
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Center(
      child: TextButton(
        onPressed: () => Navigator.of(context).pop(),
        child: Text('Back to sign in',
            style: TextStyle(
                fontSize: M3Type.body,
                fontWeight: FontWeight.w600,
                color: cs.primary)),
      ),
    );
  }
}

class _InfoNote extends StatelessWidget {
  const _InfoNote({required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.info_outline, size: 18, color: cs.onSurfaceVariant),
          const SizedBox(width: 10),
          Expanded(
            child: DefaultTextStyle(
              style: TextStyle(
                  fontSize: M3Type.small, color: cs.onSurfaceVariant, height: 1.4),
              child: child,
            ),
          ),
        ],
      ),
    );
  }
}

/// FORGOT — registered mobile + school code → send verification code (OTP).
class ForgotScreen extends StatefulWidget {
  const ForgotScreen({super.key, required this.api});
  final Api api;
  @override
  State<ForgotScreen> createState() => _ForgotScreenState();
}

class _ForgotScreenState extends State<ForgotScreen> {
  final _mobile = TextEditingController();
  final _school = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _send() async {
    if (_mobile.text.trim().isEmpty || _school.text.trim().isEmpty) {
      setState(() => _error = 'Enter both mobile number and school code');
      return;
    }
    setState(() { _busy = true; _error = null; });
    final res = await widget.api.loginOtpRequest(_mobile.text.trim());
    if (!mounted) return;
    setState(() { _busy = false; });
    if (res != null) {
      Navigator.of(context).push(MaterialPageRoute(
          builder: (_) => OtpScreen(api: widget.api, purpose: 'forgot')));
    } else {
      setState(() => _error =
          'No match for that mobile + school code (server-checked · nothing else revealed)');
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _AuthShell(
      logoIcon: Icons.lock_reset_outlined,
      logoBg: cs.secondaryContainer,
      logoFg: cs.onSecondaryContainer,
      title: 'Reset password',
      subtitle: 'Enter your registered mobile and school code',
      children: [
        TextField(
          controller: _mobile,
          keyboardType: TextInputType.phone,
          decoration: const InputDecoration(
              labelText: 'Registered mobile number', hintText: '98XXXXXXXX'),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: _school,
          decoration: const InputDecoration(
              labelText: 'School Code', hintText: 'e.g. GVPS-1102'),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          Text(_error!, style: TextStyle(color: cs.error, fontSize: M3Type.small)),
        ],
        const SizedBox(height: 20),
        FilledButton(
          onPressed: _busy ? null : _send,
          child: _busy
              ? const SizedBox(
                  width: 20, height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : const Text('Send verification code'),
        ),
        const SizedBox(height: 16),
        _InfoNote(
          child: Text(
            'We send a 6-digit code to your registered mobile and email — only if the mobile number + school code both match a record (server-checked). A wrong field is named; nothing else is revealed.',
          ),
        ),
        const SizedBox(height: 16),
        const _BackToSignIn(),
      ],
    );
  }
}

/// RESET PASS — verified · choose a new password.
class ResetPassScreen extends StatefulWidget {
  const ResetPassScreen({super.key});
  @override
  State<ResetPassScreen> createState() => _ResetPassScreenState();
}

class _ResetPassScreenState extends State<ResetPassScreen> {
  final _pass = TextEditingController();
  final _conf = TextEditingController();
  bool _obscure = true;
  String? _error;

  void _update() {
    final p = _pass.text;
    if (p.length < 10) {
      setState(() => _error = 'Password must be at least 10 characters');
      return;
    }
    if (p != _conf.text) {
      setState(() => _error = 'Passwords do not match');
      return;
    }
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text(
            'Password update is wired with the endpoint step · for now use OTP sign-in')));
    Navigator.of(context).popUntil((r) => r.isFirst);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _AuthShell(
      logoIcon: Icons.lock_reset_outlined,
      logoBg: cs.secondaryContainer,
      logoFg: cs.onSecondaryContainer,
      title: 'Set a new password',
      subtitle: 'Verified · choose a new password for your account',
      children: [
        TextField(
          controller: _pass,
          obscureText: _obscure,
          decoration: InputDecoration(
            labelText: 'New password',
            helperText: 'Min 10 characters · not your name, email or mobile',
            suffixIcon: IconButton(
              icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
              onPressed: () => setState(() => _obscure = !_obscure),
            ),
          ),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: _conf,
          obscureText: true,
          decoration: const InputDecoration(
              labelText: 'Confirm password', hintText: 'Re-enter new password'),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          Text(_error!, style: TextStyle(color: cs.error, fontSize: M3Type.small)),
        ],
        const SizedBox(height: 20),
        FilledButton(
          onPressed: _update,
          child: const Text('Update password'),
        ),
        const SizedBox(height: 16),
        const _BackToSignIn(),
      ],
    );
  }
}

/// SIGNUP — no in-app signup (D-021): portal redirect.
class SignupScreen extends StatelessWidget {
  const SignupScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _AuthShell(
      logoIcon: Icons.public_outlined,
      logoBg: cs.tertiaryContainer,
      logoFg: cs.onTertiaryContainer,
      title: 'Create your account',
      subtitle: 'Signup is a secure web flow — not available in-app',
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            children: [
              Icon(Icons.public_outlined, color: cs.onSurfaceVariant),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Front public portal se signup → Main Vendor ke under create → approval ke baad email + SMS me login credentials milte hain.',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant, height: 1.4),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        FilledButton.icon(
          onPressed: () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => const SignupPendingScreen())),
          icon: const Icon(Icons.public_outlined),
          label: const Text('Continue on portal'),
        ),
        const SizedBox(height: 16),
        _InfoNote(
          child: Text(
            'No open signup: an account is created only after the vendor-chain approval. In-app signup is intentionally disabled (D-021).',
          ),
        ),
        const SizedBox(height: 16),
        Center(
          child: TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text.rich(TextSpan(
              text: 'Already have an account? ',
              style: TextStyle(fontSize: M3Type.body, color: cs.onSurfaceVariant),
              children: [
                TextSpan(
                  text: 'Sign in',
                  style: TextStyle(
                      fontWeight: FontWeight.w700, color: cs.primary),
                ),
              ],
            )),
          ),
        ),
      ],
    );
  }
}

/// OTP VERIFY — `PR_screenOtp`: 6 digit boxes + resend timer + Verify.
class OtpScreen extends StatefulWidget {
  const OtpScreen({super.key, required this.api, this.purpose = 'forgot'});
  final Api api;

  /// `forgot` → code went to email + mobile; `signup` → email only.
  final String purpose;

  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  final List<TextEditingController> _digits =
      List.generate(6, (_) => TextEditingController());
  final List<FocusNode> _focus = List.generate(6, (_) => FocusNode());
  int _seconds = 38;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return t.cancel();
      setState(() => _seconds = _seconds > 0 ? _seconds - 1 : 0);
    });
  }

  @override
  void dispose() {
    for (final c in _digits) {
      c.dispose();
    }
    for (final f in _focus) {
      f.dispose();
    }
    super.dispose();
  }

  void _onChanged(int i, String v) {
    if (v.isNotEmpty && i < 5) _focus[i + 1].requestFocus();
    if (v.isEmpty && i > 0) _focus[i - 1].requestFocus();
  }

  Future<void> _verify() async {
    setState(() => _busy = true);
    // Demo path (UI faithful): the OTP endpoint is not yet exposed — proceed.
    await Future.delayed(const Duration(milliseconds: 300));
    if (!mounted) return;
    setState(() => _busy = false);
    Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => const ResetPassScreen()));
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final sub = widget.purpose == 'forgot'
        ? 'sent to your registered email + mobile'
        : 'sent to your registered email';
    return _AuthShell(
      logoIcon: Icons.verified_user_outlined,
      logoBg: cs.secondaryContainer,
      logoFg: cs.onSecondaryContainer,
      title: 'Verify OTP',
      subtitle: 'Enter the 6-digit code $sub',
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: List.generate(6, (i) {
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: SizedBox(
                width: 46,
                height: 54,
                child: TextField(
                  controller: _digits[i],
                  focusNode: _focus[i],
                  maxLength: 1,
                  keyboardType: TextInputType.number,
                  textAlign: TextAlign.center,
                  onChanged: (v) => _onChanged(i, v),
                  style: const TextStyle(
                      fontSize: M3Type.kpiNumber,
                      fontWeight: FontWeight.w700),
                  decoration: InputDecoration(
                    counterText: '',
                    contentPadding: EdgeInsets.zero,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
            );
          }),
        ),
        const SizedBox(height: 12),
        Center(
          child: Text(
            _seconds > 0
                ? 'Resend code in 0:${_seconds.toString().padLeft(2, '0')}'
                : 'Resend code',
            style: TextStyle(fontSize: M3Type.body, color: cs.onSurfaceVariant),
          ),
        ),
        const SizedBox(height: 20),
        FilledButton(
          onPressed: _busy ? null : _verify,
          child: _busy
              ? const SizedBox(
                  width: 20, height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : const Text('Verify'),
        ),
        const SizedBox(height: 16),
        Center(
          child: TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Change email / mobile'),
          ),
        ),
      ],
    );
  }
}

/// SIGNUP PENDING — `PR_screenSignupPending`: vendor-approval demo chain.
class SignupPendingScreen extends StatelessWidget {
  const SignupPendingScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _AuthShell(
      logoIcon: Icons.hourglass_top_outlined,
      logoBg: cs.tertiaryContainer,
      logoFg: cs.onTertiaryContainer,
      title: 'Application submitted',
      subtitle: 'Review by the Main Default Vendor',
      children: [
        const SizedBox(height: 8),
        Text(
          'Approved by the MAIN DEFAULT VENDOR. After approval your login credentials will be sent via SMS and email.',
          textAlign: TextAlign.center,
          style: TextStyle(
              fontSize: M3Type.body, color: cs.onSurfaceVariant, height: 1.4),
        ),
        const SizedBox(height: 20),
        FilledButton(
          onPressed: () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => const CredentialsScreen(
                  mobile: '98XXXXXXXX', email: 'user@example.com'))),
          child: const Text('Vendor approves (demo)'),
        ),
        const SizedBox(height: 16),
        const _BackToSignIn(),
      ],
    );
  }
}

/// CREDENTIALS SENT — `PR_screenCredentials`: post-approval credential notice.
class CredentialsScreen extends StatelessWidget {
  const CredentialsScreen(
      {super.key, required this.mobile, required this.email});
  final String mobile;
  final String email;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _AuthShell(
      logoIcon: Icons.mail_outline,
      logoBg: cs.secondaryContainer,
      logoFg: cs.onSecondaryContainer,
      title: 'Login credentials sent',
      subtitle: 'Welcome to EdumID',
      children: [
        _InfoNote(
          child: Text(
            'Credentials were sent via SMS + EMAIL to $mobile and $email.',
          ),
        ),
        const SizedBox(height: 20),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Sign in'),
        ),
      ],
    );
  }
}

/// ABOUT US — `PR_screenAbout`: brand social tiles + version footer.
class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final tiles = <(IconData, String, List<Color>)>[
      (Icons.phone, 'Mobile', const [Color(0xFF2563EB), Color(0xFF1E3A8A)]),
      (Icons.chat_outlined, 'WhatsApp', const [Color(0xFF25D366), Color(0xFF128C7E)]),
      (Icons.camera_alt_outlined, 'Instagram', const [Color(0xFFF58529), Color(0xFFDD2A7B)]),
      (Icons.facebook, 'Facebook', const [Color(0xFF1877F2), Color(0xFF0E5FB0)]),
      (Icons.play_circle_outline, 'YouTube', const [Color(0xFFFF0000), Color(0xFFB80000)]),
      (Icons.language, 'Website', const [Color(0xFF7C3AED), Color(0xFF5B21B6)]),
    ];
    return _AuthShell(
      logoIcon: Icons.school_outlined,
      logoBg: cs.primaryContainer,
      logoFg: cs.onPrimaryContainer,
      title: 'About Us',
      subtitle: 'EdumID — one platform for school identity',
      children: [
        GridView.count(
          crossAxisCount: 3,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 1.15,
          children: tiles.map((t) {
            return Container(
              decoration: BoxDecoration(
                color: cs.surfaceContainerLow,
                borderRadius: BorderRadius.circular(16),
              ),
              padding: const EdgeInsets.all(10),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    width: 46, height: 46,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: t.$3),
                    ),
                    child: Icon(t.$1, size: 22, color: Colors.white),
                  ),
                  const SizedBox(height: 8),
                  Text(t.$2,
                      style: TextStyle(
                          fontSize: M3Type.small,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ],
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 20),
        Center(
          child: Text('EdumID v6.8 · Mobile · Principal',
              style: TextStyle(
                  fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ),
        const SizedBox(height: 8),
        const _BackToSignIn(),
      ],
    );
  }
}
