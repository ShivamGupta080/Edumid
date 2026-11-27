import 'package:flutter/material.dart';

/// Shared empty-state notices list reused by several role dashboards.
/// In a later milestone this will be fed from the backend; for now it renders
/// a clear empty state so each dashboard has real, compiling content.
class NoticeList extends StatelessWidget {
  const NoticeList({super.key, this.title = 'Notices'});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 8),
        const Card(
          child: ListTile(
            leading: Icon(Icons.notifications_none),
            title: Text('No notices yet'),
            subtitle: Text('School announcements will appear here.'),
          ),
        ),
      ],
    );
  }
}
