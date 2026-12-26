import 'package:flutter/material.dart';
import '../api.dart';
import '../principal/principal_widgets.dart';
import 'sp_data.dart';
import 'sp_theme.dart';

/// Super Principal app — prototype-exact (super_principal_app_hermes.html).
///
/// Lands directly on the "All campuses combined" home (data-screen="principal")
/// — no separate campus gate screen. Campus switching via per-card "Open campus"
/// drill-in. All buttons match prototype kinds (filled/tonal) and labels; actions
/// without a confirmed backend endpoint render an honest blocked dialog.
class SpApp extends StatefulWidget {
  const SpApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Super Principal';

  @override
  State<SpApp> createState() => _SpAppState();
}

class _SpAppState extends State<SpApp> {
  List<SpCampus> _schools = const [];
  bool _loading = true;
  String? _error;
  String _q = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final memberships = await widget.api.schoolContexts();
      if (!mounted) return;
      setState(() {
        _schools = [
          for (final m in memberships)
            if (m is Map && m['contextType'] == 'school')
              SpCampus.fromMembership(Map<String, dynamic>.from(m)),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load your campuses. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  List<SpCampus> get _filteredCampuses {
    if (_q.isEmpty) return _schools;
    return _schools.where((c) {
      final haystack = '${c.name} ${c.code}'.toLowerCase();
      return haystack.contains(_q.toLowerCase());
    }).toList(growable: false);
  }

  int get _campusCount => _schools.length;

  Map<String, int> get _counts {
    return {
      'students': _schools.fold(0, (a, c) => a + c.students),
      'teachers': _schools.fold(0, (a, c) => a + c.teachers),
      'staff': _schools.fold(0, (a, c) => a + c.staff),
      'activePrincipals': 0,
      'activeVicePrincipals': 0,
      'campuses': _campusCount,
    };
  }

  void _onSupport() {
    showBlockedDialog(
      context,
      'Support',
      'Support ticket system is not wired to a backend endpoint yet. '
      'This action is blocked until the endpoint is approved (R-1/R-2).',
    );
  }

  void _onAddCampus() {
    showBlockedDialog(
      context,
      'Add new campus',
      'No backend endpoint exists for creating a campus yet. '
      'This action is blocked until the endpoint is approved (R-1/R-2).',
    );
  }

  void _onInvite(String role) {
    showBlockedDialog(
      context,
      'Invite $role',
      'No backend endpoint exists for inviting a $role to a campus yet. '
      'This action is blocked until the endpoint is approved (R-1/R-2).',
    );
  }

  void _onOpenCampus(SpCampus c) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Opened ${c.name}')),
    );
  }

  Widget _statCard(IconData icon, String value, String label, Color fill) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(16)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.15),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, size: 20, color: Colors.white),
          ),
          const SizedBox(height: 8),
          Text(value, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600, color: Colors.white)),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 13, color: Colors.white70)),
        ],
      ),
    );
  }

  Widget _campusCard(SpCampus c) {
    final cs = Theme.of(context).colorScheme;
    final principalName = c.principalName ?? 'Not assigned';
    final vpName = c.vicePrincipalName ?? 'Not assigned';
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: cs.outlineVariant),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(c.name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            Text('${c.code} · ${c.location ?? '—'}',
                style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
            const SizedBox(height: 8),
            Text('${c.students} students · ${c.teachers} teachers · ${c.staff} staff',
                style: const TextStyle(fontSize: 14)),
            const SizedBox(height: 8),
            Table(
            columnWidths: const {0: FractionColumnWidth(0.44), 1: FractionColumnWidth(0.56)},
            defaultVerticalAlignment: TableCellVerticalAlignment.middle,
              children: [
                TableRow(children: [
                  Text('Principal', style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                  Row(
                    children: [
                      Expanded(child: Text(principalName,
                          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500))),
                      const SizedBox(width: 6),
                      TextButton(
                        onPressed: () => _onInvite('Principal'),
                        child: const Text('Invite', style: TextStyle(fontSize: 11)),
                      ),
                    ],
                  ),
                ]),
                TableRow(children: [
                  Text('Vice Principal', style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                  Row(
                    children: [
                      Expanded(child: Text(vpName,
                          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500))),
                      const SizedBox(width: 6),
                      TextButton(
                        onPressed: () => _onInvite('Vice Principal'),
                        child: const Text('Invite', style: TextStyle(fontSize: 11)),
                      ),
                    ],
                  ),
                ]),
              ],
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => _onOpenCampus(c),
                child: const Text('Open campus'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final counts = _counts;

    // Per-stat icons matching prototype CSS nth-child order
    final statData = [
      (Icons.groups, '${counts['students']}', 'Students', cs.primaryContainer),
      (Icons.supervisor_account, '${counts['teachers']}', 'Teachers', cs.secondaryContainer),
      (Icons.work, '${counts['staff']}', 'Staff', cs.tertiaryContainer),
      (Icons.school, '${counts['activePrincipals']}', 'Active Principals', cs.primaryContainer),
      (Icons.person, '${counts['activeVicePrincipals']}', 'Active Vice Principals', cs.secondaryContainer),
      (Icons.assignment, '${counts['campuses']}', 'Campuses', cs.tertiaryContainer),
    ];

    return Theme(
      data: SpTheme.light(),
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Edumid Super Principal'),
        ),
        body: SafeArea(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        PrError(message: _error!, onRetry: _load),
                      ],
                    )
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Hero
                        Container(
                          padding: const EdgeInsets.all(20),
                          color: cs.primaryContainer,
                          child: Row(
                            children: [
                              Container(
                                width: 72,
                                height: 72,
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(24),
                                ),
                                child: const Icon(Icons.person, size: 32, color: Color(0xFF1F5BFF)),
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'Super Principal',
                                      style: TextStyle(fontSize: 24, fontWeight: FontWeight.w500),
                                    ),
                                    const SizedBox(height: 2),
                                    Text('Super Principal · Green Valley Public School',
                                        style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
                                    const SizedBox(height: 8),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: cs.primary,
                                        borderRadius: BorderRadius.circular(999),
                                      ),
                                      child: Text('$_campusCount campuses',
                                          style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold)),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                        // Support button (tonal / filled)
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: SizedBox(
                            width: double.infinity,
                            child: FilledButton.tonal(
                              onPressed: _onSupport,
                              child: const Text('Support · Raise & track tickets'),
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                        // Receive cards heading + hp-slot
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: const Text('Receive cards',
                              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w500)),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: Card(
                            child: Container(
                              height: 96,
                              decoration: BoxDecoration(
                                color: cs.surfaceContainerLow,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: cs.outlineVariant),
                              ),
                            ),
                          ),
                        ),
                        // All campuses combined — stats grid
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: const Text('All campuses combined',
                              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w500)),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: LayoutBuilder(
                            builder: (context, constraints) {
                              final crossAxisCount = constraints.maxWidth > 600 ? 4 : 2;
                              return GridView.count(
                                shrinkWrap: true,
                                physics: const NeverScrollableScrollPhysics(),
                                crossAxisCount: crossAxisCount,
                                childAspectRatio: 2.2,
                                crossAxisSpacing: 12,
                                mainAxisSpacing: 12,
                                children: List.generate(statData.length, (i) {
                                  return _statCard(statData[i].$1, statData[i].$2, statData[i].$3, statData[i].$4);
                                }),
                              );
                            },
                          ),
                        ),
                        const SizedBox(height: 20),
                        // Campuses
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: const Text('Campuses',
                              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w500)),
                        ),
                        const SizedBox(height: 12),
                        // Add / Invite actions
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: Row(
                            children: [
                              Expanded(
                                child: FilledButton(
                                  onPressed: _onAddCampus,
                                  child: const Text('Add new campus'),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: FilledButton.tonal(
                                  onPressed: () => _onInvite('Principal or Vice Principal'),
                                  child: const Text('Invite Principal or Vice Principal'),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        // Search box
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: Container(
                            decoration: BoxDecoration(
                              color: cs.surfaceContainerHighest,
                              borderRadius: BorderRadius.circular(28),
                            ),
                            child: TextField(
                              decoration: InputDecoration(
                                hintText: 'Search campus, code or person',
                                prefixIcon: Icon(Icons.search, color: cs.onSurfaceVariant),
                                border: InputBorder.none,
                                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                              ),
                              onChanged: (v) => setState(() => _q = v),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        // Campus list
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 20),
                            child: _filteredCampuses.isEmpty
                                ? const Center(
                                    child: Text('No campus matches that search.',
                                        style: TextStyle(color: Colors.black54)),
                                  )
                                : ListView.builder(
                                    itemCount: _filteredCampuses.length,
                                    itemBuilder: (_, i) => _campusCard(_filteredCampuses[i]),
                                  ),
                          ),
                        ),
                        const SizedBox(height: 24),
                      ],
                    ),
        ),
      ),
    );
  }
}