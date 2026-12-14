import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// ADD CLASS — `PR_screenAddClass`: create / edit / delete / restore a class,
/// backed by the REAL `/school/classes` API. Deletion follows the FINAL class
/// deletion policy: a class is deleted ONLY when it has zero active students
/// (blocked otherwise, with the count message); students are never touched and
/// never auto-reassigned. Deleted classes appear in a Restore section.
class AddClassScreen extends StatefulWidget {
  const AddClassScreen({super.key, required this.api});
  final Api api;

  @override
  State<AddClassScreen> createState() => _AddClassScreenState();
}

class _AddClassScreenState extends State<AddClassScreen> {
  final _name = TextEditingController();
  bool _isCourse = false; // prototype: Class | Course segmented toggle
  String _section = 'A'; // class → A–H; course → Sem 1–Sem 17
  String? _editing;
  bool _busy = false;
  String? _error;
  List<Map<String, dynamic>> _classes = [];
  List<Map<String, dynamic>> _deletedClasses = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// Load the school's REAL classes (with studentCount) + Deleted Classes.
  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final list = await widget.api.schoolClasses();
      final deleted = await widget.api.schoolClasses(deleted: true);
      if (!mounted) return;
      setState(() {
        // Defensive: skip any non-Map row so a malformed backend response can
        // never throw "List<dynamic> is not a subtype of List<Map<...>>".
        _classes = list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _deletedClasses = deleted.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      });
    } catch (e) {
      if (mounted) setState(() => _error = 'Could not load classes: $e');
    }
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _startEdit(Map<String, dynamic> c) {
    setState(() {
      _editing = c['id'] as String;
      _name.text = (c['name'] ?? '') as String;
      final sc = (c['classScope'] ?? '') as String;
      _isCourse = sc.startsWith('Sem') || sc == 'course';
      _section = (sc.isNotEmpty && !_isCourse) ? sc : (sc.startsWith('Sem') ? sc : 'A');
    });
  }

  void _cancelEdit() {
    setState(() {
      _editing = null;
      _name.clear();
      _isCourse = false;
      _section = 'A';
    });
  }

  /// Save (create or update) the class against the REAL backend.
  Future<void> _save() async {
    final name = _name.text.trim();
    if (name.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      // Prototype maps Class→Section (A–H) and Course→Semester (Sem 1–17); the
      // backend stores the chosen scope in `classScope`.
      final body = {'name': name, 'classScope': _section};
      if (_editing != null) {
        await widget.api.updateClass(_editing!, body);
      } else {
        await widget.api.createClass(body);
      }
      _cancelEdit();
      await _load();
    } catch (e) {
      if (mounted) setState(() => _error = 'Save failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// FINAL class-deletion flow (policy §7): authoritative student count from the
  /// backend (`classImpact`), BLOCK with a clear message if > 0, else confirm
  /// with the policy dialog and soft-delete. Never touches students.
  Future<void> _delete(Map<String, dynamic> c) async {
    final id = c['id'] as String;
    final name = (c['name'] ?? '') as String;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final impact = await widget.api.classImpact(id);
      final n = (impact['studentCount'] as num?)?.toInt() ?? 0;
      if (n > 0) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text(
                'Cannot delete this class because $n active students are currently assigned to it. '
                'Please reassign or remove all active student assignments before deleting this class.'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ));
        }
        return;
      }
      if (!mounted) return;
      final confirm = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Delete Class – $name'),
          content: Text(
              'Are you sure you want to delete $name? This class has no active students. '
              'It will be moved to Deleted Classes and can be restored later.'),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(
              style: FilledButton.styleFrom(
                  backgroundColor: Theme.of(ctx).colorScheme.error),
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Delete Class'),
            ),
          ],
        ),
      );
      if (confirm != true) return;
      await widget.api.deleteClass(id);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('$name moved to Deleted Classes.'),
        ));
      }
    } catch (e) {
      if (mounted) setState(() => _error = 'Delete failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Restore a soft-deleted class (original id preserved; student assignments
  /// untouched — the Principal reassigns manually or via bulk assignment).
  Future<void> _restore(Map<String, dynamic> c) async {
    final id = c['id'] as String;
    final name = (c['name'] ?? '') as String;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.api.restoreClass(id);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('$name restored. Its students were not touched.'),
        ));
      }
    } catch (e) {
      if (mounted) setState(() => _error = 'Restore failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Pull-to-refresh re-loads BOTH active + deleted classes (deleted-list stays
    // current). NotificationListener dismisses the keyboard as soon as the user
    // scrolls — a focused Class-name TextField otherwise fights the scroll
    // (ensureVisible on every tick), which is what made the list freeze.
    return RefreshIndicator(
      onRefresh: _load,
      child: NotificationListener<UserScrollNotification>(
        onNotification: (n) {
          FocusManager.instance.primaryFocus?.unfocus();
          return false;
        },
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
          children: [
        // `.ac-hero`
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: cs.primaryContainer,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(
            children: [
              Container(
                width: 46, height: 46,
                decoration: BoxDecoration(
                  color: cs.primary,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(Icons.school_outlined, color: cs.onPrimary, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Add class',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    const SizedBox(height: 2),
                    Text('Class name & scope note (live)',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            ],
          ),
        ),
        SectionHead(_editing != null ? 'Edit class' : 'Add class',
            trailing: Text(_editing != null ? 'updating' : 'new entry',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
        // `.ac-form`
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Class details',
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w700,
                      color: cs.primary)),
              const SizedBox(height: 10),
              // Prototype: Class | Course segmented toggle.
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(value: false, label: Text('Class')),
                  ButtonSegment(value: true, label: Text('Course')),
                ],
                selected: {_isCourse},
                onSelectionChanged: (s) => setState(() {
                  _isCourse = s.first;
                  _section = _isCourse ? 'Sem 1' : 'A';
                }),
              ),
              const SizedBox(height: 12),
              TextField(controller: _name,
                  decoration: InputDecoration(
                      labelText: _isCourse ? 'Course name' : 'Class name',
                      hintText: _isCourse ? 'e.g. Physics' : 'e.g. Class 8')),
              const SizedBox(height: 12),
              // Prototype: Section (A–H) for class, Semester (Sem 1–17) for course.
              DropdownButtonFormField<String>(
                value: _section,
                decoration: InputDecoration(
                    labelText: _isCourse ? 'Semester' : 'Section'),
                // Sections up to H (class), Semesters up to 17 (course) — PR7.
                items: (_isCourse
                    ? List.generate(17, (i) => 'Sem ${i + 1}')
                    : ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'])
                    .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                    .toList(),
                onChanged: (v) => setState(() => _section = v ?? _section),
              ),
              const SizedBox(height: 8),
              // Prototype auto-code hint.
              Text(
                _isCourse
                    ? 'A unique code (e.g. PHY-S1) is generated automatically on save.'
                    : 'A unique code (e.g. ${_section}A) is generated automatically on save.',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  if (_editing != null) ...[
                    Expanded(
                      child: PrButton('Cancel', outlined: true, onTap: _cancelEdit),
                    ),
                    const SizedBox(width: 12),
                  ],
                  Expanded(
                    flex: 2,
                    child: PrButton(
                        _editing != null ? 'Update class' : 'Save class',
                        icon: Icons.check,
                        onTap: _busy ? null : _save),
                  ),
                ],
              ),
            ],
          ),
        ),
        SectionHead('Classes & courses',
            trailing: Text('${_classes.length} total',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
        if (_error != null)
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: cs.errorContainer,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(_error!,
                style: TextStyle(fontSize: M3Type.small, color: cs.onErrorContainer)),
          ),
        if (_classes.isEmpty && _busy)
          const Padding(
            padding: EdgeInsets.all(24),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_classes.isEmpty)
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Center(
              child: Text('No classes yet. Add your first class above.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ),
          )
        else
          for (final c in _classes) _classRow(context, cs, c),
        // Deleted Classes section (policy §7): name, deletion date, deleted by, restore.
        const SizedBox(height: 18),
        SectionHead('Deleted classes',
            trailing: Text('${_deletedClasses.length}',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
        if (_deletedClasses.isEmpty)
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Center(
              child: Text('No deleted classes.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ),
          )
        else
          for (final d in _deletedClasses)
            Container(
              margin: const EdgeInsets.only(top: 8),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: cs.surfaceContainerLow,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Row(
                children: [
                  Container(
                    width: 40, height: 40,
                    decoration: BoxDecoration(
                      color: cs.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(Icons.restore_from_trash_outlined,
                        size: 20, color: cs.onSurfaceVariant),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${d['name'] ?? ''}',
                            style: TextStyle(
                                fontSize: M3Type.body,
                                fontWeight: FontWeight.w700,
                                color: cs.onSurface)),
                        const SizedBox(height: 2),
                        Text('Deleted ${_fmtDate(d['deletedAt'])}'
                            '${d['deletedBy'] != null ? ' by ${d['deletedBy']}' : ''}',
                            style: TextStyle(
                                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  PrButton('Restore',
                      icon: Icons.restore,
                      onTap: _busy ? null : () => _restore(d)),
                ],
              ),
            ),
      ],
          ),
        ),
      );
  }

  static String _fmtDate(dynamic iso) {
    if (iso == null) return '—';
    final s = iso.toString();
    try {
      final d = DateTime.parse(s).toLocal();
      return '${d.day}/${d.month}/${d.year}';
    } catch (_) {
      return s.split('T').first;
    }
  }

  Widget _classRow(
      BuildContext context, ColorScheme cs, Map<String, dynamic> c) {
    final scope = (c['classScope'] ?? '') as String;
    final n = (c['studentCount'] as num?)?.toInt() ?? 0;
    final canDelete = n == 0;
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40, height: 40,
            decoration: BoxDecoration(
              color: cs.primaryContainer,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(Icons.assignment_outlined, size: 20, color: cs.onPrimaryContainer),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${c['name'] ?? ''}',
                    style: TextStyle(
                        fontSize: M3Type.body,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                const SizedBox(height: 4),
                Text(scope.isEmpty ? 'No scope note' : scope,
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: n > 0 ? cs.primaryContainer : cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    n > 0 ? '$n students' : 'No students',
                    style: TextStyle(
                        fontSize: M3Type.small,
                        fontWeight: FontWeight.w600,
                        color: n > 0 ? cs.onPrimaryContainer : cs.onSurfaceVariant),
                  ),
                ),
              ],
            ),
          ),
          Row(
            children: [
              IconButton(
                icon: const Icon(Icons.edit_outlined, size: 20),
                onPressed: _busy ? null : () => _startEdit(c),
              ),
              Tooltip(
                message: canDelete
                    ? 'Delete class'
                    : 'Cannot delete: $n active students are assigned. Reassign them first.',
                child: IconButton(
                  icon: const Icon(Icons.delete_outline, size: 20),
                  color: canDelete ? cs.error : cs.outlineVariant,
                  onPressed: (_busy || !canDelete) ? null : () => _delete(c),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// ATTENDANCE ALERTS — `PR_screenAttAlerts`: master + per-status + delivery
/// channels + SMS preview + quiet hours. Settings are UI-only (no endpoint);
/// mirror the prototype's switch rows and SMS-format bubble.
class AttendanceAlertsScreen extends StatefulWidget {
  const AttendanceAlertsScreen({super.key, this.api});
  final Api? api;

  @override
  State<AttendanceAlertsScreen> createState() => _AttendanceAlertsScreenState();
}

class _AttendanceAlertsScreenState extends State<AttendanceAlertsScreen> {
  bool _master = true;
  bool _onPresent = true, _onAbsent = true, _onLeave = false;
  bool _callClip = true, _smsDaily = true, _dailySummary = true;
  bool _quiet = false;
  String _smsTime = '8:30 AM';
  String _summaryTime = '9:00 PM';
  int _smsCount = 12;

  int get _onCount => [_onPresent, _onAbsent, _onLeave].where((b) => b).length;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: cs.primaryContainer,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(
            children: [
              Container(
                width: 46, height: 46,
                decoration: BoxDecoration(
                  color: cs.primary,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(Icons.notifications_active_outlined,
                    color: cs.onPrimary, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Attendance call alerts',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    const SizedBox(height: 2),
                    Text('Voice call + free daily SMS to parents',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            ],
          ),
        ),
        SectionHead('Master'),
        _toggleRow(context, 'Attendance notifications', 'Turn all attendance alerts on / off',
            _master, (v) => setState(() => _master = v)),
        SectionHead('Notify on status',
            trailing: Text('per attendance status',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
        _statusRow(context, 'Present', 'Call when marked present', const Color(0xFF2E7D32),
            _onPresent, (v) => setState(() => _onPresent = v)),
        _statusRow(context, 'Absent', 'Call when marked absent', const Color(0xFFC62828),
            _onAbsent, (v) => setState(() => _onAbsent = v)),
        _statusRow(context, 'Leave', 'Call when leave is approved', const Color(0xFFF9A825),
            _onLeave, (v) => setState(() => _onLeave = v)),
        SectionHead('Delivery',
            trailing: Text('channels',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
        _toggleRow(context, 'Voice call (clip)', 'Parents hear it as an incoming call',
            _callClip, (v) => setState(() => _callClip = v)),
        _toggleRow(context, 'Daily SMS', 'Free SMS on parents’ mobile',
            _smsDaily, (v) => setState(() => _smsDaily = v)),
        _toggleRow(context, 'Daily summary', 'One digest of the day’s attendance',
            _dailySummary, (v) => setState(() => _dailySummary = v)),
        if (_smsDaily) ...[
          Container(
            margin: const EdgeInsets.only(top: 12),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              children: [
                ListTile(
                  leading: Icon(Icons.schedule, size: 20, color: cs.primary),
                  title: Text('SMS time',
                      style: TextStyle(fontSize: M3Type.body, color: cs.onSurface)),
                  trailing: Text('$_smsTime ▾',
                      style: TextStyle(
                          fontSize: M3Type.body,
                          fontWeight: FontWeight.w700,
                          color: cs.primary)),
                  onTap: () => setState(() =>
                      _smsTime = _smsTime == '8:30 AM' ? '9:00 AM' : '8:30 AM'),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: Icon(Icons.check, size: 20, color: cs.primary),
                  title: Text('Free daily SMS — attendance summary sent to each parent’s mobile at no cost.',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  trailing: Text('$_smsCount sent today',
                      style: TextStyle(
                          fontSize: M3Type.small,
                          fontWeight: FontWeight.w700,
                          color: cs.primary)),
                ),
              ],
            ),
          ),
          _smsPreview(cs),
        ],
        if (_dailySummary)
          Container(
            margin: const EdgeInsets.only(top: 12),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                Icon(Icons.schedule, size: 20, color: cs.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Text('Summary time',
                      style: TextStyle(fontSize: M3Type.body, color: cs.onSurfaceVariant)),
                ),
                Text('$_summaryTime ▾',
                    style: TextStyle(
                        fontSize: M3Type.body,
                        fontWeight: FontWeight.w700,
                        color: cs.primary)),
              ],
            ),
          ),
        const SizedBox(height: 12),
        _toggleRow(context, 'Quiet hours', 'No calls 9 PM – 7 AM',
            _quiet, (v) => setState(() => _quiet = v)),
        const SizedBox(height: 8),
        Text(
          'Settings apply to the Principal & Super Principal apps and drive what parents receive. Attendance data itself is managed in the Attendance module.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant, height: 1.4),
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(
              child: PrButton('Reset', outlined: true, onTap: () {
                setState(() {
                  _master = true;
                  _onPresent = true; _onAbsent = true; _onLeave = false;
                  _callClip = true; _smsDaily = true; _dailySummary = true;
                  _quiet = false;
                  _smsTime = '8:30 AM'; _summaryTime = '9:00 PM';
                });
              }),
            ),
            const SizedBox(width: 12),
            Expanded(
              flex: 2,
              child: PrButton('Save ($_onCount of 3 statuses)', icon: Icons.check, onTap: () {
                ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
                    content: Text('Attendance alert settings saved (UI preview)')));
              }),
            ),
          ],
        ),
      ],
    );
  }

  Widget _toggleRow(BuildContext context, String title, String sub, bool value,
      ValueChanged<bool> onChanged) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: TextStyle(
                        fontSize: M3Type.body,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                const SizedBox(height: 2),
                Text(sub,
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Switch(value: value, onChanged: onChanged),
        ],
      ),
    );
  }

  Widget _statusRow(BuildContext context, String title, String sub, Color dot,
      bool value, ValueChanged<bool> onChanged) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Container(
            width: 10, height: 10,
            decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: TextStyle(
                        fontSize: M3Type.body,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                const SizedBox(height: 2),
                Text(sub,
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Switch(value: value, onChanged: onChanged),
        ],
      ),
    );
  }

  Widget _smsPreview(ColorScheme cs) {
    return Container(
      margin: const EdgeInsets.only(top: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.send_outlined, size: 16, color: cs.primary),
              const SizedBox(width: 8),
              Text('SMS format',
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
            ],
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: cs.surfaceContainerHighest,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Sunrise Public School: Dear Parent, Aarav Sharma was marked Absent on 25 Nov 2026, 9:05 AM. For quick update use the EdumID app.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurface, height: 1.4),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Icon(Icons.lock_outline, size: 12, color: cs.onSurfaceVariant),
                    const SizedBox(width: 4),
                    Text('Powered by EdumID · Cannot be changed',
                        style: TextStyle(
                            fontSize: 11, color: cs.onSurfaceVariant)),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final v in ['Student name', 'Status', 'Time & date', 'School name',
                  'School EdumID app', 'App link', 'Powered by EdumID (locked)'])
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(v,
                      style: TextStyle(
                          fontSize: 11, color: cs.onSurfaceVariant)),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
