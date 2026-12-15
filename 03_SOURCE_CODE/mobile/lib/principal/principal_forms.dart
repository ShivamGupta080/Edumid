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
  const NewStudentScreen(
      {super.key, required this.api, required this.onDone, this.onBulk});
  final Api api;
  final VoidCallback onDone;

  /// When set, shows the "Bulk import" entry that opens the shared
  /// [BulkUploadScreen] for this section (school-side roles with Add perm).
  final VoidCallback? onBulk;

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
              onTap: widget.onBulk ??
                  () => showBlockedDialog(context, 'Bulk import',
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
  const NewMemberScreen(
      {super.key,
      required this.api,
      required this.kind,
      required this.onDone,
      this.onBulk});
  final Api api;
  final String kind; // 'teacher' | 'staff'
  final VoidCallback onDone;

  /// When set, shows the "Bulk import" entry that opens the shared
  /// [BulkUploadScreen] for this section (school-side roles with Add perm).
  final VoidCallback? onBulk;

  @override
  State<NewMemberScreen> createState() => _NewMemberScreenState();
}

class _NewMemberScreenState extends State<NewMemberScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  // Profile fields (prototype fs.fields.teacher / fs.fields.staff).
  final _memberId = TextEditingController(); // Employee ID | Staff ID (C24 protected)
  final _designation = TextEditingController();
  final _subjects = TextEditingController();
  final _qual = TextEditingController();
  final _spec = TextEditingController();
  final _exp = TextEditingController();
  final _doj = TextEditingController();
  final _address = TextEditingController();
  final _blood = TextEditingController();
  final _ecName = TextEditingController();
  final _ecPhone = TextEditingController();
  final _role = TextEditingController();
  final _dept = TextEditingController();
  final _empType = TextEditingController();
  final _workLoc = TextEditingController();
  final _shift = TextEditingController();

  bool _submitting = false;
  String? _error;

  bool get _isTeacher => widget.kind == 'teacher';

  // Teacher / Staff assigned classes (multi-select, from GET /school/classes).
  List<Map<String, dynamic>> _classes = [];
  final Set<String> _selectedClassIds = {};
  bool _loadingClasses = true;

  static const _designations = ['TGT', 'PGT', 'PRT', 'Head of Dept', 'Vice Principal'];
  static const _teacherQuals = ['B.Ed', 'M.Ed', 'PhD', 'Graduate', 'Post Graduate'];
  static const _bloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  static const _staffRoles = [
    'Librarian', 'Lab Assistant', 'Office Clerk', 'Accountant',
    'Reception', 'Security', 'Driver', 'Peon',
  ];
  static const _staffDepts = [
    'Administration', 'Accounts', 'Library', 'Laboratory',
    'Transport', 'Security', 'Housekeeping', 'Kitchen',
  ];
  static const _empTypes = ['Full-time', 'Part-time', 'Contract', 'Temporary'];
  static const _shifts = ['Day', 'Night', 'Flexible'];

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
    _name.dispose(); _email.dispose(); _phone.dispose(); _password.dispose();
    _memberId.dispose(); _designation.dispose(); _subjects.dispose();
    _qual.dispose(); _spec.dispose(); _exp.dispose(); _doj.dispose();
    _address.dispose(); _blood.dispose(); _ecName.dispose(); _ecPhone.dispose();
    _role.dispose(); _dept.dispose(); _empType.dispose(); _workLoc.dispose(); _shift.dispose();
    super.dispose();
  }

  /// A dropdown styled like the other form inputs (`.f-select`).
  Widget _dd(BuildContext context, List<String> options, TextEditingController ctrl,
      {String hint = 'Select'}) {
    final cs = Theme.of(context).colorScheme;
    return DropdownButtonFormField<String>(
      value: ctrl.text.isEmpty ? null : ctrl.text,
      isExpanded: true,
      decoration: InputDecoration(
        hintText: hint,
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
      items: [
        for (final o in options)
          DropdownMenuItem<String>(value: o, child: Text(o)),
      ],
      onChanged: (v) => setState(() => ctrl.text = v ?? ''),
    );
  }

  Future<void> _submit() async {
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'Full name is required.');
      return;
    }
    if (_phone.text.trim().isEmpty) {
      setState(() => _error = 'Mobile number is required.');
      return;
    }
    if (_email.text.trim().isEmpty) {
      setState(() => _error = 'Email is required (it is the login id).');
      return;
    }
    setState(() { _submitting = true; _error = null; });
    try {
      final body = <String, dynamic>{
        'fullName': _name.text.trim(),
        'email': _email.text.trim(),
        'phone': _phone.text.trim(),
        'password': _password.text.trim().isEmpty ? 'Edumid@2026' : _password.text.trim(),
        'memberId': _memberId.text.trim(),
        'qualification': _qual.text.trim(),
        'experience': _exp.text.trim(),
        'dateOfJoining': _doj.text.trim(),
        'bloodGroup': _blood.text.trim(),
        'address': _address.text.trim(),
        'emergencyContactName': _ecName.text.trim(),
        'emergencyContactPhone': _ecPhone.text.trim(),
      };
      if (_isTeacher) {
        body['designation'] = _designation.text.trim();
        body['subjects'] = _subjects.text.trim();
        body['specialization'] = _spec.text.trim();
        if (_selectedClassIds.isNotEmpty) body['classIds'] = _selectedClassIds.toList();
        await widget.api.createTeacher(body);
      } else {
        body['role'] = _role.text.trim();
        body['department'] = _dept.text.trim();
        body['employmentType'] = _empType.text.trim();
        body['workLocation'] = _workLoc.text.trim();
        body['shift'] = _shift.text.trim();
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
        ? 'Add a faculty member to the school record. Employee ID is protected (C24). Fields follow the Form Settings (Teachers tab).'
        : 'Add a non-teaching staff member to the school record. Staff ID is protected (C24). Fields follow the Form Settings (Staff tab).';
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Text(blurb, style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        if (widget.onBulk != null)
          Align(
            alignment: Alignment.centerLeft,
            child: PrActionChip('Bulk import (CSV)', icon: Icons.upload_file_outlined,
                onTap: widget.onBulk!),
          ),
        const SizedBox(height: 12),
        if (_error != null) ...[PrError(message: _error!, onRetry: _submit), const SizedBox(height: 8)],
        // ── Member Details ──────────────────────────────────────────────
        PrFormGroup(
          title: 'Member Details',
          icon: _isTeacher ? Icons.supervisor_account_outlined : Icons.work_outline,
          children: [
            PrField(label: _isTeacher ? 'Employee ID' : 'Staff ID', required: true,
                child: prInput(context, _memberId, hint: _isTeacher ? 'TCH-0000' : 'STF-0000')),
            PrField(label: 'Full Name', required: true,
                child: prInput(context, _name, hint: 'Full name')),
            if (_isTeacher) ...[
              PrField(label: 'Designation',
                  child: _dd(context, _designations, _designation, hint: 'Select designation')),
              PrField(label: 'Subjects',
                  child: prInput(context, _subjects, hint: 'e.g. Maths, Science')),
              PrField(label: 'Assigned Classes',
                  child: _loadingClasses
                      ? prInput(context, TextEditingController(), hint: 'Loading classes…')
                      : _classes.isEmpty
                          ? prInput(context, TextEditingController(), hint: 'No classes yet — add a class first')
                          : SectionCard(
                              flat: false,
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              children: [
                                for (final c in _classes)
                                  CheckboxListTile(
                                    dense: true,
                                    contentPadding: EdgeInsets.zero,
                                    controlAffinity: ListTileControlAffinity.leading,
                                    title: Text(_classLabel(c),
                                        style: TextStyle(fontSize: M3Type.body, color: cs.onSurface)),
                                    value: _selectedClassIds.contains(c['id']),
                                    onChanged: (v) => setState(() {
                                      if (v == true) {
                                        _selectedClassIds.add(c['id'] as String);
                                      } else {
                                        _selectedClassIds.remove(c['id']);
                                      }
                                    }),
                                  ),
                              ],
                            )),
            ],
            PrField(label: 'Mobile number', required: true,
                child: prInput(context, _phone, hint: '10-digit number', icon: Icons.phone_outlined)),
            PrField(label: 'Email', required: true,
                child: prInput(context, _email, hint: 'name@yourdomain.com', icon: Icons.mail_outline)),
            PrField(label: 'Password',
                child: prInput(context, _password, hint: 'Leave blank for default', obscure: true)),
          ],
        ),
        const SizedBox(height: 12),
        // ── Qualification & Experience / Employment Details ────────────
        PrFormGroup(
          title: _isTeacher ? 'Qualification & Experience' : 'Employment Details',
          icon: Icons.school_outlined,
          children: [
            if (_isTeacher) ...[
              PrField(label: 'Qualification',
                  child: _dd(context, _teacherQuals, _qual, hint: 'Select qualification')),
              PrField(label: 'Specialization',
                  child: prInput(context, _spec, hint: 'e.g. Mathematics')),
            ] else ...[
              PrField(label: 'Qualification',
                  child: prInput(context, _qual, hint: 'e.g. Graduate, B.Com')),
              PrField(label: 'Role / Designation', required: true,
                  child: _dd(context, _staffRoles, _role, hint: 'Select role')),
              PrField(label: 'Department / Duty',
                  child: _dd(context, _staffDepts, _dept, hint: 'Select department')),
              PrField(label: 'Employment Type',
                  child: _dd(context, _empTypes, _empType, hint: 'Select type')),
              PrField(label: 'Work Location',
                  child: prInput(context, _workLoc, hint: 'e.g. Main campus, Block B')),
            ],
            PrField(label: 'Experience (years)',
                child: prInput(context, _exp, hint: 'e.g. 5', icon: Icons.timeline_outlined)),
            PrField(label: 'Date of Joining',
                child: prInput(context, _doj, hint: 'e.g. 01/04/2024', icon: Icons.event_outlined)),
          ],
        ),
        const SizedBox(height: 12),
        // ── Additional Details ─────────────────────────────────────────
        PrFormGroup(
          title: 'Additional Details',
          icon: Icons.favorite_outline,
          children: [
            PrField(label: 'Blood Group',
                child: _dd(context, _bloodGroups, _blood, hint: 'Select blood group')),
            if (!_isTeacher)
              PrField(label: 'Shift Timing',
                  child: _dd(context, _shifts, _shift, hint: 'Select shift')),
            PrField(label: 'Address',
                child: prInput(context, _address, hint: 'Residential address', maxLines: 2)),
            PrField(label: 'Emergency Contact Name',
                child: prInput(context, _ecName, hint: 'e.g. Family member')),
            PrField(label: 'Emergency Contact Phone',
                child: prInput(context, _ecPhone, hint: '10-digit number', icon: Icons.phone_outlined)),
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
