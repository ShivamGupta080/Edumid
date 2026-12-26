/// Shared "Filter by Status" screen used by BOTH Principal and Teacher.
///
/// One implementation, one UI, one set of buttons. The caller supplies
/// role-specific callbacks (`onOpenItem`, `onBack`, `onAdd`, `onToTracker`)
/// and data (`fetch`, `entityLabel`, `api`, `classFilter`, `className`).
///
/// The screen works both as a full-screen route (Principal) and as a
/// `showDialog` popup overlay on T4 students (Teacher).
///
/// Navigation stays inside the caller's router: `onBack` pops to the students
/// screen, `onOpenItem` opens the student detail, `onToTracker` enters the
/// ID-card tracker. Nothing here reaches outside `mobile/lib/common/`.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_extras.dart';
import '../principal/principal_missing_fields.dart';
import '../principal/principal_widgets.dart';

/// Shared status + filter screen.
///
/// [entityLabel] is one of 'students' | 'teachers' | 'staff' and drives the
/// grammar ("Total Students" vs "Total Teachers" vs "Total Staff").
class StatusFilterScreen extends StatefulWidget {
  const StatusFilterScreen({
    super.key,
    required this.title,
    required this.entityLabel,
    required this.fetch,
    this.api,
    this.classFilter,
    this.className,
    this.onOpenItem,
    this.onBack,
    this.onAdd,
    this.addLabel,
    this.onToTracker,
  });

  /// Screen title (e.g. 'Students' | 'Class 10 · Students' | 'Teachers').
  final String title;

  /// Grammar noun: 'students' | 'teachers' | 'staff'.
  final String entityLabel;

  /// Live roster loader (e.g. `api.teacherStudents` / `api.schoolStudents`).
  final Future<List<dynamic>> Function() fetch;

  /// API used to read the school's dynamic form definitions (GET /forms) for
  /// the Missing Fields Summary. Null falls back to the honest gap note.
  final Api? api;

  /// Optional class scope (class code, e.g. '10'). Null = all assigned.
  final String? classFilter;

  /// Display name for the scoped header (e.g. 'Class 10-A').
  final String? className;

  /// Opens a student's detail record.
  final void Function(Map<String, dynamic> item)? onOpenItem;

  /// Back action (pops to the students screen).
  final VoidCallback? onBack;

  /// Optional primary action (e.g. "Add Teacher") rendered in the header.
  final VoidCallback? onAdd;
  final String? addLabel;

  /// 'All Students' chip → enter the ID-card tracker. Null falls back to the
  /// internal roster/tracker navigation (Principal full-screen route).
  final VoidCallback? onToTracker;

  @override
  State<StatusFilterScreen> createState() => _StatusFilterScreenState();
}

class _StatusFilterScreenState extends State<StatusFilterScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _query = '';
  // When non-null, shows the filtered roster list for that status key
  // instead of the six-chip view.
  String? _statusKey;

  static const List<(String key, String label, String sub)> _statuses =
      <(String, String, String)>[
    ('all', 'All Students', 'View all students in this scope'),
    ('nophoto', 'Without Photo', 'Students without photo'),
    ('incomplete', 'Incomplete Data', 'Missing required details'),
    ('ready', 'Ready to Print', 'Complete & not yet in the pipeline'),
    ('printing', 'In Printing', 'Currently in the print pipeline'),
    ('delivered', 'Delivered', 'ID cards delivered'),
  ];

  String get _entity {
    switch (widget.entityLabel) {
      case 'teachers':
        return 'Teachers';
      case 'staff':
        return 'Staff';
      default:
        return 'Students';
    }
  }

  String get _entitySing {
    switch (widget.entityLabel) {
      case 'teachers':
        return 'teacher';
      case 'staff':
        return 'staff';
      default:
        return 'student';
    }
  }

  /// Scope wording for the "All" row subtitle.
  String get _scope => (widget.classFilter != null && widget.classFilter!.isNotEmpty)
      ? 'this class'
      : 'this school';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
      _statusKey = null;
    });
    try {
      final r = await widget.fetch();
      if (!mounted) return;
      final scoped = _applyClassScope(r);
      setState(() {
        _items = scoped;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the ${widget.entityLabel} roster.';
        _loading = false;
      });
    }
  }

  /// Apply class scope to the fetched roster. Students are scoped by classId
  /// (and className as a fallback); teachers/staff are not class-scoped.
  List<dynamic> _applyClassScope(List<dynamic> r) {
    if (widget.classFilter == null || widget.classFilter!.isEmpty ||
        widget.entityLabel != 'students') {
      return r;
    }
    return r.where((raw) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      final cid = s(m['classId']);
      final cname = s(m['className']).replaceFirst(
        RegExp(r'^Class\s+', caseSensitive: false),
        '',
      );
      return cid == widget.classFilter || cname == widget.classFilter;
    }).toList();
  }

  bool _statusPredicate(String key, Map<String, dynamic> m) {
    final cs = ((m['cardStage'] as Map?)?.cast<String, dynamic>()) ??
        <String, dynamic>{};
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
    setState(() {
      _statusKey = key;
    });
  }

  List<dynamic> get _statusList {
    if (_statusKey == null) return const [];
    final key = _statusKey!;
    return _items
        .where((raw) => _statusPredicate(key, (raw as Map).cast<String, dynamic>()))
        .toList();
  }

  List<dynamic> get _searchMatches {
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return const [];
    return _items.where((raw) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      return [
        s(m['fullName']),
        s(m['name']),
        s(m['admissionNo']),
        s(m['rollNo']),
        s(m['phone']),
        s(m['email']),
      ].any((v) => v.toLowerCase().contains(q));
    }).toList();
  }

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
                IconButton(
                  onPressed: () => setState(() => _statusKey = null),
                  icon: const Icon(Icons.arrow_back),
                ),
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(
                    fontSize: M3Type.sectionHead,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface,
                  ),
                ),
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
                    sub: 'The $_statusKey filter matches no students in $_scope.',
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
                // Header: back + title + refresh + optional add.
                Row(
                  children: [
                    if (widget.onBack != null)
                      IconButton(
                        onPressed: widget.onBack,
                        icon: const Icon(Icons.arrow_back),
                      ),
                    Expanded(
                      child: Text(
                        widget.title,
                        style: TextStyle(
                          fontSize: M3Type.sectionHead,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface,
                        ),
                      ),
                    ),
                    if (widget.onAdd != null)
                      FilledButton.icon(
                        onPressed: widget.onAdd,
                        icon: const Icon(Icons.add),
                        label: Text(widget.addLabel ?? 'Add'),
                      ),
                    IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
                  ],
                ),
                const SizedBox(height: 8),
                // Search bar.
                TextField(
                  onChanged: (v) => setState(() => _query = v),
                  textInputAction: TextInputAction.search,
                  decoration: InputDecoration(
                    hintText: 'Search $_entitySing name, roll no, phone…',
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
                  Text(
                    'Filter by Status',
                    style: TextStyle(
                      fontSize: M3Type.sectionHead,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface,
                    ),
                  ),
                  const SizedBox(height: 10),
                  for (final st in _statuses) ...[
                    _statusChip(context, cs, st),
                    const SizedBox(height: 10),
                  ],
                  const SizedBox(height: 6),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: () => _openMissingFields(context),
                      icon: const Icon(Icons.edit_note_outlined),
                      label: const Text('Missing Fields Summary'),
                    ),
                  ),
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
    final matches = _searchMatches;
    if (matches.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(top: 32),
        child: Column(
          children: [
            Icon(Icons.search_off, size: 40, color: cs.onSurfaceVariant),
            const SizedBox(height: 8),
            Text(
              'No $_entitySing matches "${_query.trim()}"',
              style: TextStyle(
                fontSize: M3Type.listSub,
                color: cs.onSurfaceVariant,
              ),
            ),
          ],
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '${matches.length} result${matches.length == 1 ? '' : 's'}',
          style: TextStyle(
            fontSize: M3Type.sectionHead,
            fontWeight: FontWeight.w700,
            color: cs.onSurface,
          ),
        ),
        const SizedBox(height: 10),
        for (final raw in matches) ...[
          _searchRow(context, cs, (raw as Map).cast<String, dynamic>()),
          const SizedBox(height: 10),
        ],
      ],
    );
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
    final sub = [
      if (adm.isNotEmpty) 'ADM $adm',
      if (roll.isNotEmpty) 'Roll $roll',
      if (email.isNotEmpty) email,
    ].join(' · ');
    return GestureDetector(
      onTap: () => widget.onOpenItem?.call(m),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, 0),
                  shape: BoxShape.circle,
                ),
                child: Text(
                  initials,
                  style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w700,
                    color: M3Vibrant.onContainer(cs, 0),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name.isEmpty ? '—' : name,
                      style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface,
                      ),
                    ),
                    if (sub.isNotEmpty)
                      Text(
                        sub,
                        style: TextStyle(
                          fontSize: M3Type.listSub,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              PrPill(status.isEmpty ? '—' : status),
            ],
          ),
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
    final sub = [
      if (adm.isNotEmpty) 'ADM $adm',
      if (roll.isNotEmpty) 'Roll $roll',
    ].join(' · ');
    return GestureDetector(
      onTap: () => widget.onOpenItem?.call(m),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, 0),
                  shape: BoxShape.circle,
                ),
                child: Text(
                  initials,
                  style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w700,
                    color: M3Vibrant.onContainer(cs, 0),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name.isEmpty ? '—' : name,
                      style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface,
                      ),
                    ),
                    if (sub.isNotEmpty)
                      Text(
                        sub,
                        style: TextStyle(
                          fontSize: M3Type.listSub,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              PrPill(status.isEmpty ? '—' : status),
            ],
          ),
        ],
      ),
    );
  }

  Widget _summary(ColorScheme cs) {
    return Row(
      children: [
        _sumCard(cs, 'Total $_entity', '${_items.length}', Icons.people_outline,
            M3Vibrant.container(cs, 2), M3Vibrant.onContainer(cs, 2)),
        const SizedBox(width: 10),
        _sumCard(cs, 'Without Photo',
            '${_items.where((r) => _statusPredicate('nophoto', (r as Map).cast<String, dynamic>())).length}',
            Icons.person_off_outlined, M3Vibrant.container(cs, 0),
            M3Vibrant.onContainer(cs, 0)),
        const SizedBox(width: 10),
        _sumCard(cs, 'Incomplete Data',
            '${_items.where((r) => _statusPredicate('incomplete', (r as Map).cast<String, dynamic>())).length}',
            Icons.error_outline, M3Vibrant.container(cs, 1),
            M3Vibrant.onContainer(cs, 1)),
      ],
    );
  }

  Widget _sumCard(ColorScheme cs, String label, String value, IconData icon,
      Color bg, Color fg) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 20, color: fg),
            const SizedBox(height: 6),
            Text(
              value,
              style: TextStyle(
                fontSize: M3Type.statValue,
                fontWeight: FontWeight.w700,
                color: fg,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(fontSize: M3Type.small, color: fg),
            ),
          ],
        ),
      ),
    );
  }

  Widget _statusChip(BuildContext context, ColorScheme cs, (String, String, String) st) {
    final isAll = st.$1 == 'all';
    final count = '${_items.where((r) => _statusPredicate(st.$1, (r as Map).cast<String, dynamic>())).length}';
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
      onTap: () => isAll ? _onStatusTap(st.$1) : _openStatus(st.$1),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
                child: Icon(icon, size: 20, color: fg),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isAll ? 'All $_entity' : st.$2,
                      style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface,
                      ),
                    ),
                    Text(
                      isAll
                          ? 'View all ${_entitySing}s in $_scope'
                          : st.$3,
                      style: TextStyle(
                        fontSize: M3Type.listSub,
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              Text(
                count,
                style: TextStyle(
                  fontSize: M3Type.listTitle,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface,
                ),
              ),
              const SizedBox(width: 4),
              Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
            ],
          ),
        ],
      ),
    );
  }

  /// 'All' chip: teacher -> onToTracker callback; principal -> internal
  /// tracker/roster navigation via Navigator.push.
  void _onStatusTap(String key) {
    if (key == 'all') {
      if (widget.onToTracker != null) {
        widget.onToTracker!();
        // Close the dialog overlay when entering the tracker (Teacher dialog use case).
        if (mounted) Navigator.of(context).maybePop();
        return;
      }
      // Principal full-screen route: open the ID-card tracker or plain roster.
      if (widget.entityLabel == 'students' && widget.api != null) {
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => IdCardTrackerScreen(
            api: widget.api!,
            embedded: false,
            title: 'ID Card Tracking',
            classFilter: widget.classFilter,
            className: widget.className,
            onEditStudent: widget.onOpenItem,
          ),
          ),
        );
        return;
      }
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => _RosterScreen(
            title: 'All $_entity',
            items: _items,
            entityLabel: widget.entityLabel,
            onOpenItem: widget.onOpenItem,
          ),
        ),
      );
      return;
    }

    // Card-production status. LIVE for students (cardStage flags).
    // Teachers / staff have no per-person card pipeline -> name the gap.
    if (widget.entityLabel != 'students') {
      final label = _statuses.firstWhere((s) => s.$1 == key).$2;
      showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          title: Text(label),
          content: Text(
              'This filter needs the per-person card production pipeline, '
              'which is not exposed for ${widget.entityLabel} yet. No count is invented.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(c).pop(),
              child: const Text('OK'),
            ),
          ],
        ),
      );
      return;
    }
    final filtered = _items
        .where((raw) => _statusPredicate(key, (raw as Map).cast<String, dynamic>()))
        .toList();
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => _StatusListScreen(
          title: _statuses.firstWhere((s) => s.$1 == key).$2,
          items: filtered,
          entityLabel: widget.entityLabel,
          api: widget.api,
          onOpenItem: widget.onOpenItem,
          onReload: () => _reloadFiltered(key),
        ),
      ),
    );
  }

  /// Re-fetch + class-scope + filter for one card-status bucket.
  Future<List<dynamic>> _reloadFiltered(String key) async {
    final r = await widget.fetch();
    final scoped = _applyClassScope(r);
    return scoped
        .where((raw) => _statusPredicate(key, (raw as Map).cast<String, dynamic>()))
        .toList();
  }

  /// Opens the dynamic Missing Fields Summary screen (form-settings driven).
  /// If no API was threaded, falls back to the 'incomplete' bucket view.
  void _openMissingFields(BuildContext context) {
    final api = widget.api;
    if (api == null) {
      _openStatus('incomplete');
      return;
    }
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => MissingFieldsSummaryScreen(
          api: api,
          fetch: widget.fetch,
          entityLabel: widget.entityLabel,
          title: widget.title,
          onBack: () => Navigator.of(context).maybePop(),
        ),
      ),
    );
  }
}

/// Real roster behind the "All Students" row (live data).
class _RosterScreen extends StatelessWidget {
  const _RosterScreen({
    required this.title,
    required this.items,
    required this.entityLabel,
    this.onOpenItem,
  });

  final String title;
  final List<dynamic> items;
  final String entityLabel;
  final void Function(Map<String, dynamic>)? onOpenItem;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: items.isEmpty
          ? Center(
              child: Text(
                'No $entityLabel in this scope.',
                style: TextStyle(
                  fontSize: M3Type.listSub,
                  color: cs.onSurfaceVariant,
                ),
              ),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              children: [
                SectionHead('$title · ${items.length}'),
                const SizedBox(height: 10),
                for (final raw in items) ...[
                  _row(context, cs, raw),
                  const SizedBox(height: 10),
                ],
              ],
            ),
    );
  }

  Widget _row(BuildContext context, ColorScheme cs, dynamic raw) {
    final m = (raw as Map).cast<String, dynamic>();
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']);
    final adm = s(m['admissionNo']);
    final roll = s(m['rollNo']);
    final email = s(m['email']);
    final status = s(m['status']);
    final initials = name.isEmpty
        ? '?'
        : name.split(' ').where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    final sub = [
      if (adm.isNotEmpty) 'ADM $adm',
      if (roll.isNotEmpty) 'Roll $roll',
      if (email.isNotEmpty) email,
    ].join(' · ');
    return GestureDetector(
      onTap: () => onOpenItem?.call(m),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, 0),
                  shape: BoxShape.circle,
                ),
                child: Text(
                  initials,
                  style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w700,
                    color: M3Vibrant.onContainer(cs, 0),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name.isEmpty ? '—' : name,
                      style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface,
                      ),
                    ),
                    if (sub.isNotEmpty)
                      Text(
                        sub,
                        style: TextStyle(
                          fontSize: M3Type.listSub,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              PrPill(status.isEmpty ? '—' : status),
            ],
          ),
        ],
      ),
    );
  }
}

/// Live roster behind a card-production status (P1-4).
class _StatusListScreen extends StatefulWidget {
  const _StatusListScreen({
    required this.title,
    required this.items,
    required this.entityLabel,
    required this.onReload,
    this.api,
    this.onOpenItem,
  });

  final String title;
  final List<dynamic> items;
  final String entityLabel;
  final Future<List<dynamic>> Function() onReload;
  final Api? api;
  final void Function(Map<String, dynamic>)? onOpenItem;

  @override
  State<_StatusListScreen> createState() => _StatusListScreenState();
}

class _StatusListScreenState extends State<_StatusListScreen> {
  late List<dynamic> _items = widget.items;
  bool _busy = false;

  Future<void> _reload() async {
    final r = await widget.onReload();
    if (!mounted) return;
    setState(() => _items = r);
  }

  Map<String, dynamic> _cardStage(Map<String, dynamic> m) =>
      ((m['cardStage'] as Map?)?.cast<String, dynamic>()) ?? {};

  /// A student is ready to send for print when complete + photo + not yet sent.
  bool _isReady(Map<String, dynamic> m) {
    final cs = _cardStage(m);
    return cs['dataComplete'] == true &&
        cs['photoUploaded'] == true &&
        cs['sentForPrinting'] != true;
  }

  Future<void> _sendPrint(Map<String, dynamic> m) async {
    final api = widget.api;
    final id = m['id']?.toString();
    if (api == null || id == null) return;
    setState(() => _busy = true);
    try {
      await api.sendForPrinting(id);
      await _reload();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Sent for printing')),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not send for printing')),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: RefreshIndicator(
        onRefresh: _reload,
        child: _items.isEmpty
            ? ListView(
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 48),
                    child: Column(
                      children: [
                        Icon(
                          Icons.inbox_outlined,
                          size: 44,
                          color: cs.onSurfaceVariant,
                        ),
                        const SizedBox(height: 10),
                        Text(
                          'No ${widget.entityLabel} in this bucket.',
                          style: TextStyle(
                            fontSize: M3Type.listSub,
                            color: cs.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              )
            : ListView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                children: [
                  SectionHead('${widget.title} · ${_items.length}'),
                  const SizedBox(height: 10),
                  for (final raw in _items) ...[
                    _row(context, cs, (raw as Map).cast<String, dynamic>()),
                    const SizedBox(height: 10),
                  ],
                ],
              ),
      ),
    );
  }

  Widget _row(BuildContext context, ColorScheme cs, Map<String, dynamic> m) {
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']).isNotEmpty ? s(m['fullName']) : s(m['name']);
    final adm = s(m['admissionNo']);
    final roll = s(m['rollNo']);
    final initials = name.isEmpty
        ? '?'
        : name.split(' ').where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    final sub = [
      if (adm.isNotEmpty) 'ADM $adm',
      if (roll.isNotEmpty) 'Roll $roll',
    ].join(' · ');
    final csStage = _cardStage(m);
    final photoAt = _fmtTime(m['photoUploadedAt']);
    final sentAt = _fmtTime(m['sentForPrintingAt']);
    return GestureDetector(
      onTap: () => widget.onOpenItem?.call(m),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, 0),
                  shape: BoxShape.circle,
                ),
                child: Text(
                  initials,
                  style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w700,
                    color: M3Vibrant.onContainer(cs, 0),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name.isEmpty ? '—' : name,
                      style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface,
                      ),
                    ),
                    if (sub.isNotEmpty)
                      Text(
                        sub,
                        style: TextStyle(
                          fontSize: M3Type.listSub,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                    const SizedBox(height: 4),
                    if (photoAt != null)
                      Text(
                        'Photo: $photoAt',
                        style: TextStyle(
                          fontSize: M3Type.small,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                    if (sentAt != null)
                      Text(
                        'Sent for print: $sentAt',
                        style: TextStyle(
                          fontSize: M3Type.small,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ),
              PrPill(_stageLabel(csStage)),
            ],
          ),
          if (_isReady(m)) ...[
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _busy ? null : () => _sendPrint(m),
                icon: const Icon(Icons.print_outlined, size: 18),
                label: const Text('SEND PRINT'),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Honest short stage label from the cardStage booleans.
String _stageLabel(Map<String, dynamic> cs) {
  if (cs['deliveredToSchool'] == true) return 'Delivered';
  if (cs['sentForPrinting'] == true) return 'In Printing';
  if (cs['photoUploaded'] == true && cs['dataComplete'] == true) return 'Ready to Print';
  if (cs['photoUploaded'] != true && cs['dataComplete'] == true) return 'No Photo';
  return 'Incomplete';
}

/// ISO timestamptz -> local 'DD-MMM-YYYY HH:MM' (e.g. 01-Dec-2026 10:30).
/// null/unparseable -> null so the caller can render an honest '—'.
String? _fmtTime(dynamic iso) {
  if (iso == null) return null;
  final t = DateTime.tryParse(iso.toString());
  if (t == null) return null;
  final local = t.toLocal();
  const mon = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(local.day)}-${mon[local.month - 1]}-${local.year} '
      '${two(local.hour)}:${two(local.minute)}';
}
