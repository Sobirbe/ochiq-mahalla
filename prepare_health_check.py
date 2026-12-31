"""Health-facility verification layer for /tibbiyot-tekshiruv.

Places every mapped health point (web/health-points.json, OpenStreetMap extract 2026-12-01) inside a mahalla
boundary, carries the district coverage counts (research/health_accessibility/district_completeness.csv) and
marks the evidence the page may cite as a reason to check a record:
  out  - the point falls outside every mahalla boundary (assigned to the nearest mahalla within 3 km, if any)
  dup  - another point with the same normalised name lies within 500 m, or another primary-care point lies within 25 m
  conf - named as a family polyclinic or doctor point but tagged as a hospital in OpenStreetMap
Nothing here is invented: an empty address or date stays empty and the page shows "unknown".
Run after prepare_atlas.py (needs web/atlas/shapes.json and web/atlas/names.json).
"""
import border
import csv
import json
import math
import re
from pathlib import Path

W = Path('web')
S = json.loads((W / 'atlas/shapes.json').read_text())
q = float(S['q'])
names = {r[0]: r for r in json.loads((W / 'atlas/names.json').read_text())}


def decode(flat):
    out, x, y = [], flat[0], flat[1]
    for j in range(0, len(flat), 2):
        if j:
            x += flat[j]
            y += flat[j + 1]
        out.append((x / q, y / q))
    return out


polys, boxes = [], []
for g in S['g']:
    rings = [decode(r) for p in g for r in p]
    polys.append(rings)
    xs = [p[0] for r in rings for p in r]
    ys = [p[1] for r in rings for p in r]
    boxes.append((min(xs), min(ys), max(xs), max(ys)))
ids = [str(i) for i in S['ids']]

# coarse grid over bounding boxes
CELL = 0.1
grid = {}
for i, (x0, y0, x1, y1) in enumerate(boxes):
    for gx in range(int(x0 // CELL), int(x1 // CELL) + 1):
        for gy in range(int(y0 // CELL), int(y1 // CELL) + 1):
            grid.setdefault((gx, gy), []).append(i)


def inside(lon, lat, rings):
    c = False
    for r in rings:
        n = len(r)
        k = n - 1
        for j in range(n):
            xi, yi = r[j]
            xk, yk = r[k]
            if (yi > lat) != (yk > lat) and lon < (xk - xi) * (lat - yi) / (yk - yi) + xi:
                c = not c
            k = j
    return c


def locate(lon, lat):
    for i in grid.get((int(lon // CELL), int(lat // CELL)), []):
        x0, y0, x1, y1 = boxes[i]
        if x0 <= lon <= x1 and y0 <= lat <= y1 and inside(lon, lat, polys[i]):
            return ids[i], False
    best, bd = None, 3.0
    for gx in range(int(lon // CELL) - 1, int(lon // CELL) + 2):
        for gy in range(int(lat // CELL) - 1, int(lat // CELL) + 2):
            for i in grid.get((gx, gy), []):
                for r in polys[i]:
                    for x, y in r[::4]:
                        d = km(lat, lon, y, x)
                        if d < bd:
                            best, bd = i, d
    return (ids[best] if best is not None else None), True


def km(a, b, c, d):
    return 6371 * math.hypot(math.radians(c - a), math.radians(d - b) * math.cos(math.radians((a + c) / 2)))


def norm(s):
    s = s.lower().replace('ʻ', "'").replace('ʼ', "'").replace('‘', "'").replace('’', "'")
    return re.sub(r'[^\w№]+', ' ', s).strip()


pts = [p for p in json.loads((W / 'health-points.json').read_text()) if border.inside(p[0], p[1])]
addr = {}
fp = W / 'family-points.json'
if fp.exists():
    addr = {k: v[0] for k, v in json.loads(fp.read_text()).items() if v and v[0]}

rows = []
for p in pts:
    lat, lon, group, name, sub, key = p[:6]
    sec = p[6] if len(p) > 6 else ''
    mid, out = locate(lon, lat)
    dist = names[mid][2] if mid in names else ''
    flags = []
    if out:
        flags.append('out')
    if sec == 'hospital':
        flags.append('conf')
    rows.append([key, lat, lon, group, name, sub, sec, mid or '', dist, addr.get(key, ''), flags, ''])

# possible duplicates among primary-care records, within each district
PRIMARY = {'family', 'clinic', 'doctors'}
by = {}
for r in rows:
    by.setdefault(r[8], []).append(r)
for grp in by.values():
    for i, a in enumerate(grp):
        for b in grp[i + 1:]:
            if a[3] not in PRIMARY or b[3] not in PRIMARY:
                continue
            d = km(a[1], a[2], b[1], b[2])
            same = norm(a[4]) and norm(a[4]) == norm(b[4])
            if (same and d <= 0.5) or d <= 0.025:
                for x, y in ((a, b), (b, a)):
                    if 'dup' not in x[10]:
                        x[10].append('dup')
                        x[11] = y[0]

cov = {}
with open('research/health_accessibility/district_completeness.csv') as f:
    for r in csv.DictReader(f):
        cov[r['district_code']] = [int(r['osm_primary_care_points']), int(r['osm_hospital_points']),
                                   int(r['official_outpatient_facilities']) if r['official_outpatient_facilities'] else None,
                                   int(r['official_year']) if r['official_year'] else None]

# district extent (from its mahalla boundaries): a partner record far outside it belongs elsewhere
bbox = {}
for i, mid in enumerate(ids):
    dc = names[mid][2] if mid in names else None
    if not dc:
        continue
    x0, y0, x1, y1 = boxes[i]
    b = bbox.setdefault(dc, [x0, y0, x1, y1])
    bbox[dc] = [min(b[0], x0), min(b[1], y0), max(b[2], x1), max(b[3], y1)]
bbox = {k: [round(v, 4) for v in b] for k, b in bbox.items()}

out = dict(
    release='OSM 2026-12-01',
    source='OpenStreetMap contributors, Uzbekistan extract of 2026-12-01 (ODbL)',
    coverage_source='Mapped: OpenStreetMap extract 2026-12-07 (amenity=clinic/doctors, healthcare=clinic/doctor/centre). '
                    'Official: SIAT table 1362, ambulatory-polyclinic institutions.',
    cols=['key', 'lat', 'lon', 'group', 'name', 'sub', 'sec', 'mahalla', 'district', 'addr', 'flags', 'dup_of'],
    rows=rows, coverage=cov, bbox=bbox)
(W / 'atlas/health_check.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(rows), 'points;', sum(1 for r in rows if not r[7]), 'unplaced;',
      sum(1 for r in rows if 'out' in r[10]), 'outside;', sum(1 for r in rows if 'dup' in r[10]), 'dup;',
      sum(1 for r in rows if 'conf' in r[10]), 'conflict;', sum(1 for r in rows if r[9]), 'with address')
