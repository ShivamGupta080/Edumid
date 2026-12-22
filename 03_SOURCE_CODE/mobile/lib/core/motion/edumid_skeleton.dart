// Skeleton shimmer placeholder for loading states.
// Equivalent of .edumidfx-skeleton / @keyframes edumidfx-shimmer.
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';

/// Shimmering placeholder box. Use while real data loads.
class EdumidSkeleton extends StatelessWidget {
  const EdumidSkeleton({
    super.key,
    this.width = double.infinity,
    this.height = 16,
    this.radius = 12,
    this.duration = const Duration(milliseconds: 1250),
  });

  final double width;
  final double height;
  final double radius;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.off) {
      return Container(
        width: width,
        height: height,
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(radius),
        ),
      );
    }
    return _SkeletonBox(width: width, height: height, radius: radius, duration: duration);
  }
}

class _SkeletonBox extends StatefulWidget {
  const _SkeletonBox({required this.width, required this.height, required this.radius, required this.duration});
  final double width;
  final double height;
  final double radius;
  final Duration duration;

  @override
  State<_SkeletonBox> createState() => _SkeletonBoxState();
}

class _SkeletonBoxState extends State<_SkeletonBox> with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    _c = AnimationController(vsync: this, duration: widget.duration)..repeat();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _c,
      builder: (_, child) {
        final x = -0.5 + (_c.value * 1.5);
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(widget.radius),
            gradient: LinearGradient(
              begin: Alignment.centerLeft,
              end: Alignment.centerRight,
              colors: [
                const Color(0x1478828F),
                const Color(0x24B4C3DC),
                const Color(0x1478828F),
              ],
              stops: [x - 0.25, x, x + 0.25],
            ),
          ),
        );
      },
    );
  }
}
