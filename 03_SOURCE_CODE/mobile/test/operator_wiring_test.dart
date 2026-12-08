import 'dart:async';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/operator/operator_app.dart';
import 'package:edumid_app/vendor/vendor_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Wiring regression guards for the OPERATOR job list now that the backend
/// exposes GET /ops/jobs (backend 6008697, C45 operator_id + vendor isolation):
///
///   GET /ops/jobs -> [Api.opsJobs]  ({data,meta} envelope)
///
/// This replaced the five "Sample data — no operator job-list GET endpoint"
/// [DemoBanner]s on Today / Tasks / Job detail / Execution / Activity. Honesty
/// rules asserted here (C28):
///   • real endpoint rows render VERBATIM: orderNo (job id), designName,
///     the order's `qty` (target), `progress` (logged qty), `status` pill,
///     `stage` and `assignmentId`; `deadline` (the endpoint returns null — no
///     schema column) renders the honest empty marker '—', never a fabricated
///     date;
///   • an honest-empty `{data:null, meta:{reason}}` answer shows the EXACT
///     meta.reason (no_operator_scope / no_assigned_jobs) and invents NO row;
///   • the old "sample data" [DemoBanner]s are GONE on every operator screen;
///   • loading shows a spinner; a failed read (403 NOT_AUTHORISED / network)
///     shows an error + Retry, and Retry re-issues the read.
/// A hand-rolled `implements Api` stub (no mocktail, no network, no DB — same
/// pattern as vendor_read_wiring_test.dart) records the calls; every other Api
/// member resolves via noSuchMethod.
class _StubApi implements Api {
  _StubApi({this.jobsBody, this.throwOnJobs = false, this.neverJobs = false});

  Map<String, dynamic>? jobsBody;
  bool throwOnJobs;
  bool neverJobs;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> opsJobs() {
    calls.add('opsJobs');
    if (neverJobs) return Completer<Map<String, dynamic>>().future;
    if (throwOnJobs) return Future.error(Exception('NOT_AUTHORISED'));
    return Future.value(jobsBody ?? _realJobs);
  }

  // Mirrors OpsService.operatorJobs() — the 8 job-list fields. `deadline` is
  // null (no schema column); `qty` is the ORDER's quoted quantity (target),
  // `progress` is the SUM of stage_progress.quantity (logged).
  static final Map<String, dynamic> _realJobs = {
    'data': [
      {
        'assignmentId': 'ASG-2071-PRINT',
        'orderNo': 'OP-2071',
        'stage': 'PRINT',
        'designName': 'Student ID cards (PVC)',
        'qty': 500,
        'status': 'in_progress',
        'deadline': null,
        'progress': 120,
      },
      {
        'assignmentId': 'ASG-2068-CUT',
        'orderNo': 'OP-2068',
        'stage': 'CUT',
        'designName': 'Exam hall tickets (A4)',
        'qty': 1200,
        'status': 'released',
        'deadline': null,
        'progress': 0,
      },
    ],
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
        home: OperatorApp(api: api),
      );

  /// Set a phone-like surface BEFORE the first pump and drain layout-overflow
  /// exceptions from the fixed-aspect prototype screens — these tests assert on
  /// rendered text + API calls, not pixels.
  Future<void> pumpAndDrain(WidgetTester tester, {int frames = 4}) async {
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

  // ── GET /ops/jobs: called on launch + real rows render verbatim ────────────
  testWidgets('shell calls GET /ops/jobs on launch and the Tasks list renders '
      'the REAL job rows (orderNo · designName / target qty / status pill)',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);

    expect(api.calls, contains('opsJobs'),
        reason: 'the operator shell must load GET /ops/jobs on launch');

    await go(tester, 'Tasks');
    expect(find.text('OP-2071 · Student ID cards (PVC)'), findsOneWidget,
        reason: 'the real orderNo · designName must show on the task list');
    expect(find.text('OP-2068 · Exam hall tickets (A4)'), findsOneWidget,
        reason: 'the second real orderNo · designName must show');
    expect(find.text('— · target 500'), findsOneWidget,
        reason: 'target is the order qty; school (not returned) is the honest —');
    expect(find.text('In progress'), findsWidgets,
        reason: 'status in_progress must render the real In-progress pill');
    // The old sample seed rows are GONE.
    expect(find.textContaining('Green Valley Public School'), findsNothing,
        reason: 'sample school must not be fabricated');
    expect(find.textContaining('OP-2059'), findsNothing,
        reason: 'sample job id must not be fabricated');
  });

  testWidgets('job detail renders the REAL stage / assignment / orderNo / '
      'designName / qty / status / progress and deadline as the honest em-dash',
      (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    await go(tester, 'Tasks');
    await tester.tap(find.text('OP-2071 · Student ID cards (PVC)'));
    await pumpAndDrain(tester);

    // orderNo (hero) + designName (product line) + stage + assignmentId.
    expect(find.text('OP-2071'), findsWidgets,
        reason: 'the real orderNo must show on the job detail');
    expect(find.text('Product: Student ID cards (PVC)'), findsOneWidget,
        reason: 'the real designName must show');
    expect(find.text('PRINT'), findsOneWidget,
        reason: 'the real stage must show in the identity table');
    expect(find.text('ASG-2071-PRINT'), findsOneWidget,
        reason: 'the real assignmentId must show');
    // qty (order) -> Target quantity, progress (logged) -> Logged quantity.
    expect(find.text('500'), findsOneWidget,
        reason: 'the real order qty must show as Target quantity');
    expect(find.text('120'), findsOneWidget,
        reason: 'the real logged progress must show as Logged quantity');
    // status pill.
    expect(find.text('In progress'), findsWidgets,
        reason: 'the real status must render as the In-progress pill');
    // deadline: the endpoint returns null (no schema column) -> honest '—'.
    expect(find.text('Deadline'), findsOneWidget,
        reason: 'the Deadline row must be present (prototype visual kept)');
    expect(find.text('—'), findsWidgets,
        reason: 'the absent deadline (and other absent fields) render the '
            'honest empty marker — never a fabricated date');
    expect(find.textContaining('2026'), findsNothing,
        reason: 'no invented deadline date may appear');
  });

  // ── HONEST EMPTY ({data:null, meta:{reason}}) ──────────────────────────────
  testWidgets('an honest-empty {data:null} answer shows the EXACT meta.reason '
      '(no_assigned_jobs) and invents NO job row', (tester) async {
    final api = _StubApi(jobsBody: {
      'data': null,
      'meta': {'reason': 'no_assigned_jobs'},
    });
    await boot(tester, api);
    await go(tester, 'Tasks');

    expect(find.textContaining('no_assigned_jobs'), findsOneWidget,
        reason: 'the exact meta.reason must be named, never invented');
    expect(find.text('No assigned jobs'), findsWidgets,
        reason: 'the honest empty state must show');
    expect(find.textContaining('OP-2071'), findsNothing,
        reason: 'no job row may be invented when the list is empty');
  });

  testWidgets('an operator with no vendor scope shows the exact meta.reason '
      '(no_operator_scope) and no invented row', (tester) async {
    final api = _StubApi(jobsBody: {
      'data': null,
      'meta': {'reason': 'no_operator_scope'},
    });
    await boot(tester, api);
    await go(tester, 'Tasks');

    expect(find.textContaining('no_operator_scope'), findsOneWidget,
        reason: 'the exact meta.reason must be named');
    expect(find.textContaining('OP-2071'), findsNothing,
        reason: 'no job row may be invented');
  });

  // ── LOADING (spinner) ──────────────────────────────────────────────────────
  testWidgets('shows a loading spinner while GET /ops/jobs is in flight',
      (tester) async {
    final api = _StubApi(neverJobs: true);
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(api));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsWidgets,
        reason: 'a spinner must show while the job list is in flight');
    // Do NOT pumpAndSettle — the read never completes by design.
  });

  // ── ERROR + RETRY ──────────────────────────────────────────────────────────
  testWidgets('a FAILED GET /ops/jobs shows an error + Retry, and Retry '
      're-issues the read', (tester) async {
    final api = _StubApi(throwOnJobs: true);
    await boot(tester, api);
    await go(tester, 'Tasks');

    expect(find.textContaining('Could not load assigned jobs'), findsOneWidget,
        reason: 'a failed job read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.textContaining('OP-2071'), findsNothing,
        reason: 'no fabricated job on failure');

    // Retry re-issues the read (now succeeding).
    api.throwOnJobs = false;
    await tester.tap(find.text('Retry'));
    await pumpAndDrain(tester);
    expect(find.text('OP-2071 · Student ID cards (PVC)'), findsOneWidget,
        reason: 'Retry must re-issue the job read and render real data');
    expect(api.calls.where((c) => c == 'opsJobs').length, greaterThan(1),
        reason: 'Retry must call GET /ops/jobs again');
  });

  // ── the 5 sample-data DemoBanners are GONE on every operator screen ────────
  testWidgets('no "sample data — no operator job-list GET endpoint" DemoBanner '
      'remains on any operator screen', (tester) async {
    final api = _StubApi();
    await boot(tester, api);
    expect(find.byType(DemoBanner), findsNothing,
        reason: 'all 5 sample-data DemoBanners must be replaced by real data');

    for (final nav in ['Tasks', 'Execute', 'Issues', 'Activity', 'Today']) {
      await go(tester, nav);
      expect(find.byType(DemoBanner), findsNothing,
          reason: '$nav must not show a sample-data banner');
    }
    // Job detail reached from the Tasks list.
    await go(tester, 'Tasks');
    await tester.tap(find.text('OP-2071 · Student ID cards (PVC)'));
    await pumpAndDrain(tester);
    expect(find.byType(DemoBanner), findsNothing,
        reason: 'job detail must not show a sample-data banner');
  });
}
