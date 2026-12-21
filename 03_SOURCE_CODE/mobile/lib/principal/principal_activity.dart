import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// Faithful port of the prototype's **App Activity** screen
/// (`PR_screenActivity`, C59/C61 audit view).
///
/// The prototype:
///   KPIs (Events 7d · Sign-ins · Access changes) + a "Staff in-app usage
///   (last 7 days)" block + 7 filter chips (All / Sign-in / Sign-out / Access
///   changes / Approvals / Orders / Data views) + a filterable audit event list
///   (tinted icon per kind) + the C59/C61 audit-retention banner.
///
/// LIVE (principal BW1): `GET /school/activity` — the school-scoped audit read
/// (`audit_events` filtered to the caller's campuses; platform `GET /audit` stays
/// Owner-only). Rows are `{id, action, target, tenant, actor:{id,name,email,
/// role}, meta, at}` and `meta.stats` gives the real counters, so the KPIs are
/// server numbers and the list is real events — the prototype's
/// `PR_AAA_EVENTS` sample array is NOT used. The usage block's `Time on app`
/// stays `—` (no per-staff usage read exists) with an honest note, while the
/// other three tiles are REAL counts over the loaded audit rows.
class ActivityScreen extends StatefulWidget {
  const ActivityScreen({super.key, required this.api});
  final Api api;

  @override
  State<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends State<ActivityScreen> {
  /// prototype `PR_AAA_A_FILTERS`
  static const _filters = <({String id, String label})>[
    (id: 'all', label: 'All'),
    (id: 'login', label: 'Sign-in'),
    (id: 'logout', label: 'Sign-out'),
    (id: 'restrict', label: 'Access changes'),
    (id: 'approve', label: 'Approvals'),
    (id: 'order', label: 'Orders'),
    (id: 'view', label: 'Data views'),
  ];

  String _filter = 'all';
  List<Map<String, dynamic>> _rows = const [];
  Map<String, dynamic> _stats = const {};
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
      final env = await widget.api.schoolActivity(limit: 100);
      final data = env['data'];
      final meta = env['meta'];
      if (!mounted) return;
      setState(() {
        _rows = [
          for (final r in (data is List ? data : const []))
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _stats = (meta is Map && meta['stats'] is Map)
            ? Map<String, dynamic>.from(meta['stats'] as Map)
            : const {};
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the activity trail (GET /school/activity). '
            'Server said: ${e.toString().replaceFirst('Exception: ', '')}';
      });
    }
  }

  static String _kind(String action) {
    final a = action.toLowerCase();
    if (a.contains('signin') || a.contains('login') || a.contains('sign_in')) {
      return 'login';
    }
    if (a.contains('signout') || a.contains('logout') || a.contains('sign_out')) {
      return 'logout';
    }
    if (a.contains('access') || a.contains('permission') || a.contains('role') ||
        a.contains('restrict')) {
      return 'restrict';
    }
    if (a.contains('approve') || a.contains('reject') || a.contains('decision') ||
        a.contains('verified')) {
      return 'approve';
    }
    if (a.contains('order') || a.contains('request') || a.contains('quote') ||
        a.contains('shipment') || a.contains('print')) {
      return 'order';
    }
    if (a.contains('view') || a.contains('read') || a.contains('export')) {
      return 'view';
    }
    return 'other';
  }

  List<Map<String, dynamic>> get _visible => _filter == 'all'
      ? _rows
      : _rows.where((r) => _kind('${r['action'] ?? ''}') == _filter).toList();

  static IconData _iconFor(String kind) {
    switch (kind) {
      case 'login':
        return Icons.login;
      case 'logout':
        return Icons.logout;
      case 'restrict':
        return Icons.admin_panel_settings_outlined;
      case 'approve':
        return Icons.task_alt;
      case 'order':
        return Icons.receipt_long_outlined;
      case 'view':
        return Icons.visibility_outlined;
      default:
        return Icons.bolt_outlined;
    }
  }

  static String _num(Object? v) => v is num ? '${v.toInt()}' : '—';

  static String _when(Object? iso) {
    final d = DateTime.tryParse('${iso ?? ''}')?.toLocal();
    if (d == null) return '—';
    const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    final hh = d.hour % 12 == 0 ? 12 : d.hour % 12;
    final ap = d.hour >= 12 ? 'PM' : 'AM';
    return '${d.day} ${m[d.month - 1]} · $hh:${d.minute.toString().padLeft(2, '0')} $ap';
  }

  /// `client_order_request.created` → `Order request created`;
  /// `attendance_alerts.updated` → `Attendance alerts updated`.
  static String _human(String action) {
    final parts = action.split('.');
    var entity = parts.isEmpty ? action : parts.first;
    if (entity.startsWith('client_')) entity = entity.substring('client_'.length);
    final verb = parts.length > 1 ? parts.sublist(1).join(' ') : '';
    final e = entity.replaceAll('_', ' ').trim();
    final v = verb.replaceAll('_', ' ').trim();
    final title = v.isEmpty ? e : '$e $v';
    if (title.isEmpty) return action;
    return title[0].toUpperCase() + title.substring(1);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        Row(children: [
          Expanded(child: KpiTile(number: _num(_stats['events']), label: 'Events')), 
          const SizedBox(width: 10),
          Expanded(child: KpiTile(number: _num(_stats['sign_ins']), label: 'Sign-ins')),
          const SizedBox(width: 10),
          Expanded(
              child: KpiTile(
                  number: _num(_stats['access_changes']), label: 'Access changes')),
        ]),

        const SizedBox(height: 20),

        // Staff in-app usage block — no per-staff usage read exists.
        SectionCard(
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Text('Staff in-app usage',
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                ),
                Text(_rows.isEmpty ? 'Last 7 days' : 'Last ${_rows.length} events',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              ],
            ),
            const SizedBox(height: 12),
            // `Time on app` is genuinely not tracked by any backend read, so it
            // stays `—`. The other three are REAL counts over the audit rows
            // loaded below (`GET /school/activity`) — never a guessed number.
            Row(children: [
              _usageMetric(cs, '—', 'Time on app'),
              _usageMetric(
                  cs,
                  _countEvents((a) =>
                      a.contains('create') || a.contains('add') || a.contains('new')),
                  'New records'),
              _usageMetric(
                  cs,
                  _countEvents((a) =>
                      a.contains('update') || a.contains('edit') || a.contains('patch')),
                  'Edited'),
              _usageMetric(cs, _countEvents((a) => a.contains('print')),
                  'Sent to print'),
            ]),
            const SizedBox(height: 14),
            Text(
              'Time on app is not tracked (no per-staff usage read exists). '
              'New / edited / sent-to-print counts are real: they are counted '
              'from the audit events loaded below.',
              style: TextStyle(fontSize: M3Type.small, color: cs.outline),
            ),
          ],
        ),

        const SizedBox(height: 18),

        // Filter chips (prototype set)
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final f in _filters)
              _filterChip(cs, f.label, _filter == f.id,
                  () => setState(() => _filter = f.id)),
          ],
        ),

        const SizedBox(height: 12),

        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (_visible.isEmpty)
          PrEmpty(
            icon: Icons.timeline_outlined,
            title: 'No activity yet',
            sub: _filter == 'all'
                ? 'GET /school/activity returned 0 events for this campus. '
                    'Sign-in, approvals, access changes and orders appear here as '
                    'they happen.'
                : 'No ${_filters.firstWhere((f) => f.id == _filter).label} '
                    'events on this campus yet.',
            action: PrButton('Refresh', icon: Icons.refresh, outlined: true, small: true, onTap: _load),
          )
        else
          for (final r in _visible) _eventRow(cs, r),

        const SizedBox(height: 14),

        // C59/C61 audit banner
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHigh,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.info_outline, color: cs.primary, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  'C59 · C61: Sign-in, sign-out, access changes, approvals and '
                  'order actions are audited with actor, role, timestamp and '
                  'device. Audit records are retained and cannot be edited.',
                  style: TextStyle(
                      fontSize: M3Type.small, color: cs.onSurfaceVariant),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _eventRow(ColorScheme cs, Map<String, dynamic> r) {
    final action = '${r['action'] ?? '—'}';
    final kind = _kind(action);
    final actor = (r['actor'] is Map)
        ? Map<String, dynamic>.from(r['actor'] as Map)
        : <String, dynamic>{};
    final who = '${actor['name'] ?? actor['email'] ?? '—'}';
    final role = '${actor['role'] ?? ''}';
    final target = '${r['target'] ?? ''}'.trim();
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: cs.primaryContainer,
            ),
            child: Icon(_iconFor(kind), size: 18, color: cs.onPrimaryContainer),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_human(action),
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                const SizedBox(height: 2),
                Text(
                  '$who${role.isEmpty ? '' : ' · $role'}'
                  '${target.isEmpty ? '' : '\n$target'}',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text(_when(r['at']),
              style: TextStyle(fontSize: M3Type.tiny, color: cs.outline)),
        ],
      ),
    );
  }

  /// REAL counters derived from the audit rows actually loaded (never a guessed
  /// number): `—` while loading / failed / when the server returned no rows.
  String _countEvents(bool Function(String action) match) {
    if (_loading || _error != null || _rows.isEmpty) return '—';
    return '${_rows.where((r) => match('${r['action'] ?? ''}'.toLowerCase())).length}';
  }

  Widget _usageMetric(ColorScheme cs, String n, String label) => Expanded(
        child: Column(
          children: [
            Text(n,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            const SizedBox(height: 2),
            Text(label,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: 10.5, color: cs.onSurfaceVariant)),
          ],
        ),
      );

  Widget _filterChip(ColorScheme cs, String label, bool selected,
          VoidCallback onTap) =>
      M3Pressable(
        pressedScale: 0.97,
        radius: 999,
        child: Material(
          color: selected ? cs.primary : cs.surfaceContainerHigh,
          shape: const StadiumBorder(),
          child: InkWell(
            onTap: onTap,
            customBorder: const StadiumBorder(),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              child: Text(label,
                  style: TextStyle(
                      fontSize: M3Type.small,
                      fontWeight: FontWeight.w500,
                      color: selected ? cs.onPrimary : cs.onSurfaceVariant)),
            ),
          ),
        ),
      );
}
