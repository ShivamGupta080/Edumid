// Hermes theme: exact palette from the prototype (HERMES light/dark overrides) + tier-aware component themes.
// Flutter >= 3.22 (surfaceContainer* fields). Flutter >= 3.27 uses CardThemeData/DialogThemeData;
// on older Flutter rename them to CardTheme/DialogTheme.
import 'package:flutter/material.dart';
import '../perf/perf_governor.dart';

const hermesDark = ColorScheme(
  brightness: Brightness.dark,
  primary: Color(0xFF4DE3FF), onPrimary: Color(0xFF00212B),
  primaryContainer: Color(0xFF0B3A52), onPrimaryContainer: Color(0xFFBFF3FF),
  secondary: Color(0xFFA78BFA), onSecondary: Color(0xFF1D0B4A),
  secondaryContainer: Color(0xFF2A1F5C), onSecondaryContainer: Color(0xFFE3D9FF),
  tertiary: Color(0xFFFF6FD8), onTertiary: Color(0xFF3A0830),
  tertiaryContainer: Color(0xFF4A1240), onTertiaryContainer: Color(0xFFFFD6F5),
  error: Color(0xFFFF6B81), onError: Color(0xFF3A0410),
  errorContainer: Color(0xFF5A1022), onErrorContainer: Color(0xFFFFD9DE),
  surface: Color(0xFF070B16), onSurface: Color(0xFFE6EFFF),
  onSurfaceVariant: Color(0xFF9FB0D0), outline: Color(0xFF5D6C91), outlineVariant: Color(0xFF1F2B4A),
  inverseSurface: Color(0xFFE6EFFF), onInverseSurface: Color(0xFF0A1020), inversePrimary: Color(0xFF00799A),
  surfaceContainerLowest: Color(0xFF03050A), surfaceContainerLow: Color(0xFF0A1020),
  surfaceContainer: Color(0xFF0D1427), surfaceContainerHigh: Color(0xFF131B33),
  surfaceContainerHighest: Color(0xFF1A2340), surfaceDim: Color(0xFF04060D),
  surfaceBright: Color(0xFF1C2646), surfaceTint: Color(0xFF4DE3FF),
);

const hermesLight = ColorScheme(
  brightness: Brightness.light,
  primary: Color(0xFF1F5BFF), onPrimary: Color(0xFFFFFFFF),
  primaryContainer: Color(0xFFDCE6FF), onPrimaryContainer: Color(0xFF001A66),
  secondary: Color(0xFF7C3AED), onSecondary: Color(0xFFFFFFFF),
  secondaryContainer: Color(0xFFEBDDFF), onSecondaryContainer: Color(0xFF2B0A5C),
  tertiary: Color(0xFFF0268A), onTertiary: Color(0xFFFFFFFF),
  tertiaryContainer: Color(0xFFFFD6E8), onTertiaryContainer: Color(0xFF4A0A2A),
  error: Color(0xFFD6143F), onError: Color(0xFFFFFFFF),
  errorContainer: Color(0xFFFFD6DE), onErrorContainer: Color(0xFF410010),
  surface: Color(0xFFFFFFFF), onSurface: Color(0xFF0B1230),
  onSurfaceVariant: Color(0xFF34406E), outline: Color(0xFF5A6699), outlineVariant: Color(0xFFC3CEFF),
  inverseSurface: Color(0xFF0B1230), onInverseSurface: Color(0xFFEAF0FF), inversePrimary: Color(0xFF9DB8FF),
  surfaceContainerLowest: Color(0xFFFFFFFF), surfaceContainerLow: Color(0xFFFFFFFF),
  surfaceContainer: Color(0xFFF1F5FF), surfaceContainerHigh: Color(0xFFE8EEFF),
  surfaceContainerHighest: Color(0xFFDDE6FF), surfaceDim: Color(0xFFD5DFF8),
  surfaceBright: Color(0xFFFFFFFF), surfaceTint: Color(0xFF1F5BFF),
);

/// Extra Hermes tokens (gradient, glass, glow, accents). Read: Theme.of(context).extension<HermesExt>()!
@immutable
class HermesExt extends ThemeExtension<HermesExt> {
  const HermesExt({required this.gradient, required this.glass, required this.glassBorder,
      required this.glow, required this.scaffoldBg});
  final List<Color> gradient;      // 3 stops, 135deg
  final Color glass, glassBorder, scaffoldBg;
  final List<BoxShadow> glow;
  static const cyan = Color(0xFF4DE3FF), violet = Color(0xFFA78BFA), pink = Color(0xFFFF6FD8), mint = Color(0xFF5EFFC4);

  LinearGradient get linear => LinearGradient(
      begin: Alignment.topLeft, end: Alignment.bottomRight, colors: gradient, stops: const [0, .53, 1]);

  static const dark = HermesExt(
    gradient: [Color(0xFF4DE3FF), Color(0xFF7B8CFF), Color(0xFFC46BFF)],
    glass: Color(0x8F0D1427), glassBorder: Color(0x2978A0FF), scaffoldBg: Color(0xFF04060D),
    glow: [BoxShadow(color: Color(0x2E4DE3FF), blurRadius: 32, offset: Offset(0, 8))]);
  static const light = HermesExt(
    gradient: [Color(0xFF0B6BFF), Color(0xFF6D4AFF), Color(0xFFC026D3)],
    glass: Color(0x9EFFFFFF), glassBorder: Color(0x29506EDC), scaffoldBg: Color(0xFFEAF0FF),
    glow: [BoxShadow(color: Color(0x243C5ADC), blurRadius: 30, offset: Offset(0, 10))]);

  @override
  HermesExt copyWith({List<Color>? gradient, Color? glass, Color? glassBorder, List<BoxShadow>? glow, Color? scaffoldBg}) =>
      HermesExt(gradient: gradient ?? this.gradient, glass: glass ?? this.glass,
          glassBorder: glassBorder ?? this.glassBorder, glow: glow ?? this.glow, scaffoldBg: scaffoldBg ?? this.scaffoldBg);
  @override
  HermesExt lerp(ThemeExtension<HermesExt>? other, double t) => other is HermesExt ? (t < .5 ? this : other) : this;
}

class _NoTransition extends PageTransitionsBuilder {
  const _NoTransition();
  @override
  Widget buildTransitions<T>(PageRoute<T> route, BuildContext context, Animation<double> a,
          Animation<double> s, Widget child) => child;
}

ThemeData buildHermesTheme(Brightness b, PerfTier tier) {
  final dark = b == Brightness.dark;
  final cs = dark ? hermesDark : hermesLight;
  final ext = dark ? HermesExt.dark : HermesExt.light;
  final flat = tier == PerfTier.ultra;
  final base = ThemeData(useMaterial3: true, colorScheme: cs, brightness: b);

  // Fonts: bundle Inter + SpaceGrotesk as static assets (no runtime download; important for slow networks).
  final t = base.textTheme.apply(fontFamily: 'Inter', bodyColor: cs.onSurface, displayColor: cs.onSurface);
  TextStyle? disp(TextStyle? s) => s?.copyWith(fontFamily: 'SpaceGrotesk', fontWeight: FontWeight.w700);

  final PageTransitionsBuilder pt = flat
      ? const _NoTransition()
      : (tier == PerfTier.full ? const ZoomPageTransitionsBuilder() : const FadeUpwardsPageTransitionsBuilder());
  final side = flat ? BorderSide(color: cs.outlineVariant) : BorderSide.none;

  return base.copyWith(
    scaffoldBackgroundColor: ext.scaffoldBg,
    extensions: [ext],
    // Keyboard focus (§7.6): a visible primary-tinted overlay on Windows / web.
    // Material 3 draws its focus ring from this colour; combined with the
    // FocusTraversalGroup in the app shells the Tab order stays visible.
    focusColor: cs.primary.withOpacity(.22),
    textTheme: t.copyWith(
        displayLarge: disp(t.displayLarge), displayMedium: disp(t.displayMedium), displaySmall: disp(t.displaySmall),
        headlineLarge: disp(t.headlineLarge), headlineMedium: disp(t.headlineMedium), headlineSmall: disp(t.headlineSmall)),
    pageTransitionsTheme: PageTransitionsTheme(builders: {for (final p in TargetPlatform.values) p: pt}),
    splashFactory: flat ? NoSplash.splashFactory : (tier == PerfTier.full ? InkSparkle.splashFactory : InkRipple.splashFactory),
    cardTheme: CardThemeData(
        color: cs.surfaceContainerLow, elevation: flat ? 0 : 1, margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24), side: side)),
    dialogTheme: DialogThemeData(
        backgroundColor: cs.surfaceContainerHigh, elevation: flat ? 0 : 6,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28), side: side)),
    bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: cs.surfaceContainerHigh, elevation: flat ? 0 : 8,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28)))),
    appBarTheme: AppBarTheme(backgroundColor: ext.scaffoldBg, elevation: 0, scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent),
    navigationBarTheme: NavigationBarThemeData(
        backgroundColor: cs.surfaceContainer, indicatorColor: cs.primaryContainer, elevation: flat ? 0 : 3),
    filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(shape: const StadiumBorder())),
  );
}
