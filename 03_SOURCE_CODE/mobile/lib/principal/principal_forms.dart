import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_data.dart';
import 'principal_widgets.dart';

/// A labelled form field (`.field` / `.f-label` / `.f-box`).
class PrField extends StatelessWidget {
  const PrField({
    super.key,
    required this.label,
    required this.child,
    this.required = false,
  });

  final String label;
  final Widget child;
  final bool required;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('$label${required ? ' *' : ''}',
              style: TextStyle(
                  fontSize: M3Type.listSub,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface)),
          const SizedBox(height: 6),
          child,
        ],
      ),
    );
  }
}

/// A bordered input box (`.f-box`).
Widget prInput(BuildContext context, TextEditingController ctrl,
    {String hint = '', IconData? icon, bool obscure = false, int maxLines = 1}) {
  final cs = Theme.of(context).colorScheme;
  return TextField(
    controller: ctrl,
    obscureText: obscure,
    maxLines: maxLines,
    decoration: InputDecoration(
      hintText: hint,
      prefixIcon: icon == null ? null : Icon(icon, size: 20),
      filled: true,
      fillColor: cs.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: cs.outlineVariant),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: cs.outlineVariant),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: cs.primary, width: 1.6),
      ),
    ),
  );
}

/// A form group card (`.card` with a group title + icon).
class PrFormGroup extends StatelessWidget {
  const PrFormGroup({super.key, required this.title, required this.icon, required this.children});
  final String title;
  final IconData icon;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return SectionCard(
      flat: false,
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Icon(icon, size: 18, color: cs.primary),
            const SizedBox(width: 8),
            Text(title,
                style: TextStyle(
                    fontSize: M3Type.listTitle,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
          ],
        ),
        const SizedBox(height: 12),
        ...children,
      ],
    );
  }
}

/// NEW STUDENT (`newstudent`): the school admission form, submitted to
/// `POST /school/students` (createStudent). Success navigates back to the
/// roster and refreshes it.
class NewStudentScreen extends StatefulWidget {
  const NewStudentScreen({super.key, required this.api, required this.onDone});
  final Api api;
  final VoidCallback onDone;

  @override
  State<NewStudentScreen> createState() => _NewStudentScreenState();
}

class _NewStudentScreenState extends State<NewStudentScreen> {
  final _name = TextEditingController();
  final _guardian = TextEditingController();
  final _blood = TextEditingController();
  final _phone = TextEditingController();
  String _gender = 'Male';
  bool _submitting = false;
  String? _error;
  // Class / Section select (prototype `.f-select`): every ACTIVE class in the
  // school, shown as "Class <name> - <section>". Value = the class id, so the
  // student is created INTO that class (backend persists class_id on create).
  List<Map<String, dynamic>> _classes = [];
  String? _classId; // null = "No class (assign later)"
  bool _loadingClasses = true;

  @override
  void initState() {
    super.initState();
    _loadClasses();
  }

  Future<void> _loadClasses() async {
    try {
      final list = await widget.api.schoolClasses();
      if (!mounted) return;
      setState(() {
        _classes = list
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _loadingClasses = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loadingClasses = false);
    }
  }

  String _classLabel(Map<String, dynamic> c) {
    final name = (c['name'] ?? '') as String;
    final scope = (c['classScope'] ?? '') as String;
    return scope.isEmpty ? 'Class $name' : 'Class $name - $scope';
  }

  @override
  void dispose() {
    _name.dispose(); _guardian.dispose();
    _blood.dispose(); _phone.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'Full name is required.');
      return;
    }
    setState(() { _submitting = true; _error = null; });
    try {
      await widget.api.createStudent({
        'admissionNo': 'ADM-${2100 + (DateTime.now().millisecondsSinceEpoch % 900)}',
        'fullName': _name.text.trim(),
        'rollNo': 0,
        'gender': _gender,
        'guardian': _guardian.text.trim(),
        'bloodGroup': _blood.text.trim(),
        if (_classId != null) 'classId': _classId,
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Student added to the school record.')),
      );
      widget.onDone();
    } catch (e) {
      if (!mounted) return;
      setState(() { _submitting = false; _error = 'Could not save the student. $e'; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Text(
          'Add a student to the school record. Fields shown here follow the Form Settings (Students tab). Admission No. is protected (C24).',
          style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 10),
        Align(
          alignment: Alignment.centerLeft,
          child: PrActionChip('Bulk import (CSV)', icon: Icons.upload_file_outlined,
              onTap: () => showBlockedDialog(context, 'Bulk import',
                  'Bulk import is the vendor/client capture flow (POST /clients/:clientId/imports/students). The school app has no import endpoint, so no students are imported. Add students one at a time with this form.')),
        ),
        const SizedBox(height: 12),
        if (_error != null) ...[PrError(message: _error!, onRetry: _submit), const SizedBox(height: 8)],
        PrFormGroup(title: 'Mandatory Details', icon: Icons.badge_outlined, children: [
          PrField(
            label: 'Admission No. (Auto)',
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: cs.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text('ADM-${2100 + (DateTime.now().millisecondsSinceEpoch % 900)}',
                  style: TextStyle(fontSize: M3Type.body, color: cs.onSurfaceVariant)),
            ),
          ),
          PrField(label: 'Full Name', required: true,
              child: prInput(context, _name, hint: 'Student full name')),
          PrField(label: 'Class / Section',
              child: _loadingClasses
                  ? prInput(context, TextEditingController(), hint: 'Loading classes…')
                  : DropdownButtonFormField<String>(
                      value: _classId,
                      isExpanded: true,
                      decoration: InputDecoration(
                          hintText: _classes.isEmpty ? 'No classes yet — add a class first' : 'Select class'),
                      items: [
                        const DropdownMenuItem<String>(
                            value: null, child: Text('No class (assign later)')),
                        for (final c in _classes)
                          DropdownMenuItem<String>(
                              value: c['id'] as String?, child: Text(_classLabel(c))),
                      ],
                      onChanged: (v) => setState(() => _classId = v),
                    )),
          PrField(label: 'Parent Phone',
              child: prInput(context, _phone, hint: '10-digit number', icon: Icons.phone_outlined)),
        ]),
        const SizedBox(height: 12),
        PrFormGroup(title: 'Personal Details', icon: Icons.person_outline, children: [
          PrField(
            label: 'Gender',
            child: Row(
              children: [
                for (final g in ['Male', 'Female', 'Other'])
                  Padding(
                    padding: const EdgeInsets.only(right: 16),
                    child: Row(
                      children: [
                        Radio<String>(
                          value: g,
                          groupValue: _gender,
                          onChanged: (v) => setState(() => _gender = v!),
                        ),
                        Text(g, style: TextStyle(fontSize: M3Type.body, color: cs.onSurface)),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          PrField(label: 'Blood Group',
              child: prInput(context, _blood, hint: 'e.g. B+')),
          PrField(label: 'Guardian / Father Name',
              child: prInput(context, _guardian, hint: 'Guardian full name')),
        ]),
        const SizedBox(height: 12),
        SectionCard(
          flat: false,
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Icon(Icons.info_outline, size: 18, color: cs.primary),
                const SizedBox(width: 8),
                Text('School Details',
                    style: TextStyle(
                        fontSize: M3Type.listTitle,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
              ],
            ),
            const SizedBox(height: 6),
            Text('Session ${PrData.academicYear} · Boarding, transport & house fields are optional.',
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ],
        ),
        const SizedBox(height: 16),
        PrButton('Save student',
            icon: Icons.task_alt_outlined,
            onTap: _submitting ? null : _submit),
        const SizedBox(height: 8),
        PrButton('Cancel', onTap: widget.onDone, outlined: true),
        const SizedBox(height: 16),
      ],
    );
  }
}

/// Shared base for the NEW TEACHER / NEW STAFF onboarding forms.
class NewMemberScreen extends StatefulWidget {
  const NewMemberScreen({super.key, required this.api, required this.kind, required this.onDone});
  final Api api;
  final String kind; // 'teacher' | 'staff'
  final VoidCallback onDone;

  @override
  State<NewMemberScreen> createState() => _NewMemberScreenState();
}

class _NewMemberScreenState extends State<NewMemberScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _extra = TextEditingController();
  bool _submitting = false;
  String? _error;

  bool get _isTeacher => widget.kind == 'teacher';

  @override
  void dispose() {
    _name.dispose(); _email.dispose(); _phone.dispose();
    _password.dispose(); _extra.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_name.text.trim().isEmpty || _email.text.trim().isEmpty || _phone.text.trim().isEmpty) {
      setState(() => _error = 'Full name, email and mobile number are required.');
      return;
    }
    setState(() { _submitting = true; _error = null; });
    try {
      final body = {
        'fullName': _name.text.trim(),
        'email': _email.text.trim(),
        'phone': _phone.text.trim(),
        'password': _password.text.trim().isEmpty ? 'Edumid@2026' : _password.text.trim(),
      };
      if (_isTeacher) {
        await widget.api.createTeacher(body);
      } else {
        await widget.api.createStaff(body);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('${_isTeacher ? 'Teacher' : 'Staff member'} added to the school record.')));
      widget.onDone();
    } catch (e) {
      if (!mounted) return;
      setState(() { _submitting = false; _error = 'Could not save. $e'; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final blurb = _isTeacher
        ? 'Add a faculty member to the school record. Employee ID is protected (C24).'
        : 'Add a non-teaching staff member to the school record. Staff ID is protected (C24).';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Text(blurb, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
        const SizedBox(height: 12),
        if (_error != null) ...[PrError(message: _error!, onRetry: _submit), const SizedBox(height: 8)],
        PrFormGroup(
          title: 'Member Details',
          icon: _isTeacher ? Icons.supervisor_account_outlined : Icons.work_outline,
          children: [
            PrField(label: _isTeacher ? 'Employee ID' : 'Staff ID',
                child: prInput(context, _extra, hint: _isTeacher ? 'TCH-0000' : 'STF-0000')),
            PrField(label: 'Full Name', required: true,
                child: prInput(context, _name, hint: 'Full name')),
            if (_isTeacher)
              PrField(label: 'Assigned Classes',
                  child: prInput(context, TextEditingController(), hint: 'e.g. 6A, 6B')),
            PrField(label: 'Mobile number', required: true,
                child: prInput(context, _phone, hint: '10-digit number', icon: Icons.phone_outlined)),
            PrField(label: 'Email', required: true,
                child: prInput(context, _email, hint: 'name@yourdomain.com', icon: Icons.mail_outline)),
            PrField(label: 'Password',
                child: prInput(context, _password, hint: 'Leave blank for default', obscure: true)),
          ],
        ),
        const SizedBox(height: 16),
        PrButton('Save ${_isTeacher ? 'teacher' : 'staff member'}',
            icon: Icons.task_alt_outlined, onTap: _submitting ? null : _submit),
        const SizedBox(height: 8),
        PrButton('Cancel', onTap: widget.onDone, outlined: true),
        const SizedBox(height: 16),
      ],
    );
  }
}
