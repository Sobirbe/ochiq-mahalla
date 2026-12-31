"""Nearby facilities per mahalla and light region/district outlines for the home map (Dec 2026 redesign).

Writes
  web/atlas/near/<district>.json  one small file per district: the schools, health facilities and kindergartens
                                  around it, and for each mahalla the ones inside its boundary and the nearest
                                  outside (straight-line km from the mahalla centre).
  web/atlas/outlines.json         region and district outlines (simplified, ~100 m precision) with mahalla
                                  counts and the district each mahalla code belongs to, for the clickable map.

Inputs: web/boundaries/lo/*.json (prepare_boundaries.py), web/atlas/schools.json (prepare_schools.py),
web/atlas/health_check.json (prepare_health_check.py), web/preschools.b64 (OpenStreetMap kindergartens) and
web/passport/meta.json (prepare_passports.py); runs after prepare_map_cache.py (atlas/locate.json). The passport used to download the national school and health
lists (~1 MB) to show ten points; a district file is a few kilobytes.
"""
import base64
import gzip
import json
import math
import re
from pathlib import Path

from shapely.geometry import Point, shape, mapping
from shapely.ops import unary_union
from shapely.prepared import prep

import border

WEB = Path('web')
OUT = WEB / 'atlas' / 'near'
OUT.mkdir(parents=True, exist_ok=True)

# Places that are not where a resident goes for care: sanitary-epidemiological stations, veterinary clinics.
NOT_CARE = re.compile(r'сэс|ses\b|санэпид|sanepid|ветерин|veterin', re.I)
HEALTH_GROUPS = ('family', 'clinic', 'doctors', 'hospital', 'specialist')
MARGIN = 0.2          # degrees around a district (~20 km) searched for nearby facilities
NEAR_SCHOOLS, NEAR_HEALTH, NEAR_KG = 8, 3, 5


def km(lat1, lon1, lat2, lon2):
    q = math.pi / 180
    return 6371 * math.hypot((lon2 - lon1) * q * math.cos((lat1 + lat2) / 2 * q), (lat2 - lat1) * q)


def r5(x):
    return round(x, 5)


def load_points():
    s = json.loads((WEB / 'atlas/schools.json').read_text())
    schools = [(p[1], p[0], 's', {'n': p[2], 't': p[3], 'name': p[5] if len(p) > 5 else ''}) for p in s['pts']]
    hc = json.loads((WEB / 'atlas/health_check.json').read_text())
    k = {c: i for i, c in enumerate(hc['cols'])}
    health = []
    for r in hc['rows']:
        if r[k['dup_of']] or r[k['group']] not in HEALTH_GROUPS or NOT_CARE.search(r[k['name']] or ''):
            continue
        if r[k['lat']] is None or r[k['lon']] is None:
            continue
        health.append((r[k['lat']], r[k['lon']], 'h', {'g': r[k['group']], 'name': r[k['name']] or '', 'sub': r[k['sub']] or '',
                                                      'addr': r[k['addr']] or ''}))
    raw = json.loads(gzip.decompress(base64.b64decode((WEB / 'preschools.b64').read_text().strip())))
    kg = [(p[0], p[1], 'k', {'name': p[3] or p[5] or ''}) for p in raw if border.inside(p[0], p[1])]
    return schools, health, kg, hc.get('release', '')


def outline(geom, tol):
    g = geom.simplify(tol, preserve_topology=True)
    polys = [g] if g.geom_type == 'Polygon' else list(getattr(g, 'geoms', []))
    out = []
    for p in polys:
        if p.area < tol * tol * 4:
            continue
        out.append([[round(x, 3), round(y, 3)] for x, y in p.exterior.coords])
    return out


def main():
    meta = json.loads((WEB / 'passport/meta.json').read_text())
    schools, health, kg, release = load_points()
    allpts = schools + health + kg
    names = json.loads((WEB / 'atlas/names.json').read_text())
    kids = json.loads((WEB / 'atlas/kids.json').read_text())
    kid_of = {n[0]: r for n, r in zip(names, kids['rows'])}
    district_geoms, regions = {}, {}
    count = 0
    for code, (dname, region, *_rest) in meta['districts'].items():
        path = WEB / 'boundaries/lo' / (code.replace('+', '_') + '.json')
        if not path.is_file():
            continue
        fc = json.loads(path.read_text())
        mahallas = []
        for f in fc['features']:
            try:
                g = shape(f['geometry']).buffer(0)
            except Exception:
                continue
            if g.is_empty:
                continue
            mahallas.append((str(f['properties']['id']), f['properties'].get('name', ''), g))
        if not mahallas:
            continue
        dgeom = unary_union([g for _, _, g in mahallas])
        district_geoms[code] = (dname, region, dgeom, len(mahallas))
        minx, miny, maxx, maxy = dgeom.bounds
        local = [p for p in allpts if miny - MARGIN <= p[0] <= maxy + MARGIN and minx - MARGIN <= p[1] <= maxx + MARGIN]
        pool, index = [], {}

        def ref(p):
            key = id(p)
            if key not in index:
                index[key] = len(pool)
                lat, lon, kind, a = p
                pool.append([r5(lat), r5(lon), kind] + ([a['n'], a['t'], a['name']] if kind == 's' else
                                                       [a['g'], a['name'], a['sub'], a['addr']] if kind == 'h' else [a['name']]))
            return index[key]

        out = {}
        for mid, _name, g in mahallas:
            c = g.centroid if g.contains(g.centroid) else g.representative_point()
            pg = prep(g)
            scored = [(km(c.y, c.x, p[0], p[1]), p) for p in local]
            scored.sort(key=lambda x: x[0])

            def pick(kind, n, group=None):
                inside, near = [], []
                for d, p in scored:
                    if p[2] != kind or (group and p[3]['g'] != group):
                        continue
                    if d < 15 and pg.contains(Point(p[1], p[0])):
                        inside.append([ref(p), round(d, 2), 1])
                    elif len(near) < n:
                        near.append([ref(p), round(d, 2), 0])
                    if len(near) >= n and d > 15:
                        break
                return inside + near

            kr = kid_of.get(mid)
            out[mid] = {'c': [r5(c.y), r5(c.x)], 's': pick('s', NEAR_SCHOOLS), 'k': pick('k', NEAR_KG),
                        'h': {gname: pick('h', NEAR_HEALTH, gname) for gname in HEALTH_GROUPS},
                        # children aged 3-5 (official district count allocated), its range, and the large-polygon flag
                        'kid': [kr[0], kr[5], kr[6], kr[4]] if kr else None}
        reg = kids['regions'].get(region) or {}
        kgm = {'year': kids['year'], 'ey': kids['enrol_year'], 'nat': kids['national'][-1],
               'cov': (reg.get('coverage') or [None])[-1]}
        (OUT / (code.replace('+', '_') + '.json')).write_text(
            json.dumps({'code': code, 'release': release, 'kgm': kgm, 'pts': pool, 'm': out}, ensure_ascii=False, separators=(',', ':')))
        regions.setdefault(region, []).append(dgeom)
        count += len(mahallas)

    # The district's mahalla shapes as the map cache stores them (prepare_map_cache.py): ~5 KB per district.
    code_of = {n[0]: n[2] for n in names}
    cache_key = {}
    loc = WEB / 'atlas/locate.json'
    if loc.is_file():
        for part in json.loads(loc.read_text())['parts']:
            ids = part[5]
            if ids:
                cache_key[code_of.get(ids[0])] = [part[4], ids]
    districts = []
    for code, (dname, region, g, n) in district_geoms.items():
        c = g.representative_point()
        key = cache_key.get(code) or cache_key.get(code.split('+')[0])
        districts.append({'c': code, 'n': dname, 'r': region, 'm': n, 'p': [round(c.y, 3), round(c.x, 3)],
                          'k': key[0] if key else None, 'g': outline(g, 0.004)})
    regs = []
    for key, geoms in regions.items():
        g = unary_union(geoms).buffer(0.002).buffer(-0.002)
        c = g.representative_point()
        regs.append({'k': key, 'n': meta['regions'].get(key, key), 'm': sum(d['m'] for d in districts if d['r'] == key),
                     'p': [round(c.y, 3), round(c.x, 3)], 'g': outline(g, 0.012)})
    (WEB / 'atlas/outlines.json').write_text(json.dumps({'regions': regs, 'districts': districts}, ensure_ascii=False,
                                                        separators=(',', ':')))
    print(f'Nearby files for {len(district_geoms)} districts, {count} mahallas; outlines for {len(regs)} regions.')


if __name__ == '__main__':
    main()
