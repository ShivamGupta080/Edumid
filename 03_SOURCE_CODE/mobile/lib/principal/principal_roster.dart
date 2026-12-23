import 'package:flutter/material.dart';

import '../api.dart';
import '../m3/m3_components.dart';
import 'principal_widgets.dart';

/// Roster row model parsed from `GET /school/students` (contract shape):
/// {id, admissionNo, fullName, rollNo, gender, guardian, bloodGroup, status}.
class StudentModel {
  const StudentModel({
    required this.id,
    required this.admissionNo,
    required this.fullName,
    required this.rollNo,
    required this.gender,
    required this.guardian,
    required this.bloodGroup,
    required this.status,
  });

  final String id;
  final String admissionNo;
  final String fullName;
  final int rollNo;
  final String gender;
  final String guardian;
  final String bloodGroup;
  final String status;

  factory StudentModel.fromMap(Map<String, dynamic> m) {
    String s(dynamic v) => (v == null) ? '' : v.toString();
    return StudentModel(
      id: s(m['id']),
      admissionNo: s(m['admissionNo']),
      fullName: s(m['fullName']),
      rollNo: (m['rollNo'] as num?)?.toInt() ?? 0,
      gender: s(m['gender']),
      guardian: s(m['guardian']),
      bloodGroup: s(m['bloodGroup']),
      status: s(m['status']).isEmpty ? 'active' : s(m['status']),
    );
  }

  /// The rich roster meta line: `ADM-1000 · Roll 1 · Guardian: Parent 0`.
  String get metaLine {
    final parts = <String>[
      if (admissionNo.isNotEmpty) admissionNo,
      if (rollNo > 0) 'Roll $rollNo',
      if (guardian.isNotEmpty) 'Guardian: $guardian',
    ];
    return parts.join(' · ');
  }
}

/// The prototype's STUDENTS roster (`data-screen="data"`): a search box,
/// filter/sort chips, and a list of `.roster-item` rows rendered from the
/// REAL `GET /school/students` data. Tapping a row opens the STUDENT detail
/// screen; the + button opens the New Student form.
class PrincipalRosterScreen extends StatefulWidget {
  const PrincipalRosterScreen({
    super.key,
    required this.api,
    required this.students,
    required this.loading,
    required this.error,
    required this.onRetry,
    required this.onOpenStudent,
    required this.onAddStudent,
  });

  final Api api;
  final List<dynamic> students;
  final bool loading;
  final String? error;
  final VoidCallback onRetry;
  final ValueChanged<StudentModel> onOpenStudent;
  final VoidCallback onAddStudent;

  @override
  State<PrincipalRosterScreen> createState() => _PrincipalRosterScreenState();
}

enum _SortMode { name, roll }

class _PrincipalRosterScreenState extends State<PrincipalRosterScreen> {
  String _query = '';
  _SortMode _sort = _SortMode.name;

  List<StudentModel> get _filtered {
    final all = widget.students
        .map((e) => StudentModel.fromMap(e as Map<String, dynamic>))
        .toList();
    final q = _query.trim().toLowerCase();
    final list = q.isEmpty
        ? all
        : all
            .where((s) =>
                s.fullName.toLowerCase().contains(q) ||
                s.admissionNo.toLowerCase().contains(q) ||
                s.guardian.toLowerCase().contains(q))
            .toList();
    list.sort((a, b) =>
        _sort == _SortMode.name
            ? a.fullName.compareTo(b.fullName)
            : a.rollNo.compareTo(b.rollNo));
    return list;
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final rows = _filtered;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // `.search-box`
        TextField(
          onChanged: (v) => setState(() => _query = v),
          decoration: InputDecoration(
            hintText: 'Search name, admission no, guardian',
            prefixIcon: const Icon(Icons.search),
            filled: true,
            fillColor: cs.surfaceContainerHighest,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(28),
              borderSide: BorderSide.none,
            ),
          ),
        ),
        const SizedBox(height: 12),
        // `.chips` — sort + status filter + add
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            M3Chip(
              'Sort: ${_sort == _SortMode.name ? 'Name' : 'Roll no'}',
              icon: Icons.sort,
              selected: true,
              onTap: () => setState(() =>
                  _sort = _sort == _SortMode.name ? _SortMode.roll : _SortMode.name),
            ),
            M3Chip('Active', icon: Icons.check_circle_outline, selected: true),
            M3Chip('Add student',
                icon: Icons.person_add_outlined,
                color: cs.tertiaryContainer,
                onTap: widget.onAddStudent),
            StatusChip('${rows.length} shown', dot: true),
          ],
        ),
        const SizedBox(height: 8),
        if (widget.error != null) ...[
          const SizedBox(height: 8),
          PrError(message: widget.error!, onRetry: widget.onRetry),
        ],
        if (widget.loading)
          const PrSkeletonList()
        else if (rows.isEmpty)
          PrEmpty(
            icon: Icons.school_outlined,
            title: _query.isEmpty ? 'No students yet' : 'No students match \u201c$_query\u201d',
            sub: _query.isEmpty
                ? 'Add your first student record to the school roster.'
                : 'Try a different name, admission no or guardian.',
            action: _query.isEmpty
                ? PrButton('Add student',
                    icon: Icons.person_add_outlined, onTap: widget.onAddStudent)
                : null,
          )
        else
          SectionCard(
            flat: true,
            children: [
              for (var i = 0; i < rows.length; i++) ...[
                if (i > 0) Divider(height: 1, color: cs.outlineVariant),
                RosterItem(
                  name: rows[i].fullName,
                  meta: rows[i].metaLine,
                  status: rows[i].status,
                  tone: i % 3,
                  onTap: () => widget.onOpenStudent(rows[i]),
                ),
              ],
            ],
          ),
      ],
    );
  }
}
