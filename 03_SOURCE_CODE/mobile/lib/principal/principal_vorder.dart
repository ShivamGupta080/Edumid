import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_formsettings.dart';
import 'principal_forms.dart';
import 'principal_widgets.dart';

/// COMMERCE LISTS ARE LIVE-ONLY (wave-4b): orders / quotes / invoices /
/// products read `GET /client/orders|quotes|invoices` + `GET /public/catalog`.
/// There is NO sample catalogue in this file — an empty read renders the honest
/// empty state. The checkout cart (row 39) stays UI-ONLY because the backend has
/// no `POST /client/orders` (prototype `PR_checkout`).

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
    // Live rows ONLY (wave-4b): there is no sample catalogue fallback, so an
    // empty catalogue can never be shown as real products.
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
/// so both blocks render the prototype's own empty copy — never sample rows.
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
    // BW2: `/client/orders` carries `units` (Σ quote_items.qty) and
    // `totalAmount` per order. Null when NO order reports it — never a 0 that
    // would read as "zero ordered". An order without a quote contributes
    // nothing (its quantity is genuinely unknown, not zero).
    final unitRows = _rows.where((o) => o['units'] is num).toList(growable: false);
    final amountRows =
        _rows.where((o) => o['totalAmount'] is num).toList(growable: false);
    final unitsKpi = unitRows.isEmpty
        ? '—'
        : '${unitRows.fold<num>(0, (a, o) => a + (o['units'] as num)).toInt()}';
    final valueKpi = amountRows.isEmpty
        ? '—'
        : _inr(amountRows.fold<num>(0, (a, o) => a + (o['totalAmount'] as num)));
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
                icon: Icons.inventory_2_outlined,
                value: unitsKpi,
                label: 'Units',
                tone: 1),
            StatCard(
                icon: Icons.currency_rupee_outlined,
                value: valueKpi,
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
            Expanded(
              child: Text(
                  '${o['totalAmount'] == null ? '₹—' : _inr(_num(o['totalAmount']))} · '
                  '${o['units'] == null ? '— units' : '${(o['units'] as num).toInt()} units'}',
                  style: muted),
            ),
            Text('ETA ${_dash(o['eta'])}', style: muted),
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
/// from the LIVE rows — nothing invented. BW2 adds the linked `orderNo` (the
/// latest print order on the invoice's project) and `dueDate` — the invoices
/// table has no due-date column, so it comes back null and renders `—`, never
/// an invented date.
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
            '${balance > 0 ? 'Balance due: ${_inr(balance)}' : 'Settled'} · '
            'due date ${_dash(i['dueDate'])} · order ${_dash(i['orderNo'])}',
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

/// REQUESTS (row 34, C77 · C76) — prototype `PR_screenRequests`: KPI row
/// (Awaiting you · Approved · Rejected) → the prototype's filter chips
/// (All / Pending / Approved / Rejected) → one row per request → a read-only
/// detail sheet.
///
/// LIVE (principal BW1): `GET /client/requests` →
/// `{data:[{id, requestNo, status, items, note, totalAmount, currency,
/// raisedByName, decidedByName, decidedAt, decisionNote, createdAt}],
/// meta:{campuses, status}}`. The status filter is applied client-side exactly
/// like the prototype (`PR_AAA_R_FILTERS`) and the KPI counts come from the real
/// rows. `totalAmount` is the SERVER-priced value (`—` when a line carried no
/// catalogue rate). The prototype's Approve / Reject sheet actions need the C36
/// decision route (not part of this wave), so the sheet is read-only and names
/// that gap — no dead buttons, no fake decision.
class RequestsScreen extends StatefulWidget {
  const RequestsScreen({super.key, required this.api, required this.onNew});
  final Api api;
  final VoidCallback onNew;

  @override
  State<RequestsScreen> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends State<RequestsScreen> {
  List<Map<String, dynamic>> _rows = const [];
  bool _loading = true;
  String? _error;
  String _filter = 'all';

  /// prototype `PR_AAA_R_FILTERS`
  static const _filters = <({String id, String label})>[
    (id: 'all', label: 'All'),
    (id: 'pending', label: 'Pending'),
    (id: 'approved', label: 'Approved'),
    (id: 'rejected', label: 'Rejected'),
  ];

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
      final env = await widget.api.clientRequests();
      final data = env['data'];
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in (data is List ? data : const []))
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load the order requests (GET /client/requests). '
            'Server said: ${_rqErr(e)}';
        _loading = false;
      });
    }
  }

  List<Map<String, dynamic>> get _visible => _filter == 'all'
      ? _rows
      : _rows.where((r) => '${r['status'] ?? ''}' == _filter).toList();

  int _count(String status) =>
      _rows.where((r) => '${r['status'] ?? ''}' == status).length;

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
            trailing: PrActionChip('New', icon: Icons.add_outlined, onTap: widget.onNew)),
        Text('C77 · C76: school raises requests; vendor can accept or raise a quote.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Row(
          children: [
            kpi('${_count('pending')}', 'Awaiting you'),
            kpi('${_count('approved')}', 'Approved'),
            kpi('${_count('rejected')}', 'Rejected'),
          ],
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final f in _filters)
              ChoiceChip(
                label: Text(f.label, style: const TextStyle(fontSize: 12)),
                selected: _filter == f.id,
                onSelected: (_) => setState(() => _filter = f.id),
              ),
          ],
        ),
        const SizedBox(height: 12),
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (_visible.isEmpty)
          PrEmpty(
            icon: Icons.assignment_outlined,
            title: 'No order requests',
            sub: _filter == 'all'
                ? 'Staff and teacher requests appear here for approval. '
                    'GET /client/requests returned 0 rows.'
                : 'No ${_filters.firstWhere((f) => f.id == _filter).label.toLowerCase()} requests.',
            action: PrButton('Raise a request',
                icon: Icons.shopping_bag_outlined, onTap: widget.onNew, small: true),
          )
        else
          for (final r in _visible)
            _requestRow(context, r),
        const SizedBox(height: 12),
        PrButton('Raise a new order request',
            icon: Icons.shopping_bag_outlined, onTap: widget.onNew),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
            'C36: approving a request routes it to Purchase Orders and notifies '
            'the requester with the decision and reason. The decision route is '
            'not part of this wave, so the rows are shown read-only — nothing '
            'here is approved or rejected locally.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
      ],
    );
  }

  Widget _requestRow(BuildContext context, Map<String, dynamic> r) {
    final cs = Theme.of(context).colorScheme;
    final status = '${r['status'] ?? ''}';
    final units = _rqUnits(r);
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
      ),
      child: ListTile(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        leading: Icon(Icons.assignment_outlined, size: 20, color: cs.primary),
        title: Text(_rqNames(r),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
                fontSize: M3Type.listSub,
                fontWeight: FontWeight.w600,
                color: cs.onSurface)),
        subtitle: Text(
            '${_dash(r['raisedByName'])} · ${units == 0 ? '—' : '$units'} units · '
            '${_rqDate(r['createdAt'])}',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        trailing: PrPill(_rqStatusLabel(status)),
        onTap: () => _openSheet(context, r),
      ),
    );
  }

  /// Read-only request detail (prototype `PR_AAA_openRequestSheet`).
  Future<void> _openSheet(BuildContext context, Map<String, dynamic> r) {
    final status = '${r['status'] ?? ''}';
    final units = _rqUnits(r);
    final total = r['totalAmount'];
    final note = (r['note'] ?? '').toString().trim();
    return showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text('${_dash(r['requestNo'])}',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                    ),
                    PrPill(_rqStatusLabel(status)),
                  ],
                ),
                const SizedBox(height: 10),
                SectionCard(
                  flat: true,
                  children: [
                    Text(_rqNames(r),
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    const SizedBox(height: 4),
                    Text(units == 0 ? '— units' : '$units units',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ),
                const SizedBox(height: 10),
                SectionCard(
                  flat: true,
                  padding: EdgeInsets.zero,
                  children: [
                    PrKvTable(rows: [
                      MapEntry('Requester', _dash(r['raisedByName'])),
                      MapEntry('Raised', _rqDate(r['createdAt'])),
                      MapEntry(
                          'Total',
                          total is num
                              ? '${_inr(total)} ${r['currency'] ?? ''}'.trim()
                              : '—'),
                      MapEntry('Note', note.isEmpty ? '—' : note),
                      MapEntry('Decided by', _dash(r['decidedByName'])),
                      MapEntry('Decided at',
                          r['decidedAt'] == null ? '—' : _rqDate(r['decidedAt'])),
                      MapEntry('Decision note',
                          (r['decisionNote'] ?? '').toString().trim().isEmpty
                              ? '—'
                              : '${r['decisionNote']}'),
                    ]),
                  ],
                ),
                const SizedBox(height: 10),
                PrBanner(
                  icon: Icons.info_outline,
                  child: Text(
                    status == 'pending'
                        ? 'Approve / Reject need the C36 decision route '
                            '(POST on this request) — it is not part of this wave, '
                            'so no decision can be recorded from the app yet.'
                        : 'This request is already ${_rqStatusLabel(status).toLowerCase()}.',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant),
                  ),
                ),
                const SizedBox(height: 10),
                PrButton('Close',
                    outlined: true, onTap: () => Navigator.pop(ctx)),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// Sum of a request row's line quantities (`items[].qty`).
int _rqUnits(Map<String, dynamic> r) {
  final items = r['items'];
  var n = 0;
  if (items is List) {
    for (final it in items) {
      if (it is Map) {
        final q = it['qty'];
        if (q is num) n += q.toInt();
      }
    }
  }
  return n;
}

/// "PVC ID Card · Dual Side ×2" — the request's line names (prototype `.li-title`).
String _rqNames(Map<String, dynamic> r) {
  final items = r['items'];
  final names = <String>[];
  if (items is List) {
    for (final it in items) {
      if (it is Map) {
        final n = '${it['name'] ?? it['productId'] ?? ''}'.trim();
        final q = it['qty'];
        if (n.isEmpty) continue;
        names.add(q is num && q > 0 ? '$n ×${q.toInt()}' : n);
      }
    }
  }
  if (names.isNotEmpty) return names.join(' · ');
  final note = (r['note'] ?? '').toString().trim();
  if (note.isNotEmpty) return note;
  return '${r['requestNo'] ?? '—'}';
}

/// `pending` → `Pending` (prototype pill vocabulary).
String _rqStatusLabel(String status) {
  if (status.isEmpty) return '—';
  return status[0].toUpperCase() + status.substring(1);
}

/// ISO timestamp → `dd MMM yyyy` (the prototype prints a raised date).
String _rqDate(Object? iso) {
  final s = '${iso ?? ''}';
  if (s.isEmpty || s == 'null') return '—';
  final d = DateTime.tryParse(s)?.toLocal();
  if (d == null) return s;
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return '${d.day} ${m[d.month - 1]} ${d.year}';
}

/// The server's own message, without Dart's `Exception:` prefix.
String _rqErr(Object e) =>
    e.toString().replaceFirst('Exception: ', '').trim();

/// ORDER BUILDER (row 35, `newrequest`) — prototype `PR_screenNewRequest`:
/// "Order builder" head + Browse-gallery chip, then one row per CATALOGUE item
/// with −/+ quantity steppers that step in MOQ units, a live request summary
/// (units · line items · estimated value) and the submit button.
///
/// DATA: the catalogue comes from the LIVE `GET /public/catalog` (row 25) — the
/// free-text "PVC ID Card ×200" placeholder form is gone.
/// SUBMIT (BW1, row 35): `Api.createClientRequest` posts `POST /client/requests`
/// with the prototype's line items (`items:[{product_id, qty}]` + note). The
/// server prices every line from the catalogue and returns
/// `{data:{id, requestNo, status, items, totalAmount}, meta:{priced}}`, which is
/// what the confirmation dialog prints — a real 2xx is the only success; any
/// other answer surfaces the server's own message and creates nothing.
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
    final sentUnits = _units;
    try {
      // Real round-trip (BW1): `POST /client/requests` prices every line on the
      // server and returns the created request — success ONLY on a real 2xx.
      final env = await widget.api.createClientRequest(
        items: items,
        note: _note.text.trim(),
      );
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _qty.clear();
      });
      final res = (env['data'] is Map)
          ? Map<String, dynamic>.from(env['data'] as Map)
          : <String, dynamic>{};
      final total = res['totalAmount'];
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Request ${res['requestNo'] ?? ''} raised'.trim()),
          content: Text(
            'Status: ${res['status'] ?? '—'}\n'
            'Lines: ${(res['items'] as List?)?.length ?? items.length} · '
            'units: $sentUnits\n'
            'Server-priced total: '
            '${total is num ? _inr(total) : '— (a line carried no catalogue rate)'}\n\n'
            'Routed for approval per C36 — it is pending until a Principal '
            'approves it into a purchase order.',
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(ctx), child: const Text('Got it')),
          ],
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      await _showBlocked(
        context,
        'Request not sent',
        'POST /client/requests answered with an error, so nothing was created.\n\n'
            'Server said: ${e.toString().replaceFirst('Exception: ', '')}',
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
/// projectName, productKind, acceptedAt, createdAt, supplierName, supplierCode,
/// units, validTill}` (BW2). The three KPIs are computed from those real rows
/// (`quotes.status` enum = draft|sent|accepted|rejected|expired, so "Open" = the
/// quotes the school still has to decide = `sent`). BW2 fills the supplier name
/// and the unit count; `quotes` has NO validity column, so `validTill` comes back
/// null and renders `—` (never an invented date).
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
                      '${_dash(q['projectName'])} · supplier ${_dash(q['supplierName'] ?? q['supplier'])} · '
                      'valid ${_dash(q['validTill'])}',
                      style: TextStyle(
                          fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                  Text(
                      '${_dash(q['productKind'])} · '
                      '${q['units'] == null ? 'units —' : '${(q['units'] as num).toInt()} units'}',
                      style: muted),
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
              child: Text(
                  q['totalAmount'] == null ? '—' : _inr(_num(q['totalAmount'])),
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
/// productKind / acceptedAt / createdAt + BW2 supplierName / supplierCode /
/// units / validTill (null — no validity column). Per-line quantities, GST split
/// and note are NOT returned by that read → `—`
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

/// CHECKOUT (row 39) — the prototype's five-step flow in ONE screen
/// (`PR_screenCheckout`: Cart → Address → Bill → Payment → Order completed).
///
/// LIVE (principal BW1): the catalogue is `GET /public/catalog` (real rates/MOQ),
/// and the final step is `POST /client/orders` — the server re-prices every line,
/// creates a project + a `print_orders` row (status `draft`) and answers
/// `{data:{orderNo, amount, subtotal, status, items, address, paymentMethod,
/// payment:{status:'not_charged', reason}}}`. So the completed step prints the
/// SERVER's order number and amount, and the payment line states the C87 truth:
/// nothing is charged here (only a server-verified gateway callback marks a
/// payment paid) and the advance invoice is issued at confirmation (C8). The
/// prototype's mock shipping/GST are NOT invented client-side — the bill step
/// shows the catalogue estimate and marks shipping/GST as invoiced at
/// confirmation, because the server computes the money.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key, required this.api, this.onBrowse, this.onTrack});
  final Api api;
  final VoidCallback? onBrowse;
  final VoidCallback? onTrack;

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  /// prototype `PR_EC_STEPS`
  static const _steps = ['Cart', 'Address', 'Bill', 'Payment'];

  /// prototype `PR_EC_PAY_METHODS`
  static const _payMethods = <({String id, String label, String sub, IconData icon})>[
    (id: 'upi', label: 'UPI', sub: 'Pay by any UPI app · instant', icon: Icons.payments_outlined),
    (id: 'card', label: 'Card', sub: 'Credit / debit card', icon: Icons.credit_card),
    (id: 'netbank', label: 'Net banking', sub: 'All major banks', icon: Icons.account_balance),
    (id: 'cod', label: 'Pay on delivery', sub: 'Cash / cheque on receipt', icon: Icons.local_atm),
  ];

  final _name = TextEditingController();
  final _line1 = TextEditingController();
  final _line2 = TextEditingController();
  final _city = TextEditingController();
  final _pin = TextEditingController();
  final _state = TextEditingController();
  final _phone = TextEditingController();

  List<Map<String, dynamic>> _products = const [];
  bool _loading = true;
  String? _loadError;
  final Map<String, int> _cart = {};
  int _step = 0;
  String _pay = 'upi';
  bool _placing = false;
  String? _placeError;
  Map<String, dynamic>? _placed;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in [_name, _line1, _line2, _city, _pin, _state, _phone]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final rows = await widget.api.catalog();
      if (!mounted) return;
      setState(() {
        _products = [
          for (final r in rows)
            if (r is Map && r['purchasable'] != false)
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
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loadError = 'Could not load the catalogue (GET /public/catalog): '
            '${_rqErr(e)}';
        _loading = false;
      });
    }
  }

  List<Map<String, dynamic>> get _cartRows =>
      [for (final p in _products) if ((_cart['${p['id']}'] ?? 0) > 0) p];

  int get _cartUnits => _cart.values.fold(0, (a, q) => a + q);

  /// Catalogue estimate — `—` as soon as a line carries no rate (never a guess).
  num? get _estimate {
    num total = 0;
    for (final p in _cartRows) {
      final rate = p['rate'] as num?;
      if (rate == null) return null;
      total += rate * (_cart['${p['id']}'] ?? 0);
    }
    return total;
  }

  String get _estimateText => _estimate == null ? '—' : _inr(_estimate!);

  List<Map<String, dynamic>> get _items => [
        for (final p in _cartRows)
          <String, dynamic>{'product_id': p['id'], 'qty': _cart['${p['id']}']},
      ];

  void _step1(Map<String, dynamic> p) {
    final id = '${p['id']}';
    final step = (p['moq'] as int) <= 0 ? 1 : p['moq'] as int;
    setState(() => _cart[id] = (_cart[id] ?? 0) + step);
  }

  void _stepDown(Map<String, dynamic> p) {
    final id = '${p['id']}';
    final step = (p['moq'] as int) <= 0 ? 1 : p['moq'] as int;
    final q = (_cart[id] ?? 0) - step;
    setState(() => _cart[id] = q <= 0 ? 0 : q);
  }

  /// Server-side `DeliveryAddressDto` validation, mirrored before the call so the
  /// school sees WHICH field the server would reject (name · line1 · city ·
  /// 6-digit PIN · phone 6–20) instead of a bare 400.
  String? get _addrError {
    if (_name.text.trim().length < 2) return 'Full name needs at least 2 characters.';
    if (_line1.text.trim().length < 2) return 'School / organisation needs at least 2 characters.';
    if (_city.text.trim().isEmpty) return 'City is required.';
    if (!RegExp(r'^\d{6}$').hasMatch(_pin.text.trim())) return 'PIN code must be 6 digits.';
    final phone = _phone.text.replaceAll(RegExp(r'[^\d+]'), '');
    if (phone.length < 6 || phone.length > 20) return 'Phone must be 6–20 characters.';
    return null;
  }

  Map<String, dynamic> get _address => {
        'name': _name.text.trim(),
        'line1': _line1.text.trim(),
        if (_line2.text.trim().isNotEmpty) 'line2': _line2.text.trim(),
        'city': _city.text.trim(),
        if (_state.text.trim().isNotEmpty) 'state': _state.text.trim(),
        'pin': _pin.text.trim(),
        'phone': _phone.text.replaceAll(RegExp(r'[^\d+]'), ''),
      };

  Future<void> _place() async {
    if (_placing || _cartUnits == 0) return;
    setState(() {
      _placing = true;
      _placeError = null;
    });
    try {
      final env = await widget.api.placeClientOrder(
        items: _items,
        address: _address,
        paymentMethod: _pay,
      );
      if (!mounted) return;
      setState(() {
        _placing = false;
        _placed = (env['data'] is Map)
            ? Map<String, dynamic>.from(env['data'] as Map)
            : <String, dynamic>{};
        _step = 4;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _placing = false;
        _placeError = 'POST /client/orders failed, so no order was created. '
            'Server said: ${_rqErr(e)}';
      });
      await _showBlocked(context, 'Order not placed', _placeError!);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final muted = TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead(_step == 4 ? 'Order completed' : 'Checkout',
            trailing: _cartUnits == 0
                ? StatusChip('0', dot: true)
                : PrPill('$_cartUnits units')),
        if (_step != 4) ...[
          Text(
              'Order for your own school. The vendor never sees the school_name '
              '(C75); the server computes every amount.',
              style: muted),
          const SizedBox(height: 12),
          _stepper(cs),
          const SizedBox(height: 4),
        ],
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_loadError != null)
          PrError(message: _loadError!, onRetry: _load)
        else
          switch (_step) {
            0 => _cartStep(cs, muted),
            1 => _addressStep(cs, muted),
            2 => _billStep(cs, muted),
            3 => _payStep(cs, muted),
            _ => _doneStep(cs, muted),
          },
      ],
    );
  }

  /// prototype `PR_ecStepper`
  Widget _stepper(ColorScheme cs) {
    return Row(
      children: [
        for (var i = 0; i < _steps.length; i++) ...[
          if (i > 0)
            Expanded(
              child: Container(
                height: 2,
                color: i <= _step ? cs.primary : cs.outlineVariant,
              ),
            ),
          Column(
            children: [
              Container(
                width: 26,
                height: 26,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: i < _step
                      ? cs.primary
                      : i == _step
                          ? cs.primaryContainer
                          : cs.surfaceContainerHighest,
                ),
                child: i < _step
                    ? Icon(Icons.check, size: 15, color: cs.onPrimary)
                    : Text('${i + 1}',
                        style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: i == _step
                                ? cs.onPrimaryContainer
                                : cs.onSurfaceVariant)),
              ),
              const SizedBox(height: 3),
              Text(_steps[i],
                  style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: i == _step ? FontWeight.w700 : FontWeight.w500,
                      color: i == _step ? cs.primary : cs.onSurfaceVariant)),
            ],
          ),
        ],
      ],
    );
  }

  Widget _cartStep(ColorScheme cs, TextStyle muted) {
    if (_cartRows.isEmpty) {
      return Column(
        children: [
          const SizedBox(height: 6),
          PrEmpty(
            icon: Icons.shopping_bag_outlined,
            title: 'Your cart is empty',
            sub: 'Browse the gallery and add products to continue.',
            action: widget.onBrowse == null
                ? null
                : PrButton('Browse products',
                    icon: Icons.storefront_outlined,
                    onTap: widget.onBrowse,
                    small: true),
          ),
          const SizedBox(height: 12),
          _catalogue(cs, muted),
        ],
      );
    }
    return Column(
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
          children: [for (final p in _cartRows) _cartRow(cs, p, editable: true)],
        ),
        const SizedBox(height: 12),
        _totalsCard(cs, muted),
        const SizedBox(height: 12),
        PrButton('Continue to address',
            icon: Icons.chevron_right, onTap: () => setState(() => _step = 1)),
      ],
    );
  }

  Widget _catalogue(ColorScheme cs, TextStyle muted) {
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(8),
      children: [
        for (final p in _products)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 6),
            child: Row(
              children: [
                Icon(Icons.badge_outlined, size: 18, color: cs.primary),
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
                          '${p['rate'] == null ? '—' : _inr(p['rate'] as num)} '
                          '${p['unit']} · MOQ ${p['moq']}',
                          style: muted),
                    ],
                  ),
                ),
                PrButton('Add',
                    small: true,
                    outlined: true,
                    block: false,
                    onTap: () => _step1(p)),
              ],
            ),
          ),
      ],
    );
  }

  Widget _cartRow(ColorScheme cs, Map<String, dynamic> p, {required bool editable}) {
    final q = _cart['${p['id']}'] ?? 0;
    final rate = p['rate'] as num?;
    final muted = TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
      child: Row(
        children: [
          Icon(Icons.badge_outlined, size: 18, color: cs.primary),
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
                Text('${rate == null ? '—' : _inr(rate)} each · MOQ ${p['moq']}',
                    style: muted),
                if (editable) ...[
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      PrButton('−',
                          small: true,
                          outlined: true,
                          block: false,
                          onTap: q == 0 ? null : () => _stepDown(p)),
                      SizedBox(
                        width: 40,
                        child: Text('$q',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w700,
                                color: cs.onSurface)),
                      ),
                      PrButton('+',
                          small: true, block: false, onTap: () => _step1(p)),
                      const SizedBox(width: 8),
                      PrActionChip('Remove',
                          onTap: () => setState(() => _cart['${p['id']}'] = 0)),
                    ],
                  ),
                ] else
                  Text('Qty $q', style: muted),
              ],
            ),
          ),
          if (!editable && rate != null)
            Text(_inr(rate * q),
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
        ],
      ),
    );
  }

  /// Prototype `PR_ecTotalsRows` — but only the rows the server actually
  /// computes today (shipping/GST are invoiced at confirmation, C8).
  Widget _totalsCard(ColorScheme cs, TextStyle muted) {
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        PrKvTable(rows: [
          MapEntry('Subtotal (catalogue estimate)', _estimateText),
          MapEntry('Shipping', '— invoiced at confirmation'),
          MapEntry('GST', '— invoiced at confirmation'),
          MapEntry('Total now', _estimateText),
        ]),
        const SizedBox(height: 8),
        Text(
          'The final amount is computed by the server when the order is placed; '
          'GST + shipping are invoiced when the vendor confirms the print order (C8).',
          style: muted,
        ),
      ],
    );
  }

  Widget _addressStep(ColorScheme cs, TextStyle muted) {
    Widget field(TextEditingController c, String label,
        {bool phone = false, bool pin = false, int maxLines = 1}) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: TextField(
          controller: c,
          maxLines: maxLines,
          keyboardType: phone
              ? TextInputType.phone
              : pin
                  ? TextInputType.number
                  : TextInputType.text,
          decoration: InputDecoration(labelText: label, isDense: true),
        ),
      );
    }

    return Column(
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(14),
          children: [
            Row(
              children: [
                Icon(Icons.place_outlined, size: 18, color: cs.primary),
                const SizedBox(width: 8),
                Text('Delivery address',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
              ],
            ),
            const SizedBox(height: 12),
            field(_name, 'Full name'),
            field(_line1, 'School / organisation'),
            field(_line2, 'Street, area'),
            Row(
              children: [
                Expanded(child: field(_city, 'City')),
                const SizedBox(width: 10),
                Expanded(child: field(_pin, 'PIN code', pin: true)),
              ],
            ),
            Row(
              children: [
                Expanded(child: field(_state, 'State')),
                const SizedBox(width: 10),
                Expanded(child: field(_phone, 'Phone', phone: true)),
              ],
            ),
            Text('Captured for delivery and printed on the dispatch note.',
                style: muted),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: PrButton('Back',
                  outlined: true, onTap: () => setState(() => _step = 0)),
            ),
            const SizedBox(width: 10),
            Expanded(
              flex: 2,
              child: PrButton('Save & continue', icon: Icons.chevron_right, onTap: () {
                final err = _addrError;
                if (err != null) {
                  ScaffoldMessenger.of(context)
                      .showSnackBar(SnackBar(content: Text(err)));
                  return;
                }
                setState(() => _step = 2);
              }),
            ),
          ],
        ),
      ],
    );
  }

  Widget _billStep(ColorScheme cs, TextStyle muted) {
    return Column(
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
          children: [for (final p in _cartRows) _cartRow(cs, p, editable: false)],
        ),
        const SizedBox(height: 12),
        _totalsCard(cs, muted),
        const SizedBox(height: 12),
        SectionCard(
          flat: true,
          children: [
            Row(
              children: [
                Icon(Icons.place_outlined, size: 18, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_name.text.trim().isEmpty ? '—' : _name.text.trim(),
                          style: TextStyle(
                              fontSize: M3Type.listSub,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text(
                          '${_line1.text.trim()}, ${_line2.text.trim().isEmpty ? '' : '${_line2.text.trim()}, '}${_city.text.trim()} ${_pin.text.trim()} · ${_phone.text.trim()}',
                          style: muted),
                    ],
                  ),
                ),
                PrActionChip('Edit', onTap: () => setState(() => _step = 1)),
              ],
            ),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: PrButton('Back',
                  outlined: true, onTap: () => setState(() => _step = 1)),
            ),
            const SizedBox(width: 10),
            Expanded(
              flex: 2,
              child: PrButton('Continue to payment',
                  icon: Icons.chevron_right,
                  onTap: () => setState(() => _step = 3)),
            ),
          ],
        ),
      ],
    );
  }

  Widget _payStep(ColorScheme cs, TextStyle muted) {
    return Column(
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(10),
          children: [
            Row(
              children: [
                Icon(Icons.payments_outlined, size: 18, color: cs.primary),
                const SizedBox(width: 8),
                Text('Payment method',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
              ],
            ),
            const SizedBox(height: 6),
            for (final m in _payMethods)
              ListTile(
                dense: true,
                contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                leading: Icon(m.icon, size: 20, color: cs.primary),
                title: Text(m.label,
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                subtitle: Text(m.sub, style: muted),
                trailing: Icon(
                    _pay == m.id
                        ? Icons.check_circle
                        : Icons.radio_button_unchecked,
                    size: 20,
                    color: _pay == m.id ? cs.primary : cs.outlineVariant),
                onTap: () => setState(() => _pay = m.id),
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
                Text('Amount payable',
                    style: TextStyle(
                        fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                const Spacer(),
                Text(_estimateText,
                    style: TextStyle(
                        fontSize: M3Type.kpiNumber,
                        fontWeight: FontWeight.w700,
                        color: cs.primary)),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'C87: no money moves here. The order is created as a draft and the '
              'payment stays pending until a server-verified gateway callback '
              'records it — the advance invoice is issued at confirmation (C8).',
              style: muted,
            ),
          ],
        ),
        if (_placeError != null) ...[
          const SizedBox(height: 12),
          PrError(message: _placeError!, onRetry: _place),
        ],
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: PrButton('Back',
                  outlined: true, onTap: () => setState(() => _step = 2)),
            ),
            const SizedBox(width: 10),
            Expanded(
              flex: 2,
              child: PrButton(
                  _placing ? 'Placing…' : 'Pay $_estimateText',
                  icon: Icons.lock_outline,
                  onTap: _placing ? null : _place),
            ),
          ],
        ),
      ],
    );
  }

  Widget _doneStep(ColorScheme cs, TextStyle muted) {
    final o = _placed ?? const <String, dynamic>{};
    final amount = o['amount'];
    final payment = (o['payment'] is Map)
        ? Map<String, dynamic>.from(o['payment'] as Map)
        : <String, dynamic>{};
    final items = (o['items'] as List?) ?? const [];
    return Column(
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(24),
          children: [
            Container(
              width: 72,
              height: 72,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: cs.primaryContainer,
              ),
              child: Icon(Icons.done_all, size: 34, color: cs.onPrimaryContainer),
            ),
            const SizedBox(height: 12),
            Text('Order placed',
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
            const SizedBox(height: 6),
            Text(
              'Order ${_dash(o['orderNo'])} · '
              '${amount is num ? _inr(amount) : '—'}',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: M3Type.body, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 4),
            Text('Estimated delivery — (the vendor sets it after confirmation)',
                textAlign: TextAlign.center, style: muted),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: true,
          padding: EdgeInsets.zero,
          children: [
            PrKvTable(rows: [
              MapEntry('Order no.', _dash(o['orderNo'])),
              MapEntry('Status', _dash(o['status'])),
              MapEntry('Subtotal', o['subtotal'] is num ? _inr(o['subtotal'] as num) : '—'),
              MapEntry('Amount', amount is num ? _inr(amount) : '—'),
              MapEntry('Items', items.isEmpty ? '—' : '${items.length} line(s)'),
              MapEntry('Payment method', _dash(o['paymentMethod'])),
              MapEntry('Payment', '${payment['status'] ?? '—'}'),
            ]),
          ],
        ),
        if (payment['reason'] != null)
          PrBanner(
            icon: Icons.lock_outline,
            child: Text('${payment['reason']}',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
        PrBanner(
          icon: Icons.local_shipping_outlined,
          child: Text(
            'The order is a draft print order now: it moves '
            'Requested → Approved → In Production → Dispatched → Delivered as the '
            'vendor and school act on it (C36 · C26).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
        const SizedBox(height: 14),
        if (widget.onTrack != null)
          PrButton('Track in Purchase Orders',
              icon: Icons.receipt_long_outlined, onTap: widget.onTrack),
        if (widget.onBrowse != null) ...[
          const SizedBox(height: 8),
          PrButton('Continue shopping',
              icon: Icons.storefront_outlined,
              outlined: true,
              onTap: widget.onBrowse),
        ],
        const SizedBox(height: 8),
        PrButton('New order',
            icon: Icons.refresh,
            outlined: true,
            onTap: () => setState(() {
                  _placed = null;
                  _cart.clear();
                  _placeError = null;
                  _step = 0;
                })),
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

/// FORM SET (row 19, C3 · F.1) — editable form-set configuration
/// (prototype `PR_screenFormset`): toggle Show/Required per field, add/remove
/// custom fields, switch Admission No. Auto/Manual.
///
/// STORAGE (principal BW1): the school's document lives on the SERVER
/// (`GET /school/forms/:id` + `PUT /school/forms/:id`, PRS 14.3) so every
/// Principal of the campus reads the same config; the device store
/// (`FormSettingsStore`, key `edumid.formsettings.v1`) stays as the cache +
/// offline fallback that the Add Student / Add Teacher / Add Staff forms read.
/// Load = server first, device on failure; Save = PUT (POST /forms once to
/// create the row when the school has none).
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
  bool _saving = false;

  /// The campus's form-settings row id (from `GET /forms`). Null until the
  /// school has a row — the first Save creates it via `POST /forms`.
  String? _formId;
  bool _serverLoaded = false;
  String? _syncError;

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LOAD: server document first (`GET /forms` → the campus row id, then
  /// `GET /school/forms/:id` → the saved document), device store as the cache +
  /// fallback. A server failure never blanks the screen: the device copy (the
  /// prototype's `edumid.formsettings.v1` equivalent) is what the Add forms read.
  Future<void> _load() async {
    final device = await FormSettingsStore.load();
    if (!mounted) return;
    setState(() {
      _fs = device;
      _loading = false;
    });
    try {
      final rows = await widget.api.forms();
      String? id;
      var settings = <String, dynamic>{};
      if (rows.isNotEmpty && rows.first is Map) {
        final row = Map<String, dynamic>.from(rows.first as Map);
        final rowId = '${row['id'] ?? ''}'.trim();
        if (rowId.isNotEmpty) id = rowId;
        if (row['settings'] is Map) {
          settings = Map<String, dynamic>.from(row['settings'] as Map);
        }
      }
      if (id != null) {
        try {
          final doc = await widget.api.schoolFormSettings(id);
          if (doc['settings'] is Map) {
            settings = Map<String, dynamic>.from(doc['settings'] as Map);
          }
        } catch (_) {
          // GET /school/forms/:id failed — keep what GET /forms returned.
        }
      }
      if (!mounted) return;
      if (settings.isEmpty) {
        setState(() => _formId = id);
        return;
      }
      final server = FormSettings.fromJson(settings);
      await FormSettingsStore.save(server); // keep the device copy in step
      if (!mounted) return;
      setState(() {
        _formId = id;
        _fs = server;
        _serverLoaded = true;
        _syncError = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _serverLoaded = false;
        _syncError = 'Server settings unavailable — showing this device’s copy. '
            '(${_rqErr(e)})';
      });
    }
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

  /// SAVE: `PUT /school/forms/:id` (row 19) — the campus-wide document every
  /// Principal/Super Principal reads. When the school has no row yet, the first
  /// save creates it with `POST /forms` and keeps its real id. The device store
  /// is always written first, so the toggles keep driving the Add forms even if
  /// the server call fails (and the failure is named, never swallowed).
  Future<void> _save() async {
    if (_saving) return;
    setState(() => _saving = true);
    await FormSettingsStore.save(_fs);
    try {
      var id = _formId;
      if (id == null) {
        final created = await widget.api.createSchoolForms(_fs.toJson());
        final data = created['data'] is Map
            ? Map<String, dynamic>.from(created['data'] as Map)
            : created;
        final newId = '${data['id'] ?? ''}'.trim();
        if (newId.isEmpty) throw Exception('POST /forms returned no id');
        id = newId;
      } else {
        await widget.api.saveSchoolFormSettings(id, _fs.toJson());
      }
      if (!mounted) return;
      setState(() {
        _saving = false;
        _formId = id;
        _serverLoaded = true;
        _syncError = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Form settings saved to the school (server) — every '
            'Principal of this campus reads the same document, and the Add '
            'Student / Add Teacher / Add Staff forms use these toggles.'),
      ));
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _syncError = 'Server save failed — this change is on this device only. '
            '(${_rqErr(e)})';
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Saved on this device only. Server said: ${_rqErr(e)}'),
      ));
    }
  }

  /// Every toggle is persisted immediately (the prototype publishes its custom
  /// field config on each change): the device copy is written first, then the
  /// server document when the campus row exists.
  Future<void> _persist() async {
    await FormSettingsStore.save(_fs);
    final id = _formId;
    if (id == null) return; // no server row yet — Save creates it
    try {
      await widget.api.saveSchoolFormSettings(id, _fs.toJson());
      if (!mounted) return;
      if (_syncError != null) setState(() => _syncError = null);
    } catch (e) {
      if (!mounted) return;
      setState(() => _syncError =
          'Server sync failed — this change is on this device only. (${_rqErr(e)})');
    }
  }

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
          icon: Icons.cloud_done_outlined,
          child: Text(
            _serverLoaded
                ? 'Where this is stored: the school’s form-settings document on the server '
                    '(PUT /school/forms/:id, PRS 14.3) — every Principal of this campus reads '
                    'the same toggles. A copy is cached on this device (SharedPreferences, key '
                    'edumid.formsettings.v1) so the Add Student / Add Teacher / Add Staff forms '
                    'keep working offline. Every toggle persists immediately; Save confirms the '
                    'server write.'
                : 'Where this is stored: this device (SharedPreferences, key '
                    'edumid.formsettings.v1 — the prototype’s localStorage key) until the school’s '
                    'server document exists; Save writes it to the server (PUT /school/forms/:id). '
                    'The toggles drive the Add Student / Add Teacher / Add Staff forms either way.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
        if (_syncError != null)
          PrBanner(
            icon: Icons.cloud_off_outlined,
            child: Text(_syncError!,
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
      ],
    );
  }
}

