/// PARENT — LIVE BUS TRACKING (owner request 2026-12-21).
///
/// Real reads only:
///   GET /transport/live/me → `{data:[row…]}` — ONE row per ward of THIS parent
///   (backend `liveMe`, phone/parent_user_id scoped). Row = status
///   (active|stale|no_signal), route/vehicle/driver, latest REAL fix,
///   stops + etaSeconds, school point.
///
/// Two surfaces, both honest:
///   • [ParentMyBusCard] — the home "My Bus" card (child, ETA, next stop, Live
///     chip) with its OWN 10 s poller that pauses in the background.
///   • [ParentBusPanel]  — the `bus` screen (prototype screen 4), embedded in the
///     parent shell: map + driver call + child switcher when the parent has
///     more than one ward.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../core/transport/bus_live.dart';
import '../core/widgets/count_up.dart';
import '../core/transport/bus_live_poller.dart';
import '../core/transport/bus_live_screen.dart';
import '../core/widgets/bus_live_map.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';
import '../principal/open_link_factory.dart';

/// The parent's own children's live bus views (one per ward).
Future<List<BusLiveView>> parentBusLiveViews(Api api) async =>
    busLiveViewsFromBody(await api.transportLiveMe());

/// REAL dialer — the project's existing `tel:` intent pattern
/// (`principal_extras.dart _call`). A device that cannot open it says so
/// honestly instead of pretending the call started.
Future<void> callBusDriver(BuildContext context, String phone) async {
  final digits = phone.replaceAll(RegExp(r'[^0-9+]'), '');
  final ok = await openExternal('tel:$digits');
  if (!context.mounted) return;
  if (!ok) {
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
      content: Text('Call is device par open nahi hui — phone se dial karo.'),
      backgroundColor: Colors.orange,
    ));
  }
}

/// The parent `bus` screen body — map, status, ETA, driver call, child switcher.
class ParentBusPanel extends StatelessWidget {
  const ParentBusPanel({
    super.key,
    required this.api,
    this.initialKey,
    this.showChildSwitcher = true,
  });

  final Api api;
  final String? initialKey;
  final bool showChildSwitcher;

  @override
  Widget build(BuildContext context) {
    return BusLiveScreen(
      embedded: true,
      title: 'Live Bus Tracking',
      showChildSwitcher: showChildSwitcher,
      initialKey: initialKey,
      fetch: () => parentBusLiveViews(api),
      onCall: (phone) => callBusDriver(context, phone),
      emptyHint:
          'Is ward ke liye school ne koi transport assignment record nahi '
          'kiya. School office se bus/route assign karwao.',
    );
  }
}

/// The home "My Bus" card: child name, ETA, next stop and the honest Live chip.
/// Its poller pauses while the app is in the background (WidgetsBindingObserver).
class ParentMyBusCard extends StatefulWidget {
  const ParentMyBusCard({
    super.key,
    required this.api,
    required this.wardName,
    required this.wardId,
    required this.onOpen,
  });

  final Api api;

  /// The selected ward (prototype ward chips drive this).
  final String wardName;

  /// Live ward id — picks the right row when the parent has several children.
  final String wardId;

  /// Opens the live bus screen (prototype `bus`).
  final VoidCallback onOpen;

  @override
  State<ParentMyBusCard> createState() => _ParentMyBusCardState();
}

class _ParentMyBusCardState extends State<ParentMyBusCard> with WidgetsBindingObserver {
  late final BusLivePoller<List<BusLiveView>> _poller;
  final BusLastKnownStore _lastKnown = BusLastKnownStore();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _poller = BusLivePoller<List<BusLiveView>>(
      fetch: () async => _lastKnown.merge(await parentBusLiveViews(widget.api)),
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

  BusLiveView? get _view {
    final views = _poller.snapshot ?? const <BusLiveView>[];
    for (final v in views) {
      if (v.sessionKey == widget.wardId) return v;
    }
    return views.isEmpty ? null : views.first;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final v = _view;
    final age = _poller.secondsSinceOk ?? v?.fix?.ageSeconds;
    final status = v?.status ?? BusLiveStatus.noSignal;
    final assigned = v?.assigned ?? false;

    return PressScale(
      onTap: widget.onOpen,
      child: Container(
        margin: const EdgeInsets.only(top: 14),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: cs.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            IconMotion(
              kind: motionForKey('delivery'),
              child: Icon(Icons.directions_bus, size: 20, color: cs.primary),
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
          Text(widget.wardName,
              style: TextStyle(
                  fontSize: 15, fontWeight: FontWeight.w700, color: cs.onSurface)),
          const SizedBox(height: 2),
          if (!assigned)
            Text(
              'Bus assigned nahi hai — school office se contact karo.',
              style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant),
            )
          else ...[
            Text(
              '${v!.route ?? kBusEmpty} · ${v.vehicle ?? kBusEmpty}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant),
            ),
            const SizedBox(height: 6),
            Row(children: [
              _fact(cs, Icons.timer_outlined, 'ETA', busEtaLabel(v.etaSeconds)),
              const SizedBox(width: 14),
              Expanded(
                child: _fact(cs, Icons.place_outlined, 'Next stop',
                    v.nextStop?.name ?? kBusEmpty),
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
    );
  }

  Widget _fact(ColorScheme cs, IconData icon, String label, String value) {
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Icon(icon, size: 13, color: cs.onSurfaceVariant),
      const SizedBox(width: 4),
      Text('$label ',
          style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
      // Dashboard number → count-up on Full, exact string otherwise (§7.1).
      CountUpText(value,
          style: TextStyle(
              fontSize: 11.5, fontWeight: FontWeight.w700, color: cs.onSurface)),
    ]);
  }
}
