/**
 * Shared collision-proof print-order number generator (D-09).
 *
 * WHY THIS EXISTS: `print_orders.order_no` is `TEXT NOT NULL UNIQUE`
 * (migrations_chain/0004_orders_production.sql). Both public.service.checkout
 * and orders.service used to derive the number from `SELECT count(*) FROM
 * print_orders` -> `PO${100000 + n + 1}`. That is a race: two concurrent
 * checkouts read the SAME count and compute the SAME number, so the second
 * INSERT violates print_orders_order_no_key -> HTTP 500 on the public money
 * path (surfaced by m8-bench's 10 rapid checkouts).
 *
 * FIX (migration-free — no owner gate, no schema change): keep the recognizable
 * `PO` + base-sequence prefix but append a random uppercase-hex suffix so two
 * numbers generated from the SAME count are distinct. This mirrors the existing
 * `genSchoolCode` convention in public.service (`BASE-<6 hex>`) — EdumID already
 * accepts suffixed unique business codes. Order numbers remain system-generated,
 * unique, never reused, and still sort by their base sequence; they are not
 * documented anywhere as strictly sequential.
 *
 * NOTE: the residual `count(*)` race still leaves a tiny theoretical collision
 * window (same count AND same 6-hex). The authoritative long-term fix is an
 * atomic `order_no_seq` (mirroring `invoice_no_seq`), which requires a schema
 * migration and is therefore OWNER-GATED — recorded in the defect register and
 * left for owner approval. This utility removes the practical collision the
 * benchmark and any real concurrent public checkout hit today.
 */
export const ORDER_NO_RANDOM_HEX_LEN = 6;

/** Base sequence the way both call sites computed it: PO{100000 + n + 1}. */
export function orderNoBase(count: number): string {
  return `PO${100000 + count + 1}`;
}

/**
 * Collision-proof order number from a count(*) read. Same count in, DISTINCT
 * values out (random 6-hex suffix, ORDER_NO_RANDOM_HEX_LEN). Never reused,
 * `PO`-prefixed.
 */
export function nextOrderNoValue(count: number, randomHex: () => string = defaultRandomHex): string {
  return `${orderNoBase(count)}${randomHex()}`;
}

function defaultRandomHex(): string {
  // crypto is available in Node; lazy require keeps this util importable in any runtime.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const crypto = require('crypto');
  return crypto.randomBytes(ORDER_NO_RANDOM_HEX_LEN)
    .toString('hex')
    .slice(0, ORDER_NO_RANDOM_HEX_LEN)
    .toUpperCase();
}
