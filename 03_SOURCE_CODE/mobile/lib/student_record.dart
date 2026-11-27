/// Local student record collected offline (M7 offline-first).
/// Sync lifecycle per PRS C43/C68: Pending -> Syncing -> Synced | Failed.
/// A Conflict result is flagged locally and never silently overwritten.
class StudentRecord {
  StudentRecord({
    required this.clientUuid,
    required this.idempotencyKey,
    required this.admissionNo,
    required this.fullName,
    this.profilePath,
    this.rollNo,
    this.customFields,
    this.status = SyncStatus.pending,
    this.serverId,
    this.reason,
    this.createdAt,
    this.updatedAt,
  });

  final String clientUuid;

  /// Client-generated key so replays of the same record are safe server-side.
  final String idempotencyKey;
  final String admissionNo;
  final String fullName;
  final String? profilePath;
  final String? rollNo;
  final Map<String, dynamic>? customFields;
  SyncStatus status;
  String? serverId;
  String? reason;
  final String? createdAt;
  String? updatedAt;

  StudentRecord copyWith({
    SyncStatus? status,
    String? serverId,
    String? reason,
    String? updatedAt,
  }) =>
      StudentRecord(
        clientUuid: clientUuid,
        idempotencyKey: idempotencyKey,
        admissionNo: admissionNo,
        fullName: fullName,
        profilePath: profilePath,
        rollNo: rollNo,
        customFields: customFields,
        status: status ?? this.status,
        serverId: serverId ?? this.serverId,
        reason: reason ?? this.reason,
        createdAt: createdAt,
        updatedAt: updatedAt ?? this.updatedAt,
      );
}

enum SyncStatus { pending, syncing, synced, failed }

SyncStatus syncStatusFromDb(String v) {
  switch (v) {
    case 'Synced':
      return SyncStatus.synced;
    case 'Failed':
      return SyncStatus.failed;
    case 'Syncing':
      return SyncStatus.syncing;
    default:
      return SyncStatus.pending;
  }
}

String syncStatusToDb(SyncStatus s) {
  switch (s) {
    case SyncStatus.synced:
      return 'Synced';
    case SyncStatus.failed:
      return 'Failed';
    case SyncStatus.syncing:
      return 'Syncing';
    case SyncStatus.pending:
      return 'Pending';
  }
}

String syncStatusLabel(SyncStatus s) => syncStatusToDb(s);
