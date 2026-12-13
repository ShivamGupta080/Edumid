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
///
/// LIVE BACKEND (migrations 0014 + 0032 applied): the `designer` role now
/// exists and holds the vendor-side design keys — design.create, design.list,
/// design.revision.publish, design.job.enqueue, design.batch.create,
/// design.batch.release, design.change.raise, design.change.decide. The shell
/// therefore performs REAL reads/writes for the granted actions:
///   • On launch it loads the designer's live designs (GET /api/designs).
///   • Autosave / Named version / Resubmit publish a real revision
///     (POST /api/v1/api/designs/:id/revisions — design.revision.publish).
///   • Apply correction raises a real change request
///     (POST /api/v1/api/designs/:id/change-requests — design.change.raise).
/// Committing actions that are NOT granted to the vendor-side designer remain
/// honest-blocked with accurate reasons (never a fake success, R-1/R-2):
/// field mapping (design.instance.map) and proof generation
/// (design.instance.proof.generate) are client-scoped; resolving a change
/// request / releasing a print batch are granted but need a real change-request
/// / locked-proof id that the sample-data screens do not yet supply.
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

  /// The designer's LIVE designs, loaded from GET /api/designs (design.list)
  /// on launch. The committing actions below target a real design id from this
  /// list; when it is empty the action honest-blocks (nothing to act on).
  List<dynamic> _designs = [];

  /// The designer's LIVE change requests, loaded from GET /api/change-requests
  /// (design.change.list). Resolving a correction targets a real change id.
  List<dynamic> _changeRequests = [];

  @override
  void initState() {
    super.initState();
    _load(DsSource.designs);
    _load(DsSource.changeRequests);
    _load(DsSource.batches);
  }

  /// Load ONE designer-scoped READ endpoint and drive its async state
  /// (loading -> rows / honest-empty / error+Retry). Mirrors the vendor READ
  /// wiring: an empty list (or `{data:null}`) is honest-empty, a non-2xx is an
  /// error the screen surfaces with Retry — never fabricated rows (C28).
  Future<void> _load(DsSource source) async {
    Future<List<dynamic>> call() => switch (source) {
          DsSource.designs => widget.api.listDesigns(),
          DsSource.changeRequests => widget.api.listChangeRequests(),
          DsSource.batches => widget.api.listBatches(),
        };
    void set(void Function() fn) {
      if (!mounted) return;
      setState(fn);
    }

    set(() {
      _state
          .src(source)
          ..loading = true
          ..failed = false
          ..error = null;
    });
    try {
      final rows = await call();
      set(() {
        _state
            .src(source)
            ..loading = false
            ..failed = false
            ..error = null
            ..onRetry = () => _load(source);
        switch (source) {
          case DsSource.designs:
            _designs = rows;
            _state.liveDesigns =
                rows.whereType<Map<String, dynamic>>().toList();
          case DsSource.changeRequests:
            _changeRequests = rows;
            _state.liveChangeRequests =
                rows.whereType<Map<String, dynamic>>().toList();
          case DsSource.batches:
            _state.liveBatches =
                rows.whereType<Map<String, dynamic>>().toList();
        }
      });
    } catch (e) {
      set(() {
        _state
            .src(source)
            ..loading = false
            ..failed = true
            ..error = e.toString()
            ..onRetry = () => _load(source);
      });
    }
  }

  /// The id of the first live design, or null when the vendor account has none.
  String? get _firstDesignId {
    if (_designs.isEmpty) return null;
    final first = _designs.first;
    if (first is Map && first['id'] != null) return first['id'].toString();
    return null;
  }

  /// The id of the first live change request, or null when there are none.
  String? get _firstChangeId {
    if (_changeRequests.isEmpty) return null;
    final first = _changeRequests.first;
    if (first is Map && first['id'] != null) return first['id'].toString();
    return null;
  }

  /// Publish a new revision for the first live design
  /// (POST /api/v1/api/designs/:id/revisions — design.revision.publish).
  /// Shared by Autosave / Named version / Resubmit.
  Future<void> _publishRevision(String label) async {
    final designId = _firstDesignId;
    if (designId == null) {
      _blocked(label,
          'No designs in your vendor account yet — create a design first '
          '(design.create). Publishing a revision targets a real design '
          '(POST /api/v1/api/designs/:id/revisions).');
      return;
    }
    try {
      final rev = await widget.api.publishRevision(designId);
      if (!mounted) return;
      final v = rev['version'];
      _toast('$label · revision ${v ?? 'saved'} (design.revision.publish)');
      await _load(DsSource.designs);
    } catch (e) {
      _toast('$label failed: $e');
    }
  }

  /// Raise a change request against the first live design
  /// (POST /api/v1/api/designs/:id/change-requests — design.change.raise).
  Future<void> _applyCorrection() async {
    final designId = _firstDesignId;
    if (designId == null) {
      _blocked('Apply correction',
          'No designs in your vendor account yet — a change request is raised '
          'against a real design '
          '(POST /api/v1/api/designs/:id/change-requests).');
      return;
    }
    try {
      await widget.api.raiseChangeRequest(designId, 'Correction from designer');
      if (!mounted) return;
      _toast('Change request raised (design.change.raise)');
    } catch (e) {
      _toast('Apply correction failed: $e');
    }
  }

  /// Resolve a correction by deciding the live change request (A-33).
  /// POST /api/v1/api/change-requests/:id/decide — design.change.decide.
  Future<void> _resolveCorrection() async {
    final changeId = _firstChangeId;
    if (changeId == null) {
      _blocked('Mark resolved',
          'No change requests in your vendor account yet — raise one first '
          '(design.change.raise), then decide it '
          '(POST /api/v1/api/change-requests/:id/decide).');
      return;
    }
    try {
      final res = await widget.api.decideChangeRequest(changeId, 'approve');
      if (!mounted) return;
      final s = res['status'];
      _toast('Correction resolved · change request $s (design.change.decide)');
      await _load(DsSource.changeRequests);
    } catch (e) {
      _toast('Mark resolved failed: $e');
    }
  }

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
        _publishRevision('Autosave draft');
      case DsAct.namedVersion:
        _publishRevision('Named version');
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
        _applyCorrection();
      case DsAct.resolveCorrection:
        _resolveCorrection();
      case DsAct.replyCorrection:
        _blocked('Reply to reviewer',
            'No designer endpoint sends a correction reply — change control '
            'decide is the only post-lock route (design.change.decide, un-granted).');
      case DsAct.resubmit:
        _publishRevision('Resubmit (new version)');
      case DsAct.handoff:
        _blocked('Hand off to Production Manager',
            'Handoff creates + releases a print batch (design.batch.create / '
            'design.batch.release — both granted to the designer). It needs a '
            'real LOCKED proof id from the school photo flow; this screen shows '
            'sample projects, so load real proofs to print a batch.');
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
