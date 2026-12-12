import 'package:flutter/material.dart';

import '../m3/m3_motion.dart';
import '../m3/m3_theme.dart';

/// The prototype's **Quick Actions FAB** (`.qa-fab`) + the Quick Actions sheet
/// (`PR_openQuickSheet` + `PR_QA_ACTIONS`).
///
/// The prototype (principal_app_prototype.html):
///   .qa-fab  — 56x56, radius 18 (16 on press), primary bg / onPrimary icon,
///              box-shadow 0 4px 12px rgba(0,0,0,.25) (hover 0 8px 22px .3),
///              :active scale(.94) with a springy cubic-bezier(.34,1.4,.64,1).
///   PR_QA_ACTIONS — 8 manual works (Add Class/Teacher/Student/Staff/Notice,
///              Assign Class Teacher, Form Settings, Share Web App Link).
///   PR_openQuickSheet — bottom sheet: "Quick actions" + "Manual works — pick
///              an action" + a 2-col `.qa-grid` of `.quick-card` buttons
///              (`.qc-ic` icon tile + `.qc-title` + `.qc-sub`). A card with a
///              route navigates; otherwise "quick workflow coming soon".
///
/// [onSelect] receives the tapped action's route ('' = not built yet); the
/// caller navigates or shows the "coming soon" toast.

class QuickActionsFab extends StatelessWidget {
  const QuickActionsFab({super.key, required this.onOpen});

  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return M3Pressable(
      pressedScale: 0.94,
      radius: 18,
      child: Material(
        color: cs.primary,
        elevation: 6,
        shadowColor: Colors.black.withOpacity(0.3),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        child: InkWell(
          onTap: onOpen,
          borderRadius: BorderRadius.circular(18),
          child: const SizedBox(
            width: 56,
            height: 56,
            child: Icon(Icons.add, size: 26, color: Colors.white),
          ),
        ),
      ),
    );
  }
}

/// One `.quick-card` entry: a 44px vibrant icon tile over a 15px title and a
/// 12.5px sub, `:active scale(.98)`, on a surfaceContainerLow card (radius 14).
class _QuickCard extends StatelessWidget {
  const _QuickCard({
    required this.icon,
    required this.title,
    required this.sub,
    required this.tone,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String sub;
  final int tone;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return M3Pressable(
      pressedScale: 0.98,
      radius: 14,
      child: Material(
        color: cs.surfaceContainerLow,
        elevation: 1,
        shadowColor: Colors.black.withOpacity(0.3),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 44,
                  height: 44,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: M3Vibrant.container(cs, tone),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon,
                      size: 23, color: M3Vibrant.onContainer(cs, tone)),
                ),
                const SizedBox(height: 10),
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: M3Type.listTitle - 3,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  sub,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: M3Type.small,
                    color: cs.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// One quick action — the prototype's `QA_ACTIONS` row.
class QuickAction {
  const QuickAction({
    required this.id,
    required this.title,
    required this.sub,
    required this.icon,
    required this.route,
    required this.cat,
  });

  final String id;
  final String title;
  final String sub;
  final IconData icon;
  final String route;

  /// Prototype `cat`: `people` | `setup` | `comms` (the sheet's filter tabs).
  final String cat;
}

/// The prototype's `QA_ACTIONS` — 11 quick actions with their routes
/// (voice + att both open Attendance Alerts, exactly as the prototype).
const List<QuickAction> quickActions = [
  QuickAction(id: 'class', title: 'Add Class', sub: 'New class / section',
      icon: Icons.group_add_outlined, route: 'addclass', cat: 'setup'),
  QuickAction(id: 'teacher', title: 'Add Teacher', sub: 'Onboard faculty',
      icon: Icons.person_add_alt_1_outlined, route: 'newteacher', cat: 'people'),
  QuickAction(id: 'student', title: 'Add Student', sub: 'Enrol new admission',
      icon: Icons.person_add_outlined, route: 'newstudent', cat: 'people'),
  QuickAction(id: 'staff', title: 'Add Staff', sub: 'Non-teaching staff',
      icon: Icons.group_add_outlined, route: 'newstaff', cat: 'people'),
  QuickAction(id: 'notice', title: 'Add Notice', sub: 'Post to classes',
      icon: Icons.notifications_none_outlined, route: 'notices', cat: 'comms'),
  QuickAction(id: 'assign', title: 'Assign Class Teacher', sub: 'Class to teacher map',
      icon: Icons.assignment_outlined, route: 'assignct', cat: 'setup'),
  QuickAction(id: 'form', title: 'Form Settings', sub: 'Custom ID-card fields',
      icon: Icons.settings_outlined, route: 'formset', cat: 'setup'),
  QuickAction(id: 'share', title: 'Share Web App Link', sub: 'Invite via link',
      icon: Icons.share_outlined, route: 'sharelink', cat: 'comms'),
  QuickAction(id: 'qr', title: 'Generate QR Code', sub: 'With school branding',
      icon: Icons.qr_code_2_outlined, route: 'qrcode', cat: 'comms'),
  QuickAction(id: 'voice', title: 'Voice Call Clip Upload', sub: 'In-app call alert',
      icon: Icons.mic_none_outlined, route: 'attalerts', cat: 'comms'),
  QuickAction(id: 'att', title: 'Attendance Alerts', sub: 'SMS, call, summary',
      icon: Icons.notifications_active_outlined, route: 'attalerts', cat: 'comms'),
];

/// Session-level recent actions (the prototype's `QA_state.recent`): appended
/// when an action is selected, shown at the bottom of the sheet. Capped at 6.
final List<({String id, String title, String sub, String time})> qaRecent = [];

/// Opens the Quick Actions sheet (`PR_openQuickSheet`) — the prototype's rich
/// `QA_screenHtml()`: a search box, All/People/Setup/Comms filter tabs, the
/// "Manual works" grid, and the "Recent activity" list (`QA_state.recent`).
void showQuickActionsSheet(BuildContext context,
    {required void Function(String route) onSelect}) {
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    builder: (ctx) => _QuickActionsSheet(onSelect: onSelect),
  );
}

/// Stateful quick-actions sheet: search + category filter + manual-works grid
/// + recent activity (mirrors the prototype's `QA_screenHtml()`).
class _QuickActionsSheet extends StatefulWidget {
  const _QuickActionsSheet({required this.onSelect});
  final void Function(String route) onSelect;
  @override
  State<_QuickActionsSheet> createState() => _QuickActionsSheetState();
}

class _QuickActionsSheetState extends State<_QuickActionsSheet> {
  final TextEditingController _q = TextEditingController();
  String _filter = 'all';
  String _query = '';

  @override
  void dispose() {
    _q.dispose();
    super.dispose();
  }

  List<QuickAction> _filtered() {
    final query = _query.trim().toLowerCase();
    return quickActions.where((a) {
      final okCat = _filter == 'all' || a.cat == _filter;
      final okQ = query.isEmpty ||
          a.title.toLowerCase().contains(query) ||
          a.sub.toLowerCase().contains(query);
      return okCat && okQ;
    }).toList();
  }

  void _select(QuickAction a) {
    final now = DateTime.now();
    qaRecent.insert(0, (id: a.id, title: a.title, sub: a.sub, time: _timeAgo(now)));
    if (qaRecent.length > 6) qaRecent.removeRange(6, qaRecent.length);
    Navigator.pop(context);
    widget.onSelect(a.route);
  }

  static String _timeAgo(DateTime t) {
    final d = DateTime.now().difference(t);
    if (d.inMinutes < 1) return 'just now';
    if (d.inMinutes < 60) return '${d.inMinutes}m ago';
    if (d.inHours < 24) return '${d.inHours}h ago';
    return '${d.inDays}d ago';
  }

  QuickAction? _byId(String id) {
    for (final x in quickActions) {
      if (x.id == id) return x;
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final acts = _filtered();
    return SafeArea(
      child: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Quick actions',
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
              const SizedBox(height: 4),
              Text('Manual works — search, filter, pick an action',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 14),
              // Search box (prototype `.search`).
              TextField(
                controller: _q,
                onChanged: (v) => setState(() => _query = v),
                decoration: InputDecoration(
                  hintText: 'Search quick actions…',
                  prefixIcon: const Icon(Icons.search, size: 20),
                  isDense: true,
                  filled: true,
                  fillColor: cs.surfaceContainerHigh,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              // Category filter tabs (prototype `.segmented`).
              Row(
                children: [
                  for (final f in const [
                    ('all', 'All'),
                    ('people', 'People'),
                    ('setup', 'Setup'),
                    ('comms', 'Comms'),
                  ]) ...[
                    Expanded(
                      child: _FilterTab(
                        label: f.$2,
                        active: _filter == f.$1,
                        onTap: () => setState(() => _filter = f.$1),
                      ),
                    ),
                    if (f.$1 != 'comms') const SizedBox(width: 6),
                  ],
                ],
              ),
              const SizedBox(height: 14),
              // Manual works count.
              Text('Manual works · ${acts.length} of ${quickActions.length}',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
              const SizedBox(height: 10),
              if (acts.isEmpty)
                _empty(context,
                    'No quick action matches “$_query”\nTry a different keyword.')
              else
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 10,
                  crossAxisSpacing: 10,
                  childAspectRatio: 1.55,
                  children: [
                    for (final a in acts)
                      _QuickCard(
                        icon: a.icon,
                        title: a.title,
                        sub: a.sub,
                        tone: quickActions.indexOf(a),
                        onTap: () => _select(a),
                      ),
                  ],
                ),
              const SizedBox(height: 20),
              // Recent activity (prototype `QA_state.recent`).
              Row(
                children: [
                  Text('Recent activity',
                      style: TextStyle(
                          fontSize: M3Type.sectionHead,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  const SizedBox(width: 8),
                  Text('${qaRecent.length} recent',
                      style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                ],
              ),
              const SizedBox(height: 10),
              if (qaRecent.isEmpty)
                _empty(context,
                    'Nothing yet.\nUse a quick action above — saved entries appear here.')
              else
                for (final r in qaRecent) _recentItem(context, r),
            ],
          ),
        ),
      ),
    );
  }

  Widget _empty(BuildContext context, String msg) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 18),
      alignment: Alignment.center,
      child: Text(msg,
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
    );
  }

  Widget _recentItem(BuildContext context,
      ({String id, String title, String sub, String time}) r) {
    final cs = Theme.of(context).colorScheme;
    final a = _byId(r.id);
    final idx = quickActions.indexOf(a ?? quickActions.first);
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: M3Vibrant.container(cs, idx),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(a?.icon ?? Icons.check,
                size: 18, color: M3Vibrant.onContainer(cs, idx)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(r.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(r.sub,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Text(r.time,
              style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// One `.segmented` filter tab (prototype All / People / Setup / Comms).
class _FilterTab extends StatelessWidget {
  const _FilterTab(
      {required this.label, required this.active, required this.onTap});
  final String label;
  final bool active;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: active ? cs.primary : cs.surfaceContainerHigh,
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 9),
          child: Center(
            child: Text(label,
                style: TextStyle(
                  fontSize: M3Type.small,
                  fontWeight: active ? FontWeight.w600 : FontWeight.w400,
                  color: active ? cs.onPrimary : cs.onSurfaceVariant,
                )),
          ),
        ),
      ),
    );
  }
}
