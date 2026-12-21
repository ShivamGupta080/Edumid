import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/core/widgets/hermes_cards.dart';
import 'package:edumid_app/vendor/vendor_screens.dart';

/// Wiring regression guards for the vendor HOME identity hero (profile header)
/// lane (RBAC Phase E · C28 spot): the home hero previously read the
/// [VendorData] SAMPLE identity (name / role / FE id / vendor code / vendor).
/// It now loads the caller's REAL identity from `GET /vendor/profile`
/// ([Api.vendorProfile]):
///
///   • the hero renders the LIVE full_name + email + vendor org (name/status)
///     verbatim;
///   • fields the endpoint returns `null` (or does not return) render the
///     honest empty marker `—` — never a sample/fabricated value;
///   • an honest-empty `{data:null, meta:{reason}}` answer shows the exact
///     meta.reason and invents nothing;
///   • the OLD sample identity (Vikram Singh / Field Executive / FE-2026-114 /
///     SIS-2201 / Sunrise ID Studio / vikram.s@sunriseid.in) is gone;
///   • a failed read shows PrError + Retry, and Retry re-issues the read;
///   • loading shows a spinner.
/// A hand-rolled `implements Api` stub records the calls; every other Api
/// member resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({this.profileBody, this.throwOnProfile = false});

  Map<String, dynamic>? profileBody;
  bool throwOnProfile;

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
    'meta': {'reason': 'Only identity + vendor-org fields exist in the schema.'},
  };
}

/// A read that never completes — for the loading-spinner assertion.
class _NeverApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> vendorProfile() =>
      Completer<Map<String, dynamic>>().future;

  // The home also reads the aggregate overview + user notifications; keep
  // those in flight too so the whole home shows the honest loading state.
  @override
  Future<Map<String, dynamic>> vendorOverview() =>
      Completer<Map<String, dynamic>>().future;

  @override
  Future<Map<String, dynamic>> notifications() =>
      Completer<Map<String, dynamic>>().future;
}

void main() {
  // Tall viewport so the long ListView builds the hero (and the rows below).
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

  Widget home(_StubApi api) => VendorHomeScreen(
        api: api,
        schoolCount: 3,
        onNav: (_) {},
        onBlocked: (String t, String r) {},
      );

  Finder inHero(String text) =>
      find.descendant(of: find.byType(HermesHero), matching: find.text(text));

  // ── LIVE identity ──────────────────────────────────────────────────────────
  testWidgets('home hero calls GET /vendor/profile and shows the LIVE '
      'full_name + email + vendor org verbatim', (tester) async {
    final api = _StubApi();
    await settle(tester, home(api));

    expect(api.calls, contains('vendorProfile'),
        reason: 'the home hero must load from GET /vendor/profile');
    // Live identity + vendor org, verbatim.
    expect(inHero('Vikram Real'), findsOneWidget,
        reason: 'real full_name must show in the hero');
    expect(inHero('vikram.real@sunriseid.in'), findsOneWidget,
        reason: 'real email must show in the hero');
    expect(inHero('Sunrise ID Studio Real'), findsOneWidget,
        reason: 'real vendor org name must show in the hero');
    expect(inHero('active'), findsWidgets,
        reason: 'real vendor status must show in the hero');
  });

  // ── Honest em-dash for absent fields ───────────────────────────────────────
  testWidgets('home hero renders HONEST — for fields /vendor/profile returns '
      'null or does not return (never a sample identity)', (tester) async {
    final api = _StubApi(profileBody: {
      'data': {
        // full_name / email / phone / status absent; vendor name/kind/status
        // absent — the schema stores only identity + vendor-org for a vendor.
        'user': {'id': 'u-1'},
        'vendor': {'id': 'v-1'},
        'school': null,
        'personal_info': null,
        'emergency_contact': null,
        'signature': null,
      },
      'meta': {'reason': 'Only identity + vendor-org fields exist.'},
    });
    await settle(tester, home(api));

    // The hero renders the honest empty marker for every absent identity field
    // (initials, name, sub-email and both chips).
    expect(
        find.descendant(
            of: find.byType(HermesHero), matching: find.text('\u2014')),
        findsNWidgets(5),
        reason: 'initials, name, email and both chips must render the em-dash');
    expect(find.text('Vikram Real'), findsNothing,
        reason: 'no identity may be invented for absent fields');
    expect(find.text('Vikram Singh'), findsNothing,
        reason: 'no sample identity may leak');
  });

  // ── No VendorData sample identity leak ─────────────────────────────────────
  testWidgets('home hero leaks NO VendorData sample identity', (tester) async {
    final api = _StubApi();
    await settle(tester, home(api));

    // Sample identity from vendor_data.dart must be gone from the hero.
    expect(find.text('Vikram Singh'), findsNothing,
        reason: 'sample name must not be fabricated');
    expect(find.text('Field Executive'), findsNothing,
        reason: 'sample role must not be fabricated');
    expect(find.textContaining('FE-2026-114'), findsNothing,
        reason: 'sample FE id must not be fabricated');
    expect(find.textContaining('SIS-2201'), findsNothing,
        reason: 'sample vendor code must not be fabricated');
    expect(find.text('vikram.s@sunriseid.in'), findsNothing,
        reason: 'sample email must not be fabricated');
    expect(find.text('Sunrise ID Studio'), findsNothing,
        reason: 'sample vendor name must not be fabricated');
  });

  // ── Error + Retry ──────────────────────────────────────────────────────────
  testWidgets('home hero error shows PrError + Retry, and Retry re-issues '
      'GET /vendor/profile then renders live data', (tester) async {
    final api = _StubApi(throwOnProfile: true);
    await settle(tester, home(api));

    expect(find.textContaining('Could not load your profile'), findsOneWidget,
        reason: 'a failed read must show the honest error card');
    expect(find.text('Retry'), findsOneWidget);

    api.throwOnProfile = false; // the retried read succeeds
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();

    expect(api.calls.where((c) => c == 'vendorProfile').length,
        greaterThanOrEqualTo(2),
        reason: 'Retry must re-issue the read');
    expect(inHero('Vikram Real'), findsOneWidget,
        reason: 'live identity renders after a successful retry');
  });

  // ── Honest-empty {data:null} naming meta.reason ────────────────────────────
  testWidgets('home hero shows the HONEST empty state naming meta.reason when '
      '/vendor/profile answers {data:null} (vendor_profile_not_found)',
      (tester) async {
    final api = _StubApi(profileBody: {
      'data': null,
      'meta': {'reason': 'vendor_profile_not_found'},
    });
    await settle(tester, home(api));

    expect(find.textContaining('vendor_profile_not_found'), findsOneWidget,
        reason: 'the exact meta.reason must be named, never invented');
    expect(find.textContaining('Profile not available'), findsOneWidget);
    expect(find.text('Vikram Real'), findsNothing,
        reason: 'no identity may be invented when there is no profile');
  });

  // ── Loading spinner ────────────────────────────────────────────────────────
  testWidgets('home hero shows a loading spinner while /vendor/profile is in '
      'flight', (tester) async {
    final api = _NeverApi();
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: VendorHomeScreen(
                api: api,
                schoolCount: 3,
                onNav: (_) {},
                onBlocked: (String t, String r) {}))));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsOneWidget,
        reason: 'a spinner must show while the profile read is in flight');
    // Do NOT pumpAndSettle — the read never completes by design. But flush the
    // short PrEntrance stagger timers (quick-actions grid) so teardown has no
    // pending timer (the spinner's ticker is fine).
    await tester.pump(const Duration(milliseconds: 400));
  });
}
