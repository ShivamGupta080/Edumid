import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// DESIGN & PROOF STUDIO (studio · C21-C29): a faithful port of the prototype's
/// `PR_screenStudio()` — the header (Design & Proof Studio + version pill), the
/// ten step chips and the Projects step.
///
/// The Projects step is LIVE: `GET /school/projects` (school-data.controller,
/// the school's own + global design templates, client-scoped). Every field that
/// endpoint does not return renders the honest marker `—` (C28) — never a
/// static fake number. The remaining wizard steps (designs / instances / rules /
/// allocation / validation / proofs / approval / changes / history) are not
/// tracked on mobile: their content lives in the web Design Studio, so the step
/// shows an honest "not tracked on mobile" state instead of sample progress.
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

  /// The prototype's ten studio steps (PR_stuSteps).
  static const _steps = [
    ('projects', 'Projects', Icons.assignment_outlined),
    ('designs', 'Designs', Icons.palette_outlined),
    ('instances', 'Instances', Icons.grid_view_outlined),
    ('rules', 'Rules', Icons.rule_outlined),
    ('allocation', 'Allocation', Icons.account_tree_outlined),
    ('validation', 'Validation', Icons.fact_check_outlined),
    ('proofs', 'Proofs', Icons.visibility_outlined),
    ('approval', 'Approval', Icons.verified_outlined),
    ('changes', 'Changes', Icons.change_circle_outlined),
    ('history', 'History', Icons.history_outlined),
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
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load design projects.';
        _loading = false;
      });
    }
  }

  static String _date(Object? iso) {
    final s = '${iso ?? ''}';
    if (s.isEmpty || s == 'null') return '—';
    return s.split('T').first;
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
            // The lock state is not part of GET /school/projects → `—` until a
            // project is selected; then the real template version is shown.
            trailing: StatusChip(
                sel == null ? '—' : 'v${sel['latestVersion'] ?? '—'}',
                dot: true)),
        Text(
            'Configure ID-card designs, assign them by Form Setting data, review '
            'proofs and approve one authoritative project version.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        // Step chips
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var i = 0; i < _steps.length; i++) ...[
                ChoiceChip(
                  avatar: Icon(_steps[i].$3, size: 18),
                  label: Text(_steps[i].$2),
                  selected: _step == i,
                  onSelected: (_) => setState(() => _step = i),
                ),
                const SizedBox(width: 8),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_steps[_step].$1 == 'projects') _projectsStep(context, cs)
        else _stepPlaceholder(context, cs),
      ],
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
    final versions = p['versionCount'] ?? '—';
    final latest = p['latestVersion'] ?? '—';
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
              child: Text('${p['name'] ?? '—'}',
                  style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
            ),
            if (selected) const PrPill('Selected'),
          ],
        ),
        const SizedBox(height: 6),
        // Real scope: product kind + whether the template is global or the
        // school's own (GET /school/projects).
        Text(
            '${p['productKind'] ?? '—'} · ${isGlobal ? 'Global template' : 'School template'}',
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
            onTap: () => setState(() {
              _selectedProject = i;
              _step = 1; // advance to the Designs step of the selected project
            })),
      ],
    );
  }

  /// Honest state for the steps the mobile app does not track: the real
  /// workflow runs in the web Design Studio, so no sample progress is shown.
  Widget _stepPlaceholder(BuildContext context, ColorScheme cs) {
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
            'The full ${_steps[_step].$2.toLowerCase()} workflow (designs, assignment rules, '
            'validation, proofs and approval) runs in the web Design Studio where the card '
            'templates live. The mobile app shows no progress for this step — it is not '
            'exposed by any endpoint the app calls (C21-C29).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
    );
  }
}
