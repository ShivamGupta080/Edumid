import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../api.dart';
import 'principal_missing_fields.dart';
import 'principal_extras.dart';
import 'principal_widgets.dart';

/// Reusable "Filter by Status" screen (owner reference: the Class 1st filter
/// screen — 3 summary cards + "Filter by Status" list + Missing Fields
/// Summary). Reached from a class tap and from the Students / Teachers / Staff
/// tabs in the Principal / Vice-Principal / Super-Principal / Owner apps.
///
/// LIVE (P1-4 card-status lane): the roster read exposes the honest per-student
/// `cardStage` flags (dataComplete, photoUploaded, sentForPrinting,
/// proofApproved, deliveredToSchool, schoolReceiptConfirmed) and the
/// per-student timestamps (photoUploadedAt, sentForPrintingAt). So the summary
/// cards and every card-production status filter (Without Photo / Incomplete
/// Data / Ready to Print / In Printing / Delivered) count and list the REAL
/// students behind them — never a fabricated number or the old C28 placeholder.
/// "Ready to Print" students carry a live SEND PRINT action
/// (`POST /school/students/:id/send-print`) and rows show the honest
/// `DD-MMM-YYYY HH:MM` timestamps (photo uploaded / sent for print). Only
/// teachers / staff (no per-person card pipeline) keep the honest C28 gap note.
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
  });

  /// Screen title (e.g. 'Class 1st' | 'Students' | 'Teachers' | 'Staff').
  final String title;

  /// Grammar noun: 'students' | 'teachers' | 'staff'.
  final String entityLabel;

  /// Live roster loader (e.g. `api.schoolStudents`).
  final Future<List<dynamic>> Function() fetch;

  /// API used to read the school's dynamic form definitions (GET /forms) for
  /// the Missing Fields Summary. Null falls back to per-role default fields.
  final Api? api;

  /// Optional class scope (only applied for students via `classId`).
  final String? classFilter;
  final String? className;

  final void Function(Map<String, dynamic> item)? onOpenItem;
  final VoidCallback? onBack;

  /// Optional primary action (e.g. "Add Teacher") rendered in the header, so a
  /// role app can keep its add-flow while landing on this filter screen.
  final VoidCallback? onAdd;
  final String? addLabel;

  @override
  State<StatusFilterScreen> createState() => _StatusFilterScreenState();
}

class _StatusFilterScreenState extends State<StatusFilterScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _query = '';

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
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.fetch();
      if (!mounted) return;
      final scoped = (widget.classFilter != null && widget.classFilter!.isNotEmpty &&
              widget.entityLabel == 'students')
          ? r.where((raw) {
              final m = (raw as Map).cast<String, dynamic>();
              return m['classId'].toString() == widget.classFilter;
            }).toList()
          : r;
      setState(() { _items = scoped; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load the ${widget.entityLabel} roster.'; _loading = false; });
    }
  }

  /// Opens the dynamic Missing Fields Summary screen (form-settings driven).
  /// If no API was threaded, falls back to the honest C28 gap note.
  void _openMissingFields(BuildContext context) {
    final api = widget.api;
    if (api == null) {
      _onStatusTap('incomplete');
      return;
    }
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => MissingFieldsSummaryScreen(
        api: api,
        fetch: widget.fetch,
        entityLabel: widget.entityLabel,
        title: widget.title,
        onBack: () => Navigator.of(context).maybePop(),
      ),
    ));
  }

  /// The six filter rows (label, subtitle). Counts are derived, not stored.
  static const _statuses = <(String, String, String)>[
    ('all', 'All Students', 'View all students in this scope'),
    ('nophoto', 'Without Photo', 'Students without photo'),
    ('incomplete', 'Incomplete Data', 'Missing required details'),
    ('ready', 'Ready to Print', 'Complete & not yet in the pipeline'),
    ('printing', 'In Printing', 'Currently in the print pipeline'),
    ('delivered', 'Delivered', 'ID cards delivered'),
  ];

  void _onStatusTap(String key) {
    final label = _statuses.firstWhere((s) => s.$1 == key).$2;
    if (key == 'all') {
      // Students land on the ID Card Tracking prototype (sort + filter +
      // search). Teachers / staff keep the plain roster. If no API was
      // threaded, fall back to the plain roster list.
      if (widget.entityLabel == 'students' && widget.api != null) {
        Navigator.of(context).push(MaterialPageRoute<void>(
          builder: (_) => IdCardTrackerScreen(
            api: widget.api!,
            embedded: false,
            title: 'ID Card Tracking',
            classFilter: widget.classFilter,
            className: widget.className,
            onEditStudent: widget.onOpenItem,
          ),
        ));
        return;
      }
      Navigator.of(context).push(MaterialPageRoute<void>(
        builder: (_) => _RosterScreen(
          title: label,
          items: _items,
          entityLabel: widget.entityLabel,
          onOpenItem: widget.onOpenItem,
        ),
      ));
      return;
    }
    // Card-production status. LIVE for students (P1-4): the roster read carries
    // the honest per-student `cardStage` flags, so this opens the real list of
    // students behind the status. Teachers / staff have no per-person card
    // pipeline (C28) -> name the gap instead of a misleading fake-empty roster.
    if (widget.entityLabel != 'students') {
      showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          title: Text(label),
          content: Text(
              'This filter needs the per-person card production pipeline (C25/C26), '
              'which is not exposed for ${widget.entityLabel} yet (C28). No count is invented.'),
          actions: [TextButton(onPressed: () => Navigator.of(c).pop(), child: const Text('OK'))],
        ),
      );
      return;
    }
    final filtered = _items
        .where((raw) => _statusPredicate(key, (raw as Map).cast<String, dynamic>()))
        .toList();
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => _StatusListScreen(
        title: label,
        items: filtered,
        entityLabel: widget.entityLabel,
        api: widget.api,
        onOpenItem: widget.onOpenItem,
        onReload: () => _reloadFiltered(key),
      ),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                // Header: back + title + refresh.
                Row(children: [
                  if (widget.onBack != null)
                    IconButton(
                        onPressed: widget.onBack, icon: const Icon(Icons.arrow_back)),
                  Expanded(
                    child: Text(widget.title,
                        style: TextStyle(
                            fontSize: M3Type.sectionHead,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurface)),
                  ),
                  if (widget.onAdd != null)
                    FilledButton.icon(
                      onPressed: widget.onAdd,
                      icon: const Icon(Icons.add),
                      label: Text(widget.addLabel ?? 'Add'),
                    ),
                  IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
                ]),
                const SizedBox(height: 8),
                // Search bar (searches across the whole roster, independent of
                // the status buckets). Typing swaps the bucket view for a
                // live result list; clearing it returns to "Filter by Status".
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
                  _searchResults(context, cs)
                else ...[
                  _summary(context, cs),
                  const SizedBox(height: 18),
                  Text('Filter by Status',
                      style: TextStyle(
                          fontSize: M3Type.sectionHead,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  const SizedBox(height: 10),
                  for (final st in _statuses) ...[
                    _statusRow(context, cs, st),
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

  /// Live search across the roster (name / roll / admission / phone / email).
  Widget _searchResults(BuildContext context, ColorScheme cs) {
    final q = _query.trim().toLowerCase();
    final matches = _items.where((raw) => _matches(raw, q)).toList();
    if (matches.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(top: 32),
        child: Column(children: [
          Icon(Icons.search_off, size: 40, color: cs.onSurfaceVariant),
          const SizedBox(height: 8),
          Text('No $_entitySing matches "${_query.trim()}"',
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
        _searchRow(context, cs, raw),
        const SizedBox(height: 10),
      ],
    ]);
  }

  bool _matches(dynamic raw, String q) {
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
  }

  Widget _searchRow(BuildContext context, ColorScheme cs, dynamic raw) {
    final m = (raw as Map).cast<String, dynamic>();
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
      onTap: () => widget.onOpenItem?.call(m),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(children: [
            Container(
              width: 44, height: 44, alignment: Alignment.center,
              decoration: BoxDecoration(color: M3Vibrant.container(cs, 0), shape: BoxShape.circle),
              child: Text(initials,
                  style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: M3Vibrant.onContainer(cs, 0))),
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

  Widget _summary(BuildContext context, ColorScheme cs) {
    return Row(children: [
      _sumCard(cs, 'Total $_entity', '${_items.length}', Icons.people_outline, M3Vibrant.container(cs, 2), M3Vibrant.onContainer(cs, 2)),
      const SizedBox(width: 10),
      _sumCard(cs, 'Without Photo', _cardCount('nophoto'), Icons.person_off_outlined, M3Vibrant.container(cs, 0), M3Vibrant.onContainer(cs, 0)),
      const SizedBox(width: 10),
      _sumCard(cs, 'Incomplete Data', _cardCount('incomplete'), Icons.error_outline, M3Vibrant.container(cs, 1), M3Vibrant.onContainer(cs, 1)),
    ]);
  }

  Widget _sumCard(ColorScheme cs, String label, String value, IconData icon,
      Color bg, Color fg) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(16)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, size: 20, color: fg),
          const SizedBox(height: 6),
          Text(value,
              style: TextStyle(fontSize: M3Type.statValue, fontWeight: FontWeight.w700, color: fg)),
          const SizedBox(height: 2),
          Text(label,
              style: TextStyle(fontSize: M3Type.small, color: fg)),
        ]),
      ),
    );
  }

  Widget _statusRow(BuildContext context, ColorScheme cs, (String, String, String) st) {
    final isAll = st.$1 == 'all';
    final count = isAll
        ? '${_items.length}'
        : (widget.entityLabel == 'students' ? _cardCount(st.$1) : '—');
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
      onTap: () => _onStatusTap(st.$1),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(children: [
            Container(
              width: 40, height: 40, alignment: Alignment.center,
              decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
              child: Icon(icon, size: 20, color: fg),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(isAll ? 'All $_entity' : st.$2,
                    style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
                Text(isAll ? 'View all ${_entitySing}s in $_scope' : st.$3,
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

  /// The honest per-student card stage (P1-4). Absent `cardStage` -> {} so
  /// every boolean predicate reads as false (no photo / incomplete) — the
  /// conservative honest reading, matching the backend's own derivation.
  Map<String, dynamic> _cardStage(Map<String, dynamic> m) =>
      ((m['cardStage'] as Map?)?.cast<String, dynamic>()) ?? {};

  /// Live card-status predicate derived ONLY from the honest `cardStage`
  /// booleans (C28: never fabricate). G2: delivered != receipt confirmed.
  /// The stage keys are the SAME 8 used by the ID-Card Tracker
  /// (`FILTERS`, idcard_data.js:90-99) so both screens speak one vocabulary;
  /// the rows this screen renders stay its own prototype's six
  /// (principal_app_prototype.html:4139).
  bool _statusPredicate(String key, Map<String, dynamic> m) {
    final cs = _cardStage(m);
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
      // Tracker vocabulary (F1) — same keys, same meanings.
      case 'notprinted':
        return !f('sentForPrinting');
      case 'printdone':
        return false; // no per-student production source (C28, per-batch)
      case 'transit':
        return f('deliveredToSchool') && !f('schoolReceiptConfirmed');
      case 'notreceived':
        return !f('schoolReceiptConfirmed');
      case 'received':
        return f('schoolReceiptConfirmed');
      default:
        return true;
    }
  }

  /// Live count behind a card-status bucket (students only; '—' otherwise).
  String _cardCount(String key) =>
      '${_items.where((raw) => _statusPredicate(key, (raw as Map).cast<String, dynamic>())).length}';

  /// Re-fetch + class-scope + filter for one card-status bucket. Used by the
  /// card-status list screen to refresh after a SEND PRINT.
  Future<List<dynamic>> _reloadFiltered(String key) async {
    final r = await widget.fetch();
    final scoped = (widget.classFilter != null && widget.classFilter!.isNotEmpty &&
            widget.entityLabel == 'students')
        ? r.where((raw) =>
            ((raw as Map).cast<String, dynamic>())['classId'].toString() == widget.classFilter)
            .toList()
        : r;
    return scoped
        .where((raw) => _statusPredicate(key, (raw as Map).cast<String, dynamic>()))
        .toList();
  }
}

/// Real roster behind the "All Students" row (live data). Card-status filters
/// do NOT land here — they explain the C28 gap instead (never a fake list).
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
              child: Text('No $entityLabel in this scope.',
                  style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)))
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
    final sub = [if (adm.isNotEmpty) 'ADM $adm', if (roll.isNotEmpty) 'Roll $roll', if (email.isNotEmpty) email].join(' · ');
    return GestureDetector(
      onTap: () => onOpenItem?.call(m),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(children: [
            Container(
              width: 44, height: 44, alignment: Alignment.center,
              decoration: BoxDecoration(color: M3Vibrant.container(cs, 0), shape: BoxShape.circle),
              child: Text(initials,
                  style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: M3Vibrant.onContainer(cs, 0))),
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
}

/// Live roster behind a card-production status (P1-4). Shows the REAL students
/// whose honest `cardStage` matches the bucket, their stage pill, the honest
/// per-student timestamps (photo uploaded / sent for print) as DD-MMM-YYYY
/// HH:MM, and a live SEND PRINT action for students that are ready (complete +
/// photo + not yet released). SEND PRINT calls `POST /students/:id/send-print`
/// then reloads the bucket, so a sent student leaves "Ready to Print".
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
          const SnackBar(content: Text('Sent for printing')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not send for printing')));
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
            ? ListView(children: [
                Padding(
                  padding: const EdgeInsets.only(top: 48),
                  child: Column(children: [
                    Icon(Icons.inbox_outlined, size: 44, color: cs.onSurfaceVariant),
                    const SizedBox(height: 10),
                    Text('No ${widget.entityLabel} in this bucket.',
                        style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                  ]),
                ),
              ])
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
    final sub = [if (adm.isNotEmpty) 'ADM $adm', if (roll.isNotEmpty) 'Roll $roll'].join(' · ');
    final csStage = _cardStage(m);
    final photoAt = _fmtTime(m['photoUploadedAt']);
    final sentAt = _fmtTime(m['sentForPrintingAt']);
    return GestureDetector(
      onTap: () => widget.onOpenItem?.call(m),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(children: [
            Container(
              width: 44, height: 44, alignment: Alignment.center,
              decoration: BoxDecoration(color: M3Vibrant.container(cs, 0), shape: BoxShape.circle),
              child: Text(initials,
                  style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: M3Vibrant.onContainer(cs, 0))),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(name.isEmpty ? '—' : name,
                    style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
                if (sub.isNotEmpty)
                  Text(sub, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                const SizedBox(height: 4),
                // Honest per-student timestamps (P1-4). null -> no claim.
                if (photoAt != null)
                  Text('Photo: $photoAt',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                if (sentAt != null)
                  Text('Sent for print: $sentAt',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ]),
            ),
            PrPill(_stageLabel(csStage)),
          ]),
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

/// Honest short stage label from the cardStage booleans (G2: delivered !=
/// receipt; C28: derived only from real flags, never a fabricated stage).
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
  const mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(local.day)}-${mon[local.month - 1]}-${local.year} '
      '${two(local.hour)}:${two(local.minute)}';
}
