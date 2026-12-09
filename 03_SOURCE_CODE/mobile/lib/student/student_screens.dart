/// Student role screens — ported from the approved Student mobile prototype
/// (`02_DESIGN/Mobile_Design/student_app_prototype.html`).
///
/// DEMO/SAMPLE DATA ONLY — these screens have no backend wired. The login /
/// OTP security flow stays server-side and is intentionally not ported here.
/// Sample data mirrors the prototype's design mocks (see `student_data.dart`);
/// per-student fields mirror the prototype's demo student.
library;

import 'package:flutter/material.dart';


import '../api.dart';
import 'student_data.dart';
import '../vendor/vendor_theme.dart' show DemoBanner;

/// Honest empty marker (C28): a field the endpoint does not return renders `—`.
const String _empty = '\u2014';

// Shared small widgets
// ---------------------------------------------------------------------------

Widget _pill(BuildContext context, String text,
    {Color? bg, Color? fg, bool dot = false}) {
  final scheme = Theme.of(context).colorScheme;
  final b = bg ?? scheme.secondaryContainer;
  final f = fg ?? scheme.onSecondaryContainer;
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(color: b, borderRadius: BorderRadius.circular(20)),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (dot) ...[
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(color: f, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
        ],
        Text(text, style: TextStyle(color: f, fontWeight: FontWeight.w600)),
      ],
    ),
  );
}

Widget _sectionTitle(BuildContext context, String text) => Padding(
      padding: const EdgeInsets.only(top: 18, bottom: 8),
      child: Text(text, style: Theme.of(context).textTheme.titleLarge),
    );

Widget _kvRow(BuildContext context, String k, String v) {
  final t = Theme.of(context).textTheme;
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 6),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(flex: 2, child: Text(k, style: t.bodyMedium)),
        Expanded(
          flex: 3,
          child: Text(v,
              textAlign: TextAlign.right, style: t.bodyMedium),
        ),
      ],
    ),
  );
}

/// Honest empty state (C28): a list the endpoint returns empty, or a section
/// the endpoint does not return, renders this — never invented rows. `detail`
/// names the exact backend `meta.reason` / missing-field source.
Widget _honestEmpty(BuildContext context, String title, String detail,
    String note) {
  final theme = Theme.of(context);
  final scheme = theme.colorScheme;
  return Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          Icon(Icons.inbox_outlined, size: 36, color: scheme.outline),
          const SizedBox(height: 8),
          Text(title, style: theme.textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(detail,
              style: theme.textTheme.bodySmall,
              textAlign: TextAlign.center),
          const SizedBox(height: 4),
          Text(note,
              style: theme.textTheme.bodySmall,
              textAlign: TextAlign.center),
        ],
      ),
    ),
  );
}

/// Card-shaped ID card placeholder (front/back toggle shown as two blocks).
Widget _idCard(BuildContext context) {
  final scheme = Theme.of(context).colorScheme;
  return Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      gradient: LinearGradient(
        colors: [scheme.primary, scheme.tertiary],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderRadius: BorderRadius.circular(18),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            CircleAvatar(
              radius: 22,
              backgroundColor: scheme.onPrimary,
              child: Icon(Icons.person, color: scheme.primary),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(stu.name,
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 17,
                          fontWeight: FontWeight.bold)),
                  Text('${stu.className} · Roll ${stu.roll}',
                      style: const TextStyle(color: Colors.white70)),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Text('Admission ${stu.admission} · Blood ${stu.blood}',
            style: const TextStyle(color: Colors.white)),
        Text('Valid till ${stu.validTill}',
            style: const TextStyle(color: Colors.white70, fontSize: 12)),
        const SizedBox(height: 14),
        Row(
          children: [
            // QR placeholder — real signed QR replaces this when the API lands.
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.qr_code_2, size: 52, color: Colors.black),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Signed QR token (demo)\n${stu.qrToken}',
                style: const TextStyle(color: Colors.white70, fontSize: 11),
              ),
            ),
          ],
        ),
      ],
    ),
  );
}

// ---------------------------------------------------------------------------
// HOME
// ---------------------------------------------------------------------------

class StudentHomeScreen extends StatefulWidget {
  const StudentHomeScreen(
      {super.key, required this.api, required this.schoolName,
      this.onBlocked, this.onNav});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  /// Navigate to a prototype screen id (quick actions / section chips).
  final void Function(String screenId)? onNav;

  @override
  State<StudentHomeScreen> createState() => _StudentHomeScreenState();
}

class _StudentHomeScreenState extends State<StudentHomeScreen> {
  Map<String, dynamic>? _profile;
  List<Map<String, dynamic>> _attendance = const [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    // Two independent reads; one failing must not blank the other (skill rule:
    // a home that aggregates several reads fetches each in its own try/catch).
    Map<String, dynamic>? profile;
    List<Map<String, dynamic>> attendance = const [];
    try {
      profile = await widget.api.studentProfile();
    } catch (_) {
      profile = null;
    }
    try {
      final b = await widget.api.studentAttendance();
      final d = b['data'];
      if (d is List) {
        attendance =
            d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
      }
    } catch (_) {
      attendance = const [];
    }
    if (!mounted) return;
    setState(() {
      _profile = profile;
      _attendance = attendance;
      _loading = false;
    });
  }

  // Live hero identity — real endpoint value or the honest em-dash (C28).
  String get _name {
    final n = _profile?['fullName'];
    return (n is String && n.trim().isNotEmpty) ? n : '\u2014';
  }

  String get _className {
    final c = _profile?['className'];
    return (c is String && c.trim().isNotEmpty) ? c : '\u2014';
  }

  String get _roll {
    final r = _profile?['rollNo'];
    return (r is String && r.trim().isNotEmpty) ? r : '\u2014';
  }

  // Live attendance summary — DERIVED from the fetched rows (never hardcoded).
  int get _present =>
      _attendance.where((r) => r['status'] == 'present').length;
  int get _absent => _attendance.where((r) => r['status'] == 'absent').length;
  int get _leave =>
      _attendance.where((r) => r['status'] == 'leave').length;
  int get _late => _attendance.where((r) => r['status'] == 'late').length;
  int get _total => _attendance.length;
  int get _percent =>
      _total == 0 ? 0 : ((_present + _late) * 100 / _total).round();

  // Convenience accessors for the widget's constructor params.
  void Function(String title, String reason)? get onBlocked =>
      widget.onBlocked;
  void Function(String screenId)? get onNav => widget.onNav;
  String get schoolName => widget.schoolName;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        DemoBanner(
            message: _profile != null
                ? 'Live identity + attendance (GET /student/profile, '
                    '/student/attendance)'
                : 'Live attendance where available; identity unavailable'),
        // Hero
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: scheme.primaryContainer,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 26,
                backgroundColor: scheme.primary,
                child: Text(_name.substring(0, 1),
                    style: TextStyle(
                        color: scheme.onPrimary,
                        fontSize: 20,
                        fontWeight: FontWeight.bold)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Hi, $_name',
                        style: theme.textTheme.headlineSmall),
                    Text('$_className · Roll $_roll',
                        style: theme.textTheme.bodyMedium),
                    const SizedBox(height: 6),
                    _pill(context, 'ID Verified'),
                  ],
                ),
              ),
            ],
          ),
        ),
        // ID card status flow
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('ID Card Status', style: theme.textTheme.titleSmall),
                    _pill(context, stu.idStatus),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    for (var i = 0; i < idStatusFlow.length; i++)
                      Expanded(
                        child: Column(
                          children: [
                            Icon(
                              i <= 2 ? Icons.check_circle : Icons.circle_outlined,
                              size: 18,
                              color: i <= 2
                                  ? scheme.primary
                                  : scheme.outlineVariant,
                            ),
                            const SizedBox(height: 4),
                            Text(idStatusFlow[i],
                                textAlign: TextAlign.center,
                                style: theme.textTheme.bodySmall),
                          ],
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
        // Quick actions
        _sectionTitle(context, 'Quick actions'),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 1.5,
          children: [
            _Quick(
                icon: Icons.badge,
                title: 'View ID Card',
                sub: 'Front & back · share',
                onTap: () => onNav?.call('idcard')),
            _Quick(
                icon: Icons.calendar_today,
                title: 'View Attendance',
                sub: 'This term summary',
                onTap: () => onNav?.call('attendance')),
            _Quick(
                icon: Icons.notifications,
                title: 'School Notices',
                sub: 'Alerts & announcements',
                onTap: () => onNav?.call('notices')),
            _Quick(
                icon: Icons.share,
                title: 'Recognition',
                sub: 'Share achievements',
                onTap: () => onNav?.call('social')),
            _Quick(
                icon: Icons.phone,
                title: 'Contact School',
                sub: 'Office & helpline',
                onTap: () => onBlocked?.call('Contact School',
                    'The institution + emergency-helpline contact is delivered '
                    'inside the student vCard (GET /api/student/vcard, C28). '
                    'There is no separate student contact/dial endpoint, so the '
                    'quick action opens the vCard screen instead of placing a '
                    'call.')),
          ],
        ),
        // Attendance summary
        _sectionTitle(context, 'Attendance'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                SizedBox(
                  width: 64,
                  height: 64,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      CircularProgressIndicator(
                        value: _total == 0 ? 0 : _percent / 100,
                        strokeWidth: 6,
                        color: scheme.primary,
                        backgroundColor: scheme.surfaceContainerHighest,
                      ),
                      Text('$_percent%',
                          style: theme.textTheme.labelMedium),
                    ],
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Present $_present · Absent $_absent',
                          style: theme.textTheme.bodyMedium),
                      Text('Leave $_leave · Late $_late',
                          style: theme.textTheme.bodyMedium),
                      Text(
                          _total == 0
                              ? 'No attendance marks recorded yet '
                                  '(no-attendance-rows)'
                              : 'of $_total recorded marks (no-attendance-rows '
                                  'when empty)',
                          style: theme.textTheme.bodySmall),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        // Notices preview
        _sectionTitle(context, 'Notices'),
        Card(
          child: Column(
            children: [
              for (final n in notices.take(3))
                ListTile(
                  dense: true,
                  leading: const Icon(Icons.campaign),
                  title: Text(n.title),
                  subtitle: Text(n.time),
                  onTap: () => onNav?.call('notices'),
                ),
            ],
          ),
        ),
        // Upcoming events
        _sectionTitle(context, 'Upcoming events'),
        Card(
          child: Column(
            children: [
              for (final e in events)
                ListTile(
                  dense: true,
                  leading: const Icon(Icons.event),
                  title: Text(e.title),
                  subtitle: Text('${e.date} · ${e.tag}'),
                ),
            ],
          ),
        ),
        // Transport
        _sectionTitle(context, 'Transport'),
        Card(
          child: InkWell(
            onTap: () => onNav?.call('bus'),
            child: ListTile(
              leading: Icon(Icons.directions_bus, color: scheme.primary),
              title: const Text('Route 3 · Green Valley'),
              subtitle:
                  const Text('GVPS-07 · MG Road (Stop 12) · pickup 07:15 AM'),
              trailing: _pill(context, 'Live', dot: true),
            ),
          ),
        ),
        // Today's timetable
        _sectionTitle(context, 'Today’s timetable'),
        Card(
          child: Column(
            children: [
              for (final p in timetable['Mon']!.take(4))
                ListTile(
                  dense: true,
                  leading: Text('P${p.no}', style: theme.textTheme.titleSmall),
                  title: Text(p.subj),
                  subtitle: Text('${p.start} · ${p.teacher}'),
                  onTap: () => onNav?.call('timetable'),
                ),
              ListTile(
                dense: true,
                title: Text('View full timetable '
                    '(${timetable['Mon']!.length} periods)'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => onNav?.call('timetable'),
              ),
            ],
          ),
        ),
        Text('Campus · ${schoolName} (demo)',
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall),
      ],
    );
  }
}

class _Quick extends StatelessWidget {
  const _Quick(
      {required this.icon, required this.title, required this.sub, this.onTap});
  final IconData icon;
  final String title;
  final String sub;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, color: scheme.primary),
              const SizedBox(height: 6),
              Text(title, style: Theme.of(context).textTheme.titleSmall),
              Text(sub, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// ID CARD
// ---------------------------------------------------------------------------

class StudentIdCardScreen extends StatelessWidget {
  const StudentIdCardScreen({super.key, required this.schoolName,
      this.onBlocked});
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('Digital ID Card', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        Text(
          'Front and back of your identity card. The PDF is watermarked for '
          'verification; the QR is a signed, time-limited token.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 14),
        _idCard(context),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: FilledButton.tonal(
                onPressed: () => onBlocked?.call('ID-card PDF',
                    'The watermarked Digital Copy PDF comes from the LIVE '
                    'GET /api/student/id-card/pdf endpoint (rendered on the ID '
                    'Card tab). This demo copy is not downloaded.'),
                child: const Text('PDF (demo)'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton(
                onPressed: () => onBlocked?.call('Share signed link',
                    'Sharing uses the signed, time-limited token minted by '
                    'GET /api/student/id-card (verification_token). This demo '
                    'has no token, so sharing is honest-blocked.'),
                child: const Text('Share (demo)'),
              ),
            ),
          ],
        ),
        _sectionTitle(context, 'Pay Fees Online'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(Icons.qr_code, color: scheme.primary),
                    const SizedBox(width: 8),
                    Text('School-configurable UPI (demo)',
                        style: theme.textTheme.titleSmall),
                  ],
                ),
                const SizedBox(height: 10),
                const Center(
                  child: SizedBox(
                    width: 140,
                    height: 140,
                    child: Icon(Icons.qr_code_2, size: 140),
                  ),
                ),
                const SizedBox(height: 8),
                const Center(child: Text('Amount: 2500 · gvps@upi (demo)')),
              ],
            ),
          ),
        ),
        _sectionTitle(context, 'Signed verification link'),
        Card(
          child: ListTile(
            leading: Icon(Icons.shield, color: scheme.primary),
            title: Text('Valid until ${stu.validTill}'),
            subtitle: const Text('Expires after viewing (demo)'),
            trailing: const Icon(Icons.share),
          ),
        ),
        Text('Issued by ${schoolName} (demo)',
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// QR VERIFY
// ---------------------------------------------------------------------------

class StudentQrVerifyScreen extends StatelessWidget {
  const StudentQrVerifyScreen({super.key, required this.schoolName,
      this.onBlocked});
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                Icon(Icons.verified, size: 48, color: scheme.primary),
                const SizedBox(height: 8),
                Text('Identity Verified', style: theme.textTheme.titleLarge),
                Text('Signed token is valid and not revoked',
                    style: theme.textTheme.bodyMedium),
                const SizedBox(height: 10),
                _pill(context, 'Enrolled · Active', dot: true),
                const SizedBox(height: 16),
                Row(
                  children: [
                    CircleAvatar(
                      radius: 32,
                      backgroundColor: scheme.surfaceContainerHighest,
                      child: Icon(Icons.person, size: 36, color: scheme.primary),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(stu.name, style: theme.textTheme.titleLarge),
                          Text(stu.className, style: theme.textTheme.bodyMedium),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                _kvRow(context, 'Enrolment status', 'Verified'),
                _kvRow(context, 'Admission number', stu.admission),
                _kvRow(context, 'Academic year', stu.session),
                _kvRow(context, 'Valid until', stu.validTill),
                _kvRow(context, 'Issued by', schoolName),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: ListTile(
            leading: Icon(Icons.info, color: scheme.primary),
            title: const Text('Public, read-only page'),
            subtitle: const Text(
                'Shows only approved fields. The token is HMAC-signed, expires '
                'after viewing and is rate-limited on the server.'),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: FilledButton.tonal(
                onPressed: () => onBlocked?.call('Copy verification link',
                    'The verification link needs a signed token from the LIVE '
                    'GET /api/student/id-card endpoint (verify_url). This demo '
                    'token is a design mock, so there is nothing real to copy.'),
                child: const Text('Copy link (demo)'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton(
                onPressed: () => onBlocked?.call('Share verification link',
                    'The shareable link needs a signed, time-limited token from '
                    'the LIVE GET /api/student/id-card endpoint (verify_url). '
                    'This demo token is a design mock, so there is nothing real '
                    'to share.'),
                child: const Text('Share (demo)'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Text('· GET /api/verify-card/:token — signed, single-use token (demo)',
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// vCARD
// ---------------------------------------------------------------------------

class StudentVcardScreen extends StatelessWidget {
  const StudentVcardScreen({super.key, required this.schoolName,
      this.onBlocked});
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Text('vCard Contact', style: theme.textTheme.titleLarge),
        const SizedBox(height: 8),
        Text(
          'Download your contact card (.vcf) to save the institution and '
          'emergency details to any phone.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 14),
        Card(
          child: ListTile(
            leading: Icon(Icons.contact_page, color: scheme.primary),
            title: Text(stu.name),
            subtitle: Text('Student · ${schoolName}'),
          ),
        ),
        _sectionTitle(context, 'Details'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                _kvRow(context, 'Full name', stu.name),
                _kvRow(context, 'Institution', schoolName),
                _kvRow(context, 'Class & section', stu.className),
                _kvRow(context, 'Admission no.', stu.admission),
                _kvRow(context, 'Emergency helpline', '1800-XXX-XXXX'),
                _kvRow(context, 'School office', '+91 98765 43210'),
                _kvRow(context, 'Blood group', stu.blood),
                _kvRow(context, 'Valid till', stu.validTill),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: ListTile(
            leading: Icon(Icons.warning, color: scheme.error),
            title: const Text('Privacy note'),
            subtitle: const Text(
                'Parent phone and national ID are excluded from the vCard until '
                'privacy review approves them.'),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: FilledButton.tonal(
                onPressed: () => onBlocked?.call('Download .vcf',
                    'The .vcf contact card is downloaded from the LIVE '
                    'GET /api/student/vcard endpoint (rendered on the vCard '
                    'screen). This demo body is design sample data only.'),
                child: const Text('.vcf (demo)'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton(
                onPressed: () => onBlocked?.call('Share vCard',
                    'Sharing uses the .vcf downloaded from the LIVE '
                    'GET /api/student/vcard endpoint (rendered on the vCard '
                    'screen). This demo body is design sample data only.'),
                child: const Text('Share (demo)'),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// REPRINT
// ---------------------------------------------------------------------------

class StudentReprintScreen extends StatefulWidget {
  const StudentReprintScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentReprintScreen> createState() => _StudentReprintScreenState();
}

class _StudentReprintScreenState extends State<StudentReprintScreen> {
  Map<String, dynamic>? _body;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final b = await widget.api.studentReprints();
      if (!mounted) return;
      setState(() {
        _body = b;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  List<Map<String, dynamic>> get _rows {
    final d = _body?['data'];
    if (d is! List) return const [];
    return d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  Color _statusColor(BuildContext context, String status) {
    final scheme = Theme.of(context).colorScheme;
    switch (status) {
      case 'approved':
        return scheme.primary;
      case 'hold':
      case 'in_review':
        return scheme.tertiary;
      case 'rejected':
        return scheme.error;
      case 'billed':
        return scheme.secondary;
      default:
        return scheme.outline; // pending + anything else
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        Card(
          color: scheme.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(children: [
              Text('Could not load reprints: $_error'),
              const SizedBox(height: 8),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ]),
          ),
        ),
      ]);
    }
    final empty = _meta['reason'] as String? ?? 'no-reprint-rows';
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        DemoBanner(
            message: _rows.isNotEmpty
                ? 'Live reprints (GET /student/reprints) — ${_rows.length} request(s)'
                : 'No reprint requests for your ID yet ($empty)'),
        Row(
          children: [
            Expanded(
              child: Text('Reprint Requests', style: theme.textTheme.titleLarge),
            ),
            _pill(context, '${_rows.length} total'),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Reprints raised for YOUR ID card record (C31). Approved by the '
          'Principal, resolved by the vendor.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        if (_rows.isEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                  'No reprint requests are returned by GET /student/reprints '
                  'yet ($empty). Requests appear here once one is raised for '
                  'your ID record.'),
            ),
          )
        else
          for (final r in _rows)
            Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text('${r['reason']} · qty ${r['quantity'] ?? '\u2014'}',
                              style: theme.textTheme.titleSmall),
                        ),
                        _pill(context, '${r['status']}',
                            fg: _statusColor(context, '${r['status']}')),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text('Raised: ${r['createdAt'] ?? '\u2014'}',
                        style: theme.textTheme.bodySmall),
                    if (r['rejectReason'] != null) ...[
                      const SizedBox(height: 6),
                      Text('Rejected: ${r['rejectReason']}',
                          style: theme.textTheme.bodySmall),
                    ],
                  ],
                ),
              ),
            ),
        const SizedBox(height: 8),
        FilledButton.icon(
          onPressed: () => widget.onBlocked?.call('New reprint request',
              'The reprint workflow (POST /reprint) is a PRINT-ORDER QC flow '
              'scoped to Super Admin / vendor / school — it requires an '
              'order_id this student flow does not have, and a student caller '
              'is not an approved requester. Raising a request is '
              'honest-blocked rather than faked (R-1/R-2).'),
          icon: const Icon(Icons.refresh),
          label: const Text('New reprint request'),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// MORE (full hub, mirrors the prototype's More screen)
// ---------------------------------------------------------------------------

class StudentMoreScreen extends StatelessWidget {
  const StudentMoreScreen(
      {super.key,
      required this.schoolName,
      this.onBlocked,
      this.onNav,
      this.onSignOut,
      this.onNotificationPrefs});
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  /// Navigate to a prototype screen id (More hub list items).
  final void Function(String screenId)? onNav;

  /// Sign out — wired to the LIVE `POST /auth/logout` endpoint (C61).
  final Future<void> Function()? onSignOut;

  /// Open the C55 notification-preferences screen (live GET/POST
  /// /notifications/preferences). Null keeps the row honest-blocked.
  final VoidCallback? onNotificationPrefs;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 24,
                  backgroundColor: scheme.primaryContainer,
                  child: Icon(Icons.person, color: scheme.primary),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(stu.name, style: theme.textTheme.titleMedium),
                      Text(schoolName, style: theme.textTheme.bodySmall),
                      const SizedBox(height: 4),
                      _pill(context, 'ID Verified'),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        _sectionTitle(context, 'Student'),
        Card(
          child: Column(
            children: [
              ListTile(
                  leading: const Icon(Icons.share),
                  title: const Text('Social & Recognition'),
                  subtitle: const Text('Share your achievements'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('social')),
              ListTile(
                  leading: const Icon(Icons.contact_page),
                  title: const Text('vCard'),
                  subtitle: const Text('Download contact card (.vcf)'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('vcard')),
              ListTile(
                  leading: const Icon(Icons.refresh),
                  title: const Text('Reprint request'),
                  subtitle: const Text('Request a replacement card'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('reprint')),
              ListTile(
                  leading: const Icon(Icons.qr_code),
                  title: const Text('QR verification link'),
                  subtitle: const Text('Public, signed and time-limited'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('qrverify')),
              ListTile(
                  leading: const Icon(Icons.person),
                  title: const Text('Profile'),
                  subtitle: const Text('Personal, admission, guardians, address'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('profile')),
              ListTile(
                  leading: const Icon(Icons.schedule),
                  title: const Text('Timetable'),
                  subtitle: const Text('Weekly periods, day by day'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('timetable')),
              ListTile(
                  leading: const Icon(Icons.description),
                  title: const Text('Documents'),
                  subtitle: const Text('ID card, circular, certificates, report card'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('documents')),
              ListTile(
                  leading: const Icon(Icons.directions_bus),
                  title: const Text('Transport'),
                  subtitle: const Text('Bus route, live tracking and pickup time'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => onNav?.call('bus')),
            ],
          ),
        ),
        _sectionTitle(context, 'Preferences'),
        Card(
          child: Column(
            children: [
              SwitchListTile(
                value: true,
                onChanged: (_) => onNotificationPrefs?.call(),
                title: const Text('Notifications'),
                subtitle: const Text('Channels sync through PUT /api/auth/profile'),
              ),
              SwitchListTile(
                value: false,
                onChanged: (_) => onBlocked?.call('Theme',
                    'Theme is a device-local preference in the prototype; no '
                    'confirmed endpoint persists it for the student role, so it '
                    'is left view-only rather than faking a saved setting.'),
                title: const Text('Theme'),
                subtitle: const Text('Light · Material You'),
              ),
              SwitchListTile(
                value: false,
                onChanged: (_) => onBlocked?.call('Biometric unlock',
                    'Biometric unlock is a device-local capability with no '
                    'confirmed backend endpoint for the student role; it is '
                    'honest-blocked rather than faking enrolment.'),
                title: const Text('Biometric unlock'),
                subtitle: const Text('Face or fingerprint on this device'),
              ),
              const ListTile(
                leading: Icon(Icons.language),
                title: Text('Language'),
                subtitle: Text('English (default)'),
                trailing: Icon(Icons.chevron_right),
              ),
            ],
          ),
        ),
        _sectionTitle(context, 'Account'),
        Card(
          child: Column(
            children: [
              ListTile(
                leading: const Icon(Icons.school),
                title: const Text('School information'),
                subtitle: Text('${stu.schoolCode} · ${schoolName} (demo)'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => onBlocked?.call('School information',
                    'The school row behind this screen is read through the '
                    'client-scoped GET /school/overview, which a student token '
                    'does not carry a confirmed permission for (the notices '
                    'route is the one student-reachable school read). The '
                    'details shown are the prototype design sample.'),
              ),
              ListTile(
                leading: const Icon(Icons.shield),
                title: const Text('Privacy & security'),
                subtitle: const Text('Sessions, permissions, data policy'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => onBlocked?.call('Privacy & security',
                    'Session/permission management for the student role has no '
                    'confirmed endpoint (sessions are revoked server-side via '
                    'POST /auth/logout on sign-out). Honest-blocked rather than '
                    'opening an empty management screen.'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        FilledButton.tonal(
          style: FilledButton.styleFrom(
            backgroundColor: scheme.errorContainer,
            foregroundColor: scheme.onErrorContainer,
          ),
          onPressed: onSignOut == null
              ? () => onBlocked?.call('Log out',
                  'Sign-out is wired to the LIVE POST /auth/logout endpoint on '
                  'the More tab of the app shell. This demo body is design '
                  'sample data.')
              : () => onSignOut!(),
          child: const Text('Log out'),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// ATTENDANCE
// ---------------------------------------------------------------------------

class StudentAttendanceScreen extends StatefulWidget {
  const StudentAttendanceScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentAttendanceScreen> createState() =>
      _StudentAttendanceScreenState();
}

class _StudentAttendanceScreenState extends State<StudentAttendanceScreen> {
  Map<String, dynamic>? _body;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final b = await widget.api.studentAttendance();
      if (!mounted) return;
      setState(() {
        _body = b;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  List<Map<String, dynamic>> get _rows {
    final d = _body?['data'];
    if (d is! List) return const [];
    return d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  /// Live status counts derived from the fetched rows (never hardcoded).
  int get _present => _rows.where((r) => r['status'] == 'present').length;
  int get _absent => _rows.where((r) => r['status'] == 'absent').length;
  int get _late => _rows
      .where((r) => r['status'] == 'late' || r['status'] == 'leave')
      .length;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final empty = _meta['reason'] as String? ?? 'no-attendance-rows';
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        Card(
          color: scheme.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(children: [
              Text('Could not load attendance: $_error'),
              const SizedBox(height: 8),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ]),
          ),
        ),
      ]);
    }
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        DemoBanner(
            message: _rows.isNotEmpty
                ? 'Live attendance (GET /student/attendance) — ${_rows.length} marks'
                : 'No attendance marks recorded yet ($empty)'),
        Row(
          children: [
            Expanded(
              child: Text('Attendance', style: theme.textTheme.titleLarge),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Text('Your attendance from ${widget.schoolName}. Contact your class '
            'teacher for any discrepancy.',
            style: theme.textTheme.bodyMedium),
        const SizedBox(height: 14),
        Row(
          children: [
            _stat(context, '$_present', 'Present', scheme.primary),
            _stat(context, '$_absent', 'Absent', scheme.error),
            _stat(context, '$_late', 'Late/Leave', scheme.secondary),
            _stat(context, '${_rows.length}', 'Total', scheme.tertiary),
          ],
        ),
        const SizedBox(height: 14),
        if (_rows.isEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                  'No attendance marks are returned by GET /student/attendance '
                  'yet ($empty). Marks appear here once your class teacher '
                  'records them.'),
            ),
          )
        else
          ..._rows.map((r) => Card(
                child: ListTile(
                  leading: _statusDot(context, '${r['status']}'),
                  title: Text('Status: ${r['status']}'),
                  subtitle: Text(
                      'Date: ${r['attDate'] ?? '\u2014'}'
                      '${r['period'] != null ? ' · Period ${r['period']}' : ' · Daily'}'
                      '${r['overrideReason'] != null ? '\nOverride: ${r['overrideReason']}' : ''}'),
                ),
              )),
        const SizedBox(height: 14),
        FilledButton.icon(
          icon: const Icon(Icons.report),
          label: const Text('Request attendance correction'),
          onPressed: () => widget.onBlocked?.call(
              'Request attendance correction',
              'Attendance corrections are an audited server-side override '
              '(PATCH /attendance/:id/override, C16) restricted to the '
              'Principal. A student caller gets 403 CLASS_NOT_ASSIGNED on the '
              'attendance routes (verified live), so requesting a correction is '
              'honest-blocked rather than faked.'),
        ),
      ],
    );
  }

  Widget _statusDot(BuildContext context, String status) {
    final scheme = Theme.of(context).colorScheme;
    Color c;
    switch (status) {
      case 'present':
        c = scheme.primary;
        break;
      case 'absent':
        c = scheme.error;
        break;
      default:
        c = scheme.secondary;
    }
    return CircleAvatar(
        radius: 12, backgroundColor: c,
        child: Text(status.substring(0, 1).toUpperCase(),
            style: const TextStyle(fontSize: 11, color: Colors.white)));
  }

  Widget _stat(BuildContext context, String v, String k, Color c) {
    return Expanded(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Column(
            children: [
              Text(v,
                  style: TextStyle(
                      color: c, fontSize: 18, fontWeight: FontWeight.bold)),
              Text(k, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.color, required this.label});
  final Color? color;
  final String label;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 12,
          height: 12,
          decoration: BoxDecoration(
            color: color ?? scheme.primary,
            borderRadius: BorderRadius.circular(3),
          ),
        ),
        const SizedBox(width: 4),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// NOTICES
// ---------------------------------------------------------------------------

class StudentNoticesScreen extends StatelessWidget {
  const StudentNoticesScreen({super.key, required this.schoolName,
      this.onBlocked});
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Notifications', style: theme.textTheme.titleLarge),
            ),
            _pill(context, '${notices.length} new', dot: true),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'School alerts and announcements. Fee-related notices appear only '
          'when authorised and enabled.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        Card(
          child: Column(
            children: [
              for (final n in notices)
                ListTile(
                  leading: const Icon(Icons.campaign),
                  title: Text(n.title),
                  subtitle: Text('${n.cat} · ${n.body}'),
                  isThreeLine: true,
                  trailing: Text(n.time,
                      style: theme.textTheme.bodySmall),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// TIMETABLE
// ---------------------------------------------------------------------------

class StudentTimetableScreen extends StatefulWidget {
  const StudentTimetableScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentTimetableScreen> createState() => _StudentTimetableScreenState();
}

class _StudentTimetableScreenState extends State<StudentTimetableScreen> {
  Map<String, dynamic>? _body;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final b = await widget.api.studentTimetable();
      if (!mounted) return;
      setState(() {
        _body = b;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  List<dynamic> get _rows {
    final d = _body?['data'];
    return d is List ? d : const [];
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _m(String key) {
    final v = _meta[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Timetable could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    // Honest-empty endpoint (GET /student/timetable returns `data: []` until a
    // timetable table exists). Only render rows the backend actually returns.
    final showRows = _meta['available'] == true && _rows.isNotEmpty;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Timetable', style: theme.textTheme.titleLarge),
            ),
            _pill(context, showRows ? '${_rows.length} periods' : _empty),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Monday–Saturday periods, configurable by the school. The school '
          'updates it centrally.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        if (showRows)
          Card(
            child: Column(
              children: [
                for (final r in _rows)
                  _periodTile(context, r is Map
                      ? Map<String, dynamic>.from(r)
                      : const <String, dynamic>{}),
              ],
            ),
          )
        else
          _honestEmpty(
            context,
            'Timetable not available yet',
            'Reason: ${_m('reason')}',
            'No timetable has been published for this account. The backend '
            'returned an empty timetable; nothing is invented here.',
          ),
        const SizedBox(height: 14),
        Card(
          child: ListTile(
            leading: const Icon(Icons.info),
            title: const Text('Read-only timetable'),
            subtitle: const Text(
                'The school updates the timetable centrally. This screen shows '
                'only what the backend returns.'),
          ),
        ),
      ],
    );
  }

  Widget _periodTile(BuildContext context, Map<String, dynamic> r) {
    final theme = Theme.of(context);
    final no = r['no'];
    final subj = r['subj'] ?? r['subject'];
    final start = r['start'];
    final room = r['room'];
    final teacher = r['teacher'];
    return ListTile(
      leading: Text(no == null ? _empty : 'P$no',
          style: theme.textTheme.titleSmall),
      title: Text(subj == null ? _empty : '$subj'),
      subtitle: Text('${start ?? _empty} · ${room ?? _empty}'),
      trailing: Text(teacher == null ? _empty : '$teacher',
          style: theme.textTheme.bodySmall),
    );
  }
}

// ---------------------------------------------------------------------------
// PROFILE
// ---------------------------------------------------------------------------

class StudentProfileScreen extends StatefulWidget {
  const StudentProfileScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentProfileScreen> createState() => _StudentProfileScreenState();
}

class _StudentProfileScreenState extends State<StudentProfileScreen> {
  Map<String, dynamic>? _profile;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final p = await widget.api.studentProfile();
      if (!mounted) return;
      setState(() {
        _profile = p;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  /// The student's `profile` JSONB (opaque bag) and `customFields` JSONB.
  Map<String, dynamic> get _json =>
      (_profile?['profile'] as Map?)?.cast<String, dynamic>() ?? const {};
  Map<String, dynamic> get _custom =>
      (_profile?['customFields'] as Map?)?.cast<String, dynamic>() ?? const {};

  /// A top-level field the endpoint returns; missing/null renders `—` (C28).
  String _s(String key) {
    final p = _profile;
    if (p == null) return _empty;
    final v = p[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  /// A detail field from the `profile`/`customFields` JSONB; absent renders `—`.
  String _pj(String key) {
    final v = _json[key] ?? _custom[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  String get _name => _s('fullName');
  String get _initial => _name == _empty || _name.isEmpty
      ? '?'
      : _name.split(' ').first.substring(0, 1);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Profile could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final name = _name;
    final className = _s('className');
    final roll = _s('rollNo');
    final admission = _s('admissionNo');
    final session = _pj('session');
    final guardians = _json['guardians'];
    final address = _json['address'];

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        // Hero
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: scheme.primaryContainer,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 26,
                backgroundColor: scheme.primary,
                child: Text(_initial,
                    style: TextStyle(
                        color: scheme.onPrimary,
                        fontSize: 20,
                        fontWeight: FontWeight.bold)),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, style: theme.textTheme.headlineSmall),
                    Text('$className · Roll $roll',
                        style: theme.textTheme.bodyMedium),
                    Text('Admission $admission · $session',
                        style: theme.textTheme.bodySmall),
                  ],
                ),
              ),
            ],
          ),
        ),
        _sectionTitle(context, '1. Personal information'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                _PfRow(k: 'Student Full Name', v: name),
                _PfRow(k: 'Gender', v: _pj('gender')),
                _PfRow(k: 'Date of Birth', v: _pj('dob')),
                _PfRow(k: 'Blood Group', v: _pj('bloodGroup')),
                _PfRow(k: 'Nationality', v: _pj('nationality')),
                _PfRow(k: 'Religion', v: _pj('religion')),
                _PfRow(k: 'Student Aadhaar Number', v: _pj('aadhaar'),
                    muted: true),
                _PfRow(k: 'Student Mobile', v: _pj('mobile'), muted: true),
                _PfRow(k: 'Student Email', v: _pj('email')),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        Text(
          'Sensitive fields (Aadhaar, mobile) are optional, '
          'permission-controlled and masked.',
          style: theme.textTheme.bodySmall),
        _sectionTitle(context, '2. Admission & school information'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                _kvRow(context, 'Admission Number', admission),
                _kvRow(context, 'Admission Date', _pj('admissionDate')),
                _kvRow(context, 'Academic Session', session),
                _kvRow(context, 'Class', className),
                _kvRow(context, 'Section', _pj('section')),
                _kvRow(context, 'Roll Number', roll),
                _kvRow(context, 'House', _pj('house')),
                _kvRow(context, 'Enrollment Status', _s('status')),
                _kvRow(context, 'School/Campus', '$_empty · $_empty'),
                _kvRow(context, 'Class Teacher', _pj('classTeacher')),
                _kvRow(context, 'Student Type', _pj('studentType')),
              ],
            ),
          ),
        ),
        _sectionTitle(context, '3. Parent / guardian information'),
        if (guardians is List && guardians.isNotEmpty)
          ...[
            for (final g in guardians)
              if (g is Map) _guardianTile(context, Map<String, dynamic>.from(g)),
          ]
        else
          _honestEmpty(
            context,
            'No guardian details',
            'Not returned by GET /student/profile',
            'Guardian information is not available for this account yet; '
            'nothing is assumed by the client.',
          ),
        _sectionTitle(context, '4. Student address'),
        if (address is Map && address.isNotEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                children: [
                  for (final e in address.entries)
                    _kvRow(context, '$e.key', '$e.value'),
                ],
              ),
            ),
          )
        else
          _honestEmpty(
            context,
            'No address details',
            'Not returned by GET /student/profile',
            'The address is not available for this account yet; nothing is '
            'invented here.',
          ),
        _sectionTitle(context, '5. Photo workflow'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                _kvRow(context, 'Square (1:1)', _pj('photoSquare')),
                _kvRow(context, 'Preview before submit', _pj('photoPreview')),
                _kvRow(context, 'Face quality check', _pj('photoFaceQuality')),
                _kvRow(context, 'Approved photo', _pj('photoApproved')),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: FilledButton(
                onPressed: () => widget.onBlocked?.call('Edit details',
                    'Editing profile personal details needs a student profile '
                    'write endpoint. The only confirmed profile reads are the '
                    'client-scoped GET /school/profile (school roles) and the '
                    'student ID-card projection — no student self-edit endpoint '
                    'is confirmed, so editing is honest-blocked.'),
                child: const Text('Edit details'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton.tonal(
                onPressed: () => widget.onBlocked?.call('Send',
                    'Sending the profile (to the school office) has no '
                    'confirmed endpoint for the student role — honest-blocked '
                    'rather than faking a submission.'),
                child: const Text('Send'),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _guardianTile(BuildContext context, Map<String, dynamic> g) {
    final scheme = Theme.of(context).colorScheme;
    final name = g['name'] ?? g['fullName'];
    final relation = g['relation'];
    final phone = g['phone'];
    final emergency = g['emergency'] == true;
    final n = name == null ? _empty : '$name';
    final first = n == _empty || n.isEmpty ? '?' : n.trim().substring(0, 1);
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: ListTile(
        leading: CircleAvatar(child: Text(first)),
        title: Text(n),
        subtitle: Text('${relation ?? _empty} · ${phone ?? _empty}'),
        trailing: emergency
            ? _pill(context, 'Emergency',
                bg: scheme.errorContainer, fg: scheme.onErrorContainer)
            : null,
      ),
    );
  }
}

class _PfRow extends StatelessWidget {
  const _PfRow({required this.k, required this.v, this.muted = false});
  final String k;
  final String v;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final style = muted
        ? theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.outline)
        : theme.textTheme.bodyMedium;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(flex: 2, child: Text(k, style: theme.textTheme.bodyMedium)),
          Expanded(flex: 3, child: Text(v, textAlign: TextAlign.right, style: style)),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// DOCUMENTS
// ---------------------------------------------------------------------------

/// Prototype document icon keys → Material icons (`ICONS`/`EXTRA_ICONS`).
IconData _docIcon(String key) => switch (key) {
      'idcard' => Icons.badge_outlined,
      'file' => Icons.description_outlined,
      'cert' => Icons.workspace_premium_outlined,
      'report' => Icons.report_outlined,
      _ => Icons.insert_drive_file_outlined,
    };

class StudentDocumentsScreen extends StatefulWidget {
  const StudentDocumentsScreen({super.key, required this.api,
      required this.schoolName, this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentDocumentsScreen> createState() => _StudentDocumentsScreenState();
}

class _StudentDocumentsScreenState extends State<StudentDocumentsScreen> {
  Map<String, dynamic>? _body;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final b = await widget.api.studentDocuments();
      if (!mounted) return;
      setState(() {
        _body = b;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  List<Map<String, dynamic>> get _items {
    final d = _body?['data'];
    if (d is List) {
      return d
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _m(String key) {
    final v = _meta[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Documents could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final items = _items;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Documents', style: theme.textTheme.titleLarge),
            ),
            _pill(context,
                items.isEmpty ? _empty : '${items.length} items'),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Permission-controlled by the school. This screen shows only what '
          'the backend returns.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        if (items.isEmpty)
          _honestEmpty(
            context,
            'Documents not available yet',
            'Reason: ${_m('reason')}',
            'The school has not published documents for this account. '
            'Nothing is invented here.',
          )
        else
          Card(
            child: Column(
              children: [
                for (final d in items) _docTile(context, d),
              ],
            ),
          ),
        const SizedBox(height: 8),
        Text(
          '"Restricted" documents are shown only when the school grants '
          'access; nothing is assumed by the client.',
          style: theme.textTheme.bodySmall),
      ],
    );
  }

  Widget _docTile(BuildContext context, Map<String, dynamic> d) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final icon = d['icon'];
    final name = d['name'];
    final note = d['note'];
    final auth = '${d['auth'] ?? ''}';
    final restricted = auth.contains('restrict');
    return ListTile(
      leading: Icon(_docIcon(icon == null ? 'file' : '$icon'),
          color: scheme.primary),
      title: Text(name == null ? _empty : '$name'),
      subtitle: Text(note == null ? _empty : '$note'),
      trailing: _pill(
        context,
        restricted ? 'Restricted' : 'Authorised',
        bg: restricted ? scheme.tertiaryContainer : scheme.primaryContainer,
        fg: restricted ? scheme.onTertiaryContainer : scheme.onPrimaryContainer,
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// BUS (live tracking — GET /student/transport)
// ---------------------------------------------------------------------------

/// Faithful port of the prototype's `screenBus()` — the LIVE transport view.
///
/// Wired to GET /student/transport (client-scoped, own school). The backend has
/// no student-route table yet, so it returns `data: []` with `meta.available:
/// false` + a `meta.reason` (`no-student-route-table`): the screen renders the
/// honest empty state naming that exact reason (C28) — never the prototype's
/// demo route rows, never a fake live position (B3/C75).
class StudentBusScreen extends StatefulWidget {
  const StudentBusScreen(
      {super.key, required this.api, required this.schoolName,
      this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentBusScreen> createState() => _StudentBusScreenState();
}

class _StudentBusScreenState extends State<StudentBusScreen> {
  Map<String, dynamic>? _body;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final b = await widget.api.studentTransport();
      if (!mounted) return;
      setState(() {
        _body = b;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  /// Route rows the backend actually returned (C28 — never invented).
  List<Map<String, dynamic>> get _routes {
    final d = _body?['data'];
    if (d is List) {
      return d
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _m(String key) {
    final v = _meta[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  /// First non-empty field among `keys` from a row; else honest `—` (C28).
  String _f(Map<String, dynamic> r, List<String> keys) {
    for (final k in keys) {
      final v = r[k];
      if (v != null && '$v'.trim().isNotEmpty) return '$v'.trim();
    }
    return _empty;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Transport could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final routes = _routes;
    if (routes.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          _honestEmpty(
            context,
            'Transport not available yet',
            'Reason: ${_m('reason')}',
            'There is no bus route published for this account yet. Nothing '
            'is invented here — no fake live position (B3/C75).',
          ),
        ],
      );
    }

    final r = routes.first;
    final routeName = _f(r, ['route', 'route_name', 'name']);
    final vehicle = _f(r, ['vehicle_no', 'vehicle', 'bus_no', 'reg_no']);
    final stop = _f(r, ['stop', 'current_stop', 'next_stop']);
    final driver = _f(r, ['driver', 'driver_name']);
    final capacity = _f(r, ['capacity', 'seats', 'occupied']);
    final status = _f(r, ['status']);
    final pickup = _f(r, ['pickup_time', 'pickup']);
    final drop = _f(r, ['drop_time', 'drop']);
    final speed = _f(r, ['speed_kmh', 'speed']);
    final eta = _f(r, ['eta_min', 'eta']);
    final stops = r['stops'];

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Live tracking', style: theme.textTheme.titleLarge),
            ),
            _pill(context, status),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          '$routeName · $vehicle · $driver — served by '
          'GET /student/transport.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        // Map placeholder (B3/C75: the client stays honest — no live tiles).
        Container(
          height: 170,
          decoration: BoxDecoration(
            color: scheme.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.map, size: 48, color: scheme.primary),
                const SizedBox(height: 8),
                _pill(context, stop),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            _stat(context, eta, 'ETA', scheme.primary),
            _stat(context, speed, 'Speed', scheme.onSurface),
            _stat(context, capacity, 'Capacity', scheme.onSurface),
          ],
        ),
        const SizedBox(height: 12),
        Text('Pickup $pickup · drop $drop', style: theme.textTheme.bodySmall),
        _sectionTitle(context, 'Route stops'),
        if (stops is List && stops.isNotEmpty)
          Card(
            child: Column(
              children: [
                for (final s in stops)
                  if (s is Map) _stopTile(context, Map<String, dynamic>.from(s)),
              ],
            ),
          )
        else
          _honestEmpty(
            context,
            'No route stops',
            'Reason: ${_m('reason')}',
            'The backend returned no stop list for this route.',
          ),
      ],
    );
  }

  Widget _stopTile(BuildContext context, Map<String, dynamic> s) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final name = _f(s, ['name', 'stop', 'stop_name']);
    final time = _f(s, ['time', 'eta', 'arrival_time']);
    final state = _f(s, ['state']);
    final icon = state == 'done'
        ? Icons.check_circle
        : state == 'next'
            ? Icons.location_on
            : Icons.circle_outlined;
    final color = state == 'next'
        ? scheme.primary
        : state == 'done'
            ? scheme.outline
            : scheme.outlineVariant;
    return ListTile(
      leading: Icon(icon, color: color),
      title: Text(name),
      subtitle: state == 'next' ? const Text('Reaching soon') : null,
      trailing: Text(time, style: theme.textTheme.bodySmall),
    );
  }

  Widget _stat(BuildContext context, String v, String k, Color c) {
    return Expanded(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Column(
            children: [
              Text(v,
                  style: TextStyle(
                      color: c, fontWeight: FontWeight.bold)),
              Text(k, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// SOCIAL / RECOGNITION (GET /student/social-cards)
// ---------------------------------------------------------------------------// SOCIAL / RECOGNITION (GET /student/social-cards)
// ---------------------------------------------------------------------------

/// Faithful port of the prototype's `screenSocial()` — the LIVE recognition
/// cards view.
///
/// Wired to GET /student/social-cards (client-scoped, own school). The backend
/// has no social-cards table yet, so it returns `data: []` with
/// `meta.available:false` + a `meta.reason` (`no-social-cards-table`): the
/// screen renders the honest empty state naming that exact reason (C28) —
/// never the prototype's demo recognition cards. Sharing stays honest-blocked
/// (no confirmed share endpoint; R-1/R-2).
class StudentSocialScreen extends StatefulWidget {
  const StudentSocialScreen(
      {super.key, required this.api, required this.schoolName,
      this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentSocialScreen> createState() => _StudentSocialScreenState();
}

class _StudentSocialScreenState extends State<StudentSocialScreen> {
  Map<String, dynamic>? _body;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final b = await widget.api.studentSocialCards();
      if (!mounted) return;
      setState(() {
        _body = b;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  /// Recognition cards the backend actually returned (C28 — never invented).
  List<Map<String, dynamic>> get _cards {
    final d = _body?['data'];
    if (d is List) {
      return d
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _m(String key) {
    final v = _meta[key];
    if (v == null) return _empty;
    final s = '$v'.trim();
    return s.isEmpty ? _empty : s;
  }

  /// First non-empty field among `keys` from a card; else honest `—` (C28).
  String _f(Map<String, dynamic> r, List<String> keys) {
    for (final k in keys) {
      final v = r[k];
      if (v != null && '$v'.trim().isNotEmpty) return '$v'.trim();
    }
    return _empty;
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Icon(Icons.cloud_off, color: scheme.error),
                  const SizedBox(height: 8),
                  Text('Recognition could not be loaded',
                      style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: theme.textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final cards = _cards;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Recognition', style: theme.textTheme.titleLarge),
            ),
            _pill(context, cards.isEmpty ? _empty : '${cards.length} cards'),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          'Celebrate your own achievements and share them — every card carries '
          'the EdumID watermark and a QR back to ${widget.schoolName}.',
          style: theme.textTheme.bodyMedium),
        const SizedBox(height: 12),
        Row(
          children: [
            _stat(context, '—', 'Shares'),
            _stat(context, '—', 'Est. reach'),
            _stat(context, cards.isEmpty ? '—' : '${cards.length}', 'Achievements'),
          ],
        ),
        const SizedBox(height: 14),
        Card(
          child: ListTile(
            leading: Icon(Icons.lock, color: scheme.primary),
            title: const Text('C28 privacy'),
            subtitle: const Text(
                'Cards carry only a name, role and achievement. National ID, '
                'income, fee, contact and Aadhaar fields are never included.'),
          ),
        ),
        const SizedBox(height: 10),
        SwitchListTile(
          value: false,
          onChanged: (_) => widget.onBlocked?.call('Share consent / share',
              'Publishing a recognition card needs a share endpoint. No '
              'student-scoped social/share endpoint is confirmed on the live '
              'backend, so consent is honest-blocked rather than recording a '
              'consent the app cannot honour (C28 requires consent BEFORE any '
              'share; R-1/R-2).'),
          title: const Text('Share consent'),
          subtitle: const Text(
              'I agree to publish these recognition cards (name + role + '
              'achievement only).'),
        ),
        _sectionTitle(context, 'My recognition cards'),
        if (cards.isEmpty)
          _honestEmpty(
            context,
            'Recognition cards not available yet',
            'Reason: ${_m('reason')}',
            'The school has not published recognition cards for this account. '
            'Nothing is invented here.',
          )
        else
          Card(
            child: Column(
              children: [for (final c in cards) _cardTile(context, c)],
            ),
          ),
      ],
    );
  }

  Widget _cardTile(BuildContext context, Map<String, dynamic> c) {
    final emoji = _f(c, ['emoji', 'icon']);
    final title = _f(c, ['title', 'name']);
    final sub = _f(c, ['sub', 'subtitle', 'description']);
    return ListTile(
      leading: Text(emoji, style: const TextStyle(fontSize: 22)),
      title: Text(title),
      subtitle: Text(sub),
      trailing: const Icon(Icons.share, size: 18),
    );
  }

  Widget _stat(BuildContext context, String v, String k) {
    return Expanded(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Column(
            children: [
              Text(v,
                  style: const TextStyle(
                      fontSize: 17, fontWeight: FontWeight.bold)),
              Text(k, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }
}
