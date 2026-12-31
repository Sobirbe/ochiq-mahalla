import hashlib
"""Release checks executed in the same image that serves the application."""
import border
import csv
import gzip
import io
import json
from pathlib import Path
import os
import tempfile
os.environ['DATA_DIR'] = tempfile.mkdtemp()  # build-time checks never write to the real store
os.environ['ADMIN_TOKEN'] = ''
os.environ['SMOKE'] = '1'  # no background air-quality refresher during build checks
from app import app
from openpyxl import load_workbook

client = app.test_client()
app.config['KEEP_ALL_PAGES'] = True  # the retired pages' code is still checked; their addresses are checked at the end
for path in ['/', '/assets/style.css', '/assets/directory.js', '/assets/passport.js', '/assets/passport/meta.json']:
    assert client.get(path).status_code == 200, path
page = client.get('/').data
assert b'demoTools' not in page and b'ui.js' not in page and b'maplibre' not in page

# Passport data: 9,471 mahallas, 28 public indicators, seven experimental indicators withheld.
meta = client.get('/assets/passport/meta.json').json
assert meta['mahallas'] == 9471 and len(meta['indicators']) == 28 and len(meta['held']) == 7
assert not {i['key'] for i in meta['indicators']} & set(meta['held'])
assert [s['count'] for s in meta['signals'][:3]] == [914, 572, 221]
total = 0
for code in meta['districts']:
    rows = json.loads(Path('web/passport/d', code.replace('+', '_') + '.json').read_text())['mahallas']
    total += len(rows)
    for name, values, states, hist, *_ in rows.values():
        assert len(values) == len(states) == 28 and len(hist) == 3
        assert all((v is None) == (s != 0) for v, s in zip(values, states))
assert total == 9471

# Phase 5.4 walking access: modelled minutes to mapped facilities, gates enforced.
# Suppressed/unavailable values are null, never zero; a computed 0% share stays 0.
_wmeta = client.get('/assets/passport/walking/meta.json').json
assert _wmeta['mahallas'] == 9471 and len(_wmeta['districts']) == 205
assert [s['key'] for s in _wmeta['services']] == ['school', 'kindergarten', 'clinic', 'park']
assert _wmeta['method']['speed_kmh'] == 5 and 'OpenStreetMap' in _wmeta['attribution']
_wtotal = 0
_wpub = {svc: [0, 0] for svc in ('school', 'kindergarten', 'clinic', 'park')}
for _code in _wmeta['districts']:
    _rows = json.loads(Path('web/passport/walking/d', _code.replace('+', '_') + '.json').read_text())['mahallas']
    _wtotal += len(_rows)
    for _row in _rows.values():
        assert len(_row) == 5 and _row[0] in (0, 1)
        for _j, _svc in enumerate(('school', 'kindergarten', 'clinic', 'park'), start=1):
            _origin, _share, _routed, _ost, _sst, _fac = _row[_j]
            assert _ost in (0, 1, 4) and _sst in (0, 1, 2, 3, 4)
            assert (_origin is None) == (_ost != 0) and (_share is None) == (_sst != 0)
            if _origin is not None:
                assert 0 <= _origin
                _wpub[_svc][0] += 1
            if _share is not None:
                assert 0 <= _share <= 100 and _routed >= 80
                _wpub[_svc][1] += 1
            # kindergarten/clinic publish only where the district register gate passes
            if _svc in ('kindergarten', 'clinic') and _wmeta['districts'][_code][_svc]['register_gate'] != 'pass':
                assert _origin is None and _share is None and _ost == 1 and _sst == 1
assert _wtotal == 9471
for _svc, (_o, _s) in _wpub.items():
    assert _o == _wmeta['published'][_svc]['origin'] and _s == _wmeta['published'][_svc]['share']
    assert _o > 0 and _s > 0, _svc

# Downloads on real data. The site's downloads carry only what the site shows (site_scope.py), with headers in
# the page language; ?scope=research keeps the full research export for the district-level project.
import site_scope
for fmt in ['csv', 'xlsx', 'geojson']:
    r = client.get(f'/download/{fmt}?district=1726262&lang=en')
    assert r.status_code == 200 and 'attachment' in r.headers['Content-Disposition'], fmt
    if fmt == 'csv':
        rows = list(csv.reader(io.StringIO(r.data.decode('utf-8-sig'))))
        assert len(rows) > 10 and rows[0][:2] == ['Mahalla ID', 'Mahalla'] and len(rows[0]) == len(site_scope.COLUMNS)
        assert not any(w in ','.join(rows[0]).lower() for w in ('signal', 'dust', 'vegetation', 'temperature', 'unemployment', 'ghsl'))
    elif fmt == 'xlsx':
        book = load_workbook(io.BytesIO(r.data), read_only=True)
        assert book.sheetnames == ['mahallalar', 'notes']
    else:
        features = json.loads(r.data)['features']
        assert features and all('ghsl_population_2025__status' in f['properties'] for f in features)
uz = list(csv.reader(io.StringIO(client.get('/download/csv?district=1726262').data.decode('utf-8-sig'))))[0]
assert uz[1] == 'Mahalla' and any('böyiça' in x or 'ğolib' in x for x in uz), uz  # 2026 Latin alphabet
research = list(csv.reader(io.StringIO(client.get('/download/csv?district=1726262&scope=research').data.decode('utf-8-sig'))))
assert research[0][:2] == ['mahalla_id', 'mahalla'] and 'signal_compound' in research[0]
assert load_workbook(io.BytesIO(client.get('/download/xlsx?district=1726262&scope=research').data), read_only=True).sheetnames == ['passports', 'indicators']
pdf = client.get('/download/pdf?district=1718236&mahalla=52').data
assert pdf.startswith(b'%PDF-') and b'%%EOF' in pdf
assert client.get('/download/csv?district=nowhere').status_code == 400
assert client.get('/download/geojson?district=all').status_code == 400
assert client.get('/download/csv?district=1726262').headers['Cache-Control'] == 'private, no-store'

# Seekable research rows match the original Stage 8 archive.
from zipfile import ZipFile
with ZipFile('web/stage8.zip') as z:
    first = next(csv.DictReader(io.TextIOWrapper(z.open('stage8_mahalla_context.csv'), encoding='utf-8-sig')))
assert client.get('/research/' + first['mahalla_id']).json == first
assert client.get('/research/0').status_code == 404

# Static assets: revalidatable caching, gzip copies when present, no path escape.
plain = client.get('/assets/directory.js', headers={'Accept-Encoding': 'identity'})
assert plain.headers['Cache-Control'] == 'public, no-cache' and 'Content-Encoding' not in plain.headers
assert client.get('/assets/directory.js', headers={'If-None-Match': plain.headers['ETag']}).status_code == 304
packed = client.get('/assets/directory.js', headers={'Accept-Encoding': 'gzip'})
if packed.headers.get('Content-Encoding') == 'gzip':
    assert gzip.decompress(packed.data) == plain.data
assert client.get('/assets/../app.py').status_code == 404
assert client.get('/healthz').json == {'status': 'ok', 'mahallas': 9471}
# Facilities outside Uzbekistan never appear as nearby ones (Saryagash is across the border from Gultepa).
assert not border.inside(41.45915, 69.20637) and border.inside(41.446461, 69.218458)
_near = json.loads(Path('web/atlas/near/1727265.json').read_text())
assert all(border.inside(p[0], p[1]) for p in _near['pts'] if p[2] in ('h', 'k'))
# Stand-alone passport pages, Stage 12.4 comparisons and QR codes.
page = client.get('/mahalla/52')
assert page.status_code == 200 and b'data-mahalla="52"' in page.data and 'Urgut'.encode() in page.data
assert client.get('/mahalla/0').status_code == 404
d52 = json.loads(Path('web/passport/d/1718236.json').read_text())
row = d52['mahallas']['52']
assert len(row[8]) == 28 and len(row[9]) == 5 and len(row[10]) == 5 and len(row[11]) == 21 and len(row[12]) == 7 and len(row[13]) == 10 and d52['dist']
assert client.get('/qr?path=/mahalla/52').mimetype == 'image/svg+xml'
assert client.get('/qr?path=https://example.com').status_code == 400
# National map explorer.
assert client.get('/xarita').status_code == 200 and b'atlas.js' in client.get('/xarita').data
atlas_shapes = json.loads(Path('web/atlas/shapes.json').read_text())
atlas_values = json.loads(Path('web/atlas/values.json').read_text())
assert atlas_shapes['ids'] == atlas_values['ids'] and len(atlas_values['ids']) == 9471
# Every detailed polygon must round-trip with its original index.
def check_map_cache():
    import re
    page = Path('web/atlas.html').read_text()
    match = re.search(r'id="atlas-start".*?/cached/([a-f0-9]{24})\.json" data-wp="([a-f0-9]{24})"', page)
    assert match, 'missing atlas preload'
    def read(key):
        raw = Path('web/atlas/cached', key + '.json').read_bytes()
        assert hashlib.sha256(raw).hexdigest()[:24] == key
        return json.loads(raw)
    boot, wp = match.groups()
    _, core, low, _, parts = read(boot)
    assert core['ids'] == low['ids'] == atlas_shapes['ids']
    assert read(wp) == json.loads(Path('web/atlas/l/wp.json').read_text())
    assert len(parts) == len(set(core['dist']))
    seen = set()
    for west, south, east, north, key in parts:
        assert west <= east and south <= north
        for idx, geometry in read(key):
            assert idx not in seen and geometry == atlas_shapes['g'][idx]
            seen.add(idx)
    assert len(seen) == len(core['ids'])
    assert 'immutable' in client.get('/assets/atlas/cached/'+boot+'.json').headers['Cache-Control']


if Path('web/atlas/cached').exists():
    check_map_cache()

assert all(len(col) == 9471 for col in atlas_values['ind'] + atlas_values['wp'] + atlas_values['svc'])
print('Passports, early-warning signals, real-data downloads, research rows and static assets passed.')

# Side-by-side comparison and early-warning pages (the old compare.html address forwards).
for path, page in (('/taqqoslash?lang=en&ids=52', b'data-page="compare"'),):
    response = client.get(path)
    assert response.status_code == 200 and page in response.data and b'insight.js' in response.data
assert b'/taqqoslash' in client.get('/assets/compare.html').data
# Environmental pages left the mahalla site (Dec 2026): old addresses forward to the home page.
for path in ('/ogohlantirish', '/muhit'):
    assert client.get(path).status_code == 301, path
assert b'data-page="home"' in client.get('/').data
# The retired directory page forwards old shared links to the passport, district or region they pointed at.
old_link = client.get('/malumotlar?view=1&region=0&district=1703202&mahalla=306001&lang=en')
assert old_link.status_code == 301 and old_link.headers['Location'].endswith('/mahalla/306001?lang=en'), old_link.headers.get('Location')
assert client.get('/?view=1&region=0&district=1703202').headers['Location'].endswith('/tuman/1703202')
assert client.get('/malumotlar').headers['Location'].endswith('/mahalla')
# One shared menu (nav.js) on every page shell.
for path in ('/', '/xarita', '/mahalla', '/mahalla/306001', '/tuman'):
    assert b'/assets/nav.js' in client.get(path).data, path
for path in ('/', '/mahalla/306001', '/tuman/1718236', '/hudud/samarqand'):
    assert b'/assets/growth.js' in client.get(path).data, path
assert b'/taqqoslash' in client.get('/assets/mahalla.js').data
ids = client.get('/assets/passport/ids.json').json
assert len(ids) == 9471 and ids['52'] == '1718236'
names = json.loads(Path('web/atlas/names.json').read_text())
assert len(names) == 9471 and ['52', 'Yangi Vagʻashti', '1718236'] in names
for path, page in (('/bogchalar', b'data-page="kids"'), ('/metodologiya', b'data-page="method"')):
    response = client.get(path)
    assert response.status_code == 200 and page in response.data and b'glossary.js' in response.data
kids = json.loads(Path('web/atlas/kids.json').read_text())
assert 2_000_000 < kids['total'] < 3_500_000 and kids['age'] == '3-5'  # 2,693,074 for 2026 (SIAT 2838) and len(kids['rows']) == 9471 and len(kids['regions']) == 14
assert abs(sum(r[0] for r in kids['rows'] if r[0] is not None) - kids['total']) < 6000
assert b'kg_children' in client.get('/assets/glossary.js').data
for path in ('/', '/xarita', '/mahalla/52', '/bogchalar'):
    assert b'og:image' in client.get(path).data, path
pdf = client.get('/download/pdf?district=1718236&mahalla=52&lang=ru')
assert pdf.status_code == 200 and pdf.data[:4] == b'%PDF' and len(pdf.data) < 700_000  # two map images (street map, satellite) as JPEG
assert client.get('/assets/og.png').status_code == 200
overlaps = json.loads(Path('web/atlas/overlaps.json').read_text())
assert len(overlaps) == 993 and any(o[0] == '802004' for o in overlaps['1809029'])
core = json.loads(Path('web/atlas/core.json').read_text())
lo = json.loads(Path('web/atlas/shapes_lo.json').read_text())
assert core['ids'] == lo['ids'] == atlas_values['ids']
assert json.loads(Path('web/atlas/l/ind_ghsl_population_2025.json').read_text()) == atlas_values['ind'][0]
assert len(list(Path('web/atlas/l').glob('*.json'))) == 49  # 2 district screens + 37 layers + 5 routing-check states + 2 school-route layers + health map + 2 air-quality layers
# District profiles: official SIAT series for every district, plus the index page.
districts = json.loads(Path('web/atlas/districts.json').read_text())
assert set(districts['districts']) == set(meta['districts']) and len(districts['regions']) == 14
assert 38_000_000 < districts['national'][0][districts['years'].index(2026)] < 40_000_000  # official 2026 (39,023,600 in Dec 2026; SIAT may revise)
assert districts['years'][0] == 2010 and districts['years'][-1] >= 2026
_bc = json.loads(Path('web/atlas/budget/coverage.json').read_text())
for _code, _c in _bc['districts'].items():
    if _c['scope'] == 'held':  # collected but not checked: listed without any figures
        assert not Path(f'web/atlas/budget/{_code}.json').exists(); continue
    assert _c['scope'] in ('pilot', 'live') and 0 <= _c['details'] <= _c['winners']
    assert len(__import__('gzip').compress(Path(f'web/atlas/budget/{_code}.json').read_bytes())) <= 250_000, _code  # loaded per district, compressed
    _bd = json.loads(Path(f'web/atlas/budget/{_code}.json').read_text())
    for _rows in [*_bd['projects'].values(), _bd['unassigned']]:
        for _project in _rows:
            if _project['paid'] is not None:
                assert 0 < _project['paid'] <= _project['grant']
                assert abs(_project['paid'] - _project['payments']) < .01
                assert not _project.get('payment_review')
    _n = sum(len(v) for v in _bd['projects'].values()) + len(_bd['unassigned'])
    assert _n == _c['winners'] and all(p['grant'] is None or p['grant'] >= 0 for v in _bd['projects'].values() for p in v)  # nothing dropped or invented
    assert all(_bd['link'][m]['m'] in ('verified_name', 'manually_verified', 'located') for m in _bd['projects'])  # money only on verified matches
_fr = json.loads(Path('web/atlas/freshness.json').read_text())
assert set(_fr) == {'siat', 'count', 'trade', 'air', 'access'} and _fr['siat']['last_year'] == districts['years'][-1]
# Years are stamped into the scripts at build (prepare_years.py): no token may be left.
assert not [p.name for p in Path('web').glob('*.js') if '{{' in p.read_text(encoding='utf-8')]
assert sum(d['m']['n'] for d in districts['districts'].values()) == 9471
count = json.loads(Path('web/atlas/mahalla_count.json').read_text())
assert count['national'] > 8000 and count['district_sum'] <= count['national'] * 1.02 and len(count['regions']) == 14
assert sum(d['m']['official'] for d in districts['districts'].values()) <= count['district_sum']
assert sum(d['m']['ogir'] for d in districts['districts'].values()) == 37
assert len(json.loads(Path('web/atlas/official_flags.json').read_text())['ogir_districts']) == 37
assert client.get('/assets/atlas/mahalla_count.json').status_code == 200
mergers = json.loads(Path('web/atlas/mergers.json').read_text())
assert len(mergers['ids']) >= 200 and all(v[1] in mergers['sources'] for v in mergers['ids'].values())
assert sum(len(d['m']['merged']) for d in districts['districts'].values()) == len(mergers['ids'])
# Merged mahallas drawn as one (research/mergers/unions.py): parts are abolished mahallas, people add up exactly.
_un = json.loads(Path('web/atlas/unions.json').read_text())['unions']
_meta = json.loads(Path('web/passport/meta.json').read_text())
_pi = next(i for i, x in enumerate(_meta['indicators']) if x['key'] == 'ghsl_population_2025')
assert len(_un) >= 200 and len(Path('web/atlas/unions.json').read_bytes()) < 300_000
for _k, _u in _un.items():
    assert _k not in mergers['ids'] and all(f in mergers['ids'] for f in _u['from']) and len(_u['v']) == len(_meta['indicators'])
for _code in {x[2] for x in json.loads(Path('web/atlas/names.json').read_text())}:
    _uf = Path(f"web/boundaries/u/{_code.replace('+', '_')}.json")
    if not _uf.exists():
        continue
    _pp = json.loads(Path(f"web/passport/d/{_code.replace('+', '_')}.json").read_text())['mahallas']
    for _f in json.loads(_uf.read_text())['features']:
        _u = _un[_f['properties']['id']]
        _parts = [_pp[m][1][_pi] for m in [_f['properties']['id']] + _u['from']]
        assert (_u['v'][_pi] is None) if None in _parts else abs(sum(_parts) - _u['v'][_pi]) < 0.01, _f['properties']['id']
for path in ('/tuman', '/tuman/1718236', '/tuman/1714401+1714212', '/haqida'):
    response = client.get(path)
    assert response.status_code == 200 and b'og:image' in response.data and b'insight.js' in response.data, path
for lang in ('uz', 'ru', 'en'):
    dpdf = client.get(f'/download/pdf?district=1714401%2B1714212&lang={lang}')
    assert dpdf.status_code == 200 and dpdf.data[:4] == b'%PDF' and len(dpdf.data) < 300_000, lang
assert b'Urgut' in client.get('/tuman/1718236').data and client.get('/tuman/9999999').status_code == 404
# Contact form and admin page.
assert client.post('/api/contact', json={'name': 'Test', 'email': 'a@b.c', 'message': 'hi', 'topic': 'other'}).status_code == 200
assert client.post('/api/contact', json={'name': '', 'email': 'x', 'message': ''}).status_code == 400
assert client.get('/admin').status_code == 404 and client.get('/admin?token=x').status_code == 404
# Design principles: performance budgets (compressed sizes) and open access.
gz = lambda p: Path(p + '.gz').stat().st_size if Path(p + '.gz').exists() else Path(p).stat().st_size
budget = {'web/atlas/shapes_lo.json': 450_000, 'web/atlas/core.json': 120_000, 'web/atlas/names.json': 90_000,
          'web/insight.js': 70_000, 'web/tools.js': 30_000, 'web/pilot.js': 40_000, 'web/atlas/health_check.json': 130_000, 'web/guide.js': 20_000, 'web/growth.js': 8_000, 'web/atlas.js': 40_000, 'web/mahalla.js': 43_000, 'web/glossary.js': 40_000, 'web/glyphs.js': 3_000, 'web/explore.js': 6_000, 'web/atlas/outlines.json': 100_000, 'web/trade.js': 8_000, 'web/features.js': 9_500, 'web/budget.js': 9_000, 'web/atlas/trade.json': 60_000}
for path, limit in budget.items():
    assert gz(path) <= limit, (path, gz(path), limit)
assert max(gz(str(p)) for p in Path('web/atlas/near').glob('*.json')) <= 40_000  # one district's nearby facilities
lite = max(gz(str(p)) for p in Path('web/boundaries/lo').glob('1*.json'))
assert lite <= 200_000, ('lite boundary', lite)
assert all(Path('web/fonts').glob('*.woff2')) and len(list(Path('web/fonts').glob('*.woff2'))) >= 16
for html in ('web/insight.html', 'web/mahalla.html', 'web/atlas.html'):
    assert 'fonts.googleapis' not in Path(html).read_text(), html
robots = client.get('/robots.txt').data.decode()
assert 'Sitemap:' in robots and 'Disallow: /admin' in robots
sm = client.get('/sitemap.xml').data.decode()
assert sm.count('<loc>') >= 9471 + 2 and '/mahalla/52<' in sm
assert 'noindex' not in client.get('/xarita').headers.get('X-Robots-Tag', '')
assert client.get('/admin').headers.get('X-Robots-Tag') == 'noindex'
q = client.get('/qr?path=/mahalla/52', headers={'Accept-Encoding': 'gzip'})
assert q.headers.get('Content-Encoding') == 'gzip' and len(q.data) < 15_000 and 'max-age' in q.headers['Cache-Control']
print('Comparative page and data endpoints passed.')

# Region and national PDFs (pdf_region.py).
for q in ('region=samarqand&lang=en', 'region=uz&lang=ru', 'region=toshkent_city&lang=uz'):
    r = client.get('/download/pdf?' + q)
    assert r.status_code == 200 and r.data[:4] == b'%PDF' and len(r.data) > 30000, q
assert client.get('/download/pdf?region=xx').status_code == 400
assert client.get('/hudud').status_code == 200 and client.get('/hudud/samarqand').status_code == 200 and client.get('/hudud/xx').status_code == 404
print('Region and national pages and PDFs passed.')

# Open-data catalogue (/yuklash, /api/datasets, /download/dataset/<name>.csv).
cat = client.get('/api/datasets').get_json()
assert cat['licence'] == 'CC BY 4.0' and len(cat['datasets']) == 9
for d in cat['datasets']:
    r = client.get(d['url'])
    assert r.status_code == 200 and hashlib.sha256(r.data).hexdigest() == d['sha256'] and d['rows'] > 0, d['name']
pop = {x['name']: x for x in cat['datasets']}
assert pop['mahalla_population']['rows'] == 9471 and pop['children_3_5']['rows'] == 9471 and pop['school_access']['rows'] == 9471
assert client.get('/download/dataset/nope.csv').status_code == 404 and client.get('/yuklash').status_code == 200
print('Open-data catalogue passed.')

# What's new and health facility map gaps.
news = json.loads(Path('web/changelog.json').read_text())
assert news and all(len(e['title']) == 3 and len(e['text']) == 3 and e['date'] for e in news)
assert client.get('/yangiliklar').status_code == 200 and b'data-page="healthmap"' in client.get('/tibbiyot?tab=official').data
# Healthcare is one page: earlier addresses redirect to its tabs and keep their parameters.
_r = client.get('/tibbiyot-xaritasi?region=03&lang=ru')
assert _r.status_code == 301 and _r.headers['Location'].startswith('/tibbiyot?') and 'tab=official' in _r.headers['Location'] and 'region=03' in _r.headers['Location']
assert 'tab=check' in client.get('/tibbiyot-tekshiruv').headers['Location']
assert b'data-page="care"' in client.get('/tibbiyot').data and b'data-page="care"' in client.get('/tibbiyot?tab=bogus').data
assert b'?tab=official' in client.get('/tibbiyot?tab=official').data  # canonical keeps the tab
print('News and health-map pages passed.')

# Uzbek scripts (uzscript.py mirrors web/uzscript.js): 2026 Latin (Law OʻRQ-1184) and Cyrillic.
import uzscript
assert uzscript.convert('Oʻzbekiston boʻyicha Toshkent shahri, choyxona', 'uz') == 'Özbekiston böyiça Toşkent şahri, çoyxona'
assert uzscript.convert('Ma’lumotlar, yo‘l, 8-dekabr, Yevropa, BMT, GHSL', 'uzc') == 'Маълумотлар, йўл, 8-декабрь, Европа, БМТ, GHSL'
assert uzscript.convert('Ochiq Mahalla · Mahalla pasporti', 'uzc') == 'Ochiq Mahalla · Маҳалла паспорти'
for lang in ('uz', 'uzc'):
    r = client.get(f'/download/pdf?district=1718236&mahalla=52&lang={lang}')
    assert r.status_code == 200 and r.data[:4] == b'%PDF', lang
print('Uzbek scripts passed.')

# Schools page and passport tab data.
sch = json.loads(Path('web/atlas/schools.json').read_text())
assert len(sch['pts']) == 10438 and len(sch['regions']) == 14 and sch['national']['mahallas'] == 9471
assert client.get('/maktablar').status_code == 200
print('Schools page passed.')

# Shortlist for field visits: page shell, data and a district-level sanity check.
assert client.get('/saralash').status_code == 200 and b'data-page="shortlist"' in client.get('/saralash').data
_sl = json.loads(Path('web/atlas/shortlist.json').read_text())
assert len(_sl['rows']) == 9471 and 7500 < sum(r[9] == 2 for r in _sl['rows']) <= 9471  # 8,492 in Dec 2026; refreshed monthly
assert all(r[6] is None or 0 <= r[6] <= 100 for r in _sl['rows'])
print('shortlist ok')
assert client.get('/loyiham').status_code == 200 and b'data-page="project"' in client.get('/loyiham').data
print('project page ok')
for _p, _pg in (('/hamkorlik', 'pilot'), ('/tibbiyot?tab=check', 'healthcheck')):
    assert client.get(_p).status_code == 200 and f'data-page="{_pg}"'.encode() in client.get(_p).data, _p
_hc = json.loads(Path('web/atlas/health_check.json').read_text())
assert len(_hc['rows']) == sum(border.inside(p[0], p[1]) for p in json.loads(Path('web/health-points.json').read_text())) and len(_hc['coverage']) == 205
assert sum(1 for r in _hc['rows'] if r[8]) > 3000
print('pilot pages ok')
_air = json.loads(Path('web/atlas/l/air_pm25.json').read_text()); _core = json.loads(Path('web/atlas/core.json').read_text())
assert len(_air) == len(_core['ids']) and sum(x is not None for x in _air) > 9000 and all(x is None or 0 < x < 300 for x in _air)
_aj = json.loads(Path('web/atlas/air.json').read_text()); assert _aj['who'] == 5 and len(_aj['years']) >= 5
print('air quality ok')
import app as _appmod
_calls = []
def _fake(points):
    _calls.append(len(points)); return [dict(time='2026-12-10T10:00', pm25=41.2, pm10=60.0, day_max=55.0, day_mean=44.0) for _ in points]
_orig, _appmod._air_fetch = _appmod._air_fetch, _fake
_appmod.AIR_CACHE.clear()
_r = client.get('/api/air-now?regions=1'); _j = _r.get_json()
assert _r.status_code == 200 and len(_j['places']) == 14 and _j['places'][0]['key'] and _j['places'][0]['pm25'] == 41.2
client.get('/api/air-now?regions=1'); assert _calls == [14], _calls  # cached
assert client.get('/api/air-now?lat=41.31&lon=69.28').get_json()['places'][0]['pm25'] == 41.2
assert client.get('/api/air-now?lat=10&lon=10').status_code == 400
def _down(points): raise OSError('offline')
_appmod._air_fetch = _down; _appmod.AIR_CACHE.clear(); _appmod.AIR_FAIL.clear()
assert client.get('/api/air-now?lat=40.1&lon=65.3').status_code == 503
_appmod._air_fetch = _orig; _appmod.AIR_CACHE.clear(); _appmod.AIR_FAIL.clear()
print('air now ok')
_tr = json.loads(Path('web/atlas/trade.json').read_text())
assert _tr['years'][0] == 2010 and len(_tr['regions']) == 14 and len(_tr['districts']) == len(json.loads(Path('web/passport/meta.json').read_text())['districts'])
for _u in list(_tr['districts'].values()) + list(_tr['regions'].values()):
    for _k in range(len(_tr['years'])):
        _e, _i, _t, _b = (_u['v'][j][_k] for j in range(4))
        assert (_t is None) == (_e is None or _i is None) and (_t is None or abs(_t - (_e + _i)) < 1e-6 and abs(_b - (_e - _i)) < 1e-6)
assert client.get('/tuman/1718236').status_code == 200 and client.get('/assets/trade.js').status_code == 200
print('foreign trade ok')
assert client.get('/imkoniyatlar').status_code == 200 and b'data-page="features"' in client.get('/imkoniyatlar').data
print('features page ok')
assert client.get('/qollanma').status_code == 200 and b'data-page="guide"' in client.get('/qollanma').data
print('guide page ok')
_c = json.loads(Path('web/atlas/centres.json').read_text())
assert len(_c['r']) == 14 and len(_c['d']) >= 200
print('growth map centres ok')

# Nationwide quality checks must agree with the generated passport and budget data.
assert client.get('/sifat').status_code == 200
quality = json.loads(Path('web/atlas/quality.json').read_text())
assert quality["total"]["n"] == len(json.loads(Path('web/passport/ids.json').read_text()))
assert quality["total"]["overlap"] == len(json.loads(Path('web/atlas/overlaps.json').read_text()))
assert quality["total"]["matched"] + quality["total"]["unmatched"] == sum(
    v["winners"] for v in _bc["districts"].values() if v["scope"] != "held")
from prepare_budget import unique_winners
example = {"official_id": "001", "amount": 10}
assert unique_winners([example, dict(example)]) == [example]
try:
    unique_winners([example, dict(example, amount=20)])
except ValueError:
    pass
else:
    raise AssertionError("Conflicting awards must never be silently merged")
if 'known_grants' in _bc:
    _awards = client.get('/assets/atlas/awards.json').get_json()
    assert _awards['amount'] == quality['total']['assigned']
    assert _awards['linked'] == quality['total']['matched']
    assert _awards['pending'] == quality['total']['unmatched']
print("National quality and budget reconciliation ok")

# Research records are unique OSM objects. Legacy names must stay filterable.
assert b'data-page="care"' in client.get('/tibbiyot').data
_care = client.get('/api/healthcare').get_json()
_sites = _care['sites']
assert len(_sites) == len({s[0] for s in _sites}) > 2000
assert all(37 <= s[3] <= 46 and 55 <= s[4] <= 74 for s in _sites)
assert any(s[2] == 'QVP' for s in _sites)
assert sum(d[2] for d in _care['stats'].values()) == 9471
assert all(0 <= a <= b <= c <= 100 and 80 <= r <= 100 for a,b,c,r in _care['access'].values())
print('Healthcare snapshot passed.')

assert b'data-page="investment"' in client.get('/investitsiya').data
_inv = client.get('/assets/atlas/investment.json').get_json()['rows']
assert len(_inv) == len(set(x[0] for x in _inv)) == 9471
assert sum(x[8][2] or 0 for x in _inv) == quality['total']['assigned']
assert sum(x[8][0] for x in _inv) == quality['total']['matched']
for x in _inv:
    if x[12]:
        assert not x[6] and not x[7]
    for route in x[6:8]:
        if route:
            assert 0 <= route[0] <= route[1] <= 100
    for count, known, amount in x[8:11]:
        assert count >= known >= 0 and (amount is None) == (known == 0)
print('Investment coverage and award totals passed')

from unittest.mock import patch
import app as _weather_module
assert client.get('/api/weather?lat=0&lon=0').status_code == 400
assert client.get('/assets/weather.js').status_code == 200
with patch.object(_weather_module, '_weather', return_value=dict(temperature=0, feels=-2, code=3, time='2026-12-12T20:00')):
    assert client.get('/api/weather?lat=37.93&lon=67.69').get_json()['temperature'] == 0
with patch.object(_weather_module, '_weather', side_effect=TimeoutError):
    assert client.get('/api/weather?lat=37.93&lon=67.69').status_code == 503
print('Weather passed')

living = client.get('/assets/atlas/living.json').get_json()
assert len(living['rows']) == len({r[0] for r in living['rows']}) >= 9000
for r in living['rows']:
    assert len(r[3]) == 10 and (not r[5] or not r[6])
    assert len(living['refs'][r[2]]) == 10
    if 3 in r[6]:
        assert r[4] == 0 and r[3][9] < living['refs'][r[2]][9][1]
for key, rule in [('heat_green', 0), ('growth_walk', 2)]:
    values = client.get('/assets/atlas/l/' + key + '.json').get_json()
    ids = client.get('/assets/atlas/core.json').get_json()['ids']
    assert set(values) == {None, 0, 100} and len(ids) == len(values)
    assert {i for i, v in zip(ids, values) if v == 100} == {r[0] for r in living['rows'] if rule in r[6]}

assert b'data-page="simulator"' in client.get('/joy').data
grid = client.get('/assets/grid/meta.json').get_json()
assert 37e6 < grid['total'] < 38e6
assert all((Path('web/grid')/(k+'.bin')).stat().st_size == 28800 for k in grid['tiles'])
assert client.get('/assets/grid/58_38.bin').status_code == 200

# The passport and simulator share the same outpatient categories.
clinic_points = client.get('/assets/atlas/outpatient.json').get_json()
clinic_ids = {r[3] for r in clinic_points}
assert clinic_ids == {s[0] for s in _sites if s[5] and s[2] in
                      ('outpatient','clinic','OP','OShP','MTP','MKTP','QOP','FAP')}
overview_ids = set()
for file in Path('web/atlas/living').glob('*.json'):
    district = json.loads(file.read_text())
    code = district['rows'][0][2]
    records = Path('web/atlas/budget') / (code+'.json')
    links = json.loads(records.read_text())['link'] if records.exists() else {}
    for row in district['rows']:
        mid = row[0]
        site, award = district['overview'][mid]
        assert mid not in overview_ids
        overview_ids.add(mid)
        assert not site or (site[0] in clinic_ids and site[1] >= 0 and not row[5])
        if links.get(mid, {}).get('m') not in ('verified_name','manually_verified','located'):
            assert award is None and row[4] is None and 3 not in row[6]
assert overview_ids == set(ids)
print('Profile summaries, outpatient categories and unresolved awards passed')

geo = _care['geography']
assert geo['polygons'] == len(ids) and sum(geo['counts'].values()) == len(_sites)
for point in _sites:
    issue = geo['issues'].get(point[0])
    if not point[5]:
        assert issue and issue['state'] in ('outside','multiple','flagged','review')
    if issue and issue['state']=='merged':
        assert len(issue['candidates']) == 1 and issue['url'] and point[5]
print('Facility geography checks passed')

from research.openbudget.validate_release import index
_probe = dict(official_id='test-id', granted_amount_uzs='4200')
assert len(index([_probe, _probe], 'winners')) == 1
for amount in ('4300', '-1', 'NaN', 'Infinity'):
    try:
        index([_probe, dict(_probe, granted_amount_uzs=amount)], 'winners')
    except ValueError:
        pass
    else:
        raise AssertionError('Unsafe award accepted')
if quality.get('checks'):
    checks = quality['checks']
    assert checks['winners'] == quality['total']['matched'] + quality['total']['unmatched']
    assert checks['awards'] == _awards['date'] <= checks['collected']
    assert checks['details'] <= checks['collected']
    assert 0 <= checks['projects'] <= checks['winners']
print('Open Budget release checks passed')

# Only compare cover at equal spatial sampling. Keep gaps in the annual series.
from statistics import median
scales = dict(zip(core['ids'],core['scale'],strict=True))
for f in Path('web/atlas/living').glob('*.json'):
    local = json.loads(f.read_text())
    assert local['years'] == list(range(2021,2026))
    samples = local['series']
    for mid,(step,hot,green,pair) in samples.items():
        assert len(pair)==4
        assert step == scales[mid] and step in (20,100)
        assert len(hot)==len(green)==len(local['years'])
        assert all(x is None or -1<=x<=1 for x in green)
    for step in set(a[0] for a in samples.values()):
        code = local['rows'][0][2]
        for j in (1,3):
            values = [r[3][j] for r in local['rows'] if not r[5] and scales[r[0]]==step and r[3][j] is not None]
            ref = local['refs'][f'{code}/{step}'][j]
            assert ref[0]==len(values) and ref[2]==(median(values) if len(values)>=10 else None)
print('Annual records and sampling scale checks passed')
for name,j in [('green_periods',3),('built_periods',5)]:
    pair = client.get('/assets/atlas/'+name+'.json').get_json()
    assert len(pair)==2 and all(len(s)==len(ids) for s in pair)
    for before,after in zip(*pair):
        assert (before is None)==(after is None)
        if before is not None:
            assert 0<=before and 0<=after
            if j==3:
                assert max(before,after)<=100

from statistics import median
def check_review():
    import csv
    with open('research/education_accessibility/mahalla_school_access.csv') as f:
        coverage = {r['mahalla_id']: r['routed_share_pct'] for r in csv.DictReader(f)}
    inputs = {r[0]:r for r in _inv}
    grouped = json.loads(Path('web/atlas/investment.json').read_text())['priority']
    assert grouped.keys() == inputs.keys()
    # The dashboard keeps project history even when a walking estimate is missing.
    assert client.get('/assets/district-investment.js').status_code == 200
    for mid, record in inputs.items():
        if record[12] or not record[13]:
            continue
        for sector, col in (('s', 9), ('c', 10)):
            annual = [v for k, v in grouped[mid][2].items() if k.startswith(sector)]
            assert [sum(v[j] for v in annual) for j in range(3)] == [x or 0 for x in record[col]], mid
    total = 0
    for file in Path('web/atlas/living').glob('*.json'):
        district = json.loads(file.read_text())
        sample = []
        assert set(district['review']) == {r[0] for r in district['rows']}
        for row in district['rows']:
            mid = row[0]
            award = district['overview'][mid][1]
            entry = district['review'][mid]
            raw = inputs[mid]
            if row[5] or not raw[3]:
                assert 'outlook' not in entry
            else:
                baseline, middle, end = entry['outlook']
                assert baseline[:2] == [raw[3],raw[5]]
                for k, field in enumerate(['school_gap','clinic_gap'],2):
                    assert baseline[k] == entry.get(field,[None,None])[1]
                    for scenario in (middle,end):
                        assert scenario[1] == round(raw[5]*scenario[0]/raw[3])
                        assert (scenario[k] is None) == (baseline[k] is None)
                        if scenario[k] is not None:
                            assert 0 <= scenario[k] <= scenario[3-k]
            schools, clinics, history = grouped[mid]
            for k, counts, idx, prefix, awards in [('school_gap',schools,1,'s',raw[9]),('clinic_gap',clinics,2,'c',raw[10])]:
                if k not in entry:
                    assert counts is None
                else:
                    base, beyond, missing = entry[k]
                    assert counts[0] == base-missing and counts[idx] == beyond
                    assert counts == sorted(counts, reverse=True) and min(counts) >= 0
                annual = [v for y,v in history.items() if y.startswith(prefix)]
                expected = [v or 0 for v in awards] if raw[13] else [0,0,0]
                assert [sum(v[j] for v in annual) for j in range(3)] == expected
            for key, base, routes in [('school_gap',raw[5],raw[6]),('clinic_gap',raw[3],raw[7])]:
                if row[5] or not base or not routes:
                    assert key not in entry
                    continue
                school = key == 'school_gap'
                routed = float(coverage[mid]) if school else routes[3]
                within = routes[0 if school else 1]
                count, beyond, unknown = entry[key]
                assert count == base and 0 <= beyond <= count - unknown <= count
                assert abs(unknown - base*(1-routed/100)) <= .500001
                assert abs(beyond - base*routed/100*(1-within/100)) <= .500001
            if not row[5]:
                assert entry['clinic'] == _care['access'].get(mid, [None, None])[1]
            if row[5] or not award or not award[0] or award[0] != award[1] or not entry['pop']:
                assert entry['per_person'] is None
            else:
                assert entry['per_person'] == award[2] / entry['pop']
                sample.append(entry['per_person'])
            total += 1
        ref = district['funding_ref']
        assert ref[0] == len(sample)
        assert ref[2] == (median(sample) if len(sample) >= 10 else None)
    assert total == 9471
check_review()

def check_workforce():
    data = client.get('/assets/workforce.json').get_json()
    areas = data['areas']
    assert len(areas) == 206
    assert len(data['rates']) == 15
    assert all(set(r) == {str(y) for y in range(2010,2026)} for r in data['rates'].values())
    assert sum('doctors' in r for r in areas.values()) == 166
    for code, a in areas.items():
        assert code[:4] in data['sources'] and code[:4] in data['rates']
        if 'doctors' in a:
            assert a['population'] > 0 and a['step'] in (1,10,100)
            assert a['doctors'] % a['step'] == a['staff'] % a['staffStep'] == 0
        else:
            assert set(a) == {'name','date','year'}
    assert all(k in areas for row in _inv for k in row[2].split('+'))
check_workforce()

for params in ('lang=uz&m=306001&service=school&km=2','lang=uz&m=2209056&service=clinic&km=1','lang=uz&m=2209056','lang=en&district=1714401%2B1714212'):
    assert client.get('/planning-qr?'+params).mimetype == 'image/svg+xml'
for params in ('lang=uz&m=2209056&service=invalid','lang=uz&m=2209056&service=school&km=4','lang=en&m=https://example.com','lang=en&m=2209056&district=1722214','lang=invalid&m=2209056'):
    assert client.get('/planning-qr?'+params).status_code == 400
# Ochiq byudjet page (Dec 2026): the plain national page and its summary file.
assert b'data-page="obudget"' in client.get('/ochiq-byudjet').data
summ = json.loads(Path('web/atlas/budget/summary.json').read_text())
assert sum(v[0] for v in summ['years'].values()) > 20000 and len(summ['districts']) >= 200
print('Ochiq byudjet page checks passed')

# Three pages on the live site (Dec 2026): home, passport, about; every other page forwards to the home page.
app.config['KEEP_ALL_PAGES'] = False
for path in ('/', '/haqida', '/mahalla/2722039', '/healthz', '/assets/atlas/locate.json'):
    assert client.get(path).status_code == 200, path
for path in ('/xarita', '/ochiq-byudjet', '/investitsiya', '/tuman/1727265', '/hudud', '/yuklash', '/metodologiya', '/mahalla'):
    r = client.get(path + '?lang=ru')
    assert r.status_code == 301 and r.headers['Location'].endswith('/?lang=ru'), path
loc = json.loads(Path('web/atlas/locate.json').read_text())
assert len(loc['parts']) >= 200 and sum(len(p[5]) for p in loc['parts']) == 9471
# Question-bar passport and the clickable home map (Dec 2026 redesign).
near_files = list(Path('web/atlas/near').glob('*.json'))
assert len(near_files) == len(loc['parts'])
covered = 0
for f in near_files:
    nd = json.loads(f.read_text())
    covered += len(nd['m'])
    assert {'pts', 'm', 'kgm', 'release'} <= set(nd)
    for mid, e in nd['m'].items():
        assert len(e['c']) == 2 and set(e['h']) == {'family', 'clinic', 'doctors', 'hospital', 'specialist'}
        assert all(0 <= x[0] < len(nd['pts']) for x in e['s'] + e['k'] + [y for g in e['h'].values() for y in g])
assert covered == 9471
outl = json.loads(Path('web/atlas/outlines.json').read_text())
assert len(outl['regions']) == 14 and sum(d['m'] for d in outl['districts']) == 9471 and all(d['k'] for d in outl['districts'])
assert all(Path('web/atlas/cached', d['k'] + '.json').is_file() for d in outl['districts'])
home = client.get('/').data
assert b'/assets/explore.js' in home
pjs = client.get('/assets/mahalla.js').data
assert b'questionBars' in pjs and b'/assets/atlas/near/' in pjs and b'atlas/schools.json' not in pjs
assert client.get('/mahalla/306001#q=services').status_code == 200
import uzscript
for lat, cyr in (('g‘alaba', 'ғалаба'), ('ma’muriy', 'маъмурий'), ('Fargʻona', 'Фарғона'), ('qayerda', 'қаерда'), ('Mahalla budjeti', 'Маҳалла бюджети')):
    assert uzscript.convert(lat, 'uzc') == cyr, (lat, uzscript.convert(lat, 'uzc'))
print('Three-page site checks passed')
