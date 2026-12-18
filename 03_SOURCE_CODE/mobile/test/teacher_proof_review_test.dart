import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_proof_review.dart';

/// Widget guards for the Teacher Phase-1 PROOF REVIEW screen (prototype §H).
///
/// Every state is driven by the REAL teacher contract through a hand-rolled
/// `implements Api` stub (no mocktail dep, same pattern as
/// teacher_live_wiring_test.dart):
///   • list   -> GET /teacher/proof-queue  (then GET /teacher/proofs/:id)
///   • detail -> GET /teacher/proofs/:id
///   • flag   -> POST /teacher/proofs/:id/flag
///   • correct-> POST /teacher/proofs/:id/correction
///
/// Asserted: live rows render, honest-empty (no sample student leak), a
/// class-scope-out proof is named instead of dropped, the flag dialog really
/// posts {reason, note} and the row status flips, and the correction dialog
/// really posts {student_id, field, new_value}.
class _ProofApi implements Api {
  List<dynamic> queue = [];
  final Map<String, Map<String, dynamic>> details = {};
  final List<String> calls = [];
  Map<String, dynamic>? flagBody;
  Map<String, dynamic>? correctionBody;
  bool failQueue = false;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> teacherProofQueue() async {
    calls.add('teacherProofQueue');
    if (failQueue) throw Exception('teacher/proof-queue 500');
    return queue;
  }

  @override
  Future<Map<String, dynamic>> teacherProof(String id) async {
    calls.add('teacherProof:$id');
    final d = details[id];
    if (d == null) throw Exception('teacher/proofs/$id 404 PROOF_NOT_FOUND');
    return d;
  }

  @override
  Future<Map<String, dynamic>> flagTeacherProof(String id,
      {required String reason, String? note}) async {
    calls.add('flag:$id');
    flagBody = {'reason': reason, 'note': note};
    return {'proofId': id, 'flagged': true, 'status': 'changes_requested'};
  }

  @override
  Future<Map<String, dynamic>> submitTeacherCorrection(
    String id, {
    required String field,
    required String newValue,
    String? oldValue,
    String? evidenceRef,
    String? studentId,
  }) async {
    calls.add('correct:$id');
    correctionBody = {
      'field': field,
      'new_value': newValue,
      'old_value': oldValue,
      'evidence_ref': evidenceRef,
      'student_id': studentId,
    };
    return {'id': 'corr-1', 'proofId': id, 'field': field, 'status': 'pending'};
  }
}

const _proofId = '11111111-2222-3333-4444-555555555555';

Map<String, dynamic> _detail({List<Map<String, dynamic>>? students}) => {
      'id': _proofId,
      'projectId': 'p-1',
      'version': 2,
      'status': 'sent',
      'updatedAt': '2026-12-18T10:00:00.000Z',
      'watermarkedPdfUrl': null,
      'project': {
        'id': 'p-1',
        'name': 'ID Cards 2026-27',
        'status': 'proof_ready',
        'productKind': 'id_card',
      },
      'class': {'id': 'c-1', 'name': '10-A'},
      'classes': [
        {'id': 'c-1', 'name': '10-A'}
      ],
      'students': students ??
          [
            {
              'id': 's-1',
              'admissionNo': 'ADM-1001',
              'fullName': 'Riya Sharma',
              'rollNo': 4,
              'dob': '2010-04-12',
              'bloodGroup': 'B+',
              'guardianName': 'Anil Sharma',
              'photo': {'url': null, 'approved': false},
            },
            {
              'id': 's-2',
              'admissionNo': 'ADM-1002',
              'fullName': 'Karan Mehta',
              'rollNo': 5,
              'dob': null,
              'bloodGroup': null,
              'guardianName': null,
              'photo': {'url': null, 'approved': false},
            },
          ],
      'flags': const [],
      'corrections': const [],
    };

Future<void> _pump(WidgetTester tester, Widget child) async {
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('list renders the LIVE queue row and opens the detail',
      (tester) async {
    final api = _ProofApi()
      ..queue = [
        {
          'id': _proofId,
          'projectId': 'p-1',
          'version': 2,
          'status': 'sent',
          'createdAt': '2026-12-18T09:00:00.000Z',
        }
      ]
      ..details[_proofId] = _detail();

    String? opened;
    await _pump(
      tester,
      TeacherProofListScreen(
        api: api,
        onOpenDetail: (id) => opened = id,
      ),
    );

    expect(api.calls, contains('teacherProofQueue'));
    expect(api.calls, contains('teacherProof:$_proofId'));
    expect(find.text('Proof Review'), findsWidgets);
    expect(find.text('1 pending'), findsOneWidget);
    expect(find.text('Riya Sharma \u00b7 Adm ADM-1001'), findsOneWidget);
    expect(find.text('Pending'), findsOneWidget);
    // Prototype card body: class in the header, the CR80 preview, and the
    // Photo / QR code / Data check row.
    expect(find.text('v2 \u00b7 10-A'), findsOneWidget);
    expect(find.byType(ProofIdCardPreview), findsOneWidget);
    expect(find.text('QR code'), findsOneWidget);
    expect(find.text('0/2'), findsOneWidget); // photos present
    expect(find.text('1/2'), findsOneWidget); // complete data rows

    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    expect(opened, _proofId);
  });

  testWidgets('honest empty: no proof -> no sample student, prototype copy',
      (tester) async {
    final api = _ProofApi();
    await _pump(tester, TeacherProofListScreen(api: api, onOpenDetail: (_) {}));

    expect(find.text('No proofs pending'), findsOneWidget);
    expect(find.textContaining('No in-flight proofs'), findsOneWidget);
    // The prototype's sample queue (Priya Verma / st4 / v2 card) must never
    // render — the screen is contract-backed, not TData-backed.
    expect(find.textContaining('Priya Verma'), findsNothing);
    expect(find.textContaining('Adm '), findsNothing);
    expect(find.text('Open'), findsNothing);
  });

  testWidgets('a class-scope-out proof is named, not dropped silently',
      (tester) async {
    final api = _ProofApi()
      ..queue = [
        {
          'id': '99999999-9999-9999-9999-999999999999',
          'version': 1,
          'status': 'sent',
          'createdAt': '2026-12-18T09:00:00.000Z',
        }
      ];
    // No detail -> teacherProof throws 404 PROOF_NOT_FOUND.
    await _pump(tester, TeacherProofListScreen(api: api, onOpenDetail: (_) {}));

    expect(
        find.textContaining('sit in classes that are not assigned to you'),
        findsOneWidget);
    expect(find.text('Outside your assigned classes'), findsOneWidget);
  });

  testWidgets('detail renders the ID-card fields and honest dashes',
      (tester) async {
    final api = _ProofApi()..details[_proofId] = _detail();
    await _pump(
        tester, TeacherProofDetailScreen(api: api, proofId: _proofId));

    expect(find.text('ID Cards 2026-27'), findsWidgets);
    expect(find.text('Riya Sharma'), findsWidgets);
    expect(find.text('ADM-1001'), findsWidgets);
    expect(find.text('2010-04-12'), findsWidgets);
    expect(find.text('B+'), findsWidgets);
    // Missing profile values render the em-dash, never a sample.
    expect(find.text('\u2014'), findsWidgets);
    expect(find.text('No flags raised on this proof yet.'), findsOneWidget);
    expect(find.text('No correction request on this proof\u2019s classes yet.'),
        findsOneWidget);
  });

  testWidgets('flag dialog posts {reason, note} and flips the row status',
      (tester) async {
    final api = _ProofApi()
      ..queue = [
        {'id': _proofId, 'version': 2, 'status': 'sent'}
      ]
      ..details[_proofId] = _detail();
    await _pump(tester, TeacherProofListScreen(api: api, onOpenDetail: (_) {}));

    await tester.tap(find.text('Flag issue'));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('proof-flag-dialog')), findsOneWidget);

    // Submit is disabled until a reason is chosen (no empty flag on the wire).
    final submit = tester.widget<TextButton>(
        find.byKey(const ValueKey('proof-flag-submit')));
    expect(submit.onPressed, isNull);

    await tester.tap(find.byKey(const ValueKey('proof-flag-reason-name-mismatch')));
    await tester.pumpAndSettle();
    await tester.enterText(
        find.byKey(const ValueKey('proof-flag-note')), 'Surname spelled wrong');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('proof-flag-submit')));
    await tester.pumpAndSettle();

    expect(api.calls, contains('flag:$_proofId'));
    expect(api.flagBody, {
      'reason': 'name-mismatch',
      'note': 'Surname spelled wrong',
    });
    // The row's status really updated from the POST response.
    expect(find.text('Changes requested'), findsOneWidget);
  });

  testWidgets('correction dialog posts the selected student + field + value',
      (tester) async {
    final api = _ProofApi()
      ..queue = [
        {'id': _proofId, 'version': 2, 'status': 'sent'}
      ]
      ..details[_proofId] = _detail();
    await _pump(tester, TeacherProofListScreen(api: api, onOpenDetail: (_) {}));

    await tester.tap(find.text('Request Correction'));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('proof-correct-dialog')), findsOneWidget);
    expect(find.text('On record: Riya Sharma'), findsOneWidget);

    await tester.enterText(
        find.byKey(const ValueKey('proof-correct-new')), 'Riya R. Sharma');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('proof-correct-submit')));
    await tester.pumpAndSettle();

    expect(api.calls, contains('correct:$_proofId'));
    expect(api.correctionBody?['student_id'], 's-1');
    expect(api.correctionBody?['field'], 'full_name');
    expect(api.correctionBody?['new_value'], 'Riya R. Sharma');
    expect(api.correctionBody?['old_value'], 'Riya Sharma');
  });
}
