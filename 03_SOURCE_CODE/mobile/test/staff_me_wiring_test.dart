import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/staff/staff_me.dart';
import 'package:edumid_app/staff/staff_ops.dart';
import 'package:edumid_app/staff/staff_screens.dart';

/// Wiring regression guards for the two live STAFF endpoints that already had
/// [Api] client methods but were NOT called by any screen:
///
///   GET /staff/me     -> [Api.staffMe]     (staff dashboard hero + profile)
///   GET /staff/wallet -> [Api.staffWallet] (staff wallet card)
///
/// The dashboard/profile/wallet used to render prototype sample data from
/// `SData` (Anjali Deshmukh, fake DOB/address/wallet ledger). They now load the
/// REAL server values. Honesty rules asserted here:
///   • real endpoint values are shown verbatim (name, email, phone, status,
///     role, wallet balance);
///   • fields the endpoint returns as `null` (designation / employeeId /
///     department) or does NOT return at all (gender, DOB, address, emergency
///     contact, campus, employment type, joining date, a friendly school name)
///     render the honest empty marker `—` — never the old sample values;
///   • the wallet card shows the real balance + ledger ENTRY COUNT and an
///     honest EMPTY ledger (the endpoint returns the count, not the rows);
///   • a school with no wallet shows the honest unavailable state;
///   • loading shows a spinner; a failed read shows PrError + Retry.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// teacher_wiring_test.dart) records the calls; every other Api member resolves
/// via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi({this.walletBody, this.throwOnMe = false});

  /// The `{data:{...}}` wallet body (or `{data:null, meta:{...}}`).
  final Map<String, dynamic>? walletBody;
  bool throwOnMe;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> staffMe() async {
    calls.add('staffMe');
    if (throwOnMe) throw Exception('network down');
    return {
      'data': {
        'id': 'u-1',
        'fullName': 'Anjali Realname',
        'email': 'anjali.real@gvps.edu',
        'phone': '+91 98100 99999',
        'status': 'active',
        'role': 'staff',
        'clientId': 'client-uuid-1',
        'createdAt': '2026-01-01T00:00:00Z',
        'designation': null,
        'employeeId': null,
        'department': null,
      }
    };
  }

  @override
  Future<Map<String, dynamic>> staffWallet() async {
    calls.add('staffWallet');
    return walletBody ??
        {
          'data': {
            'balance': 12345,
            'updatedAt': '2026-12-01T10:00:00Z',
            'ledgerEntries': 7,
          }
        };
  }
}

void main() {
  Future<void> settle(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    // First pump builds (loading), second lets the async reads resolve.
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  testWidgets('dashboard hero + profile call the real staffMe/staffWallet '
      'endpoints and show the REAL identity values', (tester) async {
    final api = _StubApi();
    await settle(tester, StaffHomeScreen(api: api, onOpen: (_) {}));

    expect(api.calls, contains('staffMe'),
        reason: 'the dashboard hero must load from GET /staff/me');
    expect(api.calls, contains('staffWallet'),
        reason: 'the dashboard must also read GET /staff/wallet');
    // Real server identity, not the prototype sample name.
    expect(find.text('Anjali Realname'), findsOneWidget,
        reason: 'the hero must show the real fullName from /staff/me');
    expect(find.text('Anjali Deshmukh'), findsNothing,
        reason: 'the prototype sample name must be gone');
    // Real role returned by the endpoint.
    expect(find.text('staff'), findsWidgets);
  });

  testWidgets('dashboard hero shows HONEST EMPTY for designation/employeeId '
      '(endpoint returns null) instead of the old sample values',
      (tester) async {
    final api = _StubApi();
    await settle(tester, StaffHomeScreen(api: api, onOpen: (_) {}));

    // designation + employeeId are null on /staff/me -> "— · —".
    expect(find.text('\u2014 \u00b7 \u2014'), findsOneWidget,
        reason: 'null designation/employeeId render the honest empty marker');
    expect(find.textContaining('Senior Office Executive'), findsNothing,
        reason: 'the sample designation must not be fabricated');
    expect(find.textContaining('EMP-GVPS-0214'), findsNothing,
        reason: 'the sample employee id must not be fabricated');
  });

  testWidgets('profile shows the REAL identity and HONEST EMPTY for fields '
      '/staff/me does not return (gender, DOB, address, emergency, campus, '
      'employment type, joining date)', (tester) async {
    final api = _StubApi();
    await settle(
        tester,
        StaffProfileScreen(
            api: api, onBlocked: (String t, String r) {}));

    expect(api.calls, contains('staffMe'),
        reason: 'the profile must load from GET /staff/me');
    // Real values, shown verbatim.
    expect(find.text('Anjali Realname'), findsWidgets);
    expect(find.text('anjali.real@gvps.edu'), findsOneWidget);
    expect(find.text('+91 98100 99999'), findsWidgets);
    expect(find.text('active'), findsOneWidget);
    expect(find.text('staff'), findsWidgets);
    // Honest empty for fields the endpoint does NOT return.
    for (final label in ['Gender', 'Date of birth', 'Alternate mobile',
        'Address', 'Emergency contact', 'Campus', 'Employment type',
        'Joining date']) {
      expect(find.text(label), findsOneWidget,
          reason: '$label row must still be present (prototype visual kept)');
    }
    // ...and the old SAMPLE values for those fields must be gone.
    expect(find.text('14 Mar 1990'), findsNothing,
        reason: 'sample DOB must not be fabricated');
    expect(find.text('Female'), findsNothing, reason: 'sample gender gone');
    expect(find.textContaining('Lakeview Residency'), findsNothing,
        reason: 'sample address gone');
    expect(find.textContaining('Rahul Deshmukh'), findsNothing,
        reason: 'sample emergency contact gone');
    // Honest empty marker is rendered for the absent fields.
    expect(find.text(kStaffEmpty), findsWidgets);
  });

  testWidgets('wallet card shows the REAL balance + ledger entry count and an '
      'HONEST empty ledger (endpoint returns the count, not the rows)',
      (tester) async {
    final api = _StubApi();
    await settle(tester, StaffWalletCard(api: api));

    expect(api.calls, contains('staffWallet'),
        reason: 'the wallet card must load from GET /staff/wallet');
    expect(find.textContaining('12,345'), findsOneWidget,
        reason: 'the real balance must be shown');
    expect(find.textContaining('Ledger entries: 7'), findsOneWidget,
        reason: 'the real ledger entry count must be shown');
    // Honest empty: no invented ledger rows from the old SData sample.
    expect(find.textContaining('Payment received'), findsNothing,
        reason: 'the sample ledger rows must not be fabricated');
    expect(find.textContaining('Card batch advance'), findsNothing);
    expect(find.textContaining('honestly empty'), findsOneWidget,
        reason: 'the honest-empty ledger note must be shown');
  });

  testWidgets('wallet card shows the HONEST unavailable state when the school '
      'has no wallet (endpoint data:null + meta.available:false)',
      (tester) async {
    final api = _StubApi(
      walletBody: {
        'data': null,
        'meta': {'available': false, 'reason': 'no-wallet-for-school'},
      },
    );
    await settle(tester, StaffWalletCard(api: api));

    expect(find.textContaining('not available for this school'), findsOneWidget,
        reason: 'an absent wallet must show the honest unavailable state');
    expect(find.textContaining('no-wallet-for-school'), findsOneWidget);
    expect(find.textContaining('12,345'), findsNothing,
        reason: 'no balance may be invented when there is no wallet');
  });

  testWidgets('dashboard shows a loading spinner while staffMe is in flight',
      (tester) async {
    final api = _NeverMeApi();
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: StaffHomeScreen(api: api, onOpen: (_) {}))));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsOneWidget,
        reason: 'a spinner must show while the identity read is in flight');
    // Do NOT pumpAndSettle — the read never completes by design.
  });

  testWidgets('dashboard shows an error + Retry when staffMe fails, and Retry '
      're-issues the read', (tester) async {
    final api = _StubApi(throwOnMe: true);
    await settle(tester, StaffHomeScreen(api: api, onOpen: (_) {}));

    expect(find.textContaining('Could not load your profile'), findsOneWidget,
        reason: 'a failed identity read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text('Anjali Realname'), findsNothing,
        reason: 'no fabricated identity on failure');

    // Retry re-issues the read (now succeeding).
    api.throwOnMe = false;
    await tester.tap(find.text('Retry'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('Anjali Realname'), findsOneWidget,
        reason: 'Retry must re-issue staffMe and render the real identity');
    expect(api.calls.where((c) => c == 'staffMe').length, greaterThan(1),
        reason: 'Retry must call staffMe again');
  });
}

/// A stub whose staffMe never completes — drives the loading-spinner state.
class _NeverMeApi extends _StubApi {
  @override
  Future<Map<String, dynamic>> staffMe() => Completer<
          Map<String, dynamic>>().future; // never completes
}
