"""What the mahalla site publishes (Dec 2026 decision): population, schools, kindergartens, health care and the
participatory budget. Downloads (CSV, Excel) and the PDF passport use these columns only; the research indicators
(climate, environment, hazards, district economy, early-warning signals) stay in the repository for the
district-level project and are exported only with ?scope=research.

Every column has a key, a label in Uzbek (1995 Latin, converted on output), Russian and English, a unit and a source.
"""
import json
from functools import lru_cache
from pathlib import Path

POP_YEARS = list(range(2015, 2036))
OFFICIAL_LAST = 2026  # last SIAT year; later years are the UN WPP 2024-based projection

SRC_POP = ('SIAT (246-to‘plam), tuman jami mahallalarga taqsimlangan; 2027–2035: BMT WPP 2024 asosidagi prognoz',
           'SIAT (набор 246), итог района распределён по махаллям; 2027–2035: прогноз на основе WPP 2024 ООН',
           'SIAT (dataset 246), district total allocated to mahallas; 2027–2035: projection based on UN WPP 2024')
SRC_KIDS = ('SIAT (2838-to‘plam), tuman jami mahallalarga taqsimlangan', 'SIAT (набор 2838), итог района распределён по махаллям',
            'SIAT (dataset 2838), district total allocated to mahallas')
SRC_SCHOOL = ('Giga maktablar ro‘yxati (UNICEF–XEI) va OpenStreetMap yo‘llari bo‘yicha model', 'Модель по списку школ Giga (ЮНИСЕФ–МСЭ) и дорогам OpenStreetMap',
              'Model on the Giga school list (UNICEF–ITU) and OpenStreetMap roads')
SRC_BUDGET = ('Ochiq budjet portali (openbudget.uz): tasdiqlangan ajratmalar, sarflangan mablag‘ emas',
              'Портал «Открытый бюджет» (openbudget.uz): утверждённые выделения, а не расходы',
              'Open Budget portal (openbudget.uz): approved awards, not spending')
SRC_BOUND = ('pdlpad/SOATO mahalla chegaralari (CC BY 4.0; asl manbasi ko‘rsatilmagan; rasmiy kadastr emas)',
             'Границы махаллей pdlpad/SOATO (CC BY 4.0; исходный источник не указан; не официальный кадастр)',
             'pdlpad/SOATO mahalla boundaries (CC BY 4.0; original source not stated; not an official cadastre)')

BUDGET_YEARS = list(range(2021, 2027))
FUND_YEARS = ['2024', '2025', '2026']
SRC_FUND = ('Ochiq budjet portali, “Mahalla budjeti” bo‘limi: to‘lovlar yig‘indisi', 'Портал «Открытый бюджет», раздел «Бюджет махалли»: сумма платежей',
            'Open Budget portal, “Mahalla budget” section: sum of payments')

COLUMNS = (
    [('mahalla_id', ('Mahalla ID', 'ID махалли', 'Mahalla ID'), '', ''),
     ('mahalla', ('Mahalla', 'Махалля', 'Mahalla'), '', ''),
     ('district', ('Tuman yoki shahar', 'Район или город', 'District or city'), '', ''),
     ('region', ('Hudud', 'Регион', 'Region'), '', ''),
     ('area_km2', ('Maydoni', 'Площадь', 'Area'), 'km²', SRC_BOUND)]
    + [(f'population_{y}', (f'Aholi, {y}-yil 1-yanvar' + (' (prognoz)' if y > OFFICIAL_LAST else ''),
                            f'Население на 1 января {y} г.' + (' (прогноз)' if y > OFFICIAL_LAST else ''),
                            f'Population, 1 January {y}' + (' (projection)' if y > OFFICIAL_LAST else '')), 'people', SRC_POP)
       for y in POP_YEARS]
    + [('density_2026', ('Aholi zichligi, 2026', 'Плотность населения, 2026', 'Population density, 2026'), 'people/km²', SRC_POP),
       ('children_3_5', ('3–5 yoshli bolalar, 2026', 'Дети 3–5 лет, 2026', 'Children aged 3–5, 2026'), 'people', SRC_KIDS),
       ('children_3_5_low', ('3–5 yoshli bolalar: oraliqning quyi chegarasi', 'Дети 3–5 лет: нижняя граница разброса', 'Children aged 3–5: low end of range'), 'people', SRC_KIDS),
       ('children_3_5_high', ('3–5 yoshli bolalar: oraliqning yuqori chegarasi', 'Дети 3–5 лет: верхняя граница разброса', 'Children aged 3–5: high end of range'), 'people', SRC_KIDS),
       ('school_walk_1km', ('7–13 yoshli bolalar: maktabgacha 1 km gacha piyoda', 'Дети 7–13 лет: до школы не более 1 км пешком', 'Children aged 7–13 within a 1 km walk of a school'), '%', SRC_SCHOOL),
       ('school_walk_2km', ('7–13 yoshli bolalar: maktabgacha 2 km gacha piyoda', 'Дети 7–13 лет: до школы не более 2 км пешком', 'Children aged 7–13 within a 2 km walk of a school'), '%', SRC_SCHOOL),
       ('school_mean_route_km', ('Maktabgacha o‘rtacha piyoda yo‘l', 'Средний пеший путь до школы', 'Mean walking route to school'), 'km', SRC_SCHOOL),
       ('schools_inside', ('Mahalla hududidagi maktablar', 'Школы на территории махалли', 'Schools inside the mahalla'), 'count', SRC_SCHOOL),
       ('budget_awarded', ('Tashabbusli budjet: g‘olib loyihalarga ajratma', 'Инициативный бюджет: выделено проектам-победителям', 'Participatory budget: amount awarded to winning projects'), 'UZS', SRC_BUDGET),
       ('budget_projects', ('Tashabbusli budjet: g‘olib loyihalar soni', 'Инициативный бюджет: число проектов-победителей', 'Participatory budget: winning projects'), 'count', SRC_BUDGET),
       ('budget_years', ('Tashabbusli budjet: yillar', 'Инициативный бюджет: годы', 'Participatory budget: years'), '', SRC_BUDGET),
       ('budget_per_resident', ('Tashabbusli budjet: bir aholiga ajratma (barcha yillar)', 'Инициативный бюджет: выделено на жителя (все годы)', 'Participatory budget: awarded per resident (all years)'), 'UZS', SRC_BUDGET),
       ('budget_finished', ('Tashabbusli budjet: tugallangan loyihalar', 'Инициативный бюджет: завершённые проекты', 'Participatory budget: completed projects'), 'count', SRC_BUDGET),
       ('budget_paid', ('Tashabbusli budjet: g‘aznadan to‘langan', 'Инициативный бюджет: оплачено казначейством', 'Participatory budget: paid by the treasury'), 'UZS', SRC_BUDGET)]
    + [(f'budget_awarded_{y}', (f'Tashabbusli budjet: ajratma, {y}', f'Инициативный бюджет: выделено, {y}', f'Participatory budget: awarded, {y}'), 'UZS', SRC_BUDGET) for y in BUDGET_YEARS]
    + [('fund_balance', ('Mahalla budjeti: joriy qoldiq', 'Бюджет махалли: текущий остаток', 'Mahalla budget: current balance'), 'UZS', SRC_FUND)]
    + [(f'fund_income_{y}', (f'Mahalla budjeti: tushum, {y}', f'Бюджет махалли: поступления, {y}', f'Mahalla budget: income, {y}'), 'UZS', SRC_FUND) for y in FUND_YEARS]
    + [(f'fund_spending_{y}', (f'Mahalla budjeti: xarajat, {y}', f'Бюджет махалли: расходы, {y}', f'Mahalla budget: spending, {y}'), 'UZS', SRC_FUND) for y in FUND_YEARS]
    + [('fund_income_per_resident', ('Mahalla budjeti: bir aholiga tushum (barcha yillar)', 'Бюджет махалли: поступления на жителя (все годы)', 'Mahalla budget: income per resident (all years)'), 'UZS', SRC_FUND)])

UNIT_LABELS = {'people': ('kishi', 'чел.', 'people'), 'people/km²': ('kishi/km²', 'чел./км²', 'people/km²'), 'km²': ('km²', 'км²', 'km²'),
               'km': ('km', 'км', 'km'), 'UZS': ('so‘m', 'сум', 'UZS'), '%': ('%', '%', '%')}
LANG_INDEX = {'uz': 0, 'uzc': 0, 'kaa': 0, 'ru': 1, 'en': 2}


@lru_cache(maxsize=1)
def kids_index():
    names = json.loads(Path('web/atlas/names.json').read_text())
    rows = json.loads(Path('web/atlas/kids.json').read_text())['rows']
    return {n[0]: r for n, r in zip(names, rows)}


@lru_cache(maxsize=64)
def budget(code):
    """Open Budget file of the district; combined district groups have one file under the full code (e.g. 1714401+1714212.json)."""
    path = Path('web/atlas/budget', code + '.json')
    if not path.is_file():
        path = Path('web/atlas/budget', code.split('+')[0] + '.json')
    return json.loads(path.read_text()) if path.is_file() else {}


def values(mid, row, code):
    """Site-scope values of one mahalla, in COLUMNS order after the four name columns."""
    area = row[5] if isinstance(row[5], (int, float)) else None
    pop = list(row[11]) if len(row) > 11 and row[11] else [None] * len(POP_YEARS)
    p26 = pop[POP_YEARS.index(2026)]
    kid = kids_index().get(mid)
    edu = row[12] if len(row) > 12 else None
    edu_ok = bool(edu) and edu[4] == 2  # status 2 = estimate shown on the site (access_status.py)
    bud = budget(code)
    projects = (bud.get('projects') or {}).get(mid) or []
    ob = ((bud.get('link') or {}).get(mid) or {}).get('ob')
    linked = ob is not None  # not on Open Budget: amounts unknown (blank), not zero
    fund = (bud.get('fund') or {}).get(str(ob)) if linked else None
    awarded = sum(p.get('grant') or 0 for p in projects) if linked or projects else None
    years = sorted({p['y'] for p in projects if p.get('y')})
    return ([round(area, 3) if area else None] + pop
            + [(lambda d: round(d, 2) if d < 10 else round(d))(p26 / area) if p26 and area else None,  # sparse desert mahallas keep decimals
               kid[0] if kid else None, kid[5] if kid else None, kid[6] if kid else None,
               round(edu[0], 1) if edu_ok else None, round(edu[1], 1) if edu_ok else None,
               round(edu[2] / 1000, 2) if edu_ok and edu[2] is not None else None,
               edu[5] if edu else None,
               awarded, len(projects), ', '.join(map(str, years)),
               round(awarded / p26) if p26 and linked else None,
               sum(1 for p in projects if p.get('status') == 'FINISHED') if linked else None,
               sum(p['paid'] for p in projects if p.get('paid') is not None) if any(p.get('paid') is not None for p in projects) else None]
            + [sum(p.get('grant') or 0 for p in projects if p.get('y') == y) if linked else None for y in BUDGET_YEARS]
            + [fund.get('balance') if fund else None]
            + [(fund.get('income') or {}).get(y) if fund else None for y in FUND_YEARS]
            + [(fund.get('spending') or {}).get(y, 0 if fund.get('spending') else None) if fund else None for y in FUND_YEARS]
            + [round(sum((fund.get('income') or {}).values()) / p26) if fund and p26 else None])


def header(lang):
    li = LANG_INDEX.get(lang, 0)
    import uzscript
    conv = (lambda x: uzscript.convert(x, lang)) if li == 0 and lang in ('uz', 'uzc') else (lambda x: x)
    unit = lambda u: UNIT_LABELS.get(u, (u, u, u))[li]
    return [conv(c[1][li] + (f' [{unit(c[2])}]' if c[2] and c[2] != 'count' else '')) for c in COLUMNS]


def notes(lang):
    """Rows for the Excel 'notes' sheet: column, label, unit, source."""
    li = LANG_INDEX.get(lang, 0)
    import uzscript
    conv = (lambda s: uzscript.convert(s, lang)) if li == 0 and lang in ('uz', 'uzc') else (lambda s: s)
    head = {0: ['Ustun', 'Nomi', 'Birlik', 'Manba'], 1: ['Столбец', 'Название', 'Единица', 'Источник'], 2: ['Column', 'Label', 'Unit', 'Source']}[li]
    return [[conv(x) for x in head]] + [[c[0], conv(c[1][li]), c[2], conv(c[3][li]) if c[3] else ''] for c in COLUMNS]


FOOTNOTE = ('Ochiq Mahalla tadqiqot loyihasi. Mahalla raqamlari tumanlar bo‘yicha rasmiy ma’lumotlardan olingan baho bo‘lib, rasmiy mahalla statistikasi emas. '
            'Bo‘sh katak — ma’lumot yo‘q yoki ishonchli baho yo‘q (nol emas). Litsenziya: CC BY 4.0.',
            'Исследовательский проект Ochiq Mahalla. Цифры по махаллям — оценки на основе официальных данных районов, а не официальная статистика махаллей. '
            'Пустая ячейка — нет данных или надёжной оценки (не ноль). Лицензия: CC BY 4.0.',
            'Ochiq Mahalla research project. Mahalla figures are estimates derived from official district data, not official mahalla statistics. '
            'An empty cell means no data or no reliable estimate (never zero). Licence: CC BY 4.0.')
