/// Teacher-scoped "Filter by Status" screen (T4).
///
/// Mirrors the principal's `StatusFilterScreen` pattern (header with back +
/// title + refresh, search bar, three summary cards, six status chips) but
/// scoped to the teacher: the roster comes from `GET /teacher/students`
/// (assigned classes only, server-enforced class scope), and a row tap opens
/// the teacher's own `TeacherStudentDetailScreen` via the `onOpenItem`
/// callback wired by `TeacherApp`.
///
/// Navigation stays inside `TeacherApp`'s custom router: `onBack` pops to
/// `TeacherStudentsScreen`, `onToTracker` enters `TeacherTrackerScreen`,
/// `onOpenItem` opens `TeacherStudentDetailScreen`. Nothing here reaches
/// outside `mobile/lib/teacher/`.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';

/// Teacher-scoped status + filter screen.
class TeacherStatusFilterScreen extends StatefulWidget {
  const TeacherStatusFilterScreen({
    super.key,
    required this.title,
    required this.fetch,
    this.classFilter,
    this.className,
    required this.onOpenItem,
    required this.onToTracker,
    this.onBack,
  });

  /// Screen title (e.g. 'Students' | 'Class 10 · Students').
  final String title;

  /// Live roster loader (`api.teacherStudents`).
  final Future<List<dynamic>> Function() fetch;

  /// Optional class scope (class code, e.g. '10'). Null = all assigned.
  final String? classFilter;

  /// Display name for the scoped header (e.g. 'Class 10-A').
  final String? className;

  /// Opens a student's detail record (`TeacherStudentDetailScreen`).
  final void Function(Map<String, dynamic> item) onOpenItem;

  /// 'All Students' chip → enter the ID-card tracker.
  final VoidCallback onToTracker;

  final VoidCallback? onBack;

  @override
  State<TeacherStatusFilterScreen> createState() => _TeacherStatusFilterScreenState();
}

class _TeacherStatusFilterScreenState extends State<TeacherStatusFilterScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _query = '';
  // When non-null, shows the filtered roster list for that status key
  // instead of the six-chip view.
  String? _statusKey;

  static const List<(String key, String label, String sub)> _statuses = <(String, String, String)>[
    ('all', 'All Students', 'View all students in this scope'),
    ('nophoto', 'Without Photo', 'Students without photo'),
    ('incomplete', 'Incomplete Data', 'Missing required details'),
    ('ready', 'Ready to Print', 'Complete & not yet in the pipeline'),
    ('printing', 'In Printing', 'Currently in the print pipeline'),
    ('delivered', 'Delivered', 'ID cards delivered'),
  ];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; _statusKey = null; });
    try {
      final r = await widget.fetch();
      if (!mounted) return;
      final scoped = (widget.classFilter != null && widget.classFilter!.isNotEmpty)
          ? r.where((raw) {
              final m = (raw as Map).cast<String, dynamic>();
              String s(dynamic v) => (v == null) ? '' : v.toString();
              final cid = s(m['classId']);
              final cname = s(m['className']).replaceFirst(RegExp(r'^Class\s+', caseSensitive: false), '');
              return cid == widget.classFilter || cname == widget.classFilter;
            }).toList()
          : r;
      setState(() { _items = scoped; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load the student roster.'; _loading = false; });
    }
  }

  bool _statusPredicate(String key, Map<String, dynamic> m) {
    final cs = ((m['cardStage'] as Map?)?.cast<String, dynamic>()) ?? <String, dynamic>{};
    bool f(String k) => cs[k] == true;
    switch (key) {
      case 'nophoto':
        return !f('photoUploaded');
      case 'incomplete':
        return !f('dataComplete');
      case 'ready':
        return f('dataComplete') && f('photoUploaded') && !f('sentForPrinting');
      case 'printing':
        return f('sentForPrinting') && !f('deliveredToSchool');
      case 'delivered':
        return f('deliveredToSchool');
      default:
        return true;
    }
  }

  void _openStatus(String key) {
    final filtered = _items.where((raw) => _statusPredicate(key, (raw as Map).cast<String, dynamic>())).toList();
    setState(() { _statusKey = key; });
  }

  List<dynamic> get _statusList {
    if (_statusKey == null) return const [];
    final key = _statusKey!;
    return _items.where((raw) => _statusPredicate(key, (raw as Map).cast<String, dynamic>())).toList();
  }

  List<dynamic> get _searchMatches {
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return const [];
    return _items.where((raw) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      return [
        s(m['fullName']), s(m['name']), s(m['admissionNo']), s(m['rollNo']), s(m['phone']), s(m['email']),
      ].any((v) => v.toLowerCase().contains(q));
    }).toList();
  }

  String _entitySing(String label) {
    switch (label) {
      case 'teachers': return 'teacher';
      case 'staff': return 'staff';
      default: return 'student';
    }
  }

  String get _scope => (widget.classFilter != null && widget.classFilter!.isNotEmpty) ? 'this class' : 'this school';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Status-list view (one of the six non-All chips selected).
    if (_statusKey != null && _statusKey != 'all') {
      final label = _statuses.firstWhere((s) => s.$1 == _statusKey).$2;
      return Column(
        children: [
          Row(
            children: [
              if (widget.onBack != null)
                IconButton(onPressed: () => setState(() { _statusKey = null; }), icon: const Icon(Icons.arrow_back)),
              Expanded(
                child: Text(label,
                    style: TextStyle(
                        fontSize: M3Type.sectionHead,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
              ),
              IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
            ],
          ),
          const SizedBox(height: 8),
          Expanded(
            child: _statusList.isEmpty
                ? PrEmpty(
                    icon: Icons.inbox_outlined,
                    title: 'No students in this bucket.',
                    sub: 'The ${_statusKey} filter matches no students in $_scope.',
                  )
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 6, 16, 24),
                    children: [
                      SectionHead('$label · ${_statusList.length}'),
                      const SizedBox(height: 10),
                      for (final raw in _statusList) ...[
                        _statusRow(context, cs, (raw as Map).cast<String, dynamic>()),
                        const SizedBox(height: 10),
                      ],
                    ],
                  ),
          ),
        ],
      );
    }

    // Six-chip + search view.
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
                    if (widget.onBack != null)
                      IconButton(onPressed: widget.onBack, icon: const Icon(Icons.arrow_back)),
                    Expanded(
                      child: Text(widget.title,
                          style: TextStyle(
                              fontSize: M3Type.sectionHead,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                    ),
                    IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
                  ],
                ),
                const SizedBox(height: 8),
                TextField(
                  onChanged: (v) => setState(() => _query = v),
                  textInputAction: TextInputAction.search,
                  decoration: InputDecoration(
                    hintText: 'Search ${_entitySing('students')} name, roll no, phone…',
                    prefixIcon: const Icon(Icons.search),
                    suffixIcon: _query.isEmpty
                        ? null
                        : IconButton(
                            icon: const Icon(Icons.close),
                            onPressed: () => setState(() => _query = ''),
                          ),
                    isDense: true,
                    filled: true,
                    fillColor: cs.surfaceContainerHighest.withOpacity(0.5),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                if (_loading)
                  const PrSkeletonList()
                else if (_error != null)
                  PrError(message: _error!, onRetry: _load)
                else if (_query.trim().isNotEmpty)
                  _searchResults(cs)
                else ...[
                  _summary(cs),
                  const SizedBox(height: 18),
                  Text('Filter by Status',
                      style: TextStyle(
                          fontSize: M3Type.sectionHead,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  const SizedBox(height: 10),
                  for (final st in _statuses) ...[
                    _statusChip(context, cs, st),
                    const SizedBox(height: 10),
                  ],
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  /// Live search across the roster.
  Widget _searchResults(ColorScheme cs) {
    final q = _query.trim().toLowerCase();
    final matches = _searchMatches;
    if (matches.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(top: 32),
        child: Column(children: [
          Icon(Icons.search_off, size: 40, color: cs.onSurfaceVariant),
          const SizedBox(height: 8),
          Text('No ${_entitySing('students')} matches "${_query.trim()}"',
              style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
        ]),
      );
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('${matches.length} result${matches.length == 1 ? '' : 's'}',
          style: TextStyle(
              fontSize: M3Type.sectionHead,
              fontWeight: FontWeight.w700,
              color: cs.onSurface)),
      const SizedBox(height: 10),
      for (final raw in matches) ...[
        _searchRow(context, cs, (raw as Map).cast<String, dynamic>()),
        const SizedBox(height: 10),
      ],
    ]);
  }

  Widget _searchRow(BuildContext context, ColorScheme cs, Map<String, dynamic> m) {
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']).isNotEmpty ? s(m['fullName']) : s(m['name']);
    final adm = s(m['admissionNo']);
    final roll = s(m['rollNo']);
    final email = s(m['email']);
    final status = s(m['status']);
    final initials = name.isEmpty
        ? '?'
        : name.split(' ').where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    final sub = [if (adm.isNotEmpty) 'ADM $adm', if (roll.isNotEmpty) 'Roll $roll', if (email.isNotEmpty) email].join(' · ');
    return GestureDetector(
      onTap: () => widget.onOpenItem(m),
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
              child: Text(initials,
                  style: TextStyle(
                      fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w700,
                      color: M3Vibrant.onContainer(cs, 0))),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name.isEmpty ? '—' : name,
                    style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
                if (sub.isNotEmpty)
                  Text(sub, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
              ]),
            ),
            PrPill(status.isEmpty ? '—' : status),
          ]),
        ],
      ),
    );
  }

  Widget _statusRow(BuildContext context, ColorScheme cs, Map<String, dynamic> m) {
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']).isNotEmpty ? s(m['fullName']) : s(m['name']);
    final adm = s(m['admissionNo']);
    final roll = s(m['rollNo']);
    final status = s(m['status']);
    final initials = name.isEmpty
        ? '?'
        : name.split(' ').where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    final sub = [if (adm.isNotEmpty) 'ADM $adm', if (roll.isNotEmpty) 'Roll $roll'].join(' · ');
    return GestureDetector(
      onTap: () => widget.onOpenItem(m),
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
              child: Text(initials,
                  style: TextStyle(
                      fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w700,
                      color: M3Vibrant.onContainer(cs, 0))),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name.isEmpty ? '—' : name,
                    style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
                if (sub.isNotEmpty)
                  Text(sub, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
              ]),
            ),
            PrPill(status.isEmpty ? '—' : status),
          ]),
        ],
      ),
    );
  }

  Widget _summary(ColorScheme cs) {
    return Row(children: [
      _sumCard(cs, 'Total Students', '${_items.length}', Icons.people_outline, M3Vibrant.container(cs, 2), M3Vibrant.onContainer(cs, 2)),
      const SizedBox(width: 10),
      _sumCard(cs, 'Without Photo', '${_items.where((r) => _statusPredicate('nophoto', (r as Map).cast<String, dynamic>())).length}',
          Icons.person_off_outlined, M3Vibrant.container(cs, 0), M3Vibrant.onContainer(cs, 0)),
      const SizedBox(width: 10),
      _sumCard(cs, 'Incomplete Data', '${_items.where((r) => _statusPredicate('incomplete', (r as Map).cast<String, dynamic>())).length}',
          Icons.error_outline, M3Vibrant.container(cs, 1), M3Vibrant.onContainer(cs, 1)),
    ]);
  }

  Widget _sumCard(ColorScheme cs, String label, String value, IconData icon, Color bg, Color fg) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(16)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, size: 20, color: fg),
          const SizedBox(height: 6),
          Text(value, style: TextStyle(fontSize: M3Type.statValue, fontWeight: FontWeight.w700, color: fg)),
          const SizedBox(height: 2),
          Text(label, style: TextStyle(fontSize: M3Type.small, color: fg)),
        ]),
      ),
    );
  }

  Widget _statusChip(BuildContext context, ColorScheme cs, (String, String, String) st) {
    final isAll = st.$1 == 'all';
    final count = isAll
        ? '${_items.length}'
        : (st.$1 == 'all'
            ? '${_items.length}'
            : '${_items.where((r) => _statusPredicate(st.$1, (r as Map).cast<String, dynamic>())).length}');
    final icon = switch (st.$1) {
      'all' => Icons.people_outline,
      'nophoto' => Icons.person_off_outlined,
      'incomplete' => Icons.error_outline,
      'ready' => Icons.print_outlined,
      'printing' => Icons.local_print_shop_outlined,
      _ => Icons.local_shipping_outlined,
    };
    final bg = M3Vibrant.container(cs, st.$1 == 'all' ? 2 : (_statuses.indexOf(st) % 4));
    final fg = M3Vibrant.onContainer(cs, st.$1 == 'all' ? 2 : (_statuses.indexOf(st) % 4));
    return GestureDetector(
      onTap: () => isAll ? widget.onToTracker() : _openStatus(st.$1),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(children: [
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
              child: Icon(icon, size: 20, color: fg),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(isAll ? 'All Students' : st.$2,
                    style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
                Text(isAll ? 'View all students in $_scope' : st.$3,
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
              ]),
            ),
            Text(count,
                style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
            const SizedBox(width: 4),
            Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
          ]),
        ],
      ),
    );
  }
}
