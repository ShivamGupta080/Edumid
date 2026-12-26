import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';

import '../api.dart';
import '../core/widgets/aurora_background.dart';
import '../core/widgets/scroll_progress.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import '../push/notice_deeplink.dart';
import '../push/push_alerts.dart';
import '../push/push_auto.dart';
import '../school/notification_center.dart';
import 'parent_data.dart';
import 'parent_incoming_call.dart';
import 'parent_live.dart';
import 'parent_live_screens.dart';
import 'parent_push_stub.dart'
    if (dart.library.io) '../push/push_status_io.dart'
    if (dart.library.js_interop) 'parent_push_web.dart';
import 'parent_screens.dart';

/// EdumID Parent app — a faithful port of the prototype
/// `02_DESIGN/Mobile_Design/parent_app_prototype.html` (`SCREENS` + `NAV` +
/// `appbarFor`).
///
/// The shell reproduces the prototype's screen router ([ParentApp.screens]
/// order, driving the `P#` screen-number badge), bottom nav ([_nav]: Home /
/// ID Card / Verify / More), app-bar titles + subtitles (`appbarFor`) and the
/// back-arrow set EXACTLY. The auth screens the prototype renders
/// (login/otp/forgot/resetpass) are intentionally NOT here: real sign-in is the
/// shared email/OTP flow whose JWT resolves the `parent` role server-side
/// (§13.5) — the app never decides its own role.
///
/// ── ENDPOINT / WIRING (live backend :3100) ────────────────────────────────
/// The `parent` role has a dedicated controller (`parent.controller.ts`) and is
/// fully wired here through [ParLiveController]:
///   • GET /parent/profile            — parent identity (home hero, verify)
///   • GET /parent/wards              — phone-matched wards (chips, lists)
///   • GET /parent/wards/:id/profile  — child detail (DOB/gender/blood/guardians)
///   • GET /parent/attendance         — wards' attendance (real)
///   • GET /parent/id-card-status     — wards' photo/card availability
///   • GET /parent/proofs             — wards' proofs (real, via class→project)
///   • GET /parent/notices            — school notices (real)
///   • GET /parent/corrections        — wards' correction requests (real)
///   • GET /parent/transport          — own-child bus identity (honest-empty)
///   • GET /parent/calendar/fees/social-cards — honest-empty (no backing table)
///   • GET /notifications + POST /notifications/:id/read — user-scoped inbox
///   • POST /notifications/mark-all-read — bulk mark the caller's own unread
///   • POST /parent/verify + GET /parent/wards/:id/verification — the parent's
///     data confirmation (snake_case `student_id` body) + its current state
///   • GET/POST /notifications/preferences — per-event per-channel prefs (C55)
///   • POST /school/corrections (via [Api.raiseCorrection]) — parent submit
/// A field an endpoint does not return renders the honest `—` marker (C28),
/// never a prototype sample. Only an action with no confirmed endpoint at all
/// (proof sign-off/preview, biometric enrolment, language) honest-blocks
/// naming the missing route — see `parent_screens.dart`.
class ParentApp extends StatefulWidget {
  const ParentApp({
    super.key,
    required this.api,
    this.pushStatus = webPushStatus,
    this.enablePush = enableWebPushAlerts,
  });
  final Api api;

  /// The "Call alerts (notifications)" state reader / enabler. Defaults to the
  /// conditional-import platform implementation (web PushManager on web,
  /// honest `unsupported` elsewhere); tests inject fakes.
  final PushAlertsStatus Function({String school}) pushStatus;
  final Future<PushAlertsStatus> Function(Api api, {String school}) enablePush;

  static const String roleLabel = 'Parent';

  /// The prototype's SCREENS order (authoritative) — drives the `P#` badge.
  /// login/otp are excluded: they are the shared auth flow, not app screens.
  static const List<String> screens = [
    'home', 'idcard', 'verify', 'bus', 'notifications', 'correction',
    'attendance', 'notices', 'wards', 'ward-dash', 'more', 'social', 'support',
  ];

  @override
  State<ParentApp> createState() => _ParentAppState();
}

class _ParentAppState extends State<ParentApp> with AutoPushRegistration {
  /// P13 "PUSH": this device registers automatically after login (first frame)
  /// and on every app resume — no hidden tap. [onPushRegistered] mirrors the
  /// honest result into the "Call alerts" banner/toggle below.
  @override
  Api get pushApi => widget.api;

  @override
  String get pushSchool {
    final s = _live.schoolName;
    return s == kParEmpty ? '' : s;
  }

  @override
  void onPushRegistered(PushAutoOutcome outcome) {
    if (!mounted) return;
    final s = PushAuto.status(school: pushSchool);
    if (s.state != _pushStatus.state || s.detail != _pushStatus.detail) {
      setState(() => _pushStatus = s);
    }
  }

  /// The prototype's NAV (4 bottom-nav destinations); 'more' is a real screen.
  static const List<M3Destination> _nav = [
    M3Destination('home', 'Home', Icons.home_outlined),
    M3Destination('idcard', 'ID Card', Icons.badge_outlined),
    M3Destination('verify', 'Verify', Icons.verified_outlined),
    M3Destination('more', 'More', Icons.more_horiz),
  ];

  static const Set<String> _navIds = {'home', 'idcard', 'verify', 'more'};

  /// Screens that carry a back arrow in the prototype app-bar (`appbarFor`).
  static const Set<String> _backScreens = {
    'idcard', 'verify', 'bus', 'notifications', 'correction', 'attendance',
    'notices', 'wards', 'ward-dash', 'social',
  };

  /// The prototype's social header counters (`state.socShares` / `socReach`).
  static const int _socShares = 0;
  // Social & Recognition is honest-empty (no social-cards table) — 0 reach,
  // never the prototype's invented 18,200.
  static const int _socReach = 0;

  String _route = 'home';
  final List<String> _stack = [];
  int _wardIdx = 0; // the active ward (`setWard`) — default w1.
  late final ParLiveController _live;

  /// Voice-call notices that already rang in THIS session — one notice rings
  /// once per session, so Decline/End never re-opens the same prompt.
  final Set<String> _callRang = <String>{};

  /// The voice-call notice currently ringing (full-screen overlay), if any.
  ParentCallNotice? _call;

  /// How each call ended in THIS session (`missed` / `declined` / `answered`) —
  /// the notices list shows it honestly ("Missed call" after the 45 s timeout).
  final Map<String, ParentCallOutcome> _callOutcomes =
      <String, ParentCallOutcome>{};

  /// A deep-link / push notice id that must ring as soon as the notices load
  /// (`?voiceCall=<noticeId>` on web, FCM data on Android, SW postMessage).
  String? _pendingCallId;

  /// Push deep link for the NOTIFICATION CENTER (`?noticeId=<id>`): the app
  /// starts on the notification center and opens that notice full-screen.
  String? _pendingNoticeId;

  /// "Call alerts" banner: shown once per session until the parent enables
  /// alerts (permission is requested on the button tap — never auto-prompted).
  PushAlertsStatus _pushStatus = const PushAlertsStatus.off();
  bool _pushBannerDismissed = false;
  bool _pushBusy = false;
  bool _pushChecked = false;

  /// Offline / back-online notice (handoff §7.5) — the connectivity stream is
  /// best-effort: a platform without the plugin (tests, restricted web) simply
  /// never fires it.
  StreamSubscription<List<ConnectivityResult>>? _connSub;

  /// The live wards, adapted to the prototype model ([liveParWard]) so the
  /// screens keep their approved visuals but render REAL data. Honest empty
  /// list when the school has no phone-matched ward for this parent.
  List<ParWard> get _wards => [
        for (final w in _live.wards) liveParWard(_live, w),
      ];

  ParWard get _ward => _wards[_wardIdx.clamp(0, _wards.length - 1)];

  /// The real student id for the active ward (phone-matched via the backend),
  /// so the ward ID-card PDF download hits a real record. Empty when the
  /// school has no phone-matched student for this parent (design preview).
  String get _liveWardId => _live.wardLiveId(_wardIdx);

  int get _screenNumber => ParentApp.screens.indexOf(_route) + 1;
  bool get _isNavTab => _navIds.contains(_route);
  bool get _showBack => _backScreens.contains(_route);

  @override
  void initState() {
    super.initState();
    _live = ParLiveController(widget.api)..addListener(_onLive);
    _live.load();
    // Push deep link → notification center, then that notice full-screen.
    _pendingNoticeId = pendingNoticeId();
    if (_pendingNoticeId != null) _route = 'notifications';
    // P13 PUSH deep links:
    //  • web: `?voiceCall=<noticeId>` in the URL (SW Accept / cold start)
    //  • web: the /push/ service worker's postMessage while the app runs
    //  • Android: PushAlerts.emitVoiceCall from the FCM / full-screen intent
    _pendingCallId = pendingVoiceCallNoticeId();
    listenForSwVoiceCalls();
    PushAlerts.clearHandlers();
    PushAlerts.onVoiceCall((t) {
      if (!mounted) return;
      _ringNotice(t.noticeId);
    });
    if (_pendingCallId != null) {
      // Notices may already be loaded; otherwise _onLive picks it up.
      WidgetsBinding.instance.addPostFrameCallback((_) => _maybeRing());
    }
    _watchConnectivity();
  }

  /// Offline / back online SnackBar (§7.5): "You are offline. Showing saved
  /// data" / "Back online". Never throws, never blocks the shell.
  void _watchConnectivity() {
    try {
      _connSub = Connectivity().onConnectivityChanged.listen((results) {
        if (!mounted) return;
        final messenger = ScaffoldMessenger.maybeOf(context);
        if (messenger == null) return;
        final offline = results.isEmpty ||
            results.every((r) => r == ConnectivityResult.none);
        messenger.hideCurrentSnackBar();
        messenger.showSnackBar(SnackBar(
          content: Text(offline
              ? 'You are offline. Showing saved data'
              : 'Back online'),
          duration: const Duration(seconds: 3),
        ));
      }, onError: (Object _) {});
    } catch (_) {
      // No connectivity plugin on this platform — nothing to announce.
    }
  }

  void _onLive() {
    if (!mounted) return;
    setState(() {});
    _maybeRing();
    if (!_live.loading && !_pushChecked) {
      _pushChecked = true;
      _refreshPushStatus();
    }
  }

  /// Read the current call-alert state (no prompt) — called once after the
  /// session loads so the banner only appears when alerts are actually off.
  void _refreshPushStatus() {
    final s = widget.pushStatus(school: _live.schoolName);
    if (!mounted) return;
    if (s.state != _pushStatus.state) setState(() => _pushStatus = s);
  }

  /// The banner's "Enable call alerts" tap — the ONLY place permission is
  /// requested (a real user gesture, per the browser rule).
  Future<void> _enableAlerts() async {
    if (_pushBusy) return;
    setState(() {
      _pushBusy = true;
      _pushStatus = const PushAlertsStatus(state: PushAlertsState.pending);
    });
    PushAlertsStatus s;
    try {
      s = await widget.enablePush(widget.api, school: _live.schoolName);
    } catch (e) {
      s = PushAlertsStatus(
          state: PushAlertsState.error, detail: 'Call alerts failed: $e');
    }
    if (!mounted) return;
    setState(() {
      _pushBusy = false;
      _pushStatus = s;
      if (s.isEnabled) _pushBannerDismissed = true;
    });
    if (s.state != PushAlertsState.enabled && s.detail.isNotEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(s.detail)));
    }
  }

  /// Rings one specific notice by id (push deep link). The row comes from the
  /// REAL GET /parent/notices list; a notice the backend did not return is
  /// never fabricated — the pending id is dropped honestly.
  void _ringNotice(String noticeId) {
    if (noticeId.isEmpty || _call != null) return;
    final rows = parCallNoticesFrom(_live.notices);
    ParentCallNotice? match;
    for (final n in rows) {
      if (n.id == noticeId) {
        match = n;
        break;
      }
    }
    if (match == null) {
      // Notices not loaded yet — retry when they arrive.
      _pendingCallId = noticeId;
      _maybeRing();
      return;
    }
    _pendingCallId = null;
    _callRang.add(match.id);
    setState(() => _call = match);
  }

  /// Trigger: once the parent session has loaded, ring the newest unread notice
  /// with `voiceCallEnabled:true` (GET /parent/notices — real rows). Each notice
  /// rings at most once per session; Decline/End adds it to [_callRang].
  ///
  /// A push deep link (`_pendingCallId`) wins over the "newest unread" pick so
  /// tapping the lock-screen notification rings exactly that notice.
  void _maybeRing() {
    if (_call != null || _live.loading) return;
    final pending = _pendingCallId;
    if (pending != null) {
      final rows = parCallNoticesFrom(_live.notices);
      for (final n in rows) {
        if (n.id == pending) {
          _pendingCallId = null;
          _callRang.add(n.id);
          setState(() => _call = n);
          return;
        }
      }
      // Not in the loaded list yet — keep waiting (a later _onLive retries).
      if (rows.isEmpty) return;
      _pendingCallId = null; // backend does not know it → drop, never fake.
    }
    final n = newestVoiceCallNotice(parCallNoticesFrom(_live.notices), _callRang);
    if (n == null) return;
    _callRang.add(n.id);
    setState(() => _call = n);
  }

  /// The call screen's caller identity — REAL values, honest `—` when the
  /// parent has no phone-matched ward or the school name did not answer.
  String get _callWardName => _wards.isEmpty ? kParEmpty : _ward.name;
  String get _callWardClass => _wards.isEmpty ? kParEmpty : _ward.className;

  /// The call screen ended (Decline / End call / 45 s ring timeout). The shell
  /// drops the prompt, remembers the outcome for the notices list, and never
  /// rings the same notice again in this session.
  void _endCall(String noticeId, ParentCallOutcome outcome) {
    if (!mounted) return;
    setState(() {
      _call = null;
      if (noticeId.isNotEmpty) _callOutcomes[noticeId] = outcome;
    });
  }

  /// Notice ids whose voice call ended missed/declined THIS session — rendered
  /// as honest "Missed call" rows in the notification center.
  Set<String> get _missedIds => {
        for (final e in _callOutcomes.entries)
          if (e.value != ParentCallOutcome.answered) e.key,
      };

  /// "Call again" from the notification center's full-screen view: leave the
  /// viewer first, then ring the REAL notice through the call screen.
  void _callAgainFromNotification(NotifyItem item) {
    Navigator.of(context).maybePop();
    _ringNotice(item.id);
  }

  @override
  void dispose() {
    _connSub?.cancel();
    _live.removeListener(_onLive);
    _live.dispose();
    super.dispose();
  }

  void _go(String id) {
    if (id == _route) return;
    if (!ParentApp.screens.contains(id)) return;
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

  void _selectWard(int i) => setState(() => _wardIdx = i);

  void _blocked(String title, String reason) =>
      showBlockedDialog(context, title, reason);

  ParentActions get _actions =>
      ParentActions(onNav: _go, onBlocked: _blocked);

  Future<void> _signOut() async {
    try {
      await widget.api.logout();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Signed out — please relaunch to sign in again.')));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Sign out failed: $e')));
    }
  }

  Widget _body() {
    // Loading: honest skeleton while the parent console reads are in flight.
    if (_live.loading) return const PrSkeletonList();
    // Hard identity failure: honest error + retry.
    if (_live.error != null) {
      return PrError(message: _live.error!, onRetry: _live.load);
    }
    // No phone-matched ward: honest empty state — never a fabricated ward.
    if (_wards.isEmpty) {
      return PrEmpty(
        icon: Icons.group_off_outlined,
        title: 'No wards linked',
        sub: 'No student in your school has your mobile as the parent contact. '
            'Ask the school to link your ward on the student record.',
        action: PrButton('Refresh', icon: Icons.refresh, onTap: _live.load),
      );
    }
    final w = _ward;
    return switch (_route) {
      'home' => ParentHomeScreen(
          wards: _wards,
          selected: _wardIdx,
          actions: _actions,
          onSelectWard: _selectWard,
          live: _live,
          api: widget.api,
        ),
      'idcard' => ParentIdCardScreen(
          ward: w,
          actions: _actions,
          api: widget.api,
          liveWardId: _liveWardId,
          live: _live,
        ),
      'verify' => ParentVerifyScreen(
          ward: w, actions: _actions, live: _live, api: widget.api),
      'bus' => ParentBusScreen(
          ward: w,
          actions: _actions,
          live: _live,
          api: widget.api,
          wards: _wards,
          selected: _wardIdx,
        ),
      'notifications' => ParentNotificationsLiveScreen(
          api: widget.api,
          onBlocked: _blocked,
          schoolName: _live.schoolName,
          missedIds: _missedIds,
          onCallAgain: _callAgainFromNotification,
          initialNoticeId: _pendingNoticeId,
        ),
      'correction' => ParentCorrectionScreen(
          ward: w, actions: _actions, live: _live, api: widget.api),
      'attendance' => ParentAttendanceScreen(
          ward: w,
          wards: _wards,
          selected: _wardIdx,
          onSelectWard: _selectWard,
          actions: _actions,
          live: _live,
        ),
      'notices' => ParentNoticesScreen(
          ward: w,
          actions: _actions,
          live: _live,
          api: widget.api,
          outcomes: _callOutcomes,
          wards: _wards,
          selected: _wardIdx,
          onSelectWard: _selectWard),
      'wards' => ParentWardsScreen(
          wards: _wards,
          selected: _wardIdx,
          actions: _actions,
          onSelectWard: _selectWard,
          live: _live,
        ),
      'ward-dash' => ParentWardDashScreen(
          wards: _wards,
          selected: _wardIdx,
          actions: _actions,
          onSelectWard: _selectWard,
          live: _live,
        ),
      'social' => ParentSocialScreen(ward: w, actions: _actions, live: _live),
      'support' => ParentSupportScreen(
          api: widget.api, actions: _actions, live: _live, ward: w),
      'more' => ParentMoreScreen(
          api: widget.api,
          ward: w,
          actions: _actions,
          onSignOut: _signOut,
          live: _live,
          pushStatus: widget.pushStatus,
          enablePush: false),
      _ => ParentHomeScreen(
          wards: _wards,
          selected: _wardIdx,
          actions: _actions,
          onSelectWard: _selectWard,
          live: _live,
          api: widget.api,
        ),
    };
  }

  /// Title/subtitle reproduced from the prototype's `appbarFor` map, but with
  /// the REAL parent/ward identity (honest empty `—` when not returned).
  (String, String) _titleFor(String id) {
    final w = _wards.isEmpty ? null : _ward;
    final parentName = _live.fullName == kParEmpty ? 'Parent' : _live.fullName;
    // Null-safe ward accessor: honest `—` when no ward is loaded yet.
    String wf(String Function(ParWard) f) => w == null ? kParEmpty : f(w);
    return switch (id) {
      'home' => ('EdumID Parent', parentName),
      'idcard' => ('Student ID Card', 'Watermarked PDF · QR'),
      'verify' => ('Proof Verification', 'Review & confirm'),
      'bus' => ('Live Bus Tracking', wf((x) => x.bus.route)),
      'notifications' => ('Notifications', 'ID card & bus'),
      'correction' => ('Correction Request', 'Student record'),
      'attendance' => ('Ward Attendance',
          '${wf((x) => x.firstName)} · ${wf((x) => x.session)}'),
      'notices' => ('Ward Notices',
          '${wf((x) => x.firstName)} · ${wf((x) => x.school)}'),
      'wards' => ('My Wards', '${_wards.length} linked to this parent'),
      'ward-dash' => ('Ward Dashboard',
          '${wf((x) => x.className)} · ${wf((x) => x.school)}'),
      'social' => ('Social & Recognition',
          '$_socShares shares · $_socReach reach'),
      'support' => ('Support', 'Tickets & help'),
      'more' => ('More', 'Settings & account'),
      _ => ('EdumID Parent', parentName),
    };
  }

  /// Shown right under the app bar while call alerts are off / blocked /
  /// unsupported — the honest state plus the one user-gesture path to enable.
  Widget? _pushBanner() {
    final s = _pushStatus;
    if (_pushBannerDismissed || s.isEnabled) return null;
    final cs = Theme.of(context).colorScheme;
    final blocked = s.state == PushAlertsState.blocked ||
        s.state == PushAlertsState.unsupported;
    final busy = s.state == PushAlertsState.pending || _pushBusy;
    return Material(
      color: blocked ? cs.errorContainer : cs.secondaryContainer,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 4, 10),
        child: Row(children: [
          Icon(blocked ? Icons.notifications_off_outlined : Icons.phone_in_talk,
              size: 20,
              color: blocked ? cs.onErrorContainer : cs.onSecondaryContainer),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Call alerts',
                  style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: blocked ? cs.onErrorContainer : cs.onSecondaryContainer)),
              Text(
                  busy
                      ? 'Enabling…'
                      : (s.state == PushAlertsState.off
                          ? 'Not enabled · tap to allow — ring on this device when the app is closed'
                          : s.label),
                  style: TextStyle(
                      fontSize: 11.5,
                      color: blocked ? cs.onErrorContainer : cs.onSecondaryContainer)),
            ]),
          ),
          if (!blocked)
            TextButton(
              onPressed: busy ? null : _enableAlerts,
              child: const Text('Enable'),
            ),
          IconButton(
            tooltip: 'Dismiss',
            onPressed: () => setState(() => _pushBannerDismissed = true),
            icon: Icon(Icons.close,
                size: 18,
                color: blocked ? cs.onErrorContainer : cs.onSecondaryContainer),
          ),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = _titleFor(_route);
    final idx = _screenNumber;
    // Prototype home (`parent_app_hermes.html:3150-3176`) has no banner between
    // the app bar and the hero — the call-alert state lives on the
    // Notifications screen instead (REPORT #6).
    final banner = _route == 'notifications' ? _pushBanner() : null;
    final shell = FocusTraversalGroup(
      // §7.6 keyboard focus on desktop: a deterministic Tab order plus the
      // primary-tinted focus overlay from buildHermesTheme.
      policy: ReadingOrderTraversalPolicy(),
      child: PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop && _stack.isNotEmpty) _back();
        },
        child: AppScaffold(
          screenId: _route,
          screenNumber: idx <= 0 ? '' : 'P$idx',
          title: t.$1,
          // Gradient scroll-progress line (Full + Low) around the scrolling body,
          // with the Full-only aurora mesh drifting behind it (handoff §8.10).
          body: ScrollProgressLine(
            child: AuroraBackground(
              child: banner == null
                  ? _body()
                  : Column(children: [banner, Expanded(child: _body())]),
            ),
          ),
          destinations: _nav,
          selectedId: _isNavTab ? _route : null,
          onDestinationSelected: _go,
          unreadCount: _live.unreadCount,
          onNotifications: () => _go('notifications'),
          // The prototype's `appbarFor` renders a back arrow on the drill-down
          // screens only.
          actions: _showBack
              ? [
                  IconButton(
                    tooltip: 'Back',
                    onPressed: _back,
                    icon: const Icon(Icons.arrow_back_outlined),
                  ),
                ]
              : null,
        ),
      ),
    );
    final call = _call;
    if (call == null) return shell;
    // Voice-call notice → full-screen prompt over the whole shell (prototype
    // note :9382 "Full-screen in the Parent app — looks like a normal call").
    return Stack(children: [
      shell,
      Positioned.fill(
        child: ParentIncomingCallScreen(
          api: widget.api,
          notice: call,
          schoolName: _live.schoolName,
          wardName: _callWardName,
          wardClass: _callWardClass,
          onEnded: _endCall,
        ),
      ),
    ]);
  }
}
