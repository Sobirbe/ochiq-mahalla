"""Build district comparisons from the same screened inputs as investment planning."""
import json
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
for code, group in groups.items():
    filename = code.replace('+', '_') + '.json'
    source = json.loads((passport/'d'/filename).read_text())['mahallas']
    local, overview = [], {}
    cov = coverage.get(code, {})
    for r in group:
        a = source[r[0]]
        values = []
        for key in keys:
            j = indices.index(key)
            x = a[1][j] if not a[2][j] else None
            values.append(None if x is None else round(x*(100 if key==keys[1] else 1), 2))
        verified = r[13]
        overview[r[0]] = [nearest(r[0]) if not r[12] else None, r[8] if verified else None]
        local.append([*r[:3], values+[r[4], r[6][0] if r[6] else None], r[9][0] if verified else None, r[12]])
    q = refs[code] = [reference(r[3][j] for r in local if not r[5]) for j in range(10)]
    for r in local:
        r.append([] if r[5] else [i for i, yes in enumerate(flags(r[3],q,r[4])) if yes])
    rows.extend(local)
    save(out/filename, dict(overview=overview, period=[cov.get("first"),cov.get("last")], rows=local, refs={code:q}, keys=keys, year=investment['year'], access=investment['access_date']))
save(atlas/'living.json', dict(rows=rows, refs=refs, keys=keys, year=investment['year'], access=investment['access_date']))
print('Districts, profiles and matches by rule',len(refs),len(rows),[sum(i in r[6] for r in rows) for i in range(5)])

# Match the atlas ID order explicitly, retaining unknown eligibility as null.
ids = json.loads((atlas/'core.json').read_text())['ids']
by_id = {r[0]: r for r in rows}
assert set(ids) == set(by_id)
for key, rule, pair in [('heat_green', 0, (0, 1)), ('growth_walk', 2, (8, 9))]:
    values = []
    for i in ids:
        row = by_id[i]
        valid = not row[5] and all(row[3][j] is not None and refs[row[2]][j][0] >= 10 for j in pair)
        values.append(100 * int(rule in row[6]) if valid else None)
    save(atlas/'l'/f'{key}.json', values)
