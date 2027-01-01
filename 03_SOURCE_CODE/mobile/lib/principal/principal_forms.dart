import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_formsettings.dart';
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

/// Returns the field with key [k] in [fields], or null if absent (so a stale
/// saved settings doc can't crash the form).
FsField? _fsByKey(List<FsField> fields, String k) {
  for (final f in fields) {
    if (f.k == k) return f;
  }
  return null;
}

/// ── What the school write API persists (BW2) ─────────────────────────────────
/// BW2 extended `CreateStudentDto` (school-data.service.ts) with the whole
/// New-Student form: religion / caste / subcaste / fatherName + fatherWhatsapp /
/// motherName + motherMobile + motherWhatsapp / email / address / aadhaar /
/// session / rfid / boarding / transport / house / busRoute / busNo / photo /
/// customFields. `profileFromDto` stores them in `students` / `students.profile`
/// and `GET /school/students` projects them back, so NOTHING typed in the form
/// is dropped on the wire any more.
///
/// Form-Settings key → CreateStudentDto key (every prototype field has a column):
const kStudentDtoKey = <String, String>{
  'religion': 'religion',
  'caste': 'caste',
  'subcaste': 'subcaste',
  'father': 'fatherName',
  'father_wa': 'fatherWhatsapp',
  'mother': 'motherName',
  'mother_mobile': 'motherMobile',
  'mother_wa': 'motherWhatsapp',
  'email': 'email',
  'address': 'address',
  'photo': 'photo',
  'aadhaar': 'aadhaar',
  'session': 'session',
  'rfid': 'rfid',
  'board': 'boarding',
  'transport': 'transport',
  'house': 'house',
  'busRoute': 'busRoute',
  'busNo': 'busNo',
  'vehicle': 'vehicle',
};

/// Form-Settings keys the student write handles (core DTO keys + [kStudentDtoKey]).
/// Anything else a school turns on in Form Settings rides in `customFields`
/// under its own label, so a value is never silently dropped.
const kStudentStoredKeys = <String>{
  'admno', 'name', 'cls', 'pphone', 'gender', 'dob', 'blood',
  'religion', 'caste', 'subcaste', 'father', 'father_wa', 'mother',
  'mother_mobile', 'mother_wa', 'email', 'address', 'photo', 'aadhaar',
  'session', 'rfid', 'board', 'transport', 'house', 'busRoute', 'busNo',
};

/// Teacher/staff keys `POST /school/{teachers,staff}` stores: the login account
/// (fullName/email/phone/password) + the `users.profile` field list in
/// school-data.service.ts `createRoleUser` (profFields) + BW2 `customFields`
/// (Form Settings → Teachers/Staff → Additional Details).
const kMemberStoredKeys = <String>{
  'empid', 'staffid', 'name', 'classes', 'subjects', 'phone', 'email',
  'password', 'designation', 'role', 'dept', 'qualification', 'specialization',
  'experience', 'dateOfJoining', 'bloodGroup', 'address', 'emergencyName',
  'emergencyPhone', 'employmentType', 'workLocation', 'shift',
};

/// `POST /school/{teachers,staff}` REQUIRES these (createRoleUser rejects with
/// 400 VALIDATION when any is blank), so the form validates them up front.
const kMemberLoginKeys = <String>['email', 'phone', 'password'];

/// NEW STUDENT (`newstudent`) — prototype `PR_screenNewStudent`: the mode chips
/// (Single Student / Multiple Entries), the Form-Settings driven groups
/// (Mandatory / Personal / Parent / Contact & ID / School Details + Additional
/// Details custom fields) and the foot actions (Cancel · Add & next · Save).
///
/// Fields come from Form Settings (Students tab): only Show=ON fields render and
/// Required=ON fields are marked `*` and validated. Admission No. is protected
/// (C24): in AUTO mode the field is read-only and the SERVER allots the number
/// (`nextAdmissionNo`); in MANUAL mode the school types it.
///
/// Submit = real `POST /school/students` (createStudent). BW2 extended the DTO
/// with the whole form (religion, caste, subcaste, parent contacts, Aadhaar,
/// session, RFID, boarding, transport, house, bus route/no, photo, customFields)
/// and `GET /school/students` projects it back, so every value the form shows is
/// stored under its own server key.
class NewStudentScreen extends StatefulWidget {
  const NewStudentScreen(
      {super.key,
      required this.api,
      required this.onDone,
      this.onBulk,
      this.initial,
      this.isEdit = false});
  final Api api;
  final VoidCallback onDone;

  /// When set, shows the "Bulk import" entry that opens the shared
  /// [BulkUploadScreen] for this section (school-side roles with Add perm).
  final VoidCallback? onBulk;

  /// When [isEdit] is true this is the live roster row being edited. The form
  /// prefills from it and PATCHes `/school/students/:id` on save (C24 —
  /// admissionNo stays read-only, never sent).
  final Map<String, dynamic>? initial;

  /// Edit mode: the SAME Add Student builder, prefilled + PATCH instead of
  /// POST (owner rule 4 — one shared builder, no separate Edit form).
  final bool isEdit;

  @override
  State<NewStudentScreen> createState() => _NewStudentScreenState();
}

class _NewStudentScreenState extends State<NewStudentScreen> {
  final Map<String, TextEditingController> _c = {};
  String? _classId;
  bool _submitting = false;
  bool _loadingClasses = true;
  String? _error;
  FormSettings? _fs;

  /// Prototype `PR_nsMode`: 'single' | 'multi' (repeat entry).
  String _mode = 'single';

  List<Map<String, dynamic>> _classes = [];

  @override
  void initState() {
    super.initState();
    _loadClasses();
    _loadFs();
  }

  /// OWNER RULING (PR5 R3): the Add/Edit form is SERVER-FIRST — it renders
  /// the SERVER's full student field list (GET /school/forms/students,
  /// 28 fields). The device copy is only the offline fallback.
  Future<void> _loadFs() async {
    FormSettings fs;
    try {
      final flat = await widget.api.schoolFormFields('students');
      fs = FormSettings.fromFlat(flat, <String, dynamic>{'fields': const []},
          <String, dynamic>{'fields': const []});
      await FormSettingsStore.save(fs); // keep the device copy in step
    } catch (_) {
      fs = await FormSettingsStore.load();
    }
    if (!mounted) return;
    setState(() => _fs = fs);
    if (widget.isEdit) _prefill(widget.initial ?? const {});
  }

  /// Prefill the shared Add/Edit builder from the live roster/detail row.
  /// Every key is read from the server's own projection; a value the DTO does
  /// not carry stays blank (the user fills it — never an invented value).
  void _prefill(Map<String, dynamic> m) {
    String s(dynamic v) => (v == null) ? '' : v.toString();
    String first(String a, String b) => s(m[a]).isNotEmpty ? s(m[a]) : s(m[b]);
    final classId = s(m['classId']);
    if (classId.isNotEmpty) _classId = classId;
    void set_(String k, String v) {
      if (v.isNotEmpty) _ctrl(k).text = v;
    }

    set_('admno', first('admissionNo', 'admno'));
    set_('name', first('fullName', 'name'));
    final ph = first('parentMobile', 'pphone');
    set_('pphone', ph.isNotEmpty ? ph : first('fatherWhatsapp', 'motherMobile'));
    set_('gender', s(m['gender']));
    set_('dob', first('dateOfBirth', 'dob'));
    set_('blood', first('bloodGroup', 'blood'));
    set_('religion', s(m['religion']));
    set_('caste', s(m['caste']));
    set_('subcaste', s(m['subcaste']));
    final fa = first('fatherName', 'father');
    set_('father', fa.isNotEmpty ? fa : s(m['guardian']));
    set_('father_wa', s(m['fatherWhatsapp']));
    set_('mother', first('motherName', 'mother'));
    set_('mother_mobile', s(m['motherMobile']));
    set_('mother_wa', s(m['motherWhatsapp']));
    set_('email', s(m['email']));
    set_('address', s(m['address']));
    set_('photo', s(m['photo']));
    set_('aadhaar', s(m['aadhaar']));
    set_('session', s(m['session']));
    set_('rfid', s(m['rfid']));
    set_('board', s(m['boarding']));
    set_('transport', s(m['transport']));
    set_('vehicle', s(m['vehicle']));
    set_('house', s(m['house']));
    set_('busRoute', s(m['busRoute']));
    set_('busNo', s(m['busNo']));
    set_('rollNo', s(m['rollNo']));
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

  TextEditingController _ctrl(String k) => _c.putIfAbsent(k, () => TextEditingController());

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    super.dispose();
  }

  bool get _manualAdm => (_fs ?? FormSettings.defaults()).admn == 'manual';

  String get _admissionNo => _c['admno']?.text.trim() ?? '';

  Future<void> _submit({bool andNext = false}) async {
    final fs = _fs ?? FormSettings.defaults();
    if ((_c['name']?.text.trim() ?? '').isEmpty) {
      setState(() => _error = 'Full name is required.');
      return;
    }
    // Class & section follows the Form Settings Required toggle.
    final clsField = _fsByKey(fs.student, 'cls');
    if (clsField != null && clsField.on && clsField.req && _classId == null) {
      setState(() => _error = 'Class & section is required.');
      return;
    }
    // Manual admission number is validated by the server (unique per school).
    if (_manualAdm && _admissionNo.isEmpty) {
      setState(() => _error =
          'Admission Number is required in Manual mode — the school enters its own unique number.');
      return;
    }
    for (final f in fs.student) {
      if (f.on && f.req && !f.lock && f.k != 'cls' && f.k != 'admno') {
        if ((_c[f.k]?.text.trim() ?? '').isEmpty) {
          setState(() => _error = '${f.label} is required.');
          return;
        }
      }
    }
    // §D-021: DOB is mandatory for students — it derives the login password.
    // Only enforced while "View settings" keeps the field visible: a hidden
    // field cannot be typed, so demanding it would dead-end the form.
    final dobField = _fsByKey(fs.student, 'dob');
    if ((dobField == null || dobField.on) &&
        (_c['dob']?.text.trim() ?? '').isEmpty) {
      setState(() => _error = 'Date of birth is required (student login password).');
      return;
    }
    for (final c in fs.customStudent) {
      if (c.on && c.req) {
        if ((_c['c_${c.id}']?.text.trim() ?? '').isEmpty) {
          setState(() => _error = '${c.label} is required.');
          return;
        }
      }
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final father = _c['father']?.text.trim() ?? '';
      final mother = _c['mother']?.text.trim() ?? '';
      // BW2: every Form-Settings field has a CreateStudentDto key, so the form
      // value travels under its OWN server key. A field the school adds in Form
      // Settings that the DTO does not name yet rides in `customFields` under
      // its label — nothing typed is silently dropped.
      final dto = <String, dynamic>{};
      final customExtras = <String, String>{
        for (final c in fs.customStudent)
          if ((_c['c_${c.id}']?.text.trim() ?? '').isNotEmpty)
            c.label: _c['c_${c.id}']!.text.trim(),
      };
      for (final f in fs.student) {
        if (f.k == 'admno' || f.k == 'name' || f.k == 'cls') continue;
        final v = _c[f.k]?.text.trim() ?? '';
        if (v.isEmpty) continue;
        // The roster row's `photo` is a status text ("Available"/"Pending"),
        // not a photo payload — never submit it back as the photo value.
        if (f.k == 'photo' && (v == 'Available' || v == 'Pending')) continue;
        final dtoKey = kStudentDtoKey[f.k];
        if (dtoKey != null) {
          dto[dtoKey] = v;
        } else if (f.k != 'pphone' && f.k != 'gender' && f.k != 'dob' && f.k != 'blood') {
          customExtras[f.label] = v;
        }
      }
      final body = <String, dynamic>{
        // AUTO mode sends NO admissionNo — the server allots the next unique
        // number (nextAdmissionNo). A client-side guess would be a fake number.
        if (!widget.isEdit && _manualAdm) 'admissionNo': _admissionNo,
        'fullName': _c['name']!.text.trim(),
        'rollNo': int.tryParse(_c['rollNo']?.text.trim() ?? '') ?? 0,
        'gender': _c['gender']?.text.trim().isNotEmpty == true
            ? _c['gender']!.text.trim()
            : 'Male',
        'guardian': father.isNotEmpty ? father : mother,
        'bloodGroup': _c['blood']?.text.trim() ?? '',
        // §D-021: DOB derives the login password (DDMMYYYY); parentMobile is the login identifier.
        // Sent only when the field exists — a hidden DOB is never a `!` crash.
        if ((_c['dob']?.text.trim() ?? '').isNotEmpty)
          'dob': _c['dob']!.text.trim(),
        'parentMobile': phoneDigits(_c['pphone']?.text.trim() ?? ''),
        if (_classId != null) 'classId': _classId,
        ...dto,
        if (customExtras.isNotEmpty) 'customFields': customExtras,
      };
      if (widget.isEdit) {
        // OWNER RULE 4: Edit uses the SAME shared builder but PATCHes the live
        // record (C24 — admissionNo is never sent; it stays read-only).
        final id = '${widget.initial?['id'] ?? ''}';
        if (id.isEmpty) throw Exception('No student id to edit');
        await widget.api.updateStudent(id, body);
        if (!mounted) return;
        final name = _c['name']!.text.trim();
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Student updated${name.isEmpty ? '' : ' · $name'}'),
          duration: const Duration(seconds: 6),
        ));
        widget.onDone();
        return;
      }
      final res = await widget.api.createStudent(body);
      if (!mounted) return;
      final adm = '${res['admissionNo'] ?? res['admission_no'] ?? '—'}';
      final name = _c['name']!.text.trim();
      final extrasN = dto.length + customExtras.length;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(
          'Student added · $adm${name.isEmpty ? '' : ' ($name)'}. '
          '${extrasN == 0 ? 'All entered values were stored.' : '$extrasN extra field(s) stored on the student record (BW2 profile / customFields).'}',
        ),
        duration: const Duration(seconds: 6),
      ));
      if (andNext) {
        // Prototype "Add & next": keep the screen open, clear the entry.
        for (final c in _c.values) {
          c.clear();
        }
        setState(() {
          _classId = null;
          _submitting = false;
          _error = null;
        });
      } else {
        widget.onDone();
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = 'Could not save the student. $e';
      });
    }
  }

  Widget _field(FsField f) {
    if (f.k == 'cls') return _classField(f);
    if (f.k == 'admno') return _admnoField(f);
    // OWNER RULE 4: a Form-Settings `locked:true` field renders READ-ONLY
    // (C24) — never a dead editable input.
    if (f.lock) return _readonlyField(f);
    return PrField(
      label: f.label,
      required: f.req && !f.lock,
      child: fsFieldWidget(context, f, _ctrl(f.k),
          studentName: true,
          photoUrl: widget.isEdit
              ? ((widget.initial?['photoUrl'] ?? '').toString())
              : null),
    );
  }

  /// A C24 locked student field — read-only, shows the record's value (or a
  /// clean '—' when the server has none). Never editable, never sent.
  Widget _readonlyField(FsField f) {
    final cs = Theme.of(context).colorScheme;
    final v = _ctrl(f.k).text.trim();
    return PrField(
      label: '${f.label} (locked)',
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: cs.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Text(v.isEmpty ? '—' : v,
            style: TextStyle(fontSize: M3Type.body, color: cs.onSurfaceVariant)),
      ),
    );
  }

  /// Prototype "Admission No. (Auto)" — read-only in AUTO mode (the server
  /// allots it), editable in MANUAL mode. In EDIT mode the live ADM number is
  /// shown read-only (C24 — never editable, never re-sent).
  Widget _admnoField(FsField f) {
    final cs = Theme.of(context).colorScheme;
    final editAdm = _ctrl('admno').text.trim();
    if (widget.isEdit || !_manualAdm) {
      return PrField(
        label: widget.isEdit ? '${f.label} (C24 — locked)' : '${f.label} (Auto)',
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Text(
            widget.isEdit
                ? (editAdm.isEmpty ? 'ADM —' : editAdm)
                : 'Allotted by the server on save (ADM-<next number>)',
            style: TextStyle(fontSize: M3Type.body, color: cs.onSurfaceVariant),
          ),
        ),
      );
    }
    return PrField(
      label: f.label,
      required: true,
      child: fsText(context, _ctrl('admno'), hint: 'ADM-0000', upper: true),
    );
  }

  Widget _classField(FsField f) {
    final cs = Theme.of(context).colorScheme;
    return PrField(
      label: f.label,
      required: f.req,
      child: _loadingClasses
          ? prInput(context, TextEditingController(), hint: 'Loading classes…')
          : DropdownButtonFormField<String>(
              value: _classId,
              isExpanded: true,
              decoration: InputDecoration(
                hintText: _classes.isEmpty ? 'No classes yet — add a class first' : 'Select class',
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
                const DropdownMenuItem<String>(value: null, child: Text('No class (assign later)')),
                for (final c in _classes)
                  DropdownMenuItem<String>(value: c['id'] as String?, child: Text(_classLabel(c))),
              ],
              onChanged: (v) => setState(() => _classId = v),
            ),
    );
  }

  Widget _modeChip(String id, String label, IconData icon) => PrActionChip(
        label,
        icon: icon,
        filled: _mode == id,
        onTap: () => setState(() => _mode = id),
      );

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final fs = _fs ?? FormSettings.defaults();
    final fields = fs.student;
    final extras = _extraFieldLabels(fs, kStudentStoredKeys);
    final multi = _mode == 'multi';

    Widget group(String title, IconData icon, List<String> keys) {
      final list = <FsField>[];
      for (final k in keys) {
        final f = _fsByKey(fields, k);
        if (f != null && f.on) list.add(f);
      }
      if (list.isEmpty) return const SizedBox.shrink();
      return PrFormGroup(
        title: title,
        icon: icon,
        children: [for (final f in list) _field(f)],
      );
    }

    final customs = fs.customStudent.where((c) => c.on).toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        Text(
          widget.isEdit
              ? 'Edit the student record. Fields follow the Form Settings (Students tab); '
                  'Admission No. stays locked (C24).'
              : 'Add a student to the school record. Fields shown here follow the Form Settings (Students tab). '
                  'Admission No. is protected (C24).',
          style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 10),
        // Prototype mode chips: Single Student | Multiple Entries. Hidden in
        // EDIT mode — one record, one save.
        if (!widget.isEdit)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _modeChip('single', 'Single Student', Icons.person_outline),
              _modeChip('multi', 'Multiple Entries', Icons.group_add_outlined),
              if (widget.onBulk != null)
                PrActionChip('Bulk import (CSV)', icon: Icons.upload_file_outlined,
                    onTap: widget.onBulk!),
            ],
          ),
        if (!widget.isEdit) const SizedBox(height: 10),
        if (multi)
          PrBanner(
            icon: Icons.group_add_outlined,
            child: Text(
              'Multiple Entries: the form stays open after each save — use “Add & next”. '
              'For a spreadsheet upload use Bulk import (CSV).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
        if (_error != null) ...[
          PrError(message: _error!, onRetry: () => _submit(andNext: multi)),
          const SizedBox(height: 8),
        ],
        group('Profile Photo', Icons.account_circle_outlined, ['photo']),
        const SizedBox(height: 12),
        group('Mandatory Details', Icons.badge_outlined,
            ['admno', 'name', 'cls', 'pphone']),
        const SizedBox(height: 12),
        group('Personal Details', Icons.person_outline,
            ['gender', 'dob', 'blood', 'religion', 'caste', 'subcaste']),
        const SizedBox(height: 12),
        group('Parent Details', Icons.family_restroom_outlined,
            ['father', 'father_wa', 'mother', 'mother_mobile', 'mother_wa']),
        const SizedBox(height: 12),
        group('Contact & ID', Icons.contact_page_outlined, ['email', 'address', 'aadhaar']),
        const SizedBox(height: 12),
        group('School Details', Icons.school_outlined,
            ['session', 'rfid', 'board', 'transport', 'vehicle', 'house', 'busRoute', 'busNo']),
        if (customs.isNotEmpty) ...[
          const SizedBox(height: 12),
          PrFormGroup(
            title: 'Additional Details',
            icon: Icons.add_circle_outline,
            children: [
              for (final c in customs)
                PrField(
                  label: c.label,
                  required: c.req,
                  child: fsCustomWidget(context, c, _ctrl('c_${c.id}')),
                ),
            ],
          ),
        ],
        if (extras.isNotEmpty) ...[
          const SizedBox(height: 12),
          PrBanner(
            icon: Icons.info_outline,
            child: Text(
              'BW2 write: POST /school/students stores the full admission form — personal, '
              'parent contacts, Aadhaar, session, RFID, boarding, transport, house, bus route/no, '
              'photo and Additional Details. ${extras.join(', ')} have no dedicated column yet, so '
              'they travel in customFields (still stored on the student record and read back).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
        ],
        const SizedBox(height: 16),
        PrButton(widget.isEdit ? 'Update student' : 'Save student',
            icon: Icons.task_alt_outlined,
            onTap: _submitting ? null : () => _submit(andNext: false)),
        if (!widget.isEdit && multi) ...[
          const SizedBox(height: 8),
          PrButton('Add & next',
              icon: Icons.add_outlined,
              outlined: true,
              onTap: _submitting ? null : () => _submit(andNext: true)),
        ],
        const SizedBox(height: 8),
        PrButton('Cancel', onTap: widget.onDone, outlined: true),
        const SizedBox(height: 16),
      ],
    );
  }

  /// Labels of the shown settings fields with no dedicated DTO column (they are
  /// still persisted, in `customFields`) — drives the honest banner.
  List<String> _extraFieldLabels(FormSettings fs, Set<String> stored) => [
        for (final f in fs.student)
          if (f.on && !stored.contains(f.k)) f.label,
      ];
}

/// OWNER RULE 4 (PR5 R3): Edit opens the SAME Add Student builder in edit
/// mode (one shared form, no separate Edit screen). Every Edit entry — the
/// tracker card, the 3-dot menu and the PR8 popup footer — calls this one
/// opener. `onDone` is fired after a successful PATCH (the caller reloads).
Future<void> openStudentEditForm(
  BuildContext context,
  Api api,
  Map<String, dynamic> student, {
  VoidCallback? onDone,
}) async {
  await Navigator.of(context).push(MaterialPageRoute<void>(
    // A pushed route has no Material/Scaffold ancestor of its own; the form
    // returns a bare ListView with TextFields/Switches, so it must be wrapped
    // in a Scaffold (owner rule 4 edit = the Add Student form).
    builder: (ctx) => Scaffold(
      body: NewStudentScreen(
        api: api,
        initial: student,
        isEdit: true,
        onDone: () {
          onDone?.call();
          if (ctx.mounted) Navigator.of(ctx).pop();
        },
      ),
    ),
  ));
}

/// NEW TEACHER / NEW STAFF onboarding form, driven by the Form Settings
/// (Teachers / Staff tab) — prototype `PR_screenNewMember`: the "Member Details"
/// group (fields in settings order) + "Additional Details" custom fields + the
/// Cancel / Save foot.
///
/// Submit = real `POST /school/teachers` / `POST /school/staff` (createRoleUser).
/// That route REQUIRES email, phone and password (400 VALIDATION otherwise), so
/// the form validates them and names the Form Settings toggle when the field is
/// hidden.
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
  final Map<String, TextEditingController> _c = {};
  bool _submitting = false;
  bool _loadingClasses = true;
  String? _error;
  FormSettings? _fs;

  bool get _isTeacher => widget.kind == 'teacher';

  List<Map<String, dynamic>> _classes = [];
  final Set<String> _selectedClassIds = {};

  @override
  void initState() {
    super.initState();
    _loadClasses();
    _loadFs();
    // Visible default password for the new login account (createRoleUser
    // requires one); the admin can change it before saving.
    _ctrl('password').text = 'Edumid@2026';
  }

  Future<void> _loadFs() async {
    final fs = await FormSettingsStore.load();
    if (!mounted) return;
    setState(() => _fs = fs);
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

  TextEditingController _ctrl(String k) => _c.putIfAbsent(k, () => TextEditingController());

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    final fs = _fs ?? FormSettings.defaults();
    final roleFields = _isTeacher ? fs.teacher : fs.staff;
    final what = _isTeacher ? 'teacher' : 'staff member';
    if ((_c['name']?.text.trim() ?? '').isEmpty) {
      setState(() => _error = 'Full name is required.');
      return;
    }
    // createRoleUser rejects a request without email/phone/password — check the
    // real server rule here and name the Form Settings toggle when hidden.
    for (final k in kMemberLoginKeys) {
      final v = _c[k]?.text.trim() ?? '';
      if (v.isNotEmpty) continue;
      final f = _fsByKey(roleFields, k);
      final label = f?.label ?? k;
      setState(() => _error = f == null || !f.on
          ? '$label is required to create the login account — turn it on in Form Settings (${_isTeacher ? 'Teachers' : 'Staff'} tab).'
          : '$label is required to create the login account.');
      return;
    }
    if (phoneDigits(_c['phone']?.text.trim() ?? '').length != 10) {
      setState(() => _error = 'Mobile number must be 10 digits.');
      return;
    }
    final email = _c['email']!.text.trim();
    if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) {
      setState(() => _error = 'Email is not a valid address.');
      return;
    }
    for (final f in roleFields) {
      if (f.on &&
          f.req &&
          !f.lock &&
          f.k != 'classes' &&
          f.k != 'empid' &&
          f.k != 'staffid' &&
          !kMemberLoginKeys.contains(f.k)) {
        if ((_c[f.k]?.text.trim() ?? '').isEmpty) {
          setState(() => _error = '${f.label} is required.');
          return;
        }
      }
    }
    final clsField = _fsByKey(roleFields, 'classes');
    if (_isTeacher && clsField != null && clsField.on && clsField.req && _selectedClassIds.isEmpty) {
      setState(() => _error = 'Assigned classes is required.');
      return;
    }
    for (final c in (_isTeacher ? fs.customTeacher : fs.customStaff)) {
      if (c.on && c.req) {
        if ((_c['c_${c.id}']?.text.trim() ?? '').isEmpty) {
          setState(() => _error = '${c.label} is required.');
          return;
        }
      }
    }
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final customExtras = <String, String>{
        for (final c in (_isTeacher ? fs.customTeacher : fs.customStaff))
          if ((_c['c_${c.id}']?.text.trim() ?? '').isNotEmpty)
            c.label: _c['c_${c.id}']!.text.trim(),
      };
      // The built-in `photo` field has no users.profile column; it rides in
      // customFields (BW2 persists + GET /school/teachers|staff reads it back).
      final photo = _c['photo']?.text.trim() ?? '';
      if (photo.isNotEmpty) customExtras['Photo'] = photo;
      final body = <String, dynamic>{
        'fullName': _c['name']!.text.trim(),
        'email': email,
        'phone': phoneDigits(_c['phone']!.text.trim()),
        'password': _c['password']!.text.trim(),
        // Employee / Staff ID is a C24 locked key: it renders read-only, so it
        // is only sent when the record actually carries one.
        if ((_c['empid']?.text.trim() ?? '').isNotEmpty)
          'memberId': _c['empid']!.text.trim()
        else if ((_c['staffid']?.text.trim() ?? '').isNotEmpty)
          'memberId': _c['staffid']!.text.trim(),
        'qualification': _c['qualification']?.text.trim() ?? '',
        'experience': _c['experience']?.text.trim() ?? '',
        'dateOfJoining': _c['dateOfJoining']?.text.trim() ?? '',
        'bloodGroup': _c['bloodGroup']?.text.trim() ?? '',
        'address': _c['address']?.text.trim() ?? '',
        'emergencyContactName': _c['emergencyName']?.text.trim() ?? '',
        'emergencyContactPhone': phoneDigits(_c['emergencyPhone']?.text.trim() ?? ''),
        if (customExtras.isNotEmpty) 'customFields': customExtras,
      };
      if (_isTeacher) {
        body['designation'] = _c['designation']?.text.trim() ?? '';
        body['subjects'] = _c['subjects']?.text.trim() ?? '';
        body['specialization'] = _c['specialization']?.text.trim() ?? '';
        if (_selectedClassIds.isNotEmpty) body['classIds'] = _selectedClassIds.toList();
        await widget.api.createTeacher(body);
      } else {
        body['role'] = _c['role']?.text.trim() ?? '';
        body['department'] = _c['dept']?.text.trim() ?? '';
        body['employmentType'] = _c['employmentType']?.text.trim() ?? '';
        body['workLocation'] = _c['workLocation']?.text.trim() ?? '';
        body['shift'] = _c['shift']?.text.trim() ?? '';
        await widget.api.createStaff(body);
      }
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(
          '${_isTeacher ? 'Teacher' : 'Staff member'} added · $email. '
          '${customExtras.isEmpty ? 'Login account + profile fields stored.' : 'Login account + profile fields stored, including ${customExtras.length} custom field(s) (BW2 users.profile.customFields).'}',
        ),
        duration: const Duration(seconds: 6),
      ));
      widget.onDone();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = 'Could not save the $what. $e';
      });
    }
  }

  List<FsField> _fields() => (_fs ?? FormSettings.defaults()).forRole(widget.kind);

  Widget _field(FsField f) {
    if (f.k == 'classes') return _classesField(f);
    if (f.lock) return _lockedField(f);
    return PrField(
      label: f.label,
      required: f.req,
      child: fsFieldWidget(context, f, _ctrl(f.k)),
    );
  }

  /// A C24 protected key (Employee / Staff ID). The prototype renders it
  /// read-only and auto-allotted (`PR_memberInput` → `readonly`); the school
  /// record allots it, so the filler can never type or overwrite it.
  Widget _lockedField(FsField f) {
    final cs = Theme.of(context).colorScheme;
    return PrField(
      label: f.label,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: cs.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                'Allotted by the school record — locked in Form Settings (C24)',
                style: TextStyle(fontSize: M3Type.body, color: cs.onSurfaceVariant),
              ),
            ),
            const SizedBox(width: 8),
            PrPill('Locked'),
          ],
        ),
      ),
    );
  }

  Widget _classesField(FsField f) {
    final cs = Theme.of(context).colorScheme;
    return PrField(
      label: f.label,
      required: f.req,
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
                ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final fs = _fs ?? FormSettings.defaults();
    final fields = _fields();
    final blurb = _isTeacher
        ? 'Add a faculty member to the school record. Fields shown here follow the Form Settings (Teachers tab). '
            'Employee ID is protected (C24). Email, mobile and password create the login account.'
        : 'Add a non-teaching staff member to the school record. Fields shown here follow the Form Settings (Staff tab). '
            'Staff ID is protected (C24). Email, mobile and password create the login account.';

    final memberKeys = _isTeacher
        ? ['empid', 'name', 'classes', 'subjects', 'phone', 'email', 'password']
        : ['staffid', 'name', 'dept', 'phone', 'email', 'password'];
    final qualKeys = _isTeacher
        ? ['designation', 'qualification', 'specialization', 'experience', 'dateOfJoining']
        : ['qualification', 'role', 'employmentType', 'workLocation', 'shift', 'experience', 'dateOfJoining'];
    final addlKeys = ['bloodGroup', 'address', 'emergencyName', 'emergencyPhone'];

    Widget group(String title, IconData icon, List<String> keys) {
      final list = <FsField>[];
      for (final k in keys) {
        final f = _fsByKey(fields, k);
        if (f != null && f.on) list.add(f);
      }
      if (list.isEmpty) return const SizedBox.shrink();
      return PrFormGroup(title: title, icon: icon, children: [for (final f in list) _field(f)]);
    }

    final customs = fs.customForRole(widget.kind).where((c) => c.on).toList();
    // Fields that are shown in Form Settings but this form does not place in a
    // group (a stale/renamed saved list) are still rendered under Member
    // Details, so no enabled field is ever silently dropped.
    final placed = <String>{...memberKeys, ...qualKeys, ...addlKeys, 'photo'};
    final rest = [
      for (final f in fields)
        if (f.on && !placed.contains(f.k)) f,
    ];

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
        if (_error != null) ...[
          PrError(message: _error!, onRetry: _submit),
          const SizedBox(height: 8),
        ],
        group('Profile Photo', Icons.account_circle_outlined, ['photo']),
        const SizedBox(height: 12),
        group('Member Details',
            _isTeacher ? Icons.supervisor_account_outlined : Icons.work_outline,
            [...memberKeys, ...rest.map((f) => f.k)]),
        const SizedBox(height: 12),
        group(_isTeacher ? 'Qualification & Experience' : 'Employment Details',
            Icons.school_outlined, qualKeys),
        const SizedBox(height: 12),
        group('Additional Details', Icons.favorite_outline, addlKeys),
        if (customs.isNotEmpty) ...[
          const SizedBox(height: 12),
          PrFormGroup(
            title: 'Custom Fields',
            icon: Icons.add_circle_outline,
            children: [
              for (final c in customs)
                PrField(
                  label: c.label,
                  required: c.req,
                  child: fsCustomWidget(context, c, _ctrl('c_${c.id}')),
                ),
            ],
          ),
        ],
        if (customs.isNotEmpty) ...[
          const SizedBox(height: 12),
          PrBanner(
            icon: Icons.info_outline,
            child: Text(
              'BW2 write: POST /school/${_isTeacher ? 'teachers' : 'staff'} stores the login '
              'account (full name, email, mobile, password), the profile fields (${_memberStoredLabels()}) '
              'and the Additional Details custom fields (users.profile.customFields).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
        ],
        const SizedBox(height: 16),
        PrButton('Save ${_isTeacher ? 'teacher' : 'staff member'}',
            icon: Icons.task_alt_outlined, onTap: _submitting ? null : _submit),
        const SizedBox(height: 8),
        PrButton('Cancel', onTap: widget.onDone, outlined: true),
        const SizedBox(height: 16),
      ],
    );
  }

  String _memberStoredLabels() => _isTeacher
      ? 'Employee ID, designation, qualification, specialization, experience, date of joining, '
          'blood group, address, emergency contact, subjects, assigned classes'
      : 'Staff ID, role, department, qualification, employment type, work location, shift, '
          'experience, date of joining, blood group, address, emergency contact';
}
