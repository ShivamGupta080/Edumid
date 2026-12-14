import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { OpsService } from './ops.service';

/**
 * Unit tests for the Ops service (C44 SLA timers/escalation, C45 finishing
 * stages, C46 dispatch authority). The pg Pool is mocked; no real student or
 * school data is used.
 */

type Row = Record<string, any>;

/** Build a fake pg Pool whose `query` dispatches on the SQL text. */
function mockPool(handlers: Array<(sql: string, params: any[]) => Row[] | undefined>) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query } as any;
}

const pm = { sub: 'pm-1', role: 'production_manager', vendor: 'vendor-1', client: null };
const superAdmin = { sub: 'sa-1', role: 'super_admin', vendor: null, client: null };
const operator = { sub: 'op-1', role: 'operator', vendor: 'vendor-1', client: null };
const schoolUser = { sub: 'u-1', role: 'school_admin', vendor: null, client: 'client-1' };
/** Valid-UUID body id for stage assignment (operator_id is a UUID FK column). */
const OP1 = '3f1c1a2e-0000-4000-8000-0000000000a1';

describe('OpsService — C44 complaint SLA', () => {
  it('pauseSla REQUIRES a recorded reason (C44) — blank reason rejected', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('FROM complaints WHERE id = $1') ? [{ id: '3f1c1a2e-0000-4000-8000-00000000c001', response_by: null, resolution_by: null, status: 'open' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.pauseSla(schoolUser as any, '3f1c1a2e-0000-4000-8000-00000000c001', { reason: '   ' }))
      .rejects.toThrow(BadRequestException);
    await expect(svc.pauseSla(schoolUser as any, '3f1c1a2e-0000-4000-8000-00000000c001', { reason: '' }))
      .rejects.toThrow(/reason is required/);
  });

  it('pauseSla stores the reason + pause timestamps (C44 formal record)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('FROM complaints WHERE id = $1') ? [{ id: '3f1c1a2e-0000-4000-8000-00000000c001', response_by: null, resolution_by: null, status: 'open' }] : undefined),
      (sql) => (sql.includes('FROM complaint_sla_state WHERE complaint_id') ? [{ id: 's-1', paused_at: null, escalation_history: [] }] : undefined),
      (sql, params) => {
        if (!sql.includes('UPDATE complaint_sla_state')) return undefined;
        expect(params[1]).toBe('awaiting customer information');
        return [{ id: 's-1', paused_at: new Date(), pause_reason: 'awaiting customer information' }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.pauseSla(schoolUser as any, '3f1c1a2e-0000-4000-8000-00000000c001', { reason: 'awaiting customer information' });
    expect(res.data.pause_reason).toBe('awaiting customer information');
  });

  it('escalateSla rejects a NOT-overdue complaint (C44)', async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const pool = mockPool([
      (sql) => (sql.includes('FROM complaints WHERE id = $1 AND assigned_to_vendor_id')
        ? [{ id: '3f1c1a2e-0000-4000-8000-00000000c001', assigned_to_vendor_id: 'vendor-1', response_by: null, resolution_by: future, status: 'open' }] : undefined),
      (sql) => (sql.includes('FROM complaint_sla_state WHERE complaint_id') ? [{ id: 's-1', escalation_history: [] }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.escalateSla(pm as any, '3f1c1a2e-0000-4000-8000-00000000c001', {})).rejects.toThrow(/overdue/i);
  });

  it('escalateSla marks overdue + appends escalation history (C44)', async () => {
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const pool = mockPool([
      (sql) => (sql.includes('FROM complaints WHERE id = $1 AND assigned_to_vendor_id')
        ? [{ id: '3f1c1a2e-0000-4000-8000-00000000c001', assigned_to_vendor_id: 'vendor-1', response_by: null, resolution_by: past, status: 'open' }] : undefined),
      (sql) => (sql.includes('FROM complaint_sla_state WHERE complaint_id') ? [{ id: 's-1', escalation_history: [] }] : undefined),
      (sql, params) => {
        if (!sql.includes('UPDATE complaint_sla_state')) return undefined;
        expect(params[2]).toContain('"escalatedBy":"pm-1"');
        return [{ id: 's-1', is_overdue: true, escalated_at: new Date(), escalation_history: [{ escalatedBy: 'pm-1' }] }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.escalateSla(pm as any, '3f1c1a2e-0000-4000-8000-00000000c001', { escalateTo: 'vm-9', reason: 'SLA breached' });
    expect(res.data.is_overdue).toBe(true);
    expect(res.data.escalation_history.length).toBe(1);
  });

  it('setSlaConfig is Super Admin only (C44 configuration)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    await expect(svc.setSlaConfig(pm as any, { category: 'Damaged card', priority: 'high', responseDeadlineH: 4, resolutionDeadlineH: 48 }))
      .rejects.toThrow(ForbiddenException);
  });
});

describe('OpsService — C45 finishing stages', () => {
  it('assignStage is Production Manager only (C45)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    await expect(svc.assignStage(operator as any, '3f1c1a2e-0000-4000-8000-00000000a001', 'cutting', { operatorId: OP1 }))
      .rejects.toThrow(ForbiddenException);
  });

  it('assignStage stores stage + operator + assigned_by = the PM (C45)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM print_orders o') ? [{ id: '3f1c1a2e-0000-4000-8000-00000000a001' }] : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO stage_assignments')) return undefined;
        expect(params[1]).toBe('packing');
        expect(params[2]).toBe(OP1);
        expect(params[3]).toBe('pm-1');
        return [{ id: '3f1c1a2e-0000-4000-8000-00000000a002', order_id: '3f1c1a2e-0000-4000-8000-00000000a001', stage: 'packing', operator_id: OP1, assigned_by: 'pm-1' }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.assignStage(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', 'packing', { operatorId: OP1 });
    expect(res.data.stage).toBe('packing');
  });

  it('recordStageProgress: a DIFFERENT/unassigned operator is rejected 403 (C45)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM stage_assignments sa') ? [{ id: '3f1c1a2e-0000-4000-8000-00000000a002', operator_id: 'op-1' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.recordStageProgress({ ...operator, sub: 'op-OTHER' } as any, '3f1c1a2e-0000-4000-8000-00000000a002', { quantity: 10 }))
      .rejects.toThrow(ForbiddenException);
    await expect(svc.recordStageProgress({ ...operator, sub: 'op-OTHER' } as any, '3f1c1a2e-0000-4000-8000-00000000a002', { quantity: 10 }))
      .rejects.toThrow(/assigned to this stage/);
  });

  it('recordStageProgress: the ASSIGNED operator records qty/remarks/wastage (C45)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM stage_assignments sa') ? [{ id: '3f1c1a2e-0000-4000-8000-00000000a002', operator_id: 'op-1' }] : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO stage_progress')) return undefined;
        expect(params[6]).toBe('op-1'); // recorded_by = the assigned operator
        expect(params[3]).toBe(100);     // quantity
        expect(params[5]).toBe(2);       // wastage
        return [{ id: 'p-1', quantity: 100, wastage: 2, recorded_by: 'op-1' }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.recordStageProgress(operator as any, '3f1c1a2e-0000-4000-8000-00000000a002', { quantity: 100, wastage: 2, remarks: 'ok' });
    expect(res.data.recorded_by).toBe('op-1');
  });

  it('recordStageProgress returns 404 for a foreign-tenant assignment', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM stage_assignments sa') ? [] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.recordStageProgress(operator as any, '3f1c1a2e-0000-4000-8000-00000000ffff', { quantity: 1 }))
      .rejects.toThrow(NotFoundException);
  });
});

describe('OpsService — C46 dispatch authority', () => {
  const orderScoped = (sql: string) =>
    sql.includes('FROM print_orders o') ? [{ id: '3f1c1a2e-0000-4000-8000-00000000a001', project_id: 'p-1' }] : undefined;

  it('dispatch is Production Manager only (C46 — Phase B closes the any-vendor over-grant)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    // A non-PM vendor caller (e.g. a main_vendor / sub-vendor) is denied 403
    // BEFORE any query — previously ANY vendor user could dispatch.
    await expect(svc.dispatch({ sub: 'v1', role: 'main_vendor', vendor: 'vendor-1', client: null } as any, '3f1c1a2e-0000-4000-8000-00000000a001', { courier: 'VRL' }))
      .rejects.toThrow(ForbiddenException);
    await expect(svc.dispatch(operator as any, '3f1c1a2e-0000-4000-8000-00000000a001', { courier: 'VRL' }))
      .rejects.toThrow(ForbiddenException);
  });

  it('markReady is Production Manager only (C46)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    await expect(svc.markReady(operator as any, '3f1c1a2e-0000-4000-8000-00000000a001', { qcApproved: true, packedQuantity: 50, dispatchDocsOk: true }))
      .rejects.toThrow(ForbiddenException);
  });

  it('markReady BLOCKS on failed/held (unapproved) quantities (C31/C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('SUM(failed_qty)') ? [{ bad: 3 }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.markReady(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', { qcApproved: true, packedQuantity: 50, dispatchDocsOk: true }))
      .rejects.toThrow(/Failed\/held/);
  });

  it('markReady requires QC approval + dispatch docs verified (C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('SUM(failed_qty)') ? [{ bad: 0 }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.markReady(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', { qcApproved: false, packedQuantity: 50, dispatchDocsOk: true }))
      .rejects.toThrow(/QC approval must be verified/);
    await expect(svc.markReady(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', { qcApproved: true, packedQuantity: 50, dispatchDocsOk: false }))
      .rejects.toThrow(/Dispatch documents must be verified/);
  });

  it('markReady records readiness when verified by an authorised PM (C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('SUM(failed_qty)') ? [{ bad: 0 }] : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO dispatch_readiness')) return undefined;
        expect(params[1]).toBe('pm-1');
        expect(params[2]).toBe(50);
        return [{ id: 'dr-1', qc_approved: true, packed_quantity: 50, dispatch_docs_ok: true }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.markReady(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', { qcApproved: true, packedQuantity: 50, dispatchDocsOk: true });
    expect(res.data.qc_approved).toBe(true);
  });

  it('dispatch REQUIRES a prior Ready for Dispatch (C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('FROM dispatch_readiness WHERE order_id') ? [] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.dispatch(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', { courier: 'VRL', trackingNumber: 'T1' }))
      .rejects.toThrow(/must be marked Ready for Dispatch/);
  });

  it('dispatch records dispatched + pending SEPARATELY (partial, C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('FROM dispatch_readiness WHERE order_id') ? [{ id: 'dr-1', packed_quantity: 100 }] : undefined),
      (sql) => (sql.includes('SUM(dispatched_quantity)') ? [{ n: 0 }] : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO dispatch_records')) return undefined;
        expect(params[5]).toBe(60);  // dispatched_quantity
        expect(params[6]).toBe(40);  // pending_quantity (100-60)
        return [{ id: 'sh-1', dispatched_quantity: 60, pending_quantity: 40 }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.dispatch(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', { courier: 'VRL', trackingNumber: 'T1', dispatchedQuantity: 60 });
    expect(res.data.dispatched_quantity).toBe(60);
    expect(res.data.pending_quantity).toBe(40);
  });

  it('dispatch rejects a qty exceeding the remaining packed quantity (C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('FROM dispatch_readiness WHERE order_id') ? [{ id: 'dr-1', packed_quantity: 50 }] : undefined),
      (sql) => (sql.includes('SUM(dispatched_quantity)') ? [{ n: 50 }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.dispatch(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', { dispatchedQuantity: 1 }))
      .rejects.toThrow(/must be 1\.\.0/);
  });
});

describe('OpsService — C45 operator job list (GET /ops/jobs)', () => {
  it('operatorJobs: a NON-operator caller is rejected 403 (operator-only, C45)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    await expect(svc.operatorJobs(pm as any)).rejects.toThrow(ForbiddenException);
    await expect(svc.operatorJobs(schoolUser as any)).rejects.toThrow(ForbiddenException);
    await expect(svc.operatorJobs(superAdmin as any)).rejects.toThrow(ForbiddenException);
  });

  it('operatorJobs: an operator with NO vendor scope honest-blocks no_operator_scope', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    const res: any = await svc.operatorJobs({ sub: 'op-1', role: 'operator', vendor: null, client: null } as any);
    expect(res.data).toBeNull();
    expect(res.meta.reason).toBe('no_operator_scope');
  });

  it('operatorJobs: honest-blocks no_assigned_jobs when the operator has none', async () => {
    const pool = mockPool([() => []]);
    const svc = new OpsService(pool);
    const res: any = await svc.operatorJobs(operator as any);
    expect(res.data).toBeNull();
    expect(res.meta.reason).toBe('no_assigned_jobs');
  });

  it('operatorJobs: the query ISOLATES to operator_id = token.sub AND the caller vendor scope (C45)', async () => {
    const pool = mockPool([
      (sql, params) => {
        expect(sql).toMatch(/sa\.operator_id = \$1/);
        expect(sql).toMatch(/owner_vendor_id = \$2 OR servicing_vendor_id = \$2/);
        expect(sql).toMatch(/FROM stage_assignments sa/);
        expect(sql).toMatch(/JOIN print_orders o/);
        expect(sql).toMatch(/JOIN projects p/);
        expect(params[0]).toBe('op-1');    // operator_id === token.sub
        expect(params[1]).toBe('vendor-1'); // own vendor scope only
        return [];
      },
    ]);
    const svc = new OpsService(pool);
    const res: any = await svc.operatorJobs(operator as any);
    expect(res.meta.reason).toBe('no_assigned_jobs');
  });

  it('operatorJobs: returns the ASSIGNED operator own jobs with the 8 job-list fields', async () => {
    const pool = mockPool([
      (sql, params) => {
        expect(params[0]).toBe('op-1');
        expect(params[1]).toBe('vendor-1');
        return [
          {
            assignment_id: '3f1c1a2e-0000-4000-8000-00000000a002',
            order_no: 'PO100001',
            stage: 'lamination',
            design_name: 'Student ID cards (PVC)',
            qty: 500,
            status: 'released',
            progress: 120,
            deadline: null,
          },
          {
            assignment_id: 'a-2',
            order_no: 'PO100002',
            stage: 'packing',
            design_name: 'Exam hall tickets (A4)',
            qty: 1200,
            status: 'printing',
            progress: 0,
            deadline: null,
          },
        ];
      },
    ]);
    const svc = new OpsService(pool);
    const res: any = await svc.operatorJobs(operator as any);
    expect(res.data).toHaveLength(2);
    expect(res.data[0]).toEqual({
      assignmentId: '3f1c1a2e-0000-4000-8000-00000000a002',
      orderNo: 'PO100001',
      stage: 'lamination',
      designName: 'Student ID cards (PVC)',
      qty: 500,
      status: 'released',
      deadline: null,
      progress: 120,
    });
    expect(res.data[1].assignmentId).toBe('a-2');
    expect(res.data[1].qty).toBe(1200);
    expect(res.data[1].progress).toBe(0);
    expect(res.data[1].deadline).toBeNull();
  });
});

/**
 * Malformed-`:id` guard (the D-08/D-10/D-14/…/D-29 malformed-id→500 class).
 *
 * A garbage / non-UUID path param reaching `WHERE id = $N` on a UUID column
 * raises pg `22P02 invalid input syntax for type uuid` → HTTP 500 (reproduced
 * live on :3000: POST /ops/complaints/not-a-uuid/sla/pause → 500). The
 * empty-not-leak convention requires a deterministic 404 BEFORE any pg query.
 * Every guarded case asserts the id-carrying query never ran; the control case
 * asserts a VALID-format id still reaches pg (no over-block).
 */
describe('OpsService — malformed :id guard (404 before pg, no over-block)', () => {
  const ranQuery = (pool: any, fragment: string) =>
    (pool.query as jest.Mock).mock.calls.filter(([sql]) => String(sql).includes(fragment)).length;
  /** Resolve the thrown Nest error's response code ('' when nothing was thrown). */
  const codeOf = async (p: Promise<unknown>): Promise<string> => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.response?.code ?? e?.getResponse?.()?.code ?? '';
    }
  };

  it('pauseSla: garbage complaint id → 404 and the complaints query NEVER runs', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.pauseSla(schoolUser as any, 'not-a-uuid', { reason: 'probe' }))).toBe('COMPLAINT_NOT_FOUND');
    expect(ranQuery(pool, 'FROM complaints')).toBe(0);
  });

  it('resumeSla: garbage complaint id → 404 and the complaints query NEVER runs', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.resumeSla(schoolUser as any, 'zzz', {} as any))).toBe('COMPLAINT_NOT_FOUND');
    expect(ranQuery(pool, 'FROM complaints')).toBe(0);
  });

  it('escalateSla: garbage complaint id → 404 even for a Super Admin, query NEVER runs', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.escalateSla(superAdmin as any, 'not-a-uuid', {}))).toBe('COMPLAINT_NOT_FOUND');
    expect(ranQuery(pool, 'FROM complaints')).toBe(0);
  });

  it('markReady: garbage order id → 404 ORDER_NOT_FOUND, print_orders query NEVER runs', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.markReady(pm as any, 'not-a-uuid', { qcApproved: true, packedQuantity: 10, dispatchDocsOk: true })))
      .toBe('ORDER_NOT_FOUND');
    expect(ranQuery(pool, 'FROM print_orders o')).toBe(0);
  });

  it('dispatch: garbage order id → 404 ORDER_NOT_FOUND, print_orders query NEVER runs', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.dispatch(pm as any, 'not-a-uuid', { courier: 'VRL' }))).toBe('ORDER_NOT_FOUND');
    expect(ranQuery(pool, 'FROM print_orders o')).toBe(0);
  });

  it('assignStage: garbage order id → 404 ORDER_NOT_FOUND (PM authority still first)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.assignStage(pm as any, 'not-a-uuid', 'packing', { operatorId: OP1 })))
      .toBe('ORDER_NOT_FOUND');
    expect(ranQuery(pool, 'FROM print_orders o')).toBe(0);
  });

  it('assignStage: garbage body operatorId → 404 OPERATOR_NOT_FOUND, INSERT NEVER runs', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM print_orders o') ? [{ id: '3f1c1a2e-0000-4000-8000-00000000a001' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.assignStage(pm as any, '3f1c1a2e-0000-4000-8000-00000000a001', 'packing', { operatorId: 'not-a-uuid' })))
      .toBe('OPERATOR_NOT_FOUND');
    expect(ranQuery(pool, 'INSERT INTO stage_assignments')).toBe(0);
  });

  it('403 outranks the id guard: an unauthorised caller gets NOT_AUTHORISED on a garbage id (no id-oracle)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.markReady(operator as any, 'not-a-uuid', { qcApproved: true, packedQuantity: 10, dispatchDocsOk: true })))
      .toBe('NOT_AUTHORISED');
    expect(await codeOf(svc.dispatch(operator as any, 'not-a-uuid', { courier: 'VRL' }))).toBe('NOT_AUTHORISED');
    expect(await codeOf(svc.assignStage(operator as any, 'not-a-uuid', 'packing', { operatorId: OP1 }))).toBe('NOT_AUTHORISED');
    expect(await codeOf(svc.escalateSla(operator as any, 'not-a-uuid', {}))).toBe('NOT_AUTHORISED');
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('recordStageProgress: garbage assignment id → 404 ASSIGNMENT_NOT_FOUND, query NEVER runs', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.recordStageProgress(operator as any, 'not-a-uuid', { quantity: 1 })))
      .toBe('ASSIGNMENT_NOT_FOUND');
    expect(ranQuery(pool, 'FROM stage_assignments sa')).toBe(0);
  });

  it('control: a VALID-format unknown complaint id still reaches pg (no over-block) → 404', async () => {
    const unknown = '4b7e2c11-9a3d-4f52-8e61-0c2d3b4a5e60';
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('FROM complaints WHERE id = $1') ? [] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.pauseSla(schoolUser as any, unknown, { reason: 'probe' }))).toBe('COMPLAINT_NOT_FOUND');
    expect(ranQuery(pool, 'FROM complaints')).toBeGreaterThan(0);
  });
});
