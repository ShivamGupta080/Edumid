import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_scaffold.dart';
import '../principal/principal_widgets.dart' show showBlockedDialog;
import 'accountant_data.dart';
import 'accountant_screens.dart';

/// Local error text helper (kept role-local; the shared one lives in staff).
String _err(Object e) => e.toString().replaceFirst('Exception: ', '');

/// Material You Accountant app — a faithful port of the EdumID
/// `accountant_app_prototype.html` (finance dashboard + billing/payments/
/// settlement/expenses/periods/reconcile/P&L) using the shared M3 toolkit.
///
/// Nav structure, screen ids/titles and screen hierarchy are reproduced from
/// the prototype's `A_navItems()` / `A_metaFor()`, derived from the assigned
/// role's perms (C15 amended by D-ACCOUNTANT-MOBILE). The assigned role is
/// server-side in production; the Flutter app fixes it to the prototype's
/// default (`accountant`) and does NOT ship a demo role switcher (C23).
///
/// LIVE school-side finance: the app fetches `GET /client/invoices`
/// (`@RequireScope('client')`, no `@RequirePermission`) on launch and on
/// Retry, threading the live ledger to the Home (KPIs + pending), Invoices
/// and Payments screens as loading -> spinner / error + Retry / honest-empty
/// (C28) / live rows. The old sample fallback is gone — an empty ledger is a
/// real server answer (`meta.reason = no_invoices`) and renders honestly,
/// never sample rows.
///
/// HONEST-BLOCKED: settlement, expenses, periods, reconcile and profit are
/// vendor/platform finance per C83/C85/C77 (no client-scoped read exists), so
/// each renders the exact reason via the shared blocked dialog; payment
/// actions (record receipt / initiate payment) stay blocked per C87/BR-090.
class AccountantApp extends StatefulWidget {
  const AccountantApp({super.key, required this.api});
  final Api api;

  static const String roleLabel = 'Accountant';

  @override
  State<AccountantApp> createState() => _AccountantAppState();
}

class _AccountantAppState extends State<AccountantApp> {
  /// The prototype's A_SCREENS order (authoritative) — drives the AC badge.
  static const List<String> _screens = [
    'home', 'datahome', 'tasks', 'students', 'student', 'invoices', 'invoice',
    'payments', 'settlement', 'expenses', 'periods', 'reconcile', 'profit',
    'routes', 'route', 'manifest', 'gate', 'corrections', 'notices',
    'schedule', 'staffid', 'notifications', 'profile', 'more', 'gallery',
    'products', 'product', 'social',
  ];

  String _route = 'home';
  String _invoiceId = '';
  final List<String> _stack = [];

  // live invoice ledger (fetched on launch and on Retry)
  List<Map<String, dynamic>> _invoices = [];
  bool _loading = true;
  bool _failed = false;
  String? _error;
  String? _reason;

  int get _screenNumber => _screens.indexOf(_route) + 1;

  @override
  void initState() {
    super.initState();
    _loadInvoices();
  }

  Future<void> _loadInvoices() async {
    setState(() {
      _loading = true;
      _failed = false;
      _error = null;
      _reason = null;
    });
    try {
      final env = await widget.api.clientInvoicesEnvelope();
      final data = env['data'];
      final meta = env['meta'];
      final rows = data is List ? data : const <dynamic>[];
      final reason = meta is Map ? '${meta['reason'] ?? ''}' : '';
      if (!mounted) return;
      setState(() {
        _invoices = rows
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _loading = false;
        _failed = false;
        _error = null;
        _reason = reason.isEmpty ? null : reason;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _error = _err(e);
        _loading = false;
      });
    }
  }

  /// The live-ledger read-state threaded to the screens: loading -> spinner,
  /// failed -> error + Retry, empty -> honest-empty naming the reason, rows ->
  /// live content. Never a sample fallback (C28).
  AccountantLedger get _ledger => AccountantLedger(
        loading: _loading,
        failed: _failed,
        error: _error,
        reason: _reason,
        rows: _invoices,
        onRetry: _loadInvoices,
      );

  /// Bottom nav derived exactly like `A_navItems()` (role-perm gated).
  List<M3Destination> get _nav => [
        for (final id in AData.navItemIds)
          M3Destination(id, _navLabel(id), _navIcon(id)),
      ];

  static String _navLabel(String id) => switch (id) {
        'home' => 'Home',
        'datahome' => 'Data',
        'tasks' => 'Tasks',
        'invoices' => 'Billing',
        'more' => 'More',
        _ => 'Home',
      };

  static IconData _navIcon(String id) => switch (id) {
        'home' => Icons.home_outlined,
        'datahome' => Icons.receipt_long_outlined,
        'tasks' => Icons.assignment_outlined,
        'invoices' => Icons.receipt_long_outlined,
        'more' => Icons.apps_outlined,
        _ => Icons.home_outlined,
      };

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

  bool get _isNavTab => AData.navItemIds.contains(_route);

  /// Honest blocked-state (P-113): an action whose school-side backend/rule
  /// is genuinely unresolved shows a clear reason — never a fake success.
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
        content: Text('Sign out failed: ${_err(e)}'),
      ));
    }
  }

  /// The ledger to render comes from [_ledger] (AccountantLedger read-state).

  Widget _body() => switch (_route) {
        'home' => AccountantHomeScreen(
            ledger: _ledger,
            onOpen: _go,
            onBlocked: _blocked,
          ),
        'datahome' => AccountantDataHomeScreen(onOpen: _go),
        'invoices' => AccountantInvoicesScreen(
            ledger: _ledger,
            onOpenInvoice: (id) {
              _invoiceId = id;
              _go('invoice');
            },
            onBlocked: _blocked,
          ),
        'invoice' => AccountantInvoiceScreen(
            invoice: _selectedInvoice(),
            onBlocked: _blocked,
          ),
        'payments' => AccountantPaymentsScreen(
            ledger: _ledger,
            onBlocked: _blocked,
          ),
        'settlement' => AccountantSettlementScreen(onBlocked: _blocked),
        'expenses' => AccountantExpensesScreen(onBlocked: _blocked),
        'periods' => AccountantPeriodsScreen(
            onBlocked: _blocked,
            onOpenReconcile: () => _go('reconcile'),
          ),
        'reconcile' => AccountantReconcileScreen(onBlocked: _blocked),
        'profit' => AccountantProfitScreen(onBlocked: _blocked),
        'tasks' => AccountantTasksScreen(onBlocked: _blocked),
        'notices' => AccountantNoticesScreen(onBlocked: _blocked),
        'notifications' => AccountantNotificationsScreen(onBlocked: _blocked),
        'profile' => AccountantProfileScreen(
            api: widget.api, onBlocked: _blocked),
        'more' => AccountantMoreScreen(
            onOpen: _go,
            onBlocked: _blocked,
            onSignOut: _signOut,
          ),
        _ => AccountantHomeScreen(
            ledger: _ledger,
            onOpen: _go,
            onBlocked: _blocked,
          ),
      };

  Map<String, dynamic> _selectedInvoice() {
    for (final inv in _invoices) {
      if (AData.invId(inv) == _invoiceId) return inv;
    }
    return _invoices.isNotEmpty ? _invoices.first : const {};
  }

  /// Title/subtitle reproduced from the prototype's `A_metaFor()`.
  (String, String) _titleFor(String id) {
    final school = AData.school;
    final role = AData.roleName;
    return switch (id) {
      'home' => ('EdumID Accountant', '$school \u00b7 $role'),
      'datahome' => ('EdumID Accountant', '$school \u00b7 $role'),
      'tasks' => ('Tasks', 'Assigned to me'),
      'invoices' => ('Invoices', 'School billing'),
      'invoice' => ('Invoice', 'Detail & receipt'),
      'payments' => ('Payments', 'Receipts'),
      'settlement' => ('Settlements', 'Vendor payouts'),
      'expenses' => ('Expenses', 'Business expenses'),
      'periods' => ('Periods', 'Close & reconcile'),
      'reconcile' => ('Reconcile', 'Period reconciliation'),
      'profit' => ('Profit & Loss', 'School finance'),
      'notices' => ('Notices', 'School announcements'),
      'notifications' => ('Notifications', ''),
      'profile' => ('Profile', 'Personal & employment'),
      'more' => ('More', AData.name),
      _ => ('EdumID Accountant', '$school \u00b7 $role'),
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
        screenNumber: 'AC$_screenNumber',
        title: t.$1,
        body: _body(),
        destinations: _nav,
        selectedId: _isNavTab ? _route : null,
        onDestinationSelected: _go,
        unreadCount: 0,
        onNotifications: () => _go('notifications'),
      ),
    );
  }
}
