import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';

import 'local_db.dart';
import 'student_record.dart';

/// Offline capture screen (M7). Takes a photo locally via image_picker and
/// stores a record in the local DB with a client-generated UUID + idempotency
/// key, status Pending. Nothing is sent to the server here; "Sync now" does
/// that. The app never decides authorization and never sends a role.
class CaptureScreen extends StatefulWidget {
  const CaptureScreen({super.key, required this.db});
  final LocalDb db;
  @override
  State<CaptureScreen> createState() => _CaptureScreenState();
}

class _CaptureScreenState extends State<CaptureScreen> {
  final _formKey = GlobalKey<FormState>();
  final _admission = TextEditingController();
  final _fullName = TextEditingController();
  final _roll = TextEditingController();
  final _picker = ImagePicker();
  String? _photoPath;
  bool _busy = false;

  @override
  void dispose() {
    _admission.dispose();
    _fullName.dispose();
    _roll.dispose();
    super.dispose();
  }

  Future<void> _takePhoto() async {
    final XFile? photo = await _picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 80,
    );
    if (photo == null) return;
    setState(() => _photoPath = photo.path);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _busy = true);
    final uuid = const Uuid().v4();
    final record = StudentRecord(
      clientUuid: uuid,
      // The UUID doubles as the idempotency key, so a replay of the same
      // record upserts rather than duplicating (C43).
      idempotencyKey: uuid,
      admissionNo: _admission.text.trim(),
      fullName: _fullName.text.trim(),
      rollNo: _roll.text.trim().isEmpty ? null : _roll.text.trim(),
      profilePath: _photoPath,
      status: SyncStatus.pending,
    );
    await widget.db.insert(record);
    if (!mounted) return;
    Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Capture student')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Center(
              child: _photoPath == null
                  ? OutlinedButton.icon(
                      onPressed: _takePhoto,
                      icon: const Icon(Icons.camera_alt),
                      label: const Text('Take photo'),
                    )
                  : Column(children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: Image.file(
                          File(_photoPath!),
                          height: 180,
                          fit: BoxFit.cover,
                        ),
                      ),
                      TextButton(
                        onPressed: _takePhoto,
                        child: const Text('Retake'),
                      ),
                    ]),
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _admission,
              decoration: const InputDecoration(labelText: 'Admission no'),
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? 'Required' : null,
            ),
            TextFormField(
              controller: _fullName,
              decoration: const InputDecoration(labelText: 'Full name'),
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? 'Required' : null,
            ),
            TextFormField(
              controller: _roll,
              decoration: const InputDecoration(labelText: 'Roll no (optional)'),
            ),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: _busy ? null : _save,
              child: _busy
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Save offline'),
            ),
            const SizedBox(height: 8),
            const Text(
              'Saved on-device as Pending. Use "Sync now" on the roster to push it.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12),
            ),
          ],
        ),
      ),
    );
  }
}
