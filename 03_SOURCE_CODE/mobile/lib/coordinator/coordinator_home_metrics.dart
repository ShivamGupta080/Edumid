/// Pure derivation of the School Coordinator home dashboard KPIs from live
/// endpoint data — the coordinator-lane mirror of
/// [PrincipalHomeMetrics] (RBAC Phase E).
///
/// Every count is derived from REAL endpoint rows — there is NO CData sample
/// fallback. An EMPTY source list yields `null` (the screen renders the honest
/// em-dash `—`), never a fabricated number; a NON-empty list with zero matches
/// yields the real `0`. Classification uses the backend status vocabulary (see
/// backend `src/modules`): print_orders lifecycle `queued -> released ->
/// confirmed -> printing -> qc -> in_production -> ready_for_dispatch ->
/// dispatched -> partially_dispatched -> in_transit -> out_for_delivery ->
/// delivered -> closed`; shipments `failed` = courier discrepancy (C26);
/// reprints `pending` = awaiting the school Principal's school-approve (C25 —
/// status stays `pending` until the vendor-side resolve); complaints not
/// `closed`/`resolved` = open (C37).
class CoordHomeMetrics {
  /// Orders still in flight (status not in a terminal set). Null = no orders.
  final int? activeProjects;

  /// Orders in the pre-dispatch production pipeline. Null = no orders.
  final int? inProduction;

  /// Orders shipped but not yet confirmed delivered. Null = no orders.
  final int? dispatched;

  /// Orders delivered/closed/completed. Null = no orders.
  final int? delivered;

  /// Complaints not closed/resolved. Null = no complaints.
  final int? openComplaints;

  /// Reprints awaiting the school Principal's school-approve (C25).
  /// Null = none.
  final int? pendingReprints;

  /// Shipments with a courier discrepancy (C26). Null = none.
  final int? pendingDelivery;

  const CoordHomeMetrics({
    required this.activeProjects,
    required this.inProduction,
    required this.dispatched,
    required this.delivered,
    required this.openComplaints,
    required this.pendingReprints,
    required this.pendingDelivery,
  });

  factory CoordHomeMetrics.from({
    required List<dynamic> orders,
    required List<dynamic> shipments,
    required List<dynamic> reprints,
    required List<dynamic> complaints,
  }) {
    String status(dynamic m) =>
        '${(m is Map ? m['status'] : null) ?? ''}'.toLowerCase();

    /// Count rows matching [f]; null when the source list is empty (the honest
    /// empty marker, not a fabricated zero).
    int? countWhere(List<dynamic> rows, bool Function(String) f) =>
        rows.isEmpty ? null : rows.where((r) => f(status(r))).length;

    const terminal = {'delivered', 'closed', 'completed', 'cancelled'};
    const inProduction = {
      'queued', 'released', 'confirmed', 'printing', 'qc', 'in_production',
    };
    const dispatched = {
      'ready_for_dispatch', 'dispatched', 'partially_dispatched',
      'in_transit', 'out_for_delivery',
    };
    const delivered = {'delivered', 'closed', 'completed'};

    return CoordHomeMetrics(
      activeProjects: orders.isEmpty
          ? null
          : orders.where((o) => !terminal.contains(status(o))).length,
      inProduction: countWhere(orders, (s) => inProduction.contains(s)),
      dispatched: countWhere(orders, (s) => dispatched.contains(s)),
      delivered: countWhere(orders, (s) => delivered.contains(s)),
      openComplaints: countWhere(
          complaints, (s) => s != 'closed' && s != 'resolved'),
      pendingReprints: countWhere(reprints, (s) => s == 'pending'),
      pendingDelivery: countWhere(shipments, (s) => s == 'failed'),
    );
  }
}
