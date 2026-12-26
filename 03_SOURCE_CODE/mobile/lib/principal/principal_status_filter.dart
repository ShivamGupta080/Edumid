/// Reusable "Filter by Status" screen — Principal lane wrapper.
///
/// Delegates to the shared [`common.StatusFilterScreen`] so Principal and
/// Teacher share the exact same UI, logic and buttons. The Principal lane
/// passes `entityLabel: 'students'` and lets the shared screen handle the
/// "All Students" → ID-card tracker navigation and card-status buckets.
///
/// Reached from a class tap and from the Students / Teachers / Staff tabs
/// in the Principal / Vice-Principal / Super-Principal / Owner apps.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../common/status_filter_screen.dart' as common;

/// Principal "Filter by Status" screen. Delegates to the shared
/// [common.StatusFilterScreen] for all UI and logic.
class StatusFilterScreen extends StatefulWidget {
  const StatusFilterScreen({
    super.key,
    required this.title,
    required this.entityLabel,
    required this.fetch,
    this.api,
    this.classFilter,
    this.className,
    this.onOpenItem,
    this.onBack,
    this.onAdd,
    this.addLabel,
  });

  /// Screen title (e.g. 'Class 1st' | 'Students' | 'Teachers' | 'Staff').
  final String title;

  /// Grammar noun: 'students' | 'teachers' | 'staff'.
  final String entityLabel;

  /// Live roster loader (e.g. `api.schoolStudents`).
  final Future<List<dynamic>> Function() fetch;

  /// API used to read the school's dynamic form definitions (GET /forms) for
  /// the Missing Fields Summary.
  final Api? api;

  /// Optional class scope (only applied for students via `classId`).
  final String? classFilter;
  final String? className;

  final void Function(Map<String, dynamic> item)? onOpenItem;
  final VoidCallback? onBack;

  /// Optional primary action (e.g. "Add Teacher") rendered in the header.
  final VoidCallback? onAdd;
  final String? addLabel;

  @override
  State<StatusFilterScreen> createState() => _StatusFilterScreenState();
}

class _StatusFilterScreenState extends State<StatusFilterScreen> {
  @override
  Widget build(BuildContext context) {
    return common.StatusFilterScreen(
      title: widget.title,
      entityLabel: widget.entityLabel,
      fetch: widget.fetch,
      api: widget.api,
      classFilter: widget.classFilter,
      className: widget.className,
      onOpenItem: widget.onOpenItem,
      onBack: widget.onBack,
      onAdd: widget.onAdd,
      addLabel: widget.addLabel,
    );
  }
}
