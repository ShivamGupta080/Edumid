/**
 * M8 performance benchmark (C21 / PRS §8.1) — measures the PUBLIC commerce
 * surface (catalogue, product, track, checkout) against the running Postgres.
 *
 * One-off diagnostic, NOT part of the regular e2e suite (run explicitly:
 *   node node_modules/jest/bin/jest.js --config test/jest-e2e.json --forceExit --runInBand m8-bench
 * ). It exercises the REAL HTTP surface via createApp() so DI + guards are live.
 *
 * Call ORDER is calibrated to the actual rate-limit guard, which uses ONE
 * shared sliding-window bucket per IP (key = ip, route not in the key) with the
 * per-route @RateLimit max checked against that shared bucket. So the LOWEST
 * per-route max used is the global cap: checkout(10/min) first, then track(60),
 * product(120), catalog(120). Total stays under 120 so no 429.
 *
 * Results are written to 07_AI_AGENTS/Reports/Phase1/M8_PERFORMANCE_BENCHMARK.md.
 * Rows created by checkout are cleaned up after the run (sentinel school code),
 * so the shared dev DB is not polluted.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';
import { Pool } from 'pg';

const REPORT_PATH = require('path').resolve(
  __dirname,
  '../../../07_AI_AGENTS/Reports/Phase1/M8_PERFORMANCE_BENCHMARK.md',
);
const RUN_TAG = `BENCH-${Date.now()}`;
const CUSTOMER_EMAIL = `bench-${Date.now()}@test.com`;

interface LatencyStats { p50: number; p95: number; p99: number; min: number; max: number; avg: number }

function pct(sorted: number[], p: number): number {
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

function stats(times: number[]): LatencyStats {
  const s = [...times].sort((a, b) => a - b);
  return {
    p50: pct(s, 50),
    p95: pct(s, 95),
    p99: pct(s, 99),
    min: s[0],
    max: s[s.length - 1],
    avg: times.reduce((a, b) => a + b, 0) / times.length,
  };
}

describe('M8 performance benchmark (C21 / §8.1) — PUBLIC commerce surface', () => {
  let app: INestApplication;
  let pool: Pool;
  let publicRef: string | undefined;
  let createdOrderId: string | undefined;
  let createdClientId: string | undefined;
  const results: { environment: Record<string, string>; targets: Record<string, string>; findings: Record<string, string>; results: Record<string, LatencyStats> } = { environment: {}, targets: {}, findings: {}, results: {} };

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    results.environment = {
      node: process.version,
      postgres: (await pool.query('SHOW server_version;')).rows[0].server_version,
      host: process.env.COMPUTERNAME ?? process.env.HOSTNAME ?? 'unknown',
      run_tag: RUN_TAG,
    };
  });

  afterAll(async () => {
    // Best-effort cleanup by sentinel patterns (robust — does not depend on the
    // response shape exposing ids). Deletes payments->invoices->orders->projects->clients.
    try {
      await pool.query(`
        BEGIN;
        CREATE TEMP TABLE IF NOT EXISTS _bench_cl ON COMMIT DROP AS
          SELECT id FROM clients WHERE name LIKE 'BENCH-%';
        DELETE FROM payments WHERE invoice_id IN (
          SELECT i.id FROM invoices i JOIN _bench_cl c ON i.client_id = c.id);
        DELETE FROM public_orders WHERE client_id IN (SELECT id FROM _bench_cl)
           OR idempotency_key LIKE 'bench-%';
        DELETE FROM invoices WHERE client_id IN (SELECT id FROM _bench_cl);
        DELETE FROM print_orders WHERE project_id IN (
          SELECT p.id FROM projects p JOIN _bench_cl c ON p.client_id = c.id);
        DELETE FROM projects WHERE client_id IN (SELECT id FROM _bench_cl);
        DELETE FROM clients WHERE id IN (SELECT id FROM _bench_cl);
        COMMIT;
      `);
    } catch {
      // never fail the benchmark on cleanup
    }
    await pool.end();
    await app.close();
  });

  it('POST /api/v1/public/checkout — latency (DB write chain, 10 calls = checkout cap)', async () => {
    const times: number[] = [];
    for (let i = 0; i < 10; i++) {
      const t0 = process.hrtime.bigint();
      const res = await request(app.getHttpServer())
        .post('/api/v1/public/checkout')
        .send({
          items: [{ product_id: 'P-1001', qty: 50 }],
          customer: { name: 'Bench User', email: CUSTOMER_EMAIL, phone: '9876543210', school: RUN_TAG },
          address: { line1: 'Bench Rd', city: 'Pune', state: 'MH', pincode: '411001' },
          idempotency_key: `bench-${Date.now()}-${i}`,
        });
      const t1 = process.hrtime.bigint();
      if (res.status !== 201 && res.status !== 200) throw new Error(`checkout ${res.status} ${JSON.stringify(res.body)}`);
      times.push(Number(t1 - t0) / 1e6);
      const d = res.body?.data?.order ?? res.body?.data;
      publicRef = publicRef ?? d?.public_ref ?? d?.ref ?? d?.publicRef;
      createdOrderId = createdOrderId ?? d?.order_id ?? d?.id;
      createdClientId = createdClientId ?? d?.client_id;
    }
    results.results['POST /public/checkout (DB write chain, n=10)'] = stats(times);
  });

  it('GET /api/v1/public/track/:ref — latency (public_orders query, 10 calls)', async () => {
    if (!publicRef) throw new Error('no public_ref captured from checkout');
    const times: number[] = [];
    for (let i = 0; i < 10; i++) {
      const t0 = process.hrtime.bigint();
      const res = await request(app.getHttpServer()).get(`/api/v1/public/track/${publicRef}`);
      const t1 = process.hrtime.bigint();
      if (res.status !== 200) throw new Error(`track ${res.status}`);
      times.push(Number(t1 - t0) / 1e6);
    }
    results.results['GET /public/track/:ref (public_orders query, n=10)'] = stats(times);
  });

  it('GET /api/v1/public/product/P-1001 — latency (byId, 30 calls)', async () => {
    const times: number[] = [];
    for (let i = 0; i < 30; i++) {
      const t0 = process.hrtime.bigint();
      const res = await request(app.getHttpServer()).get('/api/v1/public/product/P-1001');
      const t1 = process.hrtime.bigint();
      if (res.status !== 200) throw new Error(`product ${res.status}`);
      times.push(Number(t1 - t0) / 1e6);
    }
    results.results['GET /public/product/P-1001 (byId, n=30)'] = stats(times);
  });

  it('GET /api/v1/public/catalog — latency (in-memory catalogue, 60 calls)', async () => {
    const times: number[] = [];
    for (let i = 0; i < 60; i++) {
      const t0 = process.hrtime.bigint();
      const res = await request(app.getHttpServer()).get('/api/v1/public/catalog');
      const t1 = process.hrtime.bigint();
      if (res.status !== 200) throw new Error(`catalog ${res.status}`);
      times.push(Number(t1 - t0) / 1e6);
    }
    results.results['GET /public/catalog (in-memory, n=60)'] = stats(times);
  });

  it('writes the M8 benchmark report, flags unimplemented C21 targets and records the rate-limit finding', async () => {
    results.targets['C21 PDF generation < 8s / 10,000 records'] = 'UNIMPLEMENTED — no PDF library or render module in the backend';
    results.targets['C21 ~50,000 ID cards/day production throughput'] = 'NOT MEASURABLE — production proof/PDF pipeline does not exist';
    results.targets['C21 PageSpeed > 90'] = 'FRONTEND — no served web build on this branch to measure';
    results.targets['§25 large-project 50k+ records browsed without crashing'] = 'FRONTEND — no served web build; browser test not present';
    results.targets['checkout rate-limit cap'] = '10/min per IP => 14,400/day absolute max on the public checkout path';

    results.findings['RATE_LIMIT_SHARED_BUCKET'] =
      'src/modules/public/rate-limit.guard.ts line 44: the bucket key is the IP ONLY (key = ip), route not included. Every public route shares ONE sliding-window bucket, but each route checks its own @RateLimit max against that shared count. Consequence: a burst on GET /catalog (max 120) fills the shared bucket and blocks POST /checkout (max 10) for the rest of the window — the money action is starved by catalogue traffic. The per-route @RateLimit caps are not independently enforced.';

    const md = [
      '# M8 Performance Benchmark (C21 / PRS §8.1)',
      '',
      `Run: ${new Date().toISOString()} (tag ${RUN_TAG})`,
      '',
      '## Environment (documented per C21)',
      '',
      '| Node | Postgres | Host |',
      '|---|---|---|',
      `| ${results.environment.node} | ${results.environment.postgres} | ${results.environment.host} |`,
      '',
      '## Measured end-to-end latency (ms) — HTTP surface via createApp(), rate-limit calibrated',
      '',
      '| Endpoint | p50 | p95 | p99 | min | max | avg |',
      '|---|---|---|---|---|---|---|',
      ...Object.entries(results.results).map(([k, s]) => `| ${k} | ${s.p50.toFixed(2)} | ${s.p95.toFixed(2)} | ${s.p99.toFixed(2)} | ${s.min.toFixed(2)} | ${s.max.toFixed(2)} | ${s.avg.toFixed(2)} |`),
      '',
      '## C21 / §8.1 acceptance targets',
      '',
      ...Object.entries(results.targets).map(([k, v]) => `- **${k}:** ${v}`),
      '',
      '## Findings',
      '',
      ...Object.entries(results.findings).map(([k, v]) => `- **${k}:** ${v}`),
      '',
      '> The C21 PDF-generation and 50k/day production targets cannot be benchmarked because the',
      '> production proof/PDF pipeline is not implemented in the backend (no PDF library, no render',
      '> module). Only the public commerce surface (catalogue, product, track, checkout) is measured.',
      '',
    ].join('\n');

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const fs = require('fs');
    // The report dir may not exist on a fresh checkout (CI) — create it.
    fs.mkdirSync(require('path').dirname(REPORT_PATH), { recursive: true });
    fs.writeFileSync(REPORT_PATH, md, 'utf8');
    expect(fs.existsSync(REPORT_PATH)).toBe(true);
  });
});
