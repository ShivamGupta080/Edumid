import 'dart:io';

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart' show PillTone;
import '../principal/principal_widgets.dart';
import 'parent_data.dart';

/// Faithful port of the Parent prototype's data screens
/// (`screenHome`, `screenIdcard`, `screenVerify`, `screenBus`,
/// `screenCorrection`, `screenAttendance`, `screenNotices`, `screenWards`,
/// `screenWardDash`, `screenSocial`, `screenMore`).
///
/// The prototype is a DESIGN mock (its own comments say "design-only, no real
/// student data" and the attendance screen says "outside the approved Parent
/// scope … shown as a demo preview pending SOW approval"). This port renders
/// that mock faithfully ([parent_data.dart]) but wires NO fake backend: every
/// WRITE whose endpoint/guard is not confirmed for the `parent` role calls
/// [ParentActions.onBlocked] → `showBlockedDialog`, naming the missing endpoint
/// or rule (R-1/R-2). Only navigation between screens, the LIVE notifications
/// inbox and sign-out do real work.
///
/// The guard audit behind each honest-block lives in `parent_app.dart`.

/// Callbacks handed to every screen.
class ParentActions {
  const ParentActions({required this.onNav, required this.onBlocked});
  final void Function(String screenId) onNav;
  final void Function(String title, String reason) onBlocked;
}

/* ------------------------------------------------------------------ */
/* Shared building blocks (prototype `.id-hero`, `.status-flow`, etc.) */
/* ------------------------------------------------------------------ */

/// The prototype's `photoSvg()` placeholder — a rounded square with a person
/// glyph. No real student photo is loaded (C28: no PII in a demo).
Widget parPhotoBox(BuildContext context, {double w = 64, double h = 72}) {
  final cs = Theme.of(context).colorScheme;
  return Container(
    width: w,
    height: h,
    decoration: BoxDecoration(
      color: cs.surfaceContainerHigh,
      borderRadius: BorderRadius.circular(12),
    ),
    child: Icon(Icons.person_outline, size: w * 0.5, color: cs.outline),
  );
}

/// The prototype's `avatarSvg(parent.name)` — a circular initial avatar.
Widget parAvatar(BuildContext context, String name, {double r = 26}) {
  final cs = Theme.of(context).colorScheme;
  return CircleAvatar(
    radius: r,
    backgroundColor: cs.primaryContainer,
    child: Text(
        name.split(' ').map((e) => e.isEmpty ? '' : e[0]).take(2).join(),
        style: TextStyle(
            color: cs.onPrimaryContainer, fontWeight: FontWeight.w700)),
  );
}

/// The prototype's `wardChips()` — pick-a-child chips (client-side only).
Widget parWardChips(BuildContext context, List<ParWard> wards, int selected,
    void Function(int) onSelect) {
  return Wrap(
    spacing: 8,
    runSpacing: 8,
    children: [
      for (var i = 0; i < wards.length; i++)
        InputChip(
          avatar: CircleAvatar(child: Text(wards[i].firstName.substring(0, 1))),
          label: Text(wards[i].firstName),
          selected: i == selected,
          onPressed: () => onSelect(i),
        ),
    ],
  );
}

/// The prototype's `statusSummary()` — 4 tappable ID-card status rows.
Widget parStatusSummary(BuildContext context, ParWard w, ParentActions act) {
  Widget row(String label, String val, PillTone tone, String nav) => ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 12),
        title: Text(label, style: Theme.of(context).textTheme.bodyMedium),
        trailing: Row(mainAxisSize: MainAxisSize.min, children: [
          PrPill(val, tone: tone),
          const Icon(Icons.chevron_right, size: 20),
        ]),
        onTap: () => act.onNav(nav),
      );
  return Card(
    margin: const EdgeInsets.only(top: 14),
    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('ID-card project status',
                style: Theme.of(context).textTheme.titleSmall),
            Text(w.proof.lastUpdated,
                style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      ),
      row('Photo Status', w.proof.photoStatus,
          w.proof.photoStatus == 'Captured' ? PillTone.ok : PillTone.warn, 'verify'),
      row('Student Data Status', w.proof.studentDataStatus,
          w.proof.studentDataStatus == 'Complete' ? PillTone.ok : PillTone.warn,
          'verify'),
      row('Proof Status', w.proof.status,
          w.proof.status == 'Approved' ? PillTone.ok : PillTone.warn, 'verify'),
      row('ID Card Status', w.proof.idStatus,
          w.proof.idStatus == 'Delivered' ? PillTone.ok : PillTone.warn, 'idcard'),
    ]),
  );
}

/// The prototype's `statusFlow()` — the 6-step ID-card workflow strip.
Widget parStatusFlow(BuildContext context, ParWard w) {
  final cs = Theme.of(context).colorScheme;
  final raw = parIdStatusFlow.indexWhere((x) => x.s == w.idStatus);
  final curIdx = raw < 0 ? 0 : raw;
  return Padding(
    padding: const EdgeInsets.only(top: 14),
    child: Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Workflow', style: Theme.of(context).textTheme.titleSmall),
            const SizedBox(height: 10),
            Row(
              children: [
                for (var i = 0; i < parIdStatusFlow.length; i++)
                  Expanded(
                    child: Column(children: [
                      Icon(
                        i <= curIdx
                            ? Icons.check_circle
                            : Icons.radio_button_unchecked,
                        size: 20,
                        color: i <= curIdx ? cs.primary : cs.outline,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        parIdStatusFlow[i].s,
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.labelSmall,
                      ),
                    ]),
                  ),
              ],
            ),
          ],
        ),
      ),
    ),
  );
}

/// The prototype's `nextSteps(w)` — "Next step" guidance card.
Widget parNextSteps(BuildContext context, ParWard w, ParentActions act) {
  final s = w.proof;
  final steps = <(String, bool, String)>[
    ('Student photo', s.photoStatus == 'Captured' || s.photoStatus == 'Approved', 'verify'),
    ('Student data', s.studentDataStatus == 'Complete', 'verify'),
    ('Proof review', s.status == 'Approved', 'verify'),
    ('ID card issued', s.idStatus == 'Delivered', 'idcard'),
  ];
  final first = steps.indexWhere((e) => !e.$2);
  final doneN = steps.where((e) => e.$2).length;
  final title = switch (first) {
    -1 => 'All steps complete',
    0 => 'Student photo pending',
    1 => 'Verify student data',
    2 => 'Proof ready — review it',
    _ => 'Card not issued yet',
  };
  final sub = switch (first) {
    -1 => 'The ID card has been printed and dispatched to the school.',
    0 => 'The school has not captured the photo yet. Complete it in Proof Verification.',
    1 => 'Some student details are incomplete. Verify them in Proof Verification.',
    2 => 'Proof v${s.version} is ready for review. Check the details and confirm.',
    _ => 'Track the card on the ID Card screen.',
  };
  final btn = switch (first) {
    -1 => 'View ID card',
    2 => 'Review proof',
    3 => 'View ID card',
    _ => 'Open Proof Verification',
  };
  return Card(
    margin: const EdgeInsets.only(top: 14),
    child: Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Next step', style: Theme.of(context).textTheme.titleSmall),
              Text('$doneN of ${steps.length} done',
                  style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
          const SizedBox(height: 6),
          Text(title, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(sub, style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 10),
          for (var i = 0; i < steps.length; i++)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 3),
              child: Row(children: [
                Icon(
                  steps[i].$2 ? Icons.check : Icons.radio_button_unchecked,
                  size: 18,
                  color: steps[i].$2
                      ? Theme.of(context).colorScheme.primary
                      : Theme.of(context).colorScheme.outline,
                ),
                const SizedBox(width: 8),
                Expanded(
                    child: Text(steps[i].$1,
                        style: Theme.of(context).textTheme.bodyMedium)),
                if (i == first) const PrPill('Next', tone: PillTone.ok),
              ]),
            ),
          const SizedBox(height: 12),
          PrButton(btn,
              icon: Icons.chevron_right,
              onTap: () =>
                  act.onNav(first < 0 ? 'idcard' : steps[first].$3)),
        ],
      ),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Screen: Home (child summary)                                        */
/* ------------------------------------------------------------------ */

class ParentHomeScreen extends StatelessWidget {
  const ParentHomeScreen({
    super.key,
    required this.wards,
    required this.selected,
    required this.actions,
    required this.onSelectWard,
  });
  final List<ParWard> wards;
  final int selected;
  final ParentActions actions;
  final void Function(int) onSelectWard;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final w = wards[selected];
    Widget quick(String nav, IconData icon, String label, String sub) => Card(
          margin: EdgeInsets.zero,
          child: InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: () => actions.onNav(nav),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(icon, color: theme.colorScheme.primary),
                  const SizedBox(height: 6),
                  Text(label,
                      textAlign: TextAlign.center,
                      style: theme.textTheme.labelLarge),
                  const SizedBox(height: 2),
                  Text(sub,
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodySmall),
                ],
              ),
            ),
          ),
        );

    return ListView(padding: const EdgeInsets.all(12), children: [
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          gradient: LinearGradient(colors: [
            theme.colorScheme.primaryContainer,
            theme.colorScheme.secondaryContainer
          ]),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(children: [
          parAvatar(context, parParent.name, r: 30),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Hi, ${parParent.firstName}',
                  style: theme.textTheme.headlineSmall),
              Text('${parParent.relation} · ${w.school}',
                  style: theme.textTheme.bodyMedium),
              const SizedBox(height: 6),
              Wrap(spacing: 8, runSpacing: 6, children: [
                PrActionChip(parParent.phone, icon: Icons.phone),
                PrActionChip(w.session, icon: Icons.calendar_today),
              ]),
              const SizedBox(height: 8),
              PrPill('Verified Parent', tone: PillTone.ok),
            ]),
          ),
        ]),
      ),
      Card(
        margin: const EdgeInsets.only(top: 14),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('My wards (${wards.length})',
                    style: theme.textTheme.titleSmall),
                PrActionChip('Manage', onTap: () => actions.onNav('wards')),
              ],
            ),
            const SizedBox(height: 8),
            parWardChips(context, wards, selected, onSelectWard),
          ]),
        ),
      ),
      parStatusSummary(context, w, actions),
      parStatusFlow(context, w),
      parNextSteps(context, w, actions),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Quick actions', style: theme.textTheme.titleMedium),
      ),
      GridView.count(
        crossAxisCount: 2,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        childAspectRatio: 1.5,
        children: [
          quick('idcard', Icons.badge_outlined, 'Student ID Card', 'Front & back · QR'),
          quick('verify', Icons.verified_outlined, 'Proof Verification', 'Review & confirm'),
          quick('bus', Icons.directions_bus_outlined, 'Live Bus Tracking', 'ETA & route'),
          quick('correction', Icons.report_outlined, 'Correction Request', 'Report wrong data'),
          quick('attendance', Icons.calendar_month, 'Ward Attendance', 'This term summary'),
          quick('notices', Icons.campaign_outlined, 'Ward Notices', 'School alerts'),
          quick('wards', Icons.group_outlined, 'My Wards', 'Select & switch'),
          quick('social', Icons.share_outlined, 'Recognition', 'Share achievements'),
        ],
      ),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(child: Text(w.name, style: theme.textTheme.titleMedium)),
            PrPill(w.className, tone: PillTone.ok),
          ],
        ),
      ),
      Card(
        child: ListTile(
          leading: parPhotoBox(context, w: 48, h: 56),
          title: Text(w.name, style: theme.textTheme.titleMedium),
          subtitle: Text('${w.school}\n${w.admission} · Roll ${w.roll}'),
          isThreeLine: true,
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Transport', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: ListTile(
          leading: Icon(Icons.directions_bus, color: theme.colorScheme.primary),
          title: Text(w.bus.route),
          subtitle: Text(
              '${w.bus.no} · ${w.bus.stop} · pickup ${w.bus.time} · ETA ${w.bus.eta}'),
          trailing: PrPill(w.bus.status, tone: PillTone.ok),
          onTap: () => actions.onNav('bus'),
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('Notifications', style: theme.textTheme.titleMedium),
            PrActionChip('See all', onTap: () => actions.onNav('notifications')),
          ],
        ),
      ),
      Card(
        child: Column(children: [
          for (final n in parParentNotifs.take(3))
            ListTile(
              leading: const Icon(Icons.notifications),
              title: Text(n.title),
              subtitle: Text('${n.cat} · ${n.time}'),
            ),
        ]),
      ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Student ID Card (read-only, C28)                            */
/* ------------------------------------------------------------------ */

class ParentIdCardScreen extends StatelessWidget {
  const ParentIdCardScreen(
      {super.key, required this.ward, required this.actions, this.api, this.liveWardId = ''});
  final ParWard ward;
  final ParentActions actions;
  final Api? api;
  final String liveWardId;

  void _blockCard(String what) {
    actions.onBlocked(
        what,
        'No parent-scoped ID-card endpoint is confirmed. The only card route, '
            'GET /api/student/id-card, resolves STRICTLY to the signed-in '
            'STUDENT\'s own record (its service returns null → 404 for a '
            'non-student caller), so a parent cannot read a ward\'s card or a '
            'real signed QR token. Nothing was downloaded or shared.');
  }

  /// GET /api/student/id-card/pdf?student_id=<ward> — the ward's watermarked
  /// digital copy. A live (phone-matched) ward id downloads the real PDF; a
  /// demo/preview ward id gets the honest 404 (never a fake success). QR stays
  /// blocked (no real signed token for a preview ward).
  Future<void> _downloadWardPdf(BuildContext context) async {
    final api = this.api;
    if (api == null) {
      _blockCard('Download ID-card PDF');
      return;
    }
    // Real phone-matched ward id wins; otherwise the (mock) preview ward id.
    final studentId = liveWardId.isNotEmpty ? liveWardId : ward.id;
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await api.studentIdCardPdfFor(studentId);
      final f = File('${Directory.systemTemp.path}${Platform.pathSeparator}id-card-${ward.id}.pdf');
      await f.writeAsBytes(bytes, flush: true);
      messenger.showSnackBar(SnackBar(
          content: Text('Ward ID-card PDF saved (${bytes.length} bytes) → ${f.path}')));
    } catch (e) {
      messenger.showSnackBar(SnackBar(
          content: Text(
              'Ward ID-card PDF not available: $e (a live, phone-matched ward '
              'id is required — this screen shows a design preview).')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final p = ward.proof;
    return ListView(padding: const EdgeInsets.all(12), children: [
      Row(children: [
        Expanded(
            child: Text('Student ID Card', style: theme.textTheme.titleLarge)),
        PrPill(p.status, tone: p.status == 'Approved' ? PillTone.ok : PillTone.warn),
      ]),
      const SizedBox(height: 8),
      Text(
          'Front and back of your child’s ID card. The PDF is watermarked for '
          'verification; the QR is a signed, time-limited token. This is a '
          'DESIGN PREVIEW — the card is not fetched live for a parent.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Front · digital copy (demo)', style: theme.textTheme.titleSmall),
            const SizedBox(height: 10),
            PrKvTable(rows: [
              MapEntry('Student Name', ward.name),
              MapEntry('Class & Section', ward.className),
              MapEntry('Roll Number', ward.roll),
              MapEntry('Admission No.', ward.admission),
              MapEntry('Blood Group', ward.blood),
              MapEntry('Valid Till', ward.validTill),
            ]),
            const SizedBox(height: 12),
            Row(children: [
              parPhotoBox(context, w: 56, h: 64),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('QR · signed, time-limited token (demo)',
                          style: theme.textTheme.bodySmall),
                      const SizedBox(height: 6),
                      PrPill('Sample QR', tone: PillTone.warn),
                    ]),
              ),
            ]),
          ]),
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 14),
        child: Wrap(spacing: 10, runSpacing: 10, children: [
          PrButton('Download watermarked PDF',
              icon: Icons.picture_as_pdf,
              onTap: () => _downloadWardPdf(context)),
          PrButton('Show verification QR',
              icon: Icons.qr_code_2, onTap: () => _blockCard('Verification QR')),
        ]),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 18, bottom: 8),
        child: Text('Workflow timeline', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: Column(children: [
          for (final t in ward.timeline)
            ListTile(
              leading: Icon(
                t.done ? Icons.check_circle : Icons.radio_button_unchecked,
                color: t.done
                    ? theme.colorScheme.primary
                    : theme.colorScheme.outline,
              ),
              title: Text(t.step),
              subtitle: Text(t.date),
            ),
        ]),
      ),
      PrBanner(
        icon: Icons.shield_outlined,
        child: const Text(
            'READ-ONLY (C28). A parent views only the selected child\'s record '
            'and cannot edit the profile (school-side), send to print, or mark '
            'received.'),
      ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Data & Proof Verification                                   */
/* ------------------------------------------------------------------ */

class ParentVerifyScreen extends StatelessWidget {
  const ParentVerifyScreen({super.key, required this.ward, required this.actions});
  final ParWard ward;
  final ParentActions actions;

  void _block(String what) {
    actions.onBlocked(
        what,
        'No parent verification endpoint is confirmed. There is no '
            'POST /api/parent/verify (or equivalent) on the live backend, and '
            'proof approval (POST /api/school/proofs/:id/sign-off) is a '
            'Principal-only, client-scoped route guarded by the `proof.approve` '
            'permission — not the parent role. Nothing was approved or recorded.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final p = ward.proof;
    return ListView(padding: const EdgeInsets.all(12), children: [
      Row(children: [
        Expanded(
            child: Text('Data & Proof Verification',
                style: theme.textTheme.titleLarge)),
        PrPill('v${p.version}',
            tone: p.status == 'Ready for Review' ? PillTone.warn : PillTone.ok),
      ]),
      const SizedBox(height: 8),
      Text(
          'Review the student details made available for review under the '
          'EdumID project, then confirm or request a correction. Direct editing '
          'is not enabled here.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      PrSectionLabel('1. Student information (view-only)'),
      Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: PrKvTable(rows: [
            MapEntry('Student Name', ward.name),
            MapEntry('Admission Number', ward.admission),
            MapEntry('Class / Section', ward.className),
            MapEntry('Roll Number', ward.roll),
            MapEntry('Date of Birth', ward.dob),
            MapEntry('Gender', ward.gender),
            MapEntry('Blood Group', ward.blood),
          ]),
        ),
      ),
      PrSectionLabel('2. Parent / guardian details'),
      Card(
        child: Column(children: [
          _guard(context, 'Father / Guardian 1', 'Rakesh Sharma', 'RS',
              '+91 98••• ••543', 'rakesh.sharma@example.com', 'Engineer'),
          _guard(context, 'Mother / Guardian 2', 'Priya Sharma', 'PS',
              '+91 97••• ••219', 'priya.sharma@example.com', 'Teacher'),
          _guard(context, 'Other Guardian', 'Anita Sharma', 'AS',
              '+91 99••• ••804', '—', ''),
        ]),
      ),
      PrSectionLabel('3. Photo & proof preview'),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              parPhotoBox(context, w: 56, h: 64),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Student photo', style: theme.textTheme.titleSmall),
                      Text('Square (1:1) · captured by the school',
                          style: theme.textTheme.bodySmall),
                      const SizedBox(height: 6),
                      PrPill(p.photoStatus, tone: PillTone.ok),
                    ]),
              ),
            ]),
            const SizedBox(height: 12),
            Center(
                child: PrPill('Proof v${p.version} · ${p.status}',
                    tone: PillTone.warn)),
          ]),
        ),
      ),
      const SizedBox(height: 16),
      Row(children: [
        Expanded(
            child: PrButton('View proof',
                icon: Icons.visibility, onTap: () => _block('View proof'))),
        const SizedBox(width: 10),
        Expanded(
            child: PrButton('Approve details',
                icon: Icons.check, onTap: () => _block('Approve details'))),
      ]),
      const SizedBox(height: 10),
      Row(children: [
        Expanded(
            child: PrButton('Request correction',
                icon: Icons.report,
                outlined: true,
                onTap: () => actions.onNav('correction'))),
        const SizedBox(width: 10),
        Expanded(
            child: PrButton('Previous proof',
                icon: Icons.chevron_right,
                outlined: true,
                onTap: () => _block('Previous proof'))),
      ]),
      const SizedBox(height: 16),
      Card(
        child: SwitchListTile(
          title: const Text('Confirm information'),
          subtitle: const Text(
              'Record parent confirmation when enabled by the approved workflow'),
          value: false,
          onChanged: (_) => _block('Confirm information'),
        ),
      ),
    ]);
  }

  Widget _guard(BuildContext context, String role, String name, String initial,
      String mobile, String email, String occ) {
    final cs = Theme.of(context).colorScheme;
    return ListTile(
      leading: CircleAvatar(
          backgroundColor: cs.secondaryContainer,
          child: Text(initial,
              style: TextStyle(color: cs.onSecondaryContainer))),
      title: Text('$name · $role'),
      subtitle: Text('$mobile · $email${occ.isEmpty ? '' : ' · $occ'}'),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Live Bus Tracking (demo preview)                            */
/* ------------------------------------------------------------------ */

class ParentBusScreen extends StatelessWidget {
  const ParentBusScreen({super.key, required this.ward, required this.actions});
  final ParWard ward;
  final ParentActions actions;

  void _blockLive() {
    actions.onBlocked(
        'Live bus tracking',
        'No parent-scoped transport endpoint is confirmed. GET '
            '/api/transport/locations is @RequireScope(\'client\') and returns '
            'the whole school fleet to school roles; it is not a parent route '
            'and no parent→ward→bus linkage exists on the backend. The route '
            'and ETA shown are a DESIGN PREVIEW, not a live fix.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final b = ward.bus;
    return ListView(padding: const EdgeInsets.all(12), children: [
      Row(children: [
        Expanded(child: Text('Live tracking', style: theme.textTheme.titleLarge)),
        PrPill(b.status, tone: PillTone.ok),
      ]),
      const SizedBox(height: 6),
      Text('${b.route} · ${b.no} · driver ${b.driver} (demo)',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: PrKvTable(rows: [
            MapEntry('ETA', b.eta),
            MapEntry('Speed', b.speed),
            MapEntry('Next stop', b.nextStop),
            MapEntry('Capacity', b.capacity),
            MapEntry('Pickup / drop', '${b.pickupTime} · ${b.dropTime}'),
            MapEntry('Driver', '${b.driver} · ${b.driverPhone}'),
          ]),
        ),
      ),
      const SizedBox(height: 12),
      PrButton('Refresh live ETA', icon: Icons.gps_fixed, onTap: _blockLive),
      Padding(
        padding: const EdgeInsets.only(top: 18, bottom: 8),
        child: Text('Route stops', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: Column(children: [
          for (final s in b.liveStops)
            ListTile(
              leading: Icon(
                s.state == 'done'
                    ? Icons.check_circle
                    : s.state == 'next'
                        ? Icons.location_on
                        : Icons.radio_button_unchecked,
                color: s.state == 'next' ? cs.primary : cs.outline,
              ),
              title: Text(s.name),
              subtitle: s.state == 'next' ? const Text('Reaching soon') : null,
              trailing: Text(s.time),
            ),
        ]),
      ),
      PrBanner(
        icon: Icons.info_outline,
        child: const Text(
            'Demo preview. Live GPS movement for a parent ward is not built: '
            'no parent transport route and no parent→ward→bus linkage exist '
            'server-side (transport GPS is a documented follow-up).'),
      ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Correction Request                                          */
/* ------------------------------------------------------------------ */

class ParentCorrectionScreen extends StatelessWidget {
  const ParentCorrectionScreen({super.key, required this.ward, required this.actions});
  final ParWard ward;
  final ParentActions actions;

  void _submit() {
    actions.onBlocked(
        'Submit correction request',
        'No correction endpoint exists on the backend. There is no '
            '`corrections` module and no POST /api/corrections (or parent '
            'correction route); the student-record write that DOES exist '
            '(PATCH /api/school/students/:id) is a @RequireScope(\'client\') '
            'school-role route, not parent. Nothing was submitted or saved.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(padding: const EdgeInsets.all(12), children: [
      Text('Correction Request', style: theme.textTheme.titleLarge),
      const SizedBox(height: 8),
      Text(
          'Report incorrect information in the student record. Submitted here, '
          'endorsed by the class teacher, signed off by the Principal.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(children: [
            _field('Student Name', ward.name, readOnly: true),
            _field('Admission Number', ward.admission, readOnly: true),
            DropdownButtonFormField<String>(
              value: parCorrectionCats.first,
              decoration: const InputDecoration(
                  labelText: 'Correction Category',
                  border: OutlineInputBorder()),
              items: [
                for (final c in parCorrectionCats)
                  DropdownMenuItem(value: c, child: Text(c))
              ],
              onChanged: (_) {},
            ),
            _field('Incorrect Information', '', hint: 'What is wrong right now'),
            _field('Correct Information', '', hint: 'What it should be'),
            _field('Correction Description', '',
                hint: 'Explain the correction for the class teacher',
                maxLines: 3),
          ]),
        ),
      ),
      Card(
        margin: const EdgeInsets.only(top: 14),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: PrKvTable(rows: const [
            MapEntry('Request Date', 'System-generated'),
            MapEntry('Request Status', 'System-generated'),
          ]),
        ),
      ),
      const SizedBox(height: 14),
      PrButton('Submit correction request', icon: Icons.send, onTap: _submit),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Previous requests', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: Column(children: [
          for (final r in parCorrections)
            ListTile(
              leading: Icon(
                r.status == 'Accepted' ? Icons.check_circle : Icons.schedule,
                color: r.status == 'Accepted'
                    ? theme.colorScheme.primary
                    : theme.colorScheme.tertiary,
              ),
              title: Text('${r.id} · ${r.cat}'),
              subtitle: Text('${r.date} · ${r.note}'),
              trailing: PrPill(r.status),
            ),
        ]),
      ),
    ]);
  }

  Widget _field(String label, String value,
      {bool readOnly = false, String? hint, int maxLines = 1}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
        readOnly: readOnly,
        maxLines: maxLines,
        controller: TextEditingController(text: value),
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          border: const OutlineInputBorder(),
        ),
      ),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Attendance (read-only demo preview)                    */
/* ------------------------------------------------------------------ */

class ParentAttendanceScreen extends StatelessWidget {
  const ParentAttendanceScreen(
      {super.key, required this.ward, required this.actions});
  final ParWard ward;
  final ParentActions actions;

  void _blockLive() {
    actions.onBlocked(
        'Load live attendance',
        'No parent-scoped attendance endpoint is confirmed. GET '
            '/api/attendance/summary and /api/attendance/records are '
            '@RequireScope(\'client\') school-role routes keyed by class_id; '
            'the parent role has no granted attendance permission and there is '
            'no parent→ward→class resolution server-side. The figures shown '
            'are a DESIGN PREVIEW, not live marks.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final cur = ward.attMonths.last;
    final selIdx = parWards.indexWhere((x) => x.id == ward.id);
    return ListView(padding: const EdgeInsets.all(12), children: [
      Row(children: [
        Expanded(
            child: Text('Ward Attendance', style: theme.textTheme.titleLarge)),
        PrPill('${ward.firstName} · ${ward.session}', tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      parWardChips(context, parWards, selIdx < 0 ? 0 : selIdx, (_) {}),
      const SizedBox(height: 8),
      Text(
          'View-only attendance of ${ward.name} from ${ward.school}. This is '
          'outside the approved Parent scope (parent spec: no general school '
          'ERP features unless separately approved in the SOW) — shown as a '
          'demo preview pending SOW approval.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final m in ward.attMonths) PrActionChip(m.m, filled: m == cur),
      ]),
      const SizedBox(height: 14),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(children: [
            Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
              _cell(theme, '${cur.present}', 'Present', cs.primary),
              _cell(theme, '${cur.absent}', 'Absent', cs.error),
              _cell(theme, '${cur.leave}', 'Leave', cs.tertiary),
              _cell(theme, '${cur.late}', 'Late', cs.secondary),
            ]),
            const Divider(height: 24),
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Text('Total working days: ${cur.working}',
                  style: theme.textTheme.bodyMedium),
              Text('${cur.percent}%',
                  style: theme.textTheme.titleMedium?.copyWith(color: cs.primary)),
            ]),
          ]),
        ),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 16, bottom: 8),
        child: Text('Monthly trend', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: Column(children: [
          for (final t in ward.attTrend)
            ListTile(
                title: Text(t.m),
                trailing: Text('${t.pct}%',
                    style: TextStyle(color: cs.primary))),
        ]),
      ),
      const SizedBox(height: 12),
      PrButton('Load live attendance',
          icon: Icons.cloud_download_outlined, onTap: _blockLive),
      const SizedBox(height: 14),
      PrBanner(
        icon: Icons.info_outline,
        child: const Text(
            'Attendance is read-only for parents; corrections go through the '
            'class teacher via the Correction Request flow.'),
      ),
    ]);
  }

  Widget _cell(ThemeData theme, String v, String k, Color c) => Column(
        children: [
          Text(v, style: theme.textTheme.headlineSmall?.copyWith(color: c)),
          Text(k, style: theme.textTheme.bodySmall),
        ],
      );
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Notices (design preview)                               */
/* ------------------------------------------------------------------ */

class ParentNoticesScreen extends StatefulWidget {
  const ParentNoticesScreen(
      {super.key, required this.ward, required this.actions});
  final ParWard ward;
  final ParentActions actions;

  @override
  State<ParentNoticesScreen> createState() => _ParentNoticesScreenState();
}

class _ParentNoticesScreenState extends State<ParentNoticesScreen> {
  String _filter = 'All';

  void _blockLive() {
    widget.actions.onBlocked(
        'Load live school notices',
        'No parent-scoped notices endpoint is confirmed. GET '
            '/api/school/notices is @RequireScope(\'client\'); it passes only '
            'for a caller whose JWT carries a `client` claim, and the parent '
            'role has no granted permission and no confirmed client/school '
            'linkage server-side. The notices shown are a DESIGN PREVIEW.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final w = widget.ward;
    final cats = <String>{'All', for (final n in w.notices) n.cat}.toList();
    final list = _filter == 'All'
        ? w.notices
        : w.notices.where((n) => n.cat == _filter).toList();
    return ListView(padding: const EdgeInsets.all(12), children: [
      Row(children: [
        Expanded(child: Text('Ward Notices', style: theme.textTheme.titleLarge)),
        PrPill('${list.length} notices', tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final c in cats)
          PrActionChip(c, filled: c == _filter,
              onTap: () => setState(() => _filter = c)),
      ]),
      const SizedBox(height: 12),
      Card(
        child: Column(children: [
          for (final n in list)
            ListTile(
              leading: const Icon(Icons.campaign_outlined),
              title: Text(n.title),
              subtitle: Text('${n.body}\n${n.cat} · ${n.time}'),
              isThreeLine: true,
            ),
        ]),
      ),
      const SizedBox(height: 12),
      PrButton('Load live school notices',
          icon: Icons.cloud_download_outlined, onTap: _blockLive),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: My Wards (pick-a-child, design preview)                     */
/* ------------------------------------------------------------------ */

class ParentWardsScreen extends StatelessWidget {
  const ParentWardsScreen({
    super.key,
    required this.wards,
    required this.selected,
    required this.actions,
    required this.onSelectWard,
  });
  final List<ParWard> wards;
  final int selected;
  final ParentActions actions;
  final void Function(int) onSelectWard;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(padding: const EdgeInsets.all(12), children: [
      Row(children: [
        Expanded(child: Text('My Wards', style: theme.textTheme.titleLarge)),
        PrPill('${wards.length} linked', tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      Text(
          'All wards linked to this parent login. Select a ward to open its '
          'dashboard, attendance or notices.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      for (var i = 0; i < wards.length; i++)
        Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: ListTile(
            leading: CircleAvatar(
                child: Text(wards[i].firstName.substring(0, 1))),
            title: Text(wards[i].name),
            subtitle: Text(
                '${wards[i].className} · ${wards[i].admission} · ${wards[i].idStatus}'),
            trailing: i == selected
                ? const Icon(Icons.check_circle)
                : const Icon(Icons.chevron_right),
            onTap: () {
              onSelectWard(i);
              actions.onNav('ward-dash');
            },
          ),
        ),
      PrBanner(
        icon: Icons.info_outline,
        child: const Text(
            'Multiple wards under one parent login is a design capability; the '
            'actual ward–parent linkage is managed by the school on the student '
            'record. No parent ward-list endpoint exists server-side, so this '
            'list is a DESIGN PREVIEW.'),
      ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: Ward Dashboard                                              */
/* ------------------------------------------------------------------ */

class ParentWardDashScreen extends StatelessWidget {
  const ParentWardDashScreen({
    super.key,
    required this.wards,
    required this.selected,
    required this.actions,
    required this.onSelectWard,
  });
  final List<ParWard> wards;
  final int selected;
  final ParentActions actions;
  final void Function(int) onSelectWard;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final w = wards[selected];
    final raw = parIdStatusFlow.indexWhere((x) => x.s == w.idStatus);
    final curIdx = ((raw < 0 ? 0 : raw) + 1).clamp(1, parIdStatusFlow.length);
    final pct = (curIdx / parIdStatusFlow.length * 100).round();
    return ListView(padding: const EdgeInsets.all(12), children: [
      Row(children: [
        Expanded(
            child: Text('Ward Dashboard', style: theme.textTheme.titleLarge)),
        PrPill(w.session, tone: PillTone.ok),
      ]),
      const SizedBox(height: 8),
      parWardChips(context, wards, selected, onSelectWard),
      const SizedBox(height: 14),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              parPhotoBox(context, w: 56, h: 64),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(w.name, style: theme.textTheme.titleMedium),
                      Text('${w.className} · ${w.school}',
                          style: theme.textTheme.bodySmall),
                      Text('${w.admission} · Roll ${w.roll}',
                          style: theme.textTheme.bodySmall),
                    ]),
              ),
            ]),
            const SizedBox(height: 10),
            Wrap(spacing: 8, runSpacing: 8, children: [
              PrPill(w.proof.photoStatus, tone: PillTone.ok),
              PrPill(w.proof.studentDataStatus, tone: PillTone.ok),
              PrPill(w.proof.idStatus),
            ]),
            const SizedBox(height: 12),
            PrProgress(value: pct.toDouble()),
            const SizedBox(height: 6),
            Text(
                '$curIdx of ${parIdStatusFlow.length} workflow steps · linked to ${parParent.name}',
                style: theme.textTheme.bodySmall),
          ]),
        ),
      ),
      parStatusSummary(context, w, actions),
      parStatusFlow(context, w),
      parNextSteps(context, w, actions),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Quick actions', style: theme.textTheme.titleMedium),
      ),
      Wrap(spacing: 8, runSpacing: 8, children: [
        PrActionChip('Student ID Card', icon: Icons.badge_outlined,
            onTap: () => actions.onNav('idcard')),
        PrActionChip('Proof Verification', icon: Icons.verified_outlined,
            onTap: () => actions.onNav('verify')),
        PrActionChip('Live Bus Tracking', icon: Icons.directions_bus_outlined,
            onTap: () => actions.onNav('bus')),
        PrActionChip('Correction Request', icon: Icons.report_outlined,
            onTap: () => actions.onNav('correction')),
        PrActionChip('Ward Attendance', icon: Icons.calendar_month,
            onTap: () => actions.onNav('attendance')),
        PrActionChip('Ward Notices', icon: Icons.campaign_outlined,
            onTap: () => actions.onNav('notices')),
      ]),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Recent activity', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: Column(children: [
          for (final a in w.activity)
            ListTile(
              leading: Icon(_actIcon(a.icon), color: cs.primary),
              title: Text(a.title),
              trailing: Text(a.time, style: theme.textTheme.bodySmall),
            ),
        ]),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 8),
        child: Text('Details', style: theme.textTheme.titleMedium),
      ),
      Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: PrKvTable(rows: [
            MapEntry('Student Name', w.name),
            MapEntry('Admission Number', w.admission),
            MapEntry('Class / Section', w.className),
            MapEntry('Roll Number', w.roll),
            MapEntry('Date of Birth', w.dob),
            MapEntry('Gender', w.gender),
            MapEntry('Blood Group', w.blood),
            MapEntry('Valid Till', w.validTill),
            MapEntry('Father / Guardian', w.father),
            MapEntry('Mother / Guardian', w.mother),
            const MapEntry('Address', '12, Green Park, Pune — 411001'),
          ]),
        ),
      ),
      const SizedBox(height: 14),
      PrBanner(
        icon: Icons.info_outline,
        child: const Text(
            'Details shown are the ones made available for review under the '
            'EdumID project — view-only; corrections go through the Correction '
            'Request flow.'),
      ),
    ]);
  }

  IconData _actIcon(String k) => switch (k) {
        'verified' => Icons.verified_outlined,
        'check' => Icons.check_circle_outline,
        'visibility' => Icons.visibility_outlined,
        'badge' => Icons.badge_outlined,
        'calendar' => Icons.calendar_today,
        'report' => Icons.report_outlined,
        _ => Icons.notifications_outlined,
      };
}

/* ------------------------------------------------------------------ */
/* Screen: Social & Recognition (design preview, C28)                  */
/* ------------------------------------------------------------------ */

class ParentSocialScreen extends StatelessWidget {
  const ParentSocialScreen(
      {super.key, required this.ward, required this.actions});
  final ParWard ward;
  final ParentActions actions;

  void _share(String title) {
    actions.onBlocked(
        'Share “$title”',
        'Sharing is gated on guardian CONSENT and there is no share endpoint '
            'on the backend (no POST /api/social/share or parent reach route). '
            'C28 privacy: a recognition card carries only a name, a role and an '
            'achievement; consent is required before any share, so nothing was '
            'shared and no reach was recorded.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cards = parSocialCards(ward);
    return ListView(padding: const EdgeInsets.all(12), children: [
      Text('Social & Recognition', style: theme.textTheme.titleLarge),
      const SizedBox(height: 6),
      Text(
          'Celebrate your ward’s milestones and your own volunteer work '
          '(demo mock data).',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: PrKvTable(rows: const [
            MapEntry('Shares', '0'),
            MapEntry('Est. reach', '18,200'),
            MapEntry('Wards', '4'),
          ]),
        ),
      ),
      const SizedBox(height: 12),
      PrBanner(
        icon: Icons.shield_outlined,
        child: const Text(
            'C28 privacy: cards carry only a name, a role and an achievement — '
            'never a national ID, income, fee, contact or vendor-margin field. '
            'Consent is required before any share.'),
      ),
      Padding(
        padding: const EdgeInsets.only(top: 16, bottom: 8),
        child: Text('Recognition cards (${cards.length})',
            style: theme.textTheme.titleMedium),
      ),
      for (final c in cards)
        Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: ListTile(
            leading: Text(c.emoji, style: const TextStyle(fontSize: 24)),
            title: Text(c.title),
            subtitle: Text('${c.who} · ${c.sub}'),
            trailing: IconButton(
              icon: const Icon(Icons.share),
              tooltip: 'Share',
              onPressed: () => _share(c.title),
            ),
          ),
        ),
    ]);
  }
}

/* ------------------------------------------------------------------ */
/* Screen: More (settings & account)                                   */
/* ------------------------------------------------------------------ */

class ParentMoreScreen extends StatelessWidget {
  const ParentMoreScreen({
    super.key,
    required this.api,
    required this.ward,
    required this.actions,
    required this.onSignOut,
  });
  final Api api;
  final ParWard ward;
  final ParentActions actions;
  final VoidCallback onSignOut;

  void _pref(String what) {
    actions.onBlocked(
        what,
        'No parent settings/profile endpoint is confirmed. PUT '
            '/api/settings/:scope and PATCH /api/auth/profile are scope-guarded '
            'school/platform routes, and no parent-scoped preference route '
            'exists — so this preference was not changed.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    Widget nav(IconData icon, String title, String sub, String navId) => ListTile(
          leading: Icon(icon, color: theme.colorScheme.primary),
          title: Text(title),
          subtitle: Text(sub),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => actions.onNav(navId),
        );
    return ListView(padding: const EdgeInsets.all(12), children: [
      Card(
        child: Column(children: [
          Container(
            margin: const EdgeInsets.all(12),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: LinearGradient(colors: [
                theme.colorScheme.primaryContainer,
                theme.colorScheme.secondaryContainer
              ]),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(children: [
              parAvatar(context, parParent.name, r: 28),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(parParent.name, style: theme.textTheme.titleLarge),
                      Text('${parParent.relation} · ${ward.school}',
                          style: theme.textTheme.bodyMedium),
                      const SizedBox(height: 6),
                      PrPill('Verified Parent', tone: PillTone.ok),
                    ]),
              ),
            ]),
          ),
          nav(Icons.badge_outlined, 'Student ID Card',
              'Front & back · QR · status', 'idcard'),
          nav(Icons.verified_outlined, 'Proof Verification',
              'Review & confirm details', 'verify'),
          nav(Icons.directions_bus_outlined, 'Live Bus Tracking',
              'ETA, route & driver', 'bus'),
          nav(Icons.notifications_outlined, 'Notifications',
              'ID card & bus updates', 'notifications'),
          nav(Icons.report_outlined, 'Correction Request',
              'Report incorrect data', 'correction'),
          nav(Icons.calendar_month, 'Ward Attendance',
              'This term summary (view-only)', 'attendance'),
          nav(Icons.campaign_outlined, 'Ward Notices',
              'School alerts & announcements', 'notices'),
          nav(Icons.group_outlined, 'My Wards', 'Select & switch ward', 'wards'),
          nav(Icons.share_outlined, 'Social & Recognition',
              'Recognition cards & Instagram reach', 'social'),
        ]),
      ),
      PrSectionLabel('Preferences'),
      Card(
        child: Column(children: [
          SwitchListTile(
            title: const Text('Notifications'),
            subtitle: const Text('Which channels and events you receive (C55)'),
            value: true,
            onChanged: (_) => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => NotificationPrefsScreen(api: api),
            )),
          ),
          SwitchListTile(
            title: const Text('Theme'),
            subtitle: const Text('Light · Material You'),
            value: false,
            onChanged: (_) => _pref('Theme'),
          ),
          SwitchListTile(
            title: const Text('Biometric unlock'),
            subtitle: const Text('Face or fingerprint on this device'),
            value: false,
            onChanged: (_) => _pref('Biometric unlock'),
          ),
          ListTile(
            leading: const Icon(Icons.language),
            title: const Text('Language'),
            subtitle: const Text('English (default)'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => _pref('Language'),
          ),
        ]),
      ),
      PrSectionLabel('Account'),
      Card(
        child: Column(children: [
          ListTile(
            leading: const Icon(Icons.school),
            title: const Text('School information'),
            subtitle: Text('${ward.schoolCode} · ${ward.school}'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => _pref('School information'),
          ),
          ListTile(
            leading: const Icon(Icons.shield_outlined),
            title: const Text('Privacy & security'),
            subtitle: const Text('Sessions, permissions, data policy'),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => _pref('Privacy & security'),
          ),
        ]),
      ),
      PrSectionLabel('Security & password'),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Text('Mobile (registered)', style: theme.textTheme.bodyMedium),
              Text(parParent.phone, style: theme.textTheme.bodyMedium),
            ]),
            const SizedBox(height: 8),
            Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Text('Password', style: theme.textTheme.bodyMedium),
              Text('••••••••',
                  style: theme.textTheme.bodyMedium
                      ?.copyWith(color: theme.colorScheme.outline)),
            ]),
            const SizedBox(height: 12),
            PrButton('Edit profile',
                icon: Icons.edit_outlined,
                outlined: true,
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (_) => EditProfileDialog(api: api),
                )),
            const SizedBox(height: 8),
            PrButton('Change password',
                icon: Icons.lock_reset,
                outlined: true,
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (_) => ChangePasswordDialog(api: api),
                )),
          ]),
        ),
      ),
      PrSectionLabel('Session'),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: PrButton('Log out', icon: Icons.logout, error: true,
              onTap: onSignOut),
        ),
      ),
    ]);
  }
}
