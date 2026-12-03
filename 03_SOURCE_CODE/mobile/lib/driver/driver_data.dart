/// EdumID Driver app — faithful sample data, ported 1:1 from the prototype
/// `driver_app_prototype.html` (the `D_`-prefixed mock constants).
///
/// These mirror the prototype's own "design-only, mock data" seeds (route,
/// vehicle, students roster, incidents history, recognition cards and the demo
/// driver identity). They are reproduced EXACTLY so the port looks and behaves
/// like the prototype — they are NOT presented as live backend data. Anything
/// the prototype itself labels a "design preview" (route map, GPS device,
/// trip GPS capture) is honest-blocked in the screens, never faked as live.
///
/// LIVE data (notifications + sign-out) is fetched through the threaded [Api]
/// in `driver_app.dart` / `driver_screens.dart`, never from here.
class DriverData {
  DriverData._();

  // ── D_driver (demo driver identity) ────────────────────────────────────────
  static const String driverName = 'Rakesh Kumar';
  static const String driverFirst = 'Rakesh';
  static const String driverId = 'DRV-2019-045';
  static const String school = 'Green Valley Public School';
  static const String schoolCode = 'GVPS-1102';
  static const String driverMobile = '+91 98••• ••312';
  static const String altMobile = '+91 97••• ••415';
  static const String driverEmail = 'rakesh.k@transport.gvps.edu';
  static const String gender = 'Male';
  static const String dob = '12 Jun 1987';
  static const String address = 'H.No 23, Station Road, Pune 411001';

  // D_driver.emp
  static const String joinDate = '01 Apr 2019';
  static const String empStatus = 'Active';
  static const String licenseNo = 'MH12 2019 004521';
  static const String licenseExpiry = '31 Mar 2028';
  static const String licenseDoc = 'Uploaded · 2.1 MB';
  static const String verification = 'Verified';

  // D_driver.emg
  static const String emgName = 'Sunita Kumar';
  static const String emgPhone = '+91 99••• ••210';
  static const String emgRelation = 'Spouse';

  // ── D_vehicle ─────────────────────────────────────────────────────────────
  static const String vehicleNo = 'MH-12 AB 4521';
  static const String vehicleType = 'Bus';
  static const String vehicleCapacity = '42 seats';
  static const String vehicleReg = 'School bus · yellow · permitted';
  static const String vehicleStatus = 'Active';
  static const String gpsStatus = 'Active'; // D_vehicle.gps
  static const String gpsId = 'GPS-8821';

  // ── D_route + stops ───────────────────────────────────────────────────────
  static const String routeName = 'Route 3 · Green Valley';
  static const String routeNumber = 'RT-03';
  static const String routeType = 'Both';
  static const String routeStatus = 'Active';
  static const int studentsCount = 36;
  static const int stopsCount = 6;

  static const List<DriverStop> stops = [
    DriverStop(1, 'Green Valley School', 'Main Gate', '07:00', '15:30', 0),
    DriverStop(2, 'MG Road', 'Near City Mall', '07:10', '15:20', 8),
    DriverStop(3, 'Aundh Gaon', 'Bus Stop 4', '07:18', '15:12', 7),
    DriverStop(4, 'Baner Circle', 'Opp. Bank', '07:25', '15:05', 9),
    DriverStop(5, 'Balewadi', 'Phata Stop', '07:32', '14:58', 6),
    DriverStop(6, 'Hinjewadi Phase 1', 'IT Park Gate', '07:40', '14:50', 6),
  ];

  // ── D_trip ────────────────────────────────────────────────────────────────
  static const String tripId = 'TRP-2026-11-22-03';
  static const String tripDate = '22 Nov 2026';
  static const String tripType = 'Morning Pickup';
  static const List<String> tripTypes = ['Morning Pickup', 'Afternoon Drop', 'Other'];

  // ── D_students (roster; pickup/drop state is mutated in the trip workflow) ─
  static const List<DriverStudent> students = [
    DriverStudent('Aarav Sharma', 'ADM-2024-0871', 'Class 10', 'A', 'MG Road',
        'Pending', 'Pending', '+91 98••• ••543'),
    DriverStudent('Meera Iyer', 'ADM-2024-0923', 'Class 9', 'B', 'Aundh Gaon',
        'Pending', 'Pending', '+91 97••• ••219'),
    DriverStudent('Kabir Mehta', 'ADM-2023-0711', 'Class 11', 'A', 'Baner Circle',
        'Picked Up', 'Pending', '+91 99••• ••804'),
    DriverStudent('Sana Patel', 'ADM-2024-0987', 'Class 8', 'A', 'Balewadi',
        'Picked Up', 'Pending', '+91 96••• ••311'),
    DriverStudent('Dev Nair', 'ADM-2024-0880', 'Class 10', 'B', 'Hinjewadi Phase 1',
        'Picked Up', 'Pending', '+91 95••• ••640'),
    DriverStudent('Ananya Rao', 'ADM-2025-0142', 'Class 7', 'A', 'MG Road',
        'Pending', 'Pending', '+91 98••• ••118'),
    DriverStudent('Rohan Gupta', 'ADM-2024-0791', 'Class 9', 'A', 'Baner Circle',
        'Absent', '—', '+91 97••• ••902'),
    DriverStudent('Ishita Singh', 'ADM-2023-0648', 'Class 12', 'B', 'Aundh Gaon',
        'Pending', 'Pending', '+91 99••• ••477'),
  ];

  // ── D_incidents (history seed) ────────────────────────────────────────────
  static const List<DriverIncident> incidents = [
    DriverIncident(
      id: 'INC-2026-0119',
      type: 'Traffic / delay',
      date: '18 Nov 2026',
      desc: 'Heavy traffic on Baner road — reached school 12 min late. Parents notified.',
      gps: '18.5623° N, 73.7880° E',
      emergency: false,
      status: 'Reviewed',
    ),
    DriverIncident(
      id: 'INC-2026-0106',
      type: 'Vehicle issue',
      date: '05 Nov 2026',
      desc: 'AC not working on afternoon drop. Reported to transport desk; resolved next day.',
      gps: 'Captured',
      emergency: false,
      status: 'Submitted',
    ),
  ];

  // ── D_SOCIAL_CARDS (recognition; driver shares their OWN safety record) ────
  static const List<DriverRecognition> recognitionCards = [
    DriverRecognition('🛣️', 'Safe-Trip Milestone', '1,000 incident-free trips'),
    DriverRecognition('⏱️', 'On-Time Streak', '60 consecutive on-time runs'),
    DriverRecognition('🚌', 'Safe Transport Hero', 'Route 3 · Green Valley'),
    DriverRecognition('🛡️', 'Zero-Incident Month', 'November 2026 · no reports'),
    DriverRecognition('🎒', 'Student-Safety Champion', 'Boarding & drop vigilance'),
    DriverRecognition('📋', 'Perfect Attendance Run', 'Term 1 · no missed duty'),
    DriverRecognition('🏅', 'Defensive-Driving Award', 'Certified · advanced course'),
    DriverRecognition('✅', 'Vehicle Safety Check', '100% pre-trip checks logged'),
  ];

  /// Incident-type options (D_screenIncident select).
  static const List<String> incidentTypes = [
    'Traffic / delay',
    'Vehicle issue',
    'Student incident',
    'Road hazard',
    'Medical emergency',
    'Other',
  ];
}

/// A route stop (D_route.stops entry).
class DriverStop {
  const DriverStop(this.seq, this.name, this.loc, this.pickup, this.drop, this.students);
  final int seq;
  final String name;
  final String loc;
  final String pickup;
  final String drop;
  final int students;
}

/// A student on the route (D_students entry). `pick`/`drop` are mutable in the
/// trip workflow (the prototype mutates D_students in place).
class DriverStudent {
  const DriverStudent(this.name, this.adm, this.cls, this.sec, this.stop,
      this.pick, this.drop, this.guard);
  final String name;
  final String adm;
  final String cls;
  final String sec;
  final String stop;
  final String pick;
  final String drop;
  final String guard; // masked guardian contact
}

/// An incident report row (D_incidents entry).
class DriverIncident {
  const DriverIncident({
    required this.id,
    required this.type,
    required this.date,
    required this.desc,
    required this.gps,
    required this.emergency,
    required this.status,
  });
  final String id;
  final String type;
  final String date;
  final String desc;
  final String gps;
  final bool emergency;
  final String status;
}

/// A recognition card (D_SOCIAL_CARDS entry).
class DriverRecognition {
  const DriverRecognition(this.emoji, this.title, this.sub);
  final String emoji;
  final String title;
  final String sub;
}