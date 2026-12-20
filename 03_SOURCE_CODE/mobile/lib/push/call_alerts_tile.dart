// The "Call alerts" settings row shared by the parent, teacher and student
// apps. It shows the HONEST push state of this device and offers the manual
// enable path (the only place a permission prompt may appear on web).
//
// The state comes from [PushAuto.status], wired per platform:
//   Android → androidPushStatus (FCM configured / no Firebase project / blocked)
//   Web     → webPushStatus    (subscribed / not permitted / not a secure context)
//   VM/tests→ unsupported
//
// Honest text rule (owner): on a plain-HTTP LAN page the tile says push needs
// HTTPS or localhost — it never pretends to be enabled.
import 'package:flutter/material.dart';

import '../api.dart';
import 'push_alerts.dart';
import 'push_auto.dart';

class CallAlertsTile extends StatefulWidget {
  const CallAlertsTile({super.key, required this.api, this.school = ''});

  final Api api;

  /// School code used in the device label.
  final String school;

  @override
  State<CallAlertsTile> createState() => _CallAlertsTileState();
}

class _CallAlertsTileState extends State<CallAlertsTile> {
  late PushAlertsStatus _status = PushAuto.status(school: widget.school);
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    // The automatic registration may finish after this frame — mirror it.
    _sync();
  }

  void _sync() {
    if (!mounted) return;
    final s = PushAuto.status(school: widget.school);
    if (s.state != _status.state || s.detail != _status.detail) {
      setState(() => _status = s);
    }
  }

  Future<void> _enable() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _status = const PushAlertsStatus(state: PushAlertsState.pending);
    });
    PushAlertsStatus s;
    try {
      s = await PushAuto.enable(widget.api, school: widget.school);
    } catch (e) {
      s = PushAlertsStatus(
          state: PushAlertsState.error, detail: 'Call alerts failed: $e');
    }
    if (!mounted) return;
    setState(() {
      _busy = false;
      _status = s;
    });
    if (s.state != PushAlertsState.enabled && s.detail.isNotEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(s.detail)));
    }
  }

  /// The honest one-liner under the title.
  String get _line {
    switch (_status.state) {
      case PushAlertsState.enabled:
        return 'Enabled on this device — the lock screen rings for voice-call '
            'notices.';
      case PushAlertsState.unsupported:
        // Web on plain HTTP (LAN IP) / a build without a push lane.
        return 'Not available here. Push works only over HTTPS or localhost '
            '(and on the Android app).';
      case PushAlertsState.blocked:
        return 'Blocked in the browser/OS settings. Allow notifications for '
            'EdumID, then try again.';
      case PushAlertsState.pending:
        return 'Enabling…';
      case PushAlertsState.error:
        return _status.detail.isEmpty ? 'Not enabled — tap Enable.' : _status.detail;
      case PushAlertsState.off:
        return 'Not enabled · tap Enable to ring this device when the app is '
            'closed.';
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final on = _status.isEnabled;
    final blocked = _status.state == PushAlertsState.blocked;
    return Material(
      color: on ? cs.secondaryContainer : cs.surfaceContainerHighest,
      borderRadius: BorderRadius.circular(14),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
        child: Row(
          children: [
            Icon(
              on
                  ? Icons.notifications_active_outlined
                  : (blocked
                      ? Icons.notifications_off_outlined
                      : Icons.phone_in_talk_outlined),
              size: 22,
              color: on ? cs.onSecondaryContainer : cs.onSurfaceVariant,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Call alerts',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      color: on ? cs.onSecondaryContainer : cs.onSurface,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    _line,
                    style: TextStyle(
                      fontSize: 11.5,
                      height: 1.35,
                      color: on ? cs.onSecondaryContainer : cs.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            if (!on)
              TextButton(
                onPressed: _busy ? null : _enable,
                child: Text(_busy ? 'Enabling…' : 'Enable'),
              )
            else
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 10),
                child: Icon(Icons.check_circle, size: 20),
              ),
          ],
        ),
      ),
    );
  }
}
