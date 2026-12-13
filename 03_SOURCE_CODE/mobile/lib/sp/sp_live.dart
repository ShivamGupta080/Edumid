/// Super Principal LIVE screens (ADR-004).
///
/// Every screen here threads the real [Api] and reads the client-scoped
/// `/school/*`, `/client/*`, `/settings/*` and `/auth/contexts` endpoints the
/// super_principal role may call (each guard verified: `@RequireScope('client')`
/// + RBAC; proof sign-off additionally `@RequirePermission('proof.approve')`
/// + `@Abac(delegated)` where super_principal holds the authority natively).
/// Screens / actions with NO confirmed endpoint or permission are honest-blocked
/// (`SpBlockedScreen` + `showBlockedDialog`) — never a fake success, never a dead
/// button, never an invented permission (R-1/R-2).
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';

/// A campus the SP oversees, resolved from a `/auth/contexts` school membership.
class SpCampus {
  const SpCampus({
    required this.campusId,
    required this.name,
    required this.code,
  });

  factory SpCampus.fromMembership(Map<String, dynamic> m) => SpCampus(
        campusId: '${m['contextId'] ?? ''}',
        name: '${m['contextName'] ?? 'Campus'}',
        code: '${m['schoolCode'] ?? '—'}',
      );

  final String campusId;
  final String name;
  final String code;
}

/// Dashboard — LIVE `GET /school/overview` (client-scoped). Shows the campus in
/// scope (school name/code), the real KPIs, today's attendance (null-aware) and
/// quick-open chips for the SP's oversight sections.
class SpDashboardScreen extends StatefulWidget {
  const SpDashboardScreen(
      {super.key, required this.api, this.roleLabel, required this.onOpen});
  final Api api;

  /// The prototype's `.hero-sub` role line ("Super Principal · Group Head"),
  /// derived from the server role key by the shell.
  final String? roleLabel;
  final ValueChanged<String> onOpen;

  @override
  State<SpDashboardScreen> createState() => _SpDashboardScreenState();
}

class _SpDashboardScreenState extends State<SpDashboardScreen> {
  Map<String, dynamic>? _overview;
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
      final ov = await widget.api.schoolOverview();
      if (!mounted) return;
      setState(() {
        _overview = ov;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not reach the school server.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final ov = _overview;
    final counts = (ov?['counts'] as Map?) ?? const {};
    final att = ov?['attendanceToday'] as Map?;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_error != null)
            PrError(message: _error!, onRetry: _load)
          else ...[
            HeroCard(
              name: '${ov?['schoolName'] ?? 'Campus'}',
              subtitle: widget.roleLabel ?? '${ov?['schoolCode'] ?? ''}',
              academicYear: ov?['academicYear']?.toString(),
              tag: '${ov?['pendingProofs'] ?? 0} proofs pending',
            ),
            const SizedBox(height: 16),
            KpiRow(tiles: [
              KpiTile(
                  number: '${counts['students'] ?? 0}',
                  label: 'Students',
                  onTap: () => widget.onOpen('student')),
              KpiTile(
                  number: '${counts['staff'] ?? 0}',
                  label: 'Staff',
                  onTap: () => widget.onOpen('staff')),
              KpiTile(
                  number: '${ov?['pendingProofs'] ?? 0}',
                  label: 'Proofs pending',
                  onTap: () => widget.onOpen('proofs')),
            ]),
            const SizedBox(height: 16),
            SectionCard(
              flat: false,
              padding: const EdgeInsets.all(16),
              children: [
                Text('Attendance today',
                    style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                const SizedBox(height: 8),
                Text(
                  att == null
                      ? 'Not recorded yet — no attendance has been marked today.'
                      : '${att['present'] ?? 0} present · ${att['absent'] ?? 0} absent'
                          ' · ${att['total'] ?? 0} total',
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
                ),
              ],
            ),
          ],
          const SizedBox(height: 16),
          const SectionHead('Oversight', marginTop: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final e in const [
                ('Campuses', Icons.apartment, 'campuses'),
                ('Attendance', Icons.fact_check, 'attendance'),
                ('Proofs', Icons.verified_user, 'proofs'),
                ('Notices', Icons.campaign, 'notices'),
                ('Complaints', Icons.report, 'complaints'),
                ('Reports', Icons.bar_chart, 'reports'),
              ])
                M3Chip(e.$1, icon: e.$2, onTap: () => widget.onOpen(e.$3)),
            ],
          ),
        ],
      ),
    );
  }
}

/// Campuses — LIVE: the campuses the SP oversees from `GET /auth/contexts`
/// (school memberships) with the in-scope school stats from
/// `GET /school/overview`. Tapping a campus opens its detail.
class SpCampusesScreen extends StatefulWidget {
  const SpCampusesScreen({super.key, required this.api, required this.onOpenCampus});
  final Api api;
  final void Function(SpCampus c) onOpenCampus;

  @override
  State<SpCampusesScreen> createState() => _SpCampusesScreenState();
}

class _SpCampusesScreenState extends State<SpCampusesScreen> {
  List<SpCampus> _campuses = const [];
  Map<String, dynamic>? _overview;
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
    List<SpCampus> cs = const [];
    Map<String, dynamic>? ov;
    String? err;
    try {
      final memberships = await widget.api.schoolContexts();
      cs = [
        for (final m in memberships)
          if (m is Map && m['contextType'] == 'school')
            SpCampus.fromMembership(Map<String, dynamic>.from(m)),
      ];
    } catch (_) {
      err = 'Could not load your campuses.';
    }
    try {
      ov = await widget.api.schoolOverview();
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _campuses = cs;
      _overview = ov;
      _loading = false;
      _error = err;
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final counts = (_overview?['counts'] as Map?) ?? const {};
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Campuses',
              marginTop: 8,
              trailing: StatusChip('${_campuses.length} in scope',
                  tone: PillTone.ok, dot: true)),
          const SizedBox(height: 8),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _campuses,
            onRetry: _load,
            emptyIcon: Icons.apartment_outlined,
            emptyTitle: 'No campuses assigned',
            emptySub: 'No campus oversight is bound to this account yet.',
            builder: (context, items) => Column(
              children: [
                for (final c in items) ...[
                  SectionCard(
                    flat: false,
                    padding: const EdgeInsets.all(16),
                    children: [
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: CircleAvatar(
                          backgroundColor: cs.primaryContainer,
                          child: Icon(Icons.apartment,
                              color: cs.onPrimaryContainer),
                        ),
                        title: Text((c as SpCampus).name,
                            style: const TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600)),
                        subtitle: Text(
                            '${c.code} · ${counts['students'] ?? 0} students'
                            ' · ${counts['staff'] ?? 0} staff'),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => widget.onOpenCampus(c),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Campus detail — LIVE overview + profile for the ONE campus in scope. The
/// backend scopes `/school/*` to the caller's own campus, so a drill-down can
/// only show the campus the SP token carries (no per-campus-id endpoint exists);
/// with a single-campus scope that IS the chosen campus.
class SpCampusDetailScreen extends StatefulWidget {
  const SpCampusDetailScreen({
    super.key,
    required this.api,
    required this.campusName,
    required this.campusCode,
    required this.onBack,
  });
  final Api api;
  final String campusName;
  final String campusCode;
  final VoidCallback onBack;

  @override
  State<SpCampusDetailScreen> createState() => _SpCampusDetailScreenState();
}

class _SpCampusDetailScreenState extends State<SpCampusDetailScreen> {
  Map<String, dynamic>? _overview;
  Map<String, dynamic>? _profile;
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
    Map<String, dynamic>? ov;
    Map<String, dynamic>? pf;
    String? err;
    try {
      ov = await widget.api.schoolOverview();
    } catch (_) {
      err = 'Could not load this campus.';
    }
    try {
      pf = await widget.api.schoolProfile();
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _overview = ov;
      _profile = pf;
      _loading = false;
      _error = err;
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final counts = (_overview?['counts'] as Map?) ?? const {};
    final att = _overview?['attendanceToday'] as Map?;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          PrActionChip('Back to campuses',
              icon: Icons.arrow_back, onTap: widget.onBack),
          const SizedBox(height: 12),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_error != null)
            PrError(message: _error!, onRetry: _load)
          else ...[
            HeroCard(
              name: widget.campusName,
              subtitle: widget.campusCode,
              tag: 'Head ${_profile?['fullName'] ?? '—'}',
            ),
            const SizedBox(height: 16),
            KpiRow(tiles: [
              KpiTile(number: '${counts['students'] ?? 0}', label: 'Students'),
              KpiTile(number: '${counts['staff'] ?? 0}', label: 'Staff'),
              KpiTile(
                  number: '${_overview?['pendingProofs'] ?? 0}',
                  label: 'Proofs pending'),
            ]),
            const SizedBox(height: 16),
            SectionCard(
              flat: false,
              padding: const EdgeInsets.all(16),
              children: [
                Text('Attendance today',
                    style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                const SizedBox(height: 8),
                Text(
                  att == null
                      ? 'Not recorded yet.'
                      : '${att['present'] ?? 0} present · ${att['absent'] ?? 0} absent',
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// Proofs — LIVE read `GET /school/proofs` AND LIVE sign-off
/// `POST /school/proofs/:id/sign-off`. super_principal holds `proof.approve`
/// natively (RBAC + @Abac NATIVE bypass), so sign-off is wired for real —
/// unlike the VP, which is delegation-gated. Bulk sign-off is honest-blocked
/// (no batch endpoint exists).
class SpProofsScreen extends StatefulWidget {
  const SpProofsScreen({super.key, required this.api});
  final Api api;

  @override
  State<SpProofsScreen> createState() => _SpProofsScreenState();
}

class _SpProofsScreenState extends State<SpProofsScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _busyId = '';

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
      final r = await widget.api.schoolProofs();
      if (!mounted) return;
      setState(() {
        _items = r;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load proofs.';
        _loading = false;
      });
    }
  }

  Future<void> _signOff(Map<String, dynamic> p) async {
    final id = '${p['id']}';
    setState(() => _busyId = id);
    try {
      await widget.api.signOffProof(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Proof signed off (approved).')));
      await _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Sign-off failed — the server rejected it.')));
    } finally {
      if (mounted) setState(() => _busyId = '');
    }
  }

  void _bulk() => showBlockedDialog(
        context,
        'Bulk sign-off',
        'No batch sign-off endpoint exists '
            '(POST /school/proofs/:id/sign-off is single-proof only). '
            'Bulk approval is blocked (R-1/R-2).',
      );

  @override
  Widget build(BuildContext context) {
    final pending = _items
        .where((p) =>
            '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending')
        .toList();
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Proof approvals',
              marginTop: 8,
              trailing: StatusChip('${pending.length} pending',
                  tone: pending.isEmpty ? PillTone.ok : PillTone.warn,
                  dot: true)),
          if (pending.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Align(
                alignment: Alignment.centerLeft,
                child: PrActionChip(
                  'Bulk sign-off',
                  icon: Icons.done_all,
                  onTap: _bulk,
                ),
              ),
            ),
          const SizedBox(height: 8),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.verified_user_outlined,
            emptyTitle: 'Queue clear',
            emptySub: 'No card proofs are waiting on your approval.',
            builder: (context, items) => Column(
              children: [
                for (final raw in items) ...[
                  _proofCard(context, Map<String, dynamic>.from(raw as Map)),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _proofCard(BuildContext context, Map<String, dynamic> p) {
    final cs = Theme.of(context).colorScheme;
    final isPending = '${p['status']}'.toLowerCase() == 'pending';
    final busy = _busyId == '${p['id']}';
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Proof ${p['id']}',
                  style: TextStyle(
                      fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
            ),
            PrPill(p['status']),
          ],
        ),
        const SizedBox(height: 6),
        Text('Version ${p['version'] ?? 1} · ${p['createdAt'] ?? '—'}',
            style: TextStyle(
                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        if (isPending) ...[
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: PrButton(
              'Sign off (approve)',
              icon: Icons.thumb_up_outlined,
              onTap: busy ? null : () => _signOff(p),
            ),
          ),
        ],
      ],
    );
  }
}

/// Settings — LIVE read AND write. super_principal holds both `settings.view`
/// (GET /settings/client) and `settings.manage` (PUT /settings/client), so the
/// toggles persist for real (migration 0012).
class SpSettingsScreen extends StatefulWidget {
  const SpSettingsScreen({super.key, required this.api});
  final Api api;

  @override
  State<SpSettingsScreen> createState() => _SpSettingsScreenState();
}

class _SpSettingsScreenState extends State<SpSettingsScreen> {
  static const _prefs = [
    ('notify.new_proofs', 'New proofs (C36)', true),
    ('notify.complaints', 'Complaints (C37)', true),
    ('notify.notices', 'Notices', true),
    ('notify.order_updates', 'Order updates (C70)', true),
    ('notify.delivery_receipts', 'Delivery receipts (C26)', false),
    ('notify.reprint_requests', 'Reprint requests (C25)', true),
  ];
  final Map<String, bool> _values = {};
  final Set<String> _busy = {};
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    for (final p in _prefs) {
      _values[p.$1] = p.$3;
    }
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.settingsGet('client');
      if (!mounted) return;
      setState(() {
        for (final r in rows) {
          if (r is Map && r['key'] is String) {
            _values[r['key']] =
                r['value'] is bool ? r['value'] as bool : _values[r['key']] ?? false;
          }
        }
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save(String key, bool v) async {
    setState(() => _busy.add(key));
    try {
      await widget.api.settingsPut('client', key, v);
      if (!mounted) return;
      setState(() => _values[key] = v);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Could not save the setting — try again.')));
    } finally {
      if (mounted) setState(() => _busy.remove(key));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const SectionHead('Settings',
            marginTop: 8, trailing: StatusChip('C59', dot: true)),
        Text('Notification preferences for your campus (GET /settings/client). '
                'Saving is LIVE — you hold `settings.manage`.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            if (_loading)
              const PrSkeletonList(rows: 4)
            else
              for (final p in _prefs)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(p.$2,
                            style: TextStyle(
                                fontSize: M3Type.listSub, color: cs.onSurface)),
                      ),
                      Switch(
                        value: _values[p.$1] ?? p.$3,
                        onChanged: _busy.contains(p.$1)
                            ? null
                            : (v) => _save(p.$1, v),
                        activeColor: cs.primary,
                      ),
                    ],
                  ),
                ),
          ],
        ),
      ],
    );
  }
}

/// Generic LIVE roster — fetches a client-scoped school collection and renders
/// it with the Pr async-state widgets (loading / error / empty / rows).
class SpLiveList extends StatefulWidget {
  const SpLiveList({
    super.key,
    required this.api,
    required this.title,
    required this.fetch,
    required this.name,
    this.sub,
    required this.emptyTitle,
    required this.emptySub,
  });
  final Api api;
  final String title;
  final Future<List<dynamic>> Function(Api) fetch;
  final String Function(Map<String, dynamic>) name;
  final String Function(Map<String, dynamic>)? sub;
  final String emptyTitle;
  final String emptySub;

  @override
  State<SpLiveList> createState() => _SpLiveListState();
}

class _SpLiveListState extends State<SpLiveList> {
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
      final r = await widget.fetch(widget.api);
      if (!mounted) return;
      setState(() {
        _items = r;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load this list.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead(widget.title, marginTop: 8),
          const SizedBox(height: 8),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.inbox_outlined,
            emptyTitle: widget.emptyTitle,
            emptySub: widget.emptySub,
            builder: (context, items) => Column(
              children: [
                for (final raw in items) ...[
                  SectionCard(
                    flat: false,
                    padding: const EdgeInsets.all(14),
                    children: [
                      Row(
                        children: [
                          CircleAvatar(
                            backgroundColor: cs.primaryContainer,
                            child: Icon(Icons.person_outline,
                                color: cs.onPrimaryContainer),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  widget.name(
                                      Map<String, dynamic>.from(raw as Map)),
                                  style: TextStyle(
                                      fontSize: M3Type.listSub,
                                      fontWeight: FontWeight.w600,
                                      color: cs.onSurface),
                                ),
                                if (widget.sub != null)
                                  Text(
                                    widget.sub!(Map<String, dynamic>.from(raw)),
                                    style: TextStyle(
                                        fontSize: M3Type.small,
                                        color: cs.onSurfaceVariant),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Projects — LIVE `GET /school/projects` (client-scoped, NO permission gate,
/// so a client-scoped school-authority caller like the Super Principal may read
/// it). The endpoint returns the campus's design templates (master designs):
/// {id, name, productKind, isGlobal, versionCount, latestVersion, updatedAt}.
/// When [crossCampus] is true (ODR-3) it reads the cross-campus GET /projects
/// (Owner / Super Principal see ALL their assigned campuses) instead of the
/// client-scoped GET /school/projects.
/// The prototype's client-project stage stats (Active / Delivered / Cards in
/// scope / In production) are NOT exposed by either endpoint — they are omitted
/// and the honest source note names it (C28), never a fabricated count. An
/// empty list renders the honest empty state, never a sample row.
class SpProjectsScreen extends StatefulWidget {
  const SpProjectsScreen({super.key, required this.api, this.crossCampus = false});
  final Api api;

  /// When true, read the cross-campus GET /projects (ODR-3 multi-campus
  /// consolidation) instead of the client-scoped GET /school/projects.
  final bool crossCampus;

  @override
  State<SpProjectsScreen> createState() => _SpProjectsScreenState();
}

class _SpProjectsScreenState extends State<SpProjectsScreen> {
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
      final r = widget.crossCampus
          ? await widget.api.listProjects()
          : await widget.api.schoolProjects();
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
            'LIVE from GET /school/projects — this campus\u2019s design templates '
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
            emptyTitle: 'No projects for this campus',
            emptySub: 'No design templates (master designs) are attached to '
                'this campus yet.',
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

/// Honest blocked-state screen: a screen with NO confirmed client-scoped
/// endpoint / permission for the super_principal role. The reason dialog names
/// the missing endpoint / rule (never a fake success, never a dead button).
class SpBlockedScreen extends StatelessWidget {
  const SpBlockedScreen({super.key, required this.title, required this.reason});
  final String title;
  final String reason;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        SectionHead(title,
            marginTop: 8,
            trailing: const StatusChip('Blocked', tone: PillTone.warn, dot: true)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(20),
          children: [
            Container(
              width: 64,
              height: 64,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(18),
              ),
              child: Icon(Icons.lock_outline,
                  color: cs.onSurfaceVariant, size: 32),
            ),
            const SizedBox(height: 16),
            Text('$title is not available for the Super Principal.',
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            const SizedBox(height: 8),
            Text(reason,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: PrButton(
                'Why is this blocked?',
                icon: Icons.info_outline,
                outlined: true,
                onTap: () => showBlockedDialog(context, title, reason),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
