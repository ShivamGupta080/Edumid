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
                    fontWeight: FontWeight.w800,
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

/// Material You type scale — matching EdumID prototype exactly per PRS §15.1.
/// No enhancement — prototype values are UI truth.
class M3Type {
  M3Type._();

  /// Hero name = 24px (prototype .id-hero .hero-name)
  static const double heroName = 24;
  /// Hero subtitle = 14px (prototype .hero-sub)
  static const double heroSub = 14;
  /// KPI number = 24px (prototype .headline-small)
  static const double kpiNumber = 24;
  /// KPI label = 13px (prototype .label-small)
  static const double kpiLabel = 13;
  /// Stat value = 26px (prototype .stat-card .st-val)
  static const double statValue = 26;
  /// Stat label = 13px (prototype .stat-card .st-label)
  static const double statLabel = 13;
  /// Roster name = 15px (prototype .roster-item .r-name)
  static const double rosterName = 15;
  /// Roster meta = 12px (prototype .roster-item .r-meta)
  static const double rosterMeta = 12;
  /// List title = 16px (prototype .title-medium)
  static const double listTitle = 16;
  /// List sub = 13px (prototype .label-small)
  static const double listSub = 13;
  /// Section head = 16px (prototype .title-medium)
  static const double sectionHead = 16;
  /// Chip = 12px (prototype .nav-item font-size)
  static const double chip = 12;
  /// Badge = 11px (prototype .label-small)
  static const double badge = 11;
  /// Body-large = 16px (prototype .body-large)
  static const double body = 16;
  /// Body-small = 12px (prototype .body-small)
  static const double small = 12;
  /// Tiny = 11px (prototype .label-small)
  static const double tiny = 11;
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
