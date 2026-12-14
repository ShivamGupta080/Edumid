/**
 * RED test — D-09: print_orders.order_no unique-constraint collision (500).
 *
 * Root cause: public.service.nextOrderNo and orders.service.nextOrderNo derive
 * the order number from `count(*)+1`. Under concurrent/rapid public checkouts
 * two callers read the SAME count and compute the SAME `PO1000XX`, so the second
 * INSERT violates print_orders_order_no_key -> HTTP 500 on the money path
 * (surfaced by m8-bench: 10 rapid checkouts, 2nd+ collided).
 *
 * The contract: two order numbers generated from the SAME underlying count must
 * be DISTINCT (collision-proof), while keeping the recognizable `PO` shape.
 */
import { nextOrderNoValue, ORDER_NO_RANDOM_HEX_LEN } from './order_no.util';

describe('order_no.util — collision-proof order numbers (D-09)', () => {
  it('generates DISTINCT order numbers from the SAME count (the race that 500d checkout)', () => {
    const SAME_COUNT = 677; // both callers read count(*) -> 677 (previously both -> PO100678)
    const a = nextOrderNoValue(SAME_COUNT);
    const b = nextOrderNoValue(SAME_COUNT);
    expect(a).not.toBe(b);
  });

  it('keeps the recognizable PO shape and the base sequence in the prefix', () => {
    const v = nextOrderNoValue(0); // first order -> base PO100001
    expect(v.startsWith('PO100001')).toBe(true);
  });

  it('appends a random hex suffix of the documented length for collision resistance', () => {
    const v = nextOrderNoValue(677);
    const suffix = v.slice('PO100678'.length);
    expect(suffix).toMatch(new RegExp(`^[0-9A-F]{${ORDER_NO_RANDOM_HEX_LEN}}$`));
  });

  it('is unique across many same-count generations (no collision in a burst)', () => {
    // D-67: this used 500 draws from the REAL 6-hex generator, which is a
    // birthday-problem coin flip (~0.75% collision chance per run) — it failed
    // once and passed 4/4 isolated re-runs. Deterministic now: an injected
    // counter suffix proves the contract ("distinct whenever the suffix
    // differs") without gambling on randomness.
    let i = 0;
    const counterHex = () => (i++).toString(16).toUpperCase().padStart(ORDER_NO_RANDOM_HEX_LEN, '0');
    const set = new Set<string>();
    for (let n = 0; n < 500; n++) set.add(nextOrderNoValue(677, counterHex));
    expect(set.size).toBe(500);
  });

  it('the REAL generator still yields distinct values for a small same-count burst', () => {
    // 20 draws from a 16^6 space: collision probability ~1e-5, safe to assert.
    const set = new Set<string>();
    for (let i = 0; i < 20; i++) set.add(nextOrderNoValue(677));
    expect(set.size).toBe(20);
  });
});
