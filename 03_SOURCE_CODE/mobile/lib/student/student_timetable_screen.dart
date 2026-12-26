/// STUDENT TIMETABLE — prototype parity.
///
/// Copied from `student_app_hermes.html` → `screenTimetable()` (`:3325-3346`):
/// the `.month-chips` day strip (`data-act="tt-day"`), then `.tt-row` rows —
/// `tt-time` (start / end), the `tt-no` period bubble, `tt-subj` and the
/// `tt-meta` "teacher · Room N" line — and the read-only note.
///
/// DATA HONESTY: `GET /student/timetable` (student.service.ts `timetable()` →
/// `todayTimetable()`) returns the caller's OWN class periods for **today
/// only** — the query filters `ct.day_of_week = EXTRACT(DOW FROM
/// CURRENT_DATE)`. There is no `?day=` parameter yet, so the prototype's other
/// day chips render DISABLED with the honest reason instead of repeating
/// today's rows under a wrong day. Weekly view is a backend ask (see the
/// parity report): the table already stores `class_timetable.day_of_week`.
library;

import 'package:flutter/material.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

import '../api.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/motion/edumid_hud.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import 'student_parity.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

class StudentTimetableScreen extends StatefulWidget {
  const StudentTimetableScreen({
    super.key,
    required this.api,
    required this.schoolName,
    this.onBlocked,
  });

  final Api api;
  final String schoolName;
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentTimetableScreen> createState() => _StudentTimetableScreenState();
}

class _StudentTimetableScreenState extends State<StudentTimetableScreen> {
  Map<String, dynamic>? _body;
  Map<String, dynamic>? _profile;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final b = await widget.api.studentTimetable();
      Map<String, dynamic>? profile;
      try {
        profile = await widget.api.studentProfile();
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        _body = b;
        _profile = profile;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  List<Map<String, dynamic>> get _rows {
    final d = _body?['data'];
    if (d is! List) return const [];
    return d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String get _reason => sOr(_meta['reason']);

  /// 0=Sun..6=Sat — the backend's `dayOfWeek` (migration 0046 convention).
  int get _today {
    final v = _meta['dayOfWeek'];
    if (v is num) return v.round();
    return DateTime.now().weekday % 7;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        Card(
          color: cs.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(children: [
              Text('Timetable could not be loaded: $_error'),
              const SizedBox(height: 8),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ]),
          ),
        ),
      ]);
    }

    final rows = _rows;
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    // className: API top-level className is NULL when class_id is NULL,
    // so fall back to profile JSONB 'class' field (from CSV upload).
    final className = sOr(_profile?['className']) != sDash
        ? sOr(_profile?['className'])
        : sOr(_profile?['class']);

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        StudentStagger(children: [
          Row(children: [
            Expanded(
              child: Text('Timetable',
                  style: theme.textTheme.headlineSmall
                      ?.copyWith(fontWeight: FontWeight.w600)),
            ),
            StudentPill(text: className, dot: false),
          ]),
          const SizedBox(height: 12),

          // Day strip — only TODAY is live (no `?day=` on the endpoint yet).
          SizedBox(
            height: 40,
            child: Row(children: [
              for (var i = 1; i < 7; i++)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: _dayChip(context, dayNames[i % 7], i == _today),
                ),
              Padding(
                padding: const EdgeInsets.only(right: 0),
                child: _dayChip(context, dayNames[0], _today == 0),
              ),
            ]),
          ),
          const SizedBox(height: 6),
          Text(
            'Weekly view pending: GET /student/timetable serves today only '
            '(${dayNames[_today]}) · $sDash',
            style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 12),

          if (rows.isEmpty)
            StudentEmptyCard(
              title: 'No periods today',
              reason: _reason,
            )
          else
            EdumidHudCard(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
              child: Column(children: [
                for (final r in rows)
                  StudentTtRow(
                    start: sClock(r['startTime']),
                    end: sClock(r['endTime']),
                    period: sOr(r['period']),
                    subject: sOr(r['subject']),
                    meta: '${sOr(r['teacherName'])} · Room ${sOr(r['room'])}',
                  ),
              ]),
            ),

          const SizedBox(height: 14),
          EdumidHudCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Row(children: [
              Icon(Icons.info_outline, size: 18, color: cs.onSurfaceVariant),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Read-only timetable · the school updates it centrally. '
                  'Showing only what the backend returns.',
                  style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
                ),
              ),
            ]),
          ),
        ]),
      ],
    );
  }

  Widget _dayChip(BuildContext context, String label, bool active) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      alignment: Alignment.center,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
      decoration: BoxDecoration(
        color: active ? cs.secondaryContainer : Colors.transparent,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(
            color: active ? Colors.transparent : cs.outlineVariant),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w600,
          color: active ? cs.onSecondaryContainer : cs.outline,
        ),
      ),
    );
  }
}
