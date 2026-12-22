import 'dart:async';
import 'package:flutter/material.dart';

/// Animated EdumID splash screen with Neon Portal GIF background.
///
/// Pass [initializeApp] to perform real startup work while the splash is shown.
/// The screen closes only after the intro/progress animation and startup work finish.
class EdumIdSplash extends StatefulWidget {
  const EdumIdSplash({
    super.key,
    this.initializeApp,
    required this.onFinished,
  });

  final Future<void> Function()? initializeApp;
  final VoidCallback onFinished;

  @override
  State<EdumIdSplash> createState() => _EdumIdSplashState();
}

class _EdumIdSplashState extends State<EdumIdSplash>
    with TickerProviderStateMixin {
  late final AnimationController _entrance = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2100),
  );
  late final Animation<Offset> _slide = Tween<Offset>(
    begin: const Offset(-1.8, 0.04),
    end: Offset.zero,
  ).animate(CurvedAnimation(parent: _entrance, curve: Curves.easeOutBack));

  late final AnimationController _idle = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1350),
  );
  late final Animation<double> _bob = Tween<double>(
    begin: -5,
    end: 5,
  ).animate(CurvedAnimation(parent: _idle, curve: Curves.easeInOut));

  late final AnimationController _progress = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 3200),
  );
  late final Animation<double> _progressValue = CurvedAnimation(
    parent: _progress,
    curve: Curves.easeInOut,
  );

  bool _leaving = false;

  @override
  void initState() {
    super.initState();
    _runSplash();
  }

  Future<void> _runSplash() async {
    final startup = widget.initializeApp?.call() ?? Future<void>.value();
    await Future.wait([
      _entrance.forward(),
      _progress.forward(),
      startup,
    ]);
    if (!mounted) return;
    _idle.repeat(reverse: true);
    await Future<void>.delayed(const Duration(milliseconds: 350));
    if (!mounted) return;
    setState(() => _leaving = true);
    await Future<void>.delayed(const Duration(milliseconds: 450));
    if (mounted) widget.onFinished();
  }

  @override
  void dispose() {
    _entrance.dispose();
    _idle.dispose();
    _progress.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);

    return Scaffold(
      backgroundColor: const Color(0xFF02082C),
      body: AnimatedOpacity(
        opacity: _leaving ? 0 : 1,
        duration: const Duration(milliseconds: 450),
        child: Stack(
          fit: StackFit.expand,
          children: [
            // 1. Neon Portal GIF Background
            Image.asset(
              'assets/edumid-intro.gif',
              fit: BoxFit.cover,
              gaplessPlayback: true,
              filterQuality: FilterQuality.medium,
            ),

            // 2. Subtle vignette overlay so mascot & gold title pop sharply
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: Alignment(0, -0.05),
                  radius: 1.0,
                  colors: [
                    Colors.transparent,
                    Color(0x5502082C),
                    Color(0xCC02082C),
                  ],
                  stops: [0.25, 0.72, 1.0],
                ),
              ),
            ),

            // 3. Mascot + Branding + Progress Bar
            SafeArea(
              child: AnimatedBuilder(
                animation: Listenable.merge([_entrance, _idle, _progress]),
                builder: (context, _) {
                  return Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Spacer(flex: 3),
                      SlideTransition(
                        position: _slide,
                        child: Transform.translate(
                          offset: Offset(0, _idle.isAnimating ? _bob.value : 0),
                          child: Image.asset(
                            'assets/edumid-mascot.png',
                            width: size.width * .88,
                            height: size.height * .52,
                            fit: BoxFit.contain,
                            filterQuality: FilterQuality.high,
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'EDUMID',
                        style: TextStyle(
                          fontSize: 38,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 4,
                          color: Color(0xFFFFD943),
                          shadows: [
                            Shadow(
                              color: Color(0xAAFFB900),
                              blurRadius: 18,
                            ),
                            Shadow(
                              color: Color(0xAA02082C),
                              blurRadius: 12,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 7),
                      const Text(
                        'Smart Identity for a Brighter Future',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 13,
                          fontStyle: FontStyle.italic,
                          fontWeight: FontWeight.w700,
                          shadows: [
                            Shadow(
                              color: Color(0xCC02082C),
                              blurRadius: 8,
                            ),
                          ],
                        ),
                      ),
                      const Spacer(flex: 2),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(34, 0, 34, 28),
                        child: Column(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(20),
                              child: SizedBox(
                                height: 5,
                                child: LinearProgressIndicator(
                                  value: _progressValue.value,
                                  backgroundColor: Colors.white24,
                                  valueColor:
                                      const AlwaysStoppedAnimation<Color>(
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
          ],
        ),
      ),
    );
  }
}
