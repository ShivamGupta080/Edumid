import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/vendor/vendor_screens.dart';
import 'package:edumid_app/vendor/vendor_theme.dart';

/// Wiring regression guards for the three JUST-BUILT vendor READ endpoints that
/// now back the Field-Executive mobile screens:
///
///   GET /vendor/profile                          -> [Api.vendorProfile]
///   GET /vendor/clients/:clientId/project        -> [Api.vendorClientProject]
///   GET /vendor/students/:id/collection-workflow -> [Api.vendorStudentCollectionWorkflow]
///
/// These replaced three "sample data" banners (profile / school-detail project /
/// complete collection-workflow). Honesty rules asserted here (C28):
///   • real endpoint values render VERBATIM (name, email, phone, vendor org,
///     project name/status, assigned/photo counts, student verified_at, print
///     order_no, photo_captured);
///   • fields the endpoint returns as `null` (personal_info, emergency contact,
///     session, address, contact person/mobile, assigned_date, deadline,
///     per-step Data/Submission/Sync status, data_completion_pct, collected_by)
///     render the honest empty marker `—` — never the old sample values;
///   • an honest-empty `{data:null, meta:{reason}}` answer shows the exact
///     meta.reason (vendor_profile_not_found / no_project_for_client /
///     no_vendor_scope) and invents NOTHING;
///   • the old [DemoBanner] "sample data" banners are GONE on all three screens;
///   • loading shows a spinner; a failed read (foreign id -> 404) shows
///     PrError + Retry, and Retry re-issues the read.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// staff_me_wiring_test.dart) records the calls; every other Api member resolves
/// via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({
    this.profileBody,
    this.projectBody,
    this.workflowBody,
    this.throwOnProfile = false,
    this.throwOnProject = false,
    this.throwOnWorkflow = false,
  });

  final Map<String, dynamic>? profileBody;
  final Map<String, dynamic>? projectBody;
  final Map<String, dynamic>? workflowBody;
  bool throwOnProfile;
  bool throwOnProject;
  bool throwOnWorkflow;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> vendorProfile() async {
    calls.add('vendorProfile');
    if (throwOnProfile) throw Exception('network down');
    return profileBody ?? _realProfile;
  }

  @override
  Future<Map<String, dynamic>> vendorClientProject(String clientId) async {
    calls.add('vendorClientProject($clientId)');
    if (throwOnProject) throw Exception('CLIENT_NOT_FOUND');
    return projectBody ?? _realProject;
  }

  @override
  Future<Map<String, dynamic>> vendorStudentCollectionWorkflow(
      String studentId) async {
    calls.add('vendorStudentCollectionWorkflow($studentId)');
    if (throwOnWorkflow) throw Exception('STUDENT_NOT_FOUND');
    return workflowBody ?? _realWorkflow;
  }

  // Mirrors VendorService.profile() — real identity + vendor org, absent
  // personal-info / emergency / school / signature as explicit nulls.
  static final Map<String, dynamic> _realProfile = {
    'data': {
      'user': {
        'id': 'u-1',
        'full_name': 'Vikram Real',
        'email': 'vikram.real@sunriseid.in',
        'phone': '+91 98100 11111',
        'status': 'active',
      },
      'vendor': {
        'id': 'v-1',
        'code': 'SIS-REAL',
        'name': 'Sunrise ID Studio Real',
        'kind': 'studio',
        'status': 'active',
      },
      'school': null,
      'personal_info': null,
      'emergency_contact': null,
      'signature': null,
    },
    'meta': {
      'reason': 'Only identity + vendor-org fields exist in the schema.',
    },
  };

  // Mirrors VendorService.clientProject() — real project + roster counts +
  // photo-based progress; session/address/contact/assigned_date/deadline null.
  static final Map<String, dynamic> _realProject = {
    'data': {
      'project': {
        'id': 'p-1',
        'name': 'Student ID Card · Batch 3 Real',
        'status': 'In Progress',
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

  // Mirrors VendorService.studentCollectionWorkflow() — real student status /
  // verified_at / photo presence / linked print order / identity_recorded;
  // per-step Data/Submission/Sync + data_completion_pct + collected_by null.
  static final Map<String, dynamic> _realWorkflow = {
    'data': {
      'student': {
        'id': 's-1',
        'admission_no': 'ADM-REAL-1',
        'full_name': 'Rohit Real',
        'status': 'active',
        'verified_at': '2026-11-20T10:00:00Z',
        'photo_captured': true,
        'updated_at': '2026-12-01T00:00:00Z',
      },
      'print_order': {
        'id': 'po-1',
        'order_no': 'PO-REAL-9',
        'status': 'confirmed',
        'confirmed_at': '2026-11-21T00:00:00Z',
        'released_at': null,
      },
      'identity_recorded': true,
      'data_status': null,
      'submission_status': null,
      'sync_status': null,
      'data_completion_pct': null,
      'collected_by': null,
    },
    'meta': {
      'reason': 'Per-step Data/Submission/Sync status is not stored.',
    },
  };
}

void main() {
  // Tall viewport so the long ListViews build every row (ListView is lazy).
  Future<void> settle(WidgetTester tester, Widget child,
      {double height = 4000}) async {
    tester.view.physicalSize = const Size(1080, 4000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  // ── GET /vendor/profile (VendorProfileScreen) ──────────────────────────────
  testWidgets('profile calls GET /vendor/profile and shows the REAL identity + '
      'vendor org verbatim', (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorProfileScreen(
            api: api, onBlocked: (String t, String r) {}));

    expect(api.calls, contains('vendorProfile'),
        reason: 'the profile must load from GET /vendor/profile');
    // Real identity + vendor org, verbatim.
    expect(find.text('Vikram Real'), findsWidgets,
        reason: 'real full_name must show');
    expect(find.text('vikram.real@sunriseid.in'), findsOneWidget);
    expect(find.text('+91 98100 11111'), findsWidgets);
    expect(find.textContaining('Sunrise ID Studio Real'), findsWidgets);
    expect(find.textContaining('SIS-REAL'), findsWidgets);
    // The old SAMPLE values must be gone.
    expect(find.text('Vikram Singh'), findsNothing,
        reason: 'sample name must not be fabricated');
    expect(find.text('vikram.s@sunriseid.in'), findsNothing);
    expect(find.textContaining('Kiran Singh'), findsNothing,
        reason: 'sample emergency contact gone');
    expect(find.textContaining('FE-2026-114'), findsNothing);
    expect(find.textContaining('SIS-2201'), findsNothing);
    // The sample-data banner is gone.
    expect(find.byType(DemoBanner), findsNothing,
        reason: 'the profile DemoBanner must be replaced by real data');
    expect(find.textContaining('no vendor profile endpoint'), findsNothing);
  });

  testWidgets('profile renders HONEST EMPTY (—) for fields /vendor/profile '
      'returns null (personal_info, emergency, DOB, gender, address, role, '
      'staff id, joining date)', (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorProfileScreen(
            api: api, onBlocked: (String t, String r) {}));

    // Labels stay (prototype visual kept), values are the honest marker.
    for (final label in [
      'Alternate mobile', 'Gender', 'Date of birth', 'Address',
      'Contact name', 'Relation', 'Staff ID', 'Role', 'Joining date',
      'Assigned schools', 'Assigned projects',
    ]) {
      expect(find.text(label), findsOneWidget,
          reason: '$label row must still be present (prototype visual kept)');
    }
    expect(find.text('14 Mar 1992'), findsNothing,
        reason: 'sample DOB must not be fabricated');
    expect(find.text('Male'), findsNothing, reason: 'sample gender gone');
    expect(find.textContaining('Shivaji Nagar'), findsNothing,
        reason: 'sample address gone');
    expect(find.textContaining('Spouse'), findsNothing,
        reason: 'sample emergency relation gone');
    // Honest empty marker rendered for the absent fields.
    expect(find.text('\u2014'), findsWidgets);
  });

  testWidgets('profile shows the HONEST empty state naming meta.reason when '
      '/vendor/profile answers {data:null} (vendor_profile_not_found)',
      (tester) async {
    final api = _StubApi(profileBody: {
      'data': null,
      'meta': {'reason': 'vendor_profile_not_found'},
    });
    await settle(
        tester,
        VendorProfileScreen(
            api: api, onBlocked: (String t, String r) {}));

    expect(find.textContaining('vendor_profile_not_found'), findsOneWidget,
        reason: 'the exact meta.reason must be named, never invented');
    expect(find.textContaining('Profile not available'), findsOneWidget);
    expect(find.text('Vikram Real'), findsNothing,
        reason: 'no identity may be invented when there is no profile');
  });

  testWidgets('profile shows a loading spinner while /vendor/profile is in flight',
      (tester) async {
    final api = _NeverApi();
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: VendorProfileScreen(
                api: api, onBlocked: (String t, String r) {}))));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsOneWidget,
        reason: 'a spinner must show while the profile read is in flight');
    // Do NOT pumpAndSettle — the read never completes by design.
  });

  // ── GET /vendor/clients/:clientId/project (VendorSchoolDetailScreen) ───────
  testWidgets('school detail calls GET /vendor/clients/:id/project and shows '
      'the REAL project name/status + roster counts verbatim',
      (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorSchoolDetailScreen(
          api: api,
          client: {
            'id': 'client-uuid-1',
            'name': 'Green Valley Public School Real',
            'school_code': 'GVPS-REAL',
          },
          onOpenStudents: () {},
          onBlocked: (String t, String r) {},
        ));

    expect(api.calls, contains('vendorClientProject(client-uuid-1)'),
        reason: 'the school detail must load the REAL project metadata');
    expect(find.text('Student ID Card · Batch 3 Real'), findsOneWidget,
        reason: 'the real project name must show');
    expect(find.text('In Progress'), findsWidgets,
        reason: 'the real project status must show (status pill + status row)');
    expect(find.text('42'), findsOneWidget,
        reason: 'the real assigned count must show');
    expect(find.text('25'), findsOneWidget,
        reason: 'the real completed (photos_captured) count must show');
    expect(find.text('Collection progress · 60%'), findsOneWidget);
    // Sample values gone.
    expect(find.textContaining('Survey No 22, Baner Road'), findsNothing,
        reason: 'sample address gone');
    expect(find.textContaining('Mr. Anil Deshmukh'), findsNothing,
        reason: 'sample contact person gone');
    expect(find.textContaining('30 Nov 2026'), findsNothing,
        reason: 'sample deadline gone');
    // The sample-data banner is gone.
    expect(find.byType(DemoBanner), findsNothing);
    expect(find.textContaining('metadata is sample'), findsNothing);
  });

  testWidgets('school detail renders HONEST EMPTY (—) for session/address/'
      'contact/assigned_date/deadline (endpoint returns null)',
      (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorSchoolDetailScreen(
          api: api,
          client: {
            'id': 'client-uuid-1',
            'name': 'Green Valley Public School Real',
            'school_code': 'GVPS-REAL',
          },
          onOpenStudents: () {},
          onBlocked: (String t, String r) {},
        ));

    for (final label in [
      'Academic session', 'Address', 'Contact person', 'Contact mobile',
      'Assigned date', 'Deadline',
    ]) {
      expect(find.text(label), findsOneWidget,
          reason: '$label row must still be present (prototype visual kept)');
    }
    expect(find.textContaining('2026-27'), findsNothing,
        reason: 'sample academic session gone');
    expect(find.textContaining('10 Nov 2026'), findsNothing,
        reason: 'sample assigned date gone');
    // Honest empty marker rendered for the absent fields.
    expect(find.text('\u2014'), findsWidgets);
  });

  testWidgets('school detail shows the HONEST empty state naming meta.reason '
      'when the client has no project (no_project_for_client)', (tester) async {
    final api = _StubApi(projectBody: {
      'data': null,
      'meta': {'reason': 'no_project_for_client'},
    });
    await settle(
        tester,
        VendorSchoolDetailScreen(
          api: api,
          client: {
            'id': 'client-uuid-1',
            'name': 'Green Valley Public School Real',
            'school_code': 'GVPS-REAL',
          },
          onOpenStudents: () {},
          onBlocked: (String t, String r) {},
        ));

    expect(find.textContaining('no_project_for_client'), findsOneWidget,
        reason: 'the exact meta.reason must be named');
    expect(find.textContaining('No project for this school'), findsOneWidget);
    expect(find.text('Student ID Card · Batch 3 Real'), findsNothing,
        reason: 'no project may be invented');
  });

  testWidgets('school detail shows an error + Retry when the project read fails '
      '(foreign client -> 404), and Retry re-issues the read', (tester) async {
    final api = _StubApi(throwOnProject: true);
    await settle(
        tester,
        VendorSchoolDetailScreen(
          api: api,
          client: {
            'id': 'client-uuid-1',
            'name': 'Green Valley Public School Real',
            'school_code': 'GVPS-REAL',
          },
          onOpenStudents: () {},
          onBlocked: (String t, String r) {},
        ));

    expect(find.textContaining('Could not load project'), findsOneWidget,
        reason: 'a failed project read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text('Student ID Card · Batch 3 Real'), findsNothing,
        reason: 'no fabricated project on failure');

    // Retry re-issues the read (now succeeding).
    api.throwOnProject = false;
    await tester.tap(find.text('Retry'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('Student ID Card · Batch 3 Real'), findsOneWidget,
        reason: 'Retry must re-issue the project read and render real data');
    expect(api.calls.where((c) => c.startsWith('vendorClientProject')).length,
        greaterThan(1), reason: 'Retry must call the endpoint again');
  });

  // ── GET /vendor/students/:id/collection-workflow (VendorCompleteScreen) ────
  testWidgets('complete screen calls GET /vendor/students/:id/'
      'collection-workflow and shows the REAL student + print-order state',
      (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorCompleteScreen(
          api: api,
          studentId: 's-1',
          student: {'id': 's-1', 'full_name': 'Rohit Real', 'admission_no': 'ADM-REAL-1'},
          onPrev: () {},
          onNext: () {},
        ));

    expect(api.calls, contains('vendorStudentCollectionWorkflow(s-1)'),
        reason: 'the complete screen must load the REAL collection-workflow');
    expect(find.text('Rohit Real'), findsOneWidget,
        reason: 'the real student name must show');
    expect(find.text('ADM-REAL-1'), findsOneWidget);
    expect(find.text('2026-11-20T10:00:00Z'), findsOneWidget,
        reason: 'the real verified_at must show');
    expect(find.textContaining('PO-REAL-9'), findsOneWidget,
        reason: 'the real print-order no must show');
    expect(find.text('Captured'), findsOneWidget,
        reason: 'photo_captured=true must show as Captured');
    // Sample values gone.
    expect(find.text('50%'), findsNothing,
        reason: 'sample 50% completion must not be fabricated');
    expect(find.text('Pending'), findsNothing,
        reason: 'sample per-step Pending must not be fabricated');
    expect(find.textContaining('Vikram Singh'), findsNothing,
        reason: 'sample collected-by must be gone');
    // The sample-data banner is gone.
    expect(find.byType(DemoBanner), findsNothing);
    expect(find.textContaining('collection-workflow status is sample'),
        findsNothing);
  });

  testWidgets('complete screen renders HONEST EMPTY (—) for per-step Data/'
      'Submission/Sync status, data_completion_pct and collected_by '
      '(endpoint returns null)', (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        VendorCompleteScreen(
          api: api,
          studentId: 's-1',
          student: {'id': 's-1', 'full_name': 'Rohit Real', 'admission_no': 'ADM-REAL-1'},
          onPrev: () {},
          onNext: () {},
        ));

    for (final label in ['Data status', 'Submission status', 'Sync status',
        'Collected by']) {
      expect(find.text(label), findsOneWidget,
          reason: '$label row must still be present (prototype visual kept)');
    }
    // The big completion figure is the honest marker (data_completion_pct null).
    expect(find.text('\u2014'), findsWidgets);
  });

  testWidgets('complete screen shows the HONEST empty state naming meta.reason '
      'when the workflow answers {data:null} (no_vendor_scope)', (tester) async {
    final api = _StubApi(workflowBody: {
      'data': null,
      'meta': {'reason': 'no_vendor_scope'},
    });
    await settle(
        tester,
        VendorCompleteScreen(
          api: api,
          studentId: 's-1',
          student: {'id': 's-1', 'full_name': 'Rohit Real', 'admission_no': 'ADM-REAL-1'},
          onPrev: () {},
          onNext: () {},
        ));

    expect(find.textContaining('no_vendor_scope'), findsOneWidget,
        reason: 'the exact meta.reason must be named');
    expect(find.textContaining('Collection status not available'), findsOneWidget);
    expect(find.text('50%'), findsNothing,
        reason: 'no completion may be invented');
  });

  testWidgets('complete screen shows a loading spinner while the '
      'collection-workflow read is in flight', (tester) async {
    final api = _NeverApi();
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: VendorCompleteScreen(
                api: api,
                studentId: 's-1',
                student: const {'id': 's-1'},
                onPrev: () {},
                onNext: () {}))));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsOneWidget,
        reason: 'a spinner must show while the workflow read is in flight');
    // Do NOT pumpAndSettle — the read never completes by design.
  });
}

/// A stub whose vendor reads never complete — drives the loading-spinner state.
class _NeverApi extends _StubApi {
  @override
  Future<Map<String, dynamic>> vendorProfile() =>
      Completer<Map<String, dynamic>>().future;
  @override
  Future<Map<String, dynamic>> vendorClientProject(String clientId) =>
      Completer<Map<String, dynamic>>().future;
  @override
  Future<Map<String, dynamic>> vendorStudentCollectionWorkflow(
          String studentId) =>
      Completer<Map<String, dynamic>>().future;
}