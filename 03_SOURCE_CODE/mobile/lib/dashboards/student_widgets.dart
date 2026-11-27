import 'package:flutter/material.dart';

import 'student_theme.dart';

/// Shared Material-You-Expressive widgets for the Student role, ported from the
/// HTML prototype (`.card`, `.chip`, `.pill`, `.id-hero`, `.quick-card`,
/// `.list-item`, `.att-ring`, `.month-chip`, …).

/// A prototype `.card` — 28px radius surface-container-low block.
class ExprCard extends StatelessWidget {
  const ExprCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.color,
    this.outlined = false,
    this.flat = false,
    this.filled = false,
    this.radius = StudentTheme.rCard,
    this.onTap,
  });

  final Widget child;
  final EdgeInsets padding;
  final Color? color;
  final bool outlined;
  final bool flat;
  final bool filled;
  final double radius;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    Color bg;
    if (outlined) {
      bg = scheme.surface;
    } else if (flat) {
      bg = scheme.surface;
    } else if (filled) {
      bg = scheme.surfaceContainerHighest;
    } else {
      bg = scheme.surfaceContainerLow;
    }
    bg = color ?? bg;
    final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(radius));
    return Container(
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(radius),
        border: outlined
            ? Border.all(color: scheme.outlineVariant)
            : (flat ? null : Border.all(color: scheme.outlineVariant.withOpacity(0.5))),
      ),
      child: Material(
        type: MaterialType.transparency,
        shape: shape,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}

/// `.id-hero` — oversized asymmetric 'cookie' banner with decorative blob.
class IdHero extends StatelessWidget {
  const IdHero({
    super.key,
    required this.name,
    required this.subtitle,
    required this.initials,
    this.chips = const <Widget>[],
    this.showVerifiedTag = true,
  });

  final String name;
  final String subtitle;
  final String initials;
  final List<Widget> chips;
  final bool showVerifiedTag;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.only(
          topLeft: const Radius.circular(StudentTheme.rHero),
          topRight: Radius.circular(StudentTheme.rHeroSm),
          bottomLeft: const Radius.circular(StudentTheme.rHero),
          bottomRight: Radius.circular(StudentTheme.rHeroSm),
        ),
        gradient: LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [scheme.primaryContainer, scheme.secondaryContainer],
        ),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(StudentTheme.rHero),
        child: Stack(
          children: [
            Positioned(
              right: -40,
              top: -40,
              child: Container(
                width: 180,
                height: 180,
                decoration: BoxDecoration(
                  color: scheme.onPrimaryContainer.withOpacity(0.06),
                  shape: BoxShape.circle,
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  Container(
                    width: 72,
                    height: 72,
                    decoration: BoxDecoration(
                      color: scheme.onPrimaryContainer,
                      shape: BoxShape.circle,
                    ),
                    alignment: Alignment.center,
                    child: Text(initials,
                        style: TextStyle(
                            fontSize: 24,
                            fontWeight: FontWeight.w600,
                            color: scheme.primaryContainer)),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(name,
                            style: TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.w500,
                                color: scheme.onPrimaryContainer)),
                        const SizedBox(height: 2),
                        Text(subtitle,
                            style: TextStyle(
                                fontSize: 14,
                                color: scheme.onPrimaryContainer.withOpacity(0.85))),
                        if (chips.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 10),
                            child: Wrap(spacing: 6, runSpacing: 6, children: chips),
                          ),
                        if (showVerifiedTag)
                          Padding(
                            padding: const EdgeInsets.only(top: 10),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 10, vertical: 3),
                              decoration: BoxDecoration(
                                color: scheme.onPrimaryContainer,
                                borderRadius:
                                    BorderRadius.circular(StudentTheme.rPill),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.verified_user,
                                      size: 14, color: scheme.primaryContainer),
                                  const SizedBox(width: 4),
                                  Text('ID Verified',
                                      style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w500,
                                          color: scheme.primaryContainer)),
                                ],
                              ),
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
    );
  }
}

/// `.hm-chip` — small pill inside the hero.
class HeroMetaChip extends StatelessWidget {
  const HeroMetaChip({super.key, required this.icon, required this.text, this.bold = false});
  final IconData icon;
  final String text;
  final bool bold;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: scheme.onPrimaryContainer.withOpacity(0.12),
        borderRadius: BorderRadius.circular(StudentTheme.rPill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: scheme.onPrimaryContainer),
          const SizedBox(width: 5),
          Text(text,
              style: TextStyle(
                  fontSize: 11,
                  fontWeight: bold ? FontWeight.w700 : FontWeight.w600,
                  color: scheme.onPrimaryContainer)),
        ],
      ),
    );
  }
}

/// `.quick-card` — 28px radius tappable action tile with tonal icon.
class QuickCard extends StatelessWidget {
  const QuickCard({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.onTap,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(StudentTheme.rCard),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: scheme.surfaceContainerLow,
          border: Border.all(color: scheme.outlineVariant),
          borderRadius: BorderRadius.circular(StudentTheme.rCard),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: scheme.primaryContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: scheme.onPrimaryContainer),
            ),
            const SizedBox(height: 10),
            Text(title,
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
            const SizedBox(height: 2),
            Text(subtitle,
                style: TextStyle(
                    fontSize: 12, color: scheme.onSurfaceVariant)),
          ],
        ),
      ),
    );
  }
}

/// `.pill` — status pill; [kind] ok / warn / bad / neutral.
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.label, this.kind = 'ok', this.dot = true});
  final String label;
  final String kind;
  final bool dot;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    Color fg;
    Color bg;
    switch (kind) {
      case 'warn':
        fg = scheme.onErrorContainer;
        bg = scheme.errorContainer;
        break;
      case 'bad':
        fg = scheme.onError;
        bg = scheme.error;
        break;
      case 'neutral':
        fg = scheme.onSurfaceVariant;
        bg = scheme.surfaceContainerHigh;
        break;
      default:
        fg = scheme.onSecondaryContainer;
        bg = scheme.secondaryContainer;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      decoration: BoxDecoration(
          color: bg, borderRadius: BorderRadius.circular(StudentTheme.rPill)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (dot) ...[
            Container(
                width: 7,
                height: 7,
                decoration: BoxDecoration(color: fg, shape: BoxShape.circle)),
            const SizedBox(width: 6),
          ],
          Text(label,
              style: TextStyle(
                  fontSize: 12, fontWeight: FontWeight.w600, color: fg)),
        ],
      ),
    );
  }
}

/// `.chip.assist` / `.month-chip` — small pill button.
class AssistChip extends StatelessWidget {
  const AssistChip({super.key, required this.label, this.icon, this.onTap, this.active = false});
  final String label;
  final IconData? icon;
  final VoidCallback? onTap;
  final bool active;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final fg = active ? scheme.onSecondaryContainer : scheme.onSurfaceVariant;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(StudentTheme.rMorph),
      child: Container(
        height: 36,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(
          color: active ? scheme.secondaryContainer : Colors.transparent,
          border: Border.all(
              color: active ? Colors.transparent : scheme.outlineVariant),
          borderRadius: BorderRadius.circular(StudentTheme.rMorph),
        ),
        alignment: Alignment.center,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 16, color: fg),
              const SizedBox(width: 6),
            ],
            Text(label,
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: fg)),
          ],
        ),
      ),
    );
  }
}

/// `.list-item` — lead tonal icon + title/sub + optional trail.
class ListItem extends StatelessWidget {
  const ListItem({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.onTap,
    this.trail,
    this.leadColor,
    this.leadOnColor,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;
  final Widget? trail;
  final Color? leadColor;
  final Color? leadOnColor;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final lead = leadColor ?? scheme.secondaryContainer;
    final leadOn = leadOnColor ?? scheme.onSecondaryContainer;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(StudentTheme.rMorph),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                  color: lead, borderRadius: BorderRadius.circular(12)),
              child: Icon(icon, color: leadOn, size: 22),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title,
                      style:
                          const TextStyle(fontSize: 16, fontWeight: FontWeight.w500)),
                  const SizedBox(height: 2),
                  Text(subtitle,
                      style: TextStyle(
                          fontSize: 13, color: scheme.onSurfaceVariant)),
                ],
              ),
            ),
            if (trail != null) trail!,
          ],
        ),
      ),
    );
  }
}

/// `.att-ring` — circular attendance progress ring.
class AttendanceRing extends StatelessWidget {
  const AttendanceRing({super.key, required this.percent, this.size = 56, this.stroke = 6});
  final double percent;
  final double size;
  final double stroke;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SizedBox(
      width: size,
      height: size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          SizedBox(
            width: size,
            height: size,
            child: CircularProgressIndicator(
              value: percent / 100,
              strokeWidth: stroke,
              strokeCap: StrokeCap.round,
              color: scheme.primary,
              backgroundColor: scheme.surfaceContainerHighest,
            ),
          ),
        ],
      ),
    );
  }
}

/// `.att-bar` — thin progress bar.
class AttBar extends StatelessWidget {
  const AttBar({super.key, required this.percent, required this.color});
  final double percent;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return ClipRRect(
      borderRadius: BorderRadius.circular(4),
      child: SizedBox(
        height: 8,
        child: LinearProgressIndicator(
          value: percent / 100,
          minHeight: 8,
          color: color,
          backgroundColor: scheme.surfaceContainerHighest,
        ),
      ),
    );
  }
}

/// `.section-head` — headline title with optional trailing assist chip.
class SectionHead extends StatelessWidget {
  const SectionHead({super.key, required this.title, this.trailing, this.onTrailing});
  final String title;
  final String? trailing;
  final VoidCallback? onTrailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(0, 4, 0, 12),
      child: Row(
        children: [
          Expanded(
            child: Text(title,
                style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w400)),
          ),
          if (trailing != null)
            AssistChip(label: trailing!, onTap: onTrailing),
        ],
      ),
    );
  }
}

/// `.kv-table` — key/value rows with dividers.
class KvTable extends StatelessWidget {
  const KvTable({super.key, required this.rows});
  final List<List<String>> rows;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Column(
      children: [
        for (var i = 0; i < rows.length; i++) ...[
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
            child: Row(
              children: [
                SizedBox(
                  width: 132,
                  child: Text(rows[i][0],
                      style: TextStyle(
                          fontSize: 14, color: scheme.onSurfaceVariant)),
                ),
                Expanded(
                  child: Text(rows[i][1],
                      textAlign: TextAlign.right,
                      style: const TextStyle(
                          fontSize: 14, fontWeight: FontWeight.w500)),
                ),
              ],
            ),
          ),
          if (i < rows.length - 1) Divider(color: scheme.outlineVariant, height: 1),
        ],
      ],
    );
  }
}

/// `.pf-row` — profile label/value row.
class ProfileRow extends StatelessWidget {
  const ProfileRow({super.key, required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final muted = value.contains('masked') ||
        value.contains('optional') ||
        value.contains('••') ||
        value.contains('authorised');
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 9),
      decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: scheme.outlineVariant))),
      child: Row(
        children: [
          Expanded(
              child: Text(label,
                  style: TextStyle(
                      fontSize: 14, color: scheme.onSurfaceVariant))),
          Expanded(
              child: Text(value,
                  textAlign: TextAlign.right,
                  style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                      color: muted ? scheme.onSurfaceVariant : scheme.onSurface))),
        ],
      ),
    );
  }
}

/// `.pf-sec-title` — numbered section heading.
class ProfileSectionTitle extends StatelessWidget {
  const ProfileSectionTitle({super.key, required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(0, 18, 0, 8),
      child: Text(text.toUpperCase(),
          style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.6,
              color: scheme.primary)),
    );
  }
}
