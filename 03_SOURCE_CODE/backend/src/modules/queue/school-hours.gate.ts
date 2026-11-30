/**
 * School-hours concurrency gate (M4, C20).
 *
 * The user's requirement: 1 core during school time, 2 cores after school time.
 * Pure function of `now` — no side effects, no worker restart. The BullMQ
 * worker re-reads the gate before each job so a job arriving at a school-hours
 * boundary gets the CURRENT value, never a stale one.
 */
export class SchoolHoursGate {
  constructor(
    private readonly start: string, // 'HH:MM' (inclusive)
    private readonly end: string, // 'HH:MM' (exclusive)
    private readonly schoolCores: number,
    private readonly afterCores: number,
  ) {}

  /** Returns the allowed concurrency for the given moment (local time). */
  maxConcurrent(now: Date = new Date()): number {
    const cur = now.getHours() * 60 + now.getMinutes();
    const [sh, sm] = this.start.split(':').map(Number);
    const [eh, em] = this.end.split(':').map(Number);
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;
    // start inclusive, end exclusive → boundary at start is school, at end is after.
    return cur >= startMin && cur < endMin ? this.schoolCores : this.afterCores;
  }
}
