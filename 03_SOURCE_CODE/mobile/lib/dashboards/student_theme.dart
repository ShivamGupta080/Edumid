import 'package:flutter/material.dart';

/// EdumID Student role — Material You Expressive theme.
///
/// Tokens are lifted verbatim from the design prototype
/// `02_DESIGN/Mobile_Design/student_app_prototype.html`:
///   seed            #4F46E5  (dynamic colour seed, HCT / ColorScheme.fromSeed)
///   --expr-radius-card   28px   (cards, quick actions, stats, guardian)
///   --expr-radius-hero   40px   (identity hero / banner)
///   --expr-radius-sheet  36px
///   --expr-radius-dialog 36px
///   --expr-radius-pill   999px  (buttons, chips, FAB, status pill)
///   --expr-radius-morph  18px   (filter chips / month chips at rest)
///   --expr-radius-fab    22px
///   --font  "Roboto Flex", "Roboto", system-ui, ...
///
/// The prototype generates its palette from the seed with the official
/// @material/material-color-utilities (HCT) engine — the exact same algorithm
/// Flutter's `ColorScheme.fromSeed` uses — so seeding with #4F46E5 reproduces
/// its --md-primary / --md-primary-container / --md-surface-container-* roles.
class StudentTheme {
  StudentTheme._();

  /// Dynamic colour seed shared with the prototype controls.
  static const Color seed = Color(0xFF4F5BFF);

  // ---- Expressive shape tokens (px) ----
  static const double rCard = 28;
  static const double rHero = 40;
  static const double rHeroSm = rHero - 10; // asymmetric hero corner
  static const double rSheet = 36;
  static const double rDialog = 36;
  static const double rMorph = 18;
  static const double rFab = 22;
  static const double rPill = 999;

  /// ID-card face corner (prototype: border-radius:16px on .idcard).
  static const double rIdCard = 16;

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
          fontWeight: FontWeight.w400,
          color: scheme.onSurface,
          letterSpacing: 0,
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
          shape: const StadiumBorder(),
          minimumSize: const Size(64, 40),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
        ),
      ),
      dividerColor: scheme.outlineVariant,
      listTileTheme: ListTileThemeData(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(rMorph))),
    );
  }
}

/// Semantic status colours used by status pills that the prototype hard-codes
/// (light theme): .pill.ok / .pill.warn / .pill.bad.
class StatusColors {
  StatusColors._();

  static const Color ok = Color(0xFF166534);
  static const Color okBg = Color(0xFFDCFCE7);
  static const Color warn = Color(0xFF92400E);
  static const Color warnBg = Color(0xFFFef3C7);
  static const Color bad = Color(0xFF991B1B);
  static const Color badBg = Color(0xFFFEE2E2);
}

/// Decorative QR block drawn on the ID card (prototype uses a deterministic
/// seeded QR SVG; we mirror the same look with a CustomPainter).
class QrPattern extends StatelessWidget {
  const QrPattern({super.key, this.seedText = 'edumid', this.size = 64});
  final String seedText;
  final double size;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(painter: _QrPainter(seedText)),
    );
  }
}

class _QrPainter extends CustomPainter {
  _QrPainter(this.seed);
  final String seed;

  @override
  void paint(Canvas canvas, Size size) {
    const n = 21;
    final cell = size.width / n;
    final bg = Paint()..color = Colors.white;
    canvas.drawRect(Offset.zero & size, bg);
    final dark = Paint()..color = const Color(0xFF111318);

    // Deterministic PRNG from the seed string (FNV-1a + xorshift).
    var h = 2166136261;
    for (final code in seed.codeUnits) {
      h ^= code;
      h = (h * 16777619) & 0xFFFFFFFF;
    }
    int rnd() {
      h ^= (h << 13) & 0xFFFFFFFF;
      h ^= h >> 17;
      h ^= (h << 5) & 0xFFFFFFFF;
      return h & 0xFFFFFFFF;
    }

    void finder(int x, int y) {
      canvas.drawRect(Rect.fromLTWH(x * cell, y * cell, 7 * cell, 7 * cell), dark);
      canvas.drawRect(
          Rect.fromLTWH((x + 1) * cell, (y + 1) * cell, 5 * cell, 5 * cell), bg);
      canvas.drawRect(
          Rect.fromLTWH((x + 2) * cell, (y + 2) * cell, 3 * cell, 3 * cell), dark);
    }

    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        final isFinderArea =
            (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
        if (isFinderArea) continue;
        if (rnd() > 0x7FFFFFFF) {
          canvas.drawRect(Rect.fromLTWH(x * cell, y * cell, cell, cell), dark);
        }
      }
    }
    finder(0, 0);
    finder(n - 7, 0);
    finder(0, n - 7);
  }

  @override
  bool shouldRepaint(covariant _QrPainter oldDelegate) => oldDelegate.seed != seed;
}
