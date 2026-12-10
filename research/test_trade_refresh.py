"""Offline tests for research/trade_refresh.py (synthetic fixtures derived from a real SIAT download).

python3 research/test_trade_refresh.py DIR_WITH_sdmx_data_2360.json_AND_2361.json
Each scenario runs the shared refresh command against a temporary store; nothing touches research/siat/trade.
"""
import copy
import json
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import trade_refresh as tr  # noqa: E402

SRC = Path(sys.argv[1])
base = {i: json.loads((SRC / f'sdmx_data_{i}.json').read_text(), parse_float=str) for i in ('2360', '2361')}
ok = []


def check(name, cond, info=''):
    ok.append(bool(cond))
    print(('PASS ' if cond else 'FAIL ') + name, info)


def fixture(mod=None):
    d = Path(tempfile.mkdtemp())
    docs = copy.deepcopy(base)
    if mod:
        mod(docs)
    for i, doc in docs.items():
        if doc is not None:
            (d / f'sdmx_data_{i}.json').write_text(json.dumps(doc, ensure_ascii=False))
    return d


def run(store, src, *extra):
    return tr.run(['--store', str(store), '--source', str(src), *extra])


def obs(store):
    cur = json.loads((store / 'current.json').read_text())['release']
    return cur, tr.load_release(store, cur)[1]


store = Path(tempfile.mkdtemp())
shutil.copy('research/siat/trade/crosswalk.csv', store / 'crosswalk.csv')

# first publication, then an identical second run
check('first run publishes', run(store, fixture()) == 0)
r1, o1 = obs(store)
st = json.loads((store / 'status.json').read_text())
check('identical second run: no new release', run(store, fixture()) == 0 and obs(store)[0] == r1 and len(list((store / 'releases').iterdir())) == 1)
st2 = json.loads((store / 'status.json').read_text())
check('identical run advances last_success, not the reporting year', st2['last_success'] >= st['last_success'] and st2['latest'] == st['latest'] and st2['outcome'] == 'unchanged')


def add_year(docs, ids=('2360', '2361'), year='2026'):
    for i in ids:
        for r in docs[i][0]['data']:
            r[year] = r['2025']


# new year in exports only: valid partial year
check('exports for a new year before imports: published', run(store, fixture(lambda d: add_year(d, ('2360',)))) == 0)
r2, o2 = obs(store)
st = json.loads((store / 'status.json').read_text())
check('partial year: exports latest 2026, common year stays 2025', st['latest']['exp'] == '2026' and st['latest']['imp'] == '2025' and st['latest']['common'] == '2025', str(st['latest']))
check('partial year flagged as pending import', any('not yet published' in w for w in st['warnings']), str(st['warnings']))

# imports arrive
check('imports arrive: published', run(store, fixture(lambda d: add_year(d))) == 0)
st = json.loads((store / 'status.json').read_text())
check('common year advances to 2026', st['latest']['common'] == '2026')


# revision to an older year
def revise(d):
    add_year(d)
    for r in d['2360'][0]['data']:
        if r['Code'] == '1718236':
            r['2019'] = '50.1'


check('revision of an older year: published', run(store, fixture(revise)) == 0)
rel = json.loads((store / 'releases' / obs(store)[0] / 'release.json').read_text())
check('revision recorded with old and new values', rel['changes']['revised'] == [['exp', '1718236', '2019', '49.6', '50.1']], str(rel['changes']['revised']))

# formatting-only change (decimal comma, row order) is not a change
def fmt_only(d):
    revise(d)
    d['2361'][0]['data'].reverse()
    for r in d['2361'][0]['data']:
        if r['Code'] == '1700':
            r['2010'] = r['2010'].replace('.', ',')


before = obs(store)[0]
check('formatting/row order only: unchanged', run(store, fixture(fmt_only)) == 0 and obs(store)[0] == before)

# failed import request (table missing) is a failure; public data untouched; last_success kept
st_before = json.loads((store / 'status.json').read_text())
code = run(store, fixture(lambda d: d.__setitem__('2361', None)))
st = json.loads((store / 'status.json').read_text())
check('failed import request: exit 1', code == 1)
check('failed request keeps release and last_success', obs(store)[0] == before and st['last_success'] == st_before['last_success'] and st['outcome'] == 'failed')

# wrong unit: held for review
def unit(d):
    revise(d)
    for m in d['2361'][0]['metadata']:
        if m.get('name_en') == 'Unit of measurement':
            m.update(value_uz='ming AQSH dollari', value_en='thousand USD')


check('unit change is rejected (failed parse)', run(store, fixture(unit)) == 1 and obs(store)[0] == before)


# lost observations: held for review
def loss(d):
    revise(d)
    for r in d['2360'][0]['data']:
        r.pop('2026', None)
    d['2360'][0]['data'] = [r for r in d['2360'][0]['data'] if r['Code'] != '1718236']


check('loss of a year and a territory: held (20), nothing published', run(store, fixture(loss)) == 20 and obs(store)[0] == before)

# duplicate territory
def dup(d):
    revise(d)
    d['2360'][0]['data'].append(dict(d['2360'][0]['data'][-1]))


check('duplicate territory rejected', run(store, fixture(dup)) == 1 and obs(store)[0] == before)


# older source than published: held
def older(d):
    revise(d)
    d['2360'][0]['data'][0]['2011'] = '15021.4'
    for i in ('2360', '2361'):
        for m in d[i][0]['metadata']:
            if m.get('name_en') == 'Last modified date':
                m.update(value_en='2020-01-01')


check('older source cannot overwrite a newer release', run(store, fixture(older)) == 20 and obs(store)[0] == before)

# restore the previous release
prev = json.loads((store / 'releases' / before / 'release.json').read_text())['previous']
check('restore previous release', run(store, fixture(), '--restore', prev) == 0 and obs(store)[0] == prev)

# missing markers become missing, zero stays zero
check('missing marker and zero', tr.num_text('-') is None and tr.num_text('') is None and tr.num_text('0.0') == '0.0' and tr.num_text('12,5') == '12.5')
print(f'{sum(ok)}/{len(ok)} passed')
sys.exit(0 if all(ok) else 1)
