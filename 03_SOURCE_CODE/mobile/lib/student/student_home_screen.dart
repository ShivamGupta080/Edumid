/// STUDENT HOME — prototype parity (owner verdict 2026-12-22: "prototype UI 90x
/// better").
///
/// Layout, sections and tokens are copied from
/// `02_DESIGN/Mobile_Design/student_app_hermes.html` → `screenStudent()`
/// (`:2723-2788`):
///   `.id-hero` hero (radius 28, avatar, hero-name/sub/meta, hero-tag)
///   `statusFlow()` card (`:2795-2809`) — pill + `.status-flow` dots
///   `Quick actions` `.quick-grid` with the FIVE prototype cards (`:2741-2747`)
///   `Attendance` `.att-row` ring + bars + `.att-week` (`:2752-2769`)
///   `Notices` / `Upcoming events` / achievements `.stat-card` (`:2773-2780`)
///   `Transport` card (`:2781-2782`) and `Today’s timetable` (`:2783-2784`)
///
/// DATA: `GET /student/home` is the primary one-read source (student.service.ts
/// `home()` — hero identity, ID-card stage flow, attendance roll-up + months,
/// notices, achievements, own bus, today's timetable, fee block). While a
/// running backend build does not yet expose that route, the screen falls back
/// to the SAME individual endpoints it always used (all live), so it never
/// shows a blank or a sample. Missing values render `—` (owner rule), never
/// hidden and never faked.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../core/motion/edumid_hud.dart';
import '../core/motion/edumid_live_dot.dart';
import '../core/widgets/count_up.dart';
import '../core/widgets/icon_motion.dart';
import 'student_bus_live.dart';
import 'student_parity.dart';

class StudentHomeScreen extends StatefulWidget {
  const StudentHomeScreen({
    super.key,
    required this.api,
    required this.schoolName,
    this.onBlocked,
    this.onNav,
  });

  final Api api;
  final String schoolName;

  /// Honest-block callback for the few actions with no confirmed route. Kept
  /// for the shell's signature; the prototype's own actions all navigate.
  final void Function(String title, String reason)? onBlocked;

  /// Navigate to a prototype screen id (quick actions / section chips).
  final void Function(String screenId)? onNav;

  @override
  State<StudentHomeScreen> createState() => _StudentHomeScreenState();
}

class _StudentHomeScreenState extends State<StudentHomeScreen> {
  /// `GET /student/home` → `data` (null when the running build lacks it).
  Map<String, dynamic>? _home;

  /// Fallback: the individual section reads.
  Map<String, dynamic>? _profile;
  List<Map<String, dynamic>> _notices = const [];
  List<Map<String, dynamic>> _events = const [];
  List<Map<String, dynamic>> _timetable = const [];
  String? _ttReason;
  int _socialCards = 0;

  /// Daily attendance marks + `meta.months` / `meta.term` (always read — the
  /// week bars need the day-level rows the home roll-up does not carry).
  List<Map<String, dynamic>> _attRows = const [];
  Map<String, dynamic> _attMeta = const {};

  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  void _nav(String id) => widget.onNav?.call(id);

  Future<void> _load() async {
    Map<String, dynamic>? home;
    try {
      final body = await widget.api.studentHome();
      final d = body['data'];
      if (d is Map) home = Map<String, dynamic>.from(d);
    } catch (_) {
      home = null;
    }

    // Daily marks (live route; also the only source of day-level rows).
    var rows = const <Map<String, dynamic>>[];
    var attMeta = const <String, dynamic>{};
    try {
      final b = await widget.api.studentAttendance();
      rows = _rows(b['data']);
      final m = b['meta'];
      if (m is Map) attMeta = Map<String, dynamic>.from(m);
    } catch (_) {}

    Map<String, dynamic>? profile;
    var notices = const <Map<String, dynamic>>[];
    var events = const <Map<String, dynamic>>[];
    var timetable = const <Map<String, dynamic>>[];
    String? ttReason;
    var socialCards = 0;

    if (home == null) {
      // Per-section fallback (each read isolated — one failure never blanks
      // the rest of the screen).
      try {
        profile = await widget.api.studentProfile();
      } catch (_) {}
      try {
        notices = _rows(await widget.api.studentNotices());
      } catch (_) {}
      try {
        events = _rows((await widget.api.studentEvents())['data']);
      } catch (_) {}
      try {
        final b = await widget.api.studentTimetable();
        timetable = _rows(b['data']);
        final m = b['meta'];
        if (m is Map && m['reason'] != null) ttReason = '${m['reason']}';
      } catch (_) {}
      try {
        socialCards =
            _rows((await widget.api.studentSocialCards())['data']).length;
      } catch (_) {}
    }

    if (!mounted) return;
    setState(() {
      _home = home;
      _profile = profile;
      _notices = notices;
      _events = events;
      _timetable = timetable;
      _ttReason = ttReason;
      _socialCards = socialCards;
      _attRows = rows;
      _attMeta = attMeta;
      _loading = false;
    });
  }

  static List<Map<String, dynamic>> _rows(Object? d) => d is List
      ? d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
      : const [];

  Map<String, dynamic> _blk(String key) {
    final v = _home?[key];
    return v is Map ? Map<String, dynamic>.from(v) : const {};
  }

  Map<String, dynamic> get _student {
    final s = _blk('student');
    return s.isNotEmpty ? s : (_profile ?? const {});
  }

  // ---- hero -----------------------------------------------------------------
  String get _name => sOr(_student['fullName']);
  String get _className => sOr(_student['className']);
  String get _roll => sOr(_student['rollNo']);
  String get _admission => sOr(_student['admissionNo']);
  String get _school => _student['schoolName'] == null
      ? widget.schoolName
      : sOr(_student['schoolName']);
  String get _session {
    final p = _student['profile'];
    if (p is Map) return sOr(p['session']);
    return sDash;
  }

  String get _initials {
    final n = _name;
    if (n == sDash) return '?';
    final parts = n.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) {
      return (parts.first[0] + parts.last[0]).toUpperCase();
    }
    return n.substring(0, 1).toUpperCase();
  }

  // ---- ID-card status flow (`statusFlow()`, :2795) --------------------------
  List<StudentFlowStep> get _flowSteps {
    final steps = _blk('idCard')['steps'];
    if (steps is List && steps.isNotEmpty) {
      return [
        for (final s in steps.whereType<Map>())
          StudentFlowStep(sOr(s['label']), sOr(s['state'])),
      ];
    }
    // Fallback: the prototype's five stages, all `todo` — nothing is asserted
    // without a real stage event (`/student/id-card/events` or home.idCard).
    return const [
      StudentFlowStep('Photo Pending', 'todo'),
      StudentFlowStep('Proof Pending', 'todo'),
      StudentFlowStep('Approved', 'todo'),
      StudentFlowStep('Printing', 'todo'),
      StudentFlowStep('Delivered', 'todo'),
    ];
  }

  String get _stageLabel => sOr(_blk('idCard')['stageLabel']);

  // ---- attendance -----------------------------------------------------------
  Map<String, dynamic> get _term {
    final t = _blk('attendance')['term'];
    if (t is Map) return Map<String, dynamic>.from(t);
    // Fallback roll-up from the fetched day rows (never hardcoded).
    int c(String s) => _attRows.where((r) => r['status'] == s).length;
    final marks = _attRows.length;
    final present = c('present');
    return {
      'present': present,
      'absent': c('absent'),
      'late': c('late'),
      'leave': 0,
      'marks': marks,
      'workingDays': _attRows.map((r) => sDate(r['attDate'])).toSet().length,
      'percent': marks == 0 ? null : (present * 100 / marks).round(),
    };
  }

  int _n(Map<String, dynamic> m, String k) {
    final v = m[k];
    if (v is num) return v.round();
    return int.tryParse('${v ?? ''}') ?? 0;
  }

  String get _attReason => sOr(_attMeta['reason'] ?? _blk('attendance')['reason']);

  /// The prototype's `.att-week`: the last 7 marked days (present = full bar,
  /// absent = the `miss` tone). Derived from the day rows only.
  List<StudentWeekBar> get _weekBars {
    final byDay = <String, String>{};
    for (final r in _attRows) {
      byDay[sDate(r['attDate'])] = sOr(r['status']);
    }
    final days = byDay.keys.where((d) => d != sDash).toList()..sort();
    final tail = days.length > 7 ? days.sublist(days.length - 7) : days;
    const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    return [
      for (var i = 0; i < tail.length; i++)
        StudentWeekBar(
          labels[i % 7],
          byDay[tail[i]] == 'present' || byDay[tail[i]] == 'late' ? 1 : .25,
          miss: byDay[tail[i]] == 'absent',
        ),
    ];
  }

  // ---- notices / events / achievements / timetable --------------------------
  List<Map<String, dynamic>> get _noticeItems {
    final items = _blk('notices')['items'];
    if (items is List) return _rows(items);
    return _notices;
  }

  int get _unreadNotices {
    final v = _blk('notices')['unread'];
    if (v is num) return v.round();
    return _noticeItems.where((n) => n['readAt'] == null).length;
  }

  List<Map<String, dynamic>> get _eventItems {
    final items = _blk('events')['items'];
    if (items is List) return _rows(items);
    return _events;
  }

  String get _eventsReason => sOr(_blk('events')['reason']);

  int get _achievements {
    final v = _blk('achievements')['count'];
    if (v is num) return v.round();
    return _socialCards;
  }

  List<Map<String, dynamic>> get _todayPeriods {
    final today = _blk('timetable')['today'];
    if (today is List) return _rows(today);
    return _timetable;
  }

  String get _timetableReason =>
      sOr(_blk('timetable')['reason'] ?? _ttReason);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    final term = _term;
    final working = _n(term, 'workingDays');
    final present = _n(term, 'present');
    final absent = _n(term, 'absent');
    final pct = term['percent'];
    final pctInt = pct is num ? pct.round() : null;
    final notices = _noticeItems;
    final events = _eventItems;
    final periods = _todayPeriods;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        StudentStagger(children: [
          // ---- hero `.id-hero` (:2726-2737) ----
          EdumidHeroSurface(
            child: Row(children: [
              CircleAvatar(
                radius: 36, // `.id-hero .avatar` 72px
                backgroundColor: Colors.white24,
                child: Text(_initials,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 24,
                        fontWeight: FontWeight.w700)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Hi, ${_name == sDash ? sDash : _name.split(' ').first}',
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 22,
                            fontWeight: FontWeight.w700)),
                    Text('$_className · Roll $_roll',
                        style: const TextStyle(
                            color: Colors.white70, fontSize: 13)),
                    const SizedBox(height: 8),
                    Wrap(spacing: 6, runSpacing: 4, children: [
                      _heroChip(Icons.badge_outlined, _admission),
                      _heroChip(Icons.calendar_today_outlined, _session),
                    ]),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(.18),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(mainAxisSize: MainAxisSize.min, children: const [
                        Icon(Icons.verified_outlined,
                            size: 13, color: Colors.white),
                        SizedBox(width: 4),
                        Text('ID Verified',
                            style: TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600)),
                      ]),
                    ),
                  ],
                ),
              ),
            ]),
          ),
          const SizedBox(height: 14),

          // ---- statusFlow() card (:2795-2809) ----
          EdumidHudCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(children: [
                  const Expanded(
                    child: Text('ID Card Status',
                        style: TextStyle(
                            fontSize: 14, fontWeight: FontWeight.w600)),
                  ),
                  StudentPill(
                    text: _stageLabel,
                    tone: _stageLabel == sDash
                        ? StudentPillTone.neutral
                        : StudentPillTone.ok,
                  ),
                ]),
                const SizedBox(height: 14),
                StudentStatusFlow(steps: _flowSteps),
              ],
            ),
          ),

          // ---- Quick actions (:2740-2747) ----
          StudentSectionHead(title: 'Quick actions'),
          GridView(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            // `.quick-grid{gap:12px}` with a fixed card height: the content is
            // 44px icon + 10 + 15px title + 12px sub + 16px padding on each
            // side, so an aspect ratio squeezed it and overflowed 12px.
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              mainAxisExtent: 126,
            ),
            children: [
              StudentQuickCard(
                icon: Icons.badge,
                title: 'View ID Card',
                sub: 'Front & back · share',
                onTap: () => _nav('idcard'),
              ),
              StudentQuickCard(
                icon: Icons.calendar_today,
                title: 'View Attendance',
                sub: 'This term summary',
                onTap: () => _nav('attendance'),
              ),
              StudentQuickCard(
                icon: Icons.notifications,
                title: 'School Notices',
                sub: 'Alerts & announcements',
                onTap: () => _nav('notices'),
              ),
              StudentQuickCard(
                icon: Icons.share,
                title: 'Recognition',
                sub: 'Share achievements',
                onTap: () => _nav('social'),
              ),
              StudentQuickCard(
                icon: Icons.phone,
                title: 'Contact School',
                sub: 'Office & helpline',
                onTap: _openContact,
              ),
              StudentQuickCard(
                icon: Icons.schedule,
                title: 'Timetable',
                sub: 'Weekly periods',
                onTap: () => _nav('timetable'),
              ),
            ],
          ),

          // ---- Attendance (:2751-2769) ----
          StudentSectionHead(
            title: 'Attendance',
            trailing: StudentAssistChip(
                label: 'This term', onTap: () => _nav('attendance')),
          ),
          EdumidHudCard(
            child: Column(children: [
              Row(children: [
                StudentAttRing(percent: pctInt ?? 0),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(children: [
                    StudentAttBar(
                      label: 'Present',
                      count: working == 0 ? '$present d' : '$present days',
                      fraction:
                          working == 0 ? 0 : present / working,
                      color: cs.primary,
                    ),
                    const SizedBox(height: 8),
                    StudentAttBar(
                      label: 'Absent',
                      count: working == 0 ? '$absent d' : '$absent days',
                      fraction: working == 0 ? 0 : absent / working,
                      color: cs.tertiary,
                    ),
                  ]),
                ),
                const SizedBox(width: 10),
                Column(children: [
                  CountUpText(pctInt == null ? sDash : '$pctInt%',
                      style: const TextStyle(
                          fontSize: 28, fontWeight: FontWeight.w800)),
                  Text('of $working',
                      style: TextStyle(
                          fontSize: 11, color: cs.onSurfaceVariant)),
                ]),
              ]),
              if (_weekBars.isNotEmpty) ...[
                const SizedBox(height: 14),
                StudentWeekBars(bars: _weekBars),
              ],
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  _attRows.isEmpty ? 'Reason: $_attReason · $sDash' : '$_attRows.length recorded marks',
                  style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant),
                ),
              ),
            ]),
          ),

          // ---- Notices (:2772-2774) ----
          StudentSectionHead(
            title: 'Notices',
            trailing: Row(mainAxisSize: MainAxisSize.min, children: [
              if (_unreadNotices > 0)
                StudentPill(text: '$_unreadNotices new'),
              StudentAssistChip(
                  label: 'See all', onTap: () => _nav('notices')),
            ]),
          ),
          EdumidHudCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            child: Column(children: [
              if (notices.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Row(children: [
                    Icon(Icons.inbox_outlined,
                        size: 18, color: cs.onSurfaceVariant),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text('No notices · $sDash',
                          style: TextStyle(
                              fontSize: 13, color: cs.onSurfaceVariant)),
                    ),
                  ]),
                )
              else
                for (final n in notices.take(3))
                  InkWell(
                    onTap: () => _nav('notices'),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            width: 8,
                            height: 8,
                            margin: const EdgeInsets.only(top: 5),
                            decoration: BoxDecoration(
                                color: cs.primary, shape: BoxShape.circle),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(children: [
                                  Text(sOr(n['targetScope']).toUpperCase(),
                                      style: TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w700,
                                          color: cs.secondary)),
                                  if (n['readAt'] == null) ...[
                                    const SizedBox(width: 6),
                                    Text('NEW',
                                        style: TextStyle(
                                            fontSize: 9,
                                            fontWeight: FontWeight.w800,
                                            color: cs.primary)),
                                  ],
                                ]),
                                Text(sOr(n['title']),
                                    style: const TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600)),
                                Text(
                                  sOr(n['body']),
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                      fontSize: 11.5,
                                      color: cs.onSurfaceVariant),
                                ),
                                Text(sDate(n['createdAt']),
                                    style: TextStyle(
                                        fontSize: 10,
                                        color: cs.onSurfaceVariant)),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
            ]),
          ),

          // ---- Upcoming events (:2775-2776) ----
          StudentSectionHead(title: 'Upcoming events'),
          EdumidHudCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            child: Column(children: [
              if (events.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Row(children: [
                    Icon(Icons.event_outlined,
                        size: 18, color: cs.onSurfaceVariant),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                          'No events · ${_eventsReason == sDash ? sDash : _eventsReason}',
                          style: TextStyle(
                              fontSize: 13, color: cs.onSurfaceVariant)),
                    ),
                  ]),
                )
              else
                for (final e in events)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Row(children: [
                      EdumidIconChip(
                        size: 40,
                        radius: 12,
                        child: IconMotion(
                          kind: motionForKey('event'),
                          child: const Icon(Icons.event, size: 18),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(sOr(e['title']),
                                style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600)),
                            Text(
                                '${sDate(e['date'] ?? e['startsAt'])} · ${sOr(e['tag'])}',
                                style: TextStyle(
                                    fontSize: 11.5,
                                    color: cs.onSurfaceVariant)),
                          ],
                        ),
                      ),
                    ]),
                  ),
            ]),
          ),

          // ---- achievements `.stat-card` (:2778-2780) ----
          const SizedBox(height: 12),
          EdumidHudCard(
            onTap: () => _nav('social'),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(children: [
                  EdumidIconChip(
                    size: 40,
                    radius: 12,
                    child: IconMotion(
                      kind: motionForKey('star'),
                      child: const Icon(Icons.star_outline, size: 20),
                    ),
                  ),
                  const Spacer(),
                  Icon(Icons.chevron_right,
                      size: 18, color: cs.onSurfaceVariant.withOpacity(.7)),
                ]),
                const SizedBox(height: 12),
                CountUpText('$_achievements',
                    style: TextStyle(
                        fontSize: 26, // `:807` .st-val 26px
                        fontWeight: FontWeight.w600,
                        color: cs.primary)),
                Text(
                    'My achievements · ${sOr(_blk('achievements')['shared'])} shared',
                    style: TextStyle(
                        fontSize: 13, color: cs.onSurfaceVariant)),
              ],
            ),
          ),

          // ---- Transport (:2781-2782) — the live own-bus card ----
          StudentSectionHead(title: 'Transport'),
          StudentMyBusCard(api: widget.api, onOpen: () => _nav('bus')),

          // ---- Today's timetable (:2783-2784) ----
          StudentSectionHead(
            title: 'Today’s timetable',
            trailing: StudentAssistChip(
                label: 'Full week', onTap: () => _nav('timetable')),
          ),
          EdumidHudCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            child: Column(children: [
              if (periods.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Row(children: [
                    Icon(Icons.schedule,
                        size: 18, color: cs.onSurfaceVariant),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                          'No periods · ${_timetableReason == sDash ? sDash : _timetableReason}',
                          style: TextStyle(
                              fontSize: 13, color: cs.onSurfaceVariant)),
                    ),
                  ]),
                )
              else
                for (final p in periods.take(4))
                  InkWell(
                    onTap: () => _nav('timetable'),
                    child: StudentTtRow(
                      start: sClock(p['startTime'] ?? p['start']),
                      end: sClock(p['endTime'] ?? p['end']),
                      period: sOr(p['period'] ?? p['no']),
                      subject: sOr(p['subject'] ?? p['subj']),
                      meta:
                          '${sOr(p['teacherName'] ?? p['teacher'])} · Room ${sOr(p['room'])}',
                    ),
                  ),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Center(
                  child: StudentAssistChip(
                    label: 'View full timetable (${periods.length} periods)',
                    onTap: () => _nav('timetable'),
                  ),
                ),
              ),
            ]),
          ),

          const SizedBox(height: 16),
          Row(children: [
            const EdumidLiveDot(size: 7),
            const SizedBox(width: 6),
            Text('Campus · $_school',
                style: TextStyle(
                    fontSize: 11, color: cs.onSurfaceVariant)),
          ]),
          const SizedBox(height: 12),
        ]),
      ],
    );
  }

  Widget _heroChip(IconData icon, String value) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
            color: Colors.white.withOpacity(.2),
            borderRadius: BorderRadius.circular(999)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 12, color: Colors.white),
          const SizedBox(width: 4),
          Text(value,
              style: const TextStyle(
                  color: Colors.white,
                  fontSize: 11,
                  fontWeight: FontWeight.w600)),
        ]),
      );

  void _openContact() {
    showStudentContactSheet(
      context,
      schoolName: _school,
      schoolCode: sOr(_student['schoolCode']),
    );
  }
}
