// Thin gradient scroll-progress line at the top of a screen (Full + Low). Wrap a screen body.
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';

class ScrollProgressLine extends StatefulWidget {
  const ScrollProgressLine({super.key, required this.child});
  final Widget child;
  @override
  State<ScrollProgressLine> createState() => _ScrollProgressLineState();
}

class _ScrollProgressLineState extends State<ScrollProgressLine> {
  final _v = ValueNotifier<double>(0);
  bool _on(ScrollNotification n) {
    final m = n.metrics;
    if (n.depth != 0 || m.axis != Axis.vertical || m.maxScrollExtent < 200) return false;
    _v.value = (m.pixels / m.maxScrollExtent).clamp(0.0, 1.0);
    return false;
  }

  @override
  void dispose() { _v.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) {
    if (!MotionProfile.of(context).scrollBar) return widget.child;
    final cs = Theme.of(context).colorScheme;
    return Stack(children: [
      NotificationListener<ScrollNotification>(onNotification: _on, child: widget.child),
      Positioned(
        top: 0, left: 0, right: 0,
        child: IgnorePointer(
          child: ValueListenableBuilder<double>(
            valueListenable: _v,
            builder: (_, v, __) => FractionallySizedBox(
              alignment: Alignment.centerLeft, widthFactor: v,
              child: Container(height: 3, decoration: BoxDecoration(gradient: LinearGradient(colors: [cs.primary, cs.tertiary]))),
            ),
          ),
        ),
      ),
    ]);
  }
}
