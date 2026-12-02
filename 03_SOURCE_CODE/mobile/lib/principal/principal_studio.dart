import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// DESIGN & PROOF STUDIO (studio · C21-C29): a faithful port of the prototype's
/// `PR_screenStudio()` — the header (Design & Proof Studio + version pill), the
/// ten step chips and the Projects overview (3 project cards). The full design
/// wizard (designs / rules / allocation / validation / proofs / approval) runs
/// in the web Design Studio; the mobile screen is the faithful project overview
/// + step navigator, exactly as the prototype presents it.
class StudioScreen extends StatefulWidget {
  const StudioScreen({super.key});
  @override
  State<StudioScreen> createState() => _StudioScreenState();
}

class _StudioScreenState extends State<StudioScreen> {
  int _step = 0;
  int _selectedProject = 0;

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

  static const _projects = [
    {
      'name': 'Annual ID Card 2026\u201327', 'scope': 'All campuses · Students',
      'designs': '5 designs', 'status': 'In review', 'due': 'Due 15 Dec 2026',
      'stat': '2,140 cards',
    },
    {
      'name': 'New Admission Batch 2026', 'scope': 'Selected campuses · New joiners',
      'designs': '3 designs', 'status': 'Draft', 'due': 'Due 30 Nov 2026',
      'stat': '312 cards',
    },
    {
      'name': 'Staff Identity Cards 2026', 'scope': 'All campuses · Staff',
      'designs': '2 designs', 'status': 'Proofing', 'due': 'Due 10 Dec 2026',
      'stat': '186 cards',
    },
  ];

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Design & Proof Studio',
            trailing: StatusChip('Draft', dot: true)),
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
        for (var i = 0; i < _projects.length; i++) ...[
          _projectCard(context, cs, _projects[i], i),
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

  Widget _projectCard(BuildContext context, ColorScheme cs, Map<String, String> p, int i) {
    final selected = i == _selectedProject;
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
              child: Text(p['name']!,
                  style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
            ),
            if (selected) PrPill('Selected'),
          ],
        ),
        const SizedBox(height: 6),
        Text(p['scope']!,
            style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            PrPill(p['designs']!),
            PrPill(p['status']!),
            PrPill(p['due']!),
          ],
        ),
        const SizedBox(height: 10),
        Text('Estimated volume · ${p['stat']}',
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
              child: Text('${_steps[_step].$2} — open in Design Studio (web console)',
                  style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Text(
            'The full ${_steps[_step].$2.toLowerCase()} workflow (designs, assignment rules, '
            'validation, proofs and approval) runs in the web Design Studio where the card '
            'templates live. The mobile view shows this step as part of the studio navigator (C21-C29).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
    );
  }
}
