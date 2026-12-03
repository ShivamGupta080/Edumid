/// Faithful sample data for the EdumID Designer / Pre-Press app.
///
/// Mirrors the prototype `02_DESIGN/Mobile_Design/designer_app_prototype.html`
/// `D_ME` / `D_PROJECTS` / `D_TEMPLATES` / `D_FIELDS` / `D_SAMPLES` /
/// `D_PROOFS` / `D_CORRECTIONS` / `D_CHECKS` / `D_EXPORT_CHECKS` /
/// `D_ACTIVITY` records verbatim (design-only — no real production data per
/// AGENTS.md §2). No sample record carries an invented permission or a fake
/// endpoint id — every screen action resolves through the honest blocked-state
/// helper because no backend endpoint is confirmed designer-accessible.
class DsMe {
  const DsMe({
    required this.name,
    required this.role,
    required this.school,
    required this.id,
    required this.email,
    required this.mobile,
    required this.mobileRaw,
    required this.orgCode,
  });
  final String name;
  final String role;
  final String school;
  final String id;
  final String email;
  final String mobile;
  final String mobileRaw;
  final String orgCode;

  String get initials => name
      .split(' ')
      .where((w) => w.isNotEmpty)
      .map((w) => w[0])
      .join()
      .toUpperCase();
}

class DsProject {
  const DsProject({
    required this.id,
    required this.title,
    required this.status,
    required this.due,
    required this.prio,
    required this.students,
    required this.template,
    required this.proof,
    required this.brief,
    required this.dataSnap,
  });
  final String id;
  final String title;
  final String status;
  final String due;
  final String prio;
  final int students;
  final String template;
  final String? proof;
  final Map<String, String> brief;
  final String dataSnap;
}

class DsTemplate {
  const DsTemplate({
    required this.id,
    required this.name,
    required this.kind,
    required this.fields,
    required this.assigned,
    required this.desc,
  });
  final String id;
  final String name;
  final String kind;
  final int fields;
  final bool assigned;
  final String desc;
}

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

class DsSample {
  const DsSample({required this.id, required this.name, required this.note});
  final String id;
  final String name;
  final String note;
}

class DsProofVersion {
  const DsProofVersion({
    required this.v,
    required this.by,
    required this.date,
    required this.summary,
    required this.status,
  });
  final int v;
  final String by;
  final String date;
  final String summary;
  final String status;
}

class DsProof {
  DsProof({
    required this.id,
    required this.project,
    required this.title,
    required this.status,
    required this.locked,
    required this.students,
    required this.versions,
  });
  final String id;
  final String project;
  final String title;
  String status;
  bool locked;
  final int students;
  final List<DsProofVersion> versions;
}

class DsCorrection {
  DsCorrection({
    required this.id,
    required this.proof,
    required this.scope,
    required this.raisedBy,
    required this.age,
    required this.status,
    required this.student,
    required this.comment,
  });
  final String id;
  final String proof;
  final String scope;
  final String raisedBy;
  final String age;
  String status;
  final String student;
  final String comment;
}

class DsCheck {
  DsCheck({
    required this.id,
    required this.label,
    required this.sev,
    required this.state,
  });
  final String id;
  final String label;
  final String sev; // Blocking | Warning | Info
  String state; // pass | warn | fail
}

class DsExportCheck {
  const DsExportCheck({required this.id, required this.label, this.ro = false});
  final String id;
  final String label;
  final bool ro;
}

class DsActivity {
  const DsActivity({required this.t, required this.m});
  final String t;
  final String m;
}

/// The prototype's `D_RULE` — business-rule reasons used by every locked /
/// blocked affordance. These are the real product rules (not invented): the
/// Designer cannot approve proofs (C36), set rates, or hard-delete.
class DsRule {
  const DsRule._();
  static const approve =
      'Principal approves / rejects proofs (C36) — Designer can only generate & send proofs';
  static const rate =
      'Rate / price setting belongs to Vendor & Accounts — not the Designer';
  static const harddelete =
      'Permanent delete is Super Admin only (C6 / C33) — soft-delete elsewhere';
}

class DesignerData {
  DesignerData._();

  static const DsMe me = DsMe(
    name: 'Ravi Menon',
    role: 'Designer / Pre-Press',
    school: 'Greenwood Public School',
    id: 'DSN-1042',
    email: 'ravi.menon@greenwood.edu.in',
    mobile: '9810021042',
    mobileRaw: '9810021042',
    orgCode: 'VD-1042',
  );

  static const List<DsProject> projects = [
    DsProject(
      id: 'PRJ-2401',
      title: 'Student ID Cards · Class 6–8',
      status: 'Artwork',
      due: '28 Nov',
      prio: 'High',
      students: 512,
      template: 'TPL-ID-01',
      proof: 'PRF-771',
      brief: {
        'Card size': '85.6 × 54.0 mm (CR80)',
        'Bleed': '3 mm all sides',
        'Fonts': 'Barlow · Roboto Flex',
        'Colour': 'CMYK · FOGRA39',
        'Safe zone': '3 mm from trim',
      },
      dataSnap:
          'Data snapshot v4 · 512 students · approved 22 Nov by Principal',
    ),
    DsProject(
      id: 'PRJ-2402',
      title: 'Staff ID Cards · All Staff',
      status: 'Proof Review',
      due: '30 Nov',
      prio: 'Med',
      students: 86,
      template: 'TPL-ID-04',
      proof: 'PRF-772',
      brief: {
        'Card size': '85.6 × 54.0 mm (CR80)',
        'Bleed': '3 mm all sides',
        'Fonts': 'Barlow Semi Condensed',
        'Colour': 'CMYK · FOGRA39',
        'Safe zone': '3 mm from trim',
      },
      dataSnap:
          'Data snapshot v2 · 86 staff · approved 18 Nov by Principal',
    ),
    DsProject(
      id: 'PRJ-2403',
      title: 'Transfer Certificates · 2026',
      status: 'Corrections',
      due: '27 Nov',
      prio: 'High',
      students: 38,
      template: 'TPL-CERT-02',
      proof: 'PRF-773',
      brief: {
        'Page size': 'A4 · 210 × 297 mm',
        'Bleed': '5 mm all sides',
        'Fonts': 'Barlow · Cormorant',
        'Colour': 'CMYK · FOGRA39',
        'Safe zone': '10 mm from trim',
      },
      dataSnap:
          'Data snapshot v1 · 38 students · approved 15 Nov by Principal',
    ),
    DsProject(
      id: 'PRJ-2404',
      title: 'Event Badges · Annual Day',
      status: 'Brief',
      due: '05 Dec',
      prio: 'Low',
      students: 240,
      template: 'TPL-BADGE-03',
      proof: null,
      brief: {
        'Badge size': '100 × 70 mm',
        'Bleed': '3 mm all sides',
        'Fonts': 'Barlow',
        'Colour': 'CMYK · FOGRA39',
        'Safe zone': '4 mm from trim',
      },
      dataSnap:
          'Data snapshot pending · awaiting approved source (84·9)',
    ),
  ];

  static const List<DsTemplate> templates = [
    DsTemplate(
      id: 'TPL-ID-01',
      name: 'ID Card — Front/Back',
      kind: 'ID Card',
      fields: 8,
      assigned: true,
      desc: 'CR80 card. Front: photo + name + class + admission. Back: rules + QR.',
    ),
    DsTemplate(
      id: 'TPL-ID-04',
      name: 'ID Card — Junior (rounded)',
      kind: 'ID Card',
      fields: 8,
      assigned: true,
      desc: 'Junior variant with rounded photo mask and larger type.',
    ),
    DsTemplate(
      id: 'TPL-CERT-02',
      name: 'Transfer Certificate',
      kind: 'Certificate',
      fields: 11,
      assigned: true,
      desc: 'A4 certificate with seal zone, sign line and QR verification.',
    ),
    DsTemplate(
      id: 'TPL-BADGE-03',
      name: 'Event Badge',
      kind: 'Badge',
      fields: 5,
      assigned: true,
      desc: '100 × 70 mm event badge, name + role + colour band.',
    ),
  ];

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
    DsSample(id: 's-long', name: 'Aarav Ramakrishnan Iyer', note: 'Longest name · fit stress'),
    DsSample(id: 's-nophoto', name: 'Meera Nair', note: 'No photo · fallback silhouette'),
    DsSample(id: 's-missing', name: 'Vivaan Mehta', note: 'Missing optional field'),
    DsSample(id: 's-typical', name: 'Ananya Singh', note: 'Typical record'),
  ];

  static List<DsProof> freshProofs() => [
        DsProof(
          id: 'PRF-771',
          project: 'PRJ-2401',
          title: 'ID Cards · Class 6–8',
          status: 'Approved',
          locked: true,
          students: 512,
          versions: [
            const DsProofVersion(v: 1, by: 'Ravi Menon', date: '20 Nov 10:12', summary: 'Initial proof generated', status: 'Superseded'),
            const DsProofVersion(v: 2, by: 'Ravi Menon', date: '22 Nov 09:30', summary: 'Fixed bleed + name fit rule', status: 'Superseded'),
            const DsProofVersion(v: 3, by: 'Ravi Menon', date: '23 Nov 16:05', summary: 'Rounded photo mask · resubmitted', status: 'Approved'),
          ],
        ),
        DsProof(
          id: 'PRF-772',
          project: 'PRJ-2402',
          title: 'Staff ID Cards',
          status: 'With Principal',
          locked: false,
          students: 86,
          versions: [
            const DsProofVersion(v: 1, by: 'Ravi Menon', date: '24 Nov 11:20', summary: 'Initial proof generated', status: 'Superseded'),
            const DsProofVersion(v: 2, by: 'Ravi Menon', date: '25 Nov 09:05', summary: 'Sent to Principal for review', status: 'With Principal'),
          ],
        ),
        DsProof(
          id: 'PRF-773',
          project: 'PRJ-2403',
          title: 'Transfer Certificates',
          status: 'Corrections',
          locked: false,
          students: 38,
          versions: [
            const DsProofVersion(v: 1, by: 'Ravi Menon', date: '18 Nov 14:00', summary: 'Initial proof generated', status: 'Superseded'),
            const DsProofVersion(v: 2, by: 'Ravi Menon', date: '25 Nov 15:40', summary: 'Awaiting correction COR-118', status: 'Corrections'),
          ],
        ),
      ];

  static List<DsCorrection> freshCorrections() => [
        DsCorrection(
          id: 'COR-118', proof: 'PRF-773', scope: 'Transfer Certificates',
          raisedBy: 'Principal · Dr. S. Rao', age: '2 h', status: 'Open',
          student: 'All',
          comment: 'School seal overlaps the QR on the back. Move the seal up 6 mm and re-check the safe zone.',
        ),
        DsCorrection(
          id: 'COR-117', proof: 'PRF-771', scope: 'ID Cards · Class 7',
          raisedBy: 'Principal · Dr. S. Rao', age: '1 d', status: 'Resolved',
          student: 'Class 7',
          comment: 'Admission No. font too small — bump to 11 pt minimum.',
        ),
        DsCorrection(
          id: 'COR-116', proof: 'PRF-772', scope: 'Staff ID',
          raisedBy: 'Vice Principal', age: '3 h', status: 'Open',
          student: 'Staff',
          comment: 'Department field truncates for long names. Set fit rule to shrink-to-fit.',
        ),
      ];

  static List<DsCheck> freshChecks() => [
        DsCheck(id: 'chk-fonts', label: 'Fonts embedded', sev: 'Blocking', state: 'pass'),
        DsCheck(id: 'chk-safe', label: 'Text within safe zone', sev: 'Blocking', state: 'pass'),
        DsCheck(id: 'chk-bleed', label: 'Bleed present', sev: 'Blocking', state: 'pass'),
        DsCheck(id: 'chk-trim', label: 'Trim size correct', sev: 'Blocking', state: 'pass'),
        DsCheck(id: 'chk-dpi', label: 'Photo resolution ≥ 300 dpi', sev: 'Blocking', state: 'fail'),
        DsCheck(id: 'chk-col', label: 'Colour space per spec', sev: 'Info', state: 'pass'),
        DsCheck(id: 'chk-photo', label: 'No missing photos', sev: 'Warning', state: 'fail'),
        DsCheck(id: 'chk-rules', label: 'No unmatched rules', sev: 'Blocking', state: 'pass'),
      ];

  static const List<DsExportCheck> exportChecks = [
    DsExportCheck(id: 'ec-proof', label: 'Proof Approved / Locked', ro: true),
    DsExportCheck(id: 'ec-naming', label: 'File naming template set'),
    DsExportCheck(id: 'ec-scope', label: 'Batch scope chosen'),
    DsExportCheck(id: 'ec-cut', label: 'Cut-lines setting confirmed'),
    DsExportCheck(id: 'ec-spec', label: 'Output format matches production spec'),
  ];

  static List<DsActivity> freshActivity() => [
        const DsActivity(t: '23 Nov 16:05', m: 'Generated proof v3 · ID Cards Class 6–8'),
        const DsActivity(t: '23 Nov 15:58', m: 'Applied correction COR-117 · Admission No. 11 pt'),
        const DsActivity(t: '22 Nov 09:30', m: 'Generated proof v2 · fixed bleed'),
        const DsActivity(t: '20 Nov 10:12', m: 'Generated proof v1 · ID Cards Class 6–8'),
        const DsActivity(t: '20 Nov 09:40', m: 'Mapped variable fields · TPL-ID-01'),
      ];
}
