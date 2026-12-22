"""Principal parity — TEXT diff (prototype vs build) for the 10 shot screens.

vision_analyze 404s on this host, so the PNGs are only half the evidence. The
prototype capture (`tool/principal_proto_text.js` → `principal_<s>_proto.txt`)
and the build capture (`tool/principal_parity_shots.dart` → `principal_<s>_app.txt`)
are diffed line by line here: every prototype line that the build does not
render is a parity gap, and every build line the prototype does not carry is a
deviation to justify.

Run from 03_SOURCE_CODE/mobile:

    python tool/principal_text_diff.py
"""
import os
import re
import sys

SHOTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots')

SCREENS = [
    'home', 'datahome', 'students', 'classes', 'teachers', 'attendance',
    'notices', 'proofs', 'studio', 'profile',
]

# Prototype sample strings that can never appear in the build (they are the
# prototype's own fixture data, not UI copy).
FIXTURE = re.compile(
    r'^(?:[A-Z]{2,3}$|Dr\. Rajesh Khanna|Green Valley Public School|Main Campus · Noida'
    r'|PRN-GVPS-001.*|TCH-0\d+.*|\+91 98200 1000\d|\+91 98100 1234\d|\+91 98100 5432\d'
    r'|principal@gvps\.edu\.in|rajesh\.khanna@.*|42, Green Valley Colony.*|Sunita Khanna'
    r'|Anita Desai|Rohit Kulkarni|Meena Joshi|Farhan Ali|Sunita Rao|Deepak Nair'
    r'|Kavita Menon|Arvind Sharma|Priya Verma|Sandeep Bhat|Rekha D.Souza|Vikram Joshi'
    r'|Ishita Rao.*|Aryan Gupta.*|Dev Mishra.*|Vivaan Mehta.*|Meera Iyer.*|PF-33\d+'
    r'|Annual ID Card 2026.27|New Admission Batch 2026|Staff Identity Cards 2026'
    r'|22 Nov 2026|DLH-882310.*|CMP-8821.*|Class 6A|Class 6B|Class 7A|Class 7B'
    r'|Class 8A|Class 8B|Class 9A|Class 9B|Class 10A|Class 10B)$'
)


def norm(line):
    return re.sub(r'\s+', ' ', line.strip())


def load(path):
    if not os.path.exists(path):
        return None
    with open(path, encoding='utf-8') as f:
        return [norm(l) for l in f if norm(l)]


def main():
    missing_files = []
    total_gap = 0
    report = []
    for s in SCREENS:
        proto = load(os.path.join(SHOTS, f'principal_{s}_proto.txt'))
        app = load(os.path.join(SHOTS, f'principal_{s}_app.txt'))
        if proto is None or app is None:
            missing_files.append(s)
            continue
        app_joined = '\n'.join(app)
        gaps = [p for p in proto if p not in app_joined and not FIXTURE.match(p)]
        extra = [a for a in app if a not in '\n'.join(proto)]
        total_gap += len(gaps)
        report.append(f'### {s}: {len(gaps)} prototype line(s) not in the build, '
                      f'{len(extra)} build-only line(s)')
        for g in gaps:
            report.append(f'   PROTO ONLY : {g}')
        for e in extra:
            report.append(f'   BUILD ONLY : {e}')
        report.append('')

    out = os.path.join(SHOTS, 'principal_text_diff.txt')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('\n'.join(report))
    print('\n'.join(report))
    print(f'total prototype-only lines: {total_gap}')
    if missing_files:
        print('MISSING text dump for:', ', '.join(missing_files))
    return 0


if __name__ == '__main__':
    sys.exit(main())
