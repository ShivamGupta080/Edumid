import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../principal/principal_widgets.dart';
import '../vendor/vendor_theme.dart' show DemoBanner;
import 'driver_data.dart';

/// EdumID Driver screens — a faithful Flutter port of the prototype
/// `driver_app_prototype.html` screens (D_screenHome / Route / Trip / Students /
/// Incident / Vehicle / Notifications / Profile / More / Social + the four auth
/// screens). Every screen reproduces the prototype's layout, ids, titles and
/// copy EXACTLY.
///
/// Honest-block discipline (R-1/R-2): any control whose backend endpoint or
/// permission is NOT confirmed — LIVE GPS movement (B3: no legal/privacy
/// approval), pickup/drop persistence, incident submit, profile send/print,
/// social share — calls [onBlocked] ([showBlockedDialog]) naming the missing
/// endpoint/rule. Nothing is faked as a success, no button is a dead end, and
/// no GPS movement is simulated.
///
/// The only LIVE wires are the user-scoped notification routes (GET
/// /notifications + POST /notifications/:id/read — auth-only, any authenticated
/// role → OWN rows) and sign-out (POST /auth/logout), which the guard confirms
/// for the driver role.

/// Signature of the honest blocked-state callback (title + reason).
typedef DriverBlocked = void Function(String title, String reason);

// ─────────────────────────────────────────────────────────────────────────────
// Shared bits
// ─────────────────────────────────────────────────────────────────────────────

/// The prototype's `.dr-gps` chip. Tapping it honest-blocks: LIVE GPS movement
/// is B3-blocked (no legal/privacy approval), so the "Active" status is a design
/// preview, never a live fix.
class DriverGpsChip extends StatelessWidget {
  const DriverGpsChip({super.key, required this.onBlocked});
  final DriverBlocked onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final on = DriverData.gpsStatus == 'Active';
    return InkWell(
      borderRadius: BorderRadius.circular(999),
      onTap: () => onBlocked(
          'Live GPS movement',
          'Live GPS tracking / movement is BLOCKED (B3) — no legal/privacy '
              'approval yet. The GPS device status shown here is a design '
              'preview (C75); no live location is read or reported.'),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: on ? cs.secondaryContainer : cs.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(Icons.gps_fixed, size: 14, color: cs.onSecondaryContainer),
          const SizedBox(width: 5),
          Text(on ? 'GPS preview (B3)' : 'GPS inactive',
              style: TextStyle(fontSize: 12, color: cs.onSecondaryContainer)),
        ]),
      ),
    );
  }
}

/// The prototype's `.dr-pill` trip-status pill (D_tripPill).
Widget driverTripPill(String status) => switch (status) {
      'Active' => StatusChip('Active', tone: PillTone.ok, icon: Icons.play_arrow, dot: true),
      'Paused' => StatusChip('Paused', tone: PillTone.warn, icon: Icons.pause, dot: true),
      'Completed' => StatusChip('Completed', tone: PillTone.ok, icon: Icons.check, dot: true),
      _ => StatusChip('Not Started', tone: PillTone.neutral, icon: Icons.schedule, dot: true),
    };

/// The prototype's `.b3` "design preview" info banner (route map / GPS device).
Widget _previewBanner(String text) => PrBanner(
      icon: Icons.info_outline,
      child: Text(text),
    );

// ─────────────────────────────────────────────────────────────────────────────
// Home (spec A) — D_screenHome
// ─────────────────────────────────────────────────────────────────────────────
class DriverHomeScreen extends StatelessWidget {
  const DriverHomeScreen({
    super.key,
    required this.tripStatus,
    required this.unread,
    required this.notes,
    this.driver,
    this.driverLoaded = false,
    required this.onNav,
    required this.onTrip,
    required this.onBlocked,
  });

  final String tripStatus;
  final int unread;
  final List<Map<String, dynamic>> notes;
  final Map<String, dynamic>? driver;
  final bool driverLoaded;
  final void Function(String id) onNav;
  final void Function(String action) onTrip;
  final DriverBlocked onBlocked;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final s = tripStatus;
    final d = driver;
    final live = driverLoaded && d != null;
    final routeName = live ? '${d['route'] ?? ''}' : DriverData.routeName;
    final vehicleNo = live ? '${d['vehicle'] ?? ''}' : DriverData.vehicleNo;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        if (live)
          const DemoBanner(
              message: 'Live driver row (GET /transport/driver/me) — your route, '
                  'vehicle and status. GPS movement stays B3-blocked.')
        else
          const DemoBanner(
              message: 'Sample data — no driver-scoped data endpoint (transport is client-scoped)'),
        HeroCard(
          name: live ? '${d['name'] ?? ''}' : DriverData.driverFirst,
          subtitle: live
              ? 'Driver · ${d['driver_code'] ?? ''} · ${d['route'] ?? ''}'
              : 'Driver · ${DriverData.driverId} · ${DriverData.schoolCode}',
          tag: s,
        ),
        const SizedBox(height: 16),
        // Trip band
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(children: [
              const Icon(Icons.schedule, size: 18),
              const SizedBox(width: 8),
              const Expanded(child: Text("Today's trip", style: TextStyle(fontWeight: FontWeight.w600))),
              DriverGpsChip(onBlocked: onBlocked),
            ]),
            const SizedBox(height: 12),
            PrKvTable(rows: [
              MapEntry('Route', routeName),
              MapEntry('Type', '${DriverData.tripType} · ${DriverData.tripDate}'),
              MapEntry('Vehicle', vehicleNo),
            ]),
          ],
        ),
        const SizedBox(height: 14),
        // Stat taps (goto-route / goto-students / goto-notifications)
        Row(children: [
          Expanded(
            child: StatCard(
              icon: Icons.route,
              value: '${DriverData.stopsCount}',
              label: 'Total stops',
              onTap: () => onNav('route'),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: StatCard(
              icon: Icons.person,
              value: '${DriverData.studentsCount}',
              label: 'Students on route',
              tone: 2,
              onTap: () => onNav('students'),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: StatCard(
              icon: Icons.notifications_none,
              value: '$unread',
              label: 'Notifications',
              tone: 3,
              onTap: () => onNav('notifications'),
            ),
          ),
        ]),
        const SizedBox(height: 20),
        SectionHead('Trip controls', marginTop: 0, trailing: driverTripPill(s)),
        const SizedBox(height: 10),
        _tripControls(context, s),
        const SizedBox(height: 20),
        SectionHead('Quick actions', marginTop: 0),
        const SizedBox(height: 10),
        _quickGrid(context),
        const SizedBox(height: 20),
        SectionHead(
          'Notifications',
          marginTop: 0,
          trailing: PrActionChip('View all', icon: Icons.notifications_none, onTap: () => onNav('notifications')),
        ),
        const SizedBox(height: 8),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            if (notes.isEmpty)
              const Padding(
                padding: EdgeInsets.all(14),
                child: Text('No notifications yet.',
                    style: TextStyle(fontSize: 13, color: Colors.grey)),
              )
            else
              for (final n in notes.take(3)) _noteRow(context, n),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Notifications are loaded LIVE from GET /notifications (your own '
          'in-app transport alerts).',
          style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant),
        ),
      ],
    );
  }

  Widget _tripControls(BuildContext context, String s) {
    final canStart = s == 'Not Started';
    final canPause = s == 'Active';
    final canResume = s == 'Paused';
    final canEnd = s == 'Active' || s == 'Paused';
    final startLabel = s == 'Completed' ? 'New Trip' : 'Start Trip';
    return Column(
      children: [
        PrButton(startLabel,
            icon: s == 'Completed' ? Icons.refresh : Icons.play_arrow,
            onTap: canStart ? () => onTrip('start-trip') : null, expanded: true),
        if (canPause) ...[
          const SizedBox(height: 8),
          PrButton('Pause Trip', icon: Icons.pause, onTap: () => onTrip('pause-trip'), expanded: true),
        ],
        if (canResume) ...[
          const SizedBox(height: 8),
          PrButton('Resume Trip', icon: Icons.play_arrow, onTap: () => onTrip('resume-trip'), expanded: true),
        ],
        if (canEnd) ...[
          const SizedBox(height: 8),
          PrButton('End Trip', icon: Icons.stop, onTap: () => onTrip('end-trip'), expanded: true),
        ],
        const SizedBox(height: 8),
        PrButton('Emergency Alert', icon: Icons.warning, error: true, onTap: () => onTrip('emergency'), expanded: true),
        const SizedBox(height: 8),
        PrButton('Report Incident', icon: Icons.report, outlined: true, onTap: () => onTrip('report-incident'), expanded: true),
      ],
    );
  }

  Widget _quickGrid(BuildContext context) {
    Widget card(String id, IconData icon, String title, String sub) => SectionCard(
          flat: false,
          padding: const EdgeInsets.all(14),
          children: [
            Icon(icon, size: 26, color: Theme.of(context).colorScheme.primary),
            const SizedBox(height: 8),
            Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
            Text(sub, style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
          ],
        );
    Widget tap(String id, IconData icon, String title, String sub) => InkWell(
          borderRadius: BorderRadius.circular(24),
          onTap: () => onNav(id),
          child: card(id, icon, title, sub),
        );
    return Column(
      children: [
        Row(children: [
          Expanded(child: tap('route', Icons.route, 'View Route', 'Stops & map')),
          const SizedBox(width: 10),
          Expanded(child: tap('students', Icons.person, 'Students', 'Boarding list')),
        ]),
        const SizedBox(height: 10),
        Row(children: [
          Expanded(child: tap('vehicle', Icons.directions_bus, 'Vehicle', 'Assigned bus')),
          const SizedBox(width: 10),
          Expanded(child: tap('notifications', Icons.notifications_none, 'Notifications', 'Transport alerts')),
        ]),
        const SizedBox(height: 10),
        Row(children: [
          Expanded(child: tap('social', Icons.share, 'Recognition', 'Share safe trips')),
          const SizedBox(width: 10),
          Expanded(child: tap('incident', Icons.report, 'Report Incident', 'Submit & history')),
        ]),
      ],
    );
  }

  Widget _noteRow(BuildContext context, Map<String, dynamic> n) {
    final cs = Theme.of(context).colorScheme;
    final unread = n['read_at'] == null;
    return ListTile(
      dense: true,
      leading: Container(
        width: 36, height: 36,
        decoration: BoxDecoration(
            color: unread ? cs.secondaryContainer : cs.surfaceContainerHigh,
            borderRadius: BorderRadius.circular(10)),
        child: const Icon(Icons.notifications_none, size: 19),
      ),
      title: Text('${n['title'] ?? ''}', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      subtitle: Text('${n['body'] ?? ''}',
          maxLines: 1, overflow: TextOverflow.ellipsis,
          style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
      trailing: unread ? const Icon(Icons.circle, size: 9, color: Colors.redAccent) : null,
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Route (spec D) — D_screenRoute
// ─────────────────────────────────────────────────────────────────────────────
class DriverRouteScreen extends StatelessWidget {
  const DriverRouteScreen(
      {super.key, this.driver, this.driverLoaded = false, required this.onBlocked});
  final Map<String, dynamic>? driver;
  final bool driverLoaded;
  final DriverBlocked onBlocked;

  @override
  Widget build(BuildContext context) {
    final d = driver;
    final live = driverLoaded && d != null;
    final routeName = live ? '${d['route'] ?? ''}' : DriverData.routeName;
    final vehicle = live ? '${d['vehicle'] ?? ''}' : DriverData.vehicleNo;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        if (live)
          const DemoBanner(
              message: 'Live driver row (GET /transport/driver/me) — assigned '
                  'route/vehicle. GPS route map stays a B3-blocked preview.')
        else
          const DemoBanner(message: 'Sample data — no driver-scoped data endpoint (transport is client-scoped)'),
        SectionHead('Route', marginTop: 0, trailing: StatusChip(DriverData.routeStatus, tone: PillTone.ok, icon: Icons.check)),
        const SizedBox(height: 6),
        const Text(
          'Assigned route only — a driver cannot view or switch to another route (PRS §14.13).',
          style: TextStyle(fontSize: 13),
        ),
        const SizedBox(height: 14),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            PrKvTable(rows: [
              MapEntry('Route name', routeName),
              MapEntry('Route number', DriverData.routeNumber),
              MapEntry('Route type', '${DriverData.routeType} (Pickup & Drop)'),
              MapEntry('Assigned students', '${DriverData.studentsCount} students'),
              MapEntry('Total stops', '${DriverData.stopsCount}'),
              if (live) MapEntry('Vehicle', vehicle),
            ]),
          ],
        ),
        SectionHead(
          'Route map',
          trailing: PrActionChip('Live GPS (Phase 2)', icon: Icons.map, onTap: () => onBlocked(
              'Live GPS route map',
              'Live GPS tracking / movement is BLOCKED (B3) — no legal/privacy '
                  'approval yet (C75). The route map below is a static design '
                  'preview; no live bus position is read or rendered.')),
        ),
        _previewBanner(
            'Live GPS tracking and route telemetry are a Phase 2 expansion '
            'capability (C75). The map preview is static — no live movement.'),
        const SizedBox(height: 10),
        _routeMap(context),
        SectionHead('Route stops'),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 6),
          children: [
            for (final st in DriverData.stops) _stopRow(context, st),
          ],
        ),
      ],
    );
  }

  Widget _routeMap(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      height: 180,
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: CustomPaint(
        painter: _RouteMapPainter(cs),
        size: Size.infinite,
      ),
    );
  }

  Widget _stopRow(BuildContext context, DriverStop st) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 28, height: 28,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: cs.primaryContainer, borderRadius: BorderRadius.circular(999)),
          child: Text('${st.seq}', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: cs.onPrimaryContainer)),
        ),
        const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(st.name, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
          Text(st.loc, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          const SizedBox(height: 4),
          Wrap(spacing: 12, runSpacing: 4, children: [
            _time(context, 'Pickup ${st.pickup}'),
            _time(context, 'Drop ${st.drop}'),
            if (st.students > 0)
              Text('${st.students} students', style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
          ]),
        ])),
      ]),
    );
  }

  Widget _time(BuildContext context, String t) {
    final cs = Theme.of(context).colorScheme;
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Icon(Icons.schedule, size: 12, color: cs.onSurfaceVariant),
      const SizedBox(width: 3),
      Text(t, style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
    ]);
  }
}

/// Static dashed route preview (the prototype's SVG path). Decorative only —
/// NOT a live map.
class _RouteMapPainter extends CustomPainter {
  _RouteMapPainter(this.cs);
  final ColorScheme cs;

  @override
  void paint(Canvas canvas, Size size) {
    final track = Paint()
      ..color = cs.outlineVariant
      ..strokeWidth = 10
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    final path = Path()
      ..moveTo(size.width * 0.04, size.height * 0.12)
      ..cubicTo(size.width * 0.2, size.height * 0.2, size.width * 0.4, size.height * 0.08,
          size.width * 0.65, size.height * 0.16)
      ..cubicTo(size.width * 0.85, size.height * 0.22, size.width * 0.94, size.height * 0.18,
          size.width * 0.96, size.height * 0.14);
    canvas.drawPath(path, track);

    final dashed = Paint()
      ..color = cs.primary
      ..strokeWidth = 4
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    for (final st in DriverData.stops) {
      final dx = size.width * (0.08 + 0.15 * (st.seq - 1));
      final dy = size.height * (0.25 + 0.09 * ((st.seq % 3)));
      canvas.drawCircle(Offset(dx, dy), 7, dashed..style = PaintingStyle.fill);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

// ─────────────────────────────────────────────────────────────────────────────
// Trip management (spec E) — D_screenTrip
// ─────────────────────────────────────────────────────────────────────────────
class DriverTripScreen extends StatelessWidget {
  const DriverTripScreen({
    super.key,
    required this.tripStatus,
    required this.tripStart,
    required this.tripEnd,
    required this.paused,
    required this.onTrip,
    required this.onBlocked,
  });

  final String tripStatus;
  final String tripStart;
  final String tripEnd;
  final int paused;
  final void Function(String action) onTrip;
  final DriverBlocked onBlocked;

  @override
  Widget build(BuildContext context) {
    final s = tripStatus;
    final started = s != 'Not Started';
    final ended = s == 'Completed';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const DemoBanner(
            message: 'Sample data — trip start/end and GPS actions are '
                'on-device only; trip lifecycle is not persisted yet '
                '(no driver-trip endpoint).'),
        SectionHead('Trip', marginTop: 0, trailing: driverTripPill(s)),
        const SizedBox(height: 6),
        const Text(
          'Trip start/end and GPS actions capture a timestamp and GPS '
          'coordinates, subject to permissions and connectivity.',
          style: TextStyle(fontSize: 13),
        ),
        const SizedBox(height: 14),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            PrKvTable(rows: [
              MapEntry('Trip ID', DriverData.tripId),
              MapEntry('Date', DriverData.tripDate),
              MapEntry('Trip type', DriverData.tripType),
              MapEntry('Route', DriverData.routeName),
              MapEntry('Vehicle', DriverData.vehicleNo),
              MapEntry('Driver', '${DriverData.driverName} · ${DriverData.driverId}'),
              MapEntry('Start time', started ? tripStart : '— (not started)'),
              MapEntry('End time', ended ? tripEnd : '—'),
              MapEntry('Pauses', '$paused${paused == 1 ? ' time' : ' times'}'),
            ]),
          ],
        ),
        SectionHead('Timeline'),
        SectionCard(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          children: [
            _timeline(context, true, 'Trip start',
                '$tripStart · GPS ${_gpsBlockedNote()}'),
            const SizedBox(height: 14),
            _timeline(context, started && !ended, 'Trip end',
                ended ? '$tripEnd · captured' : (started ? 'Pending — end the trip to capture' : 'Not started')),
          ],
        ),
        const SizedBox(height: 14),
        _tripActions(),
        const SizedBox(height: 10),
        PrBanner(
          icon: Icons.info_outline,
          child: const Text(
            'Pause/Resume is available when the school configures it for this '
            'route (trip setting). Emergency sends an alert to the school '
            'transport desk.',
          ),
        ),
      ],
    );
  }

  String _gpsBlockedNote() =>
      'B3-blocked (no legal/privacy approval) — no live GPS captured';

  Widget _timeline(BuildContext context, bool on, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    final ended = tripStatus == 'Completed';
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Column(children: [
        Container(width: 12, height: 12, decoration: BoxDecoration(
            color: on ? cs.primary : cs.outlineVariant, shape: BoxShape.circle)),
        if (on && !ended)
          Container(width: 2, height: 34, color: cs.primary)
        else
          Container(width: 2, height: 34, color: cs.outlineVariant),
      ]),
      const SizedBox(width: 12),
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(k, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
        const SizedBox(height: 2),
        Text(v, style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
      ])),
    ]);
  }

  Widget _tripActions() {
    final s = tripStatus;
    final canStart = s == 'Not Started';
    final canPause = s == 'Active';
    final canResume = s == 'Paused';
    final canEnd = s == 'Active' || s == 'Paused';
    final startLabel = s == 'Completed' ? 'New Trip' : 'Start Trip';
    return Column(children: [
      PrButton(startLabel,
          icon: s == 'Completed' ? Icons.refresh : Icons.play_arrow,
          onTap: canStart ? () => onTrip('start-trip') : null, expanded: true),
      if (canPause) ...[
        const SizedBox(height: 8),
        PrButton('Pause Trip', icon: Icons.pause, onTap: () => onTrip('pause-trip'), expanded: true),
      ],
      if (canResume) ...[
        const SizedBox(height: 8),
        PrButton('Resume Trip', icon: Icons.play_arrow, onTap: () => onTrip('resume-trip'), expanded: true),
      ],
      if (canEnd) ...[
        const SizedBox(height: 8),
        PrButton('End Trip', icon: Icons.stop, onTap: () => onTrip('end-trip'), expanded: true),
      ],
      const SizedBox(height: 8),
      PrButton('Emergency Alert', icon: Icons.warning, error: true, onTap: () => onTrip('emergency'), expanded: true),
      const SizedBox(height: 8),
      PrButton('Report Incident', icon: Icons.report, outlined: true, onTap: () => onTrip('report-incident'), expanded: true),
    ]);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Students on route (spec F) — D_screenStudents
// ─────────────────────────────────────────────────────────────────────────────
class DriverStudentsScreen extends StatelessWidget {
  const DriverStudentsScreen({
    super.key,
    required this.tripStatus,
    required this.view,
    required this.search,
    required this.students,
    required this.onSearch,
    required this.onView,
    required this.onMark,
    required this.onCallGuardian,
    required this.onBlocked,
  });

  final String tripStatus;
  final String view; // pickup | drop
  final String search;
  final List<DriverStudent> students;
  final void Function(String q) onSearch;
  final void Function(String v) onView;
  final void Function(String adm, String status) onMark;
  final void Function(String name) onCallGuardian;
  final DriverBlocked onBlocked;

  List<DriverStudent> get _filtered {
    final q = search.trim().toLowerCase();
    if (q.isEmpty) return students;
    return students.where((st) {
      return st.name.toLowerCase().contains(q) ||
          st.adm.toLowerCase().contains(q) ||
          '${st.cls}-${st.sec}'.toLowerCase().contains(q) ||
          st.stop.toLowerCase().contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final active = tripStatus == 'Active';
    final list = _filtered;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const DemoBanner(
            message: 'Sample data — there is no driver-scoped student-roster '
                'endpoint yet, so the manifest below is prototype data. The '
                'driver\'s own route/vehicle ARE live (GET /transport/driver/me).'),
        SectionHead('Students', marginTop: 0,
            trailing: StatusChip('${DriverData.studentsCount} on route', tone: PillTone.ok)),
        const SizedBox(height: 6),
        const Text(
          'Assigned route only. Guardian contact is masked — a one-tap call is '
          'allowed for authorised transport staff (PRS §14.13, C28).',
          style: TextStyle(fontSize: 13),
        ),
        const SizedBox(height: 12),
        _searchBox(context),
        const SizedBox(height: 12),
        PrSegTabs(
          tabs: const ['Pickup', 'Drop'],
          selected: view == 'pickup' ? 0 : 1,
          onSelect: (i) => onView(i == 0 ? 'pickup' : 'drop'),
        ),
        if (tripStatus == 'Not Started') ...[
          const SizedBox(height: 12),
          PrBanner(
            icon: Icons.info_outline,
            child: const Text(
              'Start the trip to record pickups / drops. Boarding and drop '
              'times are captured on confirmation.',
            ),
          ),
        ],
        const SizedBox(height: 12),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 6),
          children: list.isEmpty
              ? [_empty(context)]
              : [for (final st in list) _studentRow(context, st, active)],
        ),
        const SizedBox(height: 10),
        Text(
          '· GET /api/staff/bus-manifest/:routeId — assigned-route boarding '
          'checklist · POST .../bus-manifest/:routeId — record pickup / drop / '
          'absent (timestamped) · POST /api/staff/gate-scan — entry / exit log',
          style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant),
        ),
      ],
    );
  }

  Widget _searchBox(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return TextField(
      onChanged: onSearch,
      controller: TextEditingController(text: search),
      decoration: InputDecoration(
        prefixIcon: const Icon(Icons.search),
        suffixIcon: search.isNotEmpty
            ? IconButton(icon: const Icon(Icons.close, size: 18), onPressed: () => onSearch(''))
            : null,
        hintText: 'Search name, admission no. or stop',
        filled: true,
        fillColor: cs.surfaceContainerHighest,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
      ),
    );
  }

  Widget _empty(BuildContext context) => PrEmpty(
        icon: Icons.search,
        title: 'No students match your search',
        sub: 'Try a name, admission number, class or stop on this route.',
        action: PrButton('Clear search', icon: Icons.refresh, onTap: () => onSearch('')),
      );

  Widget _studentRow(BuildContext context, DriverStudent st, bool active) {
    final cs = Theme.of(context).colorScheme;
    final isPickup = view == 'pickup';
    final status = isPickup ? st.pick : st.drop;
    final tone = (status == 'Picked Up' || status == 'Dropped')
        ? PillTone.ok
        : status == 'Absent'
            ? PillTone.err
            : PillTone.neutral;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        CircleAvatar(radius: 20, backgroundColor: cs.secondaryContainer, child: Text(m3Initials(st.name), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700))),
        const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(st.name, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
          Text('${st.adm} · ${st.cls}-${st.sec}', style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
          const SizedBox(height: 2),
          Row(children: [
            Icon(Icons.route, size: 12, color: cs.onSurfaceVariant),
            const SizedBox(width: 4),
            Text('${st.stop} stop', style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
          ]),
          const SizedBox(height: 6),
          Wrap(spacing: 8, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
            StatusChip(status, tone: tone, dot: true),
            PrActionChip(st.guard, icon: Icons.phone, onTap: () => onCallGuardian(st.name)),
          ]),
          const SizedBox(height: 8),
          if (isPickup)
            Wrap(spacing: 8, children: [
              PrActionChip('Picked up', icon: Icons.check, filled: st.pick == 'Picked Up',
                  onTap: active ? () => onMark(st.adm, 'Picked Up') : null),
              PrActionChip('Absent', filled: st.pick == 'Absent',
                  onTap: active ? () => onMark(st.adm, 'Absent') : null),
            ])
          else
            PrActionChip('Drop', icon: Icons.check, filled: st.drop == 'Dropped',
                onTap: active ? () => onMark(st.adm, 'Dropped') : null),
        ])),
      ]),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Incident report (spec G) — D_screenIncident
// ─────────────────────────────────────────────────────────────────────────────
class DriverIncidentScreen extends StatefulWidget {
  const DriverIncidentScreen({
    super.key,
    required this.api,
    required this.students,
    required this.emergencyFlag,
    required this.onToggleFlag,
    required this.onBlocked,
  });

  final Api api;
  final List<DriverStudent> students;
  final bool emergencyFlag;
  final VoidCallback onToggleFlag;
  final DriverBlocked onBlocked;

  @override
  State<DriverIncidentScreen> createState() => _DriverIncidentScreenState();
}

class _DriverIncidentScreenState extends State<DriverIncidentScreen> {
  String _type = DriverData.incidentTypes.first;

  // LIVE history — GET /driver/incidents (honest-empty until a table exists).
  late Future<Map<String, dynamic>> _future;

  @override
  void initState() {
    super.initState();
    _future = widget.api.driverIncidents();
  }

  void _reload() => setState(() => _future = widget.api.driverIncidents());

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const DemoBanner(
            message: 'History is LIVE (GET /driver/incidents). Reporting an '
                'incident honest-blocks: there is no incident-submission '
                'endpoint for the driver role yet, so nothing is sent or '
                'persisted.'),
        SectionHead('Report incident', marginTop: 0,
            trailing: StatusChip('Submitted by ${DriverData.driverFirst}', tone: PillTone.neutral)),
        const SizedBox(height: 12),
        SectionCard(
          padding: const EdgeInsets.all(16),
          children: [
            _field(context, 'Incident type', Icons.report,
                DropdownButton<String>(
                  value: _type,
                  isExpanded: true,
                  underline: const SizedBox.shrink(),
                  items: [for (final t in DriverData.incidentTypes) DropdownMenuItem(value: t, child: Text(t))],
                  onChanged: (v) => setState(() => _type = v ?? _type),
                )),
            _field(context, 'Incident date & time', Icons.calendar_today,
                const Text('2026-11-22 08:15', style: TextStyle(fontSize: 14))),
            _field(context, 'Route', Icons.route, Text(DriverData.routeName, style: const TextStyle(fontSize: 14))),
            _field(context, 'Vehicle', Icons.directions_bus, Text(DriverData.vehicleNo, style: const TextStyle(fontSize: 14))),
            _field(context, 'Student (optional)', Icons.person,
                Text('— None —  (${widget.students.length} on route)', style: const TextStyle(fontSize: 14))),
            _field(context, 'Description', Icons.info_outline,
                const Text('Describe what happened and any action taken',
                    style: TextStyle(fontSize: 13, color: Colors.grey))),
            _field(context, 'Photo (optional)', Icons.camera_alt, PrActionChip('Attach photo', icon: Icons.camera_alt,
                onTap: () => widget.onBlocked('Attach photo',
                    'Photo attachment is captured in the real app with the device '
                    'camera; no upload endpoint is confirmed for the driver role.'))),
            _field(context, 'GPS location', Icons.gps_fixed,
                Text('B3-blocked — no legal/privacy approval (no live GPS captured)',
                    style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant))),
          ],
        ),
        const SizedBox(height: 12),
        // Emergency flag toggle (local UI state)
        InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: widget.onToggleFlag,
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
                color: widget.emergencyFlag ? cs.errorContainer : cs.surfaceContainerLow,
                borderRadius: BorderRadius.circular(16)),
            child: Row(children: [
              Icon(Icons.warning, color: widget.emergencyFlag ? cs.onErrorContainer : cs.primary),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Emergency flag', style: TextStyle(fontWeight: FontWeight.w600, color: widget.emergencyFlag ? cs.onErrorContainer : cs.onSurface)),
                Text('Mark as an emergency — alerts the school transport desk immediately.',
                    style: TextStyle(fontSize: 12, color: widget.emergencyFlag ? cs.onErrorContainer : cs.onSurfaceVariant)),
              ])),
              StatusChip(widget.emergencyFlag ? 'On' : 'Off',
                  tone: widget.emergencyFlag ? PillTone.err : PillTone.neutral),
            ]),
          ),
        ),
        const SizedBox(height: 16),
        PrButton('Submit report', icon: Icons.upload, onTap: () => widget.onBlocked(
            'Submit incident report',
            'No incident-report endpoint is confirmed for the driver role. The '
            'prototype stores incidents in local demo state only (D_incidents); '
            'nothing is persisted to the backend, so submit is honest-blocked '
            'rather than faked.'), expanded: true),
        const SizedBox(height: 20),
        SectionHead('History'),
        const SizedBox(height: 8),
        FutureBuilder<Map<String, dynamic>>(
          future: _future,
          builder: (context, snap) {
            final loading = snap.connectionState != ConnectionState.done;
            final error = snap.error != null ? '${snap.error}' : null;
            final data = snap.data ?? const {};
            final list = (data['data'] as List? ?? const [])
                .map((e) => Map<String, dynamic>.from(e as Map))
                .toList();
            if (loading) return const PrSkeletonList();
            if (error != null) {
              return PrError(
                  message: 'Could not load incidents: $error', onRetry: _reload);
            }
            if (list.isEmpty) {
              return const PrEmpty(
                icon: Icons.task_alt,
                title: 'No incidents reported yet',
                sub: 'A clean record is worth celebrating — share a safety '
                    'milestone instead.',
              );
            }
            return SectionCard(
              padding: const EdgeInsets.symmetric(vertical: 4),
              children: [
                for (final inc in list)
                  ListTile(
                    leading: Icon(
                        inc['emergency'] == true ? Icons.warning : Icons.report,
                        color: inc['emergency'] == true ? cs.error : cs.primary),
                    title: Text('${inc['type'] ?? ''} · ${inc['date'] ?? ''}',
                        style: const TextStyle(
                            fontSize: 14, fontWeight: FontWeight.w600)),
                    subtitle: Text(
                        '${inc['desc'] ?? ''}\n${inc['id'] ?? ''} · GPS ${inc['gps'] ?? ''}',
                        style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                    isThreeLine: true,
                    trailing: StatusChip('${inc['status'] ?? ''}',
                        tone: inc['status'] == 'Reviewed'
                            ? PillTone.ok
                            : PillTone.warn),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }

  Widget _field(BuildContext context, String label, IconData icon, Widget value) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        PrSectionLabel(label),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
              color: cs.surfaceContainerLow, borderRadius: BorderRadius.circular(12)),
          child: Row(children: [
            Icon(icon, size: 18, color: cs.onSurfaceVariant),
            const SizedBox(width: 10),
            Expanded(child: value),
          ]),
        ),
      ]),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Vehicle (spec C) — D_screenVehicle
// ─────────────────────────────────────────────────────────────────────────────
class DriverVehicleScreen extends StatelessWidget {
  const DriverVehicleScreen(
      {super.key, required this.onBlocked, this.driver, this.driverLoaded = false});
  final DriverBlocked onBlocked;
  /// LIVE: the signed-in driver's own registry row (GET /transport/driver/me).
  final Map<String, dynamic>? driver;
  final bool driverLoaded;

  @override
  Widget build(BuildContext context) {
    final d = driver;
    final live = driverLoaded && d != null;
    final vehicleNo = live ? '${d['vehicle'] ?? ''}' : DriverData.vehicleNo;
    final routeName = live ? '${d['route'] ?? ''}' : DriverData.routeName;
    final reg = live ? '${d['license'] ?? ''}' : DriverData.vehicleReg;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        if (live)
          const DemoBanner(
              message: 'Live driver row (GET /transport/driver/me) — assigned '
                  'vehicle/route. Type/capacity are not in the registry row and '
                  'stay sample; GPS stays B3-blocked.')
        else
          const DemoBanner(message: 'Sample data — no driver-scoped data endpoint (transport is client-scoped)'),
        SectionHead('Vehicle', marginTop: 0, trailing: StatusChip(DriverData.vehicleStatus, tone: PillTone.ok, icon: Icons.check)),
        const SizedBox(height: 6),
        const Text('View only — a driver cannot edit the assigned vehicle or fleet information.',
            style: TextStyle(fontSize: 13)),
        const SizedBox(height: 14),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            PrKvTable(rows: [
              MapEntry('Vehicle number', vehicleNo),
              MapEntry('Vehicle type', DriverData.vehicleType),
              MapEntry('Registration', reg),
              MapEntry('Assigned route', routeName),
              MapEntry('Capacity', DriverData.vehicleCapacity),
              MapEntry('Vehicle status', DriverData.vehicleStatus),
            ]),
          ],
        ),
        SectionHead('GPS device'),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            PrKvTable(rows: [
              MapEntry('Device ID', DriverData.gpsId),
              const MapEntry('Device status', DriverData.gpsStatus),
              MapEntry('Last seen', DriverData.gpsStatus == 'Active' ? 'Just now (design preview)' : '—'),
            ]),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.info_outline,
          child: const Text(
            'Live GPS tracking and route telemetry are a Phase 2 expansion '
            'capability (C75). The status shown here is a design preview — '
            'LIVE GPS movement is B3-blocked (no legal/privacy approval).',
          ),
        ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Notifications (spec H) — LIVE (GET /notifications + POST /:id/read)
// ─────────────────────────────────────────────────────────────────────────────
class DriverNotificationsScreen extends StatefulWidget {
  const DriverNotificationsScreen({
    super.key,
    required this.api,
    required this.onChanged,
    required this.onBlocked,
  });

  final Api api;
  final VoidCallback onChanged;
  final DriverBlocked onBlocked;

  @override
  State<DriverNotificationsScreen> createState() => _DriverNotificationsScreenState();
}

class _DriverNotificationsScreenState extends State<DriverNotificationsScreen> {
  late Future<Map<String, dynamic>> _future;

  @override
  void initState() {
    super.initState();
    _future = widget.api.notifications();
  }

  void _reload() => setState(() => _future = widget.api.notifications());

  Future<void> _markRead(String id) async {
    try {
      await widget.api.markNotificationRead(id);
      _reload();
      widget.onChanged();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Mark read failed: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return FutureBuilder<Map<String, dynamic>>(
      future: _future,
      builder: (context, snap) {
        final loading = snap.connectionState != ConnectionState.done;
        final error = snap.error != null ? '${snap.error}' : null;
        final data = snap.data ?? const {};
        final list = (data['notifications'] as List? ?? const [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        final unread = (data['unread'] as int? ?? 0);
        return ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
          children: [
            SectionHead('Notifications', marginTop: 0,
                trailing: unread > 0
                    ? PrActionChip('Mark all read', icon: Icons.task_alt, onTap: () => widget.onBlocked(
                        'Mark all read',
                        'No confirmed mark-all endpoint. Only per-notification '
                            'POST /notifications/:id/read exists — tap a '
                            'notification to mark it read.'))
                    : StatusChip('All read', tone: PillTone.ok, icon: Icons.check)),
            const SizedBox(height: 6),
            const Text(
              'Transport notifications: route/vehicle assignment, trip schedule, '
              'school emergency, pickup changes, GPS alerts.',
              style: TextStyle(fontSize: 13),
            ),
            const SizedBox(height: 12),
            if (loading)
              const PrSkeletonList()
            else if (error != null)
              PrError(message: 'Could not load notifications: $error', onRetry: _reload)
            else if (list.isEmpty)
              const PrEmpty(
                icon: Icons.notifications_none,
                title: 'No notifications',
                sub: 'You have no in-app transport notifications yet.')
            else
              SectionCard(
                padding: const EdgeInsets.symmetric(vertical: 4),
                children: [
                  for (final n in list)
                    ListTile(
                      onTap: n['read_at'] == null ? () => _markRead('${n['id']}') : null,
                      leading: Container(
                        width: 38, height: 38,
                        decoration: BoxDecoration(
                            color: n['read_at'] == null ? cs.secondaryContainer : cs.surfaceContainerHigh,
                            borderRadius: BorderRadius.circular(12)),
                        child: const Icon(Icons.notifications_none, size: 20),
                      ),
                      title: Text('${n['title'] ?? ''}', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                      subtitle: Text('${n['body'] ?? ''}\n${n['created_at'] ?? ''}',
                          style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant, height: 1.3)),
                      isThreeLine: true,
                      trailing: n['read_at'] == null ? const Icon(Icons.circle, size: 10, color: Colors.redAccent) : null,
                    ),
                ],
              ),
            const SizedBox(height: 12),
            PrBanner(
              icon: Icons.info_outline,
              child: const Text(
                'Status dots: filled = unread. Notifications are your OWN '
                'in-app rows (GET /notifications); tap one to mark it read '
                '(POST /notifications/:id/read).',
              ),
            ),
          ],
        );
      },
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Profile (spec B) — D_screenProfile (edit + lock + send + print)
// ─────────────────────────────────────────────────────────────────────────────
class DriverProfileScreen extends StatelessWidget {
  const DriverProfileScreen({
    super.key,
    required this.locked,
    required this.onEdit,
    required this.onLock,
    required this.onBlocked,
    this.driver,
    this.driverLoaded = false,
  });

  final bool locked;
  final VoidCallback onEdit;
  final VoidCallback onLock;
  final DriverBlocked onBlocked;
  /// LIVE: the signed-in driver's own registry row (GET /transport/driver/me).
  final Map<String, dynamic>? driver;
  final bool driverLoaded;

  @override
  Widget build(BuildContext context) {
    final d = driver;
    final live = driverLoaded && d != null;
    final name = live ? '${d['name'] ?? ''}' : DriverData.driverName;
    final code = live ? '${d['driver_code'] ?? ''}' : DriverData.driverId;
    final mobile = live ? '${d['mobile'] ?? ''}' : DriverData.driverMobile;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        if (live)
          const DemoBanner(
              message: 'Live driver row (GET /transport/driver/me) — name, '
                  'code, mobile. DOB/address/email are not in the registry row '
                  'and stay sample.')
        else
          const DemoBanner(message: 'Sample data — no driver-scoped data endpoint (transport is client-scoped)'),
        HeroCard(
          name: name,
          subtitle: 'Driver · $code',
          tag: locked ? 'Locked' : 'Editable',
        ),
        const SizedBox(height: 12),
        SectionHead('1. Personal information', marginTop: 18),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            PrKvTable(rows: [
              MapEntry('Full name', name),
              MapEntry('Mobile', mobile),
              MapEntry('Alternate mobile', DriverData.altMobile),
              MapEntry('Email', DriverData.driverEmail),
              MapEntry('Gender', DriverData.gender),
              MapEntry('Date of birth', DriverData.dob),
              MapEntry('Address', DriverData.address),
            ]),
          ],
        ),
        SectionHead('Principal\'s authorised signature'),
        PrBanner(
          icon: Icons.edit_note,
          child: const Text(
            "Principal's authorised signature prints on all school ID cards & "
            "documents. Upload it from the Principal app (no driver-side "
            "signature endpoint).",
          ),
        ),
        SectionHead('2. Emergency contact'),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            PrKvTable(rows: [
              MapEntry('Contact name', DriverData.emgName),
              MapEntry('Contact number', DriverData.emgPhone),
              MapEntry('Relation', DriverData.emgRelation),
            ]),
          ],
        ),
        SectionHead('3. Employment information'),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            PrKvTable(rows: [
              MapEntry('Driver ID', DriverData.driverId),
              MapEntry('School', '${DriverData.schoolCode} · ${DriverData.school}'),
              MapEntry('Joining date', DriverData.joinDate),
              MapEntry('Employment status', DriverData.empStatus),
              MapEntry('Designation', 'Driver'),
              MapEntry('Role', 'Driver'),
              MapEntry('Assigned vehicle', DriverData.vehicleNo),
              MapEntry('Assigned route', DriverData.routeName),
            ]),
          ],
        ),
        const SizedBox(height: 14),
        if (locked) ...[
          PrButton('Request correction', icon: Icons.edit_note, outlined: false, onTap: () => onBlocked(
              'Request correction',
              'The profile is LOCKED (print-ready). A correction request goes to '
              'the School Admin; no correction-request endpoint is confirmed for '
              'the driver role, so this is honest-blocked rather than faked.'),
              expanded: true),
          const SizedBox(height: 8),
          PrButton('Send profile', icon: Icons.send, outlined: true, onTap: () => onBlocked(
              'Send profile',
              'No profile-send endpoint is confirmed for the driver role '
              '(design stub in the prototype). Honest-blocked.'), expanded: true),
          const SizedBox(height: 8),
          PrButton('Print profile', icon: Icons.print, onTap: () => onBlocked(
              'Print profile',
              'No print endpoint is confirmed for the driver role (design stub '
              'in the prototype). Honest-blocked.'), expanded: true),
        ] else ...[
          PrButton('Edit profile', icon: Icons.edit, onTap: onEdit, expanded: true),
          const SizedBox(height: 8),
          PrButton('Lock profile', icon: Icons.lock, onTap: onLock, expanded: true),
          const SizedBox(height: 8),
          PrButton('Send profile', icon: Icons.send, outlined: true, onTap: () => onBlocked(
              'Send profile',
              'No profile-send endpoint is confirmed for the driver role. '
              'Honest-blocked.'), expanded: true),
          const SizedBox(height: 8),
          PrButton('Print profile', icon: Icons.print, onTap: () => onBlocked(
              'Print profile',
              'No print endpoint is confirmed for the driver role. '
              'Honest-blocked.'), expanded: true),
        ],
        const SizedBox(height: 10),
        PrBanner(
          icon: Icons.lock,
          child: const Text(
            'Profile details & authorised sign print on ID cards & documents. '
            'Edit/Lock here is a local (device) workflow — the prototype keeps '
            'it in local state only; no profile-write endpoint is confirmed.',
          ),
        ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// More — D_screenMore
// ─────────────────────────────────────────────────────────────────────────────
class DriverMoreScreen extends StatelessWidget {
  const DriverMoreScreen({
    super.key,
    required this.notifPref,
    required this.bioPref,
    required this.notifCount,
    required this.onNav,
    required this.onPref,
    required this.onSignOut,
    required this.onBlocked,
    required this.onNotificationPrefs,
  });

  final bool notifPref;
  final bool bioPref;
  final int notifCount;
  final void Function(String id) onNav;
  final void Function(String key, bool value) onPref;
  final VoidCallback onSignOut;
  final DriverBlocked onBlocked;
  final VoidCallback onNotificationPrefs;

  @override
  Widget build(BuildContext context) {
    Widget item(String nav, IconData icon, String title, String sub) => ListTile(
          leading: Icon(icon),
          title: Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
          subtitle: Text(sub, style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => onNav(nav),
        );
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        HeroCard(name: DriverData.driverName, subtitle: 'Driver · ${DriverData.driverId}', tag: 'Driver'),
        const SizedBox(height: 14),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            item('vehicle', Icons.directions_bus, 'Vehicle', '${DriverData.vehicleNo} · ${DriverData.vehicleType}'),
            item('incident', Icons.report, 'Report incident', 'Submit & history'),
            item('notifications', Icons.notifications_none, 'Notifications', '$notifCount alerts'),
            item('social', Icons.share, 'Social & Recognition', 'Share safety achievements'),
            item('profile', Icons.account_circle, 'Profile', 'Personal & employment'),
          ],
        ),
        SectionHead('Preferences'),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            SwitchListTile(
              secondary: const Icon(Icons.notifications_none),
              title: const Text('Notifications', style: TextStyle(fontSize: 15)),
              subtitle: Text('Which channels and events you receive (C55)',
                  style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
              value: notifPref,
              onChanged: (v) => onNotificationPrefs(),
            ),
            SwitchListTile(
              secondary: const Icon(Icons.lock),
              title: const Text('Biometric unlock', style: TextStyle(fontSize: 15)),
              subtitle: Text('Device setting — rooted devices are blocked (C42)',
                  style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
              value: bioPref,
              onChanged: (v) => onPref('bio', v),
            ),
          ],
        ),
        const SizedBox(height: 14),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            item('home', Icons.school, 'School information', '${DriverData.schoolCode} · ${DriverData.school}'),
            ListTile(
              leading: const Icon(Icons.logout),
              title: const Text('Sign out', style: TextStyle(fontSize: 15)),
              subtitle: Text('End this driver session',
                  style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
              trailing: const Icon(Icons.chevron_right),
              onTap: onSignOut,
            ),
          ],
        ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Social / Recognition — D_screenSocial (C28 consent-gated)
// ─────────────────────────────────────────────────────────────────────────────
class DriverSocialScreen extends StatefulWidget {
  const DriverSocialScreen({
    super.key,
    required this.api,
    required this.consent,
    required this.onConsent,
    required this.onBlocked,
  });

  final Api api;
  final bool consent;
  final VoidCallback onConsent;
  final DriverBlocked onBlocked;

  @override
  State<DriverSocialScreen> createState() => _DriverSocialScreenState();
}

class _DriverSocialScreenState extends State<DriverSocialScreen> {
  // LIVE cards — GET /driver/recognition-cards (honest-empty until a table).
  late Future<Map<String, dynamic>> _future;

  @override
  void initState() {
    super.initState();
    _future = widget.api.driverRecognitionCards();
  }

  void _reload() =>
      setState(() => _future = widget.api.driverRecognitionCards());

  @override
  Widget build(BuildContext context) {
    final consent = widget.consent;
    Widget kpi(String v, String l) => Column(children: [
          Text(v, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
          Text(l, style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant)),
        ]);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const DemoBanner(
            message: 'Cards are LIVE (GET /driver/recognition-cards). No '
                'recognition/share endpoint is confirmed for the driver role, '
                'so sharing stays consent-gated (C28) and honest-blocked.'),
        SectionHead('Recognition', marginTop: 4,
            trailing: StatusChip(consent ? 'Consent on' : 'Shareable',
                tone: consent ? PillTone.ok : PillTone.neutral, icon: Icons.verified)),
        const SizedBox(height: 6),
        const Text(
          'Celebrate your transport-safety record and share it to Instagram — '
          'every card carries the EdumID watermark, @edumid and a QR back to '
          'Green Valley Public School.',
          style: TextStyle(fontSize: 13),
        ),
        const SizedBox(height: 12),
        Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
          kpi('—', 'Shares'),
          kpi('—', 'Est. reach'),
          kpi('—', 'Safe trips'),
        ]),
        const SizedBox(height: 14),
        PrBanner(
          icon: Icons.lock,
          child: const Text(
            'C28 privacy: cards carry only a name, role and achievement. '
            'National ID, income, fee and contact fields are never included. '
            'Consent is required before any share.',
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: Theme.of(context).colorScheme.surfaceContainerLow, borderRadius: BorderRadius.circular(16)),
          child: Row(children: [
            Expanded(child: Text('Share consent — I agree to publish these recognition cards (name + role + achievement only).',
                style: const TextStyle(fontSize: 13))),
            Switch(value: consent, onChanged: (_) => widget.onConsent()),
          ]),
        ),
        SectionHead('Recognition cards'),
        const SizedBox(height: 8),
        FutureBuilder<Map<String, dynamic>>(
          future: _future,
          builder: (context, snap) {
            final cs = Theme.of(context).colorScheme;
            final loading = snap.connectionState != ConnectionState.done;
            final error = snap.error != null ? '${snap.error}' : null;
            final data = snap.data ?? const {};
            final cards = (data['data'] as List? ?? const [])
                .map((e) => Map<String, dynamic>.from(e as Map))
                .toList();
            if (loading) return const PrSkeletonList();
            if (error != null) {
              return PrError(
                  message: 'Could not load recognition cards: $error',
                  onRetry: _reload);
            }
            if (cards.isEmpty) {
              return const PrEmpty(
                icon: Icons.emoji_events,
                title: 'No recognition cards yet',
                sub: 'Complete safe trips to earn recognition cards.',
              );
            }
            return SectionCard(
              padding: const EdgeInsets.symmetric(vertical: 6),
              children: [
                for (final c in cards)
                  ListTile(
                    leading: Text('${c['emoji'] ?? '🏆'}',
                        style: const TextStyle(fontSize: 22)),
                    title: Text('${c['title'] ?? ''}',
                        style: const TextStyle(
                            fontSize: 14, fontWeight: FontWeight.w600)),
                    subtitle: Text('${DriverData.driverName} · ${c['sub'] ?? ''}',
                        style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                    trailing: const Icon(Icons.share, size: 18),
                    onTap: () => widget.onBlocked(
                        'Share to Instagram',
                        consent
                            ? 'No social-share endpoint is confirmed for the '
                                'driver role (the prototype logs a mock reach '
                                'only). Sharing to Instagram is honest-blocked '
                                'rather than faked.'
                            : 'Consent is OFF — turn on Share consent (C28) '
                                'before sharing. Even with consent, no share '
                                'endpoint is confirmed for the driver role.'),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Auth screens (login / forgot / otp / resetpass) — D-021-A
// The prototype renders these with no app-bar and keeps them OUT of D_SCREENS.
// They are reproduced here for hierarchy faithfulness; their submit actions
// honest-block because real EdumID sign-in is the shared email/OTP flow with a
// server-resolved role (POST /auth/login) — the prototype's mobile+school-code
// client-side credential check is a design demo, never wired as real auth.
// ─────────────────────────────────────────────────────────────────────────────
class DriverAuthScaffold extends StatelessWidget {
  const DriverAuthScaffold({super.key, required this.icon, required this.title, required this.subtitle, required this.children});
  final IconData icon;
  final String title;
  final String subtitle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Container(
              width: 60, height: 60,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: cs.primaryContainer, borderRadius: BorderRadius.circular(18)),
              child: Icon(icon, size: 30, color: cs.onPrimaryContainer),
            ),
            const SizedBox(height: 16),
            Text(title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            Text(subtitle, textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
            const SizedBox(height: 24),
            ...children,
          ]),
        ),
      ),
    );
  }
}

class DriverLoginScreen extends StatelessWidget {
  const DriverLoginScreen({super.key, required this.onBlocked});
  final DriverBlocked onBlocked;

  @override
  Widget build(BuildContext context) {
    return DriverAuthScaffold(
      icon: Icons.school,
      title: 'EdumID Transport',
      subtitle: 'Driver / transport staff sign-in for ${DriverData.school}.',
      children: [
        const TextField(decoration: InputDecoration(labelText: 'Registered mobile number', hintText: '98XXXXXXXX')),
        const SizedBox(height: 12),
        const TextField(decoration: InputDecoration(labelText: 'School code', hintText: 'e.g. GVPS-1102')),
        const SizedBox(height: 12),
        const TextField(obscureText: true, decoration: InputDecoration(labelText: 'Password')),
        const SizedBox(height: 8),
        const Text('Mobile + School Code + Password · password set by the school / vendor admin',
            style: TextStyle(fontSize: 12)),
        const SizedBox(height: 16),
        PrButton('Sign in', onTap: () => onBlocked(
            'Driver sign-in',
            'Real EdumID sign-in is the shared flow (POST /auth/login, role '
                'resolved server-side) and routes to this Driver app afterwards. '
                "The prototype's mobile + school-code + password check is a "
                'client-side design demo (hardcoded demo credential) and is '
                'NOT wired as real authentication — never faked.'), expanded: true),
        const SizedBox(height: 14),
        Center(child: Text('Forgot it? Reset password', style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.primary))),
        const SizedBox(height: 16),
        PrBanner(
          icon: Icons.verified_user,
          child: const Text('Account is created by the vendor admin / portal — no open signup.'),
        ),
        const SizedBox(height: 20),
        Center(child: Text('Rooted or modified devices are blocked (C42)',
            style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant))),
      ],
    );
  }
}

class DriverForgotScreen extends StatelessWidget {
  const DriverForgotScreen({super.key, required this.onBlocked});
  final DriverBlocked onBlocked;

  @override
  Widget build(BuildContext context) {
    return DriverAuthScaffold(
      icon: Icons.lock_reset,
      title: 'Reset password',
      subtitle: 'Enter your registered mobile number and school code',
      children: [
        const TextField(decoration: InputDecoration(labelText: 'Registered mobile number')),
        const SizedBox(height: 12),
        const TextField(decoration: InputDecoration(labelText: 'School code')),
        const SizedBox(height: 16),
        PrButton('Send verification code', onTap: () => onBlocked(
            'Forgot password',
            'Password reset runs through the shared EdumID auth (POST '
                '/auth/otp/login/request) with a server-checked identifier. The '
                "prototype's mobile + school-code check is a design demo and is "
                'not wired as a real reset.'), expanded: true),
        const SizedBox(height: 16),
        PrBanner(
          icon: Icons.info_outline,
          child: const Text(
            'We check every entered credential against your record. A 6-digit '
            'code is sent only if all of them match (server-checked). Nothing '
            'is revealed if they don’t.',
          ),
        ),
      ],
    );
  }
}

class DriverOtpScreen extends StatelessWidget {
  const DriverOtpScreen({super.key, required this.onBlocked});
  final DriverBlocked onBlocked;

  @override
  Widget build(BuildContext context) {
    return DriverAuthScaffold(
      icon: Icons.shield,
      title: 'Verify OTP',
      subtitle: 'Enter the 6-digit code sent to +91 98••• ••312',
      children: [
        Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
          for (var i = 0; i < 6; i++)
            SizedBox(
              width: 46,
              child: TextField(
                textAlign: TextAlign.center,
                keyboardType: TextInputType.number,
                maxLength: 1,
                decoration: const InputDecoration(counterText: ''),
              ),
            ),
        ]),
        const SizedBox(height: 8),
        const Center(child: Text('Resend code in 0:38', style: TextStyle(fontSize: 12))),
        const SizedBox(height: 24),
        PrButton('Verify', onTap: () => onBlocked(
            'Verify OTP',
            'OTP verification runs through the shared EdumID auth (POST '
                '/auth/otp/login/verify). The prototype OTP screen is a design '
                'demo and is not wired as a real verification here.'), expanded: true),
        const SizedBox(height: 8),
        Center(child: Text('Change mobile number', style: TextStyle(fontSize: 13))),
      ],
    );
  }
}

class DriverResetPassScreen extends StatelessWidget {
  const DriverResetPassScreen({super.key, required this.onBlocked});
  final DriverBlocked onBlocked;

  @override
  Widget build(BuildContext context) {
    return DriverAuthScaffold(
      icon: Icons.lock_reset,
      title: 'Set a new password',
      subtitle: 'Verified · choose a new password for your account',
      children: [
        const TextField(obscureText: true, decoration: InputDecoration(labelText: 'New password')),
        const SizedBox(height: 8),
        const Text('Min 10 characters · not your name or mobile number', style: TextStyle(fontSize: 12)),
        const SizedBox(height: 12),
        const TextField(obscureText: true, decoration: InputDecoration(labelText: 'Confirm password')),
        const SizedBox(height: 16),
        PrButton('Update password', onTap: () => onBlocked(
            'Set new password',
            'Password reset completes through the shared EdumID auth flow. The '
                "prototype's reset screen is a design demo and is not wired as a "
                'real password update here.'), expanded: true),
      ],
    );
  }
}