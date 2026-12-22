import 'package:flutter/material.dart';
import 'edumid_splash.dart';

void main() {
  runApp(const EdumIdApp());
}

class EdumIdApp extends StatefulWidget {
  const EdumIdApp({super.key});

  @override
  State<EdumIdApp> createState() => _EdumIdAppState();
}

class _EdumIdAppState extends State<EdumIdApp> {
  bool _ready = false;

  Future<void> _initialize() async {
    // Replace with your real startup work:
    // await Firebase.initializeApp();
    // await loadUserSession();
    await Future<void>.delayed(const Duration(milliseconds: 400));
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      home: _ready
          ? const Scaffold(
              body: Center(child: Text('Your EdumID home screen')),
            )
          : EdumIdSplash(
              initializeApp: _initialize,
              onFinished: () => setState(() => _ready = true),
            ),
    );
  }
}
