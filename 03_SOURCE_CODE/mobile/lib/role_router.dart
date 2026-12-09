import 'package:flutter/material.dart';

import 'api.dart';
import 'accountant_web_only_screen.dart';
import 'coordinator/coordinator_app.dart';
import 'designer/designer_app.dart';
import 'driver/driver_app.dart';
import 'operator/operator_app.dart';
import 'owner/owner_app.dart';
import 'parent/parent_app.dart';
import 'pending_approval_screen.dart';
import 'principal/principal_app.dart';
import 'sp/sp_app.dart';
import 'staff/staff_app.dart';
import 'student/student_app.dart';
import 'teacher/teacher_app.dart';
import 'vendor/vendor_app.dart';
import 'vice_principal/vice_principal_app.dart';

/// Maps the server-resolved role string (from the login response) to the right
/// dashboard widget. The app NEVER decides role itself — it only routes to UI
/// for whatever role the backend returned (§9/§13.5).
///
/// Vendor roles (vendor_admin, main_vendor, production_manager) all route to the
/// vendor Field-Executive app ([VendorApp]), a faithful port of
/// `vendor_fe_app_prototype.html`. The app threads the [Api] and loads only
/// vendor-scoped endpoints (`@RequireScope('vendor')`); anything without a
/// confirmed endpoint/permission renders the honest blocked-state.
class RoleRouter {
  RoleRouter._();

  /// Roles that use the vendor Field-Executive collection/production app.
  static const Set<String> vendorRoles = {
    'vendor_admin',
    'main_vendor',
    'production_manager',
  };

  /// Roles that route to the Designer / Pre-Press app. The role keys are the
  /// plausible server-side designer identifiers (the prototype names the role
  /// "Designer / Pre-Press"); the app honest-blocks every action because no
  /// designer-scoped endpoint is confirmed on the live backend (see
  /// [DesignerApp] doc).
  static const Set<String> designerRoles = {
    'designer',
    'prepress',
    'production_designer',
  };

  /// Returns the home widget for [role]. [api] and [clientId] are needed by the
  /// teacher/principal rosters and the vendor roster.
  static Widget homeFor(String? role, {required Api api, required String clientId}) {
    final r = (role ?? '').trim().toLowerCase();
    switch (r) {
      case 'student':
        // Faithful port of student_app_prototype.html (SCREENS + NAV + the
        // ID-card/QR/vCard/reprint workflow). Threads the [Api]; LIVE wires are
        // the student-scoped identity routes (GET /student/id-card[+ /pdf],
        // GET /student/vcard), the client-scoped school notices
        // (GET /school/notices + PATCH .../:id/read|read-all), the user-scoped
        // GET /notifications and POST /auth/logout. Attendance, the reprint
        // request and every other write are honest-blocked: their guards deny
        // the student role (verified live), so no permission is invented
        // (R-1/R-2).
        return StudentApp(api: api);
      case 'parent':
        // Faithful port of parent_app_prototype.html (SCREENS + NAV +
        // appbarFor + the multi-ward pick-a-child → ward-dash → ID-card /
        // verify / bus / attendance / notices / correction workflow). Threads
        // the [Api]. The ONLY LIVE wires are the user-scoped notifications
        // (GET /notifications + POST /notifications/:id/read — no
        // @RequireScope/permission key, so any authenticated role) and
        // POST /auth/logout. The `parent` role is seeded but has NO dedicated
        // controller and NO granted permission rows; ward list/detail, the ward
        // ID-card/QR (GET /student/id-card is own-STUDENT-record only → 404 for
        // a parent), attendance, notices, proof verification and corrections
        // have no confirmed parent endpoint/guard, so those surfaces render the
        // prototype's design-sample data and honest-block every write with the
        // missing endpoint/rule named — no permission is invented (R-1/R-2).
        return ParentApp(api: api);
      case 'teacher':
        return TeacherApp(api: api);
      case 'school_admin':
      case 'principal':
        // Thread the server-resolved role so the home hero can render the
        // prototype's role line (`.hero-sub`: "Principal · School Admin")
        // instead of repeating the school name.
        return PrincipalApp(api: api, role: role);
      case 'vice_principal':
        return VicePrincipalApp(api: api, role: role);
      case 'super_principal':
        // Thread the server-resolved role so the dashboard hero can render the
        // prototype's role line (`.hero-sub`: "Super Principal · Group Head").
        return SuperPrincipalApp(api: api, role: role);
      case 'staff':
        return StaffApp(api: api);
      case 'school_accountant':
        // School Accountant (C15) — WEB-ONLY per owner decision §20.5 (D5,
        // 9 Dec 2026, verbatim "a"). The mobile Accountant app was REMOVED;
        // an Accountant signing in on mobile is routed to a clear
        // "use the web console" notice. Functions are covered by the web
        // console `03_SOURCE_CODE/web/src/app/accountant/` (dashboard +
        // invoices) — web coverage kept intact (no delete-without-replace).
        // NOTE: the role key is `school_accountant` — the backend reserves
        // `accountant` for the C70 vendor refund processor (docs-wallet.service.ts
        // REFUND_PROCESSOR_ROLES), so the school role must NOT reuse it.
        return AccountantWebOnlyScreen(role: role);
      case 'school_coordinator':
        return CoordinatorApp(api: api);
      case 'operator':
        // Machine Operator (C44/C45/C46 ops): the ops controller has NO
        // @RequireScope — authorisation is enforced in OpsService. For this
        // role the only permitted route is POST /ops/stages/:id/progress (the
        // ASSIGNED operator, C45); the app honest-blocks every other ops
        // action. Verified in ops.service.spec.ts.
        return OperatorApp(api: api);
      case 'super_admin':
        // Top-level Owner (platform principal). AbacService.canAccessCampus
        // returns true for super_admin and PermissionsGuard bypasses per-key
        // checks; ScopeGuard treats it as the platform scope.
        return OwnerApp(api: api);
      case 'driver':
        // Faithful port of driver_app_prototype.html (D_SCREENS + D_NAV + the
        // route/trip/vehicle workflow + incident flow). Threads the [Api]; the
        // only LIVE wires are the user-scoped notification routes + sign-out.
        // Transport/GPS + bus-manifest are honest-blocked: their guard is
        // @RequireScope('client') whose driver linkage is a documented NOT-built
        // follow-up (migration 0026), and LIVE GPS movement is B3-blocked.
        return DriverApp(api: api);
      case 'vendor_admin':
      case 'main_vendor':
      case 'production_manager':
        return VendorApp(api: api);
      case 'designer':
      case 'prepress':
      case 'production_designer':
        return DesignerApp(api: api);
      case 'pending_applicant':
      default:
        return PendingApprovalScreen(role: r.isEmpty ? null : r);
    }
  }
}
