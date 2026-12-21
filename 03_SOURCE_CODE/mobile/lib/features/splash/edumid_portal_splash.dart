// EdumID splash — the owner's GIF is the animation, not a backdrop.
//
// Owner ruling (2026-12-21): "gif ko backdrop par nahi lagana tha … jaisa gif
// hai waisa mascot walk in or come from portal and text lagana tha; gif is a
// prototype not a backdrop". So this screen plays the supplied intro GIF as the
// hero element (BoxFit.contain, never stretched/cropped), on the kit's own
// #02082C navy, with the brand text + progress bar underneath and the uploaded
// EdumID mark at the bottom. No vignette over the art, no second mascot drawn
// on top of the GIF's own mascot.
//
// Tiers (Hermes bundle): Full = full sequence + tap-to-skip, Low = same art with
// shorter timings and no idle bob, Ultra = main.dart never mounts this widget.
import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/perf/motion_profile.dart';

class EdumIdPortalSplash extends StatefulWidget {
  const EdumIdPortalSplash({
    super.key,
    this.initializeApp,
    required this.onFinished,
    this.motion,
    this.showBrandText = true,
  });

  /// Real startup work (session restore, etc.) — the splash waits for it.
  final Future<void> Function()? initializeApp;
  final VoidCallback onFinished;

  /// When null the widget reads [MotionProfile.of].
  final MotionProfile? motion;

  /// False when the GIF already carries the "EdumID" wordmark + tagline.
  final bool showBrandText;

  @override
  State<EdumIdPortalSplash> createState() => _EdumIdPortalSplashState();
}

class _EdumIdPortalSplashState extends State<EdumIdPortalSplash>
    with TickerProviderStateMixin {
  late final AnimationController _entrance;
  late final AnimationController _idle;
  late final AnimationController _progress;
  late final Animation<Offset> _slide;
  late final Animation<double> _bob;
  late final Animation<double> _progressValue;

  MotionProfile? _mp;
  bool _leaving = false;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _mp = widget.motion ?? MotionProfile.of(context);
    final full = _mp!.iconLoops && _mp!.stagger; // Full tier only
    _entrance = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: full ? 1600 : 350),
    );
    _idle = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1350),
    );
    _progress = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: full ? 3200 : 1400),
    );
    _slide = Tween<Offset>(
      begin: Offset(0, full ? 0.06 : 0.0),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: _entrance, curve: Curves.easeOutCubic));
    _bob = Tween<double>(begin: -4, end: 4)
        .animate(CurvedAnimation(parent: _idle, curve: Curves.easeInOut));
    _progressValue = CurvedAnimation(parent: _progress, curve: Curves.easeInOut);
    _run(full);
  }

  Future<void> _run(bool full) async {
    final startup = widget.initializeApp?.call() ?? Future<void>.value();
    await Future.wait([_entrance.forward(), _progress.forward(), startup]);
    if (!mounted) return;
    if (full) {
      _idle.repeat(reverse: true);
      await Future<void>.delayed(const Duration(milliseconds: 300));
    }
    if (!mounted) return;
    setState(() => _leaving = true);
    await Future<void>.delayed(const Duration(milliseconds: 450));
    if (!mounted) return;
    widget.onFinished();
  }

  @override
  void dispose() {
    if (_started) {
      _entrance.dispose();
      _idle.dispose();
      _progress.dispose();
    }
    super.dispose();
  }

  void _skip() {
    if (_leaving) return;
    _idle.stop();
    setState(() => _leaving = true);
    Future<void>.delayed(const Duration(milliseconds: 450), () {
      if (mounted) widget.onFinished();
    });
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final full = (_mp?.iconLoops ?? false) && (_mp?.stagger ?? false);
    if (!_started) return const ColoredBox(color: Color(0xFF02082C));

    // The GIF is 439x389 (1.128:1). Give it a phone-sized box of that aspect so
    // the portal + mascot are never cropped or stretched.
    const gifAspect = 439 / 389;
    final gifWidth = size.width * 0.96;
    final gifHeight = gifWidth / gifAspect;

    return Scaffold(
      backgroundColor: const Color(0xFF02082C),
      body: AnimatedOpacity(
        opacity: _leaving ? 0 : 1,
        duration: const Duration(milliseconds: 450),
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: full ? _skip : null,
          child: Container(
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0xFF02082C), Color(0xFF061638), Color(0xFF02082C)],
                stops: [0.0, 0.5, 1.0],
              ),
            ),
            child: SafeArea(
              child: AnimatedBuilder(
                animation: Listenable.merge([_entrance, _idle, _progress]),
                builder: (context, _) {
                  return Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Spacer(flex: 2),
                      // 1. The intro GIF — the animation itself, centred.
                      SlideTransition(
                        position: _slide,
                        child: Transform.translate(
                          offset: Offset(0, _idle.isAnimating ? _bob.value : 0),
                          child: SizedBox(
                            width: gifWidth,
                            height: gifHeight.clamp(0, size.height * 0.62),
                            child: Image.asset(
                              'assets/edumid-intro.gif',
                              fit: BoxFit.contain,
                              gaplessPlayback: true,
                              filterQuality: FilterQuality.high,
                              errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                            ),
                          ),
                        ),
                      ),
                      const Spacer(flex: 1),
                      // 2. Brand text (hidden when the GIF already has it).
                      if (widget.showBrandText) ...[
                        const Text(
                          'EDUMID',
                          style: TextStyle(
                            fontSize: 38,
                            fontWeight: FontWeight.w900,
                            letterSpacing: 4,
                            color: Color(0xFFFFD943),
                            shadows: [
                              Shadow(color: Color(0xAAFFB900), blurRadius: 18),
                              Shadow(color: Color(0xAA02082C), blurRadius: 12),
                            ],
                          ),
                        ),
                        const SizedBox(height: 6),
                        const Text(
                          'Smart Identity for a Brighter Future',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 13,
                            fontStyle: FontStyle.italic,
                            fontWeight: FontWeight.w700,
                            shadows: [Shadow(color: Color(0xCC02082C), blurRadius: 8)],
                          ),
                        ),
                        const SizedBox(height: 18),
                      ],
                      // 3. Uploaded EdumID mark.
                      Image.asset(
                        'assets/edumid-logo.png',
                        width: 64,
                        height: 64,
                        fit: BoxFit.contain,
                        filterQuality: FilterQuality.high,
                        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                      ),
                      const SizedBox(height: 16),
                      // 4. Progress
                      Padding(
                        padding: const EdgeInsets.fromLTRB(34, 0, 34, 26),
                        child: Column(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(20),
                              child: SizedBox(
                                height: 5,
                                child: LinearProgressIndicator(
                                  value: _progressValue.value,
                                  backgroundColor: Colors.white24,
                                  valueColor: const AlwaysStoppedAnimation<Color>(
                                    Color(0xFF00E5FF),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 9),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text(
                                  'PREPARING YOUR IDENTITY',
                                  style: TextStyle(
                                    color: Color(0xFFD2F7FF),
                                    fontSize: 9,
                                    letterSpacing: 1.2,
                                  ),
                                ),
                                Text(
                                  '${(_progressValue.value * 100).round()}%',
                                  style: const TextStyle(
                                    color: Color(0xFFD2F7FF),
                                    fontSize: 10,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }
}
