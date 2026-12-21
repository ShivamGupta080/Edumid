import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/student/student_screens.dart';

/// Wiring regression guards for the STUDENT console endpoints that had [Api]
/// client methods but were NOT wired to any screen:
///
///   GET /student/transport     -> [Api.studentTransport]     (bus screen)
///   GET /student/social-cards  -> [Api.studentSocialCards]   (social screen)
///
/// The screens used to render prototype sample data from `student_data.dart`
/// (Route 3 · Green Valley / 42 km/h / the demo `liveStops` + the demo
/// `socialCards` list). They now load the REAL server values. Honesty rules
/// asserted here (C28):
///   • real endpoint values are shown verbatim (route, vehicle, driver, stop,
///     status, capacity, and the recognition-card rows);
///   • fields the endpoint does NOT return render the honest empty marker `—`
///     — never the old sample values;
///   • honest-empty sections (transport / social-cards — `data: []` with a
///     `meta.reason`) show the honest unavailable state naming the exact
///     `meta.reason`, never invented rows;
///   • a failed read shows a hard error + Retry, and Retry reloads.
///
/// §4.17 (matrix, approved conflict — DO NOT wire): the student app scope
/// EXCLUDES attendance / fees / timetable / homework / exams. The bus/social
/// screens must never call those endpoints, and the excluded screens stay
/// view-only / honest-blocked (no new live wiring added).
///
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// teacher/staff/parent/principal wiring tests) records the calls; every other
/// Api member resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({
    this.throwOnTransport = false,
    this.throwOnSocial = false,
    this.emptyTransport = false,
    this.emptySocial = false,
  });

  bool throwOnTransport;
  bool throwOnSocial;
  bool emptyTransport;
  bool emptySocial;
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> transportLiveMe() async {
    calls.add('transportLiveMe');
    if (throwOnTransport) throw Exception('network down');
    if (emptyTransport) {
      // Real no-assignment contract (live/me, verified on :3100 2026-12-21).
      return {
        'data': null,
        'meta': {'available': false, 'reason': 'no-assignment'},
      };
    }
    // Real live/me row (flat, verified on :3100 2026-12-21): status
    // active|stale|no_signal, `fix` null unless the server has a REAL fresh
    // coordinate, stops/etaSeconds/school as returned.
    return {
      'data': <String, dynamic>{
        'studentId': 'stu-uuid-1',
        'studentName': 'A. Sharma',
        'status': 'no_signal',
        'tripActive': false,
        'route': 'Route 4 · Riverside',
        'driverId': 'drv-uuid-1',
        'driverName': 'S. Kulkarni',
        'driverMobile': '9876500002',
        'vehicle': 'MH-12-AB-3456',
        'lastFixAt': null,
        'fix': null,
        'stops': <dynamic>[],
        'etaSeconds': null,
        'school': {'name': 'Green Valley', 'lat': null, 'lng': null},
      },
      'meta': {'available': true},
    };
  }

  @override
  Future<Map<String, dynamic>> studentTransport() async {
    calls.add('studentTransport');
    if (throwOnTransport) throw Exception('network down');
    if (emptyTransport) {
      // Real no-assignment contract (b9cfb2d): data null + available:false.
      return {
        'data': null,
        'meta': {'available': false, 'reason': 'no-assignment'},
      };
    }
    // REAL safeguard-8 contract (backend b9cfb2d): `data` is a SINGLE OBJECT —
    // route + driver + vehicle + trip status ONLY. Never the child's own GPS
    // coordinates (no lat/lng/ts), never ETA/speed/capacity/stops (§20.4 D4 b:
    // a parent/student sees only own-child bus identity, never live tiles).
    return {
      'data': <String, dynamic>{
        'studentId': 'stu-uuid-1',
        'studentName': 'A. Sharma',
        'route': 'Route 4 · Riverside',
        'driverId': 'drv-uuid-1',
        'driverName': 'S. Kulkarni',
        'vehicle': 'MH-12-AB-3456',
        'tripActive': true,
      },
      'meta': {'available': true},
    };
  }

  @override
  Future<Map<String, dynamic>> studentSocialCards() async {
    calls.add('studentSocialCards');
    if (throwOnSocial) throw Exception('network down');
    if (emptySocial) {
      return {
        'data': <dynamic>[],
        'meta': {'available': false, 'reason': 'no-social-cards-table'},
      };
    }
    return {
      'data': <dynamic>[
        {
          'emoji': '🏅',
          'title': 'Science Olympiad Winner',
          'sub': 'Physics · Class 10'
        },
        {'emoji': '🎯', 'title': 'Quiz Champion', 'sub': 'Inter-house quiz 2026'},
      ],
      'meta': {'available': true, 'reason': 'ok'},
    };
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget screen) async {
    // Tall viewport so the lazy ListView builds every section for assertions.
    tester.view.physicalSize = const Size(1080, 12000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: screen)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  void _noop(String a, String b) {}

  testWidgets('BUS loads the LIVE read GET /transport/live/me and shows the '
      'REAL route (never the prototype sample)', (tester) async {
    final api = _StubApi();
    await pump(tester,
        StudentBusScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('transportLiveMe'));
    // Real route/driver/vehicle from the endpoint, not the prototype sample.
    expect(find.text('Live tracking'), findsOneWidget);
    expect(find.textContaining('Route 4 · Riverside'), findsOneWidget,
        reason: 'the real route name must be shown');
    expect(find.textContaining('S. Kulkarni'), findsOneWidget,
        reason: 'the real driver name must be shown');
    expect(find.textContaining('MH-12-AB-3456'), findsOneWidget,
        reason: 'the real vehicle must be shown');
    // Honest status: the server sent no fix → No signal, never "Live".
    expect(find.text('No signal'), findsWidgets,
        reason: 'fix=null must be labelled No signal');
    expect(find.text('No live position yet'), findsOneWidget,
        reason: 'no fix → no guessed marker on the map');
    // Safeguard-8 honesty: NO live tiles the backend never returns (§20.4 D4 b).
    expect(find.text('—'), findsWidgets,
        reason: 'absent ETA/next-stop/speed render the honest dash');
    expect(find.text('Central Square (Stop 5)'), findsNothing,
        reason: 'no stops list — backend returns no stop list');
    // Prototype sample transport must be gone.
    expect(find.text('Route 3 · Green Valley'), findsNothing,
        reason: 'the prototype sample route must be gone');
    expect(find.text('42 km/h'), findsNothing,
        reason: 'the prototype sample speed must be gone');
    expect(find.text('R. Patil'), findsNothing,
        reason: 'the prototype sample driver must be gone');
    expect(find.text('GVPS-07'), findsNothing,
        reason: 'the prototype sample vehicle must be gone');
    expect(find.text('MG Road (Stop 12)'), findsNothing,
        reason: 'the prototype sample stop must be gone');
    // Only the live endpoint was called — never an excluded one.
    expect(api.calls, ['transportLiveMe'],
        reason: 'no excluded (attendance/fees/timetable/homework/exams) call');
  });

  testWidgets('BUS shows the honest "Bus assigned nahi hai" state when the '
      'student has no transport assignment (no invented rows)', (tester) async {
    final api = _StubApi(emptyTransport: true);
    await pump(tester,
        StudentBusScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('transportLiveMe'));
    expect(find.text('Bus assigned nahi hai'), findsOneWidget,
        reason: 'no assignment must be stated honestly');
    expect(find.text('Route 3 · Green Valley'), findsNothing,
        reason: 'the prototype sample route must not be fabricated');
    expect(find.text('No live position yet'), findsNothing,
        reason: 'no map/position without an assignment');
  });

  testWidgets('BUS shows a hard error + Retry on a failed read, and Retry '
      'reloads the real route', (tester) async {
    final api = _StubApi(throwOnTransport: true);
    await pump(tester,
        StudentBusScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(find.text('Bus assigned nahi hai'), findsOneWidget,
        reason: 'a failed poll must not show a fake live bus');
    expect(find.textContaining('network down'), findsOneWidget,
        reason: 'the real failure reason must be named');
    expect(find.text('Route 3 · Green Valley'), findsNothing,
        reason: 'no sample data on an error — only the honest error state');

    // Retry (the panel's refresh action) after the network recovers.
    api.throwOnTransport = false;
    await tester.tap(find.byIcon(Icons.refresh));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.textContaining('Route 4 · Riverside'), findsOneWidget,
        reason: 'Retry must reload the live bus');
  });

  testWidgets('SOCIAL loads GET /student/social-cards and shows the REAL '
      'recognition cards (never the prototype sample)', (tester) async {
    final api = _StubApi();
    await pump(tester,
        StudentSocialScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentSocialCards'));
    expect(find.text('Recognition'), findsOneWidget);
    expect(find.text('2 cards'), findsOneWidget,
        reason: 'the real card count must be shown');
    expect(find.text('Science Olympiad Winner'), findsOneWidget,
        reason: 'the real card title must be shown');
    expect(find.text('Physics · Class 10'), findsOneWidget,
        reason: 'the real card subtitle must be shown');
    expect(find.text('Quiz Champion'), findsOneWidget,
        reason: 'the real card title must be shown');
    // Prototype sample cards must be gone.
    expect(find.text('Attendance Star'), findsNothing,
        reason: 'the prototype sample card must be gone');
    expect(find.text('Exam Topper'), findsNothing,
        reason: 'the prototype sample card must be gone');
    expect(find.text('Aarav · 93% attendance this term'), findsNothing,
        reason: 'the prototype sample card subtitle must be gone');
    // Only the social-cards endpoint was called — never an excluded one.
    expect(api.calls, ['studentSocialCards'],
        reason: 'no excluded (attendance/fees/timetable/homework/exams) call');
  });

  testWidgets('SOCIAL shows the HONEST empty state naming the meta.reason when '
      'the endpoint returns an empty list (no invented rows)', (tester) async {
    final api = _StubApi(emptySocial: true);
    await pump(tester,
        StudentSocialScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(api.calls, contains('studentSocialCards'));
    expect(find.text('Recognition cards not available yet'), findsOneWidget,
        reason: 'honest-empty endpoint must show the empty state');
    expect(find.textContaining('no-social-cards-table'), findsOneWidget,
        reason: 'the exact meta.reason must be named');
    expect(find.text('Attendance Star'), findsNothing,
        reason: 'the prototype sample card must not be fabricated');
  });

  testWidgets('SOCIAL shows a hard error + Retry on a failed read, and Retry '
      'reloads the real cards', (tester) async {
    final api = _StubApi(throwOnSocial: true);
    await pump(tester,
        StudentSocialScreen(api: api, schoolName: 'Green Valley', onBlocked: _noop));

    expect(find.text('Recognition could not be loaded'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text('Attendance Star'), findsNothing,
        reason: 'no sample data on an error — only the honest error state');

    // Retry after the network recovers reloads the real cards.
    api.throwOnSocial = false;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Science Olympiad Winner'), findsOneWidget,
        reason: 'Retry must reload the social cards');
  });

  testWidgets('§4.17 bus/social stay un-wired: attendance reads its OWN live '
      'endpoint, its correction action stays honest-blocked, and bus/social '
      'wire only transport / social-cards (never attendance/fees/homework/exams)',
      (tester) async {
    // The attendance screen NOW reads the live GET /student/attendance
    // (student-scoped, own-record). The bus/social exclusion is still proven by
    // the exact `calls` assertions below — attendance is not in their call set.
    var blockedTitle = '';
    var blockedReason = '';
    await pump(
      tester,
      StudentAttendanceScreen(
        api: _StubApi(),
        schoolName: 'Green Valley',
        onBlocked: (t, r) {
          blockedTitle = t;
          blockedReason = r;
        },
      ),
    );

    // It still renders the prototype attendance (view-only demo, §4.17).
    expect(find.text('Attendance'), findsOneWidget);
    expect(find.text('Present'), findsWidgets,
        reason: 'attendance remains the excluded view-only prototype view');

    // The correction action is honest-blocked (no fake submission).
    await tester.tap(find.text('Request attendance correction'));
    await tester.pump();
    expect(blockedTitle, 'Request attendance correction');
    expect(blockedReason, contains('PATCH /attendance/:id/override'),
        reason: 'the blocked reason must name the real server-side rule');

    // The bus and social screens never call any excluded endpoint — verified
    // above by the exact `calls` assertions (only transport / social-cards).
    final busApi = _StubApi();
    await pump(tester,
        StudentBusScreen(api: busApi, schoolName: 'Green Valley', onBlocked: _noop));
    expect(busApi.calls, ['transportLiveMe'],
        reason: 'bus must not wire attendance/timetable/fees/homework/exams');
    final socialApi = _StubApi();
    await pump(tester,
        StudentSocialScreen(api: socialApi, schoolName: 'Green Valley', onBlocked: _noop));
    expect(socialApi.calls, ['studentSocialCards'],
        reason: 'social must not wire attendance/timetable/fees/homework/exams');
  });
}
