/// EdumID Parent app — faithful DESIGN-ONLY sample data, reproduced 1:1 from
/// the prototype `02_DESIGN/Mobile_Design/parent_app_prototype.html`
/// (`parent`, `wards[]`, `parentNotifs`, `corrections`, `correctionCats`,
/// `idStatusFlow`, `PAR_SOCIAL_CARDS`).
///
/// NONE of this is real student data and NONE of it is persisted: the backend
/// has no parent-scoped endpoints for wards / ID-cards / attendance / notices /
/// verification / corrections (verified against the live backend on
/// 127.0.0.1:3000 — see `parent_app.dart` for the per-endpoint guard audit).
/// Every surface that renders this data is labelled as a demo/preview and every
/// WRITE behind it honest-blocks (R-1/R-2: never fake success, never invent a
/// permission). Only the user-scoped notifications + sign-out are LIVE.
library;

/* ------------------------------------------------------------------ */
/* Parent (guardian) account                                           */
/* ------------------------------------------------------------------ */

class ParParent {
  const ParParent({
    required this.name,
    required this.relation,
    required this.phone,
    required this.mobileRaw,
    required this.schoolCode,
    required this.email,
    required this.student,
  });
  final String name;
  final String relation;
  final String phone;
  final String mobileRaw;
  final String schoolCode;
  final String email;
  final String student;
  String get firstName => name.split(' ').first;
}

/// Prototype `const parent = {...}` (design-only; the login password is the
/// registered mobile per D-021-A — never hard-coded into a real request).
const ParParent parParent = ParParent(
  name: 'Rakesh Sharma',
  relation: 'Father / Guardian 1',
  phone: '+91 98••• ••543',
  mobileRaw: '9812345543',
  schoolCode: 'GVPS-1102',
  email: 'rakesh.sharma@example.com',
  student: 'Aarav Sharma',
);

/* ------------------------------------------------------------------ */
/* Ward / child model (multi-ward: pick-a-child, no cross-child)        */
/* ------------------------------------------------------------------ */

class ParStop {
  const ParStop(this.name, this.time, this.state);
  final String name;
  final String time;
  final String state; // done | next | todo
}

class ParBus {
  const ParBus({
    required this.route,
    required this.no,
    required this.stop,
    required this.time,
    required this.speed,
    required this.eta,
    required this.nextStop,
    required this.status,
    required this.driver,
    required this.driverPhone,
    required this.capacity,
    required this.pickupTime,
    required this.dropTime,
    required this.liveStops,
  });
  final String route;
  final String no;
  final String stop;
  final String time;
  final String speed;
  final String eta;
  final String nextStop;
  final String status;
  final String driver;
  final String driverPhone;
  final String capacity;
  final String pickupTime;
  final String dropTime;
  final List<ParStop> liveStops;
}

class ParProof {
  const ParProof({
    required this.version,
    required this.status,
    required this.photoStatus,
    required this.studentDataStatus,
    required this.idStatus,
    required this.lastUpdated,
    required this.front,
    required this.back,
  });
  final int version;
  final String status;
  final String photoStatus;
  final String studentDataStatus;
  final String idStatus;
  final String lastUpdated;
  final bool front;
  final bool back;
}

class ParAttMonth {
  const ParAttMonth(this.m, this.working, this.present, this.absent, this.leave,
      this.late, this.percent);
  final String m;
  final int working;
  final int present;
  final int absent;
  final int leave;
  final int late;
  final int percent;
}

class ParAttWeek {
  const ParAttWeek(this.d, this.v, this.miss);
  final String d;
  final int v;
  final bool miss;
}

/// One attendance-calendar day. [type] is present|absent|leave|late|weekend.
class ParCalendar {
  const ParCalendar(this.month, this.startWeekday, this.dayTypes);
  final String month;
  final int startWeekday;
  /// Type of day 1..N (index 0 = day 1).
  final List<String> dayTypes;
}

class ParNotice {
  const ParNotice(this.tag, this.cat, this.title, this.body, this.time);
  final String tag;
  final String cat;
  final String title;
  final String body;
  final String time;
}

class ParTimeline {
  const ParTimeline(this.step, this.date, this.note, this.done);
  final String step;
  final String date;
  final String note;
  final bool done;
}

class ParActivity {
  const ParActivity(this.icon, this.title, this.time);
  final String icon; // verified|check|visibility|notif|calendar|badge|report
  final String title;
  final String time;
}

class ParTrend {
  const ParTrend(this.m, this.pct);
  final String m;
  final int pct;
}

class ParWard {
  const ParWard({
    required this.id,
    required this.name,
    required this.className,
    required this.section,
    required this.roll,
    required this.admission,
    required this.blood,
    required this.validTill,
    required this.dob,
    required this.father,
    required this.mother,
    required this.phone,
    required this.address,
    required this.gender,
    required this.school,
    required this.schoolCode,
    required this.session,
    required this.idStatus,
    required this.proof,
    required this.bus,
    required this.qrToken,
    required this.attMonths,
    required this.attWeek,
    required this.calendar,
    required this.notices,
    required this.timeline,
    required this.activity,
    required this.attTrend,
  });
  final String id;
  final String name;
  final String className;
  final String section;
  final String roll;
  final String admission;
  final String blood;
  final String validTill;
  final String dob;
  final String father;
  final String mother;
  final String phone;
  final String address;
  final String gender;
  final String school;
  final String schoolCode;
  final String session;
  final String idStatus;
  final ParProof proof;
  final ParBus bus;
  final String qrToken;
  final List<ParAttMonth> attMonths;
  final List<ParAttWeek> attWeek;
  final ParCalendar calendar;
  final List<ParNotice> notices;
  final List<ParTimeline> timeline;
  final List<ParActivity> activity;
  final List<ParTrend> attTrend;
  String get firstName => name.split(' ').first;
}

const List<ParWard> parWards = [
  ParWard(
    id: 'w1',
    name: 'Aarav Sharma',
    className: 'Class 10 · Section A',
    section: 'A',
    roll: '10A-23',
    admission: 'ADM-2024-0871',
    blood: 'B+',
    validTill: '31 Mar 2027',
    dob: '14 Aug 2009',
    father: 'Rakesh Sharma',
    mother: 'Priya Sharma',
    phone: '+91 98••• ••543',
    address: '14, MG Road, Pune',
    gender: 'Male',
    school: 'Green Valley Public School',
    schoolCode: 'GVPS-1102',
    session: '2026–27',
    idStatus: 'Proof Ready',
    proof: ParProof(
        version: 2,
        status: 'Ready for Review',
        photoStatus: 'Captured',
        studentDataStatus: 'Complete',
        idStatus: 'Proof Ready',
        lastUpdated: '22 Nov 2026 · 14:32',
        front: true,
        back: true),
    bus: ParBus(
      route: 'Route 3 · Green Valley',
      no: 'GVPS-07',
      stop: 'MG Road (Stop 12)',
      time: '07:15 AM',
      speed: '42 km/h',
      eta: '4 min',
      nextStop: 'FC Road (Stop 9)',
      status: 'On time',
      driver: 'R. Patil',
      driverPhone: '+91 98••• ••112',
      capacity: '32 / 45',
      pickupTime: '07:15 AM',
      dropTime: '02:45 PM',
      liveStops: [
        ParStop('GVPS Depot (Start)', '07:00', 'done'),
        ParStop('MG Road (Stop 12)', '07:15', 'done'),
        ParStop('Bhandarkar Rd (11)', '07:22', 'done'),
        ParStop('FC Road (Stop 9)', '07:29', 'next'),
        ParStop('JM Road (Stop 7)', '07:36', 'todo'),
        ParStop('Campus Gate (Stop 1)', '07:45', 'todo'),
      ],
    ),
    qrToken: 'EYJhbGciOiJIUzI1NiJ9.eyJzdH...aB4v',
    attMonths: [
      ParAttMonth('Aug 2026', 22, 20, 1, 1, 0, 91),
      ParAttMonth('Sep 2026', 24, 22, 1, 1, 1, 92),
      ParAttMonth('Oct 2026', 21, 19, 2, 0, 0, 90),
      ParAttMonth('Nov 2026', 21, 18, 1, 1, 1, 86),
    ],
    attWeek: [
      ParAttWeek('Mon', 100, false),
      ParAttWeek('Tue', 100, false),
      ParAttWeek('Wed', 100, false),
      ParAttWeek('Thu', 0, true),
      ParAttWeek('Fri', 92, false),
    ],
    calendar: ParCalendar('Nov 2026', 0, [
      'weekend', 'present', 'present', 'present', 'present', 'present',
      'weekend', 'weekend', 'present', 'present', 'present', 'leave',
      'present', 'weekend', 'weekend', 'present', 'present', 'present',
      'absent', 'present', 'weekend', 'weekend', 'present', 'present',
      'present', 'present', 'present', 'weekend', 'weekend', 'late',
    ]),
    notices: [
      ParNotice('exam', 'Exam', 'Mid-Term Examination Schedule Released',
          'Class 10 mid-term exams begin 12 Jan 2027. Time-table is on the school portal.',
          'Today · 09:40'),
      ParNotice('event', 'Sports', 'Annual Sports Day — Volunteers Needed',
          'Register for the 200m, long jump and relay events by 20 Dec.',
          'Yesterday · 15:12'),
      ParNotice('att', 'Attendance', 'Absent marked on 19 Nov',
          'Your ward was marked absent for Thu 19 Nov. Contact the class teacher if incorrect.',
          'Thu · 16:02'),
      ParNotice('holiday', 'Holiday', 'School closed 1–2 Dec',
          'Founders’ Day and local holiday. Classes resume 3 Dec.', 'Wed · 09:00'),
      ParNotice('idstatus', 'ID Card', 'ID card proof ready',
          'Proof v2 is ready for review in the ID-card workflow.', 'Tue · 12:20'),
      ParNotice('transport', 'Transport', 'Bus route change this week',
          'Route 3 uses the east gate entry 24–28 Nov.', 'Mon · 07:00'),
    ],
    timeline: [
      ParTimeline('Photo captured', '19 Nov 2026',
          'Square (1:1) photo captured by the school', true),
      ParTimeline('Proof generated', '21 Nov 2026',
          'Front & back proof v2 generated', true),
      ParTimeline('Parent review', 'Pending',
          'Review & confirm the proof details', false),
      ParTimeline('School approval', '—',
          'Principal approves the final proof', false),
      ParTimeline('Printing', '—',
          'Card printed at the production centre', false),
      ParTimeline('Delivered', '—',
          'Dispatched to the school for collection', false),
    ],
    activity: [
      ParActivity('verified', 'Proof v2 generated & ready for review',
          '22 Nov · 14:32'),
      ParActivity('check', 'Correction accepted — blood group updated',
          '20 Nov · 11:05'),
      ParActivity('visibility', 'Student photo captured by school',
          '19 Nov · 15:40'),
      ParActivity('notif', 'Mid-term exam schedule posted', '18 Nov · 09:40'),
    ],
    attTrend: [
      ParTrend('Aug', 91),
      ParTrend('Sep', 92),
      ParTrend('Oct', 90),
      ParTrend('Nov', 86),
    ],
  ),
  ParWard(
    id: 'w2',
    name: 'Diya Sharma',
    className: 'Class 8 · Section B',
    section: 'B',
    roll: '8B-07',
    admission: 'ADM-2024-0884',
    blood: 'O+',
    validTill: '31 Mar 2027',
    dob: '03 May 2011',
    father: 'Rakesh Sharma',
    mother: 'Priya Sharma',
    phone: '+91 98••• ••543',
    address: '14, MG Road, Pune',
    gender: 'Female',
    school: 'Green Valley Public School',
    schoolCode: 'GVPS-1102',
    session: '2026–27',
    idStatus: 'Photo Pending',
    proof: ParProof(
        version: 1,
        status: 'Photo Pending',
        photoStatus: 'Pending',
        studentDataStatus: 'Incomplete',
        idStatus: 'Photo Pending',
        lastUpdated: '21 Nov 2026 · 10:05',
        front: false,
        back: false),
    bus: ParBus(
      route: 'Route 5 · Riverside',
      no: 'GVPS-05',
      stop: 'Gandhi Chowk (Stop 3)',
      time: '07:25 AM',
      speed: '38 km/h',
      eta: '9 min',
      nextStop: 'Lake Rd (Stop 6)',
      status: 'On time',
      driver: 'S. Nair',
      driverPhone: '+91 97••• ••334',
      capacity: '18 / 40',
      pickupTime: '07:25 AM',
      dropTime: '02:45 PM',
      liveStops: [
        ParStop('GVPS Depot (Start)', '07:10', 'done'),
        ParStop('Lake Rd (Stop 6)', '07:25', 'done'),
        ParStop('Gandhi Chowk (3)', '07:32', 'next'),
        ParStop('Stadium Gate (2)', '07:39', 'todo'),
        ParStop('Campus Gate (Stop 1)', '07:48', 'todo'),
      ],
    ),
    qrToken: 'EYJhbGciOiJIUzI1NiJ9.eyJzdH...dD9q',
    attMonths: [
      ParAttMonth('Aug 2026', 22, 18, 3, 1, 0, 82),
      ParAttMonth('Sep 2026', 24, 20, 2, 2, 0, 83),
      ParAttMonth('Oct 2026', 21, 17, 2, 1, 1, 81),
      ParAttMonth('Nov 2026', 21, 15, 3, 2, 1, 71),
    ],
    attWeek: [
      ParAttWeek('Mon', 100, false),
      ParAttWeek('Tue', 0, true),
      ParAttWeek('Wed', 100, false),
      ParAttWeek('Thu', 100, false),
      ParAttWeek('Fri', 80, false),
    ],
    calendar: ParCalendar('Nov 2026', 0, [
      'weekend', 'present', 'absent', 'present', 'leave', 'present',
      'weekend', 'weekend', 'present', 'present', 'present', 'leave',
      'absent', 'weekend', 'weekend', 'present', 'present', 'late',
      'absent', 'present', 'weekend', 'weekend', 'present', 'present',
      'absent', 'present', 'present', 'weekend', 'weekend', 'present',
    ]),
    notices: [
      ParNotice('exam', 'Exam', 'Class 8 Unit Test 3 Timetable',
          'Unit Test 3 begins 18 Dec 2026. Syllabus shared by subject teachers.',
          'Today · 10:20'),
      ParNotice('att', 'Attendance', 'Absent marked on 19 Nov',
          'Diya was marked absent for Thu 19 Nov. Contact the class teacher if incorrect.',
          'Thu · 16:02'),
      ParNotice('event', 'Sports', 'Inter-house quiz prelims',
          'Register your ward for the quiz prelims by 15 Dec.', 'Yesterday · 13:30'),
      ParNotice('holiday', 'Holiday', 'School closed 1–2 Dec',
          'Founders’ Day and local holiday. Classes resume 3 Dec.', 'Wed · 09:00'),
      ParNotice('idstatus', 'ID Card', 'Photo re-capture needed',
          'Student photo pending — a re-capture is required before the proof is generated.',
          'Tue · 12:20'),
    ],
    timeline: [
      ParTimeline('Photo captured', 'Pending',
          'Square (1:1) photo — school re-capture required', false),
      ParTimeline('Proof generated', '—', 'Awaiting the student photo', false),
      ParTimeline('Parent review', '—', 'Review & confirm the proof details',
          false),
      ParTimeline('School approval', '—',
          'Principal approves the final proof', false),
      ParTimeline('Printing', '—',
          'Card printed at the production centre', false),
      ParTimeline('Delivered', '—',
          'Dispatched to the school for collection', false),
    ],
    activity: [
      ParActivity('visibility', 'Photo re-capture needed', '21 Nov · 10:05'),
      ParActivity('report', 'Correction raised — photo re-capture',
          '20 Nov · 16:20'),
      ParActivity('notif', 'Unit Test 3 timetable posted', '19 Nov · 10:20'),
      ParActivity('calendar', 'Leave marked 5 Nov', '05 Nov · 09:00'),
    ],
    attTrend: [
      ParTrend('Aug', 82),
      ParTrend('Sep', 83),
      ParTrend('Oct', 81),
      ParTrend('Nov', 71),
    ],
  ),
  ParWard(
    id: 'w3',
    name: 'Kabir Sharma',
    className: 'Class 6 · Section A',
    section: 'A',
    roll: '6A-11',
    admission: 'ADM-2024-0902',
    blood: 'A+',
    validTill: '31 Mar 2027',
    dob: '22 Jan 2013',
    father: 'Rakesh Sharma',
    mother: 'Priya Sharma',
    phone: '+91 98••• ••543',
    address: '14, MG Road, Pune',
    gender: 'Male',
    school: 'Green Valley Public School',
    schoolCode: 'GVPS-1102',
    session: '2026–27',
    idStatus: 'Approved',
    proof: ParProof(
        version: 2,
        status: 'Approved',
        photoStatus: 'Captured',
        studentDataStatus: 'Complete',
        idStatus: 'Approved',
        lastUpdated: '18 Nov 2026 · 09:14',
        front: true,
        back: true),
    bus: ParBus(
      route: 'Route 3 · Green Valley',
      no: 'GVPS-07',
      stop: 'MG Road (Stop 12)',
      time: '07:15 AM',
      speed: '42 km/h',
      eta: '4 min',
      nextStop: 'FC Road (Stop 9)',
      status: 'On time',
      driver: 'R. Patil',
      driverPhone: '+91 98••• ••112',
      capacity: '32 / 45',
      pickupTime: '07:15 AM',
      dropTime: '02:45 PM',
      liveStops: [
        ParStop('GVPS Depot (Start)', '07:00', 'done'),
        ParStop('MG Road (Stop 12)', '07:15', 'done'),
        ParStop('Bhandarkar Rd (11)', '07:22', 'done'),
        ParStop('FC Road (Stop 9)', '07:29', 'next'),
        ParStop('JM Road (Stop 7)', '07:36', 'todo'),
        ParStop('Campus Gate (Stop 1)', '07:45', 'todo'),
      ],
    ),
    qrToken: 'EYJhbGciOiJIUzI1NiJ9.eyJzdH...kW3r',
    attMonths: [
      ParAttMonth('Aug 2026', 22, 21, 1, 0, 0, 95),
      ParAttMonth('Sep 2026', 24, 23, 1, 0, 0, 96),
      ParAttMonth('Oct 2026', 21, 20, 1, 0, 0, 95),
      ParAttMonth('Nov 2026', 21, 20, 1, 0, 0, 95),
    ],
    attWeek: [
      ParAttWeek('Mon', 100, false),
      ParAttWeek('Tue', 100, false),
      ParAttWeek('Wed', 100, false),
      ParAttWeek('Thu', 100, false),
      ParAttWeek('Fri', 100, false),
    ],
    calendar: ParCalendar('Nov 2026', 0, [
      'weekend', 'present', 'present', 'present', 'present', 'present',
      'weekend', 'weekend', 'present', 'present', 'present', 'present',
      'absent', 'weekend', 'weekend', 'present', 'present', 'present',
      'present', 'present', 'weekend', 'weekend', 'present', 'present',
      'present', 'present', 'present', 'weekend', 'weekend', 'present',
    ]),
    notices: [
      ParNotice('exam', 'Exam', 'Class 6 Science Quiz',
          'Science quiz on 12 Dec 2026. Chapters 4-5.', 'Mon · 11:05'),
      ParNotice('event', 'Sports', 'Annual sports meet',
          'Register your ward for the annual sports meet by 10 Dec.', 'Fri · 14:20'),
      ParNotice('holiday', 'Holiday', 'School closed 1–2 Dec',
          'Founders’ Day and local holiday. Classes resume 3 Dec.', 'Wed · 09:00'),
    ],
    timeline: [
      ParTimeline('Photo captured', 'Done',
          'Square (1:1) photo captured at school', true),
      ParTimeline('Proof generated', 'Done', 'Proof v2 generated', true),
      ParTimeline('Parent review', 'Done', 'Reviewed & confirmed', true),
      ParTimeline('School approval', 'Done', 'Approved by the school', true),
      ParTimeline('Printing', 'In progress',
          'Card at the production centre', false),
      ParTimeline('Delivered', '—',
          'Dispatched to the school for collection', false),
    ],
    activity: [
      ParActivity('check', 'Proof approved by the school', '18 Nov · 09:14'),
      ParActivity('visibility', 'Parent review confirmed', '17 Nov · 18:40'),
      ParActivity('notif', 'Science quiz posted', 'Mon · 11:05'),
      ParActivity('calendar', 'Present all week', 'Fri · 16:00'),
    ],
    attTrend: [
      ParTrend('Aug', 95),
      ParTrend('Sep', 96),
      ParTrend('Oct', 95),
      ParTrend('Nov', 95),
    ],
  ),
  ParWard(
    id: 'w4',
    name: 'Meera Sharma',
    className: 'Class 4 · Section C',
    section: 'C',
    roll: '4C-03',
    admission: 'ADM-2024-0915',
    blood: 'AB+',
    validTill: '31 Mar 2027',
    dob: '07 Sep 2015',
    father: 'Rakesh Sharma',
    mother: 'Priya Sharma',
    phone: '+91 98••• ••543',
    address: '14, MG Road, Pune',
    gender: 'Female',
    school: 'Green Valley Public School',
    schoolCode: 'GVPS-1102',
    session: '2026–27',
    idStatus: 'Delivered',
    proof: ParProof(
        version: 3,
        status: 'Approved',
        photoStatus: 'Approved',
        studentDataStatus: 'Complete',
        idStatus: 'Delivered',
        lastUpdated: '05 Nov 2026 · 12:02',
        front: true,
        back: true),
    bus: ParBus(
      route: 'Route 5 · Riverside',
      no: 'GVPS-05',
      stop: 'Gandhi Chowk (Stop 3)',
      time: '07:25 AM',
      speed: '38 km/h',
      eta: '9 min',
      nextStop: 'Lake Rd (Stop 6)',
      status: 'On time',
      driver: 'S. Nair',
      driverPhone: '+91 97••• ••334',
      capacity: '18 / 40',
      pickupTime: '07:25 AM',
      dropTime: '02:45 PM',
      liveStops: [
        ParStop('GVPS Depot (Start)', '07:10', 'done'),
        ParStop('Lake Rd (Stop 6)', '07:25', 'done'),
        ParStop('Gandhi Chowk (3)', '07:32', 'next'),
        ParStop('Stadium Gate (2)', '07:39', 'todo'),
        ParStop('Campus Gate (Stop 1)', '07:48', 'todo'),
      ],
    ),
    qrToken: 'EYJhbGciOiJIUzI1NiJ9.eyJzdH...mR4s',
    attMonths: [
      ParAttMonth('Aug 2026', 22, 20, 2, 0, 0, 91),
      ParAttMonth('Sep 2026', 24, 22, 2, 0, 0, 92),
      ParAttMonth('Oct 2026', 21, 19, 2, 0, 0, 90),
      ParAttMonth('Nov 2026', 21, 20, 1, 0, 0, 95),
    ],
    attWeek: [
      ParAttWeek('Mon', 100, false),
      ParAttWeek('Tue', 100, false),
      ParAttWeek('Wed', 0, true),
      ParAttWeek('Thu', 100, false),
      ParAttWeek('Fri', 100, false),
    ],
    calendar: ParCalendar('Nov 2026', 0, [
      'weekend', 'present', 'present', 'present', 'present', 'present',
      'weekend', 'weekend', 'present', 'present', 'present', 'absent',
      'present', 'weekend', 'weekend', 'present', 'present', 'present',
      'present', 'present', 'weekend', 'weekend', 'present', 'present',
      'present', 'present', 'present', 'weekend', 'weekend', 'present',
    ]),
    notices: [
      ParNotice('idstatus', 'ID Card', 'ID card ready for collection',
          'Meera’s ID card has been delivered to the school office.', 'Thu · 10:15'),
      ParNotice('att', 'Attendance', 'Absent marked on 12 Nov',
          'Meera was marked absent for Thu 12 Nov. Contact the class teacher if incorrect.',
          'Thu · 16:02'),
      ParNotice('event', 'Sports', 'Inter-house quiz prelims',
          'Register your ward for the quiz prelims by 15 Dec.', 'Yesterday · 13:30'),
    ],
    timeline: [
      ParTimeline('Photo captured', 'Done',
          'Square (1:1) photo captured at school', true),
      ParTimeline('Proof generated', 'Done', 'Proof v3 generated', true),
      ParTimeline('Parent review', 'Done', 'Reviewed & confirmed', true),
      ParTimeline('School approval', 'Done', 'Approved by the school', true),
      ParTimeline('Printing', 'Done',
          'Card printed at the production centre', true),
      ParTimeline('Delivered', 'Done', 'Delivered to the school office', true),
    ],
    activity: [
      ParActivity('badge', 'ID card delivered to school', '05 Nov · 12:02'),
      ParActivity('check', 'Proof approved by the school', '02 Nov · 15:30'),
      ParActivity('notif', 'ID card ready for collection', 'Thu · 10:15'),
      ParActivity('calendar', 'Absent marked 12 Nov', '12 Nov · 16:02'),
    ],
    attTrend: [
      ParTrend('Aug', 91),
      ParTrend('Sep', 92),
      ParTrend('Oct', 90),
      ParTrend('Nov', 95),
    ],
  ),
];

/* ------------------------------------------------------------------ */
/* ID-card workflow + notifications + corrections + social             */
/* ------------------------------------------------------------------ */

/// Prototype `idStatusFlow` — the ID-card project workflow steps.
class ParIdStep {
  const ParIdStep(this.s, this.ok);
  final String s;
  final bool ok;
}

const List<ParIdStep> parIdStatusFlow = [
  ParIdStep('Photo Captured', false),
  ParIdStep('Proof Ready', true),
  ParIdStep('Review', false),
  ParIdStep('Approved', false),
  ParIdStep('Printing', false),
  ParIdStep('Delivered', false),
];

/// Prototype `parentNotifs` — ID-card workflow notifications (design-only).
const List<ParNotice> parParentNotifs = [
  ParNotice('proof', 'ID Card', 'ID card proof ready for review',
      'Front and back proof v2 is ready. Review the details and confirm.',
      'Today · 11:20'),
  ParNotice('photo', 'Photo', 'Student photo captured',
      'Square (1:1) photo captured by the school. Review it in Data & Proof Verification.',
      'Yesterday · 15:40'),
  ParNotice('proof', 'ID Card', 'Correction request updated',
      'Your correction (blood group) was accepted and the proof regenerated.',
      'Yesterday · 10:12'),
  ParNotice('status', 'ID Card', 'Proof approved by school',
      'Final proof approval recorded by the Principal.', 'Mon · 09:30'),
  ParNotice('status', 'ID Card', 'Card dispatched',
      'Card dispatched to the school for delivery.', 'Fri · 16:00'),
  ParNotice('msg', 'Project', 'Important project message',
      'Photo re-capture window is open till 30 Nov for rejected photos.',
      'Thu · 08:00'),
];

/// Prototype `busNotifs()` — transport notifications for the active ward.
List<ParNotice> parBusNotifs(ParWard w) => [
      ParNotice('transport', 'Bus', 'Bus departed from depot',
          '${w.bus.no} departed the depot at 07:00 and is on route.', 'Today · 07:00'),
      ParNotice('transport', 'Bus', 'Bus approaching your stop',
          'Reaching ${w.bus.stop} in about ${w.bus.eta}.', 'Today · 07:11'),
      ParNotice('transport', 'Bus', 'Route change this week',
          '${w.bus.route} uses the east gate entry 24–28 Nov. Board at your usual stop.',
          'Mon · 07:00'),
    ];

/// Prototype `correctionCats`.
const List<String> parCorrectionCats = [
  'Student Name',
  'Admission Number',
  'Class / Section',
  'Date of Birth',
  'Gender',
  'Blood Group',
  'Parent/Guardian Name',
  'Mobile Number',
  'Address',
  'Student Photograph',
  'Other',
];

class ParCorrection {
  const ParCorrection(this.id, this.cat, this.date, this.status, this.note);
  final String id;
  final String cat;
  final String date;
  final String status;
  final String note;
}

/// Prototype `corrections`.
const List<ParCorrection> parCorrections = [
  ParCorrection('CR-2211', 'Blood Group', '20 Nov 2026', 'Accepted',
      'Blood group corrected from O+ to B+ · proof regenerated'),
  ParCorrection('CR-2087', 'Mobile Number', '12 Nov 2026', 'Under Review',
      'Father mobile update pending school confirmation'),
];

class ParSocialCard {
  const ParSocialCard(this.emoji, this.title, this.who, this.sub);
  final String emoji;
  final String title;
  final String who;
  final String sub;
}

/// Prototype `PAR_SOCIAL_CARDS` (C28-safe: name + role + achievement only).
List<ParSocialCard> parSocialCards(ParWard w) => [
      ParSocialCard('🎉', 'Proud Parent', parParent.name,
          'Celebrating ${w.firstName}’s roll of honour'),
      ParSocialCard('🤝', 'Parent Volunteer', parParent.name,
          'Sports Day · 12 volunteer hours'),
      const ParSocialCard('📖', 'Reading Volunteer', 'Priya Sharma',
          'Library hour · Class 3 readers'),
      ParSocialCard('🌳', 'Community Contributor', parParent.name,
          'Green Valley tree-plantation drive'),
      const ParSocialCard('🏆', 'Event Organizer', 'Anita Sharma',
          'Annual Day · Class 10 coordination'),
      ParSocialCard('📚', 'Book-Donation Drive', parParent.name,
          '120 books collected for the library'),
      ParSocialCard('🌟', 'Ward Milestone', w.name, '${w.className} · Roll of honour'),
      ParSocialCard('💪', 'Perfect Attendance', w.name, '${w.className} · 100% attendance'),
    ];
