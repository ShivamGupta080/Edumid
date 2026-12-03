import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DocsWalletService } from './docs-wallet.service';

/**
 * Financial Documents + Refunds + Client Wallet specs (C81/C70/C76) — mock the pg
 * pool and assert on the SQL + params the service issues (same style as
 * attendance/commission/reprint .spec.ts). No real student data; every fixture is
 * synthetic.
 */
describe('DocsWalletService', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  /** A pool mock whose responses are driven by per-test SQL handlers. */
  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls };
  }

  const superAdmin = { sub: 'user-sa', role: 'super_admin', vendor: null, client: null };
  const mainVendor = { sub: 'user-v1', role: 'vendor_admin', vendor: 'vendor-1', client: null };
  const subVendor = { sub: 'user-v2', role: 'vendor_admin', vendor: 'vendor-2', client: null };
  const accountant = { sub: 'user-acct', role: 'accountant', vendor: null, client: null };

  /**
   * Standard wiring for the client the tests act on:
   *  • clients lookup (resolveClient) — client-1 owned by the given owner.
   *  • vendors lookup (vendorKind / creditAvailable) — kind + parent.
   */
  function clientHandlers(opts: { owner?: string; kind?: string; parent?: string | null } = {}) {
    const owner = opts.owner ?? 'vendor-1';
    const kind = opts.kind ?? 'main_vendor';
    const parent = opts.parent ?? null;
    return [
      // resolveClient / requestRefund invoice client — clients table (NOT the JOIN variant)
      (sql: string) =>
        sql.includes('FROM clients c') && !sql.includes('JOIN vendors') && sql.includes('WHERE c.id = $1')
          ? { rows: [{ id: 'client-1', name: 'Sunrise School', owner_vendor_id: owner, servicing_vendor_id: owner }] }
          : undefined,
      // creditAvailable join: clients ⋈ vendors → returns kind + parent for the limit resolution
      (sql: string) =>
        sql.includes('FROM clients c JOIN vendors v') && sql.includes('WHERE c.id = $1')
          ? { rows: [{ owner_vendor_id: owner, kind, parent_vendor_id: parent }] }
          : undefined,
      // vendors lookup (vendorKind) — kind + parent
      (sql: string) =>
        sql.includes('FROM vendors') && sql.includes('WHERE id = $1') && !sql.includes('JOIN clients')
          ? { rows: [{ kind, parent_vendor_id: parent }] }
          : undefined,
    ] as Handler[];
  }

  /** nextDocNo count query (per vendor+type sequence). Returns the given count. */
  function docCountHandler(countByType: Record<string, number>) {
    return (sql: string, params: any[]) =>
      sql.includes('COUNT(*)::int AS n FROM financial_documents')
        ? { rows: [{ n: countByType[params[1]] ?? 0 }] }
        : undefined;
  }

  /** INSERT INTO financial_documents — echoes the params so assertions read them. */
  function docInsertHandler(inserted: any[]) {
    return (sql: string, params: any[]) => {
      if (sql.includes('INSERT INTO financial_documents') && !sql.includes('_events')) {
        // credit_note uses a literal-typed VALUES layout ($1..$10 with 'credit_note',
        // NULL customer_gstin, 0 gst, 'INR', 'issued' as literals); the other five
        // document types use the generic layout ($1..$14,'issued',$15). Branch so
        // the echoed row's type/references map onto the right params.
        let row: any;
        if (sql.includes("'credit_note'")) {
          row = {
            id: `doc-${inserted.length + 1}`,
            client_id: params[0], vendor_id: params[1], type: 'credit_note', doc_no: params[2],
            issue_date: params[3], legal_issuer_name: params[4], legal_issuer_gstin: params[5],
            customer_name: params[6], customer_gstin: null,
            amount_excl_gst: params[7], gst_amount: 0, total_amount: params[7],
            currency: 'INR', references_document_id: params[8], status: 'issued', created_by: params[9],
            created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
          };
        } else {
          row = {
            id: `doc-${inserted.length + 1}`,
            client_id: params[0], vendor_id: params[1], type: params[2], doc_no: params[3],
            issue_date: params[4], legal_issuer_name: params[5], legal_issuer_gstin: params[6],
            customer_name: params[7], customer_gstin: params[8],
            amount_excl_gst: params[9], gst_amount: params[10], total_amount: params[11],
            currency: params[12], references_document_id: params[13], status: 'issued', created_by: params[14],
            created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
          };
        }
        inserted.push(row);
        return { rows: [row] };
      }
      return undefined;
    };
  }

  /** INSERT INTO financial_document_events — no-op (history append). */
  const eventHandler = (sql: string) =>
    sql.includes('INSERT INTO financial_document_events') ? { rows: [] } : undefined;

  /** balanceOf — sum of credits minus debits for the client. */
  function balanceHandler(balance: number) {
    return (sql: string) =>
      sql.includes('FROM wallet_ledgers') && sql.includes('SUM(CASE WHEN direction')
        ? { rows: [{ bal: String(balance) }] }
        : undefined;
  }

  // ── C81: six document types, unique numbered ──

  it('issues all six C81 types, each with a unique doc_no', async () => {
    const inserted: any[] = [];
    const countByType: Record<string, number> = {};
    const handlers: Handler[] = [
      ...clientHandlers({ owner: 'vendor-1', kind: 'main_vendor' }),
      (sql: string, params: any[]) => {
        if (sql.includes('COUNT(*)::int AS n FROM financial_documents')) {
          countByType[params[1]] = (countByType[params[1]] ?? 0) + 1;
          return { rows: [{ n: countByType[params[1]] - 1 }] };
        }
        return undefined;
      },
      // reference-document lookup for the credit_note (an existing tax invoice, C81)
      (sql: string) =>
        sql.includes('FROM financial_documents WHERE id = $1') && sql.includes('deleted_at IS NULL')
          ? { rows: [{ id: 'doc-tax-1', type: 'tax_invoice' }] }
          : undefined,
      docInsertHandler(inserted),
      eventHandler,
    ];
    const pool = mockPool(handlers);
    const svc = new DocsWalletService(pool as any);

    const nonTax: any[] = ['quotation', 'proforma', 'payment_receipt', 'credit_note', 'payment_link'];
    for (const t of nonTax) {
      await svc.issueDocument(mainVendor, {
        type: t,
        client_id: 'client-1',
        legal_issuer_name: 'Vendor One Pvt Ltd',
        legal_issuer_gstin: '27AAAPV1234F1Z5',
        customer_name: 'Sunrise School',
        amount_excl_gst: 1000,
        gst_amount: 180,
        references_document_id: t === 'credit_note' ? 'doc-tax-1' : undefined,
      });
    }
    // The SIXTH type (tax_invoice) is issued only via the dedicated path (C81).
    await svc.issueTaxInvoice(mainVendor, {
      type: 'tax_invoice',
      client_id: 'client-1',
      legal_issuer_name: 'Vendor One Pvt Ltd',
      legal_issuer_gstin: '27AAAPV1234F1Z5',
      customer_name: 'Sunrise School',
      amount_excl_gst: 1000,
      gst_amount: 180,
      seller_of_record: true,
    });

    // All six inserted, each with a UNIQUE doc_no (C81).
    expect(inserted.length).toBe(6);
    const docNos = inserted.map((r) => r.doc_no);
    expect(new Set(docNos).size).toBe(6);
    expect(new Set(inserted.map((r) => r.type)).size).toBe(6); // all six types present
    // The tax-invoice reference was honoured for the credit note (C81).
    const creditNote = inserted.find((r) => r.type === 'credit_note')!;
    expect(creditNote.references_document_id).toBe('doc-tax-1');
    // Every document named its legal issuer + customer (C81).
    for (const r of inserted) {
      expect(r.legal_issuer_name).toBeTruthy();
      expect(r.customer_name).toBeTruthy();
      expect(r.issue_date).toBeTruthy();
    }
  });

  it('rejects a tax_invoice through the general issue path (C81: no substitute)', async () => {
    const pool = mockPool([...clientHandlers()] as Handler[]);
    const svc = new DocsWalletService(pool as any);
    await expect(
      svc.issueDocument(mainVendor, {
        type: 'tax_invoice',
        client_id: 'client-1',
        legal_issuer_name: 'Vendor One Pvt Ltd',
        customer_name: 'Sunrise School',
        amount_excl_gst: 1000,
      }),
    ).rejects.toThrow(BadRequestException);
    // No document row was ever inserted.
    expect(pool.calls.some((c) => c.sql.includes('INSERT INTO financial_documents') && !c.sql.includes('_events'))).toBe(false);
  });

  it('issues a tax_invoice only via the seller-of-record path, requiring a GSTIN (C78/C81/C86)', async () => {
    const inserted: any[] = [];
    const handlers: Handler[] = [
      ...clientHandlers(),
      docCountHandler({ tax_invoice: 0 }),
      docInsertHandler(inserted),
      eventHandler,
    ];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    // Missing seller_of_record attestation → rejected.
    await expect(
      svc.issueTaxInvoice(mainVendor, {
        type: 'tax_invoice',
        client_id: 'client-1',
        legal_issuer_name: 'Vendor One Pvt Ltd',
        customer_name: 'Sunrise School',
        amount_excl_gst: 1000,
      } as any),
    ).rejects.toThrow(BadRequestException);
    // With attestation + GSTIN → inserted as a tax_invoice, distinct from any receipt.
    const res = await svc.issueTaxInvoice(mainVendor, {
      type: 'tax_invoice',
      client_id: 'client-1',
      legal_issuer_name: 'Vendor One Pvt Ltd',
      legal_issuer_gstin: '27AAAPV1234F1Z5',
      customer_name: 'Sunrise School',
      amount_excl_gst: 1000,
      gst_amount: 180,
      seller_of_record: true,
    });
    expect(res.data.type).toBe('tax_invoice');
    expect(inserted[0].type).toBe('tax_invoice');
  });

  it('requires a credit_note to reference an existing TAX INVOICE document (C81)', async () => {
    const inserted: any[] = [];
    const handlers: Handler[] = [
      ...clientHandlers(),
      // reference document lookup — a tax_invoice for the valid case
      (sql: string) =>
        sql.includes('FROM financial_documents WHERE id = $1')
          ? { rows: [{ id: 'doc-tax-1', type: 'tax_invoice' }] }
          : undefined,
      docCountHandler({ credit_note: 0 }),
      docInsertHandler(inserted),
      eventHandler,
    ];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    // Missing reference → rejected (C81).
    await expect(
      svc.issueDocument(mainVendor, {
        type: 'credit_note',
        client_id: 'client-1',
        legal_issuer_name: 'Vendor One Pvt Ltd',
        customer_name: 'Sunrise School',
        amount_excl_gst: 500,
      }),
    ).rejects.toThrow(BadRequestException);
    // With a reference to an existing invoice → accepted, reference recorded.
    const res = await svc.issueDocument(mainVendor, {
      type: 'credit_note',
      client_id: 'client-1',
      legal_issuer_name: 'Vendor One Pvt Ltd',
      customer_name: 'Sunrise School',
      amount_excl_gst: 500,
      references_document_id: 'doc-tax-1',
    });
    expect(res.data.references_document_id).toBe('doc-tax-1');
  });

  // ── C70: refund authority ──

  it('lets a Super Admin approve any amount (C70)', async () => {
    const handlers: Handler[] = [
      (sql: string) =>
        sql.includes('FROM refund_requests r') && sql.includes('JOIN clients c')
          ? { rows: [{ id: 'rr-1', client_id: 'client-1', invoice_id: 'inv-1', amount: '2000', reason: 'overpayment', status: 'pending', prepared_by: null, owner_vendor_id: 'vendor-1' }] }
          : undefined,
      (sql: string) =>
        sql.includes('UPDATE refund_requests') && sql.includes("SET status = 'approved'")
          ? { rows: [{ id: 'rr-1', client_id: 'client-1', invoice_id: 'inv-1', amount: '2000', reason: 'overpayment', status: 'approved', approved_by: 'user-sa', approved_amount: '2000' }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    const res = await svc.approveRefund(superAdmin, 'rr-1', { approved_amount: 2000 });
    expect(res.data.status).toBe('approved');
    expect(res.data.approved_by).toBe('user-sa');
  });

  it('binds a Main Vendor to its DIRECT clients within the Super Admin limit (C70)', async () => {
    const handlers: Handler[] = [
      // refund is owned by vendor-1 (the caller's direct client)
      (sql: string) =>
        sql.includes('FROM refund_requests r') && sql.includes('JOIN clients c')
          ? { rows: [{ id: 'rr-2', client_id: 'client-1', invoice_id: 'inv-1', amount: '1500', reason: 'overpayment', status: 'pending', prepared_by: null, owner_vendor_id: 'vendor-1' }] }
          : undefined,
      // platform refund cap (C70) = 1000
      (sql: string) =>
        sql.includes("scope = 'platform'") && sql.includes('max_refund_limit')
          ? { rows: [{ max_refund_limit: '1000' }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    // Above the Super Admin limit → forbidden (C70).
    await expect(svc.approveRefund(mainVendor, 'rr-2', { approved_amount: 1500 })).rejects.toThrow(ForbiddenException);
  });

  it('blocks an Accountant from approving a refund they prepared (C70)', async () => {
    const handlers: Handler[] = [
      (sql: string) =>
        sql.includes('FROM refund_requests r') && sql.includes('JOIN clients c')
          ? { rows: [{ id: 'rr-3', client_id: 'client-1', invoice_id: 'inv-1', amount: '500', reason: 'duplicate_payment', status: 'pending', prepared_by: 'user-acct', owner_vendor_id: 'vendor-1' }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    // A Main Vendor calling approve on a request an Accountant prepared — the
    // preparer must never be the approver of the same request (C70).
    const acctMain = { sub: 'user-acct', role: 'vendor_admin', vendor: 'vendor-1', client: null };
    await expect(svc.approveRefund(acctMain, 'rr-3', {})).rejects.toThrow(ForbiddenException);
  });

  it('routes a Sub Vendor refund request to its Main Vendor (C70)', async () => {
    const handlers: Handler[] = [
      // invoice anchor
      (sql: string) =>
        sql.includes('FROM invoices') && sql.includes('WHERE i.id = $1')
          ? { rows: [{ id: 'inv-1', invoice_no: 'INV-1001', client_id: 'client-1', amount: '800', status: 'issued' }] }
          : undefined,
      ...clientHandlers({ owner: 'vendor-2', kind: 'sub_vendor', parent: 'vendor-1' }),
      // refund insert — echoes the routed request
      (sql: string, params: any[]) =>
        sql.includes('INSERT INTO refund_requests')
          ? { rows: [{ id: 'rr-4', client_id: params[0], invoice_id: params[1], requested_by: params[3], amount: params[4], reason: params[5], status: 'pending' }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    const res = await svc.requestRefund(subVendor, {
      client_id: 'client-1',
      invoice_id: 'inv-1',
      amount: 200,
      reason: 'defective_service',
    });
    expect(res.routed_to_main_vendor).toBe(true);
    expect(res.data.requested_by).toBe('user-v2');
  });

  it('never marks an ONLINE refund processed without gateway verification (C70/C87)', async () => {
    const handlers: Handler[] = [
      (sql: string) =>
        sql.includes('FROM refund_requests r') && sql.includes('JOIN clients c')
          ? { rows: [{ id: 'rr-5', client_id: 'client-1', invoice_id: 'inv-1', amount: '500', reason: 'overpayment', status: 'approved', approved_by: 'user-sa', approved_amount: '500', gateway_ref: null, gateway_verified: false, transaction_reference: 'RZP-ONLINE-1', owner_vendor_id: 'vendor-1', client_name: 'Sunrise School' }] }
          : undefined,
      (sql: string) =>
        sql.includes('FROM invoices') && sql.includes('WHERE i.id = $1')
          ? { rows: [{ id: 'inv-1', invoice_no: 'INV-1001', client_id: 'client-1' }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    // Online (has a gateway/transaction reference) but NOT gateway-verified → blocked.
    await expect(svc.processRefund(accountant, 'rr-5', {})).rejects.toThrow(BadRequestException);
  });

  it('processes a gateway-verified ONLINE refund and creates a credit_note referencing the invoice (C70/C81)', async () => {
    const inserted: any[] = [];
    const handlers: Handler[] = [
      (sql: string) =>
        sql.includes('FROM refund_requests r') && sql.includes('JOIN clients c')
          ? { rows: [{ id: 'rr-6', client_id: 'client-1', invoice_id: 'inv-1', amount: '500', reason: 'overpayment', status: 'approved', approved_by: 'user-sa', approved_amount: '500', gateway_ref: null, gateway_verified: false, transaction_reference: 'RZP-ONLINE-1', owner_vendor_id: 'vendor-1', client_name: 'Sunrise School' }] }
          : undefined,
      (sql: string) =>
        sql.includes('FROM invoices') && sql.includes('WHERE i.id = $1')
          ? { rows: [{ id: 'inv-1', invoice_no: 'INV-1001', client_id: 'client-1' }] }
          : undefined,
      docCountHandler({ credit_note: 0 }),
      docInsertHandler(inserted),
      eventHandler,
      balanceHandler(0),
      // wallet credit insert (C76 refund entry)
      (sql: string, params: any[]) =>
        sql.includes('INSERT INTO wallet_ledgers') && sql.includes("'credit'")
          ? { rows: [{ id: 'wl-1', client_id: params[0], vendor_id: params[1], direction: 'credit', source: params[2], amount: params[3], transaction_reference: params[4], verification_status: params[5], running_balance: params[6], created_at: new Date().toISOString() }] }
          : undefined,
      (sql: string) =>
        sql.includes('UPDATE refund_requests') && sql.includes("SET status = 'processed'")
          ? { rows: [{ id: 'rr-6', client_id: 'client-1', invoice_id: 'inv-1', amount: '500', reason: 'overpayment', status: 'processed', approved_by: 'user-sa', prepared_by: 'user-acct', gateway_verified: true, document_id: 'doc-1' }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    const res = await svc.processRefund(accountant, 'rr-6', { gateway_verified: true, gateway_ref: 'RZP-REF-123' });
    expect(res.data.status).toBe('processed');
    // The refund created a credit_note document referencing the original invoice (C70/C81).
    const cn = inserted.find((r) => r.type === 'credit_note')!;
    expect(cn).toBeTruthy();
    expect(cn.references_document_id).toBe('inv-1');
    expect(res.credit_note_document_id).toBe(cn.id);
  });

  it('rejects a CLIENT-scoped actor even when carrying a refund-processor role (SECURITY — cross-tenant refund)', async () => {
    // The review-critical hole: a school-side (client-scoped) user seeded with
    // the C70 vendor `accountant` role used to pass processRefund's role-only
    // gate with NO scope check. The client guard must reject it regardless.
    const clientScopedAccountant = { sub: 'user-cl', role: 'accountant', vendor: null, client: 'client-1' };
    const handlers: Handler[] = [
      (sql: string) =>
        sql.includes('FROM refund_requests r') && sql.includes('JOIN clients c')
          ? { rows: [{ id: 'rr-7', client_id: 'client-1', invoice_id: 'inv-1', amount: '500', reason: 'overpayment', status: 'approved', approved_by: 'user-sa', approved_amount: '500', gateway_ref: null, gateway_verified: true, transaction_reference: null, owner_vendor_id: 'vendor-1', client_name: 'Sunrise School' }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    await expect(svc.processRefund(clientScopedAccountant, 'rr-7', { gateway_verified: true }))
      .rejects.toThrow(ForbiddenException);
    // A school-side user carrying the actual school role is rejected too (not a
    // refund-processor role at all).
    const schoolAccountant = { sub: 'user-cl2', role: 'school_accountant', vendor: null, client: 'client-1' };
    await expect(svc.processRefund(schoolAccountant, 'rr-7', { gateway_verified: true }))
      .rejects.toThrow(ForbiddenException);
  });

  // ── C76: wallet ledger + production gate ──

  it('blocks an order above balance + permitted credit from production (C76)', async () => {
    const handlers: Handler[] = [
      ...clientHandlers({ owner: 'vendor-1', kind: 'main_vendor' }),
      // balance = 1000 (client-1)
      balanceHandler(1000),
      // creditAvailable: vendor-1 (main) → its own vendor credit_limit 500 (capped by platform 5000)
      (sql: string) =>
        sql.includes("FROM wallet_policies") && sql.includes("scope = 'vendor'") && sql.includes('vendor_id = $1')
          ? { rows: [{ credit: '500' }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    const res = await svc.checkWallet(mainVendor, { client_id: 'client-1', amount: 1600 });
    expect(res.data.balance).toBe(1000);
    expect(res.data.credit_available).toBe(500);
    // 1600 > 1000 + 500 → BLOCKED (C76).
    expect(res.data.allowed).toBe(false);
    // Within balance + credit → allowed.
    const ok = await svc.checkWallet(mainVendor, { client_id: 'client-1', amount: 1400 });
    expect(ok.data.allowed).toBe(true);
  });

  it('keeps the wallet ledger append-only with a correct running balance (C76)', async () => {
    let balance = 0;
    const inserted: any[] = [];
    const handlers: Handler[] = [
      ...clientHandlers({ owner: 'vendor-1', kind: 'main_vendor' }),
      (sql: string) =>
        sql.includes('FROM wallet_ledgers') && sql.includes('SUM(CASE WHEN direction')
          ? { rows: [{ bal: String(balance) }] }
          : undefined,
      (sql: string, params: any[]) =>
        sql.includes('INSERT INTO wallet_ledgers')
          ? (() => {
              const dir = sql.includes("'debit'") ? 'debit' : 'credit'; // direction is a SQL literal
              const amt = Number(params[3]); // amount = $4
              balance = dir === 'credit' ? balance + amt : balance - amt;
              const row = { id: `wl-${inserted.length + 1}`, client_id: params[0], vendor_id: params[1], direction: dir, source: params[2], amount: String(amt), transaction_reference: params[4], verification_status: params[5], running_balance: String(balance), created_by: params[7], created_at: new Date().toISOString() };
              inserted.push(row);
              return { rows: [row] };
            })()
          : undefined,
    ] as Handler[];
    const pool = mockPool(handlers);
    const svc = new DocsWalletService(pool as any);
    const top = await svc.walletTopup(mainVendor, {
      client_id: 'client-1',
      source: 'advance',
      amount: 500,
      transaction_reference: 'ADV-1001',
    });
    expect(top.data.running_balance).toBe(500);
    // C76 deduction for an approved order within the balance → balance 300.
    const ded = await svc.walletDeduct(mainVendor, {
      client_id: 'client-1',
      source: 'order_deduction',
      amount: 200,
      transaction_reference: 'ORD-1001',
    });
    expect(ded.data.running_balance).toBe(300);
    // A deduction ABOVE the balance is rejected (C76 production gate).
    await expect(
      svc.walletDeduct(mainVendor, {
        client_id: 'client-1',
        source: 'order_deduction',
        amount: 400,
        transaction_reference: 'ORD-1002',
      }),
    ).rejects.toThrow(BadRequestException);
    // The ledger only ever records credit/debit entries (append-only, no UPDATE/DELETE).
    expect(pool.calls.some((c) => c.sql.includes('UPDATE wallet_ledgers'))).toBe(false);
    expect(pool.calls.some((c) => c.sql.includes('DELETE FROM wallet_ledgers'))).toBe(false);
  });

  it('records an online top-up as pending until gateway-verified (C76/C87)', async () => {
    const handlers: Handler[] = [
      ...clientHandlers(),
      (sql: string) =>
        sql.includes('FROM wallet_ledgers') && sql.includes('SUM(CASE WHEN direction')
          ? { rows: [{ bal: '0' }] }
          : undefined,
      (sql: string, params: any[]) =>
        sql.includes('INSERT INTO wallet_ledgers')
          ? { rows: [{ id: 'wl-online', client_id: params[0], vendor_id: params[1], direction: 'credit', source: params[2], amount: params[3], transaction_reference: params[4], verification_status: params[5], running_balance: params[6], created_at: new Date().toISOString() }] }
          : undefined,
    ] as Handler[];
    const svc = new DocsWalletService(mockPool(handlers) as any);
    const res = await svc.walletTopup(mainVendor, {
      client_id: 'client-1',
      source: 'online_payment',
      amount: 1000,
      transaction_reference: 'RZP-ONLINE-9',
    });
    expect(res.data.verification_status).toBe('pending');
  });
});
