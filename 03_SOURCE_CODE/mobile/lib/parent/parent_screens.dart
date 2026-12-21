import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../api.dart';
import '../app_theme_store.dart';
import '../core/theme/hermes_theme.dart' show HermesExt;
import '../core/perf/motion_profile.dart';
import '../core/widgets/count_up.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';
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
            ],
          ),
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
              onTap: () =>
                  act.onNav(first < 0 ? 'idcard' : steps[first].$3)),
        ],
      ),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Quick action tile — prototype `qc()` / `.quick-card t1..t3`         */
/* ------------------------------------------------------------------ */

/// Prototype `qc(screen, icon, title, sub, i)`: a 44px icon tile over the
/// title + sub. Dark keeps the tonal `t1/t2/t3` rotation (`:1103-1111`); the
/// light set is the white holographic card with a glossy accent icon tile
/// (`:1704-1706`, `:1722-1725`). PressScale + one-shot icon wiggle stay, both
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
      return ParGlassCard(
        radius: 24,
        padding: const EdgeInsets.all(18),
        onTap: onTap,
        child: content,
      );
    }
    // Dark: tonal tile with the transparent border of `.quick-card.t1..t3`.
    return PressScale(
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
    // Real own-child bus row from GET /parent/transport (P1-5 safeguard 3).
    final busRow = live.transportFor(w.id);

    // §4/§7 entrance stagger: header → hero → ward card → status tiles → quick
    // actions → list rows, 45 ms apart. PrEntrance itself asks
    // MotionProfile.stagger, so Low/Ultra/OS-reduce render instantly.
    final blocks = <Widget Function()>[
      // A5/A6 — hero on the bundle's 135° gradient (`.id-hero`: radius 24,
      // padding 20×16 `:399-403`), the prototype's violet glow (`:1771`) and
      // the holographic HUD ring (`:1419` dark / `:1845`+`:1910` light).
      () => ParHeroCard(
            child: Row(children: [
              // 72px avatar (`:409-412`), white fill in the light theme (`:1776`).
              parAvatar(context, live.fullName),
              const SizedBox(width: 16), // `.id-hero{gap:16px}` `:400`
              Expanded(
                child:
                    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  // `html[data-theme="light"] .id-hero .hero-name`
                  // (`:1775`) is 34px / w800 white with a text-shadow; the dark
                  // set keeps the base 24px / w500 (`:407`).
                  Text('Hi, ${live.firstName}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.headlineSmall?.copyWith(
                          color: onHero,
                          fontSize: Theme.of(context).brightness ==
                                  Brightness.light
                              ? 34
                              : 24,
                          height: 1.1,
                          fontWeight: Theme.of(context).brightness ==
                                  Brightness.light
                              ? FontWeight.w800
                              : FontWeight.w500)),
                  // relation now comes from the real record (`GET /parent/profile`
                  // → `relation`, backend `wardRelation()`); school still has no
                  // parent endpoint → honest empty marker, never a sample.
                  Text('${live.relation} · ${w.school}',
                      style: theme.textTheme.bodyMedium
                          ?.copyWith(color: onHero.withOpacity(.85))),
                  const SizedBox(height: 6),
                  // `.hero-meta .hm-chip` (`:724-725`) — surface-container-high
                  // chips instead of the audit's low-contrast `0x33FFFFFF`.
                  Wrap(spacing: 8, runSpacing: 6, children: [
                    parHeroChip(context, Icons.phone, live.phone, bold: true),
                    parHeroChip(context, Icons.calendar_today, w.session),
                  ]),
                  const SizedBox(height: 8),
                  parHeroTag(context, 'Verified Parent'),
                ]),
              ),
            ]),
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
      () => GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 1.18,
            children: [
              ParentQuickAction(actions: actions, nav: 'idcard', icon: Icons.badge_outlined, label: 'Student ID Card', sub: 'Front & back · QR', i: 0),
              ParentQuickAction(actions: actions, nav: 'verify', icon: Icons.verified_outlined, label: 'Proof Verification', sub: 'Review & confirm', i: 1),
              ParentQuickAction(actions: actions, nav: 'bus', icon: Icons.directions_bus_outlined, label: 'Live Bus Tracking', sub: 'ETA & route', i: 2),
              ParentQuickAction(actions: actions, nav: 'correction', icon: Icons.report_outlined, label: 'Correction Request', sub: 'Report wrong data', i: 3),
              ParentQuickAction(actions: actions, nav: 'attendance', icon: Icons.calendar_month, label: 'Ward Attendance', sub: 'This term summary', i: 4),
              ParentQuickAction(actions: actions, nav: 'notices', icon: Icons.campaign_outlined, label: 'Ward Notices', sub: 'School alerts', i: 5),
              ParentQuickAction(actions: actions, nav: 'wards', icon: Icons.group_outlined, label: 'My Wards', sub: 'Select & switch', i: 6),
              ParentQuickAction(actions: actions, nav: 'social', icon: Icons.share_outlined, label: 'Recognition', sub: 'Share achievements', i: 7),
            ],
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
              subtitle: Text('${w.school}\n${w.admission} · Roll ${w.roll}'),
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
  const ParentIdCardScreen(
      {super.key,
      required this.ward,
      required this.actions,
      this.api,
      this.liveWardId = '',
      required this.live});
  final ParWard ward;
  final ParentActions actions;
  final Api? api;
  final String liveWardId;
  final ParLiveController live;

  @override
  State<ParentIdCardScreen> createState() => _ParentIdCardScreenState();
}

class _ParentIdCardScreenState extends State<ParentIdCardScreen> {
  String _side = 'front'; // prototype state.cardSide

  ParWard get ward => widget.ward;
  ParentActions get actions => widget.actions;
  ParLiveController get live => widget.live;

  @override
  void initState() {
    super.initState();
    // Load the ward's card-payload exactly once. The route is live
    // (`parent.controller.ts:34`); when it answers with a field missing — or
    // 404s for a non-ward id — the card renders the honest `—` values (C28).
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

  /// GET /api/student/id-card/pdf?student_id=<ward> — the ward's watermarked
  /// digital copy. A live (phone-matched) ward id downloads the real PDF; a
  /// demo/preview ward id gets the honest 404 (never a fake success). QR/Copy
  /// stay hidden until the payload carries a real signed token.
  Future<void> _downloadWardPdf(BuildContext context) async {
    final api = widget.api;
    if (api == null) {
      _blockCard('Download ID-card PDF');
      return;
    }
    // Real phone-matched ward id wins; otherwise the (mock) preview ward id.
    final studentId = widget.liveWardId.isNotEmpty ? widget.liveWardId : ward.id;
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await api.studentIdCardPdfFor(studentId);
      final saved = await dl.downloadBytes(
          bytes, 'id-card-${ward.id}.pdf', 'application/pdf');
      messenger.showSnackBar(SnackBar(
          content:
              Text('Ward ID-card PDF saved (${bytes.length} bytes) → $saved')));
    } catch (e) {
      messenger.showSnackBar(SnackBar(
          content: Text(
              'Ward ID-card PDF not available: $e (a live, phone-matched ward '
              'id is required — this screen shows a design preview).')));
    }
  }

  /// "Share ID card" — the prototype's second card action (`:2414`). Shares the
  /// ward's REAL card values through the platform share sheet; a failure is
  /// surfaced, never a fake "shared" snackbar.
  Future<void> _shareCard(BuildContext context) async {
    final messenger = ScaffoldMessenger.of(context);
    final text = [
      ward.name,
      ward.className,
      if (ward.admission != kParEmpty) 'Adm ${ward.admission}',
      if (ward.school != kParEmpty) ward.school,
    ].join(' · ');
    try {
      await Share.share('$text — EdumID ID card');
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('Share failed: $e')));
    }
  }

  /// Copy the signed verification link — rendered only when the card payload
  /// carries a token, so the button always has a real effect.
  Future<void> _copyLink(BuildContext context) async {
    await Clipboard.setData(ClipboardData(text: _token));
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Verification link copied')));
  }

  // ── card-payload values (honest `—` for any field the payload omits) ───
  bool get _payloadLive =>
      live.cardPayloadResolved(ward.id) && live.cardPayloadFor(ward.id) != null;

  String _f(List<String> keys) => live.cardFieldAny(ward.id, keys);

  String get _designName => live.cardDesignName(ward.id);

  Color _designColor(ColorScheme scheme) =>
      live.cardDesignColor(ward.id) ?? scheme.primary;

  String? get _photoUrl => live.cardPhotoUrl(ward.id);

  /// The payload's signed token/verify URL when the backend returns one
  /// (`qrToken` / `verifyUrl` / `token`); honest `—` while it does not.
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
          'fields render the honest empty marker.',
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
            // No signed token is returned by GET /parent/wards/:id/card-payload
            // yet, so the Copy action is hidden instead of opening a dead
            // "no endpoint" dialog — the row still states the honest `—`.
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

  /// The 28-field print-payload table (Form Settings `show:true` only); blank
  /// values render the honest `—` (C28). Hidden when no payload is loaded.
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

  /// The prototype's `idCardBlock()` — the design card (front/back) fed by the
  /// ward's real card-payload. Any field the payload omits renders the
  /// honest `—`; a missing photo renders the honest "PHOTO MISSING" marker.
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
                      _f(['name', 'full_name']), onBand),
                  _cf(context, 'Class & Section',
                      _f(['cls', 'class', 'class_name']), onBand),
                  _cf(context, 'Roll Number',
                      _f(['rollNo', 'roll_no']), onBand),
                  Row(children: [
                    Expanded(
                        child: _cf(context, 'Admission No.',
                            _f(['admno', 'admission_no']), onBand)),
                    Expanded(
                        child: _cf(context, 'Blood Group',
                            _f(['blood', 'blood_group']), onBand)),
                  ]),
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
                  'Signed QR token (server-minted)\n${_token.isEmpty ? kParEmpty : _token}',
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
                    _f(['dob', 'date_of_birth']), onBand)),
            Expanded(
                child: _cf(context, 'Blood Group',
                    _f(['blood', 'blood_group']), onBand)),
          ]),
          Row(children: [
            Expanded(
                child: _cf(context, 'Academic Year',
                    _f(['session', 'academic_year']), onBand)),
            Expanded(
                child: _cf(context, 'Valid Till',
                    _f(['valid_till', 'validTill']), onBand)),
          ]),
          const SizedBox(height: 10),
          Text('This card is the property of ${ward.school}.',
              style: TextStyle(color: onBand.withOpacity(.7), fontSize: 9)),
        ],
      ]),
    );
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

  /// One `cf(key, value)` cell of the prototype's card.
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
  const ParentVerifyScreen(
      {super.key,
      required this.ward,
      required this.actions,
      required this.live,
      required this.api});
  final ParWard ward;
  final ParentActions actions;
  final ParLiveController live;
  final Api api;

  @override
  State<ParentVerifyScreen> createState() => _ParentVerifyScreenState();
}

class _ParentVerifyScreenState extends State<ParentVerifyScreen> {
  /// The ward's CURRENT verification state (GET /parent/wards/:id/verification
  /// — the latest `parent_verifications` row). Null until read; a never
  /// confirmed ward answers an honest `{verified:false}`.
  Map<String, dynamic>? _verif;
  bool _loading = true;
  String? _err;
  bool _busy = false;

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
  }

  /// Read the ward's real verification state. A read failure is honest: the
  /// screen shows `—` and says the state could not be read — it never claims
  /// "verified" without a server row.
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
      final v = await widget.api.parentVerification(ward.id);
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

  /// POST /parent/verify — records the parent's confirmation (who/when/what)
  /// and then refreshes the verification state from the server. The snackbar
  /// names the server-recorded time; nothing is faked on failure.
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
      final v = await widget.api.parentVerify(ward.id);
      await _loadVerification();
      if (!mounted) return;
      final at = parDate(v['verifiedAt'] ?? _verif?['verifiedAt']);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Details confirmed — recorded at $at'),
          duration: const Duration(seconds: 4)));
      // §7.4 — double-pulse success haptic (approve/confirm success).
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

  void _block(String what) {
    actions.onBlocked(
        what,
        'Proof approval (POST /api/school/proofs/:id/sign-off) is a '
            'Principal-only, client-scoped route guarded by the `proof.approve` '
            'permission — not the parent role. The parent\'s own confirmation '
            'is recorded separately via POST /api/parent/verify ("Approve '
            'details"), which does not approve the school\'s proof.');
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
      // The ward's REAL confirmation state (GET /parent/wards/:id/verification).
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
                      : (_verified ? 'Confirmed' : 'Not confirmed'),
                  tone: _verified ? PillTone.ok : PillTone.warn),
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
          ]),
        ),
      ),
      PrSectionLabel('2. Parent / guardian details'),
      Card(
        child: Column(children: [
          // The signed-in parent's own identity (real /parent/profile).
          _guard(context, 'Parent / Guardian (you)', live.fullName,
              live.fullName == kParEmpty ? '?' : live.fullName.substring(0, 1),
              live.phone, live.email, kParEmpty),
          // No endpoint returns the co-guardians → honest empty, never a
          // prototype sample guardian.
          _guard(context, 'Mother / Guardian 2', kParEmpty, '?',
              kParEmpty, kParEmpty, kParEmpty),
          _guard(context, 'Other Guardian', kParEmpty, '?',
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
                icon: Icons.visibility, onTap: () => _block('View proof'))),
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
                onTap: () => _block('Previous proof'))),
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

  /// Prototype `verifyChecklist(w)` (`parent_app_hermes.html:3931-3961`): the
  /// 8-row review checklist plus the 3-step indicator. A field the record does
  /// not return renders the honest `—` with a "Review" pill — never a fake
  /// "Verified" (the pill is driven by real record presence).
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
  const ParentBusScreen(
      {super.key,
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

  /// All of this parent's wards — drives the child switcher on the map.
  final List<ParWard> wards;
  final int selected;

  @override
  Widget build(BuildContext context) {
    // LIVE BUS TRACKING (owner request 2026-12-21): GET /transport/live/me —
    // this parent's OWN children only. The map draws nothing but real server
    // coordinates; a ward with no assignment shows "Bus assigned nahi hai".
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
  const ParentCorrectionScreen(
      {super.key,
      required this.ward,
      required this.actions,
      required this.live,
      required this.api});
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

  /// Maps a prototype category to the on-record field key the D-40 student
  /// flow uses. The backend enforces NO recognized set
  /// (CreateCorrectionDto.field is a free `@IsString()`), so the categories
  /// without a clear on-record key are sent verbatim — the wire accepts any
  /// non-empty string.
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
      // §7.4 — double-pulse success haptic on a recorded submit.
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
      // Prototype `correction-help` (:3414) — the endorsement path, spelled out.
      Center(
        child: TextButton(
          onPressed: () => showDialog<void>(
            context: context,
            builder: (_) => AlertDialog(
              title: const Text('How corrections are endorsed'),
              content: const Text(
                  '1. You submit the correction here (old value → new value).\n'
                  '2. The class teacher reviews and endorses it.\n'
                  '3. The Principal signs off.\n'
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
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Previous requests', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: widget.live.corrections.isEmpty
            ? ListTile(
                leading: const Icon(Icons.history),
                title: const Text('No previous correction requests'),
                subtitle: const Text(
                    'Requests raised for your wards appear here, live from '
                    'GET /parent/corrections.'),
              )
            : Column(children: [
                for (final r in widget.live.corrections)
                  _correctionRow(theme, r),
              ]),
      ),
    ]);
  }

  Widget _correctionRow(ThemeData theme, Map<String, dynamic> r) {
    final status = '${r['status'] ?? ''}'.toLowerCase();
    final done = status == 'accepted' ||
        status == 'approved' ||
        status == 'resolved';
    final oldV = parTxt(r['oldValue']);
    final newV = parTxt(r['newValue']);
    final note = oldV == kParEmpty && newV == kParEmpty
        ? kParEmpty
        : '$oldV → $newV';
    return ListTile(
      leading: Icon(
        done ? Icons.check_circle : Icons.schedule,
        color: done ? theme.colorScheme.primary : theme.colorScheme.tertiary,
      ),
      title: Text('${parTxt(r['id'])} · ${parTxt(r['field'])}'),
      subtitle: Text('${parDay(r['createdAt'])} · $note'),
      trailing: PrPill(parTxt(r['status'])),
    );
  }

  Widget _field(String label, String value,
      {bool readOnly = false,
      String? hint,
      int maxLines = 1,
      TextEditingController? controller}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
        readOnly: readOnly,
        maxLines: maxLines,
        controller: controller ?? TextEditingController(text: value),
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          border: const OutlineInputBorder(),
        ),
      ),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Attendance (real GET /parent/attendance)               */
/* ------------------------------------------------------------------ */

class ParentAttendanceScreen extends StatefulWidget {
  const ParentAttendanceScreen(
      {super.key,
      required this.ward,
      required this.wards,
      required this.selected,
      required this.onSelectWard,
      required this.actions,
      required this.live});
  final ParWard ward;
  final List<ParWard> wards;
  final int selected;
  final void Function(int) onSelectWard;
  final ParentActions actions;
  final ParLiveController live;

  @override
  State<ParentAttendanceScreen> createState() => _ParentAttendanceScreenState();
}

class _ParentAttendanceScreenState extends State<ParentAttendanceScreen> {
  /// `state.attMonth` — the month chip the parent picked (null = newest month).
  String? _month;

  ParWard get ward => widget.ward;

  ParAttMonth? get _cur {
    final months = ward.attMonths;
    if (months.isEmpty) return null;
    for (final m in months) {
      if (m.m == _month) return m;
    }
    return months.last;
  }

  /// Prototype `attRing(pct)` (:3698-3702): a 92px ring with the percentage
  /// and the word "present" in the middle.
  Widget _attRing(ThemeData theme, int pct) {
    final cs = theme.colorScheme;
    return SizedBox(
      width: 92,
      height: 92,
      child: Stack(alignment: Alignment.center, children: [
        SizedBox(
          width: 92,
          height: 92,
          child: CircularProgressIndicator(
            value: (pct / 100).clamp(0, 1).toDouble(),
            strokeWidth: 9,
            strokeCap: StrokeCap.round,
            backgroundColor: cs.surfaceContainerHighest,
            valueColor: AlwaysStoppedAnimation<Color>(cs.primary),
          ),
        ),
        Column(mainAxisSize: MainAxisSize.min, children: [
          CountUpText('$pct%',
              style: theme.textTheme.titleMedium
                  ?.copyWith(fontWeight: FontWeight.w700, color: cs.primary)),
          Text('present',
              style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant)),
        ]),
      ]),
    );
  }

  /// Prototype `weekBars(w)` (:3703-3710): one bar per day of the last week,
  /// 36px max height, the day letter under it.
  Widget _weekBars(ThemeData theme) {
    final wk = ward.attWeek;
    if (wk.isEmpty) return const SizedBox.shrink();
    final cs = theme.colorScheme;
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          for (final d in wk)
            Expanded(
              child: Column(children: [
                Container(
                  height: (10 + d.v * 0.36).clamp(10, 46).toDouble(),
                  margin: const EdgeInsets.symmetric(horizontal: 4),
                  decoration: BoxDecoration(
                    color: d.miss ? cs.error : cs.primary,
                    borderRadius: BorderRadius.circular(6),
                  ),
                ),
                const SizedBox(height: 4),
                Text('${d.v}%', style: TextStyle(fontSize: 9, color: cs.onSurfaceVariant)),
                Text(d.d, style: TextStyle(fontSize: 9, color: cs.onSurfaceVariant)),
              ]),
            ),
        ],
      ),
    );
  }

  Color _cellBg(ColorScheme cs, String type) => switch (type) {
        'present' => cs.primary,
        'absent' => cs.errorContainer,
        'leave' => cs.tertiaryContainer,
        'late' => cs.secondary,
        'weekend' => cs.surfaceContainerLow,
        _ => Colors.transparent,
      };

  Color _cellFg(ColorScheme cs, String type) => switch (type) {
        'present' => cs.onPrimary,
        'absent' => cs.onErrorContainer,
        'leave' => cs.onTertiaryContainer,
        'late' => cs.onSecondary,
        'weekend' => cs.outline,
        _ => Colors.transparent,
      };

  /// Prototype `.cal-dow` + `.cal-grid` + `.cal-legend` (:3720-3750).
  Widget _calendar(ThemeData theme) {
    final cs = theme.colorScheme;
    final cal = ward.calendar;
    if (cal.dayTypes.isEmpty) return const SizedBox.shrink();
    const dow = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    final cells = <Widget>[
      for (var i = 0; i < cal.startWeekday; i++) const SizedBox.shrink(),
      for (var d = 0; d < cal.dayTypes.length; d++)
        Container(
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: _cellBg(cs, cal.dayTypes[d]),
            borderRadius: BorderRadius.circular(9),
          ),
          child: Text('${d + 1}',
              style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: _cellFg(cs, cal.dayTypes[d]))),
        ),
    ];
    while (cells.length % 7 != 0) {
      cells.add(const SizedBox.shrink());
    }
    Widget mark(Color c, String label) => Row(mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 12,
            height: 12,
            decoration:
                BoxDecoration(color: c, borderRadius: BorderRadius.circular(4)),
          ),
          const SizedBox(width: 5),
          Text(label,
              style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
        ]);
    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(cal.month, style: theme.textTheme.titleSmall),
            const SizedBox(height: 6),
            LayoutBuilder(builder: (ctx, c) {
              final w = (c.maxWidth - 24) / 7;
              return Wrap(
                spacing: 4,
                runSpacing: 4,
                children: [
                  for (final d in dow)
                    SizedBox(
                      width: w,
                      child: Text(d,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                    ),
                  for (final cell in cells)
                    SizedBox(width: w, height: w, child: cell),
                ],
              );
            }),
            const SizedBox(height: 12),
            Wrap(spacing: 12, runSpacing: 6, children: [
              mark(cs.primary, 'Present'),
              mark(cs.errorContainer, 'Absent'),
              mark(cs.tertiaryContainer, 'Leave'),
              mark(cs.secondary, 'Late'),
              mark(cs.surfaceContainerLow, 'Weekend'),
            ]),
          ]),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final cur = _cur;
    final pct = cur == null || cur.working == 0
        ? 0
        : (cur.present / cur.working * 100).round();
    return ParListView(children: [
      Row(children: [
        Expanded(
            child: Text('Ward Attendance', style: theme.textTheme.titleLarge)),
        PrPill('${ward.firstName} · ${ward.session}', tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      parWardChips(context, widget.wards, widget.selected, widget.onSelectWard),
      const SizedBox(height: 8),
      Text(
          'View-only attendance of ${ward.name}, live from GET '
          '/parent/attendance — the school’s daily attendance records for '
          'your ward, grouped by month.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      if (cur == null) ...[
        PrEmpty(
          icon: Icons.calendar_month,
          title: 'No attendance records',
          sub: 'The backend returned no attendance records for this ward '
              '(honest empty — no invented marks).',
          action: PrButton('Refresh', icon: Icons.refresh, onTap: widget.live.load),
        ),
      ] else ...[
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final m in ward.attMonths)
            PrActionChip(m.m,
                filled: m.m == cur.m,
                onTap: () => setState(() => _month = m.m)),
        ]),
        const SizedBox(height: 14),
        // `.att-summary` (:3734-3742): ring + the four month counters.
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: cs.surfaceContainer,
            borderRadius: BorderRadius.circular(18),
          ),
          child: Row(children: [
            _attRing(theme, pct),
            const SizedBox(width: 16),
            Expanded(
              child: Column(children: [
                Row(children: [
                  _cell(theme, '${cur.present}', 'Present', cs.primary),
                  _cell(theme, '${cur.absent}', 'Absent', cs.error),
                ]),
                const SizedBox(height: 8),
                Row(children: [
                  _cell(theme, '${cur.leave}', 'Leave', cs.tertiary),
                  _cell(theme, '${cur.late}', 'Late', cs.secondary),
                ]),
              ]),
            ),
          ]),
        ),
        const SizedBox(height: 12),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text('Total working days: ${cur.working}',
              style: theme.textTheme.bodyMedium),
          Text('Attendance ${cur.percent}%',
              style: theme.textTheme.titleSmall
                  ?.copyWith(color: cs.primary)),
        ]),
        _weekBars(theme),
        if (ward.calendar.month == cur.m) _calendar(theme),
      ],
      const SizedBox(height: 12),
      PrButton('Refresh live attendance',
          icon: Icons.cloud_download_outlined, onTap: widget.live.load),
      const SizedBox(height: 14),
      PrBanner(
        icon: Icons.info_outline,
        child: const Text(
            'Attendance is read-only for parents; corrections go through the '
            'class teacher via the Correction Request flow.'),
      ),
    ]);
  }

  Widget _cell(ThemeData theme, String v, String k, Color c) => Expanded(
        child: Column(children: [
          CountUpText(v,
              style: theme.textTheme.headlineSmall?.copyWith(color: c)),
          Text(k, style: theme.textTheme.bodySmall),
        ]),
      );
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Notices (design preview)                               */
/* ------------------------------------------------------------------ */

class ParentNoticesScreen extends StatefulWidget {
  const ParentNoticesScreen(
      {super.key,
      required this.ward,
      required this.actions,
      required this.live,
      this.api,
      this.outcomes,
      this.wards = const [],
      this.selected = 0,
      this.onSelectWard});

  final ParWard ward;
  final ParentActions actions;
  final ParLiveController live;

  /// The parent's wards — drives the prototype's ward chips (`wardChips()`,
  /// `parent_app_hermes.html:3762`) so notices can be switched per child.
  final List<ParWard> wards;
  final int selected;
  final void Function(int)? onSelectWard;

  /// Real API client — needed for the voice-call "Replay call" affordance
  /// (clip bytes + PATCH read) and the inline clip player. Null keeps the
  /// plain list (older call sites).
  final Api? api;

  /// How each call ended this session (`missed` / `declined` / `answered`) —
  /// rendered as an honest pill on the notice row ("Missed call" after the
  /// 45 s ring timeout, owner bug 1, 2026-12-20).
  final Map<String, ParentCallOutcome>? outcomes;

  @override
  State<ParentNoticesScreen> createState() => _ParentNoticesScreenState();
}

class _ParentNoticesScreenState extends State<ParentNoticesScreen> {
  String _filter = 'All';

  /// Re-opens the full-screen incoming-call prompt for an already-read notice
  /// (owner: "we will see and listen after reading"). Accept plays the clip /
  /// speaks the notice; Decline or End just closes the prompt.
  void _replay(ParentCallNotice n) {
    final api = widget.api;
    if (api == null) return;
    Navigator.of(context).push(MaterialPageRoute<void>(
      fullscreenDialog: true,
      builder: (_) => ParentIncomingCallScreen(
        api: api,
        notice: n,
        schoolName: widget.live.schoolName,
        wardName: widget.ward.name,
        wardClass: widget.ward.className,
        // A replay is not a live call: any outcome just closes the prompt.
        onEnded: (_, __) => Navigator.of(context).maybePop(),
      ),
    ));
  }

  /// Notice detail — the notice text plus the INLINE clip player (owner bug 3:
  /// "voice message play nahi hua, download button aaya"). The clip is fetched
  /// through Api.fetchNoticeAssetBytes, which URL-encodes the assetId (the raw
  /// `uploads/<uuid>.m4a` path answers 404).
  void _openDetail(ParentCallNotice n) {
    final api = widget.api;
    final theme = Theme.of(context);
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(children: [
                Icon(
                    n.voiceCallEnabled
                        ? Icons.phone_in_talk_outlined
                        : Icons.campaign_outlined,
                    size: 20),
                const SizedBox(width: 8),
                Expanded(child: Text(n.title, style: theme.textTheme.titleMedium)),
              ]),
              const SizedBox(height: 4),
              Text('${n.scopeLabel} · ${parDate(n.createdAt)}',
                  style: theme.textTheme.bodySmall),
              const SizedBox(height: 12),
              Text(n.body, style: theme.textTheme.bodyMedium),
              if (n.hasClip && api != null) ...[
                const SizedBox(height: 14),
                ParentClipPlayer(
                  api: api,
                  assetId: n.clipAssetId!,
                  name: n.clipName ?? 'voice-note.m4a',
                  durationSec: n.clipDurationSec,
                ),
              ],
              if (n.voiceCallEnabled && api != null) ...[
                const SizedBox(height: 12),
                PrButton('Replay call', icon: Icons.call, onTap: () {
                  Navigator.of(ctx).pop();
                  _replay(n);
                }),
              ],
            ],
          ),
        ),
      ),
    );
  }

  ParentCallOutcome? _outcome(String noticeId) => widget.outcomes?[noticeId];

  String _outcomeLabel(ParentCallOutcome o) => switch (o) {
        ParentCallOutcome.missed => 'Missed call',
        ParentCallOutcome.declined => 'Declined',
        ParentCallOutcome.answered => 'Answered',
      };

  PillTone _outcomeTone(ParentCallOutcome o) => switch (o) {
        ParentCallOutcome.missed => PillTone.warn,
        ParentCallOutcome.declined => PillTone.err,
        ParentCallOutcome.answered => PillTone.ok,
      };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final w = widget.ward;
    // REAL rows from GET /parent/notices (id, title, body, createdAt,
    // targetScope, attachments, voiceCallEnabled) — never prototype samples.
    final rows = parCallNoticesFrom(widget.live.notices);
    final cats = <String>{'All', for (final n in rows) n.scopeLabel}.toList();
    final list =
        _filter == 'All' ? rows : rows.where((n) => n.scopeLabel == _filter).toList();
    return ParListView(children: [
      Row(children: [
        Expanded(child: Text('Ward Notices', style: theme.textTheme.titleLarge)),
        PrPill('${list.length} notices', tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      if (widget.wards.isNotEmpty && widget.onSelectWard != null) ...[
        parWardChips(
            context, widget.wards, widget.selected, widget.onSelectWard!),
        const SizedBox(height: 8),
      ],
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final c in cats)
          PrActionChip(c, filled: c == _filter,
              onTap: () => setState(() => _filter = c)),
      ]),
      const SizedBox(height: 12),
      if (rows.isEmpty)
        PrEmpty(
          icon: Icons.campaign_outlined,
          title: 'No notices',
          sub: 'The school has no notices for ${w.name} yet (honest empty from '
              'GET /parent/notices — no invented rows).',
          action: PrButton('Refresh', icon: Icons.refresh, onTap: widget.live.load),
        )
      else
        Card(
          child: Column(children: [
            for (final n in list)
              ListTile(
                onTap: widget.api == null ? null : () => _openDetail(n),
                leading: Icon(n.voiceCallEnabled
                    ? Icons.phone_in_talk_outlined
                    : Icons.campaign_outlined),
                title: Row(children: [
                  Expanded(child: Text(n.title)),
                  if (n.voiceCallEnabled) ...[
                    const SizedBox(width: 6),
                    const PrPill('Voice call', tone: PillTone.ok),
                  ],
                  if (_outcome(n.id) != null) ...[
                    const SizedBox(width: 6),
                    PrPill(_outcomeLabel(_outcome(n.id)!),
                        tone: _outcomeTone(_outcome(n.id)!)),
                  ],
                ]),
                subtitle: Text(
                    '${n.body}\n${n.scopeLabel} · ${parDate(n.createdAt)}'
                    '${n.voiceCallEnabled && n.hasClip ? ' · ${n.clipName}' : ''}'),
                isThreeLine: true,
                trailing: n.voiceCallEnabled && widget.api != null
                    ? TextButton.icon(
                        onPressed: () => _replay(n),
                        icon: const Icon(Icons.call, size: 16),
                        label: const Text('Replay call'),
                      )
                    : null,
              ),
          ]),
        ),
      const SizedBox(height: 12),
      PrButton('Refresh school notices',
          icon: Icons.cloud_download_outlined, onTap: widget.live.load),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: My Wards (pick-a-child, design preview)                     */
/* ------------------------------------------------------------------ */

class ParentWardsScreen extends StatefulWidget {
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
  State<ParentWardsScreen> createState() => _ParentWardsScreenState();
}

class _ParentWardsScreenState extends State<ParentWardsScreen> {
  final TextEditingController _search = TextEditingController();
  String _q = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  /// Prototype `PAR_filteredWards()` (:3809-3819): client-side filter over
  /// name / admission / roll / class / school — the same five fields.
  List<int> get _hits {
    final q = _q.trim().toLowerCase();
    if (q.isEmpty) return [for (var i = 0; i < widget.wards.length; i++) i];
    return [
      for (var i = 0; i < widget.wards.length; i++)
        if ([
          widget.wards[i].name,
          widget.wards[i].admission,
          widget.wards[i].roll,
          widget.wards[i].className,
          widget.wards[i].school,
        ].any((v) => v.toLowerCase().contains(q)))
          i,
    ];
  }

  /// `.search-box` (:1253-1262): `surfaceContainerHighest`, radius 28, 16px
  /// text, search glyph left, clear glyph right only while a query exists.
  Widget _searchBox(ThemeData theme) {
    final cs = theme.colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(28),
      ),
      child: Row(children: [
        Icon(Icons.search, size: 22, color: cs.onSurfaceVariant),
        const SizedBox(width: 10),
        Expanded(
          child: TextField(
            controller: _search,
            onChanged: (v) => setState(() => _q = v),
            style: const TextStyle(fontSize: 16),
            decoration: const InputDecoration(
              isDense: true,
              border: InputBorder.none,
              hintText: 'Search name, class or admission no.',
              contentPadding: EdgeInsets.symmetric(vertical: 14),
            ),
          ),
        ),
        if (_q.isNotEmpty)
          IconButton(
            tooltip: 'Clear search',
            onPressed: () {
              _search.clear();
              setState(() => _q = '');
            },
            icon: Icon(Icons.close, size: 20, color: cs.onSurfaceVariant),
          ),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final hits = _hits;
    return ParListView(children: [
      Row(children: [
        Expanded(child: Text('My Wards', style: theme.textTheme.titleLarge)),
        PrPill('${widget.wards.length} linked', tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      Text(
          'All wards linked to this parent login. Select a ward to open its '
          'dashboard, attendance or notices.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      _searchBox(theme),
      if (_q.isNotEmpty) const SizedBox(height: 14),
      if (hits.isEmpty)
        PrEmpty(
          icon: Icons.search,
          title: 'No wards match your search',
          sub: 'Try a name, class, admission number or school.',
          action: PrButton('Clear search', icon: Icons.refresh, onTap: () {
            _search.clear();
            setState(() => _q = '');
          }),
        )
      else
        // `.ward-grid` (:792) — two equal columns, 12px gap.
        LayoutBuilder(builder: (ctx, c) {
          final colW = (c.maxWidth - 12) / 2;
          return Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              for (final i in hits)
                SizedBox(
                  width: colW,
                  child: _wardCard(theme, widget.wards[i], i),
                ),
            ],
          );
        }),
      const SizedBox(height: 14),
      PrBanner(
        icon: Icons.info_outline,
        child: const Text(
            'Wards are resolved by phone: students in your school whose '
            'parent contact matches your registered mobile (GET /parent/wards). '
            'The ward–parent linkage is managed by the school on the student '
            'record.'),
      ),
    ]);
  }

  /// Prototype `wardCard(w, i)` (:3783-3801): avatar 44 + name + class +
  /// chevron, admission, school, three status pills (photo · proof · att%),
  /// a thin workflow progress bar with `n/6 steps`, and "Open dashboard".
  Widget _wardCard(ThemeData theme, ParWard w, int i) {
    final cs = theme.colorScheme;
    final initials = w.name
        .split(' ')
        .map((e) => e.isEmpty ? '' : e[0])
        .take(2)
        .join()
        .toUpperCase();
    final curIdx = (parIdStatusFlow.indexWhere((x) => x.s == w.idStatus) + 1)
        .clamp(0, parIdStatusFlow.length);
    final pct = (curIdx / parIdStatusFlow.length * 100).round();
    final att = w.attMonths.isEmpty ? null : w.attMonths.last;
    final attPct = att == null || att.working == 0
        ? kParEmpty
        : '${(att.present / att.working * 100).round()}%';
    Widget pill(String text, PillTone tone) =>
        ParStatusPill(text, tone: tone);
    return Material(
      color: cs.surfaceContainer,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(color: cs.outlineVariant),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: () {
          widget.onSelectWard(i);
          widget.actions.onNav('ward-dash');
        },
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                Container(
                  width: 44,
                  height: 44,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                      shape: BoxShape.circle, color: cs.primaryContainer),
                  child: Text(initials,
                      style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: cs.onPrimaryContainer)),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(w.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontSize: 14.5,
                                fontWeight: FontWeight.w700,
                                color: cs.onSurface)),
                        Text(w.className,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontSize: 12, color: cs.onSurfaceVariant)),
                      ]),
                ),
                Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
              ]),
              const SizedBox(height: 6),
              Row(children: [
                Icon(Icons.badge_outlined, size: 13, color: cs.onSurfaceVariant),
                const SizedBox(width: 5),
                Expanded(
                  child: Text(w.admission,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style:
                          TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                ),
              ]),
              if (w.school != kParEmpty)
                Text(w.school,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
              const SizedBox(height: 4),
              Wrap(spacing: 6, runSpacing: 6, children: [
                pill(w.proof.photoStatus, parStatusTone(w.proof.photoStatus)),
                pill(w.proof.status, parStatusTone(w.proof.status)),
                pill(attPct, attPct == kParEmpty ? PillTone.neutral : PillTone.ok),
              ]),
              const SizedBox(height: 8),
              PrProgress(value: pct.toDouble()),
              const SizedBox(height: 4),
              Text('$curIdx/${parIdStatusFlow.length} steps',
                  style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
              const SizedBox(height: 6),
              Row(children: [
                Icon(Icons.visibility_outlined, size: 13, color: cs.primary),
                const SizedBox(width: 5),
                Text('Open dashboard',
                    style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: cs.primary)),
              ]),
            ],
          ),
        ),
      ),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Dashboard                                              */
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
    final cs = theme.colorScheme;
    final w = wards[selected];
    final raw = parIdStatusFlow.indexWhere((x) => x.s == w.idStatus);
    final curIdx = ((raw < 0 ? 0 : raw) + 1).clamp(1, parIdStatusFlow.length);
    final pct = (curIdx / parIdStatusFlow.length * 100).round();
    return ParListView(children: [
      Row(children: [
        Expanded(
            child: Text('Ward Dashboard', style: theme.textTheme.titleLarge)),
        PrPill(w.session, tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      parWardChips(context, wards, selected, onSelectWard),
      const SizedBox(height: 14),
      // A5/A6 — the ward card on the bundle's 135° gradient (radius 28) with
      // glow; the workflow % counts up on the Full tier (§7.1).
      ParHeroCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            parPhotoBox(context, w: 56, h: 64),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(w.name,
                        style: theme.textTheme.titleMedium
                            ?.copyWith(color: Colors.white)),
                    Text('${w.className} · ${w.school}',
                        style: theme.textTheme.bodySmall
                            ?.copyWith(color: Colors.white70)),
                    Text('${w.admission} · Roll ${w.roll}',
                        style: theme.textTheme.bodySmall
                            ?.copyWith(color: Colors.white70)),
                  ]),
            ),
          ]),
          const SizedBox(height: 10),
          Wrap(spacing: 8, runSpacing: 8, children: [
            PrPill(w.proof.photoStatus, tone: PillTone.ok),
            PrPill(w.proof.studentDataStatus, tone: PillTone.ok),
            PrPill(w.proof.idStatus),
          ]),
          const SizedBox(height: 12),
          PrProgress(value: pct.toDouble()),
          const SizedBox(height: 6),
          Row(children: [
            Expanded(
              child: Text(
                  '$curIdx of ${parIdStatusFlow.length} workflow steps · linked to ${live.fullName}',
                  style: theme.textTheme.bodySmall
                      ?.copyWith(color: Colors.white70)),
            ),
            CountUpText('$pct%',
                style: theme.textTheme.titleMedium
                    ?.copyWith(color: Colors.white)),
          ]),
        ]),
      ),
      parStatusSummary(context, w, actions),
      parStatusFlow(context, w),
      parNextSteps(context, w, actions),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Quick actions', style: theme.textTheme.titleMedium),
      ),
      Wrap(spacing: 8, runSpacing: 8, children: [
        PrActionChip('Student ID Card', icon: Icons.badge_outlined,
            onTap: () => actions.onNav('idcard')),
        PrActionChip('Proof Verification', icon: Icons.verified_outlined,
            onTap: () => actions.onNav('verify')),
        PrActionChip('Live Bus Tracking', icon: Icons.directions_bus_outlined,
            onTap: () => actions.onNav('bus')),
        PrActionChip('Correction Request', icon: Icons.report_outlined,
            onTap: () => actions.onNav('correction')),
        PrActionChip('Ward Attendance', icon: Icons.calendar_month,
            onTap: () => actions.onNav('attendance')),
        PrActionChip('Ward Notices', icon: Icons.campaign_outlined,
            onTap: () => actions.onNav('notices')),
      ]),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Recent activity', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: w.activity.isEmpty
            ? ListTile(
                leading: const Icon(Icons.history),
                title: const Text('No recent activity'),
                subtitle: const Text(
                    'Activity is not returned by the parent endpoints yet — '
                    'honest empty, not a prototype mock.'),
              )
            : Column(children: [
                for (final a in w.activity)
                  ListTile(
                    leading: Icon(_actIcon(a.icon), color: cs.primary),
                    title: Text(a.title),
                    trailing: Text(a.time, style: theme.textTheme.bodySmall),
                  ),
              ]),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('Attendance trend', style: theme.textTheme.titleMedium),
            Text('Last 4 months', style: theme.textTheme.bodySmall),
          ],
        ),
      ),
      // Prototype `trendCard(w)` (:3973-3980): 4 monthly bars with the month
      // letter and the percentage, from the ward's REAL attendance records.
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (w.attTrend.isEmpty)
              Text('No attendance trend yet — no records returned for this ward.',
                  style: theme.textTheme.bodySmall)
            else
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  for (final t in w.attTrend.take(4))
                    Expanded(
                      child: Column(children: [
                        SizedBox(
                          height: 64,
                          child: Align(
                            alignment: Alignment.bottomCenter,
                            child: FractionallySizedBox(
                              heightFactor: (t.pct / 100).clamp(.04, 1),
                              child: Container(
                                margin: const EdgeInsets.symmetric(horizontal: 8),
                                decoration: BoxDecoration(
                                  color: cs.primary,
                                  borderRadius: const BorderRadius.vertical(
                                      top: Radius.circular(8)),
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(t.m.split(' ').first,
                            style: theme.textTheme.bodySmall),
                        CountUpText('${t.pct}%',
                            style: theme.textTheme.labelSmall
                                ?.copyWith(color: cs.primary)),
                      ]),
                    ),
                ],
              ),
            const SizedBox(height: 8),
            Row(children: [
              Icon(Icons.calendar_today, size: 13, color: cs.onSurfaceVariant),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                    'Read-only: attendance is outside the approved Parent scope.',
                    style: theme.textTheme.bodySmall),
              ),
            ]),
          ]),
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Details', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: PrKvTable(rows: [
            MapEntry('Student Name', w.name),
            MapEntry('Admission Number', w.admission),
            MapEntry('Class / Section', w.className),
            MapEntry('Roll Number', w.roll),
            MapEntry('Date of Birth', w.dob),
            MapEntry('Gender', w.gender),
            MapEntry('Blood Group', w.blood),
            MapEntry('Valid Till', w.validTill),
            MapEntry('Father / Guardian', w.father),
            MapEntry('Mother / Guardian', w.mother),
            MapEntry('Address', w.address),
          ]),
        ),
      ),
      const SizedBox(height: 14),
      PrBanner(
        icon: Icons.info_outline,
        child: const Text(
            'Details shown are the ones made available for review under the '
            'EdumID project — view-only; corrections go through the Correction '
            'Request flow.'),
      ),
    ]);
  }

  IconData _actIcon(String k) => switch (k) {
        'verified' => Icons.verified_outlined,
        'check' => Icons.check_circle_outline,
        'visibility' => Icons.visibility_outlined,
        'badge' => Icons.badge_outlined,
        'calendar' => Icons.calendar_today,
        'report' => Icons.report_outlined,
        _ => Icons.notifications_outlined,
      };
}

/* ------------------------------------------------------------------ */
/* Screen: Social & Recognition (design preview, C28)                  */
/* ------------------------------------------------------------------ */

class ParentSocialScreen extends StatefulWidget {
  const ParentSocialScreen(
      {super.key, required this.ward, required this.actions, required this.live});
  final ParWard ward;
  final ParentActions actions;
  final ParLiveController live;

  @override
  State<ParentSocialScreen> createState() => _ParentSocialScreenState();
}

class _ParentSocialScreenState extends State<ParentSocialScreen> {
  /// `state.socConsent` — the prototype's share-consent switch (:3518-3519).
  /// Device-local: it gates the share action, it is not a school setting.
  bool _consent = false;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final live = widget.live;
    // GET /parent/social-cards is honest-empty (no social-cards table) →
    // honest empty cards, never the prototype's invented recognition cards.
    Widget kpi(String v, String l) => Expanded(
          child: Column(children: [
            CountUpText(v,
                style: theme.textTheme.titleLarge
                    ?.copyWith(fontWeight: FontWeight.w700)),
            Text(l,
                style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
          ]),
        );
    return ParListView(children: [
      Row(children: [
        Expanded(child: Text('Recognition', style: theme.textTheme.titleLarge)),
        PrPill('Shareable', tone: PillTone.ok),
      ]),
      const SizedBox(height: 6),
      Text(
          'Celebrate your ward’s milestones and your own volunteer work, then '
          'share them — every card carries the EdumID watermark, @edumid and a '
          'QR back to the school. Cards load live from GET /parent/social-cards.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      // `.soc-kpi` (:3516): shares · estimated reach · wards.
      Container(
        padding: const EdgeInsets.symmetric(vertical: 14),
        decoration: BoxDecoration(
          color: cs.surfaceContainer,
          borderRadius: BorderRadius.circular(18),
        ),
        child: Row(children: [
          // Honest zeros — never the prototype's invented 18,200 reach.
          kpi('0', 'Shares'),
          kpi('0', 'Est. reach'),
          kpi('${live.wards.length}', 'Wards'),
        ]),
      ),
      const SizedBox(height: 12),
      PrBanner(
        icon: Icons.lock_outline,
        child: const Text(
            'C28 privacy: cards carry only a name, a role and an achievement — '
            'never a national ID, income, fee, contact or vendor-margin field. '
            'Consent is required before any share.'),
      ),
      const SizedBox(height: 12),
      Card(
        child: SwitchListTile(
          title: const Text('Share consent'),
          subtitle: const Text(
              'I agree to publish these recognition cards (name + role + '
              'achievement only).'),
          value: _consent,
          onChanged: (v) => setState(() => _consent = v),
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 16, bottom: 8),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('Recognition cards', style: theme.textTheme.titleMedium),
            Text('0', style: theme.textTheme.bodySmall),
          ],
        ),
      ),
      PrEmpty(
        icon: Icons.share_outlined,
        title: 'No recognition cards',
        sub: 'The social-cards endpoint returns honest empty '
            '(${live.socialReason}) — no cards yet, no invented rows.',
        action: PrButton('Refresh', icon: Icons.refresh, onTap: live.load),
      ),
      if (!_consent)
        Padding(
          padding: const EdgeInsets.only(top: 10),
          child: Text(
              'Sharing stays disabled until share consent is on.',
              style: theme.textTheme.bodySmall),
        ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: More (settings & account)                                   */
/* ------------------------------------------------------------------ */

class ParentMoreScreen extends StatefulWidget {
  const ParentMoreScreen({
    super.key,
    required this.api,
    required this.ward,
    required this.actions,
    required this.onSignOut,
    required this.live,
    this.pushStatus = webPushStatus,
    this.enablePush = enableWebPushAlerts,
  });
  final Api api;
  final ParWard ward;
  final ParentActions actions;
  final VoidCallback onSignOut;
  final ParLiveController live;

  /// "Call alerts (notifications)" — the platform implementation (web
  /// PushManager on web, honest `unsupported` elsewhere); tests inject fakes.
  final PushAlertsStatus Function({String school}) pushStatus;
  final Future<PushAlertsStatus> Function(Api api, {String school}) enablePush;

  @override
  State<ParentMoreScreen> createState() => _ParentMoreScreenState();
}

class _ParentMoreScreenState extends State<ParentMoreScreen> {
  /// The call-alert toggle's honest state — read without prompting, refreshed
  /// after every enable attempt so the subtitle never lies.
  late PushAlertsStatus _push = widget.pushStatus(school: widget.live.schoolName);
  bool _pushBusy = false;

  Future<void> _enableAlerts() async {
    if (_pushBusy) return;
    setState(() {
      _pushBusy = true;
      _push = const PushAlertsStatus(state: PushAlertsState.pending);
    });
    PushAlertsStatus s;
    try {
      s = await widget.enablePush(widget.api, school: widget.live.schoolName);
    } catch (e) {
      s = PushAlertsStatus(
          state: PushAlertsState.error, detail: 'Call alerts failed: $e');
    }
    if (!mounted) return;
    setState(() {
      _pushBusy = false;
      _push = s;
    });
    if (s.state != PushAlertsState.enabled && s.detail.isNotEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(s.detail)));
    }
  }

  /// A preference with no parent-scoped SERVER route. Theme is device-local
  /// (AppThemeStore — it really re-themes); biometric enrolment and language
  /// are device capabilities this build does not bundle, so they name that
  /// honestly instead of pretending to save.
  void _pref(String what) {
    widget.actions.onBlocked(
        what,
        'No parent-scoped settings route exists for this preference (PUT '
        '/api/settings/:scope and PATCH /api/auth/profile are '
        'school/platform routes). Theme is stored on THIS device '
        '(AppThemeStore) and works offline; biometric enrolment is not '
        'bundled in this build, and the language pack is English-only — '
        'so nothing was saved to your school account.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final actions = widget.actions;
    final live = widget.live;
    final api = widget.api;
    final ward = widget.ward;
    final onSignOut = widget.onSignOut;
    final onHero = Colors.white;
    Widget nav(IconData icon, String title, String sub, String navId) => ListTile(
          leading: IconMotion(
              kind: parMotionForKey(navId),
              child: Icon(icon, color: theme.colorScheme.primary)),
          title: Text(title),
          subtitle: Text(sub),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => actions.onNav(navId),
        );
    return ParListView(children: [
      Card(
        child: Column(children: [
          // A5/A6 — profile hero on the bundle gradient (radius 28, glow).
          Padding(
            padding: const EdgeInsets.all(12),
            child: ParHeroCard(
              padding: const EdgeInsets.all(16),
              child: Row(children: [
              // 72px avatar (`.id-hero .avatar`, `:409-412`) — same size as the
              // home hero, not the smaller 56px build avatar.
              parAvatar(context, live.fullName),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(live.fullName,
                          style: theme.textTheme.titleLarge
                              ?.copyWith(color: onHero)),
                      // relation is real (`GET /parent/profile` → `relation`);
                      // school still has no parent endpoint → honest `—`.
                      Text('${live.relation} · ${ward.school}',
                          style: theme.textTheme.bodyMedium
                              ?.copyWith(color: onHero.withOpacity(.85))),
                      const SizedBox(height: 6),
                      PrPill('Verified Parent', tone: PillTone.ok),
                    ]),
              ),
            ]),
            ),
          ),
          nav(Icons.badge_outlined, 'Student ID Card',
              'Front & back · QR · status', 'idcard'),
          nav(Icons.verified_outlined, 'Proof Verification',
              'Review & confirm details', 'verify'),
          nav(Icons.directions_bus_outlined, 'Live Bus Tracking',
              'ETA, route & driver', 'bus'),
          nav(Icons.notifications_outlined, 'Notifications',
              'ID card & bus updates', 'notifications'),
          nav(Icons.report_outlined, 'Correction Request',
              'Report incorrect data', 'correction'),
          nav(Icons.calendar_month, 'Ward Attendance',
              'This term summary (view-only)', 'attendance'),
          nav(Icons.campaign_outlined, 'Ward Notices',
              'School alerts & announcements', 'notices'),
          nav(Icons.group_outlined, 'My Wards', 'Select & switch ward', 'wards'),
          nav(Icons.share_outlined, 'Social & Recognition',
              'Recognition cards & Instagram reach', 'social'),
        ]),
      ),
      PrSectionLabel('Preferences'),
      Card(
        child: Column(children: [
          SwitchListTile(
            title: const Text('Notifications'),
            subtitle: const Text('Which channels and events you receive (C55)'),
            value: true,
            onChanged: (_) => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => NotificationPrefsScreen(api: api),
            )),
          ),
          // P13 "PUSH" — device-level call alerts (lock-screen / closed-app
          // ringing). Real state, three honest labels: "Not enabled · tap to
          // allow" / "Enabled on this device" / "Blocked in browser settings".
          SwitchListTile(
            title: const Text('Call alerts (notifications)'),
            subtitle: Text(
              _push.detail.isEmpty || _push.isEnabled
                  ? _push.label
                  : '${_push.label} — ${_push.detail}',
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
            ),
            value: _push.isEnabled,
            onChanged: (_pushBusy ||
                    _push.state == PushAlertsState.unsupported ||
                    _push.state == PushAlertsState.blocked)
                ? null
                : (v) => v ? _enableAlerts() : null,
          ),
          // Device-local preference (the prototype persists the theme on the
          // device, not the school account) — the switch really re-themes.
          ValueListenableBuilder<ThemeMode>(
            valueListenable: AppThemeStore.mode,
            builder: (context, mode, _) => SwitchListTile(
              title: const Text('Theme'),
              subtitle: Text(mode == ThemeMode.dark
                  ? 'Dark · Material You'
                  : 'Light · Material You'),
              value: mode == ThemeMode.dark,
              onChanged: (v) => AppThemeStore.setDark(v),
            ),
          ),
          // Auto / Full / Low / Ultra motion tier (same control as student +
          // driver). Hidden by itself when no PerfScope is mounted.
          const PerfSettingTile(),
          SwitchListTile(
            title: const Text('Biometric unlock'),
            subtitle: const Text('Face or fingerprint on this device'),
            value: false,
            onChanged: (_) => _pref('Biometric unlock'),
          ),
          ListTile(
            leading: const Icon(Icons.language),
            title: const Text('Language'),
            subtitle: const Text('English (default)'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => _pref('Language'),
          ),
        ]),
      ),
      PrSectionLabel('Account'),
      Card(
        child: Column(children: [
          ListTile(
            leading: const Icon(Icons.school),
            title: const Text('School information'),
            // schoolCode is not returned by any parent endpoint → honest '—'.
            subtitle: Text('$kParEmpty · ${ward.school}'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => _pref('School information'),
          ),
          ListTile(
            leading: const Icon(Icons.shield_outlined),
            title: const Text('Privacy & security'),
            subtitle: const Text('Sessions, permissions, data policy'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => _pref('Privacy & security'),
          ),
        ]),
      ),
      PrSectionLabel('Security & password'),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Text('Mobile (registered)', style: theme.textTheme.bodyMedium),
              Text(live.phone, style: theme.textTheme.bodyMedium),
            ]),
            const SizedBox(height: 8),
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Text('Password', style: theme.textTheme.bodyMedium),
              Text('••••••••',
                  style: theme.textTheme.bodyMedium
                      ?.copyWith(color: theme.colorScheme.outline)),
            ]),
            const SizedBox(height: 12),
            PrButton('Edit profile',
                icon: Icons.edit_outlined,
                outlined: true,
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (_) => EditProfileDialog(api: api),
                )),
            const SizedBox(height: 8),
            PrButton('Change password',
                icon: Icons.lock_reset,
                outlined: true,
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (_) => ChangePasswordDialog(api: api),
                )),
          ]),
        ),
      ),
      PrSectionLabel('Session'),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: PrButton('Log out', icon: Icons.logout, error: true,
              onTap: onSignOut),
        ),
      ),
    ]);
  }
}
