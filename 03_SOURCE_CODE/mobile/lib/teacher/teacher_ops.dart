/// Teacher role screens — secondary / utility routes for the EdumID
/// `teacher_app_prototype.html` port. These screens have NO dedicated backend
/// contract (reprints, corrections, reports, support, products, social,
/// add-student, SMS, QR, notice) so they render faithful [TData] sample data
/// — counts derived from records, never hand-maintained master fields.
///
/// The contract-backed screens (attendance, students, proofs, notices,
/// profile) live in `teacher_screens.dart`.
library;

import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'teacher_data.dart';

/// Attendance detail drill-down (summary per assigned class).
class TeacherAttDetailScreen extends StatelessWidget {
  const TeacherAttDetailScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final summary = _attSummary();
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Attendance Detail',
            trailing: StatusChip('Today', dot: true)),
        Text('Per-class attendance summary for your assigned classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        for (var i = 0; i < summary.length; i++) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: M3Vibrant.container(cs, i),
                      borderRadius: BorderRadius.circular(13),
                    ),
                    child: Icon(Icons.school_outlined,
                        color: M3Vibrant.onContainer(cs, i)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(summary[i].$1,
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('${summary[i].$3} students',
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  PrPill(summary[i].$2),
                ],
              ),
              const SizedBox(height: 12),
              PrProgress(value: summary[i].$4.toDouble()),
              const SizedBox(height: 8),
              Text('Present ${summary[i].$5} \u00b7 Absent ${summary[i].$6} \u00b7 '
                  'Late ${summary[i].$7}',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ],
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  List<(String, String, int, int, int, int, int)> _attSummary() {
    // (class, status, total, pct, present, absent, late) — derived from TData.
    return [
      for (final c in TData.assignedClasses)
        () {
          final total =
              int.tryParse('${c['total'] ?? 0}') ?? 0;
          final status = '${c['attendance'] ?? 'Pending'}';
          final done = status == 'Completed';
          final present = done ? (total * 0.85).round() : total;
          final absent = done ? (total * 0.10).round() : 0;
          final late = done ? (total * 0.05).round() : 0;
          return (
            'Class ${c['cls']}-${c['sec']}',
            status,
            total,
            done ? 100 : 0,
            present,
            absent,
            late,
          );
        }(),
    ];
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Reprints (class-scoped · PRS §15.2)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherReprintScreen extends StatelessWidget {
  const TeacherReprintScreen({super.key, required this.onOpenDetail});
  final void Function(String id) onOpenDetail;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final q = TData.reprintQueue;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Reprint Requests',
            trailing: StatusChip('${q.length} total', dot: true)),
        Text('Class-scoped (PRS §15.2): reprint requests for your classes '
            'only. Final decision is the Principal\u2019s (C25).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        for (var i = 0; i < q.length; i++) ...[
          _reprintCard(context, q[i], i),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  Widget _reprintCard(BuildContext context, Map<String, dynamic> r, int i) {
    final cs = Theme.of(context).colorScheme;
    final s = TData.byId('${r['sid']}');
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, i),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.content_copy_outlined,
                  color: M3Vibrant.onContainer(cs, i)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('${r['id']}',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(width: 8),
                      PrPill('${r['status']}'),
                    ],
                  ),
                  Text('${s['name']} \u00b7 Adm ${s['adm']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${r['reason']} \u00b7 ${r['copies']} copy(s)',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text('Raised ${r['req']}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          children: [
            PrActionChip('Open',
                icon: Icons.open_in_new,
                onTap: () => onOpenDetail('${r['id']}')),
            PrButton('Approve',
                icon: Icons.check, expanded: false,
                onTap: () => showBlockedDialog(context, 'Approve reprint',
                    'R-4: reprint approval is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request — no approve authority.')),
            PrButton('Reject',
                icon: Icons.close, outlined: true, expanded: false,
                onTap: () => showBlockedDialog(context, 'Reject reprint',
                    'R-4: reprint rejection is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request — no reject authority.')),
          ],
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Reprint detail
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherReprintDetailScreen extends StatelessWidget {
  const TeacherReprintDetailScreen({super.key, required this.requestId});
  final String requestId;

  Map<String, dynamic> get _r {
    for (final r in TData.reprintQueue) {
      if (r['id'] == requestId) return r;
    }
    return TData.reprintQueue.first;
  }

  @override
  Widget build(BuildContext context) {
    final r = _r;
    final s = TData.byId('${r['sid']}');
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('${r['id']}',
            trailing: PrPill('${r['status']}')),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _kv(context, 'Student', '${s['name']} \u00b7 Adm ${s['adm']}'),
            _kv(context, 'Class', '${s['cls']}-${s['sec']}'),
            _kv(context, 'Reason', '${r['reason']}'),
            _kv(context, 'Copies', '${r['copies']}'),
            _kv(context, 'Raised', '${r['req']}'),
            _kv(context, 'Status', '${r['status']}'),
          ],
        ),
        SectionHead('Decision', marginTop: 16),
        PrBanner(
          icon: Icons.gavel_outlined,
          child: Text(
              'R-4: reprint approval is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request (no approve/reject authority).'),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            PrButton('Approve',
                icon: Icons.check, expanded: true,
                onTap: () => showBlockedDialog(context, 'Approve reprint',
                    'R-4: reprint approval is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request — no approve authority.')),
            PrButton('Reject',
                icon: Icons.close, outlined: true, expanded: true,
                onTap: () => showBlockedDialog(context, 'Reject reprint',
                    'R-4: reprint rejection is the vendor-side approver / Super Admin per C38/C57. The teacher records the reason and forwards the request — no reject authority.')),
          ],
        ),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 9),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w500,
                    color: cs.onSurface)),
          ),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Corrections (endorse · C36)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherCorrectionsScreen extends StatelessWidget {
  const TeacherCorrectionsScreen({super.key, required this.onOpenDetail});
  final void Function(String id) onOpenDetail;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final q = TData.corrQueue;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Correction Requests',
            trailing: StatusChip('${q.length} open', dot: true)),
        Text('Data-correction requests raised for your classes. The teacher '
            'endorses; final approval is the Principal\u2019s (C36).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        for (var i = 0; i < q.length; i++) ...[
          _corrCard(context, q[i], i),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  Widget _corrCard(BuildContext context, Map<String, dynamic> r, int i) {
    final cs = Theme.of(context).colorScheme;
    final s = TData.byId('${r['sid']}');
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, i),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.edit_outlined,
                  color: M3Vibrant.onContainer(cs, i)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('${r['id']}',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(width: 8),
                      PrPill('${r['status']}'),
                    ],
                  ),
                  Text('${s['name']} \u00b7 ${s['cls']}-${s['sec']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${r['field']} \u00b7 ${r['detail']}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text('Raised ${r['raised']}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          children: [
            PrActionChip('Open',
                icon: Icons.open_in_new,
                onTap: () => onOpenDetail('${r['id']}')),
            PrButton('Endorse',
                icon: Icons.check, expanded: false,
                onTap: () => showBlockedDialog(context, 'Endorse correction',
                    'R-1: no corrections/endorse endpoint exists. Per C36 the teacher endorses and the Principal gives final approval, but the approve/reject flow is unresolved — not invented.')),
            PrButton('Reject',
                icon: Icons.close, outlined: true, expanded: false,
                onTap: () => showBlockedDialog(context, 'Reject correction',
                    'R-1: no corrections/reject endpoint exists; the correction approve/reject flow is unresolved (R-1) — not invented.')),
          ],
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Correction detail
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherCorrDetailScreen extends StatelessWidget {
  const TeacherCorrDetailScreen({super.key, required this.requestId});
  final String requestId;

  Map<String, dynamic> get _r {
    for (final r in TData.corrQueue) {
      if (r['id'] == requestId) return r;
    }
    return TData.corrQueue.first;
  }

  @override
  Widget build(BuildContext context) {
    final r = _r;
    final s = TData.byId('${r['sid']}');
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('${r['id']}',
            trailing: PrPill('${r['status']}')),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _kv(context, 'Student', '${s['name']} \u00b7 Adm ${s['adm']}'),
            _kv(context, 'Class', '${s['cls']}-${s['sec']}'),
            _kv(context, 'Field', '${r['field']}'),
            _kv(context, 'Detail', '${r['detail']}'),
            _kv(context, 'Raised', '${r['raised']}'),
            _kv(context, 'Status', '${r['status']}'),
          ],
        ),
        SectionHead('Endorsement', marginTop: 16),
        PrBanner(
          icon: Icons.gavel_outlined,
          child: Text(
              'C36: the teacher endorses a correction; the Principal (or a '
              'delegated approver) gives final approval. The correction is '
              'applied and the ID-card record is regenerated.'),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            PrButton('Endorse',
                icon: Icons.check, expanded: true,
                onTap: () => showBlockedDialog(context, 'Endorse correction',
                    'R-1: no corrections/endorse endpoint exists. Per C36 the teacher endorses and the Principal gives final approval, but the approve/reject flow is unresolved — not invented.')),
            PrButton('Reject',
                icon: Icons.close, outlined: true, expanded: true,
                onTap: () => showBlockedDialog(context, 'Reject correction',
                    'R-1: no corrections/reject endpoint exists; the correction approve/reject flow is unresolved (R-1) — not invented.')),
          ],
        ),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 9),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w500,
                    color: cs.onSurface)),
          ),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Reports (per-class completeness)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherReportsScreen extends StatelessWidget {
  const TeacherReportsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final classes = TData.assignedClasses;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Reports',
            trailing: StatusChip('${classes.length} classes', dot: true)),
        Text('Per-class completeness and workflow status for your assigned '
            'classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          children: [
            for (var i = 0; i < classes.length; i++)
              _classRow(context, classes[i], i),
          ],
        ),
        SectionHead('Project deadlines', marginTop: 16),
        SectionCard(
          children: [
            for (final d in TData.deadlines) _deadlineRow(context, d),
          ],
        ),
      ],
    );
  }

  Widget _classRow(BuildContext context, Map<String, dynamic> c, int i) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text('Class ${c['cls']}-${c['sec']}',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ),
              PrPill('${c['verification']}'),
            ],
          ),
          const SizedBox(height: 8),
          _bar(context, 'Photos', '${c['photos']}', 80, i),
          const SizedBox(height: 6),
          _bar(context, 'Verification', '${c['verification']}',
              '${c['verification']}' == 'Complete' ? 100 : 40, i + 1),
          const SizedBox(height: 6),
          _bar(context, 'Proof', '${c['proof']}',
              '${c['proof']}' == 'Approved' ? 100 : 50, i + 2),
        ],
      ),
    );
  }

  Widget _bar(BuildContext context, String label, String status, int pct, int tone) {
    final cs = Theme.of(context).colorScheme;
    return Row(
      children: [
        SizedBox(
          width: 88,
          child: Text(label,
              style: TextStyle(
                  fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ),
        Expanded(child: PrProgress(value: pct.toDouble())),
        const SizedBox(width: 8),
        SizedBox(
          width: 70,
          child: Text(status,
              textAlign: TextAlign.right,
              style: TextStyle(
                  fontSize: M3Type.tiny,
                  fontWeight: FontWeight.w600,
                  color: cs.primary)),
        ),
      ],
    );
  }

  Widget _deadlineRow(BuildContext context, Map<String, dynamic> d) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${d['project']}',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text('Due ${d['due']} \u00b7 ${d['days']} days left',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          PrPill('${d['progress']}%'),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Support
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherSupportScreen extends StatelessWidget {
  const TeacherSupportScreen({super.key});
  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Support',
            trailing: StatusChip('Help', dot: true)),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _row(context, Icons.support_agent_outlined, 'Help desk',
                'Mon\u2013Sat, 9am\u20136pm', 'Raise a ticket'),
            _row(context, Icons.chat_outlined, 'Live chat',
                'Typical reply < 5 min', 'Chat now'),
            _row(context, Icons.call_outlined, 'Call support',
                '+91 80 4712 0000', 'Call'),
            _row(context, Icons.mail_outline, 'Email',
                'support@edumid.app', 'Email'),
          ],
        ),
        SectionHead('My tickets', marginTop: 16),
        SectionCard(
          children: [
            for (final t in TData.tickets) _ticketRow(context, t),
          ],
        ),
      ],
    );
  }

  Widget _row(BuildContext context, IconData icon, String title, String sub,
      String action) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Icon(icon, size: 22, color: cs.primary),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(sub,
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          PrActionChip(action),
        ],
      ),
    );
  }

  Widget _ticketRow(BuildContext context, Map<String, dynamic> t) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text('${t['id']}',
                        style: TextStyle(
                            fontSize: M3Type.tiny,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurfaceVariant)),
                    const SizedBox(width: 6),
                    Text('${t['topic']}',
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ],
                ),
                Text('${t['body']}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                Text('${t['time']}',
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          PrPill('${t['status']}'),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Products (gallery · order enquiry)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherProductsScreen extends StatelessWidget {
  const TeacherProductsScreen({super.key, required this.onOpenProduct});
  final void Function(int id) onOpenProduct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final products = TData.products;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Product Gallery',
            trailing: StatusChip('${products.length} SKUs', dot: true)),
        Text('Browse EdumID products for your students and raise an order '
            'enquiry.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        for (var i = 0; i < products.length; i++) ...[
          _productCard(context, products[i], i),
          const SizedBox(height: 12),
        ],
      ],
    );
  }

  Widget _productCard(BuildContext context, Map<String, dynamic> p, int i) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: EdgeInsets.zero,
      children: [
        Container(
          height: 96,
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                Color((p['grad'] as List)[0]),
                Color((p['grad'] as List)[1]),
              ],
            ),
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Stack(
            children: [
              Center(
                child: Text('${p['emoji']}', style: const TextStyle(fontSize: 44)),
              ),
              if (p['isNew'] == true)
                Positioned(
                  top: 12,
                  right: 12,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: cs.error,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text('NEW',
                        style: TextStyle(
                            fontSize: M3Type.tiny,
                            fontWeight: FontWeight.w800,
                            color: cs.onError)),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('${p['name']}',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ),
                  PrPill('${p['price']}'),
                ],
              ),
              const SizedBox(height: 6),
              Text('${p['desc']}',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                children: [
                  for (final f in (p['features'] as List))
                    M3Chip('$f', selected: false),
                ],
              ),
              const SizedBox(height: 12),
              PrButton('Order enquiry',
                  icon: Icons.storefront_outlined,
                  onTap: () => onOpenProduct((p['id'] as num).toInt()),
                  expanded: false),
            ],
          ),
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Product detail
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherProductScreen extends StatelessWidget {
  const TeacherProductScreen({super.key, required this.productId});
  final int productId;

  Map<String, dynamic> get _p {
    for (final p in TData.products) {
      if (p['id'] == productId) return p;
    }
    return TData.products.first;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final p = _p;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionCard(
          flat: false,
          padding: EdgeInsets.zero,
          children: [
            Container(
              height: 140,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Color((p['grad'] as List)[0]),
                    Color((p['grad'] as List)[1]),
                  ],
                ),
                borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
              ),
              child: Center(
                child:
                    Text('${p['emoji']}', style: const TextStyle(fontSize: 60)),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text('${p['name']}',
                            style: TextStyle(
                                fontSize: M3Type.heroName,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                      ),
                      PrPill('${p['price']}'),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text('${p['desc']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          color: cs.onSurfaceVariant)),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 6,
                    children: [
                      for (final f in (p['features'] as List))
                        M3Chip('$f', selected: true),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
        SectionHead('Raise an enquiry', marginTop: 16),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            Text('Students in your classes: ${TData.inScope.length}',
                style: TextStyle(
                    fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            TextField(
              decoration: InputDecoration(
                labelText: 'Quantity',
                hintText: 'e.g. 12',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 12),
            PrButton('Send enquiry', icon: Icons.send_outlined,
                onTap: () => showBlockedDialog(context, 'Send enquiry',
                    'No product-enquiry endpoint exists; product enquiries are a vendor/Sales flow (sample-data screen) — not a teacher action.')),
          ],
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Social / recognition
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherSocialScreen extends StatelessWidget {
  const TeacherSocialScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Recognition',
            trailing: StatusChip('${TData.socialCards.length} cards', dot: true)),
        Text('Share achievements and recognition with your class.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            for (var i = 0; i < TData.socialCards.length; i++)
              _card(context, TData.socialCards[i], i),
          ],
        ),
      ],
    );
  }

  Widget _card(BuildContext context, Map<String, dynamic> c, int i) {
    final cs = Theme.of(context).colorScheme;
    return SizedBox(
      width: (MediaQuery.of(context).size.width - 44) / 2,
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(14),
        children: [
          Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: M3Vibrant.container(cs, i),
              borderRadius: BorderRadius.circular(13),
            ),
            child: Text('${c['emoji']}', style: const TextStyle(fontSize: 22)),
          ),
          const SizedBox(height: 10),
          Text('${c['title']}',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontSize: M3Type.listSub,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface)),
          Text('${c['who']}',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          Text('${c['sub']}',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Add student (generated link)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherAddStudentScreen extends StatelessWidget {
  const TeacherAddStudentScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Add Student',
            trailing: StatusChip('Assigned classes', dot: true)),
        Text('Generate a secure enrollment link for a student in one of your '
            'classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            _kv(context, 'Class', 'Class 10-A'),
            _kv(context, 'Scope', 'Assigned (BR-046)'),
            _kv(context, 'Link expiry', '72 hours'),
            _kv(context, 'Generated by', TData.name),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          decoration: InputDecoration(
            labelText: 'Student name',
            hintText: 'Full name',
            isDense: true,
            filled: true,
            fillColor: cs.surfaceContainerLow,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide.none,
            ),
          ),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            PrButton('Generate link',
                icon: Icons.link, expanded: true,
                onTap: () => showBlockedDialog(context, 'Generate link',
                    'No enrollment-invite link endpoint exists; the guardian enrollment link is generated by the admissions/enrollment flow, not the teacher app (no backend contract).')),
            PrButton('Send SMS',
                icon: Icons.sms_outlined, outlined: true, expanded: true,
                onTap: () => showBlockedDialog(context, 'Send SMS',
                    'SMS sending is vendor-scoped (clients/:clientId/...); no teacher SMS endpoint exists.')),
          ],
        ),
        const SizedBox(height: 8),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'The link lets the guardian complete the enrollment. The teacher '
              'only adds students within their assigned classes (C24).'),
        ),
      ],
    );
  }

  Widget _kv(BuildContext context, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 9),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant))),
          const SizedBox(width: 12),
          Flexible(
            child: Text(v,
                textAlign: TextAlign.right,
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w500,
                    color: cs.onSurface)),
          ),
        ],
      ),
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// SMS send
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherSmsSendScreen extends StatelessWidget {
  const TeacherSmsSendScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Send SMS',
            trailing: StatusChip('${TData.inScope.length} students', dot: true)),
        Text('Send an SMS to guardians of students in your assigned classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            TextField(
              maxLines: 4,
              decoration: InputDecoration(
                labelText: 'Message',
                hintText: 'Type the message...',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text('Estimated ${TData.inScope.length} recipients',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            PrButton('Send SMS', icon: Icons.send_outlined),
          ],
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// QR scan (verify)
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherQrScanScreen extends StatelessWidget {
  const TeacherQrScanScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Scan QR',
            trailing: StatusChip('Verify', dot: true)),
        Text('Scan a student\u2019s ID-card QR to verify it is valid and '
            'matches the record.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Container(
              height: 220,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Icon(Icons.qr_code_scanner, size: 72, color: cs.primary),
            ),
            const SizedBox(height: 12),
            PrButton('Start scan', icon: Icons.center_focus_strong),
          ],
        ),
        const SizedBox(height: 8),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
              'Only students in your assigned classes can be verified '
              '(C24 scope). The scan resolves the record server-side.'),
        ),
      ],
    );
  }
}

/// ─────────────────────────────────────────────────────────────────────────────
/// Notice new
/// ─────────────────────────────────────────────────────────────────────────────
class TeacherNoticeNewScreen extends StatelessWidget {
  const TeacherNoticeNewScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('New Notice',
            trailing: StatusChip('Draft', dot: true)),
        Text('Post a notice to your assigned classes.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            TextField(
              decoration: InputDecoration(
                labelText: 'Title',
                hintText: 'Notice title',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              maxLines: 5,
              decoration: InputDecoration(
                labelText: 'Message',
                hintText: 'Notice body',
                isDense: true,
                filled: true,
                fillColor: cs.surfaceContainerLow,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              children: [
                for (final c in TData.classes)
                  M3Chip('Class $c', selected: true),
              ],
            ),
            const SizedBox(height: 12),
            PrButton('Post notice', icon: Icons.send_outlined),
          ],
        ),
      ],
    );
  }
}
