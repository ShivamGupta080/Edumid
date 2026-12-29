import 'package:flutter/material.dart';

/// Material You theme shared by the school-role apps (Principal / Vice
/// Principal / Super Principal).
///
/// The EdumID mobile prototypes use `material_color_utilities.js` — the exact
/// same tonal-spot algorithm as Flutter's [ColorScheme.fromSeed] — with the
/// app-prototype brand seed `#4F5BFF` (EdumID-App-Prototype.html). So seeding
/// here reproduces the prototype's `--md-*` tokens 1:1.
///
/// ENHANCED DESIGN: the contract asks for a BIGGER type scale (~15-20% up
/// from the prototype's 24/14/12) and VIBRANT surfaces (hero = gradient,
/// stat/snap icon tiles rotate through primary/secondary/tertiary containers,
/// bold primary/tertiary accents). The tokens live in [M3Type] and [M3Vibrant]
/// so the component kit reads one source of truth.
class M3Theme {
  M3Theme._();

  /// Approved EdumID app-prototype seed (EdumID-App-Prototype.html `--md-source`
  /// / seedColor). Same tonal-spot algorithm → 1:1 token match.
  static const int edumidSeed = 0xFF4F5BFF;

  static ThemeData fromSeed({int seed = edumidSeed}) {
    final scheme = ColorScheme.fromSeed(seedColor: Color(seed));
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      fontFamily: 'RobotoFlex',
      scaffoldBackgroundColor: scheme.surface,
      appBarTheme: AppBarTheme(
        backgroundColor: scheme.surface,
        foregroundColor: scheme.onSurface,
        elevation: 0,
        scrolledUnderElevation: 0,
        titleTextStyle: TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.w500,
          color: scheme.onSurface,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: scheme.surfaceContainer,
        indicatorColor: scheme.secondaryContainer,
        elevation: 0,
        height: 80,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w500,
            letterSpacing: 0.5,
            color: selected ? scheme.onSurface : scheme.onSurfaceVariant,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(
            color: selected
                ? scheme.onSecondaryContainer
                : scheme.onSurfaceVariant,
          );
        }),
      ),
      chipTheme: ChipThemeData(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        side: BorderSide(color: scheme.outlineVariant),
        backgroundColor: scheme.surfaceContainerLow,
        labelStyle: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w500,
          color: scheme.onSurfaceVariant,
        ),
      ),
      cardTheme: CardThemeData(
        color: scheme.surfaceContainerLow,
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        margin: EdgeInsets.zero,
      ),
    );
  }
}

/// The ENHANCED type scale (contract: bigger fonts ~15-20% vs the prototype).
///
/// Prototype reference -> enhanced:
///   hero-name 24 -> 28, hero-sub 14 -> 16, kpi .kn 24 -> 28, .kl 12 -> 14,
///   stat value 26 -> 30, stat label 13 -> 15, roster name 15 -> 17,
///   roster meta 12 -> 13.5, list title 16 -> 18, list sub 13 -> 15,
///   section head 16 -> 18, chip 12 -> 13.5, badge 11 -> 12.5.
class M3Type {
  M3Type._();

  static const double heroName = 31;
  static const double heroSub = 16;
  static const double kpiNumber = 26;
  static const double kpiLabel = 13;
  static const double statValue = 30;
  static const double statLabel = 15;
  static const double rosterName = 17;
  static const double rosterMeta = 13.5;
  static const double listTitle = 18;
  static const double listSub = 15;
  static const double sectionHead = 18;
  static const double chip = 13.5;
  static const double badge = 12.5;
  static const double body = 14.5;
  static const double small = 12.5;
  static const double tiny = 11.5;
}

/// VIBRANT colour helpers (contract: richer container tones, bold accents).
///
/// - [heroGradient]  -> primaryContainer -> secondaryContainer gradient
/// - [container]     -> primary/secondary/tertiary container rotation
/// - [onContainer]   -> matching on-* colour for [container]
/// - [accent]        -> bold primary / tertiary accent alternation
class M3Vibrant {
  M3Vibrant._();

  /// Hero banner: primaryContainer -> secondaryContainer (left-to-right).
  static LinearGradient heroGradient(ColorScheme cs) => LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [cs.primaryContainer, cs.secondaryContainer],
      );

  /// Rotating icon-tile container colour (primary/secondary/tertiary).
  static Color container(ColorScheme cs, int i) {
    switch (i % 3) {
      case 0:
        return cs.primaryContainer;
      case 1:
        return cs.secondaryContainer;
      default:
        return cs.tertiaryContainer;
    }
  }

  /// Matching on-container colour for [M3Vibrant.container].
  static Color onContainer(ColorScheme cs, int i) {
    switch (i % 3) {
      case 0:
        return cs.onPrimaryContainer;
      case 1:
        return cs.onSecondaryContainer;
      default:
        return cs.onTertiaryContainer;
    }
  }

  /// Bold accent alternation (primary / tertiary) for deltas, values.
  static Color accent(ColorScheme cs, int i) =>
      i % 2 == 0 ? cs.primary : cs.tertiary;
}
