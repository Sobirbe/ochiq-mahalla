"""Turn the built Flask site into plain files for GitHub Pages (run after the data steps; see build.sh).

SITE_URL   public address, e.g. https://sobirbe.github.io/ochiq-mahalla (a custom domain later)
PREVIEW=1  ask search engines not to index this copy while the main site is elsewhere
"""
import json
import os
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, '.')
os.environ.update(SMOKE='1', AIR_KEEPER='0')
import pdf_passport  # noqa: E402
from app import app, passport_ids  # noqa: E402

SITE_URL = os.environ.get('SITE_URL', 'https://sobirbe.github.io/ochiq-mahalla').rstrip('/')
BASE = urlsplit(SITE_URL).path.rstrip('/')
PREVIEW = os.environ.get('PREVIEW', '1') == '1'
OUT = Path('_site')
# A root-relative address of this site, at the start of a string or url(): it needs the folder name in front.
LINK = re.compile(r'''(["'`(])/(?=assets/|mahalla(?![\w-])|haqida(?![\w-])|\?lang)''')


def rebase(text):
    text = LINK.sub(lambda m: m.group(1) + BASE + '/', text)
    return text.replace('href="/"', f'href="{BASE}/"').replace("q('/')", f"q('{BASE}/')")


def page(html):
    head = f'<script>window.OM_BASE={json.dumps(BASE)}</script><script src="/assets/static.js"></script><script src="/assets/print.js"></script>'
    if PREVIEW:
        head += '<meta name="robots" content="noindex">'
    return rebase(html.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + head, 1))


def write(name, text):
    path = OUT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8')


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    shutil.copytree('web', OUT / 'assets', ignore=shutil.ignore_patterns('*.gz', '*.html'))
    for name in ('static.js', 'print.js'):
        shutil.copy('static_site/' + name, OUT / 'assets' / name)
    # Wording of the printed passport comes from the server's PDF builder, so there is one source for it.
    regions = pdf_passport.REGION_CODE
    names = {code: [' '.join(x.split()) for x in n] for code, n in pdf_passport._official_names().items()}
    write('assets/printdata.json', json.dumps({'T': pdf_passport.T, 'cats': pdf_passport.BCAT, 'regions': regions, 'names': names}, ensure_ascii=False))
    for path in (OUT / 'assets').rglob('*'):
        if path.suffix in ('.js', '.css') and path.parent.name not in ('leaflet', 'vendor'):
            path.write_text(rebase(path.read_text(encoding='utf-8')), encoding='utf-8')
    client = app.test_client()

    def get(url):
        response = client.get(url, base_url=SITE_URL + '/')
        assert response.status_code == 200, (url, response.status_code)
        return response.get_data(as_text=True)

    write('index.html', page(get('/')))
    write('haqida.html', page(get('/haqida')))
    ids = list(passport_ids())
    for mid in ids:
        write(f'mahalla/{mid}.html', page(get('/mahalla/' + mid)))
    write('sitemap.xml', get('/sitemap.xml'))
    write('robots.txt', f'User-agent: *\nSitemap: {SITE_URL}/sitemap.xml\n')
    write('.nojekyll', '')
    # Old addresses: retired pages go to the home page, old directory links to the passport (language kept).
    write('404.html', f'''<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Ochiq Mahalla</title>
<script>(function(){{var q=new URLSearchParams(location.search),l=q.get('lang'),m=q.get('mahalla'),
s=/^(uz|uzc|ru|en|kaa)$/.test(l)?'?lang='+l:'',base={json.dumps(BASE)};
location.replace(base+(/^[0-9]+$/.test(m)&&location.pathname.indexOf('/malumotlar')>-1?'/mahalla/'+m:'/')+s)}})()</script>
<p><a href="{BASE}/">Ochiq Mahalla</a></p>''')
    size = sum(p.stat().st_size for p in OUT.rglob('*') if p.is_file())
    print(f'Static site: {len(ids)} passports, {size / 1e6:.0f} MB, base "{BASE}"')
    assert size < 1e9, 'GitHub Pages allows 1 GB'


if __name__ == '__main__':
    main()
