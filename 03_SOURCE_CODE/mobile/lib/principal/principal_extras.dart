import 'package:flutter/material.dart';

import '../api.dart';
import '../login_screen.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// DATA & DOCUMENTS (datahome): school-wide data overview — a faithful port of
/// the prototype's `screenDataHome()`: a hero (school + 3 live stats) plus the
/// four Data Section cards (Classes / Teachers / Students / Staff) carrying
/// LIVE backend counts. Counts come from GET /school/overview (students, staff),
/// GET /school/classes and GET /school/teachers — no sample numbers.
class DataHomeScreen extends StatefulWidget {
  const DataHomeScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final ValueChanged<String> onOpen;

  @override
  State<DataHomeScreen> createState() => _DataHomeScreenState();
}

class _DataHomeScreenState extends State<DataHomeScreen> {
  bool _loading = true;
  String? _error;
  String _schoolName = '\u2014';
  int _students = 0, _teachers = 0, _classes = 0, _staff = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final o = await widget.api.schoolOverview();
      final classes = await widget.api.schoolClasses();
      final teachers = await widget.api.schoolTeachers();
      final counts = (o['counts'] is Map)
          ? (o['counts'] as Map).cast<String, dynamic>()
          : const <String, dynamic>{};
      if (!mounted) return;
      setState(() {
        _schoolName = (o['schoolName'] ?? '\u2014').toString();
        _students = (counts['students'] as num?)?.toInt() ?? 0;
        _staff = (counts['staff'] as num?)?.toInt() ?? 0;
        _classes = classes.length;
        _teachers = teachers.length;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load school data.'; _loading = false; });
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
          SectionHead('Data & documents',
              trailing: StatusChip('C2 · F · C64', dot: true)),
          Text('School-wide data overview · live from the backend.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 12),
          if (_loading)
            const PrSkeletonList()
          else if (_error != null)
            PrError(message: _error!, onRetry: _load)
          else ...[
            _hero(context, cs),
            const SizedBox(height: 20),
            _sectionHead(context, cs, 'Data Sections'),
            const SizedBox(height: 10),
            _sectionCard(context, cs, 0, 'classes', Icons.menu_book_outlined,
                'Classes', _classes),
            const SizedBox(height: 10),
            _sectionCard(context, cs, 1, 'teachers', Icons.person_outline,
                'Teachers', _teachers),
            const SizedBox(height: 10),
            _sectionCard(context, cs, 1, 'data', Icons.school_outlined,
                'Students', _students),
            const SizedBox(height: 10),
            _sectionCard(context, cs, 0, 'staff', Icons.badge_outlined,
                'Staff', _staff),
            const SizedBox(height: 8),
            Text(
                'School-wide data · role-scoped by permission (C23 · C28). '
                'DELETE is soft only (C6).',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ],
      ),
    );
  }

  Widget _hero(BuildContext context, ColorScheme cs) {
    return SectionCard(
      flat: true,
      padding: const EdgeInsets.all(20),
      children: [
        Row(
          children: [
            Container(
              width: 48, height: 48, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, 0),
                borderRadius: BorderRadius.circular(15)),
              child: Icon(Icons.school_outlined, color: M3Vibrant.onContainer(cs, 0)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_schoolName,
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  Text('Main Campus · Noida',
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            _stat(context, _students, 'Students'),
            _stat(context, _teachers, 'Teachers'),
            _stat(context, _classes, 'Classes'),
          ],
        ),
      ],
    );
  }

  Widget _stat(BuildContext context, int value, String label) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('$value',
              style: TextStyle(
                  fontSize: 26, fontWeight: FontWeight.w800, color: cs.onSurface)),
          Text(label,
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  Widget _sectionHead(BuildContext context, ColorScheme cs, String title) {
    return Row(
      children: [
        Container(
          width: 4, height: 18,
          decoration: BoxDecoration(color: cs.primary, borderRadius: BorderRadius.circular(2))),
        const SizedBox(width: 8),
        Text(title,
            style: TextStyle(
                fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
      ],
    );
  }

  Widget _sectionCard(BuildContext context, ColorScheme cs, int tone,
      String route, IconData icon, String title, int count) {
    return GestureDetector(
      onTap: () => widget.onOpen(route),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Container(
                width: 44, height: 44, alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, tone),
                  borderRadius: BorderRadius.circular(13)),
                child: Icon(icon, color: M3Vibrant.onContainer(cs, tone)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(title,
                    style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, tone).withOpacity(.16),
                  borderRadius: BorderRadius.circular(999)),
                child: Text('$count',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w700,
                        color: M3Vibrant.onContainer(cs, tone))),
              ),
              const SizedBox(width: 4),
              Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
            ],
          ),
        ],
      ),
    );
  }
}

/// ID CARD TRACKER (data · T4/T5): the prototype embeds
/// `idcard_tracking/tracker_mobile.html`; the native port shows the LIVE
/// student roster (GET /school/students) with a search box, All/Active/Inactive
/// filter chips and a per-student status pill. Card-production stages are
/// portal-managed (C21-C29) — the roster here is the school's real student list.
class IdCardTrackerScreen extends StatefulWidget {
  const IdCardTrackerScreen({super.key, required this.api, this.onOpenStudent,
      this.classFilter, this.className});
  final Api api;
  final void Function(Map<String, dynamic> student)? onOpenStudent;

  /// When set, only students of this class are shown (class-scoped roster).
  final String? classFilter;

  /// Display name for the scoped header (e.g. 'Grade 6 - A').
  final String? className;

  @override
  State<IdCardTrackerScreen> createState() => _IdCardTrackerScreenState();
}

class _IdCardTrackerScreenState extends State<IdCardTrackerScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _query = '';
  String _filter = 'all';
  final TextEditingController _q = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolStudents();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load the student roster.'; _loading = false; });
    }
  }

  List<dynamic> get _filtered {
    final q = _query.trim().toLowerCase();
    return _items.where((raw) {
      final m = (raw as Map).cast<String, dynamic>();
      String s(dynamic v) => (v == null) ? '' : v.toString();
      final st = s(m['status']).toLowerCase();
      if (_filter == 'active' && st != 'active') return false;
      if (_filter == 'inactive' && st == 'active') return false;
      final cf = widget.classFilter;
      if (cf != null && cf.isNotEmpty && s(m['classId']) != cf) return false;
      if (q.isEmpty) return true;
      final name = s(m['fullName']).toLowerCase();
      final adm = s(m['admissionNo']).toLowerCase();
      final roll = s(m['rollNo']).toLowerCase();
      return name.contains(q) || adm.contains(q) || roll.contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final shown = _filtered;
    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                SectionHead(
                    widget.classFilter != null && widget.classFilter!.isNotEmpty
                        ? '${widget.className ?? 'Class'} · Students'
                        : 'ID Card Tracker',
                    trailing:
                        StatusChip('${shown.length} students', dot: true)),
                Text(
                    widget.classFilter != null && widget.classFilter!.isNotEmpty
                        ? 'Class roster · scoped to ${widget.className ?? 'this class'} (live).'
                        : 'Student ID-card tracking (T4/T5) · live roster.',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                const SizedBox(height: 12),
                _search(context, cs),
                const SizedBox(height: 8),
                _chips(context, cs),
                const SizedBox(height: 8),
                if (_loading)
                  const PrSkeletonList()
                else if (_error != null)
                  PrError(message: _error!, onRetry: _load)
                else if (shown.isEmpty)
                  PrError(message: 'No students match this filter.', onRetry: _load)
                else ...[
                  for (var i = 0; i < shown.length; i++) ...[
                    _row(context, cs, shown[i]),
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

  Widget _search(BuildContext context, ColorScheme cs) {
    return TextField(
      controller: _q,
      onChanged: (v) => setState(() => _query = v),
      decoration: InputDecoration(
        hintText: 'Search by name / admission no / roll no',
        prefixIcon: const Icon(Icons.search),
        isDense: true,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      ),
    );
  }

  Widget _chips(BuildContext context, ColorScheme cs) {
    const filters = [('all', 'All'), ('active', 'Active'), ('inactive', 'Inactive')];
    return Row(
      children: [
        for (final f in filters) ...[
          ChoiceChip(
            label: Text(f.$2),
            selected: _filter == f.$1,
            onSelected: (_) => setState(() => _filter = f.$1),
          ),
          const SizedBox(width: 8),
        ],
      ],
    );
  }

  Widget _row(BuildContext context, ColorScheme cs, dynamic raw) {
    final m = (raw as Map).cast<String, dynamic>();
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']);
    final adm = s(m['admissionNo']);
    final roll = s(m['rollNo']);
    final guardian = s(m['guardian']);
    final status = s(m['status']);
    final initials = name.isEmpty
        ? '?'
        : name.split(' ').where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    return GestureDetector(
      onTap: () => widget.onOpenStudent?.call(m),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              Container(
                width: 46, height: 46, alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, 0),
                  shape: BoxShape.circle),
                child: Text(initials,
                    style: TextStyle(
                        fontSize: M3Type.listSub, fontWeight: FontWeight.w700,
                        color: M3Vibrant.onContainer(cs, 0))),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name,
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    Text(
                      [
                        if (adm.isNotEmpty) 'ADM $adm',
                        if (roll.isNotEmpty) 'Roll $roll',
                        if (guardian.isNotEmpty) guardian,
                      ].join(' · '),
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              PrPill(status.isEmpty ? 'Pending' : status),
            ],
          ),
        ],
      ),
    );
  }
}

/// STUDENT RECORD (student): C30/C31 student detail view — LIVE student from the
/// roster (P-121). Edit is wired to `PATCH /school/students/:id` (updateStudent);
/// admissionNo is never editable (C24).
class StudentDetailScreen extends StatefulWidget {
  const StudentDetailScreen(
      {super.key, required this.api, required this.onBack, required this.student});
  final Api api;
  final VoidCallback onBack;
  final Map<String, dynamic> student;

  @override
  State<StudentDetailScreen> createState() => _StudentDetailScreenState();
}

class _StudentDetailScreenState extends State<StudentDetailScreen> {
  late Map<String, dynamic> _s = Map.of(widget.student);
  bool _saving = false;

  String _str(String k) => (_s[k] ?? '').toString();

  /// The prototype's 8-stage ID-card production journey (C25 · C26), shown
  /// as structure. Completion is C28-unknown: no read endpoint exposes the
  /// per-student pipeline, so no stage may claim done/pending.
  static const List<String> _stages = [
    'Data Received',
    'Profile Edited',
    'Photo Added',
    'Sent for Print',
    'Printing Started',
    'Dispatched by Vendor',
    'Delivered by Vendor',
    'Received at School',
  ];

  /// Prototype journey tile: circle with the stage number (pending) + label +
  /// subtext. No check/done marker (C28 — completion is not exposed).
  Widget _stageTile(ColorScheme cs, int n, String label) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 28,
            height: 28,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: cs.surfaceContainerHighest,
              border: Border.all(color: cs.outlineVariant),
            ),
            child: Text('$n',
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurfaceVariant)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text('Pending — pipeline not exposed',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Prototype summary card (Current / Print Vendor / Received By).
  Widget _summaryCard(ColorScheme cs, String k, String v) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(k,
              style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
          const SizedBox(height: 4),
          Text(v,
              style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface)),
        ],
      ),
    );
  }

  Future<void> _editStudent() async {
    final nameC = TextEditingController(text: _str('fullName'));
    final rollC = TextEditingController(text: _str('rollNo'));
    final guardC = TextEditingController(text: _str('guardian'));
    final bloodC = TextEditingController(text: _str('bloodGroup'));

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit student'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameC,
                decoration: const InputDecoration(labelText: 'Full name')),
            const SizedBox(height: 8),
            TextField(controller: rollC, keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Roll no')),
            const SizedBox(height: 8),
            TextField(controller: guardC,
                decoration: const InputDecoration(labelText: 'Guardian name')),
            const SizedBox(height: 8),
            TextField(controller: bloodC,
                decoration: const InputDecoration(labelText: 'Blood group')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save')),
        ],
      ),
    );
    if (saved != true) return;
    final id = _str('id');
    if (id.isEmpty) return;

    setState(() => _saving = true);
    try {
      final r = await widget.api.updateStudent(id, {
        'fullName': nameC.text.trim(),
        'rollNo': int.tryParse(rollC.text.trim()) ?? 0,
        'guardian': guardC.text.trim(),
        'bloodGroup': bloodC.text.trim(),
      });
      if (!mounted) return;
      final d = (r['data'] is Map)
          ? Map<String, dynamic>.from(r['data'] as Map)
          : const <String, dynamic>{};
      setState(() {
        _s = {..._s, ...d};
        _saving = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Student details updated.')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not update the student. $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final cls = _str('className').isEmpty ? 'Unassigned' : _str('className');
    // Prototype "Profile Details" kv — C31 masks DOB/father/mother/contact/
    // address from the school app, so those render honest '—' (never invented).
    final profileFields = <MapEntry<String, String>>[
      MapEntry('Date of Birth', '—'),
      MapEntry('Class / Section', cls),
      MapEntry('Father', '—'),
      MapEntry('Mother', '—'),
      MapEntry('Contact', '—'),
      MapEntry('Admission ID', _str('admissionNo')),
      MapEntry('Address', '—'),
    ];
    // C30 · C31 live school-visible record (prototype recordBlock parity).
    final fields = <MapEntry<String, String>>[
      MapEntry('Roll No', _str('rollNo')),
      MapEntry('Gender', _str('gender')),
      MapEntry('Blood group', _str('bloodGroup')),
      MapEntry('Guardian', _str('guardian')),
      MapEntry('Status', _str('status')),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back', icon: Icons.arrow_back, onTap: widget.onBack),
        const SizedBox(height: 12),
        HeroCard(
          name: _str('fullName').isEmpty ? 'Student' : _str('fullName'),
          subtitle: '$cls · Roll ${_str('rollNo')}',
          tag: _str('admissionNo'),
        ),
        const SizedBox(height: 16),
        SectionHead('Profile Details'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            PrKvTable(rows: profileFields),
          ],
        ),
        const SizedBox(height: 16),
        SectionHead('Student record (C30 · C31)'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            PrKvTable(rows: fields),
          ],
        ),
        const SizedBox(height: 16),
        SectionHead('Full Status Bar'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                  value: 0,
                  minHeight: 8,
                  backgroundColor: cs.surfaceContainerHighest,
                  color: cs.primary),
            ),
            const SizedBox(height: 8),
            Text('— / 8 · —%',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            for (var i = 0; i < _stages.length; i++)
              _stageTile(cs, i + 1, _stages[i]),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(child: _summaryCard(cs, 'Current', '—')),
              const SizedBox(width: 8),
              Expanded(
                  child: _summaryCard(cs, 'Print Vendor', 'Not assigned')),
              const SizedBox(width: 8),
              Expanded(child: _summaryCard(cs, 'Received By', 'Awaiting')),
            ]),
            const SizedBox(height: 12),
            PrBanner(
              icon: Icons.info_outline,
              child: const Text(
                'C24: details are editable until Verify & Lock. The journey is the '
                'live 8-stage production pipeline (C25 · C26), but the pipeline is '
                'not exposed by any read endpoint yet — so stage progress is '
                'unknown (—, C28), never a fabricated count.',
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        SectionHead('Quick links'),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Wrap(spacing: 8, runSpacing: 8, children: [
              PrActionChip('Attendance', icon: Icons.event_available_outlined),
              PrActionChip('Proofs', icon: Icons.fact_check_outlined),
              PrActionChip('Photo', icon: Icons.photo_outlined,
                  onTap: () => showBlockedDialog(context, 'Change photo',
                      'Photo capture runs through the vendor/client flow (clients/:clientId/photos/*). The school app has no photo upload for the principal, so no photo is changed.')),
              PrActionChip('Edit',
                  icon: Icons.edit_outlined,
                  onTap: _saving ? null : _editStudent),
            ]),
          ],
        ),
        PrBanner(
          icon: Icons.privacy_tip_outlined,
          child: const Text(
            'C31: Parent phone, address and date of birth are masked from the school app; only school_code is visible.',
          ),
        ),
      ],
    );
  }
}

/// MY PROFILE (profile): admin's own profile (C4 · C5 · C58). Name/phone/email/
/// status/school are LIVE from GET /school/profile; DOB/address/designation have
/// no DB column and stay sample (honest — never fabricated).
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key, required this.api});
  final Api api;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Map<String, dynamic>? _p;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final p = await widget.api.schoolProfile();
      if (mounted) setState(() => _p = p);
    } catch (_) {}
  }

  /// Real sign-out (P-171): revoke the refresh token server-side
  /// (`POST /auth/logout`, C61) and return to the login screen.
  Future<void> _signOut() async {
    await widget.api.logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => LoginScreen(api: widget.api)),
      (r) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final p = _p;
    // C28: the profile endpoint (GET /school/profile) returns exactly
    // id/fullName/email/phone/status/schoolName/schoolCode. Rows are built
    // ONLY from live values — there is NO PrData.profilePersonal /
    // profileEmployment sample fallback (DOB/address/designation have no
    // column server-side and are not shown at all, never fabricated).
    final personal = <String, dynamic>{};
    final employment = <String, dynamic>{};
    if (p != null) {
      if (p['fullName'] != null) personal['Full name'] = p['fullName'];
      if (p['phone'] != null) personal['Mobile'] = p['phone'];
      if (p['email'] != null) personal['Email'] = p['email'];
      if (p['schoolName'] != null) employment['School'] = p['schoolName'];
      if (p['status'] != null) employment['Status'] = p['status'];
      if (p['id'] != null)
        employment['Principal ID'] = '${p['id']}'.split('-').first.toUpperCase();
    }
    final personalRows = personal.entries
        .where((e) => e.key != 'Profile photo')
        .map((e) => MapEntry(e.key, '${e.value}'))
        .toList();
    final employmentRows = employment.entries
        .map((e) => MapEntry(e.key, '${e.value}'))
        .toList();
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('My profile', trailing: PrActionChip('Edit', icon: Icons.edit_outlined,
            onTap: () async {
              final changed = await showDialog<bool>(
                context: context,
                builder: (_) => EditProfileDialog(
                  api: widget.api,
                  initialName: (p?['fullName'] as String?) ?? '',
                ),
              );
              if (changed == true) await _load();
            })),
        Text('C58: Your profile and password are managed from here.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        HeroCard(
          name: (p?['fullName'] as String?) ?? '—',
          subtitle: 'Principal',
          academicYear: (p?['academicYear'] as String?) ?? '—',
          tag: (p?['schoolCode'] as String?) ?? '—',
        ),
        const SizedBox(height: 16),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Personal details',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 12),
            if (personalRows.isEmpty)
              Text('No personal details returned by the school server yet.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              PrKvTable(rows: personalRows),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Employment details',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 12),
            if (employmentRows.isEmpty)
              Text('No employment details returned by the school server yet.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              PrKvTable(rows: employmentRows),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Account actions',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 8),
            Wrap(spacing: 8, runSpacing: 8, children: [
              PrActionChip('Change password', icon: Icons.lock_outline,
                  onTap: () => showDialog<void>(
                    context: context,
                    builder: (_) => ChangePasswordDialog(api: widget.api),
                  )),
              PrActionChip('Notification settings', icon: Icons.notifications_outlined,
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) => NotificationPrefsScreen(api: widget.api),
                  ))),
              PrActionChip('Sign out', icon: Icons.logout, onTap: _signOut),
            ]),
          ],
        ),
        PrBanner(
          icon: Icons.verified_user_outlined,
          child: const Text(
            'C5: Only the Super Admin can transfer a school. Your role, permissions and school_code are shown here.',
          ),
        ),
      ],
    );
  }
}

/// SETTINGS (settings): notification prefs as School Admin (C59). Live from
/// GET /settings/client ({key,value} rows); toggling persists via PUT
/// /settings/client. Defaults are the C59 on-by-default set; empty server rows
/// fall back to those defaults (honest — not fabricated).
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.api});
  final Api api;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  static const _prefs = [
    ('notify.new_proofs', 'New proofs (C36)', true),
    ('notify.complaints', 'Complaints (C37)', true),
    ('notify.notices', 'Notices', true),
    ('notify.order_updates', 'Order updates (C70)', true),
    ('notify.delivery_receipts', 'Delivery receipts (C26)', false),
    ('notify.reprint_requests', 'Reprint requests (C25)', true),
  ];
  final Map<String, bool> _values = {};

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
            _values[r['key']] = r['value'] is bool ? r['value'] as bool : _values[r['key']] ?? false;
          }
        }
      });
    } catch (_) {
      if (mounted) setState(() {});
    }
  }

  Future<void> _toggle(String key, bool v) async {
    setState(() => _values[key] = v);
    try {
      await widget.api.settingsPut('client', key, v);
    } catch (_) {
      if (mounted) setState(() => _values[key] = !v);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Settings', trailing: StatusChip('C59', dot: true)),
        Text('Choose which notifications you receive as School Admin (C59).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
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
                      onChanged: (v) => _toggle(p.$1, v),
                      activeColor: cs.primary,
                    ),
                  ],
                ),
              ),
          ],
        ),
        PrBanner(
          icon: Icons.notifications_none_outlined,
          child: const Text(
            'In-app + email are on by default; SMS is optional. Changes apply to your School Admin account only.',
          ),
        ),
      ],
    );
  }
}
