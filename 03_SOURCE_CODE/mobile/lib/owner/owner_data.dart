/// In-memory sample data backing the EdumID School Owner screens that have NO
/// confirmed endpoint for the top-level Owner role, OR whose backend returns
/// empty for a platform token (no `client` claim). Values mirror the prototype
/// ([owner_app_prototype.html] `principal` / `classes` / `students` / `projects`
/// / `proofs` / `reprints` / `complaints` / `deliveries` / `notices` /
/// `teachers` / `staff` / `routes` / `drivers` / `attTrend` / `attSubmissions`
/// / `attCorrections` / `attAudit` / `OWNER_PRODUCTS`) so every screen renders
/// faithful, non-empty content exactly as the prototype does.
///
/// Counts are DERIVED from the records below — never hand-maintained constants
/// (mirrors the prototype's `snap` object which derives every count).
///
/// Screens WITH a confirmed endpoint (`/school/*`, `/client/*`, `/reprint`,
/// `/attendance/*`, `/transport/*`, `/settings/platform`, `/audit`,
/// `/public/catalog`) load from the API and are NOT backed by this class.
class OData {
  OData._();

  // ---- Owner identity (top-auth Owner / super_admin) ----
  static const String name = 'Rajeev Bhatia';
  static const String school = 'Green Valley Public School';
  static const String schoolCode = 'GVPS-1102';
  static const String email = 'principal@gvps.edu.in';
  static const String mobile = '9810012345';
  static const String role = 'School Owner · Proprietor';
  static const String roleKey = 'super_admin';
  static const String academicYear = '2026-27';
  static const String session = '2026-27';
  static const String campus = 'Main Campus';
  static const String campusId = 'GVPS_1';
  // NOTE: there is no `delegation` sample string here. Proof-approval delegation
  // is read LIVE from `GET /school/delegations` in [OwnerProofsScreen] — a
  // hardcoded "delegated to <name>" line is a fake claim (A1 honesty fix).

  // ---- RBAC capability layer (top-level Owner). The platform super_admin
  // bypasses per-key permission checks (PermissionsGuard) and holds a platform
  // campus scope (AbacService.canAccessCampus returns true for super_admin). ----
  static const List<String> permissions = [
    'proof.approve', 'proof.review', 'proof.delegate', 'attendance.override',
    'student.soft_delete', 'student.edit', 'receipt.confirm',
    'distribution.confirm', 'reprint.approve', 'complaint.close',
    'complaint.reopen', 'school_user.suspend', 'settings.view',
    'settings.manage', 'student.view', 'coordination.view',
    'campus.report.view', 'report.view_scoped',
  ];

  // ---- School-wide classes with today's attendance (C16 · C34) ----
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

  // ---- Last 6 school days attendance trend ----
  static const List<Map<String, dynamic>> attTrend = [
    {'day': 'Mon', 'date': '16 Nov', 'present': 405},
    {'day': 'Tue', 'date': '17 Nov', 'present': 398},
    {'day': 'Wed', 'date': '18 Nov', 'present': 411},
    {'day': 'Thu', 'date': '19 Nov', 'present': 402},
    {'day': 'Fri', 'date': '20 Nov', 'present': 388},
    {'day': 'Sat', 'date': '21 Nov', 'present': 396, 'today': true},
  ];

  static Map<String, dynamic> _st(String id, String name, String cls, String roll,
          String admission, String dob, String blood, String father, String status) =>
      {
        'id': id, 'name': name, 'cls': cls, 'roll': roll, 'admission': admission,
        'dob': dob, 'blood': blood, 'father': father, 'status': status,
        'validTill': '31 Mar 2027',
      };

  static final List<Map<String, dynamic>> students = [
    _st('st1', 'Aarav Sharma', '10A', '10A-23', 'ADM-2024-0871', '14 Aug 2009', 'B+', 'Rakesh Sharma', 'Verified'),
    _st('st2', 'Diya Patel', '10A', '10A-04', 'ADM-2024-0512', '02 Mar 2009', 'O+', 'Sanjay Patel', 'Verified'),
    _st('st3', 'Vivaan Mehta', '10A', '10A-17', 'ADM-2024-0793', '27 Nov 2009', 'A+', 'Alok Mehta', 'In Printing'),
    _st('st4', 'Ananya Singh', '10A', '10A-09', 'ADM-2024-0628', '19 Jun 2009', 'B-', 'Vikram Singh', 'Verified'),
    _st('st5', 'Kabir Khan', '10A', '10A-31', 'ADM-2024-0915', '05 Jan 2009', 'AB+', 'Imran Khan', 'Verified'),
    _st('st6', 'Ishita Rao', '10A', '10A-12', 'ADM-2024-0661', '23 Sep 2009', 'O-', 'Mohan Rao', 'Photo Pending'),
    _st('st7', 'Arjun Nair', '10A', '10A-02', 'ADM-2024-0477', '08 Apr 2009', 'A-', 'Suresh Nair', 'Verified'),
    _st('st8', 'Sara Fernandes', '10B', '10B-15', 'ADM-2024-0840', '16 Feb 2009', 'B+', 'Joseph Fernandes', 'Verified'),
    _st('st9', 'Rohan Gupta', '10B', '10B-21', 'ADM-2024-0889', '30 Jul 2009', 'O+', 'Manoj Gupta', 'Verified'),
    _st('st10', 'Meera Iyer', '10B', '10B-08', 'ADM-2024-0573', '11 Dec 2009', 'AB-', 'Krishna Iyer', 'In Printing'),
    _st('st11', 'Tanvi Deshpande', '9A', '9A-11', 'ADM-2024-0719', '09 May 2009', 'O+', 'Nitin Deshpande', 'Verified'),
    _st('st12', 'Aryan Gupta', '9A', '9A-26', 'ADM-2024-0802', '21 Oct 2009', 'B+', 'Rajesh Gupta', 'Photo Pending'),
    _st('st13', 'Riya Chatterjee', '8B', '8B-07', 'ADM-2024-0614', '13 Jul 2010', 'A+', 'Subir Chatterjee', 'Verified'),
    _st('st14', 'Dev Mishra', '7B', '7B-19', 'ADM-2024-0521', '28 Jan 2010', 'O-', 'Prakash Mishra', 'Pending'),
    _st('st15', 'Navya Reddy', '6A', '6A-05', 'ADM-2024-0409', '03 Dec 2010', 'AB+', 'Srinivas Reddy', 'Verified'),
  ];

  static Map<String, dynamic> studentById(String id) {
    for (final s in students) {
      if (s['id'] == id) return s;
    }
    return students.first;
  }

  static Map<String, dynamic> classById(String id) {
    for (final c in classes) {
      if (c['id'] == id) return c;
    }
    return classes.first;
  }

  static int get studentsCount => students.length;
  static int get withoutPhoto =>
      students.where((s) => s['status'] == 'Photo Pending').length;
  static int get dataIncomplete =>
      students.where((s) => s['status'] == 'Pending').length;

  // ---- Projects with production stage counts (PRS §15.3) ----
  static const List<Map<String, dynamic>> projects = [
    {
      'id': 'p1', 'name': 'Annual ID Cards 2026-27', 'grade': 'All classes · 10 groups',
      'qty': 431, 'template': 'Navy Crest · Front/Back', 'vendor': 'Sunrise Print Co.',
      'status': 'In Production', 'due': '05 Dec 2026',
      'stages': {'Queued': 42, 'Printing': 96, 'Finishing': 180, 'QC': 113, 'Dispatched': 0, 'Delivered': 0},
    },
    {
      'id': 'p2', 'name': 'ID Cards — Class 10', 'grade': '10A + 10B', 'qty': 90,
      'template': 'Navy Crest', 'vendor': 'Sunrise Print Co.', 'status': 'Dispatched',
      'due': '27 Nov 2026',
      'stages': {'Queued': 0, 'Printing': 0, 'Finishing': 0, 'QC': 0, 'Dispatched': 90, 'Delivered': 0},
    },
    {
      'id': 'p3', 'name': 'ID Cards — Class 9', 'grade': '9A + 9B', 'qty': 91,
      'template': 'Navy Crest', 'vendor': 'Sunrise Print Co.', 'status': 'Delivered',
      'due': '20 Nov 2026',
      'stages': {'Queued': 0, 'Printing': 0, 'Finishing': 0, 'QC': 0, 'Dispatched': 0, 'Delivered': 91},
    },
    {
      'id': 'p4', 'name': 'ID Cards — Classes 6-8', 'grade': '6A-8B · 6 groups', 'qty': 250,
      'template': 'Navy Crest', 'vendor': 'Sunrise Print Co.', 'status': 'In Production',
      'due': '10 Dec 2026',
      'stages': {'Queued': 60, 'Printing': 120, 'Finishing': 70, 'QC': 0, 'Dispatched': 0, 'Delivered': 0},
    },
  ];

  static const List<String> _stageOrder = [
    'Queued', 'Printing', 'Finishing', 'QC', 'Dispatched', 'Delivered',
  ];
  static const Map<String, double> _stageW = {
    'Queued': 0, 'Printing': 0.25, 'Finishing': 0.5, 'QC': 0.75,
    'Dispatched': 0.9, 'Delivered': 1,
  };

  static int stageProgress(Map<String, dynamic> p) {
    final stages = p['stages'] as Map;
    var done = 0.0;
    for (final k in _stageOrder) {
      done += (stages[k] as num).toDouble() * _stageW[k]!;
    }
    final qty = (p['qty'] as num).toDouble();
    return qty == 0 ? 0 : (done / qty * 100).round();
  }

  static int get activeProjects =>
      projects.where((p) => p['status'] != 'Delivered').length;
  static int get inProduction => projects.fold(0, (a, p) {
        final s = p['stages'] as Map;
        return a +
            ((s['Printing'] as int) + (s['Finishing'] as int) + (s['Queued'] as int));
      });
  static int get dispatched => projects.fold(0, (a, p) {
        final s = p['stages'] as Map;
        return a + ((s['Dispatched'] as int) + (s['Delivered'] as int));
      });
  static int get deliveredTotal =>
      projects.fold(0, (a, p) => a + ((p['stages'] as Map)['Delivered'] as int));

  // ---- Proof review queue (C36) ----
  static const List<Map<String, dynamic>> proofs = [
    {'id': 'PF-3301', 'projectId': 'p1', 'studentId': 'st6', 'version': 'v2', 'status': 'Pending', 'remarks': 'Photo retake applied'},
    {'id': 'PF-3300', 'projectId': 'p1', 'studentId': 'st12', 'version': 'v2', 'status': 'Pending', 'remarks': 'Roll no. corrected'},
    {'id': 'PF-3299', 'projectId': 'p1', 'studentId': 'st14', 'version': 'v1', 'status': 'Pending', 'remarks': 'Admission no. mismatch — needs data correction'},
    {'id': 'PF-3298', 'projectId': 'p1', 'studentId': 'st3', 'version': 'v2', 'status': 'Pending', 'remarks': ''},
    {'id': 'PF-3297', 'projectId': 'p1', 'studentId': 'st10', 'version': 'v1', 'status': 'Pending', 'remarks': 'New batch'},
    {'id': 'PF-3296', 'projectId': 'p2', 'studentId': 'st1', 'version': 'v1', 'status': 'Approved', 'remarks': 'Approved · v1'},
    {'id': 'PF-3295', 'projectId': 'p2', 'studentId': 'st2', 'version': 'v1', 'status': 'Approved', 'remarks': 'Approved · v1'},
  ];

  static int get proofPending => proofs.where((p) => p['status'] == 'Pending').length;
  static int get proofApproved =>
      proofs.where((p) => p['status'] == 'Approved').length;

  // ---- Reprint requests (C25) ----
  static const List<Map<String, dynamic>> reprints = [
    {'id': 'RR-11024', 'studentId': 'st3', 'reason': 'Damaged card', 'date': '20 Nov 2026', 'status': 'With Principal', 'qty': 1, 'by': 'Teacher · Priya Verma', 'note': 'Card creased during distribution. Original card returned.'},
    {'id': 'RR-11019', 'studentId': 'st6', 'reason': 'Photo change', 'date': '19 Nov 2026', 'status': 'With Principal', 'qty': 1, 'by': 'Student · Ishita Rao', 'note': 'Photo retake approved by Teacher.'},
    {'id': 'RR-11011', 'studentId': 'st12', 'reason': 'Lost card', 'date': '16 Nov 2026', 'status': 'Approved', 'qty': 1, 'by': 'Teacher · Kavita Menon', 'note': 'Approved by Principal · charged to student'},
    {'id': 'RR-10987', 'studentId': 'st8', 'reason': 'Name correction', 'date': '12 Nov 2026', 'status': 'Rejected', 'qty': 1, 'by': 'Parent · Joseph Fernandes', 'note': 'Rejected — proof already printed; raise a correction first.'},
    {'id': 'RR-10951', 'studentId': 'st9', 'reason': 'Photo change', 'date': '09 Nov 2026', 'status': 'Pending Teacher', 'qty': 1, 'by': 'Student · Rohan Gupta', 'note': 'Awaiting Teacher review (two-tier, C25).'},
  ];

  static int get reprintsWithPrincipal =>
      reprints.where((r) => r['status'] == 'With Principal').length;

  // ---- Complaints (C37 · C44 · C56) ----
  static const List<Map<String, dynamic>> complaints = [
    {'id': 'CMP-8823', 'category': 'Print quality', 'subject': 'Misprinted card — Class 10A batch', 'priority': 'High', 'status': 'In Progress', 'assignee': 'Sunrise Print Co.', 'opened': '20 Nov 2026', 'slaPct': 60, 'slaDue': '26 Nov 2026', 'progress': 'Vendor confirmed defect; replacement in production.'},
    {'id': 'CMP-8821', 'category': 'Delivery', 'subject': 'Short delivery — Class 9 batch (2 cards)', 'priority': 'Critical', 'status': 'Open', 'assignee': 'Sunrise Print Co.', 'opened': '22 Nov 2026', 'slaPct': 15, 'slaDue': '23 Nov 2026', 'progress': 'Awaiting vendor response.'},
    {'id': 'CMP-8817', 'category': 'Photo', 'subject': 'Photo mismatch on 3 students (9B)', 'priority': 'Medium', 'status': 'Open', 'assignee': 'Designer · Pre-Press', 'opened': '21 Nov 2026', 'slaPct': 35, 'slaDue': '27 Nov 2026', 'progress': 'Retakes scheduled.'},
    {'id': 'CMP-8810', 'category': 'Data', 'subject': 'Admission no. not updated on card (7B)', 'priority': 'Low', 'status': 'Resolved', 'assignee': 'Data Clerk', 'opened': '15 Nov 2026', 'slaPct': 100, 'slaDue': '21 Nov 2026', 'progress': 'Corrected and reprinted; awaiting Principal to close.'},
    {'id': 'CMP-8806', 'category': 'Delivery', 'subject': 'Lamination peel — Class 8B (1 card)', 'priority': 'Medium', 'status': 'Closed', 'assignee': 'Sunrise Print Co.', 'opened': '10 Nov 2026', 'slaPct': 100, 'slaDue': '16 Nov 2026', 'progress': 'Replaced free of charge (production defect).'},
  ];

  static int get openComplaints =>
      complaints.where((c) => c['status'] == 'Open' || c['status'] == 'In Progress').length;

  // ---- Deliveries awaiting / done (C26) ----
  static const List<Map<String, dynamic>> deliveries = [
    {'id': 'DLV-5521', 'orderNo': 'PO-3301', 'project': 'ID Cards — Class 9', 'courier': 'BlueDart', 'awb': 'BD-55019', 'qtySent': 91, 'qtyDelivered': 91, 'status': 'Delivered', 'date': '18 Nov 2026', 'by': 'Confirmed by Principal'},
    {'id': 'DLV-5522', 'orderNo': 'PO-3302', 'project': 'ID Cards — Class 10', 'courier': 'Delhivery', 'awb': 'DLH-882310', 'qtySent': 90, 'qtyDelivered': 88, 'status': 'Partial', 'date': '20 Nov 2026', 'by': '2 cards short — discrepancy noted'},
    {'id': 'DLV-5523', 'orderNo': 'PO-3303', 'project': 'Annual ID Cards 2026-27', 'courier': 'Pending', 'awb': '—', 'qtySent': 0, 'qtyDelivered': 0, 'status': 'In Production', 'date': '—', 'by': 'Awaiting QC + dispatch'},
  ];

  static int get deliveryDiscrepancies =>
      deliveries.where((d) => d['status'] == 'Partial').length;

  // ---- Notices (the LIVE screen loads /school/notices; this mirrors the seed) ----
  static const List<Map<String, dynamic>> notices = [
    {'tag': 'proof', 'title': 'Proof review window open — Annual ID Cards', 'body': 'v2 proofs for Class 10 & 9 pending your approval. Deadline Friday.', 'time': 'Today · 09:40', 'read': false},
    {'tag': 'delivery', 'title': 'Delivery confirmation pending — Class 10 batch', 'body': 'Delhivery AWB DLH-882310 arrived; 88/90 accounted. Confirm receipt.', 'time': 'Today · 08:15', 'read': false},
    {'tag': 'event', 'title': 'Annual Sports Day — schedule released', 'body': 'Events run 20 Dec. Class-wise practice starts Monday.', 'time': 'Yesterday · 15:12', 'read': true},
    {'tag': 'complaint', 'title': 'Critical complaint: short delivery (CMP-8821)', 'body': 'SLA due 23 Nov. Escalation to Super Admin after deadline.', 'time': 'Yesterday · 11:05', 'read': true},
  ];

  static const Map<String, String> noticeTags = {
    'proof': 'Proof', 'delivery': 'Delivery', 'event': 'Event', 'complaint': 'Complaint',
  };

  static int get unreadNotices => notices.where((n) => n['read'] == false).length;

  // ---- Teachers (H) ----
  static const List<Map<String, dynamic>> teachers = [
    {'id': 't1', 'name': 'Anita Desai', 'empID': 'TCH-0101', 'mobile': '+91 98200 10001', 'designation': 'TGT', 'dept': 'Mathematics', 'classes': ['6A'], 'status': 'Active'},
    {'id': 't2', 'name': 'Rohit Kulkarni', 'empID': 'TCH-0102', 'mobile': '+91 98200 10002', 'designation': 'TGT', 'dept': 'Science', 'classes': ['6B'], 'status': 'Active'},
    {'id': 't3', 'name': 'Meena Joshi', 'empID': 'TCH-0103', 'mobile': '+91 98200 10003', 'designation': 'PGT', 'dept': 'English', 'classes': ['7A', '8B'], 'status': 'Active'},
    {'id': 't4', 'name': 'Farhan Ali', 'empID': 'TCH-0104', 'mobile': '+91 98200 10004', 'designation': 'PGT', 'dept': 'Social Science', 'classes': ['7B'], 'status': 'Active'},
    {'id': 't5', 'name': 'Sunita Rao', 'empID': 'TCH-0105', 'mobile': '+91 98200 10005', 'designation': 'TGT', 'dept': 'Science', 'classes': ['8A', '9A'], 'status': 'Active'},
    {'id': 't6', 'name': 'Deepak Nair', 'empID': 'TCH-0106', 'mobile': '+91 98200 10006', 'designation': 'PGT', 'dept': 'Physics', 'classes': ['8B'], 'status': 'Active'},
    {'id': 't7', 'name': 'Kavita Menon', 'empID': 'TCH-0107', 'mobile': '+91 98200 10007', 'designation': 'PGT', 'dept': 'Hindi', 'classes': ['9A', '10B'], 'status': 'Active'},
    {'id': 't8', 'name': 'Arvind Sharma', 'empID': 'TCH-0108', 'mobile': '+91 98200 10008', 'designation': 'PGT', 'dept': 'Chemistry', 'classes': ['9B'], 'status': 'Active'},
    {'id': 't9', 'name': 'Priya Verma', 'empID': 'TCH-0109', 'mobile': '+91 98200 10009', 'designation': 'PGT', 'dept': 'Biology', 'classes': ['10A'], 'status': 'Active'},
    {'id': 't10', 'name': 'Sandeep Bhat', 'empID': 'TCH-0110', 'mobile': '+91 98200 10010', 'designation': 'TGT', 'dept': 'Computer Science', 'classes': ['10B', '6A'], 'status': 'On Leave'},
    {'id': 't11', 'name': 'Rekha D\u2019Souza', 'empID': 'TCH-0111', 'mobile': '+91 98200 10011', 'designation': 'TGT', 'dept': 'Arts', 'classes': [], 'status': 'Active'},
    {'id': 't12', 'name': 'Vikram Joshi', 'empID': 'TCH-0112', 'mobile': '+91 98200 10012', 'designation': 'PGT', 'dept': 'Physical Education', 'classes': [], 'status': 'Active'},
  ];

  // ---- School staff (I) ----
  static const List<Map<String, dynamic>> staff = [
    {'id': 's1', 'name': 'Suresh Kumar', 'empID': 'STF-0201', 'mobile': '+91 98300 20001', 'designation': 'Production Manager', 'dept': 'Operations', 'role': 'Production Manager', 'status': 'Active'},
    {'id': 's2', 'name': 'Rajesh D\u2019Souza', 'empID': 'STF-0202', 'mobile': '+91 98300 20002', 'designation': 'QC Inspector', 'dept': 'Operations', 'role': 'QC Inspector', 'status': 'Active'},
    {'id': 's3', 'name': 'Neha Agarwal', 'empID': 'STF-0203', 'mobile': '+91 98300 20003', 'designation': 'Data Clerk', 'dept': 'Administration', 'role': 'Data Clerk', 'status': 'Active'},
    {'id': 's4', 'name': 'Pooja Nair', 'empID': 'STF-0204', 'mobile': '+91 98300 20004', 'designation': 'Designer · Pre-Press', 'dept': 'Design', 'role': 'Designer', 'status': 'Active'},
    {'id': 's5', 'name': 'Manoj Yadav', 'empID': 'STF-0205', 'mobile': '+91 98300 20005', 'designation': 'Accountant', 'dept': 'Finance', 'role': 'Accountant', 'status': 'Active'},
    {'id': 's6', 'name': 'Geeta Sharma', 'empID': 'STF-0206', 'mobile': '+91 98300 20006', 'designation': 'Office Assistant', 'dept': 'Administration', 'role': 'Reception', 'status': 'Inactive'},
  ];

  // ---- Drivers & transport (J) ----
  static const List<Map<String, dynamic>> routes = [
    {'id': 'r1', 'name': 'Route 1 · Sector 12-18', 'bus': 'UP-16-B-4211', 'stop': 'Green Valley Gate 2'},
    {'id': 'r2', 'name': 'Route 2 · Sector 22-27', 'bus': 'UP-16-B-4473', 'stop': 'Community Centre'},
    {'id': 'r3', 'name': 'Route 3 · Village Road', 'bus': 'UP-16-B-4528', 'stop': 'Main Market'},
  ];
  static const List<Map<String, dynamic>> drivers = [
    {'id': 'd1', 'name': 'Brijesh Kumar', 'driverID': 'DRV-0301', 'mobile': '+91 98400 30001', 'vehicle': 'UP-16-B-4211', 'route': 'Route 1', 'license': 'Verified', 'status': 'Active', 'trips': 4, 'gps': true},
    {'id': 'd2', 'name': 'Ramesh Pal', 'driverID': 'DRV-0302', 'mobile': '+91 98400 30002', 'vehicle': 'UP-16-B-4473', 'route': 'Route 2', 'license': 'Verified', 'status': 'Active', 'trips': 3, 'gps': true},
    {'id': 'd3', 'name': 'Sunil Yadav', 'driverID': 'DRV-0303', 'mobile': '+91 98400 30003', 'vehicle': 'UP-16-B-4528', 'route': 'Route 3', 'license': 'Pending', 'status': 'Active', 'trips': 2, 'gps': false},
    {'id': 'd4', 'name': 'Dinesh Rawat', 'driverID': 'DRV-0304', 'mobile': '+91 98400 30004', 'vehicle': '—', 'route': null, 'license': '—', 'status': 'On Leave', 'trips': 0, 'gps': false},
  ];

  // ---- Attendance submissions + corrections + audit (G) ----
  static const List<Map<String, dynamic>> attSubmissions = [
    {'teacher': 'Anita Desai', 'cls': '6A', 'submitted': '06:55', 'status': 'Submitted'},
    {'teacher': 'Rohit Kulkarni', 'cls': '6B', 'submitted': '07:02', 'status': 'Submitted'},
    {'teacher': 'Meena Joshi', 'cls': '7A', 'submitted': '07:10', 'status': 'Submitted'},
    {'teacher': 'Farhan Ali', 'cls': '7B', 'submitted': '07:18', 'status': 'Submitted'},
    {'teacher': 'Sunita Rao', 'cls': '8A', 'submitted': '07:25', 'status': 'Submitted'},
    {'teacher': 'Deepak Nair', 'cls': '8B', 'submitted': '07:31', 'status': 'Submitted'},
    {'teacher': 'Kavita Menon', 'cls': '9A', 'submitted': '07:40', 'status': 'Submitted'},
    {'teacher': 'Arvind Sharma', 'cls': '9B', 'submitted': '07:44', 'status': 'Submitted'},
    {'teacher': 'Priya Verma', 'cls': '10A', 'submitted': '07:50', 'status': 'Submitted'},
    {'teacher': 'Sandeep Bhat', 'cls': '10B', 'submitted': '\u2014', 'status': 'Pending'},
  ];

  static const List<Map<String, dynamic>> attCorrections = [
    {'id': 'COR-2214', 'cls': '10A', 'student': 'Vivaan Mehta', 'issue': 'Marked absent — was on medical leave', 'by': 'Priya Verma', 'ts': '22 Nov · 08:05', 'status': 'Pending Principal'},
    {'id': 'COR-2211', 'cls': '9B', 'student': 'Arvind Sharma', 'issue': 'Duplicate entry (present + absent)', 'by': 'Arvind Sharma', 'ts': '22 Nov · 07:58', 'status': 'Approved'},
    {'id': 'COR-2208', 'cls': '7A', 'student': 'Meena Joshi', 'issue': 'Late arrival not recorded', 'by': 'Meena Joshi', 'ts': '21 Nov · 18:12', 'status': 'Approved'},
  ];

  static const List<Map<String, dynamic>> attAudit = [
    {'ts': '22 Nov · 09:02', 'by': 'Owner · Rajeev Bhatia', 'student': 'Kabir Khan', 'prev': 'Absent', 'neu': 'Present', 'reason': 'Correction by class teacher (attendance re-check)'},
    {'ts': '21 Nov · 10:15', 'by': 'Owner · Rajeev Bhatia', 'student': 'Ananya Singh', 'prev': 'Present', 'neu': 'Absent', 'reason': 'Verified via medical certificate'},
    {'ts': '20 Nov · 08:40', 'by': 'Vice Principal · S. Iyer', 'student': 'Tanvi Deshpande', 'prev': '—', 'neu': 'Present', 'reason': 'Duplicate entry corrected'},
  ];

  // ---- Owner profile (B) — personal + employment ----
  static const Map<String, Map<String, String>> profile = {
    'personal': {
      'Full name': name,
      'Profile photo': 'Uploaded · 1:1 crop',
      'Gender': 'Male',
      'Date of birth': '08 Mar 1974',
      'Mobile number': '+91 98100 12345',
      'Alternate mobile': '+91 98100 54321',
      'Email': email,
      'Address': '42, Green Valley Colony, Sector 15, Noida',
      'Emergency contact name': 'Sunita Khanna',
      'Emergency contact number': '+91 98100 98765',
      'Emergency contact relation': 'Spouse',
    },
    'employment': {
      'Owner ID': 'OWN-GVPS-001',
      'School': school,
      'Campus': 'Main Campus · Noida',
      'Designation': 'Principal',
      'Joining date': '01 Apr 2016',
      'Employment status': 'Active',
      'Academic session': academicYear,
    },
  };

  // ---- Published EdumID products (OWNER_PRODUCTS) ----
  static const List<Map<String, dynamic>> products = [
    {'id': 1, 'name': 'Smart NFC ID Card', 'price': '\u20b9120 / card', 'desc': 'Tap-to-verify NFC ID card. Instant attendance + identity check with a single tap on any NFC phone.', 'features': ['NFC chip', 'Tap to verify', 'Tamper-proof'], 'emoji': '\ud83e\udd6a'},
    {'id': 2, 'name': 'Photo ID Card', 'price': '\u20b960 / card', 'desc': 'Classic printed photo ID card with school branding and QR verification.', 'features': ['QR verify', 'School branding', 'Bulk print'], 'emoji': '\ud83e\udeb4'},
    {'id': 3, 'name': 'Attendance Scanner', 'price': '\u20b98,500', 'desc': 'Desktop NFC/QR scanner for the school front-desk. Writes attendance live.', 'features': ['NFC + QR', 'Front-desk', 'Live sync'], 'emoji': '\ud83d\udcf7'},
    {'id': 4, 'name': 'Parent Mobile App', 'price': '\u20b925 / student / yr', 'desc': 'White-label parent app: attendance, notices, fees and the digital ID card.', 'features': ['White-label', 'Attendance', 'Fees'], 'emoji': '\ud83d\udcf1'},
  ];

  static Map<String, dynamic> productById(num id) {
    for (final p in products) {
      if (p['id'] == id) return p;
    }
    return products.first;
  }

  // ---- Invoices + quotes sample (finance/invoice in-scope for the Owner).
  // The LIVE screens load /client/invoices and /client/quotes; these mirror the
  // prototype seed and are only used to derive counts when the backend returns
  // empty for a platform token. ----
  static const List<Map<String, dynamic>> invoices = [
    {'id': 'inv-1', 'invoice_no': 'INV1001', 'kind': 'id_cards', 'status': 'issued', 'amount': 43100, 'gst_amount': 7740, 'currency': 'INR', 'issued_at': '2026-11-20'},
    {'id': 'inv-2', 'invoice_no': 'INV0998', 'kind': 'id_cards', 'status': 'paid', 'amount': 9100, 'gst_amount': 1638, 'currency': 'INR', 'issued_at': '2026-11-18'},
    {'id': 'inv-3', 'invoice_no': 'INV0990', 'kind': 'reprint', 'status': 'issued', 'amount': 1200, 'gst_amount': 216, 'currency': 'INR', 'issued_at': '2026-11-12'},
  ];

  static const List<Map<String, dynamic>> quotes = [
    {'id': 'q-1', 'quote_no': 'QT-5501', 'project': 'Annual ID Cards 2026-27', 'amount': 43100, 'status': 'sent', 'valid': '30 Nov 2026'},
    {'id': 'q-2', 'quote_no': 'QT-5490', 'project': 'ID Cards — Class 9', 'amount': 9100, 'status': 'accepted', 'valid': '20 Nov 2026'},
    {'id': 'q-3', 'quote_no': 'QT-5482', 'project': 'Reprints — Oct batch', 'amount': 1200, 'status': 'sent', 'valid': '05 Dec 2026'},
  ];

  static int get invoicesOutstanding =>
      invoices.where((i) => i['status'] != 'paid').fold(0, (a, i) => a + (i['amount'] as int));
  static int get invoicesPaid =>
      invoices.where((i) => i['status'] == 'paid').fold(0, (a, i) => a + (i['amount'] as int));

  // ---- Recognition (social) sample — no backend endpoint (honest sample) ----
  static const List<Map<String, dynamic>> socialPosts = [
    {'title': 'Class 10 board results', 'reach': '1,240', 'shares': 18, 'ts': 'Today · 10:12'},
    {'title': 'Annual Sports Day', 'reach': '980', 'shares': 9, 'ts': 'Yesterday · 16:40'},
  ];

  // ---- Product suggestion (pupdates) sample — no backend endpoint ----
  static const List<Map<String, dynamic>> suggestions = [
    {'product': 'Smart NFC ID Card', 'from': 'Mr. Harish Chandra (Super Principal)', 'note': 'Tap-to-verify would speed up front-desk attendance.', 'read': false},
    {'product': 'Parent Mobile App', 'from': 'Mrs. Meena Joshi (Principal)', 'note': 'Parents keep asking for a fees + notice app.', 'read': false},
  ];

  static int get unreadSugs => suggestions.where((s) => s['read'] == false).length;

  // ---- Permission matrix (Profile) — top-level Owner capabilities ----
  static const List<List<String>> permsAll = [
    ['Final proof sign-off', 'allow'],
    ['Attendance override', 'allow'],
    ['Student soft-delete', 'deny'],
    ['Reprint final approval', 'allow'],
    ['Complaint close', 'allow'],
    ['Settings manage', 'allow'],
    ['Audit / activity view', 'allow'],
    ['Cross-campus oversight', 'allow'],
    ['Vendor production release', 'deny'],
  ];
}
