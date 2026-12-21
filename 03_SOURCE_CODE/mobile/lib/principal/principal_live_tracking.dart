import 'package:flutter/material.dart';

import '../api.dart';
import '../core/perf/motion_profile.dart';
import '../core/transport/bus_live.dart';
import '../core/transport/bus_live_poller.dart';
import '../core/transport/bus_live_screen.dart';
import '../core/widgets/bus_live_map.dart';
import '../core/widgets/count_up.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';

/// PRINCIPAL / SCHOOL AUTHORITY — LIVE FLEET (owner request 2026-12-21).
///
/// Real read: GET /transport/live — every ACTIVE trip's last fix, driver,
/// route, student count and staleness, CAMPUS-SCOPED BY THE BACKEND
/// (`resolveReadCampuses`: school_admin + vice_principal → their own campus,
/// super_principal → its `user_campuses`). The app never widens that scope.
///
/// Replaces the previous GET /transport/locations map: that route lists driver
/// REGISTRY rows (with or without a trip), while this one is the fleet of buses
/// actually ON a trip, with the honest status the owner asked for.
///
/// The fleet row carries no ETA and no per-stop list (the backend computes ETA
/// only for `/transport/live/me`), so the list shows `—` for ETA and the detail
/// map shows the real fix/school/route stops that the row DOES carry.
class LiveTrackingScreen extends StatefulWidget {
  const LiveTrackingScreen({super.key, required this.api, this.onBack});
  final Api api;
  final VoidCallback? onBack;

  @override
  State<LiveTrackingScreen> createState() => _LiveTrackingScreenState();
}

class _LiveTrackingScreenState extends State<LiveTrackingScreen>
    with WidgetsBindingObserver {
  late final BusLivePoller<List<BusLiveView>> _poller;
  final BusLastKnownStore _lastKnown = BusLastKnownStore();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _poller = BusLivePoller<List<BusLiveView>>(
      fetch: () async =>
          _lastKnown.merge(busFleetViewsFromBody(await widget.api.transportLiveFleet())),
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

  List<BusLiveView> get _fleet => _poller.snapshot ?? const <BusLiveView>[];

  int get _liveCount =>
      _fleet.where((b) => b.status == BusLiveStatus.live).length;

  /// Open one bus's real map (polls the same fleet read, filtered to that bus).
  void _openBus(BusLiveView bus) {
    final key = bus.sessionKey;
    Navigator.of(context).push(MaterialPageRoute(
      builder: (_) => BusLiveScreen(
        title: bus.vehicle ?? 'Bus',
        subtitle: bus.route ?? kBusEmpty,
        fetch: () async {
          final views =
              busFleetViewsFromBody(await widget.api.transportLiveFleet());
          return views.where((v) => v.sessionKey == key).toList();
        },
      ),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      backgroundColor: cs.surface,
      body: SafeArea(
        child: Column(children: [
          _header(context),
          if (_poller.offline)
            Container(
              width: double.infinity,
              color: cs.errorContainer,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
              child: Row(children: [
                Icon(Icons.cloud_off, size: 15, color: cs.onErrorContainer),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Offline · retrying — list pichle successful poll ki hai.',
                    style: TextStyle(fontSize: 11, color: cs.onErrorContainer),
                  ),
                ),
              ]),
            ),
          Expanded(child: _body(context)),
        ]),
      ),
    );
  }

  Widget _header(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 8, 16, 8),
      child: Row(children: [
        IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () {
            widget.onBack?.call();
            Navigator.of(context).maybePop();
          },
        ),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Live bus tracking',
                style: TextStyle(
                    fontSize: M3Type.sectionHead,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
            Row(children: [
              Icon(Icons.my_location, size: 14, color: cs.primary),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  '$_liveCount of ${_fleet.length} buses live · refreshes every '
                  '${kBusPollInterval.inSeconds}s',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                ),
              ),
            ]),
          ]),
        ),
        IconButton(
          tooltip: 'Refresh',
          onPressed: _poller.refresh,
          icon: const Icon(Icons.refresh),
        ),
        StatusChip(_poller.loading ? '…' : 'LIVE', dot: true),
      ]),
    );
  }

  Widget _body(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_poller.loading) return const Center(child: CircularProgressIndicator());
    if (_fleet.isEmpty) {
      return ListView(padding: const EdgeInsets.all(16), children: [
        const SizedBox(height: 24),
        Icon(Icons.directions_bus_outlined, size: 44, color: cs.outline),
        const SizedBox(height: 10),
        Text('Koi active trip nahi',
            textAlign: TextAlign.center,
            style: TextStyle(
                fontSize: 15, fontWeight: FontWeight.w700, color: cs.onSurface)),
        const SizedBox(height: 6),
        Text(
          _poller.error != null
              ? 'Fleet read fail hui: ${_poller.error}'
              : 'GET /transport/live ne is campus ke liye koi active trip nahi '
                  'diya. Driver jab trip start karega, bus yahan apne aap aa '
                  'jaayegi — koi dummy bus nahi.',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 14),
        Center(
          child: FilledButton.tonalIcon(
            onPressed: _poller.refresh,
            icon: const Icon(Icons.refresh, size: 16),
            label: const Text('Retry'),
          ),
        ),
      ]);
    }
    final m = MotionProfile.of(context);
    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 16),
      itemCount: _fleet.length,
      separatorBuilder: (_, __) => SizedBox(height: m.off ? 8 : 10),
      itemBuilder: (context, i) => _fleetRow(context, _fleet[i]),
    );
  }

  Widget _fleetRow(BuildContext context, BusLiveView b) {
    final cs = Theme.of(context).colorScheme;
    final age = b.fix?.ageSeconds;
    return PressScale(
      onTap: () => _openBus(b),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: cs.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            IconMotion(
              kind: motionForKey('delivery'),
              child: Icon(Icons.directions_bus, size: 18, color: cs.primary),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(b.vehicle ?? kBusEmpty,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
            ),
            BusStatusChip(status: b.status, ageSeconds: age, compact: true),
          ]),
          const SizedBox(height: 6),
          Text('${b.route ?? kBusEmpty} · ${b.driverName ?? kBusEmpty}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
          const SizedBox(height: 8),
          Row(children: [
            Icon(Icons.groups_outlined, size: 14, color: cs.onSurfaceVariant),
            const SizedBox(width: 4),
            CountUpText('${b.studentCount ?? 0}',
                style: TextStyle(
                    fontSize: 13, fontWeight: FontWeight.w700, color: cs.onSurface)),
            Text(' students',
                style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
            const SizedBox(width: 14),
            Icon(Icons.timer_outlined, size: 14, color: cs.onSurfaceVariant),
            const SizedBox(width: 4),
            Text('ETA ${kBusEmpty}',
                style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
            const Spacer(),
            Text(busAgeLabel(age),
                style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant)),
            Icon(Icons.chevron_right, size: 15, color: cs.primary),
          ]),
        ]),
      ),
    );
  }
}
