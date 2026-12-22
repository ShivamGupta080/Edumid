import 'dart:async';
import 'package:flutter/material.dart';

/// Animated EdumID splash screen.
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
    return Scaffold(
      body: AnimatedOpacity(
        opacity: _leaving ? 0 : 1,
        duration: const Duration(milliseconds: 450),
        child: Stack(
          fit: StackFit.expand,
          children: [
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: Alignment(0, -0.05),
                  radius: 1.05,
                  colors: [
                    Color(0xFF0876DC),
                    Color(0xFF062A82),
                    Color(0xFF02082C),
                  ],
                  stops: [0, .48, 1],
                ),
              ),
            ),
            const _PortalRings(),
            SafeArea(
              child: AnimatedBuilder(
                animation: Listenable.merge([_entrance, _idle, _progress]),
                builder: (context, _) {
                  return Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Spacer(flex: 2),
                      SlideTransition(
                        position: _slide,
                        child: Transform.translate(
                          offset: Offset(0, _idle.isAnimating ? _bob.value : 0),
                          child: Image.asset(
                            'assets/edumid-mascot.png',
                            width: MediaQuery.sizeOf(context).width * .91,
                            height: MediaQuery.sizeOf(context).height * .62,
                            fit: BoxFit.contain,
                            filterQuality: FilterQuality.high,
                          ),
                        ),
                      ),
                      const SizedBox(height: 2),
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

class _PortalRings extends StatefulWidget {
  const _PortalRings();

  @override
  State<_PortalRings> createState() => _PortalRingsState();
}

class _PortalRingsState extends State<_PortalRings>
    with SingleTickerProviderStateMixin {
  late final AnimationController _rotation = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 22),
  )..repeat();

  @override
  void dispose() {
    _rotation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Center(
      child: RotationTransition(
        turns: _rotation,
        child: Container(
          width: MediaQuery.sizeOf(context).width * .94,
          height: MediaQuery.sizeOf(context).width * .94,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: const Color(0x5500DFFF), width: 2),
            boxShadow: const [
              BoxShadow(
                color: Color(0x4400CFFF),
                blurRadius: 28,
                spreadRadius: 5,
              ),
              BoxShadow(
                color: Color(0x2200BFFF),
                blurRadius: 55,
                spreadRadius: -8,
                blurStyle: BlurStyle.inner,
              ),
            ],
          ),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: DecoratedBox(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0x6619BFFF)),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
