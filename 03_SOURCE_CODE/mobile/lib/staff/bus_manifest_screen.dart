import 'package:flutter/material.dart';

import '../api.dart';

/// STAFF bus-manifest screen (PRS §15.4) — route boarding checklist.
///
/// Loads a route's boarding checklist via GET /staff/bus-manifest/:routeId and
/// renders the real rows returned by the server. Read-only.
///
/// C28: identification fields only (name, admission no, roll no, class) —
/// parent phone / address / DOB are withheld server-side, so this screen never
/// fabricates rows and never shows withheld fields.
class BusManifestScreen extends StatefulWidget {
  const BusManifestScreen({super.key, required this.api});

  final Api api;

  @override
  State<BusManifestScreen> createState() => _BusManifestScreenState();
}

class _BusManifestScreenState extends State<BusManifestScreen> {
  final _routeCtrl = TextEditingController();
  bool _busy = false;
  String? _error;
  List<dynamic>? _rows;

  @override
  void dispose() {
    _routeCtrl.dispose();
    super.dispose();
  }

  String _clean(Object e) => e.toString().replaceFirst('Exception: ', '');

  Future<void> _load() async {
    final routeId = _routeCtrl.text.trim();
    if (routeId.isEmpty) {
      setState(() {
        _error = 'Enter a route / class id.';
        _rows = null;
      });
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _rows = null;
    });
    try {
      final rows = await widget.api.busManifest(routeId);
      if (!mounted) return;
      setState(() {
        _rows = rows;
        _busy = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = _clean(e);
        _busy = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Bus manifest'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Route boarding checklist (GET /staff/bus-manifest/:routeId)',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _routeCtrl,
            decoration: const InputDecoration(
              labelText: 'Route / class id',
              hintText: 'e.g. route id or class id',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: _busy ? null : _load,
            icon: _busy
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.directions_bus),
            label: Text(_busy ? 'Loading…' : 'Load'),
          ),
          const SizedBox(height: 12),
          // Honest C28 note — no withheld fields, no fabricated rows.
          Text(
            'Boarding status is a server-side stub until the bus/boarding '
            'table lands. Only identification fields are returned (C28).',
            style: Theme.of(context).textTheme.bodySmall,
          ),
          if (_error != null) ...[
            const SizedBox(height: 16),
            Card(
              color: scheme.errorContainer,
              child: ListTile(
                leading: Icon(Icons.error_outline, color: scheme.onErrorContainer),
                title: Text(
                  _error!,
                  style: TextStyle(color: scheme.onErrorContainer),
                ),
              ),
            ),
          ],
          if (_rows == null && _error == null && !_busy)
            const Card(
              child: ListTile(
                leading: Icon(Icons.directions_bus_outlined),
                title: Text('No manifest loaded'),
                subtitle: Text('Enter a route / class id and tap Load.'),
              ),
            ),
          if (_rows != null && _rows!.isEmpty)
            const Card(
              child: ListTile(
                leading: Icon(Icons.check_circle_outline),
                title: Text('No students on this route'),
                subtitle: Text('The boarding checklist is empty.'),
              ),
            ),
          if (_rows != null) ...[
            const SizedBox(height: 16),
            ..._rows!.map((r) => _ManifestTile(row: r)),
          ],
        ],
      ),
    );
  }
}

/// One real boarding-checklist row from GET /staff/bus-manifest/:routeId.
class _ManifestTile extends StatelessWidget {
  const _ManifestTile({required this.row});

  final dynamic row;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final m = row is Map ? row : const <dynamic, dynamic>{};
    final name = m['name']?.toString() ?? '—';
    final admissionNo = m['admission_no']?.toString() ?? '—';
    final rollNo = m['roll_no']?.toString() ?? '—';
    final classId = m['class_id']?.toString() ?? '—';
    final status = m['status']?.toString() ?? '—';
    final boarding = m['boarding_status']?.toString() ?? 'pending';
    return Card(
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: scheme.surfaceContainerHighest,
          child: const Icon(Icons.person),
        ),
        title: Text(name),
        subtitle: Text('Adm: $admissionNo · Roll: $rollNo · Class: $classId · $status'),
        trailing: Chip(
          label: Text(boarding),
          visualDensity: VisualDensity.compact,
        ),
      ),
    );
  }
}
