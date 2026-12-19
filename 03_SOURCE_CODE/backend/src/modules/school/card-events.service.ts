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
}

@Injectable()
export class CardEventsService {
  private readonly log = new Logger(CardEventsService.name);

  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Append ONE card event. Never throws. */
  async recordCardEvent(e: CardEventInput): Promise<void> {
    if (!e?.studentId || !e?.clientId) return;
    try {
      await this.pool.query(
        `INSERT INTO card_events (student_id, client_id, stage, status, actor_id, note)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [e.studentId, e.clientId, e.stage, e.status ?? 'done', e.actorId ?? null, e.note ?? null],
      );
    } catch (err) {
      this.log.warn(`card_events insert failed for ${e.studentId}: ${(err as Error)?.message}`);
    }
  }

  /** Append the same event to many students (a batch receipt / class action). */
  async recordMany(studentIds: string[], base: Omit<CardEventInput, 'studentId'>): Promise<void> {
    for (const id of studentIds ?? []) {
      await this.recordCardEvent({ ...base, studentId: id });
    }
  }
}
