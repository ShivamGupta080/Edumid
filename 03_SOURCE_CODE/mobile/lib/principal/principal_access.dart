import 'package:flutter/material.dart';

import '../api.dart';
import '../auth_screens.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// USER ACCESS (access · C61/C62/C66/C88/C89): RBAC / ABAC control centre — 3
/// KPIs + four tabs (Users / RBAC / ABAC / Custom) + the C66/C62, C88/C89 and
/// C23 guard-rail banners.
///
/// The USERS tab is LIVE: it loads each campus user's access state from
/// GET /school/access and lets a campus Principal restrict / deactivate /
/// force-sign-out / activate a user (POST /school/access/:userId/…) — every
/// action is server-enforced and audited (C37) and revokes sessions (C61).
///
/// The RBAC / ABAC tabs remain an honest design preview: per-user access-state
/// is live, but editing the RBAC/ABAC POLICY itself needs a platform-scope
/// admin module that is not built, so those toggles stay read-only blocked.
class AccessScreen extends StatefulWidget {
  const AccessScreen({super.key, required this.api});
  final Api api;
  @override
  State<AccessScreen> createState() => _AccessScreenState();
}

class _AccessScreenState extends State<AccessScreen> {
  int _tab = 0;
  String _query = '';
  String _filter = 'all';

  // ── Live access-state rows (GET /school/access) ──────────────────────────
  List<Map<String, Object>> _users = [];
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
      final rows = await widget.api.listAccess();
      if (!mounted) return;
      setState(() {
        _users = [
          for (final u in rows)
            if (u is Map) _rowFrom(Map<String, dynamic>.from(u)),
        ];
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load access states.';
        _loading = false;
      });
    }
  }

  /// Map a backend access-state row {user_id, full_name, email, role_key,
  /// status, active_sessions} onto the row model the UI renders.
  Map<String, Object> _rowFrom(Map<String, dynamic> u) {
    final uid = '${u['user_id'] ?? ''}';
    final status = _statusLabel('${u['status'] ?? 'active'}');
    return {
      'uid': uid,
      'name': '${u['full_name'] ?? ''}',
      'email': '${u['email'] ?? ''}',
      'role_key': '${u['role_key'] ?? ''}',
      'role': _roleLabel('${u['role_key'] ?? ''}'),
      'empID': uid,
      'status': status,
      'sessions': int.tryParse('${u['active_sessions'] ?? 0}') ?? 0,
      'device': '—',
    };
  }

  /// The backend stores status lowercase; the UI (filters / KPIs / pill) uses
  /// the capitalised form.
  static String _statusLabel(String s) {
    switch (s.toLowerCase()) {
      case 'active':
        return 'Active';
      case 'restricted':
        return 'Restricted';
      case 'deactivated':
        return 'Deactivated';
    }
    return s.isEmpty ? 'Active' : s[0].toUpperCase() + s.substring(1);
  }

  /// Human label for a backend role_key.
  static String _roleLabel(String key) {
    const map = {
      'teacher': 'Teacher',
      'staff': 'Staff',
      'coordinator': 'School Coordinator',
      'viceprincipal': 'Vice Principal',
      'principal': 'Principal',
      'school_admin': 'Principal',
      'super_principal': 'Super Principal',
      'admin': 'Admin',
      'owner': 'Owner',
      'accountant': 'Accountant',
      'driver': 'Driver',
    };
    return map[key] ?? key;
  }

  static const _tabs = [
    ('users', 'Users', Icons.manage_accounts_outlined),
    ('rbac', 'RBAC', Icons.account_tree_outlined),
    ('abac', 'ABAC', Icons.tune_outlined),
    ('custom', 'Custom', Icons.badge_outlined),
  ];

  // ── PR_RBAC_ROLES / PERMS ────────────────────────────────────────────────
  static const _roleKeys = ['teacher', 'staff', 'coordinator', 'viceprincipal', 'principal'];
  static const _roleLabels = {
    'teacher': 'Teacher', 'staff': 'Staff', 'coordinator': 'School Coordinator',
    'viceprincipal': 'Vice Principal', 'principal': 'Principal',
  };
  static const _roleIcons = {
    'teacher': Icons.school_outlined, 'staff': Icons.badge_outlined,
    'coordinator': Icons.manage_accounts_outlined,
    'viceprincipal': Icons.supervisor_account_outlined, 'principal': Icons.shield_outlined,
  };

  static const _perms = [
    ('roster_view', Icons.groups_outlined, 'View roster', 'Assigned scope (C28)', ['staff', 'coordinator', 'viceprincipal', 'principal']),
    ('roster_edit', Icons.edit_outlined, 'Edit student fields', 'Authorized fields', ['viceprincipal', 'principal']),
    ('att_mark', Icons.today_outlined, 'Mark attendance', 'Own classes (C16)', ['teacher']),
    ('att_override', Icons.event_available_outlined, 'Override attendance', 'Audited (C16)', ['viceprincipal', 'principal']),
    ('proof_approve', Icons.fact_check_outlined, 'Approve proofs', 'C36', ['coordinator', 'viceprincipal', 'principal']),
    ('order_place', Icons.local_shipping_outlined, 'Place orders', 'School products', ['staff', 'principal']),
    ('complaint_tri', Icons.report_outlined, 'Triage complaints', 'C37 / C44', ['viceprincipal', 'principal']),
    ('soft_delete', Icons.delete_outline, 'Soft-delete student', 'Photo erased (C6)', ['principal']),
    ('perm_delete', Icons.block_outlined, 'Permanent delete', 'Super Admin only', <String>[]),
    ('manage_users', Icons.manage_accounts_outlined, 'Manage users', 'Restrict / sign-out', ['principal']),
    ('reports', Icons.bar_chart_outlined, 'View reports', 'Reporting (K)', ['viceprincipal', 'principal']),
    ('rbac_edit', Icons.security_outlined, 'Edit RBAC / ABAC', 'Access policy', ['principal']),
  ];

  // ── PR_ABAC_POLICIES ─────────────────────────────────────────────────────
  static const _abac = [
    ('campus', Icons.location_on_outlined, 'Campus scope', 'User signed in to their own campus only', true, 'Cross-campus access needs Super Principal (ADR-004)', false),
    ('class', Icons.assignment_ind_outlined, 'Class / section scope', 'Teachers see only assigned classes (C28)', true, 'Vice Principal / Coordinator: coordination scope', false),
    ('device', Icons.devices_other_outlined, 'Trusted device', 'Managed / enrolled device required', false, 'Off = any device may sign in (BYOD)', false),
    ('network', Icons.security_outlined, 'Trusted network', 'School network / VPN only', false, 'Off = access from any network', false),
    ('hours', Icons.schedule_outlined, 'Time-of-day window', 'Access limited to school hours', false, 'Off = access at any time', false),
    ('session', Icons.lock_outline, 'Session cap', 'Max 3 concurrent sessions per user (C61)', true, 'Excess sessions revoked on next sign-in', false),
    ('stepup', Icons.key_outlined, 'Step-up re-auth', 'Re-auth for sensitive actions (C59)', true, 'Restrict, deactivate, permanent delete', false),
    ('delegation', Icons.swap_horiz_outlined, 'Approval delegation', 'VP must hold active delegation (C88/C89)', false, 'Delegated proof.approve / attendance.override', false),
    ('audit', Icons.history_outlined, 'Audit all actions', 'Every sensitive action logged (C59)', true, 'Mandatory — cannot be disabled', true),
  ];

  // Local toggles (design preview only — enforcement is server-side).
  final Map<String, bool> _rbacOn = {};
  final Map<String, bool> _abacOn = {};

  bool _rbacOnFor(String role, String permId) {
    if (_rbacOn.containsKey('$role:$permId')) return _rbacOn['$role:$permId']!;
    final p = _perms.firstWhere((x) => x.$1 == permId);
    return p.$5.contains(role);
  }

  bool _abacOnFor(String id) {
    if (_abacOn.containsKey(id)) return _abacOn[id]!;
    return _abac.firstWhere((x) => x.$1 == id).$5;
  }

  List<Map<String, Object>> get _filteredUsers {
    final q = _query.trim().toLowerCase();
    return _users.where((u) {
      final st = (u['status'] as String);
      if (_filter == 'Active' && st != 'Active') return false;
      if (_filter == 'Restricted' && st != 'Restricted') return false;
      if (_filter == 'Deactivated' && st != 'Deactivated') return false;
      if (q.isEmpty) return true;
      return ((u['name'] as String).toLowerCase().contains(q) ||
          (u['role'] as String).toLowerCase().contains(q) ||
          (u['empID'] as String).toLowerCase().contains(q));
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final nActive = _users.where((u) => u['status'] == 'Active').length;
    final nRes = _users
        .where((u) => u['status'] == 'Restricted' || u['status'] == 'Deactivated')
        .length;
    final nSess = _users.fold<int>(0, (a, u) => a + (u['sessions'] as int));
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('User Access',
            trailing: StatusChip('C61 · C62 · C66', dot: true)),
        Text('Users access-state is live · RBAC/ABAC policy is design-preview (server-enforced).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        // KPI row (Active / Restricted / Live sessions)
        Row(
          children: [
            _kpi(context, nActive, 'Active users'),
            const SizedBox(width: 10),
            _kpi(context, nRes, 'Restricted'),
            const SizedBox(width: 10),
            _kpi(context, nSess, 'Live sessions'),
          ],
        ),
        const SizedBox(height: 12),
        // Tabs
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var i = 0; i < _tabs.length; i++) ...[
                ChoiceChip(
                  avatar: Icon(_tabs[i].$3, size: 18),
                  label: Text(_tabs[i].$2),
                  selected: _tab == i,
                  onSelected: (_) => setState(() => _tab = i),
                ),
                const SizedBox(width: 8),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (_tab == 0) _usersTab(context, cs)
        else if (_tab == 1) _rbacTab(context, cs)
        else if (_tab == 2) _abacTab(context, cs)
        else _customTab(context, cs),
        const SizedBox(height: 20),
        SectionHead('More'),
        const SizedBox(height: 8),
        _subTile(context, Icons.school_outlined, 'About EdumID',
            'App info, brand & contact channels', const AboutScreen()),
        const SizedBox(height: 8),
        _subTile(context, Icons.mail_outline, 'Demo credentials',
            'How a vendor-approval account receives its login',
            const CredentialsScreen(mobile: '98XXXXXXXX', email: 'user@example.com')),
      ],
    );
  }

  Widget _subTile(BuildContext context, IconData icon, String title,
      String subtitle, Widget target) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: cs.surfaceContainerLow,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () =>
            Navigator.of(context).push(MaterialPageRoute(builder: (_) => target)),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Icon(icon, size: 22, color: cs.primary),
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
                    Text(subtitle,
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
    );
  }

  Widget _kpi(BuildContext context, int value, String label) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: SectionCard(
        flat: true,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        children: [
          Text('$value',
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: cs.onSurface)),
          Text(label,
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  // ── TAB · Users ──────────────────────────────────────────────────────────
  Widget _usersTab(BuildContext context, ColorScheme cs) {
    if (_loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 40),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    if (_error != null) {
      return PrError(message: _error!, onRetry: _load);
    }
    final us = _filteredUsers;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          onChanged: (v) => setState(() => _query = v),
          decoration: InputDecoration(
            hintText: 'Search name, ID or role',
            prefixIcon: const Icon(Icons.search),
            isDense: true,
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          ),
        ),
        const SizedBox(height: 8),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final f in ['all', 'Active', 'Restricted', 'Deactivated']) ...[
                ChoiceChip(
                  label: Text(f == 'all' ? 'All' : f),
                  selected: _filter == f,
                  onSelected: (_) => setState(() => _filter = f),
                ),
                const SizedBox(width: 8),
              ],
            ],
          ),
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            _legend(context, cs, cs.error, 'Restricted / Deactivated'),
            const SizedBox(width: 12),
            _legend(context, cs, cs.outline, 'On leave'),
          ],
        ),
        const SizedBox(height: 8),
        if (us.isEmpty)
          PrError(message: 'No users match this filter.', onRetry: () {})
        else
          for (var i = 0; i < us.length; i++) ...[
            _userRow(context, cs, us[i], i),
            const SizedBox(height: 8),
          ],
        const SizedBox(height: 8),
        _banner(context, Icons.info_outline,
            'C66 · C62: A school Principal can restrict Teachers and Staff in their own school, '
            'never another Principal. Restricting or deactivating removes access immediately and '
            'revokes the active refresh token (C61). Every action is audited.'),
      ],
    );
  }

  Widget _legend(BuildContext context, ColorScheme cs, Color color, String label) {
    return Row(
      children: [
        Container(width: 10, height: 10, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 5),
        Text(label, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
      ],
    );
  }

  Widget _userRow(BuildContext context, ColorScheme cs, Map<String, Object> u, int i) {
    final name = (u['name'] as String);
    final role = (u['role'] as String);
    final uid = (u['uid'] as String);
    final status = (u['status'] as String);
    final sessions = (u['sessions'] as int);
    final active = status == 'Active';
    final initials = name.split(' ').where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            Container(
              width: 44, height: 44, alignment: Alignment.center,
              decoration: BoxDecoration(color: M3Vibrant.container(cs, i), shape: BoxShape.circle),
              child: Text(initials,
                  style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: M3Vibrant.onContainer(cs, i))),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name, style: TextStyle(fontSize: M3Type.listTitle, fontWeight: FontWeight.w600, color: cs.onSurface)),
                  Text('$role · ID $uid',
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            PrPill(status),
          ],
        ),
        const SizedBox(height: 8),
        Text('$sessions active session${sessions == 1 ? '' : 's'}',
            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            if (active)
              OutlinedButton(
                onPressed: () => _restrict(uid),
                child: const Text('Restrict'),
              ),
            if (active)
              OutlinedButton(
                onPressed: () => _deactivate(uid),
                child: const Text('Deactivate'),
              ),
            OutlinedButton(
              onPressed: () => _forceLogout(uid),
              child: const Text('Force sign-out'),
            ),
            if (!active)
              FilledButton(
                onPressed: () => _activate(uid),
                child: const Text('Activate'),
              ),
          ],
        ),
      ],
    );
  }

  // ── Access actions (POST /school/access/:userId/…) ───────────────────────
  // Each action calls the real endpoint, then reloads the list and reports the
  // outcome. On failure the server's error string is surfaced (never a fake
  // success).

  /// Prompt for an audited reason. Returns the trimmed reason, or null when the
  /// Principal cancels. A required reason blocks an empty submission.
  Future<String?> _promptReason(
    BuildContext context, {
    required String title,
    required String actionLabel,
    required bool requiredReason,
  }) {
    return showDialog<String>(
      context: context,
      builder: (_) => _AccessReasonDialog(
        title: title,
        actionLabel: actionLabel,
        requiredReason: requiredReason,
      ),
    );
  }

  Future<void> _restrict(String uid) async {
    final reason = await _promptReason(context,
        title: 'Restrict user', actionLabel: 'Restrict user', requiredReason: true);
    if (reason == null) return;
    await _run(() => widget.api.restrictUser(uid, reason),
        'User restricted · sessions revoked');
  }

  Future<void> _deactivate(String uid) async {
    final reason = await _promptReason(context,
        title: 'Deactivate user', actionLabel: 'Deactivate user', requiredReason: false);
    if (reason == null) return;
    await _run(() => widget.api.deactivateUser(uid, reason),
        'User deactivated · sessions revoked');
  }

  Future<void> _forceLogout(String uid) async {
    await _run(() => widget.api.forceLogoutUser(uid, null),
        'Signed out · sessions revoked');
  }

  Future<void> _activate(String uid) async {
    await _run(
        () => widget.api.activateUser(uid, null), 'User activated');
  }

  Future<void> _run(Future<dynamic> Function() action, String success) async {
    try {
      await action();
      if (!mounted) return;
      await _load();
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(success)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(_serverError(e))));
    }
  }

  /// Surface the server's error string (strip the Dart `Exception:` prefix).
  String _serverError(Object e) {
    final raw = e.toString().replaceFirst('Exception: ', '').trim();
    return raw.isEmpty ? 'Access action failed.' : raw;
  }

  // ── TAB · RBAC ───────────────────────────────────────────────────────────
  Widget _rbacTab(BuildContext context, ColorScheme cs) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _banner(context, Icons.account_tree_outlined,
            'RBAC · role-based access control. A role grants WHAT a user may do. '
            'The effective permission is the role grant ∩ the ABAC attribute conditions (next tab). '
            'Toggling changes the design prototype only.'),
        const SizedBox(height: 10),
        for (var r = 0; r < _roleKeys.length; r++) ...[
          _rbacRoleCard(context, cs, _roleKeys[r], r),
          const SizedBox(height: 10),
        ],
        _banner(context, Icons.block_outlined,
            'C88 / C89: Vice Principal is a Principal deputy (proof approval on behalf, attendance '
            'override, complaint triage). School Coordinator is coordination-scope, edit only — neither '
            'can exceed Principal, vendor or platform permissions. Permanent delete is Super Admin only '
            'and cannot be granted here.'),
      ],
    );
  }

  Widget _rbacRoleCard(BuildContext context, ColorScheme cs, String role, int r) {
    final roleName = _roleLabels[role]!;
    final nOn = _perms.where((p) => _rbacOnFor(role, p.$1)).length;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            Container(
              width: 36, height: 36, alignment: Alignment.center,
              decoration: BoxDecoration(color: M3Vibrant.container(cs, r).withOpacity(.2), shape: BoxShape.circle),
              child: Icon(_roleIcons[role], size: 18, color: M3Vibrant.onContainer(cs, r)),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(roleName, style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: cs.onSurface)),
                  Text('$nOn of ${_perms.length} permissions',
                      style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        for (var p = 0; p < _perms.length; p++) ...[
          _rbacPermRow(context, cs, role, p),
          if (p < _perms.length - 1) const SizedBox(height: 2),
        ],
      ],
    );
  }

  Widget _rbacPermRow(BuildContext context, ColorScheme cs, String role, int p) {
    final (id, icon, label, sub, base) = _perms[p];
    final locked = id == 'perm_delete' || (id == 'rbac_edit' && role != 'principal');
    final on = _rbacOnFor(role, id);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Icon(icon, size: 18, color: cs.onSurfaceVariant),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                Text(sub, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Switch(
            value: on,
            onChanged: locked
                ? null
                : (_) => showBlockedDialog(context, 'RBAC policy editor',
                    'RBAC role/permission policy editing requires a platform-scope admin module (not built); user access-state (restrict / deactivate / sign-out) IS live via /school/access.'),
          ),
        ],
      ),
    );
  }

  // ── TAB · ABAC ───────────────────────────────────────────────────────────
  Widget _abacTab(BuildContext context, ColorScheme cs) {
    final nOn = _abac.where((p) => _abacOnFor(p.$1)).length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _banner(context, Icons.tune_outlined,
            'ABAC · attribute-based access control. Attribute conditions answer UNDER WHAT CONTEXT a '
            'role grant applies. A user gets access only when the RBAC role grants it AND every enabled '
            'condition holds. Effective access = RBAC ∩ ABAC.'),
        const SizedBox(height: 10),
        SectionCard(
          flat: true,
          padding: const EdgeInsets.all(12),
          children: [
            Text('Attribute conditions', style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: cs.onSurface)),
            Text('$nOn of ${_abac.length} enforced', style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 8),
        for (var i = 0; i < _abac.length; i++) ...[
          _abacRow(context, cs, i),
          const SizedBox(height: 8),
        ],
        const SizedBox(height: 6),
        SectionCard(
          flat: true,
          padding: const EdgeInsets.all(14),
          children: [
            Row(children: [
              Icon(Icons.shield_outlined, size: 18, color: cs.primary),
              const SizedBox(width: 8),
              Text('Effective access = RBAC ∩ ABAC',
                  style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: cs.onSurface)),
            ]),
            const SizedBox(height: 6),
            Text(
                'A Teacher can mark attendance (RBAC grant) only for their assigned classes (ABAC class scope), '
                'from a trusted device if enforced, within the session cap. Denying an ABAC condition narrows the '
                'role grant for every user in that context — it never widens it. Enforcement is server-side; the '
                'UI is a design preview (C28 · C61 · C62 · C66).',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ],
        ),
      ],
    );
  }

  Widget _abacRow(BuildContext context, ColorScheme cs, int i) {
    final (id, icon, label, sub, _, note, locked) = _abac[i];
    final active = _abacOnFor(id);
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Container(
              width: 36, height: 36, alignment: Alignment.center,
              decoration: BoxDecoration(color: M3Vibrant.container(cs, i).withOpacity(.2), shape: BoxShape.circle),
              child: Icon(icon, size: 18, color: M3Vibrant.onContainer(cs, i)),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Text(label, style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w600, color: cs.onSurface)),
                    if (locked) ...[
                      const SizedBox(width: 6),
                      Icon(Icons.lock_outline, size: 12, color: cs.onSurfaceVariant),
                    ],
                  ]),
                  Text(sub, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                  Text(note, style: TextStyle(fontSize: M3Type.tiny, color: cs.primary.withOpacity(.8))),
                ],
              ),
            ),
            Switch(
              value: active,
              onChanged: locked
                  ? null
                  : (_) => showBlockedDialog(context, 'ABAC toggle',
                      id == 'delegation'
                          ? 'Approval delegation (C36): the R-2 grant/revoke/list lifecycle is live server-side (GET/POST /school/delegations, POST /school/delegations/:id/revoke). Grant it from the live delegation sheet on the Settings screen (Approval delegation card → Manage), where the delegate picker, authority and expiry are wired — this ABAC row stays a read-only policy preview; nothing is changed here.'
                          : 'ABAC attribute policy editing requires a platform-scope admin module (not built); user access-state (restrict / deactivate / sign-out) IS live via /school/access.'),
            ),
          ],
        ),
      ],
    );
  }

  // ── TAB · Custom ─────────────────────────────────────────────────────────
  Widget _customTab(BuildContext context, ColorScheme cs) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _banner(context, Icons.badge_outlined,
            'Custom roles (C23). The Principal defines named roles for non-Principal staff (accounts, office, '
            'transport, library, lab …) and assigns modules + permissions. A custom role never gains Principal '
            'authority — soft-delete, permanent delete, manage-users and policy-edit are excluded. Campus-scoped, '
            'subordinate to the Principal, all actions audited.'),
        const SizedBox(height: 10),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(14),
          children: [
            Row(children: [
              Icon(Icons.add_circle_outline, color: cs.primary),
              const SizedBox(width: 8),
              Text('New custom role', style: TextStyle(fontSize: M3Type.listSub, fontWeight: FontWeight.w700, color: cs.onSurface)),
            ]),
            const SizedBox(height: 4),
            Text('Role builder is available on the web console — the Principal assigns modules and permissions there.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 10),
        SectionCard(
          flat: true,
          padding: const EdgeInsets.all(14),
          children: [
            Row(children: [
              Icon(Icons.lock_outline, size: 18, color: cs.onSurfaceVariant),
              const SizedBox(width: 8),
              Text('Guard-rail (C23): no custom role gains Principal authority.',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            ]),
          ],
        ),
      ],
    );
  }

  Widget _banner(BuildContext context, IconData icon, String text) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: true,
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 18, color: cs.primary),
            const SizedBox(width: 8),
            Expanded(child: Text(text, style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))),
          ],
        ),
      ],
    );
  }
}

/// Reason prompt for an access-governance action (C37 — every mutation is
/// audited with a stated cause). Pops with the trimmed reason, or null when
/// cancelled. When [requiredReason] is set (restrict) an empty submission is
/// blocked inline; the length is capped at 200 (backend MaxLength).
class _AccessReasonDialog extends StatefulWidget {
  const _AccessReasonDialog({
    required this.title,
    required this.actionLabel,
    required this.requiredReason,
  });
  final String title;
  final String actionLabel;
  final bool requiredReason;

  @override
  State<_AccessReasonDialog> createState() => _AccessReasonDialogState();
}

class _AccessReasonDialogState extends State<_AccessReasonDialog> {
  final _ctrl = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _submit() {
    final reason = _ctrl.text.trim();
    if (widget.requiredReason && reason.isEmpty) {
      setState(() => _error = 'A reason is required.');
      return;
    }
    if (reason.length > 200) {
      setState(() => _error = 'Reason must be at most 200 characters.');
      return;
    }
    Navigator.of(context).pop(reason);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return AlertDialog(
      title: Text(widget.title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            widget.requiredReason
                ? 'State the reason (required, up to 200 characters). It is audited (C37).'
                : 'Optional reason (up to 200 characters). It is audited (C37) when supplied.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _ctrl,
            autofocus: true,
            maxLines: 3,
            maxLength: 200,
            decoration: const InputDecoration(
              labelText: 'Reason',
              border: OutlineInputBorder(),
            ),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(_error!,
                  style: TextStyle(color: cs.error, fontSize: M3Type.tiny)),
            ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _submit,
          child: Text(widget.actionLabel),
        ),
      ],
    );
  }
}
