/// EdumID Student app — faithful sample data, ported verbatim from the mock
/// objects in `02_DESIGN/Mobile_Design/student_app_prototype.html`
/// (`student`, `bus`, `notices`, `events`, `reprints`, `timetable`, `documents`,
/// `STU_SOCIAL_CARDS`, `idStatusFlow`, `schoolExtras`).
///
/// DEMO/SAMPLE DATA ONLY (AGENTS.md §2): every value here is design mock —
/// nothing is presented as a real student record. Screens that carry a LIVE
/// endpoint overwrite these mocks with server data; screens without a confirmed
/// endpoint render this data and honest-block their write actions (R-1/R-2).
library;

/// The prototype's demo student (`const student = {...}`).
class Stu {
  const Stu();
  String get name => 'Aarav Sharma';
  String get first => name.split(' ').first;
  String get className => 'Class 10 · Section A';
  String get section => 'A';
  String get roll => '10A-23';
  String get admission => 'ADM-2024-0871';
  String get blood => 'B+';
  String get validTill => '31 Mar 2027';
  String get dob => '14 Aug 2009';
  String get father => 'Rakesh Sharma';
  String get school => 'Green Valley Public School';
  String get schoolCode => 'GVPS-1102';
  String get session => '2026–27';
  String get idStatus => 'Approved';
  int get present => 142;
  int get absent => 10;
  int get leave => 2;
  int get late => 1;
  int get workingDays => 152;
  int get percent => 93;
  String get qrToken => 'EYJhbGciOiJIUzI1NiJ9.eyJzdH...aB4v';
}

const Stu stu = Stu();

/// `student.bus`
class StuBus {
  const StuBus();
  String get route => 'Route 3 · Green Valley';
  String get no => 'GVPS-07';
  String get stop => 'MG Road (Stop 12)';
  String get time => '07:15 AM';
  String get speed => '42 km/h';
  String get eta => '4 min';
  String get nextStop => 'FC Road (Stop 9)';
  String get status => 'On time';
  String get driver => 'R. Patil';
  String get capacity => '32 / 45';
  String get pickupTime => '07:15 AM';
  String get dropTime => '02:45 PM';
}

const StuBus stuBus = StuBus();

/// `student.bus.liveStops` — state: done | next | todo.
class LiveStop {
  const LiveStop(this.name, this.time, this.state);
  final String name;
  final String time;
  final String state;
}

const List<LiveStop> liveStops = [
  LiveStop('GVPS Depot (Start)', '07:00', 'done'),
  LiveStop('MG Road (Stop 12)', '07:15', 'done'),
  LiveStop('Bhandarkar Rd (11)', '07:22', 'done'),
  LiveStop('FC Road (Stop 9)', '07:29', 'next'),
  LiveStop('JM Road (Stop 7)', '07:36', 'todo'),
  LiveStop('Campus Gate (Stop 1)', '07:45', 'todo'),
];

/// `idStatusFlow`
const List<String> idStatusFlow = [
  'Photo Pending',
  'Proof Pending',
  'Approved',
  'Printing',
  'Delivered',
];

/// `notices` — tag drives the coloured dot (exam/event/fee/att/holiday/
/// idstatus/transport/emergency).
class Notice {
  const Notice(this.tag, this.cat, this.title, this.body, this.time);
  final String tag;
  final String cat;
  final String title;
  final String body;
  final String time;
}

const List<Notice> notices = [
  Notice('exam', 'Exam', 'Mid-Term Examination Schedule Released',
      'Class 10 mid-term exams begin 12 Jan 2027. Time-table is now available on the school portal.', 'Today · 09:40'),
  Notice('event', 'Sports', 'Annual Sports Day — Volunteers Needed',
      'Register for the 200m, long jump and relay events by 20 Dec. Practice starts Monday.', 'Yesterday · 15:12'),
  Notice('fee', 'Fees', 'Fee Payment Window Open',
      'Q4 fee payment opens 1 Dec. No late fine for payments before 15 Dec.', 'Yesterday · 11:05'),
  Notice('exam', 'Exam', 'Practical Exam Datesheet Released',
      'Science practicals for Class 10 run 5–9 Jan. Batch slots are published on the portal.', 'Mon · 08:30'),
  Notice('att', 'Attendance', 'Absent marked on 19 Nov',
      'You were marked absent for Thu 19 Nov. Contact your class teacher if this is incorrect.', 'Thu · 16:02'),
  Notice('holiday', 'Holiday', 'School closed 1–2 Dec',
      'Founders’ Day and local holiday. Classes resume 3 Dec at the usual time.', 'Wed · 09:00'),
  Notice('idstatus', 'ID Card', 'Your card is ready for pickup',
      'RR-10542 is approved and printed. Collect it from the school office with your student ID.', 'Tue · 12:20'),
  Notice('transport', 'Transport', 'Bus route change this week',
      'Route 3 will use the east gate entry 24–28 Nov. Board at your usual stop.', 'Mon · 07:00'),
  Notice('emergency', 'Emergency', 'School emergency drill',
      'A safety drill will run 27 Nov at 11:00. Follow your teacher’s instructions.', 'Fri · 08:15'),
];

/// `events`
class StuEvent {
  const StuEvent(this.title, this.date, this.tag);
  final String title;
  final String date;
  final String tag;
}

const List<StuEvent> events = [
  StuEvent('Annual Sports Day', '28 Nov 2026', 'Sports'),
  StuEvent('Science Exhibition', '15 Dec 2026', 'Event'),
  StuEvent('Mid-Term Exams begin', '12 Jan 2027', 'Exam'),
];

/// `reprints`
class Reprint {
  const Reprint(this.id, this.reason, this.qty, this.date, this.status, this.note);
  final String id;
  final String reason;
  final int qty;
  final String date;
  final String status;
  final String note;
}

const List<Reprint> reprints = [
  Reprint('RR-10542', 'Damaged card', 1, '18 Nov 2026', 'Approved',
      'Approved by Principal · ready for pickup at school office'),
  Reprint('RR-10987', 'Photo change', 1, '03 Nov 2026', 'In Review',
      'Awaiting proof approval'),
  Reprint('RR-10123', 'Lost card', 2, '21 Oct 2026', 'Rejected',
      'Rejected — reapply with a police complaint copy attached'),
];

/// `timetable` — period: no/start/end/subj/teacher/room.
class Period {
  const Period(this.no, this.start, this.end, this.subj, this.teacher, this.room);
  final int no;
  final String start;
  final String end;
  final String subj;
  final String teacher;
  final String room;
}

const Map<String, List<Period>> timetable = {
  'Mon': [
    Period(1, '08:00', '08:45', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    Period(2, '08:50', '09:35', 'Science', 'Ms. Iyer', 'Lab-1'),
    Period(3, '09:40', '10:25', 'English', 'Mrs. D’Souza', 'R-204'),
    Period(4, '11:10', '11:55', 'Social Studies', 'Mr. Rao', 'R-204'),
    Period(5, '12:00', '12:45', 'Computer Science', 'Ms. Nair', 'CS-2'),
  ],
  'Tue': [
    Period(1, '08:00', '08:45', 'Physics', 'Ms. Iyer', 'Lab-2'),
    Period(2, '08:50', '09:35', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    Period(3, '09:40', '10:25', 'Hindi', 'Mr. Verma', 'R-204'),
    Period(4, '11:10', '11:55', 'Chemistry', 'Dr. Pillai', 'Lab-1'),
    Period(5, '12:00', '12:45', 'Physical Education', 'Coach Mehta', 'Ground'),
  ],
  'Wed': [
    Period(1, '08:00', '08:45', 'English', 'Mrs. D’Souza', 'R-204'),
    Period(2, '08:50', '09:35', 'Biology', 'Dr. Pillai', 'Lab-1'),
    Period(3, '09:40', '10:25', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    Period(4, '11:10', '11:55', 'Art & Craft', 'Ms. Fernandes', 'Art-1'),
    Period(5, '12:00', '12:45', 'Library', 'Ms. Joshi', 'Library'),
  ],
  'Thu': [
    Period(1, '08:00', '08:45', 'Social Studies', 'Mr. Rao', 'R-204'),
    Period(2, '08:50', '09:35', 'Science', 'Ms. Iyer', 'Lab-1'),
    Period(3, '09:40', '10:25', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    Period(4, '11:10', '11:55', 'Hindi', 'Mr. Verma', 'R-204'),
    Period(5, '12:00', '12:45', 'Computer Science', 'Ms. Nair', 'CS-2'),
  ],
  'Fri': [
    Period(1, '08:00', '08:45', 'English', 'Mrs. D’Souza', 'R-204'),
    Period(2, '08:50', '09:35', 'Physics', 'Ms. Iyer', 'Lab-2'),
    Period(3, '09:40', '10:25', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    Period(4, '11:10', '11:55', 'Geography', 'Mr. Rao', 'R-204'),
    Period(5, '12:00', '12:45', 'Sports', 'Coach Mehta', 'Ground'),
  ],
  'Sat': [
    Period(1, '08:00', '08:45', 'Mathematics', 'Mr. Kulkarni', 'R-204'),
    Period(2, '08:50', '09:35', 'Hindi', 'Mr. Verma', 'R-204'),
    Period(3, '09:40', '10:25', 'Science', 'Ms. Iyer', 'Lab-1'),
  ],
};

/// `documents` — auth: always | granted | restricted.
class StuDoc {
  const StuDoc(this.icon, this.name, this.auth, this.note);
  final String icon;
  final String name;
  final String auth;
  final String note;
}

const List<StuDoc> documents = [
  StuDoc('idcard', 'Student ID Card', 'always', 'Digital copy + QR verification'),
  StuDoc('file', 'School Circular', 'always', 'Term-2 circular, 20 Nov 2026'),
  StuDoc('cert', 'Academic Certificate', 'granted', 'Bonafide certificate · valid 12 months'),
  StuDoc('cert', 'Transfer Certificate', 'restricted', 'Issued only on transfer'),
  StuDoc('report', 'Report Card', 'granted', 'Term-1 report card, Oct 2026'),
  StuDoc('file', 'Other Documents', 'granted', 'Fee receipt, transport pass, sports letter'),
];

/// `STU_SOCIAL_CARDS`
class RecogCard {
  const RecogCard(this.emoji, this.title, this.sub);
  final String emoji;
  final String title;
  final String sub;
}

const List<RecogCard> socialCards = [
  RecogCard('⭐', 'Attendance Star', '93% attendance this term'),
  RecogCard('🏆', 'Exam Topper', 'Mathematics · Class 10'),
  RecogCard('🔬', 'Science Fair Winner', 'EdumID Science Exhibition'),
  RecogCard('🎤', 'Debate Champion', 'Inter-school debate 2026'),
  RecogCard('🎨', 'Art Champion', 'Annual Art & Craft meet'),
  RecogCard('🏃', 'Athletics Record', '200m · Annual Sports Day'),
  RecogCard('💯', 'Perfect Score', 'Computer Science unit test'),
  RecogCard('🔥', 'Weekly Attendance Streak', '8 weeks · no absences'),
];

/// `schoolExtras` — the school-configurable V-card fee block (design mock).
class SchoolExtras {
  const SchoolExtras();
  String get upiId => 'gvps@upi';
  String get feeAmount => '2500';
  String get paymentLink => 'https://razorpay.me/greenvalley';
  String get youtube => 'https://youtube.com/@greenvalley';
  bool get has => upiId.isNotEmpty || feeAmount.isNotEmpty;
}

const SchoolExtras schoolExtras = SchoolExtras();

/// `profile` mock rows (personal / admission / guardians / address) used by the
/// Profile screen — the prototype renders these verbatim.
const List<MapEntry<String, String>> profilePersonal = [
  MapEntry('Student Full Name', 'Aarav Sharma'),
  MapEntry('Gender', 'Male'),
  MapEntry('Date of Birth', '14 Aug 2009'),
  MapEntry('Blood Group', 'B+'),
  MapEntry('Nationality', 'Indian'),
  MapEntry('Religion', 'Hindu (optional)'),
  MapEntry('Student Aadhaar Number', 'XXXX XXXX 4*** (masked)'),
  MapEntry('Student Mobile', '+91 98••• ••210'),
  MapEntry('Student Email', 'aarav@student.gvps.edu'),
];

const List<MapEntry<String, String>> profileAdmission = [
  MapEntry('Admission Number', 'ADM-2024-0871'),
  MapEntry('Admission Date', '02 Apr 2024'),
  MapEntry('Academic Session', '2026–27'),
  MapEntry('Class', 'Class 10 · Section A'),
  MapEntry('Section', 'A'),
  MapEntry('Roll Number', '10A-23'),
  MapEntry('House', 'Blue House'),
  MapEntry('Enrollment Status', 'Active'),
  MapEntry('School/Campus', 'GVPS-1102 · Green Valley Public School'),
  MapEntry('Class Teacher', 'Mrs. D’Souza'),
  MapEntry('Student Type', 'Day Scholar'),
];

/// (name, relation, phone-masked, emergency?)
const List<(String, String, String, bool)> profileGuardians = [
  ('Rakesh Sharma', 'Father', '+91 98••• ••543', false),
  ('Priya Sharma', 'Mother', '+91 97••• ••219', false),
  ('Anita Sharma', 'Grandmother', '+91 99••• ••804', true),
];

const List<MapEntry<String, String>> profileAddress = [
  MapEntry('House/Flat Number', 'B-402'),
  MapEntry('Street', 'Lakeview Road'),
  MapEntry('Locality', 'Koregaon Park'),
  MapEntry('City', 'Pune'),
  MapEntry('State', 'Maharashtra'),
  MapEntry('PIN Code', '411001'),
  MapEntry('Country', 'India'),
];

/// Category → dot colour mapping (`noticeItem` dotMap). Returns a Material
/// colour; the caller supplies the scheme for the fallback.
const Map<String, int> noticeDotArgb = {
  'exam': 0xFF4F46E5,
  'event': 0xFF0D9488,
  'fee': 0xFF1D4ED8,
  'att': 0xFF4F46E5,
  'holiday': 0xFF0D9488,
  'idstatus': 0xFF1D4ED8,
  'transport': 0xFF0D9488,
  'emergency': 0xFFE11D48,
};
