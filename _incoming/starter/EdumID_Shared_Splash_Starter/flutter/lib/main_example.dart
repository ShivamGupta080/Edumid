import 'package:flutter/material.dart';
import 'edumid_splash.dart';

void main() {
  runApp(const EdumIdApp());
}

class EdumIdApp extends StatelessWidget {
  const EdumIdApp({super.key});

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
      home: EdumIdSplash(
        initializeApp: _initialize,
        onFinished: () {
          runApp(const MaterialApp(
            debugShowCheckedModeBanner: false,
            home: Scaffold(
              body: Center(child: Text('Your EdumID home screen')),
            ),
          ));
        },
      ),
    );
  }
}
