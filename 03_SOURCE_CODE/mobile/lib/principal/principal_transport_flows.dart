import 'package:flutter/material.dart';

import '../api.dart';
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

/// 5 · TRIPS — no trip endpoint exists for the school app: honest blocked.
Future<void> openTrips(BuildContext context, Map<String, dynamic> d) {
  return showBlockedDialog(
    context,
    'Trip history · ${d['name'] ?? '—'}',
    'Trip history is not tracked yet. The backend has no school-side trip list '
    'endpoint (only the driver app’s own trip actions), so no trip rows are '
    'shown here.',
  );
}

/// 6 · TRANSPORT STUDENTS — no route-wise student list endpoint: honest blocked.
Future<void> openTransportStudents(
    BuildContext context, Map<String, dynamic> d) {
  return showBlockedDialog(
    context,
    'Transport students',
    'A route-wise student list is not exposed yet. The backend has per-student '
    'bus reads (GET /parent/transport, GET /student/transport) but no list of '
    'every student on a route, so nothing is shown here.',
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

