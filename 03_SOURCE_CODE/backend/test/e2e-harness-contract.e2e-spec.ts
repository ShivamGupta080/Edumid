import * as fs from 'fs';
import * as path from 'path';

/**
 * D-68 — e2e harness contract (per-test timeout).
 *
 * Root cause proven in run 170: `test/jest-e2e.json` set NO `testTimeout`, so every
 * e2e test inherited jest's 5 000 ms default. The suite's real tests do 4 × argon2
 * (~0.5–1.5 s each) plus a 10–15 call HTTP chain (delivery full chain ≈ 2.2 s on an
 * idle box), so under load they cross 5 s and fail with
 * `Exceeded timeout of 5000 ms for a test`. That is load-dependent, so the failing
 * suites' identity changes between runs and every one of them passes isolated —
 * exactly the symptom filed as D-68 ("full-e2e pollution"). It was NOT shared-DB
 * pollution: a 4-worker full run produced 11 failures and ALL 11 were 5 s timeouts,
 * zero assertion mismatches.
 *
 * This spec pins the harness contract so the 5 s cap cannot come back:
 *  (1) the config declares a load-tolerant timeout;
 *  (2) a 5.5 s operation really does survive (behavioural proof, no explicit
 *      per-test timeout argument, so it exercises the CONFIG value).
 */
describe('e2e harness contract (D-68)', () => {
  const configPath = path.join(__dirname, 'jest-e2e.json');

  it('declares a load-tolerant per-test timeout (>= 30s) in jest-e2e.json', () => {
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    expect(typeof cfg.testTimeout).toBe('number');
    expect(cfg.testTimeout).toBeGreaterThanOrEqual(30000);
  });

  it('a 5.5s operation does not trip the per-test timeout', async () => {
    // No explicit timeout argument on purpose: this must pass on the CONFIG value.
    const started = Date.now();
    await new Promise((resolve) => setTimeout(resolve, 5500));
    expect(Date.now() - started).toBeGreaterThanOrEqual(5000);
  });
});
