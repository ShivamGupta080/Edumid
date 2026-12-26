import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'package:edumid_app/sp/sp_live.dart';
import '../sp/sp_theme.dart';

/// Material You School Owner app.
///
/// A school-selection gate (GET /auth/contexts) opens first; after a school is
/// chosen the app shows the prototype's single principal screen
/// (data-screen="principal") — hero, mine section, support button, stats grid,
/// campus list, add/invite buttons, and search. No OW screen numbers, no
/// multi-screen navigation after the gate. All data is live from the API.
class OwnerApp extends StatefulWidget {
  const OwnerApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'School Owner';

  @override
  State<OwnerApp> createState() => _OwnerAppState();
}

class _OwnerAppState extends State<OwnerApp> {
  List<SpCampus> _schools = const [];
  bool _loading = true;
  String? _error;
  SpCampus? _selectedSchool;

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
        _error = 'Could not load your schools. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  void _confirm(SpCampus school) => setState(() => _selectedSchool = school);

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: SpTheme.light(),
      child: _loading
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : _error != null
              ? ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    PrError(message: _error!, onRetry: _load),
                  ],
                )
              : _selectedSchool == null
                  ? _SchoolGate(
                      schools: _schools,
                      onConfirm: _confirm,
                    )
                  : _PrincipalScreen(
                      api: widget.api,
                      school: _selectedSchool!,
                      campuses: _schools,
                    ),
    );
  }
}

/// School-selection gate for the Owner app (GET /auth/contexts).
class _SchoolGate extends StatelessWidget {
  const _SchoolGate({
    required this.schools,
    required this.onConfirm,
  });
  final List<SpCampus> schools;
  final void Function(SpCampus school) onConfirm;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('School Owner · Select school')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Pick the school to manage. The Owner view then shows the full '
            'Owner UI for that school.',
            style: theme.textTheme.bodyMedium,
          ),
          const SizedBox(height: 12),
          for (final s in schools)
            _schoolCard(context, s.campusId, s.name, s.code),
          const SizedBox(height: 16),
        ],
      ),
    );
  }

  Widget _schoolCard(BuildContext context, String id, String name, String code) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: scheme.outlineVariant, width: 1),
      ),
      child: ListTile(
        leading: const Icon(Icons.school, color: Colors.blueAccent),
        title: Text(name),
        subtitle: Text(code),
        onTap: () {
          final s = schools.firstWhere((c) => c.campusId == id);
          onConfirm(s);
        },
      ),
    );
  }

}

/// The single principal screen (data-screen="principal") — hero, mine section,
/// support button, stats grid, campus list, add/invite buttons, and search.
/// All data is live from the API; no sample data, no fake success.
class _PrincipalScreen extends StatefulWidget {
  const _PrincipalScreen({
    required this.api,
    required this.school,
    required this.campuses,
  });
  final Api api;
  final SpCampus school;
  final List<SpCampus> campuses;

  @override
  State<_PrincipalScreen> createState() => _PrincipalScreenState();
}

class _PrincipalScreenState extends State<_PrincipalScreen> {
  Map<String, dynamic>? _profile;
  Map<String, dynamic>? _overview;
  List<dynamic> _teachers = const [];
  bool _loading = true;
  String? _error;
  String _q = '';
  String? _editProfileError;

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
    Map<String, dynamic>? profile;
    Map<String, dynamic>? overview;
    List<dynamic> teachers = const [];
    String? err;
    try {
      profile = await widget.api.schoolProfile();
    } catch (_) {
      err = 'Could not load your profile.';
    }
    try {
      overview = await widget.api.schoolOverview();
    } catch (_) {}
    try {
      teachers = await widget.api.schoolTeachers();
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _profile = profile;
      _overview = overview;
      _teachers = teachers;
      _loading = false;
      _error = err;
    });
  }

  String get _userName => '${_profile?['fullName'] ?? 'School Owner'}';

  String get _schoolName =>
      '${_profile?['schoolName'] ?? widget.school.name}';

  int get _campusCount => widget.campuses.length;

  Map<String, dynamic> get _counts {
    final counts = (_overview?['counts'] as Map?) ?? const {};
    return <String, dynamic>{
      'students': '${counts['students'] ?? 0}',
      'teachers': '${_teachers.length}',
      'staff': '${counts['staff'] ?? 0}',
    };
  }

  List<SpCampus> get _filteredCampuses {
    if (_q.isEmpty) return widget.campuses;
    return widget.campuses.where((c) {
      final haystack = '${c.name} ${c.code}'.toLowerCase();
      return haystack.contains(_q.toLowerCase());
    }).toList(growable: false);
  }

  Future<void> _editProfile() async {
    final controller = TextEditingController(text: '${_profile?['fullName'] ?? ''}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit profile'),
        content: TextField(
          controller: controller,
          decoration: const InputDecoration(
            labelText: 'Display name',
            helperText: 'Your name as shown across the app',
          ),
          autofocus: true,
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (ok != true) return;
    final name = controller.text.trim();
    if (name.isEmpty) {
      setState(() => _editProfileError = 'Name cannot be empty.');
      return;
    }
    setState(() => _editProfileError = null);
    try {
      final err = await widget.api.updateProfile(name);
      if (!mounted) return;
      if (err == null) {
        await _load();
      } else {
        setState(() => _editProfileError = err);
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _editProfileError = 'Profile update failed: $e');
    }
  }

  void _onInviteSP() {
    showBlockedDialog(
      context,
      'Replace Super Principal',
      'No backend endpoint exists for appointing or replacing a Super Principal yet. '
      'This action is blocked until the endpoint is approved (R-1/R-2).',
    );
  }

  void _onInvite(String campusId, String role) {
    showBlockedDialog(
      context,
      'Invite $role',
      'No backend endpoint exists for inviting a $role to a campus yet. '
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

  void _onOpenCampus(SpCampus c) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'Opened ${c.name} — single principal screen (no separate campus screen).',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final counts = _counts;
    final profile = _profile;

    return Scaffold(
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    PrError(message: _error!, onRetry: _load),
                  ],
                )
              : ListView(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                  children: [
                // Hero
                HeroCard(
                  name: _userName,
                  subtitle: 'Owner / Manager · $_schoolName',
                  tag: '$_campusCount campuses',
                ),
                const SizedBox(height: 16),
                // Mine section — My profile + Super Principal
                SectionHead('My profile'),
                const SizedBox(height: 8),
                SectionCard(
                  flat: false,
                  padding: const EdgeInsets.all(16),
                  radius: 16,
                  children: [
                    PrKvTable(rows: [
                      MapEntry('Name', '${profile?['fullName'] ?? 'Not added'}'),
                      MapEntry('Role', 'School Owner / Manager'),
                      MapEntry('Mobile', '${profile?['phone'] ?? 'Not added'}'),
                      MapEntry('Email', '${profile?['email'] ?? 'Not added'}'),
                    ]),
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      child: PrButton(
                        'Edit profile',
                        icon: Icons.edit_outlined,
                        onTap: _editProfile,
                        block: true,
                      ),
                    ),
                    if (_editProfileError != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        _editProfileError!,
                        style: TextStyle(color: cs.error, fontSize: M3Type.small),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 16),
                SectionHead('Super Principal'),
                const SizedBox(height: 8),
                SectionCard(
                  flat: false,
                  padding: const EdgeInsets.all(16),
                  radius: 16,
                  children: [
                    const Text(
                      'Not assigned',
                      style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      '— · oversees all campuses',
                      style: TextStyle(
                        fontSize: M3Type.listSub,
                        color: Colors.black54,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: PrButton(
                            'Invite',
                            icon: Icons.person_add,
                            outlined: true,
                            onTap: _onInviteSP,
                            block: true,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: PrButton(
                            'Replace Super Principal',
                            icon: Icons.person_outline,
                            outlined: true,
                            onTap: _onInviteSP,
                            block: true,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 24),
                // Support button
                SizedBox(
                  width: double.infinity,
                  child: PrButton(
                    'Support · Raise & track tickets',
                    icon: Icons.headset_outlined,
                    onTap: () => showBlockedDialog(
                      context,
                      'Support',
                      'Support / ticket tracking is not wired to a backend endpoint yet.',
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                // Receive cards
                SectionHead('Receive cards'),
                const SizedBox(height: 8),
                SectionCard(
                  flat: true,
                  children: [
                    Container(
                      height: 96,
                      decoration: BoxDecoration(
                        color: cs.surfaceContainerLow,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: cs.outlineVariant),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 24),
                // All campuses combined — stats grid
                SectionHead('All campuses combined'),
                const SizedBox(height: 8),
                StatGrid(
                  cards: [
                    StatCard(
                      icon: Icons.people_outline,
                      value: '${counts['students']}',
                      label: 'Students',
                      tone: 0,
                    ),
                    StatCard(
                      icon: Icons.school_outlined,
                      value: '${counts['teachers']}',
                      label: 'Teachers',
                      tone: 1,
                    ),
                    StatCard(
                      icon: Icons.work_outline,
                      value: '${counts['staff']}',
                      label: 'Staff',
                      tone: 2,
                    ),
                    StatCard(
                      icon: Icons.person_outline,
                      value: '—',
                      label: 'Active Principals',
                      tone: 3,
                    ),
                    StatCard(
                      icon: Icons.person_outline,
                      value: '—',
                      label: 'Active Vice Principals',
                      tone: 0,
                    ),
                    StatCard(
                      icon: Icons.apartment_outlined,
                      value: '$_campusCount',
                      label: 'Campuses',
                      tone: 1,
                    ),
                  ],
                ),
                const SizedBox(height: 24),
                // Campuses
                SectionHead('Campuses'),
                const SizedBox(height: 8),
                // Add / Invite buttons
                Row(
                  children: [
                    Expanded(
                      child: PrButton(
                        'Add new campus',
                        icon: Icons.add,
                        onTap: _onAddCampus,
                        block: true,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: PrButton(
                        'Invite Principal or Vice Principal',
                        icon: Icons.person_add_outlined,
                        onTap: () => showBlockedDialog(
                          context,
                          'Invite Principal or Vice Principal',
                          'No backend endpoint exists for inviting a Principal or Vice Principal yet.',
                        ),
                        block: true,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                // Search box
                TextField(
                  decoration: const InputDecoration(
                    prefixIcon: Icon(Icons.search),
                    hintText: 'Search campus, code or person',
                  ),
                  onChanged: (v) => setState(() => _q = v),
                ),
                const SizedBox(height: 12),
                // Campus list
                if (_filteredCampuses.isEmpty)
                  PrEmpty(
                    icon: Icons.apartment_outlined,
                    title: 'No campuses match',
                    sub: 'Try a different search term.',
                  )
                else
                  ..._filteredCampuses.map((c) => _campusCard(c, counts)),
                const SizedBox(height: 24),
              ],
            ),
    );
  }

  Widget _campusCard(SpCampus c, Map<String, dynamic> counts) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      radius: 16,
      children: [
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    c.name,
                    style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${c.code} · —',
                    style: TextStyle(
                      fontSize: M3Type.listSub,
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            PrButton(
              'Open campus',
              icon: Icons.open_in_new,
              onTap: () => _onOpenCampus(c),
              small: true,
              block: false,
            ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          '${counts['students']} students · ${counts['teachers']} teachers · ${counts['staff']} staff',
          style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 8),
        PrKvTable(rows: [
          MapEntry('Principal', 'Not assigned'),
          MapEntry('Vice Principal', 'Not assigned'),
        ]),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: PrButton(
                'Invite',
                icon: Icons.person_add,
                outlined: true,
                onTap: () => _onInvite(c.campusId, 'Principal'),
                block: true,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: PrButton(
                'Replace',
                icon: Icons.person_outline,
                outlined: true,
                onTap: () => _onInvite(c.campusId, 'Principal'),
                block: true,
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            Expanded(
              child: PrButton(
                'Invite',
                icon: Icons.person_add,
                outlined: true,
                onTap: () => _onInvite(c.campusId, 'Vice Principal'),
                block: true,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: PrButton(
                'Replace',
                icon: Icons.person_outline,
                outlined: true,
                onTap: () => _onInvite(c.campusId, 'Vice Principal'),
                block: true,
              ),
            ),
          ],
        ),
      ],
    );
  }
}
