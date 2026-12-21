import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_extras.dart' show prAmber, prErrDeep, prOkDeep;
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
  String _section = 'A'; // class → A/B/C/D; course → Sem 1/Sem 2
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
      // Prototype maps Class→Section (A/B/C/D) and Course→Semester; the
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
              // Prototype: Section (A/B/C/D) for class, Semester (Sem 1/2) for course.
              DropdownButtonFormField<String>(
                value: _section,
                decoration: InputDecoration(
                    labelText: _isCourse ? 'Semester' : 'Section'),
                items: (_isCourse ? const ['Sem 1', 'Sem 2'] : const ['A', 'B', 'C', 'D'])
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

/// ATTENDANCE ALERTS (row 10) — `PR_screenAttAlerts`: master + per-status +
/// delivery channels + SMS preview + quiet hours.
///
/// LIVE (principal BW1): the toggles are the school's REAL per-campus document —
/// `GET /school/attendance-alerts` loads them (`configured:false` +
/// `meta.defaulted:true` means the school has not saved its own row yet, so the
/// documented defaults are shown), `PUT /school/attendance-alerts` saves them
/// (the server normalises times to 24h `HH:MM`), and
/// `GET /school/attendance-alerts/log` is the real send log (honestly empty — no
/// SMS/call sender writes it yet, so the count is a real 0, never a sample).
/// The school name and today's marks stay on their real reads
/// (`GET /school/profile`, `GET /attendance/summary`).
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

  // REAL context (GET /school/profile + GET /attendance/summary for today).
  String _schoolName = 'Your school';
  bool _ctxLoading = true;
  int? _present, _absent, _late, _total;

  // REAL settings document (GET/PUT /school/attendance-alerts) + send log.
  bool _settingsLoading = true;
  bool _saving = false;
  bool _configured = false;
  String? _updatedAt;
  String? _syncError;
  List<Map<String, dynamic>> _log = const [];
  bool _logLoading = true;

  int get _onCount => [_onPresent, _onAbsent, _onLeave].where((b) => b).length;

  /// Rows of the real send log dated today (0 until a sender exists).
  int get _sentToday {
    final now = DateTime.now();
    return _log.where((r) {
      final d = DateTime.tryParse('${r['sentAt'] ?? ''}')?.toLocal();
      return d != null &&
          d.year == now.year &&
          d.month == now.month &&
          d.day == now.day;
    }).length;
  }

  static String _fmt(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  /// `5:00 PM` → `17:00` (what the server stores), tolerant of 24h input.
  static String _t24(String v) {
    final m12 = RegExp(r'^(\d{1,2}):(\d{2})\s*(AM|PM)$', caseSensitive: false)
        .firstMatch(v.trim());
    if (m12 != null) {
      var h = int.parse(m12.group(1)!) % 12;
      if (m12.group(3)!.toUpperCase() == 'PM') h += 12;
      return '${h.toString().padLeft(2, '0')}:${m12.group(2)}';
    }
    final m24 = RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$').firstMatch(v.trim());
    if (m24 != null) return v.trim();
    return v.trim();
  }

  /// `17:00` → `5:00 PM` (the prototype's display form).
  static String _t12(String v) {
    final m = RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$').firstMatch(v.trim());
    if (m == null) return v;
    var h = int.parse(m.group(1)!);
    final ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 == 0 ? 12 : h % 12;
    return '$h:${m.group(2)} $ap';
  }

  @override
  void initState() {
    super.initState();
    _loadContext();
    _loadSettings();
    _loadLog();
  }

  /// GET /school/attendance-alerts — the saved toggles (or the documented
  /// defaults with `configured:false` when the school never saved).
  Future<void> _loadSettings() async {
    final api = widget.api;
    if (api == null) {
      if (mounted) setState(() => _settingsLoading = false);
      return;
    }
    setState(() {
      _settingsLoading = true;
      _syncError = null;
    });
    try {
      final env = await api.attendanceAlertSettings();
      final data = (env['data'] is Map)
          ? Map<String, dynamic>.from(env['data'] as Map)
          : <String, dynamic>{};
      final s = (data['settings'] is Map)
          ? Map<String, dynamic>.from(data['settings'] as Map)
          : <String, dynamic>{};
      final on = (s['on'] is Map)
          ? Map<String, dynamic>.from(s['on'] as Map)
          : <String, dynamic>{};
      if (!mounted) return;
      setState(() {
        bool b(String k, bool dflt) => s[k] is bool ? s[k] as bool : dflt;
        _master = b('master', true);
        _callClip = b('callClip', true);
        _smsDaily = b('smsDaily', true);
        _dailySummary = b('dailySummary', true);
        _quiet = b('quiet', false);
        _onPresent = on['Present'] is bool ? on['Present'] as bool : true;
        _onAbsent = on['Absent'] is bool ? on['Absent'] as bool : true;
        _onLeave = on['Leave'] is bool ? on['Leave'] as bool : false;
        if (s['smsTime'] is String) _smsTime = _t12(s['smsTime'] as String);
        if (s['summaryTime'] is String) {
          _summaryTime = _t12(s['summaryTime'] as String);
        }
        _configured = data['configured'] == true;
        _updatedAt = data['updatedAt'] as String?;
        _settingsLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _settingsLoading = false;
        _syncError = 'Could not load the saved alert settings '
            '(GET /school/attendance-alerts). Server said: '
            '${e.toString().replaceFirst('Exception: ', '')}';
      });
    }
  }

  /// GET /school/attendance-alerts/log — what was actually sent (real rows).
  Future<void> _loadLog() async {
    final api = widget.api;
    if (api == null) {
      if (mounted) setState(() => _logLoading = false);
      return;
    }
    setState(() => _logLoading = true);
    try {
      final rows = await api.attendanceAlertLog();
      if (!mounted) return;
      setState(() {
        _log = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _logLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _log = const [];
        _logLoading = false;
      });
    }
  }

  /// PUT /school/attendance-alerts — persist the toggles/thresholds.
  Future<void> _save() async {
    final api = widget.api;
    if (api == null || _saving) return;
    setState(() {
      _saving = true;
      _syncError = null;
    });
    final body = <String, dynamic>{
      'master': _master,
      'on': {
        'Present': _onPresent,
        'Absent': _onAbsent,
        'Leave': _onLeave,
      },
      'callClip': _callClip,
      'smsDaily': _smsDaily,
      'dailySummary': _dailySummary,
      'smsTime': _t24(_smsTime),
      'summaryTime': _t24(_summaryTime),
      'quiet': _quiet,
    };
    try {
      final env = await api.saveAttendanceAlertSettings(body);
      final data = (env['data'] is Map)
          ? Map<String, dynamic>.from(env['data'] as Map)
          : <String, dynamic>{};
      if (!mounted) return;
      setState(() {
        _saving = false;
        _configured = true;
        _updatedAt = data['updatedAt'] as String?;
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Alert settings saved to the school '
            '($_onCount of 3 statuses on'
            '${_updatedAt == null ? '' : ' · ${_updatedAt!.replaceFirst('T', ' ').split('.').first} UTC'}).'),
      ));
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _syncError = 'Alert settings not saved. Server said: '
            '${e.toString().replaceFirst('Exception: ', '')}';
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Alert settings not saved. Server said: '
            '${e.toString().replaceFirst('Exception: ', '')}'),
      ));
    }
  }

  /// Time picker for the two schedule rows (prototype `attalert-smstime` /
  /// `attalert-summarytime`). Returns the prototype's `5:00 PM` display form.
  Future<String?> _pickTime(BuildContext context, String current) async {
    final m = RegExp(r'^(\d{1,2}):(\d{2})\s*(AM|PM)$', caseSensitive: false)
        .firstMatch(current.trim());
    var h = 8;
    var min = 30;
    if (m != null) {
      h = int.parse(m.group(1)!) % 12;
      if (m.group(3)!.toUpperCase() == 'PM') h += 12;
      min = int.parse(m.group(2)!);
    }
    final picked =
        await showTimePicker(context: context, initialTime: TimeOfDay(hour: h, minute: min));
    if (picked == null) return null;
    final ap = picked.hour >= 12 ? 'PM' : 'AM';
    final h12 = picked.hour % 12 == 0 ? 12 : picked.hour % 12;
    return '$h12:${picked.minute.toString().padLeft(2, '0')} $ap';
  }

  Future<void> _loadContext() async {
    final api = widget.api;
    if (api == null) {
      if (mounted) setState(() => _ctxLoading = false);
      return;
    }
    try {
      final profile = await api.schoolProfile();
      final summary = await api.attendanceSummary({'att_date': _fmt(DateTime.now())});
      if (!mounted) return;
      final classes = (summary['classes'] as List?) ?? const [];
      var t = 0, p = 0, a = 0, l = 0;
      for (final c in classes) {
        final m = (c as Map).cast<String, dynamic>();
        t += (m['total'] as num?)?.toInt() ?? 0;
        p += (m['present'] as num?)?.toInt() ?? 0;
        a += (m['absent'] as num?)?.toInt() ?? 0;
        l += (m['late'] as num?)?.toInt() ?? 0;
      }
      setState(() {
        _schoolName = '${profile['schoolName'] ?? _schoolName}';
        _total = t;
        _present = p;
        _absent = a;
        _late = l;
        _ctxLoading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _ctxLoading = false);
    }
  }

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
        // REAL aggregate for today (GET /attendance/summary) — the numbers these
        // alerts are actually about. No marks today → honest message, not 0.
        Container(
          margin: const EdgeInsets.only(top: 12),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          decoration: BoxDecoration(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.fact_check_outlined, size: 18, color: cs.primary),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  _ctxLoading
                      ? 'Loading today’s attendance…'
                      : (_total == null || _total == 0)
                          ? 'Today’s attendance is not available yet — no class '
                              'marks recorded for today.'
                          : 'Today: $_present present · $_absent absent · '
                              '$_late late of $_total marked.',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant),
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
        _statusRow(context, 'Present', 'Call when marked present', prOkDeep,
            _onPresent, _master ? (v) => setState(() => _onPresent = v) : null),
        _statusRow(context, 'Absent', 'Call when marked absent', prErrDeep,
            _onAbsent, _master ? (v) => setState(() => _onAbsent = v) : null),
        _statusRow(context, 'Leave', 'Call when leave is approved', prAmber,
            _onLeave, _master ? (v) => setState(() => _onLeave = v) : null),
        SectionHead('Delivery',
            trailing: Text('channels',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
        _toggleRow(context, 'Voice call (clip)', 'Parents hear it as an incoming call',
            _callClip, _master ? (v) => setState(() => _callClip = v) : null),
        _toggleRow(context, 'Daily SMS', 'Free SMS on parents’ mobile',
            _smsDaily, _master ? (v) => setState(() => _smsDaily = v) : null),
        _toggleRow(context, 'Daily summary', 'One digest of the day’s attendance',
            _dailySummary, _master ? (v) => setState(() => _dailySummary = v) : null),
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
                  onTap: _master
                      ? () async {
                          final t = await _pickTime(context, _smsTime);
                          if (t != null) setState(() => _smsTime = t);
                        }
                      : null,
                ),
                const Divider(height: 1),
                ListTile(
                  leading: Icon(Icons.check, size: 20, color: cs.primary),
                  title: Text('Free daily SMS — attendance summary sent to each parent’s mobile at no cost.',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  trailing: Text(
                      _logLoading
                          ? '…'
                          : '$_sentToday sent today',
                      style: TextStyle(
                          fontSize: M3Type.small,
                          fontWeight: FontWeight.w700,
                          color: cs.primary)),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                  child: Text(
                    _log.isEmpty
                        ? 'The send log (GET /school/attendance-alerts/log) has 0 '
                            'rows — no SMS/call sender writes it yet, so nothing is '
                            'counted that did not happen.'
                        : 'Last send: ${_log.first['sentAt'] ?? '—'} · '
                            '${_log.first['channel'] ?? '—'} · '
                            '${_log.first['status'] ?? '—'} · '
                            '${_log.first['phoneMasked'] ?? '—'}',
                    style: TextStyle(fontSize: 11, color: cs.outline),
                  ),
                ),
              ],
            ),
          ),
          _smsPreview(cs),
        ],
        if (_dailySummary)
          Container(
            margin: const EdgeInsets.only(top: 12),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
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
                TextButton(
                  onPressed: () async {
                    final t = await _pickTime(context, _summaryTime);
                    if (t != null) setState(() => _summaryTime = t);
                  },
                  child: Text('$_summaryTime ▾',
                      style: TextStyle(
                          fontSize: M3Type.body,
                          fontWeight: FontWeight.w700,
                          color: cs.primary)),
                ),
              ],
            ),
          ),
        const SizedBox(height: 12),
        _toggleRow(context, 'Quiet hours', 'No calls 9 PM – 7 AM',
            _quiet, _master ? (v) => setState(() => _quiet = v) : null),
        const SizedBox(height: 8),
        Text(
          'Settings apply to the Principal & Super Principal apps and drive what parents receive. Attendance data itself is managed in the Attendance module.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant, height: 1.4),
        ),
        const SizedBox(height: 10),
        Text(
          _settingsLoading
              ? 'Loading the saved alert settings…'
              : _configured
                  ? 'Saved on the school’s server for this campus'
                      '${_updatedAt == null ? '' : ' · ${_updatedAt!.replaceFirst('T', ' ').split('.').first} UTC'}'
                  : 'No saved settings yet — these are the documented defaults '
                      '(GET /school/attendance-alerts · configured:false).',
          style: TextStyle(fontSize: M3Type.small, color: cs.outline),
        ),
        if (_syncError != null)
          PrBanner(
            icon: Icons.cloud_off_outlined,
            child: Text(_syncError!,
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(
              child: PrButton('Reset', outlined: true, onTap: _saving
                  ? null
                  : () {
                      // Reset = re-read the school's saved document.
                      _loadSettings();
                    }),
            ),
            const SizedBox(width: 12),
            Expanded(
              flex: 2,
              child: PrButton(
                  _saving ? 'Saving…' : 'Save ($_onCount of 3 statuses)',
                  icon: Icons.check,
                  onTap: _saving ? null : _save),
            ),
          ],
        ),
      ],
    );
  }

  Widget _toggleRow(BuildContext context, String title, String sub, bool value,
      ValueChanged<bool>? onChanged) {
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
      bool value, ValueChanged<bool>? onChanged) {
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
                  '$_schoolName: Dear Parent, <Student name> was marked <Status> on <date, time>. For quick update use the EdumID app.',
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
