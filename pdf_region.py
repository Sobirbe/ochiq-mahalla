"""A4 region or national profile PDF (Uzbek, Russian or English), from web/atlas/districts.json.

Page 1: header with QR code, key figures (official population on 1 January, the UN WPP 2024-based 2035
projection, districts, mahallas, children aged 3-5) and every official SIAT indicator with its latest value,
change since the first year, a small trend line, the national value and the rank among the 14 regions.
Page 2: the region's districts (or, for Uzbekistan, the 14 regions) with population, projection, mahallas,
wage and unemployment. Footer on every page names the sources.
"""
import io

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode import createBarcodeDrawing
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfgen.canvas import Canvas

import pdf_passport
from pdf_passport import BG, BRAND, INK, LIME, LINE, MUTED, ACCENT, LANGS, H, M, W, fit, fonts, number, text, wrap
from pdf_district import LABELS, RATE, counts, data, last, spark, value

NATIONAL = 'uz'
PROJ = HexColor('#6A4CE2')
T = {
    'kicker_r': ('Hudud profili', 'Профиль региона', 'Region profile'),
    'kicker_n': ('Respublika profili', 'Профиль страны', 'National profile'),
    'uz': ('O‘zbekiston', 'Узбекистан', 'Uzbekistan'),
    'pop': ('Aholi, {y}', 'Население, {y}', 'Population, {y}'),
    'popnote': ('1-yanvar, rasmiy', 'на 1 января, офиц.', '1 January, official'),
    'since': ('2015-yildan', 'с 2015 г.', 'since 2015'),
    'proj': ('Prognoz, 2035', 'Прогноз, 2035', 'Projection, 2035'),
    'proj_note': ('BMT WPP 2024 asosida', 'на основе WPP 2024 ООН', 'based on UN WPP 2024'),
    'dist': ('Tuman va shahar', 'Районы и города', 'Districts and cities'),
    'ogir': ('“og‘ir”: {n}', '«тяжёлые»: {n}', '“difficult”: {n}'),
    'mah': ('Mahallalar, {y}', 'Махалли, {y}', 'Mahallas, {y}'),
    'mapped': ('rasmiy; xaritada {n}', 'офиц.; на карте {n}', 'official; {n} mapped'),
    'kids': ('Bolalar 3–5 yosh', 'Дети 3–5 лет', 'Children aged 3–5'),
    'all': ('Rasmiy ko‘rsatkichlar', 'Официальные показатели', 'Official indicators'),
    'ind': ('Ko‘rsatkich', 'Показатель', 'Indicator'),
    'value': ('Qiymat', 'Значение', 'Value'),
    'trend': ('Trend', 'Тренд', 'Trend'),
    'change': ('O‘zgarish', 'Изменение', 'Change'),
    'nat': ('O‘zbekiston', 'Узбекистан', 'Uzbekistan'),
    'rank': ('O‘rni (14)', 'Место (из 14)', 'Rank (of 14)'),
    'review': ('tekshiruvda', 'на проверке', 'under review'),
    'rank_note': ('O‘rni hududlar orasida: 1 — eng yaxshi (ishsizlikda eng past); yo‘nalishi aniq bo‘lmagan ko‘rsatkichlarda 1 — eng yuqori.',
                  'Место среди регионов: 1 — лучший (для безработицы — наименьшая); где направление не задано, 1 — наибольшее значение.',
                  'Rank among regions: 1 = best (lowest for unemployment); where no direction applies, 1 = highest value.'),
    'pop_series': ('Aholi soni, 2010–2035', 'Население, 2010–2035', 'Population, 2010–2035'),
    'pop_series_note': ('Ko‘k — rasmiy ma’lumot (SIAT, 1-yanvar); binafsha — BMT WPP 2024 (o‘rta variant) asosidagi prognoz.',
                        'Синий: официальные данные (SIAT, на 1 января); фиолетовый: прогноз на основе WPP 2024 ООН (средний вариант).',
                        'Blue: official (SIAT, 1 January); purple: projection based on UN WPP 2024 (medium variant).'),
    'units_r': ('Hududdagi tuman va shaharlar', 'Районы и города региона', 'Districts and cities in the region'),
    'units_n': ('Hududlar', 'Регионы', 'Regions'),
    'unit_r': ('Tuman', 'Район', 'District'),
    'unit_n': ('Hudud', 'Регион', 'Region'),
    'popcol': ('Aholi {y}', 'Население {y}', 'Population {y}'),
    'projcol': ('2035 prognoz', 'Прогноз 2035', '2035 proj.'),
    'mahcol': ('Mahallalar', 'Махалли', 'Mahallas'),
    'wage': ('Oylik ish haqi', 'Зарплата', 'Monthly wage'),
    'unemp': ('Ishsizlik', 'Безработица', 'Unemployment'),
    'foot': ('Manba: SIAT (stat.uz), {src}. Prognoz: BMT World Population Prospects 2024 (o‘rta variant) asosida, Ochiq Mahalla hisobi.',
             'Источник: SIAT (stat.uz), {src}. Прогноз: расчёт Ochiq Mahalla на основе World Population Prospects 2024 ООН (средний вариант).',
             'Source: SIAT (stat.uz), {src}. Projection: Ochiq Mahalla calculation based on UN World Population Prospects 2024 (medium variant).'),
    'page': ('bet', 'стр.', 'page'),
}


def region_rank(i, key):
    d = data()
    ind = d['ind'][i]
    y = last(d['national'][i])
    vals = [(k, s[i][y]) for k, s in d['regions'].items() if s[i][y] is not None]
    vals.sort(key=lambda t: t[1], reverse=ind['dir'] >= 0)
    for n, (k, _) in enumerate(vals):
        if k == key:
            return n + 1
    return None


def series_chart(c, x, y, w, h, official, proj, years, pyears, li):
    pts = [v for v in official + proj if v is not None]
    lo, hi = min(pts), max(pts)
    hi = hi if hi > lo else lo + 1
    n = len(official) + len(proj) - 1
    X = lambda k: x + w * k / n
    Y = lambda v: y + h * (v - lo) / (hi - lo)
    for vals, start, color in ((official, 0, ACCENT), ([official[-1]] + proj, len(official) - 1, PROJ)):
        path = c.beginPath()
        first = True
        for k, v in enumerate(vals):
            if v is None:
                continue
            (path.moveTo if first else path.lineTo)(X(start + k), Y(v))
            first = False
        c.setStrokeColor(color)
        c.setLineWidth(1.4)
        if color == PROJ:
            c.setDash(3, 2)
        c.drawPath(path, stroke=1, fill=0)
        c.setDash()
    allyears = years + pyears
    for k in (0, len(official) - 1, n):
        text(c, X(k), y - 10, str(allyears[k]), 6.5, color=MUTED, anchor='l' if k == 0 else 'r' if k == n else 'c')
        v = (official + proj)[k]
        text(c, X(k), Y(v) + 4, number(v, 0, li), 6.5, 'OM-Bold', anchor='l' if k == 0 else 'r' if k == n else 'c')


def build(meta, key, lang, url):
    fonts()
    lang = pdf_passport.set_script(lang)
    li = LANGS.index(lang) if lang in LANGS else 0
    d = data()
    national = key == NATIONAL
    s = d['national'] if national else d['regions'][key]
    name = T['uz'][li] if national else meta['regions'][key]
    proj = d.get('proj')
    pser = (proj['national'] if national else proj['regions'][key]) if proj else []
    idx = {x['key']: k for k, x in enumerate(d['ind'])}
    mc = counts()
    out = io.BytesIO()
    c = Canvas(out, pagesize=(W, H))
    c.setTitle(f'{name} — Ochiq Mahalla')
    c.setAuthor('Ochiq Mahalla')
    page = [1]

    def footer():
        c.setStrokeColor(LINE)
        c.line(M, 40, W - M, 40)
        for j, line in enumerate(wrap(T['foot'][li].format(src=d['source'].split(', ', 1)[-1]), 7, W - 2 * M - 60)):
            text(c, M, 30 - 9 * j, line, 7, color=MUTED)
        text(c, W - M, 30, f'{T["page"][li]} {page[0]}', 7, color=MUTED, anchor='r')

    def new_page():
        footer()
        c.showPage()
        page[0] += 1
        return H - M - 10

    c.setFillColor(BRAND)
    c.rect(0, H - 118, W, 118, stroke=0, fill=1)
    text(c, M, H - 34, 'Ochiq Mahalla · ' + T['kicker_n' if national else 'kicker_r'][li], 9, 'OM-Bold', LIME)
    text(c, M, H - 66, name, 24 if pdfmetrics.stringWidth(name, 'OM-Bold', 24) < W - 2 * M - 100 else 18, 'OM-Bold', white)
    text(c, M, H - 86, 'SOATO 1700' if national else T['uz'][li], 10.5, color=HexColor('#C9DDD5'))
    text(c, M, H - 104, url, 8, color=HexColor('#9FBFB3'))
    qr = createBarcodeDrawing('QR', value=url, width=80, height=80, barBorder=1)
    c.setFillColor(white)
    c.roundRect(W - M - 84, H - 108, 84, 84, 6, stroke=0, fill=1)
    renderPDF.draw(qr, c, W - M - 82, H - 106)

    P, K = idx['population'], idx['kids_3_5']
    py = last(s[P])
    y15 = d['years'].index(2015)
    growth = 100 * (s[P][py] - s[P][y15]) / s[P][y15] if s[P][y15] else None
    units = sorted(meta['regions']) if national else [cc for cc in d['districts'] if meta['districts'][cc][1] == key]
    dists = list(d['districts']) if national else units
    ogir = sum(1 for cc in dists if d['districts'][cc]['m'].get('ogir'))
    mapped = sum(d['districts'][cc]['m']['n'] for cc in dists)
    official = (mc['national'] if national else (mc['regions'].get(key) or ['—'])[0]) if mc else '—'
    p35 = pser[proj['years'].index(2035)] if proj else None
    kpis = [(T['pop'][li].format(y=d['years'][py]), number(s[P][py], 0, li), T['popnote'][li]),
            (T['proj'][li], number(p35, 0, li) if p35 else '—', T['proj_note'][li]),
            (T['dist'][li], str(len(dists)), T['ogir'][li].format(n=ogir)),
            (T['mah'][li].format(y=mc['year'] if mc else ''), number(official, 0, li) if isinstance(official, (int, float)) else str(official), T['mapped'][li].format(n=number(mapped, 0, li))),
            (T['kids'][li], number(s[K][last(s[K])], 0, li), f'SIAT {d["years"][last(s[K])]}')]
    bw, gap, top = (W - 2 * M - 4 * 8) / 5, 8, H - 136
    for j, (label, val, note) in enumerate(kpis):
        x = M + j * (bw + gap)
        c.setFillColor(BG)
        c.roundRect(x, top - 62, bw, 62, 6, stroke=0, fill=1)
        text(c, x + 9, top - 16, fit(label, 7.5, bw - 14), 7.5, color=MUTED)
        text(c, x + 9, top - 36, val, 14 if len(val) < 12 else 11.5, 'OM-Bold')
        text(c, x + 9, top - 52, fit(note, 6.5, bw - 14), 6.5, color=MUTED)

    # Population 2010-2035 chart.
    y = top - 86
    text(c, M, y, T['pop_series'][li], 11, 'OM-Bold')
    first = next(k for k, v in enumerate(s[P]) if v is not None)
    series_chart(c, M + 4, y - 78, W - 2 * M - 8, 56, s[P][first:py + 1], pser, d['years'][first:py + 1], proj['years'] if proj else [], li)
    text(c, M, y - 100, T['pop_series_note'][li], 6.8, color=MUTED)

    y -= 124
    text(c, M, y, T['all'][li], 11, 'OM-Bold')
    y -= 16
    X_VAL, X_SPARK, X_CH, X_NAT, X_RANK = M + 250, M + 262, M + 370, M + 450, W - M
    heads = [(M, 'ind', 'l'), (X_VAL, 'value', 'r'), (X_SPARK, 'trend', 'l'), (X_CH, 'change', 'r')]
    if not national:
        heads += [(X_NAT, 'nat', 'r'), (X_RANK, 'rank', 'r')]
    for x, k, anchor in heads:
        text(c, x, y, T[k][li], 6.8, 'OM-Bold', MUTED, anchor)
    c.setStrokeColor(LINE)
    c.line(M, y - 6, W - M, y - 6)
    y -= 20
    for i, ind in enumerate(d['ind']):
        k = ind['key']
        if k not in LABELS:
            continue
        if y < 70:
            y = new_page()
        ser = s[i]
        ly = last(ser)
        v = ser[ly] if ly >= 0 else None
        fst = next((n for n, x in enumerate(ser) if x is not None), None)
        ch = None
        if v is not None and fst is not None and fst < ly:
            diff = k in RATE and LABELS[k][1][2] != 'UZS'
            ch = (v - ser[fst]) if diff else (100 * (v - ser[fst]) / ser[fst] if ser[fst] else None)
            ch = None if ch is None else ('+' if ch > 0 else '') + (number(ch, ind['dec'], li) if diff else number(ch, 1, li) + '%')
        label = LABELS[k][0][li] + (f' ({T["review"][li]})' if ind['review'] else '')
        text(c, M, y, fit(label, 8.3, 170), 8.3, color=MUTED if ind['review'] else INK)
        unit = LABELS[k][1][li]
        if unit not in ('%', 'so‘m', 'сум', 'UZS'):
            lw = min(pdfmetrics.stringWidth(label, 'OM', 8.3), 170)
            text(c, M + lw + 5, y, fit(unit, 6.5, 190 - lw), 6.5, color=MUTED)
        text(c, X_VAL, y, value(v, k, li, True), 8.5, 'OM-Bold', anchor='r')
        spark(c, X_SPARK, y - 2, 70, 10, ser, ACCENT)
        if ch is not None:
            text(c, X_CH, y, ch, 7.5, color=MUTED, anchor='r')
        if not national:
            if k in RATE:
                text(c, X_NAT, y, value(d['national'][i][ly] if ly >= 0 else None, k, li, True), 7.8, anchor='r')
            r = None if ind['review'] else region_rank(i, key)
            text(c, X_RANK, y, str(r) if r else '—', 8, 'OM-Bold' if r else 'OM', anchor='r')
        c.setStrokeColor(LINE)
        c.line(M, y - 6, W - M, y - 6)
        y -= 18
    if not national:
        for j, line in enumerate(wrap(T['rank_note'][li], 6.8, W - 2 * M)):
            text(c, M, y - 9 * j, line, 6.8, color=MUTED)

    # Page 2: districts of the region, or the 14 regions.
    y = new_page()
    text(c, M, y, T['units_n' if national else 'units_r'][li], 11, 'OM-Bold')
    y -= 16
    Wg, U = idx['wage'], idx['unemployment']
    cols = ((M, T['unit_n' if national else 'unit_r'][li], 'l'), (M + 255, T['popcol'][li].format(y=d['years'][py]), 'r'),
            (M + 330, T['projcol'][li], 'r'), (M + 385, T['mahcol'][li], 'r'), (M + 455, T['wage'][li], 'r'), (W - M, T['unemp'][li], 'r'))
    for x, lab, a in cols:
        text(c, x, y, lab, 6.8, 'OM-Bold', MUTED, a)
    y -= 12

    def row(label, ss, projv, mah, bold=False, flag=False):
        nonlocal y
        if y < 60:
            y = new_page()
        font = 'OM-Bold' if bold else 'OM'
        text(c, M, y, fit(label, 8, 230) + (' *' if flag else ''), 8, font)
        text(c, M + 255, y, number(ss[P][py], 0, li), 8, font, anchor='r')
        text(c, M + 330, y, number(projv, 0, li) if projv else '—', 8, font, color=PROJ, anchor='r')
        text(c, M + 385, y, str(mah), 8, font, anchor='r')
        text(c, M + 455, y, value(ss[Wg][last(ss[Wg])], 'wage', li), 8, font, anchor='r')
        text(c, W - M, y, value(ss[U][last(ss[U])], 'unemployment', li), 8, font, anchor='r')
        c.setStrokeColor(LINE)
        c.line(M, y - 4, W - M, y - 4)
        y -= 14

    j35 = proj['years'].index(2035) if proj else None
    if national:
        for rk in sorted(units, key=lambda r: -(d['regions'][r][P][py] or 0)):
            nm = sum(d['districts'][cc]['m']['n'] for cc in d['districts'] if meta['districts'][cc][1] == rk)
            off = (mc['regions'].get(rk) or [nm])[0] if mc else nm
            row(meta['regions'][rk], d['regions'][rk], proj['regions'][rk][j35] if proj else None, off)
        row(T['uz'][li], d['national'], p35, official, bold=True)
    else:
        for cc in sorted(units, key=lambda cc: -(d['districts'][cc]['s'][P][py] or 0)):
            row(meta['districts'][cc][0], d['districts'][cc]['s'], proj['districts'][cc][j35] if proj else None,
                d['districts'][cc]['m']['n'], flag=bool(d['districts'][cc]['m'].get('ogir')))
        if ogir:
            y -= 4
            text(c, M, y, '* ' + {0: '“og‘ir” toifadagi tuman (PQ-49, 2026)', 1: 'район категории «тяжёлые» (ПП-49, 2026)', 2: '“difficult” district (PQ-49, 2026)'}[li], 7, color=MUTED)
    footer()
    c.save()
    return out.getvalue()
