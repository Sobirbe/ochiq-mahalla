"""Foreign trade layer for district/city and region profiles, the map and mahalla cards.

Input: research/siat/trade/current.json -> releases/<id>/{observations.csv,release.json}, crosswalk.csv, status.json
       (written by research/trade_refresh.py), web/passport/meta.json
Output: web/atlas/trade.json

Values stay as published (million current US dollars); turnover and balance are computed with exact decimals only
when exports and imports are both published for the same territory and year. Regions and the country use SIAT's own
rows, never sums of districts. A site polygon that combines two reporting units (crosswalk status "combined") gets
the sum of both units only for years in which all four observations exist. Mahallas get no values of their own.
"""
import csv
import json
import re
from decimal import Decimal
from pathlib import Path

S = Path('research/siat/trade')
cur = json.loads((S / 'current.json').read_text())
rel = json.loads((S / 'releases' / cur['release'] / 'release.json').read_text())
status = json.loads((S / 'status.json').read_text())
obs = {}
with open(S / 'releases' / cur['release'] / 'observations.csv') as f:
    for r in csv.DictReader(f):
        obs[(r['indicator'], r['code'], r['year'])] = r['value'] or None
cw = list(csv.DictReader(open(S / 'crosswalk.csv')))
meta = json.loads(Path('web/passport/meta.json').read_text())
ye = rel['sources']['exp']['years']
yi = rel['sources']['imp']['years']
years = sorted(set(ye) | set(yi), key=int)


def series(codes):
    """[exports, imports, turnover, balance] arrays aligned to years; None = missing; a missing column = pending."""
    e, i, t, b = [], [], [], []
    for y in years:
        ve = [obs.get(('exp', c, y)) for c in codes]
        vi = [obs.get(('imp', c, y)) for c in codes]
        se = sum(map(Decimal, ve)) if all(v is not None for v in ve) else None
        si = sum(map(Decimal, vi)) if all(v is not None for v in vi) else None
        e.append(None if se is None else float(se))
        i.append(None if si is None else float(si))
        t.append(None if se is None or si is None else float(se + si))
        b.append(None if se is None or si is None else float(se - si))
    return [e, i, t, b]


def lab(c):
    return rel['labels'].get(c) or ['', '', '', '']


regions, districts = {}, {}
for r in cw:
    c = r['siat_code']
    if r['admin_type'] == 'region' and r['site_key']:
        regions[r['site_key']] = dict(code=c, name=lab(c), v=series([c]))
by_key = {}
for r in cw:
    if r['admin_type'] in ('city', 'district') and r['site_key']:
        by_key.setdefault(r['site_key'], []).append(r)
for key, rs in by_key.items():
    codes = [r['siat_code'] for r in rs]
    districts[key] = dict(codes=codes, names=[lab(c) for c in codes], level=rs[0]['admin_type'] if len(rs) == 1 else 'combined',
                          combined=len(rs) > 1, v=series(codes), parts=[series([c]) for c in codes] if len(rs) > 1 else None)
pending = {ind: [y for y in years if y not in rel['sources'][ind]['years']] for ind in ('exp', 'imp')}
note = rel['sources']['exp'].get('note') or {}
m = re.search(r'(20\d\d)\s*[-–]\s*(20\d\d)', note.get('en', '') or note.get('uz', ''))
final_through = int(m.group(2)) if m else None
unmatched = [r['siat_code'] for r in cw if r['admin_type'] in ('city', 'district') and not r['site_key']]
cov = [c for c in rel['coverage'] if c['year'] == (rel['latest'].get('common') or years[-1])]
out = dict(
    release=cur['release'], published=cur.get('published'), years=[int(y) for y in years],
    latest=rel['latest'], final_through=final_through, pending=pending,
    last_checked=status.get('last_attempt'), last_success=status.get('last_success'), outcome=status.get('outcome'),
    unit=rel['sources']['exp']['unit'], scope=rel['sources']['exp'].get('note'),
    sources={ind: dict(id=rel['sources'][ind]['siat_id'], page=rel['sources'][ind]['page'], name=rel['sources'][ind]['name'],
                       updated=rel['sources'][ind].get('updated'), code=rel['sources'][ind].get('code')) for ind in ('exp', 'imp')},
    national=dict(code='1700', name=lab('1700'), v=series(['1700'])), regions=regions, districts=districts,
    coverage=cov, unmatched=unmatched, revised=len(rel['changes'].get('revised', [])))
Path('web/atlas/trade.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
d_ok = sum(1 for k in meta['districts'] if k in districts)
print(f"trade: release {cur['release']}, years {years[0]}-{years[-1]}, {d_ok}/{len(meta['districts'])} site districts, {len(regions)} regions, final through {final_through}")
