"""Build district comparisons from the same screened inputs as investment planning."""
import csv
import json
import gzip
from collections import defaultdict
from pathlib import Path
from statistics import quantiles
from math import cos, radians, hypot

web = Path('web')
atlas = web/'atlas'
passport = web/'passport'
keys = 'landsat_summer_lst sentinel_vegetation_fraction annual_hot_days_2025 vegetation_change rain_anomaly_2025 ghsl_built_change flood_both_model_population hot_days_delta_2035_ssp245'.split()
indices = [i['key'] for i in json.loads((passport/'meta.json').read_text())['indicators']]
groups = defaultdict(list)
investment = json.loads((atlas/'investment.json').read_text())
for row in investment['rows']:
    groups[row[2]].append(row)

def reference(values):
    valid = [x for x in values if x is not None]
    return [len(valid), *(quantiles(valid, method='inclusive') if len(valid)>=10 else [None]*3)]

def flags(v, q, awards):
    def above(i):
        return v[i] is not None and q[i][3] is not None and v[i]>q[i][3]
    def below(i):
        return v[i] is not None and q[i][1] is not None and v[i]<q[i][1]
    return [above(0) and below(1), below(3) and v[3]<0,
            above(8) and v[8]>0 and below(9), below(9) and awards==0,
            v[7] is not None and v[7]>=25]

def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':'), allow_nan=False))

coverage = json.loads((atlas/'budget/coverage.json').read_text())['districts']
with open('research/education_accessibility/mahalla_school_access.csv', encoding='utf-8') as f:
    school_routes = {x['mahalla_id']: x for x in csv.DictReader(f)}

def reach(base, routed, within):
    assert base > 0 and 80 <= routed <= 100 and 0 <= within <= 100
    mapped = round(base * routed / 100)
    return [base, round(base * routed * (100 - within) / 10000), base - mapped]

centres = {r[0]:r[3:5] for r in json.loads((atlas/'shortlist.json').read_text())['rows']}
clinics = [r for r in json.loads((web/'care/care.json').read_text())['sites'] if r[2] in ('outpatient','clinic','OP','OShP','MTP','MKTP','QOP','FAP') and r[5]]

save(atlas/'outpatient.json', [[r[3],r[4],r[1],r[0]] for r in clinics])

def nearest(i):
    if not clinics:
        return None
    lat, lon = centres[i]
    scale = cos(radians(lat))
    def distance(r):
        return hypot(lat-r[3], (lon-r[4])*scale)*111.195
    site = min(clinics, key=distance)
    return [site[0], round(distance(site), 2), site[1]]

out = atlas/'living'
out.mkdir(exist_ok=True)
refs, rows = {}, []
scales = {}
pairs = json.loads(gzip.decompress(Path('research/history_pairs.json.gz').read_bytes()))
years = json.loads((passport/'meta.json').read_text())['history'][0]['years']
# Store all thresholds with the same rounding as the profile.
def counts(base, routed, shares):
    return [round(base*routed/100), *[reach(base, routed, s)[1] for s in shares]]

priority = {}
for code, group in groups.items():
    filename = code.replace('+', '_') + '.json'
    source = json.loads((passport/'d'/filename).read_text())['mahallas']
    local, overview, series, review = [], {}, {}, {}
    cov = coverage.get(code, {})
    sector_projects = json.loads((atlas/'budget'/f'{code}.json').read_text())['projects'] if cov.get('scope') in ('live','pilot') else {}
    for r in group:
        a = source[r[0]]
        scales[r[0]] = a[4]
        series[r[0]] = [a[4], *a[3][:2]]
        values = []
        for key in keys:
            j = indices.index(key)
            x = a[1][j] if not a[2][j] else None
            values.append(None if x is None else round(x*(100 if key==keys[1] else 1), 2))
        pair = pairs[r[0]]
        if values[3] is None:
            pair[:2] = [None,None]
        else:
            assert abs(pair[1]-pair[0]-values[3]) < .00501
        if values[5] is None:
            pair[2:] = [None,None]
        else:
            assert pair[2] and abs(100*(pair[3]/pair[2]-1)-values[5]) < .006, r[0]
        series[r[0]].append(pair)
        verified = r[13]
        projects, known, amount = r[8]
        comparable = verified and not r[12] and projects and projects == known and r[3]
        review[r[0]] = dict(pop=r[3], clinic=r[7][1] if r[7] else None,
                            per_person=amount/r[3] if comparable else None)
        entry = review[r[0]]
        if not r[12] and r[6] and r[5] and r[6][0] is not None:
            route = school_routes[r[0]]
            assert float(route['network_within_1000_routed_pct']) == r[6][0]
            entry['school_gap'] = reach(r[5], float(route['routed_share_pct']), r[6][0])
        if not r[12] and r[7] and r[3]:
            entry['clinic_gap'] = reach(r[3], r[7][3], r[7][1])
        if not r[12] and r[3] and a[11] and a[11][11] == r[3]:
            # Fixed age mix and route distribution. Scale before rounding counts.
            outlook = []
            for year in (2026, 2030, 2035):
                pop = a[11][year-2015]
                if not pop:
                    break
                children = round(r[5]*pop/r[3]) if r[5] is not None else None
                school = reach(children, float(route['routed_share_pct']), r[6][0])[1] if children and 'school_gap' in entry else None
                clinic = reach(pop, r[7][3], r[7][1])[1] if 'clinic_gap' in entry else None
                outlook.append([pop, children, school, clinic])
            if len(outlook) == 3:
                entry['outlook'] = outlook
        history = {}
        if verified:
            for p in sector_projects.get(r[0], []):
                if p['cat'] in ('schools', 'health'):
                    key = ('s' if p['cat'] == 'schools' else 'c') + str(p['y'])
                    totals = history.setdefault(key, [0, 0, 0])
                    totals[0] += 1
                    if p['grant'] is not None:
                        totals[1] += 1
                        totals[2] += p['grant']
        priority[r[0]] = [
            counts(r[5], float(route['routed_share_pct']), r[6]) if 'school_gap' in entry else None,
            counts(r[3], r[7][3], r[7][:3]) if 'clinic_gap' in entry else None,
            history]
        overview[r[0]] = [nearest(r[0]) if not r[12] else None, r[8] if verified else None]
        local.append([*r[:3], values+[r[4], r[6][0] if r[6] else None], r[9][0] if verified else None, r[12]])
    q = refs[code] = [reference(r[3][j] for r in local if not r[5]) for j in range(10)]
    # Never pool cover estimates from the 20 m and 100 m sampling grids.
    for scale in {scales[r[0]] for r in local}:
        scoped = refs[f'{code}/{scale}'] = q.copy()
        for j in (1,3):
            scoped[j] = reference(r[3][j] for r in local if not r[5] and scales[r[0]] == scale)
    for j in (1,3):
        q[j] = reference([])
    for r in local:
        sample = refs[f'{code}/{scales[r[0]]}']
        r.append([] if r[5] else [i for i, yes in enumerate(flags(r[3],sample,r[4])) if yes])
    rows.extend(local)
    save(out/filename, dict(review=review, funding_ref=reference(x["per_person"] for x in review.values()), series=series, years=years, overview=overview, period=[cov.get("first"),cov.get("last")], rows=local, refs={k:v for k,v in refs.items() if k.split('/')[0]==code}, keys=keys, year=investment['year'], access=investment['access_date']))
save(atlas/'living.json', dict(rows=rows, refs={k:v for k,v in refs.items() if "/" not in k}, keys=keys, year=investment['year'], access=investment['access_date']))
print('Districts, profiles and matches by rule',len(groups),len(rows),[sum(i in r[6] for r in rows) for i in range(5)])

# Match the atlas ID order explicitly, retaining unknown eligibility as null.
ids = json.loads((atlas/'core.json').read_text())['ids']
by_id = {r[0]: r for r in rows}
for name, offset in [('green_periods',0),('built_periods',2)]:
    save(atlas/(name+'.json'), [[pairs[i][j] for i in ids] for j in (offset,offset+1)])
assert set(ids) == set(by_id)
for key, rule, pair in [('heat_green', 0, (0, 1)), ('growth_walk', 2, (8, 9))]:
    values = []
    for i in ids:
        row = by_id[i]
        valid = not row[5] and all(row[3][j] is not None and refs[f'{row[2]}/{scales[i]}'][j][0] >= 10 for j in pair)
        values.append(100 * int(rule in row[6]) if valid else None)
    save(atlas/'l'/f'{key}.json', values)

investment['priority'] = priority
save(atlas/'investment.json', investment)
