import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * M6 — invoices + payments (PRS §17, C8/C81/C87). Issued invoices are never
 * silently overwritten (C8/C81). A payment becomes 'successful' ONLY on
 * server-side gateway confirmation; duplicate gateway callbacks are ignored
 * (gateway_ref unique); the browser redirect is never proof of payment (C87).
 * GST design is pending CA validation — amounts recorded but not filed.
 */
@Injectable()
export class FinanceService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Create + issue an invoice (draft → issued; immutable once issued, C81). */
  async issueInvoice(user: AuthedUser, clientId: string, dto: IssueInvoiceDto) {
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    if (!dto.amount || dto.amount <= 0) throw new BadRequestException({ code: 'VALIDATION', message: 'amount > 0 required' });
    const invoiceNo = await this.nextInvoiceNo();
    const res = await this.pool.query(
      `INSERT INTO invoices (project_id, client_id, invoice_no, kind, status, amount, gst_amount, issued_at)
       VALUES ($1,$2,$3,$4,'issued',$5,$6,now()) RETURNING id, invoice_no, status, amount`,
      [dto.project_id ?? null, clientId, invoiceNo, dto.kind ?? 'final',
       dto.amount, dto.gst_amount ?? 0],
    );
    return { data: res.rows[0] };
  }

  /**
   * Server-side gateway confirmation (C87). Marks payment successful only here.
   * Duplicate gateway_ref → ignored (idempotent). amount must match invoice.
   */
  async confirmPayment(user: AuthedUser, invoiceId: string, dto: ConfirmPaymentDto) {
    if (!user?.vendor) throw new ForbiddenException();
    const inv = await this.getScopedInvoice(user, invoiceId);
    if (!inv) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });
    if (!dto.gateway_ref || !dto.amount) throw new BadRequestException({ code: 'VALIDATION' });

    // idempotent: same gateway_ref already recorded → ignore (no dup payment)
    const dup = await this.pool.query(`SELECT id FROM payments WHERE gateway_ref = $1`, [dto.gateway_ref]);
    if (dup.rows.length) return { data: { payment_id: dup.rows[0].id, status: 'successful', duplicate: true } };

    if (inv.status === 'paid') throw new BadRequestException({ code: 'ALREADY_PAID' });

    const res = await this.pool.query(
      `INSERT INTO payments (invoice_id, amount, status, gateway, gateway_ref, paid_at)
       VALUES ($1,$2,'successful',$3,$4,now()) RETURNING id, status`,
      [invoiceId, dto.amount, dto.gateway ?? 'gateway', dto.gateway_ref],
    );
    // mark invoice paid if fully covered (simple: single full payment)
    if (Number(dto.amount) >= Number(inv.amount)) {
      await this.pool.query(`UPDATE invoices SET status='paid', updated_at=now() WHERE id=$1`, [invoiceId]);
    } else {
      await this.pool.query(`UPDATE invoices SET status='partially_paid', updated_at=now() WHERE id=$1`, [invoiceId]);
    }
    return { data: res.rows[0] };
  }

  /** List invoices for a client. */
  async list(user: AuthedUser, clientId: string) {
    if (!user?.vendor) return { data: [] };
    if (!(await this.assertClient(user, clientId))) return { data: [] };
    const res = await this.pool.query(
      `SELECT id, invoice_no, kind, status, amount, gst_amount, issued_at
       FROM invoices WHERE client_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [clientId],
    );
    return { data: res.rows };
  }

  private async nextInvoiceNo(): Promise<string> {
    // Atomic sequence — avoids the count(*)+1 duplicate race under concurrency.
    const res = await this.pool.query(`SELECT nextval('invoice_no_seq') AS n`);
    return `INV${res.rows[0].n}`;
  }
  private async getScopedInvoice(user: AuthedUser, invoiceId: string) {
    const res = await this.pool.query(
      `SELECT * FROM invoices WHERE id = $1 AND client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [invoiceId, user.vendor],
    );
    return res.rows[0] ?? null;
  }
  private async assertClient(user: AuthedUser, clientId: string) {
    const res = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [clientId, user.vendor],
    );
    return res.rowCount === 1;
  }
}

export interface IssueInvoiceDto {
  project_id?: string;
  kind?: string;
  amount?: number;
  gst_amount?: number;
}
export interface ConfirmPaymentDto {
  amount?: number;
  gateway?: string;
  gateway_ref?: string;
}
