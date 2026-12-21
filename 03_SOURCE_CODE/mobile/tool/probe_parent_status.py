"""Live probe: does the local backend now return the parent-ward status fields?

Owner ruling 2026-12-21 gave `/parent/profile.relation` and the per-ward
`photoStatus` / `studentDataStatus` / `proofStatus` / `idCardStatus` projection.
This prints what the app will actually receive, so the wiring in
`parent_live.dart` (`liveParWard` + `relation` getter) is verified against the
REAL response instead of an assumption.

Run from 03_SOURCE_CODE/mobile:  python tool/probe_parent_status.py
"""
import json
import urllib.request

BASE = 'http://127.0.0.1:3100/api/v1'


def call(path, token=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data)
    req.add_header('Content-Type', 'application/json')
    if token:
        req.add_header('Authorization', 'Bearer ' + token)
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)


tok = call('/auth/login', body={
    'identifier': 'parent@demo.edumid',
    'password': 'EdumidDemo@123',
})['accessToken']

prof = call('/parent/profile', tok)['data']
print('profile:', {k: prof.get(k) for k in ('fullName', 'relation', 'phone', 'role')})

rows = call('/parent/id-card-status', tok)['data']
print('id-card-status rows:', len(rows))
for r in rows:
    print('  ', {k: r.get(k) for k in (
        'fullName', 'relation', 'photoStatus', 'studentDataStatus',
        'proofStatus', 'proofVersion', 'idCardStatus')})
