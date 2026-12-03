/// In-memory sample data backing the Teacher screens that have NO backend
/// contract endpoint (home stats, assigned-classes roster, verify/proof
/// queues, timetable, notifications, products, social, reports, support,
/// reprints, corrections, profile assignments). The values mirror the
/// prototype's mock collections ([teacher_app_prototype.html] `T_*`) so every
/// screen renders faithful, non-empty content. Screens WITH a contract
/// endpoint (attendance via `/attendance/*`, students via `/school/students`,
/// proofs via `/school/proofs`, notices via `/school/notices`, profile via
/// `/school/profile`) load from the live API and fall back here when the
/// endpoint returns `[]` / a 403 (honest fallback, never fabricated).
class TData {
  TData._();

  // ---- teacher identity (A · B) ----
  static const String name = 'Priya Verma';
  static const String employeeId = 'EMP-GVPS-0421';
  static const String school = 'Green Valley Public School';
  static const String schoolCode = 'GVPS-1102';
  static const String campus = 'Main Campus';
  static const String designation = 'Senior Teacher';
  static const String department = 'Mathematics';
  static const String gender = 'Female';
  static const String dob = '12 Apr 1988';
  static const String mobile = '+91 98765 43210';
  static const String mobileRaw = '9876543210';
  static const String altMobile = '+91 91234 56780';
  static const String email = 'priya.verma@gvps.edu';
  static const String address = '42 Rosewood Lane, Indiranagar, Bengaluru';
  static const String pin = '560038';
  static const String emergName = 'Rahul Verma';
  static const String emergMobile = '+91 99887 76655';
  static const String emergRelation = 'Spouse';
  static const String employmentType = 'Permanent';
  static const String joiningDate = '01 Jun 2015';
  static const String employmentStatus = 'Active';
  static const bool isClassTeacher = true;
  static const String session = '2026\u201327';
  static const List<String> classes = ['10A', '10B'];
  static const List<String> subjects = ['Mathematics', 'Statistics'];

  // ---- assigned classes with per-class workflow status (C) ----
  static const List<Map<String, dynamic>> assignedClasses = [
    {
      'cls': '10A', 'sec': 'A', 'total': 7, 'attendance': 'Pending',
      'photos': 'Complete', 'verification': 'Pending', 'proof': 'Pending',
      'classTeacher': 'Priya Verma', 'subjectTeacher': 'Maths \u00b7 Statistics',
    },
    {
      'cls': '10B', 'sec': 'B', 'total': 3, 'attendance': 'Completed',
      'photos': 'Pending', 'verification': 'Complete', 'proof': 'Approved',
      'classTeacher': 'Priya Verma', 'subjectTeacher': 'Maths',
    },
  ];

  // ---- students (roster · detail · attendance) ----
  static final List<Map<String, dynamic>> students = [
    _st('st1', 'Aarav Sharma', '10A', 'A', '10A-23', 'ADM-2024-0871', '14 Aug 2009', 'Male', 'B+',
        '+91 90001 11111', '42 Rosewood Ln', 'Rakesh Sharma', '+91 90001 11112', 'Sunita Sharma',
        '+91 90001 11113', 'Rakesh Sharma', 'Father', '+91 90001 11112', 'Verified', 'Available', 'Approved', 'P'),
    _st('st2', 'Diya Patel', '10A', 'A', '10A-04', 'ADM-2024-0512', '02 Mar 2009', 'Female', 'O+',
        '+91 90002 22222', '17 MG Road', 'Sanjay Patel', '+91 90002 22223', 'Meera Patel',
        '+91 90002 22224', 'Sanjay Patel', 'Father', '+91 90002 22223', 'Incomplete', 'Pending', 'Pending', ''),
    _st('st3', 'Vivaan Mehta', '10A', 'A', '10A-17', 'ADM-2024-0793', '27 Nov 2009', 'Male', 'A+',
        '+91 90003 33333', '9 Park St', 'Alok Mehta', '+91 90003 33334', 'Rina Mehta',
        '+91 90003 33335', 'Alok Mehta', 'Father', '+91 90003 33334', 'Verified', 'Available', 'Approved', 'P'),
    _st('st4', 'Ananya Singh', '10A', 'A', '10A-09', 'ADM-2024-0628', '19 Jun 2009', 'Female', 'B-',
        '+91 90004 44444', '23 Church St', 'Vikram Singh', '+91 90004 44445', 'Kavita Singh',
        '+91 90004 44446', 'Vikram Singh', 'Father', '+91 90004 44445', 'Verified', 'Available', 'Pending', 'P'),
    _st('st5', 'Kabir Khan', '10A', 'A', '10A-31', 'ADM-2024-0915', '05 Jan 2009', 'Male', 'AB+',
        '+91 90005 55555', '55 Brigade Rd', 'Imran Khan', '+91 90005 55556', 'Noor Khan',
        '+91 90005 55557', 'Imran Khan', 'Father', '+91 90005 55556', 'Incomplete', 'Pending', 'Pending', ''),
    _st('st6', 'Ishita Rao', '10A', 'A', '10A-12', 'ADM-2024-0661', '23 Sep 2009', 'Female', 'O-',
        '+91 90006 66666', '71 Jayanagar', 'Mohan Rao', '+91 90006 66667', 'Lata Rao',
        '+91 90006 66668', 'Mohan Rao', 'Father', '+91 90006 66667', 'Incomplete', 'Pending', 'Pending', 'A'),
    _st('st7', 'Arjun Nair', '10A', 'A', '10A-02', 'ADM-2024-0477', '08 Apr 2009', 'Male', 'A-',
        '+91 90007 77777', '3 Residency Rd', 'Suresh Nair', '+91 90007 77778', 'Devi Nair',
        '+91 90007 77779', 'Suresh Nair', 'Father', '+91 90007 77778', 'Verified', 'Available', 'Approved', 'Lt'),
    _st('st8', 'Sara Fernandes', '10B', 'B', '10B-15', 'ADM-2024-0840', '16 Feb 2009', 'Female', 'B+',
        '+91 90008 88888', '12 Commercial St', 'Joseph Fernandes', '+91 90008 88889', 'Maria Fernandes',
        '+91 90008 88890', 'Joseph Fernandes', 'Father', '+91 90008 88889', 'Verified', 'Available', 'Approved', 'P'),
    _st('st9', 'Rohan Gupta', '10B', 'B', '10B-21', 'ADM-2024-0889', '30 Jul 2009', 'Male', 'O+',
        '+91 90009 99999', '88 Koramangala', 'Manoj Gupta', '+91 90009 99990', 'Anita Gupta',
        '+91 90009 99991', 'Manoj Gupta', 'Father', '+91 90009 99990', 'Incomplete', 'Pending', 'Pending', ''),
    _st('st10', 'Meera Iyer', '10B', 'B', '10B-08', 'ADM-2024-0573', '11 Dec 2009', 'Female', 'AB-',
        '+91 90010 10101', '5 Jayanagar 4th Blk', 'Krishna Iyer', '+91 90010 10102', 'Gita Iyer',
        '+91 90010 10103', 'Krishna Iyer', 'Father', '+91 90010 10102', 'Verified', 'Available', 'Approved', 'P'),
    _st('st11', 'Karan Singh', '10A', 'A', '10A-19', 'ADM-2024-0798', '25 May 2009', 'Male', 'O+',
        '+91 90011 11101', '14 Lake View', 'Harpreet Singh', '+91 90011 11102', 'Simran Kaur',
        '+91 90011 11103', 'Harpreet Singh', 'Father', '+91 90011 11102', 'Verified', 'Available', 'Approved', 'P'),
    _st('st12', 'Meera Nair', '10B', 'B', '10B-11', 'ADM-2024-0603', '21 Feb 2010', 'Female', 'AB-',
        '+91 90012 12101', '7 Hill Rd', 'Rajeev Nair', '+91 90012 12102', 'Lakshmi Nair',
        '+91 90012 12103', 'Rajeev Nair', 'Father', '+91 90012 12102', 'Verified', 'Available', 'Approved', 'P'),
    _st('st13', 'Arjun Mehta', '10A', 'A', '10A-21', 'ADM-2024-0742', '18 Jul 2009', 'Male', 'B+',
        '+91 90013 13101', '22 Station Rd', 'Pankaj Mehta', '+91 90013 13102', 'Rekha Mehta',
        '+91 90013 13103', 'Pankaj Mehta', 'Father', '+91 90013 13102', 'Verified', 'Available', 'Approved', 'P'),
  ];

  static Map<String, dynamic> _st(
      String id, String name, String cls, String sec, String roll, String adm,
      String dob, String gender, String blood, String mob, String addr,
      String fg, String fgm, String mg, String mgm, String g, String grel,
      String gm, String data, String photo, String proof, String att) {
    return {
      'id': id, 'name': name, 'cls': cls, 'sec': sec, 'roll': roll, 'adm': adm,
      'dob': dob, 'gender': gender, 'blood': blood, 'mob': mob, 'addr': addr,
      'fg': fg, 'fgm': fgm, 'mg': mg, 'mgm': mgm, 'g': g, 'grel': grel, 'gm': gm,
      'session': session, 'classTeacher': 'Priya Verma',
      'enroll': 'Active', 'validTill': '31 Mar 2027',
      'dataStatus': data, 'photoStatus': photo, 'proofStatus': proof, 'att': att,
    };
  }

  static Map<String, dynamic> byId(String id) {
    for (final s in students) {
      if (s['id'] == id) return s;
    }
    return students.first;
  }

  /// Students in the teacher's assigned classes (scope: C24 · BR-046).
  static List<Map<String, dynamic>> get inScope =>
      students.where((s) => classes.contains(s['cls'])).toList();

  // ---- data verification queue (G) ----
  static const List<Map<String, dynamic>> verifyQueue = [
    {'sid': 'st2', 'completeness': 72, 'status': 'Pending', 'remarks': ''},
    {'sid': 'st5', 'completeness': 64, 'status': 'Pending', 'remarks': ''},
    {'sid': 'st6', 'completeness': 58, 'status': 'Pending', 'remarks': ''},
    {'sid': 'st9', 'completeness': 69, 'status': 'Pending', 'remarks': ''},
  ];

  // ---- proof review queue (H) ----
  static const List<Map<String, dynamic>> proofQueue = [
    {'sid': 'st4', 'version': 'v2', 'status': 'Pending', 'card': 'CR80 front+back \u00b7 1050\u00d7675'},
    {'sid': 'st2', 'version': 'v1', 'status': 'Pending', 'card': 'CR80 front+back \u00b7 1050\u00d7675'},
    {'sid': 'st5', 'version': 'v1', 'status': 'Pending', 'card': 'CR80 front+back \u00b7 1050\u00d7675'},
  ];

  // ---- reprint requests (class-scoped, PRS \u00a715.2) ----
  static const List<Map<String, dynamic>> reprintQueue = [
    {'id': 'RPR-1043', 'sid': 'st8', 'reason': 'Damaged at delivery', 'copies': 2, 'status': 'Pending', 'req': '22 Nov \u00b7 10:14'},
    {'id': 'RPR-1038', 'sid': 'st3', 'reason': 'Lost', 'copies': 1, 'status': 'Approved', 'req': '19 Nov \u00b7 15:42'},
    {'id': 'RPR-1031', 'sid': 'st10', 'reason': 'Name misspelt', 'copies': 1, 'status': 'Pending', 'req': '17 Nov \u00b7 09:05'},
    {'id': 'RPR-1026', 'sid': 'st12', 'reason': 'Photo not clear', 'copies': 3, 'status': 'Rejected', 'req': '15 Nov \u00b7 13:26'},
  ];

  // ---- correction requests (endorse) ----
  static const List<Map<String, dynamic>> corrQueue = [
    {'id': 'COR-2211', 'sid': 'st2', 'field': 'Photo', 'detail': 'Photo needs recapture (blurry)', 'status': 'Open', 'raised': '22 Nov \u00b7 11:02'},
    {'id': 'COR-2204', 'sid': 'st9', 'field': 'Guardian', 'detail': 'Father name spelling \u2014 "Manoj" \u2192 "Manohar"', 'status': 'Open', 'raised': '20 Nov \u00b7 09:40'},
    {'id': 'COR-2198', 'sid': 'st6', 'field': 'Address', 'detail': 'House number corrected to 71A', 'status': 'In Review', 'raised': '18 Nov \u00b7 16:18'},
  ];

  // ---- timetable (I) ----
  static const List<String> days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  static const Map<String, List<List<String>>> tt = {
    'Mon': [['08:30', '09:15', '10A', 'A', 'Mathematics', 'R-201'], ['09:15', '10:00', '10B', 'B', 'Mathematics', 'R-202'], ['10:00', '10:45', '\u2014', '\u2014', 'Free', '\u2014'], ['11:00', '11:45', '10A', 'A', 'Statistics', 'R-201']],
    'Tue': [['08:30', '09:15', '10B', 'B', 'Mathematics', 'R-202'], ['09:15', '10:00', '10A', 'A', 'Mathematics', 'R-201'], ['10:00', '10:45', '\u2014', '\u2014', 'Free', '\u2014'], ['11:00', '11:45', '9A', 'A', 'Mathematics', 'R-105']],
    'Wed': [['08:30', '09:15', '10A', 'A', 'Mathematics', 'R-201'], ['09:15', '10:00', '10A', 'A', 'Statistics', 'R-201'], ['10:00', '10:45', '\u2014', '\u2014', 'Free', '\u2014'], ['11:00', '11:45', '10B', 'B', 'Mathematics', 'R-202']],
    'Thu': [['08:30', '09:15', '10B', 'B', 'Mathematics', 'R-202'], ['09:15', '10:00', '9A', 'A', 'Mathematics', 'R-105'], ['10:00', '10:45', '\u2014', '\u2014', 'Free', '\u2014'], ['11:00', '11:45', '10A', 'A', 'Mathematics', 'R-201']],
    'Fri': [['08:30', '09:15', '10A', 'A', 'Statistics', 'R-201'], ['09:15', '10:00', '10B', 'B', 'Mathematics', 'R-202'], ['10:00', '10:45', '\u2014', '\u2014', 'Free', '\u2014'], ['11:00', '11:45', '10A', 'A', 'Mathematics', 'R-201']],
  };

  // ---- notifications (J) ----
  static const List<Map<String, dynamic>> notifs = [
    {'type': 'warn', 'title': 'Attendance reminder', 'body': 'Class 10A attendance for today is still pending.', 'time': 'Today \u00b7 08:05', 'unread': true},
    {'type': 'fact_check', 'title': 'Student data verification', 'body': '4 students in your classes need data verification.', 'time': 'Today \u00b7 07:30', 'unread': true},
    {'type': 'badge', 'title': 'Proof review assigned', 'body': '3 proofs in 10A are ready for your review.', 'time': 'Yesterday \u00b7 18:20', 'unread': false},
    {'type': 'check', 'title': 'Attendance submitted', 'body': '10B attendance submitted successfully for 22 Nov.', 'time': 'Yesterday \u00b7 16:40', 'unread': false},
    {'type': 'school', 'title': 'School announcement', 'body': 'Mid-term exams begin 12 Jan 2027. Time-table on portal.', 'time': 'Yesterday \u00b7 12:10', 'unread': false},
    {'type': 'assignment', 'title': 'Class assignment change', 'body': 'You are now Class Teacher for 10A (effective today).', 'time': '20 Nov \u00b7 09:00', 'unread': false},
  ];
  static int unreadCount() => notifs.where((n) => n['unread'] == true).length;

  // ---- project deadlines (reports) ----
  static const List<Map<String, dynamic>> deadlines = [
    {'project': 'Class 10 ID renewal', 'due': '2027-01-15', 'days': 49, 'progress': 62},
    {'project': 'Class 9 new intake', 'due': '2027-02-05', 'days': 70, 'progress': 35},
  ];

  // ---- support tickets ----
  static const List<Map<String, dynamic>> tickets = [
    {'id': 'TKT-8821', 'topic': 'Data correction', 'body': 'Photo for Diya Patel (10A) needs recapture.', 'status': 'Open', 'time': 'Today \u00b7 09:14'},
    {'id': 'TKT-8796', 'topic': 'Attendance', 'body': 'Class 10A roll mark error on 18 Nov.', 'status': 'Resolved', 'time': '19 Nov \u00b7 11:02'},
  ];

  // ---- profile (B) ----
  static const Map<String, Map<String, String>> profile = {
    'personal': {
      'Full name': 'Priya Verma', 'Gender': 'Female', 'Date of birth': '12 Apr 1988',
      'Mobile': '+91 98765 43210', 'Alternate mobile': '+91 91234 56780',
      'Email': 'priya.verma@gvps.edu', 'Address': '42 Rosewood Lane, Indiranagar, Bengaluru',
      'PIN code': '560038', 'Emergency contact': 'Rahul Verma \u00b7 Spouse \u00b7 +91 99887 76655',
    },
    'employment': {
      'Employee ID': 'EMP-GVPS-0421', 'School': 'Green Valley Public School',
      'Campus': 'Main Campus', 'Designation': 'Senior Teacher', 'Department': 'Mathematics',
      'Employment type': 'Permanent', 'Joining date': '01 Jun 2015', 'Status': 'Active',
    },
  };

  // ---- product gallery (More) ----
  static const List<Map<String, dynamic>> products = [
    {
      'id': 1, 'name': 'Smart NFC ID Card', 'price': '\u20b9120 / card',
      'desc': 'Tap-to-verify NFC ID card. Instant attendance + identity check with a single tap on any NFC phone.',
      'features': ['NFC chip', 'Tap to verify', 'Tamper-proof'], 'emoji': '\ud83e\udd6a',
      'grad': [0xFF667EEA, 0xFF764BA2], 'roles': ['teacher', 'staff', 'principal', 'superprincipal'], 'isNew': true,
    },
    {
      'id': 2, 'name': 'QR Digital Certificate', 'price': '\u20b940 / cert',
      'desc': 'Digitally verifiable certificates with a secure QR. Anyone can authenticate a certificate in seconds.',
      'features': ['Secure QR', 'Online verify', 'Watermarked'], 'emoji': '\ud83d\udcdc',
      'grad': [0xFF4FACFE, 0xFF00F2FE], 'roles': ['principal', 'teacher', 'superprincipal'], 'isNew': true,
    },
    {
      'id': 3, 'name': 'Photo Merit Certificates', 'price': '\u20b960 / cert',
      'desc': 'Premium merit certificates with the student photo printed right on the certificate.',
      'features': ['Photo printed', 'Premium paper', 'Custom seal'], 'emoji': '\ud83c\udfc6',
      'grad': [0xFFF093FB, 0xFFF5576C], 'roles': ['principal', 'superprincipal'], 'isNew': false,
    },
  ];

  // ---- social / recognition ----
  static const List<Map<String, dynamic>> socialCards = [
    {'emoji': '\ud83d\udcd8', 'title': 'Subject Topper', 'who': 'Ms. R. Iyer', 'sub': 'Mathematics \u00b7 Class 10'},
    {'emoji': '\ud83c\udfaf', 'title': '100% Class Result', 'who': 'Mr. S. Kulkarni', 'sub': 'Science \u00b7 Batch 2027'},
    {'emoji': '\u2b50', 'title': 'Best Teacher Award', 'who': 'Ms. R. Iyer', 'sub': 'Academic Year 2026-27'},
    {'emoji': '\ud83d\udca1', 'title': 'Innovation in Teaching', 'who': 'Mr. A. Verma', 'sub': 'EdTech adoption'},
    {'emoji': '\ud83d\udcc8', 'title': 'Most Improved Class', 'who': 'Mr. S. Kulkarni', 'sub': 'Class 9-A \u00b7 +18% average'},
    {'emoji': '\ud83e\uddd1\u200d\ud83c\udfeb', 'title': '10 Years of Service', 'who': 'Ms. R. Iyer', 'sub': 'Long service \u00b7 Excellence'},
    {'emoji': '\ud83c\udf1f', 'title': 'Mentor of the Year', 'who': 'Mr. A. Verma', 'sub': 'Peer-nominated'},
    {'emoji': '\ud83e\udeaa', 'title': 'ID Card Data Complete', 'who': 'Ms. R. Iyer', 'sub': 'Class 8-A \u00b7 100% submitted'},
  ];
}
