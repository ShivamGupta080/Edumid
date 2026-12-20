import 'package:flutter/material.dart';

import '../api.dart';
import '../school/notification_center.dart';

/// NOTIFICATION CENTER for the parent app (owner ruling 2026-12-20 —
/// OkCredit-style list + full-screen viewer).
///
/// This class is the parent ROLE adapter only: it supplies the two real reads
/// and the read-marking writes, then hands the UI to the shared
/// [NotificationCenterScreen] (`lib/school/notification_center.dart`), which is
/// the same widget the student and teacher apps render.
///
/// Wired endpoints (guards verified in the backend controllers):
///
///   GET   /parent/notices                  — school notices + attachments
///   GET   /notifications                   — the parent's own in-app rows
///   PATCH /school/notices/:id/read         — mark ONE notice read (0028)
///   PATCH /school/notices/read-all         — mark ALL notices read (0028)
///   POST  /notifications/:id/read          — mark ONE app row read
///   POST  /notifications/mark-all-read     — mark ALL app rows read
///
/// Missed calls are NOT invented here: the caller passes the ids whose voice
/// call ended missed/declined this session (`parent_app.dart`
/// `_callOutcomes`), and the center renders them as honest "Missed call" rows.
class ParentNotificationsLiveScreen extends StatelessWidget {
  const ParentNotificationsLiveScreen({
    super.key,
    required this.api,
    required this.onBlocked,
    this.schoolName = '',
    this.missedIds = const <String>{},
    this.onCallAgain,
    this.initialNoticeId,
  });

  final Api api;
  final void Function(String title, String reason) onBlocked;
  final String schoolName;

  /// Notice ids whose call ended missed/declined THIS session.
  final Set<String> missedIds;

  /// Re-opens the full-screen call prompt for a notice (parent app only).
  final void Function(NotifyItem item)? onCallAgain;

  /// Push deep link (`?noticeId=<id>`) — opens that notice full-screen.
  final String? initialNoticeId;

  /// Both sources merged, notices first. One source failing must not blank the
  /// other; when BOTH fail the error is surfaced instead of a fake empty list.
  Future<List<NotifyItem>> _load() async {
    final items = <NotifyItem>[];
    Object? firstError;
    var failures = 0;
    try {
      items.addAll(noticeItemsFrom(await api.parentNotices()));
    } catch (e) {
      failures++;
      firstError = e;
    }
    try {
      items.addAll(appNotificationItems(await api.notifications()));
    } catch (e) {
      failures++;
      firstError ??= e;
    }
    if (items.isEmpty && failures == 2) throw Exception('$firstError');
    return items;
  }

  Future<void> _markRead(NotifyItem n) async {
    if (n.appNotification) {
      await api.markNotificationRead(n.id);
    } else {
      await api.markNoticeRead(n.id);
    }
  }

  /// Marks both families read; returns the server's `updated` count for the
  /// in-app rows (the notices route answers `{marked:N}` and is not surfaced as
  /// a fake number).
  Future<int?> _markAllRead() async {
    try {
      await api.markAllNoticesRead();
    } catch (_) {
      // The notices half failed; the app half below still runs.
    }
    try {
      return await api.notificationsMarkAllRead();
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return NotificationCenterScreen(
      api: api,
      load: _load,
      markRead: _markRead,
      markAllRead: _markAllRead,
      schoolName: schoolName,
      missedIds: missedIds,
      onCallAgain: onCallAgain,
      initialNoticeId: initialNoticeId,
      onBlocked: onBlocked,
      emptySub: 'ID-card, bus and school notices appear here, live from GET '
          '/api/parent/notices and GET /api/notifications.',
    );
  }
}
