"""Privacy-friendly usage statistics and the contact form.

Page views are counted on the server for HTML pages only. Nothing identifies a visitor: no cookies, no IP
addresses and no user agents are stored. A daily visitor key is a SHA-256 of (IP, user agent, a random salt
for that day, deleted the next day); it is used to count distinct visitors per day and the raw values
are never written. Known bots are not counted.

Storage is SQLite in $DATA_DIR (a Fly.io volume mounted at /data in production). Without $DATA_DIR the database lives in
/tmp and is lost on every deploy. The owner reads both statistics and contact messages at
/admin?token=$ADMIN_TOKEN; without $ADMIN_TOKEN the admin page is disabled.
"""
import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import threading
from datetime import date, datetime, timedelta, timezone
from html import escape
from urllib.parse import urlparse

DATA_DIR = os.environ.get('DATA_DIR') or '/tmp/ochiq-mahalla-data'
DB = os.path.join(DATA_DIR, 'site.sqlite3')
BOTS = re.compile(r'bot|crawl|spider|slurp|preview|fetch|monitor|curl|wget|python|headless|lighthouse|facebookexternalhit|embedly|whatsapp|telegram', re.I)
PAGES = re.compile(r'^/(|malumotlar|xarita|haqida|metodologiya|bogchalar|maktablar|yuklash|yangiliklar|tibbiyot-xaritasi|ogohlantirish|taqqoslash|tuman(/[0-9+]+)?|hudud(/[a-z_]+)?|mahalla(/[0-9]+)?)$')
_lock = threading.Lock()
_salt = {}


def db():
    os.makedirs(DATA_DIR, exist_ok=True)
    con = sqlite3.connect(DB, timeout=5)
    con.execute('PRAGMA journal_mode=WAL')
    con.executescript('''
        CREATE TABLE IF NOT EXISTS views (day TEXT, page TEXT, lang TEXT, ref TEXT, device TEXT, visitor TEXT);
        CREATE INDEX IF NOT EXISTS views_day ON views(day);
        CREATE TABLE IF NOT EXISTS messages (at TEXT, name TEXT, org TEXT, email TEXT, topic TEXT, body TEXT, lang TEXT, page TEXT);
    ''')
    return con


def _daily_salt():
    """One random salt per day shared by all server processes; the previous day's salt is deleted, so
    visitor keys cannot be linked across days or recomputed later."""
    today = date.today().isoformat()
    with _lock:
        if today in _salt:
            return _salt[today]
    con = db()
    with con:
        con.execute('CREATE TABLE IF NOT EXISTS salt (day TEXT PRIMARY KEY, value BLOB)')
        con.execute('DELETE FROM salt WHERE day<>?', (today,))
        con.execute('INSERT OR IGNORE INTO salt VALUES (?,?)', (today, secrets.token_bytes(16)))
        value = con.execute('SELECT value FROM salt WHERE day=?', (today,)).fetchone()[0]
    con.close()
    with _lock:
        _salt.clear()
        _salt[today] = value
    return value


def _visitor(ip, ua):
    return hashlib.sha256(_daily_salt() + f'{ip}|{ua}'.encode()).hexdigest()[:16]


def page_group(path):
    """Group mahalla and district pages so the report lists sections, not 9,471 rows."""
    if path.startswith('/mahalla/'):
        return '/mahalla/*'
    if path.startswith('/tuman/'):
        return '/tuman/*'
    return path or '/'


def record(request, response):
    try:
        if request.method != 'GET' or response.status_code != 200 or not response.mimetype == 'text/html':
            return
        if not PAGES.match(request.path):
            return
        ua = request.headers.get('User-Agent', '')
        if not ua or BOTS.search(ua) or request.headers.get('Purpose') == 'prefetch':
            return
        ref = urlparse(request.headers.get('Referer', '')).hostname or ''
        if ref and ref == request.host.split(':')[0]:
            ref = ''
        lang = request.args.get('lang', '')[:2]
        device = 'mobile' if re.search(r'Mobi|Android|iPhone', ua) else 'desktop'
        ip = request.headers.get('X-Forwarded-For', request.remote_addr or '').split(',')[0].strip()
        con = db()
        with con:
            con.execute('INSERT INTO views VALUES (?,?,?,?,?,?)',
                        (date.today().isoformat(), request.path, lang, ref[:80], device, _visitor(ip, ua)))
        con.close()
    except Exception:  # statistics must never break a page
        pass


TOPICS = {'analysis', 'data', 'report', 'error', 'partnership', 'pilot', 'other'}
_recent = {}


def contact(form, request):
    """Validate and store a contact message. Returns (ok, error_code)."""
    if form.get('website'):  # honeypot field, hidden from people
        return True, None
    name, email, body = (form.get(k, '').strip() for k in ('name', 'email', 'message'))
    org, topic = form.get('org', '').strip(), form.get('topic', 'other')
    if topic == 'error':  # error reports from passports and the map: name and e-mail are optional
        name = name or 'Anonim'
        if email and not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email):
            return False, 'invalid'
        if not body:
            return False, 'invalid'
    elif not name or not body or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email):
        return False, 'invalid'
    if len(name) > 120 or len(org) > 160 or len(email) > 160 or len(body) > 5000 or topic not in TOPICS:
        return False, 'invalid'
    ip = request.headers.get('X-Forwarded-For', request.remote_addr or '').split(',')[0].strip()
    key = _visitor(ip, request.headers.get('User-Agent', ''))
    now = datetime.now(timezone.utc)
    with _lock:
        stamps = [t for t in _recent.get(key, []) if now - t < timedelta(hours=1)]
        if len(stamps) >= 5:
            return False, 'rate'
        _recent[key] = stamps + [now]
    con = db()
    with con:
        con.execute('INSERT INTO messages VALUES (?,?,?,?,?,?,?,?)',
                    (now.strftime('%Y-%m-%d %H:%M UTC'), name, org, email, topic, body, form.get('lang', '')[:2], form.get('page', '')[:200]))
    con.close()
    return True, None


def authorised(token):
    expected = os.environ.get('ADMIN_TOKEN', '')
    return bool(expected) and hmac.compare_digest(token or '', expected)


def admin_html(days=30, token=''):
    con = db()
    since = (date.today() - timedelta(days=days - 1)).isoformat()
    q = lambda sql, *a: con.execute(sql, a).fetchall()
    daily = q('SELECT day, COUNT(*), COUNT(DISTINCT visitor) FROM views WHERE day>=? GROUP BY day ORDER BY day', since)
    total = q('SELECT COUNT(*), COUNT(DISTINCT day||visitor) FROM views WHERE day>=?', since)[0]
    pages = {}
    for path, n in q('SELECT page, COUNT(*) FROM views WHERE day>=? GROUP BY page', since):
        pages[page_group(path)] = pages.get(page_group(path), 0) + n
    top_m = q("SELECT page, COUNT(*) c FROM views WHERE day>=? AND page LIKE '/mahalla/%' GROUP BY page ORDER BY c DESC LIMIT 10", since)
    refs = q("SELECT ref, COUNT(*) c FROM views WHERE day>=? AND ref<>'' GROUP BY ref ORDER BY c DESC LIMIT 15", since)
    langs = q('SELECT lang, COUNT(*) c FROM views WHERE day>=? GROUP BY lang ORDER BY c DESC', since)
    devices = q('SELECT device, COUNT(*) c FROM views WHERE day>=? GROUP BY device ORDER BY c DESC', since)
    msgs = q('SELECT at, name, org, email, topic, body, lang, page FROM messages ORDER BY rowid DESC LIMIT 200')
    con.close()
    e = lambda x: escape(str(x))
    peak = max([d[1] for d in daily] or [1])
    rows = ''.join(f'<tr><td>{e(d)}</td><td class=n>{v}</td><td class=n>{u}</td><td><i style="width:{100 * v / peak:.0f}%"></i></td></tr>' for d, v, u in daily)
    table = lambda items, head: '<table><tr>' + ''.join(f'<th>{h}</th>' for h in head) + '</tr>' + ''.join(
        '<tr>' + ''.join(f'<td{" class=n" if isinstance(c, int) else ""}>{e(c)}</td>' for c in r) + '</tr>' for r in items) + '</table>'
    msg_html = ''.join(f'<article><header><b>{e(m[1])}</b> · {e(m[2]) or "—"} · <a href="mailto:{e(m[3])}">{e(m[3])}</a> · {e(m[4])} · {e(m[0])}</header><p>{e(m[5])}</p><small>{e(m[7])} {e(m[6])}</small></article>' for m in msgs) or '<p>No messages yet.</p>'
    store = 'persistent volume' if os.environ.get('DATA_DIR') else 'temporary storage (reset on every deploy: set DATA_DIR to a persistent volume)'
    return f'''<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Ochiq Mahalla · admin</title>
<style>body{{font:14px/1.5 Inter,system-ui,sans-serif;margin:24px;color:#13302A;max-width:1100px}}h1{{font-size:22px}}h2{{font-size:16px;margin-top:28px}}
table{{border-collapse:collapse;margin:8px 0}}td,th{{border-bottom:1px solid #DCE4DD;padding:4px 10px;text-align:left}}.n{{text-align:right}}
article p{{white-space:pre-wrap}}td i{{display:block;height:8px;background:#0F5A4A;border-radius:4px;min-width:2px;width:0}}td:last-child{{width:260px}}
article{{border:1px solid #DCE4DD;border-radius:8px;padding:10px 12px;margin:8px 0}}article p{{white-space:pre-wrap;margin:6px 0}}small{{color:#55665F}}
.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}}</style></head><body>
<h1>Ochiq Mahalla · usage and messages</h1><p>Last {days} days: <b>{total[0]}</b> page views, <b>{total[1]}</b> visitor-days. Storage: {store}.</p>
<h2>By day</h2><table><tr><th>Day</th><th>Views</th><th>Visitors</th><th></th></tr>{rows}</table>
<div class=grid><div><h2>Sections</h2>{table(sorted(pages.items(), key=lambda x: -x[1]), ("Page", "Views"))}</div>
<div><h2>Most viewed mahallas</h2>{table(top_m, ("Page", "Views"))}</div>
<div><h2>Referrers</h2>{table(refs, ("Site", "Views"))}</div>
<div><h2>Language and device</h2>{table(langs, ("Lang", "Views"))}{table(devices, ("Device", "Views"))}</div></div>
<h2>Contact messages ({len(msgs)})</h2><p><a href="/admin/messages.csv?token={e(token)}">All messages (CSV)</a> · <a href="/admin/messages.csv?topic=error&amp;token={e(token)}">Error reports only (CSV)</a></p>{msg_html}</body></html>'''
