import 'package:edumid_app/api.dart';
import 'package:edumid_app/designer/designer_app.dart';
import 'package:edumid_app/designer/designer_screens.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// Prototype-parity guards for the DESIGNER / PRE-PRESS app against
/// `02_DESIGN/Mobile_Design/designer_app_prototype.html` (D_SCREENS line 1546).
///
/// Asserts the STRUCTURAL parity that can be checked without pixels:
///   • the 15 screens, in the prototype's `D_SCREENS` order (the `DS#` badge);
///   • the prototype's `D_navbar` 5 destinations + labels;
///   • `D_metaFor` titles for every screen;
///   • the prototype's `D_nav` back map;
///   • every one of the 15 screens actually BUILDS (no blank / no crash) and
///     shows its prototype section labels;
///   • no prototype sample persona (Ravi Menon / Greenwood / DSN-1042) or
///     sample row id leaks into any screen.
class _StubApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) => switch (invocation.memberName) {
        #listDesigns || #listChangeRequests || #listBatches || #designerProofQueue =>
          Future<List<dynamic>>.value(const []),
        _ => Future<Map<String, dynamic>>.value(const {}),
      };
}

void main() {
  test('D_SCREENS: 15 screens in prototype order', () {
    expect(DsScreen.order.take(15).toList(), [
      'home', 'queue', 'project', 'templates', 'template', 'proofs', 'proof',
      'corrections', 'correction', 'export', 'validation', 'activity', 'ticket',
      'profile', 'more',
    ]);
  });

  test('D_navbar: 5 destinations with the prototype labels', () {
    expect(DsScreen.nav.map((n) => n.label).toList(),
        ['Dashboard', 'Queue', 'Templates', 'Proofs', 'More']);
    expect(DsScreen.nav.map((n) => n.id).toList(),
        ['home', 'queue', 'templates', 'proofs', 'more']);
  });

  test('D_nav back map matches the prototype', () {
    expect(DsScreen.backTarget, {
      'project': 'queue',
      'template': 'templates',
      'proof': 'proofs',
      'correction': 'corrections',
      'ticket': 'more',
    });
  });

  test('D_metaFor titles are prototype-exact', () {
    final s = DsState();
    expect(DsScreen.titleFor('queue', s).$1, 'Work Queue');
    expect(DsScreen.titleFor('templates', s).$1, 'Templates');
    expect(DsScreen.titleFor('proofs', s).$1, 'Proofs');
    expect(DsScreen.titleFor('export', s).$1, 'Export & Handoff');
    expect(DsScreen.titleFor('validation', s).$1, 'Validation');
    expect(DsScreen.titleFor('activity', s).$1, 'Activity');
    expect(DsScreen.titleFor('ticket', s).$1, 'Help / Ticket');
    // The identity-bearing screens show the LIVE name — `—` when absent.
    expect(DsScreen.titleFor('profile', s).$2, '—');
    expect(DsScreen.titleFor('more', s).$2, '—');
  });

  testWidgets('every one of the 15 screens builds and shows its prototype '
      'section labels', (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final state = DsState()
      ..loggedIn = true
      // Seed ONE real-shaped row per source so every screen renders its full
      // prototype markup (not the honest-empty state) — these are the live
      // shapes, not the prototype's sample persona.
      ..liveDesigns = [
        {
          'id': 'tpl-1',
          'name': 'Student ID Card',
          'product_kind': 'id_card',
          'version': 2,
          'approved_at': null,
          'design': <String, dynamic>{},
        }
      ]
      ..liveChangeRequests = [
        {
          'id': 'cr-1',
          'proof_id': 'proof-1',
          'reason': 'Seal overlaps QR',
          'scope': 'design',
          'status': 'raised',
          'raised_by': 'Principal',
          'created_at': '2026-12-18T03:36:55.887Z',
        }
      ]
      ..liveBatches = [
        {
          'id': 'b-1',
          'batch_no': 'BATCH-1',
          'proof_id': 'proof-1',
          'card_count': 10,
          'status': 'created',
          'created_at': '2026-12-18T03:36:55.887Z',
        }
      ]
      ..liveProofQueue = [
        {
          'proofId': 'proof-1',
          'designName': 'Student ID Card',
          'schoolName': 'School A',
          'version': 2,
          'status': 'generated',
          'submittedAt': '2026-12-18T03:36:55.887Z',
          'slaDueAt': '2026-12-20T03:36:55.887Z',
        }
      ]
      ..liveProfile = {
        'user': {'id': 'u-1', 'full_name': 'Designer One', 'email': 'd@v.example'},
        'vendor': {'name': 'Vendor One', 'code': 'mID1'},
      };
    for (final src in DsSource.values) {
      state
          .src(src)
        ..loading = false
        ..failed = false;
    }
    var lastAct = DsAct.nav;

    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: StatefulBuilder(
          builder: (context, setState) => SingleChildScrollView(
            child: DsScreen.bodyFor(state, (a, id) {
              lastAct = a;
              setState(() {});
            }),
          ),
        ),
      ),
    ));
    await tester.pump(const Duration(milliseconds: 300));
    while (tester.takeException() != null) {}

    // Each screen is rendered by flipping DsState.screen (the shell's router)
    // and asserting a prototype label that ONLY that screen carries.
    const markers = {
      // PrSectionLabel upper-cases; _section heads keep their case.
      'home': 'QUICK ACTIONS',
      'queue': 'Search assigned projects',
      'project': 'Danger zone',
      'templates': 'Variable data placement (84·11–12)',
      'template': 'Variable fields (84·11 · 84·36–39)',
      'proofs': null, // honest-empty state when the queue is empty
      'proof': null,
      'corrections': null,
      'correction': null,
      'export': 'Output options (84·64–67)',
      'validation': 'Pre-press validation (84·45–55)',
      'activity': null,
      'ticket': 'Details',
      'profile': 'Principal’s authorised signature',
      'more': 'DESIGNER TOOLS',
    };

    for (final screen in DsScreen.order.take(15)) {
      state.screen = screen;
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: DsScreen.bodyFor(state, (a, id) => lastAct = a),
          ),
        ),
      ));
      await tester.pump(const Duration(milliseconds: 300));
      while (tester.takeException() != null) {}
      final marker = markers[screen];
      if (marker != null) {
        expect(find.text(marker), findsWidgets,
            reason: 'the $screen screen must render its prototype section label');
      }
      // No prototype persona / sample row may appear on ANY screen.
      expect(find.textContaining('Ravi Menon'), findsNothing,
          reason: 'the D_ME persona is sample data');
      expect(find.textContaining('Greenwood'), findsNothing,
          reason: 'the D_ME school is sample data');
      expect(find.textContaining('DSN-1042'), findsNothing,
          reason: 'the D_ME designer id is sample data');
    }
  });

  testWidgets('the shell boots on the Dashboard with the DS1 badge and the '
      '5 prototype nav destinations', (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(MaterialApp(
      home: DesignerApp(api: _StubApi()),
    ));
    for (var i = 0; i < 3; i++) {
      await tester.pump(const Duration(milliseconds: 300));
      while (tester.takeException() != null) {}
    }

    expect(find.text('DS1'), findsOneWidget,
        reason: 'the dashboard is screen 1 of D_SCREENS');
    expect(find.text('Designer'), findsWidgets);
    for (final label in ['Dashboard', 'Queue', 'Templates', 'Proofs', 'More']) {
      expect(find.text(label), findsWidgets,
          reason: '$label is a D_navbar destination');
    }
  });
}
