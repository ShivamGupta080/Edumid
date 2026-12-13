import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/accountant_web_only_screen.dart';
import 'package:edumid_app/pending_approval_screen.dart';
import 'package:edumid_app/role_router.dart';

/// Router wiring coverage (G-1 gap closure): every role key the backend can
/// issue must route to a concrete role app — never a throw, never a silent
/// fallback. `pending_applicant` (and unknown/empty roles) legitimately resolve
/// to [PendingApprovalScreen].
void main() {
  final api = Api();

  test('every routed role key maps to a concrete app widget (no throw/fallback)', () {
    const roles = <String>[
      'student',
      'parent',
      'teacher',
      'school_admin',
      'principal',
      'vice_principal',
      'super_principal',
      'staff',
      'school_accountant',
      'school_coordinator',
      'operator',
      'super_admin',
      'driver',
      'vendor_admin',
      'main_vendor',
      'production_manager',
      'designer',
      'prepress',
      'production_designer',
    ];
    for (final r in roles) {
      final w = RoleRouter.homeFor(r, api: api, clientId: 'client-1');
      expect(w, isA<Widget>(), reason: 'role "$r" must route to a Widget');
      // A concrete role must NOT fall through to the pending/unknown screen.
      expect(w, isNot(isA<PendingApprovalScreen>()),
          reason: 'role "$r" must route to its own app, not the pending screen');
    }
  });

  test('pending_applicant and unknown/empty roles resolve to PendingApprovalScreen', () {
    expect(RoleRouter.homeFor('pending_applicant', api: api, clientId: 'x'),
        isA<PendingApprovalScreen>());
    expect(RoleRouter.homeFor('bogus_role', api: api, clientId: 'x'),
        isA<PendingApprovalScreen>());
    expect(RoleRouter.homeFor('', api: api, clientId: 'x'),
        isA<PendingApprovalScreen>());
    expect(RoleRouter.homeFor(null, api: api, clientId: 'x'),
        isA<PendingApprovalScreen>());
  });

  test('school_accountant routes to the web-only notice (owner decision §20.5/D5)', () {
    // Owner decision §20.5 (D5, 9 Dec 2026, verbatim "a"): Accountant is
    // WEB-ONLY. The mobile Accountant app was removed; the role must route to
    // the "use the web console" notice — never the removed AccountantApp, and
    // never a silent fallback / pending screen.
    final w = RoleRouter.homeFor('school_accountant', api: api, clientId: 'c1');
    expect(w, isA<AccountantWebOnlyScreen>(),
        reason: 'school_accountant must route to the web-only notice');
    expect(w, isNot(isA<PendingApprovalScreen>()));
  });
}
