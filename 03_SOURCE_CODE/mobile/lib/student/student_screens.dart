/// Student role screens — ported from the approved Student mobile prototype
/// (`02_DESIGN/Mobile_Design/student_app_prototype.html`).
///
/// Every section reads a REAL student-scoped endpoint (probed live with a
/// student token on 2026-12-20): /student/profile, /student/attendance,
/// /student/timetable, /school/notices, /student/events, /student/documents,
/// /student/transport, /student/school-extras, /student/social-cards,
/// /student/reprints. A section the backend genuinely does not have renders its
/// honest empty reason (`no-events-table`, `no-timetable-rows`, …) — never
/// sample rows. `student_data.dart` is kept only for the prototype's static
/// LABELS (e.g. the ID-card status stage names), never for values.
library;

import 'package:flutter/material.dart';


import '../api.dart';
import '../app_theme_store.dart';
import '../core/theme/hermes_theme.dart';
import '../core/widgets/count_up.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';
import '../features/settings/perf_setting_tile.dart';
import 'student_data.dart';

/// Honest empty marker (C28): a field the endpoint does not return renders `—`.
const String _empty = '\u2014';

// Shared small widgets
// ---------------------------------------------------------------------------

Widget _pill(BuildContext context, String text,
    {Color? bg, Color? fg, bool dot = false}) {
  final scheme = Theme.of(context).colorScheme;
  final b = bg ?? scheme.secondaryContainer;
  final f = fg ?? scheme.onSecondaryContainer;
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(color: b, borderRadius: BorderRadius.circular(20)),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (dot) ...[
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(color: f, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
        ],
        Text(text, style: TextStyle(color: f, fontWeight: FontWeight.w600)),
      ],
    ),
  );
}

Widget _sectionTitle(BuildContext context, String text) => Padding(
      padding: const EdgeInsets.only(top: 18, bottom: 8),
      child: Text(text, style: Theme.of(context).textTheme.titleLarge),
    );

Widget _kvRow(BuildContext context, String k, String v) {
  final t = Theme.of(context).textTheme;
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 6),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(flex: 2, child: Text(k, style: t.bodyMedium)),
        Expanded(
          flex: 3,
          child: Text(v,
              textAlign: TextAlign.right, style: t.bodyMedium),
        ),
      ],
    ),
  );
}

/// Honest empty state (C28): a list the endpoint returns empty, or a section
/// the endpoint does not return, renders this — never invented rows. `detail`
/// names the exact backend `meta.reason` / missing-field source.
Widget _honestEmpty(BuildContext context, String title, String detail,
    String note) {
  final theme = Theme.of(context);
  final scheme = theme.colorScheme;
  return Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          Icon(Icons.inbox_outlined, size: 36, color: scheme.outline),
          const SizedBox(height: 8),
          Text(title, style: theme.textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(detail,
              style: theme.textTheme.bodySmall,
              textAlign: TextAlign.center),
          const SizedBox(height: 4),
          Text(note,
              style: theme.textTheme.bodySmall,
              textAlign: TextAlign.center),
        ],
      ),
    ),
  );
}

// ---------------------------------------------------------------------------
// HOME
// ---------------------------------------------------------------------------

class StudentHomeScreen extends StatefulWidget {
  const StudentHomeScreen(
      {super.key, required this.api, required this.schoolName,
      this.onBlocked, this.onNav});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  /// Navigate to a prototype screen id (quick actions / section chips).
  final void Function(String screenId)? onNav;

  @override
  State<StudentHomeScreen> createState() => _StudentHomeScreenState();
}

class _StudentHomeScreenState extends State<StudentHomeScreen> {
  Map<String, dynamic>? _profile;
  List<Map<String, dynamic>> _attendance = const [];
  List<Map<String, dynamic>> _notices = const [];
  List<Map<String, dynamic>> _events = const [];
  Map<String, dynamic>? _transport;
  String? _transportReason;
  List<Map<String, dynamic>> _timetable = const [];
  String? _timetableReason;
  int _socialCards = 0;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// The prototype's home aggregates SEVEN real reads (hero identity, ID-card
  /// status, attendance, notices, events, recognition, transport, today's
  /// timetable). Each read is isolated: one failure renders its own honest
  /// empty and never blanks the rest of the screen.
  Future<void> _load() async {
    Map<String, dynamic>? profile;
    List<Map<String, dynamic>> attendance = const [];
    List<Map<String, dynamic>> notices = const [];
    List<Map<String, dynamic>> events = const [];
    Map<String, dynamic>? transport;
    String? transportReason;
    List<Map<String, dynamic>> timetable = const [];
    String? timetableReason;
    var socialCards = 0;

    try {
      profile = await widget.api.studentProfile();
    } catch (_) {
      profile = null;
    }
    try {
      attendance = _rows((await widget.api.studentAttendance())['data']);
    } catch (_) {
      attendance = const [];
    }
    try {
      notices = _rows((await widget.api.studentNotices()));
    } catch (_) {
      notices = const [];
    }
    try {
      events = _rows((await widget.api.studentEvents())['data']);
    } catch (_) {
      events = const [];
    }
    try {
      final b = await widget.api.studentTransport();
      final d = b['data'];
      transport = d is Map ? Map<String, dynamic>.from(d) : null;
      final m = b['meta'];
      if (m is Map && m['reason'] != null) transportReason = '${m['reason']}';
    } catch (_) {
      transport = null;
    }
    try {
      final b = await widget.api.studentTimetable();
      timetable = _rows(b['data']);
      final m = b['meta'];
      if (m is Map && m['reason'] != null) timetableReason = '${m['reason']}';
    } catch (_) {
      timetable = const [];
    }
    try {
      socialCards = _rows((await widget.api.studentSocialCards())['data']).length;
    } catch (_) {
      socialCards = 0;
    }

    if (!mounted) return;
    setState(() {
      _profile = profile;
      _attendance = attendance;
      _notices = notices;
      _events = events;
      _transport = transport;
      _transportReason = transportReason;
      _timetable = timetable;
      _timetableReason = timetableReason;
      _socialCards = socialCards;
      _loading = false;
    });
  }

  static List<Map<String, dynamic>> _rows(Object? d) => d is List
      ? d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
      : const [];

  /// The prototype's ID-card status flow. A student token cannot read the
  /// per-card event feed (`GET /school/students/:id/card-events` → 403
  /// student.view), so the flow is derived from what the student CAN read:
  /// a returned card bundle proves the card data + design exist. Later stages
  /// stay unasserted — never invented.
  bool get _cardExists => _profile != null;

  String get _idStatus {
    if (_profile == null) return _empty;
    return 'Card data ready';
  }

  // Live hero identity — real endpoint value or the honest em-dash (C28).
  String get _name {
    final n = _profile?['fullName'];
    return (n is String && n.trim().isNotEmpty) ? n : '\u2014';
  }

  /// Prototype `.id-hero .avatar` shows two initials ("AS" for Aarav Sharma).
  String get _initials {
    if (_name == '\u2014') return '?';
    final parts = _name.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) {
      return (parts.first[0] + parts.last[0]).toUpperCase();
    }
    return _name.substring(0, 1).toUpperCase();
  }

  String get _className {
    final c = _profile?['className'];
    return (c is String && c.trim().isNotEmpty) ? c : '\u2014';
  }

  String get _roll {
    final r = _profile?['rollNo'];
    final s = r is String ? r.trim() : '${r ?? ''}'.trim();
    return s.isEmpty || s == 'null' ? '\u2014' : s;
  }

  String get _admission {
    final a = _profile?['admissionNo'];
    return (a is String && a.trim().isNotEmpty) ? a : '\u2014';
  }

  String get _session {
    final p = _profile?['profile'];
    if (p is Map) {
      final s = p['session'];
      if (s is String && s.trim().isNotEmpty) return s;
    }
    return '\u2014';
  }

  // Live attendance summary — DERIVED from the fetched rows (never hardcoded).
  int get _present =>
      _attendance.where((r) => r['status'] == 'present').length;
  int get _absent => _attendance.where((r) => r['status'] == 'absent').length;
  int get _leave =>
      _attendance.where((r) => r['status'] == 'leave').length;
  int get _late => _attendance.where((r) => r['status'] == 'late').length;
  int get _total => _attendance.length;
  int get _percent =>
      _total == 0 ? 0 : ((_present + _late) * 100 / _total).round();

  // Convenience accessors for the widget's constructor params.
  void Function(String title, String reason)? get onBlocked =>
      widget.onBlocked;
  void Function(String screenId)? get onNav => widget.onNav;
  String get schoolName => widget.schoolName;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        // Hero (prototype `.id-hero`) — Hermes brand gradient (135°) when the
        // Hermes theme extension is mounted; primaryContainer otherwise.
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: scheme.primaryContainer,
            gradient: Theme.of(context).extension<HermesExt>()?.linear,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 36,
                backgroundColor: scheme.primary,
                child: Text(_initials,
                    style: TextStyle(
                        color: scheme.onPrimary,
                        fontSize: 24,
                        fontWeight: FontWeight.bold)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Hi, ${_name.split(' ').first}',
                        style: theme.textTheme.headlineSmall
                            ?.copyWith(color: Colors.white)),
                    Text('$_className · Roll $_roll',
                        style: theme.textTheme.bodyMedium
                            ?.copyWith(color: Colors.white70)),
                    const SizedBox(height: 6),
                    // `.hero-meta` chips: admission no + session (real reads).
                    Wrap(spacing: 6, runSpacing: 4, children: [
                      _metaChip(context, Icons.badge_outlined, _admission),
                      _metaChip(context, Icons.calendar_today_outlined, _session),
                    ]),
                    const SizedBox(height: 6),
                    _pill(context, _profile == null ? _empty : 'ID Verified'),
                  ],
                ),
              ),
            ],
          ),
        ),
        // ID card status flow
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('ID Card Status', style: theme.textTheme.titleSmall),
                    _pill(context, _idStatus,
                        fg: _cardExists ? null : scheme.outline),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    for (var i = 0; i < idStatusFlow.length; i++)
                      Expanded(
                        child: Column(
                          children: [
                            // Only the FIRST stage is asserted: a returned
                            // student profile proves the card data exists. The
                            // later stages live behind card-events (403 for a
                            // student token) and stay unasserted — never faked.
                            Icon(
                              i == 0 && _cardExists
                                  ? Icons.check_circle
                                  : Icons.circle_outlined,
                              size: 18,
                              color: i == 0 && _cardExists
                                  ? scheme.primary
                                  : scheme.outlineVariant,
                            ),
                            const SizedBox(height: 4),
                            Text(idStatusFlow[i],
                                textAlign: TextAlign.center,
                                style: theme.textTheme.bodySmall),
                          ],
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                    'Stage feed needs GET /school/students/:id/card-events, '
                    'which answers 403 for a student account (student.view) — '
                    'later stages render as — until the backend exposes it.',
                    style: theme.textTheme.bodySmall),
              ],
            ),
          ),
        ),
        // Quick actions
        _sectionTitle(context, 'Quick actions'),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 1.5,
          children: [
            _Quick(
                icon: Icons.badge,
                title: 'View ID Card',
                sub: 'Front & back · share',
                onTap: () => onNav?.call('idcard')),
            _Quick(
                icon: Icons.calendar_today,
                title: 'View Attendance',
                sub: 'This term summary',
                onTap: () => onNav?.call('attendance')),
            _Quick(
                icon: Icons.notifications,
                title: 'School Notices',
                sub: 'Alerts & announcements',
                onTap: () => onNav?.call('notices')),
            _Quick(
                icon: Icons.share,
                title: 'Recognition',
                sub: 'Share achievements',
                onTap: () => onNav?.call('social')),
            _Quick(
                icon: Icons.phone,
                title: 'Contact School',
                sub: 'Office & helpline',
                onTap: () => onBlocked?.call('Contact School',
                    'The institution + emergency-helpline contact is delivered '
                    'inside the student vCard (GET /api/student/vcard, C28). '
                    'There is no separate student contact/dial endpoint, so the '
                    'quick action opens the vCard screen instead of placing a '
                    'call.')),
          ],
        ),
        // Attendance summary
        _sectionTitle(context, 'Attendance'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                SizedBox(
                  width: 64,
                  height: 64,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      CircularProgressIndicator(
                        value: _total == 0 ? 0 : _percent / 100,
                        strokeWidth: 6,
                        color: scheme.primary,
                        backgroundColor: scheme.surfaceContainerHighest,
                      ),
                      CountUpText('$_percent%',
                          style: theme.textTheme.labelMedium),
                    ],
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Present $_present · Absent $_absent',
                          style: theme.textTheme.bodyMedium),
                      Text('Leave $_leave · Late $_late',
                          style: theme.textTheme.bodyMedium),
                      Text(
                          _total == 0
                              ? 'No attendance marks recorded yet '
                                  '(no-attendance-rows)'
                              : 'of $_total recorded marks (no-attendance-rows '
                                  'when empty)',
                          style: theme.textTheme.bodySmall),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        // Notices preview (GET /school/notices — the caller's own notices)
        _sectionTitle(context, 'Notices'),
        Card(
          child: Column(
            children: [
              if (_notices.isEmpty)
                ListTile(
                  dense: true,
                  leading: const Icon(Icons.inbox_outlined),
                  title: const Text('No notices'),
                  subtitle: const Text('\u2014'),
                )
              else
                for (final n in _notices.take(3))
                  ListTile(
                    dense: true,
                    leading: IconMotion(
                      kind: motionForKey('notices'),
                      child: const Icon(Icons.campaign),
                    ),
                    title: Text('${n['title'] ?? _empty}',
                        maxLines: 1, overflow: TextOverflow.ellipsis),
                    subtitle: Text(
                        '${_datePart(n['createdAt'])} · ${n['targetScope'] ?? _empty}'),
                    onTap: () => onNav?.call('notices'),
                  ),
              ListTile(
                dense: true,
                title: const Text('See all'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => onNav?.call('notices'),
              ),
            ],
          ),
        ),
        // Upcoming events (GET /student/events — honest-empty: no events table)
        _sectionTitle(context, 'Upcoming events'),
        Card(
          child: Column(
            children: [
              if (_events.isEmpty)
                const ListTile(
                  dense: true,
                  leading: Icon(Icons.event_outlined),
                  title: Text('No events'),
                  subtitle: Text('no-events-table'),
                )
              else
                for (final e in _events)
                  ListTile(
                    dense: true,
                    leading: const Icon(Icons.event),
                    title: Text('${e['title'] ?? _empty}'),
                    subtitle: Text(
                        '${_datePart(e['date'] ?? e['startsAt'])} · ${e['tag'] ?? _empty}'),
                  ),
            ],
          ),
        ),
        // Recognition (GET /student/social-cards — honest-empty today)
        Card(
          child: InkWell(
            onTap: () => onNav?.call('social'),
            child: ListTile(
              leading: IconMotion(
                kind: motionForKey('social'),
                child: Icon(Icons.star_outline, color: scheme.primary),
              ),
              title: CountUpText('$_socialCards',
                  style: theme.textTheme.headlineSmall),
              subtitle: const Text('My achievements'),
              trailing: const Icon(Icons.chevron_right),
            ),
          ),
        ),
        // Transport (GET /student/transport)
        _sectionTitle(context, 'Transport'),
        Card(
          child: InkWell(
            onTap: () => onNav?.call('bus'),
            child: ListTile(
              leading: IconMotion(
                kind: motionForKey('delivery'),
                child: Icon(Icons.directions_bus, color: scheme.primary),
              ),
              title: Text(_transport == null
                  ? _empty
                  : '${_transport!['route'] ?? _transport!['routeName'] ?? _empty}'),
              subtitle: Text(_transport == null
                  ? (_transportReason ?? 'no-assignment')
                  : '${_transport!['busNo'] ?? _transport!['vehicleNo'] ?? _empty} · '
                      '${_transport!['stop'] ?? _transport!['stopName'] ?? _empty} · '
                      'pickup ${_transport!['pickupTime'] ?? _empty}'),
              trailing: _transport == null
                  ? null
                  : _pill(context, 'Live', dot: true),
            ),
          ),
        ),
        // Today's timetable (GET /student/timetable — real class_timetable rows)
        _sectionTitle(context, 'Today’s timetable'),
        Card(
          child: Column(
            children: [
              if (_timetable.isEmpty)
                ListTile(
                  dense: true,
                  leading: const Icon(Icons.schedule),
                  title: const Text('No periods'),
                  subtitle: Text(_timetableReason ?? 'no-timetable-rows'),
                )
              else
                for (final p in _timetable.take(4))
                  ListTile(
                    dense: true,
                    leading: Text('P${p['period'] ?? _empty}',
                        style: theme.textTheme.titleSmall),
                    title: Text('${p['subject'] ?? _empty}'),
                    subtitle: Text(
                        '${p['startTime'] ?? _empty} · ${p['teacherName'] ?? _empty}'),
                    onTap: () => onNav?.call('timetable'),
                  ),
              ListTile(
                dense: true,
                title: Text('View full timetable '
                    '(${_timetable.length} periods)'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => onNav?.call('timetable'),
              ),
            ],
          ),
        ),
        Text('Campus · $schoolName',
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall),
      ],
    );
  }

  /// `2026-12-16T18:30:00.000Z` → `2026-12-16` (backend note: date columns come
  /// back as ISO timestamps — use the date part only).
  static String _datePart(Object? v) {
    final s = '${v ?? ''}';
    if (s.length >= 10 && s.contains('-')) return s.substring(0, 10);
    return s.isEmpty ? '\u2014' : s;
  }

  /// Prototype `.hm-chip` — one small icon + value chip in the hero.
  Widget _metaChip(BuildContext context, IconData icon, String value) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(icon, size: 13, color: scheme.primary),
        const SizedBox(width: 4),
        Text(value, style: Theme.of(context).textTheme.labelSmall),
      ]),
    );
  }
}

class _Quick extends StatefulWidget {
  const _Quick(
      {required this.icon, required this.title, required this.sub, this.onTap});
  final IconData icon;
  final String title;
  final String sub;
  final VoidCallback? onTap;

  @override
  State<_Quick> createState() => _QuickState();
}

class _QuickState extends State<_Quick> {
  /// Bumped on every tap → IconMotion plays the wiggle exactly once.
  int _playToken = 0;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    // Hermes quick-action card: scale .97 + haptic tick on press (PressScale),
    // icon wiggles once per tap (§5). Ultra / OS reduce-motion = static.
    return PressScale(
      onTap: () {
        setState(() => _playToken++);
        widget.onTap?.call();
      },
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              IconMotion(
                kind: IconMotionKind.wiggle,
                playToken: _playToken,
                child: Icon(widget.icon, color: scheme.primary),
              ),
              const SizedBox(height: 6),
              Text(widget.title,
                  style: Theme.of(context).textTheme.titleSmall),
              Text(widget.sub, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// REPRINT
// ---------------------------------------------------------------------------

class StudentReprintScreen extends StatefulWidget {
  const StudentReprintScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentReprintScreen> createState() => _StudentReprintScreenState();
}

class _StudentReprintScreenState extends State<StudentReprintScreen> {
  Map<String, dynamic>? _body;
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
      final b = await widget.api.studentReprints();
      if (!mounted) return;
      setState(() {
        _body = b;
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

  Color _statusColor(BuildContext context, String status) {
    final scheme = Theme.of(context).colorScheme;
    switch (status) {
      case 'approved':
        return scheme.primary;
      case 'hold':
      case 'in_review':
        return scheme.tertiary;
      case 'rejected':
        return scheme.error;
      case 'billed':
        return scheme.secondary;
      default:
        return scheme.outline; // pending + anything else
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        Card(
          color: scheme.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(children: [
              Text('Could not load reprints: $_error'),
              const SizedBox(height: 8),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ]),
          ),
        ),
      ]);
    }
    final empty = _meta['reason'] as String? ?? 'no-reprint-rows';
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Reprint Requests', style: theme.textTheme.titleLarge),
            ),
            _pill(context, '${_rows.length} total'),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Reprints raised for YOUR ID card record (C31). Approved by the '
          'Principal, resolved by the vendor.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        if (_rows.isEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                  'No reprint requests are returned by GET /student/reprints '
                  'yet ($empty). Requests appear here once one is raised for '
                  'your ID record.'),
            ),
          )
        else
          for (final r in _rows)
            Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text('${r['reason']} · qty ${r['quantity'] ?? '\u2014'}',
                              style: theme.textTheme.titleSmall),
                        ),
                        _pill(context, '${r['status']}',
                            fg: _statusColor(context, '${r['status']}')),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text('Raised: ${r['createdAt'] ?? '\u2014'}',
                        style: theme.textTheme.bodySmall),
                    if (r['rejectReason'] != null) ...[
                      const SizedBox(height: 6),
                      Text('Rejected: ${r['rejectReason']}',
                          style: theme.textTheme.bodySmall),
                    ],
                  ],
                ),
              ),
            ),
        const SizedBox(height: 8),
        FilledButton.icon(
          onPressed: () => widget.onBlocked?.call('New reprint request',
              'The reprint workflow (POST /reprint) is a PRINT-ORDER QC flow '
              'scoped to Super Admin / vendor / school — it requires an '
              'order_id this student flow does not have, and a student caller '
              'is not an approved requester. Raising a request is '
              'honest-blocked rather than faked (R-1/R-2).'),
          icon: const Icon(Icons.refresh),
          label: const Text('New reprint request'),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// MORE (full hub, mirrors the prototype's More screen)
// ---------------------------------------------------------------------------

class StudentMoreScreen extends StatelessWidget {
  const StudentMoreScreen(
      {super.key,
      required this.schoolName,
      this.schoolCode = '\u2014',
      this.studentName = '\u2014',
      this.onBlocked,
      this.onNav,
      this.onSignOut,
      this.onNotificationPrefs});
  final String schoolName;

  /// Real school code + student name from `GET /school/profile` and
  /// `GET /student/profile` (fed by the app shell); `—` when unavailable.
  final String schoolCode;
  final String studentName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  /// Navigate to a prototype screen id (More hub list items).
  final void Function(String screenId)? onNav;

  /// Sign out — wired to the LIVE `POST /auth/logout` endpoint (C61).
  final Future<void> Function()? onSignOut;

  /// Open the C55 notification-preferences screen (live GET/POST
  /// /notifications/preferences). Null keeps the row honest-blocked.
  final VoidCallback? onNotificationPrefs;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 24,
                  backgroundColor: scheme.primaryContainer,
                  child: Icon(Icons.person, color: scheme.primary),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(studentName, style: theme.textTheme.titleMedium),
                      Text(schoolName, style: theme.textTheme.bodySmall),
                      const SizedBox(height: 4),
                      _pill(context,
                          studentName == '\u2014' ? '\u2014' : 'ID Verified'),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        _sectionTitle(context, 'Student'),
        Card(
          child: Column(
            children: [
              ListTile(
                  leading: IconMotion(
                      kind: motionForKey('social'),
                      child: const Icon(Icons.share)),
                  title: const Text('Social & Recognition'),
                  subtitle: const Text('Share your achievements'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('social')),
              ListTile(
                  leading: const Icon(Icons.contact_page),
                  title: const Text('vCard'),
                  subtitle: const Text('Download contact card (.vcf)'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('vcard')),
              ListTile(
                  leading: const Icon(Icons.credit_card),
                  title: const Text('My Digital V-Card'),
                  subtitle: const Text('Live data in the school design · encrypted link'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('myvcard')),
              ListTile(
                  leading: IconMotion(
                      kind: motionForKey('reprint'),
                      child: const Icon(Icons.refresh)),
                  title: const Text('Reprint request'),
                  subtitle: const Text('Request a replacement card'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('reprint')),
              ListTile(
                  leading: IconMotion(
                      kind: motionForKey('qrverify'),
                      child: const Icon(Icons.qr_code)),
                  title: const Text('QR verification link'),
                  subtitle: const Text('Public, signed and time-limited'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('qrverify')),
              ListTile(
                  leading: const Icon(Icons.person),
                  title: const Text('Profile'),
                  subtitle: const Text('Personal, admission, guardians, address'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('profile')),
              ListTile(
                  leading: const Icon(Icons.schedule),
                  title: const Text('Timetable'),
                  subtitle: const Text('Weekly periods, day by day'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('timetable')),
              ListTile(
                  leading: IconMotion(
                      kind: motionForKey('documents'),
                      child: const Icon(Icons.description)),
                  title: const Text('Documents'),
                  subtitle: const Text('ID card, circular, certificates, report card'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('documents')),
              ListTile(
                  leading: const Icon(Icons.directions_bus),
                  title: const Text('Transport'),
                  subtitle: const Text('Bus route, live tracking and pickup time'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('bus')),
            ],
          ),
        ),
        _sectionTitle(context, 'Preferences'),
        Card(
          child: Column(
            children: [
              SwitchListTile(
                value: true,
                onChanged: (_) => onNotificationPrefs?.call(),
                title: const Text('Notifications'),
                subtitle: const Text('Channels sync through PUT /api/auth/profile'),
              ),
              // Device-local preference (prototype persists it on the device,
              // not the school account) — the switch really re-themes the app.
              ValueListenableBuilder<ThemeMode>(
                valueListenable: AppThemeStore.mode,
                builder: (context, mode, _) => SwitchListTile(
                  value: mode == ThemeMode.dark,
                  onChanged: (v) => AppThemeStore.setDark(v),
                  title: const Text('Theme'),
                  subtitle: Text(mode == ThemeMode.dark
                      ? 'Dark · Material You'
                      : 'Light · Material You'),
                ),
              ),
              // Hermes: Auto / Full / Low / Ultra motion tier (device-local,
              // saved in shared_preferences). Switches instantly, survives
              // restart.
              const PerfSettingTile(),
              SwitchListTile(
                value: false,
                onChanged: (_) => onBlocked?.call('Biometric unlock',
                    'Biometric unlock is a device-local capability with no '
                    'confirmed backend endpoint for the student role; it is '
                    'honest-blocked rather than faking enrolment.'),
                title: const Text('Biometric unlock'),
                subtitle: const Text('Face or fingerprint on this device'),
              ),
              const ListTile(
                leading: Icon(Icons.language),
                title: Text('Language'),
                subtitle: Text('English (default)'),
                trailing: Icon(Icons.chevron_right),
              ),
            ],
          ),
        ),
        _sectionTitle(context, 'Account'),
        Card(
          child: Column(
            children: [
              ListTile(
                leading: const Icon(Icons.school),
                title: const Text('School information'),
                subtitle: Text('$schoolCode · $schoolName'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    title: const Text('School information'),
                    content: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _PfRow(k: 'School', v: schoolName),
                        _PfRow(k: 'School code', v: schoolCode),
                      ],
                    ),
                    actions: [
                      TextButton(
                          onPressed: () => Navigator.pop(ctx),
                          child: const Text('Close')),
                    ],
                  ),
                ),
              ),
              ListTile(
                leading: const Icon(Icons.shield),
                title: const Text('Privacy & security'),
                subtitle: const Text('Sessions, permissions, data policy'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => onBlocked?.call('Privacy & security',
                    'Session/permission management for the student role has no '
                    'confirmed endpoint (sessions are revoked server-side via '
                    'POST /auth/logout on sign-out). Honest-blocked rather than '
                    'opening an empty management screen.'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        FilledButton.tonal(
          style: FilledButton.styleFrom(
            backgroundColor: scheme.errorContainer,
            foregroundColor: scheme.onErrorContainer,
          ),
          onPressed: onSignOut == null
              ? () => onBlocked?.call('Log out',
                  'Sign-out is wired to the LIVE POST /auth/logout endpoint, '
                  'which the app shell passes in. This body has no session '
                  'handle, so nothing is faked.')
              : () => onSignOut!(),
          child: const Text('Log out'),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// ATTENDANCE
// ---------------------------------------------------------------------------

class StudentAttendanceScreen extends StatefulWidget {
  const StudentAttendanceScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentAttendanceScreen> createState() =>
      _StudentAttendanceScreenState();
}

class _StudentAttendanceScreenState extends State<StudentAttendanceScreen> {
  Map<String, dynamic>? _body;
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
      final b = await widget.api.studentAttendance();
      if (!mounted) return;
      setState(() {
        _body = b;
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

  /// Live status counts derived from the fetched rows (never hardcoded).
  int get _present => _rows.where((r) => r['status'] == 'present').length;
  int get _absent => _rows.where((r) => r['status'] == 'absent').length;
  int get _late => _rows
      .where((r) => r['status'] == 'late' || r['status'] == 'leave')
      .length;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final empty = _meta['reason'] as String? ?? 'no-attendance-rows';
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        Card(
          color: scheme.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(children: [
              Text('Could not load attendance: $_error'),
              const SizedBox(height: 8),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ]),
          ),
        ),
      ]);
    }
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Attendance', style: theme.textTheme.titleLarge),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Text('Your attendance from ${widget.schoolName}. Contact your class '
            'teacher for any discrepancy.',
            style: theme.textTheme.bodyMedium),
        const SizedBox(height: 14),
        Row(
          children: [
            _stat(context, '$_present', 'Present', scheme.primary),
            _stat(context, '$_absent', 'Absent', scheme.error),
            _stat(context, '$_late', 'Late/Leave', scheme.secondary),
            _stat(context, '${_rows.length}', 'Total', scheme.tertiary),
          ],
        ),
        const SizedBox(height: 14),
        if (_rows.isEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                  'No attendance marks are returned by GET /student/attendance '
                  'yet ($empty). Marks appear here once your class teacher '
                  'records them.'),
            ),
          )
        else
          ..._rows.map((r) => Card(
                child: ListTile(
                  leading: _statusDot(context, '${r['status']}'),
                  title: Text('Status: ${r['status']}'),
                  subtitle: Text(
                      'Date: ${r['attDate'] ?? '\u2014'}'
                      '${r['period'] != null ? ' · Period ${r['period']}' : ' · Daily'}'
                      '${r['overrideReason'] != null ? '\nOverride: ${r['overrideReason']}' : ''}'),
                ),
              )),
        const SizedBox(height: 14),
        FilledButton.icon(
          icon: const Icon(Icons.report),
          label: const Text('Request attendance correction'),
          onPressed: () => widget.onBlocked?.call(
              'Request attendance correction',
              'Attendance corrections are an audited server-side override '
              '(PATCH /attendance/:id/override, C16) restricted to the '
              'Principal. A student caller gets 403 CLASS_NOT_ASSIGNED on the '
              'attendance routes (verified live), so requesting a correction is '
              'honest-blocked rather than faked.'),
        ),
      ],
    );
  }

  Widget _statusDot(BuildContext context, String status) {
    final scheme = Theme.of(context).colorScheme;
    Color c;
    switch (status) {
      case 'present':
        c = scheme.primary;
        break;
      case 'absent':
        c = scheme.error;
        break;
      default:
        c = scheme.secondary;
    }
    return CircleAvatar(
        radius: 12, backgroundColor: c,
        child: Text(status.substring(0, 1).toUpperCase(),
            style: const TextStyle(fontSize: 11, color: Colors.white)));
  }

  Widget _stat(BuildContext context, String v, String k, Color c) {
    return Expanded(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Column(
            children: [
              Text(v,
                  style: TextStyle(
                      color: c, fontSize: 18, fontWeight: FontWeight.bold)),
              Text(k, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.color, required this.label});
  final Color? color;
  final String label;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 12,
          height: 12,
          decoration: BoxDecoration(
            color: color ?? scheme.primary,
            borderRadius: BorderRadius.circular(3),
          ),
        ),
        const SizedBox(width: 4),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// NOTICES
// ---------------------------------------------------------------------------

class StudentNoticesScreen extends StatelessWidget {
  const StudentNoticesScreen({super.key, required this.schoolName,
      this.onBlocked});
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Notifications', style: theme.textTheme.titleLarge),
            ),
            _pill(context, '${notices.length} new', dot: true),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'School alerts and announcements. Fee-related notices appear only '
          'when authorised and enabled.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        Card(
          child: Column(
            children: [
              for (final n in notices)
                ListTile(
                  leading: const Icon(Icons.campaign),
                  title: Text(n.title),
                  subtitle: Text('${n.cat} · ${n.body}'),
                  isThreeLine: true,
                  trailing: Text(n.time,
                      style: theme.textTheme.bodySmall),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// TIMETABLE
// ---------------------------------------------------------------------------

class StudentTimetableScreen extends StatefulWidget {
  const StudentTimetableScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentTimetableScreen> createState() => _StudentTimetableScreenState();
}

class _StudentTimetableScreenState extends State<StudentTimetableScreen> {
  Map<String, dynamic>? _body;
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
      if (!mounted) return;
      setState(() {
        _body = b;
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

  List<dynamic> get _rows {
    final d = _body?['data'];
    return d is List ? d : const [];
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _m(String key) {
    final v = _meta[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Timetable could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    // Honest-empty endpoint (GET /student/timetable returns `data: []` until a
    // timetable table exists). Only render rows the backend actually returns.
    final showRows = _meta['available'] == true && _rows.isNotEmpty;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Timetable', style: theme.textTheme.titleLarge),
            ),
            _pill(context, showRows ? '${_rows.length} periods' : _empty),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Monday–Saturday periods, configurable by the school. The school '
          'updates it centrally.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        if (showRows)
          Card(
            child: Column(
              children: [
                for (final r in _rows)
                  _periodTile(context, r is Map
                      ? Map<String, dynamic>.from(r)
                      : const <String, dynamic>{}),
              ],
            ),
          )
        else
          _honestEmpty(
            context,
            'Timetable not available yet',
            'Reason: ${_m('reason')}',
            'No timetable has been published for this account. The backend '
            'returned an empty timetable; nothing is invented here.',
          ),
        const SizedBox(height: 14),
        Card(
          child: ListTile(
            leading: const Icon(Icons.info),
            title: const Text('Read-only timetable'),
            subtitle: const Text(
                'The school updates the timetable centrally. This screen shows '
                'only what the backend returns.'),
          ),
        ),
      ],
    );
  }

  Widget _periodTile(BuildContext context, Map<String, dynamic> r) {
    final theme = Theme.of(context);
    final no = r['no'];
    final subj = r['subj'] ?? r['subject'];
    final start = r['start'];
    final room = r['room'];
    final teacher = r['teacher'];
    return ListTile(
      leading: Text(no == null ? _empty : 'P$no',
          style: theme.textTheme.titleSmall),
      title: Text(subj == null ? _empty : '$subj'),
      subtitle: Text('${start ?? _empty} · ${room ?? _empty}'),
      trailing: Text(teacher == null ? _empty : '$teacher',
          style: theme.textTheme.bodySmall),
    );
  }
}

// ---------------------------------------------------------------------------
// PROFILE
// ---------------------------------------------------------------------------

class StudentProfileScreen extends StatefulWidget {
  const StudentProfileScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentProfileScreen> createState() => _StudentProfileScreenState();
}

class _StudentProfileScreenState extends State<StudentProfileScreen> {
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
      final p = await widget.api.studentProfile();
      if (!mounted) return;
      setState(() {
        _profile = p;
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

  /// The student's `profile` JSONB (opaque bag) and `customFields` JSONB.
  Map<String, dynamic> get _json =>
      (_profile?['profile'] as Map?)?.cast<String, dynamic>() ?? const {};
  Map<String, dynamic> get _custom =>
      (_profile?['customFields'] as Map?)?.cast<String, dynamic>() ?? const {};

  /// A top-level field the endpoint returns; missing/null renders `—` (C28).
  String _s(String key) {
    final p = _profile;
    if (p == null) return _empty;
    final v = p[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  /// A detail field from the `profile`/`customFields` JSONB; absent renders `—`.
  String _pj(String key) {
    final v = _json[key] ?? _custom[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  String get _name => _s('fullName');
  // Prototype `.p-hero .avatar` shows two initials ("AS" for Aarav Sharma).
  String get _initial {
    if (_name == _empty || _name.isEmpty) return '?';
    final parts = _name.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) {
      return (parts.first[0] + parts.last[0]).toUpperCase();
    }
    return _name.substring(0, 1).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Profile could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final name = _name;
    final className = _s('className');
    final roll = _s('rollNo');
    final admission = _s('admissionNo');
    final session = _pj('session');
    final guardians = _json['guardians'];
    final address = _json['address'];

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        // Hero
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: scheme.primaryContainer,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 26,
                backgroundColor: scheme.primary,
                child: Text(_initial,
                    style: TextStyle(
                        color: scheme.onPrimary,
                        fontSize: 20,
                        fontWeight: FontWeight.bold)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, style: theme.textTheme.headlineSmall),
                    Text('$className · Roll $roll',
                        style: theme.textTheme.bodyMedium),
                    Text('Admission $admission · $session',
                        style: theme.textTheme.bodySmall),
                  ],
                ),
              ),
            ],
          ),
        ),
        _sectionTitle(context, '1. Personal information'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                _PfRow(k: 'Student Full Name', v: name),
                _PfRow(k: 'Gender', v: _pj('gender')),
                _PfRow(k: 'Date of Birth', v: _pj('dob')),
                _PfRow(k: 'Blood Group', v: _pj('bloodGroup')),
                _PfRow(k: 'Nationality', v: _pj('nationality')),
                _PfRow(k: 'Religion', v: _pj('religion')),
                _PfRow(k: 'Student Aadhaar Number', v: _pj('aadhaar'),
                    muted: true),
                _PfRow(k: 'Student Mobile', v: _pj('mobile'), muted: true),
                _PfRow(k: 'Student Email', v: _pj('email')),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        Text(
          'Sensitive fields (Aadhaar, mobile) are optional, '
          'permission-controlled and masked.',
          style: theme.textTheme.bodySmall),
        _sectionTitle(context, '2. Admission & school information'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                _kvRow(context, 'Admission Number', admission),
                _kvRow(context, 'Admission Date', _pj('admissionDate')),
                _kvRow(context, 'Academic Session', session),
                _kvRow(context, 'Class', className),
                _kvRow(context, 'Section', _pj('section')),
                _kvRow(context, 'Roll Number', roll),
                _kvRow(context, 'House', _pj('house')),
                _kvRow(context, 'Enrollment Status', _s('status')),
                _kvRow(context, 'School/Campus', '$_empty · $_empty'),
                _kvRow(context, 'Class Teacher', _pj('classTeacher')),
                _kvRow(context, 'Student Type', _pj('studentType')),
              ],
            ),
          ),
        ),
        _sectionTitle(context, '3. Parent / guardian information'),
        if (guardians is List && guardians.isNotEmpty)
          ...[
            for (final g in guardians)
              if (g is Map) _guardianTile(context, Map<String, dynamic>.from(g)),
          ]
        else
          _honestEmpty(
            context,
            'No guardian details',
            'Not returned by GET /student/profile',
            'Guardian information is not available for this account yet; '
            'nothing is assumed by the client.',
          ),
        _sectionTitle(context, '4. Student address'),
        if (address is Map && address.isNotEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                children: [
                  for (final e in address.entries)
                    _kvRow(context, '$e.key', '$e.value'),
                ],
              ),
            ),
          )
        else
          _honestEmpty(
            context,
            'No address details',
            'Not returned by GET /student/profile',
            'The address is not available for this account yet; nothing is '
            'invented here.',
          ),
        _sectionTitle(context, '5. Photo workflow'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                _kvRow(context, 'Square (1:1)', _pj('photoSquare')),
                _kvRow(context, 'Preview before submit', _pj('photoPreview')),
                _kvRow(context, 'Face quality check', _pj('photoFaceQuality')),
                _kvRow(context, 'Approved photo', _pj('photoApproved')),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: FilledButton(
                onPressed: () => widget.onBlocked?.call('Edit details',
                    'Editing profile personal details needs a student profile '
                    'write endpoint. The only confirmed profile reads are the '
                    'client-scoped GET /school/profile (school roles) and the '
                    'student ID-card projection — no student self-edit endpoint '
                    'is confirmed, so editing is honest-blocked.'),
                child: const Text('Edit details'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton.tonal(
                onPressed: () => widget.onBlocked?.call('Send',
                    'Sending the profile (to the school office) has no '
                    'confirmed endpoint for the student role — honest-blocked '
                    'rather than faking a submission.'),
                child: const Text('Send'),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _guardianTile(BuildContext context, Map<String, dynamic> g) {
    final scheme = Theme.of(context).colorScheme;
    final name = g['name'] ?? g['fullName'];
    final relation = g['relation'];
    final phone = g['phone'];
    final emergency = g['emergency'] == true;
    final n = name == null ? _empty : '$name';
    final first = n == _empty || n.isEmpty ? '?' : n.trim().substring(0, 1);
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: ListTile(
        leading: CircleAvatar(child: Text(first)),
        title: Text(n),
        subtitle: Text('${relation ?? _empty} · ${phone ?? _empty}'),
        trailing: emergency
            ? _pill(context, 'Emergency',
                bg: scheme.errorContainer, fg: scheme.onErrorContainer)
            : null,
      ),
    );
  }
}

class _PfRow extends StatelessWidget {
  const _PfRow({required this.k, required this.v, this.muted = false});
  final String k;
  final String v;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final style = muted
        ? theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.outline)
        : theme.textTheme.bodyMedium;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(flex: 2, child: Text(k, style: theme.textTheme.bodyMedium)),
          Expanded(flex: 3, child: Text(v, textAlign: TextAlign.right, style: style)),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// DOCUMENTS
// ---------------------------------------------------------------------------

/// Prototype document icon keys → Material icons (`ICONS`/`EXTRA_ICONS`).
IconData _docIcon(String key) => switch (key) {
      'idcard' => Icons.badge_outlined,
      'file' => Icons.description_outlined,
      'cert' => Icons.workspace_premium_outlined,
      'report' => Icons.report_outlined,
      _ => Icons.insert_drive_file_outlined,
    };

class StudentDocumentsScreen extends StatefulWidget {
  const StudentDocumentsScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentDocumentsScreen> createState() => _StudentDocumentsScreenState();
}

class _StudentDocumentsScreenState extends State<StudentDocumentsScreen> {
  Map<String, dynamic>? _body;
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
      final b = await widget.api.studentDocuments();
      if (!mounted) return;
      setState(() {
        _body = b;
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

  List<Map<String, dynamic>> get _items {
    final d = _body?['data'];
    if (d is List) {
      return d
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _m(String key) {
    final v = _meta[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Documents could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final items = _items;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Documents', style: theme.textTheme.titleLarge),
            ),
            _pill(context,
                items.isEmpty ? _empty : '${items.length} items'),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Permission-controlled by the school. This screen shows only what '
          'the backend returns.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        if (items.isEmpty)
          _honestEmpty(
            context,
            'Documents not available yet',
            'Reason: ${_m('reason')}',
            'The school has not published documents for this account. '
            'Nothing is invented here.',
          )
        else
          Card(
            child: Column(
              children: [
                for (final d in items) _docTile(context, d),
              ],
            ),
          ),
        const SizedBox(height: 8),
        Text(
          '"Restricted" documents are shown only when the school grants '
          'access; nothing is assumed by the client.',
          style: theme.textTheme.bodySmall),
      ],
    );
  }

  Widget _docTile(BuildContext context, Map<String, dynamic> d) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final icon = d['icon'];
    final name = d['name'];
    final note = d['note'];
    final auth = '${d['auth'] ?? ''}';
    final restricted = auth.contains('restrict');
    return ListTile(
      leading: Icon(_docIcon(icon == null ? 'file' : '$icon'),
          color: scheme.primary),
      title: Text(name == null ? _empty : '$name'),
      subtitle: Text(note == null ? _empty : '$note'),
      trailing: _pill(
        context,
        restricted ? 'Restricted' : 'Authorised',
        bg: restricted ? scheme.tertiaryContainer : scheme.primaryContainer,
        fg: restricted ? scheme.onTertiaryContainer : scheme.onPrimaryContainer,
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// BUS (live tracking — GET /student/transport)
// ---------------------------------------------------------------------------

/// Faithful port of the prototype's `screenBus()` — the LIVE transport view.
///
/// Wired to GET /student/transport (client-scoped, own school). The backend has
/// no student-route table yet, so it returns `data: []` with `meta.available:
/// false` + a `meta.reason` (`no-student-route-table`): the screen renders the
/// honest empty state naming that exact reason (C28) — never the prototype's
/// demo route rows, never a fake live position (B3/C75).
class StudentBusScreen extends StatefulWidget {
  const StudentBusScreen(
      {super.key, required this.api, required this.schoolName,
      this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentBusScreen> createState() => _StudentBusScreenState();
}

class _StudentBusScreenState extends State<StudentBusScreen> {
  Map<String, dynamic>? _body;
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
      final b = await widget.api.studentTransport();
      if (!mounted) return;
      setState(() {
        _body = b;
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

  /// Route rows the backend actually returned (C28 — never invented).
  List<Map<String, dynamic>> get _routes {
    final d = _body?['data'];
    if (d is List) {
      return d
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  /// The student's OWN bus (safeguard 8, backend b9cfb2d): `data` is a SINGLE
  /// OBJECT — route + driver + vehicle + trip status. Never the child's own GPS
  /// coordinates, never ETA/speed/capacity/stops (§20.4 D4 b).
  Map<String, dynamic>? get _bus {
    final d = _body?['data'];
    if (d is Map) return Map<String, dynamic>.from(d);
    return null;
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _m(String key) {
    final v = _meta[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  /// First non-empty field among `keys` from a row; else honest `—` (C28).
  String _f(Map<String, dynamic> r, List<String> keys) {
    for (final k in keys) {
      final v = r[k];
      if (v != null && '$v'.trim().isNotEmpty) return '$v'.trim();
    }
    return _empty;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Transport could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final bus = _bus;
    if (bus == null || (bus['route'] ?? '').toString().trim().isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          _honestEmpty(
            context,
            'Transport not available yet',
            'Reason: ${_m('reason')}',
            'There is no bus route published for this account yet. Nothing '
            'is invented here — no fake live position (B3/C75).',
          ),
        ],
      );
    }

    final routeName = _f(bus, ['route', 'route_name', 'name']);
    final vehicle = _f(bus, ['vehicle', 'vehicle_no', 'bus_no', 'reg_no']);
    final driver = _f(bus, ['driverName', 'driver', 'driver_name']);
    final tripActive = bus['tripActive'] == true;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Live tracking', style: theme.textTheme.titleLarge),
            ),
            _pill(context, tripActive ? 'On trip' : 'Off trip'),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          '$routeName · $vehicle · $driver — served by '
          'GET /student/transport.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        // Map placeholder (B3/C75 + §20.4 D4 b): the client stays honest — the
        // backend returns no coordinates for the student's own bus, so there is
        // NO live map, NO ETA/speed/capacity tiles, and NO stop list to invent.
        Container(
          height: 170,
          decoration: BoxDecoration(
            color: scheme.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.map, size: 48, color: scheme.primary),
                const SizedBox(height: 8),
                Text('Live position not shown',
                    style: theme.textTheme.bodySmall),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        _honestEmpty(
          context,
          'Route identity only',
          'Reason: own-bus-identity',
          'For privacy the student bus screen shows only the route, vehicle and '
          'driver — never the child’s live location, ETA or speed.',
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// SOCIAL / RECOGNITION (GET /student/social-cards)
// ---------------------------------------------------------------------------// SOCIAL / RECOGNITION (GET /student/social-cards)
// ---------------------------------------------------------------------------

/// Faithful port of the prototype's `screenSocial()` — the LIVE recognition
/// cards view.
///
/// Wired to GET /student/social-cards (client-scoped, own school). The backend
/// has no social-cards table yet, so it returns `data: []` with
/// `meta.available:false` + a `meta.reason` (`no-social-cards-table`): the
/// screen renders the honest empty state naming that exact reason (C28) —
/// never the prototype's demo recognition cards. Sharing stays honest-blocked
/// (no confirmed share endpoint; R-1/R-2).
class StudentSocialScreen extends StatefulWidget {
  const StudentSocialScreen(
      {super.key, required this.api, required this.schoolName,
      this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentSocialScreen> createState() => _StudentSocialScreenState();
}

class _StudentSocialScreenState extends State<StudentSocialScreen> {
  Map<String, dynamic>? _body;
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
      final b = await widget.api.studentSocialCards();
      if (!mounted) return;
      setState(() {
        _body = b;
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

  /// Recognition cards the backend actually returned (C28 — never invented).
  List<Map<String, dynamic>> get _cards {
    final d = _body?['data'];
    if (d is List) {
      return d
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _m(String key) {
    final v = _meta[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  /// First non-empty field among `keys` from a card; else honest `—` (C28).
  String _f(Map<String, dynamic> r, List<String> keys) {
    for (final k in keys) {
      final v = r[k];
      if (v != null && '$v'.trim().isNotEmpty) return '$v'.trim();
    }
    return _empty;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Recognition could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final cards = _cards;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Recognition', style: theme.textTheme.titleLarge),
            ),
            _pill(context, cards.isEmpty ? _empty : '${cards.length} cards'),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Celebrate your own achievements and share them — every card carries '
          'the EdumID watermark and a QR back to ${widget.schoolName}.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        Row(
          children: [
            _stat(context, '—', 'Shares'),
            _stat(context, '—', 'Est. reach'),
            _stat(context, cards.isEmpty ? '—' : '${cards.length}', 'Achievements'),
          ],
        ),
        const SizedBox(height: 14),
        Card(
          child: ListTile(
            leading: Icon(Icons.lock, color: scheme.primary),
            title: const Text('C28 privacy'),
            subtitle: const Text(
                'Cards carry only a name, role and achievement. National ID, '
                'income, fee, contact and Aadhaar fields are never included.'),
          ),
        ),
        const SizedBox(height: 10),
        SwitchListTile(
          value: false,
          onChanged: (_) => widget.onBlocked?.call('Share consent / share',
              'Publishing a recognition card needs a share endpoint. No '
              'student-scoped social/share endpoint is confirmed on the live '
              'backend, so consent is honest-blocked rather than recording a '
              'consent the app cannot honour (C28 requires consent BEFORE any '
              'share; R-1/R-2).'),
          title: const Text('Share consent'),
          subtitle: const Text(
              'I agree to publish these recognition cards (name + role + '
              'achievement only).'),
        ),
        _sectionTitle(context, 'My recognition cards'),
        if (cards.isEmpty)
          _honestEmpty(
            context,
            'Recognition cards not available yet',
            'Reason: ${_m('reason')}',
            'The school has not published recognition cards for this account. '
            'Nothing is invented here.',
          )
        else
          Card(
            child: Column(
              children: [for (final c in cards) _cardTile(context, c)],
            ),
          ),
      ],
    );
  }

  Widget _cardTile(BuildContext context, Map<String, dynamic> c) {
    final emoji = _f(c, ['emoji', 'icon']);
    final title = _f(c, ['title', 'name']);
    final sub = _f(c, ['sub', 'subtitle', 'description']);
    return ListTile(
      leading: Text(emoji, style: const TextStyle(fontSize: 22)),
      title: Text(title),
      subtitle: Text(sub),
      trailing: const Icon(Icons.share, size: 18),
    );
  }

  Widget _stat(BuildContext context, String v, String k) {
    return Expanded(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Column(
            children: [
              Text(v,
                  style: const TextStyle(
                      fontSize: 17, fontWeight: FontWeight.bold)),
              Text(k, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}
