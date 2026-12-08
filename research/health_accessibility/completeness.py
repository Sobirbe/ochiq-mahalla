"""Stage 13.7 check: how complete is the OpenStreetMap health-facility map in each district?

Counts the primary-care points of facility_points.csv inside each district's mahalla boundaries
(web/boundaries, built by prepare_boundaries.py) and divides by the official number of outpatient
facilities (SIAT dataset 1362, latest year, in web/atlas/districts.json). Writes district_completeness.csv.
Access to primary care is shown on the site only where this share is at least 80%.
Run from the repository root after the build (needs shapely).
"""
import csv
import json
from pathlib import Path

from shapely.geometry import Point, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

HERE = Path(__file__).resolve().parent
d = json.loads(Path('web/atlas/districts.json').read_text())
oi = [x['key'] for x in d['ind']].index('outpatient')
polys = {}
for f in sorted(Path('web/boundaries').glob('1*.json')):
    fc = json.loads(f.read_text())
    polys[f.stem.replace('_', '+')] = unary_union([shape(x['geometry']).buffer(0) for x in fc['features']])
codes = list(polys)
tree = STRtree([polys[c] for c in codes])
mapped = {c: {'primary': 0, 'hospital': 0} for c in codes}
outside = 0
with open(HERE / 'facility_points.csv', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        hit = tree.query(Point(float(r['lon']), float(r['lat'])), predicate='intersects')
        if len(hit):
            mapped[codes[hit[0]]][r['facility_type']] += 1
        else:
            outside += 1
with open(HERE / 'district_completeness.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    w.writerow(['district_code', 'osm_primary_care_points', 'osm_hospital_points', 'official_outpatient_facilities', 'official_year', 'primary_care_mapped_pct'])
    for c in codes:
        s = d['districts'][c]['s'][oi]
        y = max((k for k, v in enumerate(s) if v), default=None)
        off = s[y] if y is not None else None
        w.writerow([c, mapped[c]['primary'], mapped[c]['hospital'], off or '', d['years'][y] if y is not None else '',
                    round(100 * mapped[c]['primary'] / off, 1) if off else ''])
print('districts', len(codes), 'points outside mapped districts', outside)
