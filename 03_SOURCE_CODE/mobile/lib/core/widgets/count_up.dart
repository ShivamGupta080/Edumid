// Dashboard number count-up (Full tier only). Ends on the exact original text ("₹4,50,000", "87%", "92.5%").
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';

class CountUpText extends StatefulWidget {
  const CountUpText(this.text, {super.key, this.style});
  final String text;
  final TextStyle? style;
  @override
  State<CountUpText> createState() => _CountUpTextState();
}

class _CountUpTextState extends State<CountUpText> with SingleTickerProviderStateMixin {
  static final _re = RegExp(r'^([^\d-]*)(-?[\d,]*\.?\d+)(.*)$');
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 650));
  RegExpMatch? _m;
  double _num = 0;
  bool _started = false;

  void _parse() {
    final t = widget.text.trim();
    _m = t.length <= 14 ? _re.firstMatch(t) : null;
    if (_m != null) {
      _num = double.tryParse(_m!.group(2)!.replaceAll(',', '')) ?? 0;
      if (_num == 0 || _num.abs() > 1e9) _m = null;
    }
  }

  @override
  void initState() { super.initState(); _parse(); }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    (_m != null && MotionProfile.of(context).countUp) ? _c.forward() : _c.value = 1;
  }

  @override
  void didUpdateWidget(CountUpText old) {
    super.didUpdateWidget(old);
    if (old.text != widget.text) { _parse(); _c.value = 1; }
  }

  @override
  void dispose() { _c.dispose(); super.dispose(); }

  String _fmt(double v) {
    final g2 = _m!.group(2)!;
    final dec = g2.contains('.') ? g2.split('.')[1].length : 0;
    var f = v.toStringAsFixed(dec);
    if (g2.contains(',')) {
      final p = f.split('.');
      p[0] = p[0].replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');
      f = p.join('.');
    }
    return '${_m!.group(1)}$f${_m!.group(3)}';
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _c,
        builder: (_, __) => Text(
          (_m == null || _c.value >= 1) ? widget.text : _fmt(_num * Curves.easeOutCubic.transform(_c.value)),
          style: widget.style,
        ),
      );
}
