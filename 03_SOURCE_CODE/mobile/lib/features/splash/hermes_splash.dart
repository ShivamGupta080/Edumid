// Tiered splash. Full = prototype splash (rings, orbit dots, staggered school name, progress, tap-to-skip).
// Low = 1.5 s logo pop + name fade, no loops. Ultra / reduce-motion = skipped (onDone fires immediately).
import 'package:flutter/material.dart';
import '../../core/perf/motion_profile.dart';

class HermesSplash extends StatefulWidget {
  const HermesSplash({super.key, required this.schoolName, this.schoolCode = '', this.logo, required this.onDone});
  final String schoolName, schoolCode;
  final Widget? logo;          // school logo; default = Hermes shield with initials
  final VoidCallback onDone;
  @override
  State<HermesSplash> createState() => _HermesSplashState();
}

class _HermesSplashState extends State<HermesSplash> with TickerProviderStateMixin {
  // Created eagerly in initState: on the Ultra / reduce-motion path nothing
  // touches them, and a lazily-created `late final` controller would be built
  // inside dispose() (deactivated element → "Looking up a deactivated widget's
  // ancestor is unsafe"). Found by test/parent_hermes_bundle_test.dart.
  late final AnimationController _c;
  late final AnimationController _ring;
  late final AnimationController _orbit;
  bool _init = false, _out = false, _done = false;
  int _total = 3300;

  @override
  void initState() {
    super.initState();
    _c = AnimationController(vsync: this);
    _ring = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 2200));
    _orbit = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 3200));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_init) return;
    _init = true;
    final mp = MotionProfile.of(context);
    if (mp.splash == SplashStyle.none) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _finish(immediate: true));
      return;
    }
    final full = mp.splash == SplashStyle.full;
    _total = full ? 3300 : 1500;
    _c.duration = Duration(milliseconds: _total);
    if (full) { _ring.repeat(); _orbit.repeat(); }
    _c.forward().whenComplete(_finish);
  }

  void _finish({bool immediate = false}) {
    if (_done || !mounted) return;
    _done = true;
    if (immediate) { widget.onDone(); return; }
    setState(() => _out = true);
    Future.delayed(const Duration(milliseconds: 600), widget.onDone);
  }

  @override
  void dispose() { _c.dispose(); _ring.dispose(); _orbit.dispose(); super.dispose(); }

  double _iv(double a, double b, [Curve cv = Curves.easeOut]) =>
      cv.transform(((_c.value * _total - a) / (b - a)).clamp(0.0, 1.0));

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.splash == SplashStyle.none) return const ColoredBox(color: Color(0xFF071150));
    final full = mp.splash == SplashStyle.full;
    return GestureDetector(
      onTap: _finish,
      child: AnimatedOpacity(
        opacity: _out ? 0 : 1, duration: const Duration(milliseconds: 600),
        child: AnimatedScale(
          scale: _out ? 1.06 : 1, duration: const Duration(milliseconds: 600), curve: const Cubic(.2, .8, .2, 1),
          child: Material(
            color: Colors.transparent,
            child: Stack(fit: StackFit.expand, children: [
              const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(
                  begin: Alignment.topLeft, end: Alignment.bottomRight,
                  colors: [Color(0xFF071150), Color(0xFF2A0F8F), Color(0xFF6A1B9A)], stops: [0, .55, 1]))),
              const DecoratedBox(decoration: BoxDecoration(gradient: RadialGradient(
                  center: Alignment(-.6, -.7), radius: .9, colors: [Color(0x734DE3FF), Color(0x004DE3FF)]))),
              const DecoratedBox(decoration: BoxDecoration(gradient: RadialGradient(
                  center: Alignment(.7, .7), radius: .9, colors: [Color(0x73F0268A), Color(0x00F0268A)]))),
              SafeArea(child: Center(child: _stage(full))),
              const Positioned(bottom: 24, left: 0, right: 0,
                  child: Center(child: Text('Tap to skip', style: TextStyle(color: Colors.white54, fontSize: 12)))),
            ]),
          ),
        ),
      ),
    );
  }

  Widget _dot(Color c) => Container(width: 10, height: 10,
      decoration: BoxDecoration(shape: BoxShape.circle, color: c, boxShadow: [BoxShadow(color: c, blurRadius: 16)]));

  Widget _stage(bool full) {
    final name = widget.schoolName;
    final logo = widget.logo ?? ShieldMark(initials: name.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase());
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        SizedBox(width: 132, height: 132, child: Stack(clipBehavior: Clip.none, alignment: Alignment.center, children: [
          if (full) for (final i in [0, 1]) AnimatedBuilder(animation: _ring, builder: (_, __) {
            final p = (_ring.value + i * .7 / 2.2) % 1.0;
            return Opacity(opacity: .55 * (1 - p), child: Transform.scale(scale: 1 + .6 * p,
                child: Container(width: 144, height: 144,
                    decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)))));
          }),
          if (full) RotationTransition(turns: _orbit, child: SizedBox(width: 168, height: 168, child: Stack(clipBehavior: Clip.none, children: [
            Positioned(top: -5, left: 79, child: _dot(const Color(0xFF4DE3FF))),
            Positioned(bottom: -5, left: 79, child: _dot(const Color(0xFFFF6FD8))),
          ]))),
          AnimatedBuilder(animation: _c, child: SizedBox(width: 132, height: 132, child: logo), builder: (_, child) {
            final p = full ? _iv(150, 1050, const Cubic(.34, 1.56, .64, 1)) : _iv(0, 700, const Cubic(.34, 1.56, .64, 1));
            return Transform.scale(scale: p, child: child);
          }),
        ])),
        const SizedBox(height: 18),
        AnimatedBuilder(animation: _c, builder: (_, __) {
          final letters = name.split('');
          return Wrap(alignment: WrapAlignment.center, children: [
            for (var i = 0; i < letters.length; i++)
              () {
                final a = full ? 900.0 + i * 35 : 300.0, b = a + (full ? 400.0 : 600.0);
                final p = _iv(a, b);
                return Opacity(opacity: p, child: Transform.translate(offset: Offset(0, 8 * (1 - p)),
                    child: Text(letters[i] == ' ' ? '\u00A0' : letters[i],
                        style: const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w700, fontFamily: 'SpaceGrotesk'))));
              }(),
          ]);
        }),
        const SizedBox(height: 8),
        Text('${widget.schoolCode}  ·  Powered by Hermes', style: const TextStyle(color: Colors.white70, fontSize: 12)),
        if (full) ...[
          const SizedBox(height: 18),
          SizedBox(width: 160, child: AnimatedBuilder(animation: _c, builder: (_, __) => ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(value: _c.value, minHeight: 4,
                  backgroundColor: Colors.white24, color: const Color(0xFF4DE3FF))))),
        ],
      ]),
    );
  }
}

/// The prototype's shield logo (same path as the web splash), gradient fill + initials.
class ShieldMark extends StatelessWidget {
  const ShieldMark({super.key, this.initials = ''});
  final String initials;
  @override
  Widget build(BuildContext context) => CustomPaint(
      painter: _ShieldPainter(),
      child: Center(child: Padding(padding: const EdgeInsets.only(top: 6),
          child: Text(initials, style: const TextStyle(color: Colors.white, fontSize: 40, fontWeight: FontWeight.w800)))));
}

class _ShieldPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size s) {
    final k = s.width / 40;
    final p = Path()
      ..moveTo(20 * k, 2.5 * k) ..lineTo(35.5 * k, 8 * k) ..lineTo(35.5 * k, 20.2 * k)
      ..cubicTo(35.5 * k, 29.4 * k, 28.9 * k, 35.5 * k, 20 * k, 38.5 * k)
      ..cubicTo(11.1 * k, 35.5 * k, 4.5 * k, 29.4 * k, 4.5 * k, 20.2 * k)
      ..lineTo(4.5 * k, 8 * k) ..close();
    canvas.drawPath(p, Paint()..shader = const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight,
        colors: [Color(0xFF4DE3FF), Color(0xFF7B5CFF), Color(0xFFFF4FD8)]).createShader(Offset.zero & s));
  }
  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}
