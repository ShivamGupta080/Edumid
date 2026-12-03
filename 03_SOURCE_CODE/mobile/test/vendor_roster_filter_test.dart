import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/vendor/vendor_roster_filter.dart';

Map<String, dynamic> _row({
  String id = '1',
  String name = 'Rahul Kumar',
  String adm = 'A-1001',
  String classId = '6',
  String status = 'Pending',
}) =>
    {
      'id': id,
      'full_name': name,
      'admission_no': adm,
      'class_id': classId,
      'status': status,
    };

void main() {
  final rows = [
    _row(id: '1', name: 'Rahul Kumar', adm: 'A-1001', classId: '6', status: 'Pending'),
    _row(id: '2', name: 'Priya Sharma', adm: 'A-1002', classId: '7', status: 'In Progress'),
    _row(id: '3', name: 'Amit Verma', adm: 'B-2001', classId: '6', status: 'Completed'),
    _row(id: '4', name: 'Sneha Gupta', adm: 'B-2002', classId: '8', status: 'pending'),
  ];

  group('filterRoster', () {
    test('returns all rows when no filters', () {
      expect(filterRoster(rows).length, 4);
    });

    test('filters by name search (case-insensitive, contains)', () {
      final out = filterRoster(rows, q: 'rahul');
      expect(out.length, 1);
      expect(out.first['full_name'], 'Rahul Kumar');
    });

    test('filters by admission number search', () {
      final out = filterRoster(rows, q: 'B-2001');
      expect(out.length, 1);
      expect(out.first['full_name'], 'Amit Verma');
    });

    test('filters by class id (exact)', () {
      final out = filterRoster(rows, classId: '6');
      expect(out.length, 2);
      expect(out.every((r) => '${r['class_id']}' == '6'), isTrue);
    });

    test('filters by status (case-insensitive contains)', () {
      // 'Pending' matches both 'Pending' and 'pending'.
      final out = filterRoster(rows, statusLabel: 'Pending');
      expect(out.length, 2);
    });

    test('filters by status "In Progress" (underscore-normalised)', () {
      final out = filterRoster(rows, statusLabel: 'In Progress');
      expect(out.length, 1);
      expect(out.first['full_name'], 'Priya Sharma');
    });

    test('combines search + class + status', () {
      final out = filterRoster(rows, q: 'a', classId: '6', statusLabel: 'Completed');
      expect(out.length, 1);
      expect(out.first['full_name'], 'Amit Verma');
    });

    test('status label "All" applies no status filter', () {
      final out = filterRoster(rows, statusLabel: 'All');
      expect(out.length, 4);
    });

    test('classId "All" / null applies no class filter', () {
      final out = filterRoster(rows, classId: null);
      expect(out.length, 4);
    });

    test('search + class no match returns empty', () {
      final out = filterRoster(rows, q: 'zzz', classId: '6');
      expect(out, isEmpty);
    });
  });
}
