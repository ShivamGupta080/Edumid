import 'dart:io';
import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';

import '../api.dart';
import '../hm_animations.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';
import 'principal_transport_flows.dart';
import 'principal_live_tracking.dart';

/// Motion parity (anim docs 31-42): the screen fades/slides in (`hmScreen`) and
/// each card springs/rises in with a stagger. Light theme uses the spring
/// entrance, dark the rise — exactly the anim-doc split.
Widget _scrEnter(Widget w) => w.hmScreen();
Widget _cardEnter(BuildContext context, Widget w, int i) =>
    Theme.of(context).brightness == Brightness.dark ? w.hmRise(i) : w.hmSpring(i);

/// Honest blocked-state dialog (P-113): a control whose backend/business rule is
/// genuinely unresolved shows a clear reason — never a fake success, never a
/// silently-dead button (§13, §19).
Future<void> _showBlocked(BuildContext context, String title, String reason) {
  return showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(reason),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Got it')),
      ],
    ),
  );
}

/// Real member detail sheet (prototype teacher/staff `View` chip): renders the
/// live directory row — `GET /school/teachers` | `/school/staff` project
/// designation / memberId / department / qualification / specialization /
/// experience / dateOfJoining / employmentType / workLocation / shift /
/// subjects / assignedClasses / bloodGroup / address / emergency contact.
/// A field the server does not return renders `—` (C28), never a sample value.
/// There is no per-member detail route in the backend, so the sheet is built
/// from the row the list already received — no invented second endpoint.
Future<void> _showMemberDetail(
    BuildContext context, Map<String, dynamic> m, String roleLabel) {
  String or(dynamic v) {
    final s = (v == null) ? '' : '$v'.trim();
    return s.isEmpty ? '—' : s;
  }

  List<String> list(dynamic v) {
    if (v is List) {
      final out = v.map((e) => '$e').where((e) => e.trim().isNotEmpty).toList();
      if (out.isNotEmpty) return out;
    }
    final s = (v == null) ? '' : '$v'.trim();
    return s.isEmpty ? const [] : [s];
  }

  final name = or(m['fullName'] == null ? '' : m['fullName']);
  final status = or(m['status'] == null ? '' : m['status']);
  final subjects = list(m['subjects']);
  final classes = list(m['assignedClasses']);
  final roleKey = (m['role'] == null) ? '' : '${m['role']}'.trim();
  final rows = <MapEntry<String, String>>[
    MapEntry('Role', roleKey.isEmpty ? roleLabel : '$roleLabel · $roleKey'),
    MapEntry('Designation', or(m['designation'])),
    MapEntry('Member ID', or(m['memberId'])),
    MapEntry('Department', or(m['department'])),
    MapEntry('Email', or(m['email'])),
    MapEntry('Mobile', or(m['phone'])),
    MapEntry('Qualification', or(m['qualification'])),
    MapEntry('Specialization', or(m['specialization'])),
    MapEntry('Experience', or(m['experience'])),
    MapEntry('Date of joining', or(m['dateOfJoining'])),
    MapEntry('Employment type', or(m['employmentType'])),
    MapEntry('Work location', or(m['workLocation'])),
    MapEntry('Shift', or(m['shift'])),
    MapEntry('Subjects', subjects.isEmpty ? '—' : subjects.join(', ')),
    MapEntry('Assigned classes', classes.isEmpty ? '—' : classes.join(', ')),
    MapEntry('Blood group', or(m['bloodGroup'])),
    MapEntry('Address', or(m['address'])),
    MapEntry('Emergency contact',
        '${or(m['emergencyContactName'])} · ${or(m['emergencyContactPhone'])}'),
  ];
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (ctx) {
      final cs = Theme.of(ctx).colorScheme;
      return DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.75,
        maxChildSize: 0.95,
        builder: (ctx, scroll) => ListView(
          controller: scroll,
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: M3Vibrant.container(cs, 0),
                  ),
                  child: Text(m3Initials(name == '—' ? '' : name),
                      style: TextStyle(
                          fontSize: M3Type.rosterName,
                          fontWeight: FontWeight.w600,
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
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                      Text('$roleLabel · $status',
                          style: TextStyle(
                              fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Close',
                  icon: const Icon(Icons.close, size: 18),
                  onPressed: () => Navigator.pop(ctx),
                ),
              ],
            ),
            const SizedBox(height: 12),
            SectionCard(
              flat: false,
              padding: const EdgeInsets.all(16),
              children: [PrKvTable(rows: rows)],
            ),
            const SizedBox(height: 10),
            Text(
              'Live fields from the school staff directory. Anything the directory does not '
              'return renders — (C28).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ],
        ),
      );
    },
  );
}

/// TEACHERS (H): `GET /school/teachers`, live-wired.
class TeachersScreen extends StatefulWidget {
  const TeachersScreen({super.key, required this.api, required this.onAdd});
  final Api api;
  final VoidCallback onAdd;

  @override
  State<TeachersScreen> createState() => _TeachersScreenState();
}

class _TeachersScreenState extends State<TeachersScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolTeachers();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load teachers.'; _loading = false; });
    }
  }

  /// Assign class (P-112) — real PATCH /school/teachers/:id/classes (set class set).
  Future<void> _assignClass(Map<String, dynamic> t) async {
    final id = '${t['id']}';
    final name = '${t['fullName'] ?? 'Teacher'}';
    try {
      final classes = await widget.api.schoolClasses();
      if (!mounted) return;
      final selected = <String>{};
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDlg) => AlertDialog(
            title: Text('Assign classes — $name'),
            content: SizedBox(
              width: double.maxFinite,
              child: classes.isEmpty
                  ? const Text('No classes yet. Create a class first.')
                  : ListView(
                      shrinkWrap: true,
                      children: [
                        for (final c in classes)
                          CheckboxListTile(
                            dense: true,
                            value: selected.contains('${(c as Map)['id']}'),
                            title: Text('${(c as Map)['name'] ?? 'Class'}'),
                            onChanged: (v) => setDlg(() {
                              if (v == true) {
                                selected.add('${(c as Map)['id']}');
                              } else {
                                selected.remove('${(c as Map)['id']}');
                              }
                            }),
                          ),
                      ],
                    ),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
              FilledButton(
                onPressed: classes.isEmpty ? null : () => Navigator.pop(ctx, true),
                child: const Text('Save'),
              ),
            ],
          ),
        ),
      );
      if (confirmed != true) return;
      await widget.api.assignTeacherClasses(id, selected.toList());
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Assigned ${selected.length} class(es) to $name.')));
      _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Could not assign classes.')));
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
          Row(
            children: [
              Expanded(
                child: SectionHead('Teachers',
                    trailing: StatusChip('${_items.length} teachers', dot: true)),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Align(
            alignment: Alignment.centerLeft,
            child: PrActionChip('Add teacher', icon: Icons.person_add_outlined, onTap: widget.onAdd),
          ),
          const SizedBox(height: 6),
          Text('GET/POST /school/teachers · assignments follow the approved permission model.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.supervisor_account_outlined,
            emptyTitle: 'No teachers yet',
            emptySub: 'Add your first faculty member.',
            emptyAction: PrButton('Add teacher', icon: Icons.person_add_outlined, onTap: widget.onAdd),
            builder: (context, items) => SectionCard(
              flat: true,
              children: [
                for (var i = 0; i < items.length; i++) ...[
                  if (i > 0) Divider(height: 1, color: cs.outlineVariant),
                  _teacherRow(context, items[i], i),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _teacherRow(BuildContext context, dynamic t, int i) {
    final cs = Theme.of(context).colorScheme;
    final m = (t as Map).cast<String, dynamic>();
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']);
    final status = s(m['status']).isEmpty ? 'Active' : s(m['status']);
    final profileLine = [
      if (s(m['designation']).isNotEmpty) s(m['designation']),
      if (s(m['memberId']).isNotEmpty) s(m['memberId']),
      if (s(m['email']).isNotEmpty) s(m['email']),
      if (s(m['phone']).isNotEmpty) s(m['phone']),
    ].join(' · ');
    final assignedClasses = (m['assignedClasses'] as List?) ?? [];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: M3Vibrant.container(cs, i),
            ),
            child: Text(m3Initials(name),
                style: TextStyle(
                    fontSize: M3Type.rosterName,
                    fontWeight: FontWeight.w600,
                    color: M3Vibrant.onContainer(cs, i))),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name,
                    style: TextStyle(
                        fontSize: M3Type.rosterName,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(
                  profileLine.isEmpty ? '—' : profileLine,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: M3Type.rosterMeta, color: cs.onSurfaceVariant),
                ),
                if (assignedClasses.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    assignedClasses.join(' · '),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                  ),
                ],
                const SizedBox(height: 4),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    StatusChip(status, dot: true),
                    PrActionChip('View', icon: Icons.visibility_outlined,
                        onTap: () => _showMemberDetail(context, m, 'Teacher')),
                    PrActionChip('Assign class', icon: Icons.school_outlined,
                        onTap: () => _assignClass(m)),
                    PrActionChip('Assign subject', icon: Icons.menu_book_outlined,
                        onTap: () => _showBlocked(context, 'Assign subject',
                            'Subject-wise assignment is not yet modeled (no subject entity). Subject assignment is pending an approved subject model.')),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// SCHOOL STAFF (I): `GET /school/staff`, live-wired.
class StaffScreen extends StatefulWidget {
  const StaffScreen({super.key, required this.api, required this.onAdd});
  final Api api;
  final VoidCallback onAdd;

  @override
  State<StaffScreen> createState() => _StaffScreenState();
}

class _StaffScreenState extends State<StaffScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolStaff();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load staff.'; _loading = false; });
    }
  }

  /// Real access governance (prototype staff `Deactivate`): POST
  /// /school/access/:id/deactivate | /activate — server-gated to the campus
  /// Principal (C66 refuses a Principal target), audited, and it revokes the
  /// target's sessions (C61). A refusal is surfaced, never claimed as success.
  Future<void> _toggleActive(Map<String, dynamic> m) async {
    final id = '${m['id']}';
    final name = '${m['fullName'] ?? 'Staff'}';
    final isActive = '${m['status'] ?? 'active'}'.toLowerCase() == 'active';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(isActive ? 'Deactivate $name?' : 'Activate $name?'),
        content: Text(isActive
            ? 'This sets the account to deactivated and revokes all active sessions immediately (C61). It is audited.'
            : 'This restores the account to active and is audited.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: Text(isActive ? 'Deactivate' : 'Activate')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      if (isActive) {
        await widget.api.deactivateUser(id, null);
      } else {
        await widget.api.activateUser(id, null);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('${isActive ? 'Deactivated' : 'Activated'} $name — server-confirmed.')));
      _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Could not ${isActive ? 'deactivate' : 'activate'} $name — the server refused (C66/C22).')));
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
          SectionHead('School staff', trailing: StatusChip('${_items.length} staff', dot: true)),
          Align(
            alignment: Alignment.centerLeft,
            child: PrActionChip('Add staff', icon: Icons.add_outlined, onTap: widget.onAdd),
          ),
          const SizedBox(height: 6),
          Text('School staff roles and channel access (C73): photographers/data collectors mobile-only.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.badge_outlined,
            emptyTitle: 'No staff yet',
            emptySub: 'Add your first staff member.',
            emptyAction: PrButton('Add staff', icon: Icons.add_outlined, onTap: widget.onAdd),
            builder: (context, items) => SectionCard(
              flat: true,
              children: [
                for (var i = 0; i < items.length; i++) ...[
                  if (i > 0) Divider(height: 1, color: cs.outlineVariant),
                  _staffRow(context, items[i], i),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _staffRow(BuildContext context, dynamic t, int i) {
    final cs = Theme.of(context).colorScheme;
    final m = (t as Map).cast<String, dynamic>();
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final name = s(m['fullName']);
    final status = s(m['status']).isEmpty ? 'Active' : s(m['status']);
    final profileLine = [
      if (s(m['role']).isNotEmpty) s(m['role']),
      if (s(m['department']).isNotEmpty) s(m['department']),
      if (s(m['memberId']).isNotEmpty) s(m['memberId']),
      if (s(m['email']).isNotEmpty) s(m['email']),
      if (s(m['phone']).isNotEmpty) s(m['phone']),
    ].join(' · ');
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: M3Vibrant.container(cs, i + 1),
            ),
            child: Text(m3Initials(name),
                style: TextStyle(
                    fontSize: M3Type.rosterName,
                    fontWeight: FontWeight.w600,
                    color: M3Vibrant.onContainer(cs, i + 1))),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name,
                    style: TextStyle(
                        fontSize: M3Type.rosterName,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(
                  profileLine.isEmpty ? '—' : profileLine,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: M3Type.rosterMeta, color: cs.onSurfaceVariant),
                ),
                const SizedBox(height: 4),
                Wrap(spacing: 6, runSpacing: 6, children: [
                  StatusChip(status, dot: true),
                  PrActionChip('View', icon: Icons.visibility_outlined,
                      onTap: () => _showMemberDetail(context, m, 'Staff')),
                  PrActionChip(
                      '${m['status'] ?? 'active'}'.toLowerCase() == 'active'
                          ? 'Deactivate'
                          : 'Activate',
                      icon: '${m['status'] ?? 'active'}'.toLowerCase() == 'active'
                          ? Icons.block_outlined
                          : Icons.check_circle_outline,
                      onTap: () => _toggleActive(m)),
                  PrActionChip('Assign role', icon: Icons.supervisor_account_outlined,
                      onTap: () => _showBlocked(context, 'Assign role',
                          'Role assignment is pending the C73 channel-access rule (owner decision). No role is changed.')),
                ]),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// CLASSES (T4/T5): `GET /school/classes`, live-wired.
class ClassesScreen extends StatefulWidget {
  const ClassesScreen(
      {super.key, required this.api, required this.onAddClass,
      this.onOpenStudents});
  final Api api;
  final VoidCallback onAddClass;

  /// Opens a class-scoped student roster; called with (classId, displayName).
  final void Function(String classId, String className)? onOpenStudents;

  @override
  State<ClassesScreen> createState() => _ClassesScreenState();
}

class _ClassesScreenState extends State<ClassesScreen> {
  List<dynamic> _items = const [];
  Map<String, dynamic> _reports = const {};
  final TextEditingController _searchCtrl = TextEditingController();
  String _query = '';
  bool _loading = true;
  String? _error;
  bool _busyProof = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolClasses();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load classes.'; _loading = false; });
      return;
    }
    // Per-class attendance + teacher mapping (GET /school/reports) — a 403 or
    // empty here must NOT blank the classes list; it only leaves attendance
    // unknown (honest '—' / Active pill).
    try {
      final rep = await widget.api.schoolReports();
      if (!mounted) return;
      setState(() => _reports = rep);
    } catch (_) {/* attendance unknown → honest */}
  }

  /// GET /id-cards/classes-pdf — class-wise proof-reading PDF of ALL classes.
  Future<void> _downloadAllProof() async {
    setState(() => _busyProof = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await widget.api.classesIdCardPdf();
      final f = File('${Directory.systemTemp.path}${Platform.pathSeparator}id-cards-all-classes.pdf');
      await f.writeAsBytes(bytes, flush: true);
      messenger.showSnackBar(SnackBar(
          content: Text(
              'Class-wise proof PDF saved (${bytes.length} bytes) → ${f.path}')));
    } catch (e) {
      messenger.showSnackBar(
          SnackBar(content: Text('Class-wise proof PDF failed: $e')));
    } finally {
      if (mounted) setState(() => _busyProof = false);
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
          SectionHead('Classes', trailing: StatusChip('${_items.length} classes', dot: true)),
          Text('ID-card workflow by class (T4/T5) · tap Student List to open that class roster.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          // Material-You search bar (owner: "add search bar above") — filters the
          // class tiles. Style mirrors the prototype `.search-box`.
          TextField(
            key: const ValueKey('classes-search'),
            controller: _searchCtrl,
            onChanged: (v) => setState(() => _query = v),
            decoration: InputDecoration(
              hintText: 'Search class',
              prefixIcon: const Icon(Icons.search),
              filled: true,
              fillColor: cs.surfaceContainerHighest,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(28),
                borderSide: BorderSide.none,
              ),
              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            ),
          ),
          const SizedBox(height: 8),
          // Prototype `.goto-addclass` — the primary action on this screen.
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: widget.onAddClass,
              icon: const Icon(Icons.add),
              label: const Text('Add Class'),
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: _busyProof ? null : _downloadAllProof,
              icon: _busyProof
                  ? const SizedBox(
                      width: 16, height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.picture_as_pdf_outlined),
              label: const Text('Download proof PDF (all classes, class-wise)'),
            ),
          ),
          const SizedBox(height: 12),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.menu_book_outlined,
            emptyTitle: 'No classes yet',
            emptySub: 'Classes appear here once the school record has them.',
            builder: (context, items) {
              final q = _query.trim().toLowerCase();
              final filtered = q.isEmpty
                  ? items
                  : items.where((t) {
                      final m = (t as Map).cast<String, dynamic>();
                      final name = '${m['name'] ?? m['id'] ?? ''}'.toLowerCase();
                      final id = '${m['id'] ?? ''}'.toLowerCase();
                      return name.contains(q) || id.contains(q);
                    }).toList();
              if (filtered.isEmpty) {
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 36),
                  child: Column(children: [
                    Icon(Icons.search_off_outlined, size: 44, color: cs.onSurfaceVariant),
                    const SizedBox(height: 8),
                    Text('No matching classes',
                        style: TextStyle(fontSize: M3Type.listTitle, color: cs.onSurface)),
                    const SizedBox(height: 4),
                    Text('Try a different class name.',
                        style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ]),
                );
              }
              return Column(
                children: [
                  for (var i = 0; i < filtered.length; i++) ...[
                    _classTile(context, filtered[i], i),
                    const SizedBox(height: 10),
                  ],
                ],
              );
            },
          ),
        ],
      ),
    );
  }

  /// Per-class attendance % (real, GET /school/reports groups.attendance).
  String? _attendancePct(String classId) {
    final groups = _reports['groups'];
    if (groups is! Map) return null;
    final att = groups['attendance'];
    if (att is! List) return null;
    for (final e in att) {
      if (e is Map && e['classId'] == classId) {
        final t = e['total'];
        final p = e['present'];
        if (t is num && t.toInt() > 0 && p is num) {
          return '${(p.toDouble() / t.toDouble() * 100).round()}%';
        }
        return null;
      }
    }
    return null;
  }

  /// Class teacher (real, GET /school/reports groups.teacher classes[] by
  /// class NAME). Honest — the prototype's sample teacher is never used.
  String? _teacherFor(String className) {
    final groups = _reports['groups'];
    if (groups is! Map) return null;
    final tch = groups['teacher'];
    if (tch is! List) return null;
    for (final e in tch) {
      if (e is Map) {
        final cls = e['classes'];
        if (cls is List && cls.contains(className)) {
          final nm = e['name'];
          if (nm != null && nm.toString().isNotEmpty) return nm.toString();
        }
      }
    }
    return null;
  }

  /// One metric cell of the prototype's `.ct-meta` 2x2 grid (label above,
  /// bold value below), keyed so a widget test can pin its honest value.
  Widget _metric(BuildContext context, String label, String value, String key) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label,
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 2),
          Text(value,
              key: ValueKey(key),
              style: TextStyle(
                  fontSize: M3Type.listTitle,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface)),
        ],
      ),
    );
  }

  Widget _classTile(BuildContext context, dynamic t, int i) {
    final cs = Theme.of(context).colorScheme;
    final m = (t as Map).cast<String, dynamic>();
    String s(dynamic v) => (v == null) ? '' : v.toString();
    final id = s(m['id']);
    final name = s(m['name']).isEmpty ? id : s(m['name']);
    final scope = s(m['classScope']).isEmpty ? 'Section A' : s(m['classScope']);
    final count = m['studentCount'] is num ? (m['studentCount'] as num).toInt() : null;
    final teacher = _teacherFor(name);
    final pct = _attendancePct(id);
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, i),
                borderRadius: BorderRadius.circular(13),
              ),
              child: Icon(Icons.school_outlined, color: M3Vibrant.onContainer(cs, i)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Class $name',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('$scope · ${count ?? '\u2014'} students · Class Teacher ${teacher ?? '\u2014'}',
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            // Prototype `pill(pct >= 100 ? 'Full' : 'Partial')`; unknown → Active.
            PrPill(pct == null ? 'Active' : (pct == 100 ? 'Full' : 'Partial')),
          ],
        ),
        const SizedBox(height: 12),
        // Prototype `.ct-meta` — the 2x2 stat grid (Cards Received /
        // In Production / Pending / Attendance).
        Column(
          children: [
            Row(
              children: [
                _metric(context, 'Cards Received', '\u2014', 'stat-$id-received'),
                _metric(context, 'In Production', '\u2014', 'stat-$id-production'),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                _metric(context, 'Pending', '\u2014', 'stat-$id-pending'),
                _metric(context, 'Attendance', pct ?? '\u2014', 'stat-$id-attendance'),
              ],
            ),
          ],
        ),
        const SizedBox(height: 8),
        // The per-student card stage IS readable now (BW2 `cardStage` on
        // GET /school/students), but this class card does not load the roster —
        // so the three pipeline cells stay `—` and the class-wise summary on
        // Home shows the real per-class counts.
        Text('Per-class pipeline counts are shown on Home → Class wise summary (GET /school/students cardStage).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 8),
        Align(
          alignment: Alignment.centerLeft,
          child: PrActionChip('Student List', icon: Icons.list_alt_outlined,
              onTap: () => widget.onOpenStudents?.call(id, name)),
        ),
      ],
    );
  }
}

/// TRANSPORT (J): the school's LIVE driver registry (`GET /transport/drivers`,
/// D-80 school-authority gate) + LIVE GPS tracking (`/transport/*`).
///
/// Rows are the server's own registry fields (`name`, `driver_code`, `mobile`,
/// `vehicle`, `route`, `license`, `status`, `gps_enabled`); a missing field
/// renders `—`. There is NO route-list endpoint in the backend (the registry
/// only carries a free-text `route` per driver), so the prototype's Routes block
/// is an honest empty state — never sample routes. Vehicle/route assignment is a
/// REAL `PATCH /transport/drivers/:id` (audited `transport.driver.bind`).
class TransportScreen extends StatefulWidget {
  const TransportScreen({super.key, required this.api});
  final Api api;
  @override
  State<TransportScreen> createState() => _TransportScreenState();
}

class _TransportScreenState extends State<TransportScreen> {
  List<Map<String, dynamic>> _drivers = const [];
  /// BW2 `GET /transport/routes` rows: {name, drivers[], vehicles[], student_count}.
  List<Map<String, dynamic>> _routes = const [];
  /// The envelope `meta` ({available,count,reason,note}) — names the honest
  /// empty reason when the school has no route label yet.
  Map<String, dynamic> _routesMeta = const {};
  String? _routesError;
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
      final rows = await widget.api.transportDrivers();
      if (!mounted) return;
      setState(() {
        _drivers = [
          for (final r in rows)
            if (r is Map) (r).cast<String, dynamic>(),
        ];
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
    // Route list is a separate read — a failure there must not blank drivers.
    try {
      final env = await widget.api.transportRoutesEnvelope();
      if (!mounted) return;
      setState(() {
        _routes = [
          for (final r in (env['data'] as List?) ?? const [])
            if (r is Map) r.cast<String, dynamic>(),
        ];
        _routesMeta = env['meta'] is Map
            ? Map<String, dynamic>.from(env['meta'] as Map)
            : const {};
        _routesError = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _routesError = 'Could not read the route list (GET /transport/routes). $e';
      });
    }
  }

  /// LIVE GPS — push the real map (OpenStreetMap + polling), not a mock.
  void _openLiveGps() {
    Navigator.of(context).push(MaterialPageRoute(
      builder: (_) => LiveTrackingScreen(api: widget.api),
    ));
  }

  /// Route row driver names (BW2 `drivers:[{name,...}]`), `—` when the route
  /// has no driver bound yet.
  String _routeDrivers(Map<String, dynamic> r) {
    final list = (r['drivers'] as List?) ?? const [];
    final names = list
        .whereType<Map>()
        .map((d) => '${d['name'] ?? ''}')
        .where((s) => s.isNotEmpty)
        .toList(growable: false);
    return names.isEmpty ? '—' : names.join(', ');
  }

  /// Route row vehicles array, `—` when none is bound.
  String _routeVehicles(Map<String, dynamic> r) {
    final list = (r['vehicles'] as List?) ?? const [];
    final vs = list
        .map((v) => '$v')
        .where((s) => s.isNotEmpty && s != 'null')
        .toList(growable: false);
    return vs.isEmpty ? '—' : vs.join(', ');
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Drivers & transport',
              trailing: StatusChip(
                  _loading ? '…' : '${_drivers.length} drivers',
                  dot: true)),
          Text(
              'Driver, vehicle, route assignment; LIVE GPS tracking on a real map '
              '(GET /transport/drivers · PATCH /transport/drivers/:id).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          Padding(
            padding: const EdgeInsets.only(top: 10, bottom: 4),
            child: FilledButton.icon(
              onPressed: _openLiveGps,
              icon: const Icon(Icons.map_outlined),
              label: const Text('Open live GPS map'),
            ),
          ),
          SectionHead('Routes',
              trailing: StatusChip('${_routes.length} routes', dot: true)),
          SectionCard(
            flat: true,
            children: [
              if (_routesError != null)
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.error_outline, color: cs.error, size: 20),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(_routesError!,
                          style: TextStyle(
                              fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                    ),
                  ],
                )
              else if (_routes.isEmpty)
                // Honest empty: the backend's own reason, never an invented row.
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.route_outlined,
                        color: cs.onSurfaceVariant, size: 20),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'No route label yet — GET /transport/routes answered '
                        '`${_routesMeta['reason'] ?? 'no rows'}`. '
                        '${_routesMeta['note'] ?? ''} Bind a route on a driver '
                        'below (Route chip) and it appears here.',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant),
                      ),
                    ),
                  ],
                )
              else
                for (final r in _routes)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 7),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(Icons.route_outlined,
                                size: 18, color: cs.primary),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text('${r['name'] ?? '—'}',
                                  style: TextStyle(
                                      fontSize: M3Type.listSub,
                                      fontWeight: FontWeight.w600,
                                      color: cs.onSurface)),
                            ),
                            StatusChip(
                                '${(r['student_count'] as num?)?.toInt() ?? 0} students',
                                dot: true),
                          ],
                        ),
                        Padding(
                          padding: const EdgeInsets.only(left: 26, top: 2),
                          child: Text(
                            'Drivers: ${_routeDrivers(r)} · Vehicles: ${_routeVehicles(r)}',
                            style: TextStyle(
                                fontSize: M3Type.tiny,
                                color: cs.onSurfaceVariant),
                          ),
                        ),
                      ],
                    ),
                  ),
            ],
          ),
          SectionHead('Drivers'),
          if (_loading)
            const PrSkeletonList(rows: 3)
          else if (_error != null)
            PrError(message: _error!, onRetry: _load)
          else if (_drivers.isEmpty)
            PrEmpty(
              icon: Icons.directions_bus_outlined,
              title: 'No drivers yet',
              sub: 'Drivers appear here once they are added to your school’s '
                  'transport registry.',
              action: PrButton('Reload', icon: Icons.refresh, onTap: _load),
            )
          else
            for (final d in _drivers) ...[
              SectionCard(
                flat: false,
                padding: const EdgeInsets.all(16),
                children: [
                  Row(
                    children: [
                      CircleAvatar(
                        radius: 24,
                        backgroundColor: cs.secondaryContainer,
                        child: Text(m3Initials('${d['name'] ?? '—'}'),
                            style: TextStyle(
                                fontSize: M3Type.rosterName,
                                fontWeight: FontWeight.w600,
                                color: cs.onSecondaryContainer)),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${d['name'] ?? '—'}',
                                style: TextStyle(
                                    fontSize: M3Type.listTitle,
                                    fontWeight: FontWeight.w600,
                                    color: cs.onSurface)),
                            Text(
                                '${d['driver_code'] ?? '—'} · '
                                '${d['mobile'] ?? '—'} · '
                                '${d['vehicle'] ?? '—'}',
                                style: TextStyle(
                                    fontSize: M3Type.listSub,
                                    color: cs.onSurfaceVariant)),
                          ],
                        ),
                      ),
                      PrPill('${d['status'] ?? '—'}'),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(spacing: 6, runSpacing: 6, children: [
                    StatusChip('License: ${d['license'] ?? '—'}', dot: true),
                    StatusChip('Route: ${d['route'] ?? '—'}', dot: true),
                    StatusChip(
                        'GPS ${d['gps_enabled'] == true ? 'on' : 'off'}',
                        dot: true),
                  ]),
                  const SizedBox(height: 10),
                  // The 6 transport actions (prototype driver-card chips).
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      ActionChip(
                        avatar:
                            const Icon(Icons.visibility_outlined, size: 18),
                        label: const Text('View'),
                        onPressed: () => openDriverProfile(context, d),
                      ),
                      ActionChip(
                        avatar: const Icon(
                            Icons.directions_bus_outlined,
                            size: 18),
                        label: const Text('Vehicle'),
                        onPressed: () =>
                            openAssignVehicle(context, widget.api, d, _load),
                      ),
                      ActionChip(
                        avatar: const Icon(Icons.route_outlined, size: 18),
                        label: const Text('Route'),
                        onPressed: () =>
                            openAssignRoute(context, widget.api, d, _load),
                      ),
                      ActionChip(
                        avatar: Icon(Icons.my_location,
                            size: 18,
                            color: d['gps_enabled'] == true
                                ? cs.primary
                                : cs.outline),
                        label: const Text('Live GPS'),
                        onPressed: _openLiveGps,
                      ),
                      ActionChip(
                        avatar: const Icon(Icons.timeline_outlined, size: 18),
                        label: const Text('Trips'),
                        onPressed: () => openTrips(context, widget.api, d),
                      ),
                      ActionChip(
                        avatar: const Icon(Icons.groups_outlined, size: 18),
                        label: const Text('Students'),
                        onPressed: () =>
                            openTransportStudents(context, widget.api, d),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 10),
            ],
        ],
      ),
    );
  }
}

/// SCHOOL REPORTS (K): report group cards (sample data).
class ReportsScreen extends StatefulWidget {
  const ReportsScreen({super.key, required this.api});
  final Api api;
  @override
  State<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends State<ReportsScreen> {
  Map<String, dynamic>? _reports;
  List<dynamic> _roster = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolReports();
      // The ID-card group is empty on the server (`idcard: []` — the production
      // pipeline is not exposed there), so the ID-card KPI + drill read the real
      // per-student cardStage flags of GET /school/students instead.
      List<dynamic> roster = const [];
      try {
        roster = await widget.api.schoolStudents();
      } catch (_) {
        roster = const [];
      }
      if (!mounted) return;
      setState(() { _reports = r; _roster = roster; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the school reports (GET /school/reports).';
        _loading = false;
      });
    }
  }

  List<dynamic> _group(String id) =>
      ((_reports?['groups'] as Map?)?[id] as List?) ?? [];

  int _studentTotal() => _group('student')
      .fold(0, (a, r) => a + (((r as Map)['count'] as num?)?.toInt() ?? 0));
  int _teacherTotal() => _group('teacher').length;

  /// Today's school-wide attendance % from the live attendance group; `—` when
  /// nothing is marked today (never a sample percentage).
  String _attPct() {
    final a = _group('attendance');
    if (a.isEmpty) return '—';
    final total = a.fold<int>(
        0, (s, r) => s + (((r as Map)['total'] as num?)?.toInt() ?? 0));
    final present = a.fold<int>(
        0, (s, r) => s + (((r as Map)['present'] as num?)?.toInt() ?? 0));
    return total == 0 ? '—' : '${(present / total * 100).round()}%';
  }

  /// REAL export (C28): pull the live CSV, write it to a temp file, and open
  /// the Android share sheet so the user can save/send the file.
  Future<void> _export() => _exportReportsCsv(context, widget.api);

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final live = _reports != null;
    final groups = [
      ('student', 'Student reports', 'Enrolment, data & photo completion',
          live ? '${_studentTotal()}' : '—', Icons.groups_outlined),
      ('teacher', 'Teacher reports', 'Assignments & teacher attendance',
          live ? '${_teacherTotal()}' : '—', Icons.supervisor_account_outlined),
      ('attendance', 'Attendance reports', 'Today · class-wise marks',
          live ? _attPct() : '—', Icons.calendar_month_outlined),
      ('idcard', 'ID card reports', 'Production, dispatch & delivery',
          _roster.isEmpty ? '—' : '${_roster.length}', Icons.badge_outlined),
    ];
    return _scrEnter(ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('School reports',
            trailing: PrActionChip('Export', icon: Icons.download_outlined,
                onTap: _export)),
        Text('All reports are scoped to your authorized school (K). '
            'Student / teacher / attendance come from GET /school/reports; the ID-card '
            'counts come from the live per-student card stages (GET /school/students).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 24),
            child: Center(child: CircularProgressIndicator()),
          ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: PrBanner(icon: Icons.error_outline, child: Text(_error!)),
          ),
        for (var i = 0; i < groups.length; i++) ...[
          _cardEnter(context, SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) => ReportDrillScreen(
                        group: groups[i].$1,
                        api: widget.api,
                        reports: _reports,
                        roster: _roster))),
                child: Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: M3Vibrant.container(cs, i),
                        borderRadius: BorderRadius.circular(13),
                      ),
                      child: Icon(groups[i].$5, color: M3Vibrant.onContainer(cs, i)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(groups[i].$2,
                              style: TextStyle(
                                  fontSize: M3Type.listTitle,
                                  fontWeight: FontWeight.w600,
                                  color: cs.onSurface)),
                          Text(groups[i].$3,
                              style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                        ],
                      ),
                    ),
                    Text(groups[i].$4,
                        style: TextStyle(
                            fontSize: M3Type.kpiNumber,
                            fontWeight: FontWeight.w700,
                            color: cs.primary)),
                  ],
                ),
              ),
            ],
          ), i),
          const SizedBox(height: 10),
        ],
        PrBanner(
          icon: Icons.info_outline,
          child: const Text(
            'K · Reporting: deleted-student and attendance-correction reports are restricted; proof and ID-card statuses reflect the live production pipeline.',
          ),
        ),
      ],
    ));
  }
}

/// REPORT DRILL (K): `screenReportDrill()` — the prototype's per-group table.
/// Every row is LIVE (no `PrData`, no sample class list):
///  • student    — GET /school/reports `student` group (class · students),
///                 joined with the same response's `attendance` group.
///  • teacher    — GET /school/teachers (name · designation · assigned classes);
///                 the reports `teacher` group is the fallback when that fails.
///  • attendance — GET /school/reports `attendance` group — TODAY's marks only
///                 (the route takes no class/date filter).
///  • idcard     — GET /school/students `cardStage` flags, aggregated per class.
/// Absent field → `—`; empty group → honest "No rows" state.
class ReportDrillScreen extends StatefulWidget {
  const ReportDrillScreen({
    super.key,
    required this.group,
    required this.api,
    this.reports,
    this.roster = const [],
  });
  final String group;
  final Api api;
  final Map<String, dynamic>? reports;
  final List<dynamic> roster;

  @override
  State<ReportDrillScreen> createState() => _ReportDrillScreenState();
}

class _ReportDrillScreenState extends State<ReportDrillScreen> {
  List<dynamic> _teachers = const [];
  bool _loadingTeachers = false;

  static const _titles = {
    'student': 'Student reports',
    'teacher': 'Teacher reports',
    'attendance': 'Attendance reports',
    'idcard': 'ID card reports',
  };

  @override
  void initState() {
    super.initState();
    if (widget.group == 'teacher') _loadTeachers();
  }

  /// Designation is not in the reports `teacher` group but IS in the live staff
  /// directory — read it so the prototype's "Designation" column is real.
  Future<void> _loadTeachers() async {
    setState(() => _loadingTeachers = true);
    try {
      final t = await widget.api.schoolTeachers();
      if (!mounted) return;
      setState(() { _teachers = t; _loadingTeachers = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingTeachers = false);
    }
  }

  List<dynamic> _live(String id) =>
      ((widget.reports?['groups'] as Map?)?[id] as List?) ?? [];

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final title = _titles[widget.group] ?? 'Report';
    final rows = _rows();
    final header = _header();
    final showTotal = widget.group == 'student' || widget.group == 'attendance';

    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          IconButton(
            tooltip: 'Export CSV (GET /school/reports/export)',
            onPressed: () => _exportReportsCsv(context, widget.api),
            icon: const Icon(Icons.download_outlined),
          ),
        ],
      ),
      body: _scrEnter(ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          Text(
            widget.group == 'attendance'
                ? 'Today\'s marks, school-wide (K). GET /school/reports takes no class or date filter, so a date picker is not offered — the daily/monthly split is not exposed by the backend.'
                : 'All reports are scoped to your authorized school (K).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 12),
          if (rows.isEmpty)
            PrBanner(
              icon: Icons.info_outline,
              child: Text(_loadingTeachers
                  ? 'Loading the live rows…'
                  : 'No rows returned for this report yet. Nothing is sampled here — the table stays empty until the school has data.'),
            )
          else
            _cardEnter(context, SectionCard(
              flat: false,
              padding: const EdgeInsets.all(12),
              children: [
                Table(
                  border: TableBorder(horizontalInside: BorderSide(color: cs.outlineVariant)),
                  columnWidths: const {
                    0: FlexColumnWidth(1.6),
                  },
                  defaultVerticalAlignment: TableCellVerticalAlignment.middle,
                  children: [
                    TableRow(
                      decoration: BoxDecoration(color: cs.surfaceContainerHighest),
                      children: [
                        for (final h in header)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
                            child: Text(h,
                                style: TextStyle(
                                    fontSize: M3Type.small,
                                    fontWeight: FontWeight.w700,
                                    color: cs.onSurfaceVariant)),
                          ),
                      ],
                    ),
                    for (final r in rows)
                      TableRow(
                        children: [
                          for (var i = 0; i < r.length; i++)
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 8),
                              child: Text(r[i],
                                  style: TextStyle(
                                      fontSize: M3Type.small,
                                      fontWeight: i == 0 ? FontWeight.w600 : FontWeight.w400,
                                      color: i == 0 ? cs.onSurface : cs.onSurfaceVariant)),
                            ),
                        ],
                      ),
                  ],
                ),
              ],
            ), 0),
          if (showTotal && rows.isNotEmpty) ...[
            const SizedBox(height: 10),
            _cardEnter(context, SectionCard(
              flat: false,
              padding: const EdgeInsets.all(14),
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('School total',
                        style: TextStyle(
                            fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
                    Text(_totalText(),
                        style: TextStyle(
                            fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.primary)),
                  ],
                ),
              ],
            ), 1),
          ],
          const SizedBox(height: 12),
          PrBanner(
            icon: Icons.info_outline,
            child: Text(
              widget.group == 'idcard'
                  ? 'K · ID-card report: per-class counts of the live per-student card stages (Data / Photo / Sent-for-print / Delivered / Received). Production-stage quantities are per-batch and are not exposed per student (C28).'
                  : 'K · Reporting: deleted-student and attendance-correction reports are restricted; proof and ID-card statuses reflect the live production pipeline.',
            ),
          ),
        ],
      ),
    ));
  }

  List<String> _header() {
    switch (widget.group) {
      case 'student':
        return ['Class', 'Students', 'Present', '%'];
      case 'teacher':
        return ['Teacher', 'Designation', 'Classes', 'Class teacher'];
      case 'attendance':
        return ['Class', 'Total', 'Present', 'Absent', '%'];
      default:
        return ['Class', 'Cards', 'Photo', 'Sent', 'Delivered'];
    }
  }

  String _or(dynamic v) {
    final s = (v == null) ? '' : '$v'.trim();
    return s.isEmpty ? '—' : s;
  }

  List<List<String>> _rows() {
    final pct = (int p, int t) => t == 0 ? '—' : '${(p / t * 100).round()}%';
    if (widget.group == 'idcard') return _idcardRows();
    if (widget.group == 'teacher') {
      // Preferred: the live staff directory (has designation).
      if (_teachers.isNotEmpty) {
        return [
          for (final t in _teachers)
            _row([
              _or((t as Map)['fullName']),
              _or(t['designation']),
              ((t['assignedClasses'] as List?)?.join(', ') ?? '—'),
              '—', // no class-teacher flag is stored server-side
            ]),
        ];
      }
      // Fallback: the reports group itself (name · role · classes).
      return [
        for (final r in _live('teacher'))
          _row([
            _or((r as Map)['name']),
            _or(r['roleName']),
            ((r['classes'] as List?)?.join(', ') ?? '—'),
            '—',
          ]),
      ];
    }
    final live = _live(widget.group);
    if (widget.group == 'student') {
      final att = {
        for (final r in _live('attendance'))
          '${(r as Map)['className']}': ((r['present'] as num?)?.toInt() ?? 0),
      };
      return [
        for (final r in live)
          _row([
            _or((r as Map)['className']),
            _or(r['count']),
            att['${(r as Map)['className']}'] == null
                ? '—'
                : '${att[(r as Map)['className']]}',
            _pctP((r['count'] as num?)?.toInt() ?? 0,
                att[(r as Map)['className']]),
          ]),
      ];
    }
    // attendance
    return [
      for (final r in live)
        _row([
          _or((r as Map)['className']),
          _or(r['total']),
          _or(r['present']),
          _or(r['absent']),
          pct((r['present'] as num?)?.toInt() ?? 0,
              (r['total'] as num?)?.toInt() ?? 0),
        ]),
    ];
  }

  List<String> _row(List<String> v) => v;

  String _totalText() {
    if (widget.group == 'student') {
      final stu = _live('student');
      final total = stu.fold<int>(
          0, (s, r) => s + (((r as Map)['count'] as num?)?.toInt() ?? 0));
      final att = _live('attendance');
      final present = att.fold<int>(
          0, (s, r) => s + (((r as Map)['present'] as num?)?.toInt() ?? 0));
      final marked = att.fold<int>(
          0, (s, r) => s + (((r as Map)['total'] as num?)?.toInt() ?? 0));
      return marked == 0
          ? '$total students · attendance —'
          : '$total students · $present/$marked present · ${(present / marked * 100).round()}%';
    }
    final att = _live('attendance');
    final total = att.fold<int>(
        0, (s, r) => s + (((r as Map)['total'] as num?)?.toInt() ?? 0));
    final present = att.fold<int>(
        0, (s, r) => s + (((r as Map)['present'] as num?)?.toInt() ?? 0));
    return total == 0
        ? '—'
        : '$present/$total · ${(present / total * 100).round()}%';
  }

  String _pctP(int present, int? total) =>
      total == null || total == 0 ? '—' : '${(present / total * 100).round()}%';

  /// Per-class aggregation of the live per-student card stages.
  List<List<String>> _idcardRows() {
    final order = <String>[];
    final cards = <String, int>{};
    final photo = <String, int>{};
    final sent = <String, int>{};
    final delivered = <String, int>{};
    for (final s in widget.roster) {
      final m = (s as Map);
      final cls = _or(m['className']);
      if (!cards.containsKey(cls)) order.add(cls);
      cards[cls] = (cards[cls] ?? 0) + 1;
      final stage = (m['cardStage'] as Map?) ?? const {};
      if (stage['photoUploaded'] == true) photo[cls] = (photo[cls] ?? 0) + 1;
      if (stage['sentForPrinting'] == true) sent[cls] = (sent[cls] ?? 0) + 1;
      if (stage['deliveredToSchool'] == true) delivered[cls] = (delivered[cls] ?? 0) + 1;
    }
    return [
      for (final cls in order)
        _row([
          cls,
          '${cards[cls] ?? 0}',
          '${photo[cls] ?? 0}',
          '${sent[cls] ?? 0}',
          '${delivered[cls] ?? 0}',
        ]),
    ];
  }
}

/// REAL report export (C28) shared by the Reports list and every drill: pull
/// the live CSV from `GET /school/reports/export?format=csv`, write it to a temp
/// file and open the platform share sheet. A failure is surfaced — never a
/// fake "exported" snackbar.
Future<void> _exportReportsCsv(BuildContext context, Api api) async {
  try {
    final csv = await api.exportSchoolReportsCsv();
    final f = File('${Directory.systemTemp.path}/school-reports-'
        '${DateTime.now().millisecondsSinceEpoch}.csv');
    await f.writeAsString(csv);
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Report exported — opening share sheet…')),
    );
    await Share.shareXFiles([XFile(f.path)], text: 'School reports CSV');
  } catch (e) {
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Export failed: $e')),
    );
  }
}
