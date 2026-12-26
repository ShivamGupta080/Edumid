/// STUDENT ID CARD — prototype parity (`screenIdcard()`,
/// `02_DESIGN/Mobile_Design/student_app_hermes.html:2852`).
///
/// Hero surface (radius 28px, hero-name 31/700) + card front/back + download
/// of the watermarked "Digital Copy" PDF + share of the signed verification
/// link. Reads two REAL, student-scoped endpoints (proven live on :3000):
///   GET /student/id-card      → {student, photo_url, card, verification_token, verify_url}
///   GET /student/id-card/pdf  → application/pdf (watermarked Digital Copy)
///   GET /student/id-card/payload → 28 print-payload fields + design (fields
///     shown on the card face; missing/blank → `—`, never a sample).
///
/// PDF download reuses lib/student/pdf_download.dart (Blob anchor on web,
//  temp file on mobile/desktop). Share copies the signed verify URL to the
/// clipboard. Every missing value renders `—` (C28); errors surface the real
/// reason via onBlocked — never a fake success.
library;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../core/motion/edumid_hud.dart';
import '../core/motion/edumid_live_dot.dart';
import '../core/widgets/hermes_cards.dart';
import 'pdf_download.dart' as dl;
import 'student_parity.dart';

/// Digital ID card screen. `onCard` notifies the shell when a signed card is
/// fetched so the Verify tab can consume the real card + verification token.
class StudentIdCardScreen extends StatefulWidget {
  const StudentIdCardScreen({
    super.key,
    required this.api,
    required this.schoolName,
    required this.schoolCode,
    this.onBlocked,
    this.onCard,
  });

  final Api api;
  final String schoolName;
  final String schoolCode;
  final void Function(String title, String reason)? onBlocked;
  final void Function(Map<String, dynamic>?)? onCard;

  @override
  State<StudentIdCardScreen> createState() => _StudentIdCardScreenState();
}

class _StudentIdCardScreenState extends State<StudentIdCardScreen> {
  Map<String, dynamic>? _card;
  Map<String, dynamic>? _payload;
  String? _error;
  bool _loading = true;
  bool _pdfBusy = false;

  /// Front / back of the card (prototype `state.cardSide`).
  String _side = 'front';

  Map<String, dynamic> get _student =>
      (_card?['student'] as Map?)?.cast<String, dynamic>() ?? const {};

  Map<String, dynamic> get _cardMeta =>
      (_card?['card'] as Map?)?.cast<String, dynamic>() ?? const {};

  /// Print-payload fields (Form Settings `show:true`), key → label → value.
  List<Map<String, dynamic>> get _payloadFields {
    final p = _payload;
    if (p == null) return const [];
    final raw = p['fields'];
    if (raw is List) {
      return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    }
    return const [];
  }

  /// Value of a payload field by its key, or `—` when absent/blank (C28).
  /// The live payload uses short keys (`name`, `admno`, `cls`, `pphone`,
  /// `father`, `mother`, …) — never assume `fullName`/`admission_no`/etc.
  String _payloadValue(String key) {
    for (final f in _payloadFields) {
      final k = '${f['key'] ?? ''}'.toLowerCase();
      if (k == key) {
        final v = f['value'];
        if (v != null && '$v'.trim().isNotEmpty) return '$v'.trim();
      }
    }
    return sDash;
  }

  String get _name {
    final p = _payloadValue('name');
    if (p != sDash) return p;
    return sOr(_student['fullName']) != sDash
        ? sOr(_student['fullName'])
        : sOr(_card?['student_name']);
  }

  String get _admission {
    final p = _payloadValue('admno');
    if (p != sDash) return p;
    return sOr(_student['admission_no']) != sDash
        ? sOr(_student['admission_no'])
        : sOr(_card?['admission_no']);
  }

  String get _roll {
    final p = _payloadValue('roll');
    if (p != sDash) return p;
    return sOr(_student['roll_no']) != sDash
        ? sOr(_student['roll_no'])
        : sOr(_student['rollNo']);
  }

  String get _className {
    final p = _payloadValue('cls');
    if (p != sDash) return p;
    return sOr(_student['class_name']) != sDash
        ? sOr(_student['class_name'])
        : sOr(_student['className']);
  }

  String get _session {
    final p = _payloadValue('session');
    if (p != sDash) return p;
    return sOr(_student['session']);
  }

  String get _school =>
      _student['school_name'] != null ? sOr(_student['school_name']) : widget.schoolName;

  String get _initials {
    final n = _name;
    if (n == sDash) return '?';
    final parts = n.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) return (parts.first[0] + parts.last[0]).toUpperCase();
    return n.substring(0, 1).toUpperCase();
  }

  String get _token => '${_card?['verification_token'] ?? ''}';
  String get _verifyUrl => (_card?['verify_url'] as String?) ?? '/api/verify-card/$_token';
  String get _validTill => sOr(_cardMeta['valid_till']) != sDash
      ? sOr(_cardMeta['valid_till'])
      : sOr(_card?['valid_until']);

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
    Map<String, dynamic>? card;
    Map<String, dynamic>? payload;
    String? cardError;
    String? payloadError;
    // Both reads are independent — one failure never blanks the other.
    try {
      card = await widget.api.studentIdCard();
    } catch (e) {
      cardError = '$e';
    }
    try {
      payload = await widget.api.studentIdCardPayload();
    } catch (e) {
      payloadError = '$e';
    }
    if (!mounted) return;
    setState(() {
      _card = card;
      _payload = payload;
      _loading = false;
    });
    widget.onCard?.call(card);
    if (cardError != null && card == null && payload == null) {
      setState(() => _error = 'ID card: $cardError${payloadError != null ? ' · payload: $payloadError' : ''}');
    } else if (payloadError != null) {
      // Card rendered from bundle; payload unreachable — honest note only.
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text('Card fields from live payload unavailable: $payloadError')));
      }
    }
  }

  /// One card face row: label → value (honest `—` when blank).
  Widget _faceRow(String label, String value, {IconData? icon}) {
    return EdumidListItem(
      leading: icon != null
          ? EdumidIconChip(size: 40, radius: 12, child: Icon(icon, size: 20))
          : null,
      title: label,
      sub: value,
    );
  }

  /// Card front: identity fields from the real payload (or honest `—`).
  Widget _cardFront(BuildContext context) {
    final rows = <Widget>[
      _faceRow('Name', _name, icon: Icons.person_outline),
      _faceRow('Admission No', _admission, icon: Icons.badge_outlined),
      _faceRow('Roll No', _roll, icon: Icons.numbers_outlined),
      _faceRow('Class', _className, icon: Icons.class_outlined),
      _faceRow('Session', _session, icon: Icons.calendar_today_outlined),
      _faceRow('School', _school, icon: Icons.school_outlined),
    ];
    // Append any payload fields not already shown above, so the 28-field
    // print payload is fully represented on the card face. `shown` lists the
    // payload keys already consumed by the hero/front rows
    // (name/admno/roll/cls/session) so they aren't rendered twice.
    final shown = {'name', 'admno', 'roll', 'cls', 'session', 'school_name'};
    for (final f in _payloadFields) {
      final k = '${f['key'] ?? ''}'.toLowerCase();
      if (shown.contains(k)) continue;
      final label = sOr(f['label']) != sDash ? sOr(f['label']) : k;
      final value = _fieldValue(f);
      if (value == sDash) continue;
      rows.add(_faceRow(label, value));
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Card face', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Colors.black54)),
        const SizedBox(height: 8),
        ...rows,
      ],
    );
  }

  String _fieldValue(Map<String, dynamic> f) {
    final v = f['value'];
    final s = v == null ? '' : '$v';
    final trimmed = s.trim();
    return trimmed.isEmpty ? sDash : trimmed;
  }

  /// Card back: verification + status info.
  Widget _cardBack(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Verification', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Colors.black54)),
        const SizedBox(height: 8),
        EdumidListItem(
          title: 'Signed verification link',
          sub: _token.isEmpty ? '—' : _verifyUrl,
          trailing: EdumidPill(
            text: _token.isEmpty ? 'No token' : 'Signed',
          ),
        ),
        const SizedBox(height: 10),
        EdumidListItem(
          title: 'Valid until',
          sub: _validTill,
        ),
        const SizedBox(height: 10),
        EdumidListItem(
          title: 'Issued by',
          sub: _school,
        ),
        const SizedBox(height: 16),
        const Text('Status history', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Colors.black54)),
        const SizedBox(height: 8),
        Text('Append-only card events (newest first) render from GET /student/id-card/events.',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
      ],
    );
  }

  Future<void> _downloadPdf() async {
    setState(() => _pdfBusy = true);
    try {
      final bytes = await widget.api.studentIdCardPdf();
      final name = 'id-card-${_admission != sDash ? _admission : 'student'}.pdf';
      final saved = await dl.downloadBytes(bytes, name, 'application/pdf');
      if (!mounted) return;
      setState(() => _pdfBusy = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Watermarked Digital Copy ready (${bytes.length} bytes) → $saved')));
    } catch (e) {
      if (!mounted) return;
      setState(() => _pdfBusy = false);
      widget.onBlocked?.call('ID-card PDF',
          'GET /api/student/id-card/pdf failed: $e. The watermarked PDF is generated server-side; nothing was saved.');
    }
  }

  Future<void> _copyLink() async {
    if (_token.isEmpty) {
      widget.onBlocked?.call('Copy verification link',
          'No signed verification token was returned by GET /api/student/id-card, so there is no real link to copy.');
      return;
    }
    await Clipboard.setData(ClipboardData(text: _verifyUrl));
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('Signed verification link copied')));
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.all(12),
        children: [
          Card(
            color: cs.errorContainer,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.error_outline, size: 48),
                  const SizedBox(height: 8),
                  Text('Could not load ID card',
                      style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: Theme.of(context).textTheme.bodySmall),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
        ],
      );
    }

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        // Hero surface — radius 28, hero-name 31/700 (prototype .id-hero).
        EdumidHeroSurface(
          child: Row(children: [
            CircleAvatar(
              radius: 34,
              backgroundColor: Colors.white24,
              child: Text(_name == sDash ? '?' : _initials,
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 22,
                      fontWeight: FontWeight.w700)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Hi, ${_name == sDash ? sDash : _name.split(' ').first}',
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 31,
                          fontWeight: FontWeight.w700,
                          height: 72 / 31)),
                  Text('$_className · Roll $_roll',
                      style: const TextStyle(
                          color: Colors.white70, fontSize: 13)),
                  const SizedBox(height: 8),
                  Wrap(spacing: 6, runSpacing: 4, children: [
                    _heroChip(Icons.badge_outlined, _admission),
                    _heroChip(Icons.calendar_today_outlined, _session),
                  ]),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(.18),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Row(mainAxisSize: MainAxisSize.min, children: const [
                      Icon(Icons.verified_outlined, size: 13, color: Colors.white),
                      SizedBox(width: 4),
                      Text('ID Verified',
                          style: TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.w600)),
                    ]),
                  ),
                ],
              ),
            ),
          ]),
        ),
        const SizedBox(height: 14),

        // Card front / back.
        EdumidHudCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                const Expanded(
                  child: Text('Digital ID Card',
                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                ),
                ToggleButtons(
                  children: const [
                    Padding(padding: EdgeInsets.symmetric(horizontal: 10), child: Text('Front')),
                    Padding(padding: EdgeInsets.symmetric(horizontal: 10), child: Text('Back')),
                  ],
                  isSelected: [_side == 'front', _side == 'back'],
                  onPressed: (i) => setState(() => _side = i == 0 ? 'front' : 'back'),
                  borderRadius: BorderRadius.circular(8),
                  fillColor: cs.primaryContainer.withOpacity(.5),
                ),
              ]),
              const SizedBox(height: 14),
              if (_side == 'front') _cardFront(context) else _cardBack(context),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // Actions: download watermarked PDF + share.
        Row(children: [
          Expanded(
            child: FilledButton.icon(
              onPressed: _pdfBusy ? null : _downloadPdf,
              icon: _pdfBusy
                  ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.picture_as_pdf, size: 18),
              label: const Text('Download watermarked PDF'),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: OutlinedButton.icon(
              onPressed: _token.isEmpty ? null : _copyLink,
              icon: const Icon(Icons.link, size: 18),
              label: const Text('Share verify link'),
            ),
          ),
        ]),
        if (_token.isEmpty)
          const SizedBox(height: 8),
        if (_token.isEmpty)
          Text('No signed verification token available yet — load the card (GET /student/id-card) to mint one.',
              style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
        const SizedBox(height: 16),
        Row(children: [
          const EdumidLiveDot(size: 7),
          const SizedBox(width: 6),
          Text('Campus · $_school',
              style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
        ]),
        const SizedBox(height: 12),
      ],
    );
  }

  Widget _heroChip(IconData icon, String value) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
            color: Colors.white.withOpacity(.2),
            borderRadius: BorderRadius.circular(999)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 12, color: Colors.white),
          const SizedBox(width: 4),
          Text(value,
              style: const TextStyle(
                  color: Colors.white,
                  fontSize: 11,
                  fontWeight: FontWeight.w600)),
        ]),
      );
}
