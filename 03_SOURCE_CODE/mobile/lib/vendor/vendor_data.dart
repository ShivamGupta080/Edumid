/// Faithful sample data backing the EdumID Vendor / Field-Executive screens that
/// have NO confirmed vendor-scoped endpoint (identity, per-school project
/// metadata, collection-status pills, print-job journey, social recognition).
/// Values mirror the prototype
/// [vendor_fe_app_prototype.html] collections (`V_fe` / `V_schools` / `V_rosters`
/// / `V_notifications` / `V_SOCIAL_CARDS` / `VID_STAGES` / `VID_seedJobs`) so
/// every screen renders faithful, non-empty content.
///
/// Counts are DERIVED from the records below — never hand-maintained constants.
///
/// Screens WITH a confirmed vendor-scoped endpoint (`GET /clients`,
/// `GET /clients/:id/students`, `GET /clients/:id/students/roster-counts`,
/// `PATCH /clients/:id/students/:studentId`, `GET /notifications`) load from the
/// API and are NOT backed by this class. Everything here is the honest sample
/// fallback for screens/actions the backend does not yet serve to the vendor
/// role (C35: assigned schools/projects only; C73: no parent PII to vendors).
class VendorData {
  VendorData._();

  // ---- Field-Executive identity (V_fe) ----
  static const String name = 'Vikram Singh';
  static const String firstName = 'Vikram';
  static const String feId = 'FE-2026-114';
  static const String vendor = 'Sunrise ID Studio';
  static const String vendorCode = 'SIS-2201';
  static const String role = 'Field Executive';
  static const String mobile = '+91 98••• ••412';
  static const String altMobile = '+91 97••• ••508';
  static const String email = 'vikram.s@sunriseid.in';
  static const String gender = 'Male';
  static const String dob = '14 Mar 1992';
  static const String address = 'H.No 12, Shivaji Nagar, Pune 411005';
  static const String emgName = 'Kiran Singh';
  static const String emgPhone = '+91 99••• ••221';
  static const String emgRelation = 'Spouse';
  static const String joinDate = '02 Jun 2026';
  static const String empStatus = 'Active';
  static const String accountStatus = 'Active';

  /// Personal-information rows for the Profile screen (V_PROFILE_DATA.personal).
  static const Map<String, String> personal = {
    'Full name': name,
    'Mobile': mobile,
    'Alternate mobile': altMobile,
    'Email': email,
    'Gender': gender,
    'Date of birth': dob,
    'Address': address,
  };

  /// Employment-information rows (V_PROFILE_DATA.employment).
  static Map<String, String> employment(int schools, int projects) => {
        'Staff ID': feId,
        'Vendor': '$vendor · $vendorCode',
        'Role': role,
        'Joining date': joinDate,
        'Employment status': empStatus,
        'Assigned schools': '$schools schools',
        'Assigned projects': '$projects projects',
        'Account status': accountStatus,
      };

  // ---- Assigned schools (V_schools) ----
  // Per-school PROJECT metadata (session/project/status/progress) has no vendor
  // endpoint — the real `GET /clients` returns only {id, school_code, name}.
  // These rows back the faithful school cards / detail / home assignment band.
  static const List<Map<String, dynamic>> schools = [
    {
      'id': 'SCH-01',
      'name': 'Green Valley Public School',
      'code': 'GVPS-1102',
      'address': 'Survey No 22, Baner Road, Pune 411045',
      'contact': 'Mr. Anil Deshmukh',
      'contactPhone': '+91 98••• ••310',
      'session': '2026-27',
      'project': 'Student ID Card · Batch 3',
      'projectStatus': 'In Progress',
      'assigned': 42, 'pending': 17, 'completed': 25,
      'assignedDate': '10 Nov 2026', 'deadline': '30 Nov 2026', 'progress': 60,
    },
    {
      'id': 'SCH-02',
      'name': "St. Xavier's High School",
      'code': 'SXHS-3308',
      'address': 'MG Road, Pune 411001',
      'contact': 'Mrs. Reeta Sharma',
      'contactPhone': '+91 97••• ••664',
      'session': '2026-27',
      'project': 'Student ID Card · Batch 1',
      'projectStatus': 'Pending Start',
      'assigned': 38, 'pending': 38, 'completed': 0,
      'assignedDate': '18 Nov 2026', 'deadline': '—', 'progress': 0,
    },
    {
      'id': 'SCH-03',
      'name': 'Sunrise International School',
      'code': 'SIS-5541',
      'address': 'Aundh, Pune 411007',
      'contact': 'Mr. Prakash Joshi',
      'contactPhone': '+91 96••• ••905',
      'session': '2026-27',
      'project': 'ID Card + Lanyard',
      'projectStatus': 'Completed',
      'assigned': 55, 'pending': 0, 'completed': 55,
      'assignedDate': '02 Oct 2026', 'deadline': '28 Oct 2026', 'progress': 100,
    },
  ];

  /// Total pending students across assigned schools (derived).
  static int get totalPending =>
      schools.fold(0, (a, s) => a + (s['pending'] as int));

  /// Schools whose project has reached 100% (derived; = batches complete).
  static int get completedProjects =>
      schools.where((s) => (s['progress'] as int) >= 100).length;

  /// The first school that still has pending students (today's assignment).
  static Map<String, dynamic> get todaySchool =>
      schools.firstWhere((s) => (s['pending'] as int) > 0, orElse: () => schools.first);

  // ---- Collection rosters (V_rosters) ----
  // Identity rows are mocked here for the SAMPLE screens; the real roster comes
  // from `GET /clients/:id/students` (full_name / admission_no / class / roll).
  // The `photo`/`data`/`sync`/`collect`/`revisit` columns are collection-workflow
  // fields the roster endpoint does NOT return — kept as faithful sample pills.
  static const Map<String, List<Map<String, String>>> rosters = {
    'SCH-01': [
      {'name': 'Aarav Sharma', 'adm': 'ADM-2024-0871', 'cls': 'Class 10', 'sec': 'A', 'roll': '07', 'photo': 'Captured', 'data': 'Complete', 'sync': 'Synced', 'collect': 'Completed', 'revisit': ''},
      {'name': 'Meera Iyer', 'adm': 'ADM-2024-0923', 'cls': 'Class 9', 'sec': 'B', 'roll': '23', 'photo': 'Captured', 'data': 'Pending', 'sync': 'Pending', 'collect': 'In Progress', 'revisit': 'Needs recapture'},
      {'name': 'Kabir Mehta', 'adm': 'ADM-2023-0711', 'cls': 'Class 11', 'sec': 'A', 'roll': '11', 'photo': 'Pending', 'data': 'Pending', 'sync': 'Pending', 'collect': 'Pending', 'revisit': 'Revisit'},
      {'name': 'Sana Patel', 'adm': 'ADM-2024-0987', 'cls': 'Class 8', 'sec': 'A', 'roll': '03', 'photo': 'Captured', 'data': 'Complete', 'sync': 'Pending', 'collect': 'In Progress', 'revisit': ''},
      {'name': 'Dev Nair', 'adm': 'ADM-2024-0880', 'cls': 'Class 10', 'sec': 'B', 'roll': '15', 'photo': 'Pending', 'data': 'Pending', 'sync': 'Pending', 'collect': 'Pending', 'revisit': 'Revisit'},
      {'name': 'Ananya Rao', 'adm': 'ADM-2025-0142', 'cls': 'Class 7', 'sec': 'A', 'roll': '08', 'photo': 'Captured', 'data': 'Complete', 'sync': 'Synced', 'collect': 'Completed', 'revisit': ''},
      {'name': 'Rohan Gupta', 'adm': 'ADM-2024-0791', 'cls': 'Class 9', 'sec': 'A', 'roll': '19', 'photo': 'Pending', 'data': 'Pending', 'sync': 'Pending', 'collect': 'Pending', 'revisit': 'Needs recapture'},
      {'name': 'Ishita Singh', 'adm': 'ADM-2023-0648', 'cls': 'Class 12', 'sec': 'B', 'roll': '05', 'photo': 'Captured', 'data': 'Pending', 'sync': 'Pending', 'collect': 'In Progress', 'revisit': ''},
    ],
    'SCH-02': [
      {'name': 'Arjun Nair', 'adm': 'ADM-2026-0104', 'cls': 'Class 6', 'sec': 'A', 'roll': '01', 'photo': 'Pending', 'data': 'Pending', 'sync': 'Pending', 'collect': 'Pending', 'revisit': ''},
      {'name': 'Diya Kulkarni', 'adm': 'ADM-2026-0112', 'cls': 'Class 6', 'sec': 'B', 'roll': '09', 'photo': 'Pending', 'data': 'Pending', 'sync': 'Pending', 'collect': 'Pending', 'revisit': ''},
      {'name': 'Farhan Shaikh', 'adm': 'ADM-2026-0127', 'cls': 'Class 7', 'sec': 'A', 'roll': '14', 'photo': 'Pending', 'data': 'Pending', 'sync': 'Pending', 'collect': 'Pending', 'revisit': ''},
      {'name': 'Nisha Verma', 'adm': 'ADM-2026-0131', 'cls': 'Class 8', 'sec': 'A', 'roll': '06', 'photo': 'Pending', 'data': 'Pending', 'sync': 'Pending', 'collect': 'Pending', 'revisit': ''},
    ],
    'SCH-03': [
      {'name': 'Aditya Desai', 'adm': 'ADM-2025-0201', 'cls': 'Class 11', 'sec': 'A', 'roll': '02', 'photo': 'Captured', 'data': 'Complete', 'sync': 'Synced', 'collect': 'Completed', 'revisit': ''},
      {'name': 'Prisha Agarwal', 'adm': 'ADM-2025-0218', 'cls': 'Class 11', 'sec': 'B', 'roll': '12', 'photo': 'Captured', 'data': 'Complete', 'sync': 'Synced', 'collect': 'Completed', 'revisit': ''},
      {'name': 'Sameer Khan', 'adm': 'ADM-2025-0224', 'cls': 'Class 12', 'sec': 'A', 'roll': '21', 'photo': 'Captured', 'data': 'Complete', 'sync': 'Synced', 'collect': 'Completed', 'revisit': ''},
    ],
  };

  // ---- Notifications (V_notifications) — SAMPLE for home/more previews ----
  // The dedicated Notifications screen loads LIVE from `GET /notifications`;
  // these rows back the home preview + the "N alerts" count on the More hub.
  static const List<Map<String, dynamic>> notifications = [
    {'icon': 'school', 'tone': 'info', 'cat': 'New school assignment', 'title': 'School assigned', 'body': "You are assigned to St. Xavier's High School (SXHS-3308) for ID Card · Batch 1.", 'time': 'Today · 08:12', 'unread': true},
    {'icon': 'calendar', 'tone': '', 'cat': 'Collection deadline', 'title': 'Deadline approaching', 'body': 'Green Valley Batch 3 deadline is 30 Nov — 17 students still pending.', 'time': 'Today · 07:40', 'unread': true},
    {'icon': 'report', 'tone': 'err', 'cat': 'Correction required', 'title': 'Data correction requested', 'body': 'ADM-2024-0923 (Meera Iyer): guardian mobile format invalid — edit and resubmit.', 'time': 'Yesterday · 16:20', 'unread': true},
    {'icon': 'refresh', 'tone': 'err', 'cat': 'Sync failed', 'title': 'Sync failed', 'body': '3 records could not be synced — will retry automatically when online.', 'time': 'Yesterday · 15:02', 'unread': true},
    {'icon': 'check', 'tone': '', 'cat': 'Project completed', 'title': 'Project completed', 'body': 'Sunrise International Batch 1 submitted and completed.', 'time': 'Tue · 10:30', 'unread': false},
    {'icon': 'schedule', 'tone': 'info', 'cat': 'Collection reminder', 'title': 'Reminder', 'body': 'Green Valley — 17 pending students. Plan today’s visit.', 'time': 'Mon · 18:05', 'unread': false},
    {'icon': 'alert', 'tone': '', 'cat': 'Assignment removed', 'title': 'Assignment removed', 'body': 'Green Valley Batch 2 was reassigned — not part of your scope now.', 'time': 'Sun · 12:40', 'unread': false},
    {'icon': 'verified', 'tone': '', 'cat': 'Project completed', 'title': 'Batch submitted', 'body': 'Green Valley Batch 1 of 2 delivered for proof review.', 'time': 'Sat · 09:15', 'unread': false},
  ];

  /// Unread count derived from the sample notifications (V_unread()).
  static int get unreadCount =>
      notifications.where((n) => n['unread'] == true).length;

  // ---- Social / Recognition (V_SOCIAL_CARDS · C28-safe) ----
  // Cards carry ONLY name + role + achievement — never ID, income, fee, contact.
  static const String socialGrad = 'linear-gradient(150deg,#0f766e,#134e4a)';
  static const List<Map<String, String>> socialCards = [
    {'emoji': '📋', 'title': 'Data-Complete Batch', 'who': name, 'sub': 'Green Valley · 25 of 25 records'},
    {'emoji': '⚡', 'title': 'Fastest Collection', 'who': name, 'sub': 'Sunrise Intl · 55 students · 6 days'},
    {'emoji': '📸', 'title': 'Photo-Quality Excellence', 'who': name, 'sub': '100% AI checks passed'},
    {'emoji': '✅', 'title': '100% Verification', 'who': name, 'sub': 'Green Valley Batch 3'},
    {'emoji': '🔁', 'title': 'Zero-Rework Batch', 'who': name, 'sub': 'No correction requests'},
    {'emoji': '🏫', 'title': 'Campus Hero', 'who': name, 'sub': '3 campuses covered'},
    {'emoji': '🏃', 'title': 'Field Marathon', 'who': name, 'sub': '138 students · one week'},
    {'emoji': '🛡️', 'title': 'Data Guardian', 'who': name, 'sub': 'C28 privacy upheld · zero exposure'},
  ];

  static const List<String> socialAvGrads = [
    'linear-gradient(135deg,#667eea,#764ba2)', 'linear-gradient(135deg,#f093fb,#f5576c)',
    'linear-gradient(135deg,#4facfe,#00f2fe)', 'linear-gradient(135deg,#43e97b,#38f9d7)',
    'linear-gradient(135deg,#fa709a,#fee140)', 'linear-gradient(135deg,#a18cd1,#fbc2eb)',
    'linear-gradient(135deg,#ff9a56,#ff6a88)', 'linear-gradient(135deg,#30cfd0,#330867)',
  ];

  /// Deterministic avatar gradient index from a name (V_socAvGrad).
  static int socialAvIndex(String n) {
    var h = 0;
    for (var i = 0; i < n.length; i++) {
      h = (h * 31 + n.codeUnitAt(i)) & 0x7fffffff;
    }
    return h % socialAvGrads.length;
  }

  /// Initials from a name (V_socInitials).
  static String initials(String n) {
    final parts = n.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    if (parts.isEmpty) return '?';
    final first = parts.first[0];
    final second = parts.length > 1 ? parts.last[0] : '';
    return (first + second).toUpperCase();
  }

  // ---- ID-card print journey (VID_STAGES) ----
  // 8 stages; the vendor advances ONLY the print + dispatch portion (indices 4-6).
  static const List<Map<String, String>> stages = [
    {'id': 'received', 'short': 'Data', 'label': 'Data Received', 'by': 'School'},
    {'id': 'edited', 'short': 'Edited', 'label': 'Profile Edited', 'by': 'School'},
    {'id': 'photo', 'short': 'Photo', 'label': 'Photo Added', 'by': 'School'},
    {'id': 'sent', 'short': 'Sent', 'label': 'Sent for Print', 'by': 'School'},
    {'id': 'printing', 'short': 'Printing', 'label': 'Printing Started', 'by': 'Vendor'},
    {'id': 'dispatched', 'short': 'Dispatched', 'label': 'Dispatched by Vendor', 'by': 'Vendor'},
    {'id': 'delivered', 'short': 'Delivered', 'label': 'Delivered by Vendor', 'by': 'Vendor'},
    {'id': 'school', 'short': 'Received', 'label': 'Received at School', 'by': 'School'},
  ];

  /// Stage ids this role may advance (VID_VENDOR_STAGES).
  static const List<String> vendorStageIds = ['printing', 'dispatched', 'delivered'];

  static const List<String> stageAtKeys = [
    'receivedAt', 'editedAt', 'photoAt', 'sentAt',
    'printingAt', 'dispatchedAt', 'deliveredAt', 'schoolAt',
  ];

  /// Print-job seed (VID_seedJobs). The `stage` is 1-based into [stages].
  static const List<Map<String, dynamic>> jobs = [
    {
      'id': 'PJ-26-018', 'name': 'Aarav Sharma', 'adm': 'ADM-2024-0871',
      'cls': 'Class 10', 'sec': 'A', 'stage': 5, 'batch': 'Batch 3', 'cards': 2,
      'receivedAt': '18-NOV-2026 09:00', 'editedAt': '19-NOV-2026 11:20',
      'photoAt': '20-NOV-2026 10:05', 'sentAt': '21-NOV-2026 09:12',
      'printingAt': '22-NOV-2026 08:08', 'dispatchedAt': null,
      'deliveredAt': null, 'courier': null, 'tracking': null,
      'events': [
        {'label': 'Data Received', 'when': '18-NOV-2026 09:00', 'by': 'School'},
        {'label': 'Profile Edited', 'when': '19-NOV-2026 11:20', 'by': 'School'},
        {'label': 'Photo Added', 'when': '20-NOV-2026 10:05', 'by': 'School'},
        {'label': 'Sent for Print', 'when': '21-NOV-2026 09:12', 'by': 'School', 'note': 'Batch 3 handoff'},
        {'label': 'Printing Started', 'when': '22-NOV-2026 08:08', 'by': 'Sunrise ID Studio'},
      ],
    },
    {
      'id': 'PJ-26-017', 'name': 'Sana Patel', 'adm': 'ADM-2024-0987',
      'cls': 'Class 8', 'sec': 'A', 'stage': 6, 'batch': 'Batch 3', 'cards': 1,
      'receivedAt': '17-NOV-2026 09:00', 'editedAt': '18-NOV-2026 10:40',
      'photoAt': '18-NOV-2026 15:05', 'sentAt': '19-NOV-2026 09:05',
      'printingAt': '20-NOV-2026 08:08', 'dispatchedAt': '22-NOV-2026 14:10',
      'deliveredAt': null, 'courier': 'Blue Dart', 'tracking': 'BD-77120945',
      'events': [
        {'label': 'Data Received', 'when': '17-NOV-2026 09:00', 'by': 'School'},
        {'label': 'Profile Edited', 'when': '18-NOV-2026 10:40', 'by': 'School'},
        {'label': 'Photo Added', 'when': '18-NOV-2026 15:05', 'by': 'School'},
        {'label': 'Sent for Print', 'when': '19-NOV-2026 09:05', 'by': 'School', 'note': 'Batch 3 handoff'},
        {'label': 'Printing Started', 'when': '20-NOV-2026 08:08', 'by': 'Sunrise ID Studio'},
        {'label': 'Dispatched by Vendor', 'when': '22-NOV-2026 14:10', 'by': 'Sunrise ID Studio', 'note': 'Blue Dart BD-77120945'},
      ],
    },
    {
      'id': 'PJ-26-015', 'name': 'Ananya Rao', 'adm': 'ADM-2025-0142',
      'cls': 'Class 7', 'sec': 'A', 'stage': 7, 'batch': 'Batch 3', 'cards': 1,
      'receivedAt': '15-NOV-2026 09:00', 'editedAt': '15-NOV-2026 17:20',
      'photoAt': '16-NOV-2026 10:05', 'sentAt': '17-NOV-2026 09:05',
      'printingAt': '18-NOV-2026 08:08', 'dispatchedAt': '20-NOV-2026 14:10',
      'deliveredAt': '22-NOV-2026 11:25', 'courier': 'Blue Dart', 'tracking': 'BD-77119022',
      'events': [
        {'label': 'Data Received', 'when': '15-NOV-2026 09:00', 'by': 'School'},
        {'label': 'Profile Edited', 'when': '15-NOV-2026 17:20', 'by': 'School'},
        {'label': 'Photo Added', 'when': '16-NOV-2026 10:05', 'by': 'School'},
        {'label': 'Sent for Print', 'when': '17-NOV-2026 09:05', 'by': 'School', 'note': 'Batch 3 handoff'},
        {'label': 'Printing Started', 'when': '18-NOV-2026 08:08', 'by': 'Sunrise ID Studio'},
        {'label': 'Dispatched by Vendor', 'when': '20-NOV-2026 14:10', 'by': 'Sunrise ID Studio', 'note': 'Blue Dart BD-77119022'},
        {'label': 'Delivered by Vendor', 'when': '22-NOV-2026 11:25', 'by': 'Sunrise ID Studio', 'note': 'Signed at school gate'},
      ],
    },
    {
      'id': 'PJ-26-011', 'name': 'Ishita Singh', 'adm': 'ADM-2023-0648',
      'cls': 'Class 12', 'sec': 'B', 'stage': 4, 'batch': 'Batch 3', 'cards': 1,
      'receivedAt': '21-NOV-2026 09:00', 'editedAt': '21-NOV-2026 12:00',
      'photoAt': '22-NOV-2026 09:30', 'sentAt': '22-NOV-2026 16:45',
      'printingAt': null, 'dispatchedAt': null, 'deliveredAt': null,
      'courier': null, 'tracking': null,
      'events': [
        {'label': 'Data Received', 'when': '21-NOV-2026 09:00', 'by': 'School'},
        {'label': 'Profile Edited', 'when': '21-NOV-2026 12:00', 'by': 'School'},
        {'label': 'Photo Added', 'when': '22-NOV-2026 09:30', 'by': 'School'},
        {'label': 'Sent for Print', 'when': '22-NOV-2026 16:45', 'by': 'School', 'note': 'Batch 3 handoff'},
      ],
    },
  ];

  /// Print-job buckets derived from the seed jobs (V_screenPrintJobs buckets).
  static Map<String, int> jobBuckets() {
    var production = 0, dispatch = 0, transit = 0, delivered = 0;
    for (final j in jobs) {
      final st = j['stage'] as int;
      if (st == 4) {
        production++;
      } else if (st == 5) {
        dispatch++;
      } else if (st == 6) {
        transit++;
      } else if (st >= 7) {
        delivered++;
      }
    }
    return {
      'production': production,
      'dispatch': dispatch,
      'transit': transit,
      'delivered': delivered,
    };
  }

  /// Stage progress label "stage/total · pct%" (VID_prog).
  static String stageProgress(int stage) {
    final pct = ((stage / stages.length) * 100).round();
    return '$stage/${stages.length} · $pct%';
  }

  static Map<String, String> stageAt(int stage) =>
      stages[(stage - 1).clamp(0, stages.length - 1)];
}
