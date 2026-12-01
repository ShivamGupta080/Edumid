import 'package:flutter/material.dart';

import 'api.dart';
import 'role_router.dart';

/// OTP sign-in flow (§6.5).
///
/// The backend endpoints are neutral on unknown identifiers — both behave
/// identically whether or not the identifier exists — so this UI never reveals
/// whether an account matches. Role is resolved server-side; this app never
/// sends or trusts a client-supplied role (the app only routes to the UI for
/// whatever role the backend returns).
class OtpLoginScreen extends StatefulWidget {
  const OtpLoginScreen({super.key, required this.api, required this.clientId});

  final Api api;
  final String clientId;

  @override
  State<OtpLoginScreen> createState() => _OtpLoginScreenState();
}

class _OtpLoginScreenState extends State<OtpLoginScreen> {
  final _identifier = TextEditingController();
  final _otp = TextEditingController();
  String? _error;
  String? _info;
  bool _busy = false;
  bool _codeRequested = false;

  @override
  void dispose() {
    _identifier.dispose();
    _otp.dispose();
    super.dispose();
  }

  /// Step 1: request a code for the identifier. The note is deliberately
  /// neutral — the backend returns the same response for known and unknown
  /// identifiers, so we never distinguish them here.
  Future<void> _requestCode() async {
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    final id = _identifier.text.trim();
    final result = await widget.api.loginOtpRequest(id);
    if (!mounted) return;
    if (result != null) {
      setState(() {
        _busy = false;
        _codeRequested = true;
        _info = 'If an account matches, a code has been sent.';
      });
    } else {
      setState(() {
        _busy = false;
        _error = 'Could not request a code. Check the identifier and retry.';
      });
    }
  }

  /// Step 2: verify the code. The backend performs the same checks as password
  /// login, so a wrong/expired code fails server-side; on success we read the
  /// server-resolved [role] and route to that role's dashboard.
  Future<void> _verify() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final id = _identifier.text.trim();
    final otp = _otp.text.trim();
    final result = await widget.api.loginOtpVerify(id, otp);
    if (!mounted) return;
    if (result != null) {
      final role = result['role'] as String?;
      Navigator.of(context).pushReplacement(MaterialPageRoute(
        builder: (_) => RoleRouter.homeFor(role,
            api: widget.api, clientId: widget.clientId),
      ));
    } else {
      setState(() {
        _busy = false;
        _error = 'Invalid or expired code';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('EdumID — OTP sign in')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(children: [
          TextField(
            controller: _identifier,
            decoration: const InputDecoration(labelText: 'Email or phone'),
          ),
          if (_info != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(_info!,
                  style: const TextStyle(color: Colors.blueGrey)),
            ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(_error!, style: const TextStyle(color: Colors.red)),
            ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy ? null : _requestCode,
            child: _busy && !_codeRequested
                ? const CircularProgressIndicator()
                : const Text('Request code'),
          ),
          if (_codeRequested) ...[
            const SizedBox(height: 16),
            TextField(
              controller: _otp,
              keyboardType: TextInputType.number,
              maxLength: 6,
              decoration: const InputDecoration(
                labelText: '6-digit code',
                counterText: '',
              ),
            ),
            FilledButton(
              onPressed: _busy ? null : _verify,
              child: _busy && _codeRequested
                  ? const CircularProgressIndicator()
                  : const Text('Verify & sign in'),
            ),
          ],
        ]),
      ),
    );
  }
}
