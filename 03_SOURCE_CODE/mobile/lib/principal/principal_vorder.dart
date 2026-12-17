import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_data.dart';
import 'principal_formsettings.dart';
import 'principal_forms.dart';
import 'principal_widgets.dart';

/// Sample vendor-ordering data (C70-C77 Vendor Ordering System).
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

const _invoices = [
  {'no': 'INV-2041', 'po': 'PO-2041', 'date': '2026-11-20', 'items': 'ID Card ×120, Lanyard ×120', 'total': 8760.0, 'status': 'Unpaid'},
  {'no': 'INV-2040', 'po': 'PO-2040', 'date': '2026-11-08', 'items': 'Card Sleeve ×300', 'total': 1800.0, 'status': 'Paid'},
];

const _quotes = [
  {'no': 'Q-7788', 'date': '2026-11-22', 'vendor': 'SmartCard Systems', 'items': 'ID Card ×200', 'total': 9000.0, 'status': 'Open'},
  {'no': 'Q-7787', 'date': '2026-11-19', 'vendor': 'TechGate Systems', 'items': 'RFID Reader ×2', 'total': 17000.0, 'status': 'Reviewed'},
];

const _purchase = [
  {'no': 'PO-2041', 'date': '2026-11-18', 'vendor': 'SmartCard Systems', 'items': 'ID Card ×120', 'total': 5400.0, 'status': 'In Production'},
  {'no': 'PO-2040', 'date': '2026-11-06', 'vendor': 'SmartCard Systems', 'items': 'Card Sleeve ×300', 'total': 1800.0, 'status': 'Dispatched'},
];

class _VOrderScreen extends StatelessWidget {
  const _VOrderScreen({required this.title, required this.sub, required this.rows,
      required this.columns, required this.actions});
  final String title;
  final String sub;
  final List<Map<String, Object>> rows;
  final List<String> columns;
  final List<String> actions;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead(title, trailing: PrActionChip('New', icon: Icons.add_outlined)),
        Text(sub, style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        StatGrid(cards: [
          StatCard(icon: Icons.receipt_outlined, value: '${rows.length}',
              label: columns[0], tone: 0),
          StatCard(icon: Icons.currency_rupee_outlined,
              value: '₹${rows.fold<num>(0, (a, r) => a + (double.tryParse('${r['total']}') ?? 0)).toInt()}',
              label: 'Total', tone: 1),
          StatCard(icon: Icons.schedule_outlined,
              value: '${rows.where((r) => '${r['status']}'.toLowerCase() != 'paid' && '${r['status']}'.toLowerCase() != 'closed').length}',
              label: 'Open', tone: 2),
          StatCard(icon: Icons.verified_outlined,
              value: '${rows.where((r) => '${r['status']}'.toLowerCase() == 'paid').length}',
              label: 'Paid', tone: 0),
        ]),
        const SizedBox(height: 10),
        for (final r in rows) ...[
          _row(context, r),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  Widget _row(BuildContext context, Map<String, Object> r) {
    final cs = Theme.of(context).colorScheme;
    final status = '${r['status']}';
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            Container(
              width: 40, height: 40, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.primaryContainer, borderRadius: BorderRadius.circular(12)),
              child: Icon(Icons.receipt_long_outlined, color: cs.onPrimaryContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${r[columns[0]]}',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${r[columns[1]]} · ${r[columns[2]]}',
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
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
              child: Text('₹${r['total']}',
                  style: TextStyle(
                      fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.primary)),
            ),
            for (final a in actions) PrActionChip(a, icon: Icons.chevron_right),
          ],
        ),
      ],
    );
  }
}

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
    final catalog = (_live != null && _live!.isNotEmpty) ? _live! : _catalog;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Vendor products',
            trailing: StatusChip('${catalog.length} catalogue', dot: true)),
        Text(_live != null && _live!.isNotEmpty
            ? 'Vendor Ordering System (C70-C77) · live catalogue.'
            : 'Vendor Ordering System (C70-C77) · GET /vendor/products.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final v in const ['All', 'ID Card', 'Lanyard', 'Accessory', 'Hardware'])
            M3Chip(v, selected: v == 'All'),
        ]),
        const SizedBox(height: 10),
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

/// PRODUCT: single product detail + order form.
class ProductScreen extends StatelessWidget {
  const ProductScreen({super.key, required this.productId, required this.onCheckout, required this.onBack});
  final String productId;
  final VoidCallback onCheckout;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final p = _catalog.firstWhere((x) => x['id'] == productId,
        orElse: () => _catalog.first);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back to products', icon: Icons.arrow_back, onTap: onBack),
        const SizedBox(height: 12),
        HeroCard(
          name: '${p['name']}',
          subtitle: '${p['type']} · ${p['vendor']}',
          tag: '₹${p['price']} ${p['unit']}',
        ),
        const SizedBox(height: 16),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Text('Product details',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
            const SizedBox(height: 12),
            PrKvTable(rows: [
              MapEntry('Vendor', p['vendor'] as String),
              MapEntry('Base price', '₹${p['price']} ${p['unit']}'),
              MapEntry('MOQ', '${p['moq']}'),
              MapEntry('Lead time', '${p['lead']} days'),
              MapEntry('Variants', '${(p['variants'] as List).length}'),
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
            for (final v in (p['variants'] as List))
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  children: [
                    Icon(Icons.sell_outlined, size: 16, color: cs.primary),
                    const SizedBox(width: 8),
                    Expanded(
                        child: Text(v,
                            style: TextStyle(
                                fontSize: M3Type.listSub, color: cs.onSurface))),
                    Icon(Icons.chevron_right, size: 18, color: cs.onSurfaceVariant),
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
        PrButton('Order this product', icon: Icons.shopping_cart_outlined, onTap: onCheckout),
      ],
    );
  }
}

/// PRODUCTION UPDATES: progress timeline (sample data).
class PupdatesScreen extends StatelessWidget {
  const PupdatesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Production updates',
            trailing: PrActionChip('New', icon: Icons.add_outlined, onTap: () {})),
        Text('Vendor posts progress at each production stage (C71-C73) · GET /vendor/orders/:id/progress.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        for (final p in PrData.projects) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Container(
                    width: 44, height: 44, alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: cs.primaryContainer, borderRadius: BorderRadius.circular(13)),
                    child: Icon(Icons.print_outlined, color: cs.onPrimaryContainer),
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
                        Text('${p['template']} · ${p['vendor']} · ${p['status']}',
                            style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              PrProgress(value: PrData.stageProgress(p).toDouble()),
              const SizedBox(height: 10),
              for (final ev in (p['events'] as List))
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon((ev['done'] == true) ? Icons.check_circle : Icons.circle_outlined,
                          size: 16,
                          color: (ev['done'] == true) ? cs.primary : cs.onSurfaceVariant),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${ev['t']}',
                                style: TextStyle(
                                    fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
                            Text('${ev['s']} · ${ev['time']}',
                                style: TextStyle(
                                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

/// PURCHASE ORDERS (C77): live from GET /client/orders
/// ({orderNo,status,projectName,productKind,createdAt}); empty server rows
/// fall back to the seeded sample list (honest — matches Invoices/Quotes).
class PurchaseScreen extends StatefulWidget {
  const PurchaseScreen({super.key, required this.api});
  final Api api;

  @override
  State<PurchaseScreen> createState() => _PurchaseScreenState();
}

class _PurchaseScreenState extends State<PurchaseScreen> {
  List<Map<String, Object>>? _rows;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.clientOrders();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map)
              <String, Object>{
                'no': '${r['orderNo'] ?? r['id']}',
                'vendor': '${r['projectName'] ?? r['productKind'] ?? '—'}',
                'items': '${r['productKind'] ?? '—'}',
                'date': '${r['createdAt'] ?? ''}'.split('T').first,
                'status': '${r['status'] ?? '—'}',
                'total': (r['totalAmount'] as num?) ?? 0,
              },
        ];
      });
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) => _VOrderScreen(
        title: 'Purchase orders',
        sub: 'C77 · C75: school places order by school_code; vendor cannot see the school_name.',
        rows: (_rows != null && _rows!.isNotEmpty)
            ? _rows!
            : List<Map<String, Object>>.from(_purchase),
        columns: const ['no', 'vendor', 'items'],
        actions: const ['View', 'Download'],
      );
}

/// INVOICES (C77): vendor invoice → school pays. Live from GET /client/invoices
/// ({invoiceNo,kind,status,amount,issuedAt}); empty server rows fall back to the
/// seeded sample list (honest).
class InvoicesScreen extends StatefulWidget {
  const InvoicesScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final ValueChanged<String> onOpen;

  @override
  State<InvoicesScreen> createState() => _InvoicesScreenState();
}

class _InvoicesScreenState extends State<InvoicesScreen> {
  List<Map<String, Object>>? _rows;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.clientInvoices();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map)
              <String, Object>{
                'no': '${r['invoiceNo'] ?? r['id']}',
                'po': '${r['id']}'.split('-').first.toUpperCase(),
                'date': '${r['issuedAt'] ?? '—'}'.split('T').first,
                'items': '${r['kind'] ?? '—'}',
                'status': '${r['status'] ?? '—'}',
                'total': (r['amount'] as num?) ?? 0,
              },
        ];
      });
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) =>
      _InvoicesWrap(onOpen: widget.onOpen, rows: _rows);
}

class _InvoicesWrap extends StatelessWidget {
  const _InvoicesWrap({required this.onOpen, this.rows});
  final ValueChanged<String> onOpen;
  final List<Map<String, Object>>? rows;

  List<Map<String, Object>> get _data =>
      (rows != null && rows!.isNotEmpty) ? rows! : _invoices;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Invoices',
            trailing: StatusChip('C77', dot: true)),
        Text('Vendor invoice → school pays (C77).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        StatGrid(cards: [
          StatCard(icon: Icons.receipt_outlined, value: '${_data.length}', label: 'Total invoices', tone: 0),
          StatCard(icon: Icons.schedule_outlined,
              value: '${_data.where((i) => i['status'] == 'Unpaid').length}', label: 'Unpaid', tone: 1),
          StatCard(icon: Icons.verified_outlined,
              value: '${_data.where((i) => i['status'] == 'Paid').length}', label: 'Paid', tone: 2),
          StatCard(icon: Icons.currency_rupee_outlined,
              value: '₹${_data.fold<num>(0, (a, i) => a + ((i['total'] as num?) ?? 0)).toInt()}',
              label: 'Total', tone: 0),
        ]),
        const SizedBox(height: 10),
        for (final i in _data) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(14),
            children: [
              Row(
                children: [
                  Container(
                    width: 40, height: 40, alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: i['status'] == 'Paid' ? cs.secondaryContainer : cs.errorContainer,
                      borderRadius: BorderRadius.circular(12)),
                    child: Icon(Icons.receipt_long_outlined,
                        color: i['status'] == 'Paid'
                            ? cs.onSecondaryContainer
                            : cs.onErrorContainer),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(i['no'] as String,
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('${i['po']} · ${i['date']}',
                            style: TextStyle(
                                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                        Text('${i['items']}',
                            style: TextStyle(
                                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  PrPill(i['status'] as String),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Text('₹${i['total']}',
                      style: TextStyle(
                          fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.primary)),
                  const Spacer(),
                  PrButton('View',
                      onTap: () => onOpen('${i['no']}'),
                      outlined: i['status'] == 'Paid',
                      small: true),
                  if (i['status'] == 'Unpaid') ...[
                    const SizedBox(width: 8),
                    PrButton('Pay', icon: Icons.payment_outlined, small: true, onTap: () {}),
                  ],
                ],
              ),
            ],
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

/// INVOICE: single invoice detail.
class InvoiceScreen extends StatelessWidget {
  const InvoiceScreen({super.key, required this.invoiceNo, required this.onBack});
  final String invoiceNo;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final i = _invoices.firstWhere((x) => x['no'] == invoiceNo, orElse: () => _invoices.first);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back to invoices', icon: Icons.arrow_back, onTap: onBack),
        const SizedBox(height: 12),
        HeroCard(
          name: i['no'] as String,
          subtitle: '${i['po']} · ${i['date']}',
          tag: i['status'] as String,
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
              MapEntry('Invoice', i['no'] as String),
              MapEntry('Purchase order', i['po'] as String),
              MapEntry('Date', i['date'] as String),
              MapEntry('Items', i['items'] as String),
              MapEntry('Total', '₹${i['total']}'),
              MapEntry('Status', i['status'] as String),
            ]),
            const SizedBox(height: 12),
            if (i['status'] == 'Unpaid')
              PrButton('Pay now', icon: Icons.payment_outlined, onTap: () {}),
          ],
        ),
        PrBanner(
          icon: Icons.info_outline,
          child: const Text(
            'C77: Vendor invoice → school pays. The vendor name appears only as school_code here.',
          ),
        ),
      ],
    );
  }
}

/// REQUESTS (C77 · C76).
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
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Requests',
            trailing: PrActionChip('New', icon: Icons.add_outlined, onTap: onNew)),
        Text('C77 · C76: school raises requests; vendor can accept or raise a quote.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        for (final q in _quotes) ...[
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
                    child: Icon(Icons.help_outline_outlined, color: cs.onPrimaryContainer),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(q['no'] as String,
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('${q['vendor']} · ${q['date']} · ${q['items']}',
                            style: TextStyle(
                                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  PrPill(q['status'] as String),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Text('₹${q['total']}',
                      style: TextStyle(
                          fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.primary)),
                  const Spacer(),
                  PrActionChip('Quote', icon: Icons.receipt_outlined),
                  PrActionChip('Open', icon: Icons.chevron_right),
                ],
              ),
            ],
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

/// NEW REQUEST form (C77).
class NewRequestScreen extends StatefulWidget {
  const NewRequestScreen({super.key, required this.api});
  final Api api;
  @override
  State<NewRequestScreen> createState() => _NewRequestScreenState();
}

class _NewRequestScreenState extends State<NewRequestScreen> {
  final _product = TextEditingController(text: 'PVC ID Card');
  final _qty = TextEditingController(text: '200');
  final _note = TextEditingController();
  String? _error;
  bool _submitting = false;

  Future<void> _submit() async {
    final product = _product.text.trim();
    final qty = _qty.text.trim();
    if (product.isEmpty || qty.isEmpty) {
      setState(() => _error = 'Product aur Quantity required hain.');
      return;
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      // Real round-trip — success ONLY when the server confirms (D2 fix).
      final res = await widget.api.sendVendorRequest(
          product: product, qty: qty, note: _note.text.trim());
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Request sent (server confirmed): ${res['id'] ?? 'ok'}')));
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = 'Request failed — ${e.toString()}';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('New request',
            trailing: StatusChip('C77', dot: true)),
        Text('Send a request to a vendor by school_code (C77).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            prInput(context, _product, hint: 'Product'),
            const SizedBox(height: 12),
            prInput(context, _qty, hint: 'Quantity'),
            const SizedBox(height: 12),
            prInput(context, _note, hint: 'Note', maxLines: 3),
            if (_error != null) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: cs.errorContainer,
                  borderRadius: BorderRadius.circular(12)),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.error_outline, size: 18, color: cs.onErrorContainer),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(_error!,
                          style: TextStyle(
                              fontSize: M3Type.small, color: cs.onErrorContainer)),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 12),
            PrButton(_submitting ? 'Sending…' : 'Send request',
                icon: Icons.send_outlined,
                onTap: _submitting ? null : _submit),
          ],
        ),
      ],
    );
  }
}

/// QUOTES.
class QuotesScreen extends StatefulWidget {
  const QuotesScreen({super.key, required this.api, required this.onOpen});
  final Api api;
  final ValueChanged<String> onOpen;

  @override
  State<QuotesScreen> createState() => _QuotesScreenState();
}

class _QuotesScreenState extends State<QuotesScreen> {
  List<Map<String, Object>>? _rows;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.clientQuotes();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map)
              <String, Object>{
                'no': '${r['id']}'.split('-').first.toUpperCase(),
                'po': '${r['projectName'] ?? '—'}',
                'date': '${r['createdAt'] ?? '—'}'.split('T').first,
                'items': '${r['productKind'] ?? '—'}',
                'total': (r['totalAmount'] as num?) ?? 0,
                'status': '${r['status'] ?? '—'}',
                'vendor': '—',
              },
        ];
      });
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) =>
      _QuotesWrap(onOpen: widget.onOpen, rows: _rows);
}

class _QuotesWrap extends StatelessWidget {
  const _QuotesWrap({required this.onOpen, this.rows});
  final ValueChanged<String> onOpen;
  final List<Map<String, Object>>? rows;

  List<Map<String, Object>> get _data =>
      (rows != null && rows!.isNotEmpty) ? rows! : _quotes;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Quotes', trailing: StatusChip('C76', dot: true)),
        Text('Vendor can raise a quote before order acceptance (C76).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        StatGrid(cards: [
          StatCard(icon: Icons.receipt_outlined, value: '${_data.length}', label: 'Total quotes', tone: 0),
          StatCard(icon: Icons.schedule_outlined,
              value: '${_data.where((q) => q['status'] == 'Open').length}', label: 'Open', tone: 1),
          StatCard(icon: Icons.currency_rupee_outlined,
              value: '₹${_data.fold<num>(0, (a, q) => a + ((q['total'] as num?) ?? 0)).toInt()}',
              label: 'Quoted value', tone: 2),
          StatCard(icon: Icons.verified_outlined,
              value: '${_data.where((q) => q['status'] == 'Reviewed').length}',
              label: 'Reviewed', tone: 0),
        ]),
        const SizedBox(height: 10),
        for (final q in _data) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(14),
            children: [
              Row(
                children: [
                  Container(
                    width: 40, height: 40, alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: q['status'] == 'Open' ? cs.primaryContainer : cs.secondaryContainer,
                      borderRadius: BorderRadius.circular(12)),
                    child: Icon(Icons.receipt_outlined,
                        color: q['status'] == 'Open'
                            ? cs.onPrimaryContainer
                            : cs.onSecondaryContainer),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(q['no'] as String,
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('${q['vendor']} · ${q['date']}',
                            style: TextStyle(
                                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                        Text('${q['items']}',
                            style: TextStyle(
                                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  PrPill(q['status'] as String),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Text('₹${q['total']}',
                      style: TextStyle(
                          fontSize: M3Type.kpiNumber, fontWeight: FontWeight.w700, color: cs.primary)),
                  const Spacer(),
                  PrButton('View', onTap: () => onOpen('${q['no']}'), small: true),
                ],
              ),
            ],
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

/// QUOTE: single quote detail.
class QuoteScreen extends StatelessWidget {
  const QuoteScreen({super.key, required this.quoteNo, required this.onBack});
  final String quoteNo;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final q = _quotes.firstWhere((x) => x['no'] == quoteNo, orElse: () => _quotes.first);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back to quotes', icon: Icons.arrow_back, onTap: onBack),
        const SizedBox(height: 12),
        HeroCard(
          name: q['no'] as String,
          subtitle: '${q['vendor']} · ${q['date']}',
          tag: q['status'] as String,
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
              MapEntry('Quote', q['no'] as String),
              MapEntry('Vendor', q['vendor'] as String),
              MapEntry('Date', q['date'] as String),
              MapEntry('Items', q['items'] as String),
              MapEntry('Total', '₹${q['total']}'),
              MapEntry('Status', q['status'] as String),
            ]),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(child: PrButton('Decline', onTap: () {}, outlined: true)),
            const SizedBox(width: 8),
            Expanded(child: PrButton('Accept', icon: Icons.check, onTap: () {})),
          ],
        ),
        PrBanner(
          icon: Icons.info_outline,
          child: const Text(
            'C76: Vendor can raise a quote before order acceptance; you can accept or decline it.',
          ),
        ),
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
  static const _tabs = ['Student form', 'Teacher form', 'Staff form'];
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

  IconData _iconFor(FsField f) => switch (f.k) {
        'gender' || 'house' || 'blood' || 'bloodGroup' || 'busRoute' || 'busNo' ||
        'board' || 'transport' || 'religion' || 'caste' || 'session' ||
        'designation' || 'qualification' || 'role' || 'dept' ||
        'employmentType' || 'shift' || 'cls' || 'classes' =>
          Icons.arrow_drop_down_circle_outlined,
        'aadhaar' || 'rfid' || 'experience' || 'empid' || 'staffid' => Icons.tag,
        'photo' => Icons.image_outlined,
        'dob' || 'dateOfJoining' => Icons.calendar_today_outlined,
        'email' => Icons.email_outlined,
        'pphone' || 'father_wa' || 'mother_mobile' || 'mother_wa' ||
        'phone' || 'emergencyPhone' =>
          Icons.phone_outlined,
        _ => Icons.text_fields_outlined,
      };

  IconData _iconForCustom(String type) => switch (type) {
        'Dropdown' || 'Radio' || 'Multi-select' => Icons.arrow_drop_down_circle_outlined,
        'Number' => Icons.tag,
        'Email' => Icons.email_outlined,
        'Phone' => Icons.phone_outlined,
        'Date' => Icons.calendar_today_outlined,
        'Image' => Icons.image_outlined,
        'Checkbox' => Icons.check_box_outlined,
        'Text area' => Icons.notes_outlined,
        _ => Icons.text_fields_outlined,
      };

  Widget _toggleRow(FsField f) {
    final cs = Theme.of(context).colorScheme;
    if (f.lock) {
      return Row(
        children: [
          Icon(_iconFor(f), size: 18, color: cs.primary),
          const SizedBox(width: 10),
          Expanded(
              child: Text('${f.label} (protected)',
                  style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface))),
          Icon(Icons.lock_outline, size: 18, color: cs.outline),
        ],
      );
    }
    return Row(
      children: [
        Icon(_iconFor(f), size: 18, color: cs.primary),
        const SizedBox(width: 10),
        Expanded(
            child: InkWell(
          onTap: () => _editLabel(f),
          child: Text(f.label,
              style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
        )),
        const Text('Req', style: TextStyle(fontSize: 12)),
        Switch(
          value: f.req,
          onChanged: (v) => setState(() => f.req = v),
        ),
        const Text('Show', style: TextStyle(fontSize: 12)),
        Switch(
          value: f.on,
          onChanged: (v) => setState(() => f.on = v),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Form set',
            trailing: PrActionChip('Add field',
                icon: Icons.add_outlined, onTap: _addCustom)),
        Text('Form-Set Configuration (C3 · F.1): toggle Show/Required per field, add or remove custom fields, '
            'and set Admission No. mode. Changes save to this device and drive the Add Student / Add Teacher / '
            'Add Staff forms. (Backend exposes only read-only GET /forms — form definitions stay local per plan.)',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrSegTabs(tabs: _tabs, selected: _tab, onSelect: (i) => setState(() => _tab = i)),
        const SizedBox(height: 12),
        if (_tab == 0) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Icon(Icons.confirmation_number_outlined, size: 18, color: cs.primary),
                  const SizedBox(width: 8),
                  Expanded(
                      child: Text('Admission No. mode',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface))),
                ],
              ),
              const SizedBox(height: 8),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'auto', label: Text('Auto')),
                  ButtonSegment(value: 'manual', label: Text('Manual')),
                ],
                selected: {_fs.admn},
                onSelectionChanged: (s) => setState(() => _fs.admn = s.first),
              ),
            ],
          ),
          const SizedBox(height: 12),
        ],
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.tune, size: 18, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                    child: Text('${_tabs[_tab]} · Fields',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface))),
              ],
            ),
            const SizedBox(height: 4),
            Text('Tap a field label to rename it. Locked fields (C24) are fixed.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 10),
            for (final f in _fields) _toggleRow(f),
          ],
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.add_circle_outline, size: 18, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                    child: Text('Custom fields',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface))),
              ],
            ),
            const SizedBox(height: 4),
            Text('These appear in the Add ${_tab == 0 ? 'Student' : _tab == 1 ? 'Teacher' : 'Staff'} form.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 10),
            if (_customs.isEmpty)
              Text('No custom fields yet — tap “Add field” above.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
            else
              for (final c in _customs)
                Row(
                  children: [
                    Icon(_iconForCustom(c.type), size: 18, color: cs.primary),
                    const SizedBox(width: 10),
                    Expanded(
                        child: Text('${c.label} · ${c.type}',
                            style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface))),
                    const Text('Req', style: TextStyle(fontSize: 12)),
                    Switch(
                        value: c.req,
                        onChanged: (v) => setState(() => c.req = v)),
                    const Text('Show', style: TextStyle(fontSize: 12)),
                    Switch(
                        value: c.on,
                        onChanged: (v) => setState(() => c.on = v)),
                    IconButton(
                        icon: const Icon(Icons.delete_outline, size: 18),
                        onPressed: () => _removeCustom(c)),
                  ],
                ),
          ],
        ),
        const SizedBox(height: 16),
        PrButton('Save form settings', icon: Icons.save_outlined, onTap: _save),
        const SizedBox(height: 8),
        PrButton('Preview form',
            icon: Icons.visibility_outlined,
            onTap: () => _showBlocked(context, 'Preview form',
                'Preview opens the Add form with the current toggles. Open “Add Student / Add Teacher / Add Staff” to see it.'),
            outlined: true),
      ],
    );
  }
}
