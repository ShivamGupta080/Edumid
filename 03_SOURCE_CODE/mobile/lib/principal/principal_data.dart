import 'dart:ui' show Color;

/// In-memory sample data backing the Principal screens that have NO backend
/// contract endpoint (studio, orders, delivery, reprints, products, product,
/// pupdates, social, access, activity, purchase, invoices, invoice, requests,
/// newrequest, checkout, quotes, quote, formset, profile, transport, reports,
/// settings, datahome). The values mirror the prototype's mock collections so
/// every screen renders faithful, non-empty content. Screens WITH a contract
/// endpoint (students/teachers/staff/classes/proofs/notices/complaints) load
/// from the live API instead.
class PrData {
  PrData._();

  // ---- principal / school identity ----
  static const String principalName = 'Dr. Rajesh Khanna';
  static const String principalRole = 'Principal · School Admin';
  static const String principalId = 'PRN-GVPS-001';
  static const String schoolName = 'Green Valley Public School';
  static const String schoolCode = 'GVPS-1102';
  static const String academicYear = '2026-27';
  static const String delegation =
      'Proof approval delegated to Ms. S. Iyer (Vice Principal)';

  // ---- classes with today attendance (C16 · C34) ----
  static const List<Map<String, dynamic>> classes = [
    {'id': '6A', 'name': '6A', 'teacher': 'Anita Desai', 'total': 42, 'present': 40},
    {'id': '6B', 'name': '6B', 'teacher': 'Rohit Kulkarni', 'total': 38, 'present': 35},
    {'id': '7A', 'name': '7A', 'teacher': 'Meena Joshi', 'total': 45, 'present': 44},
    {'id': '7B', 'name': '7B', 'teacher': 'Farhan Ali', 'total': 40, 'present': 36},
    {'id': '8A', 'name': '8A', 'teacher': 'Sunita Rao', 'total': 44, 'present': 39},
    {'id': '8B', 'name': '8B', 'teacher': 'Deepak Nair', 'total': 41, 'present': 37},
    {'id': '9A', 'name': '9A', 'teacher': 'Kavita Menon', 'total': 48, 'present': 45},
    {'id': '9B', 'name': '9B', 'teacher': 'Arvind Sharma', 'total': 43, 'present': 40},
    {'id': '10A', 'name': '10A', 'teacher': 'Priya Verma', 'total': 46, 'present': 42},
    {'id': '10B', 'name': '10B', 'teacher': 'Sandeep Bhat', 'total': 44, 'present': 41},
  ];
  static int get schoolTotal => classes.fold(0, (a, c) => a + (c['total'] as int));
  static int get schoolPresent => classes.fold(0, (a, c) => a + (c['present'] as int));
  static int get schoolPct =>
      schoolTotal == 0 ? 0 : (schoolPresent / schoolTotal * 100).round();

  static const List<Map<String, dynamic>> attTrend = [
    {'day': 'Mon', 'present': 405},
    {'day': 'Tue', 'present': 398},
    {'day': 'Wed', 'present': 411},
    {'day': 'Thu', 'present': 402},
    {'day': 'Fri', 'present': 388},
    {'day': 'Sat', 'present': 396, 'today': true},
  ];

  // ---- projects ----
  static const List<Map<String, dynamic>> projects = [
    {
      'id': 'p1', 'name': 'Annual ID Cards 2026-27', 'grade': 'All classes · 10 groups',
      'qty': 431, 'template': 'Navy Crest · Front/Back', 'vendor': 'Sunrise Print Co.',
      'status': 'In Production', 'due': '05 Dec 2026',
      'stages': {'Queued': 42, 'Printing': 96, 'Finishing': 180, 'QC': 113, 'Dispatched': 0, 'Delivered': 0},
      'events': [
        {'t': 'Batch released to production', 's': 'Verified files · 431 cards · Sunrise Print Co.', 'time': '18 Nov · 10:12', 'done': true},
        {'t': 'Printing started', 's': 'Production Manager: S. Kumar', 'time': '19 Nov · 09:40', 'done': true},
        {'t': 'Finishing in progress', 's': '180 cards laminated · 113 in QC', 'time': '21 Nov · 16:05', 'done': true},
        {'t': 'Awaiting QC sign-off', 's': 'QC Inspector: R. D\u2019Souza', 'time': '22 Nov · 09:00', 'done': false},
      ],
    },
    {
      'id': 'p2', 'name': 'ID Cards \u2014 Class 10', 'grade': '10A + 10B',
      'qty': 90, 'template': 'Navy Crest', 'vendor': 'Sunrise Print Co.',
      'status': 'Dispatched', 'due': '27 Nov 2026',
      'stages': {'Queued': 0, 'Printing': 0, 'Finishing': 0, 'QC': 0, 'Dispatched': 90, 'Delivered': 0},
      'events': [
        {'t': 'Printing completed', 's': '90 cards printed', 'time': '16 Nov · 18:30', 'done': true},
        {'t': 'QC passed', 's': '90/90 · no defects', 'time': '17 Nov · 11:20', 'done': true},
        {'t': 'Dispatched to school', 's': 'Courier: Delhivery · AWB DLH-882310', 'time': '20 Nov · 15:45', 'done': true},
        {'t': 'Awaiting delivery confirmation', 's': 'Principal must acknowledge receipt (C26)', 'time': '\u2014', 'done': false},
      ],
    },
    {
      'id': 'p3', 'name': 'ID Cards \u2014 Class 9', 'grade': '9A + 9B',
      'qty': 91, 'template': 'Navy Crest', 'vendor': 'Sunrise Print Co.',
      'status': 'Delivered', 'due': '20 Nov 2026',
      'stages': {'Queued': 0, 'Printing': 0, 'Finishing': 0, 'QC': 0, 'Dispatched': 0, 'Delivered': 91},
      'events': [
        {'t': 'Dispatched', 's': 'Courier: BlueDart · AWB BD-55019', 'time': '15 Nov · 14:10', 'done': true},
        {'t': 'Received at school', 's': 'Confirmed by Principal · 91/91', 'time': '18 Nov · 10:05', 'done': true},
        {'t': 'Distribution to classes', 's': 'Teachers confirmed student-wise (C26)', 'time': '19 Nov · 12:40', 'done': true},
      ],
    },
    {
      'id': 'p4', 'name': 'ID Cards \u2014 Classes 6-8', 'grade': '6A-8B · 6 groups',
      'qty': 250, 'template': 'Navy Crest', 'vendor': 'Sunrise Print Co.',
      'status': 'In Production', 'due': '10 Dec 2026',
      'stages': {'Queued': 60, 'Printing': 120, 'Finishing': 70, 'QC': 0, 'Dispatched': 0, 'Delivered': 0},
      'events': [
        {'t': 'Queued for print', 's': '60 cards in queue', 'time': '20 Nov · 09:30', 'done': true},
        {'t': 'Printing started', 's': '120 cards printing', 'time': '21 Nov · 08:55', 'done': true},
        {'t': 'Finishing in progress', 's': '70 cards finishing', 'time': '22 Nov · 10:15', 'done': true},
      ],
    },
  ];
  static const Map<String, double> stageW = {
    'Queued': 0, 'Printing': 0.25, 'Finishing': 0.5, 'QC': 0.75, 'Dispatched': 0.9, 'Delivered': 1,
  };
  static int stageProgress(Map<String, dynamic> p) {
    final qty = (p['qty'] as num?)?.toInt() ?? 0;
    if (qty == 0) return 0;
    final stages = (p['stages'] as Map?)?.cast<String, dynamic>() ?? {};
    double done = 0;
    stages.forEach((k, v) {
      done += ((v as num?)?.toDouble() ?? 0) * (stageW[k] ?? 0);
    });
    return (done / qty * 100).round();
  }

  // ---- proofs ----
  static const List<Map<String, dynamic>> proofs = [
    {'id': 'PF-3301', 'projectId': 'p1', 'student': 'Ishita Rao', 'cls': '10A', 'roll': 12, 'admission': 'ADM-2024-0661', 'version': 'v2', 'status': 'Pending', 'remarks': 'Photo retake applied', 'tags': ['photo-ok', 'data-ok']},
    {'id': 'PF-3300', 'projectId': 'p1', 'student': 'Aryan Gupta', 'cls': '9A', 'roll': 26, 'admission': 'ADM-2024-0802', 'version': 'v2', 'status': 'Pending', 'remarks': 'Roll no. corrected', 'tags': ['data-ok', 'minor-fix']},
    {'id': 'PF-3299', 'projectId': 'p1', 'student': 'Dev Mishra', 'cls': '7B', 'roll': 19, 'admission': 'ADM-2024-0521', 'version': 'v1', 'status': 'Pending', 'remarks': 'Admission no. mismatch \u2014 needs data correction', 'tags': ['data-issue']},
    {'id': 'PF-3298', 'projectId': 'p1', 'student': 'Vivaan Mehta', 'cls': '10A', 'roll': 17, 'admission': 'ADM-2024-0793', 'version': 'v2', 'status': 'Pending', 'remarks': '', 'tags': ['photo-ok']},
    {'id': 'PF-3297', 'projectId': 'p1', 'student': 'Meera Iyer', 'cls': '10B', 'roll': 8, 'admission': 'ADM-2024-0573', 'version': 'v1', 'status': 'Pending', 'remarks': 'New batch', 'tags': []},
    {'id': 'PF-3296', 'projectId': 'p2', 'student': 'Sample Student', 'cls': '10A', 'roll': 23, 'admission': 'ADM-2024-0871', 'version': 'v1', 'status': 'Approved', 'remarks': 'Approved · v1', 'tags': ['approved']},
  ];

  // ---- reprints ----
  static const List<Map<String, dynamic>> reprints = [
    {'id': 'RR-11024', 'student': 'Vivaan Mehta', 'cls': '10A', 'reason': 'Damaged card', 'date': '20 Nov 2026', 'status': 'With Principal', 'qty': 1, 'by': 'Teacher · Priya Verma', 'note': 'Card creased during distribution. Original card returned.'},
    {'id': 'RR-11019', 'student': 'Ishita Rao', 'cls': '10A', 'reason': 'Photo change', 'date': '19 Nov 2026', 'status': 'With Principal', 'qty': 1, 'by': 'Student · Ishita Rao', 'note': 'Photo retake approved by Teacher.'},
    {'id': 'RR-11011', 'student': 'Aryan Gupta', 'cls': '9A', 'reason': 'Lost card', 'date': '16 Nov 2026', 'status': 'Approved', 'qty': 1, 'by': 'Teacher · Kavita Menon', 'note': 'Approved by Principal · charged to student'},
    {'id': 'RR-10987', 'student': 'Sara Fernandes', 'cls': '10B', 'reason': 'Name correction', 'date': '12 Nov 2026', 'status': 'Rejected', 'qty': 1, 'by': 'Parent · Joseph Fernandes', 'note': 'Rejected \u2014 proof already printed; raise a correction first.'},
    {'id': 'RR-10951', 'student': 'Rohan Gupta', 'cls': '10B', 'reason': 'Photo change', 'date': '09 Nov 2026', 'status': 'Pending Teacher', 'qty': 1, 'by': 'Student · Rohan Gupta', 'note': 'Awaiting Teacher review (two-tier, C25).'},
  ];

  // ---- complaints ----
  static const List<Map<String, dynamic>> complaints = [
    {'id': 'CMP-8823', 'category': 'Print quality', 'subject': 'Misprinted card \u2014 Class 10A batch', 'priority': 'High', 'status': 'In Progress', 'assignee': 'Sunrise Print Co.', 'opened': '20 Nov 2026', 'slaPct': 60, 'slaDue': '26 Nov 2026', 'progress': 'Vendor confirmed defect; replacement in production.'},
    {'id': 'CMP-8821', 'category': 'Delivery', 'subject': 'Short delivery \u2014 Class 9 batch (2 cards)', 'priority': 'Critical', 'status': 'Open', 'assignee': 'Sunrise Print Co.', 'opened': '22 Nov 2026', 'slaPct': 15, 'slaDue': '23 Nov 2026', 'progress': 'Awaiting vendor response.'},
    {'id': 'CMP-8817', 'category': 'Photo', 'subject': 'Photo mismatch on 3 students (9B)', 'priority': 'Medium', 'status': 'Open', 'assignee': 'Designer · Pre-Press', 'opened': '21 Nov 2026', 'slaPct': 35, 'slaDue': '27 Nov 2026', 'progress': 'Retakes scheduled.'},
    {'id': 'CMP-8810', 'category': 'Data', 'subject': 'Admission no. not updated on card (7B)', 'priority': 'Low', 'status': 'Resolved', 'assignee': 'Data Clerk', 'opened': '15 Nov 2026', 'slaPct': 100, 'slaDue': '21 Nov 2026', 'progress': 'Corrected and reprinted; awaiting Principal to close.'},
    {'id': 'CMP-8806', 'category': 'Delivery', 'subject': 'Lamination peel \u2014 Class 8B (1 card)', 'priority': 'Medium', 'status': 'Closed', 'assignee': 'Sunrise Print Co.', 'opened': '10 Nov 2026', 'slaPct': 100, 'slaDue': '16 Nov 2026', 'progress': 'Replaced free of charge (production defect).'},
  ];

  // ---- deliveries ----
  static const List<Map<String, dynamic>> deliveries = [
    {'id': 'DLV-5521', 'orderNo': 'PO-3301', 'project': 'ID Cards \u2014 Class 9', 'courier': 'BlueDart', 'awb': 'BD-55019', 'qtySent': 91, 'qtyDelivered': 91, 'status': 'Delivered', 'date': '18 Nov 2026', 'by': 'Confirmed by Principal'},
    {'id': 'DLV-5522', 'orderNo': 'PO-3302', 'project': 'ID Cards \u2014 Class 10', 'courier': 'Delhivery', 'awb': 'DLH-882310', 'qtySent': 90, 'qtyDelivered': 88, 'status': 'Partial', 'date': '20 Nov 2026', 'by': '2 cards short \u2014 discrepancy noted'},
    {'id': 'DLV-5523', 'orderNo': 'PO-3303', 'project': 'Annual ID Cards 2026-27', 'courier': 'Pending', 'awb': '\u2014', 'qtySent': 0, 'qtyDelivered': 0, 'status': 'In Production', 'date': '\u2014', 'by': 'Awaiting QC + dispatch'},
  ];

  // ---- notices (seed) ----
  static const List<Map<String, dynamic>> seedNotices = [
    {'tag': 'proof', 'title': 'Proof review window open \u2014 Annual ID Cards', 'body': 'v2 proofs for Class 10 & 9 pending your approval. Deadline Friday.', 'time': 'Today · 09:40'},
    {'tag': 'delivery', 'title': 'Delivery confirmation pending \u2014 Class 10 batch', 'body': 'Delhivery AWB DLH-882310 arrived; 88/90 accounted. Confirm receipt.', 'time': 'Today · 08:15'},
    {'tag': 'event', 'title': 'Annual Sports Day \u2014 schedule released', 'body': 'Events run 20 Dec. Class-wise practice starts Monday.', 'time': 'Yesterday · 15:12'},
    {'tag': 'complaint', 'title': 'Critical complaint: short delivery (CMP-8821)', 'body': 'SLA due 23 Nov. Escalation to Super Admin after deadline.', 'time': 'Yesterday · 11:05'},
  ];

  // ---- teachers (seed for empty-state fallback / design detail) ----
  static const List<Map<String, dynamic>> seedTeachers = [
    {'id': 't1', 'name': 'Anita Desai', 'empID': 'TCH-0101', 'mobile': '+91 98200 10001', 'designation': 'TGT', 'dept': 'Mathematics', 'classes': ['6A'], 'subjects': ['Mathematics'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't2', 'name': 'Rohit Kulkarni', 'empID': 'TCH-0102', 'mobile': '+91 98200 10002', 'designation': 'TGT', 'dept': 'Science', 'classes': ['6B'], 'subjects': ['Science'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't3', 'name': 'Meena Joshi', 'empID': 'TCH-0103', 'mobile': '+91 98200 10003', 'designation': 'PGT', 'dept': 'English', 'classes': ['7A', '8B'], 'subjects': ['English', 'Social Science'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't4', 'name': 'Farhan Ali', 'empID': 'TCH-0104', 'mobile': '+91 98200 10004', 'designation': 'PGT', 'dept': 'Social Science', 'classes': ['7B'], 'subjects': ['Social Science'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't5', 'name': 'Sunita Rao', 'empID': 'TCH-0105', 'mobile': '+91 98200 10005', 'designation': 'TGT', 'dept': 'Science', 'classes': ['8A', '9A'], 'subjects': ['Science', 'Physics'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't6', 'name': 'Deepak Nair', 'empID': 'TCH-0106', 'mobile': '+91 98200 10006', 'designation': 'PGT', 'dept': 'Physics', 'classes': ['8B'], 'subjects': ['Physics'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't7', 'name': 'Kavita Menon', 'empID': 'TCH-0107', 'mobile': '+91 98200 10007', 'designation': 'PGT', 'dept': 'Hindi', 'classes': ['9A', '10B'], 'subjects': ['Hindi'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't8', 'name': 'Arvind Sharma', 'empID': 'TCH-0108', 'mobile': '+91 98200 10008', 'designation': 'PGT', 'dept': 'Chemistry', 'classes': ['9B'], 'subjects': ['Chemistry'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't9', 'name': 'Priya Verma', 'empID': 'TCH-0109', 'mobile': '+91 98200 10009', 'designation': 'PGT', 'dept': 'Biology', 'classes': ['10A'], 'subjects': ['Biology'], 'classTeacher': true, 'status': 'Active'},
    {'id': 't10', 'name': 'Sandeep Bhat', 'empID': 'TCH-0110', 'mobile': '+91 98200 10010', 'designation': 'TGT', 'dept': 'Computer Science', 'classes': ['10B', '6A'], 'subjects': ['CS'], 'classTeacher': true, 'status': 'On Leave'},
  ];

  // ---- staff seed ----
  static const List<Map<String, dynamic>> seedStaff = [
    {'id': 's1', 'name': 'Suresh Kumar', 'empID': 'STF-0201', 'mobile': '+91 98300 20001', 'designation': 'Production Manager', 'dept': 'Operations', 'role': 'Production Manager', 'status': 'Active'},
    {'id': 's2', 'name': 'Rajesh D\u2019Souza', 'empID': 'STF-0202', 'mobile': '+91 98300 20002', 'designation': 'QC Inspector', 'dept': 'Operations', 'role': 'QC Inspector', 'status': 'Active'},
    {'id': 's3', 'name': 'Neha Agarwal', 'empID': 'STF-0203', 'mobile': '+91 98300 20003', 'designation': 'Data Clerk', 'dept': 'Administration', 'role': 'Data Clerk', 'status': 'Active'},
    {'id': 's4', 'name': 'Pooja Nair', 'empID': 'STF-0204', 'mobile': '+91 98300 20004', 'designation': 'Designer · Pre-Press', 'dept': 'Design', 'role': 'Designer', 'status': 'Active'},
    {'id': 's5', 'name': 'Manoj Yadav', 'empID': 'STF-0205', 'mobile': '+91 98300 20005', 'designation': 'Accountant', 'dept': 'Finance', 'role': 'Accountant', 'status': 'Active'},
    {'id': 's6', 'name': 'Geeta Sharma', 'empID': 'STF-0206', 'mobile': '+91 98300 20006', 'designation': 'Office Assistant', 'dept': 'Administration', 'role': 'Reception', 'status': 'Inactive'},
  ];

  // ---- routes & drivers ----
  static const List<Map<String, dynamic>> routes = [
    {'id': 'r1', 'name': 'Route 1 · Sector 12-18', 'bus': 'UP-16-B-4211', 'stop': 'Green Valley Gate 2'},
    {'id': 'r2', 'name': 'Route 2 · Sector 22-27', 'bus': 'UP-16-B-4473', 'stop': 'Community Centre'},
    {'id': 'r3', 'name': 'Route 3 · Village Road', 'bus': 'UP-16-B-4528', 'stop': 'Main Market'},
  ];
  static const List<Map<String, dynamic>> drivers = [
    {'id': 'd1', 'name': 'Brijesh Kumar', 'driverID': 'DRV-0301', 'mobile': '+91 98400 30001', 'vehicle': 'UP-16-B-4211', 'route': 'r1', 'license': 'Verified', 'status': 'Active', 'trips': 4, 'gps': true},
    {'id': 'd2', 'name': 'Ramesh Pal', 'driverID': 'DRV-0302', 'mobile': '+91 98400 30002', 'vehicle': 'UP-16-B-4473', 'route': 'r2', 'license': 'Verified', 'status': 'Active', 'trips': 3, 'gps': true},
    {'id': 'd3', 'name': 'Sunil Yadav', 'driverID': 'DRV-0303', 'mobile': '+91 98400 30003', 'vehicle': 'UP-16-B-4528', 'route': 'r3', 'license': 'Pending', 'status': 'Active', 'trips': 2, 'gps': false},
    {'id': 'd4', 'name': 'Dinesh Rawat', 'driverID': 'DRV-0304', 'mobile': '+91 98400 30004', 'vehicle': '\u2014', 'route': null, 'license': '\u2014', 'status': 'On Leave', 'trips': 0, 'gps': false},
  ];

  // ---- attendance corrections + audit ----
  static const List<Map<String, dynamic>> attCorrections = [
    {'id': 'COR-2214', 'cls': '10A', 'student': 'Vivaan Mehta', 'issue': 'Marked absent \u2014 was on medical leave', 'by': 'Priya Verma', 'ts': '22 Nov · 08:05', 'status': 'Pending Principal'},
    {'id': 'COR-2211', 'cls': '9B', 'student': 'Arvind Sharma', 'issue': 'Duplicate entry (present + absent)', 'by': 'Arvind Sharma', 'ts': '22 Nov · 07:58', 'status': 'Approved'},
    {'id': 'COR-2208', 'cls': '7A', 'student': 'Meena Joshi', 'issue': 'Late arrival not recorded', 'by': 'Meena Joshi', 'ts': '21 Nov · 18:12', 'status': 'Approved'},
  ];
  static const List<Map<String, dynamic>> attAudit = [
    {'ts': '22 Nov · 09:02', 'by': 'Principal · Dr. R. Khanna', 'student': 'Kabir Khan', 'prev': 'Absent', 'neu': 'Present', 'reason': 'Correction by class teacher (attendance re-check)'},
    {'ts': '21 Nov · 10:15', 'by': 'Principal · Dr. R. Khanna', 'student': 'Ananya Singh', 'prev': 'Present', 'neu': 'Absent', 'reason': 'Verified via medical certificate'},
    {'ts': '20 Nov · 08:40', 'by': 'Vice Principal · S. Iyer', 'student': 'Tanvi Deshpande', 'prev': '\u2014', 'neu': 'Present', 'reason': 'Duplicate entry corrected'},
  ];

  // ---- principal profile ----
  static const Map<String, dynamic> profilePersonal = {
    'Full name': principalName,
    'Profile photo': 'Uploaded · 1:1 crop',
    'Gender': 'Male',
    'Date of birth': '08 Mar 1974',
    'Mobile number': '+91 98100 12345',
    'Alternate mobile': '+91 98100 54321',
    'Email': 'principal@gvps.edu.in',
    'Address': '42, Green Valley Colony, Sector 15, Noida',
    'Emergency contact name': 'Sunita Khanna',
    'Emergency contact number': '+91 98100 98765',
    'Emergency contact relation': 'Spouse',
  };
  static const Map<String, dynamic> profileEmployment = {
    'Principal ID': 'PRN-GVPS-001',
    'School': schoolName,
    'Campus': 'Main Campus · Noida',
    'Designation': 'Principal',
    'Joining date': '01 Apr 2016',
    'Employment status': 'Active',
    'Academic session': academicYear,
  };

  // ---- report groups ----
  static const List<Map<String, dynamic>> reportGroups = [
    {'id': 'student', 'title': 'Student reports', 'sub': 'Enrolment, data & photo completion', 'count': ''},
    {'id': 'teacher', 'title': 'Teacher reports', 'sub': 'Assignments & teacher attendance', 'count': ''},
    {'id': 'attendance', 'title': 'Attendance reports', 'sub': 'Daily, class, student & monthly', 'count': ''},
    {'id': 'idcard', 'title': 'ID card reports', 'sub': 'Production, dispatch & delivery', 'count': ''},
  ];

  // ---- published products (gallery) ----
  static const List<Map<String, dynamic>> products = [
    {'id': 1, 'name': 'Smart NFC ID Card', 'price': '\u20b9120 / card', 'desc': 'Tap-to-verify NFC ID card. Instant attendance + identity check with a single tap on any NFC phone.', 'features': ['NFC chip', 'Tap to verify', 'Tamper-proof'], 'emoji': '\ud83e\udd6a', 'grad': [0xFF667EEA, 0xFF764BA2], 'isNew': true},
    {'id': 2, 'name': 'QR Digital Certificate', 'price': '\u20b940 / cert', 'desc': 'Digitally verifiable certificates with a secure QR. Anyone can authenticate a certificate in seconds.', 'features': ['Secure QR', 'Online verify', 'Watermarked'], 'emoji': '\ud83d\udcdc', 'grad': [0xFF4FACFE, 0xFF00F2FE], 'isNew': true},
    {'id': 3, 'name': 'Photo Merit Certificates', 'price': '\u20b960 / cert', 'desc': 'Premium merit certificates with the student photo printed right on the certificate.', 'features': ['Photo printed', 'Premium paper', 'Custom seal'], 'emoji': '\ud83c\udfc6', 'grad': [0xFFF093FB, 0xFFF5576C], 'isNew': false},
  ];

  // ---- social recognition cards ----
  static const List<Map<String, dynamic>> socialCards = [
    {'emoji': '\ud83c\udfc6', 'title': 'Campus Excellence', 'who': 'Dr. Rajesh Khanna', 'sub': 'Principal · Green Valley'},
    {'emoji': '\ud83c\udf93', 'title': '100% Board Results', 'who': 'Batch of 2027', 'sub': 'Class X & XII · all pass'},
    {'emoji': '\ud83c\udf3f', 'title': 'Green Campus', 'who': 'Eco Club', 'sub': 'Zero-waste · solar powered'},
    {'emoji': '\ud83e\udd47', 'title': '#1 Ranked School', 'who': 'Green Valley Public School', 'sub': 'District ranking 2026'},
    {'emoji': '\ud83e\udd1d', 'title': 'Industry Partnerships', 'who': 'Partnership Cell', 'sub': '12 MoUs signed'},
    {'emoji': '\u2b50', 'title': 'Best Principal', 'who': 'Dr. Rajesh Khanna', 'sub': 'State education awards'},
    {'emoji': '\ud83d\udcbb', 'title': 'Digital Transformation', 'who': 'IT Leadership', 'sub': 'Full campus digitised'},
    {'emoji': '\ud83c\udf0d', 'title': 'Community Leadership', 'who': 'Outreach Team', 'sub': 'Scholarships & outreach'},
  ];
  static const List<Color> socialGrads = [
    Color(0xFF667EEA), Color(0xFF764BA2), Color(0xFF43E97B), Color(0xFF38F9D7),
    Color(0xFF30CFD0), Color(0xFF330867), Color(0xFFFA709A), Color(0xFFFEE140),
    Color(0xFF4FACFE), Color(0xFF00F2FE), Color(0xFFF093FB), Color(0xFFF5576C),
    Color(0xFFFF9A56), Color(0xFFFF6A88), Color(0xFFA18CD1), Color(0xFFFBC2EB),
  ];

  // ---- user access (RBAC/ABAC tab data) ----
  static const List<Map<String, dynamic>> users = [
    {'id': 'u1', 'name': 'Anita Desai', 'role': 'Teacher', 'empID': 'TCH-0101', 'status': 'Active', 'sessions': 2, 'lastSeen': '2 min ago', 'device': 'Android 14 · Redmi'},
    {'id': 'u2', 'name': 'Rohit Kulkarni', 'role': 'Teacher', 'empID': 'TCH-0102', 'status': 'Active', 'sessions': 1, 'lastSeen': '18 min ago', 'device': 'Android 13 · Samsung'},
    {'id': 'u3', 'name': 'Meena Joshi', 'role': 'Teacher', 'empID': 'TCH-0103', 'status': 'Restricted', 'sessions': 0, 'lastSeen': 'Restricted 09:12', 'device': 'Android 14 · Vivo'},
    {'id': 'u4', 'name': 'Suresh Kumar', 'role': 'Staff', 'empID': 'STF-0201', 'status': 'Active', 'sessions': 1, 'lastSeen': '5 min ago', 'device': 'Web · Chrome'},
    {'id': 'u5', 'name': 'Neha Agarwal', 'role': 'Staff', 'empID': 'STF-0203', 'status': 'Active', 'sessions': 1, 'lastSeen': '1 hr ago', 'device': 'Android 12 · Nokia'},
    {'id': 'u6', 'name': 'Geeta Sharma', 'role': 'Staff', 'empID': 'STF-0206', 'status': 'Deactivated', 'sessions': 0, 'lastSeen': 'Deactivated', 'device': '\u2014'},
    {'id': 'u7', 'name': 'Brijesh Kumar', 'role': 'Driver', 'empID': 'DRV-0301', 'status': 'Active', 'sessions': 1, 'lastSeen': 'On route', 'device': 'Driver device'},
    {'id': 'u13', 'name': 'Dr. Rajesh Khanna', 'role': 'Principal', 'empID': 'PR-0001', 'status': 'Active', 'sessions': 1, 'lastSeen': 'Online now', 'device': 'Web · Chrome'},
  ];

  // ---- catalogue for order builder ----
  static const List<Map<String, dynamic>> catalogue = [
    {'id': 'p1', 'name': 'PVC Student ID Card', 'unit': 'per card', 'price': 45, 'moq': 50},
    {'id': 'p2', 'name': 'Premium Lanyard + Hook', 'unit': 'per piece', 'price': 28, 'moq': 50},
    {'id': 'p3', 'name': 'Staff ID Card (RFID)', 'unit': 'per card', 'price': 80, 'moq': 10},
    {'id': 'p4', 'name': 'Card Protector Sleeve', 'unit': 'per sleeve', 'price': 6, 'moq': 100},
  ];

  // ---- purchase orders ----
  static const List<Map<String, dynamic>> orders = [
    {'id': 'PO-2041', 'items': [{'p': 'p1', 'qty': 250}, {'p': 'p2', 'qty': 250}], 'status': 'In Production', 'placed': '22 Nov 2026', 'by': 'Dr. Rajesh Khanna', 'eta': '30 Nov 2026', 'note': 'Design proof approved · C36'},
    {'id': 'PO-2040', 'items': [{'p': 'p3', 'qty': 20}], 'status': 'Dispatched', 'placed': '18 Nov 2026', 'by': 'Dr. Rajesh Khanna', 'eta': 'Delivered 26 Nov', 'note': 'AWB DTDC-4471289'},
    {'id': 'PO-2042', 'items': [{'p': 'p2', 'qty': 300}], 'status': 'Draft', 'placed': '\u2014', 'by': 'Dr. Rajesh Khanna', 'eta': '\u2014', 'note': 'Not submitted'},
  ];

  // ---- order requests ----
  static const List<Map<String, dynamic>> requests = [
    {'id': 'OR-118', 'requester': 'Suresh Kumar', 'role': 'Staff · Production', 'item': 'Class 6-A top-up · 40 PVC cards', 'qty': 40, 'status': 'Pending', 'raised': '24 Nov 2026', 'reason': 'New admissions after proof round'},
    {'id': 'OR-117', 'requester': 'Neha Agarwal', 'role': 'Staff · Data', 'item': 'Replacement lanyards', 'qty': 60, 'status': 'Pending', 'raised': '24 Nov 2026', 'reason': 'Worn-out lanyards, staff room stock'},
    {'id': 'OR-115', 'requester': 'Geeta Sharma', 'role': 'Staff · Reception', 'item': 'Visitor badges (non-ID)', 'qty': 200, 'status': 'Rejected', 'raised': '19 Nov 2026', 'reason': 'Outside ID-card scope'},
  ];

  // ---- app activity events ----
  static const List<Map<String, dynamic>> events = [
    {'t': 'Today 09:12', 'who': 'Dr. Rajesh Khanna', 'act': 'Restricted Meena Joshi (TCH-0103)', 'kind': 'restrict', 'detail': 'Session revoked · reason: under review'},
    {'t': 'Today 08:47', 'who': 'Anita Desai', 'act': 'Signed in', 'kind': 'login', 'detail': 'Android 14 · Redmi · Noida'},
    {'t': 'Today 08:30', 'who': 'Dr. Rajesh Khanna', 'act': 'Approved Order Request OR-118', 'kind': 'approve', 'detail': '40 PVC cards · routed to PO'},
    {'t': 'Yesterday 17:52', 'who': 'Suresh Kumar', 'act': 'Placed Purchase Order PO-2041', 'kind': 'order', 'detail': '250 cards + 250 lanyards'},
    {'t': 'Yesterday 16:10', 'who': 'Farhan Ali', 'act': 'Signed in', 'kind': 'login', 'detail': 'Android 13 · Realme · Noida'},
    {'t': 'Yesterday 15:04', 'who': 'Dr. Rajesh Khanna', 'act': 'Signed out', 'kind': 'logout', 'detail': '365-day persistent login revoked (C61)'},
    {'t': 'Yesterday 11:20', 'who': 'Vikram Joshi', 'act': 'Viewed student roster', 'kind': 'view', 'detail': 'Class 9-B · 36 records'},
    {'t': '22 Nov 2026', 'who': 'Dr. Rajesh Khanna', 'act': 'Deactivated Geeta Sharma (STF-0206)', 'kind': 'restrict', 'detail': 'Access removed immediately (C62)'},
  ];

  // ---- invoices ----
  static const List<Map<String, dynamic>> invoices = [
    {'id': 'INV-2201', 'order': 'PO-2041', 'school': schoolName, 'status': 'Partial', 'sub': 14850, 'gst': 2673, 'total': 17523, 'paid': 8762, 'balance': 8761, 'due': '05 Dec 2026'},
    {'id': 'INV-2198', 'order': 'PO-2040', 'school': schoolName, 'status': 'Paid', 'sub': 1600, 'gst': 288, 'total': 1888, 'paid': 1888, 'balance': 0, 'due': '30 Nov 2026'},
    {'id': 'INV-2176', 'order': 'PO-2037', 'school': schoolName, 'status': 'Overdue', 'sub': 5600, 'gst': 1008, 'total': 6608, 'paid': 0, 'balance': 6608, 'due': '18 Nov 2026'},
  ];

  // ---- quotes ----
  static const List<Map<String, dynamic>> quotes = [
    {'id': 'QT-105', 'supplier': 'EdumID Production Hub', 'items': [{'p': 'p1', 'qty': 300}, {'p': 'p2', 'qty': 300}], 'received': '27 Nov 2026', 'valid': '02 Dec 2026', 'status': 'Open', 'source': 'OR-118 · Class 6-A top-up', 'note': 'Bulk 300 PVC cards + 300 premium lanyards · 8\u201310 working days'},
    {'id': 'QT-104', 'supplier': 'EdumID Production Hub', 'items': [{'p': 'p3', 'qty': 25}], 'received': '25 Nov 2026', 'valid': '03 Dec 2026', 'status': 'Open', 'source': 'Annual staff ID refresh', 'note': 'Staff ID Cards (RFID) refresh for new joiners'},
    {'id': 'QT-103', 'supplier': 'EdumID Production Hub', 'items': [{'p': 'p2', 'qty': 60}], 'received': '23 Nov 2026', 'valid': '29 Nov 2026', 'status': 'Accepted', 'source': 'OR-117 · replacement lanyards', 'note': 'Replacement lanyards, staff room stock', 'po': 'PO-2043'},
  ];

  // ---- form settings ----
  static const List<Map<String, dynamic>> fsStudentFields = [
    {'k': 'admno', 'label': 'Admission Number', 'on': true, 'req': true, 'lock': true},
    {'k': 'name', 'label': 'Full name', 'on': true, 'req': true, 'lock': false},
    {'k': 'cls', 'label': 'Class & section', 'on': true, 'req': true, 'lock': false},
    {'k': 'pphone', 'label': 'Parent phone', 'on': true, 'req': true, 'lock': false},
    {'k': 'gender', 'label': 'Gender', 'on': true, 'req': false, 'lock': false},
    {'k': 'dob', 'label': 'Date of birth', 'on': true, 'req': false, 'lock': false},
    {'k': 'blood', 'label': 'Blood group', 'on': true, 'req': false, 'lock': false},
    {'k': 'religion', 'label': 'Religion', 'on': true, 'req': false, 'lock': false},
    {'k': 'caste', 'label': 'Caste', 'on': true, 'req': false, 'lock': false},
    {'k': 'father', 'label': 'Father name', 'on': true, 'req': false, 'lock': false},
    {'k': 'mother', 'label': 'Mother name', 'on': true, 'req': false, 'lock': false},
    {'k': 'email', 'label': 'Email', 'on': true, 'req': false, 'lock': false},
    {'k': 'address', 'label': 'Address', 'on': true, 'req': false, 'lock': false},
    {'k': 'aadhaar', 'label': 'Aadhaar', 'on': true, 'req': false, 'lock': false},
    {'k': 'house', 'label': 'House', 'on': true, 'req': false, 'lock': false},
  ];
  static const List<Map<String, dynamic>> fsTeacherFields = [
    {'k': 'empid', 'label': 'Employee ID', 'on': true, 'req': true, 'lock': true},
    {'k': 'name', 'label': 'Full name', 'on': true, 'req': true, 'lock': false},
    {'k': 'classes', 'label': 'Assigned classes', 'on': true, 'req': true, 'lock': false},
    {'k': 'subjects', 'label': 'Subjects', 'on': false, 'req': false, 'lock': false},
    {'k': 'phone', 'label': 'Mobile number', 'on': true, 'req': true, 'lock': false},
    {'k': 'email', 'label': 'Email', 'on': false, 'req': false, 'lock': false},
  ];
  static const List<Map<String, dynamic>> fsStaffFields = [
    {'k': 'staffid', 'label': 'Staff ID', 'on': true, 'req': true, 'lock': true},
    {'k': 'name', 'label': 'Full name', 'on': true, 'req': true, 'lock': false},
    {'k': 'dept', 'label': 'Department / duty', 'on': true, 'req': true, 'lock': false},
    {'k': 'phone', 'label': 'Mobile number', 'on': true, 'req': true, 'lock': false},
  ];
}
