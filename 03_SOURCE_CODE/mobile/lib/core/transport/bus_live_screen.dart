/// LIVE BUS VIEWER — the shared full-screen surface
/// (owner request 2026-12-21: "live bus tracking feature and wire it to all
/// users").
///
/// Used by the PARENT app (one row per ward + child switcher) and the STUDENT
/// app (own bus only). The principal fleet screen composes the same widgets from
/// its own file. Everything rendered comes from [BusLiveView] — real server
/// fields only, `—` for what the server did not send (C28).
library;

import 'package:flutter/material.dart';

import '../perf/motion_profile.dart';
import '../widgets/bus_live_map.dart';
import '../widgets/count_up.dart';
import '../widgets/icon_motion.dart';
import '../widgets/press_scale.dart';
import 'bus_live.dart';
import 'bus_live_poller.dart';

/// Full-screen live bus viewer.
class BusLiveScreen extends StatefulWidget {
  const BusLiveScreen({
    super.key,
    required this.title,
    required this.fetch,
    this.initialKey,
    this.onBack,
    this.showChildSwitcher = false,
    this.onCall,
    this.emptyHint,
    this.subtitle,
    this.embedded = false,
  });

  final String title;

  /// One parsed snapshot per poll (already merged with the last-known store).
  final BusLiveFetch<List<BusLiveView>> fetch;

  /// Key ([BusLiveView.sessionKey]) to open first (parent child switcher).
  final String? initialKey;

  final VoidCallback? onBack;

  /// Parent only: >1 ward → a child switcher above the map.
  final bool showChildSwitcher;

  /// Parent only: real `tel:` launch (the project's dialer pattern).
  final Future<void> Function(String phone)? onCall;

  /// Extra honest line under the no-assignment state.
  final String? emptyHint;
  final String? subtitle;

  /// Rendered INSIDE a role shell that already has its app bar (the parent /
  /// student `bus` screen) instead of pushing its own Scaffold.
  final bool embedded;

  @override
  State<BusLiveScreen> createState() => _BusLiveScreenState();
}

class _BusLiveScreenState extends State<BusLiveScreen> with WidgetsBindingObserver {
  late final BusLivePoller<List<BusLiveView>> _poller;
  final BusLastKnownStore _lastKnown = BusLastKnownStore();
  String? _selectedKey;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _selectedKey = widget.initialKey;
    _poller = BusLivePoller<List<BusLiveView>>(
      fetch: () async => _lastKnown.merge(await widget.fetch()),
    )..addListener(_onPoll);
    _poller.start();
  }

  void _onPoll() {
    if (!mounted) return;
    setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Polling pauses in the background and refreshes on resume.
    _poller.handleLifecycle(state);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _poller.removeListener(_onPoll);
    _poller.dispose();
    super.dispose();
  }

  List<BusLiveView> get _views => _poller.snapshot ?? const <BusLiveView>[];

  BusLiveView? get _selected {
    final views = _views;
    if (views.isEmpty) return null;
    final key = _selectedKey;
    if (key != null) {
      for (final v in views) {
        if (v.sessionKey == key) return v;
      }
    }
    return views.first;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final v = _selected;
    final content = Column(children: [
      if (!widget.embedded) _header(context) else _compactHeader(context, v),
      if (_poller.offline) const _OfflineBanner(),
      Expanded(child: _body(context, v)),
    ]);
    if (widget.embedded) return content;
    return Scaffold(backgroundColor: cs.surface, body: SafeArea(child: content));
  }

  /// Embedded (inside the role shell, which already draws the app bar).
  Widget _compactHeader(BuildContext context, BusLiveView? v) {
    final cs = Theme.of(context).colorScheme;
    final age = _poller.secondsSinceOk ?? v?.fix?.ageSeconds;
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 4, 8, 4),
      child: Row(children: [
        Expanded(
          child: Text('Live tracking',
              style: TextStyle(
                  fontSize: 15, fontWeight: FontWeight.w700, color: cs.onSurface)),
        ),
        if (v != null)
          BusStatusChip(status: v.status, ageSeconds: age ?? v.fix?.ageSeconds),
        IconButton(
          tooltip: 'Refresh',
          onPressed: _poller.refresh,
          icon: const Icon(Icons.refresh, size: 19),
        ),
      ]),
    );
  }

  Widget _header(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final v = _selected;
    final age = _poller.secondsSinceOk ?? v?.fix?.ageSeconds;
    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 6, 14, 6),
      child: Row(children: [
        IconButton(
          tooltip: 'Back',
          onPressed: () {
            widget.onBack?.call();
            Navigator.of(context).maybePop();
          },
          icon: const Icon(Icons.arrow_back),
        ),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(widget.title,
                style: TextStyle(
                    fontSize: 17, fontWeight: FontWeight.w700, color: cs.onSurface)),
            if (widget.subtitle != null)
              Text(widget.subtitle!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
          ]),
        ),
        if (v != null)
          BusStatusChip(status: v.status, ageSeconds: age ?? v.fix?.ageSeconds),
        IconButton(
          tooltip: 'Refresh',
          onPressed: _poller.refresh,
          icon: const Icon(Icons.refresh),
        ),
      ]),
    );
  }

  Widget _body(BuildContext context, BusLiveView? v) {
    if (_poller.loading) return const Center(child: CircularProgressIndicator());
    if (v == null) {
      return _NoAssignment(
        reason: _poller.error?.toString(),
        hint: widget.emptyHint,
      );
    }
    return ListView(padding: const EdgeInsets.fromLTRB(12, 4, 12, 20), children: [
      if (widget.showChildSwitcher && _views.length > 1) _childSwitcher(context),
      if (!v.assigned) _NoAssignment(hint: widget.emptyHint),
      if (v.assigned) ...[
        _tripHeadline(context, v),
        const SizedBox(height: 10),
        BusLiveMap(
          view: v,
          height: 300,
          offline: _poller.offline,
          ageSeconds: _poller.secondsSinceOk ?? v.fix?.ageSeconds,
        ),
        const SizedBox(height: 12),
        _facts(context, v),
        const SizedBox(height: 10),
        _driverCard(context, v),
        if (v.stops.isNotEmpty) ...[
          const SizedBox(height: 14),
          _stopsList(context, v),
        ],
      ],
      const SizedBox(height: 14),
      _honestyNote(context),
    ]);
  }

  Widget _childSwitcher(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(children: [
          for (final v in _views)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: PressScale(
                onTap: () => setState(() => _selectedKey = v.sessionKey),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                  decoration: BoxDecoration(
                    color: v.sessionKey == _selected?.sessionKey
                        ? cs.primaryContainer
                        : cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: cs.outlineVariant),
                  ),
                  child: Text(
                    v.childLabel,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: v.sessionKey == _selected?.sessionKey
                          ? cs.onPrimaryContainer
                          : cs.onSurface,
                    ),
                  ),
                ),
              ),
            ),
        ]),
      ),
    );
  }

  Widget _tripHeadline(BuildContext context, BusLiveView v) {
    final cs = Theme.of(context).colorScheme;
    final m = MotionProfile.of(context);
    return Row(children: [
      IconMotion(
        kind: motionForKey('delivery'),
        child: Icon(Icons.directions_bus, color: cs.primary, size: 22),
      ),
      const SizedBox(width: 10),
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(v.childLabel,
              style: TextStyle(
                  fontSize: 15, fontWeight: FontWeight.w700, color: cs.onSurface)),
          Text(
            '${v.route ?? kBusEmpty} · ${v.vehicle ?? kBusEmpty}',
            style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant),
          ),
        ]),
      ),
      if (v.etaSeconds != null)
        Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          CountUpText(
            busEtaLabel(v.etaSeconds),
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              fontFamily: 'SpaceGrotesk',
              color: cs.primary,
            ),
          ),
          Text(m.off ? 'ETA' : 'ETA · next stop',
              style: TextStyle(fontSize: 10, color: cs.onSurfaceVariant)),
        ]),
    ]);
  }

  Widget _facts(BuildContext context, BusLiveView v) {
    final cs = Theme.of(context).colorScheme;
    final next = v.nextStop;
    Widget row(IconData icon, String k, String val) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Row(children: [
            Icon(icon, size: 15, color: cs.onSurfaceVariant),
            const SizedBox(width: 8),
            SizedBox(
              width: 96,
              child: Text(k,
                  style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
            ),
            Expanded(
              child: Text(val,
                  style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface)),
            ),
          ]),
        );
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
      decoration: BoxDecoration(
        color: cs.surfaceContainer,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Column(children: [
        row(Icons.place_outlined, 'Next stop', next?.name ?? kBusEmpty),
        row(Icons.timer_outlined, 'ETA',
            v.etaSeconds == null ? kBusEmpty : busEtaLabel(v.etaSeconds)),
        row(Icons.speed, 'Speed',
            v.fix?.speed == null ? kBusEmpty : '${v.fix!.speed!.toStringAsFixed(0)} km/h'),
        row(Icons.update, 'Last fix', busAgeLabel(v.fix?.ageSeconds)),
        row(Icons.trip_origin, 'Trip', v.tripActive ? 'On trip' : 'Off trip'),
      ]),
    );
  }

  Widget _driverCard(BuildContext context, BusLiveView v) {
    final cs = Theme.of(context).colorScheme;
    final phone = v.driverMobile;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Row(children: [
        CircleAvatar(
          radius: 19,
          backgroundColor: cs.primaryContainer,
          child: Icon(Icons.person, color: cs.onPrimaryContainer, size: 20),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(v.driverName ?? kBusEmpty,
                style: TextStyle(
                    fontSize: 13, fontWeight: FontWeight.w700, color: cs.onSurface)),
            Text(phone ?? 'Number on record nahi hai',
                style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
          ]),
        ),
        if (widget.onCall != null && phone != null)
          PressScale(
            onTap: () => widget.onCall!(phone),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: cs.primary,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Icon(Icons.call, size: 15, color: cs.onPrimary),
                const SizedBox(width: 6),
                Text('Call',
                    style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: cs.onPrimary)),
              ]),
            ),
          ),
      ]),
    );
  }

  Widget _stopsList(BuildContext context, BusLiveView v) {
    final cs = Theme.of(context).colorScheme;
    final next = v.nextStop;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('Route stops',
          style: TextStyle(
              fontSize: 13, fontWeight: FontWeight.w700, color: cs.onSurface)),
      const SizedBox(height: 6),
      Container(
        decoration: BoxDecoration(
          color: cs.surfaceContainer,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Column(children: [
          for (var i = 0; i < v.stops.length; i++)
            ListTile(
              dense: true,
              leading: Icon(
                next != null && v.stops[i].name == next.name
                    ? Icons.radio_button_checked
                    : Icons.radio_button_unchecked,
                size: 18,
                color: next != null && v.stops[i].name == next.name
                    ? cs.primary
                    : cs.outline,
              ),
              title: Text(v.stops[i].name,
                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
              trailing: next != null && v.stops[i].name == next.name
                  ? Text(busEtaLabel(v.etaSeconds),
                      style: TextStyle(fontSize: 11.5, color: cs.primary))
                  : null,
            ),
        ]),
      ),
    ]);
  }

  Widget _honestyNote(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Row(children: [
      Icon(Icons.info_outline, size: 14, color: cs.onSurfaceVariant),
      const SizedBox(width: 6),
      Expanded(
        child: Text(
          'Har ${kBusPollInterval.inSeconds}s par server se fresh position. '
          'App background me poll rukta hai; wapas aate hi turant refresh.',
          style: TextStyle(fontSize: 10.5, color: cs.onSurfaceVariant),
        ),
      ),
    ]);
  }
}

/// Honest no-assignment state: no invented route, no invented position.
class _NoAssignment extends StatelessWidget {
  const _NoAssignment({this.reason, this.hint});
  final String? reason;
  final String? hint;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(padding: const EdgeInsets.all(16), children: [
      const SizedBox(height: 30),
      Icon(Icons.directions_bus_outlined, size: 46, color: cs.outline),
      const SizedBox(height: 12),
      Text('Bus assigned nahi hai',
          textAlign: TextAlign.center,
          style: TextStyle(
              fontSize: 16, fontWeight: FontWeight.w700, color: cs.onSurface)),
      const SizedBox(height: 6),
      Text(
        hint ??
            'Is account ke liye school ne koi transport assignment record nahi '
                'kiya. School office se contact karke bus/route assign karwao — '
                'yahan koi dummy bus ya dummy position nahi dikhayi jaati.',
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
      ),
      if (reason != null) ...[
        const SizedBox(height: 10),
        Text(reason!,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 10.5, color: cs.error)),
      ],
      const SizedBox(height: 18),
      Center(
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHigh,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: cs.outlineVariant),
          ),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.call_outlined, size: 14, color: cs.onSurfaceVariant),
            const SizedBox(width: 6),
            Text('School office se contact karo',
                style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
          ]),
        ),
      ),
    ]);
  }
}

/// Last poll failed but real data is still on screen — never a fake success.
class _OfflineBanner extends StatelessWidget {
  const _OfflineBanner();

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      width: double.infinity,
      color: cs.errorContainer,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      child: Row(children: [
        Icon(Icons.cloud_off, size: 15, color: cs.onErrorContainer),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            'Offline · retrying — niche dikh rahi position pichle successful '
            'poll ki hai.',
            style: TextStyle(fontSize: 11, color: cs.onErrorContainer),
          ),
        ),
      ]),
    );
  }
}
