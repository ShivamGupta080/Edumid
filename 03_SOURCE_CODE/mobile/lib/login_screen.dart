import 'package:flutter/material.dart';
import 'api.dart';
import 'roster_screen.dart';

/// Login screen. The backend resolves the role — this app never sends one (§13.5).
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.api});
  final Api api;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _clientId = TextEditingController(text: 'CLIENT_ID_HERE');
  String? _error;
  bool _busy = false;

  Future<void> _login() async {
    setState(() { _busy = true; _error = null; });
    final ok = await widget.api.login(_email.text.trim(), _password.text);
    if (!mounted) return;
    if (ok) {
      Navigator.of(context).pushReplacement(MaterialPageRoute(
        builder: (_) => RosterScreen(api: widget.api, clientId: _clientId.text.trim()),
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
          TextField(controller: _clientId, decoration: const InputDecoration(labelText: 'Client ID')),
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
