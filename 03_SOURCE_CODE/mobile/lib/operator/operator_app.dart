import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import 'operator_data.dart';
import 'operator_screens.dart';

/// EdumID Machine-Operator app — a faithful port of the prototype
/// [operator_app_prototype.html] (`O_` namespace + `O_screenFor` + `O_navbar`).
///
/// The shell reproduces the prototype's screen router ([OperatorApp.screens]
/// order), bottom nav (`O_navbar`: Today / Tasks / Execute / Issues / Activity),
/// app-bar titles (`O_metaFor`) and the today → tasks → job → exec workflow +
/// issue flow EXACTLY.
///
/// The role is server-side (login JWT); this app NEVER decides its own role and
/// ships no demo role switcher. The ONE LIVE action is the Execution quantity
/// log → `POST /ops/stages/:assignmentId/progress` (C45, the ASSIGNED operator
/// only — verified in ops.service.spec.ts; every other ops route is
/// Super-Admin / Production-Manager / client-scoped). Every action whose
/// endpoint/permission is not confirmed renders the honest blocked-state dialog
/// ([showBlockedDialog]) — never a fake success, never a dead button (R-1/R-2).
class OperatorApp extends StatefulWidget {
  const OperatorApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Machine Operator';

  /// The prototype's O_screenFor order (authoritative) — drives the `O#` badge.
  static const List<String> screens = [
    'today', 'tasks', 'job', 'exec', 'issues', 'activity', 'profile',
    'login', 'forgot', 'otp', 'resetpass',
  ];

  @override
  State<OperatorApp> createState() => _OperatorAppState();
}

class _OperatorAppState extends State<OperatorApp> {
  /// The prototype's O_navbar (5 bottom-nav destinations).
  static const List<M3Destination> _nav = [
    M3Destination('today', 'Today', Icons.calendar_today_outlined),
    M3Destination('tasks', 'Tasks', Icons.assignment_outlined),
    M3Destination('exec', 'Execute', Icons.fact_check_outlined),
    M3Destination('issues', 'Issues', Icons.warning_amber_rounded),
    M3Destination('activity', 'Activity', Icons.history),
  ];

  static const Set<String> _navIds = {'today', 'tasks', 'exec', 'issues', 'activity'};

  String _route = 'today';
  final List<String> _stack = [];
  OpJobsState _jobsState = const OpJobsState(loading: true);
  late List<OpIssue> _issues = OperatorData.freshIssues();
  String _selJobId = 'OP-2071'; // O_state.selJob
  String _issueType = 'Machine'; // O_state.issueType
  bool _paused = false; // O_state.paused
  int _queueLen = 0; // offline batches awaiting sync (LIVE log ⇒ 0, honest)
  bool _loggedIn = true; // O_state.loggedIn (prototype boots signed-in)
  bool _qtyBusy = false;

  /// The live job list — the single source for every operator screen.
  List<OpJob> get _jobs => _jobsState.jobs;

  /// The selected job (O_state.selJob), or null when there is no live job yet.
  OpJob? get _active {
    final jobs = _jobsState.jobs;
    if (jobs.isEmpty) return null;
    return jobs.firstWhere((j) => j.id == _selJobId, orElse: () => jobs.first);
  }

  int get _screenNumber => OperatorApp.screens.indexOf(_route) + 1;

  bool get _isNavTab => _navIds.contains(_route);

  @override
  void initState() {
    super.initState();
    _loadJobs();
  }

  /// LIVE: read the ASSIGNED operator's job list (GET /ops/jobs, C45). On
  /// `{data:null}` the honest-empty state names the endpoint's exact
  /// `meta.reason` (no_operator_scope / no_assigned_jobs) — never invented
  /// rows. On a non-2xx the error string is kept for the error + Retry state.
  Future<void> _loadJobs() async {
    setState(() => _jobsState = const OpJobsState(loading: true));
    try {
      final env = await widget.api.opsJobs();
      if (!mounted) return;
      final data = env['data'];
      final meta = env['meta'];
      final rows = (data is List)
          ? data.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
          : <Map<String, dynamic>>[];
      if (rows.isEmpty) {
        final reason = (meta is Map) ? '${meta['reason'] ?? ''}' : '';
        setState(() => _jobsState = OpJobsState(
            reason: reason.isEmpty ? 'no_assigned_jobs' : reason));
        return;
      }
      setState(() =>
          _jobsState = OpJobsState(jobs: rows.map(OpJob.fromOps).toList()));
    } catch (e) {
      if (!mounted) return;
      setState(() => _jobsState = OpJobsState(error: '$e'));
    }
  }

  void _retryJobs() => _loadJobs();

  void _go(String id) {
    if (id == _route) return;
    setState(() {
      _stack.add(_route);
      _route = id;
    });
  }

  void _back() {
    setState(() {
      if (_stack.isNotEmpty) _route = _stack.removeLast();
    });
  }

  void _blocked(String title, String reason) => showBlockedDialog(context, title, reason);

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg)));
  }

  void _openJob(OpJob j) {
    setState(() => _selJobId = j.id);
    _go('job');
  }

  void _openExec(OpJob j) {
    setState(() => _selJobId = j.id);
    _go('exec');
  }

  void _cycleJob() {
    final jobs = _jobs;
    if (jobs.isEmpty) return;
    final i = jobs.indexWhere((j) => j.id == _selJobId);
    final n = jobs[(i + 1) % jobs.length];
    setState(() => _selJobId = n.id);
    _toast('Viewing ${n.id}');
  }

  void _tick(String group, String id) {
    final j = _active;
    if (j == null) {
      _toast('No active job — assign a task first.');
      return;
    }
    if (j.status == 'done') {
      _toast('Task already completed.');
      return;
    }
    setState(() {
      final arr = group == 'setup' ? j.setup : j.end;
      final k = arr.indexOf(id);
      if (k >= 0) {
        arr.removeAt(k);
      } else {
        arr.add(id);
      }
    });
  }

  /// LIVE: log a quantity batch of 50 to the C45 stage-progress endpoint.
  /// Only the operator ASSIGNED to the stage succeeds (server-enforced); on any
  /// failure the local quantity is NOT changed — never a fake success.
  Future<void> _logQty() async {
    final j = _active;
    if (j == null) {
      _toast('No active job — assign a task first.');
      return;
    }
    if (j.status == 'done') {
      _toast('Task completed — quantity locked.');
      return;
    }
    final assignmentId = j.assignmentId;
    if (assignmentId == null) {
      _blocked('Log quantity',
          'This job has no C45 stage-assignment id in its record — quantity '
          'cannot be logged to POST /ops/stages/:id/progress.');
      return;
    }
    if (_qtyBusy) return;
    setState(() => _qtyBusy = true);
    try {
      await widget.api.opsRecordStageProgress(assignmentId, {'quantity': 50});
      if (!mounted) return;
      final next = (j.qty + 50).clamp(0, j.target);
      if (next == j.qty) {
        // Already at target: the batch would not change the displayed qty, so
        // no log/toast claims a +50 that did not land (honest).
        _toast('Already at target ($next) — no change logged.');
        return;
      }
      setState(() {
        j.qty = next;
        j.log.add(OpLogBatch(t: _now(), n: 50, synced: true));
      });
      _toast('Logged +50 · total $next');
    } catch (e) {
      if (!mounted) return;
      _toast('Log failed (no local change): $e');
    } finally {
      if (mounted) setState(() => _qtyBusy = false);
    }
  }

  /// −50 adjust: no endpoint reduces/voids a logged batch (recordStageProgress
  /// only records positive quantity) — honest block, never a fake decrement.
  void _adjust() => _blocked(
      'Adjust quantity',
      'No operator endpoint reduces/voids a logged batch — quantity '
      'corrections are Production-Manager authority. '
      '(POST /ops/stages/:id/progress records positive quantity only.)');

  void _begin() => _blocked('Begin task',
      'No operator endpoint begins a task — start-print is a Production '
      'Manager action (C45).');

  void _pause() => _blocked('Pause run',
      'No operator run-pause endpoint exists. SLA pause/resume are complaint-'
      'scoped and Super-Admin/PM only (C44); a run pause is not in the ops '
      'module.');

  void _resume() => _blocked('Resume run',
      'No operator run-resume endpoint exists (see Pause run).');

  void _complete() => _blocked('Complete → QC handoff',
      'Handoff to QC is mark-ready (C46), a Production-Manager-only action — '
      'no operator endpoint.');

  void _report() => _go('issues');

  void _attachPhoto() => _blocked('Attach photo',
      'No confirmed photo-upload endpoint for a production issue (ops module '
      'has no create-issue/upload route).');

  void _submitIssue() => _blocked('Report to PM',
      'No production-issue create endpoint exists in the ops module. The '
      'complaint SLA routes (pause/resume/escalate) are complaint-scoped and '
      'Super-Admin/PM only — not a create, and not operator-permitted.');

  void _changePwd() => showDialog<void>(
        context: context,
        builder: (_) => ChangePasswordDialog(api: widget.api),
      );

  void _editProfile() => showDialog<void>(
        context: context,
        builder: (_) => EditProfileDialog(api: widget.api),
      );

  Future<void> _signOut() async {
    var serverOk = true;
    try {
      await widget.api.logout();
    } catch (_) {
      serverOk = false;
    }
    if (!mounted) return;
    setState(() {
      _loggedIn = false;
      _route = 'login';
    });
    _toast(serverOk
        ? 'Signed out · 365-day persistent login revoked (C61)'
        : 'Signed out locally — server logout failed; token may still be valid.');
  }

  void _authSubmit(String title, String reason) => _blocked(title, reason);

  String _now() {
    final d = DateTime.now();
    return '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
  }

  /// Title/subtitle reproduced exactly from the prototype's `O_metaFor` map.
  (String, String) _titleFor(String id) {
    final me = OperatorData.me;
    final j = _active;
    return switch (id) {
      'today' => ('EdumID Operator', me.machine),
      'tasks' => ('My Tasks', 'Assigned to me'),
      'job' => ('Task', j?.id ?? '—'),
      'exec' => ('Execution', 'Setup · quantity · run'),
      'issues' => ('Issues', 'Report & register'),
      'activity' => ('Activity', 'My history'),
      'profile' => ('My Profile', 'Security & password'),
      _ => ('EdumID Operator', me.machine),
    };
  }

  /// Honest loading/error/empty state for the job detail / execution routes
  /// when there is no live job yet (never a crash on an empty list).
  Widget _jobsFallback() => OpJobsStateView(
        state: _jobsState,
        onRetry: _retryJobs,
        rowsBuilder: (context, _) => const SizedBox.shrink(),
      );

  Widget _body() {
    if (!_loggedIn) {
      return switch (_route) {
        'forgot' => OpForgotScreen(
            onSend: () => _authSubmit('Send verification code',
                'No in-app re-auth endpoint — password reset is the global '
                'sign-in flow (POST auth/password/reset/request).'),
            onBackLogin: () => setState(() => _route = 'login'),
            onBlocked: _blocked),
        'otp' => OpOtpScreen(
            onVerify: () => _authSubmit('Verify OTP',
                'No in-app OTP-verify endpoint — authentication is the global '
                'sign-in flow (POST auth/otp/login/verify).'),
            onBackLogin: () => setState(() => _route = 'login'),
            onBlocked: _blocked),
        'resetpass' => OpResetPassScreen(
            onUpdate: () => _authSubmit('Update password',
                'No in-app reset endpoint wired here — password reset is the '
                'global sign-in flow (POST auth/password/reset).'),
            onBackLogin: () => setState(() => _route = 'login'),
            onBlocked: _blocked),
        _ => OpLoginScreen(
            onSignIn: () => _authSubmit('Sign in',
                'No in-app re-auth endpoint — the app is already '
                'authenticated via the global server login (POST auth/login).'),
            onForgot: () => setState(() => _route = 'forgot'),
            onBlocked: _blocked),
      };
    }
    return switch (_route) {
      'today' => OpHomeScreen(
          jobs: _jobs,
          jobsState: _jobsState,
          onRetry: _retryJobs,
          issues: _issues,
          onNav: _go,
          onBlocked: _blocked),
      'tasks' => OpTasksScreen(
          jobs: _jobs,
          jobsState: _jobsState,
          onRetry: _retryJobs,
          onOpenJob: _openJob),
      'job' => _active == null
          ? _jobsFallback()
          : OpJobScreen(
              job: _active!,
              onOpenExec: () => _openExec(_active!),
              onBack: _back,
              onBlocked: _blocked),
      'exec' => _active == null
          ? _jobsFallback()
          : OpExecScreen(
              job: _active!,
              paused: _paused,
              queueLen: _queueLen,
              onCycle: _cycleJob,
              onTick: _tick,
              onLogQty: _logQty,
              onAdjust: _adjust,
              onBegin: _begin,
              onPause: _pause,
              onResume: _resume,
              onComplete: _complete,
              onReport: _report,
              onBlocked: _blocked),
      'issues' => OpIssuesScreen(
          issues: _issues,
          issueType: _issueType,
          onType: (t) => setState(() => _issueType = t),
          onAttach: _attachPhoto,
          onSubmit: _submitIssue,
          onBlocked: _blocked),
      'activity' => OpActivityScreen(
          jobs: _jobs,
          jobsState: _jobsState,
          onRetry: _retryJobs,
          queueLen: _queueLen),
      'profile' => OpProfileScreen(
          onEditProfile: _editProfile, onChangePwd: _changePwd, onSignOut: _signOut),
      _ => OpHomeScreen(
          jobs: _jobs,
          jobsState: _jobsState,
          onRetry: _retryJobs,
          issues: _issues,
          onNav: _go,
          onBlocked: _blocked),
    };
  }

  @override
  Widget build(BuildContext context) {
    // Auth screens render bare (no chrome) exactly as the prototype gates
    // appbar + navbar on state.loggedIn.
    if (!_loggedIn) {
      return PopScope(
        canPop: false,
        child: Scaffold(
          backgroundColor: Theme.of(context).colorScheme.surface,
          body: SafeArea(child: _body()),
        ),
      );
    }
    final t = _titleFor(_route);
    final idx = _screenNumber;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: idx <= 0 ? '' : 'O$idx',
        title: t.$1,
        body: _body(),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        // The operator prototype's app-bar has no Alerts bell; the only
        // notifications endpoint is user-scoped and surfaced by the vendor
        // app. Honest-block rather than a dead bell (R-2).
        onNotifications: () => _blocked('Notifications',
            'The operator prototype has no Alerts tab; the user-scoped '
            'notifications endpoint is surfaced by the vendor Field-Executive '
            'app, not here.'),
      ),
    );
  }
}
