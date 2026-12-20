import { Injectable, Inject, Logger } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';

/**
 * BW3 — per-student ID-card stage history (append-only `card_events`).
 *
 * ONE write helper (`recordCardEvent`) is the only way a card event enters the
 * table, so the tracker's "Card Status History" (tracker_mobile.html) can never
 * miss a stage change. Call it from every card stage/status transition:
 *   send-print, receipt confirm, reprint raise, correction, photo, status.
 *
 * Failure policy: a history write must NEVER break the business write it
 * records (a printed card does not fail because the audit table hiccupped), so
 * errors are logged and swallowed. The append-only table has no UPDATE/DELETE
 * path in the app.
 */
export interface CardEventInput {
  studentId: string;
  clientId: string;
  /** data|photo|send_print|receipt|reprint|correction|status */
  stage: string;
  /** done|sent|received|raised|... (free text, stage-specific) */
  status?: string;
  actorId?: string | null;
  note?: string | null;
  /** Stage-specific structured metadata (e.g. send_print clarifications). */
  meta?: Record<string, unknown> | null;
}

@Injectable()
export class CardEventsService {
  private readonly log = new Logger(CardEventsService.name);

  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Append ONE card event. Never throws. */
  async recordCardEvent(e: CardEventInput): Promise<void> {
    if (!e?.studentId || !e?.clientId) return;
    const meta = e.meta ? JSON.stringify(e.meta) : null;
    try {
      await this.pool.query(
        `INSERT INTO card_events (student_id, client_id, stage, status, actor_id, note, meta)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [e.studentId, e.clientId, e.stage, e.status ?? 'done', e.actorId ?? null, e.note ?? null, meta],
      );
    } catch (err) {
      this.log.warn(`card_events insert failed for ${e.studentId}: ${(err as Error)?.message}`);
      // Pre-0071 database (no `meta` column): keep the history row, drop the meta.
      try {
        await this.pool.query(
          `INSERT INTO card_events (student_id, client_id, stage, status, actor_id, note)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [e.studentId, e.clientId, e.stage, e.status ?? 'done', e.actorId ?? null, e.note ?? null],
        );
      } catch (err2) {
        this.log.warn(`card_events retry failed for ${e.studentId}: ${(err2 as Error)?.message}`);
      }
    }
  }

  /** Append the same event to many students (a batch receipt / class action). */
  async recordMany(studentIds: string[], base: Omit<CardEventInput, 'studentId'>): Promise<void> {
    for (const id of studentIds ?? []) {
      await this.recordCardEvent({ ...base, studentId: id });
    }
  }

  /**
   * Read ONE student's card stage history, tenant-bounded (the read half used by
   * the end-recipient surfaces: `GET /student/id-card/events` and the school
   * tracker). Append-only: this never derives or invents an event, and the
   * `client_id` predicate is mandatory so a caller can never read another
   * school's row. `actorName` is resolved for a school-side reader only —
   * end recipients get the stage/status/time, never the staff identity.
   */
  async listForStudent(
    studentId: string,
    clientId: string,
    opts: { withActor?: boolean } = {},
  ): Promise<
    Array<{
      stage: string;
      status: string;
      actorId: string | null;
      actorName: string | null;
      note: string | null;
      at: Date | string;
    }>
  > {
    const r = await this.pool.query(
      opts.withActor
        ? `SELECT ce.stage, ce.status, ce.actor_id, u.full_name AS actor_name, ce.note, ce.created_at
             FROM card_events ce
             LEFT JOIN users u ON u.id = ce.actor_id
            WHERE ce.student_id = $1 AND ce.client_id = $2
            ORDER BY ce.created_at ASC, ce.id ASC
            LIMIT 500`
        : `SELECT ce.stage, ce.status, ce.note, ce.created_at
             FROM card_events ce
            WHERE ce.student_id = $1 AND ce.client_id = $2
            ORDER BY ce.created_at ASC, ce.id ASC
            LIMIT 500`,
      [studentId, clientId],
    );
    return r.rows.map((x: any) => ({
      stage: x.stage,
      status: x.status,
      actorId: opts.withActor ? (x.actor_id ?? null) : null,
      actorName: opts.withActor ? (x.actor_name ?? (x.actor_id ? null : 'System')) : null,
      note: x.note ?? null,
      at: x.created_at,
    }));
  }
}
