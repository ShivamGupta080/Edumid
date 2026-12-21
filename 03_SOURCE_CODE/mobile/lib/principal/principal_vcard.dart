import 'dart:convert';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../api.dart';
import '../student/pdf_download.dart';

/// School Profile & V-Card builder — the school admin's digital V-Card
/// config (a faithful port of the prototype `school_vcard_builder.js`
/// 7-step wizard). Wired to the live backend:
///   GET  /school/vcard-profile  → current config (or default skeleton)
///   PUT  /school/vcard-profile  → validate + save (Save & Lock)
///   GET  /school/vcard-designs  → the selectable template catalog
/// The saved profile is what the school's PUBLIC student V-card renders from
/// (name/tagline/contact/hero/about/theme/design), so a single save updates
/// every student's digital V-card for the campus.
class PrincipalVcardScreen extends StatefulWidget {
  const PrincipalVcardScreen({super.key, required this.api});
  final Api api;
  @override
  State<PrincipalVcardScreen> createState() => _PrincipalVcardScreenState();
}

class _PrincipalVcardScreenState extends State<PrincipalVcardScreen> {
  static const _steps = [
    'Profile',
    'Header',
    'About',
    'V-Card',
    'Theme',
    'Design',
    'Preview',
  ];
  static const _presets = [
    '#00696e',
    '#4F46E5',
    '#1D4ED8',
    '#0D9488',
    '#16A34A',
    '#F59E0B',
    '#E11D48',
    '#7C3AED',
    '#6750A4',
    '#B91C1C',
  ];

  Map<String, dynamic> _p = {};
  List<dynamic> _designs = [];
  int _step = 0;
  bool _loading = true;
  bool _saving = false;
  bool _locked = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final p = await widget.api.schoolVcardProfile();
      List<dynamic> ds = const [];
      try {
        ds = await widget.api.schoolVcardDesigns();
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        _p = p;
        _designs = ds;
        _locked = p['vcardLocked'] == true;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _loading = false);
      _toast('Load failed: $e');
    }
  }

  // ── profile accessors (mutate without setState so text fields keep focus) ──
  String _s(String k) => _p[k] == null ? '' : _p[k].toString();
  void _set(String k, String v) => _p[k] = v;

  List<List<String>> _list(String k) {
    final v = _p[k];
    if (v is List) {
      return v.map((e) {
        if (e is List) return e.map((x) => x.toString()).toList();
        return [e.toString()];
      }).toList();
    }
    return [];
  }

  void _setList(String k, List<List<String>> rows) => _p[k] = rows;

  Color? _hex(String h) {
    var s = h.trim().replaceAll('#', '');
    if (s.length == 6) s = 'FF$s';
    if (s.length != 8) return null;
    final n = int.tryParse(s, radix: 16);
    return n == null ? null : Color(n);
  }

  /// WHITE-LABEL vCard ink: the school's own brand colour arrives from the
  /// server (`brandColor`); the literal is only the fallback used when the
  /// school has not chosen one. It is printed content, not app chrome.
  Color get _brand => _hex(_s('brandColor')) ?? const Color(0xFF00696e);

  void _toast(String m) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..clearSnackBars()
      ..showSnackBar(SnackBar(content: Text(m)));
  }

  // ── media (school logo / principal sign) ────────────────────────────────
  // Upload via image_picker → stored as a base64 data-URL in the profile
  // (prototype-faithful), downloaded via the cross-platform downloadBytes
  // facade. While the profile is locked (session active) the upload is
  // disabled — the logo/sign stay UNCHANGED until the session is closed
  // (unlock) or the vendor/sub-vendor approves (signApproved).
  Widget _image(String v, {double size = 48}) {
    if (v.startsWith('data:image')) {
      final comma = v.indexOf(',');
      if (comma < 0) return const SizedBox.shrink();
      try {
        return Image.memory(base64Decode(v.substring(comma + 1)),
            width: size,
            height: size,
            fit: BoxFit.contain,
            errorBuilder: (_, __, ___) => const SizedBox.shrink());
      } catch (_) {
        return const SizedBox.shrink();
      }
    }
    if (v.isEmpty) return const SizedBox.shrink();
    return Image.network(v,
        width: size,
        height: size,
        fit: BoxFit.contain,
        errorBuilder: (_, __, ___) => const SizedBox.shrink());
  }

  Future<void> _pickImage(String field, {required String kind}) async {
    if (_locked) {
      _toast('Locked — session close hone par hi change hoga');
      return;
    }
    if (field == 'principalSign' && _p['signApproved'] == true) {
      _toast('Vendor approval ke baad sign locked hai');
      return;
    }
    try {
      // Web: image_picker_for_web's resize path (any of maxWidth/maxHeight/
      // imageQuality set → imageResizeNeeded() is ALWAYS true when
      // imageQuality != null) runs a canvas.toBlob → produces a canvas-backed
      // blob URL that Chrome releases once the canvas is GC'd. readAsBytes()
      // then fails with "Could not load Blob from its URL. Has it been
      // revoked?". Skip resize args on web so the picker returns the original
      // File blob URL (File-backed, stays valid); logo/sign are small so no
      // client-side resize is needed there. Native (mobile/desktop) keeps
      // resize/compress.
      final x = await ImagePicker().pickImage(
          source: ImageSource.gallery,
          maxWidth: kIsWeb ? null : 1024,
          maxHeight: kIsWeb ? null : 1024,
          imageQuality: kIsWeb ? null : 85);
      if (x == null) return;
      final bytes = await x.readAsBytes();
      final mime = x.mimeType ?? 'image/png';
      setState(() {
        _set(field, 'data:$mime;base64,${base64Encode(bytes)}');
        _p['${field}_mime'] = mime;
      });
      _toast('$kind upload ho gaya ✅');
    } catch (e) {
      _toast('Upload failed: $e');
    }
  }

  Future<void> _downloadField(String field, String filename) async {
    final v = _s(field);
    if (v.isEmpty) {
      _toast('Pehle upload karo');
      return;
    }
    try {
      if (v.startsWith('data:image')) {
        final comma = v.indexOf(',');
        final semi = v.indexOf(';');
        final mime = semi > 5 ? v.substring(5, semi) : 'image/png';
        final bytes = base64Decode(v.substring(comma + 1));
        final r = await downloadBytes(bytes, filename, mime);
        _toast('Download: $r');
      } else {
        _toast('URL logo — browser me kholo: $v');
      }
    } catch (e) {
      _toast('Download failed: $e');
    }
  }

  Widget _mediaCard(String field, String label, String kind, String filename) {
    final v = _s(field);
    final approved = _p['signApproved'] == true && field == 'principalSign';
    final locked = _locked || approved;
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _section('$label${approved ? ' · Approved (locked)' : ''}'),
          Row(children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: Container(
                width: 64,
                height: 64,
                color: Theme.of(context).colorScheme.surfaceContainerHighest,
                padding: const EdgeInsets.all(6),
                child: Center(child: _image(v, size: 52)),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                v.isEmpty
                    ? 'Koi file upload nahi hui'
                    : (v.startsWith('data:image')
                        ? 'Uploaded ($kind) ✅'
                        : 'URL set: $v'),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 12),
              ),
            ),
          ]),
          const SizedBox(height: 8),
          Wrap(spacing: 8, children: [
            FilledButton.tonalIcon(
              onPressed: locked ? null : () => _pickImage(field, kind: kind),
              icon: const Icon(Icons.upload_file, size: 18),
              label: Text(locked ? '$kind locked' : 'Upload $kind'),
            ),
            OutlinedButton.icon(
              onPressed: v.isEmpty ? null : () => _downloadField(field, filename),
              icon: const Icon(Icons.download, size: 18),
              label: const Text('Download'),
            ),
          ]),
          if (approved)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                'Vendor approval ke baad ye sign final hai — change nahi hoga.',
                style: TextStyle(
                    fontSize: 11,
                    color: Theme.of(context).colorScheme.onSurfaceVariant),
              ),
            ),
        ]),
      ),
    );
  }

  // ── field helpers (initialValue + onChanged mutate _p in place) ──────────
  Widget _field(String key, String label, {String? hint, bool multiline = false, bool numeric = false, int flex = 1, bool live = false}) {
    return Expanded(
      flex: flex,
      child: TextFormField(
        initialValue: _s(key),
        keyboardType: numeric ? TextInputType.number : null,
        maxLines: multiline ? 4 : 1,
        onChanged: (v) => live ? setState(() => _set(key, v)) : _set(key, v),
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          border: const OutlineInputBorder(),
          isDense: true,
        ),
      ),
    );
  }

  Widget _row(List<Widget> children) =>
      Padding(padding: const EdgeInsets.only(bottom: 10), child: Row(children: children));

  Widget _section(String title) => Padding(
        padding: const EdgeInsets.only(top: 4, bottom: 10),
        child: Text(title,
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
      );

  /// Generic list editor (facilities/social/hours/gallery) bound to `_p[key]`.
  Widget _listEditor(String key, String title, List<String> labels) {
    final rows = _list(key);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _section(title),
            for (var i = 0; i < rows.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(
                  children: [
                    for (var c = 0; c < labels.length; c++)
                      Expanded(
                        child: Padding(
                          padding: EdgeInsets.only(right: c < labels.length - 1 ? 6 : 0),
                          child: TextFormField(
                            initialValue: rows[i].length > c ? rows[i][c] : '',
                            onChanged: (v) {
                              while (rows[i].length <= c) {
                                rows[i].add('');
                              }
                              rows[i][c] = v;
                            },
                            decoration: InputDecoration(
                              labelText: labels[c],
                              border: const OutlineInputBorder(),
                              isDense: true,
                            ),
                          ),
                        ),
                      ),
                    IconButton(
                      icon: const Icon(Icons.remove_circle_outline, size: 20),
                      onPressed: () => setState(() {
                        rows.removeAt(i);
                        _setList(key, rows);
                      }),
                    ),
                  ],
                ),
              ),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: () => setState(() {
                  _setList(key, [..._list(key), List.filled(labels.length, '')]);
                }),
                icon: const Icon(Icons.add, size: 18),
                label: const Text('Add row'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// Stacked row editor (each row = one field per line) — good for 3–4
  /// column rows (facilities with an image, stores, photo gallery) that would
  /// be too cramped in the single-line [_listEditor].
  Widget _rowsEditor(String key, String title, List<String> labels,
      {String? addLabel, String? hint}) {
    final rows = _list(key);
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _section(title),
            if (hint != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(hint,
                    style: TextStyle(
                        fontSize: 11,
                        height: 1.4,
                        color: Theme.of(context).colorScheme.onSurfaceVariant)),
              ),
            for (var i = 0; i < rows.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    border: Border.all(
                        color: Theme.of(context).colorScheme.outlineVariant),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Column(
                    children: [
                      for (var c = 0; c < labels.length; c++)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: TextFormField(
                            initialValue: rows[i].length > c ? rows[i][c] : '',
                            onChanged: (v) {
                              while (rows[i].length <= c) {
                                rows[i].add('');
                              }
                              rows[i][c] = v;
                            },
                            decoration: InputDecoration(
                              labelText: labels[c],
                              border: const OutlineInputBorder(),
                              isDense: true,
                            ),
                          ),
                        ),
                      Align(
                        alignment: Alignment.centerLeft,
                        child: TextButton.icon(
                          onPressed: () => setState(() {
                            rows.removeAt(i);
                            _setList(key, rows);
                          }),
                          icon: const Icon(Icons.remove_circle_outline, size: 18),
                          label: Text(labels.length > 3 ? 'Remove row' : 'Remove'),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: () => setState(() {
                  _setList(key, [..._list(key), List.filled(labels.length, '')]);
                }),
                icon: const Icon(Icons.add, size: 18),
                label: Text(addLabel ?? 'Add row'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ── step bodies ─────────────────────────────────────────────────────────
  Widget _stepBody() {
    switch (_step) {
      case 0: // Profile
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _section('School identity'),
            _row([_field('name', 'School name *')]),
            _row([_field('tagline', 'Tagline', flex: 2), _field('board', 'Board', flex: 1)]),
            _row([_field('address', 'Address', flex: 2), _field('mapUrl', 'Map link', flex: 2)]),
            _row([_field('phone', 'Phone'), _field('altPhone', 'Alt phone')]),
            _row([_field('email', 'Email'), _field('admissionEmail', 'Admission email')]),
            _row([_field('website', 'Website'), _field('academicYear', 'Academic year')]),
            _row([_field('estd', 'Established', numeric: true), _field('principal', 'Principal')]),
            _section('Principal signature — ID card par dikhta hai'),
            _mediaCard('principalSign', 'Principal signature', 'sign', 'principal-sign.png'),
            _row([_field('awards', 'Awards (one line)')]),
            _section('Quick stats'),
            _row([_field('stStudents', 'Students', numeric: true), _field('stStudentsSuf', 'Suffix')]),
            _row([_field('stTeachers', 'Teachers', numeric: true), _field('stYears', 'Years', numeric: true)]),
            _row([_field('stPass', 'Pass %', numeric: true), _field('stPassSuf', 'Suffix')]),
          ],
        );
      case 1: // Header
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _section('Header / Hero — sabse upar dikhta hai'),
            _mediaCard('logoData', 'School logo', 'logo', 'school-logo.png'),
            _row([_field('logoData', 'Logo URL (ya direct link)')]),
            _row([_field('heroVideo', 'Hero video (mp4 URL)')]),
            _row([_field('tagline', 'Tagline')]),
          ],
        );
      case 2: // About
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _section('About the school'),
            _row([_field('about', 'Description', multiline: true)]),
            _row([_field('awards', 'Awards (one line)')]),
            _rowsEditor('facilities', 'Services / Facilities',
                ['Icon (emoji)', 'Title', 'Description', 'Image URL (optional)'],
                addLabel: 'Add service',
                hint:
                    'Image URL khaali chhodne par title ke hisaab se ek default image '
                    'lagti hai (Campus, Library, Sports, Labs, Canteen, Transport…). '
                    'Custom URL daal kar apni photo use karo.'),
          ],
        );
      case 3: // V-Card (fee & payment)
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _section('Digital V-Card — Fee & Payment'),
            _row([_field('upiId', 'UPI ID'), _field('feeAmount', 'Fee amount (₹)', numeric: true)]),
            _row([_field('feeQr', 'Fee QR image link'), _field('paymentLink', 'Payment link')]),
            _row([_field('youtube', 'YouTube channel URL')]),
            _listEditor('social', 'Social links', ['Key', 'Label', 'URL']),
            _listEditor('hours', 'School hours', ['Day', 'Time']),
            _listEditor('gallery', 'Gallery', ['Icon (emoji)', 'Title', 'Description']),
            _rowsEditor('photoGallery', 'School photo gallery', ['Image URL'],
                addLabel: 'Add photo',
                hint:
                    'Real school photos — public V-card par "School Gallery" grid me '
                    'dikhengi.'),
            _rowsEditor('stores', 'EdumID stores',
                ['Store name', 'Description', 'Visit URL', 'Image URL (optional)'],
                addLabel: 'Add store',
                hint:
                    'EdumID stores — public V-card par "Visit →" button ke saath '
                    'dikhengi.'),
          ],
        );
      case 4: // Theme
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _section('Theme — brand color'),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                for (final c in _presets)
                  GestureDetector(
                    onTap: () => setState(() => _set('brandColor', c)),
                    child: Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: _hex(c),
                        shape: BoxShape.circle,
                        border: Border.all(
                          width: 3,
                          color: _s('brandColor').toLowerCase() == c
                              ? Theme.of(context).colorScheme.onSurface
                              : Colors.transparent,
                        ),
                        boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 3)],
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            _row([
              Expanded(
                flex: 3,
                child: _field('brandColor', 'Custom color (hex)',
                    hint: '#00696e', live: true),
              ),
              const SizedBox(width: 10),
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: _hex(_s('brandColor')) ?? const Color(0xFF00696e),
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: Theme.of(context).colorScheme.outline,
                    width: 1,
                  ),
                ),
              ),
            ]),
            if (_s('brandColor').isNotEmpty && _hex(_s('brandColor')) == null)
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Text(
                  'Invalid hex — 3/6 digit jaise #00696e ya #069',
                  style: TextStyle(
                      fontSize: 11,
                      color: Theme.of(context).colorScheme.error),
                ),
              ),
          ],
        );
      case 5: // Design
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _section('V-Card design — ek template select karo'),
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text(
                'Ye selection V-card ke layout, shape aur theme ko final karta hai. '
                'Saved V-card isi design ko use karega.',
                style: TextStyle(
                    fontSize: 12,
                    color: Theme.of(context).colorScheme.onSurfaceVariant),
              ),
            ),
            if (_designs.isEmpty)
              const Text('Designs load nahi hue — network check karo.')
            else
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  childAspectRatio: 0.95,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                ),
                itemCount: _designs.length,
                itemBuilder: (_, i) => _designCard(_designs[i]),
              ),
          ],
        );
      case 6: // Preview
        return _preview();
      default:
        return const SizedBox.shrink();
    }
  }

  Widget _designCard(dynamic d) {
    final id = d is Map ? d['id']?.toString() ?? '' : '';
    final name = d is Map ? d['name']?.toString() ?? '' : '';
    final layout = d is Map ? d['layout']?.toString() ?? '' : '';
    final shape = d is Map ? d['shape']?.toString() ?? '' : '';
    final emoji = d is Map ? d['emoji']?.toString() ?? '🪪' : '🪪';
    final pal = d is Map && d['pal'] is Map ? (d['pal'] as Map) : const {};
    final brand = _hex(pal['brand']?.toString() ?? '') ?? const Color(0xFF00696e);
    final dark = _hex(pal['dark']?.toString() ?? '') ?? const Color(0xFF004d51);
    final gold = _hex(pal['gold']?.toString() ?? '') ?? const Color(0xFFe0a82e);
    final sel = _s('tpl') == id;
    return GestureDetector(
      onTap: () => setState(() => _set('tpl', id)),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            width: 2,
            color: sel ? _brand : Theme.of(context).colorScheme.outlineVariant,
          ),
          boxShadow: sel
              ? [BoxShadow(color: _brand.withOpacity(.25), blurRadius: 8)]
              : null,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(colors: [brand, dark]),
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(12)),
                ),
                child: Center(
                  child: Text(emoji,
                      style: const TextStyle(fontSize: 26, shadows: [
                        Shadow(blurRadius: 2, color: Colors.black26),
                      ])),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                          fontWeight: FontWeight.w600, fontSize: 11.5)),
                  Text('$layout · $shape',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          fontSize: 10,
                          color:
                              Theme.of(context).colorScheme.onSurfaceVariant)),
                  const SizedBox(height: 4),
                  Row(children: [
                    for (final c in [brand, dark, gold])
                      Container(
                        width: 9,
                        height: 9,
                        margin: const EdgeInsets.only(right: 4),
                        decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(2)),
                      ),
                  ]),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _preview() {
    final chosen = _designs
        .where((d) => d is Map && d['id']?.toString() == _s('tpl'))
        .toList();
    final designName = chosen.isEmpty ? 'No design' : (chosen.first as Map)['name'];
    final logo = _s('logoData');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _section('Live preview — school ke public V-card par aisa dikhega'),
        if (designName != 'No design')
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: _brand.withOpacity(.08),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: _brand.withOpacity(.2)),
              ),
              child: Row(children: [
                const Text('🎨'),
                const SizedBox(width: 8),
                Expanded(
                    child: Text('Design: $designName',
                        style: const TextStyle(
                            fontWeight: FontWeight.w600, fontSize: 12))),
              ]),
            ),
          ),
        Card(
          clipBehavior: Clip.antiAlias,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [_brand, _darken(_brand)],
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (logo.isNotEmpty)
                      ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: _image(logo, size: 40),
                      ),
                    const SizedBox(height: 8),
                    Text(_s('name').isEmpty ? 'School name' : _s('name'),
                        style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w800,
                            fontSize: 19)),
                    if (_s('tagline').isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 4),
                        child: Text(_s('tagline'),
                            style: TextStyle(
                                color: Colors.white.withOpacity(.85),
                                fontSize: 12)),
                      ),
                    if (_s('board').isNotEmpty || _s('estd').isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(
                            '${_s('board')}${_s('estd').isNotEmpty ? ' · Estd ${_s('estd')}' : ''}',
                            style: TextStyle(
                                color: Colors.white.withOpacity(.75),
                                fontSize: 11,
                                fontWeight: FontWeight.w600)),
                      ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (_s('about').isNotEmpty)
                      Text(_s('about'), style: const TextStyle(fontSize: 12.5, height: 1.5)),
                    if (_s('upiId').isNotEmpty || _s('feeAmount').isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 10),
                        child: Text(
                          'Pay Fees Online'
                          '${_s('feeAmount').isNotEmpty ? ' · ₹${_s('feeAmount')}' : ''}',
                          style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 13,
                              color: _brand),
                        ),
                      ),
                    const SizedBox(height: 6),
                    Text('Profile · Header · About · V-Card · Theme · Design final hai — Save & Lock dabao.',
                        style: TextStyle(
                            fontSize: 11,
                            color:
                                Theme.of(context).colorScheme.onSurfaceVariant)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Color _darken(Color c) {
    final hsl = HSLColor.fromColor(c);
    return hsl.withLightness((hsl.lightness - .12).clamp(0, 1)).toColor();
  }

  // ── bottom bar ─────────────────────────────────────────────────────────
  Widget _bottomBar() {
    final isLast = _step == _steps.length - 1;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
        child: Row(children: [
          if (_step > 0)
            Expanded(
              child: OutlinedButton(
                onPressed: _saving ? null : () => setState(() => _step--),
                child: const Text('Back'),
              ),
            ),
          if (_step > 0) const SizedBox(width: 10),
          Expanded(
            flex: 2,
            child: FilledButton(
              onPressed: _saving ? null : () => isLast ? _save() : setState(() => _step++),
              style: FilledButton.styleFrom(
                backgroundColor: isLast ? const Color(0xFF16A34A) : _brand,
              ),
              child: _saving
                  ? const SizedBox(
                      height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : Text(isLast ? '🔒 Save & Lock' : 'Next →'),
            ),
          ),
        ]),
      ),
    );
  }

  Future<void> _save() async {
    if (_s('name').trim().isEmpty) {
      _toast('School name required');
      setState(() => _step = 0);
      return;
    }
    setState(() {
      _saving = true;
      _p['vcardLocked'] = true;
    });
    try {
      await widget.api.saveSchoolVcardProfile(_p);
      if (!mounted) return;
      setState(() {
        _saving = false;
        _locked = true;
      });
      _toast('V-Card saved & locked — school profile + theme final ✅');
    } catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      _toast('Save failed: $e');
    }
  }

  void _unlock() {
    final confirmed = showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Unlock school V-Card?'),
        content: const Text(
            'Editing phir se enabled ho jayegi. Owner confirmation ke baad hi unlock hota hai.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Unlock')),
        ],
      ),
    );
    confirmed.then((ok) {
      if (ok != true || !mounted) return;
      setState(() {
        _p['vcardLocked'] = false;
        _locked = false;
      });
      _toast('Unlocked — editing enabled');
    });
  }

  // ── locked read-only view ──────────────────────────────────────────────
  Widget _lockedView() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Center(child: Text('🔒', style: TextStyle(fontSize: 34))),
        const SizedBox(height: 8),
        const Center(
          child: Text('School V-Card Locked',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
        ),
        const SizedBox(height: 6),
        Center(
          child: Text(
            'Profile, Header, About, V-Card, Theme aur preview finalize ho chuke hain. Editing lock hai.',
            textAlign: TextAlign.center,
            style: TextStyle(
                fontSize: 12.5,
                height: 1.5,
                color: Theme.of(context).colorScheme.onSurfaceVariant),
          ),
        ),
        const SizedBox(height: 16),
        _preview(),
        const SizedBox(height: 16),
        FilledButton.icon(
          onPressed: _unlock,
          style: FilledButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.errorContainer,
              foregroundColor: Theme.of(context).colorScheme.onErrorContainer),
          icon: const Icon(Icons.lock_open),
          label: const Text('🔓 Unlock (owner confirm)'),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('School Profile & V-Card'),
        actions: [
          if (_locked)
            const Padding(
              padding: EdgeInsets.only(right: 16),
              child: Center(child: Text('🔒')),
            ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _locked
              ? _lockedView()
              : Column(children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                    child: Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (var i = 0; i < _steps.length; i++)
                          ChoiceChip(
                            label: Text(_steps[i]),
                            selected: i == _step,
                            onSelected: (_) => setState(() => _step = i),
                          ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                      child: _stepBody(),
                    ),
                  ),
                  _bottomBar(),
                ]),
    );
  }
}
