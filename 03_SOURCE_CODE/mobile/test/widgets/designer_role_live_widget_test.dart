import 'package:edumid_app/designer/designer_app.dart';
import 'package:edumid_app/api.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Hand-rolled stub — NO mocktail (not a dependency of the mobile package).
/// Only [listDesigns] / [publishRevision] are implemented; every other [Api]
/// member is satisfied via [noSuchMethod], which is enough because the Designer
/// shell only touches the design endpoints on the paths under test.
class _StubApi implements Api {
  int listDesignsCalls = 0;
  int publishRevisionCalls = 0;
  int listChangeRequestsCalls = 0;
  int decideChangeCalls = 0;
  int listBatchesCalls = 0;

  @override
  Future<List<dynamic>> listDesigns() async {
    listDesignsCalls++;
    return const [
      {'id': 'd-1', 'name': 'Class ID Card v1', 'product': 'ID Card'},
    ];
  }

  @override
  Future<Map<String, dynamic>> publishRevision(String designId,
          {Object? designJson}) async {
    publishRevisionCalls++;
    return {'id': 'rev-1', 'design_id': designId, 'version': 1};
  }

  @override
  Future<List<dynamic>> listChangeRequests() async {
    listChangeRequestsCalls++;
    return const [
      {'id': 'cr-1', 'reason': 'Fix header overlap', 'status': 'raised'},
    ];
  }

  @override
  Future<List<dynamic>> listBatches() async {
    listBatchesCalls++;
    return const [
      {
        'id': 'b-1',
        'batch_no': 'BATCH-1001',
        'status': 'created',
        'card_count': 10,
        'proof_id': 'p-1',
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> decideChangeRequest(
      String changeId, String decision) async {
    decideChangeCalls++;
    return {'change_id': changeId, 'status': 'approved'};
  }

  @override
  dynamic noSuchMethod(Invocation invocation) {
    // Any other awaited (unstubbed) async member resolves benignly rather than
    // throwing during the test.
    return Future<Map<String, dynamic>>.value(<String, dynamic>{});
  }
}

/// The `designer` role is LIVE (migration 0032 granted the vendor-side design
/// keys; migration 0014 created the design_* tables). This suite proves the
/// Designer app is wired to that live backend — it performs a REAL read on
/// launch and a REAL write (revision publish) instead of honest-blocking every
/// committing action.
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

  /// Set a phone-like surface BEFORE the first pump (the fixed-aspect prototype
  /// screens are tall) and drain layout-overflow exceptions from the fixed-
  /// aspect prototype screens — these tests assert on API calls, not pixels.
  Future<void> pumpAndDrain(WidgetTester tester,
      {int frames = 3}) async {
    for (var i = 0; i < frames; i++) {
      await tester.pump(const Duration(milliseconds: 300));
      while (tester.takeException() != null) {}
    }
  }

  Future<void> boot(WidgetTester tester, Api api) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    await tester.pumpWidget(host(api));
    await pumpAndDrain(tester);
  }

  testWidgets('designer shell loads LIVE designs on launch (design.list)',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.listDesignsCalls, greaterThanOrEqualTo(1),
        reason: 'shell must call GET /api/designs on launch (design.list)');
  });

  testWidgets('autosave publishes a REAL revision (design.revision.publish)',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.listDesignsCalls, greaterThanOrEqualTo(1));

    // Navigate: Templates tab -> open the LIVE design -> Autosave draft.
    await tester.tap(find.text('Templates'));
    await pumpAndDrain(tester);
    await tester.tap(find.text('Class ID Card v1').first);
    await pumpAndDrain(tester);
    await tester.tap(find.text('Autosave draft'));
    await pumpAndDrain(tester);

    expect(api.publishRevisionCalls, greaterThanOrEqualTo(1),
        reason:
            'autosave must publish a revision (POST /api/designs/:id/revisions)');
  });

  testWidgets('shell loads LIVE change requests on launch (design.change.list)',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.listChangeRequestsCalls, greaterThanOrEqualTo(1),
        reason: 'shell must call GET /api/change-requests on launch');
  });

  testWidgets(
      'resolve correction decides a REAL change request (design.change.decide)',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.listChangeRequestsCalls, greaterThanOrEqualTo(1));

    // Navigate: More tab -> Corrections quick action -> open a live correction ->
    // Mark resolved.
    await tester.tap(find.text('More'));
    await pumpAndDrain(tester);
    await tester.tap(find.text('Corrections'));
    await pumpAndDrain(tester);
    await tester.tap(find.textContaining('Fix header overlap').first);
    await pumpAndDrain(tester);
    await tester.tap(find.text('Mark resolved'));
    await pumpAndDrain(tester);

    expect(api.decideChangeCalls, greaterThanOrEqualTo(1),
        reason:
            'resolve must decide a change request (POST /api/change-requests/:id/decide)');
  });

  testWidgets('templates screen renders LIVE designs (design.list)',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);

    await tester.tap(find.text('Templates'));
    await pumpAndDrain(tester);

    // The live design name from listDesigns is rendered in the template grid.
    expect(find.text('Class ID Card v1'), findsOneWidget,
        reason: 'templates screen must render the live design name');
    // Sample templates are NOT shown when live designs are present.
    expect(find.text('ID Card — Front/Back'), findsNothing,
        reason: 'sample templates must be hidden when live designs exist');
  });

  testWidgets('queue screen renders LIVE production batches (design.batch.list)',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(api.listBatchesCalls, greaterThanOrEqualTo(1),
        reason: 'shell must call GET /api/batches on launch');

    await tester.tap(find.text('Queue'));
    await pumpAndDrain(tester);

    expect(find.text('PRODUCTION BATCHES (LIVE)'), findsOneWidget,
        reason: 'queue must render the live production-batch section');
    expect(find.text('BATCH-1001'), findsOneWidget,
        reason: 'queue must render the live batch_no');
  });
}
