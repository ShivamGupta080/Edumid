/// Pure roster filtering for the Vendor (Field Executive) students screen.
///
/// Kept as a pure function so the class/status/search filter behaviour is
/// unit-testable without widgets. The roster rows come from
/// `GET /clients/:clientId/students`; class ids from `roster-counts`; the
/// student `status` field is part of the roster response. 'All' chips pass
/// `null`/'All' and apply no filter of that kind.
library;

String _norm(String s) => s.trim().toLowerCase().replaceAll('_', ' ');

/// Filters [rows] by an optional search query [q] (full_name / admission_no,
/// case-insensitive contains), an optional [classId] (exact match on the
/// roster's `class_id` field) and an optional [statusLabel] (case-insensitive
/// contains on the roster's `status` field). `null`, empty, or 'All' for
/// [classId]/[statusLabel] disables that filter.
List<Map<String, dynamic>> filterRoster(
  List<Map<String, dynamic>> rows, {
  String q = '',
  String? classId,
  String? statusLabel,
}) {
  final nq = _norm(q);
  final ncls = classId == null || classId.trim().isEmpty ? null : classId.trim();
  final nst = statusLabel == null || statusLabel.trim().isEmpty || _norm(statusLabel) == 'all'
      ? null
      : _norm(statusLabel);
  return rows.where((s) {
    if (nq.isNotEmpty) {
      final name = _norm('${s['full_name'] ?? ''}');
      final adm = _norm('${s['admission_no'] ?? ''}');
      if (!name.contains(nq) && !adm.contains(nq)) return false;
    }
    if (ncls != null && '${s['class_id'] ?? ''}' != ncls) return false;
    if (nst != null && !_norm('${s['status'] ?? ''}').contains(nst)) return false;
    return true;
  }).toList();
}
