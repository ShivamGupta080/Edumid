import 'package:flutter/material.dart';

import '../api.dart';
import '../principal/principal_widgets.dart';

/// Faithful port of the prototype's `screenNotifications()` — but LIVE.
///
/// Wired endpoints (guards verified in
/// `backend/src/modules/notifications/notifications.controller.ts`):
///
///   GET  /api/notifications            — no @RequireScope / no permission key →
///                                       user-scoped; the signed-in PARENT's own
///                                       in-app notifications.
///   POST /api/notifications/:id/read   — same, mark ONE of the caller's own read.
///   POST /api/notifications/mark-all-read — same, mark ALL the caller's own
///                                       unread read; answers `{data:{updated:N}}`
///                                       (0 = nothing was unread, shown honestly).
///
/// The parent's data confirmation is `POST /api/parent/verify` (see
/// `parent_screens.dart` → `ParentVerifyScreen`) with a **snake_case**
/// `student_id` body.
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
  bool _markingAll = false;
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

  Future<void> _markAll() async {
    if (_markingAll) return;
    setState(() => _markingAll = true);
    try {
      // POST /notifications/mark-all-read — user-scoped on the verified token;
      // returns `{updated:N}` (0 = nothing was unread).
      final updated = await widget.api.notificationsMarkAllRead();
      if (!mounted) return;
      for (final n in _items) {
        _readIds.add('${n['id']}');
      }
      await _load();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(updated == 0
              ? 'No unread notifications — nothing to mark.'
              : '$updated notification${updated == 1 ? '' : 's'} marked read.'),
          duration: const Duration(seconds: 4)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Mark all read failed — nothing was marked: $e'),
          duration: const Duration(seconds: 6)));
    } finally {
      if (mounted) setState(() => _markingAll = false);
    }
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
        PrButton(_markingAll ? 'Marking…' : 'Mark all read',
            icon: Icons.done_all,
            outlined: true,
            onTap: _markingAll ? null : _markAll),
      ]),
    );
  }
}
