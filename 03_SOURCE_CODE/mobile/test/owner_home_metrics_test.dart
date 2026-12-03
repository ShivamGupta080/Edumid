import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/owner/owner_home_metrics.dart';

// Pure unit test for the Owner Home dashboard metric derivation.
//
// The dashboard MUST derive every count from live endpoint rows (no OData sample
// fallback) so an empty backend never shows a fabricated number. Classification
// uses the backend status vocabulary (print_orders lifecycle: queued ->
// in_production -> dispatched -> delivered/completed; shipments: failed ->
// courier discrepancy; reprints: pending -> awaiting approval; complaints:
// not closed/resolved -> open; proofs: pending -> awaiting sign-off).
void main() {
  test('derives live counts from endpoint rows', () {
    final m = OwnerHomeMetrics.from(
      overview: {'total_students': 10, 'total_teachers': 2, 'total_classes': 5},
      proofs: [
        {'status': 'pending'},
        {'status': 'approved'},
      ],
      complaints: [
        {'status': 'Open'},
        {'status': 'closed'},
        {'status': 'resolved'},
      ],
      reprints: [
        {'status': 'pending'},
        {'status': 'approved'},
      ],
      shipments: [
        {'status': 'delivered'},
        {'status': 'failed'},
      ],
      orders: [
        {'status': 'queued'},
        {'status': 'in_production'},
        {'status': 'dispatched'},
        {'status': 'delivered'},
        {'status': 'completed'},
      ],
      attendance: {'total': 40, 'present': 32},
    );
    expect(m.nStudents, 10);
    expect(m.nTeachers, 2);
    expect(m.nClasses, 5);
    expect(m.proofPending, 1);
    expect(m.openComplaints, 1);
    expect(m.reprintsWithPrincipal, 1);
    expect(m.deliveryDiscrepancies, 1);
    expect(m.inProduction, 1);
    expect(m.dispatched, 1);
    expect(m.delivered, 2); // delivered + completed
    expect(m.schoolPresent, 32);
    expect(m.schoolTotal, 40);
    expect(m.schoolPct, 80);
  });

  test('empty live data yields zero counts, never a sample fallback', () {
    final m = OwnerHomeMetrics.from(
      overview: const {},
      proofs: const [],
      complaints: const [],
      reprints: const [],
      shipments: const [],
      orders: const [],
      attendance: const {},
    );
    expect(m.nStudents, 0);
    expect(m.nTeachers, 0);
    expect(m.nClasses, 0);
    expect(m.proofPending, 0);
    expect(m.openComplaints, 0);
    expect(m.reprintsWithPrincipal, 0);
    expect(m.deliveryDiscrepancies, 0);
    expect(m.inProduction, 0);
    expect(m.dispatched, 0);
    expect(m.delivered, 0);
    expect(m.schoolPct, 0);
  });

  test('overview totals fall back to the counts map, never sample', () {
    final m = OwnerHomeMetrics.from(
      overview: {'counts': {'students': 3, 'teachers': 1, 'classes': 2}},
      proofs: const [],
      complaints: const [],
      reprints: const [],
      shipments: const [],
      orders: const [],
      attendance: const {},
      staff: const [],
      drivers: const [],
      catalog: const [],
    );
    expect(m.nStudents, 3);
    expect(m.nTeachers, 1);
    expect(m.nClasses, 2);
  });

  test('derives staff/drivers/products/proofs-approved/notices live counts', () {
    final m = OwnerHomeMetrics.from(
      overview: const {},
      proofs: [
        {'status': 'approved'},
        {'status': 'approved'},
        {'status': 'pending'},
      ],
      complaints: const [],
      reprints: const [],
      shipments: const [],
      orders: const [],
      attendance: const {},
      staff: [
        {'id': 1},
        {'id': 2},
        {'id': 3},
      ],
      drivers: [
        {'id': 1},
        {'id': 2},
      ],
      catalog: [
        {'id': 1},
        {'id': 2},
        {'id': 3},
        {'id': 4},
      ],
    );
    expect(m.nStaff, 3);
    expect(m.nDrivers, 2);
    expect(m.nProducts, 4);
    expect(m.proofsApproved, 2);
    expect(m.notices, isEmpty);
  });

  test('empty live data yields zero counts, never a sample fallback', () {
    final m = OwnerHomeMetrics.from(
      overview: const {},
      proofs: const [],
      complaints: const [],
      reprints: const [],
      shipments: const [],
      orders: const [],
      attendance: const {},
      staff: const [],
      drivers: const [],
      catalog: const [],
    );
    expect(m.nStudents, 0);
    expect(m.nTeachers, 0);
    expect(m.nClasses, 0);
    expect(m.nStaff, 0);
    expect(m.nDrivers, 0);
    expect(m.nProducts, 0);
    expect(m.proofsApproved, 0);
    expect(m.proofPending, 0);
    expect(m.openComplaints, 0);
    expect(m.reprintsWithPrincipal, 0);
    expect(m.deliveryDiscrepancies, 0);
    expect(m.inProduction, 0);
    expect(m.dispatched, 0);
    expect(m.delivered, 0);
    expect(m.schoolPct, 0);
  });
}
