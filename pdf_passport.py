"""A4 mahalla passport PDF in the site's design (Uzbek, Russian or English).

Same scope as the passport page (Dec 2026): key figures, a large street map and satellite view with schools,
kindergartens and health facilities, then schools,
kindergartens, health care and the participatory budget. The research indicators (climate, environment,
hazards, district economy, early-warning signals) are not in the PDF. The footer on every page states that
mahalla figures are estimates derived from official district data, not official mahalla statistics.
"""
import io
import json
from functools import lru_cache
from pathlib import Path

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode import createBarcodeDrawing
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

FONT_DIR = Path('/usr/share/fonts/truetype/dejavu')
W, H = 595.28, 841.89
M = 36
# The site's palette (web/theme.css): ink, muted grey, rules, red accent.
INK, MUTED, LINE, BRAND, LIME, ACCENT, BG = (HexColor(c) for c in
    ('#121212', '#595959', '#D6D6D6', '#121212', '#B3261E', '#B3261E', '#F4F4F4'))
BADGE = {'official': '#1b64be', 'allocated': '#1b64be', 'satellite': '#0F7A6B', 'model': '#6a4ce2', 'scenario': '#b4572a', 'experimental': '#9a6b00'}
LANGS = ('uz', 'ru', 'en')  # 'uzc' (Uzbek Cyrillic) is served through set_script()

T = {
    'kicker': ('Mahalla pasporti', 'Паспорт махалли', 'Mahalla passport'),
    'pop': ('Taxminiy aholi, 2026', 'Оценка населения, 2026', 'Estimated population, 2026'),
    'change': ('O‘zgarish 2020–25', 'Изменение 2020–25', 'Change 2020–25'),
    'veg': ('O‘simlik qoplami', 'Растительность', 'Vegetation cover'),
    'hot': ('Issiq kunlar, 2025', 'Жаркие дни, 2025', 'Hot days, 2025'),
    'kids': ('Bolalar 3–5 yosh', 'Дети 3–5 лет', 'Children aged 3–5'),
    'signals': ('Erta ogohlantirish signallari', 'Сигналы раннего предупреждения', 'Early-warning signals'),
    'none': ('Signal yo‘q', 'Сигналов нет', 'No signals'),
    'peers': ('O‘xshash mahallalar', 'Похожие махалли', 'Similar mahallas'),
    'map': ('Joylashuv (tuman ichida)', 'Расположение (в районе)', 'Location (within the district)'),
    'ind': ('Ko‘rsatkich', 'Показатель', 'Indicator'),
    'val': ('Qiymat', 'Значение', 'Value'),
    'pct': ('Respublika persentili', 'Процентиль по стране', 'National percentile'),
    'dmed': ('Tuman medianasi', 'Медиана района', 'District median'),
    'nmed': ('Respublika medianasi', 'Медиана по стране', 'National median'),
    'type': ('Turi', 'Тип', 'Type'),
    'all': ('Barcha ko‘rsatkichlar', 'Все показатели', 'All indicators'),
    'foot': ('Bu tadqiqot loyihasi: model va sun’iy yo‘ldosh asosidagi baholar mahallalar bo‘yicha rasmiy statistika emas. Mahalla chegaralari rasmiy emas.',
             'Исследовательский проект: модельные и спутниковые оценки, не официальная статистика махаллей. Границы махаллей не официальные.',
             'Research project: modelled and satellite estimates, not official mahalla statistics. Mahalla boundaries are not official.'),
    'kidsnote': ('Tuman bo‘yicha rasmiy son (SIAT, 2026), mahallaga aholi ulushiga qarab taqsimlangan.',
                 'Официальное число по району (SIAT, 2026), распределено по доле населения.',
                 'Official district count (SIAT, 2026), allocated by population share.'),
    'popnote': ('SIAT, taqsimlangan', 'SIAT, распределено', 'SIAT, allocated'),
    'sources': ('Manbalar: SIAT, GHSL, WorldPop, ERA5-Land, CHIRPS, MODIS, Landsat, Sentinel-2, TerraClimate, MERRA-2, CMIP6, Aqueduct, JRC, OpenStreetMap. Har bir ko‘rsatkich izohi: /metodologiya',
                'Источники: SIAT, GHSL, WorldPop, ERA5-Land, CHIRPS, MODIS, Landsat, Sentinel-2, TerraClimate, MERRA-2, CMIP6, Aqueduct, JRC, OpenStreetMap. Пояснения к каждому показателю: /metodologiya',
                'Sources: SIAT, GHSL, WorldPop, ERA5-Land, CHIRPS, MODIS, Landsat, Sentinel-2, TerraClimate, MERRA-2, CMIP6, Aqueduct, JRC, OpenStreetMap. Notes on every indicator: /metodologiya'),
    'page': ('bet', 'стр.', 'page'),
    'na': ('ma’lumot yo‘q', 'нет данных', 'no data'),
    'ineligible': ('sifat talabiga javob bermaydi', 'не прошло проверку', 'not eligible'),
}
EVIDENCE = {'official': ('Rasmiy', 'Офиц.', 'Official'), 'allocated': ('Rasmiy, taqsim.', 'Офиц., распр.', 'Official, alloc.'), 'satellite': ('Sun’iy y.', 'Спутник', 'Satellite'),
            'model': ('Model', 'Модель', 'Model'), 'scenario': ('Ssenariy', 'Сценарий', 'Scenario')}
GROUPS = [('demo', ('Aholi', 'Население', 'Population')), ('env', ('Harorat va o‘simlik', 'Температура и растительность', 'Heat & vegetation')),
          ('climate', ('Iqlim va suv', 'Климат и вода', 'Climate & water')), ('hazard', ('Xavf omillari', 'Факторы риска', 'Hazards')),
          ('district', ('Tuman iqtisodiyoti', 'Экономика района', 'District economy')), ('future', ('2035 ssenariylari', 'Сценарии 2035', '2035 scenarios')),
          ('alt', ('20 m tanlama', 'Выборка 20 м', '20 m sample'))]
UNITS = {'people': ('kishi', 'чел.', 'people'), 'days': ('kun', 'дн.', 'days'), 'days/year': ('kun/yil', 'дн./год', 'days/yr'),
         'mm/year': ('mm/yil', 'мм/год', 'mm/yr'), 'per 1000': ('/1000', '/1000', '/1,000'), 'pp': ('f.b.', 'п.п.', 'pp'), 'C': ('°C', '°C', '°C'),
         'm2': ('m²', 'м²', 'm²'), 'ug/m3': ('µg/m³', 'мкг/м³', 'µg/m³'), 'km': ('km', 'км', 'km'), 'UZS': ('so‘m', 'сум', 'UZS'),
         '%': ('%', '%', '%'), 'fraction': ('%', '%', '%'), 'mm': ('mm', 'мм', 'mm'), 'm': ('m', 'м', 'm'), 'index': ('', '', '')}


def fonts():
    for name, file in (('OM', 'DejaVuSans.ttf'), ('OM-Bold', 'DejaVuSans-Bold.ttf')):
        if name not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont(name, str(FONT_DIR / file)))


def number(v, digits, li):
    s = f'{v:,.{digits}f}'
    return s if li == 2 else s.replace(',', ' ').replace('.', ',')


def fmt(v, unit, li):
    if v is None:
        return '—'
    x = v * 100 if unit == 'fraction' else v
    a = abs(x)
    d = 0 if unit in ('people', 'UZS', 'm2', 'm') or a >= 100 else 2 if unit == 'index' else 1
    u = UNITS.get(unit, (unit, unit, unit))[li]
    return number(x, d, li) + (' ' + u if u else '')


# Official district totals (SIAT) split among mahallas: official at district level, an allocation below it.
ALLOCATED = {'population_2026_conditional'}


def kind(ind):
    if ind['key'] in ALLOCATED:
        return 'allocated'
    if ind['group'] == 'future' or ind['evidence'] == 'climate model ensemble':
        return 'scenario'
    if ind['evidence'] == 'official-source district context':
        return 'official'
    return 'satellite' if ind['evidence'] == 'satellite-derived' else 'model'


@lru_cache(maxsize=1)
def kids_index():
    names = json.loads(Path('web/atlas/names.json').read_text())
    rows = json.loads(Path('web/atlas/kids.json').read_text())['rows']
    return {n[0]: r for n, r in zip(names, rows)}


import threading
import uzscript
_SCRIPT = threading.local()  # per request: None, 'uz' (2026 Latin) or 'uzc' (Cyrillic)


def set_script(lang):
    """Uzbek PDFs are written in the 1995 Latin strings; text() converts them to the requested script."""
    _SCRIPT.mode = lang if lang in ('uz', 'uzc') else None
    return 'uz' if lang == 'uzc' else lang


def text(c, x, y, s, size=9, font='OM', color=INK, anchor='l'):
    s = uzscript.convert(s, getattr(_SCRIPT, 'mode', None))
    c.setFont(font, size)
    c.setFillColor(color)
    (c.drawRightString if anchor == 'r' else c.drawCentredString if anchor == 'c' else c.drawString)(x, y, s)


def fit(s, size, width, font='OM'):
    """Trim a string with an ellipsis so it fits the width."""
    if pdfmetrics.stringWidth(s, font, size) <= width:
        return s
    while s and pdfmetrics.stringWidth(s + '…', font, size) > width:
        s = s[:-1]
    return s.rstrip() + '…'


def wrap(s, size, width, font='OM'):
    words, lines, cur = s.split(), [], ''
    for w in words:
        nxt = (cur + ' ' + w).strip()
        if pdfmetrics.stringWidth(nxt, font, size) <= width:
            cur = nxt
        else:
            lines.append(cur)
            cur = w
    return lines + ([cur] if cur else [])


def mini_map(c, x, y, w, h, boundary_path, mid):
    """Draw the district's mahallas in grey and this mahalla in accent, fitted into the box."""
    feats = json.loads(Path(boundary_path).read_text())['features']
    polys = lambda f: [f['geometry']['coordinates']] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates']
    pts = [p for f in feats for poly in polys(f) for p in poly[0]]
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    k = 0.75  # approximate cos(latitude) so shapes keep their proportions
    s = min((w - 12) / ((x1 - x0) * k or 1), (h - 12) / ((y1 - y0) or 1))
    ox = x + (w - (x1 - x0) * k * s) / 2
    oy = y + (h - (y1 - y0) * s) / 2
    c.setLineJoin(1)
    for f in sorted(feats, key=lambda f: str(f['properties']['id']) == mid):
        me = str(f['properties']['id']) == mid
        c.setFillColor(ACCENT if me else HexColor('#E7EDE6'))
        c.setStrokeColor(HexColor('#0B1F19') if me else white)
        c.setLineWidth(1.2 if me else 0.4)
        for poly in polys(f):
            path, last = c.beginPath(), None
            for j, (px, py, *_) in enumerate(poly[0]):
                X, Y = ox + (px - x0) * k * s, oy + (py - y0) * s
                if last and abs(X - last[0]) + abs(Y - last[1]) < 0.6:
                    continue
                path.moveTo(X, Y) if last is None else path.lineTo(X, Y)
                last = (X, Y)
            path.close()
            c.drawPath(path, fill=1, stroke=1)



# ---------- large maps: street map and satellite view of the mahalla, with schools, kindergartens and health facilities ----------
import math
import os
import threading as _th
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen

TILE_SRC = {
    'map': ('https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap contributors'),
    'sat': ('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 'Imagery © Esri, Maxar, Earthstar Geographics'),
}
TILE_CACHE = Path(os.environ.get('DATA_DIR', '/tmp'), 'tilecache')
UA = 'OchiqMahalla/1.0 (mahalla passport PDF; s.shukurov@imrs.uz)'
SCHOOL_C, KG_C = '#C62828', '#6A4CE2'
HCOL = {'family': '#1E7A5A', 'doctors': '#4E9E7E', 'clinic': '#3A7DBE', 'hospital': '#1F4E8C', 'specialist': '#7A7F87'}


def _merc(lon, lat, z):
    n = 256 * 2 ** z
    x = (lon + 180) / 360 * n
    s = math.sin(math.radians(max(-85, min(85, lat))))
    return x, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n


def _tile(kind, z, x, y):
    path = TILE_CACHE / kind / str(z) / str(x) / f'{y}.img'
    if path.is_file():
        return path.read_bytes()
    url = TILE_SRC[kind][0].format(z=z, x=x, y=y)
    try:
        data = urlopen(Request(url, headers={'User-Agent': UA}), timeout=6).read()
    except Exception:
        return None
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    except OSError:
        pass
    return data


def basemap(kind, bbox, wpx, hpx):
    """Stitch web tiles covering exactly bbox (lon0, lat0, lon1, lat1) at the largest zoom that stays within about wpx×hpx pixels.
    Returns (PIL image or None, z, origin, size in pixels)."""
    from PIL import Image
    lon0, lat0, lon1, lat1 = bbox
    z = 17
    while z > 5:
        x0, y1 = _merc(lon0, lat0, z)
        x1, y0 = _merc(lon1, lat1, z)
        if (x1 - x0) <= wpx * 1.05 and (y1 - y0) <= hpx * 1.05:
            break
        z -= 1
    x0, y1 = _merc(lon0, lat0, z)
    x1, y0 = _merc(lon1, lat1, z)
    ox, oy, wpx, hpx = x0, y0, max(1, x1 - x0), max(1, y1 - y0)
    tiles = [(tx, ty) for tx in range(int(ox // 256), int((ox + wpx) // 256) + 1) for ty in range(int(oy // 256), int((oy + hpx) // 256) + 1)]
    with ThreadPoolExecutor(8) as pool:
        got = list(pool.map(lambda t: _tile(kind, z, *t), tiles))
    if not any(got):
        return None, z, (ox, oy), (wpx, hpx)
    img = Image.new('RGB', (int(wpx), int(hpx)), (232, 227, 214))
    for (tx, ty), data in zip(tiles, got):
        if not data:
            continue
        try:
            t = Image.open(io.BytesIO(data)).convert('RGB')
        except Exception:
            continue
        img.paste(t, (int(tx * 256 - ox), int(ty * 256 - oy)))
    return img, z, (ox, oy), (wpx, hpx)


def _icon(c, X, Y, kind, color, size):
    """Map symbol as on the site: a coloured rounded square with a white glyph."""
    r = size / 2
    c.setFillColor(HexColor(color))
    c.setStrokeColor(white)
    c.setLineWidth(.8)
    c.roundRect(X - r, Y - r, size, size, size * .22, stroke=1, fill=1)
    c.setFillColor(white)
    c.setStrokeColor(white)
    if kind == 's':      # school: a small house
        p = c.beginPath()
        p.moveTo(X - r * .62, Y + r * .02); p.lineTo(X, Y + r * .62); p.lineTo(X + r * .62, Y + r * .02); p.close()
        c.drawPath(p, fill=1, stroke=0)
        c.rect(X - r * .42, Y - r * .55, r * .84, r * .6, stroke=0, fill=1)
    elif kind == 'h':    # health: a cross
        c.rect(X - r * .16, Y - r * .58, r * .32, r * 1.16, stroke=0, fill=1)
        c.rect(X - r * .58, Y - r * .16, r * 1.16, r * .32, stroke=0, fill=1)
    else:                # kindergarten: a child
        c.circle(X, Y + r * .34, r * .24, stroke=0, fill=1)
        p = c.beginPath()
        p.moveTo(X - r * .42, Y - r * .6); p.lineTo(X - r * .26, Y + r * .04); p.lineTo(X + r * .26, Y + r * .04); p.lineTo(X + r * .42, Y - r * .6); p.close()
        c.drawPath(p, fill=1, stroke=0)


def mahalla_map(c, kind, x, y, w, h, feats, mid, near, title):
    """One map panel: web tiles, district mahalla outlines (this one highlighted), facility symbols, attribution."""
    polys = lambda f: [f['geometry']['coordinates']] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates']
    me = next((f for f in feats if str(f['properties']['id']) == mid), None)
    if me is None:
        return
    pts = [p for poly in polys(me) for p in poly[0]]
    lon0, lon1 = min(p[0] for p in pts), max(p[0] for p in pts)
    lat0, lat1 = min(p[1] for p in pts), max(p[1] for p in pts)
    # Pad so the mahalla fills most of the panel, but never zoom in closer than ~1.2 km across.
    k = math.cos(math.radians((lat0 + lat1) / 2))
    span = max(lon1 - lon0, (lat1 - lat0) / k * (w / h), 0.012)
    cx, cy = (lon0 + lon1) / 2, (lat0 + lat1) / 2
    hw = span * 0.62
    hh = hw * k * (h / w)
    bbox = (cx - hw, cy - hh, cx + hw, cy + hh)
    img, z, (ox, oy), (pw, ph) = basemap(kind, bbox, w * 2.0, h * 2.0)  # up to ~2 image pixels per PDF point
    scale = pw / w
    text(c, x, y + h + 6, title, 9, 'OM-Bold')
    c.saveState()
    p = c.beginPath(); p.rect(x, y, w, h); c.clipPath(p, stroke=0, fill=0)
    c.setFillColor(HexColor('#E8E3D6'))
    c.rect(x, y, w, h, stroke=0, fill=1)
    if img is not None:
        from reportlab.lib.utils import ImageReader
        buf = io.BytesIO()
        img.save(buf, 'JPEG', quality=72, optimize=True)  # JPEG keeps the PDF small (a raw photo would be several MB)
        buf.seek(0)
        c.drawImage(ImageReader(buf), x, y, w, h)

    def XY(lon, lat):
        mx, my = _merc(lon, lat, z)
        return x + (mx - ox) / scale, y + h - (my - oy) / scale

    sat = kind == 'sat'
    c.setLineJoin(1)
    def visible(f):  # only mahallas whose outline reaches into the panel: keeps the PDF small
        q = [p for poly in polys(f) for p in poly[0]]
        return min(p[0] for p in q) < bbox[2] and max(p[0] for p in q) > bbox[0] and min(p[1] for p in q) < bbox[3] and max(p[1] for p in q) > bbox[1]
    for f in sorted((f for f in feats if visible(f)), key=lambda f: str(f['properties']['id']) == mid):
        mine = str(f['properties']['id']) == mid
        if mine:
            c.setStrokeColor(HexColor('#FFD23F' if sat else '#A3213D'))
            c.setFillColor(HexColor('#FFD23F' if sat else '#A3213D'), alpha=.10 if not sat else .06)
            c.setLineWidth(2.2)
        else:
            c.setStrokeColor(HexColor('#FFFFFF' if sat else '#2F4A63'), alpha=.85)
            c.setLineWidth(.7)
        for poly in polys(f):
            path, last = c.beginPath(), None
            for (px, py, *_) in poly[0]:
                X, Y = XY(px, py)
                if last and abs(X - last[0]) + abs(Y - last[1]) < .8:
                    continue
                path.moveTo(X, Y) if last is None else path.lineTo(X, Y)
                last = (X, Y)
            path.close()
            c.drawPath(path, fill=1 if mine else 0, stroke=1)
        c.setStrokeAlpha(1); c.setFillAlpha(1)
    if near and near.get('pts') and not sat:  # facility symbols only on the street map; the satellite view stays clean
        m = (near.get('m') or {}).get(mid) or {}
        inside = {x[0] for x in m.get('s', []) if x[2]} | {x[0] for g in (m.get('h') or {}).values() for x in g if x[2]} | {x[0] for x in m.get('k', []) if x[2]}
        group = {x[0]: g for g, rows in (m.get('h') or {}).items() for x in rows}
        order = sorted(range(len(near['pts'])), key=lambda i: i in inside)
        for i in order:
            lat, lon, t = near['pts'][i][:3]
            if not (bbox[0] < lon < bbox[2] and bbox[1] < lat < bbox[3]):
                continue
            X, Y = XY(lon, lat)
            col = SCHOOL_C if t == 's' else KG_C if t == 'k' else HCOL.get(group.get(i) or near['pts'][i][3], '#1E7A5A')
            _icon(c, X, Y, t, col, 9.5 if i in inside else 8)
    c.restoreState()
    c.setStrokeColor(LINE)
    c.setLineWidth(.6)
    c.rect(x, y, w, h, stroke=1, fill=0)
    att = TILE_SRC[kind][1] + ' · pdlpad/SOATO'
    tw = pdfmetrics.stringWidth(att, 'OM', 5.5) + 6
    c.setFillColor(white, alpha=.85)
    c.rect(x + w - tw, y, tw, 8, stroke=0, fill=1)
    c.setFillAlpha(1)
    text(c, x + w - 3, y + 2.3, att, 5.5, color=MUTED, anchor='r')


def map_legend(c, x, y, li):
    items = [('s', SCHOOL_C, ('Maktab', 'Школа', 'School')), ('h', HCOL['family'], ('Oilaviy poliklinika, QVP', 'Семейная поликлиника, СВП', 'Family clinic, rural post')),
             ('h', HCOL['clinic'], ('Poliklinika', 'Поликлиника', 'Polyclinic')), ('h', HCOL['hospital'], ('Shifoxona', 'Больница', 'Hospital')),
             ('k', KG_C, ('Bog‘cha (OSM)', 'Детсад (OSM)', 'Kindergarten (OSM)'))]
    for t, col, lab in items:
        _icon(c, x + 4, y + 3, t, col, 8)
        text(c, x + 11, y, lab[li], 7.5, color=INK)
        x += 18 + pdfmetrics.stringWidth(lab[li], 'OM', 7.5)
    return x


T.update({
    'area': ('Maydoni', 'Площадь', 'Area'),
    'dens': ('Aholi zichligi', 'Плотность населения', 'Population density'),
    'budget': ('Tashabbusli budjet', 'Инициативный бюджет', 'Participatory budget'),
    'popser': ('Aholi soni (1-yanvar)', 'Население (на 1 января)', 'Population (1 January)'),
    'mapv': ('Xarita', 'Схема', 'Map'),
    'satv': ('Sun’iy yo‘ldosh tasviri', 'Спутниковый снимок', 'Satellite view'),
    'maphint': ('Qizil (sun’iy yo‘ldoshda sariq) chegara — shu mahalla; ingichka chiziqlar — qo‘shni mahallalar. Belgilar faqat xaritada; kattaroqlari — mahalla hududidagi muassasalar. Bog‘chalar ro‘yxati to‘liq emas (OpenStreetMap).',
                'Красная (на спутнике — жёлтая) граница — эта махалля; тонкие линии — соседние махалли. Значки — только на схеме; крупные — учреждения на территории махалли. Список детсадов неполный (OpenStreetMap).',
                'Red outline (yellow on satellite): this mahalla; thin lines: neighbouring mahallas. Symbols (street map only): larger ones are facilities inside the mahalla. The kindergarten list is incomplete (OpenStreetMap).'),
    'proj': ('prognoz', 'прогноз', 'projection'),
    'popsrc': ('2015–2026: Statistika agentligining tuman bo‘yicha rasmiy aholisi, mahallalarga taqsimlangan. 2027–2035: BMT WPP 2024 asosidagi prognoz.',
               '2015–2026: официальное население района (Агентство статистики), распределённое по махаллям. 2027–2035: прогноз на основе WPP 2024 ООН.',
               '2015–2026: official district population (Statistics Agency) allocated to mahallas. 2027–2035: projection based on UN WPP 2024.'),
    'schools': ('Maktablar', 'Школы', 'Schools'),
    'school_line': ('7–13 yoshli bolalarning {a} qismi maktabgacha 1 km gacha, {b} qismi 2 km gacha piyoda yuradi; o‘rtacha yo‘l {m} km.',
                    '{a} детей 7–13 лет живут не дальше 1 км пешком от школы, {b} — не дальше 2 км; средний путь {m} км.',
                    '{a} of children aged 7–13 live within a 1 km walk of a school and {b} within 2 km; mean route {m} km.'),
    'school_na': ('Maktabgacha piyoda yo‘lni ishonchli baholab bo‘lmadi.', 'Пешую доступность школы надёжно оценить не удалось.', 'Walking access to school could not be estimated reliably.'),
    'inside': ('Mahalla hududida xaritada belgilangan maktablar: {n}.', 'Школ на территории махалли (по карте): {n}.', 'Schools mapped inside the mahalla: {n}.'),
    'kg': ('Bog‘chalar', 'Детские сады', 'Kindergartens'),
    'kg_line': ('3–5 yoshli bolalar: {n} (oraliq {lo}–{hi}). Bog‘cha qamrovi (3–7 yosh, {y}): {reg} — {cov}, respublika — {nat}, maqsad — 78%.',
                'Дети 3–5 лет: {n} (разброс {lo}–{hi}). Охват детсадами (3–7 лет, {y}): {reg} — {cov}, по стране — {nat}, цель — 78%.',
                'Children aged 3–5: {n} (range {lo}–{hi}). Pre-school coverage (ages 3–7, {y}): {reg} {cov}, national {nat}, target 78%.'),
    'health': ('Tibbiyot', 'Медицина', 'Health care'),
    'health_ok': ('Aholining {a} qismi xaritadagi birlamchi tibbiyot muassasasigacha 2 km, {b} qismi 5 km piyoda masofada yashaydi.',
                  '{a} жителей живут в пределах 2 км и {b} — 5 км пешком от первичного медучреждения на карте.',
                  '{a} of residents live within a 2 km walk and {b} within 5 km of a mapped primary-care facility.'),
    'health_na': ('Piyoda yo‘lni ishonchli baholab bo‘lmadi: tumanda xaritada {m} ta birlamchi tibbiyot nuqtasi bor, rasmiy ambulator muassasalar soni — {o}. Bu tibbiy yordam yo‘q degani emas.',
                  'Пешую доступность надёжно оценить нельзя: в районе на карте {m} точек первичной помощи при официальном числе амбулаторных учреждений {o}. Это не означает, что медпомощи нет.',
                  'Walking access cannot be estimated reliably: the district has {m} mapped primary-care points against {o} official outpatient facilities. This does not mean there is no health care.'),
    'bud_none': ('Bu mahalla uchun g‘olib loyiha topilmadi.', 'Проектов-победителей для этой махалли не найдено.', 'No winning projects found for this mahalla.'),
    'bud_line': ('{n} ta g‘olib loyiha, jami {s}. Summa — tasdiqlangan ajratma, sarflangan mablag‘ emas.',
                 'Проектов-победителей: {n}, всего {s}. Сумма — утверждённое выделение, а не расходы.',
                 '{n} winning project(s), {s} in total. Amounts are approved awards, not spending.'),
    'foot': ('Ochiq Mahalla tadqiqot loyihasi. Mahalla raqamlari tumanlar bo‘yicha rasmiy ma’lumotlardan olingan baho, rasmiy mahalla statistikasi emas. Mahalla chegaralari rasmiy emas.',
             'Исследовательский проект Ochiq Mahalla. Цифры по махаллям — оценки на основе официальных данных районов, а не официальная статистика махаллей. Границы махаллей не официальные.',
             'Ochiq Mahalla research project. Mahalla figures are estimates derived from official district data, not official mahalla statistics. Mahalla boundaries are not official.'),
    'sources': ('Manbalar: Statistika agentligi (SIAT), BMT WPP 2024, Giga (UNICEF–XEI), OpenStreetMap, Ochiq budjet portali, pdlpad/SOATO chegaralari (asl manbasi ko‘rsatilmagan, rasmiy emas).',
                'Источники: Агентство статистики (SIAT), WPP 2024 ООН, Giga (ЮНИСЕФ–МСЭ), OpenStreetMap, портал «Открытый бюджет», границы pdlpad/SOATO (исходный источник не указан, не официальные).',
                'Sources: Statistics Agency (SIAT), UN WPP 2024, Giga (UNICEF–ITU), OpenStreetMap, Open Budget portal, pdlpad/SOATO boundaries (original source not stated; not official).'),
})
BCAT = {'roads': ('Ichki yo‘llar', 'Внутренние дороги', 'Internal roads'), 'lighting': ('Ko‘cha yoritgichlari', 'Уличное освещение', 'Street lighting'),
        'water': ('Ichimlik suvi va oqava', 'Питьевая вода и канализация', 'Water and sewerage'), 'electricity': ('Elektr ta’minoti', 'Электроснабжение', 'Electricity'),
        'gas': ('Gaz ta’minoti', 'Газоснабжение', 'Gas'), 'schools': ('Maktablar', 'Школы', 'Schools'), 'preschools': ('Bog‘chalar', 'Детские сады', 'Preschools'),
        'education_other': ('Boshqa ta’lim muassasalari', 'Другие учебные заведения', 'Other education'), 'health': ('Tibbiyot muassasalari', 'Медучреждения', 'Health facilities'),
        'sports': ('Sport inshootlari', 'Спортивные объекты', 'Sports'), 'playgrounds': ('Bolalar maydonchalari', 'Детские площадки', 'Playgrounds'),
        'recreation': ('Dam olish maskanlari', 'Места отдыха', 'Recreation'), 'landscaping': ('Obodonlashtirish', 'Благоустройство', 'Landscaping'),
        'drainage': ('Ariq va zovurlar', 'Арыки и дренаж', 'Drainage'), 'community': ('Mahalla guzari', 'Махаллинский гузар', 'Community space'),
        'cemeteries': ('Qabristonlar', 'Кладбища', 'Cemeteries'), 'other': ('Boshqa', 'Другое', 'Other')}


REGION_CODE = {'samarqand': '1718', 'navoiy': '1712', 'andijon': '1703', 'buxoro': '1706', 'jizzax': '1708', 'qashqadaryo': '1710', 'namangan': '1714',
               'surxondaryo': '1722', 'sirdaryo': '1724', 'toshkent_city': '1726', 'toshkent_region': '1727', 'fargona': '1730', 'xorazm': '1733', 'qoraqalpogiston': '1735'}


@lru_cache(maxsize=1)
def _official_names():
    try:
        return {r['c']: r['n'] for r in json.loads(Path('web/population.json').read_text())}
    except (OSError, ValueError):
        return {}


def place_names(meta, code, region, li):
    """District and region names in the PDF's language: SIAT's full official region name; district: stored Uzbek name or official ru/en name."""
    dname, rname = meta['districts'][code][0], meta['regions'][region]
    N = _official_names()
    parts = code.split('+')
    if li and all(p in N for p in parts):
        dname = '; '.join(N[p][li] for p in parts)
    if REGION_CODE.get(region) in N:
        rname = ' '.join(N[REGION_CODE[region]][li].split())  # full official name, e.g. "Surxondaryo viloyati"
    return dname, rname


def money(v, li):
    unit = (('trln so‘m', 'трлн сум', 'trn UZS'), ('mlrd so‘m', 'млрд сум', 'bn UZS'), ('mln so‘m', 'млн сум', 'mn UZS'))
    if v >= 1e12:
        return number(v / 1e12, 2, li) + ' ' + unit[0][li]
    if v >= 1e9:
        return number(v / 1e9, 2, li) + ' ' + unit[1][li]
    return number(v / 1e6, 0, li) + ' ' + unit[2][li]


def share(v, li):
    return '—' if v is None else number(v, 0, li) + '%'


def build(meta, district_data, code, mid, lang, url):
    import site_scope
    fonts()
    lang = set_script(lang)
    li = LANGS.index(lang) if lang in LANGS else 0
    row = district_data['mahallas'][mid]
    name, area = row[0], row[5] if isinstance(row[5], (int, float)) else None
    dname, region = meta['districts'][code][:2]
    dname, rname = place_names(meta, code, region, li)
    pop = row[11] if len(row) > 11 and row[11] else None
    p26 = pop[2026 - 2015] if pop else None
    kid = kids_index().get(mid)
    projects = sorted((site_scope.budget(code).get('projects') or {}).get(mid) or [], key=lambda p: (-(p.get('y') or 0), -(p.get('grant') or 0)))
    total = sum(p.get('grant') or 0 for p in projects)
    out = io.BytesIO()
    c = Canvas(out, pagesize=(W, H))
    c.setTitle(f'{name} — Ochiq Mahalla')
    c.setAuthor('Ochiq Mahalla')
    page = [1]

    def footer():
        c.setStrokeColor(LINE)
        c.line(M, 40, W - M, 40)
        for j, line in enumerate(wrap(T['foot'][li], 7, W - 2 * M - 60)):
            text(c, M, 30 - 9 * j, line, 7, color=MUTED)
        text(c, W - M, 30, f'{T["page"][li]} {page[0]}', 7, color=MUTED, anchor='r')

    def room(y, need):
        if y - need < 60:
            footer(); c.showPage(); page[0] += 1
            return H - 50
        return y

    def section(y, title):
        y = room(y, 60) - 10
        c.setFillColor(ACCENT)
        c.rect(M, y + 12, 28, 3, stroke=0, fill=1)
        text(c, M, y, title, 12, 'OM-Bold')
        return y - 16

    def para(y, s, size=9, color=INK):
        for line in wrap(s, size, W - 2 * M):
            y = room(y, 14)
            text(c, M, y, line, size, color=color)
            y -= size + 4
        return y

    # Header: red rule, name, place, link and QR code (as on the site).
    c.setFillColor(ACCENT)
    c.rect(0, H - 6, W, 6, stroke=0, fill=1)
    text(c, M, H - 30, 'Ochiq Mahalla · ' + T['kicker'][li], 9, 'OM-Bold', ACCENT)
    size = 26 if pdfmetrics.stringWidth(name, 'OM-Bold', 26) < W - 2 * M - 100 else 19
    text(c, M, H - 62, name, size, 'OM-Bold')
    text(c, M, H - 82, f'{dname} · {rname} · ID {mid}', 10.5, color=MUTED)
    text(c, M, H - 98, url, 8, color=MUTED)
    qr = createBarcodeDrawing('QR', value=url, width=78, height=78, barBorder=1)
    renderPDF.draw(qr, c, W - M - 78, H - 104)
    c.setStrokeColor(INK)
    c.setLineWidth(1)
    c.line(M, H - 114, W - M, H - 114)

    # Key figures.
    kpis = [(T['pop'][li], '—' if p26 is None else '≈ ' + fmt(round(p26, -2 if p26 >= 1000 else -1), 'people', li), T['popnote'][li]),
            (T['area'][li], (number(area, 2, li) + ' km²') if area else '—', 'pdlpad/SOATO'),
            (T['dens'][li], ('—' if not (p26 and area) else number(p26 / area, 2 if p26 / area < 1 else 1 if p26 / area < 10 else 0, li) + ' / km²'), 'SIAT'),
            (T['kids'][li], fmt(kid[0] if kid else None, 'people', li), 'SIAT'),
            (T['budget'][li], money(total, li) if total else '—', 'openbudget.uz')]
    bw, gap, top = (W - 2 * M - 4 * 10) / 5, 10, H - 128
    for j, (label, value, note) in enumerate(kpis):
        x = M + j * (bw + gap)
        c.setStrokeColor(INK)
        c.setLineWidth(1.5)
        c.line(x, top, x + bw, top)
        text(c, x, top - 14, fit(label, 7.5, bw), 7.5, color=MUTED)
        text(c, x, top - 34, value, 14 if len(value) < 12 else 11, 'OM-Bold')
        text(c, x, top - 48, fit(note, 6.5, bw), 6.5, color=MUTED)

    # Two large maps side by side: street map and satellite view, with facility symbols.
    y_top = top - 74
    gap2 = 12
    mw = (W - 2 * M - gap2) / 2
    mh = 300
    boundary = Path('web/boundaries', code.replace('+', '_') + '.json')
    near_path = Path('web/atlas/near', code.replace('+', '_') + '.json')
    near = json.loads(near_path.read_text()) if near_path.is_file() else None
    if boundary.is_file():
        feats = json.loads(boundary.read_text())['features']
        mahalla_map(c, 'map', M, y_top - mh, mw, mh, feats, mid, near, T['mapv'][li])
        mahalla_map(c, 'sat', M + mw + gap2, y_top - mh, mw, mh, feats, mid, near, T['satv'][li])
    map_legend(c, M, y_top - mh - 14, li)
    y = room(y_top - mh - 26, 40)
    for line in wrap(T['maphint'][li], 7, W - 2 * M):
        text(c, M, y, line, 7, color=MUTED)
        y -= 9
    y -= 14
    # Schools.
    y = section(y, T['schools'][li])
    e = row[12] if len(row) > 12 else None
    if e and e[4] == 2:
        y = para(y, T['school_line'][li].format(a=share(e[0], li), b=share(e[1], li), m=number(e[2] / 1000, 1, li)))
    else:
        y = para(y, T['school_na'][li], color=MUTED)
    if e and e[5] is not None:
        y = para(y, T['inside'][li].format(n=e[5]), 8.5, MUTED)
    y -= 8
    # Kindergartens.
    y = section(y, T['kg'][li])
    kids = json.loads(Path('web/atlas/kids.json').read_text())
    reg = kids['regions'].get(region) or {}
    cov = reg.get('coverage', [None])[-1]
    nat = kids['national'][-1]
    y = para(y, T['kg_line'][li].format(n=fmt(kid[0] if kid else None, 'people', li), lo=number(kid[5], 0, li) if kid and kid[5] is not None else '—',
                                        hi=number(kid[6], 0, li) if kid and kid[6] is not None else '—', y=kids['enrol_year'], reg=rname,
                                        cov=share(cov, li) if cov is not None else '—', nat=share(nat, li)))
    y -= 8
    # Health care.
    y = section(y, T['health'][li])
    hc = row[13] if len(row) > 13 else None
    if hc and not (hc[4] == 0 and hc[0] is None):
        mapped, off = hc[6], hc[7]
        ok = hc[4] == 2 and off and mapped / off >= .8
        y = para(y, T['health_ok'][li].format(a=share(hc[0], li), b=share(hc[1], li)) if ok else T['health_na'][li].format(m=mapped, o=off if off is not None else '—'),
                 color=INK if ok else MUTED)
    y -= 8
    # Participatory budget.
    y = section(y, T['budget'][li])
    if not projects:
        y = para(y, T['bud_none'][li], color=MUTED)
    else:
        y = para(y, T['bud_line'][li].format(n=len(projects), s=money(total, li)))
        for p in projects[:12]:
            y = room(y, 14)
            text(c, M, y, str(p.get('y') or ''), 8.5, 'OM-Bold')
            text(c, M + 40, y, fit(BCAT.get(p.get('cat'), BCAT['other'])[li] + ' — ' + ' '.join(str(p.get('text') or '').split()), 8.5, W - 2 * M - 140), 8.5)
            text(c, W - M, y, money(p['grant'], li) if p.get('grant') else '—', 8.5, 'OM-Bold', anchor='r')
            c.setStrokeColor(LINE)
            c.setLineWidth(.5)
            c.line(M, y - 4, W - M, y - 4)
            y -= 15
    y -= 10
    y = room(y, 30)
    for line in wrap(T['sources'][li], 7.2, W - 2 * M):
        text(c, M, y, line, 7.2, color=MUTED)
        y -= 10
    text(c, M, y - 2, ('Ma’lumotlar versiyasi ', 'Выпуск данных ', 'Data release ')[li] + meta['version'].split('·')[-1].strip(), 7, color=MUTED)
    footer()
    c.save()
    return out.getvalue()
