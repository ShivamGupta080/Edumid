import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../api.dart';

/// LIVE GPS TRACKING (real). Renders every GPS-enabled driver's LATEST fix on an
/// OpenStreetMap (flutter_map — no API key) and POLLS the backend every 5s so the
/// buses MOVE as drivers report positions.
///
/// Data source is REAL: GET /transport/locations (client-scoped) returns the
/// latest GPS fix per driver from the `driver_locations` table, written by the
/// driver device (POST /transport/locations). A fix older than 60s is flagged
/// `stale` (driver likely out of coverage) and its marker dims.
///
/// Demo note: with no driver app reporting yet, the positions only move when
/// something POSTs a fix (the seeded demo drivers post via a simulator). The
/// map + polling pipeline is real; once the driver app reports, these are true
/// live positions.
class LiveTrackingScreen extends StatefulWidget {
  const LiveTrackingScreen({super.key, required this.api, this.onBack});
  final Api api;
  final VoidCallback? onBack;

  @override
  State<LiveTrackingScreen> createState() => _LiveTrackingScreenState();
}

class _LiveTrackingScreenState extends State<LiveTrackingScreen> {
  List<dynamic> _rows = [];
  bool _loading = true;
  String? _error;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _load();
    // Poll every 5s — the "live" movement comes from drivers POSTing new fixes.
    _timer = Timer.periodic(const Duration(seconds: 5), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final rows = await widget.api.transportLocations();
      if (!mounted) return;
      setState(() { _rows = rows; _loading = false; _error = null; });
    } catch (e) {
      if (!mounted) return;
      setState(() { _loading = false; _error = 'Live tracking unavailable (${e.toString().split(' ').first})'; });
    }
  }

  /// Fix-bearing rows (have a lat/lng) — these become map markers.
  List<Map<String, dynamic>> get _fixes =>
      _rows.where((r) => (r as Map)['lat'] != null && r['lng'] != null).cast<Map<String, dynamic>>().toList();

  LatLng get _center {
    final f = _fixes;
    if (f.isEmpty) return const LatLng(28.5355, 77.3910); // demo school area
    final lat = f.fold<double>(0, (a, r) => a + ((r['lat'] as num).toDouble())) / f.length;
    final lng = f.fold<double>(0, (a, r) => a + ((r['lng'] as num).toDouble())) / f.length;
    return LatLng(lat, lng);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final liveCount = _fixes.where((r) => r['stale'] != true).length;
    return Scaffold(
      backgroundColor: cs.surface,
      body: SafeArea(
        child: Column(
          children: [
            _header(context, cs, liveCount),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _error != null && _fixes.isEmpty
                      ? _ErrorPane(message: _error!, onRetry: _load)
                      : Column(
                          children: [
                            Expanded(child: _map(cs)),
                            _driverStrip(cs),
                          ],
                        ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _header(BuildContext context, ColorScheme cs, int liveCount) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 8, 16, 8),
      child: Row(
        children: [
          IconButton(
            icon: const Icon(Icons.arrow_back),
            onPressed: () {
              if (widget.onBack != null) widget.onBack!();
              Navigator.of(context).maybePop();
            },
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Live GPS tracking',
                    style: TextStyle(
                        fontSize: M3Type.sectionHead,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                Row(
                  children: [
                    Icon(Icons.my_location, size: 14, color: cs.primary),
                    const SizedBox(width: 4),
                    Text('$liveCount of ${_fixes.length} buses live · refreshes every 5s',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ],
                ),
              ],
            ),
          ),
          StatusChip(_loading ? '…' : 'LIVE', dot: true),
        ],
      ),
    );
  }

  Widget _map(ColorScheme cs) {
    return FlutterMap(
      options: MapOptions(
        initialCenter: _center,
        initialZoom: 13,
        interactionOptions: const InteractionOptions(
            flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
      ),
      children: [
        TileLayer(
          urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          userAgentPackageName: 'com.edumid.principal',
        ),
        MarkerLayer(
          markers: [
            for (final r in _fixes)
              Marker(
                point: LatLng((r['lat'] as num).toDouble(), (r['lng'] as num).toDouble()),
                width: 120,
                height: 52,
                alignment: Alignment.topCenter,
                child: _BusMarker(
                  name: '${r['name']}',
                  vehicle: '${r['vehicle'] ?? '—'}',
                  stale: r['stale'] == true,
                  accent: cs.primary,
                ),
              ),
          ],
        ),
        RichAttributionWidget(
          attributions: [TextSourceAttribution('OpenStreetMap')],
        ),
      ],
    );
  }

  /// Horizontal strip of the tracked drivers under the map.
  Widget _driverStrip(ColorScheme cs) {
    return Container(
      height: 148,
      decoration: BoxDecoration(
        color: cs.surface,
        border: Border(top: BorderSide(color: cs.outlineVariant)),
      ),
      child: _rows.isEmpty
          ? Center(
              child: Text('No drivers in your school registry.',
                  style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)))
          : ListView.separated(
              padding: const EdgeInsets.all(12),
              itemCount: _rows.length,
              separatorBuilder: (_, __) => const SizedBox(width: 10),
              scrollDirection: Axis.horizontal,
              itemBuilder: (context, i) {
                final r = _rows[i] as Map;
                final hasFix = r['lat'] != null && r['lng'] != null;
                final stale = r['stale'] == true;
                final label = !hasFix
                    ? 'GPS off'
                    : (stale ? 'Stale' : 'LIVE');
                final color = !hasFix
                    ? cs.outlineVariant
                    : (stale ? cs.tertiary : cs.primary);
                return Container(
                  width: 200,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: cs.outlineVariant),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text('${r['name']}',
                                style: TextStyle(
                                    fontSize: M3Type.listTitle,
                                    fontWeight: FontWeight.w600,
                                    color: cs.onSurface),
                                overflow: TextOverflow.ellipsis),
                          ),
                          StatusChip(label, dot: true),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text('${r['vehicle'] ?? 'No vehicle'} · route ${r['route'] ?? '—'}',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      const Spacer(),
                      if (hasFix)
                        Text(
                          '${(r['lat'] as num).toStringAsFixed(4)}, '
                          '${(r['lng'] as num).toStringAsFixed(4)}\n'
                          '${r['speed'] != null ? '${(r['speed'] as num).toStringAsFixed(1)} m/s' : ''}',
                          style: TextStyle(
                              fontSize: M3Type.tiny,
                              fontWeight: FontWeight.w600,
                              color: color),
                        )
                      else
                        Text('No fix reported',
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                    ],
                  ),
                );
              },
            ),
    );
  }
}

/// A bus marker pin (icon + name label). Dims when the fix is stale.
class _BusMarker extends StatelessWidget {
  final String name;
  final String vehicle;
  final bool stale;
  final Color accent;
  const _BusMarker({
    required this.name,
    required this.vehicle,
    required this.stale,
    required this.accent,
  });

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final c = stale ? cs.outline : accent;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
          decoration: BoxDecoration(
            color: cs.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: c, width: 1.5),
            boxShadow: const [
              BoxShadow(blurRadius: 6, color: Colors.black26, offset: Offset(0, 2)),
            ],
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.directions_bus, size: 18, color: c),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  name.split(' ').first,
                  style: TextStyle(
                      fontSize: M3Type.tiny,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
        Icon(Icons.arrow_drop_down, size: 16, color: c),
      ],
    );
  }
}

class _ErrorPane extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;
  const _ErrorPane({required this.message, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.gpp_bad_outlined, size: 40, color: cs.error),
            const SizedBox(height: 12),
            Text(message,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            FilledButton.tonal(onPressed: onRetry, child: const Text('Retry')),
          ],
        ),
      ),
    );
  }
}
