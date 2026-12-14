import * as fs from 'fs';
import * as path from 'path';

/**
 * D-68 — e2e harness contract (per-test timeout).
 *
 * `test/jest-e2e.json` declared no `testTimeout`, so every spec without a local
 * `jest.setTimeout` (35 of the 43 suites) inherited jest's 5 000 ms default. Those
 * specs do 4 × argon2 plus a 10–15 call HTTP chain (delivery's full chain measured
 * 2 223 ms on an idle box), so under load they crossed 5 s and failed with
 * `Exceeded timeout of 5000 ms for a test` — load-dependent, which is why the
 * failing suites' identity changed between runs while each passed isolated.
 */
describe('e2e harness contract (D-68)', () => {
  const configPath = path.join(__dirname, 'jest-e2e.json');

  it('sets the documented 60s per-test timeout in jest-e2e.json', () => {
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    // Exact value, not a floor: 60s is the repo convention (the 8 specs that
    // already set a local jest.setTimeout use 60000; auth-session uses 120000),
    // and a silent drift back to a small value is exactly the D-68 regression.
    expect(cfg.testTimeout).toBe(60000);
  });

  it('a 5.5s operation does not trip the per-test timeout', async () => {
    // No explicit timeout argument on purpose: this must pass on the CONFIG value.
    const started = Date.now();
    await new Promise((resolve) => setTimeout(resolve, 5500));
    expect(Date.now() - started).toBeGreaterThanOrEqual(5000);
  });
});
