"""Cross-check: Open Budget school projects in mahallas where the Giga register shows no school inside the boundary.

For each such mahalla the school number named in a project text (e.g. "15-сонли мактаб") is looked up among the Giga
points of its district (the live /assets/atlas/near/<district>.json file). Result per project:
  near      a school with that number lies within 3 km of the mahalla centre (probably in a neighbouring mahalla)
  far       a school with that number exists in the district file but farther away
  absent    no school with that number in the district file (possible register gap or wrong number/district)
  no_number the text names no school number
Run: python research/education_accessibility/school_register_check.py   (needs network access to the live site)
"""
import json, math, re, sys, urllib.request
from pathlib import Path
import pandas as pd

BASE = 'https://ochiq-mahalla.fly.dev/assets/atlas/near/'
EDU = Path('research/education_accessibility')
NUM = re.compile(r'(?<![\d.,])(\d{1,3})\s*[-‑–]?\s*(?:сонли|sonli|son\b|-?\s*умумий|umumiy|мактаб|maktab|ум\b|ДМТТ|IDUM|ИДУМ)', re.I)
NUM2 = re.compile(r'(?:мактаб|maktab|школ[аы])\w*\s*(?:№|N|no\.?)?\s*(\d{1,3})\b', re.I)

def km(a, b):
    r = 6371; p = math.pi / 180
    x = math.sin((b[0] - a[0]) * p / 2) ** 2 + math.cos(a[0] * p) * math.cos(b[0] * p) * math.sin((b[1] - a[1]) * p / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))

def number(text):
    text = text if isinstance(text, str) else ''
    m = NUM.search(text) or NUM2.search(text)
    return int(m.group(1)) if m else None

w = pd.read_csv('research/openbudget/published/winners.csv.gz', low_memory=False, dtype={'ob_quarter_id': str, 'district_id': str})
c = pd.read_csv('research/openbudget/openbudget_mahalla_crosswalk.csv', dtype=str)
si = pd.read_csv(EDU / 'schools_inside.csv', dtype=str); si['n'] = si.schools_inside.astype(float)
c = c[c.confidence.isin(['high', 'medium']) & c.ob_quarter_id.notna() & c.om_mahalla_ids.notna()].drop_duplicates(['ob_district_id', 'ob_quarter_id'])
sch = w[w.category.str.startswith('Умумтаълим мактаб', na=False)]
m = sch.merge(c[['ob_district_id', 'ob_quarter_id', 'om_mahalla_ids', 'om_district_code']], left_on=['district_id', 'ob_quarter_id'], right_on=['ob_district_id', 'ob_quarter_id'])
m['mid'] = m.om_mahalla_ids.str.split(r'[;,|\s]+'); m = m.explode('mid').merge(si[['mahalla_id', 'n']], left_on='mid', right_on='mahalla_id')
z = m[m.n == 0].copy(); z['num'] = z.description.map(number)
cache = {}
def near(code):
    if code not in cache:
        try: cache[code] = json.load(urllib.request.urlopen(BASE + code + '.json', timeout=30))
        except Exception: cache[code] = None
    return cache[code]
rows = []
for r in z.itertuples():
    d = near(r.om_district_code); res, dist = 'no_data', None
    if d and r.mid in d['m']:
        ctr = d['m'][r.mid]['c']
        if pd.isna(r.num): res = 'no_number'
        else:
            ds = [km(ctr, p[:2]) for p in d['pts'] if p[2] == 's' and p[3] == int(r.num)]
            if not ds: res = 'absent'
            else:
                dist = round(min(ds), 1); res = 'near' if dist <= 3 else 'far'
    rows.append((r.mid, r.om_district_code, r.official_id, r.year, r.num, res, dist, str(r.description)[:100]))
out = pd.DataFrame(rows, columns=['mahalla_id', 'district_code', 'official_id', 'year', 'school_number', 'result', 'km_to_numbered_school', 'text'])
out.to_csv(EDU / 'school_register_check.csv', index=False)
print(out.result.value_counts().to_string()); print('mahallas with an absent case:', out[out.result == 'absent'].mahalla_id.nunique())
