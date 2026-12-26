// GENERATED PORT of the owner's hermes_animations.dart for Flutter 3.24.5.
// Only change: Color.withValues(alpha: x) -> Color.withOpacity(x) (withValues needs Flutter 3.27+).
// See HERMES_ANIMATIONS.md for where each effect is used.
// Hermes teacher app: Flutter versions of the HTML animations.
// Flutter SDK only (3.27+). See HERMES_ANIMATIONS.md for where each is used.
import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

const hmEase = Cubic(.2, .8, .2, 1);
const hmSpring = Cubic(.34, 1.56, .64, 1);
const hmScreenEase = Cubic(.22, .9, .36, 1);
const hmColors = [Color(0xFF4DE3FF), Color(0xFF7C3AED), Color(0xFFF0268A), Color(0xFFFFB020), Color(0xFF5EFFC4), Color(0xFF1F5BFF)];

bool hmReduced(BuildContext c) => MediaQuery.maybeOf(c)?.disableAnimations ?? false;

/// Piecewise keyframes: stops maps 0..1 to a value, like CSS @keyframes.
double hmKey(double t, Map<double, double> stops) {
  final k = stops.keys.toList()..sort();
  if (t <= k.first) return stops[k.first]!;
  for (var i = 1; i < k.length; i++) {
    if (t <= k[i]) {
      final p = Curves.easeInOut.transform((t - k[i - 1]) / (k[i] - k[i - 1]));
      return stops[k[i - 1]]! + (stops[k[i]]! - stops[k[i - 1]]!) * p;
    }
  }
  return stops[k.last]!;
}

/// Base for every infinite animation. t runs 0..1.
class HmLoop extends StatefulWidget {
  const HmLoop({super.key, required this.duration, required this.builder, this.child, this.reverse = false});
  final Duration duration;
  final bool reverse;
  final Widget? child;
  final Widget Function(BuildContext, double, Widget?) builder;
  @override
  State<HmLoop> createState() => _HmLoopState();
}

class _HmLoopState extends State<HmLoop> with SingleTickerProviderStateMixin {
  late final AnimationController c = AnimationController(vsync: this, duration: widget.duration);
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    hmReduced(context) ? c.stop() : c.repeat(reverse: widget.reverse);
  }

  @override
  void dispose() {
    c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      AnimatedBuilder(animation: c, child: widget.child, builder: (ctx, ch) => widget.builder(ctx, c.value, ch));
}

/// Base for one-shot animations, with optional delay.
class HmOnce extends StatefulWidget {
  const HmOnce({super.key, required this.duration, required this.builder, this.child, this.delay = Duration.zero, this.curve = hmEase});
  final Duration duration, delay;
  final Curve curve;
  final Widget? child;
  final Widget Function(BuildContext, double, Widget?) builder;
  @override
  State<HmOnce> createState() => _HmOnceState();
}

class _HmOnceState extends State<HmOnce> with SingleTickerProviderStateMixin {
  late final AnimationController c = AnimationController(vsync: this, duration: widget.duration);
  Timer? timer;
  @override
  void initState() {
    super.initState();
    timer = Timer(widget.delay, () {
      if (!mounted) return;
      hmReduced(context) ? c.value = 1 : c.forward();
    });
  }

  @override
  void dispose() {
    timer?.cancel();
    c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
      animation: c, child: widget.child, builder: (ctx, ch) => widget.builder(ctx, widget.curve.transform(c.value), ch));
}

/// screenIn, rise, exprRise, hmRise, hmScreen, hmSpring, hmSheet, hsPop.
class HmEntrance extends StatelessWidget {
  const HmEntrance({super.key, required this.child, this.dy = 14, this.from = .985, this.index = 0,
      this.duration = const Duration(milliseconds: 550), this.curve = hmEase});
  final Widget child;
  final double dy, from;
  final int index;
  final Duration duration;
  final Curve curve;
  @override
  Widget build(BuildContext context) => HmOnce(
        duration: duration,
        curve: curve,
        delay: Duration(milliseconds: 90 * math.min(index, 8)),
        child: child,
        builder: (_, t, ch) => Opacity(
          opacity: t.clamp(0.0, 1.0),
          child: Transform.translate(offset: Offset(0, dy * (1 - t)), child: Transform.scale(scale: from + (1 - from) * t, child: ch)),
        ),
      );
}

/// Page change (hmScreen): use as pageBuilder route.
Route<T> hmRoute<T>(Widget page) => PageRouteBuilder<T>(
      transitionDuration: const Duration(milliseconds: 600),
      pageBuilder: (_, __, ___) => page,
      transitionsBuilder: (_, a, __, child) {
        final c = CurvedAnimation(parent: a, curve: hmEase);
        return FadeTransition(opacity: c, child: SlideTransition(position: Tween(begin: const Offset(0, .04), end: Offset.zero).animate(c), child: child));
      },
    );

enum HmIcon { float, stamp, shake, sway, pulse, drive, spin, wiggle, pop, bob, wave }

/// Icon motions: hmIcFloat ... hmIcPop, hmBob, hmxWave.
class HmIconMotion extends StatelessWidget {
  const HmIconMotion({super.key, required this.type, required this.child});
  final HmIcon type;
  final Widget child;

  static const _ms = {HmIcon.float: 3600, HmIcon.stamp: 3400, HmIcon.shake: 4000, HmIcon.sway: 3600, HmIcon.pulse: 2400,
    HmIcon.drive: 4200, HmIcon.spin: 5000, HmIcon.wiggle: 700, HmIcon.pop: 2800, HmIcon.bob: 4000, HmIcon.wave: 2600};

  @override
  Widget build(BuildContext context) => HmLoop(
        duration: Duration(milliseconds: _ms[type]!),
        child: child,
        builder: (_, t, ch) {
          var x = 0.0, y = 0.0, deg = 0.0, s = 1.0;
          final wave = math.sin(t * math.pi);
          switch (type) {
            case HmIcon.float: y = -3 * wave;
            case HmIcon.stamp:
              s = hmKey(t, {0: 1, .68: 1, .78: 1.32, .88: .92, .94: 1.04, 1: 1});
              deg = hmKey(t, {0: 0, .68: 0, .78: -10, .88: 0, 1: 0});
            case HmIcon.shake: deg = hmKey(t, {0: 0, .78: 0, .82: -16, .86: 14, .90: -10, .94: 7, 1: 0});
            case HmIcon.sway:
              deg = -9 * math.cos(t * 2 * math.pi);
              y = -2 * wave;
            case HmIcon.pulse: s = 1 + .18 * wave;
            case HmIcon.drive: x = 24 * hmKey(t, {0: -1.35, .25: 0, .78: 0, 1: 1.35});
            case HmIcon.spin: deg = 360 * t;
            case HmIcon.wiggle:
              deg = hmKey(t, {0: 0, .25: -14, .5: 12, .75: -6, 1: 0});
              s = hmKey(t, {0: 1, .25: 1.1, .5: 1.1, 1: 1});
            case HmIcon.pop:
              s = 1 + .14 * wave;
              y = -wave;
            case HmIcon.bob:
              y = -4 * wave;
              deg = -4 * wave;
            case HmIcon.wave: deg = hmKey(t, {0: 0, .1: 18, .2: -9, .3: 18, .4: -9, .5: 0, 1: 0});
          }
          return Transform.translate(offset: Offset(x, y), child: Transform.rotate(angle: deg * math.pi / 180, child: Transform.scale(scale: s, child: ch)));
        },
      );
}

/// hmBlink, hmxDot.
class HmBlink extends StatelessWidget {
  const HmBlink({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => HmLoop(
      duration: const Duration(milliseconds: 1800),
      child: child,
      builder: (_, t, ch) {
        final w = math.sin(t * math.pi);
        return Opacity(opacity: 1 - .65 * w, child: Transform.scale(scale: 1 - .3 * w, child: ch));
      });
}

/// hmPulse, hmPulseRing, hmPulseRing2, hmLive, hsRing, hmxFab, hmxStep.
class HmPulseRing extends StatelessWidget {
  const HmPulseRing({super.key, required this.child, this.color = const Color(0xFF22D3EE), this.spread = 26,
      this.radius = 999, this.duration = const Duration(milliseconds: 2600)});
  final Widget child;
  final Color color;
  final double spread, radius;
  final Duration duration;
  @override
  Widget build(BuildContext context) => HmLoop(
      duration: duration,
      child: child,
      builder: (_, t, ch) => DecoratedBox(
          decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(radius),
              boxShadow: [BoxShadow(color: color.withOpacity(.6 * (1 - t)), spreadRadius: spread * t)]),
          child: ch));
}

/// hmFlow, hmFlow2, hmBar, hmMesh, hmxFlow, hmxMesh: moving gradient.
class HmFlowGradient extends StatelessWidget {
  const HmFlowGradient({super.key, required this.child, this.duration = const Duration(seconds: 6), this.radius = 16, this.colors = const [Color(0xFF1F5BFF), Color(0xFF7C3AED), Color(0xFFF0268A)]});
  final Widget child;
  final Duration duration;
  final double radius;
  final List<Color> colors;
  @override
  Widget build(BuildContext context) => HmLoop(
      duration: duration,
      reverse: true,
      child: child,
      builder: (_, t, ch) => DecoratedBox(
          decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(radius),
              gradient: LinearGradient(begin: Alignment(-1 - 2 * t, -1), end: Alignment(3 - 2 * t, 1), colors: colors, tileMode: TileMode.mirror)),
          child: ch));
}

/// hmShine, hmSweep, hmSweep3, hmTravel, hmxSweep, shimmer (loading skeleton).
class HmShine extends StatelessWidget {
  const HmShine({super.key, required this.child, this.duration = const Duration(milliseconds: 3600)});
  final Widget child;
  final Duration duration;
  @override
  Widget build(BuildContext context) => HmLoop(
      duration: duration,
      child: child,
      builder: (_, t, ch) {
        final x = -2 + 4 * math.min(1.0, t / .6);
        return ShaderMask(
            blendMode: BlendMode.srcATop,
            shaderCallback: (r) => LinearGradient(
                    begin: Alignment(x - 1, -.3), end: Alignment(x + 1, .3),
                    colors: const [Color(0x00FFFFFF), Color(0x66FFFFFF), Color(0x00FFFFFF)])
                .createShader(r),
            child: ch);
      });
}

/// hmSpin, hsOrbit, hmxStory: rotating rainbow ring around an avatar.
class HmStoryRing extends StatelessWidget {
  const HmStoryRing({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Stack(alignment: Alignment.center, children: [
        Positioned.fill(
            child: HmLoop(
                duration: const Duration(milliseconds: 2500),
                builder: (_, t, __) => Transform.rotate(
                    angle: t * 2 * math.pi,
                    child: const DecoratedBox(
                        decoration: BoxDecoration(shape: BoxShape.circle, gradient: SweepGradient(colors: [Color(0xFFFEDA75), Color(0xFFD62976), Color(0xFF4F5BD5), Color(0xFFFEDA75)])))))),
        Padding(padding: const EdgeInsets.all(3), child: ClipOval(child: child)),
      ]);
}

/// exprPress + hmRip ripple + 8 ms vibration on tap.
class HmPressable extends StatefulWidget {
  const HmPressable({super.key, required this.child, required this.onTap, this.radius = 16});
  final Widget child;
  final VoidCallback onTap;
  final double radius;
  @override
  State<HmPressable> createState() => _HmPressableState();
}

class _HmPressableState extends State<HmPressable> {
  bool down = false;
  @override
  Widget build(BuildContext context) => AnimatedScale(
      scale: down ? .94 : 1,
      duration: const Duration(milliseconds: 240),
      curve: hmSpring,
      child: Material(
          type: MaterialType.transparency,
          child: InkWell(
              borderRadius: BorderRadius.circular(widget.radius),
              onHighlightChanged: (v) => setState(() => down = v),
              onTap: () {
                HapticFeedback.lightImpact();
                widget.onTap();
              },
              child: widget.child)));
}

/// hm8Grow (progress bars) and hm8GrowY (weekly bars), hsLoad.
class HmGrowBar extends StatelessWidget {
  const HmGrowBar({super.key, required this.value, this.color = const Color(0xFF1F5BFF), this.vertical = false});
  final double value;
  final Color color;
  final bool vertical;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: value.clamp(0.0, 1.0)),
      duration: const Duration(milliseconds: 900),
      curve: hmEase,
      builder: (_, v, __) => FractionallySizedBox(
          widthFactor: vertical ? 1 : v,
          heightFactor: vertical ? v : 1,
          alignment: vertical ? Alignment.bottomCenter : Alignment.centerLeft,
          child: DecoratedBox(decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(8)))));
}

/// hm8RingIn and the attendance percentage dial.
class HmRing extends StatelessWidget {
  const HmRing({super.key, required this.value, this.size = 88});
  final double value, size;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: value),
      duration: const Duration(milliseconds: 1100),
      curve: hmEase,
      builder: (_, v, __) => SizedBox.square(
          dimension: size,
          child: Stack(fit: StackFit.expand, children: [
            CircularProgressIndicator(value: v, strokeWidth: 9, color: const Color(0xFF7DF0A8), backgroundColor: Colors.black12),
            Center(child: Text('${(v * 100).round()}%')),
          ])));
}

/// Count-up for dashboard numbers.
class HmCountUp extends StatelessWidget {
  const HmCountUp(this.value, {super.key, this.style, this.suffix = ''});
  final int value;
  final TextStyle? style;
  final String suffix;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: value.toDouble()),
      duration: const Duration(milliseconds: 900),
      curve: Curves.easeOutCubic,
      builder: (_, v, __) => Text('${v.round()}$suffix', style: style));
}

/// hmPop: dialog. For bottom sheets use showModalBottomSheet.
Future<T?> hmDialog<T>(BuildContext context, Widget child) => showGeneralDialog<T>(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Close',
    transitionDuration: const Duration(milliseconds: 450),
    pageBuilder: (_, __, ___) => Center(child: child),
    transitionBuilder: (_, a, __, ch) => FadeTransition(opacity: a, child: ScaleTransition(scale: CurvedAnimation(parent: a, curve: hmSpring), child: ch)));

class _FxPainter extends CustomPainter {
  _FxPainter(this.t, this.paintFx);
  final double t;
  final void Function(Canvas, Size, double) paintFx;
  @override
  void paint(Canvas canvas, Size size) => paintFx(canvas, size, t);
  @override
  bool shouldRepaint(_FxPainter old) => old.t != t;
}

/// hmDrift, hmFloat, hmxGlow, aurora canvas: soft moving colour blobs.
class HmAurora extends StatelessWidget {
  const HmAurora({super.key});
  @override
  Widget build(BuildContext context) => IgnorePointer(
      child: HmLoop(
          duration: const Duration(seconds: 26),
          reverse: true,
          builder: (_, t, __) => CustomPaint(
              size: Size.infinite,
              painter: _FxPainter(t, (c, s, t) {
                for (var i = 0; i < 4; i++) {
                  final o = Offset(s.width * (.2 + .2 * i + .15 * math.sin(t * math.pi * 2 + i)), s.height * (.2 + .2 * i + .1 * math.cos(t * math.pi * 2 + i)));
                  final r = s.longestSide * .3;
                  c.drawCircle(o, r, Paint()..shader = RadialGradient(colors: [hmColors[i].withOpacity(.18), hmColors[i].withOpacity(0)]).createShader(Rect.fromCircle(center: o, radius: r)));
                }
              }))));
}

/// hmxUp particles (9 s rising bubbles).
class HmBubbles extends StatelessWidget {
  const HmBubbles({super.key});
  @override
  Widget build(BuildContext context) => IgnorePointer(
      child: HmLoop(
          duration: const Duration(seconds: 9),
          builder: (_, t, __) => CustomPaint(
              size: Size.infinite,
              painter: _FxPainter(t, (c, s, t) {
                for (var i = 0; i < 8; i++) {
                  final p = (t + i / 8) % 1;
                  c.drawCircle(Offset(s.width * ((i * .137 + .08) % 1), s.height + 20 - 320 * p), 6.0 + i % 4 * 3,
                      Paint()..color = Colors.white.withOpacity(.16 * math.sin(p * math.pi)));
                }
              }))));
}

/// hmGrid: slowly moving background grid.
class HmGrid extends StatelessWidget {
  const HmGrid({super.key});
  @override
  Widget build(BuildContext context) => IgnorePointer(
      child: HmLoop(
          duration: const Duration(seconds: 6),
          builder: (_, t, __) => CustomPaint(
              size: Size.infinite,
              painter: _FxPainter(t, (c, s, t) {
                final p = Paint()..color = const Color(0x147C3AED);
                for (var x = 44 * t; x < s.width; x += 44) {
                  c.drawLine(Offset(x, 0), Offset(x, s.height), p);
                }
                for (var y = 44 * t; y < s.height; y += 44) {
                  c.drawLine(Offset(0, y), Offset(s.width, y), p);
                }
              }))));
}

/// Full-screen overlay helper for confetti and success stamp.
void _overlay(BuildContext context, Duration life, Widget Function() build) {
  if (hmReduced(context)) return;
  final e = OverlayEntry(builder: (_) => Positioned.fill(child: IgnorePointer(child: build())));
  Overlay.of(context).insert(e);
  Timer(life, () {
    if (e.mounted) e.remove();
  });
}

/// Confetti burst on Approved / Delivered / Completed messages.
void hmConfetti(BuildContext context, {int count = 150}) {
  final r = math.Random();
  final bits = List.generate(count, (i) {
    final a = -math.pi / 2 + (r.nextDouble() - .5) * math.pi * 1.25, v = 360 + r.nextDouble() * 600;
    return (vx: math.cos(a) * v, vy: math.sin(a) * v, size: 7 + r.nextDouble() * 9, color: hmColors[i % hmColors.length], spin: (r.nextDouble() - .5) * 20);
  });
  _overlay(context, const Duration(seconds: 3), () => HmOnce(
      duration: const Duration(seconds: 3),
      curve: Curves.linear,
      builder: (_, t, __) => CustomPaint(
          painter: _FxPainter(t, (c, s, t) {
            final sec = t * 3;
            for (final b in bits) {
              c.save();
              c.translate(s.width / 2 + b.vx * sec * .6, s.height * .35 + b.vy * sec + 480 * sec * sec);
              c.rotate(b.spin * sec);
              c.drawRect(Rect.fromCenter(center: Offset.zero, width: b.size, height: b.size / 2), Paint()..color = b.color.withOpacity((1 - t).clamp(0.0, 1.0)));
              c.restore();
            }
          }))));
}

/// hm8 success stamp: circle pops, tick draws, ring expands (1.5 s).
void hmSuccessStamp(BuildContext context) {
  HapticFeedback.mediumImpact();
  _overlay(context, const Duration(milliseconds: 1500), () => HmOnce(
      duration: const Duration(milliseconds: 1500),
      curve: Curves.linear,
      builder: (_, t, __) => Opacity(
          opacity: hmKey(t, {0: 0, .1: 1, .75: 1, 1: 0}),
          child: Center(
              child: CustomPaint(
                  size: const Size.square(140),
                  painter: _FxPainter(t, (c, s, t) {
                    final m = s.center(Offset.zero);
                    c.drawCircle(m, 59 * hmSpring.transform((t / .33).clamp(0.0, 1.0)), Paint()..color = const Color(0xFF16A34A));
                    final ring = ((t - .17) / .6).clamp(0.0, 1.0);
                    c.drawCircle(m, 59 * (1 + .9 * ring), Paint()
                      ..style = PaintingStyle.stroke
                      ..strokeWidth = 3
                      ..color = const Color(0xFF16A34A).withOpacity(.8 * (1 - ring)));
                    final tick = Path()..moveTo(42, 73)..lineTo(62, 92)..lineTo(99, 50);
                    final k = ((t - .19) / .3).clamp(0.0, 1.0);
                    for (final metric in tick.computeMetrics()) {
                      c.drawPath(metric.extractPath(0, metric.length * k), Paint()
                        ..style = PaintingStyle.stroke
                        ..strokeWidth = 11
                        ..strokeCap = StrokeCap.round
                        ..color = Colors.white);
                    }
                  }))))));
}

/// Splash: logo pop, rings, letter-by-letter name, loading bar. Tap to skip.
class HmSplash extends StatefulWidget {
  const HmSplash({super.key, required this.school, required this.onDone});
  final String school;
  final VoidCallback onDone;
  @override
  State<HmSplash> createState() => _HmSplashState();
}

class _HmSplashState extends State<HmSplash> {
  Timer? timer;
  bool done = false;
  void finish() {
    if (done) return;
    done = true;
    timer?.cancel();
    widget.onDone();
  }

  @override
  void initState() {
    super.initState();
    timer = Timer(const Duration(milliseconds: 3300), finish);
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => GestureDetector(
      onTap: finish,
      child: Material(
          color: const Color(0xFF0B1040),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            const HmEntrance(dy: 0, from: .3, curve: hmSpring, duration: Duration(milliseconds: 900),
                child: HmPulseRing(spread: 40, child: CircleAvatar(radius: 55, child: Icon(Icons.shield, size: 56)))),
            const SizedBox(height: 32),
            Wrap(alignment: WrapAlignment.center, children: [
              for (var i = 0; i < widget.school.length; i++)
                HmOnce(
                    duration: const Duration(milliseconds: 500),
                    delay: Duration(milliseconds: 900 + 35 * i),
                    curve: hmSpring,
                    builder: (_, t, __) => Opacity(
                        opacity: t.clamp(0.0, 1.0),
                        child: Transform.translate(offset: Offset(0, 14 * (1 - t)), child: Text(widget.school[i], style: const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w800))))),
            ]),
            const SizedBox(height: 24),
            const SizedBox(width: 180, height: 4, child: _SplashBar()),
          ])));
}

class _SplashBar extends StatelessWidget {
  const _SplashBar();
  @override
  Widget build(BuildContext context) => HmOnce(
      duration: const Duration(milliseconds: 1500),
      delay: const Duration(milliseconds: 1200),
      builder: (_, t, __) => LinearProgressIndicator(value: t));
}

/// hmxOnce: one-shot icon wiggle (900 ms, ease-in-out) — icon gives one small
/// wiggle when the element enters. Used for card icons, filter icons and the
/// FAB icon. Matches `teacher_app_hermes.html` `hmxOnce` (cubic-bezier(.34,1.56,.64,1)).
class IconWiggleOnce extends StatelessWidget {
  const IconWiggleOnce({super.key, required this.child, this.delay = Duration.zero});
  final Widget child;
  final Duration delay;
  @override
  Widget build(BuildContext context) => HmOnce(
        duration: const Duration(milliseconds: 900),
        delay: delay,
        curve: Curves.easeInOut,
        builder: (_, t, ch) {
          final deg = hmKey(t, {0: 0, .25: -14, .5: 12, .75: -6, 1: 0});
          final s = hmKey(t, {0: 1, .25: 1.1, .5: 1.1, 1: 1});
          return Transform.rotate(
              angle: deg * math.pi / 180,
              child: Transform.scale(scale: s, child: ch));
        },
        child: child,
      );
}

/// hmxChip: chip/pill pop-in (450 ms, hmSpring).
class PopIn extends StatelessWidget {
  const PopIn({super.key, required this.child, this.delay = Duration.zero,
    this.duration = const Duration(milliseconds: 450)});
  final Widget child;
  final Duration delay;
  final Duration duration;
  @override
  Widget build(BuildContext context) => HmOnce(
        duration: duration,
        delay: delay,
        curve: hmSpring,
        builder: (_, t, ch) => Transform.scale(scale: .9 + .1 * t, child: ch),
        child: child,
      );
}

/// hmRise: heading rises in (550 ms, hmEase).
class RiseIn extends StatelessWidget {
  const RiseIn({super.key, required this.child, this.duration = const Duration(milliseconds: 550), this.delay = Duration.zero});
  final Widget child;
  final Duration duration;
  final Duration delay;
  @override
  Widget build(BuildContext context) => HmOnce(
        duration: duration,
        delay: delay,
        curve: hmEase,
        builder: (_, t, ch) => Opacity(
          opacity: t.clamp(0.0, 1.0),
          child: Transform.translate(
              offset: Offset(0, 14 * (1 - t)),
              child: Transform.scale(scale: .985 + .015 * t, child: ch)),
        ),
        child: child,
      );
}
