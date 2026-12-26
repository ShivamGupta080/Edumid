import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'api.dart';
import 'auth_screens.dart';
import 'activation_screen.dart';
import 'role_router.dart';

/// Login screen — NEW UI (logo + gradient CTA) + OLD logic (all role fields).
///
/// Field order: School code → Mobile number → Admission number → Password
/// Password accepts DOB (DDMMYYYY) OR registered mobile number — whichever is set.
///
/// The backend resolves the role — this app never sends one
/// (§13.5 / PRS §2.3: any client-sent `role` is rejected). On success we read
/// `role` from the response and route to that role's dashboard.
///
/// Different user types use different sign-in conventions (the approved
/// prototypes show a role-specific field set + password hint). The role chips
/// below adapt the FIELD HINTS only — the backend is authoritative for WHO you
/// are and which method (password vs OTP) your account allows.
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
  final _vendorCode = TextEditingController();
  bool _obscure = true;
  String? _error;
  bool _busy = false;

  /// Selected user type — a HINT that adapts field labels/helpers.
  String _role = 'Principal';

  /// School-scoped roles are authenticated with the campus school code.
  static const Set<String> _platformRoles = {'Vendor'};
  bool get _schoolScoped => !_platformRoles.contains(_role);

  /// Vendor-scoped accounts are authenticated with the vendor code.
  bool get _vendorScoped => _role == 'Vendor';

  /// false = password method, true = OTP method.
  bool _useOtp = false;
  bool _otpSent = false;
  String? _otpNote;

  /// Per-role sign-in conventions.
  static const Map<String, ({String idLabel, String idHint, String passHint})>
      _roleConventions = {
    'Student': (
      idLabel: 'Admission number',
      idHint: 'e.g. 583',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'Parent': (
      idLabel: 'Registered mobile number',
      idHint: '98XXXXXXXX',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'Teacher': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'Principal': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'Super Principal': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'Vice Principal': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'School Coordinator': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'Staff': (
      idLabel: 'Registered mobile or school email',
      idHint: '98XXXXXXXX · you@school.edu.in',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'Vendor': (
      idLabel: 'Vendor email or mobile',
      idHint: 'vendor@example.com',
      passHint: 'Password issued by the main vendor.',
    ),
    'Driver': (
      idLabel: 'Registered mobile number',
      idHint: '98XXXXXXXX',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
    'Owner': (
      idLabel: 'Registered mobile number',
      idHint: '98XXXXXXXX',
      passHint: 'Password is your DOB (DDMMYYYY) or registered mobile number.',
    ),
  };

  static const String _sharedClientId = 'CLIENT_ID_HERE';

  /// Route to the role the BACKEND returned.
  void _go(String? role) {
    Navigator.of(context).pushReplacement(MaterialPageRoute(
      builder: (_) => RoleRouter.homeFor(
          role ?? _role,
          api: widget.api,
          clientId: _sharedClientId),
    ));
  }

  Future<void> _login() async {
    // Student login: identifier IS the admission number (field label says
    // "Registered mobile or admission number"). Pass it as admissionNo so the
    // backend resolves the exact child by (school_code + admission_no).
    final admissionNo = _role == 'Student' ? _identifier.text.trim() : '';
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

  Future<void> _requestOtp() async {
    final id = _identifier.text.trim();
    if (id.isEmpty) {
      setState(() => _error = 'Enter your identifier first.');
      return;
    }
    if (_role == 'Student' && _identifier.text.trim().isEmpty) {
      setState(() => _error = 'Admission number is required for student login '
          '— it selects your exact child.');
      return;
    }
    setState(() { _busy = true; _error = null; _otpSent = false; });
    final result = await widget.api.loginOtpRequest(
      id,
      schoolCode: _schoolScoped ? _schoolCode.text.trim() : null,
      admissionNo: _role == 'Student' ? id.trim() : null,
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

  Future<void> _verifyOtp() async {
    final id = _identifier.text.trim();
    final code = _otpCode.text.trim();
    if (_role == 'Student' && _identifier.text.trim().isEmpty) {
      setState(() => _error = 'Admission number is required for student login '
          '— it selects your exact child.');
      return;
    }
    setState(() { _busy = true; _error = null; });
    final result = await widget.api.loginOtpVerify(
      id,
      code,
      schoolCode: _schoolScoped ? _schoolCode.text.trim() : null,
      admissionNo: _role == 'Student' ? id.trim() : null,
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

  OutlineInputBorder _inputBorder(ColorScheme cs) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: cs.outlineVariant),
      );

  OutlineInputBorder _focusedBorder(ColorScheme cs) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: cs.primary, width: 1.5),
      );

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final conv = _roleConventions[_role] ?? _roleConventions['Principal']!;

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 28),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                // NEW UI: Brand logo + title + subtitle
                Center(
                  child: Column(
                    children: [
                      Container(
                        width: 56,
                        height: 56,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: const Color(0xFF1F5BFF),
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: const Icon(Icons.school, size: 32, color: Colors.white),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'EdumID',
                        style: TextStyle(
                            fontSize: 26,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFF0B1030)),
                      ),
                      const Text(
                        'Sign in to your school or management account',
                        style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w500,
                            color: Color(0xFF3B4570)),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),

                // NEW UI: Role selector as dropdown (GestureDetector + InputDecorator)
                const Text(
                  'Sign in as',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF3B4570)),
                ),
                const SizedBox(height: 8),
                GestureDetector(
                  onTap: () {
                    showDialog<void>(
                      context: context,
                      builder: (ctx) => AlertDialog(
                        title: const Text('Sign in as'),
                        content: Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: _roleConventions.entries.map((e) {
                            return FilterChip(
                              label: Text(e.key),
                              selected: _role == e.key,
                              onSelected: (_) {
                                setState(() {
                                  _role = e.key;
                                  _error = null;
                                  _otpSent = false;
                                  _otpNote = null;
                                });
                                Navigator.of(ctx).pop();
                              },
                            );
                          }).toList(),
                        ),
                      ),
                    );
                  },
                  child: AbsorbPointer(
                    child: InputDecorator(
                      decoration: InputDecoration(
                        border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(14),
                            borderSide: BorderSide(color: cs.outlineVariant)),
                        enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(14),
                            borderSide: BorderSide(color: cs.outlineVariant)),
                        focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(14),
                            borderSide: BorderSide(color: cs.primary, width: 1.5)),
                        contentPadding: const EdgeInsets.symmetric(
                            horizontal: 16, vertical: 18),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              _role,
                              style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w600,
                                  color: Color(0xFF0B1030)),
                            ),
                          ),
                          const Icon(Icons.keyboard_arrow_down,
                              color: Color(0xFF3B4570)),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'The account is resolved from your identifier — pick the type '
                  'that matches how your sign-in was issued.',
                  style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
                ),
                const SizedBox(height: 20),

                // ===== NEW FIELD ORDER: School code → Mobile → Admission → Password =====

                // School code field (school-scoped roles only) — FIRST
                if (_schoolScoped) ...[
                  TextField(
                    controller: _schoolCode,
                    textCapitalization: TextCapitalization.characters,
                    textInputAction:
                        _useOtp ? TextInputAction.done : TextInputAction.next,
                    decoration: InputDecoration(
                      labelText: 'School code',
                      hintText: 'Campus code (e.g. DEMO100)',
                      helperText: 'Issued by the school owner / vendor chain — '
                          'required for school accounts.',
                      prefixIcon: const Icon(Icons.apartment),
                      border: _inputBorder(cs),
                      enabledBorder: _inputBorder(cs),
                      focusedBorder: _focusedBorder(cs),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],

                // Vendor code field (vendor role only)
                if (_vendorScoped) ...[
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
                  const SizedBox(height: 12),
                ],

                // Identifier field (mobile OR email OR admission — server resolves) — SECOND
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

                // Password field (when not OTP) — THIRD (after mobile/admission)
                if (!_useOtp) ...[
                  TextField(
                    controller: _password,
                    obscureText: _obscure,
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) => _login(),
                    decoration: InputDecoration(
                      labelText: 'Password',
                      hintText: 'DOB (DDMMYYYY) or mobile number',
                      prefixIcon: const Icon(Icons.lock_outline),
                      suffixIcon: IconButton(
                        icon: Icon(
                            _obscure ? Icons.visibility : Icons.visibility_off),
                        onPressed: () =>
                            setState(() => _obscure = !_obscure),
                      ),
                      border: _inputBorder(cs),
                      enabledBorder: _inputBorder(cs),
                      focusedBorder: _focusedBorder(cs),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                      conv.passHint,
                      style: TextStyle(
                          fontSize: 12, color: cs.onSurfaceVariant),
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
                          style: TextStyle(
                              fontSize: 12, color: cs.primary),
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
                const SizedBox(height: 8),

                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(
                      _error!,
                      style: TextStyle(color: cs.error, fontSize: 13),
                    ),
                  ),
                const SizedBox(height: 4),

                // NEW UI: Forgot password link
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

                // NEW UI: Gradient CTA submit button
                Container(
                  width: double.infinity,
                  height: 56,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(999),
                    gradient: const LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [Color(0xFF1446E0), Color(0xFF5B24D6)],
                    ),
                    boxShadow: [
                      BoxShadow(
                          color: const Color(0xFF5032D2).withOpacity(0.35),
                          blurRadius: 26,
                          offset: const Offset(0, 10)),
                    ],
                  ),
                  child: ElevatedButton(
                    onPressed: _busy
                        ? null
                        : (_useOtp
                            ? (_otpSent ? _verifyOtp : _requestOtp)
                            : _login),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.transparent,
                      shadowColor: Colors.transparent,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(999)),
                      textStyle: const TextStyle(
                          fontSize: 17, fontWeight: FontWeight.w700),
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
                ),
                const SizedBox(height: 8),

                // Teacher activation link (NEW UI style)
                if (_role == 'Teacher') ...[
                  const SizedBox(height: 8),
                  TextButton(
                    onPressed: _busy
                        ? null
                        : () => Navigator.of(context).push(MaterialPageRoute(
                            builder: (_) => ActivationScreen(api: widget.api))),
                    child: const Text(
                      'Activate via link / QR',
                      style: TextStyle(
                          color: Colors.green,
                          fontWeight: FontWeight.w600),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Your Principal shared a secure link / QR to activate this account.',
                    style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant),
                  ),
                ],

                const SizedBox(height: 12),
                Center(
                  child: Text(
                    'Rooted or modified devices are blocked (PRS §15.1 · C42)',
                    style: TextStyle(fontSize: 12, color: cs.outline),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
