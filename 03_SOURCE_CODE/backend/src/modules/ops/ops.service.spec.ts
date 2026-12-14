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
  const calls: Array<{ sql: string; params: any[] }> = [];
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query, calls } as any;
}

const pm = { sub: 'pm-1', role: 'production_manager', vendor: 'vendor-1', client: null };
const superAdmin = { sub: 'sa-1', role: 'super_admin', vendor: null, client: null };
const operator = { sub: 'op-1', role: 'operator', vendor: 'vendor-1', client: null };
const schoolUser = { sub: 'u-1', role: 'school_admin', vendor: null, client: 'client-1' };

/** Real UUIDs — every path id below reaches a uuid column and is now guarded (D-56). */
const C_UUID = '11111111-1111-4111-8111-111111111111';
const O_UUID = '22222222-2222-4222-8222-222222222222';
const A_UUID = '33333333-3333-4333-8333-333333333333';
const A_FOREIGN_UUID = '44444444-4444-4444-8444-444444444444';

describe('OpsService — C44 complaint SLA', () => {
  it('pauseSla REQUIRES a recorded reason (C44) — blank reason rejected', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('FROM complaints WHERE id = $1') ? [{ id: 'c-1', response_by: null, resolution_by: null, status: 'open' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.pauseSla(schoolUser as any, C_UUID, { reason: '   ' }))
      .rejects.toThrow(BadRequestException);
    await expect(svc.pauseSla(schoolUser as any, C_UUID, { reason: '' }))
      .rejects.toThrow(/reason is required/);
  });

  it('pauseSla stores the reason + pause timestamps (C44 formal record)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('FROM complaints WHERE id = $1') ? [{ id: 'c-1', response_by: null, resolution_by: null, status: 'open' }] : undefined),
      (sql) => (sql.includes('FROM complaint_sla_state WHERE complaint_id') ? [{ id: 's-1', paused_at: null, escalation_history: [] }] : undefined),
      (sql, params) => {
        if (!sql.includes('UPDATE complaint_sla_state')) return undefined;
        expect(params[1]).toBe('awaiting customer information');
        return [{ id: 's-1', paused_at: new Date(), pause_reason: 'awaiting customer information' }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.pauseSla(schoolUser as any, C_UUID, { reason: 'awaiting customer information' });
    expect(res.data.pause_reason).toBe('awaiting customer information');
  });

  it('escalateSla rejects a NOT-overdue complaint (C44)', async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const pool = mockPool([
      (sql) => (sql.includes('FROM complaints WHERE id = $1 AND assigned_to_vendor_id')
        ? [{ id: 'c-1', assigned_to_vendor_id: 'vendor-1', response_by: null, resolution_by: future, status: 'open' }] : undefined),
      (sql) => (sql.includes('FROM complaint_sla_state WHERE complaint_id') ? [{ id: 's-1', escalation_history: [] }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.escalateSla(pm as any, C_UUID, {})).rejects.toThrow(/overdue/i);
  });

  it('escalateSla marks overdue + appends escalation history (C44)', async () => {
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const pool = mockPool([
      (sql) => (sql.includes('FROM complaints WHERE id = $1 AND assigned_to_vendor_id')
        ? [{ id: 'c-1', assigned_to_vendor_id: 'vendor-1', response_by: null, resolution_by: past, status: 'open' }] : undefined),
      (sql) => (sql.includes('FROM complaint_sla_state WHERE complaint_id') ? [{ id: 's-1', escalation_history: [] }] : undefined),
      (sql, params) => {
        if (!sql.includes('UPDATE complaint_sla_state')) return undefined;
        expect(params[2]).toContain('"escalatedBy":"pm-1"');
        return [{ id: 's-1', is_overdue: true, escalated_at: new Date(), escalation_history: [{ escalatedBy: 'pm-1' }] }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.escalateSla(pm as any, C_UUID, { escalateTo: 'vm-9', reason: 'SLA breached' });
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
    await expect(svc.assignStage(operator as any, 'o-1', 'cutting', { operatorId: 'op-2' }))
      .rejects.toThrow(ForbiddenException);
  });

  it('assignStage stores stage + operator + assigned_by = the PM (C45)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM print_orders o') ? [{ id: 'o-1' }] : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO stage_assignments')) return undefined;
        expect(params[1]).toBe('packing');
        expect(params[2]).toBe('op-1');
        expect(params[3]).toBe('pm-1');
        return [{ id: 'a-1', order_id: 'o-1', stage: 'packing', operator_id: 'op-1', assigned_by: 'pm-1' }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.assignStage(pm as any, O_UUID, 'packing', { operatorId: 'op-1' });
    expect(res.data.stage).toBe('packing');
  });

  it('recordStageProgress: a DIFFERENT/unassigned operator is rejected 403 (C45)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM stage_assignments sa') ? [{ id: 'a-1', operator_id: 'op-1' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.recordStageProgress({ ...operator, sub: 'op-OTHER' } as any, A_UUID, { quantity: 10 }))
      .rejects.toThrow(ForbiddenException);
    await expect(svc.recordStageProgress({ ...operator, sub: 'op-OTHER' } as any, A_UUID, { quantity: 10 }))
      .rejects.toThrow(/assigned to this stage/);
  });

  it('recordStageProgress: the ASSIGNED operator records qty/remarks/wastage (C45)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM stage_assignments sa') ? [{ id: 'a-1', operator_id: 'op-1' }] : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO stage_progress')) return undefined;
        expect(params[6]).toBe('op-1'); // recorded_by = the assigned operator
        expect(params[3]).toBe(100);     // quantity
        expect(params[5]).toBe(2);       // wastage
        return [{ id: 'p-1', quantity: 100, wastage: 2, recorded_by: 'op-1' }];
      },
    ]);
    const svc = new OpsService(pool);
    const res = await svc.recordStageProgress(operator as any, A_UUID, { quantity: 100, wastage: 2, remarks: 'ok' });
    expect(res.data.recorded_by).toBe('op-1');
  });

  it('recordStageProgress returns 404 for a foreign-tenant assignment', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM stage_assignments sa') ? [] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.recordStageProgress(operator as any, A_FOREIGN_UUID, { quantity: 1 }))
      .rejects.toThrow(NotFoundException);
  });
});

describe('OpsService — C46 dispatch authority', () => {
  const orderScoped = (sql: string) =>
    sql.includes('FROM print_orders o') ? [{ id: 'o-1', project_id: 'p-1' }] : undefined;

  it('dispatch is Production Manager only (C46 — Phase B closes the any-vendor over-grant)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    // A non-PM vendor caller (e.g. a main_vendor / sub-vendor) is denied 403
    // BEFORE any query — previously ANY vendor user could dispatch.
    await expect(svc.dispatch({ sub: 'v1', role: 'main_vendor', vendor: 'vendor-1', client: null } as any, 'o-1', { courier: 'VRL' }))
      .rejects.toThrow(ForbiddenException);
    await expect(svc.dispatch(operator as any, 'o-1', { courier: 'VRL' }))
      .rejects.toThrow(ForbiddenException);
  });

  it('markReady is Production Manager only (C46)', async () => {
    const pool = mockPool([]);
    const svc = new OpsService(pool);
    await expect(svc.markReady(operator as any, 'o-1', { qcApproved: true, packedQuantity: 50, dispatchDocsOk: true }))
      .rejects.toThrow(ForbiddenException);
  });

  it('markReady BLOCKS on failed/held (unapproved) quantities (C31/C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('SUM(failed_qty)') ? [{ bad: 3 }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.markReady(pm as any, O_UUID, { qcApproved: true, packedQuantity: 50, dispatchDocsOk: true }))
      .rejects.toThrow(/Failed\/held/);
  });

  it('markReady requires QC approval + dispatch docs verified (C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('SUM(failed_qty)') ? [{ bad: 0 }] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.markReady(pm as any, O_UUID, { qcApproved: false, packedQuantity: 50, dispatchDocsOk: true }))
      .rejects.toThrow(/QC approval must be verified/);
    await expect(svc.markReady(pm as any, O_UUID, { qcApproved: true, packedQuantity: 50, dispatchDocsOk: false }))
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
    const res = await svc.markReady(pm as any, O_UUID, { qcApproved: true, packedQuantity: 50, dispatchDocsOk: true });
    expect(res.data.qc_approved).toBe(true);
  });

  it('dispatch REQUIRES a prior Ready for Dispatch (C46)', async () => {
    const pool = mockPool([
      orderScoped,
      (sql) => (sql.includes('FROM dispatch_readiness WHERE order_id') ? [] : undefined),
    ]);
    const svc = new OpsService(pool);
    await expect(svc.dispatch(pm as any, O_UUID, { courier: 'VRL', trackingNumber: 'T1' }))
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
    const res = await svc.dispatch(pm as any, O_UUID, { courier: 'VRL', trackingNumber: 'T1', dispatchedQuantity: 60 });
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
    await expect(svc.dispatch(pm as any, O_UUID, { dispatchedQuantity: 1 }))
      .rejects.toThrow(/must be 1\.\.0/);
  });
});

describe('OpsService — D-56 malformed `:id` guard (uuid path params)', () => {
  /**
   * A non-UUID path id passed into a uuid column raises pg `22P02` → HTTP 500.
   * The mock cannot raise 22P02, so RED is driven by the stronger invariant:
   * the raw garbage id must never reach a query at all.
   */
  const codeOf = async (p: Promise<any>) => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.response?.code ?? '';
    }
  };
  const touched = (pool: any, sql: string) => pool.calls.some((c: any) => c.sql.includes(sql));
  const passedRaw = (pool: any, raw: string) =>
    pool.calls.some((c: any) => (c.params ?? []).includes(raw));

  it('pauseSla 404s a malformed complaint id without touching pg', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      // permissive catch-all: a code-only assertion would pass unfixed
      (sql) => (sql.includes('FROM complaints') ? [{ id: 'not-a-uuid', status: 'open' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.pauseSla(schoolUser as any, 'not-a-uuid', { reason: 'x' }))).toBe('COMPLAINT_NOT_FOUND');
    expect(touched(pool, 'FROM complaints')).toBe(false);
    expect(passedRaw(pool, 'not-a-uuid')).toBe(false);
  });

  it('escalateSla: a NON-manager gets 403 BEFORE the complaint is even loaded (no id-oracle)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM complaints') ? [] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.escalateSla(operator as any, 'not-a-uuid', {}))).toBe('NOT_AUTHORISED');
    expect(touched(pool, 'FROM complaints')).toBe(false);
  });

  it('assignStage 404s a malformed order id without touching pg', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM print_orders o') ? [{ id: 'not-a-uuid' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.assignStage(pm as any, 'not-a-uuid', 'cutting', { operatorId: 'op-1' })))
      .toBe('ORDER_NOT_FOUND');
    expect(touched(pool, 'FROM print_orders o')).toBe(false);
    expect(passedRaw(pool, 'not-a-uuid')).toBe(false);
  });

  it('markReady 404s a malformed order id without touching pg', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM print_orders o') ? [{ id: 'not-a-uuid', project_id: 'p-1' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.markReady(pm as any, 'not-a-uuid', { qcApproved: true, packedQuantity: 5, dispatchDocsOk: true })))
      .toBe('ORDER_NOT_FOUND');
    expect(touched(pool, 'FROM print_orders o')).toBe(false);
  });

  it('dispatch 404s a malformed order id without touching pg', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM print_orders o') ? [{ id: 'not-a-uuid', project_id: 'p-1' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.dispatch(pm as any, 'not-a-uuid', { courier: 'VRL' }))).toBe('ORDER_NOT_FOUND');
    expect(touched(pool, 'FROM print_orders o')).toBe(false);
  });

  it('recordStageProgress 404s a malformed assignment id without touching pg', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM stage_assignments sa') ? [{ id: 'not-a-uuid', operator_id: 'op-1' }] : undefined),
    ]);
    const svc = new OpsService(pool);
    expect(await codeOf(svc.recordStageProgress(operator as any, 'not-a-uuid', { quantity: 1 })))
      .toBe('ASSIGNMENT_NOT_FOUND');
    expect(touched(pool, 'FROM stage_assignments sa')).toBe(false);
    expect(passedRaw(pool, 'not-a-uuid')).toBe(false);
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
            assignment_id: 'a-1',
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
      assignmentId: 'a-1',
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
