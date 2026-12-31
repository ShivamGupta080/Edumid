import io

path = r'D:/_edumid_main_all/03_SOURCE_CODE/mobile/lib/staff/staff_screens.dart'
with io.open(path, encoding='utf-8') as f:
    lines = f.readlines()

out = []
i = 0
while i < len(lines):
    ln = lines[i]
    # Find the schedule SectionHead block (Today's schedule)
    if "SectionHead(" in ln and "Today" in ln:
        out.append("        SectionHead('Today\u2019s schedule', marginTop: 20),\n")
        out.append("        const SizedBox(height: 6),\n")
        out.append("        SectionCard(\n")
        out.append("          children: [\n")
        out.append("            _ttEmpty(context),\n")
        out.append("          ],\n")
        out.append("        ),\n")
        i += 1
        # skip until SectionHead('Notifications')
        while i < len(lines) and "Notifications'" not in lines[i]:
            i += 1
        continue
    out.append(ln)
    i += 1

with io.open(path, 'w', encoding='utf-8', newline='') as f:
    f.writelines(out)
print('done, lines:', len(out))
