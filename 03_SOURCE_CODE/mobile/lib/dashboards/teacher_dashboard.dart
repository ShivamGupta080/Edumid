import 'package:flutter/material.dart';

import '../api.dart';
import 'edumid_drawer.dart';

/// TEACHER dashboard: class roster (reuses the students() fetch) + a "mark"
/// placeholder. role resolved server-side.
class TeacherDashboard extends StatefulWidget {
  const TeacherDashboard({super.key, required this.api, required this.clientId});
  final Api api;
  final String clientId;
  static const String roleLabel = 'Teacher';

  @override
  State<TeacherDashboard> createState() => _TeacherDashboardState();
}

class _TeacherDashboardState extends State<TeacherDashboard> {
  List<dynamic> _students = [];
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final data = await widget.api.students(widget.clientId);
      setState(() { _students = data; _loading = false; });
    } catch (e) {
      setState(() { _error = '$e'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('EdumID — ${TeacherDashboard.roleLabel}'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh))],
      ),
      drawer: const EdumIdDrawer(
          currentRole: 'teacher', roleLabel: TeacherDashboard.roleLabel),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(12),
              children: [
                const Card(
                  child: ListTile(
                    leading: Icon(Icons.fact_check),
                    title: Text('Mark attendance'),
                    subtitle: Text('Placeholder — coming soon.'),
                    trailing: Icon(Icons.chevron_right),
                  ),
                ),
                const SizedBox(height: 8),
                Text('Class roster (${_students.length})',
                    style: Theme.of(context).textTheme.titleMedium),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Text('Roster: $_error',
                        style: const TextStyle(color: Colors.red)),
                  ),
                if (_students.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 16),
                    child: Text('No students in your class yet.'),
                  )
                else
                  ..._students.map((s) {
                    final m = s as Map<String, dynamic>;
                    return ListTile(
                      leading: const Icon(Icons.person),
                      title: Text('${m['full_name'] ?? ''}'),
                      subtitle: Text('Adm: ${m['admission_no'] ?? '-'}'
                          '  Roll: ${m['roll_no'] ?? '-'}'),
                    );
                  }),
              ],
            ),
    );
  }
}
