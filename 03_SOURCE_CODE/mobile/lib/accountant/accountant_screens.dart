/// Accountant role screens — faithful Material You port of the EdumID
/// `accountant_app_prototype.html` (finance dashboard + billing/payments/
/// settlement/expenses/periods/reconcile/P&L) using the shared M3 toolkit.
///
/// LIVE school-side finance: the invoice ledger + KPIs derive from
/// `GET /client/invoices` (`@RequireScope('client')`, no `@RequirePermission`)
/// — the invoice list, home stats and pending list render as loading ->
/// spinner / error + Retry / honest-empty (C28) / live rows. There is no
/// sample fallback — an empty ledger is a real server answer.
///
/// HONEST-BLOCKED: settlement, expenses, periods, reconcile and profit are
/// vendor/platform finance per C83/C85/C77 — the backend exposes NO
/// client-scoped read for them, so each screen shows the exact reason and its
/// sample rows are explicitly labelled sample, never a fake live number.
/// Payment actions (record receipt / initiate payment) stay honest-blocked:
/// offline receipt capture has no endpoint and payment success is gateway-
/// webhook-only per C87/BR-090.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'accountant_data.dart';

/// Async read-state for the live school invoice ledger (`GET /client/invoices`).
/// `loading` -> spinner, `failed` -> PrError + Retry (re-issued via [onRetry]),
/// an empty ledger (or `{data:null}`) -> the HONEST empty state naming
/// `meta.reason` when the backend supplies one, real rows -> live content.
/// Never a fabricated row and never a sample fallback (C28).
class AccountantLedger {
  const AccountantLedger({
    this.loading = true,
    this.failed = false,
    this.error,
    this.reason,
    this.rows = const [],
    this.onRetry,
  });

  final bool loading;
  final bool failed;
  final String? error;
  final String? reason; // meta.reason for an honest-empty answer, if any.
  final List<Map<String, dynamic>> rows;
  final void Function()? onRetry;

  /// A successful read completed (rows or honest-empty) — no longer in flight
  /// and not failed.
  bool get loaded => !loading && !failed;

  /// Live rows are present and renderable.
  bool get hasRows => loaded && rows.isNotEmpty;
}

/// Shared async-state renderer for the live school invoice ledger. Replaces the
/// old sample/banner fallback on the Home / Invoices / Payments screens:
/// loading -> spinner, failed read -> PrError + Retry (re-issued via the
/// shell's retry), an empty ledger -> HONEST empty state naming `meta.reason`
/// when the backend supplies one — never a fabricated row (C28). On success
/// the screen renders REAL rows via [content].
class AccountantLedgerSection extends StatelessWidget {
  const AccountantLedgerSection({
    super.key,
    required this.ledger,
    required this.emptyTitle,
    required this.emptySub,
    required this.content,
  });

  final AccountantLedger ledger;
  final String emptyTitle;
  final String emptySub;
  final WidgetBuilder content;

  @override
  Widget build(BuildContext context) {
    if (ledger.loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 32),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    if (ledger.failed) {
      return PrError(
        message:
            'Could not load the invoice ledger: ${ledger.error ?? 'request failed'}',
        onRetry: () => ledger.onRetry?.call(),
      );
    }
    if (ledger.rows.isEmpty) {
      return PrEmpty(
        icon: Icons.receipt_long_outlined,
        title: emptyTitle,
        sub: ledger.reason == null
            ? emptySub
            : '$emptySub (reason: ${ledger.reason}). Nothing is invented.',
      );
    }
    return content(context);
  }
}

/// Shared honest-blocked finance-report scaffold (C83/C85/C77).
class _BlockedFinance extends StatelessWidget {
  const _BlockedFinance({
    required this.title,
    required this.icon,
    required this.sampleBody,
    required this.onBlocked,
  });

  final String title;
  final IconData icon;
  final Widget sampleBody;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
            AData.financeScopeReason,
            style: TextStyle(fontSize: M3Type.body),
          ),
        ),
        const SizedBox(height: 14),
        PrActionChip(
          'Why is this blocked?',
          icon: Icons.info_outline,
          onTap: () => onBlocked(title, AData.financeScopeReason),
        ),
        const SizedBox(height: 20),
        SectionHead('Sample view \u00b7 not live'),
        Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Text(
            'No client-scoped endpoint returns this report yet \u2014 the rows '
            'below are sample data, clearly marked, never presented as live.',
            style: TextStyle(fontSize: M3Type.small),
          ),
        ),
        const SizedBox(height: 8),
        SectionCard(children: [sampleBody]),
      ],
    );
  }
}

/// Data Home — school hero + role-scoped Data Sections. The School Accountant
/// holds no students/gate/manifest perms (C15), so the Data Sections list is
/// honestly empty and finance lives under Home.
class AccountantDataHomeScreen extends StatelessWidget {
  const AccountantDataHomeScreen({super.key, required this.onOpen});
  final void Function(String) onOpen;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final sections = <(String, String, IconData, VoidCallback)>[];
    if (AData.hasPerm('students')) {
      sections.add(('Students', 'Assigned-scope only (C24)',
          Icons.groups_outlined, () => onOpen('students')));
    }
    if (AData.hasPerm('gate')) {
      sections.add(('Gate Scanner', 'Entry \u00b7 exit logging',
          Icons.qr_code_scanner, () => onOpen('gate')));
    }
    if (AData.hasPerm('manifest')) {
      sections.add(('Bus Manifest', 'Route 1 \u00b7 Whitefield',
          Icons.directions_bus_outlined, () => onOpen('manifest')));
    }
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(24),
            color: cs.primaryContainer,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.school, color: cs.onPrimaryContainer, size: 30),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(AData.school,
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600)),
                        Text(AData.campus, style: TextStyle(fontSize: M3Type.small)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  _stat(cs, AData.department, 'Dept'),
                  const SizedBox(width: 14),
                  _stat(cs, AData.roleName, 'Role'),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        SectionHead('Data Sections'),
        const SizedBox(height: 4),
        SectionCard(
          children: [
            for (final (title, sub, icon, cb) in sections)
              M3ListItem(
                title: title,
                subtitle: sub,
                icon: icon,
                onTap: cb,
              ),
            if (sections.isEmpty)
              Padding(
                padding: const EdgeInsets.all(16),
                child: Text(
                  'No role-scoped data sections for the School Accountant '
                  '(C15) \u2014 billing and finance live under Home. '
                  'Assigned-scope students only (C24) \u00b7 C28 privacy fields '
                  'hidden \u00b7 staff management is Principal authority.',
                  style: TextStyle(fontSize: M3Type.small),
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _stat(ColorScheme cs, String value, String label) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(value,
            style: TextStyle(
                fontSize: M3Type.listTitle,
                fontWeight: FontWeight.w700,
                color: cs.onPrimaryContainer)),
        const SizedBox(width: 6),
        Text(label,
            style: TextStyle(fontSize: M3Type.small, color: cs.onPrimaryContainer)),
      ],
    );
  }
}

/// Finance dashboard (live invoice KPIs + actions + pending invoices).
class AccountantHomeScreen extends StatelessWidget {
  const AccountantHomeScreen({
    super.key,
    required this.ledger,
    required this.onOpen,
    required this.onBlocked,
  });

  final AccountantLedger ledger;
  final void Function(String) onOpen;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Live rows only; loading/error/empty -> the KPIs stay the honest '—'
    // (C28) and the ledger section below renders spinner/error/empty.
    final rows = ledger.hasRows ? ledger.rows : const <Map<String, dynamic>>[];
    final collected = rows.isEmpty ? null : AData.collected(rows);
    final outstanding = rows.isEmpty ? null : AData.outstanding(rows);
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        // identity hero
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(24),
            gradient: LinearGradient(
              colors: [cs.primaryContainer, cs.surfaceContainerHighest],
            ),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 28,
                backgroundColor: cs.primary,
                child: Icon(Icons.person, color: cs.onPrimary, size: 30),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(AData.name, style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 2),
                    Text(
                      '${AData.designation} \u00b7 ${AData.department}',
                      style: TextStyle(fontSize: M3Type.small),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        PrPill(AData.school),
                        const SizedBox(width: 6),
                        PrPill('Accountant'),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        // live KPI grid (derived from the invoice ledger)
        StatGrid(
          cards: [
            StatCard(
              icon: Icons.receipt_long_outlined,
              value: outstanding == null ? '\u2014' : '\u20b9${AData.inr(outstanding)}',
              label: 'Outstanding',
              onTap: () => onOpen('invoices'),
            ),
            StatCard(
              icon: Icons.payments_outlined,
              value: collected == null ? '\u2014' : '\u20b9${AData.inr(collected)}',
              label: 'Collected',
              onTap: () => onOpen('payments'),
            ),
            StatCard(
              icon: Icons.account_balance_outlined,
              value: '\u2014',
              label: 'Net payable to vendors',
              onTap: () => onOpen('settlement'),
            ),
            StatCard(
              icon: Icons.trending_up_outlined,
              value: '\u2014',
              label: 'Net profit',
              onTap: () => onOpen('profit'),
            ),
          ],
        ),
        const SizedBox(height: 20),
        SectionHead('Finance actions'),
        const SizedBox(height: 4),
        _actionTile(context, 'Invoices', 'Billing ledger',
            Icons.receipt_long_outlined, () => onOpen('invoices')),
        _actionTile(context, 'Payments', 'Receipts',
            Icons.payments_outlined, () => onOpen('payments')),
        _actionTile(context, 'Settlements', 'Vendor payouts', Icons.account_balance_outlined,
            () => onOpen('settlement')),
        _actionTile(context, 'Expenses', 'Business expenses',
            Icons.receipt_outlined, () => onOpen('expenses')),
        _actionTile(context, 'Periods', 'Close & reconcile',
            Icons.calendar_month_outlined, () => onOpen('periods')),
        _actionTile(context, 'Profit & Loss', 'View P&L',
            Icons.trending_up, () => onOpen('profit')),
        const SizedBox(height: 20),
        SectionHead('Invoices pending'),
        const SizedBox(height: 4),
        AccountantLedgerSection(
          ledger: ledger,
          emptyTitle: 'No invoices pending',
          emptySub: 'No school invoices on record for this period.',
          content: (context) => SectionCard(
            children: [
              for (final inv in AData.pending(rows).take(3))
                M3ListItem(
                  title: AData.invNo(inv),
                  subtitle:
                      '${AData.invKind(inv)} \u00b7 \u20b9${AData.inr(AData.invTotal(inv))}',
                  icon: Icons.receipt_long_outlined,
                  onTap: () => onOpen('invoices'),
                ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _actionTile(BuildContext context, String title, String sub,
      IconData icon, VoidCallback onTap) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: M3ListItem(
        title: title,
        subtitle: sub,
        icon: icon,
        onTap: onTap,
      ),
    );
  }
}

/// Invoice ledger — live from `GET /client/invoices` (loading->spinner,
/// error+Retry, honest-empty; never a sample fallback).
class AccountantInvoicesScreen extends StatelessWidget {
  const AccountantInvoicesScreen({
    super.key,
    required this.ledger,
    required this.onOpenInvoice,
    required this.onBlocked,
  });

  final AccountantLedger ledger;
  final void Function(String) onOpenInvoice;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final rows = ledger.hasRows ? ledger.rows : const <Map<String, dynamic>>[];
    final billed = rows.isEmpty ? null : AData.totalBilled(rows);
    final collected = rows.isEmpty ? null : AData.collected(rows);
    final outstanding = rows.isEmpty ? null : AData.outstanding(rows);
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        KpiRow(
          tiles: [
            KpiTile(
                number: billed == null ? '\u2014' : '\u20b9${AData.inr(billed)}',
                label: 'Total billed'),
            KpiTile(
                number: collected == null ? '\u2014' : '\u20b9${AData.inr(collected)}',
                label: 'Collected'),
            KpiTile(
                number: outstanding == null ? '\u2014' : '\u20b9${AData.inr(outstanding)}',
                label: 'Outstanding'),
          ],
        ),
        const SizedBox(height: 16),
        AccountantLedgerSection(
          ledger: ledger,
          emptyTitle: 'No invoices',
          emptySub: 'No school invoices on record for this period.',
          content: (context) => Column(
            children: [
              for (final inv in rows)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: SectionCard(
                    children: [
                      M3ListItem(
                        title: AData.invNo(inv),
                        subtitle: AData.invKind(inv),
                        icon: Icons.receipt_long_outlined,
                        trailing: StatusChip(
                          AData.invStatusLabel(inv),
                          tone: AData.invIsPaid(inv)
                              ? PillTone.ok
                              : AData.invPaid(inv) > 0
                                  ? PillTone.warn
                                  : PillTone.neutral,
                        ),
                        onTap: () => onOpenInvoice(AData.invId(inv)),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text('\u20b9${AData.inr(AData.invTotal(inv))}',
                                style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600)),
                            Text(
                              'due \u20b9${AData.inr(AData.invTotal(inv) - AData.invPaid(inv))}',
                              style: TextStyle(fontSize: M3Type.small),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Invoice detail — live invoice, payment actions honest-blocked (C87).
class AccountantInvoiceScreen extends StatelessWidget {
  const AccountantInvoiceScreen({
    super.key,
    required this.invoice,
    required this.onBlocked,
  });

  final Map<String, dynamic> invoice;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final total = AData.invTotal(invoice);
    final paid = AData.invPaid(invoice);
    final due = total - paid;
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        SectionCard(
          children: [
            M3ListItem(
              title: AData.invNo(invoice),
              subtitle: AData.invKind(invoice),
              icon: Icons.receipt_long_outlined,
              trailing: StatusChip(
                AData.invStatusLabel(invoice),
                tone: AData.invIsPaid(invoice) ? PillTone.ok : PillTone.warn,
              ),
            ),
            const Divider(height: 1),
            _kv(context, 'Total', '\u20b9${AData.inr(total)}'),
            _kv(context, 'Paid', '\u20b9${AData.inr(paid)}'),
            _kv(context, 'Due', '\u20b9${AData.inr(due)}'),
          ],
        ),
        const SizedBox(height: 16),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
            'Payment success is gateway-webhook-only per C87/BR-090 \u2014 the '
            'School Accountant records/views the ledger; receipt capture is a '
            'Principal initiate-payment flow (PRS \u00a715.3).',
            style: TextStyle(fontSize: M3Type.small),
          ),
        ),
        const SizedBox(height: 14),
        PrButton(
          'Record receipt',
          icon: Icons.payments_outlined,
          onTap: () => onBlocked(
            'Record receipt',
            'Offline receipt capture has no client-scoped endpoint; payment '
            'success is gateway-webhook-only per C87/BR-090. The ledger '
            'updates when the gateway confirms the payment.',
          ),
        ),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [Text(k, style: TextStyle(fontSize: M3Type.body)), Text(v, style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600))],
      ),
    );
  }
}

/// Payments / receipts — derived from the live invoice ledger.
class AccountantPaymentsScreen extends StatelessWidget {
  const AccountantPaymentsScreen({
    super.key,
    required this.ledger,
    required this.onBlocked,
  });

  final AccountantLedger ledger;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final rows = ledger.hasRows ? ledger.rows : const <Map<String, dynamic>>[];
    final receipts = rows.where((i) => AData.invPaid(i) > 0).toList();
    final collected = rows.isEmpty ? null : AData.collected(rows);
    final outstanding = rows.isEmpty ? null : AData.outstanding(rows);
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        KpiRow(
          tiles: [
            KpiTile(
                number: collected == null ? '\u2014' : '\u20b9${AData.inr(collected)}',
                label: 'Collected'),
            KpiTile(
                number: ledger.hasRows ? '${receipts.length}' : '\u2014',
                label: 'Receipts'),
            KpiTile(
                number: outstanding == null ? '\u2014' : '\u20b9${AData.inr(outstanding)}',
                label: 'Outstanding'),
          ],
        ),
        const SizedBox(height: 16),
        SectionHead('Receipts'),
        const SizedBox(height: 4),
        AccountantLedgerSection(
          ledger: ledger,
          emptyTitle: 'No receipts',
          emptySub: 'No payments received on record for this period.',
          content: (context) => SectionCard(
            children: [
              for (final r in receipts)
                M3ListItem(
                  title: AData.invNo(r),
                  subtitle: '${AData.invKind(r)} \u00b7 paid \u20b9${AData.inr(AData.invPaid(r))}',
                  icon: Icons.payments_outlined,
                ),
              if (receipts.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text('No receipts on record.',
                      style: TextStyle(fontSize: M3Type.body)),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        PrButton(
          'Record receipt',
          icon: Icons.add_circle_outline,
          onTap: () => onBlocked(
            'Record receipt',
            'Offline receipt capture has no client-scoped endpoint; payment '
            'success is gateway-webhook-only per C87/BR-090.',
          ),
        ),
      ],
    );
  }
}

/// Settlements — honest-blocked (vendor/platform finance, C83/C85/C77).
class AccountantSettlementScreen extends StatelessWidget {
  const AccountantSettlementScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) => _BlockedFinance(
        title: 'Settlements',
        icon: Icons.account_balance_outlined,
        onBlocked: onBlocked,
        sampleBody: Column(
          children: [
            for (final s in AData.settlements)
              M3ListItem(
                title: '${s['party']}',
                subtitle:
                    '${s['id']} \u00b7 \u20b9${AData.inr((s['net'] as num).toInt())}',
                icon: Icons.account_balance_outlined,
                trailing: StatusChip('${s['status']}',
                    tone: '${s['status']}' == 'Settled'
                        ? PillTone.ok
                        : PillTone.warn),
              ),
          ],
        ),
      );
}

/// Expenses — honest-blocked (vendor C83 expenses, not school-side).
class AccountantExpensesScreen extends StatelessWidget {
  const AccountantExpensesScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) => _BlockedFinance(
        title: 'Expenses',
        icon: Icons.receipt_outlined,
        onBlocked: onBlocked,
        sampleBody: Column(
          children: [
            for (final e in AData.expenses)
              M3ListItem(
                title: '${e['category']}',
                subtitle:
                    '${e['date']} \u00b7 \u20b9${AData.inr((e['amount'] as num).toInt())}',
                icon: Icons.receipt_outlined,
              ),
          ],
        ),
      );
}

/// Periods — honest-blocked (platform periods C85, vendor close C84).
class AccountantPeriodsScreen extends StatelessWidget {
  const AccountantPeriodsScreen({
    super.key,
    required this.onBlocked,
    this.onOpenReconcile,
  });
  final void Function(String, String) onBlocked;
  final VoidCallback? onOpenReconcile;

  @override
  Widget build(BuildContext context) => _BlockedFinance(
        title: 'Periods',
        icon: Icons.calendar_month_outlined,
        onBlocked: onBlocked,
        sampleBody: Column(
          children: [
            for (final p in AData.periods)
              M3ListItem(
                title: '${p['label']}',
                subtitle: '\u20b9${AData.inr((p['revenue'] as num).toInt())}',
                icon: Icons.calendar_month_outlined,
                trailing: StatusChip('${p['status']}',
                    tone: '${p['status']}' == 'Open'
                        ? PillTone.warn
                        : PillTone.ok),
                onTap: onOpenReconcile,
              ),
          ],
        ),
      );
}

/// Reconcile — honest-blocked (vendor/platform reconcile, C84).
class AccountantReconcileScreen extends StatelessWidget {
  const AccountantReconcileScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) => _BlockedFinance(
        title: 'Reconcile',
        icon: Icons.fact_check_outlined,
        onBlocked: onBlocked,
        sampleBody: M3ListItem(
          title: 'Nov 2026',
          subtitle: 'Open period \u00b7 reconciliation is vendor/platform (C84)',
          icon: Icons.fact_check_outlined,
        ),
      );
}

/// Profit & Loss — honest-blocked (vendor profit split C83, not school-side).
class AccountantProfitScreen extends StatelessWidget {
  const AccountantProfitScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) => _BlockedFinance(
        title: 'Profit & Loss',
        icon: Icons.trending_up,
        onBlocked: onBlocked,
        sampleBody: Column(
          children: [
            for (final p in AData.periods.take(1))
              M3ListItem(
                title: '${p['label']} \u00b7 P&L',
                subtitle:
                    'revenue \u20b9${AData.inr((p['revenue'] as num).toInt())}',
                icon: Icons.trending_up,
              ),
          ],
        ),
      );
}

/// Tasks — sample (staff-task assignment is not a backend-scoped read here).
class AccountantTasksScreen extends StatelessWidget {
  const AccountantTasksScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        SectionCard(
          children: [
            M3ListItem(
              title: 'Verify Nov billing ledger',
              subtitle: 'Invoices \u00b7 due 30 Nov',
              icon: Icons.fact_check_outlined,
              trailing: StatusChip('Pending', tone: PillTone.warn),
            ),
            M3ListItem(
              title: 'Reconcile Oct collections',
              subtitle: 'Payments \u00b7 due 15 Nov',
              icon: Icons.payments_outlined,
              trailing: StatusChip('Done', tone: PillTone.ok),
            ),
          ],
        ),
      ],
    );
  }
}

/// Notices — sample (school announcements are principal-authored; a staff-level
/// read is not a client-scoped accountant endpoint here).
class AccountantNoticesScreen extends StatelessWidget {
  const AccountantNoticesScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        SectionCard(
          children: [
            M3ListItem(
              title: 'Fee payment window closes 30 Nov',
              subtitle: 'Finance office \u00b7 2 days ago',
              icon: Icons.campaign_outlined,
            ),
            M3ListItem(
              title: 'GST invoice numbering updated',
              subtitle: 'Finance office \u00b7 5 days ago',
              icon: Icons.campaign_outlined,
            ),
          ],
        ),
      ],
    );
  }
}

/// Notifications — sample.
class AccountantNotificationsScreen extends StatelessWidget {
  const AccountantNotificationsScreen({super.key, required this.onBlocked});
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        SectionCard(
          children: [
            M3ListItem(
              title: 'RCP-77891 confirmed',
              subtitle: '\u20b92,500 receipt \u00b7 just now',
              icon: Icons.notifications_outlined,
            ),
            M3ListItem(
              title: 'Period Oct 2026 closed',
              subtitle: 'Finance \u00b7 1 day ago',
              icon: Icons.notifications_outlined,
            ),
          ],
        ),
      ],
    );
  }
}

/// Profile — accountant identity (C28 honest note) + self-service
/// password change (POST /auth/change-password, C61/§13.5).
class AccountantProfileScreen extends StatefulWidget {
  const AccountantProfileScreen({
    super.key,
    required this.api,
    required this.onBlocked,
  });
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<AccountantProfileScreen> createState() => _AccountantProfileScreenState();
}

class _AccountantProfileScreenState extends State<AccountantProfileScreen> {
  Future<void> _changePassword() async {
    final err = await showDialog<String>(
      context: context,
      builder: (_) => _ChangePasswordDialog(api: widget.api),
    );
    // A `null` result means the dialog was cancelled; the server's verdict
    // (success or failure) is surfaced by the dialog itself before it pops.
    if (err != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Password updated')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        SectionCard(
          children: [
            M3ListItem(
              title: AData.name,
              subtitle: AData.designation,
              icon: Icons.badge_outlined,
            ),
            M3ListItem(
              title: AData.department,
              subtitle: 'Department',
              icon: Icons.business_outlined,
            ),
            M3ListItem(
              title: AData.email,
              subtitle: 'Email',
              icon: Icons.mail_outline,
            ),
            M3ListItem(
              title: AData.mobile,
              subtitle: 'Mobile',
              icon: Icons.phone_outlined,
            ),
            M3ListItem(
              title: 'Change password',
              subtitle: 'Verify current, set a new one',
              icon: Icons.lock_reset_outlined,
              onTap: _changePassword,
            ),
          ],
        ),
        const SizedBox(height: 14),
        PrBanner(
          icon: Icons.shield_outlined,
          child: Text(
            'C28: the School Accountant sees school-side billing only \u2014 '
            'never vendor margins, and never other staff finance.',
            style: TextStyle(fontSize: M3Type.small),
          ),
        ),
      ],
    );
  }
}

/// Change-password dialog (prototype D-021 `A_openChangePassword`): verify the
/// current password server-side, then set a new one (min 10 characters). On
/// success it pops and hands `''` back to the screen (which shows the
/// confirmation SnackBar); on failure it stays open and shows the server's
/// error message — never a fabricated success.
class _ChangePasswordDialog extends StatefulWidget {
  const _ChangePasswordDialog({required this.api});
  final Api api;

  @override
  State<_ChangePasswordDialog> createState() => _ChangePasswordDialogState();
}

class _ChangePasswordDialogState extends State<_ChangePasswordDialog> {
  final _curCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confCtrl = TextEditingController();
  String? _curErr;
  String? _newErr;
  String? _confErr;
  String? _apiErr;
  bool _busy = false;

  @override
  void dispose() {
    _curCtrl.dispose();
    _newCtrl.dispose();
    _confCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final cur = _curCtrl.text;
    final nw = _newCtrl.text;
    final cf = _confCtrl.text;
    setState(() {
      _curErr = cur.isEmpty ? 'Enter your current password' : null;
      _newErr =
          nw.length < 10 ? 'New password must be at least 10 characters' : null;
      _confErr = cf != nw ? 'Passwords do not match' : null;
      _apiErr = null;
    });
    if (_curErr != null || _newErr != null || _confErr != null) return;
    setState(() => _busy = true);
    final err = await widget.api.changePassword(cur, nw);
    if (!mounted) return;
    if (err == null) {
      Navigator.of(context).pop('');
      return;
    }
    setState(() {
      _busy = false;
      _apiErr = err;
    });
  }

  InputDecoration _dec(String label, String hint) => InputDecoration(
        labelText: label,
        hintText: hint,
        border: const OutlineInputBorder(),
      );

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Change password'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Verify your current password, then set a new one (min 10 characters).',
              style: TextStyle(fontSize: M3Type.small),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _curCtrl,
              obscureText: true,
              decoration: _dec('Current password', '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'),
            ),
            if (_curErr != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(_curErr!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: Theme.of(context).colorScheme.error)),
              ),
            const SizedBox(height: 8),
            TextField(
              controller: _newCtrl,
              obscureText: true,
              decoration: _dec('New password', 'Min 10 characters'),
            ),
            if (_newErr != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(_newErr!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: Theme.of(context).colorScheme.error)),
              ),
            const SizedBox(height: 8),
            TextField(
              controller: _confCtrl,
              obscureText: true,
              decoration: _dec('Confirm new password', 'Re-enter new password'),
            ),
            if (_confErr != null)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(_confErr!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: Theme.of(context).colorScheme.error)),
              ),
            if (_apiErr != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(_apiErr!,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: Theme.of(context).colorScheme.error)),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        Padding(
          padding: EdgeInsets.only(
              bottom: MediaQuery.of(context).padding.bottom),
          child: FilledButton(
            onPressed: _busy ? null : _submit,
            child: const Text('Update password'),
          ),
        ),
      ],
    );
  }
}

/// More sheet entries (finance nav + profile/notifications).
class AccountantMoreScreen extends StatelessWidget {
  const AccountantMoreScreen({
    super.key,
    required this.onOpen,
    required this.onBlocked,
    required this.onSignOut,
  });

  final void Function(String) onOpen;
  final void Function(String, String) onBlocked;
  final Future<void> Function() onSignOut;

  @override
  Widget build(BuildContext context) {
    final tiles = <(String, String, IconData, VoidCallback)>[
      ('invoices', 'Invoices', Icons.receipt_long_outlined, () => onOpen('invoices')),
      ('payments', 'Payments', Icons.payments_outlined, () => onOpen('payments')),
      ('settlement', 'Settlements', Icons.account_balance_outlined,
          () => onOpen('settlement')),
      ('expenses', 'Expenses', Icons.receipt_outlined, () => onOpen('expenses')),
      ('periods', 'Periods', Icons.calendar_month_outlined, () => onOpen('periods')),
      ('profit', 'Profit & Loss', Icons.trending_up, () => onOpen('profit')),
    ];
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        SectionHead('Finance'),
        const SizedBox(height: 4),
        SectionCard(
          children: [
            for (final (_, label, icon, cb) in tiles)
              M3ListItem(
                title: label,
                subtitle: 'Finance \u00b7 school billing',
                icon: icon,
                onTap: cb,
              ),
          ],
        ),
        const SizedBox(height: 14),
        SectionCard(
          children: [
            M3ListItem(
              title: 'Profile',
              subtitle: AData.name,
              icon: Icons.person_outline,
              onTap: () => onOpen('profile'),
            ),
            M3ListItem(
              title: 'Notifications',
              subtitle: 'Updates & alerts',
              icon: Icons.notifications_outlined,
              onTap: () => onOpen('notifications'),
            ),
            M3ListItem(
              title: 'Sign out',
              subtitle: 'End this session',
              icon: Icons.logout,
              onTap: () => onSignOut(),
            ),
          ],
        ),
      ],
    );
  }
}
