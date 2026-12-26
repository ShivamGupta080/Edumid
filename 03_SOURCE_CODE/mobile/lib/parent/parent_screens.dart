import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:typed_data';
import 'package:share_plus/share_plus.dart';

import '../api.dart';
import '../app_theme_store.dart';
import '../core/theme/hermes_theme.dart' show HermesExt;
import '../core/perf/motion_profile.dart';
import '../core/perf/perf_governor.dart';
import '../core/widgets/count_up.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';
import '../core/widgets/hermes_cards.dart';
import '../features/settings/perf_setting_tile.dart';
import '../m3/m3_components.dart' show PillTone;
import '../principal/principal_widgets.dart';
import '../student/pdf_download.dart' as dl;
import 'parent_bus_live.dart';
import 'parent_data.dart';
import 'parent_hermes.dart';
import 'parent_clip_player.dart';
import 'parent_incoming_call.dart';
import 'parent_live.dart';
import 'parent_push_stub.dart'
    if (dart.library.io) '../push/push_status_io.dart'
    if (dart.library.js_interop) 'parent_push_web.dart';
import '../push/push_alerts.dart';
import '../core/motion/edumid_motion_theme.dart';
import '../core/motion/edumid_screen_enter.dart';
import '../core/motion/edumid_pressable.dart';
import '../core/motion/edumid_glass_card.dart';
import '../core/motion/edumid_hud.dart';
import '../core/motion/edumid_gradient_border.dart';
import '../core/motion/edumid_skeleton.dart';
import '../core/motion/edumid_live_dot.dart';
import '../core/motion/edumid_notification_icon.dart';
import '../core/motion/edumid_aurora.dart';

/// Faithful port of the Parent prototype's data screens
/// (`screenHome`, `screenIdcard`, `screenVerify`, `screenBus`,
/// `screenCorrection`, `screenAttendance`, `screenNotices`, `screenWards`,
/// `screenWardDash`, `screenSocial`, `screenMore`).
///
/// The prototype is a DESIGN mock (its own comments say "design-only, no real
/// student data"). This port renders that structure faithfully ([parent_data.dart])
/// but loads the REAL parent endpoints via [ParLiveController] (parent_live.dart):
/// profile, wards, ward profile, attendance, id-card-status, proofs, notices,
/// corrections, transport, notifications. A field an endpoint does not return
/// renders the honest `—` marker — never a fabricated value (R-1/R-2). Only a
/// WRITE whose endpoint/guard is not confirmed for the `parent` role calls
/// [ParentActions.onBlocked] → `showBlockedDialog`, naming the missing endpoint
/// or rule.

/// Callbacks handed to every screen.
class ParentActions {
  const ParentActions({required this.onNav, required this.onBlocked});
  final void Function(String screenId) onNav;
  final void Function(String title, String reason) onBlocked;
}

/* ------------------------------------------------------------------ */
/* Shared building blocks (prototype `.id-hero`, `.status-flow`, etc.) */
/* ------------------------------------------------------------------ */

/// The prototype's `photoSvg()` placeholder — a rounded square with a person
/// glyph. No real student photo is loaded (C28: no PII in a demo).
Widget parPhotoBox(BuildContext context, {double w = 64, double h = 72}) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    width: w,
    height: h,
    decoration: BoxDecoration(
      color: cs.surfaceContainerHigh,
      borderRadius: BorderRadius.circular(12),
    ),
    child: Icon(Icons.person_outline, size: w * 0.5, color: cs.outline),
  );
}

/// The prototype's `avatarSvg(parent.name)` — a circular initial avatar,
/// 72px on the hero (`.id-hero .avatar{width:72px;height:72px}` :409-412).
/// Light theme: white fill + `#5B21D6` initials (:1776). Dark theme: the
/// bundle gradient + `#04101c` initials (:1422). Off-hero (no HermesExt) it
/// keeps the plain container/on-container pair.
Widget parAvatar(BuildContext context, String name, {double r = 36}) {
  final cs = Theme.of(context).colorScheme;
  final ext = Theme.of(context).extension<HermesExt>();
  final initials =
      name.split(' ').map((e) => e.isEmpty ? '' : e[0]).take(2).join();
  if (ext == null) {
    return CircleAvatar(
      radius: r,
      backgroundColor: cs.primaryContainer,
      child: Text(initials,
          style:
              TextStyle(color: cs.onPrimaryContainer, fontWeight: FontWeight.w700)),
    );
  }
  final light = cs.brightness == Brightness.light;
  return Container(
    width: r * 2,
    height: r * 2,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: light ? Colors.white : null,
      gradient: light ? null : ext.linear,
      boxShadow: [
        BoxShadow(
            color: light ? const Color(0x405B21D6) : const Color(0x804DE3FF),
            blurRadius: 28),
      ],
    ),
    child: Text(initials,
        style: TextStyle(
            color: light ? const Color(0xFF5B21D6) : const Color(0xFF04101C),
            fontWeight: FontWeight.w700,
            fontSize: r * .62)),
  );
}

/// `.hero-meta .hm-chip` (`parent_app_hermes.html:724-725`): a
/// `surfaceContainerHigh` pill with an `onSurfaceVariant` label; the phone value
/// is bold `onSurface`. This replaces the low-contrast `0x33FFFFFF` glass chip
/// the audit flagged (REPORT #4).
Widget parHeroChip(BuildContext context, IconData icon, String text,
    {bool bold = false}) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(999)),
    child: Row(mainAxisSize: MainAxisSize.min, children: [
      Icon(icon, size: 14, color: cs.onSurfaceVariant),
      const SizedBox(width: 5),
      Text(text,
          style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: bold ? cs.onSurface : cs.onSurfaceVariant)),
    ]),
  );
}

/// `.hero-tag` (`:416-420` + `:670`): `onPrimaryContainer` pill; in the light
/// theme its label is white (`:1774`). The build's dark-purple pill was the
/// audit's REPORT #17 diff.
Widget parHeroTag(BuildContext context, String text) {
  final cs = Theme.of(context).colorScheme;
  final fg =
      cs.brightness == Brightness.light ? Colors.white : cs.primaryContainer;
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
    decoration: BoxDecoration(
        color: cs.onPrimaryContainer,
        borderRadius: BorderRadius.circular(999)),
    child: Row(mainAxisSize: MainAxisSize.min, children: [
      Icon(Icons.verified_outlined, size: 14, color: fg),
      const SizedBox(width: 4),
      Text(text,
          style: TextStyle(
              fontSize: 12, fontWeight: FontWeight.w500, color: fg)),
    ]),
  );
}

/// The prototype's `wardChips()` (`parent_app_hermes.html:3776-3782`): a
/// horizontally scrolling row of pills — avatar with initials, first name,
/// status dot — active pill = `secondaryContainer` with a transparent border
/// (`.ward-chip.active` :791).
Widget parWardChips(BuildContext context, List<ParWard> wards, int selected,
    void Function(int) onSelect) {
  return SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: const EdgeInsets.only(bottom: 4),
    child: Row(
      children: [
        for (var i = 0; i < wards.length; i++) ...[
          if (i > 0) const SizedBox(width: 8),
          _parWardChip(context, wards[i], i == selected, () => onSelect(i)),
        ],
      ],
    ),
  );
}

Widget _parWardChip(
    BuildContext context, ParWard w, bool active, VoidCallback onTap) {
  final cs = Theme.of(context).colorScheme;
  final initials = w.name
      .split(' ')
      .map((e) => e.isEmpty ? '' : e[0])
      .take(2)
      .join()
      .toUpperCase();
  // `.wdot` colour rule — prototype :3777.
  final dot = w.proof.idStatus == 'Proof Ready'
      ? cs.tertiary
      : w.proof.photoStatus == 'Pending'
          ? cs.error
          : cs.primary;
  final fg = active ? cs.onSecondaryContainer : cs.onSurfaceVariant;
  return Material(
    color: active ? cs.secondaryContainer : Colors.transparent,
    shape: StadiumBorder(
        side: BorderSide(
            color: active ? Colors.transparent : cs.outlineVariant)),
    child: InkWell(
      customBorder: const StadiumBorder(),
      onTap: onTap,
      child: Container(
        // `.ward-chip` min-height 44px (:937) and 5/12 padding (:789).
        constraints: const BoxConstraints(minHeight: 44),
        padding: const EdgeInsets.fromLTRB(5, 5, 12, 5),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Container(
            width: 28,
            height: 28,
            alignment: Alignment.center,
            decoration: BoxDecoration(
                shape: BoxShape.circle, color: cs.primaryContainer),
            child: Text(initials,
                style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: cs.onPrimaryContainer)),
          ),
          const SizedBox(width: 8),
          Text(w.firstName,
              style: TextStyle(
                  fontSize: 13, fontWeight: FontWeight.w600, color: fg)),
          const SizedBox(width: 8),
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: dot,
              border: active
                  ? Border.all(color: cs.onSecondaryContainer, width: 1.5)
                  : null,
            ),
          ),
        ]),
      ),
    ),
  );
}

/// `.pill` with the prototype's semantic colours (light `:1829-1831`,
/// dark `:685-687`). [PillTone.neutral] means "no data" — never a fake ok/warn.
class ParStatusPill extends StatelessWidget {
  const ParStatusPill(this.text, {super.key, this.tone = PillTone.neutral});

  final String text;
  final PillTone tone;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final dark = cs.brightness == Brightness.dark;
    final (bg, fg) = switch (tone) {
      PillTone.ok => dark
          ? (const Color(0x2E22C55E), const Color(0xFF86EFAC))
          : (const Color(0xFFBDF3D8), const Color(0xFF04512D)),
      PillTone.warn => dark
          ? (const Color(0x2EF59E0B), const Color(0xFFFCD34D))
          : (const Color(0xFFFFE0A3), const Color(0xFF6B3400)),
      PillTone.err => dark
          ? (const Color(0x2EEF4444), const Color(0xFFFCA5A5))
          : (const Color(0xFFFFC7DD), const Color(0xFF8E0C3D)),
      PillTone.neutral => (cs.surfaceContainerHigh, cs.onSurfaceVariant),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
      decoration: BoxDecoration(
          color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
          width: 7,
          height: 7,
          decoration: BoxDecoration(shape: BoxShape.circle, color: fg),
        ),
        const SizedBox(width: 6),
        Text(text,
            style: TextStyle(
                fontSize: 12.5, fontWeight: FontWeight.w700, color: fg)),
      ]),
    );
  }
}

/// Prototype `pillCls()` (:3784) + the status values the endpoints return.
PillTone parStatusTone(String value) {
  if (value.isEmpty || value == kParEmpty) return PillTone.neutral;
  const ok = [
    'Captured',
    'Complete',
    'Approved',
    'Delivered',
    'Proof Ready',
    'Verified',
    'Paid',
    'Present',
  ];
  const warn = [
    'Ready for Review',
    'Pending',
    'Photo Pending',
    'In Review',
    'In Production',
    'Processing',
    'Not Started',
  ];
  if (ok.contains(value)) return PillTone.ok;
  if (warn.contains(value)) return PillTone.warn;
  // `.pill.bad` — PillTone.err carries the same red/pink container.
  return PillTone.err;
}

/// The prototype's `statusSummary()` — 4 tappable ID-card status rows
/// (`parent_app_hermes.html:3201-3216`). Pill colour comes from the value
/// (`pillCls` :3784); a field the API does not return shows `—` in a neutral
/// pill, never a fake ok/warn.
Widget parStatusSummary(BuildContext context, ParWard w, ParentActions act) {
  Widget row(String label, String val, String nav) => ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 12),
        title: Text(label, style: Theme.of(context).textTheme.bodyMedium),
        trailing: Row(mainAxisSize: MainAxisSize.min, children: [
          ParStatusPill(val, tone: parStatusTone(val)),
          IconMotion(
              kind: IconMotionKind.pop,
              child: const Icon(Icons.chevron_right, size: 20)),
        ]),
        onTap: () => act.onNav(nav),
      );
  return Padding(
    padding: const EdgeInsets.only(top: 14),
    // Glass surface (§8.9): blur + glassBorder on Full, solid surfaceContainer
    // on Low/Ultra.
    child: ParGlassCard(
      padding: EdgeInsets.zero,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('ID-card project status',
                style: Theme.of(context).textTheme.titleSmall),
            Text(w.proof.lastUpdated,
                style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      ),
      row('Photo Status', w.proof.photoStatus, 'verify'),
      row('Student Data Status', w.proof.studentDataStatus, 'verify'),
      row('Proof Status', w.proof.status, 'verify'),
      row('ID Card Status', w.proof.idStatus, 'idcard'),
      ]),
    ),
    );
  }

/// The prototype's `statusFlow()` — the 6-step ID-card workflow strip
/// (`parent_app_hermes.html:2418-2427`): "ID Card Status" + the current
/// status pill, then dot steps (done = filled, current = ringed) joined by
/// 2px lines (`.status-flow` :727-734).
Widget parStatusFlow(BuildContext context, ParWard w) {
  final cs = Theme.of(context).colorScheme;
  final raw = parIdStatusFlow.indexWhere((x) => x.s == w.idStatus);
  final curIdx = raw; // -1 when the API status is not in the flow
  return Padding(
    padding: const EdgeInsets.only(top: 14),
    child: ParGlassCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('ID Card Status',
                  style: Theme.of(context).textTheme.titleSmall),
              ParStatusPill(w.idStatus,
                  tone: w.idStatus == kParEmpty
                      ? PillTone.neutral
                      : PillTone.ok),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var i = 0; i < parIdStatusFlow.length; i++) ...[
                if (i > 0)
                  Expanded(
                    child: Container(
                      height: 2,
                      margin: const EdgeInsets.only(top: 6),
                      color: cs.outlineVariant,
                    ),
                  ),
                Expanded(
                  child: Column(children: [
                    Container(
                      width: 14,
                      height: 14,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: i < curIdx
                            ? cs.primary
                            : i == curIdx
                                ? cs.primaryContainer
                                : cs.outlineVariant,
                        border: Border.all(
                            color: i <= curIdx ? cs.primary : cs.outlineVariant,
                            width: 2),
                      ),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      parIdStatusFlow[i].s,
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.labelSmall,
                    ),
                  ]),
                ),
              ],
            ]),
          ],
        ),
      ),
    );
}

/// The prototype's `nextSteps(w)` — "Next step" guidance card.
Widget parNextSteps(BuildContext context, ParWard w, ParentActions act) {
  final s = w.proof;
  final steps = <(String, bool, String)>[
    ('Student photo', s.photoStatus == 'Captured' || s.photoStatus == 'Approved', 'verify'),
    ('Student data', s.studentDataStatus == 'Complete', 'verify'),
    ('Proof review', s.status == 'Approved', 'verify'),
    ('ID card issued', s.idStatus == 'Delivered', 'idcard'),
  ];
  final first = steps.indexWhere((e) => !e.$2);
  final doneN = steps.where((e) => e.$2).length;
  final title = switch (first) {
    -1 => 'All steps complete',
    0 => 'Student photo pending',
    1 => 'Verify student data',
    2 => 'Proof ready — review it',
    _ => 'Card not issued yet',
  };
  final sub = switch (first) {
    -1 => 'The ID card has been printed and dispatched to the school.',
    0 => 'The school has not captured the photo yet. Complete it in Proof Verification.',
    1 => 'Some student details are incomplete. Verify them in Proof Verification.',
    2 => 'Proof v${s.version} is ready for review. Check the details and confirm.',
    _ => 'Track the card on the ID Card screen.',
  };
  final btn = switch (first) {
    -1 => 'View ID card',
    2 => 'Review proof',
    3 => 'View ID card',
    _ => 'Open Proof Verification',
  };
  return Padding(
    padding: const EdgeInsets.only(top: 14),
    child: ParGlassCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Next step', style: Theme.of(context).textTheme.titleSmall),
              Text('$doneN of ${steps.length} done',
                  style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
          const SizedBox(height: 6),
          Text(title, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(sub, style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 10),
          for (var i = 0; i < steps.length; i++)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 3),
              child: Row(children: [
                Icon(
                  steps[i].$2 ? Icons.check : Icons.radio_button_unchecked,
                  size: 18,
                  color: steps[i].$2
                      ? Theme.of(context).colorScheme.primary
                      : Theme.of(context).colorScheme.outline,
                ),
                const SizedBox(width: 8),
                Expanded(
                    child: Text(steps[i].$1,
                        style: Theme.of(context).textTheme.bodyMedium)),
                if (i == first) const PrPill('Next', tone: PillTone.ok),
              ]),
            ),
          const SizedBox(height: 12),
          PrButton(btn,
              icon: Icons.chevron_right,
              onTap: () => act.onNav(first < 0 ? 'idcard' : steps[first].$3)),
        ],
      ),
    ));
}

/* ------------------------------------------------------------------ */
/* Quick action tile — prototype `qc()` / `.quick-card t1..t3`         */
/* ------------------------------------------------------------------ */

/// Prototype `qc(screen, icon, title, sub, i)`: a 44px icon tile over the
/// title + sub. Dark keeps the tonal `t1/t2/t3` rotation (`:1103-1111`); the
/// light set overrides EVERY tile to the white
/// holographic card (`:1704-1706`, radius 24, padding 18 `:1856`) whose
/// `.qc-ic` is a glossy accent gradient with an accent glow (`:1722-1725`).
/// PressScale + one-shot icon wiggle stay, both
/// gated by MotionProfile.
class ParentQuickAction extends StatefulWidget {
  const ParentQuickAction({
    super.key,
    required this.actions,
    required this.nav,
    required this.icon,
    required this.label,
    required this.sub,
    required this.i,
  });

  final ParentActions actions;
  final String nav;
  final IconData icon;
  final String label;
  final String sub;
  final int i;

  @override
  State<ParentQuickAction> createState() => _ParentQuickActionState();
}

class _ParentQuickActionState extends State<ParentQuickAction> {
  int _token = 0;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final mp = MotionProfile.of(context);
    final light = cs.brightness == Brightness.light;
    // Dark set keeps the prototype's tonal rotation (`.quick-card.t1/.t2/.t3`,
    // `:1103-1111`: primary/secondary/tertiary container, transparent border,
    // 16px padding). The light set overrides EVERY tile to the white
    // holographic card (`:1704-1706`, radius 24, padding 18 `:1856`) whose
    // `.qc-ic` is a glossy accent gradient with an accent glow (`:1722-1725`).
    final (bg, fg, chipBg, chipFg) = switch ((widget.i % 3) + 1) {
      1 => (cs.primaryContainer, cs.onPrimaryContainer,
          cs.onPrimaryContainer, cs.primaryContainer),
      2 => (cs.secondaryContainer, cs.onSecondaryContainer,
          cs.onSecondaryContainer, cs.secondaryContainer),
      _ => (cs.tertiaryContainer, cs.onTertiaryContainer,
          cs.onTertiaryContainer, cs.tertiaryContainer),
    };
    final iconTile = light
        ? BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                Color.lerp(cs.primary, Colors.white, .45)!,
                cs.primary,
                Color.lerp(cs.primary, Colors.black, .25)!,
              ],
              stops: const [0, .45, 1],
            ),
            boxShadow: mp.off
                ? null
                : [
                    BoxShadow(
                        color: cs.primary.withOpacity(.55),
                        blurRadius: 22,
                        offset: const Offset(0, 10)),
                  ],
          )
        : BoxDecoration(
            color: chipBg,
            borderRadius: BorderRadius.circular(12),
          );

    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 44,
          height: 44,
          alignment: Alignment.center,
          decoration: iconTile,
          child: IconMotion(
            kind: IconMotionKind.wiggle,
            playToken: _token,
            child: Icon(widget.icon,
                size: 22, color: light ? Colors.white : chipFg),
          ),
        ),
        const SizedBox(height: 10),
        // `.qc-title` (`:441`) shows the whole label; a plain 15px Text
        // ellipsised "Correction Request" (REPORT #11) — scale down instead.
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Text(widget.label,
              maxLines: 1,
              style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w500,
                  color: light ? cs.onSurface : fg)),
        ),
        Text(widget.sub,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
                fontSize: 12,
                color: light ? cs.onSurfaceVariant : fg.withOpacity(.86))),
      ],
    );

    void onTap() {
      setState(() => _token++);
      widget.actions.onNav(widget.nav);
    }

    // Light: the prototype's white `.card` fill + conic HUD ring, 24px radius.
    if (light) {
      return EdumidPressable(
        duration: EdumidMotion.fast,
        onTap: onTap,
        child: ParGlassCard(
          radius: 24,
          padding: const EdgeInsets.all(18),
          child: content,
        ),
      );
    }
    // Dark: tonal tile with the transparent border of `.quick-card.t1..t3`.
    return EdumidPressable(
      duration: EdumidMotion.fast,
      onTap: onTap,
      child: PressScale(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.transparent),
          ),
          child: content,
        ),
      ),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Home (child summary)                                        */
/* ------------------------------------------------------------------ */

class ParentHomeScreen extends StatelessWidget {
  const ParentHomeScreen({
    super.key,
    required this.wards,
    required this.selected,
    required this.actions,
    required this.onSelectWard,
    required this.live,
    required this.api,
  });
  final List<ParWard> wards;
  final int selected;
  final ParentActions actions;
  final void Function(int) onSelectWard;
  final ParLiveController live;

  /// Real API — the "My Bus" card polls GET /transport/live/me.
  final Api api;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final w = wards[selected];
    // Bundle hero is always a saturated 135° gradient in BOTH brightnesses →
    // white copy on top (same treatment as the student hero).
    const onHero = Colors.white;
    // Real own-child bus row from GET /transport/live/me (P1-5 safeguard 3).
    final busRow = live.transportFor(w.id);

    // §4/§7 entrance stagger: header → hero → ward card → status tiles → quick
    // actions → list rows, 45 ms apart. PrEntrance itself asks
    // MotionProfile.stagger, so Low/Ultra/OS-reduce render instantly.
    final blocks = <Widget Function()>[
      // A5/A6 — hero on the bundle's 135° gradient (`.id-hero`: radius 24,
      // padding 20×16 `:399-403`), the prototype's violet glow (`:1771`) and
      // the holographic HUD ring (`:1419` dark / `:1845`+`:1910` light).
      // Wrapped with AuroraBackground (ambient neon glow), animated gradient
      // border, and EdumidScreenEnter for fade+rise entrance.
      // A5/A6 — hero on the bundle's 135° gradient (`.id-hero`: radius 24,
      // padding 20×16 `:399-403`), the prototype's violet glow (`:1771`) and
      // the holographic HUD ring (`:1419` dark / `:1845`+`:1910` light).
      // Wrapped with AuroraBackground (ambient neon glow), animated gradient
      // border, and EdumidScreenEnter for fade+rise entrance.
      () => EdumidScreenEnter(
            duration: EdumidMotion.screen,
            child: AuroraBackground(
              child: RotationTransition(
                turns: AlwaysStoppedAnimation(0.0),
                child: EdumidGradientBorderCard(
                  radius: 24,
                  fillColor: const Color(0xFF0B3A52),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          parAvatar(context, w.name, r: 36),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(w.name,
                                  style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 20,
                                      fontWeight: FontWeight.w700)),
                              const SizedBox(height: 4),
                              Text(w.className,
                                  style: const TextStyle(
                                      color: Colors.white70, fontSize: 14)),
                            ],
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Row(children: [
                        parHeroChip(context, Icons.school, w.schoolCode),
                        const SizedBox(width: 8),
                        parHeroChip(context, Icons.person, w.admission),
                        const SizedBox(width: 8),
                        parHeroTag(context, 'Verified Guardian'),
                      ]),
                    ]),
                  ),
                ),
              ),
            ),
          ),
      // Ward card → glass surface (blur + glassBorder on Full, §8.9).
      () => Padding(
            padding: const EdgeInsets.only(top: 14),
            child: ParGlassCard(
              padding: const EdgeInsets.all(12),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        // Dashboard number → count-up (§7.1); ends on the exact
                        // original string.
                        CountUpText('My wards (${wards.length})',
                            style: theme.textTheme.titleSmall),
                        PrActionChip('Manage',
                            onTap: () => actions.onNav('wards')),
                      ],
                    ),
                    const SizedBox(height: 8),
                    parWardChips(context, wards, selected, onSelectWard),
                  ]),
            ),
          ),
      () => parStatusSummary(context, w, actions),
      () => parStatusFlow(context, w),
      () => parNextSteps(context, w, actions),
      () => Padding(
            padding: const EdgeInsets.only(top: 20, bottom: 8),
            child: Text('Quick actions', style: theme.textTheme.titleMedium),
          ),
      () => EdumidScreenEnter(
            duration: EdumidMotion.screen,
            child: GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 1.18,
              children: [
                EdumidQuickCard(
                  icon: Icons.badge_outlined,
                  title: 'Student ID Card',
                  sub: 'Front & back · QR',
                  onTap: () => actions.onNav('idcard'),
                  staggerIndex: 0,
                ),
                EdumidQuickCard(
                  icon: Icons.verified_outlined,
                  title: 'Proof Verification',
                  sub: 'Review & confirm',
                  onTap: () => actions.onNav('verify'),
                  staggerIndex: 1,
                ),
                EdumidQuickCard(
                  icon: Icons.directions_bus_outlined,
                  title: 'Live Bus Tracking',
                  sub: 'ETA & route',
                  onTap: () => actions.onNav('bus'),
                  staggerIndex: 2,
                ),
                EdumidQuickCard(
                  icon: Icons.report_outlined,
                  title: 'Correction Request',
                  sub: 'Report wrong data',
                  onTap: () => actions.onNav('correction'),
                  staggerIndex: 3,
                ),
                EdumidQuickCard(
                  icon: Icons.calendar_month,
                  title: 'Ward Attendance',
                  sub: 'This term summary',
                  onTap: () => actions.onNav('attendance'),
                  staggerIndex: 4,
                ),
                EdumidQuickCard(
                  icon: Icons.campaign_outlined,
                  title: 'Ward Notices',
                  sub: 'School alerts',
                  onTap: () => actions.onNav('notices'),
                  staggerIndex: 5,
                ),
                EdumidQuickCard(
                  icon: Icons.group_outlined,
                  title: 'My Wards',
                  sub: 'Select & switch',
                  onTap: () => actions.onNav('wards'),
                  staggerIndex: 6,
                ),
                EdumidQuickCard(
                  icon: Icons.share_outlined,
                  title: 'Recognition',
                  sub: 'Share achievements',
                  onTap: () => actions.onNav('social'),
                  staggerIndex: 7,
                ),
              ],
            ),
          ),
      () => Padding(
            padding: const EdgeInsets.only(top: 20, bottom: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(child: Text(w.name, style: theme.textTheme.titleMedium)),
                PrPill(w.className, tone: PillTone.ok),
              ],
            ),
          ),
      // Prototype `.card` (glass fill + HUD ring, `:1836-1858`).
      () => ParGlassCard(
            padding: EdgeInsets.zero,
            child: ListTile(
              leading: IconMotion(
                kind: motionForKey('proof'),
                child: parPhotoBox(context, w: 48, h: 56),
              ),
              title: Text(w.name, style: theme.textTheme.titleMedium),
              subtitle: Text('${w.school}\\n${w.admission} · Roll ${w.roll}'),
              isThreeLine: true,
            ),
          ),
      () => Padding(
            padding: const EdgeInsets.only(top: 20, bottom: 8),
            child: Row(children: [
              // §5 — dashboard stat icon: float (3.6 s), static on Ultra.
              IconMotion(
                  kind: IconMotionKind.float,
                  child: Icon(Icons.route_outlined,
                      size: 18, color: theme.colorScheme.primary)),
              const SizedBox(width: 8),
              Text('Transport', style: theme.textTheme.titleMedium),
            ]),
          ),
      // LIVE BUS TRACKING (owner request 2026-12-21): the real "My Bus" card —
      // child name, ETA, next stop + the honest status chip, polled from
      // GET /transport/live/me every 10 s (paused while backgrounded).
      () => ParentMyBusCard(
            api: api,
            wardName: w.name,
            wardId: w.id,
            onOpen: () => actions.onNav('bus'),
          ),
      // GET /parent/transport — the assignment IDENTITY row (route/vehicle/
      // driver/trip). Shown honestly empty when the ward has no assignment.
      () => Padding(
            padding: const EdgeInsets.only(top: 8),
            child: ParGlassCard(
              padding: EdgeInsets.zero,
              child: ListTile(
                leading: IconMotion(
                    kind: motionForKey('deliver'),
                    child: Icon(Icons.route, color: theme.colorScheme.primary)),
                title: Text(busRow != null
                    ? '${parTxt(busRow['route'])} · ${parTxt(busRow['vehicle'])}'
                    : 'No bus assignment'),
                subtitle: Text(busRow != null
                    ? 'Driver ${parTxt(busRow['driverName'])} · '
                        '${(busRow['tripActive'] is bool && busRow['tripActive'] as bool) ? 'On trip' : 'Off trip'}'
                    : 'No active transport assignment for ${w.name} (C28).'),
                trailing: PrPill(
                    busRow != null
                        ? ((busRow['tripActive'] is bool &&
                                busRow['tripActive'] as bool)
                            ? 'On trip'
                            : 'Off trip')
                        : kParEmpty,
                    tone: busRow != null ? PillTone.ok : PillTone.warn),
                onTap: () => actions.onNav('bus'),
              ),
            ),
          ),
      () => busRow == null
          ? const Padding(
              padding: EdgeInsets.only(top: 8),
              child: PrBanner(
                icon: Icons.info_outline,
                child: Text(
                    'The server returns your own child\'s route, driver, vehicle and '
                    'trip status — no live ETA, speed, capacity, stops or GPS '
                    'coordinates are provided.'),
              ),
            )
          : const SizedBox.shrink(),
      () => Padding(
            padding: const EdgeInsets.only(top: 20, bottom: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Notifications', style: theme.textTheme.titleMedium),
                PrActionChip('See all',
                    onTap: () => actions.onNav('notifications')),
              ],
            ),
          ),
      () => ParGlassCard(
            padding: EdgeInsets.zero,
            child: live.notifs.isEmpty
                ? const ListTile(
                    leading: Icon(Icons.notifications_none),
                    title: Text('No notifications'),
                    subtitle: Text(
                        'Your in-app notifications appear here, live from '
                        'GET /notifications (user-scoped to your parent account).'),
                  )
                : Column(children: [
                    for (final n in live.notifs.take(3))
                      ListTile(
                        leading: IconMotion(
                            kind: motionForKey('notices'),
                            child: const Icon(Icons.notifications)),
                        title: Text('${n['title'] ?? n['event_key'] ?? ''}'),
                        subtitle: Text('${n['body'] ?? ''}'),
                      ),
                  ]),
          ),
    ];

    return ListView.builder(
      padding: const EdgeInsets.all(12),
      // §7.7 — small cache extent on Low/Ultra.
      cacheExtent: parCacheExtent(context),
      itemCount: blocks.length,
      itemBuilder: (context, i) => PrEntrance(index: i, child: blocks[i]()),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Student ID Card (read-only, C28)                            */
/* ------------------------------------------------------------------ */

class ParentIdCardScreen extends StatefulWidget {
  const ParentIdCardScreen({
    super.key,
    required this.ward,
    required this.actions,
    this.api,
    this.liveWardId = '',
    required this.live,
  });
  final ParWard ward;
  final ParentActions actions;
  final Api? api;
  final String liveWardId;
  final ParLiveController live;

  @override
  State<ParentIdCardScreen> createState() => _ParentIdCardScreenState();
}

class _ParentIdCardScreenState extends State<ParentIdCardScreen> {
  String _side = 'front';

  ParWard get ward => widget.ward;
  ParentActions get actions => widget.actions;
  ParLiveController get live => widget.live;

  @override
  void initState() {
    super.initState();
    live.ensureWardCard(ward.id);
  }

  @override
  void didUpdateWidget(covariant ParentIdCardScreen old) {
    super.didUpdateWidget(old);
    if (old.ward.id != ward.id) live.ensureWardCard(ward.id);
  }

  void _blockCard(String what) {
    actions.onBlocked(
        what,
        'No signed verification token was returned for this ward. The route '
            '(GET /parent/wards/${ward.id}/card-payload) is live but does not '
            'mint a qrToken/verifyUrl yet, so nothing was downloaded or '
            'shared — the card and the PDF above stay real.');
  }

  Future<void> _downloadWardPdf(BuildContext context) async {
    final api = widget.api;
    if (api == null) {
      _blockCard('Download ID-card PDF');
      return;
    }
    final studentId = widget.liveWardId.isNotEmpty ? widget.liveWardId : ward.id;
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await api.studentIdCardPdfFor(studentId);
      final saved = await dl.downloadBytes(
          bytes, 'id-card-${ward.id}.pdf', 'application/pdf');
      messenger.showSnackBar(SnackBar(
          content: Text('Ward ID-card PDF saved (${bytes.length} bytes) → $saved')));
    } catch (e) {
      messenger.showSnackBar(SnackBar(
          content: Text(
              'Ward ID-card PDF not available: $e (a live, phone-matched ward '
              'id is required — this screen shows a design preview).')));
    }
  }

  Future<void> _shareCard(BuildContext context) async {
    final messenger = ScaffoldMessenger.of(context);
    final api = widget.api;
    final text = [
      ward.name,
      ward.className,
      if (ward.admission != kParEmpty) 'Adm ${ward.admission}',
      if (ward.school != kParEmpty) ward.school,
    ].join(' · ');
    // Share the REAL card PDF (same file as Download) — the prototype shares
    // the ID card, not a text blurb. Falls back to text where the platform
    // share sheet cannot take files.
    if (api != null) {
      final studentId = widget.liveWardId.isNotEmpty ? widget.liveWardId : ward.id;
      if (studentId.isNotEmpty) {
        try {
          final bytes = await api.studentIdCardPdfFor(studentId);
          await Share.shareXFiles([
            XFile.fromData(Uint8List.fromList(bytes),
                name: 'id-card-${ward.admission == kParEmpty ? ward.id : ward.admission}.pdf',
                mimeType: 'application/pdf'),
          ], text: '$text — EdumID ID card');
          return;
        } catch (_) {
          // fall through to a text share
        }
      }
    }
    try {
      await Share.share('$text — EdumID ID card');
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('Share failed: $e')));
    }
  }

  Future<void> _copyLink(BuildContext context) async {
    await Clipboard.setData(ClipboardData(text: _token));
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Verification link copied')));
  }

  bool get _payloadLive =>
      live.cardPayloadResolved(ward.id) && live.cardPayloadFor(ward.id) != null;

  String _f(List<String> keys) => live.cardFieldAny(ward.id, keys);

  String get _designName => live.cardDesignName(ward.id);

  Color _designColor(ColorScheme scheme) =>
      live.cardDesignColor(ward.id) ?? scheme.primary;

  String? get _photoUrl => live.cardPhotoUrl(ward.id);

  String get _token {
    final p = live.cardPayloadFor(ward.id);
    if (p == null) return kParEmpty;
    final raw = p['qrToken'] ?? p['verifyUrl'] ?? p['token'];
    if (raw == null) return kParEmpty;
    final s = '$raw'.trim();
    return s.isEmpty ? kParEmpty : s;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final p = ward.proof;
    return ParListView(children: [
      Row(children: [
        Expanded(
            child: Text('Student ID Card', style: theme.textTheme.titleLarge)),
        PrPill(p.status, tone: p.status == 'Approved' ? PillTone.ok : PillTone.warn),
      ]),
      const SizedBox(height: 8),
      Text(
          'Front and back of your child’s ID card. The PDF is watermarked for '
          'verification; the QR is a signed, time-limited token. Card fields '
          'come live from GET /parent/wards/${ward.id}/card-payload; missing '
          'fields render the honest `—` (no fabricated values).',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      _idCardBlock(context),
      const SizedBox(height: 10),
      Center(
        child: SegmentedButton<String>(
          segments: const [
            ButtonSegment(value: 'front', label: Text('Front')),
            ButtonSegment(value: 'back', label: Text('Back')),
          ],
          selected: {_side},
          showSelectedIcon: false,
          onSelectionChanged: (s) => setState(() => _side = s.first),
        ),
      ),
      if (live.cardPayloadResolved(ward.id) && !_payloadLive) ...[
        const SizedBox(height: 10),
        PrBanner(
          icon: Icons.hourglass_empty,
          child: Text(
              'GET /parent/wards/${ward.id}/card-payload could not be loaded — '
              'card fields show the honest `—` (no fabricated values). '
              'Tap retry / switch wards to reload.'),
        ),
      ],
      _payloadFieldsBlock(context),
      const SizedBox(height: 10),
      Row(children: [
        Expanded(
          child: PrButton('Download watermarked PDF',
              icon: Icons.picture_as_pdf,
              outlined: true,
              onTap: () => _downloadWardPdf(context)),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: PrButton('Share ID card',
              icon: Icons.share, onTap: () => _shareCard(context)),
        ),
      ]),
      const SizedBox(height: 12),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(children: [
            Icon(Icons.shield_outlined, color: cs.primary),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Signed verification link',
                      style: theme.textTheme.titleSmall),
                  Text(
                      'Valid until ${_f(['valid_till', 'validTill'])} · expires after viewing',
                      style: theme.textTheme.bodySmall),
                ],
              ),
            ),
            if (_token != kParEmpty)
              TextButton(onPressed: () => _copyLink(context), child: const Text('Copy')),
          ]),
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 18, bottom: 8),
        child: Text('Workflow timeline', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: ward.timeline.isEmpty
            ? ListTile(
                leading: const Icon(Icons.timeline),
                title: const Text('Workflow timeline'),
                subtitle: const Text(
                    'No workflow steps are returned by the parent endpoints '
                    'yet — timeline tracking is not built server-side '
                    '(honest empty, not a prototype mock).'),
              )
            : Column(children: [
                for (final t in ward.timeline)
                  ListTile(
                    leading: Icon(
                      t.done ? Icons.check_circle : Icons.radio_button_unchecked,
                      color: t.done
                          ? theme.colorScheme.primary
                          : theme.colorScheme.outline,
                    ),
                    title: Text(t.step),
                    subtitle: Text(t.date),
                  ),
              ]),
      ),
      PrBanner(
        icon: Icons.shield_outlined,
        child: const Text(
            'READ-ONLY (C28). A parent views only the selected child’s record '
            'and cannot edit the profile (school-side), send to print, or mark '
            'received.'),
      ),
    ]);
  }

  Widget _payloadFieldsBlock(BuildContext context) {
    final theme = Theme.of(context);
    final rows = live.cardFields(ward.id);
    if (rows.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 16, bottom: 8),
          child: Text('Card fields (${rows.length})',
              style: theme.textTheme.titleMedium),
        ),
        Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: PrKvTable(rows: rows),
          ),
        ),
      ],
    );
  }

  Widget _idCardBlock(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final band = _designColor(scheme);
    final onBand = ThemeData.estimateBrightnessForColor(band) == Brightness.dark
        ? Colors.white
        : Colors.black87;
    final photo = _photoUrl;
    return Container(
      decoration: BoxDecoration(
        color: band,
        borderRadius: BorderRadius.circular(18),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Align(
          alignment: Alignment.topRight,
          child: Text('Digital Copy — For Verification Only',
              style: TextStyle(color: onBand.withOpacity(.6), fontSize: 9)),
        ),
        Row(children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
                color: onBand.withOpacity(.18),
                borderRadius: BorderRadius.circular(8)),
            child: Text('ED',
                style: TextStyle(
                    color: onBand, fontWeight: FontWeight.bold, fontSize: 13)),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(ward.school,
                    style: TextStyle(
                        color: onBand,
                        fontSize: 13,
                        fontWeight: FontWeight.w700)),
                Text('School Code ${ward.schoolCode} · Design $_designName',
                    style: TextStyle(
                        color: onBand.withOpacity(.8), fontSize: 10)),
              ]),
            ),
        ]),
        const SizedBox(height: 10),
        Text('Student Identity Card',
            style:
                TextStyle(color: onBand, fontSize: 11, letterSpacing: .6)),
        const SizedBox(height: 10),
        if (_side == 'front') ...[
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(
              width: 78,
              height: 96,
              decoration: BoxDecoration(
                color: onBand.withOpacity(.16),
                borderRadius: BorderRadius.circular(8),
              ),
              clipBehavior: Clip.antiAlias,
              child: photo != null
                  ? Image.network(photo,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => _photoMissing(onBand))
                  : _photoMissing(onBand),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _cf(context, 'Student Name',
                      ward.name.isNotEmpty ? ward.name : _f(['name', 'full_name']), onBand),
                  _cf(context, 'Class & Section',
                      ward.className.isNotEmpty ? ward.className : _f(['cls', 'class', 'class_name']), onBand),
                  _cf(context, 'Roll Number',
                      ward.roll.isNotEmpty ? ward.roll : _f(['rollNo', 'roll_no']), onBand),
                  Row(children: [
                    Expanded(
                        child: _cf(context, 'Admission No.',
                            ward.admission.isNotEmpty ? ward.admission : _f(['admno', 'admission_no']), onBand)),
                    Expanded(
                        child: _cf(context, 'Blood Group',
                            ward.blood.isNotEmpty ? ward.blood : _f(['blood', 'blood_group']), onBand)),
                  ]),
                  const SizedBox(height: 6),
                  Row(children: [
                    Expanded(
                        child: _cf(context, 'Father Name',
                            ward.father.isEmpty ? kParEmpty : ward.father, onBand)),
                    Expanded(
                        child: _cf(context, 'Mother Name',
                            ward.mother.isEmpty ? kParEmpty : ward.mother, onBand)),
                  ]),
                  const SizedBox(height: 6),
                  _cf(context, 'Parent Mobile',
                      ward.phone.isEmpty ? kParEmpty : ward.phone, onBand),
                  const SizedBox(height: 4),
                  _cf(context, 'Address',
                      ward.address.isEmpty ? kParEmpty : ward.address, onBand),
                ],
              ),
            ),
          ]),
          const SizedBox(height: 12),
          Row(children: [
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                  color: Colors.white, borderRadius: BorderRadius.circular(8)),
              child: const Icon(Icons.qr_code_2, size: 52, color: Colors.black),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                  'Signed QR token (server-minted)\\n${_token.isEmpty ? kParEmpty : _token}',
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style:
                      TextStyle(color: onBand.withOpacity(.85), fontSize: 10)),
            ),
            Column(children: [
              Container(
                  width: 90,
                  height: 1,
                  color: onBand.withOpacity(.7)),
              Text('Principal',
                  style:
                      TextStyle(color: onBand.withOpacity(.85), fontSize: 10)),
            ]),
          ]),
        ] else ...[
          Text(ward.school,
              style: TextStyle(color: onBand, fontWeight: FontWeight.w700)),
          const SizedBox(height: 6),
          Divider(color: onBand.withOpacity(.4), height: 1),
          const SizedBox(height: 8),
          Text('Emergency & Contact',
              style: TextStyle(color: onBand, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text('In case of emergency, please contact the school office.',
              style:
                  TextStyle(color: onBand.withOpacity(.85), fontSize: 10)),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(
                child: _cf(context, 'Date of Birth',
                    ward.dob.isNotEmpty ? ward.dob : _f(['dob', 'date_of_birth']), onBand)),
            Expanded(
                child: _cf(context, 'Blood Group',
                    ward.blood.isNotEmpty ? ward.blood : _f(['blood', 'blood_group']), onBand)),
          ]),
          Row(children: [
            Expanded(
                child: _cf(context, 'Academic Year',
                    ward.session.isNotEmpty ? ward.session : _f(['session', 'academic_year']), onBand)),
            Expanded(
                child: _cf(context, 'Valid Till',
                    ward.validTill.isNotEmpty ? ward.validTill : _f(['valid_till', 'validTill']), onBand)),
          ]),
          const SizedBox(height: 10),
          Text('This card is the property of ${ward.school}.',
              style: TextStyle(color: onBand.withOpacity(.7), fontSize: 9)),
        ],
      ],
    ));
  }

  Widget _photoMissing(Color onBand) => Center(
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(Icons.person_off_outlined,
              color: onBand.withOpacity(.8), size: 24),
          const SizedBox(height: 4),
          Text('PHOTO MISSING',
              textAlign: TextAlign.center,
              style: TextStyle(
                  color: onBand, fontSize: 8, fontWeight: FontWeight.w700)),
        ]),
      );

  Widget _cf(BuildContext context, String label, String value, Color onBand) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label,
            style: TextStyle(color: onBand.withOpacity(.75), fontSize: 8)),
        Text(value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
                color: onBand, fontSize: 10, fontWeight: FontWeight.w600)),
      ]),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Data & Proof Verification                                   */
/* ------------------------------------------------------------------ */

class ParentVerifyScreen extends StatefulWidget {
  const ParentVerifyScreen({
    super.key,
    required this.ward,
    required this.actions,
    required this.live,
    required this.api,
  });
  final ParWard ward;
  final ParentActions actions;
  final ParLiveController live;
  final Api api;

  @override
  State<ParentVerifyScreen> createState() => _ParentVerifyScreenState();
}

class _ParentVerifyScreenState extends State<ParentVerifyScreen> {
  Map<String, dynamic>? _verif;
  bool _loading = true;
  String? _err;
  bool _busy = false;
  List<Map<String, dynamic>> _proofs = const [];
  bool _proofsLoading = true;

  ParWard get ward => widget.ward;
  ParLiveController get live => widget.live;
  ParentActions get actions => widget.actions;

  bool get _verified => _verif?['verified'] == true;
  String get _verifiedAt => parDate(_verif?['verifiedAt']);
  String get _verifiedBy {
    final by = _verif?['by'];
    if (by is Map && by['fullName'] != null) return parTxt(by['fullName']);
    return kParEmpty;
  }

  @override
  void initState() {
    super.initState();
    _loadVerification();
    _loadProofs();
  }

  /// GET /parent/proofs — the school's proof versions for this ward (real rows:
  /// version, status, created-at). Empty is honest: nothing uploaded yet.
  Future<void> _loadProofs() async {
    if (ward.id.isEmpty) {
      setState(() => _proofsLoading = false);
      return;
    }
    try {
      final rows = await widget.api.parentProofs();
      final mine = <Map<String, dynamic>>[];
      for (final r in rows) {
        if (r is! Map) continue;
        final m = Map<String, dynamic>.from(r);
        if ('${m['studentId'] ?? ''}' == ward.id) mine.add(m);
      }
      if (!mounted) return;
      setState(() {
        _proofs = mine;
        _proofsLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _proofsLoading = false);
    }
  }

  /// "View proof" — the ward's current proof record (latest version).
  void _viewProof() => _proofSheet(history: false);

  /// "Previous proof" — every proof version the school has issued for this ward.
  void _previousProof() => _proofSheet(history: true);

  void _proofSheet({required bool history}) {
    final theme = Theme.of(context);
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (ctx) {
        final list = history ? _proofs : _proofs.take(1).toList();
        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(history ? 'Proof history' : 'Proof for ${ward.name}',
                  style: theme.textTheme.titleMedium),
              const SizedBox(height: 4),
              Text(
                  history
                      ? 'Every proof version issued by the school for this ward.'
                      : 'The latest proof record issued by the school for this '
                          'ward.',
                  style: theme.textTheme.bodySmall),
              const SizedBox(height: 12),
              if (_proofsLoading)
                const Padding(
                    padding: EdgeInsets.symmetric(vertical: 16),
                    child: Center(child: CircularProgressIndicator()))
              else if (list.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  child: Text(
                      'The school has not uploaded a proof for ${ward.name} yet '
                      '(GET /api/parent/proofs returned no row for this ward).',
                      style: theme.textTheme.bodyMedium),
                )
              else
                for (final p in list)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.description_outlined),
                    title: Text(
                        'Proof ${p['version'] == null ? '\u2014' : 'v${p['version']}'}'),
                    subtitle: Text(
                        '${parTxt(p['status'])} \u00b7 issued ${parDate(p['createdAt'])}'),
                    trailing: const Icon(Icons.verified_outlined, size: 18),
                  ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    child: const Text('Close')),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<void> _loadVerification() async {
    if (ward.id.isEmpty) {
      setState(() {
        _loading = false;
        _err = 'No linked ward record — the school has not linked a student to '
            'your mobile yet.';
      });
      return;
    }
    try {
      final raw = await widget.api.parentVerification(ward.id);
      // _sectionMap returns the whole `{data:{...}}` envelope — unwrap it, else
      // `verified` never reads true and the card says "Not confirmed" forever.
      final v = (raw['data'] is Map)
          ? Map<String, dynamic>.from(raw['data'] as Map)
          : raw;
      if (!mounted) return;
      setState(() {
        _verif = v;
        _loading = false;
        _err = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _err = '$e';
        _loading = false;
      });
    }
  }

  Future<void> _confirm() async {
    if (_busy) return;
    if (ward.id.isEmpty) {
      actions.onBlocked(
          'Confirm information',
          'No student record is linked to your mobile number, so there is no '
              'ward to confirm. Ask the school to link your ward on the '
              'student record.');
      return;
    }
    setState(() => _busy = true);
    try {
      final rawV = await widget.api.parentVerify(ward.id);
      final v = (rawV['data'] is Map)
          ? Map<String, dynamic>.from(rawV['data'] as Map)
          : rawV;
      await _loadVerification();
      if (!mounted) return;
      final at = parDate(v['verifiedAt'] ?? _verif?['verifiedAt']);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Details confirmed — recorded at $at'),
          duration: const Duration(seconds: 4)));
      parSuccessHaptic();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Confirmation was NOT recorded: $e'),
          duration: const Duration(seconds: 6)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final p = ward.proof;
    return ParListView(children: [
      Row(children: [
        Expanded(
            child: Text('Data & Proof Verification',
                style: theme.textTheme.titleLarge)),
        PrPill(p.version > 0 ? 'v${p.version}' : 'v\u2014',
            tone: p.status == 'Ready for Review' ? PillTone.warn : PillTone.ok),
      ]),
      const SizedBox(height: 8),
      Text(
          'Review the student details made available for review under the '
          'EdumID project, then confirm or request a correction. Direct editing '
          'is not enabled here.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      _checklist(theme),
      const SizedBox(height: 12),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Icon(
                  _verified
                      ? Icons.verified_outlined
                      : Icons.pending_actions_outlined,
                  color: _verified
                      ? theme.colorScheme.primary
                      : theme.colorScheme.outline),
              const SizedBox(width: 8),
              Expanded(
                child: Text('Parent confirmation',
                    style: theme.textTheme.titleSmall),
              ),
              PrPill(
                  _loading
                      ? 'Checking…'
                      : (_err != null
                          ? 'unknown'
                          : (_verified ? 'Confirmed' : 'Not confirmed')),
                  tone: _err != null ? PillTone.neutral : (_verified ? PillTone.ok : PillTone.warn)),
            ]),
            const SizedBox(height: 6),
            Text(
                _err != null
                    ? 'Could not read the verification state: $_err'
                    : _verified
                        ? 'Confirmed by $_verifiedBy · recorded at $_verifiedAt'
                            '${_verif?['proofVersion'] == null ? '' : ' · proof v${_verif!['proofVersion']}'}'
                        : 'No confirmation recorded yet for ${ward.name}. '
                            'Approving records who confirmed and when, and '
                            'never approves the school\'s proof.',
                style: theme.textTheme.bodySmall),
          ]),
        ),
      ),
      const SizedBox(height: 12),
      PrSectionLabel('1. Student information (view-only)'),
      Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: PrKvTable(rows: [
            MapEntry('Student Name', ward.name),
            MapEntry('Admission Number', ward.admission),
            MapEntry('Class / Section', ward.className),
            MapEntry('Roll Number', ward.roll),
            MapEntry('Date of Birth', ward.dob),
            MapEntry('Gender', ward.gender),
            MapEntry('Blood Group', ward.blood),
            MapEntry('School', ward.school),
            MapEntry('Address', ward.address),
            MapEntry('Parent Mobile', ward.phone),
          ]),
        ),
      ),
      PrSectionLabel('2. Parent / guardian details'),
      Card(
        child: Column(children: [
          _guard(context, 'Parent / Guardian (you)', live.fullName,
              live.fullName == kParEmpty ? '?' : live.fullName.substring(0, 1),
              live.phone, live.email, kParEmpty),
          _guard(context, 'Father', ward.father.isEmpty ? kParEmpty : ward.father,
              ward.father.isEmpty ? '?' : ward.father.substring(0, 1),
              ward.phone, kParEmpty, kParEmpty),
          _guard(context, 'Mother', ward.mother.isEmpty ? kParEmpty : ward.mother,
              ward.mother.isEmpty ? '?' : ward.mother.substring(0, 1),
              kParEmpty, kParEmpty, kParEmpty),
        ]),
      ),
      PrSectionLabel('3. Photo & proof preview'),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              parPhotoBox(context, w: 56, h: 64),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Student photo', style: theme.textTheme.titleSmall),
                      Text('Square (1:1) · captured by the school',
                          style: theme.textTheme.bodySmall),
                      const SizedBox(height: 6),
                      PrPill(p.photoStatus, tone: PillTone.ok),
                    ]),
              ),
            ]),
            const SizedBox(height: 12),
            Center(
                child: PrPill(
                    'Proof ${p.version > 0 ? 'v${p.version}' : 'v\u2014'} · ${p.status}',
                    tone: PillTone.warn)),
          ]),
        ),
      ),
      const SizedBox(height: 16),
      Row(children: [
        Expanded(
            child: PrButton('View proof',
                icon: Icons.visibility, onTap: _viewProof)),
        const SizedBox(width: 10),
        Expanded(
            child: PrButton(
                _busy
                    ? 'Confirming…'
                    : (_verified ? 'Confirm again' : 'Approve details'),
                icon: Icons.check,
                onTap: _busy ? null : _confirm)),
      ]),
      const SizedBox(height: 10),
      Row(children: [
        Expanded(
            child: PrButton('Request correction',
                icon: Icons.report,
                outlined: true,
                onTap: () => actions.onNav('correction'))),
        const SizedBox(width: 10),
        Expanded(
            child: PrButton('Previous proof',
                icon: Icons.chevron_right,
                outlined: true,
                onTap: _previousProof)),
      ]),
      const SizedBox(height: 16),
      Card(
        child: SwitchListTile(
          title: const Text('Confirm information'),
          subtitle: Text(_verified
              ? 'Confirmed · recorded at $_verifiedAt'
              : 'Records your confirmation of the visible details '
                  '(POST /api/parent/verify)'),
          value: _verified,
          onChanged: _busy ? null : (_) => _confirm(),
        ),
      ),
    ]);
  }

  Widget _checklist(ThemeData theme) {
    final cs = theme.colorScheme;
    final fields = <(String, String, bool)>[
      ('Student name', ward.name, ward.name != kParEmpty),
      ('Admission number', ward.admission, ward.admission != kParEmpty),
      ('Class / section', ward.className, ward.className != kParEmpty),
      ('Roll number', ward.roll, ward.roll != kParEmpty),
      ('Date of birth', ward.dob, ward.dob != kParEmpty),
      ('Gender', ward.gender, ward.gender != kParEmpty),
      ('Blood group', ward.blood, ward.blood != kParEmpty),
      ('Student photo', ward.proof.photoStatus,
          ward.proof.photoStatus == 'Captured' ||
              ward.proof.photoStatus == 'Approved'),
    ];
    final okN = fields.where((f) => f.$3).length;
    final allOk = okN == fields.length;
    Widget stepChip(String label, Color fg, Color bg) => Container(
          margin: const EdgeInsets.only(right: 6, bottom: 6),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          decoration: BoxDecoration(
              color: bg, borderRadius: BorderRadius.circular(999)),
          child: Text(label,
              style: TextStyle(
                  fontSize: 11, fontWeight: FontWeight.w600, color: fg)),
        );
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Verification checklist', style: theme.textTheme.titleSmall),
              PrPill('$okN of ${fields.length} verified',
                  tone: allOk ? PillTone.ok : PillTone.warn),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(children: [
            stepChip('Details verified', cs.onPrimaryContainer,
                cs.primaryContainer),
            stepChip('Proof review ($okN/${fields.length})',
                allOk ? cs.onPrimaryContainer : cs.onSurfaceVariant,
                allOk ? cs.primaryContainer : cs.surfaceContainerHigh),
            stepChip('School sign-off', cs.onSurfaceVariant,
                cs.surfaceContainerHigh),
          ]),
          for (final f in fields)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(children: [
                Icon(f.$3 ? Icons.check_circle : Icons.error_outline,
                    size: 18,
                    color: f.$3 ? cs.primary : cs.tertiary),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(f.$1, style: theme.textTheme.bodyMedium),
                        Text(f.$2,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.bodySmall),
                      ]),
                ),
                PrPill(f.$3 ? 'Verified' : 'Review',
                    tone: f.$3 ? PillTone.ok : PillTone.warn),
              ]),
            ),
          Row(children: [
            Icon(Icons.info_outline, size: 16, color: cs.onSurfaceVariant),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                  'Fields marked Review need your attention — use Request '
                  'correction below.',
                  style: theme.textTheme.bodySmall),
            ),
          ]),
        ]),
      ),
    );
  }

  Widget _guard(BuildContext context, String role, String name, String initial,
      String mobile, String email, String occ) {
    final cs = Theme.of(context).colorScheme;
    return ListTile(
      leading: CircleAvatar(
          backgroundColor: cs.secondaryContainer,
          child: Text(initial,
              style: TextStyle(color: cs.onSecondaryContainer))),
      title: Text('$name · $role'),
      subtitle: Text('$mobile · $email${occ.isEmpty ? '' : ' · $occ'}'),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Live Bus Tracking (real GET /parent/transport)              */
/* ------------------------------------------------------------------ */

class ParentBusScreen extends StatelessWidget {
  const ParentBusScreen({
    super.key,
    required this.ward,
    required this.actions,
    required this.live,
    required this.api,
    this.wards = const [],
    this.selected = 0});
  final ParWard ward;
  final ParentActions actions;
  final ParLiveController live;
  final Api api;

  final List<ParWard> wards;
  final int selected;

  @override
  Widget build(BuildContext context) {
    return ParentBusPanel(
      api: api,
      initialKey: ward.id,
      showChildSwitcher: wards.length > 1,
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Correction Request                                          */
/* ------------------------------------------------------------------ */

class ParentCorrectionScreen extends StatefulWidget {
  const ParentCorrectionScreen({
    super.key,
    required this.ward,
    required this.actions,
    required this.live,
    required this.api,
  });
  final ParWard ward;
  final ParentActions actions;
  final ParLiveController live;
  final Api api;

  @override
  State<ParentCorrectionScreen> createState() => _ParentCorrectionScreenState();
}

class _ParentCorrectionScreenState extends State<ParentCorrectionScreen> {
  String _cat = parCorrectionCats.first;
  final _incorrectCtrl = TextEditingController();
  final _correctCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _incorrectCtrl.dispose();
    _correctCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  static String _fieldKeyFor(String label) {
    switch (label) {
      case 'Student Name':
        return 'full_name';
      case 'Class / Section':
        return 'class_section';
      case 'Date of Birth':
        return 'date_of_birth';
      case 'Blood Group':
        return 'blood_group';
      case 'Parent/Guardian Name':
        return 'guardian_name';
      default:
        return label;
    }
  }

  Future<void> _submit() async {
    if (_busy) return;
    final incorrect = _incorrectCtrl.text.trim();
    final correct = _correctCtrl.text.trim();
    final desc = _descCtrl.text.trim();
    if (correct.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Enter what the correct value should be.')));
      return;
    }
    setState(() => _busy = true);
    try {
      await widget.api.raiseCorrection(
        studentId: widget.ward.id,
        field: _fieldKeyFor(_cat),
        oldValue: incorrect.isEmpty ? null : incorrect,
        newValue: correct,
        note: desc.isEmpty ? null : desc,
        raisedByRole: 'parent',
      );
      if (!mounted) return;
      setState(() {
        _busy = false;
        _incorrectCtrl.clear();
        _correctCtrl.clear();
        _descCtrl.clear();
      });
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'Correction request submitted — the school will review it.')));
      parSuccessHaptic();
      await widget.live.refreshCorrections();
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Could not submit: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ParListView(children: [
      Text('Correction Request', style: theme.textTheme.titleLarge),
      const SizedBox(height: 8),
      Text(
          'Report incorrect information in the student record. Submitted here, '
          'endorsed by the class teacher, signed off by the Principal.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(children: [
            _field('Student Name', widget.ward.name, readOnly: true),
            _field('Admission Number', widget.ward.admission, readOnly: true),
            DropdownButtonFormField<String>(
              value: _cat,
              decoration: const InputDecoration(
                  labelText: 'Correction Category',
                  border: OutlineInputBorder()),
              items: [
                for (final c in parCorrectionCats)
                  DropdownMenuItem(value: c, child: Text(c))
              ],
              onChanged: (v) => setState(() => _cat = v ?? _cat),
            ),
            _field('Incorrect Information', '', hint: 'What is wrong right now',
                controller: _incorrectCtrl),
            _field('Correct Information', '', hint: 'What it should be',
                controller: _correctCtrl),
            _field('Correction Description', '',
                hint: 'Explain the correction for the class teacher',
                maxLines: 3, controller: _descCtrl),
          ]),
        ),
      ),
      Card(
        margin: const EdgeInsets.only(top: 14),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: PrKvTable(rows: const [
            MapEntry('Request Date', 'System-generated'),
            MapEntry('Request Status', 'System-generated'),
          ]),
        ),
      ),
      const SizedBox(height: 14),
      PrButton('Submit correction request', icon: Icons.send,
          onTap: _busy ? null : _submit),
      Center(
        child: TextButton(
          onPressed: () => showDialog<void>(
            context: context,
            builder: (_) => AlertDialog(
              title: const Text('How corrections are endorsed'),
              content: const Text(
                  '1. You submit the correction here (old value → new value).\\n'
                  '2. The class teacher reviews and endorses it.\\n'
                  '3. The Principal signs off.\\n'
                  '4. The student record is updated and the change appears in '
                  'Previous requests with its status.'),
              actions: [
                TextButton(
                    onPressed: () => Navigator.of(context).maybePop(),
                    child: const Text('Close')),
              ],
            ),
          ),
          child: const Text('How it works'),
        ),
      ),
    ]);
  }

  Widget _field(String label, String value,
      {bool readOnly = false,
      String? hint,
      TextEditingController? controller,
      int maxLines = 1}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(label,
                style: Theme.of(context).textTheme.titleMedium),
            if (hint != null)
              Text(hint,
                  style: Theme.of(context).textTheme.bodySmall
                      ?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 6),
        TextFormField(
          controller: controller,
          readOnly: readOnly,
          maxLines: maxLines,
          decoration: InputDecoration(
            border: const OutlineInputBorder(),
            hintText: hint,
          ),
        ),
      ]),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Attendance                                            */
/* ------------------------------------------------------------------ */

class ParentAttendanceScreen extends StatelessWidget {
  const ParentAttendanceScreen({
    super.key,
    required this.ward,
    required this.wards,
    required this.selected,
    required this.onSelectWard,
    required this.actions,
    required this.live,
  });
  final ParWard ward;
  final List<ParWard> wards;
  final int selected;
  final void Function(int) onSelectWard;
  final ParentActions actions;
  final ParLiveController live;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ParListView(children: [
      Row(children: [
        Expanded(
            child: Text('Ward Attendance', style: theme.textTheme.titleLarge)),
        PrPill('Class ${ward.className}', tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      Text(
          'This term attendance summary for ${ward.name}. Live from GET /parent/wards/:id/attendance (student-scoped).',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      for (final m in ward.attMonths)
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(m.m, style: theme.textTheme.titleMedium),
                      PrPill('${m.percent}%',
                          tone: m.percent >= 75 ? PillTone.ok : PillTone.warn),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                          child: _attCell('Working', m.working.toString(),
                              theme.colorScheme.primary)),
                      Expanded(
                          child: _attCell('Present', m.present.toString(),
                              theme.colorScheme.primary)),
                      Expanded(
                          child: _attCell('Absent', m.absent.toString(),
                              theme.colorScheme.error)),
                      Expanded(
                          child: _attCell('Late', m.late.toString(),
                              theme.colorScheme.tertiary)),
                    ],
                  ),
                ]),
          ),
        ),
    ]);
  }

  Widget _attCell(String label, String val, Color color) => Column(
        children: [
          Text(val, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: color)),
          Text(label, style: const TextStyle(fontSize: 11, color: Colors.grey)),
        ],
      );
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Notices                                               */
/* ------------------------------------------------------------------ */

class ParentNoticesScreen extends StatelessWidget {
  const ParentNoticesScreen({
    super.key,
    required this.ward,
    required this.actions,
    required this.live,
    required this.api,
    required this.outcomes,
    required this.wards,
    required this.selected,
    required this.onSelectWard,
  });
  final ParWard ward;
  final ParentActions actions;
  final ParLiveController live;
  final Api api;
  final Map<String, dynamic> outcomes;
  final List<ParWard> wards;
  final int selected;
  final void Function(int) onSelectWard;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final notices = ward.notices;
    return ParListView(children: [
      Row(children: [
        Expanded(
            child: Text('Ward Notices', style: theme.textTheme.titleLarge)),
        PrPill('${notices.length}', tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      Text(
          'School alerts live from GET /notifications (scoped to your parent account).',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      for (final n in notices)
        Card(
          child: ListTile(
            leading: IconMotion(
                kind: IconMotionKind.pop,
                child: const Icon(Icons.campaign_outlined)),
            title: Text(n.title, style: theme.textTheme.titleMedium),
            subtitle: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(n.body, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 4),
                  Text(n.tag.toUpperCase(),
                      style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w700,
                          color: theme.colorScheme.primary)),
                ]),
            trailing: Text(n.time,
                style: Theme.of(context).textTheme.bodySmall),
          ),
        ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: My Wards                                                   */
/* ------------------------------------------------------------------ */

class ParentWardsScreen extends StatelessWidget {
  const ParentWardsScreen({
    super.key,
    required this.wards,
    required this.selected,
    required this.actions,
    required this.onSelectWard,
    required this.live,
  });
  final List<ParWard> wards;
  final int selected;
  final ParentActions actions;
  final void Function(int) onSelectWard;
  final ParLiveController live;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ParListView(children: [
      Text('My Wards', style: theme.textTheme.titleLarge),
      const SizedBox(height: 8),
      Text(
          'Select your child. Multi-ward: no cross-child access (C22 — each campus independent).',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      for (var i = 0; i < wards.length; i++)
        Card(
          child: ListTile(
            leading: CircleAvatar(
                child: Text(wards[i].name.split(' ').first[0])),
            title: Text(wards[i].name),
            subtitle: Text(
                '${wards[i].className} · Adm ${wards[i].admission}'),
            trailing: ParStatusPill(wards[i].proof.status,
                tone: parStatusTone(wards[i].proof.status)),
            onTap: () => onSelectWard(i),
          ),
        ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Dashboard                                             */
/* ------------------------------------------------------------------ */

class ParentWardDashScreen extends StatelessWidget {
  const ParentWardDashScreen({
    super.key,
    required this.wards,
    required this.selected,
    required this.actions,
    required this.onSelectWard,
    required this.live,
  });
  final List<ParWard> wards;
  final int selected;
  final ParentActions actions;
  final void Function(int) onSelectWard;
  final ParLiveController live;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final w = wards[selected];
    return ParListView(children: [
      Row(children: [
        Expanded(
            child: Text('Ward Dashboard', style: theme.textTheme.titleLarge)),
        PrPill(w.className, tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      parAvatar(context, w.name, r: 40),
      const SizedBox(height: 8),
      Text(w.name, style: theme.textTheme.titleMedium),
      Text('${w.schoolCode} · ${w.admission}',
          style: theme.textTheme.bodySmall),
      const SizedBox(height: 16),
      Row(
        children: [
          Expanded(
              child: EdumidKpiTile(
                value: w.attTrend.isEmpty ? '—' : '${w.attTrend.last.pct}%',
                label: 'Attendance',
              ),
          ),
          Expanded(
              child: EdumidKpiTile(
                value: w.proof.status,
                label: 'Proof Status',
              ),
          ),
        ],
      ),
      const SizedBox(height: 16),
      EdumidHudCard(
        padding: const EdgeInsets.all(14),
        child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Recent Activity',
                  style: theme.textTheme.titleMedium),
              const SizedBox(height: 8),
              for (final a in w.activity.take(5))
                EdumidListItem(
                  leading: Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: theme.colorScheme.primary,
                      shape: BoxShape.circle,
                    ),
                  ),
                  title: a.title,
                  sub: a.time,
                ),
            ])),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Social Recognition                                         */
/* ------------------------------------------------------------------ */

class ParentSocialScreen extends StatelessWidget {
  const ParentSocialScreen({
    super.key,
    required this.ward,
    required this.actions,
    required this.live,
  });
  final ParWard ward;
  final ParentActions actions;
  final ParLiveController live;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final reason = live.socialReason;
    return ParListView(children: [
      Text('Recognition', style: theme.textTheme.titleLarge),
      const SizedBox(height: 8),
      Text(
          'Share your child’s achievements (C28-safe: name + role + achievement only).',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      if (reason.isEmpty)
        Card(
          child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(Icons.info_outline,
                            color: theme.colorScheme.onSurfaceVariant),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                              'No social recognition cards are available from the server '
                              '(GET /parent/social-cards returned no data — honest empty, '
                              'not prototype mock cards).',
                              style: theme.textTheme.bodyMedium),
                        ),
                      ],
                    ),
                  ])),
        )
      else
        Card(
          child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Social recognition',
                        style: theme.textTheme.titleMedium),
                    const SizedBox(height: 8),
                    Text(reason, style: theme.textTheme.bodyMedium),
                  ])),
        ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Support                                                    */
/* ------------------------------------------------------------------ */

/// Support screen — wired to the REAL parent tickets endpoints:
///   GET  /parent/tickets  -> {data:[{id,subject,detail,status,priority,createdAt,...}]}
///   POST /parent/tickets  -> 201 {id,subject,status,createdAt,...}
///                               body {subject (req,max 200), detail?(max 2000),
///                               priority?(low|normal|high)}
///
/// Renders real rows (subject, status chip, priority, created date); an empty
/// list is an honest "No tickets yet." A load failure surfaces
/// 'could not load tickets: <error>' — never silent, never faked.
/// Filing a ticket calls fileParentTicket(); on success the list reloads and a
/// snackbar shows the real returned id; on 400 the server message is shown.
class ParentSupportScreen extends StatefulWidget {
  const ParentSupportScreen({
    super.key,
    required this.api,
    required this.actions,
    required this.live,
    this.ward,
    this.onBlocked,
  });

  final Api api;
  final ParentActions actions;
  final ParLiveController live;
  final ParWard? ward;
  final void Function(String title, String reason)? onBlocked;

  @override
  State<ParentSupportScreen> createState() => _ParentSupportScreenState();
}

class _ParentSupportScreenState extends State<ParentSupportScreen> {
  final List<Map<String, dynamic>> _tickets = [];
  final TextEditingController _subjectCtrl = TextEditingController();
  final TextEditingController _detailCtrl = TextEditingController();
  String _priority = 'normal';
  String? _error;
  bool _loading = true;
  bool _raising = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _detailCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await widget.api.getParentTickets();
      if (!mounted) return;
      setState(() {
        _tickets
          ..clear()
          ..addAll(
            rows
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList(),
          );
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'could not load tickets: $e';
        _loading = false;
      });
    }
  }

  Color _statusColor(String status) {
    final cs = Theme.of(context).colorScheme;
    switch (status.toLowerCase()) {
      case 'open':
        return cs.secondaryContainer;
      case 'closed':
      case 'resolved':
        return cs.primaryContainer;
      default:
        return cs.surfaceContainerHigh;
    }
  }

  Color _statusFg(String status) {
    final cs = Theme.of(context).colorScheme;
    switch (status.toLowerCase()) {
      case 'open':
        return cs.onSecondaryContainer;
      case 'closed':
      case 'resolved':
        return cs.onPrimaryContainer;
      default:
        return cs.onSurfaceVariant;
    }
  }

  Widget _ticketRow(Map<String, dynamic> t, ColorScheme cs) {
    final subject = parTxt(t['subject']);
    final status = parTxt(t['status']) != kParEmpty
        ? parTxt(t['status'])
        : 'open';
    final priority = parTxt(t['priority']) != kParEmpty
        ? parTxt(t['priority'])
        : 'normal';
    final created = parDay(t['createdAt']);
    return EdumidListItem(
      leading: Container(
        width: 8,
        height: 8,
        decoration: BoxDecoration(
          color: _statusColor(status),
          shape: BoxShape.circle,
        ),
      ),
      title: subject,
      sub: '$priority · $created',
      trailing: EdumidPill(
        text: status[0].toUpperCase() + status.substring(1),
        bg: _statusColor(status),
        fg: _statusFg(status),
      ),
    );
  }

  Future<void> _file() async {
    final subject = _subjectCtrl.text.trim();
    if (subject.isEmpty) {
      setState(() => _error = 'Subject is required.');
      return;
    }
    setState(() {
      _raising = true;
      _error = null;
    });
    try {
      final created = await widget.api.fileParentTicket(
        subject: subject,
        detail: _detailCtrl.text.trim().isEmpty
            ? null
            : _detailCtrl.text.trim(),
        priority: _priority,
      );
      if (!mounted) return;
      final id = created is Map ? created['id'] : '?';
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Ticket created: $id')),
      );
      _subjectCtrl.clear();
      _detailCtrl.clear();
      setState(() => _priority = 'normal');
      await _load();
    } catch (e) {
      if (!mounted) return;
      // 400 and other failures surface the real server message — never a fake
      // success.
      setState(() {
        _raising = false;
        _error = 'could not file ticket: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return ParListView(children: [
      Row(children: [
        Expanded(child: Text('Support', style: theme.textTheme.titleLarge)),
        EdumidPill(text: '${_tickets.length} ticket(s)'),
      ]),
      const SizedBox(height: 10),
      Text('Raise a ticket for a student, class or system issue. You see your '
          'own tickets.',
          style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
      const SizedBox(height: 14),

      // Load error — honest, never silent.
      if (_error != null) ...[
        Card(
          color: cs.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.error_outline, size: 40),
                const SizedBox(height: 8),
                Text('Could not load tickets', style: theme.textTheme.titleMedium),
                const SizedBox(height: 4),
                Text(_error!,
                    style: TextStyle(fontSize: 12, color: cs.onErrorContainer)),
                const SizedBox(height: 12),
                FilledButton(onPressed: _load, child: const Text('Retry')),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
      ] else if (_loading) ...[
        const Center(child: CircularProgressIndicator()),
        const SizedBox(height: 14),
      ],

      // File-ticket form — prototype layout; submit calls the real POST.
      EdumidHudCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('File a new ticket',
                style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: Colors.black87)),
            const SizedBox(height: 10),
            Text('Subject *',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            TextField(
              controller: _subjectCtrl,
              enabled: !_raising,
              decoration: const InputDecoration(
                hintText: 'What is this about?',
                border: OutlineInputBorder(),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 12, vertical: 14),
              ),
              onChanged: (_) => setState(() => _error = null),
            ),
            const SizedBox(height: 12),
            Text('Details',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            TextField(
              controller: _detailCtrl,
              maxLines: 4,
              enabled: !_raising,
              decoration: const InputDecoration(
                hintText: 'Describe the issue',
                border: OutlineInputBorder(),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 12, vertical: 14),
              ),
            ),
            const SizedBox(height: 12),
            Text('Priority',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            DropdownButtonFormField<String>(
              value: _priority,
              isExpanded: true,
              items: const [
                DropdownMenuItem(value: 'low', child: Text('Low')),
                DropdownMenuItem(value: 'normal', child: Text('Normal')),
                DropdownMenuItem(value: 'high', child: Text('High')),
              ],
              onChanged: _raising
                  ? null
                  : (v) => setState(() => _priority = v ?? 'normal'),
              decoration: const InputDecoration(
                border: OutlineInputBorder(),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 12, vertical: 14),
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 8),
              Text(_error!,
                  style: TextStyle(fontSize: 11, color: cs.error)),
            ],
            const SizedBox(height: 12),
            Row(children: [
              Expanded(
                child: FilledButton(
                  onPressed: _raising ? null : _file,
                  child: _raising
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2))
                      : const Text('Raise ticket'),
                ),
              ),
            ]),
          ],
        ),
      ),
      const SizedBox(height: 16),

      // My tickets — real rows; honest 'No tickets yet.' when empty.
      EdumidHudCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Text('My tickets',
                  style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: Colors.black87)),
              const Spacer(),
              EdumidPill(text: '${_tickets.length} total'),
            ]),
            const SizedBox(height: 10),
            if (_tickets.isEmpty)
              const Center(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('No tickets yet.',
                      style: TextStyle(fontSize: 13, color: Colors.black54)),
                ),
              )
            else
              ..._tickets.map((t) => _ticketRow(t, cs)),
          ],
        ),
      ),
      const SizedBox(height: 16),
      Row(children: [
        const EdumidLiveDot(size: 7),
        const SizedBox(width: 6),
        Text('Campus · ${widget.live.schoolName}',
            style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
      ]),
    ]);
  }
}

class ParentMoreScreen extends StatelessWidget {
  const ParentMoreScreen({
    super.key,
    required this.api,
    required this.ward,
    required this.actions,
    required this.onSignOut,
    required this.live,
    required this.pushStatus,
    required this.enablePush,
  });
  final Api api;
  final ParWard ward;
  final ParentActions actions;
  final VoidCallback onSignOut;
  final ParLiveController live;
  final dynamic pushStatus;
  final bool enablePush;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return ParListView(children: [
      // ── Prototype screenMore() nav list (:3591-3599) ──
      Text('Navigation', style: theme.textTheme.titleMedium),
      const SizedBox(height: 6),
      ..._navItems(context),
      const SizedBox(height: 20),

      // ── Preferences ──
      Text('Preferences', style: theme.textTheme.titleMedium),
      const SizedBox(height: 6),
      Card(
        child: Column(children: [
          ListTile(
            leading: const Icon(Icons.dark_mode),
            title: const Text('Theme'),
            subtitle: Text(cs.brightness == Brightness.dark ? 'Dark' : 'Light'),
            trailing: Switch(
                value: cs.brightness == Brightness.dark,
                onChanged: (_) => actions.onBlocked(
                    'Theme toggle',
                    'Theme preference is device-local only — no server endpoint '
                        'for parent theme persistence yet.')),
          ),
          ListTile(
            leading: const Icon(Icons.notifications_outlined),
            title: const Text('Push notifications'),
            subtitle: Text(enablePush ? 'On' : 'Off'),
            trailing: Switch(
                value: enablePush,
                onChanged: (_) => actions.onBlocked(
                    'Push notifications',
                    'Push toggle is not wired server-side yet — GET /notifications '
                        'is read-only for the parent role.')),
          ),
          ListTile(
            leading: const Icon(Icons.language),
            title: const Text('Language'),
            subtitle: const Text('English'),
            onTap: () => actions.onBlocked(
                'Language change',
                'Language preference is not wired server-side for the parent '
                    'role yet.')),
        ]),
      ),
      const SizedBox(height: 20),

      // ── Account ──
      Text('Account', style: theme.textTheme.titleMedium),
      const SizedBox(height: 6),
      Card(
        child: Column(children: [
          ListTile(
            leading: CircleAvatar(
                child: Text(ward.name.split(' ').first[0])),
            title: Text(ward.name),
            subtitle: Text('Parent / Guardian'),
          ),
          ListTile(
            leading: const Icon(Icons.security),
            title: const Text('Security'),
            subtitle: const Text('Change password, recovery'),
            onTap: () => actions.onBlocked(
                'Security settings',
                'Security settings are managed by the school admin — no parent '
                    'role endpoint exists yet.')),
          ListTile(
            leading: const Icon(Icons.logout),
            title: const Text('Sign out'),
            onTap: onSignOut,
          ),
        ]),
      ),
    ]);
  }

  List<Widget> _navItems(BuildContext context) {
    final theme = Theme.of(context);
    final items = <(String, IconData, String)>[
      ('Home', Icons.home_outlined, 'home'),
      ('ID Card', Icons.badge_outlined, 'idcard'),
      ('Proof Verification', Icons.verified_outlined, 'verify'),
      ('Live Bus', Icons.directions_bus_outlined, 'bus'),
      ('Corrections', Icons.report_outlined, 'correction'),
      ('Attendance', Icons.calendar_month, 'attendance'),
      ('Notices', Icons.campaign_outlined, 'notices'),
      ('Wards', Icons.group_outlined, 'wards'),
      ('Support', Icons.support_outlined, 'support'),
      ('Recognition', Icons.share_outlined, 'social'),
    ];
    return items.map((e) {
      return Card(
        margin: EdgeInsets.zero,
        child: ListTile(
          leading: Icon(e.$2, color: theme.colorScheme.primary),
          title: Text(e.$1),
          trailing: const Icon(Icons.chevron_right, size: 18),
          onTap: () => actions.onNav(e.$3),
        ),
      );
    }).toList();
  }
}
