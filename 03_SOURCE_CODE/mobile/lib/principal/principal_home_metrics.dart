/// Pure derivation of the Principal home dashboard KPIs from live endpoint data.
///
/// Every count is derived from real endpoint rows — there is NO sample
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
///
/// The card-stage snapshot tiles (`No photo` / `Data incomplete` /
/// `Proofs approved`) come from the `cardStage` block BW2 added to
/// `GET /school/students` ({dataComplete, photoUploaded, sentForPrinting,
/// proofApproved, deliveredToSchool, schoolReceiptConfirmed}).
class PrincipalHomeMetrics {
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
  /// Reprints awaiting the principal's school-approve (C25). Null = none.
  final int? pendingReprints;
  /// Shipments with a courier discrepancy (C26). Null = none.
  final int? pendingDelivery;
  /// Driver registry rows for the school. Null = none.
  final int? nDrivers;

  /// Teachers in the school directory (`GET /school/teachers`). Null = none.
  final int? nTeachers;
  /// Non-teaching staff rows (`GET /school/staff`). Null = none.
  final int? nStaff;
  /// Distinct `classScope` labels across the live classes. Null = no classes.
  final int? nSections;
  /// Students whose card photo is still missing (`cardStage.photoUploaded`).
  final int? noPhoto;
  /// Students with an incomplete card data set (`cardStage.dataComplete` false).
  final int? dataIncomplete;
  /// Students whose card proof is approved (`cardStage.proofApproved`).
  final int? proofsApproved;

  const PrincipalHomeMetrics({
    required this.activeProjects,
    required this.inProduction,
    required this.dispatched,
    required this.delivered,
    required this.openComplaints,
    required this.pendingReprints,
    required this.pendingDelivery,
    required this.nDrivers,
    this.nTeachers,
    this.nStaff,
    this.nSections,
    this.noPhoto,
    this.dataIncomplete,
    this.proofsApproved,
  });

  factory PrincipalHomeMetrics.from({
    required List<dynamic> orders,
    required List<dynamic> shipments,
    required List<dynamic> reprints,
    required List<dynamic> complaints,
    required List<dynamic> drivers,
    List<dynamic> teachers = const [],
    List<dynamic> staff = const [],
    List<dynamic> classes = const [],
    List<dynamic> students = const [],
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

    /// `cardStage.<key> == true` on one student row (absent stage = false).
    bool stage(Map m, String key) {
      final s = m['cardStage'];
      return s is Map && s[key] == true;
    }

    final studentRows = students.whereType<Map>().toList(growable: false);
    int? studentCount(bool Function(Map) f) =>
        students.isEmpty ? null : studentRows.where(f).length;

    final scopes = <String>{};
    for (final c in classes.whereType<Map>()) {
      final s = '${c['classScope'] ?? ''}'.trim();
      if (s.isNotEmpty) scopes.add(s);
    }

    return PrincipalHomeMetrics(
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
      nDrivers: drivers.isEmpty ? null : drivers.length,
      nTeachers: teachers.isEmpty ? null : teachers.length,
      nStaff: staff.isEmpty ? null : staff.length,
      nSections: classes.isEmpty ? null : scopes.length,
      noPhoto: studentCount((m) => !stage(m, 'photoUploaded')),
      dataIncomplete: studentCount((m) => !stage(m, 'dataComplete')),
      proofsApproved: studentCount((m) => stage(m, 'proofApproved')),
    );
  }
}
