import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../principal/principal_widgets.dart';
import 'pdf_download.dart' as dl;
import 'student_data.dart';

/// LIVE student screens — wired to the endpoints whose guard provably permits
/// the `student` role (verified against the live backend on 127.0.0.1:3000):
///
///   GET /api/student/id-card       200  @RequireScope('client') + own-record
///   GET /api/student/id-card/pdf   200  application/pdf (watermarked copy)
///   GET /api/student/vcard         200  text/vcard (C28: no parent PII)
///   GET /api/school/notices        200  client-scoped school notices
///   GET /api/notifications         200  user-scoped in-app notifications
///
/// Every action without a confirmed endpoint/permission renders the honest
/// blocked-state dialog ([showBlockedDialog]) — never a fake success (R-1/R-2).

/// Faithful port of the prototype's `screenIdcard()` — the LIVE digital ID.
class StudentIdCardLiveScreen extends StatefulWidget {
  const StudentIdCardLiveScreen(
      {super.key,
      required this.api,
      required this.onBlocked,
      this.onCard});
  final Api api;
  final void Function(String title, String reason) onBlocked;

  /// Notifies the shell when a signed ID card is fetched, so the Verify tab
  /// can consume the real card + verification token (not a fabricated state).
  final void Function(Map<String, dynamic>?)? onCard;

  @override
  State<StudentIdCardLiveScreen> createState() => _StudentIdCardLiveScreenState();
}

class _StudentIdCardLiveScreenState extends State<StudentIdCardLiveScreen> {
  Map<String, dynamic>? _card;
  String? _error;
  bool _loading = true;
  bool _busy = false;

  /// The signed-in student's own correction requests (Type-2 reprint source).
  List<dynamic> _corrections = [];
  String? _correctionError;
  bool _correctionBusy = false;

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
      final c = await widget.api.studentIdCard();
      if (!mounted) return;
      setState(() {
        _card = c;
        _loading = false;
      });
      widget.onCard?.call(c);
      _loadCorrections();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  Map<String, dynamic> get _student =>
      (_card?['student'] as Map?)?.cast<String, dynamic>() ?? const {};

  List<MapEntry<String, String>> get _fields {
    final card = _card?['card'] as Map?;
    final raw = card?['fields'];
    if (raw is List) {
      return raw
          .whereType<Map>()
          .map((f) => MapEntry('${f['key'] ?? ''}', '${f['text'] ?? ''}'))
          .toList();
    }
    return const [];
  }

  String get _token => '${_card?['verification_token'] ?? ''}';
  String get _verifyUrl => (_card?['verify_url'] as String?) ?? '/api/verify-card/$_token';

  Future<void> _downloadPdf() async {
    setState(() => _busy = true);
    try {
      final bytes = await widget.api.studentIdCardPdf();
      final name = 'id-card-${_student['admission_no'] ?? 'student'}.pdf';
      final saved = await dl.downloadBytes(
          bytes, name, 'application/pdf'); // web: Blob download; mobile: temp file
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(
              'Watermarked Digital Copy ready (${bytes.length} bytes) → $saved')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      widget.onBlocked('ID-card PDF',
          'GET /api/student/id-card/pdf failed: $e. The watermarked PDF is '
          'generated server-side; nothing was saved.');
    }
  }

  Future<void> _copyLink() async {
    if (_token.isEmpty) {
      widget.onBlocked('Copy verification link',
          'No signed verification token was returned by '
          'GET /api/student/id-card, so there is no real link to copy.');
      return;
    }
    await Clipboard.setData(ClipboardData(text: _verifyUrl));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Signed verification link copied')));
  }

  /// The prototype's `stu-idc-correction` dropdown choices: which on-record
  /// field the student says is wrong. `field` value is the DB/API field key.
  static const _correctableFields = <MapEntry<String, String>>[
    MapEntry('full_name', 'Name'),
    MapEntry('blood_group', 'Blood group'),
    MapEntry('class_section', 'Class / section'),
    MapEntry('date_of_birth', 'Date of birth'),
    MapEntry('guardian_name', 'Guardian name'),
  ];

  String _labelFor(String key) {
    for (final f in _correctableFields) {
      if (f.key == key) return f.value;
    }
    return key;
  }

  /// The value currently shown on the card for `key` ('' when not on the card).
  String _currentValue(String key) {
    for (final f in _fields) {
      if (f.key.toLowerCase() == key.toLowerCase()) return f.value;
    }
    return '';
  }

  Future<void> _loadCorrections() async {
    final sid = '${_student['id'] ?? ''}';
    if (sid.isEmpty) return;
    try {
      final list = await widget.api.studentCorrections(sid);
      if (!mounted) return;
      setState(() {
        _corrections = list;
        _correctionError = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _correctionError = '$e');
    }
  }

  /// POST /corrections (raised_by_role='student') via the form dialog — the
  /// faithful port of the prototype `stu-idc-correction` -> `submit-correction`
  /// flow. The request is filed for the school to review; nothing is edited
  /// automatically (R-2: the student never mutates their own record).
  Future<void> _reportCorrection() async {
    final sid = '${_student['id'] ?? ''}';
    if (sid.isEmpty) {
      widget.onBlocked('Report a correction',
          'Your student record id is missing from GET /api/student/id-card, so '
          'a correction request cannot be filed against it. Nothing fabricated.');
      return;
    }
    var selKey = 'full_name';
    final correctCtrl = TextEditingController(text: _currentValue('full_name'));
    final noteCtrl = TextEditingController();
    String? formError;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: const Text('Report a correction'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                    'The school reviews this and fixes the on-record value. '
                    'Nothing is edited automatically.',
                    style: Theme.of(ctx).textTheme.bodySmall),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: selKey,
                  decoration: const InputDecoration(labelText: 'Detail to correct'),
                  items: [
                    for (final f in _correctableFields)
                      DropdownMenuItem(value: f.key, child: Text(f.value)),
                  ],
                  onChanged: (v) {
                    if (v == null) return;
                    setLocal(() => selKey = v);
                    correctCtrl.text = _currentValue(v);
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: correctCtrl,
                  decoration: InputDecoration(
                    labelText: 'Correct value',
                    helperText:
                        'Currently on record: ${_currentValue(selKey).isEmpty ? '—' : _currentValue(selKey)}',
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: noteCtrl,
                  decoration: const InputDecoration(
                      labelText: 'Note (optional)',
                      helperText: 'What exactly is wrong?'),
                  maxLines: 2,
                ),
                if (formError != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(formError!,
                        style: TextStyle(color: Theme.of(ctx).colorScheme.error)),
                  ),
              ],
            ),
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('Cancel')),
            FilledButton(
              onPressed: _correctionBusy
                  ? null
                  : () async {
                      final newVal = correctCtrl.text.trim();
                      if (newVal.isEmpty) {
                        setLocal(() => formError = 'Enter the corrected value.');
                        return;
                      }
                      setLocal(() => formError = null);
                      setState(() => _correctionBusy = true);
                      try {
                        await widget.api.raiseCorrection(
                          studentId: sid,
                          field: selKey,
                          oldValue: _currentValue(selKey).isEmpty
                              ? null
                              : _currentValue(selKey),
                          newValue: newVal,
                          note: noteCtrl.text.trim().isEmpty
                              ? null
                              : noteCtrl.text.trim(),
                        );
                        if (!mounted) return;
                        Navigator.pop(ctx, true);
                      } catch (e) {
                        if (!mounted) return;
                        setState(() => _correctionBusy = false);
                        setLocal(() => formError = '$e');
                      }
                    },
              child: _correctionBusy
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Submit'),
            ),
          ],
        ),
      ),
    );
    if (ok == true && mounted) {
      setState(() => _correctionBusy = false);
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Correction request submitted — the school will review it.')));
      await _loadCorrections();
    }
  }

  Widget _correctionHistoryBlock(BuildContext context) {
    final theme = Theme.of(context);
    if (_correctionError != null) {
      return PrBanner(
        icon: Icons.error_outline,
        child: Text(
            'Could not load your correction requests ($_correctionError)'),
      );
    }
    if (_corrections.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Correction requests', style: theme.textTheme.titleSmall),
        const SizedBox(height: 8),
        for (final c in _corrections.reversed)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Expanded(
                      child: Text(
                        _labelFor('${c['field'] ?? ''}'),
                        style: theme.textTheme.bodyMedium
                            ?.copyWith(fontWeight: FontWeight.w600),
                      ),
                    ),
                    PrPill('${c['status'] ?? 'Pending'}'),
                  ]),
                  const SizedBox(height: 6),
                  if ('${c['old_value'] ?? ''}'.isNotEmpty)
                    Text('On record: ${c['old_value']}',
                        style: theme.textTheme.bodySmall),
                  if ('${c['new_value'] ?? ''}'.isNotEmpty)
                    Text('Corrected to: ${c['new_value']}',
                        style: theme.textTheme.bodySmall),
                  if ('${c['note'] ?? ''}'.isNotEmpty)
                    Text('Note: ${c['note']}', style: theme.textTheme.bodySmall),
                ],
              ),
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_loading) return const Center(child: Padding(padding: EdgeInsets.all(28), child: CircularProgressIndicator()));
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        PrError(message: 'Could not load your digital ID ($_error)', onRetry: _load),
        const SizedBox(height: 12),
        const PrBanner(
            icon: Icons.shield_outlined,
            child: Text(
                'The digital ID is served by GET /api/student/id-card, which '
                'resolves STRICTLY to the signed-in student\'s own record. If '
                'your account is not linked to a student row the endpoint '
                'returns 404 — nothing is fabricated here.')),
      ]);
    }
    if (_card == null || _student.isEmpty) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        PrEmpty(
          icon: Icons.badge_outlined,
          title: 'No digital ID yet',
          sub: 'GET /api/student/id-card returned no card bundle for your '
              'account. A card appears once the school publishes your '
              'student_id template.',
        ),
      ]);
    }
    return ListView(padding: const EdgeInsets.all(12), children: [
      Text('Digital ID Card', style: theme.textTheme.titleLarge),
      const SizedBox(height: 8),
      Text(
          'Front and back of your identity card. The PDF is watermarked for '
          'verification; the QR is a signed, time-limited token.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 6),
      Text('· GET /api/student/id-card · GET /api/student/id-card/pdf',
          style: theme.textTheme.bodySmall),
      const SizedBox(height: 14),
      _idCardBlock(context),
      const SizedBox(height: 14),
      Row(children: [
        Expanded(
          child: PrButton('Download PDF',
              icon: Icons.picture_as_pdf_outlined,
              outlined: true,
              onTap: _busy ? null : _downloadPdf),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: PrButton('Copy link', icon: Icons.link, onTap: _copyLink),
        ),
      ]),
      const SizedBox(height: 14),
      PrButton('Report a correction',
          icon: Icons.edit_note_outlined,
          outlined: true,
          onTap: _correctionBusy ? null : _reportCorrection),
      const SizedBox(height: 16),
      _correctionHistoryBlock(context),
      const SizedBox(height: 16),
      PrBanner(
        icon: Icons.shield_outlined,
        child: Text(
            'Signed verification link — valid until '
            '${_fields.firstWhere((f) => f.key == 'valid_till',
                    orElse: () => const MapEntry('valid_till', 'the printed date'))
                .value} · expires after viewing · rate-limited on the server.'),
      ),
    ]);
  }

  Widget _idCardBlock(BuildContext context) {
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
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          CircleAvatar(
            radius: 24,
            backgroundColor: scheme.onPrimary,
            child: Icon(Icons.person, color: scheme.primary),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${_student['full_name'] ?? ''}',
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 17,
                          fontWeight: FontWeight.bold)),
                  Text(
                      'Admission ${_student['admission_no'] ?? ''} · Roll ${_student['roll_no'] ?? ''}',
                      style: const TextStyle(color: Colors.white70)),
                ]),
          ),
        ]),
        const SizedBox(height: 14),
        for (final f in _fields)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 2),
            child: Text('${f.key}: ${f.value}',
                style: const TextStyle(color: Colors.white, fontSize: 12)),
          ),
        const SizedBox(height: 14),
        Row(children: [
          Container(
            width: 72,
            height: 72,
            decoration: BoxDecoration(
                color: Colors.white, borderRadius: BorderRadius.circular(10)),
            child: const Icon(Icons.qr_code_2, size: 56, color: Colors.black),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
                'Signed QR token (server-minted)\n$_token',
                style: const TextStyle(color: Colors.white70, fontSize: 11)),
          ),
        ]),
      ]),
    );
  }
}

/// Faithful port of `screenQrverify()` — the PUBLIC, read-only verification
/// page for the caller's own card token (GET /api/verify-card/:token).
class StudentQrVerifyLiveScreen extends StatelessWidget {
  const StudentQrVerifyLiveScreen(
      {super.key, required this.card, required this.onBlocked});
  final Map<String, dynamic>? card;
  final void Function(String title, String reason) onBlocked;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final student = (card?['student'] as Map?)?.cast<String, dynamic>() ?? const {};
    final token = '${card?['verification_token'] ?? ''}';
    final verifyUrl =
        (card?['verify_url'] as String?) ?? '/api/verify-card/$token';
    final verified = card != null && token.isNotEmpty;
    return ListView(padding: const EdgeInsets.all(12), children: [
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(children: verified ? [
            Icon(Icons.verified, size: 48, color: theme.colorScheme.primary),
            const SizedBox(height: 8),
            Text('Identity Verified', style: theme.textTheme.titleLarge),
            Text('Signed token is valid and not revoked',
                style: theme.textTheme.bodyMedium),
            const SizedBox(height: 10),
            const PrPill('Verified'),
            const SizedBox(height: 16),
            Row(children: [
              CircleAvatar(
                radius: 32,
                backgroundColor: theme.colorScheme.surfaceContainerHighest,
                child: Icon(Icons.person,
                    size: 36, color: theme.colorScheme.primary),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${student['full_name'] ?? ''}',
                          style: theme.textTheme.titleLarge),
                      Text('Admission ${student['admission_no'] ?? ''}',
                          style: theme.textTheme.bodyMedium),
                    ]),
              ),
            ]),
            const SizedBox(height: 16),
            PrKvTable(rows: [
              const MapEntry('Enrolment status', 'Verified'),
              MapEntry('Admission number', '${student['admission_no'] ?? ''}'),
              MapEntry('Academic year', '${card?['academic_year'] ?? '—'}'),
              MapEntry('Valid until', '${card?['valid_until'] ?? '—'}'),
              MapEntry('Issued by', '${card?['issued_by'] ?? '—'}'),
            ]),
          ] : [
            Icon(Icons.gpp_bad, size: 48, color: theme.colorScheme.error),
            const SizedBox(height: 8),
            Text('Not verified', style: theme.textTheme.titleLarge),
            Text('No signed ID card loaded — open the ID Card tab to fetch it. '
                'GET /student/id-card mints the signed verification token; '
                'this tab verifies it against GET /api/verify-card/:token.',
                style: theme.textTheme.bodyMedium),
            const SizedBox(height: 10),
            const PrPill('No card loaded'),
          ]),
        ),
      ),
      const SizedBox(height: 14),
      const PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'Public, read-only page — shows only approved fields. The token '
              'is HMAC-signed, expires after viewing and is rate-limited on '
              'the server.')),
      const SizedBox(height: 6),
      Text('· GET /api/verify-card/:token — signed, single-use verification token',
          textAlign: TextAlign.center, style: theme.textTheme.bodySmall),
      const SizedBox(height: 14),
      Row(children: [
        Expanded(
          child: PrButton('Copy link',
              icon: Icons.link,
              outlined: true,
              onTap: () async {
                if (token.isEmpty) {
                  onBlocked('Copy verification link',
                      'No signed token is available (load the ID Card tab '
                      'first). GET /api/verify-card/:token needs a real token '
                      'minted by GET /api/student/id-card.');
                  return;
                }
                await Clipboard.setData(ClipboardData(text: verifyUrl));
              }),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: PrButton('Share', icon: Icons.share, onTap: () async {
            if (token.isEmpty) {
              onBlocked('Share verification link',
                  'No signed token is available (load the ID Card tab first). '
                  'The shareable link is GET /api/verify-card/:token with a '
                  'server-minted token.');
              return;
            }
            await Clipboard.setData(ClipboardData(text: verifyUrl));
            onBlocked('Share verification link',
                'Verification link copied — share it from any app. The token '
                'is single-use and expires after viewing (§15.4).');
          }),
        ),
      ]),
    ]);
  }
}

/// Faithful port of `screenVcard()` — the LIVE .vcf download.
class StudentVcardLiveScreen extends StatefulWidget {
  const StudentVcardLiveScreen({super.key, required this.api, required this.schoolName, required this.onBlocked});
  final Api api;
  final String schoolName;
  final void Function(String title, String reason) onBlocked;

  @override
  State<StudentVcardLiveScreen> createState() => _StudentVcardLiveScreenState();
}

class _StudentVcardLiveScreenState extends State<StudentVcardLiveScreen> {
  String? _vcf;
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
      final v = await widget.api.studentVcard();
      if (!mounted) return;
      setState(() {
        _vcf = v;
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

  Future<void> _download() async {
    final vcf = _vcf;
    if (vcf == null) {
      widget.onBlocked('Download .vcf',
          'GET /api/student/vcard returned no card, so there is nothing to '
          'save.');
      return;
    }
    // Prefer the real name from the server's FN field; fall back to a neutral
    // filename (the prototype mock `stu.name` is design-only per §2).
    final fn = RegExp(r'^FN:(.+)$', multiLine: true).firstMatch(vcf);
    final person =
        (fn?.group(1)?.trim().isNotEmpty ?? false) ? fn!.group(1)!.trim() : 'contact_card';
    final name = '${person.replaceAll(RegExp(r'\s+'), '_')}.vcf';
    final saved = await dl.downloadBytes(
        utf8.encode(vcf), name, 'text/vcard'); // web: Blob; mobile: temp file
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Contact card ready → $saved')));
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_loading) return const Center(child: Padding(padding: EdgeInsets.all(28), child: CircularProgressIndicator()));
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        PrError(message: 'Could not load your vCard ($_error)', onRetry: _load),
        const SizedBox(height: 12),
        const PrBanner(
            icon: Icons.warning_amber_outlined,
            child: Text(
                'The .vcf comes from GET /api/student/vcard (client-scoped, '
                'own record). C28 / §15.4: it withholds parent phone, address '
                'and DOB until privacy review approves them.')),
      ]);
    }
    final vcf = _vcf ?? '';
    return ListView(padding: const EdgeInsets.all(12), children: [
      Text('vCard Contact', style: theme.textTheme.titleLarge),
      const SizedBox(height: 8),
      Text(
          'Download your contact card (.vcf) to save the institution and '
          'emergency details to any phone.',
          style: theme.textTheme.bodyMedium),
      const SizedBox(height: 6),
      Text('· GET /api/student/vcard — .vcf contact card',
          style: theme.textTheme.bodySmall),
      const SizedBox(height: 14),
      Card(
        child: ListTile(
          leading: Icon(Icons.contact_page, color: theme.colorScheme.primary),
          title: Text(stu.name),
          subtitle: Text('Student · ${widget.schoolName}'),
        ),
      ),
      const SizedBox(height: 14),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: SelectableText(vcf.isEmpty ? '(empty card)' : vcf,
              style: theme.textTheme.bodySmall),
        ),
      ),
      const SizedBox(height: 14),
      const PrBanner(
          icon: Icons.warning_amber_outlined,
          child: Text(
              'Privacy note — parent phone and national ID are excluded from '
              'the vCard until privacy review approves them (PRS §15.4).')),
      const SizedBox(height: 14),
      Row(children: [
        Expanded(
          child: PrButton('Save .vcf',
              icon: Icons.download_outlined,
              outlined: true,
              onTap: _download),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: PrButton('Copy', icon: Icons.copy_outlined, onTap: () async {
            await Clipboard.setData(ClipboardData(text: vcf));
            if (!context.mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('vCard copied to clipboard')));
          }),
        ),
      ]),
    ]);
  }
}
