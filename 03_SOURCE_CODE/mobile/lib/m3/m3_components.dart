import 'package:flutter/material.dart';

import 'm3_motion.dart';
import 'm3_theme.dart';

/// Faithful Flutter replicas of the EdumID mobile prototype's shared
/// components, using Material You tokens from [ColorScheme.fromSeed]
/// (seed `#4F46E5`). Each widget maps 1:1 to a prototype CSS class:
///
///   HeroCard   -> `.p-hero` / `.id-hero` (avatar + hero-name/sub/tag)
///   KpiTile    -> `.kpi-row .kpi-tile .kn/.kl`
///   StatCard   -> `.stat-grid .stat-card .st-ic/.st-val/.st-label`
///   SnapTile   -> `.snap-grid .snap-tile .sn-ic/.sn-val/.sn-lab`
///   StatusChip -> `.pill` (+ `.ok/.warn/.err`)
///   Badge      -> `.badge`
///   SectionCard-> `.card` / `.card.flat`
///   RosterItem -> `.roster-item` (avatar/.r-name/.r-meta)
///   ListItem   -> `.list-item` (.li-lead/.li-body/.li-trail)
///   SectionHead-> `.screen-head` / `.sec-head`
///   ScreenNumBadge -> `.scr-num` (app-bar screen-number pill, e.g. `PR1`)
///   FlipCard   -> `.flip` crossfade (front/back)
///
/// ENHANCED DESIGN: the type scale is raised ~15-20% (see [M3Type]) and the
/// surfaces are VIBRANT — the hero uses a primaryContainer->secondaryContainer
/// gradient ([M3Vibrant.heroGradient]) and stat/snap icon tiles rotate through
/// primary/secondary/tertiary containers ([M3Vibrant.container]).

/// Leading initials for an avatar (`avatarSvg` equivalent).
String m3Initials(String name) {
  final parts =
      name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
  if (parts.isEmpty) return '?';
  if (parts.length == 1) {
    return parts.first.substring(0, parts.first.length >= 2 ? 2 : 1)
        .toUpperCase();
  }
  final a = parts.first.characters.first;
  final b = parts.last.characters.first;
  return (a + b).toUpperCase();
}


/// The prototype's `.p-hero` / `.id-hero`: a rounded GRADIENT banner
/// (primaryContainer -> secondaryContainer) with a decorative circle, a
/// circular initials avatar, a 28px w500 title (hero-name, enhanced), a 16px
/// subtitle, an academic-year line, and a pill `hero-tag`.
class HeroCard extends StatelessWidget {
  const HeroCard({
    super.key,
    required this.name,
    required this.subtitle,
    this.academicYear,
    required this.tag,
    this.avatarSize = 72,
    this.radius = 24,
  });

  final String name;
  final String subtitle;
  final String? academicYear;
  final String tag;

  /// `.id-hero .avatar` / `.p-hero .avatar` are 72px (24px initials).
  final double avatarSize;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final on = cs.onPrimaryContainer;
    return M3Entrance(
      child: Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        gradient: M3Vibrant.heroGradient(cs),
        borderRadius: BorderRadius.circular(radius),
        boxShadow: M3Shadow.card(cs.shadow),
      ),
      child: Stack(
        children: [
          // `.p-hero::after` decorative circle (currentColor @ .06).
          Positioned(
            right: -40,
            top: -40,
            child: Container(
              width: 180,
              height: 180,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: on.withOpacity(0.06),
              ),
            ),
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: avatarSize,
                height: avatarSize,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: on,
                ),
                child: Text(
                  m3Initials(name),
                  style: TextStyle(
                    fontSize: avatarSize * 0.33,
                    fontWeight: FontWeight.w600,
                    color: cs.primaryContainer,
                  ),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // `.hero-name` enhanced 28px w500
                    Text(
                      name,
                      style: TextStyle(
                        fontSize: M3Type.heroName,
                        fontWeight: FontWeight.w600,
                        height: 34 / 28,
                        color: on,
                      ),
                    ),
                    // `.hero-sub` enhanced 16px opacity .85
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: M3Type.heroSub,
                        color: on.withOpacity(0.85),
                      ),
                    ),
                    if (academicYear != null) ...[
                      const SizedBox(height: 2),
                      // `.hero-sub` opacity .75
                      Text(
                        'Academic Year $academicYear',
                        style: TextStyle(
                          fontSize: M3Type.heroSub,
                          color: on.withOpacity(0.75),
                        ),
                      ),
                    ],
                    const SizedBox(height: 10),
                    // `.hero-tag` pill radius 999, enhanced 13.5px w500
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 4),
                      decoration: BoxDecoration(
                        color: on,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.verified_user,
                              size: 15, color: cs.primaryContainer),
                          const SizedBox(width: 5),
                          Text(
                            tag,
                            style: TextStyle(
                              fontSize: M3Type.chip,
                              fontWeight: FontWeight.w500,
                              color: cs.primaryContainer,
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
        ],
      ),
    ),
    );
  }
}

/// The prototype's `.kpi-row` tile: a big enhanced 28px w600 number (`.kn`,
/// onSurface) over a 14px label (`.kl`, onSurfaceVariant). [KpiRow] lays tiles
/// out in the prototype's `repeat(3,1fr)` grid with a 10px gap.
class KpiTile extends StatelessWidget {
  const KpiTile({
    super.key,
    required this.number,
    required this.label,
    this.onTap,
    this.accent,
  });

  final String number;
  final String label;
  final VoidCallback? onTap;

  /// When true the number uses the bold primary accent (vibrant).
  final bool? accent;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return M3Pressable(
      pressedScale: 0.975,
      liftOnPress: onTap != null,
      child: Material(
      elevation: 1,
      shadowColor: Colors.black.withOpacity(0.35),
      color: cs.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(24),
        side: BorderSide(color: cs.outlineVariant),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(24),
        child: Container(
          padding: const EdgeInsets.all(16),
          constraints: const BoxConstraints(minHeight: 96),
          alignment: Alignment.centerLeft,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              // `.kn` enhanced 28px w600 lh1.15
              Text(
                number,
                style: TextStyle(
                  fontSize: M3Type.kpiNumber,
                  fontWeight: FontWeight.w700,
                  height: 1.15,
                  color: (accent ?? false) ? cs.primary : cs.onSurface,
                ),
              ),
              const SizedBox(height: 2),
              // `.kl` enhanced 14px onSurfaceVariant
              Text(
                label,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: M3Type.kpiLabel,
                  color: cs.onSurfaceVariant,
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

class KpiRow extends StatelessWidget {
  const KpiRow({super.key, required this.tiles, this.columns = 3});

  final List<KpiTile> tiles;
  final int columns;

  @override
  Widget build(BuildContext context) {
    // `.kpi-row { grid-template-columns: repeat(3,1fr); gap:10px }`
    return LayoutBuilder(builder: (context, c) {
      const gap = 10.0;
      final w = (c.maxWidth - gap * (columns - 1)) / columns;
      return Wrap(
        spacing: gap,
        runSpacing: gap,
        children: [
          for (final t in tiles)
            SizedBox(width: columns == 1 ? c.maxWidth : w, child: t),
        ],
      );
    });
  }
}

/// The prototype's `.stat-grid .stat-card` — a FULLY-COLOURED container card
/// (the Colourful pass fills each card with a rotating M3 container role, not
/// just the icon tile): tone 0 primaryContainer, 1 secondaryContainer,
/// 2 tertiaryContainer, 3 surfaceContainerHigh. Value/label use the matching
/// `on-*` colour; the 40px icon tile takes the complementary tone (primary /
/// on-secondary / tertiary / primaryContainer). Radius 16 (`.stat-card`),
/// 12px icon tile (`.st-ic`), enhanced 30px w600 value + 15px label.
class StatCard extends StatelessWidget {
  const StatCard({
    super.key,
    required this.icon,
    required this.value,
    required this.label,
    this.delta,
    this.onTap,
    this.tone = 1,
  });

  final IconData icon;
  final String value;
  final String label;
  final String? delta;
  final VoidCallback? onTap;

  /// Container-tone rotation index: 0 primary / 1 secondary / 2 tertiary /
  /// 3 surface-high (mirrors the prototype's `:nth-child(4n+1..4)` cycle).
  final int tone;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = tone % 4;
    // Colourful pass: the WHOLE card is the container; text is the matching
    // on-* colour; the icon tile takes the complementary tone.
    final Color bg;
    final Color fg;
    final Color iconBg;
    final Color iconFg;
    switch (t) {
      case 0:
        bg = cs.primaryContainer;
        fg = cs.onPrimaryContainer;
        iconBg = cs.primary;
        iconFg = cs.onPrimary;
      case 1:
        bg = cs.secondaryContainer;
        fg = cs.onSecondaryContainer;
        iconBg = cs.onSecondaryContainer;
        iconFg = cs.secondaryContainer;
      case 2:
        bg = cs.tertiaryContainer;
        fg = cs.onTertiaryContainer;
        iconBg = cs.tertiary;
        iconFg = cs.onTertiary;
      default:
        bg = cs.surfaceContainerHigh;
        fg = cs.onSurface;
        iconBg = cs.primaryContainer;
        iconFg = cs.onPrimaryContainer;
    }
    return M3Pressable(
      pressedScale: 0.975,
      liftOnPress: onTap != null,
      radius: 16,
      child: Material(
        elevation: 1,
        shadowColor: Colors.black.withOpacity(0.35),
        color: bg,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 40,
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: iconBg,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon, size: 22, color: iconFg),
                ),
                const SizedBox(height: 12),
                Text(
                                  value,
                                  style: TextStyle(
                                    fontSize: M3Type.statValue,
                                    fontWeight: FontWeight.w600,
                                    height: 1.2,
                                    color: fg,
                                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  label,
                  style: TextStyle(
                    fontSize: M3Type.statLabel,
                    color: fg.withOpacity(0.8),
                  ),
                ),
                if (delta != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    delta!,
                    style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w600,
                      color: fg.withOpacity(0.85),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// `.stat-grid { repeat(2,1fr); gap:12px }` (4 columns >=600px in the web
/// prototype; phones stay at 2).
class StatGrid extends StatelessWidget {
  const StatGrid({super.key, required this.cards, this.columns = 2});

  final List<Widget> cards;
  final int columns;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, c) {
      const gap = 12.0;
      final w = (c.maxWidth - gap * (columns - 1)) / columns;
      return Wrap(
        spacing: gap,
        runSpacing: gap,
        children: [for (final card in cards) SizedBox(width: w, child: card)],
      );
    });
  }
}

/// The prototype's `.snap-grid .snap-tile`: a compact outlined tile with a
/// 42px rounded VIBRANT icon ([M3Vibrant.container]), an enhanced 19px w600
/// value and a 12.5px label, plus a trailing chevron.
class SnapTile extends StatelessWidget {
  const SnapTile({
    super.key,
    required this.icon,
    required this.value,
    required this.label,
    this.onTap,
    this.tone = 1,
  });

  final IconData icon;
  final String value;
  final String label;
  final VoidCallback? onTap;

  /// Container-tone rotation index (0 primary / 1 secondary / 2 tertiary).
  final int tone;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return M3Pressable(
      pressedScale: 0.97,
      liftOnPress: onTap != null,
      radius: 14,
      child: Material(
      elevation: 1,
      shadowColor: Colors.black.withOpacity(0.35),
      color: cs.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: cs.outlineVariant),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, tone),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon,
                    size: 22, color: M3Vibrant.onContainer(cs, tone)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      value,
                      style: TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.w700,
                        height: 1.1,
                        color: cs.onSurface,
                      ),
                    ),
                    Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: M3Type.small,
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(Icons.chevron_right,
                  size: 20, color: cs.onSurfaceVariant.withOpacity(0.7)),
            ],
          ),
        ),
      ),
      ),
    );
  }
}

/// `.snap-grid { repeat(2,1fr); gap:10px }`
class SnapGrid extends StatelessWidget {
  const SnapGrid({super.key, required this.tiles});

  final List<Widget> tiles;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, c) {
      const gap = 10.0;
      final w = (c.maxWidth - gap) / 2;
      return Wrap(
        spacing: gap,
        runSpacing: gap,
        children: [for (final t in tiles) SizedBox(width: w, child: t)],
      );
    });
  }
}

/// The prototype's `.pill` chip (radius 999, enhanced 13.5px w600, optional
/// leading dot). [PillTone] maps to `.pill` / `.pill.ok` / `.pill.warn` /
/// `.pill.err`.
enum PillTone { neutral, ok, warn, err }

class StatusChip extends StatelessWidget {
  const StatusChip(
    this.text, {
    super.key,
    this.tone = PillTone.neutral,
    this.dot = false,
    this.icon,
  });

  final String text;
  final PillTone tone;
  final bool dot;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    Color bg;
    Color fg;
    switch (tone) {
      case PillTone.ok:
        bg = cs.secondaryContainer;
        fg = cs.onSecondaryContainer;
      case PillTone.warn:
      case PillTone.err:
        bg = cs.errorContainer;
        fg = cs.onErrorContainer;
      case PillTone.neutral:
        bg = cs.secondaryContainer;
        fg = cs.onSecondaryContainer;
    }
    return Container(
      height: 32,
      padding: const EdgeInsets.symmetric(horizontal: 13),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 15, color: fg),
            const SizedBox(width: 5),
          ] else if (dot) ...[
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: fg,
              ),
            ),
            const SizedBox(width: 6),
          ],
          Text(
            text,
            style: TextStyle(
              fontSize: M3Type.chip,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.3,
              color: fg,
            ),
          ),
        ],
      ),
    );
  }
}

/// A generic pill chip (`.chip.pill`) for filter/assist chips.
class M3Chip extends StatelessWidget {
  const M3Chip(
    this.text, {
    super.key,
    this.icon,
    this.selected = false,
    this.onTap,
    this.color,
  });

  final String text;
  final IconData? icon;
  final bool selected;
  final VoidCallback? onTap;

  /// Optional tint override (e.g. tertiaryContainer for a vibrant assist chip).
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final bg = color ??
        (selected ? cs.secondaryContainer : cs.surfaceContainerLow);
    final fg = color != null
        ? cs.onTertiaryContainer
        : (selected ? cs.onSecondaryContainer : cs.onSurfaceVariant);
    return Material(
      color: bg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: selected || color != null
            ? BorderSide.none
            : BorderSide(color: cs.outlineVariant),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: Container(
          height: 34,
          padding: const EdgeInsets.symmetric(horizontal: 13),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 18, color: fg),
                const SizedBox(width: 6),
              ],
              Text(
                text,
                style: TextStyle(
                    fontSize: M3Type.chip, fontWeight: FontWeight.w500, color: fg),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The prototype's `.badge`: a 20px error pill (min-width 20, enhanced 12.5px
/// w700).
class M3Badge extends StatelessWidget {
  const M3Badge(this.text, {super.key, this.color});

  final String text;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final bg = color ?? cs.error;
    final fg = color == null ? cs.onError : cs.surface;
    return Container(
      constraints: const BoxConstraints(minWidth: 20),
      height: 20,
      padding: const EdgeInsets.symmetric(horizontal: 6),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(
        text,
        style: TextStyle(
          fontSize: M3Type.badge,
          fontWeight: FontWeight.w700,
          height: 1,
          color: fg,
        ),
      ),
    );
  }
}

/// The prototype's `.card` (surfaceContainerLow, radius 24 = `--expr-radius-card`)
/// and its `.flat` variant (surface, no shadow). Used as a section container.
class SectionCard extends StatelessWidget {
  const SectionCard({
    super.key,
    required this.children,
    this.flat = true,
    this.padding = EdgeInsets.zero,
    this.radius = 24,
  });

  final List<Widget> children;
  final bool flat;

  /// `.card` padding is 16; `.card.flat` list containers use 0 (rows carry
  /// their own 12/16 padding).
  final EdgeInsetsGeometry padding;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      decoration: BoxDecoration(
        color: flat ? cs.surface : cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(radius),
        boxShadow: flat ? null : M3Shadow.card(cs.shadow),
      ),
      child: Padding(padding: padding, child: Column(children: children)),
    );
  }
}

/// The prototype's `.roster-item`: a 48px circular VIBRANT initials avatar,
/// an enhanced 17px w500 name, an enhanced 13.5px onSurfaceVariant meta line,
/// and a trailing status dot + chevron. The meta line is rich
/// (`ADM · class · guardian`).
class RosterItem extends StatelessWidget {
  const RosterItem({
    super.key,
    required this.name,
    required this.meta,
    this.status,
    this.onTap,
    this.trailing,
    this.tone = 1,
  });

  final String name;
  final String meta;

  /// Optional trailing status label rendered as a colored dot + text.
  final String? status;
  final VoidCallback? onTap;
  final Widget? trailing;

  /// Avatar container-tone rotation index.
  final int tone;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(color: cs.outlineVariant),
            ),
          ),
          child: Row(
                      children: [
                        Container(
                          width: 44,
                          height: 44,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: M3Vibrant.container(cs, tone),
                          ),
                          child: Text(
                            m3Initials(name),
                            style: TextStyle(
                              fontSize: M3Type.rosterName, // 15px matches prototype
                              fontWeight: FontWeight.w500, // matches prototype
                              color: M3Vibrant.onContainer(cs, tone),
                            ),
                          ),
                        ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      name,
                      style: TextStyle(
                        fontSize: M3Type.rosterName,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      meta,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: M3Type.rosterMeta,
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              if (status != null) ...[
                const SizedBox(width: 8),
                _statusDot(context, status!),
              ],
              const SizedBox(width: 8),
              Icon(Icons.chevron_right,
                  size: 20, color: cs.onSurfaceVariant),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statusDot(BuildContext context, String s) {
    final cs = Theme.of(context).colorScheme;
    final active = s.toLowerCase() == 'active';
    final color = active ? Colors.green.shade600 : cs.onSurfaceVariant;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(shape: BoxShape.circle, color: color),
        ),
        const SizedBox(width: 4),
        Text(
          s,
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
      ],
    );
  }
}

/// The prototype's `.list-item` row: a 44px rounded `.li-lead` VIBRANT icon
/// tile, `.li-body` (enhanced 18px w500 title + 15px sub) and `.li-trail`
/// (`.badge` count + chevron).
class M3ListItem extends StatelessWidget {
  const M3ListItem({
    super.key,
    required this.title,
    required this.subtitle,
    required this.icon,
    this.badge,
    this.onTap,
    this.trailing,
    this.tone = 1,
    this.iconColor,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final String? badge;
  final VoidCallback? onTap;
  final Widget? trailing;

  /// Icon-tile container-tone rotation index.
  final int tone;

  /// Explicit icon foreground override (e.g. for a filled accent tile).
  final Color? iconColor;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, tone),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon,
                    size: 23,
                    color: iconColor ?? M3Vibrant.onContainer(cs, tone)),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        height: 24 / 18,
                        color: cs.onSurface,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: M3Type.listSub,
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              if (badge != null) ...[
                M3Badge(badge!),
                const SizedBox(width: 6),
              ],
              if (trailing != null) trailing!,
              Icon(Icons.chevron_right,
                  size: 20, color: cs.onSurfaceVariant),
            ],
          ),
        ),
      ),
    );
  }
}

/// `.screen-head` / `.sec-head`: a baseline row with an enhanced 18px title
/// and an optional trailing chip/button.
class SectionHead extends StatelessWidget {
  const SectionHead(this.title, {super.key, this.trailing, this.marginTop = 22});

  final String title;
  final Widget? trailing;
  final double marginTop;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: EdgeInsets.only(top: marginTop, bottom: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: [
          Expanded(
            child: Text(
              title,
              style: TextStyle(
                fontSize: M3Type.sectionHead,
                fontWeight: FontWeight.w600,
                color: cs.onSurface,
              ),
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

/// The app-bar `.scr-num` pill (e.g. `PR1`): primaryContainer bg /
/// onPrimaryContainer text, radius 999, 11px w800.
class ScreenNumBadge extends StatelessWidget {
  const ScreenNumBadge(this.label, {super.key});

  final String label;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      constraints: const BoxConstraints(minWidth: 22),
      height: 18,
      padding: const EdgeInsets.symmetric(horizontal: 7),
      margin: const EdgeInsets.only(right: 8),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: cs.primaryContainer,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.4,
          height: 1,
          color: cs.onPrimaryContainer,
        ),
      ),
    );
  }
}

/// The prototype's `.flip` crossfade card (front/back). Used on the ID-card /
/// hero previews on home.
class FlipCard extends StatefulWidget {
  const FlipCard({
    super.key,
    required this.front,
    required this.back,
    this.height = 180,
    this.duration = const Duration(milliseconds: 400),
  });

  final Widget front;
  final Widget back;
  final double height;
  final Duration duration;

  @override
  State<FlipCard> createState() => _FlipCardState();
}

class _FlipCardState extends State<FlipCard> {
  bool _showBack = false;

  void _toggle() => setState(() => _showBack = !_showBack);

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: _toggle,
      child: Stack(
        children: [
          AnimatedOpacity(
            opacity: _showBack ? 0.0 : 1.0,
            duration: widget.duration,
            child: IgnorePointer(
              ignoring: _showBack,
              child: SizedBox(
                  width: double.infinity,
                  height: widget.height,
                  child: widget.front),
            ),
          ),
          AnimatedOpacity(
            opacity: _showBack ? 1.0 : 0.0,
            duration: widget.duration,
            child: IgnorePointer(
              ignoring: !_showBack,
              child: SizedBox(
                  width: double.infinity,
                  height: widget.height,
                  child: widget.back),
            ),
          ),
        ],
      ),
    );
  }
}
