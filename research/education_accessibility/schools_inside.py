"""Number of mapped schools (Giga school points, web/giga-profiles.b64) inside each mahalla boundary.

Answers a different question from the walking-route share: whether a mapped school lies within the
mahalla's own polygon. Duplicate coordinates are counted once. Points in overlapping polygons count for
each. Writes schools_inside.csv (mahalla_id, schools_inside). Run from the repository root after the build.
"""
import base64
import csv
import gzip
import json
from pathlib import Path

from shapely.geometry import Point, shape
from shapely.strtree import STRtree

HERE = Path(__file__).resolve().parent
records = json.loads(gzip.decompress(base64.b64decode(Path('web/giga-profiles.b64').read_bytes())))
pts = set()
for r in records:
    x, y = float(r[0]), float(r[1])
    pts.add((round(y, 6), round(x, 6)) if 37.1 <= x <= 45.7 else (round(x, 6), round(y, 6)))  # (lon, lat)
ids, geoms = [], []
for f in sorted(Path('web/boundaries').glob('1*.json')):
    for feat in json.loads(f.read_text())['features']:
        ids.append(str(feat['properties']['id']))
        geoms.append(shape(feat['geometry']).buffer(0))
tree = STRtree(geoms)
count = dict.fromkeys(ids, 0)
outside = 0
for lon, lat in pts:
    hit = tree.query(Point(lon, lat), predicate='intersects')
    for k in hit:
        count[ids[k]] += 1
    outside += not len(hit)
assert len(count) == 9471
with open(HERE / 'schools_inside.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    w.writerow(['mahalla_id', 'schools_inside'])
    for i in sorted(count, key=int):
        w.writerow([i, count[i]])
print('school points', len(pts), 'outside every mahalla', outside, 'mahallas with a school', sum(1 for v in count.values() if v))
