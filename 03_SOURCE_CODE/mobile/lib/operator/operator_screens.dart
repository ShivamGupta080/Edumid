import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../principal/principal_widgets.dart';
import 'operator_data.dart';
import 'operator_theme.dart';

/// EdumID Machine-Operator screens — a faithful port of the prototype
/// [operator_app_prototype.html] (`O_` namespace, `O_screenFor`). Nav structure,
/// screen ids/titles, the today/tasks/job/exec workflow, the issue flow and the
/// screen hierarchy are reproduced EXACTLY.
///
/// LIVE: the Execution quantity log maps to the single operator-permitted ops
/// route (`POST /ops/stages/:assignmentId/progress`, C45 assigned-operator
/// only — verified). Every action with NO confirmed endpoint/permission renders
/// the honest blocked-state ([showBlockedDialog]) naming the missing endpoint
/// or rule — never a fake success, never a dead button (R-1/R-2).

// ───────────────────────── shared helpers ─────────────────────────

Widget _pad(Widget child) =>
    Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: child);

Widget _opCard(BuildContext context,
    {required Widget child, bool outlined = false, EdgeInsetsGeometry? pad}) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    width: double.infinity,
    padding: pad ?? const EdgeInsets.symmetric(vertical: 6),
    decoration: BoxDecoration(
      color: outlined ? cs.surface : cs.surfaceContainerLow,
      borderRadius: BorderRadius.circular(OperatorTheme.rCard),
      border: outlined ? Border.all(color: cs.outlineVariant) : null,
    ),
    child: child,
  );
}

Widget _secHead(BuildContext context, String title, {Widget? trailing}) {
  final cs = Theme.of(context).colorScheme;
  return Padding(
    padding: const EdgeInsets.only(top: 20, bottom: 8),
    child: Row(
      children: [
        Expanded(
          child: Text(title,
              style: TextStyle(
                  fontSize: M3Type.sectionHead,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface)),
        ),
        if (trailing != null) trailing,
      ],
    ),
  );
}

Widget _vsec(BuildContext context, String title) {
  final cs = Theme.of(context).colorScheme;
  return Padding(
    padding: const EdgeInsets.only(top: 18, bottom: 8),
    child: Text(title.toUpperCase(),
        style: TextStyle(
            fontSize: M3Type.tiny,
            fontWeight: FontWeight.w700,
            letterSpacing: 0.6,
            color: cs.onSurfaceVariant)),
  );
}

/// A `.perm-banner` — locked/permission banner (tonal surface, lock icon).
Widget _permBanner(BuildContext context, Widget child) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    margin: const EdgeInsets.only(top: 12),
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: cs.surfaceContainerHigh,
      borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(Icons.lock_outline, size: 18, color: cs.onSurfaceVariant),
        const SizedBox(width: 10),
        Expanded(
          child: DefaultTextStyle(
            style: TextStyle(
                fontSize: M3Type.small, color: cs.onSurfaceVariant, height: 1.35),
            child: child,
          ),
        ),
      ],
    ),
  );
}

/// Renders exactly ONE honest state for `GET /ops/jobs` (C28, C45):
/// loading spinner / error + Retry / honest-empty naming the exact
/// `meta.reason` / the real job rows via [rowsBuilder]. Never invents a row,
/// a date or a label — the empty state names `meta.reason` verbatim and a
/// null endpoint field renders '—'.
class OpJobsStateView extends StatelessWidget {
  const OpJobsStateView({
    super.key,
    required this.state,
    required this.onRetry,
    required this.rowsBuilder,
  });
  final OpJobsState state;
  final VoidCallback onRetry;
  final Widget Function(BuildContext, List<OpJob>) rowsBuilder;

  @override
  Widget build(BuildContext context) {
    if (state.loading) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.symmetric(vertical: 40),
          child: CircularProgressIndicator(),
        ),
      );
    }
    if (state.error != null) {
      return PrError(
          message: 'Could not load assigned jobs: ${state.error}', onRetry: onRetry);
    }
    if (state.reason != null || state.jobs.isEmpty) {
      final reason = state.reason ?? 'no_assigned_jobs';
      return PrEmpty(
        icon: Icons.work_outline,
        title: 'No assigned jobs',
        sub: 'reason: $reason',
      );
    }
    return rowsBuilder(context, state.jobs);
  }
}

/// A locked (.locked) button — opens the honest blocked-state on tap.
class _LockedBtn extends StatelessWidget {
  const _LockedBtn(this.label, {required this.reason, required this.onBlocked});
  final String label;
  final String reason;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return SizedBox(
      width: double.infinity,
      child: Material(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          onTap: () => onBlocked('Not permitted for Operator', reason),
          borderRadius: BorderRadius.circular(12),
          child: Container(
            height: 48,
            padding: const EdgeInsets.symmetric(horizontal: 18),
            child: Row(
              children: [
                Icon(Icons.lock_outline, size: 18, color: cs.onSurfaceVariant),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(label,
                      style: TextStyle(
                          fontSize: M3Type.body,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurfaceVariant)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A tap list item (`.list-item`) with lead icon, title, sub, trailing.
class _OpListTile extends StatelessWidget {
  const _OpListTile({
    required this.lead,
    required this.title,
    this.sub,
    this.trailing,
    this.onTap,
  });
  final IconData lead;
  final String title;
  final String? sub;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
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
              child: Icon(lead, size: 20, color: cs.onSecondaryContainer),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title,
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  if (sub != null) ...[
                    const SizedBox(height: 2),
                    Text(sub!,
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ],
              ),
            ),
            if (trailing != null) ...[const SizedBox(width: 8), trailing!],
          ],
        ),
      ),
    );
  }
}

/// Status pill reproducing the prototype's `O_pill` (queued=warn,
/// running=ok, done=neutral).
Widget _opPill(String status) {
  final (label, _) = OperatorData.pillFor(status);
  final tone = switch (status) {
    'queued' => PillTone.warn,
    'running' => PillTone.ok,
    _ => PillTone.neutral,
  };
  return PrPill(label, tone: tone);
}

// ───────────────────────── Today (dashboard) ─────────────────────────

class OpHomeScreen extends StatelessWidget {
  const OpHomeScreen({
    super.key,
    required this.jobs,
    required this.jobsState,
    required this.onRetry,
    required this.issues,
    required this.onNav,
    required this.onBlocked,
  });
  final List<OpJob> jobs;
  final OpJobsState jobsState;
  final VoidCallback onRetry;
  final List<OpIssue> issues;
  final ValueChanged<String> onNav;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final me = OperatorData.me;
    final assigned = jobs.where((j) => j.status == 'queued').length;
    final prog = jobs.where((j) => j.status == 'running').length;
    final queuedList = jobs.where((j) => j.status == 'queued').toList();
    final next = queuedList.isNotEmpty ? queuedList.first : null;
    final issueCount = issues.length + jobs.fold<int>(0, (a, j) => a + j.issues);
    final pmGatedList =
        jobs.where((j) => j.status == 'queued' && !j.pmStart).toList();
    final pmGated = pmGatedList.isNotEmpty ? pmGatedList.first : null;

    Widget stat(IconData icon, String val, String label, String nav) {
      return Material(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
        child: InkWell(
          onTap: () => onNav(nav),
          borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(icon, size: 20, color: cs.primary),
                const SizedBox(height: 8),
                Text(val,
                    style: TextStyle(
                        fontSize: M3Type.statValue,
                        fontWeight: FontWeight.w800,
                        color: cs.onSurface)),
                const SizedBox(height: 2),
                Text(label,
                    style: TextStyle(
                        fontSize: M3Type.statLabel, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ),
      );
    }

    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        OpJobsStateView(
          state: jobsState,
          onRetry: onRetry,
          rowsBuilder: (context, _) => const SizedBox.shrink(),
        ),
        _pad(
          _opCard(
            context,
            child: InkWell(
              onTap: () => onNav('profile'),
              borderRadius: BorderRadius.circular(OperatorTheme.rCard),
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Row(
                  children: [
                    Container(
                      width: 56,
                      height: 56,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: cs.primaryContainer,
                        shape: BoxShape.circle,
                      ),
                      child: Text(me.initials,
                          style: TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              color: cs.onPrimaryContainer)),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(me.name,
                              style: TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.w800,
                                  color: cs.onSurface)),
                          const SizedBox(height: 2),
                          Text('Machine Operator · ${me.id}',
                              style: TextStyle(
                                  fontSize: 12,
                                  color: cs.onSurfaceVariant)),
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: cs.secondaryContainer,
                              borderRadius:
                                  BorderRadius.circular(OperatorTheme.rPill),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.print_outlined,
                                    size: 13, color: cs.onSecondaryContainer),
                                const SizedBox(width: 5),
                                Text(me.machine,
                                    style: TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w600,
                                        color: cs.onSecondaryContainer)),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
                  ],
                ),
              ),
            ),
          ),
        ),
        _pad(
          _secHead(context, 'Today\u2019s strip',
              trailing: PrActionChip(me.shift)),
        ),
        _pad(
          Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: stat(Icons.assignment_outlined, '$assigned',
                        'Assigned', 'tasks'),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: stat(Icons.print_outlined, '$prog', 'In progress',
                        'exec'),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: stat(Icons.schedule, next?.id ?? '—', 'Next up',
                        'exec'),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: stat(Icons.warning_amber_rounded, '$issueCount',
                        'Issues', 'issues'),
                  ),
                ],
              ),
            ],
          ),
        ),
        if (pmGated != null)
          _pad(
            _permBanner(context, Text(
                'Production Manager gate: ${pmGated.id} is locked until the '
                'Production Manager starts printing. Begin stays disabled until '
                'then.')),
          ),
        _pad(_secHead(context, 'Quick start')),
        _pad(
          _opCard(context,
              outlined: true,
              pad: const EdgeInsets.symmetric(vertical: 4),
              child: Column(
                children: [
                  _OpListTile(
                    lead: Icons.fact_check_outlined,
                    title: 'Open Execution',
                    sub: '${jobs.isEmpty ? '—' : jobs.first.id} · checklist & quantity',
                    trailing: Icon(Icons.chevron_right,
                        color: cs.onSurfaceVariant),
                    onTap: () => onNav('exec'),
                  ),
                  _OpListTile(
                    lead: Icons.photo_camera_outlined,
                    title: 'Report an issue',
                    sub: 'Machine · material · file · quality',
                    trailing: Icon(Icons.chevron_right,
                        color: cs.onSurfaceVariant),
                    onTap: () => onNav('issues'),
                  ),
                  _OpListTile(
                    lead: Icons.print_outlined,
                    title: 'Design Library',
                    sub:
                        'Master + Vendor designs · print batches · proof lock',
                    trailing: Icon(Icons.chevron_right,
                        color: cs.onSurfaceVariant),
                    onTap: () => onBlocked(
                        'Design Library',
                        'The Design Library is a web-console reference '
                            '(reusable_design_library.html), not an operator '
                            'app screen. No in-app endpoint exists.'),
                  ),
                ],
              )),
        ),
        _pad(_secHead(context, 'Above your authority')),
        _pad(_permBanner(
          context,
          Text('Approving reprints, setting task priority, approving proofs and '
              'verifying payments are **Production Manager / Accounts** '
              'actions. They appear locked on this device.'),
        )),
        _pad(
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Column(
              children: [
                _LockedBtn('Approve reprint',
                    reason:
                        'Reprint approval is Production Manager authority (no operator endpoint).',
                    onBlocked: onBlocked),
                const SizedBox(height: 8),
                _LockedBtn('Set priority',
                    reason:
                        'Task priority is set by the Production Manager (no operator endpoint).',
                    onBlocked: onBlocked),
                const SizedBox(height: 8),
                _LockedBtn('Approve proof',
                    reason:
                        'Proof approval is prepress / PM authority (no operator endpoint).',
                    onBlocked: onBlocked),
                const SizedBox(height: 8),
                _LockedBtn('Verify payment',
                    reason:
                        'Payment verification belongs to Accounts, not the Operator (no operator endpoint).',
                    onBlocked: onBlocked),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

// ───────────────────────── My Tasks (list → detail) ─────────────────────────

class OpTasksScreen extends StatelessWidget {
  const OpTasksScreen({
    super.key,
    required this.jobs,
    required this.jobsState,
    required this.onRetry,
    required this.onOpenJob,
  });
  final List<OpJob> jobs;
  final OpJobsState jobsState;
  final VoidCallback onRetry;
  final ValueChanged<OpJob> onOpenJob;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pad(
          _secHead(context, 'My tasks',
              trailing: PrActionChip('${jobs.length} assigned')),
        ),
        OpJobsStateView(
          state: jobsState,
          onRetry: onRetry,
          rowsBuilder: (context, list) => _pad(
            _opCard(context,
                outlined: true,
                pad: const EdgeInsets.symmetric(vertical: 4),
                child: Column(
                  children: [
                    for (final j in list)
                      _OpListTile(
                        lead: Icons.assignment_outlined,
                        title: '${j.id} · ${j.product}',
                        sub: '${j.school} · target ${j.target}',
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            _opPill(j.status),
                            const SizedBox(width: 4),
                            Icon(Icons.chevron_right,
                                color: cs.onSurfaceVariant),
                          ],
                        ),
                        onTap: () => onOpenJob(j),
                      ),
                  ],
                )),
          ),
        ),
      ],
    );
  }
}

// ───────────────────────── Job detail ─────────────────────────

class OpJobScreen extends StatelessWidget {
  const OpJobScreen({
    super.key,
    required this.job,
    required this.onOpenExec,
    required this.onBack,
    required this.onBlocked,
  });
  final OpJob job;
  final VoidCallback onOpenExec;
  final VoidCallback onBack;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final gated = !job.pmStart && job.status == 'queued';
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pad(
          _opCard(
            context,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(job.id,
                          style: TextStyle(
                              fontSize: M3Type.heroName,
                              fontWeight: FontWeight.w800,
                              color: cs.onSurface)),
                      const SizedBox(width: 10),
                      _opPill(job.status),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(job.school,
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  const SizedBox(height: 6),
                  Text('Product: ${job.product}',
                      style: TextStyle(
                          fontSize: M3Type.body,
                          fontWeight: FontWeight.w500,
                          color: cs.onSurface)),
                  const SizedBox(height: 8),
                  PrKvTable(rows: [
                    MapEntry('Target quantity', '${job.target}'),
                    MapEntry('Logged quantity', '${job.qty}'),
                    MapEntry('Priority',
                        job.prio == '—' ? 'Not set (PM sets)' : job.prio),
                    MapEntry('Approved file', job.spec.file),
                    MapEntry('Stage', job.stage ?? '—'),
                    MapEntry('Assignment', job.assignmentId ?? '—'),
                    MapEntry('Deadline', job.deadline ?? '—'),
                  ]),
                ],
              ),
            ),
          ),
        ),
        _pad(_secHead(context, 'Spec (read-only)')),
        _pad(
          _opCard(
            context,
            outlined: true,
            child: PrKvTable(rows: [
              MapEntry('Card / size', job.spec.card),
              MapEntry('Material', job.spec.material),
              MapEntry('Finish', job.spec.finish),
              MapEntry('Instructions', job.spec.instructions),
            ]),
          ),
        ),
        _pad(_secHead(context, 'Execution')),
        if (gated)
          _pad(_permBanner(
            context,
            Text('Waiting for Production Manager to start. Begin unlocks once '
                'PM records start-print.'),
          ))
        else
          _pad(
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: PrButton('Open in Execution',
                  icon: Icons.play_arrow, onTap: onOpenExec),
            ),
          ),
        _pad(_secHead(context, 'PM-only actions')),
        _pad(_permBanner(
            context,
            Text('Locked for Operator — request via Production Manager.'))),
        _pad(
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Column(
              children: [
                _LockedBtn('Approve reprint',
                    reason:
                        'Reprint approval is Production Manager authority (no operator endpoint).',
                    onBlocked: onBlocked),
                const SizedBox(height: 8),
                _LockedBtn('Approve proof',
                    reason:
                        'Proof approval is prepress / PM authority (no operator endpoint).',
                    onBlocked: onBlocked),
                const SizedBox(height: 8),
                _LockedBtn('Set priority',
                    reason:
                        'Task priority is set by the Production Manager (no operator endpoint).',
                    onBlocked: onBlocked),
              ],
            ),
          ),
        ),
        _pad(
          Padding(
            padding: const EdgeInsets.only(top: 16),
            child: PrButton('Back to tasks',
                icon: Icons.arrow_back, outlined: true, onTap: onBack),
          ),
        ),
      ],
    );
  }
}

// ───────────────────────── Execution ─────────────────────────

class OpExecScreen extends StatelessWidget {
  const OpExecScreen({
    super.key,
    required this.job,
    required this.paused,
    required this.queueLen,
    required this.onCycle,
    required this.onTick,
    required this.onLogQty,
    required this.onAdjust,
    required this.onBegin,
    required this.onPause,
    required this.onResume,
    required this.onComplete,
    required this.onReport,
    required this.onBlocked,
  });
  final OpJob job;
  final bool paused;
  final int queueLen;
  final VoidCallback onCycle;
  final void Function(String group, String id) onTick;
  final VoidCallback onLogQty;
  final VoidCallback onAdjust;
  final VoidCallback onBegin;
  final VoidCallback onPause;
  final VoidCallback onResume;
  final VoidCallback onComplete;
  final VoidCallback onReport;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final setupPct = (job.setup.length / OperatorData.setupChecks.length * 100)
        .round()
        .toDouble();
    final endPct = (job.end.length / OperatorData.endChecks.length * 100)
        .round()
        .toDouble();

    Widget checklistSection(
        String title, List<OpCheck> checks, String group) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _vsec(context, title),
          _opCard(
            context,
            outlined: true,
            pad: const EdgeInsets.symmetric(vertical: 2),
            child: Column(
              children: [
                for (final c in checks)
                  _checkRow(context, c, group, job.setup.contains(c.id) ||
                      job.end.contains(c.id)),
              ],
            ),
          ),
        ],
      );
    }

    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pad(
          _secHead(context, 'Execution',
              trailing: PrActionChip('${job.id} ▾', onTap: onCycle)),
        ),
        _pad(
          _opCard(
            context,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(job.id,
                          style: TextStyle(
                              fontSize: M3Type.heroName,
                              fontWeight: FontWeight.w800,
                              color: cs.onSurface)),
                      const SizedBox(width: 10),
                      _opPill(job.status),
                      const Spacer(),
                      PrActionChip(job.school),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text('${job.product} · target ${job.target}',
                      style: TextStyle(
                          fontSize: M3Type.small,
                          color: cs.onSurfaceVariant)),
                  const SizedBox(height: 12),
                  _progressRow(context, 'Setup', setupPct,
                      '${job.setup.length}/${OperatorData.setupChecks.length}'),
                  const SizedBox(height: 8),
                  _progressRow(context, 'End-of-run', endPct,
                      '${job.end.length}/${OperatorData.endChecks.length}'),
                  if (paused)
                    Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: _permBanner(context,
                          Text('Paused. Resume to continue production.')),
                    ),
                  if (queueLen > 0)
                    Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: _permBanner(
                        context,
                        Text('$queueLen batch(es) queued offline. Will sync '
                            'when back online (duplicates prevented).'),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
        _pad(_vsec(context, 'Quantity')),
        _pad(
          _opCard(
            context,
            outlined: true,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.baseline,
                    textBaseline: TextBaseline.alphabetic,
                    children: [
                      Text('${job.qty}',
                          style: TextStyle(
                              fontSize: 40,
                              fontWeight: FontWeight.w800,
                              color: cs.onSurface)),
                      Text(' / ${job.target}',
                          style: TextStyle(
                              fontSize: 20,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      _qtyBtn(context, Icons.remove, 'Decrease quantity by 50',
                          onAdjust),
                      const SizedBox(width: 18),
                      _qtyBtn(context, Icons.add, 'Add 50 (batch log)',
                          onLogQty),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text('Stepper logs a batch of 50 · large touch target',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ),
        ),
        _pad(checklistSection('Setup checks', OperatorData.setupChecks, 'setup')),
        _pad(checklistSection('End-of-run checks', OperatorData.endChecks, 'end')),
        _pad(_secHead(context, 'Run controls')),
        _pad(_runControls(context)),
      ],
    );
  }

  Widget _checkRow(BuildContext context, OpCheck c, String group, bool done) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: () => onTick(group, c.id),
      borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: done ? cs.primary : cs.surfaceContainerHigh,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(done ? Icons.check : c.icon,
                  size: 20,
                  color: done ? cs.onPrimary : cs.onSurfaceVariant),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                c.label,
                style: TextStyle(
                  fontSize: M3Type.listSub,
                  fontWeight: FontWeight.w500,
                  color: done ? cs.onSurfaceVariant : cs.onSurface,
                  decoration: done ? TextDecoration.lineThrough : null,
                  decorationColor: cs.onSurfaceVariant,
                ),
              ),
            ),
            Text(done ? 'Done' : 'Tick',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ],
        ),
      ),
    );
  }

  Widget _qtyBtn(
      BuildContext context, IconData icon, String label, VoidCallback onTap) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: cs.secondaryContainer,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          width: 56,
          height: 56,
          alignment: Alignment.center,
          child: Icon(icon, size: 26, color: cs.onSecondaryContainer),
        ),
      ),
    );
  }

  Widget _progressRow(BuildContext context, String label, double pct, String txt) {
    final cs = Theme.of(context).colorScheme;
    return Row(
      children: [
        SizedBox(
            width: 70,
            child: Text(label,
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant))),
        const SizedBox(width: 10),
        Expanded(child: PrProgress(value: pct)),
        const SizedBox(width: 10),
        Text(txt,
            style:
                TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
      ],
    );
  }

  Widget _runControls(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (job.status == 'queued') {
      if (!job.pmStart) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _permBanner(
              context,
              Text('Waiting for Production Manager to start. Begin is locked '
                  'until PM records start-print.'),
            ),
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: _LockedBtn('Begin (locked)',
                  reason:
                      'Waiting for Production Manager to start printing (PM-only; no operator endpoint).',
                  onBlocked: onBlocked),
            ),
            const SizedBox(height: 8),
            PrButton('Simulate PM start',
                icon: Icons.refresh,
                outlined: true,
                onTap: () => onBlocked(
                    'Simulate PM start',
                    'PM start-print is a Production Manager action; no '
                        'operator endpoint exists (C45).')),
            const SizedBox(height: 8),
            PrButton('Report issue',
                icon: Icons.report_problem_outlined,
                outlined: true,
                onTap: onReport),
          ],
        );
      }
      return Column(
        children: [
          PrButton('Begin task',
              icon: Icons.play_arrow,
              onTap: () => onBlocked(
                  'Begin task',
                  'No operator endpoint begins a task — start-print is a '
                      'Production Manager action (C45).')),
          const SizedBox(height: 8),
          PrButton('Report issue',
              icon: Icons.report_problem_outlined,
              outlined: true,
              onTap: onReport),
        ],
      );
    }
    if (job.status == 'running') {
      final ready = job.end.length == OperatorData.endChecks.length && job.qty >= 1;
      return Column(
        children: [
          PrButton(
              paused ? 'Resume' : 'Pause',
              icon: paused ? Icons.play_arrow : Icons.pause,
              outlined: true,
              onTap: paused ? onResume : onPause),
          const SizedBox(height: 8),
          PrButton('Report issue',
              icon: Icons.report_problem_outlined,
              outlined: true,
              onTap: onReport),
          const SizedBox(height: 12),
          if (ready)
            PrButton('Complete → QC handoff',
                icon: Icons.verified_outlined,
                onTap: () => onBlocked(
                    'Complete → QC handoff',
                    'Handoff to QC is a Production Manager action '
                        '(mark-ready, C46 — PM-only). No operator endpoint.'))
          else
            _LockedBtn(
                'Complete (needs all end-of-run checks + qty ≥ 1)',
                reason:
                    'Complete blocked — finish all end-of-run checks and log '
                    'quantity ≥ 1 first (handoff itself is PM-only, C46).',
                onBlocked: onBlocked),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: cs.secondaryContainer,
            borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
          ),
          child: Row(
            children: [
              Icon(Icons.verified_outlined, color: cs.onSecondaryContainer),
              const SizedBox(width: 10),
              Expanded(
                child: Text('Completed & handed to PM for QC.',
                    style: TextStyle(
                        fontSize: M3Type.small,
                        color: cs.onSecondaryContainer)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        PrButton('View in Activity',
            icon: Icons.history, outlined: true, onTap: onReport),
      ],
    );
  }
}

// ───────────────────────── Issues ─────────────────────────

class OpIssuesScreen extends StatelessWidget {
  const OpIssuesScreen({
    super.key,
    required this.issues,
    required this.issueType,
    required this.onType,
    required this.onAttach,
    required this.onSubmit,
    required this.onBlocked,
  });
  final List<OpIssue> issues;
  final String issueType;
  final ValueChanged<String> onType;
  final VoidCallback onAttach;
  final VoidCallback onSubmit;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    const types = ['Machine', 'Material', 'File', 'Quality'];
    final reversed = issues.reversed.toList();
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pad(_secHead(context, 'Report issue')),
        _pad(
          _opCard(
            context,
            outlined: true,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Issue type',
                      style: TextStyle(
                          fontSize: M3Type.small,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurfaceVariant)),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final t in types)
                        PrActionChip(
                          t,
                          icon: t == 'File'
                              ? Icons.picture_as_pdf_outlined
                              : t == 'Quality'
                                  ? Icons.fact_check_outlined
                                  : Icons.print_outlined,
                          onTap: () => onType(t),
                        ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  PrButton('Attach photo',
                      icon: Icons.photo_camera_outlined,
                      outlined: true,
                      onTap: onAttach),
                  const SizedBox(height: 12),
                  Text('Note',
                      style: TextStyle(
                          fontSize: M3Type.small,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurfaceVariant)),
                  const SizedBox(height: 8),
                  Container(
                    decoration: BoxDecoration(
                      color: cs.surfaceContainerHigh,
                      borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
                    ),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    child: TextField(
                      maxLines: 3,
                      maxLength: 500,
                      decoration: const InputDecoration(
                        hintText: 'Describe the problem for the Production '
                            'Manager…',
                        border: InputBorder.none,
                        counterText: '',
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  PrButton('Report to PM',
                      icon: Icons.send,
                      error: true,
                      onTap: onSubmit),
                  const SizedBox(height: 8),
                  Text(
                      'Submitting notifies the Production Manager immediately. '
                      'There is no production-issue create endpoint in the ops '
                      'module — this action honestly blocks.',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ),
        ),
        _pad(
          _secHead(context, 'Issues register',
              trailing: PrActionChip('${issues.length}')),
        ),
        _pad(
          _opCard(
            context,
            outlined: true,
            pad: const EdgeInsets.symmetric(vertical: 2),
            child: reversed.isEmpty
                ? Padding(
                    padding: const EdgeInsets.all(16),
                    child: Text('No issues logged.',
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            color: cs.onSurfaceVariant)),
                  )
                : Column(
                    children: [
                      for (final i in reversed)
                        _OpListTile(
                          lead: Icons.report_problem_outlined,
                          title: '${i.type} · ${i.job}',
                          sub: i.note,
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (i.photo)
                                Icon(Icons.photo_camera_outlined,
                                    size: 16, color: cs.onSurfaceVariant),
                              const SizedBox(width: 6),
                              Text(i.at,
                                  style: TextStyle(
                                      fontSize: M3Type.small,
                                      color: cs.onSurfaceVariant)),
                            ],
                          ),
                        ),
                    ],
                  ),
          ),
        ),
      ],
    );
  }
}

// ───────────────────────── Activity ─────────────────────────

class OpActivityScreen extends StatelessWidget {
  const OpActivityScreen({
    super.key,
    required this.jobs,
    required this.jobsState,
    required this.onRetry,
    required this.queueLen,
  });
  final List<OpJob> jobs;
  final OpJobsState jobsState;
  final VoidCallback onRetry;
  final int queueLen;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    Widget row(OpJob j) {
      final qty = j.qty; // live logged progress (from GET /ops/jobs), not seed log
      return _OpListTile(
        lead: j.status == 'done'
            ? Icons.verified_outlined
            : Icons.print_outlined,
        title: '${j.id} · ${j.product}',
        sub:
            '${j.school} · produced $qty/${j.target}${j.completedAt != null ? ' · ${j.completedAt}' : ''}',
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            _opPill(j.status),
            const SizedBox(width: 4),
            Icon(Icons.chevron_right, color: cs.onSurfaceVariant),
          ],
        ),
      );
    }

    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        OpJobsStateView(
          state: jobsState,
          onRetry: onRetry,
          rowsBuilder: (context, list) {
            final d = list.where((j) => j.status == 'done').toList();
            final o = list.where((j) => j.status != 'done').toList();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _pad(_secHead(context, 'My activity')),
                _pad(_vsec(context, 'Completed')),
                _pad(
                  _opCard(context,
                      outlined: true,
                      pad: const EdgeInsets.symmetric(vertical: 2),
                      child: d.isEmpty
                          ? Padding(
                              padding: const EdgeInsets.all(16),
                              child: Text('Nothing completed yet.',
                                  style: TextStyle(
                                      fontSize: M3Type.listSub,
                                      color: cs.onSurfaceVariant)),
                            )
                          : Column(
                              children: [for (final j in d) row(j)])),
                ),
                _pad(_vsec(context, 'In progress / assigned')),
                _pad(
                  _opCard(context,
                      outlined: true,
                      pad: const EdgeInsets.symmetric(vertical: 2),
                      child: o.isEmpty
                          ? Padding(
                              padding: const EdgeInsets.all(16),
                              child: Text('—',
                                  style: TextStyle(
                                      fontSize: M3Type.listSub,
                                      color: cs.onSurfaceVariant)),
                            )
                          : Column(
                              children: [for (final j in o) row(j)])),
                ),
              ],
            );
          },
        ),
        _pad(
          Padding(
            padding: const EdgeInsets.only(top: 16),
            child: _opCard(
              context,
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Offline tolerance',
                        style: TextStyle(
                            fontSize: M3Type.listSub,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurface)),
                    const SizedBox(height: 4),
                    Text(
                        'Quantity is logged live to the server (POST /ops/stages/:id/progress); '
                        'this port has no offline queue to sync.',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                    const SizedBox(height: 6),
                    Text('Queued now: $queueLen',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

// ───────────────────────── Profile ─────────────────────────

class OpProfileScreen extends StatelessWidget {
  const OpProfileScreen({
    super.key,
    required this.onEditProfile,
    required this.onChangePwd,
    required this.onSignOut,
  });
  final VoidCallback onEditProfile;
  final VoidCallback onChangePwd;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final me = OperatorData.me;
    return ListView(
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pad(
          _opCard(
            context,
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Row(
                children: [
                  Container(
                    width: 56,
                    height: 56,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: cs.primaryContainer,
                      shape: BoxShape.circle,
                    ),
                    child: Text(me.initials,
                        style: TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: cs.onPrimaryContainer)),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(me.name,
                            style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w800,
                                color: cs.onSurface)),
                        const SizedBox(height: 2),
                        Text('Machine Operator · ${me.id}',
                            style: TextStyle(
                                fontSize: 12, color: cs.onSurfaceVariant)),
                        const SizedBox(height: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: cs.secondaryContainer,
                            borderRadius:
                                BorderRadius.circular(OperatorTheme.rPill),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.print_outlined,
                                  size: 13, color: cs.onSecondaryContainer),
                              const SizedBox(width: 5),
                              Text(me.machine,
                                  style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                      color: cs.onSecondaryContainer)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        _pad(_secHead(context, 'Security & password')),
        _pad(
          _opCard(
            context,
            outlined: true,
            child: PrKvTable(rows: [
              MapEntry('Email (registered)', me.email),
              MapEntry('Password', '••••••••'),
            ]),
          ),
        ),
        _pad(
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: PrButton('Edit profile',
                icon: Icons.edit_outlined, outlined: true, onTap: onEditProfile),
          ),
        ),
        _pad(
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: PrButton('Change password',
                icon: Icons.lock_reset, outlined: true, onTap: onChangePwd),
          ),
        ),
        _pad(
          Padding(
            padding: const EdgeInsets.only(top: 16),
            child: PrButton('Sign out',
                icon: Icons.logout, error: true, onTap: onSignOut),
          ),
        ),
      ],
    );
  }
}

// ───────────────────────── Auth screens (faithful, honest-blocked) ─────────
// The app is entered already-authenticated via RoleRouter (global login). These
// screens reproduce the prototype's D-021 management auth flow EXACTLY for
// screen-id/title fidelity, but their submit actions honest-block — there is no
// in-app re-auth endpoint (re-login belongs to the global LoginScreen), so a
// local mock success would be a fake success (R-1).

class OpLoginScreen extends StatelessWidget {
  const OpLoginScreen({
    super.key,
    required this.onSignIn,
    required this.onForgot,
    required this.onBlocked,
  });
  final VoidCallback onSignIn;
  final VoidCallback onForgot;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final me = OperatorData.me;
    return _authScaffold(
      context,
      icon: Icons.school_outlined,
      title: 'EdumID Operator',
      sub: 'Operator sign in · admin-issued credentials',
      children: [
        _authField(
          context,
          label: 'Registered mobile number',
          icon: Icons.phone_outlined,
          controller: TextEditingController(text: me.mobileRaw),
          keyboard: TextInputType.phone,
        ),
        _authField(
          context,
          label: 'Vendor / Admin code',
          icon: Icons.badge_outlined,
          controller: TextEditingController(text: me.orgCode),
        ),
        _authField(
          context,
          label: 'Password',
          icon: Icons.lock_outline,
          controller: TextEditingController(),
          obscure: true,
          trailing: IconButton(
            icon: Icon(Icons.visibility_outlined, color: cs.onSurfaceVariant),
            onPressed: null,
          ),
        ),
        Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Text(
            'Credential admin / vendor chain ne issue kiya — ya public-portal '
            'approval ke baad email + SMS me mila. Forgot? ',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
        const SizedBox(height: 8),
        PrButton('Sign in',
            icon: Icons.arrow_forward,
            onTap: onSignIn),
        const SizedBox(height: 8),
        _authNote(context, 'Operator access — credentials issued after '
            'vendor-chain assignment. No open signup inside the app.'),
        const SizedBox(height: 20),
        Center(
          child: Text('Rooted or modified devices are blocked (PRS §15.1 · C42)',
              style: TextStyle(
                  fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ),
      ],
    );
  }
}

class OpForgotScreen extends StatelessWidget {
  const OpForgotScreen({
    super.key,
    required this.onSend,
    required this.onBackLogin,
    required this.onBlocked,
  });
  final VoidCallback onSend;
  final VoidCallback onBackLogin;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final me = OperatorData.me;
    return _authScaffold(
      context,
      icon: Icons.lock_reset,
      title: 'Reset password',
      sub: 'Enter your registered mobile and vendor / admin code',
      children: [
        _authField(
          context,
          label: 'Registered mobile number',
          icon: Icons.phone_outlined,
          controller: TextEditingController(text: me.mobileRaw),
          keyboard: TextInputType.phone,
        ),
        _authField(
          context,
          label: 'Vendor / Admin code',
          icon: Icons.badge_outlined,
          controller: TextEditingController(text: me.orgCode),
        ),
        PrButton('Send verification code',
            icon: Icons.arrow_forward, onTap: onSend),
        const SizedBox(height: 16),
        _authNote(
          context,
          'We send a 6-digit code to your registered mobile and email — only '
          'if the mobile number + vendor/admin code both match a record '
          '(server-checked). A wrong field is named; nothing else is revealed.',
        ),
        const SizedBox(height: 16),
        Center(
          child: TextButton(
            onPressed: onBackLogin,
            child: Text('Back to sign in',
                style: TextStyle(color: cs.primary, fontWeight: FontWeight.w700)),
          ),
        ),
      ],
    );
  }
}

class OpOtpScreen extends StatelessWidget {
  const OpOtpScreen({
    super.key,
    required this.onVerify,
    required this.onBackLogin,
    required this.onBlocked,
  });
  final VoidCallback onVerify;
  final VoidCallback onBackLogin;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _authScaffold(
      context,
      icon: Icons.shield_outlined,
      title: 'Verify OTP',
      sub: 'Enter the 6-digit code sent to your registered email + mobile',
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (var i = 0; i < 6; i++)
              Container(
                width: 46,
                height: 54,
                margin: const EdgeInsets.symmetric(horizontal: 3),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: cs.surfaceContainerHigh,
                  borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
                  border: Border.all(color: cs.outlineVariant),
                ),
                child: TextField(
                  textAlign: TextAlign.center,
                  keyboardType: TextInputType.number,
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(1),
                  ],
                  decoration: const InputDecoration(
                    border: InputBorder.none,
                    isDense: true,
                    contentPadding: EdgeInsets.zero,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        Text('Resend code in 0:38',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 24),
        PrButton('Verify', icon: Icons.check, onTap: onVerify),
        const SizedBox(height: 8),
        Center(
          child: TextButton(
            onPressed: onBackLogin,
            child: Text('Change email / mobile',
                style: TextStyle(color: cs.primary, fontWeight: FontWeight.w700)),
          ),
        ),
      ],
    );
  }
}

class OpResetPassScreen extends StatelessWidget {
  const OpResetPassScreen({
    super.key,
    required this.onUpdate,
    required this.onBackLogin,
    required this.onBlocked,
  });
  final VoidCallback onUpdate;
  final VoidCallback onBackLogin;
  final void Function(String, String) onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return _authScaffold(
      context,
      icon: Icons.lock_reset,
      title: 'Set a new password',
      sub: 'Verified · choose a new password for your account',
      children: [
        _authField(
          context,
          label: 'New password',
          icon: Icons.lock_outline,
          controller: TextEditingController(),
          obscure: true,
          helper: 'Min 10 characters · not your name, email or mobile',
        ),
        _authField(
          context,
          label: 'Confirm password',
          icon: Icons.lock_outline,
          controller: TextEditingController(),
          obscure: true,
        ),
        PrButton('Update password', icon: Icons.check, onTap: onUpdate),
        const SizedBox(height: 16),
        Center(
          child: TextButton(
            onPressed: onBackLogin,
            child: Text('Back to sign in',
                style: TextStyle(color: cs.primary, fontWeight: FontWeight.w700)),
          ),
        ),
      ],
    );
  }
}

// ───────── Auth shared layout ─────────

Widget _authScaffold(BuildContext context,
    {required IconData icon,
    required String title,
    required String sub,
    required List<Widget> children}) {
  final cs = Theme.of(context).colorScheme;
  return SingleChildScrollView(
    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 48),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: Container(
            width: 64,
            height: 64,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: cs.primaryContainer,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Icon(icon, size: 32, color: cs.onPrimaryContainer),
          ),
        ),
        const SizedBox(height: 16),
        Text(title,
            textAlign: TextAlign.center,
            style: TextStyle(
                fontSize: 24, fontWeight: FontWeight.w800, color: cs.onSurface)),
        const SizedBox(height: 4),
        Text(sub,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 28),
        ...children,
      ],
    ),
  );
}

Widget _authField(
  BuildContext context, {
  required String label,
  required IconData icon,
  required TextEditingController controller,
  bool obscure = false,
  TextInputType? keyboard,
  Widget? trailing,
  String? helper,
}) {
  final cs = Theme.of(context).colorScheme;
  return Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label,
            style: TextStyle(
                fontSize: M3Type.small,
                fontWeight: FontWeight.w600,
                color: cs.onSurfaceVariant)),
        const SizedBox(height: 6),
        Container(
          decoration: BoxDecoration(
            color: cs.surfaceContainerHigh,
            borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
            border: Border.all(color: cs.outlineVariant),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 14),
          child: Row(
            children: [
              Icon(icon, size: 18, color: cs.onSurfaceVariant),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: controller,
                  obscureText: obscure,
                  keyboardType: keyboard,
                  decoration: const InputDecoration(
                    border: InputBorder.none,
                    isDense: true,
                  ),
                ),
              ),
              if (trailing != null) trailing,
            ],
          ),
        ),
        if (helper != null) ...[
          const SizedBox(height: 4),
          Text(helper,
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ],
      ],
    ),
  );
}

Widget _authNote(BuildContext context, String text) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: cs.surfaceContainerHigh,
      borderRadius: BorderRadius.circular(OperatorTheme.rMorph),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(Icons.verified_user_outlined, size: 16, color: cs.primary),
        const SizedBox(width: 8),
        Expanded(
          child: Text(text,
              style: TextStyle(
                  fontSize: M3Type.small,
                  color: cs.onSurfaceVariant,
                  height: 1.35)),
        ),
      ],
    ),
  );
}
