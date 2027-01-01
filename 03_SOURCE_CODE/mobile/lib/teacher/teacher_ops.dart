/// Teacher role screens — secondary / utility routes for the EdumID
/// `teacher_app_prototype.html` port. These screens have NO dedicated backend
/// contract (reprints, corrections, reports, support, products, social,
/// add-student, SMS, QR, notice) so they render faithful [TData] sample data
/// — counts derived from records, never hand-maintained master fields.
///
/// The contract-backed screens (attendance, students, proofs, notices,
/// profile) live in `teacher_screens.dart`.
library;

import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'dart:convert' show base64Encode, base64Decode;

import '../api.dart';
import 'web_camera.dart';
import '../core/theme/hermes_theme.dart' show HermesExt;
import '../core/widgets/icon_motion.dart';
import '../core/widgets/hermes_cards.dart';
import '../core/motion/edumid_pressable.dart';
import '../m3/m3_components.dart';
import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_extras.dart' show pickAndUploadStudentPhoto;
import '../principal/principal_widgets.dart';
import 'teacher_data.dart';


/// Attendance detail — student monthly attendance + profile (T7 / attdetail).
///
/// Prototype `T_screenStudentAtt` (`teacher_app_prototype.html:3090-3128`):
/// one student's monthly record — avatar, name, class · section · Roll · Adm,
/// the data-status pill, the profile field grid (DOB / Gender / Blood /
/// Father / Mother / Phone / Address / Class Teacher), month navigation and
/// the daily record grid.
///
/// Data: the roster comes from GET /teacher/students (assigned classes only).
/// Day-wise marks are per class + date (GET /attendance/records?class_id=&att_date=);
/// the teacher contract has no monthly read, so days without a record render
/// `—` honestly and today's live mark is shown when the class is known.
class TeacherAttDetailScreen extends StatefulWidget {
  const TeacherAttDetailScreen({
    super.key,
    required this.api,
    this.studentId,
  });
  final Api api;

  /// The student whose monthly record to show. Null → honest empty state.
  final String? studentId;

  @override
  State<TeacherAttDetailScreen> createState() => _TeacherAttDetailScreenState();
}

class _TeacherAttDetailScreenState extends State<TeacherAttDetailScreen> {
  Map<String, dynamic>? _student;
  String? _classId;
  bool _loading = true;
  String? _error;
  DateTime _month = DateTime.now();
  String? _todayMark; // 'present'|'absent'|'late'|'' for today

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (widget.studentId == null || widget.studentId!.isEmpty) {
      if (mounted) setState(() {
        _loading = false;
        _student = null;
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
      _todayMark = null;
    });
    try {
      final roster = await widget.api.teacherStudents();
      Map<String, dynamic>? found;
      for (final r in roster) {
        if (r is Map && '${r['id']}' == widget.studentId) {
          found = Map<String, dynamic>.from(r);
          break;
        }
      }
      if (!mounted) return;
      setState(() {
        _student = found;
        _classId = found == null
            ? null
            : '${found['classId'] ?? found['class_id'] ?? ''}';
        _loading = false;
      });
      if (_classId != null && _classId!.isNotEmpty) _loadTodayMark();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the roster: $e';
      });
    }
  }

  /// Today's live mark for this student (one class + date read). Catches the
  /// 403/404 so the profile still renders — the day grid stays honest `—`.
  Future<void> _loadTodayMark() async {
    final cid = _classId;
    if (cid == null || cid.isEmpty) return;
    try {
      final rows = await widget.api.attendanceRecords(
          classId: cid, attDate: _fmtDate(DateTime.now()));
      final today = rows.whereType<Map<dynamic, dynamic>>().firstWhere(
        (r) => '${r['studentId']}' == widget.studentId,
        orElse: () => <String, dynamic>{},
      );
      if (!mounted) return;
      setState(() => _todayMark = '${today['status'] ?? ''}');
    } catch (_) {
      // today's mark is a bonus; the roster/profile is the record.
    }
  }

  static String _fmtDate(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  String _monthLabel(DateTime m) =>
      '${_monthName(m)} ${m.year}';
  String _monthName(DateTime m) =>
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
       'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m.month - 1];

  /// ISO dates of this month's days; null = weekend (shaded off in the grid).
  List<String?> _monthDays(DateTime m) {
    final first = DateTime(m.year, m.month, 1);
    final last = DateTime(m.year, m.month + 1, 0);
    final out = <String?>[];
    for (var i = 0; i < first.weekday - 1; i++) out.add(null);
    for (var d = 1; d <= last.day; d++) {
      final dd = DateTime(m.year, m.month, d);
      out.add(dd.weekday == 6 || dd.weekday == 7 ? null : _fmtDate(dd));
    }
    return out;
  }

  String get _todayIso => _fmtDate(DateTime.now());

  /// One profile field row (label + value, `—` when the roster never recorded it).
  Widget _pf(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    final empty = v.isEmpty || v == '\u2014';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: 96,
              child: Text(k, style: TextStyle(fontSize: M3Type.tiny,
                  color: cs.onSurfaceVariant))),
          Expanded(
              child: Text(empty ? '\u2014' : v,
                  style: TextStyle(fontSize: M3Type.tiny,
                      fontWeight: FontWeight.w600,
                      color: empty ? cs.onSurfaceVariant : cs.onSurface))),
        ],
      ),
    );
  }

  Widget _dayCell(BuildContext context, String? iso) {
    final cs = Theme.of(context).colorScheme;
    if (iso == null) {
      return Container(
          width: 26, height: 26,
          decoration: BoxDecoration(color: cs.surfaceContainerLowest,
              borderRadius: BorderRadius.circular(8)),
          alignment: Alignment.center,
          child: const Text('·', style: TextStyle(fontSize: 12)));
    }
    final marked = iso == _todayIso && _todayMark != null && _todayMark!.isNotEmpty;
    final (bg, fg) = switch (_todayMark ?? '') {
      'present' => (const Color(0xFFDCFCE7), const Color(0xFF166534)),
      'absent' => (const Color(0xFFFEE2E2), const Color(0xFF991B1B)),
      'late' => (const Color(0xFFFEF3C7), const Color(0xFF92400E)),
      _ => (Colors.transparent, cs.onSurfaceVariant),
    };
    return Container(
        width: 26, height: 26,
        decoration: BoxDecoration(color: marked ? bg : null,
            border: Border.all(color: marked ? fg : cs.outlineVariant),
            borderRadius: BorderRadius.circular(8)),
        alignment: Alignment.center,
        child: Text(marked ? _todayMark!.toUpperCase() : '\u2014',
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600,
                color: marked ? fg : cs.onSurfaceVariant)));
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Attendance Record'),
        Text('Monthly attendance and profile for the selected student. '
            'Only students in your assigned classes appear here (BR-046).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_loading) const PrSkeletonList(rows: 2)
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (_student == null)
          PrEmpty(
            icon: Icons.person_off_outlined,
            title: 'No student selected',
            sub: 'Open a student from your attendance roster to view their '
                'monthly record.',
          )
        else ...[ _studentRecord(context, _student!) ],
      ],
    );
  }

  /// The student's monthly record card (prototype T_screenStudentAtt).
  /// [_student] is non-null here because the caller checks `_student == null`.
  Widget _studentRecord(BuildContext context, Map<String, dynamic> s) {
    final cs = Theme.of(context).colorScheme;
    final name = '${s['fullName'] ?? s['name'] ?? '\u2014'}';
    final cls = '${s['cls'] ?? s['className'] ?? '\u2014'}'
        .replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
    final roll = '${s['rollNo'] ?? s['roll'] ?? '\u2014'}';
    final adm = '${s['admissionNo'] ?? s['adm'] ?? '\u2014'}';
    final dataStatus = '${s['dataStatus'] ?? '\u2014'}';
    // Father / Mother / Class Teacher are not projected by GET /teacher/students
    // — honest `—`.
    const father = '\u2014';
    const mother = '\u2014';
    const classTeacher = '\u2014';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // card flat: avatar + name + class line + data-status pill
        SectionCard(
          padding: const EdgeInsets.all(14),
          children: [
            Row(
              children: [
                Container(
                  width: 44, height: 44, alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: cs.primaryContainer,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(name.isEmpty || name == '\u2014' ? '?'
                      : name.split(' ').map((w) => w.isNotEmpty ? w[0] : '')
                          .take(2).join().toUpperCase(),
                      style: const TextStyle(fontSize: 16,
                          fontWeight: FontWeight.w700, color: Colors.white)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: TextStyle(fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600, color: cs.onSurface)),
                      Text('$cls · Roll $roll · $adm',
                          style: TextStyle(fontSize: M3Type.tiny,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                PrPill(dataStatus == '\u2014' || dataStatus.isEmpty
                    ? '\u2014' : dataStatus),
              ],
            ),
            const SizedBox(height: 12),
            // profile field grid
            _pf(context, 'Date of Birth', '${s['dob'] ?? ''}'),
            _pf(context, 'Gender', '${s['gender'] ?? ''}'),
            _pf(context, 'Blood', '${s['bloodGroup'] ?? s['blood'] ?? ''}'),
            _pf(context, 'Father', father),
            _pf(context, 'Mother', mother),
            _pf(context, 'Phone', '${s['parentMobile'] ?? s['mob'] ?? ''}'),
            _pf(context, 'Address', '${s['address'] ?? s['addr'] ?? ''}'),
            _pf(context, 'Class Teacher', classTeacher),
          ],
        ),
        const SizedBox(height: 12),
        // month navigation
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(_monthLabel(_month),
                style: TextStyle(fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600, color: cs.onSurface)),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                PrActionChip('Previous month', icon: Icons.chevron_left,
                    onTap: () => setState(() {
                      _month = DateTime(_month.year, _month.month - 1);
                      _todayMark = null;
                    })),
                PrActionChip('Next month', icon: Icons.chevron_right,
                    onTap: () => setState(() {
                      _month = DateTime(_month.year, _month.month + 1);
                      _todayMark = null;
                    })),
              ],
            ),
          ],
        ),
        const SizedBox(height: 10),
        // today's mark + honest note
        SectionCard(
          padding: const EdgeInsets.all(14),
          children: [
            Row(
              children: [
                Container(
                  width: 34, height: 34, alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: _todayMark == null || _todayMark!.isEmpty
                        ? cs.surfaceContainerLow : cs.primaryContainer,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text((_todayMark == null || _todayMark!.isEmpty)
                      ? '\u2014' : _todayMark!.substring(0, 1).toUpperCase(),
                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700,
                          color: _todayMark == null || _todayMark!.isEmpty
                              ? cs.onSurfaceVariant : cs.onPrimary)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Today\u2019s mark',
                          style: TextStyle(fontSize: M3Type.tiny,
                              color: cs.onSurfaceVariant)),
                      Text(_todayMark == null || _todayMark!.isEmpty
                          ? '\u2014 no mark recorded'
                          : _todayMark![0].toUpperCase() +
                              _todayMark!.substring(1),
                          style: TextStyle(fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text('Day-wise marks come from per-class attendance records; '
                'the teacher contract has no monthly read, so unmarked days '
                'render \u2014.',
                style: TextStyle(fontSize: M3Type.tiny,
                    color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 12),
        // daily record grid
        SectionCard(
          padding: const EdgeInsets.all(14),
          children: [
            Text('Daily record',
                style: TextStyle(fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 8),
            ..._dayHeaders(context),
            const SizedBox(height: 6),
            ..._dayGrid(context),
          ],
        ),
      ],
    );
  }

  List<Widget> _dayHeaders(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => Expanded(
        child: Text(d, style: TextStyle(fontSize: M3Type.tiny,
            color: cs.onSurfaceVariant, fontWeight: FontWeight.w600),
            textAlign: TextAlign.center))).toList();
  }

  List<Widget> _dayGrid(BuildContext context) {
    final days = _monthDays(_month);
    final cells = <Widget>[];
    var week = <Widget>[];
    for (final iso in days) {
      week.add(_dayCell(context, iso));
      if (week.length == 5) {
        cells.add(Row(children: week));
        week = <Widget>[];
      }
    }
    if (week.isNotEmpty) cells.add(Row(children: week));
    return cells;
  }
}

/// ─────────────────────────────────────────────────────────────────────────────

/// ─────────────────────────────────────────────────────────────────────────────


/// ─────────────────────────────────────────────────────────────────────────────
/// Reprints (class-scoped · PRS §15.2)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherReprintScreen extends StatefulWidget {
  const TeacherReprintScreen({super.key, required this.onOpenDetail, this.api});
  final void Function(String id) onOpenDetail;
  final Api? api;

  @override
  State<TeacherReprintScreen> createState() => _TeacherReprintScreenState();
}

class _TeacherReprintScreenState extends State<TeacherReprintScreen> {
  List<Map<String, dynamic>> _items = const [];
  bool _loading = true;
  String? _error;

  int get _pending => _items.where((r) =>
      '${r['status'] ?? ''}'.toLowerCase() == 'pending').length;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LIVE reprint requests: GET /teacher/reprint-queue. The teacher records
  /// reasons and forwards; the final Approve/Reject is the vendor-side approver
  /// / Super Admin (C38/C57) — the teacher holds NO `reprint.school_approve`
  /// authority (migration 0010), so those buttons stay honest-blocks.
  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await api.teacherReprintQueue();
      if (!mounted) return;
      setState(() {
        _items = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load reprint requests.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Reprint Requests',
            trailing: StatusChip('$_pending pending', tone: PillTone.warn, dot: true)),
        Text('Class-scoped reprint requests (PRS §15.2 · C25). Raised by '
            'students/parents; action stays within your assigned classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        if (_items.isEmpty && _error == null)
          PrEmpty(
            icon: Icons.refresh,
            title: 'No reprint requests',
            sub: 'No class-scoped reprint requests right now.',
          ),
        for (var i = 0; i < _items.length; i++) ...[
          _reprintCard(context, _items[i], i),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  String _studentLabel(Map<String, dynamic> r) {
    // LIVE reprint-queue row (teacher.service.reprintQueue) carries the real
    // student name (full_name → studentName). Prefer the real name; only when
    // the backend omits it do we render the honest em-dash (C28) — never a
    // fabricated "Student #id" or a sample name.
    final name = '${r['studentName'] ?? r['fullName'] ?? r['name'] ?? ''}';
    if (name.isNotEmpty && name != 'null') return name;
    return '\u2014';
  }

  Widget _reprintCard(BuildContext context, Map<String, dynamic> r, int i) {
    final cs = Theme.of(context).colorScheme;
    final status = '${r['status'] ?? '\u2014'}';
    final pending = status.toLowerCase() == 'pending';
    final requestId = '${r['id'] ?? r['orderId'] ?? ''}';
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => widget.onOpenDetail(requestId),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: cs.secondaryContainer,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(Icons.refresh,
                    color: cs.onSecondaryContainer, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(requestId,
                            style: TextStyle(
                                fontSize: M3Type.small,
                                fontWeight: FontWeight.w700,
                                color: cs.onSurfaceVariant)),
                        const SizedBox(width: 8),
                        PrPill(status),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Text(_studentLabel(r),
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        if (_studentLabel(r) != '\u2014') ...[
                          const SizedBox(width: 6),
                          Text(
                              '· Adm ${r['admissionNo'] ?? r['adm'] ?? ''}'
                              '${(r['className'] ?? r['cls'] ?? '') is String && (r['className'] ?? r['cls'] ?? '').isNotEmpty ? ' · ${r['className'] ?? r['cls']}' : ''}',
                              style: TextStyle(
                                  fontSize: M3Type.small,
                                  color: cs.onSurfaceVariant)),
                        ],
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text('${r['reason'] ?? '\u2014'} \u00b7 '
                        '${r['quantity'] ?? '\u2014'} copy(s)',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                    const SizedBox(height: 4),
                    Text('Raised ${_fmtDate('${r['createdAt'] ?? ''}')}',
                        style: TextStyle(
                            fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            ],
          ),
          if (pending) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                PrButton('Approve',
                    icon: Icons.check, expanded: false,
                    onTap: () => showBlockedDialog(context, 'Approve reprint',
                        'R-4: reprint approval is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request — no approve authority.')),
                PrButton('Reject',
                    icon: Icons.close, outlined: true, expanded: false,
                    onTap: () => showBlockedDialog(context, 'Reject reprint',
                        'R-4: reprint rejection is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request — no reject authority.')),
              ],
            ),
          ],
        ],
      ),
    );
  }

  String _fmtDate(String iso) {
    if (iso.isEmpty || iso == 'null') return '\u2014';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(d.day)} ${_mon(d.month)} \u00b7 ${two(d.hour)}:${two(d.minute)}';
  }

  static const List<String> _months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  String _mon(int m) => (m >= 1 && m <= 12) ? _months[m - 1] : '';
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Reprint detail
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherReprintDetailScreen extends StatefulWidget {
  const TeacherReprintDetailScreen({super.key, required this.requestId, this.api});
  final String requestId;
  final Api? api;

  @override
  State<TeacherReprintDetailScreen> createState() =>
      _TeacherReprintDetailScreenState();
}

class _TeacherReprintDetailScreenState extends State<TeacherReprintDetailScreen> {
  Map<String, dynamic>? _r;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await api.teacherReprintQueue();
      if (!mounted) return;
      Map<String, dynamic>? found;
      for (final r in rows) {
        if (r is Map && '${r['id'] ?? r['orderId'] ?? ''}' == widget.requestId) {
          found = Map<String, dynamic>.from(r);
          break;
        }
      }
      setState(() {
        _r = found;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the reprint request.';
      });
    }
  }

  String _studentLabel(Map<String, dynamic> r) {
    // LIVE row carries the real student name (teacher.service.reprintQueue).
    final name = '${r['studentName'] ?? r['fullName'] ?? r['name'] ?? ''}';
    if (name.isNotEmpty && name != 'null') return name;
    return '\u2014';
  }

  String _fmt(String iso) {
    if (iso.isEmpty || iso == 'null') return '\u2014';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    String two(int v) => v.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)} ${two(d.hour)}:${two(d.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('${widget.requestId}', trailing: PrPill('—')),
          PrError(message: _error!, onRetry: _load),
        ],
      );
    }
    final r = _r;
    if (r == null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('${widget.requestId}', trailing: PrPill('—')),
          PrEmpty(
            icon: Icons.refresh,
            title: 'No reprint request',
            sub: 'No reprint request matches id "${widget.requestId}". This '
                'screen opens from the reprint queue, so an unknown id means '
                'the request was never raised or is out of your class scope.',
          ),
        ],
      );
    }
    final status = '${r['status'] ?? '—'}';
    final pending = status.toLowerCase() == 'pending';
    final decided = status.toLowerCase() == 'approved' || status.toLowerCase() == 'rejected';
    final student = _studentLabel(r);
    final initial = (student.isNotEmpty && student != '—') ? student[0] : '—';
    final adm = '${r['admissionNo'] ?? r['adm'] ?? ''}';
    final cls = '${r['className'] ?? r['cls'] ?? ''}';
    final scope = <String>[];
    if (cls.isNotEmpty) scope.add(cls);
    if (adm.isNotEmpty) scope.add('Adm $adm');
    final scopeText = scope.isNotEmpty ? scope.join(' · ') : '—';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                CircleAvatar(
                                  radius: 22,
                                  backgroundColor: M3Vibrant.container(cs, 0),
                  child: Text(initial,
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: M3Vibrant.onContainer(cs, 0))),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(student == '—' ? 'Student' : student,
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      if (scopeText != '—')
                        Text(scopeText,
                            style: TextStyle(
                                fontSize: M3Type.tiny,
                                color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                PrPill(status),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        SectionHead('Request', marginTop: 0),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _kv(context, 'Request ID', '${r['id'] ?? widget.requestId}'),
            _kv(context, 'Raised', _fmt('${r['createdAt'] ?? ''}')),
            _kv(context, 'Reason', '${r['reason'] ?? '—'}'),
            _kv(context, 'Copies', '${r['quantity'] ?? '—'}'),
            _kv(context, 'Scope', scopeText),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Status timeline',
                style: TextStyle(
                    fontSize: M3Type.sectionHead,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            const SizedBox(height: 10),
            _flowStep(context, Icons.history, 'Request raised',
                '${_fmt('${r['createdAt'] ?? ''}')} · ${student == '—' ? '—' : student}', 'done'),
            _flowStep(context, Icons.refresh, 'Teacher review', 'Class-scoped · C25',
                pending ? 'cur' : (decided ? 'done' : '')),
            _flowStep(context, Icons.check, 'Decision',
                pending ? 'Pending — awaiting decision' : '$status — no further action',
                decided ? 'done' : ''),
          ],
        ),
        const SizedBox(height: 16),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'The teacher records the reason and forwards the request. The final decision is '
              'the vendor-side approver / Super Admin (R-4 · C38/C57) — no approve/reject authority.'),
        ),
        const SizedBox(height: 12),
        if (pending) ...[
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              PrButton('Approve',
                  icon: Icons.check, expanded: true,
                  onTap: () => showBlockedDialog(context, 'Approve reprint',
                      'R-4: reprint approval is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request — no approve authority.')),
              PrButton('Reject',
                  icon: Icons.close, outlined: true, expanded: true,
                  onTap: () => showBlockedDialog(context, 'Reject reprint',
                      'R-4: reprint rejection is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request — no reject authority.')),
            ],
          ),
        ] else
          PrPill('$status — no further action', tone: PillTone.ok),
      ],
    );
  }

  Widget _flowStep(BuildContext context, IconData icon, String label,
      String sub, String state) {
    final cs = Theme.of(context).colorScheme;
    final done = state == 'done';
    final cur = state == 'cur';
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: cur
                  ? cs.primaryContainer
                  : (done ? cs.surfaceContainerHighest : null),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(icon,
                size: 16,
                color: cur
                    ? cs.onPrimaryContainer
                    : (done ? cs.onSurfaceVariant
                        : cs.onSurfaceVariant.withOpacity(0.4))),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(label,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(sub,
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _kv(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 9),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w500,
                    color: cs.onSurface)),
          ),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Corrections (endorse · C36)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherCorrectionsScreen extends StatefulWidget {
  const TeacherCorrectionsScreen({super.key, required this.onOpenDetail, this.api});
  final void Function(String id) onOpenDetail;
  final Api? api;

  @override
  State<TeacherCorrectionsScreen> createState() => _TeacherCorrectionsScreenState();
}

class _TeacherCorrectionsScreenState extends State<TeacherCorrectionsScreen> {
  List<Map<String, dynamic>> _items = const [];
  bool _loading = true;
  String? _error;
  String? _busyId;

  int get _open => _items.where((r) {
    final s = '${r['status'] ?? ''}'.toLowerCase();
    return s == 'pending' || s == 'open';
  }).length;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LIVE corrections: GET /teacher/corrections. The teacher reviews + approves
  /// (C24, class-scoped via user_classes) or rejects with a reason (C38).
  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await api.teacherCorrections();
      if (!mounted) return;
      setState(() {
        _items = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load corrections.';
      });
    }
  }

  /// Endorse = POST /corrections/:id/teacher-approve (C24). The busy spinner is
  /// shown on the tapped card; success updates the row to `teacher_approved`.
  Future<void> _endorse(Map<String, dynamic> r) async {
    final api = widget.api;
    final id = '${r['id'] ?? ''}';
    if (api == null || id.isEmpty || _busyId != null) return;
    setState(() => _busyId = id);
    try {
      await api.teacherApproveCorrection(id);
      if (!mounted) return;
      setState(() {
        _busyId = null;
        _items = [
          for (final it in _items)
            if ('${it['id']}' == id) {...it, 'status': 'teacher_approved'} else it,
        ];
      });
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Correction endorsed for sign-off.')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busyId = null);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not endorse correction: $e')));
    }
  }

  /// Reject = POST /corrections/:id/reject with a required reason (C38).
  Future<void> _reject(Map<String, dynamic> r) async {
    final api = widget.api;
    final id = '${r['id'] ?? ''}';
    if (api == null || id.isEmpty || _busyId != null) return;
    final reason = await _askReason();
    if (reason == null || reason.trim().isEmpty) return;
    if (!mounted) return;
    setState(() => _busyId = id);
    try {
      await api.rejectCorrection(id, reason.trim());
      if (!mounted) return;
      setState(() {
        _busyId = null;
        _items = [
          for (final it in _items)
            if ('${it['id']}' == id) {...it, 'status': 'rejected'} else it,
        ];
      });
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Correction rejected.')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busyId = null);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not reject correction: $e')));
    }
  }

  Future<String?> _askReason() {
    final ctrl = TextEditingController();
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reject correction'),
        content: TextField(
          controller: ctrl,
          maxLines: 3,
          autofocus: true,
          decoration: const InputDecoration(
            labelText: 'Reject reason (required)',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancel')),
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(ctrl.text),
              child: const Text('Reject')),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Correction Requests',
            trailing: StatusChip('$_open open', tone: PillTone.warn, dot: true)),
        Text('Endorse corrections raised on student data (two-tier flow: '
            'Teacher endorse → Principal/approver sign-off · PRS §15.3).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        if (_items.isEmpty && _error == null)
          PrEmpty(
            icon: Icons.assignment_outlined,
            title: 'No corrections',
            sub: 'No correction requests on your classes right now.',
          ),
        for (var i = 0; i < _items.length; i++) ...[
          _corrCard(context, _items[i], i),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  Widget _corrCard(BuildContext context, Map<String, dynamic> r, int i) {
    final cs = Theme.of(context).colorScheme;
    final status = '${r['status'] ?? '—'}';
    final pending = status.toLowerCase() == 'pending' || status.toLowerCase() == 'open';
    final busy = _busyId != null && _busyId == '${r['id']}';
    final requestId = '${r['id'] ?? ''}';
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => widget.onOpenDetail(requestId),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: cs.tertiaryContainer,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(Icons.edit_outlined,
                    color: cs.onTertiaryContainer, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(requestId,
                            style: TextStyle(
                                fontSize: M3Type.small,
                                fontWeight: FontWeight.w700,
                                color: cs.onSurfaceVariant)),
                        const SizedBox(width: 8),
                        PrPill(status),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Flexible(
                          child: Text(
                            _corrStudentLabel(r),
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            '· ${_corrScope(r)}',
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontSize: M3Type.small,
                                color: cs.onSurfaceVariant),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text('${_change(r)}',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                    const SizedBox(height: 4),
                    Text('Raised ${_fmtDate('${r['createdAt'] ?? ''}')}',
                        style: TextStyle(
                            fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            ],
          ),
          if (pending) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                PrButton('Endorse',
                    icon: Icons.check, expanded: false,
                    onTap: busy ? null : () => _endorse(r)),
                PrButton('Reject',
                    icon: Icons.close, outlined: true, expanded: false,
                    onTap: busy ? null : () => _reject(r)),
              ],
            ),
          ],
        ],
      ),
    );
  }

  /// Honest old→new for the changed field; '—' when neither is returned.
  String _change(Map<String, dynamic> r) {
    final o = r['oldValue'] ?? r['old_value'];
    final n = r['newValue'] ?? r['new_value'];
    if (o == null && n == null) return '\u2014';
    return '${o ?? '\u2014'} \u2192 ${n ?? '\u2014'}';
  }

  /// Real student name from the LIVE corrections row (teacher.service.corrections
  /// projects full_name → studentName); honest em-dash (C28) when absent.
  String _corrStudentLabel(Map<String, dynamic> r) {
    final name = '${r['studentName'] ?? r['fullName'] ?? r['name'] ?? ''}';
    if (name.isNotEmpty && name != 'null') return name;
    return '\u2014';
  }

  /// Prototype meta: `<b>s.name</b> · Adm s.adm · c.field`. Renders the honest
  /// adm + class + field scope, '—' for anything the backend omits.
  String _corrScope(Map<String, dynamic> r) {
    final parts = <String>[];
    final adm = '${r['admissionNo'] ?? r['adm'] ?? ''}';
    if (adm.isNotEmpty && adm != 'null') parts.add('Adm $adm');
    final cls = '${r['className'] ?? r['cls'] ?? ''}';
    if (cls.isNotEmpty && cls != 'null') parts.add(cls);
    final field = '${r['field'] ?? ''}';
    if (field.isNotEmpty && field != 'null') parts.add(field);
    return parts.isEmpty ? '\u2014' : parts.join(' · ');
  }

  String _fmtDate(String iso) {
    if (iso.isEmpty || iso == 'null') return '\u2014';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(d.day)} ${_mon(d.month)} \u00b7 ${two(d.hour)}:${two(d.minute)}';
  }

  static const List<String> _months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  String _mon(int m) => (m >= 1 && m <= 12) ? _months[m - 1] : '';
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Correction detail
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherCorrDetailScreen extends StatefulWidget {
  const TeacherCorrDetailScreen(
      {super.key, required this.requestId, this.api});
  final String requestId;
  final Api? api;

  @override
  State<TeacherCorrDetailScreen> createState() => _TeacherCorrDetailScreenState();
}

class _TeacherCorrDetailScreenState extends State<TeacherCorrDetailScreen> {
  Map<String, dynamic>? _r;
  bool _loading = true;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await api.teacherCorrections();
      if (!mounted) return;
      Map<String, dynamic>? found;
      for (final r in rows) {
        if (r is Map && '${r['id'] ?? ''}' == widget.requestId) {
          found = Map<String, dynamic>.from(r);
          break;
        }
      }
      setState(() {
        _r = found;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the correction.';
      });
    }
  }

  Future<void> _endorse() async {
    final api = widget.api;
    final r = _r;
    if (api == null || r == null || _busy) return;
    setState(() => _busy = true);
    try {
      await api.teacherApproveCorrection('${r['id'] ?? ''}');
      if (!mounted) return;
      setState(() {
        _busy = false;
        _r = {...r, 'status': 'teacher_approved'};
      });
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Correction endorsed for sign-off.')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not endorse correction: $e')));
    }
  }

  Future<void> _reject() async {
    final api = widget.api;
    final r = _r;
    if (api == null || r == null || _busy) return;
    final reason = await _askReason();
    if (reason == null || reason.trim().isEmpty) return;
    if (!mounted) return;
    setState(() => _busy = true);
    try {
      await api.rejectCorrection('${r['id'] ?? ''}', reason.trim());
      if (!mounted) return;
      setState(() {
        _busy = false;
        _r = {...r, 'status': 'rejected'};
      });
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Correction rejected.')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not reject correction: $e')));
    }
  }

  Future<String?> _askReason() {
    final ctrl = TextEditingController();
    return showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reject correction'),
        content: TextField(
          controller: ctrl,
          maxLines: 3,
          autofocus: true,
          decoration: const InputDecoration(
            labelText: 'Reject reason (required)',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancel')),
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(ctrl.text),
              child: const Text('Reject')),
        ],
      ),
    );
  }

  String _change(Map<String, dynamic> r) {
    final o = r['oldValue'] ?? r['old_value'];
    final n = r['newValue'] ?? r['new_value'];
    if (o == null && n == null) return '\u2014';
    return '${o ?? '\u2014'} \u2192 ${n ?? '\u2014'}';
  }

  /// Real student name from the LIVE corrections row; honest '—' (C28).
  String _corrDetailName(Map<String, dynamic> r) {
    final name = '${r['studentName'] ?? r['fullName'] ?? r['name'] ?? ''}';
    if (name.isNotEmpty && name != 'null') return name;
    return '\u2014';
  }

  /// Honest detail for a correction: the teacher's note when present, else the
  /// old→new change, else '—'. The backend has no `detail` column.
  String _corrDetail(Map<String, dynamic> r) {
    final note = '${r['note'] ?? ''}';
    if (note.isNotEmpty && note != 'null') return note;
    return _change(r);
  }

  String _fmt(String iso) {
    if (iso.isEmpty || iso == 'null') return '\u2014';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    String two(int v) => v.toString().padLeft(2, '0');
    return '${d.year}-${two(d.month)}-${two(d.day)} ${two(d.hour)}:${two(d.minute)}';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('${widget.requestId}', trailing: PrPill('—')),
          PrError(message: _error!, onRetry: _load),
        ],
      );
    }
    final r = _r;
    if (r == null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('${widget.requestId}', trailing: PrPill('—')),
          PrEmpty(
            icon: Icons.assignment_outlined,
            title: 'No correction',
            sub: 'No correction request matches id "${widget.requestId}". This '
                'screen opens from the corrections queue, so an unknown id '
                'means the request was never raised or is out of your class '
                'scope.',
          ),
        ],
      );
    }
    final status = '${r['status'] ?? '—'}';
    final pending = status.toLowerCase() == 'pending' || status.toLowerCase() == 'open';
    final endorsed = status.toLowerCase() == 'endorsed';
    final rejected = status.toLowerCase() == 'rejected';
    final decided = endorsed || rejected;
    // Prototype meta order: `Adm s.adm · s.cls-s.sec`. LIVE corrections row
    // carries the real studentName (teacher.service.corrections projects
    // full_name → studentName); honest em-dash (C28) when the backend omits it.
    final studentName = _corrDetailName(r);
    final scope = <String>[];
    final adm = '${r['admissionNo'] ?? r['adm'] ?? ''}';
    final cls = '${r['className'] ?? r['cls'] ?? ''}';
    if (adm.isNotEmpty && adm != 'null') scope.add('Adm $adm');
    if (cls.isNotEmpty && cls != 'null') scope.add(cls);
    final scopeText = scope.isNotEmpty ? scope.join(' · ') : '—';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                CircleAvatar(
                                  radius: 22,
                                  backgroundColor: M3Vibrant.container(cs, 1),
                                  child: Text(
                      studentName == '—' ? '—' : studentName.characters.first,
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: M3Vibrant.onContainer(cs, 1))),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(studentName,
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      if (scopeText != '—')
                        Text(scopeText,
                            style: TextStyle(
                                fontSize: M3Type.tiny,
                                color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                PrPill(status),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        SectionHead('Correction', marginTop: 0),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _kv(context, 'Request ID', '${r['id'] ?? widget.requestId}'),
            _kv(context, 'Raised', _fmt('${r['createdAt'] ?? ''}')),
            _kv(context, 'Field', '${r['field'] ?? '—'}'),
            // LIVE row has no `detail` column — the honest change (old→new) or
            // the teacher's note; '—' when neither is returned (C28).
            _kv(context, 'Detail', _corrDetail(r)),
            _kv(context, 'Scope', scopeText),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Endorsement timeline',
                style: TextStyle(
                    fontSize: M3Type.sectionHead,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            const SizedBox(height: 10),
            _corrFlowStep(context, Icons.assignment, 'Correction raised',
                '${_fmt('${r['createdAt'] ?? ''}')} · $studentName', 'done'),
            _corrFlowStep(context, Icons.history, 'Teacher endorsement',
                'Two-tier flow · C36', pending ? 'cur' : (decided ? 'done' : '')),
            _corrFlowStep(context, Icons.check, 'Principal / approver sign-off',
                'Final approval (C36)', endorsed ? 'done' : ''),
          ],
        ),
        const SizedBox(height: 16),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'C36: the teacher endorses a correction; the Principal (or a '
              'delegated approver) gives final approval. The correction is '
              'applied and the ID-card record is regenerated.'),
        ),
        const SizedBox(height: 12),
        if (pending) ...[
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              PrButton('Endorse',
                  icon: Icons.check, expanded: true,
                  onTap: _endorse),
              PrButton('Reject',
                  icon: Icons.close, outlined: true, expanded: true,
                  onTap: _reject),
            ],
          ),
        ] else
          PrPill('$status — routed for sign-off', tone: PillTone.ok),
      ],
    );
  }

  Widget _corrFlowStep(BuildContext context, IconData icon, String label,
      String sub, String state) {
    final cs = Theme.of(context).colorScheme;
    final done = state == 'done';
    final cur = state == 'cur';
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: cur
                  ? cs.primaryContainer
                  : (done ? cs.surfaceContainerHighest : null),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(icon,
                size: 16,
                color: cur
                    ? cs.onPrimaryContainer
                    : (done ? cs.onSurfaceVariant
                        : cs.onSurfaceVariant.withOpacity(0.4))),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(label,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(sub,
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _kv(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 9),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w500,
                    color: cs.onSurface)),
          ),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Reports (per-class completeness)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherReportsScreen extends StatefulWidget {
  const TeacherReportsScreen({super.key, this.api});
  final Api? api;

  @override
  State<TeacherReportsScreen> createState() => _TeacherReportsScreenState();
}

class _TeacherReportsScreenState extends State<TeacherReportsScreen> {
  String? _exportMsg;
  bool _exporting = false;

  Map<String, dynamic>? _data;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LIVE aggregates: GET /teacher/reports (real `students` + `proofs` +
  /// `correction_requests` counts, class-scoped server-side). The screen used to
  /// render the [TData] sample classes/deadlines — that sample is gone; an empty
  /// class list is reported as empty, and deadlines come from the endpoint's own
  /// `data.deadlines` with `meta.deadlinesAvailable:false` naming the reason.
  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() {
        _loading = false;
        _error = 'No API connection.';
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final d = await api.teacherReports();
      if (!mounted) return;
      setState(() {
        _data = d;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the reports. $e';
      });
    }
  }

  /// REAL export (C28): GET /school/reports/export?format=csv via
  /// [Api.exportSchoolReportsCsv]. The server's CSV is written to a temp file
  /// (so it can be opened/sent) and its real length is reported — the same
  /// export contract the Principal reports screen uses
  /// (principal_members.dart). The CSV is never fabricated.
  Future<void> _export() async {
    final Api? api = widget.api;
    if (api == null) {
      await showBlockedDialog(context, 'Export CSV',
          'No API connection is available for this screen, so the report '
          'cannot be exported.');
      return;
    }
    if (_exporting) return;
    setState(() => _exporting = true);
    // The export itself is the contract (GET /school/reports/export?format=csv,
    // the server's own CSV); mirroring it to the clipboard is best-effort and
    // must never mask the server's verdict (good or bad). Never fabricated.
    String msg;
    try {
      final csv = await api.exportSchoolReportsCsv();
      try {
        await Clipboard.setData(ClipboardData(text: csv));
      } catch (_) {}
      msg = 'Report exported (${csv.length} chars)';
    } catch (e) {
      msg = 'Export failed: $e';
    }
    if (!mounted) return;
    setState(() {
      _exporting = false;
      _exportMsg = msg;
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final d = (_data?['data'] is Map)
        ? Map<String, dynamic>.from(_data!['data'] as Map)
        : <String, dynamic>{};
    final meta = (_data?['meta'] is Map)
        ? Map<String, dynamic>.from(_data!['meta'] as Map)
        : <String, dynamic>{};
    final perClass =
        (d['perClass'] is List) ? (d['perClass'] as List) : const <dynamic>[];
    final deadlines =
        (d['deadlines'] is List) ? (d['deadlines'] as List) : const <dynamic>[];
    final deadlinesOk = meta['deadlinesAvailable'] == true;
    String n(String k) => '${d[k] ?? 0}';
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Reports',
            trailing: PrActionChip('Export',
                icon: Icons.download_outlined,
                onTap: _exporting ? null : _export)),
        Text('Class-level reports for your assigned classes only.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        if (_exportMsg != null) ...[
          Text(_exportMsg!,
              style: TextStyle(fontSize: M3Type.small, color: cs.primary)),
          const SizedBox(height: 12),
        ],
        _reportCard(context, Icons.groups_outlined, 'Students in scope',
            n('studentsInScope'), 'Assigned classes only'),
        _reportCard(context, Icons.photo_camera_outlined, 'Missing photos',
            n('missingPhotos'), 'Need recapture / upload'),
        _reportCard(context, Icons.fact_check_outlined,
            'Verification pending', n('unverified'), 'Awaiting teacher review'),
        _reportCard(context, Icons.badge_outlined, 'Correction requests',
            n('correctionsPending'), 'Proof/data corrections open'),
        SectionHead('Class completeness', marginTop: 16),
        SectionCard(
          children: [
            if (perClass.isEmpty)
              Text('No students in your assigned classes yet.',
                  style: TextStyle(
                      fontSize: M3Type.small,
                      color: cs.onSurfaceVariant))
            else
              for (var i = 0; i < perClass.length; i++)
                _classRow(context, perClass[i], i),
          ],
        ),
        SectionHead('Project deadlines', marginTop: 16),
        SectionCard(
          children: [
            if (deadlines.isEmpty)
              Text(
                  deadlinesOk
                      ? 'No project deadline is set right now.'
                      : 'No deadline table exists yet on the server '
                          '(${meta['deadlinesReason'] ?? 'unavailable'}) — '
                          'deadlines cannot be listed.',
                  style: TextStyle(
                      fontSize: M3Type.small,
                      color: cs.onSurfaceVariant))
            else
              for (final dl in deadlines)
                if (dl is Map)
                  _deadlineRow(context, dl.cast<String, dynamic>()),
          ],
        ),
        const SizedBox(height: 14),
        Text('Reports are read-only; corrections are handled from Students '
            'or Verify.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
      ),
    );
  }

  /// One aggregate card (prototype `report(icon, label, val, sub)`).
  Widget _reportCard(BuildContext context, IconData icon, String label,
      String value, String sub) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: SectionCard(
        flat: true,
        children: [
          Row(
            children: [
              Icon(icon, size: 22, color: cs.primary),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label,
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    Text(sub,
                        style: TextStyle(
                            fontSize: M3Type.small,
                            color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              Text(value,
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _classRow(BuildContext context, Map<String, dynamic> c, int i) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(_classLabel(c),
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
          ),
          Expanded(
            child: PrProgress(
                value: (num.tryParse('${c['completeness'] ?? 0}') ?? 0)
                    .toDouble()),
          ),
          const SizedBox(width: 8),
          SizedBox(
            width: 44,
            child: Text('${c['completeness'] ?? 0}%',
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
        ],
      ),
    );
  }

  /// Live `perClass.name` is the real `classes.name`; strip a leading 'Class '
  /// so the row reads 'Class 10A' exactly like the prototype's repRow.
  static String _classLabel(Map<String, dynamic> c) {
    final n = '${c['name'] ?? c['classId'] ?? '\u2014'}';
    final s = n.replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
    final students = c['students'];
    return students == null ? 'Class $s' : 'Class $s \u00b7 $students students';
  }

  Widget _bar(BuildContext context, String label, String status, int pct, int tone) {
    final cs = Theme.of(context).colorScheme;
    return Row(
      children: [
        SizedBox(
          width: 88,
          child: Text(label,
              style: TextStyle(
                  fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ),
        Expanded(child: PrProgress(value: pct.toDouble())),
        const SizedBox(width: 8),
        SizedBox(
          width: 70,
          child: Text(status,
              textAlign: TextAlign.right,
              style: TextStyle(
                  fontSize: M3Type.tiny,
                  fontWeight: FontWeight.w600,
                  color: cs.primary)),
        ),
      ],
    );
  }

  Widget _deadlineRow(BuildContext context, Map<String, dynamic> d) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${d['project']}',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text('Due ${d['due']} \u00b7 ${d['days']} days left',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          PrPill('${d['progress']}%'),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Support
/// ─────────────────────────────────────────────────────────────────────────────
/// Support — help-desk entry points + the teacher's own tickets.
///
/// `ticket-raise` is REAL (§23.9 Gap A): the 'Raise a ticket' action opens a
/// composer and calls [Api.teacherRaiseTicket] → POST /complaints
/// (complaints.controller `raise`, @RequireScope('client'), C37 lifecycle).
/// The backend sets status='open', raised_by = the caller and derives the C44
/// SLA clocks from the complaint category. A raised ticket is appended to the
/// list below so the teacher sees the record they just created. Success and
/// error are surfaced honestly — never a fake "sent".
class TeacherSupportScreen extends StatefulWidget {
  const TeacherSupportScreen({super.key, this.api});
  final Api? api;

  @override
  State<TeacherSupportScreen> createState() => _TeacherSupportScreenState();
}

class _TeacherSupportScreenState extends State<TeacherSupportScreen> {
  /// The teacher's tickets. Starts EMPTY (honest) and is filled by the REAL
  /// list from GET /teacher/tickets. A ticket raised via POST /complaints is
  /// inserted at the top so it is visible without a refetch.
  final List<Map<String, dynamic>> _tickets = <Map<String, dynamic>>[];
  final _subjectCtrl = TextEditingController();
  final _detailCtrl = TextEditingController();
  String? _topic;
  bool _raising = false;
  String? _raiseError;

  static const List<String> _topics = [
    'Data correction',
    'Attendance',
    'Photo / capture',
    'App / system issue',
  ];

  @override
  void initState() {
    super.initState();
    _loadTickets();
  }

  Future<void> _loadTickets() async {
    final api = widget.api;
    if (api == null) return; // no API → sample fallback stays
    try {
      final rows = await api.teacherTickets();
      if (!mounted) return;
      setState(() {
        _tickets
          ..clear()
          ..addAll(
              rows.map((r) => Map<String, dynamic>.from(r as Map)).toList());
      });
    } catch (_) {
      // honest fallback: keep the sample seed; the raise flow still works.
    }
  }

  /// Raise a ticket → POST /complaints (teacherRaiseTicket). The backend sets
  /// status='open' and raises it against the caller's own school (C37).
  Future<void> _raiseTicket() async {
    final api = widget.api;
    if (api == null) {
      await showBlockedDialog(context, 'Raise a ticket',
          'No API connection is available for this screen, so a support ticket '
          'cannot be raised.');
      return;
    }
    final subject = _subjectCtrl.text.trim();
    if (subject.isEmpty) {
      setState(() => _raiseError = 'Add a subject for the ticket');
      return;
    }
    setState(() {
      _raising = true;
      _raiseError = null;
    });
    try {
      final data = await api.teacherRaiseTicket({
        'subject': subject,
        if (_topic != null && _topic!.isNotEmpty) 'topic': _topic,
        'detail': _detailCtrl.text.trim(),
      });
      if (!mounted) return;
      _subjectCtrl.clear();
      _detailCtrl.clear();
      setState(() {
        _topic = null;
        _tickets.insert(0, Map<String, dynamic>.from(data as Map));
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Ticket raised.'),
        ));
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _raiseError = 'Could not raise ticket: $e');
    } finally {
      if (mounted) setState(() => _raising = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Support',
            trailing: PrPill('${_tickets.length} ticket(s)')),
        Text('Raise a ticket against a class, student or system issue. '
            'You see your own tickets (C73).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            DropdownButtonFormField<String>(
              value: _topic,
              isExpanded: true,
              items: _topics
                  .map((t) => DropdownMenuItem(
                        value: t,
                        child: Text(t),
                      ))
                  .toList(),
              onChanged: (v) => setState(() => _topic = v),
              decoration: const InputDecoration(
                labelText: 'Topic',
                isDense: true,
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _detailCtrl,
              maxLines: 4,
              decoration: const InputDecoration(
                labelText: 'Details',
                hintText: 'Describe the issue...',
                isDense: true,
              ),
            ),
            if (_raiseError != null) ...[
              const SizedBox(height: 10),
              Text(_raiseError!,
                  style: TextStyle(fontSize: M3Type.small, color: cs.error)),
            ],
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: PrButton(
                'Raise ticket',
                icon: Icons.send_outlined,
                onTap: _raising ? null : _raiseTicket,
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        SectionHead('My tickets', marginTop: 0),
        SectionCard(
          children: [
            if (_tickets.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text('No tickets raised yet.',
                    style: TextStyle(
                        color: Theme.of(context).colorScheme.outline,
                        fontSize: 14)),
              )
            else
              for (final t in _tickets) _ticketRow(context, t),
          ],
        ),
        const SizedBox(height: 12),
        Text('Tickets route to the school support desk; escalation follows SLA rules.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
    );
  }

  Widget _ticketRow(BuildContext context, Map<String, dynamic> t) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: cs.secondaryContainer,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(Icons.mail_outline,
                size: 20, color: cs.onSecondaryContainer),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${t['topic'] ?? t['subject'] ?? ''}',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text('${t['id']} · ${t['time'] ?? t['created_at'] ?? ''}',
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          PrPill('${t['status'] ?? ''}'),
        ],
      ),
    );
  }
}
/// ─────────────────────────────────────────────────────────────────────────────
/// Products (gallery · order enquiry)
/// ─────────────────────────────────────────────────────────────────────────────
/// Product gallery — GET /teacher/products is NOT in the teacher contract
/// (backend ask), so the gallery renders an honest empty state: zero product
/// cards, never a sample. The 'Suggested to you' chip opens the real
/// Notifications screen.
class TeacherProductsScreen extends StatefulWidget {
  const TeacherProductsScreen({
    super.key,
    required this.onOpenProduct,
    required this.onOpenNotifications,
    this.api,
  });
  final void Function(int id) onOpenProduct;
  final VoidCallback onOpenNotifications;
  final Api? api;

  @override
  State<TeacherProductsScreen> createState() => _TeacherProductsScreenState();
}

class _TeacherProductsScreenState extends State<TeacherProductsScreen> {
  /// Live published products from `GET /teacher/products`. null = loading;
  /// empty = honest empty (backend has no products table yet); non-empty =
  /// real rows (rendered as the prototype's 2-column gallery grid).
  List<dynamic>? _products;
  String? _reason;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _error = false;
      _reason = null;
    });
    try {
      final body = await widget.api?.teacherProducts();
      if (!mounted) return;
      final data = body?['data'];
      final meta = body?['meta'];
      setState(() {
        _products = data is List ? data : const <dynamic>[];
        _reason = meta is Map ? '${meta['reason'] ?? ''}' : '';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = true;
        _products = const <dynamic>[];
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final products = _products;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Product Gallery',
            trailing: EdumidPressable(
              onTap: widget.onOpenNotifications,
              child: StatusChip(
                  '${products == null ? '…' : products.length} SKU(s)',
                  dot: true),
            )),
        Text('Browse published EdumID products · view, order or recommend a '
            'product to a colleague.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (products == null)
          const Padding(padding: EdgeInsets.all(8), child: PrSkeletonList())
        else if (_error)
          PrError(message: 'Could not load products.', onRetry: _load)
        else if (products.isEmpty)
          PrEmpty(
            icon: Icons.storefront_outlined,
            title: 'No products yet',
            sub: _reason == 'no-products-table'
                ? 'The product catalogue is not published yet (no products '
                    'table). Products are published by the Super Admin '
                    '(Main Vendor).'
                : 'No published products for this scope right now.',
          )
        else
          _galleryGrid(context, products),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.info_outline,
          child: Text('Products are published by the Super Admin (Main Vendor). You can view, order and '
              'recommend a product to individual colleagues — a suggestion is an '
              'explicit opt-in per person and is never broadcast.'),
        ),
      ],
    );
  }

  /// Prototype `T_galleryCard` 2-column grid (`teacher_app_hermes.html:3793`).
  Widget _galleryGrid(BuildContext context, List<dynamic> products) {
    return GridView.count(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisCount: 2,
      crossAxisSpacing: 12,
      mainAxisSpacing: 12,
      childAspectRatio: 0.78,
      children: [
        for (final p in products) _productCard(context, p),
      ],
    );
  }

  Widget _productCard(BuildContext context, dynamic p) {
    final cs = Theme.of(context).colorScheme;
    final m = p is Map ? Map<String, dynamic>.from(p) : <String, dynamic>{};
    final id = int.tryParse('${m['id'] ?? 0}') ?? 0;
    final name = '${m['name'] ?? m['productName'] ?? '—'}';
    final price = '${m['price'] ?? ''}';
        return GestureDetector(
          onTap: () => widget.onOpenProduct(id),
          child: Card(
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Container(
              width: double.infinity,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [cs.primaryContainer, cs.tertiaryContainer],
                ),
              ),
              child: Text(
                '${m['emoji'] ?? '🪪'}',
                style: const TextStyle(fontSize: 44),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600)),
                const SizedBox(height: 2),
                Text(price.isEmpty ? '—' : price,
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: EdumidPressable(
                        onTap: () => widget.onOpenProduct(id),
                        child: StatusChip('View', dot: true),
                      ),
                    ),
                    const SizedBox(width: 6),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Product detail
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherProductScreen extends StatelessWidget {
  const TeacherProductScreen({super.key, required this.productId});
  final int productId;

  /// Product detail — GET /teacher/products/:id is NOT in the teacher
  /// contract (backend ask), so no product can ever be loaded: an honest
  /// not-available state with the reason, never a sample product.
  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
      children: [
        PrEmpty(
          icon: Icons.storefront_outlined,
          title: 'Product not available',
          sub: 'Product $productId cannot be loaded — the teacher product '
              'detail route (GET /teacher/products/:id) is not available for '
              'this scope yet — backend ask: GET /teacher/products/:id.',
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Social / recognition
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherSocialScreen extends StatefulWidget {
  const TeacherSocialScreen({super.key, this.api});
  final Api? api;
  @override
  State<TeacherSocialScreen> createState() => _TeacherSocialScreenState();
}

class _TeacherSocialScreenState extends State<TeacherSocialScreen> {
  /// Live recognition cards. null = still loading / never loaded; empty list
  /// = loaded but HONEST-EMPTY (no social-cards table); non-empty = real cards.
  List<Map<String, dynamic>>? _cards;
  String? _reason;
  bool _shareConsent = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final api = widget.api;
    if (api == null) {
      setState(() => _reason = 'no-api-connection');
      return;
    }
    try {
      final body = await api.teacherSocialCards();
      if (!mounted) return;
      setState(() {
        final data = body['data'];
        if (data is List && data.isNotEmpty) {
          _cards =
              data.map((c) => Map<String, dynamic>.from(c as Map)).toList();
          _reason = null;
        } else {
          _cards = [];
          final meta = body['meta'];
          _reason = meta is Map ? '${meta['reason'] ?? 'unavailable'}' : 'unavailable';
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _reason = 'load-failed');
    }
  }

  String get _emptyReason {
    switch (_reason) {
      case 'no-social-cards-table':
        return 'Recognition cards need a social-cards table, which isn\u2019t '
            'available yet \u2014 so no cards can be shown. This is an honest '
            'empty state, not a missing feature.';
      case 'no-api-connection':
        return 'No API connection for this screen; recognition cards can\u2019t '
            'be loaded.';
      case 'load-failed':
        return 'Couldn\u2019t load recognition cards. Try again.';
      default:
        return 'Recognition cards are unavailable right now.';
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final cards = _cards;
    final count = cards?.length ?? 0;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Recognition',
            trailing: StatusChip('$count cards', dot: true)),
        Text('Share achievements and recognition with your class.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        // Prototype :3584-3585 — soc-kpi: 3 KPI cards. No share-log endpoint
        // exists for the teacher scope, so Shares / reach stay '—' (never a
        // fabricated figure); class count is not tracked on this screen either.
        Row(
          children: [
            Expanded(child: EdumidKpiTile(value: '\\u2014', label: 'Shares')),
            const SizedBox(width: 10),
            Expanded(child: EdumidKpiTile(value: '\\u2014', label: 'Est. reach')),
            const SizedBox(width: 10),
            Expanded(child: EdumidKpiTile(value: '\\u2014', label: 'My classes')),
          ],
        ),
        const SizedBox(height: 12),
        // Prototype :3586-3587 — consent toggle before any sharing.
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Switch(
                  value: _shareConsent,
                  onChanged: (v) => setState(() => _shareConsent = v),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Allow sharing to Story / Feed / Reel',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text('Recognition cards can be shared with parents and '
                          'the class feed. No student data leaves the school.',
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        // Prototype :3600-3604 — share destinations.
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            _shareChip(Icons.insert_emoticon, 'Story', _shareConsent
                ? () => _shareTo('story')
                : null),
            _shareChip(Icons.feed_outlined, 'Feed', _shareConsent
                ? () => _shareTo('feed')
                : null),
            _shareChip(Icons.movie_outlined, 'Reel', _shareConsent
                ? () => _shareTo('reel')
                : null),
          ],
        ),
        const SizedBox(height: 16),
        if (cards == null)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 24),
            child: Center(
              child: CircularProgressIndicator(strokeWidth: 2.5),
            ),
          )
        else if (cards.isEmpty)
          SectionCard(
            padding: const EdgeInsets.all(16),
            children: [
              Text(_emptyReason,
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ],
          )
        else
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              for (var i = 0; i < cards.length; i++) _card(context, cards[i], i),
            ],
          ),
      ],
    );
  }

  Widget _card(BuildContext context, Map<String, dynamic> c, int i) {
    final cs = Theme.of(context).colorScheme;
    return SizedBox(
      width: (MediaQuery.of(context).size.width - 44) / 2,
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: M3Vibrant.container(cs, i),
              borderRadius: BorderRadius.circular(13),
            ),
            child: Text('${c['emoji']}', style: const TextStyle(fontSize: 22)),
          ),
          const SizedBox(height: 10),
          Text('${c['title']}',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontSize: M3Type.listSub,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface)),
          Text('${c['who']}',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          Text('${c['sub']}',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  Widget _shareChip(IconData icon, String label, VoidCallback? onTap) {
    final cs = Theme.of(context).colorScheme;
    return M3Pressable(
      pressedScale: 0.96,
      radius: 12,
      child: Container(
        width: 88,
        height: 88,
        decoration: BoxDecoration(
          color: onTap == null ? cs.surfaceContainerLowest : cs.surfaceContainer,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: onTap == null ? cs.outlineVariant : cs.primary,
            width: 1.5,
          ),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 24, color: onTap == null ? cs.onSurfaceVariant : cs.primary),
              const SizedBox(height: 6),
              Text(label,
                  style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: onTap == null ? cs.onSurfaceVariant : cs.primary)),
            ],
          ),
        ),
      ),
    );
  }

  void _shareTo(String dest) {
    if (!_shareConsent) {
      showBlockedDialog(
          context, 'Share to $dest',
          'You must turn on "Allow social sharing" before sharing.');
      return;
    }
    // HONEST BLOCK — no social-share endpoint exists yet (backend ask).
    // We do not fake a "shared" success snackbar.
    showBlockedDialog(
        context, 'Share to $dest',
        'Sharing to $dest is not connected yet — backend ask: social share '
        'endpoint not exposed for teacher scope.');
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Add student — REAL create via POST /school/students (§23.9 Gap B)
/// ─────────────────────────────────────────────────────────────────────────────
///
/// `submit-student-full` is REAL: the form's required fields map to the
/// school-data `CreateStudentDto` ({admissionNo, fullName, rollNo?, gender?,
/// guardian?, bloodGroup?, classId?}; admissionNo + fullName are required
/// server-side, 400 otherwise). classId is chosen from the teacher's REAL
/// assigned classes (GET /school/classes). The create is @RequireScope('client')
/// — the teacher's JWT carries `client`, so the student is added to the
/// caller's OWN school. Success/error are surfaced honestly.
///
/// `ns-photo-*` is REAL: `POST /school/students/:id/photo` (base64-in-JSON,
/// `student.photo.upload`) — migration `0078_photo_upload_teacher_staff.sql`
/// grants the key to `teacher` and the service keeps the own-assigned-class
/// scope. The button is live once the student record exists.
class TeacherAddStudentScreen extends StatefulWidget {
  const TeacherAddStudentScreen({super.key, this.api});
  final Api? api;

  @override
  State<TeacherAddStudentScreen> createState() =>
      _TeacherAddStudentScreenState();
}

class _TeacherAddStudentScreenState extends State<TeacherAddStudentScreen> {
  final _admissionCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _rollCtrl = TextEditingController();
  final _genderCtrl = TextEditingController();
  final _dobCtrl = TextEditingController();
  final _religionCtrl = TextEditingController();
  final _casteCtrl = TextEditingController();
  final _parentMobileCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _guardianCtrl = TextEditingController();
  final _bloodCtrl = TextEditingController();
  List<dynamic> _classes = const [];
  String? _classId;
  bool _busy = false;
  String? _result;
  String? _error;

  /// Id of the student created by the last successful `_submit` — the photo
  /// upload (`POST /school/students/:id/photo`) needs it, so the photo stage
  /// stays honest until a record actually exists.
  String? _createdId;
  String? _photoNote;

  @override
  void initState() {
    super.initState();
    _loadClasses();
  }

  @override
  void dispose() {
    _admissionCtrl.dispose();
    _nameCtrl.dispose();
    _rollCtrl.dispose();
    _genderCtrl.dispose();
    _dobCtrl.dispose();
    _religionCtrl.dispose();
    _casteCtrl.dispose();
    _parentMobileCtrl.dispose();
    _emailCtrl.dispose();
    _addressCtrl.dispose();
    _guardianCtrl.dispose();
    _bloodCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadClasses() async {
    final api = widget.api;
    if (api == null) return;
    try {
      final list = await api.teacherClasses();
      if (!mounted) return;
      setState(() {
        _classes = list;
        if (_classId == null && list.isNotEmpty) {
          _classId = '${(list.first as Map)['id']}';
        }
      });
    } catch (_) {
      // Classes are best-effort; the class dropdown can stay empty and the
      // teacher can still submit (classId is optional in the DTO).
    }
  }

  InputDecoration _dec(String label, String hint) {
    final cs = Theme.of(context).colorScheme;
    return InputDecoration(
      labelText: label,
      hintText: hint,
      isDense: true,
      filled: true,
      fillColor: cs.surfaceContainerLow,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide.none,
      ),
    );
  }

  /// REAL create (C24): POST /school/students via [Api.createStudent]. The body
  /// matches the school-data CreateStudentDto (camelCase). admissionNo +
  /// fullName are required server-side. Success/error are surfaced honestly.
  Future<void> _submit() async {
    final api = widget.api;
    if (api == null) {
      await showBlockedDialog(context, 'Add student',
          'No API connection is available for this screen, so the student '
          'cannot be added.');
      return;
    }
    final admission = _admissionCtrl.text.trim();
    final fullName = _nameCtrl.text.trim();
    final dob = _dobCtrl.text.trim();
    if (admission.isEmpty || fullName.isEmpty || dob.isEmpty) {
      setState(() => _error =
          'Admission number, student name and date of birth are all required.');
      return;
    }
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
      _result = null;
    });
    final roll = int.tryParse(_rollCtrl.text.trim());
    final body = <String, dynamic>{
      'admissionNo': admission,
      'fullName': fullName,
      if (roll != null) 'rollNo': roll,
      if (_genderCtrl.text.trim().isNotEmpty)
        'gender': _genderCtrl.text.trim(),
      if (_guardianCtrl.text.trim().isNotEmpty)
        'guardian': _guardianCtrl.text.trim(),
      if (_bloodCtrl.text.trim().isNotEmpty)
        'bloodGroup': _bloodCtrl.text.trim(),
      'dob': dob,
      if (_religionCtrl.text.trim().isNotEmpty)
        'religion': _religionCtrl.text.trim(),
      if (_casteCtrl.text.trim().isNotEmpty)
        'caste': _casteCtrl.text.trim(),
      if (_parentMobileCtrl.text.trim().isNotEmpty)
        'parentMobile': _parentMobileCtrl.text.trim(),
      if (_emailCtrl.text.trim().isNotEmpty)
        'email': _emailCtrl.text.trim(),
      if (_addressCtrl.text.trim().isNotEmpty)
        'address': _addressCtrl.text.trim(),
      if (_classId != null && _classId!.isNotEmpty) 'classId': _classId,
    };
    try {
      final data = await api.createStudent(body);
      if (!mounted) return;
      setState(() {
        final id = data['id'] != null ? '${data['id']}' : null;
        _createdId = id;
        _photoNote = null;
        _result = 'Student added'
            '${id != null ? ' ($id)' : ''}';
        _admissionCtrl.clear();
        _nameCtrl.clear();
        _rollCtrl.clear();
        _genderCtrl.clear();
        _guardianCtrl.clear();
        _bloodCtrl.clear();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = 'Could not add student: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Photo upload is REAL (owner ruling 2026-12-20 + migration
  /// `0078_photo_upload_teacher_staff.sql` granted `student.photo.upload` to
  /// `teacher`; the service keeps the own-assigned-class scope). It attaches to
  /// the record created by `_submit`, so before that it says what is missing
  /// instead of offering a dead button.
  Future<void> _capturePhoto() async {
    final api = widget.api;
    final id = _createdId;
    if (api == null || id == null || id.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'Add the student first — the photo attaches to the new record.')));
      return;
    }
    await pickAndUploadStudentPhoto(context, api, id, onDone: () {
      if (mounted) setState(() => _photoNote = 'Photo uploaded for $id');
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Add Student',
            trailing: StatusChip('Assigned classes', dot: true)),
        Text('Add a student to one of your assigned classes (C24).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            DropdownButtonFormField<String>(
              value: _classId,
              decoration: const InputDecoration(
                labelText: 'Class',
                border: OutlineInputBorder(),
              ),
              items: [
                for (final c in _classes)
                  DropdownMenuItem<String>(
                    value: '${c['id']}',
                    child: Text(
                        '${c['name'] ?? c['classScope'] ?? c['id']}'),
                  ),
              ],
              onChanged: (v) => setState(() => _classId = v),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _admissionCtrl,
              decoration: _dec('Admission number', 'e.g. ADM-007'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _nameCtrl,
              decoration: _dec('Student name', 'Full name'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _rollCtrl,
              keyboardType: TextInputType.number,
              decoration: _dec('Roll number (optional)', 'e.g. 12'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _guardianCtrl,
              decoration: _dec('Guardian (optional)', 'Guardian name'),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _genderCtrl,
                    decoration: _dec('Gender (optional)', 'e.g. Female'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextField(
                    controller: _bloodCtrl,
                    decoration: _dec('Blood group (optional)', 'e.g. O+'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _dobCtrl,
              decoration: _dec('Date of birth (required)', 'e.g. 2010-05-21'),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _religionCtrl,
                    decoration: _dec('Religion (optional)', 'e.g. Hindu'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextField(
                    controller: _casteCtrl,
                    decoration: _dec('Caste (optional)', 'e.g. General'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _parentMobileCtrl,
              keyboardType: TextInputType.phone,
              decoration: _dec('Parent mobile (optional)', 'e.g. 9876543210'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: _dec('Email (optional)', 'e.g. student@email.com'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _addressCtrl,
              decoration: _dec('Address (optional)', 'e.g. 12, Main Road'),
            ),
            const SizedBox(height: 16),
            PrButton(_busy ? 'Adding\u2026' : 'Add student',
                icon: Icons.person_add_alt, onTap: _busy ? null : _submit),
            if (_result != null) ...[
              const SizedBox(height: 12),
              Text(_result!,
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w600,
                      color: cs.primary)),
            ],
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: TextStyle(fontSize: M3Type.small, color: cs.error)),
            ],
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                const IconMotion(
                  kind: IconMotionKind.stamp,
                  child: Icon(Icons.photo_camera_outlined, size: 22),
                ),
                const SizedBox(width: 8),
                Text('Student photo',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ],
            ),
            const SizedBox(height: 6),
            Text(
                _createdId == null
                    ? 'Card stage 3 of 8 · add the student first, then attach '
                        'the photo (POST /school/students/:id/photo).'
                    : 'Card stage 3 of 8 · attach the photo for $_createdId — '
                        'it appears on the ID card straight away (no review gate).',
                style:
                    TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 10),
            PrButton('Capture / attach photo',
                icon: Icons.camera_alt_outlined, outlined: true,
                onTap: _capturePhoto),
            if (_photoNote != null) ...[
              const SizedBox(height: 8),
              Text(_photoNote!,
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w600,
                      color: cs.primary)),
            ],
          ],
        ),
        const SizedBox(height: 12),
        const SizedBox(height: 8),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'The teacher only adds students within their assigned classes '
              '(C24). The guardian completes identity details at verification.'),
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// SMS send
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherSmsSendScreen extends StatelessWidget {
  const TeacherSmsSendScreen({super.key, this.api});
  final Api? api;

  /// HONEST-BLOCK (§13/§19): there is NO SMS endpoint reachable with a teacher
  /// token. The backend's only outbound channel contract is the notifications
  /// module (C55), and it gates `sms` to otp / security_alert / urgent_approval
  /// / delivery_update categories (`SMS_CATEGORIES`) — attendance SMS to
  /// guardians is NOT a permitted category, and no SMS provider is integrated.
  /// So this button says so plainly instead of silently doing nothing (or
  /// faking a send).
  Future<void> _send(BuildContext context) async {
    if (api == null) {
      await showBlockedDialog(context, 'Send SMS',
          'No API connection is available for this screen, so no message can '
          'be sent.');
      return;
    }
    await showBlockedDialog(
        context,
        'Send SMS',
        'No SMS endpoint exists for the teacher scope. The backend '
            '(notifications, C55) allows SMS only for OTP, security-alert, '
            'urgent-approval and delivery-update events — attendance SMS to '
            'guardians is not a permitted category and no SMS provider is '
            'wired. Recipients below are sample data, not a real send.');
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Send SMS',
            trailing: StatusChip('Assigned classes', dot: true)),
        Text('Send an SMS to guardians of students in your assigned classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            TextField(
              maxLines: 4,
              decoration: InputDecoration(
                labelText: 'Message',
                hintText: 'Type the message...',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text('Recipients: guardians of students in your assigned classes',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            PrButton('Send SMS',
                icon: Icons.send_outlined, onTap: () => _send(context)),
          ],
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// QR scan (verify)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherQrScanScreen extends StatefulWidget {
  const TeacherQrScanScreen(
      {super.key, this.api, this.attendance = false, this.embedded = false});
  final Api? api;

  /// Inline inside the attendance screen -> non-scrollable Column root.
  final bool embedded;

  /// When true the QR token is used to MARK ATTENDANCE (POST /attendance/scan
  /// — C16/C34) instead of gate verification. The student is resolved
  /// server-side from the token and their attendance row is upserted.
  final bool attendance;

  @override
  State<TeacherQrScanScreen> createState() => _TeacherQrScanScreenState();
}

class _TeacherQrScanScreenState extends State<TeacherQrScanScreen> {
  MobileScannerController? _cam;
  bool _handled = false;
  String? _lastResult;
  String? _lastError;

  bool get attendance => widget.attendance;
  Api? get api => widget.api;

  @override
  void dispose() {
    _cam?.dispose();
    super.dispose();
  }

  /// REAL server resolve (C24): the ID-card QR carries a signed verification
  /// token minted by /api/student/id-card. In `attendance` mode the token is
  /// passed to POST /attendance/scan (present upsert); otherwise it goes to
  /// POST /staff/gate-scan (verify + audit). A camera scanner (mobile_scanner)
  /// runs on Android AND Flutter web; the token can also be pasted by hand.
  Future<void> _resolve(String token) async {
    final a = api;
    if (a == null) {
      if (mounted) {
        setState(() => _lastError =
            'No API connection — the token cannot be verified server-side.');
      }
      return;
    }
    setState(() {
      _lastResult = null;
      _lastError = null;
    });
    try {
      if (attendance) {
        final r = await a.attendanceScan(token);
        final data = (r['data'] as Map?) ?? const {};
        final st = (data['student'] as Map?) ?? const {};
        if (!mounted) return;
        setState(() {
          _lastResult = 'Present marked: ${st['name'] ?? 'student'}'
              '${st['admission_no'] != null ? ' · ${st['admission_no']}' : ''}'
              ' · ${data['att_date'] ?? ''}';
        });
      } else {
        final r = await a.gateScan({'qr_token': token});
        final data = (r['data'] as Map?) ?? const {};
        if (!mounted) return;
        setState(() {
          _lastResult = 'Verified: ${data['studentName'] ?? data['full_name'] ?? 'student'}'
              '${data['admissionNo'] != null ? ' · ${data['admissionNo']}' : ''}';
        });
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _lastError =
          '${attendance ? 'Could not mark attendance' : 'Could not verify token'}: $e');
    } finally {
      // Allow the next scan after a short settle.
      if (mounted) setState(() => _handled = false);
    }
  }

  Future<void> _onDetect(BarcodeCapture cap) async {
    if (_handled) return;
    final code = cap.barcodes.isEmpty ? null : cap.barcodes.first.rawValue;
    if (code == null || code.isEmpty) return;
    _handled = true;
    await _resolve(code);
  }

  Future<void> _startScan(BuildContext context) async {
    final a = api;
    if (a == null) {
      await showBlockedDialog(context, 'Start scan',
          'No API connection is available for this screen, so the QR token '
          'cannot be verified server-side.');
      return;
    }
    await showDialog<void>(
      context: context,
      builder: (ctx) => _QrResolveDialog(api: a, attendance: attendance),
    );
    if (mounted) setState(() => _handled = false);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final body = <Widget>[
        SectionHead(attendance ? 'Scan QR · Attendance' : 'Scan QR',
            trailing: StatusChip(attendance ? 'Mark present' : 'Verify', dot: true)),
        Text(
            attendance
                ? 'Scan a student\\u2019s ID-card / digital vcard QR to mark '
                    'their attendance for today (POST /attendance/scan).'
                : 'Scan a student\\u2019s ID-card QR to verify it is valid and '
                    'matches the record.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: SizedBox(
                height: 240,
                child: MobileScanner(
                  controller: _cam ??= MobileScannerController(),
                  onDetect: _onDetect,
                  errorBuilder: (context, error, child) => Container(
                    height: 240,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: cs.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.qr_code_scanner, size: 64, color: cs.primary),
                        const SizedBox(height: 8),
                        Text('Camera not available — paste the token below',
                            style: TextStyle(
                                fontSize: M3Type.small,
                                color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            if (_lastResult != null) ...[
              const SizedBox(height: 12),
              Text(_lastResult!,
                  style: TextStyle(
                      color: cs.primary, fontWeight: FontWeight.w600)),
            ],
            if (_lastError != null) ...[
              const SizedBox(height: 12),
              Text(_lastError!,
                  style: TextStyle(color: cs.error, fontSize: M3Type.small)),
            ],
            const SizedBox(height: 12),
            PrButton(attendance ? 'Start attendance scan' : 'Start scan',
                icon: Icons.center_focus_strong,
                onTap: () => _startScan(context)),
          ],
        ),
        const SizedBox(height: 8),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              attendance
                  ? 'Only students in your assigned classes can be marked '
                      '(C16 scope). The scan resolves the record server-side '
                      'and writes the attendance row.'
                  : 'Only students in your assigned classes can be verified '
                      '(C24 scope). The scan resolves the record server-side.'),
        ),
        const SizedBox(height: 8),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Text(
                attendance
                    ? 'No camera? Paste the ID-card QR token to mark '
                        'attendance on the server (POST /attendance/scan).'
                    : 'No camera? Paste the ID-card QR token to resolve it on '
                        'the server (POST /staff/gate-scan).',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 10),
            PrButton(attendance ? 'Enter QR token' : 'Enter QR token',
                icon: Icons.keyboard_alt_outlined,
                outlined: true,
                onTap: () => _startScan(context)),
          ],
        ),
    ];
    return widget.embedded
        ? Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: body)
        : ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
            children: body,
          );
  }
}

/// Face-capture attendance (C16/C34). The teacher picks the class + student
/// from the real roster, captures the student's face with the device camera
/// (image_picker — Android AND Flutter web) and marks attendance present;
/// the backend writes the face photo under `uploads/face/` and upserts the
/// attendance row. The student must be in the caller's assigned classes (C16).
class TeacherFaceAttendanceScreen extends StatefulWidget {
  const TeacherFaceAttendanceScreen({super.key, this.api, this.embedded = false});
  final Api? api;

  /// Inline inside the attendance screen -> non-scrollable Column root.
  final bool embedded;

  @override
  State<TeacherFaceAttendanceScreen> createState() =>
      _TeacherFaceAttendanceScreenState();
}

class _TeacherFaceAttendanceScreenState
    extends State<TeacherFaceAttendanceScreen> {
  List<dynamic> _classes = const [];
  List<dynamic> _students = const [];
  String? _classId;
  String? _studentId;
  String? _photo;
  bool _loading = false;
  bool _busy = false;
  String? _result;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadClasses();
  }

  Future<void> _loadClasses() async {
    final a = widget.api;
    if (a == null) return;
    setState(() => _loading = true);
    try {
      final r = await a.teacherClasses();
      if (!mounted) return;
      setState(() {
        _classes = (r is List) ? r : const [];
        if (_classes.isNotEmpty) {
          final c0 = _classes.first;
          _classId = c0 is Map ? '${c0['id']}' : null;
        }
      });
      if (_classId != null) await _loadStudents();
    } catch (e) {
      if (mounted) setState(() => _error = 'Could not load classes: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadStudents() async {
    final a = widget.api;
    final cid = _classId;
    if (a == null || cid == null || cid.isEmpty) return;
    try {
      final r = await a.teacherStudents();
      if (!mounted) return;
      setState(() {
        // GET /teacher/students returns the whole school roster scoped to the
        // teacher; narrow to the selected class here (no class_id param).
        _students = (r is List)
            ? r.where((s) => s is Map && '${s['classId']}' == cid).toList()
            : const [];
        if (_students.isNotEmpty) {
          final s0 = _students.first;
          _studentId = s0 is Map ? '${s0['id']}' : null;
        }
      });
    } catch (e) {
      if (mounted) setState(() => _error = 'Could not load students: $e');
    }
  }

  Future<void> _capture() async {
    try {
      // Web (HTTPS / localhost): live browser camera via getUserMedia.
      if (kIsWeb && await webCameraAvailable()) {
        final data = await captureWebPhoto(maxWidth: 640, quality: 70);
        if (data == null || !mounted) return;
        setState(() => _photo = data);
        return;
      }
      final img = await ImagePicker()
          .pickImage(source: ImageSource.camera, maxWidth: 640, imageQuality: 70);
      if (img == null || !mounted) return;
      final bytes = await img.readAsBytes();
      if (!mounted) return;
      setState(() => _photo = 'data:image/jpeg;base64,${base64Encode(bytes)}');
    } catch (e) {
      if (mounted) setState(() => _error = 'Could not capture face: $e');
    }
  }

  Future<void> _mark() async {
    final a = widget.api;
    final sid = _studentId;
    final photo = _photo;
    if (a == null || sid == null || photo == null) return;
    setState(() {
      _busy = true;
      _result = null;
      _error = null;
    });
    try {
      final r = await a.attendanceFace(sid, photo);
      final data = (r['data'] as Map?) ?? const {};
      final st = (data['student'] as Map?) ?? const {};
      if (!mounted) return;
      setState(() {
        _result = 'Present marked: ${st['name'] ?? 'student'}'
            '${st['admission_no'] != null ? ' · ${st['admission_no']}' : ''}'
            ' · ${data['att_date'] ?? ''}';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = 'Could not mark attendance: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final body = <Widget>[
        SectionHead('Face Attendance',
            trailing: StatusChip('Mark present', dot: true)),
        Text(
            'Capture the student\\u2019s face to mark attendance for today '
            '(POST /attendance/face). The photo is the proof.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_loading)
          const PrSkeletonList(rows: 3)
        else if (_classes.isEmpty)
          PrEmpty(
            icon: Icons.school_outlined,
            title: 'No class assigned yet',
            sub: 'Face attendance is scoped to your assigned classes (C16). '
                'Ask your Principal to assign one.',
          )
        else ...[
          SizedBox(
            height: 44,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: _classes.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) {
                final c = _classes[i];
                final m = c is Map ? c : const <String, dynamic>{};
                final id = '${m['id']}';
                final label =
                    '${m['name'] ?? m['classScope'] ?? id}'.replaceFirst(
                        RegExp(r'^Class\s+', caseSensitive: false), '');
                return ChoiceChip(
                  label: Text(label),
                  selected: id == _classId,
                  onSelected: (_) {
                    if (id == _classId) return;
                    setState(() {
                      _classId = id;
                      _studentId = null;
                      _photo = null;
                      _result = null;
                      _error = null;
                    });
                    _loadStudents();
                  },
                );
              },
            ),
          ),
          const SizedBox(height: 12),
          if (_students.isEmpty)
            PrEmpty(
              icon: Icons.people_outline,
              title: 'No students in this class',
              sub: 'Add students to this class before marking attendance.',
            )
          else ...[
            DropdownButtonFormField<String>(
              value: _studentId,
              decoration: const InputDecoration(
                labelText: 'Student',
                border: OutlineInputBorder(),
                isDense: true,
              ),
              items: [
                for (final s in _students)
                  DropdownMenuItem(
                    value: s is Map ? '${s['id']}' : null,
                    child: Text(
                        '${s is Map ? s['name'] ?? s['fullName'] ?? s['admission_no'] ?? 'student' : 'student'}'),
                  ),
              ],
              onChanged: (v) => setState(() {
                _studentId = v;
                _photo = null;
                _result = null;
                _error = null;
              }),
            ),
            const SizedBox(height: 12),
            SectionCard(
              flat: false,
              padding: const EdgeInsets.all(16),
              children: [
                Container(
                  height: 200,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(16),
                    image: _photo != null
                        ? DecorationImage(
                            image: MemoryImage(
                                base64Decode(_photo!.split(',').last)),
                            fit: BoxFit.cover,
                          )
                        : null,
                  ),
                  child: _photo == null
                      ? Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.face_retouching_natural,
                                size: 64, color: cs.primary),
                            const SizedBox(height: 8),
                            Text('No face captured yet',
                                style: TextStyle(
                                    fontSize: M3Type.small,
                                    color: cs.onSurfaceVariant)),
                          ],
                        )
                      : null,
                ),
                const SizedBox(height: 12),
                PrButton(_photo == null ? 'Capture face' : 'Recapture face',
                    icon: Icons.photo_camera_outlined,
                    onTap: _capture),
              ],
            ),
            const SizedBox(height: 12),
            if (_result != null) ...[
              Text(_result!,
                  style: TextStyle(
                      color: cs.primary, fontWeight: FontWeight.w600)),
              const SizedBox(height: 8),
            ],
            if (_error != null) ...[
              Text(_error!,
                  style: TextStyle(color: cs.error, fontSize: M3Type.small)),
              const SizedBox(height: 8),
            ],
            PrButton(
              _busy
                  ? 'Marking…'
                  : (_photo == null
                      ? 'Capture face first'
                      : 'Mark present'),
              icon: Icons.check_circle_outline,
              onTap: (_busy || _photo == null) ? null : _mark,
              expanded: false,
            ),
          ],
        ],
    ];
    return widget.embedded
        ? Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: body)
        : ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
            children: body,
          );
  }
}

/// Group-photo attendance (C16/C34) — the teacher captures the WHOLE class in
/// 1-2 photos; the backend detects every face, matches it against the enrolled
/// students' profile photos (128-d embedding, euclidean) and marks each match
/// present. Person 1 vs person 2 (and every student) is differentiated by the
/// face descriptor — no manual student selection needed.
class TeacherFaceGroupScreen extends StatefulWidget {
  const TeacherFaceGroupScreen({super.key, this.api, this.embedded = false});
  final Api? api;

  /// Inline inside the attendance screen -> non-scrollable Column root.
  final bool embedded;

  @override
  State<TeacherFaceGroupScreen> createState() => _TeacherFaceGroupScreenState();
}

class _TeacherFaceGroupScreenState extends State<TeacherFaceGroupScreen> {
  List<dynamic> _classes = const [];
  String? _classId;
  String? _photo;
  bool _loading = false;
  bool _busy = false;
  String? _error;
  List<dynamic> _matched = const [];
  int _totalFaces = 0;
  int _unmatched = 0;

  @override
  void initState() {
    super.initState();
    _loadClasses();
  }

  Future<void> _loadClasses() async {
    final a = widget.api;
    if (a == null) return;
    setState(() => _loading = true);
    try {
      final r = await a.teacherClasses();
      if (!mounted) return;
      setState(() {
        _classes = (r is List) ? r : const [];
        if (_classes.isNotEmpty) {
          final c0 = _classes.first;
          _classId = c0 is Map ? '${c0['id']}' : null;
        }
      });
    } catch (e) {
      if (mounted) setState(() => _error = 'Could not load classes: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _capture() async {
    try {
      // Web (HTTPS / localhost): live browser camera via getUserMedia.
      if (kIsWeb && await webCameraAvailable()) {
        final data = await captureWebPhoto(maxWidth: 1080, quality: 80);
        if (data == null || !mounted) return;
        setState(() {
          _photo = data;
          _matched = const [];
          _error = null;
        });
        return;
      }
      final img = await ImagePicker()
          .pickImage(source: ImageSource.camera, maxWidth: 1080, imageQuality: 80);
      if (img == null || !mounted) return;
      final bytes = await img.readAsBytes();
      if (!mounted) return;
      setState(() {
        _photo = 'data:image/jpeg;base64,${base64Encode(bytes)}';
        _matched = const [];
        _error = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = 'Could not capture photo: $e');
    }
  }

  Future<void> _recognize() async {
    final a = widget.api;
    final photo = _photo;
    if (a == null || photo == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final r = await a.attendanceFaceRecognize(photo);
      final data = (r['data'] as Map?) ?? const {};
      if (!mounted) return;
      setState(() {
        _matched = (data['matched'] is List) ? (data['matched'] as List) : const [];
        _totalFaces = (data['total_faces'] is int) ? data['total_faces'] as int : 0;
        _unmatched = (data['unmatched_faces'] is int) ? data['unmatched_faces'] as int : 0;
        if (_matched.isEmpty) _error = '${data['message'] ?? 'No student matched'}';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = 'Could not recognize: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final body = <Widget>[
        SectionHead('Group Face Attendance',
            trailing: StatusChip('Auto-match', dot: true)),
        Text(
            'Capture the whole class (1-2 photos). Every face is matched '
            'against the enrolled profile photos and marked present.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_loading)
          const PrSkeletonList(rows: 3)
        else if (_classes.isEmpty)
          PrEmpty(
            icon: Icons.school_outlined,
            title: 'No class assigned yet',
            sub: 'Group face attendance is scoped to your assigned classes '
                '(C16). Ask your Principal to assign one.',
          )
        else ...[
          SizedBox(
            height: 44,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: _classes.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) {
                final c = _classes[i];
                final m = c is Map ? c : const <String, dynamic>{};
                final id = '${m['id']}';
                final label =
                    '${m['name'] ?? m['classScope'] ?? id}'.replaceFirst(
                        RegExp(r'^Class\s+', caseSensitive: false), '');
                return ChoiceChip(
                  label: Text(label),
                  selected: id == _classId,
                  onSelected: (_) {
                    if (id == _classId) return;
                    setState(() {
                      _classId = id;
                      _photo = null;
                      _matched = const [];
                      _error = null;
                    });
                  },
                );
              },
            ),
          ),
          const SizedBox(height: 12),
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Container(
                height: 200,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: cs.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(16),
                  image: _photo != null
                      ? DecorationImage(
                          image: MemoryImage(base64Decode(_photo!.split(',').last)),
                          fit: BoxFit.cover,
                        )
                      : null,
                ),
                child: _photo == null
                    ? Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.photo_camera_front_outlined,
                              size: 64, color: cs.primary),
                          const SizedBox(height: 8),
                          Text('Capture the class photo',
                              style: TextStyle(
                                  fontSize: M3Type.small,
                                  color: cs.onSurfaceVariant)),
                        ],
                      )
                    : null,
              ),
              const SizedBox(height: 12),
              PrButton(_photo == null ? 'Capture class photo' : 'Recapture',
                  icon: Icons.photo_camera_outlined, onTap: _capture),
            ],
          ),
          const SizedBox(height: 12),
          if (_matched.isNotEmpty) ...[
            SectionCard(
              padding: const EdgeInsets.all(16),
              children: [
                Text('Marked present (${_matched.length})',
                    style: TextStyle(
                        color: cs.primary, fontWeight: FontWeight.w600)),
                const SizedBox(height: 8),
                for (final m in _matched)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 3),
                    child: Row(
                      children: [
                        const Icon(Icons.check_circle_outline, size: 18),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            '${m is Map ? m['name'] ?? 'student' : 'student'}'
                            '${m is Map && m['admission_no'] != null ? ' · ${m['admission_no']}' : ''}',
                            style: TextStyle(fontSize: M3Type.small),
                          ),
                        ),
                      ],
                    ),
                  ),
                if (_totalFaces > _matched.length) ...[
                  const SizedBox(height: 8),
                  Text(
                      '$_unmatched face(s) not matched (profile photo add karo ya '
                      'clear photo lo)',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ],
            ),
            const SizedBox(height: 12),
          ],
          if (_error != null) ...[
            Text(_error!,
                style: TextStyle(color: cs.error, fontSize: M3Type.small)),
            const SizedBox(height: 8),
          ],
          PrButton(
            _busy
                ? 'Recognizing…'
                : (_photo == null ? 'Capture class photo first' : 'Mark present'),
            icon: Icons.face_retouching_natural,
            onTap: (_busy || _photo == null) ? null : _recognize,
            expanded: false,
          ),
        ],
    ];
    return widget.embedded
        ? Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: body)
        : ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
            children: body,
          );
  }
}

/// Server-side QR resolve dialog: takes the scanned/entered ID-card QR token
/// and calls [Api.gateScan] (POST /staff/gate-scan). The student is resolved
/// from the token's signature + the caller's own school — nothing is faked
/// client-side; the backend's verdict (or its real error) is shown verbatim.
class _QrResolveDialog extends StatefulWidget {
  const _QrResolveDialog({required this.api, this.attendance = false});
  final Api api;
  final bool attendance;

  @override
  State<_QrResolveDialog> createState() => _QrResolveDialogState();
}

class _QrResolveDialogState extends State<_QrResolveDialog> {
  final _tokenCtrl = TextEditingController();
  bool _busy = false;
  String? _result;
  String? _error;

  @override
  void dispose() {
    _tokenCtrl.dispose();
    super.dispose();
  }

  Future<void> _resolve() async {
    final token = _tokenCtrl.text.trim();
    if (token.isEmpty || _busy) return;
    setState(() {
      _busy = true;
      _result = null;
      _error = null;
    });
    try {
      if (widget.attendance) {
        // QR-scan attendance (C16/C34): POST /attendance/scan upserts the
        // student's attendance row (present default). The student is resolved
        // server-side from the VERIFIED token — never a body-supplied id.
        final r = await widget.api.attendanceScan(token);
        final data = (r['data'] as Map?) ?? const {};
        final st = (data['student'] as Map?) ?? const {};
        if (!mounted) return;
        setState(() {
          _result = 'Present marked: ${st['name'] ?? 'student'}'
              '${st['admission_no'] != null ? ' · ${st['admission_no']}' : ''}'
              ' · ${data['att_date'] ?? ''}';
        });
      } else {
        final r = await widget.api.gateScan({'qr_token': token});
        final data = (r['data'] as Map?) ?? const {};
        if (!mounted) return;
        setState(() {
          _result = 'Verified: ${data['studentName'] ?? data['full_name'] ?? 'student'}'
              '${data['admissionNo'] != null ? ' · ${data['admissionNo']}' : ''}';
        });
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _error =
          '${widget.attendance ? 'Could not mark attendance' : 'Could not verify token'}: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: Text(widget.attendance ? 'Mark attendance (QR)' : 'Verify ID-card QR'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _tokenCtrl,
            decoration: InputDecoration(
              labelText: 'QR token',
              hintText: widget.attendance
                  ? 'Paste the token from the student\\u2019s vcard / ID-card QR'
                  : 'Paste the token from the ID-card QR',
              isDense: true,
            ),
          ),
          if (_result != null) ...[
            const SizedBox(height: 10),
            Text(_result!,
                style: TextStyle(
                    color: cs.primary, fontWeight: FontWeight.w600)),
          ],
          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(_error!, style: TextStyle(color: cs.error)),
          ],
        ],
      ),
      actions: [
        TextButton(
            onPressed: _busy ? null : () => Navigator.pop(context),
            child: const Text('Close')),
        FilledButton(
            onPressed: _busy ? null : _resolve,
            child: Text(_busy
                ? (widget.attendance ? 'Marking…' : 'Verifying…')
                : (widget.attendance ? 'Mark present' : 'Verify token'))),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Notice new
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherNoticeNewScreen extends StatefulWidget {
  const TeacherNoticeNewScreen({super.key, this.api});
  final Api? api;

  @override
  State<TeacherNoticeNewScreen> createState() => _TeacherNoticeNewScreenState();
}

class _TeacherNoticeNewScreenState extends State<TeacherNoticeNewScreen> {
  final _titleCtrl = TextEditingController();
  final _bodyCtrl = TextEditingController();
  bool _posting = false;

  /// The caller's assigned classes from GET /teacher/classes — the chips are
  /// informational scope, so no TData sample class is listed.
  List<dynamic> _classes = const [];

  @override
  void initState() {
    super.initState();
    _loadClasses();
  }

  Future<void> _loadClasses() async {
    final api = widget.api;
    if (api == null) return;
    try {
      final list = await api.teacherClasses();
      if (!mounted) return;
      setState(() => _classes = list);
    } catch (_) {
      // best-effort; no chip is shown rather than a sample class
    }
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _bodyCtrl.dispose();
    super.dispose();
  }

  /// REAL publish: POST /school/notices via [Api.createNotice]
  /// (school-data.controller `createNotice`, @RequireScope('client'); the
  /// notice is inserted for the caller's own school, `created_by` = teacher).
  /// Title is required server-side (400 otherwise); success/error are surfaced
  /// honestly — never a fake "posted".
  Future<void> _post() async {
    final api = widget.api;
    final title = _titleCtrl.text.trim();
    if (api == null) {
      await showBlockedDialog(context, 'Post notice',
          'No API connection is available for this screen, so the notice '
          'cannot be published.');
      return;
    }
    if (title.isEmpty || _posting) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Add a title before posting the notice')),
      );
      return;
    }
    setState(() => _posting = true);
    try {
      await api.createNotice({'title': title, 'body': _bodyCtrl.text.trim()});
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Notice posted to your school')),
      );
      _titleCtrl.clear();
      _bodyCtrl.clear();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not post notice: $e')),
      );
    } finally {
      if (mounted) setState(() => _posting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('New Notice',
            trailing: StatusChip('Draft', dot: true)),
        Text('Post a notice to your assigned classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                const IconMotion(
                  kind: IconMotionKind.pulse,
                  child: Icon(Icons.edit_note_outlined, size: 24),
                ),
                const SizedBox(width: 8),
                Text('Notice content',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _titleCtrl,
              decoration: InputDecoration(
                labelText: 'Title',
                hintText: 'Notice title',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _bodyCtrl,
              maxLines: 5,
              decoration: InputDecoration(
                labelText: 'Message',
                hintText: 'Notice body',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              children: [
                for (final c in _classes)
                  if (c is Map)
                    M3Chip(
                        'Class ${'${c['name'] ?? c['classScope'] ?? c['id'] ?? ''}'.replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '')}',
                        selected: true),
              ],
            ),
            const SizedBox(height: 12),
            PrButton('Post notice',
                icon: Icons.send_outlined, onTap: _post),
          ],
        ),
      ],
    );
  }
}
