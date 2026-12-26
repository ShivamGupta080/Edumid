import 'package:flutter/material.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

import '../api.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../m3/m3_scaffold.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../school/notification_center.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import 'student_push.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

/// NOTIFICATION CENTER for the student app (owner ruling 2026-12-20 —
/// OkCredit-style list + full-screen viewer).
///
/// Role adapter only: the UI is the shared [NotificationCenterScreen]
/// (`lib/school/notification_center.dart`), so parent / student / teacher all
/// look and behave identically.
///
/// Wired endpoints (guards verified against the live backend):
///
///   GET   /school/notices              — client-scoped school notices + attachments
///   GET   /notifications               — the student's own in-app rows
///   PATCH /school/notices/:id/read     — mark ONE read (migration 0028)
///   PATCH /school/notices/read-all     — mark ALL read (migration 0028)
///   POST  /notifications/:id/read, /notifications/mark-all-read
///
/// Attachment bytes come from GET /school/notices/asset/:assetId through
/// `Api.fetchNoticeAssetBytes` (URL-encoded assetId; raw `uploads/...` is 404).
class StudentNoticesLiveScreen extends StatelessWidget {
  const StudentNoticesLiveScreen({
    super.key,
    required this.api,
    required this.onBlocked,
    this.schoolName = '',
    this.initialNoticeId,
  });

  final Api api;
  final void Function(String title, String reason) onBlocked;
  final String schoolName;

  /// Push deep link (`?noticeId=<id>`) — opens that notice full-screen.
  final String? initialNoticeId;

  Future<List<NotifyItem>> _load() async {
    final items = <NotifyItem>[];
    Object? firstError;
    var failures = 0;
    try {
      items.addAll(noticeItemsFrom(await api.studentNotices()));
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
      await api.studentMarkNoticeRead(n.id);
    }
  }

  Future<int?> _markAllRead() async {
    try {
      await api.studentMarkAllNoticesRead();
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
      initialNoticeId: initialNoticeId,
      onBlocked: onBlocked,
      header: StudentPush.callAlertsTile(api),
      emptySub: 'School alerts and announcements appear here, live from GET '
          '/api/school/notices. Fee-related notices appear only when '
          'authorised and enabled.',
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
