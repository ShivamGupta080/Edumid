import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_studio.dart';

/// PRINCIPAL PR3 — Design & Proof Studio wiring.
///
/// Every assertion is about a REAL route from
/// `backend/src/modules/school/school-design.controller.ts` (probed on :3100):
/// step navigation, the tenant-wide selection PUT, the Conflict badge with both
/// rules, the lock gate's 400 `LOCK_GATE_FAILED`, the proof-reading PDF route
/// and the variable-data preview (`GET /school/students/:id/card-payload`).
class _MockApi implements Api {
  _MockApi({
    this.designProjects = const [],
    this.designs = const [],
    this.selection = const [],
    this.alloc = const [],
    this.rules = const [],
    this.validation = const {},
    this.proofs = const [],
    this.changes = const [],
    this.history = const [],
    this.payload = const {},
    this.lockFailing,
    this.pdfError,
    this.pdfBytes,
  });

  List<dynamic> designProjects;
  List<dynamic> designs;
  List<dynamic> selection;
  List<dynamic> alloc;
  List<dynamic> rules;
  Map<String, dynamic> validation;
  List<dynamic> proofs;
  List<dynamic> changes;
  List<dynamic> history;
  Map<String, dynamic> payload;

  /// When set, POST …/lock answers 400 LOCK_GATE_FAILED with these keys.
  List<String>? lockFailing;

  /// When set, the proof-reading PDF route fails with this code.
  String? pdfError;
  Uint8List? pdfBytes;

  final List<Map<String, String>> selectionPuts = [];
  final List<Map<String, dynamic>> rulePosts = [];
  final List<String> ruleDeletes = [];
  final List<Map<String, dynamic>> pdfCalls = [];
  final List<String> signOffs = [];
  final List<Map<String, dynamic>> locks = [];
  final List<String> changePosts = [];
  final List<String> changeDecisions = [];
  final List<String> payloadCalls = [];
  final List<String> historyCalls = [];
  final List<String> allocCalls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) => Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolDesignProjects() async => designProjects;

  @override
  Future<List<dynamic>> schoolDesigns() async => designs;

  @override
  Future<List<dynamic>> schoolDesignSelection({String? projectId}) async => selection;

  @override
  Future<Map<String, dynamic>> setSchoolDesignSelection(
      {required String projectId, required String designId}) async {
    selectionPuts.add({'projectId': projectId, 'designId': designId});
    return <String, dynamic>{'project_id': projectId, 'design_id': designId};
  }

  @override
  Future<List<dynamic>> schoolDesignAllocation({String? cls, String? projectId}) async {
    allocCalls.add('${projectId ?? ''}|${cls ?? ''}');
    return alloc;
  }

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
    return <String, dynamic>{'id': 'rule-new'};
  }

  @override
  Future<bool> deleteDesignRule(String ruleId) async {
    ruleDeletes.add(ruleId);
    return true;
  }

  @override
  Future<Map<String, dynamic>> schoolFormFields(String tab) async =>
      <String, dynamic>{
        'id': tab,
        'fields': const [
          {'key': 'admno', 'label': 'Admission Number', 'show': true, 'required': true, 'locked': true},
          {'key': 'name', 'label': 'Full name', 'show': true, 'required': true, 'locked': false},
          {'key': 'cls', 'label': 'Class & section', 'show': true, 'required': true, 'locked': false},
          {
            'key': 'blood', 'label': 'Blood group', 'show': true,
            'required': false, 'locked': false, 'options': ['A+', 'B+'],
          },
        ],
        'custom': const [],
      };

  @override
  Future<Map<String, dynamic>> studentCardPayload(String studentId) async {
    payloadCalls.add(studentId);
    return payload;
  }

  @override
  Future<Map<String, dynamic>> validateDesignProject(String projectId) async =>
      validation;

  @override
  Future<Map<String, dynamic>> lockDesignProject(String projectId,
      {required bool source, required bool photos, required bool layout}) async {
    locks.add({'projectId': projectId, 'source': source, 'photos': photos, 'layout': layout});
    final failing = lockFailing;
    if (failing != null) {
      throw StudioApiException(
          statusCode: 400,
          code: 'LOCK_GATE_FAILED',
          message: 'Lock pre-conditions not met',
          failing: failing);
    }
    return <String, dynamic>{'project_id': projectId, 'locked': true, 'version': 1};
  }

  @override
  Future<List<dynamic>> schoolProofs() async => proofs;

  @override
  Future<Map<String, dynamic>> signOffProof(String proofId) async {
    signOffs.add(proofId);
    return <String, dynamic>{'id': proofId, 'status': 'approved'};
  }

  @override
  Future<Uint8List> proofReadingPdf(String projectId,
      {String? cls, bool teacher = false}) async {
    pdfCalls.add({'projectId': projectId, 'cls': cls ?? '', 'teacher': teacher});
    final err = pdfError;
    if (err != null) {
      throw StudioApiException(statusCode: 403, code: err, message: 'blocked');
    }
    return pdfBytes ?? Uint8List.fromList(List<int>.filled(19456, 37));
  }

  @override
  Future<List<dynamic>> schoolDesignChanges({String? projectId}) async => changes;

  @override
  Future<Map<String, dynamic>> raiseDesignChange(
      {required String projectId, String? designId, required String reason}) async {
    changePosts.add(reason);
    return <String, dynamic>{'id': 'cr-1', 'status': 'pending'};
  }

  @override
  Future<Map<String, dynamic>> decideDesignChange(String changeId, String decision,
      {String? note}) async {
    changeDecisions.add('$changeId:$decision');
    return <String, dynamic>{'id': changeId, 'status': decision};
  }

  @override
  Future<List<dynamic>> schoolDesignHistory({String? projectId}) async {
    historyCalls.add('${projectId ?? ''}');
    return history;
  }
}

const _project = {
  'id': 'p1',
  'name': 'Annual ID Cards',
  'scope': 'All campuses · Students',
  'designCount': 1,
  'status': 'draft',
  'due': null,
  'stat': '6 cards',
  'locked': false,
};

const _designs = [
  {'id': 'd1', 'name': 'Eco Green', 'cat': 'Standard', 'desc': 'Fresh green identity design', 'color': '#219b79'},
  {'id': 'd2', 'name': 'Classic Blue', 'cat': 'Standard', 'desc': 'Clean geometric school identity', 'color': '#315efb'},
];

/// A real-shaped `GET /school/students/:id/card-payload` body.
const _payload = {
  'entity': 'students',
  'studentId': 's1',
  'fields': [
    {'key': 'admno', 'label': 'Admission Number', 'value': 'DEMOADM003'},
    {'key': 'name', 'label': 'Full name', 'value': 'Kabir Singh'},
    {'key': 'cls', 'label': 'Class & section', 'value': 'Class 10-A'},
    {'key': 'rollNo', 'label': 'Roll No', 'value': 3},
    {'key': 'gender', 'label': 'Gender', 'value': 'Male'},
    {'key': 'blood', 'label': 'Blood group', 'value': null},
    {'key': 'photo', 'label': 'Photo', 'value': null},
    {'key': 'father', 'label': 'Father name', 'value': 'Ramesh Singh'},
    {'key': 'pphone', 'label': 'Parent phone', 'value': '9876500003'},
  ],
};

void main() {
  Future<void> pump(WidgetTester tester, Api api) async {
    tester.view.physicalSize = const Size(2600, 4200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: StudioScreen(api: api))));
    await tester.pumpAndSettle();
  }

  Future<void> tapStep(WidgetTester tester, String label) async {
    await tester.tap(find.widgetWithText(ChoiceChip, label));
    await tester.pumpAndSettle();
  }

  testWidgets('all 10 prototype steps navigate and load their own route',
      (tester) async {
    final api = _MockApi(
      designProjects: const [_project],
      designs: _designs,
      alloc: const [
        {
          'studentId': 's1', 'name': 'Kabir Singh', 'admno': 'DEMOADM003',
          'class': 'Class 10-A', 'designId': 'd1', 'designName': 'Eco Green',
          'source': 'Selection', 'conflictWith': const [],
        },
      ],
      payload: _payload,
      rules: const [],
    );
    await pump(tester, api);

    for (final label in [
      'Design library', 'Instances (W-06)', 'Assignments', 'Allocation',
      'Validation', 'Proofs', 'Approve & lock', 'Change requests', 'Version history',
    ]) {
      await tapStep(tester, label);
    }
    // The allocation + history reads really fired for the selected project.
    expect(api.allocCalls, isNotEmpty);
    expect(api.historyCalls.single, 'p1');
  });

  testWidgets('the selection PUT is tenant-wide and names the whole school',
      (tester) async {
    final api = _MockApi(
      designProjects: const [_project],
      designs: _designs,
      alloc: const [
        {
          'studentId': 's1', 'name': 'Kabir Singh', 'admno': 'DEMOADM003',
          'class': 'Class 10-A', 'designId': 'd1', 'designName': 'Eco Green',
          'source': 'Selection', 'conflictWith': const [],
        },
      ],
      payload: _payload,
    );
    await pump(tester, api);
    await tapStep(tester, 'Design library');

    await tester.tap(find.text('Select').first);
    await tester.pumpAndSettle();

    expect(api.selectionPuts.single, {'projectId': 'p1', 'designId': 'd1'});
    expect(find.textContaining('whole school (tenant)'), findsWidgets);
    // One selection per project, so the tile is now the selected one.
    expect(find.text('✓ Selected'), findsOneWidget);
  });

  testWidgets('a student matching two rules shows Conflict with BOTH rules',
      (tester) async {
    final api = _MockApi(
      designProjects: const [_project],
      designs: _designs,
      rules: const [
        {'id': 'r1', 'designId': 'd1', 'field': 'cls', 'op': 'in', 'values': ['10-A']},
        {'id': 'r2', 'designId': 'd2', 'field': 'gender', 'op': 'eq', 'values': ['Male']},
      ],
      alloc: const [
        {
          'studentId': 's1', 'name': 'Kabir Singh', 'admno': 'DEMOADM003',
          'class': 'Class 10-A', 'designId': null, 'designName': null,
          'source': 'Conflict', 'conflictWith': ['r1', 'r2'],
        },
        {
          'studentId': 's2', 'name': 'Aarav Sharma', 'admno': 'DEMOADM001',
          'class': 'Class 10-A', 'designId': null, 'designName': null,
          'source': 'Unassigned', 'conflictWith': const [],
        },
      ],
      payload: _payload,
    );
    await pump(tester, api);
    await tapStep(tester, 'Allocation');

    expect(find.text('Conflict'), findsOneWidget);
    expect(find.text('Unassigned'), findsWidgets);
    expect(find.text('Multiple designs'), findsOneWidget);
    // Both conflicting rules are listed, never silently prioritized.
    expect(find.textContaining('cls Is one of 10-A'), findsOneWidget);
    expect(find.textContaining('gender Is equal to Male'), findsOneWidget);
    expect(find.text('1'), findsWidgets); // rule-matched stat
  });

  testWidgets('a 400 LOCK_GATE_FAILED highlights exactly the failing keys',
      (tester) async {
    final api = _MockApi(
      designProjects: const [_project],
      designs: _designs,
      payload: _payload,
      validation: const {
        'projectId': 'p1',
        'checks': [
          {'key': 'no-default-design', 'label': 'At least one design selected for the project', 'pass': true, 'detail': ''},
          {'key': 'no-conflicts', 'label': 'No student allocation conflicts', 'pass': true, 'detail': '0 conflicts'},
        ],
        'allPass': true,
      },
      lockFailing: const ['no-conflicts', 'confirm.photos'],
    );
    await pump(tester, api);
    await tapStep(tester, 'Approve & lock');

    // All three Principal confirmations + the real POST.
    for (final label in [
      'I confirm source data & Form Settings are correct.',
      'I confirm student photos are present & suitable.',
      'I confirm front/back layout & mapped fields.',
    ]) {
      await tester.tap(find.text(label));
      await tester.pumpAndSettle();
    }
    await tester.tap(find.text('Approve & lock project proof'));
    await tester.pumpAndSettle();

    expect(api.locks.single, {
      'projectId': 'p1', 'source': true, 'photos': true, 'layout': true,
    });
    expect(find.textContaining('Lock gate rejected by the server'), findsOneWidget);
    expect(find.textContaining('LOCK_GATE_FAILED'), findsOneWidget);
    // The failing check and the failing confirmation are both flagged.
    expect(find.text('Failed'), findsOneWidget);
    expect(find.text('Required'), findsOneWidget);
  });

  testWidgets('the proof-reading PDF is fetched per class and a refusal is honest',
      (tester) async {
    final api = _MockApi(
      designProjects: const [_project],
      designs: _designs,
      payload: _payload,
      alloc: const [
        {
          'studentId': 's1', 'name': 'Kabir Singh', 'admno': 'DEMOADM003',
          'class': 'Class 10-A', 'designId': 'd1', 'designName': 'Eco Green',
          'source': 'Selection', 'conflictWith': const [],
        },
      ],
    );
    await pump(tester, api);
    await tapStep(tester, 'Proofs');

    await tester.tap(find.text('Class 10-A'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Download proof reading PDF'));
    await tester.pumpAndSettle();

    expect(api.pdfCalls.single, {
      'projectId': 'p1', 'cls': 'Class 10-A', 'teacher': false,
    });
    // The bytes were real; the VM build has no viewer, so the app says so.
    expect(find.textContaining('PDF fetched (19.0 KB)'), findsOneWidget);

    // A class outside the caller's scope is an honest error, never a fake PDF.
    api.pdfError = 'CLASS_SCOPE';
    await tester.tap(find.text('Download proof reading PDF'));
    await tester.pumpAndSettle();
    expect(find.textContaining('not in your scope'), findsOneWidget);
  });

  test('the PDF route is the real school + teacher route', () {
    final api = Api(baseUrl: 'http://127.0.0.1:3100/api/v1');
    expect(api.proofReadingPdfUrl('p1'),
        'http://127.0.0.1:3100/api/v1/school/proof-reading/p1/pdf');
    expect(api.proofReadingPdfUrl('p1', cls: 'Class 10-A'),
        'http://127.0.0.1:3100/api/v1/school/proof-reading/p1/pdf?class=Class%2010-A');
    expect(api.proofReadingPdfUrl('p1', cls: '10-A', teacher: true),
        'http://127.0.0.1:3100/api/v1/teacher/proof-reading/p1/pdf?class=10-A');
  });

  testWidgets('the live preview renders real values, — and PHOTO MISSING',
      (tester) async {
    final api = _MockApi(
      designProjects: const [_project],
      designs: _designs,
      alloc: const [
        {
          'studentId': 's1', 'name': 'Kabir Singh', 'admno': 'DEMOADM003',
          'class': 'Class 10-A', 'designId': 'd1', 'designName': 'Eco Green',
          'source': 'Selection', 'conflictWith': const [],
        },
      ],
      payload: _payload,
    );
    await pump(tester, api);
    await tapStep(tester, 'Design library');

    expect(api.payloadCalls, ['s1'], reason: 'a REAL student of this roster');
    expect(find.text('Live card preview'), findsOneWidget);
    expect(find.text('Kabir Singh'), findsWidgets);
    expect(find.text('DEMOADM003'), findsWidgets);
    expect(find.text('Class 10-A'), findsWidgets);
    expect(find.text('PHOTO MISSING'), findsWidgets);
    // The null blood group renders an honest dash, never a sample value.
    expect(find.text('—'), findsWidgets);

    // Parent card = the guardian fields of the same real payload.
    await tester.tap(find.text('Parent card'));
    await tester.pumpAndSettle();
    expect(find.text('Ramesh Singh'), findsWidgets);
    expect(find.text('9876500003'), findsWidgets);
  });

  testWidgets('saving an assignment posts the real single-field rule',
      (tester) async {
    final api = _MockApi(
      designProjects: const [_project],
      designs: _designs,
      selection: const [
        {'projectId': 'p1', 'designId': 'd1', 'designName': 'Eco Green'},
      ],
      payload: _payload,
      alloc: const [
        {
          'studentId': 's1', 'name': 'Kabir Singh', 'admno': 'DEMOADM003',
          'class': 'Class 10-A', 'designId': 'd1', 'designName': 'Eco Green',
          'source': 'Selection', 'conflictWith': const [],
        },
      ],
    );
    await pump(tester, api);
    await tapStep(tester, 'Assignments');

    // Field dropdown is the Form Settings document; pick Class & section.
    await tester.tap(find.byKey(const Key('rule-field')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Class & section').last);
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('rule-value-input')), '10-A');
    await tester.tap(find.text('Add'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Save assignment'));
    await tester.pumpAndSettle();

    expect(api.rulePosts.single, {
      'projectId': 'p1',
      'designId': 'd1',
      'field': 'cls',
      'op': 'in',
      'values': ['10-A'],
    });
  });

  testWidgets('change requests are raised and decided through the real routes',
      (tester) async {
    final api = _MockApi(
      designProjects: const [_project],
      designs: _designs,
      payload: _payload,
      changes: const [
        {
          'id': 'cr-1', 'project_id': 'p1', 'reason': 'Request different layout for 10-A students',
          'status': 'approve', 'decision_note': 'approved layout', 'created_by': 'Demo Principal',
          'created_at': '2026-12-19T21:17:47.815Z',
        },
        {
          'id': 'cr-2', 'project_id': 'p1', 'reason': 'Switch design to Classic Blue variant',
          'status': 'pending', 'decision_note': null, 'created_by': 'Demo Principal',
          'created_at': '2026-12-19T21:04:08.537Z',
        },
      ],
    );
    await pump(tester, api);
    await tapStep(tester, 'Change requests');

    // An already-decided request is not re-openable.
    expect(find.text('approve'), findsOneWidget);
    expect(find.text('pending'), findsOneWidget);
    // ('Approve' also labels the prototype's 8-step progress indicator.)
    expect(find.text('Approve'), findsWidgets);

    await tester.tap(find.text('Approve').last);
    await tester.pumpAndSettle();
    expect(api.changeDecisions.single, 'cr-2:approve');

    // Raising a new request posts the prototype's type + the reason.
    await tester.enterText(find.byKey(const Key('cr-reason')), 'Card text needs fixing');
    await tester.tap(find.text('Submit to Production Manager'));
    await tester.pumpAndSettle();
    expect(api.changePosts.single,
        'Design layout or artwork · Card text needs fixing');
  });
}
