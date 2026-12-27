import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../api.dart';
import '../core/widgets/hermes_cards.dart';
import '../core/widgets/aurora_background.dart';
import '../local_db.dart';
import '../m3/m3_components.dart' as m3;
import '../principal/principal_widgets.dart';
import '../sync_service.dart';
import 'vendor_data.dart';
import 'vendor_roster_filter.dart';
import 'vendor_theme.dart';

/// EdumID Vendor / Field-Executive screens — a faithful port of the prototype
/// [vendor_fe_app_prototype.html] (`V_` namespace, `V_SCREENS`). Nav structure,
/// screen ids/titles, capture/collect/complete stage flow, print-job flow and
/// screen hierarchy are reproduced EXACTLY.
///
/// Screens load LIVE from vendor-scoped endpoints where the controller guard
/// (`@RequireScope('vendor')`) confirms vendor access (own profile, one client's
/// project/session/progress, one student's collection-workflow, students roster,
/// collect PATCH, notifications). Screens/actions with NO confirmed endpoint
/// render the faithful sample ([VendorData]) behind a [DemoBanner] and honestly
/// block the unresolvable action with [showBlockedDialog] — never a fake
/// success, never a dead button (R-1/R-2).
// ───────────────────────── shared helpers ─────────────────────────

Widget _vCard(BuildContext context, {required Widget child, bool outlined = false}) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    width: double.infinity,
    padding: const EdgeInsets.symmetric(vertical: 6),
    decoration: BoxDecoration(
      color: outlined ? cs.surface : cs.surfaceContainerLow,
      borderRadius: BorderRadius.circular(VendorTheme.rCard),
      border: outlined ? Border.all(color: cs.outlineVariant) : null,
    ),
    child: child,
  );
}

Widget _pad(Widget child) =>
    Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: child);

IconData _ic(String k) => switch (k) {
      'school' => Icons.school_outlined,
      'person' => Icons.person_outline,
      'notif' => Icons.notifications_none,
      'calendar' => Icons.calendar_today_outlined,
      'report' => Icons.report_problem_outlined,
      'refresh' => Icons.refresh,
      'check' => Icons.check_circle_outline,
      'schedule' => Icons.schedule,
      'alert' => Icons.notifications_active_outlined,
      'verified' => Icons.verified_outlined,
      'camera' => Icons.photo_camera_outlined,
      'print' => Icons.print_outlined,
      'package' => Icons.inventory_2_outlined,
      'truck' => Icons.local_shipping_outlined,
      'idcard' => Icons.badge_outlined,
      'shield' => Icons.shield_outlined,
      'sync' => Icons.sync,
      'share' => Icons.share_outlined,
      'lock' => Icons.lock_outline,
      'edit' => Icons.edit_outlined,
      'chev' => Icons.chevron_right,
      'money' => Icons.payments_outlined,
      'finance' => Icons.account_balance_wallet_outlined,
      'block' => Icons.block,
      'account_tree' => Icons.account_tree_outlined,
      'account' => Icons.account_circle_outlined,
      'logout' => Icons.logout,
      'business' => Icons.business_outlined,
      'photo' => Icons.image_outlined,
      'face' => Icons.face,
      'crop' => Icons.crop,
      'gps' => Icons.gps_fixed,
      'flag' => Icons.flag_outlined,
      'place' => Icons.place_outlined,
      'route' => Icons.route,
      'map' => Icons.map_outlined,
      'blood' => Icons.water_drop_outlined,
      'local_print_shop' => Icons.local_print_shop_outlined,
      'lock_reset' => Icons.lock_reset,
      'edit_note' => Icons.edit_note,
      'send' => Icons.send,
      'delete' => Icons.delete_outline,
      'done_all' => Icons.done_all,
      'task_alt' => Icons.task_alt,
      'lock_open' => Icons.lock_open,
      'home' => Icons.home_outlined,
      'history' => Icons.history,
      'info' => Icons.info_outline,
      'warning' => Icons.warning_amber_rounded,
      'error' => Icons.error_outline,
      _ => Icons.circle_outlined,
    };

PillTone _toneOf(String status) => switch (status) {
      'Completed' || 'Complete' || 'Captured' || 'Synced' || 'Delivered' => PillTone.ok,
      'In Progress' || 'Pending' || 'Needs recapture' || 'Revisit' => PillTone.warn,
      'Pending Start' => PillTone.warn,
      _ => PillTone.neutral,
    };

/// Honest tone for a REAL print-order status (GET /vendor/print-jobs). The
/// order statuses come verbatim from print_orders; a known terminal state
/// renders ok, an in-flight one warn, anything else neutral — never a
/// fabricated label.
PillTone _jobTone(String s) {
  final t = s.toLowerCase();
  if (t.contains('deliver') || t.contains('complete') || t.contains('received')) {
    return PillTone.ok;
  }
  if (t.contains('print') || t.contains('production') || t.contains('confirm') ||
      t.contains('ready') || t.contains('dispatch') || t.contains('released')) {
    return PillTone.warn;
  }
  return PillTone.neutral;
}

/// C28 honest-empty marker. A field a vendor READ endpoint returns as `null`
/// (or does not return) renders this em-dash — never a sample/fabricated value.
const String _dash = '\u2014';

/// Load a vendor READ endpoint and return its `data` map plus the honest-empty
/// `reason` (from `meta.reason`) when the backend answers `{data:null}`. The
/// vendor READ endpoints are honest: real rows verbatim, absent fields as
/// explicit `null`, and "no matching row" as `{data:null, meta:{reason}}` —
/// never fabricated. Returns `(data, reason)`; `reason` is non-null ONLY for the
/// honest-empty case. A thrown error propagates to the FutureBuilder error state.
Future<(Map<String, dynamic>?, String?)> _vendorSection(
    Future<Map<String, dynamic>> Function() read) async {
  final envelope = await read();
  final data = envelope['data'];
  final meta = envelope['meta'];
  final reason = meta is Map ? meta['reason']?.toString() : null;
  return (data is Map ? Map<String, dynamic>.from(data) : null, reason);
}

/// FutureBuilder over a vendor READ endpoint with the three honest states the
/// wiring tests assert: loading (spinner), error (PrError + Retry), and a
/// content builder that receives the real `data` (or null when honest-empty).
Widget _vFuture({
  required Future<(Map<String, dynamic>?, String?)> future,
  required Widget Function(BuildContext, Map<String, dynamic>?, String?) builder,
  required String errorPrefix,
  required VoidCallback onRetry,
}) {
  return FutureBuilder<(Map<String, dynamic>?, String?)>(
    future: future,
    builder: (context, snap) {
      if (snap.connectionState != ConnectionState.done) {
        return const Padding(
          padding: EdgeInsets.symmetric(vertical: 32),
          child: Center(child: CircularProgressIndicator()),
        );
      }
      if (snap.hasError) {
        return PrError(
            message: '$errorPrefix: ${snap.error}', onRetry: onRetry);
      }
      final (data, reason) = snap.data ?? (null, null);
      return builder(context, data, reason);
    },
  );
}

/// Initials for the live identity hero — from the REAL `full_name` (C28): a
/// null/empty name renders the honest empty marker `—`, never a sample avatar.
String _heroInitials(String? name) {
  final n = (name ?? '').trim();
  if (n.isEmpty) return _dash;
  final parts =
      n.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
  if (parts.length >= 2) {
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }
  return n.substring(0, 1).toUpperCase();
}

// ───────────────────────── CLIENT / PROJECT WRITE FORMS ───────────────────────
// Vendor client + project create/edit (Phase B §3.1 · migration 0038 — the
// owner-applied vendor POST/PATCH /clients + /projects). The forms NEVER
// prefill sample data (C28): a create starts empty; an edit prefills ONLY the
// REAL client/project values (a null field stays empty, never a sample). Submit
// → busy spinner in the Save button; a server error (e.g. 409 SCHOOL_CODE_TAKEN
// or 403 for a role without the key) shows inline with a Retry — never a fake
// success. A project created under a client the vendor does not own is rejected
// 404 server-side (own-vendor scope, empty-not-leak).

/// Vendor client (school) create/edit form — POST /clients (create) or
/// PATCH /clients/:id (edit). Pops the saved row on success so the caller can
/// refresh the list/detail; calls [onSaved] with the saved row first.
class VendorClientFormDialog extends StatefulWidget {
  const VendorClientFormDialog({
    super.key,
    required this.api,
    this.client,
    this.onSaved,
  });

  final Api api;
  /// null = create; non-null = edit (PATCH /clients/:id).
  final Map<String, dynamic>? client;
  final void Function(Map<String, dynamic> saved)? onSaved;

  @override
  State<VendorClientFormDialog> createState() => _VendorClientFormDialogState();
}

class _VendorClientFormDialogState extends State<VendorClientFormDialog> {
  late final TextEditingController _name;
  late final TextEditingController _code;
  late String _status;
  bool _busy = false;
  String? _error;

  bool get _isEdit => widget.client != null;

  @override
  void initState() {
    super.initState();
    final c = widget.client;
    // Honest prefill: the REAL client row only. school_code is not in
    // UpdateClientDto, so it is read-only on edit (PATCH cannot change it).
    _name = TextEditingController(text: c?['name']?.toString() ?? '');
    _code = TextEditingController(text: c?['school_code']?.toString() ?? '');
    _status = c?['status']?.toString() ?? 'active';
  }

  @override
  void dispose() {
    _name.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    final name = _name.text.trim();
    final code = _code.text.trim().toUpperCase();
    if (name.isEmpty) {
      setState(() => _error = 'School name is required.');
      return;
    }
    if (!_isEdit && code.isEmpty) {
      setState(() => _error = 'School code is required.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final Map<String, dynamic> saved = _isEdit
          ? await widget.api.updateClient('${widget.client!['id']}', {
              'name': name,
              'status': _status,
            })
          : await widget.api.createClient({
              'schoolCode': code,
              'name': name,
              'status': _status,
            });
      if (!mounted) return;
      widget.onSaved?.call(saved);
      Navigator.pop(context, saved);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: Text(_isEdit ? 'Edit school' : 'Add school'),
      content: SizedBox(
        width: 360,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextField(
                controller: _name,
                decoration: const InputDecoration(
                  labelText: 'School name *',
                  helperText: 'The school / institution name',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _code,
                enabled: !_isEdit,
                decoration: InputDecoration(
                  labelText: 'School code *',
                  helperText: _isEdit
                      ? 'Code is set at creation and cannot be changed here.'
                      : 'Unique per school (normalised UPPER server-side)',
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _status,
                decoration: const InputDecoration(labelText: 'Status'),
                items: const [
                  DropdownMenuItem(value: 'active', child: Text('active')),
                  DropdownMenuItem(value: 'suspended', child: Text('suspended')),
                ],
                onChanged: _busy ? null : (v) => setState(() => _status = v ?? 'active'),
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: cs.errorContainer,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Save failed', style: TextStyle(
                        color: cs.onErrorContainer, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text('$_error', style: TextStyle(
                        color: cs.onErrorContainer, fontSize: 12)),
                    const SizedBox(height: 6),
                    TextButton.icon(
                      onPressed: _busy ? null : _submit,
                      icon: const Icon(Icons.refresh, size: 16),
                      label: const Text('Retry'),
                    ),
                  ]),
                ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: _busy
              ? const SizedBox(width: 18, height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : Text(_isEdit ? 'Save' : 'Add'),
        ),
      ],
    );
  }
}

/// Vendor project create/edit form — POST /projects (create) or
/// PATCH /projects/:id (edit), always under the caller's OWN client. Pops the
/// saved row on success so the school detail can reload the project.
class VendorProjectFormDialog extends StatefulWidget {
  const VendorProjectFormDialog({
    super.key,
    required this.api,
    required this.clientId,
    this.project,
    this.onSaved,
  });

  final Api api;
  final String clientId;
  /// null = create; non-null = edit (PATCH /projects/:id).
  final Map<String, dynamic>? project;
  final void Function(Map<String, dynamic> saved)? onSaved;

  @override
  State<VendorProjectFormDialog> createState() =>
      _VendorProjectFormDialogState();
}

class _VendorProjectFormDialogState extends State<VendorProjectFormDialog> {
  late final TextEditingController _name;
  late String _kind;
  late String _status;
  bool _busy = false;
  String? _error;

  bool get _isEdit => widget.project != null;

  static const List<String> _kinds = ['id_card', 'certificate', 'marksheet'];
  static const List<String> _statuses = ['active', 'draft', 'locked', 'archived'];

  @override
  void initState() {
    super.initState();
    final p = widget.project;
    _name = TextEditingController(text: p?['name']?.toString() ?? '');
    // Honest options: the documented schema values, plus the real row value
    // when it is outside the documented set (never drop a real status/kind).
    final k = p?['product_kind']?.toString() ?? 'id_card';
    final s = p?['status']?.toString() ?? 'active';
    _kind = _kinds.contains(k) ? k : _kinds.first;
    _status = _statuses.contains(s) ? s : _statuses.first;
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    final name = _name.text.trim();
    if (name.isEmpty) {
      setState(() => _error = 'Project name is required.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final Map<String, dynamic> saved = _isEdit
          ? await widget.api.updateProject('${widget.project!['id']}', {
              'name': name,
              'productKind': _kind,
              'status': _status,
            })
          : await widget.api.createProject({
              'clientId': widget.clientId,
              'name': name,
              'productKind': _kind,
              'status': _status,
            });
      if (!mounted) return;
      widget.onSaved?.call(saved);
      Navigator.pop(context, saved);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: Text(_isEdit ? 'Edit project' : 'Add project'),
      content: SizedBox(
        width: 360,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextField(
                controller: _name,
                decoration: const InputDecoration(
                  labelText: 'Project name *',
                  helperText: 'e.g. Student ID Card · Batch 4',
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _kind,
                decoration: const InputDecoration(labelText: 'Product'),
                items: [
                  for (final k in _kinds)
                    DropdownMenuItem(value: k, child: Text(k)),
                ],
                onChanged: _busy ? null : (v) => setState(() => _kind = v ?? 'id_card'),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _status,
                decoration: const InputDecoration(labelText: 'Status'),
                items: [
                  for (final s in _statuses)
                    DropdownMenuItem(value: s, child: Text(s)),
                ],
                onChanged: _busy ? null : (v) => setState(() => _status = v ?? 'active'),
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: cs.errorContainer,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Save failed', style: TextStyle(
                        color: cs.onErrorContainer, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text('$_error', style: TextStyle(
                        color: cs.onErrorContainer, fontSize: 12)),
                    const SizedBox(height: 6),
                    TextButton.icon(
                      onPressed: _busy ? null : _submit,
                      icon: const Icon(Icons.refresh, size: 16),
                      label: const Text('Retry'),
                    ),
                  ]),
                ),
              ],
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: _busy
              ? const SizedBox(width: 18, height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : Text(_isEdit ? 'Save' : 'Add'),
        ),
      ],
    );
  }
}

/// A notification row (`.dr-note`) with err/info/neutral tone + unread dot.
Widget _noteRow(BuildContext context, Map<String, dynamic> n,
    {VoidCallback? onTap}) {
  final cs = Theme.of(context).colorScheme;
  final tone = n['tone'] as String? ?? '';
  Color bg, fg;
  switch (tone) {
    case 'err':
      bg = cs.errorContainer;
      fg = cs.onErrorContainer;
      break;
    case 'info':
      bg = cs.tertiaryContainer;
      fg = cs.onTertiaryContainer;
      break;
    default:
      bg = cs.secondaryContainer;
      fg = cs.onSecondaryContainer;
  }
  return ListTile(
    onTap: onTap,
    shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
    leading: Container(
      width: 38,
      height: 38,
      decoration:
          BoxDecoration(color: bg, borderRadius: BorderRadius.circular(12)),
      child: Stack(clipBehavior: Clip.none, children: [
        Center(child: Icon(_ic(n['icon'] as String? ?? 'info'), size: 20, color: fg)),
        if (n['unread'] == true)
          Positioned(
            top: 4,
            right: 4,
            child: Container(
                width: 8,
                height: 8,
                decoration:
                    BoxDecoration(color: cs.primary, shape: BoxShape.circle)),
          ),
      ]),
    ),
    title: Text(n['title'] as String? ?? '',
        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
    subtitle: Text(
      '${n['body'] ?? ''}\n${n['cat'] ?? ''} · ${n['time'] ?? ''}',
      style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.3),
    ),
    isThreeLine: true,
  );
}

// ───────────────────────── HOME (V_screenHome) ─────────────────────────
/// LIVE: the home identity hero (profile header) loads from `GET /vendor/profile`
/// (`@RequireScope('vendor')`) — the caller's REAL full_name / email + vendor org
/// (name / status). Fields the schema does not return come back as explicit
/// `null` and render the honest empty marker `—` (C28) — never the old sample
/// identity. A `{data:null}` answer shows the honest empty state naming
/// `meta.reason`. The rest of the home body (assigned-school stat, today's
/// per-school project metadata, notifications preview) still has no vendor
/// endpoint and stays the faithful sample seed — that scope is unchanged.
class VendorHomeScreen extends StatefulWidget {
  const VendorHomeScreen({
    super.key,
    required this.api,
    required this.schoolCount,
    required this.onNav,
    required this.onBlocked,
  });
  final Api api;
  final int schoolCount;
  final void Function(String) onNav;
  final void Function(String, String) onBlocked;

  @override
  State<VendorHomeScreen> createState() => _VendorHomeScreenState();
}

class _VendorHomeScreenState extends State<VendorHomeScreen> {
  late Future<(Map<String, dynamic>?, String?)> _future;
  // REAL aggregate counts (GET /vendor/overview) + user-scoped notifications.
  late Future<(Map<String, dynamic>?, String?)> _ov;
  late Future<List<Map<String, dynamic>>> _notes;

  @override
  void initState() {
    super.initState();
    _future = _vendorSection(widget.api.vendorProfile);
    _ov = _vendorSection(widget.api.vendorOverview);
    _notes = _loadNotes();
  }

  Future<List<Map<String, dynamic>>> _loadNotes() async {
    try {
      final n = await widget.api.notifications();
      return (n['notifications'] as List? ?? const [])
          .map((e) {
            final m = Map<String, dynamic>.from(e as Map);
            final raw = m['created_at']?.toString() ?? '';
            String when = '';
            final d = DateTime.tryParse(raw);
            if (d != null) {
              when = '${d.day}/${d.month}/${d.year}';
            }
            return {
              'title': m['title'] ?? '',
              'body': m['body'] ?? m['message'] ?? '',
              'time': when,
              'cat': '',
              'icon': m['type'] ?? 'info',
              'unread': m['read_at'] == null,
            };
          })
          .toList();
    } catch (_) {
      return const [];
    }
  }

  void _reload() {
    setState(() {
      _future = _vendorSection(widget.api.vendorProfile);
      _ov = _vendorSection(widget.api.vendorOverview);
      _notes = _loadNotes();
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final today = VendorData.todaySchool;
    final progress = (today['progress'] as int) / 100.0;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _vFuture(
          future: _future,
          errorPrefix: 'Could not load your profile',
          onRetry: _reload,
          builder: (context, data, reason) {
            if (data == null) {
              return PrEmpty(
                icon: Icons.account_circle_outlined,
                title: 'Profile not available',
                sub: 'GET /vendor/profile returned no profile for your vendor '
                    'sign-in (reason: ${reason ?? 'unknown'}). Nothing is '
                    'invented here (C28).',
                action: PrButton('Retry', icon: Icons.refresh, onTap: _reload),
              );
            }
            final user = data['user'] is Map
                ? Map<String, dynamic>.from(data['user'] as Map)
                : <String, dynamic>{};
            final vendor = data['vendor'] is Map
                ? Map<String, dynamic>.from(data['vendor'] as Map)
                : <String, dynamic>{};
            final fullName = user['full_name']?.toString();
            final email = user['email']?.toString();
            final vendorName = vendor['name']?.toString();
            final vendorStatus = vendor['status']?.toString();
            return AuroraBackground(
              blobScale: 1.0,
              opacity: 0.85,
              child: HermesHero(
                initials: _heroInitials(fullName),
                name: fullName ?? _dash,
                subtitle: email ?? _dash,
                tag: vendorName ?? _dash,
                chips: [
                  _HeroChip(icon: Icons.verified_outlined, label: vendorStatus ?? _dash),
                ],
              ),
            );
          },
        ),
        const SizedBox(height: 14),
        FutureBuilder<(Map<String, dynamic>?, String?)>(
          future: _ov,
          builder: (context, snap) {
            if (snap.connectionState != ConnectionState.done) {
              return const SizedBox(height: 0);
            }
            final d = snap.data?.$1;
            final pending = d?['students'];
            final projects = d?['projects'];
            return PrEntrance(
              index: 0,
              child: m3.StatGrid(cards: [
                PrStatCard(
                    icon: Icons.school_outlined,
                    value: '${widget.schoolCount}',
                    label: 'Assigned Schools',
                    tone: 0,
                    onTap: () => widget.onNav('schools')),
                PrStatCard(
                    icon: Icons.person_outline,
                    value: pending == null ? '—' : '$pending',
                    label: 'Pending Students',
                    tone: 1,
                    onTap: () => widget.onNav('students')),
                PrStatCard(
                    icon: Icons.verified_outlined,
                    value: projects == null ? '—' : '$projects',
                    label: 'Completed Projects',
                    tone: 2,
                    onTap: () => widget.onNav('social')),
                PrStatCard(
                    icon: Icons.how_to_reg_outlined,
                    value: 'Signups',
                    label: 'Approval queue',
                    tone: 3,
                    onTap: () => widget.onNav('schoolsignups')),
              ]),
            );
          },
        ),
        const SizedBox(height: 4),
        HermesNote(
          icon: Icons.info_outline,
          tone: HermesNoteTone.info,
          message: 'Today’s assignment below is the prototype seed — the '
              'vendor-scoped per-school project metadata is served per client '
              '(GET /clients/:id/project); no single "today" aggregate endpoint '
              'exists for this role.',
        ),
        SectionTitle('Today’s assignment',
            trailing: PrActionChip('My schools',
                icon: Icons.school_outlined, onTap: () => widget.onNav('schools'))),
        _vCard(context, child: Column(children: [
          KvRow('School', '${today['name']}'),
          KvRow('Project', '${today['project']}'),
          KvRow('Pending students',
              '${today['pending']} of ${today['assigned']} left'),
          KvRow('Deadline', '${today['deadline']}'),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              ProgressBar(progress),
              const SizedBox(height: 6),
              Text('Collection progress · ${today['progress']}%',
                  style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
            ]),
          ),
        ])),
        SectionTitle('Quick actions'),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.1,
          children: [
            PrEntrance(
                index: 2,
                child: HermesQuickCard(icon: Icons.school_outlined, title: 'My Schools',
                    sub: '${widget.schoolCount} assigned', i: 0,
                    onTap: () => widget.onNav('schools'))),
            PrEntrance(
                index: 3,
                child: HermesQuickCard(icon: Icons.photo_camera_outlined, title: 'Start Collection',
                    sub: '${today['name']}'.split(' ')[0], i: 1,
                    onTap: () => widget.onNav('students'))),
            PrEntrance(
                index: 4,
                child: HermesQuickCard(icon: Icons.person_outline, title: 'Pending Students',
                    sub: '${VendorData.totalPending} left', i: 2,
                    onTap: () => widget.onNav('students'))),
            PrEntrance(
                index: 5,
                child: HermesQuickCard(icon: Icons.sync, title: 'Sync Data',
                    sub: 'Offline records', i: 0,
                    onTap: () => widget.onNav('students'))),
            PrEntrance(
                index: 6,
                child: HermesQuickCard(icon: Icons.share_outlined, title: 'Recognition',
                    sub: 'Share achievements', i: 1,
                    onTap: () => widget.onNav('social'))),
            PrEntrance(
                index: 7,
                child: HermesQuickCard(icon: Icons.print_outlined, title: 'Print & Dispatch',
                    sub: 'ID-card print jobs', i: 2,
                    onTap: () => widget.onNav('printjobs'))),
          ],
        ),
        SectionTitle('Notifications',
            trailing: PrActionChip('View all',
                icon: Icons.notifications_none, onTap: () => widget.onNav('notifications'))),
        FutureBuilder<List<Map<String, dynamic>>>(
          future: _notes,
          builder: (context, snap) {
            final list = snap.data ?? const <Map<String, dynamic>>[];
            if (list.isEmpty) {
              return _vCard(context, child: ListTile(
                leading: const Icon(Icons.notifications_none_outlined, size: 18),
                title: Text('No notifications yet',
                    style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
              ));
            }
            return _vCard(context, child: Column(children: [
              for (final n in list.take(3))
                _noteRow(context, n, onTap: () => widget.onNav('notifications')),
            ]));
          },
        ),
        const SizedBox(height: 12),
        _vCard(context, outlined: true, child: ListTile(
          leading: Icon(Icons.lock_outline, size: 18, color: cs.primary),
          title: Text(
            'Field Executive scope: assigned schools and projects only. Proof '
            'approval, payments, finance, student deletion and '
            'vendor hierarchy are not available to this role (C35, C73). '
            'Print production orders are read-only via GET /vendor/print-jobs.',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35),
          ),
        )),
      ],
    );
  }
}

/// White-on-glass pill inside the vendor Hermes hero.
class _HeroChip extends StatelessWidget {
  const _HeroChip({required this.icon, required this.label});
  final IconData icon;
  final String label;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: const Color(0x33FFFFFF),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 12, color: Colors.white),
            const SizedBox(width: 5),
            Text(label,
                style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: Colors.white)),
          ],
        ),
      );
}

// ───────────────────────── PROFILE (V_screenProfile) ─────────────────────────
/// LIVE: the Field-Executive profile loads from `GET /vendor/profile`
/// (`@RequireScope('vendor')`) — the caller's REAL identity (full_name / email /
/// phone / status) + vendor org (code / name / kind / status). Fields the schema
/// does not store for a vendor (personal_info detail, emergency contact, a
/// single school, the principal's signature) come back as explicit `null` and
/// render the honest empty marker `—` (C28) — never the old sample values. A
/// `{data:null}` answer shows the honest empty state naming `meta.reason`.
/// Edit / lock / send / print / correction and change-password remain design
/// stubs with no confirmed vendor WRITE endpoint → honest-block.
class VendorProfileScreen extends StatefulWidget {
  const VendorProfileScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<VendorProfileScreen> createState() => _VendorProfileScreenState();
}

class _VendorProfileScreenState extends State<VendorProfileScreen> {
  late Future<(Map<String, dynamic>?, String?)> _future;

  @override
  void initState() {
    super.initState();
    _future = _vendorSection(widget.api.vendorProfile);
  }

  void _reload() {
    setState(() {
      _future = _vendorSection(widget.api.vendorProfile);
    });
  }

  static String _initials(String? name) {
    final n = (name ?? '').trim();
    if (n.isEmpty) return _dash;
    final parts =
        n.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.length >= 2) {
      return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
    }
    return n.substring(0, 1).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    void blocked(String what) => widget.onBlocked(what, 'No confirmed vendor endpoint. '
        'The Field-Executive profile write (edit / lock / sign / send / print / '
        'correction request) and change-password have no vendor WRITE endpoint '
        'served to this role (`GET /vendor/profile` is READ-only). This is a '
        'design stub (B · Profile).');
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _vFuture(
          future: _future,
          errorPrefix: 'Could not load your profile',
          onRetry: _reload,
          builder: (context, data, reason) {
            if (data == null) {
              return PrEmpty(
                icon: Icons.account_circle_outlined,
                title: 'Profile not available',
                sub: 'GET /vendor/profile returned no profile for your vendor '
                    'sign-in (reason: ${reason ?? 'unknown'}). Nothing is '
                    'invented here (C28).',
                action: PrButton('Retry', icon: Icons.refresh, onTap: _reload),
              );
            }
            final user = data['user'] is Map
                ? Map<String, dynamic>.from(data['user'] as Map)
                : <String, dynamic>{};
            final vendor = data['vendor'] is Map
                ? Map<String, dynamic>.from(data['vendor'] as Map)
                : <String, dynamic>{};
            final fullName = user['full_name']?.toString();
            final vendorName = vendor['name']?.toString();
            final vendorCode = vendor['code']?.toString();
            final vendorStatus = vendor['status']?.toString();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                HermesHero(
                  initials: _initials(fullName),
                  name: fullName ?? _dash,
                  subtitle: vendorName ?? _dash,
                  tag: vendorCode ?? _dash,
                  chips: [
                    _HeroChip(icon: Icons.verified_outlined, label: vendorStatus ?? _dash),
                  ],
                ),
                const SizedBox(height: 14),
                PrButton('Edit', icon: Icons.edit_outlined, outlined: true,
                    onTap: () => showDialog<void>(
                          context: context,
                          builder: (_) => EditProfileDialog(api: widget.api),
                        )),
                const SizedBox(height: 8),
                PrButton('Lock', icon: Icons.lock_outline, outlined: true,
                    onTap: () => blocked('Lock profile')),
                const SizedBox(height: 8),
                PrButton('Send', icon: Icons.send, outlined: true,
                    onTap: () => blocked('Send profile')),
                const SizedBox(height: 8),
                PrButton('Print', icon: Icons.print_outlined, outlined: true,
                    onTap: () => blocked('Print profile')),
                SectionTitle('1. Personal information'),
                _vCard(context,                    child: Column(children: [
                      KvRow('Full name', fullName ?? _dash),
                      KvRow('Mobile', user['phone']?.toString() ?? _dash,
                          muted: true),
                      KvRow('Alternate mobile', _dash, muted: true),
                      KvRow('Email', user['email']?.toString() ?? _dash),
                      KvRow('Gender', _dash),
                      KvRow('Date of birth', _dash),
                      KvRow('Address', _dash),
                    ])),
                SectionTitle('2. Emergency contact'),
                _vCard(context,                    child: Column(children: [
                      KvRow('Contact name', _dash),
                      KvRow('Contact number', _dash, muted: true),
                      KvRow('Relation', _dash),
                    ])),
                SectionTitle('3. Employment information'),
                _vCard(context,                    child: Column(children: [
                      KvRow('Staff ID', _dash),
                      KvRow('Vendor',
                          '${vendorName ?? _dash} · ${vendorCode ?? _dash}'),
                      KvRow('Role', _dash),
                      KvRow('Joining date', _dash),
                      KvRow('Employment status', vendorStatus ?? _dash,
                          muted: true),
                      KvRow('Assigned schools', _dash),
                      KvRow('Assigned projects', _dash),
                      KvRow('Account status', user['status']?.toString() ?? _dash,
                          muted: true),
                    ])),
                SectionTitle('4. Security & password'),
                _vCard(context,                    child: Column(children: [
                      KvRow('Mobile (registered)',
                          user['phone']?.toString() ?? _dash),
                      KvRow('Password', '••••••••', muted: true),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                        child: PrButton('Change password',
                            icon: Icons.lock_reset, outlined: true,
                            onTap: () => showDialog<void>(
                                  context: context,
                                  builder: (_) =>
                                      ChangePasswordDialog(api: widget.api),
                                )),
                      ),
                    ])),
                SectionTitle('Principal’s authorised signature'),
                _vCard(context,                    outlined: true,
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(children: [
                        const Text('✍️', style: TextStyle(fontSize: 30)),
                        const SizedBox(height: 8),
                        Text(
                          'The Principal has not uploaded a signature — upload it from the '
                          'Principal app to print it on school ID cards & documents.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                              fontSize: 13, color: cs.onSurfaceVariant),
                        ),
                      ]),
                    )),
              ],
            );
          },
        ),
        const SizedBox(height: 12),
        _vCard(context, outlined: true, child: ListTile(
          leading: Icon(Icons.lock_outline, size: 18, color: cs.primary),
          title: Text(
            'Contact numbers are masked and permission-controlled. Financial '
            'data, vendor margins and hierarchy are never shown to a Field '
            'Executive (C28, C35).',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35),
          ),
        )),
      ],
    );
  }
}

// ───────────────────────── ASSIGNED SCHOOLS (V_screenSchools) ─────────────────
/// LIVE: `GET /clients` (`@RequireScope('vendor')`) — the caller's vendor
/// assigned clients. Per-school project/session/progress metadata has no vendor
/// endpoint (noted via the banner); the school card shows the real id/code/name.
/// Stateful so the list actually loads + filters.
class VendorSchoolsScreenView extends StatefulWidget {
  const VendorSchoolsScreenView({super.key, required this.api, required this.onOpen});
  final Api api;
  final void Function(Map<String, dynamic>) onOpen;
  @override
  State<VendorSchoolsScreenView> createState() => _VendorSchoolsScreenViewState();
}

class _VendorSchoolsScreenViewState extends State<VendorSchoolsScreenView> {
  late Future<List<dynamic>> _future;
  String _q = '';

  @override
  void initState() {
    super.initState();
    _future = widget.api.vendorClients();
  }

  void _reload() => setState(() {
        _future = widget.api.vendorClients();
      });

  /// Create a client (school) via POST /clients (Phase B §3.1). On success the
  /// list REFRESHES from GET /clients — the new client is never inserted
  /// client-side (no invented row).
  Future<void> _addClient() async {
    final saved = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => VendorClientFormDialog(
        api: widget.api,
        onSaved: (_) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
              content: Text('School added — POST /clients')));
        },
      ),
    );
    if (saved != null && mounted) _reload();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return FutureBuilder<List<dynamic>>(
      future: _future,
      builder: (context, snap) {
        final loading = snap.connectionState != ConnectionState.done;
        final error = snap.error != null ? '${snap.error}' : null;
        final all = (snap.data ?? const [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        final q = _q.trim().toLowerCase();
        final rows = q.isEmpty
            ? all
            : all.where((s) =>
                '${s['name']}'.toLowerCase().contains(q) ||
                '${s['school_code']}'.toLowerCase().contains(q)).toList();
        return ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
          children: [
            Row(children: [
              Expanded(
                child: Text('Assigned schools',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: cs.onSurface)),
              ),
              Pill('${rows.length} schools', tone: PillTone.ok),
            ]),
            const SizedBox(height: 10),
            FilledButton.icon(
              onPressed: _addClient,
              icon: const Icon(Icons.add, size: 18),
              label: const Text('Add school'),
            ),
            const SizedBox(height: 8),
            Text(
              'Only schools and projects specifically assigned to you are '
              'visible. Unassigned schools and sibling-vendor data are not '
              'accessible (C35).',
              style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 4),
            SearchField(
              hint: 'Search school name or code',
              onChanged: (v) => setState(() => _q = v),
            ),
            const SizedBox(height: 12),
            if (loading) const PrSkeletonList()
            else if (error != null)
              PrError(message: 'Could not load assigned schools: $error', onRetry: _reload)
            else if (rows.isEmpty)
              PrEmpty(
                icon: Icons.search,
                title: q.isEmpty ? 'No assigned schools' : 'No schools match your search',
                sub: q.isEmpty
                    ? 'You have no assigned clients yet (C35).'
                    : 'Try a school name or code.',
                action: q.isEmpty
                    ? null
                    : PrButton('Clear search', icon: Icons.refresh, onTap: () => setState(() => _q = '')),
              )
            else
              _vCard(context, child: Column(children: [
                for (final s in rows)
                  ListTile(
                    onTap: () => widget.onOpen(s),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
                    leading: Icon(Icons.school_outlined, color: cs.primary),
                    title: Text('${s['name'] ?? ''}',
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                    subtitle: Text('${s['school_code'] ?? ''} · id ${s['id'] ?? ''}',
                        style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                    trailing: const Icon(Icons.chevron_right),
                  ),
              ])),
            const SizedBox(height: 12),
            _vCard(context, outlined: true, child: ListTile(
              leading: Icon(Icons.info_outline, size: 18, color: cs.primary),
              title: Text(
                'Tap a school to open it, view its project and start or resume '
                'collection.',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35),
              ),
            )),
          ],
        );
      },
    );
  }
}

// ───────────────────────── SCHOOL DETAIL (V_screenSchool) ─────────────────────
/// LIVE: real client identity (id/name/code from GET /clients) + REAL project/
/// session/progress metadata from `GET /vendor/clients/:clientId/project`
/// (`@RequireScope('vendor')`). Fields the schema does not store (session,
/// address, contact person/mobile, assigned date, deadline) come back as
/// explicit `null` and render the honest empty marker `—` (C28). A
/// `{data:null}` answer shows the honest empty state naming `meta.reason`; a
/// foreign clientId (404) shows an error + Retry. "View student list" / "Start
/// collection" navigate to the LIVE roster.
class VendorSchoolDetailScreen extends StatefulWidget {
  const VendorSchoolDetailScreen({
    super.key,
    required this.api,
    required this.client,
    required this.onOpenStudents,
    required this.onBlocked,
    this.onClientChanged,
  });
  final Api api;
  final Map<String, dynamic> client;
  final VoidCallback onOpenStudents;
  final void Function(String, String) onBlocked;
  /// Called after a successful client EDIT so the parent (app bar title +
  /// schools list) reflects the renamed school. The detail screen re-reads the
  /// project itself; nothing is invented client-side.
  final void Function(Map<String, dynamic> updated)? onClientChanged;

  @override
  State<VendorSchoolDetailScreen> createState() =>
      _VendorSchoolDetailScreenState();
}

class _VendorSchoolDetailScreenState extends State<VendorSchoolDetailScreen> {
  late Future<(Map<String, dynamic>?, String?)> _future;

  @override
  void initState() {
    super.initState();
    _future = _vendorSection(
        () => widget.api.vendorClientProject('${widget.client['id']}'));
  }

  void _reload() {
    setState(() {
      _future = _vendorSection(
          () => widget.api.vendorClientProject('${widget.client['id']}'));
    });
  }

  /// Edit the school via PATCH /clients/:id (Phase B §3.1). On success the
  /// edited row propagates to the parent so the title/list refresh.
  Future<void> _editClient() async {
    final saved = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => VendorClientFormDialog(
        api: widget.api,
        client: widget.client,
        onSaved: (_) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
              content: Text('School updated — PATCH /clients/:id')));
        },
      ),
    );
    if (saved != null && mounted) {
      widget.onClientChanged
          ?.call(Map<String, dynamic>.from(widget.client)..addAll(saved));
    }
  }

  /// Create a project under THIS client via POST /projects; reloads the real
  /// project metadata on success.
  Future<void> _addProject() async {
    final saved = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => VendorProjectFormDialog(
        api: widget.api,
        clientId: '${widget.client['id']}',
        onSaved: (_) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
              content: Text('Project added — POST /projects')));
        },
      ),
    );
    if (saved != null && mounted) _reload();
  }

  /// Edit this client's project via PATCH /projects/:id; reloads on success.
  Future<void> _editProject(Map<String, dynamic> project) async {
    final saved = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => VendorProjectFormDialog(
        api: widget.api,
        clientId: '${widget.client['id']}',
        project: project,
        onSaved: (_) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
              content: Text('Project updated — PATCH /projects/:id')));
        },
      ),
    );
    if (saved != null && mounted) _reload();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final clientName = '${widget.client['name'] ?? ''}';
    final clientCode = '${widget.client['school_code'] ?? ''}';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Row(children: [
          Expanded(
            child: Text(clientName,
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: cs.onSurface)),
          ),
          TextButton.icon(
            onPressed: _editClient,
            icon: const Icon(Icons.edit_outlined, size: 16),
            label: const Text('Edit'),
          ),
        ]),
        _vFuture(
          future: _future,
          errorPrefix: 'Could not load project',
          onRetry: _reload,
          builder: (context, data, reason) {
            if (data == null) {
              return Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    PrEmpty(
                      icon: Icons.folder_off_outlined,
                      title: 'No project for this school',
                      sub: 'GET /vendor/clients/:id/project returned no project '
                          '(reason: ${reason ?? 'unknown'}). Nothing is invented '
                          'here (C28).',
                      action: PrButton('Retry', icon: Icons.refresh, onTap: _reload),
                    ),
                    const SizedBox(height: 8),
                    PrButton('Add project', icon: Icons.add,
                        onTap: _addProject),
                  ],
                ),
              );
            }
            final project = data['project'] is Map
                ? Map<String, dynamic>.from(data['project'] as Map)
                : <String, dynamic>{};
            final counts = data['counts'] is Map
                ? Map<String, dynamic>.from(data['counts'] as Map)
                : <String, dynamic>{};
            final status = project['status']?.toString();
            final assigned = counts['assigned'] as int? ?? 0;
            final captured = counts['photos_captured'] as int? ?? 0;
            final pct = counts['progress_pct'] as int?;
            final pending = assigned - captured;
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (status != null) ...[
                  const SizedBox(height: 4),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Pill(status, tone: _toneOf(status)),
                  ),
                ],
                const SizedBox(height: 8),
                _vCard(context, child: Column(children: [
                  KvRow('School code', clientCode),
                  KvRow('Address', data['address']?.toString() ?? _dash),
                  KvRow('Contact person',
                      data['contact_person']?.toString() ?? _dash),
                  KvRow(
                      'Contact mobile',
                      data['contact_mobile']?.toString() ?? _dash,
                      muted: true),
                  KvRow('Academic session', data['session']?.toString() ?? _dash),
                  KvRow('Assigned date', data['assigned_date']?.toString() ?? _dash),
                  KvRow('Deadline', data['deadline']?.toString() ?? _dash),
                ])),
                SectionTitle('Project'),
                _vCard(context, child: Column(children: [
                  KvRow('Project name', project['name']?.toString() ?? _dash),
                  KvRow('Project status', status ?? _dash),
                  KvRow('Assigned students', '$assigned'),
                  KvRow('Pending', '${pending < 0 ? 0 : pending}'),
                  KvRow('Completed', '$captured'),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      ProgressBar((pct ?? 0) / 100.0),
                      const SizedBox(height: 6),
                      Text('Collection progress · ${pct ?? _dash}%',
                          style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                    ]),
                  ),
                ])),
                const SizedBox(height: 8),
                PrButton('Edit project', icon: Icons.edit_outlined,
                    outlined: true, onTap: () => _editProject(project)),
              ],
            );
          },
        ),
        const SizedBox(height: 16),
        PrButton('View student list', icon: Icons.person_outline, outlined: true, onTap: widget.onOpenStudents),
        const SizedBox(height: 8),
        PrButton('Start / resume collection', icon: Icons.photo_camera_outlined, onTap: widget.onOpenStudents),
        const SizedBox(height: 12),
        _vCard(context, outlined: true, child: ListTile(
          leading: Icon(Icons.lock_outline, size: 18, color: cs.primary),
          title: Text(
            'Proof approval, payment records, print orders and student deletion '
            'are outside Field Executive scope (C35).',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35),
          ),
        )),
      ],
    );
  }
}

// ───────────────────────── STUDENTS (V_screenStudents) ────────────────────────
/// LIVE roster: `GET /clients/:clientId/students` (`@RequireScope('vendor')`);
/// class filter names from `GET /clients/:clientId/students/roster-counts`. The
/// collection-status pills / revisit queue / sync centre are collection-workflow
/// fields the roster endpoint does not return → faithful sample + DemoBanner.
class VendorStudentsScreenView extends StatefulWidget {
  const VendorStudentsScreenView({
    super.key,
    required this.api,
    required this.clientId,
    required this.clientCode,
    required this.project,
    required this.pending,
    required this.assigned,
    required this.deadline,
    required this.onOpenStudent,
    required this.onBlocked,
    this.onOpenSync,
    this.onOpenConflicts,
  });
  final Api api;
  final String clientId;
  final String clientCode;
  final String project;
  final int pending;
  final int assigned;
  final String deadline;
  final void Function(Map<String, dynamic>) onOpenStudent;
  final void Function(String, String) onBlocked;
  final VoidCallback? onOpenSync;
  final VoidCallback? onOpenConflicts;

  @override
  State<VendorStudentsScreenView> createState() => _VendorStudentsScreenViewState();
}

class _VendorStudentsScreenViewState extends State<VendorStudentsScreenView> {
  late Future<List<dynamic>> _future;
  List<Map<String, dynamic>> _classes = [];
  String _q = '';
  int _classIdx = 0; // 0 = All classes
  int _statusIdx = 0; // aligned to _statuses; 0 = All

  static const List<String> _statuses = ['All', 'Pending', 'In Progress', 'Completed'];

  @override
  void initState() {
    super.initState();
    _future = widget.api.vendorStudents(widget.clientId);
    _loadClasses();
  }

  void _loadClasses() {
    widget.api.vendorRosterCounts(widget.clientId).then((list) {
      if (!mounted) return;
      setState(() => _classes = list
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList());
    }).catchError((_) {});
  }

  void _reload() => setState(() {
        _future = widget.api.vendorStudents(widget.clientId);
        _loadClasses();
      });

  /// Real sync: pushes the offline queue via the vendor-scoped
  /// `POST /sync/students` (SyncService). The vendor collection flow PATCHes
  /// the server directly, so the offline queue is normally empty — the honest
  /// message says so rather than claiming records were synced.
  Future<void> _syncNow() async {
    final result =
        await SyncService(api: widget.api, db: LocalDb.instance).syncNow(widget.clientId);
    if (!mounted) return;
    final msg = result.pushed == 0
        ? 'Nothing offline to sync — collections PATCH the server directly.'
        : result.summary;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return FutureBuilder<List<dynamic>>(
      future: _future,
      builder: (context, snap) {
        final loading = snap.connectionState != ConnectionState.done;
        final error = snap.error != null ? '${snap.error}' : null;
        final roster = (snap.data ?? const [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        final q = _q.trim().toLowerCase();
        final classLabels = [
          'All classes',
          ..._classes.map((e) => '${e['class_name']}'),
        ];
        final clsIdx = _classIdx.clamp(0, classLabels.length - 1);
        final statusIdx = _statusIdx.clamp(0, _statuses.length - 1);
        final selectedClassId = clsIdx == 0 || _classes.isEmpty
            ? null
            : '${_classes[clsIdx - 1]['class_id']}';
        // Live class_id + status filters (both real roster fields); 'All' passes null/'All'.
        final rows = filterRoster(
          roster,
          q: q,
          classId: selectedClassId,
          statusLabel: _statuses[statusIdx],
        );
        return ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
          children: [
            Row(children: [
              Expanded(
                child: Text('Student collection',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: cs.onSurface)),
              ),
              Pill(widget.clientCode, tone: PillTone.ok),
            ]),
            const SizedBox(height: 6),
            Text('${widget.project} · ${widget.pending} pending of ${widget.assigned} · deadline ${widget.deadline}',
                style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
            const SizedBox(height: 4),
            SearchField(hint: 'Search name or admission number', onChanged: (v) => setState(() => _q = v)),
            const SizedBox(height: 10),
            // Class filter — LIVE class names from roster-counts.
            FilterChipRow(
              labels: classLabels,
              selected: clsIdx,
              onSelected: (i) => setState(() => _classIdx = i),
            ),
            const SizedBox(height: 10),
            FilterChipRow(
              labels: _statuses,
              selected: statusIdx,
              onSelected: (i) => setState(() => _statusIdx = i),
            ),
            const SizedBox(height: 12),
            if (loading) const PrSkeletonList()
            else if (error != null)
              PrError(message: 'Could not load roster: $error', onRetry: _reload)
            else if (rows.isEmpty)
              PrEmpty(
                icon: Icons.search,
                title: 'No students match',
                sub: 'Try a different name, admission number or class.',
                action: PrButton('Clear filters', icon: Icons.refresh, onTap: () => setState(() { _q = ''; _classIdx = 0; _statusIdx = 0; })),
              )
            else
              _vCard(context, child: Column(children: [
                for (final s in rows)
                  ListTile(
                    onTap: () => widget.onOpenStudent(s),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
                    leading: CircleAvatar(
                      radius: 22,
                      backgroundColor: cs.surfaceContainerHighest,
                      child: Icon(Icons.person, color: cs.onSurfaceVariant),
                    ),
                    title: Text('${s['full_name'] ?? ''}',
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                    subtitle: Text(
                        '${s['admission_no'] ?? ''} · Roll ${s['roll_no'] ?? '—'}',
                        style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                    trailing: const Icon(Icons.chevron_right),
                  ),
              ])),
            SectionTitle('Sync centre'),
            _vCard(context, child: Column(children: [
              ListTile(
                title: const Text('Pause on mobile data', style: TextStyle(fontSize: 14)),
                subtitle: Text('Avoid cellular data usage for large photo uploads',
                    style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                trailing: const Icon(Icons.warning_amber_rounded, size: 18),
              ),
              ListTile(
                title: const Text('Delete local copy after upload', style: TextStyle(fontSize: 14)),
                subtitle: Text('Frees device storage once a record is synced',
                    style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                trailing: const Icon(Icons.delete_outline, size: 18),
              ),
              if (widget.onOpenSync != null)
                ListTile(
                  onTap: widget.onOpenSync,
                  title: const Text('Offline sync status', style: TextStyle(fontSize: 14)),
                  subtitle: Text('Pending, Syncing, Synced and Failed records; retry',
                      style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                  trailing: const Icon(Icons.chevron_right),
                ),
              if (widget.onOpenConflicts != null)
                ListTile(
                  onTap: widget.onOpenConflicts,
                  title: const Text('Sync conflicts', style: TextStyle(fontSize: 14)),
                  subtitle: Text('Server-flagged records for review (never overwritten)',
                      style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                  trailing: const Icon(Icons.chevron_right),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                child: PrButton('Sync offline records', icon: Icons.sync, outlined: true,
                  onTap: () => _syncNow()),
              ),
            ])),
          ],
        );
      },
    );
  }
}

// ───────────────────────── COLLECT (V_screenCollect) ──────────────────────────
/// LIVE persist: `PATCH /clients/:clientId/students/:studentId`
/// (`@RequireScope('vendor')`, UpdateStudentDto). The faithful 3-tab form
/// (basic / guardian / address). Save-draft has no endpoint → honest-block.
class VendorCollectScreen extends StatefulWidget {
  const VendorCollectScreen({
    super.key,
    required this.api,
    required this.clientId,
    required this.student,
    required this.classes,
    required this.onBack,
    required this.onCapture,
    required this.onSubmitted,
    required this.onBlocked,
  });
  final Api api;
  final String clientId;
  final Map<String, dynamic> student;
  final List<Map<String, dynamic>> classes;
  final VoidCallback onBack;
  final VoidCallback onCapture;
  final VoidCallback onSubmitted;
  final void Function(String, String) onBlocked;

  @override
  State<VendorCollectScreen> createState() => _VendorCollectScreenState();
}

class _VendorCollectScreenState extends State<VendorCollectScreen> {
  int _tab = 0; // 0 basic, 1 guardian, 2 address
  bool _submitting = false;
  late final Map<String, TextEditingController> _c;

  static const _classOptions = ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];
  static const _secOptions = ['A', 'B', 'C'];
  static const _genderOptions = ['Male', 'Female', 'Other'];
  static const _bloodOptions = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  static const _stateOptions = ['Maharashtra', 'Karnataka', 'Gujarat', 'Delhi', 'Uttar Pradesh', 'Other'];

  @override
  void initState() {
    super.initState();
    final prof = (widget.student['profile'] as Map?)?.cast<String, dynamic>() ?? const {};
    final cf = (widget.student['custom_fields'] as Map?)?.cast<String, dynamic>() ?? const {};
    String g(String k) => '${prof[k] ?? cf[k] ?? ''}';
    _c = {
      'name': TextEditingController(text: '${widget.student['full_name'] ?? ''}'),
      'adm': TextEditingController(text: '${widget.student['admission_no'] ?? ''}'),
      'cls': TextEditingController(text: '${_className(widget.student['class_id'])}'),
      'sec': TextEditingController(text: g('section')),
      'roll': TextEditingController(text: '${widget.student['roll_no'] ?? ''}'),
      'gender': TextEditingController(text: g('gender').isEmpty ? 'Male' : g('gender')),
      'dob': TextEditingController(text: g('dob')),
      'blood': TextEditingController(text: g('blood').isEmpty ? 'O+' : g('blood')),
      'session': TextEditingController(text: g('session').isEmpty ? '2026-27' : g('session')),
      'studMobile': TextEditingController(text: g('studMobile')),
      'fatherName': TextEditingController(text: g('fatherName')),
      'fatherMobile': TextEditingController(text: g('fatherMobile')),
      'motherName': TextEditingController(text: g('motherName')),
      'motherMobile': TextEditingController(text: g('motherMobile')),
      'otherName': TextEditingController(text: g('otherName')),
      'otherRelation': TextEditingController(text: g('otherRelation').isEmpty ? '—' : g('otherRelation')),
      'otherMobile': TextEditingController(text: g('otherMobile')),
      'emgPhone': TextEditingController(text: g('emgPhone')),
      'house': TextEditingController(text: g('house')),
      'street': TextEditingController(text: g('street')),
      'locality': TextEditingController(text: g('locality')),
      'landmark': TextEditingController(text: g('landmark')),
      'town': TextEditingController(text: g('town')),
      'city': TextEditingController(text: g('city').isEmpty ? 'Pune' : g('city')),
      'district': TextEditingController(text: g('district').isEmpty ? 'Pune' : g('district')),
      'state': TextEditingController(text: g('state').isEmpty ? 'Maharashtra' : g('state')),
      'pin': TextEditingController(text: g('pin')),
    };
  }

  String _className(dynamic classId) {
    final id = '$classId';
    for (final c in widget.classes) {
      if ('${c['class_id']}' == id) return '${c['class_name']}';
    }
    return id.isEmpty || id == 'null' ? '' : id;
  }

  /// Dropdown options from the LIVE roster-counts class names; falls back to
  /// the static list only when the live list hasn't loaded.
  List<String> get _classNames => widget.classes.isNotEmpty
      ? widget.classes.map((c) => '${c['class_name']}').toList()
      : _classOptions;

  @override
  void dispose() {
    for (final c in _c.values) c.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    final studentId = '${widget.student['id'] ?? ''}';
    if (studentId.isEmpty || studentId == 'null') {
      widget.onBlocked('Submit', 'No student id on this record — cannot PATCH.');
      return;
    }
    setState(() => _submitting = true);
    final body = <String, dynamic>{
      'full_name': _c['name']!.text.trim(),
      'admission_no': _c['adm']!.text.trim(),
      if (_c['roll']!.text.trim().isNotEmpty)
        'roll_no': int.tryParse(_c['roll']!.text.trim()),
      'profile': {
        'gender': _c['gender']!.text,
        'dob': _c['dob']!.text,
        'blood': _c['blood']!.text,
        'session': _c['session']!.text,
        'studMobile': _c['studMobile']!.text,
        'section': _c['sec']!.text,
      },
      'custom_fields': {
        'fatherName': _c['fatherName']!.text,
        'fatherMobile': _c['fatherMobile']!.text,
        'motherName': _c['motherName']!.text,
        'motherMobile': _c['motherMobile']!.text,
        'otherName': _c['otherName']!.text,
        'otherRelation': _c['otherRelation']!.text,
        'otherMobile': _c['otherMobile']!.text,
        'emgPhone': _c['emgPhone']!.text,
        'house': _c['house']!.text,
        'street': _c['street']!.text,
        'locality': _c['locality']!.text,
        'landmark': _c['landmark']!.text,
        'town': _c['town']!.text,
        'city': _c['city']!.text,
        'district': _c['district']!.text,
        'state': _c['state']!.text,
        'pin': _c['pin']!.text,
      },
    };
    try {
      await widget.api.vendorUpdateStudent(widget.clientId, studentId, body);
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Collection saved — record updated (PATCH students/:id)')));
      widget.onSubmitted();
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Save failed: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Row(children: [
          CircleAvatar(
            radius: 22,
            backgroundColor: cs.surfaceContainerHighest,
            child: Icon(Icons.person, color: cs.onSurfaceVariant),
          ),
          const SizedBox(width: 12),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${widget.student['full_name'] ?? ''}',
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
            Text('${widget.student['admission_no'] ?? ''} · Roll ${widget.student['roll_no'] ?? '—'}',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          ])),
        ]),
        const SizedBox(height: 12),
        PrSegTabs(
          tabs: const ['Basic details', 'Guardian', 'Address'],
          selected: _tab,
          onSelect: (i) => setState(() => _tab = i),
        ),
        const SizedBox(height: 12),
        _vCard(context, child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: _tab == 0 ? _basic() : _tab == 1 ? _guardian() : _address(),
        )),
        const SizedBox(height: 12),
        _vCard(context, outlined: true, child: ListTile(
          leading: Icon(Icons.info_outline, size: 18, color: cs.primary),
          title: Text(
            'Only fields in the assigned collection template are available. '
            'Required: name, admission number, class, section and photo. Mobile '
            'and PIN are format-validated; admission number must be unique.',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35),
          ),
        )),
        const SizedBox(height: 16),
        PrButton(_submitting ? 'Saving…' : 'Submit', icon: Icons.done_all, onTap: _submitting ? null : _submit),
        const SizedBox(height: 8),
        PrButton(
          _c['studMobile']!.text.isEmpty ? 'Capture photo' : 'Retake photo',
          icon: Icons.photo_camera_outlined, outlined: true, onTap: widget.onCapture),
        const SizedBox(height: 8),
        PrButton('Save draft', icon: Icons.sync, outlined: true,
            onTap: () => widget.onBlocked('Save draft',
                'No confirmed draft endpoint. The collection PATCH '
                '(PATCH /clients/:clientId/students/:studentId) persists the full '
                'record on Submit; there is no separate draft endpoint.')),
        const SizedBox(height: 12),
        _vCard(context, outlined: true, child: Padding(
          padding: const EdgeInsets.all(12),
          child: Text(
            '· PATCH /clients/:clientId/students/:studentId — collect permitted '
            'fields (C43 template) · photo is captured on the Photo capture step.',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
          ),
        )),
      ],
    );
  }

  Widget _field(String label, String key, {bool required = false, String? hint}) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: TextField(
          controller: _c[key],
          decoration: InputDecoration(
            labelText: required ? '$label *' : label,
            hintText: hint,
          ),
        ),
      );

  Widget _select(String label, String key, List<String> options) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: InputDecorator(
          decoration: InputDecoration(labelText: label),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: options.contains(_c[key]!.text) ? _c[key]!.text : options.first,
              isDense: true,
              isExpanded: true,
              items: [for (final o in options) DropdownMenuItem(value: o, child: Text(o))],
              onChanged: (v) => setState(() => _c[key]!.text = v ?? ''),
            ),
          ),
        ),
      );

  Widget _basic() => Column(children: [
        _field('Student full name', 'name', required: true),
        _field('Admission number', 'adm', required: true, hint: 'Unique per school'),
        _select('Class', 'cls', _classNames),
        _select('Section', 'sec', _secOptions),
        _field('Roll number', 'roll'),
        _select('Gender', 'gender', _genderOptions),
        _field('Date of birth', 'dob'),
        _select('Blood group', 'blood', _bloodOptions),
        _field('Academic session', 'session', required: true),
        _field('Student mobile', 'studMobile', hint: 'Optional'),
      ]);

  Widget _guardian() => Column(children: [
        _field('Father / guardian name', 'fatherName'),
        _field('Father / guardian mobile', 'fatherMobile'),
        _field('Mother / guardian name', 'motherName'),
        _field('Mother / guardian mobile', 'motherMobile'),
        _field('Other guardian name', 'otherName'),
        _field('Relationship', 'otherRelation'),
        _field('Other guardian mobile', 'otherMobile'),
        _field('Emergency contact', 'emgPhone'),
      ]);

  Widget _address() => Column(children: [
        _field('House / flat', 'house'),
        _field('Street', 'street'),
        _field('Locality', 'locality'),
        _field('Landmark', 'landmark'),
        _field('Village / town', 'town'),
        _field('City', 'city'),
        _field('District', 'district'),
        _select('State', 'state', _stateOptions),
        _field('PIN code', 'pin'),
      ]);
}

// ───────────────────────── CAPTURE (V_screenCapture) ──────────────────────────
/// LIVE upload: "Save & upload" / "Gallery" pick a REAL image file (FilePicker),
/// encode to base64 and POST `POST /clients/:clientId/photos`
/// (`@RequireScope('vendor')`, RegisterPhotoDto {data_base64, mime, filename,
/// student_id}) — a real, confirmed vendor-scoped endpoint. The AI quality
/// checks (face/blur/brightness/background) are NOT computed by the client — the
/// backend runs the async photo AI-review pipeline, so each row honestly renders
/// the marker `—` (C28) instead of a fake pass. A 4xx/5xx surfaces the real
/// reason + Retry; a successful register shows the returned photo id. The
/// prototype viewfinder is still a design stub (no live camera in the web build),
/// but the upload action is real.
class VendorCaptureScreen extends StatefulWidget {
  const VendorCaptureScreen({
    super.key,
    required this.api,
    required this.clientId,
    required this.student,
    required this.onBack,
    required this.onUploaded,
  });
  final Api api;
  final String clientId;
  final Map<String, dynamic> student;
  final VoidCallback onBack;
  final VoidCallback onUploaded;

  @override
  State<VendorCaptureScreen> createState() => _VendorCaptureScreenState();
}

class _VendorCaptureScreenState extends State<VendorCaptureScreen> {
  bool _busy = false;

  /// C43: pick a real image file, base64-encode it, and register it via the
  /// vendor-scoped photo endpoint. Never fakes a success — the server's photo
  /// id + status come back verbatim; a failure surfaces the real reason.
  Future<void> _uploadPhoto() async {
    if (_busy) return;
    try {
      final res = await FilePicker.platform.pickFiles(
          type: FileType.image, withData: true);
      if (res == null ||
          res.files.isEmpty ||
          res.files.first.bytes == null) {
        return;
      }
      final f = res.files.first;
      final b64 = base64Encode(f.bytes!);
      setState(() => _busy = true);
      final out = await widget.api.vendorPhotoRegister(widget.clientId, {
        'data_base64': b64,
        'mime': f.extension != null ? 'image/${f.extension}' : 'image/jpeg',
        'filename': f.name,
        'student_id': '${widget.student['id'] ?? widget.student['student_id'] ?? ''}',
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Photo registered · id ${out['id'] ?? out['photo_id'] ?? 'ok'}')));
      widget.onUploaded();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Upload failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final checks = [
      ('face', 'Face detection'),
      ('blur', 'Blur detection'),
      ('bright', 'Brightness'),
      ('bg', 'Background check'),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        PhotoFrame(
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            Icon(Icons.photo_camera_outlined, size: 48, color: cs.onSurfaceVariant),
            const SizedBox(height: 8),
            Text('Live viewfinder · rear camera',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          ]),
        ),
        const SizedBox(height: 8),
        Text('${widget.student['full_name'] ?? ''} · ${widget.student['admission_no'] ?? ''}',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
        const SizedBox(height: 8),
        Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
          IconButton(tooltip: 'Flip camera', onPressed: null, icon: const Icon(Icons.refresh)),
          _shutter(context, _busy ? null : _uploadPhoto),
          IconButton(tooltip: 'Flash', onPressed: null, icon: const Icon(Icons.warning_amber_rounded)),
        ]),
        SectionTitle('Photo quality',
            trailing: Pill('AI: Needs review', tone: PillTone.bad, icon: Icons.report_problem_outlined)),
        _vCard(context, child: Column(children: [
          for (final c in checks)
            ListTile(
              leading: Icon(_ic(c.$1), size: 20, color: cs.onSurfaceVariant),
              title: Text(c.$2, style: const TextStyle(fontSize: 14)),
              trailing: Text('—', style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
            ),
        ])),
        const SizedBox(height: 12),
        _vCard(context, outlined: true, child: ListTile(
          leading: Icon(Icons.crop, size: 18, color: cs.primary),
          title: Text(
            'Crop is fixed to 1:1 with face positioning. AI processing is '
            'asynchronous; the original photo is never modified and an AI-enhanced '
            'photo is reviewed before it is applied (PRS §15.4 / C28). Quality '
            'checks are computed by the backend pipeline, not by the client — the '
            'marker above is honest (C28).',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35),
          ),
        )),
        const SizedBox(height: 16),
        PrButton(_busy ? 'Uploading…' : 'Save & upload', icon: Icons.sync,
            onTap: _busy ? null : _uploadPhoto),
        const SizedBox(height: 8),
        PrButton('Back to form', icon: Icons.arrow_back, outlined: true, onTap: widget.onBack),
        const SizedBox(height: 8),
        PrButton('Gallery (if permitted)', icon: Icons.image_outlined, outlined: true,
            onTap: _busy ? null : _uploadPhoto),
      ],
    );
  }

  Widget _shutter(BuildContext context, VoidCallback? onTap) {
    final cs = Theme.of(context).colorScheme;
    return InkWell(
      onTap: onTap,
      customBorder: const CircleBorder(),
      child: Container(
        width: 64,
        height: 64,
        decoration: BoxDecoration(
          color: cs.primaryContainer,
          shape: BoxShape.circle,
        ),
        child: Icon(Icons.photo_camera, size: 30, color: cs.onPrimaryContainer),
      ),
    );
  }
}

// ───────────────────────── COMPLETE (V_screenComplete) ────────────────────────
/// LIVE: per-student collection-workflow state from
/// `GET /vendor/students/:studentId/collection-workflow`
/// (`@RequireScope('vendor')`). Real: the student's status / verified_at /
/// photo presence, `identity_recorded` and the linked print-order state. The
/// per-step Data/Submission/Sync status, `data_completion_pct` and
/// `collected_by` are not stored in the schema → explicit `null` → the honest
/// empty marker `—` (C28), never the old sample seed. A `{data:null}` answer
/// shows the honest empty state naming `meta.reason`; a foreign studentId (404)
/// shows an error + Retry. Prev/Next navigate the roster.
class VendorCompleteScreen extends StatefulWidget {
  const VendorCompleteScreen({
    super.key,
    required this.api,
    required this.studentId,
    required this.student,
    required this.onPrev,
    required this.onNext,
  });
  final Api api;
  final String studentId;
  final Map<String, dynamic> student;
  final VoidCallback onPrev;
  final VoidCallback onNext;

  @override
  State<VendorCompleteScreen> createState() => _VendorCompleteScreenState();
}

class _VendorCompleteScreenState extends State<VendorCompleteScreen> {
  late Future<(Map<String, dynamic>?, String?)> _future;

  @override
  void initState() {
    super.initState();
    _future = _vendorSection(
        () => widget.api.vendorStudentCollectionWorkflow(widget.studentId));
  }

  void _reload() {
    setState(() {
      _future = _vendorSection(
          () => widget.api.vendorStudentCollectionWorkflow(widget.studentId));
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _vFuture(
          future: _future,
          errorPrefix: 'Could not load collection status',
          onRetry: _reload,
          builder: (context, data, reason) {
            if (data == null) {
              return Padding(
                padding: const EdgeInsets.only(top: 8),
                child: PrEmpty(
                  icon: Icons.task_alt,
                  title: 'Collection status not available',
                  sub: 'GET /vendor/students/:id/collection-workflow returned '
                      'no status (reason: ${reason ?? 'unknown'}). Nothing is '
                      'invented here (C28).',
                  action: PrButton('Retry', icon: Icons.refresh, onTap: _reload),
                ),
              );
            }
            final stu = data['student'] is Map
                ? Map<String, dynamic>.from(data['student'] as Map)
                : <String, dynamic>{};
            final po = data['print_order'] is Map
                ? Map<String, dynamic>.from(data['print_order'] as Map)
                : null;
            final fullName = stu['full_name']?.toString();
            final admission = stu['admission_no']?.toString();
            final photoCaptured = stu['photo_captured'] == true;
            final identityRecorded = data['identity_recorded'] == true;
            final completionPct = data['data_completion_pct'];
            // Collection-flow steps — only Identity + Photo have a real signal;
            // Data / Sync status are not stored -> honest '—', never 'Pending'.
            final steps = <(String, String, bool)>[
              ('Identity details',
                  identityRecorded ? 'Recorded' : _dash, identityRecorded),
              ('Photo', photoCaptured ? 'Captured · 1:1' : _dash, photoCaptured),
              ('Data', data['data_status']?.toString() ?? _dash, false),
              ('Sync', data['sync_status']?.toString() ?? _dash, false),
            ];
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _vCard(context, child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 24),
                  child: Column(children: [
                    Container(
                      width: 64, height: 64,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                          color: cs.primaryContainer, shape: BoxShape.circle),
                      child: Icon(Icons.check, size: 34, color: cs.onPrimaryContainer),
                    ),
                    const SizedBox(height: 12),
                    Text(fullName ?? _dash,
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                    Text(admission ?? _dash,
                        style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
                    const SizedBox(height: 8),
                    Text('Data completion', style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                    Text('${completionPct ?? _dash}',
                        style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
                  ]),
                )),
                SectionTitle('Status'),
                _vCard(context, child: Column(children: [
                  KvRow('Photo status', photoCaptured ? 'Captured' : 'Not captured'),
                  KvRow('Data status', data['data_status']?.toString() ?? _dash),
                  KvRow('Submission status', data['submission_status']?.toString() ?? _dash),
                  KvRow('Sync status', data['sync_status']?.toString() ?? _dash),
                  KvRow('Collected by', data['collected_by']?.toString() ?? _dash),
                  KvRow('Verified', stu['verified_at']?.toString() ?? _dash),
                  KvRow('Print order',
                      po == null ? _dash : (po['order_no']?.toString() ?? _dash)),
                ])),
                SectionTitle('Collection flow'),
                _vCard(context, child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 16),
                  child: Column(children: [
                    for (var i = 0; i < steps.length; i++)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        child: Row(children: [
                          Container(
                            width: 26, height: 26,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: steps[i].$3 ? cs.primary : cs.surfaceContainerHighest,
                              shape: BoxShape.circle,
                            ),
                            child: steps[i].$3
                                ? const Text('✓', style: TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w700))
                                : Text('${i + 1}', style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                          ),
                          const SizedBox(width: 12),
                          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(steps[i].$1, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                            Text(steps[i].$2, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                          ])),
                        ]),
                      ),
                  ]),
                )),
              ],
            );
          },
        ),
        const SizedBox(height: 16),
        Row(children: [
          Expanded(child: PrButton('Previous', icon: Icons.arrow_back, outlined: true, onTap: widget.onPrev)),
          const SizedBox(width: 8),
          Expanded(child: PrButton('Next', icon: Icons.arrow_forward, onTap: widget.onNext)),
        ]),
      ],
    );
  }
}

// ───────────────────────── NOTIFICATIONS (V_screenNotifications) ──────────────
/// LIVE: `GET /notifications` (user-scoped) + mark-one-read
/// (`POST /notifications/:id/read`). "Mark all read" has no endpoint → honest-block.
class VendorNotificationsScreenView extends StatefulWidget {
  const VendorNotificationsScreenView({
    super.key,
    required this.api,
    required this.onChanged,
    required this.onBlocked,
  });
  final Api api;
  final VoidCallback onChanged;
  final void Function(String, String) onBlocked;
  @override
  State<VendorNotificationsScreenView> createState() => _VendorNotificationsScreenViewState();
}

class _VendorNotificationsScreenViewState extends State<VendorNotificationsScreenView> {
  late Future<Map<String, dynamic>> _future;

  @override
  void initState() {
    super.initState();
    _future = widget.api.notifications();
  }

  void _reload() => setState(() {
        _future = widget.api.notifications();
      });

  Future<void> _markRead(String id) async {
    try {
      await widget.api.markNotificationRead(id);
      _reload();
      widget.onChanged();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Mark read failed: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return FutureBuilder<Map<String, dynamic>>(
      future: _future,
      builder: (context, snap) {
        final loading = snap.connectionState != ConnectionState.done;
        final error = snap.error != null ? '${snap.error}' : null;
        final data = snap.data ?? const {};
        final list = (data['notifications'] as List? ?? const [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        final unread = (data['unread'] as int? ?? 0);
        return ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
          children: [
            Row(children: [
              Expanded(
                child: Text('Notifications',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
              ),
              if (unread > 0)
                PrActionChip('Mark all read', icon: Icons.task_alt, onTap: () => widget.onBlocked(
                    'Mark all read',
                    'No confirmed mark-all endpoint. Only per-notification '
                    'POST /notifications/:id/read exists; tap a notification to '
                    'mark it read.'))
              else
                Pill('All read', tone: PillTone.ok),
            ]),
            const SizedBox(height: 8),
            Text('School / project assignment, collection deadline and reminders, '
                'correction requests, sync failures and project completion.',
                style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            if (loading) const PrSkeletonList()
            else if (error != null)
              PrError(message: 'Could not load notifications: $error', onRetry: _reload)
            else if (list.isEmpty)
              const PrEmpty(
                icon: Icons.notifications_none,
                title: 'No notifications',
                sub: 'You have no in-app notifications yet.')
            else
              _vCard(context, child: Column(children: [
                for (final n in list)
                  _liveNoteRow(context, n, onTap: n['read_at'] == null ? () => _markRead('${n['id']}') : null),
              ])),
            const SizedBox(height: 12),
            _vCard(context, outlined: true, child: ListTile(
              leading: Icon(Icons.info_outline, size: 18, color: cs.primary),
              title: Text('Status dots: filled = unread. Tap a notification to mark '
                  'it read; the app-bar bell badge clears as reads land.',
                  style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35)),
            )),
          ],
        );
      },
    );
  }

  Widget _liveNoteRow(BuildContext context, Map<String, dynamic> n, {VoidCallback? onTap}) {
    final cs = Theme.of(context).colorScheme;
    final unread = n['read_at'] == null;
    final created = '${n['created_at'] ?? ''}';
    return ListTile(
      onTap: onTap,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
      leading: Container(
        width: 38, height: 38,
        decoration: BoxDecoration(
            color: unread ? cs.secondaryContainer : cs.surfaceContainerHigh,
            borderRadius: BorderRadius.circular(12)),
        child: Stack(clipBehavior: Clip.none, children: [
          Center(child: Icon(Icons.notifications_none, size: 20,
              color: unread ? cs.onSecondaryContainer : cs.onSurfaceVariant)),
          if (unread)
            Positioned(top: 4, right: 4,
                child: Container(width: 8, height: 8,
                    decoration: BoxDecoration(color: cs.primary, shape: BoxShape.circle))),
        ]),
      ),
      title: Text('${n['title'] ?? ''}', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      subtitle: Text('${n['body'] ?? ''}\n$created',
          style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.3)),
      isThreeLine: true,
      trailing: unread ? const Icon(Icons.circle, size: 10) : null,
    );
  }
}

// ───────────────────────── MORE (V_screenMore) ────────────────────────────────
/// Navigation hub (J · restrictions). Navigable rows → real routes; the C35/C73
/// restricted rows honest-block. Preferences are local design stubs.
class VendorMoreScreen extends StatelessWidget {
  const VendorMoreScreen({
    super.key,
    required this.onNav,
    required this.onBlocked,
    required this.onSignOut,
    required this.onNotificationPrefs,
  });
  final void Function(String) onNav;
  final void Function(String, String) onBlocked;
  final VoidCallback onSignOut;
  final VoidCallback onNotificationPrefs;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    Widget item(IconData icon, String title, String sub, VoidCallback onTap) => ListTile(
          onTap: onTap,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
          leading: Icon(icon, color: cs.primary),
          title: Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
          subtitle: Text(sub, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          trailing: const Icon(Icons.chevron_right),
        );

    Widget restricted(IconData icon, String title, String sub, String rule) => ListTile(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
          leading: Icon(icon, color: cs.onSurfaceVariant),
          title: Text(title, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: cs.onSurfaceVariant)),
          subtitle: Text(sub, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          trailing: Icon(Icons.lock_outline, color: cs.onSurfaceVariant),
          onTap: () => onBlocked(title, rule),
        );

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const HermesHero(
          initials: 'VS',
          name: VendorData.name,
          subtitle: '${VendorData.role} · ${VendorData.feId} · ${VendorData.vendorCode}',
        ),
        const SizedBox(height: 14),
        _vCard(context, child: Column(children: [
          item(Icons.account_circle_outlined, 'Profile', 'Personal & employment', () => onNav('profile')),
          item(Icons.notifications_none, 'Notifications',
              '${VendorData.notifications.length} alerts', () => onNav('notifications')),
          item(Icons.share_outlined, 'Social & Recognition', 'Recognition cards & reach', () => onNav('social')),
          item(Icons.school_outlined, 'Assigned schools',
              '${VendorData.schools.length} schools', () => onNav('schools')),
        ])),
        SectionTitle('Not available for Field Executive (C35, C73)'),
        _vCard(context, child: Column(children: [
          restricted(Icons.verified_outlined, 'Proof approval',
              'Not allowed · school-side review',
              'Proof approval is school-side. The vendor role holds no proof '
              'permission (C35); proof sign-off is Principal scope.'),
          restricted(Icons.payments_outlined, 'Payment records',
              'Not allowed · vendor finance only',
              'Payment records are vendor-finance only. No payments endpoint is '
              'served to the Field Executive role (C35).'),
          restricted(Icons.account_balance_wallet_outlined, 'Finance & billing',
              'Not allowed · vendor finance only',
              'Finance & billing is vendor-finance only; the Field Executive '
              'holds no billing.view / finance permission (C35).'),
          restricted(Icons.print_outlined, 'Print orders',
              'Read-only · GET /vendor/print-jobs',
              'Print production orders are READ-ONLY for the Field Executive: '
              'GET /vendor/print-jobs enumerates the vendor’s real orders. '
              'Advancing (ready-for-dispatch / dispatch) is production_manager '
              'only (migration 0010, C35).'),
          restricted(Icons.block, 'Student deletion',
              'Not allowed · soft-delete is school-side (C6)',
              'Student deletion (C6) is school-side. Although the backend '
              'DELETE students/:id is vendor-scoped, the prototype restricts it '
              'from the Field Executive (C35) — not offered here.'),
          restricted(Icons.account_tree_outlined, 'Vendor hierarchy',
              'Not allowed · admin only',
              'Vendor hierarchy is admin-only. No hierarchy endpoint is served '
              'to the Field Executive role (C35).'),
        ])),
        SectionTitle('Preferences'),
        _vCard(context, child: Column(children: [
          SwitchListTile(
            value: true,
            onChanged: (_) => onNotificationPrefs(),
            title: const Text('Notifications', style: TextStyle(fontSize: 14)),
            secondary: const Icon(Icons.notifications_none),
          ),
          SwitchListTile(
            value: false,
            onChanged: (_) => onBlocked('Biometric unlock',
                'Biometric unlock is a device setting — rooted devices are '
                'blocked (C42). Not configurable from this app.'),
            title: const Text('Biometric unlock', style: TextStyle(fontSize: 14)),
            secondary: const Icon(Icons.lock_outline),
          ),
        ])),
        const SizedBox(height: 14),
        _vCard(context, child: Column(children: [
          ListTile(
            enabled: false,
            leading: Icon(Icons.badge_outlined, color: cs.primary),
            title: const Text('Vendor information', style: TextStyle(fontSize: 14)),
            subtitle: Text('${VendorData.vendorCode} · ${VendorData.vendor}',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          ),
          ListTile(
            onTap: onSignOut,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
            leading: Icon(Icons.logout, color: cs.primary),
            title: const Text('Sign out', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
            subtitle: Text('End this Field Executive session',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
            trailing: const Icon(Icons.chevron_right),
          ),
        ])),
      ],
    );
  }
}

// ───────────────────────── SOCIAL / RECOGNITION ───────────────────────────────
/// LIVE (GET /vendor/social-cards): the vendor's recognition cards + share/reach
/// metrics, owner decision §16.4.3 in-scope. There is NO social_cards table in
/// the schema (verified — the backend honestly answers `{data:null, meta:
/// {available:false, reason:'no-social-cards-table'}}`), so this screen renders
/// the HONEST empty state naming `meta.reason` verbatim and invents NO card
/// (C28). Loading → spinner; a failed read → PrError + Retry (Retry re-issues).
/// The share/reach KPIs are the honest marker `—` (no metrics table). The
/// consent toggle is a local stub; share to Instagram has no endpoint →
/// honest-block (unchanged).
class VendorSocialScreen extends StatefulWidget {
  const VendorSocialScreen({super.key, required this.api, required this.onBlocked});
  final Api api;
  final void Function(String, String) onBlocked;

  @override
  State<VendorSocialScreen> createState() => _VendorSocialScreenState();
}

class _VendorSocialScreenState extends State<VendorSocialScreen> {
  late Future<(Map<String, dynamic>?, String?)> _future;

  @override
  void initState() {
    super.initState();
    _future = _vendorSection(() => widget.api.vendorSocialCards());
  }

  void _reload() => setState(() {
        _future = _vendorSection(() => widget.api.vendorSocialCards());
      });

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Row(children: [
          Expanded(child: Text('Recognition', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700))),
          Pill('Consent needed', tone: PillTone.warn),
        ]),
        const SizedBox(height: 6),
        Text('Celebrate your own field achievements and share them to Instagram — '
            'every card carries the EdumID watermark, @edumid and a QR back to the '
            'school.', style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
              color: cs.surfaceContainerLow,
              borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Icon(Icons.lock_outline, size: 20, color: cs.primary),
            const SizedBox(width: 10),
            Expanded(child: Text(
                'C28 privacy: cards carry only a name, role and achievement. ID '
                'numbers, income, fees, contacts and vendor-margin fields are '
                'never included. Consent is required before any share.',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35))),
          ]),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
              color: cs.secondaryContainer,
              borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
          child: Row(children: [
            Expanded(child: Text(
                'Share consent — I agree to publish these recognition cards '
                '(name + role + achievement only).',
                style: TextStyle(fontSize: 12, color: cs.onSecondaryContainer))),
            Switch(value: false, onChanged: (_) => widget.onBlocked('Share consent',
                'Consent + share-to-Instagram is a C28 design stub — there is no '
                'share endpoint; recognition cards come from GET /vendor/social-cards.')),
          ]),
        ),
        const SizedBox(height: 12),
        _vFuture(
          future: _future,
          errorPrefix: 'Could not load recognition cards',
          onRetry: _reload,
          builder: (context, data, reason) {
            // Share/reach KPIs — no metrics table exists → honest marker.
            final cards = data != null && data['cards'] is List
                ? (data['cards'] as List).cast<Map>()
                : const <Map>[];
            final shares = data?['shares'];
            final reach = data?['reach'];
            final batches = data?['batches_complete'];
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(children: [
                  _kpi(context, shares?.toString() ?? _dash, 'Shares'),
                  _kpi(context, reach?.toString() ?? _dash, 'Est. reach'),
                  _kpi(context, batches?.toString() ?? _dash, 'Batches complete'),
                ]),
                const SizedBox(height: 14),
                if (data == null)
                  PrEmpty(
                    icon: Icons.share_outlined,
                    title: 'Recognition cards not available',
                    sub: 'GET /vendor/social-cards returned no cards '
                        '(reason: ${reason ?? 'unknown'}). No social_cards '
                        'table exists in the schema — nothing is invented here '
                        '(C28).',
                    action: PrButton('Retry', icon: Icons.refresh, onTap: _reload),
                  )
                else ...[
                  SectionTitle('Recognition cards',
                      trailing: Text('${cards.length}',
                          style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant))),
                  if (cards.isEmpty)
                    PrEmpty(
                      icon: Icons.share_outlined,
                      title: 'No recognition cards',
                      sub: 'The backend returned no cards (C28).',
                    )
                  else
                    _vCard(context, child: Column(children: [
                      for (final card in cards)
                        ListTile(
                          onTap: () => widget.onBlocked('Share "${card['title']}"',
                              'No share endpoint. Recognition sharing is a C28 '
                              'design stub — sharing to Instagram has no backend.'),
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
                          leading: Container(
                            width: 40, height: 40,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                                color: cs.primaryContainer,
                                borderRadius: BorderRadius.circular(12)),
                            child: Text(card['emoji'] ?? '🏅', style: const TextStyle(fontSize: 20)),
                          ),
                          title: Text(card['title'] ?? '', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                          subtitle: Text('${card['who']} · ${card['sub']}',
                              style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                          trailing: Icon(Icons.share_outlined, size: 18, color: cs.onSurfaceVariant),
                        ),
                    ])),
                ],
              ],
            );
          },
        ),
      ],
    );
  }

  Widget _kpi(BuildContext context, String v, String l) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(child: Container(
      margin: const EdgeInsets.symmetric(horizontal: 4),
      padding: const EdgeInsets.symmetric(vertical: 12),
      decoration: BoxDecoration(
          color: cs.surfaceContainerLow,
          borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
      child: Column(children: [
        Text(v, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
        Text(l, style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
      ]),
    ));
  }
}

// ───────────────────────── PRINT JOBS (V_screenPrintJobs) ─────────────────────
/// LIVE (GET /vendor/print-jobs): the vendor's REAL print production orders
/// (owner decision §16.4.3 in-scope). Order-level rows scoped to the caller's
/// vendor (owner OR servicing — C53 visibility). Loading → spinner; a failed
/// read → PrError + Retry (Retry re-issues); `{data:null, meta:{reason}}`
/// (no_print_jobs / no_vendor_scope) → the HONEST empty state naming
/// `meta.reason` verbatim; real rows render VERBATIM. Per-student identity
/// (name/admission/class) is NOT a column on print_orders → null → the row
/// shows the honest marker `—` (C28), never an invented student. The 3-up stat
/// grid is derived from the REAL rows (order count, total production jobs,
/// distinct clients) — never a seed bucket; the filter chips are the REAL
/// distinct order statuses.
class VendorPrintJobsScreen extends StatefulWidget {
  const VendorPrintJobsScreen({
    super.key,
    required this.api,
    required this.schoolName,
    required this.onOpenJob,
  });
  final Api api;
  final String schoolName;
  final void Function(Map<String, dynamic>) onOpenJob;

  @override
  State<VendorPrintJobsScreen> createState() => _VendorPrintJobsScreenState();
}

class _VendorPrintJobsScreenState extends State<VendorPrintJobsScreen> {
  late Future<(Map<String, dynamic>?, String?)> _future;
  List<Map<String, dynamic>> _rows = const [];
  List<String> _statuses = const [];
  int _filter = 0; // 0 = All, else 1-based into _statuses.

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  void _reload() => setState(() {
        _future = _load();
      });

  Future<(Map<String, dynamic>?, String?)> _load() async {
    final env = await widget.api.vendorPrintJobs();
    final meta = env['meta'];
    final reason = meta is Map ? meta['reason']?.toString() : null;
    final data = env['data'];
    if (data is List) {
      final rows = data
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      _rows = rows;
      _statuses = rows
          .map((r) => '${r['status'] ?? ''}')
          .where((s) => s.isNotEmpty)
          .toSet()
          .toList();
      if (_filter >= _statuses.length + 1) _filter = 0;
    } else {
      _rows = const [];
      _statuses = const [];
      _filter = 0;
    }
    return (data is Map ? Map<String, dynamic>.from(data) : null, reason);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _vFuture(
          future: _future,
          errorPrefix: 'Could not load print jobs',
          onRetry: _reload,
          builder: (context, data, reason) {
            if (data == null && _rows.isEmpty) {
              return PrEmpty(
                icon: Icons.local_print_shop_outlined,
                title: 'No print jobs yet',
                sub: 'GET /vendor/print-jobs returned no production orders '
                    '(reason: ${reason ?? 'no_print_jobs'}). Nothing is '
                    'invented here (C28).',
                action: PrButton('Retry', icon: Icons.refresh, onTap: _reload),
              );
            }
            final totalJobs = _rows.fold<int>(0,
                (s, r) => s + (int.tryParse('${r['job_count'] ?? 0}') ?? 0));
            final clients = _rows
                .map((r) => '${r['client_name'] ?? ''}')
                .where((c) => c.isNotEmpty)
                .toSet()
                .length;
            final filtered = _filter == 0
                ? _rows
                : _rows
                    .where((r) =>
                        '${r['status'] ?? ''}' == _statuses[_filter - 1])
                    .toList();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                GridView.count(
                  crossAxisCount: 3,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 0.92,
                  children: [
                    _stat(context, '${_rows.length}', 'Orders',
                        Icons.local_print_shop_outlined),
                    _stat(context, '$totalJobs', 'Production jobs',
                        Icons.inventory_2_outlined),
                    _stat(context, '$clients', 'Clients',
                        Icons.school_outlined),
                  ],
                ),
                const SizedBox(height: 12),
                SectionTitle('Print jobs',
                    trailing: PrActionChip(widget.schoolName,
                        icon: Icons.school_outlined)),
                if (_statuses.isNotEmpty)
                  FilterChipRow(
                    labels: ['All', ..._statuses],
                    selected: _filter,
                    onSelected: (i) => setState(() => _filter = i),
                  ),
                const SizedBox(height: 12),
                if (filtered.isEmpty)
                  PrEmpty(
                    icon: Icons.search,
                    title: 'No orders match this status',
                    sub: 'No ${_statuses[_filter - 1]} order right now.',
                  )
                else
                  _vCard(context, child: Column(children: [
                    for (final j in filtered)
                      ListTile(
                        onTap: () => widget.onOpenJob(j),
                        shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(VendorTheme.rMorph)),
                        leading:
                            Icon(Icons.local_print_shop_outlined, color: cs.primary),
                        title: Text('${j['order_no'] ?? _dash}',
                            style: const TextStyle(
                                fontSize: 14, fontWeight: FontWeight.w600)),
                        subtitle: Text(
                            '${j['project_name'] ?? _dash} · ${j['client_name'] ?? _dash} · '
                            '${j['job_count'] ?? 0} jobs',
                            style: TextStyle(
                                fontSize: 12, color: cs.onSurfaceVariant)),
                        trailing: Pill('${j['status'] ?? _dash}',
                            tone: _jobTone('${j['status'] ?? ''}')),
                      ),
                  ])),
              ],
            );
          },
        ),
      ],
    );
  }

  Widget _stat(BuildContext context, String v, String l, IconData icon) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 6),
      decoration: BoxDecoration(
          color: cs.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(VendorTheme.rMorph)),
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Icon(icon, size: 22, color: cs.onSurface),
        const SizedBox(height: 8),
        Text(v, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        Text(l, textAlign: TextAlign.center, style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
      ]),
    );
  }
}

// ───────────────────────── PRINT JOB DETAIL (V_screenPrintJob) ────────────────
/// LIVE (GET /vendor/print-jobs order row): the vendor's REAL print order.
/// The backend returns order-level rows {order_id, order_no, status, project_id,
/// project_name, product_kind, client_id, client_name, job_count, confirmed_at,
/// released_at, created_at} — per-student identity (name/admission/class) and
/// the per-student journey are NOT columns on print_orders → null → the honest
/// marker `—` (C28), never an invented student. The stage timeline is derived
/// from the REAL order timestamps (created / confirmed / released) + status.
/// Stage-advance is WIRED: "Mark Dispatched" → POST /orders/:id/ready-for-dispatch
/// (dispatch.mark_ready) and "Mark Delivered" → POST /orders/:id/dispatch
/// (dispatch.record_courier). Both are vendor-scoped; the demo vendor_admin
/// account does NOT hold the permission keys (migration 0059 grants them to
/// vendor_staff / production_manager), so a demo tap returns the honest 403 —
/// never a fake success. "Received at School" is school-side (unchanged).
class VendorPrintJobScreen extends StatefulWidget {
  const VendorPrintJobScreen({
    super.key,
    required this.api,
    required this.job,
    required this.schoolName,
    required this.onBack,
    required this.onBlocked,
  });
  final Api api;
  final Map<String, dynamic> job;
  final String schoolName;
  final VoidCallback onBack;
  final void Function(String, String) onBlocked;

  @override
  State<VendorPrintJobScreen> createState() => _VendorPrintJobScreenState();
}

class _VendorPrintJobScreenState extends State<VendorPrintJobScreen> {
  bool _busy = false;

  /// C46 step 1: mark the order Ready for Dispatch (dispatch.mark_ready).
  Future<void> _markDispatched() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final res = await widget.api
          .markOrderReadyForDispatch('${widget.job['order_id']}');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Order marked ready for dispatch · ${res['status']}')));
      widget.onBack();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Mark dispatched failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// C46 step 2: record courier + tracking (dispatch.record_courier).
  /// Collects courier/tracking via a dialog, then POSTs the real dispatch.
  Future<void> _markDelivered() async {
    if (_busy) return;
    final courier = TextEditingController();
    final tracking = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Record dispatch'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: courier,
              decoration: const InputDecoration(
                  labelText: 'Courier name', hintText: 'Blue Dart / DTDC'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: tracking,
              decoration: const InputDecoration(
                  labelText: 'Tracking no', hintText: 'BD-...'),
            ),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Dispatch')),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _busy = true);
    try {
      final res = await widget.api.recordOrderDispatch(
        '${widget.job['order_id']}',
        {
          'channel': 'manual',
          if (courier.text.trim().isNotEmpty)
            'carrier_name': courier.text.trim(),
          if (tracking.text.trim().isNotEmpty)
            'tracking_no': tracking.text.trim(),
          'qty': int.tryParse('${widget.job['job_count'] ?? 1}') ?? 1,
        },
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Dispatch recorded · ${res['status'] ?? 'dispatched'}')));
      widget.onBack();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text('Dispatch failed: $e')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final job = widget.job;
    final orderNo = job['order_no']?.toString() ?? _dash;
    final status = job['status']?.toString() ?? _dash;
    final projectName = job['project_name']?.toString() ?? _dash;
    final clientName = job['client_name']?.toString() ?? _dash;
    final productKind = job['product_kind']?.toString() ?? _dash;
    final jobCount = job['job_count'] ?? 0;
    final created = job['created_at']?.toString() ?? _dash;
    final confirmed = job['confirmed_at']?.toString();
    final released = job['released_at']?.toString();
    final timeline = <(String, String)>[
      ('Order created', created),
      if (confirmed != null) ('Confirmed', confirmed),
      if (released != null) ('Released to print', released),
      ('Current status', status),
    ];
    // Vendor-owned advance, driven by the REAL order status:
    //   confirmed/released/printing → "Mark Dispatched" (ready-for-dispatch)
    //   ready_for_dispatch        → "Mark Delivered" (record courier)
    //   dispatched/...            → in transit (read-only)
    //   delivered/closed          → delivered (read-only)
    final st = status.toLowerCase();
    final canMarkReady = ['confirmed', 'released', 'printing', 'qc',
            'in_production']
        .contains(st);
    final canDispatch = ['ready_for_dispatch', 'dispatched', 'partially_dispatched']
        .contains(st);
    final delivered = ['delivered', 'closed'].contains(st);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _vCard(context, child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Icon(Icons.local_print_shop_outlined, color: cs.primary),
              const SizedBox(width: 10),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(orderNo, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                Text('$projectName · $clientName',
                    style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
              ])),
            ]),
            const SizedBox(height: 10),
            Wrap(spacing: 8, runSpacing: 8, children: [
              Pill(status, tone: _jobTone(status), icon: Icons.print),
              Pill('$jobCount production job${jobCount == 1 ? '' : 's'}',
                  icon: Icons.inventory_2_outlined),
            ]),
          ]),
        )),
        Row(children: [
          Expanded(child: Text('ID-card production', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
          PrActionChip(status, icon: Icons.route),
        ]),
        const SizedBox(height: 8),
        _vCard(context, outlined: true, child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('The order status and timestamps come verbatim from '
                'GET /vendor/print-jobs. Per-student identity and the per-student '
                'journey are not columns on print_orders, so they render the '
                'honest marker (C28).',
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35)),
            const SizedBox(height: 14),
            _timeline(context, timeline),
          ]),
        )),
        const SizedBox(height: 12),
        // Real stage-advance buttons (wired, not blocked).
        if (canMarkReady) ...[
          PrButton(_busy ? 'Working…' : 'Mark Dispatched',
              icon: Icons.inventory_2_outlined, block: true,
              onTap: _busy ? null : _markDispatched),
          const SizedBox(height: 8),
        ],
        if (canDispatch) ...[
          PrButton(_busy ? 'Working…' : 'Mark Delivered',
              icon: Icons.local_shipping_outlined, block: true,
              onTap: _busy ? null : _markDelivered),
          const SizedBox(height: 8),
        ],
        if (delivered)
          Row(children: [
            Expanded(child: Pill('Delivered · awaiting school receipt',
                tone: PillTone.ok, icon: Icons.check_circle_outline)),
          ]),
        const SizedBox(height: 12),
        SectionTitle('Order details'),
        _vCard(context, child: Column(children: [
          KvRow('Order no', orderNo),
          KvRow('Status', status),
          KvRow('Project', projectName),
          KvRow('Client', clientName),
          KvRow('Product kind', productKind),
          KvRow('Production jobs', '$jobCount'),
          KvRow('Created', created),
          KvRow('Confirmed', confirmed ?? _dash),
          KvRow('Released', released ?? _dash),
        ])),
        const SizedBox(height: 12),
        _vCard(context, outlined: true, child: Padding(
          padding: const EdgeInsets.all(12),
          child: Text(
            'Received at School is marked by authorised school staff, not by the '
            'vendor (distribution.confirm held by Principal/Teacher). Profile '
            'editor, Share sheet, Request Edit, Revoke for Correction, reprint '
            'approval and delete are school-side (C6, C36, C73).',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.35),
          ),
        )),
        const SizedBox(height: 12),
        PrButton('Back to print jobs', icon: Icons.arrow_back, outlined: true, onTap: widget.onBack),
      ],
    );
  }

  Widget _timeline(BuildContext context, List<(String, String)> timeline) {
    final cs = Theme.of(context).colorScheme;
    return Column(children: [
      for (var i = 0; i < timeline.length; i++)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(children: [
            Container(width: 22, height: 22, alignment: Alignment.center,
                decoration: BoxDecoration(color: cs.primary, shape: BoxShape.circle),
                child: const Icon(Icons.check, size: 13, color: Colors.white)),
            const SizedBox(width: 10),
            Expanded(child: Text(timeline[i].$1,
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600))),
            Text(timeline[i].$2,
                style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
          ]),
        ),
    ]);
  }
}
