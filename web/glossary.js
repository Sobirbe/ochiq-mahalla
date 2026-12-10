'use strict';
// Indicator glossary: what each indicator is, how it is calculated here, what it is used for,
// its international reference, and the source. Short on purpose. Shared by map, passport,
// comparison, early warning, kindergartens and the methodology page (window.OMG).
(function(){
const S={
 ghsl:['GHSL — Global Human Settlement Layer (EU JRC, Copernicus)','https://human-settlement.emergency.copernicus.eu/'],
 worldpop:['WorldPop (University of Southampton)','https://www.worldpop.org/'],
 era5:['ERA5-Land reanalysis (ECMWF, Copernicus Climate Change Service)','https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land'],
 chirps:['CHIRPS v3 rainfall (Climate Hazards Center, UC Santa Barbara)','https://www.chc.ucsb.edu/data'],
 modis:['MODIS (NASA Terra/Aqua)','https://modis.gsfc.nasa.gov/'],
 landsat:['Landsat Collection 2 (USGS / NASA)','https://www.usgs.gov/landsat-missions'],
 sentinel2:['Sentinel-2 (ESA, Copernicus)','https://dataspace.copernicus.eu/'],
 terraclimate:['TerraClimate (Climatology Lab, University of California Merced)','https://www.climatologylab.org/terraclimate.html'],
 merra2:['MERRA-2 aerosol reanalysis (NASA GMAO)','https://gmao.gsfc.nasa.gov/reanalysis/MERRA-2/'],
 cmip6:['CMIP6 climate models (WCRP), 8-model ensemble','https://wcrp-cmip.org/cmip6/'],
 aqueduct:['Aqueduct Floods hazard maps (World Resources Institute)','https://www.wri.org/data/aqueduct-floods-hazard-maps'],
 jrcflood:['Global river flood hazard maps (EU Joint Research Centre)','https://data.jrc.ec.europa.eu/'],
 osm:['OpenStreetMap contributors','https://www.openstreetmap.org/'],
 siat:['SIAT — Statistics Agency under the President of the Republic of Uzbekistan','https://siat.stat.uz/'],
 soato:['SOATO territorial classifier and mahalla boundaries (pdlpad/SOATO)','https://github.com/pdlpad/SOATO'],
 hisob:['Accounts Chamber opinion on the draft 2027 State Budget (reported by UzDaily, 04.12.2026)','https://www.uzdaily.uz/ru/v-uzbekistane-okolo-17-mln-detei-ozhidaiut-mesta-v-detsadakh/'],
 project:['Ochiq Mahalla research pipeline (technical documentation)','https://github.com/Sobirbe/ochiq-mahalla/blob/main/PIPELINE.md'],
 sdg:['UN SDG indicator metadata repository','https://unstats.un.org/sdgs/metadata/'],
 ipcc:['IPCC Sixth Assessment Report, Working Group I','https://www.ipcc.ch/report/ar6/wg1/'],
 sendai:['Sendai Framework for Disaster Risk Reduction 2015–2030 (UNDRR)','https://www.undrr.org/implementing-sendai-framework/what-sendai-framework'],
 who_aqg:['WHO Global Air Quality Guidelines (2021)','https://www.who.int/publications/i/item/9789240034228'],
 fao_salt:['FAO Global Map of Salt-affected Soils','https://www.fao.org/soils-portal/data-hub/soil-maps-and-databases/global-map-of-salt-affected-soils/en/'],
 ilo:['ILO — unemployment rate definition (ILOSTAT)','https://ilostat.ilo.org/methods/concepts-and-definitions/description-unemployment-rate/'],
 siat2360:['SIAT 2360 — Eksport hajmi (hududlar kesimida, yillik)','https://siat.stat.uz/data/2360/'],
 siat2361:['SIAT 2361 — Import hajmi (hududlar kesimida, yillik)','https://siat.stat.uz/data/2361/'],
 acag:['Shen S. et al., ACAG satellite-derived PM2.5 V6.GL.03 (CC BY 4.0)','https://sites.wustl.edu/acag/datasets/surface-pm2-5/'],
 who_aqg:['WHO global air quality guidelines (2021)','https://www.who.int/publications/i/item/9789240034228'],
 ew4all:['UN Early Warnings for All initiative','https://www.un.org/en/climatechange/early-warnings-for-all'],
 wmo:['WMO climatological standard normals 1991–2020','https://wmo.int/'],
 pq49:['Presidential Resolution PQ-49 of 5 February 2026 (lex.uz)','https://lex.uz/uz/docs/-8038302'],
 who_gho:['WHO Global Health Observatory — health workforce and hospital beds','https://www.who.int/data/gho'],
 undesa:['UN DESA World Population Prospects — demographic definitions','https://population.un.org/wpp/'],
 wpp2024:['United Nations (2024). World Population Prospects 2024, medium variant (CC BY 3.0 IGO)','https://population.un.org/wpp/'],
};
// e(what, how, use, intl, sources) — each text is [uz, ru, en].
const e=(what,how,use,intl,src)=>({what,how,use,intl,src});
const POP_HOW=['Mahalla chegarasi ichidagi 100 m katakchalar qiymatlari yig‘indisi.','Сумма значений ячеек 100 м внутри границы махалли.','Sum of 100 m grid cells inside the mahalla boundary.'];
const NOT_OFFICIAL=['Rasmiy aholi soni emas, model bahosi.','Не официальная численность — модельная оценка.','Not an official count — a modelled estimate.'];
const G={
 // ---------- population ----------
 wp_pop:e(['Har bir mahalla aholisi, 2015–2035: {{OY}}-yilgacha tumanning rasmiy ma’lumoti asosida, {{OY1}}–2035 — prognoz.','Население каждой махалли, 2015–2035: до {{OY}} г. на основе официальных итогов района, {{OY1}}–2035 — прогноз.','Population of each mahalla, 2015–2035: based on official district totals to {{OY}}; {{OY1}}–2035 projected.'],
  ['Tumanning jami aholisi (SIAT, 1-yanvar; 2027-yildan BMT WPP 2024 asosidagi prognoz) × mahallaning ulushi. Ulush 2026-yilgi taqsimotdan olinadi va WorldPop o‘sish sur’atlari bilan yangilanadi; mahallalar yig‘indisi doimo tuman jamiga teng.','Итог района (SIAT, на 1 января; с 2027 г. прогноз на основе WPP 2024 ООН) × доля махалли. Доля берётся из распределения 2026 г. и смещается по темпам роста WorldPop; сумма махаллей всегда равна итогу района.','District total (SIAT, 1 January; from 2027 a projection based on UN WPP 2024) × the mahalla’s share. The share comes from the 2026 allocation and drifts with WorldPop growth ratios; mahallas always add up to the district total.'],['Aholi qayerda ko‘payayotgani va xizmatlarga ehtiyoj qayerda ortayotganini ko‘rish uchun.','Чтобы видеть, где растёт население и потребность в услугах.','Identifying where population, and with it demand for services, is growing.'],
  ['Avvalo rasmiy statistika; rasmiy ma’lumot yo‘q yillar uchun BMTning “World Population Prospects 2024” (o‘rta variant) prognozi.','Сначала официальная статистика; для лет без неё — «World Population Prospects 2024» ООН (средний вариант).','Official statistics first; for years without them, the UN World Population Prospects 2024 (medium variant).'],['siat','wpp2024','worldpop']),
 wp_density:e(['Bir kvadrat kilometrga to‘g‘ri keladigan aholi.','Число жителей на квадратный километр.','Residents per square kilometre.'],
  ['Yillik aholi bahosi ÷ mahalla maydoni (km²).','Годовая оценка населения ÷ площадь махалли (км²).','Annual population estimate ÷ mahalla area (km²).'],
  ['Zich va siyrak joylashgan hududlarni solishtirish, transport va xizmatlar tarmog‘ini rejalashtirish.','Сравнение плотной и редкой застройки, планирование транспорта и услуг.','Comparing dense and sparse settlement; planning transport and services.'],
  ['BMT Statistika komissiyasi 2020-yilda ma’qullagan “Urbanizatsiya darajasi” usuli aholi zichligiga asoslanadi.','Метод «Степень урбанизации», принятый Статкомиссией ООН в 2020 г., основан на плотности.','The Degree of Urbanisation method endorsed by the UN Statistical Commission (2020) is density-based.'],['worldpop','soato']),
 ghsl_population_2025:e(['2025-yil uchun mahalla aholisining GHSL modeli asosidagi bahosi.','Оценка населения махалли на 2025 г. по модели GHSL.','GHSL model estimate of mahalla population for 2025.'],POP_HOW,
  ['Mahallalarni kattaligi bo‘yicha solishtirish va boshqa ko‘rsatkichlarni hisoblashda maxraj sifatida.','Сравнение махаллей по размеру; знаменатель для других показателей.','Comparing mahallas by size; a denominator for other indicators.'],
  ['GHSL — BMTning “Urbanizatsiya darajasi” usuli va BRM 11.3.1 uchun asosiy global manba. U aholini binolar hajmiga qarab taqsimlaydi: Toshkentning ko‘p qavatli uylar ko‘p bo‘lgan janubiy tumanlarida aholini 3–5 baravar ko‘p, markazida esa kam ko‘rsatadi.','GHSL — базовый источник для «Степени урбанизации» ООН и ЦУР 11.3.1. Распределяет население по объёму застройки: в новых многоэтажных южных районах Ташкента завышает в 3–5 раз, в центре занижает.','GHSL is the core input for the UN Degree of Urbanisation and SDG 11.3.1. It spreads people by building volume, so it overstates Tashkent’s new high-rise southern districts 3–5 times and understates the centre.'],['ghsl']),
 population_2026_conditional:e(['2026-yil 1-yanvar holatiga aholi: Statistika agentligining tuman bo‘yicha rasmiy ma’lumoti mahallalarga taqsimlangan (mahallalar bo‘yicha rasmiy aholi soni e’lon qilinmaydi).','Население на 1 января 2026 г.: официальный итог района (Агентство статистики), распределённый по махаллям (официальная численность по махаллям не публикуется).','Population on 1 January 2026: the district’s official total (Statistics Agency) allocated to its mahallas; official population is not published at mahalla level.'],
  ['Tumanning jami aholisi (SIAT) × mahallaning model bo‘yicha ulushi.','Итог района (SIAT) × доля махалли по модели.','District total (SIAT) × the mahalla’s modelled share.'],
  ['Rasmiy ma’lumotlarga mos keladigan mahalla bahosi kerak bo‘lganda.','Когда нужна оценка махалли, согласованная с официальным итогом.','When a mahalla estimate consistent with official totals is needed.'],NOT_OFFICIAL,['siat','worldpop','project']),
 ghsl_population_change:e(['2020–2025-yillarda aholi sonining o‘zgarishi, foizda.','Изменение населения за 2020–2025 гг., %.','Population change 2020–2025, per cent.'],
  ['(2025 − 2020) ÷ 2020 × 100, GHSL bo‘yicha.','(2025 − 2020) ÷ 2020 × 100 по GHSL.','(2025 − 2020) ÷ 2020 × 100, from GHSL.'],
  ['Tez o‘sayotgan mahallalarni aniqlash — bu yerda maktab, bog‘cha va yo‘llarga ehtiyoj ortadi.','Найти быстро растущие махалли — растёт потребность в школах, садах, дорогах.','Identifying fast-growing mahallas where schools, kindergartens and roads face increasing pressure.'],
  ['BRM 11.3.1 aholi o‘sishini yerlarni o‘zlashtirish sur’ati bilan solishtiradi.','ЦУР 11.3.1 сопоставляет рост населения с темпом освоения земель.','SDG 11.3.1 compares population growth with the rate of land consumption.'],['ghsl','sdg']),
 ghsl_built_surface_2025:e(['Binolar egallagan yer maydoni (m²), 2025.','Площадь застроенной поверхности (м²), 2025.','Ground area covered by buildings (m²), 2025.'],
  ['Mahalla ichidagi GHS-BUILT-S kataklari yig‘indisi.','Сумма ячеек GHS-BUILT-S внутри махалли.','Sum of GHS-BUILT-S cells inside the mahalla.'],
  ['Qurilish zichligi va uning kengayishini kuzatish.','Отслеживание плотности и расширения застройки.','Monitoring the density and pace of built-up development.'],
  ['BRM 11.3.1 (yer o‘zlashtirish va aholi o‘sishi nisbati) shu ma’lumotdan foydalanadi.','Используется для ЦУР 11.3.1 (отношение освоения земель к росту населения).','Used for SDG 11.3.1 (ratio of land consumption to population growth).'],['ghsl','sdg']),
 ghsl_built_change:e(['Qurilgan maydonning 2020–2025-yillardagi o‘zgarishi, foizda.','Изменение застроенной площади за 2020–2025 гг., %.','Change in built-up area 2020–2025, per cent.'],
  ['(2025 − 2020) ÷ 2020 × 100.','(2025 − 2020) ÷ 2020 × 100.','(2025 − 2020) ÷ 2020 × 100.'],
  ['Aholi o‘sishi bilan solishtirib, tartibsiz kengayib borayotgan qurilishni aniqlash.','В сравнении с ростом населения — выявление расползания застройки.','Compared with population growth, it indicates urban sprawl.'],
  ['BRM 11.3.1 ning ikkinchi tarkibiy qismi.','Вторая составляющая ЦУР 11.3.1.','The second component of SDG 11.3.1.'],['ghsl','sdg']),
 // ---------- heat & vegetation ----------
 landsat_summer_lst:e(['Yozda yer yuzasining harorati (°C), 2025 — havo harorati emas, tom va asfaltning qizishi.','Летняя температура поверхности (°C), 2025 — не воздух, а нагрев крыш и асфальта.','Summer land surface temperature (°C), 2025 — the temperature of roofs and paved surfaces, not air temperature.'],
  ['Bulutsiz Landsat suratlari bo‘yicha har bir piksel medianasi, so‘ng mahalla bo‘yicha o‘rtacha.','Медиана по безоблачным снимкам Landsat для каждого пикселя, затем среднее по махалле.','Per-pixel median of cloud-free Landsat scenes, then averaged over the mahalla.'],
  ['“Issiqlik orollari”ni aniqlash: soya, daraxt va issiqlikni qaytaradigan tomlarga ehtiyoj.','Поиск «островов тепла»: где нужны тень, деревья, прохладные крыши.','Identifying urban heat islands that call for shading, tree planting and reflective roofing.'],
  ['Sun’iy yo‘ldosh orqali yuza issiqlik orollarini baholash — xalqaro amaliyotdagi standart usul.','Спутниковая оценка поверхностных островов тепла — стандартная международная практика.','Satellite surface heat-island mapping is standard international practice.'],['landsat']),
 modis_summer_lst_2025:e(['Yozda yer yuzasining harorati, MODIS (yirikroq, ~1 km).','Летняя температура поверхности по MODIS (~1 км).','Summer land surface temperature from MODIS (~1 km).'],
  ['2025-yil yozgi MODIS kompozitlari o‘rtachasi.','Среднее летних композитов MODIS 2025 г.','Mean of summer 2025 MODIS composites.'],
  ['Landsat ma’lumoti yo‘q joylar uchun taxminiy solishtirish.','Грубое сравнение там, где нет данных Landsat.','A coarse comparison where Landsat is missing.'],
  ['Iqlim va qurg‘oqchilik monitoringida keng ishlatiladi.','Широко применяется в мониторинге климата и засух.','Widely used in climate and drought monitoring.'],['modis']),
 sentinel_vegetation_fraction:e(['Mahalla hududining yashil o‘simliklar bilan qoplangan ulushi, 2025-yil yozi (ekinlar ham hisobga olingan).','Доля территории под зелёной растительностью, лето 2025 (включая посевы).','Share of the mahalla covered by green vegetation, summer 2025 (crops included).'],
  ['Sentinel-2 suratlaridan tanlab olingan piksellardan o‘simlik deb tasniflanganlarining ulushi (20 m yoki 100 m aniqlikda).','Доля пикселей выборки Sentinel-2, отнесённых к растительности (выборка 20 м или 100 м).','Share of sampled Sentinel-2 pixels classed as vegetation (20 m or 100 m sample).'],
  ['Ko‘kalamzor hududlar yetishmasligi va issiqlikka bardoshlilikni baholash.','Оценка нехватки зелени и устойчивости к жаре.','Assessing green-space deficits and resilience to heat.'],
  ['JSST shahar ko‘kalamzorlarini salomatlik omili sifatida tavsiya etadi; BRM 11.7 ochiq jamoat joylariga bag‘ishlangan.','ВОЗ рассматривает городскую зелень как фактор здоровья; ЦУР 11.7 — об открытых общественных пространствах.','WHO treats urban green space as a health factor; SDG 11.7 covers open public space.'],['sentinel2']),
 vegetation_change:e(['O‘simlik qoplamining o‘zgarishi: 2019–2020 va 2024–2026-yillar yozi o‘rtasida, foiz punktida.','Изменение растительного покрова между летом 2019–20 и 2024–26, п.п.','Change in vegetation cover between summers 2019–20 and 2024–26, percentage points.'],
  ['Keyingi davrdagi ulush − oldingi davrdagi ulush.','Доля в последнем периоде − доля в раннем.','Later share − earlier share.'],
  ['Daraxtlar kesilishi, qurilish yoki ekin maydonlarining o‘zgarishini aniqlash.','Выявление вырубок, застройки или смены посевов.','Detecting tree loss, construction or cropland change.'],
  ['BRM 15.3.1 (yer degradatsiyasi) o‘simlik ko‘rsatkichlaridan foydalanadi.','ЦУР 15.3.1 (деградация земель) опирается на индексы растительности.','SDG 15.3.1 (land degradation) relies on vegetation indices.'],['sentinel2','sdg']),
 vegetation_change_fine:e(['O‘simlik qoplamining o‘zgarishi — faqat 20 m aniqlik bo‘yicha muqobil ko‘rinish.','Изменение растительности — альтернативный вид только по выборке 20 м.','Vegetation change — alternative view on the 20 m sample only.'],
  ['Yuqoridagi bilan bir xil, faqat 20 m aniqlikdagi sifat talabi bilan.','Как выше, но только с критерием качества 20 м.','As above, restricted to the 20 m quality rule.'],
  ['Mustaqil o‘lchov emas — natija barqarorligini tekshirish uchun.','Не независимое измерение — для проверки чувствительности.','Not an independent measurement — a sensitivity check.'],
  ['—','—','—'],['sentinel2']),
 joint_fine_heat_vegetation:e(['Yuza harorati — 20 m aniqlikdagi o‘simlik ma’lumoti bor mahallalarda.','Температура поверхности в махаллях с выборкой растительности 20 м.','Surface temperature in mahallas with a 20 m vegetation sample.'],
  ['Landsat harorati, faqat ikki ko‘rsatkichni solishtirish mumkin bo‘lgan joylarda.','Температура Landsat только там, где оба показателя сопоставимы.','Landsat temperature, only where both measures are comparable.'],
  ['“Issiq yuza + kam o‘simlik” signali uchun maxraj.','Знаменатель для сигнала «жаркая поверхность + мало зелени».','Denominator for the “hot surface, little vegetation” signal.'],['—','—','—'],['landsat','sentinel2']),
 modis_ndvi_2025:e(['NDVI — o‘simliklarning “yashillik” indeksi (−1…1), yoz, 2021–2025.','NDVI — индекс «зелёности» растительности (−1…1), лето, 2021–2025.','NDVI — vegetation greenness index (−1 to 1), summer, 2021–2025.'],
  ['(NIR − Qizil) ÷ (NIR + Qizil), yozgi MODIS kompozitlari o‘rtachasi.','(БИК − Красный) ÷ (БИК + Красный), среднее летних композитов MODIS.','(NIR − Red) ÷ (NIR + Red), mean of summer MODIS composites.'],
  ['O‘simliklar holatini va qurg‘oqchilik ta’sirini yillar bo‘yicha kuzatish.','Слежение за состоянием растительности и влиянием засух по годам.','Tracking vegetation condition and drought impact year by year.'],
  ['FAOning qurg‘oqchilik monitoringi (ASIS) va BRM 15.3.1 NDVIga tayanadi.','Мониторинг засух ФАО (ASIS) и ЦУР 15.3.1 опираются на NDVI.','FAO drought monitoring (ASIS) and SDG 15.3.1 rely on NDVI.'],['modis','sdg']),
 // ---------- climate & water ----------
 annual_hot_days_2025:e(['Kunduzgi eng yuqori harorat 35°C dan oshgan kunlar soni (2021–2025).','Число дней с максимумом температуры ≥35°C (2021–2025).','Days with maximum air temperature of 35°C or more (2021–2025).'],
  ['ERA5-Land kunlik eng yuqori harorati; mahalla hududiga tushadigan kataklar bo‘yicha o‘rtacha.','Суточный максимум ERA5-Land; среднее по ячейкам, пересекающим махаллю.','ERA5-Land daily maximum; averaged over grid cells overlapping the mahalla.'],
  ['Issiqlik xavfi — keksalar, bolalar va ochiq havoda ishlaydiganlar uchun.','Риск жары для пожилых, детей и работающих на открытом воздухе.','Heat risk for older people, children and outdoor workers.'],
  ['JSST issiqlik va salomatlik bo‘yicha harakat rejalarini tavsiya etadi; JMT/ETCCDI issiq kunlar indekslarini belgilaydi (bu yerda 35°C chegarasi olingan).','ВОЗ рекомендует планы «жара–здоровье»; WMO/ETCCDI задают индексы жарких дней (здесь порог 35°C).','WHO recommends heat-health action plans; WMO/ETCCDI define hot-day indices (35°C threshold used here).'],['era5']),
 rain_mm:e(['Yillik yog‘in miqdori (mm), 2021–2025.','Годовая сумма осадков (мм), 2021–2025.','Annual rainfall (mm), 2021–2025.'],
  ['CHIRPS besh kunlik (pentada) yog‘in qiymatlari yig‘indisi.','Сумма пентадных осадков CHIRPS.','Sum of CHIRPS five-day (pentad) rainfall.'],
  ['Qurg‘oqchil yillar va suv tanqisligini aniqlash.','Выявление засушливых лет и дефицита воды.','Identifying dry years and water stress.'],
  ['CHIRPS FAO va FEWS NET tomonidan oziq-ovqat xavfsizligi monitoringida qo‘llaniladi.','CHIRPS используется ФАО и FEWS NET в мониторинге продовольственной безопасности.','CHIRPS is used by FAO and FEWS NET for food-security monitoring.'],['chirps']),
 rain_anomaly_2025:e(['2025-yil yog‘ini ko‘p yillik o‘rtachadan qanchaga farq qilgani, %.','Отклонение осадков 2025 г. от многолетней нормы, %.','How far 2025 rainfall was from the long-term normal, %.'],
  ['(2025 − 1991–2020 o‘rtachasi) ÷ o‘rtacha × 100.','(2025 − норма 1991–2020) ÷ норма × 100.','(2025 − 1991–2020 mean) ÷ mean × 100.'],
  ['Manfiy qiymat — odatdagidan quruqroq yil.','Отрицательное значение — год суше обычного.','Negative means a drier-than-normal year.'],
  ['JMT standart iqlim me’yori — 1991–2020-yillar.','Стандартная климатическая норма ВМО — 1991–2020.','The WMO standard climate normal is 1991–2020.'],['chirps','wmo']),
 climatic_water_deficit_baseline:e(['Iqlimiy suv tanqisligi (mm/yil): bug‘lanishga bo‘lgan talab mavjud namlikdan qanchaga ko‘pligi, 1991–2020.','Климатический дефицит воды (мм/год): разница между испаряемостью и фактическим испарением, 1991–2020.','Climatic water deficit (mm/year): how much evaporative demand exceeds available moisture, 1991–2020.'],
  ['Potensial bug‘lanish − haqiqiy bug‘lanish (TerraClimate).','Потенциальная − фактическая эвапотранспирация (TerraClimate).','Potential minus actual evapotranspiration (TerraClimate).'],
  ['Suv tanqisligi va sug‘orishga bog‘liqlikni baholash. Ichimlik suvi ko‘rsatkichi emas.','Оценка водного стресса и зависимости от орошения. Не показатель питьевой воды.','Gauging water stress and dependence on irrigation. Not a drinking-water measure.'],
  ['Ekologiya va qishloq xo‘jaligida keng qo‘llaniladigan suv balansi ko‘rsatkichi.','Распространённый показатель водного баланса в экологии и сельском хозяйстве.','A common water-balance measure in ecology and agriculture.'],['terraclimate']),
 pdsi_2024:e(['Palmer qurg‘oqchilik indeksi, 2024: 0 — me’yor, −2 va undan past — qurg‘oqchilik, −4 — o‘ta kuchli qurg‘oqchilik.','Индекс засухи Палмера, 2024: 0 — норма, −2 и ниже — засуха, −4 — экстремальная.','Palmer Drought Severity Index, 2024: 0 normal, −2 or lower drought, −4 extreme.'],
  ['Yog‘in, harorat va tuproq namligiga asoslangan suv balansi modeli (TerraClimate).','Модель водного баланса по осадкам, температуре и влаге почвы (TerraClimate).','Water-balance model from rainfall, temperature and soil moisture (TerraClimate).'],
  ['Uzoq davom etgan qurg‘oqchilikni aniqlash.','Выявление затяжной засухи.','Identifying prolonged drought.'],
  ['Palmer (1965) indeksi; AQSh va boshqa davlatlarda qurg‘oqchilik monitoringida qo‘llaniladi.','Индекс Палмера (1965); применяется в мониторинге засух в США и других странах.','Palmer (1965); used in drought monitoring in the US and elsewhere.'],['terraclimate']),
 // ---------- hazards ----------
 fine_mineral_dust:e(['Havodagi mayda mineral chang konsentratsiyasi (µg/m³), 2021–2024-yillar o‘rtachasi.','Концентрация мелкой минеральной пыли в воздухе (мкг/м³), среднее 2021–2024.','Fine mineral dust in the air (µg/m³), 2021–2024 average.'],
  ['MERRA-2 reanaliz modelining kataklari (~50 km) mahallaga biriktirilgan.','Ячейки реанализа MERRA-2 (~50 км), отнесённые к махалле.','MERRA-2 reanalysis cells (~50 km) assigned to the mahalla.'],
  ['Chang bo‘ronlari va nafas yo‘llari kasalliklari xavfi yuqori hududlarni aniqlash.','Районы с высоким риском пыльных бурь и для дыхания.','Identifying areas exposed to dust storms and associated respiratory risk.'],
  ['JSST 2021: PM2.5 bo‘yicha yillik tavsiya — 5 µg/m³. Bu model asosidagi chang, o‘lchangan PM2.5 emas.','ВОЗ 2021: годовой ориентир PM2.5 — 5 мкг/м³. Здесь модельная пыль, не измеренный PM2.5.','WHO 2021 annual PM2.5 guideline: 5 µg/m³. This is modelled dust, not measured PM2.5.'],['merra2','who_aqg']),
 aral_distance:e(['Mahalladan qurigan Orol dengizi tubigacha bo‘lgan masofa (km).','Расстояние от махалли до высохшего комплекса Аральского моря (км).','Distance from the mahalla to the dried Aral Sea complex (km).'],
  ['Mahalla nuqtasidan xaritadagi qirg‘oq chizig‘igacha (1985–1989 va 2017–2021).','От точки махалли до картированной береговой линии (1985–89 и 2017–21).','From the mahalla point to the mapped shoreline (1985–89 and 2017–21).'],
  ['Tuz va chang ta’siriga qanchalik yaqinlikni taxminan ko‘rsatadi.','Приблизительная близость к солепылевым выносам.','A rough proxy for exposure to salt-dust blown from the dry seabed.'],
  ['BMT Bosh Assambleyasi 2021-yilda Orolbo‘yini ekologik innovatsiyalar va texnologiyalar hududi deb e’lon qilgan.','Генассамблея ООН в 2021 г. объявила Приаралье зоной экологических инноваций и технологий.','In 2021 the UN General Assembly declared the Aral Sea region a zone of ecological innovations and technologies.'],['project']),
 saline_crop_share:e(['Sho‘rlangan deb baholangan ekin maydonlari ulushi, %, 2024.','Доля посевных площадей, оценённых как засолённые, %, 2024.','Share of cropland assessed as saline, %, 2024.'],
  ['Tuproq modelidagi sho‘rlanish 2022-yilgi ekin maydonlari chegarasida hisoblangan.','Засоление по почвенной модели на фиксированной маске посевов 2022 г.','Soil-model salinity applied to the fixed 2022 cropland footprint.'],
  ['Hosildorlik va qishloq aholisi daromadiga xavfni ko‘rish.','Риски урожайности и сельских доходов.','Risks to yields and rural incomes.'],
  ['FAO 2021-yilda sho‘rlangan tuproqlarning global xaritasini e’lon qilgan.','ФАО в 2021 г. опубликовала глобальную карту засолённых почв.','FAO published the Global Map of Salt-affected Soils in 2021.'],['fao_salt','project']),
 flood_both_model_population:e(['100 yilda bir marta bo‘lishi mumkin bo‘lgan toshqin hududida yashovchi aholi (ikkala model ham ko‘rsatgan joylar).','Население в зоне паводка повторяемостью раз в 100 лет (где совпадают обе модели).','Residents in the 1-in-100-year flood zone where both models agree.'],
  ['GHSL 2025 aholisi × Aqueduct va JRC toshqin xaritalari kesishmasi.','Население GHSL 2025 × пересечение карт паводков Aqueduct и JRC.','GHSL 2025 population × overlap of Aqueduct and JRC flood maps.'],
  ['Toshqindan himoyalanish va evakuatsiyani rejalashtirish.','Защита от паводков и планирование эвакуации.','Flood protection and evacuation planning.'],
  ['Sendai doirasi (2015–2030) xavf ostidagi aholini hisoblashni talab qiladi; RP100 — har yili 1% ehtimol.','Рамочная программа Сендай (2015–2030) требует учёта населения под угрозой; RP100 = 1% в год.','The Sendai Framework (2015–2030) tracks exposed population; RP100 = 1% chance each year.'],['aqueduct','jrcflood','ghsl','sendai']),
 // ---------- district economy ----------
 district_unemployment:e(['Tumandagi ishsizlik darajasi (barcha mahallalarda bir xil).','Уровень безработицы по району (одинаков для всех махаллей).','District unemployment rate (the same for every mahalla in it).'],
  ['Ishsizlar ÷ iqtisodiy faol aholi × 100 (SIAT).','Безработные ÷ экономически активное население × 100 (SIAT).','Unemployed ÷ labour force × 100 (SIAT).'],
  ['Mehnat bozoridagi keskinlikni tumanlar bo‘yicha solishtirish.','Сравнение напряжённости рынка труда по районам.','Comparing labour-market stress across districts.'],
  ['XMT ta’rifi: ishi yo‘q, ishlashga tayyor va ish qidirayotgan shaxslar.','Определение МОТ: без работы, готовы приступить и ищут работу.','ILO definition: without work, available, and seeking work.'],['siat','ilo']),
 district_wage:e(['Tumandagi o‘rtacha oylik nominal ish haqi (so‘m).','Средняя номинальная месячная зарплата по району (сум).','Average monthly nominal wage in the district (UZS).'],
  ['Hisoblangan ish haqi fondi ÷ xodimlar soni (SIAT).','Фонд начисленной зарплаты ÷ число работников (SIAT).','Accrued wage fund ÷ number of employees (SIAT).'],
  ['Daromadlar darajasini solishtirish.','Сравнение уровня доходов.','Comparing income levels.'],
  ['XMTning ish haqi statistikasi standartlariga mos rasmiy ko‘rsatkich.','Официальный показатель, сопоставимый со стандартами МОТ по статистике заработной платы.','An official measure aligned with ILO wage-statistics practice.'],['siat']),
 district_enterprise_density:e(['Tumanda har 1000 aholiga to‘g‘ri keladigan faol korxonalar soni.','Действующие предприятия на 1000 жителей района.','Active enterprises per 1,000 residents in the district.'],
  ['Faol korxonalar ÷ aholi × 1000 (SIAT).','Действующие предприятия ÷ население × 1000 (SIAT).','Active enterprises ÷ population × 1,000 (SIAT).'],
  ['Tadbirkorlik faolligi va ish o‘rinlari yaratish salohiyati.','Деловая активность и потенциал рабочих мест.','Business activity and job potential.'],
  ['Jahon banki va OECDning biznes demografiyasi statistikasida qo‘llaniladigan ko‘rsatkich.','Тип показателя, используемый Всемирным банком и ОЭСР в демографии бизнеса.','A measure type used in World Bank and OECD business demography.'],['siat']),
 district_housing_water:e(['Tumandagi markazlashgan suv ta’minotiga ulangan uy-joylar ulushi, %.','Доля жилья с централизованным водоснабжением по району, %.','Share of housing connected to piped water in the district, %.'],
  ['SIATning uy-joy fondi statistikasi.','Статистика жилищного фонда SIAT.','SIAT housing-stock statistics.'],
  ['Infratuzilmadagi bo‘shliqlarni aniqlash.','Выявление пробелов в инфраструктуре.','Locating infrastructure gaps.'],
  ['BRM 6.1.1 (“xavfsiz boshqariladigan ichimlik suvi”) bilan bog‘liq, lekin aynan o‘sha ko‘rsatkich emas.','Связан с ЦУР 6.1.1 («безопасно управляемая питьевая вода»), но не тождествен ему.','Related to, but not the same as, SDG 6.1.1 (safely managed drinking water).'],['siat','sdg']),
 // ---------- district profiles (official SIAT district series) ----------
 d_population:e(['Tumanning doimiy aholisi, rasmiy, 2010–{{OY}}.','Постоянное население района, официально, 2010–{{OY}}.','Resident population of the district, official, 2010–{{OY}}.'],
  ['SIATning yillik ma’lumoti; “a+b” ko‘rinishidagi tumanlarda ikki SOATO kodi qo‘shiladi.','Годовые данные SIAT; для районов «a+b» складываются два кода СОАТО.','Annual SIAT data; for “a+b” districts the two SOATO codes are added.'],
  ['Barcha “1000 kishiga” ko‘rsatkichlarining maxraji; mahalla bahosini rasmiy ma’lumotga bog‘lash uchun.','Знаменатель всех показателей «на 1000 жителей»; привязка оценок махаллей к официальному итогу.','Denominator for every “per 1,000” rate; anchor for mahalla estimates.'],
  ['BMTning “doimiy aholi” tushunchasiga mos rasmiy hisob.','Официальный учёт по концепции ООН «постоянного населения».','Official count following the UN “usual resident” concept.'],['siat','undesa']),
 d_births:e(['Yil davomida har 1000 aholiga to‘g‘ri keladigan tug‘ilganlar soni (umumiy tug‘ilish koeffitsiyenti).','Число родившихся за год на 1000 жителей (общий коэффициент рождаемости).','Live births in the year per 1,000 residents (crude birth rate).'],
  ['Tug‘ilganlar ÷ aholi × 1000 (SIAT 223 va 246).','Родившиеся ÷ население × 1000 (SIAT 223 и 246).','Births ÷ population × 1,000 (SIAT 223 and 246).'],
  ['Kelajakda bog‘cha va maktab o‘rinlariga bo‘ladigan ehtiyojni oldindan ko‘rish.','Прогноз будущей потребности в местах в садах и школах.','Anticipating future demand for kindergarten and school places.'],
  ['BMT DESAning demografik ko‘rsatkichi (umumiy tug‘ilish koeffitsiyenti).','Демографический показатель ООН ДЭСВ (crude birth rate).','Standard UN DESA demographic indicator (crude birth rate).'],['siat','undesa']),
 d_migration:e(['Har 1000 aholiga kelganlar va ketganlar farqi. Musbat qiymat — kelganlar ko‘proq.','Прибывшие минус выбывшие на 1000 жителей. Плюс — приток.','Arrivals minus departures per 1,000 residents. Positive means net inflow.'],
  ['(Kelganlar − ketganlar) ÷ aholi × 1000 (SIAT 238, 239, 246). Faqat ro‘yxatga olingan ko‘chishlar.','(Прибывшие − выбывшие) ÷ население × 1000 (SIAT 238, 239, 246). Только зарегистрированные переезды.','(Arrivals − departures) ÷ population × 1,000 (SIAT 238, 239, 246). Registered moves only.'],
  ['Qaysi tumanlarga aholi kelayotgani va qaysilaridan ketayotganini ko‘rish.','Какие районы привлекают или теряют жителей.','Identifying districts that attract or lose residents.'],
  ['BMT DESAning “sof migratsiya koeffitsiyenti”; norasmiy ko‘chish va xorijga mehnat migratsiyasi hisobga olinmaydi.','«Коэффициент чистой миграции» ООН ДЭСВ; неформальная и трудовая миграция за рубеж не учтены.','UN DESA net migration rate; informal and labour migration abroad are not captured.'],['siat','undesa']),
 d_age65:e(['65 va undan katta yoshdagi aholi ulushi, %.','Доля жителей 65 лет и старше, %.','Share of residents aged 65 and over, %.'],
  ['65+ yoshdagilar ÷ aholi × 100 (SIAT 1191 va 246).','Жители 65+ ÷ население × 100 (SIAT 1191 и 246).','Residents 65+ ÷ population × 100 (SIAT 1191 and 246).'],
  ['Poliklinika, ijtimoiy xizmatlar va issiqqa ta’sirchan aholi guruhlari uchun rejalashtirish.','Планирование поликлиник, соцуслуг и защиты уязвимых к жаре.','Planning clinics, social care and heat-vulnerable groups.'],
  ['BMT: 7% dan yuqori bo‘lsa — “qarib borayotgan”, 14% dan yuqori bo‘lsa — “qarigan” jamiyat.','ООН: выше 7% — «стареющее», выше 14% — «старое» общество.','UN convention: above 7% an “ageing”, above 14% an “aged” society.'],['siat','undesa']),
 d_kids:e(['3–5 va 7–13 yoshdagi bolalar soni, rasmiy.','Число детей 3–5 и 7–13 лет, официально.','Number of children aged 3–5 and 7–13, official.'],
  ['SIATning yosh guruhlari bo‘yicha yillik ma’lumoti (2838, 2837).','Годовые данные SIAT по возрастным группам (2838, 2837).','Annual SIAT data by age group (2838, 2837).'],
  ['Bog‘cha (3–5 yosh) va maktab (7–13 yosh) o‘rinlariga ehtiyoj.','Потребность в местах в садах (3–5) и школах (7–13).','Demand for kindergarten (3–5) and school (7–13) places.'],
  ['UNESCOning BRM 4.2 va 4.1 ko‘rsatkichlari maxraji shunday yosh guruhlariga asoslanadi.','Знаменатели ЦУР 4.2 и 4.1 ЮНЕСКО основаны на таких возрастных группах.','UNESCO SDG 4.2 and 4.1 denominators rest on such age groups.'],['siat','sdg']),
 d_employed:e(['Tumanda iqtisodiyotda band bo‘lgan aholi soni.','Численность занятых в экономике района.','Number of people employed in the district economy.'],
  ['SIAT mehnat resurslari balansi (567); norasmiy bandlik ham kiradi.','Баланс трудовых ресурсов SIAT (567); включает неформальную занятость.','SIAT labour balance (567); includes informal employment.'],
  ['Ish o‘rinlari dinamikasini kuzatish.','Отслеживание динамики занятости.','Monitoring employment over time.'],
  ['XMTning bandlik ta’rifiga asoslangan.','Основано на определении занятости МОТ.','Based on the ILO definition of employment.'],['siat','ilo']),
 d_new_firms:e(['Yil davomida har 1000 aholiga ro‘yxatdan o‘tgan yangi korxonalar soni.','Новые предприятия, зарегистрированные за год, на 1000 жителей.','New enterprises registered in the year per 1,000 residents.'],
  ['Yangi korxonalar ÷ aholi × 1000 (SIAT 259 va 246).','Новые предприятия ÷ население × 1000 (SIAT 259 и 246).','New enterprises ÷ population × 1,000 (SIAT 259 and 246).'],
  ['Tadbirkorlik muhiti va investitsion jozibadorlik.','Предпринимательская среда и инвестиционная привлекательность.','Business climate and investment pull.'],
  ['Jahon banki Entrepreneurship Database’idagi “new business density” ko‘rsatkichiga yaqin.','Близко к «new business density» базы Всемирного банка.','Close to the World Bank “new business density” measure.'],['siat']),
 d_doctors:e(['Har 10 000 aholiga to‘g‘ri keladigan barcha mutaxassislikdagi shifokorlar.','Врачи всех специальностей на 10 000 жителей.','Physicians of all specialties per 10,000 residents.'],
  ['Shifokorlar ÷ aholi × 10 000 (SIAT 2846 va 246). Tuman markazidagi shifoxonalar qo‘shni tumanlarga ham xizmat ko‘rsatadi.','Врачи ÷ население × 10 000 (SIAT 2846 и 246). Больницы райцентров обслуживают и соседние районы.','Physicians ÷ population × 10,000 (SIAT 2846 and 246). Hospitals in district centres also serve neighbours.'],
  ['Tibbiy kadrlar yetishmaydigan tumanlarni aniqlash.','Поиск районов с нехваткой кадров.','Identifying districts with shortages of medical staff.'],
  ['JSST tibbiyot xodimlari zichligi ko‘rsatkichi (BRM 3.c.1).','Плотность медкадров ВОЗ (ЦУР 3.c.1).','WHO health-worker density (SDG 3.c.1).'],['siat','who_gho','sdg']),
 d_beds:e(['Har 10 000 aholiga to‘g‘ri keladigan shifoxona o‘rinlari (koykalar).','Больничные койки на 10 000 жителей.','Hospital beds per 10,000 residents.'],
  ['Shifoxona o‘rinlari ÷ aholi × 10 000 (SIAT 1432 va 246).','Койки ÷ население × 10 000 (SIAT 1432 и 246).','Beds ÷ population × 10,000 (SIAT 1432 and 246).'],
  ['Statsionar yordam ko‘rsatish imkoniyatini baholash.','Оценка возможностей стационарной помощи.','Assessing in-patient capacity.'],
  ['JSST GHO va OECDning standart ko‘rsatkichi.','Стандартный показатель ВОЗ (GHO) и ОЭСР.','Standard WHO GHO and OECD indicator.'],['siat','who_gho']),
 d_outpatient:e(['Ambulator-poliklinika muassasalari soni.','Число амбулаторно-поликлинических учреждений.','Number of outpatient clinics.'],
  ['SIAT 1362, yil oxiri holatiga.','SIAT 1362, на конец года.','SIAT 1362, end of year.'],
  ['Birlamchi tibbiy yordam tarmog‘ini kuzatish.','Наблюдение за сетью первичной помощи.','Monitoring the primary-care network.'],
  ['JSSTning birlamchi tibbiy yordam ko‘rsatkichlari bilan bog‘liq.','Связано с показателями первичной помощи ВОЗ.','Related to WHO primary-care indicators.'],['siat','who_gho']),
 d_retail:e(['Aholi jon boshiga chakana savdo aylanmasi, so‘m (nominal).','Розничный товарооборот на душу населения, сум (номинал).','Retail trade turnover per resident, UZS (nominal).'],
  ['SIAT 2706 (ming so‘m) × 1000. Inflyatsiya hisobga olinmagan.','SIAT 2706 (тыс. сум) × 1000. Без учёта инфляции.','SIAT 2706 (thousand UZS) × 1,000. Not adjusted for inflation.'],
  ['Iste’mol va daromad darajasining bilvosita ko‘rsatkichi.','Косвенный индикатор потребления и доходов.','An indirect sign of consumption and income.'],
  ['BMTning ichki savdo statistikasi bo‘yicha xalqaro tavsiyalari (IRDTS).','Рекомендации ООН по статистике торговли (IRDTS).','UN International Recommendations for Distributive Trade Statistics.'],['siat']),
 d_services:e(['Aholi jon boshiga bozor xizmatlari hajmi, so‘m (nominal).','Объём рыночных услуг на душу населения, сум (номинал).','Market services output per resident, UZS (nominal).'],
  ['SIAT 3414 (ming so‘m) × 1000. 2020-yildan buyon.','SIAT 3414 (тыс. сум) × 1000. С 2020 г.','SIAT 3414 (thousand UZS) × 1,000. Since 2020.'],
  ['Xizmat ko‘rsatish sohasi rivojini solishtirish.','Сравнение развития сферы услуг.','Comparing service-sector development.'],
  ['Milliy hisoblar tizimi (SNA 2008) bo‘yicha xizmatlar tasnifiga asoslangan.','На основе классификации услуг СНС 2008.','Based on the SNA 2008 services classification.'],['siat']),
 d_housing:e(['Yil davomida foydalanishga topshirilgan uy-joy, aholi jon boshiga m².','Введённое за год жильё, м² на жителя.','Housing commissioned in the year, m² per resident.'],
  ['SIAT 1905 (ming m²) ÷ aholi. So‘nggi yangilanishda o‘zgargan — tekshirilmoqda, reytingga kiritilmaydi.','SIAT 1905 (тыс. м²) ÷ население. Изменён в последнем обновлении — на проверке, в рейтинг не входит.','SIAT 1905 (thousand m²) ÷ population. Changed in the latest refresh — under review and not ranked.'],
  ['Uy-joy qurilishi sur’atini kuzatish.','Темпы жилищного строительства.','Tracking the pace of housebuilding.'],
  ['BMT-Habitatning “munosib uy-joy” monitoringida qo‘llaniladigan ko‘rsatkich.','Тип показателя мониторинга ООН-Хабитат по «достойному жилью».','A measure type used in UN-Habitat adequate-housing monitoring.'],['siat']),
 d_school:e(['Yil davomida foydalanishga topshirilgan yangi maktab o‘rinlari.','Новые ученические места, введённые за год.','New school places opened in the year.'],
  ['SIAT 1907 (ming o‘rin) × 1000. So‘nggi yangilanishda o‘zgargan — tekshirilmoqda, reytingga kiritilmaydi.','SIAT 1907 (тыс. мест) × 1000. Изменён в последнем обновлении — на проверке, в рейтинг не входит.','SIAT 1907 (thousand places) × 1,000. Changed in the latest refresh — under review and not ranked.'],
  ['7–13 yoshli bolalar soni bilan solishtirib, maktab o‘rinlari yetishmasligini baholash.','Сравнение с числом детей 7–13 лет для оценки нехватки школ.','Comparing with children aged 7–13 to judge school shortages.'],
  ['UNESCOning BRM 4.a (ta’lim muassasalari) ko‘rsatkichi bilan bog‘liq.','Связано с ЦУР 4.a ЮНЕСКО (учебные заведения).','Related to UNESCO SDG 4.a (education facilities).'],['siat','sdg']),
 ogir_district:e(['Prezident qarori bilan “og‘ir” toifaga kiritilgan 37 ta tuman (2026).','37 районов, отнесённых постановлением Президента к категории «тяжёлых» (2026).','The 37 districts classified as “difficult” (og‘ir) by presidential resolution (2026).'],
  ['Tumanlar infratuzilma, turmush darajasi, tadbirkorlik faolligi va moliyaviy imkoniyatlar kabi 20 ta mezon bo‘yicha tanlangan (PQ-49, 5-ilova). Mahallaga tumanning toifasi beriladi.','Районы отобраны по 20 критериям, включая инфраструктуру, уровень жизни, деловую активность и финансовые возможности (ПП-49, приложение 5). Махалля наследует признак района.','Districts were selected on 20 criteria, including infrastructure, living standards, business activity and fiscal capacity (PQ-49, Appendix 5). Each mahalla inherits its district’s classification.'],
  ['Davlat tomonidan qo‘shimcha moliyalashtiriladigan hududlarni aniqlash va natijalarni kuzatish.','Определение территорий с дополнительным государственным финансированием и мониторинг результатов.','Identifying territories that receive additional public funding and monitoring outcomes.'],
  ['Hududlarda kambag‘allikni qisqartirish dasturlarida keng qo‘llaniladigan manzilli yondashuv (Jahon banki).','Адресный подход, широко применяемый в программах сокращения территориальной бедности (Всемирный банк).','A geographic targeting approach widely used in territorial poverty-reduction programmes (World Bank).'],['pq49']),
 // ---------- scenarios ----------
 population_2035_baseline_soato:e(['2035-yil aholi ssenariysi (SOATO usulida taqsimlangan).','Сценарий населения на 2035 г. (распределение по методу SOATO).','2035 population scenario (SOATO-based allocation).'],
  ['Tuman prognozi × mahalla ulushi (ikki usul alohida saqlanadi).','Прогноз района × доля махалли (два метода хранятся отдельно).','District projection × mahalla share (the two methods are kept separate).'],
  ['Kelajakda maktab, bog‘cha va poliklinikaga bo‘ladigan ehtiyojni rejalashtirish.','Планирование будущей потребности в школах, садах, поликлиниках.','Planning future need for schools, kindergartens and clinics.'],
  ['Bu ssenariy, bashorat emas; ikki usulning o‘rtachasi olinmaydi.','Сценарий, не прогноз; два метода не усредняются.','A scenario, not a forecast; the two methods are not averaged.'],['siat','project']),
 population_2035_baseline_worldpop:e(['2035-yil aholi ssenariysi (WorldPop usulida taqsimlangan).','Сценарий населения на 2035 г. (распределение по WorldPop).','2035 population scenario (WorldPop-based allocation).'],
  ['Tuman prognozi × WorldPop bo‘yicha mahalla ulushi.','Прогноз района × доля махалли по WorldPop.','District projection × mahalla share from WorldPop.'],
  ['SOATO ssenariysi bilan birgalikda noaniqlik oralig‘ini ko‘rsatadi.','Вместе со сценарием SOATO показывает диапазон неопределённости.','With the SOATO scenario, shows the range of uncertainty.'],
  ['Bu ssenariy, bashorat emas.','Сценарий, не прогноз.','A scenario, not a forecast.'],['worldpop','project']),
 hot_days_delta_2035_ssp245:e(['2031–2040-yillarda qo‘shimcha issiq kunlar (≥35°C), o‘rtacha emissiya ssenariysi SSP2-4.5.','Дополнительные жаркие дни (≥35°C) в 2031–2040 гг., сценарий умеренных выбросов SSP2-4.5.','Extra hot days (≥35°C) in 2031–2040 under the intermediate-emissions scenario SSP2-4.5.'],
  ['8 ta CMIP6 modeli to‘plami: 2031–2040 va 1991–2020-yillar farqi.','Ансамбль 8 моделей CMIP6: разница 2031–2040 и 1991–2020.','Ensemble of 8 CMIP6 models: 2031–2040 minus 1991–2020.'],
  ['Issiqlikka moslashish rejalarini tayyorlash.','Подготовка планов адаптации к жаре.','Preparing heat-adaptation plans.'],
  ['SSP ssenariylari IPCC AR6 (2021) hisobotida qo‘llanilgan.','Сценарии SSP используются в Шестом докладе МГЭИК (2021).','SSP scenarios are those of IPCC AR6 (2021).'],['cmip6','ipcc']),
 hot_days_delta_2035_ssp585:e(['2031–2040-yillarda qo‘shimcha issiq kunlar, juda yuqori emissiya ssenariysi SSP5-8.5.','Дополнительные жаркие дни, 2031–2040, сценарий очень высоких выбросов SSP5-8.5.','Extra hot days, 2031–2040, very-high-emissions scenario SSP5-8.5.'],
  ['SSP2-4.5 bilan bir xil usul.','Тот же метод, что и для SSP2-4.5.','Same method as SSP2-4.5.'],
  ['Eng yomon holat uchun “stress-test”.','«Стресс-тест» на худший случай.','An upper-bound stress test.'],
  ['IPCC AR6 ssenariysi.','Сценарий МГЭИК AR6.','IPCC AR6 scenario.'],['cmip6','ipcc']),
 // ---------- services (Stage 8, experimental) ----------
 health_access:e(['Aholining qancha qismi xaritadagi eng yaqin birlamchi tibbiy yordam muassasasidan 2 km (yoki 5 km) piyoda masofada yashaydi.','Какая доля жителей живёт в пределах 2 км (или 5 км) пешего пути до ближайшего учреждения первичной медпомощи на карте.','Share of residents within 2 km (or 5 km) walking route of the nearest mapped primary-care facility.'],
  ['13.6-bosqich usuli: WorldPop 2026 aholisi (100 m), OpenStreetMap piyoda yo‘llari, eng yaqin poliklinika/QVP/shifokor punkti. Faqat tumandagi rasmiy ambulator muassasalarning kamida 80 foizi xaritada bo‘lsa va yo‘l aholining kamida 80 foizi uchun topilsa ko‘rsatiladi.','Метод этапа 13.6: население WorldPop 2026 (100 м), пешеходная сеть OpenStreetMap, ближайшая поликлиника/СВП/врачебный пункт. Показывается, только если на карте не менее 80% официальных амбулаторных учреждений района и маршрут найден не менее чем для 80% жителей.','Stage 13.6 method: WorldPop 2026 population (100 m), the OpenStreetMap walking network, the nearest polyclinic, rural health post or doctor’s office. Shown only where at least 80% of the district’s official outpatient facilities are on the map and routes were found for at least 80% of residents.'],
  ['Tibbiy yordamdan uzoq mahallalarni aniqlash.','Выявление махаллей, удалённых от медпомощи.','Finding mahallas far from health care.'],
  ['JSST: birlamchi tibbiy yordamning jismoniy yaqinligi — umumiy sog‘liqni saqlash qamrovi (UHC) ko‘rsatkichlaridan biri. Hozircha xarita to‘liq emas: tumanlar medianasida rasmiy muassasalarning atigi ~6 foizi xaritada.','ВОЗ: физическая доступность первичной помощи — один из показателей всеобщего охвата. Сейчас карта неполна: в медианном районе на карте ~6% официальных учреждений.','WHO: physical access to primary care is one dimension of universal health coverage. The map is currently incomplete: the median district has about 6% of its official facilities on it.'],['osm','worldpop','siat','project']),
 trade:e(['Eksport — mamlakat bojxona hududidan olib chiqilgan tovarlar, import — olib kirilgan tovarlar qiymati (mln AQSH dollari, joriy narxlarda). Tovar aylanmasi = eksport + import; savdo balansi = eksport − import.','Экспорт — стоимость товаров, вывезенных с таможенной территории страны, импорт — ввезённых (млн долларов США, в текущих ценах). Товарооборот = экспорт + импорт; сальдо = экспорт − импорт.','Exports: goods leaving the country’s customs territory; imports: goods entering it (million US dollars, current prices). Turnover = exports + imports; balance = exports − imports.'],
  ['SIAT 2360 va 2361 jadvallari: bojxona yuk deklaratsiyalari, oylik statistik hisobotlar va boshqa manbalar asosida. Hudud qiymatlari — SIAT hudud qatori. Aylanma va balans faqat ikkala ko‘rsatkich bo‘lgan yillarda hisoblanadi.','Таблицы SIAT 2360 и 2361: по таможенным декларациям, ежемесячной статотчётности и другим источникам. Региональные значения — строки регионов SIAT. Оборот и сальдо считаются только в годы, где есть оба показателя.','SIAT tables 2360 and 2361, compiled from customs declarations, monthly statistical reports and other sources. Regional values are SIAT’s regional rows. Turnover and balance are computed only where both indicators exist.'],
  ['Hudud iqtisodiyotining tashqi bozor bilan bog‘liqligini solishtirish.','Сравнение связи экономики территории с внешними рынками.','Comparing how territories’ economies connect to foreign markets.'],
  ['Mahallalar bo‘yicha savdo ma’lumoti yo‘q: mahalla sahifasida tuman yoki shahar ko‘rsatkichi ko‘rsatiladi. So‘nggi yil dastlabki bo‘lishi mumkin (SIAT izohiga qarang).','Данных о торговле по махаллям нет: на странице махалли показывается значение района или города. Последний год может быть предварительным (см. примечание SIAT).','There are no trade figures for mahallas: a mahalla page shows its district’s or city’s figure. The latest year may be preliminary (see the SIAT note).'],['siat2360','siat2361']),
 air_pm25:e(['Atmosfera havosidagi diametri 2,5 mikrometrdan kichik zarrachalarning yillik o‘rtacha miqdori (mkg/m³). Sun’iy yo‘ldosh ma’lumotlari, kimyoviy transport modeli va yer usti kuzatuv stansiyalari asosida baholangan.','Среднегодовая концентрация частиц диаметром менее 2,5 мкм (мкг/м³) — оценка по спутникам, химико-транспортной модели и наземным станциям.','Annual mean concentration of particles smaller than 2.5 micrometres (µg/m³), estimated from satellites, a chemical transport model and ground monitors.'],
  ['ACAG V6.GL.03 (Shen va boshq.), 0,01° katak. Mahalla ko‘rsatkichi — markazi mahalla chegarasi ichiga tushgan kataklar o‘rtachasi; juda kichik mahallalarda bitta katak qiymati olinadi. Barcha yillar ma’lumotlarning bitta versiyasidan olingan.','ACAG V6.GL.03 (Shen и др.), ячейка 0,01°; значение махалли — среднее ячеек с центром внутри границы. Для очень маленьких махаллей берётся одна ячейка. Все годы — из одной версии продукта.','ACAG V6.GL.03 (Shen et al.) on a 0.01° grid; a mahalla’s value is the mean of grid cells whose centres fall inside it; very small mahallas take a single cell. All years come from one product version.'],
  ['Havosi ko‘proq ifloslangan hududlarni solishtirish va yillar davomidagi o‘zgarishni kuzatish.','Сравнение территорий по загрязнению воздуха и тенденции по годам.','Comparing places by air pollution and following the trend over years.'],
  ['JSSTning havo sifati bo‘yicha tavsiyasi (2021): PM2.5 ning yillik o‘rtacha me’yori — 5 mkg/m³. Bu bevosita o‘lchov emas, baho: qo‘shni mahallalarda ko‘rsatkich o‘xshash bo‘ladi, yo‘l harakati va isitish pechlari kabi mahalliy manbalar to‘liq aks etmaydi.','Рекомендации ВОЗ по качеству воздуха (2021): среднегодовое PM2.5 — 5 мкг/м³. Это оценка, а не измерение: соседние махалли выглядят похоже, местные источники (дороги, печи) отражены не полностью.','WHO Air Quality Guidelines (2021): annual PM2.5 of 5 µg/m³. An estimate, not a measurement: neighbouring mahallas look alike and local sources (roads, stoves) are not fully resolved.'],['acag','who_aqg']),
 health_map:e(['Tumandagi OpenStreetMap birlamchi tibbiyot nuqtalari soni rasmiy ambulator muassasalar sonining necha foizini tashkil qiladi. Bu ikki sonning nisbati: qaysi muassasa xaritada borligi tekshirilmagan; 100% dan ortig‘i toifalar mos emasligini bildirishi mumkin.','Число точек первичной медпомощи OpenStreetMap в районе в процентах от официального числа амбулаторных учреждений. Это отношение двух чисел: какие именно учреждения есть на карте, не проверялось; значение выше 100% может означать несовпадение категорий.','OpenStreetMap primary-care points in the district as a percentage of the official outpatient-facility count. It is a ratio of two counts: which facilities are on the map has not been checked; above 100% can mean the categories differ.'],
  ['Tuman hududidagi OSM birlamchi tibbiy yordam nuqtalari ÷ SIAT hisobidagi ambulator muassasalar soni (1362-to‘plam, oxirgi yil).','Точки первичной помощи OSM в границах района ÷ число амбулаторных учреждений SIAT (набор 1362, последний год).','OSM primary-care points within the district ÷ SIAT outpatient facilities (dataset 1362, latest year).'],
  ['Tibbiy yordamgacha masofani qayerda ishonchli o‘lchash mumkinligini va xaritani qayerda birinchi navbatda to‘ldirish kerakligini ko‘rsatadi.','Показывает, где расстояние до медпомощи можно измерить надёжно; приоритеты дополнения карты.','Shows where distance to health care can be measured reliably, and where the map most needs filling in.'],
  ['Ochiq ma’lumotlar sifatini rasmiy hisob bilan solishtirib tekshirish.','Проверка качества открытых данных по официальному учёту.','A check of open-data quality against an official count.'],['osm','siat','project']),
 edu_school:e(['7–13 yoshli bolalarning qancha qismi xaritadagi eng yaqin maktabdan 1 km (yoki 2 km) piyoda masofada yashaydi.','Какая доля детей 7–13 лет живёт в пределах 1 км (или 2 км) пешего пути до ближайшей школы на карте.','Share of children aged 7–13 living within 1 km (or 2 km) walking route of the nearest mapped school.'],
  ['Bolalar soni WorldPop 2026 yosh-jins kataklaridan (100 m) olinadi; har bir katak 250 m radiusdagi eng yaqin yo‘l tuguniga ulanadi va OpenStreetMap piyoda yo‘llari bo‘yicha eng yaqin maktabga (Giga, 10 438 ta; har bir maktab eng yaqin yo‘lga ulangan) yo‘l hisoblanadi. Ulush yo‘l topilgan bolalar orasida olinadi; faqat bolalarning kamida 80 foizi uchun yo‘l topilgan mahallalar ko‘rsatiladi ({{EDU_N}} ta).','Возрастно-половые сетки WorldPop 2026 (100 м) дают число детей; каждая ячейка привязывается к ближайшему узлу дорог в пределах 250 м, и по пешеходной сети OpenStreetMap рассчитывается маршрут до ближайшей школы (Giga, 10 438; школа подключена к ближайшему участку дороги). Доля — среди детей с найденным маршрутом; показаны только махалли, где маршрут найден не менее чем для 80% детей ({{EDU_N}}).','WorldPop 2026 age-sex grids (100 m) give the number of children; each cell is linked to the nearest road node within 250 m and routed over the OpenStreetMap walking network to the nearest mapped school (Giga, 10,438; each school is connected to the nearest road segment). The share is of children with a route; only mahallas where at least 80% of children could be routed are shown ({{EDU_N_EN}}).'],
  ['Maktabga piyoda borish qiyin bo‘lgan mahallalarni aniqlash, yangi maktab yoki maktab transportini rejalashtirish.','Выявление махаллей, где до школы трудно дойти пешком, и планирование новых школ или подвоза.','Finding mahallas where school is hard to reach on foot, and planning new schools or school transport.'],
  ['Kirish joylari, ko‘chalar xavfsizligi va maktab ishlab turgani tekshirilmagan; 0% maktab yo‘q degani emas.','Входы, безопасность улиц и работа школы не проверялись; 0% не означает отсутствия школы.','Entrances, street safety and whether a school is operating are not verified; 0% does not mean there is no school.'],['worldpop','osm','project']),
 svc:e(['Xizmatgacha piyoda masofa: uylarning necha foizi xaritadagi eng yaqin muassasadan belgilangan masofada joylashgan.','Пешая доступность: доля домов в пределах заданного расстояния до ближайшего картированного учреждения.','Walking access: share of homes within a set distance of the nearest mapped facility.'],
  ['Yo‘llar bo‘yicha masofa; maxraj — yo‘lga ulangan uylar.','Расстояние по дорожной сети; знаменатель — дома с доступом к сети.','Route distance along the road network; the denominator is homes connected to the network.'],
  ['Xizmatlardan uzoqda qolgan mahallalarni aniqlash.','Найти махалли, удалённые от услуг.','Identifying mahallas with poor access to services.'],
  ['BRM 11.2.1: jamoat transportidan qulay foydalanish (bekatgacha 500 m). Muassasalar ro‘yxati to‘liq emas — tajriba tariqasida.','ЦУР 11.2.1: удобный доступ к транспорту (500 м до остановки). Перечень учреждений неполный — экспериментально.','SDG 11.2.1: convenient access to public transport (500 m to a stop). Facility lists are incomplete — experimental.'],['osm','sdg']),
 // ---------- early warning ----------
 signals:e(['Mahallada beshta ogohlantirish signalidan nechtasi bor (0–5).','Сколько сигналов скрининга сработало в махалле (0–5).','How many of the five screening signals a mahalla triggers (0–5).'],
  ['Besh signal: (1) kamida ikkita ekologik muammo; (2) barcha chegaraviy qiymatlarda barqaror; (3) bunga qo‘shimcha tuman zaifligi; (4) issiq yuza + kam o‘simlik; (5) o‘simlik qoplami ≥5 foiz punktga kamaygan.','Пять сигналов: (1) ≥2 экологические нагрузки; (2) устойчиво при всех порогах; (3) + уязвимость района; (4) жаркая поверхность + мало зелени; (5) зелень −5 п.п. и более.','Five signals: (1) 2+ environmental pressures; (2) robust at all cut-offs; (3) plus district vulnerability; (4) hot surface, little vegetation; (5) vegetation down 5 pp or more.'],
  ['Joyida tekshirish uchun navbat ro‘yxati — xavf ehtimoli emas.','Список приоритетов для проверки на месте — не вероятность риска.','A shortlist for field verification; not a probability of risk.'],
  ['BMTning “Hamma uchun erta ogohlantirish” tashabbusi va Sendai doirasi xavflarni oldindan aniqlashga chaqiradi.','Инициатива ООН «Ранние предупреждения для всех» и Сендайская рамка призывают выявлять риски заранее.','The UN Early Warnings for All initiative and the Sendai Framework call for spotting risk early.'],['project','ew4all','sendai']),
 // ---------- kindergartens ----------
 kg_children:e(['Mahallada yashovchi 3–5 yoshli bolalar soni — bog‘chaga bo‘lgan asosiy ehtiyoj.','Число детей 3–5 лет в махалле — основная потребность в детских садах.','Number of children aged 3–5 in the mahalla — the core demand for kindergarten places.'],
  ['Tumandagi 3–5 yoshli bolalarning rasmiy soni (SIAT, {{KY}}) × mahallaning tuman aholisidagi ulushi. Tuman bo‘yicha raqam rasmiy, mahallalarga taqsimlash esa model.','Официальное число детей 3–5 лет в районе (SIAT, {{KY}}) × доля махалли в населении района. Итог по району официальный, распределение по махаллям — модель.','The district’s official number of children aged 3–5 (SIAT, {{KY}}) × the mahalla’s share of district population. District totals are official; the split across mahallas is modelled.'],
  ['Yangi bog‘cha o‘rinlarini qayerda rejalashtirish kerakligini ko‘rish.','Где планировать новые места в детских садах.','Informing where new kindergarten places should be planned.'],
  ['BRM 4.2.2: boshlang‘ich maktabdan bir yil oldin tashkiliy ta’limda ishtirok etish — UNESCO hisoboti.','ЦУР 4.2.2: участие в организованном обучении за год до школы — отчётность ЮНЕСКО.','SDG 4.2.2: participation in organised learning one year before primary school, reported by UNESCO.'],['hisob','siat','sdg']),
 kg_points:e(['OpenStreetMap’da belgilangan bog‘chalar (2 223 ta) — mamlakatdagi ~37 ming tashkilotning kichik qismi.','Детские сады, нанесённые в OpenStreetMap (2 223) — малая часть ~37 тыс. организаций.','Kindergartens mapped in OpenStreetMap (2,223) — a small part of the ~37,000 in operation.'],
  ['OSM obyektlari, 2026-yil 1-dekabr holatiga.','Объекты OSM на 01.12.2026.','OSM objects as of 01.12.2026.'],
  ['Mavjud xaritani ko‘rish va undagi bo‘shliqlarni to‘ldirish uchun.','Посмотреть, что уже нанесено, и дополнить карту.','Documenting mapped facilities and the remaining coverage gaps.'],
  ['To‘liq emas: sig‘im va bolalar soni yo‘q, shuning uchun bog‘chalar qanchalik to‘lganini ko‘rsatmaydi.','Неполно: нет вместимости и числа детей, поэтому перегрузку не показывает.','Incomplete: no capacity or enrolment, so it cannot show overcrowding.'],['osm']),
 kg_coverage:e(['Maktabgacha ta’lim bilan qamrab olish: bog‘chaga boradigan 3–7 yoshli bolalar ulushi.','Охват дошкольным образованием: доля детей 3–7 лет, посещающих сад.','Preschool coverage: share of children aged 3–7 attending kindergarten.'],
  ['Bog‘chadagi bolalar ÷ 3–7 yoshli bolalar × 100.','Дети в садах ÷ дети 3–7 лет × 100.','Children enrolled ÷ children aged 3–7 × 100.'],
  ['Qamrab olish past hududlarda yangi o‘rinlar eng zarur.','Новые места нужнее всего там, где охват низок.','New places are most needed where coverage is low.'],
  ['UNESCOning BRM 4.2.2 ko‘rsatkichi va maktabgacha ta’limning yalpi qamrov koeffitsiyentiga yaqin.','Близко к ЦУР 4.2.2 ЮНЕСКО и валовому коэффициенту охвата дошкольным образованием.','Close to UNESCO SDG 4.2.2 and the pre-primary gross enrolment ratio.'],['hisob','siat','sdg']),
};
// Stage 8 service layers and passport keys share one entry.
for(const k of ['school','kindergarten','healthcare','hospital','bus_stop']){G['svc_'+k]=G.svc;G[k+'_network_access']=G.svc}
for(const k of ['compound','compound_robust','combined','heat_green','veg_loss'])G['sig_'+k]=G.signals;
const EVIDENCE={official:['Rasmiy statistika (SIAT, vazirliklar).','Официальная статистика (SIAT, ведомства).','Official statistics (SIAT, ministries).'],
 allocated:['Tumanning rasmiy ko‘rsatkichi (SIAT) mahallalarga aholi ulushiga qarab taqsimlangan: tuman bo‘yicha rasmiy, mahalla bo‘yicha esa taqsimlash natijasi.','Официальный итог района (SIAT), распределённый по махаллям пропорционально доле населения: официален на уровне района, на уровне махалли — результат распределения.','An official district total (SIAT) allocated to mahallas by population share: official at district level, an allocation at mahalla level.'],
 satellite:['Sun’iy yo‘ldosh o‘lchovlari asosida hisoblangan.','Рассчитано по спутниковым измерениям.','Derived from satellite measurements.'],
 model:['Model yoki reanaliz bahosi — bevosita o‘lchov emas.','Модельная оценка или реанализ — не измерение.','A model or reanalysis estimate — not a measurement.'],
 scenario:['Kelajak ssenariysi — bashorat emas.','Сценарий будущего — не прогноз.','A future scenario — not a forecast.'],
 experimental:['Tajribaviy: ma’lumot to‘liq emas yoki usul hali tekshirilmagan.','Экспериментально: неполные данные или непроверенный метод.','Experimental: incomplete data or an unvalidated method.']};

const LANGS=['uz','ru','en'];
const T={what:['Bu nima','Что это','What it is'],how:['Qanday hisoblanadi','Как рассчитано','How it is calculated'],use:['Nima uchun kerak','Зачем нужно','What it is used for'],intl:['Xalqaro ta’rif va qo‘llanish','Международное определение и применение','International definition and use'],src:['Manba','Источник','Source'],more:['Metodologiya →','Методология →','Methodology →'],close:['Yopish','Закрыть','Close'],info:['Ko‘rsatkich haqida','Пояснение','About this indicator']};
function el(tag,attrs,...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v)}for(const c of kids.flat(Infinity))if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n}
function body(key,lang){const g=G[key];if(!g)return null;const i=Math.max(0,LANGS.indexOf(lang));
 return [['what',g.what],['how',g.how],['use',g.use],['intl',g.intl]].filter(([,v])=>v&&v[i]&&v[i]!=='—').map(([k,v])=>el('div',{class:'omg-row'},el('dt',null,T[k][i]),el('dd',null,v[i])))
  .concat(el('div',{class:'omg-row'},el('dt',null,T.src[i]),el('dd',null,g.src.map((s,j)=>[j?' · ':'',el('a',{class:'om-cite',href:S[s][1],target:'_blank',rel:'noopener'},S[s][0])]))))}
let pop=null;
function close(){if(pop){pop.remove();pop=null;document.removeEventListener('keydown',esc,true);document.removeEventListener('pointerdown',outside,true)}}
function esc(e){if(e.key==='Escape'){e.stopPropagation();const b=pop&&pop._btn;close();b&&b.focus()}}
function outside(e){if(pop&&!pop.contains(e.target)&&e.target!==pop._btn)close()}
function open(btn,key,title,lang){
 close();const i=Math.max(0,LANGS.indexOf(lang));const rows=body(key,lang);if(!rows)return;
 pop=el('div',{class:'omg-pop',role:'dialog','aria-label':title||T.info[i]},
  el('div',{class:'omg-head'},el('strong',null,title||''),el('button',{type:'button',class:'omg-x','aria-label':T.close[i],onclick:()=>{close();btn.focus()}},'×')),
  el('dl',null,rows),el('a',{class:'omg-more',href:'/metodologiya?lang='+lang+'#'+key},T.more[i]));
 pop._btn=btn;document.body.append(pop);
 const r=btn.getBoundingClientRect(),W=Math.min(380,innerWidth-16);pop.style.width=W+'px';
 let left=Math.min(Math.max(8,r.left+r.width/2-W/2),innerWidth-W-8);pop.style.left=left+scrollX+'px';
 const below=r.bottom+8+pop.offsetHeight<innerHeight;pop.style.top=(below?r.bottom+8:Math.max(8,r.top-8-pop.offsetHeight))+scrollY+'px';
 document.addEventListener('keydown',esc,true);setTimeout(()=>document.addEventListener('pointerdown',outside,true),0);
 pop.querySelector('.omg-x').focus();
}
// A small ⓘ button that opens the explanation next to it.
function button(key,title,lang){if(!G[key])return null;const i=Math.max(0,LANGS.indexOf(lang));
 return el('button',{type:'button',class:'omg-i','aria-label':T.info[i]+': '+(title||key),onclick:ev=>{ev.preventDefault();ev.stopPropagation();pop&&pop._btn===ev.currentTarget?close():open(ev.currentTarget,key,title,lang)}},'i')}
window.OMG={entries:G,sources:S,evidence:EVIDENCE,labels:T,has:k=>!!G[k],button,body,close};
// Styles live here so every page gets them with the script.
const css=`.omg-i{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;min-width:22px;border-radius:50%;border:1.5px solid #857D6A;background:#FBFAF5;color:#1C2526;font:600 12px/1 'Source Serif 4',Georgia,serif;font-style:italic;cursor:pointer;vertical-align:middle;margin-left:6px;padding:0;position:relative}
.omg-i::after{content:'';position:absolute;inset:-11px}
.omg-i:hover,.omg-i:focus-visible{background:#1C2526;color:#fff;border-color:#1C2526}.omg-i:focus-visible{outline:2px solid #A3213D;outline-offset:2px}
.omg-pop{position:absolute;z-index:3000;background:#FBFAF5;color:#1C2526;border:1px solid #CFC8B8;border-radius:4px;box-shadow:0 10px 32px rgba(15,40,32,.22);padding:12px 14px 12px;font:13.5px/1.45 Inter,system-ui,sans-serif;max-height:70vh;overflow:auto}
.omg-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:6px}.omg-head strong{font-size:14.5px}
.omg-x{border:0;background:#ECE7DA;border-radius:50%;width:30px;height:30px;font-size:18px;line-height:1;cursor:pointer;flex:none}
.omg-pop dl{margin:0}.omg-row{padding:6px 0;border-top:1px solid #ECE7DA}.omg-row dt{font-size:12.5px;font-weight:600;color:#55605D;margin-bottom:1px}.omg-row dd{margin:0}
.omg-row a{color:#1C2526}.omg-more{display:inline-block;margin-top:8px;font-weight:600;color:#1C2526}`;
document.head.append(el('style',null,css));
})();
// ---- Shared evidence wording (window.OMEv): one meaning for the same result on the profile, shortlist, map and
// field-visit pack. Every function takes the page's t(uz,ru,en) and number formatter; nothing here reads the DOM.
(function(){
// Walking-access status codes, as built by access_status.py: 0 no estimate, 1 routes for under 80% of the people,
// 2 estimate shown, 3 under 80% of the people counted because their cells lie where this boundary overlaps another.
const ROUTE_MIN=80;
// A share as people should read it: a measured zero stays "0%", a positive share that would round to 0 is "<1%".
function share(v,num){return v==null?'—':v===0?'0%':v<0.5?'<1%':num(v,0)+'%'}
// Short answer + the limitation that changes what can be concluded + one next action.
function school(t,num,x){
 const {share:v,km,inside,status,routed,counted}=x,d=km||1;
 if(status===0)return {kind:'na',head:t('Piyoda yo‘lni baholab bo‘lmadi.','Пешую доступность оценить не удалось.','Walking access could not be estimated here.'),
  why:t('Bolalar yashaydigan joy xaritada aniqlanmadi.','На карте не найдено, где живут дети.','The map shows no residential cells with children here.'),next:t('Joyida tekshiring.','Проверьте на месте.','Check on site.')};
 if(status===1||status===3)return {kind:'na',head:t('Piyoda yo‘lni ishonchli baholab bo‘lmadi.','Пешую доступность нельзя надёжно оценить.','Walking access could not be estimated reliably here.'),
  why:status===1?t(`Yo‘l bolalarning faqat ${num(routed,0)} foizi uchun topildi (kamida ${ROUTE_MIN}% kerak).`,`Маршрут найден лишь для ${num(routed,0)}% детей (нужно не менее ${ROUTE_MIN}%).`,`Routes were found for only ${num(routed,0)}% of children (at least ${ROUTE_MIN}% is needed).`)
   :t(`Bolalarning faqat ${num(counted,0)} foizi hisobga olindi: qolganlari bu chegara boshqa mahalla bilan ustma-ust tushgan joyda yashaydi.`,`Учтено лишь ${num(counted,0)}% детей: остальные живут там, где граница махалли накладывается на соседнюю.`,`Only ${num(counted,0)}% of the children could be counted: the rest live where this boundary overlaps another mahalla.`),
  next:t('Chegarani va maktabgacha yo‘lni tuman hokimligi bilan aniqlang.','Уточните границу и путь до школы в хокимияте района.','Confirm the boundary and the walk to school with the district office.')};
 const s=share(v,num);
 if(v===0)return inside>0
  ?{kind:'zero',head:t(`${d} km piyoda masofada bolalar yo‘q (0%).`,`Нет детей в пределах ${d} км пешком (0%).`,`No children within a ${d} km walk (0%).`),
    why:t('Mahalla ichida maktab belgilangan, lekin model bo‘yicha uyidan unga yo‘l uzunroq.','Внутри махалли отмечена школа, но по модели путь от домов до неё длиннее.','A school is mapped inside this mahalla, but modelled walks from homes are longer.'),
    next:t('Maktab kirish joyini va turar joylardan piyoda yo‘llarni tekshiring.','Проверьте вход в школу и пешие пути от жилых кварталов.','Check its entrance and walking routes from residential areas.')}
  :{kind:'zero',head:t(`${d} km piyoda masofada bolalar yo‘q (0%).`,`Нет детей в пределах ${d} км пешком (0%).`,`No children within a ${d} km walk (0%).`),
    why:t('Bu chegara ichida xaritada maktab yo‘q.','Внутри этой границы школ на карте нет.','No school is mapped inside this boundary.'),
    next:t('Yaqin maktablarni, jumladan chegara ortidagilarini tekshiring.','Проверьте ближайшие школы, в том числе за границей махалли.','Check nearby schools, including those across the boundary.')};
 return {kind:v<0.5?'small':'ok',head:t(`${d} km piyoda masofada bolalarning ${s}i.`,`${s} детей в пределах ${d} км пешком.`,`${s} of children within a ${d} km walk.`),
  why:v<0.5?t('Ulush noldan katta, lekin 1 foizdan kam.','Доля больше нуля, но меньше 1%.','The share is above zero but below 1%.'):'',next:''};
}
// Where a school is on the map: every school is a Giga coordinate; none is a verified entrance.
const SCHOOL_LOC=t=>t('Maktab joyi: Giga koordinatasi (kirish joyi tasdiqlanmagan); yo‘l tarmog‘iga eng yaqin yo‘l orqali (250 m gacha) ulangan deb hisoblangan.','Место школы: координата Giga (вход не подтверждён); подключение к ближайшей дороге (до 250 м) — допущение модели.','School location: Giga coordinate (entrance not verified); the connection to the nearest road (up to 250 m) is a model assumption.');
// Health counts: two counts side by side; a ratio only with its label, never "coverage".
function healthRatio(mapped,official){
 if(official==null||!(official>0))return {pct:null,state:'na'};
 const pct=100*mapped/official;return {pct,state:pct>100?'over':'ok'};
}
function healthCounts(t,num,x){const r=healthRatio(x.mapped,x.official);
 return {head:t(`Xaritada ${num(x.mapped,0)} ta birlamchi tibbiyot nuqtasi`,`${num(x.mapped,0)} точек первичной медпомощи на карте`,`${num(x.mapped,0)} mapped primary-care points`),
  sub:x.official>0?t(`Rasmiy ambulator muassasalar soni: ${num(x.official,0)}`,`Официальное число амбулаторных учреждений: ${num(x.official,0)}`,`Official outpatient-facility count: ${num(x.official,0)}`)+(x.year?` (SIAT, ${x.year})`:''):t('Rasmiy son yo‘q','Официального числа нет','No official count'),
  ratio:r.pct==null?t('Nisbat: ma’lumot yo‘q','Соотношение: нет данных','Ratio: unavailable'):t(`Xaritadagi nuqtalarning rasmiy songa nisbati: ${num(r.pct,0)}%`,`Точки на карте к официальному числу: ${num(r.pct,0)}%`,`Mapped points as a share of the official count: ${num(r.pct,0)}%`),
  flag:r.state==='over'?t('100% dan ortiq: toifalar mos emas bo‘lishi mumkin — solishtirib chiqish kerak.','Больше 100%: возможно несовпадение категорий — нужна сверка.','Above 100%: the categories may differ; reconcile before use.'):'',
  note:t('Bu ikki sonning nisbati: qaysi muassasa qaysi yozuvga mosligi tekshirilmagan. OpenStreetMap nuqtalariga xususiy klinikalar ham kiradi.','Это отношение двух чисел: какие учреждения соответствуют каким записям, не проверено. Точки OpenStreetMap включают частные клиники.','This is a ratio of two counts: which facility matches which record has not been checked. OpenStreetMap points include private clinics.'),...r};
}
// Boundary vintage and current administrative identity. MG = /assets/atlas/mergers.json (research/mergers: regional
// council decisions transcribed, matched to polygons by name within the district). A name match is not an official
// match: every status except "not named" asks for confirmation, and the historical ID is always kept.
function identityFor(MG,id,region){id=String(id);if(!MG)return {s:'unknown'};
 const src=k=>MG.sources[k]||null;
 if(MG.ids[id]){const r=MG.ids[id];return {s:'merged',to:r[0],src:src(r[1]),spelling:!!r[3]}}
 if(MG.ambiguous&&MG.ambiguous[id]){const r=MG.ambiguous[id];return {s:'ambiguous',name:r[0],src:src(r[1])}}
 if(MG.receiving&&MG.receiving[id]){const r=MG.receiving[id];return {s:'receiving',from:r[0],src:src(r[1])}}
 return Object.values(MG.sources).some(x=>x.region===region)?{s:'not_named',src:Object.values(MG.sources).find(x=>x.region===region)}:{s:'unknown'};
}
function identity(t,x){
 const VIN=t('Chegara: 2025-yilgi birlashtirishlardan oldingi mahalla ro‘yxati','Граница: список махаллей до объединений 2025 г.','Boundary: mahalla list before the 2025 mergers');
 const need=t('Joriy ma’muriy mosligi tasdiqlanishi kerak','Текущее административное соответствие требует подтверждения','Current administrative match needs confirmation');
 const dec=x.src?`${x.src.body}, ${x.src.number}, ${x.src.date}`:'';
 const S={merged:t('2025-yilda boshqa mahallaga qo‘shilgan','В 2025 г. присоединена к другой махалле','Merged into another mahalla in 2025'),
  receiving:t('2025-yilda unga boshqa mahalla(lar) qo‘shilgan','В 2025 г. к ней присоединены другие махалли','Other mahallas were merged into it in 2025'),
  ambiguous:need,unknown:need,
  not_named:t('2025-yilgi qarorda tilga olinmagan','В решении 2025 г. не упоминается','Not named in the 2025 decision')};
 const detail=x.s==='merged'?t(`Qaror: ${dec}. Qabul qilgan mahalla: ${x.to.join(', ')}. Poligon qarordagi nom bo‘yicha topilgan${x.spelling?' (yozilishi farqli)':''}.`,`Решение: ${dec}. Принимающая махалля: ${x.to.join(', ')}. Полигон найден по названию в решении${x.spelling?' (написание отличается)':''}.`,`Decision: ${dec}. Receiving mahalla: ${x.to.join(', ')}. Polygon found by the name in the decision${x.spelling?' (spelling differs)':''}.`)
  :x.s==='receiving'?t(`Qaror: ${dec}. Qo‘shilganlar: ${x.from.join(', ')}. Bu yerdagi raqamlar faqat eski chegara uchun; qo‘shilgan mahallalar aholisi qo‘shilmagan.`,`Решение: ${dec}. Присоединены: ${x.from.join(', ')}. Цифры здесь — только для прежней границы; население присоединённых не добавлено.`,`Decision: ${dec}. Merged in: ${x.from.join(', ')}. Figures here are for the historical boundary only; the merged mahallas’ populations are not added.`)
  :x.s==='ambiguous'?t(`Qarordagi “${x.name}” nomi tumandagi bir nechta poligonga mos keladi (${dec}).`,`Название «${x.name}» из решения подходит к нескольким полигонам района (${dec}).`,`The name “${x.name}” in the decision fits several polygons in the district (${dec}).`)
  :x.s==='not_named'?t(`Hudud qarori (${dec}) bu nomni tilga olmaydi: ehtimol nomi va chegarasi o‘zgarmagan.`,`Решение по региону (${dec}) это название не упоминает: вероятно, без изменений.`,`The regional decision (${dec}) does not name it: probably unchanged.`)
  :t('Bu hudud uchun 2025-yilgi birlashtirish qarori hali kiritilmagan.','Решение об объединениях 2025 г. по этому региону ещё не внесено.','The 2025 merger decision for this region has not been transcribed yet.');
 const verify=x.s==='merged'?t(`Tuman hokimligida tekshiriladigan nom: hozirgi “${x.to.join(' / ')}” mahallasi (oldingi nomi bilan).`,`Проверить в хокимияте: нынешняя махалля «${x.to.join(' / ')}» (с прежним названием).`,`Name to verify with the district office: the current “${x.to.join(' / ')}” mahalla (with the former name).`)
  :t('Tuman hokimligida shu nom va chegarani tasdiqlang.','Подтвердите название и границу в хокимияте района.','Confirm this name and boundary with the district office.');
 return {vintage:VIN,status:S[x.s]||need,detail,verify,confirm:true};
}
window.OMEv={share,school,SCHOOL_LOC,healthRatio,healthCounts,identity,identityFor,ROUTE_MIN};
})();
