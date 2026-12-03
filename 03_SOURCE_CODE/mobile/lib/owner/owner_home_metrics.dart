/// Pure derivation of the Owner Home dashboard metrics from live endpoint data.
///
/// Every count is derived from real endpoint rows — there is NO sample-data
/// (OData) fallback, so an empty backend renders zeros, never a fabricated
/// number. Classification uses the backend status vocabulary (see backend
/// `src/` modules: print_orders lifecycle `queued -> in_production ->
/// dispatched -> delivered/completed`; shipments `failed` = courier
/// discrepancy; reprints `pending` = awaiting approval; complaints
/// not `closed`/`resolved` = open; proofs `pending` = awaiting sign-off;
/// attendance `total`/`present`).
class OwnerHomeMetrics {
  final int nStudents, nTeachers, nClasses;
  final int proofPending, openComplaints, reprintsWithPrincipal,
      deliveryDiscrepancies;
  final int inProduction, dispatched, delivered;
  final int schoolPresent, schoolTotal, schoolPct;
  final int nStaff, nDrivers, nProducts, proofsApproved;
  final List<dynamic> notices;

  const OwnerHomeMetrics({
    required this.nStudents,
    required this.nTeachers,
    required this.nClasses,
    required this.proofPending,
    required this.openComplaints,
    required this.reprintsWithPrincipal,
    required this.deliveryDiscrepancies,
    required this.inProduction,
    required this.dispatched,
    required this.delivered,
    required this.schoolPresent,
    required this.schoolTotal,
    required this.schoolPct,
    required this.nStaff,
    required this.nDrivers,
    required this.nProducts,
    required this.proofsApproved,
    required this.notices,
  });

  factory OwnerHomeMetrics.from({
    required Map<String, dynamic> overview,
    required List<dynamic> proofs,
    required List<dynamic> complaints,
    required List<dynamic> reprints,
    required List<dynamic> shipments,
    required List<dynamic> orders,
    required Map<String, dynamic> attendance,
    List<dynamic> staff = const [],
    List<dynamic> drivers = const [],
    List<dynamic> catalog = const [],
    List<dynamic> notices = const [],
  }) {
    final counts = overview['counts'] is Map ? overview['counts'] as Map : const {};

    int totalOf(String key) {
      final v = overview['total_$key'] ?? counts[key] ?? 0;
      return v is num ? v.toInt() : 0;
    }

    String status(dynamic m) =>
        '${(m is Map ? m['status'] : null) ?? ''}'.toLowerCase();

    int countWhere(List<dynamic> rows, bool Function(String) f) =>
        rows.where((r) => f(status(r))).length;

    final t = attendance['total'];
    final total = t is num ? t.toInt() : 0;
    final p = attendance['present'];
    final present = p is num ? p.toInt() : 0;
    final pct = total == 0 ? 0 : (present / total * 100).round();

    return OwnerHomeMetrics(
      nStudents: totalOf('students'),
      nTeachers: totalOf('teachers'),
      nClasses: totalOf('classes'),
      proofPending: countWhere(proofs, (s) => s == 'pending'),
      openComplaints:
          countWhere(complaints, (s) => s != 'closed' && s != 'resolved'),
      reprintsWithPrincipal: countWhere(reprints, (s) => s == 'pending'),
      deliveryDiscrepancies: countWhere(shipments, (s) => s == 'failed'),
      inProduction:
          countWhere(orders, (s) => s == 'in_production' || s == 'production'),
      dispatched: countWhere(orders, (s) => s == 'dispatched'),
      delivered:
          countWhere(orders, (s) => s == 'delivered' || s == 'completed'),
      schoolPresent: present,
      schoolTotal: total,
      schoolPct: pct,
      nStaff: staff.length,
      nDrivers: drivers.length,
      nProducts: catalog.length,
      proofsApproved: countWhere(proofs, (s) => s == 'approved'),
      notices: notices,
    );
  }
}
