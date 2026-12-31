import re

path = "D:/_edumid_main_all/03_SOURCE_CODE/mobile/lib/owner/owner_app.dart"
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# The actual text has a middle dot (·, U+00B7) between Support and Raise
old_text = """// Support button
                SizedBox(
                  width: double.infinity,
                  child: PrButton(
                    'Support · Raise & track tickets',
                    icon: Icons.headset_outlined,
                    onTap: () => showBlockedDialog(
                      context,
                      'Support',
                      'Support / ticket tracking is not wired to a backend endpoint yet.',
                    ),
                  ),
                ),"""

new_text = """// Support button
                SizedBox(
                  width: double.infinity,
                  child: PrButton(
                    'Support · Raise & track tickets',
                    icon: Icons.headset_outlined,
                    onTap: () async {
                      try {
                        final complaints = await widget.api.schoolComplaints();
                        if (!mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('${complaints.length} complaints loaded'))
                        );
                        if (mounted) {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => OwnerComplaintsScreen(api: widget.api, onBlocked: (title, reason) {}),
                            ),
                          );
                        }
                      } catch (e) {
                        if (!mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Failed to load complaints: $e'))
                        );
                      }
                    },
                  ),
                ),"""

if old_text in content:
    content = content.replace(old_text, new_text)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("SUCCESS: Support button patched")
else:
    print("OLD TEXT NOT FOUND")
    # Debug: find the exact text
    idx = content.find("Support")
    if idx >= 0:
        print("Found Support at index", idx)
        print("Context repr:", repr(content[idx:idx+80]))