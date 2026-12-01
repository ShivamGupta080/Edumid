/// Teacher role screens — demo data, Material You, single-campus.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../school/school_data.dart';
import '../school/school_screens.dart';

/// Dashboard: classes + today's attendance quick view.
class TeacherHomeScreen extends StatelessWidget {
  const TeacherHomeScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('My Classes', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        Card(
          child: ListTile(
            leading: const Icon(Icons.class_),
            title: Text('Class ${agg.c.classes} — Section A'),
            subtitle: Text('Demo · ${(agg.totalStudents / agg.totalClasses).round()} students'),
          ),
        ),
        const SizedBox(height: 12),
        Text('Today', style: theme.textTheme.titleMedium),
        const SizedBox(height: 8),
        Card(
          child: ListTile(
            leading: const Icon(Icons.fact_check),
            title: const Text('Attendance'),
            subtitle: Text('${agg.presentToday}/${agg.totalStudents} present (demo)'),
            trailing: const Icon(Icons.chevron_right),
          ),
        ),
      ],
    );
  }
}

/// Classes list.
class TeacherClassesScreen extends StatelessWidget {
  const TeacherClassesScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Classes',
        icon: Icons.class_,
        agg: agg,
        subtitle: (a) => '${a.totalClasses} classes · ${a.totalStudents} students (demo)',
      );
}

/// Students list.
class TeacherStudentsScreen extends StatelessWidget {
  const TeacherStudentsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Students',
        icon: Icons.school,
        agg: agg,
        subtitle: (a) => '${a.totalStudents} students · ${a.totalClasses} classes (demo)',
      );
}

/// Attendance marking (C16/C34) — contract-backed via [Api].
///
/// The Class Teacher picks an assigned class + date (default today), loads the
/// real roster, marks each student P/A/L (default Present), and submits via
/// POST /attendance/bulk. A class the caller is not assigned to is rejected by
/// the backend (CLASS_NOT_ASSIGNED 403) and the real error is surfaced to the
/// UI — never faked. Today's counts come from GET /attendance/summary when the
/// backend returns them (best-effort).
class TeacherAttendanceScreen extends StatefulWidget {
  const TeacherAttendanceScreen({super.key, required this.api});
  final Api api;

  @override
  State<TeacherAttendanceScreen> createState() =>
      _TeacherAttendanceScreenState();
}

class _TeacherAttendanceScreenState extends State<TeacherAttendanceScreen> {
  final TextEditingController _dateCtrl = TextEditingController();
  DateTime _date = DateTime.now();
  List<dynamic> _classes = const [];
  String? _classId;
  List<_MarkRow> _rows = const [];
  bool _loadingClasses = true;
  bool _loadingRoster = false;
  bool _submitting = false;
  String? _error;
  String? _summaryText;

  /// UI label -> backend value (C16: only present | absent | late).
  static const List<(String, String)> _statusOptions = [
    ('P', 'present'),
    ('A', 'absent'),
    ('L', 'late'),
  ];

  @override
  void initState() {
    super.initState();
    _dateCtrl.text = _fmtDate(_date);
    _loadClasses();
  }

  @override
  void dispose() {
    _dateCtrl.dispose();
    super.dispose();
  }

  static String _fmtDate(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  Future<void> _loadClasses() async {
    setState(() {
      _loadingClasses = true;
      _error = null;
    });
    try {
      final classes = await widget.api.schoolClasses();
      if (!mounted) return;
      setState(() {
        _classes = classes;
        _loadingClasses = false;
        if (_classId == null && classes.isNotEmpty) {
          _classId = '${classes.first['id']}';
        }
      });
      if (_classId != null) _loadRoster();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadingClasses = false;
        _error = 'Could not load classes: $e';
      });
    }
  }

  Future<void> _loadRoster() async {
    final cid = _classId;
    if (cid == null || cid.isEmpty) return;
    setState(() {
      _loadingRoster = true;
      _error = null;
    });
    try {
      final roster = await widget.api.attendanceRoster(cid);
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in roster)
            _MarkRow(
              id: '${r['id']}',
              name: '${r['fullName'] ?? ''}',
              roll: r['rollNo']?.toString(),
              admission: r['admissionNo']?.toString(),
            ),
        ];
        _loadingRoster = false;
      });
      _loadSummary();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadingRoster = false;
        _rows = const [];
        _error = '$e'; // surfaces the real backend error (e.g. CLASS_NOT_ASSIGNED)
      });
    }
  }

  Future<void> _loadSummary() async {
    final cid = _classId;
    if (cid == null || cid.isEmpty) return;
    try {
      final s = await widget.api.attendanceSummary({
        'class_id': cid,
        'att_date': _fmtDate(_date),
      });
      if (!mounted) return;
      final classes = s['classes'];
      if (classes is List && classes.isNotEmpty) {
        final c = classes.first;
        setState(() {
          _summaryText = 'Present ${c['present'] ?? 0} · '
              'Absent ${c['absent'] ?? 0} · Late ${c['late'] ?? 0} · '
              'Total ${c['total'] ?? 0}';
        });
      } else {
        setState(() => _summaryText = null);
      }
    } catch (_) {
      // Summary is best-effort; the roster is the source of truth.
      if (!mounted) return;
      setState(() => _summaryText = null);
    }
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime(2035),
    );
    if (picked == null || !mounted) return;
    setState(() {
      _date = picked;
      _dateCtrl.text = _fmtDate(picked);
    });
    _loadSummary();
  }

  Future<void> _submit() async {
    final cid = _classId;
    if (cid == null || cid.isEmpty || _rows.isEmpty || _submitting) return;
    setState(() => _submitting = true);
    try {
      await widget.api.bulkAttendance({
        'class_id': cid,
        'att_date': _fmtDate(_date),
        'marks': [
          for (final r in _rows) {'student_id': r.id, 'status': r.status},
        ],
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Attendance saved for this class')),
      );
      await _loadRoster();
      _loadSummary();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not save: $e')),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Attendance', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        if (_loadingClasses)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 24),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_classes.isEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                _error ?? 'No classes found. Check your connection and retry.',
                style: theme.textTheme.bodySmall,
              ),
            ),
          )
        else ...[
          DropdownButtonFormField<String>(
            value: _classId,
            decoration: const InputDecoration(
              labelText: 'Class',
              border: OutlineInputBorder(),
            ),
            items: [
              for (final c in _classes)
                DropdownMenuItem<String>(
                  value: '${c['id']}',
                  child: Text(
                    '${c['name'] ?? c['classScope'] ?? c['id']}',
                  ),
                ),
            ],
            onChanged: (v) {
              setState(() => _classId = v);
              _loadRoster();
            },
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _dateCtrl,
            readOnly: true,
            onTap: _pickDate,
            decoration: const InputDecoration(
              labelText: 'Date',
              border: OutlineInputBorder(),
              suffixIcon: Icon(Icons.calendar_today),
            ),
          ),
          const SizedBox(height: 8),
          if (_summaryText != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(_summaryText!, style: theme.textTheme.bodySmall),
            ),
          if (_loadingRoster)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_error != null)
            Card(
              color: theme.colorScheme.errorContainer,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text(
                  _error!,
                  style: TextStyle(color: theme.colorScheme.onErrorContainer),
                ),
              ),
            )
          else if (_rows.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(12),
                child: Text('No students in this class.'),
              ),
            )
          else ...[
            for (final r in _rows)
              Card(
                child: Padding(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(r.name, style: theme.textTheme.bodyLarge),
                            Text(
                              'Roll ${r.roll ?? '—'} · ${r.admission ?? ''}',
                              style: theme.textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                      SegmentedButton<String>(
                        segments: [
                          for (final (label, value) in _statusOptions)
                            ButtonSegment<String>(
                              value: value,
                              label: Text(label),
                            ),
                        ],
                        selected: {r.status},
                        onSelectionChanged: (s) {
                          if (s.isNotEmpty) {
                            setState(() => r.status = s.first);
                          }
                        },
                        showSelectedIcon: false,
                        style: const ButtonStyle(
                          visualDensity: VisualDensity.compact,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            const SizedBox(height: 8),
            FilledButton.icon(
              onPressed: _submitting ? null : _submit,
              icon: _submitting
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.save),
              label: Text(_submitting ? 'Saving…' : 'Submit attendance'),
            ),
          ],
        ],
      ],
    );
  }
}

/// One roster row with the teacher's chosen mark (default Present).
class _MarkRow {
  _MarkRow({
    required this.id,
    required this.name,
    this.roll,
    this.admission,
  });
  final String id;
  final String name;
  final String? roll;
  final String? admission;
  String status = 'present';
}

/// Attendance detail drill-down.
class TeacherAttDetailScreen extends StatelessWidget {
  const TeacherAttDetailScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Attendance Detail',
        icon: Icons.fact_check,
        agg: agg,
        subtitle: (a) => '${a.presentToday}/${a.totalStudents} today (demo)',
      );
}

/// Corrections queue.
class TeacherCorrectionsScreen extends StatelessWidget {
  const TeacherCorrectionsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Corrections',
        icon: Icons.edit,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 50} pending (demo)',
      );
}

/// Correction detail.
class TeacherCorrDetailScreen extends StatelessWidget {
  const TeacherCorrDetailScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Correction',
        icon: Icons.edit,
        agg: agg,
        subtitle: (a) => 'Demo · photo/name correction request',
      );
}

/// Proof review.
class TeacherProofScreen extends StatelessWidget {
  const TeacherProofScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Proof',
        icon: Icons.verified_user,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 40} to review (demo)',
      );
}

/// Verify screen.
class TeacherVerifyScreen extends StatelessWidget {
  const TeacherVerifyScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Verify',
        icon: Icons.qr_code_scanner,
        agg: agg,
        subtitle: (a) => 'Demo · scan a student QR to verify',
      );
}

/// Reprint requests.
class TeacherReprintScreen extends StatelessWidget {
  const TeacherReprintScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Reprint',
        icon: Icons.content_copy,
        agg: agg,
        subtitle: (a) => '${a.totalStudents ~/ 60} requests (demo)',
      );
}

/// Reprint detail.
class TeacherReprintDetailScreen extends StatelessWidget {
  const TeacherReprintDetailScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Reprint Detail',
        icon: Icons.content_copy,
        agg: agg,
        subtitle: (a) => 'Demo · reprint request detail',
      );
}

/// Products.
class TeacherProductsScreen extends StatelessWidget {
  const TeacherProductsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Products',
        icon: Icons.inventory_2,
        agg: agg,
        subtitle: (a) => '${(a.totalStudents ~/ 10) + 4} SKUs (demo)',
      );
}

/// Product detail.
class TeacherProductScreen extends StatelessWidget {
  const TeacherProductScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Product',
        icon: Icons.inventory_2,
        agg: agg,
        subtitle: (a) => 'Demo · ID card · ₹110',
      );
}

/// Reports.
class TeacherReportsScreen extends StatelessWidget {
  const TeacherReportsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Reports',
        icon: Icons.bar_chart,
        agg: agg,
        subtitle: (a) => 'Attendance ${a.attendancePct.toStringAsFixed(1)}% (demo)',
      );
}

/// Timetable.
class TeacherTimetableScreen extends StatelessWidget {
  const TeacherTimetableScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Timetable',
        icon: Icons.calendar_today,
        agg: agg,
        subtitle: (a) => 'Demo · ${a.totalClasses} periods today',
      );
}

/// Social.
class TeacherSocialScreen extends StatelessWidget {
  const TeacherSocialScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Social',
        icon: Icons.share,
        agg: agg,
        subtitle: (a) => 'Demo · class posts',
      );
}

/// Support.
class TeacherSupportScreen extends StatelessWidget {
  const TeacherSupportScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Support',
        icon: Icons.support_agent,
        agg: agg,
        subtitle: (a) => 'Demo · help & contact',
      );
}

/// Notifications.
class TeacherNotificationsScreen extends StatelessWidget {
  const TeacherNotificationsScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Notifications',
        icon: Icons.notifications,
        agg: agg,
        subtitle: (a) => 'Demo · ${a.totalClasses ~/ 4} new',
      );
}

/// Data home.
class TeacherDataHomeScreen extends StatelessWidget {
  const TeacherDataHomeScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Data',
        icon: Icons.storage,
        agg: agg,
        subtitle: (a) => 'Demo · ${a.totalStudents} records',
      );
}

/// Profile.
class TeacherProfileScreen extends StatelessWidget {
  const TeacherProfileScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => SchoolListScreen(
        title: 'Profile',
        icon: Icons.person,
        agg: agg,
        subtitle: (a) => 'Demo · ${a.c.principal}',
      );
}

/// Add student (demo form).
class TeacherAddStudentScreen extends StatelessWidget {
  const TeacherAddStudentScreen({super.key, required this.agg});
  final SchoolAgg agg;

  @override
  Widget build(BuildContext context) => const SchoolFormScreen(
        title: 'Add Student',
        icon: Icons.person_add,
        fields: ['Full name', 'Class', 'Section', 'Guardian'],
        submitLabel: 'Add student',
      );
}
