// Notification bell icon with ringing animation + unread count badge.
// User request: notification icon should ring and show number when new
// notification arrives.
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import 'edumid_motion_theme.dart';
import 'edumid_pressable.dart';

/// Notification bell that rings (rotates back and forth) when there are
/// unread notifications. Shows a badge with the unread count.
class EdumidNotificationIcon extends StatefulWidget {
  const EdumidNotificationIcon({
    super.key,
    required this.unreadCount,
    this.onTap,
    this.size = 24,
    this.color,
    this.badgeColor,
    this.ringDuration = const Duration(seconds: 2),
  });

  final int unreadCount;
  final VoidCallback? onTap;
  final double size;
  final Color? color;
  final Color? badgeColor;
  final Duration ringDuration;

  @override
  State<EdumidNotificationIcon> createState() => _EdumidNotificationIconState();
}

class _EdumidNotificationIconState extends State<EdumidNotificationIcon>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    // No inherited lookup here (it would throw before initState completes);
    // the ring starts in didChangeDependencies.
    _c = AnimationController(
      vsync: this,
      duration: widget.ringDuration,
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final mp = MotionProfile.of(context);
    final shouldRing = widget.unreadCount > 0 && !mp.off;
    if (shouldRing && !_c.isAnimating) {
      _c.repeat(reverse: true);
    } else if (!shouldRing && _c.isAnimating) {
      _c.stop();
    }
  }

  @override
  void didUpdateWidget(EdumidNotificationIcon oldWidget) {
    super.didUpdateWidget(oldWidget);
    final mp = MotionProfile.of(context);
    final shouldRing = widget.unreadCount > 0 && !mp.off;
    if (shouldRing && !_c.isAnimating) {
      _c.repeat(reverse: true);
    } else if (!shouldRing && _c.isAnimating) {
      _c.stop();
      _c.value = 0;
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final mp = MotionProfile.of(context);
    final bellColor = widget.color ?? cs.primary;
    final badge = widget.badgeColor ?? cs.error;

    final ringAngle = (_c.value * 0.3 - 0.15); // ±~8.6 degrees

    Widget bell = Transform.rotate(
      angle: widget.unreadCount > 0 && !mp.off ? ringAngle : 0,
      child: Icon(
        Icons.notifications,
        size: widget.size,
        color: bellColor,
      ),
    );

    if (widget.unreadCount > 0) {
      bell = Stack(
        clipBehavior: Clip.none,
        children: [
          bell,
          Positioned(
            right: -widget.size * 0.15,
            top: -widget.size * 0.15,
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: badge,
                shape: BoxShape.circle,
              ),
              constraints: const BoxConstraints(
                minWidth: 16,
                minHeight: 16,
              ),
              child: Text(
                widget.unreadCount > 99 ? '99+' : widget.unreadCount.toString(),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 9,
                  fontWeight: FontWeight.bold,
                ),
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ],
      );
    }

    return EdumidPressable(
      duration: EdumidMotion.fast,
      onTap: widget.onTap,
      child: bell,
    );
  }
}
