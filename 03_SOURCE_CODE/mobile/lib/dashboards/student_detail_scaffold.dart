import 'package:flutter/material.dart';

/// Shared scaffold for pushed Student detail screens (Attendance, Notices,
/// Timetable, Profile, Documents, Transport, vCard, Reprint, Recognition).
/// Mirrors the prototype's `appbarFor` detail layout: surface app bar with a
/// back button, title and subtitle, and a scrolling body.
class StudentDetailScreen extends StatelessWidget {
  const StudentDetailScreen({
    super.key,
    required this.title,
    required this.subtitle,
    required this.body,
  });

  final String title;
  final String subtitle;
  final Widget body;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      backgroundColor: scheme.surface,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(title),
            Text(subtitle,
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w400,
                    color: scheme.onSurfaceVariant)),
          ],
        ),
      ),
      body: body,
    );
  }
}

/// `.content` — standard page padding with a max width, like the prototype.
class Content extends StatelessWidget {
  const Content({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 960),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
          child: child,
        ),
      ),
    );
  }
}
