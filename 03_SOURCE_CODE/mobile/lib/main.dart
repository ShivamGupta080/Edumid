import 'package:flutter/material.dart';

import 'api.dart';
import 'login_screen.dart';

void main() {
  runApp(const EdumIdApp());
}

/// EdumID root. The API base points at the host backend from the Android
/// emulator (10.0.2.2). The token lives only in the Api instance (memory).
/// The committed default is the production Railway backend (as-shipped);
/// `--dart-define=API_BASE_URL=...` overrides it for local/device testing
/// (e.g. `flutter run --dart-define=API_BASE_URL=http://192.168.29.233:3000/api/v1`
/// to test against the local backend per §21.3(2)).
class EdumIdApp extends StatelessWidget {
  const EdumIdApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'EdumID',
      theme: ThemeData(
        // EdumID-App-Prototype.html active seed (#4F5BFF) — the Material You
        // scheme the client signed off on. ColorScheme.fromSeed reproduces the
        // prototype's `--md-*` tokens 1:1 (same tonal-spot algorithm).
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF4F5BFF)),
        useMaterial3: true,
      ),
      home: LoginScreen(
        api: Api(
          baseUrl: const String.fromEnvironment(
            'API_BASE_URL',
            defaultValue: 'https://edumid-production.up.railway.app/api/v1',
          ),
        ),
      ),
    );
  }
}
