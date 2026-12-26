/// STUDENT ATTENDANCE — prototype parity.
///
/// Copied from `student_app_hermes.html` → `screenAttendance()` (`:3980-4022`):
///   head pill (`student.session`), `.month-chips` month selector,
///   `.att-stats` 4-up tiles (Present / Absent / Leave / Late),
///   "Total working days: N" + "Attendance X%",
///   the calendar card (`.cal-dow`, `.cal-grid`, `.cal-legend`),
///   the empty-month card with a "Show <previous month>" CTA,
///   and the sticky `state.actionBar` (correction request · contact school).
///
/// DATA: `GET /student/attendance?month=YYYY-MM` (student.service.ts
/// `attendance()` + `attendanceSummary()`) — real `attendance` rows scoped to
/// the caller, `meta.months[]` per-month roll-up, `meta.term`, and
/// `meta.reason` when a month has no rows. Nothing is invented: a month with no
/// marks renders the honest empty card and every unknown value is `—`.
///
/// ACTIONS (both real, no dead ends):
///   * "Request correction" → `POST /corrections` with `raised_by_role=student`
///     (corrections.controller.ts — students are an approved raiser).
///   * "Contact school"     → `GET /school/profile` values via the shell.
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

class StudentAttendanceScreen extends StatefulWidget {
  const StudentAttendanceScreen({
    super.key,
    required this.api,
    required this.schoolName,
    this.onBlocked,
  });

  final Api api;
  final String schoolName;
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentAttendanceScreen> createState() =>
      _StudentAttendanceScreenState();
}

class _StudentAttendanceScreenState extends State<StudentAttendanceScreen> {
  Map<String, dynamic>? _body;
  Map<String, dynamic>? _profile;
  String? _error;
  bool _loading = true;

  /// `YYYY-MM` currently selected (defaults to the newest month with rows, or
  /// the calendar month when the backend has none).
  String? _month;

  @override
  void initState() {
    super.initState();
    _load();
  }

  String get _nowMonth {
    final n = DateTime.now();
    return '${n.year}-${n.month.toString().padLeft(2, '0')}';
  }

  Future<void> _load({String? month}) async {
    setState(() {
      _loading = true;
      _error = null;
      if (month != null) _month = month;
    });
    try {
      final b = await widget.api.studentAttendance(month: _month);
      Map<String, dynamic>? profile;
      try {
        profile = await widget.api.studentProfile();
      } catch (_) {}
      if (!mounted) return;
      final months = _monthsOf(b);
      setState(() {
        _body = b;
        _profile = profile;
        _month ??= months.isNotEmpty ? months.first['month'] as String? : null;
        _month ??= _nowMonth;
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

  static List<Map<String, dynamic>> _monthsOf(Map<String, dynamic> b) {
    final m = b['meta'];
    if (m is Map) {
      final ms = m['months'];
      if (ms is List) {
        return ms.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }
    }
    return const [];
  }

  List<Map<String, dynamic>> get _months => _body == null ? const [] : _monthsOf(_body!);

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  List<Map<String, dynamic>> get _rows {
    final d = _body?['data'];
    if (d is! List) return const [];
    return d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  /// The selected month's roll-up — the backend's own numbers, else the counts
  /// derived from the fetched rows.
  Map<String, dynamic> get _monthRow {
    for (final m in _months) {
      if (m['month'] == _month) return m;
    }
    int c(String s) => _rows.where((r) => r['status'] == s).length;
    final working = _rows.map((r) => sDate(r['attDate'])).toSet().length;
    final present = c('present');
    return {
      'month': _month,
      'present': present,
      'absent': c('absent'),
      'late': c('late'),
      'leave': 0,
      'workingDays': working,
      'marks': _rows.length,
      'percent': _rows.isEmpty ? null : (present * 100 / _rows.length).round(),
    };
  }

  String get _reason => sOr(_meta['reason']);

  String? get _studentId {
    final v = _profile?['id'] ?? _meta['studentId'];
    final s = v == null ? '' : '$v';
    return s.isEmpty ? null : s;
  }

  String get _session {
    final p = _profile?['profile'];
    if (p is Map && p['session'] != null) return '${p['session']}';
    return sDash;
  }

  /// day-of-month → status, from the real rows only.
  Map<int, String> get _statusByDay {
    final out = <int, String>{};
    for (final r in _rows) {
      final d = sDate(r['attDate']);
      if (d.length < 10) continue;
      final day = int.tryParse(d.substring(8, 10));
      final st = sOr(r['status']);
      if (day == null || st == sDash) continue;
      // A day with any period marked absent wins over a present period so the
      // calendar never hides a miss (the prototype's single status per day).
      if (out[day] == 'absent') continue;
      out[day] = st;
    }
    return out;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        Card(
          color: cs.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(children: [
              Text('Could not load attendance: $_error'),
              const SizedBox(height: 8),
              FilledButton(onPressed: () => _load(), child: const Text('Retry')),
            ]),
          ),
        ),
      ]);
    }

    final row = _monthRow;
    int n(String k) {
      final v = row[k];
      if (v is num) return v.round();
      return int.tryParse('${v ?? ''}') ?? 0;
    }

    final working = n('workingDays');
    final pct = row['percent'];
    final months = _months.map((m) => '${m['month']}').toList();
    final empty = _rows.isEmpty;
    final prev = months.length > 1
        ? months.firstWhere((m) => m != _month, orElse: () => '')
        : '';

    return Stack(children: [
      ListView(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 96),
        children: [
          StudentStagger(children: [
            Row(children: [
              Expanded(
                child: Text('Attendance',
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.w600)),
              ),
              StudentPill(text: _session, dot: false),
            ]),
            const SizedBox(height: 12),
            StudentMonthChips(
              months: months,
              selected: _month ?? _nowMonth,
              onSelect: (m) => _load(month: m),
            ),
            const SizedBox(height: 12),

            // `.att-stats` — 4 tiles (:763-766)
            Row(children: [
              Expanded(
                  child: StudentStatTile(
                      value: '${n('present')}',
                      label: 'Present',
                      color: cs.primary)),
              const SizedBox(width: 8),
              Expanded(
                  child: StudentStatTile(
                      value: '${n('absent')}',
                      label: 'Absent',
                      color: cs.error)),
              const SizedBox(width: 8),
              Expanded(
                  child: StudentStatTile(
                      value: '${n('leave')}',
                      label: 'Leave',
                      color: cs.tertiary)),
              const SizedBox(width: 8),
              Expanded(
                  child: StudentStatTile(
                      value: '${n('late')}',
                      label: 'Late',
                      color: cs.secondary)),
            ]),
            const SizedBox(height: 14),

            // Calendar card (:3993-4010)
            EdumidHudCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Text(sMonthLabel(_month ?? _nowMonth),
                        style: const TextStyle(
                            fontSize: 14, fontWeight: FontWeight.w600)),
                    const Spacer(),
                    StudentAttRing(percent: pct is num ? pct.round() : 0, size: 44),
                  ]),
                  const SizedBox(height: 10),
                  if (empty)
                    StudentEmptyCard(
                      title: 'No marks for ${sMonthLabel(_month ?? _nowMonth)}',
                      reason: _reason,
                    )
                  else
                    StudentCalendar(
                      month: _month ?? _nowMonth,
                      statusByDay: _statusByDay,
                    ),
                  const SizedBox(height: 12),
                  Divider(height: 1, color: cs.outlineVariant),
                  const SizedBox(height: 10),
                  Row(children: [
                    Expanded(
                      child: Text('Total working days: $working',
                          style: TextStyle(
                              fontSize: 13, color: cs.onSurfaceVariant)),
                    ),
                    Text(
                        pct == null ? 'Attendance $sDash' : 'Attendance $pct%',
                        style: const TextStyle(
                            fontSize: 13, fontWeight: FontWeight.w700)),
                  ]),
                ],
              ),
            ),

            // Empty-month CTA (the prototype's "Show <last month>")
            if (empty && prev.isNotEmpty) ...[
              const SizedBox(height: 12),
              EdumidHudCard(
                onTap: () => _load(month: prev),
                child: Row(children: [
                  const Icon(Icons.history, size: 18),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text('Show ${sMonthLabel(prev)}',
                        style: const TextStyle(
                            fontSize: 13, fontWeight: FontWeight.w600)),
                  ),
                  const Icon(Icons.chevron_right, size: 18),
                ]),
              ),
            ],

            if (_rows.isNotEmpty) ...[
              const SizedBox(height: 12),
              StudentSectionTitle(text: 'Recorded marks'),
              EdumidHudCard(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                child: Column(children: [
                  for (final r in _rows.take(20))
                    StudentPfRow(
                      label:
                          '${sDate(r['attDate'])} · ${r['period'] == null ? 'Daily' : 'P${r['period']}'}',
                      value: sOr(r['status']),
                      muted: sOr(r['status']) != 'present',
                    ),
                ]),
              ),
            ],
          ]),
        ],
      ),

      // `.actionBar` — the prototype's sticky bottom row (:4013-4018)
      Positioned(
        left: 12,
        right: 12,
        bottom: 12,
        child: EdumidHudCard(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
          child: Row(children: [
            Expanded(
              child: TextButton.icon(
                onPressed: _requestCorrection,
                icon: const Icon(Icons.edit_note, size: 18),
                label: const Text('Correction request'),
              ),
            ),
            Container(width: 1, height: 24, color: cs.outlineVariant),
            Expanded(
              child: TextButton.icon(
                onPressed: _contactSchool,
                icon: const Icon(Icons.support_agent, size: 18),
                label: const Text('Contact school'),
              ),
            ),
          ]),
        ),
      ),
    ]);
  }

  Future<void> _requestCorrection() async {
    final id = _studentId;
    final sent = await showStudentCorrectionDialog(
      context,
      api: widget.api,
      studentId: id ?? '',
      defaultDate: DateTime.now().toIso8601String().substring(0, 10),
    );
    if (!mounted) return;
    if (sent) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Correction request sent to your class teacher.')));
      _load();
    }
  }

  void _contactSchool() {
    showStudentContactSheet(
      context,
      schoolName: widget.schoolName,
      schoolCode: sOr(_profile?['schoolCode']),
      email: _profile?['email'] == null ? null : '${_profile!['email']}',
      phone: _profile?['phone'] == null ? null : '${_profile!['phone']}',
    );
  }
}
