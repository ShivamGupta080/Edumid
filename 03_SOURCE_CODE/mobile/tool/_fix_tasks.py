import io

path = r'D:/_edumid_main_all/03_SOURCE_CODE/mobile/lib/staff/staff_screens.dart'
with io.open(path, encoding='utf-8') as f:
    lines = f.readlines()

# Locate _loadTasks start, the setState(() {}); inside catch, and _countLabel.
tasks_start = None
count_label = None
for idx, ln in enumerate(lines):
    if 'Future<void> _loadTasks() async' in ln:
        tasks_start = idx
    if tasks_start is not None and 'String _countLabel(int? n)' in ln:
        count_label = idx
        break

print('tasks_start:', tasks_start, 'count_label:', count_label)

# The broken region is lines[tasks_start:count_label]. Reconstruct correctly.
# Desired content:
header = lines[tasks_start].rstrip('\n') + '\n'  # "  Future<void> _loadTasks() async {"
body = [
    "    try {\n",
    "      final rows = await widget.api.tasksList();\n",
    "      if (!mounted) return;\n",
    "      final pending = rows\n",
    "          .where((t) => '${t['status']}' != 'done' && '${t['status']}' != 'Completed')\n",
    "          .length;\n",
    "      setState(() {\n",
    "        _taskTotal = rows.length;\n",
    "        _taskPending = pending;\n",
    "      });\n",
    "    } catch (_) {\n",
    "      if (!mounted) return;\n",
    "      // Honest failure: keep counts null so tiles render '—'.\n",
    "      setState(() {});\n",
    "    }\n",
    "  }\n",
    "\n",
    "  Future<void> _loadOverview() async {\n",
    "    try {\n",
    "      final overview = await widget.api.schoolOverview();\n",
    "      if (!mounted) return;\n",
    "      final counts = overview['counts'];\n",
    "      final students = counts is Map ? counts['students'] : null;\n",
    "      setState(() {\n",
    "        _overviewStudents = students is num ? students.toInt() : null;\n",
    "      });\n",
    "    } catch (_) {\n",
    "      if (!mounted) return;\n",
    "      setState(() => _overviewStudents = null);\n",
    "    }\n",
    "  }\n",
    "\n",
    "  Future<void> _loadNotices() async {\n",
    "    try {\n",
    "      final rows = await widget.api.schoolNotices();\n",
    "      if (!mounted) return;\n",
    "      setState(() {\n",
    "        _notices = rows.map((e) => Map<String, dynamic>.from(e as Map)).toList();\n",
    "        _unreadNotices = _notices\n",
    "            .where((n) => n['readAt'] == null && n['read_at'] == null && n['isRead'] != true)\n",
    "            .length;\n",
    "      });\n",
    "    } catch (_) {\n",
    "      if (!mounted) return;\n",
    "      setState(() => _unreadNotices = null);\n",
    "    }\n",
    "  }\n",
    "\n",
]

new_region = [header] + body
out = lines[:tasks_start] + new_region + lines[count_label:]
with io.open(path, 'w', encoding='utf-8', newline='') as f:
    f.writelines(out)
print('reconstructed, lines:', len(out))
