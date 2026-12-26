// Ported from the Hermes role apps (HTML/CSS/JS). No packages needed. Flutter 3.27+.
import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show ImageFilter;
import 'package:flutter/material.dart';

const hmEase = Cubic(.2, .8, .2, 1);
const hmSpringCurve = Cubic(.34, 1.56, .64, 1);
const _io = Curves.easeInOut, _out = Curves.easeOut;

/// One CSS keyframe. x = fraction of child width, y = pixels, r = degrees.
class K {
  const K(this.t, {this.o = 1, this.x = 0, this.y = 0, this.s = 1, this.sy = 1, this.r = 0, this.blur = 0});
  final double t, o, x, y, s, sy, r, blur;
}

/// Plays CSS-style keyframes. As in CSS, the curve applies between each pair.
class HmKf extends StatefulWidget {
  const HmKf({super.key, required this.child, required this.frames, required this.ms,
      this.delayMs = 0, this.curve = _io, this.loop = false, this.alternate = false});
  final Widget child;
  final List<K> frames;
  final int ms, delayMs;
  final Curve curve;
  final bool loop, alternate;
  @override
  State<HmKf> createState() => _HmKfState();
}

class _HmKfState extends State<HmKf> with SingleTickerProviderStateMixin {
  late final c = AnimationController(vsync: this, duration: Duration(milliseconds: widget.ms));
  Timer? timer;
  @override
  void initState() {
    super.initState();
    timer = Timer(Duration(milliseconds: widget.delayMs),
        () => widget.loop ? c.repeat(reverse: widget.alternate) : c.forward());
  }
  @override
  void dispose() { timer?.cancel(); c.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.of(context).disableAnimations) return widget.child;
    return AnimatedBuilder(animation: c, child: widget.child, builder: (_, child) {
      final f = widget.frames;
      var i = 0;
      while (i < f.length - 2 && c.value > f[i + 1].t) { i++; }
      final a = f[i], b = f[i + 1];
      final p = widget.curve.transform(((c.value - a.t) / (b.t - a.t)).clamp(0.0, 1.0));
      double l(double m, double n) => m + (n - m) * p;
      Widget w = Transform.translate(offset: Offset(0, l(a.y, b.y)),
        child: Transform.rotate(angle: l(a.r, b.r) * math.pi / 180,
          child: Transform.scale(scaleX: l(a.s, b.s), scaleY: l(a.s * a.sy, b.s * b.sy), child: child)));
      w = FractionalTranslation(translation: Offset(l(a.x, b.x), 0), child: w);
      final blur = math.max(0.0, l(a.blur, b.blur));
      w = ImageFiltered(enabled: blur > .1, imageFilter: ImageFilter.blur(sigmaX: blur, sigmaY: blur), child: w);
      return Opacity(opacity: l(a.o, b.o).clamp(0.0, 1.0), child: w);
    });
  }
}

/// Entrance animations.
extension HmEnter on Widget {
  Widget _once(List<K> f, int ms, Curve c, [int delay = 0]) =>
      HmKf(frames: f, ms: ms, curve: c, delayMs: delay, child: this);
  /// Page change (.main>.screen)
  Widget hmScreen() => _once(const [K(0, o: 0, y: 24, s: .98, blur: 8), K(1)], 600, hmEase);
  /// Cards and list items. index gives the stagger.
  Widget hmRise([int index = 0]) =>
      _once(const [K(0, o: 0, y: 14, s: .985), K(1)], 550, hmEase, math.min(index, 4) * 40);
  /// Light theme card entrance
  Widget hmSpring([int index = 0]) => _once(const [K(0, o: 0, y: 34, s: .92, r: -1), K(1)],
      700, hmSpringCurve, math.min(index, 4) * 60);
  /// Role "expressive" rise. Set student: true for the bouncier student version.
  Widget hmExprRise({bool student = false}) => _once(student
      ? const [K(0, o: 0, y: 24, s: .955), K(.5, y: -8, s: 1.02), K(.75, y: 3, s: .995), K(1)]
      : const [K(0, o: 0, y: 18, s: .97), K(.55, y: -5, s: 1.012), K(.8, y: 2, s: .998), K(1)],
      student ? 360 : 380, student ? const Cubic(.32, 1.7, .6, 1) : hmSpringCurve);
  Widget hmSheet() => _once(const [K(0, o: 0, y: 60), K(1)], 500, hmSpringCurve);
  Widget hmDialog() => _once(const [K(0, blur: 6), K(1)], 450, hmSpringCurve);
}

/// Looping icon and badge motions.
enum HmIcon { float, stamp, shake, sway, pulse, drive, spin, pop, bob, blink, wave }

const _motions = <HmIcon, (int, List<K>)>{
  HmIcon.float: (3600, [K(0), K(.5, y: -3), K(1)]),
  HmIcon.stamp: (3400, [K(0), K(.68), K(.78, s: 1.32, r: -10), K(.88, s: .92), K(.94, s: 1.04), K(1)]),
  HmIcon.shake: (4000, [K(0), K(.78), K(.82, r: -16), K(.86, r: 14), K(.9, r: -10), K(.94, r: 7), K(1)]),
  HmIcon.sway: (3600, [K(0, r: -9), K(.5, r: 9, y: -2), K(1, r: -9)]),
  HmIcon.pulse: (2400, [K(0), K(.5, s: 1.18), K(1)]),
  HmIcon.drive: (4200, [K(0, x: -1.35), K(.25), K(.78), K(1, x: 1.35)]),
  HmIcon.spin: (5000, [K(0), K(1, r: 360)]),
  HmIcon.pop: (2800, [K(0), K(.5, s: 1.14, y: -1), K(1)]),
  HmIcon.bob: (2600, [K(0), K(.5, y: -4, r: -4), K(1)]),
  HmIcon.blink: (1800, [K(0), K(.5, o: .35, s: .7), K(1)]),
  HmIcon.wave: (1000, [K(0, sy: .4), K(.5), K(1, sy: .4)]),
};

Widget hmIcon(HmIcon type, Widget child) {
  final (ms, frames) = _motions[type]!;
  return HmKf(frames: frames, ms: ms, loop: true,
      curve: type == HmIcon.spin ? Curves.linear : _io, child: child);
}

/// Press scale + ripple + mouse 3D tilt.
class HmPress extends StatefulWidget {
  const HmPress({super.key, required this.child, this.onTap, this.tilt = false,
      this.pressedScale = .97, this.radius = 24});
  final Widget child;
  final VoidCallback? onTap;
  final bool tilt;
  final double pressedScale, radius;
  @override
  State<HmPress> createState() => _HmPressState();
}

class _HmPressState extends State<HmPress> {
  bool down = false;
  Offset? hover;
  var id = 0;
  final ripples = <int, (Offset, double)>{};

  @override
  Widget build(BuildContext context) {
    final m = Matrix4.identity();
    if (widget.tilt && hover != null) {
      final x = hover!.dx, y = hover!.dy; // -0.5..0.5
      m..setEntry(3, 2, -1 / 700)..rotateX(-y * 7 * math.pi / 180)..rotateY(x * 9 * math.pi / 180);
      m.multiply(Matrix4.translationValues(0, -6, 0));
      m.multiply(Matrix4.diagonal3Values(1.02, 1.02, 1));
    }
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      onHover: (e) { if (!widget.tilt) return;
        final z = context.size!;
        setState(() => hover = Offset(e.localPosition.dx / z.width - .5, e.localPosition.dy / z.height - .5)); },
      onExit: (_) => setState(() => hover = null),
      child: GestureDetector(
        onTap: widget.onTap,
        onTapDown: (e) {
          final z = math.max(context.size!.width, context.size!.height) / 4;
          setState(() { down = true; ripples[id++] = (e.localPosition, z); });
        },
        onTapUp: (_) => setState(() => down = false),
        onTapCancel: () => setState(() => down = false),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180), transform: m, transformAlignment: Alignment.center,
          child: AnimatedScale(
            scale: down ? widget.pressedScale : 1, duration: const Duration(milliseconds: 140), curve: hmEase,
            // Clip only the ripples, so card shadows stay visible.
            child: Stack(fit: StackFit.passthrough, children: [
              widget.child,
              Positioned.fill(child: IgnorePointer(child: ClipRRect(
                  borderRadius: BorderRadius.circular(widget.radius), child: Stack(children: [
              for (final r in ripples.entries)
                Positioned(key: ValueKey(r.key), left: r.value.$1.dx - r.value.$2 / 2,
                  top: r.value.$1.dy - r.value.$2 / 2, width: r.value.$2, height: r.value.$2,
                  child: IgnorePointer(child: TweenAnimationBuilder<double>(
                    tween: Tween(begin: 0, end: 1), duration: const Duration(milliseconds: 700), curve: _out,
                    onEnd: () => setState(() => ripples.remove(r.key)),
                    builder: (_, v, __) => Transform.scale(scale: v * 4, child: DecoratedBox(
                      decoration: BoxDecoration(shape: BoxShape.circle,
                          color: Colors.white.withOpacity(.75 * (1 - v)))))))),
              ])))),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Stat number count-up (650 ms, ease-out cubic).
class HmCountUp extends StatelessWidget {
  const HmCountUp(this.value, {super.key, this.prefix = '', this.suffix = '', this.decimals = 0, this.style});
  final double value;
  final String prefix, suffix;
  final int decimals;
  final TextStyle? style;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: value), duration: const Duration(milliseconds: 650), curve: Curves.easeOutCubic,
      builder: (_, v, __) => Text('$prefix${v.toStringAsFixed(decimals)}$suffix', style: style));
}

/// Moving gradient. App bar: defaults. Skeleton: HmGradient.shimmer().
class HmGradient extends StatefulWidget {
  const HmGradient({super.key, this.child, this.ms = 9000, this.scale = 2.4, this.alternate = true,
      this.colors = const [Color(0xFF1237E8), Color(0xFF6A2CF0), Color(0xFFF0268A), Color(0xFFFF7A18)]});
  const HmGradient.shimmer({super.key, this.child, this.ms = 1100, this.scale = 2, this.alternate = false,
      this.colors = const [Color(0xFFE8E8F4), Color(0xFFF6F6FF), Color(0xFFE8E8F4)]});
  final Widget? child;
  final int ms;
  final double scale;
  final bool alternate;
  final List<Color> colors;
  @override
  State<HmGradient> createState() => _HmGradientState();
}

class _HmGradientState extends State<HmGradient> with SingleTickerProviderStateMixin {
  late final c = AnimationController(vsync: this, duration: Duration(milliseconds: widget.ms));
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.of(context).disableAnimations ? c.stop() : c.repeat(reverse: widget.alternate);
  }
  @override
  void dispose() { c.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => AnimatedBuilder(animation: c, child: widget.child,
      builder: (_, child) => CustomPaint(painter: _GradientPainter(widget, c.value), child: child));
}

class _GradientPainter extends CustomPainter {
  _GradientPainter(this.g, this.t);
  final HmGradient g;
  final double t;
  @override
  void paint(Canvas canvas, Size s) {
    final w = s.width * g.scale;
    final left = (s.width - w) * (g.alternate ? Curves.easeInOut.transform(t) : 2 - 4 * t);
    canvas.drawRect(Offset.zero & s, Paint()..shader = LinearGradient(colors: g.colors, tileMode: TileMode.repeated)
        .createShader(Rect.fromLTWH(left, 0, w, s.height)));
  }
  @override
  bool shouldRepaint(_GradientPainter old) => old.t != t;
}

/// Success confetti: HmConfetti.fire(context)
class HmConfetti extends StatefulWidget {
  const HmConfetti._(this.done);
  final VoidCallback done;
  static void fire(BuildContext context) {
    late OverlayEntry e;
    e = OverlayEntry(builder: (_) => HmConfetti._(() => e.remove()));
    Overlay.of(context).insert(e);
  }
  @override
  State<HmConfetti> createState() => _HmConfettiState();
}

class _P {
  _P(this.x, this.y, this.vx, this.vy, this.s, this.rot, this.vr, this.life, this.i);
  double x, y, vx, vy, s, rot, vr, life;
  int i;
}

class _HmConfettiState extends State<HmConfetti> with SingleTickerProviderStateMixin {
  late final c = AnimationController(vsync: this, duration: const Duration(seconds: 4));
  final parts = <_P>[];
  var last = 0.0;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (parts.isNotEmpty) return;
    final size = MediaQuery.of(context).size, r = math.Random();
    for (var i = 0; i < 150; i++) {
      final a = -math.pi / 2 + (r.nextDouble() - .5) * math.pi * 1.25, v = 6 + r.nextDouble() * 10;
      parts.add(_P(size.width / 2, size.height * .35, math.cos(a) * v, math.sin(a) * v, 7 + r.nextDouble() * 9,
          r.nextDouble() * 6, (r.nextDouble() - .5) * .35, 110 + r.nextDouble() * 70, i));
    }
    c.addListener(() {
      final frame = c.value * 240, dt = frame - last; // 60 fps units
      last = frame;
      for (final p in parts) {
        p.vy += .16 * dt; p.vx *= math.pow(.992, dt); p.x += p.vx * dt; p.y += p.vy * dt;
        p.rot += p.vr * dt; p.life -= dt;
      }
    });
    c.forward().then((_) => widget.done());
  }
  @override
  void dispose() { c.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) =>
      IgnorePointer(child: CustomPaint(size: Size.infinite, painter: _ConfettiPainter(parts, c)));
}

class _ConfettiPainter extends CustomPainter {
  _ConfettiPainter(this.parts, Listenable l) : super(repaint: l);
  final List<_P> parts;
  static const colors = [0xFF4DE3FF, 0xFF7C3AED, 0xFFF0268A, 0xFFFFB020, 0xFF5EFFC4, 0xFF1F5BFF, 0xFFFF6FD8, 0xFFA3FF5C];
  @override
  void paint(Canvas c, Size size) {
    for (final p in parts) {
      if (p.life <= 0) continue;
      final paint = Paint()..color = Color(colors[p.i % 8]).withOpacity(math.min(1.0, p.life / 40));
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
      if (p.i % 3 == 0) {
        c.drawRect(Rect.fromCenter(center: Offset.zero, width: p.s, height: p.s / 2), paint);
      } else if (p.i % 3 == 1) {
        c.drawCircle(Offset.zero, p.s / 2.4, paint);
      } else {
        c.drawPath(Path()..addPolygon([for (var i = 0; i < 10; i++)
          Offset.fromDirection(i * math.pi / 5 - math.pi / 2, i.isEven ? p.s / 1.6 : p.s / 3.4)], true), paint);
      }
      c.restore();
    }
  }
  @override
  bool shouldRepaint(_ConfettiPainter old) => true;
}
