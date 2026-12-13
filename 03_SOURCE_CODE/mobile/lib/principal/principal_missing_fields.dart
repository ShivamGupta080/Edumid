import 'dart:convert';

import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_theme.dart';
import 'principal_widgets.dart';

/// "Missing Fields Summary" screen (owner reference: the per-field completeness
/// screen — purple Field Name / Missing Count header, one row per form field,
/// and an overall completeness ring card with an "Improve Now" action).
///
/// Reached from the "Missing Fields Summary" button on [StatusFilterScreen]
/// (Principal / Vice-Principal / Super-Principal / Owner class + member tabs).
///
/// DYNAMIC (per form setting): the row set is read from the school's live form
/// definitions (GET /forms -> form_settings.settings) when the settings carry a
/// parseable field list; otherwise it falls back to the per-role default field
/// set used by the Form-set screen. Missing counts are computed live from the
/// roster in scope (class-filtered for students).
///
/// HONEST (C28): the school read projections do NOT expose every form field —
/// students carry no photo / DOB / address, teachers no subject / photo, staff
/// no email / phone / photo. A field whose data is not exposed renders an
/// honest '—' with a "not exposed yet" note, never a fabricated missing count.
class MissingFieldsSummaryScreen extends StatefulWidget {
  const MissingFieldsSummaryScreen({
    super.key,
    required this.api,
    required this.fetch,
    required this.entityLabel,
    required this.title,
    this.onBack,
  });

  final Api api;
  final Future<List<dynamic>> Function() fetch;
  final String entityLabel; // 'students' | 'teachers' | 'staff'
  final String title;
  final VoidCallback? onBack;

  @override
  State<MissingFieldsSummaryScreen> createState() =>
      _MissingFieldsSummaryScreenState();
}

class _MissingFieldsSummaryScreenState extends State<MissingFieldsSummaryScreen> {
  List<dynamic> _roster = const [];
  List<_FieldDef> _fields = const [];
  bool _loading = true;
  String? _error;
  bool _fromSettings = false;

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
      final results = await Future.wait([
        widget.fetch(),
        widget.api.forms().catchError((_) => const <dynamic>[]),
      ]);
      final roster = results[0];
      final forms = results[1];
      if (!mounted) return;
      final fields = _fieldsFor(forms, roster);
      setState(() {
        _roster = roster;
        _fields = fields;
        _fromSettings = fields.any((f) => f.fromSettings);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not compute missing fields.';
        _loading = false;
      });
    }
  }

  String get _entity => switch (widget.entityLabel) {
        'teachers' => 'teachers',
        'staff' => 'staff',
        _ => 'students',
      };

  String get _entitySing => switch (widget.entityLabel) {
        'teachers' => 'teacher',
        'staff' => 'staff member',
        _ => 'student',
      };

  /// Keys the school read projections actually expose for this entity.
  Set<String> get _exposed => switch (widget.entityLabel) {
        'teachers' => {
            'fullName', 'name', 'email', 'phone', 'phoneNumber', 'mobile', 'status',
          },
        'staff' => {
            'fullName', 'name', 'roleName', 'role', 'designation', 'status',
          },
        _ => {
            'fullName', 'name', 'admissionNo', 'admission_number', 'className',
            'classId', 'class_name', 'rollNo', 'roll_number', 'guardian',
            'guardianName', 'guardian_name', 'bloodGroup', 'blood_group', 'gender',
            'status',
          },
      };

  /// Per-role default field set (mirrors the Form-set screen's defaults).
  List<(String, List<String>)> get _defaults => switch (widget.entityLabel) {
        'teachers' => [
            ('Full name', ['fullName', 'name']),
            ('Subject', ['subject', 'subjects']),
            ('Email', ['email']),
            ('Phone', ['phone', 'phoneNumber', 'mobile']),
            ('Photo', ['photoUrl', 'photo', 'photo_url']),
          ],
        'staff' => [
            ('Full name', ['fullName', 'name']),
            ('Staff role', ['roleName', 'role', 'designation']),
            ('Email', ['email']),
            ('Phone', ['phone']),
            ('Photo', ['photoUrl', 'photo', 'photo_url']),
          ],
        _ => [
            ('Full name', ['fullName', 'name']),
            ('Admission number', ['admissionNo', 'admission_number']),
            ('Class', ['className', 'classId', 'class_name']),
            ('Roll number', ['rollNo', 'roll_number']),
            ('Guardian name', ['guardian', 'guardianName', 'guardian_name']),
            ('Blood group', ['bloodGroup', 'blood_group']),
            ('Gender', ['gender']),
            ('Photo', ['photoUrl', 'photo', 'photo_url']),
            ('Date of birth', ['dob', 'dateOfBirth', 'date_of_birth']),
            ('Address', ['address']),
          ],
      };

  /// Map a form label to candidate record keys (normalized).
  List<String> _keysFor(String label) {
    final l = label.trim().toLowerCase();
    for (final (name, keys) in _defaults) {
      if (name.toLowerCase() == l) return keys;
    }
    // Derived snake_case key from the label (best-effort dynamic mapping).
    final snake = l.replaceAll(RegExp(r'[^a-z0-9]+'), '_').replaceAll(RegExp(r'^_|_$'), '');
    return [if (snake.isNotEmpty) snake];
  }

  /// Extract the configured field list from the school's form settings.
  /// Tolerates: settings as a Map with `fields` (list of maps each having a
  /// label/name/key), or a per-entity map, or a plain Map of label -> config.
  List<(String, List<String>)> _labelsFromSettings(dynamic settings) {
    List<String> labels = [];

    void collect(dynamic node) {
      if (node is Map) {
        for (final key in ['fields', 'fieldList', 'fieldsList', widget.entityLabel]) {
          final v = node[key];
          if (v is List) {
            for (final f in v) {
              if (f is Map) {
                final lab = f['label'] ?? f['name'] ?? f['title'] ?? f['key'];
                if (lab is String && lab.isNotEmpty) labels.add(lab);
              } else if (f is String && f.isNotEmpty) {
                labels.add(f);
              }
            }
            if (labels.isNotEmpty) return;
          }
        }
        // Map of label -> config / label -> type.
        for (final e in node.entries) {
          if (e.key is String && e.value is! Map && e.value is! List) {
            labels.add(e.key as String);
          }
        }
      } else if (node is List) {
        for (final f in node) {
          if (f is Map) {
            final lab = f['label'] ?? f['name'] ?? f['title'] ?? f['key'];
            if (lab is String && lab.isNotEmpty) labels.add(lab);
          } else if (f is String && f.isNotEmpty) {
            labels.add(f);
          }
        }
      }
    }

    if (settings is Map) {
      collect(settings);
    } else if (settings is List) {
      collect(settings);
    } else if (settings is String && settings.isNotEmpty) {
      // A JSON string form setting — try decode.
      try {
        collect(JsonDecoder().convert(settings));
      } catch (_) {}
    }
    // De-duplicate, keep order.
    final seen = <String>{};
    return [
      for (final l in labels)
        if (seen.add(l)) (l, _keysFor(l)),
    ];
  }

  List<_FieldDef> _fieldsFor(List<dynamic> forms, List<dynamic> roster) {
    List<(String, List<String>)> defs = _defaults;
    bool fromSettings = false;
    if (forms.isNotEmpty) {
      final first = forms.first;
      if (first is Map) {
        final settings = first['settings'];
        final fromSettingsList = _labelsFromSettings(settings);
        if (fromSettingsList.isNotEmpty) {
          defs = fromSettingsList;
          fromSettings = true;
        }
      }
    }
    final rosterMaps = roster
        .map((e) => e is Map ? Map<String, dynamic>.from(e) : <String, dynamic>{})
        .toList();
    return [
      for (final (label, keys) in defs)
        _buildDef(label, keys, rosterMaps, fromSettings),
    ];
  }

  _FieldDef _buildDef(
      String label, List<String> keys, List<Map<String, dynamic>> roster, bool fromSettings) {
    // Only keys the projection actually exposes are reportable.
    final reportable = keys.where(_exposed.contains).toList();
    if (reportable.isEmpty) {
      return _FieldDef(
          label: label,
          keys: keys,
          exposed: false,
          missing: null,
          total: roster.length,
          fromSettings: fromSettings);
    }
    int missing = 0;
    for (final r in roster) {
      final any = reportable.any((k) {
        final v = r[k];
        return v != null && v.toString().trim().isNotEmpty;
      });
      if (!any) missing++;
    }
    return _FieldDef(
        label: label,
        keys: keys,
        exposed: true,
        missing: missing,
        total: roster.length,
        fromSettings: fromSettings);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6FA),
      appBar: AppBar(
        backgroundColor: const Color(0xFF5E35B1),
        foregroundColor: Colors.white,
        leading: widget.onBack != null
            ? IconButton(
                icon: const Icon(Icons.arrow_back), onPressed: widget.onBack)
            : null,
        title: Text('Missing Fields Summary',
            style: const TextStyle(
                color: Colors.white, fontWeight: FontWeight.w700)),
      ),
      body: PrAsync(
        loading: _loading,
        error: _error,
        items: _roster,
        onRetry: _load,
        emptyIcon: Icons.fact_check_outlined,
        emptyTitle: 'No ${_entity} to summarise',
        emptySub: 'Add a ${_entitySing} to start tracking completeness.',
        builder: (context, _) => Column(
          children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                children: [
                  Text(widget.title,
                      style: TextStyle(
                          fontSize: M3Type.sectionHead,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface)),
                  const SizedBox(height: 2),
                  Text('Track completeness of ${_entitySing} data fields',
                      style: TextStyle(
                          fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                  if (_fromSettings) ...[
                    const SizedBox(height: 6),
                    Row(children: [
                      Icon(Icons.tune, size: 14, color: cs.primary),
                      const SizedBox(width: 4),
                      Expanded(
                          child: Text('Fields from live form settings',
                              style: TextStyle(
                                  fontSize: M3Type.small, color: cs.primary))),
                    ]),
                  ],
                  const SizedBox(height: 14),
                  // Purple column header.
                  Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 16, vertical: 12),
                    decoration: BoxDecoration(
                      color: const Color(0xFF5E35B1),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(children: [
                      const Expanded(
                          child: Text('Field Name',
                              style: TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700))),
                      Text('Missing Count',
                          style: TextStyle(
                              color: Colors.white.withOpacity(0.9),
                              fontWeight: FontWeight.w600)),
                    ]),
                  ),
                  const SizedBox(height: 6),
                  for (final f in _fields) _fieldRow(context, cs, f),
                ],
              ),
            ),
            _overallCard(context, cs),
          ],
        ),
      ),
    );
  }

  Widget _fieldRow(BuildContext context, ColorScheme cs, _FieldDef f) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 4),
      child: Row(children: [
        Container(
          width: 40, height: 40, alignment: Alignment.center,
          decoration: BoxDecoration(
            color: const Color(0xFF5E35B1).withOpacity(0.12),
            borderRadius: BorderRadius.circular(10),
          ),
          child: const Icon(Icons.person_outline, color: Color(0xFF5E35B1)),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(f.label,
              style: TextStyle(
                  fontSize: M3Type.listTitle,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface)),
        ),
        if (!f.exposed)
          Text('—',
              style: TextStyle(
                  fontWeight: FontWeight.w700, color: cs.onSurfaceVariant))
        else if (f.missing == 0)
          Row(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.check_circle, size: 16, color: Color(0xFF22A06B)),
            const SizedBox(width: 4),
            Text('Complete',
                style: TextStyle(
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF22A06B))),
          ])
        else
          Text('${f.missing} / ${f.total} Missing',
              style: TextStyle(
                  fontWeight: FontWeight.w700, color: const Color(0xFFE5484D))),
      ]),
    );
  }

  Widget _overallCard(BuildContext context, ColorScheme cs) {
    final total = _fields.length;
    final complete = _fields.where((f) => f.exposed && f.missing == 0).length;
    final pct = total == 0 ? 0.0 : complete / total;
    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest.withOpacity(0.6),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(children: [
        SizedBox(
          width: 52, height: 52,
          child: Stack(alignment: Alignment.center, children: [
            CircularProgressIndicator(
                value: pct,
                strokeWidth: 6,
                backgroundColor: cs.surfaceContainerHighest,
                color: const Color(0xFF5E35B1)),
            Text('${(pct * 100).round()}%',
                style: TextStyle(
                    fontSize: M3Type.small,
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface)),
          ]),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Overall Data Completeness',
                style: TextStyle(
                    fontSize: M3Type.listTitle, fontWeight: FontWeight.w700)),
            const SizedBox(height: 2),
            Text('$complete of $total fields complete',
                style: TextStyle(
                    fontSize: M3Type.small, color: cs.onSurfaceVariant)),
          ]),
        ),
        PrActionChip('Improve Now', icon: Icons.arrow_forward_outlined,
            onTap: () => ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                    content: Text(
                        'Update missing fields from the ${_entitySing} roster list.'))),
            filled: true),
      ]),
    );
  }
}

class _FieldDef {
  final String label;
  final List<String> keys;
  final bool exposed;
  final int? missing; // null when not exposed
  final int total;
  final bool fromSettings;
  const _FieldDef({
    required this.label,
    required this.keys,
    required this.exposed,
    required this.missing,
    required this.total,
    required this.fromSettings,
  });
}
