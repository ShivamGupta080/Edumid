/// LIVE BUS MAP — the ONE shared map for every viewer role
/// (owner request 2026-12-21: parent + student + principal).
///
/// Stack: `flutter_map` 7 + OpenStreetMap raster tiles — NO API key, no key to
/// leak, nothing paid. What is drawn comes only from [BusLiveView]:
///   • the bus marker (rotated by the server's `heading`),
///   • the school marker (only when the server sent lat/lng),
///   • the route polyline (only when route stops carry coordinates),
///   • the "Last updated Xs ago" chip.
///
/// HONESTY (C28/B3/C75):
///   • No fix → no map guess. When this session saw a real fix earlier, it is
///     drawn as a DASHED "last known" marker and labelled as such.
///   • The bus never animates on its own: the marker only moves when a NEW
///     server fix arrives (one poll = one possible position change).
///
/// MOTION GATE: the marker's pulse ring runs only on `PerfTier.full`
/// ([MotionProfile]) — Ultra/low tiers and `reduce` motion get a static marker.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../perf/motion_profile.dart';
import '../perf/perf_governor.dart';
import '../theme/hermes_theme.dart';
import '../transport/bus_live.dart';

/// Prototype tone palette (same values as `kToneColor` in
/// `principal/principal_extras.dart`, taken from the prototype's
/// `--green/--amber/--red` tokens). Status colours are shared across roles.
const Color kBusLiveGreen = Color(0xFF22C55E);
const Color kBusStaleAmber = Color(0xFFF59E0B);
const Color kBusNoSignalGrey = Color(0xFF8A93A8);

/// The colour of a status dot/label.
Color busStatusColor(BusLiveStatus status, ColorScheme cs) => switch (status) {
      BusLiveStatus.live => kBusLiveGreen,
      BusLiveStatus.stale => kBusStaleAmber,
      BusLiveStatus.noSignal => cs.outline,
    };

/// The prototype-style status pill: green dot "Live" / amber
/// "Signal weak · 2m ago" / grey "No signal".
class BusStatusChip extends StatelessWidget {
  const BusStatusChip({
    super.key,
    required this.status,
    this.ageSeconds,
    this.compact = false,
  });

  final BusLiveStatus status;
  final int? ageSeconds;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final c = busStatusColor(status, cs);
    final label = busStatusLabel(status, ageSeconds);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 8 : 11, vertical: compact ? 3 : 5),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: c.withOpacity(0.55)),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
          width: compact ? 6 : 8,
          height: compact ? 6 : 8,
          decoration: BoxDecoration(color: c, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: TextStyle(
            fontSize: compact ? 10.5 : 11.5,
            fontWeight: FontWeight.w700,
            color: cs.onSurface,
          ),
        ),
      ]),
    );
  }
}

/// The "Last updated Xs ago" chip that sits over the map.
class BusLastUpdatedChip extends StatelessWidget {
  const BusLastUpdatedChip({super.key, required this.ageSeconds, this.offline = false});
  final int? ageSeconds;
  final bool offline;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(offline ? Icons.cloud_off : Icons.schedule,
            size: 13, color: offline ? cs.error : cs.onSurfaceVariant),
        const SizedBox(width: 5),
        Text(
          offline ? 'Offline · retrying' : busLastUpdatedLabel(ageSeconds),
          style: TextStyle(
            fontSize: 10.5,
            fontWeight: FontWeight.w600,
            color: offline ? cs.error : cs.onSurfaceVariant,
          ),
        ),
      ]),
    );
  }
}

/// The bus marker: a rotated bus pin. Dashed (dotted) style when it is only the
/// session's LAST KNOWN position.
class BusMarker extends StatefulWidget {
  const BusMarker({
    super.key,
    required this.status,
    this.heading,
    this.lastKnownOnly = false,
    this.size = 40,
  });

  final BusLiveStatus status;
  final double? heading;
  final bool lastKnownOnly;
  final double size;

  @override
  State<BusMarker> createState() => _BusMarkerState();
}

class _BusMarkerState extends State<BusMarker> with SingleTickerProviderStateMixin {
  AnimationController? _pulse;

  bool _mayPulse(BuildContext c) {
    final m = MotionProfile.of(c);
    // Pulse ONLY on the Full tier with motion enabled (Ultra/low = static).
    return m.enabled && !m.reduce && m.tier == PerfTier.full &&
        widget.status == BusLiveStatus.live;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final may = _mayPulse(context);
    if (may && _pulse == null) {
      _pulse = AnimationController(vsync: this, duration: const Duration(seconds: 2))..repeat();
    } else if (!may && _pulse != null) {
      _pulse!.dispose();
      _pulse = null;
    }
  }

  @override
  void dispose() {
    _pulse?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final c = busStatusColor(widget.status, cs);
    final s = widget.size;
    final heading = widget.heading;
    final pin = Container(
      width: s,
      height: s,
      decoration: BoxDecoration(
        color: widget.lastKnownOnly ? cs.surfaceContainerHighest : c,
        shape: BoxShape.circle,
        border: Border.all(
          color: widget.lastKnownOnly ? c : cs.surface,
          width: widget.lastKnownOnly ? 2 : 3,
          style: widget.lastKnownOnly ? BorderStyle.solid : BorderStyle.solid,
        ),
        boxShadow: [BoxShadow(color: c.withOpacity(0.35), blurRadius: 10)],
      ),
      child: Icon(
        widget.lastKnownOnly ? Icons.location_history : Icons.directions_bus,
        size: s * 0.52,
        color: widget.lastKnownOnly ? c : cs.onPrimary,
      ),
    );
    final rotated = heading == null
        ? pin
        // The bus pin itself is round; the ARROW shows the server heading.
        : Stack(alignment: Alignment.center, children: [
            pin,
            Positioned(
              top: -2,
              child: Transform.rotate(
                angle: heading * math.pi / 180,
                child: Icon(Icons.navigation, size: s * 0.42, color: cs.onPrimary),
              ),
            ),
          ]);

    final p = _pulse;
    if (p == null) return rotated;
    return AnimatedBuilder(
      animation: p,
      builder: (context, child) {
        final t = p.value;
        return Stack(alignment: Alignment.center, children: [
          Container(
            width: s * (1 + 0.9 * t),
            height: s * (1 + 0.9 * t),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: c.withOpacity(0.30 * (1 - t)),
            ),
          ),
          child!,
        ]);
      },
      child: rotated,
    );
  }
}

/// The shared live map card. Renders the honest empty state when there is not a
/// single real coordinate to draw (no tiles, no guess).
class BusLiveMap extends StatefulWidget {
  const BusLiveMap({
    super.key,
    required this.view,
    this.height = 260,
    this.showLastUpdated = true,
    this.offline = false,
    this.ageSeconds,
    this.dimStops = false,
    this.emptyTitle,
  });

  final BusLiveView view;
  final double height;
  final bool showLastUpdated;

  /// Last poll failed — the chip says "Offline · retrying".
  final bool offline;

  /// Seconds since the last successful poll (falls back to the fix age).
  final int? ageSeconds;

  /// Fleet view: the stop list belongs to one child, not the fleet.
  final bool dimStops;
  final String? emptyTitle;

  @override
  State<BusLiveMap> createState() => _BusLiveMapState();
}

class _BusLiveMapState extends State<BusLiveMap> {
  final MapController _map = MapController();

  @override
  void didUpdateWidget(covariant BusLiveMap old) {
    super.didUpdateWidget(old);
    // New server data → re-fit the camera (a position change is real data, not
    // an animation: the marker jumps to where the server says it is).
    final a = _fitPoints(old.view).length;
    final b = _fitPoints(widget.view).length;
    final moved = old.view.fix?.lat != widget.view.fix?.lat ||
        old.view.fix?.lng != widget.view.fix?.lng;
    if (a != b || moved) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        final pts = _fitPoints(widget.view);
        if (pts.length < 2) return;
        _map.fitCamera(CameraFit.coordinates(
          coordinates: pts,
          padding: const EdgeInsets.all(44),
        ));
      });
    }
  }

  List<LatLng> _fitPoints(BusLiveView v) {
    final pts = <LatLng>[];
    final f = v.drawableFix;
    if (f != null) pts.add(LatLng(f.lat, f.lng));
    final s = v.school;
    if (s != null && s.hasPoint) pts.add(LatLng(s.lat!, s.lng!));
    if (!widget.dimStops) {
      for (final st in v.mappedStops) {
        pts.add(LatLng(st.lat!, st.lng!));
      }
    }
    return pts;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final v = widget.view;
    final fix = v.drawableFix;
    final pts = _fitPoints(v);

    if (fix == null || pts.isEmpty) {
      return Container(
        height: widget.height,
        decoration: BoxDecoration(
          color: cs.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Icon(Icons.location_off_outlined, size: 30, color: cs.outline),
              const SizedBox(height: 8),
              Text(
                widget.emptyTitle ?? 'No live position yet',
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 4),
              Text(
                'Server ne is bus ka koi GPS fix nahi bheja — map par koi '
                'dummy position nahi dikhayi ja rahi.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant),
              ),
            ]),
          ),
        ),
      );
    }

    final bus = LatLng(fix.lat, fix.lng);
    final stops = widget.dimStops ? const <BusStop>[] : v.mappedStops;
    final polylinePts = stops.map((s) => LatLng(s.lat!, s.lng!)).toList(growable: false);
    final live = v.status == BusLiveStatus.live;

    return ClipRRect(
      borderRadius: BorderRadius.circular(18),
      child: SizedBox(
        height: widget.height,
        child: Stack(children: [
          FlutterMap(
            mapController: _map,
            options: MapOptions(
              initialCenter: bus,
              initialZoom: 15,
              initialCameraFit: pts.length > 1
                  ? CameraFit.coordinates(
                      coordinates: pts, padding: const EdgeInsets.all(44))
                  : null,
              interactionOptions: const InteractionOptions(
                  flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.edumid.app',
              ),
              if (polylinePts.length > 1)
                PolylineLayer(polylines: [
                  Polyline(
                    points: polylinePts,
                    strokeWidth: live ? 5 : 3.5,
                    color: live ? cs.primary : cs.outline,
                    // A route we cannot currently confirm is drawn dashed.
                    pattern: live
                        ? const StrokePattern.solid()
                        : StrokePattern.dashed(segments: const [10, 8]),
                    borderStrokeWidth: 1.5,
                    borderColor: cs.surface,
                  ),
                ]),
              MarkerLayer(markers: [
                if (v.school != null && v.school!.hasPoint)
                  Marker(
                    point: LatLng(v.school!.lat!, v.school!.lng!),
                    width: 34,
                    height: 34,
                    child: Tooltip(
                      message: v.school!.name ?? 'School',
                      child: Container(
                        decoration: BoxDecoration(
                          color: cs.secondaryContainer,
                          shape: BoxShape.circle,
                          border: Border.all(color: cs.secondary, width: 2),
                        ),
                        child: Icon(Icons.school, size: 17, color: cs.onSecondaryContainer),
                      ),
                    ),
                  ),
                for (final s in stops)
                  Marker(
                    point: LatLng(s.lat!, s.lng!),
                    width: 18,
                    height: 18,
                    child: Container(
                      decoration: BoxDecoration(
                        color: cs.surface,
                        shape: BoxShape.circle,
                        border: Border.all(color: cs.primary, width: 2.5),
                      ),
                    ),
                  ),
                Marker(
                  point: bus,
                  width: 70,
                  height: 70,
                  child: BusMarker(
                    status: v.status,
                    heading: fix.heading,
                    lastKnownOnly: v.showsLastKnownOnly,
                  ),
                ),
              ]),
              RichAttributionWidget(
                alignment: AttributionAlignment.bottomLeft,
                attributions: [TextSourceAttribution('OpenStreetMap')],
              ),
            ],
          ),
          if (widget.showLastUpdated)
            Positioned(
              top: 8,
              left: 8,
              child: BusLastUpdatedChip(
                ageSeconds: widget.ageSeconds ?? fix.ageSeconds,
                offline: widget.offline,
              ),
            ),
          if (v.showsLastKnownOnly)
            Positioned(
              bottom: 8,
              left: 8,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: cs.surfaceContainerHigh,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: cs.outlineVariant),
                ),
                child: Text('Last known position',
                    style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant)),
              ),
            ),
        ]),
      ),
    );
  }
}

/// The palette's glass surface used by the viewer sheets (kept here so every
/// role's viewer reads the same token).
Color busGlass(BuildContext c) =>
    (Theme.of(c).extension<HermesExt>() ?? HermesExt.light).glass;
