"""Boundary overlap audit for the pinned SOATO mahalla polygons.

Finds every pair of mahalla polygons whose intersection covers at least 5% of the smaller one.
Overlaps mean the same residents and pixels are counted in both mahallas. Research values were
computed on these exact polygons, so the website flags overlaps; fixing them belongs upstream.

Run after prepare_boundaries.py (needs shapely, not part of the site build):
    python research/boundary_audit/audit.py
Writes research/boundary_audit/overlaps.json: [[overlap share of the smaller polygon, id_a, id_b], ...]
"""
import json
from pathlib import Path

from shapely.geometry import shape
from shapely.strtree import STRtree
from shapely.validation import make_valid

MIN_SHARE = 0.05


def main():
    ids, geoms = [], []
    for path in sorted(Path('web/boundaries').glob('*.json')):
        if path.name == 'extents.json':
            continue
        for feature in json.loads(path.read_text())['features']:
            g = shape(feature['geometry'])
            ids.append(str(feature['properties']['id']))
            geoms.append(g if g.is_valid else make_valid(g))
    tree = STRtree(geoms)
    pairs = []
    for i, g in enumerate(geoms):
        for j in tree.query(g):
            if j <= i:
                continue
            shared = g.intersection(geoms[j]).area
            if shared > 0:
                share = shared / min(g.area, geoms[j].area)
                if share >= MIN_SHARE:
                    pairs.append([round(share, 3), ids[i], ids[int(j)]])
    pairs.sort(key=lambda p: (-p[0], p[1], p[2]))
    out = Path(__file__).with_name('overlaps.json')
    out.write_text(json.dumps(pairs, separators=(',', ':')))
    print(f'{len(pairs)} overlapping pairs, {len({x for p in pairs for x in p[1:]})} mahallas involved -> {out}')


if __name__ == '__main__':
    main()
