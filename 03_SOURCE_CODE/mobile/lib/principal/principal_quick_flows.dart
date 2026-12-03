import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';

/// Assign Class Teacher quick action — a faithful port of the prototype's
/// `assign` sheet: pick a class, then pick the class teacher from faculty.
/// One class teacher per class; reassigning replaces the current map.
class AssignClassTeacherScreen extends StatefulWidget {
  const AssignClassTeacherScreen({super.key});

  @override
  State<AssignClassTeacherScreen> createState() => _AssignClassTeacherState();
}

class _AssignClassTeacherState extends State<AssignClassTeacherScreen> {
  static const List<String> _classes = [
    'Class 10A', 'Class 9B', 'Class 8A', 'Class 8B', 'Class 7A', 'Class 6A',
  ];
  static const List<({String name, String subject})> _teachers = [
    (name: 'Meera Verma', subject: 'Mathematics'),
    (name: 'Rakesh Kumar', subject: 'Science'),
    (name: 'Sunita Rao', subject: 'English'),
    (name: 'Anil Dubey', subject: 'Social Science'),
  ];

  String _classId = 'Class 8A';
  int _selected = 2; // Sunita Rao (prototype default)

  String get _initials => _teachers[_selected].name
      .split(' ')
      .map((w) => w.isEmpty ? '' : w[0])
      .join()
      .toUpperCase();

  void _save() {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(
          'Class teacher assigned · $_classId → ${_teachers[_selected].name}'),
      duration: const Duration(seconds: 3),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const SectionHead('Assign class teacher'),
        Text(
          'A class can have one class teacher; reassigning replaces the current map.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 14),
        DropdownButtonFormField<String>(
          value: _classId,
          isExpanded: true,
          decoration: const InputDecoration(
            labelText: 'Class',
            border: OutlineInputBorder(),
            prefixIcon: Icon(Icons.school_outlined),
          ),
          items: [
            for (final c in _classes)
              DropdownMenuItem<String>(value: c, child: Text(c)),
          ],
          onChanged: (v) => setState(() => _classId = v ?? _classId),
        ),
        const SizedBox(height: 16),
        const SectionHead('Assign teacher'),
        SectionCard(
          flat: true,
          children: [
            for (var i = 0; i < _teachers.length; i++)
              M3ListItem(
                icon: Icons.person_outline,
                title: _teachers[i].name,
                subtitle: _teachers[i].subject,
                tone: i + 1,
                trailing: ChoiceChip(
                  label: Text(_selected == i ? 'Selected' : 'Select'),
                  selected: _selected == i,
                  onSelected: (_) => setState(() => _selected = i),
                ),
              ),
          ],
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            CircleAvatar(
              radius: 18,
              backgroundColor: cs.secondaryContainer,
              child: Text(
                _initials,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: cs.onSecondaryContainer,
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                '$_classId → ${_teachers[_selected].name}',
                style: TextStyle(
                  fontSize: M3Type.listSub,
                  color: cs.onSurfaceVariant,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),
        FilledButton.icon(
          onPressed: _save,
          icon: const Icon(Icons.check),
          label: const Text('Assign class teacher'),
        ),
      ],
    );
  }
}

/// Share Web App Link quick action — port of the prototype's `share` sheet:
/// copyable public link, share targets, and an optional link-expiry switch.
class ShareWebAppLinkScreen extends StatefulWidget {
  const ShareWebAppLinkScreen({super.key});

  @override
  State<ShareWebAppLinkScreen> createState() => _ShareWebAppLinkState();
}

class _ShareWebAppLinkState extends State<ShareWebAppLinkScreen> {
  static const String _url = 'https://app.edumid.com/s/sunrise-public';
  bool _expiry = false;

  void _toast(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg),
      duration: const Duration(seconds: 3),
    ));
  }

  Future<void> _copy() async {
    await Clipboard.setData(const ClipboardData(text: _url));
    _toast('Link copied');
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const SectionHead('Share web app link'),
        Text(
          'Anyone with this link can open the school public page; staff sign-in still needs credentials.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 14),
        SectionCard(
          flat: true,
          children: [
            Row(
              children: [
                Expanded(
                  child: SelectableText(
                    _url,
                    style: TextStyle(fontSize: M3Type.listSub, color: cs.primary),
                  ),
                ),
                const SizedBox(width: 8),
                FilledButton.icon(
                  onPressed: _copy,
                  icon: const Icon(Icons.copy_outlined, size: 18),
                  label: const Text('Copy'),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 16),
        const SectionHead('Share via'),
        Row(
          children: [
            _shareTile(context, Icons.chat_outlined, 'WhatsApp'),
            _shareTile(context, Icons.sms_outlined, 'SMS'),
            _shareTile(context, Icons.more_horiz, 'More'),
            _shareTile(context, Icons.qr_code_2_outlined, 'QR code'),
          ],
        ),
        const SizedBox(height: 16),
        SectionCard(
          flat: true,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Link expiry',
                          style: TextStyle(
                              fontSize: M3Type.listTitle,
                              fontWeight: FontWeight.w600)),
                      Text('Disable access after 7 days',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                Switch(value: _expiry, onChanged: (v) => setState(() => _expiry = v)),
              ],
            ),
          ],
        ),
      ],
    );
  }

  Widget _shareTile(BuildContext context, IconData icon, String label) {
    final cs = Theme.of(context).colorScheme;
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 3),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: () => _toast('Share via $label'),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 14),
            decoration: BoxDecoration(
              color: cs.surfaceContainerHighest,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              children: [
                Icon(icon, color: cs.primary, size: 24),
                const SizedBox(height: 6),
                Text(label,
                    style: TextStyle(fontSize: M3Type.small, color: cs.onSurface)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
