#!/usr/bin/env python3
"""Region-wise numeric pixel diff: prototype vs app screenshots.

Weak probe_sbs.py only reports the mean RGB of each half (blank vs not-blank).
This compares BAND-BY-BAND mean RGB + a per-band mean-abs-difference (MAD), so a
wrong top bar / hero palette / card fill shows up as a NUMBER, not a guess.

Usage:  python pixel_parity.py <proto.png> <app.png> [--bands]
Exit:   0 = PASS (all bands within tolerance), 1 = FAIL (diff found)

Bands are fractions of image height so it works for any capture height:
  topbar  0.00-0.04   (gradient shell bar)
  hero    0.05-0.20   (hero gradient)
  stats   0.22-0.36   (stat cards fill)
  quick   0.38-0.50   (quick action cards)
  lists   0.52-0.80   (timetable + notifications)
  nav     0.92-1.00   (bottom nav)
"""
import sys
from PIL import Image

BANDS = [
    ('topbar', 0.00, 0.04, 14),
    ('hero',   0.05, 0.20, 18),
    ('stats',  0.22, 0.36, 16),
    ('quick',  0.38, 0.50, 16),
    ('lists',  0.52, 0.80, 14),
    ('nav',    0.92, 1.00, 16),
]
TOL = 16  # mean-abs-diff per channel (0-255) to still call it MATCH


def band(img, f0, f1):
    w, h = img.size
    return img.crop((0, int(h * f0), w, int(h * f1)))


def mean(img):
    px = list(img.convert('RGB').resize((32, 32)).getdata())
    n = len(px)
    return tuple(round(sum(p[i] for p in px) / n) for i in range(3))


def mad(a, b):
    """mean absolute difference per channel on a common 32x32 grid"""
    a = a.convert('RGB').resize((32, 32))
    b = b.convert('RGB').resize((32, 32))
    pa, pb = list(a.getdata()), list(b.getdata())
    tot = 0
    for i in range(len(pa)):
        tot += abs(pa[i][0] - pb[i][0]) + abs(pa[i][1] - pb[i][1]) + abs(pa[i][2] - pb[i][2])
    return round(tot / (len(pa) * 3), 1)


def hexs(t):
    return '#%02x%02x%02x' % t


def main():
    if len(sys.argv) < 3:
        print('usage: pixel_parity.py <proto.png> <app.png>')
        return 2
    proto = Image.open(sys.argv[1]).convert('RGB')
    app = Image.open(sys.argv[2]).convert('RGB')
    print('proto %s  app %s' % (sys.argv[1].split('/')[-1], sys.argv[2].split('/')[-1]))
    print('%-8s %-9s %-9s %-9s %s' % ('band', 'proto', 'app', 'mad', 'verdict'))
    fails = 0
    for name, f0, f1, tol in BANDS:
        bp, ba = band(proto, f0, f1), band(app, f0, f1)
        mp, ma = mean(bp), mean(ba)
        d = mad(bp, ba)
        ok = d <= tol
        if not ok:
            fails += 1
        print('%-8s %-9s %-9s %-9s %s' % (name, hexs(mp), hexs(ma), d, 'PASS' if ok else 'FAIL (tol %d)' % tol))
    print('---')
    print('BANDS FAIL=%d/%d  %s' % (fails, len(BANDS), 'PASS' if fails == 0 else 'FAIL'))
    return 0 if fails == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
