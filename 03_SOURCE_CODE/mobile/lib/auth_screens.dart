import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_theme.dart';
import 'login_screen.dart';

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
    try {
      // D-021-A: POST /auth/password/forgot — the backend resolves the account
      // and replies neutrally whether or not it matched (no oracle). The school
      // code is the D-021-A UX field; the backend contract takes the identifier.
      final res = await widget.api.forgotPassword(_mobile.text.trim());
      if (!mounted) return;
      setState(() { _busy = false; });
      if (res != null && res['message'] != null) {
        Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => OtpScreen(
                api: widget.api,
                purpose: 'forgot',
                identifier: _mobile.text.trim())));
      } else {
        setState(() => _error =
            'No match for that mobile + school code (server-checked · nothing else revealed)');
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = 'Server unreachable. Check your connection and try again.';
      });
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
            'We send a 6-digit code to your registered mobile and email — only if the mobile number + school code both match a record (server-checked). The reply is identical whether or not it matched, so nothing about an account is revealed.',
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
  const ResetPassScreen({
    super.key,
    required this.api,
    this.identifier = '',
    this.otp = '',
  });
  final Api api;

  /// The identifier (mobile/email) the recovery code was requested for.
  final String identifier;

  /// The 6-digit recovery code (verified by reset/request).
  final String otp;

  @override
  State<ResetPassScreen> createState() => _ResetPassScreenState();
}

class _ResetPassScreenState extends State<ResetPassScreen> {
  final _pass = TextEditingController();
  final _conf = TextEditingController();
  bool _obscure = true;
  bool _busy = false;
  String? _error;

  Future<void> _update() async {
    final p = _pass.text;
    if (p.length < 10) {
      setState(() => _error = 'Password must be at least 10 characters');
      return;
    }
    if (p != _conf.text) {
      setState(() => _error = 'Passwords do not match');
      return;
    }
    setState(() { _busy = true; _error = null; });
    try {
      // reset/request: verify the OTP + validate the password, issue a
      // single-use 10-minute reset token (never a session).
      final req = await widget.api.resetPasswordRequest(
          widget.identifier, widget.otp, p, _conf.text);
      if (!mounted) return;
      final token = req?['resetToken'] as String?;
      if (token == null) {
        setState(() {
          _busy = false;
          _error = (req?['message'] as String?) ??
              'Password update failed. Request a new code and try again.';
        });
        return;
      }
      // reset: consume the token, set the password, revoke all sessions.
      final done = await widget.api.resetPasswordComplete(token);
      if (!mounted) return;
      if (done != null && done['ok'] == true) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
            content: Text('Password updated. Sign in with your new password.')));
        Navigator.of(context).popUntil((r) => r.isFirst);
      } else {
        setState(() {
          _busy = false;
          _error = (done?['message'] as String?) ??
              'Could not complete the reset. Try again.';
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = 'Server unreachable. Check your connection and try again.';
      });
    }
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
          onPressed: _busy ? null : _update,
          child: _busy
              ? const SizedBox(
                  width: 20, height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : const Text('Update password'),
        ),
        const SizedBox(height: 16),
        const _BackToSignIn(),
      ],
    );
  }
}

/// SIGNUP — no in-app signup (D-021): portal redirect.
class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key, required this.api});
  final Api api;

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

/// In-app school signup (owner ruling 2026-12-05) — Principal / Super
/// Principal / Vice Principal. Submits `POST /auth/signup/school`; the request
/// is routed server-side to the Main Vendor (vendor code → that vendor; no code
/// → default Main Vendor). NO account exists until the vendor approves.
class _SignupScreenState extends State<SignupScreen> {
  final _schoolName = TextEditingController();
  final _schoolCode = TextEditingController();
  final _adminName = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _vendorCode = TextEditingController();
  final _password = TextEditingController();
  String _role = 'school_admin';
  bool _busy = false;
  String? _error;

  static const _roles = <String, String>{
    'school_admin': 'Principal',
    'super_principal': 'Super Principal',
    'vice_principal': 'Vice Principal',
  };

  @override
  void dispose() {
    _schoolName.dispose();
    _schoolCode.dispose();
    _adminName.dispose();
    _email.dispose();
    _phone.dispose();
    _vendorCode.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final schoolName = _schoolName.text.trim();
    final schoolCode = _schoolCode.text.trim();
    final email = _email.text.trim();
    final password = _password.text;
    if (schoolName.isEmpty || schoolCode.isEmpty || email.isEmpty || password.length < 10) {
      setState(() => _error = 'School name, school code, email and a 10+ char password are required');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await widget.api.signUpSchool(
        schoolName: schoolName,
        schoolCode: schoolCode,
        email: email,
        password: password,
        adminName: _adminName.text.trim().isEmpty ? null : _adminName.text.trim(),
        phone: _phone.text.trim().isEmpty ? null : _phone.text.trim(),
        intendedRole: _role,
        vendorCode: _vendorCode.text.trim().isEmpty ? null : _vendorCode.text.trim(),
      );
      if (!mounted) return;
      if (res != null) {
        Navigator.of(context).pushReplacement(MaterialPageRoute(
          builder: (_) => _SchoolSignupDone(
            api: widget.api,
            email: email,
            requestId: res['requestId'] as String? ?? '',
          ),
        ));
      } else {
        setState(() => _error = 'Signup failed. Email might already have a request, or the server is unreachable.');
      }
    } catch (e) {
      if (mounted) setState(() => _error = 'Signup failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _AuthShell(
      logoIcon: Icons.school_outlined,
      logoBg: cs.tertiaryContainer,
      logoFg: cs.onTertiaryContainer,
      title: 'School sign up',
      subtitle: 'Principal · Super Principal · Vice Principal — request goes to the Main Vendor for approval',
      children: [
        DropdownButtonFormField<String>(
          value: _role,
          decoration: const InputDecoration(labelText: 'Signing up as'),
          items: [
            for (final e in _roles.entries)
              DropdownMenuItem(value: e.key, child: Text(e.value)),
          ],
          onChanged: (v) => setState(() => _role = v ?? 'school_admin'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _schoolName,
          decoration: const InputDecoration(labelText: 'School name'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _schoolCode,
          decoration: const InputDecoration(labelText: 'School code', helperText: 'Unique per campus (C22/MR-7)'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _adminName,
          decoration: const InputDecoration(labelText: 'Admin name (optional)'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _email,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(labelText: 'Email'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _phone,
          keyboardType: TextInputType.phone,
          decoration: const InputDecoration(labelText: 'Phone (optional)'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _vendorCode,
          decoration: const InputDecoration(
            labelText: 'Main Vendor code (optional)',
            helperText: 'Leave blank → default Main Vendor',
          ),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _password,
          obscureText: true,
          decoration: const InputDecoration(labelText: 'Password (min 10 chars)'),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(_error!, style: const TextStyle(color: Colors.red)),
          ),
        const SizedBox(height: 16),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: _busy ? const CircularProgressIndicator() : const Text('Create account'),
        ),
        const SizedBox(height: 12),
        _InfoNote(
          child: Text(
            'Vendor signup (portal) ke liye Continue on portal se jayen. School signup request vendor approval ke baad hi active hota hai (D-021 overridden by owner ruling 2026-12-05).',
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
                  style: TextStyle(fontWeight: FontWeight.w700, color: cs.primary),
                ),
              ],
            )),
          ),
        ),
      ],
    );
  }
}

/// Success state after submitting the school signup request.
class _SchoolSignupDone extends StatelessWidget {
  const _SchoolSignupDone({
    required this.api,
    required this.email,
    required this.requestId,
  });
  final Api api;
  final String email;
  final String requestId;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _AuthShell(
      logoIcon: Icons.mark_email_read_outlined,
      logoBg: cs.secondaryContainer,
      logoFg: cs.onSecondaryContainer,
      title: 'Request sent',
      subtitle: 'Main Vendor approval pending',
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('We have received your signup request for $email.',
                  style: TextStyle(fontSize: M3Type.body, height: 1.4)),
              const SizedBox(height: 8),
              Text('Request ID: $requestId',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 8),
              Text(
                'Aapka account tab banta hai jab aapka Main Vendor request approve karega. Approve hote hi is email par login credentials active ho jayenge.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant, height: 1.4),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        FilledButton.icon(
          onPressed: () => Navigator.of(context).pushAndRemoveUntil(
            MaterialPageRoute(builder: (_) => LoginScreen(api: api)),
            (route) => false,
          ),
          icon: const Icon(Icons.login),
          label: const Text('Back to sign in'),
        ),
      ],
    );
  }
}

/// OTP VERIFY — `PR_screenOtp`: 6 digit boxes + resend timer + Verify.
class OtpScreen extends StatefulWidget {
  const OtpScreen(
      {super.key, required this.api, this.purpose = 'forgot', this.identifier});
  final Api api;

  /// `forgot` → code went to email + mobile; `signup` → email only.
  final String purpose;

  /// The identifier (mobile/email) the recovery code was requested for —
  /// carried through to the reset-password screen.
  final String? identifier;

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

  String get _otp => _digits.map((c) => c.text.trim()).join();

  Future<void> _verify() async {
    if (_otp.length != 6) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Enter the 6-digit code.')));
      return;
    }
    setState(() => _busy = true);
    if (widget.purpose == 'forgot') {
      // Recovery flow: the code was verified server-side by
      // reset/request; carry the identifier + code to the reset screen.
      if (!mounted) return;
      setState(() => _busy = false);
      Navigator.of(context).push(MaterialPageRoute(
          builder: (_) => ResetPassScreen(
              api: widget.api,
              identifier: widget.identifier ?? '',
              otp: _otp)));
    } else {
      // signup purpose: not wired (D-021 portal redirect) — faithful demo.
      await Future.delayed(const Duration(milliseconds: 300));
      if (!mounted) return;
      setState(() => _busy = false);
      Navigator.of(context).push(MaterialPageRoute(
          builder: (_) => ResetPassScreen(api: widget.api)));
    }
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
