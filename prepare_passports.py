"""Build digital-passport and early-warning files from the Stage 12.2 research database export.

Inputs (committed in research/stage12/):
  research_display_wide.csv.gz  - 28 conditional display indicators, values already masked to eligible only
  indicator_registry.csv        - unit, period, evidence class, scope, rule and limitations per indicator
  source_manifest.csv           - source archive/member with SHA-256 hashes
  mahalla_meta.csv              - area, vegetation sampling scale and boundary-repair flag
and web/stage8.zip (Stage 7/8 context: 2021-2025 histories and screening flags).

Outputs (web/passport/): meta.json, warning.json, d/<district>.json.
It also writes research_index.json + stage8_context.csv so /research/<id> can seek one row.
Standard library only. Seven experimental indicators are never read (they are absent from the export).
"""
import csv, gzip, io, json, math, statistics, zipfile
from collections import defaultdict
from pathlib import Path

SRC = Path('research/stage12')
OUT = Path('web/passport')
(OUT / 'd').mkdir(parents=True, exist_ok=True)

# Display order, editorial trilingual labels and passport group (from the Stage 12.3 prototype).
LABELS = '''ghsl_population_2025|Aholi soni — sun’iy yo‘ldosh modeli (GHSL, 2025)|Население — спутниковая модель (GHSL, 2025)|Population — satellite model (GHSL, 2025)|demo
population_2026_conditional|Aholi soni, 2026-yil 1-yanvar (tuman bo‘yicha rasmiy son, taqsimlangan)|Население на 1 января 2026 (официальный итог района, распределён)|Population, 1 January 2026 (official district total, allocated)|demo
ghsl_population_change|Aholi sonining o‘zgarishi|Изменение численности населения|Population change|demo
ghsl_built_surface_2025|Qurilgan maydon|Площадь застроенной поверхности|Built-up surface area|demo
ghsl_built_change|Qurilgan maydon o‘zgarishi|Изменение застроенной поверхности|Built-up surface change|demo
landsat_summer_lst|Yozda yer yuzasi harorati (Landsat)|Летняя температура поверхности (Landsat)|Summer surface temperature (Landsat)|env
sentinel_vegetation_fraction|O‘simlik qoplami ulushi|Доля растительного покрова|Vegetation cover proxy|env
vegetation_change|O‘simlik qoplami o‘zgarishi|Изменение растительного покрова|Vegetation cover change|env
modis_ndvi_2025|Yozgi NDVI (MODIS)|Летний NDVI (MODIS)|Summer NDVI (MODIS)|env
modis_summer_lst_2025|Yozda yer yuzasi harorati (MODIS)|Летняя температура поверхности (MODIS)|Summer surface temperature (MODIS)|env
annual_hot_days_2025|Issiq kunlar (≥35°C)|Жаркие дни (≥35°C)|Hot days (≥35°C)|climate
rain_anomaly_2025|Yog‘inning me’yordan farqi|Аномалия осадков|Rainfall anomaly|climate
climatic_water_deficit_baseline|Iqlimiy suv tanqisligi|Климатический дефицит влаги|Climatic water deficit|climate
pdsi_2024|Qurg‘oqchilik indeksi (PDSI)|Индекс засухи (PDSI)|Drought index (PDSI)|climate
fine_mineral_dust|Mayda mineral chang|Мелкодисперсная минеральная пыль|Fine mineral dust|hazard
aral_distance|Qurigan Orol dengizigacha masofa|Расстояние до комплекса Аральского моря|Distance to Aral Sea complex|hazard
saline_crop_share|Sho‘rlangan ekin maydoni ulushi|Доля засоленных посевных площадей|Saline cropland share|hazard
flood_both_model_population|Suv toshqini xavfi ostidagi aholi (ikki model bo‘yicha)|Население в зоне совпадения двух моделей затопления|Population in overlapping flood models|hazard
district_unemployment|Ishsizlik (tuman)|Безработица (район)|Unemployment (district)|district
district_wage|Ish haqi (tuman)|Заработная плата (район)|Wages (district)|district
district_enterprise_density|Korxonalar zichligi (tuman)|Плотность предприятий (район)|Enterprise density (district)|district
district_housing_water|Uy-joylarning suv bilan ta’minlanishi (tuman)|Водоснабжение жилья (район)|Housing water provision (district)|district
population_2035_baseline_soato|2035-yil aholi ssenariysi (SOATO)|Сценарий населения 2035 (СОАТО)|2035 population scenario (SOATO)|future
population_2035_baseline_worldpop|2035-yil aholi ssenariysi (WorldPop)|Сценарий населения 2035 (WorldPop)|2035 population scenario (WorldPop)|future
hot_days_delta_2035_ssp245|Qo‘shimcha issiq kunlar (SSP2-4.5)|Дополнительные жаркие дни (SSP2-4.5)|Additional hot days (SSP2-4.5)|future
hot_days_delta_2035_ssp585|Qo‘shimcha issiq kunlar (SSP5-8.5)|Дополнительные жаркие дни (SSP5-8.5)|Additional hot days (SSP5-8.5)|future
joint_fine_heat_vegetation|Harorat — 20 m aniqlikdagi o‘simlik ma’lumoti bilan|Температура — совместная выборка с растительностью 20 м|Heat — joint fine vegetation sample|alt
vegetation_change_fine|O‘simlik qoplami o‘zgarishi — 20 m aniqlikda|Изменение растительности — выборка 20 м|Vegetation change — fine sample|alt'''

CAVEATS = {
 'demo': ['Model bahosi, rasmiy mahalla statistikasi emas. Qurilgan maydon yashash maydoni degani emas.', 'Модельная оценка, не официальная статистика махалли. Застроенная поверхность не равна жилой площади.', 'Model estimate; not an official local count. Built surface is not floor space.'],
 'future': ['Ssenariy, aniq prognoz emas. Turli modellar natijalarini birlashtirmang.', 'Сценарий, не точный прогноз. Не объединяйте альтернативные модели.', 'Scenario, not a deterministic forecast. Do not average alternative models.'],
 'env': ['Sun’iy yo‘ldosh ma’lumoti. Yer yuzasi harorati havo harorati emas; o‘simlik qoplamiga ekinlar ham kiradi.', 'Спутниковый показатель. Температура поверхности не равна температуре воздуха; растительность включает посевы.', 'Satellite-derived; surface temperature is not air temperature, and vegetation includes crops.'],
 'alt': ['Muqobil ko‘rinish; mustaqil o‘lchov emas.', 'Альтернативная выборка, не независимое измерение.', 'Alternative eligibility view, not an independent measurement.'],
 'climate': ['Yirik kataklar bo‘yicha baho, mahalliy meteostansiya o‘lchovi emas. Suv balansi ichimlik yoki sug‘orish suvi borligini bildirmaydi.', 'Оценка по крупной сетке, не данные местной станции. Водный баланс не равен доступности питьевой или оросительной воды.', 'Coarse gridded estimate, not a local station reading. Water balance is not water supply.'],
 'hazard': ['Model yoki bilvosita ko‘rsatkich; kuzatilgan zarar yoki odamlarga bevosita ta’sir emas.', 'Модель или пространственный прокси, не наблюдаемый ущерб и не личная экспозиция.', 'Model or spatial proxy, not observed damage or personal exposure.'],
 'district': ['Tuman ma’lumoti, mahalla statistikasi emas. SIATning birlamchi metama’lumotlarini tekshirish kerak.', 'Данные района, не статистика махалли. Необходима проверка первичных метаданных SIAT.', 'District context, not mahalla statistics. Original SIAT metadata requires verification.']}
# Uzbek and Russian for the registry's English provenance text (period, scope, rule, limitations). The English
# fields stay as they are for the CSV/Excel downloads; the pages use the *_i18n copies.
I18N = {
 # periods
 '2019–20 vs 2024–26': ('2019–2020 va 2024–2026', '2019–2020 и 2024–2026'),
 '2024 on fixed 2022 crop footprint': ('2024 (2022-yilgi ekin maydonlari bo‘yicha)', '2024 (по посевным площадям 2022 г.)'),
 '2031–2040 vs 1991–2020': ('2031–2040 va 1991–2020', '2031–2040 и 1991–2020'),
 'historical 1985–89 / recent 2017–21': ('1985–1989 va 2017–2021', '1985–1989 и 2017–2021'),
 'historical RP100 / GHSL 2025': ('100 yillik toshqin / GHSL 2025', 'паводок раз в 100 лет / GHSL 2025'),
 'source-specific 2025–2026': ('2025–2026 (manbaga qarab)', '2025–2026 (в зависимости от источника)'),
 'summer 2025': ('2025-yil yozi', 'лето 2025'),
 # scope
 'mahalla polygon': ('mahalla chegarasi bo‘yicha', 'в границах махалли'),
 'district, inherited by mahalla': ('tuman bo‘yicha (mahallaga ham beriladi)', 'по району (передаётся махалле)'),
 # rules
 '12 valid months': ('12 oy ma’lumoti bor', 'есть данные за 12 месяцев'),
 '30 valid years': ('30 yillik ma’lumot bor', 'есть данные за 30 лет'),
 '8 valid models': ('8 ta model natijasi bor', 'есть результаты 8 моделей'),
 'finite/nonmissing': ('qiymat mavjud', 'значение есть'),
 'grid eligible and Aqueduct >=95% valid': ('katak mos va Aqueduct ma’lumotining ≥95 foizi yaroqli', 'ячейка подходит и ≥95% данных Aqueduct корректны'),
 'represented and finite': ('qiymat mavjud', 'значение есть'),
 'source LST quality': ('manbadagi harorat sifati talabi', 'требование к качеству температуры в источнике'),
 'source crop eligibility': ('manbadagi ekin maydoni talabi', 'требование к посевной площади в источнике'),
 'source joint fine eligibility': ('20 m ma’lumotlar sifati talabi', 'требование к качеству данных 20 м'),
 'source matched coverage quality': ('ikki davr qamrovi mos kelishi talabi', 'требование к совпадению охвата двух периодов'),
 'source quality, 20m only': ('sifat talabi, faqat 20 m', 'требование к качеству, только 20 м'),
 'source vegetation quality': ('manbadagi o‘simlik ma’lumoti sifati talabi', 'требование к качеству данных о растительности'),
 'valid area >=50%; provisional audit gate': ('hududning ≥50 foizida yaroqli ma’lumot; dastlabki tekshiruv', 'корректные данные на ≥50% площади; предварительная проверка'),
 # limitations
 'GHSL 2025 projection; not official population or floor space.': ('GHSL 2025 prognozi; rasmiy aholi soni yoki bino maydoni emas.', 'Прогноз GHSL на 2025 год; не официальная численность населения и не площадь зданий.'),
 'Conditional district allocation, not official local count; retain both allocation methods.': ('Tuman ma’lumotini taqsimlash natijasi, mahallaning rasmiy hisobi emas; ikkala taqsimlash usuli ham saqlanadi.', 'Результат распределения районного итога, не официальный учёт по махалле; сохраняются оба метода распределения.'),
 'Mean of pixel temporal medians; not air temperature.': ('Piksellarning vaqt bo‘yicha medianalari o‘rtachasi; havo harorati emas.', 'Среднее из медиан по пикселям за период; не температура воздуха.'),
 'Includes crops; distinguish 20m vs 100m sampling.': ('Ekinlar ham kiradi; 20 m va 100 m aniqlikdagi baholarni farqlang.', 'Включает посевы; различайте оценки с разрешением 20 м и 100 м.'),
 '20/100m samples separate; vegetation including crops.': ('20 m va 100 m aniqlikdagi baholar alohida; o‘simliklarga ekinlar ham kiradi.', 'Оценки 20 м и 100 м раздельны; растительность включает посевы.'),
 'Coarse source grid; not a local station reading.': ('Manba kataklari yirik; mahalliy meteostansiya o‘lchovi emas.', 'Крупная сетка источника; не данные местной метеостанции.'),
 'Not irrigation or drinking water availability.': ('Sug‘orish yoki ichimlik suvi borligini bildirmaydi.', 'Не показывает наличие поливной или питьевой воды.'),
 '2025 not present; cross-product rainfall anomaly sign disagreement unresolved.': ('2025-yil ma’lumoti yo‘q; turli manbalarda yog‘in farqi yo‘nalishidagi nomuvofiqlik hal etilmagan.', 'Данных за 2025 год нет; расхождение источников в знаке аномалии осадков не устранено.'),
 'Coarse MERRA2 grid; not monitored PM2.5 or Aral source attribution.': ('MERRA-2 kataklari yirik; o‘lchangan PM2.5 emas va changning Oroldan kelganini ko‘rsatmaydi.', 'Крупная сетка MERRA-2; не измеренные PM2.5 и не указание на Арал как источник пыли.'),
 'Representative point to mapped complex; proximity is not personal exposure.': ('Mahallaning markaziy nuqtasidan xaritadagi Orol hududigacha; yaqinlik odamlarga bevosita ta’sirni bildirmaydi.', 'От центральной точки махалли до картированного Арала; близость не означает прямого воздействия на людей.'),
 'Not current measured salinity; noneligible includes below-scope land.': ('Hozirgi o‘lchangan sho‘rlanish emas; baholanmagan joylarga ekin maydoni yetarli bo‘lmagan yerlar ham kiradi.', 'Не текущая измеренная засолённость; к неоценённым относятся и земли без достаточной посевной площади.'),
 'Modeled overlap; JRC unmapped not verified dry. No observed flood counts.': ('Modellar kesishmasi; JRC xaritasida yo‘q joylar quruq ekani tekshirilmagan. Kuzatilgan toshqinlar soni emas.', 'Пересечение моделей; места вне карты JRC не проверены как сухие. Не число наблюдавшихся паводков.'),
 'Not a mahalla statistic; verify original SIAT metadata before publication.': ('Mahalla statistikasi emas; e’lon qilishdan oldin SIATning birlamchi metama’lumotlarini tekshiring.', 'Не статистика махалли; перед публикацией сверьте исходные метаданные SIAT.'),
 'Coarse CMIP6 scenario, not a deterministic forecast.': ('CMIP6 yirik ssenariysi, aniq prognoz emas.', 'Крупномасштабный сценарий CMIP6, не точный прогноз.'),
 'Research screening denominator; not resident exposure.': ('Tadqiqot uchun maxraj; aholiga ta’sirni bildirmaydi.', 'Знаменатель для исследования; не воздействие на жителей.'),
 'Alternative eligibility view of vegetation change; includes crops; 20 m sampling only; not an independent measurement.': ('O‘simlik qoplami o‘zgarishining muqobil ko‘rinishi; ekinlar ham kiradi; faqat 20 m aniqlik; mustaqil o‘lchov emas.', 'Альтернативный вид изменения растительности; включает посевы; только разрешение 20 м; не независимое измерение.'),
}
def i18n(en):
    uz, ru = I18N.get(en, (en, en))
    return [uz, ru, en]
# Population indicators share the 'demo' group but the built-area sentence does not apply to them.
CAVEAT_KEY = {k: ['Model bahosi, rasmiy mahalla statistikasi emas.', 'Модельная оценка, не официальная статистика махалли.', 'Model estimate; not an official local count.']
              for k in ('ghsl_population_2025', 'ghsl_population_change')}
CAVEAT_KEY['population_2026_conditional'] = ['Tumanning rasmiy aholisi mahallalarga taqsimlangan; mahallaning rasmiy hisobi emas.', 'Официальное население района, распределённое по махаллям; не официальный учёт по махалле.', 'Official district population allocated to mahallas; not an official local count.']
STRATIFIED = {'sentinel_vegetation_fraction', 'vegetation_change', 'vegetation_change_fine', 'joint_fine_heat_vegetation'}
STATUS = {'eligible': 0, 'missing': 1, 'not_eligible': 2}
YEARS = [2021, 2022, 2023, 2024, 2025]
HISTORY = [('hot35', ['Issiq kunlar (≥35°C)', 'Жаркие дни (≥35°C)', 'Hot days (≥35°C)'], 'days', 'ERA5-Land'),
           ('ndvi', ['Yozgi NDVI (MODIS)', 'Летний NDVI (MODIS)', 'Summer NDVI (MODIS)'], 'index', 'MODIS'),
           ('rain_mm', ['Yillik yog‘in', 'Годовые осадки', 'Annual rainfall'], 'mm', 'CHIRPS')]
# Early-warning screening signals (bit flags). Thresholds reproduce the research stages; none is a risk probability.
SIGNALS = [
 ('compound', ['Bir vaqtda kamida ikkita ekologik muammo', 'Не менее двух экологических нагрузок одновременно', 'Two or more environmental pressures'],
  ['Issiq kunlar ko‘payishi, yog‘in kamligi va o‘simlik qoplami qisqarishidan kamida ikkitasi (2025; eng noqulay 25%).', 'Не менее двух из трёх: рост жарких дней, дефицит осадков, снижение растительности (2025, 25% хвост).', 'At least two of three conditions: an increase in hot days, a rainfall deficit and a decline in vegetation (2025; adverse 25% tail).']),
 ('compound_robust', ['Barqaror: barcha chegaraviy qiymatlarda saqlanadi', 'Устойчиво при всех порогах', 'Robust across all thresholds'],
  ['20%, 25% va 30% chegaraviy qiymatlarning har birida aniqlangan.', 'Выявлено при порогах 20%, 25% и 30%.', 'Identified at each of the 20%, 25% and 30% thresholds.']),
 ('combined', ['Ekologik muammo + tumanning ijtimoiy-iqtisodiy zaifligi', 'Экологическая нагрузка + социально-экономическая уязвимость района', 'Environmental pressure + district socioeconomic vulnerability'],
  ['Uchala chegaraviy qiymatda; ijtimoiy qismi — tuman bo‘yicha tajribaviy indeks (HIZI).', 'При всех трёх порогах; социальная часть — экспериментальный районный индекс (HIZI).', 'At all three cut-offs; the socioeconomic part is an experimental district-level index (HIZI).']),
 ('heat_green', ['Issiq yuza va kam o‘simlik (2025-yil yozi)', 'Жаркая поверхность и мало растительности (лето 2025)', 'High surface temperature and low vegetation (summer 2025)'],
  ['Landsat harorati eng yuqori chorakda, Sentinel-2 o‘simlik ulushi esa eng quyi chorakda (taqqoslash mumkin bo‘lgan 7 329 mahalla).', 'Температура Landsat в верхнем квартиле и доля растительности Sentinel-2 в нижнем (7 329 сопоставимых махаллей).', 'Landsat surface temperature in the top quartile and Sentinel-2 vegetation in the bottom quartile (7,329 comparable mahallas).']),
 ('veg_loss', ['O‘simlik qoplami ≥5 foiz punktga kamaygan', 'Растительный покров сократился на ≥5 п.п.', 'Vegetation cover down ≥5 pp'],
  ['2019–2020 va 2024–2026-yillar yozi solishtirildi; ekinlar ham hisobga olingan.', 'Сравнение лета 2019–20 и 2024–26; включает посевы.', 'Comparison of summers 2019–20 and 2024–26; cropland is included.'])]


def num(x):
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    return v if math.isfinite(v) else None


# Replaced on screen by the official-first population series (UN WPP 2024 after 2026); kept in downloads.
HIDDEN = {'population_2035_baseline_soato', 'population_2035_baseline_worldpop'}


def pid_ok(mid, rows):
    return all(r[0] != mid for r in rows) and len({r[0] for r in rows}) == len(rows)


def dkey(code):
    return code.replace('+', '_')


registry = {r['indicator']: r for r in csv.DictReader(open(SRC / 'indicator_registry.csv', encoding='utf-8'))}
sources = {(r['archive'], r['member']): r for r in csv.DictReader(open(SRC / 'source_manifest.csv', encoding='utf-8'))}
order = []
indicators = []
for line in LABELS.splitlines():
    key, uz, ru, en, group = line.split('|')
    reg = registry[key]
    assert reg['release_status'] == 'conditional research display', key
    src = sources[(reg['archive'], reg['member'])]
    order.append(key)
    indicators.append(dict(key=key, label=[uz, ru, en], group=group, unit=reg['unit'], period=reg['period'],
                           evidence=reg['evidence_class'], scope=reg['spatial_scope'], rule=reg['rule'],
                           limitations=reg['limitations'], archive=reg['archive'], member=reg['member'],
                           sha256=src['member_sha256'], caveat=CAVEAT_KEY.get(key, CAVEATS[group]), stratified=key in STRATIFIED,
                           period_i18n=i18n(reg['period']), scope_i18n=i18n(reg['spatial_scope']), rule_i18n=i18n(reg['rule']),
                           limitations_i18n=i18n(reg['limitations']),
                           expected=int(reg['eligible']), hidden=key in HIDDEN))
held = [k for k, r in registry.items() if r['release_status'] != 'conditional research display']
assert len(order) == 28 and len(held) == 7

meta_rows = {int(r['mahalla_id']): r for r in csv.DictReader(open(SRC / 'mahalla_meta.csv'))}
with zipfile.ZipFile('web/stage8.zip') as z:
    raw = z.read('stage8_mahalla_context.csv')
ctx = {int(r['mahalla_id']): r for r in csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))}

profiles = {}
regions, district_region, district_name = {}, {}, {}
with gzip.open(SRC / 'research_display_wide.csv.gz', 'rt', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        mid = int(r['mahalla_id'])
        assert r.get(held[0]) is None, 'held indicator present in export'
        regions[r['reg_key']] = r['reg_lat']
        district_region[r['dist_code']] = r['reg_key']
        district_name[r['dist_code']] = r['dist_lat']
        values, status = [], []
        for k in order:
            st = STATUS[r[k + '__status']]
            v = num(r[k]) if st == 0 else None
            assert (v is not None) == (st == 0), (mid, k)
            values.append(v)
            status.append(st)
        profiles[mid] = dict(name=r['name_lat'].strip(), dist=r['dist_code'], reg=r['reg_key'], v=values, s=status,
                             scale=int(num(meta_rows[mid]['vegetation_scale_m']) or 0),
                             area=num(meta_rows[mid]['area_km2']), repaired=meta_rows[mid]['repaired'] == '1')
assert len(profiles) == 9471 and set(profiles) == set(ctx) == set(meta_rows)
for i, ind in enumerate(indicators):
    assert sum(p['v'][i] is not None for p in profiles.values()) == ind['expected'], ind['key']

# Histories with the prototype's provisional gate: finite value and >=50% valid area; no interpolation.
for mid, p in profiles.items():
    c = ctx[mid]
    hist = []
    for prefix, *_ in HISTORY:
        row = []
        for y in YEARS:
            v = num(c.get(f'{prefix}_{y}'))
            cov = num(c.get(f'{prefix}_{y}_valid_area_fraction'))
            row.append(round(v, 4) if v is not None and cov is not None and cov >= .5 else None)
        hist.append(row)
    p['h'] = hist

# Screening signals.
ki = {k: i for i, k in enumerate(order)}
joint = [(mid, p['v'][ki['joint_fine_heat_vegetation']], p['v'][ki['sentinel_vegetation_fraction']]) for mid, p in profiles.items()
         if p['v'][ki['joint_fine_heat_vegetation']] is not None and p['v'][ki['sentinel_vegetation_fraction']] is not None]
heat_q3 = statistics.quantiles([t for _, t, _ in joint], n=4)[2]
green_q1 = statistics.quantiles([g for _, _, g in joint], n=4)[0]
hot_green = {mid for mid, t, g in joint if t >= heat_q3 and g <= green_q1}
for mid, p in profiles.items():
    c = ctx[mid]
    flags = [c['compound_environment_q75'] == '1',
             all(c['compound_environment_' + q] == '1' for q in ('q70', 'q75', 'q80')),
             c['combined_priority_all_three_thresholds'] == '1',
             mid in hot_green,
             (p['v'][ki['vegetation_change']] or 0) <= -5 and p['v'][ki['vegetation_change']] is not None]
    p['w'] = sum(1 << b for b, on in enumerate(flags) if on)
counts = [sum(1 for p in profiles.values() if p['w'] >> b & 1) for b in range(len(SIGNALS))]
assert counts[0] == 914 and counts[1] == 572 and counts[2] == 221, counts

# Benchmarks: unweighted medians over eligible units; district context counted once per district;
# vegetation-derived indicators compared only within the same sampling resolution.
B = defaultdict(list)
seen = set()
for mid, p in profiles.items():
    for i, v in enumerate(p['v']):
        if v is None:
            continue
        ind = indicators[i]
        s = str(p['scale']) if ind['stratified'] else 'all'
        scopes = ['N', 'R:' + p['reg'], 'D:' + p['dist']]
        if ind['group'] == 'district':
            if (p['dist'], i) in seen:
                continue
            seen.add((p['dist'], i))
            scopes = scopes[:2]
        for scope in scopes:
            B[f'{i}|{s}|{scope}'].append(v)
bench = {k: [round(statistics.median(v), 6), len(v)] for k, v in B.items()}

# Stage 12.4: territorial distributions (unweighted quantiles), national percentiles and structural peers.
DIST = {}
for r in csv.DictReader(gzip.open('research/stage12_4/territorial_distributions.csv.gz', 'rt', encoding='utf-8')):
    scope = {'national': 'N', 'region': 'R:' + r['geography'], 'district': 'D:' + r['geography']}[r['scope']]
    q = [num(r[k]) for k in ('p10', 'p25', 'median', 'p75', 'p90')]
    DIST[f"{ki[r['indicator']]}|{r['sampling_m']}|{scope}"] = None if q[2] is None else [round(x, 6) for x in q] + [int(r['eligible_units']), int(r['total_units'])]
assert len(DIST) == 6220 and sum(v is not None for v in DIST.values()) == 5474
for k, (med, n) in bench.items():  # Stage 12.3 medians and Stage 12.4 quantiles must agree
    assert DIST[k] is not None and abs(DIST[k][2] - med) < 1e-4 * max(1, abs(med)) and DIST[k][5] == n, k

# National percentile: 100*(below + 0.5*equal)/n among eligible units of the same stratum (district context once per district).
for i, ind in enumerate(indicators):
    groups = defaultdict(list)
    seen_d = set()
    for mid, p in profiles.items():
        v = p['v'][i]
        if v is None:
            continue
        s = str(p['scale']) if ind['stratified'] else 'all'
        if ind['group'] == 'district':
            if p['dist'] in seen_d:
                continue
            seen_d.add(p['dist'])
        groups[s].append(v)
    ranks = {s: sorted(vals) for s, vals in groups.items()}
    from bisect import bisect_left, bisect_right
    for p in profiles.values():
        p.setdefault('pct', [None] * len(indicators))
        v = p['v'][i]
        if v is None:
            continue
        vals = ranks[str(p['scale']) if ind['stratified'] else 'all']
        lo, hi = bisect_left(vals, v), bisect_right(vals, v)
        p['pct'][i] = round(100 * (lo + 0.5 * (hi - lo)) / len(vals))

peers = defaultdict(list)
for r in csv.DictReader(gzip.open('research/stage12_4/structural_peers.csv.gz', 'rt', encoding='utf-8')):
    peers[int(r['mahalla_id'])].append((int(r['neighbor_order']), int(r['peer_id']), float(r['distance'])))
assert sum(map(len, peers.values())) == 47180 and len(peers) == 9436
pc = ki['ghsl_population_change']
for mid, p in profiles.items():
    p['peers'] = [[pid, round(d, 4), profiles[pid]['name'], profiles[pid]['dist'], None if profiles[pid]['v'][pc] is None else round(profiles[pid]['v'][pc], 2)]
                  for _, pid, d in sorted(peers.get(mid, []))]
    assert pid_ok(mid, p['peers'])

# Stage 8 network access (experimental, held from verified display) and WorldPop 2015-2030 series.
SERVICES = ['school', 'kindergarten', 'healthcare', 'hospital', 'bus_stop']
history_wp = json.loads(gzip.decompress(__import__('base64').b64decode(Path('web/mahalla-history.b64').read_text())))
# Mahalla population by year, 2015-2035 (agreed rule: official first, then the UN-based projection).
# SIAT publishes no mahalla population, so each district's figure (official SIAT 246 to 1 January 2026,
# then population.py's projection anchored to UN WPP 2024) is allocated to its mahallas:
#   share_m(y) = cond_m x g_m(y) / sum_k cond_k x g_k(y),  g_m(y) = WorldPop_m(y) / WorldPop_m(2026)
# cond_m is the conditional 2026 estimate (the district's official 2026 total allocated by settlement).
# WorldPop levels are unreliable in Uzbekistan (only 30% of district sums within 25% of the official
# totals), so it only shapes how shares drift; ratios are clipped to [0.25, 4] and held after 2030.
# Mahallas therefore always add up to the official (or projected) district total.
import population as POP
import border
POPS = POP.build()
POP_YEARS = list(range(2015, 2036))
WP_2026 = 2026 - 2015
for mid, p in profiles.items():
    c = ctx[mid]
    p['svc'] = [[None if num(c.get(f'stage8_{k}_{f}')) is None else round(num(c.get(f'stage8_{k}_{f}')), 1)
                 for f in ('mean_route_m', 'within_pct_routable', 'routable_pct')] for k in SERVICES]
# Stage 13.6 (research/education_accessibility): share of children aged 7-13 within 1 km and 2 km of a mapped
# school by walking route, mean route, routed share and status (2 shown, 1 below the 80% routing check, 0 none).
# Status: access_status.py (0 none, 1 below the routing check, 2 shown, 3 too few residents counted: boundary overlap).
import access_status as AS
OV = AS.overlap()
with open('research/education_accessibility/mahalla_school_access.csv', encoding='utf-8') as f:
    edu = {int(r['mahalla_id']): r for r in csv.DictReader(f)}
with open('research/education_accessibility/schools_inside.csv', encoding='utf-8') as f:
    inside = {int(r['mahalla_id']): int(r['schools_inside']) for r in csv.DictReader(f)}
assert len(edu) == 9471 and len(inside) == 9471
for mid, p in profiles.items():
    r = edu[mid]
    val = lambda k, d=1: None if r[k] == '' else round(float(r[k]), d)
    # Shares keep the study's precision (3 decimals) so a small positive share is never shown as a measured zero.
    p['edu'] = [val('network_within_1000_routed_pct', 3), val('network_within_2000_routed_pct', 3), val('mean_network_m_routed'),
                val('routed_share_pct'), AS.status(r['screen_status'], mid, OV), inside[mid],  # [5] mapped schools inside
                AS.counted(mid, OV)]  # [6] % of the child proxy counted (the rest lies in overlapping boundary cells)
# Stage 13.7 (research/health_accessibility): primary-care walking access and the district's facility-map
# completeness. health = [within 2 km, within 5 km, mean route, routed %, status, map completeness %, mapped, official].
with open('research/health_accessibility/mahalla_health_access.csv', encoding='utf-8') as f:
    hacc = {int(r['mahalla_id']): r for r in csv.DictReader(f) if r['facility_type'] == 'primary'}
with open('research/health_accessibility/district_completeness.csv', encoding='utf-8') as f:
    hmap = {r['district_code']: r for r in csv.DictReader(f)}
assert len(hacc) == 9471 and len(hmap) == 205
# The 2 km / 5 km study also routed to points past the border: show nothing where one is within 5 km.
ABROAD = [(q[0], q[1]) for q in json.loads(Path('web/health-points.json').read_text())
          if q[2] in ('family', 'clinic', 'doctors') and not border.inside(q[0], q[1])]
with open('research/walking_access/mahalla_walking.csv', encoding='utf-8') as f:
    centres = {int(r['mahalla_id']): (r['origin_lat'], r['origin_lon']) for r in csv.DictReader(f)}
for mid, p in profiles.items():
    r, c = hacc[mid], hmap[p['dist']]
    val = lambda k, d=1: None if r[k] == '' else round(float(r[k]), d)
    p['health'] = [val('network_within_2000_routed_pct', 3), val('network_within_5000_routed_pct', 3), val('mean_network_m_routed'),
                   val('routed_share_pct'), AS.status(r['screen_status'], mid, OV, 'health'),
                   None if c['primary_care_mapped_pct'] == '' else float(c['primary_care_mapped_pct']),
                   int(c['osm_primary_care_points']), None if c['official_outpatient_facilities'] == '' else int(float(c['official_outpatient_facilities'])),
                   AS.counted(mid, OV, 'health'), c['official_year'] or None]  # [8] % of population counted, [9] official count year
    if centres[mid][0] and border.within_km(*centres[mid], ABROAD, 5):
        p['health'][0:3] = [None, None, None]
        p['health'][4] = 0
cond_i = ki['population_2026_conditional']
members = defaultdict(list)
for mid, p in profiles.items():
    members[p['dist']].append(mid)
for code, mids in members.items():
    dser = POP.code_series(POPS, code)
    weights = {}
    for mid in mids:
        cond, wp = profiles[mid]['v'][cond_i], history_wp.get(str(mid))
        if cond is None:
            continue
        base = wp[WP_2026] if wp and wp[WP_2026] else None
        g = [1.0 if base is None or wp[min(k, len(wp) - 1)] is None else min(4.0, max(0.25, wp[min(k, len(wp) - 1)] / base))
             for k in range(len(POP_YEARS))]
        weights[mid] = [cond * x for x in g]
    for mid in mids:
        w = weights.get(mid)
        profiles[mid]['wp'] = None if w is None else [
            round(dser[y] * w[k] / sum(v[k] for v in weights.values())) for k, y in enumerate(POP_YEARS)]
for code, mids in members.items():
    got = sum(profiles[m]['wp'][WP_2026] for m in mids if profiles[m]['wp'])
    assert abs(got - POP.code_series(POPS, code)[2026]) <= len(mids), code

# The calibrated series replaces the raw file for every page (directory timeline included).
calibrated = {str(mid): p['wp'] for mid, p in profiles.items() if p['wp']}
(OUT / 'mahalla-history.b64').write_bytes(__import__('base64').b64encode(gzip.compress(
    json.dumps(calibrated, separators=(',', ':')).encode(), mtime=0)))

dir_index = {}
for i in range(len(json.loads(Path('web/directory/regions.json').read_text()))):
    for code in json.loads(Path(f'web/directory/{i}.json').read_text()):
        dir_index[code] = i
assert set(dir_index) == set(district_name)
meta = dict(version='Stage 12.2 database v0.1 · Stage 12.3 passport · 2026-12-07', indicators=indicators,
            regions=regions, districts={k: [district_name[k], district_region[k], dir_index[k]] for k in district_name},
            history=[dict(key=k, label=l, unit=u, source=s, years=YEARS) for k, l, u, s in HISTORY],
            signals=[dict(key=k, label=l, note=n, count=counts[b]) for b, (k, l, n) in enumerate(SIGNALS)],
            thresholds=dict(heat_q3=round(heat_q3, 2), green_q1=round(green_q1 * 100, 2)),
            bench={k: v for k, v in bench.items() if not k.split('|')[2].startswith('D:')},
            dist={k: v for k, v in DIST.items() if not k.split('|')[2].startswith('D:')}, held=held, services=SERVICES, mahallas=len(profiles))
dump = lambda obj: json.dumps(obj, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
(OUT / 'meta.json').write_text(dump(meta))

by_district = defaultdict(dict)
for mid, p in profiles.items():
    v = [None if x is None else round(x, 6) for x in p['v']]
    by_district[p['dist']][mid] = [p['name'], v, p['s'], p['h'], p['scale'], p['area'], int(p['repaired']), p['w'], p['pct'], p['peers'], p['svc'], p['wp'], p['edu'], p['health']]
for code, rows in by_district.items():
    dbench = {k.rsplit('|', 1)[0]: v for k, v in bench.items() if k.endswith('|D:' + code)}
    ddist = {k.rsplit('|', 1)[0]: v for k, v in DIST.items() if k.endswith('|D:' + code)}
    (OUT / 'd' / (dkey(code) + '.json')).write_text(dump(dict(code=code, mahallas=rows, bench=dbench, dist=ddist)))

(OUT / 'ids.json').write_text(dump({str(mid): p['dist'] for mid, p in profiles.items()}))
warning = [[mid, p['name'], p['dist'], p['w']] for mid, p in sorted(profiles.items()) if p['w']]
(OUT / 'warning.json').write_text(dump(warning))

# Seekable Stage 8 context for /research/<id>: one row read instead of scanning a 20 MB CSV per click.
text = raw.decode('utf-8-sig').encode('utf-8')
Path('stage8_context.csv').write_bytes(text)
index, offset = {}, 0
lines = text.split(b'\n')
offset = len(lines[0]) + 1
for line in lines[1:]:
    if line.strip():
        index[line.split(b',', 1)[0].decode()] = [offset, len(line)]
    offset += len(line) + 1
assert len(index) == 9471
Path('research_index.json').write_text(json.dumps(dict(header=lines[0].decode().rstrip('\r'), rows=index)))
print(f'Passports: {len(profiles)} mahallas, {len(by_district)} district files, 28 indicators; '
      f'signals {dict(zip([s[0] for s in SIGNALS], counts))}; heat q3 {heat_q3:.2f} C, green q1 {green_q1 * 100:.2f}%.')
