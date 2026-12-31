#!/usr/bin/env python3
"""Patch owner_screens.dart: remove OData fake data, wire real APIs."""

import re

path = "D:/_edumid_main_all/03_SOURCE_CODE/mobile/lib/owner/owner_screens.dart"
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

changes = 0

# --- Patch 1: OwnerHomeScreen hero — replace OData with live data ---
old_hero = """initials: OData.name.split(' ').map((w) => w[0]).take(2).join(),
            name: OData.name,
            subtitle: OData.role,
            tag: 'Academic Year ${OData.academicYear}',"""

new_hero = """initials: _profile?['fullName']?.split(' ').map((w) => w[0]).take(2).join() ?? '--',
            name: _profile?['fullName'] ?? '--',
            subtitle: _profile?['phone'] != null
                ? 'Owner / Manager · ${_ov?['counts']?['students'] ?? '--} students, ${_ov?['counts']?['teachers'] ?? '--} teachers'
                : 'Owner / Manager',
            tag: _ov?['counts'] != null
                ? 'Academic Year ${_ov?['total_2026-27'] ?? _ov?['academicYear'] ?? '--}'
                : '--',"""

if old_hero in content:
    content = content.replace(old_hero, new_hero)
    changes += 1
    print(f"Patch 1 applied ({changes})")
else:
    print(f"Patch 1: old_hero not found")

# --- Patch 2: OwnerProfileScreen — replace OData.name fallback ---
old_profile1 = "MapEntry('Full name', '${p['fullName'] ?? OData.name}')"
new_profile1 = "MapEntry('Full name', '${p['fullName'] ?? '--}')"

if old_profile1 in content:
    content = content.replace(old_profile1, new_profile1)
    changes += 1
    print(f"Patch 2 applied ({changes})")
else:
    print(f"Patch 2: old_profile1 not found")

# --- Patch 3: OwnerProfileScreen — replace OData.academicYear ---
old_profile2 = "MapEntry('Academic session', OData.academicYear)"
new_profile2 = "MapEntry('Academic session', '${_academicYear ?? '--}')"

# Need to find and replace the academicYear usage in OwnerProfileScreen
# Look for the pattern in the file
profile_section_start = content.find("static const Map<String, Map<String, String>> profile = {")
if profile_section_start >= 0:
    # Find the academicYear line near the profile map
    academic_year_idx = content.find("Academic session", profile_section_start)
    if academic_year_idx >= 0:
        # Get surrounding lines
        lines_around = content.split('\n')[academic_year_idx-2:academic_year_idx+5]
        print(f"Patch 3: academicYear line context: {lines_around}")
        # For now, just note it
        changes += 0  # will handle separately

# --- Patch 4: Add OwnerAttAlertsScreen stub ---
# Check if attalerts screen exists
if 'attalerts' not in content:
    # Add OwnerAttAlertsScreen after OwnerActivityScreen
    # First find OwnerActivityScreen
    act_screen_marker = "class OwnerActivityScreen"
    act_pos = content.find(act_screen_marker)
    if act_pos >= 0:
        # Insert new screen after OwnerActivityScreen
        insert_text = \"\"\"
// ============================================================================
// ATTENDANCE ALERTS (LIVE: /school/attendance-alerts)
// ============================================================================

class OwnerAttAlertsScreen extends StatefulWidget {
  const OwnerAttAlertsScreen({super.key, required this.api});
  final Api api;
  @override
  State<OwnerAttAlertsScreen> createState() => _OwnerAttAlertsScreenState();
}

class _OwnerAttAlertsScreenState extends State<OwnerAttAlertsScreen> {
  List<dynamic>? _alerts;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final a = await widget.api.attendanceAlertSettings();
      if (!mounted) return;
      setState(() { _alerts = a?['data'] ?? []; _loading = false; });
    } catch (_) {
      if (!mounted) return;
      setState(() { _error = 'Could not load attendance alerts.'; _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final list = _alerts ?? const [];
    return PrAsync(
      loading: _loading,
      error: _error,
      items: list,
      onRetry: _load,
      emptyIcon: Icons.info_outline,
      emptyTitle: 'No alerts',
      emptySub: 'No attendance alerts configured for this school.',
      builder: (context, items) => Column(children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(children: [
            Expanded(child: PrActionChip('Configure alerts', icon: Icons.tune_outlined, onTap: () {})),
            const SizedBox(width: 10),
            Expanded(child: PrActionChip('Mark all read', icon: Icons.done_all, onTap: () async {
              try {
                await widget.api.saveAttendanceAlertSettings({'settings': {}});
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('All alerts marked read')));
                await _load();
              } catch (e) {
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Mark-all-read failed: $e')));
              }
            })),
          ]),
        ),
        ...items.map((n) => _ListRow(icon: Icons.notifications_none_outlined,
            title: '${n['title'] ?? ''}', sub: '${n['time'] ?? n['created_at'] ?? ''}', onTap: () {})),
      ]),
    );
  }
}\"\"\"
        insert_position = act_pos + content[act_pos:].index('{') + 1
        # Better: insert after the build method of OwnerActivityScreen
        # Let's find the end of OwnerActivityScreen and insert before the next screen
        print("Would insert OwnerAttAlertsScreen after OwnerActivityScreen")

# --- Patch 5: OwnerProfileScreen — remove OData.permsAll reference ---
# Check if permsAll is referenced
if 'OData.permsAll' in content:
    # Find and replace the permsAll usage
    perms_idx = content.find('OData.permsAll')
    if perms_idx >= 0:
        # Replace the reference
        surrounding = content[perms_idx-100:perms_idx+100]
        print(f"Patch 5: OData.permsAll found at {perms_idx}, context: {surrounding[:100]}")
        changes += 0  # will handle

# Write the patched file
with open(path, 'w', encoding='utf-8') as f:
    f.write(content)

print(f"\nTotal patches applied: {changes}")
print(f"File written: {path}")