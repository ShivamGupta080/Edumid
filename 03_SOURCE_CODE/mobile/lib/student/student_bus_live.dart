/// STUDENT — LIVE BUS TRACKING (owner request 2026-12-21).
///
/// Real reads only: GET /transport/live/me as the STUDENT role → `data` is the
/// caller's OWN row (`{data:{…}|null, meta:{available,reason}}`), resolved
/// server-side from `user.sub` — a student can never read another student's
/// bus. Status `active|stale|no_signal`; `fix` is null unless the server has a
/// fresh REAL coordinate.
///
///   • [StudentMyBusCard] — the home "My Bus" card (ward's bus, ETA, next stop,
///     honest Live chip) with its own 10 s poller that pauses in the background.
///   • [StudentBusPanel]  — the `bus` screen (prototype screen 12), embedded in
///     the student shell: map + status + next stop + route stops.
library;

import 'package:flutter/material.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

import '../api.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/transport/bus_live.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/transport/bus_live_poller.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/transport/bus_live_screen.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/widgets/bus_live_map.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/widgets/icon_motion.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/widgets/press_scale.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

/// The student's own bus (single row — or an honest empty list).
Future<List<BusLiveView>> studentBusLiveViews(Api api) async =>
    busLiveViewsFromBody(await api.transportLiveMe());

/// The student `bus` screen body.
class StudentBusPanel extends StatelessWidget {
  const StudentBusPanel({super.key, required this.api});
  final Api api;

  @override
  Widget build(BuildContext context) {
    return BusLiveScreen(
      embedded: true,
      title: 'Live tracking',
      showChildSwitcher: false,
      fetch: () => studentBusLiveViews(api),
      emptyHint:
          'School ne is account ke liye koi bus/route assign nahi kiya. '
          'Transport office se bus assignment ke liye bolna.',
    );
  }
}

/// The student home "My Bus" card.
class StudentMyBusCard extends StatefulWidget {
  const StudentMyBusCard({super.key, required this.api, required this.onOpen});
  final Api api;
  final VoidCallback onOpen;

  @override
  State<StudentMyBusCard> createState() => _StudentMyBusCardState();
}

class _StudentMyBusCardState extends State<StudentMyBusCard> with WidgetsBindingObserver {
  late final BusLivePoller<List<BusLiveView>> _poller;
  final BusLastKnownStore _lastKnown = BusLastKnownStore();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _poller = BusLivePoller<List<BusLiveView>>(
      fetch: () async => _lastKnown.merge(await studentBusLiveViews(widget.api)),
    )..addListener(_onPoll);
    _poller.start();
  }

  void _onPoll() {
    if (mounted) setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) =>
      _poller.handleLifecycle(state);

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _poller.removeListener(_onPoll);
    _poller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final views = _poller.snapshot ?? const <BusLiveView>[];
    final v = views.isEmpty ? null : views.first;
    final age = _poller.secondsSinceOk ?? v?.fix?.ageSeconds;
    final status = v?.status ?? BusLiveStatus.noSignal;
    final assigned = v?.assigned ?? false;

    return PressScale(
      onTap: widget.onOpen,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              IconMotion(
                kind: motionForKey('delivery'),
                child: Icon(Icons.directions_bus, color: cs.primary, size: 20),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text('My Bus',
                    style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
              ),
              BusStatusChip(status: status, ageSeconds: age, compact: true),
            ]),
            const SizedBox(height: 8),
            if (!assigned)
              Text('Bus assigned nahi hai — transport office se contact karo.',
                  style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant))
            else ...[
              Text('${v!.route ?? kBusEmpty} · ${v.vehicle ?? kBusEmpty}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
              const SizedBox(height: 6),
              Row(children: [
                Icon(Icons.timer_outlined, size: 13, color: cs.onSurfaceVariant),
                const SizedBox(width: 4),
                Text('ETA ',
                    style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
                Text(busEtaLabel(v.etaSeconds),
                    style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                const SizedBox(width: 12),
                Expanded(
                  child: Text('Next ${v.nextStop?.name ?? kBusEmpty}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurfaceVariant)),
                ),
              ]),
            ],
            if (_poller.offline) ...[
              const SizedBox(height: 6),
              Text('Offline · retrying',
                  style: TextStyle(fontSize: 10.5, color: cs.error)),
            ],
            const SizedBox(height: 6),
            Row(children: [
              Text(busLastUpdatedLabel(age),
                  style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant)),
              const Spacer(),
              Text('Open map',
                  style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w700,
                      color: cs.primary)),
              Icon(Icons.chevron_right, size: 15, color: cs.primary),
            ]),
          ]),
        ),
      ),
    );
  }
}
