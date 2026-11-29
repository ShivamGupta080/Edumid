import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { CardsService } from '../cards/cards.service';
import { buildIdCardPdf } from './id-card.pdf';
import { mintCardToken, verifyCardToken } from './card-token';

/**
 * M-release — Student identity (PRS §15.3 "Student ID" + §15.4). Read-only.
 *
 *  GET /api/student/id-card        render-ready digital ID (auth: student/Principal)
 *  GET /api/student/id-card/pdf    watermarked "Digital Copy" PDF
 *  GET /api/student/vcard          .vcf download (institution + helpline + ID)
 *  GET /api/verify-card/:token     PUBLIC, read-only QR/share verification
 *
 * PII rules (C28 / §15.4): server-side DTO projections withhold parent phone,
 * address and DOB. The PUBLIC verification endpoint returns only the approved
 * public fields (enrolment status, name, admission number, photo, class /
 * academic year) — never DOB or parent contact. vCard includes the institution
 * contact + emergency helpline + essential student identification, and does NOT
 * include parent phone (flagged for privacy review in §15.4).
 */
@Injectable()
export class StudentIdentityService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly cards: CardsService,
  ) {}

  /** Resolve the student a caller may view, strictly within their own client. */
  private async resolveStudentId(user: AuthedUser, requested?: string): Promise<string | null> {
    if (!user?.client) return null;
    const cid = user.client;
    if (requested) {
      // A non-student (Principal/teacher/staff) may view any student in their school.
      if (user.role === 'student') return null; // a student cannot view another student
      const r = await this.pool.query(
        `SELECT id FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
        [requested, cid],
      );
      return r.rows[0]?.id ?? null;
    }
    // No id requested: a student resolves to their OWN record (user id = student id).
    if (user.role === 'student') {
      const r = await this.pool.query(
        `SELECT id FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
        [user.sub, cid],
      );
      return r.rows[0]?.id ?? null;
    }
    return null;
  }

  private async clientName(clientId: string): Promise<string> {
    const r = await this.pool.query(`SELECT name FROM clients WHERE id = $1`, [clientId]);
    return r.rows[0]?.name ?? 'Institution';
  }

  /** GET /api/student/id-card */
  async getIdCard(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const bundle = await this.cards.getCardBundle(user.client!, studentId);
    if (!bundle) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const token = mintCardToken(studentId, user.client!);
    return {
      data: {
        ...bundle,
        // Time-limited, HMAC-signed verification link payload (§15.4 share).
        verification_token: token,
        verify_url: `/api/verify-card/${token}`,
      },
    };
  }

  /** GET /api/student/id-card/pdf — watermarked digital copy. */
  async getIdCardPdf(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const bundle = await this.cards.getCardBundle(user.client!, studentId);
    if (!bundle) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const institution = await this.clientName(user.client!);
    const card = bundle.card as { fields: Array<{ key: string; text: string }> };
    const byKey = Object.fromEntries(card.fields.map((f) => [f.key, f.text]));
    const pdf = buildIdCardPdf({
      institution,
      name: bundle.student.full_name,
      admissionNo: bundle.student.admission_no ?? '',
      classLabel: byKey['class'] ?? '',
      validTill: byKey['valid_till'] ?? '',
    });
    return { pdf, filename: `id-card-${bundle.student.admission_no ?? studentId}.pdf` };
  }

  /** GET /api/student/vcard — .vcf (C28: no parent phone/address/DOB). */
  async getVcard(user: AuthedUser, requestedStudentId?: string) {
    const studentId = await this.resolveStudentId(user, requestedStudentId);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const s = await this.pool.query(
      `SELECT id, admission_no, roll_no, full_name, profile, custom_fields
       FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [studentId, user.client!],
    );
    if (!s.rows.length) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    const st = s.rows[0];
    const institution = await this.clientName(user.client!);
    const profile = (st.profile ?? {}) as Record<string, any>;
    const classLabel = profile.class_name ?? profile.grade ?? '';
    // Deliberately NO parent phone / address / DOB here (C28, §15.4 privacy review).
    const vcard = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:${st.full_name ?? ''};;;;`,
      `FN:${st.full_name ?? ''}`,
      `ORG:${institution}`,
      `TITLE:Student`,
      `X-ADMISSION-NO:${st.admission_no ?? ''}`,
      `X-ROLL-NO:${st.roll_no ?? ''}`,
      `X-CLASS:${classLabel}`,
      `NOTE:Institution:${institution}`,
      'X-EMERGENCY-HELPLINE:+91-1800-000-000',
      'END:VCARD',
    ].join('\r\n');
    return { vcard, filename: `${(st.full_name ?? 'student').replace(/[^A-Za-z0-9]+/g, '_')}.vcf` };
  }

  /**
   * GET /api/verify-card/:token — PUBLIC, read-only. Returns ONLY the approved
   * public projection (no DOB, no parent contact — C28/§15.4). Invalid or
   * expired token → null (controller maps to 401).
   */
  async verifyCard(token: string) {
    const payload = verifyCardToken(token);
    if (!payload) return null;
    const r = await this.pool.query(
      `SELECT s.id, s.admission_no, s.full_name, s.status, s.profile, s.custom_fields,
              c.name AS client_name, pa.processed_url AS photo_url, pa.original_url AS photo_orig
         FROM students s
         JOIN clients c ON c.id = s.client_id
         LEFT JOIN photo_assets pa ON pa.match_key = s.id::text AND pa.review_status = 'approved'
        WHERE s.id = $1 AND s.client_id = $2 AND s.deleted_at IS NULL
        ORDER BY pa.created_at DESC NULLS LAST
        LIMIT 1`,
      [payload.sid, payload.cid],
    );
    const st = r.rows[0];
    if (!st) return null;
    const profile = (st.profile ?? {}) as Record<string, any>;
    return {
      valid: true,
      data: {
        // Public fields only (PRS §15.4: "the exact public fields need privacy
        // approval" — we expose the minimum: status, name, admission, photo, class).
        name: st.full_name,
        admission_no: st.admission_no,
        enrolment_status: st.status,
        class: profile.class_name ?? profile.grade ?? null,
        academic_year: profile.academic_year ?? profile.year ?? null,
        institution: st.client_name,
        photo_url: st.photo_url ?? st.photo_orig ?? null,
      },
    };
  }
}
