"""A4 mahalla passport PDF in the site's design (Uzbek, Russian or English).

Page 1: header with QR code, key figures, a small map, early-warning signals, similar mahallas and
kindergarten demand. Then every indicator with the mahalla's value, national percentile, district
and national medians and its evidence type. Footer on every page states that these are research
estimates, not official statistics.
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
INK, MUTED, LINE, BRAND, LIME, ACCENT, BG = (HexColor(c) for c in
    ('#13302A', '#55665F', '#DCE4DD', '#123E36', '#B9E07E', '#0F5A4A', '#F3F6F1'))
BADGE = {'official': '#1b64be', 'allocated': '#1b64be', 'satellite': '#0F7A6B', 'model': '#6a4ce2', 'scenario': '#b4572a', 'experimental': '#9a6b00'}
LANGS = ('uz', 'ru', 'en')  # 'uzc' (Uzbek Cyrillic) is served through set_script()

T = {
    'kicker': ('Mahalla pasporti', 'Паспорт махалли', 'Mahalla passport'),
    'pop': ('Aholi, 2026', 'Население, 2026', 'Population, 2026'),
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
    'popnote': ('Tumanning rasmiy ma’lumotiga bog‘langan', 'Привязано к итогу района', 'Anchored to district total'),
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


def build(meta, district_data, code, mid, lang, url):
    fonts()
    lang = set_script(lang)
    li = LANGS.index(lang) if lang in LANGS else 0
    row = district_data['mahallas'][mid]
    name, values, states, _hist, scale, area, _rep, flags, pct, peers = row[:10]
    dname, region = meta['districts'][code][:2]
    keys = [i['key'] for i in meta['indicators']]
    val = lambda k: values[keys.index(k)]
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

    # Header band with QR code.
    c.setFillColor(BRAND)
    c.rect(0, H - 118, W, 118, stroke=0, fill=1)
    text(c, M, H - 34, 'Ochiq Mahalla · ' + T['kicker'][li], 9, 'OM-Bold', LIME)
    size = 24 if pdfmetrics.stringWidth(name, 'OM-Bold', 24) < W - 2 * M - 100 else 18
    text(c, M, H - 66, name, size, 'OM-Bold', white)
    text(c, M, H - 86, f'{dname} · {meta["regions"][region]} · ID {mid}', 10.5, color=HexColor('#C9DDD5'))
    text(c, M, H - 104, url, 8, color=HexColor('#9FBFB3'))
    qr = createBarcodeDrawing('QR', value=url, width=80, height=80, barBorder=1)
    c.setFillColor(white)
    c.roundRect(W - M - 84, H - 108, 84, 84, 6, stroke=0, fill=1)
    renderPDF.draw(qr, c, W - M - 82, H - 106)

    # Key figures.
    kid = kids_index().get(mid)
    kpis = [(T['pop'][li], fmt(val('population_2026_conditional'), 'people', li), T['popnote'][li]),
            (T['change'][li], fmt(val('ghsl_population_change'), '%', li), 'GHSL'),
            (T['veg'][li], fmt(val('sentinel_vegetation_fraction'), 'fraction', li), 'Sentinel-2'),
            (T['hot'][li], fmt(val('annual_hot_days_2025'), 'days', li), 'ERA5-Land'),
            (T['kids'][li], fmt(kid[0] if kid else None, 'people', li), 'SIAT')]
    bw, gap, top = (W - 2 * M - 4 * 8) / 5, 8, H - 136
    for j, (label, value, note) in enumerate(kpis):
        x = M + j * (bw + gap)
        c.setFillColor(BG)
        c.roundRect(x, top - 62, bw, 62, 6, stroke=0, fill=1)
        text(c, x + 9, top - 16, label, 7.5, color=MUTED)
        text(c, x + 9, top - 36, value, 14 if len(value) < 12 else 11.5, 'OM-Bold')
        text(c, x + 9, top - 52, fit(note, 6.5, bw - 14), 6.5, color=MUTED)

    # Map (left) and signals, peers (right).
    y_top = top - 80
    mw, mh = 228, 190
    text(c, M, y_top, T['map'][li], 9, 'OM-Bold')
    c.setFillColor(BG)
    c.roundRect(M, y_top - 8 - mh, mw, mh, 6, stroke=0, fill=1)
    boundary = Path('web/boundaries', code.replace('+', '_') + '.json')
    if boundary.is_file():
        mini_map(c, M, y_top - 8 - mh, mw, mh, boundary, mid)
    rx, rw = M + mw + 20, W - 2 * M - mw - 20
    text(c, rx, y_top, T['signals'][li] + f' — {bin(flags).count("1")} / 5', 9, 'OM-Bold')
    y = y_top - 18
    for b, sg in enumerate(meta['signals']):
        on = bool(flags >> b & 1)
        c.setFillColor(HexColor('#c24e14') if on else white)
        c.setStrokeColor(HexColor('#c24e14'))
        c.setLineWidth(1)
        c.rect(rx, y - 1, 8, 8, stroke=1, fill=1)
        text(c, rx + 14, y, fit(sg['label'][li], 8, rw - 14), 8, color=INK if on else MUTED)
        y -= 14
    y -= 8
    text(c, rx, y, T['peers'][li], 9, 'OM-Bold')
    y -= 16
    for p in [p for p in peers if p][:5]:
        dn = meta['districts'].get(p[3], [p[3]])[0]
        text(c, rx, y, fit(p[2], 8.5, rw * 0.55), 8.5)
        text(c, rx + rw, y, dn, 7.5, color=MUTED, anchor='r')
        y -= 13

    # Indicator table.
    y = y_top - mh - 40
    # Columns: label | value (right) | percentile bar | district median (right) | national median (right) | type (right)
    X_LABEL_END, X_VAL, X_BAR, X_DMED, X_NMED, X_TYPE = M + 196, M + 268, M + 276, M + 398, M + 468, W - M

    def table_head(y):
        text(c, M, y, T['all'][li], 11, 'OM-Bold')
        y -= 16
        for x, key, anchor in ((M, 'ind', 'l'), (X_VAL, 'val', 'r'), (X_BAR, 'pct', 'l'),
                               (X_DMED, 'dmed', 'r'), (X_NMED, 'nmed', 'r'), (X_TYPE, 'type', 'r')):
            for j, part in enumerate(wrap(T[key][li], 6.6, 64 if key != 'ind' else 180, 'OM-Bold')[:2]):
                text(c, x, y - 8 * j, part, 6.6, 'OM-Bold', MUTED, anchor)
        c.setStrokeColor(LINE)
        c.line(M, y - 12, W - M, y - 12)
        return y - 24

    y = table_head(y)
    for g, glabel in GROUPS:
        idx = [i for i, ind in enumerate(meta['indicators']) if ind['group'] == g]
        if not idx:
            continue
        if y < 80:
            footer(); c.showPage(); page[0] += 1; y = table_head(H - 50)
        text(c, M, y, glabel[li], 8.5, 'OM-Bold', ACCENT)
        y -= 13
        for i in idx:
            ind = meta['indicators'][i]
            if y < 70:
                footer(); c.showPage(); page[0] += 1; y = table_head(H - 50)
            label = ind['label'][li]
            while pdfmetrics.stringWidth(label + '…', 'OM', 8) > X_LABEL_END - M and len(label) > 10:
                label = label[:-1]
            text(c, M, y, label if label == ind['label'][li] else label + '…', 8)
            v = values[i]
            shown = fmt(v, ind['unit'], li) if v is not None else (T['ineligible'][li] if states[i] == 2 else T['na'][li])
            text(c, X_VAL, y, shown, 8 if v is not None else 7, 'OM-Bold' if v is not None else 'OM', INK if v is not None else MUTED, 'r')
            if v is not None and pct[i] is not None and ind['group'] != 'district':
                bx, bwid = X_BAR, 44
                c.setFillColor(HexColor('#E7EDE6'))
                c.roundRect(bx, y - 1, bwid, 5, 2, stroke=0, fill=1)
                c.setFillColor(ACCENT)
                c.circle(bx + bwid * pct[i] / 100, y + 1.5, 3, stroke=0, fill=1)
                text(c, bx + bwid + 6, y, str(pct[i]), 7.5, color=MUTED)
            stratum = str(scale) if ind.get('stratified') else 'all'
            dq = district_data['dist'].get(f'{i}|{stratum}')
            nq = meta['dist'].get(f'{i}|{stratum}|N')
            text(c, X_DMED, y, fmt(dq[2], ind['unit'], li) if dq else '—', 7.5, color=MUTED, anchor='r')
            text(c, X_NMED, y, fmt(nq[2], ind['unit'], li) if nq else '—', 7.5, color=MUTED, anchor='r')
            k = kind(ind)
            text(c, X_TYPE, y, EVIDENCE[k][li], 6.8, 'OM-Bold', HexColor(BADGE[k]), 'r')
            c.setStrokeColor(HexColor('#EEF2EC'))
            c.line(M, y - 4, W - M, y - 4)
            y -= 13.5
    y -= 6
    if y < 70:
        footer(); c.showPage(); page[0] += 1; y = H - 50
    for line in wrap(T['sources'][li], 7.2, W - 2 * M):
        text(c, M, y, line, 7.2, color=MUTED)
        y -= 10
    text(c, M, y - 2, 'Data release ' + meta['version'].split('·')[-1].strip(), 7, color=MUTED)
    footer()
    c.save()
    return out.getvalue()
