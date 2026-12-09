"""A4 district profile PDF (Uzbek, Russian or English), from web/atlas/districts.json.

Page 1: header with QR code, key figures, and every official SIAT indicator with its latest value, change
since the first year, a small trend line, the region and Uzbekistan values and the national rank.
Page 2: the district's mahallas (screening signals, merged mahallas, boundary notes) and the other
districts of the region. Footer on every page names the source.
"""
import io
import json
from functools import lru_cache
from pathlib import Path

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode import createBarcodeDrawing
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfgen.canvas import Canvas

import pdf_passport
from pdf_passport import BG, BRAND, INK, LIME, LINE, MUTED, ACCENT, LANGS, H, M, W, fit, fonts, number, text, wrap

ORANGE, REGION = HexColor('#D97706'), HexColor('#C2410C')

# key: (label, unit) in uz/ru/en; same wording as the web page.
LABELS = {
    'population': (('Aholi soni', 'Население', 'Population'), ('kishi', 'чел.', 'people')),
    'births_rate': (('Tug‘ilish koeffitsiyenti', 'Рождаемость', 'Birth rate'), ('ta / 1000 kishi', 'на 1000', 'per 1,000')),
    'net_migration': (('Sof migratsiya', 'Чистая миграция', 'Net migration'), ('ta / 1000 kishi', 'на 1000', 'per 1,000')),
    'age65_share': (('65+ yoshlilar ulushi', 'Доля 65+', 'Share aged 65+'), ('%', '%', '%')),
    'kids_3_5': (('3–5 yoshli bolalar', 'Дети 3–5 лет', 'Children aged 3–5'), ('kishi', 'чел.', 'people')),
    'kids_7_13': (('7–13 yoshli bolalar', 'Дети 7–13 лет', 'Children aged 7–13'), ('kishi', 'чел.', 'people')),
    'unemployment': (('Ishsizlik darajasi', 'Уровень безработицы', 'Unemployment rate'), ('%', '%', '%')),
    'employed': (('Band aholi', 'Занятые', 'Employed'), ('kishi', 'чел.', 'people')),
    'wage': (('O‘rtacha oylik ish haqi', 'Средняя зарплата', 'Average monthly wage'), ('so‘m', 'сум', 'UZS')),
    'enterprises_rate': (('Faol korxonalar', 'Действующие предприятия', 'Active enterprises'), ('ta / 1000 kishi', 'на 1000', 'per 1,000')),
    'new_firms_rate': (('Yangi korxonalar', 'Новые предприятия', 'New enterprises'), ('ta / 1000 kishi', 'на 1000', 'per 1,000')),
    'doctors_rate': (('Shifokorlar', 'Врачи', 'Physicians'), ('ta / 10 000 kishi', 'на 10 000', 'per 10,000')),
    'beds_rate': (('Shifoxona o‘rinlari', 'Больничные койки', 'Hospital beds'), ('ta / 10 000 kishi', 'на 10 000', 'per 10,000')),
    'outpatient': (('Poliklinikalar', 'Поликлиники', 'Outpatient clinics'), ('ta', 'ед.', 'clinics')),
    'water_share': (('Suv ta’minotiga ulangan uy-joy', 'Жильё с водопроводом', 'Housing with piped water'), ('%', '%', '%')),
    'retail_pc': (('Chakana savdo, jon boshiga', 'Розничная торговля на душу', 'Retail trade per resident'), ('so‘m', 'сум', 'UZS')),
    'services_pc': (('Bozor xizmatlari, jon boshiga', 'Рыночные услуги на душу', 'Market services per resident'), ('so‘m', 'сум', 'UZS')),
    'housing_rate': (('Yangi uy-joy', 'Ввод жилья', 'New housing'), ('m²/kishi', 'м²/чел.', 'm²/person')),
    'school_places': (('Yangi maktab o‘rinlari', 'Новые места в школах', 'New school places'), ('o‘rin', 'мест', 'places')),
}
RATE = {'births_rate', 'net_migration', 'age65_share', 'unemployment', 'wage', 'enterprises_rate', 'new_firms_rate',
        'doctors_rate', 'beds_rate', 'water_share', 'retail_pc', 'services_pc', 'housing_rate'}
T = {
    'kicker': ('Tuman profili', 'Профиль района', 'District profile'),
    'pop': ('Aholi', 'Население', 'Population'),
    'since': ('2015-yildan', 'с 2015 г.', 'since 2015'),
    'mah': ('Mahallalar', 'Махалли', 'Mahallas'),
    'mapped': ('xaritada {n} · rasmiy {o}', 'на карте {n} · офиц. {o}', 'mapped {n} · official {o}'),
    'kids': ('Bolalar 3–5 yosh', 'Дети 3–5 лет', 'Children aged 3–5'),
    'wage': ('Oylik ish haqi', 'Зарплата', 'Monthly wage'),
    'unemp': ('Ishsizlik', 'Безработица', 'Unemployment'),
    'ind': ('Ko‘rsatkich', 'Показатель', 'Indicator'),
    'value': ('Qiymat', 'Значение', 'Value'),
    'trend': ('Trend', 'Тренд', 'Trend'),
    'change': ('O‘zgarish', 'Изменение', 'Change'),
    'region': ('Hudud', 'Регион', 'Region'),
    'nat': ('O‘zbekiston', 'Узбекистан', 'Uzbekistan'),
    'rank': ('O‘rni (205)', 'Место (из 205)', 'Rank (of 205)'),
    'review': ('tekshiruvda', 'на проверке', 'under review'),
    'all': ('Rasmiy tuman ko‘rsatkichlari', 'Официальные показатели района', 'Official district indicators'),
    'rank_note': ('O‘rni: 1 — eng yaxshi (ishsizlikda eng past); yo‘nalishi aniq bo‘lmagan ko‘rsatkichlarda 1 — eng yuqori.',
                  'Место: 1 — лучший (для безработицы — наименьшая); где направление не задано, 1 — наибольшее значение.',
                  'Rank: 1 = best (lowest for unemployment); where no direction applies, 1 = highest value.'),
    'signals': ('Mahallalardagi skrining signallari', 'Сигналы скрининга в махаллях', 'Screening signals in the mahallas'),
    'merged': ('Birlashtirilgan mahallalar', 'Объединённые махалли', 'Merged mahallas'),
    'merged_none': ('Bu tuman bo‘yicha birlashtirish qarori hali kiritilmagan.', 'Решение об объединении по этому району ещё не внесено.',
                    'No merger decision has been added for this district yet.'),
    'official': ('Rasmiy soni: {py}-yil {a}, {y}-yil {b}.', 'Официально: {a} в {py} г., {b} в {y} г.', 'Official count: {a} in {py}, {b} in {y}.'),
    'peers': ('Hududdagi tumanlar', 'Районы региона', 'Districts in the region'),
    'district': ('Tuman', 'Район', 'District'),
    'doctors': ('Shifokorlar /10 000', 'Врачи /10 000', 'Doctors /10,000'),
    'foot': ('Manba: SIAT (stat.uz), {src}. Mahalla ma’lumotlari — Ochiq Mahalla tadqiqotidagi baholar. Chegaralar rasmiy emas.',
             'Источник: SIAT (stat.uz), {src}. Данные по махаллям — исследовательские оценки Ochiq Mahalla. Границы не официальные.',
             'Source: SIAT (stat.uz), {src}. Mahalla figures are Ochiq Mahalla research estimates. Boundaries are not official.'),
    'page': ('bet', 'стр.', 'page'),
}


@lru_cache(maxsize=1)
def data():
    return json.loads(Path('web/atlas/districts.json').read_text())


@lru_cache(maxsize=1)
def counts():
    p = Path('web/atlas/mahalla_count.json')
    return json.loads(p.read_text()) if p.exists() else None


def last(series):
    for y in range(len(series) - 1, -1, -1):
        if series[y] is not None:
            return y
    return -1


def value(v, key, li, short=False):
    if v is None:
        return '—'
    unit = LABELS[key][1][li]
    if LABELS[key][1][2] == 'UZS':
        return (number(v / 1e6, 2, li) + (' mln' if li == 0 else ' млн' if li == 1 else ' mn')) if v >= 1e6 else number(v, 0, li)
    dec = next(i['dec'] for i in data()['ind'] if i['key'] == key)
    s = number(v, dec, li)
    return s + ('%' if unit == '%' else '' if short else ' ' + unit)


def rank(i, code, pool=None):
    d = data()
    ind = d['ind'][i]
    y = last(d['national'][i])
    vals = [(c, x['s'][i][y]) for c, x in d['districts'].items() if (pool is None or c in pool) and x['s'][i][y] is not None]
    vals.sort(key=lambda t: t[1], reverse=ind['dir'] >= 0)
    for k, (c, _) in enumerate(vals):
        if c == code:
            return k + 1, len(vals)
    return None


def spark(c, x, y, w, h, series, color):
    pts = [(k, v) for k, v in enumerate(series) if v is not None]
    if len(pts) < 2:
        return
    lo, hi = min(v for _, v in pts), max(v for _, v in pts)
    hi = hi if hi > lo else lo + 1
    k0, k1 = pts[0][0], pts[-1][0]
    path = c.beginPath()
    for j, (k, v) in enumerate(pts):
        px, py = x + w * (k - k0) / max(1, k1 - k0), y + h * (v - lo) / (hi - lo)
        (path.lineTo if j else path.moveTo)(px, py)
    c.setStrokeColor(color)
    c.setLineWidth(1.1)
    c.drawPath(path, stroke=1, fill=0)
    c.setFillColor(color)
    c.circle(px, py, 1.6, stroke=0, fill=1)


def build(meta, code, lang, url):
    fonts()
    lang = pdf_passport.set_script(lang)
    li = LANGS.index(lang) if lang in LANGS else 0
    d = data()
    dist = d['districts'][code]
    s, m = dist['s'], dist['m']
    name, reg = meta['districts'][code][:2]
    regname = meta['regions'][reg]
    idx = {x['key']: k for k, x in enumerate(d['ind'])}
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

    # Header band with QR code.
    c.setFillColor(BRAND)
    c.rect(0, H - 118, W, 118, stroke=0, fill=1)
    text(c, M, H - 34, 'Ochiq Mahalla · ' + T['kicker'][li], 9, 'OM-Bold', LIME)
    text(c, M, H - 66, name, 24 if pdfmetrics.stringWidth(name, 'OM-Bold', 24) < W - 2 * M - 100 else 18, 'OM-Bold', white)
    text(c, M, H - 86, f'{regname} · SOATO {code}', 10.5, color=HexColor('#C9DDD5'))
    text(c, M, H - 104, url, 8, color=HexColor('#9FBFB3'))
    qr = createBarcodeDrawing('QR', value=url, width=80, height=80, barBorder=1)
    c.setFillColor(white)
    c.roundRect(W - M - 84, H - 108, 84, 84, 6, stroke=0, fill=1)
    renderPDF.draw(qr, c, W - M - 82, H - 106)

    # Key figures.
    P = idx['population']
    py = last(s[P])
    y15 = d['years'].index(2015)
    growth = 100 * (s[P][py] - s[P][y15]) / s[P][y15] if s[P][y15] else None
    K, Wg, U = idx['kids_3_5'], idx['wage'], idx['unemployment']
    kpis = [(T['pop'][li] + f', {d["years"][py]}', number(s[P][py], 0, li), (('+' if growth > 0 else '') + number(growth, 1, li) + '% ' + T['since'][li]) if growth is not None else ''),
            (T['mah'][li], str(m['n']), T['mapped'][li].format(n=m['n'], o=m.get('official', '—'))),
            (T['kids'][li], number(s[K][last(s[K])], 0, li), f'SIAT {d["years"][last(s[K])]}'),
            (T['wage'][li], value(s[Wg][last(s[Wg])], 'wage', li), f'{LABELS["wage"][1][li]}, {d["years"][last(s[Wg])]}'),
            (T['unemp'][li], value(s[U][last(s[U])], 'unemployment', li), f'SIAT {d["years"][last(s[U])]}')]
    bw, gap, top = (W - 2 * M - 4 * 8) / 5, 8, H - 136
    for j, (label, val, note) in enumerate(kpis):
        x = M + j * (bw + gap)
        c.setFillColor(BG)
        c.roundRect(x, top - 62, bw, 62, 6, stroke=0, fill=1)
        text(c, x + 9, top - 16, fit(label, 7.5, bw - 14), 7.5, color=MUTED)
        text(c, x + 9, top - 36, val, 14 if len(val) < 12 else 11.5, 'OM-Bold')
        text(c, x + 9, top - 52, fit(note, 6.5, bw - 14), 6.5, color=MUTED)

    # Indicator table.
    y = top - 88
    text(c, M, y, T['all'][li], 11, 'OM-Bold')
    y -= 16
    X_VAL, X_SPARK, X_CH, X_REG, X_NAT, X_RANK = M + 230, M + 240, M + 340, M + 400, M + 460, W - M
    for x, key, anchor in ((M, 'ind', 'l'), (X_VAL, 'value', 'r'), (X_SPARK, 'trend', 'l'), (X_CH, 'change', 'r'),
                           (X_REG, 'region', 'r'), (X_NAT, 'nat', 'r'), (X_RANK, 'rank', 'r')):
        text(c, x, y, T[key][li], 6.8, 'OM-Bold', MUTED, anchor)
    c.setStrokeColor(LINE)
    c.line(M, y - 6, W - M, y - 6)
    y -= 20
    for i, ind in enumerate(d['ind']):
        key = ind['key']
        if key not in LABELS:
            continue
        if y < 70:
            y = new_page()
        ser = s[i]
        ly = last(ser)
        v = ser[ly] if ly >= 0 else None
        first = next((k for k, x in enumerate(ser) if x is not None), None)
        ch = None
        if v is not None and first is not None and first < ly:
            diff = key in RATE and LABELS[key][1][2] != 'UZS'
            ch = (v - ser[first]) if diff else (100 * (v - ser[first]) / ser[first] if ser[first] else None)
            ch = None if ch is None else ('+' if ch > 0 else '') + (number(ch, ind['dec'], li) if diff else number(ch, 1, li) + '%')
        label = LABELS[key][0][li] + (f' ({T["review"][li]})' if ind['review'] else '')
        text(c, M, y, fit(label, 8.3, 150), 8.3, color=MUTED if ind['review'] else INK)
        unit = LABELS[key][1][li]
        if unit not in ('%', 'so‘m', 'сум', 'UZS'):
            lw = min(pdfmetrics.stringWidth(label, 'OM', 8.3), 150)
            text(c, M + lw + 5, y, fit(unit, 6.5, 170 - lw), 6.5, color=MUTED)
        text(c, X_VAL, y, value(v, key, li, True), 8.5, 'OM-Bold', anchor='r')
        spark(c, X_SPARK, y - 2, 60, 10, ser, ACCENT)
        if ch is not None:
            text(c, X_CH, y, f'{ch}', 7.5, color=MUTED, anchor='r')
        if key in RATE:
            text(c, X_REG, y, value(d['regions'][reg][i][ly] if ly >= 0 else None, key, li, True), 7.8, anchor='r')
            text(c, X_NAT, y, value(d['national'][i][ly] if ly >= 0 else None, key, li, True), 7.8, anchor='r')
        r = None if ind['review'] else rank(i, code)
        text(c, X_RANK, y, f'{r[0]}' if r else '—', 8, 'OM-Bold' if r else 'OM', anchor='r')
        c.setStrokeColor(LINE)
        c.line(M, y - 6, W - M, y - 6)
        y -= 19
    for j, line in enumerate(wrap(T['rank_note'][li], 6.8, W - 2 * M)):
        text(c, M, y - 9 * j, line, 6.8, color=MUTED)

    # Page 2: mahallas and the region.
    y = new_page()
    text(c, M, y, T['signals'][li] + f' — {m["n"]}', 11, 'OM-Bold')
    y -= 18
    peak = max(1, *m['sig'])
    for b, sg in enumerate(meta['signals']):
        text(c, M, y, fit(sg['label'][li], 8, 250), 8)
        c.setFillColor(BG)
        c.rect(M + 260, y - 1, 200, 8, stroke=0, fill=1)
        c.setFillColor(REGION)
        c.rect(M + 260, y - 1, 200 * m['sig'][b] / peak, 8, stroke=0, fill=1)
        text(c, W - M, y, f'{m["sig"][b]}', 8, 'OM-Bold', anchor='r')
        y -= 14
    y -= 10
    text(c, M, y, T['merged'][li], 11, 'OM-Bold')
    y -= 15
    mc = counts()
    if mc:
        text(c, M, y, T['official'][li].format(py=mc['prev_year'], a=m.get('official_prev', '—'), y=mc['year'], b=m.get('official', '—')), 8.3)
        y -= 14
    if m.get('merged'):
        colw = (W - 2 * M) / 2
        for j, (mid, nm, to, key, fz) in enumerate(m['merged']):
            x = M + (j % 2) * colw
            text(c, x, y, fit(f'{nm} → {", ".join(to)}' + (' *' if fz else ''), 8, colw - 10), 8)
            if j % 2:
                y -= 12
            if y < 120:
                break
        y -= 14
        src = (mc or {}).get('merger_sources', {}).get(m['merged'][0][3])
        if src:
            for line in wrap(f'{src["body"]}, {src["number"]}, {src["date"]}. {src["url"]}', 7, W - 2 * M):
                text(c, M, y, line, 7, color=MUTED)
                y -= 9
    else:
        text(c, M, y, T['merged_none'][li], 8, color=MUTED)
        y -= 12
    y -= 14
    if y < 220:
        y = new_page()
    text(c, M, y, T['peers'][li] + f' — {regname}', 11, 'OM-Bold')
    y -= 16
    cols = ((M, T['district'][li], 'l'), (M + 250, T['pop'][li], 'r'), (M + 340, T['wage'][li], 'r'),
            (M + 420, T['unemp'][li], 'r'), (W - M, T['doctors'][li], 'r'))
    for x, lab, a in cols:
        text(c, x, y, lab, 6.8, 'OM-Bold', MUTED, a)
    y -= 12
    D_ = idx['doctors_rate']
    peers = sorted((cc for cc in d['districts'] if meta['districts'][cc][1] == reg), key=lambda cc: -(d['districts'][cc]['s'][P][py] or 0))
    for cc in peers:
        if y < 60:
            y = new_page()
        ss = d['districts'][cc]['s']
        me = cc == code
        if me:
            c.setFillColor(HexColor('#FFF4E5'))
            c.rect(M - 4, y - 4, W - 2 * M + 8, 13, stroke=0, fill=1)
        font = 'OM-Bold' if me else 'OM'
        text(c, M, y, fit(meta['districts'][cc][0], 8, 240), 8, font)
        text(c, M + 250, y, number(ss[P][py], 0, li), 8, font, anchor='r')
        text(c, M + 340, y, value(ss[Wg][last(ss[Wg])], 'wage', li), 8, font, anchor='r')
        text(c, M + 420, y, value(ss[U][last(ss[U])], 'unemployment', li), 8, font, anchor='r')
        text(c, W - M, y, value(ss[D_][last(ss[D_])], 'doctors_rate', li, True), 8, font, anchor='r')
        y -= 13
    footer()
    c.save()
    return out.getvalue()
