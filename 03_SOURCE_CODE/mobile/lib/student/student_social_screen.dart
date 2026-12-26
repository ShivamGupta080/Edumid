/// STUDENT SOCIAL / RECOGNITION — prototype parity (`STU_screenSocial()`,
/// `02_DESIGN/Mobile_Design/student_app_hermes.html:3673`).
///
/// Achievement-count stat-card + recognition quick-cards. Reads the REAL
/// student-scoped endpoint (honest-empty until a social-cards table exists):
///   GET /student/social-cards → {data:[cards], meta:{socShares, socReach}}
///
/// The KPI row renders real-or-honest-empty values (`—` when the backend has
/// no social-cards table). Cards carry only name + role + achievement (C28
/// privacy); a local share-consent switch gates the share actions — nothing is
/// published and no sample data is ever shown.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../core/motion/edumid_hud.dart';
import '../core/motion/edumid_live_dot.dart';
import '../core/widgets/hermes_cards.dart';
import 'student_parity.dart';

/// Recognition / social screen.
class StudentSocialScreen extends StatefulWidget {
  const StudentSocialScreen({
    super.key,
    required this.api,
    required this.schoolName,
    this.onBlocked,
  });

  final Api api;
  final String schoolName;
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentSocialScreen> createState() => _StudentSocialScreenState();
}

class _StudentSocialScreenState extends State<StudentSocialScreen> {
  List<Map<String, dynamic>> _cards = const [];
  int _shares = 0;
  int _reach = 0;
  String? _error;
  bool _loading = true;

  /// Local share consent (UI only — not persisted; no social endpoint exists).
  bool _consent = false;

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
        final d = b['data'];
        _cards = d is List
            ? d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
            : const [];
        final m = (b['meta'] as Map?)?.cast<String, dynamic>() ?? const {};
        _shares = _n(m['shares']);
        _reach = _n(m['reach']);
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

  static int _n(Object? v) {
    if (v == null) return 0;
    if (v is num) return v.round();
    return int.tryParse('$v') ?? 0;
  }

  String _titleOf(Map<String, dynamic> c) => sOr(c['title']) != sDash
      ? sOr(c['title'])
      : sOr(c['achievement']) != sDash ? sOr(c['achievement']) : 'Recognition';
  String _subOf(Map<String, dynamic> c) => sOr(c['sub']) != sDash
      ? sOr(c['sub'])
      : sOr(c['note']);

  Widget _kpi(String value, String label) => EdumidKpiTile(
        value: value,
        label: label,
      );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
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

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(children: [
          Expanded(
            child: Text('Recognition', style: theme.textTheme.titleLarge),
          ),
          EdumidPill(text: _cards.isEmpty ? '—' : 'Shareable'),
        ]),
        const SizedBox(height: 10),
        Text('Celebrate your own achievements and share them — every card carries '
            'the EdumID watermark, @edumid and a QR back to ${widget.schoolName}.',
            style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
        const SizedBox(height: 14),

        // KPI row: Shares · Est. reach · My achievements (real or honest `—`).
        Row(
          children: [
            Expanded(child: _kpi('$_shares', 'Shares')),
            const SizedBox(width: 10),
            Expanded(child: _kpi('$_reach', 'Est. reach')),
            const SizedBox(width: 10),
            Expanded(child: _kpi('${_cards.length}', 'My achievements')),
          ],
        ),
        const SizedBox(height: 14),

        // C28 privacy note.
        EdumidHudCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                const Icon(Icons.lock_outline, size: 16, color: Colors.black54),
                const SizedBox(width: 8),
                const Text('C28 privacy',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Colors.black87)),
              ]),
              const SizedBox(height: 6),
              Text('Cards carry only a name, role and achievement. National ID, '
                  'income, fee, contact and Aadhaar fields are never included. '
                  'Consent is required before any share.',
                  style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Share consent (local UI toggle — no endpoint to persist to).
        EdumidHudCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Share consent',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Colors.black87)),
              const SizedBox(height: 8),
              Row(children: [
                Text('I agree to publish these recognition cards '
                    '(name + role + achievement only).',
                    style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant)),
                const Spacer(),
                Switch(
                  value: _consent,
                  onChanged: (v) => setState(() => _consent = v),
                  activeColor: cs.primary,
                ),
              ]),
              if (!_consent)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text('Consent is off — turn it on before sharing a card.',
                      style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // My recognition cards.
        StudentSectionHead(
          title: 'My recognition cards',
          trailing: Text('${_cards.length}',
              style: const TextStyle(fontSize: 12, color: Colors.black54)),
        ),
        const SizedBox(height: 8),
        EdumidHudCard(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
          child: _cards.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    child: Text('No recognition cards yet.',
                        style: TextStyle(fontSize: 13, color: Colors.black54)),
                  ),
                )
              : Column(
                  children: [
                    for (final c in _cards)
                      EdumidListItem(
                        leading: EdumidIconChip(
                          size: 40,
                          radius: 12,
                          child: Text(_emojiOf(c),
                              style: const TextStyle(fontSize: 20)),
                        ),
                        title: _titleOf(c),
                        sub: '${_nameOfStudent()} · ${_subOf(c)}',
                        trailing: Icon(Icons.share_outlined,
                            size: 18, color: cs.onSurfaceVariant.withOpacity(.7)),
                        onTap: _consent
                            ? () {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text(
                                        'Share gated — Instagram publish requires real share integration (not yet exposed).'),
                                  ),
                                );
                              }
                            : null,
                      ),
                  ],
                ),
        ),
        if (!_consent && _cards.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text('Turn on Share consent above to share cards.',
                style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
          ),
        const SizedBox(height: 16),
        Row(children: [
          const EdumidLiveDot(size: 7),
          const SizedBox(width: 6),
          Text('Campus · ${widget.schoolName}',
              style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
        ]),
        const SizedBox(height: 12),
      ],
    );
  }

  String _emojiOf(Map<String, dynamic> c) {
    final e = sOr(c['emoji']);
    return e == sDash ? '🏅' : e;
  }

  String _nameOfStudent() {
    // Honest: a real name comes only from the card payload / profile. The
    // social-cards response carries no PII beyond name+role+achievement (C28).
    return sDash;
  }
}
