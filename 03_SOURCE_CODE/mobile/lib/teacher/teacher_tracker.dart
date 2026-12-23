/// Teacher-scoped ID Card Tracker (T4).
///
/// Native Flutter equivalent of the prototype's embedded
/// `idcard_tracking/tracker_mobile.html` iframe, adapted to the teacher
/// scope: the roster comes from `GET /teacher/students` (the teacher's
/// assigned classes only, server-enforced class scope) — never
/// `GET /school/students`.
///
/// Mirrors the principal's `IdCardTrackerScreen` pattern (search box, the
/// 8 stage filter chips from `idcard_data.js:90-99`, smart sort, per-student
/// cards) but opens the teacher's own `TeacherStudentDetailScreen` from a
/// row tap instead of the principal's card-production popup, and does not
/// render principal-only actions (bulk mark-delivered, form settings,
/// shipments, send-print release).
///
/// A single shared tracker widget with a role flag is the preferred shape
/// (principal's `IdCardTrackerScreen(teacherEndpoint: true)`), but that
/// widget hard-codes the principal's `StudentDetailPopup` on row tap and
/// cannot be redirected to `TeacherStudentDetailScreen` without editing
/// principal files (which is out of scope for this lane). So this is a
/// teacher-scoped adaptation of the same pattern.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';

/// Teacher-scoped ID-card tracker screen.
class TeacherTrackerScreen extends StatefulWidget {
  const TeacherTrackerScreen({
    super.key,
    required this.api,
    this.classFilter,
    this.className,
    required this.onOpenStudent,
  });

  final Api api;

  /// Optional class scope (class code, e.g. '10', or 'Class 10-A'). Null =
  /// all assigned classes.
  final String? classFilter;

  /// Display name for the scoped header (e.g. 'Class 10-A').
  final String? className;

  /// Opens the student's detail record (`TeacherStudentDetailScreen`).
  final void Function(String studentId) onOpenStudent;

  @override
  State<TeacherTrackerScreen> createState() => _TeacherTrackerScreenState();
}

class _TeacherTrackerScreenState extends State<TeacherTrackerScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _query = '';
  // Prototype `sort:'smart'` + the 8 stage filter set
  // (idcard_tracking_final.html / idcard_data.js:90-99).
  String _sort = 'smart';
  String _filter = 'all';

  static const List<(String key, String label)> _stageFilters = <(String, String)>[
    ('all', 'All'),
    ('incomplete', 'Incomplete'),
    ('notprinted', 'Not Printed'),
    ('printing', 'Printing'),
    ('printdone', 'Printing Done'),
    ('transit', 'In Transit'),
    ('delivered', 'Delivered'),
    ('notreceived', 'Not Received'),
    ('received', 'Received'),
  ];

  static const List<(String key, String label)> _sortFilters = <(String, String)>[
    ('smart', 'Smart'),
    ('name', 'Name'),
    ('admission', 'Admission'),
    ('roll', 'Roll'),
    ('new', 'Newest'),
    ('old', 'Oldest'),
  ];

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// `GET /teacher/students` — class-scoped roster (assigned classes only).
  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.teacherStudents();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load the student roster.'; _loading = false; });
    }
  }

  bool _matchesClass(Map<String, dynamic> m) {
    final cf = widget.classFilter;
    if (cf == null || cf.isEmpty) return true;
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final cid = s(m['classId']);
    final cname = s(m['className']).replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
    return cid == cf || cname == cf;
  }

  /// Mirrors the principal's `cardJourney` stage derivation from the honest
  /// `cardStage` flags (C28: never fabricate a stage).
  (int stage, String kind, int missing) _journey(Map<String, dynamic> m) {
    final cs = ((m['cardStage'] as Map?)?.cast<String, dynamic>()) ?? <String, dynamic>{};
    bool b(String k) => cs[k] == true;
    final dataDone = b('dataComplete');
    final photoDone = b('photoUploaded');
    final sentPrint = b('sentForPrinting');
    final proofDone = b('proofApproved');
    final delivered = b('deliveredToSchool');
    final received = b('schoolReceiptConfirmed');
    final int stage = received
        ? 8
        : delivered
            ? 7
            : (sentPrint && proofDone)
                ? 6
                : sentPrint
                    ? 5
                    : photoDone
                        ? 3
                        : dataDone
                            ? 2
                            : 1;
    final int missing = (dataDone ? 0 : 1) + (photoDone ? 0 : 1);
    final String kind = received
        ? 'received'
        : delivered
            ? 'delivered'
            : (sentPrint && proofDone)
                ? 'dispatched'
                : sentPrint
                    ? 'printing_started'
                    : photoDone
                        ? 'printing'
                        : (dataDone && photoDone)
                            ? 'complete'
                            : dataDone
                                ? 'nophoto'
                                : 'incomplete';
    return (stage, kind, missing);
  }

  bool _stagePredicate(String f, Map<String, dynamic> m) {
    final j = _journey(m);
    return switch (f) {
      'all' => true,
      'incomplete' => j.$3 > 0,
      'notprinted' => j.$1 < 4,
      'printing' => j.$2 == 'printing_started',
      'printdone' => false, // no per-student production source (C28)
      'transit' => j.$2 == 'dispatched', // stage 6: Dispatched by Vendor
      'delivered' => j.$1 == 7, // stage 7: Delivered by Vendor
      'notreceived' => j.$1 < 8,
      'received' => j.$1 == 8,
      _ => true,
    };
  }

  List<dynamic> get _filtered {
    final q = _query.trim().toLowerCase();
    final cf = widget.classFilter;
    return _items.where((raw) {
      final m = (raw as Map).cast<String, dynamic>();
      if (!_matchesClass(m)) return false;
      if (!_stagePredicate(_filter, m)) return false;
      if (q.isEmpty) return true;
      String s(dynamic v) => (v == null) ? '' : v.toString();
      final name = s(m['fullName']).toLowerCase();
      final adm = s(m['admissionNo']).toLowerCase();
      final roll = s(m['rollNo']).toLowerCase();
      return name.contains(q) || adm.contains(q) || roll.contains(q);
    }).toList();
  }

  int _countFor(String f) {
    final q = _query.trim().toLowerCase();
    final cf = widget.classFilter;
    var n = 0;
    for (final raw in _items) {
      final m = (raw as Map).cast<String, dynamic>();
      if (!_matchesClass(m)) continue;
      if (q.isNotEmpty) {
        String s(dynamic v) => (v == null) ? '' : v.toString();
        final hit = s(m['fullName']).toLowerCase().contains(q) ||
            s(m['admissionNo']).toLowerCase().contains(q) ||
            s(m['rollNo']).toLowerCase().contains(q);
        if (!hit) continue;
      }
      if (_stagePredicate(f, m)) n++;
    }
    return f == 'printdone' ? -1 : n; // -1 => no per-student source
  }

  String _chipLabel(String key, String name) {
    final n = _countFor(key);
    return n < 0 ? '$name · —' : '$name · $n';
  }

  List<dynamic> _sorted(List<dynamic> list) {
    final q = _query.trim().toLowerCase();
    String s2(dynamic raw, String k) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      return s(m[k]);
    }
    if (_sort == 'smart') {
      list.sort((a, b) {
        final ja = _journey((a as Map).cast<String, dynamic>());
        final jb = _journey((b as Map).cast<String, dynamic>());
        if ((ja.$3 > 0) != (jb.$3 > 0)) return ja.$3 > 0 ? -1 : 1;
        if (ja.$3 != jb.$3) return ja.$3.compareTo(jb.$3);
        return s2(a, 'fullName').toLowerCase().compareTo(s2(b, 'fullName').toLowerCase());
      });
    } else if (_sort == 'new') {
      list.sort((a, b) => s2(b, 'createdAt').compareTo(s2(a, 'createdAt')));
    } else if (_sort == 'old') {
      list.sort((a, b) => s2(a, 'createdAt').compareTo(s2(b, 'createdAt')));
    } else {
      list.sort((a, b) => s2(a, _sort == 'admission' ? 'admissionNo' : _sort == 'roll' ? 'rollNo' : 'fullName').toLowerCase().compareTo(
          s2(b, _sort == 'admission' ? 'admissionNo' : _sort == 'roll' ? 'rollNo' : 'fullName').toLowerCase()));
    }
    return list;
  }

  String _stageLabel((int stage, String kind, int missing) j) {
    switch (j.$1) {
      case 8: return 'Received';
      case 7: return 'Delivered';
      case 6: return 'Dispatched';
      case 5: return 'Printing Started';
      case 4: return 'Sent for Print';
      case 3: return 'Photo Added';
      case 2: return 'Profile Complete';
      case 1: return 'Incomplete';
      default: return '—';
    }
  }

  Color _stageColor((int stage, String kind, int missing) j, ColorScheme cs) {
    if (j.$1 == 8) return const Color(0xFF10B981); // emerald
    if (j.$1 == 7) return cs.primary; // violet
    if (j.$1 == 6) return const Color(0xFFF59E0B); // amber (dispatched)
    if (j.$1 == 5) return const Color(0xFF3B82F6); // blue (printing started)
    if (j.$1 == 4) return const Color(0xFF8B5CF6); // violet (sent for print)
    if (j.$1 >= 3) return const Color(0xFF10B981); // green
    return const Color(0xFFEF4444); // red (incomplete)
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final shown = _sorted(_filtered);
    final needCount = _items.where((r) => _journey((r as Map).cast<String, dynamic>()).$3 > 0).length;
    final title = widget.classFilter != null && widget.classFilter!.isNotEmpty
        ? '${widget.className ?? 'Class'} · Students'
        : 'ID Card Tracker';
    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(title,
                          style: TextStyle(
                              fontSize: M3Type.sectionHead,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                    ),
                    StatusChip('${shown.length} students', dot: true),
                    IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  widget.classFilter != null && widget.classFilter!.isNotEmpty
                      ? 'Class roster · scoped to ${widget.className ?? 'this class'} (live, GET /teacher/students).'
                      : 'Student ID-card tracking (T4) · live roster, your assigned classes only.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                ),
                const SizedBox(height: 12),
                // Search
                TextField(
                  onChanged: (v) => setState(() => _query = v),
                  decoration: InputDecoration(
                    hintText: 'Search by name / admission no / roll no',
                    prefixIcon: const Icon(Icons.search),
                    isDense: true,
                    filled: true,
                    fillColor: cs.surfaceContainerHighest.withOpacity(0.5),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide.none,
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                // Stage filter chips (live counts)
                SizedBox(
                  height: 34,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    children: [
                      for (final f in _stageFilters)
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(_chipLabel(f.$1, f.$2)),
                            selected: _filter == f.$1,
                            onSelected: (_) => setState(() => _filter = f.$1),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 6),
                // Sort selector (prototype: sort ∈ {smart, name, adm, new, old, incomplete})
                SizedBox(
                  height: 34,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    children: [
                      const Padding(
                        padding: EdgeInsets.only(right: 6),
                        child: Text('Sort: ', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
                      ),
                      for (final s in _sortFilters)
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(s.$2),
                            selected: _sort == s.$1,
                            onSelected: (_) => setState(() => _sort = s.$1),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                // Need-action pill (honest derivation: missing fields)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: needCount == 0 ? cs.primaryContainer : const Color(0xFFF97316),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          needCount == 0 ? 'All caught up' : '$needCount need action',
                          style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: needCount == 0 ? cs.onPrimaryContainer : Colors.white),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '${shown.where((r) => _journey((r as Map).cast<String, dynamic>()).$3 > 0).length} '
                          'incomplete cards float on top · fewest missing first, then A–Z',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 9.5, color: cs.onSurfaceVariant),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                if (_loading)
                  const PrSkeletonList()
                else if (_error != null)
                  PrError(message: _error!, onRetry: _load)
                else if (shown.isEmpty)
                  PrEmpty(
                    icon: Icons.search_off,
                    title: 'No cards match this filter.',
                    sub: widget.classFilter != null
                        ? 'No students in class ${widget.classFilter}.'
                        : 'No students match your search.',
                    action: OutlinedButton.icon(
                      onPressed: () => setState(() {
                        _filter = 'all';
                        _query = '';
                      }),
                      icon: const Icon(Icons.clear_all, size: 18),
                      label: const Text('Show all cards'),
                    ),
                  )
                else
                  ...[
                    for (var i = 0; i < shown.length; i++) ...[
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: _row(context, cs, shown[i]),
                      ),
                    ],
                  ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _row(BuildContext context, ColorScheme cs, dynamic raw) {
    final m = (raw as Map).cast<String, dynamic>();
    final j = _journey(m);
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']).isNotEmpty ? s(m['fullName']) : s(m['name']);
    final adm = s(m['admissionNo']);
    final roll = s(m['rollNo']);
    final rawCls = '${m['className'] ?? m['cls'] ?? ''}'.replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
    final dash = rawCls.lastIndexOf('-');
    final cls = dash > 0 ? rawCls.substring(0, dash) : rawCls;
    final sec = dash > 0 ? rawCls.substring(dash + 1) : '${m['sec'] ?? ''}';
    final initials = name.isEmpty
        ? '?'
        : name.split(' ').where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    return GestureDetector(
      onTap: () => widget.onOpenStudent((m['id'] ?? '').toString()),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: M3Vibrant.container(cs, 0), shape: BoxShape.circle),
              child: Stack(children: [
                Text(initials,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w700,
                        color: M3Vibrant.onContainer(cs, 0))),
                Positioned(
                  right: -2,
                  bottom: -2,
                  child: Container(
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(color: _stageColor(j, cs), shape: BoxShape.circle, border: Border.all(color: cs.surface, width: 2)),
                  ),
                ),
              ]),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name.isEmpty ? '—' : name,
                    style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
                Text(
                    '${adm.isNotEmpty ? 'ADM $adm' : ''}${adm.isNotEmpty && roll.isNotEmpty ? ' · ' : ''}${roll.isNotEmpty ? 'Roll $roll' : ''} ${cls.isNotEmpty ? cls + (sec.isNotEmpty ? '-$sec' : '') : ''}'.trim(),
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                const SizedBox(height: 4),
                PrPill(_stageLabel(j), tone: _stageTone(j.$2)),
              ]),
            ),
          ]),
        ],
      ),
    );
  }

  PillTone _stageTone(String kind) {
    switch (kind) {
      case 'received': return PillTone.ok;
      case 'delivered': return PillTone.ok;
      case 'printing': return PillTone.warn;
      case 'complete': return PillTone.ok;
      case 'nophoto':
      case 'incomplete': return PillTone.warn;
      default: return PillTone.neutral;
    }
  }
}

/// Stage pill tone mapping reused from the principal's `PrPill` contract.
