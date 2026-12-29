import 'package:flutter/material.dart';

/// EdumID Vendor / Field-Executive role — Material You Expressive theme.
///
/// Tokens are lifted verbatim from the design prototype
/// `02_DESIGN/Mobile_Design/vendor_fe_app_prototype.html`:
///   seed            #0F766E  (dynamic colour seed, HCT / ColorScheme.fromSeed)
///   --expr-radius-card    24px  (cards, stat grid, quick actions)
///   --expr-radius-hero    28px  (identity hero / assignment band)
///   --expr-radius-sheet   28px
///   --expr-radius-dialog  28px
///   --expr-radius-morph   16px  (list items, filter chips, inputs)
///   --expr-radius-fab     18px
///   --expr-radius-pill    999px (buttons, chips, status pill)
///   --font  "Roboto Flex", "Roboto", system-ui, ...
///
/// The prototype generates its palette from the seed with the official
/// @material/material-color-utilities (HCT) engine via `themeFromSourceColor`
/// (the default TonalSpot scheme) — the exact algorithm Flutter's
/// `ColorScheme.fromSeed` uses by default — so seeding with #0F766E reproduces
/// its --md-primary / --md-primary-container / --md-surface-container-* roles.
class VendorTheme {
  VendorTheme._();

  /// Dynamic colour seed shared with the prototype controls.
  static const Color seed = Color(0xFF0F766E);

  // ---- Expressive shape tokens (px) ----
  static const double rCard = 24;
  static const double rHero = 28;
  static const double rSheet = 28;
  static const double rDialog = 28;
  static const double rMorph = 16;
  static const double rFab = 18;
  static const double rPill = 999;

  static ThemeData light() {
    final scheme = ColorScheme.fromSeed(seedColor: seed);
    final base = ThemeData(useMaterial3: true, colorScheme: scheme);

    return base.copyWith(
      scaffoldBackgroundColor: scheme.surface,
      appBarTheme: AppBarTheme(
        backgroundColor: scheme.surface,
        surfaceTintColor: Colors.transparent,
        foregroundColor: scheme.onSurface,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontSize: 22,
          fontWeight: FontWeight.w600,
          color: scheme.onSurface,
          letterSpacing: -0.1,
        ),
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        color: scheme.surfaceContainerLow,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(rCard)),
        margin: EdgeInsets.zero,
        clipBehavior: Clip.antiAlias,
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: scheme.surfaceContainer,
        indicatorColor: scheme.secondaryContainer,
        height: 76,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        iconTheme: WidgetStateProperty.resolveWith((states) => IconThemeData(
              size: 24,
              color: states.contains(WidgetState.selected)
                  ? scheme.onSecondaryContainer
                  : scheme.onSurfaceVariant,
            )),
        labelTextStyle: WidgetStateProperty.resolveWith((states) => TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w500,
              letterSpacing: 0.5,
              color: states.contains(WidgetState.selected)
                  ? scheme.onSurface
                  : scheme.onSurfaceVariant,
            )),
      ),
      chipTheme: ChipThemeData(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(rMorph)),
        side: BorderSide(color: scheme.outlineVariant),
        backgroundColor: Colors.transparent,
        labelStyle: TextStyle(
            fontSize: 13, fontWeight: FontWeight.w600, color: scheme.onSurfaceVariant),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          minimumSize: const Size(64, 48),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          minimumSize: const Size(64, 48),
          side: BorderSide(color: scheme.outline),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        ),
      ),
      dividerColor: scheme.outlineVariant,
      listTileTheme: ListTileThemeData(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(rMorph)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: scheme.surfaceContainerLowest,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(rMorph),
          borderSide: BorderSide(color: scheme.outlineVariant),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(rMorph),
          borderSide: BorderSide(color: scheme.outlineVariant),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(rMorph),
          borderSide: BorderSide(color: scheme.primary, width: 2),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      ),
    );
  }
}

/// Semantic status-pill tones mirroring the prototype's `.vf-pill.ok/.warn/.bad`
/// and `.pill.ok/.warn/.bad` classes.
enum PillTone { ok, warn, bad, neutral }

class Pill extends StatelessWidget {
  const Pill(this.label, {super.key, this.tone = PillTone.neutral, this.icon});
  final String label;
  final PillTone tone;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    Color bg;
    Color fg;
    switch (tone) {
      case PillTone.ok:
        bg = scheme.primaryContainer;
        fg = scheme.onPrimaryContainer;
        break;
      case PillTone.warn:
        bg = scheme.tertiaryContainer;
        fg = scheme.onTertiaryContainer;
        break;
      case PillTone.bad:
        bg = scheme.errorContainer;
        fg = scheme.onErrorContainer;
        break;
      case PillTone.neutral:
        bg = scheme.surfaceContainerHigh;
        fg = scheme.onSurfaceVariant;
        break;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration:
          BoxDecoration(color: bg, borderRadius: BorderRadius.circular(VendorTheme.rPill)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 13, color: fg),
            const SizedBox(width: 4),
          ],
          Text(label,
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg)),
        ],
      ),
    );
  }
}

/// `.vf-sec` — small uppercase section title in primary colour.
class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, top: 18, bottom: 8),
      child: Row(
        children: [
          Expanded(
            child: Text(
              text.toUpperCase(),
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.6,
                color: Theme.of(context).colorScheme.primary,
              ),
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

/// `.id-hero` — gradient identity hero used on home/profile.
class IdHero extends StatelessWidget {
  const IdHero({
    super.key,
    required this.initials,
    required this.name,
    required this.sub,
    this.chips = const [],
  });
  final String initials;
  final String name;
  final String sub;
  final List<IconChipData> chips;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(VendorTheme.rHero),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [scheme.primaryContainer, scheme.secondaryContainer],
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 58,
            height: 58,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: scheme.surface,
              shape: BoxShape.circle,
            ),
            child: Text(initials,
                style: TextStyle(
                    fontSize: 20, fontWeight: FontWeight.w800, color: scheme.primary)),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name,
                    style: TextStyle(
                        fontSize: 20, fontWeight: FontWeight.w800, color: scheme.onSurface)),
                const SizedBox(height: 3),
                Text(sub,
                    style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
                if (chips.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final c in chips)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: scheme.surfaceContainerHigh,
                            borderRadius: BorderRadius.circular(VendorTheme.rPill),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(c.icon, size: 12, color: scheme.onSurfaceVariant),
                              const SizedBox(width: 5),
                              Text(c.label,
                                  style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                      color: scheme.onSurface)),
                            ],
                          ),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class IconChipData {
  const IconChipData(this.icon, this.label);
  final IconData icon;
  final String label;
}

/// `.vf-stat-grid` + `.vf-stat` — a colorful-pass 3-up stat grid.
class StatGrid extends StatelessWidget {
  const StatGrid({super.key, required this.items});
  final List<StatItem> items;

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      crossAxisCount: 3,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: 0.92,
      children: [for (var i = 0; i < items.length; i++) _cell(context, items[i], i)],
    );
  }

  Widget _cell(BuildContext context, StatItem item, int index) {
    final scheme = Theme.of(context).colorScheme;
    // Colorful pass: 4n+1 primaryContainer, +2 secondaryContainer,
    // +3 tertiaryContainer, +4 surfaceContainerHigh (prototype rule).
    final bg = switch (index % 4) {
      0 => scheme.primaryContainer,
      1 => scheme.secondaryContainer,
      2 => scheme.tertiaryContainer,
      _ => scheme.surfaceContainerHigh,
    };
    final fg = switch (index % 4) {
      0 => scheme.onPrimaryContainer,
      1 => scheme.onSecondaryContainer,
      2 => scheme.onTertiaryContainer,
      _ => scheme.onSurface,
    };
    return InkWell(
      onTap: item.onTap,
      borderRadius: BorderRadius.circular(VendorTheme.rMorph),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 6),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(VendorTheme.rMorph),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(item.icon, size: 22, color: fg),
            const SizedBox(height: 8),
            Text(item.value,
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: fg)),
            const SizedBox(height: 2),
            Text(item.label,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: 11, color: fg.withOpacity(0.85))),
          ],
        ),
      ),
    );
  }
}

class StatItem {
  const StatItem(this.value, this.label, this.icon, {this.onTap});
  final String value;
  final String label;
  final IconData icon;
  final VoidCallback? onTap;
}

/// `.vf-progress` — thin rounded progress bar.
class ProgressBar extends StatelessWidget {
  const ProgressBar(this.value, {super.key});
  final double value; // 0..1

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(VendorTheme.rPill),
      child: LinearProgressIndicator(
        value: value.clamp(0.0, 1.0),
        minHeight: 6,
        backgroundColor: Theme.of(context).colorScheme.surfaceContainerHighest,
        valueColor: AlwaysStoppedAnimation(Theme.of(context).colorScheme.primary),
      ),
    );
  }
}

/// `.vf-kv` — key/value row with divider (used on school detail + profile).
class KvRow extends StatelessWidget {
  const KvRow(this.k, this.v, {super.key, this.muted = false, this.trailing});
  final String k;
  final String v;
  final bool muted;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 9),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: scheme.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(k, style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
          const Spacer(),
          if (trailing != null) ...[trailing!, const SizedBox(width: 8)],
          Flexible(
            child: Text(
              v,
              textAlign: TextAlign.right,
              style: TextStyle(
                fontSize: 14,
                fontWeight: muted ? FontWeight.w400 : FontWeight.w600,
                color: muted ? scheme.onSurfaceVariant : scheme.onSurface,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// `.search-box` — search field with leading icon + clear button.
class SearchField extends StatefulWidget {
  const SearchField({super.key, required this.hint, required this.onChanged});
  final String hint;
  final ValueChanged<String> onChanged;

  @override
  State<SearchField> createState() => _SearchFieldState();
}

class _SearchFieldState extends State<SearchField> {
  final _ctrl = TextEditingController();

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: _ctrl,
      onChanged: widget.onChanged,
      decoration: InputDecoration(
        hintText: widget.hint,
        prefixIcon: const Icon(Icons.search),
        suffixIcon: ValueListenableBuilder<TextEditingValue>(
          valueListenable: _ctrl,
          builder: (_, v, __) => v.text.isEmpty
              ? const SizedBox.shrink()
              : IconButton(
                  icon: const Icon(Icons.close, size: 18),
                  onPressed: () {
                    _ctrl.clear();
                    widget.onChanged('');
                  },
                ),
        ),
      ),
    );
  }
}

/// Filter chip row (`.vf-tabs`).
class FilterChipRow extends StatelessWidget {
  const FilterChipRow({
    super.key,
    required this.labels,
    required this.selected,
    required this.onSelected,
  });
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onSelected;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (var i = 0; i < labels.length; i++)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: ChoiceChip(
                label: Text(labels[i]),
                selected: i == selected,
                onSelected: (_) => onSelected(i),
                showCheckmark: false,
                visualDensity: VisualDensity.compact,
                backgroundColor: scheme.surfaceContainerLow,
                selectedColor: scheme.secondaryContainer,
                labelStyle: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: i == selected
                      ? scheme.onSecondaryContainer
                      : scheme.onSurfaceVariant,
                ),
                side: i == selected
                    ? BorderSide.none
                    : BorderSide(color: scheme.outlineVariant),
              ),
            ),
        ],
      ),
    );
  }
}

/// Banner shown when a screen is rendering clearly-labelled DEMO data because
/// the real backend endpoint is unreachable (task: no empty stubs).
class DemoBanner extends StatelessWidget {
  const DemoBanner({super.key, this.message = 'Demo data — backend not reachable'});
  final String message;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: scheme.tertiaryContainer,
        borderRadius: BorderRadius.circular(VendorTheme.rMorph),
      ),
      child: Row(
        children: [
          Icon(Icons.auto_awesome, size: 16, color: scheme.onTertiaryContainer),
          const SizedBox(width: 8),
          Expanded(
            child: Text(message,
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: scheme.onTertiaryContainer)),
          ),
        ],
      ),
    );
  }
}

/// `.notice-item` / `.dr-note` — notification row with a tinted icon square.
class NoteRow extends StatelessWidget {
  const NoteRow({super.key, required this.icon, this.tone = _NoteTone.neutral, this.unread = false});
  final IconData icon;
  final _NoteTone tone;
  final bool unread;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    Color bg;
    Color fg;
    switch (tone) {
      case _NoteTone.err:
        bg = scheme.errorContainer;
        fg = scheme.onErrorContainer;
        break;
      case _NoteTone.info:
        bg = scheme.tertiaryContainer;
        fg = scheme.onTertiaryContainer;
        break;
      case _NoteTone.neutral:
        bg = scheme.secondaryContainer;
        fg = scheme.onSecondaryContainer;
        break;
    }
    return Container(
      width: 38,
      height: 38,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Center(child: Icon(icon, size: 20, color: fg)),
          if (unread)
            Positioned(
              top: 4,
              right: 4,
              child: Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  color: scheme.primary,
                  shape: BoxShape.circle,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

enum _NoteTone { neutral, err, info }

/// `.vf-photo` — dashed photo placeholder / captured frame.
class PhotoFrame extends StatelessWidget {
  const PhotoFrame({super.key, this.child, this.captured = false});
  final Widget? child;
  final bool captured;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return AspectRatio(
      aspectRatio: 1,
      child: Container(
        decoration: BoxDecoration(
          color: scheme.surfaceContainer,
          borderRadius: BorderRadius.circular(VendorTheme.rCard),
          border: Border.all(
            color: captured ? Colors.transparent : scheme.outlineVariant,
            width: 1,
          ),
        ),
        child: child ??
            Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.person,
                    size: 64, color: scheme.onSurfaceVariant.withOpacity(0.6)),
                const SizedBox(height: 8),
                Text('No photo',
                    style: TextStyle(fontSize: 13, color: scheme.onSurfaceVariant)),
              ],
            ),
      ),
    );
  }
}
