import io

path = r'D:/_edumid_main_all/03_SOURCE_CODE/mobile/lib/staff/staff_screens.dart'
with io.open(path, encoding='utf-8') as f:
    content = f.read()

# Replace the SData.schedule loop in StaffScheduleScreen build with an honest empty state.
old = """  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('This week', trailing: StatusChip('My shifts', dot: true)),
        const SizedBox(height: 6),
        SectionCard(
          children: [
            for (final r in SData.schedule) _row(context, r),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'Your schedule is assigned by the school administration. Only '
              'your own shifts are visible.'),
        ),
      ],
    );
  }"""

new = """  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        SectionHead('This week', trailing: StatusChip('My shifts', dot: true)),
        const SizedBox(height: 6),
        SectionCard(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 14),
              child: Row(
                children: [
                  Icon(Icons.event_busy_outlined,
                      size: 18, color: cs.onSurfaceVariant),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                        'No live schedule endpoint exists yet (no staff '
                        'timetable route), so your assigned shifts are not '
                        'available. Check back later.',
                        style: TextStyle(
                            fontSize: M3Type.small,
                            color: cs.onSurfaceVariant)),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        PrBanner(
          icon: Icons.info_outline,
          child: Text(
              'Your schedule is assigned by the school administration. Only '
              'your own shifts are visible.'),
        ),
      ],
    );
  }"""

if old in content:
    content = content.replace(old, new)
    with io.open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(content)
    print('schedule screen made honest')
else:
    print('ERROR: old block not found')
