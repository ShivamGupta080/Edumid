import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DesignService } from './design.service';

/**
 * Design module specs (designer-scoped access + change-request workflow).
 * Mock the pg pool and assert on the SQL + params the service issues (same style as
 * the corrections / reprint / commission specs) — NO live DB, no HTTP.
 *
 * Coverage (task: designer READ access + change-request workflow, tenant-isolated C22):
 *  • listDesigns — a DESIGNER (vendor claim, no client) reads the shared global library
 *    plus its vendor's client designs; a CLIENT caller still sees only its own client +
 *    globals (never another school's); honest empty when no rows.
 *  • listBatches / listChangeRequests — vendor-isolated via the
 *    proof → instance → project → school → vendor chain; a designer sees only ITS
 *    vendor's rows, never cross-campus.
 *  • raiseChange — proof resolved THROUGH the vendor filter; a foreign (cross-vendor)
 *    design → 404 (empty-not-leak, never fabricated).
 *  • decideChange — approve/reject vendor-scoped; a foreign change id → 404; approve
 *    creates a new proof revision; invalid decision → 400.
 *  • publishRevision / createBatch / releaseBatch — vendor-isolated; a foreign id → 404;
 *    printing an unlocked proof → 403.
 */

describe('DesignService (designer scope + tenant isolation)', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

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

  // Designer: VENDOR-scoped (migration 0032) — carries a vendor claim, NO client claim.
  const designer = { sub: 'user-d', role: 'designer', vendor: 'vendor-1', client: null };
  // A foreign-vendor designer (used to prove empty-not-leak).
  const otherVendorDesigner = { sub: 'user-d2', role: 'designer', vendor: 'vendor-OTHER', client: null };
  // Client (school) caller — for the client-path regression test.
  const schoolAdmin = { sub: 'user-sa', role: 'school_admin', vendor: 'vendor-1', client: 'client-1' };
  const platform = { sub: 'user-pa', role: 'super_admin', vendor: null, client: null };

  // Valid-UUID id consts for the guard-bearing service-call args (D-29 realignment).
  // The guards reject NON-UUID ids, so every path/body id the tests pass must be a
  // real UUID shape; the mock handlers match on SQL fragments, not id values, so the
  // mock-RETURNED row ids below ('tpl-1' etc.) are untouched (they are not guard inputs).
  const TPL_UUID = '11111111-1111-1111-1111-111111111111';
  const TPL_FOREIGN_UUID = '22222222-2222-2222-2222-222222222222';
  const CR_UUID = '33333333-3333-3333-3333-333333333333';
  const CR_FOREIGN_UUID = '44444444-4444-4444-4444-444444444444';
  const PROOF_UUID = '55555555-5555-5555-5555-555555555555';
  const PROOF_FOREIGN_UUID = '66666666-6666-6666-6666-666666666666';
  const BATCH_UUID = '77777777-7777-7777-7777-777777777777';
  const BATCH_FOREIGN_UUID = '88888888-8888-8888-8888-888888888888';

  const VENDOR_FILTER = /owner_vendor_id = \$\d+ OR [\w.]*servicing_vendor_id = \$\d+/;

  // ---- handlers ----

  /** A master design row (listDesigns). */
  function designListHandler(rows: any[] = []): Handler {
    return (sql) =>
      sql.includes('FROM templates t') && sql.includes('JOIN LATERAL') ? { rows } : undefined;
  }

  /** A template for publishRevision (client-scoped of vendor-1). */
  function templateHandler(opts: { id?: string } = {}): Handler {
    return (sql) =>
      sql.includes('FROM templates t') && sql.includes('LEFT JOIN clients c') && sql.includes('WHERE t.id =')
        ? { rows: [{ id: opts.id ?? 'tpl-1' }] }
        : undefined;
  }

  /** nextRevision() + INSERT INTO template_versions (publishRevision). */
  function revisionHandlers(): Handler[] {
    return [
      (sql) => (sql.includes('COALESCE(MAX(version)') ? { rows: [{ next: 3 }] } : undefined),
      (sql, params) =>
        sql.includes('INTO template_versions') ? { rows: [{ version: params[1] }] } : undefined,
    ];
  }

  /** A proof for createBatch — status configurable, belongs to vendor-1. */
  function proofForBatchHandler(status: string): Handler {
    return (sql) =>
      sql.includes('FROM design_proof_revisions dpr') && sql.includes('JOIN clients c') && sql.includes('dpr.id = $1')
        ? { rows: [{ id: 'proof-1', status }] }
        : undefined;
  }

  /** A batch for releaseBatch — belongs to vendor-1. */
  function batchForReleaseHandler(opts: { found?: boolean } = {}): Handler {
    return (sql) =>
      sql.includes('FROM print_batches pb') && sql.includes('WHERE pb.id =')
        ? { rows: opts.found === false ? [] : [{ id: 'batch-1' }] }
        : undefined;
  }

  /** A proof for raiseChange — the latest proof of a design, for vendor-1. */
  function proofForRaiseHandler(opts: { found?: boolean } = {}): Handler {
    return (sql) =>
      sql.includes('FROM design_proof_revisions dpr') && sql.includes('template_id = $1') && sql.includes('ORDER BY dpr.revision DESC')
        ? { rows: opts.found === false ? [] : [{ id: 'proof-9' }] }
        : undefined;
  }

  /** A change request for decideChange — belongs to vendor-1. */
  function changeForDecideHandler(opts: { found?: boolean } = {}): Handler {
    return (sql) =>
      sql.includes('FROM change_requests cr') && sql.includes('WHERE cr.id =')
        ? { rows: opts.found === false ? [] : [{ id: 'cr-1', proof_id: 'proof-9', status: 'raised' }] }
        : undefined;
  }

  // ── listDesigns ──

  it('listDesigns for a DESIGNER (vendor claim, no client) filters by ITS vendor + shared globals', async () => {
    const pool = mockPool([designListHandler([{ id: 'tpl-1', name: 'Classic Blue', product_kind: 'id_card', client_id: 'client-1', version: 2, design_json: {} }])]);
    const svc = new DesignService(pool as any);
    const res = await svc.listDesigns(designer as any);
    expect(res.data).toHaveLength(1);
    expect(res.data[0].id).toBe('tpl-1');
    // ODR-3: listDesigns now resolves campusesFor(user) FIRST (a user_campuses query
    // for a client-null caller), so the designs query is no longer calls[0] — anchor
    // on the SQL fragment, never a positional index.
    const call = pool.calls.find((c) => c.sql.includes('FROM templates t') && c.sql.includes('JOIN LATERAL'))!;
    // vendor branch present (owner OR servicing) + scoped by vendor param
    expect(call.sql).toMatch(VENDOR_FILTER);
    expect(call.params[0]).toBe('vendor-1');
    // designer has NO client → client param null, so the client-only branch is not used
    expect(call.params[1]).toBeNull();
    // globals always visible
    expect(call.sql).toContain('t.client_id IS NULL');
  });

  it('listDesigns returns an HONEST empty list (no fabricated rows) when the vendor has none', async () => {
    const pool = mockPool([designListHandler([])]);
    const svc = new DesignService(pool as any);
    const res = await svc.listDesigns(designer as any);
    expect(res.data).toEqual([]);
    expect(res.data).toHaveLength(0);
  });

  it('listDesigns for a CLIENT (school) caller still sees only ITS client + globals (no regression)', async () => {
    const pool = mockPool([designListHandler([])]);
    const svc = new DesignService(pool as any);
    await svc.listDesigns(schoolAdmin as any);
    // ODR-3: listDesigns resolves campusesFor(user) FIRST (a user_campuses pre-query for a
    // non-super_admin), so pool.calls[0] is that pre-query, NOT the designs query. Anchor on
    // the designs call's SQL (the same re-anchoring run-66 applied to the other 3 assertions).
    const call = pool.calls.find((c: { sql: string }) => c.sql.includes('FROM templates'));
    expect(call).toBeDefined();
    expect(call!.params[1]).toBe('client-1'); // client scope stamped
    expect(call!.sql).toContain('t.client_id = $2'); // own client branch
    // client present → the "all clients of vendor" branch is suppressed (never widens a school's view)
    expect(call!.sql).toContain('$2::uuid IS NULL AND $1::uuid IS NOT NULL');
  });

  it('listDesigns for PLATFORM (no vendor, no client) sees only the shared global library — honest', async () => {
    const pool = mockPool([designListHandler([])]);
    const svc = new DesignService(pool as any);
    await svc.listDesigns(platform as any);
    const call = pool.calls[0];
    // platform has no vendor/client claim → both tenant params null → only globals match
    expect(call.params[0]).toBeNull();
    expect(call.params[1]).toBeNull();
    expect(call.sql).toContain('t.client_id IS NULL'); // global library still visible
    expect(call.sql).toMatch(VENDOR_FILTER); // vendor/client branches are claim-gated
  });

  // ── listBatches ──

  it('listBatches for a DESIGNER is vendor-isolated (proof→instance→school→vendor)', async () => {
    const pool = mockPool([() => ({ rows: [{ id: 'batch-1', batch_no: 'BATCH-1', status: 'created' }] })]);
    const svc = new DesignService(pool as any);
    const res = await svc.listBatches(designer as any);
    expect(res.data).toHaveLength(1);
    // ODR-3: campusesFor(user) issues a user_campuses query first — anchor on SQL, not index.
    const call = pool.calls.find((c) => c.sql.includes('FROM print_batches pb'))!;
    // joins through the school/vendor chain + vendor filter (never cross-campus)
    expect(call.sql).toContain('JOIN design_proof_revisions dpr');
    expect(call.sql).toContain('JOIN project_design_instances pdi');
    expect(call.sql).toContain('JOIN projects p ON p.id = pdi.project_id');
    expect(call.sql).toContain('JOIN clients c ON c.id = p.client_id');
    expect(call.sql).toMatch(VENDOR_FILTER);
    expect(call.params).toContain('vendor-1');
  });

  it('listBatches is HONEST empty for a designer whose vendor has no batches', async () => {
    const pool = mockPool([() => ({ rows: [] })]);
    const svc = new DesignService(pool as any);
    const res = await svc.listBatches(designer as any);
    expect(res.data).toEqual([]);
  });

  // ── listChangeRequests ──

  it('listChangeRequests for a DESIGNER is vendor-isolated (proof→instance→school→vendor)', async () => {
    const pool = mockPool([() => ({ rows: [{ id: 'cr-1', reason: 'name wrong', status: 'raised' }] })]);
    const svc = new DesignService(pool as any);
    const res = await svc.listChangeRequests(designer as any);
    expect(res.data).toHaveLength(1);
    // ODR-3: campusesFor(user) issues a user_campuses query first — anchor on SQL, not index.
    const call = pool.calls.find((c) => c.sql.includes('FROM change_requests cr'))!;
    expect(call.sql).toContain('JOIN clients c ON c.id = p.client_id');
    expect(call.sql).toMatch(VENDOR_FILTER);
    expect(call.params).toContain('vendor-1');
  });

  it('listChangeRequests is HONEST empty when the vendor has none', async () => {
    const pool = mockPool([() => ({ rows: [] })]);
    const svc = new DesignService(pool as any);
    const res = await svc.listChangeRequests(designer as any);
    expect(res.data).toEqual([]);
  });

  // ── raiseChange ──

  it('raiseChange resolves the proof THROUGH the vendor filter and stamps the requester', async () => {
    const pool = mockPool([
      proofForRaiseHandler(),
      (sql, params) =>
        sql.includes('INTO change_requests')
          ? { rows: [{ id: 'cr-1', status: 'raised', raised_by: params[1], proof_id: params[0] }] }
          : undefined,
    ]);
    const svc = new DesignService(pool as any);
    const res = await svc.raiseChange(designer as any, TPL_UUID, { reason: 'Name typo on card' });
    expect(res.data.status).toBe('raised');
    expect(res.data.change_id).toBe('cr-1');
    const lookup = pool.calls.find((c) => c.sql.includes('template_id = $1'))!;
    expect(lookup.sql).toMatch(VENDOR_FILTER); // vendor-scoped proof resolution
    expect(lookup.params).toContain('vendor-1');
    const ins = pool.calls.find((c) => c.sql.includes('INTO change_requests'))!;
    expect(ins.params[1]).toBe('user-d'); // raised_by = verified token, never a body field
  });

  it('raiseChange is HONEST 404 (empty-not-leak) for a design of ANOTHER vendor', async () => {
    const pool = mockPool([proofForRaiseHandler({ found: false })]);
    const svc = new DesignService(pool as any);
    await expect(svc.raiseChange(otherVendorDesigner as any, TPL_FOREIGN_UUID, { reason: 'x' })).rejects.toThrow(NotFoundException);
  });

  it('raiseChange requires a reason (400)', async () => {
    const pool = mockPool([]);
    const svc = new DesignService(pool as any);
    await expect(svc.raiseChange(designer as any, TPL_UUID, {} as any)).rejects.toThrow(BadRequestException);
  });

  // ── decideChange ──

  it('decideChange approve is vendor-scoped, creates a new proof revision, and approves the CR', async () => {
    const pool = mockPool([
      changeForDecideHandler(),
      // approve branch: resolve instance_id + next revision
      (sql) => (sql.includes('SELECT instance_id FROM design_proof_revisions WHERE id =') ? { rows: [{ instance_id: 'inst-1' }] } : undefined),
      (sql) => (sql.includes('COALESCE(MAX(revision)') ? { rows: [{ next: 4 }] } : undefined),
      (sql) => (sql.includes('INTO design_proof_revisions') ? { rows: [] } : undefined),
      (sql) => (sql.includes('UPDATE project_design_instances') ? { rows: [] } : undefined),
      (sql, params) => (sql.includes('UPDATE change_requests SET status') ? { rows: [], rowCount: 1, ...(params[1] === 'approved' ? {} : {}) } : undefined),
    ]);
    const svc = new DesignService(pool as any);
    const res = await svc.decideChange(designer as any, CR_UUID, { decision: 'approve' });
    expect(res.data.status).toBe('approved');
    expect(res.data.new_proof_rev).toBe(4);
    const lookup = pool.calls.find((c) => c.sql.includes('FROM change_requests cr'))!;
    expect(lookup.sql).toMatch(VENDOR_FILTER); // vendor-scoped CR lookup
    expect(lookup.params).toContain('vendor-1');
  });

  it('decideChange reject approves nothing and returns rejected', async () => {
    const pool = mockPool([
      changeForDecideHandler(),
      (sql, params) => (sql.includes('UPDATE change_requests SET status') && params[1] === 'rejected' ? { rows: [], rowCount: 1 } : undefined),
    ]);
    const svc = new DesignService(pool as any);
    const res = await svc.decideChange(designer as any, CR_UUID, { decision: 'reject' });
    expect(res.data.status).toBe('rejected');
    expect(res.data.new_proof_rev).toBeNull();
  });

  it('decideChange is HONEST 404 (empty-not-leak) for a change request of ANOTHER vendor', async () => {
    const pool = mockPool([changeForDecideHandler({ found: false })]);
    const svc = new DesignService(pool as any);
    await expect(svc.decideChange(otherVendorDesigner as any, CR_FOREIGN_UUID, { decision: 'approve' })).rejects.toThrow(NotFoundException);
  });

  it('decideChange rejects an invalid decision (400)', async () => {
    const pool = mockPool([changeForDecideHandler()]);
    const svc = new DesignService(pool as any);
    await expect(svc.decideChange(designer as any, CR_UUID, { decision: 'maybe' as any })).rejects.toThrow(BadRequestException);
  });

  // ── publishRevision ──

  it('publishRevision is vendor-isolated: publishes to a global library design (its own scope)', async () => {
    const pool = mockPool([templateHandler({ id: 'tpl-1' }), ...revisionHandlers()]);
    const svc = new DesignService(pool as any);
    const res = await svc.publishRevision(designer as any, TPL_UUID, { design_json: { ok: 1 } });
    expect(res.data.template_id).toBe(TPL_UUID);
    const lookup = pool.calls.find((c) => c.sql.includes('FROM templates t') && c.sql.includes('LEFT JOIN clients c'))!;
    expect(lookup.sql).toMatch(VENDOR_FILTER);
    expect(lookup.params).toContain('vendor-1');
    expect(lookup.sql).toContain('t.client_id IS NULL'); // shared global library remains publishable
  });

  it('publishRevision is HONEST 404 for a template of ANOTHER vendor', async () => {
    const pool = mockPool([() => ({ rows: [] })]);
    const svc = new DesignService(pool as any);
    await expect(svc.publishRevision(otherVendorDesigner as any, TPL_FOREIGN_UUID, {})).rejects.toThrow(NotFoundException);
  });

  // ── createBatch ──

  it('createBatch prints a LOCKED proof (vendor-scoped)', async () => {
    const pool = mockPool([
      proofForBatchHandler('locked'),
      (sql, params) =>
        sql.includes('INTO print_batches')
          ? { rows: [{ id: 'batch-1', batch_no: params[1], status: 'created' }] }
          : undefined,
    ]);
    const svc = new DesignService(pool as any);
    const res = await svc.createBatch(designer as any, { proof_id: PROOF_UUID });
    expect(res.data.batch_id).toBe('batch-1');
    const lookup = pool.calls.find((c) => c.sql.includes('dpr.id = $1'))!;
    expect(lookup.sql).toMatch(VENDOR_FILTER); // proof must be the vendor's school's proof
    expect(lookup.params).toContain('vendor-1');
  });

  it('createBatch blocks an UNLOCKED proof (403) — print gate', async () => {
    const pool = mockPool([proofForBatchHandler('generated')]);
    const svc = new DesignService(pool as any);
    await expect(svc.createBatch(designer as any, { proof_id: PROOF_UUID })).rejects.toThrow(ForbiddenException);
  });

  it('createBatch is HONEST 404 for a proof of ANOTHER vendor', async () => {
    const pool = mockPool([() => ({ rows: [] })]);
    const svc = new DesignService(pool as any);
    await expect(svc.createBatch(otherVendorDesigner as any, { proof_id: PROOF_FOREIGN_UUID })).rejects.toThrow(NotFoundException);
  });

  it('createBatch requires proof_id (400)', async () => {
    const pool = mockPool([]);
    const svc = new DesignService(pool as any);
    await expect(svc.createBatch(designer as any, {} as any)).rejects.toThrow(BadRequestException);
  });

  // ── releaseBatch ──

  it('releaseBatch is vendor-scoped and releases a real batch', async () => {
    const pool = mockPool([batchForReleaseHandler(), () => ({ rows: [], rowCount: 1 })]);
    const svc = new DesignService(pool as any);
    const res = await svc.releaseBatch(designer as any, BATCH_UUID);
    expect(res.data.status).toBe('released');
    const lookup = pool.calls.find((c) => c.sql.includes('WHERE pb.id ='))!;
    expect(lookup.sql).toMatch(VENDOR_FILTER);
    expect(lookup.params).toContain('vendor-1');
  });

  it('releaseBatch is HONEST 404 for a batch of ANOTHER vendor', async () => {
    const pool = mockPool([batchForReleaseHandler({ found: false })]);
    const svc = new DesignService(pool as any);
    await expect(svc.releaseBatch(otherVendorDesigner as any, BATCH_FOREIGN_UUID)).rejects.toThrow(NotFoundException);
  });
});
