import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import '../api.dart';

/// Assign Class Teacher quick action — a faithful port of the prototype's
/// `assign` sheet: pick a class, then pick the class teacher from faculty.
/// One class teacher per class; reassigning replaces the current map.
class AssignClassTeacherScreen extends StatefulWidget {
  const AssignClassTeacherScreen({super.key, required this.api});
  final Api api;

  @override
  State<AssignClassTeacherScreen> createState() => _AssignClassTeacherState();
}

class _AssignClassTeacherState extends State<AssignClassTeacherScreen> {
  List<Map<String, dynamic>> _classes = [];
  List<Map<String, dynamic>> _teachers = [];
  String? _classId;
  String? _teacherId;
  bool _loading = true;
  bool _saving = false;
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
      final c = await widget.api.schoolClasses();
      final t = await widget.api.schoolTeachers();
      if (!mounted) return;
      setState(() {
        _classes = [
          for (final m in c)
            if (m is Map) Map<String, dynamic>.from(m),
        ];
        _teachers = [
          for (final m in t)
            if (m is Map) Map<String, dynamic>.from(m),
        ];
        if (_classes.isNotEmpty) _classId ??= '${_classes.first['id']}';
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not load classes/teachers. Check connection and retry.';
      });
    }
  }

  String? get _selectedTeacherName {
    for (final t in _teachers) {
      if ('${t['id']}' == _teacherId) {
        return '${t['fullName'] ?? t['name'] ?? 'Teacher'}';
      }
    }
    return null;
  }

  String? get _selectedClassName {
    for (final c in _classes) {
      if ('${c['id']}' == _classId) return '${c['name'] ?? 'Class'}';
    }
    return null;
  }

  String get _initials {
    final n = _selectedTeacherName ?? 'T';
    return n
        .split(' ')
        .where((w) => w.isNotEmpty)
        .take(2)
        .map((w) => w[0])
        .join()
        .toUpperCase();
  }

  Future<void> _save() async {
    if (_classId == null || _teacherId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Select a class and a teacher')));
      return;
    }
    setState(() => _saving = true);
    try {
      await widget.api.assignTeacherClasses(_teacherId!, [_classId!]);
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(
            'Class teacher assigned · $_selectedClassName → $_selectedTeacherName'),
        duration: const Duration(seconds: 3),
      ));
    } catch (_) {
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not assign — try again.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          const SectionHead('Assign class teacher'),
          Text(_error!,
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: _load,
            icon: const Icon(Icons.refresh),
            label: const Text('Retry'),
          ),
        ],
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        const SectionHead('Assign class teacher'),
        Text(
          'A class can have one class teacher; reassigning replaces the current map.',
          style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 14),
        if (_classes.isEmpty)
          Text('No classes found.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
        else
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
                DropdownMenuItem<String>(
                    value: '${c['id']}', child: Text('${c['name']}')),
            ],
            onChanged: (v) => setState(() => _classId = v ?? _classId),
          ),
        const SizedBox(height: 16),
        const SectionHead('Assign teacher'),
        if (_teachers.isEmpty)
          Text('No teachers found.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant))
        else
          SectionCard(
            flat: true,
            children: [
              for (var i = 0; i < _teachers.length; i++)
                M3ListItem(
                  icon: Icons.person_outline,
                  title: '${_teachers[i]['fullName'] ?? _teachers[i]['name']}',
                  subtitle: ((_teachers[i]['assignedClasses'] as List?) ?? const [])
                      .isEmpty
                      ? 'No class yet'
                      : (_teachers[i]['assignedClasses'] as List).join(', '),
                  tone: i + 1,
                  trailing: ChoiceChip(
                    label: Text(
                        _teacherId == '${_teachers[i]['id']}' ? 'Selected' : 'Select'),
                    selected: _teacherId == '${_teachers[i]['id']}',
                    onSelected: (_) =>
                        setState(() => _teacherId = '${_teachers[i]['id']}'),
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
                '${_selectedClassName ?? 'Class'} → ${_selectedTeacherName ?? 'Teacher'}',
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
          onPressed: _saving ? null : _save,
          icon: _saving
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : const Icon(Icons.check),
          label: Text(_saving ? 'Assigning…' : 'Assign class teacher'),
        ),
      ],
    );
  }
}

/// Share Web App Link quick action — port of the prototype's `share` sheet:
/// copyable public link, share targets, and an optional link-expiry switch.
class ShareWebAppLinkScreen extends StatefulWidget {
  const ShareWebAppLinkScreen({super.key, required this.api});
  final Api api;

  @override
  State<ShareWebAppLinkScreen> createState() => _ShareWebAppLinkState();
}

class _ShareWebAppLinkState extends State<ShareWebAppLinkScreen> {
  String _url = 'Loading…';
  bool _loading = true;
  String? _error;
  bool _expiry = false;
  int _expiryDays = 7;
  String? _expiresAt;
  bool _saving = false;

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
      final d = await widget.api.schoolShareLink();
      if (!mounted) return;
      setState(() {
        _url = d['url'] as String? ?? '…';
        _expiry = d['expiryEnabled'] == true;
        _expiryDays = (d['expiryDays'] as num?)?.toInt() ?? 7;
        _expiresAt = d['expiresAt'] as String?;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Link load failed — retry';
      });
    }
  }

  Future<void> _saveExpiry(bool enabled) async {
    setState(() {
      _saving = true;
      _expiry = enabled;
    });
    try {
      final d = await widget.api
          .updateSchoolShareLink({'expiryEnabled': enabled, 'expiryDays': _expiryDays});
      if (!mounted) return;
      setState(() {
        _expiresAt = d['expiresAt'] as String?;
        _expiryDays = (d['expiryDays'] as num?)?.toInt() ?? _expiryDays;
        _saving = false;
      });
      _toast(enabled ? 'Link expiry enabled' : 'Link expiry disabled');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _expiry = !enabled;
        _saving = false;
      });
      _toast('Expiry update failed');
    }
  }

  void _toast(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg),
      duration: const Duration(seconds: 3),
    ));
  }

  Future<void> _copy() async {
    await Clipboard.setData(ClipboardData(text: _url));
    _toast('Link copied');
  }

  String get _expirySub {
    if (!_expiry) return 'Disable access after $_expiryDays days';
    if (_expiresAt != null) {
      final t = DateTime.tryParse(_expiresAt!);
      if (t != null) {
        final d = '${t.day}/${t.month}/${t.year}';
        return 'Link expires $d';
      }
    }
    return 'Disable access after $_expiryDays days';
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
            if (_loading)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 14),
                child: Center(
                  child: SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(strokeWidth: 2, color: cs.primary),
                  ),
                ),
              )
            else if (_error != null)
              Row(
                children: [
                  Expanded(
                    child: Text(_error!,
                        style: TextStyle(fontSize: M3Type.small, color: cs.error)),
                  ),
                  TextButton(onPressed: _load, child: const Text('Retry')),
                ],
              )
            else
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
                      Text(_expirySub,
                          style: TextStyle(
                              fontSize: M3Type.small,
                              color: cs.onSurfaceVariant)),
                    ],
                  ),
                ),
                if (_saving)
                  const Padding(
                    padding: EdgeInsets.all(6),
                    child: SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                else
                  Switch(value: _expiry, onChanged: _saveExpiry),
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
