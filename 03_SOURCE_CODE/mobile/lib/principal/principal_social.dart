import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// SOCIAL (C2 · E.2): Recognition cluster — the prototype's `PR_screenSocial()`
/// layout (header + consent chip, KPI strip, C28 privacy note, share-consent
/// gate, recognition-card list).
///
/// HONEST STATE (principal wave-3): the prototype's 8 recognition cards were
/// `static const` sample data (`PR_SOCIAL_CARDS` mock) and there is NO backend
/// read behind them — no recognition / achievement / share-log route exists in
/// the backend (grep `recognition|achievement|share` in the controllers: 0
/// hits), and `GET /school/notices` returns announcements, not achievements.
/// So the fabricated cards, the fabricated Shares/Est.-reach numbers and the
/// Instagram share sheet are REMOVED: the prototype layout is kept with `—`
/// KPIs and an explicit "not tracked yet" empty state naming the missing
/// endpoint. The consent gate stays (it is a real local preference and the
/// C28 privacy rule still applies once cards exist).
class SocialScreen extends StatefulWidget {
  const SocialScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  @override
  State<SocialScreen> createState() => _SocialScreenState();
}

class _SocialScreenState extends State<SocialScreen> {
  bool _consent = false;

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
        ),
        const SizedBox(height: 18),
        SectionHead('Recognition cards', trailing: StatusChip('0', dot: true)),
        const PrEmpty(
          icon: Icons.emoji_events_outlined,
          title: 'Recognition not tracked yet',
          sub: 'No recognition or achievement read exists in the backend, so no '
              'cards can be shown — and none are invented here.',
        ),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
            'Missing endpoint: a school-scoped recognition read (e.g. '
            '`GET /school/recognition` returning title · who · achievement · '
            'date) plus a share log before this screen can show or count shares.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
      ],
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
        kpi('—', 'Shares'),
        kpi('—', 'Est. reach'),
        kpi('0', 'Recognition cards'),
      ],
    );
  }
}
