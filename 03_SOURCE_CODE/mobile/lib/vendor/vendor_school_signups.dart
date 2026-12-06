import 'package:flutter/material.dart';

import '../api.dart';
import 'vendor_theme.dart';

/// Main Vendor approval queue for in-app school signups (owner ruling
/// 2026-12-05). Lists pending requests routed to THIS vendor (GET /school-signup)
/// and lets the vendor approve (→ provisions school + account) or reject.
class VendorSchoolSignupsScreen extends StatefulWidget {
  const VendorSchoolSignupsScreen({
    super.key,
    required this.api,
    required this.onBlocked,
  });
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<VendorSchoolSignupsScreen> createState() => _VendorSchoolSignupsScreenState();
}

class _VendorSchoolSignupsScreenState extends State<VendorSchoolSignupsScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;
  String? _error;
  final Map<String, bool> _busy = {};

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
      final res = await widget.api.listSchoolSignups();
      if (!mounted) return;
      setState(() {
        _items = (res ?? const [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  Future<void> _approve(String id) async {
    setState(() => _busy[id] = true);
    try {
      final res = await widget.api.approveSchoolSignup(id);
      if (!mounted) return;
      if (res != null) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('School approved — account created')));
        _load();
      } else {
        widget.onBlocked('Approve school',
            'Approve failed. Request may already be handled, or the vendor claim is missing.');
      }
    } finally {
      if (mounted) setState(() => _busy[id] = false);
    }
  }

  Future<void> _reject(String id) async {
    setState(() => _busy[id] = true);
    try {
      final res = await widget.api.rejectSchoolSignup(id, reason: 'Rejected by vendor');
      if (!mounted) return;
      if (res != null) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Request rejected')));
        _load();
      } else {
        widget.onBlocked('Reject school', 'Reject failed. Request may already be handled.');
      }
    } finally {
      if (mounted) setState(() => _busy[id] = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('Failed to load school signup requests', style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Text('$_error', style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12)),
              const SizedBox(height: 12),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }
    if (_items.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.how_to_reg_outlined, size: 48, color: cs.onSurfaceVariant),
              const SizedBox(height: 12),
              const Text('No pending school signup requests',
                  style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text('Direct portal signups yahan aate hain (default Main Vendor).',
                  style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12)),
            ],
          ),
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        itemCount: _items.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (context, i) {
          final r = _items[i];
          final id = '${r['id'] ?? ''}';
          final busy = _busy[id] ?? false;
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Expanded(
                      child: Text('${r['school_name'] ?? ''}',
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                    ),
                    Pill('${r['status'] ?? 'pending'}', tone: PillTone.warn),
                  ]),
                  const SizedBox(height: 4),
                  Text('${r['school_code'] ?? ''}',
                      style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12)),
                  const SizedBox(height: 2),
                  Text('${r['email'] ?? ''}',
                      style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12)),
                  const SizedBox(height: 6),
                  Row(children: [
                    Text('Role: ${r['intended_role'] ?? 'school_admin'}',
                        style: TextStyle(fontSize: 12, color: cs.primary)),
                    const Spacer(),
                    TextButton.icon(
                      onPressed: busy ? null : () => _reject(id),
                      icon: const Icon(Icons.close, size: 16),
                      label: const Text('Reject'),
                    ),
                    const SizedBox(width: 4),
                    FilledButton.icon(
                      onPressed: busy ? null : () => _approve(id),
                      icon: busy
                          ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                          : const Icon(Icons.check, size: 16),
                      label: const Text('Approve'),
                    ),
                  ]),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
