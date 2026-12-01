import 'package:flutter/material.dart';

/// Material You theme for the Super Principal app.
///
/// Derived from the approved M3 prototype seed (#4F46E5) via
/// `ColorScheme.fromSeed` — the same tonal-spot algorithm the prototype's
/// `themeFromSourceColor` uses, so light/dark schemes match the design.
class SpTheme {
  SpTheme._();

  static const int seed = 0xFF4F46E5; // prototype `seed: '#4F46E5'`

  static ThemeData light() => _build(Brightness.light);
  static ThemeData dark() => _build(Brightness.dark);

  static ThemeData _build(Brightness brightness) {
    final scheme = ColorScheme.fromSeed(
      seedColor: const Color(seed),
      brightness: brightness,
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: scheme.surface,
      appBarTheme: AppBarTheme(
        backgroundColor: scheme.surface,
        foregroundColor: scheme.onSurface,
        elevation: 0,
      ),
    );
  }
}
