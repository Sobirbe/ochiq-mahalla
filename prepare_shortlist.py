"""Shortlist page (/saralash): one row per mahalla for choosing school-access field visits.

Inputs (built earlier in the Dockerfile)
  web/atlas/values.json, web/atlas/kids.json      ids, names, districts, conditional 2026 population, centre points
  web/passport/meta.json                           indicator keys, districts, regions
  research/siat/current/raw/sdmx_data_2837.csv     official children aged 7-13 per district (SIAT 2837, latest year)
  research/education_accessibility/mahalla_school_access.csv, schools_inside.csv   Stage 13.6 walking routes

Output
  web/atlas/centres.json   population-weighted centre of each district and region (growth map)
  web/atlas/shortlist.json
    release, boundary, sources   what the figures come from (shown and exported with every shortlist)
    cols                          column names of rows
    rows  [id, name, district, lat, lon, children 7-13, within 1 km %, within 2 km %, mean route m, status, schools inside]
          children 7-13 = the district's official count x the mahalla's share of the district's conditional
          2026 population (the rule used for the population and children 3-5 figures);
          status 2 = passes the 80% routing check, 1 = below it, 0 = no estimate.
"""
import csv
import json
from pathlib import Path

import access_status as AS

OV = AS.overlap()

OUT = Path('web/atlas/shortlist.json')
EDU = Path('research/education_accessibility')
AGE = Path('research/siat/current/raw/sdmx_data_2837.csv')


def main():
    v = json.loads(Path('web/atlas/values.json').read_text())
    meta = json.loads(Path('web/passport/meta.json').read_text())
    kids = json.loads(Path('web/atlas/kids.json').read_text())['rows']
    assert len(kids) == len(v['ids']) == 9471
    pop = v['ind'][[x['key'] for x in meta['indicators']].index('population_2026_conditional')]

    with open(AGE, encoding='utf-8-sig') as f:
        age = {r['Code']: r for r in csv.DictReader(f)}
    year = max(y for y in age['1700'] if y.isdigit() and age['1700'][y].strip())
    district_age = {code: sum(float(age[c][year]) for c in code.split('+')) for code in meta['districts']}
    district_pop = {}
    for code, p in zip(v['dist'], pop):
        district_pop[code] = district_pop.get(code, 0) + (p or 0)

    with open(EDU / 'mahalla_school_access.csv', encoding='utf-8') as f:
        access = {r['mahalla_id']: r for r in csv.DictReader(f)}
    with open(EDU / 'schools_inside.csv', encoding='utf-8') as f:
        inside = {r['mahalla_id']: int(r['schools_inside']) for r in csv.DictReader(f)}

    def num(x, digits=1):
        return None if x in (None, '') else round(float(x), digits)

    rows = []
    for i, mid in enumerate(v['ids']):
        code = v['dist'][i]
        children = None if pop[i] is None or not district_pop[code] else round(district_age[code] * pop[i] / district_pop[code])
        a = access.get(str(mid))
        status = 0 if a is None or a['network_within_1000_routed_pct'] == '' else AS.status(a['screen_status'], mid, OV)
        rows.append([mid, v['name'][i], code, kids[i][2], kids[i][3], children,
                     num(a and a['network_within_1000_routed_pct'], 3), num(a and a['network_within_2000_routed_pct'], 3),
                     num(a and a['mean_network_m_routed'], 0), status, inside.get(str(mid)),
                     num(a and a['routed_share_pct']), AS.counted(mid, OV)])

    national = float(age['1700'][year])
    total = sum(r[5] for r in rows if r[5] is not None)
    assert abs(total - national) < 0.002 * national, (total, national)
    eligible = sum(r['network_within_1000_routed_pct'] != '' and AS.status(r['screen_status'], k, OV) == 2 for k, r in access.items())
    assert sum(r[9] == 2 for r in rows) == eligible, (sum(r[9] == 2 for r in rows), eligible)
    report = json.loads((EDU / 'report.json').read_text())
    OUT.write_text(json.dumps({
        'release': v.get('version'), 'boundary': report['boundary_revision'][:12],
        # What a colleague needs to tell whether a later refresh changed the list: passport release date, walking-access
        # run date, and the status rule (v2: boundary-overlap check, access_status.py).
        'access_date': report.get('checked_at', '')[:10],
        'release_id': f"{str(v.get('version') or '').split('·')[-1].strip()} · access {report.get('checked_at', '')[:10]} · rule v2",
        'year': int(year),
        'sources': {'children': f'SIAT 2837 ({year}), allocated by conditional 2026 population',
                    'access': 'Stage 13.6 walking routes (Giga schools, OpenStreetMap network, WorldPop 2026 child proxy)'},
        'cols': ['id', 'name', 'district', 'lat', 'lon', 'children_7_13', 'within_1km_pct', 'within_2km_pct',
                 'mean_route_m', 'status', 'schools_inside', 'routed_pct', 'counted_pct'],
        'status_codes': {'0': 'no estimate', '1': 'routes for under 80% of counted children', '2': 'assessed',
                         '3': 'under 80% of children counted (boundary overlap)'},
        'rows': rows}, ensure_ascii=False, separators=(',', ':')))
    # Population-weighted centre of each district and region (from mahalla centres): where the bars stand
    # on the growth map of district, region and national pages.
    acc_d, acc_r = {}, {}
    for i, code in enumerate(v['dist']):
        lat, lon, w = kids[i][2], kids[i][3], pop[i] or 0
        if lat is None or lon is None or not w:
            continue
        for acc, key in ((acc_d, code), (acc_r, meta['districts'][code][1])):
            a = acc.setdefault(key, [0.0, 0.0, 0.0])
            a[0] += lat * w; a[1] += lon * w; a[2] += w
    centre = lambda acc: {k: [round(a[0] / a[2], 4), round(a[1] / a[2], 4)] for k, a in acc.items() if a[2]}
    centres = {'d': centre(acc_d), 'r': centre(acc_r)}
    assert len(centres['r']) == 14 and len(centres['d']) >= 200, (len(centres['r']), len(centres['d']))
    Path('web/atlas/centres.json').write_text(json.dumps(centres, separators=(',', ':')))
    print(f'shortlist: {len(rows)} mahallas, {sum(r[9] == 2 for r in rows)} assessable, '
          f'{total:,.0f} children 7-13 (official {national:,.0f}), {OUT.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
