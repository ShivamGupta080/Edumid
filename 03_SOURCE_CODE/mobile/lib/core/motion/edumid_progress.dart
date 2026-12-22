// Animated progress bar — animate real values only.
// Equivalent of .edumidfx-progress / .edumidfx-progress-y.
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import 'edumid_motion_theme.dart';

class EdumidProgress extends StatelessWidget {
  const EdumidProgress({
    super.key,
    required double value,
    double height = 4,
    double radius = 2,
    Color? bgColor,
    Color? fgColor,
    Duration duration = EdumidMotion.standard,
  })  : _value = value,
        _height = height,
        _radius = radius,
        _bgColor = bgColor,
        _fgColor = fgColor,
        _duration = duration;

  final double _value;
  final double _height;
  final double _radius;
  final Color? _bgColor;
  final Color? _fgColor;
  final Duration _duration;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final mp = MotionProfile.of(context);
    final effDur = mp.off ? Duration.zero : _duration;
    final pct = _value.clamp(0.0, 1.0);
    return Container(
      width: double.infinity,
      height: _height,
      decoration: BoxDecoration(
        color: _bgColor ?? cs.surfaceContainerHigh.withOpacity(0.4),
        borderRadius: BorderRadius.circular(_radius),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(_radius),
        // `double.infinity * pct` is still infinity — the bar filled 100% and
        // never animated to a partial value. A widthFactor child is the only
        // way to scale an unbounded-width box.
        child: FractionallySizedBox(
          alignment: Alignment.centerLeft,
          widthFactor: pct,
          child: AnimatedContainer(
            duration: effDur,
            curve: EdumidMotion.curve(context, EdumidMotion.easeStandard),
            width: double.infinity,
            height: _height,
            color: _fgColor ?? cs.primary,
          ),
        ),
      ),
    );
  }
}
