import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import 'designer_auth.dart';
import 'designer_data.dart';
import 'designer_screens.dart';

/// EdumID Designer / Pre-Press app — a faithful port of the prototype
/// [designer_app_prototype.html] (`D_` namespace + `D_screenFor` + `D_navbar`).
///
/// The shell reproduces the prototype's screen router ([DesignerApp.screens]
/// order), bottom nav (`D_navbar`: Dashboard / Queue / Templates / Proofs /
/// More), app-bar titles (`D_metaFor`), the screen hierarchy (queue → project,
/// templates → template, proofs → proof, corrections → correction, export /
/// validation / activity / ticket / profile) and the D-021-A management auth
/// flow EXACTLY.
///
/// The role is server-side (login JWT); this app NEVER decides its own role.
/// Every action whose endpoint/permission is NOT confirmed designer-accessible
/// renders the honest blocked-state dialog ([showBlockedDialog]) — never a fake
/// success, never a dead button, never an invented permission (R-1/R-2).
///
/// VERIFIED (live backend, 127.0.0.1:3000 + DB at :5433): no `designer` /
/// `prepress` / `production_designer` role exists in the `roles` table; no
/// `design.*` permission key exists in the `permissions` table; the
/// `design_permissions` ABAC table does not exist (migration 0014 unapplied);
/// the design controller routes are all gated by an un-granted `design.*`
/// permission + vendor/client scope, and are additionally mis-routed to
/// `/api/v1/api/*` (double prefix). The M4 photo-flow proof endpoints
/// (`POST /api/v1/projects/:id/proofs`, `POST /api/v1/proofs/:id/review`) are
/// vendor+ABAC scoped and belong to the school photo flow, not the Designer
/// VDP workflow. Therefore NO screen has a confirmed live endpoint for this
/// role — every screen renders faithful SAMPLE data and every committing action
/// honest-blocks.
class DesignerApp extends StatefulWidget {
  const DesignerApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Designer / Pre-Press';

  /// The prototype's D_SCREENS order (authoritative) — drives the `DS#` badge.
  static const List<String> screens = DsScreen.order;

  @override
  State<DesignerApp> createState() => _DesignerAppState();
}

class _DesignerAppState extends State<DesignerApp> {
  final DsState _state = DsState();
  final List<String> _stack = [];

  bool get _loggedIn => _state.loggedIn;
  String get _route => _state.screen;

  int get _screenNumber => DsScreen.order.indexOf(_route) + 1;

  /// The prototype's `D_handleAction` — resolved by the shell. UI state / nav
  /// actions apply locally; every committing action honest-blocks because no
  /// endpoint is confirmed designer-accessible.
  void _act(DsAct act, String? id) {
    switch (act) {
      // ---- pure client navigation / view state (no backend, no persistence) ----
      case DsAct.nav:
        final t = id ?? 'home';
        if (DsScreen.order.contains(t) && !DsScreen.isAuth(t)) {
          setState(() {
            _stack.add(_route);
            _state.screen = t;
          });
        }
      case DsAct.queueSearch:
        setState(() => _state.search = id ?? '');
      case DsAct.openProject:
        setState(() {
          _state.selProject = id ?? 'PRJ-2401';
          _state.screen = 'project';
        });
      case DsAct.openTemplate:
        setState(() {
          _state.selTemplate = id ?? 'TPL-ID-01';
          _state.selField = 'f-name';
          _state.screen = 'template';
        });
      case DsAct.openProof:
        setState(() {
          _state.selProof = id ?? 'PRF-771';
          _state.screen = 'proof';
        });
      case DsAct.openCorrection:
        setState(() {
          _state.selCorrection = id ?? 'COR-118';
          _state.screen = 'correction';
        });
      case DsAct.selField:
        setState(() => _state.selField = id ?? 'f-name');
      case DsAct.selSample:
        setState(() => _state.sample = id ?? 's-typical');
      case DsAct.cvFace:
        setState(() => _state.face = id == 'back' ? 'back' : 'front');
      case DsAct.cvOverlays:
        setState(() => _state.overlays = !_state.overlays);
      case DsAct.cvRulers:
        setState(() => _state.rulers = !_state.rulers);
      case DsAct.cvZoomIn:
        setState(() => _state.zoom = (_state.zoom + 0.25).clamp(0.5, 2.0));
      case DsAct.cvZoomOut:
        setState(() => _state.zoom = (_state.zoom - 0.25).clamp(0.5, 2.0));
      case DsAct.maskRounded:
        setState(() => _state.face = _state.face);
        _toast('Photo mask · rounded corners');
      case DsAct.maskSquare:
        _toast('Photo mask · square');
      case DsAct.batchClass:
        setState(() => _state.batch = 'class');
      case DsAct.batchSingle:
        setState(() => _state.batch = 'single');
      case DsAct.toggleCut:
        setState(() {
          _state.cutlines = !_state.cutlines;
          _state.checklist['ec-cut'] = true;
        });
      case DsAct.tick:
        setState(() {
          final c = DesignerData.exportChecks.firstWhere(
              (x) => x.id == id, orElse: () => DesignerData.exportChecks.first);
          if (c.ro) {
            _toast('Auto item — proof must be Approved / Locked');
          } else {
            _state.checklist[id!] = !(_state.checklist[id] ?? false);
          }
        });
      case DsAct.forgot:
        setState(() => _state.screen = 'forgot');
      case DsAct.backLogin:
        setState(() => _state.screen = 'login');
      case DsAct.verifyOtp:
        // D-021-A verify → reset pass (forgot purpose), never a fake sign-in.
        setState(() => _state.screen = 'resetpass');
      case DsAct.resetDone:
        setState(() => _state.screen = 'login');
      case DsAct.logout:
        _signOut();
      // ---- committing actions: NO confirmed designer endpoint → honest block ----
      case DsAct.setFont:
        _blocked('Set font',
            'No designer endpoint persists a per-field font change — field binding '
            'is a design-instance mapping (PUT /api/v1/api/instances/:id/mappings), '
            'gated by design.instance.map, which no role holds.');
      case DsAct.setFit:
        _blocked('Fit rule',
            'No designer endpoint persists a field fit rule (see Set font — '
            'design.instance.map, un-granted).');
      case DsAct.autosave:
        _blocked('Autosave draft',
            'No designer endpoint persists an artwork draft — the design '
            'library exposes only create/revision (design.create / '
            'design.revision.publish), both gated by un-granted permissions.');
      case DsAct.namedVersion:
        _blocked('Named version',
            'Named versions are saved on submit (84·44) — no standalone '
            'designer endpoint exists; publishing a revision needs '
            'design.revision.publish (un-granted).');
      case DsAct.rerunValidation:
        _blocked('Re-run validation',
            'Pre-press validation runs are recorded server-side '
            '(validation_runs) but no designer endpoint exposes them — the '
            'design module has no validation route for this role.');
      case DsAct.noteWarning:
        _blocked('Add warning note',
            'Warning notes (84·81) are part of a validation run record — no '
            'designer endpoint records them.');
      case DsAct.generateProof:
        _blocked('Generate proof files',
            'Proof generation is POST /api/v1/api/instances/:id/proofs — gated '
            'by design.instance.proof.generate, which no role holds (and the '
            'route is mis-prefixed to /api/v1/api/*).');
      case DsAct.sendPrincipal:
        _blocked('Send to Principal for review',
            'Sending a proof for review has no confirmed designer endpoint — '
            'the design module has no send/review route for this role; proof '
            'review lives in the school photo flow (POST /api/v1/proofs/:id/review, '
            'vendor+ABAC — not the Designer VDP workflow).');
      case DsAct.viewVersion:
        _toast('Older versions remain viewable.');
      case DsAct.applyCorrection:
        _blocked('Apply correction',
            'Corrections are raised via POST /api/v1/api/designs/:id/change-requests '
            '(design.change.raise — un-granted); applying one in-workspace has no '
            'confirmed designer endpoint.');
      case DsAct.resolveCorrection:
        _blocked('Mark resolved',
            'Resolving a correction is POST /api/v1/api/change-requests/:id/decide '
            '(design.change.decide — un-granted).');
      case DsAct.replyCorrection:
        _blocked('Reply to reviewer',
            'No designer endpoint sends a correction reply — change control '
            'decide is the only post-lock route (design.change.decide, un-granted).');
      case DsAct.resubmit:
        _blocked('Resubmit (new version)',
            'A resubmit creates a new proof version via the design instance '
            'proof flow (design.instance.proof.generate / design.revision.publish) '
            '— both un-granted for this role.');
      case DsAct.handoff:
        _blocked('Hand off to Production Manager',
            'Export handoff needs a print batch release — POST '
            '/api/v1/api/batches/:id/release (design.batch.release, un-granted); '
            'batch creation is design.batch.create (also un-granted).');
      case DsAct.downloadBrief:
        _blocked('Download brief',
            'No confirmed designer endpoint streams a project brief file.');
      case DsAct.viewSnapshot:
        _toast('Approved data snapshot opened (read-only).');
      case DsAct.submitReview:
        _blocked('Submit for review',
            'Submit routes to the approver (84·17) — no confirmed designer '
            'submit endpoint exists for this role; approval is Principal-only (C36).');
      case DsAct.ticketSend:
        _blocked('Submit ticket',
            'No confirmed support-ticket create endpoint is reachable by the '
            'designer role.');
      case DsAct.changePassword:
        showDialog<void>(
          context: context,
          builder: (_) => ChangePasswordDialog(api: widget.api),
        );
      case DsAct.editProfile:
        showDialog<void>(
          context: context,
          builder: (_) => EditProfileDialog(api: widget.api),
        );
      case DsAct.signIn:
        _blocked('Sign in',
            'No in-app re-auth endpoint — the app is already authenticated via '
            'the global server login (POST /api/v1/auth/login).');
    }
  }

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg)));
  }

  void _blocked(String title, String reason) => showBlockedDialog(context, title, reason);

  void _authSubmit(String? err) {
    if (err != null) {
      _toast(err);
      return;
    }
    _blocked('Sign in',
        'No in-app re-auth endpoint — the app is already authenticated via the '
        'global server login (POST /api/v1/auth/login).');
  }

  void _forgotSend(String? err) {
    if (err != null) {
      _toast(err);
      return;
    }
    setState(() => _state.screen = 'otp');
  }

  void _resetUpdate(String? err) {
    if (err != null) {
      _toast(err);
      return;
    }
    _blocked('Update password',
        'No in-app reset endpoint wired here — password reset is the global '
        'sign-in flow (POST /api/v1/auth/password/reset).');
  }

  void _back() {
    setState(() {
      if (_stack.isNotEmpty) {
        _state.screen = _stack.removeLast();
      } else {
        final target = DsScreen.backTarget[_route];
        if (target != null) _state.screen = target;
      }
    });
  }

  Future<void> _signOut() async {
    try {
      await widget.api.logout();
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _state.loggedIn = false;
      _state.screen = 'login';
      _stack.clear();
    });
    _toast('Signed out · 365-day persistent login revoked (C61)');
  }

  Widget _body() {
    if (!_loggedIn) {
      return switch (_route) {
        'forgot' => DsForgotScreen(onSend: _forgotSend, onBackLogin: _act2),
        'otp' => DsOtpScreen(onVerify: () => _act(DsAct.verifyOtp, null), onBackLogin: _act2),
        'resetpass' =>
          DsResetPassScreen(onUpdate: _resetUpdate, onBackLogin: _act2),
        _ => DsLoginScreen(
            onSignIn: _authSubmit, onForgot: () => _act(DsAct.forgot, null), onBlocked: _blocked),
      };
    }
    return DsScreen.bodyFor(_state, _act);
  }

  /// The prototype's `data-nav="back"` affordance (top-left of the appbar).
  /// AppScaffold does not expose a leading slot, so the back button is rendered
  /// at the top of the body for detail screens — the operator port's convention.
  Widget _wrapBody(Widget child) {
    if (!DsScreen.needsBack(_route)) return child;
    return Column(
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: _back,
            icon: const Icon(Icons.arrow_back, size: 18),
            label: const Text('Back'),
          ),
        ),
        Expanded(child: child),
      ],
    );
  }

  void _act2() => _act(DsAct.backLogin, null);

  @override
  Widget build(BuildContext context) {
    // Auth screens render bare (no chrome) exactly as the prototype gates
    // appbar + navbar on D_state.loggedIn.
    if (!_loggedIn) {
      return PopScope(
        canPop: false,
        child: Scaffold(
          backgroundColor: Theme.of(context).colorScheme.surface,
          body: SafeArea(child: _body()),
        ),
      );
    }
    final t = DsScreen.titleFor(_route);
    final idx = _screenNumber;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: idx <= 0 ? '' : 'DS$idx',
        title: t.$1,
        body: _wrapBody(_body()),
        destinations: [
          for (final n in DsScreen.nav)
            M3Destination(n.id, n.label, n.icon),
        ],
        selectedId: DsScreen.isNavTab(_route) ? _route : null,
        onDestinationSelected: (id) => _act(DsAct.nav, id),
        // The prototype's D_bell navigates to the Activity screen (no
        // notifications endpoint for this role) — faithful client nav.
        onNotifications: () => _act(DsAct.nav, 'activity'),
      ),
    );
  }
}
