/// Super Principal app data layer.
///
/// DEMO/SAMPLE DATA ONLY — clearly marked. Per the prototype-porting rule, any
/// screen without a live backend endpoint renders realistic sample data so the
/// UI is presentable; real `GET` calls replace these when endpoints land.
///
/// Scope rule (approved design): every dashboard section derives from the
/// scope resolver (`inScope`), never from a base single-unit array, and every
/// count is derived from records, never a hand-maintained master field.
library;

/// A campus under the Super Principal's oversight (base school code suffix).
class SpCampus {
  const SpCampus({
    required this.code,
    required this.name,
    required this.principal,
    required this.students,
    required this.classes,
    required this.teachers,
    required this.staff,
    required this.attendanceToday,
  });

  /// Suffixed school code, e.g. `GVPS_1`.
  final String code;
  final String name;
  final String principal;
  final int students;
  final int classes;
  final int teachers;
  final int staff;

  /// Present count today (of [students]) — derived, never a stale master field.
  final int attendanceToday;

  double get attendancePct =>
      students == 0 ? 0 : (attendanceToday / students * 100);
}

/// Demo campus set for the Super Principal (base code `GVPS` → `_1.._3`).
const List<SpCampus> spDemoCampuses = [
  SpCampus(
    code: 'GVPS_1',
    name: 'Green Valley Public School — Main',
    principal: 'Mrs. Anita Sharma',
    students: 412,
    classes: 18,
    teachers: 24,
    staff: 11,
    attendanceToday: 389,
  ),
  SpCampus(
    code: 'GVPS_2',
    name: 'Green Valley Public School — North',
    principal: 'Mr. Rajesh Verma',
    students: 236,
    classes: 12,
    teachers: 16,
    staff: 8,
    attendanceToday: 214,
  ),
  SpCampus(
    code: 'GVPS_3',
    name: 'Green Valley Public School — West',
    principal: 'Ms. Sunita Rao',
    students: 178,
    classes: 10,
    teachers: 12,
    staff: 6,
    attendanceToday: 160,
  ),
];

/// The active scope. `'ALL'` = consolidated oversight; otherwise a campus code.
class SpScope {
  SpScope._(this.value);
  final String value;

  static const String allScope = 'ALL';

  /// NOT-CHOSEN sentinel: the app boots to the campus gate until a pick is made.
  static const String notChosenScope = '__NOT_CHOSEN__';

  factory SpScope.notChosen() => SpScope._(notChosenScope);
  factory SpScope.all() => SpScope._(allScope);
  factory SpScope.campus(String code) => SpScope._(code);

  bool get isNotChosen => value == notChosenScope;
  bool get isAll => value == allScope;
  bool get isSingle => !isNotChosen && !isAll;

  /// Scope resolver: is [campus] inside the current scope?
  bool inScope(SpCampus c) => isAll || value == c.code;

  /// The campuses the current scope shows.
  List<SpCampus> resolve(List<SpCampus> all) =>
      isAll ? all : all.where(inScope).toList();
}

/// Derived aggregates for the current scope — always computed from records,
/// never a hand-maintained master field (approved SCOPE / derive rules).
class SpAggregates {
  SpAggregates(this.scoped);
  final List<SpCampus> scoped;

  int get totalStudents => scoped.fold(0, (a, c) => a + c.students);
  int get totalClasses => scoped.fold(0, (a, c) => a + c.classes);
  int get totalTeachers => scoped.fold(0, (a, c) => a + c.teachers);
  int get totalStaff => scoped.fold(0, (a, c) => a + c.staff);
  int get presentToday => scoped.fold(0, (a, c) => a + c.attendanceToday);
  double get attendancePct =>
      totalStudents == 0 ? 0 : (presentToday / totalStudents * 100);
}
