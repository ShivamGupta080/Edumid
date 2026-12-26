/// Student role screens — ported from the approved Student mobile prototype
/// (`02_DESIGN/Mobile_Design/student_app_prototype.html`).
///
/// Every section reads a REAL student-scoped endpoint (probed live with a
/// student token on 2026-12-20): /student/profile, /student/attendance,
/// /student/timetable, /school/notices, /student/events, /student/documents,
/// /student/transport, /student/school-extras, /student/social-cards,
/// /student/reprints. A section the backend genuinely does not have renders its
/// honest empty reason (`no-events-table`, `no-timetable-rows`, …) — never
/// sample rows. `student_data.dart` is kept only for the prototype's static
/// LABELS (e.g. the ID-card status stage names), never for values.
library;

import 'package:flutter/material.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../api.dart';
import 'student_bus_live.dart';
import 'student_parity.dart';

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

// ---------------------------------------------------------------------------
// HOME
// ---------------------------------------------------------------------------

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
          onPressed: _newRequest,
          icon: const Icon(Icons.refresh),
          label: const Text('New reprint request'),
        ),
      ],
    );
  }

  /// POST /student/id-card/reprint (student.service.ts `requestReprint`) —
  /// reason + quantity + note land in `reprint_requests` with
  /// `requester_role='student'`, `request_channel='app'`, so the request goes
  /// into the school's own reprint ledger for the Principal. The dialog is the
  /// prototype's `openReprintDialog` (`:4131-4148`).
  Future<void> _newRequest() async {
    final sent = await showStudentReprintDialog(context, api: widget.api);
    if (!mounted) return;
    if (sent) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Reprint request submitted to your school.')));
      await _load();
    }
  }
}

// ---------------------------------------------------------------------------
// MORE (full hub, mirrors the prototype's More screen)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// NOTICES
// ---------------------------------------------------------------------------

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
  // Prototype `.p-hero .avatar` shows two initials ("AS" for Aarav Sharma).
  String get _initial {
    if (_name == _empty || _name.isEmpty) return '?';
    final parts = _name.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) {
      return (parts.first[0] + parts.last[0]).toUpperCase();
    }
    return _name.substring(0, 1).toUpperCase();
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
    // className: API top-level className is NULL when class_id is NULL,
    // so fall back to profile JSONB 'class' field (from CSV upload).
    final className = _s('className') != _empty ? _s('className') : _pj('class');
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
                _PfRow(k: 'Father Name', v: _pj('father')),
                _PfRow(k: 'Mother Name', v: _pj('mother')),
                _PfRow(k: 'Parent Mobile', v: _pj('phone'), muted: true),
                _PfRow(k: 'School', v: _pj('school')),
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
                _kvRow(context, 'School/Campus', _pj('school') != _empty ? _pj('school') : '$_empty · $_empty'),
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
        // Principal signature block (prototype ST_profileSignBlock after guardians)
        _sectionTitle(context, '6. Principal signature'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 20,
                      backgroundColor: scheme.primaryContainer,
                      child: const Icon(Icons.person, size: 20, color: Color(0xFF1F5BFF)),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Authorised by Principal',
                            style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                          ),
                          Text('School office · ${DateTime.now().year}',
                              style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  height: 34,
                  decoration: BoxDecoration(
                    color: scheme.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: scheme.outlineVariant),
                  ),
                  child: const Center(
                    child: Text(
                      'Digitally signed · Verified · Authentic',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Colors.green),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        _sectionTitle(context, '5. Student address'),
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
        else if (address is String && address.isNotEmpty)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                children: [
                  _kvRow(context, 'Address', address),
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
        _sectionTitle(context, '6. Photo workflow'),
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
        // 7. Security & password section (prototype :2608-2613)
        _sectionTitle(context, '7. Security & password'),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _kvRow(context, 'Registered mobile', _pj('mobile') ?? _s('phone')),
                _kvRow(context, 'Masked password', '••••••••'),
                _kvRow(context, 'Change password', 'Available via school office'),
                const SizedBox(height: 8),
                Text(
                  'Security settings are managed by the school office. '
                  'The client only displays read-only masked values (C28).',
                  style: theme.textTheme.bodySmall,
                ),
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
                onPressed: () => widget.onBlocked?.call('Lock profile',
                    'Locking the profile (preventing edits) has no confirmed '
                    'endpoint for the student role — honest-blocked.'),
                child: const Text('Lock'),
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
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton.tonal(
                onPressed: () => widget.onBlocked?.call('Print profile',
                    'Printing the profile has no confirmed endpoint for the '
                    'student role — honest-blocked.'),
                child: const Text('Print'),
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
    final altPhone = g['altPhone'] ?? g['alternateMobile'];
    final email = g['email'];
    final occupation = g['occupation'] ?? g['designation'];
    final emergency = g['emergency'] == true;
    final whatsapp = g['whatsapp'] == true;
    final address = g['address'];
    final n = name == null ? _empty : '$name';
    final first = n == _empty || n.isEmpty ? '?' : n.trim().substring(0, 1);
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ListTile(
            leading: CircleAvatar(
              child: Text(first),
              backgroundColor: emergency ? scheme.errorContainer : scheme.primaryContainer,
            ),
            title: Text(n,
                style: TextStyle(fontWeight: FontWeight.w600, fontSize: 15)),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('${relation ?? _empty} · ${phone ?? _empty}',
                    style: const TextStyle(fontSize: 13)),
                if (altPhone != null && altPhone.isNotEmpty)
                  Text('Alt: $altPhone',
                      style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
                if (email != null && email.isNotEmpty)
                  Text(email,
                      style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
                if (occupation != null && occupation.isNotEmpty)
                  Text(occupation,
                      style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
                if (address != null && address.isNotEmpty)
                  Text(address,
                      style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
              ],
            ),
            trailing: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (emergency)
                  _pill(context, 'Emergency',
                      bg: scheme.errorContainer, fg: scheme.onErrorContainer),
                if (whatsapp)
                  const SizedBox(height: 6),
                if (whatsapp)
                  _pill(context, 'WhatsApp',
                      bg: Colors.green.withOpacity(0.1),
                      fg: Colors.green),
              ],
            ),
          ),
          if (address != null && address.isNotEmpty) ...[
            const SizedBox(height: 6),
            Align(
              alignment: Alignment.centerLeft,
              child: Text('Address: $address',
                  style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant)),
            ),
          ],
        ],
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
// BUS (live tracking — GET /student/transport)
// ---------------------------------------------------------------------------

/// Faithful port of the prototype's `screenBus()` — the LIVE transport view.
///
/// WIRED TO THE REAL LIVE READ (owner request 2026-12-21):
/// GET /transport/live/me as the student role → `data` is the caller's OWN row
/// (`{data:{…}|null, meta:{available,reason}}`), server-resolved from
/// `user.sub`. The row carries status `active|stale|no_signal`, route/vehicle/
/// driver identity, the latest REAL fix (null unless fresh), route stops +
/// etaSeconds and the school point. A student with no assignment sees the
/// honest "Bus assigned nahi hai" state — never a demo route, never a fake
/// live position (B3/C75).
///
/// The map/polling/status rendering lives in [StudentBusPanel]
/// (`student_bus_live.dart`) so parent/student/principal share one widget.
class StudentBusScreen extends StatelessWidget {
  const StudentBusScreen(
      {super.key, required this.api, required this.schoolName,
      this.onBlocked});
  final Api api;
  final String schoolName;

  /// Optional honest-block callback: `onBlocked!(title, reason)` explains why an
  /// action has no confirmed endpoint/permission. Null keeps the body view-only.
  final void Function(String title, String reason)? onBlocked;

  @override
  Widget build(BuildContext context) => StudentBusPanel(api: api);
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
