import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_forms.dart';
import 'package:edumid_app/principal/principal_formsettings.dart';
import 'package:edumid_app/principal/principal_studio.dart';
import 'package:edumid_app/principal/principal_vorder.dart';

/// PRINCIPAL wave-5 (rows 19 / 36 / 37 / 38 / 3).
///
/// Same recorder-mock pattern as waves 1-4b: a stub `implements Api` returns
/// exactly what each screen needs and records the writes. The assertions are
/// about REAL effects — a Form Settings toggle persisted to FormSettingsStore and
/// honoured by the Add forms, the AUTO admission number left to the server, the
/// extra (not-persisted) fields travelling as profile/customFields extras, the
/// staff login account fields the backend requires, and the studio's proofs step
/// reading GET /school/proofs + signing off through the real POST.
class _MockApi implements Api {
  _MockApi({
    this.classes = const [],
    this.projects = const [],
    this.proofs = const [],
    this.stages = const {},
    this.designProjects = const [],
    this.designs = const [],
    this.selection = const [],
    this.alloc = const [],
    this.rules = const [],
    this.validation = const {},
  });

  List<dynamic> classes;
  List<dynamic> projects;
  List<dynamic> proofs;

  /// PR3 Design & Proof Studio (school-design.controller.ts routes).
  List<dynamic> designProjects;
  List<dynamic> designs;
  List<dynamic> selection;
  List<dynamic> alloc;
  List<dynamic> rules;
  Map<String, dynamic> validation;

  /// PUT /school/design-selection recorder.
  final List<Map<String, String>> selectionPuts = [];
  final List<Map<String, dynamic>> rulePosts = [];

  @override
  Future<List<dynamic>> schoolDesignProjects() async => designProjects;

  @override
  Future<List<dynamic>> schoolDesigns() async => designs;

  @override
  Future<List<dynamic>> schoolDesignSelection({String? projectId}) async =>
      selection;

  @override
  Future<Map<String, dynamic>> setSchoolDesignSelection(
      {required String projectId, required String designId}) async {
    selectionPuts.add({'projectId': projectId, 'designId': designId});
    return <String, dynamic>{'project_id': projectId, 'design_id': designId};
  }

  @override
  Future<List<dynamic>> schoolDesignAllocation({String? cls, String? projectId}) async =>
      alloc;

  @override
  Future<List<dynamic>> schoolDesignRules(String projectId) async => rules;

  @override
  Future<Map<String, dynamic>> createDesignRule({
    required String projectId,
    required String designId,
    required String field,
    required String op,
    List<String> values = const [],
  }) async {
    rulePosts.add({
      'projectId': projectId,
      'designId': designId,
      'field': field,
      'op': op,
      'values': values,
    });
    return <String, dynamic>{'id': 'r-new'};
  }

  @override
  Future<Map<String, dynamic>> validateDesignProject(String projectId) async =>
      validation;

  final List<Map<String, dynamic>> studentBodies = [];
  final List<Map<String, dynamic>> teacherBodies = [];
  final List<Map<String, dynamic>> staffBodies = [];
  final List<String> signedOff = [];

  /// Form Settings server document (row 19): GET /forms → row id,
  /// PUT /school/forms/:id / POST /forms recorders.
  List<dynamic> formRows = const [];
  final List<Map<String, dynamic>> formSaves = [];
  Map<String, dynamic>? lastCreatedForm;

  @override
  dynamic noSuchMethod(Invocation invocation) => Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> forms() async => formRows;

  @override
  Future<Map<String, dynamic>> schoolFormSettings(String id) async =>
      <String, dynamic>{'id': id, 'settings': const <String, dynamic>{}};

  @override
  Future<Map<String, dynamic>> saveSchoolFormSettings(
      String id, Map<String, dynamic> settings) async {
    formSaves.add(<String, dynamic>{'id': id, 'settings': settings});
    return <String, dynamic>{
      'data': <String, dynamic>{'id': id, 'settings': settings},
    };
  }

  /// OWNER RULING (PR5 R3): the Form Settings screen and the Add/Edit forms are
  /// SERVER-FIRST — they read `GET /school/forms/:tab` (the FLAT per-entity
  /// document), not the device copy. This mock serves the device document the
  /// test saved (via FormSettingsStore.save) as that flat projection, with the
  /// real campus row id from `formRows` so the FormsetScreen PUTs to it.
  @override
  Future<Map<String, dynamic>> schoolFormFields(String tab) async {
    final fs = await FormSettingsStore.load();
    final id =
        formRows.isNotEmpty ? '${(formRows.first as Map)['id'] ?? ''}' : '';
    final (List<FsField> fields, List<FsCustom> customs) = switch (tab) {
      'teachers' => (fs.teacher, fs.customTeacher),
      'staff' => (fs.staff, fs.customStaff),
      _ => (fs.student, fs.customStudent),
    };
    return <String, dynamic>{
      'id': id,
      'admissionMode': fs.admn,
      'fields': [
        for (final f in fields)
          {
            'key': f.k,
            'label': f.label,
            'show': f.on,
            'required': f.req,
            'locked': f.lock,
          },
      ],
      'custom': [
        for (final c in customs)
          {
            'id': c.id,
            'label': c.label,
            'type': c.type,
            'options': c.options,
            'show': c.on,
            'required': c.req,
          },
      ],
    };
  }

  @override
  Future<Map<String, dynamic>> createSchoolForms(
      Map<String, dynamic> settings) async {
    lastCreatedForm = settings;
    return <String, dynamic>{
      'data': <String, dynamic>{'id': 'fs-1', 'settings': settings},
    };
  }

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => classes;

  @override
  Future<List<dynamic>> schoolProjects() async => projects;

  @override
  Future<List<dynamic>> schoolProofs() async => proofs;

  /// BW2 `GET /school/projects/:id/stages` envelope (row 3 studio steps).
  Map<String, dynamic> stages;
  final List<String> stageCalls = [];

  @override
  Future<Map<String, dynamic>> projectStages(String projectId) async {
    stageCalls.add(projectId);
    return stages.isEmpty
        ? {'stages': const [], '_meta': const {}}
        : stages;
  }

  @override
  Future<Map<String, dynamic>> signOffProof(String proofId) async {
    signedOff.add(proofId);
    return <String, dynamic>{'id': proofId, 'status': 'approved'};
  }

  @override
  Future<Map<String, dynamic>> createStudent(Map<String, dynamic> body) async {
    studentBodies.add(body);
    return <String, dynamic>{'admissionNo': 'ADM-2127', 'fullName': body['fullName']};
  }

  @override
  Future<Map<String, dynamic>> createTeacher(Map<String, dynamic> body) async {
    teacherBodies.add(body);
    return <String, dynamic>{'id': 't1'};
  }

  @override
  Future<Map<String, dynamic>> createStaff(Map<String, dynamic> body) async {
    staffBodies.add(body);
    return <String, dynamic>{'id': 's1'};
  }
}

FormSettings _doc({
  String admn = 'auto',
  List<FsField>? student,
  List<FsField>? teacher,
  List<FsField>? staff,
  List<FsCustom>? customStudent,
}) =>
    FormSettings(
      admn: admn,
      student: student ?? FormSettings.defaults().student,
      teacher: teacher ?? FormSettings.defaults().teacher,
      staff: staff ?? FormSettings.defaults().staff,
      customStudent: customStudent ?? [],
      customTeacher: [],
      customStaff: [],
    );

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  Future<void> pump(WidgetTester tester, Widget child, {Size size = const Size(1080, 2400)}) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  group('formset (row 19) — prototype layout + toggles persist', () {
    testWidgets('renders the prototype cards and a Show toggle persists (and clears Required)',
        (tester) async {
      final api = _MockApi();
      await FormSettingsStore.save(_doc(student: [
        FsField(k: 'admno', label: 'Admission Number', req: true, lock: true),
        FsField(k: 'name', label: 'Full name', req: true),
        FsField(k: 'gender', label: 'Gender', req: true),
      ]));
      await pump(tester, FormsetScreen(api: api));

      // Prototype header + tabs + admission-number card.
      expect(find.text('Form Settings'), findsOneWidget);
      expect(find.text('Students'), findsOneWidget);
      expect(find.text('Teachers'), findsOneWidget);
      expect(find.text('Staff'), findsOneWidget);
      expect(find.text('Admission Number'), findsWidgets);
      expect(find.text('primary key'), findsOneWidget);
      expect(find.text('Editable by Teacher?'), findsOneWidget);
      expect(find.text('Locked'), findsOneWidget);
      // The C24 key is always shown/required — no switches on that row.
      expect(find.text('Always required'), findsOneWidget);
      expect(find.text('Always shown'), findsOneWidget);
      // Count pill + custom-field empty state + PRS authority note.
      expect(find.text('3/3 shown'), findsOneWidget);
      expect(find.textContaining('No custom fields yet'), findsOneWidget);
      expect(find.text('PRS check'), findsOneWidget);
      // No dead "Preview form" button (the prototype has none).
      expect(find.text('Preview form'), findsNothing);

      // Switch order: [0] adm auto · name req/show · gender req/show.
      expect(find.byType(Switch), findsNWidgets(5));
      // Hide Gender → Show off, Required cleared, persisted immediately.
      await tester.tap(find.byType(Switch).at(4));
      await tester.pumpAndSettle();

      final saved = await FormSettingsStore.load();
      final gender = saved.student.firstWhere((f) => f.k == 'gender');
      expect(gender.on, isFalse, reason: 'Show toggle persisted to FormSettingsStore');
      expect(gender.req, isFalse, reason: 'hiding a field clears Required (prototype fs-on)');
      expect(find.text('2/3 shown'), findsOneWidget);

      // Admission number mode: default auto → one tap = manual, persisted.
      await tester.tap(find.byType(Switch).first);
      await tester.pumpAndSettle();
      expect((await FormSettingsStore.load()).admn, 'manual');
      expect(find.text('MANUAL'), findsOneWidget);
    });

    testWidgets('a saved campus document turns every toggle into a real PUT',
        (tester) async {
      final api = _MockApi()
        ..formRows = [
          {'id': 'fs-1', 'settings': const <String, dynamic>{}},
        ];
      await FormSettingsStore.save(_doc(student: [
        FsField(k: 'admno', label: 'Admission Number', req: true, lock: true),
        FsField(k: 'name', label: 'Full name', req: true),
        FsField(k: 'gender', label: 'Gender', req: true),
      ]));
      await pump(tester, FormsetScreen(api: api));

      // Hide Gender → the screen writes the school document, not only the device.
      await tester.tap(find.byType(Switch).at(4));
      await tester.pumpAndSettle();

      expect(api.formSaves, isNotEmpty,
          reason: 'PUT /school/forms/:id runs for the real campus row id');
      expect(api.formSaves.last['id'], 'fs-1');
      final saved = api.formSaves.last['settings'] as Map<String, dynamic>;
      expect(saved['admn'], 'auto');
      expect((saved['fields'] as Map)['student'], isA<List<dynamic>>());
      // Device copy still in step (offline fallback for the Add forms).
      final local = await FormSettingsStore.load();
      expect(local.student.firstWhere((f) => f.k == 'gender').on, isFalse);
    });
  });

  group('newstudent (row 36) — prototype form driven by Form Settings', () {
    testWidgets('AUTO admission number is the server\'s, boarding + custom fields render, '
        'extras travel as profile/customFields', (tester) async {
      final api = _MockApi();
      await FormSettingsStore.save(_doc(
        admn: 'auto',
        student: [
          FsField(k: 'admno', label: 'Admission Number', req: true, lock: true),
          FsField(k: 'name', label: 'Full name', req: true),
          FsField(k: 'dob', label: 'Date of birth', req: true),
          FsField(k: 'board', label: 'Boarding type'),
        ],
        customStudent: [
          FsCustom(id: 'cf1', label: 'Roll number', type: 'Text', req: true),
        ],
      ));
      await pump(tester, NewStudentScreen(api: api, onDone: () {}));

      // AUTO mode: no fabricated admission number on screen.
      expect(find.text('Allotted by the server on save (ADM-<next number>)'), findsOneWidget);
      expect(find.textContaining('ADM-21'), findsNothing);
      // Boarding (Day Scholar / Hostel) + the custom field are rendered.
      expect(find.text('Boarding type'), findsOneWidget);
      expect(find.text('Roll number *'), findsOneWidget);
      // BW2: the whole admission form is persisted — the old "the school API
      // drops these" claim is gone; the custom field rides in customFields
      // (asserted on the request body below).
      expect(find.textContaining('Not persisted yet'), findsNothing);
      expect(find.textContaining('drops them'), findsNothing);
      expect(find.text('Additional Details'), findsOneWidget);

      // name = TextField 0, DOB = TextField 1, custom field = TextField 2.
      await tester.enterText(find.byType(TextField).at(0), 'Rahul Sharma');
      await tester.enterText(find.byType(TextField).at(1), '12/03/2010');
      await tester.enterText(find.byType(TextField).at(2), 'R-14');
      await tester.tap(find.text('Save student'));
      await tester.pumpAndSettle();

      expect(api.studentBodies, hasLength(1));
      final body = api.studentBodies.single;
      expect(body.containsKey('admissionNo'), isFalse,
          reason: 'AUTO mode must let the server allot nextAdmissionNo');
      expect(body['fullName'], 'RAHUL SHARMA');
      expect(body['dob'], '12/03/2010');
      expect(body['customFields'], {'Roll number': 'R-14'});
      expect(body['profile'], isNull, reason: 'nothing extra was typed here');
    });

    testWidgets('MANUAL mode sends the typed admission number; missing DOB is an honest error',
        (tester) async {
      final api = _MockApi();
      await FormSettingsStore.save(_doc(
        admn: 'manual',
        student: [
          FsField(k: 'admno', label: 'Admission Number', req: true, lock: true),
          FsField(k: 'name', label: 'Full name', req: true),
          FsField(k: 'dob', label: 'Date of birth'),
        ],
      ));
      await pump(tester, NewStudentScreen(api: api, onDone: () {}));

      // admno = TextField 0 (manual), name = 1, dob = 2.
      await tester.enterText(find.byType(TextField).at(0), 'SR-77');
      await tester.enterText(find.byType(TextField).at(1), 'Meera Iyer');
      await tester.tap(find.text('Save student'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Date of birth is required'), findsOneWidget);
      expect(api.studentBodies, isEmpty, reason: 'no request on a validation failure');

      await tester.enterText(find.byType(TextField).at(2), '05/05/2011');
      await tester.tap(find.text('Save student'));
      await tester.pumpAndSettle();
      expect(api.studentBodies.single['admissionNo'], 'SR-77');
    });

    testWidgets('Multiple Entries keeps the form open ("Add & next")', (tester) async {
      final api = _MockApi();
      await FormSettingsStore.save(_doc(student: [
        FsField(k: 'admno', label: 'Admission Number', req: true, lock: true),
        FsField(k: 'name', label: 'Full name', req: true),
        FsField(k: 'dob', label: 'Date of birth', req: true),
      ]));
      var done = 0;
      await pump(tester, NewStudentScreen(api: api, onDone: () => done++));
      await tester.tap(find.text('Multiple Entries'));
      await tester.pumpAndSettle();
      expect(find.text('Add & next'), findsOneWidget);

      await tester.enterText(find.byType(TextField).at(0), 'Riya Nair');
      await tester.enterText(find.byType(TextField).at(1), '01/01/2012');
      await tester.tap(find.text('Add & next'));
      await tester.pumpAndSettle();

      expect(api.studentBodies, hasLength(1));
      expect(done, 0, reason: 'Add & next stays on the form');
      // Form cleared for the next entry.
      expect(find.text('Riya Nair'), findsNothing);
    });
  });

  group('newstaff / newteacher (rows 37/38) — login account the backend requires', () {
    testWidgets('staff form renders Email + sends email/phone/password to POST /school/staff',
        (tester) async {
      final api = _MockApi();
      await FormSettingsStore.save(_doc(staff: [
        FsField(k: 'staffid', label: 'Staff ID', req: true, lock: true),
        FsField(k: 'name', label: 'Full name', req: true),
        FsField(k: 'phone', label: 'Mobile number', req: true),
        FsField(k: 'email', label: 'Email', req: true),
        FsField(k: 'password', label: 'Password', req: true),
      ]));
      await pump(tester, NewMemberScreen(api: api, kind: 'staff', onDone: () {}));

      expect(find.text('Email *'), findsOneWidget);
      expect(find.text('Password *'), findsOneWidget);

      // Staff ID is a C24 locked key → rendered read-only (no TextField).
      // name = 0, phone = 1, email = 2, password = 3 (prefilled).
      expect(find.text('Allotted by the school record — locked in Form Settings (C24)'),
          findsOneWidget);
      await tester.enterText(find.byType(TextField).at(0), 'Arun Rao');
      await tester.enterText(find.byType(TextField).at(1), '9876543210');
      await tester.enterText(find.byType(TextField).at(2), 'arun@school.test');
      await tester.tap(find.text('Save staff member'));
      await tester.pumpAndSettle();

      expect(api.staffBodies, hasLength(1));
      final body = api.staffBodies.single;
      expect(body['fullName'], 'Arun Rao');
      expect(body['email'], 'arun@school.test');
      expect(body['phone'], '9876543210');
      expect(body['password'], 'Edumid@2026');
      // The school record allots the Staff ID — the form never types it.
      expect(body.containsKey('memberId'), isFalse);
    });

    testWidgets('teacher with Email hidden names the Form Settings toggle instead of a silent 400',
        (tester) async {
      final api = _MockApi();
      await FormSettingsStore.save(_doc(teacher: [
        FsField(k: 'empid', label: 'Employee ID', req: true, lock: true),
        FsField(k: 'name', label: 'Full name', req: true),
        FsField(k: 'phone', label: 'Mobile number', req: true),
        FsField(k: 'email', label: 'Email', on: false),
        FsField(k: 'password', label: 'Password', req: true),
      ]));
      await pump(tester, NewMemberScreen(api: api, kind: 'teacher', onDone: () {}));

      expect(find.text('Email'), findsNothing, reason: 'Show=off hides the field');
      // empid is locked (read-only): name 0, phone 1, password 2.
      await tester.enterText(find.byType(TextField).at(0), 'Sunita Nair');
      await tester.enterText(find.byType(TextField).at(1), '9812345678');
      await tester.tap(find.text('Save teacher'));
      await tester.pumpAndSettle();

      expect(find.textContaining('turn it on in Form Settings (Teachers tab)'), findsOneWidget);
      expect(api.teacherBodies, isEmpty);
    });

    testWidgets('custom fields on a member are sent as customFields extras', (tester) async {
      final api = _MockApi();
      await FormSettingsStore.save(FormSettings(
        admn: 'auto',
        student: FormSettings.defaults().student,
        teacher: [
          FsField(k: 'empid', label: 'Employee ID', req: true, lock: true),
          FsField(k: 'name', label: 'Full name', req: true),
          FsField(k: 'phone', label: 'Mobile number', req: true),
          FsField(k: 'email', label: 'Email', req: true),
          FsField(k: 'password', label: 'Password', req: true),
        ],
        staff: FormSettings.defaults().staff,
        customStudent: [],
        customTeacher: [FsCustom(id: 'ct1', label: 'Cabin number', type: 'Text')],
        customStaff: [],
      ));
      await pump(tester, NewMemberScreen(api: api, kind: 'teacher', onDone: () {}));

      // empid is a locked key (read-only): name 0, phone 1, email 2,
      // password 3, custom 4.
      await tester.enterText(find.byType(TextField).at(0), 'Kabir Khan');
      await tester.enterText(find.byType(TextField).at(1), '9812345678');
      await tester.enterText(find.byType(TextField).at(2), 'kabir@school.test');
      await tester.enterText(find.byType(TextField).at(4), 'B-12');
      await tester.tap(find.text('Save teacher'));
      await tester.pumpAndSettle();

      expect(api.teacherBodies.single['customFields'], {'Cabin number': 'B-12'});
      expect(find.text('Custom Fields'), findsOneWidget,
          reason: 'the prototype group that carries the custom field is rendered');
    });
  });

  group('studio (row 3) — real projects + real proofs', () {
    testWidgets('projects step is live and the step list is the prototype\'s', (tester) async {
      final api = _MockApi(designProjects: [
        {
          'id': 'p1', 'name': 'Annual ID Cards', 'scope': 'All campuses · Students',
          'designCount': 2, 'status': 'draft', 'due': null, 'stat': '6 cards',
          'locked': false,
        },
      ]);
      await pump(tester, StudioScreen(api: api), size: const Size(2600, 2400));

      expect(find.text('Design & Proof Studio'), findsOneWidget);
      expect(find.text('Draft'), findsWidgets);
      expect(find.text('Annual ID Cards'), findsOneWidget);
      expect(find.text('2 designs'), findsOneWidget);
      expect(find.text('All campuses · Students'), findsOneWidget);
      // Real volume from the payload + an honest dash for the absent due date.
      expect(find.text('Estimated volume · 6 cards'), findsOneWidget);
      expect(find.text('Due —'), findsOneWidget);
      // Prototype sub-nav labels.
      for (final label in ['Project', 'Design library', 'Instances (W-06)', 'Assignments',
        'Allocation', 'Validation', 'Proofs', 'Approve & lock', 'Change requests',
        'Version history']) {
        expect(find.text(label), findsWidgets, reason: 'step "$label" present');
      }
    });

    testWidgets('proofs step reads GET /school/proofs and signs off through the real POST',
        (tester) async {
      final api = _MockApi(
        designProjects: [
          {'id': 'p1', 'name': 'Annual ID Cards', 'designCount': 1, 'stat': '6 cards'},
        ],
        proofs: [
          {'id': 'pr-1', 'status': 'pending', 'version': 2, 'createdAt': '2026-12-17T09:00:00Z'},
          {'id': 'pr-2', 'status': 'approved', 'version': 1, 'createdAt': '2026-12-10T09:00:00Z'},
        ],
      );
      await pump(tester, StudioScreen(api: api), size: const Size(2600, 2400));

      await tester.tap(find.widgetWithText(ChoiceChip, 'Proofs'));
      await tester.pumpAndSettle();

      expect(find.text('Proof queue'), findsOneWidget);
      expect(find.text('2 total'), findsOneWidget);
      expect(find.text('1 pending'), findsOneWidget);
      // Student / design are not in the payload → honest dash, never a sample name.
      expect(find.text('Student'), findsWidgets);
      expect(find.text('Design'), findsWidgets);
      expect(find.text('—'), findsWidgets);
      expect(find.text('pending'), findsOneWidget);

      await tester.tap(find.text('Sign off & lock').first);
      await tester.pumpAndSettle();
      expect(api.signedOff, ['pr-1']);
    });

    testWidgets(
        'the designs step lists the real catalog and PUTs the tenant-wide selection',
        (tester) async {
      final api = _MockApi(
        designProjects: [
          {'id': 'p1', 'name': 'Annual ID Cards', 'designCount': 0, 'stat': '6 cards'},
        ],
        designs: [
          {
            'id': 'd1', 'name': 'Eco Green', 'cat': 'Standard',
            'desc': 'Fresh green identity design', 'color': '#219b79',
          },
          {
            'id': 'd2', 'name': 'Classic Blue', 'cat': 'Standard',
            'desc': 'Clean geometric school identity', 'color': '#315efb',
          },
        ],
      );
      await pump(tester, StudioScreen(api: api), size: const Size(2600, 2400));
      await tester.tap(find.widgetWithText(ChoiceChip, 'Design library'));
      await tester.pumpAndSettle();

      expect(find.text('Eco Green'), findsWidgets);
      expect(find.text('Classic Blue'), findsWidgets);
      // No default design — nothing is selected until the Principal picks one.
      expect(find.text('0 selected'), findsOneWidget);

      await tester.tap(find.text('Select').first);
      await tester.pumpAndSettle();
      expect(api.selectionPuts.single, {'projectId': 'p1', 'designId': 'd1'},
          reason: 'PUT /school/design-selection with the picked design');
      expect(find.textContaining('whole school (tenant)'), findsWidgets);
    });

    testWidgets('the approval step disables the lock until the gate is met',
        (tester) async {
      final api = _MockApi(
        designProjects: [
          {'id': 'p1', 'name': 'Annual ID Cards', 'designCount': 1, 'stat': '6 cards'},
        ],
        validation: {
          'projectId': 'p1',
          'checks': [
            {
              'key': 'no-default-design',
              'label': 'At least one design selected for the project',
              'pass': true,
              'detail': '',
            },
            {
              'key': 'no-conflicts',
              'label': 'No student allocation conflicts',
              'pass': false,
              'detail': '1 conflicts',
            },
          ],
          'allPass': false,
        },
      );
      await pump(tester, StudioScreen(api: api), size: const Size(2600, 2400));
      await tester.tap(find.widgetWithText(ChoiceChip, 'Approve & lock'));
      await tester.pumpAndSettle();

      expect(find.text('Pre-lock requirements'), findsOneWidget);
      expect(find.text('No student allocation conflicts'), findsOneWidget);
      expect(find.text('1 conflicts'), findsOneWidget,
          reason: 'the server detail is shown verbatim');
      expect(find.textContaining('Lock disabled — resolve first'), findsOneWidget);
      expect(find.textContaining('no-conflicts'), findsNothing,
          reason: 'the human label is shown, never the raw key');
    });
  });
}
