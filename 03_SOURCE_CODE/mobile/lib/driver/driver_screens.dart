import 'package:flutter/material.dart';

import '../api.dart';
import '../core/widgets/hermes_cards.dart';
import '../core/widgets/aurora_background.dart';
import '../core/widgets/count_up.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';
import '../core/motion/edumid_glass_card.dart';
import '../core/motion/edumid_gradient_border.dart';
import '../core/motion/edumid_screen_enter.dart';
import '../core/motion/edumid_pressable.dart';
import '../core/motion/edumid_motion_theme.dart';
import '../features/settings/perf_setting_tile.dart';
import '../m3/m3_components.dart';
import '../principal/principal_widgets.dart';
import 'driver_data.dart';
import 'driver_live_map.dart';
import 'trip/trip_state.dart';

/// EdumID Driver screens — a faithful Flutter port of the prototype
/// `driver_app_prototype.html` screens (D_screenHome / Route / Trip / Students /
/// Incident / Vehicle / Notifications / Profile / More / Social + the four auth
/// screens). Every screen reproduces the prototype's layout, ids, titles and
/// copy EXACTLY.
///
/// Honest-block discipline (R-1/R-2): any control whose backend endpoint or
/// permission is NOT confirmed — trip pause/resume, pickup/drop persistence,
/// incident submit, profile send/print, social share, one-tap guardian call —
/// calls [onBlocked] ([showBlockedDialog]) naming the missing endpoint/rule.
/// Nothing is faked as a success, no button is a dead end, and no GPS movement
/// is simulated.
///
/// LIVE now (owner request 2026-12-21): the driver's own trip lifecycle
/// (POST /transport/trips/start → POST /transport/locations every 15 s via a
/// foreground service → POST /transport/trips/:id/end), the own registry row
/// (GET /transport/driver/me) and the user-scoped notifications.

/// Signature of the honest blocked-state callback (title + reason).
typedef DriverBlocked = void Function(String title, String reason);

/// Provenance strip for a driver screen: LIVE source (info) when the driver's
/// own registry row loaded, otherwise an honest gap note (warn) naming the real
/// cause — never the old blanket "Demo data" banner.
Widget _liveNote(bool live, String liveText) => live
    ? HermesNote(icon: Icons.radio_button_checked, message: liveText)
    : HermesNote(
        icon: Icons.link_off,
        tone: HermesNoteTone.warn,
        message: 'Sample data — no linked driver row for this login '
            '(GET /transport/driver/me returned nothing; admin must bind the '
            'driver).',
      );

// ─────────────────────────────────────────────────────────────────────────────
// Shared bits
// ─────────────────────────────────────────────────────────────────────────────

/// The prototype's `.dr-gps` chip (D_gpsChip) — now a REAL indicator, defined in
/// `driver_live_map.dart` as [DriverGpsStatusChip]: the dot pulses only while
/// device fixes are actually arriving.

/// The prototype's `.dr-pill` trip-status pill (D_tripPill).
Widget driverTripPill(String status) => switch (status) {
      'Active' => StatusChip('Active', tone: PillTone.ok, icon: Icons.play_arrow, dot: true),
      'Paused' => StatusChip('Paused', tone: PillTone.warn, icon: Icons.pause, dot: true),
      'Completed' => StatusChip('Completed', tone: PillTone.ok, icon: Icons.check, dot: true),
      _ => StatusChip('Not Started', tone: PillTone.neutral, icon: Icons.schedule, dot: true),
    };

// ─────────────────────────────────────────────────────────────────────────────
// Home (spec A) — D_screenHome
// ─────────────────────────────────────────────────────────────────────────────
class DriverHomeScreen extends StatelessWidget {
  const DriverHomeScreen({
    super.key,
    this.trip = const DriverTripView(),
    required this.unread,
    required this.notes,
    this.driver,
    this.driverLoaded = false,
    required this.onNav,
    required this.onTrip,
    required this.onBlocked,
    required this.onRetry,
    required this.onRetryWrites,
  });

  final DriverTripView trip;
  final int unread;
  final List<Map<String, dynamic>> notes;
  final Map<String, dynamic>? driver;
  final bool driverLoaded;
  final void Function(String id) onNav;
  final void Function(String action) onTrip;
  final DriverBlocked onBlocked;
  final VoidCallback onRetry;
  final VoidCallback onRetryWrites;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final s = trip.statusLabel;
    final d = driver;
    final live = driverLoaded && d != null;
    final routeName = trip.route ?? (live ? '${d['route'] ?? ''}' : DriverData.routeName);
    final vehicleNo = trip.vehicle ?? (live ? '${d['vehicle'] ?? ''}' : DriverData.vehicleNo);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _liveNote(live,
            'Live driver row (GET /transport/driver/me) + live trip '
            '(POST /transport/trips/start · /transport/locations).'),
        AuroraBackground(
          blobScale: 1.0,
          opacity: 0.85,
          child: HermesHero(
            name: live ? '${d['name'] ?? ''}' : DriverData.driverFirst,
            subtitle: live
                ? 'Driver · ${d['driver_code'] ?? ''} · ${d['route'] ?? ''}'
                : 'Driver · ${DriverData.driverId} · ${DriverData.schoolCode}',
            tag: s,
          ),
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
              DriverGpsStatusChip(
                ok: trip.gpsOk,
                supported: trip.supported,
                onTap: () => onNav('route'),
              ),
            ]),
            const SizedBox(height: 12),
            PrKvTable(rows: [
              MapEntry('Route', routeName),
              MapEntry('Type', '${DriverData.tripType} · ${DriverData.tripDate}'),
              MapEntry('Vehicle', vehicleNo),
              MapEntry('Trip ID', trip.tripId ?? '—'),
              MapEntry('Start', trip.startTime),
            ]),
          ],
        ),
        const SizedBox(height: 14),
        DriverGpsReadout(
          speedKmh: trip.speedKmh,
          gpsOk: trip.gpsOk,
          sent: trip.sent,
          queued: trip.queued,
          statusText: trip.statusText,
          blockedCode: trip.blockedCode,
          onRetryWrites: onRetryWrites,
        ),
        const SizedBox(height: 14),
        DriverLiveMapCard(
          trail: trip.trail,
          last: trip.lastFix,
          supported: trip.supported,
          statusText: trip.statusText,
          height: 200,
          onRetry: onRetry,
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
  const DriverRouteScreen({
    super.key,
    this.driver,
    this.driverLoaded = false,
    this.trip = const DriverTripView(),
    required this.onBlocked,
    required this.onRetry,
  });
  final Map<String, dynamic>? driver;
  final bool driverLoaded;
  final DriverTripView trip;
  final DriverBlocked onBlocked;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final d = driver;
    final live = driverLoaded && d != null;
    final routeName = live ? '${d['route'] ?? ''}' : DriverData.routeName;
    final vehicle = live ? '${d['vehicle'] ?? ''}' : DriverData.vehicleNo;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _liveNote(live,
            'Live driver row (GET /transport/driver/me) — assigned '
            'route/vehicle. The map below is your own live trip trail.'),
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
          trailing: DriverGpsStatusChip(ok: trip.gpsOk, supported: trip.supported),
        ),
        const SizedBox(height: 8),
        DriverGpsReadout(
          speedKmh: trip.speedKmh,
          gpsOk: trip.gpsOk,
          sent: trip.sent,
          queued: trip.queued,
          statusText: trip.statusText,
          blockedCode: trip.blockedCode,
        ),
        const SizedBox(height: 10),
        DriverLiveMapCard(
          trail: trip.trail,
          last: trip.lastFix,
          supported: trip.supported,
          statusText: trip.statusText,
          height: 240,
          onRetry: onRetry,
        ),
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

// ─────────────────────────────────────────────────────────────────────────────
// Trip management (spec E) — D_screenTrip
// ─────────────────────────────────────────────────────────────────────────────
class DriverTripScreen extends StatelessWidget {
  const DriverTripScreen({
    super.key,
    this.trip = const DriverTripView(),
    required this.onTrip,
    required this.onBlocked,
    required this.onRetry,
  });

  final DriverTripView trip;
  final void Function(String action) onTrip;
  final DriverBlocked onBlocked;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final s = trip.statusLabel;
    final started = trip.phase != TripPhase.idle;
    final ended = trip.phase == TripPhase.ended;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        HermesNote(
          icon: Icons.radio_button_checked,
          message: 'Live trip: POST /transport/trips/start → a 15 s GPS fix to '
              'POST /transport/locations (foreground service) → '
              'POST /transport/trips/:id/end.',
        ),
        SectionHead('Trip', marginTop: 0, trailing: driverTripPill(s)),
        const SizedBox(height: 6),
        const Text(
          'GPS sirf active trip ke dauraan bheja jaata hai (safeguard 2: start '
          'aur end ke beech). Trip end hote hi location band ho jaati hai.',
          style: TextStyle(fontSize: 13),
        ),
        const SizedBox(height: 14),
        SectionCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          children: [
            PrKvTable(rows: [
              MapEntry('Trip ID', trip.tripId ?? '—'),
              MapEntry('Date', DriverData.tripDate),
              MapEntry('Trip type', DriverData.tripType),
              MapEntry('Route', trip.route ?? DriverData.routeName),
              MapEntry('Vehicle', trip.vehicle ?? DriverData.vehicleNo),
              MapEntry('Driver', '${DriverData.driverName} · ${DriverData.driverId}'),
              MapEntry('Start time', trip.startTime),
              MapEntry('End time', trip.endTime),
              MapEntry('Fixes sent', '${trip.sent}${trip.queued > 0 ? ' · ${trip.queued} queued' : ''}'),
            ]),
          ],
        ),
        SectionHead('Timeline'),
        SectionCard(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          children: [
            _timeline(context, true, 'Trip start',
                '${trip.startTime}${trip.gpsCoords == null ? '' : ' · GPS ${trip.gpsCoords}'}'),
            const SizedBox(height: 14),
            _timeline(context, started && !ended, 'Trip end',
                ended
                    ? '${trip.endTime} · closed'
                    : (started
                        ? 'Pending — end the trip to stop location sharing'
                        : 'Not started')),
          ],
        ),
        const SizedBox(height: 14),
        _tripActions(),
        const SizedBox(height: 10),
        if (!trip.gpsOk) ...[
          const SizedBox(height: 10),
          PrBanner(
            icon: Icons.location_off,
            child: Row(children: [
              Expanded(child: Text(trip.statusText)),
              TextButton(onPressed: onRetry, child: const Text('Retry')),
            ]),
          ),
        ],
        if (trip.error != null) ...[
          const SizedBox(height: 8),
          PrBanner(icon: Icons.error_outline, child: Text(trip.error!)),
        ],
        const SizedBox(height: 10),
        PrBanner(
          icon: Icons.info_outline,
          child: const Text(
            'Pause backend par nahi hai — trip sirf start aur end hoti hai, '
            'isliye Pause koi fake state nahi banata. Emergency school '
            'transport desk ko alert bhejta hai.',
          ),
        ),
      ],
    );
  }

  Widget _timeline(BuildContext context, bool on, String k, String v) {
    final cs = Theme.of(context).colorScheme;
    final done = trip.phase == TripPhase.ended;
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Column(children: [
        Container(width: 12, height: 12, decoration: BoxDecoration(
            color: on ? cs.primary : cs.outlineVariant, shape: BoxShape.circle)),
        if (on && !done)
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
    final canStart = !trip.isActive;
    final startLabel = trip.phase == TripPhase.ended ? 'New Trip' : 'Start Trip';
    return Column(children: [
      if (canStart) ...[
        PrButton(trip.busy ? 'Please wait…' : startLabel,
            icon: trip.phase == TripPhase.ended ? Icons.refresh : Icons.play_arrow,
            onTap: trip.busy ? null : () => onTrip('start-trip'),
            expanded: true),
      ],
      if (trip.isActive) ...[
        const SizedBox(height: 8),
        PrButton('End Trip',
            icon: Icons.stop,
            onTap: trip.busy ? null : () => onTrip('end-trip'),
            expanded: true),
        const SizedBox(height: 8),
        PrButton('Pause Trip',
            icon: Icons.pause, outlined: true, onTap: () => onTrip('pause-trip'), expanded: true),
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
        HermesNote(
          icon: Icons.groups_outlined,
          tone: HermesNoteTone.warn,
          message: 'Sample data — there is no driver-scoped student-roster '
              'endpoint yet, so the manifest below is prototype data. The '
              'driver\'s own route/vehicle ARE live (GET /transport/driver/me).',
        ),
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
    this.driver,
    this.driverLoaded = false,
  });

  final Api api;
  final List<DriverStudent> students;
  final bool emergencyFlag;
  final VoidCallback onToggleFlag;
  final DriverBlocked onBlocked;
  /// LIVE: the signed-in driver's own registry row (GET /transport/driver/me).
  final Map<String, dynamic>? driver;
  final bool driverLoaded;

  @override
  State<DriverIncidentScreen> createState() => _DriverIncidentScreenState();
}

class _DriverIncidentScreenState extends State<DriverIncidentScreen> {
  String _type = DriverData.incidentTypes.first;
  /// Selected student admission no. ('' = none) — real select, per prototype.
  String _studentAdm = '';
  final TextEditingController _desc = TextEditingController();

  /// LIVE history: GET /driver/incidents (honest-empty until a table exists).
  late Future<Map<String, dynamic>> _incidents;

  @override
  void initState() {
    super.initState();
    _incidents = widget.api.driverIncidents();
  }

  void _reload() => setState(() => _incidents = widget.api.driverIncidents());

  @override
  void dispose() {
    _desc.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final d = widget.driver;
    final live = widget.driverLoaded && d != null;
    final routeName = live ? '${d['route'] ?? ''}' : DriverData.routeName;
    final vehicleNo = live ? '${d['vehicle'] ?? ''}' : DriverData.vehicleNo;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        HermesNote(
          icon: Icons.report_problem_outlined,
          tone: HermesNoteTone.warn,
          message: live
              ? 'Incident HISTORY is LIVE (GET /driver/incidents). Submit stays '
                  'honest-blocked: no POST /driver/incidents endpoint exists, so '
                  'nothing is persisted.'
              : 'Incident history is LIVE (GET /driver/incidents); submit '
                  'honest-blocks (no POST endpoint). Driver row '
                  '(GET /transport/driver/me) abhi load nahi hua.',
        ),
        SectionHead('Report incident', marginTop: 0,
            trailing: StatusChip('Submitted by ${live ? '${d['name'] ?? ''}' : DriverData.driverFirst}', tone: PillTone.neutral)),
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
                Text(_nowStamp(), style: const TextStyle(fontSize: 14))),
            _field(context, 'Route', Icons.route, Text(routeName, style: const TextStyle(fontSize: 14))),
            _field(context, 'Vehicle', Icons.directions_bus, Text(vehicleNo, style: const TextStyle(fontSize: 14))),
            _field(context, 'Student (optional)', Icons.person,
                DropdownButton<String>(
                  value: _studentAdm,
                  isExpanded: true,
                  underline: const SizedBox.shrink(),
                  items: [
                    const DropdownMenuItem(value: '', child: Text('— None —')),
                    for (final st in widget.students)
                      DropdownMenuItem(value: st.adm, child: Text('${st.name} (${st.adm})')),
                  ],
                  onChanged: (v) => setState(() => _studentAdm = v ?? ''),
                )),
            _field(context, 'Description', Icons.info_outline,
                TextField(
                  controller: _desc,
                  maxLines: 3,
                  minLines: 2,
                  style: const TextStyle(fontSize: 13),
                  decoration: const InputDecoration(
                    hintText: 'Describe what happened and any action taken',
                    border: InputBorder.none,
                    isDense: true,
                  ),
                )),
            _field(context, 'Photo (optional)', Icons.camera_alt, PrActionChip('Attach photo', icon: Icons.camera_alt,
                onTap: () => widget.onBlocked('Attach photo',
                    'Photo attachment is captured in the real app with the device '
                    'camera; no upload endpoint is confirmed for the driver role.'))),
            _field(context, 'GPS location', Icons.gps_fixed,
                Text('Live trip GPS chalu ho sakta hai, par incident ke saath '
                    'location attach karne ka endpoint nahi hai — isliye yahan '
                    'koi coordinate nahi dikhaya jaata.',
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
            'No POST /driver/incidents endpoint exists (backend driver module is '
            'read-only — GET /driver/incidents only). The prototype stores '
            'incidents in local demo state (D_incidents); nothing is persisted, '
            'so submit is honest-blocked rather than faked.'),
            expanded: true),
        const SizedBox(height: 20),
        SectionHead('History',
            trailing: FutureBuilder<Map<String, dynamic>>(
              future: _incidents,
              builder: (context, snap) {
                final n = ((snap.data?['data'] as List?) ?? const []).length;
                return StatusChip('$n reports', tone: PillTone.ok);
              },
            )),
        const SizedBox(height: 8),
        FutureBuilder<Map<String, dynamic>>(
          future: _incidents,
          builder: (context, snap) {
            if (snap.connectionState != ConnectionState.done) {
              return const PrSkeletonList();
            }
            if (snap.hasError) {
              return PrError(message: 'Incident history load nahi hua: ${snap.error}', onRetry: _reload);
            }
            final data = snap.data ?? const <String, dynamic>{};
            final meta = data['meta'];
            final available = meta is Map ? (meta['available'] as bool? ?? true) : true;
            final reason = meta is Map ? '${meta['reason'] ?? ''}' : '';
            final rows = (data['data'] as List? ?? const []);
            if (!available) {
              return PrEmpty(
                icon: Icons.task_alt,
                title: 'No incident history yet',
                sub: 'Backend driver-incidents table abhi nahi hai ($reason) — '
                    'a clean record is worth celebrating.',
              );
            }
            if (rows.isEmpty) {
              return PrEmpty(
                icon: Icons.task_alt,
                title: 'No incidents reported yet',
                sub: 'A clean record is worth celebrating — share a safety '
                    'milestone instead.',
              );
            }
            return SectionCard(
              padding: const EdgeInsets.symmetric(vertical: 4),
              children: [for (final r in rows) _incidentRow(context, r)],
            );
          },
        ),
      ],
    );
  }

  /// One live incident row (generic key→value, honest '—' for a missing key).
  Widget _incidentRow(BuildContext context, Object raw) {
    final cs = Theme.of(context).colorScheme;
    final m = raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
    final emergency = (m['emergency'] == true) || '${m['type'] ?? ''}'.toLowerCase().contains('medical');
    final type = '${m['type'] ?? '—'}';
    final date = '${m['date'] ?? m['created_at'] ?? '—'}';
    final desc = '${m['description'] ?? m['desc'] ?? '—'}';
    final id = '${m['id'] ?? '—'}';
    final gps = '${m['gps'] ?? m['location'] ?? '—'}';
    final status = '${m['status'] ?? 'Submitted'}';
    return ListTile(
      leading: Icon(emergency ? Icons.warning : Icons.report,
          color: emergency ? cs.error : cs.primary),
      title: Text('$type · $date', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      subtitle: Text('$desc\n$id · GPS $gps',
          style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
      isThreeLine: true,
      trailing: StatusChip(status,
          tone: status == 'Reviewed' ? PillTone.ok : PillTone.warn),
    );
  }

  /// Honest local timestamp for the incident form's date/time field (the
  /// prototype seeds a fixed mock value; we never present that as "now").
  String _nowStamp() {
    final n = DateTime.now();
    String two(int v) => v.toString().padLeft(2, '0');
    return '${n.year}-${two(n.month)}-${two(n.day)} ${two(n.hour)}:${two(n.minute)}';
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
  const DriverVehicleScreen({
    super.key,
    required this.onBlocked,
    this.driver,
    this.driverLoaded = false,
    this.trip = const DriverTripView(),
    required this.onRetry,
  });
  final DriverBlocked onBlocked;
  /// LIVE: the signed-in driver's own registry row (GET /transport/driver/me).
  final Map<String, dynamic>? driver;
  final bool driverLoaded;
  final DriverTripView trip;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final d = driver;
    final live = driverLoaded && d != null;
    final vehicleNo = trip.vehicle ?? (live ? '${d['vehicle'] ?? ''}' : DriverData.vehicleNo);
    final routeName = trip.route ?? (live ? '${d['route'] ?? ''}' : DriverData.routeName);
    final reg = live ? '${d['license'] ?? ''}' : DriverData.vehicleReg;
    final gpsDeviceStatus = trip.gpsOk ? 'Active (device)' : 'Inactive';
    final lastSeen = trip.lastFix == null
        ? '—'
        : '${DriverTripView.hhmm(trip.lastFix!.recordedAt)} · ${trip.gpsCoords}';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _liveNote(live,
            'Live driver row (GET /transport/driver/me) — assigned '
            'vehicle/route. Type/capacity are not in the registry row and '
            'stay sample; the GPS device row now comes from this phone.'),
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
              MapEntry('Device ID', 'This phone · ${DriverData.gpsId}'),
              MapEntry('Device status', gpsDeviceStatus),
              MapEntry('Last seen', lastSeen),
            ]),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
            trip.gpsOk
                ? 'GPS isi phone se aa raha hai (foreground service, har 15 s). '
                    'Fix sirf active trip ke dauraan bheja jaata hai.'
                : '${trip.statusText}. ${trip.supported ? 'Permission / device location check karo, phir Retry.' : 'Web par background GPS nahi hoti — mobile app chahiye.'}',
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

  Future<void> _markAll() async {
    try {
      final n = await widget.api.notificationsMarkAllRead();
      _reload();
      widget.onChanged();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('All notifications marked read ($n updated)')));
    } catch (e) {
      if (!mounted) return;
      widget.onBlocked('Mark all read',
          'POST /notifications/mark-all-read failed: $e. Nothing was marked.');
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
                    ? PrActionChip('Mark all read', icon: Icons.task_alt,
                        onTap: _markAll)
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
        _liveNote(live,
            'Live driver row (GET /transport/driver/me) — name, '
            'code, mobile. DOB/address/email are not in the registry row '
            'and stay sample.'),
        HermesHero(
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
    this.trip = const DriverTripView(),
    required this.onRetry,
  });

  final bool notifPref;
  final bool bioPref;
  final int notifCount;
  final void Function(String id) onNav;
  final void Function(String key, bool value) onPref;
  final VoidCallback onSignOut;
  final DriverBlocked onBlocked;
  final VoidCallback onNotificationPrefs;
  final DriverTripView trip;
  final VoidCallback onRetry;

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
        HermesHero(name: DriverData.driverName, subtitle: 'Driver · ${DriverData.driverId}', tag: 'Driver'),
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
            ListTile(
              leading: Icon(trip.gpsOk ? Icons.gps_fixed : Icons.gps_off),
              title: const Text('Live tracking', style: TextStyle(fontSize: 15)),
              subtitle: Text(
                  '${trip.statusText} · ${trip.usesService ? 'background service (trip end par band)' : 'sirf app khula hone par'}',
                  style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
              trailing: TextButton(onPressed: onRetry, child: const Text('Retry')),
            ),
            const PerfSettingTile(),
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
  /// LIVE cards: GET /driver/recognition-cards (honest-empty until a table).
  late Future<Map<String, dynamic>> _cards;

  @override
  void initState() {
    super.initState();
    _cards = widget.api.driverRecognitionCards();
  }

  void _reload() => setState(() => _cards = widget.api.driverRecognitionCards());

  @override
  Widget build(BuildContext context) {
    Widget kpi(String v, String l) => Column(children: [
          Text(v, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
          Text(l, style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant)),
        ]);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        HermesNote(
          icon: Icons.share_outlined,
          tone: HermesNoteTone.warn,
          message: 'Recognition cards are LIVE (GET /driver/recognition-cards). '
              'Share stays consent-gated (C28); no share endpoint is confirmed '
              'for the driver role.',
        ),
        SectionHead('Recognition', marginTop: 4,
            trailing: StatusChip(widget.consent ? 'Consent on' : 'Shareable',
                tone: widget.consent ? PillTone.ok : PillTone.neutral, icon: Icons.verified)),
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
            Switch(value: widget.consent, onChanged: (_) => widget.onConsent()),
          ]),
        ),
        SectionHead('Recognition cards',
            trailing: FutureBuilder<Map<String, dynamic>>(
              future: _cards,
              builder: (context, snap) {
                final n = ((snap.data?['data'] as List?) ?? const []).length;
                return Text('$n',
                    style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant));
              },
            )),
        const SizedBox(height: 8),
        FutureBuilder<Map<String, dynamic>>(
          future: _cards,
          builder: (context, snap) {
            if (snap.connectionState != ConnectionState.done) {
              return const PrSkeletonList();
            }
            if (snap.hasError) {
              return PrError(message: 'Recognition cards load nahi hue: ${snap.error}', onRetry: _reload);
            }
            final data = snap.data ?? const <String, dynamic>{};
            final meta = data['meta'];
            final available = meta is Map ? (meta['available'] as bool? ?? true) : true;
            final reason = meta is Map ? '${meta['reason'] ?? ''}' : '';
            final rows = (data['data'] as List? ?? const []);
            if (!available || rows.isEmpty) {
              return PrEmpty(
                icon: Icons.emoji_events_outlined,
                title: 'No recognition cards yet',
                sub: available
                    ? 'Aapka transport-safety record abhi koi card generate nahi karta.'
                    : 'Backend recognition-cards table abhi nahi hai ($reason).',
              );
            }
            return SectionCard(
              padding: const EdgeInsets.symmetric(vertical: 6),
              children: [for (final r in rows) _cardRow(context, r)],
            );
          },
        ),
      ],
    );
  }

  Widget _cardRow(BuildContext context, Object raw) {
    final m = raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
    final emoji = '${m['emoji'] ?? m['icon'] ?? '🏅'}';
    final title = '${m['title'] ?? m['name'] ?? '—'}';
    final sub = '${m['sub'] ?? m['achievement'] ?? m['subtitle'] ?? '—'}';
    final who = '${m['who'] ?? DriverData.driverName}';
    return ListTile(
      leading: Text(emoji, style: const TextStyle(fontSize: 22)),
      title: Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      subtitle: Text('$who · $sub', style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
      trailing: const Icon(Icons.share, size: 18),
      onTap: () => widget.onBlocked(
          'Share to Instagram',
          widget.consent
              ? 'No social-share endpoint is confirmed for the driver role '
                  '(the prototype logs a mock reach only). Sharing to Instagram '
                  'is honest-blocked rather than faked.'
              : 'Consent is OFF — turn on Share consent (C28) before sharing. '
                  'Even with consent, no share endpoint is confirmed for the '
                  'driver role.'),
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