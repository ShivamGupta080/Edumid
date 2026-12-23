// Shared NOTIFICATION CENTER + full-screen notification view.
//
// OWNER RULING 2026-12-20 (screenshot of the OkCredit "Notifications" page):
// "notification par click karne par is tarah se notification dikhao user ko,
//  uske baad wo any notification ko full screen par view karke dekh sake —
//  attachment: jpg pdf aur voice note open — jpg read, jpg/png view, pdf
//  download, voice message listen, aur missed voice alert / missed call bhi
//  list me dikhe."
//
// ONE widget, THREE apps (parent / student / teacher) — each app injects its own
// contract-backed loader, because the guard differs per role:
//
//   parent  : GET /parent/notices      + GET /notifications
//   student : GET /school/notices      + GET /notifications
//   teacher : GET /school/notices      + GET /teacher/notifications
//
//   read one : PATCH /school/notices/:id/read   (parent: same route family)
//   read all : PATCH /school/notices/read-all
//   app rows : POST  /notifications/:id/read, POST /notifications/mark-all-read
//
// ATTACHMENT BYTES (live-verified): GET /school/notices/asset/:assetId —
// `Api.fetchNoticeAssetBytes` URL-encodes the assetId (raw `uploads/<uuid>.png`
// answers 404). Never build that URL by hand.
//
// HONESTY: a failed asset fetch renders "File abhi available nahi" — never a
// placeholder image, never a fake "saved" toast. Missed calls are session state
// the caller owns (parent_app.dart `_callOutcomes`), labelled as such; nothing
// is invented on the server's behalf.
//
// UI: list + full-screen viewer follow the owner's OkCredit ruling (tabs
// Unread (N) | All, circular icon, bold title, 2-line body, relative time,
// left accent bar + dot for unread). Labels/copy stay in the app's English UI
// language, matching the rest of EdumID.
import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../parent/parent_clip_player.dart';
import '../principal/principal_widgets.dart';
import '../student/pdf_download.dart' as dl;

// ─────────────────────────────── models ────────────────────────────────────

/// One attachment of a notice (`attachments[]` on the notices rows).
class NotifyAttachment {
  const NotifyAttachment({
    required this.name,
    required this.type,
    required this.assetId,
    this.durationSec,
    this.sizeBytes,
  });

  final String name;

  /// `image` | `pdf` | `voice` (backend vocabulary).
  final String type;

  /// Raw asset id from the API (`uploads/<uuid>.m4a`). Encoded only inside
  /// `Api.fetchNoticeAssetBytes`.
  final String assetId;

  final int? durationSec;
  final num? sizeBytes;

  bool get isImage => type == 'image' || _ext(name) == 'png' || _ext(name) == 'jpg' || _ext(name) == 'jpeg';
  bool get isPdf => type == 'pdf' || _ext(name) == 'pdf';
  bool get isVoice => type == 'voice';

  static String _ext(String n) {
    final i = n.lastIndexOf('.');
    return i < 0 ? '' : n.substring(i + 1).toLowerCase();
  }

  /// The MIME type the backend actually serves for this attachment.
  String get mime {
    if (isImage) return _ext(assetId) == 'png' ? 'image/png' : 'image/jpeg';
    if (isPdf) return 'application/pdf';
    if (isVoice) {
      final e = _ext(name.isEmpty ? assetId : name);
      if (e == 'mp3') return 'audio/mpeg';
      if (e == 'wav') return 'audio/wav';
      if (e == 'ogg' || e == 'oga') return 'audio/ogg';
      if (e == 'webm') return 'audio/webm';
      return 'audio/mp4';
    }
    return 'application/octet-stream';
  }

  String get sizeLabel {
    final b = sizeBytes;
    if (b is! num || b <= 0) return '';
    if (b < 1024) return '${b.round()} B';
    return '${(b / 1024).round()} KB';
  }

  static NotifyAttachment? fromMap(Map<String, dynamic> m) {
    final assetId = '${m['assetId'] ?? m['asset_id'] ?? ''}'.trim();
    if (assetId.isEmpty) return null;
    final type = '${m['type'] ?? ''}'.trim().toLowerCase();
    final name = '${m['name'] ?? ''}'.trim();
    final d = m['durationSec'] ?? m['duration_sec'];
    return NotifyAttachment(
      name: name.isEmpty ? assetId.split('/').last : name,
      type: type.isEmpty ? 'file' : type,
      assetId: assetId,
      durationSec: d is num ? d.round() : int.tryParse('$d'),
      sizeBytes: (m['size'] ?? m['sizeBytes']) as num?,
    );
  }
}

/// One row in the center: either a school notice (`/parent|school/notices`)
/// or a user-scoped in-app notification (`/notifications`).
class NotifyItem {
  const NotifyItem({
    required this.id,
    required this.title,
    required this.body,
    this.createdAt,
    this.read = false,
    this.voiceCall = false,
    this.scopeLabel = '',
    this.attachments = const [],
    this.appNotification = false,
  });

  final String id;
  final String title;
  final String body;
  final DateTime? createdAt;
  final bool read;

  /// `voiceCallEnabled` on the notice row — the school rang a voice call.
  final bool voiceCall;

  /// `full_school` → School, `class` → Class, `student` → Student.
  final String scopeLabel;

  final List<NotifyAttachment> attachments;

  /// True for rows from GET /notifications (marked read via
  /// POST /notifications/:id/read instead of the notices PATCH).
  final bool appNotification;

  NotifyItem asRead() => NotifyItem(
        id: id,
        title: title,
        body: body,
        createdAt: createdAt,
        read: true,
        voiceCall: voiceCall,
        scopeLabel: scopeLabel,
        attachments: attachments,
        appNotification: appNotification,
      );

  bool get hasClip => attachments.any((a) => a.isVoice);
  bool get hasImage => attachments.any((a) => a.isImage);
  bool get hasPdf => attachments.any((a) => a.isPdf);

  static NotifyItem? fromNoticeRow(Map<String, dynamic> r) {
    final id = '${r['id'] ?? ''}'.trim();
    if (id.isEmpty) return null;
    final atts = <NotifyAttachment>[];
    final raw = r['attachments'];
    if (raw is List) {
      for (final a in raw) {
        if (a is! Map) continue;
        final m = NotifyAttachment.fromMap(Map<String, dynamic>.from(a));
        if (m != null) atts.add(m);
      }
    }
    final scope = '${r['targetScope'] ?? r['target_scope'] ?? ''}';
    final created = '${r['createdAt'] ?? r['created_at'] ?? ''}';
    return NotifyItem(
      id: id,
      title: _txt(r['title']),
      body: _txt(r['body']),
      createdAt: created.isEmpty || created == 'null' ? null : DateTime.tryParse(created),
      read: '${r['readAt'] ?? r['read_at'] ?? ''}'.isNotEmpty &&
          '${r['readAt'] ?? r['read_at'] ?? ''}' != 'null',
      voiceCall: r['voiceCallEnabled'] == true || r['voice_call_enabled'] == true,
      scopeLabel: switch (scope) {
        'full_school' => 'School',
        'class' => 'Class',
        'student' => 'Student',
        _ => '',
      },
      attachments: atts,
    );
  }

  static NotifyItem? fromAppNotification(Map<String, dynamic> r) {
    final id = '${r['id'] ?? ''}'.trim();
    if (id.isEmpty) return null;
    final created = '${r['created_at'] ?? r['createdAt'] ?? ''}';
    final readAt = '${r['read_at'] ?? r['readAt'] ?? ''}';
    final read = (readAt.isNotEmpty && readAt != 'null') ||
        r['read'] == true ||
        '${r['status'] ?? ''}' == 'read';
    return NotifyItem(
      id: id,
      title: _txt(r['title'] ?? r['event_key']),
      body: _txt(r['body']),
      createdAt: created.isEmpty || created == 'null' ? null : DateTime.tryParse(created),
      read: read,
      appNotification: true,
    );
  }
}

String _txt(Object? v) => v == null ? '' : '$v'.trim();

/// Maps a `GET /school/notices` or `GET /parent/notices` list.
List<NotifyItem> noticeItemsFrom(Iterable<dynamic> rows) {
  final out = <NotifyItem>[];
  for (final r in rows) {
    if (r is! Map) continue;
    final n = NotifyItem.fromNoticeRow(Map<String, dynamic>.from(r));
    if (n != null) out.add(n);
  }
  return out;
}

/// Maps the `GET /notifications` payload (`{unread, notifications:[...]}`).
List<NotifyItem> appNotificationItems(Object? payload) {
  dynamic raw = payload;
  if (raw is Map && raw['data'] != null) raw = raw['data'];
  final list = raw is Map ? raw['notifications'] : raw;
  if (list is! List) return const [];
  final out = <NotifyItem>[];
  for (final r in list) {
    if (r is! Map) continue;
    final n = NotifyItem.fromAppNotification(Map<String, dynamic>.from(r));
    if (n != null) out.add(n);
  }
  return out;
}

// ─────────────────────────────── helpers ───────────────────────────────────

/// Relative stamp used by the row's right-hand column ("2m", "1h",
/// "Yesterday", "3d", then the date).
String relativeWhen(DateTime? at, {DateTime? now}) {
  if (at == null) return '';
  final n = (now ?? DateTime.now()).toLocal();
  final t = at.toLocal();
  final diff = n.difference(t);
  if (diff.isNegative || diff.inMinutes < 1) return 'now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m';
  if (diff.inHours < 24) return '${diff.inHours}h';
  final today = DateTime(n.year, n.month, n.day);
  final day = DateTime(t.year, t.month, t.day);
  final days = today.difference(day).inDays;
  if (days == 1) return 'Yesterday';
  if (days < 7) return '${days}d';
  return '${t.day}/${t.month}/${t.year}';
}

const List<String> _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/// Full stamp for the detail view: "20 Dec 2026 · 09:14".
String fullStamp(DateTime? at) {
  if (at == null) return '';
  final t = at.toLocal();
  String two(int v) => v.toString().padLeft(2, '0');
  return '${two(t.day)} ${_months[t.month - 1]} ${t.year} · ${two(t.hour)}:${two(t.minute)}';
}

// ──────────────────────────── notification center ──────────────────────────

typedef NotifyLoader = Future<List<NotifyItem>> Function();
typedef NotifyMarkRead = Future<void> Function(NotifyItem item);
typedef NotifyMarkAll = Future<int?> Function();

class NotificationCenterScreen extends StatefulWidget {
  const NotificationCenterScreen({
    super.key,
    required this.api,
    required this.load,
    required this.markRead,
    required this.markAllRead,
    this.schoolName = '',
    this.missedIds = const <String>{},
    this.onCallAgain,
    this.initialNoticeId,
    this.header,
    this.emptyTitle = 'No notifications',
    this.emptySub = 'School notices, attachments and call alerts appear here.',
    this.onBlocked,
    this.suggestions,
  });

  final Api api;
  final NotifyLoader load;
  final NotifyMarkRead markRead;
  final NotifyMarkAll markAllRead;
  final String schoolName;

  /// Notice ids whose voice call ended missed/declined THIS SESSION. Rendered as
  /// a separate red "Missed call" row — session state, labelled honestly.
  final Set<String> missedIds;

  /// Opens the full-screen call prompt again (parent app only).
  final void Function(NotifyItem item)? onCallAgain;

  /// Push deep link (`?noticeId=<id>`) — the matching notice opens full-screen
  /// as soon as the list has loaded.
  final String? initialNoticeId;

  /// Optional widget above the list (the role's call-alerts tile).
  final Widget? header;

  final String emptyTitle;
  final String emptySub;
  final void Function(String title, String reason)? onBlocked;

  /// Optional "Suggested to you" section rendered after the notification list
  /// (teacher lane uses it for colleague suggestions per prototype :3532-3543).
  final List<Widget>? suggestions;

  @override
  State<NotificationCenterScreen> createState() =>
      _NotificationCenterScreenState();
}

class _NotificationCenterScreenState extends State<NotificationCenterScreen> {
  List<NotifyItem> _items = const [];
  bool _loading = true;
  String? _error;
  int _tab = 0; // 0 = Unread (N), 1 = All
  bool _markingAll = false;
  final Set<String> _readIds = {};
  final Set<String> _missedSeen = {};
  String? _openedInitial;

  bool _isRead(NotifyItem n) => n.read || _readIds.contains(n.id);

  List<NotifyItem> get _unread => _items.where((n) => !_isRead(n)).toList();

  /// Missed-call rows still awaiting a look (they count as unread).
  List<NotifyItem> get _missedRows => [
        for (final n in _items)
          if (widget.missedIds.contains(n.id) && !_missedSeen.contains(n.id)) n,
      ];

  int get _unreadCount => _unread.length + _missedRows.length;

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
      final rows = await widget.load();
      if (!mounted) return;
      setState(() {
        _items = rows;
        _loading = false;
      });
      _openInitial();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  /// Push deep link: open the full-screen view for `?noticeId=`. An id the
  /// backend did not return is dropped honestly (never fabricated).
  void _openInitial() {
    final want = widget.initialNoticeId;
    if (want == null || want.isEmpty || want == _openedInitial) return;
    for (final n in _items) {
      if (n.id == want) {
        _openedInitial = want;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _open(n);
        });
        return;
      }
    }
    _openedInitial = want;
  }

  Future<void> _markOne(NotifyItem n) async {
    if (_isRead(n)) return;
    try {
      await widget.markRead(n);
      if (!mounted) return;
      setState(() => _readIds.add(n.id));
    } catch (e) {
      if (!mounted) return;
      _snack('Could not mark read — nothing changed: $e');
    }
  }

  Future<void> _markAll() async {
    if (_markingAll) return;
    setState(() => _markingAll = true);
    int? marked;
    try {
      marked = await widget.markAllRead();
      if (!mounted) return;
      _missedSeen.addAll(widget.missedIds);
      await _load();
      if (!mounted) return;
      _snack(marked == null
          ? 'Marked all read.'
          : (marked == 0
              ? 'No unread notifications — nothing to mark.'
              : '$marked notification${marked == 1 ? '' : 's'} marked read.'));
    } catch (e) {
      if (!mounted) return;
      _snack('Mark all read failed — nothing was marked: $e');
    } finally {
      if (mounted) setState(() => _markingAll = false);
    }
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg), duration: const Duration(seconds: 5)));
  }

  Future<void> _open(NotifyItem n) async {
    if (widget.missedIds.contains(n.id)) {
      setState(() => _missedSeen.add(n.id));
    }
    // Fire the read write, but never block the viewer on it.
    unawaited(_markOne(n));
    await Navigator.of(context).push(MaterialPageRoute<void>(
      fullscreenDialog: true,
      builder: (_) => NotificationDetailScreen(
        api: widget.api,
        item: n,
        schoolName: widget.schoolName,
        missedCall: widget.missedIds.contains(n.id),
        onCallAgain: widget.onCallAgain == null ? null : () => widget.onCallAgain!(n),
      ),
    ));
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final list = _tab == 0 ? _unread : _items;
    final missed = _tab == 0 ? _missedRows : const <NotifyItem>[];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(12, 4, 12, 24),
        children: [
          Row(children: [
            Expanded(
              child: Text('Notifications', style: theme.textTheme.titleLarge),
            ),
            PrPill(
              _unreadCount == 0 ? 'All read' : '$_unreadCount unread',
              tone: _unreadCount == 0 ? PillTone.ok : null,
            ),
          ]),
          const SizedBox(height: 10),
          if (widget.header != null) ...[
            widget.header!,
            const SizedBox(height: 10),
          ],
          PrSegTabs(
            tabs: ['Unread ($_unreadCount)', 'All'],
            selected: _tab,
            onSelect: (i) => setState(() => _tab = i),
          ),
          const SizedBox(height: 6),
          Row(children: [
            Expanded(
              child: Text(
                _tab == 0
                    ? 'Unread notices and missed calls for this session.'
                    : 'Every notification, newest first.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
              ),
            ),
            TextButton.icon(
              onPressed: _markingAll || _unreadCount == 0 ? null : _markAll,
              icon: const Icon(Icons.done_all, size: 16),
              label: Text(_markingAll ? 'Marking…' : 'Mark all read'),
            ),
          ]),
          if (_loading)
            const Padding(
              padding: EdgeInsets.only(top: 24),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_error != null)
            PrError(message: _error!, onRetry: _load)
          else if (list.isEmpty && missed.isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 32),
              child: PrEmpty(
                icon: Icons.notifications_none_outlined,
                title: widget.emptyTitle,
                sub: _tab == 0 && _items.isNotEmpty
                    ? 'No unread notifications — switch to All.'
                    : widget.emptySub,
                action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
              ),
            )
          else ...[
            for (final n in missed) _missedRow(cs, n),
            for (final n in list) _row(cs, n),
            if (widget.suggestions != null && widget.suggestions!.isNotEmpty) ...[
              const SizedBox(height: 20),
              SectionHead('Suggested to you',
                  trailing: StatusChip('colleagues', dot: true)),
              const SizedBox(height: 8),
              ...widget.suggestions!,
            ],
          ],
        ],
      ),
    );
  }

  /// A missed voice call / missed alert — a SEPARATE row (owner: "missed voice
  /// alert / missed call bhi list me dikhe"). Session state, so the label says
  /// "this session".
  Widget _missedRow(ColorScheme cs, NotifyItem n) {
    return _shell(
      cs,
      unread: true,
      accent: cs.error,
      onTap: () => _open(n),
      leading: Container(
        width: 40,
        height: 40,
        decoration: BoxDecoration(
          color: cs.errorContainer,
          shape: BoxShape.circle,
        ),
        child: Icon(Icons.phone_missed, size: 20, color: cs.onErrorContainer),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Missed call',
            style: TextStyle(
                fontSize: 15, fontWeight: FontWeight.w700, color: cs.error)),
        const SizedBox(height: 2),
        Text(
          [
            if (widget.schoolName.isNotEmpty) widget.schoolName,
            n.title,
            'this session',
          ].join(' · '),
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant, height: 1.35),
        ),
      ]),
    );
  }

  Widget _row(ColorScheme cs, NotifyItem n) {
    final unread = !_isRead(n);
    return Dismissible(
      key: ValueKey('notify-${n.id}'),
      direction: unread ? DismissDirection.endToStart : DismissDirection.none,
      background: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        decoration: BoxDecoration(
          color: cs.secondaryContainer,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Text('Mark read',
            style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: cs.onSecondaryContainer)),
      ),
      confirmDismiss: (_) async {
        await _markOne(n);
        return false; // keep the row; only the read state changes
      },
      child: _shell(
        cs,
        unread: unread,
        accent: cs.primary,
        onTap: () => _open(n),
        leading: Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: unread ? cs.primaryContainer : cs.surfaceContainerHighest,
            shape: BoxShape.circle,
          ),
          child: Icon(
            _iconFor(n),
            size: 20,
            color: unread ? cs.onPrimaryContainer : cs.onSurfaceVariant,
          ),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Text(
                n.title.isEmpty ? 'Notification' : n.title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: unread ? FontWeight.w700 : FontWeight.w500,
                  color: cs.onSurface,
                ),
              ),
            ),
            const SizedBox(width: 8),
            Text(
              relativeWhen(n.createdAt),
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
            ),
            if (unread) ...[
              const SizedBox(width: 6),
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(color: cs.primary, shape: BoxShape.circle),
              ),
            ],
          ]),
          const SizedBox(height: 3),
          if (n.body.isNotEmpty)
            Text(
              n.body,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontSize: 13, height: 1.4, color: cs.onSurfaceVariant),
            ),
          const SizedBox(height: 4),
          Row(children: [
            if (n.voiceCall) ...[
              Icon(Icons.phone_in_talk_outlined, size: 13, color: cs.primary),
              const SizedBox(width: 4),
              Text('Voice call',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.primary)),
              const SizedBox(width: 8),
            ],
            if (n.scopeLabel.isNotEmpty)
              Text(n.scopeLabel,
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            if (n.attachments.isNotEmpty) ...[
              const SizedBox(width: 8),
              Icon(Icons.attach_file, size: 13, color: cs.onSurfaceVariant),
              Text('${n.attachments.length}',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ],
          ]),
        ]),
      ),
    );
  }

  IconData _iconFor(NotifyItem n) {
    if (n.voiceCall) return Icons.phone_in_talk_outlined;
    if (n.hasImage) return Icons.image_outlined;
    if (n.hasPdf) return Icons.picture_as_pdf_outlined;
    if (n.hasClip) return Icons.mic_none;
    return Icons.notifications_outlined;
  }

  /// OkCredit-style card row: left accent bar (unread), circular icon, content.
  Widget _shell(
    ColorScheme cs, {
    required bool unread,
    required Color accent,
    required VoidCallback onTap,
    required Widget leading,
    required Widget child,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: unread ? cs.surfaceContainerLow : cs.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: cs.outlineVariant, width: 0.6),
      ),
      child: Stack(children: [
        InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                leading,
                const SizedBox(width: 12),
                Expanded(child: child),
                Icon(Icons.chevron_right, size: 18, color: cs.outline),
              ],
            ),
          ),
        ),
        // Unread accent bar (OkCredit-style). Painted as an overlay because a
        // Border with per-side colours cannot carry a borderRadius.
        if (unread)
          Positioned(
            left: 0,
            top: 0,
            bottom: 0,
            child: Container(width: 3, color: accent),
          ),
      ]),
    );
  }
}

// ─────────────────────── full-screen notification view ─────────────────────

/// The full-screen notification the owner asked for: big title, school, stamp,
/// full body, and the attachments rendered for real — inline image (+
/// pinch-zoom), PDF open/download, inline voice player.
class NotificationDetailScreen extends StatefulWidget {
  const NotificationDetailScreen({
    super.key,
    required this.api,
    required this.item,
    this.schoolName = '',
    this.missedCall = false,
    this.onCallAgain,
  });

  final Api api;
  final NotifyItem item;
  final String schoolName;
  final bool missedCall;
  final VoidCallback? onCallAgain;

  @override
  State<NotificationDetailScreen> createState() =>
      _NotificationDetailScreenState();
}

class _NotificationDetailScreenState extends State<NotificationDetailScreen> {
  /// assetId → bytes, so re-renders never refetch a loaded attachment.
  final Map<String, Uint8List> _bytes = {};
  final Map<String, String> _errors = {};

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg), duration: const Duration(seconds: 5)));
  }

  Future<Uint8List?> _fetch(NotifyAttachment a) async {
    if (_bytes.containsKey(a.assetId)) return _bytes[a.assetId];
    if (_errors.containsKey(a.assetId)) return null;
    try {
      final b = await widget.api.fetchNoticeAssetBytes(a.assetId);
      if (b.isEmpty) throw StateError('empty response');
      _bytes[a.assetId] = b;
      return b;
    } catch (_) {
      _errors[a.assetId] = 'File abhi available nahi';
      return null;
    }
  }

  Future<void> _openFile(NotifyAttachment a) async {
    final bytes = await _fetch(a);
    if (bytes == null) {
      _snack('File abhi available nahi');
      return;
    }
    try {
      final out = await dl.downloadBytes(bytes, a.name, a.mime);
      _snack('${a.name} → $out');
    } catch (e) {
      _snack('Could not open ${a.name}: $e');
    }
  }

  Future<void> _zoom(NotifyAttachment a) async {
    final bytes = await _fetch(a);
    if (bytes == null) {
      _snack('File abhi available nahi');
      return;
    }
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (_) => Dialog(
        backgroundColor: Colors.black,
        insetPadding: const EdgeInsets.all(8),
        child: InteractiveViewer(
          minScale: 0.8,
          maxScale: 5,
          child: Image.memory(bytes, fit: BoxFit.contain),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final n = widget.item;
    final school = widget.schoolName.isEmpty ? '—' : widget.schoolName;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Notification'),
        leading: IconButton(
          tooltip: 'Back',
          icon: const Icon(Icons.arrow_back_outlined),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          Row(children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: n.voiceCall ? cs.primaryContainer : cs.surfaceContainerHighest,
                shape: BoxShape.circle,
              ),
              child: Icon(
                widget.missedCall
                    ? Icons.phone_missed
                    : (n.voiceCall ? Icons.phone_in_talk_outlined : Icons.notifications_outlined),
                color: widget.missedCall
                    ? cs.error
                    : (n.voiceCall ? cs.onPrimaryContainer : cs.onSurfaceVariant),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(school,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurfaceVariant)),
                Text(fullStamp(n.createdAt),
                    style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ]),
            ),
          ]),
          const SizedBox(height: 14),
          Text(n.title.isEmpty ? 'Notification' : n.title,
              style: theme.textTheme.headlineSmall
                  ?.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: 14),
          if (widget.missedCall || n.voiceCall)
            _callBanner(cs)
          else
            const SizedBox.shrink(),
          if (n.body.isNotEmpty) ...[
            const SizedBox(height: 4),
            SelectableText(n.body,
                style: TextStyle(
                    fontSize: 15, height: 1.55, color: cs.onSurface)),
          ],
          if (n.attachments.isNotEmpty) ...[
            const SizedBox(height: 22),
            Text('Attachments (${n.attachments.length})',
                style: theme.textTheme.titleSmall),
            const SizedBox(height: 8),
            for (final a in n.attachments) _attachment(cs, a),
          ] else if (!n.voiceCall)
            Padding(
              padding: const EdgeInsets.only(top: 18),
              child: Text('No attachments.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ),
        ],
      ),
    );
  }

  /// Voice-call notice: the honest call state + "Call again" (parent app) and
  /// the clip player underneath as the secondary path.
  Widget _callBanner(ColorScheme cs) {
    final missed = widget.missedCall;
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: missed ? cs.errorContainer : cs.secondaryContainer,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Icon(missed ? Icons.phone_missed : Icons.phone_in_talk_outlined,
              size: 18,
              color: missed ? cs.onErrorContainer : cs.onSecondaryContainer),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              missed
                  ? 'Missed call — the school rang and this device did not answer.'
                  : 'Voice call notice — the school rang for this notice.',
              style: TextStyle(
                  fontSize: 13,
                  color: missed ? cs.onErrorContainer : cs.onSecondaryContainer),
            ),
          ),
        ]),
        if (widget.onCallAgain != null)
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: PrButton(
              missed ? 'Call again' : 'Replay call',
              icon: Icons.call,
              onTap: widget.onCallAgain,
            ),
          ),
      ]),
    );
  }

  Widget _attachment(ColorScheme cs, NotifyAttachment a) {
    if (a.isImage) return _imageBlock(cs, a);
    if (a.isPdf) return _pdfBlock(cs, a);
    if (a.isVoice) return _voiceBlock(cs, a);
    return _genericBlock(cs, a);
  }

  /// JPG / PNG: inline, full width, tap → pinch-zoom. No download prompt.
  Widget _imageBlock(ColorScheme cs, NotifyAttachment a) {
    final cached = _bytes[a.assetId];
    final failed = _errors.containsKey(a.assetId);
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(a.name,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 6),
        if (failed)
          _honestMissing(cs, a)
        else if (cached != null)
          _zoomable(cs, a, cached)
        else
          FutureBuilder<Uint8List?>(
            future: _fetch(a),
            builder: (context, snap) {
              if (snap.connectionState != ConnectionState.done) {
                return Container(
                  height: 160,
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Center(child: CircularProgressIndicator()),
                );
              }
              if (snap.data == null) return _honestMissing(cs, a);
              return _zoomable(cs, a, snap.data!);
            },
          ),
        const SizedBox(height: 4),
        Text('Tap the image to zoom.',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ]),
    );
  }

  /// Inline image + the zoom path (tap the image OR the zoom button → the
  /// pinch-zoom viewer). Images are never offered as a download prompt — the
  /// owner's rule is "jpg read, jpg/png view".
  ///
  /// The block is a fixed 240 px tall, full-width letterbox (BoxFit.contain):
  /// an unbounded Image inside a ListView collapses to 0 height and would take
  /// the zoom button out of the hit-test area.
  Widget _zoomable(ColorScheme cs, NotifyAttachment a, Uint8List bytes) {
    return Stack(children: [
      GestureDetector(
        onTap: () => _zoom(a),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: Container(
            width: double.infinity,
            height: 240,
            color: cs.surfaceContainerHighest,
            child: Image.memory(bytes,
                width: double.infinity,
                height: 240,
                fit: BoxFit.contain,
                errorBuilder: (_, __, ___) => _honestMissing(cs, a)),
          ),
        ),
      ),
      Positioned(
        right: 8,
        bottom: 8,
        child: Material(
          color: Colors.black54,
          shape: const CircleBorder(),
          child: IconButton(
            tooltip: 'Zoom',
            icon: const Icon(Icons.zoom_out_map, size: 18, color: Colors.white),
            onPressed: () => _zoom(a),
          ),
        ),
      ),
    ]);
  }

  Widget _pdfBlock(ColorScheme cs, NotifyAttachment a) {
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Icon(Icons.picture_as_pdf_outlined, color: cs.error),
            const SizedBox(width: 10),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(a.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                Text(
                    [if (a.sizeLabel.isNotEmpty) a.sizeLabel, 'PDF'].join(' · '),
                    style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ]),
            ),
          ]),
          if (_errors.containsKey(a.assetId))
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text('File abhi available nahi',
                  style: TextStyle(fontSize: M3Type.small, color: cs.error)),
            ),
          Row(children: [
            TextButton.icon(
              onPressed: () => _openFile(a),
              icon: const Icon(Icons.open_in_new, size: 18),
              label: const Text('Open PDF'),
            ),
            TextButton.icon(
              onPressed: () => _openFile(a),
              icon: const Icon(Icons.download, size: 18),
              label: const Text('Download'),
            ),
          ]),
        ]),
      ),
    );
  }

  /// Voice note: the REUSED inline player (play/pause, progress, "0:12",
  /// "Playing…", download as the secondary action).
  Widget _voiceBlock(ColorScheme cs, NotifyAttachment a) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: ParentClipPlayer(
        api: widget.api,
        assetId: a.assetId,
        name: a.name,
        durationSec: a.durationSec,
      ),
    );
  }

  Widget _genericBlock(ColorScheme cs, NotifyAttachment a) {
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: ListTile(
        leading: Icon(Icons.attach_file, color: cs.primary),
        title: Text(a.name, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(a.type),
        trailing: IconButton(
          tooltip: 'Download',
          icon: const Icon(Icons.download),
          onPressed: () => _openFile(a),
        ),
        onTap: () => _openFile(a),
      ),
    );
  }

  Widget _honestMissing(ColorScheme cs, NotifyAttachment a) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: cs.errorContainer,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(children: [
          Icon(Icons.broken_image_outlined, size: 18, color: cs.onErrorContainer),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'File abhi available nahi (${a.name})',
              style: TextStyle(fontSize: M3Type.small, color: cs.onErrorContainer),
            ),
          ),
          TextButton(
            onPressed: () => setState(() {
              _errors.remove(a.assetId);
              _bytes.remove(a.assetId);
            }),
            child: const Text('Retry'),
          ),
        ]),
      );
}
