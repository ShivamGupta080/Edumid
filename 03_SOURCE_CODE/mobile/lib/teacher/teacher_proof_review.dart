/// Teacher Phase-1 PROOF REVIEW (ID-card / printing) — a faithful port of
/// `teacher_app_prototype.html` §H (`data-screen="proof"`, functions 22–27 + 48
/// of the Teacher 74): assigned-class proof list, ID-card proof preview, the
/// per-student data/photo check, "flag issue", "submit correction", the proof
/// review status, and the home "Correction requests" tile count.
///
/// Every read/write is the REAL teacher contract (no sample data, no fake
/// success):
///   • list    → GET  /teacher/proof-queue   (in-flight proofs, school-wide)
///   • detail  → GET  /teacher/proofs/:id    (own assigned class only, 404
///                                            PROOF_NOT_FOUND otherwise)
///   • flag    → POST /teacher/proofs/:id/flag
///   • correct → POST /teacher/proofs/:id/correction
///
/// Authority (C36): a teacher flags/requests corrections; final proof approval
/// stays with the Principal (`POST /school/proofs/:id/sign-off`), so the
/// prototype's "Approve" button renders as an honest C36 block instead of a
/// button that silently does nothing.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';

/// Backend proof status → the prototype's pill label.
String _statusLabel(String s) => switch (s) {
      'draft' => 'Draft',
      'sent' => 'Pending',
      'changes_requested' => 'Changes requested',
      'approved' => 'Approved',
      _ => s.isEmpty ? '\u2014' : s,
    };

String _fmtDate(String iso) {
  if (iso.isEmpty || iso == 'null') return '\u2014';
  final d = DateTime.tryParse(iso);
  if (d == null) return '\u2014';
  final l = d.toLocal();
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return '${l.day} ${m[l.month - 1]} \u00b7 '
      '${l.hour.toString().padLeft(2, '0')}:${l.minute.toString().padLeft(2, '0')}';
}

String _v(Map<String, dynamic> m, String k) {
  final x = m[k];
  if (x == null) return '\u2014';
  final s = '$x'.trim();
  return s.isEmpty ? '\u2014' : s;
}

/// A small honest value row (label + value, `—` when the school never
/// recorded the field — never a sample).
Widget _kv(BuildContext context, String label, String value, {String? keyId}) {
  final cs = Theme.of(context).colorScheme;
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 3),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 108,
          child: Text(label,
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ),
        Expanded(
          child: Text(
            value,
            key: keyId == null ? null : ValueKey(keyId),
            style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w600,
                color: cs.onSurface),
          ),
        ),
      ],
    ),
  );
}

/// The prototype's CR80 front preview, driven by the REAL student row
/// (navy header, photo/initials, name, admission no, class, DOB, blood group).
class ProofIdCardPreview extends StatelessWidget {
  const ProofIdCardPreview({
    super.key,
    required this.student,
    required this.schoolName,
    required this.className,
  });

  final Map<String, dynamic> student;
  final String schoolName;
  final String className;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final photo = student['photo'] is Map
        ? Map<String, dynamic>.from(student['photo'] as Map)
        : <String, dynamic>{};
    final url = '${photo['url'] ?? ''}';
    final name = _v(student, 'fullName');
    return Center(
      child: Container(
        width: 240,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: cs.surfaceContainerLow,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Column(
          children: [
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 10),
              decoration: BoxDecoration(
                color: const Color(0xFF1B2A5E),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  const Icon(Icons.badge_outlined, size: 16, color: Colors.white),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(schoolName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: Colors.white)),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _PhotoBox(url: url, initials: _initials(name)),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                      Text('Adm ${_v(student, 'admissionNo')} \u00b7 $className',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      Text('DOB ${_v(student, 'dob')}',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      Text('Blood ${_v(student, 'bloodGroup')}',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      Text('Guardian ${_v(student, 'guardianName')}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                // The proof detail endpoint returns no QR payload — labelled
                // honestly instead of drawing a fake code.
                Container(
                  width: 34,
                  height: 34,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHigh,
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: cs.outlineVariant),
                  ),
                  child: Text('QR\n\u2014',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                          fontSize: 8, height: 1.0, color: cs.onSurfaceVariant)),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  static String _initials(String name) {
    final parts = name.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return (parts.first.substring(0, 1) + parts.last.substring(0, 1)).toUpperCase();
  }
}

class _PhotoBox extends StatelessWidget {
  const _PhotoBox({required this.url, required this.initials});
  final String url;
  final String initials;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final child = url.isEmpty || url == 'null'
        ? Center(
            child: Text('No\nphoto',
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: 9, height: 1.1, color: cs.onSurfaceVariant)),
          )
        : Image.network(
            url,
            fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => Center(
              child: Text(initials,
                  style: TextStyle(
                      fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurfaceVariant)),
            ),
          );
    return Container(
      width: 52,
      height: 64,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: child,
    );
  }
}

/// The prototype's Photo / QR code / Data check row — each value is the REAL
/// state of the proof (photo present or not, QR not returned by the contract,
/// how many of the five ID-card fields the school has recorded).
class ProofCheckRow extends StatelessWidget {
  const ProofCheckRow({super.key, required this.students});
  final List<Map<String, dynamic>> students;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    var photos = 0;
    var complete = 0;
    for (final s in students) {
      final photo = s['photo'] is Map ? Map<String, dynamic>.from(s['photo'] as Map) : const <String, dynamic>{};
      if ('${photo['url'] ?? ''}'.isNotEmpty && '${photo['url']}' != 'null') photos++;
      final filled = ['admissionNo', 'fullName', 'dob', 'bloodGroup', 'guardianName']
          .where((k) => _v(s, k) != '\u2014')
          .length;
      if (filled == 5) complete++;
    }
    Widget cell(String label, String value) => Expanded(
          child: Column(
            children: [
              Text(label,
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              Text(value,
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
            ],
          ),
        );
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceAround,
      children: [
        cell('Photo', '$photos/${students.length}'),
        cell('QR code', '\u2014'),
        cell('Data', '$complete/${students.length}'),
      ],
    );
  }
}

// ───────────────────────────── 1. proof list ─────────────────────────────

/// §H proof list — `GET /teacher/proof-queue`, each row resolved through
/// `GET /teacher/proofs/:id` so the card renders the proof's REAL class,
/// student and ID-card fields (never the prototype's sample students).
class TeacherProofListScreen extends StatefulWidget {
  const TeacherProofListScreen({
    super.key,
    required this.api,
    required this.onOpenDetail,
    this.onOpenVerify,
  });

  final Api api;
  final void Function(String proofId) onOpenDetail;
  final VoidCallback? onOpenVerify;

  @override
  State<TeacherProofListScreen> createState() => _TeacherProofListScreenState();
}

class _TeacherProofListScreenState extends State<TeacherProofListScreen> {
  List<Map<String, dynamic>> _rows = const [];
  bool _loading = true;
  String? _error;
  String? _busyId;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// Queue first, then one detail per proof (parallel). A proof whose detail
  /// answers 404 PROOF_NOT_FOUND is outside the teacher's assigned classes —
  /// shown with an honest note and no actions, never silently dropped.
  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final queue = await widget.api.teacherProofQueue();
      final details = await Future.wait(queue.map((q) async {
        final id = q is Map ? '${q['id'] ?? ''}' : '';
        if (id.isEmpty) return <String, dynamic>{'scope': 'error'};
        try {
          final d = await widget.api.teacherProof(id);
          return <String, dynamic>{'scope': 'in', 'detail': d};
        } catch (e) {
          return <String, dynamic>{
            'scope': '$e'.contains('404') ? 'outside' : 'error',
          };
        }
      }));
      final loaded = <Map<String, dynamic>>[];
      for (var i = 0; i < queue.length; i++) {
        final q = queue[i];
        if (q is! Map) continue;
        final row = Map<String, dynamic>.from(q);
        row['scope'] = details[i]['scope'] ?? 'error';
        row['detail'] = details[i]['detail'];
        loaded.add(row);
      }
      if (!mounted) return;
      setState(() {
        _rows = loaded;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the proof queue: $e';
      });
    }
  }

  Future<void> _flag(Map<String, dynamic> row) async {
    final id = '${row['id'] ?? ''}';
    if (id.isEmpty || _busyId != null) return;
    final res = await showDialog<_FlagResult>(
        context: context, builder: (_) => const FlagProofDialog());
    if (res == null || !mounted) return;
    setState(() => _busyId = id);
    try {
      final out = await widget.api
          .flagTeacherProof(id, reason: res.reason, note: res.note);
      if (!mounted) return;
      setState(() {
        _busyId = null;
        _rows = [
          for (final r in _rows)
            if ('${r['id']}' == id)
              {...r, 'status': '${out['status'] ?? 'changes_requested'}'}
            else
              r,
        ];
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(
              'Proof flagged: ${res.reason}. Status is now Changes requested.')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busyId = null);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not flag the proof: $e')));
    }
  }

  Future<void> _correct(Map<String, dynamic> row) async {
    final id = '${row['id'] ?? ''}';
    if (id.isEmpty || _busyId != null) return;
    Map<String, dynamic> detail;
    try {
      detail = await widget.api.teacherProof(id);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not load the proof students: $e')));
      return;
    }
    if (!mounted) return;
    final students = _studentsOf(detail);
    if (students.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'No student in this proof\u2019s class yet \u2014 nothing to correct.')));
      return;
    }
    final res = await showDialog<_CorrectionResult>(
      context: context,
      builder: (_) => CorrectionDialog(students: students),
    );
    if (res == null || !mounted) return;
    setState(() => _busyId = id);
    try {
      await widget.api.submitTeacherCorrection(
        id,
        field: res.field,
        oldValue: res.oldValue,
        newValue: res.newValue,
        evidenceRef: res.evidenceRef,
        studentId: res.studentId,
      );
      if (!mounted) return;
      setState(() => _busyId = null);
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'Correction raised \u2014 pending Principal sign-off (C36).')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busyId = null);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not raise the correction: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final outside = _rows.where((r) => r['scope'] == 'outside').length;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Proof Review',
            trailing: StatusChip('${_rows.length} pending', dot: true)),
        Text('Limited to assigned classes. Final approval remains with the '
            'Principal or a delegated approver (C36).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _load),
          const SizedBox(height: 12),
        ],
        if (outside > 0) ...[
          _note(
              context,
              Icons.lock_outline,
              '$outside school proof${outside == 1 ? '' : 's'} sit in classes '
                  'that are not assigned to you \u2014 the Principal reviews those.'),
          const SizedBox(height: 12),
        ],
        if (_rows.isEmpty && _error == null)
          PrEmpty(
            icon: Icons.check_circle_outline,
            title: 'No proofs pending',
            sub: 'No in-flight proofs (draft, sent or changes requested) for '
                'your school right now.',
            action: widget.onOpenVerify == null
                ? null
                : PrButton('Go to data verification',
                    icon: Icons.fact_check_outlined,
                    outlined: true,
                    small: true,
                    onTap: widget.onOpenVerify),
          ),
        for (final r in _rows) ...[
          _proofCard(context, r),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  Widget _note(BuildContext context, IconData icon, String text) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(icon, size: 18, color: cs.onSurfaceVariant),
          const SizedBox(width: 8),
          Expanded(
            child: Text(text,
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
        ],
      ),
    );
  }

  Widget _proofCard(BuildContext context, Map<String, dynamic> r) {
    final cs = Theme.of(context).colorScheme;
    final id = '${r['id'] ?? ''}';
    final inScope = r['scope'] == 'in';
    final status = _statusLabel('${r['status'] ?? ''}');
    final busy = _busyId != null && _busyId == id;
    final detail = r['detail'] is Map
        ? Map<String, dynamic>.from(r['detail'] as Map)
        : <String, dynamic>{};
    final students = _studentsOf(detail);
    final cls = detail['class'] is Map
        ? Map<String, dynamic>.from(detail['class'] as Map)
        : <String, dynamic>{};
    final project = detail['project'] is Map
        ? Map<String, dynamic>.from(detail['project'] as Map)
        : <String, dynamic>{};
    final className = inScope ? _v(cls, 'name') : '\u2014';
    final first = students.isEmpty ? <String, dynamic>{} : students.first;
    return SectionCard(
      key: ValueKey('proof-card-$id'),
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
                color: cs.errorContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.badge_outlined, color: cs.onErrorContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          'v${r['version'] ?? '\u2014'} \u00b7 $className',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurfaceVariant),
                        ),
                      ),
                      const SizedBox(width: 8),
                      PrPill(status),
                    ],
                  ),
                  Text(
                    inScope
                        ? (students.isEmpty
                            ? 'No student in this class yet'
                            : '${_v(first, 'fullName')} \u00b7 '
                                'Adm ${_v(first, 'admissionNo')}')
                        : 'Outside your assigned classes',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface),
                  ),
                  Text(
                    'CR80 front+back \u00b7 created '
                    '${_fmtDate('${r['createdAt'] ?? ''}')}',
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ],
        ),
        if (inScope && students.isNotEmpty) ...[
          const SizedBox(height: 12),
          ProofIdCardPreview(
            student: first,
            schoolName: _v(project, 'name'),
            className: className,
          ),
          const SizedBox(height: 12),
          ProofCheckRow(students: students),
        ],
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
            runSpacing: 8,
            children: [
              PrActionChip('Open',
                  icon: Icons.open_in_new,
                  onTap: inScope ? () => widget.onOpenDetail(id) : null),
              if (inScope) ...[
                PrButton('Flag issue',
                    icon: Icons.flag_outlined,
                    small: true,
                    block: false,
                    onTap: () => _flag(r)),
                PrActionChip('Request Correction',
                    icon: Icons.priority_high_outlined,
                    onTap: () => _correct(r)),
                PrButton('Approve',
                    icon: Icons.check,
                    small: true,
                    outlined: true,
                    block: false,
                    onTap: () => showBlockedDialog(
                        context,
                        'Approve proof',
                        'Final proof approval is the Principal\u2019s '
                            '(C36, POST /school/proofs/:id/sign-off). The '
                            'teacher flags issues or raises corrections; the '
                            'backend rejects a teacher approve with 403.')),
              ],
            ],
          ),
      ],
    );
  }
}

List<Map<String, dynamic>> _studentsOf(Map<String, dynamic> detail) {
  final list = detail['students'];
  if (list is! List) return const [];
  return [
    for (final s in list)
      if (s is Map) Map<String, dynamic>.from(s),
  ];
}

// ─────────────────────────── 2. proof detail ───────────────────────────

/// Proof detail / preview — `GET /teacher/proofs/:id`: the project + class, the
/// CR80 front preview of every student in the caller's class with the ID-card
/// fields the proof verifies (admission no, name, DOB, blood group, guardian),
/// the photo ref, the flag history and the correction requests.
class TeacherProofDetailScreen extends StatefulWidget {
  const TeacherProofDetailScreen({
    super.key,
    required this.api,
    required this.proofId,
  });

  final Api api;
  final String proofId;

  @override
  State<TeacherProofDetailScreen> createState() =>
      _TeacherProofDetailScreenState();
}

class _TeacherProofDetailScreenState extends State<TeacherProofDetailScreen> {
  Map<String, dynamic>? _d;
  bool _loading = true;
  String? _error;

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
      final d = await widget.api.teacherProof(widget.proofId);
      if (!mounted) return;
      setState(() {
        _d = d;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = '$e';
      });
    }
  }

  Future<void> _flag() async {
    final res = await showDialog<_FlagResult>(
        context: context, builder: (_) => const FlagProofDialog());
    if (res == null || !mounted) return;
    try {
      await widget.api.flagTeacherProof(widget.proofId,
          reason: res.reason, note: res.note);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Proof flagged \u2014 changes requested.')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not flag the proof: $e')));
    }
  }

  Future<void> _correct(List<Map<String, dynamic>> students) async {
    if (students.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content:
              Text('No student in this proof\u2019s class yet \u2014 nothing to correct.')));
      return;
    }
    final res = await showDialog<_CorrectionResult>(
      context: context,
      builder: (_) => CorrectionDialog(students: students),
    );
    if (res == null || !mounted) return;
    try {
      await widget.api.submitTeacherCorrection(
        widget.proofId,
        field: res.field,
        oldValue: res.oldValue,
        newValue: res.newValue,
        evidenceRef: res.evidenceRef,
        studentId: res.studentId,
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(
              'Correction raised \u2014 pending Principal sign-off (C36).')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not raise the correction: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    final d = _d;
    if (_error != null || d == null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          const SectionHead('Proof Review'),
          Text(
            'Only a proof of one of your assigned classes can be reviewed '
            '(404 PROOF_NOT_FOUND otherwise).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 12),
          PrError(
            message: 'Could not load this proof: ${_error ?? 'unknown'}',
            onRetry: _load,
          ),
        ],
      );
    }

    final project = d['project'] is Map
        ? Map<String, dynamic>.from(d['project'] as Map)
        : <String, dynamic>{};
    final cls = d['class'] is Map
        ? Map<String, dynamic>.from(d['class'] as Map)
        : <String, dynamic>{};
    final students = _studentsOf(d);
    final flags = d['flags'] is List
        ? [for (final f in d['flags'] as List) if (f is Map) Map<String, dynamic>.from(f)]
        : <Map<String, dynamic>>[];
    final corrections = d['corrections'] is List
        ? [
            for (final c in d['corrections'] as List)
              if (c is Map) Map<String, dynamic>.from(c)
          ]
        : <Map<String, dynamic>>[];
    final className = _v(cls, 'name');
    final pdf = '${d['watermarkedPdfUrl'] ?? ''}';

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Proof Review',
            trailing: PrPill(_statusLabel('${d['status'] ?? ''}'))),
        Text('Limited to assigned classes. Final approval remains with the '
            'Principal or a delegated approver (C36).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Text(_v(project, 'name'),
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
            const SizedBox(height: 4),
            _kv(context, 'Proof version', 'v${d['version'] ?? '\u2014'}'),
            _kv(context, 'Class', className),
            _kv(context, 'Product', _v(project, 'productKind')),
            _kv(context, 'Project status', _v(project, 'status')),
            _kv(context, 'Proof status', _statusLabel('${d['status'] ?? ''}')),
            _kv(context, 'Watermarked PDF',
                pdf.isEmpty || pdf == 'null' ? '\u2014' : pdf),
            _kv(context, 'Updated', _fmtDate('${d['updatedAt'] ?? ''}')),
          ],
        ),
        const SizedBox(height: 10),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Text('Proof check',
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
            const SizedBox(height: 8),
            ProofCheckRow(students: students),
            const SizedBox(height: 6),
            Text(
              'QR code is not returned by the proof endpoint (the signed QR is '
              'generated at print), so it renders \u2014.',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (students.isEmpty)
          const PrEmpty(
            icon: Icons.person_off_outlined,
            title: 'No students in this class',
            sub: 'The proof\u2019s class holds no active student record yet.',
          )
        else
          for (final s in students) ...[
            _studentCard(context, s, className, _v(project, 'name')),
            const SizedBox(height: 10),
          ],
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Text('Flag history',
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
            const SizedBox(height: 6),
            if (flags.isEmpty)
              Text('No flags raised on this proof yet.',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              for (final f in flags)
                _kv(context, _v(f, 'reason'),
                    '${_v(f, 'decision')} \u00b7 ${_fmtDate('${f['createdAt'] ?? ''}')}'),
          ],
        ),
        const SizedBox(height: 10),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Text('Corrections raised',
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
            const SizedBox(height: 6),
            if (corrections.isEmpty)
              Text('No correction request on this proof\u2019s classes yet.',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              for (final c in corrections)
                _kv(
                    context,
                    _v(c, 'field'),
                    '${_v(c, 'oldValue')} \u2192 ${_v(c, 'newValue')} '
                        '\u00b7 ${_v(c, 'status')}'),
          ],
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            PrButton('Flag issue',
                icon: Icons.flag_outlined,
                small: true,
                block: false,
                onTap: _flag),
            PrButton('Submit correction',
                icon: Icons.edit_outlined,
                small: true,
                outlined: true,
                block: false,
                onTap: () => _correct(students)),
            PrActionChip('Approve (Principal)',
                icon: Icons.gavel_outlined,
                onTap: () => showBlockedDialog(
                    context,
                    'Approve proof',
                    'Final proof approval is the Principal\u2019s (C36, '
                        'POST /school/proofs/:id/sign-off). The backend refuses '
                        'a teacher approve with 403 NOT_AUTHORISED.')),
          ],
        ),
      ],
    );
  }

  Widget _studentCard(BuildContext context, Map<String, dynamic> s,
      String className, String projectName) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      key: ValueKey('proof-student-${s['id']}'),
      padding: const EdgeInsets.all(16),
      children: [
        ProofIdCardPreview(
          student: s,
          schoolName: projectName,
          className: className,
        ),
        const SizedBox(height: 10),
        _kv(context, 'Admission no', _v(s, 'admissionNo')),
        _kv(context, 'Full name', _v(s, 'fullName')),
        _kv(context, 'Roll no', _v(s, 'rollNo')),
        _kv(context, 'Date of birth', _v(s, 'dob')),
        _kv(context, 'Blood group', _v(s, 'bloodGroup')),
        _kv(context, 'Guardian', _v(s, 'guardianName')),
        _kv(
            context,
            'Photo',
            s['photo'] is Map && '${(s['photo'] as Map)['url'] ?? ''}'.isNotEmpty &&
                    '${(s['photo'] as Map)['url']}' != 'null'
                ? 'Present${'${(s['photo'] as Map)['approved']}' == 'true' ? ' \u00b7 approved' : ''}'
                : 'Missing'),
        Text('Class \u00b7 $className',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }
}

// ───────────────────────────── dialogs ─────────────────────────────

class _FlagResult {
  const _FlagResult(this.reason, this.note);
  final String reason;
  final String? note;
}

class _CorrectionResult {
  const _CorrectionResult({
    required this.studentId,
    required this.field,
    required this.oldValue,
    required this.newValue,
    required this.evidenceRef,
  });
  final String studentId;
  final String field;
  final String? oldValue;
  final String newValue;
  final String? evidenceRef;
}

/// The prototype's "Reject" action as the real teacher contract allows:
/// `POST /teacher/proofs/:id/flag` with a short machine reason (+ optional
/// note). The reason codes are the backend's documented ones.
class FlagProofDialog extends StatefulWidget {
  const FlagProofDialog({super.key});
  @override
  State<FlagProofDialog> createState() => _FlagProofDialogState();
}

class _FlagProofDialogState extends State<FlagProofDialog> {
  static const _reasons = <String, String>{
    'wrong-photo': 'Photo is wrong',
    'name-mismatch': 'Name mismatch',
    'data-mismatch': 'Data mismatch',
    'qr-unreadable': 'QR unreadable',
    'layout': 'Layout / print defect',
    'other': 'Other',
  };

  String? _code;
  final _otherCtrl = TextEditingController();
  final _noteCtrl = TextEditingController();

  @override
  void dispose() {
    _otherCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  String? get _reason {
    if (_code == null) return null;
    if (_code == 'other') {
      final t = _otherCtrl.text.trim();
      return t.isEmpty ? null : t;
    }
    return _code;
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      key: const ValueKey('proof-flag-dialog'),
      title: const Text('Flag issue'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('What is wrong with this proof?'),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 4,
              children: [
                for (final e in _reasons.entries)
                  ChoiceChip(
                    key: ValueKey('proof-flag-reason-${e.key}'),
                    label: Text(e.value),
                    selected: _code == e.key,
                    onSelected: (_) => setState(() => _code = e.key),
                  ),
              ],
            ),
            if (_code == 'other') ...[
              const SizedBox(height: 10),
              TextField(
                key: const ValueKey('proof-flag-other'),
                controller: _otherCtrl,
                maxLength: 60,
                decoration: const InputDecoration(
                  labelText: 'Reason (short code)',
                  border: OutlineInputBorder(),
                ),
                onChanged: (_) => setState(() {}),
              ),
            ],
            const SizedBox(height: 10),
            TextField(
              key: const ValueKey('proof-flag-note'),
              controller: _noteCtrl,
              maxLines: 3,
              maxLength: 1000,
              decoration: const InputDecoration(
                labelText: 'Note (optional)',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Cancel')),
        TextButton(
          key: const ValueKey('proof-flag-submit'),
          onPressed: _reason == null
              ? null
              : () => Navigator.of(context)
                  .pop(_FlagResult(_reason!, _noteCtrl.text.trim())),
          child: const Text('Flag proof'),
        ),
      ],
    );
  }
}

/// `POST /teacher/proofs/:id/correction` form: student (only when the class
/// holds more than one — the server answers 400 STUDENT_REQUIRED otherwise),
/// the field, the ON-RECORD old value (read-only: the server re-reads it), the
/// new value and an optional evidence ref.
class CorrectionDialog extends StatefulWidget {
  const CorrectionDialog({super.key, required this.students});
  final List<Map<String, dynamic>> students;

  @override
  State<CorrectionDialog> createState() => _CorrectionDialogState();
}

class _CorrectionDialogState extends State<CorrectionDialog> {
  static const _fields = <String, String>{
    'full_name': 'Full name',
    'admission_no': 'Admission no',
    'dob': 'Date of birth',
    'bloodGroup': 'Blood group',
    'guardian': 'Guardian name',
  };

  late String _studentId = '${widget.students.first['id']}';
  String _field = 'full_name';
  final _newCtrl = TextEditingController();
  final _evidenceCtrl = TextEditingController();

  @override
  void dispose() {
    _newCtrl.dispose();
    _evidenceCtrl.dispose();
    super.dispose();
  }

  Map<String, dynamic> get _student {
    for (final s in widget.students) {
      if ('${s['id']}' == _studentId) return s;
    }
    return widget.students.first;
  }

  String get _oldValue => switch (_field) {
        'full_name' => _v(_student, 'fullName'),
        'admission_no' => _v(_student, 'admissionNo'),
        'dob' => _v(_student, 'dob'),
        'bloodGroup' => _v(_student, 'bloodGroup'),
        'guardian' => _v(_student, 'guardianName'),
        _ => '\u2014',
      };

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      key: const ValueKey('proof-correct-dialog'),
      title: const Text('Submit correction'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (widget.students.length > 1) ...[
              DropdownButtonFormField<String>(
                key: const ValueKey('proof-correct-student'),
                value: _studentId,
                decoration: const InputDecoration(
                  labelText: 'Student',
                  border: OutlineInputBorder(),
                ),
                items: [
                  for (final s in widget.students)
                    DropdownMenuItem<String>(
                      value: '${s['id']}',
                      child: Text(
                          '${_v(s, 'fullName')} \u00b7 ${_v(s, 'admissionNo')}',
                          overflow: TextOverflow.ellipsis),
                    ),
                ],
                onChanged: (v) => setState(() => _studentId = v ?? _studentId),
              ),
              const SizedBox(height: 12),
            ],
            DropdownButtonFormField<String>(
              key: const ValueKey('proof-correct-field'),
              value: _field,
              decoration: const InputDecoration(
                labelText: 'Field',
                border: OutlineInputBorder(),
              ),
              items: [
                for (final e in _fields.entries)
                  DropdownMenuItem<String>(value: e.key, child: Text(e.value)),
              ],
              onChanged: (v) => setState(() => _field = v ?? _field),
            ),
            const SizedBox(height: 8),
            Text('On record: $_oldValue',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 10),
            TextField(
              key: const ValueKey('proof-correct-new'),
              controller: _newCtrl,
              decoration: const InputDecoration(
                labelText: 'Correct value (required)',
                border: OutlineInputBorder(),
              ),
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: 10),
            TextField(
              key: const ValueKey('proof-correct-evidence'),
              controller: _evidenceCtrl,
              decoration: const InputDecoration(
                labelText: 'Evidence ref (optional)',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Cancel')),
        TextButton(
          key: const ValueKey('proof-correct-submit'),
          onPressed: _newCtrl.text.trim().isEmpty
              ? null
              : () => Navigator.of(context).pop(_CorrectionResult(
                    studentId: _studentId,
                    field: _field,
                    oldValue: _oldValue == '\u2014' ? null : _oldValue,
                    newValue: _newCtrl.text.trim(),
                    evidenceRef: _evidenceCtrl.text.trim(),
                  )),
          child: const Text('Raise correction'),
        ),
      ],
    );
  }
}
