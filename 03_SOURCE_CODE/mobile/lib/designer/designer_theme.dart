import 'package:flutter/material.dart';

/// EdumID Designer / Pre-Press role — Material You Expressive theme tokens.
///
/// Tokens are lifted verbatim from the design prototype
/// `02_DESIGN/Mobile_Design/designer_app_prototype.html`:
///   seed            #0F766E  (D_state.seed; HCT / ColorScheme.fromSeed)
///   --expr-radius-card    24px  (cards, stat grid, quick actions)
///   --expr-radius-hero    28px  (identity hero)
///   --expr-radius-morph   16px  (list items, filter chips, inputs)
///   --expr-radius-pill    999px (buttons, chips, status pill)
///
/// The prototype generates its palette from the seed with the official
/// @material/material-color-utilities (HCT) engine via `themeFromSourceColor`
/// (the default TonalSpot scheme) — the exact algorithm Flutter's
/// `ColorScheme.fromSeed` uses by default — so seeding with #0F766E reproduces
/// its --md-primary / --md-primary-container / --md-surface-container-* roles.
class DesignerTheme {
  DesignerTheme._();

  /// Dynamic colour seed shared with the prototype (D_state.seed).
  static const Color seed = Color(0xFF0F766E);

  // ---- Expressive shape tokens (px) ----
  static const double rCard = 24;
  static const double rHero = 28;
  static const double rMorph = 16;
  static const double rPill = 999;
}
