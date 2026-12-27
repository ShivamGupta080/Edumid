import 'package:flutter/material.dart';

import '../api.dart';
import '../core/widgets/scroll_progress.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart' show showBlockedDialog;
import 'bus_manifest_screen.dart';
import 'gate_scan_screen.dart';
import 'staff_data.dart';
import 'staff_ops.dart';
import 'staff_screens.dart';
import '../my_digital_vcard_screen.dart';

/// Material You Staff app — a faithful port of the EdumID
/// `staff_app_prototype.html` (A–E, 22 routes) using the shared M3 toolkit.
///
/// Nav structure, screen ids/titles, quick actions and screen hierarchy are
/// reproduced EXACTLY from the prototype's `S_navItems()` / `S_moreItems()` /
/// `S_metaFor()`, derived from the assigned role's perms (C23 · C35). The
/// assigned role is server-side in production; the Flutter app fixes it to the
/// prototype's default (`office`) and does NOT ship a demo role switcher.
///
/// LIVE staff endpoints are threaded through untouched:
///   - gate scan  -> [GateScanScreen]      (POST /staff/gate-scan)
///   - bus manifest -> [BusManifestScreen] (GET  /staff/bus-manifest/:routeId)
/// Every other screen/action with no live staff endpoint renders faithful
/// [SData] sample data and shows the honest blocked-state dialog for actions
/// that are not backend-backed — never a fake success, never a dead button.
class StaffApp extends StatefulWidget {
  const StaffApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Staff';

  @override
  State<StaffApp> createState() => _StaffAppState();
}

class _StaffAppState extends State<StaffApp> {
  /// The prototype's SCREENS order (authoritative) — drives the ST badge.
  static const List<String> _screens = [
    'home', 'datahome', 'tasks', 'students', 'student', 'invoices', 'invoice',
    'routes', 'route', 'manifest', 'gate', 'corrections', 'notices',
    'schedule', 'staffid', 'notifications', 'profile', 'more', 'gallery',
    'products', 'product', 'social', 'myvcard',
  ];

  String _route = 'home';
  String _studentId = 'st1';
  String _invoiceId = '';
  String _routeId = 'R1';
  int _productId = 1;
  final List<String> _stack = [];

  int get _screenNumber => _screens.indexOf(_route) + 1;

  /// Bottom nav derived exactly like `S_navItems()` (role-perm gated).
  List<M3Destination> get _nav => [
        for (final id in SData.navItemIds)
          M3Destination(id, _navLabel(id), _navIcon(id)),
      ];

  static String _navLabel(String id) => switch (id) {
        'home' => 'Home',
        'datahome' => 'Data',
        'tasks' => 'Tasks',
        'students' => 'Students',
        'gate' => 'Gate',
        'manifest' => 'Manifest',
        'invoices' => 'Billing',
        'routes' => 'Routes',
        'more' => 'More',
        _ => 'Home',
      };

  static IconData _navIcon(String id) => switch (id) {
        'home' => Icons.home_outlined,
        'datahome' || 'students' => Icons.groups_outlined,
        'tasks' => Icons.assignment_outlined,
        'gate' => Icons.qr_code_scanner,
        'manifest' => Icons.directions_bus_outlined,
        'invoices' => Icons.receipt_long_outlined,
        'routes' => Icons.route_outlined,
        'more' => Icons.apps_outlined,
        _ => Icons.home_outlined,
      };

  void _go(String id) {
    if (id == _route) return;
    // Live staff screens are pushed whole (their own Scaffold/AppBar) so the
    // existing real screens are reused without rewriting.
    if (id == 'gate') {
      Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => GateScanScreen(api: widget.api)),
      );
      return;
    }
    if (id == 'manifest') {
      Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => BusManifestScreen(api: widget.api)),
      );
      return;
    }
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

  bool get _isNavTab => SData.navItemIds.contains(_route);

  /// Honest blocked-state: an action whose staff backend/rule is genuinely
  /// unresolved shows a clear reason (P-113 pattern) — never a fake success.
  void _blocked(String title, String reason) =>
      showBlockedDialog(context, title, reason);

  Future<void> _signOut() async {
    try {
      await widget.api.logout();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Signed out \u2014 please relaunch to sign in again.'),
      ));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Sign out failed: ${cleanErr(e)}'),
      ));
    }
  }

  Widget _body() => switch (_route) {
        'home' => StaffHomeScreen(api: widget.api, onOpen: _go),
        'datahome' => StaffDataHomeScreen(api: widget.api, onOpen: _go),
        'tasks' => StaffTasksScreen(api: widget.api, onBlocked: _blocked),
        'students' =>
          StaffStudentsScreen(api: widget.api, onOpenStudent: _openStudent),
        'student' => StaffStudentDetailScreen(
            api: widget.api,
            studentId: _studentId,
            onBlocked: _blocked),
        'invoices' => StaffInvoicesScreen(
            api: widget.api,
            onOpenInvoice: (id) {
              _invoiceId = id;
              _go('invoice');
            },
            onBlocked: _blocked),
        'invoice' => StaffInvoiceScreen(invoiceId: _invoiceId, onBlocked: _blocked),
        'routes' => StaffRoutesScreen(
            api: widget.api,
            onOpenRoute: (id) {
              _routeId = id;
              _go('route');
            },
            onBlocked: _blocked),
        'route' => StaffRouteScreen(
            api: widget.api,
            routeId: _routeId,
            onOpenManifest: () => _go('manifest'),
            onBlocked: _blocked),
        'corrections' => StaffCorrectionsScreen(api: widget.api, onBlocked: _blocked),
        'notices' => StaffNoticesScreen(api: widget.api, onBlocked: _blocked),
        'schedule' => const StaffScheduleScreen(),
        'staffid' => StaffStaffIdScreen(
            onBlocked: _blocked, api: widget.api),
        'notifications' =>
          StaffNotificationsScreen(api: widget.api, onBlocked: _blocked),
        'profile' => StaffProfileScreen(api: widget.api, onBlocked: _blocked),
        'myvcard' => MyDigitalVcardScreen(api: widget.api),
        'more' => StaffMoreScreen(onOpen: _go, onSignOut: _signOut),
        'gallery' => StaffGalleryScreen(
            onOpenProduct: (id) {
              _productId = id;
              _go('product');
            },
            onBlocked: _blocked),
        'products' => StaffProductsScreen(
            onOpenProduct: (id) {
              _productId = id;
              _go('product');
            },
            onBlocked: _blocked),
        'product' => StaffProductScreen(productId: _productId, onBlocked: _blocked),
        'social' => StaffSocialScreen(onBlocked: _blocked),
        // 'gate' / 'manifest' are pushed whole in [_go]; fall back to home.
        _ => StaffHomeScreen(api: widget.api, onOpen: _go),
      };

  void _openStudent(String id) {
    _studentId = id;
    _go('student');
  }

  /// Title/subtitle reproduced exactly from the prototype's `S_metaFor()`
  /// (datahome falls through to the home meta, as in the prototype).
  (String, String) _titleFor(String id) {
    final school = SData.school;
    final role = SData.roleName;
    return switch (id) {
      'home' => ('EdumID Staff', '$school \u00b7 $role'),
      'datahome' => ('EdumID Staff', '$school \u00b7 $role'),
      'tasks' => ('Tasks', 'Assigned to me'),
      'students' => ('Students', 'Search & profile'),
      'student' => ('Student', 'Detail & permissions'),
      'gate' => ('Gate Scanner', 'Entry \u00b7 exit logging'),
      'manifest' => ('Bus Manifest', 'Route 1 \u00b7 Whitefield'),
      'invoices' => ('Invoices', 'School billing'),
      'invoice' => ('Invoice', 'Detail & receipt'),
      'routes' => ('Routes', 'Transport coordination'),
      'route' => ('Route', 'Stops & manifest'),
      'corrections' => ('Corrections', 'Review requests'),
      'notices' => ('Notices', 'School announcements'),
      'staffid' => ('Staff ID', 'Digital identity'),
      'schedule' => ('Schedule', 'This week'),
      'notifications' => ('Notifications', '${SData.unreadAll} unread'),
      'profile' => ('Profile', 'Personal & employment'),
      'more' => ('More', SData.name),
      'gallery' => ('Product Gallery', '${SData.products.length} published products'),
      'products' => ('Product Updates', '${SData.unreadSuggestions} suggested to you'),
      'product' => ('Product', 'Detail & order'),
      'social' => ('Social & Recognition', 'Staff recognition \u00b7 Instagram reach'),
      _ => ('EdumID Staff', '$school \u00b7 $role'),
    };
  }

  @override
  Widget build(BuildContext context) {
    final t = _titleFor(_route);
    return PopScope(
      canPop: false,
      onPopInvoked: (didPop) {
        if (!didPop && _stack.isNotEmpty) _back();
      },
      child: AppScaffold(
        screenId: _route,
        screenNumber: 'ST$_screenNumber',
        title: t.$1,
        body: ScrollProgressLine(child: _body()),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        unreadCount: SData.unreadAll,
        onNotifications: () => _go('notifications'),
      ),
    );
  }
}
