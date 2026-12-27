import 'package:flutter/material.dart';

import '../api.dart';
import '../core/widgets/scroll_progress.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart';
import 'vendor_data.dart';
import 'vendor_school_signups.dart';
import 'vendor_screens.dart';
import 'vendor_sync_screens.dart';

/// EdumID Vendor / Field-Executive app — a faithful port of the prototype
/// [vendor_fe_app_prototype.html] (`V_` namespace + `V_SCREENS` + `V_NAV`).
///
/// The shell reproduces the prototype's screen router ([VendorApp.screens]
/// order for the `V#` review badge), bottom nav (`V_NAV`: Home / Schools /
/// Students / Alerts / More), app-bar titles (`V_appbarFor`) and the
/// collect → capture → complete stage flow + print-job flow EXACTLY.
///
/// The role is server-side (login JWT); this app NEVER decides its own role and
/// ships no demo role switcher. LIVE endpoints are threaded wherever the
/// controller guard confirms vendor access (`@RequireScope('vendor')` on
/// `/clients`, `/clients/:id/students[+ /roster-counts]`, `PATCH .../students/:id`;
/// user-scoped `/notifications`). Every action whose endpoint/permission is not
/// confirmed renders the honest blocked-state dialog ([showBlockedDialog]) —
/// never a fake success, never a dead button (R-1/R-2).
class VendorApp extends StatefulWidget {
  const VendorApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Field Executive';

  /// The prototype's V_SCREENS order (authoritative) — drives the `V#` badge.
  static const List<String> screens = [
    'home', 'profile', 'schools', 'school', 'students', 'collect', 'capture',
    'complete', 'notifications', 'more', 'social', 'printjobs', 'printjob',
  ];

  @override
  State<VendorApp> createState() => _VendorAppState();
}

class _VendorAppState extends State<VendorApp> {
  /// The prototype's V_NAV (5 bottom-nav destinations). 'more' is a real screen
  /// (V_screenMore), so no More bottom-sheet is used.
  static const List<M3Destination> _nav = [
    M3Destination('home', 'Home', Icons.home_outlined),
    M3Destination('schools', 'Schools', Icons.school_outlined),
    M3Destination('students', 'Students', Icons.person_outline),
    M3Destination('notifications', 'Alerts', Icons.notifications_none),
    M3Destination('more', 'More', Icons.apps),
  ];

  static const Set<String> _navIds = {'home', 'schools', 'students', 'notifications', 'more'};

  String _route = 'home';
  final List<String> _stack = [];
  Map<String, dynamic>? _client; // selected real client (from GET /clients)
  Map<String, dynamic>? _student; // selected real student (from GET .../students)
  Map<String, dynamic>? _job; // selected real print order (GET /vendor/print-jobs)
  List<Map<String, dynamic>> _classes = []; // roster-counts for the collect form
  int _schoolCount = 0;
  int _unread = 0;

  int get _screenNumber => VendorApp.screens.indexOf(_route) + 1;

  bool get _isNavTab => _navIds.contains(_route);

  @override
  void initState() {
    super.initState();
    _primeCounts();
  }

  /// Prime the bell badge + home "Assigned Schools" stat from LIVE endpoints.
  /// Failures leave the counts at 0 (honest — never a fabricated count).
  Future<void> _primeCounts() async {
    try {
      final clients = await widget.api.vendorClients();
      if (!mounted) return;
      setState(() => _schoolCount = clients.length);
    } catch (_) {}
    try {
      final n = await widget.api.notifications();
      if (!mounted) return;
      setState(() => _unread = (n['unread'] as int? ?? 0));
    } catch (_) {}
  }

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

  void _openClient(Map<String, dynamic> c) {
    _client = c;
    _go('school');
  }

  Future<void> _openStudents() async {
    _go('students');
  }

  Future<void> _openStudent(Map<String, dynamic> s) async {
    setState(() => _student = s);
    final clientId = '${_client?['id'] ?? ''}';
    try {
      final counts = await widget.api.vendorRosterCounts(clientId);
      _classes = counts.map((e) => Map<String, dynamic>.from(e as Map)).toList();
    } catch (_) {
      _classes = [];
    }
    _go('collect');
  }

  void _openJob(Map<String, dynamic> j) {
    _job = j;
    _go('printjob');
  }

  Future<void> _signOut() async {
    try {
      await widget.api.logout();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Signed out — please relaunch to sign in again.')));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Sign out failed: $e')));
    }
  }

  void _refreshBell() {
    widget.api.notifications().then((n) {
      if (!mounted) return;
      setState(() => _unread = (n['unread'] as int? ?? 0));
    }).catchError((_) {});
  }

  /// Sample per-school project metadata for the selected client (matched by
  /// school_code); falls back to the first seed school.
  Map<String, dynamic> _metaFor(Map<String, dynamic>? c) {
    if (c != null) {
      final code = '${c['school_code'] ?? ''}';
      for (final s in VendorData.schools) {
        if ('${s['code']}' == code) return s;
      }
    }
    return VendorData.schools.first;
  }

  Widget _body() => switch (_route) {
        'home' => VendorHomeScreen(
            api: widget.api, schoolCount: _schoolCount, onNav: _go, onBlocked: _blocked),
        'profile' => VendorProfileScreen(api: widget.api, onBlocked: _blocked),
        'schools' => VendorSchoolsScreenView(api: widget.api, onOpen: _openClient),
        'school' => _client == null
            ? _pickSchool()
            : VendorSchoolDetailScreen(
                api: widget.api,
                client: _client!,
                onOpenStudents: _openStudents,
                onBlocked: _blocked,
                onClientChanged: (c) {
                  if (!mounted) return;
                  setState(() => _client = c);
                }),
        'students' => _client == null
            ? _pickSchool()
            : VendorStudentsScreenView(
                api: widget.api,
                clientId: '${_client!['id']}',
                clientCode: '${_client!['school_code'] ?? ''}',
                project: '${_metaFor(_client)['project']}',
                pending: _metaFor(_client)['pending'] as int,
                assigned: _metaFor(_client)['assigned'] as int,
                deadline: '${_metaFor(_client)['deadline']}',
                onOpenStudent: _openStudent,
                onOpenSync: () => _go('sync'),
                onOpenConflicts: () => _go('conflict'),
                onBlocked: _blocked),
        'sync' => _client == null
            ? _pickSchool()
            : VendorSyncScreen(
                api: widget.api,
                clientId: '${_client!['id']}',
                onBlocked: _blocked),
        'conflict' => _client == null
            ? _pickSchool()
            : VendorConflictScreen(
                api: widget.api,
                clientId: '${_client!['id']}',
                onBlocked: _blocked),
        'collect' => _student == null
            ? _pickSchool()
            : VendorCollectScreen(
                api: widget.api,
                clientId: '${_client?['id'] ?? ''}',
                student: _student!,
                classes: _classes,
                onBack: _back,
                onCapture: () => _go('capture'),
                onSubmitted: () => _go('complete'),
                onBlocked: _blocked),
        'capture' => _student == null
            ? _pickSchool()
            : VendorCaptureScreen(
                api: widget.api,
                clientId: '${_client?['id'] ?? ''}',
                student: _student!,
                onBack: _back,
                onUploaded: () => _go('complete')),
        'complete' => _student == null
            ? _pickSchool()
            : VendorCompleteScreen(
                api: widget.api,
                studentId: '${_student!['id']}',
                student: _student!, onPrev: _back, onNext: () => _go('students')),
        'notifications' => VendorNotificationsScreenView(
            api: widget.api, onChanged: _refreshBell, onBlocked: _blocked),
        'schoolsignups' =>
          VendorSchoolSignupsScreen(api: widget.api, onBlocked: _blocked),
        'more' => VendorMoreScreen(onNav: _go, onBlocked: _blocked, onSignOut: _signOut,
            onNotificationPrefs: () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => NotificationPrefsScreen(api: widget.api),
            ))),
        'social' => VendorSocialScreen(api: widget.api, onBlocked: _blocked),
        'printjobs' => VendorPrintJobsScreen(
            api: widget.api,
            schoolName: '${_client?['name'] ?? _metaFor(_client)['name']}',
            onOpenJob: _openJob),
        'printjob' => _job == null
            ? VendorPrintJobsScreen(
                api: widget.api,
                schoolName: '${_client?['name'] ?? _metaFor(_client)['name']}',
                onOpenJob: _openJob)
            : VendorPrintJobScreen(
                api: widget.api,
                job: _job!, schoolName: '${_client?['name'] ?? _metaFor(_client)['name']}',
                onBack: _back, onBlocked: _blocked),
        _ => VendorHomeScreen(api: widget.api, schoolCount: _schoolCount, onNav: _go, onBlocked: _blocked),
      };

  /// The Students/Collect tab with no school chosen yet — prompt to pick one.
  Widget _pickSchool() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: PrEmpty(
            icon: Icons.school_outlined,
            title: 'Choose a school first',
            sub: 'Pick an assigned school to see its student collection roster '
                '(GET /clients → GET /clients/:id/students).',
            action: PrButton('My schools', icon: Icons.school_outlined, onTap: () => _go('schools')),
          ),
        ),
      );

  /// Title/subtitle reproduced exactly from the prototype's `V_appbarFor` map.
  (String, String) _titleFor(String id) {
    const adm = ''; // student adm is shown on the collect/capture/complete bodies
    final client = _client;
    final meta = _metaFor(client);
    return switch (id) {
      'home' => ('EdumID Field Collection', VendorData.vendor),
      'profile' => ('Profile', VendorData.name),
      'schools' => ('Assigned schools', VendorData.vendorCode),
      'school' => ('${client?['name'] ?? meta['name']}', '${client?['school_code'] ?? meta['code']}'),
      'students' => ('Student collection', '${meta['project']}'),
      'sync' => ('Sync status', '${meta['project']}'),
      'conflict' => ('Sync conflicts', '${client?['school_code'] ?? meta['code']}'),
      'collect' => ('Collect', adm),
      'capture' => ('Photo capture', adm),
      'complete' => ('Collection complete', adm),
      'notifications' => ('Notifications', '$_unread unread'),
      'schoolsignups' => ('School signups', 'Main Vendor approval queue'),
      'social' => ('Social & Recognition', 'Sample data — no share endpoint'),
      'printjobs' => ('Print & dispatch', '${client?['name'] ?? meta['name']}'),
      'printjob' => ('Print job', '${_job?['adm'] ?? ''}'),
      'more' => ('More', 'Settings & account'),
      _ => ('EdumID Field Collection', VendorData.vendor),
    };
  }

  @override
  Widget build(BuildContext context) {
    final t = _titleFor(_route);
    final idx = _screenNumber;
    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: idx <= 0 ? '' : 'V$idx',
        title: t.$1,
        body: ScrollProgressLine(child: _body()),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        unreadCount: _unread,
        onNotifications: () => _go('notifications'),
      ),
    );
  }
}
