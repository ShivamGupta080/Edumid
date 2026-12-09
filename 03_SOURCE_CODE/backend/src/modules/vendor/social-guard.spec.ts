import {
  validateSocialShareContent,
  STUDENT_NAME_TOKENS,
} from './social-guard';

/**
 * Phase 1 (§20.11) P1-8 — Vendor social/share limits (owner D7, §20.7 "b").
 *
 * Owner verbatim: "b" = general posts ONLY, without names or photos. Build
 * share/social features that accept only general content and reject student
 * names, photos, or any student data.
 *
 * These tests lock the privacy guard so it cannot be silently weakened:
 *   - General (non-student) content is ALLOWED.
 *   - Any student PHOTO / media is REJECTED (D7 "no photos").
 *   - Any declared student NAME is REJECTED.
 *   - Student-identifying tokens (admission/reg no, roll, class/section,
 *     "student id") in the text are REJECTED even if not declared.
 *   - Every rejection carries a stable machine `code` + human `reason`.
 *   - The guard NEVER returns a student's data (it only says allow/reject).
 *
 * Pure function — no DB, no pool, no migration (the social_posts table is a
 * SEPARATE §17.4-gated deliverable; this guard is the enforceable control that
 * any share path must call regardless of storage).
 */

describe('validateSocialShareContent — vendor D7 general-posts-only guard', () => {
  describe('ALLOW general content', () => {
    it('allows a plain recognition post with no student reference', () => {
      const out = validateSocialShareContent({
        text: 'Our field team completed the Green Valley ID-card drive today. Great teamwork!',
      });
      expect(out.allowed).toBe(true);
    });

    it('allows general content that mentions the SCHOOL name (not a student)', () => {
      const out = validateSocialShareContent({
        text: 'Green Valley Public School card printing milestone reached.',
      });
      expect(out.allowed).toBe(true);
    });

    it('allows whitespace-only-free short general text', () => {
      const out = validateSocialShareContent({ text: 'Well done team.' });
      expect(out.allowed).toBe(true);
    });
  });

  describe('REJECT student photos / media (D7: no photos)', () => {
    it('rejects when includesStudentPhoto is true', () => {
      const out = validateSocialShareContent({
        text: 'Great drive today.',
        includesStudentPhoto: true,
      });
      expect(out.allowed).toBe(false);
      expect(out).toMatchObject({ code: 'STUDENT_PHOTO' });
      expect(out.reason).toBeTruthy();
    });

    it('rejects when any media/photo URL is attached (no photos of people)', () => {
      const out = validateSocialShareContent({
        text: 'Recognition post',
        mediaUrls: ['https://cdn.example.com/card.jpg'],
      });
      expect(out.allowed).toBe(false);
      expect(out).toMatchObject({ code: 'STUDENT_PHOTO' });
    });
  });

  describe('REJECT declared student names', () => {
    it('rejects when includesStudentName is true', () => {
      const out = validateSocialShareContent({
        text: 'Recognition post',
        includesStudentName: true,
      });
      expect(out.allowed).toBe(false);
      expect(out).toMatchObject({ code: 'STUDENT_NAME' });
    });

    it('rejects text that literally carries a known student-name token', () => {
      // The guard rejects the structural marker even without a roster lookup —
      // the caller cannot opt a student's name in by hiding it in free text.
      const text = `Award goes to ${STUDENT_NAME_TOKENS[0]}`;
      const out = validateSocialShareContent({ text });
      expect(out.allowed).toBe(false);
      expect(out).toMatchObject({ code: 'STUDENT_NAME' });
    });
  });

  describe('REJECT student-identifying data in free text (defence in depth)', () => {
    const cases: Array<[string, string]> = [
      ['admission number', 'Admission No 2026-0451 card printed.'],
      ['roll number', 'Roll no 22 received the card.'],
      ['class + section', 'Class 7-B cards dispatched today.'],
      ['student id', 'Student ID STU-2026-0091 processed.'],
      ['registration number', 'Registration number REG-8891 done.'],
    ];
    it.each(cases)('rejects %s in text', (_label, text) => {
      const out = validateSocialShareContent({ text });
      expect(out.allowed).toBe(false);
      expect(out.code).toBe('STUDENT_DATA');
      expect(out.reason).toBeTruthy();
    });
  });

  describe('contract hardening', () => {
    it('rejects empty/blank text with EMPTY_CONTENT (nothing to publish)', () => {
      const out = validateSocialShareContent({ text: '   ' });
      expect(out.allowed).toBe(false);
      expect(out).toMatchObject({ code: 'EMPTY_CONTENT' });
    });

    it('rejects a missing/null text payload', () => {
      const out = validateSocialShareContent({ text: undefined });
      expect(out.allowed).toBe(false);
      expect(out).toMatchObject({ code: 'EMPTY_CONTENT' });
    });

    it('never echoes student data back — the result carries only code+reason', () => {
      const out = validateSocialShareContent({
        text: 'Admission No 2026-0451 printed',
      });
      expect(out.allowed).toBe(false);
      const json = JSON.stringify(out);
      expect(json).not.toContain('2026-0451');
      expect(Object.keys(out).sort()).toEqual(['allowed', 'code', 'reason']);
    });

    it('photo rejection wins over student-name (most severe first)', () => {
      const out = validateSocialShareContent({
        text: 'Admission No 2026-0451',
        includesStudentPhoto: true,
        includesStudentName: true,
      });
      expect(out.code).toBe('STUDENT_PHOTO');
    });
  });
});
