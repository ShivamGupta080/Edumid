/// Prototype CONSTANTS + real-row helpers for the EdumID Designer / Pre-Press
/// app (`02_DESIGN/Mobile_Design/designer_app_prototype.html`).
///
/// DELIBERATELY NOT DATA. The prototype's `D_ME` persona (Ravi Menon /
/// Greenwood / DSN-1042) and its `D_PROJECTS` / `D_TEMPLATES` / `D_PROOFS` /
/// `D_CORRECTIONS` / `D_ACTIVITY` sample rows were REMOVED from this file: the
/// live identity now comes from `GET /vendor/profile` and every list comes from
/// a real vendor-scoped read (see `DsState.live*`). A screen with no rows shows
/// an HONEST empty state — never a sample name, count or badge.
///
/// What stays here is UI TRUTH copied from the prototype: the variable-field
/// list, the test-sample edge cases, the export checklist and the pre-press
/// check labels — these are the prototype's own design configuration, not
/// school data.
library;

/// One prototype variable field (`.list-item` in the artwork workspace).
class DsField {
  const DsField({
    required this.id,
    required this.label,
    required this.source,
    required this.font,
    required this.size,
    required this.fit,
    this.mask,
    this.optional = false,
  });
  final String id;
  final String label;
  final String source;
  final String font;
  final String size;
  final String fit;
  final String? mask;
  final bool optional;
}

/// One prototype test sample (edge case used to preview the canvas).
class DsSample {
  const DsSample({required this.id, required this.name, required this.note});
  final String id;
  final String name;
  final String note;
}

/// One export checklist row (`.check-row`); [ro] = auto item (proof gate).
class DsExportCheck {
  const DsExportCheck({required this.id, required this.label, this.ro = false});
  final String id;
  final String label;
  final bool ro;
}

/// One pre-press check LABEL from the prototype (`D_CHECKS`). The prototype's
/// pass/fail STATE is not carried over: no validation-run endpoint is exposed to
/// the designer role, so every row renders "not run" instead of a fabricated
/// result.
class DsCheck {
  const DsCheck({required this.id, required this.label, required this.sev});
  final String id;
  final String label;
  final String sev; // Blocking | Warning | Info
}

/// The prototype's `D_RULE` — real product rules behind the locked affordances.
class DsRule {
  const DsRule._();
  static const approve =
      'Principal approves / rejects proofs (C36) — Designer can only generate & send proofs';
  static const rate =
      'Rate / price setting belongs to Vendor & Accounts — not the Designer';
  static const harddelete =
      'Permanent delete is Super Admin only (C6 / C33) — soft-delete elsewhere';
}

/// Prototype UI constants (design configuration, not school data).
class DesignerData {
  DesignerData._();

  static const String roleLabel = 'Designer / Pre-Press';

  static const List<DsField> fields = [
    DsField(id: 'f-name', label: 'Student Name', source: 'name', font: 'Barlow', size: '11 pt', fit: 'Shrink to fit'),
    DsField(id: 'f-class', label: 'Class / Section', source: 'class', font: 'Barlow', size: '9 pt', fit: 'Wrap'),
    DsField(id: 'f-adm', label: 'Admission No.', source: 'admission_no', font: 'Roboto Flex', size: '9 pt', fit: 'Truncate'),
    DsField(id: 'f-photo', label: 'Photo', source: 'photo', font: '—', size: '—', fit: 'Mask · rounded', mask: 'Rounded'),
    DsField(id: 'f-addr', label: 'Address', source: 'address', font: 'Barlow', size: '7 pt', fit: 'Wrap'),
    DsField(id: 'f-trans', label: 'Transport Route', source: 'transport', font: 'Barlow', size: '7 pt', fit: 'Truncate', optional: true),
    DsField(id: 'f-blood', label: 'Blood Group', source: 'custom:blood_group', font: 'Barlow', size: '7 pt', fit: 'Truncate', optional: true),
  ];

  static const List<DsSample> samples = [
    DsSample(id: 's-long', name: 'Longest name', note: 'fit stress'),
    DsSample(id: 's-nophoto', name: 'No photo', note: 'fallback silhouette'),
    DsSample(id: 's-missing', name: 'Missing optional field', note: 'Transport —'),
    DsSample(id: 's-typical', name: 'Typical record', note: 'baseline'),
  ];

  static const List<DsCheck> checks = [
    DsCheck(id: 'chk-fonts', label: 'Fonts embedded', sev: 'Blocking'),
    DsCheck(id: 'chk-safe', label: 'Text within safe zone', sev: 'Blocking'),
    DsCheck(id: 'chk-bleed', label: 'Bleed present', sev: 'Blocking'),
    DsCheck(id: 'chk-trim', label: 'Trim size correct', sev: 'Blocking'),
    DsCheck(id: 'chk-dpi', label: 'Photo resolution ≥ 300 dpi', sev: 'Blocking'),
    DsCheck(id: 'chk-col', label: 'Colour space per spec', sev: 'Info'),
    DsCheck(id: 'chk-photo', label: 'No missing photos', sev: 'Warning'),
    DsCheck(id: 'chk-rules', label: 'No unmatched rules', sev: 'Blocking'),
  ];

  static const List<DsExportCheck> exportChecks = [
    DsExportCheck(id: 'ec-proof', label: 'Proof Approved / Locked', ro: true),
    DsExportCheck(id: 'ec-naming', label: 'File naming template set'),
    DsExportCheck(id: 'ec-scope', label: 'Batch scope chosen'),
    DsExportCheck(id: 'ec-cut', label: 'Cut-lines setting confirmed'),
    DsExportCheck(id: 'ec-spec', label: 'Output format matches production spec'),
  ];
}

/// Helpers that turn a REAL row into prototype vocabulary — never the reverse.
class DsFmt {
  DsFmt._();

  /// Initials for the hero avatar; `—` when the name is absent (C28).
  static String initials(String? name) {
    final n = (name ?? '').trim();
    if (n.isEmpty) return '—';
    return n
        .split(RegExp(r'\s+'))
        .where((w) => w.isNotEmpty)
        .take(2)
        .map((w) => w[0])
        .join()
        .toUpperCase();
  }

  /// `2026-12-18T03:36:55.887Z` → `18 Dec 2026 03:36`; `—` when absent.
  static String date(Object? iso) {
    if (iso == null) return '—';
    final s = iso.toString();
    if (s.isEmpty) return '—';
    final d = DateTime.tryParse(s);
    if (d == null) return s;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    final l = d.toLocal();
    final hh = l.hour.toString().padLeft(2, '0');
    final mm = l.minute.toString().padLeft(2, '0');
    return '${l.day} ${months[l.month - 1]} ${l.year} $hh:$mm';
  }

  /// Prototype queue chip bucket for a REAL project/design status, so the
  /// prototype's filter chips stay exact while the data stays live.
  static String bucket(String? status) {
    final s = (status ?? '').toLowerCase();
    if (s.contains('proof') || s.contains('review')) return 'Proof Review';
    if (s.contains('correction') || s.contains('change')) return 'Corrections';
    if (s.contains('brief') || s.contains('draft') || s.contains('pending')) {
      return 'Brief';
    }
    if (s.contains('art') || s.contains('design') || s.contains('in_progress')) {
      return 'Artwork';
    }
    return 'Artwork';
  }
}
