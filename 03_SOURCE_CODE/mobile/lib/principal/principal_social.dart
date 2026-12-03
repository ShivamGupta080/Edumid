import 'package:flutter/material.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_qrcode.dart';
import 'principal_widgets.dart';

/// SOCIAL (C2 · E.2): Recognition cluster — a faithful port of the prototype's
/// `PR_screenSocial()` / `PR_dlgShare()`: KPI strip, C28 privacy note, share
/// consent gate, recognition cards, and a 9:16 Instagram-story share card with
/// Story / Feed / Reel actions. Sharing is consent-gated (name + role +
/// achievement only — never national ID, income, fee, contact or vendor data).
class SocialScreen extends StatefulWidget {
  const SocialScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  @override
  State<SocialScreen> createState() => _SocialScreenState();
}

class _SocialScreenState extends State<SocialScreen> {
  static const List<({String emoji, String title, String who, String sub})>
      _cards = [
    (emoji: '🏆', title: 'Campus Excellence', who: 'Dr. Rajesh Khanna', sub: 'Principal · Green Valley'),
    (emoji: '🎓', title: '100% Board Results', who: 'Batch of 2027', sub: 'Class X & XII · all pass'),
    (emoji: '🌿', title: 'Green Campus', who: 'Eco Club', sub: 'Zero-waste · solar powered'),
    (emoji: '🥇', title: '#1 Ranked School', who: 'Green Valley Public School', sub: 'District ranking 2026'),
    (emoji: '🤝', title: 'Industry Partnerships', who: 'Partnership Cell', sub: '12 MoUs signed'),
    (emoji: '⭐', title: 'Best Principal', who: 'Dr. Rajesh Khanna', sub: 'State education awards'),
    (emoji: '💻', title: 'Digital Transformation', who: 'IT Leadership', sub: 'Full campus digitised'),
    (emoji: '🌍', title: 'Community Leadership', who: 'Outreach Team', sub: 'Scholarships & outreach'),
  ];

  static const List<List<Color>> _grads = [
    [Color(0xFF667EEA), Color(0xFF764BA2)],
    [Color(0xFF43E97B), Color(0xFF38F9D7)],
    [Color(0xFF30CFD0), Color(0xFF330867)],
    [Color(0xFFFA709A), Color(0xFFFEE140)],
    [Color(0xFF4FACFE), Color(0xFF00F2FE)],
    [Color(0xFFF093FB), Color(0xFFF5576C)],
    [Color(0xFFFF9A56), Color(0xFFFF6A88)],
    [Color(0xFFA18CD1), Color(0xFFFBC2EB)],
  ];

  static const Color _accent = Color(0xFF1B7A3E);

  bool _consent = false;
  int _shares = 0;
  int _reach = 2480;

  static String _initials(String s) =>
      s.split(' ').where((w) => w.isNotEmpty).map((w) => w[0]).take(2).join();

  String _inFormat(int n) {
    final s = n.toString();
    if (s.length <= 3) return s;
    final buf = StringBuffer();
    var count = 0;
    for (var i = s.length - 1; i >= 0; i--) {
      buf.write(s[i]);
      count++;
      if (count == 3 && i > 0) {
        buf.write(',');
        count = 0;
      }
    }
    return buf.toString().split('').reversed.join();
  }

  void _openShare(int index) {
    final card = _cards[index];
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetCtx) {
        final cs = Theme.of(sheetCtx).colorScheme;
        final gate = _consent;
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Share to Instagram',
                    style:
                        TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
                Text(
                  'School leadership recognition · EdumID watermark + @edumid + QR',
                  style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
                ),
                const SizedBox(height: 16),
                Center(child: _StoryCard(card, index)),
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: gate
                      ? () {
                          _bumpShare(card);
                          Navigator.pop(sheetCtx);
                          _toast('Shared to Story · ${card.title}');
                        }
                      : null,
                  icon: const Icon(Icons.share_outlined),
                  label: const Text('Share to Story'),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: gate
                            ? () {
                                _bumpShare(card);
                                Navigator.pop(sheetCtx);
                                _toast('Shared to Feed · ${card.title}');
                              }
                            : null,
                        icon: const Icon(Icons.post_add_outlined),
                        label: const Text('Share to Feed'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: gate
                            ? () {
                                _bumpShare(card);
                                Navigator.pop(sheetCtx);
                                _toast('Added to Reel · ${card.title}');
                              }
                            : null,
                        icon: const Icon(Icons.videocam_outlined),
                        label: const Text('Add to Reel'),
                      ),
                    ),
                  ],
                ),
                if (!gate) ...[
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: cs.errorContainer,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.lock_outline, size: 16, color: cs.onErrorContainer),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Consent is off — turn on Share consent on the Recognition screen before sharing.',
                            style: TextStyle(
                                fontSize: M3Type.tiny, color: cs.onErrorContainer),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 8),
                TextButton(
                  onPressed: () => Navigator.pop(sheetCtx),
                  child: const Text('Cancel'),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _bumpShare(card) {
    setState(() {
      _shares++;
      _reach += 120;
    });
  }

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg),
      duration: const Duration(seconds: 3),
    ));
  }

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
        SectionHead('Recognition cards',
            trailing: StatusChip('${_cards.length}', dot: true)),
        SectionCard(
          flat: true,
          children: [
            for (var i = 0; i < _cards.length; i++)
              _cardRow(context, i),
          ],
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
        kpi('$_shares', 'Shares'),
        kpi(_inFormat(_reach), 'Est. reach'),
        kpi('${_cards.length}', 'Recognition cards'),
      ],
    );
  }

  Widget _cardRow(BuildContext context, int i) {
    final cs = Theme.of(context).colorScheme;
    final c = _cards[i];
    return InkWell(
      onTap: () => _openShare(i),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
        child: Row(
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: _grads[i % _grads.length]),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(c.emoji,
                  style: const TextStyle(fontSize: 20)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(c.title,
                      style: TextStyle(
                          fontSize: M3Type.listTitle,
                          fontWeight: FontWeight.w600,
                          color: cs.onSurface)),
                  Text('${c.who} · ${c.sub}',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
            Icon(Icons.share_outlined, size: 18, color: cs.onSurfaceVariant),
          ],
        ),
      ),
    );
  }
}

/// 9:16 Instagram-story share card (port of the prototype `PR_socStoryCard`).
class _StoryCard extends StatelessWidget {
  const _StoryCard(this.card, this.index);
  final ({String emoji, String title, String who, String sub}) card;
  final int index;

  static const List<List<Color>> _avGrads = [
    [Color(0xFF667EEA), Color(0xFF764BA2)],
    [Color(0xFFF093FB), Color(0xFFF5576C)],
    [Color(0xFF4FACFE), Color(0xFF00F2FE)],
    [Color(0xFF43E97B), Color(0xFF38F9D7)],
    [Color(0xFFFA709A), Color(0xFFFEE140)],
    [Color(0xFFA18CD1), Color(0xFFFBC2EB)],
    [Color(0xFFFF9A56), Color(0xFFFF6A88)],
    [Color(0xFF30CFD0), Color(0xFF330867)],
  ];

  @override
  Widget build(BuildContext context) {
    final grad = _SocialScreenState._grads[index % _SocialScreenState._grads.length];
    final av = _avGrads[index % _avGrads.length];
    final initials = _SocialScreenState._initials(card.who);
    return SizedBox(
      width: 260,
      child: AspectRatio(
        aspectRatio: 9 / 16,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: Stack(
            fit: StackFit.expand,
            children: [
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: grad),
                ),
              ),
              const DecoratedBox(
                  decoration: BoxDecoration(color: Color(0x14000000))),
              // head
              Positioned(
                top: 12,
                left: 14,
                right: 14,
                child: Row(
                  children: [
                    Container(
                      width: 22,
                      height: 22,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(.92),
                        borderRadius: BorderRadius.circular(7),
                      ),
                      child: const Text('E',
                          style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: _SocialScreenState._accent)),
                    ),
                    const Spacer(),
                    Container(
                      padding:
                          const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(.92),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Text('Principal',
                          style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: _SocialScreenState._accent)),
                    ),
                  ],
                ),
              ),
              // emoji watermark
              Positioned(
                top: 40,
                right: 10,
                child: Opacity(
                  opacity: .22,
                  child: Transform.rotate(
                    angle: .14,
                    child: Text(card.emoji,
                        style: const TextStyle(fontSize: 52)),
                  ),
                ),
              ),
              // school row
              Positioned(
                top: 42,
                left: 14,
                child: Row(
                  children: [
                    Container(
                      width: 64,
                      height: 64,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(.95),
                        shape: BoxShape.circle,
                      ),
                      child: const Text('GV',
                          style: TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              color: _SocialScreenState._accent)),
                    ),
                    const SizedBox(width: 10),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Green Valley Public School',
                            style: TextStyle(
                                color: Colors.white,
                                fontSize: 14,
                                fontWeight: FontWeight.w800,
                                shadows: [Shadow(blurRadius: 5)])),
                        Text('Proudly on EdumID',
                            style: TextStyle(
                                color: Colors.white.withOpacity(.92),
                                fontSize: 10,
                                fontWeight: FontWeight.w600)),
                      ],
                    ),
                  ],
                ),
              ),
              // who row
              Positioned(
                top: 124,
                left: 14,
                child: Row(
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: av),
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 3),
                      ),
                      child: Text(initials,
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 15,
                              fontWeight: FontWeight.w700)),
                    ),
                    const SizedBox(width: 10),
                    Text(card.who,
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            shadows: [Shadow(blurRadius: 5)])),
                  ],
                ),
              ),
              // achievement
              Positioned(
                top: 184,
                left: 14,
                right: 14,
                child: Text(card.title,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        shadows: [Shadow(blurRadius: 5)])),
              ),
              Positioned(
                top: 236,
                left: 14,
                right: 14,
                child: Text(card.sub,
                    style: TextStyle(
                        color: Colors.white.withOpacity(.92),
                        fontSize: 12,
                        fontWeight: FontWeight.w500)),
              ),
              // watermark
              const Positioned(
                bottom: 62,
                left: 0,
                right: 0,
                child: Center(
                  child: Text('EdumID',
                      style: TextStyle(
                          color: Colors.white,
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 2)),
                ),
              ),
              // footer: QR + handle
              Positioned(
                bottom: 12,
                left: 12,
                right: 12,
                child: Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(.92),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: CustomPaint(
                          painter: _StoryQrPainter(
                              _cardSeed(card.title, card.who))),
                    ),
                    const SizedBox(width: 10),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('@edumid',
                            style: TextStyle(
                                color: Colors.white,
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                shadows: [Shadow(blurRadius: 2)])),
                        Text('Scan · Verify · Follow',
                            style: TextStyle(
                                color: Colors.white.withOpacity(.9),
                                fontSize: 10,
                                fontWeight: FontWeight.w500)),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static int _cardSeed(String title, String who) =>
      'edumid-$title-$who'.codeUnits
          .fold(0, (a, b) => (a * 31 + b) & 0x7fffffff);
}

/// Draws the small story-card QR (dark modules on transparent, white tile).
class _StoryQrPainter extends CustomPainter {
  _StoryQrPainter(this.seed);
  final int seed;
  static const int _n = 21;

  @override
  void paint(Canvas canvas, Size size) {
    final g = QrCodeScreen.qrGrid(seed: seed);
    final cell = size.shortestSide / _n;
    final paint = Paint()..color = const Color(0xFF1B1B1B);
    for (var y = 0; y < _n; y++) {
      for (var x = 0; x < _n; x++) {
        if (g[y][x]) {
          canvas.drawRect(
            Rect.fromLTWH(x * cell, y * cell, cell, cell),
            paint,
          );
        }
      }
    }
  }

  @override
  bool shouldRepaint(_StoryQrPainter oldDelegate) => oldDelegate.seed != seed;
}
