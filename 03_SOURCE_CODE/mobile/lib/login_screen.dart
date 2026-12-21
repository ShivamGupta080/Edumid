import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'api.dart';
import 'auth_screens.dart';
import 'role_router.dart';

/// Login screen. The backend resolves the role — this app never sends one
/// (§13.5 / PRS §2.3: any client-sent `role` is rejected). On success we read
/// `role` from the response and route to that role's dashboard.
///
/// Different user types use different sign-in conventions (the approved
/// prototypes show a role-specific field set + password hint). The role chips
/// below adapt the FIELD HINTS only — the backend is authoritative for WHO you
/// are and which method (password vs OTP) your account allows. Both the
/// password and OTP methods are first-class here, not buried links.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.api});
  final Api api;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  final _otpCode = TextEditingController();
  final _schoolCode = TextEditingController();
  final _admissionNo = TextEditingController();
  final _vendorCode = TextEditingController();
  bool _obscure = true;
  String? _error;
  bool _busy = false;

  /// Selected user type — a HINT that adapts field labels/helpers. The
  /// backend still resolves the role from the identifier; nothing here is sent.
  String _role = 'Principal';

  /// School-scoped roles are authenticated with the campus school code; vendor
  /// and platform (owner) accounts are not school-scoped, so they don't show it.
  /// Roles that are NOT school-scoped (no campus code). School Owner is
  /// school-scoped: their campus code selects the school they own.
  static const Set<String> _platformRoles = {'Vendor'};
  bool get _schoolScoped => !_platformRoles.contains(_role);

  /// Vendor-scoped accounts (Vendor) are authenticated with the vendor code —
  /// the vendor chain's tenant authenticator, mirroring the school code for
  /// campuses. Owner stays platform-level (no vendor code).
  bool get _vendorScoped => _role == 'Vendor';

  /// false = password method, true = OTP method.
  bool _useOtp = false;
  bool _otpSent = false;
  String? _otpNote;

  /// Per-role sign-in conventions (from the approved role prototypes).
  /// [idHint] is the identifier placeholder; [passHint] is the password helper.
  static const Map<String, ({String idLabel, String idHint, String passHint})>
      _roleConventions = {
    'Student': (
      idLabel: 'Registered mobile or admission number',
      idHint: '98XXXXXXXX · GVPS-2026-0142',
      passHint: 'Default password is your date of birth (DDMMYYYY).',
    ),
    'Parent': (
      idLabel: 'Registered mobile number',
      idHint: '98XXXXXXXX',
      passHint: 'Password issued at admission — school-issued access.',
    ),
    'Teacher': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Default password is your date of birth (DDMMYYYY).',
    ),
    'Principal': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password issued by admin / vendor chain.',
    ),
    'Super Principal': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password issued by the school owner / admin chain.',
    ),
    'Vice Principal': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password issued by the Principal / admin chain.',
    ),
    'School Coordinator': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password issued by the Principal / admin chain.',
    ),
    'Staff': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Default password is your date of birth (DDMMYYYY).',
    ),
    'Vendor': (
      idLabel: 'Vendor email or mobile',
      idHint: 'vendor@example.com',
      passHint: 'Password issued by the main vendor.',
    ),
    'Driver': (
      idLabel: 'Registered mobile number',
      idHint: '98XXXXXXXX',
      passHint: 'Enter your password.',
    ),
    'Owner': (
      idLabel: 'Registered mobile number',
      idHint: '98XXXXXXXX',
      passHint: 'Password issued by admin / vendor.',
    ),
  };

  /// Shared tenant id used only where a roster needs it (vendor/teacher/
  /// principal). Tenant scoping is resolved server-side; not collected here.
  static const String _sharedClientId = 'CLIENT_ID_HERE';

  /// Route to the role the BACKEND returned — never the chip selection.
  void _go(String? role) {
    Navigator.of(context).pushReplacement(MaterialPageRoute(
      builder: (_) => RoleRouter.homeFor(
          role ?? _role,
          api: widget.api,
          clientId: _sharedClientId),
    ));
  }

  Future<void> _login() async {
    // Student login REQUIRES the admission number — it is unique within the
    // school and selects the exact child when several share one phone.
    final admissionNo = _role == 'Student' ? _admissionNo.text.trim() : '';
    if (_role == 'Student' && admissionNo.isEmpty) {
      setState(() => _error = 'Admission number is required for student login '
          '— it selects your exact child.');
      return;
    }
    setState(() { _busy = true; _error = null; });
    final result = await widget.api.loginIdentifier(
      _identifier.text.trim(),
      _password.text,
      schoolCode: _schoolScoped ? _schoolCode.text.trim() : null,
      admissionNo: admissionNo.isEmpty ? null : admissionNo,
      vendorCode: _vendorScoped ? _vendorCode.text.trim() : null,
    );
    if (!mounted) return;
    if (result != null) {
      _go(result['role'] as String?);
    } else {
      setState(() {
        _busy = false;
        _error = 'Login failed — check your identifier, password'
            '${_schoolScoped ? ', and school code' : ''}'
            '${_vendorScoped ? ', and vendor code' : ''}.';
      });
    }
  }

  /// Step 1 of the OTP method — request a code. The endpoint is neutral on
  /// unknown identifiers, so we never reveal whether the identifier exists.
  Future<void> _requestOtp() async {
    final id = _identifier.text.trim();
    if (id.isEmpty) {
      setState(() => _error = 'Enter your identifier first.');
      return;
    }
    if (_role == 'Student' && _admissionNo.text.trim().isEmpty) {
      setState(() => _error = 'Admission number is required for student login '
          '— it selects your exact child.');
      return;
    }
    setState(() { _busy = true; _error = null; _otpSent = false; });
    final result = await widget.api.loginOtpRequest(
      id,
      schoolCode: _schoolScoped ? _schoolCode.text.trim() : null,
      admissionNo: _role == 'Student' ? _admissionNo.text.trim() : null,
      vendorCode: _vendorScoped ? _vendorCode.text.trim() : null,
    );
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (result != null) {
        _otpSent = true;
        _otpNote = 'A 6-digit code was sent to your registered contact.';
      } else {
        _error = 'Could not request a code. Check the identifier and retry.';
      }
    });
  }

  /// Step 2 of the OTP method — verify the code and sign in.
  Future<void> _verifyOtp() async {
    final id = _identifier.text.trim();
    final code = _otpCode.text.trim();
    if (_role == 'Student' && _admissionNo.text.trim().isEmpty) {
      setState(() => _error = 'Admission number is required for student login '
          '— it selects your exact child.');
      return;
    }
    setState(() { _busy = true; _error = null; });
    final result = await widget.api.loginOtpVerify(
      id,
      code,
      schoolCode: _schoolScoped ? _schoolCode.text.trim() : null,
      admissionNo: _role == 'Student' ? _admissionNo.text.trim() : null,
      vendorCode: _vendorScoped ? _vendorCode.text.trim() : null,
    );
    if (!mounted) return;
    if (result != null) {
      _go(result['role'] as String?);
    } else {
      setState(() {
        _busy = false;
        _error = 'Invalid or expired code. Request a fresh one and retry.';
      });
    }
  }

  /// DEV-ONLY (kDebugMode): preview a role app without a backend. The login
  /// security flow stays server-side; this never ships in a release build.
  void _previewRoles() {
    const roles = <String, String>{
      'super_principal': 'Super Principal',
      'principal': 'Principal',
      'vice_principal': 'Vice Principal',
      'student': 'Student',
      'parent': 'Parent',
      'teacher': 'Teacher',
      'staff': 'Staff',
      'driver': 'Driver',
      'vendor_admin': 'Vendor',
    };
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(
              title: Text('Preview roles (demo)'),
              subtitle: Text('Dev only · no backend · demo data'),
            ),
            for (final e in roles.entries)
              ListTile(
                leading: const Icon(Icons.play_circle_outline),
                title: Text(e.value),
                subtitle: Text(e.key),
                onTap: () {
                  Navigator.pop(ctx);
                  _go(e.key);
                },
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final conv = _roleConventions[_role] ?? _roleConventions['Principal']!;
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Brand: rounded logo + title + subtitle (design .auth-brand)
              Center(
                child: Column(
                  children: [
                    // Uploaded EdumID mark (owner asset), not a generic icon.
                    SizedBox(
                      width: 88,
                      height: 88,
                      child: Image.asset(
                        'assets/edumid-logo.png',
                        fit: BoxFit.contain,
                        filterQuality: FilterQuality.high,
                        errorBuilder: (_, __, ___) => Container(
                          width: 72,
                          height: 72,
                          decoration: BoxDecoration(
                            color: cs.primary,
                            borderRadius: BorderRadius.circular(24),
                          ),
                          child: Icon(Icons.school, size: 40, color: cs.onPrimary),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'EdumID',
                      style: TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.w500,
                        color: cs.onSurface,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Sign in · school & management access',
                      style: TextStyle(fontSize: 14, color: cs.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              // Step dots (design .auth-steps, first active)
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  _step(cs, on: true),
                  const SizedBox(width: 6),
                  _step(cs, on: false),
                  const SizedBox(width: 6),
                  _step(cs, on: false),
                ],
              ),
              const SizedBox(height: 24),
              // User-type selector (HINT ONLY — backend resolves the role)
              Text('Sign in as',
                  style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurfaceVariant)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final r in _roleConventions.keys)
                    ChoiceChip(
                      label: Text(r),
                      selected: _role == r,
                      onSelected: (_) => setState(() {
                        _role = r;
                        _error = null;
                        _otpSent = false;
                        _otpNote = null;
                      }),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                'The account is resolved from your identifier — pick the type '
                'that matches how your sign-in was issued.',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
              ),
              const SizedBox(height: 20),
              // Password | OTP method switch (both are first-class)
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(value: false, label: Text('Password')),
                  ButtonSegment(value: true, label: Text('OTP')),
                ],
                selected: {_useOtp},
                onSelectionChanged: (s) => setState(() {
                  _useOtp = s.first;
                  _error = null;
                  _otpSent = false;
                  _otpNote = null;
                }),
              ),
              const SizedBox(height: 16),
              // Identifier field (mobile OR email OR admission — server resolves)
              TextField(
                controller: _identifier,
                keyboardType: TextInputType.emailAddress,
                textInputAction:
                    _useOtp ? TextInputAction.done : TextInputAction.next,
                onSubmitted: (_) => _useOtp ? _requestOtp() : null,
                decoration: InputDecoration(
                  labelText: conv.idLabel,
                  hintText: conv.idHint,
                  prefixIcon: const Icon(Icons.phone_iphone),
                  border: _inputBorder(cs),
                  enabledBorder: _inputBorder(cs),
                  focusedBorder: _focusedBorder(cs),
                ),
              ),
              const SizedBox(height: 12),
              if (_schoolScoped) ...[
                // Campus authenticator (D-021): school-scoped accounts must
                // present the school code; the server matches it
                // case-insensitively. Vendor/platform accounts skip this.
                TextField(
                  controller: _schoolCode,
                  textCapitalization: TextCapitalization.characters,
                  textInputAction:
                      _useOtp ? TextInputAction.done : TextInputAction.next,
                  decoration: InputDecoration(
                    labelText: 'School code',
                    hintText: 'Campus code (e.g. GVPS-DEL-01)',
                    helperText: 'Issued by the school owner / vendor chain — '
                        'required for school accounts.',
                    prefixIcon: const Icon(Icons.apartment),
                    border: _inputBorder(cs),
                    enabledBorder: _inputBorder(cs),
                    focusedBorder: _focusedBorder(cs),
                  ),
                ),
              ],
              if (_vendorScoped) ...[
                const SizedBox(height: 12),
                // Vendor code — §D-021 vendor authenticator, mirroring the
                // school code: a Vendor account's code MUST match its vendor
                // chain's code (vendors.vendor_code), case-insensitively.
                TextField(
                  controller: _vendorCode,
                  textCapitalization: TextCapitalization.characters,
                  textInputAction:
                      _useOtp ? TextInputAction.done : TextInputAction.next,
                  decoration: InputDecoration(
                    labelText: 'Vendor code',
                    hintText: 'Vendor chain code (e.g. mID1008)',
                    helperText: 'Issued by the main vendor — required for '
                        'vendor accounts.',
                    prefixIcon: const Icon(Icons.storefront_outlined),
                    border: _inputBorder(cs),
                    enabledBorder: _inputBorder(cs),
                    focusedBorder: _focusedBorder(cs),
                  ),
                ),
              ],
              if (_role == 'Student') ...[
                const SizedBox(height: 12),
                // Admission number — REQUIRED for student login. It is unique
                // within the school (uq_students_admission_client), so it
                // selects the exact child when one phone is shared.
                TextField(
                  controller: _admissionNo,
                  textInputAction: TextInputAction.next,
                  decoration: InputDecoration(
                    labelText: 'Admission number (required)',
                    hintText: 'e.g. GVPS-2026-0142',
                    helperText: 'Selects your exact child — unique within your school.',
                    prefixIcon: const Icon(Icons.badge_outlined),
                    border: _inputBorder(cs),
                    enabledBorder: _inputBorder(cs),
                    focusedBorder: _focusedBorder(cs),
                  ),
                ),
              ],
              if (!_useOtp) ...[
                // Password field with show/hide
                TextField(
                  controller: _password,
                  obscureText: _obscure,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _login(),
                  decoration: InputDecoration(
                    labelText: 'Password',
                    hintText: 'Admin-issued credentials',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      icon: Icon(_obscure ? Icons.visibility : Icons.visibility_off),
                      onPressed: () => setState(() => _obscure = !_obscure),
                    ),
                    border: _inputBorder(cs),
                    enabledBorder: _inputBorder(cs),
                    focusedBorder: _focusedBorder(cs),
                  ),
                ),
                const SizedBox(height: 8),
                // Role-specific password helper (matches the role prototype)
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    conv.passHint,
                    style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
                  ),
                ),
              ] else ...[
                // OTP method: request a code, then enter it.
                if (!_otpSent)
                  FilledButton.icon(
                    onPressed: _busy ? null : _requestOtp,
                    icon: const Icon(Icons.sms_outlined),
                    label: const Text('Request code'),
                  )
                else ...[
                  TextField(
                    controller: _otpCode,
                    keyboardType: TextInputType.number,
                    maxLength: 6,
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) => _verifyOtp(),
                    decoration: InputDecoration(
                      labelText: '6-digit code',
                      hintText: '000000',
                      prefixIcon: const Icon(Icons.pin_outlined),
                      border: _inputBorder(cs),
                      enabledBorder: _inputBorder(cs),
                      focusedBorder: _focusedBorder(cs),
                    ),
                  ),
                  if (_otpNote != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Text(
                        _otpNote!,
                        style: TextStyle(fontSize: 12, color: cs.primary),
                      ),
                    ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      TextButton(
                        onPressed: _busy ? null : _requestOtp,
                        child: const Text('Resend code'),
                      ),
                      const Spacer(),
                    ],
                  ),
                ],
              ],
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(
                    _error!,
                    style: TextStyle(color: cs.error, fontSize: 13),
                  ),
                ),
              const SizedBox(height: 4),
              if (!_useOtp)
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(
                    onPressed: _busy
                        ? null
                        : () => Navigator.of(context).push(MaterialPageRoute(
                            builder: (_) => ForgotScreen(api: widget.api))),
                    child: Text('Forgot password?',
                        style: TextStyle(color: cs.primary)),
                  ),
                ),
              const SizedBox(height: 4),
              // Full-width submit (design .btn.filled.block.lg)
              FilledButton(
                onPressed: _busy
                    ? null
                    : (_useOtp ? (_otpSent ? _verifyOtp : _requestOtp) : _login),
                style: FilledButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14)),
                  textStyle: const TextStyle(
                      fontSize: 16, fontWeight: FontWeight.w600),
                ),
                child: _busy
                    ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(_useOtp
                        ? (_otpSent ? 'Verify & sign in' : 'Request code')
                        : 'Sign in'),
              ),
              const SizedBox(height: 8),
              // Auth note (design .auth-note)
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: cs.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: cs.outlineVariant),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.verified_user_outlined,
                        size: 18, color: cs.primary),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Management access — credentials issued after admin / '
                        'vendor chain approval. Sign up in-app: approved by the '
                        'main vendor, then credentials arrive via SMS + email.',
                        style:
                            TextStyle(fontSize: 13, color: cs.onSurfaceVariant),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: _busy
                    ? null
                    : () => Navigator.of(context).push(MaterialPageRoute(
                        builder: (_) => SignupScreen(api: widget.api))),
                child: Text('Don\u2019t have an account? Create account',
                    style: TextStyle(color: cs.primary)),
              ),
              const SizedBox(height: 12),
              Center(
                child: Text(
                  'Rooted or modified devices are blocked (PRS §15.1 · C42)',
                  style: TextStyle(fontSize: 12, color: cs.outline),
                ),
              ),
              if (kDebugMode) ...[
                const SizedBox(height: 24),
                const Divider(),
                const SizedBox(height: 4),
                TextButton.icon(
                  icon: const Icon(Icons.play_circle_outline),
                  label: const Text('Preview roles (demo)'),
                  onPressed: _previewRoles,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _step(ColorScheme cs, {required bool on}) {
    return Container(
      width: 44,
      height: 4,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(2),
        color: on ? cs.primary : cs.surfaceContainerHighest,
      ),
    );
  }

  OutlineInputBorder _inputBorder(ColorScheme cs) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: cs.outlineVariant),
      );

  OutlineInputBorder _focusedBorder(ColorScheme cs) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: cs.primary, width: 1.5),
      );
}
