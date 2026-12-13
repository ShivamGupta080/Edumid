import 'package:flutter/material.dart';

/// Faithful sample data for the EdumID Machine-Operator app.
///
/// Mirrors the prototype `02_DESIGN/Mobile_Design/operator_app_prototype.html`
/// `O_ME` / `O_jobs` / `O_setupChecks` / `O_endChecks` / `O_issues` records
/// verbatim (design-only — no real production data per AGENTS.md §2).
///
/// `assignmentId` is the ONLY deviation: it names the C45 `stage_assignments`
/// row that the LIVE quantity-log path (`POST /ops/stages/:id/progress`)
/// requires. It is sample data, not an invented permission — the backend still
/// enforces `operator_id === token.sub` before recording anything.

class OpMe {
  const OpMe({
    required this.name,
    required this.id,
    required this.machine,
    required this.shift,
    required this.email,
    required this.mobile,
    required this.mobileRaw,
    required this.orgCode,
  });
  final String name;
  final String id;
  final String machine;
  final String shift;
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

class OpSpec {
  const OpSpec({
    required this.card,
    required this.material,
    required this.finish,
    required this.instructions,
    required this.file,
  });
  final String card;
  final String material;
  final String finish;
  final String instructions;
  final String file;
}

class OpLogBatch {
  OpLogBatch({required this.t, required this.n, this.synced = false});
  final String t;
  final int n;
  bool synced;
}

class OpJob {
  OpJob({
    required this.id,
    required this.school,
    required this.product,
    required this.target,
    required this.qty,
    required this.status, // queued | running | done
    required this.pmStart,
    required this.prio,
    required this.spec,
    required this.setup,
    required this.end,
    this.issues = 0,
    List<OpLogBatch>? log,
    this.completedAt,
    this.assignmentId,
    this.stage,
    this.deadline,
  }) : log = log ?? [];

  final String id;
  final String school;
  final String product;
  final int target;
  int qty;
  String status;
  bool pmStart;
  final String prio;
  final OpSpec spec;
  final List<String> setup;
  final List<String> end;
  int issues;
  final List<OpLogBatch> log;
  String? completedAt;
  final String? assignmentId; // C45 stage_assignment row (LIVE qty-log path)
  final String? stage; // C45 stage_assignment.stage, honest '—' when null
  final String? deadline; // endpoint has no schema column -> always null

  /// Maps one `GET /ops/jobs` row to an `OpJob`. Uses ONLY the fields the
  /// endpoint returns; anything absent renders the honest marker ('—') —
  /// never fabricated. `status` is normalized to the prototype 3-state
  /// vocabulary so the pill map stays honest.
  factory OpJob.fromOps(Map<String, dynamic> m) {
    final s = '${m['status'] ?? ''}';
    return OpJob(
      id: _req(m, 'orderNo'),
      school: '—',
      product: _req(m, 'designName'),
      target: _num(m, 'qty'),
      qty: _num(m, 'progress'),
      status: normalizeStatus(s),
      pmStart: s != 'queued',
      prio: '—',
      spec: const OpSpec(card: '—', material: '—', finish: '—',
          instructions: '—', file: '—'),
      setup: const [],
      end: const [],
      assignmentId: _opt(m, 'assignmentId'),
      stage: _opt(m, 'stage'),
      deadline: _opt(m, 'deadline'),
    );
  }

  /// Backend `print_orders.status` -> prototype 3-state pill vocabulary.
  /// Unknown values map to `queued` (renders the honest "Assigned" label)
  /// rather than a fabricated one.
  static String normalizeStatus(String s) => switch (s) {
        'in_progress' || 'printing' || 'started' || 'running' => 'running',
        'completed' || 'done' || 'successful' => 'done',
        _ => 'queued',
      };
}

String _req(Map<String, dynamic> m, String k) => '${m[k] ?? '—'}'.isEmpty
    ? '—'
    : '${m[k] ?? '—'}';

String? _opt(Map<String, dynamic> m, String k) {
  final s = '${m[k] ?? ''}';
  return s.isEmpty ? null : s;
}

int _num(Map<String, dynamic> m, String k) =>
    (m[k] is num) ? (m[k] as num).toInt() : (int.tryParse('${m[k]}') ?? 0);

/// One honest state for the operator job list — exactly one is rendered at a
/// time by [OpJobsStateView]: loading spinner / error + Retry / honest-empty
/// (names the EXACT `meta.reason`) / the real rows.
class OpJobsState {
  const OpJobsState({
    this.loading = false,
    this.error,
    this.reason,
    this.jobs = const [],
  });
  final bool loading;
  final String? error;
  final String? reason;
  final List<OpJob> jobs;
  bool get isEmpty => jobs.isEmpty;
}

class OpIssue {
  OpIssue({
    required this.id,
    required this.job,
    required this.type,
    required this.note,
    this.photo = false,
    required this.at,
  });
  final String id;
  final String job;
  final String type;
  final String note;
  final bool photo;
  final String at;
}

class OpCheck {
  const OpCheck(this.id, this.label, this.icon);
  final String id;
  final String label;
  final IconData icon;
}

class OperatorData {
  OperatorData._();

  static const OpMe me = OpMe(
    name: 'Ravi Kulkarni',
    id: 'EMP-PR-0417',
    machine: 'Offset Press M-02',
    shift: 'Morning · 07:00–15:00',
    email: 'ravi.kulkarni@greenvalley.edu.in',
    mobile: '9810012346',
    mobileRaw: '9810012346',
    orgCode: 'VEN-GVPS-0417',
  );

  static const List<OpCheck> setupChecks = [
    OpCheck('sc1', 'Approved file loaded', Icons.picture_as_pdf_outlined),
    OpCheck('sc2', 'Material / stock loaded', Icons.print_outlined),
    OpCheck('sc3', 'Test print OK', Icons.fact_check_outlined),
  ];

  static const List<OpCheck> endChecks = [
    OpCheck('ec1', 'Target quantity produced', Icons.assignment_outlined),
    OpCheck('ec2', 'Waste & make-ready logged', Icons.report_problem_outlined),
    OpCheck('ec3', 'Machine cleaned & reset', Icons.refresh),
  ];

  /// Fresh mutable job list — the app state mutates qty/status/log as the
  /// prototype does (design-local state; the only server-backed mutation is
  /// the C45 quantity log).
  static List<OpJob> freshJobs() => [
        OpJob(
          id: 'OP-2071',
          school: 'Green Valley Public School',
          product: 'Student ID cards (PVC)',
          target: 500,
          qty: 0,
          status: 'queued',
          pmStart: false,
          prio: '—',
          spec: const OpSpec(
            card: 'CR80 · 85.6×54mm',
            material: 'PVC white · 0.76mm',
            finish: 'Matte lamination',
            instructions: 'Batch 1 of 3. Do not mix stock lots.',
            file: 'ID-GVPS-2027_v3.pdf',
          ),
          setup: ['sc1', 'sc2'],
          end: [],
          assignmentId: 'ASG-2071-PRINT',
        ),
        OpJob(
          id: 'OP-2068',
          school: 'Sunrise International School',
          product: 'Exam hall tickets (A4)',
          target: 1200,
          qty: 0,
          status: 'queued',
          pmStart: true,
          prio: '—',
          spec: const OpSpec(
            card: 'A4 sheet · 2-up',
            material: 'Art card 250gsm',
            finish: 'None',
            instructions: 'Colour-accurate; verify school seal on test print.',
            file: 'HALL-SUNRISE_v1.pdf',
          ),
          setup: [],
          end: [],
          assignmentId: 'ASG-2068-PRINT',
        ),
        OpJob(
          id: 'OP-2059',
          school: 'Maple Leaf Academy',
          product: 'Report card folders',
          target: 300,
          qty: 120,
          status: 'running',
          pmStart: true,
          prio: '—',
          spec: const OpSpec(
            card: 'A5 folder',
            material: 'Kraft board 300gsm',
            finish: 'Spot UV crest',
            instructions: 'Crest registration ±1mm.',
            file: 'FOLDER-MAPLE_v2.pdf',
          ),
          setup: ['sc1', 'sc2', 'sc3'],
          end: ['ec3'],
          issues: 1,
          log: [OpLogBatch(t: '07:40', n: 120, synced: true)],
          assignmentId: 'ASG-2059-PRINT',
        ),
        OpJob(
          id: 'OP-2044',
          school: 'St. Xavier High School',
          product: 'Certificate blanks (A4)',
          target: 800,
          qty: 800,
          status: 'done',
          pmStart: true,
          prio: '—',
          spec: const OpSpec(
            card: 'A4',
            material: 'Cream bond 120gsm',
            finish: 'Watermark',
            instructions: '—',
            file: 'CERT-XAVIER_v1.pdf',
          ),
          setup: ['sc1', 'sc2', 'sc3'],
          end: ['ec1', 'ec2', 'ec3'],
          log: [
            OpLogBatch(t: '06:20', n: 400, synced: true),
            OpLogBatch(t: '09:05', n: 400, synced: true),
          ],
          completedAt: '09:30 · handed to PM for QC',
          assignmentId: 'ASG-2044-PRINT',
        ),
      ];

  static List<OpIssue> freshIssues() => [
        OpIssue(
          id: 'IS-118',
          job: 'OP-2059',
          type: 'Machine',
          note: 'Crest registration drifting right; tightened feed.',
          photo: true,
          at: '07:12',
        ),
      ];

  /// Status label + tone reproduced from the prototype's `O_pill` map.
  static (String, bool /*inProgress*/) pillFor(String status) => switch (status) {
        'running' => ('In progress', true),
        'done' => ('Completed', false),
        _ => ('Assigned', false),
      };
}
