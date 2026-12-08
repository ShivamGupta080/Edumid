import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/vendor/vendor_screens.dart';

/// Wiring regression guards for the vendor client/project WRITE surface
/// (Phase B §3.1 · migration 0038 — the owner-applied vendor routes):
///
///   POST  /clients        -> [Api.createClient]
///   PATCH /clients/:id    -> [Api.updateClient]
///   POST  /projects       -> [Api.createProject]
///   PATCH /projects/:id   -> [Api.updateProject]
///
/// Asserted here:
///   • vendor can CREATE a client (POST /clients with {schoolCode, name,
///     status}) and the list REFRESHES from GET /clients (never a client-side
///     invented row);
///   • vendor can EDIT a client (PATCH /clients/:id with {name, status});
///   • vendor can CREATE a project (POST /projects with {clientId, name,
///     productKind, status});
///   • vendor can EDIT a project (PATCH /projects/:id with {name, productKind,
///     status});
///   • honest-empty (C28): the no-project state names the exact meta.reason and
///     the null schema fields render the em-dash '—' — never sample values;
///   • NO sample-data leak: the create forms start empty and the edit forms
///     prefill ONLY the real client/project values;
///   • a failed submit shows an honest error card with a Retry that re-issues
///     the write (never a fake success).
/// A hand-rolled `implements Api` stub (same pattern as
/// vendor_read_wiring_test.dart) records the calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({this.projectBody});

  Map<String, dynamic>? projectBody;
  bool throwOnCreateClient = false;

  final List<dynamic> clients = [];
  final List<String> calls = [];
  final List<Map<String, dynamic>> createClientBodies = [];
  final List<(String, Map<String, dynamic>)> updateClientCalls = [];
  final List<Map<String, dynamic>> createProjectBodies = [];
  final List<(String, Map<String, dynamic>)> updateProjectCalls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> vendorClients() async {
    calls.add('vendorClients');
    return List<dynamic>.from(clients);
  }

  @override
  Future<Map<String, dynamic>> vendorClientProject(String clientId) async {
    calls.add('vendorClientProject($clientId)');
    return projectBody ?? _realProject;
  }

  @override
  Future<Map<String, dynamic>> createClient(Map<String, dynamic> body) async {
    calls.add('createClient');
    createClientBodies.add(body);
    if (throwOnCreateClient) throw Exception('SCHOOL_CODE_TAKEN');
    final row = <String, dynamic>{
      'id': 'cl-${clients.length + 1}',
      'school_code': body['schoolCode'],
      'name': body['name'],
      'status': body['status'],
    };
    clients.add(row);
    return row;
  }

  @override
  Future<Map<String, dynamic>> updateClient(
      String id, Map<String, dynamic> body) async {
    calls.add('updateClient($id)');
    updateClientCalls.add((id, body));
    return {
      'id': id,
      'school_code': 'GVPS-REAL',
      'name': body['name'],
      'status': body['status'],
    };
  }

  @override
  Future<Map<String, dynamic>> createProject(Map<String, dynamic> body) async {
    calls.add('createProject');
    createProjectBodies.add(body);
    return {
      'id': 'p-9',
      'client_id': body['clientId'],
      'name': body['name'],
      'product_kind': body['productKind'],
      'status': body['status'],
    };
  }

  @override
  Future<Map<String, dynamic>> updateProject(
      String id, Map<String, dynamic> body) async {
    calls.add('updateProject($id)');
    updateProjectCalls.add((id, body));
    return {
      'id': id,
      'client_id': 'client-uuid-1',
      'name': body['name'],
      'product_kind': body['productKind'],
      'status': body['status'],
    };
  }

  // Mirrors VendorService.clientProject() with REAL schema statuses
  // (projects.status = draft|active|locked|archived; NOT the sample labels).
  static final Map<String, dynamic> _realProject = {
    'data': {
      'project': {
        'id': 'p-1',
        'name': 'Student ID Card · Batch 3 Real',
        'status': 'active',
        'product_kind': 'id_card',
        'created_at': '2026-11-01T00:00:00Z',
        'updated_at': '2026-12-01T00:00:00Z',
      },
      'counts': {
        'assigned': 42,
        'photos_captured': 25,
        'progress_pct': 60,
        'status_active': 40,
        'status_graduated': 2,
        'status_left': 0,
      },
      'session': null,
      'address': null,
      'contact_person': null,
      'contact_mobile': null,
      'assigned_date': null,
      'deadline': null,
    },
    'meta': {
      'reason': 'session/address/contact/assigned_date/deadline are not columns.',
    },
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

  const realClient = {
    'id': 'client-uuid-1',
    'name': 'Green Valley Public School Real',
    'school_code': 'GVPS-REAL',
  };

  Widget schoolsView(_StubApi api) =>
      VendorSchoolsScreenView(api: api, onOpen: (_) {});

  Widget detail(_StubApi api, {void Function(Map<String, dynamic>)? onChanged}) =>
      VendorSchoolDetailScreen(
        api: api,
        client: Map<String, dynamic>.from(realClient),
        onOpenStudents: () {},
        onBlocked: (String t, String r) {},
        onClientChanged: onChanged,
      );

  // ── POST /clients (create client) ──────────────────────────────────────────
  testWidgets('vendor can CREATE a client: Add school → POST /clients → list '
      'refreshes from GET /clients (no invented row)', (tester) async {
    final api = _StubApi()
      ..clients.add({
        'id': 'c1',
        'school_code': 'GVPS-REAL',
        'name': 'Green Valley Public School',
      });
    await settle(tester, schoolsView(api));

    expect(find.text('Green Valley Public School'), findsOneWidget);
    expect(api.calls.where((c) => c == 'vendorClients').length,
        greaterThanOrEqualTo(1));

    await tester.tap(find.text('Add school'));
    await tester.pumpAndSettle();

    // Create form starts EMPTY (no sample leak).
    expect(tester
            .widget<TextField>(find.widgetWithText(TextField, 'School name *'))
            .controller!
            .text,
        isEmpty,
        reason: 'a create form must never prefill sample data');
    expect(find.text('St. Xavier'), findsNothing);

    await tester.enterText(
        find.widgetWithText(TextField, 'School name *'), 'St. Xavier');
    await tester.enterText(
        find.widgetWithText(TextField, 'School code *'), 'sxhs-3308');
    await tester.tap(find.widgetWithText(FilledButton, 'Add'));
    await tester.pumpAndSettle();

    expect(api.createClientBodies, hasLength(1),
        reason: 'POST /clients must be called once');
    final body = api.createClientBodies.single;
    expect(body['schoolCode'], 'SXHS-3308',
        reason: 'schoolCode is normalised UPPER before the POST');
    expect(body['name'], 'St. Xavier');
    expect(body['status'], 'active');
    expect(api.calls.where((c) => c == 'vendorClients').length,
        greaterThanOrEqualTo(2),
        reason: 'the list must refresh from GET /clients after a create');
    expect(find.text('St. Xavier'), findsOneWidget,
        reason: 'the created client shows from the refreshed GET /clients');
    expect(find.textContaining('SXHS-3308'), findsOneWidget,
        reason: 'the created client code shows from the refreshed list');
  });

  // ── PATCH /clients/:id (edit client) ───────────────────────────────────────
  testWidgets('vendor can EDIT a client: Edit → PATCH /clients/:id with '
      '{name, status}, real prefill (no sample leak)', (tester) async {
    final api = _StubApi();
    Map<String, dynamic>? changed;
    await settle(tester, detail(api, onChanged: (c) => changed = c));

    await tester.tap(find.text('Edit'));
    await tester.pumpAndSettle();

    // Edit form prefills the REAL client name/code, never the sample.
    expect(tester
            .widget<TextField>(find.widgetWithText(TextField, 'School name *'))
            .controller!
            .text,
        'Green Valley Public School Real',
        reason: 'edit prefills the REAL name');
    expect(find.text('St. Xavier'), findsNothing,
        reason: 'no sample name may leak into the edit form');
    expect(tester
            .widget<TextField>(find.widgetWithText(TextField, 'School code *'))
            .controller!
            .text,
        'GVPS-REAL',
        reason: 'edit shows the REAL code read-only');

    await tester.enterText(
        find.widgetWithText(TextField, 'School name *'), 'Renamed School');
    await tester.tap(find.widgetWithText(FilledButton, 'Save'));
    await tester.pumpAndSettle();

    expect(api.updateClientCalls, hasLength(1),
        reason: 'PATCH /clients/:id must be called once');
    final (id, body) = api.updateClientCalls.single;
    expect(id, 'client-uuid-1');
    expect(body['name'], 'Renamed School');
    expect(body['status'], 'active');
    expect(changed?['name'], 'Renamed School',
        reason: 'the edited row propagates so the app bar/list refresh');
  });

  // ── POST /projects (create project) ────────────────────────────────────────
  testWidgets('vendor can CREATE a project: Add project → POST /projects with '
      '{clientId, name, productKind, status} → project reloads',
      (tester) async {
    final api = _StubApi(projectBody: {
      'data': null,
      'meta': {'reason': 'no_project_for_client'},
    });
    await settle(tester, detail(api));

    // Honest-empty: the exact meta.reason is named, nothing invented.
    expect(find.textContaining('no_project_for_client'), findsOneWidget);
    expect(find.text('Student ID Card · Batch 3 Real'), findsNothing,
        reason: 'no project may be invented when there is none');

    await tester.tap(find.text('Add project'));
    await tester.pumpAndSettle();

    // Create form starts EMPTY (no sample leak).
    expect(tester
            .widget<TextField>(find.widgetWithText(TextField, 'Project name *'))
            .controller!
            .text,
        isEmpty,
        reason: 'a create project form must never prefill sample data');

    await tester.enterText(
        find.widgetWithText(TextField, 'Project name *'), 'New Batch Project');
    await tester.tap(find.widgetWithText(FilledButton, 'Add'));
    await tester.pumpAndSettle();

    expect(api.createProjectBodies, hasLength(1),
        reason: 'POST /projects must be called once');
    final body = api.createProjectBodies.single;
    expect(body['clientId'], 'client-uuid-1',
        reason: 'the project is created under the OPEN client');
    expect(body['name'], 'New Batch Project');
    expect(body['productKind'], 'id_card');
    expect(body['status'], 'active');
    expect(api.calls.where((c) => c == 'vendorClientProject(client-uuid-1)').length,
        greaterThanOrEqualTo(2),
        reason: 'the project metadata must reload after a create');
  });

  // ── PATCH /projects/:id (edit project) ─────────────────────────────────────
  testWidgets('vendor can EDIT a project: Edit project → PATCH /projects/:id '
      'with {name, productKind, status}, real prefill (no sample leak)',
      (tester) async {
    final api = _StubApi();
    await settle(tester, detail(api));

    expect(find.text('Student ID Card · Batch 3 Real'), findsOneWidget);
    await tester.tap(find.text('Edit project'));
    await tester.pumpAndSettle();

    // Edit form prefills the REAL project name, never the sample.
    expect(tester
            .widget<TextField>(find.widgetWithText(TextField, 'Project name *'))
            .controller!
            .text,
        'Student ID Card · Batch 3 Real',
        reason: 'edit prefills the REAL project name');
    expect(find.text('Student ID Card · Batch 4'), findsNothing,
        reason: 'no sample project name may leak');

    await tester.enterText(
        find.widgetWithText(TextField, 'Project name *'), 'Renamed Project');
    await tester.tap(find.widgetWithText(FilledButton, 'Save'));
    await tester.pumpAndSettle();

    expect(api.updateProjectCalls, hasLength(1),
        reason: 'PATCH /projects/:id must be called once');
    final (id, body) = api.updateProjectCalls.single;
    expect(id, 'p-1');
    expect(body['name'], 'Renamed Project');
    expect(body['productKind'], 'id_card');
    expect(body['status'], 'active',
        reason: 'the REAL schema status is sent verbatim');
  });

  // ── honest-empty: em-dash (C28) ────────────────────────────────────────────
  testWidgets('honest-empty (C28): null schema fields render the em-dash — '
      'never sample values', (tester) async {
    final api = _StubApi();
    await settle(tester, detail(api));

    // Null schema fields (session/address/contact/assigned_date/deadline)
    // render the honest marker '—', never sample values.
    for (final label in [
      'Academic session', 'Address', 'Contact person', 'Contact mobile',
      'Assigned date', 'Deadline',
    ]) {
      expect(find.text(label), findsOneWidget,
          reason: '$label row must still be present (prototype visual kept)');
    }
    expect(find.text('2026-27'), findsNothing, reason: 'sample session gone');
    expect(find.textContaining('Survey No 22'), findsNothing,
        reason: 'sample address gone');
    expect(find.text('\u2014'), findsWidgets,
        reason: 'null fields render the honest em-dash');
  });

  // ── honest-empty: exact meta.reason (C28) ──────────────────────────────────
  testWidgets('honest-empty (C28): the no-project state names the exact '
      'meta.reason and offers Add project — never an invented row',
      (tester) async {
    final api = _StubApi(projectBody: {
      'data': null,
      'meta': {'reason': 'no_project_for_client'},
    });
    await settle(tester, detail(api));

    expect(find.textContaining('no_project_for_client'), findsOneWidget,
        reason: 'the exact meta.reason must be named, never invented');
    expect(find.text('Student ID Card · Batch 3 Real'), findsNothing,
        reason: 'no project may be invented when there is none');
    expect(find.text('Add project'), findsOneWidget,
        reason: 'with no project the vendor can create one');
  });

  // ── no sample data leak (C28) ──────────────────────────────────────────────
  testWidgets('NO sample data leak: create forms start empty and edit forms '
      'prefill ONLY the real values', (tester) async {
    final api = _StubApi()..clients.add(realClient);
    await settle(tester, schoolsView(api));

    // Create client form: empty.
    await tester.tap(find.text('Add school'));
    await tester.pumpAndSettle();
    expect(tester
            .widget<TextField>(find.widgetWithText(TextField, 'School name *'))
            .controller!
            .text,
        isEmpty);
    expect(find.text('St. Xavier'), findsNothing);
    expect(find.text('SXHS-3308'), findsNothing);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();

    // Edit client form (school detail): REAL prefill only, never the sample.
    await settle(tester, detail(api));
    await tester.tap(find.text('Edit'));
    await tester.pumpAndSettle();
    expect(tester
            .widget<TextField>(find.widgetWithText(TextField, 'School name *'))
            .controller!
            .text,
        'Green Valley Public School Real');
    expect(find.text('St. Xavier'), findsNothing);
    expect(find.text('SXHS-3308'), findsNothing);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();

    // Edit project form: REAL prefill only.
    await tester.tap(find.text('Edit project'));
    await tester.pumpAndSettle();
    expect(tester
            .widget<TextField>(find.widgetWithText(TextField, 'Project name *'))
            .controller!
            .text,
        'Student ID Card · Batch 3 Real');
    expect(find.text('Student ID Card · Batch 4'), findsNothing);
  });

  // ── error + Retry ──────────────────────────────────────────────────────────
  testWidgets('error + Retry: a failed create client shows the honest error '
      'card and Retry re-issues the POST', (tester) async {
    final api = _StubApi()..throwOnCreateClient = true;
    await settle(tester, schoolsView(api));

    await tester.tap(find.text('Add school'));
    await tester.pumpAndSettle();
    await tester.enterText(
        find.widgetWithText(TextField, 'School name *'), 'St. Xavier');
    await tester.enterText(
        find.widgetWithText(TextField, 'School code *'), 'SXHS-3308');
    await tester.tap(find.widgetWithText(FilledButton, 'Add'));
    await tester.pumpAndSettle();

    // Honest error card + Retry — never a fake success.
    expect(find.text('Save failed'), findsOneWidget);
    expect(find.textContaining('SCHOOL_CODE_TAKEN'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
    expect(api.createClientBodies, hasLength(1));

    // Retry re-issues the POST (now succeeding) and the dialog closes.
    api.throwOnCreateClient = false;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(api.createClientBodies, hasLength(2),
        reason: 'Retry must re-issue the write');
    expect(find.text('Save failed'), findsNothing);
    expect(find.text('St. Xavier'), findsOneWidget,
        reason: 'the created client shows after the retried POST');
  });
}
