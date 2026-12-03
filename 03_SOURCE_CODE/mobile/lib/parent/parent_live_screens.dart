import 'package:flutter/material.dart';

import '../api.dart';
import '../principal/principal_widgets.dart';

/// Faithful port of the prototype's `screenNotifications()` — but LIVE.
///
/// This is the ONE parent surface wired to a real endpoint, because its guard
/// provably permits ANY authenticated role (verified against the live backend
/// on 127.0.0.1:3000 by guard inspection of
/// `backend/src/modules/notifications/notifications.controller.ts`):
///
///   GET  /api/notifications          — no @RequireScope / no permission key →
///                                      user-scoped; the signed-in PARENT's own
///                                      in-app notifications.
///   POST /api/notifications/:id/read — same, mark ONE of the caller's own read.
///
/// Everything else on the Parent app is honest-blocked: the backend has NO
/// parent-scoped ward / ID-card / attendance / notices / verification /
/// correction endpoints (see `parent_app.dart`). `POST /notifications/dispatch`
/// is admin-only and there is NO mark-all endpoint — so "Mark all read"
/// honest-blocks rather than faking a bulk write (R-1/R-2).
class ParentNotificationsLiveScreen extends StatefulWidget {
  const ParentNotificationsLiveScreen({
    super.key,
    required this.api,
    required this.onBlocked,
  });
  final Api api;
  final void Function(String title, String reason) onBlocked;

  @override
  State<ParentNotificationsLiveScreen> createState() =>
      _ParentNotificationsLiveScreenState();
}

class _ParentNotificationsLiveScreenState
    extends State<ParentNotificationsLiveScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;
  String? _error;
  final Set<String> _readIds = {};

  bool _isRead(Map<String, dynamic> n) =>
      n['read_at'] != null ||
      n['readAt'] != null ||
      '${n['status'] ?? ''}' == 'read' ||
      _readIds.contains('${n['id']}');

  int get _unread => _items.where((n) => !_isRead(n)).length;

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
      final data = await widget.api.notifications();
      if (!mounted) return;
      final raw = data['notifications'];
      setState(() {
        _items = raw is List
            ? raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
            : <Map<String, dynamic>>[];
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

  Future<void> _markOne(Map<String, dynamic> n) async {
    final id = '${n['id']}';
    try {
      await widget.api.markNotificationRead(id);
      if (!mounted) return;
      setState(() => _readIds.add(id));
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark notification read',
          'POST /api/notifications/$id/read failed: $e. Nothing was marked.');
    }
  }

  void _markAll() {
    // There is NO mark-all endpoint for in-app notifications (the only bulk
    // route, POST /api/notifications/dispatch, is an admin delivery worker).
    widget.onBlocked(
        'Mark all read',
        'No bulk mark-read endpoint exists for in-app notifications. Only '
            'POST /api/notifications/:id/read (one at a time) is available to '
            'your account, so nothing was bulk-marked.');
  }

  String _when(Map<String, dynamic> n) {
    final raw = (n['created_at'] ?? n['createdAt']) as String?;
    if (raw == null || raw.isEmpty) return '';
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
      items: _items,
      onRetry: _load,
      emptyIcon: Icons.notifications_none,
      emptyTitle: 'No notifications',
      emptySub: 'Your in-app notifications appear here, live from GET '
          '/api/notifications (user-scoped to your parent account).',
      emptyAction: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
      builder: (context, items) => ListView(
          padding: const EdgeInsets.all(12),
          children: [
        Row(children: [
          Expanded(
              child: Text('Notifications', style: theme.textTheme.titleLarge)),
          PrPill(_unread == 0 ? 'All read' : '$_unread unread'),
        ]),
        const SizedBox(height: 8),
        Text(
            'ID-card workflow and bus updates for your wards, live from GET '
            '/api/notifications. Tap a row to mark it read.',
            style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        Card(
          child: Column(children: [
            for (final n in _items)
              ListTile(
                leading: Icon(
                    _isRead(n) ? Icons.notifications_none : Icons.notifications,
                    color: _isRead(n)
                        ? theme.colorScheme.outline
                        : theme.colorScheme.primary),
                title: Text('${n['title'] ?? n['event_key'] ?? ''}',
                    style: TextStyle(
                        fontWeight:
                            _isRead(n) ? FontWeight.w400 : FontWeight.w700)),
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
