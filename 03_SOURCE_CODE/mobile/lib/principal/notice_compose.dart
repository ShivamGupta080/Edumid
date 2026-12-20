import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'voice_stub.dart' if (dart.library.js_interop) 'voice_web.dart';
import 'principal_widgets.dart';

/// Builds the honest attachment-failure message: a user-friendly prefix plus
/// the real reason (HTTP status / plugin error) so a failed upload never shows
/// a silent generic line with no way to tell what went wrong.
String attachErrorText(String what, Object error) {
  var reason = error.toString().trim();
  for (final prefix in const ['Exception: ', 'ClientException: ']) {
    if (reason.startsWith(prefix)) {
      reason = reason.substring(prefix.length).trim();
      break;
    }
  }
  // A bare `Exception()` stringifies to "Exception" — no reason at all.
  if (reason == 'Exception' || reason == 'ClientException') reason = '';
  if (reason.isEmpty) return 'Could not attach $what.';
  return 'Could not attach $what: $reason';
}

/// Full-screen Add Notice compose (PR21) — matches the prototype quick-action
/// sheet (title / description / send-to / push / voice-call / call-recording)
/// plus image, PDF and voice-note attachments, a Preview screen and Publish.
class NoticeComposeScreen extends StatefulWidget {
  const NoticeComposeScreen({
    super.key,
    required this.api,
    this.onPublished,
    this.initialAttachments = const [],
  });
  final Api api;
  final VoidCallback? onPublished;

  /// Already-attached items (a resumed draft, and the seam the widget tests
  /// use to render a real attachment pill without driving a platform picker).
  final List<Map<String, dynamic>> initialAttachments;

  @override
  State<NoticeComposeScreen> createState() => _NoticeComposeScreenState();
}

class _NoticeComposeScreenState extends State<NoticeComposeScreen>
    with SingleTickerProviderStateMixin {
  final _title = TextEditingController();
  final _body = TextEditingController();
  final _recorder = AudioRecorder();

  List<dynamic> _classes = const [];
  final Set<String> _targetIds = {};
  bool _push = true;
  bool _voice = false;
  bool _recording = false;
  bool _recordEnabled = false;
  bool _busy = false;
  bool _classLoading = true;
  DateTime? _recStart;
  Timer? _recTicker;
  int _recElapsed = 0;
  bool _tts = false;
  final _ttsText = TextEditingController();
  late final AnimationController _pulseCtrl;
  final List<Map<String, dynamic>> _attachments = [];

  /// Display label per attachment kind (prototype: `file-pill`).
  static String _kindLabel(String type) => switch (type) {
        'voice' => 'voice note',
        'pdf' => 'PDF',
        'image' => 'image',
        _ => 'file',
      };

  // PR21 full targeting — full_school | class | student | teacher | staff.
  String _targetMode = 'full_school';
  List<dynamic> _students = const [];
  List<dynamic> _teachers = const [];
  List<dynamic> _staff = const [];
  bool _studentsLoading = false;
  bool _teachersLoading = false;
  bool _staffLoading = false;
  final _targetSearch = TextEditingController();

  @override
  void initState() {
    super.initState();
    _attachments.addAll(widget.initialAttachments);
    _pulseCtrl = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 700));
    _loadClasses();
  }

  @override
  void dispose() {
    _recTicker?.cancel();
    _pulseCtrl.dispose();
    _title.dispose();
    _body.dispose();
    _targetSearch.dispose();
    _ttsText.dispose();
    _recorder.dispose();
    super.dispose();
  }

  Future<void> _loadClasses() async {
    try {
      final c = await widget.api.schoolClasses();
      if (!mounted) return;
      setState(() {
        _classes = c;
        _classLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _classLoading = false);
    }
  }

  Future<void> _upload(String type, String name, Uint8List bytes,
      {int? durationSec}) async {
    setState(() => _busy = true);
    try {
      final receipt = await widget.api.uploadNoticeAsset(bytes, name, type);
      if (!mounted) return;
      setState(() {
        _attachments.add({
          'type': type,
          'assetId': receipt['assetId'],
          'name': receipt['name'] ?? name,
          'size': receipt['size'],
          if (durationSec != null) 'durationSec': durationSec,
        });
      });
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${_kindLabel(type)} attached.')));
    } catch (e) {
      if (!mounted) return;
      // Show the real reason (route + status) — a generic line hides the cause.
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(attachErrorText(_kindLabel(type), e))));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pickImage() async {
    try {
      // image_picker's web path is unreliable (canvas-backed blob URLs that
      // Chrome revokes, and a picker that can throw on file-dialog open) — use
      // the same FilePicker path as PDF/voice so all attachments share one
      // robust web implementation.
      final res = await FilePicker.platform.pickFiles(
          type: FileType.image, withData: true);
      if (res == null ||
          res.files.isEmpty ||
          res.files.first.bytes == null) {
        return;
      }
      final f = res.files.first;
      await _upload('image', f.name, f.bytes!);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Could not open the image picker.')));
      }
    }
  }

  Future<void> _pickPdf() async {
    try {
      final res = await FilePicker.platform.pickFiles(
          type: FileType.custom,
          allowedExtensions: ['pdf'],
          withData: true);
      if (res == null ||
          res.files.isEmpty ||
          res.files.first.bytes == null) {
        return;
      }
      final f = res.files.first;
      await _upload('pdf', f.name, f.bytes!);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Could not open the PDF picker.')));
      }
    }
  }

  /// Voice note: tapping offers a choice — record in-app (60s cap) OR attach an
  /// audio file. Recording is the default where available; on platforms where
  /// it is unavailable (e.g. web) the choice falls back to attaching a file.
  Future<void> _toggleRecord() async {
    if (_recording) {
      String? path;
      try {
        path = await _recorder.stop();
      } catch (_) {
        path = null;
      }
      if (!mounted) return;
      _recTicker?.cancel();
      _pulseCtrl.stop();
      setState(() => _recording = false);
      if (path != null) {
        try {
          // On web the recorder returns a blob URL (not a file path); fetch
          // its bytes via the browser fetch API (XHR cannot fetch blob: URLs).
          // On native read the temp file directly.
          final bytes = kIsWeb
              ? await fetchBlobBytes(path)
              : await File(path).readAsBytes();
          final dur = _recStart == null
              ? null
              : DateTime.now().difference(_recStart!).inSeconds;
          await _upload('voice', 'voice-note.m4a', bytes, durationSec: dur);
        } catch (e) {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                content: Text(attachErrorText('voice note', e))));
          }
        }
      }
      return;
    }
    await _startRecording();
  }

  void _voiceUnavailableMsg() {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content:
            Text('Recording not available here — tap "Attach audio file" instead.')));
  }

  void _handleSpeak(String text) {
    if (text.trim().isEmpty) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Type something to speak.')));
      return;
    }
    bool ok;
    try {
      // speakTts reports honestly: false when the browser has no speech API
      // (it must never throw, and must never pretend it spoke).
      ok = speakTts(text);
    } catch (_) {
      ok = false;
    }
    if (!ok) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text(kIsWeb
              ? 'This browser has no speech support — nothing was spoken.'
              : 'Text-to-speech runs in the web app — nothing was spoken here.')));
      return;
    }
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('Speaking the message…')));
  }

  Future<void> _startRecording() async {
    try {
      final ok = await _recorder.hasPermission();
      if (!ok) {
        // No mic permission: on web we cannot record — tell the user to attach.
        if (kIsWeb) {
          _voiceUnavailableMsg();
          return;
        }
        await _pickVoiceFile();
        return;
      }
      // On web, record ignores the path (MediaRecorder blob); path_provider is
      // unavailable there, so skip getTemporaryDirectory entirely.
      final String path;
      if (kIsWeb) {
        path = 'voice-note.m4a';
      } else {
        final dir = await getTemporaryDirectory();
        path = '${dir.path}/edumid_voice_note.m4a';
      }
      await _recorder.start(const RecordConfig(encoder: AudioEncoder.aacLc),
          path: path);
      if (!mounted) return;
      setState(() {
        _recording = true;
        _recStart = DateTime.now();
        _recElapsed = 0;
      });
      _recTicker?.cancel();
      _recTicker = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted && _recording) setState(() => _recElapsed++);
      });
      _pulseCtrl.repeat(reverse: true);
      // Auto-stop at 60s (prototype: "up to 60 sec").
      Future.delayed(const Duration(seconds: 60), () {
        if (mounted && _recording) _toggleRecord();
      });
    } catch (_) {
      // Recording unavailable on this platform → tell user, don't silently open a picker.
      if (kIsWeb) {
        _voiceUnavailableMsg();
        return;
      }
      await _pickVoiceFile();
    }
  }

  Future<void> _pickVoiceFile() async {
    try {
      final res = await FilePicker.platform.pickFiles(
          type: FileType.audio, withData: true);
      if (res == null ||
          res.files.isEmpty ||
          res.files.first.bytes == null) {
        return;
      }
      final f = res.files.first;
      await _upload('voice', f.name, f.bytes!);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Could not open the audio picker.')));
      }
    }
  }

  void _removeAttachment(int i) => setState(() => _attachments.removeAt(i));

  void _toggleTarget(String id) => setState(() {
        if (_targetIds.contains(id)) {
          _targetIds.remove(id);
        } else {
          _targetIds.add(id);
        }
      });

  /// Switch the targeting mode; clear the selection and lazy-load the list.
  void _selectMode(String mode) {
    setState(() {
      _targetMode = mode;
      _targetIds.clear();
      _targetSearch.clear();
    });
    if (mode == 'student' && _students.isEmpty && !_studentsLoading) {
      _loadStudents();
    } else if (mode == 'teacher' && _teachers.isEmpty && !_teachersLoading) {
      _loadTeachers();
    } else if (mode == 'staff' && _staff.isEmpty && !_staffLoading) {
      _loadStaff();
    }
  }

  Future<void> _loadStudents() async {
    setState(() => _studentsLoading = true);
    try {
      final s = await widget.api.schoolStudents();
      if (!mounted) return;
      setState(() {
        _students = s;
        _studentsLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _studentsLoading = false);
    }
  }

  Future<void> _loadTeachers() async {
    setState(() => _teachersLoading = true);
    try {
      final t = await widget.api.schoolTeachers();
      if (!mounted) return;
      setState(() {
        _teachers = t;
        _teachersLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _teachersLoading = false);
    }
  }

  Future<void> _loadStaff() async {
    setState(() => _staffLoading = true);
    try {
      final s = await widget.api.schoolStaff();
      if (!mounted) return;
      setState(() {
        _staff = s;
        _staffLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _staffLoading = false);
    }
  }

  /// The 5 targeting modes: Full school / Class-wise / Student-wise /
  /// Teacher-wise / Staff-wise (PR21, matches the prototype audience chips).
  Widget _targetModeSelector(ColorScheme cs) {
    const modes = [
      ('full_school', 'Full school'),
      ('class', 'Class-wise'),
      ('student', 'Student-wise'),
      ('teacher', 'Teacher-wise'),
      ('staff', 'Staff-wise'),
    ];
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final (mode, label) in modes)
          _chip(cs, label, _targetMode == mode,
              onTap: () => _selectMode(mode)),
      ],
    );
  }

  /// Item picker for the current mode. Classes use chips (few); students /
  /// teachers / staff use a SEARCH BAR (a school can have 1000s) — the user
  /// types a name, taps a result to select it, and the selection is pinned
  /// above the results so it is never lost while refining the query.
  Widget _targetItems(ColorScheme cs) {
    if (_targetMode == 'class') return _classItems(cs);
    final (items, loading, hint, plural) = switch (_targetMode) {
      'student' => (_students, _studentsLoading, 'Search students…', 'students'),
      'teacher' => (_teachers, _teachersLoading, 'Search teachers…', 'teachers'),
      'staff' => (_staff, _staffLoading, 'Search staff…', 'staff'),
      _ => (const <dynamic>[], false, '', ''),
    };
    if (loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 8),
        child: Text('Loading…', style: TextStyle(color: Colors.grey)),
      );
    }
    final q = _targetSearch.text.trim().toLowerCase();
    final selected = items
        .where((it) => _targetIds.contains('${it['id']}'))
        .toList();
    final matched = q.isEmpty
        ? <dynamic>[]
        : items
            .where((it) =>
                !_targetIds.contains('${it['id']}') &&
                _itemLabel(_targetMode, it).toLowerCase().contains(q))
            .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          controller: _targetSearch,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            prefixIcon: const Icon(Icons.search),
            hintText: hint,
            isDense: true,
            border: const OutlineInputBorder(),
          ),
        ),
        if (selected.isNotEmpty) ...[
          const SizedBox(height: 10),
          Text('Selected (${selected.length})',
              style: TextStyle(
                  fontSize: M3Type.small,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurfaceVariant)),
          const SizedBox(height: 4),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final it in selected)
                _chip(cs, _itemLabel(_targetMode, it), true,
                    onTap: () => _toggleTarget('${it['id']}')),
            ],
          ),
        ],
        const SizedBox(height: 8),
        if (q.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Text(
                'Type above to search ${plural}${selected.isEmpty ? '' : ' or add more'}…',
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          )
        else if (matched.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Text('No ${plural} found.',
                style:
                    TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          )
        else
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final it in matched.take(40))
                _chip(cs, _itemLabel(_targetMode, it),
                    _targetIds.contains('${it['id']}'),
                    onTap: () => _toggleTarget('${it['id']}')),
              if (matched.length > 40)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text('+${matched.length - 40} more — refine your search',
                      style: TextStyle(
                          fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                ),
            ],
          ),
      ],
    );
  }

  /// Class-wise picker — classes are few, so plain chips (with a clear chip).
  Widget _classItems(ColorScheme cs) {
    if (_classLoading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 8),
        child: Text('Loading…', style: TextStyle(color: Colors.grey)),
      );
    }
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        _chip(cs, 'All classes', _targetIds.isEmpty,
            onTap: () => setState(_targetIds.clear)),
        for (final c in _classes)
          _chip(cs, '${c['name'] ?? ''}', _targetIds.contains('${c['id']}'),
              onTap: () => _toggleTarget('${c['id']}')),
      ],
    );
  }

  String _itemLabel(String mode, dynamic it) {
    if (mode == 'class') return '${it['name'] ?? ''}';
    return '${it['fullName'] ?? it['name'] ?? ''}';
  }

  Future<void> _publish() async {
    final t = _title.text.trim();
    if (t.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Enter a title to publish.')));
      return;
    }
    setState(() => _busy = true);
    try {
      await widget.api.createNotice({
        'title': t,
        'body': _body.text.trim(),
        'targetScope': _targetMode,
        'targetIds': _targetIds.toList(),
        'attachments': _attachments,
        'pushEnabled': _push,
        'voiceCallEnabled': _voice,
      });
      if (!mounted) return;
      Navigator.of(context).pop(true);
      widget.onPublished?.call();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not publish the notice.')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _preview() {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => NoticePreviewScreen(
        title: _title.text.trim(),
        body: _body.text.trim(),
        targetMode: _targetMode,
        targetIds: _targetIds,
        attachments: _attachments,
        onPublish: _publish,
      ),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('New notice'),
        actions: [
          TextButton(
            onPressed: _busy ? null : _publish,
            child: const Text('Publish'),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          TextField(
            controller: _title,
            decoration: const InputDecoration(
                labelText: 'Title',
                hintText: 'e.g. Parent-Teacher Meet',
                border: OutlineInputBorder()),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _body,
            maxLines: 3,
            decoration: const InputDecoration(
                labelText: 'Description',
                hintText: 'Write the notice details…',
                border: OutlineInputBorder()),
          ),
          const SizedBox(height: 16),
          _label(cs, 'Send to'),
          _targetModeSelector(cs),
          const SizedBox(height: 10),
          if (_targetMode != 'full_school') _targetItems(cs),
          const SizedBox(height: 8),
          Divider(height: 24, color: cs.outlineVariant),
          _toggle(cs, 'Push notification', 'Alert parents in the app',
              _push, (v) => setState(() => _push = v)),
          _toggle(cs, 'Voice call', 'Call parents & read this notice aloud',
              _voice, (v) => setState(() {
                _voice = v;
                // Voice call off → recording can't be on (sub-option).
                if (!v) _recordEnabled = false;
              })),
          _toggle(
              cs,
              'Call recording',
              'Attach a voice note to play on the call',
              _recordEnabled,
              (v) => setState(() => _recordEnabled = v)),
          if (_recordEnabled) ...[
            const SizedBox(height: 8),
            _voiceNoteArea(cs),
          ],
          const SizedBox(height: 12),
          Divider(height: 24, color: cs.outlineVariant),
          _label(cs, 'Attachments'),
          Row(
            children: [
              Expanded(
                child: _attachButton(cs, 'Image', Icons.image_outlined,
                    _pickImage),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _attachButton(
                    cs, 'PDF', Icons.picture_as_pdf_outlined, _pickPdf),
              ),
            ],
          ),
          if (_attachments.isNotEmpty) ...[
            const SizedBox(height: 10),
            for (var i = 0; i < _attachments.length; i++)
              _attachmentPill(cs, i),
          ],
          // TTS is app-only (not in the prototype) → always visible here, never
          // hidden behind the Call-recording switch.
          _ttsArea(cs),
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: PrButton('Preview',
                    icon: Icons.info_outline, onTap: _busy ? null : _preview),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: PrButton('Publish Notice',
                    icon: Icons.check_outlined,
                    onTap: _busy ? null : _publish),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _label(ColorScheme cs, String text) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Text(text,
            style: TextStyle(
                fontSize: M3Type.listSub,
                fontWeight: FontWeight.w600,
                color: cs.onSurface)),
      );

  Widget _chip(ColorScheme cs, String label, bool selected,
          {required VoidCallback onTap}) =>
      Material(
        color: selected ? cs.primary : cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(20),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(20),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            child: Text(label,
                style: TextStyle(
                    color: selected ? cs.onPrimary : cs.onSurfaceVariant,
                    fontSize: M3Type.small)),
          ),
        ),
      );

  Widget _toggle(ColorScheme cs, String title, String sub, bool value,
          ValueChanged<bool> onChanged) =>
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(title,
            style: TextStyle(
                fontSize: M3Type.listSub,
                fontWeight: FontWeight.w600,
                color: cs.onSurface)),
        subtitle: Text(sub, style: TextStyle(fontSize: M3Type.tiny)),
        value: value,
        onChanged: onChanged,
      );

  Widget _voiceNoteArea(ColorScheme cs) {
    final voice = _attachments.where((a) => a['type'] == 'voice').toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Call recording',
            style: TextStyle(
                fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 8),
        if (voice.isEmpty)
          Material(
            color: cs.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(12),
            child: InkWell(
              onTap: _busy ? null : _toggleRecord,
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    ScaleTransition(
                      scale: Tween(begin: 0.9, end: 1.2).animate(_pulseCtrl),
                      child: Icon(_recording ? Icons.stop : Icons.mic,
                          color: _recording ? cs.error : cs.primary),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                              _recording
                                  ? 'Recording… ${_recElapsed}s — tap to stop'
                                  : 'Tap to record voice note',
                              style: TextStyle(
                                  fontSize: M3Type.listSub,
                                  fontWeight: FontWeight.w600,
                                  color: cs.onSurface)),
                          Text(
                              _recording
                                  ? 'Listening · tap stop to attach'
                                  : 'Plays when the user answers · up to 60 sec',
                              style: TextStyle(
                                  fontSize: M3Type.tiny,
                                  color: cs.onSurfaceVariant)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          )
        else ...[
          for (final v in voice) _attachmentPill(cs, _attachments.indexOf(v)),
          PrActionChip('Record again', icon: Icons.replay, onTap: _toggleRecord),
          PrActionChip('Attach audio file', icon: Icons.attach_file,
              onTap: _pickVoiceFile),
        ],
        const SizedBox(height: 8),
        if (voice.isEmpty)
          _attachButton(cs, 'Attach audio file', Icons.attach_file, _pickVoiceFile),
      ],
    );
  }

  /// Text-to-speech (app-only — the prototype has no TTS control). It sits in
  /// the always-visible Attachments section, NOT inside `Call recording`, so a
  /// user who never switches call recording on still finds it.
  Widget _ttsArea(ColorScheme cs) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 10),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          dense: true,
          value: _tts,
          onChanged: (v) => setState(() => _tts = v),
          title: Text('Text to speech',
              style: TextStyle(
                  fontSize: M3Type.small, fontWeight: FontWeight.w600)),
          subtitle: Text('Type the message — we speak it aloud',
              style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          secondary: Icon(Icons.record_voice_over, color: cs.primary, size: 20),
        ),
        if (_tts) ...[
          TextField(
            controller: _ttsText,
            minLines: 2,
            maxLines: 4,
            decoration: InputDecoration(
              hintText: 'Type the voice message…',
              border: const OutlineInputBorder(),
              contentPadding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            ),
          ),
          const SizedBox(height: 8),
          PrActionChip('Speak aloud', icon: Icons.volume_up,
              onTap: () => _handleSpeak(_ttsText.text)),
        ],
      ],
    );
  }

  Widget _attachButton(ColorScheme cs, String label, IconData icon,
          VoidCallback onTap) =>
      Material(
        color: cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          onTap: _busy ? null : onTap,
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: 18, color: cs.primary),
                const SizedBox(width: 6),
                Text(label,
                    style: TextStyle(
                        fontSize: M3Type.small,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ],
            ),
          ),
        ),
      );

  Widget _attachmentPill(ColorScheme cs, int i) {
    final a = _attachments[i];
    final t = '${a['type'] ?? ''}';
    final icon = t == 'image'
        ? Icons.image_outlined
        : t == 'pdf'
            ? Icons.picture_as_pdf_outlined
            : Icons.mic;
    final dur = a['durationSec'];
    // Prototype wording (`principal_app_prototype.html:9285`):
    // "Voice note · 0:12 · plays on every call".
    final sub = dur != null
        ? 'Voice note · ${_fmtDur(dur)} · plays on every call'
        : '${a['name'] ?? t} · ${_fmtSize(a['size'])}';
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        children: [
          Icon(icon, size: 20, color: cs.primary),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${a['name'] ?? t}',
                    style: TextStyle(
                        fontSize: M3Type.small,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(sub,
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.close, size: 18),
            onPressed: () => _removeAttachment(i),
          ),
        ],
      ),
    );
  }

  /// `m:ss` — the prototype's clip duration format ("0:12").
  String _fmtDur(Object? sec) {
    final s = sec is num ? sec.toInt() : 0;
    return '${s ~/ 60}:${(s % 60).toString().padLeft(2, '0')}';
  }

  String _fmtSize(Object? size) {
    final n = size is num ? size.toDouble() : 0;
    if (n <= 0) return '';
    if (n < 1024) return '${n.round()} B';
    if (n < 1024 * 1024) return '${(n / 1024).toStringAsFixed(1)} KB';
    return '${(n / (1024 * 1024)).toStringAsFixed(1)} MB';
  }
}

/// Preview screen — shows the composed notice and offers Publish.
class NoticePreviewScreen extends StatelessWidget {
  const NoticePreviewScreen({
    super.key,
    required this.title,
    required this.body,
    required this.targetMode,
    required this.targetIds,
    required this.attachments,
    required this.onPublish,
  });

  final String title;
  final String body;
  final String targetMode;
  final Set<String> targetIds;
  final List<Map<String, dynamic>> attachments;
  final VoidCallback onPublish;

  String get _targetLabel {
    if (targetIds.isEmpty) {
      return switch (targetMode) {
        'full_school' => 'Full school',
        'class' => 'All classes',
        'student' => 'All students',
        'teacher' => 'All teachers',
        'staff' => 'All staff',
        _ => 'All',
      };
    }
    final scope = switch (targetMode) {
      'class' => 'class(es)',
      'student' => 'student(s)',
      'teacher' => 'teacher(s)',
      'staff' => 'staff',
      _ => 'target(s)',
    };
    return '${targetIds.length} $scope';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Preview notice')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          SectionCard(
            flat: true,
            children: [
              Text(title.isEmpty ? 'Untitled notice' : title,
                  style: TextStyle(
                      fontSize: M3Type.listTitle,
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface)),
              if (body.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(body, style: TextStyle(fontSize: M3Type.small)),
              ],
              const SizedBox(height: 12),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  StatusChip(_targetLabel, dot: true),
                  if (attachments.isNotEmpty)
                    StatusChip('${attachments.length} attachment(s)', dot: true),
                ],
              ),
              if (attachments.isNotEmpty) ...[
                const SizedBox(height: 10),
                for (final a in attachments)
                  Row(
                    children: [
                      Icon(
                        '${a['type']}' == 'image'
                            ? Icons.image_outlined
                            : '${a['type']}' == 'pdf'
                                ? Icons.picture_as_pdf_outlined
                                : Icons.mic,
                        size: 16,
                        color: cs.primary,
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text('${a['name'] ?? a['type']}',
                            style: TextStyle(fontSize: M3Type.tiny)),
                      ),
                    ],
                  ),
              ],
            ],
          ),
          const SizedBox(height: 20),
          PrButton('Publish Notice',
              icon: Icons.check_outlined, onTap: onPublish),
        ],
      ),
    );
  }
}
