import io

path = r'D:/_edumid_main_all/03_SOURCE_CODE/mobile/lib/staff/staff_screens.dart'
with io.open(path, encoding='utf-8') as f:
    lines = f.readlines()

helpers = """  /// Honest schedule empty state — no staff schedule endpoint exists, so the
  /// prototype's sample table is never rendered as real data.
  Widget _ttEmpty(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 14),
      child: Row(
        children: [
          Icon(Icons.event_busy_outlined, size: 18, color: cs.onSurfaceVariant),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'No live schedule available yet (no staff schedule endpoint).',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }

  /// Honest notifications empty state — no live notices returned yet.
  Widget _notifEmpty(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 14),
      child: Row(
        children: [
          Icon(Icons.notifications_none_outlined, size: 18, color: cs.onSurfaceVariant),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              'No notifications yet.',
              style: TextStyle(fontSize: M3Type.small, color: cs.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }
"""

# Find the _notifRow method end, then the class closing '}' at col 0.
# _notifRow is the last method; find the '  }\n' that ends it, then the following '}\n' closes the class.
out = []
i = 0
inserted = False
# Locate _notifRow
start = None
for idx, ln in enumerate(lines):
    if 'Widget _notifRow(BuildContext context, Map<String, dynamic> n)' in ln:
        start = idx
        break
if start is None:
    print('ERROR: _notifRow not found')
else:
    # Find the class-closing '}' (col 0) after _notifRow
    cls_close = None
    for idx in range(start + 1, len(lines)):
        if lines[idx].strip() == '}' and not lines[idx].startswith(' '):
            cls_close = idx
            break
    if cls_close is None:
        print('ERROR: class close not found')
    else:
        out = lines[:cls_close] + [helpers] + lines[cls_close:]
        inserted = True

if inserted:
    with io.open(path, 'w', encoding='utf-8', newline='') as f:
        f.writelines(out)
    print('done, inserted at line', cls_close, 'lines:', len(out))
else:
    print('NOT INSERTED')
