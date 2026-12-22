/// STUDENT — prototype-parity widgets (owner verdict 2026-12-22: "prototype UI
/// 90x better"). Every token below is copied from the approved prototype
/// `D:\EDUMID\02_DESIGN\Mobile_Design\student_app_hermes.html`; nothing is
/// redesigned and no value is invented:
///
///   `.card`             radius 16 / padding 16                  :193-198
///   `.screen-head`      flex title + trailing chip              :375-376
///   `.quick-grid`/`qc`  2-up grid, 44px `qc-ic`, 15/12px text   :403-422
///   `.att-ring`         56px ring, stroke 6                     :426-428
///   `.att-bar`          8px bar, radius 4                       :430-431
///   `.att-week`         56px bar column, 10px day label         :704-709
///   `.pill.ok/.warn`    green / amber pill + dot                :499-507
///   `.status-flow`      done/current/todo dots + line           :720-727
///   `.month-chips`      pill chip row                           :760-762
///   `.att-stats`        4-up stat tile, 18px value              :763-766
///   `.cal-*`            7-col calendar + legend                 :767-778
///   `.pf-*`             label/value rows                        :781-785
///   `.tt-*`             time / period bubble / subject          :794-800
///
/// The motion layer is the shared one (`lib/core/motion`): glass surfaces,
/// staggered rise, press scale, and the HUD hero ring — never a second copy.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../core/motion/edumid_hud.dart';
import '../core/motion/edumid_motion_theme.dart';
import '../core/motion/edumid_pressable.dart';
import '../core/motion/edumid_progress.dart';
import '../core/motion/edumid_screen_enter.dart';
import '../core/perf/motion_profile.dart';
import '../core/widgets/count_up.dart';
import '../core/widgets/icon_motion.dart';

/// The honest em-dash for any field the backend did not return (C28). A missing
/// value is SHOWN as `—`, never hidden and never faked.
const String sDash = '\u2014';

/// `null` / empty / the literal string `"null"` → `—`.
String sOr(Object? v) {
  if (v == null) return sDash;
  final s = '$v'.trim();
  return (s.isEmpty || s == 'null') ? sDash : s;
}

/// `2026-11-19T00:00:00.000Z` → `2026-11-19` (the backend sends ISO timestamps
/// for date columns; the prototype shows the date part only).
String sDate(Object? v) {
  final s = sOr(v);
  if (s == sDash) return sDash;
  if (s.length >= 10 && s.contains('-')) return s.substring(0, 10);
  return s;
}

/// `2026-11` → `Nov 2026` (the prototype's month-chip label).
String sMonthLabel(String ym) {
  const names = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  final parts = ym.split('-');
  if (parts.length < 2) return ym;
  final m = int.tryParse(parts[1]);
  if (m == null || m < 1 || m > 12) return ym;
  return '${names[m - 1]} ${parts[0]}';
}

/// `08:30:00` → `08:30` (the prototype prints the clock time only).
String sClock(Object? v) {
  final s = sOr(v);
  if (s == sDash) return sDash;
  return s.length > 5 ? s.substring(0, 5) : s;
}

// ---------------------------------------------------------------------------
// Section head — `.screen-head` (:375)
// ---------------------------------------------------------------------------

class StudentSectionHead extends StatelessWidget {
  const StudentSectionHead({super.key, required this.title, this.trailing});

  final String title;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 20, bottom: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: [
          Expanded(
            child: Text(
              title,
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

/// The prototype's assist chip (`data-nav` chip next to a section head).
class StudentAssistChip extends StatelessWidget {
  const StudentAssistChip({super.key, required this.label, this.onTap});

  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return TextButton.icon(
      onPressed: onTap,
      style: TextButton.styleFrom(
        visualDensity: VisualDensity.compact,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        foregroundColor: cs.onSurfaceVariant,
      ),
      icon: const Icon(Icons.chevron_right, size: 16),
      iconAlignment: IconAlignment.end,
      label: Text(label, style: const TextStyle(fontSize: 12)),
    );
  }
}

// ---------------------------------------------------------------------------
// Pills — `.pill` / `.pill.ok` / `.pill.warn` (:499-507)
// ---------------------------------------------------------------------------

class StudentPill extends StatelessWidget {
  const StudentPill(
      {super.key,
      required this.text,
      this.tone = StudentPillTone.neutral,
      this.dot = true});

  final String text;
  final StudentPillTone tone;
  final bool dot;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final (bg, fg) = switch (tone) {
      StudentPillTone.ok => (cs.secondaryContainer, cs.onSecondaryContainer),
      StudentPillTone.warn => (cs.errorContainer, cs.onErrorContainer),
      StudentPillTone.neutral => (cs.surfaceContainerHigh, cs.onSurfaceVariant),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration:
          BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        if (dot) ...[
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(color: fg, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
        ],
        Text(text,
            style: TextStyle(
                fontSize: 12, fontWeight: FontWeight.w700, color: fg)),
      ]),
    );
  }
}

enum StudentPillTone { ok, warn, neutral }

// ---------------------------------------------------------------------------
// Quick action card — `.quick-card` (:403-422)
// ---------------------------------------------------------------------------

class StudentQuickCard extends StatefulWidget {
  const StudentQuickCard({
    super.key,
    required this.icon,
    required this.title,
    required this.sub,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String sub;
  final VoidCallback onTap;

  @override
  State<StudentQuickCard> createState() => _StudentQuickCardState();
}

class _StudentQuickCardState extends State<StudentQuickCard> {
  int _token = 0;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return EdumidPressable(
      onTap: () {
        setState(() => _token++);
        widget.onTap();
      },
      child: EdumidHudCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            EdumidIconChip(
              size: 44, // `:416` `.qc-ic{width:44px;height:44px}`
              radius: 12,
              child: IconMotion(
                kind: IconMotionKind.wiggle,
                playToken: _token,
                child: Icon(widget.icon, size: 22),
              ),
            ),
            const SizedBox(height: 10),
            Text(
              widget.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontSize: 15, fontWeight: FontWeight.w500, color: cs.onSurface),
            ),
            Text(
              widget.sub,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Attendance ring — `.att-ring` (:426-428, dasharray 150.8 for r=24)
// ---------------------------------------------------------------------------

class StudentAttRing extends StatelessWidget {
  const StudentAttRing({super.key, required this.percent, this.size = 56});

  /// 0..100 — a value the backend actually returned (`—` shows an empty ring).
  final int percent;
  final double size;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return SizedBox(
      width: size,
      height: size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: (percent.clamp(0, 100)) / 100),
            duration: const Duration(milliseconds: 900), // `:712` .9s
            curve: const Cubic(.4, 0, .2, 1),
            builder: (_, v, __) => CustomPaint(
              size: Size.square(size),
              painter: _RingPainter(
                value: v,
                track: cs.surfaceContainerHighest,
                fill: cs.primary,
                stroke: 6, // `:427` stroke-width:6
              ),
            ),
          ),
          Text('$percent%',
              style: TextStyle(
                  fontSize: size * .24, fontWeight: FontWeight.w800)),
        ],
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  const _RingPainter({
    required this.value,
    required this.track,
    required this.fill,
    required this.stroke,
  });

  final double value;
  final Color track;
  final Color fill;
  final double stroke;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final c = rect.center;
    final r = (size.width - stroke) / 2;
    final bg = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..color = track;
    canvas.drawCircle(c, r, bg);
    final fg = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round // `:428` stroke-linecap:round
      ..color = fill;
    canvas.drawArc(Rect.fromCircle(center: c, radius: r), -1.5708,
      6.2832 * value.clamp(0.0, 1.0), false, fg);
  }

  @override
  bool shouldRepaint(_RingPainter old) =>
      old.value != value || old.fill != fill || old.track != track;
}

// ---------------------------------------------------------------------------
// Attendance bars — `.att-bars` (:429-431)
// ---------------------------------------------------------------------------

class StudentAttBar extends StatelessWidget {
  const StudentAttBar({
    super.key,
    required this.label,
    required this.count,
    required this.fraction,
    required this.color,
  });

  final String label;
  final String count;

  /// 0..1 — count / working days (the prototype's `data-w`).
  final double fraction;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(child: Text(label, style: const TextStyle(fontSize: 13))),
            Text(count,
                style:
                    const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
          ],
        ),
        const SizedBox(height: 6),
        EdumidProgress(
          value: fraction,
          height: 8, // `:430` height:8px
          radius: 4,
          bgColor: cs.surfaceContainerHighest,
          fgColor: color,
          duration: const Duration(milliseconds: 900), // `:713` .9s
        ),
      ],
    );
  }
}

/// One vertical bar of `.att-week` (:704-709).
class StudentWeekBar {
  const StudentWeekBar(this.label, this.value, {this.miss = false});

  final String label;

  /// 0..1
  final double value;
  final bool miss;
}

class StudentWeekBars extends StatelessWidget {
  const StudentWeekBars({super.key, required this.bars});

  final List<StudentWeekBar> bars;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return SizedBox(
      height: 56, // `:704` height:56px
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          for (final b in bars)
            Expanded(
              child: Column(
                children: [
                  Expanded(
                    child: Align(
                      alignment: Alignment.bottomCenter,
                      child: FractionallySizedBox(
                        widthFactor: 1,
                        heightFactor: b.value.clamp(0.06, 1.0),
                        child: Container(
                          decoration: BoxDecoration(
                            color: b.miss ? cs.tertiary : cs.primary,
                            borderRadius: const BorderRadius.vertical(
                                top: Radius.circular(4)),
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(b.label,
                      style: TextStyle(
                          fontSize: 10, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Month chips — `.month-chips` / `.month-chip` (:760-762)
// ---------------------------------------------------------------------------

class StudentMonthChips extends StatelessWidget {
  const StudentMonthChips({
    super.key,
    required this.months,
    required this.selected,
    required this.onSelect,
  });

  /// `YYYY-MM` values, newest first (the backend's `meta.months` order).
  final List<String> months;
  final String selected;
  final void Function(String ym) onSelect;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (months.isEmpty) return const SizedBox.shrink();
    return SizedBox(
      height: 40,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: months.length,
        separatorBuilder: (_, __) => const SizedBox(width: 8), // `:760` gap 8
        itemBuilder: (_, i) {
          final m = months[i];
          final active = m == selected;
          return EdumidPressable(
            onTap: () => onSelect(m),
            hoverLift: false,
            child: Container(
              alignment: Alignment.center,
              padding:
                  const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
              decoration: BoxDecoration(
                color: active ? cs.secondaryContainer : Colors.transparent,
                borderRadius: BorderRadius.circular(999),
                border: Border.all(
                    color: active ? Colors.transparent : cs.outlineVariant),
              ),
              child: Text(
                sMonthLabel(m),
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: active ? cs.onSecondaryContainer : cs.onSurfaceVariant,
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 4-up attendance stat tile — `.att-stats` / `.att-stat` (:763-766)
// ---------------------------------------------------------------------------

class StudentStatTile extends StatelessWidget {
  const StudentStatTile({
    super.key,
    required this.value,
    required this.label,
    required this.color,
  });

  final String value;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
      decoration: BoxDecoration(
        color: cs.surfaceContainer,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          CountUpText(value,
              style: TextStyle(
                  fontSize: 18, fontWeight: FontWeight.w800, color: color)),
          const SizedBox(height: 2),
          Text(label,
              style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Calendar — `.cal-dow` / `.cal-grid` / `.cal-cell` / `.cal-legend` (:767-778)
// ---------------------------------------------------------------------------

class StudentCalendar extends StatelessWidget {
  const StudentCalendar({
    super.key,
    required this.month,
    required this.statusByDay,
  });

  /// `YYYY-MM`.
  final String month;

  /// day-of-month → `present|absent|late|leave` (only the days the backend
  /// actually returned).
  final Map<int, String> statusByDay;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final parts = month.split('-');
    final y = int.tryParse(parts.isNotEmpty ? parts[0] : '') ?? 0;
    final m = int.tryParse(parts.length > 1 ? parts[1] : '') ?? 1;
    if (y == 0) return const SizedBox.shrink();
    final first = DateTime(y, m, 1);
    final daysInMonth = DateTime(y, m + 1, 0).day;
    // The prototype's grid starts on Sunday: `startWeekday` = weekday % 7.
    final lead = first.weekday % 7;

    final cells = <Widget>[
      for (var i = 0; i < lead; i++) const SizedBox.shrink(),
      for (var d = 1; d <= daysInMonth; d++) _cell(context, cs, d),
    ];
    // Pad to whole weeks like the prototype (`while (cellCount % 7 !== 0)`).
    while (cells.length % 7 != 0) {
      cells.add(const SizedBox.shrink());
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            for (final d in const ['S', 'M', 'T', 'W', 'T', 'F', 'S'])
              Expanded(
                child: Center(
                  child: Text(d,
                      style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurfaceVariant)),
                ),
              ),
          ],
        ),
        const SizedBox(height: 4),
        GridView.count(
          crossAxisCount: 7,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 4,
          crossAxisSpacing: 4,
          children: cells,
        ),
        const SizedBox(height: 12),
        Wrap(spacing: 12, runSpacing: 6, children: [
          _legend(context, cs.primary, 'Present'),
          _legend(context, cs.errorContainer, 'Absent'),
          _legend(context, cs.tertiaryContainer, 'Leave'),
          _legend(context, cs.secondary, 'Late'),
          _legend(context, cs.surfaceContainerLow, 'Weekend'),
        ]),
      ],
    );
  }

  Widget _cell(BuildContext context, ColorScheme cs, int day) {
    final status = statusByDay[day];
    final parts = month.split('-');
    final dow = DateTime(int.tryParse(parts[0]) ?? 0,
            int.tryParse(parts.length > 1 ? parts[1] : '1') ?? 1, day)
        .weekday;
    final weekend = dow > 5; // Sat/Sun — `:775` cal-cell.weekend
    final (bg, fg) = switch (status) {
      'present' => (cs.primary, cs.onPrimary),
      'absent' => (cs.errorContainer, cs.onErrorContainer),
      'leave' => (cs.tertiaryContainer, cs.onTertiaryContainer),
      'late' => (cs.secondary, cs.onSecondary),
      _ => weekend
          ? (cs.surfaceContainerLow, cs.outline)
          : (cs.surfaceContainerHigh, cs.onSurfaceVariant),
    };
    return Container(
      alignment: Alignment.center,
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(9)),
      child: Text('$day',
          style: TextStyle(
              fontSize: 12, fontWeight: FontWeight.w600, color: fg)),
    );
  }

  Widget _legend(BuildContext context, Color color, String label) {
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Container(
        width: 12,
        height: 12,
        decoration:
            BoxDecoration(color: color, borderRadius: BorderRadius.circular(4)),
      ),
      const SizedBox(width: 5),
      Text(label,
          style: TextStyle(
              fontSize: 11,
              color: Theme.of(context).colorScheme.onSurfaceVariant)),
    ]);
  }
}

// ---------------------------------------------------------------------------
// Status flow — `.status-flow` (:720-727)
// ---------------------------------------------------------------------------

class StudentFlowStep {
  const StudentFlowStep(this.label, this.state);

  final String label;

  /// `done` | `current` | `todo` (the backend's own `steps[].state`).
  final String state;
}

class StudentStatusFlow extends StatelessWidget {
  const StudentStatusFlow({super.key, required this.steps});

  final List<StudentFlowStep> steps;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final children = <Widget>[];
    for (var i = 0; i < steps.length; i++) {
      final s = steps[i];
      final done = s.state == 'done';
      final current = s.state == 'current';
      children.add(Expanded(
        child: Column(children: [
          Container(
            width: 14, // `:722` sf-dot 14px
            height: 14,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: done
                  ? cs.primary
                  : current
                      ? cs.primaryContainer
                      : cs.outlineVariant,
              border: Border.all(
                  color: done || current ? cs.primary : cs.outlineVariant,
                  width: 2),
              boxShadow: current
                  ? [BoxShadow(color: cs.primaryContainer, spreadRadius: 3)]
                  : null,
            ),
          ),
          const SizedBox(height: 5),
          Text(
            s.label,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 9, color: cs.onSurfaceVariant),
          ),
        ]),
      ));
      if (i < steps.length - 1) {
        children.add(Container(
          width: 16,
          height: 2,
          margin: const EdgeInsets.only(top: 6),
          color: cs.outlineVariant,
        ));
      }
    }
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: children);
  }
}

// ---------------------------------------------------------------------------
// Timetable row — `.tt-row` (:794-800)
// ---------------------------------------------------------------------------

class StudentTtRow extends StatelessWidget {
  const StudentTtRow({
    super.key,
    required this.start,
    required this.end,
    required this.period,
    required this.subject,
    required this.meta,
  });

  final String start;
  final String end;
  final String period;
  final String subject;
  final String meta;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 11),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 52, // `:795` .tt-time{width:52px}
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(start,
                  style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurfaceVariant)),
              Text(end,
                  style: TextStyle(
                      fontSize: 10,
                      color: cs.onSurfaceVariant.withOpacity(.7))),
            ]),
          ),
          Container(
            width: 26, // `:797` .tt-no{width:26px}
            height: 26,
            alignment: Alignment.center,
            decoration: BoxDecoration(
                color: cs.secondaryContainer, shape: BoxShape.circle),
            child: Text(period,
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: cs.onSecondaryContainer)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(subject,
                    style: const TextStyle(
                        fontSize: 14, fontWeight: FontWeight.w600)),
                const SizedBox(height: 2),
                Text(meta,
                    style: TextStyle(
                        fontSize: 12, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Profile row — `.pf-row` (:781-785)
// ---------------------------------------------------------------------------

class StudentPfRow extends StatelessWidget {
  const StudentPfRow({
    super.key,
    required this.label,
    required this.value,
    this.muted = false,
  });

  final String label;
  final String value;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 9),
      decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: cs.outlineVariant))),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label,
            style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: TextStyle(
              fontSize: 13,
              fontWeight: muted ? FontWeight.w400 : FontWeight.w600,
              color: muted ? cs.onSurfaceVariant : cs.onSurface,
            ),
          ),
        ),
      ]),
    );
  }
}

/// `.pf-sec-title` (:779) — the numbered section label.
class StudentSectionTitle extends StatelessWidget {
  const StudentSectionTitle({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 18, bottom: 8),
      child: Text(
        text.toUpperCase(),
        style: TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w700,
          letterSpacing: .04,
          color: Theme.of(context).colorScheme.primary,
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// List row — `.list-item` (:1000s, More hub)
// ---------------------------------------------------------------------------

class StudentListRow extends StatelessWidget {
  const StudentListRow({
    super.key,
    required this.icon,
    required this.title,
    required this.sub,
    this.onTap,
  });

  final IconData icon;
  final String title;
  final String sub;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Row(children: [
          EdumidIconChip(
            size: 40,
            radius: 12,
            child: IconMotion(
              kind: motionForKey(title),
              child: Icon(icon, size: 20),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: const TextStyle(
                        fontSize: 14, fontWeight: FontWeight.w600)),
                Text(sub,
                    style:
                        TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Icon(Icons.chevron_right, size: 18, color: cs.onSurfaceVariant),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Honest empty card — a section the backend returned empty
// ---------------------------------------------------------------------------

class StudentEmptyCard extends StatelessWidget {
  const StudentEmptyCard({
    super.key,
    required this.title,
    required this.reason,
    this.icon = Icons.info_outline,
  });

  final String title;

  /// The backend's own `meta.reason` (e.g. `no-attendance-rows`).
  final String reason;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return EdumidHudCard(
      padding: const EdgeInsets.all(14),
      child: Row(children: [
        EdumidIconChip(size: 40, radius: 12, child: Icon(icon, size: 20)),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title,
                  style: const TextStyle(
                      fontSize: 14, fontWeight: FontWeight.w600)),
              Text('Reason: $reason · $sDash',
                  style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
            ],
          ),
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------------------
// Dialogs wired to REAL endpoints (no "no endpoint" dead ends)
// ---------------------------------------------------------------------------

/// The prototype's attendance-correction dialog (`openCorrectionDialog`,
/// `:4187-4203`) → `POST /corrections` with `raised_by_role: student`
/// (`corrections.controller.ts:35`, mixed-actor route — a student IS an
/// approved raiser).
Future<bool> showStudentCorrectionDialog(
  BuildContext context, {
  required Api api,
  required String studentId,
  String field = 'attendance',
  String? defaultDate,
  String title = 'Attendance correction request',
}) async {
  final dateC = TextEditingController(text: defaultDate ?? '');
  final noteC = TextEditingController();
  var issue = 'Marked absent in error';
  const issues = [
    'Marked absent in error',
    'Leave not recorded',
    'Late arrival not recorded',
    'Wrong working-day count',
  ];
  String? error;
  var busy = false;

  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setLocal) => AlertDialog(
        title: Text(title),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            TextField(
              controller: dateC,
              decoration: const InputDecoration(
                  labelText: 'Date (YYYY-MM-DD)',
                  prefixIcon: Icon(Icons.calendar_today_outlined)),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              value: issue,
              decoration: const InputDecoration(labelText: 'Issue'),
              items: [
                for (final i in issues)
                  DropdownMenuItem(value: i, child: Text(i)),
              ],
              onChanged: (v) {
                if (v != null) setLocal(() => issue = v);
              },
            ),
            const SizedBox(height: 12),
            TextField(
              controller: noteC,
              maxLines: 2,
              decoration: const InputDecoration(
                  labelText: 'Note (optional)',
                  hintText: 'Explain the discrepancy for the class teacher'),
            ),
            if (error != null) ...[
              const SizedBox(height: 10),
              Text(error!,
                  style: TextStyle(
                      color: Theme.of(ctx).colorScheme.error, fontSize: 12)),
            ],
          ]),
        ),
        actions: [
          TextButton(
              onPressed: busy ? null : () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(
            onPressed: busy
                ? null
                : () async {
                    if (studentId.isEmpty) {
                      setLocal(() =>
                          error = 'Your student record id is missing.');
                      return;
                    }
                    setLocal(() {
                      busy = true;
                      error = null;
                    });
                    try {
                      await api.raiseCorrection(
                        studentId: studentId,
                        field: field,
                        oldValue: dateC.text.trim().isEmpty
                            ? null
                            : '${dateC.text.trim()} · $issue',
                        newValue: issue,
                        note: noteC.text.trim().isEmpty
                            ? null
                            : noteC.text.trim(),
                        raisedByRole: 'student',
                      );
                      if (ctx.mounted) Navigator.pop(ctx, true);
                    } catch (e) {
                      setLocal(() {
                        busy = false;
                        error = '$e';
                      });
                    }
                  },
            child: Text(busy ? 'Sending…' : 'Submit'),
          ),
        ],
      ),
    ),
  );
  return ok == true;
}

/// The prototype's reprint dialog (`openReprintDialog`, `:4131-4148`) →
/// `POST /student/id-card/reprint` (`student.controller.ts` `id-card/reprint`,
/// `{reason, quantity?, note?}`; 201 = the request is in the pipeline).
Future<bool> showStudentReprintDialog(
  BuildContext context, {
  required Api api,
}) async {
  final qtyC = TextEditingController(text: '1');
  final noteC = TextEditingController();
  var reason = 'Damaged card';
  const reasons = [
    'Damaged card',
    'Lost card',
    'Photo change',
    'Name / detail correction',
  ];
  String? error;
  var busy = false;

  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setLocal) => AlertDialog(
        title: const Text('New reprint request'),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            DropdownButtonFormField<String>(
              value: reason,
              decoration: const InputDecoration(labelText: 'Reason'),
              items: [
                for (final r in reasons)
                  DropdownMenuItem(value: r, child: Text(r)),
              ],
              onChanged: (v) {
                if (v != null) setLocal(() => reason = v);
              },
            ),
            const SizedBox(height: 12),
            TextField(
              controller: qtyC,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                  labelText: 'Quantity',
                  prefixIcon: Icon(Icons.badge_outlined)),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: noteC,
              maxLines: 2,
              decoration: const InputDecoration(
                  labelText: 'Notes (optional)',
                  hintText: 'Anything the teacher or Principal should know'),
            ),
            if (error != null) ...[
              const SizedBox(height: 10),
              Text(error!,
                  style: TextStyle(
                      color: Theme.of(ctx).colorScheme.error, fontSize: 12)),
            ],
          ]),
        ),
        actions: [
          TextButton(
              onPressed: busy ? null : () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(
            onPressed: busy
                ? null
                : () async {
                    setLocal(() {
                      busy = true;
                      error = null;
                    });
                    try {
                      final q = int.tryParse(qtyC.text.trim()) ?? 1;
                      await api.studentReprint(reason,
                          quantity: q.clamp(1, 5), note: noteC.text);
                      if (ctx.mounted) Navigator.pop(ctx, true);
                    } catch (e) {
                      setLocal(() {
                        busy = false;
                        error = '$e';
                      });
                    }
                  },
            child: Text(busy ? 'Sending…' : 'Submit'),
          ),
        ],
      ),
    ),
  );
  return ok == true;
}

/// The prototype's "Contact school" sheet (`openContactSheet`, `:4251-4269`).
/// Every row renders a REAL value or `—`; the sheet never invents a helpline.
Future<void> showStudentContactSheet(
  BuildContext context, {
  required String schoolName,
  required String schoolCode,
  String? phone,
  String? email,
}) {
  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    builder: (ctx) {
      final cs = Theme.of(ctx).colorScheme;
      Widget row(IconData icon, String label, String value) => ListTile(
            leading: EdumidIconChip(
                size: 40, radius: 12, child: Icon(icon, size: 20)),
            title: Text(label),
            subtitle: Text(value,
                style: TextStyle(
                    color: value == sDash ? cs.outline : cs.onSurfaceVariant)),
          );
      return SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Contact $schoolName',
                      style: Theme.of(ctx).textTheme.titleMedium),
                  Text('Permission-gated — shown to you by school policy.',
                      style: TextStyle(
                          fontSize: 12, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            row(Icons.school_outlined, 'School', '$schoolName · $schoolCode'),
            row(Icons.phone_outlined, 'School office', phone ?? sDash),
            row(Icons.mail_outline, 'Email', email ?? sDash),
            row(Icons.directions_bus_outlined, 'Transport desk', sDash),
            const SizedBox(height: 8),
          ],
        ),
      );
    },
  );
}

/// Staggered entrance for a screen's sections — the prototype's
/// `animation-delay: calc(var(--i) * 45ms)` (`:649`). Children are stretched to
/// the full width (a [Column] with `start` alignment would shrink every card).
class StudentStagger extends StatelessWidget {
  const StudentStagger({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < children.length; i++)
          mp.off
              ? children[i]
              : EdumidScreenEnter(
                  duration: EdumidMotion.standard,
                  delay: Duration(milliseconds: 45 * i),
                  child: children[i],
                ),
      ],
    );
  }
}

