"""A4 mahalla passport PDF in the site's design (Uzbek, Russian or English).

Same scope as the passport page (Dec 2026): key figures, a small map, the population series, schools,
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


T.update({
    'area': ('Maydoni', 'Площадь', 'Area'),
    'dens': ('Aholi zichligi', 'Плотность населения', 'Population density'),
    'budget': ('Tashabbusli budjet', 'Инициативный бюджет', 'Participatory budget'),
    'popser': ('Aholi soni (1-yanvar)', 'Население (на 1 января)', 'Population (1 January)'),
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
    text(c, M, H - 82, f'{dname} · {meta["regions"][region]} · ID {mid}', 10.5, color=MUTED)
    text(c, M, H - 98, url, 8, color=MUTED)
    qr = createBarcodeDrawing('QR', value=url, width=78, height=78, barBorder=1)
    renderPDF.draw(qr, c, W - M - 78, H - 104)
    c.setStrokeColor(INK)
    c.setLineWidth(1)
    c.line(M, H - 114, W - M, H - 114)

    # Key figures.
    kpis = [(T['pop'][li], fmt(p26, 'people', li), T['popnote'][li]),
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

    # Map (left), population series (right).
    y_top = top - 72
    mw, mh = 250, 200
    text(c, M, y_top, T['map'][li], 9, 'OM-Bold')
    c.setFillColor(BG)
    c.rect(M, y_top - 8 - mh, mw, mh, stroke=0, fill=1)
    boundary = Path('web/boundaries', code.replace('+', '_') + '.json')
    if boundary.is_file():
        mini_map(c, M, y_top - 8 - mh, mw, mh, boundary, mid)
    rx, rw = M + mw + 24, W - 2 * M - mw - 24
    text(c, rx, y_top, T['popser'][li], 9, 'OM-Bold')
    y = y_top - 18
    for yr in (2015, 2020, 2025, 2026, 2030, 2035):
        v = pop[yr - 2015] if pop else None
        text(c, rx, y, str(yr) + (' · ' + T['proj'][li] if yr > 2026 else ''), 8.5, color=MUTED if yr > 2026 else INK)
        text(c, rx + rw, y, fmt(v, 'people', li), 8.5, 'OM-Bold', anchor='r')
        c.setStrokeColor(LINE)
        c.setLineWidth(.5)
        c.line(rx, y - 4, rx + rw, y - 4)
        y -= 16
    for line in wrap(T['popsrc'][li], 7, rw):
        y -= 2
        text(c, rx, y, line, 7, color=MUTED)
        y -= 8

    y = y_top - mh - 36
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
                                        hi=number(kid[6], 0, li) if kid and kid[6] is not None else '—', y=kids['enrol_year'], reg=meta['regions'][region],
                                        cov=share(cov, li) if cov is not None else '—', nat=share(nat, li)))
    y -= 8
    # Health care.
    y = section(y, T['health'][li])
    hc = row[13] if len(row) > 13 else None
    if hc:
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
