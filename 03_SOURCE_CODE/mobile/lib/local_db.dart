import 'dart:convert';

import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';

import 'student_record.dart';

/// Local offline store for student records (M7 offline-first).
///
/// "Encrypted-ish": the DB lives in the app-private documents directory
/// (sandboxed by Android) and secrets are never written to it — no tokens or
/// roles are persisted. A production build would layer SQLCipher on top; the
/// access surface here is deliberately narrow so that swap is contained.
class LocalDb {
  LocalDb._();
  static final LocalDb instance = LocalDb._();

  Database? _db;

  Future<Database> get database async {
    final db = _db;
    if (db != null) return db;
    final dir = await getDatabasesPath();
    final opened = await openDatabase(
      p.join(dir, 'edumid_offline.db'),
      version: 1,
      onCreate: (d, v) => d.execute('''
        CREATE TABLE offline_students(
          client_uuid TEXT PRIMARY KEY,
          idempotency_key TEXT NOT NULL,
          admission_no TEXT,
          full_name TEXT,
          roll_no TEXT,
          profile_path TEXT,
          custom_fields TEXT,
          status TEXT NOT NULL DEFAULT 'Pending',
          server_id TEXT,
          reason TEXT,
          created_at TEXT,
          updated_at TEXT
        )
      '''),
    );
    _db = opened;
    return opened;
  }

  String _now() => DateTime.now().toUtc().toIso8601String();

  Future<void> insert(StudentRecord r) async {
    final db = await database;
    await db.insert(
      'offline_students',
      _toRow(r),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<List<StudentRecord>> all() async {
    final db = await database;
    final rows = await db.query('offline_students', orderBy: 'created_at DESC');
    return rows.map(_fromRow).toList();
  }

  Future<List<StudentRecord>> byStatus(SyncStatus s) async {
    final db = await database;
    final rows = await db.query(
      'offline_students',
      where: 'status = ?',
      whereArgs: [syncStatusToDb(s)],
      orderBy: 'created_at ASC',
    );
    return rows.map(_fromRow).toList();
  }

  Future<void> updateStatus(
    String clientUuid,
    SyncStatus status, {
    String? serverId,
    String? reason,
  }) async {
    final db = await database;
    await db.update(
      'offline_students',
      {
        'status': syncStatusToDb(status),
        'server_id': serverId,
        'reason': reason,
        'updated_at': _now(),
      },
      where: 'client_uuid = ?',
      whereArgs: [clientUuid],
    );
  }

  Map<String, Object?> _toRow(StudentRecord r) => {
        'client_uuid': r.clientUuid,
        'idempotency_key': r.idempotencyKey,
        'admission_no': r.admissionNo,
        'full_name': r.fullName,
        'roll_no': r.rollNo,
        'profile_path': r.profilePath,
        'custom_fields':
            r.customFields == null ? null : jsonEncode(r.customFields),
        'status': syncStatusToDb(r.status),
        'server_id': r.serverId,
        'reason': r.reason,
        'created_at': r.createdAt ?? _now(),
        'updated_at': r.updatedAt ?? _now(),
      };

  StudentRecord _fromRow(Map<String, Object?> row) {
    final cf = row['custom_fields'] as String?;
    return StudentRecord(
      clientUuid: row['client_uuid'] as String,
      idempotencyKey: row['idempotency_key'] as String,
      admissionNo: (row['admission_no'] as String?) ?? '',
      fullName: (row['full_name'] as String?) ?? '',
      rollNo: row['roll_no'] as String?,
      profilePath: row['profile_path'] as String?,
      customFields:
          cf == null ? null : (jsonDecode(cf) as Map).cast<String, dynamic>(),
      status: syncStatusFromDb(row['status'] as String),
      serverId: row['server_id'] as String?,
      reason: row['reason'] as String?,
      createdAt: row['created_at'] as String?,
      updatedAt: row['updated_at'] as String?,
    );
  }
}
