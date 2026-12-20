import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import 'notice_audio.dart';
import 'pdf_download.dart';
import 'student_push.dart';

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

  /// Open the notice detail sheet (title, body, date, voice-call banner and
  /// every attachment with view / download / play actions). Also marks the
  /// notice read so the unread badge clears on open.
  Future<void> _openDetail(Map<String, dynamic> n) async {
    if (!_isRead(n)) {
      // Fire-and-forget read; the sheet is the primary interaction.
      unawaited(_markOne(n));
    }
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _NoticeDetailSheet(api: widget.api, notice: n),
    );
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
        // P13 "PUSH": honest call-alert state for this device + the manual
        // enable path (the device also registers automatically after login).
        StudentPush.callAlertsTile(widget.api),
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
                onTap: () => _openDetail(n),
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

/// Bottom sheet showing one notice in full: title, body, date, a "Missed call"
/// banner for voice-call notices, and every attachment with an in-app view
/// (image), open/download (PDF) or play (voice recording) action. Bytes are
/// fetched from the tenant-scoped GET /school/notices/asset/:assetId.
class _NoticeDetailSheet extends StatefulWidget {
  const _NoticeDetailSheet({required this.api, required this.notice});
  final Api api;
  final Map<String, dynamic> notice;

  @override
  State<_NoticeDetailSheet> createState() => _NoticeDetailSheetState();
}

class _NoticeDetailSheetState extends State<_NoticeDetailSheet> {
  bool _busy = false;

  List<Map<String, dynamic>> get _attachments {
    final raw = widget.notice['attachments'];
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  bool get _voiceCall => widget.notice['voiceCallEnabled'] == true;

  String _ext(String name) {
    final dot = name.lastIndexOf('.');
    return dot >= 0 ? name.substring(dot + 1).toLowerCase() : '';
  }

  String _mimeFor(String assetId, String type) {
    final ext = _ext(assetId);
    if (type == 'image') return ext == 'png' ? 'image/png' : 'image/jpeg';
    if (type == 'pdf') return 'application/pdf';
    if (type == 'voice') return 'audio/mp4';
    return 'application/octet-stream';
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<Uint8List> _bytes(Map<String, dynamic> a) =>
      widget.api.fetchNoticeAssetBytes('${a['assetId'] ?? ''}');

  Future<void> _viewImage(Map<String, dynamic> a) async {
    setState(() => _busy = true);
    try {
      final bytes = await _bytes(a);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (_) => Dialog(
          backgroundColor: Colors.black,
          insetPadding: const EdgeInsets.all(8),
          child: InteractiveViewer(child: Image.memory(bytes, fit: BoxFit.contain)),
        ),
      );
    } catch (e) {
      _snack('Image load failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _download(Map<String, dynamic> a) async {
    setState(() => _busy = true);
    try {
      final bytes = await _bytes(a);
      final assetId = '${a['assetId'] ?? ''}';
      final name = '${a['name'] ?? 'notice-$assetId'}';
      final mime = _mimeFor(assetId, '${a['type'] ?? ''}');
      final out = await downloadBytes(bytes, name, mime);
      _snack('Saved: $out');
    } catch (e) {
      _snack('Download failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _playVoice(Map<String, dynamic> a) async {
    setState(() => _busy = true);
    try {
      final bytes = await _bytes(a);
      final mime = _mimeFor('${a['assetId'] ?? ''}', 'voice');
      final ok = await playAudioBytes(bytes, mime);
      _snack(ok ? 'Playing recording…' : 'Playback unavailable here — use Download.');
    } catch (e) {
      _snack('Playback failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final n = widget.notice;
    final rawDate = n['createdAt'];
    final date = rawDate is String && rawDate.isNotEmpty
        ? (DateTime.tryParse(rawDate)?.toLocal().toString().split(' ').first ??
            rawDate)
        : '';
    final atts = _attachments;

    return SafeArea(
      child: DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.75,
        maxChildSize: 0.95,
        builder: (context, scrollController) => ListView(
          controller: scrollController,
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            Row(children: [
              Expanded(
                child: Text('${n['title'] ?? ''}', style: theme.textTheme.titleLarge),
              ),
              if (date.isNotEmpty) Text(date, style: theme.textTheme.bodySmall),
            ]),
            const SizedBox(height: 12),
            if ('${n['body'] ?? ''}'.isNotEmpty)
              Text('${n['body'] ?? ''}', style: theme.textTheme.bodyMedium),
            const SizedBox(height: 16),
            if (_voiceCall) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: theme.colorScheme.errorContainer,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(children: [
                  Icon(Icons.call_missed, color: theme.colorScheme.onErrorContainer),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Missed call — voicemail attached below.',
                      style: TextStyle(color: theme.colorScheme.onErrorContainer),
                    ),
                  ),
                ]),
              ),
              const SizedBox(height: 12),
            ],
            if (atts.isEmpty && !_voiceCall)
              Text('No attachments.', style: theme.textTheme.bodySmall),
            if (atts.isNotEmpty) ...[
              Text('Attachments (${atts.length})', style: theme.textTheme.titleSmall),
              const SizedBox(height: 8),
              for (final a in atts) _attachmentTile(theme, a),
            ],
            const SizedBox(height: 20),
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(8),
                child: Center(child: CircularProgressIndicator()),
              ),
          ],
        ),
      ),
    );
  }

  Widget _attachmentTile(ThemeData theme, Map<String, dynamic> a) {
    final type = '${a['type'] ?? ''}';
    final name = '${a['name'] ?? 'attachment'}';
    final size = a['size'];
    final sizeLabel = size is num ? '${(size / 1024).round()} KB' : '';
    final IconData icon;
    final String label;
    if (type == 'image') {
      icon = Icons.image;
      label = 'View image';
    } else if (type == 'pdf') {
      icon = Icons.picture_as_pdf;
      label = 'Open / download PDF';
    } else if (type == 'voice') {
      icon = Icons.mic;
      label = 'Play recording';
    } else {
      icon = Icons.attach_file;
      label = 'Open attachment';
    }

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: Icon(icon, color: theme.colorScheme.primary),
        title: Text(name, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(sizeLabel),
        onTap: () {
          if (type == 'image') {
            _viewImage(a);
          } else if (type == 'voice') {
            _playVoice(a);
          } else {
            _download(a);
          }
        },
        trailing: Wrap(spacing: 4, children: [
          IconButton(
            tooltip: 'Download',
            icon: const Icon(Icons.download),
            onPressed: _busy ? null : () => _download(a),
          ),
          IconButton(
            tooltip: label,
            icon: Icon(type == 'voice' ? Icons.play_circle : Icons.open_in_new),
            onPressed: _busy
                ? null
                : () => type == 'image'
                    ? _viewImage(a)
                    : type == 'voice'
                        ? _playVoice(a)
                        : _download(a),
          ),
        ]),
      ),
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
