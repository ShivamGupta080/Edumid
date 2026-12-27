/// Staff role secondary screens — faithful Material You port of the
/// `staff_app_prototype.html` remaining screens (D\u00b7Accountant invoices,
/// D\u00b7Transport routes, More, Product Gallery / Updates / detail, Social &
/// Recognition). Live staff screens (gate scan, bus manifest) live in
/// `gate_scan_screen.dart` / `bus_manifest_screen.dart` and are pushed whole
/// from the shell. Every action without a real staff backend endpoint shows
/// the honest blocked-state dialog — never a fake success.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'staff_data.dart';
import 'staff_me.dart';

String _inr(num n) {
  final s = n.toInt().toString();
  final buf = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) buf.write(',');
    buf.write(s[i]);
  }
  return '\u20b9$buf';
}

/// ─────────────────────────────────────────────────────────────────────────────
/// D \u00b7 Accountant — invoices (sample ledger + honest-blocked actions)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffInvoicesScreen extends StatelessWidget {
  const StaffInvoicesScreen({
    super.key,
    required this.api,
    required this.onOpenInvoice,
    required this.onBlocked,
  });
  final Api api;
  final void Function(String id) onOpenInvoice;
  final void Function(String title, String reason) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final list = SData.invoices;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                _stat(context, _inr(SData.invoiceTotal), 'Total billed'),
                _stat(context, _inr(SData.invoicePaid), 'Collected'),
                _stat(context, _inr(SData.invoiceOutstanding), 'Outstanding'),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Invoice ledger',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text('School-side billing \u00b7 independent of Vendor '
                          'Accountant (explicit permission)',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                StatusChip('${list.length}', dot: true),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        StaffWalletCard(api: api),
        const SizedBox(height: 12),
        for (var i = 0; i < list.length; i++) ...[
          _invCard(context, list[i]),
          const SizedBox(height: 12),
        ],
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Financial data is explicitly permissioned (C28). This school '
              'Accountant view is separate from a Vendor Accountant\u2019s access '
              'and shows billing only \u2014 never vendor margins. No live '
              'invoices endpoint exists for staff.'),
        ),
      ],
    );
  }

  Widget _stat(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.kpiNumber,
                  fontWeight: FontWeight.w700,
                  color: cs.primary)),
          Text(l,
              style: TextStyle(fontSize: M3Type.kpiLabel, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  Widget _invCard(BuildContext context, Map<String, dynamic> i) {
    final cs = Theme.of(context).colorScheme;
    final total = (i['total'] as num).toInt();
    final paid = (i['paid'] as num).toInt();
    final bal = total - paid;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        InkWell(
          onTap: () => onOpenInvoice('${i['id']}'),
          borderRadius: BorderRadius.circular(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${i['id']} \u00b7 ${i['mode']}',
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                      Text('${i['name']}',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Wrap(
                        spacing: 14,
                        children: [
                          _meta(context, Icons.calendar_today_outlined, 'Issued ${i['date']}'),
                          _meta(context, Icons.schedule_outlined, 'Due ${i['due']}'),
                        ],
                      ),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(_inr(total),
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurface)),
                    Text('Paid ${_inr(paid)} \u00b7 Bal ${_inr(bal)}',
                        style: TextStyle(
                            fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                    const SizedBox(height: 4),
                    PrPill('${i['status']}'),
                  ],
                ),
              ],
            ),
            if ('${i['receipt']}' != '\u2014') ...[
              const SizedBox(height: 8),
              _meta(context, Icons.receipt_long_outlined, 'Receipt ${i['receipt']}'),
            ],
            if ('${i['remarks']}'.isNotEmpty) ...[
              const SizedBox(height: 8),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: cs.surfaceContainerHigh,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text('${i['remarks']}',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ),
            ],
          ],
        ),
      ),
      ],
    );
  }

  Widget _meta(BuildContext context, IconData icon, String text) {
    final cs = Theme.of(context).colorScheme;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: cs.onSurfaceVariant),
        const SizedBox(width: 4),
        Text(text,
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Invoice detail (prototype opens this as a dialog; Flutter renders a screen)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffInvoiceScreen extends StatelessWidget {
  const StaffInvoiceScreen({
    super.key,
    required this.invoiceId,
    required this.onBlocked,
  });
  final String invoiceId;
  final void Function(String title, String reason) onBlocked;

  Map<String, dynamic> get _i {
    for (final i in SData.invoices) {
      if (i['id'] == invoiceId) return i;
    }
    return SData.invoices.first;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final i = _i;
    final total = (i['total'] as num).toInt();
    final paid = (i['paid'] as num).toInt();
    final bal = total - paid;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${i['id']}',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                      Text('${i['name']}',
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                PrPill('${i['status']}'),
              ],
            ),
          ],
        ),
        SectionHead('Details', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            _kv(context, 'Issued', '${i['date']}'),
            _kv(context, 'Due', '${i['due']}'),
            _kv(context, 'Payment mode', '${i['mode']}'),
            _kv(context, 'Total', _inr(total)),
            _kv(context, 'Paid', _inr(paid)),
            _kv(context, 'Balance', _inr(bal)),
            if ('${i['receipt']}' != '\u2014')
              _kv(context, 'Receipt', '${i['receipt']}'),
            if ('${i['remarks']}'.isNotEmpty)
              _kv(context, 'Remarks', '${i['remarks']}'),
          ],
        ),
        const SizedBox(height: 16),
        if ('${i['receipt']}' != '\u2014')
          PrButton('View receipt',
              icon: Icons.receipt_long_outlined,
              onTap: () => onBlocked('View receipt',
                  'No GET /staff/invoices/:id/receipt endpoint exists; receipt '
                  'viewing is not backend-backed (honest blocked-state).')),
        if (paid > 0) ...[
          const SizedBox(height: 8),
          PrButton('Refund / Credit Note',
              icon: Icons.replay_outlined,
              outlined: true,
              onTap: () => onBlocked('Refund / Credit Note',
                  'No staff refund endpoint exists; refunds are the C70 '
                  'authority flow, not a staff action.')),
        ],
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'This ledger is school-side billing only \u2014 never vendor '
              'margins (C28). No live staff invoices endpoint exists; this is '
              'faithful sample data.'),
        ),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w500,
                    color: cs.onSurface)),
          ),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// D · Transport — routes (LIVE: GET /transport/routes)
/// The endpoint returns `{data:[{name, code, drivers[], vehicles[],
/// student_count}], meta:{available,count,reason}}` — route NAME + student
/// count + assigned drivers are live. Stops / boarding / status are NOT in the
/// transport routes projection (a class-keyed boarding manifest is a separate
/// endpoint), so they render the honest empty marker '—', never a fabricated
/// count.
/// ─────────────────────────────────────────────────────────────────────────────
class StaffRoutesScreen extends StatefulWidget {
  const StaffRoutesScreen({
    super.key,
    required this.api,
    required this.onOpenRoute,
    required this.onBlocked,
  });
  final Api api;
  final void Function(String id) onOpenRoute;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StaffRoutesScreen> createState() => _StaffRoutesScreenState();
}

class _StaffRoutesScreenState extends State<StaffRoutesScreen> {
  List<Map<String, dynamic>> _routes = [];
  bool _loading = true;
  String? _error;

  void Function(String title, String reason) get onBlocked => widget.onBlocked;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final env = await widget.api.transportRoutesEnvelope();
      if (!mounted) return;
      final rows = env['data'];
      setState(() {
        _routes = rows is List
            ? rows.map((e) => Map<String, dynamic>.from(e as Map)).toList()
            : [];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load routes. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  String _driverNames(Map<String, dynamic> r) {
    final d = r['drivers'];
    if (d is! List || d.isEmpty) return kStaffEmpty;
    return d
        .map((x) => x is Map ? ('${x['name'] ?? ''}') : '')
        .where((s) => s.isNotEmpty)
        .join(', ');
  }

  String _vehicle(Map<String, dynamic> r) {
    final v = r['vehicles'];
    if (v is! List || v.isEmpty) return kStaffEmpty;
    return v.join(', ');
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    final routes = _routes;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        if (routes.isEmpty)
          PrEmpty(
            icon: Icons.route_outlined,
            title: 'No routes recorded',
            sub: 'GET /transport/routes returned an empty list — no route label '
                'is recorded on this school\'s drivers or student transport '
                'assignments yet (meta.reason: no_routes).',
            action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
          )
        else
          for (var i = 0; i < routes.length; i++) ...[
            _routeCard(context, routes[i]),
            const SizedBox(height: 12),
          ],
        PrBanner(
          icon: Icons.warning_amber_outlined,
          child: Text(
              'Route stops / boarding status are not part of the transport '
              'routes projection (the boarding checklist is a separate '
              'class-keyed endpoint), so they render the honest empty marker. '
              'Live from GET /transport/routes.'),
        ),
      ],
    );
  }

  Widget _routeCard(BuildContext context, Map<String, dynamic> r) {
    final cs = Theme.of(context).colorScheme;
    final students = r['student_count'];
    final count = students is num ? students.toInt() : 0;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, 1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.directions_bus_outlined,
                  color: M3Vibrant.onContainer(cs, 1)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${r['name'] ?? kStaffEmpty}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text(_vehicle(r),
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            PrPill('$count'),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            _stat(context, '$count', 'Students'),
            _stat(context, kStaffEmpty, 'Stops'),
            _stat(context, kStaffEmpty, 'Boarded'),
            _stat(context, kStaffEmpty, 'Alert'),
          ],
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          children: [
            PrActionChip('Stops & manifest',
                icon: Icons.route_outlined,
                onTap: () => widget.onOpenRoute('${r['name'] ?? ''}')),
            PrActionChip('Driver',
                icon: Icons.phone_outlined,
                onTap: () => onBlocked('Call driver',
                    'No dialer/call contract exists for the staff app; calling '
                    'is a device action, not backend-backed.')),
          ],
        ),
      ],
    );
  }

  Widget _stat(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.listTitle,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface)),
          Text(l,
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Route detail (LIVE: GET /transport/routes → find by name)
/// Stops / boarding / driver phone are NOT in the transport routes projection,
/// so they render the honest empty marker '—' (a class-keyed boarding manifest
/// is a separate endpoint, opened via [onOpenManifest]).
/// ─────────────────────────────────────────────────────────────────────────────
class StaffRouteScreen extends StatefulWidget {
  const StaffRouteScreen({
    super.key,
    required this.api,
    required this.routeId,
    required this.onOpenManifest,
    required this.onBlocked,
  });
  final Api api;
  final String routeId;
  final void Function() onOpenManifest;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StaffRouteScreen> createState() => _StaffRouteScreenState();
}

class _StaffRouteScreenState extends State<StaffRouteScreen> {
  Map<String, dynamic> _r = const {};
  bool _loading = true;
  String? _error;

  void Function(String title, String reason) get onBlocked => widget.onBlocked;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final env = await widget.api.transportRoutesEnvelope();
      if (!mounted) return;
      final rows = env['data'];
      Map<String, dynamic>? found;
      if (rows is List) {
        for (final e in rows) {
          final m = e is Map ? Map<String, dynamic>.from(e) : null;
          if (m != null && '${m['name']}' == widget.routeId) {
            found = m;
            break;
          }
        }
      }
      setState(() {
        _r = found ?? const {};
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the route. Check your connection and retry.';
        _loading = false;
      });
    }
  }

  String _driverNames(Map<String, dynamic> r) {
    final d = r['drivers'];
    if (d is! List || d.isEmpty) return kStaffEmpty;
    return d
        .map((x) => x is Map ? ('${x['name'] ?? ''}') : '')
        .where((s) => s.isNotEmpty)
        .join(', ');
  }

  String _vehicle(Map<String, dynamic> r) {
    final v = r['vehicles'];
    if (v is! List || v.isEmpty) return kStaffEmpty;
    return v.join(', ');
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
        children: [PrError(message: _error!, onRetry: _load)],
      );
    }
    final r = _r;
    if (r.isEmpty) {
      return PrEmpty(
        icon: Icons.route_outlined,
        title: 'Route not found',
        sub: 'No route named ${widget.routeId} in GET /transport/routes for '
            'this school.',
        action: PrButton('Refresh', icon: Icons.refresh, onTap: _load),
      );
    }
    final students = r['student_count'];
    final count = students is num ? students.toInt() : 0;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('${r['name'] ?? kStaffEmpty}',
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
            Text('${_vehicle(r)} · ${_driverNames(r)}',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            Row(
              children: [
                _stat(context, '$count', 'Students'),
                _stat(context, kStaffEmpty, 'Stops'),
                _stat(context, kStaffEmpty, 'Boarded'),
              ],
            ),
          ],
        ),
        SectionHead('Stops', marginTop: 16),
        SectionCard(
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
              child: Row(
                children: [
                  Icon(Icons.info_outline, size: 16, color: cs.onSurfaceVariant),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                        'Stops are not part of the transport routes projection '
                        '— the boarding checklist is a separate class-keyed '
                        'endpoint. Tap "Boarding checklist" below.',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: PrButton('Boarding checklist',
                  icon: Icons.check_outlined,
                  expanded: true,
                  onTap: widget.onOpenManifest),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: PrButton('Call driver',
                  icon: Icons.phone_outlined,
                  outlined: true,
                  expanded: true,
                  onTap: () => onBlocked('Call driver',
                      'No dialer/call contract exists for the staff app; '
                      'calling is a device action, not backend-backed.')),
            ),
          ],
        ),
      ],
    );
  }

  Widget _stat(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.listTitle,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface)),
          Text(l,
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Product Gallery (browse · order / suggest honest-blocked)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffGalleryScreen extends StatelessWidget {
  const StaffGalleryScreen({
    super.key,
    required this.onOpenProduct,
    required this.onBlocked,
  });
  final void Function(int id) onOpenProduct;
  final void Function(String title, String reason) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final products = SData.products;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Product Gallery',
            trailing: StatusChip('${products.length} published', dot: true)),
        Text('Browse published EdumID products \u00b7 view, order or suggest '
            'to a colleague',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        for (var i = 0; i < products.length; i++) ...[
          _productCard(context, products[i], i),
          const SizedBox(height: 12),
        ],
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'Products are published by the Super Admin (Main Vendor). Staff '
              'can view, order and recommend a product to individual '
              'colleagues \u2014 recommendations are never broadcast.'),
        ),
      ],
    );
  }

  Widget _productCard(BuildContext context, Map<String, dynamic> p, int i) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: EdgeInsets.zero,
      children: [
        Container(
          height: 96,
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                SData.productGrad(p)[0],
                SData.productGrad(p)[1],
              ],
            ),
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Stack(
            children: [
              Center(
                child: Text('${p['emoji']}', style: const TextStyle(fontSize: 44)),
              ),
              if (p['isNew'] == true)
                Positioned(
                  top: 12,
                  right: 12,
                  child: Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: cs.error,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text('NEW',
                        style: TextStyle(
                            fontSize: M3Type.tiny,
                            fontWeight: FontWeight.w800,
                            color: cs.onError)),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('${p['name']}',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ),
                  PrPill('${p['price']}'),
                ],
              ),
              const SizedBox(height: 6),
              Text('${p['desc']}',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                children: [
                  for (final f in (p['features'] as List))
                    M3Chip('$f', selected: false),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  PrActionChip('View',
                      onTap: () => onOpenProduct((p['id'] as num).toInt())),
                  const SizedBox(width: 8),
                  PrActionChip('Order',
                      icon: Icons.shopping_cart_outlined,
                      onTap: () => onBlocked('Order product',
                          'No POST /staff/products/:id/order endpoint exists; '
                          'product ordering is a vendor/Sales flow, not a '
                          'staff action (honest blocked-state).')),
                  const SizedBox(width: 8),
                  PrActionChip('Suggest to colleague',
                      icon: Icons.lightbulb_outline,
                      onTap: () => onBlocked('Suggest to colleague',
                          'No POST /staff/products/:id/suggest endpoint exists; '
                          'recommendations are not backend-backed (honest '
                          'blocked-state).')),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Product Updates (suggestions for me + product updates)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffProductsScreen extends StatelessWidget {
  const StaffProductsScreen({
    super.key,
    required this.onOpenProduct,
    required this.onBlocked,
  });
  final void Function(int id) onOpenProduct;
  final void Function(String title, String reason) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final rec = SData.suggestionsForMe;
    final unread = SData.unreadSuggestions;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Product Updates',
            trailing: unread > 0
                ? PrActionChip('Mark read ($unread)',
                    icon: Icons.task_alt_outlined,
                    onTap: () => onBlocked('Mark suggestions read',
                        'No staff suggestion endpoint exists; read-state is '
                        'server-side and not backend-backed.'))
                : StatusChip('All read', dot: true)),
        Text('Suggested to you (${rec.length})',
            style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w600,
                color: cs.onSurfaceVariant)),
        const SizedBox(height: 8),
        if (rec.isEmpty)
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Icon(Icons.lightbulb_outline, color: cs.onSurfaceVariant),
                  const SizedBox(width: 10),
                  Text('No suggestions yet',
                      style: TextStyle(
                          fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ],
              ),
            ],
          )
        else
          SectionCard(
            children: [
              for (final s in rec) _sugRow(context, s),
            ],
          ),
        Text('Product updates (${SData.products.length})',
            style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w600,
                color: cs.onSurfaceVariant)),
        const SizedBox(height: 8),
        SectionCard(
          children: [
            for (final p in SData.products)
              _prodRow(context, p, () => onOpenProduct((p['id'] as num).toInt())),
          ],
        ),
      ],
    );
  }

  Widget _sugRow(BuildContext context, Map<String, dynamic> s) {
    final cs = Theme.of(context).colorScheme;
    final p = SData.productById((s['product'] as num).toInt());
    return InkWell(
      onTap: () => onOpenProduct((p['id'] as num).toInt()),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: cs.outlineVariant)),
        ),
        child: Row(
          children: [
            Container(
              width: 52,
              height: 52,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                gradient: LinearGradient(colors: [
                  SData.productGrad(p)[0],
                  SData.productGrad(p)[1],
                ]),
              ),
              child: Text('${p['emoji']}', style: const TextStyle(fontSize: 26)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${SData.personName('${s['from']}')} suggested',
                      style: TextStyle(
                          fontSize: M3Type.tiny,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurfaceVariant)),
                  Text('${p['name']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${p['price']}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            if (s['read'] == false)
              Icon(Icons.circle, size: 9, color: cs.primary),
          ],
        ),
      ),
    );
  }

  Widget _prodRow(BuildContext context, Map<String, dynamic> p, VoidCallback onTap) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: cs.outlineVariant)),
        ),
        child: Row(
          children: [
            Container(
              width: 52,
              height: 52,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                gradient: LinearGradient(colors: [
                  SData.productGrad(p)[0],
                  SData.productGrad(p)[1],
                ]),
              ),
              child: Text('${p['emoji']}', style: const TextStyle(fontSize: 26)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.storefront_outlined,
                          size: 14, color: cs.onSurfaceVariant),
                      const SizedBox(width: 4),
                      Text('New product from EdumID',
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                  Text('${p['name']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${p['price']}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
          ],
        ),
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Product detail (order enquiry honest-blocked)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffProductScreen extends StatelessWidget {
  const StaffProductScreen({
    super.key,
    required this.productId,
    required this.onBlocked,
  });
  final int productId;
  final void Function(String title, String reason) onBlocked;

  Map<String, dynamic> get _p => SData.productById(productId);

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final p = _p;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: EdgeInsets.zero,
          children: [
            Container(
              height: 140,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    SData.productGrad(p)[0],
                    SData.productGrad(p)[1],
                  ],
                ),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
              ),
              child: Center(
                child: Text('${p['emoji']}', style: const TextStyle(fontSize: 60)),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text('${p['name']}',
                            style: TextStyle(
                                fontSize: M3Type.heroName,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                      ),
                      PrPill('${p['price']}'),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text('from EdumID \u00b7 SHRI ENTERPRISES \u00b7 Super Admin',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  const SizedBox(height: 8),
                  Text('${p['desc']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 6,
                    children: [
                      for (final f in (p['features'] as List))
                        M3Chip('$f', selected: true),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
        SectionHead('Order / Enquiry', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            TextField(
              decoration: InputDecoration(
                labelText: 'School name',
                hintText: 'Green Valley Public School',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              decoration: InputDecoration(
                labelText: 'Contact person',
                hintText: 'Your name',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              decoration: InputDecoration(
                labelText: 'Phone',
                hintText: 'Mobile number',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              keyboardType: TextInputType.number,
              decoration: InputDecoration(
                labelText: 'Quantity',
                hintText: '100',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 14),
            PrButton('Place order enquiry',
                icon: Icons.send_outlined,
                onTap: () => onBlocked('Place order enquiry',
                    'No product-enquiry endpoint exists; product enquiries are '
                    'a vendor/Sales flow (sample-data screen) \u2014 not a staff '
                    'action.')),
          ],
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Social & Recognition (C28-safe cards · share honest-blocked)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffSocialScreen extends StatelessWidget {
  const StaffSocialScreen({super.key, required this.onBlocked});
  final void Function(String title, String reason) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final cards = SData.socialCards;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Recognition',
            trailing: StatusChip('Shareable', dot: true)),
        Text('Celebrate staff & back-office achievements and share them to '
            'Instagram \u2014 every card carries the EdumID watermark, @edumid '
            'and a QR back to the school.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                _stat(context, '0', 'Shares'),
                _stat(context, '8,600', 'Est. reach'),
                _stat(context, SData.roleName.split(' ').first, 'My role'),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'C28 privacy: cards carry only a name, role and achievement. '
              'National ID, income, fee, contact and vendor-margin fields are '
              'never included. Consent is required before any share.'),
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Share consent \u2014 I agree to publish these recognition '
                'cards (name + role + achievement only).',
                style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
          ],
        ),
        SectionHead('Recognition cards', marginTop: 18),
        const SizedBox(height: 6),
        SectionCard(
          children: [
            for (var i = 0; i < cards.length; i++) _card(context, cards[i]),
          ],
        ),
      ],
    );
  }

  Widget _stat(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.kpiNumber,
                  fontWeight: FontWeight.w700,
                  color: cs.primary)),
          Text(l,
              style: TextStyle(fontSize: M3Type.kpiLabel, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  Widget _card(BuildContext context, Map<String, dynamic> c) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: () => onBlocked('Share to Instagram',
          'No share endpoint exists; social sharing is a device action and '
          'requires consent (C28). Sharing is not backend-backed (honest '
          'blocked-state).'),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: cs.outlineVariant)),
        ),
        child: Row(
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, 0),
                borderRadius: BorderRadius.circular(13),
              ),
              child: Text('${c['emoji']}', style: const TextStyle(fontSize: 22)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${c['title']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${c['who']} \u00b7 ${c['sub']}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            Icon(Icons.share_outlined, size: 20, color: cs.onSurfaceVariant),
          ],
        ),
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// More (profile / staff ID / schedule / notifications + role modules)
/// ─────────────────────────────────────────────────────────────────────────────
class StaffMoreScreen extends StatelessWidget {
  const StaffMoreScreen({
    super.key,
    required this.onOpen,
    required this.onSignOut,
  });
  final void Function(String route) onOpen;
  final Future<void> Function() onSignOut;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final modules = _roleModules();
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          children: [
            _row(context, 'profile', Icons.person_outline, 'Profile',
                'Personal & employment details'),
            _row(context, 'staffid', Icons.badge_outlined, 'Staff ID',
                'Digital identity with QR'),
            _row(context, 'myvcard', Icons.credit_card, 'My Digital V-Card',
                'Live data · encrypted link'),
            _row(context, 'schedule', Icons.schedule_outlined, 'Schedule',
                'Today & this week'),
            _row(context, 'notifications', Icons.notifications_none_outlined,
                'Notifications', '${SData.unreadAll} unread'),
          ],
        ),
        if (modules.isNotEmpty) ...[
          Text('Role modules \u00b7 ${SData.roleName}',
              style: TextStyle(
                  fontSize: M3Type.small,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurfaceVariant)),
          const SizedBox(height: 6),
          SectionCard(
            children: [
              for (final m in modules)
                _row(context, m.$1, m.$2, m.$3, m.$4),
            ],
          ),
        ],
        Text('Assigned role',
            style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w700,
                color: cs.onSurfaceVariant)),
        const SizedBox(height: 6),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(12),
          children: [
            Row(
              children: [
                Icon(Icons.badge_outlined, size: 18, color: cs.primary),
                const SizedBox(width: 8),
                Text(SData.roleName,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          children: [
            InkWell(
              onTap: () async {
                await onSignOut();
              },
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                child: Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: cs.errorContainer,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(Icons.logout, color: cs.onErrorContainer),
                    ),
                    const SizedBox(width: 12),
                    Text('Sign out',
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ],
                ),
              ),
            ),
          ],
        ),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'Roles are configurable by the Principal (C23). In production the '
              'role is set server-side and never exceeds Principal authority \u2014 '
              'there is no in-app role switcher.'),
        ),
      ],
    );
  }

  List<(String, IconData, String, String)> _roleModules() {
    final navIds = SData.navItemIds.toSet();
    // Role-gated modules (product gallery / updates / social are always on).
    final always = <(String, IconData, String, String)>[
      ('gallery', Icons.storefront_outlined, 'Product Gallery',
          'Browse, order & suggest products'),
      ('products', Icons.shopping_cart_outlined, 'Product Updates',
          'Updates & suggestions for you'),
      ('social', Icons.share_outlined, 'Social & Recognition',
          'Recognition cards & Instagram reach'),
    ];
    final mods = <(String, IconData, String, String)>[
      ('students', Icons.groups_outlined, 'Students', 'Search & profile view'),
      ('invoices', Icons.receipt_long_outlined, 'Invoices', 'Fee & payment ledger'),
      ('routes', Icons.route_outlined, 'Routes', 'Transport coordination'),
      ('manifest', Icons.directions_bus_outlined, 'Bus Manifest', 'Boarding checklist'),
      ('gate', Icons.qr_code_scanner, 'Gate Scanner', 'Entry / exit logging'),
      ('corrections', Icons.history_outlined, 'Corrections', 'Review data corrections'),
      ('notices', Icons.school_outlined, 'Notices', 'School announcements'),
    ];
    return [
      ...always,
      ...mods
          .where((m) => SData.hasPerm(m.$1) && !navIds.contains(m.$1))
          .toList(),
    ];
  }

  Widget _row(BuildContext context, String route, IconData icon, String title,
      String sub) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: () => onOpen(route),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        decoration: BoxDecoration(
          border: Border(bottom: BorderSide(color: cs.outlineVariant)),
        ),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, 0),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, size: 20, color: M3Vibrant.onContainer(cs, 0)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title,
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text(sub,
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
          ],
        ),
      ),
    );
  }
}

/// The staff wallet card — live GET /staff/wallet (the real `wallets` table),
/// replacing the prototype's sample balance + invented ledger rows.
///
/// The endpoint returns only {balance, updatedAt, ledgerEntries} — the ledger
/// ENTRY COUNT, not the individual ledger rows — so this card shows the REAL
/// balance + entry count and an HONEST empty ledger (it never invents rows).
/// When the school has no wallet the endpoint answers
/// `{data:null, meta:{available:false}}` and the card shows the honest
/// unavailable state. Loading spinner + PrError retry match the other reads.
class StaffWalletCard extends StatefulWidget {
  const StaffWalletCard({super.key, required this.api});
  final Api api;

  @override
  State<StaffWalletCard> createState() => _StaffWalletCardState();
}

class _StaffWalletCardState extends State<StaffWalletCard> {
  late final StaffMeController _me;

  @override
  void initState() {
    super.initState();
    _me = StaffMeController(widget.api);
    _me.addListener(_onMe);
    _me.load();
  }

  void _onMe() => setState(() {});

  @override
  void dispose() {
    _me.removeListener(_onMe);
    _me.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final balanceStyle = TextStyle(
        fontSize: M3Type.kpiNumber,
        fontWeight: FontWeight.w700,
        color: cs.primary);
    final subStyle =
        TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant);
    final tinyStyle =
        TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant);

    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        if (_me.loading)
          const Center(child: CircularProgressIndicator())
        else if (_me.walletError != null) ...[
          PrError(message: _me.walletError!, onRetry: _me.load),
        ] else if (!_me.walletReady) ...[
          Text(kStaffEmpty, style: balanceStyle),
          Text(
              'Client wallet (C76) \u00b7 not available for this school'
              '${_me.walletReason == null ? '' : ' \u00b7 ${_me.walletReason}'}',
              style: subStyle),
        ] else ...[
          Text(_inr(_me.walletBalance ?? 0), style: balanceStyle),
          Text('Client wallet balance (C76) \u00b7 accounting ledger, not '
              'withdrawable cash', style: subStyle),
          const SizedBox(height: 8),
          Text(
              'Ledger entries: ${_me.walletLedgerCount}'
              ' \u00b7 as of ${_me.walletUpdated}',
              style: tinyStyle),
          const SizedBox(height: 6),
          // Honest empty: the wallet endpoint returns the ledger COUNT only,
          // never the individual rows — so no ledger lines are fabricated here.
          Text('Individual ledger lines are not returned by the wallet '
              'endpoint and are shown honestly empty.', style: tinyStyle),
        ],
      ],
    );
  }
}
