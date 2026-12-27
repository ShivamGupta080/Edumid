import 'package:flutter/material.dart';

import '../api.dart';
import '../hm_animations.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'notice_compose.dart';
import 'principal_widgets.dart';

/// Honest blocked-state dialog (P-113): a control whose backend/business rule is
/// genuinely unresolved shows a clear reason — never a fake success, never a
/// silently-dead button (§13, §19).
Future<void> _showBlocked(BuildContext context, String title, String reason) {
  return showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(reason),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Got it')),
      ],
    ),
  );
}

/// Bulk proof sign-off (P-141): real `POST /school/proofs/bulk-sign-off`
/// (C89 gate). Each proof is validated + audited individually (C36); a
/// rejected/skipped proof is reported per-proof, never silently dropped.
/// Reprint school sign-off (P-141, C1=A stage 1): the school Principal IS the
/// authorised school approver — `reprint.school_approve` is granted (scope
/// 'client') to school_admin / vice_principal / super_principal (migration
/// 0033) and served by `POST /reprint/:id/school-approve`. It records
/// school_approved_by/at and is a DISTINCT stage-1 step BEFORE the vendor-side
/// `POST /reprint/:id/resolve` (C38/C57 stage 2).
/// The ONLY remaining honest-block on this screen: Reject. `POST
/// /reprint/:id/cancel` is C6=A REQUESTER-ONLY (only the user who raised the
/// reprint may cancel it, while pending|hold and pre-production-release), so a
/// Principal cannot cancel another requester's reprint. A Principal approves —
/// or does not approve — via the school sign-off above; there is no
/// Principal-scoped reject.
const String _reprintRejectBlockedReason =
    'Reject is not a Principal action. Cancelling a reprint (C6=A) is '
    'requester-only: only the user who raised the reprint may cancel it, while '
    'it is still pending/hold and before production release — so a Principal '
    'cannot cancel another requester\'s reprint. A Principal approves (or '
    'declines to approve) through the school sign-off (C1=A stage 1), which is '
    'wired. Final resolution of liability + price (C38/C57 stage 2) belongs to '
    'the vendor-side approver / Super Admin, not the Principal.';

/// A reprint "awaiting a decision" — the prototype's 'With Principal' (sample
/// fallback) or the real backend 'pending' status. School sign-off (C1=A stage
/// 1) is the Principal's action and is wired; final resolution of liability +
/// price (C38/C57 stage 2) belongs to the vendor-side approver / Super Admin.
bool _awaitingReprintDecision(String status) {
  final s = status.toLowerCase();
  return s == 'pending' || s == 'with principal';
}

/// Extract a short server/client error message from a thrown object (the Api
/// methods throw `Exception('schoolApproveReprint <status> <server text>')`).
String _errMessage(Object e) {
  final t = e.toString();
  if (t.startsWith('Exception: ')) return t.substring('Exception: '.length);
  return t;
}

/// PROJECTS: the school's print projects, live from `GET /client/orders` — the
/// client-scoped project/order read behind the prototype's
/// `GET /api/client/projects` label (that exact route does not exist in the
/// backend; the print orders carry the same project identity). Every field the
/// endpoint does not return renders the honest marker `—` (C28), and an empty
/// list is an honest "No projects yet" state. Never sample rows.
class ProjectsScreen extends StatefulWidget {
  const ProjectsScreen({
    super.key,
    required this.api,
    required this.onOpenOrders,
    required this.onOpenStudio,
  });
  final Api api;
  final VoidCallback onOpenOrders;
  final VoidCallback onOpenStudio;

  @override
  State<ProjectsScreen> createState() => _ProjectsScreenState();
}

class _ProjectsScreenState extends State<ProjectsScreen> {
  List<Map<String, dynamic>> _rows = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await widget.api.clientOrders();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load projects.';
        _loading = false;
      });
    }
  }

  static String _status(Map<String, dynamic> o) => '${o['status'] ?? ''}';

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final total = _rows.length;
    final delivered =
        _rows.where((o) => _status(o).toLowerCase() == 'delivered').length;
    final active = total - delivered;
    final inProduction = _rows
        .where((o) => _status(o).toLowerCase().contains('production'))
        .length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Projects',
              trailing: StatusChip(total > 0 ? '$total total' : '—', dot: true)),
          Text(
              "GET /client/orders · your school's print projects (PRS §15.3).",
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 12),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _rows,
            onRetry: _load,
            emptyIcon: Icons.assignment_outlined,
            emptyTitle: 'No projects yet',
            emptySub: 'A print project appears here as soon as a print order is '
                'raised for your school.',
            builder: (context, items) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                StatGrid(
                  cards: [
                    StatCard(icon: Icons.assignment_outlined, value: '$active', label: 'Active projects', tone: 0),
                    StatCard(icon: Icons.check_circle_outline, value: '$delivered', label: 'Delivered', tone: 1),
                    StatCard(icon: Icons.badge_outlined, value: '—', label: 'Cards in scope', tone: 2),
                    StatCard(
                        icon: Icons.print_outlined,
                        value: '$inProduction',
                        label: 'In production',
                        tone: 0),
                  ],
                ),
                const SizedBox(height: 12),
                for (final o in items) ...[
                  _projectCard(context, o as Map<String, dynamic>),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        // Design Selection & Approval workflow entry
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: cs.primaryContainer,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: cs.primary),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 44, height: 44, alignment: Alignment.center,
                    decoration: BoxDecoration(color: cs.primary, borderRadius: BorderRadius.circular(13)),
                    child: Icon(Icons.palette_outlined, color: cs.onPrimary),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Design Selection & Approval',
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onPrimaryContainer)),
                        Text('Select designs · build assignment rules · allocation · validation · proof · lock. Full 7-stage workflow.',
                            style: TextStyle(
                                fontSize: M3Type.small, color: cs.onPrimaryContainer.withOpacity(0.85))),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Align(
                alignment: Alignment.centerLeft,
                child: PrActionChip('Open Design Studio', icon: Icons.arrow_forward_outlined, onTap: widget.onOpenStudio),
              ),
            ],
          ),
        ),
      ],
      ),
    );
  }

  Widget _projectCard(BuildContext context, Map<String, dynamic> p) {
    final cs = Theme.of(context).colorScheme;
    final st = '${p['status'] ?? ''}';
    final ok = st.toLowerCase() == 'delivered';
    final warn = st.toLowerCase().contains('production');
    final tone = ok ? 1 : (warn ? 0 : 2);
    final icon = ok ? Icons.check_circle_outline : (warn ? Icons.print_outlined : Icons.pending_outlined);
    // Card tap = open the order progress screen (prototype `data-project`).
    return InkWell(
      onTap: widget.onOpenOrders,
      borderRadius: BorderRadius.circular(16),
      child: SectionCard(
        flat: false,
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Container(
                width: 44, height: 44, alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: M3Vibrant.container(cs, tone),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(icon, color: M3Vibrant.onContainer(cs, tone)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${p['projectName'] ?? '—'}',
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    // `productKind` / `orderNo` are what GET /client/orders
                    // returns; grade/template are not in the payload → `—`.
                    Text('${p['productKind'] ?? '—'} · Order ${p['orderNo'] ?? '—'}',
                        style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              PrPill(st.isEmpty ? '—' : st),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              _meta(context, '—', 'Cards'),
              _meta(context, '—', 'Progress'),
              _meta(context, '—', 'Vendor'),
              _meta(context, '—', 'Due'),
            ],
          ),
        ],
      ),
    );
  }

  Widget _meta(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: cs.onSurface)),
          Text(l, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// PROOFS (C36): `GET /school/proofs`, live-wired, with a bulk-approve bar.
class ProofsScreen extends StatefulWidget {
  const ProofsScreen({super.key, required this.api});
  final Api api;

  @override
  State<ProofsScreen> createState() => _ProofsScreenState();
}

class _ProofsScreenState extends State<ProofsScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _filter = 'pending';
  String? _busyId;

  /// `GET /school/proofs` returns `{id,status,version,createdAt,designName,
  /// studentId,studentName,admissionNo}` — the per-student proof sheet is NOT
  /// in the payload (`studentName`/`admissionNo` are null by design), so a field
  /// the read does not carry renders `—`. Never the literal Dart `null`, which
  /// is what `'${p['student']}'` used to print.
  static String _v(dynamic v) {
    final s = '${v ?? ''}'.trim();
    return (s.isEmpty || s == 'null') ? '\u2014' : s;
  }

  /// ISO timestamp → `YYYY-MM-DD` (or `—` when the row carries none).
  static String _dateOnly(dynamic v) {
    final s = _v(v);
    return s.length >= 10 ? s.substring(0, 10) : s;
  }

  /// Live R-2 delegation ledger (`GET /school/delegations`) — the proofs header
  /// names the ACTIVE proof.approve delegate, or states honestly that the
  /// Principal is the final approver. Never a sample name (A1 honesty fix).
  List<dynamic> _delegations = const [];
  bool _delegLoaded = false;
  String? _delegError;

  /// Selected pending proof ids for the bulk sign-off bar (prototype 'bulk-bar').
  /// `Approve selected` calls the REAL `POST /school/proofs/bulk-sign-off`
  /// ([_approveBulk]); the server validates + audits each proof individually and
  /// reports approved / skipped / rejected counts.
  final Set<String> _bulkSel = {};

  @override
  void initState() {
    super.initState();
    _load();
    _loadDelegations();
  }

  /// Active delegations for proof.approve — live rows only; an empty ledger is
  /// the honest "you are the final approver" state.
  List<Map> get _activeDelegations {
    final now = DateTime.now();
    return _delegations.whereType<Map>().where((d) {
      if (d['is_active'] != true) return false;
      final exp = d['expires_at'];
      if (exp is String && exp.isNotEmpty) {
        final dt = DateTime.tryParse(exp);
        if (dt != null && dt.isBefore(now)) return false;
      }
      return true;
    }).toList(growable: false);
  }

  Future<void> _loadDelegations() async {
    try {
      final rows = await widget.api.schoolDelegations();
      if (!mounted) return;
      setState(() {
        _delegations = rows;
        _delegLoaded = true;
        _delegError = null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _delegLoaded = true;
        _delegError = 'Could not read the delegation ledger (GET /school/delegations).';
      });
    }
  }

  /// The prototype's "Default final approver" line, built ONLY from live rows.
  String get _approverLine {
    if (_delegError != null) {
      return 'You are the final approver (C36). $_delegError';
    }
    if (!_delegLoaded) return 'Reading the delegation ledger…';
    final active = _activeDelegations;
    if (active.isEmpty) {
      return 'You are the final approver (C36). No proof.approve delegation is active.';
    }
    final who = active
        .map((d) => '${d['delegate_name'] ?? '—'} (${d['authority'] ?? '—'})')
        .join(', ');
    return 'You are the final approver (C36). Active delegation: $who.';
  }


  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolProofs();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; _bulkSel.clear(); });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load proofs.'; _loading = false; });
    }
  }

  /// Principal sign-off (C89 gate) — real POST /school/proofs/:id/sign-off.
  Future<void> _approve(Map<String, dynamic> p) async {
    final id = '${p['id']}';
    setState(() => _busyId = id);
    try {
      await widget.api.signOffProof(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Proof signed off (approved).')));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not approve proof: $e')));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  /// P-141 bulk sign-off (C89 gate) — real POST /school/proofs/bulk-sign-off.
  /// Each proof is validated + audited individually (C36); a rejected/skipped
  /// proof is reported, never silently dropped.
  Future<void> _approveBulk(Set<String> ids) async {
    if (ids.isEmpty) return;
    setState(() => _busyId = '__bulk__');
    try {
      final r = await widget.api.bulkSignOffProof(ids.toList());
      if (!mounted) return;
      final approved = (r['approved'] as List?)?.length ?? 0;
      final skipped = (r['skipped'] as List?)?.length ?? 0;
      final rejected = (r['rejected'] as List?)?.length ?? 0;
      var msg = 'Signed off $approved proof${approved == 1 ? '' : 's'}.';
      if (skipped > 0) msg += ' $skipped already approved.';
      if (rejected > 0) msg += ' $rejected rejected (foreign/not found).';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not bulk approve: $e')));
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  /// Proof history (versions + dates) from the already-loaded record — real
  /// metadata, no fabricated preview.
  void _showHistory(Map<String, dynamic> p) {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Proof history'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Student: ${_v(p['studentName'] ?? p['student_name'])} · '
                '${_v(p['className'] ?? p['class_name'])}'),
            const SizedBox(height: 8),
            Text('Design: ${_v(p['designName'])}'),
            const SizedBox(height: 8),
            Text('Version ${_v(p['version'])} · '
                '${_dateOnly(p['createdAt'] ?? p['created_at'])}'),
            const SizedBox(height: 8),
            Text('Status: ${p['status'] ?? '—'}',
                style: TextStyle(
                    color: Theme.of(ctx).colorScheme.primary,
                    fontWeight: FontWeight.w700)),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Close')),
        ],
      ),
    );
  }

  List<dynamic> get _filtered {
    if (_filter == 'pending') {
      return _items.where((p) =>
          '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending').toList();
    }
    return _items;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final pending = _items.where((p) =>
        '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending').length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Correction request pending',
              trailing: StatusChip('$pending pending', tone: PillTone.warn, dot: true)),
          Text(_approverLine,
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          Wrap(spacing: 8, runSpacing: 8, children: [
            M3Chip('Pending ($pending)',
                selected: _filter == 'pending',
                onTap: () => setState(() => _filter = 'pending')),
            M3Chip('All', selected: _filter == 'all', onTap: () => setState(() => _filter = 'all')),
          ]),
          const SizedBox(height: 10),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _filtered,
            onRetry: _load,
            emptyIcon: Icons.verified_user_outlined,
            emptyTitle: 'Queue clear',
            emptySub: _filter == 'pending'
                ? 'No proofs are waiting on your approval.'
                : 'No proofs on record.',
            builder: (context, items) => Column(
              children: [
                for (final p in items) ...[
                  _proofCard(context, p as Map<String, dynamic>),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
          // Bulk sign-off bar (prototype 'bulk-bar') — REAL batch endpoint:
          // POST /school/proofs/bulk-sign-off (api.bulkSignOffProof).
          if (pending > 0) ...[
            const SizedBox(height: 8),
            _bulkBar(context),
          ],
        ],
      ),
    );
  }

  Widget _proofCard(BuildContext context, Map<String, dynamic> p) {
    final cs = Theme.of(context).colorScheme;
    final pending = '${p['status']}'.toLowerCase() == 'pending';
    final tags = (p['tags'] as List?)?.cast<String>() ?? const <String>[];
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Bulk-select checkbox (prototype 'bulk-check'), shown only on
            // pending proofs. Selection drives the bulk bar, whose
            // `Approve selected` calls the real batch sign-off endpoint.
            if (pending) ...[
              IconButton(
                visualDensity: VisualDensity.compact,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                icon: Icon(
                  _bulkSel.contains('${p['id']}')
                      ? Icons.check_box
                      : Icons.check_box_outline_blank,
                  size: 22,
                  color: _bulkSel.contains('${p['id']}')
                      ? cs.primary
                      : cs.onSurfaceVariant,
                ),
                onPressed: () => setState(() {
                  final id = '${p['id']}';
                  if (_bulkSel.contains(id)) {
                    _bulkSel.remove(id);
                  } else {
                    _bulkSel.add(id);
                  }
                }),
              ),
              const SizedBox(width: 4),
            ],
            Container(
              width: 48, height: 48, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: pending ? cs.primaryContainer : cs.secondaryContainer,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(Icons.badge_outlined,
                  color: pending ? cs.onPrimaryContainer : cs.onSecondaryContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text('${p['id']}',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(width: 8),
                      PrPill(p['status']),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                      '${_v(p['studentName'] ?? p['student_name'])} · '
                      '${_v(p['className'] ?? p['class_name'])} · '
                      'Roll ${_v(p['rollNo'])} · ${_v(p['admissionNo'])}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  // Real payload fields: design name + proof date. The student
                  // columns stay `—` until the read projects a proof sheet.
                  Text('proof ${_v(p['version'])} · ${_v(p['designName'])} · '
                      '${_dateOnly(p['createdAt'] ?? p['created_at'])}',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  if (tags.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Wrap(spacing: 6, runSpacing: 6, children: [
                      for (final t in tags) StatusChip(t, dot: true),
                    ]),
                  ],
                ],
              ),
            ),
          ],
        ),
        if (_v(p['remarks']) != '\u2014') ...[
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(_v(p['remarks']),
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
        ],
        const SizedBox(height: 10),
        Wrap(spacing: 8, runSpacing: 8, children: [
          // Prototype label is "Approval history"; the data is the real loaded
          // record (version · date · design · status). View/Zoom are omitted:
          // the proof model carries no image URL, so a fake preview would be a
          // fabricated result.
          PrActionChip('Approval history',
              icon: Icons.history_outlined, onTap: () => _showHistory(p)),
        ]),
        if (pending) ...[
          const SizedBox(height: 12),
          // Approve is a real client-scoped sign-off (C89 gate). Request
          // changes is omitted: no reject/revision endpoint exists yet.
          SizedBox(
            width: double.infinity,
            child: PrButton(
              'Approve proof',
              icon: Icons.thumb_up_outlined,
              onTap: _busyId == '${p['id']}' ? null : () => _approve(p),
            ),
          ),
        ],
      ],
    );
  }

  /// Bulk sign-off bar (prototype 'bulk-bar'): select-all + "Approve selected".
  /// `Approve selected` calls the REAL `POST /school/proofs/bulk-sign-off`
  /// ([_approveBulk]); the server validates + audits each proof individually and
  /// returns approved / skipped / rejected, which the snackbar reports verbatim.
  Widget _bulkBar(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final pendItems = _items
        .where((p) =>
            '${(p as Map<String, dynamic>)['status']}'.toLowerCase() == 'pending')
        .toList();
    final sel = _bulkSel
        .where((id) => pendItems.any((p) => '${(p as Map<String, dynamic>)['id']}' == id))
        .toSet();
    final nSel = sel.length;
    final disabled = nSel == 0;
    final allOn = pendItems.isNotEmpty && nSel == pendItems.length;
    return Container(
      margin: const EdgeInsets.only(top: 6),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Row(
        children: [
          InkWell(
            onTap: () => setState(() {
              if (allOn) {
                _bulkSel.clear();
              } else {
                _bulkSel
                  ..clear()
                  ..addAll(
                      pendItems.map((p) => '${(p as Map<String, dynamic>)['id']}'));
              }
            }),
            borderRadius: BorderRadius.circular(6),
            child: Icon(
              allOn ? Icons.check_box : Icons.check_box_outline_blank,
              color: cs.primary,
              size: 22,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'Approving $nSel of ${pendItems.length} pending proof${pendItems.length == 1 ? '' : 's'}',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
          PrButton(
            'Approve selected',
            icon: Icons.thumb_up_outlined,
            onTap: disabled || _busyId == '__bulk__'
                ? null
                : () => _approveBulk(sel),
            small: true,
            // A Row cannot give a child infinite width — `block` (the default)
            // wraps the button in `SizedBox(width: double.infinity)`, which
            // threw "BoxConstraints forces an infinite width" and took the whole
            // proofs screen down as soon as one proof was pending.
            block: false,
          ),
        ],
      ),
    );
  }
}

/// ORDERS: order progress for the school's print orders, live from
/// `GET /client/orders`. The order's OWN stage + progress bar are REAL — derived
/// from `print_orders.status` (draft|confirmed|released|printing|completed|
/// ready_for_dispatch|delivered|closed) mapped onto the prototype funnel. The
/// per-stage CARD COUNTS and the due date come from vendor-side production data
/// this client read does not return, so those cells render `—` (C28) — never
/// sample numbers. The timeline is built from the real order timestamps.
class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key, required this.api});
  final Api api;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  List<Map<String, dynamic>> _rows = const [];
  int _sel = 0;
  bool _loading = true;
  String? _error;

  /// The prototype's stage order (screenOrders): Queued → Delivered.
  static const _stages = [
    'Queued', 'Printing', 'Finishing', 'QC', 'Dispatched', 'Delivered',
  ];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await widget.api.clientOrders();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        if (_sel >= _rows.length) _sel = 0;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load orders.';
        _loading = false;
      });
    }
  }

  /// ISO timestamp → date only; absent → the honest marker `—`.
  static String _fmt(Object? iso) {
    final s = '${iso ?? ''}';
    if (s.isEmpty || s == 'null') return '—';
    return s.split('T').first;
  }

  /// Real `print_orders.status` → the prototype funnel's 6 stages
  /// (screenOrders: Queued → Printing → Finishing → QC → Dispatched → Delivered).
  /// `Finishing` has no distinct status in this read, so it is never the current
  /// stage — the funnel marks only what the server actually reported.
  static int _stageOf(Object? status) {
    switch ('${status ?? ''}'.toLowerCase()) {
      case 'draft':
      case 'confirmed':
        return 0;
      case 'released':
      case 'printing':
        return 1;
      case 'completed':
        return 3;
      case 'ready_for_dispatch':
      case 'shipped':
        return 4;
      case 'delivered':
      case 'closed':
        return 5;
    }
    return -1;
  }

  @override
  Widget build(BuildContext context) {
    final status =
        _rows.isEmpty ? '' : '${_rows[_sel < _rows.length ? _sel : 0]['status'] ?? ''}';
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Order progress',
              trailing: StatusChip(status.isEmpty ? '—' : status, dot: true)),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _rows,
            onRetry: _load,
            emptyIcon: Icons.print_outlined,
            emptyTitle: 'No orders yet',
            emptySub: 'A print order appears here once a project is released to '
                'production for your school.',
            builder: (context, items) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // project chips (prototype `data-project` switch)
                SizedBox(
                  height: 36,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    children: [
                      for (var i = 0; i < items.length; i++)
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: M3Chip(
                              '${items[i]['projectName'] ?? items[i]['orderNo'] ?? '—'}'
                                  .split('\u2014')[0]
                                  .trim(),
                              selected: i == (_sel < items.length ? _sel : 0),
                              onTap: () => setState(() => _sel = i)),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                _orderCard(context,
                    items[_sel < items.length ? _sel : 0] as Map<String, dynamic>),
              ],
            ),
          ),
          PrBanner(
            icon: Icons.info_outline,
            child: const Text(
              'C10 · C13: Stage changes are recorded with timestamps, responsible staff and remarks; only the Production Manager starts printing. Principal view is read-only.',
            ),
          ),
        ],
      ),
    );
  }

  Widget _orderCard(BuildContext context, Map<String, dynamic> o) {
    final cs = Theme.of(context).colorScheme;
    // The order's OWN stage comes from the real `status`; card counts, through-QC
    // totals and the due date are not in the payload → `—` (C28).
    final idx = _stageOf(o['status']);
    final pct = idx < 0
        ? null
        : (idx >= _stages.length - 1
            ? 100
            : (idx / (_stages.length - 1) * 100).round());
    final events = <MapEntry<String, String>>[
      if (_fmt(o['createdAt']) != '—')
        MapEntry('Order created', _fmt(o['createdAt'])),
      if (_fmt(o['confirmedAt']) != '—')
        MapEntry('Confirmed by the vendor', _fmt(o['confirmedAt'])),
      if (_fmt(o['releasedAt']) != '—')
        MapEntry('Released to production', _fmt(o['releasedAt'])),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Container(
                  width: 44, height: 44, alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: cs.primaryContainer, borderRadius: BorderRadius.circular(13)),
                  child: Icon(Icons.print_outlined, color: cs.onPrimaryContainer),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${o['projectName'] ?? '—'}',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      Text(
                          '${o['productKind'] ?? '—'} · Order ${o['orderNo'] ?? '—'} · v${o['version'] ?? '—'}',
                          style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                _meta(context, '—', 'Cards'),
                _meta(context, pct == null ? '—' : '$pct%', 'Progress'),
                _meta(context, '—', 'Through QC'),
                _meta(context, '—', 'Due'),
              ],
            ),
            const SizedBox(height: 14),
            if (pct != null) ...[
              PrProgress(value: pct.toDouble()),
              const SizedBox(height: 12),
            ],
            for (var i = 0; i < _stages.length; i++)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(
                  children: [
                    Icon(
                        idx < 0
                            ? Icons.radio_button_unchecked
                            : (i < idx || idx == _stages.length - 1
                                ? Icons.check_circle
                                : (i == idx
                                    ? Icons.radio_button_checked
                                    : Icons.radio_button_unchecked)),
                        size: 15,
                        color: idx >= 0 && i <= idx
                            ? cs.primary
                            : cs.onSurfaceVariant),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(_stages[i],
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              fontWeight: i == idx ? FontWeight.w700 : FontWeight.w400,
                              color: i == idx ? cs.onSurface : cs.onSurfaceVariant)),
                    ),
                    if (i == idx)
                      Text('current',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            const SizedBox(height: 8),
            Text(
                'The funnel marks this order\'s own stage from its real `status`. '
                'Per-stage card counts are not returned by GET /client/orders → — (C28).',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
        SectionHead('Production timeline',
            trailing: PrActionChip('Stage',
                icon: Icons.add_outlined,
                onTap: () => _showBlocked(
                    context,
                    'Add stage',
                    'C10 · C13: stage changes are recorded by the Production '
                        'Manager. The Principal view is read-only, so a stage '
                        'cannot be added from here.'))),
        SectionCard(
          flat: true,
          children: events.isEmpty
              ? [
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Text('No timeline events recorded yet —',
                        style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ),
                ]
              : [
                  for (final ev in events)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(Icons.check_circle, size: 18, color: cs.primary),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(ev.key,
                                    style: TextStyle(
                                        fontSize: M3Type.listSub,
                                        fontWeight: FontWeight.w600,
                                        color: cs.onSurface)),
                                Text(ev.value,
                                    style: TextStyle(
                                        fontSize: M3Type.tiny,
                                        color: cs.onSurfaceVariant.withOpacity(0.8))),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
        ),
      ],
    );
  }

  Widget _meta(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: cs.onSurface)),
          Text(l, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// DELIVERY (C26): receipt acknowledgement, live from `GET /client/shipments`
/// and `POST /orders/shipments/:id/receipt` (action `confirm_full` /
/// `report_issue`, Principal-authorized). No sample fallback: an empty result is
/// an honest empty state.
class DeliveryScreen extends StatefulWidget {
  const DeliveryScreen({super.key, required this.api});
  final Api api;

  @override
  State<DeliveryScreen> createState() => _DeliveryScreenState();
}

class _DeliveryScreenState extends State<DeliveryScreen> {
  List<Map<String, dynamic>> _rows = const [];
  bool _loading = true;
  String? _error;
  String? _busyId;

  @override
  void initState() {
    super.initState();
    _load();
  }

  String _st(dynamic s) {
    final v = '${s ?? ''}'.toLowerCase();
    if (v == 'delivered' || v == 'received') return 'Delivered';
    if (v == 'partial' || v == 'discrepancy' || v == 'short') return 'Partial';
    return 'In transit';
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await widget.api.clientShipments();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map)
              <String, dynamic>{
                'raw_id': '${r['id'] ?? ''}',
                'project': '${r['projectName'] ?? r['orderNo']}',
                'orderNo': '${r['orderNo'] ?? '—'}',
                'courier': '${r['carrierName'] ?? '—'}',
                'awb': '${r['trackingNo'] ?? '—'}',
                'date': '${r['dispatchDate'] ?? '—'}'.split('T').first,
                'status': _st(r['status']),
                'qtySent': (r['dispatchedQty'] as num?)?.toInt() ?? 0,
                'qtyDelivered': (r['receivedQty'] as num?)?.toInt() ?? 0,
                'by': '',
              },
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load deliveries.';
        _loading = false;
      });
    }
  }

  /// C26 receipt acknowledgement — the real `POST /orders/shipments/:id/receipt`
  /// (Principal / Super Principal / Owner only, enforced by the service).
  Future<void> _ack(Map<String, dynamic> d, String action,
      {String? issueType}) async {
    final id = '${d['raw_id'] ?? ''}';
    if (id.isEmpty) return;
    setState(() => _busyId = id);
    try {
      await widget.api.confirmShipmentReceipt(id, {
        'action': action,
        'level': 'principal',
        if (issueType != null) 'issue_type': issueType,
      });
      if (!mounted) return;
      setState(() => _busyId = null);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(action == 'report_issue'
              ? 'Issue reported to the vendor ($issueType)'
              : 'Receipt confirmed')));
      _load();
    } catch (e) {
      if (!mounted) return;
      setState(() => _busyId = null);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not record the receipt: ${_errMessage(e)}')));
    }
  }

  /// `report_issue` requires one of the backend's issue types (BAD_ISSUE_TYPE
  /// otherwise) — ask, then send the real request.
  Future<void> _report(Map<String, dynamic> d) async {
    final pick = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Report a delivery issue'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final t in ['missing', 'damaged', 'misprinted'])
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(t[0].toUpperCase() + t.substring(1)),
                onTap: () => Navigator.pop(ctx, t),
              ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
        ],
      ),
    );
    if (pick != null) await _ack(d, 'report_issue', issueType: pick);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final pending = _rows.where((d) => d['status'] == 'Partial').length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Delivery',
              trailing: StatusChip(
                  _rows.isEmpty ? '—' : '$pending discrepancies',
                  tone: pending > 0 ? PillTone.warn : PillTone.ok,
                  dot: true)),
          Text('Multi-level acknowledgement (C26): Production Manager dispatch → Vendor status → Principal receipt → Teacher distribution.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 12),
          // Live `GET /client/shipments` only — no sample fallback.
          if (_loading)
            const PrSkeletonList()
          else if (_error != null)
            PrError(message: _error!, onRetry: _load)
          else if (_rows.isEmpty)
            const PrEmpty(
              icon: Icons.local_shipping_outlined,
              title: 'No deliveries yet',
              sub: 'A shipment appears here once the vendor dispatches your '
                  'print order.',
            ),
          for (final d in _rows) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Container(
                    width: 44, height: 44, alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: d['status'] == 'Partial' ? cs.errorContainer : cs.secondaryContainer,
                      borderRadius: BorderRadius.circular(13)),
                    child: Icon(Icons.local_shipping_outlined,
                        color: d['status'] == 'Partial'
                            ? cs.onErrorContainer
                            : cs.onSecondaryContainer),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(d['project'],
                            style: TextStyle(
                                fontSize: M3Type.listTitle,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('${d['orderNo']} · ${d['courier']} · AWB ${d['awb']} · ${d['date']}',
                            style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  PrPill(d['status']),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  _qty(context, '${d['qtySent']}', 'Sent'),
                  _qty(context, '${d['qtyDelivered']}', 'Received'),
                  _qty(context, '${(d['qtySent'] as int) - (d['qtyDelivered'] as int)}', 'Short'),
                ],
              ),
              if ('${d['by']}'.isNotEmpty && '${d['by']}' != '') ...[
                const SizedBox(height: 10),
                Text(d['by'],
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
              if (d['status'] != 'Delivered' && (d['qtySent'] as int) > 0) ...[
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                        child: PrButton('Report',
                            icon: Icons.report_outlined,
                            outlined: true,
                            onTap: _busyId == null ? () => _report(d) : null)),
                    const SizedBox(width: 8),
                    Expanded(
                        child: PrButton('Confirm receipt',
                            icon: Icons.assignment_turned_in_outlined,
                            onTap: _busyId == null
                                ? () => _ack(d, 'confirm_full')
                                : null)),
                  ],
                ),
              ],
            ],
          ),
          const SizedBox(height: 10),
        ],
        ],
      ),
    );
  }

  Widget _qty(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: cs.onSurface)),
          Text(l, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// REPRINTS (C25): final approval (sample data).
class ReprintsScreen extends StatefulWidget {
  const ReprintsScreen({super.key, required this.api});
  final Api api;

  @override
  State<ReprintsScreen> createState() => _ReprintsScreenState();
}

class _ReprintsScreenState extends State<ReprintsScreen> {
  List<Map<String, dynamic>>? _rows;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.reprintRequests();
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in rows)
            if (r is Map)
              <String, dynamic>{
                // `id` is the short display form; `raw_id` is the verbatim
                // backend id sent to the school-approve endpoint.
                'id': '${r['id']}'.split('-').first.toUpperCase(),
                'raw_id': '${r['id']}',
                'status': '${r['status'] ?? '—'}',
                'student': '${r['student_name'] ?? '—'}',
                'cls': '—',
                'reason': '${r['reason'] ?? '—'}',
                'qty': r['quantity'] ?? '—',
                'date': '${r['created_at'] ?? '—'}'.split('T').first,
                'by': '—',
                'note': '${r['reject_reason'] ?? r['charge_responsibility'] ?? '—'}',
              },
        ];
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = 'Could not load reprint requests.');
    }
  }

  /// The list this screen renders: the live `GET /reprint` rows only — no
  /// sample fallback. An empty result is an honest empty state. Both the cards
  /// and the bulk "Approve all" action read from this SAME list, so what the
  /// user sees awaiting a decision is exactly what gets signed off.
  List<Map<String, dynamic>> _visibleList() => _rows ?? const [];

  /// C1=A stage 1 school sign-off on ONE reprint — the Principal's real
  /// `POST /reprint/:id/school-approve` (reprint.school_approve, granted to
  /// school_admin/vice_principal/super_principal by migration 0033).
  Future<void> _schoolApprove(Map<String, dynamic> r) async {
    final id = '${r['raw_id'] ?? r['id']}';
    try {
      await widget.api.schoolApproveReprint(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Reprint approved (school sign-off)')));
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('School sign-off failed: ${_errMessage(e)}')));
    }
  }

  /// "Approve all reprints": loop the C1=A school sign-off over every
  /// currently-visible awaiting-decision reprint. A partial failure is
  /// reported as succeeded/failed — never a blanket fake success.
  Future<void> _schoolApproveAll() async {
    final targets = _visibleList()
        .where((r) => _awaitingReprintDecision('${r['status']}'))
        .toList();
    if (targets.isEmpty) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('No reprints awaiting school sign-off.')));
      return;
    }
    var ok = 0;
    var failed = 0;
    for (final r in targets) {
      try {
        await widget.api.schoolApproveReprint('${r['raw_id'] ?? r['id']}');
        ok++;
      } catch (_) {
        failed++;
      }
    }
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(failed == 0
            ? 'Approved $ok reprint${ok == 1 ? '' : 's'} (school sign-off)'
            : 'Approved $ok reprint${ok == 1 ? '' : 's'}, $failed failed')));
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final list = _visibleList();
    final withP = list.where((r) => _awaitingReprintDecision('${r['status']}')).length;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Reprint requests',
            trailing: StatusChip('$withP awaiting',
                tone: withP > 0 ? PillTone.warn : PillTone.ok, dot: true)),
        Text('C31: the school raises a reprint after a recorded QC failure. '
            'School sign-off (C1=A stage 1) is the Principal\'s action; final '
            'resolution of liability + price (C38/C57 stage 2) belongs to the '
            'vendor-side approver / Super Admin.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_rows == null && _error != null)
          PrError(message: _error!, onRetry: _load)
        else if (_rows == null)
          const PrSkeletonList()
        else if (list.isEmpty)
          const PrEmpty(
            icon: Icons.print_outlined,
            title: 'No reprint requests',
            sub: 'A reprint raised after a recorded QC failure appears here for '
                'your school sign-off.',
          ),
        for (final r in list) ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 44, height: 44, alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: _awaitingReprintDecision('${r['status']}')
                          ? cs.primaryContainer
                          : '${r['status']}'.toLowerCase() == 'approved' ||
                                  '${r['status']}'.toLowerCase() == 'billed'
                              ? cs.secondaryContainer
                              : cs.errorContainer,
                      borderRadius: BorderRadius.circular(13)),
                    child: Icon(
                        _awaitingReprintDecision('${r['status']}')
                            ? Icons.pending_outlined
                            : '${r['status']}'.toLowerCase() == 'approved' ||
                                    '${r['status']}'.toLowerCase() == 'billed'
                                ? Icons.check
                                : Icons.schedule_outlined,
                        color: _awaitingReprintDecision('${r['status']}')
                            ? cs.onPrimaryContainer
                            : '${r['status']}'.toLowerCase() == 'approved' ||
                                    '${r['status']}'.toLowerCase() == 'billed'
                                ? cs.onSecondaryContainer
                                : cs.onErrorContainer),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(children: [
                          Text('${r['id']}',
                              style: TextStyle(
                                  fontSize: M3Type.small,
                                  fontWeight: FontWeight.w700,
                                  color: cs.onSurfaceVariant)),
                          const SizedBox(width: 8),
                          PrPill(r['status']),
                        ]),
                        const SizedBox(height: 4),
                        Text('${r['student']} · ${r['cls']} · ${r['reason']} · ${r['qty']} card · ${r['date']}',
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text('Raised by: ${r['by']}',
                            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: cs.surfaceContainerLow,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(r['note'],
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ),
              if (_awaitingReprintDecision('${r['status']}')) ...[
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: PrButton('Reject',
                          outlined: true,
                          onTap: () => _showBlocked(
                              context, 'Reject reprint', _reprintRejectBlockedReason)),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: PrButton('Approve',
                          icon: Icons.check,
                          onTap: () => _schoolApprove(r)),
                    ),
                  ],
                ),
              ],
            ],
          ),
          const SizedBox(height: 10),
        ],
        Container(
          margin: const EdgeInsets.only(top: 6),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: cs.outlineVariant),
          ),
          child: Row(
            children: [
              Icon(Icons.check_circle_outline, color: cs.primary),
              const SizedBox(width: 10),
              Expanded(
                child: Text('$withP awaiting school sign-off (C1=A stage 1)',
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ),
              PrButton('Approve all',
                  icon: Icons.check,
                  small: true,
                  block: false,
                  onTap: () => _schoolApproveAll()),
            ],
          ),
        ),
      ],
    );
  }
}

/// COMPLAINTS (C37 · C44): SLA-aware, `GET /school/complaints` + status update.
class ComplaintsScreen extends StatefulWidget {
  const ComplaintsScreen({super.key, required this.api});
  final Api api;

  @override
  State<ComplaintsScreen> createState() => _ComplaintsScreenState();
}

class _ComplaintsScreenState extends State<ComplaintsScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;
  String _filter = 'open';
  String? _busyId;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolComplaints();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load complaints.'; _loading = false; });
    }
  }

  List<dynamic> get _filtered {
    if (_filter == 'open') {
      return _items.where((c) => '${(c as Map<String, dynamic>)['status']}'.toLowerCase() != 'closed').toList();
    }
    return _items;
  }

  Future<void> _close(Map<String, dynamic> c) async {
    final id = '${c['id']}';
    setState(() => _busyId = id);
    try {
      await widget.api.updateComplaintStatus(id, 'closed');
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Complaint $id closed (C37).')));
      _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Could not update the complaint.')));
      setState(() => _busyId = null);
    }
  }

  /// Reopen a closed/resolved complaint (C37) — real PATCH /school/complaints/:id (status='open').
  Future<void> _reopen(Map<String, dynamic> c) async {
    final id = '${c['id']}';
    setState(() => _busyId = id);
    try {
      await widget.api.updateComplaintStatus(id, 'open');
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Complaint $id reopened (C37).')));
      _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Could not reopen the complaint.')));
      setState(() => _busyId = null);
    }
  }

  /// Escalate (SLA) — real PATCH /school/complaints/:id (status='escalated').
  Future<void> _escalate(Map<String, dynamic> c) async {
    final id = '${c['id']}';
    setState(() => _busyId = id);
    try {
      await widget.api.updateComplaintStatus(id, 'escalated');
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Complaint $id escalated (SLA).')));
      _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Could not escalate the complaint.')));
      setState(() => _busyId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final open = _items.where((c) => '${(c as Map<String, dynamic>)['status']}'.toLowerCase() != 'closed').length;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Complaints',
              // 'New' complaint is omitted: no POST /school/complaints endpoint
              // exists yet — a dead create chip would violate no-dead-button.
              trailing: const StatusChip('SLA', dot: true)),
          Text('School-level (C37 · C44) · SLA-aware, priority-tagged; overdue escalates.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          Wrap(spacing: 8, runSpacing: 8, children: [
            M3Chip('Open ($open)', selected: _filter == 'open',
                onTap: () => setState(() => _filter = 'open')),
            M3Chip('All', selected: _filter == 'all', onTap: () => setState(() => _filter = 'all')),
          ]),
          const SizedBox(height: 10),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _filtered,
            onRetry: _load,
            emptyIcon: Icons.report_problem_outlined,
            emptyTitle: 'No complaints',
            emptySub: _filter == 'open'
                ? 'No open complaints. School is all clear.'
                : 'No complaints on record.',
            builder: (context, items) => Column(
              children: [
                for (final c in items) ...[
                  _complaintCard(context, c as Map<String, dynamic>),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _complaintCard(BuildContext context, Map<String, dynamic> c) {
    final cs = Theme.of(context).colorScheme;
    final status = '${c['status']}'.toLowerCase();
    final closed = status == 'closed';
    final reopenable = status == 'closed' || status == 'resolved';
    final slaPct = ((c['slaPct'] as num?)?.toDouble() ?? 0).clamp(0, 100);
    final prio = '${c['priority']}'.toLowerCase();
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44, height: 44, alignment: Alignment.center,
              decoration: BoxDecoration(
                color: closed ? cs.secondaryContainer : cs.errorContainer,
                borderRadius: BorderRadius.circular(13)),
              child: Icon(Icons.report_problem_outlined,
                  color: closed ? cs.onSecondaryContainer : cs.onErrorContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Text('${c['id']}',
                        style: TextStyle(
                            fontSize: M3Type.small,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurfaceVariant)),
                    const SizedBox(width: 8),
                    StatusChip(prio.toUpperCase(),
                        tone: prio == 'critical' || prio == 'high'
                            ? PillTone.err
                            : PillTone.warn),
                    const SizedBox(width: 6),
                    PrPill(c['status']),
                  ]),
                  const SizedBox(height: 4),
                  Text('${c['subject']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${c['category']} · assigned: ${c['assignee']} · opened ${c['opened']}',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Text('${c['progress']}',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ),
        const SizedBox(height: 10),
        PrProgress(value: (slaPct).toDouble()),
        const SizedBox(height: 4),
        Text('SLA response window · due ${c['slaDue']} · ${slaPct.round()}% elapsed',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        if (!reopenable) ...[
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(child: PrButton('Escalate', onTap: _busyId == '${c['id']}' ? null : () => _escalate(c), outlined: true)),
              const SizedBox(width: 8),
              Expanded(
                child: PrButton('Close (C37)',
                    icon: Icons.check,
                    onTap: _busyId == c['id'] ? null : () => _close(c)),
              ),
            ],
          ),
        ] else ...[
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: PrButton('Reopen (C37)',
                    icon: Icons.refresh,
                    outlined: true,
                    onTap: _busyId == c['id'] ? null : () => _reopen(c)),
              ),
            ],
          ),
        ],
      ],
    );
  }
}

/// NOTICES: `GET /school/notices`, live-wired.
class NoticesScreen extends StatefulWidget {
  const NoticesScreen({super.key, required this.api, this.onOpen});
  final Api api;

  /// Prototype's "Suggested to you & product updates" card routes to the
  /// Product Updates screen (`pupdates`) — threaded from the app shell.
  final void Function(String screen)? onOpen;

  @override
  State<NoticesScreen> createState() => _NoticesScreenState();
}

class _NoticesScreenState extends State<NoticesScreen> {
  List<dynamic> _items = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final r = await widget.api.schoolNotices();
      if (!mounted) return;
      setState(() { _items = r; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load notices.'; _loading = false; });
    }
  }

  /// Mark all of the caller's school notices read — real PATCH /school/notices/read-all (0028).
  Future<void> _markAllRead() async {
    try {
      await widget.api.markAllNoticesRead();
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('All notices marked as read.')));
      _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Could not mark notices as read.')));
    }
  }

  /// Mark ONE notice read — real PATCH /school/notices/:id/read (0028).
  Future<void> _markRead(Map<String, dynamic> n) async {
    final id = '${n['id']}';
    try {
      await widget.api.markNoticeRead(id);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Notice marked as read.')));
      _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Could not mark the notice as read.')));
    }
  }

  Future<void> _compose() async {
    final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(
      builder: (_) => NoticeComposeScreen(api: widget.api, onPublished: _load),
    ));
    if (ok == true && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Notice published.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Notices',
              trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                PrActionChip('Mark read',
                    icon: Icons.done_all_outlined, onTap: _markAllRead),
                const SizedBox(width: 8),
                PrActionChip('New', icon: Icons.add_outlined, onTap: _compose),
              ])),
          Text('GET/POST /school/notices · announcements broadcast to all roles.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          _suggestedCard(context, cs),
          PrAsync(
            loading: _loading,
            error: _error,
            items: _items,
            onRetry: _load,
            emptyIcon: Icons.notifications_none_outlined,
            emptyTitle: 'No notices yet',
            emptySub: 'Publish the first announcement to your school.',
            emptyAction: PrButton('New notice', icon: Icons.add_outlined, onTap: _compose),
            builder: (context, items) => _grouped(context, items),
          ),
        ],
      ),
    ).hmScreen();
  }

  /// Prototype `screenNotices()` "Suggested to you & product updates" card —
  /// routes to the Product Updates screen (`pupdates`). The unread-suggestion
  /// count lives in the prototype's local state (no backend read), so the
  /// subtitle is honest copy, never a fabricated count.
  Widget _suggestedCard(BuildContext context, ColorScheme cs) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: SectionCard(
        flat: true,
        padding: EdgeInsets.zero,
        children: [
          InkWell(
            onTap: () => widget.onOpen?.call('pupdates'),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: cs.secondaryContainer,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child:
                        Icon(Icons.lightbulb_outline, color: cs.onSecondaryContainer),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Suggested to you & product updates',
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text(
                            'Recommendations from colleagues and new EdumID products.',
                            style: TextStyle(
                                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                  Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Prototype day-grouping (`noticeDay`) — a day label above each day's cards.
  Widget _grouped(BuildContext context, List<dynamic> items) {
    final cs = Theme.of(context).colorScheme;
    final groups = <String, List<dynamic>>{};
    for (final n in items) {
      final m = (n as Map).cast<String, dynamic>();
      final iso = '${m['createdAt'] ?? ''}';
      final day = iso.length >= 10 ? iso.substring(0, 10) : iso;
      groups.putIfAbsent(day, () => []).add(n);
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final entry in groups.entries) ...[
          if (entry.key.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 14, bottom: 6),
              child: Text(_dayLabel(entry.key),
                  style: TextStyle(
                      fontSize: M3Type.tiny,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurfaceVariant)),
            ),
          SectionCard(
            flat: true,
            children: [
              for (var i = 0; i < entry.value.length; i++) ...[
                if (i > 0) Divider(height: 1, color: cs.outlineVariant),
                _noticeRow(context, entry.value[i]),
              ],
            ],
          ),
        ],
      ],
    );
  }

  String _dayLabel(String iso) {
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final that = DateTime(d.year, d.month, d.day);
    final diff = today.difference(that).inDays;
    if (diff == 0) return 'Today';
    if (diff == 1) return 'Yesterday';
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    return '${d.day} ${months[d.month - 1]} ${d.year}';
  }

  Widget _noticeRow(BuildContext context, dynamic n) {
    final cs = Theme.of(context).colorScheme;
    final m = (n as Map<String, dynamic>).cast<String, dynamic>();
    final rawRead = m['readAt'];
    final isRead = rawRead != null && '$rawRead'.isNotEmpty && '$rawRead' != 'null';
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 8, height: 8, margin: const EdgeInsets.only(top: 6),
            decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: isRead ? cs.outlineVariant : cs.primary)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${m['title'] ?? ''}',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text('${m['body'] ?? ''}',
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                Text('${m['createdAt'] ?? 'Just now'}',
                    style: TextStyle(
                        fontSize: M3Type.tiny,
                        color: cs.onSurfaceVariant.withOpacity(0.8))),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    StatusChip(isRead ? 'Read' : 'Unread', dot: true),
                    if (!isRead)
                      PrActionChip('Mark read', icon: Icons.done,
                          onTap: () => _markRead(m)),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// ATTENDANCE (C16 · C34): school-wide monitor, live from the backend.
///
/// The meta counts come from GET /attendance/summary; the per-student roster
/// for one class + date comes from GET /attendance/records; the Principal's
/// audited override (previous → new + reason + timestamp) goes through
/// PATCH /attendance/:id/override. No sample data — every number is real.
class AttendanceScreen extends StatefulWidget {
  const AttendanceScreen({super.key, required this.api});
  final Api api;

  @override
  State<AttendanceScreen> createState() => _AttendanceScreenState();
}

/// One day of the real 6-day present-count trend (from /attendance/summary).
class _TrendDay {
  const _TrendDay(this.day, this.present, this.today);
  final String day; // YYYY-MM-DD
  final int present;
  final bool today;
}

class _AttendanceScreenState extends State<AttendanceScreen> {
  int _tab = 0;
  static const _tabs = ['By class', '6-day trend', 'Corrections', 'Audit log'];

  // ── School-wide meta summary (GET /attendance/summary) ────────────────────
  bool _sumLoading = true;
  String? _sumError;
  int _sumTotal = 0;
  int _sumPresent = 0;
  int _sumAbsent = 0;

  // ── Class picker (GET /school/classes) ────────────────────────────────────
  List<dynamic> _classes = const [];
  bool _classesLoading = true;

  // ── By-class roster (GET /attendance/records) ─────────────────────────────
  String? _classId;
  DateTime _date = DateTime.now();
  late final TextEditingController _dateCtrl;
  List<dynamic> _records = const [];
  bool _recordsLoading = false;
  String? _recordsError;

  // ── 6-day trend (GET /attendance/summary per day) ─────────────────────────
  List<_TrendDay> _trendDays = const [];
  bool _trendLoading = false;
  String? _trendError;

  // ── Corrections review (GET /corrections + POST …/sign-off) ───────────────
  List<Map<String, dynamic>> _corrItems = const [];
  bool _corrLoaded = false;
  bool _corrLoading = false;
  String? _corrError;
  String? _corrBusyId;

  // ── Audit log (GET /school/activity — school-scoped audit trail) ───────────
  /// C16: every override writes an `attendance.override` row into the server
  /// audit trail with `previous_status` · `new_status` · `override_reason` ·
  /// timestamp. `GET /school/activity` is the school-scoped read of that trail
  /// (platform `GET /audit` is Owner-only), so this tab lists REAL override
  /// events instead of claiming no endpoint exists.
  List<Map<String, dynamic>> _auditRows = const [];
  bool _auditLoading = false;
  bool _auditLoaded = false;
  String? _auditError;

  static String _fmt(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  @override
  void initState() {
    super.initState();
    _dateCtrl = TextEditingController(text: _fmt(_date));
    _loadSummary();
    _loadClasses();
  }

  @override
  void dispose() {
    _dateCtrl.dispose();
    super.dispose();
  }

  Future<void> _refreshAll() async {
    await Future.wait([_loadSummary(), _loadClasses()]);
    if (_tab == 1 && _trendDays.isEmpty) await _loadTrend();
    if (_tab == 2) await _loadCorrections();
    if (_tab == 3) await _loadAudit();
    if (_classId != null) await _loadRecords();
  }

  /// C16 audit trail — `GET /school/activity` (school-scoped, read-only).
  ///
  /// The prototype's Audit log tab prints, per override, the timestamp, the
  /// previous value, the new value and the reason. Those are exactly the fields
  /// the server writes into `audit_events.meta` on `PATCH
  /// /attendance/:id/override` (`attendance.service.ts` → `attendance.override`),
  /// so the tab reads them from the real trail and never invents a row. The
  /// route takes no action filter on the mobile contract, so the response is
  /// filtered here to the `attendance*` actions.
  Future<void> _loadAudit() async {
    setState(() {
      _auditLoading = true;
      _auditError = null;
    });
    try {
      final env = await widget.api.schoolActivity(limit: 200);
      final data = env['data'];
      final rows = <Map<String, dynamic>>[
        for (final r in (data is List ? data : const []))
          if (r is Map &&
              '${r['action'] ?? ''}'.toLowerCase().startsWith('attendance'))
            Map<String, dynamic>.from(r),
      ];
      if (!mounted) return;
      setState(() {
        _auditRows = rows;
        _auditLoading = false;
        _auditLoaded = true;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _auditLoading = false;
        _auditError = 'Could not load the audit trail (GET /school/activity). '
            'Server said: ${e.toString().replaceFirst('Exception: ', '')}';
      });
    }
  }

  Future<void> _loadSummary() async {
    setState(() {
      _sumLoading = true;
      _sumError = null;
    });
    try {
      final data =
          await widget.api.attendanceSummary({'att_date': _fmt(_date)});
      if (!mounted) return;
      final classes = (data['classes'] as List?) ?? const [];
      var t = 0, p = 0, a = 0;
      for (final c in classes) {
        final m = (c as Map).cast<String, dynamic>();
        t += (m['total'] as num?)?.toInt() ?? 0;
        p += (m['present'] as num?)?.toInt() ?? 0;
        a += (m['absent'] as num?)?.toInt() ?? 0;
      }
      setState(() {
        _sumTotal = t;
        _sumPresent = p;
        _sumAbsent = a;
        _sumLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _sumError = '$e';
        _sumLoading = false;
      });
    }
  }

  Future<void> _loadClasses() async {
    setState(() => _classesLoading = true);
    try {
      final c = await widget.api.schoolClasses();
      if (!mounted) return;
      setState(() {
        _classes = c;
        _classesLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _classesLoading = false);
    }
  }

  Future<void> _loadRecords() async {
    final classId = _classId;
    if (classId == null) return;
    setState(() {
      _recordsLoading = true;
      _recordsError = null;
    });
    try {
      final r = await widget.api
          .attendanceRecords(classId: classId, attDate: _fmt(_date));
      if (!mounted) return;
      setState(() {
        _records = r;
        _recordsLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _recordsError = '$e';
        _recordsLoading = false;
      });
    }
  }

  Future<void> _loadTrend() async {
    setState(() {
      _trendLoading = true;
      _trendError = null;
    });
    try {
      final results = await Future.wait([
        for (var i = 5; i >= 0; i--)
          widget.api.attendanceSummary(
              {'att_date': _fmt(_date.subtract(Duration(days: i)))}),
      ]);
      if (!mounted) return;
      final days = <_TrendDay>[];
      for (var i = 0; i < results.length; i++) {
        final data = results[i];
        final classes = (data['classes'] as List?) ?? const [];
        var p = 0;
        for (final c in classes) {
          p += ((c as Map)['present'] as num?)?.toInt() ?? 0;
        }
        final d = _date.subtract(Duration(days: 5 - i));
        days.add(_TrendDay(_fmt(d), p, _fmt(d) == _fmt(_date)));
      }
      setState(() {
        _trendDays = days;
        _trendLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _trendError = '$e';
        _trendLoading = false;
      });
    }
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
    );
    if (picked == null) return;
    setState(() {
      _date = picked;
      _dateCtrl.text = _fmt(picked);
    });
    _loadSummary();
    if (_classId != null) _loadRecords();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return RefreshIndicator(
      onRefresh: _refreshAll,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          SectionHead('Attendance monitor',
              trailing:
                  StatusChip(_sumLoading ? '…' : '${_pct()}% today', dot: true)),
          Text('School-wide view (C16 · C34) · GET /attendance/summary · '
              'GET /attendance/records · PATCH /attendance/:id/override · '
              'GET /corrections · GET /school/activity.',
              style:
                  TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 10),
          PrSegTabs(
            tabs: _tabs,
            selected: _tab,
            onSelect: (i) {
              setState(() => _tab = i);
              if (i == 1 && _trendDays.isEmpty && !_trendLoading) _loadTrend();
              if (i == 2 && !_corrLoaded && !_corrLoading) _loadCorrections();
              if (i == 3 && !_auditLoaded && !_auditLoading) _loadAudit();
            },
          ),
          const SizedBox(height: 12),
          _metaRow(context),
          const SizedBox(height: 12),
          if (_tab == 0)
            _byClass(context)
          else if (_tab == 1)
            _trend(context)
          else if (_tab == 2)
            _corrections(context)
          else
            _audit(context),
        ],
      ),
    );
  }

  int _pct() => _sumTotal == 0 ? 0 : (_sumPresent * 100 / _sumTotal).round();

  Widget _metaRow(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_sumLoading) return const PrSkeletonList();
    if (_sumError != null) {
      return Column(children: [
        PrError(message: _sumError!, onRetry: _loadSummary),
        const SizedBox(height: 12),
      ]);
    }
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            _metaTile(context, '$_sumTotal', 'Total'),
            _metaTile(context, '$_sumPresent', 'Present'),
            _metaTile(context, '$_sumAbsent', 'Absent'),
            _metaTile(context, '${_pct()}%', 'Attendance %'),
          ],
        ),
        const SizedBox(height: 8),
        Text('Marked attendance records for ${_fmt(_date)}; every override is '
            'audited with previous → new, reason and timestamp (C16 · C34).',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }

  Widget _metaTile(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Column(
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.listTitle,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface)),
          Text(l,
              textAlign: TextAlign.center,
              style:
                  TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  Widget _byClass(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            if (_classesLoading)
              const LinearProgressIndicator()
            else
              DropdownButtonFormField<String>(
                value: _classId,
                isExpanded: true,
                decoration: const InputDecoration(
                  labelText: 'Class',
                  border: OutlineInputBorder(),
                  prefixIcon: Icon(Icons.school_outlined),
                ),
                items: [
                  for (final c in _classes)
                    DropdownMenuItem<String>(
                      value: '${c['id']}',
                      child: Text('${c['name'] ?? c['id']}'),
                    ),
                ],
                onChanged: (v) {
                  setState(() => _classId = v);
                  _loadRecords();
                },
              ),
            const SizedBox(height: 10),
            TextField(
              readOnly: true,
              controller: _dateCtrl,
              onTap: _pickDate,
              decoration: const InputDecoration(
                labelText: 'Date',
                border: OutlineInputBorder(),
                prefixIcon: Icon(Icons.calendar_today_outlined),
              ),
            ),
            const SizedBox(height: 12),
            PrButton('Load roster',
                icon: Icons.refresh,
                onTap: _classId == null ? null : _loadRecords),
          ],
        ),
        const SizedBox(height: 12),
        PrAsync(
          loading: _recordsLoading && _records.isEmpty,
          error: _recordsError,
          items: _records,
          onRetry: _loadRecords,
          emptyIcon: Icons.event_available_outlined,
          emptyTitle: _classId == null ? 'Pick a class' : 'No marks on record',
          emptySub: _classId == null
              ? 'Choose a class and date, then load the roster.'
              : 'No attendance marks for ${_fmt(_date)} in this class yet.',
          builder: (context, items) => Column(
            children: [
              for (final r in items) ...[
                _recordCard(context, (r as Map).cast<String, dynamic>()),
                const SizedBox(height: 10),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _recordCard(BuildContext context, Map<String, dynamic> r) {
    final cs = Theme.of(context).colorScheme;
    final status = '${r['status'] ?? ''}';
    final overridden = r['overriddenAt'] != null;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        InkWell(
          onTap: () => _openOverride(context, r),
          borderRadius: BorderRadius.circular(10),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: _statusTone(status, cs).$1,
                  borderRadius: BorderRadius.circular(13),
                ),
                child:
                    Icon(_statusIcon(status), color: _statusTone(status, cs).$2),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${r['fullName'] ?? ''}',
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    Text('Roll ${r['rollNo'] ?? '—'} · ${r['admissionNo'] ?? ''}',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              _statusChip(status),
              const SizedBox(width: 4),
              Icon(Icons.chevron_right, size: 18, color: cs.onSurfaceVariant),
            ],
          ),
        ),
        if (overridden) ...[
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              'Audited override (C16): ${r['previousStatus'] ?? '—'} → '
              '${r['status'] ?? ''} · ${r['overrideReason'] ?? ''} · '
              '${r['overriddenAt'] ?? ''}',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
            ),
          ),
        ],
      ],
    );
  }

  (Color, Color) _statusTone(String status, ColorScheme cs) {
    switch (status) {
      case 'present':
        return (cs.primaryContainer, cs.onPrimaryContainer);
      case 'absent':
        return (cs.errorContainer, cs.onErrorContainer);
      case 'late':
        return (cs.tertiaryContainer, cs.onTertiaryContainer);
      default:
        return (cs.surfaceContainerHighest, cs.onSurfaceVariant);
    }
  }

  IconData _statusIcon(String status) {
    switch (status) {
      case 'present':
        return Icons.check_circle_outline;
      case 'absent':
        return Icons.cancel_outlined;
      case 'late':
        return Icons.schedule_outlined;
      default:
        return Icons.radio_button_unchecked;
    }
  }

  Widget _statusChip(String status) {
    switch (status) {
      case 'present':
        return const StatusChip('Present', tone: PillTone.ok, dot: true);
      case 'absent':
        return const StatusChip('Absent', tone: PillTone.err, dot: true);
      case 'late':
        return const StatusChip('Late', tone: PillTone.warn, dot: true);
      default:
        return const StatusChip('Unmarked', dot: true);
    }
  }

  Future<void> _openOverride(
      BuildContext context, Map<String, dynamic> r) async {
    final attId = r['attendanceId'];
    if (attId == null) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('No mark exists for this student yet — a class mark must '
            'be recorded before it can be overridden (C16).'),
      ));
      return;
    }
    var selected = '${r['status'] ?? 'present'}';
    final reasonCtrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        return StatefulBuilder(
          builder: (ctx, setD) => AlertDialog(
            title: const Text('Override attendance'),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${r['fullName'] ?? ''} · Roll ${r['rollNo'] ?? '—'}',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                const SizedBox(height: 12),
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: 'present', label: Text('Present')),
                    ButtonSegment(value: 'absent', label: Text('Absent')),
                    ButtonSegment(value: 'late', label: Text('Late')),
                  ],
                  selected: {selected},
                  onSelectionChanged: (s) {
                    if (s.isNotEmpty) setD(() => selected = s.first);
                  },
                  showSelectedIcon: false,
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: reasonCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Reason (required)',
                    hintText: 'Why is this mark being overridden?',
                    border: OutlineInputBorder(),
                  ),
                ),
              ],
            ),
            actions: [
              TextButton(
                  onPressed: () => Navigator.pop(ctx, false),
                  child: const Text('Cancel')),
              FilledButton(
                onPressed: () {
                  if (reasonCtrl.text.trim().isEmpty) {
                    ScaffoldMessenger.of(ctx).showSnackBar(const SnackBar(
                      content: Text('A reason is required to override (C16).'),
                    ));
                    return;
                  }
                  Navigator.pop(ctx, true);
                },
                child: const Text('Override'),
              ),
            ],
          ),
        );
      },
    );
    final reason = reasonCtrl.text.trim();
    if (confirmed != true || !context.mounted) return;
    try {
      final res = await widget.api.overrideAttendance('$attId', {
        'status': selected,
        'override_reason': reason,
      });
      if (!context.mounted) return;
      final prev = res['previous_status'] ?? r['previousStatus'] ?? '—';
      final neu = res['status'] ?? selected;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(
            'Override recorded (C16): ${r['fullName']} $prev → $neu · $reason'),
      ));
      _loadRecords();
      _loadSummary();
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Override failed: $e')));
    }
  }

  Widget _trend(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_trendLoading) return const PrSkeletonList();
    if (_trendError != null) {
      return Column(children: [
        PrError(message: _trendError!, onRetry: _loadTrend),
        const SizedBox(height: 12),
      ]);
    }
    if (_trendDays.isEmpty) {
      return PrEmpty(
        icon: Icons.bar_chart_outlined,
        title: 'No trend data',
        sub: 'Load the 6-day present-count trend for your school.',
        action: PrButton('Load trend', icon: Icons.refresh, onTap: _loadTrend),
      );
    }
    final maxP =
        _trendDays.fold<int>(1, (a, d) => d.present > a ? d.present : a);
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        SizedBox(
          height: 160,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              for (final d in _trendDays)
                Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Text('${d.present}',
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              color: cs.onSurfaceVariant)),
                      const SizedBox(height: 4),
                      Container(
                        height: d.present / maxP * 120,
                        margin: const EdgeInsets.symmetric(horizontal: 4),
                        decoration: BoxDecoration(
                          color: d.today ? cs.primary : cs.primaryContainer,
                          borderRadius: const BorderRadius.vertical(
                              top: Radius.circular(6)),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(d.day.substring(5),
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        Text('Present counts per day, aggregated from GET /attendance/summary '
            '(C16 · C34).',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }

  Widget _corrections(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // First visit: fetch the live list (GET /corrections). The tab is inside the
    // parent ListView, so the load runs post-frame — never setState in build.
    if (!_corrLoaded && !_corrLoading && _corrError == null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _loadCorrections();
      });
    }
    final open = _corrItems
        .where((c) => '${c['status']}' != 'signed_off' && '${c['status']}' != 'rejected')
        .length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Correction requests',
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
            StatusChip(_corrLoading ? '…' : '$open open',
                tone: open > 0 ? PillTone.warn : PillTone.neutral, dot: true),
          ],
        ),
        const SizedBox(height: 2),
        Text(
            'Live GET /corrections (school-scoped) · final sign-off is '
            'POST /corrections/:id/sign-off (Principal / Super Principal / Owner).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_corrLoading)
          const PrSkeletonList()
        else if (_corrError != null)
          PrError(message: _corrError!, onRetry: _loadCorrections)
        else if (_corrItems.isEmpty)
          const PrEmpty(
            icon: Icons.rule_outlined,
            title: 'No correction requests',
            sub: 'No data-correction request is on record for this school right now.',
          )
        else
          for (final c in _corrItems) ...[
            _corrCard(context, c),
            const SizedBox(height: 10),
          ],
      ],
    );
  }

  /// GET /corrections — the school's data-correction requests (never
  /// `/school/corrections`: that route is 404).
  Future<void> _loadCorrections() async {
    setState(() {
      _corrLoading = true;
      _corrError = null;
    });
    try {
      final rows = await widget.api.schoolCorrections();
      if (!mounted) return;
      setState(() {
        _corrItems = [
          for (final r in rows)
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _corrLoaded = true;
        _corrLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _corrLoading = false;
        _corrError = 'Could not read the correction requests (GET /corrections).';
      });
    }
  }

  /// POST /corrections/:id/sign-off. The server decides eligibility
  /// (`SIGN_OFF_NOT_PERMITTED` / `TEACHER_APPROVAL_REQUIRED`); success refreshes
  /// the list and confirms honestly — a refusal shows the server's own message.
  Future<void> _signOffCorrection(Map<String, dynamic> c) async {
    final id = '${c['id'] ?? ''}';
    if (id.isEmpty || _corrBusyId != null) return;
    setState(() => _corrBusyId = id);
    try {
      await widget.api.signOffCorrection(id);
      if (!mounted) return;
      setState(() => _corrBusyId = null);
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Correction signed off — the student card stage moved to '
              'the correction event (audited).')));
      await _loadCorrections();
    } catch (e) {
      if (!mounted) return;
      setState(() => _corrBusyId = null);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Sign-off refused: ${_errMessage(e)}')));
    }
  }

  /// One correction request card — student, class, reason (field + old→new),
  /// status. A field the API does not return renders the honest `—`.
  Widget _corrCard(BuildContext context, Map<String, dynamic> c) {
    final cs = Theme.of(context).colorScheme;
    final status = '${c['status'] ?? '—'}';
    final teacherFault = '${c['fault_party'] ?? ''}' == 'teacher';
    final canSign = status == 'teacher_approved' || (teacherFault && status == 'pending');
    final busy = _corrBusyId == '${c['id']}';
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
                color: cs.primaryContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.rule_outlined, color: cs.onPrimaryContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text('${c['student_name'] ?? '—'}',
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontSize: M3Type.listSub,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                      ),
                      const SizedBox(width: 8),
                      _corrChip(status),
                    ],
                  ),
                  Text(
                      'Class ${_shortId(c['class_id'])} · ${c['field'] ?? '—'} · '
                      '${_change(c)}',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  Text(
                      'Raised by ${c['raised_by_role'] ?? '—'} · '
                      '${_fmtDate('${c['created_at'] ?? ''}')}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Wrap(spacing: 8, runSpacing: 8, children: [
          PrActionChip('Detail',
              icon: Icons.open_in_new, onTap: () => _openCorrDetail(c)),
          if (busy)
            const SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(strokeWidth: 2))
          else if (canSign)
            PrButton('Sign off',
                icon: Icons.verified_outlined,
                expanded: false,
                onTap: () => _signOffCorrection(c))
          else if (status == 'pending')
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Text('Awaiting the class teacher\u2019s endorsement (C24).',
                  style: TextStyle(
                      fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ),
        ]),
      ],
    );
  }

  /// The prototype's request-detail sheet: every live field, `—` when absent.
  void _openCorrDetail(Map<String, dynamic> c) {
    showDialog<void>(
      context: context,
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        return AlertDialog(
          title: Text('Correction ${_shortId(c['id'])}'),
          content: SizedBox(
            width: double.maxFinite,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  PrKvTable(rows: [
                    MapEntry('Student', '${c['student_name'] ?? '—'}'),
                    MapEntry('Class', _shortId(c['class_id'])),
                    MapEntry('Field', '${c['field'] ?? '—'}'),
                    MapEntry('Current value', '${c['old_value'] ?? '—'}'),
                    MapEntry('Requested value', '${c['new_value'] ?? '—'}'),
                    MapEntry('Reason / note', '${c['note'] ?? '—'}'),
                    MapEntry('Raised by', '${c['raised_by_role'] ?? '—'}'),
                    MapEntry('Fault party', '${c['fault_party'] ?? '—'}'),
                    MapEntry('Teacher note', '${c['teacher_note'] ?? '—'}'),
                    MapEntry('Status', '${c['status'] ?? '—'}'),
                    MapEntry('Signed off at', _fmtDate('${c['signed_off_at'] ?? ''}')),
                    MapEntry('Reject reason', '${c['reject_reason'] ?? '—'}'),
                  ]),
                  const SizedBox(height: 8),
                  Text(
                      'A non-teacher-fault correction needs the class teacher\u2019s '
                      'endorsement first; the server enforces it (TEACHER_APPROVAL_REQUIRED).',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.of(ctx).pop(),
                child: const Text('Close')),
            if (_corrBusyId == null &&
                ('${c['status']}' == 'teacher_approved' ||
                    ('${c['fault_party']}' == 'teacher' && '${c['status']}' == 'pending')))
              FilledButton(
                onPressed: () async {
                  Navigator.of(ctx).pop();
                  await _signOffCorrection(c);
                },
                child: const Text('Sign off'),
              ),
          ],
        );
      },
    );
  }

  StatusChip _corrChip(String status) => switch (status) {
        'signed_off' => const StatusChip('Signed off', tone: PillTone.ok, dot: true),
        'teacher_approved' =>
          const StatusChip('Teacher approved', tone: PillTone.warn, dot: true),
        'rejected' => const StatusChip('Rejected', tone: PillTone.err, dot: true),
        'pending' => const StatusChip('Pending', tone: PillTone.warn, dot: true),
        _ => StatusChip(status),
      };

  /// Honest old→new for the changed field; `—` when neither is returned.
  String _change(Map<String, dynamic> c) {
    final o = c['old_value'];
    final n = c['new_value'];
    if (o == null && n == null) return '—';
    return '${o ?? '—'} → ${n ?? '—'}';
  }

  /// `—` for an empty id, else the short (first 8) form of a UUID.
  static String _shortId(dynamic v) {
    final s = '${v ?? ''}'.trim();
    if (s.isEmpty || s == 'null') return '—';
    return s.length > 8 ? s.substring(0, 8) : s;
  }

  String _fmtDate(String iso) {
    if (iso.isEmpty || iso == 'null') return '—';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    String two(int v) => v.toString().padLeft(2, '0');
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    return '${two(d.day)} ${months[d.month - 1]} ${two(d.hour)}:${two(d.minute)}';
  }

  /// Audit log tab — LIVE from `GET /school/activity` (see [_loadAudit]).
  ///
  /// The prototype prints, per override: timestamp · previous value · new value
  /// · reason. Those come from the server's own `audit_events.meta`
  /// (`previous_status` / `new_status` / `override_reason`), so a row the read
  /// does not carry renders `—` and nothing is invented.
  Widget _audit(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHead(
          'Audit log',
          trailing: StatusChip(
            _auditLoading
                ? '…'
                : '${_auditRows.length} override${_auditRows.length == 1 ? '' : 's'}',
            dot: true,
          ),
        ),
        Text(
          'Audit rule (C16 · C34): every override records timestamp, previous '
          'value, new value and reason. Source: GET /school/activity '
          '(school-scoped audit trail).',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 10),
        PrAsync(
          loading: _auditLoading,
          error: _auditError,
          items: _auditRows,
          onRetry: _loadAudit,
          emptyIcon: Icons.history_toggle_off_outlined,
          emptyTitle: 'No overrides yet',
          emptySub: 'Every attendance override you make appears here with its '
              'previous status, new status and reason.',
          builder: (context, items) => Column(
            children: [
              for (final r in items) ...[
                _auditRow(context, r as Map<String, dynamic>),
                const SizedBox(height: 8),
              ],
            ],
          ),
        ),
      ],
    );
  }

  /// One real `attendance.override` audit row: actor · role, action, the
  /// server's previous → new status, the reason and the timestamp.
  Widget _auditRow(BuildContext context, Map<String, dynamic> r) {
    final cs = Theme.of(context).colorScheme;
    final meta = (r['meta'] is Map)
        ? Map<String, dynamic>.from(r['meta'] as Map)
        : const <String, dynamic>{};
    final actor = (r['actor'] is Map)
        ? Map<String, dynamic>.from(r['actor'] as Map)
        : const <String, dynamic>{};
    String s(dynamic v) {
      final t = '${v ?? ''}'.trim();
      return (t.isEmpty || t == 'null') ? '\u2014' : t;
    }

    final who = s(actor['name'] ?? actor['email']);
    final role = s(actor['role']);
    final prev = s(meta['previous_status']);
    final next = s(meta['new_status']);
    final reason = s(meta['override_reason']);
    final cls = s(meta['att_date']);
    final period = s(meta['period']);
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            Icon(Icons.history_outlined, size: 18, color: cs.primary),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                '$who${role == '\u2014' ? '' : ' · $role'}',
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface),
              ),
            ),
            Text(_fmtDate(s(r['at'])),
                style:
                    TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 8),
        Text('$prev \u2192 $next',
            style: TextStyle(
                fontSize: M3Type.listSub,
                fontWeight: FontWeight.w700,
                color: cs.onSurface)),
        const SizedBox(height: 2),
        Text('Reason: $reason',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 2),
        Text('Date: $cls · Period $period · ${s(r['action'])}',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }
}

/// ATTENDANCE RECORD (attdetail) — prototype `PR_screenAttDetail`, CLASS-WISE.
///
/// HONEST STATE (principal wave-2): the prototype renders ONE student's month
/// (name · `92%` · November cell grid). The backend has **no per-student monthly
/// read and no per-student percentage**; it only exposes
///   • `GET /school/classes` — the class picker,
///   • `GET /attendance/summary?class_id&att_date` — per-class
///     present/absent/late/total for a date,
///   • `GET /attendance/records?class_id&att_date` — per-student status rows.
/// So the screen keeps the prototype's hero + ring + counts + student list but
/// scopes them to the selected CLASS and date, and the month calendar / weekly
/// bars (no endpoint) become an explicit note. No sample name, no sample `92%`.
class AttDetailScreen extends StatefulWidget {
  const AttDetailScreen({super.key, required this.api, required this.onBack});
  final Api api;
  final VoidCallback onBack;

  @override
  State<AttDetailScreen> createState() => _AttDetailScreenState();
}

class _AttDetailScreenState extends State<AttDetailScreen> {
  List<dynamic> _classes = const [];
  bool _classesLoading = true;
  String? _classId;
  DateTime _date = DateTime.now();
  late final TextEditingController _dateCtrl;
  Map<String, dynamic>? _row;
  List<dynamic> _records = const [];
  bool _loading = false;
  String? _error;

  static String _fmt(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';

  @override
  void initState() {
    super.initState();
    _dateCtrl = TextEditingController(text: _fmt(_date));
    _loadClasses();
  }

  @override
  void dispose() {
    _dateCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadClasses() async {
    setState(() => _classesLoading = true);
    try {
      final c = await widget.api.schoolClasses();
      if (!mounted) return;
      setState(() {
        _classes = c;
        _classesLoading = false;
        if (_classId == null && c.isNotEmpty && c.first is Map) {
          _classId = '${(c.first as Map)['id']}';
        }
      });
      if (_classId != null) await _load();
    } catch (_) {
      if (!mounted) return;
      setState(() => _classesLoading = false);
    }
  }

  Future<void> _load() async {
    final classId = _classId;
    if (classId == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final sum = await widget.api
          .attendanceSummary({'class_id': classId, 'att_date': _fmt(_date)});
      final recs = await widget.api
          .attendanceRecords(classId: classId, attDate: _fmt(_date));
      if (!mounted) return;
      Map<String, dynamic>? row;
      final classes = (sum['classes'] as List?) ?? const [];
      for (final c in classes) {
        if (c is! Map) continue;
        final m = c.cast<String, dynamic>();
        if ('${m['class_id']}' == classId) {
          row = m;
          break;
        }
      }
      setState(() {
        _row = row;
        _records = recs;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
    );
    if (picked == null) return;
    setState(() {
      _date = picked;
      _dateCtrl.text = _fmt(picked);
    });
    await _load();
  }

  String _className() {
    for (final c in _classes) {
      if (c is Map && '${c['id']}' == _classId) {
        return '${c['name'] ?? c['id']}';
      }
    }
    return 'Attendance record';
  }

  int? _i(String k) => (_row?[k] as num?)?.toInt();

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final present = _i('present');
    final absent = _i('absent');
    final late = _i('late');
    final total = _i('total');
    final pct = (total == null || total == 0 || present == null)
        ? null
        : (present * 100 / total).round();
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PrActionChip('Back to attendance',
            icon: Icons.arrow_back, onTap: widget.onBack),
        const SizedBox(height: 12),
        HeroCard(
          name: _className(),
          subtitle: 'Class record · ${_fmt(_date)}',
          tag: pct == null ? '— present' : '$pct% present',
        ),
        const SizedBox(height: 16),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            if (_classesLoading)
              const LinearProgressIndicator()
            else
              DropdownButtonFormField<String>(
                value: _classId,
                isExpanded: true,
                decoration: const InputDecoration(
                  labelText: 'Class',
                  border: OutlineInputBorder(),
                  prefixIcon: Icon(Icons.school_outlined),
                ),
                items: [
                  for (final c in _classes)
                    if (c is Map)
                      DropdownMenuItem<String>(
                        value: '${c['id']}',
                        child: Text('${c['name'] ?? c['id']}'),
                      ),
                ],
                onChanged: (v) {
                  setState(() => _classId = v);
                  _load();
                },
              ),
            const SizedBox(height: 10),
            TextField(
              readOnly: true,
              controller: _dateCtrl,
              onTap: _pickDate,
              decoration: const InputDecoration(
                labelText: 'Date',
                border: OutlineInputBorder(),
                prefixIcon: Icon(Icons.calendar_today_outlined),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (_loading)
          const PrSkeletonList(rows: 4)
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (_classId == null)
          const PrEmpty(
            icon: Icons.event_available_outlined,
            title: 'Pick a class',
            sub: 'Choose a class to see its attendance record.',
          )
        else ...[
          SectionCard(
            flat: false,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  _ring(context, pct),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      children: [
                        _cell(context, present == null ? '—' : '$present',
                            'Present', cs.primary),
                        _cell(context, absent == null ? '—' : '$absent',
                            'Absent', cs.error),
                        _cell(context, late == null ? '—' : '$late', 'Late',
                            cs.tertiary),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                      'Marked for ${_fmt(_date)}: '
                      '${total ?? '—'}',
                      style: TextStyle(
                          fontSize: M3Type.small,
                          color: cs.onSurfaceVariant)),
                  Text(pct == null ? 'Attendance —' : 'Attendance $pct%',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.primary)),
                ],
              ),
            ],
          ),
          const SizedBox(height: 12),
          SectionHead('Students', trailing: Text('$_records rows',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
          if (_records.isEmpty)
            const PrEmpty(
              icon: Icons.event_available_outlined,
              title: 'No marks on record',
              sub: 'No attendance marks exist for this class and date yet.',
            )
          else
            SectionCard(
              flat: true,
              children: [
                for (final r in _records)
                  if (r is Map)
                    M3ListItem(
                      icon: _recIcon('${r['status'] ?? ''}'),
                      title: '${r['fullName'] ?? '—'}',
                      subtitle: 'Roll ${r['rollNo'] ?? '—'} · '
                          '${r['admissionNo'] ?? '—'}',
                      trailing: _recChip('${r['status'] ?? ''}'),
                    ),
              ],
            ),
          PrBanner(
            icon: Icons.info_outline,
            child: const Text(
              'The month calendar and weekly bars need a per-student monthly '
              'read; the backend only exposes class summaries and per-date '
              'records, so they are not shown. Today reflects the live class '
              'mark; overrides are audited (C16 · C34).',
            ),
          ),
        ],
      ],
    );
  }

  IconData _recIcon(String status) => switch (status) {
        'present' => Icons.check_circle_outline,
        'absent' => Icons.cancel_outlined,
        'late' => Icons.schedule_outlined,
        _ => Icons.radio_button_unchecked,
      };

  Widget _recChip(String status) => switch (status) {
        'present' => const StatusChip('Present', tone: PillTone.ok, dot: true),
        'absent' => const StatusChip('Absent', tone: PillTone.err, dot: true),
        'late' => const StatusChip('Late', tone: PillTone.warn, dot: true),
        _ => const StatusChip('Unmarked', dot: true),
      };

  Widget _ring(BuildContext context, int? pct) {
    final cs = Theme.of(context).colorScheme;
    return SizedBox(
      width: 96, height: 96,
      child: Stack(
        alignment: Alignment.center,
        children: [
          SizedBox(
            width: 96, height: 96,
            child: CircularProgressIndicator(
              value: (pct ?? 0) / 100,
              strokeWidth: 8,
              backgroundColor: cs.surfaceContainerHighest,
              color: cs.primary,
            ),
          ),
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(pct == null ? '—' : '$pct%',
                  style: TextStyle(
                      fontSize: M3Type.kpiNumber,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
              Text('present', style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _cell(BuildContext context, String v, String l, Color c) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(v,
              style: TextStyle(
                  fontSize: M3Type.listTitle, fontWeight: FontWeight.w700, color: c)),
          const SizedBox(width: 8),
          Text(l, style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}
