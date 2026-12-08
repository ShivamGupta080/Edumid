import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/principal/principal_home_metrics.dart';

/// Pure unit test for the Principal home dashboard metric derivation.
///
/// The dashboard MUST derive every KPI from live endpoint rows (no PrData
/// sample fallback). Classification uses the backend status vocabulary (see
/// backend src/modules): print_orders lifecycle, shipments `failed` = courier
/// discrepancy (C26), reprints `pending` = awaiting school-approve (C25),
/// complaints not `closed`/`resolved` = open (C37).
void main() {
  test('derives live counts from endpoint rows', () {
    final m = PrincipalHomeMetrics.from(
      orders: [
        {'status': 'in_production'},
        {'status': 'queued'},
        {'status': 'dispatched'},
        {'status': 'delivered'},
        {'status': 'closed'},
      ],
      shipments: [
        {'status': 'failed'},
        {'status': 'delivered'},
      ],
      reprints: [
        {'status': 'pending'},
        {'status': 'approved'},
        {'status': 'rejected'},
      ],
      complaints: [
        {'status': 'open'},
        {'status': 'in_progress'},
        {'status': 'closed'},
        {'status': 'resolved'},
      ],
      drivers: [
        {'id': 1},
        {'id': 2},
      ],
    );
    expect(m.activeProjects, 3); // in_production + queued + dispatched
    expect(m.inProduction, 2); // in_production + queued
    expect(m.dispatched, 1);
    expect(m.delivered, 2); // delivered + closed
    expect(m.openComplaints, 2); // open + in_progress
    expect(m.pendingReprints, 1); // only pending
    expect(m.pendingDelivery, 1); // only failed
    expect(m.nDrivers, 2);
  });

  test('empty live data yields null (honest em-dash), never a sample number',
      () {
    final m = PrincipalHomeMetrics.from(
      orders: const [],
      shipments: const [],
      reprints: const [],
      complaints: const [],
      drivers: const [],
    );
    expect(m.activeProjects, isNull);
    expect(m.inProduction, isNull);
    expect(m.dispatched, isNull);
    expect(m.delivered, isNull);
    expect(m.openComplaints, isNull);
    expect(m.pendingReprints, isNull);
    expect(m.pendingDelivery, isNull);
    expect(m.nDrivers, isNull);
  });

  test('a non-empty list with zero matches yields a real zero, not null', () {
    final m = PrincipalHomeMetrics.from(
      orders: [
        {'status': 'delivered'},
      ],
      shipments: [
        {'status': 'delivered'},
      ],
      reprints: [
        {'status': 'approved'},
      ],
      complaints: [
        {'status': 'closed'},
      ],
      drivers: [
        {'id': 1},
      ],
    );
    // orders list is non-empty but nothing is in production.
    expect(m.activeProjects, 0);
    expect(m.inProduction, 0);
    expect(m.dispatched, 0);
    expect(m.delivered, 1);
    // shipments list is non-empty but no 'failed' row.
    expect(m.pendingDelivery, 0);
    // reprints list is non-empty but no 'pending' row.
    expect(m.pendingReprints, 0);
    // complaints list is non-empty but all closed/resolved.
    expect(m.openComplaints, 0);
    // drivers is non-empty.
    expect(m.nDrivers, 1);
  });
}
