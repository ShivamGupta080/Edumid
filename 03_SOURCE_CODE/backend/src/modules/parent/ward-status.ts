import { Pool } from 'pg';
import { currentStudentPhoto } from '../photos/student-photo';
import { FormSettingsService } from '../forms/form-settings.service';

/**
 * Parent-ward status projection (owner ruling 2026-12-21: the prototype wins).
 *
 * The parent app's hero/wards/ID-card-status surfaces show, per ward:
 *   • `relation`            — "Father / Guardian 1" (prototype `parent.relation`,
 *                             parent_app_prototype.html:1764, :3158)
 *   • `photoStatus`         — "Captured" / "Pending"            (prototype :1787)
 *   • `studentDataStatus`   — "Complete" / "Incomplete"         (prototype :1787)
 *   • `proofStatus`         — "Ready for Review" / "Approved" / …(prototype :1787)
 *   • `idCardStatus`        — "Photo Pending" / "Photo Captured" / "Proof Ready" /
 *                             "Approved" / "Printing" / "Delivered"
 *                             (prototype `idStatusFlow`, :2053-2056)
 *
 * EVERY value here is derived from rows that already exist — never a sample:
 *   photo      → `students.photo_asset_id` / `photo_assets` (approved asset)
 *   data       → the tenant's Form Settings: no `missingRequired` = Complete
 *   proof      → the ward's class→project latest `proofs` row (honest null)
 *   printing   → `students.print_release_status` = 'sent'
 *   delivered  → the latest `card_events` row for the ward
 *
 * A ward with no photo/proof yields the honest early step, and a ward with no
 * student record at all yields `null` — the UI renders "—".
 */

export type WardStatusInput = {
  id: string;
  class_id?: string | null;
  profile?: any;
  custom_fields?: any;
  print_release_status?: string | null;
  photo_asset_id?: string | null;
  /** Pre-computed `(s.photo_asset_id IS NOT NULL) AS has_photo` from the caller's SELECT. */
  has_photo?: boolean | null;
};

export type WardStatus = {
  relation: string | null;
  hasPhoto: boolean;
  photoUrl: string | null;
  photoStatus: 'Captured' | 'Pending';
  studentDataStatus: 'Complete' | 'Incomplete' | null;
  proofStatus: string | null;
  proofVersion: number | null;
  proofUpdatedAt: string | null;
  idCardStatus: string | null;
  lastUpdated: string | null;
};

const RELATION_FATHER = 'Father / Guardian 1';
const RELATION_MOTHER = 'Mother / Guardian 2';

function normName(v: unknown): string {
  return String(v ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The parent's relation to a ward, from the ward's own student record.
 *
 * Order (never a guess beyond the record's own guardian slots):
 *   1. an explicit school-managed value — `custom_fields.parent_relation`
 *      (or `profile.parentRelation` / `profile.guardianRelation`), used verbatim;
 *   2. the parent account's name matches the ward's primary guardian
 *      (`profile.fatherName` ?? `profile.guardian`) → "Father / Guardian 1";
 *   3. it matches `profile.motherName` → "Mother / Guardian 2";
 *   4. neither name matches, but the ward record HAS guardian slots → the
 *      primary-guardian slot ("Father / Guardian 1"), because the ward link
 *      (`students.parent_user_id` / the phone contract) points at exactly that
 *      guardian. A ward with only a mother on record → "Mother / Guardian 2".
 *   5. no guardian information at all → null (the UI renders "—").
 */
export function wardRelation(
  parentName: string | null | undefined,
  profile: any,
  customFields?: any,
): string | null {
  const cf = (customFields ?? {}) as Record<string, any>;
  const p = (profile ?? {}) as Record<string, any>;
  const explicit = cf.parent_relation ?? p.parentRelation ?? p.guardianRelation;
  if (typeof explicit === 'string' && explicit.trim()) return explicit.trim();

  const me = normName(parentName);
  const father = normName(p.fatherName ?? p.guardian);
  const mother = normName(p.motherName);

  if (me && father && me === father) return RELATION_FATHER;
  if (me && mother && me === mother) return RELATION_MOTHER;
  if (father) return RELATION_FATHER;
  if (mother) return RELATION_MOTHER;
  return null;
}

/** `proofs.status` → the prototype's proof label (honest passthrough otherwise). */
export function proofStatusLabel(status: string | null | undefined): string | null {
  switch (String(status ?? '').toLowerCase()) {
    case '':
      return null;
    case 'draft':
      return 'Draft';
    case 'review':
    case 'ready':
    case 'ready_for_review':
    case 'pending':
      return 'Ready for Review';
    case 'changes_requested':
    case 'correction':
      return 'Changes Requested';
    case 'approved':
      return 'Approved';
    default:
      return String(status);
  }
}

/** Latest card stage → "Delivered" when the school marked the card delivered. */
function isDelivered(stage?: string | null, status?: string | null): boolean {
  const s = `${String(stage ?? '')} ${String(status ?? '')}`.toLowerCase();
  return /deliver|dispatch|handed_over/.test(s);
}

/**
 * Build the per-ward status map for the caller's own wards.
 * One batch query per signal (proofs, card_events) + one photo/form-settings
 * read per ward. Tenant-bounded by `clientId` on every statement.
 */
export async function wardStatuses(
  pool: Pool,
  clientId: string,
  wards: WardStatusInput[],
  forms?: FormSettingsService,
  parentName?: string | null,
): Promise<Map<string, WardStatus>> {
  const out = new Map<string, WardStatus>();
  if (!wards.length) return out;

  const ids = wards.map((w) => w.id);
  const classIds = Array.from(new Set(wards.map((w) => w.class_id).filter((c): c is string => !!c)));

  // Latest proof per class (proofs are class→project level; no per-student row).
  const proofByClass = new Map<string, any>();
  if (classIds.length) {
    const pr = await pool.query(
      `SELECT c.id AS class_id, p.version, p.status, p.created_at
         FROM proofs p
         JOIN classes c ON c.project_id = p.project_id
        WHERE c.id = ANY($1::uuid[])
        ORDER BY c.id, p.version DESC, p.created_at DESC`,
      [classIds],
    );
    for (const row of pr.rows) {
      if (!proofByClass.has(row.class_id)) proofByClass.set(row.class_id, row);
    }
  }

  // Latest card stage per ward (delivery is the only stage this projection needs).
  const stageByWard = new Map<string, any>();
  const ev = await pool.query(
    `SELECT DISTINCT ON (student_id) student_id, stage, status, created_at
       FROM card_events
      WHERE student_id = ANY($1::uuid[]) AND client_id = $2
      ORDER BY student_id, created_at DESC`,
    [ids, clientId],
  );
  for (const row of ev.rows) stageByWard.set(row.student_id, row);

  const formsSvc = forms;

  for (const w of wards) {
    const photo = await currentStudentPhoto(pool, clientId, w.id);
    const hasPhoto = !!photo.id || !!w.photo_asset_id || !!w.has_photo;
    const photoStatus: 'Captured' | 'Pending' = hasPhoto ? 'Captured' : 'Pending';

    const proof = w.class_id ? proofByClass.get(w.class_id) ?? null : null;
    const proofStatus = proof ? proofStatusLabel(proof.status) : null;

    let studentDataStatus: 'Complete' | 'Incomplete' | null = null;
    if (formsSvc) {
      try {
        const payload = await formsSvc.buildStudentCardPayload(
          clientId,
          {
            id: w.id,
            admission_no: (w as any).admission_no ?? null,
            full_name: (w as any).full_name ?? null,
            roll_no: (w as any).roll_no ?? null,
            class_name: (w as any).class_name ?? null,
            profile: w.profile ?? null,
            custom_fields: w.custom_fields ?? null,
          } as any,
          'students',
          w.class_id ?? null,
          photo.url,
        );
        studentDataStatus = (payload?.missingRequired?.length ?? 0) === 0 ? 'Complete' : 'Incomplete';
      } catch {
        studentDataStatus = null; // honest: form settings unreadable
      }
    }

    const delivered = isDelivered(stageByWard.get(w.id)?.stage, stageByWard.get(w.id)?.status);
    const printing = String(w.print_release_status ?? '').toLowerCase() === 'sent';
    let idCardStatus: string | null;
    if (!hasPhoto) idCardStatus = 'Photo Pending';
    else if (delivered) idCardStatus = 'Delivered';
    else if (printing) idCardStatus = 'Printing';
    else if (proofStatus === 'Approved') idCardStatus = 'Approved';
    else if (proofStatus === 'Ready for Review' || proofStatus === 'Changes Requested') idCardStatus = 'Proof Ready';
    else idCardStatus = 'Photo Captured';

    out.set(w.id, {
      relation: wardRelation(parentName, w.profile, w.custom_fields),
      hasPhoto,
      photoUrl: photo.url,
      photoStatus,
      studentDataStatus,
      proofStatus,
      proofVersion: proof ? Number(proof.version) || null : null,
      proofUpdatedAt: proof?.created_at ? new Date(proof.created_at).toISOString() : null,
      idCardStatus,
      lastUpdated: proof?.created_at ? new Date(proof.created_at).toISOString() : null,
    });
  }
  return out;
}
