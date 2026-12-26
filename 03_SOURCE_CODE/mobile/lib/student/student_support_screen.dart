/// STUDENT SUPPORT — prototype parity (`supportScreen()`,
/// `02_DESIGN/Mobile_Design/student_app_hermes.html:5075`).
///
/// Ticket list + file-ticket form, wired to REAL student-scoped endpoints
/// (live-verified by the lead):
///   GET  /student/tickets  -> {data:[{id,subject,detail,status,priority,createdAt,updatedAt}]}
///   POST /student/tickets  -> 201 {id,subject,status,createdAt,...}
///                               body {subject (req,max 200), detail?(max 2000), priority?(low|normal|high)}
///
/// On load the real rows render (subject, status chip, priority, created date);
/// an empty list is an honest "no tickets yet" (a real empty, not a block).
/// A load failure says 'could not load tickets: <error>' — never silent, never faked.
/// Filing a ticket calls fileStudentTicket(); on success the list reloads and a
/// snackbar shows the real returned id; on 400 the server message is shown.
library;

import 'package:flutter/material.dart';

import '../api.dart';
import '../core/motion/edumid_hud.dart';
import '../core/motion/edumid_live_dot.dart';
import '../core/widgets/hermes_cards.dart';
import 'student_parity.dart';

/// Support screen — wired to the student tickets API.
class StudentSupportScreen extends StatefulWidget {
  const StudentSupportScreen({
    super.key,
    required this.api,
    required this.schoolName,
    this.onBlocked,
  });

  final Api api;
  final String schoolName;
  final void Function(String title, String reason)? onBlocked;

  @override
  State<StudentSupportScreen> createState() => _StudentSupportScreenState();
}

class _StudentSupportScreenState extends State<StudentSupportScreen> {
  final List<Map<String, dynamic>> _tickets = [];
  final TextEditingController _subjectCtrl = TextEditingController();
  final TextEditingController _detailCtrl = TextEditingController();
  String _priority = 'normal';
  String? _error;
  bool _loading = true;
  bool _raising = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _detailCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await widget.api.getStudentTickets();
      if (!mounted) return;
      setState(() {
        _tickets
          ..clear()
          ..addAll(
            rows
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList(),
          );
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'could not load tickets: $e';
        _loading = false;
      });
    }
  }

  Color _statusColor(String status) {
    final cs = Theme.of(context).colorScheme;
    switch (status.toLowerCase()) {
      case 'open':
        return cs.secondaryContainer;
      case 'closed':
      case 'resolved':
        return cs.primaryContainer;
      default:
        return cs.surfaceContainerHigh;
    }
  }

  Widget _ticketRow(Map<String, dynamic> t, ColorScheme cs) {
    final subject = sOr(t['subject']) != sDash ? sOr(t['subject']) : '(no subject)';
    final status = sOr(t['status']) != sDash ? sOr(t['status']) : 'open';
    final priority = sOr(t['priority']) != sDash ? sOr(t['priority']) : 'normal';
    final created = sDate(t['createdAt']);
    final fg = switch (status.toLowerCase()) {
      'open' => cs.onSecondaryContainer,
      'closed' || 'resolved' => cs.onPrimaryContainer,
      _ => cs.onSurfaceVariant,
    };
    return EdumidListItem(
      leading: Container(
        width: 8,
        height: 8,
        decoration: BoxDecoration(
          color: _statusColor(status),
          shape: BoxShape.circle,
        ),
      ),
      title: subject,
      sub: '$priority · $created',
      trailing: EdumidPill(
        text: status[0].toUpperCase() + status.substring(1),
        bg: _statusColor(status),
        fg: fg,
      ),
    );
  }

  Future<void> _file() async {
    final subject = _subjectCtrl.text.trim();
    if (subject.isEmpty) {
      setState(() => _error = 'Subject is required.');
      return;
    }
    setState(() {
      _raising = true;
      _error = null;
    });
    try {
      final created = await widget.api.fileStudentTicket(
        subject: subject,
        detail: _detailCtrl.text.trim().isEmpty ? null : _detailCtrl.text.trim(),
        priority: _priority,
      );
      if (!mounted) return;
      final id = created is Map ? created['id'] : '?';
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Ticket created: $id')),
      );
      _subjectCtrl.clear();
      _detailCtrl.clear();
      setState(() => _priority = 'normal');
      await _load();
    } catch (e) {
      if (!mounted) return;
      // 400 and other failures surface the real server message — never a fake
      // success.
      setState(() {
        _raising = false;
        _error = 'could not file ticket: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(children: [
          Expanded(child: Text('Support', style: theme.textTheme.titleLarge)),
          EdumidPill(text: '${_tickets.length} ticket(s)'),
        ]),
        const SizedBox(height: 10),
        Text('Raise a ticket for a student, class or system issue. You see your own tickets.',
            style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
        const SizedBox(height: 14),

        // Load error — honest, never silent.
        if (_error != null) ...[
          Card(
            color: cs.errorContainer,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.error_outline, size: 40),
                  const SizedBox(height: 8),
                  Text('Could not load tickets', style: theme.textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(_error!, style: TextStyle(fontSize: 12, color: cs.onErrorContainer)),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _load, child: const Text('Retry')),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
        ] else if (_loading) ...[
          const Center(child: CircularProgressIndicator()),
          const SizedBox(height: 14),
        ],

        // File-ticket form — prototype layout; submit calls the real POST.
        EdumidHudCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('File a new ticket',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Colors.black87)),
              const SizedBox(height: 10),
              Text('Subject *', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              TextField(
                controller: _subjectCtrl,
                enabled: !_raising,
                decoration: const InputDecoration(
                  hintText: 'What is this about?',
                  border: OutlineInputBorder(),
                  contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                ),
                onChanged: (_) => setState(() => _error = null),
              ),
              const SizedBox(height: 12),
              Text('Details', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              TextField(
                controller: _detailCtrl,
                maxLines: 4,
                enabled: !_raising,
                decoration: const InputDecoration(
                  hintText: 'Describe the issue',
                  border: OutlineInputBorder(),
                  contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                ),
              ),
              const SizedBox(height: 12),
              Text('Priority', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              DropdownButtonFormField<String>(
                value: _priority,
                isExpanded: true,
                items: const [
                  DropdownMenuItem(value: 'low', child: Text('Low')),
                  DropdownMenuItem(value: 'normal', child: Text('Normal')),
                  DropdownMenuItem(value: 'high', child: Text('High')),
                ],
                onChanged: _raising
                    ? null
                    : (v) => setState(() => _priority = v ?? 'normal'),
                decoration: const InputDecoration(
                  border: OutlineInputBorder(),
                  contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: TextStyle(fontSize: 11, color: cs.error)),
              ],
              const SizedBox(height: 12),
              Row(children: [
                Expanded(
                  child: FilledButton(
                    onPressed: _raising ? null : _file,
                    child: _raising
                        ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : const Text('File ticket'),
                  ),
                ),
              ]),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // My tickets — real rows; honest 'no tickets yet' when empty.
        EdumidHudCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                Text('My tickets',
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Colors.black87)),
                const Spacer(),
                EdumidPill(text: '${_tickets.length} total'),
              ]),
              const SizedBox(height: 10),
              if (_tickets.isEmpty)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.symmetric(vertical: 16),
                    child: Text('No tickets yet.',
                        style: TextStyle(fontSize: 13, color: Colors.black54)),
                  ),
                )
              else
                ..._tickets.map((t) => _ticketRow(t, cs)),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Row(children: [
          const EdumidLiveDot(size: 7),
          const SizedBox(width: 6),
          Text('Campus · ${widget.schoolName}',
              style: TextStyle(fontSize: 11, color: cs.onSurfaceVariant)),
        ]),
        const SizedBox(height: 12),
      ],
    );
  }
}
