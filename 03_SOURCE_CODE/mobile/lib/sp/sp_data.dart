/// Super Principal data layer — the approved ADR-004 scope model.
///
/// The campus LIST is no longer sample data: the campus gate discovers the real
/// campuses the Super Principal oversees from the server (`GET /auth/contexts`,
/// see `Api.schoolContexts`), and every section reads client-scoped `/school/*`
/// + `/client/*` endpoints inside the chosen scope (C22 — no cross-campus leak).
/// Only the scope SENTINEL below is app-side; it never carries campus data.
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
