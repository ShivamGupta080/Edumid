/// STUDENT DOCUMENTS — prototype parity.
///
/// Copied from `student_app_hermes.html` → `screenDocuments()` (`:3597-3623`):
/// the `authPill` in the head (Restricted → warn, granted → ok, else
/// "Always"), the search box, the `.doc-row` list (icon · name · note ·
/// permission pill · chevron, `data-act="open-doc"`) and the empty state with a
/// clear-search action.
///
/// FIELD NAMES come from the REAL contract — `GET /student/documents`
/// (student.service.ts `documents()`): `{id, docKind, title, visibility, url,
/// createdAt}` plus the always-present ID-card row `{docKind:'id_card', title,
/// url, pdfUrl}`. The previous screen read prototype keys (`name`/`note`/
/// `auth`), which never exist in the payload, so every row rendered `—`.
/// Tapping a row copies its real link (the card PDF for `id_card`).
library;

import 'package:flutter/material.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import 'package:flutter/services.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

import '../api.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import '../core/motion/edumid_hud.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';
import 'student_parity.dart';
import '../hm_effects.dart';
import '../hm_animations.dart';
import '../hm_effects.dart';

class StudentDocumentsScreen extends StatefulWidget {
  const StudentDocumentsScreen({
    super.key,
    required this.api,
    required this.schoolName,
    this.onBlocked,
  });

  final Api api;
  final String schoolName;
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentDocumentsScreen> createState() => _StudentDocumentsScreenState();
}

class _StudentDocumentsScreenState extends State<StudentDocumentsScreen> {
  Map<String, dynamic>? _body;
  String? _error;
  bool _loading = true;
  final TextEditingController _search = TextEditingController();
  String _q = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final b = await widget.api.studentDocuments();
      if (!mounted) return;
      setState(() {
        _body = b;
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

  List<Map<String, dynamic>> get _items {
    final d = _body?['data'];
    if (d is! List) return const [];
    return d.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }

  Map<String, dynamic> get _meta =>
      (_body?['meta'] as Map?)?.cast<String, dynamic>() ?? const {};

  String get _reason => sOr(_meta['reason']);

  List<Map<String, dynamic>> get _filtered {
    if (_q.trim().isEmpty) return _items;
    final q = _q.trim().toLowerCase();
    return _items.where((d) {
      final hay =
          '${d['title'] ?? ''} ${d['docKind'] ?? ''}'.toLowerCase();
      return hay.contains(q);
    }).toList();
  }

  /// The prototype's `.doc-row` icon per `docKind`.
  IconData _icon(String kind) => switch (kind) {
        'id_card' => Icons.badge_outlined,
        'certificate' => Icons.workspace_premium_outlined,
        'report_card' => Icons.report_outlined,
        'circular' => Icons.campaign_outlined,
        'receipt' => Icons.receipt_long_outlined,
        _ => Icons.description_outlined,
      };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        Card(
          color: cs.errorContainer,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(children: [
              Text('Documents could not be loaded: $_error'),
              const SizedBox(height: 8),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ]),
          ),
        ),
      ]);
    }

    final all = _items;
    final items = _filtered;
    final restricted =
        all.where((d) => '${d['visibility'] ?? ''}'.contains('restrict')).length;

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        StudentStagger(children: [
          Row(children: [
            Expanded(
              child: Text('Documents',
                  style: theme.textTheme.headlineSmall
                      ?.copyWith(fontWeight: FontWeight.w600)),
            ),
            // `authPill` (:3600): restricted → warn, granted → ok, else ok.
            StudentPill(
              text: restricted > 0 ? 'Restricted' : 'Authorised',
              tone: restricted > 0
                  ? StudentPillTone.warn
                  : StudentPillTone.ok,
            ),
          ]),
          const SizedBox(height: 12),

          // Search (:3605)
          TextField(
            controller: _search,
            onChanged: (v) => setState(() => _q = v),
            decoration: InputDecoration(
              hintText: 'Search documents',
              prefixIcon: const Icon(Icons.search, size: 20),
              suffixIcon: _q.isEmpty
                  ? null
                  : IconButton(
                      icon: const Icon(Icons.close, size: 18),
                      onPressed: () {
                        _search.clear();
                        setState(() => _q = '');
                      },
                    ),
              isDense: true,
              border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(999)),
            ),
          ),
          const SizedBox(height: 12),

          if (items.isEmpty)
            EdumidEmptyDocuments(
              title: all.isEmpty
                  ? 'No documents published'
                  : 'No document matches “$_q”',
              reason: _reason,
              onClear: all.isEmpty ? null : () {
                _search.clear();
                setState(() => _q = '');
              },
            )
          else
            EdumidHudCard(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
              child: Column(children: [
                for (final d in items) _row(context, d),
              ]),
            ),

          const SizedBox(height: 10),
          Text(
            '“Restricted” documents are shown only when the school grants '
            'access; nothing is assumed by the client.',
            style: TextStyle(fontSize: 11.5, color: cs.onSurfaceVariant),
          ),
        ]),
      ],
    );
  }

  Widget _row(BuildContext context, Map<String, dynamic> d) {
    final cs = Theme.of(context).colorScheme;
    final kind = '${d['docKind'] ?? ''}';
    final title = sOr(d['title']);
    final url = sOr(d['pdfUrl'] ?? d['url']);
    final restricted = '${d['visibility'] ?? ''}'.contains('restrict');
    return InkWell(
      onTap: url == sDash ? null : () => _openLink(url, title),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 9),
        child: Row(children: [
          EdumidIconChip(
              size: 40, radius: 12, child: Icon(_icon(kind), size: 20)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title,
                    style: const TextStyle(
                        fontSize: 14, fontWeight: FontWeight.w600)),
                Text(
                    '${kind.isEmpty ? sDash : kind.replaceAll('_', ' ')} · ${sDate(d['createdAt'])}',
                    style: TextStyle(
                        fontSize: 12, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          StudentPill(
            text: restricted ? 'Restricted' : 'Authorised',
            tone: restricted ? StudentPillTone.warn : StudentPillTone.ok,
            dot: false,
          ),
          const SizedBox(width: 6),
          Icon(Icons.chevron_right, size: 18, color: cs.onSurfaceVariant),
        ]),
      ),
    );
  }

  /// Copy the real link (the endpoint returns paths; the client has no
  /// url_launcher dependency, so a copy is the honest action).
  void _openLink(String url, String title) {
    Clipboard.setData(ClipboardData(text: url));
    ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Link copied · $title')));
  }
}

/// The prototype's empty state with a clear-search action (:3616-3620).
class EdumidEmptyDocuments extends StatelessWidget {
  const EdumidEmptyDocuments({
    super.key,
    required this.title,
    required this.reason,
    this.onClear,
  });

  final String title;
  final String reason;
  final VoidCallback? onClear;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return EdumidHudCard(
      padding: const EdgeInsets.all(16),
      child: Column(children: [
        Icon(Icons.folder_off_outlined, size: 28, color: cs.onSurfaceVariant),
        const SizedBox(height: 8),
        Text(title,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
        Text('Reason: $reason · $sDash',
            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
        if (onClear != null) ...[
          const SizedBox(height: 8),
          TextButton(onPressed: onClear, child: const Text('Clear search')),
        ],
      ]),
    );
  }
}
