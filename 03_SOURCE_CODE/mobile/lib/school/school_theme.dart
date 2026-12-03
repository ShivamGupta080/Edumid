import 'package:flutter/material.dart';

/// Material You theme for a single-campus school role (Principal / Vice
/// Principal). Derived from the role's approved prototype seed via
/// `ColorScheme.fromSeed` — matching the prototype's tonal-spot algorithm.
class SchoolTheme {
  SchoolTheme._();

  static ThemeData fromSeed(int seed) {
    final scheme = ColorScheme.fromSeed(seedColor: Color(seed));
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
