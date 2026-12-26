import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_theme.dart';

/// Teacher activation screen — prototype `screenActivation` / `screenSignup`.
///
/// "School-issued access — your Principal shared a secure link / QR to
/// activate this account. No open signup."
///
/// The teacher pastes the activation link / QR token their Principal shared
/// and taps Activate. On success the account becomes active and the app
/// navigates straight to the Teacher home dashboard.
class ActivationScreen extends StatefulWidget {
  const ActivationScreen({super.key, required this.api});

  final Api api;

  @override
  State<ActivationScreen> createState() => _ActivationScreenState();
}

class _ActivationScreenState extends State<ActivationScreen> {
  final _tokenCtrl = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _tokenCtrl.dispose();
    super.dispose();
  }

  Future<void> _activate() async {
    final token = _tokenCtrl.text.trim();
    if (token.isEmpty) {
      setState(() => _error = 'Please paste your activation link or QR token');
      return;
    }
    setState(() { _busy = true; _error = null; });

    // Try activation link first, then QR (both hit the same activation flow
    // with different body keys — the backend accepts either).
    final res = await widget.api.activateViaLink(token);
    if (!mounted) return;
    if (res != null) {
      // Activation successful — navigate to Teacher home.
      // The backend already stored the session (accessToken/refreshToken).
      Navigator.of(context).pushReplacementNamed('/teacher-home');
    } else {
      // Try QR endpoint as fallback (same token, different body key).
      final res2 = await widget.api.activateViaQr(token);
      if (!mounted) return;
      if (res2 != null) {
        Navigator.of(context).pushReplacementNamed('/teacher-home');
      } else {
        setState(() {
          _busy = false;
          _error = 'Activation failed — please check your link / QR token and try again.';
        });
      }
    }
  }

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
                width: 64,
                height: 64,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: cs.tertiaryContainer,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Icon(Icons.verified_user, size: 36),
              ),
              const SizedBox(height: 16),
              Text(
                'Activate teacher account',
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                  color: cs.onSurface,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                'School-issued access — your Principal shared a secure link '
                'or QR to activate this account.',
                style: TextStyle(
                  fontSize: 14,
                  color: cs.onSurfaceVariant,
                  height: 1.4,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              // QR code box — visual representation of the QR scan area
              Container(
                width: double.infinity,
                height: 140,
                decoration: BoxDecoration(
                  color: cs.surfaceContainerHighest,
                  border: Border.all(color: cs.outlineVariant, width: 2),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.qr_code, size: 48),
                    const SizedBox(height: 8),
                    Text(
                      'Scan QR / Paste activation link',
                      style: TextStyle(
                        fontSize: 13,
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _tokenCtrl,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _activate(),
                decoration: InputDecoration(
                  labelText: 'Activation link / QR token',
                  hintText: 'Paste the link or QR token shared by your Principal',
                  prefixIcon: const Icon(Icons.link_outlined),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: BorderSide(color: cs.outlineVariant),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: BorderSide(color: cs.outlineVariant),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: BorderSide(color: cs.primary, width: 1.5),
                  ),
                ),
              ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(_error!,
                      style: const TextStyle(color: Colors.red, fontSize: 13)),
                ),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _busy ? null : _activate,
                child: _busy
                    ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Activate'),
              ),
              const SizedBox(height: 16),
              Center(
                child: TextButton(
                  onPressed: _busy ? null : () => Navigator.of(context).pop(),
                  child: const Text(
                    'Back to sign in',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
              ),
              const SizedBox(height: 24),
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
                    Icon(Icons.info_outline,
                        size: 18, color: cs.primary),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'No open signup — your account must be activated by your '
                        'Principal via a secure link or QR. Contact your school '
                        'administrator if you do not have one.',
                        style: TextStyle(
                          fontSize: 12,
                          color: cs.onSurfaceVariant,
                          height: 1.4,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
