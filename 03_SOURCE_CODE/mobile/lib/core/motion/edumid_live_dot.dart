// Live pulse indicator — only for a real live state (not fabricated).
// Equivalent of .edumidfx-live-dot / @keyframes edumidfx-live-pulse.
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';

/// Small pulsing dot. Only use when the underlying status is genuinely live.
class EdumidLiveDot extends StatefulWidget {
  const EdumidLiveDot({super.key, this.size = 9, this.color = const Color(0xFF23D38E), this.duration = const Duration(seconds: 2)});

  final double size;
  final Color color;
  final Duration duration;

  @override
  State<EdumidLiveDot> createState() => _EdumidLiveDotState();
}

class _EdumidLiveDotState extends State<EdumidLiveDot> with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    // No inherited lookup here: `MotionProfile.of` in initState trips
    // "dependOnInheritedWidgetOfExactType was called before initState
    // completed". The tier is applied in didChangeDependencies instead.
    _c = AnimationController(vsync: this, duration: widget.duration);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final mp = MotionProfile.of(context);
    if (mp.off) {
      _c.stop();
    } else if (!_c.isAnimating) {
      _c.duration = widget.duration;
      _c.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.off) {
      return Container(
        width: widget.size,
        height: widget.size,
        decoration: BoxDecoration(color: widget.color, shape: BoxShape.circle),
      );
    }
    return AnimatedBuilder(
      animation: _c,
      builder: (_, child) {
        final scale = 0.65 + (_c.value * 1.25);
        final opacity = 0.85 * (1.0 - _c.value);
        return Container(
          width: widget.size * scale,
          height: widget.size * scale,
          decoration: BoxDecoration(
            color: widget.color.withOpacity(opacity),
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: widget.color.withOpacity(0.14 * opacity),
                spreadRadius: 3 * opacity,
                blurRadius: 6 * opacity,
              ),
            ],
          ),
        );
      },
    );
  }
}
