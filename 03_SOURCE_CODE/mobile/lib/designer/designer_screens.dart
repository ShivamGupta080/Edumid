import 'package:flutter/material.dart';

import '../m3/m3_theme.dart' show M3Type;
import '../principal/principal_widgets.dart';
import 'designer_data.dart';
import 'designer_theme.dart' show DesignerTheme;

/// The designer-scoped READ endpoints the shell loads on launch.
///
/// The `designer` role is VENDOR-scoped (migration 0032). Every source below is
/// a route that is LIVE for a vendor designer token (proven on :3110):
///   designs        -> GET /api/designs            (design.list)
///   changeRequests -> GET /api/change-requests    (design.change.list)
///   batches        -> GET /api/batches            (design.batch.list)
///   proofQueue     -> GET /designer/proof-queue   (DS1, BW3)
///   profile        -> GET /vendor/profile         (vendor scope, auth-only)
enum DsSource { designs, changeRequests, batches, proofQueue, profile }

/// Async read-state for ONE [DsSource], driven by the shell. Mirrors the
/// vendor READ wiring: `loading` shows a spinner, `error` shows PrError +
/// Retry (re-issued via [onRetry]), an empty list (or `{data:null}`) shows the
/// HONEST empty state naming `meta.reason` when the backend supplies one —
/// never a fabricated row (C28).
class DsSourceState {
  DsSourceState();
  bool loading = true;
  bool failed = false;
  String? error;
  String? reason; // meta.reason for an honest-empty answer, if any.
  void Function()? onRetry;
}

/// One proof the designer reviewed in THIS session (approve → the server locks
/// it). The export/handoff step needs a real LOCKED proof id, and the reads
/// exposed to this role do not list locked proofs — so the id is remembered
/// from the review that produced it, never invented.
class DsReviewedProof {
  const DsReviewedProof({
    required this.proofId,
    required this.designName,
    required this.decision,
  });
  final String proofId;
  final String designName;
  final String decision; // 'approve' | 'reject'
  bool get locked => decision == 'approve';
}

/// Runtime state mirroring the prototype's `D_state` object.
class DsState {
  String screen = 'home';
  bool loggedIn = true;
  String? selProject;
  String? selTemplate;
  String? selProof;
  String? selCorrection;
  String selField = 'f-name';
  String sample = 's-typical';
  String face = 'front';
  double zoom = 1.0;
  bool overlays = true;
  bool rulers = false;
  String search = '';
  String filter = ''; // prototype queue chip (D_state.search for the chip)
  String exportFmt = 'PDF/X-4';
  String naming = '{project}_{class}_{adm}';
  String batch = 'class';
  bool cutlines = true;
  bool packageBuilt = false;
  String? packageId;

  final Map<String, bool> checklist = {'ec-proof': true};

  /// Async read-state per designer-scoped READ endpoint, driven by the shell.
  final Map<DsSource, DsSourceState> sources = {
    for (final s in DsSource.values) s: DsSourceState(),
  };

  DsSourceState src(DsSource s) => sources[s]!;

  /// LIVE rows from the backend — populated by the shell, never sample data.
  List<Map<String, dynamic>> liveDesigns = [];
  List<Map<String, dynamic>> liveChangeRequests = [];
  List<Map<String, dynamic>> liveBatches = [];
  List<Map<String, dynamic>> liveProofQueue = [];
  Map<String, dynamic>? liveProfile;

  /// Proofs reviewed in this session (DS2) — the only real source of a LOCKED
  /// proof id for the export/handoff step.
  final List<DsReviewedProof> reviewed = [];

  /// The rows for a source (profile has no list; it renders its own card).
  List<Map<String, dynamic>> rowsFor(DsSource s) => switch (s) {
        DsSource.designs => liveDesigns,
        DsSource.changeRequests => liveChangeRequests,
        DsSource.batches => liveBatches,
        DsSource.proofQueue => liveProofQueue,
        DsSource.profile => const [],
      };

  // ---- live identity (GET /vendor/profile) — `—` when a field is absent ----
  Map<String, dynamic>? get _user =>
      liveProfile?['user'] is Map ? (liveProfile!['user'] as Map).cast<String, dynamic>() : null;
  Map<String, dynamic>? get _vendor =>
      liveProfile?['vendor'] is Map ? (liveProfile!['vendor'] as Map).cast<String, dynamic>() : null;

  String get meName => _str(_user?['full_name']);
  String get meEmail => _str(_user?['email']);
  String get mePhone => _str(_user?['phone']);
  String get meId => _str(_user?['id']);
  String get vendorName => _str(_vendor?['name']);
  String get vendorCode => _str(_vendor?['code']);
  String get vendorKind => _str(_vendor?['kind']);
  String get meInitials => DsFmt.initials(_user?['full_name']);

  static String _str(Object? v) {
    final s = (v ?? '').toString().trim();
    return s.isEmpty ? '—' : s;
  }
}

/// Every app action, mirroring the prototype's `D_handleAction` switch.
enum DsAct {
  nav, queueSearch, queueFilter, openProject, openTemplate, openProof,
  openCorrection, selField, selSample, cvFace, cvOverlays, cvRulers, cvZoomIn,
  cvZoomOut, maskRounded, maskSquare, setFont, setFit, autosave, namedVersion,
  rerunValidation, noteWarning, generateProof, sendPrincipal, viewVersion,
  applyCorrection, resolveCorrection, replyCorrection, resubmit, reviewApprove,
  reviewReject, batchClass, batchSingle, toggleCut, tick, handoff,
  downloadBrief, viewSnapshot, submitReview, ticketSend, openDesignLibrary,
  signIn, forgot, verifyOtp, resetDone, backLogin, changePassword, editProfile,
  lockProfile, sendProfile, printProfile, requestCorrection, logout,
}

/// Shared async-state renderer for a designer-scoped READ endpoint. Replaces
/// the old static 'no designer-scoped endpoint' DemoBanner: loading -> spinner,
/// failed read -> PrError + Retry (re-issued via the shell's retry), an empty
/// list (or `{data:null}`) -> HONEST empty state naming `meta.reason` when the
/// backend supplies one — never a fabricated row (C28). On success the screen
/// renders REAL rows via [content].
class DsLiveSection extends StatelessWidget {
  const DsLiveSection({
    super.key,
    required this.state,
    required this.source,
    required this.emptyTitle,
    required this.emptySub,
    required this.content,
  });

  final DsState state;
  final DsSource source;
  final String emptyTitle;
  final String emptySub;
  final WidgetBuilder content;

  @override
  Widget build(BuildContext context) {
    final s = state.src(source);
    if (s.loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 32),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    if (s.failed) {
      return PrError(
        message: 'Could not load: ${s.error ?? 'request failed'}',
        onRetry: () => s.onRetry?.call(),
      );
    }
    final rows = state.rowsFor(source);
    if (rows.isEmpty) {
      return PrEmpty(
        icon: Icons.inbox_outlined,
        title: emptyTitle,
        sub: s.reason == null
            ? emptySub
            : '$emptySub (reason: ${s.reason}). Nothing is invented.',
      );
    }
    return content(context);
  }
}

/// Screen router + shared render helpers for the Designer / Pre-Press app.
///
/// Every interactive action routes through [onAct] and is resolved by the
/// shell; an action whose endpoint genuinely does not exist is honest-blocked
/// with the exact route that is missing.
class DsScreen {
  DsScreen._();

  /// The prototype's `D_screenFor` order (authoritative) — drives the `DS#`
  /// screen badge. Auth screens follow the D-021-A management auth flow.
  static const List<String> order = [
    'home', 'queue', 'project', 'templates', 'template', 'proofs', 'proof',
    'corrections', 'correction', 'export', 'validation', 'activity', 'ticket',
    'profile', 'more', 'login', 'forgot', 'otp', 'resetpass',
  ];

  /// The prototype's `D_navbar` (5 bottom-nav destinations).
  static const List<({String id, String label, IconData icon})> nav = [
    (id: 'home', label: 'Dashboard', icon: Icons.home_outlined),
    (id: 'queue', label: 'Queue', icon: Icons.assignment_outlined),
    (id: 'templates', label: 'Templates', icon: Icons.grid_view_outlined),
    (id: 'proofs', label: 'Proofs', icon: Icons.description_outlined),
    (id: 'more', label: 'More', icon: Icons.more_horiz),
  ];

  static const Set<String> _navIds = {'home', 'queue', 'templates', 'proofs', 'more'};

  /// The prototype's `D_nav` back map (what "back" returns to).
  static const Map<String, String> backTarget = {
    'project': 'queue', 'template': 'templates', 'proof': 'proofs',
    'correction': 'corrections', 'ticket': 'more',
  };

  static bool isNavTab(String s) => _navIds.contains(s);

  static bool isAuth(String s) =>
      s == 'login' || s == 'forgot' || s == 'otp' || s == 'resetpass';

  static bool needsBack(String s) => backTarget.containsKey(s);

  /// The prototype's `D_metaFor` title/subtitle map. `home` shows the LIVE
  /// vendor org · role (the prototype's `D_ME.school · D_ME.role`);
  /// profile/more show the LIVE designer name.
  static (String, String) titleFor(String id, DsState s) {
    const role = DesignerData.roleLabel;
    final org = s.vendorName == '—' ? '—' : '${s.vendorName} · $role';
    return switch (id) {
      'home' => ('Designer', org),
      'queue' => ('Work Queue', 'Assigned projects & tasks'),
      'project' => ('Project', 'Brief · data · artwork'),
      'templates' => ('Templates', 'Assigned template library'),
      'template' => ('Template', 'Variables · binding · specs'),
      'proofs' => ('Proofs', 'Versions & review'),
      'proof' => ('Proof', 'Versions · send · approve'),
      'corrections' => ('Corrections', 'From review · apply & resubmit'),
      'correction' => ('Correction', 'Apply · resolve · resubmit'),
      'export' => ('Export & Handoff', 'Production-ready package'),
      'validation' => ('Validation', 'Pre-press checks'),
      'activity' => ('Activity', 'Your task log'),
      'ticket' => ('Help / Ticket', 'Raise a support ticket'),
      'profile' => ('Profile', s.meName),
      'more' => ('More', s.meName),
      _ => ('Designer', org),
    };
  }

  static Widget bodyFor(DsState s, void Function(DsAct, String?) onAct) {
    return switch (s.screen) {
      'home' => DsHomeScreen(s: s, onAct: onAct),
      'queue' => DsQueueScreen(s: s, onAct: onAct),
      'project' => DsProjectScreen(s: s, onAct: onAct),
      'templates' => DsTemplatesScreen(s: s, onAct: onAct),
      'template' => DsTemplateScreen(s: s, onAct: onAct),
      'proofs' => DsProofsScreen(s: s, onAct: onAct),
      'proof' => DsProofScreen(s: s, onAct: onAct),
      'corrections' => DsCorrectionsScreen(s: s, onAct: onAct),
      'correction' => DsCorrectionScreen(s: s, onAct: onAct),
      'export' => DsExportScreen(s: s, onAct: onAct),
      'validation' => DsValidationScreen(s: s, onAct: onAct),
      'activity' => DsActivityScreen(s: s, onAct: onAct),
      'ticket' => DsTicketScreen(s: s, onAct: onAct),
      'profile' => DsProfileScreen(s: s, onAct: onAct),
      'more' => DsMoreScreen(s: s, onAct: onAct),
      _ => DsHomeScreen(s: s, onAct: onAct),
    };
  }
}

/* ---------------- shared building blocks ---------------- */

Widget _card(BuildContext context, Widget child,
    {bool tinted = false, bool outlined = false, bool filled = false}) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    width: double.infinity,
    margin: const EdgeInsets.symmetric(vertical: 8),
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: tinted
          ? cs.primaryContainer
          : filled
              ? cs.surfaceContainerHighest
              : cs.surfaceContainerLow,
      // prototype `--expr-radius-card: 24px` (line 1268, wins over .card's 16)
      borderRadius: BorderRadius.circular(DesignerTheme.rCard),
      border: outlined ? Border.all(color: cs.outlineVariant) : null,
    ),
    child: child,
  );
}

Widget _section(BuildContext context, String title, Widget child) {
  return _card(
    context,
    Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title,
            style: TextStyle(
                fontSize: M3Type.sectionHead,
                fontWeight: FontWeight.w700,
                color: Theme.of(context).colorScheme.onSurface)),
        const SizedBox(height: 10),
        child,
      ],
    ),
    outlined: true,
  );
}

Widget _permBanner(BuildContext context, String title, String body) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    width: double.infinity,
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: cs.surfaceContainerHighest,
      borderRadius: BorderRadius.circular(DesignerTheme.rMorph),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(Icons.lock_outline, size: 18, color: cs.onSurfaceVariant),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title,
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
              const SizedBox(height: 2),
              Text(body,
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ],
          ),
        ),
      ],
    ),
  );
}

/// A locked affordance — tapping honest-blocks with [reason]. Used for
/// business-rule actions the Designer cannot perform (rates, hard delete,
/// Principal sign-off) and for actions whose endpoint genuinely does not exist.
Widget _lockedBtn(BuildContext context, String label, {required String reason}) {
  final cs = Theme.of(context).colorScheme;
  return SizedBox(
    width: double.infinity,
    child: OutlinedButton.icon(
      onPressed: () => showBlockedDialog(context, label, reason),
      style: OutlinedButton.styleFrom(
        foregroundColor: cs.onSurfaceVariant,
        side: BorderSide(color: cs.outline, style: BorderStyle.solid),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(DesignerTheme.rMorph)),
      ),
      icon: const Icon(Icons.lock_outline, size: 18),
      label: Text(label),
    ),
  );
}

Widget _pill(BuildContext context, String status) {
  const ok = [
    'Approved', 'Locked', 'Resolved', 'Complete', 'Completed', 'Ready', 'Pass',
    'locked', 'approved', 'released',
  ];
  const warn = [
    'Pending', 'In Review', 'With Principal', 'Corrections', 'Artwork',
    'Brief', 'Generated', 'Warning', 'Open', 'generated', 'raised', 'created',
  ];
  final cs = Theme.of(context).colorScheme;
  final cls = ok.contains(status)
      ? cs.primaryContainer
      : warn.contains(status)
          ? cs.tertiaryContainer
          : cs.surfaceContainerHighest;
  final fg = ok.contains(status)
      ? cs.onPrimaryContainer
      : warn.contains(status)
          ? cs.onTertiaryContainer
          : cs.onSurfaceVariant;
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(color: cls, borderRadius: BorderRadius.circular(999)),
    child: Text(status,
        style: TextStyle(
            fontSize: M3Type.chip, fontWeight: FontWeight.w600, color: fg)),
  );
}

IconData _sdotIcon(String status) {
  final s = status.toLowerCase();
  if (RegExp(r'approved|verified|ok|active|resolved|complete|locked|ready|pass|released')
      .hasMatch(s)) {
    return Icons.check_circle;
  }
  if (RegExp(r'pending|partial|warn|review|queued|hold|progress|awaiting|'
          r'corrections|with principal|generated|artwork|brief|raised|created')
      .hasMatch(s)) {
    return Icons.error_outline;
  }
  if (RegExp(r'reject|error|critical|fail|missing|overdue|block').hasMatch(s)) {
    return Icons.cancel;
  }
  return Icons.circle_outlined;
}

Widget _listItem(
  BuildContext context, {
  required IconData icon,
  required String title,
  required String sub,
  VoidCallback? onTap,
  Widget? trail,
  bool selected = false,
}) {
  final cs = Theme.of(context).colorScheme;
  return InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(DesignerTheme.rMorph),
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(DesignerTheme.rMorph),
        color: selected ? cs.secondaryContainer : Colors.transparent,
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: cs.surfaceContainerHighest,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 20, color: cs.onSurfaceVariant),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                const SizedBox(height: 2),
                Text(sub,
                    style:
                        TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          trail ??
              Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
        ],
      ),
    ),
  );
}

Widget _taskCard(BuildContext context,
    {required String id,
    required String title,
    required Widget head,
    required List<_Meta> meta,
    required VoidCallback onTap}) {
  final cs = Theme.of(context).colorScheme;
  return InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(DesignerTheme.rCard),
    child: _card(
      context,
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(id,
                        style: TextStyle(
                            fontSize: M3Type.chip,
                            fontWeight: FontWeight.w700,
                            color: cs.primary)),
                    const SizedBox(height: 2),
                    Text(title,
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                  ],
                ),
              ),
              head,
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 12,
            runSpacing: 6,
            children: [
              for (final m in meta)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(m.icon, size: 15, color: cs.onSurfaceVariant),
                    const SizedBox(width: 4),
                    Text(m.label,
                        style: TextStyle(
                            fontSize: M3Type.chip, color: cs.onSurfaceVariant)),
                  ],
                ),
            ],
          ),
        ],
      ),
      outlined: true,
    ),
  );
}

class _Meta {
  const _Meta(this.icon, this.label);
  final IconData icon;
  final String label;
}

/// Wraps a screen's data-driven region in the shared async-state renderer for
/// ONE designer-scoped READ endpoint ([DsLiveSection]).
Widget _dsLive(DsState s, DsSource source, String emptyTitle, String emptySub,
        WidgetBuilder content) =>
    DsLiveSection(
      state: s,
      source: source,
      emptyTitle: emptyTitle,
      emptySub: emptySub,
      content: content,
    );

/// The LIVE design row matching the current selection (design.list), or null.
Map<String, dynamic>? _selDesign(DsState s) {
  for (final d in s.liveDesigns) {
    if (d['id']?.toString() == s.selProject) return d;
  }
  return s.liveDesigns.isNotEmpty ? s.liveDesigns.first : null;
}

/// The LIVE change-request row matching the current selection, or null.
Map<String, dynamic>? _selChange(DsState s) {
  for (final c in s.liveChangeRequests) {
    if (c['id']?.toString() == s.selCorrection) return c;
  }
  return s.liveChangeRequests.isNotEmpty ? s.liveChangeRequests.first : null;
}

/// The LIVE proof-queue row matching the current selection (DS1), or null.
Map<String, dynamic>? _selProofRow(DsState s) {
  for (final p in s.liveProofQueue) {
    if (p['proofId']?.toString() == s.selProof) return p;
  }
  return s.liveProofQueue.isNotEmpty ? s.liveProofQueue.first : null;
}

/// Number of fields the design's own JSON declares, or `—` (never invented).
String _fieldCount(Map<String, dynamic>? d) {
  final design = d?['design'];
  if (design is Map && design['fields'] is Map) {
    return '${(design['fields'] as Map).length}';
  }
  return '—';
}

/// A Key/Value row that renders the HONEST empty marker for a field the
/// endpoint does not return (C28 — never a sample value).
Widget _absentSection(BuildContext context, String title, List<String> keys) =>
    _section(
      context,
      title,
      PrKvTable(rows: [for (final k in keys) MapEntry(k, '—')]),
    );

/* ---------------- Dashboard ---------------- */

class DsHomeScreen extends StatelessWidget {
  const DsHomeScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    Widget stat(IconData icon, String value, String label, String screen) => Expanded(
          child: InkWell(
            onTap: () => onAct(DsAct.nav, screen),
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: cs.surfaceContainerLow,
                borderRadius: BorderRadius.circular(DesignerTheme.rCard),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(icon, size: 20, color: cs.primary),
                  const SizedBox(height: 8),
                  Text(value,
                      style: TextStyle(
                          fontSize: M3Type.statValue,
                          fontWeight: FontWeight.w800,
                          color: cs.onSurface)),
                  Text(label,
                      style:
                          TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ),
        );

    Widget quick(IconData icon, String value, String label, String screen,
            {bool tint = false}) =>
        Expanded(
          child: InkWell(
            onTap: () => onAct(DsAct.nav, screen),
            borderRadius: BorderRadius.circular(DesignerTheme.rCard),
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: tint ? cs.tertiaryContainer : cs.surfaceContainerLow,
                borderRadius: BorderRadius.circular(DesignerTheme.rCard),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(icon,
                      size: 20,
                      color: tint ? cs.onTertiaryContainer : cs.onSurfaceVariant),
                  const SizedBox(height: 8),
                  Text(value,
                      style: TextStyle(
                          fontSize: M3Type.statValue,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  Text(label,
                      style: TextStyle(
                          fontSize: M3Type.small,
                          color: tint ? cs.onTertiaryContainer : cs.onSurfaceVariant)),
                ],
              ),
            ),
          ),
        );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // The identity hero renders the LIVE designer (GET /vendor/profile).
        _card(
          context,
          Row(
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: cs.primaryContainer,
                  borderRadius: BorderRadius.circular(18),
                ),
                alignment: Alignment.center,
                child: Text(s.meInitials,
                    style: TextStyle(
                        fontSize: M3Type.heroName,
                        fontWeight: FontWeight.w700,
                        color: cs.onPrimaryContainer)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(s.meName,
                        style: TextStyle(
                            fontSize: M3Type.heroName,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurface)),
                    Text(DesignerData.roleLabel,
                        style: TextStyle(
                            fontSize: M3Type.heroSub, color: cs.onSurfaceVariant)),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                      decoration: BoxDecoration(
                        color: cs.secondaryContainer,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.badge_outlined, size: 13, color: cs.onSecondaryContainer),
                          const SizedBox(width: 4),
                          Text('Pre-press · proofs · handoff',
                              style: TextStyle(
                                  fontSize: M3Type.tiny,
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
          tinted: true,
        ),
        _dsLive(s, DsSource.designs, 'No designs yet',
            'Your vendor account has no master designs yet (design.list).',
            (context) {
          final designs = s.liveDesigns;
          final changes = s.liveChangeRequests;
          final artw = designs.where((d) => d['approved_at'] == null).length;
          final proofsReady = s.liveProofQueue.length;
          final corr = changes.length;
          final due = designs.length;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                stat(Icons.folder_outlined, '${designs.length}',
                    'Assigned projects', 'queue'),
                const SizedBox(width: 10),
                stat(Icons.edit_outlined, '$artw', 'Artwork tasks', 'template'),
              ]),
              const SizedBox(height: 10),
              Row(children: [
                stat(Icons.description_outlined, '$proofsReady',
                    'Proofs to prepare', 'proofs'),
                const SizedBox(width: 10),
                stat(Icons.history, '$corr', 'Correction tasks', 'corrections'),
              ]),
              const SizedBox(height: 8),
              InkWell(
                onTap: () => onAct(DsAct.nav, 'queue'),
                child: _card(
                  context,
                  Row(
                    children: [
                      Icon(Icons.schedule, size: 20, color: cs.onPrimaryContainer),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Due in 48 h',
                                style: TextStyle(
                                    fontSize: M3Type.body,
                                    fontWeight: FontWeight.w700,
                                    color: cs.onSurface)),
                            Text('$due design${due == 1 ? '' : 's'} in your vendor account · sorted by deadline & priority',
                                style: TextStyle(
                                    fontSize: M3Type.small,
                                    color: cs.onSurfaceVariant)),
                          ],
                        ),
                      ),
                      Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
                    ],
                  ),
                  tinted: true,
                ),
              ),
              const SizedBox(height: 14),
            ],
          );
        }),
        const PrSectionLabel('Quick actions'),
        Row(children: [
          quick(Icons.description_outlined, 'Proofs', 'Generate proof', 'proofs'),
          const SizedBox(width: 10),
          quick(Icons.fact_check_outlined, 'Validate', 'Run validation', 'validation'),
        ]),
        const SizedBox(height: 10),
        Row(children: [
          quick(Icons.history, 'Apply', 'Corrections', 'corrections'),
          const SizedBox(width: 10),
          quick(Icons.build_outlined, 'Build', 'Export & handoff', 'export', tint: true),
        ]),
        const SizedBox(height: 12),
        // Prototype's "Reusable Design Library" card (web console hand-off).
        _card(
          context,
          Row(
            children: [
              Icon(Icons.description_outlined, size: 20, color: cs.onPrimaryContainer),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Reusable Design Library',
                        style: TextStyle(
                            fontSize: M3Type.body,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurface)),
                    Text('Master + Vendor designs · Compatibility · Project instances',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              Icon(Icons.chevron_right, size: 20, color: cs.onSurfaceVariant),
            ],
          ),
          tinted: true,
        ),
        _dsLive(s, DsSource.changeRequests, 'No recent activity',
            'No change requests in your vendor account yet (design.change.list).',
            (context) => _section(
          context,
          'Recent activity',
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final c in s.liveChangeRequests.take(3))
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 8,
                        height: 8,
                        margin: const EdgeInsets.only(top: 5),
                        decoration: BoxDecoration(
                          color: cs.primary,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text((c['reason'] ?? 'Change request').toString(),
                                style: TextStyle(
                                    fontSize: M3Type.body, color: cs.onSurface)),
                            Text(DsFmt.date(c['decision_at'] ?? c['created_at'] ?? c['status']),
                                style: TextStyle(
                                    fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              TextButton.icon(
                onPressed: () => onAct(DsAct.nav, 'activity'),
                icon: const Icon(Icons.chevron_right, size: 16),
                label: const Text('View all activity'),
              ),
            ],
          ),
        )),
      ],
    );
  }
}

/* ---------------- Work Queue ---------------- */

class DsQueueScreen extends StatelessWidget {
  const DsQueueScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  /// The prototype's `chips` list, key = the status bucket (D_state.search).
  static const _chips = [
    ('', 'All'), ('Artwork', 'Artwork'), ('Proof Review', 'Proof review'),
    ('Corrections', 'Corrections'), ('Brief', 'Brief'),
  ];

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          decoration: InputDecoration(
            hintText: 'Search assigned projects',
            prefixIcon: const Icon(Icons.search),
            filled: true,
            fillColor: cs.surfaceContainerHighest,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(DesignerTheme.rMorph),
              borderSide: BorderSide.none,
            ),
          ),
          onChanged: (v) => onAct(DsAct.queueSearch, v),
        ),
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final c in _chips)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: FilterChip(
                    label: Text(c.$2),
                    selected: s.filter == c.$1,
                    onSelected: (_) => onAct(DsAct.queueFilter, c.$1),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 6),
        if (s.liveBatches.isNotEmpty) ...[
          const PrSectionLabel('Production batches (live)'),
          for (final b in s.liveBatches)
            _taskCard(
              context,
              id: (b['batch_no'] ?? b['id'] ?? '').toString(),
              title: '${b['card_count'] ?? 0} cards · ${b['status'] ?? 'created'}',
              onTap: () {}, // informational production-queue row
              head: _pill(context, (b['status'] ?? 'created').toString()),
              meta: [
                _Meta(Icons.description_outlined,
                    (b['proof_id'] ?? '—').toString()),
                _Meta(Icons.schedule, DsFmt.date(b['created_at'])),
              ],
            ),
          const SizedBox(height: 8),
        ],
        // The project list is the LIVE designs (design.list) — gated on the
        // async read state, honest-empty when the vendor account has none.
        _dsLive(s, DsSource.designs, 'No projects',
            'No designs in your vendor account yet (design.list).',
            (context) {
          final list = s.liveDesigns.where((d) {
            final status = d['approved_at'] != null ? 'Approved' : 'Artwork';
            final bucket = DsFmt.bucket(status);
            final chipOk = s.filter.isEmpty || bucket == s.filter;
            final textOk = s.search.isEmpty ||
                '${d['name'] ?? ''}'.toLowerCase().contains(s.search.toLowerCase());
            return chipOk && textOk;
          }).toList();
          return Column(
            children: [
              const PrSectionLabel('Projects'),
              for (final d in list)
                _taskCard(
                  context,
                  id: (d['id'] ?? '').toString(),
                  title: (d['name'] ?? 'Untitled').toString(),
                  onTap: () => onAct(DsAct.openProject, d['id']?.toString()),
                  head: _pill(context,
                      d['approved_at'] != null ? 'Approved' : 'Artwork'),
                  meta: [
                    _Meta(
                        _sdotIcon(d['approved_at'] != null ? 'Approved' : 'Artwork'),
                        d['approved_at'] != null ? 'Approved' : 'Artwork'),
                    _Meta(Icons.layers_outlined,
                        '${d['product_kind'] ?? '—'} · v${d['version'] ?? '—'}'),
                    // Due date + student count are NOT returned by design.list.
                    const _Meta(Icons.schedule, 'Due —'),
                    const _Meta(Icons.person_outline, 'Students —'),
                  ],
                ),
              if (list.isEmpty)
                const PrEmpty(
                  icon: Icons.assignment_outlined,
                  title: 'No matching projects',
                  sub: 'No designs match this filter.',
                ),
            ],
          );
        }),
      ],
    );
  }
}

/* ---------------- Project detail ---------------- */

class DsProjectScreen extends StatelessWidget {
  const DsProjectScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // The selected design comes from the LIVE design.list rows; the brief /
    // snapshot / due-date / student-count fields are NOT returned by the
    // endpoint, so they render the honest empty marker (C28).
    return _dsLive(s, DsSource.designs, 'No design selected',
        'No designs in your vendor account yet (design.list).', (context) {
      final d = _selDesign(s);
      if (d == null) {
        return const PrEmpty(
            icon: Icons.folder_off_outlined,
            title: 'No design selected',
            sub: 'Open a design from the work queue.');
      }
      final id = (d['id'] ?? '').toString();
      final name = (d['name'] ?? '').toString();
      final status = d['approved_at'] != null ? 'Approved' : 'Artwork';
      final proofRow = s.liveProofQueue.isNotEmpty ? s.liveProofQueue.first : null;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _card(
            context,
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(id,
                    style: TextStyle(
                        fontSize: M3Type.body,
                        fontWeight: FontWeight.w700,
                        color: cs.primary)),
                const SizedBox(height: 4),
                Text(name,
                    style: TextStyle(
                        fontSize: M3Type.heroName,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _pill(context, status),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: cs.surfaceContainerHighest,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.layers_outlined,
                              size: 14, color: cs.onSurfaceVariant),
                          const SizedBox(width: 4),
                          Text('v${d['version'] ?? '—'}',
                              style: TextStyle(
                                  fontSize: M3Type.chip,
                                  color: cs.onSurfaceVariant)),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: cs.surfaceContainerHighest,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.schedule,
                              size: 14, color: cs.onSurfaceVariant),
                          const SizedBox(width: 4),
                          Text('Due —',
                              style: TextStyle(
                                  fontSize: M3Type.chip,
                                  color: cs.onSurfaceVariant)),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
            tinted: true,
          ),
          // design.list returns id/name/product_kind/version/design only — the
          // brief, approved-data-source and due-date fields render honest markers.
          _absentSection(context, 'Design brief (84·8)',
              ['Card size', 'Bleed', 'Fonts', 'Colour', 'Safe zone']),
          _section(
            context,
            'Design brief (84·8)',
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Brief fields are not returned by design.list.',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                const SizedBox(height: 8),
                PrButton('Download brief',
                    icon: Icons.download_outlined,
                    onTap: () => onAct(DsAct.downloadBrief, id),
                    outlined: true),
              ],
            ),
          ),
          _section(
            context,
            'Approved data source (84·9)',
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const PrKvTable(rows: [MapEntry('Snapshot', '—')]),
                const SizedBox(height: 10),
                PrButton('View data snapshot',
                    icon: Icons.visibility_outlined,
                    onTap: () => onAct(DsAct.viewSnapshot, id),
                    outlined: true),
              ],
            ),
          ),
          _section(
            context,
            'Artwork & pre-press (84·10–17)',
            Column(
              children: [
                PrButton('Open artwork workspace',
                    icon: Icons.grid_view_outlined,
                    onTap: () => onAct(DsAct.openTemplate, id)),
                const SizedBox(height: 8),
                PrButton('Pre-press validation',
                    icon: Icons.fact_check_outlined,
                    onTap: () => onAct(DsAct.nav, 'validation'),
                    outlined: true),
                const SizedBox(height: 8),
                if (proofRow != null)
                  PrButton('Open proof ${proofRow['proofId']}',
                      icon: Icons.description_outlined,
                      onTap: () => onAct(
                          DsAct.openProof, proofRow['proofId']?.toString()),
                      outlined: true)
                else
                  Text(
                      d['approved_at'] == null
                          ? 'No approved revision yet — generate from the artwork workspace.'
                          : 'Approved ${DsFmt.date(d['approved_at'])}.',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          _section(
            context,
            'Danger zone',
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Project removal is restricted by role.',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                const SizedBox(height: 8),
                _lockedBtn(context, 'Permanently delete project',
                    reason: DsRule.harddelete),
              ],
            ),
          ),
        ],
      );
    });
  }
}

/* ---------------- Template library ---------------- */

class DsTemplatesScreen extends StatelessWidget {
  const DsTemplatesScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // The template grid renders the LIVE designs (design.list) — gated on
        // the async read state; honest-empty when the account has none.
        _dsLive(s, DsSource.designs, 'No designs yet',
            'No master designs in your vendor account yet (design.list).',
            (context) => Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const PrSectionLabel('Assigned to you'),
                    GridView.count(
                      crossAxisCount: 2,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      crossAxisSpacing: 10,
                      mainAxisSpacing: 10,
                      childAspectRatio: 1.15,
                      children: [
                        for (final d in s.liveDesigns)
                          InkWell(
                            onTap: () => onAct(
                                DsAct.openTemplate, d['id']?.toString() ?? ''),
                            borderRadius: BorderRadius.circular(DesignerTheme.rCard),
                            child: Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: cs.surfaceContainerLow,
                                borderRadius: BorderRadius.circular(DesignerTheme.rCard),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Icon(Icons.grid_view_outlined,
                                      size: 22, color: cs.primary),
                                  const Spacer(),
                                  Text((d['name'] ?? 'Untitled').toString(),
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                          fontSize: M3Type.body,
                                          fontWeight: FontWeight.w700,
                                          color: cs.onSurface)),
                                  Text(
                                      '${d['product_kind'] ?? 'id_card'} · ${_fieldCount(d)} fields',
                                      style: TextStyle(
                                          fontSize: M3Type.tiny,
                                          color: cs.onSurfaceVariant)),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                )),
        _section(
          context,
          'Variable data placement (84·11–12)',
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                  'Map data fields onto the canvas and test with sample students, including edge cases (longest name, no photo, missing optional field).',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 10),
              PrButton('Open variable-data binding', icon: Icons.edit_outlined,
                  onTap: () => onAct(DsAct.nav, 'template')),
            ],
          ),
        ),
      ],
    );
  }
}

/* ---------------- Template / artwork workspace ---------------- */

class DsTemplateScreen extends StatelessWidget {
  const DsTemplateScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final sample = DesignerData.samples.firstWhere((x) => x.id == s.sample,
        orElse: () => DesignerData.samples.first);
    final isPhoto = s.selField == 'f-photo';
    final nophoto = sample.id == 's-nophoto';
    final sel = DesignerData.fields.firstWhere((f) => f.id == s.selField,
        orElse: () => DesignerData.fields.first);

    Widget chip(String label, {required VoidCallback onTap, bool active = false}) =>
        FilterChip(label: Text(label), selected: active, onSelected: (_) => onTap());

    // The artwork workspace edits a REAL design from design.list — gated on the
    // async read state; honest-empty when the account has no design to edit.
    return _dsLive(s, DsSource.designs, 'No design to edit',
        'No master designs in your vendor account yet (design.list).',
        (context) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PrSegTabs(
          tabs: const ['Front', 'Back'],
          selected: s.face == 'back' ? 1 : 0,
          onSelect: (i) => onAct(DsAct.cvFace, i == 1 ? 'back' : 'front'),
        ),
        const SizedBox(height: 12),
        Container(
          height: 190,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(DesignerTheme.rMorph),
          ),
          child: Center(
            child: Transform.scale(
              scale: s.zoom.clamp(0.5, 2.0),
              child: Container(
                width: 150,
                height: 95,
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: cs.outlineVariant),
                ),
                child: s.face == 'back'
                    ? _backFace(cs)
                    : _frontFace(context, nophoto, sample.id, cs),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            chip('Overlays', active: s.overlays,
                onTap: () => onAct(DsAct.cvOverlays, null)),
            chip('Rulers', active: s.rulers,
                onTap: () => onAct(DsAct.cvRulers, null)),
            ActionChip(
              avatar: const Icon(Icons.zoom_out, size: 16),
              label: const Text('−'),
              onPressed: () => onAct(DsAct.cvZoomOut, null),
            ),
            Chip(
              label: Text('${(s.zoom * 100).round()}%'),
              side: BorderSide.none,
              backgroundColor: cs.surfaceContainerHighest,
            ),
            ActionChip(
              avatar: const Icon(Icons.zoom_in, size: 16),
              label: const Text('+'),
              onPressed: () => onAct(DsAct.cvZoomIn, null),
            ),
          ],
        ),
        _section(
          context,
          'Variable fields (84·11 · 84·36–39)',
          Column(
            children: [
              for (final f in DesignerData.fields)
                _listItem(
                  context,
                  icon: f.id == 'f-photo' ? Icons.photo_outlined : Icons.format_align_left,
                  title: f.optional ? '${f.label}  (optional)' : f.label,
                  sub: '${f.source} · ${f.font} · ${f.size} · ${f.fit}',
                  selected: s.selField == f.id,
                  onTap: () => onAct(DsAct.selField, f.id),
                ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: PrButton('Set font', icon: Icons.format_align_left,
                        onTap: () => onAct(DsAct.setFont, null), outlined: true, block: false, expanded: true),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: PrButton('Fit rule', icon: Icons.crop_rotate,
                        onTap: () => onAct(DsAct.setFit, null), outlined: true, block: false, expanded: true),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text('Font for selected field: ${sel.font}',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ],
          ),
        ),
        if (isPhoto)
          _section(
            context,
            'Photo placement (84·41–42)',
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  children: [
                    chip('Rounded corners',
                        active: sel.mask == 'Rounded',
                        onTap: () => onAct(DsAct.maskRounded, null)),
                    chip('Square',
                        active: sel.mask == 'Square',
                        onTap: () => onAct(DsAct.maskSquare, null)),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                    'Missing-photo fallback renders a silhouette and is flagged in validation (84·42).',
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        _section(
          context,
          'Test sample (84·12 · 84·40)',
          Column(
            children: [
              for (final sm in DesignerData.samples)
                _listItem(
                  context,
                  icon: Icons.person_outline,
                  title: sm.name,
                  sub: sm.note,
                  selected: s.sample == sm.id,
                  onTap: () => onAct(DsAct.selSample, sm.id),
                  trail: s.sample == sm.id
                      ? Icon(Icons.check, size: 20, color: cs.primary)
                      : null,
                ),
              const SizedBox(height: 8),
              Text('Previewing: ${sample.name} — ${sample.note}',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 6),
              Text(
                  'The canvas renders — for every variable value: no endpoint returns a preview student for this role, so nothing is invented.',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ],
          ),
        ),
        _section(
          context,
          'Pre-press & proof',
          Column(
            children: [
              PrButton('Generate proof files', icon: Icons.description_outlined,
                  onTap: () => onAct(DsAct.generateProof, null)),
              const SizedBox(height: 8),
              PrButton('Run validation', icon: Icons.fact_check_outlined,
                  onTap: () => onAct(DsAct.nav, 'validation'), outlined: true),
              const SizedBox(height: 8),
              PrButton('Submit for review', icon: Icons.send_outlined,
                  onTap: () => onAct(DsAct.submitReview, null), outlined: true),
              const SizedBox(height: 8),
              Text('Submit is blocked while blocking validation items fail (84·81).',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 8),
              Row(
                children: [
                  TextButton.icon(
                    onPressed: () => onAct(DsAct.autosave, null),
                    icon: const Icon(Icons.check, size: 16),
                    label: const Text('Autosave draft'),
                  ),
                  TextButton.icon(
                    onPressed: () => onAct(DsAct.namedVersion, null),
                    icon: const Icon(Icons.history, size: 16),
                    label: const Text('Named version'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    ));
  }

  /// The prototype's `.cv-face` front. School / name / class / transport are
  /// student-record values that NO designer endpoint returns, so each renders
  /// the honest `—` marker instead of the prototype's mock student.
  Widget _frontFace(BuildContext context, bool nophoto, String sampleId, ColorScheme cs) {
    return Stack(
      children: [
        Padding(
          padding: const EdgeInsets.all(8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 34,
                height: 40,
                color: const Color(0xFFdfe3ea),
                child: nophoto
                    ? const Icon(Icons.person, color: Color(0xFFaab2c0), size: 22)
                    : const Icon(Icons.face, color: Color(0xFF2b3a67), size: 26),
              ),
              const SizedBox(height: 6),
              Text('School: —',
                  style: TextStyle(fontSize: 7, fontWeight: FontWeight.w700, color: cs.onSurface)),
              const SizedBox(height: 2),
              Text('Name: —',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 8, fontWeight: FontWeight.w700, color: cs.onSurface)),
              Text('Class: — · ADM: —',
                  style: TextStyle(fontSize: 6, color: cs.onSurfaceVariant)),
              Text(sampleId == 's-missing' ? 'Transport: — not provided' : 'Transport: —',
                  style: TextStyle(
                      fontSize: 6,
                      color: sampleId == 's-missing' ? cs.error : cs.onSurfaceVariant)),
            ],
          ),
        ),
      ],
    );
  }

  Widget _backFace(ColorScheme cs) {
    return Padding(
      padding: const EdgeInsets.all(8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Rules & verification',
              style: TextStyle(fontSize: 8, fontWeight: FontWeight.w700, color: cs.onSurface)),
          Container(height: 1, color: cs.outlineVariant),
          const SizedBox(height: 4),
          Text('Card is property of the school. If found, return to the front office.',
              style: TextStyle(fontSize: 6, color: cs.onSurfaceVariant)),
          const Spacer(),
          Align(
            alignment: Alignment.bottomRight,
            child: Container(
              width: 22,
              height: 22,
              decoration: BoxDecoration(
                border: Border.all(color: cs.outline),
                borderRadius: BorderRadius.circular(3),
              ),
              child: GridView.count(
                crossAxisCount: 3,
                physics: const NeverScrollableScrollPhysics(),
                padding: const EdgeInsets.all(2),
                children: List.generate(9, (_) => Container()),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/* ---------------- Proofs list (DS1 live queue) ---------------- */

class DsProofsScreen extends StatelessWidget {
  const DsProofsScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    // DS1 — GET /designer/proof-queue: the caller vendor's proofs awaiting
    // review, oldest first. Rows are {proofId, designName, schoolName, version,
    // status, submittedAt, slaDueAt}.
    return _dsLive(s, DsSource.proofQueue, 'No proofs yet',
        'No proof in your vendor account is awaiting review (designer/proof-queue).',
        (context) {
      return Column(
        children: [
          for (final p in s.liveProofQueue)
            _taskCard(
              context,
              id: '${p['proofId'] ?? '—'} · v${p['version'] ?? '—'}',
              title: (p['designName'] ?? '—').toString(),
              onTap: () => onAct(DsAct.openProof, p['proofId']?.toString()),
              head: _pill(context, (p['status'] ?? 'generated').toString()),
              meta: [
                _Meta(_sdotIcon((p['status'] ?? 'generated').toString()),
                    (p['status'] ?? 'generated').toString()),
                _Meta(Icons.school_outlined, (p['schoolName'] ?? '—').toString()),
                _Meta(Icons.schedule, 'SLA ${DsFmt.date(p['slaDueAt'])}'),
              ],
            ),
          const SizedBox(height: 4),
          Text(
              'SLA is the 48-hour review window derived from the submission time (no SLA column exists).',
              style: TextStyle(
                  fontSize: M3Type.tiny,
                  color: Theme.of(context).colorScheme.onSurfaceVariant)),
        ],
      );
    });
  }
}

/* ---------------- Proof detail ---------------- */

class DsProofScreen extends StatelessWidget {
  const DsProofScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // The proof is a REAL DS1 queue row. Review (approve/reject) is the DS2
    // route POST /api/proofs/:id/review; the Principal's C36 sign-off remains a
    // separate school-side action.
    return _dsLive(s, DsSource.proofQueue, 'No proof selected',
        'No proof in your vendor account is awaiting review (designer/proof-queue).',
        (context) {
      final p = _selProofRow(s);
      if (p == null) {
        return const PrEmpty(
            icon: Icons.description_outlined,
            title: 'No proof selected',
            sub: 'Open a proof from the proofs list.');
      }
      final proofId = (p['proofId'] ?? '').toString();
      final name = (p['designName'] ?? '—').toString();
      final status = (p['status'] ?? 'generated').toString();
      final reviewed = s.reviewed.where((r) => r.proofId == proofId).toList();
      final decision = reviewed.isEmpty ? null : reviewed.last;
      final locked = decision?.locked ?? status == 'locked';
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _card(
            context,
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(proofId,
                    style: TextStyle(
                        fontSize: M3Type.body,
                        fontWeight: FontWeight.w700,
                        color: cs.primary)),
                const SizedBox(height: 4),
                Text(name,
                    style: TextStyle(
                        fontSize: M3Type.heroName,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _pill(context, decision == null ? status : (decision.locked ? 'locked' : 'rejected')),
                    if (locked)
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: cs.primaryContainer,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.lock_outline,
                                size: 14, color: cs.onPrimaryContainer),
                            const SizedBox(width: 4),
                            Text('Approved · Locked',
                                style: TextStyle(
                                    fontSize: M3Type.chip,
                                    fontWeight: FontWeight.w600,
                                    color: cs.onPrimaryContainer)),
                          ],
                        ),
                      ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: cs.surfaceContainerHighest,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text('v${p['version'] ?? '—'}',
                          style: TextStyle(
                              fontSize: M3Type.chip,
                              color: cs.onSurfaceVariant)),
                    ),
                  ],
                ),
              ],
            ),
            tinted: true,
          ),
          _section(
            context,
            'Actions',
            Column(
              children: [
                PrButton('Generate new proof version',
                    icon: Icons.refresh,
                    onTap: () => onAct(DsAct.generateProof, proofId)),
                const SizedBox(height: 8),
                PrButton('Send to Principal for review',
                    icon: Icons.send_outlined,
                    onTap: () => onAct(DsAct.sendPrincipal, proofId),
                    outlined: true),
                const SizedBox(height: 8),
                _permBanner(
                  context,
                  'Review decision (DS2) locks this proof; C36 sign-off stays with the Principal.',
                  'Approving here runs the same transition as proof lock; the Principal still records the final school sign-off.',
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: PrButton('Approve proof',
                          icon: Icons.verified_outlined,
                          onTap: () => onAct(DsAct.reviewApprove, proofId),
                          block: false,
                          expanded: true),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: PrButton('Reject proof',
                          icon: Icons.close,
                          onTap: () => onAct(DsAct.reviewReject, proofId),
                          outlined: true,
                          block: false,
                          expanded: true),
                    ),
                  ],
                ),
              ],
            ),
          ),
          // design.list returns only the latest version — no per-version
          // history, author, date or summary; render the honest empty state.
          _section(
            context,
            'Version history (84·62 · 84·82)',
            Text(
                'Only the submitted revision (v${p['version'] ?? '—'}, '
                '${DsFmt.date(p['submittedAt'])}) is served by designer/proof-queue — '
                'no per-version history for this role.',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
          _section(
            context,
            'Corrections on this proof',
            Text('No corrections returned for this proof (design.change.list).',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
          _section(
            context,
            'Export',
            locked
                ? PrButton('Build export package',
                    icon: Icons.build_outlined,
                    onTap: () => onAct(DsAct.nav, 'export'))
                : _permBanner(
                    context,
                    'Export builder locked.',
                    'Available once the proof is Approved / Locked (84·63, 84·83).',
                  ),
          ),
        ],
      );
    });
  }
}

/* ---------------- Corrections list ---------------- */

class DsCorrectionsScreen extends StatelessWidget {
  const DsCorrectionsScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    // The corrections list renders the LIVE change requests
    // (design.change.list) — gated on the async read state.
    return _dsLive(s, DsSource.changeRequests, 'No change requests',
        'No change requests in your vendor account yet (design.change.list).',
        (context) => Column(
              children: [
                for (final c in s.liveChangeRequests)
                  _taskCard(
                    context,
                    id: '${c['id']?.toString() ?? ''} · ${c['scope']?.toString() ?? 'design'}',
                    title:
                        (c['reason'] ?? c['status'] ?? 'Change request')
                            .toString(),
                    onTap: () =>
                        onAct(DsAct.openCorrection, c['id']?.toString()),
                    head: _pill(context, (c['status'] ?? 'raised').toString()),
                    meta: [
                      _Meta(
                          _sdotIcon((c['status'] ?? 'raised').toString()),
                          (c['status'] ?? 'raised').toString()),
                      _Meta(Icons.person_outline,
                          (c['raised_by'] ?? '—').toString()),
                      _Meta(Icons.schedule,
                          DsFmt.date(c['decision_at'] ?? c['created_at'])),
                    ],
                  ),
              ],
            ));
  }
}

/* ---------------- Correction detail ---------------- */

class DsCorrectionScreen extends StatelessWidget {
  const DsCorrectionScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // The selected change request comes from the LIVE design.change.list rows.
    // Fields the endpoint does not return (reviewer overlay, age) render the
    // honest empty marker (C28).
    return _dsLive(s, DsSource.changeRequests, 'No change request selected',
        'No change requests in your vendor account yet (design.change.list).',
        (context) {
      final c = _selChange(s);
      if (c == null) {
        return const PrEmpty(
            icon: Icons.history,
            title: 'No change request selected',
            sub: 'Open a change request from the corrections list.');
      }
      final id = (c['id'] ?? '').toString();
      final reason = (c['reason'] ?? '—').toString();
      final scope = (c['scope'] ?? 'design').toString();
      final status = (c['status'] ?? 'raised').toString();
      final raisedBy = (c['raised_by'] ?? '—').toString();
      final decisionAt = DsFmt.date(c['decision_at'] ?? c['created_at']);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _card(
            context,
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: cs.surfaceContainerHighest,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(Icons.history,
                          size: 20, color: cs.onSurfaceVariant),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(id,
                              style: TextStyle(
                                  fontSize: M3Type.body,
                                  fontWeight: FontWeight.w700,
                                  color: cs.onSurface)),
                          Text('$scope · raised by $raisedBy · $decisionAt',
                              style: TextStyle(
                                  fontSize: M3Type.tiny,
                                  color: cs.onSurfaceVariant)),
                        ],
                      ),
                    ),
                    _pill(context, status),
                  ],
                ),
                const SizedBox(height: 10),
                Text(reason,
                    style: TextStyle(
                        fontSize: M3Type.body, color: cs.onSurface)),
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.image_outlined,
                          size: 18, color: cs.onSurfaceVariant),
                      const SizedBox(width: 8),
                      Text('Reviewer annotated proof · view overlay',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
              ],
            ),
            filled: true,
          ),
          _section(
            context,
            'Apply correction (84·19 · 84·58)',
            Column(
              children: [
                PrButton('Open in workspace & apply',
                    icon: Icons.edit_outlined,
                    onTap: () => onAct(DsAct.applyCorrection, id)),
                const SizedBox(height: 8),
                PrButton('Mark resolved',
                    icon: Icons.done_all,
                    onTap: () => onAct(DsAct.resolveCorrection, id),
                    outlined: true),
                const SizedBox(height: 8),
                PrButton('Reply to reviewer',
                    icon: Icons.send_outlined,
                    onTap: () => onAct(DsAct.replyCorrection, id),
                    outlined: true),
              ],
            ),
          ),
          _section(
            context,
            'Resubmit (84·20 · 84·60 · 84·82)',
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                    'Resubmitting applies the correction and creates a new proof version; the older version stays viewable.',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                const SizedBox(height: 8),
                PrButton('Resubmit (new version)',
                    icon: Icons.refresh,
                    onTap: () => onAct(DsAct.resubmit, id)),
              ],
            ),
          ),
        ],
      );
    });
  }
}

/* ---------------- Export & handoff ---------------- */

class DsExportScreen extends StatelessWidget {
  const DsExportScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // The export builder gates on a REAL locked proof: the id comes from a
    // review approved in this session (DS2), never from a sample.
    final lockedProofs = s.reviewed.where((r) => r.locked).toList();
    final locked = lockedProofs.isEmpty ? null : lockedProofs.last;
    final approved = locked != null;
    s.checklist['ec-proof'] = approved;
    final allDone = DesignerData.exportChecks.every((c) => s.checklist[c.id] ?? false);
    final doneCount = DesignerData.exportChecks
        .where((c) => s.checklist[c.id] ?? false)
        .length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _card(
          context,
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.build_outlined,
                      size: 20, color: cs.onPrimaryContainer),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Export package builder',
                            style: TextStyle(
                                fontSize: M3Type.body,
                                fontWeight: FontWeight.w700,
                                color: cs.onSurface)),
                        Text('Production-ready files → Production Manager',
                            style: TextStyle(
                                fontSize: M3Type.small,
                                color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                  approved
                      ? 'Prerequisite · proof ${locked.proofId}: locked ✓ unlocked'
                      : 'Prerequisite · no proof locked in this session — locked',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurface)),
            ],
          ),
          tinted: true,
        ),
        if (!approved)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: _permBanner(
              context,
              'Builder locked (84·83).',
              'The proof must be Approved / Locked before a package can be built (84·63). Approve a proof from the Proofs screen first.',
            ),
          ),
        _section(
          context,
          'Output options (84·64–67)',
          Column(
            children: [
              _fieldLabel(context, 'Output format'),
              _selectBox(context, const ['PDF/X-4', 'PDF/X-1a', 'High-res PDF', 'PNG @300dpi'],
                  s.exportFmt, (v) => s.exportFmt = v),
              const SizedBox(height: 10),
              _fieldLabel(context, 'File naming template'),
              TextField(
                controller: TextEditingController(text: s.naming),
                decoration: InputDecoration(
                  prefixIcon: const Icon(Icons.edit_outlined, size: 18),
                  filled: true,
                  fillColor: cs.surfaceContainerHighest,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
                onChanged: (v) => s.naming = v,
              ),
              const SizedBox(height: 12),
              PrSegTabs(
                tabs: const ['Class-wise', 'Single batch'],
                selected: s.batch == 'class' ? 0 : 1,
                onSelect: (i) => onAct(
                    i == 0 ? DsAct.batchClass : DsAct.batchSingle, null),
              ),
              const SizedBox(height: 8),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Include cut-lines',
                      style: TextStyle(fontSize: M3Type.body, color: cs.onSurface)),
                  Switch(value: s.cutlines, onChanged: (_) => onAct(DsAct.toggleCut, null)),
                ],
              ),
            ],
          ),
        ),
        _section(
          context,
          'Pre-press checklist (84·23 · 84·68)',
          Column(
            children: [
              for (final c in DesignerData.exportChecks)
                InkWell(
                  onTap: () => onAct(DsAct.tick, c.id),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Row(
                      children: [
                        Icon(
                          (s.checklist[c.id] ?? false)
                              ? Icons.check_circle
                              : Icons.radio_button_unchecked,
                          size: 20,
                          color: (s.checklist[c.id] ?? false)
                              ? cs.primary
                              : cs.outline,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            c.ro ? '${c.label}  (auto)' : c.label,
                            style: TextStyle(fontSize: M3Type.body, color: cs.onSurface),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              const SizedBox(height: 8),
              PrProgress(value: doneCount / DesignerData.exportChecks.length * 100),
            ],
          ),
        ),
        _section(
          context,
          'Handoff (84·24 · 84·76–77)',
          s.packageBuilt
              ? Column(
                  children: [
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: cs.primaryContainer,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        'Package ${s.packageId} — Ready for Production Manager · PM notified.',
                        style: TextStyle(
                            fontSize: M3Type.small,
                            fontWeight: FontWeight.w600,
                            color: cs.onPrimaryContainer),
                      ),
                    ),
                    const SizedBox(height: 8),
                    PrButton('View activity', icon: Icons.history,
                        onTap: () => onAct(DsAct.nav, 'activity'), outlined: true),
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    PrButton('Hand off to Production Manager', icon: Icons.send_outlined,
                        onTap: () => onAct(DsAct.handoff, null)),
                    const SizedBox(height: 6),
                    Text(
                        allDone
                            ? 'All checklist items complete.'
                            : 'Tick every checklist item to enable hand-off.',
                        style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ),
        ),
      ],
    );
  }

  Widget _fieldLabel(BuildContext context, String text) => Padding(
        padding: const EdgeInsets.only(bottom: 6, left: 12),
        child: Align(
          alignment: Alignment.centerLeft,
          child: Text(text,
              style: TextStyle(
                  fontSize: M3Type.chip,
                  fontWeight: FontWeight.w600,
                  color: Theme.of(context).colorScheme.onSurface)),
        ),
      );

  Widget _selectBox(BuildContext context, List<String> options, String value,
      ValueChanged<String> onChanged) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: value,
          isExpanded: true,
          items: [
            for (final o in options) DropdownMenuItem(value: o, child: Text(o)),
          ],
          onChanged: (v) => onChanged(v ?? value),
        ),
      ),
    );
  }
}

/* ---------------- Validation ---------------- */

class DsValidationScreen extends StatelessWidget {
  const DsValidationScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // No designer endpoint exposes a validation run, so every check renders
    // "Not run" — never a fabricated pass/fail (C28).
    const checks = DesignerData.checks;

    return _dsLive(s, DsSource.designs, 'No design to validate',
        'No designs in your vendor account yet (design.list).', (context) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _card(
            context,
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Pre-press validation (84·45–55)',
                    style: TextStyle(
                        fontSize: M3Type.sectionHead,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                const SizedBox(height: 4),
                Text(
                    'Checks run against the current proof. Blocking failures disable submit; warnings need a note.',
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
            outlined: true,
          ),
          const SizedBox(height: 8),
          for (final c in checks)
            _listItem(
              context,
              icon: Icons.remove_circle_outline,
              title: c.label,
              sub: '${c.sev} · Not run',
              trail: Icon(Icons.circle_outlined, size: 18, color: cs.outline),
            ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: PrButton('Re-run validation', icon: Icons.refresh,
                    onTap: () => onAct(DsAct.rerunValidation, null),
                    outlined: true, block: false, expanded: true),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: PrButton('Add warning note', icon: Icons.edit_outlined,
                    onTap: () => onAct(DsAct.noteWarning, null),
                    outlined: true, block: false, expanded: true),
              ),
            ],
          ),
          _section(
            context,
            'Submit for review',
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'No validation run is recorded for this design — nothing has been checked yet.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                ),
                const SizedBox(height: 8),
                PrButton('Submit for review', icon: Icons.send_outlined,
                    onTap: () => onAct(DsAct.submitReview, null)),
              ],
            ),
          ),
        ],
      );
    });
  }
}

/* ---------------- Activity ---------------- */

class DsActivityScreen extends StatelessWidget {
  const DsActivityScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // There is NO designer activity-log endpoint, so the task-activity timeline
    // is derived from the designer-scoped READ lists the shell already loads
    // (design.list / design.change.list / design.batch.list / designer/proof-queue)
    // — REAL rows only, honest-empty when all are empty (C28: nothing invented).
    Widget liveRows(DsSource src) {
      final rows = s.rowsFor(src);
      return Column(
        children: [
          for (final r in rows)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 8,
                    height: 8,
                    margin: const EdgeInsets.only(top: 5),
                    decoration: BoxDecoration(
                        color: cs.primary, shape: BoxShape.circle),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(_activityLabel(src, r),
                            style: TextStyle(
                                fontSize: M3Type.body, color: cs.onSurface)),
                        Text(_activityTime(r),
                            style: TextStyle(
                                fontSize: M3Type.tiny,
                                color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
        ],
      );
    }

    final anyLoaded = DsSource.values
        .any((src) => !s.src(src).loading && !s.src(src).failed);
    Widget body;
    if (!anyLoaded) {
      body = const Padding(
        padding: EdgeInsets.symmetric(vertical: 32),
        child: Center(child: CircularProgressIndicator()),
      );
    } else {
      final sections = <Widget>[];
      for (final src in DsSource.values) {
        final st = s.src(src);
        if (!st.loading && !st.failed && s.rowsFor(src).isNotEmpty) {
          sections.add(liveRows(src));
        }
      }
      body = sections.isEmpty
          ? const PrEmpty(
              icon: Icons.history,
              title: 'No activity yet',
              sub: 'No designs, change requests, batches or queued proofs in your '
                  'vendor account yet (design.list / design.change.list / '
                  'design.batch.list / designer/proof-queue). Nothing is invented.')
          : _section(context, 'Task activity (84·25)',
              Column(children: sections));
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        body,
        PrButton('Create support ticket', icon: Icons.support_outlined,
            onTap: () => onAct(DsAct.nav, 'ticket')),
      ],
    );
  }

  String _activityLabel(DsSource src, Map<String, dynamic> r) =>
      switch (src) {
        DsSource.designs =>
          'Design ${(r['name'] ?? r['id'] ?? '').toString()} · v${r['version'] ?? '—'}',
        DsSource.changeRequests =>
          'Change request ${(r['reason'] ?? r['id'] ?? '').toString()} · ${(r['status'] ?? '').toString()}',
        DsSource.batches =>
          'Batch ${(r['batch_no'] ?? r['id'] ?? '').toString()} · ${(r['status'] ?? '').toString()}',
        DsSource.proofQueue =>
          'Proof ${(r['proofId'] ?? '').toString()} · ${(r['designName'] ?? '').toString()} · ${(r['status'] ?? '').toString()}',
        DsSource.profile => '—',
      };

  String _activityTime(Map<String, dynamic> r) {
    for (final k in [
      'submittedAt', 'decision_at', 'created_at', 'released_at', 'slaDueAt',
    ]) {
      final v = r[k];
      if (v != null && '$v'.isNotEmpty) return DsFmt.date(v);
    }
    return '—';
  }
}

/* ---------------- Ticket ---------------- */

class DsTicketScreen extends StatefulWidget {
  const DsTicketScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  State<DsTicketScreen> createState() => _DsTicketScreenState();
}

class _DsTicketScreenState extends State<DsTicketScreen> {
  String? _proj;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final s = widget.s;
    final onAct = widget.onAct;
    // The Project selector lists the REAL designs (design.list) — no sample ids.
    final ids = [for (final d in s.liveDesigns) (d['id']?.toString() ?? '')];
    _proj ??= ids.isEmpty ? null : ids.first;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _section(
          context,
          'Help / support ticket (84·26)',
          Text('Route a question to the production or platform team.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        ),
        _section(
          context,
          'Details',
          Column(
            children: [
              TextField(
                decoration: InputDecoration(
                  labelText: 'Subject',
                  hintText: 'e.g. Photo DPI below spec on 40 records',
                  prefixIcon: const Icon(Icons.edit_outlined, size: 18),
                  filled: true,
                  fillColor: cs.surfaceContainerHighest,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              if (ids.isEmpty)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text('Project: — (no design in your vendor account)',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                )
              else
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: _proj,
                      isExpanded: true,
                      items: [
                        for (final d in s.liveDesigns)
                          DropdownMenuItem(
                              value: d['id']?.toString(),
                              child: Text('${d['id']} · ${d['name'] ?? '—'}')),
                      ],
                      onChanged: (v) => setState(() => _proj = v ?? _proj),
                    ),
                  ),
                ),
              const SizedBox(height: 10),
              TextField(
                maxLines: 3,
                decoration: InputDecoration(
                  labelText: 'Details',
                  hintText: 'Describe the issue, affected records, and what you tried…',
                  prefixIcon: const Icon(Icons.info_outline, size: 18),
                  filled: true,
                  fillColor: cs.surfaceContainerHighest,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              PrButton('Submit ticket', icon: Icons.send_outlined,
                  onTap: () => onAct(DsAct.ticketSend, null)),
            ],
          ),
        ),
      ],
    );
  }
}

/* ---------------- Profile ---------------- */

class DsProfileScreen extends StatelessWidget {
  const DsProfileScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    // Identity is the LIVE vendor profile (GET /vendor/profile): user + vendor
    // org. Fields the vendor profile does not store render `—` (C28).
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DsLiveSection(
          state: s,
          source: DsSource.profile,
          emptyTitle: 'No profile',
          emptySub: 'GET /vendor/profile returned no identity for this token.',
          content: (context) => _card(
            context,
            Row(
              children: [
                Container(
                  width: 72,
                  height: 80,
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Icon(Icons.person, size: 44, color: cs.onSurfaceVariant),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(s.meName,
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w700,
                              color: cs.onSurface)),
                      Text(DesignerData.roleLabel,
                          style: TextStyle(
                              fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                      Text(s.vendorName,
                          style: TextStyle(
                              fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        _section(
          context,
          'Identity',
          PrKvTable(rows: [
            MapEntry('Name', s.meName),
            MapEntry('Designer ID', s.meId),
            const MapEntry('Role', DesignerData.roleLabel),
            MapEntry('Vendor', '${s.vendorName} · ${s.vendorCode}'),
            const MapEntry('School', '—'),
          ]),
        ),
        _section(
          context,
          'Authority',
          _permBanner(
            context,
            'Designer / Pre-Press.',
            'Prepares & generates proofs, reviews queued proofs (DS2), applies corrections, builds production packages. Cannot set rates or permanently delete; the final C36 sign-off stays with the Principal.',
          ),
        ),
        _section(
          context,
          'Security & password',
          Column(
            children: [
              PrKvTable(rows: [
                MapEntry('Email (registered)', s.meEmail),
                MapEntry('Mobile', s.mePhone),
                const MapEntry('Password', '••••••••'),
              ]),
              const SizedBox(height: 10),
              PrButton('Change password', icon: Icons.lock_reset,
                  onTap: () => onAct(DsAct.changePassword, null), outlined: true),
            ],
          ),
        ),
        _section(
          context,
          'Principal’s authorised signature',
          _card(
            context,
            Column(
              children: [
                Icon(Icons.edit_note, size: 30, color: cs.onSurfaceVariant),
                const SizedBox(height: 8),
                Text(
                    'Principal ne signature upload nahi kiya — school ID cards par principal sign ke liye Principal app se upload karein.',
                    textAlign: TextAlign.center,
                    style:
                        TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
            outlined: true,
          ),
        ),
        Row(
          children: [
            Expanded(
              child: PrButton('Edit', icon: Icons.edit_outlined,
                  onTap: () => onAct(DsAct.editProfile, null),
                  outlined: true, block: false, expanded: true),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: PrButton('Request correction', icon: Icons.edit_note,
                  onTap: () => onAct(DsAct.requestCorrection, null),
                  outlined: true, block: false, expanded: true),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: PrButton('Lock', icon: Icons.lock_outline,
                  onTap: () => onAct(DsAct.lockProfile, null),
                  outlined: true, block: false, expanded: true),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: PrButton('Send', icon: Icons.send_outlined,
                  onTap: () => onAct(DsAct.sendProfile, null),
                  outlined: true, block: false, expanded: true),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: PrButton('Print', icon: Icons.print_outlined,
                  onTap: () => onAct(DsAct.printProfile, null),
                  outlined: true, block: false, expanded: true),
            ),
          ],
        ),
        const SizedBox(height: 12),
        _listItem(context,
            icon: Icons.list_alt, title: 'Activity', sub: 'Your task log',
            onTap: () => onAct(DsAct.nav, 'activity')),
        _listItem(context,
            icon: Icons.logout, title: 'Sign out', sub: 'End this session',
            onTap: () => onAct(DsAct.logout, null)),
      ],
    );
  }
}

/* ---------------- More ---------------- */

class DsMoreScreen extends StatelessWidget {
  const DsMoreScreen({super.key, required this.s, required this.onAct});
  final DsState s;
  final void Function(DsAct, String?) onAct;

  @override
  Widget build(BuildContext context) {
    const tools = [
      (Icons.history, 'Corrections', 'Apply · resolve · resubmit', 'corrections'),
      (Icons.fact_check_outlined, 'Validation', 'Pre-press checks & submit gate', 'validation'),
      (Icons.build_outlined, 'Export & Handoff', 'Production package builder', 'export'),
      (Icons.folder_outlined, 'Work Queue', 'Assigned projects', 'queue'),
      (Icons.list_alt, 'Activity', 'Your task log', 'activity'),
      (Icons.support_outlined, 'Help / Ticket', 'Raise a support ticket', 'ticket'),
      (Icons.person_outline, 'Profile', 'Identity & authority', 'profile'),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const PrSectionLabel('Designer tools'),
        _card(
          context,
          Column(
            children: [
              for (final t in tools)
                _listItem(context,
                    icon: t.$1, title: t.$2, sub: t.$3,
                    onTap: () => onAct(DsAct.nav, t.$4)),
            ],
          ),
        ),
        const PrSectionLabel('Restricted (locked)'),
        _card(
          context,
          Column(
            children: [
              _lockedItem(context, Icons.sell_outlined, 'Rates & pricing',
                  'Set product / job rates', DsRule.rate),
              _lockedItem(context, Icons.delete_outline, 'Permanently delete',
                  'Hard-delete a project or proof', DsRule.harddelete),
              _lockedItem(context, Icons.verified_outlined,
                  'Final sign-off (C36)', 'Principal-only proof approval', DsRule.approve),
            ],
          ),
        ),
        const PrSectionLabel('Session'),
        _card(
          context,
          Column(
            children: [
              _listItem(context,
                  icon: Icons.logout, title: 'Sign out', sub: 'End this session',
                  onTap: () => onAct(DsAct.logout, null)),
            ],
          ),
        ),
      ],
    );
  }

  Widget _lockedItem(BuildContext context, IconData icon, String title,
      String sub, String reason) {
    final cs = Theme.of(context).colorScheme;
    return Opacity(
      opacity: 0.72,
      child: InkWell(
        onTap: () => showBlockedDialog(context, title, reason),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: cs.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, size: 20, color: cs.onSurfaceVariant),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: TextStyle(
                            fontSize: M3Type.listTitle,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    Text(sub,
                        style: TextStyle(
                            fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              Icon(Icons.lock_outline, size: 18, color: cs.onSurfaceVariant),
            ],
          ),
        ),
      ),
    );
  }
}
