// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
const OY=+'2026'||2026;
// National map explorer: /xarita. Every mahalla coloured by one layer at a time, aggregated to
// district or region on request, with a year slider for the layers that have annual series.
(function(){
const ordEn=n=>{const v=n%100;return n+(v>=11&&v<=13?'th':['th','st','nd','rd'][n%10]||'th')};

const LANGS=['uz','ru','en','uzc','kaa'];  // uz: Uzbek, 2026 Latin; uzc: Uzbek, Cyrillic (both converted by uzscript.js)
const Q=new URLSearchParams(location.search);
let lang=Q.get('lang');
if(!LANGS.includes(lang)){try{lang=localStorage.getItem('om-lang')}catch{}}
if(!LANGS.includes(lang))lang='uz';
if(window.UZS)UZS.watch(()=>lang);
const LI=()=>lang==='uzc'||lang==='kaa'?0:LANGS.indexOf(lang), t=(uz,ru,en)=>lang==='kaa'&&window.KAA?KAA.translate(uz):[uz,ru,en][LI()], pick=a=>lang==='kaa'&&window.KAA?KAA.translate(a[0]):a[LI()];
const loc=()=>['uz-Latn-UZ','ru-RU','en-US'][LI()];
function h(tag,attrs,...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?'':v)}for(const c of kids.flat(Infinity))if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n}
const SVG='http://www.w3.org/2000/svg';
function s(tag,attrs,...kids){const n=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs||{}))n.setAttribute(k,v);for(const c of kids)n.append(c.nodeType?c:document.createTextNode(c));return n}
// Comparison link: the shared tray (kept by /ogohlantirish and /taqqoslash) plus this mahalla, at most four.
function compareHref(id){let ids=[];try{ids=(JSON.parse(localStorage.getItem('om-compare'))||[]).filter(x=>/^\d+$/.test(x))}catch{}if(id&&!ids.includes(String(id)))ids=[...ids.slice(-3),String(id)];return '/taqqoslash?lang='+lang+(ids.length?'&ids='+ids.join(','):'')}
const num=(v,d=1)=>new Intl.NumberFormat(lang==='uz'||lang==='uzc'?'ru-RU':loc(),{maximumFractionDigits:d}).format(v);
const UNITS={musd:['mln $','млн $','US$ mn'],people:['kishi','чел.','people'],days:['kun','дн.','days'],'days/year':['kun/yil','дн./год','days/year'],'mm/year':['mm/yil','мм/год','mm/year'],index:['','',''],'per 1000':['ta / 1000 kishi','на 1000 чел.','per 1,000'],pp:['f.b.','п.п.','pp'],C:['°C','°C','°C'],m2:['m²','м²','m²'],'ug/m3':['mkg/m³','мкг/м³','µg/m³'],km:['km','км','km'],UZS:['so‘m','сум','UZS'],'%':['%','%','%'],fraction:['%','%','%'],mm:['mm','мм','mm'],m:['m','м','m'],km2:['kishi/km²','чел./км²','people/km²'],n:['','','']};
function fmt(v,unit,short){if(v===undefined)return '…';if(v==null||!isFinite(v))return '—';const x=unit==='fraction'?v*100:v;const a=Math.abs(x);const d=unit==='index'?2:unit==='musd'?1:a>=100?0:a>=10?1:2;const u=pick(UNITS[unit]||[unit,unit,unit]);return (short&&a>=1e6?num(x/1e6,1)+'M':short&&a>=1e4?num(x/1e3,0)+'k':num(x,d))+(u?' '+u:'')}
const BADGE={official:['Rasmiy','Официальные','Official'],allocated:['Rasmiy, taqsimlangan','Офиц., распределено','Official, allocated'],satellite:['Sun’iy yo‘ldosh','Спутник','Satellite'],model:['Model','Модель','Model'],scenario:['Ssenariy','Сценарий','Scenario'],experimental:['Tajribaviy','Экспериментально','Experimental']};
const info=(key,label)=>window.OMG?OMG.button(key,label,lang):null;
const badge=k=>h('span',{class:'om-badge om-badge-'+k},pick(BADGE[k]));
// Official district totals (SIAT) split among mahallas: official at district level, an allocation below it.
const ALLOCATED=new Set(['population_2026_conditional']);
function badgeKind(ind){if(ALLOCATED.has(ind.key))return 'allocated';if(ind.group==='future'||ind.evidence==='climate model ensemble')return 'scenario';if(ind.evidence==='official-source district context')return 'official';if(ind.evidence==='satellite-derived')return 'satellite';return 'model'}

// One-hue sequential ramps (light -> dark) and a blue/red diverging ramp around zero.
const RAMP={blue:['#cce3fd','#84b9f3','#338ced','#1b64be','#0e3d7e'],orange:['#fde3cf','#f9b184','#f47230','#c24e14','#7a2e08'],green:['#dcf0d5','#a6d996','#5fb352','#2e8a2a','#11551a']};
const DIV=['#b8282a','#ef7070','#f9c9c9','#cce3fd','#6aabf1','#1b64be']; // low (red) ... high (blue)

let M,V,S,OF=null,layers=[],layer,level=Q.get('level')||'mahalla',year=null,mode=Q.get('mode')==='change'?'change':'value';
let selected=null,hover=null,classOf=null,breaks=[],shown=null,groupKey=null,playing=null;
const get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u+' '+r.status);return r.json()});

// The layer panel opens with these; "All layers" shows every group.
const CORE=['wp_pop','wp_density','edu_school_1km','kg_children'];
const SHOWN=['demo','health','schools','kids','services','budget'];
let showAll=false;
const GROUPS=[['demo',['Aholi','Население','Population']],['health',['Tibbiyot muassasalari','Медучреждения','Health facilities']],['schools',['Maktablar','Школы','Schools']],['kids',['Bog‘chalar','Детские сады','Kindergartens']],['services',['Xizmatlar','Услуги','Services']],['climate',['Iqlim va suv','Климат и вода','Climate & water']],['env',['Harorat va o‘simlik','Температура и растительность','Heat & vegetation']],['hazard',['Xavf omillari','Факторы риска','Hazards']],['district',['Tuman iqtisodiyoti','Экономика района','District economy']],['future',['2035 ssenariylari','Сценарии 2035','2035 scenarios']],['warning',['Erta ogohlantirish','Раннее предупреждение','Early warning']]];
const SERVICE=[['Maktab','Школа','School'],['Bog‘cha','Детский сад','Kindergarten'],['Tibbiy punkt','Медпункт','Healthcare'],['Shifoxona','Больница','Hospital'],['Avtobus bekati','Автобусная остановка','Bus stop']];
// Colour choice per indicator: ramp name, or 'div' with flip=true when a negative value is the favourable side.
const STYLE={ghsl_population_change:['div'],ghsl_built_change:['div'],vegetation_change:['div'],vegetation_change_fine:['div'],rain_anomaly_2025:['div'],pdsi_2024:['div'],
 sentinel_vegetation_fraction:['green'],modis_ndvi_2025:['green'],landsat_summer_lst:['orange'],modis_summer_lst_2025:['orange'],joint_fine_heat_vegetation:['orange'],annual_hot_days_2025:['orange'],
 climatic_water_deficit_baseline:['orange'],fine_mineral_dust:['orange'],saline_crop_share:['orange'],hot_days_delta_2035_ssp245:['orange'],hot_days_delta_2035_ssp585:['orange'],aral_distance:['blue',true]};
const COUNT_UNITS=['people','m2'];

// Layer data is fetched on demand (web/atlas/l/*.json); annual series are stored relative to the
// column's last known value and decoded here (see split() in prepare_atlas.py).
const start=document.getElementById('atlas-start');
const cached=key=>'/ochiq-mahalla/assets/atlas/cached/'+key+'.json';
const FILES=new Map();
const file=name=>{if(!FILES.has(name))FILES.set(name,get(name==='wp'&&start?cached(start.dataset.wp):'/ochiq-mahalla/assets/atlas/l/'+name+'.json').catch(e=>{FILES.delete(name);throw e}));return FILES.get(name)};
function undelta(d){const last=new Array(d[0].length).fill(null);return d.map(year=>year.map((x,k)=>{const v=x==null?null:last[k]==null?x:last[k]+x;if(v!=null)last[k]=v;return v}))}
const seriesFile=name=>{const key='~'+name;if(!FILES.has(key))FILES.set(key,file(name).then(undelta).catch(e=>{FILES.delete(key);throw e}));return FILES.get(key)};
async function ensure(lay){if(lay.ready||!lay.load)return;if(!lay.loading)lay.loading=lay.load().then(()=>{lay.ready=true}).catch(e=>{lay.loading=null;throw e});await lay.loading}
function buildLayers(){
 const L=[],n=V.ids.length,area=V.area;
 const years16=Array.from({length:21},(_,i)=>2015+i);
 L.push({id:'wp_pop',group:'demo',label:['Aholi soni, 1-yanvar','Население на 1 января','Population, 1 January'],unit:'people',ramp:'blue',kind:'allocated',years:years16,proj:OY,
  load:async function(){this.series=await seriesFile('wp')},period:'2015–2035',source:['2015–2026: Statistika agentligining tuman bo‘yicha rasmiy ma’lumoti mahallalarga taqsimlangan; 2027–2035: BMT WPP 2024 asosidagi prognoz','2015–2026: официальные итоги районов (Агентство статистики), распределённые по махаллям; 2027–2035: прогноз на основе WPP 2024 ООН','2015–2026: official district totals (Statistics Agency) allocated to mahallas; 2027–2035: projection based on UN WPP 2024'],agg:'sum',changePct:true});
 L.push({id:'wp_density',group:'demo',label:['Aholi zichligi','Плотность населения','Population density'],unit:'km2',ramp:'blue',kind:'allocated',years:years16,proj:OY,
  load:async function(){const wp=await seriesFile('wp');this.series=wp.map(col=>col.map((v,i)=>v==null||!area[i]?null:v/area[i]));this.num=wp},den:area,period:'2015–2035',source:['Yillik aholi bahosi ÷ mahalla maydoni','Годовая оценка населения ÷ площадь махалли','Annual population estimate ÷ mahalla area'],agg:'ratio',changePct:true});
 M.indicators.forEach((ind,i)=>{
  // population_2026_conditional is the 2026 year of wp_pop, so the map shows it once.
  if(ind.group==='alt'||ind.hidden||ind.key==='population_2026_conditional')return;
  const st=STYLE[ind.key]||['blue'];
  const key=ind.key,hist={annual_hot_days_2025:'hot35',modis_ndvi_2025:'ndvi'}[key];
  const lay={id:key,group:ind.group,label:ind.label,unit:ind.unit,kind:badgeKind(ind),load:async function(){this.values=await file('ind_'+key)},period:ind.period_i18n||ind.period,source:ind.caveat||ind.evidence,
   ramp:st[0]==='div'?null:st[0],reverse:st[1],div:st[0]==='div',agg:COUNT_UNITS.includes(ind.unit)?'sum':'median',caveat:ind.caveat};
  if(hist){const hm=M.history.find(x=>x.key===hist);lay.years=hm.years;lay.load=async function(){this.series=await seriesFile('hist_'+hist)};lay.period=hm.years[0]+'–'+hm.years.at(-1);lay.source=hm.source}
  if(ind.group==='district')lay.agg='first';
  L.push(lay);
  if(key==='annual_hot_days_2025'){const hm=M.history.find(x=>x.key==='rain_mm');
   L.push({id:'rain_mm',group:'climate',label:hm.label,unit:'mm',ramp:'blue',kind:'model',years:hm.years,load:async function(){this.series=await seriesFile('hist_rain_mm')},period:hm.years[0]+'–'+hm.years.at(-1),source:hm.source,agg:'median'})}
 });
 // Kindergartens: children aged 3-5 = official SIAT district count (latest year) x mahalla share of the district (built in prepare_atlas.py).
 L.push({id:'kg_children',group:'kids',points:'kg',label:['3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'],unit:'people',ramp:'orange',kind:'allocated',
  values:V.kids,period:'2026',source:['SIAT: tuman bo‘yicha 3–5 yoshli bolalar (2026), mahallalarga aholi ulushiga qarab taqsimlangan','SIAT: дети 3–5 лет по районам (2026), распределены по махаллям пропорционально населению','SIAT: children aged 3–5 by district (2026), allocated to mahallas by population share'],agg:'sum',points:true});
 L.push({id:'kg_density',group:'kids',points:'kg',label:['3–5 yoshli bolalar, 1 km² ga','Дети 3–5 лет на км²','Children aged 3–5 per km²'],unit:'km2',ramp:'orange',kind:'allocated',
  values:V.kids.map((x,i)=>x==null||!V.area[i]?null:x/V.area[i]),num:[V.kids],den:V.area,period:'2026',source:['SIAT (3–5 yosh, 2026) ÷ mahalla maydoni','SIAT (3–5 лет, 2026) ÷ площадь махалли','SIAT (ages 3–5, 2026) ÷ mahalla area'],agg:'ratio',points:true,glossary:'kg_children'});
 // Stage 8 walking-access layers are no longer shown: the facility maps behind them are too incomplete (see Methodology).
 // Stage 13.6: walking route to the nearest mapped school for children aged 7-13 (shown where >=80% routed).
 for(const [km,lab] of [[1,['1 km','1 км','1 km']],[2,['2 km','2 км','2 km']]])L.push({id:'edu_school_'+km+'km',glossary:'edu_school',group:'schools',points:'school',load:async function(){this.values=await file('edu_school_'+km+'km')},
  label:['Maktab '+lab[0]+' piyoda masofada bo‘lgan bolalar (7–13 yosh)','Школа в '+lab[1]+' пешком (7–13 лет)','School within '+lab[2]+' walk (age 7–13)'],unit:'%',ramp:'blue',kind:'model',period:'2026',
  source:['Xaritadagi eng yaqin maktabga boradigan piyoda yo‘li '+lab[0]+' dan oshmaydigan 7–13 yoshli bolalar ulushi (Giga maktablari, WorldPop 2026, OpenStreetMap; 13.6-bosqich)','Доля детей 7–13 лет, у которых пеший путь до ближайшей школы на карте не длиннее '+lab[1]+' (школы Giga, WorldPop 2026, OpenStreetMap; этап 13.6)','Share of children aged 7–13 whose walking route to the nearest mapped school is within '+lab[2]+' (Giga schools, WorldPop 2026, OpenStreetMap; Stage 13.6)'],agg:'median'});
 L.push({id:'health_map',glossary:'health_map',group:'health',load:async function(){this.values=await file('health_map')},label:['Xaritadagi tibbiyot nuqtalarining rasmiy songa nisbati (tuman)','Точки медпомощи на карте к официальному числу (район)','Mapped primary-care points as a share of the official count (district)'],unit:'%',ramp:'blue',kind:'experimental',period:'2025–2026',
  source:['OpenStreetMap’dagi birlamchi tibbiy yordam nuqtalari ÷ rasmiy ambulator muassasalar soni (SIAT 1362)','Точки первичной медпомощи в OpenStreetMap ÷ официальное число амбулаторных учреждений (SIAT 1362)','OpenStreetMap primary-care points ÷ official outpatient facilities (SIAT 1362)'],agg:'median'});
 // Stage 14: satellite-derived PM2.5 (ACAG V6.GL.03), annual mean per mahalla; WHO guideline 5 µg/m³.
 L.push({id:'air_pm25',glossary:'air_pm25',group:'hazard',load:async function(){const [v,a]=await Promise.all([file('air_pm25'),get('/ochiq-mahalla/assets/atlas/air.json')]);this.values=v;this.period=String(a.years[a.years.length-1])},
  label:['Atmosfera havosi ifloslanishi (PM2.5)','Загрязнение атмосферного воздуха (PM2.5)','Air pollution (PM2.5)'],unit:'ug/m3',ramp:'orange',kind:'satellite',period:'2024',agg:'mean',fixedBreaks:[15,25,35,50],
  source:['Sun’iy yo‘ldosh ma’lumotlari asosidagi PM2.5 bahosi, yillik o‘rtacha, ~1 km katak (Sent-Luisdagi Vashington universiteti, ACAG V6.GL.03; CC BY 4.0)','Спутниковая оценка PM2.5, среднегодовая, ячейка ~1 км (Вашингтонский университет в Сент-Луисе, ACAG V6.GL.03; CC BY 4.0)','Satellite-derived PM2.5, annual mean, ~1 km grid (Washington University in St. Louis, ACAG V6.GL.03; CC BY 4.0)']});
 // Foreign trade (SIAT 2360/2361): official values for districts/cities and regions only; never copied onto mahallas.
 [['e',['Eksport','Экспорт','Exports'],'green'],['i',['Import','Импорт','Imports'],'blue'],['t',['Tashqi savdo aylanmasi','Внешнеторговый оборот','Foreign trade turnover'],'orange'],['b',['Tashqi savdo balansi','Сальдо внешней торговли','Foreign trade balance'],null]].forEach(([k,lab,ramp],j)=>
  L.push({id:'trade_'+k,glossary:'trade',group:'district',official:true,label:lab,unit:'musd',ramp:ramp||'blue',div:!ramp,kind:'official',years:[],
   load:async function(){const d=await get('/ochiq-mahalla/assets/atlas/trade.json');this.years=d.years;this.tv=d.years.map((_,y)=>Object.fromEntries(Object.entries(d.districts).map(([c,u])=>[c,u.v[j][y]])));
    this.rv=d.years.map((_,y)=>Object.fromEntries(Object.entries(d.regions).map(([c,u])=>[c,u.v[j][y]])));this.series=d.years.map(()=>new Array(n).fill(null));this.period=d.years[0]+'–'+d.years[d.years.length-1];this.trade=d},
   period:'2010–2025',source:['Milliy statistika qo‘mitasi, SIAT 2360 (eksport) va 2361 (import): yillik, mln AQSH dollari, joriy narxlarda. Tumanlar va shaharlar — o‘z qiymati; hududlar — SIAT hudud qatori.','Национальный комитет по статистике, SIAT 2360 (экспорт) и 2361 (импорт): годовые, млн долларов США в текущих ценах. Районы и города — собственное значение; регионы — строка региона SIAT.','National Statistics Committee, SIAT 2360 (exports) and 2361 (imports): annual, million US dollars at current prices. Districts and cities use their own value; regions use SIAT’s regional row.']}));
 if(OF){const og=new Set(OF.ogir_districts);L.push({id:'ogir_district',group:'district',label:['“Og‘ir” toifadagi tumanlar (2026)','Районы категории «тяжёлые» (2026)','Districts classified as “difficult” (2026)'],unit:'%',ramp:'orange',kind:'official',values:V.dist.map(c=>og.has(c)?100:0),period:'2026',source:['Prezidentning 2026-yil 5-fevraldagi PQ-49-son qarori, 5-ilova (37 ta tuman)','Постановление Президента ПП-49 от 5 февраля 2026 г., приложение 5 (37 районов)','Presidential Resolution PQ-49 of 5 February 2026, Appendix 5 (37 districts)'],agg:'mean',fixedBreaks:[1,25,50,75],binary:[['Boshqa tumanlar','Прочие районы','Other districts'],['“Og‘ir” toifadagi tuman','Район категории «тяжёлые»','“Difficult” district']]})}
 for(const [id,label,source,period] of [
  ['heat_green',['Issiq va kam o‘simlik','Жарко и мало зелени','Hotter ground and less vegetation'],['Tuman: yer harorati > P75, o‘simlik < P25','Район: температура поверхности > P75, растительность < P25','District surface temperature > P75 and vegetation < P25'],'2025'],
  ['growth_walk',['Aholi o‘sishi va maktabga uzoq yo‘l','Рост населения и дальний путь в школу','Growth and limited school access'],['Tuman: 5 yillik o‘sish > 0 va > P75, 1 km qamrov < P25','Район: рост за 5 лет > 0 и > P75, охват 1 км < P25','District five-year growth > 0 and > P75, school access within 1 km < P25'],String(OY)]
 ])L.push({id,group:'warning',label,source,period,unit:'%',kind:'experimental',ramp:'orange',agg:'mean',fixedBreaks:[1,25,50,75],
  binary:[['Mos emas','Нет совпадения','No match'],['Mos','Совпадение','Matches both']],localScreen:true,load:async function(){this.values=await file(id)}});
 for(const veg of [true,false]){
  const id=veg?'green_periods':'built_periods';
  L.push({id,group:veg?'env':'demo',glossary:veg?'vegetation_change':'ghsl_built_change',
   label:veg?['Yozgi o‘simlik qoplami','Летний растительный покров','Summer vegetation cover']:['Binolar maydoni · model','Площадь застройки · модель','Building footprint · model'],
   years:veg?['2019–20','2024–26']:[2020,2025],unit:veg?'%':'m2',changePct:!veg,agg:veg?'median':'sum',kind:veg?'satellite':'model',ramp:veg?'green':'blue',
   source:veg?'Sentinel-2 · NDVI ≥ 0.30':t('GHSL · 2025 prognozi','GHSL · прогноз на 2025','GHSL · 2025 projection'),
   load:async function(){this.series=await get('/ochiq-mahalla/assets/atlas/'+id+'.json')}});
 }
 const cnt=V.flags.map(f=>{let c=0;for(let b=0;b<5;b++)if(f&(1<<b))c++;return c});
 L.push({id:'signals',group:'warning',label:['Ogohlantirish signallari soni','Число сигналов скрининга','Screening signals'],unit:'n',ramp:'orange',kind:'experimental',values:cnt,period:'2021–2025',source:'ERA5-Land, CHIRPS, MODIS, Landsat, Sentinel-2',agg:'mean',fixedBreaks:[1,2,3,4]});
 M.signals.forEach((sg,b)=>L.push({id:'sig_'+sg.key,group:'warning',label:sg.label,unit:'%',ramp:'orange',kind:'experimental',values:V.flags.map(f=>f&(1<<b)?100:0),period:'2021–2025',source:sg.note||'',agg:'mean',fixedBreaks:[1,25,50,75],flag:b}));
 // Mahalla site shows population, social services and budget only (Dec 2026); other groups stay in the data for the district project.
 layers=L.filter(l=>SHOWN.includes(l.group));
}

// ---------- aggregation & classification ----------
const median=a=>{if(!a.length)return null;a.sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
function regionOf(i){return M.districts[V.dist[i]][1]}
function groupOf(i){return level==='mahalla'?i:level==='tuman'?V.dist[i]:regionOf(i)}
function rawAt(lay,yi){return lay.series?lay.series[yi]:lay.values}
const coverLayer=l=>['green_periods','sentinel_vegetation_fraction','vegetation_change','vegetation_change_fine'].includes(l.id);
function aggregate(lay,yi){
 if(lay.official){const n=V.ids.length;if(level==='mahalla'||!lay.tv)return new Array(n).fill(null);const m=level==='tuman'?lay.tv[yi]:lay.rv[yi];return Array.from({length:n},(_,i)=>{const v=m[groupOf(i)];return v==null?null:v})}
 const raw=rawAt(lay,yi),n=raw.length;
 if(level==='mahalla')return raw;
 const groups=new Map();
 for(let i=0;i<n;i++){if(coverLayer(lay)&&V.scale[i]!==20)continue;const g=groupOf(i);let e=groups.get(g);if(!e)groups.set(g,e={v:[],num:0,den:0});
  if(lay.agg==='ratio'){const a=lay.num[yi][i],b=lay.den[i];if(a!=null&&b){e.num+=a;e.den+=b}}else if(raw[i]!=null)e.v.push(raw[i])}
 const val=new Map();
 for(const [g,e] of groups){let r=null;
  if(lay.agg==='ratio')r=e.den?e.num/e.den:null;
  else if(e.v.length)r=lay.agg==='sum'?e.v.reduce((a,b)=>a+b,0):lay.agg==='mean'?e.v.reduce((a,b)=>a+b,0)/e.v.length:lay.agg==='first'?e.v[0]:median(e.v.slice());
  val.set(g,r)}
 return Array.from({length:n},(_,i)=>val.get(groupOf(i))??null);
}
function displayed(lay,yi){
 const cur=aggregate(lay,yi);
 if(mode!=='change'||!lay.years)return cur;
 const base=aggregate(lay,0);
 return cur.map((v,i)=>v==null||base[i]==null?null:lay.changePct?(base[i]?100*(v-base[i])/base[i]:null):v-base[i]);
}
function niceRound(x){if(!x)return 0;const p=Math.pow(10,Math.floor(Math.log10(Math.abs(x)))-1);return Math.round(x/p)*p}
function uniqueByGroup(arr){if(level==='mahalla')return arr.filter(v=>v!=null);const seen=new Map();arr.forEach((v,i)=>{const g=groupOf(i);if(!seen.has(g)&&v!=null)seen.set(g,v)});return [...seen.values()]}
function quantiles(vals,k){const a=vals.slice().sort((x,y)=>x-y);const out=[];for(let j=1;j<k;j++)out.push(a[Math.min(a.length-1,Math.floor(j*a.length/k))]);return out}
function classify(){
 const lay=layer,yi=year??0,isChange=mode==='change'&&lay.years;
 shown=displayed(lay,yi);
 // Breaks are fixed across all years of a layer, so colours stay comparable while the slider moves.
 let pool=[];
 if(lay.years){for(let y=isChange?1:0;y<lay.years.length;y++)pool.push(...uniqueByGroup(isChange?displayed(lay,y):aggregate(lay,y)))}else pool=uniqueByGroup(shown);
 const div=lay.div||isChange;
 if(lay.fixedBreaks&&!isChange)breaks=lay.fixedBreaks.slice();
 else if(div){const abs=pool.map(Math.abs);const [b1,b2]=quantiles(abs,3).map(niceRound);let lo=Infinity,hi=-Infinity;for(const v of pool){if(v<lo)lo=v;if(v>hi)hi=v}
  breaks=lo<0&&hi>0&&b1>0?[-b2,-b1,0,b1,b2].filter((b,i,a)=>a.indexOf(b)===i):quantiles(pool,5).map(niceRound).filter((b,i,a)=>a.indexOf(b)===i)}
 else breaks=quantiles(pool,5).map(niceRound).filter((b,i,a)=>a.indexOf(b)===i);
 const colors=paletteFor(lay,breaks,isChange);
 classOf=new Int8Array(shown.length);
 for(let i=0;i<shown.length;i++){const v=shown[i];if(v==null){classOf[i]=-1;continue}let c=0;while(c<breaks.length&&v>=breaks[c])c++;classOf[i]=c}
 layer.colors=colors;
}
function paletteFor(lay,br,isChange){
 const k=br.length+1;
 if((lay.div||isChange)&&br.includes(0)){const nneg=br.indexOf(0)+1,npos=k-nneg;const d=lay.ramp==='orange'?DIV.slice().reverse():DIV;return d.slice(3-nneg,3).concat(d.slice(3,3+npos))}
 const r=RAMP[lay.ramp||'blue'];const pickIdx=k>=5?[0,1,2,3,4]:k===4?[0,1,3,4]:k===3?[0,2,4]:k===2?[1,3]:[2];
 const c=pickIdx.map(j=>r[j]);return lay.reverse?c.reverse():c;
}

// ---------- canvas choropleth renderer ----------
let world=null,bbox=null,grid=null;const GS=0.08;
let geometryVersion=0;
function prepareGeometry(rows){
 geometryVersion++;
 // Update only the new polygons and their spatial index entries.
 if(!rows){world=[];bbox=new Float64Array(S.g.length*4);grid=new Map()}
 function buckets(i,visit){
  const k=i*4;
  for(let x=Math.floor(bbox[k]/GS);x<=Math.floor(bbox[k+2]/GS);x++)
   for(let y=Math.floor(bbox[k+1]/GS);y<=Math.floor(bbox[k+3]/GS);y++)visit(x+','+y)
 }
 const q=S.q,toX=lon=>(lon+180)/360*256,toY=lat=>{const r=lat*Math.PI/180;return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*256};
 function project(polys,i){
  if(rows)buckets(i,k=>{const cell=grid.get(k);if(cell)cell.delete(i)});
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  const out=polys.map(rings=>rings.map(flat=>{const a=new Float64Array(flat.length);let x=flat[0],y=flat[1];
   for(let j=0;j<flat.length;j+=2){if(j){x+=flat[j];y+=flat[j+1]}const X=toX(x/q),Y=toY(y/q);a[j]=X;a[j+1]=Y;if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y}return a}));
  world[i]=out;bbox.set([x0,y0,x1,y1],i*4);
  buckets(i,k=>{if(!grid.has(k))grid.set(k,new Set());grid.get(k).add(i)})
 }
 if(rows){for(const [i,g] of rows)project(g,i)}else S.g.forEach(project)
}
function watchDetail(parts){
 const requested=new Set();
 let timer,frame;
 const load=()=>{
  if(map.getZoom()<11)return;
  const view=map.getBounds().pad(.12);
  for(const [w,s,e,n,key] of parts){
   if(requested.has(key)||!view.intersects([[s,w],[n,e]]))continue;
   requested.add(key);
   get(cached(key)).then(rows=>{
    prepareGeometry(rows);
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;choro.draw()})
   }).catch(err=>{requested.delete(key);console.warn(err)})
  }
 };
 map.on('moveend',()=>{clearTimeout(timer);timer=setTimeout(load,120)});
 load()
}
function inside(i,X,Y){if(X<bbox[i*4]||X>bbox[i*4+2]||Y<bbox[i*4+1]||Y>bbox[i*4+3])return false;let c=false;
 for(const rings of world[i])for(const r of rings){for(let j=0,k=r.length-2;j<r.length;k=j,j+=2){const yi=r[j+1],yk=r[k+1];if((yi>Y)!==(yk>Y)&&X<(r[k]-r[j])*(Y-yi)/(yk-yi)+r[j])c=!c}}return c}
function hit(latlng){const r=latlng.lat*Math.PI/180;const X=(latlng.lng+180)/360*256,Y=(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*256;
 const c=grid.get(Math.floor(X/GS)+','+Math.floor(Y/GS));if(!c)return null;for(const i of c)if(inside(i,X,Y))return i;return null}

let hatch=null;
const Choro=L.Renderer.extend({
 _initContainer(){this._container=document.createElement('canvas');this._ctx=this._container.getContext('2d')},
 _destroyContainer(){if(this._paintFrame)cancelAnimationFrame(this._paintFrame);this._paintFrame=0;L.DomUtil.remove(this._container)},
 _update(){if(this._map._animatingZoom&&this._bounds)return;L.Renderer.prototype._update.call(this);
  const b=this._bounds,size=b.getSize(),m=Math.min(window.devicePixelRatio||1,isPhone()?1.5:3),c=this._container;
  L.DomUtil.setPosition(c,b.min);const w=Math.round(m*size.x),h=Math.round(m*size.y);if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;c.style.width=size.x+'px';c.style.height=size.y+'px';
  this._ctx.setTransform(m,0,0,m,0,0);
  // Paint immediately after resizing the canvas so no blank frame is presented.
  if(this._paintFrame)cancelAnimationFrame(this._paintFrame);
  this._paintFrame=0;this._paintMap()},
 draw(){
  if(!isPhone())return this._paintMap();
  if(this._paintFrame)return;
  this._paintFrame=requestAnimationFrame(()=>{this._paintFrame=0;this._paintMap()});
 },
 _paintMap(){const ctx=this._ctx,map=this._map;if(!ctx||!map||!this._bounds||!world||!classOf)return;const b=this._bounds,size=b.getSize();
  ctx.clearRect(0,0,size.x,size.y);const z=map.getZoom(),sc=Math.pow(2,z),o=map.getPixelOrigin().add(b.min),ox=o.x,oy=o.y;
  const vx0=(ox)/sc,vy0=(oy)/sc,vx1=(ox+size.x)/sc,vy1=(oy+size.y)/sc;
  const visible=i=>!(bbox[i*4+2]<vx0||bbox[i*4]>vx1||bbox[i*4+3]<vy0||bbox[i*4+1]>vy1);
  const trace=i=>{for(const rings of world[i])for(const r of rings){ctx.moveTo(r[0]*sc-ox,r[1]*sc-oy);for(let j=2;j<r.length;j+=2)ctx.lineTo(r[j]*sc-ox,r[j+1]*sc-oy);ctx.closePath()}};
  const k=layer.colors.length,buckets=Array.from({length:k+1},()=>[]);
  for(let i=0;i<classOf.length;i++)if(visible(i))buckets[classOf[i]<0?k:classOf[i]].push(i);
  const stroke=z>=9&&level==='mahalla';
  ctx.lineJoin='round';
  buckets.forEach((ids,c)=>{if(!ids.length)return;ctx.beginPath();for(const i of ids)trace(i);
   ctx.fillStyle=c===k?(hatch||(hatch=makeHatch(ctx))):layer.colors[c];ctx.globalAlpha=0.88;ctx.fill('evenodd');ctx.globalAlpha=1;
   if(stroke){ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=z>=12?1:0.6;ctx.stroke()}});
  // Region/district boundaries emerge from neighbouring mahallas with different group keys: draw a light outline at coarse levels.
  if(!stroke&&z>=7){ctx.beginPath();for(let i=0;i<classOf.length;i++)if(visible(i))trace(i);ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=0.4;ctx.stroke()}
  if(layer.id==='signals'||layer.flag!=null){} // colour already carries the signal
  for(const [i,col,w] of [[hover,'#1C2526',1.5],[exact&&level==='mahalla'?null:selected,'#A3213D',3]]){if(i==null)continue;
   const ids=level==='mahalla'?[i]:sameGroup(i);ctx.beginPath();for(const j of ids)trace(j);ctx.strokeStyle='#fff';ctx.lineWidth=w+2.5;ctx.stroke();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}}
});
function makeHatch(ctx){const p=document.createElement('canvas');p.width=p.height=8;const g=p.getContext('2d');g.fillStyle='#f3f4f1';g.fillRect(0,0,8,8);g.strokeStyle='#c3c8c0';g.lineWidth=1.2;g.beginPath();g.moveTo(0,8);g.lineTo(8,0);g.stroke();return ctx.createPattern(p,'repeat')}
const groupCache=new Map();
function sameGroup(i){const g=groupOf(i),key=level+':'+g;if(!groupCache.has(key)){const a=[];for(let j=0;j<V.ids.length;j++)if(groupOf(j)===g)a.push(j);groupCache.set(key,a)}return groupCache.get(key)}

// ---------- page ----------
let map,choro,tip,els={};
function groupName(i){if(level==='tuman')return M.districts[V.dist[i]][0];if(level==='hudud')return M.regions[regionOf(i)];return V.name[i]}
function subName(i){const d=M.districts[V.dist[i]];return level==='hudud'?t('Hudud','Регион','Region'):level==='tuman'?M.regions[d[1]]:d[0]+' · '+M.regions[d[1]]}
function unitFor(lay){return mode==='change'&&lay.years?(lay.changePct?'%':lay.id==='green_periods'||lay.unit==='fraction'?'pp':lay.unit):lay.unit}
function valueText(v,lay,short){const u=unitFor(lay);const s=fmt(v,u,short);return mode==='change'&&lay.years&&v!=null&&v>0?'+'+s:s}
function yearLabel(){const lay=layer;if(!lay.years)return Array.isArray(lay.period)?pick(lay.period):lay.period;const y=lay.years[year];return mode==='change'?lay.years[0]+'→'+y:String(y)}

function setState(push){
 const u=new URL(location.href);const p=u.searchParams;p.delete('locate');p.set('lang',lang);p.set('layer',layer.id);
 healthFilter?p.set('health',healthFilter):p.delete('health');placeKind?p.set('places',placeKind):p.delete('places');
 level==='mahalla'?p.delete('level'):p.set('level',level);layer.years?p.set('year',String(layer.years[year])):p.delete('year');
 mode==='change'&&layer.years?p.set('mode','change'):p.delete('mode');selected!=null?p.set('m',V.ids[selected]):p.delete('m');
 history[push?'pushState':'replaceState'](null,'',u);
}
// Facility points drawn over a layer: kindergartens (OpenStreetMap) and schools (Giga). Health facilities use healthControl().
let ptLayer=null,ptKind=null;const PTS={};
async function points(kind){if(PTS[kind])return PTS[kind];
 if(kind==='kg'){const b64=await fetch('/ochiq-mahalla/assets/preschools.b64').then(r=>r.text());const bytes=Uint8Array.from(atob(b64.trim()),c=>c.charCodeAt(0));
  const raw=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  return PTS.kg=raw.map(p=>{const n=p[3]||p[5]||'';return [p[0],p[1],(n||t('Nomsiz bog‘cha','Детский сад без названия','Unnamed kindergarten'))+' · '+t('bog‘cha','детский сад','kindergarten')+' · OSM','#6a4ce2',shortName(n)]})}
 if(kind==='school'){const s=await get('/ochiq-mahalla/assets/atlas/schools.json');const T=[['umumiy o‘rta','общеобразовательная','general secondary'],['ixtisoslashtirilgan','специализированная','specialised'],['maktab-internat','школа-интернат','boarding']];
  const generic=n=>/^\s*\d*[-\s]*(?:sonli|сонли)?\s*(?:umumiy\s*o.rta\s*ta.lim\s*maktabi|умумий\s*ўрта\s*таълим\s*мактаби|o.rta\s*umumiy\s*ta.lim\s*maktabi)?\s*$|^\d+(?:-[A-Z]+)?,[^,]+,[^,]+$/i.test(n);
  return PTS.school=s.pts.map(p=>{const head=(p[2]!=null?t(`${p[2]}-son maktab`,`Школа № ${p[2]}`,`School No. ${p[2]}`):t('Maktab','Школа','School'))+' · '+pick(T[p[3]]);
   return [p[1],p[0],head+(generic(p[5])?'':'\n'+p[5])+'\nGiga',p[3]?'#7F1D1D':'#C62828',p[2]!=null?'№'+p[2]:shortName(p[5])]})}
 return []}
function shortName(n){n=String(n||'').replace(/\s+/g,' ').trim();return n.length>26?n.slice(0,25)+'…':n}
// Labels above facility points (school numbers, facility names) once zoomed in far enough to read them.
let labelLayer=null,healthShown=[];const LABEL_ZOOM=14,LABEL_MAX=300;
function syncLabels(){
 if(labelLayer){labelLayer.remove();labelLayer=null}
 if(!map||map.getZoom()<LABEL_ZOOM||(isPhone()&&Q.get('view')==='citizen'))return;
 const b=map.getBounds().pad(.05),rows=[];
 if(ptLayer&&PTS[ptKind])for(const p of PTS[ptKind])if(p[4]&&b.contains([p[0],p[1]]))rows.push([p[0],p[1],p[4],p[3]]);
 for(const r of healthShown)if(r[2]&&b.contains([r[0],r[1]]))rows.push(r);
 const placed=[],keep=[];for(const r of rows){if(keep.length>=LABEL_MAX)break;const pt=map.latLngToContainerPoint([r[0],r[1]]),w=7*r[2].length+12;
  if(placed.some(q=>Math.abs(q.x-pt.x)<(q.w+w)/2&&Math.abs(q.y-pt.y)<20))continue;placed.push({x:pt.x,y:pt.y,w});keep.push(r)}
 labelLayer=L.layerGroup(keep.map(([la,lo,txt,col])=>{const el=document.createElement('span');el.textContent=txt;el.style.borderColor=col;
  return L.marker([la,lo],{icon:L.divIcon({className:'om-ptlabel',html:el,iconSize:null,iconAnchor:[0,0]}),interactive:false,keyboard:false})})).addTo(map);
}
const ptTip=txt=>{const el=document.createElement('div');el.className='om-pttip';for(const [i,line] of String(txt).split('\n').entries()){const d=document.createElement(i?'small':'strong');d.textContent=line;el.append(d)}return el};
// Keep individual markers for the viewport plus a pan margin. Reuse them on small moves.
function pointWindow(rows,create){
 let lastKey=null,candidates=rows;
 const group=L.layerGroup().addTo(map),renderer=L.canvas({padding:.3}),active=new Map();
 function update(){
  const b=map.getBounds().pad(.25),south=b.getSouth(),north=b.getNorth(),west=b.getWest(),east=b.getEast();
  const key=JSON.stringify([geometryVersion,selected,level,healthFilter,Q.get('nearby')]);
  if(lastKey!==key){
   candidates=rows;
  if(Q.get('view')==='citizen'&&selected!=null&&level==='mahalla'&&Q.get('nearby')!=='all'){
   const center=boundsOf([selected]).getCenter(),inside=[],outside=[];
   for(const row of rows){const ll=L.latLng(row[0],row[1]);const d=center.distanceTo(ll);if(hit(ll)===selected)inside.push(row);else if(d<=(healthFilter?(row[2]==='hospital'?5000:3000):1000))outside.push({row,d})}
   outside.sort((x,y)=>x.d-y.d);candidates=[...inside,...outside.filter(x=>!healthFilter||x.row[2]!=='hospital').slice(0,3).map(x=>x.row),...(healthFilter?outside.filter(x=>x.row[2]==='hospital').slice(0,2).map(x=>x.row):[])];
  }
   lastKey=key;
  }
  const keep=new Set(candidates);for(const [row,marker] of active)if(!keep.has(row)){group.removeLayer(marker);active.delete(row)}
  for(const row of candidates){
   const marker=active.get(row);
   if(row[0]>=south&&row[0]<=north&&row[1]>=west&&row[1]<=east){
    if(!marker)active.set(row,create(row,renderer).addTo(group))
   }else if(marker){group.removeLayer(marker);active.delete(row)}
  }
 }
 group.on('remove',()=>{map.off('moveend',update);renderer.remove();active.clear()});
 group.refreshSelection=update;
 update();map.on('moveend',update);
 return group
}
async function syncPoints(){
 const kind=ptsKind();
 if(kind!==ptKind&&ptLayer){ptLayer.remove();ptLayer=null;syncLabels()}
 ptKind=kind;if(!kind||ptLayer)return;
 try{const pts=await points(kind);if(ptsKind()!==kind||ptLayer)return;
  ptLayer=pointWindow(pts,(p,renderer)=>OMGlyph.marker([p[0],p[1]],{renderer,glyph:kind==='school'?'school':'kg',fillColor:p[3]})
   .bindTooltip(()=>ptTip(p[2]),{direction:'top',offset:[0,-4]}));
  syncLabels()
 }catch(err){console.warn(err)}
}
function refresh(){classify();choro.draw();renderLegend();renderDetail();setState();syncPoints()}

const healthTypes={
 all:['Barcha turlar','Все типы','All types'],
 family:['Oilaviy tibbiyot va QVP','Семейная медицина и СВП','Family medicine and rural doctor posts'],
 clinic:['Poliklinika yoki klinika','Поликлиника или клиника','Polyclinic or clinic'],
 doctors:['Shifokor qabuli','Врачебный кабинет','Doctor’s practice'],
 hospital:['Shifoxona','Больница','Hospital'],
 specialist:['Ixtisoslashtirilgan yordam','Специализированная помощь','Specialist care']
};
let healthFilter=Object.hasOwn(healthTypes,Q.get('health'))?Q.get('health'):'',healthData=null,healthMarkers=null,healthRequest=0;
// Places drawn on top of the colours: null follows the colour layer (school access shows schools), 'none' hides them.
let placeKind=['school','kg','none'].includes(Q.get('places'))?Q.get('places'):null;
function ptsKind(){if(healthFilter)return null;if(placeKind==='none')return null;return placeKind||layer.points||null}
function placesControl(){
 const cur=healthFilter?'h:'+healthFilter:ptsKind()||'';
 const select=h('select',{id:'atlasPlaces','aria-label':t('Xaritada ko‘rsatiladigan joylar','Места на карте','Places shown on the map'),onchange:e=>{const v=e.target.value;
   if(v.startsWith('h:')){healthFilter=v.slice(2);placeKind='none'}else{healthFilter='';placeKind=v||'none'}
   setState();syncPoints();syncHealth();renderLegend()}},
  h('option',{value:''},t('Ko‘rsatilmaydi','Не показывать','None')),
  h('option',{value:'school'},t('Maktablar','Школы','Schools')),
  h('option',{value:'kg'},t('Bog‘chalar (OpenStreetMap)','Детские сады (OpenStreetMap)','Kindergartens (OpenStreetMap)')),
  h('optgroup',{label:t('Tibbiyot muassasalari','Медицинские учреждения','Health facilities')},Object.entries(healthTypes).map(([k,l])=>h('option',{value:'h:'+k},pick(l)))));
 select.value=cur;
 return h('div',{class:'om-places'},h('label',{for:'atlasPlaces',class:'om-field-label'},t('Maktab, bog‘cha yoki tibbiyot muassasalarini ko‘rsatish','Показать школы, детсады или медучреждения','Show schools, kindergartens or health facilities')),select,h('small',{id:'healthStatus','aria-live':'polite'}));
}
async function syncHealth(){
 const ticket=++healthRequest;
 if(healthMarkers){healthMarkers.remove();healthMarkers=null;healthShown=[]}
 const status=document.getElementById('healthStatus');
 if(!status)return;
 status.textContent='';
 if(!healthFilter)return;
 try{
  if(!healthData)healthData=get('/ochiq-mahalla/assets/health-points.json');
  const data=await healthData;
  if(ticket!==healthRequest)return;
  const rows=data.filter(row=>healthFilter==='all'||row[2]===healthFilter||row[6]===healthFilter);
  const color=type=>type==='hospital'?'#B42318':'#1B64BE';
  healthShown=rows.map(([lat,lon,type,name])=>[lat,lon,shortName(name||pick(healthTypes[type])),color(type)]);
  healthMarkers=pointWindow(rows,([lat,lon,type,name,speciality,key],renderer)=>
   OMGlyph.marker([lat,lon],{renderer,glyph:'health',dot:5,fillColor:color(type),bubblingMouseEvents:false})
    .bindPopup(()=>{
   const osmType={n:'node',w:'way',r:'relation'}[key[0]];
   return h('div',null,h('strong',null,name||pick(healthTypes[type])),h('div',null,pick(healthTypes[type])),
    speciality?h('div',null,speciality.replace(/_/g,' ')):null,
    h('a',{href:'https://www.openstreetmap.org/'+osmType+'/'+key.slice(1),target:'_blank',rel:'noopener'},'OpenStreetMap'));
    }).bindTooltip(()=>ptTip((name||pick(healthTypes[type]))+'\n'+pick(healthTypes[type])+(speciality?' · '+speciality.replace(/_/g,' '):'')),{direction:'top',offset:[0,-4]}));
  status.textContent=' · '+num(rows.length,0)+' · © OpenStreetMap contributors';
  syncLabels();
 }catch(err){
  healthData=null;
  if(ticket===healthRequest)status.textContent=t('Muassasalarni yuklab bo‘lmadi','Ошибка загрузки','Could not load facilities');
 }
}

// "Find my mahalla by location": the browser asks the visitor for permission; coordinates stay in the browser
// (matched against the mahalla shapes already loaded here) and are never sent to the server or written into links.
let geoMsg='',geoLayer=null,geoHere=null,geoAcc=0,geoPt=null;
function geoText(code){return code===1?t('Joylashuvga ruxsat berilmadi. Brauzer sozlamalarida bu sayt uchun joylashuvni yoqishingiz yoki mahallani nomi bo‘yicha qidirishingiz mumkin.','Доступ к местоположению не разрешён. Его можно включить для этого сайта в настройках браузера или найти махаллю по названию.','Location access was not allowed. You can turn it on for this site in your browser settings, or search for the mahalla by name.')
 :code===3?t('Joylashuvni aniqlash juda uzoq davom etdi. Qayta urinib ko‘ring yoki nomi bo‘yicha qidiring.','Определение местоположения заняло слишком много времени. Попробуйте ещё раз или найдите махаллю по названию.','Finding your location took too long. Try again, or search by name.')
 :t('Joylashuvni aniqlab bo‘lmadi. Nomi bo‘yicha qidirib ko‘ring.','Не удалось определить местоположение. Попробуйте найти махаллю по названию.','Your location could not be found. Try searching by name.')}
function setGeoMsg(m){geoMsg=m;const el=document.getElementById('geoStatus');if(el)el.textContent=m}
function showGeo(lat,lon,acc){geoPt=[lat,lon];
 const ll=L.latLng(lat,lon);if(geoLayer)geoLayer.remove();
 geoLayer=L.layerGroup([L.circle(ll,{radius:Math.max(acc||0,15),color:'#1C2526',weight:1,dashArray:'3 3',fillColor:'#1C2526',fillOpacity:.06,interactive:false}),
  L.circleMarker(ll,{radius:6,color:'#fff',weight:2.5,fillColor:'#1C2526',fillOpacity:1,interactive:false})]).addTo(map);
 const i=hit(ll),a=Math.round(acc||0);
 if(i==null){map.setView(ll,Math.max(map.getZoom(),12),{animate:false});setGeoMsg(t('Siz turgan joyda xaritadagi mahalla topilmadi: joy O‘zbekistondan tashqarida yoki mahallalar chegarasi orasida bo‘lishi mumkin.','В этой точке махалля на карте не найдена: место может быть за пределами Узбекистана или между границами махаллей.','No mapped mahalla at this point: you may be outside Uzbekistan or between mahalla boundaries.'));return}
 if(level!=='mahalla'){level='mahalla';groupCache.clear();renderPanel();refresh()}
 geoHere=i;geoAcc=a;select(i,false,true);map.setView(ll,Math.max(map.getZoom(),15),{animate:false});
 setGeoMsg(t(`Siz ${V.name[i]} mahallasidasiz (taxminan; aniqlik ±${a} m).`,`Вы в махалле ${V.name[i]} (примерно; точность ±${a} м).`,`You are in ${V.name[i]} mahalla (approximately; accuracy ±${a} m).`)+(a>300?' '+t('Aniqlik past — qo‘shni mahallalarni ham tekshiring.','Точность низкая — проверьте и соседние махалли.','Accuracy is low; check the neighbouring mahallas too.'):' '+t('Chegaralar taxminiy.','Границы приблизительные.','Boundaries are approximate.')))}
let locating=false;
function locateMe(){
 if(locating)return;
 if(!navigator.geolocation){setGeoMsg(t('Brauzeringiz joylashuvni aniqlay olmaydi.','Ваш браузер не умеет определять местоположение.','Your browser cannot determine location.'));return}
 setGeoMsg(t('Joylashuv aniqlanmoqda… Brauzer ruxsat so‘rasa, “Ruxsat berish”ni bosing.','Определяем местоположение… Если браузер спросит разрешение, нажмите «Разрешить».','Finding your location… If the browser asks, choose “Allow”.'));
 locating=true;
 navigator.geolocation.getCurrentPosition(p=>{locating=false;showGeo(p.coords.latitude,p.coords.longitude,p.coords.accuracy)},e=>{locating=false;setGeoMsg(geoText(e.code))},{enableHighAccuracy:true,timeout:20000,maximumAge:60000})}
function renderPanel(){
 const list=h('div',{class:'om-layers'});
 const row=l=>h('label',{class:'om-layer'+(l===layer?' is-active':'')},h('input',{type:'radio',name:'layer',value:l.id,checked:l===layer,onchange:()=>chooseLayer(l)}),
    h('span',{class:'om-layer-name'},pick(l.label),l.years?h('span',{class:'om-years',title:t('Yillik qator','Годовой ряд','Annual series')},'⏱'):null),h('span',{class:'om-layer-end'},badge(l.kind),info(l.glossary||l.id,pick(l.label))));
 const core=CORE.map(id=>layers.find(l=>l.id===id)).filter(Boolean);
 if(!showAll&&!core.includes(layer))showAll=true;
 const toggle=h('button',{type:'button',class:'om-btn om-layers-toggle','aria-expanded':String(showAll),onclick:()=>{showAll=!showAll;renderPanel()}},
  showAll?t('Faqat asosiy qatlamlar','Только основные слои','Main layers only'):t(`Barcha qatlamlar (${layers.length}) →`,`Все слои (${layers.length}) →`,`All layers (${layers.length}) →`));
 if(!showAll)list.append(h('div',{class:'om-layer-group om-core'},core.map(row)));
 else for(const [g,lab] of GROUPS){const items=layers.filter(l=>l.group===g);if(!items.length)continue;
  const open=items.includes(layer);
  list.append(h('details',{class:'om-layer-group',open},h('summary',null,pick(lab),h('span',{class:'om-count'},items.length)),
   items.map(row)))}
 const levels=[['mahalla',['Mahalla','Махалля','Mahalla']],['tuman',['Tuman','Район','District']],['hudud',['Hudud','Регион','Region']]];
 const group=(id,title,...kids)=>h('section',{class:'om-pgroup','aria-labelledby':id},h('h2',{class:'om-pgroup-h',id},title),...kids);
 els.panel.replaceChildren(
  group('pgFind',t('Joyni topish','Найти место','Find a place'),
   h('div',{class:'om-search'},h('label',{class:'om-field-label',for:'omSearch'},t('Mahalla yoki tuman nomi','Название махалли или района','Mahalla or district name')),
    h('input',{id:'omSearch',type:'search',autocomplete:'off',placeholder:t('Masalan: Navbahor','Например: Навбахор','e.g. Navbahor'),oninput:e=>search(e.target.value),onkeydown:e=>{if(e.key==='Enter'){const f=els.results.querySelector('button');f&&f.click()}}}),
    els.results=h('div',{class:'om-results',role:'listbox','aria-label':t('Natijalar','Результаты','Results')})),
   h('button',{type:'button',class:'om-btn om-geo-btn',onclick:locateMe},t('Joylashuvim bo‘yicha topish','Найти по моему местоположению','Find by my location')),
   h('p',{class:'om-geo-note'},t('Joylashuvingiz faqat brauzeringizda ishlatiladi, serverga yuborilmaydi va saqlanmaydi.','Ваше местоположение используется только в браузере: оно не отправляется на сервер и не сохраняется.','Your location is used only in your browser: it is not sent to the server or stored.')),
   h('p',{id:'geoStatus',class:'om-geo-status',role:'status','aria-live':'polite'},geoMsg)),
  group('pgColour',t('Xaritani bo‘yash','Раскраска карты','Colour the map'),
   h('p',{class:'om-field-label',id:'pgLevel'},t('Qaysi darajada','По какому уровню','By which level')),
   h('div',{class:'om-seg',role:'group','aria-labelledby':'pgLevel'},levels.map(([k,lab])=>h('button',{type:'button','aria-pressed':String(level===k),onclick:()=>{level=k;groupCache.clear();outline(level==='mahalla'?selected:null);renderPanel();refresh()}},pick(lab)))),
   h('details',{class:'om-compact layer-picker',open:!!els.panel.querySelector('.layer-picker[open]')},
   h('summary',null,pick(layer.label)),
   h('p',{class:'om-panel-note'},showAll?t(`Barcha ${layers.length} ta qatlam; rang bitta ko‘rsatkichni ifodalaydi`,`Все ${layers.length} слоёв; цвет показывает один показатель`,`All ${layers.length} layers; colour shows one indicator`):t('Asosiy qatlamlar; rang bitta ko‘rsatkichni ifodalaydi','Основные слои; цвет показывает один показатель','Main layers; colour shows one indicator')),
   list,toggle)),
  group('pgPlaces',t('Xaritadagi joylar','Места на карте','Places on the map'),placesControl()));
 syncHealth();
}
let searchNames;
function search(q){
 q=q.trim().toLocaleLowerCase();els.results.replaceChildren();if(q.length<2)return;
 const norm=x=>window.UZS?UZS.fold(x):x.toLocaleLowerCase().replace(/[ʻʼ‘’'`]/g,'');const nq=norm(q);const hits=[];
 searchNames??=V.name.map(norm);
 if(window.KAA)for(const [code,d] of Object.entries(M.districts)){
  if(!code.startsWith('1735')||![d[0],KAA.display(d[0])].some(n=>norm(n.split(' ')[0])===nq))continue;
  const i=V.dist.indexOf(code);if(i>=0)code==='1735401'?hits.unshift(~i):hits.push(~i)
 }
 for(let i=0;i<V.ids.length&&hits.length<8;i++)if(searchNames[i].includes(nq))hits.push(i);
 if(hits.length<8)for(const [code,d] of Object.entries(M.districts))if(UZS.place(d[0]).includes(nq)&&hits.length<8){const i=V.dist.indexOf(code);if(i>=0&&!hits.includes(~i))hits.push(~i)}
 els.results.replaceChildren(...hits.map(x=>{const i=x<0?~x:x,isD=x<0;
  return h('button',{type:'button',role:'option',onclick:()=>{els.results.replaceChildren();if(isD)zoomTo(sameGroupBy('tuman',i));else select(i,true)}},
   h('strong',null,isD?M.districts[V.dist[i]][0]:V.name[i]),h('span',null,isD?M.regions[M.districts[V.dist[i]][1]]:M.districts[V.dist[i]][0]))}));
 if(!hits.length)els.results.append(h('p',{class:'om-muted'},t('Topilmadi','Не найдено','No matches')));
}
function sameGroupBy(lv,i){const keep=level;level=lv;const a=sameGroup(i);level=keep;return a}
function boundsOf(ids){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const i of ids){x0=Math.min(x0,bbox[i*4]);y0=Math.min(y0,bbox[i*4+1]);x1=Math.max(x1,bbox[i*4+2]);y1=Math.max(y1,bbox[i*4+3])}
 return L.latLngBounds(map.unproject([x0,y1],0),map.unproject([x1,y0],0))}
const isPhone=()=>matchMedia('(max-width:760px)').matches;
function zoomTo(ids,maxZoom,instant=false){instant=instant||isPhone();const ph=isPhone()&&els.detail&&!els.detail.hidden?Math.min(els.detail.offsetHeight,innerHeight*.5):0;
 map[instant?'fitBounds':'flyToBounds'](boundsOf(ids),{paddingTopLeft:[40,ph?70:40],paddingBottomRight:[40,ph?ph+24:40],maxZoom:maxZoom||14,duration:.6,animate:!instant})}
let exact=null;
function outline(i){if(exact){exact.remove();exact=null}if(i==null)return;const code=V.dist[i],id=V.ids[i];
 get('/ochiq-mahalla/assets/boundaries/lo/'+encodeURIComponent(code.replaceAll('+','_'))+'.json').then(fc=>{if(selected!==i)return;const f=fc.features.find(x=>String(x.properties.id)===id);if(!f)return;
  exact=L.layerGroup([L.geoJSON(f,{interactive:false,style:{color:'#fff',weight:6.5,opacity:.95,fill:false}}),L.geoJSON(f,{interactive:false,style:{color:'#A3213D',weight:3.2,fill:false}})]).addTo(map);
  get('/ochiq-mahalla/assets/boundaries/u/'+encodeURIComponent(code.replaceAll('+','_'))+'.json').then(u=>{if(selected!==i||!exact)return;const g=u.features.find(x=>x.properties.id===id||x.properties.from.includes(id));if(g)exact.addLayer(L.geoJSON(g,{interactive:false,style:{color:'#1C2526',weight:2,dashArray:'6 5',fill:false}}))}).catch(()=>{});choro.draw()}).catch(()=>{})}
function select(i,fly,skipCamera=false){
 const changed=selected!==i;
 if(!changed&&!sheetMin&&!fly&&!skipCamera)return;
 selected=i;sheetMin=isPhone()&&i!=null;
 if(changed){chrome();outline(level==='mahalla'?i:null);choro.draw()}
 renderDetail();
 if(!skipCamera&&i!=null&&fly)zoomTo([i],14,isPhone());
 if(changed){setState(true);if(Q.get('view')==='citizen'){if(ptLayer)ptLayer.refreshSelection();else syncPoints();if(healthMarkers)healthMarkers.refreshSelection();else syncHealth()}}
}
// Phones: the profile is a sheet over the lower map, so pan until the chosen place sits above it.
function keepVisible(i){const ph=els.detail.hidden?0:Math.min(els.detail.offsetHeight,innerHeight*.5);map.panInside(boundsOf([i]).getCenter(),{paddingTopLeft:[24,70],paddingBottomRight:[24,ph+24],animate:false})}
function setSheet(min){sheetMin=min;els.detail.classList.toggle('is-min',min);const b=els.detail.querySelector('.om-sheet-btn');if(b){b.textContent=min?t('Ma’lumotni ochish','Показать данные','Show the profile'):t('Xaritaga qaytish','Вернуться к карте','Back to the map');b.setAttribute('aria-expanded',String(!min))}
 if(!min&&selected!=null)setTimeout(()=>keepVisible(selected),60)}
let sheetMin=false;

let pending=0;
async function chooseLayer(l){if(l.group==='health'&&!healthFilter){healthFilter='all';placeKind='none'}else if(l.points&&!healthFilter&&placeKind==='none'){placeKind=null}const ticket=++pending;if(!l.ready&&l.load){els.legend.classList.add('is-loading');try{await ensure(l)}catch(err){console.error(err);els.legend.classList.remove('is-loading');return}els.legend.classList.remove('is-loading');if(ticket!==pending)return}
 if((l.official||l.group==='district')&&level==='mahalla'){level='tuman';groupCache.clear();outline(null)}
 const panelPicker=els.panel.querySelector('.layer-picker');if(panelPicker)panelPicker.open=false;
 layer=l;if(l.years){year=Math.min(year??l.years.length,l.years.length)-1;const cur=l.years.indexOf(l.proj===OY?OY:2025);if(l.id==='green_periods')year=1;else if(cur>=0)year=cur}else year=null;if(!l.years)mode='value';stop(true);renderPanel();refresh();els.panel.querySelector('.layer-picker>summary')?.focus({preventScroll:true})}

let legendExpanded=false;
function renderLegend(){
 const lay=layer,cols=lay.colors,u=unitFor(lay),isChange=mode==='change'&&lay.years;
 const lab=(j)=>{const a=breaks[j-1],b=breaks[j];if(lay.fixedBreaks&&!isChange&&lay.flag!=null)return j===0?t('yo‘q','нет','none'):j===cols.length-1?'≥'+fmt(a,u):fmt(a,u)+'–'+fmt(b,u);
  if(j===0)return '<'+fmt(b,u,true);if(j===cols.length-1)return '≥'+fmt(a,u,true);return fmt(a,u,true)+' – '+fmt(b,u,true)};
 const sw=lay.binary&&!isChange&&(lay.localScreen?level==='mahalla':level!=='hudud')?[[cols[0],pick(lay.binary[0])],[cols.at(-1),pick(lay.binary[1])]].map(([c,l])=>h('li',null,h('span',{class:'om-sw',style:'background:'+c}),l)):cols.map((c,j)=>h('li',null,h('span',{class:'om-sw',style:'background:'+c}),lab(j)));
 const head=h('div',{class:'om-legend-head'},h('strong',null,pick(lay.label)+(isChange?' — '+t('o‘zgarish','изменение','change'):''),info(lay.glossary||lay.id,pick(lay.label))),h('span',null,yearLabel()+' · '+[t('mahalla','махалля','mahalla'),t('tuman','район','district'),t('hudud','регион','region')][['mahalla','tuman','hudud'].indexOf(level)]+(level!=='mahalla'?' ('+(lay.official?t('SIAT qiymati','значение SIAT','SIAT value'):lay.agg==='sum'?t('jami','сумма','total'):lay.agg==='ratio'?t('jami/maydon','сумма/площадь','total/area'):lay.agg==='first'?t('tuman qiymati','значение района','district value'):lay.agg==='mean'?(lay.flag!=null?t('ulush','доля','share'):t('o‘rtacha','среднее','mean')):t('mediana','медиана','median'))+')':'')));
 const parts=[head,h('ul',{class:'om-swatches'},sw,h('li',null,h('span',{class:'om-sw om-sw-na'}),t('ma’lumot yo‘q','нет данных','no data')))];
 if(lay.years){
  const yrs=lay.years,proj=lay.proj&&yrs[year]>lay.proj;
  parts.push(h('div',{class:'om-time'},
   h('button',{type:'button',class:'om-play','aria-label':playing?t('To‘xtatish','Стоп','Pause'):t('Ijro etish','Воспроизвести','Play'),onclick:()=>playing?stop():play()},playing?'❚❚':'▶'),
   h('div',{class:'om-slider'},h('input',{type:'range',min:String(mode==='change'?1:0),max:String(yrs.length-1),value:String(year),'aria-label':t('Yil','Год','Year'),'aria-valuetext':String(yrs[year]),oninput:e=>{year=+e.target.value;refresh()}}),
    h('div',{class:'om-ticks'},yrs.map((y,j)=>(yrs.length<8||j%5===0||j===yrs.length-1)?h('span',{style:`left:${100*j/(yrs.length-1)}%`,class:lay.proj&&y>lay.proj?'is-proj':''},String(y)):null))),
   h('div',{class:'om-mode',role:'group'},['value','change'].map(m=>h('button',{type:'button','aria-pressed':String(mode===m),onclick:()=>{mode=m;if(m==='change'&&year===0)year=yrs.length-1;refresh()}},m==='value'?t('Qiymat','Значение','Value'):t(`${yrs[0]}-yildan o‘zgarish`,`Изменение с ${yrs[0]}`,`Change since ${yrs[0]}`))))));
  if(proj)parts.push(h('p',{class:'om-proj'},t('2027–2035: prognoz, kuzatuv natijasi emas','2027–2035: прогноз, не наблюдение','2027–2035: projection, not observation')));
 }
 if(healthFilter)parts.push(h('p',{class:'om-legend-pts'},OMGlyph.icon('health','#1B64BE'),t(' poliklinika, oilaviy tibbiyot, klinika  ',' поликлиника, семейная медицина, клиника  ',' polyclinic, family medicine, clinic  '),OMGlyph.icon('health','#B42318'),t(' kasalxona',' больница',' hospital')));
 if(ptsKind()==='school')parts.push(h('p',{class:'om-legend-pts'},OMGlyph.icon('school','#C62828'),OMGlyph.icon('school','#7F1D1D'),t(' Maktablar (Giga, 10 438 ta davlat maktabi; to‘q qizil — ixtisoslashtirilgan maktablar va internatlar). Belgilar yaqinlashtirilganda ko‘rinadi.',' Школы (Giga, 10 438 государственных школ; тёмно-красные — специализированные и интернаты). Значки видны при приближении.',' Schools (Giga, 10,438 public schools; dark red: specialised and boarding). Symbols appear when you zoom in.')));
 if(ptsKind()==='kg')parts.push(h('p',{class:'om-legend-pts'},OMGlyph.icon('kg','#6a4ce2'),t(' Bog‘chalar (OpenStreetMap: 2 223 ta, mamlakatda esa ~37 ming — xarita to‘liq emas)',' Детские сады (OpenStreetMap: 2 223, в стране ~37 тыс. — карта неполная)',' Kindergartens (OpenStreetMap: 2,223 of ~37,000 nationwide — map incomplete)'),info('kg_points',t('Xaritadagi bog‘chalar','Детские сады на карте','Mapped kindergartens'))));
 if(lay.official)parts.push(h('p',{class:'om-proj'},level==='mahalla'?[t('Tashqi savdo faqat tuman, shahar va hudud darajasida e’lon qilinadi — mahallalar bo‘yicha qiymat yo‘q. ','Внешняя торговля публикуется только по районам, городам и регионам — значений по махаллям нет. ','Foreign trade is published only for districts, cities and regions; there are no mahalla values. '),h('button',{type:'button',class:'om-linkbtn',onclick:()=>{level='tuman';groupCache.clear();outline(null);renderPanel();refresh()}},t('Tuman/shahar ko‘rinishiga o‘tish','Перейти к районам/городам','Switch to districts/cities'))]:t(level==='hudud'?'Hududlar: SIAT rasmiy hudud qiymati (tumanlar yig‘indisi emas). ':'Tumanlar va shaharlar: har biri o‘z SIAT qiymati bilan; Namangan shahri va tumani bitta poligonda — yig‘indisi. ',level==='hudud'?'Регионы: официальное значение SIAT по региону (не сумма районов). ':'Районы и города: каждый со своим значением SIAT; Наманган (город и район) в одном полигоне — сумма. ',level==='hudud'?'Regions: SIAT’s official regional value (not a sum of districts). ':'Districts and cities: each with its own SIAT value; Namangan city and district share one polygon, shown as their sum. ')+t('Yillik qiymat; manba har chorakda tekshiriladi.','Годовое значение; источник проверяется ежеквартально.','Annual values; the source is checked quarterly.')));
 if(lay.group==='district'&&!lay.official&&level==='mahalla')parts.push(h('p',{class:'om-proj'},t('Tuman ko‘rsatkichi: tumandagi barcha mahallalar bir xil qiymatda. Mahallalarni shu bo‘yicha solishtirmang.','Показатель района: у всех махаллей района одно значение. Не сравнивайте по нему махалли.','District statistic: every mahalla in the district has the same value. Do not compare mahallas on it.')));
 if(lay.id==='air_pm25')parts.push(h('p',{class:'om-proj'},t('JSST me’yori: yillik o‘rtacha 5 mkg/m³ dan oshmasligi kerak; oraliq chegaralar — 35, 25, 15 va 10 mkg/m³. O‘zbekistonda tabiiy chang ham katta ulush qo‘shadi.','Норма ВОЗ: среднегодовое не выше 5 мкг/м³; промежуточные цели — 35, 25, 15 и 10 мкг/м³. В Узбекистане значительную долю даёт и природная пыль.','WHO guideline: annual mean no higher than 5 µg/m³; interim targets 35, 25, 15 and 10. In Uzbekistan natural dust is a large share.')));
 if(lay.svc)parts.push(h('p',{class:'om-proj'},t('Kulrang: baho yo‘q yoki yo‘l aholining 80 foizidan kamrog‘i uchun topilgan. 0% — model natijasi, muassasa yo‘qligining isboti emas.','Серый: нет оценки или охват маршрутами ниже 80%. 0% — модельный результат, а не доказательство отсутствия учреждения.','Grey: no estimate, or routing coverage below 80%. 0% is a modelled result, not proof that no facility exists.')));
 if(coverLayer(lay)&&level!=='mahalla')parts.push(h('p',null,t('Faqat 20 m namunalar medianasi','Медиана выборки 20 м','Median of 20 m samples only')));
 if(lay.id.startsWith('ghsl_built'))parts.push(h('p',null,t('2025 · model prognozi','2025 · модельный прогноз','2025 · model projection')));
 if(Q.get('view')==='citizen'&&selected!=null&&(healthFilter||ptsKind())){const u=new URL(location.href);const all=Q.get('nearby')==='all';if(all)u.searchParams.delete('nearby');else u.searchParams.set('nearby','all');parts.push(h('a',{href:u.pathname+u.search},all?t('Faqat yaqin muassasalar','Только ближайшие учреждения','Nearby facilities only'):t('Barcha muassasalarni ko‘rsatish','Показать все учреждения','Show all facilities')))}
 parts.push(h('p',{class:'om-legend-src'},badge(lay.kind),' ',Array.isArray(lay.source)?pick(lay.source):lay.source||''));
 const toggle=h('button',{type:'button',class:'om-legend-toggle','aria-expanded':String(legendExpanded),'aria-controls':'omLegendContent',onclick:()=>{legendExpanded=!legendExpanded;els.legend.classList.toggle('is-expanded',legendExpanded);toggle.setAttribute('aria-expanded',String(legendExpanded));toggle.textContent=legendExpanded?t('Shartli belgilarni yopish','Свернуть легенду','Hide legend'):t('Shartli belgilar','Легенда','Legend');}},legendExpanded?t('Shartli belgilarni yopish','Свернуть легенду','Hide legend'):t('Shartli belgilar','Легенда','Legend'));
 const content=h('div',{class:'om-legend-content',id:'omLegendContent'},...parts);
 els.legend.classList.toggle('is-expanded',legendExpanded);
 els.legend.replaceChildren(toggle,content);
}
let playTimer=null;
function play(){const lay=layer;if(!lay.years)return;playing=true;if(year>=lay.years.length-1)year=mode==='change'?1:0;renderLegend();
 playTimer=setInterval(()=>{if(year>=lay.years.length-1){stop();return}year++;refresh()},900)}
function stop(quiet){playing=null;clearInterval(playTimer);if(!quiet&&layer&&layer.colors)renderLegend()}

function percentile(i){const vals=uniqueByGroup(shown);const v=shown[i];if(v==null)return null;let below=0;for(const x of vals)if(x<v)below++;return Math.round(100*below/vals.length)}
function spark(lay,i){
 if(!lay.years)return null;const keep=mode;mode='value';const pts=lay.years.map((y,yi)=>aggregate(lay,yi)[i]);mode=keep;
 const ok=pts.filter(v=>v!=null);if(ok.length<2)return null;const lo=Math.min(...ok),hi=Math.max(...ok),W=260,H=70,P=6;
 const X=j=>P+(W-2*P)*j/(pts.length-1),Y=v=>H-P-(H-2*P)*(hi===lo?.5:(v-lo)/(hi-lo));
 const seg=(a,b)=>pts.slice(a,b+1).map((v,k)=>v==null?null:`${X(a+k).toFixed(1)},${Y(v).toFixed(1)}`).filter(Boolean).join(' ');
 const pj=lay.proj?lay.years.indexOf(lay.proj):-1;
 return h('figure',{class:'om-spark'},s('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':pick(lay.label)},
   s('polyline',{points:seg(0,pj>=0?pj:pts.length-1),fill:'none',stroke:'#1b64be','stroke-width':'2','stroke-linejoin':'round'}),
   pj>=0?s('polyline',{points:seg(pj,pts.length-1),fill:'none',stroke:'#6a4ce2','stroke-width':'2','stroke-dasharray':'4 3'}):'',
   s('circle',{cx:X(year),cy:pts[year]==null?-10:Y(pts[year]),r:'4',fill:'#0b1f19',stroke:'#fff','stroke-width':'2'})),
  h('figcaption',null,h('span',null,lay.years[0]+': '+fmt(pts[0],lay.unit,true)+' → '+lay.years.at(-1)+': '+fmt(pts.at(-1),lay.unit,true)),
   pj>=0?h('span',{class:'om-spark-key'},h('i',{class:'is-obs'}),t('kuzatilgan','наблюдение','observed'),h('i',{class:'is-proj'}),t('prognoz','прогноз','projection')):null));
}
const DETAIL={};
let MERGED=null;fetch('/ochiq-mahalla/assets/atlas/mergers.json').then(r=>r.json()).then(o=>{MERGED=o;if(selected!=null)queueDetail()}).catch(()=>{});
let OVERLAP=null;fetch('/ochiq-mahalla/assets/atlas/overlaps.json').then(r=>r.json()).then(o=>{OVERLAP=o;if(selected!=null)queueDetail()}).catch(()=>{});
// What a district- or region-level value is: a total, a median across its mahallas, etc.
function aggPhrase(lay,i){const place=groupName(i),T=level==='tuman';
 if(lay.official)return T?t('Tuman/shahar bo‘yicha SIAT qiymati','Значение SIAT по району/городу','SIAT value for the district/city'):t('Hudud bo‘yicha SIAT qiymati','Значение SIAT по региону','SIAT value for the region');
 if(lay.agg==='sum')return T?t('Tuman jami','Итог по району','District total'):t('Hudud jami','Итог по региону','Region total');
 if(lay.agg==='ratio')return T?t('Butun tuman bo‘yicha','По району','District as a whole'):t('Butun hudud bo‘yicha','По региону','Region as a whole');
 if(lay.agg==='first')return t('Tuman bo‘yicha ko‘rsatkich','Показатель уровня района','District-level indicator');
 if(lay.agg==='mean'&&lay.flag!=null)return t(`${place}: mahallalar ulushi`,`Доля махаллей: ${place}`,`Share of mahallas in ${place}`);
 if(lay.agg==='mean')return t(`${place}: mahallalar o‘rtachasi`,`Среднее по махаллям: ${place}`,`Mean across mahallas in ${place}`);
 return t(`${place}: mahallalar medianasi`,`Медиана по махаллям: ${place}`,`Median across mahallas in ${place}`);}
function mahallaValue(lay,i){const keep=level;level='mahalla';const v=displayed(lay,year??0)[i];level=keep;return v}
function seriesAt(id,i){const l=layers.find(x=>x.id===id);if(!l)return null;if(!l.ready){ensure(l).then(queueDetail).catch(()=>{});return undefined}if(!l.series)return null;const k=l.years.indexOf(OY);return k<0?null:l.series[k][i]}
function densityOf(i){return seriesAt('wp_density',i)}
const detailPending=new Set();let detailFrame=0;
function queueDetail(){if(isPhone()&&Q.get('view')==='citizen'&&level==='mahalla')return;if(!detailFrame)detailFrame=requestAnimationFrame(()=>{detailFrame=0;if(els?.detail&&selected!=null)renderDetail()})}
function renderDetail(){
 const d=els.detail;
 if(selected==null){d.replaceChildren(h('div',{class:'om-detail-empty'},h('h2',null,t('Mahallani tanlang','Выберите махаллю','Select a mahalla')),
   h('p',null,t('Xaritadan mahallani tanlang yoki qidiruvdan foydalaning. Rang chap paneldagi tanlangan ko‘rsatkich qiymatini bildiradi.','Выберите махаллю на карте или воспользуйтесь поиском. Цветом обозначено значение показателя, выбранного на левой панели.','Select a mahalla on the map or use the search panel. Shading represents the indicator selected in the left panel.')),
   h('p',{class:'om-note'},t('Bu tadqiqot loyihasi: model va sun’iy yo‘ldosh asosidagi baholar mahallalar bo‘yicha rasmiy statistika o‘rnini bosmaydi.','Исследовательский проект: модельные и спутниковые оценки не заменяют официальную статистику махаллей.','Research project: modelled and satellite-derived estimates do not substitute for official mahalla statistics.'))));d.hidden=false;return}
 if(isPhone()&&Q.get('view')==='citizen'&&level==='mahalla'){
 const i=selected,id=V.ids[i],q=new URLSearchParams({lang,view:'citizen'});
 d.replaceChildren(h('div',{class:'om-mobile-selection'},h('div',null,h('h2',{id:'detailName'},V.name[i]),h('small',null,subName(i))),h('button',{type:'button',class:'om-close','aria-label':t('Yopish','Закрыть','Close'),onclick:()=>select(null)},'×'),h('a',{class:'om-btn om-btn-primary',href:'/ochiq-mahalla/mahalla/'+id+'?'+q},t('Mahallani ochish','Открыть махаллю','Open mahalla'))));
 d.hidden=false;d.classList.add('is-min');d.setAttribute('aria-labelledby','detailName');return;
 }
 const i=selected,lay=layer,v=shown[i],p=percentile(i),id=V.ids[i];
 const ind=k=>{const col=DETAIL[k];if(!col){if(!detailPending.has(k)){detailPending.add(k);file('ind_'+k).then(c=>{DETAIL[k]=c;queueDetail()}).catch(()=>{}).finally(()=>detailPending.delete(k))}return undefined}return col[i]};
 const sig=[0,1,2,3,4].filter(b=>V.flags[i]&(1<<b)).length;
 const kp=(lab,val)=>h('div',{class:'om-mini'},h('span',null,lab),val==='—'?h('strong',{class:'om-na'},t('ma’lumot yo‘q','нет данных','no data')):h('strong',null,val));
 d.replaceChildren(
  h('button',{type:'button',class:'om-close','aria-label':t('Yopish','Закрыть','Close'),onclick:()=>select(null)},'×'),
  h('nav',{class:'om-path','aria-label':t('Joylashuv','Расположение','Location')},h('ol',null,
   h('li',null,h('a',{href:'/hudud/'+regionOf(i)+'?lang='+lang},M.regions[regionOf(i)])),
   level!=='hudud'?h('li',null,h('a',{href:'/tuman/'+V.dist[i]+'?lang='+lang},M.districts[V.dist[i]][0])):null,
   level==='mahalla'?h('li',{'aria-current':'page'},V.name[i]):null)),
  selected===geoHere&&level==='mahalla'?h('p',{class:'om-geo-here'},t(`Siz shu mahalladasiz (joylashuvingiz bo‘yicha, ±${geoAcc} m)`,`Вы находитесь в этой махалле (по местоположению, ±${geoAcc} м)`,`You are in this mahalla (from your location, ±${geoAcc} m)`)):null,
  h('h2',{id:'detailName'},level==='mahalla'?V.name[i]:groupName(i)),
  h('p',{class:'om-detail-sub'},level==='mahalla'?t('Mahalla','Махалля','Mahalla')+' · ID '+id:level==='tuman'?t('Tuman yoki shahar','Район или город','District or city'):t('Hudud','Регион','Region')),
  h('button',{type:'button',class:'om-sheet-btn','aria-controls':'atlasDetail','aria-expanded':String(!sheetMin),onclick:()=>setSheet(!sheetMin)},sheetMin?t('Ma’lumotni ochish','Показать данные','Show the profile'):t('Xaritaga qaytish','Вернуться к карте','Back to the map')),
  lay.svc&&lay.st&&level==='mahalla'&&(lay.st[i]!==2||v===0)?h('p',{class:'om-overlap'},lay.st[i]===1?t('Natija ko‘rsatilmaydi: yo‘l aholining 80 foizidan kamrog‘i uchun hisoblandi.','Результат не показан: маршруты рассчитаны менее чем для 80% жителей.','Result not shown: routes could be calculated for less than 80% of residents.'):lay.st[i]===0?t('Baho yo‘q: yo‘lni hisoblab bo‘lmadi.','Оценки нет: маршруты рассчитать не удалось.','No estimate: routes could not be calculated.'):t('0% — model natijasi; bu muassasa yo‘q degani emas (xarita to‘liq emas).','0% — модельный результат; не означает отсутствия учреждения (карта неполная).','0% is a modelled result; it does not mean there is no facility (the map is incomplete).')):'',
  h('div',{class:'om-detail-value'},h('span',null,(level!=='mahalla'?aggPhrase(lay,i)+' · ':'')+pick(lay.label),info(lay.glossary||lay.id,pick(lay.label))),
   h('div',{class:'om-detail-num'},v==null?h('strong',{class:'om-na'},t('Ma’lumot yo‘q','Нет данных','No data')):h('strong',null,valueText(v,lay)),h('em',{class:'om-detail-year'},yearLabel())),
   p!=null?h('small',null,t(`${level==='mahalla'?'mahallalar':level==='tuman'?'tumanlar':'hududlar'} orasida ${p}-persentil`,`${p}-й процентиль среди ${level==='mahalla'?'махаллей':level==='tuman'?'районов':'регионов'}`,`${ordEn(p)} percentile among ${level==='mahalla'?'mahallas':level==='tuman'?'districts':'regions'}`)):null,
   h('p',{class:'om-detail-src'},badge(lay.kind),' ',Array.isArray(lay.source)?pick(lay.source):lay.source||'')),
  (level!=='mahalla'&&lay.years?null:spark(lay,i))||'',
  level!=='mahalla'?h('div',{class:'om-picked'},h('span',null,t('Tanlangan mahalla','Выбранная махалля','Selected mahalla')),h('strong',null,V.name[i]),
   mode==='value'?h('small',null,pick(lay.label)+': '+valueText(mahallaValue(lay,i),lay)):null,
   h('button',{type:'button',class:'om-linkbtn',onclick:()=>{level='mahalla';groupCache.clear();outline(i);renderPanel();refresh()}},t('Mahallalar bo‘yicha ko‘rish','Показать на уровне махалли','View at mahalla level'))):'',
  h('div',{class:'om-minis'},level!=='mahalla'?h('p',{class:'om-minis-head'},t(`${V.name[i]} mahallasi bo‘yicha`,`По махалле ${V.name[i]}`,`For ${V.name[i]} mahalla`)):null,
   kp(t('Taxminiy aholi, 2026','Оценка населения, 2026','Estimated population, 2026'),fmt(seriesAt('wp_pop',i)??ind('population_2026_conditional'),'people')),
   kp(t('Aholi zichligi, 2026','Плотность, 2026','Density, 2026'),fmt(densityOf(i),'km2')),
   kp(t('O‘simlik qoplami','Растительность','Vegetation cover'),fmt(ind('sentinel_vegetation_fraction'),'fraction')),
   kp(t('Signallar','Сигналы','Signals'),sig+' / 5'),
   lay.group==='kids'?[kp(t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'),fmt(layers.find(x=>x.id==='kg_children').values[i],'people')),
    ]:null),
  MERGED&&MERGED.ids[id]?h('p',{class:'om-overlap om-merged'},t('Qo‘shilgan mahalla: ','Объединена с: ','Merged into: '),MERGED.ids[id][0].join(', '),' ('+MERGED.sources[MERGED.ids[id][1]].date.slice(0,4)+')'):'',
  OVERLAP&&OVERLAP[id]?h('p',{class:'om-overlap'},t('Chegarasi boshqa mahalla bilan ustma-ust: ','Граница перекрывается с: ','Boundary overlaps: '),OVERLAP[id].slice(0,3).map(o=>o[1]+' ('+o[3]+'%)').join(', ')):'',
  level!=='mahalla'?h('div',{class:'om-detail-actions om-detail-profile'},h('a',{class:'om-btn om-btn-primary',href:(level==='tuman'?'/tuman/'+V.dist[i]:'/hudud/'+regionOf(i))+'?lang='+lang},level==='tuman'?t('Tuman profili (rasmiy statistika)','Профиль района (офиц. статистика)','District profile (official statistics)'):t('Hudud profili (rasmiy statistika)','Профиль региона (офиц. статистика)','Region profile (official statistics)'))):'',
  h('div',{class:'om-detail-actions'},h('a',{class:'om-btn'+(level==='mahalla'?' om-btn-primary':''),href:'/ochiq-mahalla/mahalla/'+encodeURIComponent(id)+'?lang='+lang+(Q.get('view')==='citizen'?'&view=citizen':'')},level==='mahalla'?t('To‘liq pasport','Полный паспорт','Full passport'):t('Mahalla pasporti','Паспорт махалли','Mahalla profile')),
   h('a',{class:'om-btn',href:'/muhit?lang='+lang+'&m='+id},t('Yashash muhiti','Среда проживания','Living environment')),
   h('a',{class:'om-btn',href:compareHref(id)},t('Taqqoslash','Сравнить','Compare')),
   h('button',{type:'button',class:'om-btn',onclick:()=>zoomTo([i],15)},t('Yaqinlashtirish','Приблизить','Zoom in'))),
  level==='mahalla'&&window.OMReport?h('p',{class:'om-detail-report'},h('button',{type:'button',class:'om-linkbtn',onclick:e=>OMReport.open({place:V.name[i]+', '+M.districts[V.dist[i]][0],id,returnFocus:e.currentTarget})},t('Chegara, nom yoki raqamda xato bormi? Xabar bering','Ошибка в границе, названии или цифрах? Сообщите','Wrong boundary, name or figure? Tell us'))):null);
 const pth=d.querySelector('.om-path');if(pth)pth.after(airNowBox(i));
 d.hidden=false;d.classList.toggle('is-min',sheetMin);d.setAttribute('aria-labelledby','detailName');
}
// Air now for the chosen place: the visitor's own point when they located themselves inside this mahalla,
// otherwise the centre of the chosen mahalla, district or region (CAMS forecast via /api/air-now, ~45 km),
// next to the annual satellite mean for the mahalla (or the mean of the district's or region's mahallas).
const AIRN={},AIRQ={};let AIRA=null;
function airNowBox(i){
 const box=h('div',{class:'om-airnow',role:'status','aria-live':'polite'}),UG=t('mkg/m³','мкг/м³','µg/m³');
 const ids=level==='mahalla'?[i]:V.ids.map((_,k)=>k).filter(k=>level==='tuman'?V.dist[k]===V.dist[i]:regionOf(k)===regionOf(i));
 const mine=level==='mahalla'&&geoHere===i&&geoPt,c=mine?L.latLng(geoPt[0],geoPt[1]):boundsOf(ids).getCenter();
 const where=mine?t('siz turgan joyda','в вашем месте','where you are'):level==='mahalla'?t('mahallada','в махалле','in this mahalla'):level==='tuman'?t('tuman markazida','в центре района','at the district centre'):t('hudud markazida','в центре региона','at the regional centre');
 const key=c.lat.toFixed(1)+','+c.lng.toFixed(1);
 const paint=()=>{const j=AIRN[key],p=j&&j.places&&j.places[0];
  const ann=AIRA?(ids.length===1?AIRA[ids[0]]:(()=>{const v=ids.map(k=>AIRA[k]).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null})()):null;
  if((!p||p.pm25==null)&&ann==null)return box.replaceChildren();
  box.replaceChildren(h('p',{class:'om-airnow-h'},h('span',{class:'om-air-dot','aria-hidden':'true'}),t('Havo: PM2.5 mayda zarrachalari','Воздух: мелкие частицы PM2.5','Air: fine particles PM2.5')),
   p&&p.pm25!=null?h('p',null,t(`Hozir (${String(j.time).slice(11,16)}) ${where}: `,`Сейчас (${String(j.time).slice(11,16)}) ${where}: `,`Now (${String(j.time).slice(11,16)}) ${where}: `),h('strong',null,Math.round(p.pm25)+' '+UG),
    ' · '+t('Soatlik hududiy prognoz (24 soatlik o‘rtacha emas)','Часовой прогноз по территории (не среднее за сутки)','Regional hourly forecast (not a 24-hour average)')+(j.stale?' '+t('(oxirgi ma’lum qiymat)','(последнее известное значение)','(last known value)'):'')):null,
   ann!=null?h('p',{class:'om-airnow-y'},t(`Yillik o‘rtacha (sun’iy yo‘ldosh, ${ids.length===1?'mahalla':'mahallalar o‘rtachasi'}): `,`Среднегодовое (спутник, ${ids.length===1?'махалля':'среднее махаллей'}): `,`Annual mean (satellite, ${ids.length===1?'mahalla':'mean of mahallas'}): `)+num(ann,1)+' '+UG):null,
   h('small',null,t('Joriy qiymat — CAMS prognozi (~45 km katak), har 30 daqiqada yangilanadi.','Текущее значение — прогноз CAMS (ячейка ~45 км), обновляется каждые 30 минут.','Current value: CAMS forecast (~45 km grid), refreshed every 30 minutes.'),' ',h('a',{href:'#',onclick:e=>{e.preventDefault();const l=layers.find(x=>x.id==='air_pm25');if(l){chooseLayer(l);renderPanel()}}},t('Xaritada ko‘rish','Показать на карте','Show on the map'))))};
 if(!AIRA)file('air_pm25').then(v=>{AIRA=v;if(selected===i)paint()}).catch(()=>{});
 if(AIRN[key]&&Date.now()-AIRN[key]._at<15*60e3)paint();
 else{(AIRQ[key]=AIRQ[key]||fetch(`/api/air-now?lat=${c.lat.toFixed(2)}&lon=${c.lng.toFixed(2)}`).then(r=>r.json()).then(j=>{if(j&&j.places){j._at=Date.now();AIRN[key]=j}}).catch(()=>{}).finally(()=>{delete AIRQ[key]})).then(()=>{if(selected===i)paint()})}
 paint();return box}

function csv(){
 const lay=layer,rows=[['mahalla_id','mahalla','district','region',level!=='mahalla'?'unit':null,pick(lay.label)+' ('+yearLabel()+', '+unitFor(lay)+')'].filter(x=>x!==null)];
 const conv=v=>v==null?'':unitFor(lay)==='fraction'?+(v*100).toFixed(4):v;
 for(let i=0;i<V.ids.length;i++)rows.push([V.ids[i],V.name[i],M.districts[V.dist[i]][0],M.regions[regionOf(i)],level!=='mahalla'?groupName(i):null,conv(shown[i])].filter((x,j)=>!(j===4&&level==='mahalla')));
 const text='﻿'+rows.map(r=>r.map(c=>{c=String(c);return /[",\n;]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(',')).join('\n');
 const a=h('a',{href:URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),download:`ochiq-mahalla_${lay.id}_${yearLabel().replace(/[^0-9a-z]+/gi,'-')}_${level}.csv`});document.body.append(a);a.click();a.remove();
}
async function share(btn){const url=location.href;try{if(navigator.share){await navigator.share({title:document.title,url});return}await navigator.clipboard.writeText(url);btn.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied');setTimeout(()=>btn.textContent=t('Ulashish','Поделиться','Share'),2000)}catch{prompt(t('Havola','Ссылка','Link'),url)}}

// First-visit guide: four short steps pointing at the real controls; shown once, reopened with “?”.
const GUIDE=[
 ['.om-layers',['Qatlamni tanlang','Выберите слой','Pick a layer'],['Chapdagi ro‘yxatdan ko‘rsatkich tanlang: aholi, maktablar, bog‘chalar, tibbiyot… Har birining yonidagi ⓘ belgisi ko‘rsatkich nimaligini va manbasini tushuntiradi.','Выберите показатель в списке слева: население, школы, детские сады, медицина… Значок ⓘ рядом объясняет, что это и откуда данные.','Choose an indicator on the left: population, schools, kindergartens, healthcare… The ⓘ next to each explains what it is and where it comes from.']],
 ['.om-seg',['Darajani o‘zgartiring','Смените уровень','Switch the level'],['Mahalla, tuman yoki hudud bo‘yicha ko‘ring. Tuman va hudud uchun qiymatlar qo‘shiladi yoki mediana olinadi.','Смотрите по махаллям, районам или регионам. Для районов и регионов значения суммируются или берётся медиана.','View by mahalla, district or region. Districts and regions show totals or medians.']],
 ['.om-atlas-legend',['Rang va yillar','Цвета и годы','Colours and years'],['Pastdagi shartli belgilar ranglarni tushuntiradi. Yillik qatlamlarda ▶ tugmasi va surgich bor, “O‘zgarish” esa birinchi yildan beri o‘zgarishni ko‘rsatadi.','Легенда внизу объясняет цвета. У годовых слоёв есть кнопка ▶ и ползунок, а «Изменение» показывает разницу с первым годом.','The legend explains the colours. Annual layers have ▶ and a slider; “Change” shows the difference since the first year.']],
 ['#atlasMap',['Mahallani bosing','Нажмите на махаллю','Click a mahalla'],['Mahalla ustiga bosing — o‘ng tomonda qisqacha ma’lumot hamda to‘liq pasport va taqqoslash havolalari chiqadi. Havolani boshqalarga yuborish mumkin.','Нажмите на махаллю — справа появится карточка со ссылками на паспорт и сравнение. Ссылкой можно поделиться.','Click a mahalla for a card with links to its full passport and comparison. The link can be shared.']]];
let guideStep=-1,guideEl=null,guideOpenedLayers=false;
function guide(step){
 const picker=els.panel.querySelector('.layer-picker');
 if(guideOpenedLayers){picker.open=false;guideOpenedLayers=false}
 document.querySelectorAll('.om-guide-target').forEach(n=>n.classList.remove('om-guide-target'));
 guideEl&&guideEl.remove();guideEl=null;guideStep=step;
 if(step<0||step>=GUIDE.length){try{localStorage.setItem('om-guide','1')}catch{}return}
 const [sel,title,body]=GUIDE[step],target=document.querySelector(sel);
 if(sel==='.om-layers'&&!picker.open){picker.open=true;guideOpenedLayers=true}
 if(sel==='.om-layers'&&matchMedia('(max-width:760px)').matches)document.body.classList.add('om-show-panel');
 if(sel!=='.om-layers'&&sel!=='.om-seg')document.body.classList.remove('om-show-panel');
 target&&target.classList.add('om-guide-target');
 guideEl=h('div',{class:'om-guide',role:'dialog','aria-label':pick(title)},
  h('p',{class:'om-guide-step'},`${step+1} / ${GUIDE.length}`),h('h2',null,pick(title)),h('p',null,pick(body)),
  h('div',{class:'om-guide-actions'},h('button',{type:'button',class:'om-btn',onclick:()=>guide(-1)},t('Yopish','Закрыть','Close')),
   h('button',{type:'button',class:'om-btn om-btn-primary',onclick:()=>guide(step+1)},step===GUIDE.length-1?t('Tushunarli','Понятно','Got it'):t('Keyingi →','Далее →','Next →'))));
 document.querySelector('.om-atlas-map').append(guideEl);guideEl.querySelector('.om-btn-primary').focus();
}
function chrome(){
 document.getElementById('atlasPanel')?.setAttribute('aria-label',t('Qatlamlar','Слои','Layers'));document.querySelector('.om-atlas-map')?.setAttribute('aria-label',t('Xarita','Карта','Map'));
 document.documentElement.lang=lang==='kaa'?'kaa-Latn':lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;document.title=t('Xarita','Карта','Map')+' · Ochiq Mahalla';
 for(const b of document.querySelectorAll('.om-lang button'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 window.OMNav&&OMNav.render({lang,t,page:'atlas',mahalla:selected!=null?V.ids[selected]:null,district:selected!=null?V.dist[selected]:null});
 els.tools.replaceChildren(h('button',{type:'button',class:'om-btn',onclick:e=>share(e.currentTarget)},t('Ulashish','Поделиться','Share')),
  h('button',{type:'button',class:'om-btn',onclick:csv},'CSV'),
  h('button',{type:'button',class:'om-btn om-help','aria-label':t('Qo‘llanma','Подсказки','Guide'),title:t('Qo‘llanma','Подсказки','Guide'),onclick:()=>guide(0)},'?'),
  h('button',{type:'button',class:'om-btn om-panel-toggle',onclick:()=>document.body.classList.toggle('om-show-panel')},t('Qatlamlar','Слои','Layers')));
}
function rerenderAll(){chrome();renderPanel();refresh();if(guideStep>=0)guide(guideStep)}

async function main(){
 els={panel:document.getElementById('atlasPanel'),legend:document.getElementById('atlasLegend'),detail:document.getElementById('atlasDetail'),tools:document.getElementById('atlasTools')};
 for(const b of document.querySelectorAll('.om-lang button'))b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('om-lang',lang)}catch{}rerenderAll()});
 // Start independent work before decoding the overview.
 if(['wp_pop','wp_density'].includes(Q.get('layer')||'wp_pop'))seriesFile('wp').catch(()=>{});
 let parts;
 if(start){
  try{[M,V,S,OF,parts]=await get(start.href)}catch(err){console.warn(err)}
 }
 if(!parts){
  [M,V,S,OF]=await Promise.all([get('/ochiq-mahalla/assets/passport/meta.json'),get('/ochiq-mahalla/assets/atlas/core.json'),get('/ochiq-mahalla/assets/atlas/shapes_lo.json'),get('/ochiq-mahalla/assets/atlas/official_flags.json').catch(()=>null)]);window.OMPlaces&&OMPlaces.wrap(M,()=>lang);
 }
 if(V.ids.join()!==S.ids.join())throw Error('atlas files out of sync');
 buildLayers();prepareGeometry();
 layer=layers.find(l=>l.id===Q.get('layer'))||layers[0];if(layer.group==='health'&&!healthFilter)healthFilter='all';
 await ensure(layer);
 if(layer.years){const y=layer.years.findIndex(x=>String(x)===Q.get('year'));year=y>=0?y:layer.id==='green_periods'?1:Math.max(0,layer.years.indexOf(layer.proj===OY?OY:2025));if(mode==='change'&&!year)year=layer.years.length-1}
 if(!['mahalla','tuman','hudud'].includes(level))level='mahalla';
 if((layer.official||layer.group==='district')&&level==='mahalla')level='tuman';  // district statistics: one value per district, shown per district  // trade is published per district/city and region only
 const mid=Q.get('m');if(mid){const i=V.ids.indexOf(mid);if(i>=0)selected=i}
 map=L.map('atlasMap',{zoomControl:false,touchZoom:true,dragging:true,doubleClickZoom:true,scrollWheelZoom:true,zoomAnimation:!isPhone(),fadeAnimation:!isPhone(),markerZoomAnimation:!isPhone(),preferCanvas:true,trackResize:!window.ResizeObserver,minZoom:5,maxZoom:17,zoomSnap:0.5,attributionControl:true}).setView([41.4,64.5],6);
 L.control.zoom({position:'bottomright',zoomInTitle:t('Yaqinlashtirish','Приблизить','Zoom in'),zoomOutTitle:t('Uzoqlashtirish','Отдалить','Zoom out')}).addTo(map);
 if(window.ResizeObserver){let w=map.getContainer().clientWidth,h=map.getContainer().clientHeight;let resizeFrame;const observer=new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{const el=map.getContainer();if(!el.clientWidth||!el.clientHeight||el.clientWidth===w&&el.clientHeight===h)return;w=el.clientWidth;h=el.clientHeight;map.invalidateSize({pan:false,animate:false,debounceMoveend:true})})});observer.observe(map.getContainer())}
map.on('moveend',syncLabels);window.__omMap=map;
 map.createPane('choro').style.zIndex=350;map.createPane('labels').style.zIndex=450;map.getPane('labels').style.pointerEvents='none';
 const ESRI='https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_';
 L.tileLayer(ESRI+'Base/MapServer/tile/{z}/{y}/{x}',{maxZoom:17,maxNativeZoom:16,attribution:'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap'}).addTo(map);
 L.tileLayer(ESRI+'Reference/MapServer/tile/{z}/{y}/{x}',{maxZoom:17,maxNativeZoom:16,pane:'labels'}).addTo(map);
 choro=new Choro({pane:'choro',padding:0.4});choro.addTo(map);
 tip=h('div',{class:'om-tip',hidden:true});document.getElementById('atlasMap').append(tip);
 let raf=0,last=null;
 map.on('mousemove',e=>{if(isPhone())return;last=e;if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const i=hit(last.latlng);
  if(i!==hover){hover=i;choro.draw()}map.getContainer().style.cursor=i==null?'':'pointer';
  if(i==null){tip.hidden=true;return}tip.hidden=false;tip.replaceChildren(h('strong',null,groupName(i)),h('span',null,subName(i)),h('b',null,valueText(shown[i],layer)),layer.official?h('small',null,pick(layer.label)+' · '+yearLabel()+' · '+(level==='hudud'?t('hudud','регион','region'):t('tuman/shahar','район/город','district/city'))+' · '+t('mln AQSH dollari','млн долларов США','million US$')):'');
  const p=last.containerPoint,W=map.getSize().x;tip.style.left=Math.min(p.x+14,W-220)+'px';tip.style.top=(p.y+14)+'px'})});
 map.on('mouseout',()=>{if(hover!=null){hover=null;choro.draw()}tip.hidden=true});
 map.on('click',e=>{const i=hit(e.latlng);if(i==null)return;select(i);document.body.classList.remove('om-show-panel')});
 chrome();renderPanel();refresh();
 if(selected!=null){zoomTo([selected],13,true);outline(level==='mahalla'?selected:null)}
 let handoff=null;try{handoff=JSON.parse(sessionStorage.getItem('om-geo'));sessionStorage.removeItem('om-geo')}catch{}
 if(handoff&&isFinite(handoff.lat)&&isFinite(handoff.lon)&&Date.now()-(handoff.at||0)<120000)showGeo(handoff.lat,handoff.lon,handoff.acc);
 else if(Q.get('locate')==='1')locateMe();
 if(parts)watchDetail(parts);
 else{
  // Local builds without the partitioning step still support street zoom.
  let loading=false;
  const fallback=()=>{
   if(loading||map.getZoom()<11)return;
   loading=true;
   get('/ochiq-mahalla/assets/atlas/shapes.json').then(full=>{
    if(full.ids.join()!==V.ids.join())throw Error('atlas files out of sync');
    S=full;prepareGeometry();choro.draw();map.off('moveend',fallback)
   }).catch(()=>{loading=false})
  };
  map.on('moveend',fallback);fallback()
 }
 addEventListener('keydown',e=>{if(e.key==='Escape'){if(guideStep>=0){guide(-1);return}select(null);document.body.classList.remove('om-show-panel')}});
 let seen=null;try{seen=localStorage.getItem('om-guide')}catch{}
 if(!seen&&Q.get('view')!=='citizen'&&!Q.get('m')&&!handoff&&Q.get('locate')!=='1')setTimeout(()=>guide(0),600);
}
main().catch(err=>{console.error(err);document.getElementById('atlasMap').append(h('p',{class:'om-error'},t('Xaritani yuklab bo‘lmadi. Iltimos, sahifani qayta yuklang.','Не удалось загрузить карту. Пожалуйста, перезагрузите страницу.','The map could not be loaded. Please reload the page.')))});
})();
