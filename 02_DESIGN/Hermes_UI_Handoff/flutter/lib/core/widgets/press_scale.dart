// Press feedback (scale .97) + light haptic tick. For custom tappable cards; Material buttons already ripple.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../perf/motion_profile.dart';

class PressScale extends StatefulWidget {
  const PressScale({super.key, required this.child, this.onTap, this.haptic = true});
  final Widget child;
  final VoidCallback? onTap;
  final bool haptic;
  @override
  State<PressScale> createState() => _PressScaleState();
}

class _PressScaleState extends State<PressScale> {
  bool _down = false;
  void _set(bool v) { if (_down != v) setState(() => _down = v); }

  @override
  Widget build(BuildContext context) => GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => _set(true),
        onTapUp: (_) => _set(false),
        onTapCancel: () => _set(false),
        onTap: () {
          if (widget.haptic) HapticFeedback.selectionClick();
          widget.onTap?.call();
        },
        child: AnimatedScale(
            scale: _down ? .97 : 1, duration: MotionProfile.of(context).d(120), child: widget.child),
      );
}
