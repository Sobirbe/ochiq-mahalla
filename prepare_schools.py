"""Schools page (/maktablar) and the passport Schools tab: school points and the Stage 13.6 walking-route summary.

Inputs
  web/giga-profiles.b64                                   Giga school points (lon, lat, name, connection, urban/rural, ...)
  research/education_accessibility/region_accessibility.csv, mahalla_school_access.csv, schools_inside.csv
  web/passport/meta.json, web/atlas/names.json, web/atlas/kids.json (built earlier)
Output
  web/atlas/schools.json
    pts      [lon, lat, number or null, type (0 general, 1 specialised, 2 boarding), urban 0/1, name] per school
    national, regions {key: {...}}  share of children aged 7-13 within 1 km / 2 km of a school by walking route,
                                     mean route, routed share (only mahallas that pass the 80% routing check)
    low      mahallas with the lowest share within 2 km: [id, within 1 km, within 2 km, mean route m, schools inside]
    types    count of schools by type
"""
import base64
import csv
import gzip
import json
import re
from pathlib import Path

import access_status as AS

OV = AS.overlap()

OUT = Path('web/atlas')
EDU = Path('research/education_accessibility')
SPECIAL = re.compile(r'ixtisos|ихтисос|специализ|\bIDUM\b|\bDIMI\b|ИДУМ|ДИМИ|\bIM\b|ijod|ижод|prezident|президент', re.I)
BOARDING = re.compile(r'internat|интернат|\bMIM\b', re.I)


def number(name):
    m = re.search(r'(?<!\d)(\d{1,3})\s*(?:-|–)?\s*(?:son|сон|№|MM|IDUM|DIMI|MYM|IMMM|MMGEC|\b|,)', name)
    m = m or re.search(r'№\s*(\d{1,3})', name)
    return int(m.group(1)) if m else None


def clean(name):
    """Trim a doubled name ('… maktabi11-sonli … maktabi') and stray separators."""
    name = re.sub(r'\s+', ' ', name).strip(' ,;')
    m = re.search(r'(maktabi|мактаби|школа)(?=\S)', name, re.I)
    return name[:m.end()] if m else name


def main():
    raw = json.loads(gzip.decompress(base64.b64decode(Path('web/giga-profiles.b64').read_text())))
    pts, types = [], [0, 0, 0]
    for lon, lat, name, _conn, area, *_ in raw:
        lon, lat = float(lon), float(lat)
        if 37.1 <= lon <= 45.7:  # coordinates given as (lat, lon)
            lon, lat = lat, lon
        kind = 2 if BOARDING.search(name) else 1 if SPECIAL.search(name) else 0
        types[kind] += 1
        pts.append([round(lon, 5), round(lat, 5), number(name), kind, int(area == 'urban'), clean(name)])
    meta = json.loads(Path('web/passport/meta.json').read_text())
    region_of_name = {v: k for k, v in meta['regions'].items()}
    num = lambda r, k: None if r[k] == '' else round(float(r[k]), 1)
    regions, national = {}, None
    with open(EDU / 'region_accessibility.csv', encoding='utf-8') as f:
        for r in csv.DictReader(f):
            if r['facility_type'] != 'school':
                continue
            key = region_of_name.get(r['region'])
            assert key, r['region']
            regions[key] = dict(w1=num(r, 'network_within_1000_routed_pct'), w2=num(r, 'network_within_2000_routed_pct'),
                                mean=num(r, 'mean_network_m_routed'), routed=num(r, 'routed_share_pct'), schools=0, mahallas_without=0)
    names = {str(r[0]): r for r in json.loads(Path('web/atlas/names.json').read_text())}
    with open(EDU / 'schools_inside.csv', encoding='utf-8') as f:
        inside = {r['mahalla_id']: int(r['schools_inside']) for r in csv.DictReader(f)}
    for mid, n in inside.items():
        key = meta['districts'][names[mid][2]][1]
        regions[key]['schools'] += n
        regions[key]['mahallas_without'] += n == 0
    report = json.loads((EDU / 'report.json').read_text())['summary']['school']['national']
    national = dict(w1=round(report['network_within_1000_routed_pct'], 1), w2=round(report['network_within_2000_routed_pct'], 1),
                    mean=round(report['mean_network_m_routed']), routed=round(report['routed_share_pct'], 1),
                    schools=len(pts), mahallas_with=sum(1 for n in inside.values() if n), mahallas=len(inside))
    low = []
    with open(EDU / 'mahalla_school_access.csv', encoding='utf-8') as f:
        for r in csv.DictReader(f):
            if AS.status(r['screen_status'], r['mahalla_id'], OV) == 2 and r['network_within_2000_routed_pct'] != '':
                low.append([r['mahalla_id'], num(r, 'network_within_1000_routed_pct'), num(r, 'network_within_2000_routed_pct'),
                            round(float(r['mean_network_m_routed'])), inside[r['mahalla_id']]])
    low.sort(key=lambda x: (x[2], -x[3]))
    assert len(pts) == 10438 and len(regions) == 14
    (OUT / 'schools.json').write_text(json.dumps(dict(pts=pts, national=national, regions=regions, low=low[:200],
                                                      types=types), ensure_ascii=False, separators=(',', ':')))
    print('schools.json:', len(pts), 'schools, types', types, 'national', national)


if __name__ == '__main__':
    main()
