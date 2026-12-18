import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// DESIGN & PROOF STUDIO (studio · C21-C29) — the prototype's
/// `PR_screenStudio()`: the "Design & Proof Studio" header, the 8-step progress
/// indicator (`PR_stuSteps`), the 10-step sub-nav (`PR_stuSubNav`) and the
/// current step's body.
///
/// LIVE steps (real endpoints, no sample rows):
///  · Project      → `GET /school/projects` (school-data.controller → the
///                   school's own + global design templates). Card volume is
///                   not in the payload → honest `—` (C28).
///  · Proofs       → `GET /school/proofs` + `POST /school/proofs/:id/sign-off`
///                   (the same two routes the Proofs screen uses). The proof
///                   payload carries only id/status/version/createdAt, so the
///                   prototype's per-student / per-design columns render `—`.
///  · Approve & lock → the lock is applied server-side when a proof is signed
///                   off; this step hands over to the Proofs step (real action).
///
/// The remaining steps (Design library, Instances, Assignments, Allocation,
/// Validation, Change requests, Version history) now render the REAL per-step
/// row of `GET /school/projects/:id/stages` for the selected project: status
/// (done / pending / not_available), the counts that stage reports, and the
/// server's own reason where the step has no school-scoped source (Allocation
/// is the only such step). Nothing is invented — a stage the server does not
/// report falls back to the honest "not tracked" copy.
class StudioScreen extends StatefulWidget {
  const StudioScreen({super.key, required this.api});
  final Api api;

  @override
  State<StudioScreen> createState() => _StudioScreenState();
}

class _StudioScreenState extends State<StudioScreen> {
  int _step = 0;
  int _selectedProject = 0;
  List<Map<String, dynamic>> _items = const [];
  bool _loading = true;
  String? _error;

  /// Real proof queue for the Proofs step (`GET /school/proofs`), loaded lazily
  /// the first time that step is opened.
  List<Map<String, dynamic>>? _proofs;
  bool _proofsLoading = false;
  String? _proofsError;
  String? _signingId;

  /// BW2 `GET /school/projects/:id/stages` for the SELECTED project: the real
  /// per-step status/counts (designs, instances, field rules, allocation,
  /// validation, proofs, orders, production, version history) plus `_meta`
  /// ({stagesAvailable, stagesTotal, note}).
  Map<String, dynamic>? _stages;
  bool _stagesLoading = false;
  String? _stagesError;

  /// The prototype's 10 sub-nav steps (`PR_stuSubNav`): id, label, icon.
  static const _steps = [
    ('projects', 'Project', Icons.assignment_outlined),
    ('designs', 'Design library', Icons.palette_outlined),
    ('instances', 'Instances (W-06)', Icons.grid_view_outlined),
    ('rules', 'Assignments', Icons.rule_outlined),
    ('allocation', 'Allocation', Icons.account_tree_outlined),
    ('validation', 'Validation', Icons.fact_check_outlined),
    ('proofs', 'Proofs', Icons.visibility_outlined),
    ('approval', 'Approve & lock', Icons.verified_outlined),
    ('changes', 'Change requests', Icons.change_circle_outlined),
    ('history', 'Version history', Icons.history_outlined),
  ];

  /// Prototype 8-step progress indicator (`PR_stuSteps`): label + the sub-nav
  /// step it belongs to.
  static const _progress = [
    ('Project', 'projects'),
    ('Designs', 'designs'),
    ('Instances', 'instances'),
    ('Assign', 'rules'),
    ('Allocate', 'allocation'),
    ('Validate', 'validation'),
    ('Proofs', 'proofs'),
    ('Approve', 'approval'),
  ];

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
      final rows = await widget.api.schoolProjects();
      if (!mounted) return;
      setState(() {
        _items = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        if (_selectedProject >= _items.length) _selectedProject = 0;
        _loading = false;
      });
      if (_items.isNotEmpty) await _loadStages();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load design projects (GET /school/projects).';
        _loading = false;
      });
    }
  }

  /// Real per-step state for the SELECTED project. A failure here only blanks
  /// the step bodies (each falls back to the honest "not tracked" copy); it
  /// never blanks the project list.
  Future<void> _loadStages() async {
    final idx = _selectedProject < _items.length ? _selectedProject : 0;
    final id = _items.isEmpty ? '' : '${_items[idx]['id'] ?? ''}';
    if (id.isEmpty || id == 'null') return;
    setState(() {
      _stagesLoading = true;
      _stagesError = null;
    });
    try {
      final env = await widget.api.projectStages(id);
      if (!mounted) return;
      setState(() {
        _stages = env;
        _stagesLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _stagesError =
            'Could not load the project stages (GET /school/projects/:id/stages).';
        _stagesLoading = false;
      });
    }
  }

  Future<void> _loadProofs() async {
    setState(() {
      _proofsLoading = true;
      _proofsError = null;
    });
    try {
      final rows = await widget.api.schoolProofs();
      if (!mounted) return;
      setState(() {
        _proofs = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _proofsLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _proofsError = 'Could not load proofs (GET /school/proofs). $e';
        _proofsLoading = false;
      });
    }
  }

  /// Principal sign-off — real `POST /school/proofs/:id/sign-off` (C89 gate).
  Future<void> _signOff(Map<String, dynamic> p) async {
    final id = '${p['id']}';
    setState(() => _signingId = id);
    try {
      await widget.api.signOffProof(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Proof signed off — the project version is locked.')));
      await _loadProofs();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Could not sign off the proof: $e')));
    } finally {
      if (mounted) setState(() => _signingId = null);
    }
  }

  static String _date(Object? iso) {
    final s = '${iso ?? ''}';
    if (s.isEmpty || s == 'null') return '—';
    return s.split('T').first;
  }

  static String _s(Object? v) {
    final t = '${v ?? ''}'.trim();
    return t.isEmpty || t == 'null' ? '—' : t;
  }

  void _go(int i) {
    setState(() => _step = i);
    if (_steps[i].$1 == 'proofs' && _proofs == null && !_proofsLoading) _loadProofs();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final sel = _items.isEmpty
        ? null
        : _items[_selectedProject < _items.length ? _selectedProject : 0];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Design & Proof Studio',
            marginTop: 0,
            // The project's own template version (GET /school/projects); the
            // draft/locked state is not part of that payload → `—` when nothing
            // is selected, and the real version once a project is picked.
            trailing: StatusChip(
                sel == null ? '—' : 'v${_s(sel['latestVersion'])}', dot: true)),
        Text(
            'Configure ID-card designs, assign them by Form Setting data, review '
            'proofs and approve one authoritative project version.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        _progressBar(cs),
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var i = 0; i < _steps.length; i++) ...[
                ChoiceChip(
                  avatar: Icon(_steps[i].$3, size: 18),
                  label: Text(_steps[i].$2),
                  selected: _step == i,
                  onSelected: (_) => _go(i),
                ),
                const SizedBox(width: 8),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        switch (_steps[_step].$1) {
          'projects' => _projectsStep(context, cs),
          'proofs' => _proofsStep(context, cs),
          'approval' => _approvalStep(context, cs),
          _ => _stageStep(context, cs),
        },
      ],
    );
  }

  /// Prototype `PR_stuSteps()`: numbered 8-step indicator, done / current / todo.
  Widget _progressBar(ColorScheme cs) {
    final curId = _steps[_step].$1;
    final idx = _progress.indexWhere((p) => p.$2 == curId);
    final chips = <Widget>[];
    for (var i = 0; i < _progress.length; i++) {
      final done = idx >= 0 && i < idx;
      final cur = idx >= 0 && i == idx;
      if (i > 0) chips.add(Container(width: 12, height: 1, color: cs.outlineVariant));
      chips.add(Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: cur
              ? cs.primaryContainer
              : done
                  ? cs.secondaryContainer
                  : cs.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          children: [
            Text('${i + 1}',
                style: TextStyle(
                    fontSize: M3Type.tiny,
                    fontWeight: FontWeight.w700,
                    color: cur ? cs.onPrimaryContainer : cs.onSurfaceVariant)),
            const SizedBox(width: 6),
            Text(_progress[i].$1,
                style: TextStyle(
                    fontSize: M3Type.tiny,
                    fontWeight: cur ? FontWeight.w700 : FontWeight.w500,
                    color: cur ? cs.onPrimaryContainer : cs.onSurfaceVariant)),
          ],
        ),
      ));
    }
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(children: chips),
    );
  }

  Widget _projectsStep(BuildContext context, ColorScheme cs) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_loading)
          const PrSkeletonList()
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (_items.isEmpty)
          const PrEmpty(
            icon: Icons.assignment_outlined,
            title: 'No design projects yet',
            sub: 'A design project appears here once a card template is created '
                'for your school.',
          ),
        for (var i = 0; i < _items.length; i++) ...[
          _projectCard(context, cs, _items[i], i),
          const SizedBox(height: 10),
        ],
        const SizedBox(height: 4),
        Text(
            'Select the project you want to design, assign and approve. Each '
            'project keeps its own designs, assignment rules and locked versions.',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }

  Widget _projectCard(
      BuildContext context, ColorScheme cs, Map<String, dynamic> p, int i) {
    final selected = i == (_selectedProject < _items.length ? _selectedProject : 0);
    final versions = _s(p['versionCount']);
    final latest = _s(p['latestVersion']);
    final isGlobal = p['isGlobal'] == true;
    return SectionCard(
      flat: !selected,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Container(
              width: 44, height: 44, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, i),
                borderRadius: BorderRadius.circular(13)),
              child: Icon(Icons.assignment_outlined, color: M3Vibrant.onContainer(cs, i)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(_s(p['name']),
                  style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
            ),
            if (selected) const PrPill('Selected', tone: PillTone.ok),
          ],
        ),
        const SizedBox(height: 6),
        // Real scope: product kind + whether the template is global or the
        // school's own (GET /school/projects).
        Text(
            '${_s(p['productKind'])} · ${isGlobal ? 'Global template' : 'School template'}',
            style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            PrPill('$versions versions'),
            PrPill('v$latest'),
            PrPill('Updated ${_date(p['updatedAt'])}'),
          ],
        ),
        const SizedBox(height: 10),
        // Card volume is not returned by GET /school/projects → `—` (C28).
        Text('Estimated volume · —',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrActionChip(selected ? 'Continue to designs →' : 'Select project',
            icon: Icons.arrow_forward_outlined,
            onTap: () {
              setState(() => _selectedProject = i);
              _loadStages(); // real stages for the project just selected
              _go(1); // advance to the Designs step of the selected project
            }),
      ],
    );
  }

  /// PROOFS step — the prototype's proof review, fed by the real school proof
  /// queue. Fields the payload does not carry (student name, design, mappings)
  /// render `—`; the action is the real sign-off POST.
  Widget _proofsStep(BuildContext context, ColorScheme cs) {
    if (_proofsLoading) return const PrSkeletonList();
    if (_proofsError != null) return PrError(message: _proofsError!, onRetry: _loadProofs);
    final rows = _proofs ?? const <Map<String, dynamic>>[];
    if (rows.isEmpty) {
      return const PrEmpty(
        icon: Icons.visibility_outlined,
        title: 'No proofs yet',
        sub: 'A proof appears here once the vendor generates one for a project '
            'instance. Sign-off is what locks the project version.',
      );
    }
    final pending = rows.where((p) => _isPending(p['status'])).length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.fact_check_outlined, size: 18, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('Proof queue',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                PrPill('${rows.length} total', tone: PillTone.neutral),
                const SizedBox(width: 6),
                PrPill('$pending pending',
                    tone: pending == 0 ? PillTone.ok : PillTone.warn),
              ],
            ),
            const SizedBox(height: 6),
            Text(
                'GET /school/proofs returns id, status, version and created date only — '
                'the per-student proof sheet is rendered by the vendor and is not part of '
                'this payload, so those columns show —.',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 10),
        for (final p in rows) ...[
          SectionCard(
            flat: true,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Icon(Icons.description_outlined, size: 18, color: cs.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text('Proof · ${_s(p['id']).split('-').first}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ),
                  PrPill(_s(p['status']),
                      tone: _isPending(p['status'])
                          ? PillTone.warn
                          : (_isApproved(p['status']) ? PillTone.ok : PillTone.neutral)),
                ],
              ),
              const SizedBox(height: 8),
              PrKvTable(rows: [
                MapEntry('Version', _s(p['version'])),
                MapEntry('Created', _date(p['createdAt'] ?? p['created_at'])),
                const MapEntry('Student', '—'),
                const MapEntry('Design', '—'),
              ]),
              const SizedBox(height: 10),
              PrActionChip(
                _signingId == '${p['id']}'
                    ? 'Signing off…'
                    : (_isPending(p['status']) ? 'Sign off & lock' : 'Sign off'),
                icon: Icons.verified_outlined,
                onTap: _signingId == null ? () => _signOff(p) : null,
              ),
            ],
          ),
          const SizedBox(height: 10),
        ],
        Text(
            'Sign-off is audited per proof (C36/C89). A project version locks only '
            'when its rule set is complete and it has zero conflicts (PRS).',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }

  /// APPROVE & LOCK step — the lock is a server effect of the sign-off, so this
  /// step states that and offers the real hand-over to the Proofs step.
  Widget _approvalStep(BuildContext context, ColorScheme cs) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.verified_outlined, size: 22, color: cs.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Text('Approve & lock',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
                'The lock is not a separate switch: the backend locks the project '
                'version when a proof is signed off (POST /school/proofs/:id/sign-off, '
                'audited). Sign-off happens on the Proofs step — the same queue this '
                'studio reads from GET /school/proofs.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            PrActionChip('Open the Proofs step →',
                icon: Icons.arrow_forward_outlined,
                onTap: () => _go(_steps.indexWhere((s) => s.$1 == 'proofs'))),
          ],
        ),
      ],
    );
  }

  static bool _isPending(Object? status) {
    final s = '${status ?? ''}'.toLowerCase();
    return s == 'pending' || s == 'sent' || s == 'draft' || s == 'in_review';
  }

  static bool _isApproved(Object? status) {
    final s = '${status ?? ''}'.toLowerCase();
    return s == 'approved' || s == 'signed_off' || s == 'locked';
  }

  /// BW2 step body: the prototype step rendered from the REAL stage row of
  /// `GET /school/projects/:id/stages` — status (done / pending / not_available),
  /// the counts that stage reports, and the server's own reason when the step has
  /// no school-scoped source. Falls back to the honest "not tracked" copy when
  /// the stage row is absent (e.g. no project selected).
  Widget _stageStep(BuildContext context, ColorScheme cs) {
    final id = _steps[_step].$1;
    if (_stagesLoading) return const PrSkeletonList();
    if (_stagesError != null) {
      return PrError(message: _stagesError!, onRetry: _loadStages);
    }
    final stages = (_stages?['stages'] as List?) ?? const [];
    final hit = stages
        .whereType<Map>()
        .where((s) => '${s['key']}' == id)
        .toList(growable: false);
    if (hit.isEmpty) return _stepPlaceholder(context, cs);
    final row = Map<String, dynamic>.from(hit.first);
    final status = '${row['status'] ?? ''}';
    final done = status == 'done';
    final notAvail = status == 'not_available';
    final metrics = _stageMetrics(row);
    final meta = _stages?['_meta'];
    final label = '${row['label'] ?? _steps[_step].$2}';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(_steps[_step].$3, size: 22, color: cs.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(label,
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                PrPill(notAvail ? 'Not available' : (done ? 'Done' : 'Pending'),
                    tone: notAvail
                        ? PillTone.warn
                        : done
                            ? PillTone.ok
                            : PillTone.neutral),
              ],
            ),
            const SizedBox(height: 8),
            if (notAvail)
              Text(
                  '${row['reason'] ?? 'No school-scoped source for this step.'}',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else if (metrics.isEmpty)
              Text('The stage is tracked but reports no count yet.',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  for (final m in metrics) PrPill('${m.$1} ${m.$2}'),
                ],
              ),
            const SizedBox(height: 10),
            Text(
                'Live from GET /school/projects/:id/stages'
                '${meta is Map && meta['stagesAvailable'] != null ? ' · ${meta['stagesAvailable']} of ${meta['stagesTotal']} stages have a school-scoped source' : ''}.',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
      ],
    );
  }

  /// The count fields a stage row can carry, as (label, value) pills. Only keys
  /// the server actually returned are shown — a missing key is simply absent.
  List<(String, String)> _stageMetrics(Map<String, dynamic> st) {
    final out = <(String, String)>[];
    void add(String key, String label) {
      final v = st[key];
      if (v is num) out.add((label, '$v'));
    }

    add('count', 'Records');
    add('latest', 'Latest version');
    add('mapped', 'Mapped fields');
    add('missing', 'Missing fields');
    add('checksums', 'Checksums');
    add('mismatchedFields', 'Mismatched');
    add('events', 'Production events');
    add('templateVersions', 'Template versions');
    add('instances', 'Instances');
    add('proofs', 'Proofs');
    add('orders', 'Orders');
    return out;
  }

  /// Honest state for the steps the mobile app cannot read: the real workflow
  /// runs in the web Design Studio, and the reads behind these steps are
  /// vendor-scoped, so the Principal's app shows no progress — never sample
  /// rows, placeholder boxes or fake progress.
  Widget _stepPlaceholder(BuildContext context, ColorScheme cs) {
    final id = _steps[_step].$1;
    final why = switch (id) {
      'designs' =>
        'the design library read is GET /api/designs, gated by the vendor-scoped '
            'design.list permission — the Principal role cannot call it (403).',
      'changes' =>
        'change requests read through GET /api/change-requests, gated by the '
            'vendor-scoped design.change.list permission — not available to the Principal.',
      'instances' =>
        'W-06 project instances, their field mappings and the M-06 mapping review '
            'live in the web Design Studio; no school route exposes them.',
      'rules' =>
        'assignment rules are stored per design instance in the web Design Studio; '
            'no school route exposes them.',
      'allocation' =>
        'the allocation register is computed from the rule set in the web Design '
            'Studio; no school route exposes it.',
      'validation' =>
        'the validation checklist is computed from designs + rules + allocation in '
            'the web Design Studio; no school route exposes it.',
      'history' =>
        'version history is per design template in the web Design Studio; the school '
            'route only returns the version COUNT (versionCount) on the Project step.',
      _ =>
        'no school route exposes this step.',
    };
    return SectionCard(
      flat: true,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Icon(Icons.design_services_outlined, size: 22, color: cs.primary),
            const SizedBox(width: 10),
            Expanded(
              child: Text('${_steps[_step].$2} — not tracked on mobile',
                  style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Text(
            'This step is not exposed by any endpoint the app can call: $why '
            'The full workflow runs in the web Design Studio where the card templates live, '
            'so the mobile app shows no progress here (C21-C29).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
    );
  }
}
