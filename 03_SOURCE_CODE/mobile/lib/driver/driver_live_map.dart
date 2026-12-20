/// Driver LIVE map + GPS readout (owner request 2026-12-21).
///
/// Reuses the project's flutter_map 7 + OpenStreetMap tiles (no API key) — the
/// same stack the principal's LiveTrackingScreen uses. What is drawn is the
/// DRIVER'S OWN trip: the recorded trail of this trip is the route line, and the
/// bus marker is the latest device fix. Nothing is invented: no fix yet means an
/// honest empty card, and on Flutter web (no background GPS) the card says
/// "Live tracking sirf mobile app me".
library;

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import 'trip/driver_location_service.dart';
import 'trip/trip_state.dart';

/// Immutable UI snapshot of the live trip. Screens take THIS, never the
/// ChangeNotifier, so a widget test can render them from a plain value.
class DriverTripView {
  const DriverTripView({
    this.phase = TripPhase.idle,
    this.tripId,
    this.startedAt,
    this.endedAt,
    this.route,
    this.vehicle,
    this.supported = true,
    this.gpsOk = false,
    this.speedKmh = 0,
    this.sent = 0,
    this.queued = 0,
    this.statusText = 'GPS ok · pehla fix aa raha hai',
    this.blockedCode,
    this.trail = const <GpsFix>[],
    this.lastFix,
    this.busy = false,
    this.error,
    this.usesService = true,
  });

  factory DriverTripView.of(DriverLocationService s) => DriverTripView(
        phase: s.phase,
        tripId: s.state.tripId,
        startedAt: s.state.startedAt,
        endedAt: s.state.endedAt,
        route: s.state.route,
        vehicle: s.state.vehicle,
        supported: s.supported,
        gpsOk: s.gpsOk,
        speedKmh: s.speedKmh,
        sent: s.sent,
        queued: s.queued,
        statusText: s.statusText,
        blockedCode: s.blockedCode,
        trail: s.trail,
        lastFix: s.lastFix,
        busy: s.busy,
        error: s.error,
        usesService: s.usesForegroundService,
      );

  final TripPhase phase;
  final String? tripId;
  final DateTime? startedAt;
  final DateTime? endedAt;
  final String? route;
  final String? vehicle;
  final bool supported;
  final bool gpsOk;
  final double speedKmh;
  final int sent;
  final int queued;
  final String statusText;
  final String? blockedCode;
  final List<GpsFix> trail;
  final GpsFix? lastFix;
  final bool busy;
  final String? error;
  final bool usesService;

  bool get isActive => phase == TripPhase.active;
  String get statusLabel => switch (phase) {
        TripPhase.active => 'Active',
        TripPhase.ended => 'Completed',
        TripPhase.idle => 'Not Started',
      };

  static String hhmm(DateTime? t) => t == null
      ? '—'
      : '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

  String get startTime => startedAt == null ? '— (not started)' : hhmm(startedAt);
  String get endTime => endedAt == null ? '—' : hhmm(endedAt);

  /// '18.520400, 73.856700' — the prototype's "GPS lat, lng" timeline value.
  String? get gpsCoords => lastFix == null
      ? null
      : '${lastFix!.lat.toStringAsFixed(6)}, ${lastFix!.lng.toStringAsFixed(6)}';
}


/// The prototype's `.dr-gps` chip — now a REAL indicator: a pulsing dot only
/// while fixes are actually arriving.
class DriverGpsStatusChip extends StatelessWidget {
  const DriverGpsStatusChip({
    super.key,
    required this.ok,
    this.supported = true,
    this.onTap,
  });

  final bool ok;
  final bool supported;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final label = !supported ? 'Mobile only' : (ok ? 'GPS Active' : 'GPS Inactive');
    final color = ok ? cs.tertiary : cs.outline;
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: cs.surfaceContainerHigh,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (ok)
            _PulseDot(color: color)
          else
            Container(
              width: 8,
              height: 8,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
          const SizedBox(width: 6),
          Text(label, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
        ]),
      ),
    );
  }
}

/// The prototype's `animation:dr-pulse 2s infinite` dot.
class _PulseDot extends StatefulWidget {
  const _PulseDot({required this.color});
  final Color color;

  @override
  State<_PulseDot> createState() => _PulseDotState();
}

class _PulseDotState extends State<_PulseDot> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 2),
  )..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _c,
      builder: (context, _) {
        final t = _c.value;
        return Stack(alignment: Alignment.center, children: [
          Container(
            width: 8 + 8 * t,
            height: 8 + 8 * t,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: widget.color.withOpacity(0.35 * (1 - t)),
            ),
          ),
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(color: widget.color, shape: BoxShape.circle),
          ),
        ]);
      },
    );
  }
}

/// Speed + signal + upload counters (prototype `.dr-trip-band` numbers).
class DriverGpsReadout extends StatelessWidget {
  const DriverGpsReadout({
    super.key,
    required this.speedKmh,
    required this.gpsOk,
    required this.sent,
    required this.queued,
    required this.statusText,
    this.blockedCode,
    this.onRetryWrites,
  });

  final double speedKmh;
  final bool gpsOk;
  final int sent;
  final int queued;
  final String statusText;
  final String? blockedCode;
  final VoidCallback? onRetryWrites;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Text('${speedKmh.toStringAsFixed(0)}',
            style: TextStyle(
              fontSize: 30,
              fontWeight: FontWeight.w700,
              fontFamily: 'SpaceGrotesk',
              color: cs.onSurface,
            )),
        const SizedBox(width: 6),
        Padding(
          padding: const EdgeInsets.only(bottom: 6),
          child: Text('km/h',
              style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
        ),
        const Spacer(),
        Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text('$sent fixes sent', style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          if (queued > 0)
            Text('$queued queued (offline)',
                style: TextStyle(fontSize: 12, color: cs.error)),
        ]),
      ]),
      const SizedBox(height: 2),
      Text(statusText, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
      if (blockedCode != null) ...[
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: cs.errorContainer,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(children: [
            Icon(Icons.cloud_off, size: 16, color: cs.onErrorContainer),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                _blockedText(blockedCode!),
                style: TextStyle(fontSize: 12, color: cs.onErrorContainer),
              ),
            ),
            if (onRetryWrites != null)
              TextButton(onPressed: onRetryWrites, child: const Text('Retry')),
          ]),
        ),
      ],
    ]);
  }

  static String _blockedText(String code) => switch (code) {
        'LIVE_LOCATION_DISABLED' =>
          'Server par live location band hai (C75) — fixes local queue me hain, '
              'admin approve karega to khud flush ho jaayenge.',
        'NO_ACTIVE_TRIP' => 'Server par active trip nahi mili — trip dobara start karo.',
        'GPS_TIMEOUT' => 'GPS timeout — signal ka wait hai.',
        'FOREGROUND_SERVICE_FAILED' =>
          'Foreground service start nahi hua — app background me GPS ruk sakta hai.',
        'DRIVER_NOT_LINKED' => 'Ye login kisi driver row se linked nahi hai.',
        _ => 'Server ne fix reject kiya: $code',
      };
}

/// The prototype's `.dr-map` card: own trip trail + bus marker.
class DriverLiveMapCard extends StatelessWidget {
  const DriverLiveMapCard({
    super.key,
    required this.trail,
    required this.supported,
    required this.statusText,
    this.last,
    this.height = 220,
    this.onRetry,
  });

  final List<GpsFix> trail;
  final GpsFix? last;
  final bool supported;
  final String statusText;
  final double height;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      height: height,
      decoration: BoxDecoration(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: cs.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: !supported
          ? _honest(
              context,
              icon: Icons.phone_android,
              title: 'Live tracking sirf mobile app me',
              body: 'Browser me background GPS aur foreground service nahi hoti, '
                  'isliye web par bus live nahi dikhegi. Driver app (Android) '
                  'install karke trip start karo.',
            )
          : (trail.isEmpty || last == null)
              ? _honest(
                  context,
                  icon: Icons.gps_not_fixed,
                  title: 'Pehla GPS fix ka wait',
                  body: statusText,
                  retry: onRetry,
                )
              : _map(context, cs),
    );
  }

  Widget _honest(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String body,
    VoidCallback? retry,
  }) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.all(18),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 28, color: cs.primary),
          const SizedBox(height: 10),
          Text(title,
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Text(body, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          if (retry != null) ...[
            const SizedBox(height: 10),
            Align(
              alignment: Alignment.centerLeft,
              child: FilledButton.tonalIcon(
                onPressed: retry,
                icon: const Icon(Icons.refresh, size: 16),
                label: const Text('Retry'),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _map(BuildContext context, ColorScheme cs) {
    final pts = trail.map((f) => LatLng(f.lat, f.lng)).toList(growable: false);
    final center = pts.last;
    return FlutterMap(
      options: MapOptions(
        initialCenter: center,
        initialZoom: 16,
        interactionOptions: const InteractionOptions(
            flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
      ),
      children: [
        TileLayer(
          urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          userAgentPackageName: 'com.edumid.driver',
        ),
        if (pts.length > 1)
          PolylineLayer(polylines: [
            Polyline(
              points: pts,
              strokeWidth: 5,
              color: cs.primary,
              borderStrokeWidth: 1.5,
              borderColor: cs.surface,
            ),
          ]),
        MarkerLayer(markers: [
          Marker(
            point: center,
            width: 46,
            height: 46,
            alignment: Alignment.center,
            child: Container(
              decoration: BoxDecoration(
                color: cs.primary,
                shape: BoxShape.circle,
                border: Border.all(color: cs.onPrimary, width: 3),
                boxShadow: [
                  BoxShadow(color: cs.primary.withOpacity(0.4), blurRadius: 12),
                ],
              ),
              child: Icon(Icons.directions_bus, size: 22, color: cs.onPrimary),
            ),
          ),
        ]),
        RichAttributionWidget(
          attributions: [TextSourceAttribution('OpenStreetMap')],
        ),
      ],
    );
  }
}
