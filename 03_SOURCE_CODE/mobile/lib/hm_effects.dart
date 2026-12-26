// The rest of the Hermes effects. Use with hm_animations.dart. Flutter 3.27+.
import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show ImageFilter, PathMetric;
import 'package:flutter/material.dart';
import 'hm_animations.dart';

/// Repeating 0..1 driver. Stops when animations are disabled (lite mode).
class HmLoop extends StatefulWidget {
  const HmLoop({super.key, required this.ms, required this.builder, this.child, this.alternate = false});
  final int ms;
  final bool alternate;
  final Widget? child;
  final Widget Function(double t, Widget? child) builder;
  @override
  State<HmLoop> createState() => _HmLoopState();
}

class _HmLoopState extends State<HmLoop> with SingleTickerProviderStateMixin {
  late final c = AnimationController(vsync: this, duration: Duration(milliseconds: widget.ms));
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.of(context).disableAnimations ? c.stop() : c.repeat(reverse: widget.alternate);
  }
  @override
  void dispose() { c.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => AnimatedBuilder(
      animation: c, child: widget.child, builder: (_, ch) => widget.builder(c.value, ch));
}

/// Wrap the app body to turn motion off on slow devices.
class HmMotion extends StatelessWidget {
  const HmMotion({super.key, required this.enabled, required this.child});
  final bool enabled;
  final Widget child;
  @override
  Widget build(BuildContext context) => MediaQuery(
      data: MediaQuery.of(context).copyWith(disableAnimations: !enabled || MediaQuery.of(context).disableAnimations),
      child: child);
}

class _Paint extends CustomPainter {
  _Paint(this.draw);
  final void Function(Canvas, Size) draw;
  @override
  void paint(Canvas c, Size s) => draw(c, s);
  @override
  bool shouldRepaint(_Paint old) => true;
}

// Clips only the effect layer, so the child keeps its shadow and width.
Widget _over(Widget child, Widget layer, [double radius = 24]) => Stack(fit: StackFit.passthrough, children: [
      child,
      Positioned.fill(child: IgnorePointer(child: ClipRRect(borderRadius: BorderRadius.circular(radius), child: layer))),
    ]);

/// Light streak. Buttons/FAB: defaults. Hero: ms 5000, alpha .28. App bar: ms 4500, alpha .4.
Widget hmShine(Widget child, {int ms = 3600, double alpha = .55, double radius = 24}) => _over(child,
    HmLoop(ms: ms, builder: (t, _) {
      final p = Curves.easeInOut.transform((t / .55).clamp(0.0, 1.0));
      return FractionalTranslation(translation: Offset(-1.2 + 2.4 * p, 0), child: DecoratedBox(
        decoration: BoxDecoration(gradient: LinearGradient(begin: const Alignment(-1, -.3), end: const Alignment(1, .3),
          colors: [Colors.transparent, Colors.white.withOpacity(alpha), Colors.transparent],
          stops: const [.35, .5, .65]))));
    }), radius);

/// Rotating neon border. Hero: defaults. Avatar: ms 5000, radius 100, width 3.
Widget hmNeonBorder(Widget child, {int ms = 6000, double radius = 28, double width = 1}) =>
    HmLoop(ms: ms, child: child, builder: (t, ch) => CustomPaint(
      foregroundPainter: _Paint((c, s) {
        final rect = (Offset.zero & s).deflate(width / 2);
        c.drawRRect(RRect.fromRectAndRadius(rect, Radius.circular(radius)), Paint()
          ..style = PaintingStyle.stroke..strokeWidth = width
          ..shader = SweepGradient(transform: GradientRotation(t * 2 * math.pi - math.pi / 2), colors: const [
            Color(0xFF22D3EE), Color(0xFFA78BFA), Color(0xFFFF4FD8), Color(0xFFFFB020), Color(0xFFA3FF5C), Color(0xFF22D3EE),
          ]).createShader(rect));
      }), child: ch));

/// Expanding ring. Avatar: defaults. Light avatar: white, 24, 2400. Live dot: green, 9, 2000.
/// Icon tiles: accent, 16, 2800. FAB: 12, 3200.
Widget hmPulseRing(Widget child, {Color color = const Color(0x9922D3EE), double spread = 26, int ms = 2600, double radius = 100}) =>
    HmLoop(ms: ms, child: child, builder: (t, ch) {
      final p = Curves.easeOut.transform(t);
      return CustomPaint(painter: _Paint((c, s) {
        final d = spread * p;
        c.drawRRect(RRect.fromRectAndRadius((Offset.zero & s).inflate(d / 2), Radius.circular(radius + d / 2)), Paint()
          ..style = PaintingStyle.stroke..strokeWidth = d
          ..color = color.withOpacity((color.value >> 24 & 0xFF) / 255.0 * (1 - p)));
      }), child: ch);
    });

/// Drifting white glow inside the hero card (240px, 6 s).
Widget hmHeroGlow(Widget child) => _over(child, HmLoop(ms: 6000, alternate: true, builder: (t, _) {
      final p = Curves.easeInOut.transform(t);
      return Stack(children: [Positioned(right: -70, top: -90, width: 240, height: 240,
        child: Transform.translate(offset: Offset(-24 * p, 22 * p), child: Transform.scale(scale: 1 + .25 * p,
          child: const DecoratedBox(decoration: BoxDecoration(shape: BoxShape.circle,
              gradient: RadialGradient(colors: [Color(0x73FFFFFF), Color(0x00FFFFFF)], stops: [0, .7]))))))]);
    }), 28);

void _grid(Canvas c, Size s, double step, double shift, Color color) {
  final p = Paint()..color = color;
  for (var x = shift % step; x < s.width; x += step) { c.drawRect(Rect.fromLTWH(x, 0, 1, s.height), p); }
  for (var y = shift % step; y < s.height; y += step) { c.drawRect(Rect.fromLTWH(0, y, s.width, 1), p); }
}

class _Blob {
  _Blob(this.color, this.a, math.Random r)
      : x = r.nextDouble(), y = r.nextDouble(), vx = (r.nextDouble() - .5) * .18,
        vy = (r.nextDouble() - .5) * .18, rad = .28 + r.nextDouble() * .2;
  final int color;
  final double a, rad, vx, vy, x, y;
  // Bounce between -0.1 and 1.1; v is per second.
  static double at(double start, double v, double t) {
    final m = (start + .1 + v * t) % 2.4;
    return (m > 1.2 ? 2.4 - m : m) - .1;
  }
}

/// Aurora blobs + moving grid behind a page: HmBackground(child: page)
class HmBackground extends StatefulWidget {
  const HmBackground({super.key, required this.child, this.light = true});
  final Widget child;
  final bool light;
  @override
  State<HmBackground> createState() => _HmBackgroundState();
}

class _HmBackgroundState extends State<HmBackground> {
  final r = math.Random();
  final clock = Stopwatch()..start();
  late final blobs = [_Blob(0x4DE3FF, .22, r), _Blob(0x7C3AED, .2, r), _Blob(0xF0268A, .16, r), _Blob(0xFFB020, .12, r)];
  @override
  Widget build(BuildContext context) => Stack(fit: StackFit.passthrough, children: [
    Positioned.fill(child: RepaintBoundary(child: HmLoop(ms: 6000, builder: (t, _) => CustomPaint(painter: _Paint((c, s) {
      final sec = clock.elapsedMilliseconds / 1000, side = math.max(s.width, s.height);
      c.clipRect(Offset.zero & s);
      for (final b in blobs) {
        final o = Offset(_Blob.at(b.x, b.vx, sec) * s.width, _Blob.at(b.y, b.vy, sec) * s.height);
        final col = Color(0xFF000000 | b.color), alpha = ((b.color >> 24 & 0xFF) / 255.0) * (widget.light ? .38 : .55);
        c.drawCircle(o, b.rad * side, Paint()..blendMode = BlendMode.plus
          ..shader = RadialGradient(colors: [col.withOpacity(alpha), col.withOpacity(0)])
              .createShader(Rect.fromCircle(center: o, radius: b.rad * side)));
      }
      _grid(c, s, 44, 44 * t, widget.light ? const Color(0x211648E8) : const Color(0x0F78A0FF));
    }))))),
    widget.child,
  ]);
}

/// Screen title underline with travelling light.
Widget hmTitleLine() => HmLoop(ms: 2800, builder: (t, _) => Container(height: 4, decoration: const BoxDecoration(
      borderRadius: BorderRadius.all(Radius.circular(4)),
      gradient: LinearGradient(colors: [Color(0xFF0721B8), Color(0xFF5318C8), Color(0xFFB3145F), Color(0x00B3145F)])),
    child: ClipRect(child: FractionalTranslation(translation: Offset(-1.2 + 2.4 * t, 0), child: const DecoratedBox(
      decoration: BoxDecoration(gradient: LinearGradient(
          colors: [Color(0x00FFFFFF), Colors.white, Color(0x00FFFFFF)], stops: [.3, .5, .7])), child: SizedBox.expand())))));

/// Top loading bar. Give it a new key per screen: HmTopBar(key: ValueKey(route))
class HmTopBar extends StatelessWidget {
  const HmTopBar({super.key});
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: 1), duration: const Duration(milliseconds: 900),
    builder: (_, t, __) {
      // CSS eases each keyframe segment separately.
      final w = t < .7 ? hmEase.transform(t / .7) : 1.0;
      final o = t < .7 ? 1.0 : 1 - hmEase.transform((t - .7) / .3);
      return Opacity(opacity: o.clamp(0.0, 1.0), child: Align(alignment: Alignment.topLeft, child: FractionallySizedBox(
        widthFactor: w, child: Container(height: 3, decoration: const BoxDecoration(
          gradient: LinearGradient(colors: [Color(0xFF4DE3FF), Color(0xFF7C3AED), Color(0xFFF0268A), Color(0xFFFFB020)]),
          boxShadow: [BoxShadow(color: Color(0xFF4DE3FF), blurRadius: 14)])))));
    });
}

/// Progress bar (or column) that grows in.
Widget hmGrow(Widget child, {bool vertical = false}) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: 1), duration: Duration(milliseconds: vertical ? 800 : 900), curve: hmEase, child: child,
    builder: (_, v, ch) => Transform.scale(scaleX: vertical ? 1 : v, scaleY: vertical ? v : 1,
        alignment: vertical ? Alignment.bottomCenter : Alignment.centerLeft, child: ch));

/// Circular progress that fills in (1.1 s).
Widget hmRingProgress(double value, {Color? color, double size = 96, double width = 8}) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: value), duration: const Duration(milliseconds: 1100), curve: hmEase,
    builder: (_, v, __) => SizedBox.square(dimension: size,
        child: CircularProgressIndicator(value: v, color: color, strokeWidth: width)));

void _trace(Canvas c, Path path, double p, Paint paint) {
  for (final PathMetric m in path.computeMetrics()) { c.drawPath(m.extractPath(0, m.length * p), paint); }
}

double _seg(double ms, int from, int dur, [Curve curve = Curves.easeOut]) =>
    curve.transform(((ms - from) / dur).clamp(0.0, 1.0));

/// Green success stamp: showHmStamp(context)
void showHmStamp(BuildContext context) {
  if (MediaQuery.of(context).disableAnimations) return;
  late OverlayEntry e;
  e = OverlayEntry(builder: (ctx) => Positioned(
    left: MediaQuery.of(ctx).size.width / 2 - 66, top: MediaQuery.of(ctx).size.height * .38 - 66,
    child: IgnorePointer(child: TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1500), duration: const Duration(milliseconds: 1500), onEnd: () => e.remove(),
      builder: (_, ms, __) {
        final fade = ms < 150 ? ms / 150 : ms < 1125 ? 1.0 : 1 - (ms - 1125) / 375;
        final out = _seg(ms, 1125, 375, hmEase);
        final pop = .2 + .8 * _seg(ms, 0, 500, hmSpringCurve);
        return Opacity(opacity: fade.clamp(0.0, 1.0), child: Transform.translate(offset: Offset(0, -14 * out),
          child: Transform.scale(scale: 1 - .04 * out, child: CustomPaint(size: const Size.square(132),
            painter: _Paint((c, s) {
              const o = Offset(66, 66);
              const green = Color(0xFF19C37D);
              Paint line(double w, Color col) => Paint()..style = PaintingStyle.stroke..strokeWidth = w
                ..strokeCap = StrokeCap.round..strokeJoin = StrokeJoin.round..color = col;
              final ring = _seg(ms, 250, 900);
              if (ms > 250) c.drawCircle(o, 50 * (1 + .9 * ring), line(2, green.withOpacity(.8 * (1 - ring))));
              c.drawCircle(o, 50 * pop, Paint()..color = const Color(0xF5FFFFFF));
              c.drawCircle(o, 50 * pop, line(3, green));
              _trace(c, Path()..moveTo(42, 68)..lineTo(59, 84)..lineTo(92, 50), _seg(ms, 280, 450), line(8, green));
            })))));
      }))));
  Overlay.of(context).insert(e);
}

/// School splash. Put on top in a Stack and remove it in onDone.
class HmSplash extends StatefulWidget {
  const HmSplash({super.key, required this.school, required this.onDone, this.code = ''});
  final String school, code;
  final VoidCallback onDone;
  @override
  State<HmSplash> createState() => _HmSplashState();
}

class _HmSplashState extends State<HmSplash> with SingleTickerProviderStateMixin {
  late final c = AnimationController(vsync: this, duration: const Duration(milliseconds: 3900))..forward();
  Timer? timer;
  bool out = false;
  void close() {
    if (out) return;
    timer?.cancel();
    setState(() => out = true);
    timer = Timer(const Duration(milliseconds: 650), widget.onDone);
  }
  @override
  void initState() { super.initState(); timer = Timer(const Duration(milliseconds: 3300), close); }
  @override
  void dispose() { timer?.cancel(); c.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    final ini = widget.school.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    const white = TextStyle(color: Colors.white, fontWeight: FontWeight.w800, decoration: TextDecoration.none);
    final splash = GestureDetector(onTap: close, child: HmGradient(ms: 6000, scale: 2,
      colors: const [Color(0xFF071150), Color(0xFF2A0F8F), Color(0xFF6A1B9A)],
      child: AnimatedBuilder(animation: c, builder: (_, __) {
        final ms = c.value * 3900;
        final pop = _seg(ms, 150, 900, hmSpringCurve);
        var i = 0;
        return SizedBox.expand(child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Opacity(opacity: pop.clamp(0.0, 1.0), child: Transform.rotate(angle: (1 - pop) * -.436,
            child: Transform.scale(scale: .3 + .7 * pop, child: CustomPaint(size: const Size.square(132), painter: _Paint((cv, s) {
              const o = Offset(66, 66);
              for (final delay in [0, 700]) {
                if (ms < delay) continue;
                final p = Curves.easeOut.transform((ms - delay) % 2200 / 2200);
                cv.drawCircle(o, 72 * (.9 + p), Paint()..style = PaintingStyle.stroke..strokeWidth = 2
                  ..color = Colors.white.withOpacity(.55 * .9 * (1 - p)));
              }
              final a = ms / 3200 * 2 * math.pi - math.pi / 2;
              cv.drawCircle(o + Offset.fromDirection(a, 84), 5, Paint()..color = const Color(0xFF4DE3FF));
              cv.drawCircle(o - Offset.fromDirection(a, 84), 5, Paint()..color = const Color(0xFFFF6FD8));
              cv.save(); cv.scale(3.3);
              final shield = Path()..moveTo(20, 2.5)..lineTo(35.5, 8)..lineTo(35.5, 20.2)
                ..cubicTo(35.5, 29.4, 28.9, 35.5, 20, 38.5)..cubicTo(11.1, 35.5, 4.5, 29.4, 4.5, 20.2)
                ..lineTo(4.5, 8)..close();
              final fill = _seg(ms, 800, 600);
              cv.drawPath(shield, Paint()..shader = LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight,
                colors: [const Color(0xFF4DE3FF), const Color(0xFF7B5CFF), const Color(0xFFFF4FD8)]
                    .map((x) => x.withOpacity(fill)).toList()).createShader(const Rect.fromLTWH(4.5, 2.5, 31, 36)));
              _trace(cv, shield, _seg(ms, 100, 1100), Paint()..style = PaintingStyle.stroke
                ..strokeWidth = 2.4..color = Colors.white);
              final tp = TextPainter(textDirection: TextDirection.ltr, text: TextSpan(text: ini,
                  style: white.copyWith(fontSize: 13.5, color: Colors.white.withOpacity(_seg(ms, 1050, 500)))))..layout();
              tp.paint(cv, Offset(20 - tp.width / 2, 20.5 - tp.height / 2));
              cv.restore();
            }))))),
          const SizedBox(height: 36),
          Padding(padding: const EdgeInsets.symmetric(horizontal: 24), child: Wrap(alignment: WrapAlignment.center,
            children: [for (final word in widget.school.split(' ')) Row(mainAxisSize: MainAxisSize.min, children: [
              for (final ch in '$word '.characters) () {
                final p = _seg(ms, 900 + 35 * i++, 500, hmSpringCurve);
                return Opacity(opacity: p.clamp(0.0, 1.0), child: Transform.translate(offset: Offset(0, 18 * (1 - p)),
                  child: Transform.scale(scale: .9 + .1 * p,
                    child: Text(ch == ' ' ? '\u00A0' : ch, style: white.copyWith(fontSize: 30)))));
              }(),
            ])])),
          const SizedBox(height: 18),
          Opacity(opacity: _seg(ms, 1600, 600), child: Text('${widget.code}  ·  POWERED BY HERMES',
              style: white.copyWith(fontSize: 13, letterSpacing: 4, color: const Color(0xFF9FE9FF)))),
          const SizedBox(height: 18),
          Opacity(opacity: _seg(ms, 1200, 400), child: Container(width: 220, height: 5, alignment: Alignment.centerLeft,
            color: Colors.white24, child: FractionallySizedBox(heightFactor: 1,
              widthFactor: _seg(ms, 1200, 1500, const Cubic(.4, 0, .2, 1)),
              child: const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(
                  colors: [Color(0xFF4DE3FF), Color(0xFFFF6FD8), Color(0xFFFFB020)])))))),
          const SizedBox(height: 40),
          Text('TAP TO SKIP', style: white.copyWith(fontSize: 12, color: Colors.white70)),
        ]));
      })));
    return AnimatedOpacity(opacity: out ? 0 : 1, duration: const Duration(milliseconds: 600),
      child: AnimatedScale(scale: out ? 1.06 : 1, duration: const Duration(milliseconds: 600), curve: hmEase,
        child: TweenAnimationBuilder<double>(tween: Tween(begin: 0, end: out ? 10 : 0),
          duration: const Duration(milliseconds: 600), child: splash,
          builder: (_, b, ch) => ImageFiltered(enabled: b > .1,
              imageFilter: ImageFilter.blur(sigmaX: b, sigmaY: b), child: ch))));
  }
}

/// Card glow that follows the mouse.
class HmSpotlight extends StatefulWidget {
  const HmSpotlight({super.key, required this.child, this.color = const Color(0x1F1F5BFF)});
  final Widget child;
  final Color color;
  @override
  State<HmSpotlight> createState() => _HmSpotlightState();
}

class _HmSpotlightState extends State<HmSpotlight> {
  Offset? at;
  @override
  Widget build(BuildContext context) => MouseRegion(
    onHover: (e) => setState(() => at = e.localPosition),
    onExit: (_) => setState(() => at = null),
    child: _over(widget.child, CustomPaint(painter: _Paint((c, s) {
      if (at == null) return;
      c.drawCircle(at!, 240, Paint()..shader = RadialGradient(colors: [widget.color, widget.color.withOpacity(0)],
          stops: const [0, .65]).createShader(Rect.fromCircle(center: at!, radius: 240)));
    }))));
}

/// Hover: buttons lift; pass wiggle: true for quick-card icons.
class HmHover extends StatefulWidget {
  const HmHover({super.key, required this.child, this.wiggle = false});
  final Widget child;
  final bool wiggle;
  @override
  State<HmHover> createState() => _HmHoverState();
}

class _HmHoverState extends State<HmHover> {
  bool on = false;
  @override
  Widget build(BuildContext context) => MouseRegion(
    onEnter: (_) => setState(() => on = true),
    onExit: (_) => setState(() => on = false),
    child: widget.wiggle
        ? (on ? HmKf(ms: 700, frames: const [K(0), K(.25, r: -14, s: 1.1), K(.5, r: 12, s: 1.1), K(.75, r: -6), K(1)],
            child: widget.child) : widget.child)
        : AnimatedSlide(offset: Offset(0, on ? -.06 : 0), duration: const Duration(milliseconds: 300), curve: hmSpringCurve,
            child: AnimatedScale(scale: on ? 1.03 : 1, duration: const Duration(milliseconds: 300),
              curve: hmSpringCurve, child: widget.child)));
}

/// Principal-family extras and small dots.
Widget hmFade(Widget child) => HmKf(ms: 180, curve: Curves.ease, frames: const [K(0, o: 0), K(1)], child: child);
Widget hmSlide(Widget child) => HmKf(ms: 280, curve: const Cubic(.2, .9, .3, 1),
    frames: const [K(0, o: .4, y: 40), K(1)], child: child);
Widget hmRecBlink(Widget child) => HmKf(ms: 1400, loop: true, curve: Curves.ease,
    frames: const [K(0), K(.5, o: .25), K(1)], child: child);
Widget hmNavPop(Widget child) => HmKf(ms: 500, curve: hmSpringCurve, frames: const [K(0, s: .7), K(1)], child: child);
/// Student live dot ring.
Widget hmLiveDot(Widget child) => HmLoop(ms: 1600, child: child, builder: (t, ch) {
      final p = Curves.easeOut.transform(t);
      return Stack(fit: StackFit.passthrough, clipBehavior: Clip.none, children: [ch!, Positioned(left: -3, top: -3, right: -3, bottom: -3,
        child: Opacity(opacity: .9 * (1 - p), child: Transform.scale(scale: .6 + 1.2 * p, child: const DecoratedBox(
          decoration: BoxDecoration(shape: BoxShape.circle,
              border: Border.fromBorderSide(BorderSide(width: 2, color: Color(0xFF1F5BFF))))))))]);
    });

/// Gradient flowing through text (screen titles, stat numbers).
Widget hmFlowText(Widget child, {int ms = 7000, List<Color> colors = const [
      Color(0xFF1237E8), Color(0xFF6A2CF0), Color(0xFFF0268A), Color(0xFF1237E8)]}) =>
    HmLoop(ms: ms, child: child, builder: (t, ch) => ShaderMask(
      blendMode: BlendMode.srcIn,
      shaderCallback: (r) => LinearGradient(colors: colors, tileMode: TileMode.repeated)
          .createShader(r.shift(Offset(r.width * 3 * t, 0))),
      child: ch));

/// Thin bar at the top that follows page scroll: HmScrollBar(child: page)
class HmScrollBar extends StatefulWidget {
  const HmScrollBar({super.key, required this.child});
  final Widget child;
  @override
  State<HmScrollBar> createState() => _HmScrollBarState();
}

class _HmScrollBarState extends State<HmScrollBar> {
  double p = 0;
  @override
  Widget build(BuildContext context) => NotificationListener<ScrollUpdateNotification>(
    onNotification: (n) {
      final m = n.metrics;
      if (m.axis == Axis.vertical && m.maxScrollExtent >= 200) {
        setState(() => p = (m.pixels / m.maxScrollExtent).clamp(0.0, 1.0));
      }
      return false;
    },
    child: Stack(fit: StackFit.passthrough, children: [
      widget.child,
      Positioned(left: 0, right: 0, top: 0, height: 3, child: IgnorePointer(child: FractionallySizedBox(
        alignment: Alignment.centerLeft, widthFactor: p, child: const DecoratedBox(decoration: BoxDecoration(
          gradient: LinearGradient(colors: [Color(0xFF4DE3FF), Color(0xFF7C3AED), Color(0xFFF0268A), Color(0xFFFFB020)])))))),
    ]));
}
