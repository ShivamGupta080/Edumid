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

/// The prototype's `PR_QA_ACTIONS` / `QA_ACTIONS` — 11 quick actions with their
/// routes (voice + att both open Attendance Alerts, exactly as the prototype).
const List<({String id, String title, String sub, IconData icon, String route})>
    quickActions = [
  (id: 'class', title: 'Add Class', sub: 'New class / section', icon: Icons.group_add_outlined, route: 'addclass'),
  (id: 'teacher', title: 'Add Teacher', sub: 'Onboard faculty', icon: Icons.person_add_alt_1_outlined, route: 'newteacher'),
  (id: 'student', title: 'Add Student', sub: 'Enrol new admission', icon: Icons.person_add_outlined, route: 'newstudent'),
  (id: 'staff', title: 'Add Staff', sub: 'Non-teaching staff', icon: Icons.group_add_outlined, route: 'newstaff'),
  (id: 'notice', title: 'Add Notice', sub: 'Post to classes', icon: Icons.notifications_none_outlined, route: 'notices'),
  (id: 'assign', title: 'Assign Class Teacher', sub: 'Class to teacher map', icon: Icons.assignment_outlined, route: 'assignct'),
  (id: 'form', title: 'Form Settings', sub: 'Custom ID-card fields', icon: Icons.settings_outlined, route: 'formset'),
  (id: 'share', title: 'Share Web App Link', sub: 'Invite via link', icon: Icons.share_outlined, route: 'sharelink'),
  (id: 'qr', title: 'Generate QR Code', sub: 'With school branding', icon: Icons.qr_code_2_outlined, route: 'qrcode'),
  (id: 'voice', title: 'Voice Call Clip Upload', sub: 'In-app call alert', icon: Icons.mic_none_outlined, route: 'attalerts'),
  (id: 'att', title: 'Attendance Alerts', sub: 'SMS, call, summary', icon: Icons.notifications_active_outlined, route: 'attalerts'),
];

/// Opens the Quick Actions sheet (`PR_openQuickSheet`).
void showQuickActionsSheet(BuildContext context,
    {required void Function(String route) onSelect}) {
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    // Allow the sheet to grow to fit all 11 actions (prototype QA_ACTIONS), and
    // wrap the body in a scroll view so the last row is never clipped on short
    // screens — the old NeverScrollable grid cut off at ~6 tiles.
    isScrollControlled: true,
    builder: (ctx) {
      final cs = Theme.of(ctx).colorScheme;
      return SafeArea(
        child: SingleChildScrollView(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Quick actions',
                style: TextStyle(
                  fontSize: M3Type.listTitle,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Manual works — pick an action',
                style: TextStyle(
                  fontSize: M3Type.small,
                  color: cs.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 16),
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 10,
                crossAxisSpacing: 10,
                childAspectRatio: 1.55,
                children: [
                  for (final a in quickActions)
                    _QuickCard(
                      icon: a.icon,
                      title: a.title,
                      sub: a.sub,
                      tone: quickActions.indexOf(a),
                      onTap: () {
                        Navigator.pop(ctx);
                        onSelect(a.route);
                      },
                    ),
                ],
              ),
            ],
          ),
        ),
        ),
      );
    },
  );
}
