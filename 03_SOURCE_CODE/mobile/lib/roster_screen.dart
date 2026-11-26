import 'package:flutter/material.dart';
import 'api.dart';

/// Student roster (M3/M7). Tenant-scoped server-side; the app only renders
/// what the API returns for the authenticated vendor's client.
class RosterScreen extends StatefulWidget {
  const RosterScreen({super.key, required this.api, required this.clientId});
  final Api api;
  final String clientId;
  @override
  State<RosterScreen> createState() => _RosterScreenState();
}

class _RosterScreenState extends State<RosterScreen> {
  List<dynamic> _students = [];
  String? _error;
  bool _loading = true;

  @override
  void initState() { super.initState(); _load(); }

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
    return Scaffold(
      appBar: AppBar(title: const Text('Student Roster'), actions: [
        IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
      ]),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!))
              : _students.isEmpty
                  ? const Center(child: Text('No students'))
                  : ListView.builder(
                      itemCount: _students.length,
                      itemBuilder: (_, i) {
                        final s = _students[i] as Map<String, dynamic>;
                        return ListTile(
                          title: Text('${s['full_name'] ?? ''}'),
                          subtitle: Text('Adm: ${s['admission_no'] ?? '-'}  Roll: ${s['roll_no'] ?? '-'}'),
                        );
                      },
                    ),
    );
  }
}
