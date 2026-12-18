import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_formsettings.dart';
import 'principal_forms.dart';
import 'principal_widgets.dart';

/// Sample catalogue rows — CHECKOUT CART ONLY (row 39, a separate UI-ONLY row:
/// the backend has no `POST /client/orders`). No commerce LIST in this file
/// falls back to sample rows any more (wave-4b): orders/quotes/invoices/products
/// are live-only, empty = honest empty state.
const _catalog = [
  {
    'id': 'p1', 'name': 'PVC ID Card', 'price': 45.0, 'unit': 'per card', 'moq': 50,
    'type': 'ID Card', 'lead': 6, 'vendor': 'SmartCard Systems',
    'variants': ['Standard (₹45)', 'Photo printed (₹55)', 'RFID (₹90)'],
  },
  {
    'id': 'p2', 'name': 'Lanyard with Hook', 'price': 28.0, 'unit': 'per piece', 'moq': 50,
    'type': 'Lanyard', 'lead': 4, 'vendor': 'SmartCard Systems',
    'variants': ['School colour (₹28)', 'Custom print (₹35)'],
  },
  {
    'id': 'p3', 'name': 'Card Protector Sleeve', 'price': 6.0, 'unit': 'per piece', 'moq': 100,
    'type': 'Accessory', 'lead': 3, 'vendor': 'SmartCard Systems',
    'variants': ['Transparent (₹6)', 'Printed (₹9)'],
  },
  {
    'id': 'p4', 'name': 'RFID Reader Station', 'price': 8500.0, 'unit': 'per unit', 'moq': 1,
    'type': 'Hardware', 'lead': 14, 'vendor': 'TechGate Systems',
    'variants': ['Basic (₹8500)', 'Pro with display (₹12000)'],
  },
];

/// Real `print_orders.status` ladder on the prototype's stage names
/// (`PR_AAA_O_STAGES`, principal_app_prototype.html:8199). The DB statuses are
/// draft|confirmed|released|printing|completed|ready_for_dispatch|delivered|
/// closed (04_DATABASE/migrations/0004 + delivery.service.ts), so the order's
/// OWN stage — and therefore its progress bar — is real data, not a sample.
const _poStages = [
  'Requested', 'Approved', 'In production', 'QC', 'Dispatched', 'Delivered',
];

int _poStageIndex(Object? status) {
  switch ('${status ?? ''}'.toLowerCase()) {
    case 'draft':
      return 0;
    case 'confirmed':
      return 1;
    case 'released':
    case 'printing':
      return 2;
    case 'completed':
      return 3;
    case 'ready_for_dispatch':
    case 'shipped':
      return 4;
    case 'delivered':
    case 'closed':
      return 5;
  }
  return -1; // unknown status → the UI shows `—`, never a guessed stage
}

/// `—`-safe number/string readers shared by the commerce screens.
num _num(Object? v) => v is num ? v : num.tryParse('${v ?? ''}') ?? 0;

String _dash(Object? v) {
  if (v == null) return '—';
  final t = '$v'.trim();
  return (t.isEmpty || t == 'null') ? '—' : t;
}

String _inr(num n) => '₹${n == n.roundToDouble() ? n.toInt() : n}';

/// PRODUCTS: vendor catalogue.
class ProductsScreen extends StatefulWidget {
  const ProductsScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final ValueChanged<String> onOpen;

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  List<Map<String, Object>>? _live;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.catalog();
      if (!mounted) return;
      setState(() {
        _live = [
          for (final r in rows)
            if (r is Map)
              <String, Object>{
                'id': '${r['id']}',
                'name': '${r['name']}',
                'type': '${r['category'] ?? '—'}',
                'vendor': '${r['line'] ?? '—'}',
                'lead': '—',
                'moq': r['moq'] ?? '—',
                'price': r['rate'] ?? '—',
                'unit': '${r['unit'] ?? '—'}',
              },
        ];
      });
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Live rows ONLY (wave-4b): the sample `_catalog` is no longer a list
    // fallback, so an empty catalogue can never be shown as real products.
    final catalog = _live ?? const <Map<String, Object>>[];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Vendor products',
            trailing: StatusChip('${catalog.length} catalogue', dot: true)),
        Text('Vendor Ordering System (C70-C77) · live catalogue · GET /public/catalog.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final v in const ['All', 'ID Card', 'Lanyard', 'Accessory', 'Hardware'])
            M3Chip(v, selected: v == 'All'),
        ]),
        const SizedBox(height: 10),
        if (catalog.isEmpty)
          const PrEmpty(
            icon: Icons.storefront_outlined,
            title: 'No products',
            sub: 'The catalogue read (GET /public/catalog) returned no products.',
          ),
        for (final p in catalog) ...[
          _product(context, p),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  Widget _product(BuildContext context, Map<String, Object> p) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Container(
              width: 56, height: 56, alignment: Alignment.center,
              decoration: BoxDecoration(
                gradient: M3Vibrant.heroGradient(cs),
                borderRadius: BorderRadius.circular(14)),
              child: Icon(Icons.badge_outlined, color: cs.onPrimary),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${p['name']}',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${p['type']} · ${p['vendor']}',
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                  Text('Lead time ${p['lead']} days · MOQ ${p['moq']}',
                      style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Text('₹${p['price']}',
                style: TextStyle(
                    fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.primary)),
            const SizedBox(width: 6),
            Text(p['unit'] as String,
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            const Spacer(),
            PrButton('Order', icon: Icons.shopping_cart_outlined,
                onTap: () => widget.onOpen('${p['id']}'), small: true),
          ],
        ),
      ],
    );
  }
}

/// PRODUCT: single product detail (prototype `PR_screenProduct`).
///
/// LIVE: `GET /public/product/:id` (`Api.catalogProduct`, backend
/// `public.controller.ts`). Only server fields are shown — rate, unit, MOQ,
/// category/line, SKU, status, description and the variant groups. The
/// prototype's gallery media / feature chips / lead time are NOT returned by
/// the endpoint, so they render `—` (never a sample product, never a fake
/// price). Unknown id or a failed read → an honest state with Retry.
class ProductScreen extends StatefulWidget {
  const ProductScreen({
    super.key,
    required this.api,
    required this.productId,
    required this.onCheckout,
    required this.onBack,
  });
  final Api api;
  final String productId;
  final VoidCallback onCheckout;
  final VoidCallback onBack;

  @override
  State<ProductScreen> createState() => _ProductScreenState();
}

class _ProductScreenState extends State<ProductScreen> {
  Map<String, dynamic>? _p;
  String? _error;
  bool _loading = true;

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
      final p = await widget.api.catalogProduct(widget.productId);
      if (!mounted) return;
      setState(() {
        _p = p;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  String _s(Object? v) {
    if (v == null) return '—';
    final t = '$v'.trim();
    return t.isEmpty ? '—' : t;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final p = _p;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back to products', icon: Icons.arrow_back, onTap: widget.onBack),
        const SizedBox(height: 12),
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_error != null)
          PrError(
            message: 'Product detail not available from the backend '
                '(GET /public/product/${widget.productId}). $_error',
            onRetry: _load,
          )
        else if (p != null) ...[
          HeroCard(
            name: _s(p['name']),
            subtitle: '${_s(p['category'])} · ${_s(p['line'])}',
            tag: p['rate'] == null ? '—' : '₹${p['rate']} ${_s(p['unit'])}',
          ),
          const SizedBox(height: 16),
          if ((p['desc'] ?? '').toString().trim().isNotEmpty) ...[
            Text(_s(p['desc']),
                style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
          ],
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Text('Product details',
                  style: TextStyle(
                      fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
              const SizedBox(height: 12),
              PrKvTable(rows: [
                MapEntry('SKU', _s(p['sku'])),
                MapEntry('Category', _s(p['category'])),
                MapEntry('Channel', _s(p['line'])),
                MapEntry('Status', _s(p['status'])),
                MapEntry('Base price',
                    p['rate'] == null ? '—' : '₹${p['rate']} ${_s(p['unit'])}'),
                MapEntry('MOQ', _s(p['moq'])),
                MapEntry('Lead time', '—'),
                MapEntry('Purchasable', p['purchasable'] == true ? 'Yes' : 'No'),
              ]),
            ],
          ),
          const SizedBox(height: 12),
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Text('Variants',
                  style: TextStyle(
                      fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
              const SizedBox(height: 10),
              if ((p['variants'] as List?)?.isNotEmpty != true)
                Text('No variants published for this product.',
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
              else
                for (final v in (p['variants'] as List))
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(Icons.sell_outlined, size: 16, color: cs.primary),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(v is Map ? _s(v['name']) : _s(v),
                                  style: TextStyle(
                                      fontSize: M3Type.listSub, color: cs.onSurface)),
                              if (v is Map && (v['opts'] as List?)?.isNotEmpty == true)
                                Text(
                                    (v['opts'] as List)
                                        .map((o) => '$o')
                                        .join(' · '),
                                    style: TextStyle(
                                        fontSize: M3Type.tiny,
                                        color: cs.onSurfaceVariant)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
            ],
          ),
          PrBanner(
            icon: Icons.info_outline,
            child: const Text(
              'C75: Vendor cannot see school identity (school_name masked to school_code). C76: vendor can raise a quote before order acceptance.',
            ),
          ),
          const SizedBox(height: 12),
          PrButton('Add to order request',
              icon: Icons.shopping_cart_outlined, onTap: widget.onCheckout),
        ],
      ],
    );
  }
}

/// PRODUCT UPDATES (`pupdates`) — prototype `PR_screenPupdates`: the
/// "Product Updates" head + a Gallery chip, the "Suggested to you" block, and
/// the "Product updates" list.
///
/// HONEST STATE (principal wave-2): the backend exposes NO product catalogue
/// and NO suggestion read to a school (no `products` controller/table exists),
/// so both blocks render the prototype's own empty copy — never `PrData`
/// sample rows.
class PupdatesScreen extends StatelessWidget {
  const PupdatesScreen({super.key, this.onOpen});

  /// Opens another screen id — the Gallery chip → 'products'.
  final void Function(String id)? onOpen;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
      children: [
        SectionHead('Product Updates',
            trailing: onOpen == null
                ? null
                : PrActionChip('Gallery',
                    icon: Icons.storefront_outlined,
                    onTap: () => onOpen!('products'))),
        Text(
            'Product updates from EdumID plus recommendations sent to you by '
            'colleagues.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 16),
        Text('Suggested to you',
            style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w600,
                color: cs.onSurfaceVariant)),
        const SizedBox(height: 6),
        const PrEmpty(
          icon: Icons.lightbulb_outline,
          title: 'No suggestions yet',
          sub: 'When a colleague recommends a product to you it appears here.',
        ),
        const SizedBox(height: 20),
        Text('Product updates',
            style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w600,
                color: cs.onSurfaceVariant)),
        const SizedBox(height: 6),
        const PrEmpty(
          icon: Icons.storefront_outlined,
          title: 'No product updates yet',
          sub: 'The EdumID product catalogue is not exposed to the school app '
              'yet, so there are no updates to show.',
        ),
      ],
    );
  }
}

/// PURCHASE ORDERS (C77 · C36): live from `GET /client/orders`.
///
/// Prototype `PR_screenPurchase` = KPI row (Active orders · Units · Order value)
/// → status filter chips → order cards (progress + value·units + ETA) → raise.
/// Rebuilt from what the read really returns (`orderNo/status/projectName/
/// productKind/version/createdAt/confirmedAt/releasedAt`):
///  • Active orders — REAL count of live rows that are not draft/delivered/closed.
///  • Progress bar + stage funnel — REAL: `print_orders.status` mapped onto the
///    prototype ladder (`_poStageIndex`); an unknown status shows `—`, no guess.
///  • Units / Order value / ETA — NOT in the payload → `—` (C28).
/// The seeded `_purchase` fallback is GONE (wave-4b): empty = honest empty state.
/// `Raise` navigates to the real builder/gallery; placing the order itself is
/// honestly blocked at checkout because the backend has no `POST /client/orders`.
class PurchaseScreen extends StatefulWidget {
  const PurchaseScreen({
    super.key,
    required this.api,
    required this.onRaise,
    this.onInvoices,
    this.onQuotes,
  });
  final Api api;
  final VoidCallback onRaise;
  final VoidCallback? onInvoices;
  final VoidCallback? onQuotes;

  @override
  State<PurchaseScreen> createState() => _PurchaseScreenState();
}

class _PurchaseScreenState extends State<PurchaseScreen> {
  List<Map<String, dynamic>> _rows = const [];
  bool _loading = true;
  String? _error;
  String _filter = 'All';

  /// Prototype `PR_AAA_O_FILTERS` labels, each mapped onto the REAL statuses.
  static const _filters = ['All', 'In production', 'Dispatched', 'Delivered', 'Draft'];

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
      final rows = await widget.api.clientOrders();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load purchase orders (GET /client/orders).';
        _loading = false;
      });
    }
  }

  static bool _matches(Map<String, dynamic> o, String f) {
    final s = '${o['status'] ?? ''}'.toLowerCase();
    switch (f) {
      case 'In production':
        return const ['confirmed', 'released', 'printing', 'completed'].contains(s);
      case 'Dispatched':
        return const ['ready_for_dispatch', 'shipped'].contains(s);
      case 'Delivered':
        return const ['delivered', 'closed'].contains(s);
      case 'Draft':
        return s == 'draft';
    }
    return true;
  }

  List<Map<String, dynamic>> get _visible =>
      [for (final o in _rows) if (_matches(o, _filter)) o];

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final active = _rows.where((o) {
      final s = '${o['status'] ?? ''}'.toLowerCase();
      return s.isNotEmpty && s != 'draft' && s != 'delivered' && s != 'closed';
    }).length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Purchase orders', trailing: StatusChip('C77', dot: true)),
          Text('School places an order by school_code (C77 · C75).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          StatGrid(columns: 3, cards: [
            StatCard(
                icon: Icons.local_shipping_outlined,
                value: '$active',
                label: 'Active orders',
                tone: 0),
            StatCard(
                icon: Icons.inventory_2_outlined, value: '—', label: 'Units', tone: 1),
            StatCard(
                icon: Icons.currency_rupee_outlined,
                value: '—',
                label: 'Order value',
                tone: 2),
          ]),
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final f in _filters)
              M3Chip(f,
                  selected: f == _filter, onTap: () => setState(() => _filter = f)),
            if (widget.onInvoices != null)
              M3Chip('Invoices', onTap: widget.onInvoices!),
            if (widget.onQuotes != null) M3Chip('Quotes', onTap: widget.onQuotes!),
          ]),
          const SizedBox(height: 12),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _visible,
            onRetry: _load,
            emptyIcon: Icons.receipt_long_outlined,
            emptyTitle: 'No purchase orders',
            emptySub: 'Approved order requests become purchase orders here.',
            builder: (context, items) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final o in items) ...[
                  _card(context, o),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
          const SizedBox(height: 4),
          PrButton('Raise a new order request',
              icon: Icons.shopping_bag_outlined, onTap: widget.onRaise),
          PrBanner(
            icon: Icons.info_outline,
            child: const Text(
              'C36 · C26: Requested → Approved → In production → QC → Dispatched → '
              'Delivered. Stage changes carry a timestamp and responsible staff. '
              'Placing the order is blocked honestly: the backend has no '
              'POST /client/orders yet, so checkout says so instead of faking it.',
            ),
          ),
        ],
      ),
    );
  }

  Widget _card(BuildContext context, Map<String, dynamic> o) {
    final cs = Theme.of(context).colorScheme;
    final status = '${o['status'] ?? '—'}';
    final idx = _poStageIndex(o['status']);
    final pct = idx < 0
        ? null
        : (idx >= _poStages.length - 1
            ? 100
            : (idx / (_poStages.length - 1) * 100).round());
    final muted = TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant);
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${o['orderNo'] ?? o['id'] ?? '—'}',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text(
                      '${_dash(o['projectName'])} · ${_dash(o['productKind'])} · v${o['version'] ?? '—'}',
                      style: TextStyle(
                          fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            PrPill(status),
          ],
        ),
        const SizedBox(height: 10),
        if (pct != null) PrProgress(value: pct.toDouble()),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(child: Text('₹— · — units', style: muted)),
            Text('ETA —', style: muted),
          ],
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            Expanded(
              child: Text(
                  idx < 0 ? 'Stage —' : 'Stage ${_poStages[idx]}',
                  style:
                      TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ),
            PrButton('Open',
                small: true,
                outlined: true,
                block: false,
                onTap: () => _sheet(context, o)),
          ],
        ),
      ],
    );
  }

  /// Prototype `PR_AAA_openOrderSheet`: the order's real stage funnel + the
  /// timeline built from the real timestamps. Per-stage card counts are not in
  /// the payload, so they are not printed at all (no invented number).
  Future<void> _sheet(BuildContext context, Map<String, dynamic> o) async {
    final status = '${o['status'] ?? '—'}';
    final idx = _poStageIndex(o['status']);
    String day(Object? iso) => _dash(iso).split('T').first;
    final events = <MapEntry<String, String>>[
      if (day(o['createdAt']) != '—') MapEntry('Order created', day(o['createdAt'])),
      if (day(o['confirmedAt']) != '—')
        MapEntry('Confirmed by the vendor', day(o['confirmedAt'])),
      if (day(o['releasedAt']) != '—')
        MapEntry('Released to production', day(o['releasedAt'])),
    ];
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) {
        final c = Theme.of(ctx).colorScheme;
        return SafeArea(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('${o['orderNo'] ?? o['id'] ?? '—'}',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: c.onSurface)),
                  ),
                  PrPill(status),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                  '${_dash(o['projectName'])} · ${_dash(o['productKind'])} · v${o['version'] ?? '—'}',
                  style: TextStyle(fontSize: M3Type.small, color: c.onSurfaceVariant)),
              const SizedBox(height: 14),
              Text('Production stage',
                  style: TextStyle(
                      fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w600,
                      color: c.onSurface)),
              const SizedBox(height: 6),
              for (var i = 0; i < _poStages.length; i++)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  child: Row(
                    children: [
                      Icon(
                          i <= idx
                              ? Icons.check_circle
                              : Icons.radio_button_unchecked,
                          size: 16,
                          color: i <= idx ? c.primary : c.outlineVariant),
                      const SizedBox(width: 8),
                      Text(_poStages[i],
                          style: TextStyle(
                              fontSize: M3Type.small,
                              color:
                                  i <= idx ? c.onSurface : c.onSurfaceVariant)),
                    ],
                  ),
                ),
              const SizedBox(height: 4),
              Text(
                  "Per-stage card counts are not returned by GET /client/orders — only this order's own stage is shown.",
                  style: TextStyle(fontSize: M3Type.tiny, color: c.onSurfaceVariant)),
              const SizedBox(height: 14),
              Text('Timeline',
                  style: TextStyle(
                      fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w600,
                      color: c.onSurface)),
              const SizedBox(height: 6),
              if (events.isEmpty)
                Text('No timeline events recorded yet.',
                    style:
                        TextStyle(fontSize: M3Type.small, color: c.onSurfaceVariant))
              else
                for (final ev in events)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 5),
                    child: Row(
                      children: [
                        Icon(Icons.check_circle, size: 16, color: c.primary),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text('${ev.key} · ${ev.value}',
                              style: TextStyle(
                                  fontSize: M3Type.small, color: c.onSurface)),
                        ),
                      ],
                    ),
                  ),
              const SizedBox(height: 16),
              PrButton('Close', outlined: true, onTap: () => Navigator.of(ctx).pop()),
            ],
          ),
        );
      },
    );
  }
}

/// INVOICES (C77 · C8): vendor invoice → school pays. Live from
/// `GET /client/invoices` → `{invoice_no, kind, status, amount, gst_amount,
/// currency, issued_at, paid_amount}` (finance.service.listForClient).
///
/// Prototype `PR_screenInvoices`: KPI row (Invoices · Open · Balance due), then a
/// card per invoice with GST, total and balance due. Every number is computed
/// from the LIVE rows — nothing invented. The due date and the invoice→order
/// link are NOT in the payload → `—` (C28).
/// `Pay` posts the REAL `POST /client/payments/initiate` (a pending intent only;
/// C87 — the signature-verified gateway webhook is the only path to successful),
/// so the button can never show a fake "paid".
class InvoicesScreen extends StatefulWidget {
  const InvoicesScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final ValueChanged<String> onOpen;

  @override
  State<InvoicesScreen> createState() => _InvoicesScreenState();
}

class _InvoicesScreenState extends State<InvoicesScreen> {
  List<Map<String, dynamic>> _rows = const [];
  bool _loading = true;
  String? _error;
  String? _paying;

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
      final rows = await widget.api.clientInvoices();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the school ledger (GET /client/invoices).';
        _loading = false;
      });
    }
  }

  num _gst(Map<String, dynamic> i) => _num(i['gst_amount'] ?? i['gstAmount']);
  num _paid(Map<String, dynamic> i) => _num(i['paid_amount'] ?? i['paidAmount']);
  num _total(Map<String, dynamic> i) => _num(i['amount']) + _gst(i);

  num _balance(Map<String, dynamic> i) {
    final b = _total(i) - _paid(i);
    return b < 0 ? 0 : b;
  }

  /// The SERVER's own due rule (`recordPaymentIntent`): `invoices.amount` minus
  /// successful payments. Sending more would be rejected AMOUNT_EXCEEDS_DUE.
  num _payable(Map<String, dynamic> i) {
    final b = _num(i['amount']) - _paid(i);
    return b < 0 ? 0 : b;
  }

  String _no(Map<String, dynamic> i) =>
      '${i['invoice_no'] ?? i['invoiceNo'] ?? i['id'] ?? '—'}';

  Future<void> _pay(Map<String, dynamic> i) async {
    final id = '${i['id'] ?? ''}';
    final amount = _payable(i);
    if (id.isEmpty || amount <= 0 || _paying != null) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Start payment'),
        content: Text('Record a payment intent of ${_inr(amount)} against '
            '${_no(i)}?\n\nOnly the verified gateway webhook can mark it paid '
            '(C87).'),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Start')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _paying = id);
    try {
      final res = await widget.api.initiateClientPayment(
        invoiceId: id,
        amount: amount,
        currency: i['currency'] as String?,
        gatewayRef: 'mob-${DateTime.now().microsecondsSinceEpoch}',
      );
      if (!mounted) return;
      setState(() => _paying = null);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(
          'Payment intent recorded (server-confirmed): '
          '${res['status'] ?? 'pending'} · ${_inr(amount)}\n'
          'Only the verified gateway webhook can mark it paid (C87).',
        ),
        duration: const Duration(seconds: 6),
      ));
      _load();
    } catch (e) {
      if (!mounted) return;
      setState(() => _paying = null);
      await _showBlocked(
        context,
        'Payment not started',
        'POST /client/payments/initiate did not accept this payment, so '
            'nothing was charged.\n\n${e.toString()}\n\nThe route exists '
            '(finance.controller.ts) but records a PENDING intent and needs '
            'the gateway (Razorpay outbound) or a gateway_ref.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final open = _rows.where((i) => _balance(i) > 0).length;
    final due = _rows.fold<num>(0, (a, i) => a + _balance(i));
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Invoices', trailing: StatusChip('C77', dot: true)),
          Text(
              'School-facing invoices for product orders · GET /api/client/invoices. '
              'Payment initiation is C77/C79 (seller of record).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          StatGrid(columns: 3, cards: [
            StatCard(
                icon: Icons.receipt_outlined,
                value: '${_rows.length}',
                label: 'Invoices',
                tone: 0),
            StatCard(
                icon: Icons.schedule_outlined, value: '$open', label: 'Open', tone: 1),
            StatCard(
                icon: Icons.currency_rupee_outlined,
                value: _inr(due),
                label: 'Balance due',
                tone: 2),
          ]),
          const SizedBox(height: 10),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _rows,
            onRetry: _load,
            emptyIcon: Icons.receipt_long_outlined,
            emptyTitle: 'No invoices',
            emptySub: 'Approved orders generate invoices here.',
            builder: (context, items) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final i in items) ...[
                  _card(context, i),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _card(BuildContext context, Map<String, dynamic> i) {
    final cs = Theme.of(context).colorScheme;
    final status = '${i['status'] ?? '—'}';
    final settled = status.toLowerCase() == 'paid';
    final balance = _balance(i);
    final key = '${i['id'] ?? ''}';
    final muted = TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant);
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            Container(
              width: 40, height: 40, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: settled ? cs.secondaryContainer : cs.errorContainer,
                borderRadius: BorderRadius.circular(12)),
              child: Icon(Icons.receipt_long_outlined,
                  color: settled ? cs.onSecondaryContainer : cs.onErrorContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_no(i),
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text(
                      '${_dash(i['kind'])} · ${_dash(i['issued_at'] ?? i['issuedAt']).split('T').first}',
                      style: TextStyle(
                          fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                  Text('GST ${_inr(_gst(i))} · ${_dash(i['currency'])}', style: muted),
                ],
              ),
            ),
            PrPill(status),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: Text(_inr(_total(i)),
                  style: TextStyle(
                      fontSize: M3Type.kpiNumber,
                      fontWeight: FontWeight.w700,
                      color: cs.primary)),
            ),
            PrButton('View',
                onTap: () => widget.onOpen(_no(i)),
                outlined: settled,
                small: true,
                block: false),
            if (_payable(i) > 0) ...[
              const SizedBox(width: 8),
              PrButton(_paying == key ? 'Starting…' : 'Pay',
                  icon: Icons.payment_outlined,
                  small: true,
                  block: false,
                  onTap: _paying == null ? () => _pay(i) : null),
            ],
          ],
        ),
        const SizedBox(height: 6),
        Text(
            balance > 0
                ? 'Balance due: ${_inr(balance)} · due date —'
                : 'Settled · due date —',
            style: muted),
      ],
    );
  }
}

/// INVOICE: single invoice detail (prototype `PR_screenInvoice`).
///
/// LIVE: `GET /client/invoices` (row 32) is resolved to ONE row by
/// `invoice_no` or `id`. Server fields: invoice_no / kind / status / amount /
/// gst_amount / currency / issued_at / paid_amount. Line items are NOT returned
/// by that read, so the lines block renders `—` + an honest note (never a
/// sample line). `Pay now` posts the REAL `POST /client/payments/initiate`
/// (pending intent only — C87: only the verified webhook can mark it paid) and
/// surfaces exactly what the server answered.
class InvoiceScreen extends StatefulWidget {
  const InvoiceScreen({
    super.key,
    required this.api,
    required this.invoiceNo,
    required this.onBack,
  });
  final Api api;
  final String invoiceNo;
  final VoidCallback onBack;

  @override
  State<InvoiceScreen> createState() => _InvoiceScreenState();
}

class _InvoiceScreenState extends State<InvoiceScreen> {
  Map<String, dynamic>? _inv;
  String? _error;
  bool _loading = true;
  bool _paying = false;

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
      final rows = await widget.api.clientInvoices();
      if (!mounted) return;
      Map<String, dynamic>? hit;
      for (final r in rows) {
        if (r is! Map) continue;
        final no = '${r['invoiceNo'] ?? r['invoice_no'] ?? ''}';
        final id = '${r['id'] ?? ''}';
        if (no == widget.invoiceNo || id == widget.invoiceNo) {
          hit = r.cast<String, dynamic>();
          break;
        }
      }
      setState(() {
        _inv = hit;
        _loading = false;
        if (hit == null) {
          _error = 'Invoice ${widget.invoiceNo} is not in this school\'s ledger '
              '(GET /client/invoices did not return it).';
        }
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  num _n(Object? v) => v is num ? v : num.tryParse('${v ?? ''}') ?? 0;

  String _s(Object? v) {
    if (v == null) return '—';
    final t = '$v'.trim();
    return t.isEmpty ? '—' : t;
  }

  Future<void> _pay() async {
    final inv = _inv;
    if (inv == null || _paying) return;
    final amount = _payable(inv);
    if (amount <= 0) return;
    setState(() => _paying = true);
    try {
      final res = await widget.api.initiateClientPayment(
        invoiceId: '${inv['id']}',
        amount: amount,
        currency: inv['currency'] as String?,
        gatewayRef: 'mob-${DateTime.now().microsecondsSinceEpoch}',
      );
      if (!mounted) return;
      setState(() => _paying = false);
      final link = res['payment_link'];
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(
          'Payment intent recorded (server-confirmed): '
          '${res['status'] ?? 'pending'} · ₹$amount'
          '${link == null ? '' : ' · link $link'}'
          '\nOnly the verified gateway webhook can mark it paid (C87).',
        ),
        duration: const Duration(seconds: 6),
      ));
      _load();
    } catch (e) {
      if (!mounted) return;
      setState(() => _paying = false);
      await _showBlocked(
        context,
        'Payment not started',
        'POST /client/payments/initiate did not accept this payment, so '
            'nothing was charged.\n\n${e.toString()}\n\nThe route exists '
            '(finance.controller.ts) but records a PENDING intent and needs '
            'the gateway (Razorpay outbound) or a gateway_ref.',
      );
    }
  }

  /// The server's own due rule: `invoices.amount` − successful payments.
  num _payable(Map<String, dynamic> inv) {
    final due = _n(inv['amount']) - _n(inv['paid_amount']);
    return due <= 0 ? 0 : due;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final inv = _inv;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back to invoices', icon: Icons.arrow_back, onTap: widget.onBack),
        const SizedBox(height: 12),
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (inv != null) ...[
          HeroCard(
            name: _s(inv['invoiceNo'] ?? inv['invoice_no']),
            subtitle:
                '${_s(inv['kind'])} · ${_s('${inv['issuedAt'] ?? inv['issued_at'] ?? '—'}'.split('T').first)}',
            tag: _s(inv['status']),
          ),
          const SizedBox(height: 16),
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Text('Invoice details',
                  style: TextStyle(
                      fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
              const SizedBox(height: 12),
              PrKvTable(rows: [
                MapEntry('Invoice', _s(inv['invoiceNo'] ?? inv['invoice_no'])),
                MapEntry('Kind', _s(inv['kind'])),
                MapEntry('Date', _s('${inv['issuedAt'] ?? inv['issued_at'] ?? '—'}'.split('T').first)),
                MapEntry('Currency', _s(inv['currency'])),
                MapEntry('Status', _s(inv['status'])),
              ]),
            ],
          ),
          const SizedBox(height: 12),
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Text('Line items',
                  style: TextStyle(
                      fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
              const SizedBox(height: 6),
              Text(
                'GET /client/invoices returns invoice totals only — line items are '
                'not exposed by the backend, so none are shown here.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
              ),
              const SizedBox(height: 12),
              PrKvTable(rows: [
                MapEntry('Subtotal', '₹${_n(inv['amount'])}'),
                MapEntry('GST', inv['gstAmount'] == null && inv['gst_amount'] == null
                    ? '—'
                    : '₹${_n(inv['gstAmount'] ?? inv['gst_amount'])}'),
                MapEntry(
                    'Total',
                    '₹${_n(inv['amount']) + _n(inv['gstAmount'] ?? inv['gst_amount'])}'),
                MapEntry('Paid', '₹${_n(inv['paid_amount'])}'),
                MapEntry(
                    'Balance',
                    '₹${_n(inv['amount']) + _n(inv['gstAmount'] ?? inv['gst_amount']) - _n(inv['paid_amount'])}'),
              ]),
              const SizedBox(height: 12),
              if (_payable(inv) > 0)
                PrButton(
                    _paying ? 'Starting payment…' : 'Pay ₹${_payable(inv)} now',
                    icon: Icons.payment_outlined,
                    onTap: _paying ? null : _pay)
              else
                Text('Nothing payable through the payment route (the invoice base '
                    'amount is settled).',
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ],
          ),
          PrBanner(
            icon: Icons.info_outline,
            child: const Text(
              'C77: Vendor invoice → school pays. The vendor name appears only as school_code here.',
            ),
          ),
        ],
      ],
    );
  }
}

/// REQUESTS (C77 · C76) — prototype `PR_screenRequests`.
///
/// HONEST STATE (principal wave-3): the backend has NO request read. There is
/// no `GET /client/requests` route (commerce.controller.ts serves
/// orders/quotes/shipments/forms only) and no `requests` table read, so the
/// static `_quotes` list is GONE. KPIs render `—` and the prototype's own empty
/// card is shown with the missing route named. Raising a request still opens
/// the real New-request form (which POSTs and surfaces the server answer).
class RequestsScreen extends StatelessWidget {
  const RequestsScreen({super.key, required this.onNew});
  final VoidCallback onNew;

  @override
  Widget build(BuildContext context) => _RequestsScreenWrap(onNew: onNew);
}

class _RequestsScreenWrap extends StatelessWidget {
  const _RequestsScreenWrap({required this.onNew});
  final VoidCallback onNew;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    Widget kpi(String v, String l) => Expanded(
          child: Column(
            children: [
              Text(v,
                  style: TextStyle(
                      fontSize: M3Type.kpiNumber,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
              Text(l,
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ],
          ),
        );
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Requests',
            trailing: PrActionChip('New', icon: Icons.add_outlined, onTap: onNew)),
        Text('C77 · C76: school raises requests; vendor can accept or raise a quote.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Row(
          children: [
            kpi('—', 'Awaiting you'),
            kpi('—', 'Approved'),
            kpi('—', 'Rejected'),
          ],
        ),
        const SizedBox(height: 14),
        PrEmpty(
          icon: Icons.assignment_outlined,
          title: 'No order requests',
          sub: 'Staff and teacher requests appear here for approval.',
          action: PrButton('Raise a request',
              icon: Icons.shopping_bag_outlined, onTap: onNew, small: true),
        ),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
            'The request list is not tracked yet: the backend has no '
            '`GET /client/requests` read (commerce.controller.ts serves orders, '
            'quotes, shipments and forms only), so no request rows can be shown.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
      ],
    );
  }
}

/// ORDER BUILDER (row 35, `newrequest`) — prototype `PR_screenNewRequest`:
/// "Order builder" head + Browse-gallery chip, then one row per CATALOGUE item
/// with −/+ quantity steppers that step in MOQ units, a live request summary
/// (units · line items · estimated value) and the submit button.
///
/// DATA: the catalogue comes from the LIVE `GET /public/catalog` (row 25) — the
/// free-text "PVC ID Card ×200" placeholder form is gone.
/// SUBMIT: `Api.sendVendorRequest` posts `POST /client/requests` with the
/// prototype's line items (`items:[{product_id, qty}]` + note). That route is
/// still NOT implemented in the backend (commerce.controller.ts serves
/// orders/quotes/shipments/forms only), so the real round-trip is what decides:
/// a 2xx is the only success, anything else surfaces the server's own answer and
/// an honest dialog naming the missing route — never a fake "Request sent".
class NewRequestScreen extends StatefulWidget {
  const NewRequestScreen({super.key, required this.api, this.onBrowse});
  final Api api;
  final VoidCallback? onBrowse;

  @override
  State<NewRequestScreen> createState() => _NewRequestScreenState();
}

class _NewRequestScreenState extends State<NewRequestScreen> {
  final _note = TextEditingController();
  final Map<String, int> _qty = {};
  List<Map<String, dynamic>> _products = const [];
  bool _loading = true;
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await widget.api.catalog();
      if (!mounted) return;
      setState(() {
        _products = [
          for (final r in rows)
            if (r is Map)
              <String, dynamic>{
                'id': '${r['id'] ?? ''}',
                'name': '${r['name'] ?? '—'}',
                'rate': r['rate'] is num
                    ? r['rate'] as num
                    : num.tryParse('${r['rate'] ?? ''}'),
                'unit': '${r['unit'] ?? '—'}',
                'moq': r['moq'] is num
                    ? (r['moq'] as num).toInt()
                    : int.tryParse('${r['moq'] ?? ''}') ?? 1,
              },
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the catalogue (GET /public/catalog).';
        _loading = false;
      });
    }
  }

  int get _units => _qty.values.fold(0, (a, q) => a + q);

  List<Map<String, dynamic>> get _lines =>
      [for (final p in _products) if ((_qty['${p['id']}'] ?? 0) > 0) p];

  /// Estimated value — `—` when the catalogue row carries no rate.
  String get _value {
    num total = 0;
    for (final p in _lines) {
      final rate = p['rate'] as num?;
      if (rate == null) return '—';
      total += rate * (_qty['${p['id']}'] ?? 0);
    }
    return _inr(total);
  }

  void _step(Map<String, dynamic> p, bool up) {
    final id = '${p['id']}';
    final step = (p['moq'] as int) <= 0 ? 1 : p['moq'] as int;
    final q = _qty[id] ?? 0;
    setState(() => _qty[id] = up ? q + step : (q - step <= 0 ? 0 : q - step));
  }

  Future<void> _submit() async {
    final lines = _lines;
    if (lines.isEmpty || _submitting) return;
    final items = [
      for (final p in lines)
        <String, dynamic>{'product_id': p['id'], 'qty': _qty['${p['id']}']},
    ];
    setState(() => _submitting = true);
    try {
      // Real round-trip — success ONLY when the server confirms (D2 fix).
      final res = await widget.api.sendVendorRequest(
        product: lines.map((p) => '${p['name']}').join(' · '),
        qty: '$_units',
        note: _note.text.trim(),
        items: items,
      );
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Request sent (server confirmed): ${res['id'] ?? 'ok'}')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      await _showBlocked(
        context,
        'Request not sent (C77)',
        'POST /client/requests is not implemented in the backend yet — '
            'commerce.controller.ts serves GET orders/quotes/shipments/forms and '
            'POST forms only, so nothing was created.\n\nServer said: '
            '${e.toString()}\n\nBackend needs: POST /client/requests accepting '
            '{items:[{product_id, qty}], note} scoped to the caller\'s own school.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final muted = TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Order builder',
            trailing: widget.onBrowse == null
                ? StatusChip('C77', dot: true)
                : PrActionChip('Browse gallery',
                    icon: Icons.storefront_outlined, onTap: widget.onBrowse)),
        Text(
            'Pick quantities from the ID-card catalogue. Quantities step in MOQ '
            'units; the request is submitted for approval (C36).',
            style: muted),
        const SizedBox(height: 12),
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (_products.isEmpty)
          const PrEmpty(
            icon: Icons.inventory_2_outlined,
            title: 'No catalogue items',
            sub: 'The catalogue read (GET /public/catalog) returned no products.',
          )
        else
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(8),
            children: [
              for (final p in _products)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 6),
                  child: Row(
                    children: [
                      Icon(Icons.inventory_2_outlined, size: 18, color: cs.primary),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${p['name']}',
                                style: TextStyle(
                                    fontSize: M3Type.listSub,
                                    fontWeight: FontWeight.w600,
                                    color: cs.onSurface)),
                            Text(
                                '${p['rate'] == null ? '—' : _inr(p['rate'] as num)} ${p['unit']} · MOQ ${p['moq']}',
                                style: muted),
                          ],
                        ),
                      ),
                      PrButton('−',
                          small: true,
                          outlined: true,
                          block: false,
                          onTap: (_qty['${p['id']}'] ?? 0) == 0
                              ? null
                              : () => _step(p, false)),
                      SizedBox(
                        width: 34,
                        child: Text('${_qty['${p['id']}'] ?? 0}',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w700,
                                color: cs.onSurface)),
                      ),
                      PrButton('+',
                          small: true, block: false, onTap: () => _step(p, true)),
                    ],
                  ),
                ),
            ],
          ),
        if (_lines.isNotEmpty) ...[
          const SizedBox(height: 12),
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('Request summary',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ),
                  PrPill('$_units units'),
                ],
              ),
              const SizedBox(height: 8),
              PrKvTable(rows: [
                MapEntry('Line items', '${_lines.length}'),
                for (final p in _lines)
                  MapEntry(
                      '${p['name']} ×${_qty['${p['id']}']}',
                      p['rate'] == null
                          ? '—'
                          : _inr((p['rate'] as num) * (_qty['${p['id']}'] ?? 0))),
                MapEntry('Estimated value', _value),
              ]),
            ],
          ),
        ],
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            prInput(context, _note, hint: 'Note (optional)', maxLines: 3),
          ],
        ),
        const SizedBox(height: 12),
        PrButton(_submitting ? 'Sending…' : 'Submit order request',
            icon: Icons.send_outlined, onTap: _submitting || _units == 0 ? null : _submit),
        if (_units == 0)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text('Add at least one unit to submit.',
                textAlign: TextAlign.center, style: muted),
          ),
      ],
    );
  }
}

/// QUOTES (row 40) — prototype `PR_screenQuotes`: KPI row (Open quotes ·
/// Awaiting decision · All quotes) → a card per quote → tap for the detail.
///
/// LIVE: `GET /client/quotes` → `{id, version, status, totalAmount, currency,
/// projectName, productKind, acceptedAt, createdAt}`. The three KPIs are computed
/// from those real rows (`quotes.status` enum = draft|sent|accepted|rejected|
/// expired, so "Open" = the quotes the school still has to decide = `sent`).
/// The supplier name, validity date and unit count are NOT in the payload → `—`.
/// The seeded `_quotes` fallback is GONE (wave-4b): empty = the prototype's own
/// "No quotes" card.
class QuotesScreen extends StatefulWidget {
  const QuotesScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final ValueChanged<String> onOpen;

  @override
  State<QuotesScreen> createState() => _QuotesScreenState();
}

class _QuotesScreenState extends State<QuotesScreen> {
  List<Map<String, dynamic>> _rows = const [];
  bool _loading = true;
  String? _error;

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
      final rows = await widget.api.clientQuotes();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load quotes (GET /client/quotes).';
        _loading = false;
      });
    }
  }

  static bool _isOpen(Map<String, dynamic> q) =>
      '${q['status'] ?? ''}'.toLowerCase() == 'sent';

  static String _label(Map<String, dynamic> q) {
    final id = '${q['id'] ?? ''}';
    return id.isEmpty ? '—' : id.split('-').first.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final open = _rows.where(_isOpen).toList();
    final openValue = open.fold<num>(0, (a, q) => a + _num(q['totalAmount']));
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Quotes', trailing: StatusChip('C76', dot: true)),
          Text(
              'Supplier quotes for school product orders · GET /api/client/quotes. '
              'Accepting converts the quote to a Purchase Order (C36).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          StatGrid(columns: 3, cards: [
            StatCard(
                icon: Icons.request_quote_outlined,
                value: '${open.length}',
                label: 'Open quotes',
                tone: 0),
            StatCard(
                icon: Icons.currency_rupee_outlined,
                value: _inr(openValue),
                label: 'Awaiting decision',
                tone: 1),
            StatCard(
                icon: Icons.receipt_outlined,
                value: '${_rows.length}',
                label: 'All quotes',
                tone: 2),
          ]),
          const SizedBox(height: 10),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _rows,
            onRetry: _load,
            emptyIcon: Icons.request_quote_outlined,
            emptyTitle: 'No quotes',
            emptySub: 'Received supplier quotes appear here.',
            builder: (context, items) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final q in items) ...[
                  _card(context, q),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _card(BuildContext context, Map<String, dynamic> q) {
    final cs = Theme.of(context).colorScheme;
    final status = '${q['status'] ?? '—'}';
    final open = _isOpen(q);
    final muted = TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant);
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            Container(
              width: 40, height: 40, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: open ? cs.primaryContainer : cs.secondaryContainer,
                borderRadius: BorderRadius.circular(12)),
              child: Icon(Icons.receipt_outlined,
                  color: open ? cs.onPrimaryContainer : cs.onSecondaryContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_label(q),
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text(
                      '${_dash(q['projectName'])} · supplier — · valid —',
                      style: TextStyle(
                          fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                  Text('${_dash(q['productKind'])} · units —', style: muted),
                ],
              ),
            ),
            PrPill(status),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: Text(_inr(_num(q['totalAmount'])),
                  style: TextStyle(
                      fontSize: M3Type.kpiNumber,
                      fontWeight: FontWeight.w700,
                      color: cs.primary)),
            ),
            PrButton('View',
                onTap: () => widget.onOpen('${q['id'] ?? _label(q)}'),
                small: true,
                block: false),
          ],
        ),
      ],
    );
  }
}

/// QUOTE: single quote detail (prototype `PR_screenQuote`).
///
/// LIVE: `GET /client/quotes` (row 40) resolved to ONE row by id. Server
/// fields: id / version / status / totalAmount / currency / projectName /
/// productKind / acceptedAt / createdAt. The supplier name, validity date,
/// per-line quantities, GST split and note are NOT returned by that read → `—`
/// (never a sample quote). `Accept` posts the REAL
/// `POST /client/quotes/:id/accept` (converts the quote to a print order, C36);
/// `Decline` is an honest block because no decline route exists.
class QuoteScreen extends StatefulWidget {
  const QuoteScreen({
    super.key,
    required this.api,
    required this.quoteId,
    required this.onBack,
  });
  final Api api;
  final String quoteId;
  final VoidCallback onBack;

  @override
  State<QuoteScreen> createState() => _QuoteScreenState();
}

class _QuoteScreenState extends State<QuoteScreen> {
  Map<String, dynamic>? _q;
  String? _error;
  bool _loading = true;
  bool _accepting = false;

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
      final rows = await widget.api.clientQuotes();
      if (!mounted) return;
      Map<String, dynamic>? hit;
      for (final r in rows) {
        if (r is Map && '${r['id']}' == widget.quoteId) {
          hit = r.cast<String, dynamic>();
          break;
        }
      }
      setState(() {
        _q = hit;
        _loading = false;
        if (hit == null) {
          _error = 'Quote ${widget.quoteId} is not in this school\'s quote list '
              '(GET /client/quotes did not return it).';
        }
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  String _s(Object? v) {
    if (v == null) return '—';
    final t = '$v'.trim();
    return t.isEmpty ? '—' : t;
  }

  Future<void> _accept() async {
    final q = _q;
    if (q == null || _accepting) return;
    setState(() => _accepting = true);
    try {
      final res = await widget.api.acceptClientQuote('${q['id']}');
      if (!mounted) return;
      setState(() => _accepting = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(
          'Quote accepted (server-confirmed)'
          '${res['orderNo'] == null ? '' : ' · order ${res['orderNo']}'}'
          '${res['status'] == null ? '' : ' · ${res['status']}'}',
        ),
        duration: const Duration(seconds: 5),
      ));
      _load();
    } catch (e) {
      if (!mounted) return;
      setState(() => _accepting = false);
      await _showBlocked(
        context,
        'Quote not accepted',
        'POST /client/quotes/${q['id']}/accept was refused, so nothing was '
            'converted.\n\n${e.toString()}',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final q = _q;
    final st = '${q?['status'] ?? ''}'.toLowerCase();
    final actionable = st == 'draft' || st == 'sent' || st == 'open' || st == 'reviewed';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back to quotes', icon: Icons.arrow_back, onTap: widget.onBack),
        const SizedBox(height: 12),
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (q != null) ...[
          HeroCard(
            name: _s(q['id']),
            subtitle:
                '${_s(q['projectName'])} · ${_s('${q['createdAt'] ?? '—'}'.split('T').first)}',
            tag: _s(q['status']),
          ),
          const SizedBox(height: 16),
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Text('Quote details',
                  style: TextStyle(
                      fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
              const SizedBox(height: 12),
              PrKvTable(rows: [
                MapEntry('Quote', _s(q['id'])),
                MapEntry('Version', _s(q['version'])),
                MapEntry('Project', _s(q['projectName'])),
                MapEntry('Product', _s(q['productKind'])),
                MapEntry('Supplier', '—'),
                MapEntry('Received', _s('${q['createdAt'] ?? '—'}'.split('T').first)),
                MapEntry('Valid until', '—'),
                MapEntry('Subtotal', q['totalAmount'] == null ? '—' : '₹${q['totalAmount']}'),
                MapEntry('GST', '—'),
                MapEntry('Total',
                    q['totalAmount'] == null ? '—' : '₹${q['totalAmount']}'),
                MapEntry('Currency', _s(q['currency'])),
                MapEntry('Accepted at',
                    _s('${q['acceptedAt'] ?? '—'}'.split('T').first)),
              ]),
              const SizedBox(height: 8),
              Text(
                'GET /client/quotes returns totals only — supplier name, per-line '
                'quantities, the GST split and validity are not exposed.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (actionable)
            Row(
              children: [
                Expanded(
                  child: PrButton('Decline',
                      outlined: true,
                      onTap: () => _showBlocked(
                            context,
                            'Quote not declined',
                            'There is no decline route: the backend exposes only '
                                '`POST /client/quotes/:id/accept` '
                                '(orders.controller.ts). A decline endpoint '
                                '(`POST /client/quotes/:id/decline`) must be added '
                                'before this action can work — nothing was changed.',
                          )),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: PrButton(_accepting ? 'Accepting…' : 'Accept & create PO',
                      icon: Icons.check, onTap: _accepting ? null : _accept),
                ),
              ],
            )
          else if (st == 'accepted')
            PrBanner(
              icon: Icons.check_circle_outline,
              child: Text(
                'Accepted · converted to a print order on '
                '${_s('${q['acceptedAt'] ?? '—'}'.split('T').first)}. Track it '
                'under Purchase orders.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
              ),
            ),
          PrBanner(
            icon: Icons.info_outline,
            child: const Text(
              'C76: Vendor can raise a quote before order acceptance; you can accept or decline it.',
            ),
          ),
        ],
      ],
    );
  }
}

/// CHECKOUT: multi-product order form.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});
  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final Map<String, int> _qty = {
    for (final p in _catalog) '${p['id']}': 0,
  };

  int get _total => _catalog.fold(0, (a, p) => a + ((_qty['${p['id']}'] ?? 0) * (p['price'] as num)).round());

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final any = _qty.values.any((v) => v > 0);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Checkout', trailing: StatusChip('C77', dot: true)),
        Text('Place an order by school_code. The vendor cannot see the school_name (C75).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        for (final p in _catalog) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(14),
            children: [
              Row(
                children: [
                  Container(
                    width: 40, height: 40, alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: cs.primaryContainer, borderRadius: BorderRadius.circular(12)),
                    child: Icon(Icons.badge_outlined, color: cs.onPrimaryContainer),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(p['name'] as String,
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('₹${p['price']} ${p['unit']} · MOQ ${p['moq']}',
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Text('Qty', style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  const Spacer(),
                  IconButton(
                      onPressed: () => setState(() {
                            if ((_qty['${p['id']}'] ?? 0) > 0) _qty['${p['id']}'] = _qty['${p['id']}']! - 1;
                          }),
                      icon: const Icon(Icons.remove_circle_outline)),
                  Text('${_qty['${p['id']}']}',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  IconButton(
                      onPressed: () => setState(() => _qty['${p['id']}'] = (_qty['${p['id']}'] ?? 0) + 1),
                      icon: const Icon(Icons.add_circle_outline)),
                ],
              ),
            ],
          ),
          const SizedBox(height: 10),
        ],
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Text('Order total',
                    style: TextStyle(
                        fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
                const Spacer(),
                Text('₹$_total',
                    style: TextStyle(
                        fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.primary)),
              ],
            ),
            const SizedBox(height: 12),
            PrButton('Place order',
                icon: Icons.shopping_cart_checkout_outlined,
                // No fake success: the backend has no order-placement route
                // (only GET /client/orders), so the button states the blocker.
                onTap: any
                    ? () => _showBlocked(
                          context,
                          'Order not placed (C77)',
                          'C77 · Checkout has no order-placement endpoint. The '
                              'backend serves only `GET /client/orders` '
                              '(commerce.controller.ts) — there is no '
                              '`POST /client/orders`, so this order was NOT '
                              'created, nothing was charged and nothing was '
                              'sent to the vendor. The backend must add the C77 '
                              'order-placement route before checkout can submit.',
                        )
                    : null),
          ],
        ),
      ],
    );
  }
}

/// Honest blocked-state dialog (P-113 pattern, §13/§19): a control whose
/// backend/business rule is genuinely unresolved shows a clear reason —
/// never a fake success, never a silently-dead button.
Future<void> _showBlocked(BuildContext context, String title, String reason) {
  return showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(reason),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Got it')),
      ],
    ),
  );
}

/// FORM SET (C3 · F.1): editable form-set configuration, backed by the local
/// FormSettings store (prototype `edumid.formsettings.v1`). Toggle Show/Required
/// per field, add/remove custom fields, and switch Admission No. Auto/Manual.
/// Changes persist to the device and drive the Add Student / Add Teacher /
/// Add Staff forms. (The backend exposes only read-only GET /forms — per the
/// approved plan form definitions live client-side until a write path exists.)
class FormsetScreen extends StatefulWidget {
  const FormsetScreen({super.key, required this.api});
  final Api api;
  @override
  State<FormsetScreen> createState() => _FormsetScreenState();
}

class _FormsetScreenState extends State<FormsetScreen> {
  int _tab = 0;
  static const _tabs = ['Students', 'Teachers', 'Staff'];
  FormSettings _fs = FormSettings.defaults();
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final fs = await FormSettingsStore.load();
    if (!mounted) return;
    setState(() {
      _fs = fs;
      _loading = false;
    });
  }

  List<FsField> get _fields => switch (_tab) {
        0 => _fs.student,
        1 => _fs.teacher,
        _ => _fs.staff,
      };
  List<FsCustom> get _customs => switch (_tab) {
        0 => _fs.customStudent,
        1 => _fs.customTeacher,
        _ => _fs.customStaff,
      };

  void _setCustoms(List<FsCustom> v) => setState(() {
        switch (_tab) {
          case 0:
            _fs.customStudent = v;
          case 1:
            _fs.customTeacher = v;
          default:
            _fs.customStaff = v;
        }
      });

  Future<void> _save() async {
    await FormSettingsStore.save(_fs);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
      content: Text('Form settings saved — the Add Student / Add Teacher / Add Staff forms now use these toggles.'),
    ));
  }

  /// Every toggle is persisted immediately (the prototype publishes its custom
  /// field config on each change), so the Add forms always read the same
  /// document; the Save button confirms the write.
  Future<void> _persist() async => FormSettingsStore.save(_fs);

  /// Prototype `fs-on`: hiding a field clears its Required flag; locked fields
  /// (C24 primary keys) cannot be hidden.
  void _setOn(FsField f, bool v) {
    if (f.lock) return;
    setState(() {
      f.on = v;
      if (!v) f.req = false;
    });
    _persist();
  }

  /// Prototype `fs-req`: Required only applies to a shown field.
  void _setReq(FsField f, bool v) {
    if (f.lock || !f.on) return;
    setState(() => f.req = v);
    _persist();
  }

  /// Prototype `fs-admn`: auto ↔ manual admission-number mode.
  void _setAdmn(bool auto) {
    setState(() => _fs.admn = auto ? 'auto' : 'manual');
    _persist();
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(auto
          ? 'Auto-generate ON — the server allots the next unique number.'
          : 'Manual mode — the school enters its own unique Admission / SR number.'),
    ));
  }

  Future<void> _editLabel(FsField f) async {
    final c = TextEditingController(text: f.label);
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Rename field'),
        content: TextField(
            controller: c,
            decoration: const InputDecoration(labelText: 'Field label')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (ok == true && c.text.trim().isNotEmpty) {
      setState(() => f.label = c.text.trim());
    }
  }

  Future<void> _addCustom() async {
    final labelC = TextEditingController();
    final optC = TextEditingController();
    String type = 'Text';
    bool req = true, vis = true;
    final opts = <String>[];

    bool isChoice(String t) =>
        const ['Dropdown', 'Checkbox', 'Radio', 'Multi-select'].contains(t);

    late final BuildContext ctx_;

    Widget previewInput() {
      switch (type) {
        case 'Number':
          return fsText(ctx_, TextEditingController(), hint: 'Enter a number', digits: 12);
        case 'Email':
          return fsText(ctx_, TextEditingController(), hint: 'name@yourdomain.com', icon: Icons.mail_outline);
        case 'Phone':
          return fsText(ctx_, TextEditingController(), hint: '10-digit number', phone: true, icon: Icons.phone_outlined);
        case 'Date':
          return fsText(ctx_, TextEditingController(), hint: 'dd/mm/yyyy');
        case 'Text area':
          return fsText(ctx_, TextEditingController(), hint: 'Multi-line text', maxLines: 3);
        case 'Image':
          return FsPhotoPicker(ctrl: TextEditingController());
        case 'Dropdown':
        case 'Radio':
          return opts.isEmpty
              ? fsText(ctx_, TextEditingController(), hint: 'Add options first', icon: Icons.info_outline)
              : fsDropdown(ctx_, List.of(opts), TextEditingController(),
                  hint: 'Select ${labelC.text.trim().isEmpty ? 'option' : labelC.text.trim()}');
        case 'Checkbox':
        case 'Multi-select':
          return opts.isEmpty
              ? fsText(ctx_, TextEditingController(), hint: 'Add options first', icon: Icons.info_outline)
              : fsMultiSelect(ctx_, List.of(opts), TextEditingController());
        default:
          return fsText(ctx_, TextEditingController(), hint: 'Text');
      }
    }

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) {
        ctx_ = ctx;
        return StatefulBuilder(
          builder: (ctx, setD) => AlertDialog(
            title: const Text('Add custom field'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextField(
                    controller: labelC,
                    decoration: const InputDecoration(
                      labelText: 'Field label *',
                      hintText: 'e.g. Section, Roll number',
                    ),
                    onChanged: (_) => setD(() {}),
                  ),
                  const SizedBox(height: 14),
                  const Text('Field type', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final t in kCustomTypes)
                        ChoiceChip(
                          label: Text(t, style: const TextStyle(fontSize: 12)),
                          selected: type == t,
                          onSelected: (_) => setD(() => type = t),
                        ),
                    ],
                  ),
                  if (isChoice(type)) ...[
                    const SizedBox(height: 12),
                    const Text('Options', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: optC,
                            decoration: const InputDecoration(hintText: 'Type an option and press +', isDense: true),
                            onSubmitted: (_) => setD(() {
                              final v = optC.text.trim();
                              if (v.isNotEmpty) opts.add(v);
                              optC.clear();
                            }),
                          ),
                        ),
                        const SizedBox(width: 8),
                        FilledButton(
                          onPressed: () => setD(() {
                            final v = optC.text.trim();
                            if (v.isNotEmpty) opts.add(v);
                            optC.clear();
                          }),
                          child: const Text('+'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final o in opts)
                          Chip(
                            label: Text(o, style: const TextStyle(fontSize: 12)),
                            onDeleted: () => setD(() => opts.remove(o)),
                            deleteIcon: const Icon(Icons.close, size: 14),
                          ),
                      ],
                    ),
                    if (opts.isEmpty)
                      Text(
                        'Add the choices users will pick from.',
                        style: TextStyle(fontSize: 11, color: Theme.of(ctx).colorScheme.onSurfaceVariant),
                      ),
                  ],
                  const SizedBox(height: 14),
                  const Text('Field preview', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 6),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      border: Border.all(color: Theme.of(ctx).colorScheme.outlineVariant),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${labelC.text.trim().isEmpty ? 'Field label' : labelC.text.trim()}${req ? ' *' : ''}',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: Theme.of(ctx).colorScheme.onSurfaceVariant,
                          ),
                        ),
                        const SizedBox(height: 6),
                        previewInput(),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    title: const Text('Required field', style: TextStyle(fontSize: 13)),
                    subtitle: Text(
                      'User must fill this field',
                      style: TextStyle(fontSize: 11, color: Theme.of(ctx).colorScheme.onSurfaceVariant),
                    ),
                    value: req,
                    onChanged: (v) => setD(() => req = v),
                  ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    title: const Text('Visible in form', style: TextStyle(fontSize: 13)),
                    subtitle: Text(
                      'Shown to users filling the form',
                      style: TextStyle(fontSize: 11, color: Theme.of(ctx).colorScheme.onSurfaceVariant),
                    ),
                    value: vis,
                    onChanged: (v) => setD(() => vis = v),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
              FilledButton(
                onPressed: () {
                  if (labelC.text.trim().isEmpty) {
                    ScaffoldMessenger.of(ctx).showSnackBar(
                      const SnackBar(content: Text('Field label is required.')),
                    );
                    return;
                  }
                  if (isChoice(type) && opts.isEmpty) {
                    ScaffoldMessenger.of(ctx).showSnackBar(
                      const SnackBar(content: Text('Add at least one option.')),
                    );
                    return;
                  }
                  Navigator.pop(ctx, true);
                },
                child: const Text('Add field'),
              ),
            ],
          ),
        );
      },
    );

    if (ok == true && labelC.text.trim().isNotEmpty) {
      _setCustoms([
        ..._customs,
        FsCustom(
          id: 'cf_${DateTime.now().millisecondsSinceEpoch}',
          label: labelC.text.trim(),
          type: type,
          options: opts,
          req: req,
          on: vis,
        ),
      ]);
    }
  }

  void _removeCustom(FsCustom c) =>
      _setCustoms(_customs.where((e) => e.id != c.id).toList());


  /// Prototype `PR_fsfield` row: label (+ `key` pill for the C24 primary key),
  /// then "Required [switch]" and "Show [switch]". A locked field reads
  /// "Always required" / "Always shown"; Required is disabled while Show is off.
  Widget _toggleRow(FsField f) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
      decoration: BoxDecoration(
        border: Border(top: BorderSide(color: cs.outlineVariant.withOpacity(.6))),
      ),
      child: Row(
        children: [
          Expanded(
            child: Row(
              children: [
                Flexible(
                  child: InkWell(
                    onTap: f.lock ? null : () => _editLabel(f),
                    child: Text(f.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                  ),
                ),
                if (f.lock) ...[
                  const SizedBox(width: 6),
                  PrPill('key', tone: PillTone.neutral),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text('Required',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          const SizedBox(width: 4),
          if (f.lock)
            Text('Always required',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant))
          else
            SizedBox(
              height: 32,
              child: FittedBox(
                child: Switch(
                  value: f.req,
                  onChanged: f.on ? (v) => _setReq(f, v) : null,
                ),
              ),
            ),
          const SizedBox(width: 10),
          Text('Show',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          const SizedBox(width: 4),
          if (f.lock)
            Text('Always shown',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant))
          else
            SizedBox(
              height: 32,
              child: FittedBox(
                child: Switch(
                  value: f.on,
                  onChanged: (v) => _setOn(f, v),
                ),
              ),
            ),
        ],
      ),
    );
  }

  /// Prototype `PR_fsfield` row for a principal-added custom field: label + the
  /// field TYPE pill, Required/Show switches (Required disabled while hidden)
  /// and the delete action.
  Widget _customRow(FsCustom c) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
      decoration: BoxDecoration(
        border: Border(top: BorderSide(color: cs.outlineVariant.withOpacity(.6))),
      ),
      child: Row(
        children: [
          Expanded(
            child: Row(
              children: [
                Flexible(
                  child: Text(c.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                ),
                const SizedBox(width: 6),
                PrPill(c.type, tone: PillTone.neutral),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text('Required',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          const SizedBox(width: 4),
          SizedBox(
            height: 32,
            child: FittedBox(
              child: Switch(
                value: c.req,
                onChanged: c.on
                    ? (v) {
                        setState(() => c.req = v);
                        _persist();
                      }
                    : null,
              ),
            ),
          ),
          const SizedBox(width: 10),
          Text('Show',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          const SizedBox(width: 4),
          SizedBox(
            height: 32,
            child: FittedBox(
              child: Switch(
                value: c.on,
                onChanged: (v) {
                  setState(() {
                    c.on = v;
                    if (!v) c.req = false;
                  });
                  _persist();
                },
              ),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.delete_outline, size: 18),
            tooltip: 'Delete ${c.label}',
            onPressed: () {
              _removeCustom(c);
              _persist();
            },
          ),
        ],
      ),
    );
  }

  /// Prototype `admCard` — Admission Number (primary key): auto/manual switch,
  /// the resulting entry mode, and the C24 protection note.
  Widget _admCard(ColorScheme cs) {
    final auto = _fs.admn == 'auto';
    Widget row(String title, String sub, Widget trailing, {bool top = false}) => Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: BoxDecoration(
            border: top
                ? Border(top: BorderSide(color: cs.outlineVariant.withOpacity(.6)))
                : null,
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                    Text(sub,
                        style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              trailing,
            ],
          ),
        );
    return SectionCard(
      flat: false,
      padding: EdgeInsets.zero,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: Row(
            children: [
              Text('Admission Number',
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
              const SizedBox(width: 8),
              PrPill('primary key', tone: PillTone.neutral),
            ],
          ),
        ),
        row(
          'Auto-generate number',
          auto
              ? 'System allots the next unique number to every student on manual entry by Teacher or Staff (BR-040).'
              : 'School allots its own Admission / SR number. Enter it manually — it must stay unique within the school (BR-040).',
          Switch(value: auto, onChanged: _setAdmn),
        ),
        row(
          auto ? 'Next number' : 'Entry mode',
          auto
              ? 'Assigned by the server (nextAdmissionNo = ADM-<max+1>) while a Teacher or Staff adds the student.'
              : 'Teacher / Staff type the unique number. Blank or duplicate is rejected by the server.',
          PrPill(auto ? 'AUTO' : 'MANUAL', tone: auto ? PillTone.ok : null),
          top: true,
        ),
        row(
          'Editable by Teacher?',
          'Admission Number is protected from Teacher editing (BR-041 / C24).',
          PrPill('Locked'),
          top: true,
        ),
      ],
    );
  }

  /// Card header used by the field + custom-field groups (prototype
  /// `.more-group-title` with a trailing count pill / action).
  Widget _groupTitle(String title, {Widget? trailing, bool primary = false}) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
      child: Row(
        children: [
          Flexible(
            child: Text(title,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: primary ? cs.primary : cs.onSurface)),
          ),
          const Spacer(),
          if (trailing != null) trailing,
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    final fields = _fields;
    final enabled = fields.where((f) => f.on).length;
    final customs = _customs;
    final tabLabel = _tab == 0 ? 'Add Student' : _tab == 1 ? 'Add Teacher' : 'Add Staff';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // Prototype header: "Form Settings" + Save.
        SectionHead('Form Settings',
            marginTop: 0,
            trailing: PrActionChip('Save', icon: Icons.task_alt, onTap: _save, filled: true)),
        Text(
            'Choose which ID-card form fields are shown to the user and which are '
            'mandatory to fill. Applies to the collection form used by Teachers and '
            'Staff (PRS 14.3). The toggles drive $tabLabel directly.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrSegTabs(tabs: _tabs, selected: _tab, onSelect: (i) => setState(() => _tab = i)),
        const SizedBox(height: 12),
        _admCard(cs),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: EdgeInsets.zero,
          children: [
            _groupTitle('${_tabs[_tab]} fields',
                trailing: PrPill('$enabled/${fields.length} shown',
                    tone: enabled == fields.length ? PillTone.ok : null)),
            for (final f in fields) _toggleRow(f),
            const SizedBox(height: 4),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: EdgeInsets.zero,
          children: [
            _groupTitle('Custom fields',
                primary: true,
                trailing: PrActionChip('Add Field',
                    icon: Icons.add_outlined, onTap: _addCustom)),
            if (customs.isEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 16),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.info_outline, size: 16, color: cs.primary),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                          'No custom fields yet. Tap + Add Field to create one for this tab.',
                          style:
                              TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                    ),
                  ],
                ),
              )
            else ...[
              for (final c in customs) _customRow(c),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 14),
                child: Text('These appear in $tabLabel under “Additional Details”.',
                    style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ),
            ],
          ],
        ),
        const SizedBox(height: 12),
        // Prototype "Authority note" card.
        SectionCard(
          flat: false,
          padding: EdgeInsets.zero,
          children: [
            _groupTitle('Authority note'),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  PrPill('PRS check', tone: PillTone.warn),
                  const SizedBox(height: 8),
                  Text(
                      'PRS 14.3 assigns Form Settings to the Vendor or School Admin; the '
                      'Principal row is “edit fields until Verify & Lock”. Principal / Super '
                      'Principal configuring this screen is an owner-requested extension to be '
                      'reconciled with the PRS. The Teachers tab has no PRS-defined Teacher '
                      'ID-card form.',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        PrBanner(
          icon: Icons.save_outlined,
          child: Text(
            'Where this is stored: the backend exposes only a read-only GET /forms, so the '
            'toggles are saved on this device (SharedPreferences, key edumid.formsettings.v1 — '
            'the prototype’s localStorage key) and read by the Add Student / Add Teacher / '
            'Add Staff forms. Every toggle persists immediately; Save confirms the write.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
      ],
    );
  }
}

