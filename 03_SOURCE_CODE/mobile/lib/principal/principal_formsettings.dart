import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';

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
    Map<String, dynamic> f = (j['fields'] ?? const {}) as Map<String, dynamic>;
    Map<String, dynamic> c = (j['custom'] ?? const {}) as Map<String, dynamic>;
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
    {bool studentName = false}) {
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
      return FsPhotoPicker(ctrl: ctrl);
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
  const FsPhotoPicker({super.key, required this.ctrl, this.required = false});

  final TextEditingController ctrl;
  final bool required;

  @override
  State<FsPhotoPicker> createState() => _FsPhotoPickerState();
}

class _FsPhotoPickerState extends State<FsPhotoPicker> {
  Uint8List? _bytes;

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
            onTap: () => _bytes == null ? _pick(ImageSource.camera) : _showViewer(context),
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
              child: _bytes == null
                  ? Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.person_outline, size: 44, color: cs.outline),
                        const SizedBox(height: 4),
                        Text('Add photo',
                            style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
                      ],
                    )
                  : Image.memory(_bytes!, fit: BoxFit.cover, width: double.infinity, height: double.infinity),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Center(
          child: Text(
            _bytes == null
                ? 'Tap the circle to capture, or use the buttons below'
                : 'Tap the photo to enlarge',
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
