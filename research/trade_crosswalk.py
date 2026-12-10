"""Build research/siat/trade/crosswalk.csv: SIAT trade territory (MHOBT/SOATO code) -> site territory key.

Matching is by official code only (stored as text). A site key "a+b" is a polygon that combines two reporting
units; both codes map to it with status "combined" and the documented aggregation rule (sum of both units, only
when both are published for the year) applies on the map. Mahallas inside such a polygon cannot be assigned to
one reporting unit. Names are kept for review; they are never used to match.
Run: python3 research/trade_crosswalk.py web/passport/meta.json research/siat/trade/releases/<id>/sdmx_data_2360.json
"""
import csv
import json
import sys
from pathlib import Path

meta = json.loads(Path(sys.argv[1]).read_text())
doc = json.loads(Path(sys.argv[2]).read_text(), parse_float=str)[0]['data']
site = {}
for key, d in meta['districts'].items():
    for c in key.split('+'):
        site[c] = (key, d[1])
reg_code = {}
for key, d in meta['districts'].items():
    reg_code.setdefault(key[:4], d[1])
years = sorted(k for k in doc[0] if k.isdigit())
rows = []
for r in doc:
    c, nm = r['Code'], r['Klassifikator']
    if c == '1700':
        rows.append([c, nm, '', 'national', f'{years[0]}-', 'national', 'matched', 'official code', ''])
    elif len(c) == 4:
        rows.append([c, nm, reg_code.get(c, ''), 'region', f'{years[0]}-', reg_code.get(c, ''), 'matched' if c in reg_code else 'unmatched', 'official code', ''])
    else:
        kind = 'city' if 'shahri' in nm.lower() else 'district'
        if c in site:
            key, reg = site[c]
            comb = '+' in key
            rows.append([c, nm, reg, kind, f'{years[0]}-', key, 'combined' if comb else 'matched', 'official code',
                         'polygon combines ' + ' and '.join(meta['districts'][key][0].split('; ')) + ': map shows the sum when both units are published' if comb else ''])
        else:
            rows.append([c, nm, '', kind, f'{years[0]}-', '', 'unmatched', '', 'no site territory with this code'])
out = Path('research/siat/trade/crosswalk.csv')
with out.open('w', newline='') as f:
    w = csv.writer(f)
    w.writerow(['siat_code', 'source_name_uz', 'parent_region', 'admin_type', 'years', 'site_key', 'status', 'match_method', 'note'])
    w.writerows(sorted(rows))
print(out, len(rows), 'rows;', sum(1 for r in rows if r[6] == 'matched'), 'matched,', sum(1 for r in rows if r[6] == 'combined'), 'combined,', sum(1 for r in rows if r[6] == 'unmatched'), 'unmatched')
