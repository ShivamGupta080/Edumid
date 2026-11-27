import 'dart:io';

import 'package:flutter/material.dart';
import 'api.dart';
import 'capture_screen.dart';
import 'local_db.dart';
import 'student_record.dart';
import 'sync_service.dart';

/// Student roster (M3/M7). Tenant-scoped server-side; the app only renders
/// what the API returns for the authenticated vendor's client. Offline-captured
/// records live in the local DB and are pushed via "Sync now".
class RosterScreen extends StatefulWidget {
  const RosterScreen({super.key, required this.api, required this.clientId});
  final Api api;
  final String clientId;
  @override
  State<RosterScreen> createState() => _RosterScreenState();
}

class _RosterScreenState extends State<RosterScreen> {
  final LocalDb _db = LocalDb.instance;
  late final SyncService _sync = SyncService(api: widget.api, db: _db);

  List<dynamic> _students = [];
  List<StudentRecord> _offline = [];
  String? _error;
  bool _loading = true;
  bool _syncing = false;
  String? _message;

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
      final data = await widget.api.students(widget.clientId);
      final offline = await _db.all();
      setState(() {
        _students = data;
        _offline = offline;
        _loading = false;
      });
    } catch (e) {
      // Roster may be unreachable offline; still show local records.
      final offline = await _db.all();
      setState(() {
        _error = '$e';
        _offline = offline;
        _loading = false;
      });
    }
  }

  Future<void> _syncNow() async {
    setState(() {
      _syncing = true;
      _message = null;
    });
    final result = await _sync.syncNow(widget.clientId);
    final offline = await _db.all();
    setState(() {
      _syncing = false;
      _offline = offline;
      _message = result.summary;
    });
    if (result.synced > 0) await _load();
  }

  Future<void> _capture() async {
    final saved = await Navigator.of(context).push<bool>(MaterialPageRoute(
      builder: (_) => CaptureScreen(db: _db),
    ));
    if (saved == true) {
      final offline = await _db.all();
      setState(() => _offline = offline);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Student Roster'),
        actions: [
          IconButton(onPressed: _load, icon: const Icon(Icons.refresh)),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(12),
              children: [
                if (_message != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(_message!),
                  ),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text('Roster: $_error',
                        style: const TextStyle(color: Colors.red)),
                  ),
                Text('Offline captures (${_offline.length})',
                    style: Theme.of(context).textTheme.titleMedium),
                ..._offline.map(_offlineTile),
                const SizedBox(height: 16),
                Text('Server roster (${_students.length})',
                    style: Theme.of(context).textTheme.titleMedium),
                if (_students.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 16),
                    child: Text('No students'),
                  )
                else
                  ..._students.map(_serverTile),
              ],
            ),
      floatingActionButton: Row(
        mainAxisAlignment: MainAxisAlignment.end,
        children: [
          FloatingActionButton.extended(
            heroTag: 'capture',
            onPressed: _capture,
            icon: const Icon(Icons.add_a_photo),
            label: const Text('Capture'),
          ),
          const SizedBox(width: 12),
          FloatingActionButton.extended(
            heroTag: 'sync',
            onPressed: _syncing ? null : _syncNow,
            icon: _syncing
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.sync),
            label: const Text('Sync now'),
          ),
        ],
      ),
    );
  }

  Widget _offlineTile(StudentRecord r) {
    final color = switch (r.status) {
      SyncStatus.synced => Colors.green,
      SyncStatus.failed => Colors.red,
      SyncStatus.syncing => Colors.orange,
      SyncStatus.pending => Colors.blueGrey,
    };
    return ListTile(
      leading: r.profilePath != null
          ? ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: Image.file(
                // A missing/corrupt file renders the placeholder rather than
                // crashing the list.
                File(r.profilePath!),
                width: 44,
                height: 44,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => const Icon(Icons.person),
              ),
            )
          : const Icon(Icons.person),
      title: Text(r.fullName),
      subtitle: Text(
          'Adm: ${r.admissionNo} · ${syncStatusLabel(r.status)}'
          '${r.reason == null ? '' : ' · ${r.reason}'}'),
      trailing: Icon(Icons.circle, size: 12, color: color),
    );
  }

  Widget _serverTile(dynamic s) {
    final map = s as Map<String, dynamic>;
    return ListTile(
      title: Text('${map['full_name'] ?? ''}'),
      subtitle:
          Text('Adm: ${map['admission_no'] ?? '-'}  Roll: ${map['roll_no'] ?? '-'}'),
    );
  }
}
