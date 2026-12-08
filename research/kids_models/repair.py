"""Stage 13.5 repair: complete the WorldPop and GHSL allocations of children aged 3-5 for held districts.

The Stage 13.4 audit left a method empty ("held") for a whole district when any mahalla in it had no
weight: WorldPop in 55 districts and GHSL in 26 (35 mahallas fail the GHSL quality gate). This script
fills those districts so every mahalla gets a three-method range. The district total is unchanged.

Rule for a held district-method:
  * weights: GHSL 2025 population (passport indicator ghsl_population_2025) or WorldPop 2025
    (the WorldPop 2015-2030 series in web/mahalla-history.b64, year 2025);
  * a mahalla without a weight keeps its SOATO-method count (the official-total allocation);
  * the rest of the district's official count is shared among the other mahallas by weight;
  * largest-remainder rounding, so the district still adds up exactly.
Districts the audit already computed are copied unchanged.

Inputs: mahalla_age_3_5_models.csv (Stage 13.4), web/passport (built by prepare_passports.py),
web/mahalla-history.b64. Output: mahalla_age_3_5_models_repaired.csv with a `repaired` column
(blank, worldpop, ghsl or worldpop+ghsl). Run from the repository root.
"""
import base64
import csv
import gzip
import json
import math
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
meta = json.loads(Path('web/passport/meta.json').read_text())
gi = [x['key'] for x in meta['indicators']].index('ghsl_population_2025')
history = json.loads(gzip.decompress(base64.b64decode(Path('web/mahalla-history.b64').read_text())))
district, ghsl = {}, {}
for f in Path('web/passport/d').glob('*.json'):
    d = json.loads(f.read_text())
    for mid, r in d['mahallas'].items():
        district[mid] = d['code']
        ghsl[mid] = r[1][gi]
worldpop = {mid: (s[2025 - 2015] if s else None) for mid, s in history.items()}

with open(HERE / 'mahalla_age_3_5_models.csv', encoding='utf-8') as f:
    rows = list(csv.DictReader(f))
by_district = defaultdict(list)
for r in rows:
    by_district[district[r['mahalla_id']]].append(r)


def allocate(total, weights):
    """Largest-remainder rounding of total shared by weights (dict id -> weight > 0)."""
    s = sum(weights.values())
    raw = {k: total * w / s for k, w in weights.items()}
    out = {k: math.floor(v) for k, v in raw.items()}
    for k in sorted(raw, key=lambda k: raw[k] - out[k], reverse=True)[:total - sum(out.values())]:
        out[k] += 1
    return out


counts = defaultdict(int)
for code, group in by_district.items():
    total = sum(int(r['soato_2026']) for r in group)
    for col, source in (('worldpop_2025', worldpop), ('ghsl_2025', ghsl)):
        if all(r[col] != '' for r in group):
            continue
        assert all(r[col] == '' for r in group), (code, col)
        fixed = {r['mahalla_id']: int(r['soato_2026']) for r in group if not source.get(r['mahalla_id'])}
        weights = {r['mahalla_id']: source[r['mahalla_id']] for r in group if r['mahalla_id'] not in fixed}
        if not weights:
            continue
        shares = allocate(total - sum(fixed.values()), weights)
        for r in group:
            r[col] = fixed.get(r['mahalla_id'], shares.get(r['mahalla_id']))
            r['repaired'] = (r.get('repaired', '') + '+' if r.get('repaired') else '') + col.split('_')[0]
        assert sum(int(r[col]) for r in group) == total, (code, col)
        counts[col] += 1
        counts[col + '_fallback_mahallas'] += len(fixed)

with open(HERE / 'mahalla_age_3_5_models_repaired.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    w.writerow(['mahalla_id', 'soato_2026', 'worldpop_2025', 'ghsl_2025', 'repaired'])
    for r in sorted(rows, key=lambda r: int(r['mahalla_id'])):
        w.writerow([r['mahalla_id'], r['soato_2026'], r['worldpop_2025'], r['ghsl_2025'], r.get('repaired', '')])
print(dict(counts))
