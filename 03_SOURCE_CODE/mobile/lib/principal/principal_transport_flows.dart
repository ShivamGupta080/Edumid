import 'package:flutter/material.dart';

import '../api.dart';
import '../core/transport/bus_live.dart';
import '../core/widgets/bus_live_map.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// TRANSPORT driver-action flows (C2 · K · prototype transport chips):
/// view-driver, assign-vehicle, assign-route, view-gps, view-trips,
/// transport-students. Faithful to the prototype's 6 chips per driver card
/// (lines 5045-5050). The prototype's handlers are snackbar mocks; here they
/// are real bottom-sheet flows so the interactions land (assign actually
/// updates the card via the onAssign callbacks).

/// Shared compact bottom-sheet container (matches the principal app style).
Future<void> prShowSheet(
  BuildContext context, {
  required String title,
  required List<Widget> children,
  Color? accent,
}) {
  final cs = Theme.of(context).colorScheme;
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (context) {
      final sheet = Container(
        constraints: BoxConstraints(
            maxHeight: MediaQuery.of(context).size.height * 0.82),
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Center(
                child: Container(
                  width: 44,
                  height: 5,
                  decoration: BoxDecoration(
                    color: cs.outlineVariant,
                    borderRadius: BorderRadius.circular(3),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(title,
                  style: TextStyle(
                      fontSize: M3Type.sectionHead,
                      fontWeight: FontWeight.w700,
                      color: accent ?? cs.onSurface)),
              const SizedBox(height: 16),
              ...children,
            ],
          ),
        ),
      );
      return sheet;
    },
  );
}

/// 1 · VIEW DRIVER — the LIVE registry row (GET /transport/drivers) only.
/// Every field is a real server column; a null renders `—`.
Future<void> openDriverProfile(BuildContext context, Map<String, dynamic> d) {
  final cs = Theme.of(context).colorScheme;
  return prShowSheet(
    context,
    title: '${d['name'] ?? '—'}',
    accent: cs.primary,
    children: [
      Row(
        children: [
          PrPill('${d['status'] ?? '—'}'),
          const SizedBox(width: 8),
          StatusChip('GPS ${d['gps_enabled'] == true ? 'on' : 'off'}', dot: true),
        ],
      ),
      const SizedBox(height: 12),
      _kv('Driver code', '${d['driver_code'] ?? '—'}'),
      _kv('Mobile', '${d['mobile'] ?? '—'}'),
      _kv('License', '${d['license'] ?? '—'}'),
      _kv('Vehicle', '${d['vehicle'] ?? '—'}'),
      _kv('Route', '${d['route'] ?? '—'}'),
      Text('Registry row from GET /transport/drivers (D-80 school-authority '
          'read). Trip history and GPS position are not part of this row.',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
    ],
  );
}

/// 2 · ASSIGN VEHICLE — REAL `PATCH /transport/drivers/:id` `{vehicle}`.
/// The backend has no vehicle list endpoint, so the sheet takes the bus
/// number/name directly instead of inventing a picker list.
Future<void> openAssignVehicle(
  BuildContext context,
  Api api,
  Map<String, dynamic> d,
  Future<void> Function() onDone,
) =>
    _assignDialog(context, api, d, 'vehicle', 'Assign vehicle',
        'Vehicle / bus number', 'e.g. Bus 4 · UP16-1234', onDone);

/// 3 · ASSIGN ROUTE — REAL `PATCH /transport/drivers/:id` `{route}`.
/// No route-list endpoint exists, so the route label is entered directly.
Future<void> openAssignRoute(
  BuildContext context,
  Api api,
  Map<String, dynamic> d,
  Future<void> Function() onDone,
) =>
    _assignDialog(context, api, d, 'route', 'Assign route', 'Route name',
        'e.g. Route 3 · Sector 12', onDone);

/// Shared real-assignment dialog for a driver registry field.
Future<void> _assignDialog(
  BuildContext context,
  Api api,
  Map<String, dynamic> d,
  String field,
  String title,
  String label,
  String hint,
  Future<void> Function() onDone,
) async {
  final cs = Theme.of(context).colorScheme;
  final id = '${d['id'] ?? ''}';
  if (id.isEmpty) {
    await showBlockedDialog(context, title,
        'This driver row carries no server id, so the assignment cannot be saved.');
    return;
  }
  final ctrl = TextEditingController(text: '${d[field] ?? ''}');
  // BW2: GET /transport/routes gives the live route list, so the route field
  // becomes a picker of route labels that really exist in this school instead
  // of a blind free-text box. Empty list = honest reason from `meta.reason`.
  var routeNames = const <String>[];
  String? routesNote;
  if (field == 'route') {
    try {
      final env = await api.transportRoutesEnvelope();
      routeNames = ((env['data'] as List?) ?? const [])
          .whereType<Map>()
          .map((r) => '${r['name'] ?? ''}')
          .where((s) => s.isNotEmpty)
          .toList(growable: false);
      final meta = env['meta'];
      if (routeNames.isEmpty) {
        routesNote =
            'No route label is recorded yet for this school'
            '${meta is Map && meta['reason'] != null ? ' (${meta['reason']})' : ''} — '
            'type the first one; it shows in GET /transport/routes afterwards.';
      }
    } catch (_) {
      routesNote =
          'The live route list (GET /transport/routes) could not be read — type the label.';
    }
  }
  final value = await showDialog<String>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setDlg) => AlertDialog(
        title: Text(title),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Driver · ${d['name'] ?? '—'}',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
            const SizedBox(height: 12),
            if (routeNames.isNotEmpty) ...[
              DropdownButtonFormField<String>(
                value: null,
                isExpanded: true,
                hint: const Text('Pick an existing route'),
                decoration: const InputDecoration(
                    labelText: 'Existing routes',
                    border: OutlineInputBorder()),
                items: [
                  for (final n in routeNames)
                    DropdownMenuItem(value: n, child: Text(n)),
                ],
                onChanged: (v) {
                  if (v != null) setDlg(() => ctrl.text = v);
                },
              ),
              const SizedBox(height: 10),
            ],
            TextField(
              controller: ctrl,
              autofocus: true,
              decoration: InputDecoration(
                labelText: label,
                hintText: hint,
                border: const OutlineInputBorder(),
              ),
            ),
            if (routesNote != null) ...[
              const SizedBox(height: 8),
              Text(routesNote,
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ],
            const SizedBox(height: 10),
            Text('Saved on the server (PATCH /transport/drivers/:id) and audited '
                'as transport.driver.bind.',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
              child: const Text('Save')),
        ],
      ),
    ),
  );
  if (value == null || value.isEmpty || !context.mounted) return;
  try {
    await api.bindTransportDriver(id, {field: value});
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$label saved on the server: $value')));
    await onDone();
  } catch (e) {
    if (!context.mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text('Could not save $label: $e')));
  }
}

/// 4 · LIVE GPS — honest state (the map screen owns the real poll).
Future<void> openLiveGps(BuildContext context, Map<String, dynamic> d) {
  final cs = Theme.of(context).colorScheme;
  final on = d['gps_enabled'] == true;
  return prShowSheet(
    context,
    title: 'Live GPS · ${d['name'] ?? '—'}',
    accent: on ? cs.primary : cs.error,
    children: [
      if (on)
        Text('GPS is enabled for this driver. Open the live map from the '
            'Transport screen — it polls GET /transport/locations.',
            style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant))
      else ...[
        Row(
          children: [
            Icon(Icons.gps_off_outlined, size: 20, color: cs.error),
            const SizedBox(width: 8),
            Expanded(
              child: Text('GPS not enabled on this vehicle',
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w600,
                      color: cs.error)),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Text('Ask the driver to enable location from the Driver app, then the '
            'live position and route replay appear here.',
            style: TextStyle(
                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
      ],
    ],
  );
}

/// 5 · TRIPS — the driver's LIVE trip(s), read from the SAME fleet endpoint the
/// Live tracking screen polls (`GET /transport/live`, campus-scoped server
/// side). The backend records trip start/end (driver side) and the live fleet
/// row, but exposes no trip-HISTORY list, so this sheet shows the trips that
/// are on the road right now and says exactly that — never a fabricated
/// history row. Backend ask (handed over, not faked): `GET /transport/trips`.
Future<void> openTrips(
    BuildContext context, Api api, Map<String, dynamic> d) async {
  final cs = Theme.of(context).colorScheme;
  final name = '${d['name'] ?? ''}'.trim();
  final vehicle = '${d['vehicle'] ?? ''}'.trim();
  var mine = const <BusLiveView>[];
  String? error;
  try {
    final views = busFleetViewsFromBody(await api.transportLiveFleet());
    mine = views
        .where((v) =>
            (name.isNotEmpty && (v.driverName ?? '').trim() == name) ||
            (vehicle.isNotEmpty && (v.vehicle ?? '').trim() == vehicle))
        .toList(growable: false);
  } catch (e) {
    error = '$e';
  }
  if (!context.mounted) return;
  await prShowSheet(
    context,
    title: 'Trips · ${name.isEmpty ? kBusEmpty : name}',
    children: [
      if (error != null)
        Text('Fleet read failed: $error',
            style: TextStyle(fontSize: M3Type.small, color: cs.error))
      else if (mine.isEmpty)
        Text(
          'No trip is running for this driver right now. '
          'A trip appears here the moment the driver app starts one.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        )
      else
        for (final t in mine)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.directions_bus_outlined, color: cs.primary),
            title: Text('${t.vehicle ?? kBusEmpty} · ${t.route ?? kBusEmpty}'),
            subtitle: Text(
                'Live · ${t.studentCount ?? 0} students · last fix '
                '${busAgeLabel(t.fix?.ageSeconds)}'),
            trailing: BusStatusChip(
                status: t.status, ageSeconds: t.fix?.ageSeconds, compact: true),
          ),
      const SizedBox(height: 8),
      Text(
        'Only the trips running right now are listed — the backend keeps no '
        'school-side trip history (handed to the backend as GET /transport/trips).',
        style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
      ),
    ],
  );
}

/// 6 · TRANSPORT STUDENTS — REAL `GET /transport/routes`: every route label in
/// this school with the LIVE number of students assigned to it
/// (`student_transport_assignments`). The driver's own route is highlighted.
/// Per-student names are not exposed by that read, so none are invented.
Future<void> openTransportStudents(
    BuildContext context, Api api, Map<String, dynamic> d) async {
  final cs = Theme.of(context).colorScheme;
  var rows = const <Map<String, dynamic>>[];
  String? error;
  String? reason;
  try {
    final env = await api.transportRoutesEnvelope();
    rows = ((env['data'] as List?) ?? const [])
        .whereType<Map>()
        .map((r) => Map<String, dynamic>.from(r))
        .toList(growable: false);
    final meta = env['meta'];
    if (rows.isEmpty && meta is Map && meta['reason'] != null) {
      reason = '${meta['reason']}';
    }
  } catch (e) {
    error = '$e';
  }
  if (!context.mounted) return;
  final own = '${d['route'] ?? ''}'.trim();
  final total = rows.fold<int>(
      0, (s, r) => s + ((r['studentCount'] is num) ? (r['studentCount'] as num).toInt() : 0));
  await prShowSheet(
    context,
    title: 'Transport students',
    children: [
      if (error != null)
        Text('Route read failed: $error',
            style: TextStyle(fontSize: M3Type.small, color: cs.error))
      else if (rows.isEmpty)
        Text(
          reason == null
              ? 'No route label is recorded yet, so no student is mapped to a '
                  'route in this school.'
              : 'No route label is recorded yet ($reason).',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        )
      else ...[
        Text('$total students mapped across ${rows.length} route(s)',
            style: TextStyle(
                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 8),
        for (final r in rows)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.route_outlined,
                color: (own.isNotEmpty && '${r['name'] ?? ''}' == own)
                    ? cs.primary
                    : cs.outline),
            title: Text('${r['name'] ?? kBusEmpty}'),
            subtitle: Text([
              '${(r['studentCount'] is num) ? (r['studentCount'] as num).toInt() : 0} students',
              if (r['vehicles'] is List && (r['vehicles'] as List).isNotEmpty)
                (r['vehicles'] as List).join(', '),
            ].join(' · ')),
            trailing: (own.isNotEmpty && '${r['name'] ?? ''}' == own)
                ? StatusChip('This driver', dot: true)
                : null,
          ),
        const SizedBox(height: 6),
        Text(
          'Counts come from GET /transport/routes (live). Per-student names for '
          'a route are not exposed by that read, so none are listed here.',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant),
        ),
      ],
    ],
  );
}

// ---------- helpers ----------

/// Row helper for the profile sheet.
Widget _kv(String k, String v) {
  return Builder(
    builder: (context) {
      final cs = Theme.of(context).colorScheme;
      return Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Row(
          children: [
            SizedBox(
              width: 108,
              child: Text(k,
                  style: TextStyle(
                      fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
            ),
            Expanded(
              child: Text(v,
                  style: TextStyle(
                      fontSize: M3Type.listSub,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
          ],
        ),
      );
    },
  );
}

/// Mock GPS map card (deterministic route line + bus marker + school marker).
/// REMOVED in principal wave-2: the mock map claimed a live position it never
/// had. The real map is `LiveTrackingScreen` (polls GET /transport/locations).

