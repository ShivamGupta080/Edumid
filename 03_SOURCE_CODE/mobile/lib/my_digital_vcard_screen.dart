import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api.dart';

/// The caller's OWN digital V-card (student OR staff), rendered from
/// GET /identity/my-vcard.
///
/// Shows the person's LIVE data + the school's SELECTED V-card design
/// (`vcard_profile` from the School Profile & V-Card builder) + the
/// ENCRYPTED share URL (copy-to-clipboard). The token is minted server-side
/// (HMAC-signed, never a raw id) — the app never sees the signing secret.
/// Every authenticated role (student / teacher / principal / staff) reaches
/// this via its own menu entry; the endpoint derives the card kind from the
/// caller's role.
class MyDigitalVcardScreen extends StatefulWidget {
  const MyDigitalVcardScreen({super.key, required this.api});
  final Api api;

  @override
  State<MyDigitalVcardScreen> createState() => _MyDigitalVcardScreenState();
}

class _MyDigitalVcardScreenState extends State<MyDigitalVcardScreen> {
  Map<String, dynamic>? _v;
  String? _err;
  bool _copied = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _err = null;
      _v = null;
    });
    try {
      final v = await widget.api.myVcard();
      if (!mounted) return;
      setState(() => _v = v);
    } catch (e) {
      if (!mounted) return;
      setState(() => _err = '$e');
    }
  }

  Map<String, dynamic> _person() =>
      (_v?['person'] as Map?)?.cast<String, dynamic>() ?? const {};

  Map<String, dynamic> _school() =>
      (_v?['school'] as Map?)?.cast<String, dynamic>() ?? const {};

  String _kind() => (_v?['kind'] as String?) ?? '';

  /// The full public URL (the backend returns an API-relative path such as
  /// `/api/v1/identity/vcard/<token>`; the public page lives on the same host
  /// as the API — derive the origin from [Api.baseUrl]).
  String _fullUrl() {
    final url = (_v?['url'] as String?) ?? '';
    if (url.startsWith('http')) return url;
    final base = widget.api.baseUrl;
    final m = RegExp(r'^(https?://[^/]+)').firstMatch(base);
    final origin = m?.group(1) ?? base;
    return '$origin${url.startsWith('/') ? '' : '/'}$url';
  }

  /// Brand accent: the school's selected design color, else the theme color,
  /// else the EdumID seed.
  Color _accent() {
    final school = _school();
    for (final key in ['primary_color', 'theme_color']) {
      final c = school[key];
      if (c is String && c.isNotEmpty) {
        final m = RegExp(r'^#?([0-9a-fA-F]{6})$').firstMatch(c.trim());
        if (m != null) return Color(int.parse('FF${m.group(1)}', radix: 16));
      }
    }
    return const Color(0xFF4F5BFF);
  }

  String _personLine() {
    final p = _person();
    final adm = p['admission_no'];
    final sid = p['staff_id'];
    if (adm is String && adm.isNotEmpty) return 'Admission No · $adm';
    if (sid is String && sid.isNotEmpty) return 'Staff ID · ${sid.substring(0, sid.length.clamp(0, 8))}…';
    final email = p['email'];
    if (email is String && email.isNotEmpty) return email;
    return '';
  }

  Future<void> _copy() async {
    await Clipboard.setData(ClipboardData(text: _fullUrl()));
    if (!mounted) return;
    setState(() => _copied = true);
    await Future<void>.delayed(const Duration(seconds: 2));
    if (!mounted) return;
    setState(() => _copied = false);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('My Digital V-Card')),
      body: _err != null
          ? _error(theme)
          : _v == null
              ? const Center(child: CircularProgressIndicator())
              : _card(theme),
    );
  }

  Widget _error(ThemeData theme) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.error_outline, size: 40, color: theme.colorScheme.error),
            const SizedBox(height: 12),
            Text('Could not load your V-card', style: theme.textTheme.titleMedium),
            const SizedBox(height: 6),
            Text(
              _err ?? '',
              textAlign: TextAlign.center,
              style: theme.textTheme.bodySmall
                  ?.copyWith(color: theme.colorScheme.outline),
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _load,
              icon: const Icon(Icons.refresh),
              label: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _card(ThemeData theme) {
    final accent = _accent();
    final school = _school();
    final person = _person();
    final photo = person['photo_url'];
    final schoolName = (school['name'] as String?) ?? 'Institution';
    final name = (person['name'] as String?) ?? '—';
    final role = (person['role'] as String?) ?? _kind();
    final url = _fullUrl();
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // The digital V-card itself.
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [accent, accent.withOpacity(0.72)],
              ),
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: accent.withOpacity(0.35),
                  blurRadius: 18,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    if (photo is String && photo.isNotEmpty)
                      CircleAvatar(
                        radius: 26,
                        backgroundImage: NetworkImage(photo),
                      )
                    else
                      CircleAvatar(
                        radius: 26,
                        backgroundColor: Colors.white.withOpacity(0.25),
                        child: Icon(Icons.person, color: Colors.white, size: 30),
                      ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            schoolName,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.titleSmall?.copyWith(
                              color: Colors.white.withOpacity(0.9),
                            ),
                          ),
                          Text(
                            name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.headlineSmall?.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.18),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.badge_outlined, color: Colors.white, size: 16),
                      const SizedBox(width: 6),
                      Text(
                        role.toUpperCase(),
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
                if (_personLine().isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    _personLine(),
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: Colors.white.withOpacity(0.92),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),
          Text('Encrypted share link', style: theme.textTheme.titleSmall),
          const SizedBox(height: 8),
          // The encrypted URL, copyable.
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: theme.colorScheme.surfaceContainerLow,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: theme.colorScheme.outlineVariant),
            ),
            child: Row(
              children: [
                Expanded(
                  child: SelectableText(
                    url,
                    maxLines: 2,
                    style: theme.textTheme.bodySmall?.copyWith(
                      fontFamily: 'monospace',
                      color: theme.colorScheme.onSurface,
                    ),
                  ),
                ),
                IconButton(
                  onPressed: _copy,
                  tooltip: 'Copy link',
                  icon: Icon(
                    _copied ? Icons.check : Icons.copy,
                    color: _copied ? Colors.green : theme.colorScheme.primary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Text(
            'This link opens your digital V-card on a signed, expiring URL — '
            'share it or print it as your QR identity. The token is HMAC-signed '
            'server-side and never exposes a raw id.',
            style: theme.textTheme.bodySmall
                ?.copyWith(color: theme.colorScheme.outline),
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: _copy,
            icon: Icon(_copied ? Icons.check : Icons.share),
            label: Text(_copied ? 'Link copied' : 'Copy share link'),
          ),
        ],
      ),
    );
  }
}
