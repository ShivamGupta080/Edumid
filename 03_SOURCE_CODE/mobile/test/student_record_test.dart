import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/student_record.dart';

// Pure unit test for the offline record model + SyncStatus state machine
// (PRS C43/C68): Pending -> Syncing -> Synced | Failed. A Conflict result is
// flagged (Failed + reason) and never silently overwritten.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('SyncStatus has the four canonical states (C43)', () {
    expect(SyncStatus.values.map((s) => s.name).toSet(),
        {'pending', 'syncing', 'synced', 'failed'});
  });

  test('new offline record defaults to Pending', () {
    final rec = StudentRecord(
      clientUuid: 'u1',
      idempotencyKey: 'u1',
      admissionNo: 'ADM001',
      fullName: 'Test Student',
    );
    expect(rec.status, SyncStatus.pending);
    expect(syncStatusToDb(rec.status), 'Pending');
  });

  test('record transitions Pending -> Syncing -> Synced (stores serverId)', () {
    final rec = StudentRecord(
      clientUuid: 'u2',
      idempotencyKey: 'u2',
      admissionNo: 'ADM002',
      fullName: 'Another Student',
      profilePath: '/tmp/photo.jpg',
    );
    rec.status = SyncStatus.syncing;
    expect(syncStatusToDb(rec.status), 'Syncing');
    final synced = rec.copyWith(status: SyncStatus.synced, serverId: 'srv-9');
    expect(synced.status, SyncStatus.synced);
    expect(synced.serverId, 'srv-9');
  });

  test('conflict flags record Failed with reason (never overwritten)', () {
    final rec = StudentRecord(
      clientUuid: 'u3',
      idempotencyKey: 'u3',
      admissionNo: 'ADM003',
      fullName: 'Third Student',
    );
    final failed = rec.copyWith(status: SyncStatus.failed, reason: 'conflict');
    expect(failed.status, SyncStatus.failed);
    expect(syncStatusToDb(failed.status), 'Failed');
    expect(failed.reason, 'conflict');
    expect(failed.clientUuid, 'u3'); // data intact, not overwritten
  });
}
