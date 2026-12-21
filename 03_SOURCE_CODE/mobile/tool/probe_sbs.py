"""Pixel probe for the parent parity sheets.

`vision_analyze` 404s on this host, so parity is checked with numbers instead:
each side-by-side sheet is split in half and the mean RGB of each side is
reported. The prototype is LIGHT (`parent_app_hermes.html:2 data-theme=light`),
so both sides must sit near-white; a dark mean (~8,11,16) means a stale capture
and a flat mean means a blank render.

Run from 03_SOURCE_CODE/mobile:  python tool/probe_sbs.py
"""
import os

from PIL import Image

S = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots')
NAMES = ['home', 'idcard', 'verify', 'more', 'notifications', 'wards',
         'ward_dash', 'bus', 'correction', 'attendance', 'notices', 'social']


def mean(img):
    small = img.resize((40, 80))
    px = list(small.getdata())
    n = len(px)
    return tuple(round(sum(p[i] for p in px) / n) for i in range(3))


def spread(img):
    small = img.convert('L').resize((60, 120))
    px = list(small.getdata())
    return max(px) - min(px)


for name in NAMES:
    path = os.path.join(S, 'parent_parity_%s_sbs.png' % name)
    im = Image.open(path).convert('RGB')
    w, h = im.size
    left = im.crop((0, 0, w // 2, h))
    right = im.crop((w // 2, 0, w, h))
    print('%-14s app%-16s proto%-16s spread app/proto %3d/%3d  %dx%d'
          % (name, mean(left), mean(right), spread(left), spread(right), w, h))
