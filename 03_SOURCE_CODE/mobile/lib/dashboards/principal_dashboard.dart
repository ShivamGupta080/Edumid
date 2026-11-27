import 'package:flutter/material.dart';

import '../api.dart';
import 'edumid_drawer.dart';

/// SCHOOL_ADMIN (Principal) dashboard: summary cards (Students, Orders,
/// Approvals) + the school roster. role resolved server-side.
class PrincipalDashboard extends StatefulWidget {
  const PrincipalDashboard(
      {super.key, required this.api, required this.clientId});
  final Api api;
  final String clientId;
  static const String roleLabel = 'Principal';

  @override
  State<PrincipalDashboard> createState() => _PrincipalDashboardState();
}

class _PrincipalDashboardState extends State<PrincipalDashboard> {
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
        title: const Text('EdumID — ${PrincipalDashboard.roleLabel}'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
        actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh))],
      ),
      drawer: const EdumIdDrawer(
          currentRole: 'school_admin', roleLabel: PrincipalDashboard.roleLabel),
      body: ListView(
        padding: const EdgeInsets.all(12),
        children: [
          GridView.count(
            crossAxisCount: 3,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 0.85,
            children: [
              _SummaryCard(
                  icon: Icons.school, label: 'Students', value: '${_students.length}'),
              const _SummaryCard(
                  icon: Icons.receipt_long, label: 'Orders', value: '—'),
              const _SummaryCard(
                  icon: Icons.approval, label: 'Approvals', value: '—'),
            ],
          ),
          const SizedBox(height: 8),
          Text('Roster', style: Theme.of(context).textTheme.titleMedium),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Text('Roster: $_error',
                  style: const TextStyle(color: Colors.red)),
            ),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(16),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_students.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Text('No students yet.'),
            )
          else
            ..._students.map((s) {
              final m = s as Map<String, dynamic>;
              return ListTile(
                leading: const Icon(Icons.person),
                title: Text('${m['full_name'] ?? ''}'),
                subtitle: Text('Adm: ${m['admission_no'] ?? '-'}'),
              );
            }),
        ],
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard(
      {required this.icon, required this.label, required this.value});
  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(8),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: scheme.primary),
            const SizedBox(height: 6),
            Text(value,
                style: const TextStyle(
                    fontSize: 18, fontWeight: FontWeight.bold)),
            const SizedBox(height: 2),
            Text(label,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}
