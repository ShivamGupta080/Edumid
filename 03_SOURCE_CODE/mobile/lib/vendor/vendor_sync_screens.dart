import 'package:flutter/material.dart';

import '../api.dart';
import '../local_db.dart';
import '../principal/principal_widgets.dart';
import '../student_record.dart';
import '../sync_service.dart';
import 'vendor_theme.dart';

/// Vendor field-exec SYNC STATUS screen (E5) — `Pending / Syncing / Synced /
/// Failed`, automatic + manual sync, per-record retry (C43, C68).
///
/// Data comes from the REAL offline queue ([LocalDb]) — never sample. The
/// "Sync now" action pushes the queue via [SyncService.syncNow]; the offline
/// queue is normally empty because collections PATCH the server directly, so
/// the honest empty state says so rather than claiming records were synced.
///
/// `loadRecords` / `runSyncNow` are function-injected so a widget test can
/// drive the screen without sqflite (which has no plugin in the test env).
class VendorSyncScreen extends StatefulWidget {
  const VendorSyncScreen({
    super.key,
    required this.api,
    required this.clientId,
    required this.onBlocked,
    this.loadRecords,
    this.runSyncNow,
  });

  final Api api;
  final String clientId;
  final void Function(String title, String reason) onBlocked;
  final Future<List<StudentRecord>> Function()? loadRecords;
  final Future<SyncResult> Function()? runSyncNow;

  @override
  State<VendorSyncScreen> createState() => _VendorSyncScreenState();
}

class _VendorSyncScreenState extends State<VendorSyncScreen> {
  List<StudentRecord> _records = [];
  bool _loading = true;
  String? _error;
  bool _busy = false;

  Future<List<StudentRecord>> _loadRecords() =>
      (widget.loadRecords ?? () => LocalDb.instance.all())();

  Future<SyncResult> _runSyncNow() => (widget.runSyncNow ??
      () => SyncService(api: widget.api, db: LocalDb.instance)
          .syncNow(widget.clientId))();

  @override
  void initState() {
    super.initState();
    _reload();
  }

  void _reload() {
    setState(() {
      _loading = true;
      _error = null;
    });
    _loadRecords().then((rows) {
      if (!mounted) return;
      setState(() {
        _records = rows;
        _loading = false;
      });
    }).catchError((e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    });
  }

  Future<void> _syncNow() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final result = await _runSyncNow();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(result.pushed == 0
            ? 'Nothing offline to sync — collections PATCH the server directly.'
            : result.summary),
      ));
      _reload();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Sync failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Re-push ONE failed record: reset to Pending then run a sync (idempotency
  /// key makes the replay safe, C68).
  Future<void> _retryOne(StudentRecord r) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await LocalDb.instance.updateStatus(r.clientUuid, SyncStatus.pending,
          reason: 'retry');
      final result = await _runSyncNow();
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(result.summary)));
      _reload();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Retry failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  static PillTone _tone(SyncStatus s) => switch (s) {
        SyncStatus.synced => PillTone.ok,
        SyncStatus.failed => PillTone.bad,
        SyncStatus.syncing => PillTone.warn,
        SyncStatus.pending => PillTone.warn,
      };

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(
          padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    if (_error != null) {
      return PrError(
          message: 'Could not load the sync queue: $_error', onRetry: _reload);
    }

    final groups = {
      for (final s in SyncStatus.values) s: _records.where((r) => r.status == s).toList(),
    };
    final counts = {
      for (final s in SyncStatus.values) s: groups[s]!.length,
    };

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Row(children: [
          Expanded(
            child: Text('Offline sync',
                style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
          ),
          Pill('${_records.length} records', tone: PillTone.neutral),
        ]),
        const SizedBox(height: 6),
        Text(
            'Local queue status. Records are pushed with an idempotency key, '
            'so a retry after a failure is safe (C43 · C68).',
            style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        Row(children: [
          _stat(context, 'Pending', counts[SyncStatus.pending]!, PillTone.warn),
          const SizedBox(width: 8),
          _stat(context, 'Syncing', counts[SyncStatus.syncing]!, PillTone.warn),
          const SizedBox(width: 8),
          _stat(context, 'Synced', counts[SyncStatus.synced]!, PillTone.ok),
          const SizedBox(width: 8),
          _stat(context, 'Failed', counts[SyncStatus.failed]!, PillTone.bad),
        ]),
        const SizedBox(height: 14),
        PrButton(
          _busy ? 'Syncing…' : 'Sync now',
          icon: Icons.sync,
          block: true,
          onTap: _busy ? null : _syncNow,
        ),
        const SizedBox(height: 18),
        if (_records.isEmpty)
          PrEmpty(
            icon: Icons.sync,
            title: 'No offline records',
            sub: 'Collected records are PATCHed to the server directly, so the '
                'offline queue is normally empty. It fills when you are offline.',
          )
        else
          for (final s in SyncStatus.values) ...[
            if (groups[s]!.isNotEmpty) ...[
              SectionTitle('${syncStatusLabel(s)} · ${groups[s]!.length}'),
              _card(context, child: Column(children: [
                for (final r in groups[s]!)
                  _row(context, r),
              ])),
              const SizedBox(height: 12),
            ],
          ],
      ],
    );
  }

  Widget _stat(BuildContext context, String label, int n, PillTone tone) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(
          color: cs.surfaceContainerLow,
          borderRadius: BorderRadius.circular(VendorTheme.rCard),
        ),
        child: Column(children: [
          Text('$n',
              style: TextStyle(
                  fontSize: 20, fontWeight: FontWeight.w800, color: cs.onSurface)),
          const SizedBox(height: 2),
          Text(label, style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
        ]),
      ),
    );
  }

  Widget _card(BuildContext context, {required Widget child}) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 6),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(VendorTheme.rCard),
      ),
      child: child,
    );
  }

  Widget _row(BuildContext context, StudentRecord r) {
    final cs = Theme.of(context).colorScheme;
    final failed = r.status == SyncStatus.failed;
    return ListTile(
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
      leading: CircleAvatar(
        radius: 20,
        backgroundColor: cs.surfaceContainerHighest,
        child: Icon(Icons.person_outline, color: cs.onSurfaceVariant),
      ),
      title: Text(r.fullName.isEmpty ? r.admissionNo : r.fullName,
          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      subtitle: Text(
        r.admissionNo.isEmpty
            ? (r.reason ?? syncStatusLabel(r.status))
            : '${r.admissionNo}${r.reason != null ? ' · ${r.reason}' : ''}',
        style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
      ),
      trailing: Row(mainAxisSize: MainAxisSize.min, children: [
        Pill(syncStatusLabel(r.status), tone: _tone(r.status)),
        if (failed) ...[
          const SizedBox(width: 4),
          IconButton(
            tooltip: 'Retry',
            icon: const Icon(Icons.refresh, size: 20),
            onPressed: _busy ? null : () => _retryOne(r),
          ),
        ],
      ]),
    );
  }
}

/// Vendor field-exec SYNC CONFLICT screen (E6) — records the server flagged as
/// a conflict. Never silently overwritten (C68): each row shows the reason and
/// is resolved explicitly (re-sync) or left for review.
class VendorConflictScreen extends StatefulWidget {
  const VendorConflictScreen({
    super.key,
    required this.api,
    required this.clientId,
    required this.onBlocked,
    this.loadRecords,
    this.runSyncNow,
  });

  final Api api;
  final String clientId;
  final void Function(String title, String reason) onBlocked;
  final Future<List<StudentRecord>> Function()? loadRecords;
  final Future<SyncResult> Function()? runSyncNow;

  @override
  State<VendorConflictScreen> createState() => _VendorConflictScreenState();
}

class _VendorConflictScreenState extends State<VendorConflictScreen> {
  List<StudentRecord> _records = [];
  bool _loading = true;
  String? _error;
  bool _busy = false;

  Future<List<StudentRecord>> _loadRecords() =>
      (widget.loadRecords ?? () => LocalDb.instance.all())();

  Future<SyncResult> _runSyncNow() => (widget.runSyncNow ??
      () => SyncService(api: widget.api, db: LocalDb.instance)
          .syncNow(widget.clientId))();

  @override
  void initState() {
    super.initState();
    _reload();
  }

  void _reload() {
    setState(() {
      _loading = true;
      _error = null;
    });
    _loadRecords().then((rows) {
      if (!mounted) return;
      setState(() {
        // C68: only records the server flagged (Failed with a reason) are
        // conflicts. Records with no reason are plain failures.
        _records = rows
            .where((r) => r.status == SyncStatus.failed && r.reason != null)
            .toList();
        _loading = false;
      });
    }).catchError((e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    });
  }

  Future<void> _resolve(StudentRecord r) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await LocalDb.instance.updateStatus(r.clientUuid, SyncStatus.pending,
          reason: 'reviewed');
      final result = await _runSyncNow();
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(result.summary)));
      _reload();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Resolve failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Padding(
          padding: EdgeInsets.all(16), child: PrSkeletonList());
    }
    if (_error != null) {
      return PrError(
          message: 'Could not load sync conflicts: $_error', onRetry: _reload);
    }

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Row(children: [
          Expanded(
            child: Text('Sync conflicts',
                style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
          ),
          Pill('${_records.length} flagged', tone: PillTone.bad),
        ]),
        const SizedBox(height: 6),
        Text(
            'Conflicts are flagged for review and never silently overwritten '
            '(C68). Resolve one, or re-sync the queue after reviewing.',
            style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
        const SizedBox(height: 14),
        if (_records.isEmpty)
          PrEmpty(
            icon: Icons.verified_outlined,
            title: 'No sync conflicts',
            sub: 'Every offline record synced cleanly or is still pending. '
                'A conflict only appears when the server rejects a record '
                'because it disagrees with the stored value.',
          )
        else
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(vertical: 6),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(VendorTheme.rCard),
            ),
            child: Column(children: [
              for (final r in _records)
                ListTile(
                  shape: RoundedRectangleBorder(
                      borderRadius:
                          BorderRadius.circular(VendorTheme.rMorph)),
                  leading: CircleAvatar(
                    radius: 20,
                    backgroundColor: cs.errorContainer,
                    child: Icon(Icons.sync_problem,
                        color: cs.onErrorContainer),
                  ),
                  title: Text(
                      r.fullName.isEmpty ? r.admissionNo : r.fullName,
                      style: const TextStyle(
                          fontSize: 14, fontWeight: FontWeight.w600)),
                  subtitle: Text(
                    '${r.admissionNo} · ${r.reason ?? 'Conflict'}',
                    style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
                  ),
                  trailing: IconButton(
                    tooltip: 'Resolve',
                    icon: Icon(Icons.task_alt, color: cs.primary),
                    onPressed: _busy ? null : () => _resolve(r),
                  ),
                ),
            ]),
          ),
      ],
    );
  }
}
