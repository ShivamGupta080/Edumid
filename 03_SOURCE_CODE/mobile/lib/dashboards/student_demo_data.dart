/// Design-only demo dataset for the Student role.
///
/// Mirrors the mock data bundled in the HTML prototype
/// (`student_app_prototype.html`, "Mock data (design-only, no real student data)").
/// It exists so every screen is fully presentable even before the matching
/// backend endpoint ships; nothing here is authoritative — the app only ever
/// *displays* what the backend returns and never decides authorization.
library;

class DemoStudent {
  const DemoStudent();
  static const name = 'Aarav Sharma';
  static const className = 'Class 10 · Section A';
  static const section = 'A';
  static const roll = '10A-23';
  static const admission = 'ADM-2024-0871';
  static const blood = 'B+';
  static const validTill = '31 Mar 2027';
  static const dob = '14 Aug 2009';
  static const father = 'Rakesh Sharma';
  static const school = 'Green Valley Public School';
  static const schoolCode = 'GVPS-1102';
  static const session = '2026–27';
  static const idStatus = 'Approved';
  static const present = 142;
  static const absent = 10;
  static const leave = 2;
  static const late = 1;
  static const workingDays = 152;
  static const percent = 93;
  static const qrToken = 'EYJhbGciOiJIUzI1NiJ9.eyJzdH...aB4v';
  static const photoInitials = 'AS';
}

class DemoIdStatusFlow {
  const DemoIdStatusFlow(this.label, this.done);
  final String label;
  final bool done;
}

const idStatusFlow = <DemoIdStatusFlow>[
  DemoIdStatusFlow('Photo Pending', false),
  DemoIdStatusFlow('Proof Pending', false),
  DemoIdStatusFlow('Approved', true),
  DemoIdStatusFlow('Printing', false),
  DemoIdStatusFlow('Delivered', false),
];

class DemoNotice {
  const DemoNotice(this.cat, this.tag, this.title, this.body, this.time,
      {this.unread = true});
  final String cat;
  final String tag;
  final String title;
  final String body;
  final String time;
  final bool unread;
}

const notices = <DemoNotice>[
  DemoNotice('Exam', 'exam', 'Mid-Term Examination Schedule Released',
      'Class 10 mid-term exams begin 12 Jan 2027. Time-table is now available on the school portal.',
      'Today · 09:40'),
  DemoNotice('Sports', 'event', 'Annual Sports Day — Volunteers Needed',
      'Register for the 200m, long jump and relay events by 20 Dec. Practice starts Monday.',
      'Yesterday · 15:12'),
  DemoNotice('Fees', 'fee', 'Fee Payment Window Open',
      'Q4 fee payment opens 1 Dec. No late fine for payments before 15 Dec.',
      'Yesterday · 11:05'),
  DemoNotice('Exam', 'exam', 'Practical Exam Datesheet Released',
      'Science practicals for Class 10 run 5–9 Jan. Batch slots are published on the portal.',
      'Mon · 08:30'),
  DemoNotice('Attendance', 'att', 'Absent marked on 19 Nov',
      'You were marked absent for Thu 19 Nov. Contact your class teacher if this is incorrect.',
      'Thu · 16:02'),
  DemoNotice('Holiday', 'holiday', 'School closed 1–2 Dec',
      'Founders’ Day and local holiday. Classes resume 3 Dec at the usual time.',
      'Wed · 09:00'),
  DemoNotice('ID Card', 'idstatus', 'Your card is ready for pickup',
      'RR-10542 is approved and printed. Collect it from the school office with your student ID.',
      'Tue · 12:20'),
  DemoNotice('Transport', 'transport', 'Bus route change this week',
      'Route 3 will use the east gate entry 24–28 Nov. Board at your usual stop.',
      'Mon · 07:00'),
  DemoNotice('Emergency', 'emergency', 'School emergency drill',
      'A safety drill will run 27 Nov at 11:00. Follow your teacher’s instructions.',
      'Fri · 08:15'),
];

/// Category -> accent colour key used for the unread dot (mirrors the
/// prototype's dotMap of --md-primary / -secondary / -tertiary / -error).
String noticeDotRole(String tag) {
  switch (tag) {
    case 'event':
    case 'holiday':
    case 'transport':
      return 'tertiary';
    case 'fee':
    case 'idstatus':
      return 'secondary';
    case 'emergency':
      return 'error';
    default:
      return 'primary';
  }
}

class DemoEvent {
  const DemoEvent(this.title, this.day, this.month, this.tag);
  final String title;
  final String day;
  final String month;
  final String tag;
}

const events = <DemoEvent>[
  DemoEvent('Annual Sports Day', '28', 'Nov', 'Sports'),
  DemoEvent('Science Exhibition', '15', 'Dec', 'Event'),
  DemoEvent('Mid-Term Exams begin', '12', 'Jan', 'Exam'),
];

class DemoTimetableRow {
  const DemoTimetableRow(this.no, this.start, this.end, this.subject,
      this.teacher, this.room);
  final int no;
  final String start;
  final String end;
  final String subject;
  final String teacher;
  final String room;
}

const timetable = <String, List<DemoTimetableRow>>{
  'Mon': [
    DemoTimetableRow(1, '08:00', '08:45', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    DemoTimetableRow(2, '08:50', '09:35', 'Science', 'Ms. Iyer', 'Lab-1'),
    DemoTimetableRow(3, '09:40', '10:25', 'English', 'Mrs. D’Souza', 'R-204'),
    DemoTimetableRow(4, '11:10', '11:55', 'Social Studies', 'Mr. Rao', 'R-204'),
    DemoTimetableRow(5, '12:00', '12:45', 'Computer Science', 'Ms. Nair', 'CS-2'),
  ],
  'Tue': [
    DemoTimetableRow(1, '08:00', '08:45', 'Physics', 'Ms. Iyer', 'Lab-2'),
    DemoTimetableRow(2, '08:50', '09:35', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    DemoTimetableRow(3, '09:40', '10:25', 'Hindi', 'Mr. Verma', 'R-204'),
    DemoTimetableRow(4, '11:10', '11:55', 'Chemistry', 'Dr. Pillai', 'Lab-1'),
    DemoTimetableRow(5, '12:00', '12:45', 'Physical Education', 'Coach Mehta', 'Ground'),
  ],
  'Wed': [
    DemoTimetableRow(1, '08:00', '08:45', 'English', 'Mrs. D’Souza', 'R-204'),
    DemoTimetableRow(2, '08:50', '09:35', 'Biology', 'Dr. Pillai', 'Lab-1'),
    DemoTimetableRow(3, '09:40', '10:25', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    DemoTimetableRow(4, '11:10', '11:55', 'Art & Craft', 'Ms. Fernandes', 'Art-1'),
    DemoTimetableRow(5, '12:00', '12:45', 'Library', 'Ms. Joshi', 'Library'),
  ],
  'Thu': [
    DemoTimetableRow(1, '08:00', '08:45', 'Social Studies', 'Mr. Rao', 'R-204'),
    DemoTimetableRow(2, '08:50', '09:35', 'Science', 'Ms. Iyer', 'Lab-1'),
    DemoTimetableRow(3, '09:40', '10:25', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    DemoTimetableRow(4, '11:10', '11:55', 'Hindi', 'Mr. Verma', 'R-204'),
    DemoTimetableRow(5, '12:00', '12:45', 'Computer Science', 'Ms. Nair', 'CS-2'),
  ],
  'Fri': [
    DemoTimetableRow(1, '08:00', '08:45', 'English', 'Mrs. D’Souza', 'R-204'),
    DemoTimetableRow(2, '08:50', '09:35', 'Physics', 'Ms. Iyer', 'Lab-2'),
    DemoTimetableRow(3, '09:40', '10:25', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    DemoTimetableRow(4, '11:10', '11:55', 'Geography', 'Mr. Rao', 'R-204'),
    DemoTimetableRow(5, '12:00', '12:45', 'Sports', 'Coach Mehta', 'Ground'),
  ],
  'Sat': [
    DemoTimetableRow(1, '08:00', '08:45', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    DemoTimetableRow(2, '08:50', '09:35', 'Hindi', 'Mr. Verma', 'R-204'),
    DemoTimetableRow(3, '09:40', '10:25', 'Science', 'Ms. Iyer', 'Lab-1'),
  ],
};

const timetableDays = <String>['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const todayDay = 'Mon';

class DemoAttWeek {
  const DemoAttWeek(this.day, this.value, this.miss);
  final String day;
  final int value;
  final bool miss;
}

const attWeek = <DemoAttWeek>[
  DemoAttWeek('Mon', 100, false),
  DemoAttWeek('Tue', 100, false),
  DemoAttWeek('Wed', 100, false),
  DemoAttWeek('Thu', 0, true),
  DemoAttWeek('Fri', 92, false),
];

class DemoAttMonth {
  const DemoAttMonth(this.month, this.working, this.present, this.absent,
      this.leave, this.late, this.percent);
  final String month;
  final int working;
  final int present;
  final int absent;
  final int leave;
  final int late;
  final int percent;
}

const attMonths = <DemoAttMonth>[
  DemoAttMonth('Aug 2026', 22, 20, 1, 1, 0, 91),
  DemoAttMonth('Sep 2026', 24, 22, 1, 1, 1, 92),
  DemoAttMonth('Oct 2026', 21, 19, 2, 0, 0, 90),
  DemoAttMonth('Nov 2026', 21, 18, 1, 1, 1, 86),
];

/// Daily marks for the calendar (type: present / absent / leave / late / weekend).
class DemoCalDay {
  const DemoCalDay(this.day, this.type);
  final int day;
  final String type;
}

const attCalendarNov2026 = <DemoCalDay>[
  DemoCalDay(1, 'weekend'),
  DemoCalDay(2, 'present'),
  DemoCalDay(3, 'present'),
  DemoCalDay(4, 'present'),
  DemoCalDay(5, 'present'),
  DemoCalDay(6, 'present'),
  DemoCalDay(7, 'weekend'),
  DemoCalDay(8, 'weekend'),
  DemoCalDay(9, 'present'),
  DemoCalDay(10, 'present'),
  DemoCalDay(11, 'present'),
  DemoCalDay(12, 'leave'),
  DemoCalDay(13, 'present'),
  DemoCalDay(14, 'weekend'),
  DemoCalDay(15, 'weekend'),
  DemoCalDay(16, 'present'),
  DemoCalDay(17, 'present'),
  DemoCalDay(18, 'present'),
  DemoCalDay(19, 'absent'),
  DemoCalDay(20, 'present'),
  DemoCalDay(21, 'weekend'),
  DemoCalDay(22, 'weekend'),
  DemoCalDay(23, 'present'),
  DemoCalDay(24, 'present'),
  DemoCalDay(25, 'present'),
  DemoCalDay(26, 'present'),
  DemoCalDay(27, 'present'),
  DemoCalDay(28, 'weekend'),
  DemoCalDay(29, 'weekend'),
  DemoCalDay(30, 'late'),
];

class DemoBusStop {
  const DemoBusStop(this.name, this.time, this.state);
  final String name;
  final String time;
  final String state; // done / next / todo
}

class DemoBus {
  const DemoBus();
  static const route = 'Route 3 · Green Valley';
  static const no = 'GVPS-07';
  static const stop = 'MG Road (Stop 12)';
  static const time = '07:15 AM';
  static const speed = '42 km/h';
  static const eta = '4 min';
  static const nextStop = 'FC Road (Stop 9)';
  static const status = 'On time';
  static const driver = 'R. Patil';
  static const capacity = '32 / 45';
  static const pickupTime = '07:15 AM';
  static const dropTime = '02:45 PM';
  static const liveStops = <DemoBusStop>[
    DemoBusStop('GVPS Depot (Start)', '07:00', 'done'),
    DemoBusStop('MG Road (Stop 12)', '07:15', 'done'),
    DemoBusStop('Bhandarkar Rd (11)', '07:22', 'done'),
    DemoBusStop('FC Road (Stop 9)', '07:29', 'next'),
    DemoBusStop('JM Road (Stop 7)', '07:36', 'todo'),
    DemoBusStop('Campus Gate (Stop 1)', '07:45', 'todo'),
  ];
}

class DemoDocument {
  const DemoDocument(this.name, this.action, this.note, this.auth, this.icon);
  final String name;
  final String action;
  final String note;
  final String auth; // always / granted / restricted
  final String icon;
}

const documents = <DemoDocument>[
  DemoDocument('Student ID Card', 'View', 'Digital copy + QR verification',
      'always', 'idcard'),
  DemoDocument('School Circular', 'View / download', 'Term-2 circular, 20 Nov 2026',
      'always', 'circle'),
  DemoDocument('Academic Certificate', 'View',
      'Bonafide certificate · valid 12 months', 'granted', 'cert'),
  DemoDocument('Transfer Certificate', 'View', 'Issued only on transfer',
      'restricted', 'cert'),
  DemoDocument('Report Card', 'View', 'Term-1 report card, Oct 2026', 'granted',
      'report'),
  DemoDocument('Other Documents', 'Permission-controlled',
      'Fee receipt, transport pass, sports letter', 'granted', 'file'),
];

class DemoGuardian {
  const DemoGuardian(this.role, this.name, this.relation, this.mobile, this.alt,
      this.email, this.occ, this.whatsapp,
      {this.photo = false, this.emergency = false, this.address});
  final String role;
  final String name;
  final String relation;
  final String mobile;
  final String alt;
  final String email;
  final String occ;
  final String whatsapp;
  final bool photo;
  final bool emergency;
  final String? address;
}

const guardians = <DemoGuardian>[
  DemoGuardian('Father / Guardian 1', 'Rakesh Sharma', 'Father',
      '+91 98••• ••543', '—', 'rakesh.sharma@example.com', 'Engineer',
      'Same as mobile'),
  DemoGuardian('Mother / Guardian 2', 'Priya Sharma', 'Mother',
      '+91 97••• ••219', '+91 97••• ••218', 'priya.sharma@example.com', 'Teacher',
      '+91 97••• ••219',
      photo: true),
  DemoGuardian('Other Guardian', 'Anita Sharma', 'Grandmother',
      '+91 99••• ••804', '—', '—', '—', '—',
      emergency: true, address: '12 Lakeview Rd, Pune'),
];

const profilePersonal = <List<String>>[
  ['Student Full Name', DemoStudent.name],
  ['Photo', 'Square (1:1) · uploaded'],
  ['Gender', 'Male'],
  ['Date of Birth', DemoStudent.dob],
  ['Blood Group', DemoStudent.blood],
  ['Nationality', 'Indian'],
  ['Religion', 'Hindu (optional)'],
  ['Student Aadhaar Number', 'XXXX XXXX 4*** (masked)'],
  ['Student Mobile', '+91 98••• ••210'],
  ['Student Email', 'aarav@student.gvps.edu'],
];

const profileAdmission = <List<String>>[
  ['Admission Number', DemoStudent.admission],
  ['Admission Date', '02 Apr 2024'],
  ['Academic Session', DemoStudent.session],
  ['Class', DemoStudent.className],
  ['Section', DemoStudent.section],
  ['Roll Number', DemoStudent.roll],
  ['House', 'Blue House'],
  ['Student Category', 'General'],
  ['Enrollment Status', 'Active'],
  ['School/Campus', '${DemoStudent.schoolCode} · ${DemoStudent.school}'],
  ['Previous School', 'Sunrise Public School, Pune'],
  ['Class Teacher', 'Mrs. D’Souza'],
  ['Student Type', 'Day Scholar'],
];

const profileAddress = <List<String>>[
  ['House/Flat Number', 'B-402'],
  ['Street', 'Lakeview Road'],
  ['Locality', 'Koregaon Park'],
  ['Landmark', 'Near City Mall'],
  ['Village/Town', 'Pune'],
  ['City', 'Pune'],
  ['District', 'Pune'],
  ['State', 'Maharashtra'],
  ['PIN Code', '411001'],
  ['Country', 'India'],
  ['Address Type', 'Permanent (same as current)'],
];

const profilePhotoWorkflow = <List<String>>[
  ['Square (1:1)', 'Enforced'],
  ['Preview before submit', 'Yes'],
  ['Crop / position', 'Available'],
  ['Face quality check', 'AI-assisted'],
  ['Original preserved', 'Yes'],
  ['Approved photo', 'Requires authorised workflow to replace'],
];

class DemoReprint {
  const DemoReprint(this.id, this.reason, this.date, this.status, this.note);
  final String id;
  final String reason;
  final String date;
  final String status;
  final String note;
}

const reprints = <DemoReprint>[
  DemoReprint('RR-10542', 'Damaged card', '18 Nov 2026', 'Approved',
      'Approved by Principal · ready for pickup at school office'),
  DemoReprint('RR-10987', 'Photo change', '03 Nov 2026', 'In Review',
      'Awaiting proof approval'),
  DemoReprint('RR-10123', 'Lost card', '21 Oct 2026', 'Rejected',
      'Rejected — reapply with a police complaint copy attached'),
];

class DemoRecognition {
  const DemoRecognition(this.emoji, this.title, this.sub);
  final String emoji;
  final String title;
  final String sub;
}

const recognitionCards = <DemoRecognition>[
  DemoRecognition('⭐', 'Attendance Star', '93% attendance this term'),
  DemoRecognition('🏆', 'Exam Topper', 'Mathematics · Class 10'),
  DemoRecognition('🔬', 'Science Fair Winner', 'EdumID Science Exhibition'),
  DemoRecognition('🎤', 'Debate Champion', 'Inter-school debate 2026'),
  DemoRecognition('🎨', 'Art Champion', 'Annual Art & Craft meet'),
  DemoRecognition('🏃', 'Athletics Record', '200m · Annual Sports Day'),
  DemoRecognition('💯', 'Perfect Score', 'Computer Science unit test'),
  DemoRecognition('🔥', 'Weekly Attendance Streak', '8 weeks · no absences'),
];
