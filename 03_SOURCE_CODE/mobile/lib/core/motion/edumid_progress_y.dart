// Vertical progress bar — animate real values only.
// Equivalent of .edumidfx-progress-y.
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import 'edumid_motion_theme.dart';

class EdumidProgressY extends StatelessWidget {
  const EdumidProgressY({
    super.key,
    required double value,
    double width = 4,
    double radius = 2,
    Color? bgColor,
    Color? fgColor,
    Duration duration = EdumidMotion.standard,
  })  : _value = value,
        _width = width,
        _radius = radius,
        _bgColor = bgColor,
        _fgColor = fgColor,
        _duration = duration;

  final double _value;
  final double _width;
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
      width: _width,
      height: double.infinity,
      decoration: BoxDecoration(
        color: _bgColor ?? cs.surfaceContainerHigh.withOpacity(0.4),
        borderRadius: BorderRadius.circular(_radius),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(_radius),
        child: Align(
          alignment: Alignment.bottomCenter,
          // Same trap as EdumidProgress: `double.infinity * pct` is infinity,
          // so the column always filled the whole track. heightFactor scales it.
          child: FractionallySizedBox(
            alignment: Alignment.bottomCenter,
            heightFactor: pct,
            child: AnimatedContainer(
              duration: effDur,
              curve: EdumidMotion.curve(context, EdumidMotion.easeStandard),
              height: double.infinity,
              width: _width,
              color: _fgColor ?? cs.primary,
            ),
          ),
        ),
      ),
    );
  }
}
