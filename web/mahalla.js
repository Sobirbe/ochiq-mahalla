// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
const OY=+'{{OY}}'||2026;
// Stand-alone digital mahalla passport: /mahalla/<id>. Data: Stage 12.2 database (values, sources),
// Stage 12.3 (benchmarks, series), Stage 12.4 (quantiles, percentiles, structural peers), Stage 7/8 context.
(function(){
const ordEn=n=>{const v=n%100;return n+(v>=11&&v<=13?'th':['th','st','nd','rd'][n%10]||'th')};

const body=document.body, ID=body.dataset.mahalla, CODE=body.dataset.district;
const LANGS=['uz','ru','en','uzc','kaa'];  // uz: Uzbek, 2026 Latin; uzc: Uzbek, Cyrillic (both converted by uzscript.js)
let lang=new URLSearchParams(location.search).get('lang');
if(!LANGS.includes(lang)){try{lang=localStorage.getItem('om-lang')}catch{}}
if(!LANGS.includes(lang))lang='uz';
if(window.UZS)UZS.watch(()=>lang);
const LI=()=>lang==='uzc'||lang==='kaa'?0:LANGS.indexOf(lang), t=(uz,ru,en)=>lang==='kaa'&&window.KAA?KAA.translate(uz):[uz,ru,en][LI()], pick=a=>lang==='kaa'&&window.KAA?KAA.translate(a[0]):a[LI()];
const tx=(o,k)=>Array.isArray(o[k+'_i18n'])?pick(o[k+'_i18n']):o[k];
const loc=()=>["uz-Latn-UZ","ru-RU","en-US"][LI()];
function h(tag,attrs,...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?'':v)}for(const c of kids.flat(Infinity))if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n}
const SVG='http://www.w3.org/2000/svg';
function s(tag,attrs,...kids){const n=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs||{}))n.setAttribute(k,v);for(const c of kids)n.append(c.nodeType?c:document.createTextNode(c));return n}
// Comparison link: the shared tray (kept by /ogohlantirish and /taqqoslash) plus this mahalla, at most four.
function compareHref(id){let ids=[];try{ids=(JSON.parse(localStorage.getItem('om-compare'))||[]).filter(x=>/^\d+$/.test(x))}catch{}if(id&&!ids.includes(String(id)))ids=[...ids.slice(-3),String(id)];return '/taqqoslash?lang='+lang+(ids.length?'&ids='+ids.join(','):'')}
const num=(v,d=1)=>new Intl.NumberFormat(lang==='uz'||lang==='uzc'?'ru-RU':loc(),{maximumFractionDigits:d}).format(v);

const UNITS={people:['kishi','чел.','people'],days:['kun','дн.','days'],'days/year':['kun/yil','дн./год','days/year'],'mm/year':['mm/yil','мм/год','mm/year'],index:['','',''],'per 1000':['ta / 1000 kishi','на 1000 чел.','per 1,000'],pp:['f.b.','п.п.','pp'],C:['°C','°C','°C'],m2:['m²','м²','m²'],'ug/m3':['mkg/m³','мкг/м³','µg/m³'],km:['km','км','km'],UZS:['so‘m','сум','UZS'],'%':['%','%','%'],fraction:['%','%','%'],mm:['mm','мм','mm'],m:['m','м','m']};
function fmt(v,unit){if(v==null)return '—';const x=unit==='fraction'?v*100:v;const d=['people','UZS','m2','m'].includes(unit)?0:unit==='index'?3:Math.abs(x)>=100?0:1;const u=pick(UNITS[unit]||[unit,unit,unit]);return num(x,d)+(u?' '+u:'')}
// Five evidence badges used across the site.
const BADGE={official:['Rasmiy','Официальные','Official'],allocated:['Rasmiy, taqsimlangan','Офиц., распределено','Official, allocated'],satellite:['Sun’iy yo‘ldosh','Спутник','Satellite'],model:['Model','Модель','Model'],scenario:['Ssenariy','Сценарий','Scenario'],experimental:['Tajribaviy','Экспериментально','Experimental'],map:['Xarita (OSM)','Карта (OSM)','Map (OSM)']};
// Official district totals (SIAT) split among mahallas: official at district level, an allocation below it.
const ALLOCATED=new Set(['population_2026_conditional']);
function badgeKind(ind){if(ALLOCATED.has(ind.key))return 'allocated';if(ind.group==='future'||ind.evidence==='climate model ensemble')return 'scenario';if(ind.evidence==='official-source district context')return 'official';if(ind.evidence==='satellite-derived')return 'satellite';return 'model'}
const info=(key,label)=>window.OMG?OMG.button(key,label,lang):null;
const badge=k=>h('span',{class:'om-badge om-badge-'+k},pick(BADGE[k]));
const EVIDENCE={'official-source district context':['Tuman statistikasi (rasmiy manba)','Районная статистика (официальный источник)','Official-source district statistics'],'gridded climate estimate':['Iqlim katakli bahosi','Климатическая оценка по сетке','Gridded climate estimate'],'satellite-derived':['Sun’iy yo‘ldosh ma’lumoti','Спутниковые данные','Satellite-derived'],'modelled estimate':['Model bahosi','Модельная оценка','Modelled estimate'],'climate model ensemble':['Iqlim modellari to‘plami','Ансамбль климатических моделей','Climate model ensemble'],'modelled water balance':['Suv balansi modeli','Модель водного баланса','Modelled water balance'],'reanalysis estimate':['Reanaliz bahosi','Оценка реанализа','Reanalysis estimate'],'soil model':['Tuproq modeli','Модель почв','Soil model'],'hazard and population model':['Xavf va aholi modeli','Модель опасности и населения','Hazard and population model']};
const STATUS=[null,['Ma’lumot yo‘q','Нет данных','No data'],['Qo‘llanilmaydi yoki sifat talabiga javob bermaydi','Неприменимо или не прошло проверку качества','Not applicable or below the quality gate']];
const TABS=[['demo',['Aholi','Население','Population']],['schools',['Maktablar','Школы','Schools']],['kids',['Bog‘chalar','Детские сады','Kindergartens']],['services',['Xizmatlar','Услуги','Services']],['env',['Harorat va o‘simlik','Температура и растительность','Heat & vegetation']],['climate',['Iqlim va suv','Климат и вода','Climate & water']],['hazard',['Xavf omillari','Факторы риска','Hazards']],['district',['Tuman iqtisodiyoti','Экономика района','District economy']],['future',['2035 ssenariylari','Сценарии 2035','2035 scenarios']],['sources',['Manbalar','Источники','Sources']]];
const SERVICE=[['Maktab','Школа','School'],['Bog‘cha','Детский сад','Kindergarten'],['Tibbiy punkt','Медпункт','Healthcare'],['Shifoxona','Больница','Hospital'],['Avtobus bekati','Автобусная остановка','Bus stop']];

let M,D,row,geometry,tab=(location.hash.match(/tab=(\w+)/)||[])[1]||'demo';
const get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
// Boundary overlaps from research/boundary_audit: same land mapped to two mahallas.
let OVERLAP=[],MERGED=null,OGIR=false,MG=null,UN=null,UNK=null,UNG=null;
// Mahallas that a regional council decision abolished or merged into another (research/mergers).
// Boundary vintage and current administrative identity (window.OMEv), with the name to verify with the district.
function identityNote(){if(!MG)return null;const x=OMEv.identityFor(MG,ID,region()),I=OMEv.identity(t,x);
 return h('details',{class:'om-note om-idn'+(x.s==='not_named'?'':' is-open'),open:x.s!=='not_named'&&x.s!=='merged'?true:null},
  h('summary',null,h('strong',null,I.vintage+' · '),I.status),
  h('p',null,I.detail,x.src&&x.src.url?[' ',h('a',{href:x.src.url,target:'_blank',rel:'noopener'},'lex.uz')]:null),
  h('p',null,h('em',null,I.verify)),
  h('p',{class:'om-fine'},t(`Barqaror ID: ${ID} (eski chegara bo‘yicha).`,`Постоянный ID: ${ID} (по прежней границе).`,`Stable ID: ${ID} (historical boundary).`)))}
// Coming from a shortlist: one link back to the same list, with its settings.
function backLink(){const f=new URLSearchParams(location.search).get('from');if(!f||!/^\/saralash\?/.test(f))return null;
 return h('p',{class:'om-backlink'},h('a',{href:f},t('← Saralangan ro‘yxatga qaytish','← Вернуться к списку отбора','← Back to the shortlist')))}
// Tashabbusli budjet (Open Budget): /assets/budget.js, loaded once, renders for the mahalla already selected.
let budLoading=false;
function budgetSlot(){
 if(window.OMBudget)return OMBudget.panel({h,t,pick,num,lang,ID,CODE,D,OY,rerender:render});
 if(!budLoading){budLoading=true;const s=document.createElement('script');s.src='/assets/budget.js';s.onload=()=>render();document.head.append(s)}
 return h('section',{class:'om-panel om-bud'},h('p',{class:'om-loading'},'…'));
}
// The mahalla as it is after the 2025 mergers (research/mergers/unions.py): one shape, figures of all its parts.
function unionPanel(){if(!UN)return '';const nm=(UN.names||[]).join(', ');
 if(UNK!==ID){const rn=D.mahallas[UNK]?D.mahallas[UNK][0]:UNK;return h('p',{class:'om-note om-note-merged'},t('2025-yildan bu hudud ','С 2025 г. эта территория — часть махалли ','Since 2025 this area is part of '),h('a',{href:'/mahalla/'+UNK+'?lang='+lang+'#union'},rn),t(' mahallasining bir qismi. Birlashgan mahalla ko‘rsatkichlari o‘sha sahifada.','. Показатели объединённой махалли — на её странице.',' mahalla. The merged mahalla\'s figures are on its page.'))}
 const r=R(),rows=M.indicators.map((ind,i)=>[ind,i]).filter(([ind,i])=>UN.v[i]!=null&&!/district/.test(ind.scope));
 return h('section',{class:'om-panel om-union',id:'union'},h('h2',null,t('Birlashgan mahalla (2025)','Объединённая махалля (2025)','Merged mahalla (2025)')),
  h('p',null,t(`Kengash qarori bilan ${nm} shu mahallaga qo‘shilgan. Xaritada birlashgan hudud uzuq chiziq bilan ko‘rsatilgan. Maydoni: ${num(UN.area,2)} km².`,`Решением совета к этой махалле присоединены: ${nm}. На карте объединённая территория показана пунктиром. Площадь: ${num(UN.area,2)} км².`,`By council decision, ${nm} was merged into this mahalla. The map shows the merged area with a dashed line. Area: ${num(UN.area,2)} km².`)),
  h('div',{class:'om-table-wrap'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',null,t('Ko‘rsatkich','Показатель','Indicator')),h('th',null,t('Birlashgan hudud','Объединённая','Merged area')),h('th',null,t('Eski chegara','Прежняя граница','Old boundary')))),
   h('tbody',null,rows.map(([ind,i])=>h('tr',null,h('td',null,pick(ind.label)),h('td',null,fmt(UN.v[i],ind.unit)),h('td',null,fmt(r.v[i],ind.unit))))))),
  h('p',{class:'om-fine'},t('Aholi va qurilish maydoni qismlar bo‘yicha qo‘shib hisoblangan; aholi va qurilish o‘zgarishi aholi/qurilishga, qolganlari maydonga tortilgan o‘rtacha. Biror qismda qiymat bo‘lmasa, bo‘sh qoldirilgan. Tuman ko‘rsatkichlari o‘zgarmaydi.','Население и площадь застройки сложены по частям; изменение населения и застройки взвешено по населению/застройке, прочие — по площади. Если у какой-либо части нет значения, ячейка пустая. Районные показатели не меняются.','Population and built-up area are added up over the parts; population and built-up change are weighted by population / built-up area, the rest by area. A figure missing in any part is left empty. District figures do not change.')))}
function mergedNote(){if(!MERGED)return null;const [to,key,entry,fuzzy]=MERGED.row,src=MERGED.sources[key];
 const norm=x=>(window.UZS?UZS.fold(x):String(x).toLocaleLowerCase()).replace(/[ʻʼ‘’'`\s.-]/g,'');
 const link=n=>{const hit=Object.entries(D.mahallas).find(([id,r])=>id!==ID&&norm(r[0])===norm(n));return hit?h('a',{href:'/mahalla/'+hit[0]+'?lang='+lang},n):n};
 return h('p',{class:'om-note om-note-merged'},h('strong',null,t('Birlashtirilgan mahalla: ','Объединённая махалля: ','Merged mahalla: ')),
  t('rasmiy qarorga ko‘ra bu mahalla tugatilib, ','по официальному решению эта махалля упразднена и присоединена к ','by an official decision this mahalla was abolished and joined to '),
  to.map((n,j)=>[j?', ':'',link(n)]),t(' mahallasiga qo‘shilgan',' ',' '),
  ' (',h('a',{href:src.url,target:'_blank',rel:'noopener'},src.body+', '+src.number+', '+src.date),t(`, ${entry}-band)`,`, п. ${entry})`,`, item ${entry})`),'. ',
  t('Xaritadagi poligon birlashtirishdan oldingi chegarani ko‘rsatadi, ko‘rsatkichlar ham eski hudud bo‘yicha.','Полигон на карте показывает границу до объединения, показатели тоже рассчитаны по старой территории.','The map polygon shows the boundary before the merger, and the indicators refer to that old area.'),
  fuzzy?' '+t('(Nomi yozilishiga qarab moslashtirilgan — tekshirib ko‘ring.)','(Сопоставлено по написанию названия — проверьте.)','(Matched by spelling of the name — please check.)'):'')}
function overlapNote(){if(!OVERLAP.length)return null;const top=OVERLAP.slice().sort((a,b)=>b[3]-a[3]);
 return h('p',{class:'om-note om-note-exp'},h('strong',null,t('Chegara haqida ogohlantirish: ','Предупреждение о границах: ','Boundary warning: ')),
  t('bu mahalla poligoni boshqa mahalla(lar) bilan ustma-ust tushadi — ','полигон махалли перекрывается с другими махаллями — ','this mahalla’s polygon overlaps other mahallas — '),
  top.slice(0,4).map((o,j)=>[j?', ':'',h('a',{href:'/mahalla/'+o[0]+'?lang='+lang},o[1]),' ('+o[2]+', '+o[3]+'%)']),top.length>4?' …':'',
  t('. Foiz — kichikroq poligonning qoplangan qismi. Aholi va boshqa yig‘indilar ikki marta hisoblangan bo‘lishi mumkin.','. Процент — доля меньшего полигона. Население и другие суммы могут учитываться дважды.','. The percentage is the share of the smaller polygon. Population and other totals may be counted twice.'),' ',
  h('a',{href:'/metodologiya?lang='+lang+'#limits'},t('Batafsil →','Подробнее →','Details →')))}
function renderChooser(){
 document.documentElement.lang=lang==='kaa'?'kaa-Latn':lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;document.title=t('Mahalla pasportlari','Паспорта махаллей','Mahalla passports')+' · Ochiq Mahalla';
 for(const b of document.querySelectorAll('.om-lang button'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 window.OMNav&&OMNav.render({lang,t,page:'mahalla'});
 const n=Object.values(M.districts).length;navEl=null;
 document.getElementById('app').replaceChildren(
  h('section',{class:'om-hero'},h('div',null,h('h1',null,t('Mahalla pasportlari','Паспорта махаллей','Mahalla passports')),
   h('p',{class:'om-facts'},t(`9 471 ta mahalla, ${n} ta tuman va shahar. Mahallani nomi bo‘yicha qidiring, hudud → tuman → mahalla tartibida tanlang yoki xaritadan bosing.`,`9 471 махалля, ${n} районов и городов. Найдите махаллю по названию, выберите по схеме регион → район → махалля или нажмите на карте.`,`9,471 mahallas in ${n} districts and cities. Search by name, choose region → district → mahalla, or click on the map.`)))),
  navigator(),
  h('p',null,h('a',{class:'om-btn',href:'/mahalla/52?lang='+lang},t('Namuna: Yangi Vag‘ashti (Urgut)','Пример: Янги Вагашти (Ургут)','Example: Yangi Vag‘ashti (Urgut)'))));
 document.getElementById('omFoot').replaceChildren(h('a',{href:'/haqida?lang='+lang},t('Loyiha haqida va iqtibos','О проекте и цитирование','About and citation')));
}
let boundaryFailed=false;
async function load(){
 if(!ID){M=await get('/assets/passport/meta.json');renderChooser();return}
 [M,D]=await Promise.all([get('/assets/passport/meta.json'),get('/assets/passport/d/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json')]);
 row=D.mahallas[ID];
 get('/assets/boundaries/lo/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json').then(fc=>{FC=fc;geometry=fc.features.find(f=>String(f.properties.id)===ID);boundaryFailed=!geometry;drawMap();drawBigMap();['schools','services','kids'].forEach(refill)}).catch(()=>{if(!geometry){boundaryFailed=true;if(['schools','kids','services'].includes(tab))render()}});
 get('/assets/atlas/overlaps.json').then(o=>{OVERLAP=o[ID]||[];if(OVERLAP.length)render()}).catch(()=>{});
 get('/assets/atlas/official_flags.json').then(o=>{if(o.ogir_districts.includes(CODE)){OGIR=true;render()}}).catch(()=>{});
 get('/assets/atlas/mergers.json').then(o=>{MG=o;if(o.ids[ID])MERGED={row:o.ids[ID],sources:o.sources};render()}).catch(()=>{});
 get('/assets/atlas/unions.json').then(o=>{const u=o.unions;UNK=u[ID]?ID:Object.keys(u).find(k=>u[k].from.includes(ID))||null;if(!UNK)return;UN=u[UNK];render();
  get('/assets/boundaries/u/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json').then(fc=>{UNG=fc.features.find(f=>f.properties.id===UNK)||null;drawMap();drawBigMap()}).catch(()=>{})}).catch(()=>{});
 render();
}
const R=()=>({name:row[0],v:row[1],st:row[2],hist:row[3],scale:row[4],area:row[5],repaired:row[6],flags:row[7],pct:row[8],peers:row[9],svc:row[10],wp:row[11]});
const district=()=>M.districts[CODE], region=()=>M.districts[CODE][1];
const ki=key=>M.indicators.findIndex(i=>i.key===key);
function stratum(i){return M.indicators[i].stratified?String(R().scale):'all'}
function quant(i,scope){const k=i+'|'+stratum(i);return scope==='D'?D.dist[k]:M.dist[k+'|'+(scope==='R'?'R:'+region():'N')]}
function median(i,scope){const q=quant(i,scope);return q?q[2]:null}

function strip(i){
 const ind=M.indicators[i],v=R().v[i];
 const rows=[['D',t('Tuman','Район','District')],['R',t('Hudud','Регион','Region')],['N',t('Respublika','Страна','Uzbekistan')]].filter(([sc])=>!(ind.group==='district'&&sc==='D')).map(([sc,lab])=>[lab,quant(i,sc)]).filter(([,q])=>q);
 if(!rows.length)return null;
 let lo=Math.min(...rows.map(r=>r[1][0])),hi=Math.max(...rows.map(r=>r[1][4]));if(v!=null){lo=Math.min(lo,v);hi=Math.max(hi,v)}
 const pad=(hi-lo)*.06||Math.abs(hi)*.1||1;lo-=pad;hi+=pad;const X=x=>(100*(x-lo)/(hi-lo)).toFixed(2)+'%';
 return h('div',{class:'om-strip'},rows.map(([lab,q])=>[h('span',{class:'om-strip-label',title:t('n — ma’lumoti bor mahallalar soni','n — число махаллей с данными','n — number of mahallas with data')},lab+' · n='+num(q[5],0)),
  h('div',{class:'om-strip-track',role:'img','aria-label':lab+': '+t('mediana','медиана','median')+' '+fmt(q[2],ind.unit)},
   h('span',{class:'om-strip-whisker',style:`left:${X(q[0])};width:calc(${X(q[4])} - ${X(q[0])})`}),
   h('span',{class:'om-strip-box',style:`left:${X(q[1])};width:calc(${X(q[3])} - ${X(q[1])})`}),
   h('span',{class:'om-strip-median',style:`left:${X(q[2])}`}),
   v!=null&&h('span',{class:'om-strip-dot',style:`left:${X(v)}`})),
  h('span',{class:'om-strip-value'},fmt(q[2],ind.unit))]));
}
const REPORT_PLACE=()=>{const h1=document.querySelector('.om-hero h1');const d=document.querySelectorAll('.om-crumbs a');return (h1?h1.textContent:'')+(d.length?', '+d[d.length-1].textContent:'')};
function card(i,big){
 const ind=M.indicators[i],r=R(),v=r.v[i],kind=badgeKind(ind);
 const pct=r.pct[i];
 return h('article',{class:'om-card'+(big?' om-card-big':''),id:'ind-'+ind.key},
  h('div',{class:'om-card-head'},h('h3',null,pick(ind.label),info(ind.key,pick(ind.label))),badge(kind)),
  h('p',{class:'om-value'+(v==null?' om-na':'')},v==null?pick(STATUS[r.st[i]]):fmt(v,ind.unit)),
  h('p',{class:'om-meta'},tx(ind,'period')+' · '+(kind==='allocated'?t('Tumanning rasmiy aholisi, mahallalarga taqsimlangan','Официальный итог района, распределён по махаллям','Official district total, allocated to mahallas'):pick(EVIDENCE[ind.evidence]||[ind.evidence,ind.evidence,ind.evidence]))+(pct!=null&&ind.group!=='district'?' · '+t(`respublika bo‘yicha ${pct}-persentil`,`${pct}-й процентиль по стране`,`${ordEn(pct)} percentile nationally`):'')),
  SIGNED[ind.key]&&v!=null?h('p',{class:'om-legend om-ref'},h('strong',null,pick(SIGNED[ind.key])+': '),
   Math.sign(v)*-(DIRECTION[ind.key]||1)<0?t('me’yordan noqulay tomonda — bu kamchilik, respublikadagi o‘rnidan qat’i nazar. Persentil faqat boshqa mahallalarga nisbatan o‘rinni bildiradi.','хуже нормы — это дефицит, каким бы ни было место по стране. Процентиль показывает лишь положение относительно других махаллей.','on the unfavourable side of the reference: a shortfall, whatever the national rank. The percentile only shows the position relative to other mahallas.')
   :t('me’yordan qulay tomonda.','лучше нормы.','on the favourable side of the reference.')):null,
  strip(i),
  h('p',{class:'om-legend'},t('● bu mahalla · ▮ mediana · quti: o‘rtadagi 50% · chiziq: 10–90-persentil · n: ma’lumoti bor mahallalar','● эта махалля · ▮ медиана · блок: средние 50% · линия: 10–90-й процентиль · n: махалли с данными','● this mahalla · ▮ median · box: middle 50% · line: 10th–90th percentile · n: mahallas with data'),' ',h('a',{href:'/qollanma?lang='+lang+'#t-median'},t('Mediana nima?','Что такое медиана?','What is a median?'))),
  h('details',{class:'om-source'},h('summary',null,t('Manba va cheklovlar','Источник и ограничения','Source & limitations')),
   h('p',null,pick(ind.caveat)),h('p',null,tx(ind,'limitations')),h('p',null,t('Hudud: ','Охват: ','Scope: ')+tx(ind,'scope')+' · '+t('Qoida: ','Правило: ','Rule: ')+tx(ind,'rule')),h('p',{class:'om-tech',translate:'no'},ind.archive+' / '+ind.member),h('p',{class:'om-hash',translate:'no'},'SHA-256 '+ind.sha256),
   window.OMReport?h('p',null,h('button',{type:'button',class:'om-linkbtn',onclick:e=>OMReport.open({place:REPORT_PLACE(),id:ID,indicator:pick(ind.label),kind:'number',returnFocus:e.currentTarget})},t('Bu ko‘rsatkichda xato bormi? Xabar bering','Ошибка в этом показателе? Сообщите','Something wrong with this figure? Tell us'))):null));
}
function lineChart(values,years,unit,split){
 const ok=values.filter(x=>x!=null);if(!ok.length)return h('p',{class:'om-na'},pick(STATUS[1]));
 let lo=Math.min(...ok),hi=Math.max(...ok);const pad=(hi-lo)*.15||Math.abs(hi)*.1||1;lo-=pad;hi+=pad;
 const W=320,H=120,X=i=>14+i*(W-28)/(values.length-1),Y=x=>10+(H-34)*(hi-x)/(hi-lo);
 const svg=s('svg',{viewBox:`0 0 ${W} ${H}`,class:'om-chart',role:'img','aria-label':years[0]+'–'+years[years.length-1]});
 for(let i=1;i<values.length;i++)if(values[i]!=null&&values[i-1]!=null){const proj=split!=null&&years[i]>split;svg.append(s('line',{x1:X(i-1),y1:Y(values[i-1]),x2:X(i),y2:Y(values[i]),class:proj?'om-line-proj':'om-line'}))}
 values.forEach((v,i)=>{if(v!=null){const c=s('circle',{cx:X(i),cy:Y(v),r:values.length>8?2.2:3.4,class:split!=null&&years[i]>split?'om-dot-proj':'om-dot'});c.append(s('title',{},years[i]+': '+fmt(v,unit)));svg.append(c)}});
 [0,Math.floor((values.length-1)/2),values.length-1].forEach(i=>svg.append(s('text',{x:X(i),y:H-4,'text-anchor':'middle',class:'om-axis'},String(years[i]))));
 return svg;
}
// Stage 14 air quality: yearly PM2.5 for this mahalla from /assets/atlas/air/<district>.json.
let AIR=null,AIRM=null,AIRP=null;
const loadAir=()=>AIRP||(AIRP=Promise.all([fetch('/assets/atlas/air.json').then(r=>r.json()),fetch('/assets/atlas/air/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json').then(r=>r.json())]).then(([a,m])=>{AIR=a;AIRM=m}).catch(()=>{AIR={error:true}}));
// Header tile: this mahalla's PM2.5 next to population, so a first visit sees it without opening a tab:
// the current value at the mahalla centre (CAMS forecast via /api/air-now, ~45 km) and the annual satellite mean.
const UGU=()=>t('mkg/m³','мкг/м³','µg/m³');
let airTimer;
function airFact(fact){
 clearTimeout(airTimer);
 const label=t('Havodagi PM2.5','PM2.5 в воздухе','PM2.5 in the air');
 const slot=h('div',{class:'om-air-fact',role:'status','aria-live':'polite'},fact(label,'…'));
 const historyLink=h('a',{href:'#tab=hazard',onclick:e=>{e.preventDefault();tab='hazard';history.replaceState(null,'','#tab=hazard');render();document.querySelector('.om-body')?.scrollIntoView()}},t('Yillik o‘rtacha →','Средние за год →','Annual averages →'));
 const refresh=async(tries=0)=>{
  if(!slot.isConnected)return;
  if(!geometry&&tries<40){airTimer=setTimeout(()=>refresh(tries+1),300);return}
  let card,delay=1800000;
  try{
   const c=centre(geometry.geometry);
   const r=await fetch(`/api/air-now?lat=${c[1].toFixed(2)}&lon=${c[0].toFixed(2)}`,{cache:'no-cache'});
   const j=await r.json(),p=j.places?.[0],time=p?.time||j.time;
   if(!r.ok||!Number.isFinite(p?.pm25)||p.pm25<0||!time)throw Error();
   const hour=time.slice(11,16),stale=j.stale||time.slice(0,13)!==new Date(Date.now()+18000000).toISOString().slice(0,13);
   const title=stale?t('Oxirgi','Последнее','Last available'):t('Hozir','Сейчас','Now');
   if(stale)delay=300000;
   card=fact(label,h('span',null,title+' ('+(stale?time.slice(0,10)+' ':'')+hour+'): ',h('b',null,num(p.pm25,0)+' '+UGU())),
    t('CAMS soatlik hududiy prognozi · ~45 km','Почасовой прогноз CAMS по территории · ~45 км','CAMS regional hourly forecast · ~45 km'));
  }catch{
   delay=60000;
   card=fact(label,'—',t('Hozirgi prognoz mavjud emas','Текущий прогноз недоступен','Current forecast unavailable'));
  }
  if(!slot.isConnected)return;
  card.append(historyLink);slot.replaceChildren(card);
  airTimer=setTimeout(()=>refresh(),delay)
 };
 airTimer=setTimeout(()=>refresh(),0);
 return slot
}
// Parent territory's foreign trade (SIAT 2360/2361) from the lazy module trade.js.
function tradeCard(){const slot=h('div');
 const go=()=>slot.replaceWith(OMTrade.card({h,t,lang,key:CODE}));
 if(window.OMTrade)go();else{const s=document.createElement('script');s.src='/assets/trade.js';s.onload=go;s.onerror=()=>slot.remove();document.head.append(s)}
 return slot}
function airCard(){
 if(!AIR){loadAir().then(()=>refill('hazard'));
  return h('article',{class:'om-card'},h('p',{class:'om-loading'},'…'))}
 const rec=AIRM&&AIRM[ID];if(AIR.error||!rec)return null;
 const v=rec[0],yrs=AIR.years,last=v[v.length-1],d=AIR.districts[CODE.split('+')[0]]||AIR.districts[CODE],y1=yrs[yrs.length-1];
 const mean5=k=>{const s=v.slice(k,k+5).filter(x=>x!=null);return s.length?s.reduce((a,b)=>a+b,0)/s.length:null},early=mean5(0),late=mean5(v.length-5);
 return h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,t('Atmosfera havosi ifloslanishi (PM2.5)','Загрязнение атмосферного воздуха (PM2.5)','Air pollution (PM2.5)')),badge('satellite')),
  h('p',{class:'om-value'},num(last,1)+' '+UGU()),
  h('p',{class:'om-meta'},t(`${y1}-yil bo‘yicha o‘rtacha · JSST me’yoridan (5 mkg/m³) ${num(last/AIR.who,1)} baravar yuqori`,`среднее за ${y1} г. · в ${num(last/AIR.who,1)} раза выше нормы ВОЗ (5 мкг/м³)`,`${y1} annual mean · ${num(last/AIR.who,1)} times the WHO guideline (5 µg/m³)`)),
  d?h('p',{class:'om-meta'},t(`Tumandagi mahallalarda: ${num(d[1],1)}–${num(d[2],1)}, o‘rtacha ${num(d[0],1)}. Mamlakat bo‘yicha o‘rtacha: ${num(AIR.national[0],1)}.`,`Махалли района: ${num(d[1],1)}–${num(d[2],1)}, в среднем ${num(d[0],1)}. По стране в среднем: ${num(AIR.national[0],1)}.`,`Mahallas in the district: ${num(d[1],1)}–${num(d[2],1)}, mean ${num(d[0],1)}. Country mean: ${num(AIR.national[0],1)}.`)):null,
  lineChart(v,yrs,'ug/m3'),
  early!=null&&late!=null&&yrs.length>=10?h('p',{class:'om-meta'},t(`${yrs[0]}–${yrs[4]}-yillarda o‘rtacha ${num(early,1)}, ${yrs[yrs.length-5]}–${y1}-yillarda ${num(late,1)}. Chang bo‘ronlari tufayli yildan yilga farq katta bo‘lishi mumkin.`,`Среднее за ${yrs[0]}–${yrs[4]}: ${num(early,1)}, за ${yrs[yrs.length-5]}–${y1}: ${num(late,1)}. Из-за пыльных бурь значения сильно меняются от года к году.`,`${yrs[0]}–${yrs[4]} average ${num(early,1)}; ${yrs[yrs.length-5]}–${y1} average ${num(late,1)}. Dust storms make single years swing.`)):null,
  h('p',{class:'om-legend'},t('Sun’iy yo‘ldosh, model va kuzatuv stansiyalari asosidagi baho (ACAG V6.GL.03, ~1 km katak; CC BY 4.0), bevosita o‘lchov emas. Qo‘shni mahallalarda ko‘rsatkich o‘xshash bo‘ladi; yo‘l harakati, isitish pechlari kabi mahalliy manbalar to‘liq aks etmaydi.','Оценка по спутникам, модели и станциям наблюдения (ACAG V6.GL.03, ячейка ~1 км; CC BY 4.0), а не прямое измерение. В соседних махаллях значения похожи; местные источники (дороги, печи) отражены не полностью.','An estimate from satellites, a model and monitoring stations (ACAG V6.GL.03, ~1 km grid; CC BY 4.0), not a direct measurement. Neighbouring mahallas look alike; local sources such as traffic and stoves are not fully resolved.')+(rec[1]?' '+t('Mahalla kichik: bitta katak qiymati olingan.','Махалля маленькая: взято значение одной ячейки.','Small mahalla: a single grid cell.'):'')))}
function seriesCard(title,values,years,unit,note,split,kind){
 return h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,title),badge(kind)),lineChart(values,years,unit,split),h('p',{class:'om-legend'},note));
}
// Routing-data check (Stage 13 audit): show an access result only when routes could be computed for at
// least 80% of the mahalla's modelled population. Missing, below-check and modelled-zero are labelled apart.
const ROUTE_OK=80;
function svcState(sv){return !sv||sv[1]==null||sv[2]==null?0:sv[2]>=ROUTE_OK?2:1}
function svcNote(sv){const st=svcState(sv);
 if(st===0)return t('Baho yo‘q: yo‘lni hisoblab bo‘lmadi.','Оценки нет: маршруты рассчитать не удалось.','No estimate: routes could not be calculated.');
 if(st===1)return t(`Ko‘rsatilmaydi: yo‘l aholining faqat ${num(sv[2])} foizi uchun hisoblandi (kamida 80% talab qilinadi).`,`Не показано: маршруты рассчитаны лишь для ${num(sv[2])}% жителей (проверка требует 80%).`,`Not shown: routes could be calculated for only ${num(sv[2])}% of residents (the check requires 80%).`);
 if(sv[1]===0)return t('0% — model natijasi: xaritada belgilangan masofa ichida muassasa topilmadi. Bu muassasa yo‘q degani emas — xarita to‘liq emas.','0% — модельный результат: в пределах порога на карте учреждений не найдено. Это не означает, что учреждения нет — карта неполная.','0% is a modelled result: no mapped facility within the threshold. It does not mean there is no facility; the map is incomplete.');
 return t(`Yo‘l aholining ${num(sv[2])} foizi uchun topildi — tekshiruvdan o‘tgan.`,`Охват маршрутами ${num(sv[2])}% — проверка пройдена.`,`Routing coverage ${num(sv[2])}%: check passed.`)}
// Stage 13.6: walking route to a school for children aged 7-13 (row[12]: within 1 km, within 2 km, mean route,
// routed %, status (access_status.py), mapped schools inside, % of children counted). Wording: window.OMEv.
function eduCard(){const e=row[12];if(!e)return null;const st=e[4],E=OMEv.school(t,num,{share:e[0],km:1,inside:e[5],status:st,routed:e[3],counted:e[6]});
 return h('article',{class:'om-card om-card-wide'},h('div',{class:'om-card-head'},h('h3',null,t('Maktabga piyoda yo‘l (7–13 yoshli bolalar)','Пешком до школы (дети 7–13 лет)','Walking to school (children aged 7–13)'),info('edu_school',t('Maktabga piyoda yo‘l','Пешком до школы','Walking to school'))),badge('model')),
  st===2?[h('p',{class:'om-value'},OMEv.share(e[0],num)+' · '+OMEv.share(e[1],num)),h('p',{class:'om-meta'},t('1 km va 2 km piyoda masofada · o‘rtacha yo‘l ','в пределах 1 км и 2 км пешком · средний путь ','within a 1 km and 2 km walk · mean route ')+fmt(e[2],'m')+' · '+t('yo‘l topilgan: ','охват маршрутами ','routed ')+num(e[3])+'%')]
  :h('p',{class:'om-value om-na'},t('Ishonchli baho yo‘q','Нет надёжной оценки','No reliable estimate')),
  E.why||st!==2?h('p',{class:'om-legend om-svc-flag'},h('strong',null,E.head),' ',E.why,E.next?[' ',h('em',null,E.next)]:null):null,
  e[5]!=null?h('p',{class:'om-meta'},t(`Mahalla chegarasi ichida xaritada belgilangan maktablar: ${e[5]}`,`Школ на карте внутри границы махалли: ${e[5]}`,`Mapped schools inside the mahalla boundary: ${e[5]}`),' · ',h('small',null,t('ikki xil savol: mahallaning o‘zida maktab bormi va bolalar maktabdan qancha uzoqda yashaydi','разные вопросы: есть ли школа в самой махалле и как далеко живут дети','two different questions: is there a school in the mahalla itself, and how far do the children live from one'))):null,
  h('details',{class:'om-source'},h('summary',null,t('Qanday hisoblangan','Как рассчитано','How this is calculated')),
   h('p',null,t('Bolalar yashaydigan joy: WorldPop 2026 (100 m kataklar). Yo‘l: OpenStreetMap piyoda yo‘llari bo‘yicha eng yaqin maktabgacha — chegara ortidagi maktablar ham hisobga olinadi. Ikki mahalla chegarasi ustma-ust tushgan kataklar hisobga olinmaydi.','Где живут дети: WorldPop 2026 (ячейки 100 м). Путь: по пешеходной сети OpenStreetMap до ближайшей школы, включая школы за границей махалли. Ячейки, где границы двух махаллей накладываются, не учитываются.','Where children live: WorldPop 2026 (100 m cells). Route: over the OpenStreetMap walking network to the nearest school, including schools across the boundary. Cells where two mahalla boundaries overlap are left out.')),
   h('p',null,OMEv.SCHOOL_LOC(t)),e[6]!=null&&e[6]<100?h('p',null,t(`Hisobga olingan bolalar: ${num(e[6],0)}%.`,`Учтено детей: ${num(e[6],0)}%.`,`Children counted: ${num(e[6],0)}%.`)):null,
   h('p',null,t('Giga maktablari (10 438 ta), 13.6-bosqich.','Школы Giga (10 438), этап 13.6.','Giga schools (10,438), Stage 13.6.'))))}
// Stage 13.7: primary-care walking access, shown only where the district's OpenStreetMap health map holds at
// least 80% of the official outpatient facilities and the mahalla passes the 80% routing check.
// row[13]: within 2 km, within 5 km, mean route, routed %, status, map completeness %, mapped points, official facilities.
function healthCard(){const e=row[13];if(!e)return null;const [w2,w5,mean,routed,st,comp,mapped,off,counted,offY]=e,R=OMEv.healthRatio(mapped,off),show=st===2&&R.pct!=null&&R.pct>=80;
 const C=OMEv.healthCounts(t,num,{mapped,official:off,year:offY}),dn=district()[0];
 const why=R.pct==null?t('Tuman bo‘yicha ambulator muassasalarning rasmiy soni yo‘q, shuning uchun xaritani tekshirib bo‘lmaydi.','Нет официального числа амбулаторных учреждений района, поэтому карту нельзя проверить.','There is no official outpatient-facility count for the district, so the map cannot be checked.')
  :R.pct<80?t(`Tumanda xaritada ${mapped} ta nuqta bor, rasmiy son esa ${off}. Masofa xaritadagi bo‘shliqlarni o‘lchab qo‘ygan bo‘lardi.`,`В районе на карте ${mapped} точек при официальном числе ${off}: расстояние измеряло бы пробелы карты.`,`The district has ${mapped} mapped points against an official count of ${off}, so distances would measure gaps in the map.`)
  :st===3?t(`Aholining faqat ${num(counted,0)} foizi hisobga olindi: qolganlari bu chegara boshqa mahalla bilan ustma-ust tushgan joyda yashaydi.`,`Учтено лишь ${num(counted,0)}% жителей: остальные живут там, где граница накладывается на соседнюю махаллю.`,`Only ${num(counted,0)}% of residents could be counted: the rest live where this boundary overlaps another mahalla.`)
  :t(`Yo‘l aholining faqat ${num(routed)} foizi uchun topildi (kamida 80% talab qilinadi).`,`Маршрут найден лишь для ${num(routed)}% жителей (нужно не менее 80%).`,`Routes were found for only ${num(routed)}% of residents (at least 80% is needed).`);
 return h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,t('Birlamchi tibbiy yordamgacha piyoda yo‘l','Пешком до первичной медпомощи','Walking to primary health care'),info('health_access',t('Tibbiy muassasagacha piyoda','Пешком до медпомощи','Walking to health care'))),badge(show?'model':'experimental')),
  show?[h('p',{class:'om-value'},OMEv.share(w2,num)+' · '+OMEv.share(w5,num)),h('p',{class:'om-meta'},t('aholining xaritadagi muassasagacha 2 km va 5 km piyoda yo‘l masofasida yashaydigan qismi · o‘rtacha yo‘l ','доля жителей в пределах 2 км и 5 км пешком до отмеченного на карте учреждения · средний путь ','share of residents within a 2 km and 5 km walk of a mapped facility · mean route ')+fmt(mean,'m'))]
  :[h('p',{class:'om-value om-na'},t('Ishonchli baho yo‘q','Нет надёжной оценки','No reliable estimate')),h('p',{class:'om-legend om-svc-flag'},why,' ',h('em',null,t('Bu tibbiy yordam yo‘q degani emas.','Это не означает, что медпомощи нет.','This does not mean there is no health care.')))],
  h('div',{class:'om-hcounts'},h('p',null,h('strong',null,C.head),' · '+dn),h('p',{class:'om-meta'},C.sub),h('p',{class:'om-meta'},C.ratio,C.flag?h('span',{class:'om-warnline'},' '+C.flag):null),h('p',{class:'om-legend'},C.note)),
  h('p',{class:'om-legend'},t('Shifoxonalargacha masofa ko‘rsatilmaydi: xaritani tekshirish uchun shifoxonalarning rasmiy soni yo‘q. 13.7-bosqich.','Доступность больниц не показывается: нет официального числа больниц для проверки карты. Этап 13.7.','Hospital access is not shown: there is no official hospital count to check the map against. Stage 13.7.')))}
// Nearest mapped clinics (resident view): OpenStreetMap primary-care points of /assets/atlas/health_check.json, by
// straight-line distance from the mahalla centre, inside or outside the boundary, with name, address and a map link.
let HC=null,hcLoading=false;
function nearClinics(){
 if(!HC){if(!hcLoading){hcLoading=true;get('/assets/atlas/health_check.json').then(d=>{HC=d;refill('services')}).catch(()=>{HC={error:true};refill('services')})}return h('p',{class:'om-loading'},'…')}
 if(HC.error||!geometry)return null;
 const c=centre(geometry.geometry);if(!c)return null;const k=Object.fromEntries(HC.cols.map((x,i)=>[x,i]));
 const near=HC.rows.filter(r=>['family','clinic','doctors'].includes(r[k.group])).map(r=>({r,d:kmDist(c,[r[k.lon],r[k.lat]])})).sort((a,b)=>a.d-b.d).slice(0,3);
 const e=row[13],R=e?OMEv.healthRatio(e[6],e[7]):{pct:null},sparse=R.pct==null||R.pct<80;
 return h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,t('Eng yaqin xaritadagi klinika','Ближайшая клиника на карте','Nearest mapped clinic')),badge('map')),
  near.length?h('ul',{class:'om-near'},near.map(({r,d})=>h('li',null,h('span',null,h('strong',null,r[k.name]||t('Nomi ko‘rsatilmagan','Без названия','Name not recorded')),
    h('em',{class:r[k.mahalla]===String(ID)?'om-in':''},r[k.mahalla]===String(ID)?t(' mahalla ichida',' в махалле',' inside the mahalla'):t(' mahalla tashqarisida',' за пределами махалли',' outside the mahalla')),
    h('small',null,r[k.addr]||t('Manzil ko‘rsatilmagan','Адрес не указан','Address not recorded')),
    h('a',{href:`https://www.openstreetmap.org/?mlat=${r[k.lat]}&mlon=${r[k.lon]}#map=17/${r[k.lat]}/${r[k.lon]}`,target:'_blank',rel:'noopener'},t('Xaritada ochish','Открыть на карте','Open on the map'))),h('b',null,num(d,1)+' km')))):h('p',{class:'om-meta'},t('Yaqin atrofda xaritada klinika yo‘q.','Поблизости клиник на карте нет.','No clinic is mapped nearby.')),
  h('p',{class:'om-legend'},t('Masofa — mahalla markazidan to‘g‘ri chiziq bo‘yicha, piyoda yo‘l emas. Manba: OpenStreetMap, ','Расстояние — по прямой от центра махалли, не пеший маршрут. Источник: OpenStreetMap, ','Distance is a straight line from the mahalla centre, not a walking route. Source: OpenStreetMap, ')+HC.release+'.'),
  sparse?h('p',{class:'om-legend om-svc-flag'},t('Bu tumanda xarita to‘liq emas: yaqinroq muassasa bo‘lishi mumkin.','Карта этого района неполная: ближе может быть другое учреждение.','The map of this district is incomplete: a closer facility may exist.')):null)}
// Schools tab: walking-route figures (Stage 13.6), schools inside the mahalla and the nearest ones (Giga points).
let SCH=null,schLoading=false,schoolMap=null;
const SCH_TYPE=[['umumiy o‘rta','общеобразовательная','general secondary'],['ixtisoslashtirilgan','специализированная','specialised'],['maktab-internat','школа-интернат','boarding']];
function loadSchools(){if(schLoading)return;schLoading=true;
 get('/assets/atlas/schools.json').then(s=>{SCH=s;refill('schools')}).catch(()=>{SCH={error:true};refill('schools')})}
function rings(g){return !g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]}
function inRing(x,y,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
function inPoly(x,y,g){return rings(g).some(p=>inRing(x,y,p[0])&&!p.slice(1).some(hh=>inRing(x,y,hh)))}
function centre(g){let sx=0,sy=0,n=0;for(const p of rings(g))for(const [x,y] of p[0]){sx+=x;sy+=y;n++}return n?[sx/n,sy/n]:null}
const kmDist=(a,b)=>{const q=Math.PI/180;return 6371*Math.hypot((b[0]-a[0])*q*Math.cos((a[1]+b[1])/2*q),(b[1]-a[1])*q)};
function schoolLabel(p){return (p[2]!=null?t(`${p[2]}-son maktab`,`Школа № ${p[2]}`,`School No. ${p[2]}`):t('Maktab','Школа','School'))+' · '+pick(SCH_TYPE[p[3]])}
function nearSchools(){const g=geometry&&geometry.geometry;const c=centre(g);if(!c)return null;
 const all=SCH.pts.map(p=>({p,inside:inPoly(p[0],p[1],g),d:kmDist(c,[p[0],p[1]])}));
 const inside=all.filter(x=>x.inside).sort((a,b)=>a.d-b.d),near=all.filter(x=>!x.inside).sort((a,b)=>a.d-b.d).slice(0,Math.max(5,10-inside.length));
 return {c,inside,near}}
function schoolsTab(){
 if(!SCH){loadSchools();return [h('p',{class:'om-loading'},'…')]}
 if(SCH.error)return [h('p',{class:'om-note'},t('Maktablar ma’lumotlarini yuklab bo‘lmadi.','Не удалось загрузить данные о школах.','School data could not be loaded.'))];
 const ns=geometry?nearSchools():null;
 const generic=n=>/^\s*\d*[-\s]*(?:sonli|сонли)?\s*(?:umumiy\s*o.rta\s*ta.lim\s*maktabi|умумий\s*ўрта\s*таълим\s*мактаби|o.rta\s*umumiy\s*ta.lim\s*maktabi)?\s*$|^\d+(?:-[A-Z]+)?,[^,]+,[^,]+$/i.test(n);
 const li=x=>h('li',null,h('span',null,h('strong',null,schoolLabel(x.p)),x.inside?h('em',{class:'om-in'},t(' mahalla ichida',' в махалле',' in the mahalla')):null,generic(x.p[5])?null:h('small',null,x.p[5])),h('b',null,num(x.d,1)+' km'));
 return [eduCard(),
  h('div',{class:'om-grid om-grid-top'},
   h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,t('Mahalla hududidagi maktablar','Школы на территории махалли','Schools in the mahalla'))),
    ns?[h('p',{class:'om-value'},String(ns.inside.length)),ns.inside.length?h('ul',{class:'om-near'},ns.inside.map(li)):h('p',{class:'om-meta'},t('Mahalla chegarasi ichida xaritada belgilangan maktab yo‘q. Eng yaqinlari quyida.','Внутри границы махалли школ на карте нет. Ближайшие — ниже.','No mapped school inside the mahalla boundary; the nearest are listed below.'))]:h('p',{class:'om-loading'},'…')),
   h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,t('Eng yaqin maktablar','Ближайшие школы','Nearest schools'))),
    ns?h('ul',{class:'om-near'},ns.near.map(li)):h('p',{class:'om-loading'},'…'),
    h('p',{class:'om-legend'},t('Masofa — mahalla markazidan to‘g‘ri chiziq bo‘yicha. Piyoda yo‘l bo‘yicha ko‘rsatkich yuqorida.','Расстояние — по прямой от центра махалли. Показатель по пешему маршруту — выше.','Distance is a straight line from the mahalla centre; the walking-route figures are above.')))),
  h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,t('Xaritada','На карте','On the map'))),h('div',{id:'omSchoolMap',class:'om-schoolmap'}),h('p',{id:'omRouteNote',class:'om-legend om-route-note',role:'status','aria-live':'polite'}),
   h('p',{class:'om-legend'},OMGlyph.icon('school','#C62828'),t(' mahalla ichidagi maktab · ',' школа в махалле · ',' school in the mahalla · '),OMGlyph.icon('school','#E0726E'),t(' yaqin atrofdagi maktab · ',' школа поблизости · ',' nearby school · '),h('span',{class:'om-route-key'}),t(' piyoda yo‘l (bosing — boshqa maktabgacha)',' пеший маршрут (нажмите на школу — маршрут к ней)',' walking route (click a school to route to it)'))),
  h('p',{class:'om-legend'},t(`Manba: Giga maktablar ro‘yxati (UNICEF–XEI), ${num(SCH.pts.length,0)} ta davlat umumta’lim maktabi: ${num(SCH.types[0],0)} ta umumiy o‘rta, ${num(SCH.types[1],0)} ta ixtisoslashtirilgan, ${num(SCH.types[2],0)} ta maktab-internat. Xususiy maktablar ro‘yxatga kirmagan.`,`Источник: реестр школ Giga (ЮНИСЕФ–МСЭ), ${num(SCH.pts.length,0)} государственных общеобразовательных школ: ${num(SCH.types[0],0)} общих, ${num(SCH.types[1],0)} специализированных, ${num(SCH.types[2],0)} интернатов. Частные школы в реестр не входят.`,`Source: the Giga school register (UNICEF–ITU), ${num(SCH.pts.length,0)} public schools: ${num(SCH.types[0],0)} general secondary, ${num(SCH.types[1],0)} specialised, ${num(SCH.types[2],0)} boarding. Private schools are not included.`),' ',
   h('a',{href:'/maktablar?lang='+lang},t('Maktablar sahifasi →','Страница «Школы» →','Schools page →')))];
}
function drawSchoolMap(){
 const el=document.getElementById('omSchoolMap');if(!el||!el.isConnected||!geometry||!SCH||SCH.error||!window.L)return;
 if(schoolMap){try{schoolMap.remove()}catch{}schoolMap=null;routeLayer=null}
 const ns=nearSchools(),poly=L.geoJSON(geometry,{style:{color:'#A3213D',weight:3,fillColor:'#A3213D',fillOpacity:.08}}),b=poly.getBounds();
 if(ns)for(const x of [...ns.inside,...ns.near])b.extend([x.p[1],x.p[0]]);
 schoolMap=L.map(el,{scrollWheelZoom:false});schoolMap.fitBounds(b,{padding:[18,18],maxZoom:16});  // a view first, then the layers
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap · Giga'}).addTo(schoolMap);
 poly.addTo(schoolMap);
 if(ns){const cv=L.canvas({padding:.3,pane:'markerPane'});for(const x of [...ns.inside,...ns.near])OMGlyph.marker([x.p[1],x.p[0]],{renderer:cv,glyph:'school',size:x.inside?11:9,fillColor:x.inside?'#C62828':'#E0726E'}).addTo(schoolMap).bindTooltip(x.p[2]!=null?'№'+x.p[2]:schoolLabel(x.p),{permanent:true,direction:'top',offset:[0,-10],className:'om-schtag'}).on('mouseover',function(){this.setTooltipContent(schoolLabel(x.p)+' · '+num(x.d,1)+' km')}).on('mouseout',function(){this.setTooltipContent(x.p[2]!=null?'№'+x.p[2]:schoolLabel(x.p))}).on('click',()=>drawRoutes([x]));
  drawRoutes([...ns.inside,...ns.near].sort((a,b)=>a.d-b.d).slice(0,3))}
}
// Walking routes on the OpenStreetMap road and path network, from the mahalla centre to the nearest schools.
// Asked from the visitor's browser of the FOSSGIS routing service (routing.openstreetmap.de, foot profile);
// only the two public points are sent. The route illustrates the walk; the indicator above is the model's average
// over where children live, so the two can differ.
const ROUTES={};let routeLayer=null,routeSeq=0;
async function walkRoute(c,p){const k=c.map(x=>x.toFixed(5)).join(',')+';'+p[0].toFixed(5)+','+p[1].toFixed(5);
 if(ROUTES[k])return ROUTES[k];
 try{const s=sessionStorage.getItem('om-rt:'+k);if(s)return ROUTES[k]=JSON.parse(s)}catch{}
 const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),9000);
 try{const r=await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/driving/${k}?overview=full&geometries=geojson`,{signal:ctl.signal});
  const j=await r.json();if(j.code!=='Ok'||!j.routes||!j.routes[0])return null;
  const o={km:j.routes[0].distance/1000,min:j.routes[0].duration/60,line:j.routes[0].geometry.coordinates.map(([x,y])=>[+y.toFixed(5),+x.toFixed(5)])};
  try{sessionStorage.setItem('om-rt:'+k,JSON.stringify(o))}catch{}return ROUTES[k]=o}
 catch{return null}finally{clearTimeout(tm)}}
async function drawRoutes(targets){
 const ns=nearSchools(),note=document.getElementById('omRouteNote');if(!ns||!schoolMap||!note)return;
 const seq=++routeSeq,map=schoolMap;note.textContent=t('Piyoda yo‘l hisoblanmoqda…','Строим пеший маршрут…','Finding walking routes…');
 const res=[];for(const x of targets){const r=await walkRoute(ns.c,x.p);if(seq!==routeSeq||map!==schoolMap)return;if(r)res.push([x,r])}
 if(routeLayer)routeLayer.remove();routeLayer=L.layerGroup().addTo(map);
 if(!res.length){note.textContent=t('Piyoda yo‘lni hozir chizib bo‘lmadi (yo‘nalish xizmati javob bermadi). Masofalar ro‘yxatda.','Сейчас не удалось построить маршрут (сервис маршрутов не ответил). Расстояния — в списке.','The walking route could not be drawn right now (the routing service did not answer). Distances are in the list.');return}
 L.circleMarker([ns.c[1],ns.c[0]],{radius:6,color:'#fff',weight:2,fillColor:'#1C2526',fillOpacity:1,pane:'markerPane'}).bindTooltip(t('Mahalla markazi','Центр махалли','Mahalla centre')).addTo(routeLayer);
 res.forEach(([x,r],i)=>{L.polyline(r.line,{color:'#fff',weight:i?6:8,opacity:.9}).addTo(routeLayer);
  L.polyline(r.line,{color:'#1C2526',weight:i?3:4.5,opacity:i?.55:.95,dashArray:i?'6 6':null}).bindTooltip(schoolLabel(x.p)+' · '+num(r.km,1)+' km · ~'+Math.round(r.min)+t(' daq. piyoda',' мин пешком',' min on foot'),{sticky:true}).addTo(routeLayer)});
 const [x0,r0]=res[0];
 note.replaceChildren(h('strong',null,schoolLabel(x0.p)+': '+num(r0.km,1)+' km '+t('piyoda yo‘l bo‘yicha','по пешему маршруту','by the walking route')+' (~'+Math.round(r0.min)+t(' daqiqa',' мин',' min')+')'),
  '; '+t(`to‘g‘ri chiziqda ${num(x0.d,1)} km.`,`по прямой ${num(x0.d,1)} км.`,`${num(x0.d,1)} km in a straight line.`),
  res.length>1?' '+res.slice(1).map(([x,r])=>schoolLabel(x.p)+': '+num(r.km,1)+' km').join(' · ')+'.':'',
  h('br'),h('small',null,t('Yo‘l mahalla markazidan OpenStreetMap yo‘l va so‘qmoqlari bo‘yicha (FOSSGIS yo‘nalish xizmati). Yuqoridagi ko‘rsatkich bolalar yashaydigan joylar bo‘yicha o‘rtacha, shuning uchun farq qilishi mumkin.','Маршрут от центра махалли по дорогам и тропам OpenStreetMap (сервис маршрутов FOSSGIS). Показатель выше — среднее по местам проживания детей, поэтому может отличаться.','Route from the mahalla centre along OpenStreetMap roads and paths (FOSSGIS routing service). The indicator above averages over where children live, so it can differ.')))}
const yrs=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
// Population series r.wp, 2015-2035: official SIAT district totals to 1 January 2026, UN WPP 2024-based
// projection after; allocated to mahallas (SIAT publishes no mahalla population).
const POPY=y=>R().wp?R().wp[y-2015]:null;
const POPNOTE=()=>t('2015–{{OY}}: Statistika agentligining tuman bo‘yicha rasmiy aholi soni (1-yanvar), mahallalarga taqsimlangan. {{OY1}}–2035 (binafsha): BMT WPP 2024 asosidagi prognoz. Mahallalar bo‘yicha rasmiy aholi soni e’lon qilinmaydi.','2015–{{OY}}: официальная численность населения района (Агентство статистики, на 1 января), распределённая по махаллям. {{OY1}}–2035 (фиолетовый): прогноз на основе WPP 2024 ООН. Официальная численность по махаллям не публикуется.','2015–{{OY}}: official district population (Statistics Agency, 1 January), allocated to mahallas. {{OY1}}–2035 (purple): projection based on UN WPP 2024. Official population is not published at mahalla level.');
// Scenario figures are shown rounded ("about 3,500 under this scenario"); the exact model value stays in the title.
function approx(v){if(v==null)return '—';const k=v>=10000?1000:v>=1000?100:10;return num(Math.round(v/k)*k,0)}
function projCard(y){const v=POPY(y),b=POPY(OY);return h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,t(`Aholi prognozi, ${y}`,`Прогноз населения, ${y}`,`Population projection, ${y}`)),badge('scenario')),
 h('p',{class:'om-value',title:v==null?null:t('Model qiymati: ','Значение модели: ','Model value: ')+num(v,0)},v==null?'—':t(`taxminan ${approx(v)} kishi (ssenariy)`,`около ${approx(v)} чел. (сценарий)`,`about ${approx(v)} people under this scenario`)),h('p',{class:'om-meta'},b?t('{{OY}}-yilga nisbatan ','к {{OY}} г. ','vs {{OY}} ')+(v>=b?'+':'')+num(100*(v/b-1))+'%':''),
 h('p',{class:'om-legend'},t('BMT WPP 2024 (o‘rta variant) + tumandagi rasmiy tendensiya','WPP 2024 ООН (средний вариант) + официальная тенденция района','UN WPP 2024 (medium variant) + the district’s official trend')))}

function tabContent(){
 const r=R(),list=g=>M.indicators.map((ind,i)=>[ind,i]).filter(([ind])=>ind.group===g&&!ind.hidden).map(([,i])=>i);
 const grid=(...cards)=>h('div',{class:'om-grid'},cards);
 if(tab==='demo'){const sat=['ghsl_population_2025','ghsl_population_change'].map(ki);
  const g=r.wp&&window.OMGrowth?OMGrowth({years:yrs(2015,2035),estimated:true,values:r.wp,official:OY,title:t(`${r.name}: aholi soni, 2015–2035`,`${r.name}: население, 2015–2035`,`${r.name}: population, 2015–2035`),t,num,note:t('Mahalla raqamlari tumanning rasmiy aholisini taqsimlash yo‘li bilan olingan baho.','Цифры махалли — оценка, распределённая из официального итога района.','Mahalla figures are estimates allocated from the official district total.')}):null;
  return [g||'',
   grid(card(ki('population_2026_conditional')),...list('demo').filter(i=>i!==ki('population_2026_conditional')&&!sat.includes(i)).map(i=>card(i))),
   h('details',{class:'om-alt'},h('summary',null,t('Muqobil baho: sun’iy yo‘ldosh modeli (GHSL)','Альтернативная оценка: спутниковая модель (GHSL)','Alternative estimate: satellite model (GHSL)')),
    h('p',{class:'om-note'},t('GHSL aholi sonini binolarning joylashuviga qarab modellashtiradi va rasmiy statistikaga bog‘lanmagan, shuning uchun uning natijasi yuqoridagi rasmiy raqamdan farq qilishi mumkin. Asosiy ko‘rsatkich sifatida yuqoridagi raqamdan foydalaning.','GHSL моделирует население по застройке и не привязан к официальной статистике, поэтому его численность и динамика могут отличаться от официального распределённого значения выше. В качестве основного показателя используйте значение выше.','GHSL models population from built-up area and is not tied to official statistics, so its count and change can differ from the official allocated figure above. Use the figure above as the main indicator.')),
    grid(...sat.map(i=>card(i))))];}
 if(tab==='services')return [
  h('p',{class:'om-note'},t('Maktablargacha piyoda yo‘l va eng yaqin maktablar — “Maktablar” bo‘limida.','Пеший путь до школ и ближайшие школы — во вкладке «Школы».','Walking routes to school and the nearest schools are in the Schools tab.'),' ',h('a',{href:'#tab=schools',onclick:e=>{e.preventDefault();tab='schools';history.replaceState(null,'','#tab=schools');render()}},t('Ochish →','Открыть →','Open →'))),
  window.OMCareProfile?.({h,t,lang,get,ID,c:geometry&&centre(geometry.geometry),kmDist}),healthCard(),nearClinics(),
  h('p',{class:'om-note'},t('Bog‘cha va jamoat transporti bekatlarigacha piyoda masofa ko‘rsatilmaydi: OpenStreetMap’da ~37 ming bog‘chadan taxminan 2 200 tasi bor, bekatlar sonini tekshirish uchun esa rasmiy ma’lumot yo‘q. Masofa xaritadagi bo‘shliqlarni o‘lchab qo‘ygan bo‘lardi.','Пешая доступность детских садов и остановок общественного транспорта не показывается: в OpenStreetMap около 2 200 из ~37 тысяч детских садов, а для остановок нет официального числа для проверки карты. Расстояние измеряло бы пробелы карты.','Walking distance to kindergartens and public-transport stops is not shown: OpenStreetMap holds about 2,200 of roughly 37,000 kindergartens, and there is no official count of stops to check the map against. Distances would measure gaps in the map.'),' ',h('a',{href:'/metodologiya?lang='+lang+'#limits'},t('Batafsil →','Подробнее →','Details →'))),
  h('p',null,h('a',{href:mapLink()},t('Maktablar, tibbiyot muassasalari, bog‘chalar va jamoat transporti bekatlari xaritada →','Школы, медицинские учреждения, детские сады и остановки общественного транспорта на карте →','Schools, health facilities, kindergartens and public transport stops on the map →')))];
 if(tab==='env')return [grid(...list('env').map(i=>card(i)),seriesCard(pick(M.history[1].label)+' · 2021–2025',r.hist[1],M.history[1].years,'index',M.history[1].source,null,'satellite'))];
 if(tab==='climate')return [grid(...list('climate').map(i=>card(i)),seriesCard(pick(M.history[0].label)+' · 2021–2025',r.hist[0],M.history[0].years,'days',M.history[0].source,null,'model'),seriesCard(pick(M.history[2].label)+' · 2021–2025',r.hist[2],M.history[2].years,'mm',M.history[2].source,null,'model'))];
 if(tab==='kids')return kidsTab();
 if(tab==='schools')return schoolsTab();
 if(tab==='hazard')return [grid(airCard(),...list('hazard').map(i=>card(i)))];
 if(tab==='district')return [h('p',{class:'om-note'},t('Bu ko‘rsatkichlar tuman bo‘yicha bitta qiymat va tumandagi barcha mahallalarda bir xil. Bu mahalla statistikasi emas.','Это одно значение на район, одинаковое для всех его махаллей. Не статистика махалли.','One value per district, identical for every mahalla in it. Not mahalla statistics.')),grid(tradeCard(),...list('district').map(i=>card(i)))];
 if(tab==='future')return [h('p',{class:'om-note'},t('Aholi prognozi: tumanning rasmiy aholisi ({{OY}}-yil 1-yanvar) BMTning “World Population Prospects 2024” (o‘rta variant) bo‘yicha respublika o‘sishi va tumandagi {{TY}}–{{OY}}-yillar rasmiy tendensiyasiga qarab davom ettirilgan, so‘ng mahallalarga taqsimlangan. Iqlim ko‘rsatkichlari — ssenariy, aniq prognoz emas.','Прогноз населения: официальная численность района (1 января {{OY}} г.) продлена по темпам роста страны из «World Population Prospects 2024» ООН (средний вариант) и официальной тенденции района за {{TY}}–{{OY}} гг., затем распределена по махаллям. Климатические показатели — сценарии, а не точный прогноз.','Population projection: the district’s official population (1 January {{OY}}) is carried forward along the national growth path of the UN World Population Prospects 2024 (medium variant) and the district’s official {{TY}}–{{OY}} trend, then allocated to mahallas. Climate indicators are scenarios, not forecasts.')),
  grid(r.wp&&projCard(2030),r.wp&&projCard(2035),...list('future').map(i=>card(i)))];
 return [h('p',{class:'om-note'},t('E’lon qilingan 28 ta ko‘rsatkich manbalari. Yana 7 ta tajribaviy ko‘rsatkich tekshiruv yakunlangunga qadar e’lon qilinmaydi.','Источники 28 опубликованных показателей. Ещё 7 экспериментальных показателей не публикуются до завершения валидации.','Sources for the 28 published indicators. A further seven experimental indicators are withheld pending validation.')),
  h('div',{class:'om-table-wrap'},h('table',{class:'om-table'},h('thead',null,h('tr',null,[t('Ko‘rsatkich','Показатель','Indicator'),t('Qiymat','Значение','Value'),t('Davr','Период','Period'),t('Ma’lumot turi','Тип данных','Evidence'),t('Manba','Источник','Source')].map(x=>h('th',null,x)))),
  h('tbody',null,M.indicators.map((ind,i)=>h('tr',null,h('td',null,pick(ind.label)),h('td',null,r.v[i]==null?pick(STATUS[r.st[i]]):fmt(r.v[i],ind.unit)),h('td',null,ind.period),h('td',null,badge(badgeKind(ind))),h('td',{class:'om-small'},ind.archive+' / '+ind.member))))))];
}
function mapLink(){return '/xarita?'+new URLSearchParams({lang,m:ID})}

// ---------- overview: big map, plain headline figures, weak and strong signals ----------
// Which way is unfavourable for each indicator (+1: higher is worse, -1: lower is worse). Others are descriptive.
const DIRECTION={landsat_summer_lst:1,modis_summer_lst_2025:1,annual_hot_days_2025:1,climatic_water_deficit_baseline:1,fine_mineral_dust:1,saline_crop_share:1,flood_both_model_population:1,district_unemployment:1,
 sentinel_vegetation_fraction:-1,vegetation_change:-1,modis_ndvi_2025:-1,aral_distance:-1,pdsi_2024:-1,rain_anomaly_2025:-1,district_wage:-1,district_enterprise_density:-1,district_housing_water:-1};
const TAB_OF={env:'env',climate:'climate',hazard:'hazard',district:'district'};
let FC=null,bigMap=null;
function districtRank(){
 const rows=Object.entries(D.mahallas).filter(([,r])=>r[14]===0).map(([id,r])=>{const p=r[11]?r[11][OY-2015]:null;return {id,p,d:p!=null&&r[5]?p/r[5]:null}});
 const rank=(k)=>{const ok=rows.filter(x=>x[k]!=null).sort((a,b)=>b[k]-a[k]);const j=ok.findIndex(x=>x.id===ID);return j<0?null:[j+1,ok.length]};
 return {pop:rank('p'),dens:rank('d')};
}
function overview(){
 const r=R(),p26=POPY(OY),p21=POPY(OY-5),p35=POPY(2035),dens=p26!=null&&r.area?p26/r.area:null,rk=districtRank();

 const ch=p21>0&&p26!=null?100*(p26/p21-1):null;
 const fact=(label,value,note,big)=>h('div',{class:'om-fact'+(big?' om-fact-big':'')},h('span',null,label),h('strong',null,value),note?h('small',null,note):null);
 const rankNote=x=>x?t(`tumandagi ${x[1]} ta mahalla orasida ${x[0]}-o‘rin`,`${x[0]}-е место в районе из ${x[1]}`,`#${x[0]} of ${x[1]} in the district (screened)`):null;
 return h('section',{class:'om-overview'},
  h('div',{class:'om-bigmap-wrap'},h('div',{id:'omBigMap',class:'om-bigmap',role:'img','aria-label':t('Mahalla va tumandagi qo‘shni mahallalar xaritasi','Карта махалли и соседних махаллей района','Map of the mahalla and neighbouring mahallas in the district')}),
   h('p',{class:'om-bigmap-hint'},t('Qizil chegara — shu mahalla. Qo‘shni mahallani bosib, uning pasportini oching.','Красная граница — эта махалля. Нажмите на соседнюю махаллю, чтобы открыть её паспорт.','Red outline: this mahalla. Click a neighbouring mahalla to open its passport.')),h('p',{class:'om-bigmap-hint om-pieces',id:'omPieces',hidden:true})),
  h('div',{class:'om-facts-col'},
   fact(t('Mahallaning taxminiy aholisi, {{OY}}','Оценка населения махалли, {{OY}}','Estimated mahalla population, {{OY}}'),p26==null?'—':num(p26,0),[ch==null?null:h('b',null,'{{OY5}}–{{OY}} · '+(ch>0?'+':'')+num(ch,1)+'%'),ch==null?null:h('br'),t('kishi · tumanning rasmiy aholisidan','человек · из официального итога района','people · from the official district total')+(rk.pop?' · '+rankNote(rk.pop):'')],true),
   h('div',{class:'om-facts-row'},
    fact(t('Maydoni','Площадь','Area'),r.area==null?'—':num(r.area,2)+' km²'),
    fact(t('Aholi zichligi','Плотность населения','Population density'),dens==null?'—':num(dens,0),t('kishi / km²','чел. / км²','people / km²')+(rk.dens?' · '+rankNote(rk.dens):''))),
   h('div',{class:'om-facts-row'},
    window.OMWeather({h,t,num,fact,point:()=>geometry&&centre(geometry.geometry)}),
    fact(t('Prognoz, 2035 (ssenariy)','Прогноз, 2035 (сценарий)','Projection, 2035 (scenario)'),p35==null?'—':'≈ '+approx(p35),t(`kishi, shu ssenariy bo‘yicha (model: ${p35==null?'—':num(p35,0)})`,`человек при этом сценарии (модель: ${p35==null?'—':num(p35,0)})`,`people under this scenario (model: ${p35==null?'—':num(p35,0)})`))),
   airFact(fact),
   h('p',{class:'om-facts-src'},t('Aholi: Statistika agentligining tuman bo‘yicha rasmiy ma’lumoti, mahallalarga taqsimlangan; 2035 — BMT WPP 2024 asosida. ','Население: официальный итог района (Агентство статистики), распределённый по махаллям; 2035 — на основе WPP 2024 ООН. ','Population: official district total (Statistics Agency) allocated to mahallas; 2035 based on UN WPP 2024. '),
    h('a',{href:'#tab=sources',onclick:e=>{e.preventDefault();tab='sources';render();document.querySelector('.om-tabs')?.scrollIntoView({behavior:'smooth'})}},t('Manbalar →','Источники →','Sources →')))));
}
// What each section of indicators is for (shown on the section cards above the detail view).
const PURPOSE={demo:['Aholi soni, o‘sishi va qurilish — rejalashtirish asosi','Численность, рост и застройка — основа планирования','Population, growth and built-up area: the basis for planning'],
 schools:['7–13 yoshli bolalarning maktabga piyoda yo‘li','Пеший путь до школы для детей 7–13 лет','Walking routes to school for children aged 7–13'],
 kids:['3–5 yoshli bolalar va bog‘chaga ehtiyoj','Дети 3–5 лет и потребность в детских садах','Children aged 3–5 and the need for kindergartens'],
 services:['Tibbiyot muassasalari va xizmatlargacha masofa','Близость медучреждений и услуг','Proximity to health facilities and services'],
 env:['Yer yuzasi harorati va ko‘kalamzorlik','Температура поверхности и зелёный покров','Surface heat and green cover'],
 climate:['Issiq kunlar, yog‘in va suv tanqisligi','Жаркие дни, осадки и дефицит воды','Hot days, rainfall and water deficit'],
 hazard:['Chang, sho‘rlanish, suv toshqini, Orol ta’siri','Пыль, засоление, паводки, влияние Арала','Dust, salinity, floods and the Aral Sea'],
 district:['Ish haqi, ishsizlik, korxonalar, suv (tuman)','Зарплата, безработица, предприятия, вода (район)','Wages, unemployment, firms, water (district)'],
 future:['2030–2035-yillar aholi prognozi va issiq kunlar','Прогноз населения и жаркие дни 2030–2035','Population projection and hot days to 2035'],
 sources:['Har bir raqamning manbasi, davri va turi','Источник, период и тип каждой цифры','Source, period and type of every figure']};
function tabCount(k){if(k==='sources')return M.indicators.length;return M.indicators.filter(i=>i.group===k&&!i.hidden).length}
// Indicator sections grouped by the themes development programmes screen mahallas on
// (e.g. infrastructure gaps, vulnerability, economic potential); every section stays, only the order changes.
const THEMES=[
 ['people',['Aholi va turar joy','Население и расселение','People and settlement'],['Bu yerda qancha odam yashaydi va soni qanday o‘zgarmoqda — har qanday investitsiya rejasining asosi','Сколько людей живёт и как меняется — основа любого плана инвестиций','How many people live here and how that is changing: the basis of any investment plan'],['demo']],
 ['services',['Asosiy xizmatlar','Базовые услуги','Basic services'],['Maktab, bog‘cha va tibbiyot muassasalarigacha masofa — infratuzilmadagi bo‘shliqlar','Доступ к школам, детским садам и медпомощи — пробелы инфраструктуры','Access to schools, kindergartens and health care: infrastructure gaps'],['schools','kids','services']],
 ['climate',['Iqlim xavfi va bardoshlilik','Климатические риски и устойчивость','Climate risk and resilience'],['Issiqlik, qurg‘oqchilik, yog‘in, ko‘kalamzorlik va 2035-yil ssenariylari — moslashish ehtiyoji','Жара, засуха, осадки, зелёный покров и сценарии 2035 — потребность в адаптации','Heat, drought, rainfall, green cover and 2035 scenarios: adaptation needs'],['env','climate','future']],
 ['hazards',['Atrof-muhit xavflari','Экологические угрозы','Environmental hazards'],['Chang, sho‘rlanish, suv toshqini va Orol dengizi ta’siri','Пыль, засоление, паводки и влияние Аральского моря','Dust, salinity, flooding and the Aral Sea'],['hazard']],
 ['economy',['Iqtisodiy sharoit','Экономические условия','Economic conditions'],['Ish haqi, ishsizlik, korxonalar va suv ta’minoti — tuman bo‘yicha','Зарплата, безработица, предприятия и водоснабжение — на уровне района','Wages, unemployment, firms and water supply, at district level'],['district']]];
const THEME_OF={demo:'people',schools:'services',kids:'services',services:'services',env:'climate',climate:'climate',future:'climate',hazard:'hazards',district:'economy'};
function themeNav(){
 const lab=Object.fromEntries(TABS);
 const card=k=>{const n=tabCount(k);return h('a',{href:'#tab='+k,'aria-current':tab===k?'page':null,onclick:e=>{e.preventDefault();tab=k;history.replaceState(null,'','#tab='+k);render()}},h('strong',null,pick(lab[k])),h('span',null,pick(PURPOSE[k])),n?h('small',null,t(`${n} ta ko‘rsatkich`,`показателей: ${n}`,`${n} indicators`)):null)};
 const group=([key,title,why,tabs])=>h('section',{class:'om-theme om-theme-'+key},h('h3',null,pick(title)),h('p',null,pick(why)),h('div',{class:'om-tabcards'},tabs.map(card)));
 const extra=THEMES.filter(x=>['climate','hazards'].includes(x[0]));
 return h('nav',{class:'om-tabs om-themes','aria-label':t('Pasport bo‘limlari','Разделы паспорта','Passport sections')},
  THEMES.filter(x=>!extra.includes(x)).map(group),
  h('details',{class:'om-research',open:extra.some(x=>x[3].includes(tab))},
   h('summary',null,t('Iqlim, sun’iy yo‘ldosh va erta ogohlantirish','Климат, спутниковые данные и раннее предупреждение','Climate, satellite data and early warning')),
   h('div',{class:'om-research-grid'},extra.map(group)),row[14]===0?signalsPanel():''),
  h('div',{class:'om-theme-src om-tabcards'},card('sources')));
}
// Indicators measured against a reference (zero = normal): a value on the unfavourable side of the reference is
// never listed as a strength, however it ranks nationally, and the reference is named beside the value.
const SIGNED={rain_anomaly_2025:['1991–2020-yillar me’yoriga nisbatan','к норме 1991–2020 гг.','vs the 1991–2020 normal'],pdsi_2024:['0 — odatdagi namlik','0 — обычная влажность','0 = normal moisture'],vegetation_change:['2019–20 bilan solishtirganda','по сравнению с 2019–20','vs 2019–20']};
// District statistics as context: one value for the whole district, ranked among distinct districts (each counted
// once), never among mahallas and never used to order mahallas within a district.
function districtContext(){
 const r=R(),dn=district()[0],items=M.indicators.map((ind,i)=>({ind,i})).filter(x=>x.ind.group==='district'&&!x.ind.hidden&&r.v[x.i]!=null);
 if(!items.length)return null;
 const pos=x=>{const dir=DIRECTION[x.ind.key],p=r.pct[x.i],n=(M.dist[x.i+'|all|N']||[])[5];if(p==null||!dir)return null;
  const bad=dir>0?p:100-p;return bad>=80?t(`Respublikadagi eng noqulay ${Math.max(1,100-bad)}% tuman qatorida`,`Среди ${Math.max(1,100-bad)}% наименее благоприятных районов страны`,`Among the least favourable ${Math.max(1,100-bad)}% of districts`)+(n?t(` (${n} ta tumandan)`,` (из ${n})`,` (of ${n})`):''):bad<=20?t(`Respublikadagi eng qulay ${Math.max(1,bad)}% tuman qatorida`,`Среди ${Math.max(1,bad)}% наиболее благоприятных районов`,`Among the most favourable ${Math.max(1,bad)}% of districts`)+(n?t(` (${n} ta tumandan)`,` (из ${n})`,` (of ${n})`):''):null};
 return h('section',{class:'om-panel om-dctx'},h('h2',null,t(`${dn}ning iqtisodiy holati`,`Экономический контекст: ${dn}`,`Economic context of ${dn}`)),
  h('p',{class:'om-fine'},t('Bu raqamlar butun tuman uchun bitta: mahallaning o‘z ko‘rsatkichi emas. Ular tumanlar orasida solishtiriladi va mahallalarni tartiblashda ishlatilmaydi.','Эти цифры одни на весь район и не являются показателями махалли. Они сравниваются между районами и не используются для упорядочения махаллей.','These figures are one value for the whole district, not statistics of the mahalla. They are compared across districts and are not used to order mahallas.')),
  h('ul',{class:'om-dctx-list'},items.map(x=>{const med=median(x.i,'N'),p=pos(x);return h('li',null,h('span',null,pick(x.ind.label),info(x.ind.key,pick(x.ind.label))),h('strong',null,fmt(r.v[x.i],x.ind.unit)),
   h('small',null,[p,med==null?null:t('tumanlar medianasi ','медиана районов ','median district ')+fmt(med,x.ind.unit),tx(x.ind,'period')].filter(Boolean).join(' · ')))})),
  h('p',null,h('a',{href:'/tuman/'+CODE+'?lang='+lang},t('Tuman sahifasi: statistika va tashqi savdo →','Страница района: статистика и внешняя торговля →','District page: statistics and foreign trade →'))))}
function signalsPanel(){
 const r=R(),items=[];
 // Only the mahalla's own estimates are ranked among mahallas. District statistics (group 'district') carry one
 // value for every mahalla of the district, so they are shown apart, ranked among districts (districtContext).
 M.indicators.forEach((ind,i)=>{const dir=DIRECTION[ind.key];if(!dir||ind.hidden||ind.group==='district'||r.v[i]==null||r.pct[i]==null)return;
  const bad=dir>0?r.pct[i]:100-r.pct[i],side=SIGNED[ind.key]?Math.sign(r.v[i])*-dir:0;items.push({i,ind,bad,side})});
 const weak=items.filter(x=>x.bad>=80).sort((a,b)=>b.bad-a.bad).slice(0,5),strong=items.filter(x=>x.bad<=20&&x.side>=0).sort((a,b)=>a.bad-b.bad).slice(0,4);
 const go=g=>e=>{e.preventDefault();tab=TAB_OF[g]||'demo';history.replaceState(null,'','#tab='+tab);render();document.querySelector('.om-tabs')?.scrollIntoView({behavior:'smooth'})};
 const line=(x,weakSide)=>{const share=Math.max(1,weakSide?100-x.bad:x.bad),isD=false,med=median(x.i,'D'),ref=SIGNED[x.ind.key];
  return h('li',null,h('a',{href:'#tab='+(TAB_OF[x.ind.group]||'demo'),onclick:go(x.ind.group)},
   h('span',{class:'om-sig-name'},pick(x.ind.label),' ',h('em',{class:'om-sig-theme om-theme-'+THEME_OF[x.ind.group]},pick(THEMES.find(z=>z[0]===THEME_OF[x.ind.group])[1]))),h('strong',{class:'om-sig-val'},fmt(r.v[x.i],x.ind.unit),ref?h('small',null,' '+pick(ref)):null),
   h('span',{class:'om-sig-pos'},weakSide?t(`Respublikadagi eng noqulay ${share}% mahalla qatorida`,`Среди ${share}% наименее благоприятных махаллей страны`,`Among the least favourable ${share}% of mahallas nationally`):t(`Respublikadagi eng qulay ${share}% mahalla qatorida`,`Среди ${share}% наиболее благоприятных махаллей страны`,`Among the most favourable ${share}% of mahallas nationally`),
    med==null?'':' · '+(isD?t('respublika medianasi ','медиана по стране ','national median '):t('tuman medianasi ','медиана района ','district median '))+fmt(med,x.ind.unit)),
   h('span',{class:'om-sig-bar','aria-hidden':'true'},h('i',{style:`left:${x.bad}%`}))))};
 const flags=M.signals.map((sg,b)=>[sg,r.flags>>b&1]).filter(([,on])=>on);
 return h('section',{class:'om-signalsec'},
  h('div',{class:'om-signalsec-head'},h('h2',null,t('Mahalla holati: zaif va kuchli tomonlar','Состояние махалли: слабые и сильные стороны','Mahalla profile: weak and strong points')),
   h('p',null,t('Har bir ko‘rsatkich bo‘yicha mahalla respublikadagi barcha mahallalar bilan solishtiriladi, yonida tuman medianasi ko‘rsatiladi. Bu ro‘yxat dastlabki saralash uchun: u sababni ko‘rsatmaydi, joyida tekshirish kerak.','По каждому показателю махалля сравнивается со всеми махаллями страны, рядом — медиана района. Список служит для скрининга: он не указывает причин и требует проверки на месте.','Each indicator compares this mahalla with every mahalla in the country, alongside the district median. The list is for screening: it does not show causes and needs checking on the ground.'),' ',h('a',{href:'/qollanma?lang='+lang+'#t-weak'},t('Bu nimani anglatadi?','Что это значит?','What does this mean?'))),h('p',{class:'om-sig-key'},h('span',null,t('qulay','благоприятно','favourable')),h('i',{'aria-hidden':'true'}),h('span',null,t('noqulay','неблагоприятно','unfavourable')))),
  h('div',{class:'om-signalsec-grid'},
   h('div',{class:'om-sig om-sig-weak'},h('h3',null,t('E’tibor talab qiladi','Требует внимания','Needs attention')),
    weak.length?h('ul',null,weak.map(x=>line(x,true))):h('p',{class:'om-sig-none'},t('Respublikadagi eng noqulay 20 foizga kiradigan ko‘rsatkich yo‘q.','Нет показателей в худших 20% по стране.','No indicator falls in the least favourable 20% nationally.'))),
   h('div',{class:'om-sig om-sig-strong'},h('h3',null,t('Kuchli tomonlar','Сильные стороны','Strengths')),
    strong.length?h('ul',null,strong.map(x=>line(x,false))):h('p',{class:'om-sig-none'},t('Respublikadagi eng qulay 20 foizga kiradigan ko‘rsatkich yo‘q.','Нет показателей в лучших 20% по стране.','No indicator falls in the most favourable 20% nationally.')))),
  h('div',{class:'om-sig-ew'+(flags.length?' is-on':'')},h('strong',null,t('Erta ogohlantirish: ','Раннее предупреждение: ','Early warning: ')+(flags.length?flags.length+' / '+M.signals.length:t('signal yo‘q','сигналов нет','no signals'))),
   flags.length?h('span',null,flags.map(([sg])=>pick(sg.label)).join(' · ')):h('span',null,t(`${M.signals.length} ta ekologik ogohlantirish signalidan birortasi ham yo‘q.`,`Ни один из ${M.signals.length} сигналов экологической нагрузки не наблюдается.`,`None of the ${M.signals.length} environmental pressure signals is present.`)),
   h('a',{href:'/ogohlantirish?lang='+lang},t('Signallar haqida →','О сигналах →','About the signals →'))));
}
// Label goes on the largest piece; pieces of at least 5% of its size lying over ~300 m away are counted as separate.
function pieces(g){const polys=g.type==='MultiPolygon'?g.coordinates:[g.coordinates];
 const ar=r=>{let a=0;for(let k=0,j=r.length-1;k<r.length;j=k++)a+=(r[j][0]+r[k][0])*(r[j][1]-r[k][1]);return Math.abs(a/2)};
 const bb=r=>r.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[1e9,1e9,-1e9,-1e9]);
 const P=polys.map(q=>({a:ar(q[0]),b:bb(q[0])})).sort((x,y)=>y.a-x.a),m=P[0];
 const gap=(u,v)=>Math.max(0,Math.max(u[0],v[0])-Math.min(u[2],v[2]),Math.max(u[1],v[1])-Math.min(u[3],v[3]));
 const far=P.slice(1).filter(q=>q.a>=.05*m.a&&gap(q.b,m.b)>.003).length;
 const r=polys.find(q=>ar(q[0])===m.a)[0];let cx=0,cy=0,A=0;for(let k=0,j=r.length-1;k<r.length;j=k++){const c=r[j][0]*r[k][1]-r[k][0]*r[j][1];A+=c;cx+=(r[j][0]+r[k][0])*c;cy+=(r[j][1]+r[k][1])*c}
 return {at:A?[cy/(3*A),cx/(3*A)]:[(m.b[1]+m.b[3])/2,(m.b[0]+m.b[2])/2],far}}
function drawBigMap(){
 const el=document.getElementById('omBigMap');if(!el||!window.L||!FC)return;
 if(bigMap)bigMap.remove();
 bigMap=L.map(el,{scrollWheelZoom:false,attributionControl:true});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(bigMap);
 let mine=null;
 L.geoJSON(FC,{style:f=>String(f.properties.id)===ID?{color:'#A3213D',weight:3.5,fillColor:'#A3213D',fillOpacity:.12}:{color:'#55605D',weight:1,opacity:.7,fillColor:'#FBFAF5',fillOpacity:.15},
  onEachFeature:(f,l)=>{const id=String(f.properties.id);if(id===ID){mine=l;return}
   l.bindTooltip(f.properties.name||id,{sticky:true});l.on('mouseover',()=>l.setStyle({fillOpacity:.22}));l.on('mouseout',()=>l.setStyle({fillOpacity:.06}));
   l.on('click',()=>{location.href='/mahalla/'+id+'?lang='+lang})}}).addTo(bigMap);
 const ul=UNG?L.geoJSON(UNG,{interactive:false,style:{color:'#1C2526',weight:2.5,dashArray:'6 5',fill:false}}).addTo(bigMap):null;
 if(mine){mine.bringToFront();const pc=pieces(geometry.geometry||geometry);L.tooltip({permanent:true,direction:'center',className:'om-bigmap-label',interactive:false}).setLatLng(pc.at).setContent(R().name).addTo(bigMap);
  const pe=document.getElementById('omPieces');if(pe){pe.hidden=!pc.far;pe.textContent=pc.far?t(`Chegara ${pc.far+1} ta alohida bo‘lakdan iborat: manba ma’lumotida mahallaga bir-biridan uzoq yerlar ham kiritilgan. Xato deb o‘ylasangiz, «Xato haqida xabar berish» tugmasi orqali yozing.`,`Граница состоит из ${pc.far+1} отдельных частей: в исходных данных к махалле отнесены и удалённые участки. Если это ошибка, сообщите через «Сообщить об ошибке».`,`This boundary has ${pc.far+1} separate pieces: the source data assigns land some distance away to this mahalla. If that looks wrong, use “Report an error”.`):''}bigMap.fitBounds((ul||mine).getBounds(),{padding:[60,60],maxZoom:16})}
 bigMap.once('focus',()=>bigMap.scrollWheelZoom.enable());el.addEventListener('click',()=>bigMap.scrollWheelZoom.enable(),{once:true});
}
function side(){
 const r=R(),available=r.st.filter(x=>x===0).length;
 return h('aside',{class:'om-side'},
  h('section',{class:'om-panel'},h('h2',null,t('O‘xshash mahallalar','Похожие махалли','Similar mahallas')),
   h('p',{class:'om-small'},t('Aholi zichligi, qurilgan maydon ulushi va hajmi bo‘yicha eng o‘xshash beshta mahalla. O‘xshashlik faqat tavsif uchun, sabab-oqibat bog‘liqligini anglatmaydi.','Пять махаллей, наиболее сходных по плотности населения, доле застройки и площади. Сходство носит описательный характер и не предполагает причинно-следственной связи.','The five mahallas most similar in population density, built-up share and area. The similarity is descriptive and does not imply a causal relationship.')),
   r.peers.length?h('ol',{class:'om-peers'},r.peers.map(([pid,dist,name,code,chg])=>h('li',null,h('a',{href:'/mahalla/'+pid+'?lang='+lang},h('strong',null,name),' ',h('span',null,M.districts[code][0]+' · '+M.regions[M.districts[code][1]])),h('span',{class:'om-peer-val',title:t('Aholi o‘zgarishi, 2020–2025','Изменение населения 2020–25','Population change 2020–25')},chg==null?'—':(chg>0?'+':'')+num(chg)+'%')))):h('p',null,pick(STATUS[1]))),
  h('p',{class:'om-small om-side-guide'},t(`Ma’lumoti bor: ${r.v.length} ta ko‘rsatkichdan ${available} tasi. `,`Доступно: ${available} из ${r.v.length} показателей. `,`Available: ${available} of ${r.v.length} indicators. `),h('a',{href:'/qollanma?lang='+lang+'#terms'},t('Belgilar nimani anglatadi?','Что означают метки?','What do the labels mean?'))));
}
async function share(btn){
 const url=location.origin+'/mahalla/'+ID+'?lang='+lang;
 try{if(navigator.share){await navigator.share({title:document.title,url});return}await navigator.clipboard.writeText(url);btn.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied')}catch{prompt(t('Havola','Ссылка','Link'),url)}
}
// Navigation between mahallas: search across the whole country, region > district > mahalla selectors,
// and previous/next within the district. The national names index (~90 KB) loads only when it is used.
let NAMES=null,namesP=null,navEl=null,navLang=null;
const nnorm=x=>UZS.fold(x).replace(/[ʻʼ‘’'`\s.,-]/g,'');
const ensureNames=()=>namesP=namesP||get('/assets/atlas/names.json').then(n=>NAMES=n);
const mhref=id=>'/mahalla/'+encodeURIComponent(id)+'?lang='+lang+(new URLSearchParams(location.search).get('view')==='citizen'?'&view=citizen':'');
const byName=(a,b)=>a[1].localeCompare(b[1],loc());
const dname=()=>CODE?district()[0]:'';
function opts(sel,list,cur,ph){sel.replaceChildren(h('option',{value:''},ph),...list.map(([v,l])=>h('option',{value:v,selected:v===cur},l)))}
function navigator(){
 if(navEl&&navLang===lang)return navEl;navLang=lang;
 const sib=D?Object.entries(D.mahallas).map(([id,r])=>[id,r[0]]).sort(byName):[],i=sib.findIndex(x=>x[0]===ID),n=ID?sib.length:0;
 const prev=sib[(i-1+n)%n],next=sib[(i+1)%n];
 const res=h('ul',{class:'om-nsearch-res',id:'omNavRes'});
 const dn=c=>(M.districts[c]||[''])[0];
 const search=async e=>{const raw=e.target.value.trim(),q=nnorm(raw);res.replaceChildren();if(q.length<2)return;
  try{await ensureNames()}catch{res.append(h('li',{class:'om-nsearch-empty'},t('Qidiruv ro‘yxatini yuklab bo‘lmadi.','Не удалось загрузить список.','The search index could not be loaded.')));return}
  if(nnorm(e.target.value.trim())!==q)return;
  const hits=[],add=f=>{for(const r of NAMES){if(hits.length>=10)break;if(!hits.includes(r)&&f(r))hits.push(r)}};
  add(r=>String(r[0])===raw);add(r=>nnorm(r[1]).startsWith(q));add(r=>nnorm(r[1]).includes(q));add(r=>nnorm(UZS.place(dn(r[2]))).includes(q));
  res.append(...(hits.length?hits.map(r=>h('li',null,h('a',{href:mhref(r[0])},h('strong',null,r[1]),h('small',null,dn(r[2])+' · '+(M.regions[(M.districts[r[2]]||[])[1]]||''))))):[h('li',{class:'om-nsearch-empty'},t('Hech narsa topilmadi.','Ничего не найдено.','No matches.'))]))};
 const input=h('input',{type:'search',class:'om-nsearch-input',autocomplete:'off',spellcheck:'false','aria-controls':'omNavRes',
  placeholder:t('Istalgan mahallani nomi yoki tumani bo‘yicha qidiring','Найти любую махаллю по названию или району','Find any mahalla by name or district'),
  'aria-label':t('Mahallani qidirish','Поиск махалли','Search mahallas'),onfocus:()=>{ensureNames().catch(()=>{})},oninput:search,
  onkeydown:e=>{const a=res.querySelector('a');if(!a)return;if(e.key==='Enter'){e.preventDefault();location.href=a.href}else if(e.key==='ArrowDown'){e.preventDefault();a.focus()}}});
 res.addEventListener('keydown',e=>{const items=[...res.querySelectorAll('a')],k=items.indexOf(document.activeElement);if(k<0)return;
  if(e.key==='ArrowDown'&&k<items.length-1){e.preventDefault();items[k+1].focus()}else if(e.key==='ArrowUp'){e.preventDefault();(k?items[k-1]:input).focus()}else if(e.key==='Escape')input.focus()});
 const curReg=CODE?district()[1]:'';
 const regSel=h('select',{'aria-label':t('Hudud','Регион','Region')}),disSel=h('select',{'aria-label':t('Tuman yoki shahar','Район или город','District or city')}),mahSel=h('select',{'aria-label':t('Mahalla','Махалля','Mahalla')});
 const districtsOf=rk=>Object.entries(M.districts).filter(([,d])=>d[1]===rk).map(([c,d])=>[c,d[0]]).sort(byName);
 const fillMah=async code=>{if(!code){opts(mahSel,[],'',t('Mahalla…','Махалля…','Mahalla…'));return}
  if(code===CODE&&ID){opts(mahSel,sib,ID,'');return}
  opts(mahSel,[],'',t('Yuklanmoqda…','Загрузка…','Loading…'));
  try{await ensureNames()}catch{opts(mahSel,[],'',t('Yuklab bo‘lmadi','Не загружено','Could not load'));return}
  if(disSel.value!==code)return;
  opts(mahSel,NAMES.filter(r=>r[2]===code).map(r=>[String(r[0]),r[1]]).sort(byName),'',t('Mahallani tanlang…','Выберите махаллю…','Choose a mahalla…'))};
 opts(regSel,Object.entries(M.regions).sort(byName),curReg,t('Hudud…','Регион…','Region…'));
 opts(disSel,curReg?districtsOf(curReg):[],CODE||'',t('Tuman…','Район…','District…'));
 fillMah(CODE||'');
 regSel.addEventListener('change',()=>{opts(disSel,districtsOf(regSel.value),'',t('Tumanni tanlang…','Выберите район…','Choose a district…'));fillMah('')});
 disSel.addEventListener('change',()=>fillMah(disSel.value));
 mahSel.addEventListener('change',()=>{if(mahSel.value&&mahSel.value!==ID)location.href=mhref(mahSel.value)});
 const step=(x,dir)=>h('a',{class:'om-btn om-nstep',href:mhref(x[0]),rel:dir,'aria-label':(dir==='prev'?t('Oldingi','Предыдущая','Previous'):t('Keyingi','Следующая','Next'))+': '+x[1]},h('span',{class:'om-narrow','aria-hidden':'true'},dir==='prev'?'‹':'›'),h('span',{class:'om-nstep-name'},x[1]));
 navEl=h('section',{class:'om-navigator','aria-label':t('Mahallalarni ketma-ket ko‘rish','Навигация по махаллям','Browse mahallas')},
  h('div',{class:'om-ncascade'},regSel,disSel,mahSel),
  h('div',{class:'om-nsearch'},input,res),
  h('p',{class:'om-nmap'},h('a',{href:'/xarita?lang='+lang+(ID?'&m='+ID:'')},t('Yoki xaritadan tanlang: istalgan mahallani bosing →','Или выберите на карте: нажмите на любую махаллю →','Or pick on the map: click any mahalla →'))),
  n>1?h('div',{class:'om-nsteps'},step(prev,'prev'),h('span',{class:'om-npos'},t(`${dname()}: ${n} tadan ${i+1}-mahalla`,`${dname()}: ${i+1} из ${n}`,`${dname()}: ${i+1} of ${n}`)),step(next,'next')):null);
 return navEl}
function citizenSection(section,link){
 if(boundaryFailed&&['schools','services','kids'].includes(section))return h('p',{role:'alert'},t('Mahalla chegarasi yuklanmadi.','Граница махалли не загрузилась.','Could not load the mahalla boundary.'),' ',h('button',{class:'om-btn',onclick:()=>location.reload()},t('Qayta urinish','Повторить','Retry')));
 const loading=()=>h('p',{class:'om-loading'},t('Yuklanmoqda…','Загрузка…','Loading…'));
 const note=(uz,ru,en)=>h('p',{class:'om-note'},t(uz,ru,en));
 const map=(params)=>h('a',{class:'citizen-tile',href:link('/xarita',{m:ID,...params})},t('Xaritada ko‘rish','На карте','View on map'));
 const osm=(lat,lon)=>h('a',{href:'https://www.openstreetmap.org/?mlat='+encodeURIComponent(lat)+'&mlon='+encodeURIComponent(lon)+'#map=17/'+lat+'/'+lon,target:'_blank',rel:'noopener'},t('Xaritada ochish','Открыть на карте','Open on map'));
 const list=rows=>h('ul',{class:'citizen-list'},rows.map(x=>h('li',null,h('strong',null,x.name),x.inside?h('small',null,t('Mahalla ichida','В махалле','Inside the mahalla')):null,h('span',null,num(x.d,1)+' km'),x.addr?h('small',null,x.addr):null,osm(x.lat,x.lon))));
 const distance=()=>note('Masofa mahalla markazidan to‘g‘ri chiziq bo‘yicha.','Расстояние по прямой от центра махалли.','Straight-line distance from the mahalla centre.');
 const local=rows=>{
  const inside=rows.filter(x=>x.inside),nearby=rows.filter(x=>!x.inside);
  return [inside.length?list(inside):note('Mahalla ichida xaritada belgilanmagan.','Внутри махалли на карте ничего не отмечено.','None mapped inside this mahalla.'),
   nearby.length?h('details',{class:'local-nearby'},h('summary',null,t('Yaqin atrofda','Поблизости','Nearby')+' ('+nearby.length+')'),list(nearby)):null];
 };
 if(section==='schools'){tab='schools';if(!SCH){loadSchools();return loading()}if(SCH.error)return note('Maktablar ma’lumotlari yuklanmadi.','Не удалось загрузить школы.','School data could not be loaded.');const ns=geometry?nearSchools():null;if(!ns)return loading();const all=[...ns.inside,...ns.near.filter(x=>x.d<=1).slice(0,3)];return [map({places:'school'}),h('p',null,t('Xaritada belgilangan mahalla ichidagi maktablar','Школы на карте внутри махалли','Mapped schools inside the mahalla')+': '+ns.inside.length),all.length?local(all.map(x=>({name:schoolLabel(x.p),inside:x.inside,d:x.d,lat:x.p[1],lon:x.p[0]}))):note('Mahalla ichida yoki markazidan 1 km gacha xaritada maktab topilmadi.','В махалле и в радиусе 1 км от центра школы на карте не найдены.','No mapped school inside the mahalla or within 1 km of its centre.'),ns.near.some(x=>!all.includes(x))&&h('details',null,h('summary',null,t('Uzoqroq maktablarni ko‘rish','Показать более дальние школы','Show more schools')),list(ns.near.filter(x=>!all.includes(x)).map(x=>({name:schoolLabel(x.p),d:x.d,lat:x.p[1],lon:x.p[0]})))),distance(),note('Manba: Giga. Xususiy maktablar ro‘yxatga kirmagan.','Источник: Giga. Частные школы не включены.','Source: Giga. Private schools are not included.')]}
 if(section==='kids'){tab='kids';if(!KIDS){loadKids();return loading()}if(KIDS.error||!KIDS.row)return note('Bog‘chalar ma’lumotlari mavjud emas.','Данные о детсадах недоступны.','Kindergarten data unavailable.');const [,,lat,lon]=KIDS.row;if(!Number.isFinite(lat)||!Number.isFinite(lon))return note('Joylashuv ma’lumoti yo‘q.','Нет координат.','Location unavailable.');const candidates=KIDS.pts.map(p=>({name:p[3]||p[5]||t('Nomsiz','Без названия','Unnamed'),lat:p[0],lon:p[1],inside:!!geometry&&inPoly(p[1],p[0],geometry.geometry),d:kmDist([lon,lat],[p[1],p[0]])})).sort((a,b)=>a.d-b.d);if(!geometry)return loading();const near=[...candidates.filter(x=>x.inside),...candidates.filter(x=>!x.inside&&x.d<=1).slice(0,3)];return [map({places:'kg'}),near.length?local(near):note('Yaqinda xaritada bog‘cha topilmadi.','Поблизости детские сады на карте не найдены.','No mapped kindergarten found nearby.'),candidates.length>near.length&&h('details',null,h('summary',null,t('Boshqa yaqin bog‘chalar','Другие ближайшие детсады','More nearby kindergartens')),list(candidates.filter(x=>!near.includes(x)).slice(0,5))),distance(),note('Manba: OpenStreetMap. Ro‘yxat to‘liq emas; yaqinroq bog‘cha bo‘lishi mumkin.','Источник: OpenStreetMap. Список неполный; ближе могут быть другие сады.','Source: OpenStreetMap. Coverage is incomplete; closer kindergartens may exist.')]}
 if(section==='services'){tab='services';if(!HC){nearClinics();return loading()}if(HC.error)return note('Tibbiyot ma’lumotlari yuklanmadi.','Не удалось загрузить медучреждения.','Healthcare data could not be loaded.');if(!geometry)return loading();const c=centre(geometry.geometry),k=Object.fromEntries(HC.cols.map((x,i)=>[x,i]));if(!c)return note('Joylashuv ma’lumoti yo‘q.','Нет координат.','Location unavailable.');const rows=HC.rows.filter(r=>['family','clinic','doctors','hospital'].includes(r[k.group])&&Number.isFinite(r[k.lat])&&Number.isFinite(r[k.lon])).map(r=>({name:r[k.name]||t('Nomsiz muassasa','Без названия','Unnamed facility'),addr:r[k.addr],lat:r[k.lat],lon:r[k.lon],inside:inPoly(r[k.lon],r[k.lat],geometry.geometry),hospital:r[k.group]==='hospital',d:kmDist(c,[r[k.lon],r[k.lat]])})).sort((a,b)=>a.d-b.d);const near=[...rows.filter(x=>x.inside),...rows.filter(x=>!x.inside&&!x.hospital&&x.d<=3).slice(0,3),...rows.filter(x=>!x.inside&&x.hospital&&x.d<=5).slice(0,2)];return [map({health:'all'}),near.length?local(near):note('Belgilangan masofada xaritada muassasa topilmadi.','В пределах заданного расстояния медучреждения на карте не найдены.','No mapped facility found within the selected distances.'),distance(),note('OpenStreetMap: ro‘yxat to‘liq emas, muassasalar faoliyati tasdiqlanmagan.','OpenStreetMap: список неполный, работа учреждений не подтверждена.','OpenStreetMap: coverage is incomplete; facility operation is unverified.'),rows.length>near.length&&h('details',null,h('summary',null,t('Uzoqroq muassasalar','Более дальние учреждения','Show more facilities')),list(rows.filter(x=>!near.includes(x)).slice(0,5))),h('a',{class:'citizen-tile',href:link('/tibbiyot',{m:ID})},t('Barcha tibbiyot muassasalari','Все медучреждения','All healthcare facilities'))]}
 if(section==='budget')return budgetSlot();
 return note('Bu hisob-kitob tumanning rasmiy aholi soniga asoslangan.','Оценка основана на официальной численности населения района.','This estimate uses the official district population.');
}
function comparisonButton(){
 return h('a',{class:'om-btn om-compare-entry',href:compareHref(ID)},t('Mahallalarni taqqoslash','Сравнить махалли','Compare mahallas'));
}
function comparisonDetails(){
 const panel=h('details',{class:'om-research om-compare-details'},h('summary',null,t('O‘xshash mahallalar va tuman','Похожие махалли и район','Peer and district comparisons')));
 panel.addEventListener('toggle',()=>{if(panel.open&&panel.children.length===1)panel.append(side(),window.OMPeer?OMPeer({h,t,num},row):'',districtContext())});
 return panel;
}
function renderCitizen(app,r,dname,reg){
 const q=new URLSearchParams({lang,view:'citizen'}), section=new URLSearchParams(location.search).get('section')||'';
 const link=(path,params={},hash='')=>path+'?'+new URLSearchParams({...Object.fromEntries(q),...params})+hash;
 const self=s=>link('/mahalla/'+ID,{section:s});
 const groups=[['schools','Maktablar','Школы','Schools'],['kids','Bog‘chalar','Детские сады','Kindergartens'],['services','Tibbiyot','Медицина','Healthcare'],['budget','Ochiq budjet','Открытый бюджет','Open Budget'],['demo','Aholi','Население','Population']];
 const selected=groups.find(x=>x[0]===section),p=POPY(OY);
 const cards=h('div',{class:'citizen-grid'},groups.map(([k,...labels])=>h('a',{class:'citizen-tile',href:self(k)},t(...labels),' →')),h('a',{class:'citizen-tile',href:link('/xarita',{m:ID})},t('Xarita','Карта','Map'),' →'));
 const pro=h('a',{class:'citizen-tile citizen-pro',href:'/mahalla/'+ID+'?lang='+lang+'&view=professional'+(['schools','kids','services','demo'].includes(section)?'#tab='+section:'')},t('Batafsil tahlil','Подробный анализ','Detailed analysis'));
 const opened=new Set([...app.querySelectorAll('details[open]')].map(el=>el.querySelector('summary')?.textContent));
 app.replaceChildren(h('div',{class:'citizen-profile'},
 h('a',{href:selected?link('/mahalla/'+ID):link('/citizen')},selected?t('← Bo‘limlar','← Разделы','← Sections'):t('← Boshqa mahallani tanlash','← Выбрать другую махаллю','← Choose another mahalla')),
 h('h1',null,r.name),h('p',{class:'citizen-location'},M.regions[reg]+' · '+dname),
 mergedNote()||'',row[14]!==0?h('p',{class:'om-note'},t('Chegara aniqlashtirilishi kerak.','Граница требует проверки.','Boundary requires review.')):'',
 selected?h('section',{class:'citizen-section'},h('h2',null,t(...selected.slice(1))),section==='demo'?h('p',{class:'citizen-pop'},OY+': '+(p==null?'—':num(p,0))+' · '+t('taxminiy aholi','оценка населения','estimated population')):null,citizenSection(section,link)):
 cards,
 selected?null:h('details',null,h('summary',null,t('Qo‘shimcha ma’lumot','Дополнительно','More information')),comparisonButton(),pro),h('a',{href:'/haqida?lang='+lang},t('Manbalar va loyiha haqida','Источники и о проекте','Sources and about'))));
 for(const el of app.querySelectorAll('details'))if(opened.has(el.querySelector('summary')?.textContent))el.open=true;
}
function render(){
 document.documentElement.lang=lang==='kaa'?'kaa-Latn':lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;
 for(const b of document.querySelectorAll('.om-lang button'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 window.OMNav&&OMNav.render({lang,t,page:'passport',mahalla:ID,district:CODE});
 if(!row){document.getElementById('app').replaceChildren(h('p',null,t('Mahalla topilmadi.','Махалля не найдена.','Mahalla not found.')));return}
 const r=R(),[dname,reg]=district();
 document.title=r.name+' · '+dname+' · Ochiq Mahalla';
 const app=document.getElementById('app');
 if(new URLSearchParams(location.search).get('view')==='citizen'){renderCitizen(app,r,dname,reg);return;}
 const shareBtn=h('button',{type:'button',class:'om-btn om-btn-primary',onclick:e=>share(e.currentTarget)},t('Ulashish','Поделиться','Share'));
 const qr=h('img',{class:'om-qr',alt:t('Pasport QR-kodi','QR-код паспорта','Passport QR code'),src:'/qr?path='+encodeURIComponent('/mahalla/'+ID+'?lang='+lang),width:'96',height:'96'});
 const dl=(fmt,label)=>h('a',{class:'om-btn',href:'/download/'+fmt+'?'+new URLSearchParams({district:CODE,mahalla:ID,lang})},label);
 const facts=[t('maydon','площадь','area')+' '+(r.area==null?'—':num(r.area,2)+' km²'),r.scale?t('o‘simlik qoplami aniqligi','выборка растительности','vegetation sampling')+' '+r.scale+' m':null,r.repaired?t('chegara tuzatilgan','граница исправлена','boundary repaired'):null,CODE.includes('+')?t('birlashtirilgan tumanlar guruhi','объединённая группа районов','combined district group'):null].filter(Boolean);
 app.replaceChildren(
  h('section',{class:'om-hero'},h('div',null,
    backLink()||'',h('nav',{class:'om-crumbs','aria-label':t('Joylashuv','Расположение','Location')},h('a',{href:'/?lang='+lang},'O‘zbekiston'),' › ',h('a',{href:'/hudud/'+reg+'?lang='+lang},M.regions[reg]),' › ',h('a',{href:'/tuman/'+CODE+'?lang='+lang},dname)),
    h('h1',null,r.name),h('p',{class:'om-facts'},'ID '+ID+' · '+facts.join(' · '))),
   h('div',{class:'om-actions'},h('a',{class:'om-btn',href:'/investitsiya?report=1&lang='+lang+'&m='+ID},t('Investitsiya hisoboti','Инвестиционный отчёт','Planning report')),shareBtn,comparisonButton(),h('a',{class:'om-btn',href:mapLink()},t('Xaritada','На карте','On the map')))),
  h('details',{class:'profile-tools'},h('summary',null,t('Fayllar, QR-kod va ma’lumotlar sifati','Файлы, QR-код и качество данных','Files, QR code and data quality')),
   h('div',{class:'om-actions'},dl('pdf','PDF'),dl('xlsx','Excel'),dl('csv','CSV'),
    window.OMReport?h('button',{type:'button',class:'om-btn om-report-btn',onclick:e=>OMReport.open({place:r.name+', '+dname,id:ID,returnFocus:e.currentTarget})},t('Xato haqida xabar berish','Сообщить об ошибке','Report an error')):null,h('a',{href:'/sifat?lang='+lang+'&d='+encodeURIComponent(CODE)},t('Ma’lumotlar sifati','Качество данных','Data quality')),qr)),
  overlapNote()||'',row[14]!==0?h('p',{class:'om-note'},t('Chegara noaniq. Hududiy baholarni tekshiring. Reytinglar berilmadi.','Граница требует проверки. Территориальные оценки предварительные, рейтинги скрыты.','Boundary requires review. Treat spatial estimates as provisional. Profile rankings withheld.')):'',
  window.OMLiving?.shortcuts({h,t}),overview(),window.OMLiving?.mount({h,t,num,lang,get,CODE,ID}),budgetSlot(),
  h('a',{class:'om-btn',href:'/investitsiya?lang='+lang+'&m='+ID},t('Tuman bo‘yicha investitsiya ehtiyojlari','Потребности района в инвестициях','Compare district investment needs')),unionPanel(),
  OGIR?h('p',{class:'om-note om-note-ogir'},h('strong',null,t('“Og‘ir” toifadagi tuman: ','Район категории «тяжёлые»: ','“Difficult” district: ')),t('mahalla joylashgan tuman Prezidentning 2026-yil 5-fevraldagi PQ-49-son qarori bilan tasdiqlangan 37 ta “og‘ir” tuman qatoriga kiritilgan.','район, в котором расположена махалля, включён в перечень 37 «тяжёлых» районов (постановление Президента ПП-49 от 5 февраля 2026 г.).','the mahalla lies in one of the 37 “difficult” districts listed in Presidential Resolution PQ-49 of 5 February 2026.'),' ',h('a',{href:'/tuman/'+CODE+'?lang='+lang},t('Tuman profili →','Профиль района →','District profile →'))):'',
  mergedNote()||'',identityNote()||'',
  h('h2',{class:'om-detail-head'},t('Batafsil ko‘rsatkichlar','Подробные показатели','Detailed indicators')),

  comparisonDetails(),scrollSections(),
  h('h2',{class:'om-detail-head'},t('Boshqa mahallani tanlang','Выбрать другую махаллю','Choose another mahalla')),navigator());
 document.getElementById('omFoot').replaceChildren(h('div',{class:'om-foot-compact'},h('span',null,t('Ma’lumotlar','Данные','Data')+' · '+M.version.split('·').pop().trim()),h('details',{class:'om-foot-sources'},h('summary',null,t('Manbalar','Источники','Sources')),h('p',null,'GHSL, WorldPop, ERA5-Land, CHIRPS, MODIS, Landsat, Sentinel-2, TerraClimate, CMIP6, MERRA-2, SIAT, OpenStreetMap, SOATO (CC BY 4.0).'),h('a',{href:'/haqida?lang='+lang},t('Loyiha haqida va iqtibos','О проекте и цитирование','About and citation')))));
 miniMap=null;bigMap=null;drawBigMap();watchSections();
}
// Kindergarten tab: official SIAT children aged 3-5 allocated to the mahalla, regional coverage,
// Stage 8 walking access (experimental) and the nearest kindergartens mapped in OpenStreetMap.
let KIDS=null,kidsLoading=false;
function loadKids(){if(kidsLoading)return;kidsLoading=true;
 Promise.all([fetch('/assets/atlas/kids.json').then(r=>r.json()),fetch('/assets/atlas/names.json').then(r=>r.json()),fetch('/assets/preschools.b64').then(r=>r.text())]).then(async([k,names,b64])=>{
  const bytes=Uint8Array.from(atob(b64.trim()),c=>c.charCodeAt(0));
  const pts=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  const idx=names.findIndex(n=>n[0]===ID);KIDS={k,row:idx>=0?k.rows[idx]:null,pts};refill('kids')}).catch(()=>{KIDS={error:true};refill('kids')})}
function kidsTab(){
 if(!KIDS){loadKids();return [h('p',{class:'om-loading'},'…')]}
 if(KIDS.error||!KIDS.row)return [h('p',{class:'om-note'},t('Maktabgacha ta’lim ma’lumotlarini yuklab bo‘lmadi.','Не удалось загрузить данные о дошкольном образовании.','Pre-school data could not be loaded.'))];
 const [children,access,lat,lon,flag,lo,hi,nm]=KIDS.row,reg=KIDS.k.regions[region()],cov=reg?reg.coverage[reg.coverage.length-1]:null,nat=KIDS.k.national[KIDS.k.national.length-1];
 const km=(a,b,c,d)=>{const q=Math.PI/180;return 6371*Math.hypot((d-b)*q*Math.cos((a+c)/2*q),(c-a)*q)};
 const near=KIDS.pts.map(p=>[km(lat,lon,p[0],p[1]),p]).sort((a,b)=>a[0]-b[0]).slice(0,5);
 const sv=R().svc[1]||[];
 const box=(title,key,kindName,value,meta)=>h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,title,key?info(key,title):null),badge(kindName)),h('p',{class:'om-value'},value),meta?h('p',{class:'om-meta'},meta):null);
 return [h('p',{class:'om-note'},t('Mamlakat bo‘yicha 1,7 mln bola bog‘chaga navbatda turibdi (Hisob palatasi, 2026). Quyida — shu mahalladagi ehtiyoj va yaqin atrofdagi bog‘chalar.','По стране 1,7 млн детей в очереди в детсады (Счётная палата, 2026). Ниже — потребность этой махалли и ближайшие сады.','Nationally 1.7 million children are waiting for a kindergarten place (Accounts Chamber, 2026). Below: this mahalla’s demand and nearby kindergartens.')),
  flag?h('p',{class:'om-note om-note-exp'},t('Diqqat: bu poligonda aholi juda ko‘p (25 000+) — baho ishonchsiz.','Внимание: население полигона очень большое (25 000+) — оценка ненадёжна.','Warning: this polygon’s population is very large (25,000+); the estimate is unreliable.')):null,
  h('div',{class:'om-grid'},
   box(t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'),'kg_children','model',children==null?'—':fmt(children,'people'),t('Tuman bo‘yicha rasmiy son (SIAT, {{KY}}), aholi ulushiga qarab taqsimlangan','Официальное число по району (SIAT, {{KY}}), распределено по доле населения','Official district count (SIAT, {{KY}}), allocated by population share')+(lo!=null?' · '+t(`${nm} xil usul bo‘yicha oraliq: ${num(lo,0)}–${num(hi,0)}`,`разброс по ${nm} методам: ${num(lo,0)}–${num(hi,0)}`,`range across ${nm} allocation methods: ${num(lo,0)}–${num(hi,0)}`):'')),
   box(t('Hudud bo‘yicha qamrab olish, 2025','Охват по региону, 2025','Regional coverage, 2025'),'kg_coverage','official',cov==null?'—':num(cov)+'%',M.regions[region()]+' · '+t(`respublika ${num(nat)}%, maqsad 78%`,`по стране ${num(nat)}%, цель 78%`,`national ${num(nat)}%, target 78%`))),
  h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,t('OpenStreetMap’dagi eng yaqin bog‘chalar','Ближайшие детские сады в OpenStreetMap','Nearest kindergartens on OpenStreetMap'),info('kg_points',t('Xaritadagi bog‘chalar','Сады на карте','Mapped kindergartens'))),badge('experimental')),
   h('p',{class:'om-legend om-svc-flag'},t('Xaritada bog‘chalarning atigi ~6 foizi bor (~37 000 tadan 2 223 tasi): yaqinroq bog‘cha bo‘lishi mumkin.','На карте около 6% детских садов (2 223 из ~37 000): ближе могут быть другие.','The map holds about 6% of kindergartens (2,223 of ~37,000); closer ones may exist.')),h('ul',{class:'om-near'},near.map(([d,p])=>h('li',null,h('span',null,p[3]||p[5]||t('Nomsiz','Без названия','Unnamed')),h('b',null,num(d,1)+' km')))),
   h('p',{class:'om-meta'},t('OpenStreetMap: 2 223 ta bog‘cha, mamlakatda esa ~37 ming — ro‘yxat to‘liq emas.','OpenStreetMap: 2 223 сада из ~37 тыс. — список неполный.','OpenStreetMap: 2,223 of ~37,000 kindergartens — the list is incomplete.'))),
  h('p',null,h('a',{href:'/bogchalar?lang='+lang+'&m='+ID},t('Bog‘chalar sahifasi →','Страница «Детские сады» →','Kindergartens page →')),' · ',h('a',{href:'/xarita?lang='+lang+'&layer=kg_children&m='+ID},t('Xaritada ko‘rish →','Показать на карте →','Show on map →')))];
}

// One scrollable passport (Dec 2026 restructure): every topic is a section on the same page, a pinned strip
// jumps between them, and each section is filled only when it comes near the screen, so the page stays light.
function contentFor(k){const prev=tab;tab=k;try{return tabContent()}finally{tab=prev}}
function refill(k){const body=document.querySelector('.om-psec-body[data-k="'+k+'"][data-filled]');if(!body)return;
 body.replaceChildren(...[].concat(contentFor(k)).filter(c=>c!=null&&c!==false&&c!==''));if(k==='schools')setTimeout(drawSchoolMap,0)}
function scrollSections(){
 const lab=Object.fromEntries(TABS);
 const strip=h('nav',{class:'om-secstrip','aria-label':t('Pasport bo‘limlari','Разделы паспорта','Passport sections')},
  TABS.map(([k])=>h('a',{href:'#tab='+k,'data-k':k,onclick:e=>{e.preventDefault();history.replaceState(null,'','#tab='+k);goSection(k)}},pick(lab[k]))));
 const secs=TABS.map(([k])=>h('section',{class:'om-psec',id:'sec-'+k,'aria-labelledby':'sech-'+k},
  h('h2',{id:'sech-'+k,class:'om-psec-head'},pick(lab[k])),
  h('div',{class:'om-psec-body','data-k':k},h('p',{class:'om-loading'},'…'))));
 return h('div',{class:'om-psecs'},strip,...secs)}
function fill(body){if(body.dataset.filled)return;body.dataset.filled='1';refill(body.dataset.k)}
function goSection(k){const sec=document.getElementById('sec-'+k);if(!sec)return;fill(sec.querySelector('.om-psec-body'));sec.scrollIntoView({behavior:'smooth',block:'start'})}
let secObs=null,secSpy=null;
function watchSections(){
 secObs?.disconnect();secSpy?.disconnect();
 const bodies=[...document.querySelectorAll('.om-psec-body')];if(!bodies.length)return;
 if(!('IntersectionObserver' in window)){bodies.forEach(fill);return}
 secObs=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){fill(e.target);secObs.unobserve(e.target)}},{rootMargin:'600px 0px'});
 bodies.forEach(b=>secObs.observe(b));
 secSpy=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const k=e.target.id.slice(4);
  for(const a of document.querySelectorAll('.om-secstrip a')){const on=a.dataset.k===k;a.toggleAttribute('aria-current',on);if(on)a.scrollIntoView({block:'nearest',inline:'center'})}}},{rootMargin:'-45% 0px -50% 0px'});
 document.querySelectorAll('.om-psec').forEach(x=>secSpy.observe(x));
 const k=(location.hash.match(/tab=(\w+)/)||[])[1];if(k&&k!=='demo')setTimeout(()=>goSection(k),50)}
let miniMap=null;
function drawMap(){
 const el=document.getElementById('omMiniMap');if(!el||!geometry||!window.L)return;
 if(miniMap)miniMap.remove();
 miniMap=L.map(el,{zoomControl:false,attributionControl:true,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,touchZoom:false});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(miniMap);
 const layer=L.geoJSON(geometry,{style:{color:'#A3213D',weight:3,fillColor:'#A3213D',fillOpacity:.12}}).addTo(miniMap);
 const ul=UNG?L.geoJSON(UNG,{interactive:false,style:{color:'#1C2526',weight:2,dashArray:'6 5',fill:false}}).addTo(miniMap):null;
 miniMap.fitBounds((ul||layer).getBounds(),{padding:[16,16]});
}
for(const b of document.querySelectorAll('.om-lang button'))b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('om-lang',lang)}catch{}const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u);if(M)(ID?render:renderChooser)()});
window.addEventListener('hashchange',()=>{const k=(location.hash.match(/tab=(\w+)/)||[])[1];if(k)goSection(k)});
if(!TABS.some(([k])=>k===tab))tab='demo';
load().catch(()=>{document.getElementById('app').replaceChildren(h('p',null,t('Ma’lumotlarni yuklab bo‘lmadi.','Не удалось загрузить данные.','The data could not be loaded.')))});
})();
