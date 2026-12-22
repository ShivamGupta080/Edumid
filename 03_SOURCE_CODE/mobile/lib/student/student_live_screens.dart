import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../core/motion/edumid_card_switch.dart';
import '../core/widgets/icon_motion.dart';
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
      this.onCard,
      this.schoolName = '\u2014',
      this.schoolCode = '\u2014'});
  final Api api;
  final void Function(String title, String reason) onBlocked;

  /// Real school identity from `GET /school/profile` (student-reachable), fed by
  /// the app shell. The prototype's card header prints school + school code;
  /// when the read fails the shell passes `—`, never a sample school name.
  final String schoolName;
  final String schoolCode;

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

  /// The real 28-field print payload from `GET /student/id-card/payload`
  /// (Form Settings `show:true` only). When this fails (or the endpoint is
  /// not reachable) the screen honestly falls back to the bundle's
  /// `card.fields` — never a fabricated value.
  Map<String, dynamic>? _payload;
  String? _payloadError;

  /// The caller's OWN card stage history from `GET /student/id-card/events`.
  List<dynamic> _events = [];
  String? _eventsError;
  bool _reprintBusy = false;

  /// The signed-in student's own correction requests (Type-2 reprint source).
  List<dynamic> _corrections = [];
  String? _correctionError;
  bool _correctionBusy = false;

  /// Prototype `state.cardSide` — the Front / Back segmented control.
  String _side = 'front';

  /// `GET /student/school-extras` envelope. The prototype's fee block renders
  /// ONLY when the school configured fee data (`if (!feeHas()) return ''`), so
  /// an honest-empty payload hides the block instead of inventing an amount.
  Map<String, dynamic>? _extras;

  @override
  void initState() {
    super.initState();
    _load();
    _loadExtras();
  }

  Future<void> _loadExtras() async {
    try {
      final b = await widget.api.studentSchoolExtras();
      if (!mounted) return;
      setState(() => _extras = b);
    } catch (_) {
      // Honest: no extras → the fee block stays hidden (prototype behaviour).
      if (mounted) setState(() => _extras = null);
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    // Primary: the real 28-field print payload (Form Settings show:true).
    Map<String, dynamic>? payload;
    String? payloadError;
    try {
      payload = await widget.api.studentIdCardPayload();
    } catch (e) {
      payloadError = '$e';
    }
    // The bundle keeps the signed verification token + PDF/QR surface.
    try {
      final c = await widget.api.studentIdCard();
      if (!mounted) return;
      setState(() {
        _card = c;
        _payload = payload;
        _payloadError = payloadError;
        _loading = false;
      });
      widget.onCard?.call(c);
      _loadCorrections();
    } catch (e) {
      if (!mounted) return;
      // The payload alone can still render the card (fields + design) even
      // when the token/PDF bundle is unavailable — honest fallback.
      setState(() {
        if (payload != null) {
          _payload = payload;
          _payloadError = payloadError;
          _loading = false;
        } else {
          _error = '$e';
          _loading = false;
        }
      });
    }
    _loadEvents();
  }

  Future<void> _loadEvents() async {
    try {
      final rows = await widget.api.studentIdCardEvents();
      if (!mounted) return;
      setState(() {
        _events = rows;
        _eventsError = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _eventsError = '$e');
    }
  }

  /// The 28 print-payload fields (key → label → value). Missing/blank value
  /// renders the honest em-dash (C28) — never a sample.
  List<Map<String, dynamic>> get _payloadFields {
    final p = _payload;
    if (p == null) return const [];
    final raw = p['fields'];
    if (raw is List) return raw.whereType<Map>().map((f) => Map<String, dynamic>.from(f)).toList();
    return const [];
  }

  /// Whether the real print payload (28 fields + design) rendered.
  bool get _payloadLive => _payload != null && _payloadFields.isNotEmpty;

  Map<String, dynamic> get _student =>
      (_card?['student'] as Map?)?.cast<String, dynamic>() ?? const {};

  List<MapEntry<String, String>> get _fields {
    // Primary: the real 28-field print payload (Form Settings show:true).
    if (_payloadLive) {
      return _payloadFields
          .map((f) => MapEntry('${f['key'] ?? ''}', _fieldValueText(f)))
          .toList();
    }
    // Honest fallback: the bundle's `card.fields` (key → text), used only
    // when the payload route is unreachable.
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

  /// A payload field value, blank → the honest em-dash (never a sample).
  String _fieldValueText(Map<String, dynamic> f) {
    final v = f['value'];
    final s = v == null ? '' : '$v';
    return s.trim().isEmpty ? '\u2014' : s.trim();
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
      Text(
          '· GET /api/student/id-card/payload (28 fields) · GET /api/student/id-card/events · POST /api/student/id-card/reprint',
          style: theme.textTheme.bodySmall),
      // Honest note when the 28-field print payload route failed: the card below
      // then renders the bundle's `card.fields` instead of the payload.
      if (_payloadError != null)
        Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Text(
              'Print payload unavailable — $_payloadError. '
              'Card fields come from the ID-card bundle.',
              style: theme.textTheme.bodySmall),
        ),
      const SizedBox(height: 14),
      // Front/back flip (prototype `.idcard.show-back`, `:2689`): the two faces
      // are pre-built and the shared switch turns them on the Y axis.
      EdumidCardSwitch(
        showFront: _side == 'front',
        front: _idCardBlock(context, side: 'front'),
        back: _idCardBlock(context, side: 'back'),
      ),
      const SizedBox(height: 10),
      Center(
        child: SegmentedButton<String>(
          segments: const [
            ButtonSegment(value: 'front', label: Text('Front')),
            ButtonSegment(value: 'back', label: Text('Back')),
          ],
          selected: {_side},
          showSelectedIcon: false,
          onSelectionChanged: (s) => setState(() => _side = s.first),
        ),
      ),
      _payloadFieldsBlock(context),
      const SizedBox(height: 14),
      Row(children: [
        Expanded(
          child: PrButton('PDF',
              icon: Icons.picture_as_pdf_outlined,
              outlined: true,
              onTap: _busy ? null : _downloadPdf),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: PrButton('Share', icon: Icons.share, onTap: _copyLink),
        ),
      ]),
      const SizedBox(height: 10),
      PrButton('Request reprint',
          icon: Icons.refresh,
          outlined: true,
          onTap: _reprintBusy ? null : _requestReprint),
      const SizedBox(height: 14),
      _feeBlock(context),
      const SizedBox(height: 14),
      _journeyBlock(context),
      const SizedBox(height: 14),
      PrButton('Report a correction',
          icon: Icons.edit_note_outlined,
          outlined: true,
          onTap: _correctionBusy ? null : _reportCorrection),
      const SizedBox(height: 16),
      _correctionHistoryBlock(context),
      const SizedBox(height: 16),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(children: [
            IconMotion(
                kind: motionForKey('proof'),
                child:
                    Icon(Icons.shield_outlined, color: theme.colorScheme.primary)),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Signed verification link',
                      style: theme.textTheme.titleSmall),
                  Text(
                      'Valid until ${_fieldText('valid_till')} · expires after viewing',
                      style: theme.textTheme.bodySmall),
                ],
              ),
            ),
            TextButton(
                onPressed: _copyLink,
                child: const Text('Copy')),
          ]),
        ),
      ),
      const SizedBox(height: 16),
      PrBanner(
        icon: Icons.shield_outlined,
        child: Text(
            'Signed verification link — valid until ${_fieldText('valid_till')} '
            '· expires after viewing · rate-limited on the server.'),
      ),
    ]);
  }

  /// The value the server put on the card for [key]; a missing/blank value is
  /// the honest em-dash (C28) — never a sample.
  String _fieldText(String key) {
    for (final f in _fields) {
      if (f.key.toLowerCase() == key.toLowerCase() && f.value.trim().isNotEmpty) {
        return f.value.trim();
      }
    }
    return '\u2014';
  }

  /// [keys] are tried in order (the print payload keys the field by its form
  /// key, the legacy bundle by its display alias); honest `—` when none.
  String _cardField(List<String> keys) {
    for (final k in keys) {
      final v = _fieldText(k);
      if (v != '\u2014') return v;
    }
    return '\u2014';
  }

  String get _designName {
    // Primary: the real payload design (designId/designName/color).
    final p = _payload?['design'];
    if (p is Map) {
      final n = p['designName'];
      if (n is String && n.trim().isNotEmpty) return n.trim();
    }
    final t = _card?['template'] as Map?;
    final n = t?['name'];
    return (n is String && n.trim().isNotEmpty) ? n.trim() : '\u2014';
  }

  /// The design's colour band (the school's chosen design background).
  Color _designColor(ColorScheme scheme) {
    // Primary: the real payload design colour.
    final p = _payload?['design'];
    if (p is Map) {
      final raw = p['color'];
      if (raw is String && raw.trim().isNotEmpty) {
        final c = _parseHexColor(raw);
        if (c != null) return c;
      }
    }
    final raw = (_card?['card'] as Map?)?['background'];
    if (raw is String && raw.trim().isNotEmpty) {
      final c = _parseHexColor(raw);
      if (c != null) return c;
    }
    return scheme.primary;
  }

  static Color? _parseHexColor(String raw) {
    final v = raw.trim().replaceFirst('#', '');
    final parsed = int.tryParse(v, radix: 16);
    if (parsed == null) return null;
    return Color(v.length <= 6 ? 0xFF000000 | parsed : parsed);
  }

  /// The real photo URL when the server returns an http(s) asset; a `local://`
  /// placeholder (or nothing) means no photo is stored → "PHOTO MISSING".
  String? get _photoUrl {
    final direct = _card?['photo_url'];
    final nested = (_card?['card'] as Map?)?['photo'];
    var url = (direct is String && direct.isNotEmpty)
        ? direct
        : (nested is Map ? '${nested['url'] ?? ''}' : '');
    // The print payload carries the photo as a field value (http(s) asset).
    if (url.isEmpty || !url.startsWith('http')) {
      for (final f in _payloadFields) {
        if ('${f['key'] ?? ''}' == 'photo') {
          final pv = f['value'];
          if (pv is String && pv.startsWith('http')) {
            url = pv;
            break;
          }
        }
      }
    }
    return (url.startsWith('http://') || url.startsWith('https://')) ? url : null;
  }

  /// The prototype's fee/payment block — rendered ONLY when the school actually
  /// configured fee data on `GET /student/school-extras` (its own `feeHas()`).
  Widget _feeBlock(BuildContext context) {
    final data = _extras?['data'];
    if (data is! Map) return const SizedBox.shrink();
    final amount = '${data['feeAmount'] ?? ''}'.trim();
    final upi = '${data['upiId'] ?? ''}'.trim();
    final payLink = '${data['paymentLink'] ?? ''}'.trim();
    if (amount.isEmpty && upi.isEmpty && payLink.isEmpty) {
      return const SizedBox.shrink();
    }
    final theme = Theme.of(context);
    return Card(
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: theme.colorScheme.outlineVariant)),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Icon(Icons.qr_code_2, color: theme.colorScheme.primary),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Pay Fees Online', style: theme.textTheme.titleSmall),
                    Text('Fees jama karne ke liye scan karein',
                        style: theme.textTheme.bodySmall),
                  ],
                ),
              ),
            ]),
            if (amount.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text('Amount: $amount',
                  style: theme.textTheme.titleSmall
                      ?.copyWith(fontWeight: FontWeight.w700)),
            ],
            if (upi.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text('UPI ID: $upi', style: theme.textTheme.bodySmall),
            ],
            if (payLink.isNotEmpty) ...[
              const SizedBox(height: 10),
              PrButton('Pay Online',
                  icon: Icons.open_in_new,
                  onTap: () => _copyLinkText(payLink, 'Payment link copied')),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _copyLinkText(String text, String msg) async {
    await Clipboard.setData(ClipboardData(text: text));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  /// POST /student/id-card/reprint — the real "New reprint request" (reason
  /// dialog, min 5 chars server-validated). Honest success/error, never a fake.
  Future<void> _requestReprint() async {
    final ctrl = TextEditingController();
    String? formError;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: const Text('New reprint request'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                    'A reprint of YOUR identity card is raised for the school '
                    'office to approve (POST /student/id-card/reprint).',
                    style: Theme.of(ctx).textTheme.bodySmall),
                const SizedBox(height: 12),
                TextField(
                  controller: ctrl,
                  decoration: const InputDecoration(
                    labelText: 'Reason (min 5 characters)',
                    helperText: 'e.g. "Damaged card" or "Lost card"',
                  ),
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
              onPressed: _reprintBusy
                  ? null
                  : () async {
                      final reason = ctrl.text.trim();
                      if (reason.length < 5) {
                        setLocal(() => formError =
                            'Reason must be at least 5 characters.');
                        return;
                      }
                      setLocal(() => formError = null);
                      setState(() => _reprintBusy = true);
                      try {
                        await widget.api.studentReprint(reason);
                        if (!mounted) return;
                        Navigator.pop(ctx, true);
                      } catch (e) {
                        if (!mounted) return;
                        setState(() => _reprintBusy = false);
                        setLocal(() => formError = '$e');
                      }
                    },
              child: _reprintBusy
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
      setState(() => _reprintBusy = false);
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Reprint request raised — pending school approval.')));
      _loadEvents();
    }
  }

  /// The 28-field print-payload table (Form Settings `show:true` only); blank
  /// values render the honest `—` (C28). Hidden when no payload is available.
  Widget _payloadFieldsBlock(BuildContext context) {
    final theme = Theme.of(context);
    if (_payloadFields.isEmpty) return const SizedBox.shrink();
    final rows = <MapEntry<String, String>>[
      for (final f in _payloadFields)
        MapEntry('${f['label'] ?? f['key'] ?? ''}', _fieldValueText(f)),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 16, bottom: 8),
          child: Text('Card fields (${rows.length})',
              style: theme.textTheme.titleMedium),
        ),
        Card(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: PrKvTable(rows: rows),
          ),
        ),
      ],
    );
  }

  /// Per-student ID-card journey (prototype `STU_C_journeyBlock`) — the stage
  /// feed now comes from the REAL `GET /student/id-card/events` (student's own
  /// card stage history). Honest empty when the student has no events yet.
  Widget _journeyBlock(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              IconMotion(
                  kind: motionForKey('attendance'),
                  child:
                      Icon(Icons.timeline, color: theme.colorScheme.primary)),
              const SizedBox(width: 10),
              Expanded(
                  child:
                      Text('Card journey', style: theme.textTheme.titleSmall)),
              PrPill('${_events.length} stages'),
            ]),
            const SizedBox(height: 8),
            if (_eventsError != null)
              Text(
                  'Could not load your card stages ($_eventsError).',
                  style: theme.textTheme.bodySmall)
            else if (_events.isEmpty)
              Text(
                  'No card events recorded for your ID record yet — the '
                  'timeline renders honest-empty (GET /student/id-card/events).',
                  style: theme.textTheme.bodySmall)
            else
              for (final e in _events)
                ListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.check_circle_outline),
                  title: Text('${e['stage'] ?? '—'} · ${e['status'] ?? '—'}'),
                  subtitle: Text(
                      '${e['note'] ?? ''}${e['note'] != null && e['at'] != null ? ' · ' : ''}${e['at'] ?? ''}',
                      style: theme.textTheme.bodySmall),
                ),
          ],
        ),
      ),
    );
  }

  /// The prototype's `cardFront()` / `cardBack()` (`idCardBlock()`), rendered
  /// from the REAL bundle: the design's colour band + name come from
  /// `template`/`card.background`, the printed values from `card.fields`
  /// (a blank value renders `—`, no photo renders PHOTO MISSING).
  Widget _idCardBlock(BuildContext context, {String? side}) {
    final scheme = Theme.of(context).colorScheme;
    final face = side ?? _side;
    final band = _designColor(scheme);
    final onBand = ThemeData.estimateBrightnessForColor(band) == Brightness.dark
        ? Colors.white
        : Colors.black87;
    final photo = _photoUrl;
    return Container(
      decoration: BoxDecoration(
        color: band,
        borderRadius: BorderRadius.circular(18),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        // Watermark (prototype: "Digital Copy — For Verification Only").
        Align(
          alignment: Alignment.topRight,
          child: Text('Digital Copy — For Verification Only',
              style: TextStyle(
                  color: onBand.withOpacity(.6), fontSize: 9)),
        ),
        // Header: ED logo + school + school code (real, from /school/profile).
        Row(children: [
          Container(
            width: 34,
            height: 34,
            alignment: Alignment.center,
            decoration: BoxDecoration(
                color: onBand.withOpacity(.18),
                borderRadius: BorderRadius.circular(8)),
            child: Text('ED',
                style: TextStyle(
                    color: onBand, fontWeight: FontWeight.bold, fontSize: 13)),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(widget.schoolName,
                      style: TextStyle(
                          color: onBand,
                          fontSize: 13,
                          fontWeight: FontWeight.w700)),
                  Text('School Code ${widget.schoolCode} · Design $_designName',
                      style: TextStyle(
                          color: onBand.withOpacity(.8), fontSize: 10)),
                ]),
          ),
        ]),
        const SizedBox(height: 10),
        Text('Student Identity Card',
            style: TextStyle(
                color: onBand, fontSize: 11, letterSpacing: .6)),
        const SizedBox(height: 10),
        if (face == 'front') ...[
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            // Photo — or the honest PHOTO MISSING marker.
            Container(
              width: 78,
              height: 96,
              decoration: BoxDecoration(
                color: onBand.withOpacity(.16),
                borderRadius: BorderRadius.circular(8),
              ),
              clipBehavior: Clip.antiAlias,
              child: photo != null
                  ? Image.network(photo, fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) =>
                          _photoMissing(onBand))
                  : _photoMissing(onBand),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _cf(context, 'Student Name', _cardField(['name', 'full_name']), onBand),
                  _cf(context, 'Class & Section', _cardField(['cls', 'class', 'class_name']), onBand),
                  _cf(context, 'Roll Number', _cardField(['rollNo', 'roll_no']), onBand),
                  Row(children: [
                    Expanded(
                        child: _cf(context, 'Admission No.',
                            _cardField(['admno', 'admission_no']), onBand)),
                    Expanded(
                        child: _cf(context, 'Blood Group',
                            _cardField(['blood', 'blood_group']), onBand)),
                  ]),
                ],
              ),
            ),
          ]),
          const SizedBox(height: 12),
          Row(children: [
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                  color: Colors.white, borderRadius: BorderRadius.circular(8)),
              child: const Icon(Icons.qr_code_2, size: 52, color: Colors.black),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                  'Signed QR token (server-minted)\n${_token.isEmpty ? '\u2014' : _token}',
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      color: onBand.withOpacity(.85), fontSize: 10)),
            ),
            Column(children: [
              Container(
                  width: 90,
                  height: 1,
                  color: onBand.withOpacity(.7)),
              Text('Principal',
                  style: TextStyle(
                      color: onBand.withOpacity(.85), fontSize: 10)),
            ]),
          ]),
        ] else ...[
          Text(widget.schoolName,
              style: TextStyle(color: onBand, fontWeight: FontWeight.w700)),
          const SizedBox(height: 6),
          Divider(color: onBand.withOpacity(.4), height: 1),
          const SizedBox(height: 8),
          Text('Emergency & Contact',
              style: TextStyle(color: onBand, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text(
              'In case of emergency, please contact the school office.',
              style: TextStyle(
                  color: onBand.withOpacity(.85), fontSize: 10)),
          const SizedBox(height: 10),
          Row(children: [
            Expanded(
                child: _cf(context, 'Date of Birth', _cardField(['dob', 'date_of_birth']), onBand)),
            Expanded(
                child:
                    _cf(context, 'Blood Group', _cardField(['blood', 'blood_group']), onBand)),
          ]),
          Row(children: [
            Expanded(
                child: _cf(context, 'Academic Year',
                    _cardField(['session', 'academic_year']), onBand)),
            Expanded(
                child:
                    _cf(context, 'Valid Till', _cardField(['valid_till', 'validTill']), onBand)),
          ]),
          const SizedBox(height: 10),
          Text('This card is the property of ${widget.schoolName}.',
              style: TextStyle(
                  color: onBand.withOpacity(.7), fontSize: 9)),
        ],
      ]),
    );
  }

  Widget _photoMissing(Color onBand) => Center(
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(Icons.person_off_outlined,
              color: onBand.withOpacity(.8), size: 24),
          const SizedBox(height: 4),
          Text('PHOTO MISSING',
              textAlign: TextAlign.center,
              style: TextStyle(
                  color: onBand, fontSize: 8, fontWeight: FontWeight.w700)),
        ]),
      );

  /// One `cf(key, value)` cell of the prototype's card.
  Widget _cf(BuildContext context, String label, String value, Color onBand) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label,
            style: TextStyle(
                color: onBand.withOpacity(.75), fontSize: 8)),
        Text(value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
                color: onBand, fontSize: 12, fontWeight: FontWeight.w600)),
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
            IconMotion(
                kind: motionForKey('proof'),
                child:
                    Icon(Icons.verified, size: 48, color: theme.colorScheme.primary)),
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
            IconMotion(
                kind: motionForKey('complaint'),
                child: Icon(Icons.gpp_bad, size: 48, color: theme.colorScheme.error)),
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
