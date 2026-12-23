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
import 'package:flutter/services.dart';

import '../api.dart';
import '../core/theme/hermes_theme.dart' show HermesExt;
import '../core/widgets/icon_motion.dart';
import '../m3/m3_components.dart';
import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_extras.dart' show pickAndUploadStudentPhoto;
import '../principal/principal_widgets.dart';
import 'teacher_data.dart';

/// Product-gallery card gradient — the Hermes bundle's own accents
/// (`hermes_theme.dart:53`), cycled by card index. The old per-product brand
/// hexes lived in `teacher_data.dart`; a catalogue swatch is not a school
/// colour, so it follows the theme instead of a hard-coded gradient.
LinearGradient _productGradient(int i) {
  const a = [HermesExt.cyan, HermesExt.violet, HermesExt.pink, HermesExt.mint];
  final c = a[i % a.length];
  return LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [c, c.withOpacity(.55)],
  );
}

/// Attendance detail — per-assigned-class summary + the attendance helpers
/// (§23.9 Gap C).
///
/// The class list and roster are REAL (GET /school/classes, GET
/// /attendance/roster/:classId). Each helper maps honestly to its backend
/// contract:
///  • `att-all`        → REAL [Api.bulkAttendance] (POST /attendance/bulk,
///                       @RequireScope('client')) marking every rostered student
///                       `present` for today. Same contract as the attendance
///                       screen's submit; the upsert is idempotent.
///  • `att-draft`      → HONEST-BLOCK: there is no draft/unsubmitted endpoint in
///                       the attendance contract (only POST /attendance/bulk
///                       which persists final marks). Not invented.
///  • `att-reset`      → HONEST-BLOCK: there is no bulk-clear/unmark endpoint;
///                       marks are only ever persisted via /attendance/bulk.
///  • `att-correction` → HONEST-BLOCK: the only correction path is
///                       PATCH /attendance/:id/override, but override authority
///                       is gated server-side by `canOverride` (Principal /
///                       director, or a VP holding `attendance.override` /
///                       delegation) — a teacher role is rejected with 403
///                       OVERRIDE_NOT_PERMITTED (C16). The teacher flags a
///                       correction through the Principal instead.
class TeacherAttDetailScreen extends StatefulWidget {
  const TeacherAttDetailScreen({super.key, this.api});
  final Api? api;

  @override
  State<TeacherAttDetailScreen> createState() => _TeacherAttDetailScreenState();
}

class _TeacherAttDetailScreenState extends State<TeacherAttDetailScreen> {
  List<dynamic> _classes = const [];
  String? _classId;
  List<Map<String, dynamic>> _roster = const [];
  bool _loadingRoster = false;
  bool _busy = false;
  String? _status;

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
      setState(() {
        _classes = list;
        if (_classId == null && list.isNotEmpty) {
          _classId = '${(list.first as Map)['id']}';
        }
      });
      if (_classId != null) _loadRoster();
    } catch (_) {
      // Best-effort; the helper card degrades to its honest-block helpers.
    }
  }

  Future<void> _loadRoster() async {
    final api = widget.api;
    final cid = _classId;
    if (api == null || cid == null || cid.isEmpty) return;
    setState(() => _loadingRoster = true);
    try {
      final list = await api.attendanceRoster(cid);
      if (!mounted) return;
      setState(() {
        _roster = [
          for (final r in list)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _status = 'Could not load roster: $e');
    } finally {
      if (mounted) setState(() => _loadingRoster = false);
    }
  }

  String _studentId(Map<String, dynamic> r) =>
      '${r['id'] ?? r['studentId'] ?? r['student_id'] ?? ''}';

  String _today() {
    final n = DateTime.now();
    final two = (int v) => v.toString().padLeft(2, '0');
    return '${n.year}-${two(n.month)}-${two(n.day)}';
  }

  /// REAL mark-all-present: POST /attendance/bulk with every rostered student
  /// marked `present` for today (daily; period omitted). The roster is the
  /// caller's own assigned class (C16); success/error are surfaced honestly.
  Future<void> _markAllPresent() async {
    final api = widget.api;
    final cid = _classId;
    if (api == null || cid == null || cid.isEmpty) {
      await showBlockedDialog(context, 'Mark all present',
          'No class is selected, so there is no roster to mark.');
      return;
    }
    if (_roster.isEmpty) {
      await showBlockedDialog(context, 'Mark all present',
          'The roster for this class is empty, so there is nothing to mark.');
      return;
    }
    if (_busy) return;
    setState(() {
      _busy = true;
      _status = null;
    });
    try {
      await api.bulkAttendance({
        'class_id': cid,
        'att_date': _today(),
        'marks': [
          for (final r in _roster)
            {'student_id': _studentId(r), 'status': 'present'},
        ],
      });
      if (!mounted) return;
      setState(() {
        _status = 'All ${_roster.length} students marked present';
        _roster = [
          for (final r in _roster) ...[
            r..['status'] = 'present',
          ],
        ];
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _status = 'Could not mark all present: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// HONEST-BLOCK: no draft endpoint exists in the attendance contract.
  Future<void> _saveDraft() => showBlockedDialog(
      context,
      'Save as draft',
      'No attendance draft endpoint exists. The attendance contract only has '
          'POST /attendance/bulk, which persists final marks immediately — '
          'there is no unsubmitted/draft state to save, so it is not invented.');

  /// HONEST-BLOCK: no bulk-clear/unmark endpoint exists.
  Future<void> _resetMarks() => showBlockedDialog(
      context,
      'Reset marks',
      'No attendance reset/unmark endpoint exists. Marks are only ever '
          'persisted via POST /attendance/bulk (an idempotent upsert); there is '
          'no way to bulk-clear them server-side, so the reset is not faked.');

  /// HONEST-BLOCK: override is Principal/delegated-only (403 for a teacher).
  Future<void> _flagCorrection() => showBlockedDialog(
      context,
      'Flag attendance correction',
      'Attendance correction is a Principal audited override '
          '(PATCH /attendance/:id/override). Override authority is gated '
          'server-side (C16): only the Principal / a director, or a '
          'vice_principal holding `attendance.override` or an active '
          'delegation, may override — a teacher is rejected with 403 '
          'OVERRIDE_NOT_PERMITTED. Flag the correction to the Principal '
          'instead; the override is not wired for the teacher scope.');

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final summary = _attSummary();
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Attendance Detail',
            trailing: StatusChip('Today', dot: true)),
        Text('Per-class attendance summary for your assigned classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        for (var i = 0; i < summary.length; i++) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: M3Vibrant.container(cs, i),
                      borderRadius: BorderRadius.circular(13),
                    ),
                    child: Icon(Icons.school_outlined,
                        color: M3Vibrant.onContainer(cs, i)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(summary[i].$1,
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('${summary[i].$3} students',
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  PrPill(summary[i].$2),
                ],
              ),
              const SizedBox(height: 12),
              PrProgress(value: summary[i].$4.toDouble()),
              const SizedBox(height: 8),
              Text('Marked today ${summary[i].$5} of ${summary[i].$3} students',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ],
          ),
          const SizedBox(height: 10),
        ],
        SectionHead('Attendance helpers', marginTop: 16),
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
                    child: Text('${c['name'] ?? c['classScope'] ?? c['id']}'),
                  ),
              ],
              onChanged: (v) {
                setState(() {
                  _classId = v;
                  _roster = const [];
                  _status = null;
                });
                _loadRoster();
              },
            ),
            const SizedBox(height: 8),
            Text(_loadingRoster
                ? 'Loading roster\u2026'
                : '${_roster.length} students in this class',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            PrButton('Mark all present',
                icon: Icons.done_all, onTap: _busy ? null : _markAllPresent),
            const SizedBox(height: 12),
            _helperTile(context, Icons.save_as_outlined, 'Save as draft',
                'No draft endpoint — not invented', _saveDraft),
            _helperTile(context, Icons.restart_alt_outlined, 'Reset marks',
                'No bulk-clear endpoint', _resetMarks),
            _helperTile(context, Icons.flag_outlined, 'Flag correction',
                'Override is Principal-only (403 for teacher)', _flagCorrection),
            if (_status != null) ...[
              const SizedBox(height: 12),
              Text(_status!,
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w600,
                      color: _status!.startsWith('Could not')
                          ? cs.error
                          : cs.primary)),
            ],
          ],
        ),
      ],
    );
  }

  Widget _helperTile(BuildContext context, IconData icon, String title,
      String sub, Future<void> Function() onTap) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 6),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: ListTile(
        contentPadding: EdgeInsets.zero,
        leading: Icon(icon, color: cs.primary),
        title: Text(title,
            style: TextStyle(
                fontSize: M3Type.listSub, fontWeight: FontWeight.w600)),
        subtitle: Text(sub,
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        trailing: const Icon(Icons.chevron_right),
        onTap: _busy ? null : () => onTap(),
      ),
    );
  }

  List<(String, String, int, int, int)> _attSummary() {
    // (class, status, total, pct, markedToday) — LIVE from GET /teacher/classes
    // (name / students / markedToday). Present/absent/late splits are NOT
    // projected by that endpoint, so the row states the marked count instead of
    // inventing an 85/10/5 split from the old TData sample.
    return [
      for (final c in _classes)
        () {
          final total = int.tryParse('${c['students'] ?? 0}') ?? 0;
          final marked = int.tryParse('${c['markedToday'] ?? 0}') ?? 0;
          final done = marked > 0;
          final name = '${c['name'] ?? c['classScope'] ?? c['id'] ?? '\u2014'}'
              .replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
          return (
            'Class $name',
            done ? 'Completed' : 'Pending',
            total,
            done ? 100 : 0,
            marked,
          );
        }(),
    ];
  }
}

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
            trailing: StatusChip('${_items.length} total', dot: true)),
        Text('Class-scoped (PRS §15.2): reprint requests for your classes '
            'only. Final decision is the Principal\u2019s (C25).',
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
    // C28: the reprint-queue row carries no student name — only the id. The
    // absent name renders the honest em-dash, never a sample student.
    final id = '${r['originalStudentId'] ?? r['student_id'] ?? ''}';
    if (id.isNotEmpty && id != 'null') return 'Student #$id';
    return '\u2014';
  }

  Widget _reprintCard(BuildContext context, Map<String, dynamic> r, int i) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, i),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.content_copy_outlined,
                  color: M3Vibrant.onContainer(cs, i)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('${r['id'] ?? r['orderId'] ?? ''}',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(width: 8),
                      PrPill('${r['status'] ?? '\u2014'}'),
                    ],
                  ),
                  Text(_studentLabel(r),
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${r['reason'] ?? '\u2014'} \u00b7 '
                      '${r['quantity'] ?? '\u2014'} copy(s)',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text('Raised ${_fmtDate('${r['createdAt'] ?? ''}')}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          children: [
            PrActionChip('Open',
                icon: Icons.open_in_new,
                onTap: () => widget.onOpenDetail('${r['id'] ?? r['orderId'] ?? ''}')),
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
    final id = '${r['originalStudentId'] ?? r['student_id'] ?? ''}';
    if (id.isNotEmpty && id != 'null') return 'Student #$id';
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
          SectionHead('${widget.requestId}', trailing: PrPill('\u2014')),
          PrError(message: _error!, onRetry: _load),
        ],
      );
    }
    final r = _r;
    if (r == null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('${widget.requestId}', trailing: PrPill('\u2014')),
          PrEmpty(
            icon: Icons.refresh,
            title: 'No reprint request',
            sub: 'Nothing to show.',
          ),
        ],
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('${r['id'] ?? widget.requestId}',
            trailing: PrPill('${r['status'] ?? '\u2014'}')),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _kv(context, 'Student', _studentLabel(r)),
            _kv(context, 'Reason', '${r['reason'] ?? '\u2014'}'),
            _kv(context, 'Copies', '${r['quantity'] ?? '\u2014'}'),
            _kv(context, 'Raised', _fmt('${r['createdAt'] ?? ''}')),
            _kv(context, 'Status', '${r['status'] ?? '\u2014'}'),
          ],
        ),
        SectionHead('Decision', marginTop: 16),
        PrBanner(
          icon: Icons.gavel_outlined,
          child: Text(
              'R-4: reprint approval is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request (no approve/reject authority).'),
        ),
        const SizedBox(height: 12),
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
      ],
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
            trailing: StatusChip('${_items.length} open', dot: true)),
        Text('Data-correction requests raised for your classes. The teacher '
            'endorses; final approval is the Principal\u2019s (C36).',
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
    final status = '${r['status'] ?? '\u2014'}';
    final pending = status == 'pending' || status == 'open';
    final busy = _busyId != null && _busyId == '${r['id']}';
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, i),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.edit_outlined,
                  color: M3Vibrant.onContainer(cs, i)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('${r['id'] ?? ''}',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(width: 8),
                      PrPill(status),
                    ],
                  ),
                  Text('Student \u2014', // C28: name not returned by the queue.
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${r['field'] ?? '\u2014'} \u00b7 '
                      '${_change(r)}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text('Raised ${_fmtDate('${r['createdAt'] ?? ''}')}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (busy)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 8),
            child: Center(
                child: SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(strokeWidth: 2))),
          )
        else
          Wrap(
            spacing: 8,
            children: [
              PrActionChip('Open',
                  icon: Icons.open_in_new,
                  onTap: () => widget.onOpenDetail('${r['id'] ?? ''}')),
              PrButton('Endorse',
                  icon: Icons.check, expanded: false,
                  onTap: pending ? () => _endorse(r) : null),
              PrButton('Reject',
                  icon: Icons.close, outlined: true, expanded: false,
                  onTap: pending ? () => _reject(r) : null),
            ],
          ),
      ],
    );
  }

  /// Honest old→new for the changed field; '—' when neither is returned.
  String _change(Map<String, dynamic> r) {
    final o = r['oldValue'] ?? r['old_value'];
    final n = r['newValue'] ?? r['new_value'];
    if (o == null && n == null) return '\u2014';
    return '${o ?? '\u2014'} \u2192 ${n ?? '\u2014'}';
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
          SectionHead('${widget.requestId}', trailing: PrPill('\u2014')),
          PrError(message: _error!, onRetry: _load),
        ],
      );
    }
    final r = _r;
    if (r == null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('${widget.requestId}', trailing: PrPill('\u2014')),
          PrEmpty(
            icon: Icons.assignment_outlined,
            title: 'No correction',
            sub: 'Nothing to show.',
          ),
        ],
      );
    }
    final status = '${r['status'] ?? '\u2014'}';
    final pending = status == 'pending' || status == 'open';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('${r['id'] ?? widget.requestId}',
            trailing: PrPill(status)),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _kv(context, 'Student', '\u2014'), // C28: name not returned.
            _kv(context, 'Field', '${r['field'] ?? '\u2014'}'),
            _kv(context, 'Change', _change(r)),
            _kv(context, 'Raised', _fmt('${r['createdAt'] ?? ''}')),
            _kv(context, 'Status', status),
          ],
        ),
        SectionHead('Endorsement', marginTop: 16),
        PrBanner(
          icon: Icons.gavel_outlined,
          child: Text(
              'C36: the teacher endorses a correction; the Principal (or a '
              'delegated approver) gives final approval. The correction is '
              'applied and the ID-card record is regenerated.'),
        ),
        const SizedBox(height: 12),
        if (_busy)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 10),
            child: Center(
                child: SizedBox(
                    width: 24,
                    height: 24,
                    child: CircularProgressIndicator(strokeWidth: 2))),
          )
        else
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              PrButton('Endorse',
                  icon: Icons.check, expanded: true,
                  onTap: pending ? _endorse : null),
              PrButton('Reject',
                  icon: Icons.close, outlined: true, expanded: true,
                  onTap: pending ? _reject : null),
            ],
          ),
      ],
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
            trailing: StatusChip('${perClass.length} classes', dot: true)),
        Text('Class-level reports for your assigned classes only.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        SectionCard(
          children: [
            PrButton('Export CSV',
                icon: Icons.download_outlined,
                onTap: _export),
            if (_exportMsg != null) ...[
              const SizedBox(height: 10),
              Text(_exportMsg!,
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.primary)),
            ],
          ],
        ),
        const SizedBox(height: 12),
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

  Future<void> _raiseTicket() async {
    final api = widget.api;
    if (api == null) {
      await showBlockedDialog(context, 'Raise a ticket',
          'No API connection is available for this screen, so a support ticket '
          'cannot be raised.');
      return;
    }
    final created = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (ctx) => _TicketComposerDialog(api: api),
    );
    if (created == null || !mounted) return;
    setState(() => _tickets.insert(0, created));
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Support',
            trailing: StatusChip('Help', dot: true)),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _row(context, Icons.support_agent_outlined, 'Help desk',
                'Mon\u2013Sat, 9am\u20136pm', 'Raise a ticket',
                onTap: _raiseTicket),
            _row(context, Icons.chat_outlined, 'Live chat',
                'Typical reply < 5 min', 'Chat now'),
            _row(context, Icons.call_outlined, 'Call support',
                '+91 80 4712 0000', 'Call'),
            _row(context, Icons.mail_outline, 'Email',
                'support@edumid.app', 'Email'),
          ],
        ),
        SectionHead('My tickets', marginTop: 16),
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
      ],
    );
  }

  Widget _row(BuildContext context, IconData icon, String title, String sub,
      String action,
      {Future<void> Function()? onTap}) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Icon(icon, size: 22, color: cs.primary),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(sub,
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          PrActionChip(action, onTap: onTap),
        ],
      ),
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
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text('${t['id']}',
                        style: TextStyle(
                            fontSize: M3Type.tiny,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurfaceVariant)),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text('${t['topic'] ?? t['subject'] ?? ''}',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                    ),
                  ],
                ),
                Text('${t['body'] ?? t['detail'] ?? ''}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                Text('${t['time'] ?? t['created_at'] ?? ''}',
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

/// Raise-a-ticket composer → [Api.teacherRaiseTicket] (POST /complaints).
/// `subject` is required server-side (400 otherwise); success returns the
/// created complaint which the caller appends to its list. Nothing is faked.
class _TicketComposerDialog extends StatefulWidget {
  const _TicketComposerDialog({required this.api});
  final Api api;

  @override
  State<_TicketComposerDialog> createState() => _TicketComposerDialogState();
}

class _TicketComposerDialogState extends State<_TicketComposerDialog> {
  final _subjectCtrl = TextEditingController();
  final _detailCtrl = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _detailCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final subject = _subjectCtrl.text.trim();
    if (subject.isEmpty || _busy) {
      setState(() => _error =
          subject.isEmpty ? 'Add a subject for the ticket' : null);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final data = await widget.api.teacherRaiseTicket({
        'subject': subject,
        'detail': _detailCtrl.text.trim(),
      });
      if (!mounted) return;
      Navigator.pop(context, data);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = 'Could not raise ticket: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: const Text('New support ticket'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _subjectCtrl,
            maxLength: 200,
            decoration: const InputDecoration(
              labelText: 'Subject',
              hintText: 'What do you need help with?',
              isDense: true,
            ),
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _detailCtrl,
            maxLines: 4,
            decoration: const InputDecoration(
              labelText: 'Details',
              hintText: 'Describe the issue...',
              isDense: true,
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(_error!, style: TextStyle(color: cs.error)),
          ],
        ],
      ),
      actions: [
        TextButton(
            onPressed: _busy ? null : () => Navigator.pop(context),
            child: const Text('Cancel')),
        FilledButton(
            onPressed: _busy ? null : _submit,
            child: Text(_busy ? 'Raising\u2026' : 'Raise ticket')),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Products (gallery · order enquiry)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherProductsScreen extends StatelessWidget {
  const TeacherProductsScreen({super.key, required this.onOpenProduct});
  final void Function(int id) onOpenProduct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Product Gallery',
            trailing: StatusChip('0 SKUs', dot: true)),
        Text('Browse EdumID products for your students and raise an order '
            'enquiry.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.storefront_outlined,
          child: Text(
              'No product catalogue endpoint exists yet for the teacher scope '
              '(backend ask: GET /products). Nothing is listed, so no sample '
              'product can be mistaken for a real one.'),
        ),
      ],
    );
  }

  Widget _productCard(BuildContext context, Map<String, dynamic> p, int i) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: EdgeInsets.zero,
      children: [
        Container(
          height: 96,
          decoration: BoxDecoration(
            gradient: _productGradient(i),
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Stack(
            children: [
              Center(
                child: Text('${p['emoji']}', style: const TextStyle(fontSize: 44)),
              ),
              if (p['isNew'] == true)
                Positioned(
                  top: 12,
                  right: 12,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: cs.error,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text('NEW',
                        style: TextStyle(
                            fontSize: M3Type.tiny,
                            fontWeight: FontWeight.w800,
                            color: cs.onError)),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('${p['name']}',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ),
                  PrPill('${p['price']}'),
                ],
              ),
              const SizedBox(height: 6),
              Text('${p['desc']}',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                children: [
                  for (final f in (p['features'] as List))
                    M3Chip('$f', selected: false),
                ],
              ),
              const SizedBox(height: 12),
              PrButton('Order enquiry',
                  icon: Icons.storefront_outlined,
                  onTap: () => onOpenProduct((p['id'] as num).toInt()),
                  expanded: false),
            ],
          ),
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Product detail
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherProductScreen extends StatelessWidget {
  const TeacherProductScreen({super.key, required this.productId});
  final int productId;

  /// No product catalogue endpoint exists (backend ask: GET /products), so an
  /// unknown id resolves to null and the screen says so — the old code silently
  /// fell back to the first SAMPLE product.
  Map<String, dynamic>? get _p {
    for (final p in TData.products) {
      if (p['id'] == productId) return p;
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final p = _p;
    if (p == null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
        children: [
          PrEmpty(
            icon: Icons.storefront_outlined,
            title: 'Product not available',
            sub: 'No product catalogue endpoint exists yet (backend ask: '
                'GET /products), so this product cannot be loaded.',
          ),
        ],
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: EdgeInsets.zero,
          children: [
            Container(
              height: 140,
              decoration: BoxDecoration(
                gradient: _productGradient(productId - 1),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
              ),
              child: Center(
                child:
                    Text('${p['emoji']}', style: const TextStyle(fontSize: 60)),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text('${p['name']}',
                            style: TextStyle(
                                fontSize: M3Type.heroName,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                      ),
                      PrPill('${p['price']}'),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text('${p['desc']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          color: cs.onSurfaceVariant)),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 6,
                    children: [
                      for (final f in (p['features'] as List))
                        M3Chip('$f', selected: true),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
        SectionHead('Raise an enquiry', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Text('Enquiry for your assigned classes (no count is projected by '
                'the teacher contract).',
                style: TextStyle(
                    fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            TextField(
              decoration: InputDecoration(
                labelText: 'Quantity',
                hintText: 'e.g. 12',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 12),
            PrButton('Send enquiry', icon: Icons.send_outlined,
                onTap: () => showBlockedDialog(context, 'Send enquiry',
                    'No product-enquiry endpoint exists; product enquiries are a vendor/Sales flow (sample-data screen) — not a teacher action.')),
          ],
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
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            PrButton('Generate link',
                icon: Icons.link, expanded: true,
                onTap: () => showBlockedDialog(context, 'Generate link',
                    'No enrollment-invite link endpoint exists; the guardian enrollment link is generated by the admissions/enrollment flow, not the teacher app (no backend contract).')),
            PrButton('Send SMS',
                icon: Icons.sms_outlined, outlined: true, expanded: true,
                onTap: () => showBlockedDialog(context, 'Send SMS',
                    'SMS sending is vendor-scoped (clients/:clientId/...); no teacher SMS endpoint exists.')),
          ],
        ),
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
class TeacherQrScanScreen extends StatelessWidget {
  const TeacherQrScanScreen({super.key, this.api});
  final Api? api;

  /// REAL server resolve (C24): the ID-card QR carries a signed verification
  /// token minted by /api/student/id-card. POST /staff/gate-scan
  /// (@RequireScope('client'), staff.service `gateScan`) verifies that token
  /// server-side, resolves the student in the caller's OWN school and audits
  /// the scan (C16) — exactly the "resolves the record server-side" contract
  /// this screen advertises. A camera scanner is a later batch; until then the
  /// token is entered/pasted by hand and the resolve is fully real.
  Future<void> _startScan(BuildContext context) async {
    final api = this.api;
    if (api == null) {
      await showBlockedDialog(context, 'Start scan',
          'No API connection is available for this screen, so the QR token '
          'cannot be verified server-side.');
      return;
    }
    await showDialog<void>(
      context: context,
      builder: (ctx) => _QrResolveDialog(api: api),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Scan QR',
            trailing: StatusChip('Verify', dot: true)),
        Text('Scan a student\u2019s ID-card QR to verify it is valid and '
            'matches the record.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Container(
              height: 220,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Icon(Icons.qr_code_scanner, size: 72, color: cs.primary),
            ),
            const SizedBox(height: 12),
            PrButton('Start scan',
                icon: Icons.center_focus_strong,
                onTap: () => _startScan(context)),
          ],
        ),
        const SizedBox(height: 8),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Only students in your assigned classes can be verified '
              '(C24 scope). The scan resolves the record server-side.'),
        ),
        const SizedBox(height: 8),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Text('No camera? Paste the ID-card QR token to resolve it on the '
                'server (POST /staff/gate-scan).',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 10),
            PrButton('Enter QR token',
                icon: Icons.keyboard_alt_outlined,
                outlined: true,
                onTap: () => _startScan(context)),
          ],
        ),
      ],
    );
  }
}

/// Server-side QR resolve dialog: takes the scanned/entered ID-card QR token
/// and calls [Api.gateScan] (POST /staff/gate-scan). The student is resolved
/// from the token's signature + the caller's own school — nothing is faked
/// client-side; the backend's verdict (or its real error) is shown verbatim.
class _QrResolveDialog extends StatefulWidget {
  const _QrResolveDialog({required this.api});
  final Api api;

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
      final r = await widget.api.gateScan({'qr_token': token});
      final data = (r['data'] as Map?) ?? const {};
      if (!mounted) return;
      setState(() {
        _result = 'Verified: ${data['studentName'] ?? data['full_name'] ?? 'student'}'
            '${data['admissionNo'] != null ? ' · ${data['admissionNo']}' : ''}';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = 'Could not verify token: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: const Text('Verify ID-card QR'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _tokenCtrl,
            decoration: const InputDecoration(
              labelText: 'QR token',
              hintText: 'Paste the token from the ID-card QR',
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
            child: Text(_busy ? 'Verifying…' : 'Verify token')),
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
