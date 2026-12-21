import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_app.dart';
import 'package:edumid_app/parent/parent_data.dart';
import 'package:edumid_app/parent/parent_live.dart';
import 'package:edumid_app/parent/parent_screens.dart';

/// Wiring regression guards for the PARENT console endpoints that already had
/// [Api] client methods but were NOT wired to any screen:
///
///   GET /parent/profile      -> [Api.parentProfile]      (home hero, verify)
///   GET /parent/wards        -> [Api.parentWards]        (ward chips/lists)
///   GET /parent/attendance   -> [Api.parentAttendance]   (attendance screen)
///   GET /parent/id-card-status-> [Api.parentIdCardStatus] (id-card + home status)
///   GET /parent/proofs       -> [Api.parentProofs]       (verify + home status)
///   GET /parent/notices      -> [Api.parentNotices]      (notices screen)
///   GET /parent/corrections  -> [Api.parentCorrections]  (correction screen)
///   GET /parent/transport    -> [Api.parentTransport]    (bus screen, honest-empty)
///   GET /parent/social-cards -> [Api.parentSocialCards]  (social screen, honest-empty)
///
/// The screens used to render prototype sample data from `parent_data.dart`
/// (Rakesh Sharma / Aarav Sharma / Green Valley Public School). They now load
/// the REAL server values. Honesty rules asserted here:
///   • real endpoint values are shown verbatim (parent fullName, ward name,
///     proof version/status, notice title, correction field/status,
///     attendance counts, photo status);
///   • fields the endpoint does NOT return (relation, school name, session,
///     blood group, DOB, gender, guardians, address, workflow timeline,
///     activity, live bus route) render the honest empty marker `—` — never
///     the old sample values;
///   • honest-empty sections (transport / social-cards) show the honest
///     unavailable state, never invented rows;
///   • the app shell shows a loading skeleton, a hard error + Retry on a
///     failed profile read, and an honest "No wards linked" state.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// teacher/staff wiring tests) records the calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({
    this.throwOnProfile = false,
    this.hangOnProfile = false,
    this.emptyWards = false,
    this.emptyTransport = false,
  });

  bool throwOnProfile;
  final bool hangOnProfile;
  final bool emptyWards;
  final bool emptyTransport;
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> parentProfile() async {
    calls.add('parentProfile');
    if (hangOnProfile) return Completer<Map<String, dynamic>>().future;
    if (throwOnProfile) throw Exception('network down');
    return {
      'data': {
        'id': 'u-1',
        'fullName': 'Rakesh Realname',
        'email': 'rakesh.real@gvps.edu',
        'phone': '+91 98123 45543',
        'status': 'active',
        'role': 'parent',
        'clientId': 'client-uuid-1',
        'createdAt': '2026-01-01T00:00:00Z',
      }
    };
  }

  @override
  Future<List<dynamic>> parentWards() async {
    calls.add('parentWards');
    if (emptyWards) return const [];
    return [
      {
        'id': 'ward-uuid-1',
        'full_name': 'Aarav Sharma',
        'class_name': 'Class 10-A',
        'admission_no': 'ADM-2024-0871',
        'roll_no': '10A-23',
        'status': 'active',
        'class_id': 'cls-1',
      },
    ];
  }

  @override
  Future<List<dynamic>> parentAttendance({int limit = 60}) async {
    calls.add('parentAttendance');
    return [
      {
        'id': 'a1', 'studentId': 'ward-uuid-1', 'classId': 'cls-1',
        'date': '2026-11-03T00:00:00Z', 'period': '1', 'status': 'present',
        'studentName': 'Aarav Sharma',
      },
      {
        'id': 'a2', 'studentId': 'ward-uuid-1', 'classId': 'cls-1',
        'date': '2026-11-04T00:00:00Z', 'period': '1', 'status': 'absent',
        'studentName': 'Aarav Sharma',
      },
    ];
  }

  @override
  Future<List<dynamic>> parentIdCardStatus() async {
    calls.add('parentIdCardStatus');
    return [
      {
        'id': 'ward-uuid-1',
        'fullName': 'Aarav Sharma',
        'admissionNo': 'ADM-2024-0871',
        'hasPhoto': true,
      },
    ];
  }

  @override
  Future<List<dynamic>> parentProofs() async {
    calls.add('parentProofs');
    return [
      {
        'id': 'p1', 'projectId': 'pr-1', 'version': 2, 'status': 'sent',
        'createdAt': '2026-11-21T14:32:00Z', 'studentId': 'ward-uuid-1',
        'studentName': 'Aarav Sharma',
      },
    ];
  }

  @override
  Future<List<dynamic>> parentNotices() async {
    calls.add('parentNotices');
    return [
      {
        'id': 'n1', 'title': 'Mid-Term Examination Schedule Released',
        'body': 'Class 10 mid-term exams begin 12 Jan 2027.',
        'createdBy': 'u-9', 'createdAt': '2026-12-01T09:40:00Z',
      },
    ];
  }

  @override
  Future<List<dynamic>> parentCorrections() async {
    calls.add('parentCorrections');
    return [
      {
        'id': 'CR-2211', 'studentId': 'ward-uuid-1', 'classId': 'cls-1',
        'projectId': 'pr-1', 'field': 'Blood Group', 'oldValue': 'O+',
        'newValue': 'B+', 'evidenceRef': null, 'raisedBy': 'u-1',
        'raisedByRole': 'parent', 'status': 'accepted',
        'createdAt': '2026-11-20T11:05:00Z', 'teacherApprovedAt': null,
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> parentTransport() async {
    calls.add('parentTransport');
    if (emptyTransport) return {'data': []};
    // Real contract (backend bd0a25d, P1-5 safeguard 3): the parent's OWN
    // child's bus — route/driver/vehicle/trip-status identity ONLY. No ETA,
    // speed, next-stop, capacity, pickup/drop times, stops, or GPS coords.
    return {
      'data': [
        {
          'studentId': 'ward-uuid-1',
          'studentName': 'Aarav Sharma',
          'route': 'Route 7 · North Campus',
          'driverId': 'drv-1',
          'driverName': 'Manoj Verma',
          'vehicle': 'MH-12 AB 9021',
          'tripActive': true,
        },
      ],
    };
  }

  @override
  Future<Map<String, dynamic>> transportLiveMe() async {
    calls.add('transportLiveMe');
    if (emptyTransport) return {'data': []};
    // Real live shape (verified on :3100, 2026-12-21): flat row, `fix` null
    // until the server has a fresh REAL coordinate.
    return {
      'data': [
        {
          'studentId': 'ward-uuid-1',
          'studentName': 'Aarav Sharma',
          'status': 'no_signal',
          'tripActive': false,
          'route': 'Route 7 · North Campus',
          'vehicle': 'MH-12 AB 9021',
          'driverId': 'drv-1',
          'driverName': 'Manoj Verma',
          'driverMobile': '9876500002',
          'lastFixAt': null,
          'fix': null,
          'stops': <dynamic>[],
          'etaSeconds': null,
          'school': {'name': 'EdumID Demo Public School', 'lat': null, 'lng': null},
        },
      ],
    };
  }

  @override
  Future<Map<String, dynamic>> parentSocialCards() async {
    calls.add('parentSocialCards');
    return {
      'data': [],
      'meta': {'available': false, 'reason': 'no-social-cards-table'},
    };
  }

  @override
  Future<Map<String, dynamic>> parentCalendar() async {
    calls.add('parentCalendar');
    return {
      'data': [],
      'meta': {'available': false, 'reason': 'no-calendar-table'},
    };
  }

  @override
  Future<Map<String, dynamic>> parentFees() async {
    calls.add('parentFees');
    return {
      'data': [],
      'meta': {'available': false, 'reason': 'no-parent-fees-table'},
    };
  }

  @override
  Future<Map<String, dynamic>> notifications() async {
    calls.add('notifications');
    return {
      'notifications': [
        {
          'id': 'nt-1', 'title': 'ID card proof ready for review',
          'body': 'Front and back proof v2 is ready.', 'created_at': null,
          'status': 'unread',
        },
      ],
      'unread': 1,
    };
  }
}

void main() {
  const kEmpty = '\u2014';

  /// Builds a [ParLiveController] from the stub, loads it, and pumps [build]
  /// inside an [AnimatedBuilder] so the screen rebuilds when data lands.
  Future<ParLiveController> pumpLive(
      WidgetTester tester, Api api, Widget Function(ParLiveController) build) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    final c = ParLiveController(api);
    await c.load();
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: AnimatedBuilder(
                animation: c, builder: (_, __) => build(c)))));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    return c;
  }

  ParWard wardOf(ParLiveController c) => liveParWard(c, c.wards.first);

  testWidgets('HOME loads GET /parent/profile + /parent/wards + '
      '/parent/id-card-status and shows the REAL identity + ward + status',
      (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentHomeScreen(
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          onSelectWard: (_) {},
          live: c,
          api: api,
        ));

    // Real endpoints were read.
    expect(api.calls, contains('parentProfile'));
    expect(api.calls, contains('parentWards'));
    expect(api.calls, contains('parentIdCardStatus'));
    expect(api.calls, contains('parentProofs'));
    // Real parent identity, not the prototype sample.
    expect(find.text('Hi, Rakesh'), findsOneWidget,
        reason: 'the hero must greet the real fullName first name');
    expect(find.text('Rakesh Sharma'), findsNothing,
        reason: 'the prototype sample parent name must be gone');
    // Real ward (phone-matched), not the prototype sample ward. The ward
    // chips render the first name; the full name also appears in the ID-card
    // next-steps preview.
    expect(find.text('Aarav'), findsWidgets,
        reason: 'the real ward first name must be shown in the ward chip');
    // Real photo status from /parent/id-card-status (hasPhoto:true).
    expect(find.text('Captured'), findsWidgets,
        reason: 'the real hasPhoto must drive the photo status');
    // Real proof status, verbatim from /parent/proofs.
    expect(find.text('sent'), findsWidgets,
        reason: 'the real proof status must be shown verbatim');
    // Honest empty for fields no endpoint returns (school, session, relation).
    expect(find.text('$kEmpty · $kEmpty'), findsOneWidget,
        reason: 'relation/school render the honest empty marker');
    // The transport honest-empty banner is below the fold on HOME; the BUS
    // screen test asserts the full honest-empty transport rendering.
    // The prototype sample school must not be fabricated.
    expect(find.text('Green Valley Public School'), findsNothing);
  });

  testWidgets('ATTENDANCE loads GET /parent/attendance and shows the REAL '
      'month stats (not the prototype Aug–Nov mock)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentAttendanceScreen(
          ward: wardOf(c),
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          onSelectWard: (_) {},
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
        ));

    expect(api.calls, contains('parentAttendance'));
    // 2 real records: 1 present + 1 absent in Nov 2026 → 50%.
    expect(find.text('1'), findsWidgets, reason: 'present count = 1');
    expect(find.text('50%'), findsWidgets,
        reason: 'real pct = round(1/2*100) = 50% (month card + trend)');
    expect(find.text('Total working days: 2'), findsOneWidget,
        reason: 'real record count must be shown');
    expect(find.text('Nov 2026'), findsWidgets,
        reason: 'the real month (from att_date) must be shown (card + trend)');
    expect(find.text('Aug 2026'), findsNothing,
        reason: 'the prototype sample months must be gone');
  });

  testWidgets('ATTENDANCE shows the HONEST empty state when the endpoint '
      'returns no records for the ward', (tester) async {
    final api = _NoAttendanceApi();
    await pumpLive(tester, api, (c) => ParentAttendanceScreen(
          ward: wardOf(c),
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          onSelectWard: (_) {},
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
        ));

    expect(find.text('No attendance records'), findsOneWidget,
        reason: 'no records must show the honest empty state');
    expect(find.textContaining('honest empty'), findsOneWidget);
    expect(find.text('100%'), findsNothing,
        reason: 'no attendance % may be invented');
  });

  testWidgets('NOTICES loads GET /parent/notices and shows the REAL notice '
      'title (prototype sample notices gone)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentNoticesScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
        ));

    expect(api.calls, contains('parentNotices'));
    expect(find.text('Mid-Term Examination Schedule Released'), findsOneWidget,
        reason: 'the real notice title must be shown');
    expect(find.text('Annual Sports Day — Volunteers Needed'), findsNothing,
        reason: 'the prototype sample notice must be gone');
  });

  testWidgets('CORRECTION loads GET /parent/corrections and shows the REAL '
      'request (prototype CR-2087 gone, real CR-2211 shown)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentCorrectionScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
          api: api,
        ));

    expect(api.calls, contains('parentCorrections'));
    expect(find.textContaining('CR-2211'), findsOneWidget,
        reason: 'the real correction id must be shown');
    expect(find.textContaining('Blood Group'), findsWidgets);
    expect(find.textContaining('accepted'), findsOneWidget,
        reason: 'the real status must be shown verbatim');
    expect(find.textContaining('CR-2087'), findsNothing,
        reason: 'the prototype sample correction must be gone');
  });

  testWidgets('VERIFY loads GET /parent/proofs and shows the REAL proof '
      'version/status; co-guardians render honest empty', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentVerifyScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
          api: api,
        ));

    expect(api.calls, contains('parentProofs'));
    expect(find.text('v2'), findsOneWidget,
        reason: 'the real proof version must be shown');
    expect(find.textContaining('Proof v2'), findsOneWidget);
    expect(find.textContaining('sent'), findsOneWidget,
        reason: 'the real proof status must be shown verbatim (in the proof pill)');
    // The signed-in parent's real identity (guardian title is "name · role").
    expect(find.textContaining('Rakesh Realname'), findsWidgets);
    // No endpoint returns the co-guardians → honest empty rows.
    expect(find.text('$kEmpty · $kEmpty · $kEmpty'), findsNWidgets(2),
        reason: 'mother/other guardian rows are honest empty');
    expect(find.text('Priya Sharma'), findsNothing,
        reason: 'the prototype sample guardian must be gone');
  });

  testWidgets('ID CARD loads the ward card-payload and shows the HONEST card '
      'until GET /parent/wards/:id/card-payload is live (no prototype '
      'blood/validTill, PHOTO MISSING, never a fabricated field)',
      (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentIdCardScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          api: api,
          liveWardId: c.wardLiveId(0),
          live: c,
        ));

    // The card-payload route is not live on the stub → honest not-live banner.
    expect(find.textContaining('could not be loaded'), findsOneWidget,
        reason: 'an unbuilt card-payload route must be named honestly');
    expect(find.text('PHOTO MISSING'), findsOneWidget,
        reason: 'no card photo is available → the honest marker, never a fake');
    // Prototype samples must be gone; the honest em-dash is the field value.
    expect(find.text('B+'), findsNothing,
        reason: 'the prototype sample blood group must be gone');
    expect(find.text('31 Mar 2027'), findsNothing,
        reason: 'the prototype sample valid-till must be gone');
    expect(find.textContaining('honest empty'), findsWidgets,
        reason: 'the workflow timeline is honest empty');
  });

  testWidgets('BUS renders the REAL live bus (GET /transport/live/me) with the '
      'honest status and never a fabricated position', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentBusScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
          api: api,
        ));

    expect(api.calls, contains('transportLiveMe'),
        reason: 'the bus screen must read the LIVE endpoint, not the old one');
    // Real route/driver/vehicle from the live row.
    expect(find.textContaining('Route 7 · North Campus'), findsWidgets,
        reason: 'the real assigned route must render, not a sample route');
    expect(find.textContaining('Manoj Verma'), findsWidgets,
        reason: 'the real driver name must render');
    expect(find.textContaining('MH-12 AB 9021'), findsWidgets,
        reason: 'the real vehicle must render');
    // status no_signal + fix null → honest chip, no guessed marker.
    expect(find.text('No signal'), findsWidgets,
        reason: 'a null fix must be labelled No signal, never Live');
    expect(find.text('No live position yet'), findsOneWidget,
        reason: 'no fix → the map must not draw a guessed position');
    expect(find.textContaining('Route 3 · Green Valley'), findsNothing,
        reason: 'the prototype sample route must not be fabricated');
  });

  testWidgets('BUS shows the honest "Bus assigned nahi hai" state when the '
      'ward has no transport assignment', (tester) async {
    final api = _StubApi(emptyTransport: true);
    await pumpLive(tester, api, (c) => ParentBusScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
          api: api,
        ));

    expect(api.calls, contains('transportLiveMe'));
    expect(find.text('Bus assigned nahi hai'), findsOneWidget,
        reason: 'no assignment → the honest state naming the gap');
    expect(find.textContaining('Route 7 · North Campus'), findsNothing);
    expect(find.textContaining('Route 3 · Green Valley'), findsNothing,
        reason: 'the prototype sample route must not be fabricated');
  });

  testWidgets('SOCIAL shows the HONEST empty cards (social-cards endpoint '
      'returns {data:[], meta.available:false})', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentSocialScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
        ));

    expect(api.calls, contains('parentSocialCards'));
    expect(find.text('No recognition cards'), findsOneWidget,
        reason: 'no social-cards table must show the honest empty state');
    expect(find.textContaining('no-social-cards-table'), findsOneWidget);
    expect(find.text('Proud Parent'), findsNothing,
        reason: 'the prototype sample recognition card must be gone');
  });

  testWidgets('WARDS shows the REAL wards (phone-matched) with a live note',
      (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentWardsScreen(
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          onSelectWard: (_) {},
          live: c,
        ));

    expect(api.calls, contains('parentWards'));
    expect(find.text('Aarav Sharma'), findsWidgets);
    expect(find.textContaining('GET /parent/wards'), findsOneWidget,
        reason: 'the ward note must describe the real phone-match resolution');
  });

  testWidgets('WARD DASH shows the REAL ward + honest details (address, DOB, '
      'blood are honest empty, not prototype samples)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentWardDashScreen(
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          onSelectWard: (_) {},
          live: c,
        ));

    expect(find.text('Aarav Sharma'), findsWidgets);
    expect(find.text('12, Green Park, Pune — 411001'), findsNothing,
        reason: 'the prototype sample address must be gone');
    expect(find.textContaining('No recent activity'), findsOneWidget,
        reason: 'activity is not returned by the endpoints → honest empty');
    expect(find.textContaining('Rakesh Realname'), findsWidgets,
        reason: 'the linked parent is the real profile name');
  });

  testWidgets('APP shell shows a loading skeleton while the reads are in '
      'flight (never the prototype sample)', (tester) async {
    final api = _StubApi(hangOnProfile: true);
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: ParentApp(api: api)));
    await tester.pump();
    expect(find.text('Rakesh Sharma'), findsNothing,
        reason: 'no prototype sample during loading');
    expect(find.text('Hi, Rakesh'), findsNothing,
        reason: 'no real identity before the read resolves');
    // Do NOT pumpAndSettle — the profile read never completes by design.
  });

  testWidgets('APP shell shows a hard error + Retry when the profile read '
      'fails, and Retry re-issues the read', (tester) async {
    final api = _StubApi(throwOnProfile: true);
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: ParentApp(api: api)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.textContaining('Could not load your profile'), findsOneWidget,
        reason: 'a failed identity read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text('Rakesh Sharma'), findsNothing,
        reason: 'no fabricated identity on failure');

    api.throwOnProfile = false;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('Hi, Rakesh'), findsOneWidget,
        reason: 'Retry must re-issue the reads and render the real identity');
  });

  testWidgets('APP shell shows the honest "No wards linked" state when the '
      'school has no phone-matched ward', (tester) async {
    final api = _StubApi(emptyWards: true);
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: ParentApp(api: api)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('No wards linked'), findsOneWidget,
        reason: 'no phone-matched ward must show the honest empty state');
    expect(find.text('Aarav Sharma'), findsNothing,
        reason: 'a fabricated ward must not appear');
  });

  // ── Round 2 prototype parity (screens 2-12, 2026-12-21) ────────────────
  // `parent_app_hermes.html`: wards `wardCard()` :3783-3801 + `PAR_searchBox()`
  // :3803-3808, attendance `attRing()` :3698 + `.cal-grid` :3720-3750,
  // verify `verifyChecklist()` :3931-3961, social `PAR_screenSocial()` :3505-3523,
  // ward-dash `trendCard()` :3973-3980, notices `wardChips()` :3762.

  testWidgets('WARDS renders the prototype ward card + working search '
      '(wardCard :3783, PAR_searchBox :3803)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentWardsScreen(
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          onSelectWard: (_) {},
          live: c,
        ));

    expect(find.text('Search name, class or admission no.'), findsOneWidget,
        reason: 'the prototype search box is part of the wards screen');
    expect(find.text('Open dashboard'), findsOneWidget);
    expect(find.text('Aarav Sharma'), findsWidgets);

    // The filter is real: a query that matches nothing shows the empty state
    // and its "Clear search" action.
    await tester.enterText(find.byType(TextField), 'zzz-no-match');
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('No wards match your search'), findsOneWidget);
    expect(find.text('Clear search'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'Aarav');
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Open dashboard'), findsOneWidget,
        reason: 'matching the ward name must bring the card back');
  });

  testWidgets('ATTENDANCE renders the prototype ring, week bars and month '
      'calendar from the REAL records (attRing :3698, cal-grid :3720)',
      (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentAttendanceScreen(
          ward: wardOf(c),
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          onSelectWard: (_) {},
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
        ));

    expect(find.text('present'), findsOneWidget,
        reason: 'the att-ring centre label');
    expect(find.text('Total working days: 2'), findsOneWidget);
    // `.cal-legend` — the five legend marks of the prototype (Present/Absent
    // also label the as-cells, so both appear more than once).
    expect(find.text('Weekend'), findsOneWidget);
    expect(find.text('Present'), findsWidgets);
    expect(find.text('Absent'), findsWidgets);
    expect(find.text('Nov 2026'), findsWidgets,
        reason: 'the calendar is derived from the two REAL November records');
  });

  testWidgets('VERIFY renders the prototype verification checklist with real '
      'Verified/Review pills (verifyChecklist :3931)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentVerifyScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
          api: api,
        ));

    expect(find.text('Verification checklist'), findsOneWidget);
    expect(find.textContaining('of 8 verified'), findsOneWidget);
    expect(find.text('Student name'), findsOneWidget);
    expect(find.text('Review'), findsWidgets,
        reason: 'fields the record does not return render Review, never a fake '
            'Verified');
  });

  testWidgets('SOCIAL renders the prototype recognition header, KPIs and '
      'share-consent switch (PAR_screenSocial :3505-3523)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentSocialScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
        ));

    expect(find.text('Recognition'), findsOneWidget);
    expect(find.text('Shareable'), findsOneWidget);
    expect(find.text('Shares'), findsOneWidget);
    expect(find.text('Share consent'), findsOneWidget);
    expect(find.text('No recognition cards'), findsOneWidget);
  });

  testWidgets('WARD DASH renders the prototype attendance-trend card '
      '(trendCard :3973)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentWardDashScreen(
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          onSelectWard: (_) {},
          live: c,
        ));

    expect(find.text('Attendance trend'), findsOneWidget);
    expect(find.text('Last 4 months'), findsOneWidget);
  });

  testWidgets('NOTICES carries the prototype ward chips when the parent has '
      'wards (wardChips :3762)', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentNoticesScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          live: c,
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          onSelectWard: (_) {},
        ));

    expect(find.text('Ward Notices'), findsOneWidget);
    // The chip carries the ward's first name (`.ward-chip`, :3776-3782).
    expect(find.text('Aarav'), findsOneWidget);
  });
}

/// Api whose attendance read returns no records — drives the honest empty.
class _NoAttendanceApi extends _StubApi {
  @override
  Future<List<dynamic>> parentAttendance({int limit = 60}) async {
    calls.add('parentAttendance');
    return const [];
  }
}

void _noop(String _) {}
void _noop2(String _, String __) {}
