import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_data.dart';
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

/// 1 · VIEW DRIVER — driver profile sheet.
Future<void> openDriverProfile(BuildContext context, Map<String, dynamic> d) {
  final cs = Theme.of(context).colorScheme;
  final routeName = _routeName(d['route']);
  return prShowSheet(
    context,
    title: d['name'] as String,
    accent: cs.primary,
    children: [
      Row(
        children: [
          PrPill('${d['status']}'),
          const SizedBox(width: 8),
          StatusChip('GPS ${d['gps'] == true ? 'on' : 'off'}', dot: true),
        ],
      ),
      const SizedBox(height: 12),
      _kv('Driver ID', '${d['driverID']}'),
      _kv('Mobile', '${d['mobile']}'),
      _kv('License', '${d['license']}'),
      _kv('Vehicle', '${d['vehicle']}'),
      _kv('Route', routeName),
      _kv('Trips today', '${d['trips']}'),
    ],
  );
}

/// 2 · ASSIGN VEHICLE — bus picker (updates card via onAssign).
Future<void> openAssignVehicle(
  BuildContext context,
  Map<String, dynamic> d,
  void Function(String vehicle) onAssign,
) {
  final cs = Theme.of(context).colorScheme;
  final vehicles = PrData.routes.map((r) => r['bus'] as String).toList();
  return prShowSheet(
    context,
    title: 'Assign vehicle',
    children: [
      Text('Driver · ${d['name']}',
          style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
      const SizedBox(height: 10),
      for (final v in vehicles)
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: M3ListItem(
            icon: Icons.directions_bus_outlined,
            title: v,
            subtitle: v == d['vehicle'] ? 'Currently assigned' : 'Tap to assign',
            trailing: v == d['vehicle']
                ? const StatusChip('Assigned', dot: true)
                : null,
            onTap: () {
              onAssign(v);
              Navigator.of(context).pop();
            },
          ),
        ),
      Text('Assigning a vehicle here is a local demo action — the driver '
          'registry stays sample.',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
    ],
  );
}

/// 3 · ASSIGN ROUTE — route picker (updates card via onAssign).
Future<void> openAssignRoute(
  BuildContext context,
  Map<String, dynamic> d,
  void Function(String? routeId) onAssign,
) {
  final cs = Theme.of(context).colorScheme;
  return prShowSheet(
    context,
    title: 'Assign route',
    children: [
      Text('Driver · ${d['name']}',
          style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
      const SizedBox(height: 10),
      for (final r in PrData.routes)
        Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: M3ListItem(
            icon: Icons.route_outlined,
            title: r['name'],
            subtitle: '${r['bus']} · stop: ${r['stop']}',
            trailing: r['id'] == d['route']
                ? const StatusChip('Current', dot: true)
                : null,
            onTap: () {
              onAssign(r['id'] as String);
              Navigator.of(context).pop();
            },
          ),
        ),
      Padding(
        padding: const EdgeInsets.only(top: 4),
        child: M3ListItem(
          icon: Icons.block_outlined,
          title: 'No route',
          subtitle: 'Remove this driver from a route',
          onTap: () {
            onAssign(null);
            Navigator.of(context).pop();
          },
        ),
      ),
      Text('Route assignment is a local demo action — the transport registry '
          'stays sample.',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
    ],
  );
}

/// 4 · LIVE GPS — mock GPS card (deterministic, no google_maps dep).
Future<void> openLiveGps(BuildContext context, Map<String, dynamic> d) {
  final cs = Theme.of(context).colorScheme;
  final on = d['gps'] == true;
  return prShowSheet(
    context,
    title: 'Live GPS · ${d['name']}',
    accent: on ? cs.primary : cs.error,
    children: [
      if (on) ...[
        _GpsMap(driver: d),
        const SizedBox(height: 12),
        StatusChip('Tracking active · last update just now', dot: true),
      ] else ...[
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

/// 5 · TRIPS — today's trip history sheet.
Future<void> openTrips(BuildContext context, Map<String, dynamic> d) {
  final cs = Theme.of(context).colorScheme;
  final trips = _tripsFor(d);
  return prShowSheet(
    context,
    title: 'Trip history · ${d['name']}',
    children: [
      StatusChip('${trips.length} trips today', dot: true),
      const SizedBox(height: 12),
      if (trips.isEmpty)
        Text('No trips recorded today.',
            style: TextStyle(
                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
      for (final t in trips) ...[
        M3ListItem(
          icon: Icons.timeline_outlined,
          title: '${t['from']} → ${t['to']}',
          subtitle: '${t['time']} · ${t['note']}',
          trailing: StatusChip('${t['status']}', dot: true),
        ),
        const SizedBox(height: 6),
      ],
      Text('Trip list is sample (no live trip endpoint wired for principal).',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
    ],
  );
}

/// 6 · TRANSPORT STUDENTS — route-wise student list sheet.
Future<void> openTransportStudents(
    BuildContext context, Map<String, dynamic> d) {
  final cs = Theme.of(context).colorScheme;
  final routeName = _routeName(d['route']);
  final students = _studentsFor(d);
  return prShowSheet(
    context,
    title: 'Transport students',
    children: [
      Text('$routeName · ${students.length} students',
          style: TextStyle(
              fontSize: M3Type.listTitle, fontWeight: FontWeight.w600)),
      const SizedBox(height: 12),
      if (d['route'] == null)
        Text('This driver has no route assigned — assign a route to see its '
            'student list.',
            style: TextStyle(
                fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
      for (final s in students)
        Padding(
          padding: const EdgeInsets.only(bottom: 6),
          child: M3ListItem(
            icon: Icons.groups_outlined,
            title: '${s['name']}',
            subtitle: '${s['stop']} · class ${s['cls']}',
            trailing: StatusChip('${s['status']}', dot: true),
          ),
        ),
      Text('Student list is sample, grouped by the assigned route.',
          style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
    ],
  );
}

// ---------- helpers ----------

String _routeName(dynamic routeId) {
  if (routeId == null) return 'No route';
  final r = PrData.routes.firstWhere((x) => x['id'] == routeId,
      orElse: () => {'name': 'Unknown route'});
  return r['name'] as String;
}

List<Map<String, String>> _tripsFor(Map<String, dynamic> d) {
  final n = (d['trips'] as num?)?.toInt() ?? 0;
  final routeName = _routeName(d['route']);
  final gate = 'Green Valley Gate 2';
  return [
    for (var i = 0; i < n; i++)
      i.isEven
          ? {
              'from': gate,
              'to': routeName,
              'time': _tripTime(i),
              'note': 'Pickup completed · all onboard',
              'status': 'Completed',
            }
          : {
              'from': routeName,
              'to': gate,
              'time': _tripTime(i),
              'note': 'Drop-off completed',
              'status': 'Completed',
            },
  ];
}

String _tripTime(int i) {
  const slots = ['06:40', '07:15', '07:55', '14:10', '14:45', '15:20'];
  return i < slots.length ? slots[i] : '0${6 + i}:00';
}

List<Map<String, String>> _studentsFor(Map<String, dynamic> d) {
  if (d['route'] == null) return [];
  return const [
    {'name': 'Vivaan Mehta', 'stop': 'Green Valley Gate 2', 'cls': '10A', 'status': 'Onboard'},
    {'name': 'Ananya Singh', 'stop': 'Community Centre', 'cls': '9B', 'status': 'Onboard'},
    {'name': 'Kabir Khan', 'stop': 'Main Market', 'cls': '8A', 'status': 'Waiting'},
    {'name': 'Meena Joshi', 'stop': 'Green Valley Gate 2', 'cls': '7A', 'status': 'Onboard'},
  ];
}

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
class _GpsMap extends StatelessWidget {
  final Map<String, dynamic> driver;
  const _GpsMap({required this.driver});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final routeName = _routeName(driver['route']);
    return Container(
      height: 220,
      width: double.infinity,
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Stack(
        children: [
          CustomPaint(
            size: const Size(double.infinity, 220),
            painter: _GpsRoutePainter(accent: cs.primary, grid: cs.outlineVariant),
          ),
          Positioned(
            left: 18,
            top: 14,
            child: StatusChip(routeName, dot: true),
          ),
          const Positioned(
            left: 18,
            top: 44,
            child: Icon(Icons.school_outlined, size: 28, color: Color(0xFF2E6B3E)),
          ),
          Positioned(
            left: 46,
            top: 46,
            child: Text('School',
                style: TextStyle(
                    fontSize: M3Type.tiny,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
          ),
          Positioned(
            right: 20,
            bottom: 18,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: cs.primary,
                borderRadius: BorderRadius.circular(12),
                boxShadow: const [
                  BoxShadow(blurRadius: 8, color: Colors.black26),
                ],
              ),
              child: Row(
                children: [
                  Icon(Icons.directions_bus, size: 18, color: cs.onPrimary),
                  const SizedBox(width: 6),
                  Text('Bus ${driver['vehicle']}',
                      style: TextStyle(
                          fontSize: M3Type.listSub,
                          fontWeight: FontWeight.w700,
                          color: cs.onPrimary)),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _GpsRoutePainter extends CustomPainter {
  final Color accent;
  final Color grid;
  _GpsRoutePainter({required this.accent, required this.grid});

  @override
  void paint(Canvas canvas, Size size) {
    final gridPaint = Paint()
      ..color = grid
      ..strokeWidth = 1;
    // faint street grid
    for (var x = 0.0; x < size.width; x += 40) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
    }
    for (var y = 0.0; y < size.height; y += 40) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }
    // route polyline (bus is mid-route)
    final path = Path()
      ..moveTo(24, size.height - 28)
      ..lineTo(24, size.height * 0.6)
      ..quadraticBezierTo(60, size.height * 0.45, 120, size.height * 0.4)
      ..lineTo(size.width - 110, size.height * 0.32)
      ..quadraticBezierTo(
          size.width - 70, size.height * 0.26, size.width - 70, 60);
    final routePaint = Paint()
      ..color = accent
      ..strokeWidth = 6
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    canvas.drawPath(path, routePaint);
    // bus marker (mid-route)
    final busPaint = Paint()..color = accent;
    canvas.drawCircle(Offset(120, size.height * 0.4), 9, busPaint);
    canvas.drawCircle(
        Offset(120, size.height * 0.4), 9, Paint()..color = Colors.white);
    canvas.drawCircle(Offset(120, size.height * 0.4), 6, busPaint);
    // school marker dot (top-right)
    final schoolPaint = Paint()..color = const Color(0xFF2E6B3E);
    canvas.drawCircle(Offset(size.width - 70, 60), 7, schoolPaint);
  }

  @override
  bool shouldRepaint(_GpsRoutePainter old) =>
      old.accent != accent || old.grid != grid;
}
