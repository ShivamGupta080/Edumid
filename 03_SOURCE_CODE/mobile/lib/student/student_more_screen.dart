/// STUDENT "MORE" HUB — prototype parity.
///
/// Copied from `student_app_hermes.html` → `screenMore()` (`:3006-3052`):
///   `.id-hero` hero (avatar, name, school, `ID Verified` tag)
///   nav block: Social & Recognition · vCard · Reprint request · QR verification
///   group "Student":     Profile · Timetable · Documents · Transport
///   group "Preferences": Notifications · Theme · Motion · Language
///   group "Account":     School information · Privacy & security
///   Session:             the `btn error block` Log out (`:3049`)
///
/// Everything here is a REAL action: navigation into a wired screen, the live
/// `PUT /api/auth/profile` notification prefs, the device-local theme/motion
/// switches, and `POST /auth/logout`. Rows that would need a capability this
/// build does not have are rendered as disabled with `—` — never a dialog that
/// only says "no endpoint".
library;

import 'package:flutter/material.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

import '../app_theme_store.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/motion/edumid_hud.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/widgets/icon_motion.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../features/settings/perf_setting_tile.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import 'student_parity.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

class StudentMoreScreen extends StatelessWidget {
  const StudentMoreScreen({
    super.key,
    required this.schoolName,
    this.schoolCode = sDash,
    this.studentName = sDash,
    this.onBlocked,
    this.onNav,
    this.onSignOut,
    this.onNotificationPrefs,
  });

  final String schoolName;

  /// Real school code + student name (from `GET /school/profile` and
  /// `GET /student/profile`, fed by the app shell); `—` when unavailable.
  final String schoolCode;
  final String studentName;

  final void Function(String title, String reason)? onBlocked;
  final void Function(String screenId)? onNav;

  /// `POST /auth/logout` (C61) — passed in by the shell.
  final Future<void> Function()? onSignOut;

  /// The C55 notification-preferences screen (live
  /// `GET/POST /notifications/preferences`).
  final VoidCallback? onNotificationPrefs;

  String get _initials {
    if (studentName == sDash) return '?';
    final p = studentName.trim().split(RegExp(r'\s+'));
    return p.length > 1
        ? (p.first[0] + p.last[0]).toUpperCase()
        : studentName.substring(0, 1).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;

    Widget group(String title, List<Widget> rows) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            StudentSectionTitle(text: title),
            EdumidHudCard(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
              child: Column(children: rows),
            ),
          ],
        );

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        StudentStagger(children: [
          // ---- hero ----
          EdumidHeroSurface(
            child: Row(children: [
              CircleAvatar(
                radius: 26,
                backgroundColor: Colors.white24,
                child: Text(_initials,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w700)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(studentName,
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 18,
                            fontWeight: FontWeight.w700)),
                    Text('$schoolCode · $schoolName',
                        style: const TextStyle(
                            color: Colors.white70, fontSize: 12)),
                  ],
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                    color: Colors.white.withOpacity(.18),
                    borderRadius: BorderRadius.circular(999)),
                child: Text(studentName == sDash ? sDash : 'ID Verified',
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w600)),
              ),
            ]),
          ),
          const SizedBox(height: 4),

          // ---- nav block (:3010-3020) ----
          StudentSectionTitle(text: 'ID card & links'),
          EdumidHudCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
            child: Column(children: [
              StudentListRow(
                icon: Icons.share,
                title: 'Social & Recognition',
                sub: 'Share your achievements',
                onTap: () => onNav?.call('social'),
              ),
              StudentListRow(
                icon: Icons.contact_page,
                title: 'vCard',
                sub: 'Download contact card (.vcf)',
                onTap: () => onNav?.call('vcard'),
              ),
              StudentListRow(
                icon: Icons.credit_card,
                title: 'My digital vCard',
                sub: 'Live data in the school design · encrypted link',
                onTap: () => onNav?.call('myvcard'),
              ),
              StudentListRow(
                icon: Icons.refresh,
                title: 'Reprint request',
                sub: 'Request a replacement card',
                onTap: () => onNav?.call('reprint'),
              ),
              StudentListRow(
                icon: Icons.qr_code,
                title: 'QR verification link',
                sub: 'Public, signed and time-limited',
                onTap: () => onNav?.call('qrverify'),
              ),
            ]),
          ),

          group('Student', [
            StudentListRow(
              icon: Icons.person,
              title: 'Profile',
              sub: 'Personal, admission, guardians, address',
              onTap: () => onNav?.call('profile'),
            ),
            StudentListRow(
              icon: Icons.schedule,
              title: 'Timetable',
              sub: 'Today’s periods (weekly view pending)',
              onTap: () => onNav?.call('timetable'),
            ),
            StudentListRow(
              icon: Icons.description,
              title: 'Documents',
              sub: 'ID card, circular, certificates, report card',
              onTap: () => onNav?.call('documents'),
            ),
            StudentListRow(
              icon: Icons.directions_bus,
              title: 'Transport',
              sub: 'Bus route, live tracking and pickup time',
              onTap: () => onNav?.call('bus'),
            ),
          ]),

          group('Preferences', [
            StudentListRow(
              icon: Icons.notifications_active,
              title: 'Notifications',
              sub: 'Channels sync through /notifications/preferences',
              onTap: () => onNotificationPrefs?.call(),
            ),
            ValueListenableBuilder<ThemeMode>(
              valueListenable: AppThemeStore.mode,
              builder: (context, mode, _) => SwitchListTile(
                contentPadding: EdgeInsets.zero,
                secondary: EdumidIconChip(
                  size: 40,
                  radius: 12,
                  child: IconMotion(
                    kind: motionForKey('theme'),
                    child: const Icon(Icons.dark_mode_outlined, size: 20),
                  ),
                ),
                value: mode == ThemeMode.dark,
                onChanged: (v) => AppThemeStore.setDark(v),
                title: const Text('Theme'),
                subtitle: Text(mode == ThemeMode.dark
                    ? 'Dark · Material You'
                    : 'Light · Material You'),
              ),
            ),
            const PerfSettingTile(),
            // Device capability this build does not ship (no local_auth
            // dependency) → shown disabled with `—`, never a fake toggle.
            ListTile(
              contentPadding: EdgeInsets.zero,
              enabled: false,
              leading: const Icon(Icons.fingerprint),
              title: const Text('Biometric unlock'),
              subtitle: Text('Not available on this build · $sDash'),
            ),
            const ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(Icons.language),
              title: Text('Language'),
              subtitle: Text('English (default)'),
            ),
          ]),

          group('Account', [
            StudentListRow(
              icon: Icons.school,
              title: 'School information',
              sub: '$schoolCode · $schoolName',
              onTap: () => showDialog<void>(
                context: context,
                builder: (ctx) => AlertDialog(
                  title: const Text('School information'),
                  content: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      StudentPfRow(label: 'School', value: schoolName),
                      StudentPfRow(label: 'School code', value: schoolCode),
                    ],
                  ),
                  actions: [
                    TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: const Text('Close')),
                  ],
                ),
              ),
            ),
            StudentListRow(
              icon: Icons.shield,
              title: 'Privacy & security',
              sub: 'Your session, scope and data policy',
              onTap: () => _openSecurity(context),
            ),
          ]),

          // ---- Session (:3049) ----
          const SizedBox(height: 18),
          EdumidHudCard(
            padding: const EdgeInsets.all(6),
            child: FilledButton.tonal(
              style: FilledButton.styleFrom(
                backgroundColor: cs.errorContainer,
                foregroundColor: cs.onErrorContainer,
                minimumSize: const Size.fromHeight(46),
              ),
              onPressed: onSignOut == null
                  ? null
                  : () async {
                      await onSignOut!();
                    },
              child: const Text('Log out'),
            ),
          ),
          const SizedBox(height: 16),
        ]),
      ],
    );
  }

  /// Real security facts for this session — no endpoint needed, nothing faked.
  void _openSecurity(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          ListTile(
            leading: EdumidIconChip(
                size: 40, radius: 12, child: const Icon(Icons.shield, size: 20)),
            title: const Text('Privacy & security'),
            subtitle: Text(
                'Student role · campus scope enforced by the server.',
                style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12)),
          ),
          const ListTile(
            leading: Icon(Icons.verified_user_outlined),
            title: Text('Campus scope'),
            subtitle: Text('Only your own campus and your own records.'),
          ),
          const ListTile(
            leading: Icon(Icons.key_outlined),
            title: Text('Session'),
            subtitle: Text(
                'Signed out revokes the session server-side (POST /auth/logout).'),
          ),
          const ListTile(
            leading: Icon(Icons.visibility_off_outlined),
            title: Text('What we never show'),
            subtitle: Text(
                'Your GPS, other students’ records, staff-only fields.'),
          ),
          const SizedBox(height: 8),
        ]),
      ),
    );
  }
}
