/// Single-campus school role data (Principal / Vice Principal).
///
/// DEMO/SAMPLE DATA — clearly marked. Real `GET` calls replace this when the
/// endpoints land. Counts are derived from records, never a hand-maintained
/// master field (approved scope/derive rule).
library;

/// The one campus a single-campus school role operates in.
class SchoolCampus {
  const SchoolCampus({
    required this.code,
    required this.name,
    required this.principal,
    required this.students,
    required this.classes,
    required this.teachers,
    required this.staff,
    required this.attendanceToday,
  });

  final String code;
  final String name;
  final String principal;
  final int students;
  final int classes;
  final int teachers;
  final int staff;
  final int attendanceToday;

  double get attendancePct =>
      students == 0 ? 0 : (attendanceToday / students * 100);
}

/// Demo campus for Principal / Vice Principal (single-campus roles).
const SchoolCampus gvpsMain = SchoolCampus(
  code: 'GVPS_1',
  name: 'Green Valley Public School — Main',
  principal: 'Mrs. Anita Sharma',
  students: 412,
  classes: 18,
  teachers: 24,
  staff: 11,
  attendanceToday: 389,
);

/// Derived metrics for a single campus — always computed from records.
class SchoolAgg {
  SchoolAgg(this.c);
  final SchoolCampus c;

  int get totalStudents => c.students;
  int get totalClasses => c.classes;
  int get totalTeachers => c.teachers;
  int get totalStaff => c.staff;
  int get presentToday => c.attendanceToday;
  double get attendancePct => c.attendancePct;
}
