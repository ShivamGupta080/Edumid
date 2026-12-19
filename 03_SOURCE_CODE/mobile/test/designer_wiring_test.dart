import 'dart:async';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/designer/designer_app.dart';
import 'package:edumid_app/vendor/vendor_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Wiring regression guards for the DESIGNER mobile screens now that the design
/// module is DESIGNER-scoped (backend 4d8e031 granted the `designer` role the
/// vendor-side design keys and `@RequireScope('vendor')` on the three READ
/// routes):
///
///   GET /api/designs          -> [Api.listDesigns]          (design.list)
///   GET /api/change-requests  -> [Api.listChangeRequests]   (design.change.list)
///   GET /api/batches          -> [Api.listBatches]          (design.batch.list)
///
/// These replaced the 13 static "Sample data — no designer-scoped endpoint"
/// [DemoBanner]s. Honesty rules asserted here (C28):
///   • real endpoint rows render VERBATIM (design name/version, batch_no /
///     card_count, change-request reason/status/raised_by);
///   • an empty list (or `{data:null}`) shows the HONEST empty state naming the
///     endpoint — never an invented row;
///   • the old "sample data" [DemoBanner]s are GONE on every screen;
///   • loading shows a spinner; a failed read shows PrError + Retry, and Retry
///     re-issues the read.
/// A hand-rolled `implements Api` stub (no mocktail, no network, no DB — same
/// pattern as vendor_read_wiring_test.dart) records the calls; every other Api
/// member resolves via noSuchMethod.
class _StubApi implements Api {
  _StubApi({
    this.designs,
    this.changeRequests,
    this.batches,
    this.throwOnDesigns = false,
    this.throwOnChangeRequests = false,
    this.throwOnBatches = false,
  });

  final List<Map<String, dynamic>>? designs;
  final List<Map<String, dynamic>>? changeRequests;
  final List<Map<String, dynamic>>? batches;
  bool throwOnDesigns;
  bool throwOnChangeRequests;
  bool throwOnBatches;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> listDesigns() async {
    calls.add('listDesigns');
    if (throwOnDesigns) throw Exception('network down');
    return designs ?? _realDesigns;
  }

  @override
  Future<List<dynamic>> listChangeRequests() async {
    calls.add('listChangeRequests');
    if (throwOnChangeRequests) throw Exception('network down');
    return changeRequests ?? _realChangeRequests;
  }

  @override
  Future<List<dynamic>> listBatches() async {
    calls.add('listBatches');
    if (throwOnBatches) throw Exception('network down');
    return batches ?? _realBatches;
  }

  // Mirrors DesignService.listDesigns() — real template + latest-revision row.
  static final List<Map<String, dynamic>> _realDesigns = [
    {
      'id': 'tpl-real-1',
      'name': 'Student ID Card · Class 6–8 Real',
      'product_kind': 'id_card',
      'version': 4,
      'approved_at': '2026-11-22T09:30:00Z',
      'design': <String, dynamic>{},
    },
  ];

  // Mirrors DesignService.listChangeRequests() — real post-lock change row.
  static final List<Map<String, dynamic>> _realChangeRequests = [
    {
      'id': 'cr-real-1',
      'proof_id': 'proof-real-1',
      'raised_by': 'Principal · Dr. S. Rao',
      'reason': 'School seal overlaps the QR — move it up 6 mm',
      'scope': 'Transfer Certificates',
      'status': 'raised',
      'decision_at': null,
      'new_proof_rev': null,
    },
  ];

  // Mirrors DesignService.listBatches() — real production-batch row.
  static final List<Map<String, dynamic>> _realBatches = [
    {
      'id': 'batch-real-1',
      'batch_no': 'BATCH-REAL-1001',
      'proof_id': 'proof-real-1',
      'sheet_count': 26,
      'card_count': 512,
      'status': 'created',
      'created_at': '2026-12-01T10:00:00Z',
      'released_at': null,
    },
  ];

  // ---- DS1 / DS2 (BW3) ----
  List<Map<String, dynamic>>? proofQueue;
  Map<String, dynamic>? profile;
  bool throwOnQueue = false;
  final List<String> reviews = []; // 'approve:proof-real-1' …
  final List<String> writes = []; // 'createBatch' / 'releaseBatch'

  @override
  Future<List<dynamic>> designerProofQueue() async {
    calls.add('designerProofQueue');
    if (throwOnQueue) throw Exception('queue down');
    return proofQueue ?? _realQueue;
  }

  @override
  Future<Map<String, dynamic>> designerReviewProof(String proofId,
      {required String decision, String? note}) async {
    reviews.add('$decision:$proofId');
    return {'proofId': proofId, 'decision': decision, 'status': 'locked'};
  }

  @override
  Future<Map<String, dynamic>> vendorProfile() async =>
      profile ?? {'data': _realProfile, 'meta': {}};

  @override
  Future<Map<String, dynamic>> createBatch({
    required String proofId,
    int? sheetCount,
    int? cardCount,
  }) async {
    writes.add('createBatch:$proofId');
    return {'id': 'batch-new-1', 'batch_no': 'BATCH-NEW-77'};
  }

  @override
  Future<Map<String, dynamic>> releaseBatch(String batchId) async {
    writes.add('releaseBatch:$batchId');
    return {'id': batchId, 'batch_no': 'BATCH-NEW-77', 'status': 'released'};
  }

  // Mirrors DesignService.designerProofQueue() — DS1 row shape.
  static final List<Map<String, dynamic>> _realQueue = [
    {
      'proofId': 'proof-real-1',
      'designName': 'Student ID Card · Class 6–8 Real',
      'schoolName': 'Edumid Demo Public School',
      'version': 3,
      'status': 'generated',
      'submittedAt': '2026-12-18T03:36:55.887Z',
      'slaDueAt': '2026-12-20T03:36:55.887Z',
    },
  ];

  // Mirrors GET /vendor/profile — user + vendor org.
  static final Map<String, dynamic> _realProfile = {
    'user': {
      'id': 'user-real-1',
      'full_name': 'Real Designer',
      'email': 'real.designer@vendor.example',
      'phone': '9800000001',
    },
    'vendor': {'name': 'Real Print Vendor', 'code': 'mID9001', 'kind': 'vendor'},
    'school': null,
    'personal_info': null,
  };
}

void main() {
  Widget host(Api api) => MaterialApp(
        locale: const Locale('en'),
        supportedLocales: const [Locale('en'), Locale('hi')],
        localizationsDelegates: const [
          DefaultWidgetsLocalizations.delegate,
          DefaultMaterialLocalizations.delegate,
        ],
        home: DesignerApp(api: api),
      );

  /// Set a phone-like surface BEFORE the first pump and drain layout-overflow
  /// exceptions from the fixed-aspect prototype screens — these tests assert on
  /// rendered text + API calls, not pixels.
  Future<void> pumpAndDrain(WidgetTester tester, {int frames = 3}) async {
    for (var i = 0; i < frames; i++) {
      await tester.pump(const Duration(milliseconds: 300));
      while (tester.takeException() != null) {}
    }
  }

  Future<void> boot(WidgetTester tester, Api api) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(api));
    await pumpAndDrain(tester);
  }

  Future<void> go(WidgetTester tester, String navLabel) async {
    await tester.tap(find.text(navLabel).last);
    await pumpAndDrain(tester);
  }

  // ── design.list (GET /api/designs) ─────────────────────────────────────────
  testWidgets('dashboard + queue call GET /api/designs and render the REAL '
      'design name verbatim', (tester) async {
    final api = _StubApi();
    await boot(tester, api);

    expect(api.calls, contains('listDesigns'),
        reason: 'the dashboard must load from GET /api/designs (design.list)');
    // Real design name renders on the dashboard "Due in 48 h" count card path
    // and the queue.
    await go(tester, 'Queue');
    expect(find.text('Student ID Card · Class 6–8 Real'), findsOneWidget,
        reason: 'the real design name must show on the work queue');
    // The sample project rows are GONE.
    expect(find.textContaining('PRJ-2401'), findsNothing,
        reason: 'sample project rows must not be fabricated');
    expect(find.textContaining('Student ID Cards · Class 6–8'), findsNothing,
        reason: 'sample project title must not be fabricated');
  });

  testWidgets('templates screen renders the REAL design + field count verbatim',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    await go(tester, 'Templates');

    expect(find.text('Student ID Card · Class 6–8 Real'), findsOneWidget,
        reason: 'the real design name must show in the template grid');
    // The prototype quick-card sub is `kind · N fields`; the design's own
    // `fields` map is the only source, so a design without one shows `—`.
    expect(find.textContaining('id_card · '), findsWidgets,
        reason: 'the real product kind must show');
    // Sample templates are GONE when live designs are present.
    expect(find.text('ID Card — Front/Back'), findsNothing,
        reason: 'sample template must not be fabricated');
    expect(find.text('Transfer Certificate'), findsNothing,
        reason: 'sample template must not be fabricated');
  });

  // ── design.batch.list (GET /api/batches) ───────────────────────────────────
  testWidgets('queue calls GET /api/batches and renders the REAL batch_no + '
      'card_count verbatim', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.calls, contains('listBatches'),
        reason: 'the shell must call GET /api/batches on launch');

    await go(tester, 'Queue');
    expect(find.text('BATCH-REAL-1001'), findsOneWidget,
        reason: 'the real batch_no must show');
    expect(find.textContaining('512 cards'), findsOneWidget,
        reason: 'the real card_count must show');
    expect(find.textContaining('created'), findsWidgets,
        reason: 'the real batch status must show');
  });

  // ── design.change.list (GET /api/change-requests) ──────────────────────────
  testWidgets('corrections screen calls GET /api/change-requests and renders '
      'the REAL reason + status + raised_by verbatim', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.calls, contains('listChangeRequests'),
        reason: 'the shell must call GET /api/change-requests on launch');

    await go(tester, 'More');
    await tester.tap(find.textContaining('Corrections').first);
    await pumpAndDrain(tester);

    expect(find.textContaining('School seal overlaps the QR'), findsOneWidget,
        reason: 'the real change-request reason must show');
    expect(find.textContaining('raised'), findsWidgets,
        reason: 'the real change-request status must show');
    expect(find.textContaining('Principal · Dr. S. Rao'), findsOneWidget,
        reason: 'the real raised_by must show');
    // Sample corrections are GONE.
    expect(find.textContaining('COR-118'), findsNothing,
        reason: 'sample correction must not be fabricated');
    expect(find.textContaining('Admission No. font too small'), findsNothing,
        reason: 'sample correction comment must not be fabricated');
  });

  // ── HONEST EMPTY (empty list / {data:null} -> []) ──────────────────────────
  testWidgets('an EMPTY design.list shows the HONEST empty state on the queue '
      'and invents NO project row', (tester) async {
    final api = _StubApi(
        designs: const [], changeRequests: const [], batches: const []);
    await boot(tester, api);
    await go(tester, 'Queue');

    expect(find.text('No projects'), findsOneWidget,
        reason: 'the honest empty state must name the empty queue');
    expect(find.textContaining('design.list'), findsOneWidget,
        reason: 'the exact endpoint must be named, never invented');
    // No sample / fabricated project rows.
    expect(find.textContaining('PRJ-'), findsNothing,
        reason: 'no sample project may be invented when the list is empty');
    expect(find.textContaining('Student ID Cards'), findsNothing);
  });

  testWidgets('an EMPTY change-request list shows the HONEST empty state on '
      'corrections and invents NO correction row', (tester) async {
    final api = _StubApi(
        designs: const [], changeRequests: const [], batches: const []);
    await boot(tester, api);
    await go(tester, 'More');
    await tester.tap(find.textContaining('Corrections').first);
    await pumpAndDrain(tester);

    expect(find.text('No change requests'), findsOneWidget);
    expect(find.textContaining('design.change.list'), findsOneWidget,
        reason: 'the exact endpoint must be named');
    expect(find.textContaining('COR-'), findsNothing,
        reason: 'no sample correction may be invented');
  });

  // ── LOADING (spinner) ──────────────────────────────────────────────────────
  testWidgets('shows a loading spinner while the designer reads are in flight',
      (tester) async {
    final api = _NeverApi();
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(api));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsWidgets,
        reason: 'a spinner must show while the designer reads are in flight');
    // Do NOT pumpAndSettle — the reads never complete by design.
  });

  // ── ERROR + RETRY ──────────────────────────────────────────────────────────
  testWidgets('a FAILED design read shows an error + Retry on the queue, and '
      'Retry re-issues the read', (tester) async {
    final api = _StubApi(throwOnDesigns: true);
    await boot(tester, api);
    await go(tester, 'Queue');

    expect(find.textContaining('Could not load'), findsOneWidget,
        reason: 'a failed design read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.textContaining('Student ID Card · Class 6–8 Real'),
        findsNothing, reason: 'no fabricated design on failure');

    // Retry re-issues the read (now succeeding).
    api.throwOnDesigns = false;
    await tester.tap(find.text('Retry'));
    await pumpAndDrain(tester);
    expect(find.text('Student ID Card · Class 6–8 Real'), findsOneWidget,
        reason: 'Retry must re-issue the design read and render real data');
    expect(api.calls.where((c) => c == 'listDesigns').length, greaterThan(1),
        reason: 'Retry must call the endpoint again');
  });

  testWidgets('a FAILED change-request read shows an error + Retry on '
      'corrections', (tester) async {
    final api = _StubApi(throwOnChangeRequests: true);
    await boot(tester, api);
    await go(tester, 'More');
    await tester.tap(find.textContaining('Corrections').first);
    await pumpAndDrain(tester);

    expect(find.textContaining('Could not load'), findsOneWidget,
        reason: 'a failed change-request read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.textContaining('School seal overlaps the QR'), findsNothing,
        reason: 'no fabricated change request on failure');
  });

  // ── the 13 sample-data DemoBanners are GONE on every navigable screen ──────
  testWidgets('no "sample data / no designer-scoped endpoint" DemoBanner '
      'remains on any designer screen', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(find.byType(DemoBanner), findsNothing,
        reason: 'all 13 sample-data DemoBanners must be replaced by real data');

    for (final nav in ['Queue', 'Templates', 'Proofs', 'More']) {
      await go(tester, nav);
      expect(find.byType(DemoBanner), findsNothing,
          reason: '$nav must not show a sample-data banner');
    }
    // Detail screens reached from More.
    for (final tool in ['Validation', 'Export & Handoff', 'Activity']) {
      await go(tester, 'More');
      await tester.tap(find.text(tool).last);
      await pumpAndDrain(tester);
      expect(find.byType(DemoBanner), findsNothing,
          reason: '$tool must not show a sample-data banner');
    }
  });

  // ── DS1 (GET /designer/proof-queue) ────────────────────────────────────────
  testWidgets('proofs screen calls GET /designer/proof-queue and renders the '
      'REAL proofId / designName / schoolName verbatim', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.calls, contains('designerProofQueue'),
        reason: 'the shell must call GET /designer/proof-queue on launch');

    await go(tester, 'Proofs');
    expect(find.textContaining('proof-real-1'), findsWidgets,
        reason: 'the real proofId must show');
    expect(find.text('Student ID Card · Class 6–8 Real'), findsOneWidget,
        reason: 'the real designName must show');
    expect(find.text('Edumid Demo Public School'), findsOneWidget,
        reason: 'the real schoolName must show');
  });

  testWidgets('an EMPTY proof queue shows the HONEST empty state naming DS1',
      (tester) async {
    final api = _StubApi()..proofQueue = [];
    await boot(tester, api);
    await go(tester, 'Proofs');

    expect(find.text('No proofs yet'), findsOneWidget);
    expect(find.textContaining('designer/proof-queue'), findsOneWidget,
        reason: 'the exact endpoint must be named');
  });

  // ── DS2 (POST /api/proofs/:id/review) ──────────────────────────────────────
  testWidgets('Approve proof on the proof screen calls DS2 with decision '
      'approve and the REAL proofId', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    await go(tester, 'Proofs');
    await tester.tap(find.text('Student ID Card · Class 6–8 Real'));
    await pumpAndDrain(tester);

    expect(find.text('Approve proof'), findsOneWidget);
    await tester.tap(find.text('Approve proof'));
    await pumpAndDrain(tester);

    expect(api.reviews, ['approve:proof-real-1'],
        reason: 'the real DS2 route must be called with the queued proof id');
  });

  testWidgets('Reject proof on the proof screen calls DS2 with decision reject',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    await go(tester, 'Proofs');
    await tester.tap(find.text('Student ID Card · Class 6–8 Real'));
    await pumpAndDrain(tester);

    await tester.tap(find.text('Reject proof'));
    await pumpAndDrain(tester);

    expect(api.reviews, ['reject:proof-real-1']);
  });

  // ── Hand-off needs a REAL locked proof (no invented batch) ─────────────────
  testWidgets('hand-off with NO approved proof is honest-blocked and creates '
      'NO batch', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    await go(tester, 'More');
    await tester.tap(find.text('Export & Handoff').last);
    await pumpAndDrain(tester);

    expect(find.text('Hand off to Production Manager'), findsOneWidget);
    await tester.tap(find.text('Hand off to Production Manager'));
    await pumpAndDrain(tester);

    expect(api.writes, isEmpty,
        reason: 'no batch may be created without a locked proof');
    expect(find.textContaining('LOCKED proof'), findsWidgets,
        reason: 'the block must name the real prerequisite');
  });

  testWidgets('hand-off after a DS2 approve creates + releases a batch from the '
      'REAL locked proofId', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    await go(tester, 'Proofs');
    await tester.tap(find.text('Student ID Card · Class 6–8 Real'));
    await pumpAndDrain(tester);
    await tester.tap(find.text('Approve proof'));
    await pumpAndDrain(tester);

    await go(tester, 'More');
    await tester.tap(find.text('Export & Handoff').last);
    await pumpAndDrain(tester);
    await tester.tap(find.text('Hand off to Production Manager'));
    await pumpAndDrain(tester);

    expect(api.writes,
        ['createBatch:proof-real-1', 'releaseBatch:batch-new-1'],
        reason: 'the batch must come from the locked proof, then be released');
  });

  // ── Profile identity is the LIVE vendor profile ────────────────────────────
  testWidgets('profile screen renders the REAL vendor-profile identity',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    await go(tester, 'More');
    await tester.tap(find.textContaining('Profile').first);
    await pumpAndDrain(tester);

    expect(find.textContaining('Real Designer'), findsWidgets,
        reason: 'the real user name must show');
    expect(find.textContaining('Real Print Vendor'), findsWidgets,
        reason: 'the real vendor org must show');
    expect(find.textContaining('Ravi Menon'), findsNothing,
        reason: 'the prototype persona must be gone');
  });
}

/// A stub whose designer reads never complete — drives the loading-spinner state.
class _NeverApi extends _StubApi {
  @override
  Future<List<dynamic>> listDesigns() => Completer<List<dynamic>>().future;
  @override
  Future<List<dynamic>> listChangeRequests() =>
      Completer<List<dynamic>>().future;
  @override
  Future<List<dynamic>> listBatches() => Completer<List<dynamic>>().future;
}
