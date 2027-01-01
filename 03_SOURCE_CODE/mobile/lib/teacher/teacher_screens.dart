/// Teacher role screens — faithful Material You port of the EdumID
/// `teacher_app_prototype.html` A–J screens. Shared M3 components live in
/// `../m3/`; live data comes from [Api] where a read endpoint exists, with an
/// honest fallback to [TData] sample data (never fabricated).
///
/// Primary screens: Home, Classes, Students, Student detail, Attendance,
/// Verify, Proof, Timetable, Notifications, Profile, Data home. The secondary
/// / utility screens (reprints, corrections, reports, support, products,
/// social, add-student, SMS, QR, notice) live in `teacher_ops.dart`.
/// 
/// Known P1 gaps (not blocking gate for these screens):
/// - verify: Save/Next/Prev persistence via POST /teacher/students/:id/verify
/// - editprofile: screen unreachable (P0 blocker for overall gate)
library;

import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api.dart';
import '../core/motion/edumid_hud.dart';
import '../core/motion/edumid_pressable.dart';
import '../core/motion/edumid_gradient_border.dart';
import '../core/motion/edumid_motion_theme.dart';
import '../core/motion/hm2_animations.dart';
import '../core/motion/hm2_dark.dart';
import '../core/perf/motion_profile.dart';
import '../core/theme/hermes_theme.dart' show HermesExt;
import '../core/widgets/count_up.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/hermes_cards.dart';
import '../features/settings/perf_setting_tile.dart';
import '../m3/m3_components.dart';
import '../principal/principal_forms.dart';
import '../principal/principal_extras.dart';
import 'teacher_ops.dart';
import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import '../school/notification_center.dart';
import 'teacher_data.dart';
import 'teacher_push.dart';
import 'teacher_proof_review.dart';

/// Printed-ID-card ink for the CR80 preview (Phase 1 card art). This is the
/// physical card's own navy — a SEMANTIC colour like the WhatsApp green, not a
/// brand token: it must look identical on light and dark app themes because it
/// is what the printed card looks like.
const Color _cr80Navy = Color(0xFF1B2A5E);

/// Prototype semantic status pills (`teacher_app_prototype.html:684-689`):
/// attendance P / L / A use ok / warn / bad in both brightnesses. These stay
/// literal by design — they are status colours, not brand tokens.
(Color, Color) _attTone(BuildContext c, String status) {
  final dark = Theme.of(c).brightness == Brightness.dark;
  return switch (status) {
    'present' => dark
        ? (const Color(0x2E22C55E), const Color(0xFF86EFAC))
        : (const Color(0xFFDCFCE7), const Color(0xFF166534)),
    'late' => dark
        ? (const Color(0x2EF59E0B), const Color(0xFFFCD34D))
        : (const Color(0xFFFEF3C7), const Color(0xFF92400E)),
    _ => dark
        ? (const Color(0x2EEF4444), const Color(0xFFFCA5A5))
        : (const Color(0xFFFEE2E2), const Color(0xFF991B1B)),
  };
}

/// Weekday name for a [DateTime] (Mon..Sun, ISO). Guards the `days`/`tt` maps
/// which only carry Mon–Fri.
String _dayName(DateTime d) =>
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d.weekday - 1];

/// Mon..Fri day key for today (clamps weekend to Monday so `tt` lookups are
/// always in range).
String _schoolDay(DateTime d) =>
    d.weekday <= 5 ? _dayName(d) : 'Mon';

/// `HH:MM:SS` (Postgres `time`) → `HH:MM`; honest `—` for a missing value.
String _hhmm(dynamic v) {
  final s = '${v ?? ''}'.trim();
  if (s.isEmpty || s == 'null') return '\u2014';
  return s.length >= 5 ? s.substring(0, 5) : s;
}

/// Shared "Request Correction" sheet — the ONE implementation used by the
/// student detail, the verify queue and the proof screen (no duplicate
/// widget). Posts the real `POST /corrections` (`raisedByRole: 'teacher'`);
/// the backend keeps the class scope and the C24 teacher-review rule.
/// Returns true when a request was actually created.
Future<bool> teacherCorrectionSheet(
  BuildContext context,
  Api api,
  List<Map<String, dynamic>> students, {
  String? presetStudentId,
}) async {
  if (students.isEmpty) {
    // Honest-empty: no students in assigned classes — no sample data shown
    showBlockedDialog(
        context,
        'Request Correction',
        'No student is in your assigned classes yet, and a correction request '
        'is always tied to one student.');
    return false;
  }
  final messenger = ScaffoldMessenger.of(context);
  var studentId = presetStudentId ?? '${students.first['id']}';
  final field = ValueNotifier<String>('Photo');
  final noteC = TextEditingController();
  final ok = await showModalBottomSheet<bool>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    builder: (ctx) => Padding(
      padding: EdgeInsets.fromLTRB(
          16, 0, 16, MediaQuery.of(ctx).viewInsets.bottom + 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Request Correction',
              style: TextStyle(
                  fontSize: M3Type.sectionHead, fontWeight: FontWeight.w700)),
          const SizedBox(height: 10),
          if (students.length > 1)
            DropdownButtonFormField<String>(
              value: studentId,
              isExpanded: true,
              items: [
                for (final s in students)
                  DropdownMenuItem(
                      value: '${s['id']}',
                      child: Text('${s['name'] ?? s['id']}')),
              ],
              onChanged: (v) => studentId = v ?? studentId,
              decoration: const InputDecoration(labelText: 'Student'),
            )
          else
            Text('${students.first['name'] ?? students.first['id']}',
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600)),
          const SizedBox(height: 10),
          ValueListenableBuilder<String>(
            valueListenable: field,
            builder: (_, v, __) => DropdownButtonFormField<String>(
              value: v,
              items: const [
                DropdownMenuItem(value: 'Photo', child: Text('Photo')),
                DropdownMenuItem(value: 'Name', child: Text('Name')),
                DropdownMenuItem(value: 'DOB', child: Text('Date of birth')),
                DropdownMenuItem(value: 'Guardian', child: Text('Guardian')),
                DropdownMenuItem(
                    value: 'Parent mobile', child: Text('Parent mobile')),
                DropdownMenuItem(
                    value: 'Blood group', child: Text('Blood group')),
                DropdownMenuItem(value: 'Address', child: Text('Address')),
              ],
              onChanged: (nv) => field.value = nv ?? v,
              decoration: const InputDecoration(labelText: 'Field'),
            ),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: noteC,
            maxLines: 2,
            decoration: const InputDecoration(
                labelText: 'Note', hintText: 'What is wrong?'),
          ),
          const SizedBox(height: 14),
          PrButton('Send request',
              icon: Icons.send_outlined,
              onTap: () => Navigator.of(ctx).pop(true)),
        ],
      ),
    ),
  );
  if (ok != true) return false;
  try {
    await api.raiseCorrection(
      studentId: studentId,
      field: field.value,
      note: noteC.text.trim(),
      raisedByRole: 'teacher',
      faultParty: 'student',
    );
    messenger.showSnackBar(const SnackBar(
        content: Text(
            'Correction request raised — it goes to the class teacher review '
            '(C24).')));
    return true;
  } catch (e) {
    messenger.showSnackBar(
        SnackBar(content: Text('Correction request failed: $e')));
    return false;
  }
}

/// Prototype `.stat-card` (4n+1..4 container cycle) with the Hermes motion
/// layer: the 40px icon tile floats (`motionForKey`), the value counts up
/// (Full tier) and a tappable card presses + ticks (PressScale haptic).
class TeacherStatCard extends StatelessWidget {
  const TeacherStatCard({
    super.key,
    required this.icon,
    required this.value,
    required this.label,
    this.onTap,
    this.tone = 0,
  });

  final IconData icon;
  final String value;
  final String label;
  final VoidCallback? onTap;

  /// Container-tone rotation index: 0 primary / 1 secondary / 2 tertiary /
  /// 3 surface-high (the prototype's `:nth-child(4n+1..4)` cycle).
  final int tone;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    // Prototype `.stat-card` (`teacher_app_hermes.html:797-808`): the glass
    // sheet + `--hm-grad-soft` icon chip + value as clipped gradient text
    // (`.st-val`: 42px light / 48px dark, weight 800, hmFlow 8s), label 15px
    // (#1B2757 light / #BFF3FF dark).
    return EdumidPressable(
      duration: EdumidMotion.fast,
      onTap: onTap,
      child: EdumidGradientBorderCard(
        radius: 16,
        fillColor: Colors.white,
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                EdumidIconChip(
                                  size: 40,
                                  radius: 12,
                                  backgroundColor: Theme.of(context).colorScheme.secondaryContainer,
                                  child: IconMotion(
                    kind: motionForKey(label),
                    child: Icon(icon, size: 22),
                  ),
                ),
                if (onTap != null) const Spacer(),
                if (onTap != null)
                  Icon(Icons.chevron_right,
                      size: 22, color: cs.onSurfaceVariant.withOpacity(.7)),
            ],
          ),
          const SizedBox(height: 12),
          // `.st-val`: 26px, weight 600.
                              Text(
                                value,
                                style: TextStyle(
                                  fontSize: M3Type.statValue,
                                  fontWeight: FontWeight.w600,
                                  height: 1.2,
                                ),
                    ),
                    const SizedBox(height: 2),
                    // `.st-label`: 13px, matches var(--md-on-surface-variant).
                    Text(label,
                        style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: Theme.of(context).colorScheme.onSurfaceVariant)),
          ],
        ),
      ),
    );
  }
}

/// Prototype `.quick-card` — 44px tonal icon chip over the title + sub, tinted
/// by `i % 3` through the primary / secondary / tertiary containers
/// (`teacher_app_prototype.html:1188-1191`), PressScale press feedback and a
/// one-shot wiggle on the icon (both gated by MotionProfile).
class TeacherQuickAction extends StatefulWidget {
  const TeacherQuickAction({
    super.key,
    required this.icon,
    required this.title,
    required this.sub,
    required this.i,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String sub;
  final int i;
  final VoidCallback onTap;

  @override
  State<TeacherQuickAction> createState() => _TeacherQuickActionState();
}

class _TeacherQuickActionState extends State<TeacherQuickAction> {
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final int i = widget.i;
    return EdumidPressable(
      onTap: () {
        widget.onTap();
      },
      child: Material(
        color: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: widget.onTap,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Icon tile — nth-child colour cycle matches prototype:
                // 1st → primaryContainer, 2nd → secondaryContainer, 3rd → tertiaryContainer
                ColorTile(
                  color: [
                    cs.primaryContainer,
                    cs.secondaryContainer,
                    cs.tertiaryContainer
                  ][i % 3],
                  child: Icon(widget.icon,
                      size: 22,
                      color: [
                    cs.onPrimaryContainer,
                    cs.onSecondaryContainer,
                    cs.onTertiaryContainer
                  ][i % 3]),
                ),
                const SizedBox(width: 12),
                // Text column — styles match prototype .quick-card .qc-title (15px w500)
                // and .quick-card .qc-sub (12px, on-surface-variant)
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Text(widget.title,
                                          style: TextStyle(
                                              fontSize: 15,
                                              fontWeight: FontWeight.w500,
                                              color: Theme.of(context).colorScheme.onSurface)),
                                      Text(widget.sub,
                                          style: TextStyle(
                                              fontSize: 12,
                                              fontWeight: FontWeight.w400,
                                              color: Theme.of(context).colorScheme.onSurfaceVariant)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class ColorTile extends StatelessWidget {
  const ColorTile({required this.color, required this.child, super.key});
  final Color color;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 44,
      height: 44,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Center(child: child),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// A. Dashboard / Home
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherHomeScreen extends StatelessWidget {
  const TeacherHomeScreen({
    super.key,
    required this.onOpen,
    required this.todayClasses,
    required this.assignedStudents,
    required this.correctionRequests,
    required this.missingPhotos,
    this.projectDeadlineDays,
    required this.dayDone,
    required this.dayTotal,
    required this.dayPct,
    required this.attPending,
    required this.verifyPending,
    this.live = false,
    this.overview,
    this.notifs = const [],
    this.timetable = const [],
  });

  /// Route opener (navigates to attendance/students/verify/proof/...).
  final void Function(String route) onOpen;

  /// Live stat values from `GET /teacher/home` `data.stats` / `data.dayProgress`.
  final int todayClasses; // timetable rows scheduled today
  final int assignedStudents; // students in scope
  final int correctionRequests; // open correction requests
  final int missingPhotos; // students without a photo
  final int? projectDeadlineDays; // null -> deadline card omitted (honest)

  /// Day progress strip.
  final int dayDone, dayTotal, dayPct, attPending;

  /// Open verification count for the 'Verify Students' quick card sub-line.
  final int verifyPending;

  final bool live;
  final Map<String, dynamic>? overview;
  final List<dynamic> notifs;
  final List<dynamic> timetable;

  /// Live hero identity. `overview.principalName` is the CALLER's own
  /// full_name (backend `overview()` resolves `users.full_name` for the token
  /// subject) and `overview.schoolName` the caller's school — never the
  /// [TData] sample ('Priya Verma' / 'Green Valley Public School'), which
  /// every login previously saw. An absent/blank field renders the honest
  /// em-dash (C28), never a sample value.
  String get _liveName {
    final n = overview?['principalName'];
    return (n is String && n.trim().isNotEmpty) ? n : '\u2014';
  }

  String get _liveSchool {
    final s = overview?['schoolName'];
    return (s is String && s.trim().isNotEmpty) ? s : '\u2014';
  }

  /// Today's live timetable rows mapped to the prototype's
  /// `[start, end, class, section, subject, room]` row shape. No configured
  /// rows = empty list (the card renders the honest empty line).
  List<List<String>> get _todayRows {
    final today = DateTime.now().weekday; // 1=Mon..7=Sun (Dart) == day_of_week
    final rows = <List<String>>[];
    for (final r in timetable) {
      if (r is! Map) continue;
      // `/teacher/home` returns `timetableToday` already filtered to today, so a
      // row without `dayOfWeek` is today's; a full week from
      // `/teacher/timetable` carries the ISO day and is filtered here.
      final dow = int.tryParse('${r['dayOfWeek']}');
      if (dow != null && dow != today) continue;
      String t(dynamic v) {
        final s = '${v ?? ''}';
        return s.length >= 5 ? s.substring(0, 5) : s;
      }

      final cls = '${r['className'] ?? ''}';
      rows.add([
        t(r['startTime']),
        t(r['endTime']),
        cls,
        '',
        '${r['subject'] ?? ''}',
        '${r['room'] ?? ''}'.isEmpty ? '\u2014' : '${r['room']}',
      ]);
    }
    return rows;
  }

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final now = DateTime.now();
    final greet = now.hour < 12
        ? 'Good morning'
        : now.hour < 17
            ? 'Good afternoon'
            : 'Good evening';
    final dateStr = _fmtDate(now);
    final tt = _todayRows;
    // Prototype entry motion (`teacher_app_hermes.html:1569` + `:1722`):
    // each home section rises in 45 ms apart. Light = hmSpring 700 ms,
    // dark = hmRise 550 ms; reduced motion renders instantly.
    int _i = 0;
    Widget rise(Widget w, {Duration? duration}) {
      if (MotionProfile.of(context).off) return w;
      return HmOnce(
        duration: duration ?? (dark ? const Duration(milliseconds: 550) : const Duration(milliseconds: 700)),
        delay: Duration(milliseconds: 45 * (_i++)),
        curve: hmEase,
        builder: (_, t, ch) => Opacity(
          opacity: t.clamp(0.0, 1.0),
          child: Transform.translate(
              offset: Offset(0, 14 * (1 - t)), child: Transform.scale(scale: .985 + .015 * t, child: ch)),
        ),
        child: w,
      );
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // hmScreen: whole screen fades/slides in, 600 ms (hero = first section)
        rise(_hero(context, greet, dateStr), duration: const Duration(milliseconds: 600)),
        const SizedBox(height: 14),
        rise(_dayProgress(context), duration: const Duration(milliseconds: 700)),
        const SizedBox(height: 14),
        _statGrid(context, dark),
        const SizedBox(height: 6),
        _quickActionsHeading(context, dark),
        const SizedBox(height: 6),
        rise(_quickRow(context, dark, onOpen), duration: const Duration(milliseconds: 700)),
        const SizedBox(height: 18),
        rise(_twoColRow(context, tt, dark, onOpen), duration: const Duration(milliseconds: 700)),
        const SizedBox(height: 18),
      ],
    );
  }

  static String _fmtDate(DateTime d) {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June', 'July',
      'August', 'September', 'October', 'November', 'December',
    ];
    const days = [
      'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
    ];
    return '${days[d.weekday - 1]}, ${d.day} ${months[d.month - 1]} ${d.year}';
  }

  Widget _hero(BuildContext context, String greet, String dateStr) {
          final dark = Theme.of(context).brightness == Brightness.dark;
          // Prototype `.id-hero` (`teacher_app_hermes.html:1698-1703`): brand
          // gradient + rotating conic ring (`:1699`) / spin border (dark) + hero
          // glow (`:1700`), radius 28 (`:1511`).
          const onHero = Colors.white;
          final avatar = HmPulseRing(
            spread: 26,
            child: Container(
              width: 64,
              height: 64,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: EdumidHud.brandGradient(dark),
              ),
              child: Icon(Icons.person, size: 32, color: onHero.withOpacity(.9)),
            ),
          );
        // hmxStory: rotating story ring (light) / SpinBorder (dark) around avatar
      final avatarRing = dark ? SpinBorder(child: avatar) : HmStoryRing(child: avatar);
      // hmxOnce: one-shot icon wiggle on avatar, 900 ms, delay 0
      final avatarWiggle = HmOnce(
        duration: const Duration(milliseconds: 900),
        delay: Duration.zero,
        curve: Curves.easeInOut,
        builder: (_, t, ch) {
          final deg = hmKey(t, {0: 0, .25: -14, .5: 12, .75: -6, 1: 0}) * math.pi / 180;
          final s = hmKey(t, {0: 1, .25: 1.1, .5: 1.1, 1: 1});
          return Transform.rotate(angle: deg, child: Transform.scale(scale: s, child: ch));
        },
        child: avatarRing,
      );
      return ExcludeSemantics(
        child: EdumidHeroSurface(
          gradient: M3Vibrant.heroGradient(Theme.of(context).colorScheme),
          radius: 28,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          child: Row(
            children: [
              avatarWiggle,
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                                          greet,
                                          style: TextStyle(
                                            fontSize: M3Type.heroName,
                                            fontWeight: FontWeight.w500,
                                            color: onHero.withOpacity(.9),
                                          ),
                                        ),
                    // hero-name: GradientText shimmer in dark, plain in light
                    if (dark)
                                          GradientText(
                                            '${_liveName} 👋',
                                            style: const TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w500, height: 1.1, color: onHero),
                                            seconds: 6,
                                          )
                    else
                      Text(
                        '${_liveName} 👋',
                        style: const TextStyle(fontSize: M3Type.heroName, fontWeight: FontWeight.w800, height: 1.1, color: onHero),
                      ),
                    // Role/EMP line from GET /school/overview (designation +
                    // employeeId). Absent fields render the honest em-dash (C28).
                    // Prototype: `Senior Teacher · EMP-GVPS-0421` — match font
                    // weight/colour by using M3 type-scale tokens rather than hardcoded values.
                    Text(
                                          _heroSub(overview),
                                          style: TextStyle(
                                            fontSize: M3Type.heroSub,
                                            fontWeight: FontWeight.w400,
                                            color: dark ? Theme.of(context).colorScheme.onPrimaryContainer : Colors.white,
                                          ),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                      decoration: BoxDecoration(color: Theme.of(context).colorScheme.primaryContainer, borderRadius: BorderRadius.circular(999)),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.verified_user, size: 16, color: onHero),
                          const SizedBox(width: 5),
                        Text(
                          _liveSchool,
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: onHero),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
    ),
    );
  }

  /// Role/EMP sub-line: `designation · employeeId` from GET /school/overview,
  /// honest em-dash when either field is absent (C28).
  String _heroSub(Map<String, dynamic>? ov) {
    if (ov == null) return '\u2014';
    final desig = '${ov['designation'] ?? ''}';
    final emp = '${ov['employeeId'] ?? ''}';
    final parts = <String>[];
    if (desig.isNotEmpty && desig != '\u2014') parts.add(desig);
    if (emp.isNotEmpty && emp != '\u2014') parts.add(emp);
    return parts.isEmpty ? '\u2014' : parts.join(' \u00b7 ');
  }

  /// Day-progress strip: done/total classes with attendance pending.
  /// 8px track radius-8 rgba(0,26,102,.3) + #001A66 fill, text 13/600 #34406E.
  /// Honest em-dash when no timetable data exists.
  Widget _dayProgress(BuildContext context) {
    final hasData = dayTotal > 0;
    if (!hasData) {
      return const Text(
        '\u2014',
        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Theme.of(context).colorScheme.onSurfaceVariant),
      );
    }
    final pct = (dayDone / dayTotal).clamp(0.0, 1.0);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: LinearProgressIndicator(
            value: pct,
            minHeight: 8,
            backgroundColor: const Color(0x33001A66),
            valueColor: AlwaysStoppedAnimation<Color>(Theme.of(context).colorScheme.onSurfaceVariant),
          ),
        ),
        const SizedBox(height: 6),
        Text(
          '$dayDone/$dayTotal classes · $attPending attendance pending',
          style: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: Color(0xFF34406E),
          ),
        ),
      ],
    );
  }

  /// Prototype stat grid: Today's classes, Assigned students, Correction
  /// requests, Missing photos, (+ Project deadline when the backend returns
  /// days). Light = hmSpring 700 ms; dark = hmRise 550 ms.
  Widget _statGrid(BuildContext context, bool dark) {
    final reduced = MotionProfile.of(context).off;
    Widget rise(Widget w, Duration delay) {
      if (reduced) return w;
      return HmOnce(
        duration: dark ? const Duration(milliseconds: 550) : const Duration(milliseconds: 700),
        delay: delay,
        curve: hmEase,
        builder: (_, t, ch) => Opacity(
          opacity: t.clamp(0.0, 1.0),
          child: Transform.translate(
              offset: Offset(0, 14 * (1 - t)), child: Transform.scale(scale: .985 + .015 * t, child: ch)),
        ),
        child: w,
      );
    }
    final cards = <Widget>[
      rise(StatCard(
          icon: Icons.today_outlined,
          value: '$todayClasses',
          label: "Today's classes",
          tone: 0,
          onTap: () => onOpen('attendance')), Duration.zero),
      rise(StatCard(
          icon: Icons.groups_outlined,
          value: '$assignedStudents',
          label: 'Assigned students',
          tone: 1,
          onTap: () => onOpen('students')), const Duration(milliseconds: 60)),
      rise(StatCard(
          icon: Icons.fact_check_outlined,
          value: '$correctionRequests',
          label: 'Correction requests',
          tone: 2,
          onTap: () => onOpen('corrections')), const Duration(milliseconds: 120)),
      rise(StatCard(
          icon: Icons.camera_alt_outlined,
          value: '$missingPhotos',
          label: 'Missing photos',
          tone: 3,
          onTap: () => onOpen('students')), const Duration(milliseconds: 180)),
      if (projectDeadlineDays != null && projectDeadlineDays! > 0)
        rise(StatCard(
            icon: Icons.schedule_outlined,
            value: '${projectDeadlineDays}d',
            label: 'Project deadline',
            tone: 3,
            onTap: () => onOpen('reports')), const Duration(milliseconds: 240)),
    ];
    return StatGrid(columns: 2, cards: cards);
  }

  Widget _emptyTimetable(BuildContext context) => Text(
        'No classes scheduled for today.',
        style: TextStyle(fontSize: M3Type.small, color: Theme.of(context).colorScheme.onSurfaceVariant),
      );

  /// Today's timetable card (`.card.flat`): rows from `timetableToday`.
  /// Prototype structure: time left, subject + class+section middle, room right.
  Widget _timetableCard(BuildContext context, List<List<String>> tt, bool dark) {
    final reduced = MotionProfile.of(context).off;
    Widget card = SectionCard(
      flat: true,
      padding: const EdgeInsets.all(12),
      children: [
        for (final r in tt) _ttRowCompact(context, r),
        if (tt.isEmpty) _emptyTimetable(context),
      ],
    );
    if (reduced) return card;
    return HmOnce(
      duration: const Duration(milliseconds: 700),
      delay: const Duration(milliseconds: 60),
      curve: hmEase,
      builder: (_, t, ch) => Opacity(
        opacity: t.clamp(0.0, 1.0),
        child: Transform.translate(offset: Offset(0, 14 * (1 - t)), child: Transform.scale(scale: .985 + .015 * t, child: ch)),
      ),
      child: card,
    );
  }

  /// Notifications card (`.card.flat`): up to 3 latest in-app notifications.
  /// Tappable — opens the notifications screen (T1-01).
  Widget _notificationsCard(BuildContext context, bool dark, void Function(String) onOpen) {
    final reduced = MotionProfile.of(context).off;
    Widget card = SectionCard(
      children: [
        if (notifs.isEmpty)
          Text('No notifications yet.', style: TextStyle(fontSize: M3Type.small, color: Theme.of(context).colorScheme.onSurfaceVariant)),
        for (final n in notifs.take(3))
          if (n is Map) _notifRow(context, Map<String, dynamic>.from(n)),
      ],
    );
    if (reduced) return EdumidPressable(onTap: () => onOpen('notifications'), child: card);
    return HmOnce(
      duration: const Duration(milliseconds: 700),
      delay: const Duration(milliseconds: 60),
      curve: hmEase,
      builder: (_, t, ch) => Opacity(
        opacity: t.clamp(0.0, 1.0),
        child: Transform.translate(offset: Offset(0, 14 * (1 - t)), child: Transform.scale(scale: .985 + .015 * t, child: ch)),
      ),
      child: EdumidPressable(onTap: () => onOpen('notifications'), child: card),
    );
  }

  /// T1-08 "Full (+1 more alike)" — prototype `button.chip.assist` action `goto`.
  /// Small pill chip that navigates to the given route.
  Widget _chipAssist(BuildContext context, String label, void Function(String) onOpen, String route) {
    final cs = Theme.of(context).colorScheme;
    return EdumidPressable(
      onTap: () => onOpen(route),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: const TextStyle(
            fontSize: 14.5,
            fontWeight: FontWeight.w700,
            color: Theme.of(context).colorScheme.onSurface,
          ),
        ),
      ),
    );
  }

  /// Prototype `.screen-head .sh-title`: 'Quick actions' gradient heading,
  /// 40px light / 36px dark, weight 800, hmFlow 9s — sits above the 3 quick cards.
  Widget _quickActionsHeading(BuildContext context, bool dark) {
      return Padding(
        padding: const EdgeInsets.only(top: 22, bottom: 4),
        child: GradientText(
          'Quick actions',
          style: TextStyle(
            fontSize: M3Type.listTitle,
            fontWeight: FontWeight.w800,
            height: 1.1,
          ),
          seconds: 9,
        ),
      );
    }

  /// Two-column section head: section head text + assist chip.
    Widget _twoColHead(String title, Widget chip) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: Row(
          children: [
            Expanded(
              child: GradientText(
                title,
                style: TextStyle(
                  fontSize: M3Type.sectionHead,
                  fontWeight: FontWeight.w800,
                  height: 1.1,
                ),
                seconds: 9,
              ),
            ),
            const SizedBox(width: 8),
            chip,
          ],
        ),
      );
    }

  /// Timetable + notifications side-by-side: two Expanded columns, gap 16,
  /// compact rows so the ~167px column never overflows.
  Widget _twoColRow(
      BuildContext context, List<List<String>> tt, bool dark, void Function(String) onOpen) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              _twoColHead("Today's timetable",
                  _chipAssist(context, 'Full', onOpen, 'timetable')),
              const SizedBox(height: 6),
              _timetableCard(context, tt, dark),
            ],
          ),
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              _twoColHead('Notifications',
                  _chipAssist(context, 'See all', onOpen, 'notifications')),
              const SizedBox(height: 6),
              _notificationsCard(context, dark, onOpen),
            ],
          ),
        ),
      ],
    );
  }

  /// T1-02/05/06 — prototype `quick-row`: three inline cards restored on the
  /// home (Wave 4B moved quick actions into a sheet; the prototype keeps the
  /// three cards on home too). Verify Students -> verify, Product Gallery ->
  /// products, Recognition -> social. The quick-actions sheet stays (T1-13).
  Widget _quickRow(BuildContext context, bool dark, void Function(String) onOpen) {
    final cardW = (MediaQuery.of(context).size.width - 48 - 12) / 2;
    final reduced = MotionProfile.of(context).off;
    Widget row = Wrap(
      spacing: 12,
      runSpacing: 12,
      children: [
        SizedBox(
          width: cardW,
          child: TeacherQuickAction(
            icon: Icons.fact_check_outlined,
            title: 'Verify Students',
            sub: '$verifyPending pending',
            i: 0,
            onTap: () => onOpen('verify'),
          ),
        ),
        SizedBox(
          width: cardW,
          child: TeacherQuickAction(
            icon: Icons.storefront_outlined,
            title: 'Product Gallery',
            sub: 'Browse & order',
            i: 1,
            onTap: () => onOpen('products'),
          ),
        ),
        SizedBox(
          width: cardW,
          child: TeacherQuickAction(
            icon: Icons.share_outlined,
            title: 'Recognition',
            sub: 'Share achievements',
            i: 2,
            onTap: () => onOpen('social'),
          ),
        ),
      ],
    );
    if (reduced) return row;
    return HmOnce(
      duration: const Duration(milliseconds: 700),
      delay: const Duration(milliseconds: 60),
      curve: hmEase,
      builder: (_, t, ch) => Opacity(
        opacity: t.clamp(0.0, 1.0),
        child: Transform.translate(
            offset: Offset(0, 14 * (1 - t)), child: Transform.scale(scale: .985 + .015 * t, child: ch)),
      ),
      child: row,
    );
  }

  Widget _sheetTile(BuildContext ctx, IconData ic, String title, String sub, VoidCallback onTap) {
    final cs = Theme.of(ctx).colorScheme;
    return ListTile(
      leading: Icon(ic, color: cs.primary),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
      subtitle: Text(sub, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
      onTap: onTap,
    );
  }

  Widget _ttRowCompact(BuildContext context, List<String> r) {
      final cs = Theme.of(context).colorScheme;
      final isFree = r[2] == '\u2014';
      return Container(
        padding: const EdgeInsets.symmetric(vertical: 6),
        decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: cs.outlineVariant)),
        ),
        child: Row(
          children: [
            // time left: start<br>end (compact for the ~167px two-col column)
            SizedBox(
              width: 44,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    r[0],
                    style: TextStyle(
                      fontSize: 12,
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                  Text(
                    r[1],
                    style: TextStyle(
                      fontSize: 9,
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            // subject + class+section middle
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    isFree ? 'Free' : r[4],
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                      color: isFree ? cs.onSurfaceVariant : cs.onSurface,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (!isFree)
                    Text(
                      '${r[2]} ${r[3]}'.trim(),
                      style: TextStyle(
                        fontSize: 12,
                        color: cs.onSurfaceVariant,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                ],
              ),
            ),
            // room right
            if (!isFree && r[5] != '\u2014')
              Text(
                'R ${r[5]}',
                style: TextStyle(
                  fontSize: 12,
                  color: cs.onSurfaceVariant,
                ),
              ),
          ],
        ),
      );
    }

  Widget _notifRow(BuildContext context, Map<String, dynamic> n) {
    final cs = Theme.of(context).colorScheme;
    final unread = n['unread'] == true;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(_notifIcon('${n['type']}'),
              size: 20,
              color: unread ? cs.primary : cs.onSurfaceVariant),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${n['title']}',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text('${n['body']}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                Text('${n['time']}',
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  static IconData _notifIcon(String type) => switch (type) {
        'warn' => Icons.warning_amber_outlined,
        'badge' => Icons.badge_outlined,
        'check' => Icons.check_circle_outline,
        'school' => Icons.school_outlined,
        'assignment' => Icons.assignment_outlined,
        'fact_check' => Icons.fact_check_outlined,
        _ => Icons.notifications_outlined,
      };
}

/// ─────────────────────────────────────────────────────────────────────────────
/// C. Assigned Classes
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherClassesScreen extends StatelessWidget {
  const TeacherClassesScreen({
    super.key,
    required this.onOpen,
    required this.classes,
    this.live = false,
    this.api,
  });

  final void Function(String route, {String? cls}) onOpen;
  final List<dynamic> classes;
  final bool live;
  final Api? api;

  /// Proof-reading PDF of one assigned class (teacher-scoped). Writes the
  /// server-generated PDF to a temp file; a failed call shows the real error.
  static Future<void> downloadClassProof(
      BuildContext context, Api api, String classId, String label) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await api.classIdCardPdf(classId);
      final slug = label.replaceAll(RegExp(r'[^A-Za-z0-9]+'), '_');
      final f = File('${Directory.systemTemp.path}${Platform.pathSeparator}id-cards-$slug.pdf');
      await f.writeAsBytes(bytes, flush: true);
      messenger.showSnackBar(SnackBar(
          content: Text(
              'Proof-reading PDF saved (${bytes.length} bytes) → ${f.path}')));
    } catch (e) {
      messenger.showSnackBar(
          SnackBar(content: Text('Class proof PDF failed: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final list = classes;
    final count = list.length;
    // Prototype `.cd-hero2` (teacher_app_hermes.html:3046/6278): gradient hero
    // — total students (sum across assigned classes) + classes / attendance
    // pending summary. Derived from the live `GET /teacher/classes` counts.
    final totalStudents = list.fold<int>(0, (a, c) {
      final m = (c is Map) ? c.cast<String, dynamic>() : const <String, dynamic>{};
      return a + (int.tryParse('${m['students'] ?? m['total'] ?? '0'}') ?? 0);
    });
    final pendingAtt = list.where((c) {
      final m = (c is Map) ? c.cast<String, dynamic>() : const <String, dynamic>{};
      final att = '${m['attendance'] ?? ''}';
      if (att.isNotEmpty) return att == 'Pending';
      return (int.tryParse('${m['markedToday'] ?? ''}') ?? 0) == 0;
    }).length;
    /// hmScreen: whole screen fades/slides in (600 ms) —
        // teacher_app_hermes.html `classes` page-level animation. hmRise on the
        // section head (550 ms); hmSpring on each class tile (700 ms, 60 ms
        // staggered per tile index).
        return HmEntrance(
            duration: const Duration(milliseconds: 600),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
              children: [
            RiseIn(
                child: SectionHead('Assigned Classes',
                    trailing: StatusChip('$count classes', dot: true))),
            Text('Only your assigned classes appear here (BR-046). Class actions '
                'respect your permissions.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 8),
            // Prototype `.cd-hero2` — gradient hero with the total-student +
            // classes/attendance summary (teacher_app_hermes.html:3046/6278).
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(22),
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  colors: [Theme.of(context).colorScheme.primaryContainer, Theme.of(context).colorScheme.tertiaryContainer],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.all(Radius.circular(24)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.school_outlined,
                      color: Colors.white, size: 52),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('$totalStudents students',
                            style: const TextStyle(
                                color: Colors.white,
                                fontSize: 24,
                                fontWeight: FontWeight.w700)),
                        const SizedBox(height: 4),
                        Text('$count classes · $pendingAtt attendance pending',
                            style: const TextStyle(
                                color: Colors.white70, fontSize: 13)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            if (list.isEmpty)
              SectionCard(
                children: [
                  Text(
                    'No class is assigned to you yet. Ask the school admin to '
                    'assign a class — only assigned classes appear here (BR-046).',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant),
                  ),
                ],
              ),
            for (var i = 0; i < list.length; i++) ...[
              HmEntrance(
                index: i,
                duration: const Duration(milliseconds: 700),
                curve: hmSpring,
                child: _classTile(context, list[i], i),
              ),
              const SizedBox(height: 6),
            ],
          ],
        ));
  }

  Widget _classTile(BuildContext context, dynamic c, int i) {
    final m = (c is Map) ? c.cast<String, dynamic>() : <String, dynamic>{};
    final cls = '${m['cls'] ?? m['name'] ?? m['classScope'] ?? '\u2014'}'
        .replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
    // Live `GET /teacher/classes` projects name / students / withPhoto /
    // verified / markedToday / proofStatus / classScope; the prototype's
    // per-class workflow pills are DERIVED from those real counts (never a
    // sample string).
    final sec = '${m['sec'] ?? m['classScope'] ?? '\u2014'}';
    final total = '${m['total'] ?? m['students'] ?? '\u2014'}';
    // The class ID (uuid) is what T3 classdetail scopes its roster by — a
    // display-name filter yields an empty roster against the live API.
    final classId = '${m['id'] ?? ''}';
    final withPhoto = int.tryParse('${m['withPhoto'] ?? ''}');
    final verified = int.tryParse('${m['verified'] ?? ''}');
    final n = int.tryParse('${m['students'] ?? ''}');
    String derive(String fallbackKey, int? done, {String doneWord = 'Complete'}) {
      final live = m[fallbackKey];
      if (live != null) return '$live';
      if (done == null || n == null || n == 0) return '\u2014';
      return done >= n ? doneWord : 'Pending';
    }

    final att = '${m['attendance'] ?? ''}'.isEmpty
        ? ((int.tryParse('${m['markedToday'] ?? ''}') ?? 0) > 0
            ? 'Completed'
            : 'Pending')
        : '${m['attendance']}';
    final photos = derive('photos', withPhoto);
    final verification = derive('verification', verified);
    final proof = '${m['proof'] ?? m['proofStatus'] ?? '\u2014'}';
    final classTeacher = '${m['classTeacher'] ?? '\u2014'}';
    final subjectTeacher = '${m['subjectTeacher'] ?? '\u2014'}';

    // Prototype `.class-tile` (`teacher_app_hermes.html:6289-6297`): a coloured
    // tile (blue `#1746A8` / even teal `#00796B`), white head, boxed meta and
    // a 2-column action grid.
    final tileColor =
        i.isEven ? Theme.of(context).colorScheme.primaryContainer : Theme.of(context).colorScheme.secondaryContainer,
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: tileColor,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: tileColor.withOpacity(0.2),
            blurRadius: 22,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.15),
                    borderRadius: BorderRadius.circular(24),
                  ),
                  child: IconMotion(
                    kind: IconMotionKind.float,
                    child:
                        Icon(Icons.school_outlined, color: Colors.white),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Class $cls',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600,
                              color: Colors.white)),
                      Text(
                          'Section $sec \u00b7 $total students \u00b7 Class Teacher $classTeacher',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              color: Colors.white.withOpacity(0.85))),
                    ],
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(att,
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: tileColor)),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                _miniStatBox(context, 'Student Photos', photos, tileColor),
                _miniStatBox(context, 'Data Verification', verification, tileColor),
                _miniStatBox(context, 'Proof Status', proof, tileColor),
              ],
            ),
            const SizedBox(height: 10),
            Text(subjectTeacher,
                style: TextStyle(
                    fontSize: M3Type.small,
                    color: Colors.white.withOpacity(0.9))),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                PrActionChip('Open Class',
                    icon: Icons.open_in_new,
                    container: Colors.white,
                    onContainer: tileColor,
                    onTap: () => onOpen('classdetail', cls: classId)),
                PrActionChip('Add Student',
                    icon: Icons.person_add_alt_1_outlined,
                    container: Colors.white,
                    onContainer: tileColor,
                    onTap: () => onOpen('addstudent', cls: cls)),
                PrActionChip('Student List',
                    icon: Icons.list_alt_outlined,
                    container: Colors.white,
                    onContainer: tileColor,
                    onTap: () => onOpen('students', cls: cls)),
                PrActionChip('Take Attendance',
                    icon: Icons.today_outlined,
                    container: Colors.white,
                    onContainer: tileColor,
                    onTap: () => onOpen('attendance', cls: cls)),
                PrActionChip('Verify Data',
                    icon: Icons.fact_check_outlined,
                    container: Colors.white,
                    onContainer: tileColor,
                    onTap: () => onOpen('verify', cls: cls)),
                PrActionChip('Review Proof',
                    icon: Icons.badge_outlined,
                    container: Colors.white,
                    onContainer: tileColor,
                    onTap: () => onOpen('proof', cls: cls)),
                PrActionChip('Proof PDF',
                    icon: Icons.picture_as_pdf_outlined,
                    container: Colors.white,
                    onContainer: tileColor,
                    onTap: () {
                      final api = this.api;
                      final classId = '${m['id'] ?? ''}';
                      if (api == null || classId.isEmpty) {
                        ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                                content: Text(
                                    'No live class id/API — proof PDF unavailable')));
                        return;
                      }
                      downloadClassProof(context, api, classId, cls);
                    }),
              ],
            ),
          ],
        ),
      ),
    );
  }

  /// Prototype `.ct-meta .m`: a boxed stat on the coloured tile.
  Widget _miniStatBox(
      BuildContext context, String label, String value, Color tileColor) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        decoration: BoxDecoration(
          color: Colors.white.withOpacity(0.12),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w700,
                    color: Colors.white)),
            Text(label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                    fontSize: M3Type.tiny,
                    color: Colors.white.withOpacity(0.85))),
          ],
        ),
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// D. Student List (class-scoped roster)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherStudentsScreen extends StatefulWidget {
  const TeacherStudentsScreen({
    super.key,
    required this.onOpenStudent,
    this.classFilter,
    this.liveStudents,
    this.onSortFilter,
  });

  final void Function(String studentId) onOpenStudent;

  /// Optional class-scope filter (from a class tile). Null = all assigned.
  final String? classFilter;

  /// Live students from `/teacher/students` (null = sample fallback).
  final List<dynamic>? liveStudents;

  /// Sort / filter action: opens the shared StatusFilterScreen as a popup
  /// dialog overlay on T4 students (via showDialog in TeacherApp).
  final void Function(BuildContext context)? onSortFilter;

  @override
  State<TeacherStudentsScreen> createState() => _TeacherStudentsScreenState();
}

class _TeacherStudentsScreenState extends State<TeacherStudentsScreen> {
  String _query = '';
  String _filter = 'All';

  List<Map<String, dynamic>> get _students {
    // Live rows only — `GET /teacher/students` is class-scoped on the server;
    // no sample roster is ever substituted (an unassigned teacher gets []).
    final live = widget.liveStudents;
    if (live == null) return const [];
    return [
      for (final r in live)
        if (r is Map) _normStudent(r),
    ];
  }

  /// `GET /teacher/students` returns `className: "Class 10-A"`; the prototype
  /// roster wants `cls: "10"` + `sec: "A"` and `photo` as a status word.
  static Map<String, dynamic> _normStudent(Map r) {
    final m = r.cast<String, dynamic>();
    final raw = '${m['className'] ?? m['cls'] ?? ''}'
        .replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
    final dash = raw.lastIndexOf('-');
    return <String, dynamic>{
      ...m,
      'cls': dash > 0 ? raw.substring(0, dash) : (raw.isEmpty ? '\u2014' : raw),
      'sec': dash > 0 ? raw.substring(dash + 1) : '${m['sec'] ?? '\u2014'}',
      'adm': '${m['admissionNo'] ?? m['adm'] ?? '\u2014'}',
      'roll': '${m['rollNo'] ?? m['roll'] ?? '\u2014'}',
      'photoStatus': '${m['photo'] ?? m['photoStatus'] ?? '\u2014'}',
      'proofStatus': '${m['proof'] ?? m['proofStatus'] ?? '\u2014'}',
      'guardian': '${m['guardian'] ?? '\u2014'}',
      'phone': '${m['parentMobile'] ?? m['phone'] ?? '\u2014'}',
    };
  }

  List<Map<String, dynamic>> get _filtered {
      var list = _students;
      if (widget.classFilter != null && widget.classFilter!.isNotEmpty) {
        list = list
            .where((s) => '${s['cls'] ?? ''}-${s['sec'] ?? ''}' == widget.classFilter)
            .toList();
      }
      if (_filter != 'All') {
        list = list
            .where((s) =>
                '${s['dataStatus'] ?? ''}' == _filter ||
                '${s['photoStatus'] ?? ''}' == _filter ||
                '${s['proofStatus'] ?? ''}' == _filter)
            .toList();
      }
      if (_query.trim().isNotEmpty) {
        final q = _query.trim().toLowerCase();
        list = list
            .where((s) =>
                '${s['name'] ?? ''}'.toLowerCase().contains(q) ||
                '${s['adm'] ?? ''}'.toLowerCase().contains(q) ||
                '${s['roll'] ?? ''}'.toLowerCase().contains(q))
            .toList();
      }
      return list;
    }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final rows = _filtered;
    // hmScreen: whole screen fades/slides in (600 ms); hmRise on the section
    // head (550 ms).
    return HmEntrance(
        duration: const Duration(milliseconds: 600),
        child: Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
          child: Column(
            children: [
              RiseIn(
                child: SectionHead('Student List',
                  trailing:
                      StatusChip('${rows.length} students', dot: true))),
              if (widget.classFilter != null)
                Text('Class ${widget.classFilter} \u00b7 assigned scope (BR-046)',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 10),
              TextField(
                onChanged: (v) => setState(() => _query = v),
                decoration: InputDecoration(
                  hintText: 'Search name / admission / roll',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _query.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.close),
                          onPressed: () => setState(() => _query = ''),
                        )
                      : null,
                  isDense: true,
                  filled: true,
                  fillColor: cs.surfaceContainerLow,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: widget.onSortFilter != null
                      ? () => widget.onSortFilter!(context)
                      : null,
                  icon: const Icon(Icons.tune, size: 18),
                  label: const Text('Sort & filter'),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: rows.isEmpty
              ? PrEmpty(
                  icon: Icons.search_off,
                  title: 'No students found',
                  sub: widget.classFilter != null
                      ? 'No students in class ${widget.classFilter}.'
                      : 'No students match your search.',
                )
              : ListView(
                  padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                  children: [
                    SectionCard(
                      children: [
                        for (var i = 0; i < rows.length; i++)
                          RosterItem(
                            name: '${rows[i]['name']}',
                            meta:
                                '${rows[i]['adm']} \u00b7 ${rows[i]['cls']}-${rows[i]['sec']} \u00b7 Roll ${rows[i]['roll']}',
                            status: '${rows[i]['dataStatus']}',
                            tone: i % 3,
                            onTap: () =>
                                widget.onOpenStudent('${rows[i]['id']}'),
                          ),
                      ],
                    ),
                  ],
                ),
        ),
      ],
    ));
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// E. Student Detail (connected · C28 privacy)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherStudentDetailScreen extends StatefulWidget {
  const TeacherStudentDetailScreen(
      {super.key, required this.studentId, this.api});
  final String studentId;
  final Api? api;

  @override
  State<TeacherStudentDetailScreen> createState() =>
      _TeacherStudentDetailScreenState();
}

/// LIVE student detail (matrix §4.6 — teacher `student.edit` + `student.soft_delete`
/// in assigned scope). The roster is fetched from GET /school/students (the
/// client-scoped whole-school list; no single-student GET exists) and the row
/// is matched by id. The backend enforces the teacher-class scope on PATCH /
/// DELETE, so the buttons are real wires, not a legend.
///
/// C28 honesty: the server DTO projects a LIMITED field set (id, admissionNo,
/// fullName, rollNo, gender, guardian, bloodGroup, status, className) — parent
/// phone/address/DOB and the photo/proof workflow statuses are intentionally
/// NOT projected, so they render the honest em-dash '—', never a sample value.
/// Verify-data (`POST /teacher/students/:id/verify`) and Request-correction
/// (`POST /corrections`) are real wires — both are class-scoped server-side.
class _TeacherStudentDetailScreenState
    extends State<TeacherStudentDetailScreen> {
  Map<String, dynamic>? _s;
  bool _loading = true;
  String? _error;
  bool _busy = false;

  /// BW3 card-events history for this student (GET /teacher/students/:id/
  /// card-events — class-scoped server-side, foreign → 404). Rendered as the
  /// prototype's "ID-card production" journey + Activity timeline; empty = the
  /// honest 'no activity recorded yet' line, never a sample stage.
  List<dynamic> _events = const [];
  bool _evLoading = true;
  String? _evError;

  /// The prototype's 8 production stages (`T_STAGES` in the teacher prototype).
  static const List<List<String>> _stages = [
    ['Data', 'Data Received'],
    ['Edited', 'Profile Edited'],
    ['Photo', 'Photo Added'],
    ['Sent', 'Sent for Print'],
    ['Printing', 'Printing Started'],
    ['Dispatched', 'Dispatched by Vendor'],
    ['Delivered', 'Delivered by Vendor'],
    ['Received', 'Received at School'],
  ];

  /// Backend `card_events.stage` (data|photo|send_print|receipt|reprint|
  /// correction|status) → the prototype's 8-step index. The other values are
  /// ACTIVITY (reprint / correction / status), not production stages.
  static int? _stageIndexFor(String stage) => switch (stage) {
        'data' => 0,
        'photo' => 2,
        'send_print' => 3,
        'receipt' => 7,
        _ => null,
      };

  String get _id => widget.studentId;

  /// POST /teacher/students/:id/verify — real class-scoped verification.
  Future<void> _verify() async {
    final api = widget.api;
    if (api == null) return;
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _busy = true);
    try {
      await api.teacherVerifyStudent(_id);
      messenger.showSnackBar(const SnackBar(
          content: Text('Student data marked as verified.')));
      hmSuccessStamp(context);
      await _load();
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('Verify failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }
  // TODO: Persist verification state across navigation (gap: verify persistence across Save/Next/Prev)

  String _v(dynamic v) => (v == null || '$v'.trim().isEmpty) ? '\u2014' : '$v';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await api.teacherStudents();
      Map<String, dynamic>? found;
      for (final r in rows) {
        if (r is Map && '${r['id']}' == _id) {
          found = Map<String, dynamic>.from(r);
          break;
        }
      }
      if (!mounted) return;
      setState(() {
        _s = found;
        _loading = false;
        // Honest-empty: a student not in the roster (soft-deleted / out of
        // scope) is reported, never fabricated from a sample.
        _error = found == null
            ? 'Student $_id was not found in the live school roster.'
            : null;
      });
      if (found != null) {
        await _loadEvents();
        WidgetsBinding.instance.addPostFrameCallback((_) => _openPopup());
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the student. Check your connection and retry.';
      });
    }
  }

  /// Principal PR5 (`StudentDetailPopup`) — the teacher's T5 student card.
  /// Copies the principal card with the teacher's own logic: Edit Profile
  /// (stage < 4, `student.edit`), Send for Print (owner rule 2 — a teacher
  /// cannot release an incomplete record), refresh from the teacher roster.
  /// `role: 'teacher'` drives the send-to-print authority gate.
  Future<void> _openPopup() async {
    final api = widget.api;
    final s = _s;
    if (api == null || s == null || !mounted) return;
    await StudentDetailPopup.show(
      context,
      api: api,
      student: s,
      canEdit: true,
      role: 'teacher',
      onChanged: () => _load(),
      refreshStudent: _refreshTeacher,
    );
  }

  /// Re-reads this one student from the TEACHER roster (`GET /teacher/students`)
  /// so the popup shows the server's post-write state — never an optimistic
  /// local guess.
  Future<Map<String, dynamic>?> _refreshTeacher(String id) async {
    final api = widget.api;
    if (api == null) return null;
    try {
      final rows = await api.teacherStudents();
      for (final r in rows) {
        if (r is Map && '${r['id']}' == id) {
          return Map<String, dynamic>.from(r);
        }
      }
    } catch (_) {}
    return null;
  }

  Future<void> _loadEvents() async {
    final api = widget.api;
    if (api == null) {
      if (mounted) setState(() => _evLoading = false);
      return;
    }
    if (mounted) setState(() => _evLoading = true);
    try {
      final rows = await api.teacherCardEvents(_id);
      if (!mounted) return;
      setState(() {
        _events = rows;
        _evLoading = false;
        _evError = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _evLoading = false;
        _evError = '$e';
      });
    }
  }

  String _when(String iso) {
    if (iso.isEmpty || iso == 'null') return '\u2014';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(d.day)} ${_month(d.month)} ${d.year} \u00b7 '
        '${two(d.hour)}:${two(d.minute)}';
  }

  static String _month(int m) => const [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
      ][((m - 1).clamp(0, 11)).toInt()];

  /// Human label for an activity row: production stages use the prototype's
  /// stage names, the rest (reprint / correction / status) read as activity.
  static String _eventLabel(String stage) => switch (stage) {
        'data' => 'Data received',
        'photo' => 'Photo added',
        'send_print' => 'Sent for print',
        'receipt' => 'Received at school',
        'reprint' => 'Reprint',
        'correction' => 'Correction',
        'status' => 'Status update',
        _ => stage.isEmpty ? '\u2014' : stage,
      };

  /// "ID-card production" journey (prototype `T_journeyBlock`): current stage +
  /// `X/8 · NN%` + the 8-step rail, then the append-only Activity timeline
  /// (newest first). All rows are the real `card_events` rows.
  Widget _journey(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_evLoading) {
      return const Padding(padding: EdgeInsets.all(8), child: PrSkeletonList());
    }
    if (_evError != null) {
      return PrError(message: 'Card activity failed: $_evError',
          onRetry: _loadEvents);
    }
    int? cur;
    for (final e in _events) {
      if (e is! Map) continue;
      final i = _stageIndexFor('${e['stage'] ?? ''}');
      if (i != null && (cur == null || i > cur)) cur = i;
    }
    final steps = cur == null ? 0 : cur + 1;
    final pct = (steps / _stages.length * 100).round();
    return SectionCard(
      flat: false,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.assignment_outlined, size: 22, color: cs.primary),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                      cur == null
                          ? 'Card journey'
                          : 'Current stage \u00b7 '
                              '${_stages[cur][1]} \u00b7 '
                              '$steps/${_stages.length} \u00b7 $pct%',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text(
                      'Delivered \u2260 complete \u2014 the journey completes only '
                      'at Received at School (C26).',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        if (cur != null) ...{
          const SizedBox(height: 12),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (var i = 0; i < _stages.length; i++)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                  decoration: BoxDecoration(
                    color: i < cur
                        ? cs.primaryContainer
                        : i == cur
                            ? cs.primary
                            : cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(_stages[i][0],
                      style: TextStyle(
                          fontSize: M3Type.tiny,
                          fontWeight: FontWeight.w600,
                          color: i < cur
                              ? cs.onPrimaryContainer
                              : i == cur
                                  ? cs.onPrimary
                                  : cs.onSurfaceVariant)),
                ),
            ],
          ),
        },
        const SizedBox(height: 12),
        Text('Activity',
            style: TextStyle(
                fontSize: M3Type.listSub,
                fontWeight: FontWeight.w600,
                color: cs.onSurface)),
        const SizedBox(height: 6),
        if (_events.isEmpty)
          Text('No card activity recorded yet for this student.',
              style:
                  TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
        else
          for (final e in _events)
            if (e is Map)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.history,
                        size: 16, color: cs.onSurfaceVariant),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                              '${_eventLabel('${e['stage'] ?? ''}')} '
                              '\u00b7 ${e['status'] ?? '\u2014'}',
                              style: TextStyle(
                                  fontSize: M3Type.small,
                                  fontWeight: FontWeight.w600,
                                  color: cs.onSurface)),
                          Text(
                              '${_when('${e['created_at'] ?? ''}')}'
                              '${'${e['note'] ?? ''}'.isEmpty ? '' : ' \u00b7 ${e['note']}'}',
                              style: TextStyle(
                                  fontSize: M3Type.tiny,
                                  color: cs.onSurfaceVariant)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
        const SizedBox(height: 6),
        Text('Append-only event history \u00b7 newest first.',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }

  Future<void> _edit() async {
    final api = widget.api;
    if (api == null || _s == null || _busy) return;
    final cs = Theme.of(context).colorScheme;
    final s = _s!;
    final nameC = TextEditingController(text: _v(s['fullName']));
    final rollC = TextEditingController(text: _v(s['rollNo']));
    final genderC = TextEditingController(text: _v(s['gender']));
    final guardianC = TextEditingController(text: _v(s['guardian']));
    final bloodC = TextEditingController(text: _v(s['bloodGroup']));
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit student'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                  controller: nameC,
                  decoration: const InputDecoration(
                      labelText: 'Full name', border: OutlineInputBorder())),
              const SizedBox(height: 10),
              TextField(
                  controller: rollC,
                  decoration: const InputDecoration(
                      labelText: 'Roll number', border: OutlineInputBorder())),
              const SizedBox(height: 10),
              TextField(
                  controller: genderC,
                  decoration: const InputDecoration(
                      labelText: 'Gender', border: OutlineInputBorder())),
              const SizedBox(height: 10),
              TextField(
                  controller: guardianC,
                  decoration: const InputDecoration(
                      labelText: 'Guardian name', border: OutlineInputBorder())),
              const SizedBox(height: 10),
              TextField(
                  controller: bloodC,
                  decoration: const InputDecoration(
                      labelText: 'Blood group', border: OutlineInputBorder())),
              const SizedBox(height: 8),
              Text(
                'PATCH /school/students/$_id — teacher scoped to assigned '
                'classes by the backend.',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Save')),
        ],
      ),
    );
    if (saved != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await api.updateStudent(_id, {
        'fullName': nameC.text.trim(),
        'rollNo': rollC.text.trim().isEmpty ? null : rollC.text.trim(),
        'gender': genderC.text.trim(),
        'guardian': guardianC.text.trim(),
        'bloodGroup': bloodC.text.trim(),
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Student updated.')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Update failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _softDelete() async {
    final api = widget.api;
    if (api == null || _s == null || _busy) return;
    final s = _s!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Soft-delete student?'),
        content: Text(
            'Delete ${_v(s['fullName'])} (${_v(s['admissionNo'])})? This is a '
            'soft delete in your assigned scope (matrix §4.6 · '
            'DELETE /school/students/$_id). A permanent delete is '
            'owner/superadmin-only.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel')),
          FilledButton(
              style: FilledButton.styleFrom(
                  backgroundColor: Theme.of(ctx).colorScheme.error),
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Soft delete')),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await api.deleteStudent(_id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Student soft-deleted.')));
      await _load(); // the roster no longer carries it -> honest empty state
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Soft delete failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && _s == null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    // The principal PR5 card (`StudentDetailPopup`) opens from `_load`; the
    // detail route stays a quiet scaffold behind it.
    return const SizedBox.shrink();
    /* principal PR5 popup replaces the old full detail body (kept as reference)
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Container(
                    width: 56,
                    height: 56,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: M3Vibrant.container(cs, 0),
                    ),
                    child: Text(m3Initials(_v(s['fullName'])),
                        style: TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w600,
                            color: M3Vibrant.onContainer(cs, 0))),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(_v(s['fullName']),
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text(
                            '${_v(s['admissionNo'])} \u00b7 ${_v(s['className'])} \u00b7 Roll ${_v(s['rollNo'])}',
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  PrPill(_v(s['status'])),
                ],
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                children: [
                  PrPill('Data ${_v(s['status'])}'),
                  PrPill('Photo \u2014'),
                  PrPill('Proof \u2014'),
                ],
              ),
            ],
          ),
          const SizedBox(height: 12),
          PrBanner(
            icon: Icons.lock_outline,
            child: Text(
                'C28 privacy: national ID, income, fee balance, parent phone/'
                'address/DOB and the photo/proof workflow statuses are not '
                'projected by the server DTO — shown as \u2014.'),
          ),
          SectionHead('Student', marginTop: 18),
          SectionCard(
            padding: const EdgeInsets.symmetric(vertical: 4),
            children: [
              _kv(context, 'Date of birth', '\u2014'),
              _kv(context, 'Gender', _v(s['gender'])),
              _kv(context, 'Blood group', _v(s['bloodGroup'])),
              _kv(context, 'Mobile', '\u2014'),
              _kv(context, 'Address', '\u2014'),
              _kv(context, 'Admission no.', _v(s['admissionNo']),
                  readOnly: true),
            ],
          ),
          SectionHead('Guardian', marginTop: 14),
          SectionCard(
            padding: const EdgeInsets.symmetric(vertical: 4),
            children: [
              _kv(context, 'Guardian', _v(s['guardian'])),
              _kv(context, 'Father', '\u2014'),
              _kv(context, 'Mother', '\u2014'),
            ],
          ),
          SectionHead('Academic', marginTop: 14),
          SectionCard(
            padding: const EdgeInsets.symmetric(vertical: 4),
            children: [
              _kv(context, 'Class / Section', _v(s['className'])),
              _kv(context, 'Session', '\u2014'),
              _kv(context, 'Class teacher', '\u2014'),
              _kv(context, 'Enrollment', '\u2014'),
              _kv(context, 'Valid till', '\u2014'),
            ],
          ),
          SectionHead('Permissions', marginTop: 14),
          SectionCard(
            padding: const EdgeInsets.symmetric(vertical: 4),
            children: [
              _perm(context, Icons.visibility_outlined, 'View', 'Permitted'),
              _perm(context, Icons.edit_outlined, 'Edit', 'Permitted'),
              _perm(context, Icons.block_outlined, 'Change admission no.',
                  'Not permitted', err: true),
              _perm(context, Icons.fact_check_outlined, 'Verify data',
                  'Permitted \u2014 class-scoped'),
              _perm(context, Icons.badge_outlined, 'Verify proof',
                  'Permitted \u2014 class-scoped review (C36)'),
              _perm(context, Icons.gavel_outlined, 'Approve final proof',
                  'Not permitted (unless delegated)', err: true),
              _perm(context, Icons.priority_high_outlined, 'Request correction',
                  'Permitted \u2014 class-scoped (C24)'),
              _perm(context, Icons.delete_outline, 'Soft delete', 'Permitted'),
              _perm(context, Icons.delete_forever_outlined, 'Permanent delete',
                  'Not permitted', err: true),
            ],
          ),
          SectionHead('ID-card production', marginTop: 18),
          _journey(context),
          const SizedBox(height: 16),
          PrButton('Edit',
              icon: Icons.edit_outlined,
              onTap: _busy ? null : _edit),
          const SizedBox(height: 8),
          PrButton('Soft delete',
              icon: Icons.delete_outline,
              outlined: true,
              onTap: _busy ? null : _softDelete),
          const SizedBox(height: 8),
          PrButton('Verify data', icon: Icons.fact_check_outlined,
              onTap: _busy ? null : _verify),
          const SizedBox(height: 8),
          PrButton('Request correction',
              icon: Icons.priority_high_outlined, outlined: true,
              onTap: _busy || widget.api == null
                  ? null
                  : () => teacherCorrectionSheet(
                      context, widget.api!, [_s ?? {'id': _id}],
                      presetStudentId: _id)),
        ],
      ),
    );
    */ 
  }

  Widget _kv(BuildContext context, String k, String v, {bool readOnly = false}) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontSize: M3Type.listSub,
                  fontWeight: FontWeight.w500,
                  color: readOnly ? cs.onSurfaceVariant : cs.onSurface,
                )),
          ),
        ],
      ),
    );
  }

  Widget _perm(BuildContext context, IconData icon, String label, String value,
      {bool err = false}) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Icon(icon,
              size: 20,
              color: err ? cs.error : cs.onSurfaceVariant),
          const SizedBox(width: 12),
          Expanded(
              child: Text(label,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurface))),
          Text(value,
              style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w600,
                color: err ? cs.error : cs.primary,
              )),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// F. Attendance (contract-backed · C16/C34) — restyled to M3.
///
/// The Class Teacher picks an assigned class + date (default today), loads the
/// real roster via `/attendance/roster/:classId`, marks P/A/L (default Present)
/// and submits via POST /attendance/bulk. A class the caller is not assigned
/// to is rejected by the backend (CLASS_NOT_ASSIGNED 403) and the real error
/// is surfaced — never faked. Today's counts come from GET /attendance/summary
/// when the backend returns them (best-effort).
class TeacherAttendanceScreen extends StatefulWidget {
  const TeacherAttendanceScreen({
    super.key,
    required this.api,
    this.initialClass,
    this.onOpenStudent,
  });
  final Api api;

  /// Optional class-scope filter (from a class tile).
  final String? initialClass;

  /// Open a student's monthly attendance record (T7 / attdetail).
  final void Function(String studentId)? onOpenStudent;

  @override
  State<TeacherAttendanceScreen> createState() =>
      _TeacherAttendanceScreenState();
}

class _TeacherAttendanceScreenState extends State<TeacherAttendanceScreen> {
  final TextEditingController _dateCtrl = TextEditingController();
  DateTime _date = DateTime.now();
  List<dynamic> _classes = const [];
  String? _classId;
  List<_MarkRow> _rows = const [];
  bool _loadingClasses = true;
  bool _loadingRoster = false;
  bool _submitting = false;
  String? _error;
  /// Prototype `T_state.attView`: 'menu' | 'manual' | 'scan' | 'view'.
  String _attView = 'manual';
  String? _summaryText;

  /// UI label -> backend value (C16: only present | absent | late).
  static const List<(String, String)> _statusOptions = [
    ('P', 'present'),
    ('A', 'absent'),
    ('L', 'late'),
  ];

  /// Human-readable status name for accessibility (radio labels).
  static String _statusName(String value) => switch (value) {
        'present' => 'Present',
        'absent' => 'Absent',
        'late' => 'Late',
        _ => value,
      };

  @override
  void initState() {
    super.initState();
    _dateCtrl.text = _fmtDate(_date);
    _loadClasses();
  }

  @override
  void dispose() {
    _dateCtrl.dispose();
    super.dispose();
  }

  static String _fmtDate(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  /// Prototype `.att-menu` tile (`teacher_app_hermes.html:3272`): icon chip +
  /// label/sub + chevron, toned `t1..t4`.
  Widget _attMenuTile(BuildContext context, String mode, IconData icon,
      String label, String sub, String tone,
      {bool isLast = false}) {
    final cs = Theme.of(context).colorScheme;
    return HmPressable(
      onTap: () => _attMenuTap(mode),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        decoration: BoxDecoration(
          border: isLast
              ? null
              : Border(bottom: BorderSide(color: cs.outlineVariant)),
        ),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.secondaryContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: cs.onSecondaryContainer, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label,
                      style: const TextStyle(
                          fontSize: 14, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 1),
                  Text(sub,
                      style: TextStyle(
                          fontSize: 12, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
          ],
        ),
      ),
    );
  }

  /// `.att-menu` tap: mode switch, or the real CSV export for 'download'.
  void _attMenuTap(String mode) {
    if (mode == 'download') {
      _downloadCsv();
      return;
    }
    if (_attView == mode) return;
    setState(() => _attView = mode);
  }

  /// Monthly report CSV — `GET /school/reports/export?format=csv` (C28,
  /// permission-gated server-side: 403 without report.view_scoped).
  Future<void> _downloadCsv() async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final csv = await widget.api.exportSchoolReportsCsv();
      final f = File(
          '${Directory.systemTemp.path}${Platform.pathSeparator}attendance-report.csv');
      await f.writeAsString(csv, flush: true);
      messenger.showSnackBar(SnackBar(
          content:
              Text('Report saved (${csv.length} bytes) \u2192 ${f.path}')));
    } catch (e) {
      messenger.showSnackBar(
          SnackBar(content: Text('Report export failed: $e')));
    }
  }

  Future<void> _loadClasses() async {
      final classes = await widget.api.teacherClasses();
      if (!mounted) return;
      setState(() {
        _classes = classes;
        _loadingClasses = false;
        // Use initialClass (from a class tile) to select the matching class,
        // rather than always defaulting to the first class in the list.
        if (widget.initialClass != null && widget.initialClass!.isNotEmpty) {
          final target = widget.initialClass!
              .replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
          final found = classes.firstWhere((c) {
            final m = c is Map ? c.cast<String, dynamic>() : <String, dynamic>{};
            final name =
                '${m['name'] ?? m['cls'] ?? ''}'
                    .replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
            return name == target;
          }, orElse: () => null);
          _classId = found != null ? '${found['id']}' : '${classes.first['id']}';
        } else if (_classId == null && classes.isNotEmpty) {
          _classId = '${classes.first['id']}';
        }
      });
      if (_classId != null) _loadRoster();

  }

  Future<void> _loadRoster() async {
    final cid = _classId;
    if (cid == null || cid.isEmpty) return;
    setState(() {
      _loadingRoster = true;
      _error = null;
    });
    try {
      final roster = await widget.api.attendanceRoster(cid);
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in roster)
            _MarkRow(
              id: '${r['id']}',
              name: '${r['fullName'] ?? ''}',
              roll: r['rollNo']?.toString(),
              admission: r['admissionNo']?.toString(),
            ),
        ];
        _loadingRoster = false;
      });
      _loadSummary();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadingRoster = false;
        _rows = const [];
        _error = '$e'; // surfaces the real backend error (e.g. CLASS_NOT_ASSIGNED)
      });
    }
  }

  Future<void> _loadSummary() async {
    final cid = _classId;
    if (cid == null || cid.isEmpty) return;
    try {
      final s = await widget.api.attendanceSummary({
        'class_id': cid,
        'att_date': _fmtDate(_date),
      });
      if (!mounted) return;
      final classes = s['classes'];
      if (classes is List && classes.isNotEmpty) {
        final c = classes.first;
        setState(() {
          _summaryText = 'Present ${c['present'] ?? 0} \u00b7 '
              'Absent ${c['absent'] ?? 0} \u00b7 Late ${c['late'] ?? 0} \u00b7 '
              'Total ${c['total'] ?? 0}';
        });
      } else {
        setState(() => _summaryText = null);
      }
    } catch (_) {
      // Summary is best-effort; the roster is the source of truth.
      if (!mounted) return;
      setState(() => _summaryText = null);
    }
  }

  /// One `.att-header` meta cell (`teacher_app_hermes.html:3034` `.m`/`b`).
  Widget _meta(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(k, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
        Text(v,
            style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w500,
                color: cs.onSurface)),
      ],
    );
  }

  /// The live row of the selected class (honest empty when not found).
  Map<String, dynamic> get _selectedClass {
    for (final c in _classes) {
      if (c is Map && '${c['id']}' == _classId) {
        return Map<String, dynamic>.from(c);
      }
    }
    return const <String, dynamic>{};
  }

  String get _classLabel {
    final n = '${_selectedClass['name'] ?? _selectedClass['classScope'] ?? ''}';
    return n.isEmpty
        ? '\u2014'
        : n.replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
  }

  String get _sectionLabel {
    final s = '${_selectedClass['classScope'] ?? ''}';
    return s.isEmpty ? '\u2014' : s;
  }

  int get _marked => _rows.where((r) => r.status.isNotEmpty).length;
  int get _present => _rows.where((r) => r.status == 'present').length;
  int get _absent => _rows.where((r) => r.status == 'absent').length;
  int get _late => _rows.where((r) => r.status == 'late').length;
  int get _unmarked => _rows.length - _marked;

  /// `.att-all` (`teacher_app_hermes.html:3052-3053`): bulk-mark the whole
  /// roster locally. Submit (`POST /attendance/bulk`) persists it — no fake
  /// per-row round-trip.
  void _markAll(String status) {
    HapticFeedback.selectionClick();
    setState(() {
      for (final r in _rows) {
        r.status = status;
      }
    });
  }

  /// `.att-reset` (`:3054`): clear the local marks back to unmarked.
  void _resetMarks() => setState(() {
        for (final r in _rows) {
          r.status = '';
        }
      });

  /// Persist a single student's mark via POST /attendance/bulk.
  Future<void> _persistMark(String studentId, String status) async {
    final cid = _classId;
    if (cid == null || cid.isEmpty || _submitting) return;
    setState(() => _submitting = true);
    try {
      await widget.api.bulkAttendance({
        'class_id': cid,
        'att_date': _fmtDate(_date),
        'marks': [{'student_id': studentId, 'status': status}],
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Attendance updated')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not save: $e')),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime(2035),
    );
    if (picked == null || !mounted) return;
    setState(() {
      _date = picked;
      _dateCtrl.text = _fmtDate(picked);
    });
    _loadSummary();
  }

  Future<void> _submit() async {
    final cid = _classId;
    if (cid == null || cid.isEmpty || _rows.isEmpty || _submitting) return;
    // Only MARKED rows are submitted — an unmarked row has no status yet (the
    // prototype disables Submit until at least one student is marked, `:3063`).
    final marked = [for (final r in _rows) if (r.status.isNotEmpty) r];
    if (marked.isEmpty) return;
    setState(() => _submitting = true);
    try {
      await widget.api.teacherMarkAttendance({
        'class_id': cid,
        'att_date': _fmtDate(_date),
        'marks': [
          for (final r in marked) {'student_id': r.id, 'status': r.status},
        ],
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Attendance saved for this class')),
      );
      await _loadRoster();
      _loadSummary();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not save: $e')),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final _allMarked = _rows.isNotEmpty && _marked == _rows.length;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Attendance',
            trailing: StatusChip(_allMarked ? 'Completed' : 'Pending',
                tone: _allMarked ? PillTone.ok : PillTone.warn, dot: true)),
        Text('Mark P / A / L for your assigned class (C16). Only present, '
            'absent and late are valid statuses.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_attView == 'scan')
          TeacherQrScanScreen(
              api: widget.api, attendance: true, embedded: true)
        else if (_attView == 'face')
          TeacherFaceAttendanceScreen(api: widget.api, embedded: true)
        else if (_attView == 'group')
          TeacherFaceGroupScreen(api: widget.api, embedded: true)
        else if (_loadingClasses)
          const PrSkeletonList(rows: 3)
        else if (_classes.isEmpty)
          _error != null
              ? PrEmpty(
                  icon: Icons.cloud_off_outlined,
                  title: 'Could not load classes',
                  sub: _error!,
                )
              : PrEmpty(
                  icon: Icons.school_outlined,
                  title: 'No class assigned yet',
                  sub: 'Attendance is scoped to your assigned classes (C16). '
                      'Ask your Principal to assign one.',
                )
        else ...[
          // Prototype `.class-chips` (`teacher_app_hermes.html:3047`): one chip
          // per assigned class, the selected one filled — not a dropdown.
          SizedBox(
            height: 44,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: _classes.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) {
                final c = _classes[i];
                final m = c is Map ? c : const <String, dynamic>{};
                final id = '${m['id']}';
                final label =
                    '${m['name'] ?? m['classScope'] ?? id}'.replaceFirst(
                        RegExp(r'^Class\s+', caseSensitive: false), '');
                return ChoiceChip(
                  label: Text(label),
                  selected: id == _classId,
                  onSelected: (_) {
                    if (id == _classId) return;
                    setState(() => _classId = id);
                    _loadRoster();
                  },
                );
              },
            ),
          ),
          const SizedBox(height: 12),
          // `.att-hero` (`teacher_app_hermes.html:3276`) — dial ring + class /
          // date + present/absent/total summary.
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Theme.of(context).colorScheme.primaryContainer, Theme.of(context).colorScheme.tertiaryContainer],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Row(
              children: [
                SizedBox(
                  width: 64,
                  height: 64,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      SizedBox(
                        width: 64,
                        height: 64,
                        child: CircularProgressIndicator(
                          value: _rows.isEmpty
                              ? 0
                              : (_present / _rows.length).clamp(0.0, 1.0),
                          strokeWidth: 6,
                          backgroundColor: Colors.white24,
                          valueColor: const AlwaysStoppedAnimation(
                              Colors.white),
                        ),
                      ),
                      Text('${_rows.isEmpty ? 0 : (_present * 100 / _rows.length).round()}%',
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 15,
                              fontWeight: FontWeight.w700)),
                    ],
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Class $_classLabel',
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 17,
                              fontWeight: FontWeight.w700)),
                      const SizedBox(height: 2),
                      Text(_fmtDate(_date),
                          style: const TextStyle(
                              color: Colors.white70, fontSize: 12)),
                      const SizedBox(height: 6),
                      Text(
                          '$_present present, $_absent absent, ${_rows.length} total',
                          style: const TextStyle(
                              color: Colors.white, fontSize: 13)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          // `.att-menu` (`teacher_app_hermes.html:3277`) — 4 mode tiles:
          // QR / Quick / View / Download. Quick = the manual roster below.
          Container(
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: cs.outlineVariant),
            ),
            child: Column(
              children: [
                _attMenuTile(context, 'scan', Icons.qr_code_scanner,
                    'QR Attendance', 'Scan student ID cards', 't1'),
                _attMenuTile(context, 'face', Icons.face_retouching_natural,
                    'Face Attendance', 'Capture face to mark present', 't5'),
                _attMenuTile(context, 'group', Icons.photo_camera_front_outlined,
                    'Group Face', 'Capture whole class → auto match', 't6'),
                _attMenuTile(context, 'manual', Icons.edit_outlined,
                    'Quick Attendance', 'Mark from the class list', 't2'),
                _attMenuTile(context, 'view', Icons.today_outlined,
                    'View Attendance', 'See each student\u2019s status', 't3'),
                _attMenuTile(context, 'download', Icons.download_outlined,
                    'Download Report', 'Monthly report as CSV', 't4',
                    isLast: true),
              ],
            ),
          ),
          EdumidHudCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              children: [
                // `.att-header` (`:3034-3037`): Date / Class / Section /
                // Total / Status meta grid above the roster.
                Row(children: [
                  Expanded(child: _meta(context, 'Date', _dateCtrl.text)),
                  Expanded(child: _meta(context, 'Class', _classLabel)),
                ]),
                const SizedBox(height: 10),
                Row(children: [
                  Expanded(child: _meta(context, 'Section', _sectionLabel)),
                  Expanded(
                      child:
                          _meta(context, 'Total students', '${_rows.length}')),
                ]),
                const SizedBox(height: 10),
                Row(children: [
                  Expanded(
                      child: _meta(
                          context,
                          'Status',
                          _rows.isEmpty
                              ? '\u2014'
                              : '$_marked/${_rows.length} marked')),
                  Expanded(child: _meta(context, 'Pending', '$_unmarked')),
                ]),
                const SizedBox(height: 12),
              TextField(
                controller: _dateCtrl,
                readOnly: true,
                onTap: _pickDate,
                decoration: const InputDecoration(
                  labelText: 'Date',
                  border: OutlineInputBorder(),
                  suffixIcon: Icon(Icons.calendar_today),
                ),
              ),
              if (_summaryText != null) ...[
                const SizedBox(height: 8),
                Text(_summaryText!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        fontWeight: FontWeight.w600,
                        color: cs.primary)),
              ],
              ],
            ),
          ),
          const SizedBox(height: 12),
          // `.att-summary` (`:3049-3050`): Present / Absent / Late / unmarked.
          // The prototype's 4th state `Leave` is NOT a stored status — the
          // backend contract is present | absent | late only (C16), so it is
          // stated in the caption below, never faked as a button.
          Wrap(spacing: 8, runSpacing: 8, children: [
            PrPill('Present $_present'),
            PrPill('Absent $_absent'),
            PrPill('Late $_late'),
            PrPill('Unmarked $_unmarked'),
          ]),
          const SizedBox(height: 10),
          // `.class-actions` (`:3051-3054`): Mark All Present / All Absent /
          // Reset. All three are LOCAL edits; Submit persists them.
          Wrap(spacing: 8, runSpacing: 8, children: [
            PrActionChip('Mark All Present',
                icon: Icons.done_all, onTap: () async {
                  _markAll('present');
                  final cid = _classId;
                  if (cid != null && cid.isNotEmpty && !_submitting) {
                    setState(() => _submitting = true);
                    try {
                      await widget.api.bulkAttendance({
                        'class_id': cid,
                        'att_date': _fmtDate(_date),
                        'marks': [
                          for (final r in _rows) {'student_id': r.id, 'status': 'present'},
                        ],
                      });
                      if (!mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Attendance saved for this class')),
                      );
                      await _loadRoster();
                      _loadSummary();
                    } catch (e) {
                      if (!mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Could not save: $e')),
                      );
                    } finally {
                      if (mounted) setState(() => _submitting = false);
                    }
                  }
                }),
            PrActionChip('Mark All Absent',
                icon: Icons.person_off_outlined,
                onTap: () async {
                  _markAll('absent');
                  final cid = _classId;
                  if (cid != null && cid.isNotEmpty && !_submitting) {
                    setState(() => _submitting = true);
                    try {
                      await widget.api.bulkAttendance({
                        'class_id': cid,
                        'att_date': _fmtDate(_date),
                        'marks': [
                          for (final r in _rows) {'student_id': r.id, 'status': 'absent'},
                        ],
                      });
                      if (!mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Attendance saved for this class')),
                      );
                      await _loadRoster();
                      _loadSummary();
                    } catch (e) {
                      if (!mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Could not save: $e')),
                      );
                    } finally {
                      if (mounted) setState(() => _submitting = false);
                    }
                  }
                }),
            PrActionChip('Reset', icon: Icons.restart_alt, onTap: _resetMarks),
          ]),
          const SizedBox(height: 12),
          if (_loadingRoster)
            const PrSkeletonList(rows: 4)
          else if (_error != null)
            PrBanner(
              icon: Icons.cloud_off_outlined,
              child: Text(_error!),
            )
          else if (_rows.isEmpty)
            PrEmpty(
              icon: Icons.people_outline,
              title: 'No students in this class',
              sub: 'The roster is empty for this class.',
            )
          else ...[
            SectionCard(
              children: [
                for (final r in _rows)
                  _markRow(context, r,
                      onTapStudent: widget.onOpenStudent == null
                          ? null
                          : () => widget.onOpenStudent!(r.id)),
              ],
            ),
            const SizedBox(height: 12),
            // `.att-actionbar` progress (`:3058`): done of total marked.
            PrProgress(
                value: _rows.isEmpty
                    ? 0
                    : (_marked / _rows.length * 100).toDouble()),
            const SizedBox(height: 6),
            Text(
              '$_marked of ${_rows.length} marked'
              '${_unmarked > 0 ? ' \u00b7 $_unmarked left' : ' \u00b7 complete'}',
              style: TextStyle(
                  fontSize: M3Type.small,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 4),
            Text(
              // Prototype note (`:3056`). Leave is not a stored status (C16).
              'After submission, changes are restricted and audited. Use '
              'Correction Request for later edits. Marks: present / absent / '
              'late only.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 12),
            // `.att-actionbar` (`:3060-3064`): Save Draft / Correction / Submit.
            // Submit persists via the real POST /teacher/attendance; Save Draft
            // and Correction are honest blocks (no draft endpoint; corrections
            // go through the Principal's audited override).
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                PrActionChip(
                    'Save Draft',
                    icon: Icons.save_outlined,
                    onTap: () => showBlockedDialog(
                        context,
                        'Save as draft',
                        'No attendance draft endpoint exists. The contract '
                        'persists final marks via POST /teacher/attendance — '
                        'there is no unsubmitted/draft state to save, so it is '
                        'not invented.')),
                PrActionChip('Correction',
                    icon: Icons.flag_outlined,
                    onTap: () => showBlockedDialog(
                        context,
                        'Attendance correction',
                        'After submission, marks are restricted and audited. '
                        'Corrections go through the Principal (audited '
                        'override, C16) — raise them from the Corrections '
                        'screen.')),
                PrButton(
                  _submitting
                      ? 'Saving\u2026'
                      : (_marked == 0
                          ? 'Mark at least one student'
                          : 'Submit attendance'),
                  icon: Icons.send_outlined,
                  onTap: (_submitting || _marked == 0) ? null : _submit,
                  expanded: false,
                ),
              ],
            ),
          ],
        ],
      ],
    );
  }

  Widget _markRow(BuildContext context, _MarkRow r, {VoidCallback? onTapStudent}) {
    final cs = Theme.of(context).colorScheme;
    final (toneBg, toneFg) = _attTone(context, r.status);
    return GestureDetector(
      // Prototype `data-student="{s.id}"` (`:3042`): tap a row to open that
      // student's monthly attendance record (T7 / attdetail).
      onTap: onTapStudent,
      child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(r.name,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w500,
                        color: cs.onSurface)),
                Text('Roll ${r.roll ?? '\u2014'} \u00b7 ${r.admission ?? ''}',
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Semantics(
            label: 'Attendance status for ${r.name}',
            container: true,
            child: SegmentedButton<String>(
            segments: [
              for (final (label, value) in _statusOptions)
                ButtonSegment<String>(
                  value: value,
                  label: Semantics(
                    label: '${_statusName(value)} ${r.name}',
                    child: Text(label),
                  ),
                ),
            ],
            selected: {r.status},
            onSelectionChanged: (s) {
              if (s.isNotEmpty) {
                HapticFeedback.selectionClick();
                setState(() => r.status = s.first);
                _persistMark(r.id, s.first);
              }
            },
            showSelectedIcon: false,
            style: ButtonStyle(
              visualDensity: VisualDensity.compact,
              // Semantic P / L / A: the selected segment takes the prototype's
              // ok / warn / bad pill colour for the mark this row carries.
              backgroundColor: WidgetStateProperty.resolveWith((st) =>
                  st.contains(WidgetState.selected) ? toneBg : cs.surfaceContainerLow),
              foregroundColor: WidgetStateProperty.resolveWith((st) =>
                  st.contains(WidgetState.selected) ? toneFg : cs.onSurfaceVariant),
              side: WidgetStatePropertyAll(BorderSide(color: cs.outlineVariant)),
            ),
          ),
          ),
        ],
      ),
  ),
);
}
}

/// One roster row with the teacher's chosen mark (default Present).
class _MarkRow {
  _MarkRow({
    required this.id,
    required this.name,
    this.roll,
    this.admission,
  });
  final String id;
  final String name;
  final String? roll;
  final String? admission;
  /// Empty until the teacher marks the row (the prototype starts unmarked).
  String status = '';
}

/// ─────────────────────────────────────────────────────────────────────────────
/// G. Verify Students (data verification queue)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherVerifyScreen extends StatefulWidget {
  const TeacherVerifyScreen({
    super.key,
    required this.onOpenStudent,
    this.onOpenStudents,
    this.api,
  });
  final void Function(String studentId) onOpenStudent;
  /// Open the students screen (prototype empty-state "Open student list").
  final VoidCallback? onOpenStudents;
  final Api? api;

  @override
  State<TeacherVerifyScreen> createState() => _TeacherVerifyScreenState();
}

class _TeacherVerifyScreenState extends State<TeacherVerifyScreen> {
  List<Map<String, dynamic>> _items = const [];
  bool _loading = true;
  String? _error;
  String? _busy;
  int _queueIndex = 0;
  final Set<String> _verifiedIds = {};
  /// Per-student review draft, persisted one-by-one to
  /// POST /teacher/students/:id/verify as {verdict, remarks, marks}.
  final Map<String, Map<String, dynamic>> _reviews = {};
  late final TextEditingController _remarksCtrl = TextEditingController();

  Map<String, dynamic> _currentReview() {
    if (_items.isEmpty || _queueIndex >= _items.length) {
      return <String, dynamic>{'verdict': 'verified', 'remarks': '', 'marks': ''};
    }
    final sid = '${_items[_queueIndex]['id']}';
    return _reviews.putIfAbsent(sid, () => <String, dynamic>{
      'verdict': 'verified',
      'remarks': '',
      'marks': '',
    });
  }

  /// POST /teacher/students/:id/verify — real class-scoped verification
  /// (`students.verified_at`); a student outside the caller's classes 404s.
  Future<void> _verify(Map<String, dynamic> r) async {
    final api = widget.api;
    if (api == null) return;
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _busy = '${r['id']}');
    try {
      await api.teacherVerifyStudent('${r['id']}');
      messenger.showSnackBar(SnackBar(
          content: Text('${r['name'] ?? 'Student'} marked as verified.')));
      if (!mounted) return;
      setState(() {
        _verifiedIds.add('${r['id']}');
      });
      await _load();
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('Verify failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  /// POST /teacher/students/:id/verify with the review payload {verdict, remarks, marks}.
  /// On 200 → snackbar + move `delta` (+1 next / -1 previous) + reload queue.
  /// On error → honest error snackbar; queue position is unchanged.
  Future<void> _saveCurrentReview({required int delta}) async {
    final api = widget.api;
    if (api == null) return;
    if (_items.isEmpty || _queueIndex >= _items.length) return;
    final current = _items[_queueIndex];
    if (current is! Map) return;
    final messenger = ScaffoldMessenger.of(context);
    final sid = '${current['id']}';
    final name = _name(current);
    setState(() => _busy = sid);
    _reviews[sid] = <String, dynamic>{
      'verdict': _currentReview()['verdict'] ?? 'verified',
      'remarks': _remarksCtrl.text.trim(),
      'marks': _currentReview()['marks'] ?? '',
      'note': _remarksCtrl.text.trim(),
    };
    try {
      await api.teacherVerifyStudent(sid, body: _reviews[sid]!);
      if (!mounted) return;
      messenger.showSnackBar(SnackBar(content: Text('Review saved for $name.')));
      setState(() {
        _verifiedIds.add(sid);
        _queueIndex = (_queueIndex + delta).clamp(0, _items.length - 1);
      });
      _remarksCtrl.text = _currentReview()['remarks'] ?? '';
      await _load();
    } catch (e) {
      if (!mounted) return;
      messenger.showSnackBar(SnackBar(content: Text('Review save failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LIVE verify queue: GET /teacher/verify-queue — proofs awaiting review
  /// (status='sent'). The rows carry the student's data the teacher verifies.
  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await api.teacherVerifyQueue();
      if (!mounted) return;
      setState(() {
        _items = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _loading = false;
      });
      // Seed per-student review drafts and show the current student's saved remarks.
      for (final r in _items) {
        _reviews.putIfAbsent('${r['id']}', () => <String, dynamic>{
          'verdict': 'verified',
          'remarks': '',
          'marks': '',
        });
      }
      _remarksCtrl.text = _currentReview()['remarks'] ?? '';
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the verification queue.';
      });
    }
  }

  String _name(Map<String, dynamic> r) =>
      '${r['name'] ?? r['fullName'] ?? '\u2014'}';
  String _adm(Map<String, dynamic> r) =>
      '${r['admissionNo'] ?? r['adm'] ?? '\u2014'}';
  String _cls(Map<String, dynamic> r) =>
      '${r['className'] ?? r['cls'] ?? '\u2014'}'
          .replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
  int _completeness(Map<String, dynamic> r) =>
      int.tryParse('${r['completeness'] ?? 0}') ?? 0;
  String _status(Map<String, dynamic> r) =>
      '${r['queueStatus'] ?? r['status'] ?? '\u2014'}';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Verify Students',
            trailing: StatusChip('${_items.length} pending', dot: true)),
        Text('Assigned classes only. Verify collected student data before '
            'proof generation.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        if (_items.isEmpty && _error == null)
          PrEmpty(
            icon: Icons.check_circle_outline,
            title: 'Verification queue empty',
            sub: 'All students in your classes are verified.',
            action: widget.onOpenStudents == null
                ? null
                : PrButton('Open student list', icon: Icons.group_outlined,
                    outlined: true, small: true, block: false,
                    onTap: widget.onOpenStudents),
          )
        else ...[
          // Prototype :3147-3150 — verify prev/next queue navigation.
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              Semantics(
                label: 'Previous student',
                button: true,
                child: PrButton('Prev', icon: Icons.chevron_left,
                    expanded: false,
                    onTap: _queueIndex > 0 && _busy == null
                        ? () => _saveCurrentReview(delta: -1)
                        : null),
              ),
              Semantics(
                label: 'Next student',
                button: true,
                child: PrButton('Next', icon: Icons.chevron_right,
                    expanded: false,
                    onTap: _queueIndex < _items.length - 1 && _busy == null
                        ? () => _saveCurrentReview(delta: 1)
                        : null),
              ),
              Semantics(
                label: 'Save review',
                button: true,
                child: PrButton('Save Review', icon: Icons.save,
                    expanded: false,
                    onTap: _busy == null
                        ? () => _saveCurrentReview(delta: 1)
                        : null),
              ),
              const SizedBox(width: 8),
              Text('${_queueIndex + 1} of ${_items.length}',
                  style: TextStyle(
                      fontSize: M3Type.small,
                      color: cs.onSurfaceVariant)),
            ],
          ),
          const SizedBox(height: 12),
          _verifyCard(context, _items[_queueIndex], _queueIndex),
          const SizedBox(height: 16),
          SectionCard(
            padding: const EdgeInsets.all(14),
            children: [
              Text('Verification queue',
                  style: TextStyle(fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w600, color: cs.onSurface)),
              const SizedBox(height: 8),
              for (var i = 0; i < _items.length; i++)
                _queueRow(context, _items[i], i),
            ],
          ),
        ],
      ],
    );
  }

  String _fmt(String iso) {
    if (iso.isEmpty || iso == 'null') return '\u2014';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    String two(int v) => v.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)}';
  }

  Widget _verifyCard(BuildContext context, Map<String, dynamic> r, int i) {
    final cs = Theme.of(context).colorScheme;
    final compl = _completeness(r);
    final status = _status(r);
    final steps = <String>[
      'Personal',
      'Guardian',
      'Address',
      'Academic',
      'Review',
    ];
    // Steps derived from completeness (prototype :3144): done when the section
    // is complete, pending while below threshold, current for the last step.
    final stepStates = <String>[
      compl >= 70 ? 'done' : '',
      compl >= 70 ? 'done' : '',
      compl >= 70 ? 'done' : '',
      compl >= 70 ? 'done' : '',
      'cur',
    ];
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // photo (prototype T_photoSvg): avatar with the student's initials.
            Container(
              width: 44, height: 44, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, i),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(_name(r).isEmpty || _name(r) == '\u2014' ? '?'
                  : _name(r).split(' ').map((w) => w.isNotEmpty ? w[0] : '')
                      .take(2).join().toUpperCase(),
                  style: const TextStyle(fontSize: 16,
                      fontWeight: FontWeight.w700, color: Colors.white)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('Adm ${_adm(r)}',
                          style: TextStyle(fontSize: M3Type.small,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(width: 8),
                      PrPill(status),
                    ],
                  ),
                  Text(_name(r),
                      style: TextStyle(fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600, color: cs.onSurface)),
                  Text('${_cls(r)} · completeness $compl%',
                      style: TextStyle(fontSize: M3Type.small,
                          color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        // Data completeness + progress (prototype :3141-3142)
        Row(
          children: [
            Expanded(child: Text('Data completeness',
                style: TextStyle(fontSize: M3Type.body,
                    fontWeight: FontWeight.w600, color: cs.onSurface))),
            Text('$compl%', style: TextStyle(fontSize: M3Type.body,
                fontWeight: FontWeight.w700, color: cs.primary)),
          ],
        ),
        const SizedBox(height: 8),
        ClipRRect(
          borderRadius: BorderRadius.circular(6),
          child: LinearProgressIndicator(
            value: compl / 100,
            minHeight: 6,
            backgroundColor: cs.surfaceContainerLow,
            valueColor: AlwaysStoppedAnimation<Color>(cs.primary),
          ),
        ),
        const SizedBox(height: 12),
        // Steps strip (prototype :3144-3145)
        Row(
          children: [
            for (var si = 0; si < steps.length; si++)
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 22, height: 22, alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: stepStates[si] == 'done'
                            ? cs.secondaryContainer
                            : (stepStates[si] == 'cur'
                                ? cs.primaryContainer
                                : cs.surfaceContainerLow),
                        borderRadius: BorderRadius.circular(10),
                        border: stepStates[si] == 'cur'
                            ? Border.all(color: cs.primary, width: 2)
                            : null,
                      ),
                      child: Text(stepStates[si] == 'done'
                          ? T_icCheck() : (si + 1).toString(),
                          style: TextStyle(fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: stepStates[si] == 'done'
                                  ? cs.onSecondaryContainer
                                  : (stepStates[si] == 'cur'
                                      ? cs.onPrimaryContainer
                                      : cs.onSurfaceVariant))),
                    ),
                    const SizedBox(height: 4),
                    Text(steps[si], style: TextStyle(fontSize: M3Type.tiny,
                        color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
          ],
        ),
        const SizedBox(height: 14),
        // `.v-data` KV table (prototype `teacher_app_hermes.html:3443-3444`):
        // Class/Section, Roll, Adm, DOB, Gender, Blood, Father, Mother,
        // Mobile, Address — honest '—' when the record has none.
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: cs.outlineVariant),
          ),
          child: Column(
            children: [
              _kvRow(context, 'Class / Section', '${_cls(r)}'),
              _kvRow(context, 'Roll Number',
                  '${r['rollNo'] ?? r['roll'] ?? '\u2014'}'),
              _kvRow(context, 'Admission No.', _adm(r)),
              _kvRow(context, 'Date of Birth', '${r['dob'] ?? '\u2014'}'),
              _kvRow(context, 'Gender', '${r['gender'] ?? '\u2014'}'),
              _kvRow(context, 'Blood Group',
                  '${r['blood'] ?? r['bloodGroup'] ?? '\u2014'}'),
              _kvRow(context, 'Father',
                  '${r['father'] ?? r['guardian'] ?? '\u2014'}'),
              _kvRow(context, 'Mother', '${r['mother'] ?? '\u2014'}'),
              _kvRow(context, 'Mobile',
                  '${r['pphone'] ?? r['parentMobile'] ?? '\u2014'}'),
              _kvRow(context, 'Address', '${r['address'] ?? '\u2014'}'),
            ],
          ),
        ),
        const SizedBox(height: 14),
        // Review sections pills (prototype :3146 T_section)
        _sectionRow(context, 'Personal details',
            compl >= 70 ? 'Complete' : 'Pending'),
        _sectionRow(context, 'Guardian details',
            compl >= 70 ? 'Complete' : 'Pending'),
        _sectionRow(context, 'Address',
            compl >= 70 ? 'Complete' : 'Pending'),
        _sectionRow(context, 'Academic details',
            compl >= 70 ? 'Complete' : 'Pending'),
        const SizedBox(height: 12),
        // Verification remarks + textarea (prototype :3147-3148)
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Verification remarks',
                style: TextStyle(fontSize: M3Type.small,
                    fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 6),
            TextField(
              controller: _remarksCtrl,
              decoration: InputDecoration(
                hintText: 'Optional remarks',
                border: OutlineInputBorder(),
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(
                    horizontal: 12, vertical: 10),
              ),
              maxLines: 2,
            ),
          ],
        ),
        const SizedBox(height: 14),
        // proof-actions: Verify / Request Correction / Save Review
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            PrButton('Verify', icon: Icons.check, expanded: false,
                onTap: _busy == null ? () => _verify(r) : null),
            PrButton('Request Correction',
                icon: Icons.priority_high_outlined, outlined: true,
                expanded: false,
                onTap: widget.api == null
                    ? null
                    : () => teacherCorrectionSheet(
                        context, widget.api!, [r])),
            PrButton('Save Review', icon: Icons.save, expanded: false,
                onTap: _busy == null ? () => _saveCurrentReview(delta: 1) : null),
          ],
        ),
        const SizedBox(height: 14),
        // Previous / Next Student
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            PrActionChip('Previous', icon: Icons.chevron_left,
                onTap: _queueIndex > 0 && _busy == null
                    ? () => _saveCurrentReview(delta: -1) : null),
            PrActionChip('Next Student', icon: Icons.chevron_right,
                onTap: _queueIndex < _items.length - 1 && _busy == null
                    ? () => _saveCurrentReview(delta: 1) : null),
          ],
        ),
        const SizedBox(height: 10),
        Text('Workflow: Data Collected → Teacher Review → Verify → Record verified. '
            'Correction returns for changes.',
            style: TextStyle(fontSize: M3Type.tiny,
                color: cs.onSurfaceVariant)),
      ],
    );
  }

  /// Prototype `.v-data` KV row — label (muted) + value (medium).
  Widget _kvRow(BuildContext context, String label, String value) {
    final cs = Theme.of(context).colorScheme;
    final v = value.trim();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 4,
            child: Text(label,
                style:
                    TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          ),
          Expanded(
            flex: 6,
            child: Text(v.isEmpty || v == '\u2014' ? '\u2014' : v,
                style: const TextStyle(
                    fontSize: 13, fontWeight: FontWeight.w500)),
          ),
        ],
      ),
    );
  }

  Widget _sectionRow(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    final ok = v == 'Complete';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(child: Text(k, style: TextStyle(fontSize: M3Type.small,
              color: cs.onSurfaceVariant))),
          PrPill(v, tone: ok ? PillTone.ok : PillTone.warn),
        ],
      ),
    );
  }

  Widget _queueRow(BuildContext context, Map<String, dynamic> r, int i) {
    final cs = Theme.of(context).colorScheme;
    final active = i == _queueIndex;
    return EdumidListItem(
      title: _name(r),
      sub: 'Adm ${_adm(r)} · ${_cls(r)} · completeness ${_completeness(r)}%',
      trailing: PrPill(_status(r)),
      onTap: active ? null : () => setState(() => _queueIndex = i),
      staggerIndex: i,
    );
  }
}

/// A small check icon for a done step (kept inline so the verify screen does not
/// depend on the prototype's icon sprite).
String T_icCheck() => '\u2713';



/// ─────────────────────────────────────────────────────────────────────────────
/// H. Proof Review
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherProofScreen extends StatefulWidget {
  const TeacherProofScreen({
    super.key,
    required this.onOpenStudent,
    required this.proofs,
    this.live = false,
    this.api,
    this.school,
    this.students = const [],
    this.onGotoVerify,
  });
  final void Function(String studentId) onOpenStudent;
  final List<dynamic> proofs;
  final bool live;
  final Api? api;
  final String? school;

  /// Live `GET /teacher/students` rows — the student picker of the
  /// "Request Correction" sheet (a correction is always per student).
  final List<dynamic> students;
  final VoidCallback? onGotoVerify;

  @override
  State<TeacherProofScreen> createState() => _TeacherProofScreenState();
}

class _TeacherProofScreenState extends State<TeacherProofScreen> {
  late List<Map<String, dynamic>> _rows = _map(widget.proofs);
  String? _busy;

  static List<Map<String, dynamic>> _map(List<dynamic> src) => [
        for (final p in src)
          if (p is Map) p.cast<String, dynamic>(),
      ];

  @override
  void didUpdateWidget(covariant TeacherProofScreen old) {
    super.didUpdateWidget(old);
    if (!identical(old.proofs, widget.proofs)) _rows = _map(widget.proofs);
  }

  Future<void> _reload() async {
    final api = widget.api;
    if (api == null) return;
    try {
      final fresh = await api.teacherProofQueue();
      if (!mounted) return;
      setState(() => _rows = _map(fresh));
    } catch (_) {
      /* the card keeps its last known state; the action result is shown below */
    }
  }

  /// POST /teacher/proofs/:id/review — real, class-scoped. The backend records
  /// the decision in `proof_reviews` and returns `finalApproval:false`: the
  /// final sign-off is the Principal's / a delegated approver's (C36/C89).
  /// Download the proof-reading PDF of the batch's class (prototype
  /// `Download sample PDF / Download full batch PDF`, C24 teacher-scoped).
  /// `GET /school/students/:classId/id-card-pdf` via [downloadClassProof].
  Future<void> _downloadPdf(Map<String, dynamic> m) async {
    final api = widget.api;
    if (api == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('No API connection — cannot download the proof PDF.')));
      return;
    }
    final classId = '${m['classId'] ?? m['class_id'] ?? m['cls'] ?? ''}';
    if (classId.isEmpty || classId == 'null') {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('No class id on this proof — cannot download.')));
      return;
    }
    final label = '${m['projectName'] ?? m['name'] ?? 'proof'}';
    await TeacherClassesScreen.downloadClassProof(
        context, api, classId, label);
  }

  Future<void> _review(Map<String, dynamic> m, String decision) async {
    final api = widget.api;
    if (api == null) return;
    final messenger = ScaffoldMessenger.of(context);
    setState(() => _busy = '${m['id']}');
    try {
      final res = await api.teacherReviewProof('${m['id']}', decision);
      final finalBy = '${res['finalApprovalBy'] ?? 'principal'}'
          .replaceAll('_', ' ');
      messenger.showSnackBar(SnackBar(
          content: Text(decision == 'approve'
              ? 'Review recorded as approved. Final sign-off stays with the '
                  '$finalBy (C36).'
              : 'Changes requested. The proof goes back for revision.')));
      await _reload();
    } catch (e) {
      messenger.showSnackBar(
          SnackBar(content: Text('Proof review failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  /// Open → GET /teacher/proofs/:id (review trail + watermarked PDF).
  Future<void> _open(Map<String, dynamic> m) async {
    final api = widget.api;
    if (api == null) return;
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => FutureBuilder<Map<String, dynamic>>(
        future: api.teacherProof('${m['id']}'),
        builder: (ctx, snap) {
          if (!snap.hasData) {
            return const SizedBox(
                height: 160,
                child: Center(child: CircularProgressIndicator()));
          }
          final d = snap.data!;
          final rev = (d['reviews'] is List) ? d['reviews'] as List : const [];
          final cls = (d['classes'] is List) ? d['classes'] as List : const [];
          final cs = Theme.of(ctx).colorScheme;
          Widget kv(String k, String v) => Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(
                  children: [
                    SizedBox(
                        width: 110,
                        child: Text(k,
                            style: TextStyle(
                                fontSize: M3Type.small,
                                color: cs.onSurfaceVariant))),
                    Expanded(
                        child: Text(v,
                            style: TextStyle(
                                fontSize: M3Type.small,
                                fontWeight: FontWeight.w600))),
                  ],
                ),
              );
          return ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            children: [
              Text('Proof ${d['version'] ?? ''}',
                  style: TextStyle(
                      fontSize: M3Type.sectionHead,
                      fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              kv('Project', '${d['projectName'] ?? '\u2014'}'),
              kv('Status', '${d['status'] ?? '\u2014'}'),
              kv('Classes',
                  cls.isEmpty ? '\u2014' : cls.map((c) => '${c['name']}').join(', ')),
              kv('Watermarked PDF', '${d['watermarkedPdfUrl'] ?? '\u2014'}'),
              const SizedBox(height: 10),
              Text('Review trail',
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600)),
              const SizedBox(height: 4),
              if (rev.isEmpty)
                Text('No review recorded yet.',
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: cs.onSurfaceVariant))
              else
                for (final r in rev)
                  if (r is Map)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Text(
                          '${r['decision']} \u00b7 ${r['reviewer_name'] ?? '\u2014'}'
                          ' \u00b7 ${_fmt('${r['created_at'] ?? ''}')}'
                          '${'${r['remarks'] ?? ''}'.isEmpty ? '' : '\n${r['remarks']}'}',
                          style: TextStyle(fontSize: M3Type.small)),
                    ),
            ],
          );
        },
      ),
    );
  }

  String _fmt(String iso) {
    if (iso.isEmpty || iso == 'null') return '\u2014';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    String two(int v) => v.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)}';
  }

  /// Flag issue → POST /teacher/proofs/:id/flag (audited). A teacher may flag
  /// any proof inside an assigned class; the backend records the defect and
  /// moves the proof to changes-requested.
  Future<void> _flag(Map<String, dynamic> m) async {
    final api = widget.api;
    final id = '${m['id'] ?? ''}';
    if (api == null || id.isEmpty || _busy != null) return;
    final res = await showDialog<dynamic>(
      context: context,
      builder: (_) => const FlagProofDialog(),
    );
    if (res == null || !mounted) return;
    setState(() => _busy = id);
    try {
      await api.flagTeacherProof(
        id,
        reason: '${res.reason ?? ''}',
        note: (res.note is String && res.note.isNotEmpty) ? res.note : null,
      );
      if (!mounted) return;
      setState(() => _busy = null);
      await _reload();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Proof flagged — changes requested.')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = null);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not flag the proof: $e')));
    }
  }

  /// Submit correction → POST /teacher/proofs/:id/correction (audited, C36).
  /// The correction is per-student; the student picker lists the teacher's
  /// own assigned-class students ([widget.students]). Final sign-off stays
  /// with the Principal.
  Future<void> _correct(Map<String, dynamic> m) async {
    final api = widget.api;
    final id = '${m['id'] ?? ''}';
    if (api == null || id.isEmpty || _busy != null) return;
    final students = widget.students.whereType<Map<String, dynamic>>().toList();
    if (students.isEmpty) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'No students in your assigned classes yet — nothing to correct.')));
      return;
    }
    final res = await showDialog<dynamic>(
      context: context,
      builder: (_) => CorrectionDialog(students: students),
    );
    if (res == null || !mounted) return;
    setState(() => _busy = id);
    try {
      await api.submitTeacherCorrection(
        id,
        field: '${res.field ?? ''}',
        oldValue: res.oldValue == null || res.oldValue == '—'
            ? null
            : '${res.oldValue}',
        newValue: '${res.newValue ?? ''}',
        evidenceRef: '${res.evidenceRef ?? ''}',
        studentId: '${res.studentId ?? ''}',
      );
      if (!mounted) return;
      setState(() => _busy = null);
      await _reload();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Correction raised — pending Principal sign-off (C36).')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = null);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not raise the correction: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final q = _rows;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Proof Review',
            trailing: StatusChip('${q.length} pending', dot: true)),
        Text('Limited to assigned classes. Final approval remains with the '
            'Principal or a delegated approver (C36).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (q.isEmpty)
          PrEmpty(
            icon: Icons.check_circle_outline,
            title: 'No proofs pending',
            sub: 'All assigned proofs are reviewed.',
            action: widget.onGotoVerify == null
                ? null
                : TextButton.icon(
                    onPressed: widget.onGotoVerify,
                    icon: const Icon(Icons.fact_check_outlined, size: 18),
                    label: const Text('Go to data verification'),
                  ),
          )
        else
          for (var i = 0; i < q.length; i++) ...[
            _proofCard(context, q[i], i),
            const SizedBox(height: 10),
          ],
      ],
    );
  }

  Widget _proofCard(BuildContext context, dynamic p, int i) {
    final cs = Theme.of(context).colorScheme;
    final m = (p is Map) ? p.cast<String, dynamic>() : <String, dynamic>{};
    final version = '${m['version'] ?? '\u2014'}';
    final status = '${m['status'] ?? '\u2014'}';
    final classes = '${m['classes'] ?? '\u2014'}';
    final preview = <String, dynamic>{
      'project': '${m['projectName'] ?? '\u2014'}',
      'classes': classes,
      'version': version,
      'cards': 'CR80 front+back',
    };

    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.errorContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.badge_outlined,
                  color: cs.onErrorContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('$version \u00b7 $classes',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(width: 8),
                      PrPill(status),
                    ],
                  ),
                  Text('${m['projectName'] ?? '\u2014'}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text(
                      '${_fmt('${m['createdAt'] ?? ''}')} \u00b7 '
                      '${preview['cards']}',
                      style: TextStyle(
                          fontSize: M3Type.small,
                          color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        _cr80Preview(context, preview),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            for (final l in const ['Photo', 'QR code', 'Data'])
              Text(l,
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 12),
        if (_busy == '${m['id']}')
          const Padding(
            padding: EdgeInsets.only(bottom: 8),
            child: LinearProgressIndicator(minHeight: 2),
          ),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            PrActionChip('Open',
                icon: Icons.open_in_new, onTap: () => _open(m)),
            PrActionChip('Download PDF',
                icon: Icons.download_outlined,
                onTap: _busy == null ? () => _downloadPdf(m) : null),
            PrButton('Approve',
                icon: Icons.check,
                onTap: _busy == null ? () => _review(m, 'approve') : null,
                expanded: false),
            PrButton('Reject',
                icon: Icons.close, outlined: true, expanded: false,
                onTap: _busy == null ? () => _review(m, 'reject') : null),
            PrActionChip('Flag issue',
                icon: Icons.flag_outlined,
                onTap: _busy == null ? () => _flag(m) : null),
            PrActionChip('Request Correction',
                icon: Icons.priority_high_outlined,
                onTap: _busy == null ? () => _correct(m) : null),
          ],
        ),
      ],
    );
  }

  /// Mini CR80 preview (navy header, fields, signed-QR placeholder).
  Widget _cr80Preview(BuildContext context, Map<String, dynamic> s) {
    final cs = Theme.of(context).colorScheme;
    return Center(
      child: Container(
        width: 230,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: cs.surfaceContainerLow,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Column(
          children: [
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 10),
              decoration: BoxDecoration(
                color: _cr80Navy,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  Container(
                    width: 22,
                    height: 22,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text('ED',
                        style: TextStyle(
                            fontSize: 9,
                            fontWeight: FontWeight.w800,
                            color: _cr80Navy)),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      widget.school ?? '\u2014',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          fontSize: 8, color: Colors.white.withOpacity(0.9)),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 44,
                  height: 50,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Icon(Icons.person, color: cs.onSurfaceVariant),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _cfField('Project', '${s['project'] ?? '\u2014'}'),
                      _cfField('Classes', '${s['classes'] ?? '\u2014'}'),
                      _cfField('Version', '${s['version'] ?? '\u2014'}'),
                      _cfField('Cards', '${s['cards'] ?? '\u2014'}'),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(4),
                    border: Border.all(color: Colors.black12),
                  ),
                  child: Icon(Icons.qr_code_2,
                      size: 30, color: Colors.black87),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Principal',
                          style: TextStyle(
                              fontSize: 8,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Container(height: 1, color: cs.outline),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _cfField(String k, String v) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 54,
            child: Text(k,
                style: TextStyle(
                    fontSize: 6.5, color: Colors.grey.shade600)),
          ),
          Expanded(
            child: Text(v,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                    fontSize: 7.5, fontWeight: FontWeight.w600)),
          ),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Cards — Receive cards / Card status
/// ─────────────────────────────────────────────────────────────────────────────
/// Prototype `cardsScreen()` (`teacher_app_hermes.html:5507`): "Receive cards"
/// for a teacher ("Card status" for a vendor). Lists ID cards sent to print
/// with a "Mark received" action once a card reaches the delivered stage.
/// There is no card-delivery endpoint in the teacher contract, so the screen
/// renders the prototype structure with an honest empty state — no sample
/// cards are ever shown.
class TeacherCardsScreen extends StatefulWidget {
  const TeacherCardsScreen({super.key, this.api});
  final Api? api;

  @override
  State<TeacherCardsScreen> createState() => _TeacherCardsScreenState();
}

class _TeacherCardsScreenState extends State<TeacherCardsScreen> {
  List<dynamic> _roster = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LIVE class-scoped roster: GET /teacher/students. The teacher's assigned
  /// students are the cards they may receive; the backend has NO card-delivery
  /// list endpoint for the teacher yet (send-print is POST /school/students/:id/
  /// send-print only), so the card status is an honest state — never fabricated.
  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await api.teacherStudents();
      if (!mounted) return;
      setState(() {
        _roster = rows;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load your class roster.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    final inScope = _roster.length;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Receive cards'),
        Text('Card delivery status for your assigned students. Cards appear here '
            'once the vendor sends them to print; mark each one received when '
            'it is handed over.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        if (_error == null) ...[
          // Prototype fallback: `<p>No cards sent to print yet.</p>`
                  SectionCard(
                    flat: false,
                    padding: const EdgeInsets.all(16),
                    children: [
                      PrEmpty(
                        icon: Icons.credit_card_outlined,
                        title: 'No cards sent to print yet',
                        sub: 'No cards sent to print yet.',
                      ),
                    ],
                  ),
                ],
        ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// I. Timetable
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherTimetableScreen extends StatefulWidget {
  const TeacherTimetableScreen({super.key, this.api});
  final Api? api;
  @override
  State<TeacherTimetableScreen> createState() => _TeacherTimetableScreenState();
}

class _TeacherTimetableScreenState extends State<TeacherTimetableScreen> {
  /// Mon–Fri chip row (the prototype's `TData.days` labels, no data).
  static const _weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

  String _day = _schoolDay(DateTime.now());
  Map<String, dynamic>? _data;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LIVE timetable: GET /teacher/timetable. The backend has NO timetable table
  /// yet → honest empty `{data:[], meta:{available:false, reason:...}}`; the
  /// screen names that exact reason (C28) instead of rendering sample rows.
  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final d = await api.teacherTimetable();
      if (!mounted) return;
      setState(() {
        _data = d;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the timetable.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    final data = _data;
    final all = (data?['data'] is List) ? (data!['data'] as List) : const <dynamic>[];
    // The backend returns `dayOfWeek` 1..7; show only the selected day.
    final dayNo = _weekDays.indexOf(_day) + 1;
    final rows = all
        .where((r) =>
            r is! Map ||
            r['dayOfWeek'] == null ||
            int.tryParse('${r['dayOfWeek']}') == dayNo)
        .toList();
    // "Now" highlight: only when viewing today's day AND current time falls
    // within a period's start–end window (prototype shows "Now" tag on current period).
    final now = DateTime.now();
    final todayName = _schoolDay(now);
    final nowMinutes = now.hour * 60 + now.minute;
    int _hmToMinutes(String hm) {
      final parts = hm.split(':');
      if (parts.length != 2) return -1;
      final h = int.tryParse(parts[0]);
      final m = int.tryParse(parts[1]);
      if (h == null || m == null) return -1;
      return h * 60 + m;
    }
    bool _isNow(dynamic r) {
      if (_day != todayName) return false;
      if (r is! Map) return false;
      final s = _hmToMinutes('${r['startTime'] ?? r['start'] ?? ''}');
      final e = _hmToMinutes('${r['endTime'] ?? r['end'] ?? ''}');
      if (s < 0 || e < 0) return false;
      return nowMinutes >= s && nowMinutes <= e;
    }
    final meta = data?['meta'];
    final reason = meta is Map ? '${meta['reason'] ?? ''}' : '';
    final emptyReason = reason.isEmpty
        ? 'No timetable entries for your classes right now.'
        : 'No timetable yet ($reason).';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Timetable',
            trailing: StatusChip('Week', dot: true)),
        const SizedBox(height: 4),
        Wrap(
          spacing: 8,
          children: [
            for (final d in _weekDays)
              M3Chip(d,
                  selected: _day == d, onTap: () => setState(() => _day = d)),
          ],
        ),
        const SizedBox(height: 12),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        if (rows.isEmpty && _error == null)
          PrEmpty(
            icon: Icons.calendar_today_outlined,
            title: 'No timetable yet',
            sub: emptyReason,
          )
        else
          SectionCard(
            children: [
              for (var i = 0; i < rows.length; i++)
                _row(context, rows[i], isNow: _isNow(rows[i])),
            ],
          ),
      ],
    );
  }

  Widget _row(BuildContext context, dynamic r, {required bool isNow}) {
    final cs = Theme.of(context).colorScheme;
    final List<String> parts = r is List
        ? r.map((e) => '$e').toList()
        : (r is Map
            ? [
                _hhmm(r['startTime'] ?? r['start']),
                _hhmm(r['endTime'] ?? r['end']),
                '${r['className'] ?? r['class'] ?? r['classId'] ?? '\u2014'}'
                    .replaceFirst(
                        RegExp(r'^Class\s+', caseSensitive: false), ''),
                '${r['section'] ?? ''}',
                '${r['subject'] ?? '\u2014'}',
                '${r['room'] ?? '\u2014'}',
              ]
            : const ['\u2014', '\u2014', '\u2014', '\u2014', '\u2014', '\u2014']);
    while (parts.length < 6) {
      parts.add('\u2014');
    }
    final isFree = parts[2] == '\u2014';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        color: isNow ? cs.primaryContainer : null,
        borderRadius: isNow ? BorderRadius.circular(12) : null,
        border: Border(
          bottom: BorderSide(
            color: isNow ? Colors.transparent : cs.outlineVariant,
          ),
        ),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 44,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(parts[0],
                    style: TextStyle(
                        fontSize: M3Type.small,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                Text(parts[1],
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (isNow) ...[
                  Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 6, vertical: 2),
                    margin: const EdgeInsets.only(bottom: 3),
                    decoration: BoxDecoration(
                      color: cs.primary,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.schedule,
                            size: 11, color: cs.onPrimary),
                        const SizedBox(width: 3),
                        Text('Now',
                            style: TextStyle(
                                fontSize: M3Type.tiny,
                                fontWeight: FontWeight.w700,
                                color: cs.onPrimary)),
                      ],
                    ),
                  ),
                ],
                Text(isFree ? 'Free period' : parts[4],
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                if (!isFree)
                  Text('Class ${parts[2]} ${parts[3]} \u00b7 ${parts[4]}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          if (!isFree && parts[5] != '\u2014')
            Text('Room ${parts[5]}',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// J. Notifications
/// ─────────────────────────────────────────────────────────────────────────────
/// NOTIFICATION CENTER for the teacher app (owner ruling 2026-12-20 —
/// OkCredit-style list + full-screen viewer). Role adapter only: the UI is the
/// shared [NotificationCenterScreen] (`lib/school/notification_center.dart`).
///
///   GET   /school/notices             — client-scoped notices + attachments
///   GET   /teacher/notifications      — the teacher's own in-app rows
///   PATCH /school/notices/:id/read, /school/notices/read-all  (migration 0028)
///   POST  /notifications/:id/read, /notifications/mark-all-read
class TeacherNotificationsScreen extends StatelessWidget {
  const TeacherNotificationsScreen(
      {super.key, required this.api, this.initialNoticeId});
  final Api api;

  /// Push deep link (`?noticeId=<id>`) — opens that notice full-screen.
  final String? initialNoticeId;

  Future<List<NotifyItem>> _load() async {
    final items = <NotifyItem>[];
    Object? firstError;
    var failures = 0;
    try {
      // `/teacher/notices` is the TEACHER-scoped board (full-school broadcasts
      // + notices targeted at the caller's own classes, C24) and its `read_at`
      // is the teacher's own column. `/school/notices` is the principal route
      // and can 403 for a teacher token, so it is only the fallback.
      final t = await api.teacherNotices();
      if (t.isNotEmpty) {
        items.addAll(noticeItemsFrom(t));
      } else {
        items.addAll(noticeItemsFrom(await api.schoolNotices()));
      }
    } catch (e) {
      failures++;
      firstError = e;
    }
    try {
      final d = await api.teacherNotifications();
      final data = d['data'] ?? d;
      items.addAll(appNotificationItems(data));
    } catch (e) {
      failures++;
      firstError ??= e;
    }
    if (items.isEmpty && failures == 2) throw Exception('$firstError');
    return items;
  }

  Future<void> _markRead(NotifyItem n) async {
    if (n.appNotification) {
      await api.markNotificationRead(n.id);
    } else {
      await api.markNoticeRead(n.id);
    }
  }

  Future<int?> _markAllRead() async {
    try {
      await api.markAllNoticesRead();
    } catch (_) {
      // The notices half failed; the app half below still runs.
    }
    try {
      return await api.notificationsMarkAllRead();
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return NotificationCenterScreen(
      api: api,
      load: _load,
      markRead: _markRead,
      markAllRead: _markAllRead,
      header: TeacherPush.callAlertsTile(api),
      initialNoticeId: initialNoticeId,
      emptyTitle: 'No notifications yet',
      emptySub: 'Attendance, verification, proof review, timetable, class '
          'changes, announcements and urgent alerts for your classes will '
          'appear here.',
      suggestions: _suggestions(context),
    );
  }

  /// Prototype :3532-3543 — "Suggested to you": colleague suggestions.
  /// Backend ask: colleague-suggestion read endpoint not yet exposed for
  /// teacher scope. Rendered as an honest note per C28 — no sample cards,
  /// no dead button.
  List<Widget> _suggestions(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return [
      SectionCard(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: cs.surfaceContainerLowest,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: cs.outlineVariant, width: 1),
                ),
                child: Icon(Icons.person_outline,
                    color: cs.onSurfaceVariant, size: 22),
              ),
              const SizedBox(width: 12),
              Flexible(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('Suggested colleague',
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurfaceVariant)),
                    Text('Backend ask: colleague-suggestion read endpoint '
                        'not yet exposed for teacher scope.',
                        style: TextStyle(
                            fontSize: M3Type.small,
                            color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    ];
  }
}

// The pre-2026-12-20 list-only implementation (StatefulWidget + its own row
// builder) was replaced by the shared NotificationCenterScreen above; the old
// state class is deleted, not left as a second source of truth.

/// ─────────────────────────────────────────────────────────────────────────────
/// B. Profile
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherProfileScreen extends StatefulWidget {
  const TeacherProfileScreen({super.key, required this.api});
  final Api api;
  @override
  State<TeacherProfileScreen> createState() => _TeacherProfileScreenState();
}

class _TeacherProfileScreenState extends State<TeacherProfileScreen> {
  Map<String, dynamic>? _p;
  List<Map<String, dynamic>> _classes = const [];
  bool _loading = true;
  String? _error;
  /// Client-side lock mirroring the prototype's localStorage lock
  /// (teacher_app_hermes.html `t_profile_state` / `st.locked`). No backend
  /// endpoint exists for teacher profile lock — the toggle is device-local
  /// and honest about it.
  bool _locked = false;

  @override
  void initState() {
    super.initState();
    _load();
    SharedPreferences.getInstance().then((p) {
      if (!mounted) return;
      setState(() => _locked = p.getBool('teacher_profile_locked') ?? false);
    });
  }

  /// LIVE profile: GET /teacher/profile -> {data:{id, fullName, email, phone,
  /// status, role, clientId, createdAt, designation (null), employeeId (null)}}
  /// + the teacher's real assigned classes (GET /teacher/classes). Absent
  /// fields render the honest em-dash '—' (C28), never sample data.
  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.api.teacherProfile(),
        widget.api.teacherClasses(),
      ]);
      if (!mounted) return;
      final p = results[0] is Map
          ? Map<String, dynamic>.from(results[0] as Map)
          : <String, dynamic>{};
      final data = p['data'] is Map ? p['data'] as Map : p;
      final cls = results[1] is List ? results[1] as List : const <dynamic>[];
      setState(() {
        _p = Map<String, dynamic>.from(data as Map);
        _classes = [
          for (final c in cls)
            if (c is Map) Map<String, dynamic>.from(c),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load your profile.';
      });
    }
  }

  String _v(dynamic v) => (v == null || '$v'.isEmpty || '$v' == 'null')
      ? '\u2014'
      : '$v';

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    final p = _p ?? <String, dynamic>{};
    final api = widget.api;
    final name = _v(p['fullName']);
    final designation = _v(p['designation']);
    final employeeId = _v(p['employeeId']);
    final phone = _v(p['phone']);
    final email = _v(p['email']);
    final status = _v(p['status']);
    final classesLabel =
        _classes.isEmpty ? '\u2014' : _classes.map((c) => '${c['name'] ?? c['classScope'] ?? c['id']}').join(', ');
    final heroSub = <String>[
      if (designation.isNotEmpty && designation != '\u2014') designation,
      if (employeeId.isNotEmpty && employeeId != '\u2014') employeeId,
    ].join(' \u00b7 ');
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        // Prototype `.id-hero` (`teacher_app_hermes.html:1698-1703`): the brand
        // 135° gradient + conic HUD ring + glow, radius 28.
        EdumidHeroSurface(
          child: Row(
            children: [
              Container(
                width: 64,
                height: 64,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white.withOpacity(.18),
                  border:
                      Border.all(color: Colors.white.withOpacity(.35), width: 1.5),
                ),
                child: Text(m3Initials(name),
                    style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w600,
                        color: Colors.white)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name,
                        style: TextStyle(
                            fontSize: M3Type.heroName,
                            fontWeight: FontWeight.w600,
                            color: Colors.white)),
                    Text(heroSub.isEmpty ? '\u2014' : heroSub,
                        style: TextStyle(
                            fontSize: M3Type.heroSub,
                            color: Colors.white.withOpacity(.85))),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0x33FFFFFF),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.verified_user,
                              size: 15, color: Colors.white),
                          const SizedBox(width: 5),
                          Text('\u2014', // C28: school name not returned.
                              style: TextStyle(
                                  fontSize: M3Type.chip,
                                  fontWeight: FontWeight.w500,
                                  color: Colors.white)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            if (!_locked)
              PrButton('Edit personal details',
                  icon: Icons.edit_outlined, expanded: false,
                  onTap: () => showDialog<void>(
                    context: context,
                    builder: (_) => EditProfileDialog(api: api),
                  )),
            if (!_locked)
              PrButton('Lock profile', icon: Icons.lock_outline, expanded: false,
                  onTap: _lockProfile),
            PrActionChip('Send', icon: Icons.send_outlined,
                onTap: () => showBlockedDialog(context, 'Send profile',
                    'No profile-share endpoint exists for the teacher app.')),
            PrActionChip('Print', icon: Icons.print_outlined,
                onTap: () => showBlockedDialog(context, 'Print profile',
                    'No profile print/share contract exists for the teacher app; printing/reprint is the vendor/P-141 flow.')),
          ],
        ),
        if (_locked) ...[
          const SizedBox(height: 12),
          PrBanner(
            icon: Icons.lock_outline,
            child: Text(
                'Profile is locked — the details above are print-ready for ID '
                'cards and documents. Unlocking requires owner confirmation.'),
          ),
        ],
        SectionHead('Personal details', marginTop: 18),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Full name', name),
            _kv(context, 'Gender', '\u2014'),
            _kv(context, 'Date of birth', '\u2014'),
            _kv(context, 'Mobile', phone),
            _kv(context, 'Alternate mobile', '\u2014'),
            _kv(context, 'Email', email),
            _kv(context, 'Address', '\u2014'),
            _kv(context, 'PIN code', '\u2014'),
            _kv(context, 'Emergency contact', '\u2014'),
          ],
        ),
        SectionHead('Employment details', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Employee ID', employeeId),
            _kv(context, 'School', '\u2014'),
            _kv(context, 'Campus', '\u2014'),
            _kv(context, 'Designation', designation),
            _kv(context, 'Department', '\u2014'),
            _kv(context, 'Employment type', '\u2014'),
            _kv(context, 'Joining date', '\u2014'),
            _kv(context, 'Status', status),
          ],
        ),
        SectionHead('Assignments', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Assigned classes', classesLabel),
            _kv(context, 'Assigned sections', '\u2014'),
            _kv(context, 'Subjects', '\u2014'),
            _kv(context, 'Class teacher', '\u2014'),
            _kv(context, 'Academic session', '\u2014'),
          ],
        ),
        SectionHead('Security & password', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Mobile (registered)', phone),
            _kv(context, 'Password', '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'),
          ],
        ),
        const SizedBox(height: 8),
        PrButton('Change password',
            icon: Icons.lock_reset_outlined, outlined: true,
            onTap: () => showDialog<void>(
              context: context,
              builder: (_) => ChangePasswordDialog(api: api),
            )),
        const SizedBox(height: 12),
        SectionHead('Preferences', marginTop: 4),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            // Auto / Full / Low / Ultra motion tier — the same device-local
            // control the student, parent and driver apps carry. It hides
            // itself when no PerfScope is mounted (tests / previews).
            const PerfSettingTile(),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Assignments (classes, sections, subjects) are controlled by '
              'authorized school / vendor management. A teacher cannot '
              'independently access unassigned classes.'),
        ),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w500,
                    color: cs.onSurface)),
          ),
        ],
      ),
    );
  }

  Future<void> _lockProfile() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('teacher_profile_locked', true);
    if (!mounted) return;
    setState(() => _locked = true);
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
      content: Text(
          'Profile locked — the details are now print-ready for ID cards and documents.'),
    ));
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// I. More — the prototype's T_screenMore (`teacher_app_hermes.html:3612-3622`):
/// the hub of the remaining lanes + Sign out.
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherMoreScreen extends StatefulWidget {
  const TeacherMoreScreen({
    super.key,
    required this.onOpen,
    required this.api,
  });

  final void Function(String route) onOpen;
  final Api api;

  @override
  State<TeacherMoreScreen> createState() => _TeacherMoreScreenState();
}

class _TeacherMoreScreenState extends State<TeacherMoreScreen> {
  Map<String, dynamic>? _p;
  bool _loading = true;
  String? _error;

  static const List<Map<String, String>> _more = const [
    {'id': 'products',  'icon': 'storefront_outlined', 'label': 'Product Gallery',         'sub': 'Browse and order EdumID products'},
    {'id': 'social',    'icon': 'share_outlined',       'label': 'Social & Recognition',   'sub': 'Recognition cards & Instagram reach'},
    {'id': 'verify',    'icon': 'fact_check_outlined',  'label': 'Verify Students',        'sub': 'Student data verification queue'},
    {'id': 'proof',     'icon': 'badge_outlined',       'label': 'Proof Review',           'sub': 'Assigned-class proof review'},
    {'id': 'reprint',   'icon': 'refresh_outlined',     'label': 'Reprint Requests',       'sub': 'Class-scoped reprints'},
    {'id': 'corrections','icon': 'assignment_outlined', 'label': 'Corrections',            'sub': 'Endorse student-data corrections'},
    {'id': 'timetable', 'icon': 'schedule_outlined',    'label': 'Timetable',              'sub': 'Today & week'},
    {'id': 'reports',   'icon': 'fact_check_outlined',  'label': 'Reports',                'sub': 'Class reports & export'},
    {'id': 'support',   'icon': 'mail_outlined',        'label': 'Support',                'sub': 'Raise & track tickets'},
    {'id': 'cards',     'icon': 'mail_outlined',        'label': 'Receive cards',          'sub': 'Mark delivered cards received'},
    {'id': 'notifications','icon': 'notifications_outlined','label': 'Notifications',     'sub': 'Alerts & reminders'},
    {'id': 'profile',   'icon': 'person_outline',       'label': 'Profile',                'sub': 'Personal & employment details'},
  ];

  static final Map<String, IconData> _iconOf = {
    'storefront_outlined': Icons.storefront_outlined,
    'share_outlined': Icons.share_outlined,
    'fact_check_outlined': Icons.fact_check_outlined,
    'badge_outlined': Icons.badge_outlined,
    'refresh_outlined': Icons.refresh_outlined,
    'assignment_outlined': Icons.assignment_outlined,
    'schedule_outlined': Icons.schedule_outlined,
    'mail_outlined': Icons.mail_outlined,
    'notifications_outlined': Icons.notifications_outlined,
    'person_outline': Icons.person_outline,
  };

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LIVE identity: GET /teacher/profile (the hero's name + school tag).
  /// Absent fields render the honest em-dash (C28) — never the TData sample.
  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final d = await widget.api.teacherProfile();
      if (!mounted) return;
      final p = d is Map ? Map<String, dynamic>.from(d) : <String, dynamic>{};
      setState(() {
        _p = p['data'] is Map ? Map<String, dynamic>.from(p['data']) : <String, dynamic>{};
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() { _loading = false; _error = 'Could not load your profile.'; });
    }
  }

  String _v(dynamic v) => (v == null || '$v'.isEmpty || '$v' == 'null')
      ? '\u2014' : '$v';

  Future<void> _signOut(BuildContext context) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      await widget.api.logout();
      if (!mounted) return;
      messenger.showSnackBar(const SnackBar(
        content: Text('Signed out \u2014 please relaunch to sign in again.'),
      ));
    } catch (e) {
      if (!mounted) return;
      messenger.showSnackBar(SnackBar(content: Text('Sign out failed: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    final cs = Theme.of(context).colorScheme;
    final p = _p ?? <String, dynamic>{};
    final name = _v(p['fullName']);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // Prototype `.id-hero` (`teacher_app_hermes.html:3616-3618`): brand
        // gradient + conic ring + glow, radius 28, real name from /teacher/profile.
        EdumidHeroSurface(
          child: Row(
            children: [
              Container(
                width: 64,
                height: 64,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white.withOpacity(.18),
                  border:
                      Border.all(color: Colors.white.withOpacity(.35), width: 1.5),
                ),
                child: Text(
                  m3Initials(name),
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w600,
                    color: Colors.white,
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    GestureDetector(
                                          onTap: () => widget.onOpen('profile'),
                                          child: Text(
                                            name,
                                            style: TextStyle(
                                              fontSize: M3Type.heroName,
                                              fontWeight: FontWeight.w600,
                                              height: 30 / 28,
                                              color: Colors.white,
                                            ),
                                          ),
                                        ),
                    const SizedBox(height: 2),
                    Text(
                      _v(p['designation']),
                      style: TextStyle(
                          fontSize: M3Type.heroSub,
                          color: Colors.white.withOpacity(.85)),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0x33FFFFFF),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.verified_user,
                              size: 15, color: Colors.white),
                          const SizedBox(width: 5),
                          Text(
                            _v(p['school']), // not carried by /teacher/profile — honest '—'
                            style: const TextStyle(
                              fontSize: M3Type.chip,
                              fontWeight: FontWeight.w500,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SectionCard(
          flat: true,
          padding: const EdgeInsets.all(16),
          children: [
            ..._more.map((m) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: EdumidListItem(
                  leading: Icon(_iconOf[m['icon']]!, size: 22, color: cs.primary),
                  title: m['label']!,
                  sub: m['sub']!,
                  trailing: const Icon(Icons.chevron_right,
                      size: 18, color: Colors.black54),
                  onTap: () => widget.onOpen(m['id']!),
                ),
              );
            }),
            const Divider(height: 1),
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: EdumidListItem(
                leading: Icon(Icons.logout, size: 22, color: cs.error),
                title: 'Sign out',
                onTap: () => _signOut(context),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Data Home (school data landing — assigned-classes scope)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherDataHomeScreen extends StatefulWidget {
  const TeacherDataHomeScreen({super.key, required this.onOpen, this.api});
  final void Function(String route) onOpen;
  final Api? api;

  @override
  State<TeacherDataHomeScreen> createState() => _TeacherDataHomeScreenState();
}

class _TeacherDataHomeScreenState extends State<TeacherDataHomeScreen> {
  Map<String, dynamic>? _overview;
  List<dynamic> _classes = const [];
  List<dynamic> _students = const [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LIVE data home: GET /school/overview (school name) + GET /teacher/classes
  /// (assigned classes) + GET /teacher/students (roster in those classes). Any
  /// endpoint that fails resolves to its honest empty — the hero then renders
  /// the em-dash (C28), never the [TData] sample.
  Future<void> _load() async {
    final api = widget.api;
    Map<String, dynamic>? ov;
    List<dynamic> cl = const [];
    List<dynamic> st = const [];
    if (api != null) {
      try {
        ov = await api.schoolOverview();
      } catch (_) {
        ov = null;
      }
      try {
        cl = await api.teacherClasses();
      } catch (_) {
        cl = const [];
      }
      try {
        st = await api.teacherStudents();
      } catch (_) {
        st = const [];
      }
    }
    if (!mounted) return;
    setState(() {
      _overview = ov;
      _classes = cl;
      _students = st;
      _loading = false;
    });
  }

  String get _schoolName {
    final s = _overview?['schoolName'];
    return (s is String && s.trim().isNotEmpty) ? s : '\u2014';
  }

  List<String> get _classNames => [
        for (final c in _classes)
          if (c is Map && '${c['name'] ?? c['classScope'] ?? ''}'.isNotEmpty)
            '${c['name'] ?? c['classScope']}',
      ];

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final nStudents = _students.length;
    final nClasses = _classes.length;
    if (_loading) {
      return const Padding(
          padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    // hmScreen: whole screen fades/slides in (600 ms) —
    // teacher_app_hermes.html `datahome` page-level animation; card icons
    // wiggle once on enter (240 ms Classes, 400 ms Students).
    return RefreshIndicator(
      onRefresh: _load,
      child: HmEntrance(
        duration: const Duration(milliseconds: 600),
        child: ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // Prototype `.dh-hero` (`teacher_app_prototype.html:1301-1309`): the
        // 120° primary→tertiary gradient with white copy, on the Hermes bundle
        // stops so light + dark both read as the same saturated hero.
        Container(
          padding: const EdgeInsets.all(20),
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: cs.primaryContainer,
            gradient: Theme.of(context).extension<HermesExt>()?.linear ??
                M3Vibrant.heroGradient(cs),
            borderRadius: BorderRadius.circular(24),
            boxShadow: Theme.of(context).extension<HermesExt>()?.glow ??
                M3Shadow.card(cs.shadow),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(.22),
                      borderRadius: BorderRadius.circular(32),
                    ),
                    child: IconWiggleOnce(
                      delay: const Duration(milliseconds: 80),
                      child: const IconMotion(
                        kind: IconMotionKind.float,
                        child:
                            Icon(Icons.school_outlined, size: 30, color: Colors.white),
                      ),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(_schoolName,
                            style: const TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w600,
                                height: 1.3,
                                color: Colors.white)),
                        Text(
                          _classNames.isEmpty
                              ? 'No assigned classes'
                              : _classNames.join(', '),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: 13,
                              color: Colors.white.withOpacity(.88)),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  _stat(context, '$nStudents', 'Students'),
                  _stat(context, '$nClasses', 'Classes'),
                  _stat(context, '$nClasses', 'My Classes'),
                ],
              ),
            ],
          ),
        ),
        RiseIn(
          child: SectionHead('Data Sections', marginTop: 18)),
        const SizedBox(height: 6),
        _card(context, 'classes', Icons.school_outlined, 'Classes', '$nClasses',
            () => widget.onOpen('classes'),
            iconDelay: const Duration(milliseconds: 240)),
        const SizedBox(height: 10),
        _card(context, 'students', Icons.groups_outlined, 'Students',
            '$nStudents', () => widget.onOpen('students'),
            iconDelay: const Duration(milliseconds: 400)),
        Text(
            'Assigned-classes scope only (C24 \u00b7 BR-047) \u00b7 students of your '
            'classes \u00b7 C28 privacy fields hidden.',
            style: TextStyle(
                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
      ),
    ));
  }

  Widget _stat(BuildContext context, String v, String l) {
    return Expanded(
      child: Column(
        children: [
          CountUpText(v,
              style: const TextStyle(
                  fontSize: M3Type.kpiNumber,
                  fontWeight: FontWeight.w700,
                  color: Colors.white)),
          Text(l,
              style: TextStyle(
                  fontSize: M3Type.kpiLabel,
                  color: Colors.white.withOpacity(.85))),
        ],
      ),
    );
  }

  Widget _card(BuildContext context, String route, IconData icon, String title,
      String count, VoidCallback onTap,
      {Duration iconDelay = Duration.zero}) {
    final cs = Theme.of(context).colorScheme;
    return M3Pressable(
      pressedScale: 0.97,
      radius: 16,
      child: Material(
        color: cs.surfaceContainerLow,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: cs.outlineVariant),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                IconWiggleOnce(
                  delay: iconDelay,
                  child: Container(
                    width: 44,
                    height: 44,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: M3Vibrant.container(cs, 0),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(icon, color: M3Vibrant.onContainer(cs, 0)),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Text(title,
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                StatusChip(count, dot: true),
                const SizedBox(width: 6),
                Icon(Icons.chevron_right,
                    size: 20, color: cs.onSurfaceVariant),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// ───────────────────────────────────────────────────────────────────────────
/// T3 · Class detail — prototype `T_screenClassDetail()`.
/// Hero (class name), 3 stat chips (total / delivered / pending), 6 status
/// filter buttons with live counts, a "Missing Fields Summary" action, and the
/// class roster. Scoped by the class ID (uuid) — never the display name —
/// because a name filter yields an empty roster against the live API.
/// Reachable from the Classes tile "Open Class".
// ─────────────────────────────────────────────────────────────────────────────
class TeacherClassDetailScreen extends StatefulWidget {
  const TeacherClassDetailScreen({
    super.key,
    required this.api,
    required this.classId,
    required this.classes,
    this.onStudentTap,
    this.onEditProfileTap,
    this.onAddStudent,
  });
  final Api api;
  /// Class id (uuid) opened from the class tile.
  final String classId;
  final List<dynamic> classes;
  /// Optional row tap: opens the student detail (T6) for the tapped roster row.
  final void Function(String studentId)? onStudentTap;
  /// Optional callback: opens edit profile for a student from Missing Fields.
  final void Function(String studentId)? onEditProfileTap;
  /// Optional callback: opens the Add Student screen (T23) scoped to this class.
  final VoidCallback? onAddStudent;

  @override
  State<TeacherClassDetailScreen> createState() => _TeacherClassDetailScreenState();
}

class _TeacherClassDetailScreenState extends State<TeacherClassDetailScreen> {
  static const List<Map<String, String>> _filters = const [
    {'key': 'all', 'icon': 'groups', 'label': 'All Students', 'sub': 'View all students in this class'},
    {'key': 'nophoto', 'icon': 'camera', 'label': 'Without Photo', 'sub': 'Students without photo'},
    {'key': 'incomplete', 'icon': 'info', 'label': 'Incomplete Data', 'sub': 'Missing required details'},
    {'key': 'ready', 'icon': 'check', 'label': 'Ready to Print', 'sub': 'Locked & sent for print'},
    {'key': 'printing', 'icon': 'print', 'label': 'In Printing', 'sub': 'Currently in the print pipeline'},
    {'key': 'delivered', 'icon': 'school', 'label': 'Delivered', 'sub': 'ID cards delivered'},
    {'key': 'notprinted', 'icon': 'file_outline', 'label': 'Not Printed', 'sub': 'Students not yet sent for print'},
    {'key': 'printdone', 'icon': 'check_circle', 'label': 'Printing Done', 'sub': 'Print batch complete'},
    {'key': 'received', 'icon': 'check', 'label': 'Received', 'sub': 'ID cards received at school'},
  ];

  dynamic _class;
  List<dynamic> _roster = const [];
  String _filterKey = 'all';
  bool _loading = true;
  String _error = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
      setState(() {
        _loading = true;
        _error = '';
      });
      try {
        // Find the class by UUID from the classes list to get its display label
        _class = widget.classes.firstWhere(
          (c) => '${c['id'] ?? ''}' == widget.classId,
          orElse: () => null,
        );
        final roster = await widget.api.teacherStudents();
        if (!mounted) return;
        // Filter students by the class's UUID (the student rows carry
        // `classId`) — matching by display label ("6-A") returns 0 students
        // against the live API because the label includes the "Class " prefix.
        if (_class != null) {
          setState(() {
            _roster = roster
                .where((s) =>
                    '${s['classId'] ?? ''}' == widget.classId)
                .toList();
            _loading = false;
          });
        } else {
          setState(() {
            _roster = const [];
            _loading = false;
          });
        }
      } catch (e) {
        if (!mounted) return;
        setState(() {
          _error = 'Could not load the class roster: $e';
          _loading = false;
        });
      }
    }

  int _count(String key) {
    final list = _roster;
    switch (key) {
      case 'nophoto':
        return list.where((s) => '${s['photo'] ?? ''}' != 'Available').length;
      case 'incomplete':
        return list.where((s) => '${s['dataStatus'] ?? ''}' == 'Incomplete').length;
      case 'ready':
        return list.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photo'] ?? ''}';
          return d == 'Verified' && p == 'Available';
        }).length;
      case 'printing':
        return list.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photo'] ?? ''}';
          return d == 'Verified' && p != 'Available';
        }).length;
      case 'delivered':
        return list.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photo'] ?? ''}';
          return d == 'Verified' && p == 'Available';
        }).length;
      case 'notprinted':
        return list.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photoStatus'] ?? ''}';
          return d == 'Verified' && p != 'Available';
        }).length;
      case 'printdone':
        return list.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photoStatus'] ?? ''}';
          final cs = '${s['cardStage'] ?? ''}';
          return d == 'Verified' && p == 'Available' && cs == 'printdone';
        }).length;
      case 'received':
        return list.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photoStatus'] ?? ''}';
          final cs = '${s['cardStage'] ?? ''}';
          return d == 'Verified' && p == 'Available' && (cs == 'received' || cs == 'reprinted');
        }).length;
      default:
        return list.length;
    }
  }

  /// Missing Fields Summary — prototype `T_missing` (`teacher_app_hermes.html:
  /// 3128-3140`). Fields come from the principal's Form Settings (Students tab,
  /// Show=ON only) so the summary + % always follow what the school saved.
  Future<void> _showMissingFields() async {
    var formFields = <Map<String, dynamic>>[];
    try {
      final flat = await widget.api.schoolFormFields('students');
      final raw = flat['fields'];
      if (raw is List) {
        final seen = <String>{};
        for (final e in raw) {
          final m = Map<String, dynamic>.from(e);
          if ((m['show'] ?? true) != true) continue;
          final key = '${m['key'] ?? ''}'.trim();
          if (key.isEmpty || key == 'photo' || seen.contains(key)) continue;
          seen.add(key);
          formFields.add({'label': '${m['label'] ?? key}', 'key': key});
        }
      }
    } catch (_) {}
    if (formFields.isEmpty) {
      formFields = const [
        {'label': 'Full name', 'key': 'name'},
        {'label': 'Class & section', 'key': 'cls'},
        {'label': 'Roll number', 'key': 'rollNo'},
        {'label': 'Parent phone', 'key': 'parentMobile'},
        {'label': 'Gender', 'key': 'gender'},
        {'label': 'Date of birth', 'key': 'dob'},
        {'label': 'Blood group', 'key': 'bloodGroup'},
        {'label': 'Guardian', 'key': 'guardian'},
      ];
    }
    final rows = <Map<String, dynamic>>[];
    for (final f in formFields) {
      final key = '${f['key']}';
      final missing = _roster.where((s) => _isMissingKey(s, key)).length;
      rows.add({
        'label': f['label'],
        'key': key,
        'n': missing,
        'total': _roster.length,
      });
    }
    rows.sort((a, b) => (b['n'] as int).compareTo(a['n'] as int));
    final done = rows.where((r) => (r['n'] as int) == 0).length;
    final pct = rows.isEmpty ? 0 : (done * 100 / rows.length).round();
    final missingStudents = _roster.where((s) {
      return rows.any((r) => _isMissingKey(s, '${r['key']}'));
    }).toList();
    final cs = Theme.of(context).colorScheme;
    Widget content = SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Missing Fields Summary',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Text('${_roster.length} students · Class ${_class?['name'] ?? ''}',
              style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
            decoration: BoxDecoration(color: Theme.of(context).colorScheme.tertiaryContainer,borderRadius: BorderRadius.vertical(top: Radius.circular(12)),),
            child: const Row(
              children: [
                Expanded(
                    child: Text('Field Name',
                        style: TextStyle(
                            color: Colors.white,
                            fontSize: 13,
                            fontWeight: FontWeight.w600))),
                Text('Missing Count',
                    style: TextStyle(
                        color: Colors.white,
                        fontSize: 13,
                        fontWeight: FontWeight.w600)),
              ],
            ),
          ),
          ...rows.map((r) => _mfRow(context, r)),
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(top: 12),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: Theme.of(context).colorScheme.tertiaryContainer.withOpacity(0.08), borderRadius: BorderRadius.circular(14)),
            child: Row(
              children: [
                _mfRing(pct),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Overall Data Completeness',
                          style: TextStyle(
                              fontSize: 13, fontWeight: FontWeight.w600)),
                      Text('$done of ${rows.length} fields complete',
                          style: TextStyle(
                              fontSize: 12, color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                if (missingStudents.isNotEmpty)
                  HmPressable(
                    onTap: () {
                      widget.onEditProfileTap
                          ?.call('${missingStudents.first['id']}');
                      Navigator.of(context).pop();
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 11),
                      decoration: BoxDecoration(
                          color: const Color(0xFF6D4AEF),
                          borderRadius: BorderRadius.circular(10)),
                      child: const Text('Improve Now ›',
                          style: TextStyle(
                              color: Colors.white,
                              fontSize: 13,
                              fontWeight: FontWeight.w600)),
                    ),
                  ),
              ],
            ),
          ),
          if (missingStudents.isNotEmpty) ...[
            const SizedBox(height: 12),
            Text('Students with missing fields:',
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: cs.primary)),
            const SizedBox(height: 6),
            ...missingStudents.map((s) => Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: ListTile(
                    leading: _studentAvatar(s),
                    title: Text('${s['name'] ?? s['fullName'] ?? '—'}',
                        style: const TextStyle(fontWeight: FontWeight.w500)),
                    subtitle: Text('Missing: ${_missingLabelsFor(s, rows)}',
                        style: const TextStyle(
                            fontSize: 11, color: Colors.black54)),
                    onTap: () {
                      widget.onEditProfileTap?.call('${s['id']}');
                      Navigator.of(context).pop();
                    },
                  ),
                )),
          ] else ...[
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 8),
              child: Center(child: Text('No students have missing fields.')),
            ),
          ],
        ],
      ),
    );
    if (_roster.isEmpty) {
      content = const Center(child: Text('No students in this class yet.'));
    }
    hmDialog(
      context,
      AlertDialog(
        title: const Text('Missing Fields Summary'),
        content: content,
        actions: [
          TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Close')),
        ],
      ),
    );
  }

  /// Form Settings key-based missing check (standard + custom fields).
  bool _isMissingKey(dynamic s, String key) {
    final v = '${s[key] ?? ''}'.trim();
    return v.isEmpty || v == '—' || v == 'null';
  }

  /// Per-student missing labels from the Form Settings rows.
  String _missingLabelsFor(
      dynamic s, List<Map<String, dynamic>> rows) {
    final missing = rows
        .where((r) => _isMissingKey(s, '${r['key']}'))
        .map((r) => '${r['label']}')
        .toList();
    return missing.isNotEmpty ? missing.join(', ') : '—';
  }

  /// Prototype `.mf-row` — field row with green Complete / red Missing bar.
  Widget _mfRow(BuildContext context, Map<String, dynamic> r) {
    final cs = Theme.of(context).colorScheme;
    final n = r['n'] as int;
    final total = r['total'] as int;
    final ok = n == 0;
    final pct = total > 0
        ? (n * 100 / total).clamp(0, 100).toDouble() / 100.0
        : 0.0;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: const Color(0x1F6D4AEF),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(_mfIcon('${r['key']}'),
                color: const Color(0xFF6D4AEF), size: 18),
          ),
          const SizedBox(width: 12),
          Expanded(
              child: Text('${r['label']}',
                  style: TextStyle(fontSize: 13, color: cs.onSurface))),
          const SizedBox(width: 12),
          if (ok)
            const Row(children: [
              Icon(Icons.check_circle, color: Color(0xFF3FA82F), size: 18),
              SizedBox(width: 6),
              Text('Complete',
                  style:
                      TextStyle(fontSize: 13, color: Color(0xFF3FA82F))),
            ])
          else
            SizedBox(
              width: 112,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text('$n / $total Missing',
                      style: const TextStyle(
                          fontSize: 13,
                          color: Color(0xFFE5383B),
                          fontWeight: FontWeight.w700)),
                  const SizedBox(height: 4),
                  Container(
                    height: 6,
                    decoration: BoxDecoration(
                      color: const Color(0x2EE5383B),
                      borderRadius: BorderRadius.circular(9),
                    ),
                    child: FractionallySizedBox(
                      widthFactor: pct,
                      child: Container(
                        decoration: BoxDecoration(
                          color: const Color(0xFFE5383B),
                          borderRadius: BorderRadius.circular(9),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  /// Prototype `.mf-ring` — conic-gradient completeness gauge.
  Widget _mfRing(int pct) {
    return Container(
      width: 52,
      height: 52,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: SweepGradient(
          startAngle: 0,
          endAngle: 6.28318,
          colors: const [Color(0xFF6D4AEF), Color(0x336D4AEF)],
          stops: [pct / 100, pct / 100],
        ),
      ),
      child: Center(
        child: Container(
          width: 42,
          height: 42,
          decoration:
              const BoxDecoration(shape: BoxShape.circle, color: Colors.white),
          alignment: Alignment.center,
          child: Text('$pct%',
              style:
                  const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
        ),
      ),
    );
  }

  IconData _mfIcon(String key) => switch (key) {
        'name' => Icons.person_outline,
        'cls' => Icons.school_outlined,
        'rollNo' => Icons.numbers,
        'parentMobile' => Icons.phone_outlined,
        'gender' => Icons.wc,
        'dob' => Icons.cake_outlined,
        'bloodGroup' => Icons.bloodtype_outlined,
        'guardian' => Icons.supervisor_account_outlined,
        _ => Icons.badge_outlined,
      };

  /// Student avatar in the Missing Fields list — circle with the profile photo
  /// when available, otherwise the initial letter (prototype `.mf-stu`).
  Widget _studentAvatar(dynamic s) {
    final name = '${s['name'] ?? s['fullName'] ?? ''}';
    final photoUrl = '${s['photoUrl'] ?? ''}'.trim();
    final initial = name.isNotEmpty ? name[0].toUpperCase() : '?';
    String? url;
    if (photoUrl.isNotEmpty) {
      if (photoUrl.startsWith('http')) {
        url = photoUrl;
      } else {
        final base = widget.api.baseUrl.replaceAll(RegExp(r'/api/v1$'), '');
        url = '$base/${photoUrl.replaceFirst(RegExp(r'^/'), '')}';
      }
    }
    return CircleAvatar(
      radius: 22,
      backgroundColor: const Color(0xFF6D4AEF).withOpacity(0.15),
      foregroundImage: url != null ? NetworkImage(url) : null,
      child: Text(initial,
          style: TextStyle(
              fontSize: M3Type.rosterName, // 15px matches prototype
              fontWeight: FontWeight.w500, // matches prototype
              color: Color(0xFF6D4AEF))),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final total = _roster.length;
    final delivered = _count('delivered');
    final pending = total - delivered;
    final className = '${_class?['name'] ?? _classIdLabel(widget.classId)}';
    final bodyChildren = <Widget>[
      SectionHead('Class $className'),
      const SizedBox(height: 10),
      // Hero card — prototype `.cd-hero2` (`teacher_app_hermes.html:3076`):
      // att-dial progress ring + "{delivered} of {total} ID cards delivered".
      HmEntrance(
        index: 0,
        child: Container(
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: cs.outlineVariant),
            ),
            child: Row(
              children: [
                SizedBox(
                  width: 56,
                  height: 56,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      SizedBox(
                        width: 56,
                        height: 56,
                        child: CircularProgressIndicator(
                          value: total > 0 ? delivered / total : 0,
                          strokeWidth: 6,
                          strokeCap: StrokeCap.round,
                          backgroundColor: cs.surfaceContainerHighest,
                          valueColor: AlwaysStoppedAnimation(cs.primary),
                        ),
                      ),
                      Text(
                          '${total > 0 ? (delivered * 100 / total).round() : 0}%',
                          style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                    ],
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(className,
                          style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                      Text('$delivered of $total ID cards delivered',
                          style: TextStyle(
                              fontSize: 12, color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      const SizedBox(height: 12),
      // Stats — prototype `.cd-stats`
      Row(
        children: [
          Expanded(child: _statChip(cs, 'Total Students', total, Icons.people, 0)),
          const SizedBox(width: 8),
          Expanded(child: _statChip(cs, 'Delivered', delivered, Icons.check_circle, 1)),
          const SizedBox(width: 8),
          Expanded(child: _statChip(cs, 'Pending', pending, Icons.pending, 2)),
        ],
      ),
      const SizedBox(height: 12),
      if (widget.onAddStudent != null)
        PrButton('Add Student',
            icon: Icons.person_add_alt_1_outlined,
            expanded: true,
            onTap: widget.onAddStudent!),
      const SizedBox(height: 16),
      SectionHead('Filter by Status'),
      const SizedBox(height: 8),
      ..._filters.asMap().entries.map((e) {
        final i = e.key;
        final f = e.value;
        final active = _filterKey == f['key']!;
        final cnt = _count(f['key']!);
        final wiggle = Duration(milliseconds: 80 * i);
        return Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: HmPressable(
            onTap: () => setState(() => _filterKey = f['key']!),
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
              decoration: BoxDecoration(
                color: active ? cs.primaryContainer : cs.surfaceContainerLow,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: active ? cs.primary : cs.outlineVariant,
                  width: active ? 1.5 : 1,
                ),
              ),
              child: Row(
                children: [
                  IconWiggleOnce(
                    delay: wiggle,
                    child: Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: _filterColor(f['key']!),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: IconMotion(
                        kind: IconMotionKind.float,
                        child: Icon(_iconOf(f['icon']!),
                            size: 20, color: Colors.white),
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(f['label']!,
                            style: TextStyle(
                                fontSize: 15, fontWeight: FontWeight.w600,
                                color: active ? cs.primary : cs.onSurface)),
                        Text(f['sub']!,
                            style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  Text('$cnt', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                  IconWiggleOnce(
                    delay: wiggle + const Duration(milliseconds: 80),
                    child: const Icon(Icons.chevron_right, size: 18, color: Colors.black45),
                  ),
                ],
              ),
            ),
          ),
        );
      }),
      const SizedBox(height: 14),
      HmPressable(
        onTap: _showMissingFields,
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: cs.outlineVariant),
          ),
          child: Row(
            children: [
              IconWiggleOnce(
                delay: Duration.zero,
                child: const Icon(Icons.fact_check_outlined, size: 20, color: Colors.black54),
              ),
              const SizedBox(width: 10),
              const Expanded(child: Text('Missing Fields Summary',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
              const Icon(Icons.chevron_right, size: 18, color: Colors.black45),
            ],
          ),
        ),
      ),
      const SizedBox(height: 16),
    ];

    return Scaffold(
      body: SafeArea(
        child: HmEntrance(
          index: 0,
          duration: const Duration(milliseconds: 600),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
            children: [
              if (_error.isNotEmpty)
                SectionCard(
                  children: [Text(_error, style: TextStyle(color: cs.error))],
                  flat: true),
              if (_error.isNotEmpty) const SizedBox(height: 12),
              if (_loading)
                const Center(child: CircularProgressIndicator())
              else ...bodyChildren,
            ],
          ),
        ),
      ),
    );
  }

  List<dynamic> get _filtered {
    if (_filterKey == 'all') return _roster;
    switch (_filterKey) {
      case 'nophoto':
        return _roster.where((s) => '${s['photoStatus'] ?? ''}' != 'Available').toList();
      case 'incomplete':
        return _roster.where((s) => '${s['dataStatus'] ?? ''}' == 'Incomplete').toList();
      case 'ready':
        return _roster.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photoStatus'] ?? ''}';
          return d == 'Verified' && p == 'Available';
        }).toList();
      case 'printing':
        return _roster.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photoStatus'] ?? ''}';
          return d == 'Verified' && p != 'Available';
        }).toList();
      case 'delivered':
        return _roster.where((s) {
          final d = '${s['dataStatus'] ?? ''}';
          final p = '${s['photoStatus'] ?? ''}';
          return d == 'Verified' && p == 'Available';
        }).toList();
      default:
        return _roster;
    }
  }

  Widget _statChip(ColorScheme cs, String label, int value, IconData ic, int i) {
    // Prototype `.cd-stat` (`teacher_app_hermes.html:3074,6302-6303`): a
    // bordered stat with a coloured 4px bottom edge + 28px value.
    const cols = [Color(0xFF2563EB), Color(0xFF16A34A), Color(0xFFD97706)];
    final col = cols[i % 3];
    return HmEntrance(
      index: i + 3,
      child: Container(
        padding: const EdgeInsets.only(bottom: 6),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border(bottom: BorderSide(color: col, width: 4)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(ic, color: col, size: 22),
            const SizedBox(height: 6),
            HmCountUp(value,
                style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w700)),
            Text(label, style: const TextStyle(fontSize: 12, color: Colors.black54)),
          ],
        ),
      ),
    );
  }

  /// Prototype `T_CD_FILTERS` `--c` colours (`teacher_app_hermes.html:3051-3058`).
  Color _filterColor(String key) {
    const cols = {
      'all': Color(0xFF7C3ED1),
      'nophoto': Color(0xFFD97706),
      'incomplete': Color(0xFFDC2626),
      'ready': Color(0xFF16A34A),
      'printing': Color(0xFF2563EB),
      'delivered': Color(0xFF059669),
    };
    return cols[key] ?? const Color(0xFF7C3ED1);
  }

  String _classIdLabel(String id) => id.isEmpty ? '—' : id.substring(0, 7);

  IconData _iconOf(String name) => switch (name) {
        'groups' => Icons.people_outlined,
        'camera' => Icons.camera_alt_outlined,
        'info' => Icons.info_outline,
        'check' => Icons.check_circle_outline,
        'print' => Icons.print_outlined,
        'school' => Icons.school_outlined,
        _ => Icons.help_outline,
      };
}

/// ───────────────────────────────────────────────────────────────────────────
/// T26 · Edit student profile — prototype `T_screenEditProfile()`.
/// 8 fields from the school's student form settings, prefilled from the live
/// student record; every input is disabled (locked) once the card stage >= 4;
/// Save posts to PATCH /school/students/:id (api.updateStudent).
/// Reachable from the student detail / verify flow.
// ─────────────────────────────────────────────────────────────────────────────
class TeacherEditProfileScreen extends StatefulWidget {
  const TeacherEditProfileScreen({super.key, required this.api, required this.studentId});
  final Api api;
  final String studentId;

  @override
  State<TeacherEditProfileScreen> createState() => _TeacherEditProfileScreenState();
}

/// One editable field. `key` is the form-settings key; `bodyKey`/`isProfile`
/// decide where the value lands on PATCH /school/students/:id.
class _EpField {
  _EpField({required this.label, required this.key, required this.value,
    this.options, this.bodyKey, this.isProfile = false, this.locked = false});
  final String label;
  final String key;
  String value;
  final List<String>? options;
  /// Body key for top-level PATCH fields (fullName, rollNo). Null → profile jsonb.
  final String? bodyKey;
  final bool isProfile;
  final bool locked;
  bool get missing => value.trim().isEmpty || value == '—';
}

class _TeacherEditProfileScreenState extends State<TeacherEditProfileScreen> {
  dynamic _student;
  bool _locked = false;
  bool _loading = true;
  String _error = '';
  final List<_EpField> _fields = [];
  final Map<String, TextEditingController> _ctrls = {};
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in _ctrls.values) c.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = ''; });
    dynamic student;
    bool locked = false;
    try {
      student = await widget.api.schoolStudent(widget.studentId);
      // Card stage >= 4 locks the form (prototype: T_cardOf(s).stage >= 4).
      final events = await widget.api.teacherCardEvents(widget.studentId).catchError((_) => <dynamic>[]);
      if (events is List && events.isNotEmpty) {
        final last = events.last;
        final stage = int.tryParse('${last['stage'] ?? last['status'] ?? 0}') ?? 0;
        locked = stage >= 4;
      } else {
        locked = '${student['dataStatus'] ?? ''}' == 'Verified';
      }
    } catch (e) {
      if (!mounted) return;
      setState(() { _error = 'Could not load the student record: $e'; _loading = false; });
      return;
    }
    if (!mounted) return;
    _student = student;
    _locked = locked;
    final profile = (student is Map) ? (student['profile'] ?? const <String, dynamic>{}) as Map : <String, dynamic>{};
    _loadFormSettings(student, profile);
    setState(() { _loading = false; });
  }

  Future<void> _loadFormSettings(dynamic s, Map profile) async {
    _fields.clear();
    _ctrls.clear();
    bool fromServer = false;
    try {
      final flat = await widget.api.schoolFormFields('students');
      final raw = flat['fields'];
      if (raw is List && raw.isNotEmpty) {
        final added = <String>{};
        for (final e in raw) {
          final m = Map<String, dynamic>.from(e);
          if ((m['show'] ?? true) != true) continue;
          final key = '${m['key'] ?? ''}'.trim();
          if (key.isEmpty || key == 'photo' || added.contains(key)) continue;
          added.add(key);
          final opts = (m['options'] is List)
              ? (m['options'] as List).map((o) => '$o').toList()
              : const <String>[];
          _fields.add(_EpField(
            label: '${m['label'] ?? key}',
            key: key,
            value: _valueFor(s, profile, key),
            options: opts.isEmpty ? null : opts,
            locked: (m['locked'] ?? false) == true || _locked,
          ));
        }
        fromServer = _fields.isNotEmpty;
      }
    } catch (_) {
      // No form settings row yet → fall back to defaults below.
    }
    if (!fromServer) {
      _buildFromDefaults(s, profile);
    }
    for (final f in _fields) {
      _ctrls.putIfAbsent(f.key, () => TextEditingController(text: f.value));
    }
    if (!mounted) return;
    setState(() {});
  }

  void _buildFromDefaults(dynamic s, Map<dynamic, dynamic> profile) {
    final add = (String label, String key, {String? bodyKey, bool profileField = false, List<String>? options, bool forceLocked = false}) {
      _fields.add(_EpField(
        label: label, key: key,
        value: _valueFor(s, profile, key),
        bodyKey: bodyKey, isProfile: profileField, options: options,
        locked: _locked || forceLocked,
      ));
    };
    add('Full name', 'name', bodyKey: 'fullName');
    add('Roll number', 'rollNo', bodyKey: 'rollNo');
    add('Parent phone', 'parentMobile', profileField: true);
    add('Gender', 'gender', profileField: true, options: const ['Male', 'Female', 'Other']);
    add('Date of birth', 'dob', profileField: true);
    add('Blood group', 'bloodGroup', profileField: true, options: const ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']);
    add('Guardian', 'guardian', profileField: true);
    // Admission number is structural — always locked (prototype: key==='adm').
    add('Admission Number', 'admno', forceLocked: true);
  }

  String _valueFor(dynamic s, Map<dynamic, dynamic> profile, String key) {
    switch (key) {
      case 'name': return '${s['fullName'] ?? s['name'] ?? ''}';
      case 'cls': return '${s['className'] ?? s['cls'] ?? ''}';
      case 'rollNo': return '${s['rollNo'] ?? s['roll'] ?? ''}';
      case 'parentMobile': return '${s['parentMobile'] ?? ''}';
      case 'gender': return '${profile['gender'] ?? s['gender'] ?? ''}';
      case 'dob': return '${profile['dob'] ?? s['dob'] ?? ''}';
      case 'bloodGroup': return '${profile['bloodGroup'] ?? s['bloodGroup'] ?? ''}';
      case 'guardian': return '${profile['guardian'] ?? profile['fatherName'] ?? s['guardian'] ?? ''}';
      case 'admno': return '${s['admissionNo'] ?? s['adm'] ?? ''}';
      default:
        final cf = s['custom_fields'];
        if (cf is Map) return '${cf[key] ?? ''}';
        return '';
    }
  }

  Future<void> _save() async {
    if (_saving || _locked) return;
    final nameC = _ctrls['name'];
    if (nameC == null || nameC.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Full name is required.')));
      return;
    }
    setState(() { _saving = true; });
    final profile = <String, dynamic>{};
    final top = <String, dynamic>{};
    for (final f in _fields) {
      final c = _ctrls[f.key];
      final v = c?.text.trim() ?? f.value;
      if (v == f.value) continue; // unchanged
      if (f.bodyKey != null) {
        top[f.bodyKey!] = v.isEmpty ? null : v;
      } else if (f.isProfile) {
        profile[f.key] = v.isEmpty ? null : v;
      }
    }
    top['fullName'] = nameC.text.trim();
    final body = <String, dynamic>{};
    if ((top['fullName'] as String?)?.isNotEmpty == true) body['fullName'] = top['fullName'];
    if (top['rollNo'] != null) body['rollNo'] = top['rollNo'];
    if (profile.isNotEmpty) body['profile'] = profile;
    try {
      await widget.api.updateStudent(widget.studentId, body);
      if (!mounted) return;
      hmSuccessStamp(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Saved · ${nameC.text.trim()}')));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Update failed: $e')));
    } finally {
      if (mounted) setState(() { _saving = false; });
    }
  }

  Widget _input(_EpField f) {
    final cs = Theme.of(context).colorScheme;
    if (f.options != null) {
      return DropdownButtonFormField<String>(
        value: f.value.isEmpty ? null : f.value,
        items: f.options!.map((o) => DropdownMenuItem(value: o, child: Text(o))).toList(),
        onChanged: _locked ? null : (v) {
          final c = _ctrls[f.key];
          if (c != null) c.text = v ?? '';
        },
        decoration: InputDecoration(
          hintText: f.label,
          filled: true,
          fillColor: _locked ? cs.surfaceContainerLowest : null,
          border: const OutlineInputBorder(),
          contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        ),
      );
    }
    return TextFormField(
      controller: _ctrls[f.key],
      enabled: !_locked && !f.locked,
      keyboardType: f.key.contains('phone') || f.key == 'mobile' || f.key == 'father_wa' || f.key == 'mother_mobile'
          ? TextInputType.phone : TextInputType.text,
      decoration: InputDecoration(
        hintText: f.label + (f.missing ? '  ·  Missing' : ''),
        hintStyle: TextStyle(fontSize: 13, color: f.missing ? cs.error : cs.onSurfaceVariant),
        filled: true,
        fillColor: (_locked || f.locked) ? cs.surfaceContainerLowest : null,
        border: const OutlineInputBorder(),
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
          body: Center(child: CircularProgressIndicator()));
    }
    if (_error.isNotEmpty) {
      return Scaffold(
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Text(_error,
                style: TextStyle(color: Theme.of(context).colorScheme.error)),
          ),
        ),
      );
    }
    // OWNER RULE (PR5 R3): edit reuses the SAME principal Add/Edit builder,
    // server-first Form Settings driven, PATCH on save (C24 — admno locked).
    return NewStudentScreen(
      api: widget.api,
      isEdit: true,
      initial: _student,
      onDone: () => Navigator.of(context).pop(),
    );
  }
}



