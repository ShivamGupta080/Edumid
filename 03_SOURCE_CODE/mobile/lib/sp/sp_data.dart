/// Super Principal data layer — the approved ADR-004 scope model.
///
/// The campus LIST is discovered from the server (`GET /auth/contexts`,
/// see `Api.schoolContexts`), and every section reads client-scoped
/// `/school/*` + `/client/*` endpoints inside the chosen scope (C22 —
/// no cross-campus leak).
library;

/// The active oversight scope. `'ALL'` = consolidated oversight across the
/// campuses the SP is bound to; otherwise the campusId of one chosen campus.
class SpScope {
  SpScope._(this.value);
  final String value;

  static const String allScope = 'ALL';

  /// NOT-CHOSEN sentinel: the app boots to the campus gate until a pick is made.
  static const String notChosenScope = '__NOT_CHOSEN__';

  factory SpScope.notChosen() => SpScope._(notChosenScope);
  factory SpScope.all() => SpScope._(allScope);
  factory SpScope.campus(String campusId) => SpScope._(campusId);

  bool get isNotChosen => value == notChosenScope;
  bool get isAll => value == allScope;
  bool get isSingle => !isNotChosen && !isAll;

  /// Whether [campusId] is inside the current scope (the SP may act on it).
  bool inScope(String campusId) => isAll || value == campusId;
}

/// A campus the SP oversees, resolved from a `/auth/contexts` school membership.
class SpCampus {
  const SpCampus({
    required this.campusId,
    required this.name,
    required this.code,
    this.students = 0,
    this.teachers = 0,
    this.staff = 0,
    this.location,
    this.principalName,
    this.vicePrincipalName,
  });

  factory SpCampus.fromMembership(Map<String, dynamic> m) => SpCampus(
        campusId: '${m['contextId'] ?? ''}',
        name: '${m['contextName'] ?? 'Campus'}',
        code: '${m['schoolCode'] ?? '—'}',
        students: (m['studentCount'] as num?)?.toInt() ?? 0,
        teachers: (m['teacherCount'] as num?)?.toInt() ?? 0,
        staff: (m['staffCount'] as num?)?.toInt() ?? 0,
        location: m['location'] != null ? '${m['location']}' : null,
        principalName: m['principalName'] != null ? '${m['principalName']}' : null,
        vicePrincipalName: m['vicePrincipalName'] != null ? '${m['vicePrincipalName']}' : null,
      );

  final String campusId;
  final String name;
  final String code;
  final int students;
  final int teachers;
  final int staff;
  final String? location;
  final String? principalName;
  final String? vicePrincipalName;
}