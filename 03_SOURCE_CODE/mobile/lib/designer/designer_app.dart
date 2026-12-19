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
/// LIVE BACKEND (migrations 0014 + 0032 applied, all proven on :3110 with a
/// vendor-scoped `designer` token):
///   • GET  /vendor/profile           → identity hero, Profile tab
///   • GET  /api/designs              → queue, project, templates, activity
///   • GET  /api/change-requests      → corrections, correction, activity
///   • GET  /api/batches              → production queue, activity
///   • GET  /designer/proof-queue     → proofs, proof (DS1)
///   • POST /api/proofs/:id/review    → approve / reject a queued proof (DS2)
///   • POST /api/designs/:id/revisions→ Autosave / Named version / Resubmit
///   • POST /api/designs/:id/change-requests → Apply correction
///   • POST /api/change-requests/:id/decide  → Mark resolved
///   • POST /api/batches (+ /release) → Hand off to Production Manager
/// Actions whose route genuinely does not exist stay honest-blocked with the
/// exact missing route (never a fake success, R-1/R-2).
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

  /// The designer's LIVE designs (GET /api/designs — design.list).
  List<dynamic> _designs = [];
  /// The designer's LIVE change requests (GET /api/change-requests).
  List<dynamic> _changeRequests = [];

  @override
  void initState() {
    super.initState();
    _load(DsSource.designs);
    _load(DsSource.changeRequests);
    _load(DsSource.batches);
    _load(DsSource.proofQueue);
    _load(DsSource.profile);
  }

  /// Load ONE designer-scoped READ endpoint and drive its async state
  /// (loading -> rows / honest-empty / error+Retry). An empty list (or
  /// `{data:null}`) is honest-empty, a non-2xx is an error the screen surfaces
  /// with Retry — never fabricated rows (C28).
  Future<void> _load(DsSource source) async {
    Future<List<dynamic>> list() => switch (source) {
          DsSource.designs => widget.api.listDesigns(),
          DsSource.changeRequests => widget.api.listChangeRequests(),
          DsSource.batches => widget.api.listBatches(),
          DsSource.proofQueue => widget.api.designerProofQueue(),
          DsSource.profile => Future.value(const []),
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
      if (source == DsSource.profile) {
        // GET /vendor/profile returns ONE `{data:{user,vendor,…}, meta}` map.
        final env = await widget.api.vendorProfile();
        final data = env['data'];
        final meta = env['meta'];
        set(() {
          _state
              .src(source)
            ..loading = false
            ..failed = false
            ..error = null
            ..reason = meta is Map ? meta['reason']?.toString() : null
            ..onRetry = () => _load(source);
          _state.liveProfile =
              data is Map ? Map<String, dynamic>.from(data) : null;
        });
        return;
      }
      final rows = await list();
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
          case DsSource.proofQueue:
            _state.liveProofQueue =
                rows.whereType<Map<String, dynamic>>().toList();
          case DsSource.profile:
            break;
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

  /// Publish a new revision for the design in context (or the first live one)
  /// — POST /api/v1/api/designs/:id/revisions (design.revision.publish).
  Future<void> _publishRevision(String label, String? designId) async {
    final id = designId ?? _firstDesignId;
    if (id == null) {
      _blocked(label,
          'No designs in your vendor account yet — create a design first '
          '(design.create). Publishing a revision targets a real design '
          '(POST /api/v1/api/designs/:id/revisions).');
      return;
    }
    try {
      final rev = await widget.api.publishRevision(id);
      if (!mounted) return;
      final v = rev['version'];
      _toast('$label · revision ${v ?? 'saved'} (design.revision.publish)');
      await _load(DsSource.designs);
    } catch (e) {
      _toast('$label failed: $e');
    }
  }

  /// Raise a change request against a LIVE proof
  /// (POST /api/v1/api/designs/:proofId/change-requests — design.change.raise).
  /// The path parameter is a PROOF id (proven on :3110: a template/design id
  /// returns 404 PROOF_NOT_FOUND), so a queued proof is required.
  Future<void> _applyCorrection(String? changeId) async {
    String? proofId;
    for (final c in _state.liveChangeRequests) {
      if (c['id']?.toString() == changeId) {
        proofId = c['proof_id']?.toString();
      }
    }
    proofId ??= _state.liveProofQueue.isNotEmpty
        ? _state.liveProofQueue.first['proofId']?.toString()
        : null;
    if (proofId == null) {
      _blocked('Apply correction',
          'No proof in your vendor account is awaiting review '
          '(GET /api/v1/designer/proof-queue). A change request is raised '
          'against a PROOF id '
          '(POST /api/v1/api/designs/:proofId/change-requests).');
      return;
    }
    try {
      await widget.api.raiseChangeRequest(proofId, 'Correction from designer');
      if (!mounted) return;
      _toast('Change request raised (design.change.raise)');
      await _load(DsSource.changeRequests);
    } catch (e) {
      _toast('Apply correction failed: $e');
    }
  }

  /// Resolve a correction by deciding the live change request (A-33).
  /// POST /api/v1/api/change-requests/:id/decide — design.change.decide.
  Future<void> _resolveCorrection(String? changeId) async {
    final id = changeId ?? _firstChangeId;
    if (id == null) {
      _blocked('Mark resolved',
          'No change requests in your vendor account yet — raise one first '
          '(design.change.raise), then decide it '
          '(POST /api/v1/api/change-requests/:id/decide).');
      return;
    }
    try {
      final res = await widget.api.decideChangeRequest(id, 'approve');
      if (!mounted) return;
      final s = res['status'];
      _toast('Correction resolved · change request $s (design.change.decide)');
      await _load(DsSource.changeRequests);
    } catch (e) {
      _toast('Mark resolved failed: $e');
    }
  }

  /// DS2 — POST /api/v1/api/proofs/:id/review `{decision: approve|reject}`.
  /// The server performs the lock transition on `approve`; the proof id is
  /// remembered so the export/handoff step has a REAL locked proof to print.
  Future<void> _reviewProof(String? proofId, String decision) async {
    if (proofId == null || proofId.isEmpty) {
      _blocked('Proof review',
          'No proof selected — open a proof from the Proofs queue '
          '(GET /api/v1/designer/proof-queue).');
      return;
    }
    String designName = '—';
    for (final p in _state.liveProofQueue) {
      if (p['proofId']?.toString() == proofId) {
        designName = (p['designName'] ?? '—').toString();
      }
    }
    try {
      final res =
          await widget.api.designerReviewProof(proofId, decision: decision);
      if (!mounted) return;
      final status = res['status'] ?? decision;
      _state.reviewed.add(DsReviewedProof(
        proofId: proofId,
        designName: designName,
        decision: decision,
      ));
      _toast('Proof ${res['decision'] ?? decision} · $status (design proof review)');
      await _load(DsSource.proofQueue);
    } catch (e) {
      _toast('Proof review failed: $e');
    }
  }

  /// Hand off to the Production Manager: create a print batch from the LOCKED
  /// proof reviewed in this session and release it
  /// (POST /api/v1/api/batches + /api/v1/api/batches/:id/release).
  Future<void> _handoff() async {
    final locked = _state.reviewed.where((r) => r.locked).toList();
    if (locked.isEmpty) {
      _blocked('Hand off to Production Manager',
          'A print batch is created from a LOCKED proof '
          '(POST /api/v1/api/batches {proof_id}). No proof was approved in this '
          'session yet, and no designer read lists locked proofs — approve one '
          'from the Proofs screen first (DS2 review).');
      return;
    }
    final proofId = locked.last.proofId;
    try {
      final batch = await widget.api.createBatch(proofId: proofId);
      // The server returns `{batch_id, batch_no, status}`.
      final batchId = (batch['batch_id'] ?? batch['id'])?.toString();
      if (batchId == null) {
        _toast('Batch created but the server returned no id: $batch');
        return;
      }
      final released = await widget.api.releaseBatch(batchId);
      if (!mounted) return;
      setState(() {
        _state.packageBuilt = true;
        _state.packageId = (released['batch_no'] ?? batch['batch_no'] ?? batchId).toString();
      });
      _toast('Batch ${_state.packageId} released to production');
      await _load(DsSource.batches);
    } catch (e) {
      _toast('Hand off failed: $e');
    }
  }

  bool get _loggedIn => _state.loggedIn;
  String get _route => _state.screen;

  int get _screenNumber => DsScreen.order.indexOf(_route) + 1;

  /// The prototype's `D_handleAction` — resolved by the shell. UI state / nav
  /// actions apply locally; every committing action calls its real endpoint or
  /// honest-blocks naming the missing route.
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
      case DsAct.queueFilter:
        setState(() => _state.filter = id ?? '');
      case DsAct.openProject:
        setState(() {
          _state.selProject = id ?? _firstDesignId;
          _state.screen = 'project';
        });
      case DsAct.openTemplate:
        setState(() {
          _state.selTemplate = id ?? _firstDesignId;
          _state.selField = 'f-name';
          _state.screen = 'template';
        });
      case DsAct.openProof:
        setState(() {
          _state.selProof = id ??
              (_state.liveProofQueue.isNotEmpty
                  ? _state.liveProofQueue.first['proofId']?.toString()
                  : null);
          _state.screen = 'proof';
        });
      case DsAct.openCorrection:
        setState(() {
          _state.selCorrection = id ?? _firstChangeId;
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
      case DsAct.setFont:
        _blocked('Set font',
            'No designer endpoint persists a per-field font change — field binding '
            'is a design-instance mapping (PUT /api/v1/api/instances/:id/mappings), '
            'gated by design.instance.map (client scope, not granted to designer).');
      case DsAct.setFit:
        _blocked('Fit rule',
            'No designer endpoint persists a field fit rule (see Set font — '
            'design.instance.map, client-scoped and not granted).');
      case DsAct.autosave:
        _publishRevision('Autosave draft', id);
      case DsAct.namedVersion:
        _publishRevision('Named version', id);
      case DsAct.rerunValidation:
        _blocked('Re-run validation',
            'Pre-press validation runs are recorded server-side (validation_runs) '
            'but no designer endpoint exposes or triggers them — the design '
            'module has no validation route for this role.');
      case DsAct.noteWarning:
        _blocked('Add warning note',
            'Warning notes (84·81) belong to a validation run record — no '
            'designer endpoint records them.');
      case DsAct.generateProof:
        _blocked('Generate proof files',
            'Proof generation is POST /api/v1/api/instances/:id/proofs — gated by '
            'design.instance.proof.generate and @RequireScope("client"), so a '
            'vendor designer token gets 403 (the instance cycle is school-side).');
      case DsAct.sendPrincipal:
        _blocked('Send to Principal for review',
            'No designer endpoint sends a proof to the Principal. The school '
            'reads its own proofs (GET /school/proofs) and signs off with '
            'POST /school/proofs/:id/sign-off (C36).');
      case DsAct.viewVersion:
        _toast('Older versions remain viewable.');
      case DsAct.applyCorrection:
        _applyCorrection(id);
      case DsAct.resolveCorrection:
        _resolveCorrection(id);
      case DsAct.replyCorrection:
        _blocked('Reply to reviewer',
            'No designer endpoint sends a correction reply — the change-control '
            'routes are raise (design.change.raise) and decide '
            '(design.change.decide) only.');
      case DsAct.resubmit:
        _publishRevision('Resubmit (new version)', id);
      case DsAct.reviewApprove:
        _reviewProof(id, 'approve');
      case DsAct.reviewReject:
        _reviewProof(id, 'reject');
      case DsAct.handoff:
        _handoff();
      case DsAct.downloadBrief:
        _blocked('Download brief',
            'No designer endpoint streams a project brief file — design.list '
            'returns the design only (no brief fields).');
      case DsAct.viewSnapshot:
        _toast('Data snapshot is not exposed to the designer role (design.instance).');
      case DsAct.submitReview:
        _blocked('Submit for review',
            'No designer submit endpoint exists — the school-side flow submits '
            'via the design-instance proof cycle (client scope).');
      case DsAct.ticketSend:
        _blocked('Submit ticket',
            'No support-ticket create route is reachable by the designer role '
            '(vendor support lives in GET /vendor/tickets — read only).');
      case DsAct.openDesignLibrary:
        _blocked('Reusable Design Library',
            'The library is the web console page '
            '(Web_Console/reusable_design_library.html?role=designer); no mobile '
            'endpoint serves it and no deep link is configured in the app.');
      case DsAct.lockProfile:
        _blocked('Lock profile',
            'No designer endpoint locks a profile — PATCH /auth/profile updates '
            'full_name only.');
      case DsAct.sendProfile:
        _blocked('Send profile',
            'No designer endpoint sends a profile — the only write is '
            'PATCH /auth/profile (full_name).');
      case DsAct.printProfile:
        _blocked('Print profile',
            'No designer endpoint prints a profile card — ID-card printing is the '
            'school-side card pipeline, not this role.');
      case DsAct.requestCorrection:
        _blocked('Request correction',
            'Profile corrections route to School Admin — no designer endpoint '
            'exists for this role.');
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
    final t = DsScreen.titleFor(_route, _state);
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
