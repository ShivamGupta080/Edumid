#!/usr/bin/env python3
with open('lib/teacher/teacher_screens.dart', 'r') as f:
    content = f.read()

old = """Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                              color: M3Vibrant.container(cs, i),
                              borderRadius: BorderRadius.circular(24),
                            ),
                            child: IconMotion(
                kind: IconMotionKind.float,
                child: Icon(Icons.school_outlined,
                    color: M3Vibrant.onContainer(cs, i)),
              ),
            ),"""

new = """Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: M3Vibrant.container(cs, i),
                borderRadius: BorderRadius.circular(24),
              ),
              child: IconMotion(
                kind: IconMotionKind.float,
                child: Icon(Icons.school_outlined,
                    color: M3Vibrant.onContainer(cs, i)),
              ),
            ),"""

if old in content:
    content = content.replace(old, new)
    with open('lib/teacher/teacher_screens.dart', 'w') as f:
        f.write(content)
    print('File fixed')
else:
    print('Pattern not found')
    # Show lines around 1198
    lines = content.split('\n')
    for i, line in enumerate(lines[1193:1215], 1193):
        print(f'{i}: {repr(line)}')
