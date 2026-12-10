"""Air quality (PM2.5) layer files for the map, mahalla profiles and district pages.

Input: research/air_quality/mahalla_pm25.csv and report.json (Stage 14, research/air_quality/pm25.py: ACAG
satellite-derived surface PM2.5, annual means on a 0.01-degree grid, CC BY 4.0).
Writes:
  web/atlas/l/air_pm25.json         latest-year mean per mahalla, in core.json order (map layer)
  web/atlas/l/air_pm25_change.json  change from the first to the latest year, micrograms per cubic metre
  web/atlas/air/<district>.json     yearly series for the mahallas of one district (mahalla profile)
  web/atlas/air.json                years, source, WHO guideline and interim targets, district and national summaries
and m.air = [mean, min, max] (latest year, simple mean over mahallas) in web/atlas/districts.json.
Run after prepare_atlas.py and prepare_districts.py.
"""
import csv
import json
from pathlib import Path

SRC = Path('research/air_quality')
W = Path('web/atlas')
rep = json.loads((SRC / 'report.json').read_text())
with open(SRC / 'mahalla_pm25.csv') as f:
    rd = csv.DictReader(f)
    cols = [c for c in rd.fieldnames if c.startswith('pm25_')]
    years = [int(c[5:]) for c in cols]
    rows = {r['mahalla_id']: ([float(r[c]) if r[c] else None for c in cols], r.get('single_cell') == '1') for r in rd}
core = json.loads((W / 'core.json').read_text())
ids, dist = [str(i) for i in core['ids']], core['dist']
last = lambda i: rows.get(i, ([None], 0))[0][-1]
first = lambda i: rows.get(i, ([None], 0))[0][0]
(W / 'l').mkdir(exist_ok=True)
(W / 'l/air_pm25.json').write_text(json.dumps([last(i) for i in ids], separators=(',', ':')))
(W / 'l/air_pm25_change.json').write_text(json.dumps([None if last(i) is None or first(i) is None else round(last(i) - first(i), 2) for i in ids], separators=(',', ':')))
(W / 'air').mkdir(exist_ok=True)
by = {}
for i, d in zip(ids, dist):
    if i in rows:
        by.setdefault(d, {})[i] = [rows[i][0], 1 if rows[i][1] else 0]
for d, v in by.items():
    (W / f"air/{d.replace('+', '_')}.json").write_text(json.dumps(v, separators=(',', ':')))
D = json.loads((W / 'districts.json').read_text())
summ = {}
for d, v in by.items():
    xs = [s[0][-1] for s in v.values() if s[0][-1] is not None]
    if xs:
        summ[d] = [round(sum(xs) / len(xs), 1), round(min(xs), 1), round(max(xs), 1)]
        if d in D['districts']:
            D['districts'][d]['m']['air'] = summ[d]
(W / 'districts.json').write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')))
# population-weighted (what residents breathe), by region and nationally; population 2026 estimate per mahalla
pop = json.loads((W / 'l/ind_population_2026_conditional.json').read_text())
meta = json.loads(Path('web/passport/meta.json').read_text())
reg_of = {k: v[1] for k, v in meta['districts'].items()}
acc = {}
for i, d, p in zip(ids, dist, pop):
    v0, v1 = first(i), last(i)
    if v1 is None or not p:
        continue
    for k in (reg_of.get(d), '_all'):
        a = acc.setdefault(k, [0.0, 0.0, 0.0, 0.0, 0.0])  # pop, pop*last, pop*first, pop above 35, pop above 25
        a[0] += p; a[1] += p * v1; a[2] += p * (v0 if v0 is not None else v1); a[3] += p if v1 > 35 else 0; a[4] += p if v1 > 25 else 0
popw = {k: [round(a[1] / a[0], 1), round(a[2] / a[0], 1), round(100 * a[3] / a[0], 1), round(100 * a[4] / a[0], 1)] for k, a in acc.items() if k}
allx = [last(i) for i in ids if last(i) is not None]
srt = sorted(allx)
(W / 'air.json').write_text(json.dumps(dict(years=years, source=rep['source'], files={str(k): v.get('key') for k, v in rep['files'].items()},
    who=5, interim=[35, 25, 15, 10], national=[round(sum(allx) / len(allx), 1), round(srt[len(srt) // 10], 1), round(srt[len(srt) * 9 // 10], 1)],
    districts=summ, single_cell=rep.get('single_cell'), popw_keys=['latest', 'first', 'pct_pop_above_35', 'pct_pop_above_25'],
    popw_national=popw.get('_all'), popw_regions={k: v for k, v in popw.items() if k != '_all'}), separators=(',', ':')))
print('air:', len(allx), 'mahallas,', len(summ), 'districts, years', years[0], '-', years[-1], ', national mean', round(sum(allx) / len(allx), 1))
