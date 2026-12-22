// Tactile press feedback + hover lift (desktop only).
// Equivalent of .edumidfx-pressable / .edumidfx-card.
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import 'edumid_motion_theme.dart';

/// Pressable wrapper: scales down on tap, hover lift on desktop.
class EdumidPressable extends StatefulWidget {
  const EdumidPressable({
    super.key,
    required this.child,
    this.onTap,
    this.duration = EdumidMotion.fast,
    this.hoverLift = true,
  });

  final Widget child;
  final VoidCallback? onTap;
  final Duration duration;
  final bool hoverLift;

  @override
  State<EdumidPressable> createState() => _EdumidPressableState();
}

class _EdumidPressableState extends State<EdumidPressable> {
  bool _pressed = false;
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    final effDur = mp.off ? Duration.zero : widget.duration;
    final scale = _pressed ? 0.975 : 1.0;
    final translateY = (_hovered && widget.hoverLift && !mp.off) ? -3.0 : 0.0;

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: GestureDetector(
        onTapDown: (_) => setState(() => _pressed = true),
        onTapUp: (_) => setState(() => _pressed = false),
        onTapCancel: () => setState(() => _pressed = false),
        onTap: widget.onTap,
        child: AnimatedContainer(
          duration: effDur,
          curve: EdumidMotion.curve(context, EdumidMotion.easeSpring),
          transform: Matrix4.translationValues(0, translateY, 0)
            ..scale(scale, scale),
          child: widget.child,
        ),
      ),
    );
  }
}

/// Card with hover lift + shadow (desktop only).
class EdumidCard extends StatelessWidget {
  const EdumidCard({
    super.key,
    required this.child,
    this.onTap,
    this.duration = EdumidMotion.standard,
  });

  final Widget child;
  final VoidCallback? onTap;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.off) return EdumidPressable(child: child, onTap: onTap);
    return EdumidPressable(
      duration: duration,
      onTap: onTap,
      child: child,
    );
  }
}
