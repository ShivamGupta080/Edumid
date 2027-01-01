import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';
import 'webcam_capture_factory.dart';

/// Form Settings — mirrors the prototype's `edumid.formsettings.v1` (localStorage)
/// model: per-role field lists with on/req/lock toggles, custom fields, and the
/// admission-number mode. Stored in SharedPreferences (the Flutter equivalent of
/// the prototype's localStorage), so the toggle switches take effect immediately
/// in the Add Student / Add Teacher / Add Staff forms.
///
/// Field keys are the prototype's `PR_FS_FIELDS` keys. Teacher/Staff additionally
/// carry the extra profile fields already present in the role forms (designation,
/// qualification, date of joining, blood group, address, emergency contact …) so
/// the toggles cover every field the forms render.

/// A single toggleable form field (prototype: `{k,label,on,req,lock}`).
class FsField {
  FsField({
    required this.k,
    required this.label,
    this.on = true,
    this.req = false,
    this.lock = false,
  });

  final String k;
  String label;
  bool on;
  bool req;
  final bool lock;

  Map<String, dynamic> toJson() => {'k': k, 'label': label, 'on': on, 'req': req, 'lock': lock};
  factory FsField.fromJson(Map<String, dynamic> j) => FsField(
        k: (j['k'] ?? '') as String,
        label: (j['label'] ?? '') as String,
        on: (j['on'] ?? true) as bool,
        req: (j['req'] ?? false) as bool,
        lock: (j['lock'] ?? false) as bool,
      );
}

/// A custom field the principal added (prototype: label + type + options + toggles).
class FsCustom {
  FsCustom({
    required this.id,
    required this.label,
    this.type = 'Text',
    this.options = const [],
    this.on = true,
    this.req = false,
  });

  final String id;
  String label;
  String type;
  List<String> options;
  bool on;
  bool req;

  Map<String, dynamic> toJson() =>
      {'id': id, 'label': label, 'type': type, 'options': options, 'on': on, 'req': req};
  factory FsCustom.fromJson(Map<String, dynamic> j) => FsCustom(
        id: (j['id'] ?? '') as String,
        label: (j['label'] ?? '') as String,
        type: (j['type'] ?? 'Text') as String,
        options: ((j['options'] ?? const []) as List).map((e) => '$e').toList(),
        on: (j['on'] ?? true) as bool,
        req: (j['req'] ?? false) as bool,
      );
}

/// The whole form-settings document.
class FormSettings {
  FormSettings({
    this.admn = 'auto',
    required this.student,
    required this.teacher,
    required this.staff,
    required this.customStudent,
    required this.customTeacher,
    required this.customStaff,
  });

  String admn; // 'auto' | 'manual'
  List<FsField> student;
  List<FsField> teacher;
  List<FsField> staff;
  List<FsCustom> customStudent;
  List<FsCustom> customTeacher;
  List<FsCustom> customStaff;

  List<FsField> forRole(String role) => switch (role) {
        'student' => student,
        'teacher' => teacher,
        _ => staff,
      };

  List<FsCustom> customForRole(String role) => switch (role) {
        'student' => customStudent,
        'teacher' => customTeacher,
        _ => customStaff,
      };

  Map<String, dynamic> toJson() => {
        'admn': admn,
        'fields': {
          'student': student.map((e) => e.toJson()).toList(),
          'teacher': teacher.map((e) => e.toJson()).toList(),
          'staff': staff.map((e) => e.toJson()).toList(),
        },
        'custom': {
          'student': customStudent.map((e) => e.toJson()).toList(),
          'teacher': customTeacher.map((e) => e.toJson()).toList(),
          'staff': customStaff.map((e) => e.toJson()).toList(),
        },
      };

  factory FormSettings.fromJson(Map<String, dynamic> j) {
    Map<String, dynamic> f = (j['fields'] ?? const <String, dynamic>{}) as Map<String, dynamic>;
    Map<String, dynamic> c = (j['custom'] ?? const <String, dynamic>{}) as Map<String, dynamic>;
    List<FsField> list(List<dynamic>? a, List<FsField> dflt) =>
        (a == null || a.isEmpty) ? dflt : a.map((e) => FsField.fromJson((e as Map).cast())).toList();
    List<FsCustom> clist(List<dynamic>? a) =>
        (a == null) ? [] : a.map((e) => FsCustom.fromJson((e as Map).cast())).toList();
    return FormSettings(
      admn: (j['admn'] ?? 'auto') as String,
      student: list(f['student'] as List?, _defaultStudent()),
      teacher: list(f['teacher'] as List?, _defaultTeacher()),
      staff: list(f['staff'] as List?, _defaultStaff()),
      customStudent: clist(c['student'] as List?),
      customTeacher: clist(c['teacher'] as List?),
      customStaff: clist(c['staff'] as List?),
    );
  }

  /// Build a [FormSettings] from the FLAT per-entity documents
  /// (GET /school/forms/:tab — `data.fields` is the full list, keys
  /// `key/label/type/show/required/locked/options`). This is the single source
  /// of truth the Form Settings screen and the Add/Edit forms render
  /// (owner ruling 2026-12-19). Each `flat` is the `data` map of one entity.
  static FormSettings fromFlat(Map<String, dynamic> student,
      Map<String, dynamic> teacher, Map<String, dynamic> staff) {
    final admn = (student['admissionMode'] ?? student['admn'] ?? 'auto') as String;
    return FormSettings(
      admn: admn,
      student: fieldsFromFlat(student, _defaultStudent()),
      teacher: fieldsFromFlat(teacher, _defaultTeacher()),
      staff: fieldsFromFlat(staff, _defaultStaff()),
      customStudent: customsFromFlat(student),
      customTeacher: customsFromFlat(teacher),
      customStaff: customsFromFlat(staff),
    );
  }

  /// The FLAT `data.fields` list → [FsField] (fallback to the default list
  /// when the server has none — an honest empty campus keeps its defaults).
  static List<FsField> fieldsFromFlat(
      Map<String, dynamic> flat, List<FsField> dflt) {
    final raw = flat['fields'];
    if (raw is! List || raw.isEmpty) return dflt;
    final out = <FsField>[];
    for (final e in raw) {
      if (e is! Map) continue;
      final m = Map<String, dynamic>.from(e);
      out.add(FsField(
        k: '${m['key'] ?? ''}',
        label: '${m['label'] ?? ''}',
        on: (m['show'] ?? true) == true,
        req: (m['required'] ?? false) == true,
        lock: (m['locked'] ?? false) == true,
      ));
    }
    return out.isEmpty ? dflt : out;
  }

  /// The FLAT `data.custom` list → [FsCustom] (custom fields the principal
  /// added). Empty when the server carries none.
  static List<FsCustom> customsFromFlat(Map<String, dynamic> flat) {
    final raw = flat['custom'];
    if (raw is! List) return const [];
    final out = <FsCustom>[];
    for (final e in raw) {
      if (e is! Map) continue;
      final m = Map<String, dynamic>.from(e);
      out.add(FsCustom(
        id: '${m['id'] ?? m['key'] ?? ''}',
        label: '${m['label'] ?? ''}',
        type: '${m['type'] ?? 'Text'}',
        options: ((m['options'] ?? const []) as List).map((o) => '$o').toList(),
        on: (m['show'] ?? true) == true,
        req: (m['required'] ?? false) == true,
      ));
    }
    return out;
  }

  static FormSettings defaults() => FormSettings(
        admn: 'auto',
        student: _defaultStudent(),
        teacher: _defaultTeacher(),
        staff: _defaultStaff(),
        customStudent: [],
        customTeacher: [],
        customStaff: [],
      );
}

/// SharedPreferences-backed store (prototype key: `edumid.formsettings.v1`).
class FormSettingsStore {
  static const key = 'edumid.formsettings.v1';
  static Future<FormSettings> load() async {
    try {
      final p = await SharedPreferences.getInstance();
      final raw = p.getString(key);
      if (raw != null && raw.isNotEmpty) {
        final decoded = _tryDecode(raw);
        if (decoded != null) return FormSettings.fromJson(decoded);
      }
    } catch (_) {}
    return FormSettings.defaults();
  }

  static Future<void> save(FormSettings s) async {
    try {
      final p = await SharedPreferences.getInstance();
      await p.setString(key, _encode(s.toJson()));
    } catch (_) {}
  }

  static Map<String, dynamic>? _tryDecode(String raw) {
    try {
      return Map<String, dynamic>.from(jsonDecode(raw) as Map);
    } catch (_) {
      return null;
    }
  }

  static String _encode(Map<String, dynamic> m) => jsonEncode(m);
}

/// Local T5 "View settings" preference (hidden field keys). The teacher app's
/// Form Settings document is READ-ONLY (owner ruling 2026-12-19), so a view
/// toggle there customises the tracker on this device only.
class TrackerViewStore {
  static const key = 'edumid.trackerview.hidden';

  static Future<Set<String>> load() async {
    try {
      final p = await SharedPreferences.getInstance();
      final raw = p.getStringList(key);
      if (raw != null) return raw.toSet();
    } catch (_) {}
    return <String>{};
  }

  static Future<void> save(Set<String> hidden) async {
    try {
      final p = await SharedPreferences.getInstance();
      await p.setStringList(key, hidden.toList());
    } catch (_) {}
  }
}

/// Default field lists. Student = prototype `PR_FS_FIELDS.student` (25) plus the
/// owner-requested Bus Route / Bus Number dropdowns (27 total). Teacher/Staff =
/// prototype list plus the profile fields already rendered by the role forms.
List<FsField> _defaultStudent() => [
      FsField(k: 'admno', label: 'Admission Number', req: true, lock: true),
      FsField(k: 'name', label: 'Full name', req: true),
      FsField(k: 'cls', label: 'Class & section', req: true),
      FsField(k: 'pphone', label: 'Parent phone', req: true),
      FsField(k: 'gender', label: 'Gender'),
      FsField(k: 'dob', label: 'Date of birth'),
      FsField(k: 'blood', label: 'Blood group'),
      FsField(k: 'religion', label: 'Religion'),
      FsField(k: 'caste', label: 'Caste'),
      FsField(k: 'subcaste', label: 'Sub-caste'),
      FsField(k: 'father', label: 'Father name'),
      FsField(k: 'father_wa', label: 'Father WhatsApp'),
      FsField(k: 'mother', label: 'Mother name'),
      FsField(k: 'mother_mobile', label: 'Mother mobile'),
      FsField(k: 'mother_wa', label: 'Mother WhatsApp'),
      FsField(k: 'email', label: 'Email'),
      FsField(k: 'address', label: 'Address'),
      FsField(k: 'photo', label: 'Photo'),
      FsField(k: 'aadhaar', label: 'Aadhaar'),
      FsField(k: 'session', label: 'Academic session'),
      FsField(k: 'rfid', label: 'RFID'),
      FsField(k: 'board', label: 'Boarding type'),
      FsField(k: 'transport', label: 'Transport mode'),
      FsField(k: 'vehicle', label: 'Vehicle number'),
      FsField(k: 'house', label: 'House'),
      FsField(k: 'busRoute', label: 'Bus route'),
      FsField(k: 'busNo', label: 'Bus number'),
    ];

List<FsField> _defaultTeacher() => [
      FsField(k: 'empid', label: 'Employee ID', req: true, lock: true),
      FsField(k: 'name', label: 'Full name', req: true),
      FsField(k: 'classes', label: 'Assigned classes', req: true),
      FsField(k: 'subjects', label: 'Subjects', on: false),
      FsField(k: 'phone', label: 'Mobile number', req: true),
      FsField(k: 'email', label: 'Email', req: true),
      FsField(k: 'photo', label: 'Photo'),
      FsField(k: 'designation', label: 'Designation'),
      FsField(k: 'qualification', label: 'Qualification'),
      FsField(k: 'specialization', label: 'Specialization'),
      FsField(k: 'experience', label: 'Experience (years)'),
      FsField(k: 'dateOfJoining', label: 'Date of joining'),
      FsField(k: 'bloodGroup', label: 'Blood group'),
      FsField(k: 'address', label: 'Address'),
      FsField(k: 'emergencyName', label: 'Emergency contact name'),
      FsField(k: 'emergencyPhone', label: 'Emergency contact phone'),
      FsField(k: 'password', label: 'Password', req: true),
    ];

List<FsField> _defaultStaff() => [
      FsField(k: 'staffid', label: 'Staff ID', req: true, lock: true),
      FsField(k: 'name', label: 'Full name', req: true),
      FsField(k: 'dept', label: 'Department / duty', req: true),
      FsField(k: 'phone', label: 'Mobile number', req: true),
      FsField(k: 'email', label: 'Email', req: true),
      FsField(k: 'photo', label: 'Photo'),
      FsField(k: 'qualification', label: 'Qualification'),
      FsField(k: 'role', label: 'Role / designation'),
      FsField(k: 'employmentType', label: 'Employment type'),
      FsField(k: 'workLocation', label: 'Work location'),
      FsField(k: 'shift', label: 'Shift timing'),
      FsField(k: 'bloodGroup', label: 'Blood group'),
      FsField(k: 'address', label: 'Address'),
      FsField(k: 'emergencyName', label: 'Emergency contact name'),
      FsField(k: 'emergencyPhone', label: 'Emergency contact phone'),
      FsField(k: 'password', label: 'Password', req: true),
    ];

/// Shared dropdown option lists (prototype `.f-select` options).
const kGender = ['Male', 'Female', 'Other'];
const kBloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const kHouses = ['Blue', 'Green', 'Red', 'Yellow'];
const kBoarding = ['Day Scholar', 'Hostel'];
const kTransport = ['School Bus', 'Van', 'Private', 'Walking'];
const kReligion = ['Hindu', 'Muslim', 'Christian', 'Sikh', 'Jain', 'Buddhist', 'Parsi', 'Other'];
const kCastes = ['General', 'OBC', 'SC', 'ST'];
const kSessions = ['2026-27', '2027-28', '2028-29'];
// Owner-requested bus dropdowns (placeholder lists — confirm real routes/buses).
const kBusRoutes = ['Route 1', 'Route 2', 'Route 3', 'Route 4', 'Route 5', 'Route 6'];
const kBusNumbers = ['Bus 1', 'Bus 2', 'Bus 3', 'Bus 4', 'Bus 5', 'Bus 6', 'Bus 7', 'Bus 8', 'Bus 9', 'Bus 10'];
const kDesignations = ['TGT', 'PGT', 'PRT', 'Head of Dept', 'Vice Principal'];
const kTeacherQuals = ['B.Ed', 'M.Ed', 'PhD', 'Graduate', 'Post Graduate'];
const kStaffRoles = ['Librarian', 'Lab Assistant', 'Office Clerk', 'Accountant', 'Reception', 'Security', 'Driver', 'Peon'];
const kStaffDepts = ['Administration', 'Accounts', 'Library', 'Laboratory', 'Transport', 'Security', 'Housekeeping', 'Kitchen'];
const kEmpTypes = ['Full-time', 'Part-time', 'Contract', 'Temporary'];
const kShifts = ['Day', 'Night', 'Flexible'];
const kCustomTypes = [
  'Text', 'Number', 'Email', 'Phone', 'Date', 'Dropdown',
  'Checkbox', 'Radio', 'Multi-select', 'Text area', 'Image',
];

/// Title prefixes for guardian name fields (owner-requested: father ke aage
/// Mr./Shri/Dr/Lt/Mohd./Other, mother ke aage Mrs./Miss/Dr/Smt./Late/Other).
const kFatherTitles = ['Mr.', 'Shri', 'Dr', 'Lt', 'Mohd.', 'Other'];
const kMotherTitles = ['Mrs.', 'Miss', 'Dr', 'Smt.', 'Late', 'Other'];

/// ── Input formatters ──────────────────────────────────────────────────────────
/// UPPERCASE transform (name fields).
class UpperCaseFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldV, TextEditingValue newV) =>
      newV.copyWith(text: newV.text.toUpperCase());
}

/// PROPER CASE transform (each word capitalised, rest lowercased).
class TitleCaseFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldV, TextEditingValue newV) {
    final t = newV.text.split(' ').map((w) {
      if (w.isEmpty) return w;
      return w[0].toUpperCase() + w.substring(1).toLowerCase();
    }).join(' ');
    return newV.copyWith(text: t);
  }
}

/// 10-digit mobile/WhatsApp: digits only, max 10, displayed "XXXXX XXXXX".
class Phone10Formatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldV, TextEditingValue newV) {
    var d = newV.text.replaceAll(RegExp(r'\D'), '');
    if (d.length > 10) d = d.substring(0, 10);
    final buf = StringBuffer();
    for (var i = 0; i < d.length; i++) {
      if (i == 5) buf.write(' ');
      buf.write(d[i]);
    }
    return TextEditingValue(
      text: buf.toString(),
      selection: TextSelection.collapsed(offset: buf.length),
    );
  }
}

/// Digits only, capped length (Aadhaar 12, RFID, vehicle…).
class DigitsFormatter extends TextInputFormatter {
  DigitsFormatter(this.max);
  final int max;
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldV, TextEditingValue newV) {
    var d = newV.text.replaceAll(RegExp(r'\D'), '');
    if (d.length > max) d = d.substring(0, max);
    return TextEditingValue(text: d, selection: TextSelection.collapsed(offset: d.length));
  }
}

/// Strips display formatting → plain value (e.g. "98765 43210" → "9876543210").
String phoneDigits(String s) => s.replaceAll(RegExp(r'\D'), '');

/// ── Rich field widgets (styled like `prInput`; standalone to avoid a circular
///    import with `principal_forms.dart`) ─────────────────────────────────────────

/// Text input with the requested transforms: UPPERCASE, PROPER CASE, 10-digit
/// formatted phone, or fixed-length digits.
Widget fsText(BuildContext context, TextEditingController ctrl,
    {String hint = '', IconData? icon, bool obscure = false, int maxLines = 1,
     bool upper = false, bool title = false, bool phone = false, int? digits}) {
  final cs = Theme.of(context).colorScheme;
  final formatters = <TextInputFormatter>[
    if (upper) UpperCaseFormatter(),
    if (title) TitleCaseFormatter(),
    if (phone) Phone10Formatter(),
    if (digits != null) DigitsFormatter(digits),
  ];
  final cap = upper
      ? TextCapitalization.characters
      : (title ? TextCapitalization.words : TextCapitalization.none);
  return TextField(
    controller: ctrl,
    obscureText: obscure,
    maxLines: maxLines,
    keyboardType: (phone || digits != null) ? TextInputType.phone : null,
    textCapitalization: cap,
    inputFormatters: formatters,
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

/// A dropdown styled like the other form inputs (`.f-select`).
Widget fsDropdown(BuildContext context, List<String> options, TextEditingController ctrl,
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
      for (final o in options) DropdownMenuItem<String>(value: o, child: Text(o)),
    ],
    onChanged: (v) => ctrl.text = v ?? '',
  );
}

/// Renders the input widget for a form-settings field by key, honouring the
/// requested transforms and dropdowns.
///
/// [studentName] marks the STUDENT `name` field: it saves in UPPERCASE
/// (owner rule: only the student name is all-caps). Every other text field —
/// teacher/staff name, guardian names, address, custom Text fields — saves in
/// Proper Case.
Widget fsFieldWidget(BuildContext context, FsField f, TextEditingController ctrl,
    {bool studentName = false, String? photoUrl}) {
  final hint = f.label;
  switch (f.k) {
    case 'name':
      return studentName
          ? fsText(context, ctrl, hint: 'Full name', upper: true, icon: Icons.person_outline)
          : fsText(context, ctrl, hint: 'Full name', title: true, icon: Icons.person_outline);
    case 'gender':
      return fsDropdown(context, kGender, ctrl, hint: 'Select gender');
    case 'blood':
    case 'bloodGroup':
      return fsDropdown(context, kBloodGroups, ctrl, hint: 'Select blood group');
    case 'house':
      return fsDropdown(context, kHouses, ctrl, hint: 'Select house');
    case 'busRoute':
      return fsDropdown(context, kBusRoutes, ctrl, hint: 'Select bus route');
    case 'busNo':
      return fsDropdown(context, kBusNumbers, ctrl, hint: 'Select bus number');
    case 'board':
      return fsDropdown(context, kBoarding, ctrl, hint: 'Select boarding type');
    case 'transport':
      return fsDropdown(context, kTransport, ctrl, hint: 'Select transport mode');
    case 'religion':
      return fsDropdown(context, kReligion, ctrl, hint: 'Select religion');
    case 'caste':
      return fsDropdown(context, kCastes, ctrl, hint: 'Select caste');
    case 'session':
      return fsDropdown(context, kSessions, ctrl, hint: 'Select session');
    case 'pphone':
    case 'father_wa':
    case 'mother_mobile':
    case 'mother_wa':
    case 'phone':
    case 'emergencyPhone':
      return fsText(context, ctrl, hint: '10-digit number', phone: true, icon: Icons.phone_outlined);
    case 'aadhaar':
      return fsText(context, ctrl, hint: '12-digit Aadhaar', digits: 12, icon: Icons.badge_outlined);
    case 'rfid':
      return fsText(context, ctrl, hint: 'RFID tag id', digits: 12);
    case 'vehicle':
      return fsText(context, ctrl, hint: 'e.g. UP32 AB 1234');
    case 'dob':
      return FsDateField(ctrl: ctrl);
    case 'email':
      return fsText(context, ctrl, hint: 'name@yourdomain.com', icon: Icons.mail_outline);
    case 'address':
      return fsText(context, ctrl, hint: 'Residential address', maxLines: 2, title: true);
    case 'father':
      return FsNameWithTitle(
          ctrl: ctrl, titles: kFatherTitles, hint: 'Father full name', defaultTitle: 'Mr.');
    case 'mother':
      return FsNameWithTitle(
          ctrl: ctrl, titles: kMotherTitles, hint: 'Mother full name', defaultTitle: 'Mrs.');
    case 'subcaste':
    case 'emergencyName':
    case 'workLocation':
      return fsText(context, ctrl, hint: hint, title: true);
    case 'empid':
      return fsText(context, ctrl, hint: 'TCH-0000', upper: true);
    case 'staffid':
      return fsText(context, ctrl, hint: 'STF-0000', upper: true);
    case 'designation':
      return fsDropdown(context, kDesignations, ctrl, hint: 'Select designation');
    case 'qualification':
      return fsDropdown(context, kTeacherQuals, ctrl, hint: 'Select qualification');
    case 'role':
      return fsDropdown(context, kStaffRoles, ctrl, hint: 'Select role');
    case 'dept':
      return fsDropdown(context, kStaffDepts, ctrl, hint: 'Select department');
    case 'employmentType':
      return fsDropdown(context, kEmpTypes, ctrl, hint: 'Select type');
    case 'shift':
      return fsDropdown(context, kShifts, ctrl, hint: 'Select shift');
    case 'dateOfJoining':
      return fsText(context, ctrl, hint: 'e.g. 01/04/2024');
    case 'experience':
      return fsText(context, ctrl, hint: 'e.g. 5', digits: 2, icon: Icons.timeline_outlined);
    case 'password':
      return fsText(context, ctrl, hint: 'Leave blank for default', obscure: true);
    case 'photo':
      return FsPhotoPicker(ctrl: ctrl, initialUrl: photoUrl);
    default:
      return fsText(context, ctrl, hint: hint, title: true);
  }
}

/// Multi-select chips (custom Checkbox / Multi-select fields); selections are
/// joined into the controller as a comma list.
Widget fsMultiSelect(BuildContext context, List<String> options, TextEditingController ctrl,
    {VoidCallback? onChanged}) {
  final cs = Theme.of(context).colorScheme;
  final selected = ctrl.text.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).toSet();
  return Wrap(
    spacing: 8,
    runSpacing: 8,
    children: [
      for (final o in options)
        FilterChip(
          label: Text(o, style: TextStyle(fontSize: 13, color: cs.onSurface)),
          selected: selected.contains(o),
          onSelected: (v) {
            final s = selected;
            if (v) {
              s.add(o);
            } else {
              s.remove(o);
            }
            ctrl.text = s.join(', ');
            onChanged?.call();
          },
        ),
    ],
  );
}

/// Renders a custom field by type.
Widget fsCustomWidget(BuildContext context, FsCustom c, TextEditingController ctrl,
    {VoidCallback? onChanged}) {
  switch (c.type) {
    case 'Number':
      return fsText(context, ctrl, hint: c.label, digits: 12);
    case 'Email':
      return fsText(context, ctrl, hint: c.label, icon: Icons.mail_outline);
    case 'Phone':
      return fsText(context, ctrl, hint: c.label, phone: true, icon: Icons.phone_outlined);
    case 'Date':
      return fsText(context, ctrl, hint: 'dd/mm/yyyy');
    case 'Dropdown':
    case 'Radio':
      return c.options.isEmpty
          ? fsText(context, ctrl, hint: 'No options configured', icon: Icons.warning_amber_outlined)
          : fsDropdown(context, c.options, ctrl, hint: 'Select ${c.label}');
    case 'Text area':
      return fsText(context, ctrl, hint: c.label, maxLines: 3, title: true);
    case 'Image':
      return FsPhotoPicker(ctrl: ctrl);
    case 'Checkbox':
    case 'Multi-select':
      return fsMultiSelect(context, c.options.isEmpty ? const <String>[] : c.options, ctrl,
          onChanged: onChanged);
    default:
      return fsText(context, ctrl, hint: c.label, title: true);
  }
}

/// Photo picker for the built-in `photo` field and Image-type custom fields.
/// Lets the user capture with the camera or pick from the gallery; the picked
/// image is stored as base64 in the controller (so the field reads as "filled"
/// for required validation and the bytes are available on submit).
class FsPhotoPicker extends StatefulWidget {
  const FsPhotoPicker({super.key, required this.ctrl, this.required = false, this.initialUrl});

  final TextEditingController ctrl;
  final bool required;

  /// Existing photo URL (edit mode) — shown in the circle until a new photo
    /// is picked.
    ///
    /// If provided, the photo circle will display this image instead of the
    /// default placeholder until the user picks a new photo from the camera or
    /// gallery.
    final String? initialUrl;

  @override
  State<FsPhotoPicker> createState() => _FsPhotoPickerState();
}

class _FsPhotoPickerState extends State<FsPhotoPicker> {
  Uint8List? _bytes;

  bool get _hasInitial => (widget.initialUrl ?? '').trim().isNotEmpty;

  void _showUrlViewer(BuildContext context) {
    final url = (widget.initialUrl ?? '').trim();
    if (url.isEmpty) return;
    showDialog(
      context: context,
      barrierColor: Colors.black87,
      builder: (_) => Dialog.fullscreen(
        backgroundColor: Colors.black,
        child: Stack(
          children: [
            Center(
              child: GestureDetector(
                onTap: () => Navigator.of(context).pop(),
                child: Image.network(url, fit: BoxFit.contain,
                    width: double.infinity, height: double.infinity),
              ),
            ),
            Positioned(
              top: 8,
              right: 8,
              child: IconButton(
                icon: const Icon(Icons.close, color: Colors.white, size: 28),
                tooltip: 'Close',
                onPressed: () => Navigator.of(context).pop(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _pick(ImageSource src) async {
    try {
      // Camera button: on the web app open the LIVE webcam module (laptop
      // webcam / phone camera); on native the stub returns null and we fall
      // through to image_picker (native camera).
      if (src == ImageSource.camera) {
        final b64 = await captureWithCamera(context);
        if (b64 != null) {
          if (!mounted) return;
          setState(() => _bytes = base64Decode(b64));
          widget.ctrl.text = b64;
          return;
        }
      }
      final f = await ImagePicker().pickImage(
        source: src,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 85,
      );
      if (f == null) return;
      final b = await f.readAsBytes();
      if (!mounted) return;
      setState(() => _bytes = b);
      widget.ctrl.text = base64Encode(b);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not pick the image.')),
      );
    }
  }

  /// Opens the captured photo full-screen so the user can view it enlarged.
  void _showViewer(BuildContext context) {
    final bytes = _bytes;
    if (bytes == null) return;
    showDialog(
      context: context,
      barrierColor: Colors.black87,
      builder: (_) => Dialog.fullscreen(
        backgroundColor: Colors.black,
        child: Stack(
          children: [
            Center(
              child: GestureDetector(
                onTap: () => Navigator.of(context).pop(),
                child: Image.memory(
                  bytes,
                  fit: BoxFit.contain,
                  width: double.infinity,
                  height: double.infinity,
                ),
              ),
            ),
            Positioned(
              top: 8,
              right: 8,
              child: IconButton(
                icon: const Icon(Icons.close, color: Colors.white, size: 28),
                tooltip: 'Close',
                onPressed: () => Navigator.of(context).pop(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Big circular profile preview at the top. Tap the photo to enlarge
        // it in a full-screen popup; tap the empty circle to open the camera.
        Center(
          child: InkWell(
            onTap: () => _bytes != null
                ? _showViewer(context)
                : (_hasInitial
                    ? _showUrlViewer(context)
                    : _pick(ImageSource.camera)),
            customBorder: const CircleBorder(),
            child: Container(
              width: 128,
              height: 128,
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: cs.surfaceContainerHighest,
                border: Border.all(color: cs.outlineVariant, width: 2),
              ),
              child: _bytes != null
                  ? Image.memory(_bytes!,
                      fit: BoxFit.cover,
                      width: double.infinity,
                      height: double.infinity)
                  : _hasInitial
                      ? Image.network(widget.initialUrl!.trim(),
                          fit: BoxFit.cover,
                          width: double.infinity,
                          height: double.infinity,
                          errorBuilder: (_, __, ___) => Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(Icons.person_outline,
                                      size: 44, color: cs.outline),
                                  const SizedBox(height: 4),
                                  Text('Add photo',
                                      style: TextStyle(
                                          fontSize: 11,
                                          color: cs.onSurfaceVariant)),
                                ],
                              ))
                      : Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.person_outline,
                                size: 44, color: cs.outline),
                            const SizedBox(height: 4),
                            Text('Add photo',
                                style: TextStyle(
                                    fontSize: 11,
                                    color: cs.onSurfaceVariant)),
                          ],
                        ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Center(
          child: Text(
            (_bytes != null || _hasInitial)
                ? 'Tap the photo to enlarge'
                : 'Tap the circle to capture, or use the buttons below',
            style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: FilledButton.tonalIcon(
                icon: const Icon(Icons.photo_camera_outlined, size: 18),
                label: const Text('Camera'),
                onPressed: () => _pick(ImageSource.camera),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: FilledButton.tonalIcon(
                icon: const Icon(Icons.photo_library_outlined, size: 18),
                label: const Text('Gallery'),
                onPressed: () => _pick(ImageSource.gallery),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// Title-prefixed name input for guardian fields (Father/Mother). A compact
/// title dropdown (Mr./Shri/Dr/Lt/Mohd./Other | Mrs./Miss/Dr/Smt./Late/Other)
/// sits before a PROPER-CASE name field; the combined "Title Name" is written
/// into `ctrl` so the saved value is formatted (e.g. "Shri Rajesh Kumar").
/// Selecting "Other" reveals a free-text title input. If the name is empty the
/// controller is cleared, so required-validation still catches it.
class FsNameWithTitle extends StatefulWidget {
  const FsNameWithTitle({
    super.key,
    required this.ctrl,
    required this.titles,
    required this.hint,
    this.defaultTitle = '',
  });
  final TextEditingController ctrl;
  final List<String> titles;
  final String hint;
  final String defaultTitle;

  @override
  State<FsNameWithTitle> createState() => _FsNameWithTitleState();
}

class _FsNameWithTitleState extends State<FsNameWithTitle> {
  static final _titleRe =
      RegExp(r'^(Mr\.|Shri|Dr|Lt|Mohd\.|Mrs\.|Miss|Smt\.|Late|Other)\s+(.*)$');
  late String _title;
  late final TextEditingController _nameC;
  late final TextEditingController _customC;

  @override
  void initState() {
    super.initState();
    final m = _titleRe.firstMatch(widget.ctrl.text.trim());
    _title = m != null
        ? m.group(1)!
        : (widget.defaultTitle.isNotEmpty ? widget.defaultTitle : widget.titles.first);
    _nameC = TextEditingController(text: m != null ? m.group(2)!.trim() : widget.ctrl.text.trim());
    _customC = TextEditingController();
    _nameC.addListener(_sync);
    _customC.addListener(_sync);
  }

  @override
  void dispose() {
    _nameC.dispose();
    _customC.dispose();
    super.dispose();
  }

  void _sync() {
    final name = _nameC.text.trim();
    if (name.isEmpty) {
      widget.ctrl.text = '';
      return;
    }
    final title = _title == 'Other' ? _customC.text.trim() : _title;
    widget.ctrl.text = '$title $name'.trim();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final titleBox = Container(
      height: 48,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: _title,
          isDense: true,
          isExpanded: true,
          borderRadius: BorderRadius.circular(12),
          style: TextStyle(fontSize: 14, color: cs.onSurface),
          items: [
            for (final t in widget.titles)
              DropdownMenuItem<String>(
                  value: t,
                  child: Text(t,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 13))),
          ],
          onChanged: (v) => setState(() => _title = v ?? widget.titles.first),
        ),
      ),
    );

    final nameField = TextField(
      controller: _nameC,
      textCapitalization: TextCapitalization.words,
      inputFormatters: [TitleCaseFormatter()],
      decoration: InputDecoration(
        hintText: widget.hint,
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

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            SizedBox(width: 108, child: titleBox),
            const SizedBox(width: 8),
            Expanded(child: nameField),
          ],
        ),
        if (_title == 'Other') ...[
          const SizedBox(height: 8),
          TextField(
            controller: _customC,
            textCapitalization: TextCapitalization.words,
            inputFormatters: [TitleCaseFormatter()],
            decoration: InputDecoration(
              hintText: 'Custom title',
              filled: true,
              fillColor: cs.surface,
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide(color: cs.outlineVariant),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
                borderSide: BorderSide(color: cs.outlineVariant),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// Auto-formatting input formatter for dd/mm/yyyy dates. Strips non-digits and
/// inserts the `/` separators as the user types (15/08/2012), capping at 8
/// digits. The field is still editable by hand (manual entry).
class DateInputFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    var digits = newValue.text.replaceAll(RegExp(r'[^0-9]'), '');
    if (digits.length > 8) digits = digits.substring(0, 8);
    final buf = StringBuffer();
    for (var i = 0; i < digits.length; i++) {
      if (i == 2 || i == 4) buf.write('/');
      buf.write(digits[i]);
    }
    final text = buf.toString();
    return TextEditingValue(text: text, selection: TextSelection.collapsed(offset: text.length));
  }
}

/// Date-of-birth field: manual typing (auto dd/mm/yyyy) + a calendar picker.
/// Tapping the calendar icon opens [showDatePicker]; the picked date is written
/// back as dd/mm/yyyy into the controller, so the saved value is formatted.
class FsDateField extends StatefulWidget {
  const FsDateField({super.key, required this.ctrl, this.hint = 'e.g. 15/08/2012'});

  final TextEditingController ctrl;
  final String hint;

  @override
  State<FsDateField> createState() => _FsDateFieldState();
}

class _FsDateFieldState extends State<FsDateField> {
  DateTime? _parse(String s) {
    final m = RegExp(r'^(\d{2})/(\d{2})/(\d{4})$').firstMatch(s.trim());
    if (m == null) return null;
    final d = int.parse(m.group(1)!);
    final mo = int.parse(m.group(2)!);
    final y = int.parse(m.group(3)!);
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;
    final dt = DateTime(y, mo, d);
    // Reject impossible dates like 31/02.
    if (dt.month != mo || dt.day != d) return null;
    return dt;
  }

  String _fmt(DateTime d) =>
      '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';

  Future<void> _pick() async {
    final now = DateTime.now();
    final initial = _parse(widget.ctrl.text) ?? DateTime(now.year - 5, now.month, now.day);
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1950),
      lastDate: now,
      helpText: 'Select date of birth',
    );
    if (picked != null) widget.ctrl.text = _fmt(picked);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return TextField(
      controller: widget.ctrl,
      keyboardType: TextInputType.datetime,
      inputFormatters: [DateInputFormatter()],
      decoration: InputDecoration(
        hintText: widget.hint,
        filled: true,
        fillColor: cs.surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        suffixIcon: IconButton(
          icon: const Icon(Icons.calendar_month_outlined),
          tooltip: 'Open calendar',
          onPressed: _pick,
        ),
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
}

/// ── Form Settings screen — prototype `PR_screenFormset` ──────────────────────
///
/// UI TRUTH: `02_DESIGN/Mobile_Design/principal_app_prototype.html` —
/// `PR_screenFormset` (5554), `PR_renderFieldDialog` / "Add custom field"
/// (5577) and `PR_nsBulkCard` / "Bulk upload" (5730). Every label, chip, pill
/// and toggle below is the prototype's own copy.
///
/// API (lib/api.dart + the backend principal/commerce controllers — never the
/// prototype's api.js):
///   GET  /forms              → the school's OWN form_settings rows (id +
///                              settings). The document id comes from here:
///                              `GET /school/forms/:id` is keyed on a UUID
///                              (`assertUuidId`), there is no
///                              `/school/forms/student` alias.
///   GET  /school/forms/:id   → the saved document
///   PUT  /school/forms/:id   → save it (PRS 14.3)
///   POST /forms              → create the row on the first save (real id back)
///
/// STORAGE: the device copy (`FormSettingsStore`, the prototype's
/// `edumid.formsettings.v1` key) is written on every change and is what the Add
/// Student / Add Teacher / Add Staff forms read; the server document is the
/// campus-wide truth. A failed server call is NAMED in a banner — the screen
/// never claims "saved to the server" when it was not.

/// Prototype `PR_isChoice`: types that carry an option list.
bool isFsChoice(String type) =>
    const ['Dropdown', 'Checkbox', 'Radio', 'Multi-select'].contains(type);

/// Prototype `PR-fstype` chip badges — the little pill in front of each type.
const Map<String, String> kCustomTypeBadge = {
  'Text': 'Tt',
  'Number': '#',
  'Email': '@',
  'Phone': 'Tel',
  'Date': 'Cal',
  'Dropdown': '▾',
  'Checkbox': '[v]',
  'Radio': '( )',
  'Multi-select': '||',
  'Text area': '¶',
  'Image': 'Img',
};

/// Outcome of one server round-trip (`load` / `save`).
class FsSyncResult {
  const FsSyncResult({this.id, this.settings, this.error, this.created = false});

  /// The campus form-settings row id (null when the school has no row yet).
  final String? id;

  /// The document as the server holds it (null when the call failed).
  final Map<String, dynamic>? settings;

  /// The server's honest error, when the call failed.
  final String? error;

  /// True when this save created the row via `POST /forms`.
  final bool created;
}

/// The server half of Form Settings — id resolution + load + save, with the
/// failure surfaced instead of swallowed.
class FormSettingsSync {
  FormSettingsSync(this.api);
  final Api api;

  static String _clean(Object e) {
    final s = '$e';
    return s.startsWith('Exception: ') ? s.substring(11) : s;
  }

  /// LOAD server-first from the FLAT per-entity documents
  /// (GET /school/forms/:tab) — owner ruling 2026-12-20: the Form Settings
  /// screen renders the SERVER's full field list (28 / 17 / 16), never a
  /// stale device copy. The device copy is only the offline fallback.
  /// Returns a [FsSyncResult] whose `settings` is the FormSettings JSON so the
  /// screen keeps one render path.
  Future<FsSyncResult> loadFlat() async {
    try {
      final s = await api.schoolFormFields('students');
      final t = await api.schoolFormFields('teachers');
      final st = await api.schoolFormFields('staff');
      final fs = FormSettings.fromFlat(s, t, st);
      await FormSettingsStore.save(fs); // keep the device copy in step
      return FsSyncResult(id: '${s['id'] ?? ''}', settings: fs.toJson());
    } catch (e) {
      return FsSyncResult(error: _clean(e));
    }
  }

  /// LOAD: `GET /forms` → the school's row (id + settings), then
  /// `GET /school/forms/:id` → the saved document. The id is whatever the
  /// backend returns; nothing is invented when the school has no row.
  Future<FsSyncResult> load() async {
    try {
      final rows = await api.forms();
      String? id;
      var settings = <String, dynamic>{};
      for (final r in rows) {
        if (r is! Map) continue;
        final row = Map<String, dynamic>.from(r);
        final rid = '${row['id'] ?? ''}'.trim();
        if (rid.isEmpty) continue;
        id = rid;
        final s = row['settings'];
        if (s is Map) settings = Map<String, dynamic>.from(s);
        break;
      }
      if (id == null) return const FsSyncResult(id: null, settings: null);
      try {
        final doc = await api.schoolFormSettings(id);
        final s = doc['settings'];
        if (s is Map) settings = Map<String, dynamic>.from(s);
      } catch (_) {
        // The row from `GET /forms` already carried the document.
      }
      return FsSyncResult(id: id, settings: settings);
    } catch (e) {
      return FsSyncResult(error: _clean(e));
    }
  }

  /// SAVE: `PUT /school/forms/:id`; when the school has no row yet the first
  /// save creates it with `POST /forms` (upsert, returns the real id).
  Future<FsSyncResult> save(String? id, Map<String, dynamic> doc) async {
    try {
      if (id == null) {
        final created = await api.createSchoolForms(doc);
        final raw = created['data'];
        final data = raw is Map ? Map<String, dynamic>.from(raw) : created;
        final newId = '${data['id'] ?? ''}'.trim();
        if (newId.isEmpty) throw Exception('POST /forms returned no id');
        return FsSyncResult(id: newId, settings: doc, created: true);
      }
      await api.saveSchoolFormSettings(id, doc);
      return FsSyncResult(id: id, settings: doc);
    } catch (e) {
      return FsSyncResult(id: id, error: _clean(e));
    }
  }
}

/// FORM SETTINGS (row 19, C3 · F.1) — prototype `PR_screenFormset`.
///
/// Tabs Students / Teachers / Staff over ONE field engine: per-field
/// Show + Required, the C24 key fields locked ("Always shown" / "Always
/// required"), the Admission Number auto/manual switch, the principal's own
/// custom fields (type + options + order) and the Bulk upload entry into the
/// shared BulkUploadScreen. Every toggle drives the real Add Student /
/// Add Teacher / Add Staff forms through [FormSettingsStore].
class FormsetScreen extends StatefulWidget {
  const FormsetScreen({super.key, required this.api, this.onBulk});

  final Api api;

  /// Opens the shared Bulk Upload wizard for 'student' | 'teacher' | 'staff'
  /// (the prototype's `PR_nsBulkCard` entry). Null hides the entry.
  final void Function(String section)? onBulk;

  @override
  State<FormsetScreen> createState() => _FormsetScreenState();
}

class _FormsetScreenState extends State<FormsetScreen> {
  static const _tabKeys = ['student', 'teacher', 'staff'];
  static const _tabs = ['Students', 'Teachers', 'Staff'];

  int _tab = 0;
  FormSettings _fs = FormSettings.defaults();
  bool _loading = true;
  bool _saving = false;

  /// The campus form-settings row id (`GET /forms`). Null until the school has
  /// one — the first Save creates it (`POST /forms`).
  String? _formId;
  bool _serverLoaded = false;
  String? _syncError;

  late final FormSettingsSync _sync = FormSettingsSync(widget.api);

  /// Controllers owned by the label / custom-field dialogs. A dialog route is
  /// still animating out when `showDialog` resolves, so they cannot be
  /// disposed at that moment — they are released here.
  final List<TextEditingController> _dialogCtrls = [];

  @override
  void dispose() {
    for (final c in _dialogCtrls) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  /// LOAD — OWNER RULING (PR5 R3, 2026-12-20): SERVER-FIRST. The screen
  /// renders the SERVER's full per-entity field list (GET /school/forms/:tab,
  /// 28 / 17 / 16) — never a stale device copy. The device copy is only the
  /// offline fallback when every server read fails (named in the banner).
  Future<void> _load() async {
    setState(() {
      _loading = true;
      _serverLoaded = false;
      _syncError = null;
    });
    final res = await _sync.loadFlat();
    if (!mounted) return;
    if (res.error != null) {
      // Offline fallback — the device copy, with the failure NAMED.
      final device = await FormSettingsStore.load();
      if (!mounted) return;
      setState(() {
        _fs = device;
        _loading = false;
        _serverLoaded = false;
        _syncError = 'Server settings unavailable — showing this device’s copy. '
            '(${res.error})';
      });
      return;
    }
    final doc = res.settings;
    if (doc == null || doc.isEmpty) {
      setState(() {
        _formId = res.id;
        _loading = false;
        _serverLoaded = true;
      });
      return;
    }
    final server = FormSettings.fromJson(doc);
    if (!mounted) return;
    setState(() {
      _formId = res.id;
      _fs = server;
      _loading = false;
      _serverLoaded = true;
      _syncError = null;
    });
  }

  String get _roleKey => _tabKeys[_tab];
  List<FsField> get _fields => _fs.forRole(_roleKey);
  List<FsCustom> get _customs => _fs.customForRole(_roleKey);

  void _setCustoms(List<FsCustom> v) => setState(() {
        switch (_tab) {
          case 0:
            _fs.customStudent = v;
          case 1:
            _fs.customTeacher = v;
          default:
            _fs.customStaff = v;
        }
      });

  /// SAVE (prototype `fs-save`): the device copy first, then the campus
  /// document (`PUT /school/forms/:id`, or `POST /forms` on the first save).
  Future<void> _save() async {
    if (_saving) return;
    setState(() => _saving = true);
    await FormSettingsStore.save(_fs);
    final res = await _sync.save(_formId, _fs.toJson());
    if (!mounted) return;
    if (res.error != null) {
      setState(() {
        _saving = false;
        _syncError = 'Server save failed — this change is on this device only. '
            '(${res.error})';
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text('Saved on this device only. Server said: ${res.error}'),
      ));
      return;
    }
    setState(() {
      _saving = false;
      _formId = res.id;
      _serverLoaded = true;
      _syncError = null;
    });
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
      content: Text('Form settings saved to the school (PUT /school/forms/:id) — '
          'every Principal of this campus reads the same document, and the Add '
          'Student / Add Teacher / Add Staff forms use these toggles.'),
    ));
  }

  /// Every toggle persists immediately (the prototype publishes its config on
  /// each change): device copy first, then the campus document.
  Future<void> _persist() async {
    await FormSettingsStore.save(_fs);
    final id = _formId;
    if (id == null) return; // no row yet — Save creates it
    final res = await _sync.save(id, _fs.toJson());
    if (!mounted) return;
    if (res.error != null) {
      setState(() => _syncError =
          'Server sync failed — this change is on this device only. (${res.error})');
    } else if (_syncError != null) {
      setState(() => _syncError = null);
    }
  }

  /// Prototype `fs-on`: hiding a field clears its Required flag; a locked key
  /// field cannot be hidden.
  void _setOn(FsField f, bool v) {
    if (f.lock) return;
    setState(() {
      f.on = v;
      if (!v) f.req = false;
    });
    _persist();
  }

  /// Prototype `fs-req`.
  void _setReq(FsField f, bool v) {
    if (f.lock || !f.on) return;
    setState(() => f.req = v);
    _persist();
  }

  /// Prototype `fs-admn` — Auto-generate number vs manual entry (BR-040).
  void _setAdmn(bool auto) {
    setState(() => _fs.admn = auto ? 'auto' : 'manual');
    _persist();
  }

  // ── widgets ────────────────────────────────────────────────────────────────

  Widget _card(List<Widget> children) =>
      SectionCard(flat: false, padding: EdgeInsets.zero, children: children);

  /// Prototype `.more-group-title` (uppercase group head + trailing pill/chip).
  Widget _groupTitle(String title, {Widget? trailing, bool primary = false}) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 6),
      child: Row(
        children: [
          Flexible(
            child: Text(
              title.toUpperCase(),
              style: TextStyle(
                fontSize: M3Type.tiny,
                fontWeight: FontWeight.w700,
                letterSpacing: .6,
                color: primary ? cs.primary : cs.onSurfaceVariant,
              ),
            ),
          ),
          const Spacer(),
          if (trailing != null) trailing,
        ],
      ),
    );
  }

  Widget _rowShell(Widget child, {bool top = true}) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        border: top
            ? Border(top: BorderSide(color: cs.outlineVariant.withOpacity(.6)))
            : null,
      ),
      child: child,
    );
  }

  Widget _sw(bool value, ValueChanged<bool>? onChanged) => SizedBox(
        height: 32,
        child: FittedBox(
          child: Switch(value: value, onChanged: onChanged),
        ),
      );

  Widget _ctrlLabel(String t) {
    final cs = Theme.of(context).colorScheme;
    return Text(t, style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant));
  }

  /// Prototype `PR_fsfield` row — label (+ `key` pill for the C24 primary key),
  /// then "Required [switch]" and "Show [switch]". A locked field reads
  /// "Always required" / "Always shown"; Required is disabled while Show is off.
  Widget _toggleRow(FsField f, {required bool top}) {
    final cs = Theme.of(context).colorScheme;
    return _rowShell(
      Row(
        children: [
          Expanded(
            child: Row(
              children: [
                Flexible(
                  child: InkWell(
                    onTap: f.lock ? null : () => _editLabel(f),
                    child: Text(f.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                  ),
                ),
                if (f.lock) ...[
                  const SizedBox(width: 6),
                  PrPill('key', tone: PillTone.neutral),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          _ctrlLabel('Required'),
          const SizedBox(width: 4),
          if (f.lock)
            _ctrlLabel('Always required')
          else
            _sw(f.req, f.on ? (v) => _setReq(f, v) : null),
          const SizedBox(width: 10),
          _ctrlLabel('Show'),
          const SizedBox(width: 4),
          if (f.lock)
            _ctrlLabel('Always shown')
          else
            _sw(f.on, (v) => _setOn(f, v)),
        ],
      ),
      top: top,
    );
  }

  /// Prototype `PR_fsfield` row for a principal-added custom field: label + the
  /// field TYPE pill, Required/Show switches (Required disabled while hidden)
  /// and the delete action.
  Widget _customRow(FsCustom c, {required bool top}) {
    final cs = Theme.of(context).colorScheme;
    return _rowShell(
      Row(
        children: [
          Expanded(
            child: Row(
              children: [
                Flexible(
                  child: Text(c.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                ),
                const SizedBox(width: 6),
                PrPill(c.type, tone: PillTone.neutral),
              ],
            ),
          ),
          const SizedBox(width: 8),
          _ctrlLabel('Required'),
          const SizedBox(width: 4),
          _sw(c.req, c.on
              ? (v) {
                  setState(() => c.req = v);
                  _persist();
                }
              : null),
          const SizedBox(width: 10),
          _ctrlLabel('Show'),
          const SizedBox(width: 4),
          _sw(c.on, (v) {
            setState(() {
              c.on = v;
              if (!v) c.req = false;
            });
            _persist();
          }),
          IconButton(
            icon: const Icon(Icons.delete_outline, size: 18),
            tooltip: 'Delete ${c.label}',
            onPressed: () {
              _setCustoms(_customs.where((e) => e.id != c.id).toList());
              _persist();
            },
          ),
        ],
      ),
      top: top,
    );
  }

  /// Prototype `admCard` — Admission Number (primary key): auto/manual switch,
  /// the resulting entry mode, and the C24 protection note.
  Widget _admCard() {
    final cs = Theme.of(context).colorScheme;
    final auto = _fs.admn == 'auto';
    Widget row(String title, String sub, Widget trailing, {bool top = true}) =>
        _rowShell(
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: TextStyle(fontSize: M3Type.listSub, color: cs.onSurface)),
                    Text(sub,
                        style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              trailing,
            ],
          ),
          top: top,
        );
    return _card([
      _groupTitle('Admission Number',
          trailing: PrPill('primary key', tone: PillTone.neutral)),
      row(
        'Auto-generate number',
        auto
            ? 'System allots the next unique number to every student on manual entry by Teacher or Staff (BR-040).'
            : 'School allots its own Admission / SR number. Enter it manually — it must stay unique within the school (BR-040).',
        _sw(auto, _setAdmn),
        top: false,
      ),
      row(
        auto ? 'Next number (preview)' : 'Entry mode',
        auto
            ? 'Assigned automatically while a Teacher or Staff adds the student.'
            : 'Teacher / Staff type the unique number. Blank or duplicate is rejected.',
        // The next number is allotted server-side (nextAdmissionNo) and no read
        // exposes it, so it renders `—` — never an invented number.
        PrPill(auto ? 'AUTO · —' : 'MANUAL', tone: auto ? PillTone.ok : null),
      ),
      row(
        'Editable by Teacher?',
        'Admission Number is protected from Teacher editing (BR-041 / C24).',
        PrPill('Locked'),
      ),
    ]);
  }

  /// Prototype `PR_nsBulkCard` head + file options — the real entry into the
  /// shared BulkUploadScreen (no dead button, no inline fake import).
  Widget _bulkCard() {
    final cs = Theme.of(context).colorScheme;
    final onBulk = widget.onBulk;
    Widget opt(IconData ic, String label, String sub) => Expanded(
          child: InkWell(
            onTap: onBulk == null ? null : () => onBulk('student'),
            borderRadius: BorderRadius.circular(12),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
              decoration: BoxDecoration(
                color: cs.surface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: cs.outlineVariant),
              ),
              child: Row(
                children: [
                  Icon(ic, size: 18, color: cs.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(label,
                            style: TextStyle(
                                fontSize: M3Type.small,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurface)),
                        Text(sub,
                            style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
    return _card([
      Padding(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: cs.primaryContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.upload_outlined, size: 18, color: cs.onPrimaryContainer),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Bulk upload',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface)),
                Text('Add many students at once',
                    style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ],
        ),
      ),
      Padding(
        padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
        child: Row(
          children: [
            opt(Icons.insert_drive_file_outlined, 'CSV', '.csv file'),
            const SizedBox(width: 10),
            opt(Icons.grid_view_outlined, 'Excel', '.xls / .xlsx'),
          ],
        ),
      ),
    ]);
  }

  /// Prototype "Authority note" card.
  Widget _authorityCard() {
    final cs = Theme.of(context).colorScheme;
    return _card([
      _groupTitle('Authority note'),
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PrPill('PRS check', tone: PillTone.warn),
            const SizedBox(height: 8),
            Text(
              'PRS 14.3 assigns Form Settings to the Vendor or School Admin; the '
              'Principal row is "edit fields until Verify & Lock". Principal / Super '
              'Principal configuring this screen is an owner-requested extension to be '
              'reconciled with the PRS. Teachers tab is mock data — the PRS defines no '
              'Teacher ID-card form.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ],
        ),
      ),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    if (_loading) return const Center(child: CircularProgressIndicator());
    final fields = _fields;
    final enabled = fields.where((f) => f.on).length;
    final customs = _customs;
    final tabLabel = _tabs[_tab];
    final addTarget = _tab == 0 ? 'Add Student' : (_tab == 1 ? 'Add Teacher' : 'Add Staff');

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('Form Settings',
            marginTop: 0,
            trailing: PrActionChip('Save',
                icon: Icons.task_alt, filled: true, onTap: _saving ? null : _save)),
        Text(
            'Choose which ID-card form fields are shown to the user and which are '
            'mandatory to fill. Applies to the collection form used by Teachers and '
            'Staff (PRS 14.3).',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
        const SizedBox(height: 10),
        PrSegTabs(tabs: _tabs, selected: _tab, onSelect: (i) => setState(() => _tab = i)),
        const SizedBox(height: 12),
        _admCard(),
        const SizedBox(height: 12),
        _card([
          _groupTitle('$tabLabel fields',
              trailing: PrPill('$enabled/${fields.length} shown',
                  tone: enabled == fields.length ? PillTone.ok : null)),
          for (var i = 0; i < fields.length; i++) _toggleRow(fields[i], top: i > 0),
          const SizedBox(height: 6),
        ]),
        const SizedBox(height: 12),
        _card([
          _groupTitle('Custom fields',
              primary: true,
              trailing:
                  PrActionChip('Add Field', icon: Icons.add_outlined, onTap: _addCustom)),
          if (customs.isEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 6, 16, 16),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.info_outline, size: 16, color: cs.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                        'No custom fields yet. Tap + Add Field to create one for this tab.',
                        style:
                            TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  ),
                ],
              ),
            )
          else ...[
            for (var i = 0; i < customs.length; i++) _customRow(customs[i], top: i > 0),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 14),
              child: Text('These appear in $addTarget under “Additional Details”.',
                  style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
            ),
          ],
        ]),
        if (_tab == 0 && widget.onBulk != null) ...[
          const SizedBox(height: 12),
          _bulkCard(),
        ],
        const SizedBox(height: 12),
        _authorityCard(),
        const SizedBox(height: 12),
        PrBanner(
          icon: _serverLoaded ? Icons.cloud_done_outlined : Icons.smartphone_outlined,
          child: Text(
            _serverLoaded
                ? 'Where this is stored: the school’s form-settings document on the server '
                    '(PUT /school/forms/:id, PRS 14.3) — every Principal of this campus reads '
                    'the same toggles. A copy is cached on this device (SharedPreferences, key '
                    'edumid.formsettings.v1) so $addTarget keeps working offline. Every toggle '
                    'persists immediately; Save confirms the server write.'
                : 'Where this is stored: this device (SharedPreferences, key '
                    'edumid.formsettings.v1 — the prototype’s localStorage key) until the school’s '
                    'server document is read. Save writes it to the server (POST /forms on the '
                    'first save, then PUT /school/forms/:id). The toggles drive $addTarget either way.',
            style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
          ),
        ),
        if (_syncError != null)
          PrBanner(
            icon: Icons.cloud_off_outlined,
            child: Text(_syncError!,
                style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ),
      ],
    );
  }

  /// Prototype `fs-*` label edit — a locked C24 key label is fixed.
  Future<void> _editLabel(FsField f) async {
    final c = TextEditingController(text: f.label);
    _dialogCtrls.add(c);
    final v = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Field label'),
        content: TextField(
          controller: c,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Label shown on the form'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, c.text.trim()),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    if (v == null || v.isEmpty || v == f.label) return;
    setState(() => f.label = v);
    _persist();
  }

  /// Prototype `PR_renderFieldDialog` — "Add custom field": label, Field type
  /// chips (with the prototype's badges), Options (choice types), the live
  /// Field preview, and the Required / Visible switches.
  Future<void> _addCustom() async {
    final labelC = TextEditingController();
    final optC = TextEditingController();
    final pvC = TextEditingController();
    _dialogCtrls.addAll([labelC, optC, pvC]);
    String type = 'Text';
    bool req = true, vis = true;
    final opts = <String>[];

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) {
          final cs = Theme.of(ctx).colorScheme;

          void addOpt() {
            final v = optC.text.trim();
            if (v.isEmpty) return;
            setD(() => opts.add(v));
            optC.clear();
          }

          Widget previewInput() {
            switch (type) {
              case 'Number':
                return fsText(ctx, pvC, hint: 'Enter a number', digits: 12);
              case 'Email':
                return fsText(ctx, pvC,
                    hint: 'name@yourdomain.com', icon: Icons.mail_outline);
              case 'Phone':
                return fsText(ctx, pvC,
                    hint: '10-digit number', phone: true, icon: Icons.phone_outlined);
              case 'Date':
                return FsDateField(ctrl: pvC, hint: 'dd/mm/yyyy');
              case 'Text area':
                return fsText(ctx, pvC, hint: 'Multi-line text', maxLines: 3);
              case 'Image':
                return FsPhotoPicker(ctrl: pvC);
              case 'Dropdown':
              case 'Radio':
                return opts.isEmpty
                    ? fsText(ctx, pvC, hint: 'Add options first', icon: Icons.info_outline)
                    : fsDropdown(ctx, List.of(opts), pvC,
                        hint:
                            'Select ${labelC.text.trim().isEmpty ? 'option' : labelC.text.trim()}');
              case 'Checkbox':
              case 'Multi-select':
                return opts.isEmpty
                    ? fsText(ctx, pvC, hint: 'Add options first', icon: Icons.info_outline)
                    : fsMultiSelect(ctx, List.of(opts), pvC);
              default:
                return fsText(ctx, pvC, hint: 'Text');
            }
          }

          return AlertDialog(
            title: const Text('Add custom field'),
            content: SizedBox(
              width: 460,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextField(
                      controller: labelC,
                      decoration: const InputDecoration(
                        labelText: 'Field label *',
                        hintText: 'e.g. Section, Roll number',
                      ),
                      onChanged: (_) => setD(() {}),
                    ),
                    const SizedBox(height: 14),
                    Text('Field type',
                        style: TextStyle(
                            fontSize: M3Type.small,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final t in kCustomTypes)
                          ChoiceChip(
                            label: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 6, vertical: 1),
                                  decoration: BoxDecoration(
                                    color: cs.surfaceContainerHighest,
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(kCustomTypeBadge[t] ?? 'Tt',
                                      style: TextStyle(
                                          fontSize: M3Type.tiny,
                                          fontWeight: FontWeight.w700,
                                          color: cs.onSurfaceVariant)),
                                ),
                                const SizedBox(width: 6),
                                Text(t, style: const TextStyle(fontSize: M3Type.small)),
                              ],
                            ),
                            selected: type == t,
                            onSelected: (_) => setD(() => type = t),
                          ),
                      ],
                    ),
                    if (isFsChoice(type)) ...[
                      const SizedBox(height: 12),
                      Text('Options',
                          style: TextStyle(
                              fontSize: M3Type.small,
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface)),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: optC,
                              decoration: const InputDecoration(
                                hintText: 'Type option and press +',
                                isDense: true,
                              ),
                              onSubmitted: (_) => addOpt(),
                            ),
                          ),
                          const SizedBox(width: 8),
                          // Prototype `PR-cf-optadd`: tonal button, `+` icon and
                          // a literal '+' with the accessible name "Add option".
                          Tooltip(
                            message: 'Add option',
                            child: FilledButton.tonal(
                              onPressed: addOpt,
                              style: FilledButton.styleFrom(
                                minimumSize: const Size(52, 40),
                                padding: const EdgeInsets.symmetric(horizontal: 10),
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.add, size: 18),
                                  SizedBox(width: 2),
                                  Text('+', style: TextStyle(fontSize: M3Type.small)),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                      if (opts.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: [
                              for (final o in opts)
                                InputChip(
                                  label: Text(o,
                                      style: const TextStyle(fontSize: M3Type.small)),
                                  onDeleted: () => setD(() => opts.remove(o)),
                                  deleteIcon: const Icon(Icons.close, size: 14),
                                ),
                            ],
                          ),
                        )
                      else
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Text('Add the choices users will pick from.',
                              style: TextStyle(
                                  fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                        ),
                    ],
                    const SizedBox(height: 14),
                    Text('Field preview',
                        style: TextStyle(
                            fontSize: M3Type.small,
                            fontWeight: FontWeight.w600,
                            color: cs.onSurface)),
                    const SizedBox(height: 6),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: cs.surfaceContainerLow,
                        border: Border.all(color: cs.outlineVariant),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${labelC.text.trim().isEmpty ? 'Field label' : labelC.text.trim()}${req ? ' *' : ''}',
                            style: TextStyle(
                                fontSize: M3Type.tiny,
                                fontWeight: FontWeight.w600,
                                color: cs.onSurfaceVariant),
                          ),
                          const SizedBox(height: 6),
                          previewInput(),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      dense: true,
                      title: const Text('Required field',
                          style: TextStyle(fontSize: M3Type.small)),
                      subtitle: Text('User must fill this field',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      value: req,
                      onChanged: (v) => setD(() => req = v),
                    ),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      dense: true,
                      title: const Text('Visible in form',
                          style: TextStyle(fontSize: M3Type.small)),
                      subtitle: Text('Shown to users filling the form',
                          style: TextStyle(
                              fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
                      value: vis,
                      onChanged: (v) => setD(() => vis = v),
                    ),
                  ],
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => setD(() {
                  labelC.clear();
                  optC.clear();
                  opts.clear();
                  type = 'Text';
                  req = true;
                  vis = true;
                }),
                child: const Text('Clear'),
              ),
              TextButton(
                  onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
              FilledButton(
                onPressed: () {
                  if (labelC.text.trim().isEmpty) {
                    ScaffoldMessenger.of(ctx).showSnackBar(
                      const SnackBar(content: Text('Field label is required.')),
                    );
                    return;
                  }
                  if (isFsChoice(type) && opts.isEmpty) {
                    ScaffoldMessenger.of(ctx).showSnackBar(
                      const SnackBar(content: Text('Add at least one option.')),
                    );
                    return;
                  }
                  Navigator.pop(ctx, true);
                },
                child: const Text('Add field'),
              ),
            ],
          );
        },
      ),
    );

    final label = labelC.text.trim();
    // The dialog route is still animating out when `showDialog` resolves, so
    // disposing the controllers here throws "used after being disposed".
    // They stay owned by this screen and are released in dispose().
    if (ok != true || label.isEmpty) return;
    _setCustoms([
      ..._customs,
      FsCustom(
        id: 'cf_${DateTime.now().millisecondsSinceEpoch}',
        label: label,
        type: type,
        options: List.of(opts),
        req: req,
        on: vis,
      ),
    ]);
    await _persist();
  }
}
