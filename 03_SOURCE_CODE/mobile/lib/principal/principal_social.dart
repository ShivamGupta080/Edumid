import 'package:flutter/material.dart';

import '../api.dart';
import '../hm_animations.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// SOCIAL (C2 · E.2, row 28): Recognition cluster — the prototype's
/// `PR_screenSocial()` layout (header + consent chip, KPI strip, C28 privacy
/// note, share-consent gate, recognition-card list).
///
/// LIVE (principal BW1): `GET /school/recognition`. The prototype's 8 cards were
/// `static const` mock data (`PR_SOCIAL_CARDS`); today the route answers an
/// explicit honest-empty — `{data:[], meta:{available:false,
/// reason:'recognition_not_tracked', note, campuses}}` — because EdumID has no
/// recognition/achievement table or write source yet. The screen is now WIRED to
/// that route: it shows the server's own reason (not a hard-coded claim), renders
/// real rows the moment the route starts returning them, and never invents a card,
/// a share count or an estimated reach.
class SocialScreen extends StatefulWidget {
  const SocialScreen({super.key, required this.api, required this.onBack});
  final Api api;
  final VoidCallback onBack;

  @override
  State<SocialScreen> createState() => _SocialScreenState();
}

class _SocialScreenState extends State<SocialScreen> {
  bool _consent = false;
  List<Map<String, dynamic>> _cards = const [];
  Map<String, dynamic> _meta = const {};
  bool _loading = true;
  String? _error;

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
      final env = await widget.api.schoolRecognition();
      final data = env['data'];
      final meta = env['meta'];
      if (!mounted) return;
      setState(() {
        _cards = [
          for (final r in (data is List ? data : const []))
            if (r is Map) Map<String, dynamic>.from(r),
        ];
        _meta = (meta is Map)
            ? Map<String, dynamic>.from(meta)
            : const <String, dynamic>{};
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load the recognition feed (GET /school/recognition). '
            'Server said: ${e.toString().replaceFirst('Exception: ', '')}';
      });
    }
  }

  bool get _available => _meta['available'] == true && _cards.isNotEmpty;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Recognition',
            trailing: StatusChip(_consent ? 'Shareable' : 'Consent needed',
                dot: _consent)),
        Text(
          'Celebrate campus, academic and community milestones and share them to Instagram — every card carries the EdumID watermark, @edumid and a QR back to the school.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 12),
        _kpiRow(context),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.lock_outline,
          child: Text(
            'C28 privacy: cards carry only a name, role and achievement. National ID, income, fee, contact and vendor-margin fields are never included. Consent is required before any share.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
        const SizedBox(height: 12),
        SectionCard(
          flat: true,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Share consent',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600)),
                      Text(
                        'I agree to publish these recognition cards (name + role + achievement only).',
                        style: TextStyle(
                            fontSize: M3Type.small, color: cs.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                Switch(
                  value: _consent,
                  onChanged: (v) => setState(() => _consent = v),
                ),
              ],
            ),
          ],
        ).hmRise(0),
        const SizedBox(height: 18),
        SectionHead('Recognition cards',
            trailing: StatusChip(
                _loading ? '…' : '${_cards.length}', dot: _available)),
        if (_loading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_error != null)
          PrError(message: _error!, onRetry: _load)
        else if (_cards.isEmpty)
          PrEmpty(
            icon: Icons.emoji_events_outlined,
            title: 'No recognition cards yet',
            sub: _meta['note'] != null
                ? '${_meta['note']}'
                : 'GET /school/recognition returned 0 cards for this campus. '
                    'Cards appear here the moment the school records one — nothing '
                    'is invented.',
            action: PrButton('Refresh',
                icon: Icons.refresh, outlined: true, small: true, onTap: _load),
          )
        else
          for (final (i, c) in _cards.indexed) _card(cs, c).hmRise(i),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
            _available
                ? 'Feed: GET /school/recognition (live). Sharing still needs the '
                    'share-log route before a card can be published.'
                : 'Feed: GET /school/recognition answers available:false'
                    '${_meta['reason'] == null ? '' : ' (reason: ${_meta['reason']})'}. '
                    'No recognition/achievement table or write source exists in EdumID '
                    'yet, so there is nothing real to show and no share is counted.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
      ],
    ).hmScreen();
  }

  Widget _card(ColorScheme cs, Map<String, dynamic> c) {
    final title = '${c['title'] ?? c['achievement'] ?? '—'}';
    final who = '${c['studentName'] ?? c['who'] ?? c['name'] ?? '—'}';
    final role = '${c['role'] ?? c['className'] ?? ''}'.trim();
    final date = '${c['date'] ?? c['createdAt'] ?? ''}'.trim();
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: cs.primaryContainer,
            ),
            child: Icon(Icons.emoji_events, size: 20, color: cs.onPrimaryContainer),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                const SizedBox(height: 2),
                Text('$who${role.isEmpty ? '' : ' · $role'}'
                    '${date.isEmpty ? '' : ' · $date'}',
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _kpiRow(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    Widget kpi(String v, String l) => Expanded(
          child: Column(
            children: [
              Text(v,
                  style: TextStyle(
                      fontSize: M3Type.kpiNumber,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
              Text(l,
                  style: TextStyle(
                      fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ],
          ),
        );
    return Row(
      children: [
        // No share log route exists → `—`, never an invented count.
        kpi('—', 'Shares'),
        kpi('—', 'Est. reach'),
        kpi(_loading ? '…' : '${_cards.length}', 'Recognition cards'),
      ],
    );
  }
}
