import 'package:flutter/material.dart';

import 'm3_components.dart';
import 'm3_motion.dart';
import '../core/motion/edumid_notification_icon.dart';

/// A bottom-nav destination for [AppScaffold].
class M3Destination {
  const M3Destination(this.id, this.label, this.icon);
  final String id;
  final String label;
  final IconData icon;
}

/// The prototype's app shell (`.appbar` + `.main` + `.navbar` + optional
/// `.fab`):
///
/// - App bar: title with a `.scr-num` screen-number pill (e.g. `PR1`) and a
///   `notif` icon-button carrying an unread `.badge`.
/// - Bottom [NavigationBar] (M3): capped at 5 destinations. The last slot can
///   be a `More` entry that opens a bottom sheet listing the remaining routes
///   (the Principal app has many routes, more than M3's 5-destination cap).
/// - Optional FAB (`.fab`) matching the prototype screens that have one.
class AppScaffold extends StatelessWidget {
  const AppScaffold({
    super.key,
    required this.screenId,
    required this.screenNumber,
    required this.title,
    required this.body,
    this.destinations = const [],
    this.selectedId,
    this.onDestinationSelected,
    this.onMoreSelected,
    this.moreDestinations = const [],
    this.moreTitle,
    this.moreTile,
    this.unreadCount = 0,
    this.onNotifications,
    this.actions,
    this.fab,
    this.gradientBar = false,
    this.barSubtitle,
    this.barAvatar,
  });

  /// Current route id (used to key the screen and for the number pill).
  final String screenId;

  /// Screen number shown in the app-bar pill (role prefix + 1-based index).
  final String screenNumber;

  final String title;
  final Widget body;

  /// Bottom-nav destinations (max 5; the app passes <=5).
  final List<M3Destination> destinations;

  /// The currently active destination id (when on a bottom-nav route).
  final String? selectedId;
  final ValueChanged<String>? onDestinationSelected;

  /// If non-null, the last destination opens a "More" sheet instead of
  /// navigating; [onMoreSelected] receives a tapped sheet route id.
  final ValueChanged<String>? onMoreSelected;
  final List<M3Destination> moreDestinations;
  final String? moreTitle;
  final Widget? moreTile;

  /// Unread notification count for the app-bar bell badge.
  final int unreadCount;
  final VoidCallback? onNotifications;
  final List<Widget>? actions;

  /// Floating action button (any widget; the principal app passes a
  /// prototype-faithful `.qa-fab` quick-actions FAB).
  final Widget? fab;

  /// Teacher/role shell bar: prototype `.appbar` gradient
  /// (`teacher_app_hermes.html:1698-1703`) — `linear-gradient(110deg,
  /// #0A24C8 -> #5A1FD8 42% -> #C81874 80% -> #E04A00)`, 64px, white
  /// foreground. Off by default so the Principal/other role shells (plain
  /// surface bar) are untouched.
  final bool gradientBar;

  /// Small subtitle under the gradient bar title (school name).
  final String? barSubtitle;

  /// Trailing initials avatar on the gradient bar (right side, before bell).
  final Widget? barAvatar;

  void _openMore(BuildContext context) {
    if (onMoreSelected == null && moreDestinations.isEmpty) return;
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) {
        final cs = Theme.of(ctx).colorScheme;
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (moreTitle != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          moreTitle!,
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w500,
                            color: cs.onSurface,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              Flexible(
                child: ListView(
                  shrinkWrap: true,
                  padding: const EdgeInsets.only(bottom: 12),
                  children: [
                    for (final d in moreDestinations)
                      ListTile(
                        leading: Icon(d.icon),
                        title: Text(d.label),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () {
                          Navigator.pop(ctx);
                          onMoreSelected?.call(d.id);
                        },
                      ),
                    if (moreTile != null) moreTile!,
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final int selectedIndex =
        destinations.indexWhere((d) => d.id == (selectedId ?? screenId));

    return Scaffold(
      backgroundColor: cs.surface,
      appBar: gradientBar
          ? _gradientAppBar(context)
          : AppBar(
              backgroundColor: cs.surface,
              surfaceTintColor: Colors.transparent,
              elevation: 0,
              title: ExcludeSemantics(
                child: Row(
                  children: [
                    ScreenNumBadge(screenNumber),
                    Expanded(
                      child: Text(
                        title,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w500,
                          color: cs.onSurface,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              actions: [
                ...?actions,
                EdumidNotificationIcon(
                  unreadCount: unreadCount,
                  onTap: onNotifications,
                  size: 24,
                ),
                const SizedBox(width: 4),
              ],
            ),
      body: AnimatedSwitcher(
        duration: M3Motion.durMd,
        switchInCurve: M3Motion.spring,
        switchOutCurve: M3Motion.decelerate,
        transitionBuilder: (child, anim) => ScaleTransition(
          scale: Tween<double>(begin: 0.985, end: 1.0).animate(anim),
          child: FadeTransition(opacity: anim, child: child),
        ),
        child: KeyedSubtree(key: ValueKey(screenId), child: body),
      ),
      floatingActionButton: fab,
      bottomNavigationBar: destinations.isEmpty
          ? null
          : NavigationBar(
              selectedIndex: selectedIndex < 0 ? 0 : selectedIndex,
              onDestinationSelected: (i) {
                final isLast = i == destinations.length - 1;
                final d = destinations[i];
                if (isLast && onMoreSelected != null) {
                  _openMore(context);
                  return;
                }
                onDestinationSelected?.call(d.id);
              },
              destinations: [
                for (final d in destinations)
                  NavigationDestination(
                    icon: Icon(d.icon),
                    selectedIcon: Icon(d.icon),
                    label: d.label,
                  ),
              ],
            ),
    );
  }

  /// Prototype `.appbar` gradient shell bar (`teacher_app_hermes.html`):
  /// 64px `linear-gradient(110deg,#0A24C8,#5A1FD8 42%,#C81874 80%,#E04A00)`,
  /// white foreground, screen-number pill + 'EdumID Teacher' 23px/800 +
  /// school subtitle 13.5px/800 + bell + initials avatar.
  PreferredSizeWidget _gradientAppBar(BuildContext context) {
    return AppBar(
      toolbarHeight: 64,
      backgroundColor: Colors.transparent,
      elevation: 0,
      flexibleSpace: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.centerLeft,
            end: Alignment.centerRight,
            colors: [
              Color(0xFF0A24C8),
              Color(0xFF5A1FD8),
              Color(0xFFC81874),
              Color(0xFFE04A00),
            ],
            stops: [0.0, 0.42, 0.80, 1.0],
          ),
        ),
      ),
      title: ExcludeSemantics(
        child: Row(
          children: [
            // white screen-number pill
            Container(
              constraints: const BoxConstraints(minWidth: 22),
              height: 18,
              padding: const EdgeInsets.symmetric(horizontal: 7),
              margin: const EdgeInsets.only(right: 8),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                screenNumber,
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.4,
                  height: 1,
                  color: Color(0xFF0A24C8),
                ),
              ),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 23,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.1,
                      height: 1.2,
                      color: Colors.white,
                    ),
                  ),
                  if (barSubtitle != null && barSubtitle!.isNotEmpty)
                    Text(
                      barSubtitle!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        height: 1.1,
                        color: Colors.white,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [
        if (barAvatar != null)
          Padding(
            padding: const EdgeInsets.only(left: 6),
            child: ExcludeSemantics(child: barAvatar!),
          ),
        IconButton(
          onPressed: onNotifications,
          icon: Stack(
            clipBehavior: Clip.none,
            children: [
              const Icon(Icons.notifications_none, color: Colors.white),
              if (unreadCount > 0)
                Positioned(
                  top: -3,
                  right: -4,
                  child: Container(
                    constraints: const BoxConstraints(minWidth: 15),
                    height: 15,
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: const Color(0xFFE04A00),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      unreadCount > 9 ? '9+' : '$unreadCount',
                      style: const TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                        height: 1,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(width: 4),
      ],
    );
  }
}
