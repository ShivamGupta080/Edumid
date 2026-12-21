import 'package:flutter/material.dart';

/// In-memory sample data backing the Staff screens that have NO live staff
/// backend endpoint (home stats, tasks, students, invoices, routes,
/// corrections, notices, schedule, notifications, products, social, profile).
/// The values mirror the prototype's mock collections
/// ([staff_app_prototype.html] `S_*`) so every screen renders faithful,
/// non-empty content — exactly as the Teacher app's [TData] does for its
/// prototype.
///
/// Counts are DERIVED from the records below (pending tasks / active routes /
/// pending invoices / unread) — never hand-maintained constants, so a record
/// edit can never desync a badge.
///
/// Screens WITH a live staff endpoint (gate scan via POST /staff/gate-scan,
/// bus manifest via GET /staff/bus-manifest/:routeId) load from the API and
/// are NOT backed by this class. Everything here is the honest sample fallback
/// for screens/actions the backend does not yet serve.
class SData {
  SData._();

  // ---- staff identity (B · C) ----
  static const String name = 'Anjali Deshmukh';
  static const String employeeId = 'EMP-GVPS-0214';
  static const String school = 'Green Valley Public School';
  static const String schoolCode = 'GVPS-1102';
  static const String campus = 'Main Campus';
  static const String designation = 'Senior Office Executive';
  static const String department = 'Administration';
  static const String gender = 'Female';
  static const String dob = '14 Mar 1990';
  static const String mobile = '+91 98100 12345';
  static const String altMobile = '+91 98100 12346';
  static const String email = 'anjali.deshmukh@gvps.edu';
  static const String address = '26 Lakeview Residency, Indiranagar, Bengaluru';
  static const String pin = '560038';
  static const String emergName = 'Rahul Deshmukh';
  static const String emergMobile = '+91 99887 65432';
  static const String emergRelation = 'Spouse';
  static const String employmentType = 'Permanent';
  static const String joiningDate = '01 Apr 2017';
  static const String employmentStatus = 'Active';
  static const String session = '2026\u201327';

  // ---- Configurable staff roles (C23 · C35) ----
  /// The prototype's assigned role. In production the role is set server-side
  /// (C23) and never exceeds Principal authority — the Flutter app does NOT
  /// ship a demo role switcher (that was a prototype demo interaction).
  static const String assignedRole = 'office';

  static const Map<String, Map<String, dynamic>> roles = {
    'office': {
      'name': 'Office Staff', 'perms': ['students', 'notices', 'tasks', 'corrections'],
      'desc': 'Admissions, records, student data',
    },
    'accountant': {
      'name': 'Accountant', 'perms': ['invoices', 'tasks'],
      'desc': 'School-side billing \u00b7 independent of Vendor Accountant',
    },
    'transport': {
      'name': 'Transport Coordinator', 'perms': ['manifest', 'routes', 'tasks'],
      'desc': 'Routes, boarding, drivers',
    },
    'librarian': {
      'name': 'Librarian', 'perms': ['students', 'notices', 'tasks'],
      'desc': 'Library circulation',
    },
    'reception': {
      'name': 'Receptionist', 'perms': ['gate', 'students', 'notices', 'tasks'],
      'desc': 'Front desk, visitors, gate',
    },
    'exam': {
      'name': 'Examination Staff', 'perms': ['students', 'tasks', 'reports'],
      'desc': 'Exams, hall tickets, results',
    },
    'admin': {
      'name': 'School Administrator',
      'perms': ['students', 'invoices', 'routes', 'manifest', 'gate', 'notices', 'tasks', 'corrections'],
      'desc': 'School administration (never Principal authority)',
    },
    'custom': {
      'name': 'Custom Staff Role', 'perms': ['tasks', 'notices'],
      'desc': 'Principal-defined \u00b7 cannot exceed Principal authority',
    },
  };

  static Map<String, dynamic> get role => roles[assignedRole] ?? roles['office']!;
  static String get roleName => '${role['name']}';
  static bool hasPerm(String p) => (role['perms'] as List).contains(p);

  /// Bottom-nav ids derived exactly like the prototype's `S_navItems()`:
  /// home · datahome · tasks, then up to 2 of [gate, manifest, invoices,
  /// students, routes] gated by the assigned role's perms, then more.
  static List<String> get navItemIds {
    final items = <String>['home', 'datahome', 'tasks'];
    const map = ['gate', 'manifest', 'invoices', 'students', 'routes'];
    var n = 0;
    for (final key in map) {
      if (hasPerm(key) && n < 2) {
        items.add(key);
        n++;
      }
    }
    items.add('more');
    return items;
  }

  /// The prototype's `S_permsAll` — assigned-permission matrix for the Profile.
  static const List<List<String>> permsAll = [
    ['View own profile', 'allow'],
    ['View assigned students', 'allow'],
    ['Perform assigned tasks', 'allow'],
    ['Update task status', 'allow'],
    ['Submit reports', 'allow'],
    ['View notices', 'allow'],
    ['View schedule', 'allow'],
    ['Contact authorised personnel', 'allow'],
    ['View other staff / vendor finance', 'deny'],
    ['National ID / income / fee balance', 'deny'],
    ['Exceed Principal authority (custom role)', 'deny'],
  ];

  // ---- Assigned tasks (E) ----
  static const List<Map<String, dynamic>> tasks = [
    {
      'id': 't1', 'title': 'Collect missing data forms',
      'desc': 'Class 10A \u2014 6 students still pending birth certificate / blood group / guardian details.',
      'prio': 'high', 'due': 'Today \u00b7 16:00', 'status': 'In Progress',
      'module': 'students', 'assignee': 'Anjali Deshmukh',
      'history': ['22 Nov 09:12 \u00b7 Assigned by Office Supervisor', '22 Nov 11:40 \u00b7 Status changed to In Progress'],
    },
    {
      'id': 't2', 'title': 'Verify delivery receipt',
      'desc': 'Confirm the batch of 42 ID cards received from the printer against the packing list.',
      'prio': 'high', 'due': 'Today \u00b7 17:30', 'status': 'Pending',
      'module': 'students', 'assignee': 'Anjali Deshmukh',
      'history': ['22 Nov 09:20 \u00b7 Assigned'],
    },
    {
      'id': 't3', 'title': 'Publish mid-term exam schedule',
      'desc': 'Draft the timetable to the notice board and portal before the 12 Jan 2027 exams.',
      'prio': 'med', 'due': 'Tomorrow \u00b7 12:00', 'status': 'Pending',
      'module': 'tasks', 'assignee': 'Anjali Deshmukh',
      'history': ['21 Nov 15:40 \u00b7 Assigned'],
    },
    {
      'id': 't4', 'title': 'Reconcile fee receipts',
      'desc': 'Match offline receipts (cash / cheque) with the payment ledger for the last week.',
      'prio': 'med', 'due': '25 Nov \u00b7 14:00', 'status': 'Pending',
      'module': 'invoices', 'assignee': 'Anjali Deshmukh',
      'history': ['21 Nov 16:05 \u00b7 Assigned'],
    },
    {
      'id': 't5', 'title': 'Route manifest for 22 Nov',
      'desc': 'Confirm all 42 boarded students against the morning manifest and resolve unmarked entries.',
      'prio': 'low', 'due': 'Today \u00b7 08:30', 'status': 'Completed',
      'module': 'manifest', 'assignee': 'Anjali Deshmukh',
      'report': '42/42 boarded \u00b7 no exceptions.',
      'history': ['22 Nov 07:55 \u00b7 Assigned', '22 Nov 08:28 \u00b7 Completed'],
    },
  ];

  /// Derived: open (not-completed) task count — never hand-maintained.
  static int get pendingTasks =>
      tasks.where((t) => t['status'] != 'Completed').length;
  static int get completedTasks =>
      tasks.where((t) => t['status'] == 'Completed').length;

  // ---- Invoices (D \u00b7 Accountant) ----
  static const List<Map<String, dynamic>> invoices = [
    {'id': 'INV-2026-0143', 'name': 'Aarav Sharma \u00b7 Class 10A', 'date': '18 Nov 2026', 'due': '02 Dec 2026', 'total': 4500, 'paid': 2500, 'status': 'Partial', 'receipt': 'RCP-77891', 'mode': 'UPI', 'remarks': ''},
    {'id': 'INV-2026-0142', 'name': 'Diya Patel \u00b7 Class 10A', 'date': '17 Nov 2026', 'due': '01 Dec 2026', 'total': 4500, 'paid': 4500, 'status': 'Paid', 'receipt': 'RCP-77890', 'mode': 'Cash', 'remarks': ''},
    {'id': 'INV-2026-0141', 'name': 'Rohan Gupta \u00b7 Class 10B', 'date': '16 Nov 2026', 'due': '30 Nov 2026', 'total': 4500, 'paid': 0, 'status': 'Pending', 'receipt': '\u2014', 'mode': '\u2014', 'remarks': 'Reminder sent \u00b7 21 Nov'},
    {'id': 'INV-2026-0139', 'name': 'Meera Iyer \u00b7 Class 10B', 'date': '14 Nov 2026', 'due': '28 Nov 2026', 'total': 4500, 'paid': 2000, 'status': 'Partial', 'receipt': 'RCP-77884', 'mode': 'Bank transfer', 'remarks': 'Balance expected after mid-term'},
    {'id': 'INV-2026-0137', 'name': 'Vivaan Mehta \u00b7 Class 10A', 'date': '12 Nov 2026', 'due': '26 Nov 2026', 'total': 4500, 'paid': 4500, 'status': 'Paid', 'receipt': 'RCP-77881', 'mode': 'UPI', 'remarks': ''},
  ];

  static int get invoiceTotal => invoices.fold(0, (a, i) => a + (i['total'] as int));
  static int get invoicePaid => invoices.fold(0, (a, i) => a + (i['paid'] as int));
  static int get invoiceOutstanding => invoiceTotal - invoicePaid;
  static int get pendingInvoices =>
      invoices.where((i) => i['status'] == 'Pending').length;

  /// Client wallet ledger (C76) \u00b7 accounting ledger, not withdrawable cash.
  static const Map<String, dynamic> wallet = {
    'balance': 184500,
    'ledger': [
      {'type': 'Payment received', 'ref': 'INV-2026-0142', 'date': '17 Nov', 'amount': 4500},
      {'type': 'Payment received', 'ref': 'INV-2026-0137', 'date': '12 Nov', 'amount': 4500},
      {'type': 'Card batch advance', 'ref': 'PB-2211', 'date': '08 Nov', 'amount': -60000},
      {'type': 'Payment received', 'ref': 'INV-2026-0129', 'date': '05 Nov', 'amount': 9000},
    ],
  };

  // ---- Routes (D \u00b7 Transport) ----
  static const List<Map<String, dynamic>> routes = [
    {
      'id': 'R1', 'name': 'Route 1 \u00b7 Whitefield', 'bus': 'KA-01-AB-4821',
      'driver': 'Suresh Kumar', 'driverPhone': '+91 99880 11223',
      'students': 42, 'status': 'Assigned', 'boarding': 28, 'emergency': 'None',
      'stops': [
        {'name': 'Whitefield Main Gate', 'pickup': '07:05', 'drop': '14:15', 'count': 12},
        {'name': 'Hopefarm Junction', 'pickup': '07:18', 'drop': '14:02', 'count': 9},
        {'name': 'ITPL Circle', 'pickup': '07:32', 'drop': '13:48', 'count': 13},
        {'name': 'Borewell Road', 'pickup': '07:45', 'drop': '13:35', 'count': 8},
      ],
    },
    {
      'id': 'R2', 'name': 'Route 2 \u00b7 Sarjapur', 'bus': 'KA-01-CD-9034',
      'driver': 'Manoj Verma', 'driverPhone': '+91 99880 55678',
      'students': 35, 'status': 'Assigned', 'boarding': 0, 'emergency': 'None',
      'stops': [
        {'name': 'Sarjapur Road', 'pickup': '07:10', 'drop': '14:10', 'count': 11},
        {'name': 'Bellandur', 'pickup': '07:24', 'drop': '13:56', 'count': 10},
        {'name': 'Harlur', 'pickup': '07:38', 'drop': '13:42', 'count': 14},
      ],
    },
    {
      'id': 'R3', 'name': 'Route 3 \u00b7 Marathahalli', 'bus': 'KA-01-EF-2210',
      'driver': 'Prakash Yadav', 'driverPhone': '+91 99880 99001',
      'students': 0, 'status': 'Inactive', 'boarding': 0,
      'emergency': 'Driver unavailable today',
      'stops': [
        {'name': 'Marathahalli Bridge', 'pickup': '07:00', 'drop': '14:20', 'count': 0},
        {'name': 'Kundalahalli', 'pickup': '07:15', 'drop': '14:05', 'count': 0},
      ],
    },
  ];

  static Map<String, dynamic> routeById(String id) {
    for (final r in routes) {
      if (r['id'] == id) return r;
    }
    return routes.first;
  }

  static int get activeRoutes =>
      routes.where((r) => r['status'] == 'Assigned').length;

  // ---- Students (D \u00b7 Office Staff \u2014 C28: identification + emergency only) ----
  static final List<Map<String, dynamic>> students = [
    _st('st1', 'Aarav Sharma', '10A', 'A', '10A-23', 'ADM-2024-0871', '14 Aug 2009', 'Male', 'B+', 'Rakesh Sharma', '+91 90001 11112', 'Active', 'Verified', 'Available', 5),
    _st('st2', 'Diya Patel', '10A', 'A', '10A-04', 'ADM-2024-0512', '02 Mar 2009', 'Female', 'O+', 'Sanjay Patel', '+91 90002 22223', 'Active', 'Incomplete', 'Pending', 1),
    _st('st3', 'Vivaan Mehta', '10A', 'A', '10A-17', 'ADM-2024-0793', '27 Nov 2009', 'Male', 'A+', 'Alok Mehta', '+91 90003 33334', 'Active', 'Verified', 'Available', 5),
    _st('st4', 'Ananya Singh', '10A', 'A', '10A-09', 'ADM-2024-0628', '19 Jun 2009', 'Female', 'B-', 'Vikram Singh', '+91 90004 44445', 'Active', 'Verified', 'Available', 4),
    _st('st5', 'Kabir Khan', '10A', 'A', '10A-31', 'ADM-2024-0915', '05 Jan 2009', 'Male', 'AB+', 'Imran Khan', '+91 90005 55556', 'On Hold', 'Incomplete', 'Pending', 1),
    _st('st6', 'Ishita Rao', '10A', 'A', '10A-12', 'ADM-2024-0661', '23 Sep 2009', 'Female', 'O-', 'Mohan Rao', '+91 90006 66667', 'Active', 'Verified', 'Available', 3),
    _st('st7', 'Arjun Nair', '10A', 'A', '10A-02', 'ADM-2024-0477', '08 Apr 2009', 'Male', 'A-', 'Suresh Nair', '+91 90007 77778', 'Active', 'Verified', 'Available', 2),
    _st('st8', 'Sara Fernandes', '10B', 'B', '10B-15', 'ADM-2024-0840', '16 Feb 2009', 'Female', 'B+', 'Joseph Fernandes', '+91 90008 88889', 'Active', 'Verified', 'Available', 4),
    _st('st9', 'Rohan Gupta', '10B', 'B', '10B-21', 'ADM-2024-0889', '30 Jul 2009', 'Male', 'O+', 'Manoj Gupta', '+91 90009 99990', 'Active', 'Incomplete', 'Pending', 1),
    _st('st10', 'Meera Iyer', '10B', 'B', '10B-08', 'ADM-2024-0573', '11 Dec 2009', 'Female', 'AB-', 'Krishna Iyer', '+91 90010 10102', 'Active', 'Verified', 'Available', 5),
    _st('st11', 'Arjun Mehta', '6', 'B', '6B-14', 'ADM10129', '18 Jul 2010', 'Male', 'B+', 'Pankaj Mehta', '+91 90011 12121', 'Active', 'Verified', 'Available', 6),
    _st('st12', 'Karan Singh', '8', 'A', '8A-19', 'ADM10132', '25 May 2009', 'Male', 'O+', 'Harpreet Singh', '+91 90012 13131', 'Active', 'Verified', 'Available', 7),
    _st('st13', 'Meera Nair', '5', 'B', '5B-11', 'ADM10133', '21 Feb 2011', 'Female', 'AB-', 'Rajeev Nair', '+91 90013 14141', 'Active', 'Verified', 'Available', 8),
  ];

  static Map<String, dynamic> _st(String id, String name, String cls, String sec,
      String roll, String adm, String dob, String gender, String blood,
      String guardian, String guardianMobile, String status, String dataStatus,
      String photoStatus, int stage) {
    return {
      'id': id, 'name': name, 'cls': cls, 'sec': sec, 'roll': roll, 'adm': adm,
      'dob': dob, 'gender': gender, 'blood': blood, 'guardian': guardian,
      'guardianMobile': guardianMobile, 'status': status,
      'dataStatus': dataStatus, 'photoStatus': photoStatus, 'stage': stage,
    };
  }

  static Map<String, dynamic> studentById(String id) {
    for (final s in students) {
      if (s['id'] == id) return s;
    }
    return students.first;
  }

  /// Students the Office role may see (C24 \u00b7 assigned scope). Sample fallback
  /// for the read-only staff roster.
  static List<Map<String, dynamic>> get inScope => students;

  static int get studentsInScope => students.length;
  static int get needActionCount =>
      students.where((s) => (s['stage'] as int) < 5).length;

  static String stageLabel(int stage) {
    const labels = [
      'Data Received', 'Profile Edited', 'Photo Added', 'Sent for Print',
      'Printing Started', 'Dispatched by Vendor', 'Delivered by Vendor',
      'Received at School',
    ];
    return labels[(stage - 1).clamp(0, labels.length - 1)];
  }

  // ---- Corrections (office clerk \u2014 \u00a714.13) ----
  static const List<Map<String, dynamic>> corrections = [
    {'id': 'c1', 'student': 'Kabir Khan', 'field': 'Blood group', 'from': '\u2014', 'to': 'B+', 'reason': 'Wrong entry at admission', 'requestedBy': 'Data Clerk \u00b7 22 Nov', 'time': 'Today \u00b7 08:40', 'status': 'Pending'},
    {'id': 'c2', 'student': 'Ishita Rao', 'field': 'Guardian mobile', 'from': '+91 90006 66667', 'to': '+91 90006 66688', 'reason': 'Parent updated number', 'requestedBy': 'Front Desk \u00b7 21 Nov', 'time': 'Yesterday \u00b7 17:12', 'status': 'Pending'},
    {'id': 'c3', 'student': 'Rohan Gupta', 'field': 'Date of birth', 'from': '30 Jul 2009', 'to': '28 Jul 2009', 'reason': 'Birth certificate correction', 'requestedBy': 'Admissions \u00b7 20 Nov', 'time': '20 Nov \u00b7 11:05', 'status': 'Approved'},
  ];

  // ---- Notices ----
  static const List<Map<String, dynamic>> notices = [
    {'cat': 'Academics', 'title': 'Mid-term examinations begin 12 Jan 2027', 'body': 'Detailed timetable will be published on the portal and notice board by 02 Jan. Hall tickets issued via class teachers.', 'time': 'Today \u00b7 09:00', 'pinned': true},
    {'cat': 'Transport', 'title': 'Route 3 suspended today (Marathahalli)', 'body': 'Driver unavailable. Affected students will be transported via Route 2. Contact the Transport Coordinator for changes.', 'time': 'Today \u00b7 06:45', 'pinned': true},
    {'cat': 'General', 'title': 'Parent\u2013teacher meeting \u00b7 05 Dec', 'body': 'Sessions 09:00\u201312:00. Class teachers will share the schedule and student progress summaries.', 'time': 'Yesterday \u00b7 15:30', 'pinned': false},
    {'cat': 'Office', 'title': 'ID card distribution for 10A', 'body': 'Batch of 42 cards received. Distribution starts 24 Nov via class teachers after verification.', 'time': 'Yesterday \u00b7 12:00', 'pinned': false},
  ];

  // ---- Notifications ----
  static const List<Map<String, dynamic>> notifs = [
    {'type': 'assignment', 'title': 'New task assigned', 'body': 'Collect missing data forms \u2014 Class 10A (6 students).', 'time': 'Today \u00b7 09:12', 'unread': true},
    {'type': 'warning', 'title': 'Data correction pending', 'body': '1 correction request awaiting your review (Kabir Khan).', 'time': 'Today \u00b7 08:40', 'unread': true},
    {'type': 'warning', 'title': 'Transport alert', 'body': 'Route 3 suspended today \u2014 driver unavailable.', 'time': 'Today \u00b7 06:45', 'unread': true},
    {'type': 'check', 'title': 'Manifest completed', 'body': 'Route 1 morning manifest closed \u00b7 42/42 boarded.', 'time': 'Today \u00b7 08:28', 'unread': false},
    {'type': 'school', 'title': 'School announcement', 'body': 'Mid-term exams begin 12 Jan 2027. Timetable on portal.', 'time': 'Yesterday \u00b7 12:10', 'unread': false},
  ];

  static int get unreadCount => notifs.where((n) => n['unread'] == true).length;

  // ---- Today's / weekly schedule ----
  static const List<List<String>> schedule = [
    ['Mon', '07:30', '08:30', 'Reception duty', 'Main Gate', 'G1'],
    ['Mon', '09:00', '11:00', 'Data verification \u00b7 10A', 'Office', 'R2'],
    ['Mon', '11:15', '12:45', 'Document processing', 'Records', 'R4'],
    ['Mon', '14:00', '15:30', 'Correction review', 'Office', 'R2'],
    ['Tue', '09:00', '10:30', 'Fee reconciliation', 'Accounts', 'R3'],
    ['Tue', '11:00', '13:00', 'Admissions intake', 'Front Desk', 'R1'],
  ];

  /// Home hero "today" snippet (prototype tt).
  static const List<List<String>> todaySchedule = [
    ['07:30', '08:30', 'Reception duty', '\u2014', 'Main Gate', 'G1'],
    ['09:00', '11:00', 'Data verification', '10A', 'Office', 'R2'],
    ['11:15', '12:45', 'Document processing', '\u2014', 'Records', 'R4'],
    ['14:00', '15:30', 'Correction review', '\u2014', 'Office', 'R2'],
  ];

  // ---- Staff ID (E) ----
  static const String staffIdToken = 'edumid-EMP-GVPS-0214';
  static const String staffIdQr = 'edumid-staff-EMP-GVPS-0214-2026';

  // ---- Gate log (sample for the live gate screen context) ----
  static const List<Map<String, dynamic>> gateLog = [
    {'time': '08:02', 'name': 'Aarav Sharma', 'adm': 'ADM-2024-0871', 'dir': 'in'},
    {'time': '07:58', 'name': 'Ananya Singh', 'adm': 'ADM-2024-0628', 'dir': 'in'},
    {'time': '07:51', 'name': 'Arjun Nair', 'adm': 'ADM-2024-0477', 'dir': 'in'},
    {'time': '07:46', 'name': 'Vivaan Mehta', 'adm': 'ADM-2024-0793', 'dir': 'in'},
    {'time': '07:40', 'name': 'Meera Iyer', 'adm': 'ADM-2024-0573', 'dir': 'in'},
  ];

  // ---- Product gallery (More \u00b7 always available) ----
  static const List<Map<String, dynamic>> products = [
    {
      'id': 1, 'name': 'Smart NFC ID Card', 'price': '\u20b9120 / card',
      'desc': 'Tap-to-verify NFC ID card. Instant attendance + identity check with a single tap on any NFC phone.',
      'features': ['NFC chip', 'Tap to verify', 'Tamper-proof'], 'emoji': '\ud83e\udd6a',
      'isNew': true,
    },
    {
      'id': 2, 'name': 'QR Digital Certificate', 'price': '\u20b940 / cert',
      'desc': 'Digitally verifiable certificates with a secure QR. Anyone can authenticate a certificate in seconds.',
      'features': ['Secure QR', 'Online verify', 'Watermarked'], 'emoji': '\ud83d\udcdc',
      'isNew': true,
    },
    {
      'id': 3, 'name': 'Photo Merit Certificates', 'price': '\u20b960 / cert',
      'desc': 'Premium merit certificates with the student photo printed right on the certificate.',
      'features': ['Photo printed', 'Premium paper', 'Custom seal'], 'emoji': '\ud83c\udfc6',
      'isNew': false,
    },
  ];

  /// Product-tile gradient on the Hermes bundle accents (cyan→violet,
  /// violet→pink, mint→cyan), cycling by product id — the same treatment the
  /// teacher lane gives its gallery. No brand hex in data.
  static List<Color> productGrad(Map<String, dynamic> p) {
    const pairs = <List<Color>>[
      [Color(0xFF4DE3FF), Color(0xFFA78BFA)],
      [Color(0xFFA78BFA), Color(0xFFFF6FD8)],
      [Color(0xFF5EFFC4), Color(0xFF4DE3FF)],
    ];
    final id = (p['id'] as num?)?.toInt() ?? 0;
    return pairs[id % pairs.length];
  }

  static Map<String, dynamic> productById(int id) {
    for (final p in products) {
      if (p['id'] == id) return p;
    }
    return products.first;
  }

  // ---- Suggest-to roster (identity-only, C28-safe) ----
  static const String meId = 'p-s1';
  static const List<Map<String, dynamic>> people = [
    {'id': 'p-t1', 'name': 'Mrs. Anita Sharma', 'role': 'teacher'},
    {'id': 'p-t2', 'name': 'Mr. Rajesh Kumar', 'role': 'teacher'},
    {'id': 'p-t3', 'name': 'Ms. Pooja Verma', 'role': 'teacher'},
    {'id': 'p-s1', 'name': 'Mr. Sunil Yadav', 'role': 'staff'},
    {'id': 'p-s2', 'name': 'Ms. Kavita Singh', 'role': 'staff'},
    {'id': 'p-s3', 'name': 'Mr. Amit Patel', 'role': 'staff'},
    {'id': 'p-pr1', 'name': 'Dr. S. K. Gupta', 'role': 'principal'},
    {'id': 'p-pr2', 'name': 'Mrs. Meena Joshi', 'role': 'principal'},
    {'id': 'p-spr1', 'name': 'Mr. Harish Chandra', 'role': 'superprincipal'},
  ];

  /// Recommendations {id, product, from, to, read} — to == SData.meId are "for me".
  static const List<Map<String, dynamic>> suggestions = [
    {'id': 1, 'product': 1, 'from': 'p-t1', 'to': 'p-s1', 'read': false},
    {'id': 2, 'product': 2, 'from': 'p-pr1', 'to': 'p-s1', 'read': true},
    {'id': 3, 'product': 2, 'from': 'p-s1', 'to': 'p-s2', 'read': true},
    {'id': 4, 'product': 1, 'from': 'p-s1', 'to': 'p-pr1', 'read': true},
  ];

  static List<Map<String, dynamic>> get suggestionsForMe =>
      suggestions.where((s) => s['to'] == meId).toList();
  static int get unreadSuggestions =>
      suggestionsForMe.where((s) => s['read'] == false).length;
  static int get unreadAll => unreadCount + unreadSuggestions;

  static String personName(String id) {
    for (final p in people) {
      if (p['id'] == id) return '${p['name']}';
    }
    return 'A colleague';
  }

  // ---- Social / recognition (C28-safe: name + role + achievement only) ----
  static const List<Map<String, dynamic>> socialCards = [
    {'emoji': '\ud83d\udee1\ufe0f', 'title': 'Support Hero', 'who': 'Anjali Deshmukh', 'sub': 'Administration \u00b7 Front-desk rescue'},
    {'emoji': '\ud83d\ude8c', 'title': 'Safe Transport', 'who': 'Ravi Menon', 'sub': 'Transport Desk \u00b7 Zero-incident term'},
    {'emoji': '\ud83c\udfc5', 'title': '5-Year Service', 'who': 'Anjali Deshmukh', 'sub': 'Long service \u00b7 Excellence'},
    {'emoji': '\u2705', 'title': 'Safety Excellence', 'who': 'Kavita Singh', 'sub': 'Gate & visitor protocol'},
    {'emoji': '\ud83c\udf31', 'title': 'Green Campus Drive', 'who': 'Sunil Yadav', 'sub': 'Office \u00b7 Waste-free week'},
    {'emoji': '\ud83d\udd10', 'title': 'Data Guardian', 'who': 'Anjali Deshmukh', 'sub': 'Records \u00b7 100% C28 audit clean'},
    {'emoji': '\ud83c\udfaa', 'title': 'Event Support', 'who': 'Meera Nair', 'sub': 'Annual Day \u00b7 Logistics lead'},
    {'emoji': '\ud83d\udce6', 'title': 'Logistics Champion', 'who': 'Ravi Menon', 'sub': 'Stores \u00b7 42 kits dispatched'},
  ];
}
