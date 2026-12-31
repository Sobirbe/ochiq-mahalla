import csv
import gzip
import hashlib
from html import escape
import io
import json
import mimetypes
import re
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlencode
import os
import threading
import time
import urllib.request
from flask import Flask, abort, jsonify, redirect, request, send_file, send_from_directory
import stats
from werkzeug.security import safe_join
from openpyxl import Workbook
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

app = Flask(__name__, static_folder=None)
# Fly.io (like Railway before it) terminates HTTPS at its proxy: trust one hop so absolute links (QR, PDF, previews) use https.
from werkzeug.middleware.proxy_fix import ProxyFix
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)
font = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

ASSET_REF = re.compile(r'(["\'])/assets/([\w./-]+\.(?:js|css))(?:\?v=[\w.-]*)?(?=["\'])')
_asset_versions = {}


def asset_version(name):
    """First 10 hex digits of the file's MD5, or '' if it does not exist (files are fixed for the life of a release)."""
    if name not in _asset_versions:
        path = safe_join('web', name)
        _asset_versions[name] = hashlib.md5(Path(path).read_bytes()).hexdigest()[:10] if path and Path(path).is_file() else ''
    return _asset_versions[name]


def versioned(name):
    version = asset_version(name)
    return '?v=' + version if version else ''


# Three pages only (Dec 2026): home, mahalla passport, about. Every other page moved to the district-level
# project; its data stays in the repo, and its old addresses forward to the home page (language kept).
RETIRED = ('/xarita', '/maktablar', '/bogchalar', '/tibbiyot', '/tibbiyot-xaritasi', '/tibbiyot-tekshiruv', '/ogohlantirish',
           '/taqqoslash', '/imkoniyatlar', '/qollanma', '/loyiham', '/joy', '/muhit', '/ochiq-byudjet', '/investitsiya',
           '/saralash', '/hamkorlik', '/hudud', '/tuman', '/metodologiya', '/sifat', '/yangiliklar', '/yuklash',
           '/malumotlar', '/citizen', '/planning-qr')


@app.before_request
def retired_pages():
    if app.config.get('KEEP_ALL_PAGES'):  # release checks still exercise the retired pages' code
        return
    path = request.path.rstrip('/') or '/'
    if path == '/mahalla' or any(path == r or path.startswith(r + '/') for r in RETIRED):
        lang = request.args.get('lang')
        return redirect('/' + ('?lang=' + lang if lang in ('uz', 'uzc', 'ru', 'en', 'kaa') else ''), 301)


@app.after_request
def headers(response):
    response.headers.update({'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'})
    # Public pages are open to search engines; the admin page, the API and generated downloads are not.
    if request.path.startswith(('/admin', '/api/', '/download/', '/research/', '/qr', '/view-qr')):
        response.headers['X-Robots-Tag'] = 'noindex'
    # Pages name their scripts and stylesheets with a content hash (?v=…), so browsers keep them for a year and
    # a deploy that changes a file changes its address. Without it every page view re-checked ~40 files, one slow
    # round trip each from Uzbekistan.
    if response.mimetype == 'text/html' and response.status_code == 200 and not response.direct_passthrough:
        response.set_data(ASSET_REF.sub(lambda m: m.group(1) + '/assets/' + m.group(2) + versioned(m.group(2)), response.get_data(as_text=True)))
    # Other static files change only on deploy: browsers keep them and revalidate by ETag (cheap 304s).
    # Pages and generated downloads stay uncached.
    if request.path.startswith('/assets/') and response.status_code in (200, 304):
        name = request.path[len('/assets/'):]
        immutable = (re.fullmatch(r'/assets/atlas/cached/[a-f0-9]{24}\.json', request.path)
                     or (request.args.get('v') and request.args.get('v') == asset_version(name)))
        pinned = name.startswith(('fonts/', 'leaflet/'))  # fixed package versions in the Dockerfile
        response.headers['Cache-Control'] = ('public, max-age=31536000, immutable' if immutable
                                             else 'public, max-age=2592000' if pinned else 'public, no-cache')
    elif response.headers.pop('X-Cacheable', None):
        response.headers['Cache-Control'] = 'public, max-age=86400'
    else:
        response.headers['Cache-Control'] = 'private, no-store'
    stats.record(request, response)
    return response


# ---- Current PM2.5 ("now") ----
# CAMS global atmospheric composition forecast (~45 km, updated every 12 h by ECMWF) read through the Open-Meteo
# air-quality API. The server asks at most once per 30 minutes per place and caches the answer, so visitors see a
# value for the current hour without each browser calling the provider; the visitor's location is rounded to 0.1
# degrees (about 10 km) and never stored. OPEN_METEO_KEY, if set, uses the commercial endpoint.
AIR_TTL = 1800
AIR_CACHE = {}
AIR_FAIL = {}  # cache key -> time of the last failed fetch; retried after 5 minutes
AIR_LOCK = threading.Lock()
REGION_CENTRES = {  # regional centres: (latitude, longitude)
    'toshkent_city': (41.31, 69.28), 'qoraqalpogiston': (42.46, 59.60), 'andijon': (40.78, 72.34), 'buxoro': (39.77, 64.42),
    'jizzax': (40.12, 67.84), 'qashqadaryo': (38.86, 65.79), 'navoiy': (40.10, 65.37), 'namangan': (41.00, 71.67),
    'samarqand': (39.65, 66.98), 'surxondaryo': (37.22, 67.28), 'sirdaryo': (40.49, 68.78), 'toshkent_region': (41.04, 69.36),
    'fargona': (40.39, 71.79), 'xorazm': (41.55, 60.63)}


def _air_fetch(points):
    key = os.environ.get('OPEN_METEO_KEY', '')
    host = 'customer-air-quality-api.open-meteo.com' if key else 'air-quality-api.open-meteo.com'
    q = dict(latitude=','.join(f'{p[0]:.2f}' for p in points), longitude=','.join(f'{p[1]:.2f}' for p in points),
             current='pm2_5,pm10', hourly='pm2_5', forecast_days=2, timezone='Asia/Tashkent', domains='cams_global')
    if key:
        q['apikey'] = key
    req = urllib.request.Request(f'https://{host}/v1/air-quality?{urlencode(q)}', headers={'User-Agent': 'OchiqMahalla/1.0 (ochiq-mahalla)'})
    with urllib.request.urlopen(req, timeout=5) as r:
        data = json.load(r)
    data = data if isinstance(data, list) else [data]
    out = []
    for d in data:
        cur = d.get('current') or {}
        now_t = cur.get('time') or ''
        hrs = d.get('hourly') or {}
        nxt = [v for t, v in zip(hrs.get('time') or [], hrs.get('pm2_5') or []) if v is not None and t >= now_t[:13]][:24]
        out.append(dict(time=now_t, pm25=cur.get('pm2_5'), pm10=cur.get('pm10'),
                        day_max=round(max(nxt), 1) if nxt else None, day_mean=round(sum(nxt) / len(nxt), 1) if nxt else None))
    return out


AIR_BUSY = set()


def _air_refresh(cache_key, points):
    try:
        res = _air_fetch(points)
        val = dict(time=res[0]['time'] if res else '', fetched=int(time.time()), places=res,
                   source='CAMS global forecast (ECMWF Copernicus) via Open-Meteo; ~45 km grid', ttl=AIR_TTL)
        with AIR_LOCK:
            AIR_CACHE[cache_key] = (time.time(), val)
            AIR_FAIL.pop(cache_key, None)
            if len(AIR_CACHE) > 3000:
                for k in sorted(AIR_CACHE, key=lambda k: AIR_CACHE[k][0])[:1000]:
                    AIR_CACHE.pop(k, None)
    except Exception as exc:
        app.logger.warning('air-now fetch failed: %s', exc)
        AIR_FAIL[cache_key] = time.time()
    finally:
        AIR_BUSY.discard(cache_key)


def air_now(cache_key, points, wait=3.0):
    """Fresh value (under 30 min) if cached; otherwise refresh in a background thread and wait at most `wait`
    seconds, so a slow provider never holds a page. Falls back to the last value (up to 6 h, marked stale)."""
    now = time.time()
    with AIR_LOCK:
        hit = AIR_CACHE.get(cache_key)
    if hit and now - hit[0] < AIR_TTL:
        return hit[1]
    th = None
    if now - AIR_FAIL.get(cache_key, 0) >= 300 and cache_key not in AIR_BUSY:
        AIR_BUSY.add(cache_key)
        th = threading.Thread(target=_air_refresh, args=(cache_key, points), daemon=True)
        th.start()
    if th and wait:
        th.join(wait)
    with AIR_LOCK:
        hit = AIR_CACHE.get(cache_key)
    if hit and time.time() - hit[0] < AIR_TTL:
        return hit[1]
    return dict(hit[1], stale=True) if hit and now - hit[0] < 6 * 3600 else None


def _air_keeper():
    # keep the regional centres fresh: refresh every 30 minutes whether or not anyone visits
    while True:
        air_now('regions', [REGION_CENTRES[k] for k in REGION_CENTRES], wait=10)
        time.sleep(AIR_TTL)


if os.environ.get('AIR_KEEPER', '1') == '1' and not os.environ.get('SMOKE'):
    threading.Thread(target=_air_keeper, daemon=True).start()


@lru_cache(maxsize=2048)
def _weather(lat, lon, quarter):
    params = urlencode(dict(latitude=lat, longitude=lon, timezone="Asia/Tashkent",
                            current="temperature_2m,weather_code,apparent_temperature"))
    with urllib.request.urlopen("https://api.open-meteo.com/v1/forecast?" + params, timeout=6) as resp:
        current = json.load(resp)["current"]
    from datetime import datetime, timezone, timedelta
    stamp = datetime.fromisoformat(current["time"]).replace(tzinfo=timezone(timedelta(hours=5)))
    temp = float(current["temperature_2m"])
    if not -100 < temp < 80 or not -900 <= time.time() - stamp.timestamp() <= 3600:
        raise ValueError("Weather out of range or stale")
    return dict(time=current["time"], temperature=temp, feels=current.get("apparent_temperature"),
                code=current.get("weather_code"))


@app.get('/api/weather')
def weather_api():
    try:
        lat, lon = (round(float(request.args[k]), 2) for k in ("lat", "lon"))
        if not (37 <= lat <= 46 and 55.5 <= lon <= 73.5):
            abort(400)
    except (KeyError, ValueError):
        abort(400)
    try:
        data = _weather(lat, lon, int(time.time() // 900))
    except (OSError, ValueError, KeyError, TypeError):
        return jsonify(error="unavailable"), 503
    result = jsonify(data)
    result.headers["Cache-Control"] = "public, max-age=120"
    return result


@app.get('/api/air-now')
def air_now_api():
    if request.args.get('regions'):
        keys = list(REGION_CENTRES)
        val = air_now('regions', [REGION_CENTRES[k] for k in keys])
        if val:
            val = dict(val, places=[dict(p, key=k) for k, p in zip(keys, val['places'])])
    else:
        try:
            lat, lon = round(float(request.args['lat']), 1), round(float(request.args['lon']), 1)
        except (KeyError, ValueError):
            abort(400)
        if not (37 <= lat <= 46 and 55.5 <= lon <= 73.5):
            abort(400)
        val = air_now(f'{lat},{lon}', [(lat, lon)])
    if not val:
        return jsonify(error='unavailable'), 503
    resp = jsonify(val)
    resp.headers['Cache-Control'] = 'public, max-age=600'
    return resp


@app.post('/api/contact')
def contact():
    form = request.get_json(silent=True) or request.form
    ok, error = stats.contact(form, request)
    return jsonify(ok=ok, error=error), (200 if ok else 429 if error == 'rate' else 400)


@app.get('/admin')
def admin():
    if not stats.authorised(request.args.get('token')):
        abort(404)
    return app.response_class(stats.admin_html(min(365, max(1, request.args.get('days', 30, type=int))), request.args.get('token', '')), mimetype='text/html')

@app.get('/admin/messages.csv')
def admin_messages_csv():
    """All contact messages and error reports as CSV (Excel-friendly), newest first. ?topic=error for reports only."""
    if not stats.authorised(request.args.get('token')):
        abort(404)
    topic = request.args.get('topic')
    con = stats.db()
    sql = 'SELECT at, topic, name, org, email, lang, page, body FROM messages' + (' WHERE topic=?' if topic else '') + ' ORDER BY rowid DESC'
    rows = con.execute(sql, (topic,) if topic else ()).fetchall()
    con.close()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(['received', 'topic', 'name', 'org', 'email', 'lang', 'page', 'message'])
    w.writerows(rows)
    return app.response_class('\ufeff' + buf.getvalue(), mimetype='text/csv',
                              headers={'Content-Disposition': f'attachment; filename=ochiq-mahalla-{topic or "messages"}.csv'})


DIRECTORY_PARAMS = ('view', 'region', 'district', 'mahalla', 'pin')


@app.get('/')
def home():
    # Old shared links carry directory parameters; keep them on the directory page.
    if any(request.args.get(k) for k in DIRECTORY_PARAMS):
        return directory()
    return insight_page('home')


@app.get('/citizen')
def citizen_home():
    # Merged into the home page (Dec 2026 restructure); old links keep working.
    return redirect('/' + ('?' + request.query_string.decode() if request.query_string else ''), 301)


@app.get('/malumotlar')
def directory():
    """Retired directory page (earlier version). Old shared links go to the matching passport, district or region."""
    lang = request.args.get('lang')
    suffix = '?' + urlencode({'lang': lang}) if lang in ('uz', 'uzc', 'ru', 'en', 'kaa') else ''
    mahalla, district = request.args.get('mahalla', ''), request.args.get('district', '')
    if mahalla in passport_ids():
        return redirect('/mahalla/' + mahalla + suffix, 301)
    if district in passport_meta()['districts']:
        return redirect('/tuman/' + district + suffix, 301)
    region = request.args.get('region', '')
    names = json.loads(Path('web/directory/regions.json').read_text()) if Path('web/directory/regions.json').is_file() else []
    if region.isdigit() and int(region) < len(names):
        key = next((k for k, v in passport_meta()['regions'].items() if v == names[int(region)]), None)
        if key:
            return redirect('/hudud/' + key + suffix, 301)
    return redirect('/mahalla' + suffix, 301)

@app.get('/assets/<path:name>')
def assets(name):
    # The image build stores gzip copies of large text assets next to the originals.
    compressed = safe_join('web', name + '.gz')
    if request.accept_encodings['gzip'] and compressed and Path(compressed).is_file() and Path(compressed).stat().st_mtime >= Path('web', name).stat().st_mtime:
        response = send_from_directory('web', name + '.gz', mimetype=mimetypes.guess_type(name)[0] or 'application/octet-stream')
        response.headers['Content-Encoding'] = 'gzip'
        response.vary.add('Accept-Encoding')
        return response
    response = send_from_directory('web', name)
    response.vary.add('Accept-Encoding')
    return response

@app.get('/healthz')
def healthz():
    return {'status': 'ok', 'mahallas': passport_meta()['mahallas']}

@lru_cache(maxsize=1)
def passport_meta():
    return json.loads(Path('web/passport/meta.json').read_text())

@lru_cache(maxsize=32)
def passport_district(code):
    path = safe_join('web/passport/d', code.replace('+', '_') + '.json')
    if not path or not Path(path).is_file():
        abort(404)
    return json.loads(Path(path).read_text())

POP_YEARS = list(range(2015, 2036))


def passport_rows(code, mahalla=None):
    """Header and rows of eligible passport values (masked values stay empty) for one district or the nation."""
    meta = passport_meta()
    codes = list(meta['districts']) if code == 'all' else [code]
    status = ['eligible', 'missing', 'not_eligible']
    header = ['mahalla_id', 'mahalla', 'district', 'region']
    # Official-first population series (population.py): SIAT district totals to 1 January 2026 allocated
    # to mahallas, then the UN WPP 2024-based projection.
    header += [f"population_{y} [people; 1 January; {'official district total, allocated' if y <= 2026 else 'projection, UN WPP 2024 national path'}]" for y in POP_YEARS]
    for ind in meta['indicators']:
        note = '; superseded scenario, see population_2035' if ind.get('hidden') else ''
        header += [f"{ind['key']} [{ind['unit']}; {ind['period']}{note}]", ind['key'] + '__status']
    header += ['signal_' + s['key'] for s in meta['signals']]
    rows = []
    for c in codes:
        district, region = meta['districts'][c][:2]
        for mid, row in passport_district(c)['mahallas'].items():
            name, values, states, flags = row[0], row[1], row[2], row[7]
            if mahalla and mid != mahalla:
                continue
            row = [int(mid), name, district, meta['regions'][region]]
            row += list(row_pop) if (row_pop := passport_district(c)['mahallas'][mid][11]) else [''] * len(POP_YEARS)
            for v, st in zip(values, states):
                row += ['' if v is None else v, status[st]]
            row += [int(bool(flags >> b & 1)) for b in range(len(meta['signals']))]
            rows.append(row)
    return header, rows

def site_rows(code, mahalla=None, lang='uz'):
    """Header (in the page language) and rows of what the site shows: population, children, schools, budget."""
    import site_scope, uzscript
    meta = passport_meta()
    codes = list(meta['districts']) if code == 'all' else [code]
    conv = (lambda x: uzscript.convert(x, lang)) if lang in ('uz', 'uzc') else (lambda x: x)
    rows = []
    for c in codes:
        district, region = meta['districts'][c][:2]
        for mid, row in passport_district(c)['mahallas'].items():
            if mahalla and mid != mahalla:
                continue
            rows.append([int(mid), conv(row[0]), conv(district), conv(meta['regions'][region])] + site_scope.values(mid, row, c))
    return site_scope.header(lang), rows


@app.get('/download/dataset/<name>.csv')
def dataset_csv(name):
    import datasets
    if name not in datasets.DATASETS:
        abort(404)
    data, *_ = datasets.build_csv(name)
    resp = send_file(io.BytesIO(data), as_attachment=True, download_name=f'ochiq-mahalla-{name}.csv', mimetype='text/csv')
    resp.headers['X-Cacheable'] = '1'
    return resp

@app.get('/api/datasets')
def dataset_catalogue():
    import datasets
    return jsonify(dict(licence=datasets.LICENCE, citation=datasets.CITATION, datasets=datasets.catalogue()))

@app.get('/maktablar')
def schools_page():
    return insight_page('schools', ('Maktablar: piyoda yetib borish · Ochiq Mahalla', '7–13 yoshli bolalarning maktabga piyoda yo‘li, mahalla hududidagi va yaqin atrofdagi maktablar, hududlar bo‘yicha.'))

@app.get('/sifat')
def quality_page():
    return insight_page('quality', ('Ma’lumotlar sifati · Ochiq Mahalla', 'Hududlar bo‘yicha qamrov va tekshiruvlar'))

@app.get('/yangiliklar')
def news_page():
    return insight_page('news', ('Yangiliklar · Ochiq Mahalla', 'Ochiq Mahalla: ma’lumotlar yangilanishi, hisoblash usulidagi o‘zgarishlar va yangi imkoniyatlar.'))

@app.get('/yuklash')
def data_page():
    return insight_page('data', ('Ochiq ma’lumotlar · Ochiq Mahalla', 'Ochiq Mahalla jadvallarini CSV formatida yuklab oling: mahalla aholisi, tuman va hudud statistikasi, bolalar, maktabga piyoda yo‘l, ko‘rsatkichlar izohi (CC BY 4.0).'))

@app.get('/download/<fmt>')
def export(fmt):
    meta = passport_meta()
    region = request.args.get('region')
    if fmt == 'pdf' and region:
        if region != 'uz' and region not in meta['regions']:
            abort(400)
        from pdf_region import build
        url = request.url_root.rstrip('/') + ('/hudud' if region == 'uz' else '/hudud/' + region)
        out = io.BytesIO(build(meta, region, request.args.get('lang', 'uz'), url))
        stem = 'ochiq-mahalla-' + ('uzbekiston' if region == 'uz' else 'hudud-' + region)
        return send_file(out, as_attachment=True, download_name=stem + '.pdf', mimetype='application/octet-stream')
    code = request.args.get('district', '')
    mahalla = request.args.get('mahalla') or None
    if code != 'all' and code not in meta['districts']:
        abort(400)
    if code == 'all' and fmt not in ('csv', 'xlsx'):
        abort(400)
    lang = request.args.get('lang', 'uz')
    research = request.args.get('scope') == 'research'  # the full research export, for the district-level project
    header, rows = passport_rows(code, mahalla) if research or fmt == 'geojson' else site_rows(code, mahalla, lang)
    if not rows:
        abort(404)
    stem = 'ochiq-mahalla-passports-' + ('uzbekistan' if code == 'all' else code.replace('+', '_') + ('-' + mahalla if mahalla else ''))
    out = io.BytesIO()
    if fmt == 'csv':
        s = io.StringIO()
        csv.writer(s).writerows([header, *rows])
        out.write(s.getvalue().encode('utf-8-sig'))
    elif fmt == 'xlsx':
        book = Workbook(write_only=True)
        sheet = book.create_sheet('passports' if research else 'mahallalar')
        for row in [header, *rows]:
            sheet.append(row)
        if research:
            notes = book.create_sheet('indicators')
            notes.append(['indicator', 'label_en', 'unit', 'period', 'evidence', 'scope', 'rule', 'limitations', 'source', 'sha256'])
            for ind in meta['indicators']:
                notes.append([ind['key'], ind['label'][2], ind['unit'], ind['period'], ind['evidence'], ind['scope'], ind['rule'], ind['limitations'], ind['archive'] + ' / ' + ind['member'], ind['sha256']])
            notes.append([])
            notes.append(['Research project (' + meta['version'] + '). Modelled and satellite-derived estimates, not official mahalla statistics. Empty value = missing or not eligible; never zero.'])
            notes.append(['Population columns: 2015-2026 = official SIAT district population (dataset 246, 1 January) allocated to mahallas, which add up to the district total; 2027-2035 = projection following the UN World Population Prospects 2024 medium-variant national path, districts continuing their official 2023-2026 share trend. SIAT publishes no mahalla population. Method: population.py and research/projections/README.md.'])
        else:
            import site_scope
            notes = book.create_sheet('izoh' if site_scope.LANG_INDEX.get(lang, 0) == 0 else 'notes')
            for r in site_scope.notes(lang):
                notes.append(r)
            notes.append([])
            notes.append([site_scope.FOOTNOTE[site_scope.LANG_INDEX.get(lang, 0)] + ' · ' + meta['version'].split('·')[-1].strip()])
        book.save(out)
    elif fmt == 'geojson':
        boundaries = json.loads(Path('web/boundaries', code.replace('+', '_') + '.json').read_text())
        by_id = {str(r[0]): dict(zip(header, r)) for r in rows}
        features = [dict(f, properties={**f['properties'], **by_id[str(f['properties']['id'])]})
                    for f in boundaries['features'] if str(f['properties']['id']) in by_id]
        out.write(json.dumps(dict(type='FeatureCollection', features=features), ensure_ascii=False).encode())
    elif fmt == 'pdf' and mahalla:
        from pdf_passport import build
        url = request.url_root.rstrip('/') + '/mahalla/' + mahalla
        out.write(build(meta, passport_district(code), code, mahalla, request.args.get('lang', 'uz'), url))
        # Saved as "<name> mahallasi.pdf" (Russian: "Махалля <name>", English: "<name> mahalla").
        mname = re.sub(r'[\\/:*?"<>|]+', ' ', str(passport_district(code)['mahallas'][mahalla][0])).strip() or mahalla
        lang_ = request.args.get('lang', 'uz')
        stem = f'Махалля {mname}' if lang_ == 'ru' else f'{mname} mahalla' if lang_ == 'en' else f'{mname} mahallasi'
        if lang_ in ('uz', 'uzc'):
            import uzscript
            stem = uzscript.convert(stem, lang_)
    elif fmt == 'pdf' and code != 'all':
        from pdf_district import build
        url = request.url_root.rstrip('/') + '/tuman/' + code
        out.write(build(meta, code, request.args.get('lang', 'uz'), url))
        stem = 'ochiq-mahalla-tuman-' + code.replace('+', '_')
    else:
        abort(404)
    out.seek(0)
    return send_file(out, as_attachment=True, download_name=stem + '.' + fmt, mimetype='application/octet-stream')

@lru_cache(maxsize=1)
def passport_ids():
    return json.loads(Path('web/passport/ids.json').read_text())

def preview_tags(title, description):
    image = request.url_root.rstrip('/') + '/assets/og.png'
    return (f'<meta name="description" content="{description}"><meta property="og:title" content="{title}">'
            f'<meta property="og:description" content="{description}"><meta property="og:type" content="website">'
            f'<meta property="og:site_name" content="Ochiq Mahalla"><meta property="og:image" content="{image}">'
            f'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
            f'<meta name="twitter:card" content="summary_large_image">')


# --- Search engines: Uzbek Cyrillic names, language versions, canonical links -------------------------------
_APOS = "‘ʻ'`"
_LAT = dict(zip('abdefghijklmnopqrstuvxyzcw', 'абдефгҳижклмнопқрстувхйзсв'))
_LAT['h'] = 'ҳ'


def uz_cyr_word(w):
    """1995 Uzbek Latin -> Uzbek Cyrillic for one word (same rules as web/uzscript.js, without the loanword list)."""
    lower = w.lower()
    up = w[:1] != lower[:1]
    s = lower
    for a in _APOS:
        s = s.replace('o' + a, 'ў').replace('g' + a, 'ғ')
    s = s.replace('’', 'ъ').replace('ʼ', 'ъ')
    for a, b in (('sh', 'ш'), ('ch', 'ч'), ('yo', 'ё'), ('yu', 'ю'), ('ya', 'я')):
        s = s.replace(a, b)
    if s.startswith('ye'):
        s = 'е' + s[2:]
    s = re.sub(r'([аоуиеўэ])ye', r'\1е', s)
    if s.startswith('e'):
        s = 'э' + s[1:]
    s = re.sub(r'([аоуиеўэё])e', r'\1э', s)
    s = ''.join(_LAT.get(c, c) for c in s)
    return s[:1].upper() + s[1:] if up else s


def uz_cyr(text):
    """Uzbek Latin text -> Uzbek Cyrillic; the brand name stays as written."""
    conv = lambda part: re.sub(r"[A-Za-z‘ʻ'`’ʼ]+", lambda m: uz_cyr_word(m.group(0)), part)
    return 'Ochiq Mahalla'.join(conv(x) for x in text.split('Ochiq Mahalla'))


HTML_LANG = {'uz': 'uz', 'kaa': 'kaa-Latn', 'uzc': 'uz-Cyrl', 'ru': 'ru', 'en': 'en'}


def page_lang():
    lang = request.args.get('lang', 'uz')
    return lang if lang in HTML_LANG else 'uz'


def seo_links(path=None):
    """Canonical link for this language version and hreflang links to the other languages."""
    root = request.url_root.rstrip('/')
    path = path or request.path
    if path == '/tibbiyot' and request.args.get('tab') in HEALTH_TABS:  # each healthcare tab is its own page
        path += '?tab=' + request.args['tab']
    url = lambda l: escape(root + path + ('' if l == 'uz' else ('&' if '?' in path else '?') + 'lang=' + l))
    out = f'<link rel="canonical" href="{url(page_lang())}">'
    out += ''.join(f'<link rel="alternate" hreflang="{HTML_LANG[l]}" href="{url(l)}">' for l in HTML_LANG)
    return out + f'<link rel="alternate" hreflang="x-default" href="{url("uz")}">'


def with_seo(html, path=None):
    return (html.replace('<html lang="uz">', f'<html lang="{HTML_LANG[page_lang()]}">', 1)
                .replace('</head>', seo_links(path) + '</head>', 1))


PAGE_META = {
    'features': ('Bu saytda nimalarni ko‘rish mumkin? · Ochiq Mahalla',
                 'Ochiq Mahalla imkoniyatlari: mahallangizni topish, havo sifati, maktabga piyoda yo‘l, tuman iqtisodiyoti va tashqi savdo hamda barcha ko‘rsatkichlar ro‘yxati.'),
    'guide': ('Qo‘llanma: Ochiq Mahalla’dan qanday foydalanish',
              'Sayt nima uchun kerak, mahalla pasportini qanday o‘qish, mediana, iqlim xavfi, erta ogohlantirish va boshqa atamalar — oddiy tilda.'),
    'project': ('Loyihamni xaritaga tushirish · Ochiq Mahalla',
                'Loyiha obyektlari ro‘yxatini yuklang: sayt ularni mahallalarga bog‘laydi, qamrovni va maktab uzoq, ammo portfelda loyiha yo‘q mahallalarni ko‘rsatadi. Fayl brauzeringizdan tashqariga chiqmaydi.'),
    'shortlist': ('Maktabga yetib borish: dala tekshiruvi uchun saralash · Ochiq Mahalla',
                  'Hududlar va tashriflar sonini tanlang: maktabga piyoda yo‘l bo‘yicha nomzod mahallalar, ular nega tanlangani, ikki mezon bo‘yicha solishtirish va baholab bo‘lmaydigan joylar.'),
    'pilot': ('Tuman bo‘yicha dala baholashini rejalashtirish · Ochiq Mahalla',
              'Xalqaro tashkilotlar uchun: tumanni tanlang, mavjud ma’lumotlarni ko‘rib chiqing va dala jamoangiz mahalliy hamkorlar bilan tekshiradigan qisqa ro‘yxat tayyorlang.'),
    'healthcheck': ('Birlamchi tibbiyot muassasalarini tekshirish · Ochiq Mahalla',
                    'Tuman bo‘yicha xaritadagi oilaviy poliklinikalar, oilaviy shifokor punktlari va QVPlar, tekshirilishi kerak bo‘lgan yozuvlar va rasmiy son bilan solishtirish.'),
    'home': ('Ochiq Mahalla — O‘zbekiston mahallalari bo‘yicha ochiq ma’lumotlar platformasi',
             'Har bir mahalla bo‘yicha aholi, maktablar, bog‘chalar, tibbiyot muassasalari va tashabbusli budjet loyihalari — manbasi va hisoblash usuli bilan.'),
    'kids': ('Maktabgacha ta’lim: o‘rinlar yetishmovchiligi · Ochiq Mahalla',
             'Navbatda 1,7 mln bola, qamrab olish 73,5% (maqsad — 78%): hududlar va mahallalar kesimida maktabgacha ta’limga ehtiyoj.'),
    'warning': ('Erta ogohlantirish · Ochiq Mahalla', 'Bir nechta ekologik muammo bir joyda to‘plangan mahallalar — joyida tekshirish uchun.'),
    'compare': ('Mahallalarni taqqoslash · Ochiq Mahalla', 'To‘rttagacha mahallani yonma-yon solishtiring.'),
    'districts': ('Tuman profillari · Ochiq Mahalla',
                  '205 ta tuman va shahar: aholi, mehnat, sog‘liqni saqlash va turmush sharoiti — SIAT rasmiy ma’lumotlari, 2010–2026, reyting va dinamika.'),
    'about': ('Loyiha haqida va iqtibos · Ochiq Mahalla',
              'Ochiq Mahalla: maqsadi, muallifi, iqtibos keltirish tartibi, ma’lumotlar versiyalari, litsenziya va hamkorlik.'),
    'method': ('Metodologiya · Ochiq Mahalla', 'Har bir ko‘rsatkich: nima ekani, qanday hisoblangani, xalqaro ta’rifi va manbasi.'),
}


# Search and link-preview text in Russian and English for the pages that remain (Dec 2026: three pages).
PAGE_META_I18N = {
    'home': {'ru': ('Ochiq Mahalla — открытые данные о махаллях Узбекистана',
                    'Население, школы, детские сады, медучреждения и проекты инициативного бюджета по каждой махалле — с источниками и методом расчёта.'),
             'en': ('Ochiq Mahalla — open data on Uzbekistan’s mahallas',
                    'Population, schools, kindergartens, health facilities and participatory-budget projects for every mahalla, with sources and methods.')},
    'about': {'ru': ('О проекте и цитирование · Ochiq Mahalla', 'Ochiq Mahalla: цель, автор, порядок цитирования, выпуски данных, лицензия и сотрудничество.'),
              'en': ('About and citation · Ochiq Mahalla', 'Ochiq Mahalla: purpose, author, how to cite, data releases, licence and partnership.')},
}


def localise_meta(title, description, page=None):
    """Title and description in the page language: Russian/English where written, Uzbek in the 2026 Latin alphabet or Cyrillic."""
    lang = page_lang()
    if page in PAGE_META_I18N and lang in PAGE_META_I18N[page]:
        return PAGE_META_I18N[page][lang]
    if lang in ('uz', 'uzc'):
        import uzscript
        return uzscript.convert(title, lang), uzscript.convert(description, lang)
    return title, description


def insight_page(page, meta=None, district=''):
    title, description = (escape(x) for x in localise_meta(*(meta or PAGE_META.get(page, ('Ochiq Mahalla', ''))), page=page))
    head = f'<title>{title}</title>' + preview_tags(title, description)
    if page == 'home':
        # The map picture and the metadata start downloading with the page instead of after the scripts (Dec 2026 review).
        head += ('<link rel="preload" as="image" href="/assets/atlas/hero.webp" fetchpriority="high">'
                 '<link rel="preload" as="fetch" href="/assets/passport/meta.json" crossorigin>')
    if page in ('care','simulator') or (page == 'investment' and request.args.get('report') == '1'):
        head += ('<link rel="stylesheet" href="/assets/leaflet/leaflet.css">'
                 '<script defer src="/assets/leaflet/leaflet.js"></script>')
    html = (Path('web/insight.html').read_text()
            .replace('data-page=""', f'data-page="{page}" data-district="{escape(district)}"')
            .replace('<title>Ochiq Mahalla</title>', head))
    # A plain heading and summary in the HTML itself, for crawlers and slow connections; the app replaces it on load.
    html = html.replace('<p class="om-loading">…</p>',
                        f'<h1>{title.split(" · ")[0]}</h1><p>{description}</p><p class="om-loading">…</p>', 1)
    return app.response_class(with_seo(html), mimetype='text/html')

@app.get('/api/healthcare')
def care_snapshot():
    return assets('care/care.json')

HEALTH_TABS = {'official': 'healthmap', 'check': 'healthcheck'}


@app.get('/tibbiyot')
def care_page():
    """One healthcare page: search and coverage (default), map vs official count (?tab=official), facility check (?tab=check)."""
    page = HEALTH_TABS.get(request.args.get('tab', ''))
    if page == 'healthmap':
        return insight_page('healthmap', ('Tibbiyot: xarita va rasmiy son · Ochiq Mahalla', 'Har bir tumanda OpenStreetMap’dagi poliklinikalar rasmiy ambulator muassasalar soni bilan solishtiriladi.'))
    if page == 'healthcheck':
        return insight_page('healthcheck')
    return insight_page('care', ('Tibbiy xizmatlar · Ochiq Mahalla', 'Tibbiyot muassasalari va xarita qamrovi.'))


def _health_redirect(tab):
    args = request.args.to_dict(flat=False)
    args['tab'] = [tab]
    return redirect('/tibbiyot?' + urlencode(args, doseq=True), 301)


@app.get('/tibbiyot-xaritasi')
def health_map_page():
    """Earlier address; now a tab of /tibbiyot."""
    return _health_redirect('official')

@app.get('/ogohlantirish')
def warning_page():
    # Environmental indicators left the mahalla site (Dec 2026); kept in the data for the district project.
    return redirect('/' + ('?' + request.query_string.decode() if request.query_string else ''), 301)

@app.get('/taqqoslash')
def compare_page():
    return insight_page('compare')

@app.get('/imkoniyatlar')
def features_page():
    return insight_page('features')


@app.get('/qollanma')
def guide_page():
    return insight_page('guide')

@app.get('/loyiham')
def project_page():
    return insight_page('project')

@app.get('/joy')
def simulator_page():
    return insight_page('simulator', ('Yangi obyekt joyi · Ochiq Mahalla', 'Yangi maktab yoki klinika joyini xaritada solishtiring.'))

@app.get('/muhit')
def living_page():
    # Environmental indicators left the mahalla site (Dec 2026); kept in the data for the district project.
    return redirect('/' + ('?' + request.query_string.decode() if request.query_string else ''), 301)

@app.get('/ochiq-byudjet')
def open_budget_page():
    return insight_page('obudget', ('Ochiq byudjet · Ochiq Mahalla', 'Tashabbusli budjet: aholi tanlagan loyihalarga ajratilgan mablag‘lar — yillar, sohalar, hududlar, tumanlar va mahallalar bo‘yicha.'))


@app.get('/investitsiya')
def investment_page():
    return insight_page('investment', ('Investitsiya ustuvorliklari · Ochiq Mahalla', 'Aholi, xizmatlarga piyoda yetish va tashabbusli budjet ajratmalari.'))


@app.get('/saralash')
def shortlist_page():
    return insight_page('shortlist')

@app.get('/hamkorlik')
def pilot_page():
    return insight_page('pilot')

@app.get('/tibbiyot-tekshiruv')
def health_check_page():
    """Earlier address; now a tab of /tibbiyot."""
    return _health_redirect('check')

@app.get('/bogchalar')
def kids_page():
    return insight_page('kids')

@app.get('/hudud')
def regions_page():
    return insight_page('regions', ('Hududlar · Ochiq Mahalla', 'O‘zbekistonning 14 hududi: rasmiy aholi, 2035-yilgacha prognoz, tumanlar va mahallalar.'))

@app.get('/hudud/<key>')
def region_page(key):
    """Region profile: official SIAT series, UN WPP 2024-based projection and the region's districts."""
    name = passport_meta()['regions'].get(key)
    if not name:
        abort(404)
    return insight_page('region', (f'{name} · Ochiq Mahalla', f'{name}: rasmiy aholi va ijtimoiy-iqtisodiy ko‘rsatkichlar (SIAT), 2035-yilgacha aholi prognozi, tuman va shaharlar.'), key)

@app.get('/tuman')
def districts_page():
    return insight_page('districts')

@app.get('/tuman/<code>')
def district_page(code):
    """District profile: official SIAT series, ranks and a mahalla summary (data: /assets/atlas/districts.json)."""
    row = passport_meta()['districts'].get(code)
    if not row:
        abort(404)
    region = passport_meta()['regions'][row[1]]
    return insight_page('district', (f'{row[0]} · {region} · Ochiq Mahalla',
                                     f'{row[0]} ({region}): aholi, tug‘ilish, migratsiya, ish haqi, ishsizlik, korxonalar, shifokorlar va suv ta’minoti — '
                                     'SIAT rasmiy ma’lumotlari, 2010–2026, hudud va respublika bilan solishtirilgan.'), code)

NOT_FOUND = {
    'uz': ('Sahifa topilmadi', 'Bunday manzil yo‘q yoki mahalla identifikatori noto‘g‘ri.', 'Bosh sahifaga qaytish'),
    'uzc': ('Саҳифа топилмади', 'Бундай манзил йўқ ёки маҳалла идентификатори нотўғри.', 'Бош саҳифага қайтиш'),
    'kaa': ('Bet tabılmadı', 'Bunday mánzil joq yamasa máhálle identifikatorı qáte.', 'Bas betke qaytıw'),
    'ru': ('Страница не найдена', 'Такого адреса нет или неверный идентификатор махалли.', 'На главную'),
    'en': ('Page not found', 'This address does not exist, or the mahalla ID is wrong.', 'Back to the home page'),
}


@app.errorhandler(404)
def not_found(_error):
    """A plain page in the visitor's language instead of the server's default English one."""
    if request.path.startswith(('/api/', '/download/', '/assets/')):
        return app.response_class('Not found', status=404, mimetype='text/plain')
    lang = page_lang()
    title, text, back = NOT_FOUND[lang]
    if lang == 'uz':
        import uzscript
        title, text, back = (uzscript.convert(x, 'uz') for x in (title, text, back))
    home = '/' + ('' if lang == 'uz' else '?lang=' + lang)
    html = (f'<!doctype html><html lang="{HTML_LANG[lang]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<meta name="robots" content="noindex"><title>{escape(title)} · Ochiq Mahalla</title>'
            '<link rel="stylesheet" href="/assets/fonts.css"><link rel="stylesheet" href="/assets/theme.css"></head>'
            '<body><header class="om-top" style="border-top:5px solid #B22222;padding:18px 32px;border-bottom:1px solid #ddd">'
            f'<a href="{home}" style="font:700 24px \'Source Serif 4\',Georgia,serif;color:#1C2526;text-decoration:none">Ochiq Mahalla</a></header>'
            f'<main style="padding:48px 32px;max-width:none"><h1 style="font:700 40px \'Source Serif 4\',Georgia,serif;margin:0 0 12px">{escape(title)}</h1>'
            f'<p style="font-size:18px;margin:0 0 24px">{escape(text)}</p><p><a class="om-btn" href="{home}">{escape(back)}</a></p></main></body></html>')
    return app.response_class(html, status=404, mimetype='text/html')


@app.get('/robots.txt')
def robots():
    root = request.url_root.rstrip('/')
    return app.response_class(f'User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /download/\nSitemap: {root}/sitemap.xml\n', mimetype='text/plain')


@app.get('/sitemap.xml')
def sitemap():
    root = request.url_root.rstrip('/')
    paths = ['/', '/haqida']
    paths += ['/mahalla/' + mid for mid in passport_ids()]
    body = ''.join(f'<url><loc>{escape(root + p)}</loc></url>' for p in paths)
    return app.response_class('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + body + '</urlset>', mimetype='application/xml')


@app.get('/haqida')
def about_page():
    return insight_page('about')

@app.get('/metodologiya')
def method_page():
    return insight_page('method')

@app.get('/xarita')
def atlas_page():
    title = 'Milliy xarita · Ochiq Mahalla'
    head = f'<title>{title}</title>' + preview_tags(title, '9 471 ta mahalla bo‘yicha mavzuli qatlamlar: aholi, bog‘chalar, issiqlik, o‘simlik, suv va xavf omillari, 2015–2035.')
    return app.response_class(with_seo(Path('web/atlas.html').read_text().replace('<title>Ochiq Mahalla</title>', head, 1), '/xarita'), mimetype='text/html')

@app.get('/mahalla')
@app.get('/mahalla/')
def mahalla_index():
    """Choose a mahalla: search by name, region > district > mahalla, or the national map."""
    title = 'Mahalla pasportlari · Ochiq Mahalla'
    return with_seo(Path('web/mahalla.html').read_text().replace('<title>Ochiq Mahalla</title>', f'<title>{title}</title>' + preview_tags(title, '9 471 ta mahalla pasporti: nomi bo‘yicha qidiring, hudud va tuman bo‘yicha tanlang yoki xaritadan toping.')), '/mahalla')

@app.get('/mahalla/<identifier>')
def mahalla_page(identifier):
    """Stand-alone, shareable digital passport. The shell is static; data loads per district."""
    code = passport_ids().get(identifier)
    if not code:
        abort(404)
    row = passport_district(code)['mahallas'][identifier]
    meta = passport_meta()
    district, region_key = meta['districts'][code][:2]
    region = meta['regions'].get(region_key, '')
    name = row[0].replace('ʻ', '‘')
    pop_i = [i['key'] for i in meta['indicators']].index('population_2026_conditional')
    pop = row[1][pop_i] if row[1][pop_i] is not None else None
    pop_s = f'{int(round(pop, -2 if pop >= 1000 else -1)):,}'.replace(',', '\u00a0') if pop else None
    area = f'{row[5]:.2f}'.replace('.', ',') if isinstance(row[5], (int, float)) else None
    lang = page_lang()
    cname, cdist, creg = uz_cyr(name), uz_cyr(district), uz_cyr(region)
    if lang == 'ru':
        title = f'Махалля «{cname}», {cdist} — паспорт · Ochiq Mahalla'
        lead = f'Махалля «{cname}» ({cdist}, {creg})' + (f': население около {pop_s} чел. (2026)' if pop_s else '') + (f', площадь {area} км²' if area else '') + '. Школы, детские сады, медучреждения и инициативный бюджет — в сравнении с районом и страной.'
    elif lang == 'en':
        title = f'{name} mahalla, {district} — profile · Ochiq Mahalla'
        lead = f'{name} mahalla ({district}, {region})' + (f': population about {pop_s} (2026)' if pop_s else '') + (f', area {area} km²' if area else '') + '. Schools, kindergartens, health facilities and participatory-budget projects, compared with the district and the country.'
    else:
        title = f'{name} mahallasi, {district} — pasport · Ochiq Mahalla'
        lead = f'{name} mahallasi ({district}, {region})' + (f': aholisi taxminan {pop_s} kishi (2026)' if pop_s else '') + (f', maydoni {area} km²' if area else '') + '. Maktablar, bog‘chalar, tibbiyot muassasalari va tashabbusli budjet loyihalari — tuman va respublika bilan solishtirilgan.'
        if lang == 'uzc':
            title, lead = uz_cyr(title), uz_cyr(lead)
        elif cname != name:
            lead = lead.replace(f'{name} mahallasi (', f'{name} ({cname}) mahallasi (', 1)
        if lang == 'uz':  # 2026 Latin alphabet, as the page itself shows
            import uzscript
            title, lead = uzscript.convert(title, 'uz'), uzscript.convert(lead, 'uz')
    root = request.url_root.rstrip('/')
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'Place', 'name': name, 'alternateName': cname,
                     'url': root + '/mahalla/' + identifier, 'description': lead,
                     'containedInPlace': {'@type': 'AdministrativeArea', 'name': district, 'alternateName': cdist,
                                          'containedInPlace': {'@type': 'AdministrativeArea', 'name': region}}}, ensure_ascii=False)
    html = with_seo(Path('web/mahalla.html').read_text(), '/mahalla/' + identifier)
    # A plain summary in the page itself, for search engines that do not run scripts; the app replaces it on load.
    summary = f'<h1>{escape(title.split(" — ")[0])}</h1><p>{escape(lead)}</p><p class="om-loading">…</p>'
    return (html.replace('<title>Ochiq Mahalla</title>', f'<title>{escape(title)}</title>' + preview_tags(escape(title), escape(lead))
                         + '<script type="application/ld+json">' + ld.replace('</', '<\\/') + '</script>')
                .replace('<p class="om-loading">…</p>', summary, 1)
                .replace('data-mahalla=""', f'data-mahalla="{escape(identifier)}" data-district="{escape(code)}"'))

@lru_cache(maxsize=1)
def research_index():
    return json.loads(Path('research_index.json').read_text())

@app.get('/research/<identifier>')
def research_record(identifier):
    index = research_index()
    hit = index['rows'].get(identifier)
    if not hit:
        abort(404)
    with open('stage8_context.csv', 'rb') as f:
        f.seek(hit[0])
        line = f.read(hit[1]).decode('utf-8').rstrip('\r')
    return next(csv.DictReader([index['header'], line]))

@app.get('/planning-qr')
def planning_qr():
    from reportlab.graphics.barcode import createBarcodeDrawing
    from urllib.parse import urlencode
    lang = request.args.get('lang')
    m, district = request.args.get('m'), request.args.get('district')
    if lang not in ('uz', 'uzc', 'ru', 'en', 'kaa') or (m is None) == (district is None):
        abort(400)
    if not re.fullmatch(r'[0-9]{6,7}' if m is not None else r'[0-9]{7}(?:\+[0-9]{7})?', m if m is not None else district):
        abort(400)
    params = {'report': 1, 'lang': lang, 'm' if m else 'district': m or district}
    if m and 'service' in request.args:
        service, km = request.args['service'], request.args.get('km', '1')
        if service not in ('school', 'clinic') or km not in ('1', '2', '3'):
            abort(400)
        params.update(service=service, km=km)
    url = request.url_root.rstrip('/') + '/investitsiya?' + urlencode(params)  # same host as the page, like /qr
    return small_svg(createBarcodeDrawing('QR', value=url, width=144, height=144).asString('svg'))


@app.get('/qr')
def page_qr():
    """QR code for a passport link on this site (only /mahalla/ paths, so it cannot point elsewhere)."""
    from reportlab.graphics.barcode import createBarcodeDrawing
    path = request.args.get('path', '')
    if not path.startswith('/mahalla/') or len(path) > 200 or '//' in path:
        abort(400)
    qr = createBarcodeDrawing('QR', value=request.url_root.rstrip('/') + path, width=110, height=110)
    return small_svg(qr.asString('svg'))


def small_svg(svg):
    """QR codes are verbose SVG (~45 KB): send them compressed and let browsers keep them for a day."""
    body = svg if isinstance(svg, bytes) else svg.encode()
    response = app.response_class(body, mimetype='image/svg+xml')
    if 'gzip' in request.headers.get('Accept-Encoding', ''):
        response.set_data(gzip.compress(body, 6))
        response.headers['Content-Encoding'] = 'gzip'
        response.headers['Vary'] = 'Accept-Encoding'
    response.headers['X-Cacheable'] = '1'
    return response

@app.get('/view-qr')
def view_qr():
    from reportlab.graphics.barcode import createBarcodeDrawing
    if request.args.get('view') != '1' or len(request.query_string) > 1400:
        abort(400)
    target = request.url_root + '?' + request.query_string.decode('ascii')
    qr = createBarcodeDrawing('QR', value=target, width=110, height=110)
    return app.response_class(qr.asString('svg'), mimetype='image/svg+xml')
