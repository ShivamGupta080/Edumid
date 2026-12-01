import 'package:flutter/material.dart';

import '../api.dart';

/// STAFF gate-scan screen (PRS §15.3 Staff ops).
///
/// Records an entry/exit scan via POST /staff/gate-scan using the real
/// [GateScanDto] fields and shows the actual server response.
///
/// C28: the server returns identification fields only (name, admission no,
/// roll no) — parent phone / address / DOB are withheld server-side, so this
/// screen never fabricates rows and never shows withheld fields.
class GateScanScreen extends StatefulWidget {
  const GateScanScreen({super.key, required this.api});

  final Api api;

  @override
  State<GateScanScreen> createState() => _GateScanScreenState();
}

class _GateScanScreenState extends State<GateScanScreen> {
  final _idCtrl = TextEditingController();
  final _qrCtrl = TextEditingController();
  final _gateCtrl = TextEditingController();
  String _direction = 'in';
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _idCtrl.dispose();
    _qrCtrl.dispose();
    _gateCtrl.dispose();
    super.dispose();
  }

  /// Strip the "Exception: " prefix the [Api] helpers throw.
  String _clean(Object e) => e.toString().replaceFirst('Exception: ', '');

  Future<void> _submit() async {
    final id = _idCtrl.text.trim();
    final qr = _qrCtrl.text.trim();
    final gate = _gateCtrl.text.trim();
    if (id.isEmpty && qr.isEmpty) {
      setState(() {
        _error = 'Enter a student ID or a QR code.';
        _result = null;
      });
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _result = null;
    });
    try {
      // Real GateScanDto: {student_id?, qr_token?, direction, gate?}.
      final body = <String, dynamic>{
        'direction': _direction,
        if (id.isNotEmpty) 'student_id': id,
        if (qr.isNotEmpty) 'qr_token': qr,
        if (gate.isNotEmpty) 'gate': gate,
      };
      final res = await widget.api.gateScan(body);
      if (!mounted) return;
      setState(() {
        _result = res;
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
        title: const Text('Gate scan'),
        backgroundColor: scheme.primary,
        foregroundColor: scheme.onPrimary,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Record an entry / exit scan (POST /staff/gate-scan)',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _idCtrl,
            keyboardType: TextInputType.text,
            decoration: const InputDecoration(
              labelText: 'Student ID',
              hintText: 'e.g. student id or admission no',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _qrCtrl,
            decoration: const InputDecoration(
              labelText: 'QR code (optional)',
              hintText: 'Signed QR token, alternative to student ID',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 12),
          Text('Direction', style: Theme.of(context).textTheme.labelLarge),
          const SizedBox(height: 8),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'in', label: Text('In'), icon: Icon(Icons.login)),
              ButtonSegment(value: 'out', label: Text('Out'), icon: Icon(Icons.logout)),
            ],
            selected: {_direction},
            onSelectionChanged: (s) => setState(() => _direction = s.first),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _gateCtrl,
            decoration: const InputDecoration(
              labelText: 'Gate (optional)',
              hintText: 'e.g. Main Gate',
              border: OutlineInputBorder(),
            ),
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: _busy ? null : _submit,
            icon: _busy
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.qr_code_scanner),
            label: Text(_busy ? 'Recording…' : 'Record scan'),
          ),
          const SizedBox(height: 12),
          // Honest C28 note — no withheld fields, no fabricated rows.
          Text(
            'Only name, admission no & roll no are returned (C28). '
            'Parent phone / address / DOB are withheld by the server.',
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
          if (_result != null) ...[
            const SizedBox(height: 16),
            _ResultCard(data: _result!),
          ],
        ],
      ),
    );
  }
}

/// Renders the real POST /staff/gate-scan `data` response.
class _ResultCard extends StatelessWidget {
  const _ResultCard({required this.data});

  final Map<String, dynamic> data;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final student = data['student'];
    final studentMap = student is Map ? student : const <dynamic, dynamic>{};
    final name = studentMap['name']?.toString() ?? '—';
    final admissionNo = studentMap['admission_no']?.toString() ?? '—';
    final rollNo = studentMap['roll_no']?.toString() ?? '—';
    final accepted = data['accepted'] == true;
    return Card(
      color: accepted ? scheme.primaryContainer : scheme.errorContainer,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  accepted ? Icons.check_circle : Icons.cancel,
                  color: accepted ? scheme.onPrimaryContainer : scheme.onErrorContainer,
                ),
                const SizedBox(width: 8),
                Text(
                  accepted ? 'Scan accepted' : 'Scan rejected',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text('Name: $name'),
            Text('Admission no: $admissionNo'),
            Text('Roll no: $rollNo'),
            Text('Direction: ${data['direction'] ?? '—'}'),
            Text('Gate: ${data['gate'] ?? '—'}'),
            Text('Scanned at: ${data['scanned_at'] ?? '—'}'),
            Text('Persisted: ${data['persisted'] ?? '—'}'),
          ],
        ),
      ),
    );
  }
}
