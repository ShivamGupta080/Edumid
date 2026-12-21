import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Device-local appearance preference — the prototype's Settings → Preferences
/// → "Dark theme" switch (`state.theme`), which the prototype persists on the
/// device (localStorage), NOT on the school account. The prototype's own copy
/// says: "Theme, biometric and notification channels persist on device;
/// channels + language sync through the profile (PRS §15.1)."
///
/// So this store is the mobile equivalent of `localStorage`: the choice is
/// written to SharedPreferences and applied to [MaterialApp.themeMode] at
/// launch, which makes the toggle a real effect (the app re-themes) and not a
/// dead switch.
///
/// Default = DARK (owner ruling 2026-12-21): the approved Hermes prototype is a
/// dark app (`#04060D` scaffold, neon primary), so a device that never touched
/// the switch must render the dark token set, not the pastel light one. The
/// Settings toggle still persists an explicit Light choice.
class AppThemeStore {
  AppThemeStore._();

  /// SharedPreferences key (device-local; never sent to the backend).
  static const key = 'edumid.theme.mode';

  /// Live value the root [MaterialApp] listens to. Dark is the default (owner
  /// ruling 2026-12-21): the prototype is a dark app.
  static final ValueNotifier<ThemeMode> mode =
      ValueNotifier<ThemeMode>(ThemeMode.dark);

  static bool get isDark => mode.value == ThemeMode.dark;

  /// Read the persisted choice. Safe on web (SharedPreferences falls back to
  /// localStorage) and a no-op when storage is unavailable.
  static Future<void> load() async {
    try {
      final p = await SharedPreferences.getInstance();
      final raw = p.getString(key);
      if (raw == 'dark') mode.value = ThemeMode.dark;
      if (raw == 'light') mode.value = ThemeMode.light;
    } catch (_) {
      // Storage unavailable (tests / restricted web) — keep the dark default.
    }
  }

  /// Persist + apply. Returns once the value is written (callers may await it).
  static Future<void> setDark(bool dark) async {
    mode.value = dark ? ThemeMode.dark : ThemeMode.light;
    try {
      final p = await SharedPreferences.getInstance();
      await p.setString(key, dark ? 'dark' : 'light');
    } catch (_) {
      // The in-memory switch already applied; persistence is best-effort.
    }
  }
}
