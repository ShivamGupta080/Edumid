// Settings > Animations. Drop into the existing Settings screen.
import 'package:flutter/material.dart';
import '../../core/perf/perf_governor.dart';

class PerfSettingTile extends StatelessWidget {
  const PerfSettingTile({super.key});
  @override
  Widget build(BuildContext context) {
    // Hidden when no PerfScope is mounted (widget tests / previews) — the tile
    // is a real control only inside the app shell.
    final g = PerfScope.maybeOf(context);
    if (g == null) return const SizedBox.shrink();
    final label = {PerfTier.full: 'Full', PerfTier.low: 'Low', PerfTier.ultra: 'Ultra-low'}[g.tier]!;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Animations', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 4),
        Text('Now: $label${g.pref == PerfPref.auto ? ' (auto)' : ''}  ·  ${g.deviceNote}',
            style: Theme.of(context).textTheme.bodySmall),
        const SizedBox(height: 8),
        SegmentedButton<PerfPref>(
          showSelectedIcon: false,
          segments: const [
            ButtonSegment(value: PerfPref.auto, label: Text('Auto')),
            ButtonSegment(value: PerfPref.full, label: Text('Full')),
            ButtonSegment(value: PerfPref.low, label: Text('Low')),
            ButtonSegment(value: PerfPref.ultra, label: Text('Ultra')),
          ],
          selected: {g.pref},
          onSelectionChanged: (s) => g.setPref(s.first),
        ),
      ]),
    );
  }
}
