"""Compose the principal parity side-by-side sheets.

Left  = the build shot produced by `tool/principal_parity_shots.dart`
        (`flutter test tool/principal_parity_shots.dart --update-goldens`).
Right = the prototype capture at the same 390x844 viewport
        (already in `tool/shots/principal_parity_<screen>_proto.png`).

Both sides are normalised to the same height, then written to
`tool/shots/principal_parity_<screen>_sbs.png` with a 1px divider.

Run from `03_SOURCE_CODE/mobile`:

    python tool/principal_sbs.py
"""
import os
import sys

from PIL import Image, ImageDraw

SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots')

SCREENS = [
    'home', 'datahome', 'students', 'classes', 'teachers', 'attendance',
    'notices', 'proofs', 'studio', 'profile',
]

TARGET_H = 1688
GAP = 16

RESAMPLE = getattr(getattr(Image, 'Resampling', Image), 'LANCZOS', 1)


def load(path, height):
    im = Image.open(path).convert('RGB')
    w = max(1, round(im.width * height / im.height))
    return im.resize((w, height), RESAMPLE)


def main():
    missing = []
    made = []
    for s in SCREENS:
        app = os.path.join(SHOTS, f'principal_parity_{s}_app.png')
        proto = os.path.join(SHOTS, f'principal_parity_{s}_proto.png')
        if not (os.path.exists(app) and os.path.exists(proto)):
            missing.append(s)
            continue
        a = load(app, TARGET_H)
        p = load(proto, TARGET_H)
        sheet = Image.new('RGB', (a.width + GAP + p.width, TARGET_H), (255, 255, 255))
        sheet.paste(a, (0, 0))
        sheet.paste(p, (a.width + GAP, 0))
        draw = ImageDraw.Draw(sheet)
        draw.line([(a.width + GAP // 2, 0), (a.width + GAP // 2, TARGET_H)],
                  fill=(210, 210, 210), width=2)
        out = os.path.join(SHOTS, f'principal_parity_{s}_sbs.png')
        sheet.save(out)
        made.append(out)

    for m in made:
        print('wrote', m)
    if missing:
        print('MISSING (no app/proto shot):', ', '.join(missing))
    return 0 if made else 1


if __name__ == '__main__':
    sys.exit(main())
