"""Historical nominal awards, restricted to validated districts and explicit descriptions."""
import json
import re
from pathlib import Path

ROOT = Path('web/atlas/budget')
RULES = {
    'roads': ('walk', r'piyoda|пиёда|пиеда|тротуар|trotuar|тротуaр|йўлакча|йулакча|yolakcha|пешеход'),
    'water': ('water', r'ichimlik|ичимлик|питьев|toza suv|тоза сув'),
    'lighting': ('light', r'chiroq|чироқ|чирок|ёрит|йорит|yorit|освещ|фонар|fonar'),
    'health': ('health', r'tamir|тамир|ремонт|rekonstr|реконстр|qurish|қуриш|строитель'),
    'landscaping': ('green', r'kokalam|кўкалам|daraxt|дарахт|ниҳол|nihol|озелен|сажен|kochat|кўчат'),
}
REPAIR = r'tamir|тамир|ремонт|rekonstr|реконстр'
EXPAND = r'(qoshimcha|қўшимча|кушимча|дополнительн).{0,50}(bino|бино|sinf|синф|oquv|ўқув|класс|корпус|блок)|пристрой|kengaytir|кенгайтир'


def classify(cat, description):
    s = re.sub(r"[‘’ʻʼ`'ъ]", '', ' '.join((description or '').lower().split()))
    if cat == 'schools':
        if re.search(EXPAND, s):
            return 'expand'
        if re.search(REPAIR, s):
            return 'repair'
    elif cat in RULES:
        key, pattern = RULES[cat]
        if re.search(pattern, s):
            return key


def build():
    coverage = json.loads((ROOT/'coverage.json').read_text())
    groups = {k: [] for k in ['repair', 'expand', 'walk', 'water', 'health', 'light', 'green']}
    seen = set()
    for code, info in sorted(coverage['districts'].items()):
        if info['scope'] != 'live':
            continue
        data = json.loads((ROOT/(code+'.json')).read_text())
        for projects in [*data['projects'].values(), data['unassigned']]:
            for p in projects:
                if p['id'] in seen:
                    raise ValueError('Duplicate award ' + p['id'])
                seen.add(p['id'])
                key = classify(p['cat'], p['text'])
                if key:
                    amount = p['grant'] if (p['grant'] or 0) > 0 else None
                    groups[key].append([code, p['y'], amount, p['id']])
    (ROOT.parent/'benchmarks.json').write_text(json.dumps(
        dict(groups=groups, reviewed=len(seen)), separators=(',', ':')))


if __name__ == '__main__':
    build()
