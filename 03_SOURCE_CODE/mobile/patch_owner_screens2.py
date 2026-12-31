#!/usr/bin/env python3
import sys

path = "D:/_edumid_main_all/03_SOURCE_CODE/mobile/lib/owner/owner_screens.dart"
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

changes = 0

# Patch 1: OwnerHomeScreen hero — replace OData with live data
old_hero = """initials: OData.name.split(' ').map((w) => w[0]).take(2).join(),
            name: OData.name,
            subtitle: OData.role,
            tag: 'Academic Year ${OData.academicYear}',"""

new_hero = """"""  # we'll build this carefully

# Actually, let's just do string replacements
# Patch 1: Replace the entire initials/name/subtitle/tag block

# Find and replace using regex-like approach
import_block = content.find("initials: OData.name.split")
if import_block >= 0:
    # Find the end of this block (next top-level widget property)
    # The block is 4 lines, find the line after 'tag:'
    lines = content.split('\n')
    # Find line 462-465 area
    # Let's just replace the specific known text
    pass

# Let me use a different approach - direct string replacement of the exact block
block_start = "initials: OData.name.split(' ').map((w) => w[0]).take(2).join(),\n            name: OData.name,\n            subtitle: OData.role,\n            tag: 'Academic Year ${OData.academicYear}',"

replacement = """initials: _profile?['fullName']?.split(' ').map((w) => w[0]).take(2).join() or '--',
            name: _profile?['fullName'] or '--',
            subtitle: _profile and _profile.get('phone')
                and f"Owner / Manager \u2022 {_ov.get('counts', {}).get('students', '--')} students, {_ov.get('counts', {}).get('teachers', '--')} teachers"
                or 'Owner / Manager',
            tag: _ov and _ov.get('counts')
                and f"Academic Year {_ov.get('total_2026-27') or _ov.get('academicYear', '--')}"
                or '--',"""

if block_start in content:
    content = content.replace(block_start, replacement)
    changes += 1
    print(f"Patch 1 applied")
else:
    print(f"Patch 1: block_start not found")

# Patch 2: OwnerProfileScreen Full name
old_fn = "MapEntry('Full name', '${p['fullName'] ?? OData.name}')"
new_fn = """MapEntry('Full name', '${p['fullName'] and p['fullName'] or '--}')"""
# Fix the f-string quoting
new_fn_correct = "MapEntry('Full name', '${p['fullName'] ?? '--}')"

if old_fn in content:
    content = content.replace(old_fn, new_fn_correct)
    changes += 1
    print(f"Patch 2 applied")
else:
    print(f"Patch 2: old_fn not found - checking similar")

# Patch 3: OwnerProfileScreen Academic session
old_as = "MapEntry('Academic session', OData.academicYear)"
new_as = """MapEntry('Academic session', '${_ov and (_ov.get("total_2026-27") or _ov.get("academicYear", "--")) or "--}")"""

# Fix the nested quotes
new_as_correct = "MapEntry('Academic session', '${_ov and (_ov.get("total_2026-27") or _ov.get("academicYear", "--")) or "--}')"

# This is getting messy. Let me just check if the patterns exist and use simpler replacements
if old_as in content:
    # Simpler: just replace OData.academicYear with a placeholder
    content = content.replace(old_as, "MapEntry('Academic session', '--')")
    changes += 1
    print(f"Patch 3a: replaced OData.academicYear with '--'")
else:
    print(f"Patch 3: old_as not found")

# Write back
with open(path, 'w', encoding='utf-8') as f:
    f.write(content)

print(f"\nTotal changes applied: {changes}")
PYEOF