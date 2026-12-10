'use strict';
// "Bu saytda nimalarni ko‘rish mumkin?" (/imkoniyatlar): what a first-time visitor can do here, and a catalogue of
// every indicator with its level, period, kind of evidence and a link that opens it. Mahalla indicators come from
// the passport metadata (meta.json), so new ones appear here without editing this file; layers that are not in it
// (population series, walking access, air quality, trade…) are listed below by hand.
(function(){
window.OMFeatures=function(env){
const {h,t,pick,lang,M,chrome}=env;
const L=(p,q)=>{const u=new URLSearchParams(Object.assign({lang},q||{}));return p+'?'+u};
const BADGE={official:['Rasmiy','Официальные','Official'],allocated:['Rasmiy, taqsimlangan','Офиц., распределено','Official, allocated'],satellite:['Sun’iy yo‘ldosh','Спутник','Satellite'],model:['Model','Модель','Model'],scenario:['Ssenariy','Сценарий','Scenario'],experimental:['Tajribaviy','Экспериментально','Experimental'],map:['Xarita (OSM)','Карта (OSM)','Map (OSM)']};
const kindOf=ind=>ind.group==='future'||ind.evidence==='climate model ensemble'?'scenario':ind.evidence==='official-source district context'?'official':ind.evidence==='satellite-derived'?'satellite':'model';
const LEVEL={m:['Mahalla','Махалля','Mahalla'],d:['Tuman/shahar','Район/город','District/city'],r:['Hudud','Регион','Region']};
const THEMES=[['demo',['Aholi va qurilish','Население и застройка','Population and settlement']],['schools',['Maktablar','Школы','Schools']],['kids',['Bog‘chalar','Детские сады','Kindergartens']],['health',['Tibbiyot','Здравоохранение','Health']],
 ['hazard',['Havo sifati va xavf omillari','Качество воздуха и риски','Air quality and hazards']],['climate',['Iqlim va suv','Климат и вода','Climate and water']],['env',['Harorat va o‘simlik','Температура и растительность','Heat and vegetation']],
 ['district',['Tuman iqtisodiyoti va tashqi savdo','Экономика района и внешняя торговля','District economy and foreign trade']],['future',['2035 ssenariylari','Сценарии 2035','2035 scenarios']],['warning',['Erta ogohlantirish','Раннее предупреждение','Early warning']]];
// layers that are not passport indicators: [theme, label, levels, period, kind, map layer or link]
const EXTRA=[
 ['demo',['Aholi soni, 1-yanvar (2015–2026, 2035-gacha prognoz)','Население на 1 января (2015–2026, прогноз до 2035)','Population, 1 January (2015–2026, projection to 2035)'],'mdr','2015–2035','allocated',{layer:'wp_pop'}],
 ['demo',['Aholi zichligi','Плотность населения','Population density'],'mdr','2015–2035','allocated',{layer:'wp_density'}],
 ['schools',['Maktabga 1 km piyoda yo‘l ichida yashovchi 7–13 yoshli bolalar ulushi','Доля детей 7–13 лет в 1 км пешком от школы','Children aged 7–13 within a 1 km walk of school'],'mdr','2026','model',{layer:'edu_school_1km'}],
 ['schools',['Maktabga 2 km piyoda yo‘l ichida yashovchi bolalar ulushi','В 2 км пешком от школы','Within a 2 km walk of school'],'mdr','2026','model',{layer:'edu_school_2km'}],
 ['schools',['Maktablar xaritada va eng yaqin maktabga piyoda yo‘l (mahalla sahifasi)','Школы на карте и пеший маршрут до ближайшей (страница махалли)','Schools on the map and the walking route to the nearest (mahalla page)'],'m','2026','map',{href:'/maktablar'}],
 ['kids',['3–5 yoshli bolalar soni','Число детей 3–5 лет','Children aged 3–5'],'mdr','2026','allocated',{layer:'kg_children'}],
 ['kids',['3–5 yoshli bolalar zichligi','Плотность детей 3–5 лет','Density of children aged 3–5'],'mdr','2026','allocated',{layer:'kg_density'}],
 ['kids',['Bog‘chalar xaritada, navbat va ehtiyoj','Детские сады на карте, очередь и спрос','Kindergartens on the map, waiting lists and demand'],'md','2026','map',{href:'/bogchalar'}],
 ['health',['Tibbiyot muassasalari xaritada (poliklinika, oilaviy shifokor punkti, QVP, shifoxona)','Медучреждения на карте (поликлиники, пункты семейного врача, СВП, больницы)','Health facilities on the map (polyclinics, family doctor points, QVP, hospitals)'],'m','2026','map',{href:'/xarita',q:{health:'all'}}],
 ['health',['Tibbiyot xaritasining to‘liqligi (xaritadagi va rasmiy son)','Полнота карты медучреждений (на карте и официально)','Health map completeness (mapped vs official)'],'d','2025–2026','official',{layer:'health_map',q:{level:'tuman'}}],
 ['hazard',['Atmosfera havosi ifloslanishi (PM2.5), yillik o‘rtacha 2015–2024','Загрязнение воздуха (PM2.5), среднегодовое 2015–2024','Air pollution (PM2.5), annual mean 2015–2024'],'mdr','2015–2024','satellite',{layer:'air_pm25'}],
 ['hazard',['Havodagi PM2.5 hozir (har 30 daqiqada yangilanadi)','PM2.5 сейчас (обновляется каждые 30 минут)','PM2.5 now (refreshed every 30 minutes)'],'mdr',t('hozir','сейчас','now'),'model',{href:'/',hash:'airQ'}],
 ['district',['Eksport, import, tovar aylanmasi va savdo balansi','Экспорт, импорт, товарооборот и сальдо','Exports, imports, turnover and trade balance'],'dr','2010–2025','official',{layer:'trade_t',q:{level:'tuman'}}],
 ['district',['Tuman profili: aholi, bandlik, ish haqi, korxonalar, tibbiyot (SIAT, 2010–2026)','Профиль района: население, занятость, зарплата, предприятия, медицина (SIAT)','District profile: population, jobs, wages, firms, health (SIAT, 2010–2026)'],'dr','2010–2026','official',{href:'/tuman'}],
 ['district',['“Og‘ir” toifadagi tumanlar (2026)','Районы категории «тяжёлые» (2026)','Districts classified as “difficult” (2026)'],'d','2026','official',{layer:'ogir_district',q:{level:'tuman'}}],
 ['warning',['Ogohlantirish signallari soni va turlari','Число и виды сигналов','Screening signals: count and types'],'mdr','2021–2025','experimental',{layer:'signals'}],
 ['warning',['Ekologik ogohlantirish sahifasi','Страница раннего предупреждения','Early warning page'],'md','2021–2025','experimental',{href:'/ogohlantirish'}]];
const TASKS=[
 [['Mahallangizni toping','Найдите свою махаллю','Find your mahalla'],['Nomi yoki joylashuvingiz bo‘yicha: aholi, maktab, bog‘cha, havo va boshqalar bir sahifada.','По названию или местоположению: население, школы, сады, воздух — на одной странице.','By name or by your location: population, schools, kindergartens, air and more on one page.'],'/',null,['Qidirish','Искать','Search']],
 [['Havo hozir qanday?','Какой воздух сейчас?','How is the air right now?'],['Viloyat markazlari va mahallangiz uchun PM2.5, JSST me’yori bilan.','PM2.5 в областных центрах и в вашей махалле, с нормой ВОЗ.','PM2.5 in regional centres and your mahalla, against the WHO guideline.'],'/',{hash:'airQ'},['Ko‘rish','Смотреть','See']],
 [['Xaritada ko‘ring','Посмотрите на карте','Explore the map'],['40 dan ortiq ko‘rsatkich: mahalla, tuman yoki hudud bo‘yicha rang bilan.','Более 40 показателей по махаллям, районам или регионам.','Over 40 indicators coloured by mahalla, district or region.'],'/xarita',null,['Xaritani ochish','Открыть карту','Open the map']],
 [['Maktab uzoqmi?','Далеко ли школа?','Is school far?'],['Bolalar maktabga qancha piyoda yuradi va eng yaqin maktabga boradigan yo‘l.','Сколько детям идти до школы и маршрут до ближайшей.','How far children walk to school, and the route to the nearest one.'],'/maktablar',null,['Maktablar','Школы','Schools']],
 [['Mahallalarni taqqoslang','Сравните махалли','Compare mahallas'],['To‘rttagacha mahallani yonma-yon solishtiring.','До четырёх махаллей рядом.','Up to four mahallas side by side.'],'/taqqoslash',null,['Taqqoslash','Сравнить','Compare']],
 [['Tuman iqtisodiyoti va savdosi','Экономика и торговля района','District economy and trade'],['Rasmiy SIAT qatorlari 2010-yildan: ish haqi, bandlik, eksport va import.','Официальные ряды SIAT с 2010 г.: зарплата, занятость, экспорт и импорт.','Official SIAT series from 2010: wages, jobs, exports and imports.'],'/tuman',null,['Tumanlar','Районы','Districts']],
 [['Ma’lumotni yuklab oling','Скачайте данные','Download the data'],['CSV, Excel va GeoJSON, ochiq litsenziya (CC BY 4.0).','CSV, Excel и GeoJSON, открытая лицензия (CC BY 4.0).','CSV, Excel and GeoJSON under an open licence (CC BY 4.0).'],'/yuklash',null,['Yuklash','Скачать','Download']],
 [['Tashkilotlar uchun','Для организаций','For organisations'],['Dala tekshiruvi uchun mahallalarni saralash, tibbiyot ro‘yxatini tekshirish, loyihani xaritaga tushirish.','Отбор махаллей для выездов, проверка списка медучреждений, проект на карте.','Shortlist mahallas for field visits, verify facility lists, map your project.'],'/hamkorlik',null,['Batafsil','Подробнее','Learn more']]];

function link(x){if(x.layer)return L('/xarita',Object.assign({layer:x.layer},x.q||{}));return L(x.href,x.q)+(x.hash?'#'+x.hash:'')}
function row(label,levels,period,kind,x){
 return h('li',{class:'om-ft-row'},h('div',{class:'om-ft-name'},h('strong',null,pick(label)),
   h('span',{class:'om-ft-meta'},[...levels].map(c=>pick(LEVEL[c])).join(' · ')+' · '+period),h('span',{class:'om-badge om-ft-badge'},pick(BADGE[kind]||BADGE.model))),
  h('a',{class:'om-linkbtn om-ft-open',href:link(x)},x.layer?t('Xaritada ochish','Открыть на карте','Open on the map'):t('Ochish','Открыть','Open')))}
function catalogue(){
 const items={};
 for(const [g,...rest] of EXTRA)(items[g]=items[g]||[]).push(rest);  // the headline layers first, then passport indicators
 for(const ind of M.indicators){if(ind.group==='alt'||ind.hidden||ind.key==='population_2026_conditional')continue;
  const lv=ind.group==='district'?'d':'mdr';
  (items[ind.group]=items[ind.group]||[]).push([ind.label,lv,ind.period_i18n?pick(ind.period_i18n):ind.period,kindOf(ind),{layer:ind.key,q:ind.group==='district'?{level:'tuman'}:null}])}

 const total=Object.values(items).reduce((a,b)=>a+b.length,0);
 return [h('p',{class:'om-ft-count'},t(`Jami ${total} ta ko‘rsatkich va xarita qatlami. Har birining yonida: qaysi darajada ko‘rish mumkin, qaysi yillar va ma’lumot turi.`,`Всего ${total} показателей и слоёв. У каждого: уровень, годы и тип данных.`,`${total} indicators and map layers in all. Each shows its level, years and kind of evidence.`)),
  ...THEMES.filter(([g])=>items[g]).map(([g,lab],k)=>h('details',{class:'om-panel om-ft-theme',open:k<2},h('summary',null,h('h3',null,pick(lab)),h('span',null,t(`${items[g].length} ta`,`${items[g].length}`,`${items[g].length}`))),
   h('ul',{class:'om-ft-list'},items[g].map(r=>row(...r)))))]}
function render(){
 const app=document.getElementById('app');chrome();
 document.title=t('Bu saytda nimalarni ko‘rish mumkin?','Что можно посмотреть на сайте?','What can you see on this site?')+' · Ochiq Mahalla';
 app.replaceChildren(
  h('section',{class:'om-hero'},h('h1',null,t('Bu saytda nimalarni ko‘rish mumkin?','Что можно посмотреть на этом сайте?','What can you see on this site?')),
   h('p',{class:'om-lead'},t('Ochiq Mahalla — O‘zbekistonning 9 471 ta mahallasi haqida ochiq ma’lumotlar: aholi, maktab va bog‘chaga yo‘l, tibbiyot, havo sifati, iqlim, tuman iqtisodiyoti. Quyida — nimadan boshlash mumkinligi va barcha ko‘rsatkichlar ro‘yxati.','Ochiq Mahalla — открытые данные о 9 471 махалле Узбекистана: население, путь до школы и сада, медицина, качество воздуха, климат, экономика районов. Ниже — с чего начать и полный список показателей.','Ochiq Mahalla is open data on Uzbekistan’s 9,471 mahallas: population, the walk to school and kindergarten, health, air quality, climate and district economies. Below: where to start, and every indicator.'))),
  h('section',{class:'om-ft-tasks','aria-labelledby':'ftTasks'},h('h2',{id:'ftTasks'},t('Nimadan boshlash mumkin','С чего начать','Where to start')),
   h('ul',{class:'om-ft-cards'},TASKS.map(([a,b,p,x,c])=>h('li',{class:'om-ft-card'},h('h3',null,pick(a)),h('p',null,pick(b)),h('a',{class:'om-btn',href:L(p,x&&x.q)+(x&&x.hash?'#'+x.hash:'')},pick(c)))))),
  h('section',{class:'om-ft-cat','aria-labelledby':'ftCat'},h('h2',{id:'ftCat'},t('Barcha ko‘rsatkichlar','Все показатели','All indicators')),
   h('p',{class:'om-ft-legend'},t('Belgilar: ','Обозначения: ','Labels: '),...['official','allocated','model','satellite','scenario','experimental','map'].map(k=>h('span',{class:'om-badge om-ft-badge'},pick(BADGE[k]))),
    ' ',h('a',{href:L('/qollanma')+'#terms'},t('Ular nimani bildiradi?','Что они значат?','What do they mean?'))),
   ...catalogue()),
  h('section',{class:'om-panel om-ft-not'},h('h2',null,t('Bilib qo‘ying','Важно знать','Good to know')),
   h('ul',{class:'om-limits'},
    h('li',null,t('Mahallalar bo‘yicha rasmiy statistika e’lon qilinmaydi: mahalla raqamlarining ko‘pi — tuman ma’lumotidan taqsimlangan yoki model asosidagi baho.','Официальная статистика по махаллям не публикуется: большинство цифр махалли — распределённые районные данные или модельные оценки.','Official statistics are not published for mahallas: most mahalla figures are district data allocated down or modelled estimates.')),
    h('li',null,t('Mahalla chegaralari ochiq manbalardan olingan, ular rasmiy kadastr chegarasi emas.','Границы махаллей взяты из открытых источников и не являются официальными кадастровыми.','Mahalla boundaries come from open sources and are not official cadastral boundaries.')),
    h('li',null,t('Sayt qaror qabul qilish uchun emas, tekshirish va savol berish uchun: raqamni joyida tasdiqlang.','Сайт — для проверки и вопросов, а не для окончательных решений: подтверждайте цифры на месте.','The site is for checking and asking questions, not for final decisions: confirm figures on the ground.'))),
   h('p',null,h('a',{class:'om-btn',href:L('/qollanma')},t('To‘liq qo‘llanma','Полное руководство','Full guide')),' ',h('a',{class:'om-btn',href:L('/metodologiya')},t('Metodologiya','Методология','Methodology')))));
}
return {render};
};
})();
