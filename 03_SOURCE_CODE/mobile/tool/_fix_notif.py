import io

path = r'D:/_edumid_main_all/03_SOURCE_CODE/mobile/lib/staff/staff_screens.dart'
with io.open(path, encoding='utf-8') as f:
    content = f.read()

# Defensive _notifRow: API notices carry title/body/createdAt/cat, not type/time.
old = """  Widget _notifRow(BuildContext context, Map<String, dynamic> n) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(_iconForType('${n['type']}'),
              size: 20,
              color: n['unread'] == true ? cs.primary : cs.onSurfaceVariant),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${n['title']}',
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text('${n['body']}',
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                Text('${n['time']}',
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }"""

new = """  Widget _notifRow(BuildContext context, Map<String, dynamic> n) {
    final cs = Theme.of(context).colorScheme;
    // API notices (GET /school/notices) carry cat/createdAt; SData rows carry
    // type/time. Read whichever is present — an absent field is honest '—'.
    final kind = n['type'] ?? n['cat'] ?? '';
    final rawTime = n['time'] ?? n['createdAt'] ?? n['created_at'];
    String when = kStaffEmpty;
    if (rawTime != null && '$rawTime'.isNotEmpty) {
      final d = DateTime.tryParse('$rawTime');
      when = d != null ? '${d.day}/${d.month}/${d.year}' : '$rawTime';
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(_iconForType('$kind'),
              size: 20,
              color: n['unread'] == true ? cs.primary : cs.onSurfaceVariant),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_txtSafe(n, 'title'),
                    style: TextStyle(
                        fontSize: M3Type.listSub,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurface)),
                Text(_txtSafe(n, 'body'),
                    style: TextStyle(
                        fontSize: M3Type.small, color: cs.onSurfaceVariant)),
                Text(when,
                    style: TextStyle(
                        fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Reads a map value honestly — null/empty/'null' render '—'.
  static String _txtSafe(Map<String, dynamic> m, String k) {
    final v = m[k];
    if (v == null) return kStaffEmpty;
    final s = '$v'.trim();
    if (s.isEmpty || s == 'null') return kStaffEmpty;
    return s;
  }"""

if old in content:
    content = content.replace(old, new)
    with io.open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(content)
    print('notifRow updated')
else:
    print('ERROR: old notifRow block not found')
