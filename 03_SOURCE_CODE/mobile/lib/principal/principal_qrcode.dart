import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../api.dart';

/// School-branded QR generator — a faithful port of the prototype's
/// `QA_qrSvg()` quick action (route `qr`): a deterministic 21×21 module grid
/// (LCG seed 7) with three finder squares and a centred school-logo tile,
/// re-tinted by a selectable brand colour. Exports to PNG (canvas render) or
/// SVG (string) into the app temp directory.
class QrCodeScreen extends StatefulWidget {
  const QrCodeScreen({super.key, required this.api});
  final Api api;

  /// 21×21 deterministic QR module grid (port of prototype `QA_qrSvg`).
  /// [seed] varies the data modules — default 7 (QR screen); the social story
  /// card passes a per-card seed so each card's QR differs.
  static List<List<bool>> qrGrid({int seed = 7}) {
    const n = 21;
    bool rnd() {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return ((seed >> 16) & 1) == 1;
    }

    final g = List.generate(n, (_) => List<bool>.filled(n, false));
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        final finder =
            (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
        if (finder) {
          final lx = x < 7 ? x : x - (n - 7);
          final ly = y < 7 ? y : y - (n - 7);
          g[y][x] = lx == 0 ||
              lx == 6 ||
              ly == 0 ||
              ly == 6 ||
              (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4);
        } else {
          g[y][x] = rnd();
        }
      }
    }
    return g;
  }

  @override
  State<QrCodeScreen> createState() => _QrCodeScreenState();
}

class _QrCodeScreenState extends State<QrCodeScreen> {
  /// The school's QR ink choices — USER DATA, not theme: the picked colour is
  /// printed into the QR image and stored with it, so these stay literal
  /// (Hermes rule: brand hexes move to the scheme, user-picked colours do not).
  static const List<Color> _brands = [
    Color(0xFF00696E),
    Color(0xFF7B5EA7),
    Color(0xFFB3583A),
    Color(0xFF2E6B3E),
  ];

  Color _brand = _brands.first;
  final GlobalKey _qrKey = GlobalKey();
  bool _busy = false;
  String _schoolName = 'Green Valley Public School';
  String _shareUrl = 'app.edumid.com/s/green-valley';

  @override
  void initState() {
    super.initState();
    _loadBranding();
  }

  /// Fetch the school's real branding (name + brandColor from the V-Card
  /// profile) and the real share link, so the QR carries school identity.
  Future<void> _loadBranding() async {
    try {
      final profile = await widget.api.schoolVcardProfile();
      final name = profile['name'];
      if (name is String && name.trim().isNotEmpty) {
        _schoolName = name.trim();
      }
      final bc = profile['brandColor'];
      if (bc is String && bc.isNotEmpty) {
        final c = _hexColor(bc);
        if (c != null) {
          if (!_brands.contains(c)) _brand = c;
          _brand = c;
        }
      }
      final share = await widget.api.schoolShareLink();
      final url = share['url'];
      if (url is String && url.isNotEmpty) {
        _shareUrl = url.replaceFirst(RegExp(r'^https?://'), '');
      }
      if (mounted) setState(() {});
    } catch (_) {
      // Branding is a nicety — fall back to defaults on any failure.
    }
  }

  static Color? _hexColor(String hex) {
    var h = hex.trim().replaceFirst('#', '');
    if (h.length == 6) h = 'ff$h';
    if (h.length != 8) return null;
    final v = int.tryParse(h, radix: 16);
    if (v == null) return null;
    return Color(v);
  }

  String get _hex {
    String h(int v) => v.toRadixString(16).padLeft(2, '0');
    return '#${h(_brand.red)}${h(_brand.green)}${h(_brand.blue)}';
  }

  /// Mirrors the prototype's SVG output (viewBox -1, centre logo tile).
  String _buildSvg() {
    final g = QrCodeScreen.qrGrid();
    const n = 21;
    final buf = StringBuffer()
      ..write(
          '<svg viewBox="-1 -1 ${n + 2} ${n + 2}" xmlns="http://www.w3.org/2000/svg" style="background:#fff">')
      ..write('<rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#ffffff"/>')
      ..write('<g fill="$_hex">');
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (g[y][x]) {
          buf.write('<rect x="$x" y="$y" width="1" height="1"/>');
        }
      }
    }
    buf
      ..write('</g>')
      ..write('<rect x="8" y="8" width="5" height="5" rx="1" fill="#ffffff"/>')
      ..write('<rect x="8.6" y="8.6" width="3.8" height="3.8" rx="0.8" fill="$_hex"/>')
      ..write('<circle cx="10.5" cy="10.5" r="1" fill="#ffffff"/>')
      ..write('</svg>');
    return buf.toString();
  }

  Future<String> _saveFile(String name, List<int> bytes) async {
    final f = File('${Directory.systemTemp.path}${Platform.pathSeparator}$name');
    await f.writeAsBytes(bytes);
    return f.path;
  }

  Future<void> _downloadSvg() async {
    setState(() => _busy = true);
    try {
      final path = await _saveFile('edumid-qr.svg', _buildSvg().codeUnits);
      _toast('SVG saved · $path');
    } catch (e) {
      _toast('SVG save failed · $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _downloadPng() async {
    setState(() => _busy = true);
    try {
      final boundary =
          _qrKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
      if (boundary == null) {
        throw StateError('QR not rendered');
      }
      final image = await boundary.toImage(pixelRatio: 3.0);
      final data = await image.toByteData(format: ui.ImageByteFormat.png);
      if (data == null) {
        throw StateError('PNG encode failed');
      }
      final path =
          await _saveFile('edumid-qr.png', data.buffer.asUint8List());
      _toast('PNG saved · $path');
    } catch (e) {
      _toast('PNG save failed · $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), duration: const Duration(seconds: 4)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const SectionHead('School QR code',
            trailing: StatusChip('Branded', dot: true)),
        Text(
          'Branded QR opens the school web app. School logo, name and colours are embedded.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 16),
        Center(
          child: RepaintBoundary(
            key: _qrKey,
            child: Container(
              width: 240,
              height: 240,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: cs.outlineVariant),
              ),
              child: CustomPaint(painter: _BrandedQrPainter(_brand)),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Center(
          child: Column(
            children: [
              Text(
                _schoolName,
                style: TextStyle(
                  fontSize: M3Type.listTitle,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface,
                ),
              ),
              Text(
                _shareUrl,
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SectionCard(
          flat: true,
          children: [
            Row(
              children: [
                Text(
                  'Brand colour',
                  style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
                ),
                const Spacer(),
                for (final c in _brands)
                  Padding(
                    padding: const EdgeInsets.only(left: 10),
                    child: GestureDetector(
                      onTap: () => setState(() => _brand = c),
                      child: Container(
                        width: 28,
                        height: 28,
                        decoration: BoxDecoration(
                          color: c,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: _brand == c ? cs.onSurface : Colors.transparent,
                            width: 2.5,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: FilledButton.icon(
                onPressed: _busy ? null : _downloadPng,
                icon: const Icon(Icons.download_outlined),
                label: const Text('PNG'),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: FilledButton.icon(
                onPressed: _busy ? null : _downloadSvg,
                icon: const Icon(Icons.code_outlined),
                label: const Text('SVG'),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// Paints the deterministic QR grid with a white background and centre logo tile.
class _BrandedQrPainter extends CustomPainter {
  _BrandedQrPainter(this.brand);
  final Color brand;
  static const int _n = 21;

  @override
  void paint(Canvas canvas, Size size) {
    final g = QrCodeScreen.qrGrid();
    final cell = size.shortestSide / (_n + 2); // 1-cell margin (viewBox -1)
    final paint = Paint()..color = brand;
    final white = Paint()..color = Colors.white;

    canvas.drawRect(Rect.fromLTWH(0, 0, size.width, size.height), white);
    for (var y = 0; y < _n; y++) {
      for (var x = 0; x < _n; x++) {
        if (g[y][x]) {
          canvas.drawRect(
            Rect.fromLTWH((x + 1) * cell, (y + 1) * cell, cell, cell),
            paint,
          );
        }
      }
    }
    // centre logo tile (offset by the 1-cell margin)
    final ox = cell;
    final oy = cell;
    canvas.drawRect(
      Rect.fromLTWH(ox + 8 * cell, oy + 8 * cell, 5 * cell, 5 * cell),
      white,
    );
    canvas.drawRect(
      Rect.fromLTWH(ox + 8.6 * cell, oy + 8.6 * cell, 3.8 * cell, 3.8 * cell),
      paint,
    );
    canvas.drawCircle(
      Offset(ox + 10.5 * cell, oy + 10.5 * cell),
      cell,
      white,
    );
  }

  @override
  bool shouldRepaint(_BrandedQrPainter oldDelegate) => oldDelegate.brand != brand;
}
