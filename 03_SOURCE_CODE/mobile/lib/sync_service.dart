import 'api.dart';
import 'local_db.dart';
import 'student_record.dart';

/// Result of one "Sync now" run.
class SyncResult {
  SyncResult({
    required this.pushed,
    required this.synced,
    required this.conflicts,
    required this.failed,
    this.error,
  });

  final int pushed;
  final int synced;
  final int conflicts;
  final int failed;
  final String? error;

  bool get ok => error == null;

  String get summary {
    if (error != null) return 'Sync failed: $error';
    return 'Synced $synced, conflicts $conflicts, failed $failed';
  }
}

/// Pushes locally-collected records to the backend.
///
/// Idempotency: each record carries a client-generated idempotency_key, so a
/// replay after a crash or retry is safe — the server upserts on that key and
/// reports per-record status. The app never decides authorization and never
/// sends a role; it only presents the bearer token the server issued.
class SyncService {
  SyncService({required this.api, required this.db});
  final Api api;
  final LocalDb db;

  Future<SyncResult> syncNow(String clientId) async {
    // Recover records stranded in 'Syncing' by a previous crash: the
    // idempotency key makes re-pushing them safe.
    final stranded = await db.byStatus(SyncStatus.syncing);
    for (final r in stranded) {
      await db.updateStatus(r.clientUuid, SyncStatus.pending,
          reason: 'recovered');
    }

    final pending = await db.byStatus(SyncStatus.pending);
    if (pending.isEmpty) return SyncResult(pushed: 0, synced: 0, conflicts: 0, failed: 0);

    for (final r in pending) {
      await db.updateStatus(r.clientUuid, SyncStatus.syncing);
    }

    try {
      final results = await api.syncStudents(clientId, [
        for (final r in pending) _payload(r),
      ]);
      var synced = 0, conflicts = 0, failed = 0;
      for (final item in results) {
        final map = item as Map;
        final uuid = map['client_uuid'] as String?;
        if (uuid == null) continue;
        final status = '${map['status']}';
        switch (status) {
          case 'Synced':
            await db.updateStatus(uuid, SyncStatus.synced,
                serverId: map['server_id'] as String?, reason: null);
            synced++;
            break;
          case 'Conflict':
            // Flagged locally, never silently overwritten (C68).
            await db.updateStatus(uuid, SyncStatus.failed,
                reason: (map['reason'] as String?) ?? 'Conflict');
            conflicts++;
            break;
          default:
            await db.updateStatus(uuid, SyncStatus.failed,
                reason: (map['reason'] as String?) ?? status);
            failed++;
        }
      }
      return SyncResult(
        pushed: pending.length,
        synced: synced,
        conflicts: conflicts,
        failed: failed,
      );
    } catch (e) {
      // Network/server error: flip the batch back to Pending so a later
      // "Sync now" retries. Idempotency keys keep that safe.
      for (final r in pending) {
        await db.updateStatus(r.clientUuid, SyncStatus.pending,
            reason: '$e');
      }
      return SyncResult(
        pushed: pending.length,
        synced: 0,
        conflicts: 0,
        failed: pending.length,
        error: '$e',
      );
    }
  }

  Map<String, dynamic> _payload(StudentRecord r) => {
        'client_uuid': r.clientUuid,
        'idempotency_key': r.idempotencyKey,
        'admission_no': r.admissionNo,
        'full_name': r.fullName,
        if (r.rollNo != null && r.rollNo!.isNotEmpty) 'roll_no': r.rollNo,
        if (r.profilePath != null) 'profile': r.profilePath,
        'custom_fields': r.customFields ?? <String, dynamic>{},
      };
}
