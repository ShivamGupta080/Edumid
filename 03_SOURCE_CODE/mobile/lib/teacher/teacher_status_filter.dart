/// Teacher-scoped "Filter by Status" screen (T4).
///
/// Thin wrapper around the shared [`common.StatusFilterScreen`] so the
/// teacher lane keeps its existing constructor signature while sharing the
/// exact same UI, logic and buttons as the Principal lane.
///
/// The roster comes from `GET /teacher/students` (assigned classes only,
/// server-enforced class scope), and a row tap opens the teacher's own
/// `TeacherStudentDetailScreen` via the `onOpenItem` callback wired by
/// `TeacherApp`. The 'All Students' chip calls `onToTracker` to enter the
/// teacher's ID-card tracker.
///
/// Navigation stays inside `TeacherApp`'s custom router: `onBack` pops to
/// `TeacherStudentsScreen`, `onToTracker` enters `TeacherTrackerScreen`,
/// `onOpenItem` opens `TeacherStudentDetailScreen`. Nothing here reaches
/// outside `mobile/lib/teacher/`.
library;

import 'package:flutter/material.dart';

import '../common/status_filter_screen.dart' as common;

/// Teacher-scoped status + filter screen. Delegates to the shared
/// [common.StatusFilterScreen] for all UI and logic.
class TeacherStatusFilterScreen extends StatelessWidget {
  const TeacherStatusFilterScreen({
    super.key,
    required this.title,
    required this.fetch,
    this.classFilter,
    this.className,
    required this.onOpenItem,
    required this.onToTracker,
    this.onBack,
  });

  /// Screen title (e.g. 'Students' | 'Class 10 · Students').
  final String title;

  /// Live roster loader (`api.teacherStudents`).
  final Future<List<dynamic>> Function() fetch;

  /// Optional class scope (class code, e.g. '10'). Null = all assigned.
  final String? classFilter;

  /// Display name for the scoped header (e.g. 'Class 10-A').
  final String? className;

  /// Opens a student's detail record (`TeacherStudentDetailScreen`).
  final void Function(Map<String, dynamic> item) onOpenItem;

  /// 'All Students' chip → enter the ID-card tracker.
  final VoidCallback onToTracker;

  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    return common.StatusFilterScreen(
      title: title,
      entityLabel: 'students',
      fetch: fetch,
      classFilter: classFilter,
      className: className,
      onOpenItem: onOpenItem,
      onToTracker: onToTracker,
      onBack: onBack,
    );
  }
}
