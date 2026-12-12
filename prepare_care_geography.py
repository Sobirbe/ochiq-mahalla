"""Cross-check the released facility snapshot against the actual map at build time."""
from collections import Counter
from pathlib import Path
import json

from shapely import Point, STRtree
from shapely.geometry import shape

web = Path('web')
atlas = web / 'atlas'
def read(path):
    return json.loads(path.read_text())

names = {i: d for i, _, d in read(atlas/'names.json')}
overlap = read(atlas/'overlaps.json')
mergers = read(atlas/'mergers.json')
former = mergers['into_ids']
path = web/'care/care.json'
care = read(path)
ids, polygons = [], []
for district in sorted((web/'boundaries').glob('[0-9]*.json')):
    for feature in read(district)['features']:
        ids.append(str(feature['properties']['id']))
        polygons.append(shape(feature['geometry']))
assert len(ids) == len(names) and set(ids) == names.keys()
tree = STRtree(polygons)
issues, counts = {}, Counter()
for row in care['sites']:
    key, _, _, lat, lon, assigned = row[:6]
    point = Point(lon,lat)
    hits = sorted(ids[j] for j in tree.query(point, predicate='intersects'))
    if assigned:
        assert hits == [assigned] and assigned not in overlap, (key, assigned, hits)
    if not assigned:
        state = 'outside' if not hits else 'multiple' if len(hits)>1 else 'flagged' if hits[0] in overlap else 'review'
        issues[key] = dict(state=state, candidates=hits)
    elif assigned in former:
        targets = former[assigned]
        source = mergers['sources'][mergers['ids'][assigned][1]]
        assert all(i is None or i in names for i in targets)
        state = 'split' if len(targets)>1 else 'merged' if targets[0] and targets[0] not in former else 'unknown'
        issues[key] = dict(state=state, candidates=[i for i in targets if i], decision=source['number'], url=source['url'])
    else:
        state = 'single'
    counts[state] += 1
care['geography'] = dict(issues=issues, counts=counts, polygons=len(ids))
path.write_text(json.dumps(care, ensure_ascii=False, separators=(',',':')))
print('Healthcare spatial checks', counts)
