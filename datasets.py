"""Open-data catalogue (/yuklash): every published table as a stable CSV with a data dictionary.

Each dataset has a builder that returns (header, rows) from the files the build already writes, so the
downloads always match the site. app.py serves them at /download/dataset/<name>.csv (UTF-8 with BOM) and
the catalogue as JSON at /api/datasets. Licence: CC BY 4.0 (DATA_LICENSE.md).
"""
import csv
import hashlib
import io
import json
from functools import lru_cache
from pathlib import Path

LICENCE = 'CC BY 4.0'
CITATION = 'Shukurov, S. (2026). Ochiq Mahalla: An open data observatory for Uzbekistan’s mahallas. Data set and web application.'


def _json(path):
    return json.loads(Path(path).read_text())


def _units():
    """Indicator units from the district-page labels (English), used in the long tables."""
    return {'population': 'people', 'births_rate': 'per 1,000', 'net_migration': 'per 1,000', 'age65_share': '%',
            'kids_3_5': 'people', 'kids_7_13': 'people', 'unemployment': '%', 'employed': 'people', 'wage': 'UZS per month',
            'enterprises_rate': 'per 1,000', 'new_firms_rate': 'per 1,000', 'doctors_rate': 'per 10,000', 'beds_rate': 'per 10,000',
            'outpatient': 'clinics', 'water_share': '%', 'retail_pc': 'UZS per resident', 'services_pc': 'UZS per resident',
            'housing_rate': 'm² per resident', 'school_places': 'places'}


def _area_rows(level):
    d, meta = _json('web/atlas/districts.json'), _json('web/passport/meta.json')
    units = _units()
    proj = d.get('proj') or {}
    if level == 'district':
        areas = [(c, meta['districts'][c][0], meta['regions'][meta['districts'][c][1]], d['districts'][c]['s'],
                  (proj.get('districts') or {}).get(c)) for c in d['districts']]
    elif level == 'region':
        areas = [(k, meta['regions'][k], meta['regions'][k], s, (proj.get('regions') or {}).get(k)) for k, s in d['regions'].items()]
    else:
        areas = [('1700', 'Uzbekistan', '', d['national'], proj.get('national'))]
    rows = []
    for code, name, region, s, p in areas:
        for i, ind in enumerate(d['ind']):
            for y, v in zip(d['years'], s[i]):
                if v is not None:
                    rows.append([code, name, region, ind['key'], units.get(ind['key'], ''), y, v, 'official',
                                 'under_review' if ind['review'] else ''])
        if p:
            rows += [[code, name, region, 'population', 'people', y, v, 'projection_un_wpp2024', '']
                     for y, v in zip(proj['years'], p)]
    return ['code', 'name', 'region', 'indicator', 'unit', 'year', 'value', 'status', 'note'], rows


def _population():
    meta = _json('web/passport/meta.json')
    header = ['mahalla_id', 'mahalla', 'district_code', 'district', 'region'] + [f'pop_{y}' for y in range(2015, 2036)]
    rows = []
    for code in sorted(meta['districts']):
        d = _json(Path('web/passport/d', code.replace('+', '_') + '.json'))
        name, reg = meta['districts'][code][:2]
        for mid, r in sorted(d['mahallas'].items(), key=lambda x: int(x[0])):
            if r[11]:
                rows.append([int(mid), r[0], code, name, meta['regions'][reg], *r[11]])
    return header, rows


def _with_names(path, keep):
    meta = _json('web/passport/meta.json')
    names = {str(r[0]): r for r in _json('web/atlas/names.json')}
    with open(path, encoding='utf-8') as f:
        src = list(csv.DictReader(f))
    header = ['mahalla_id', 'mahalla', 'district_code', 'district', 'region'] + keep
    rows = []
    for r in src:
        n = names.get(r['mahalla_id'])
        code = n[2] if n else ''
        dn, rk = (meta['districts'][code][:2] if code else ('', ''))
        rows.append([int(r['mahalla_id']), n[1] if n else '', code, dn, meta['regions'].get(rk, ''), *[r[k] for k in keep]])
    return header, sorted(rows, key=lambda x: x[0])


def _district_table(path):
    meta = _json('web/passport/meta.json')
    with open(path, encoding='utf-8') as f:
        src = list(csv.DictReader(f))
    keep = [k for k in src[0] if k != 'district_code']
    # A ratio of two counts, not matched facilities: named for what it is; above 100 is flagged for reconciliation.
    rename = {'primary_care_mapped_pct': 'mapped_points_as_pct_of_official_count'}
    flag = 'primary_care_mapped_pct' in keep
    rows = [[r['district_code'], meta['districts'][r['district_code']][0], meta['regions'][meta['districts'][r['district_code']][1]], *[r[k] for k in keep]]
            + (['above 100: reconcile categories' if r['primary_care_mapped_pct'] and float(r['primary_care_mapped_pct']) > 100
                else 'no official count' if not r['primary_care_mapped_pct'] else ''] if flag else []) for r in src]
    return (['district_code', 'district', 'region'] + [rename.get(k, k) for k in keep] + (['ratio_note'] if flag else []), rows)


def _school_access():
    header, rows = _with_names('research/education_accessibility/mahalla_school_access.csv',
                               ['routed_share_pct', 'mean_network_m_routed', 'network_within_1000_routed_pct', 'network_within_2000_routed_pct', 'screen_status'])
    with open('research/education_accessibility/schools_inside.csv', encoding='utf-8') as f:
        inside = {int(r['mahalla_id']): r['schools_inside'] for r in csv.DictReader(f)}
    import access_status as AS
    ov = AS.overlap()
    st = header.index('screen_status')
    names = {0: 'no estimate', 1: 'routes for under 80% of counted children', 2: 'shown', 3: 'under 80% of children counted (boundary overlap)'}
    return (header + ['schools_inside', 'children_counted_pct', 'site_status'],
            [r + [inside[r[0]], AS.counted(r[0], ov), names[AS.status(r[st], r[0], ov)]] for r in rows])


def _counts():
    mc = _json('web/atlas/mahalla_count.json')
    rows = [['1700', 'Uzbekistan', int(y), n] for y, n in sorted(mc['series'].items())]
    meta = _json('web/passport/meta.json')
    rows += [[k, meta['regions'][k], mc['year'], v[0]] for k, v in sorted(mc['regions'].items())]
    return ['code', 'area', 'year', 'mahallas_official'], rows


def _dictionary():
    meta = _json('web/passport/meta.json')
    rows = [[i['key'], i['label'][2], i['unit'], i['period'], i['evidence'], i['scope'], i['rule'], i['limitations'],
             'superseded on screen' if i.get('hidden') else ''] for i in meta['indicators']]
    rows += [[k, k.replace('_', ' '), u, '2010-2026 (projection 2027-2035 for population)', 'official SIAT district statistics',
              'district, region, national', 'SIAT dataset; sums, ratios of sums or weighted means for merged districts', '', '']
             for k, u in _units().items()]
    return ['key', 'label', 'unit', 'period', 'evidence', 'scope', 'rule', 'limitations', 'note'], rows


# name: (titles uz/ru/en, descriptions uz/ru/en, builder, sources)
def _official_years():
    """Latest official population year and the date of the SIAT files in use (from the built districts.json)."""
    try:
        d = json.loads(Path('web/atlas/districts.json').read_text())
        return d['years'][-1], 'as of ' + (d.get('as_of') or '2026-12-08')
    except (OSError, ValueError, KeyError):
        return 2026, 'as of 2026-12-08'


OY, AS_OF = _official_years()

DATASETS = {
    'mahalla_population': (('Mahalla aholisi, 2015–2035', 'Население махаллей, 2015–2035', 'Mahalla population, 2015–2035'),
                           (f'Tumanning rasmiy aholisi (SIAT, 1-yanvar) mahallalarga taqsimlangan, 2015–{OY}; {OY + 1}–2035 — BMT WPP 2024 asosidagi prognoz. Mahallalar yig‘indisi tuman jamiga teng.', f'Официальное население района (SIAT, на 1 января), распределённое по махаллям, 2015–{OY}; {OY + 1}–2035 — прогноз на основе WPP 2024 ООН. Сумма махаллей равна итогу района.', f'Official district population (SIAT, 1 January) allocated to each mahalla, 2015–{OY}; projection based on UN WPP 2024, {OY + 1}–2035. Mahallas add up to the district.'),
                           _population, 'SIAT dataset 246; UN WPP 2024; WorldPop; GHSL'),
    'district_statistics': (('Tuman statistikasi, 2010–2035', 'Статистика районов, 2010–2035', 'District statistics, 2010–2035'),
                            ('205 ta tuman va shahar bo‘yicha 19 ta rasmiy SIAT ko‘rsatkichi (uzun format); 2035-yilgacha aholi prognozi.', '19 официальных показателей SIAT по 205 районам и городам (длинный формат); прогноз населения до 2035 г.', '19 official SIAT indicators for 205 districts and cities, long format; population projection to 2035.'),
                            lambda: _area_rows('district'), f'SIAT (stat.uz), {AS_OF}; UN WPP 2024'),
    'region_statistics': (('Hudud statistikasi, 2010–2035', 'Статистика регионов, 2010–2035', 'Region statistics, 2010–2035'),
                          ('Xuddi shu ko‘rsatkichlar 14 hudud bo‘yicha (uzun format); 2035-yilgacha aholi prognozi.', 'Те же показатели по 14 регионам (длинный формат); прогноз населения до 2035 г.', 'The same indicators for the 14 regions, long format; population projection to 2035.'),
                          lambda: _area_rows('region'), f'SIAT (stat.uz), {AS_OF}; UN WPP 2024'),
    'national_statistics': (('Respublika statistikasi, 2010–2035', 'Статистика по стране, 2010–2035', 'National statistics, 2010–2035'),
                            ('Xuddi shu ko‘rsatkichlar respublika bo‘yicha (uzun format); 2035-yilgacha aholi prognozi.', 'Те же показатели по стране (длинный формат); прогноз населения до 2035 г.', 'The same indicators for Uzbekistan, long format; population projection to 2035.'),
                            lambda: _area_rows('national'), 'SIAT (stat.uz); UN WPP 2024'),
    'children_3_5': (('3–5 yoshli bolalar, uch usul', 'Дети 3–5 лет, три метода', 'Children aged 3–5, three methods'),
                     ('3–5 yoshli bolalarning rasmiy tuman soni (SIAT, 2026) mahallalarga uch xil vazn bilan taqsimlangan (SOATO, WorldPop, GHSL); repaired ustuni 13.5-bosqichda to‘ldirilgan qiymatlarni belgilaydi.', 'Официальное число детей 3–5 лет по району (SIAT, 2026), распределённое по махаллям тремя способами (SOATO, WorldPop, GHSL); столбец repaired отмечает значения, дополненные на этапе 13.5.', 'Official district count of children aged 3–5 (SIAT 2026) allocated to mahallas by three weights (SOATO, WorldPop, GHSL); column repaired marks Stage 13.5 completions.'),
                     lambda: _with_names('research/kids_models/mahalla_age_3_5_models_repaired.csv', ['soato_2026', 'worldpop_2025', 'ghsl_2025', 'repaired']),
                     'SIAT dataset 2838; WorldPop; GHSL; Stage 13.4–13.5'),
    'school_access': (('Maktabga piyoda yo‘l (7–13 yosh)', 'Пеший путь до школы (7–13 лет)', 'Walking route to school (age 7–13)'),
                      ('Eng yaqin xaritalangan maktabdan 1 km va 2 km piyoda yo‘l ichida yashaydigan 7–13 yoshli bolalar ulushi; faqat screen_status = eligible_research qatorlaridan foydalaning.', 'Доля детей 7–13 лет в пределах 1 км и 2 км пешего пути до ближайшей школы на карте; используйте только строки со screen_status = eligible_research.', 'Share of children aged 7–13 within 1 km and 2 km of a mapped school by walking route; publish only rows with screen_status = eligible_research.'),
                      lambda: _school_access(),
                      'WorldPop 2026; OpenStreetMap (Geofabrik); Stage 13.6'),
    'health_map_completeness': (('Tibbiyot nuqtalari: xaritadagi va rasmiy son (tumanlar)', 'Медпомощь: точки на карте и официальное число (районы)', 'Health facilities: mapped points and official count (districts)'),
                                ('OpenStreetMap’dagi birlamchi tibbiy yordam va shifoxona nuqtalari hamda rasmiy ambulator muassasalar soni, tumanlar bo‘yicha.', 'Точки первичной помощи и больниц в OpenStreetMap и официальное число амбулаторных учреждений по районам.', 'OpenStreetMap primary-care and hospital points against the official number of outpatient facilities, by district.'),
                                lambda: _district_table('research/health_accessibility/district_completeness.csv'), 'OpenStreetMap (Geofabrik); SIAT dataset 1362; Stage 13.7'),
    'mahalla_counts': (('Mahallalar soni (rasmiy)', 'Число махаллей (офиц.)', 'Number of mahallas (official)'),
                       ('O‘zbekistondagi mahallalarning rasmiy soni yillar va hududlar bo‘yicha (oxirgi yil); har hafta tekshiriladi.', 'Официальное число махаллей в Узбекистане по годам и по регионам (последний год); проверяется еженедельно.', 'Official number of mahallas in Uzbekistan by year and by region (latest year); checked weekly.'),
                       _counts, 'SIAT dataset 4620'),
    'dictionary': (('Ma’lumotlar lug‘ati', 'Словарь данных', 'Data dictionary'),
                   ('Har bir ko‘rsatkichning ta’rifi, birligi, davri, ma’lumot turi, hisoblash qoidasi va cheklovlari.', 'Определение, единица, период, тип данных, правило расчёта и ограничения каждого показателя.', 'Definition, unit, period, evidence type, rule and limitations of every indicator.'),
                   _dictionary, 'Ochiq Mahalla'),
}


@lru_cache(maxsize=16)
def build_csv(name):
    header, rows = DATASETS[name][2]()
    s = io.StringIO()
    csv.writer(s).writerows([header, *rows])
    data = s.getvalue().encode('utf-8-sig')
    return data, len(rows), len(header), hashlib.sha256(data).hexdigest()


def catalogue():
    out = []
    for name, (titles, desc, _, src) in DATASETS.items():
        data, n, cols, sha = build_csv(name)
        out.append(dict(name=name, title=list(titles), description=list(desc), source=src, rows=n, columns=cols,
                        bytes=len(data), sha256=sha, url=f'/download/dataset/{name}.csv', licence=LICENCE))
    return out
