import 'package:flutter/material.dart';
import 'api.dart';
import 'role_router.dart';

/// Login screen. The backend resolves the role — this app never sends one
/// (§13.5). On success we read `role` from the response and route to that
/// role's dashboard.
///
/// The manual ClientID field was removed: the tenant (clientId) needed by the
/// vendor / teacher / principal rosters is a shared placeholder here and is
/// tenant-scoped server-side. This keeps the school-role login clean.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.api});
  final Api api;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _error;
  bool _busy = false;

  /// Shared tenant id used only where a roster needs it (vendor/teacher/
  /// principal). Tenant scoping is resolved server-side; not collected here.
  static const String _sharedClientId = 'CLIENT_ID_HERE';

  Future<void> _login() async {
    setState(() { _busy = true; _error = null; });
    final result = await widget.api.login(_email.text.trim(), _password.text);
    if (!mounted) return;
    if (result != null) {
      final role = result['role'] as String?;
      Navigator.of(context).pushReplacement(MaterialPageRoute(
        builder: (_) => RoleRouter.homeFor(role,
            api: widget.api, clientId: _sharedClientId),
      ));
    } else {
      setState(() { _busy = false; _error = 'Login failed (check credentials)'; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('EdumID — Sign in')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(children: [
          TextField(controller: _email, decoration: const InputDecoration(labelText: 'Email')),
          TextField(controller: _password, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
          if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colors.red))),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy ? null : _login,
            child: _busy ? const CircularProgressIndicator() : const Text('Sign in'),
          ),
        ]),
      ),
    );
  }
}
