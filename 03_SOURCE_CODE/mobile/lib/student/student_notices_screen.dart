import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';

/// Faithful port of the prototype's `screenNotices()` — the LIVE notifications
/// inbox. Wired to the endpoints whose guard provably permits the `student`
/// role (verified against the live backend on 127.0.0.1:3000):
///
///   GET   /api/school/notices        200  client-scoped school notices
///   PATCH /api/school/notices/:id/read        200  mark one read (0028)
///   PATCH /api/school/notices/read-all        200  mark all read (0028)
///
/// `PATCH .../:id/read` is confirmed by guard inspection (same `@RequireScope
/// ('client')` route family as read-all, no extra permission key) and the
/// read-all path was exercised live (200 {data:{marked:0}} on an empty inbox).
class StudentNoticesLiveScreen extends StatefulWidget {
  const StudentNoticesLiveScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StudentNoticesLiveScreen> createState() => _StudentNoticesLiveScreenState();
}

class _StudentNoticesLiveScreenState extends State<StudentNoticesLiveScreen> {
  List<Map<String, dynamic>> _notices = [];
  bool _loading = true;
  String? _error;
  final Set<String> _readIds = {};

  bool _isRead(Map<String, dynamic> n) =>
      n['readAt'] != null || _readIds.contains('${n['id']}');

  int get _unread => _notices.where((n) => !_isRead(n)).length;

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
      final rows = await widget.api.studentNotices();
      if (!mounted) return;
      setState(() {
        _notices = rows.map((e) => Map<String, dynamic>.from(e as Map)).toList();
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

  Future<void> _markAll() async {
    try {
      await widget.api.studentMarkAllNoticesRead();
      if (!mounted) return;
      setState(() => _readIds.addAll(_notices.map((n) => '${n['id']}')));
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('All notices marked read')));
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark all read',
          'PATCH /api/school/notices/read-all failed: $e. Nothing was marked.');
    }
  }

  Future<void> _markOne(Map<String, dynamic> n) async {
    final id = '${n['id']}';
    try {
      await widget.api.studentMarkNoticeRead(id);
      if (!mounted) return;
      setState(() => _readIds.add(id));
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark notice read',
          'PATCH /api/school/notices/$id/read failed: $e. Nothing was marked.');
    }
  }

  String _when(Map<String, dynamic> n) {
    final raw = n['createdAt'];
    if (raw is! String || raw.isEmpty) return '';
    final d = DateTime.tryParse(raw);
    if (d == null) return raw;
    return '${d.day}/${d.month}/${d.year}';
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return PrAsync(
      loading: _loading,
      error: _error,
      items: _notices,
      onRetry: _load,
      emptyIcon: Icons.notifications_none,
      emptyTitle: 'No notifications',
      emptySub: 'School alerts and announcements appear here (GET '
          '/api/school/notices). Fee-related notices appear only when '
          'authorised and enabled.',
      emptyAction: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
      builder: (context, items) => ListView(padding: const EdgeInsets.all(12), children: [
        Row(children: [
          Expanded(child: Text('Notifications', style: theme.textTheme.titleLarge)),
          PrPill('$_unread unread'),
        ]),
        const SizedBox(height: 8),
        Text(
            'School alerts and announcements, live from GET /api/school/notices. '
            'Fee-related notices appear only when authorised and enabled.',
            style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        Card(
          child: Column(children: [
            for (final n in _notices)
              ListTile(
                leading: Icon(
                    _isRead(n) ? Icons.notifications_none : Icons.notifications,
                    color: _isRead(n)
                        ? theme.colorScheme.outline
                        : theme.colorScheme.primary),
                title: Text('${n['title'] ?? ''}',
                    style: TextStyle(
                        fontWeight: _isRead(n)
                            ? FontWeight.w400
                            : FontWeight.w700)),
                subtitle: Text('${n['body'] ?? ''}'),
                isThreeLine: true,
                trailing: Text(_when(n), style: theme.textTheme.bodySmall),
                onTap: _isRead(n) ? null : () => _markOne(n),
              ),
          ]),
        ),
        const SizedBox(height: 12),
        PrButton('Mark all read',
            icon: Icons.done_all,
            outlined: true,
            onTap: _unread == 0 ? null : _markAll),
      ]),
    );
  }
}

/// The M3 destination list for the Student app (prototype `NAV`).
const List<M3Destination> studentNav = [
  M3Destination('student', 'Home', Icons.home_outlined),
  M3Destination('idcard', 'ID Card', Icons.badge_outlined),
  M3Destination('qrverify', 'Verify', Icons.qr_code_2),
  M3Destination('more', 'More', Icons.more_horiz),
];
