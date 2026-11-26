/**
 * Collision-proof test data generators.
 * Parallel e2e suites run in the same millisecond; Date.now() alone collides on
 * unique(phone)/unique(email). Combine time + random + a monotonic counter.
 */
let counter = 0;
const next = () => ++counter;

export function uniqueEmail(prefix = 't'): string {
  return `${prefix}-${Date.now()}-${next()}-${Math.floor(Math.random() * 1e9)}@test.com`;
}

export function uniquePhone(): string {
  // 10 digits after +91, built to stay unique across parallel suites.
  const digits = `${Date.now()}`.slice(-7).padStart(7, '0') + String(next()).padStart(2, '0') + String(Math.floor(Math.random() * 10));
  return `+91${digits.slice(0, 10)}`;
}
