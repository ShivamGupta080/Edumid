import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/vendor/vendor_screens.dart';
import 'package:edumid_app/vendor/vendor_theme.dart';

/// Wiring regression guards for the two vendor READ endpoints that now back the
/// Field-Executive mobile screens:
///
///   GET /vendor/social-cards -> [Api.vendorSocialCards]  (VendorSocialScreen)
///   GET /vendor/print-jobs   -> [Api.vendorPrintJobs]    (VendorPrintJobsScreen
///                                                          + VendorPrintJobScreen)
///
/// These replaced the two "sample data" banners (Recognition + Print jobs).
/// Honesty rules asserted here (C28):
///   • real endpoint values render VERBATIM (order_no, status, project_name,
///     client_name, job_count, confirmed_at);
///   • a null field (released_at, per-student identity) renders the honest
///     empty marker `—` — never the old sample values;
///   • an honest-empty `{data:null, meta:{reason}}` answer shows the exact
///     meta.reason (no-social-cards-table / no_print_jobs / no_vendor_scope)
///     and invents NOTHING;
///   • the old [DemoBanner] "sample data" banners are GONE on all three
///     screens;
///   • loading shows a spinner; a failed read shows PrError + Retry, and Retry
///     re-issues the read.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// vendor_read_wiring_test.dart) records the calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({
    this.socialBody,
    this.printBody,
    this.throwOnSocial = false,
    this.throwOnPrint = false,
  });

  final Map<String, dynamic>? socialBody;
  final Map<String, dynamic>? printBody;
  bool throwOnSocial;
  bool throwOnPrint;

  final List<String> calls = [];
  Map<String, dynamic>? openedJob;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> vendorSocialCards() async {
    calls.add('vendorSocialCards');
    if (throwOnSocial) throw Exception('network down');
    return socialBody ?? _realSocial;
  }

  @override
  Future<Map<String, dynamic>> vendorPrintJobs() async {
    calls.add('vendorPrintJobs');
    if (throwOnPrint) throw Exception('PRINT_JOBS_FAILED');
    return printBody ?? _realPrintJobs;
  }

  // Mirrors VendorService.socialCards() — no social_cards table in the schema,
  // so the backend honestly answers data:null + reason (nothing invented).
  static final Map<String, dynamic> _realSocial = {
    'data': null,
    'meta': {'available': false, 'reason': 'no-social-cards-table'},
  };

  // Mirrors VendorService.printJobs() — REAL order rows verbatim; per-student
  // identity is not a column on print_orders (absent fields render `—`).
  static final Map<String, dynamic> _realPrintJobs = {
    'data': [
      {
        'order_id': 'o-1',
        'order_no': 'PO-REAL-1',
        'status': 'confirmed',
        'project_id': 'p-1',
        'project_name': 'Student ID Card · Batch 3 Real',
        'product_kind': 'id_card',
        'client_id': 'c-1',
        'client_name': 'Green Valley Public School Real',
        'confirmed_at': '2026-11-21T00:00:00Z',
        'released_at': null,
        'created_at': '2026-11-20T00:00:00Z',
        'job_count': 3,
      },
      {
        'order_id': 'o-2',
        'order_no': 'PO-REAL-2',
        'status': 'delivered',
        'project_id': 'p-2',
        'project_name': 'Student ID Card · Batch 2 Real',
        'product_kind': 'id_card',
        'client_id': 'c-2',
        'client_name': 'Sunrise International Real',
        'confirmed_at': '2026-11-10T00:00:00Z',
        'released_at': '2026-11-12T00:00:00Z',
        'created_at': '2026-11-09T00:00:00Z',
        'job_count': 1,
      },
    ],
    'meta': {'reason': 'Real rows, scoped to the caller vendor (C53).'},
  };
}

void main() {
  // Tall viewport so the long ListViews build every row (ListView is lazy).
  Future<void> settle(WidgetTester tester, Widget child,
      {double height = 4000}) async {
    tester.view.physicalSize = Size(1080, height);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  // ── GET /vendor/social-cards (VendorSocialScreen) ─────────────────────────
  testWidgets('social screen calls GET /vendor/social-cards and renders the '
      'HONEST empty state naming meta.reason (no-social-cards-table)',
      (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorSocialScreen(api: api, onBlocked: (String t, String r) {}));

    expect(api.calls, contains('vendorSocialCards'),
        reason: 'the screen must load from GET /vendor/social-cards');
    expect(find.textContaining('no-social-cards-table'), findsOneWidget,
        reason: 'the exact meta.reason must be named, never invented');
    expect(find.textContaining('Recognition cards not available'), findsOneWidget);
    // The sample recognition cards must be GONE.
    expect(find.text('Data-Complete Batch'), findsNothing,
        reason: 'sample recognition card must not be fabricated');
    expect(find.textContaining('Fastest Collection'), findsNothing);
    expect(find.textContaining('Green Valley · 25 of 25 records'), findsNothing);
    // The sample-data banner is gone.
    expect(find.byType(DemoBanner), findsNothing,
        reason: 'the recognition DemoBanner must be replaced by the live read');
    expect(find.textContaining('faithful sample'), findsNothing);
  });

  testWidgets('social screen shows an error + Retry when the read fails, and '
      'Retry re-issues the read', (tester) async {
    final api = _StubApi(throwOnSocial: true);
    await settle(
        tester,
        VendorSocialScreen(api: api, onBlocked: (String t, String r) {}));

    expect(find.textContaining('Could not load recognition cards'), findsOneWidget,
        reason: 'a failed read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);

    api.throwOnSocial = false;
    await tester.tap(find.text('Retry'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.textContaining('no-social-cards-table'), findsOneWidget,
        reason: 'Retry must re-issue the read and render the honest empty');
    expect(api.calls.where((c) => c == 'vendorSocialCards').length,
        greaterThan(1), reason: 'Retry must call the endpoint again');
  });

  testWidgets('social screen shows a loading spinner while the read is in flight',
      (tester) async {
    final api = _NeverApi();
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: VendorSocialScreen(
                api: api, onBlocked: (String t, String r) {}))));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsOneWidget,
        reason: 'a spinner must show while the social-cards read is in flight');
    // Do NOT pumpAndSettle — the read never completes by design.
  });

  // ── GET /vendor/print-jobs (VendorPrintJobsScreen) ────────────────────────
  testWidgets('print jobs screen calls GET /vendor/print-jobs and shows the '
      'REAL order rows verbatim', (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorPrintJobsScreen(
            api: api,
            schoolName: 'Green Valley Public School Real',
            onOpenJob: (j) => api.openedJob = j));

    expect(api.calls, contains('vendorPrintJobs'),
        reason: 'the screen must load from GET /vendor/print-jobs');
    // Real order rows verbatim.
    expect(find.text('PO-REAL-1'), findsOneWidget,
        reason: 'the real order_no must show');
    expect(find.text('PO-REAL-2'), findsOneWidget);
    expect(find.textContaining('Student ID Card · Batch 3 Real'), findsWidgets,
        reason: 'the real project_name must show');
    expect(find.textContaining('Green Valley Public School Real'), findsWidgets,
        reason: 'the real client_name must show');
    expect(find.text('confirmed'), findsWidgets,
        reason: 'the real status must show as a pill');
    expect(find.text('delivered'), findsWidgets);
    // Real derived stats (2 orders · 4 production jobs · 2 clients).
    expect(find.text('4'), findsOneWidget,
        reason: 'total production jobs must be derived from the real rows');
    // The sample data is GONE.
    expect(find.text('Aarav Sharma'), findsNothing,
        reason: 'sample per-student print job must not be fabricated');
    expect(find.text('PJ-26-018'), findsNothing);
    expect(find.textContaining('Sent for Print'), findsNothing,
        reason: 'sample status chips gone');
    expect(find.byType(DemoBanner), findsNothing,
        reason: 'the print-jobs DemoBanner must be replaced by the live read');
    expect(find.textContaining('no GET endpoint enumerates'), findsNothing);
  });

  testWidgets('print jobs screen renders HONEST EMPTY (—) for the per-student '
      'identity fields print_orders does not store', (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorPrintJobsScreen(
            api: api,
            schoolName: 'Green Valley Public School Real',
            onOpenJob: (_) {}));

    // Order-level identity renders; no invented student name/admission/class.
    expect(find.text('PO-REAL-1'), findsOneWidget);
    expect(find.textContaining('Aarav Sharma'), findsNothing,
        reason: 'no student name may be invented (C28)');
    expect(find.textContaining('ADM-2024-0871'), findsNothing);
    expect(find.textContaining('Class 10'), findsNothing);
  });

  testWidgets('print jobs screen shows the HONEST empty state naming meta.reason '
      'when /vendor/print-jobs answers {data:null} (no_print_jobs)',
      (tester) async {
    final api = _StubApi(printBody: {
      'data': null,
      'meta': {'reason': 'no_print_jobs'},
    });
    await settle(
        tester,
        VendorPrintJobsScreen(
            api: api,
            schoolName: 'Green Valley Public School Real',
            onOpenJob: (_) {}));

    expect(find.textContaining('no_print_jobs'), findsOneWidget,
        reason: 'the exact meta.reason must be named');
    expect(find.textContaining('No print jobs yet'), findsOneWidget);
    expect(find.text('PO-REAL-1'), findsNothing,
        reason: 'no order may be invented when there are none');
  });

  testWidgets('print jobs screen shows an error + Retry when the read fails, '
      'and Retry re-issues the read', (tester) async {
    final api = _StubApi(throwOnPrint: true);
    await settle(
        tester,
        VendorPrintJobsScreen(
            api: api,
            schoolName: 'Green Valley Public School Real',
            onOpenJob: (_) {}));

    expect(find.textContaining('Could not load print jobs'), findsOneWidget,
        reason: 'a failed read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text('PO-REAL-1'), findsNothing,
        reason: 'no fabricated order on failure');

    api.throwOnPrint = false;
    await tester.tap(find.text('Retry'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('PO-REAL-1'), findsOneWidget,
        reason: 'Retry must re-issue the read and render real data');
    expect(api.calls.where((c) => c == 'vendorPrintJobs').length,
        greaterThan(1), reason: 'Retry must call the endpoint again');
  });

  testWidgets('print jobs screen shows a loading spinner while the read is '
      'in flight', (tester) async {
    final api = _NeverApi();
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: VendorPrintJobsScreen(
                api: api,
                schoolName: 'Green Valley Public School Real',
                onOpenJob: (_) {}))));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsOneWidget,
        reason: 'a spinner must show while the print-jobs read is in flight');
    // Do NOT pumpAndSettle — the read never completes by design.
  });

  testWidgets('tapping a print-job row opens the detail with the REAL order row',
      (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorPrintJobsScreen(
            api: api,
            schoolName: 'Green Valley Public School Real',
            onOpenJob: (j) => api.openedJob = j));

    await tester.tap(find.text('PO-REAL-1'));
    await tester.pump();
    expect(api.openedJob, isNotNull,
        reason: 'tapping a row must pass the real order row to the detail');
    expect(api.openedJob!['order_no'], 'PO-REAL-1');
    expect(api.openedJob!['project_name'], 'Student ID Card · Batch 3 Real');
    expect(api.openedJob!['job_count'], 3);
  });

  // ── GET /vendor/print-jobs row -> VendorPrintJobScreen (detail) ───────────
  testWidgets('print job detail renders the REAL order row verbatim and the '
      'honest marker (—) for fields the endpoint returns null',
      (tester) async {
    final row = <String, dynamic>{
      'order_id': 'o-1',
      'order_no': 'PO-REAL-1',
      'status': 'confirmed',
      'project_id': 'p-1',
      'project_name': 'Student ID Card · Batch 3 Real',
      'product_kind': 'id_card',
      'client_id': 'c-1',
      'client_name': 'Green Valley Public School Real',
      'confirmed_at': '2026-11-21T00:00:00Z',
      'released_at': null,
      'created_at': '2026-11-20T00:00:00Z',
      'job_count': 3,
    };
    await settle(
        tester,
        VendorPrintJobScreen(
            job: row,
            schoolName: 'Green Valley Public School Real',
            onBack: () {},
            onBlocked: (String t, String r) {}));

    expect(find.text('PO-REAL-1'), findsWidgets,
        reason: 'the real order_no must show (header + order details)');
    expect(find.textContaining('Student ID Card · Batch 3 Real'), findsWidgets);
    expect(find.textContaining('Green Valley Public School Real'), findsWidgets);
    expect(find.text('confirmed'), findsWidgets,
        reason: 'the real status must show');
    expect(find.text('3'), findsWidgets,
        reason: 'the real job_count must show');
    expect(find.textContaining('2026-11-21T00:00:00Z'), findsWidgets,
        reason: 'the real confirmed_at must show');
    // Honest marker for the null released_at + absent per-student identity.
    expect(find.text('\u2014'), findsWidgets,
        reason: 'a null field must render the honest marker, never a sample');
    // Old sample markers gone.
    expect(find.textContaining('Aarav Sharma'), findsNothing);
    expect(find.textContaining('Awaiting print slot'), findsNothing,
        reason: 'sample stage pill gone');
    expect(find.byType(DemoBanner), findsNothing);
  });

  testWidgets('print job detail honest-blocks stage advance (no write wired '
      'in this lane)', (tester) async {
    final blocked = <String, String>{};
    final row = <String, dynamic>{
      'order_id': 'o-1',
      'order_no': 'PO-REAL-1',
      'status': 'confirmed',
      'project_name': 'Student ID Card · Batch 3 Real',
      'client_name': 'Green Valley Public School Real',
      'job_count': 3,
      'confirmed_at': '2026-11-21T00:00:00Z',
      'released_at': null,
      'created_at': '2026-11-20T00:00:00Z',
    };
    await settle(
        tester,
        VendorPrintJobScreen(
            job: row,
            schoolName: 'Green Valley Public School Real',
            onBack: () {},
            onBlocked: (String t, String r) => blocked[t] = r));

    expect(find.textContaining('Advance is a separate write flow'), findsOneWidget,
        reason: 'advancing the journey is not wired in this GET lane');
    expect(blocked, isEmpty,
        reason: 'the read-only detail must not invent a stage-advance');
  });
}

/// A stub whose vendor reads never complete — drives the loading-spinner state.
class _NeverApi extends _StubApi {
  @override
  Future<Map<String, dynamic>> vendorSocialCards() =>
      Completer<Map<String, dynamic>>().future;
  @override
  Future<Map<String, dynamic>> vendorPrintJobs() =>
      Completer<Map<String, dynamic>>().future;
}
