/// SCHOOL (Vice Principal) LIVE screens — RBAC Phase E.
///
/// Every screen here threads the real [Api] and reads the client-scoped
/// `/school/*` endpoints the school-authority role may call (each guard
/// verified against the backend — the Vice Principal is a member of the
/// backend's SCHOOL_AUTHORITY_ROLES set, so the client-scoped, non-native
/// routes below are callable; native-authority-only routes like
/// GET /school/access (NOT_DELEGATOR) and the delegation-gated proof sign-off
/// are NOT wired here and stay honest-blocked in the shell). Screens /
/// actions with NO confirmed endpoint or permission are honest-blocked —
/// never a fake success, never a dead button, never an invented permission
/// (R-1/R-2).
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';

/// Projects — LIVE `GET /school/projects` (client-scoped, NO permission gate,
/// so a client-scoped school-authority caller like the Vice Principal may read
/// it). The endpoint returns the school's design templates (master designs):
/// {id, name, productKind, isGlobal, versionCount, latestVersion, updatedAt}.
/// The prototype's client-project stage stats (Active / Delivered / Cards in
/// scope / In production) are NOT exposed by this endpoint — they are omitted
/// and the honest source note names it (C28), never a fabricated count. An
/// empty list renders the honest empty state, never a sample row.
class SchoolProjectsScreen extends StatefulWidget {
  const SchoolProjectsScreen({super.key, required this.api});
  final Api api;

  @override
  State<SchoolProjectsScreen> createState() => _SchoolProjectsScreenState();
}

class _SchoolProjectsScreenState extends State<SchoolProjectsScreen> {
  List<dynamic> _items = const [];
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
      final r = await widget.api.schoolProjects();
      if (!mounted) return;
      setState(() {
        _items = r;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load projects.';
        _loading = false;
      });
    }
  }

  /// Honest field formatter (C28): a null / absent / empty value renders the
  /// em-dash '—', never a placeholder sample.
  static String _fmt(Object? v) =>
      (v == null || '$v'.trim().isEmpty) ? '\u2014' : '$v';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final total = _items.length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Projects',
              marginTop: 8,
              trailing: StatusChip('$total template${total == 1 ? '' : 's'}',
                  tone: total == 0 ? PillTone.ok : PillTone.neutral, dot: true)),
          const SizedBox(height: 4),
          Text(
            'LIVE from GET /school/projects — your school\u2019s design templates '
            '(master designs). The prototype\u2019s client-project stage stats '
            '(Active / Delivered / Cards in scope / In production) are not '
            'exposed by this endpoint (C28).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 8),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.assignment_outlined,
            emptyTitle: 'No projects for your school',
            emptySub: 'No design templates (master designs) are attached to '
                'your school yet.',
            builder: (context, items) => Column(
              children: [
                for (final raw in items) ...[
                  _projectCard(context, Map<String, dynamic>.from(raw as Map)),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _projectCard(BuildContext context, Map<String, dynamic> p) {
    final cs = Theme.of(context).colorScheme;
    final isGlobal = p['isGlobal'] == true;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: Text(_fmt(p['name']),
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
            PrPill(isGlobal ? 'Global' : 'Campus'),
          ],
        ),
        const SizedBox(height: 6),
        Text('${_fmt(p['productKind'])} · version ${_fmt(p['versionCount'])}',
            style: TextStyle(
                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
        const SizedBox(height: 2),
        Text('Latest v${_fmt(p['latestVersion'])} · updated ${_fmt(p['updatedAt'])}',
            style: TextStyle(
                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
    );
  }
}
