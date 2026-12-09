/**
 * Phase 1 (§20.11) P1-8 — Vendor social/share privacy guard (owner D7, §20.7 "b").
 *
 * Owner decision (recorded verbatim in the Master Directive §20.7): "b" —
 * general posts ONLY, without names or photos. Any share/social content must
 * accept ONLY general content and REJECT student names, photos, or any student
 * data.
 *
 * This is the enforceable control behind that rule. It is a PURE function (no
 * pool, no DB, no migration) so it can be called by ANY share path — the
 * current `POST /vendor/social/validate-share` route, and any future persisted
 * social-posts endpoint (the `social_posts` table is a SEPARATE §17.4-gated
 * deliverable). Storage is orthogonal: the guard runs regardless.
 *
 * Detection layers (defence in depth, most-severe-first):
 *   1. STUDENT_PHOTO — the caller attached a photo/media, or declared a student
 *      photo. D7 forbids photos outright.
 *   2. STUDENT_NAME — the caller declared a student name, or the text carries a
 *      structured student-name marker (see STUDENT_NAME_TOKENS).
 *   3. STUDENT_DATA — free-text student-identifying tokens (admission no, roll
 *      no, class/section, student id, registration no), caught even when not
 *      declared.
 *   4. EMPTY_CONTENT — nothing publishable was supplied.
 *
 * HONEST LIMIT (C28 — no overclaim): arbitrary free-text person names cannot be
 * detected without a roster lookup. This guard catches DECLARED names,
 * structured name markers, and student-identifying data; it is not a person-
 * name NER. Callers that know a name/photo is present MUST set the declared
 * flags; the route enforces that the client cannot smuggle a photo/media past
 * the guard (any media => STUDENT_PHOTO). A roster-backed name check belongs to
 * the gated persisted-share feature, not this pure control.
 */

/** Structured markers whose presence signals a NAMED student in the text. */
export const STUDENT_NAME_TOKENS: readonly string[] = [
  'student name',
  'name of student',
  'student named',
  'the student,',
  's/o',
  'd/o',
];

/** Student-identifying free-text patterns (defence in depth, not declared). */
const STUDENT_DATA_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: 'admission number', re: /\badmission\s*(no|number|#)?\s*[:\-]?\s*[A-Z0-9][A-Z0-9\-]{3,}/i },
  { label: 'registration number', re: /\bregistration\s*(no|number|#)?\s*[:\-]?\s*[A-Z0-9][A-Z0-9\-]{3,}/i },
  { label: 'student id', re: /\bstudent\s*id\s*[:\-]?\s*[A-Z0-9][A-Z0-9\-]{2,}/i },
  { label: 'roll number', re: /\broll\s*(no|number|#)?\s*[:\-]?\s*\d+/i },
  { label: 'class/section', re: /\bclass\s*\d+\s*-?\s*[A-Za-z]?\b/i },
];

export type SocialShareCheck = {
  text?: string;
  includesStudentPhoto?: boolean;
  includesStudentName?: boolean;
  mediaUrls?: string[];
};

export type SocialShareVerdict = {
  allowed: boolean;
  code: 'OK' | 'STUDENT_PHOTO' | 'STUDENT_NAME' | 'STUDENT_DATA' | 'EMPTY_CONTENT';
  reason: string;
};

function reject(code: SocialShareVerdict['code'], reason: string): SocialShareVerdict {
  return { allowed: false, code, reason };
}

/**
 * Decide whether a vendor social/share payload is publishable under owner D7.
 * Returns `{ allowed: true, code: 'OK', ... }` for general content, otherwise a
 * stable machine `code` + human `reason`. NEVER echoes the offending student
 * data back — the verdict carries only allowed/code/reason.
 */
export function validateSocialShareContent(check: SocialShareCheck): SocialShareVerdict {
  const text = typeof check?.text === 'string' ? check.text : '';
  const hasMedia = Array.isArray(check?.mediaUrls) && check.mediaUrls.length > 0;

  // 1. Photos / media — D7 forbids photos outright (most severe).
  if (check?.includesStudentPhoto || hasMedia) {
    return reject(
      'STUDENT_PHOTO',
      'Photos and media are not allowed in vendor social posts (owner policy: general posts only, no photos). Remove the image and publish text-only.',
    );
  }

  // 2. Declared or structurally-marked student name.
  if (check?.includesStudentName) {
    return reject(
      'STUDENT_NAME',
      'Student names are not allowed in vendor social posts (owner policy: general posts only, no names). Publish a general post instead.',
    );
  }
  const lower = text.toLowerCase();
  const nameToken = STUDENT_NAME_TOKENS.find((t) => lower.includes(t));
  if (nameToken) {
    return reject(
      'STUDENT_NAME',
      'The post appears to name a student. Vendor social posts must be general only — remove the student name.',
    );
  }

  // 3. Student-identifying data in free text.
  const dataHit = STUDENT_DATA_PATTERNS.find((p) => p.re.test(text));
  if (dataHit) {
    return reject(
      'STUDENT_DATA',
      `The post contains student-identifying data (${dataHit.label}). Vendor social posts must not include student names, IDs, admission/roll numbers, or class details.`,
    );
  }

  // 4. Nothing publishable.
  if (!text.trim()) {
    return reject('EMPTY_CONTENT', 'Nothing to publish — the post text is empty.');
  }

  return { allowed: true, code: 'OK', reason: 'General content — allowed.' };
}
