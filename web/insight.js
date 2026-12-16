// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
// Early-warning screening (/ogohlantirish) and side-by-side comparison (/taqqoslash).
// Comparison logic follows the upstream compare.html draft: same benchmarks, scale rules and limits.
(function(){
const ordEn=n=>{const v=n%100;return n+(v>=11&&v<=13?'th':['th','st','nd','rd'][n%10]||'th')};

const PAGE=document.body.dataset.page;
const LANGS=['uz','ru','en','uzc','kaa'];  // uz: Uzbek, 2026 Latin; uzc: Uzbek, Cyrillic (both converted by uzscript.js)
const Q=new URLSearchParams(location.search);
let lang=Q.get('lang');
if(!LANGS.includes(lang)){try{lang=localStorage.getItem('om-lang')}catch{}}
if(!LANGS.includes(lang))lang='uz';
if(window.UZS)UZS.watch(()=>lang);
const LI=()=>lang==='uzc'||lang==='kaa'?0:LANGS.indexOf(lang), t=(uz,ru,en)=>lang==='kaa'&&window.KAA?KAA.translate(uz):[uz,ru,en][LI()], pick=a=>lang==='kaa'&&window.KAA?KAA.translate(a[0]):a[LI()];
const tx=(o,k)=>Array.isArray(o[k+'_i18n'])?pick(o[k+'_i18n']):o[k];
const loc=()=>['uz-Latn-UZ','ru-RU','en-US'][LI()];
function h(tag,attrs,...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?'':v)}for(const c of kids.flat(Infinity))if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n}
const num=(v,d=1)=>new Intl.NumberFormat(lang==='uz'||lang==='uzc'?'ru-RU':loc(),{maximumFractionDigits:d}).format(v);
const UNITS={people:['kishi','чел.','people'],days:['kun','дн.','days'],'days/year':['kun/yil','дн./год','days/year'],'mm/year':['mm/yil','мм/год','mm/year'],index:['','',''],'per 1000':['ta / 1000 kishi','на 1000 чел.','per 1,000'],pp:['f.b.','п.п.','pp'],C:['°C','°C','°C'],m2:['m²','м²','m²'],'ug/m3':['µg/m³','мкг/м³','µg/m³'],km:['km','км','km'],UZS:['so‘m','сум','UZS'],'%':['%','%','%'],fraction:['%','%','%'],mm:['mm','мм','mm'],m:['m','м','m']};
function fmt(v,unit){if(v==null)return '—';const x=unit==='fraction'?v*100:v;const d=['people','UZS','m2','m'].includes(unit)?0:unit==='index'?3:Math.abs(x)>=100?0:1;const u=pick(UNITS[unit]||[unit,unit,unit]);return num(x,d)+(u?' '+u:'')}
const BADGE={official:['Rasmiy','Официальные','Official'],allocated:['Rasmiy, taqsimlangan','Офиц., распределено','Official, allocated'],satellite:['Sun’iy yo‘ldosh','Спутник','Satellite'],model:['Model','Модель','Model'],scenario:['Ssenariy','Сценарий','Scenario'],experimental:['Tajribaviy','Экспериментально','Experimental']};
const info=(key,label)=>window.OMG?OMG.button(key,label,lang):null;
const badge=k=>h('span',{class:'om-badge om-badge-'+k},pick(BADGE[k]));
// Official district totals (SIAT) split among mahallas: official at district level, an allocation below it.
const ALLOCATED=new Set(['population_2026_conditional']);
function badgeKind(ind){if(ALLOCATED.has(ind.key))return 'allocated';if(ind.group==='future'||ind.evidence==='climate model ensemble')return 'scenario';if(ind.evidence==='official-source district context')return 'official';if(ind.evidence==='satellite-derived')return 'satellite';return 'model'}
const get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u+' '+r.status);return r.json()});
const norm=x=>window.UZS?UZS.fold(x):x.toLocaleLowerCase().replace(/[ʻʼ‘’'`]/g,'');

// Comparison tray shared by both pages (and kept between visits).
const MAX=4;
let tray=(()=>{const fromUrl=(Q.get('ids')||'').split(',').filter(x=>/^\d+$/.test(x));if(fromUrl.length)return [...new Set(fromUrl)].slice(0,MAX);try{return (JSON.parse(localStorage.getItem('om-compare'))||[]).filter(x=>/^\d+$/.test(x)).slice(0,MAX)}catch{return []}})();
function saveTray(){try{localStorage.setItem('om-compare',JSON.stringify(tray))}catch{}}
function toggleTray(id){const i=tray.indexOf(id);if(i>=0)tray.splice(i,1);else if(tray.length<MAX)tray.push(id);else return false;saveTray();return true}

let M,NAMES,BYID,regionTotals;
const distName=c=>M.districts[c][0], regName=c=>M.regions[M.districts[c][1]];

function chrome(){
 document.documentElement.lang=lang==='kaa'?'kaa-Latn':lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;
 for(const b of document.querySelectorAll('.om-lang button'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 window.OMNav&&OMNav.render({lang,t,page:PAGE,mahalla:tray[0]||null,district:DCODE&&PAGE==='district'?DCODE:null});
 document.getElementById('omFoot').replaceChildren(h('p',null,t('Bu tadqiqot loyihasi. Model va sun’iy yo‘ldosh asosidagi baholar mahallalar bo‘yicha rasmiy statistika o‘rnini bosmaydi.','Исследовательский проект. Модельные и спутниковые оценки не заменяют официальную статистику махаллей.','Research project. Modelled and satellite-derived estimates do not substitute for official mahalla statistics.'),' ',h('span',null,t('Ma’lumotlar versiyasi','Выпуск данных','Data release')+' '+M.version.split('·').pop().trim()),' · ',h('a',{href:'/yangiliklar?lang='+lang},t('Yangiliklar','Что нового','What’s new')),' · ',h('a',{href:'/haqida?lang='+lang},t('Loyiha haqida va iqtibos','О проекте и цитирование','About and citation'))));
}
function setUrl(params){const u=new URL(location.href);u.searchParams.set('lang',lang);for(const [k,v] of Object.entries(params))v==null||v===''?u.searchParams.delete(k):u.searchParams.set(k,v);history.replaceState(null,'',u.toString().replace(/%2C/g,','))}
function download(name,rows){const text='﻿'+rows.map(r=>r.map(c=>{c=c==null?'':String(c);return /[",\n;]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(',')).join('\n');
 const a=h('a',{href:URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),download:name});document.body.append(a);a.click();a.remove()}
async function share(btn){const url=location.href;try{if(navigator.share){await navigator.share({title:document.title,url});return}await navigator.clipboard.writeText(url);const old=btn.textContent;btn.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied');setTimeout(()=>btn.textContent=old,2000)}catch{prompt(t('Havola','Ссылка','Link'),url)}}

// ================= early warning =================
let W,sig=Q.has('signal')?+Q.get('signal'):-1,region=Q.get('region')||'',minCount=+Q.get('min')||1,shownRows=25;
const bits=f=>[0,1,2,3,4].filter(b=>f&(1<<b));
function warnRows(){
 return W.filter(r=>{const f=r[3];if(sig>=0&&!(f&(1<<sig)))return false;if(bits(f).length<minCount)return false;if(region&&M.districts[r[2]][1]!==region)return false;return true})
  .sort((a,b)=>bits(b[3]).length-bits(a[3]).length||a[1].localeCompare(b[1],loc()));
}
function dots(f){return h('span',{class:'om-dots',role:'img','aria-label':bits(f).length+' / 5'},M.signals.map((s,b)=>h('i',{class:f&(1<<b)?'on':'',title:pick(s.label)})),h('b',null,bits(f).length+' / 5'))}
function renderWarning(){
 chrome();
 document.title=t('Erta ogohlantirish','Раннее предупреждение','Early warning')+' · Ochiq Mahalla';
 setUrl({signal:sig>=0?String(sig):null,region,min:minCount>1?String(minCount):null});
 const app=document.getElementById('app');
 const total=NAMES.length;
 const cards=h('div',{class:'om-signals'},M.signals.map((s,b)=>h('button',{type:'button',class:'om-signal','aria-pressed':String(sig===b),onclick:()=>{sig=sig===b?-1:b;shownRows=25;renderWarning()}},
  h('span',{class:'om-signal-n'},num(s.count,0)),h('strong',null,pick(s.label)),h('small',null,pick(s.note)),
  h('span',{class:'om-signal-meta'},badge(b===2?'experimental':b<2?'model':'satellite'),' ',num(100*s.count/total,1)+'% '+t('mahallalarning','махаллей','of mahallas')))));
 // Regions: absolute number of flagged mahallas, with the share of the region's mahallas beside it.
 const counts={};for(const r of W){if(sig>=0?!(r[3]&(1<<sig)):bits(r[3]).length<minCount)continue;const k=M.districts[r[2]][1];counts[k]=(counts[k]||0)+1}
 const regs=Object.keys(M.regions).map(k=>[k,counts[k]||0]).sort((a,b)=>b[1]-a[1]);const max=Math.max(1,...regs.map(r=>r[1]));
 const sigLabel=sig>=0?pick(M.signals[sig].label):minCount>1?t(`kamida ${minCount} ta signal`,`не менее ${minCount} сигналов`,`${minCount}+ signals`):t('kamida bitta signal','хотя бы один сигнал','at least one signal');
 const bars=h('section',{class:'om-panel'},h('div',{class:'om-panel-head'},h('h2',null,t('Hududlar bo‘yicha','По регионам','By region')),h('p',null,sigLabel)),
  h('ol',{class:'om-bars'},regs.map(([k,n])=>h('li',null,h('button',{type:'button','aria-pressed':String(region===k),onclick:()=>{region=region===k?'':k;shownRows=25;renderWarning();document.getElementById('omList').scrollIntoView({behavior:'smooth',block:'start'})}},
   h('span',{class:'om-bar-label'},M.regions[k]),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${(100*n/max).toFixed(1)}%`})),
   h('span',{class:'om-bar-value'},num(n,0),h('small',null,regionTotals[k]?num(100*n/regionTotals[k],1)+'%':'')))))),
  h('p',{class:'om-fine'},t('Mahallalar soni va hududdagi barcha mahallalarga nisbatan ulushi. Hududni bossangiz, ro‘yxatda faqat shu hudud mahallalari qoladi.','Абсолютное число; процент — от всех махаллей региона. Нажмите на регион, чтобы отфильтровать список.','Absolute counts; the percentage is of all mahallas in the region. Click a region to filter the list.')));
 const rows=warnRows();
 const regionSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onchange:e=>{region=e.target.value;shownRows=25;renderWarning()}},h('option',{value:''},t('Barcha hududlar','Все регионы','All regions')),Object.entries(M.regions).sort((a,b)=>a[1].localeCompare(b[1],loc())).map(([k,n])=>h('option',{value:k,selected:region===k},n)));
 const minSel=h('select',{'aria-label':t('Signallar soni','Число сигналов','Signal count'),onchange:e=>{minCount=+e.target.value;shownRows=25;renderWarning()}},[1,2,3,4,5].map(n=>h('option',{value:n,selected:minCount===n},t(`${n}+ signal`,`${n}+ сигн.`,`${n}+ signals`))));
 const table=h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},'#'),h('th',{scope:'col'},t('Mahalla','Махалля','Mahalla')),h('th',{scope:'col'},t('Tuman · hudud','Район · регион','District · region')),h('th',{scope:'col'},t('Signallar','Сигналы','Signals')),h('th',{scope:'col'},t('Taqqoslash','Сравнить','Compare')))),
  h('tbody',null,rows.slice(0,shownRows).map((r,j)=>{const id=String(r[0]),on=tray.includes(id);return h('tr',null,h('td',null,j+1),
   h('td',null,h('a',{href:'/mahalla/'+id+'?lang='+lang},r[1])),h('td',null,distName(r[2]),h('small',null,regName(r[2]))),h('td',null,dots(r[3])),
   h('td',null,h('label',{class:'om-check'},h('input',{type:'checkbox',checked:on,disabled:!on&&tray.length>=MAX,onchange:()=>{toggleTray(id);renderWarning()}}),h('span',{class:'om-sr'},t('Taqqoslashga qo‘shish','Добавить к сравнению','Add to comparison')+': '+r[1]))))})));
 const list=h('section',{class:'om-panel',id:'omList'},
  h('div',{class:'om-panel-head'},h('h2',null,t('Signallari eng ko‘p mahallalar','Махалли с наибольшим числом сигналов','Mahallas with the most signals')),
   h('p',null,t(`${num(rows.length,0)} ta mahalla · ${sigLabel}`,`${num(rows.length,0)} махаллей · ${sigLabel}`,`${num(rows.length,0)} mahallas · ${sigLabel}`))),
  h('div',{class:'om-filters'},regionSel,sig<0?minSel:null,
   h('a',{class:'om-btn',href:'/xarita?'+new URLSearchParams({lang,layer:sig>=0?'sig_'+M.signals[sig].key:'signals',level:region?'mahalla':'tuman'})},t('Xaritada ko‘rish','Показать на карте','Show on map')),
   h('button',{type:'button',class:'om-btn',onclick:()=>download(`ochiq-mahalla_early-warning${sig>=0?'_'+M.signals[sig].key:''}${region?'_'+region:''}.csv`,
    [['mahalla_id','mahalla','district','region','signal_count',...M.signals.map(s=>s.key)],...rows.map(r=>[r[0],r[1],distName(r[2]),regName(r[2]),bits(r[3]).length,...M.signals.map((s,b)=>r[3]&(1<<b)?1:0)])])},'CSV')),
  h('div',{class:'om-scroll'},table),
  rows.length>shownRows?h('button',{type:'button',class:'om-btn om-more',onclick:()=>{shownRows+=50;renderWarning()}},t(`Yana ko‘rsatish (${num(rows.length-shownRows,0)})`,`Показать ещё (${num(rows.length-shownRows,0)})`,`Show more (${num(rows.length-shownRows,0)})`)):null,
  !rows.length?h('p',{class:'om-fine'},t('Bu filtr bo‘yicha mahalla yo‘q.','Нет махаллей по этому фильтру.','No mahallas match this filter.')):null);
 app.replaceChildren(
  h('section',{class:'om-hero'},h('h1',null,t('Erta ogohlantirish: bir joyda bir nechta ekologik muammo','Раннее предупреждение: концентрация экологических нагрузок','Early warning: co-occurring environmental pressures')),
   h('p',{class:'om-lead'},t('Beshta ogohlantirish signali bir vaqtning o‘zida bir nechta ekologik muammoga duch kelgan mahallalarni ko‘rsatadi. Bu joyida tekshirish uchun navbat ro‘yxati; uni xavf ehtimoli yoki rasmiy reyting deb tushunmaslik kerak.','Пять сигналов скрининга выявляют махалли, подверженные одновременно нескольким экологическим нагрузкам. Результат представляет собой перечень приоритетов для проверки на месте и не должен интерпретироваться как вероятность риска или официальный рейтинг.','Five screening signals identify mahallas exposed to several environmental pressures simultaneously. The result is a list of priorities for field verification and should not be interpreted as a probability of risk or an official ranking.'))),
  cards,h('p',{class:'om-fine om-howto'},t('Signallarni hisoblash usuli','Методика расчёта сигналов','Method of calculation'),info('signals',t('Ogohlantirish signallari','Сигналы скрининга','Screening signals')),' ',h('a',{href:'/metodologiya?lang='+lang+'#signals'},t('Metodologiya →','Методология →','Methodology →'))),h('div',{class:'om-warn-grid'},bars,list));
 renderTray();
}
function renderTray(){
 let bar=document.getElementById('omTray');
 if(!tray.length){bar&&bar.remove();return}
 if(!bar){bar=h('aside',{id:'omTray',class:'om-tray','aria-label':t('Taqqoslash ro‘yxati','Список сравнения','Comparison list')});document.body.append(bar)}
 bar.replaceChildren(h('span',{class:'om-tray-title'},t('Taqqoslash','Сравнение','Compare')+` ${tray.length}/${MAX}`),
  h('div',{class:'om-chips'},tray.map(id=>h('span',{class:'om-chip'},BYID.get(id)?.[1]||id,h('button',{type:'button','aria-label':t('Olib tashlash','Убрать','Remove'),onclick:()=>{toggleTray(id);render()}},'×')))),
  h('a',{class:'om-btn om-btn-primary',href:'/taqqoslash?lang='+lang+'&ids='+tray.join(',')},t('Taqqoslash →','Сравнить →','Compare →')));
}

// ================= comparison =================
let C=[],group='all';const dcache=new Map();
const loadDistrict=code=>{if(!dcache.has(code))dcache.set(code,get('/assets/passport/d/'+encodeURIComponent(code.replaceAll('+','_'))+'.json').catch(e=>{dcache.delete(code);throw e}));return dcache.get(code)};
async function loadSelection(){const out=[];for(const id of tray){const e=BYID.get(id);if(!e)continue;const data=await loadDistrict(e[2]);const row=data.mahallas[id];if(row)out.push({id,code:e[2],data,row})}C=out;tray=C.map(x=>x.id);saveTray()}
const GROUPS=[['all',['Barchasi','Все','All']],['demo',['Aholi','Население','Population']],['env',['Harorat va o‘simlik','Температура и растительность','Heat & vegetation']],['climate',['Iqlim va suv','Климат и вода','Climate & water']],['hazard',['Xavf omillari','Факторы риска','Hazards']],['district',['Tuman iqtisodiyoti','Экономика района','District economy']],['future',['2035 ssenariylari','Сценарии 2035','2035 scenarios']],['alt',['20 m aniqlik','Выборка 20 м','20 m sample']]];
function searchBox(){
 const results=h('div',{class:'om-results',role:'listbox'});
 const input=h('input',{type:'search',id:'omSearch',autocomplete:'off',disabled:tray.length>=MAX,placeholder:tray.length>=MAX?t('To‘rttagacha mahalla','Не более четырёх махаллей','Up to four mahallas'):t('Mahalla yoki tuman nomi…','Махалля или район…','Mahalla or district…'),
  onfocus:()=>ensureNames(),oninput:async e=>{const q=norm(e.target.value.trim());results.replaceChildren();if(q.length<2)return;await ensureNames();if(norm(e.target.value.trim())!==q)return;const hits=[];
   for(const r of NAMES){if(hits.length>=8)break;if(norm(r[1]).includes(q)||norm(distName(r[2])).includes(q)||r[0]===q)hits.push(r)}
   results.replaceChildren(...hits.map(r=>h('button',{type:'button',role:'option',disabled:tray.includes(r[0]),onclick:async()=>{toggleTray(r[0]);await loadSelection();renderCompare();document.getElementById('omSearch')?.focus()}},h('strong',null,r[1]),h('span',null,distName(r[2])+' · '+regName(r[2])+' · ID '+r[0]))));
   if(!hits.length)results.append(h('p',{class:'om-fine'},t('Topilmadi. Mahalla 2025-yilda boshqa mahallaga qo‘shilgan bo‘lishi mumkin — tuman nomi bilan qidirib ko‘ring.','Не найдено. Махалля могла быть присоединена к другой в 2025 г. — попробуйте поиск по району.','No match. The mahalla may have been merged into another in 2025; try searching by district.')))},
  onkeydown:e=>{if(e.key==='Enter'){const b=results.querySelector('button:not([disabled])');b&&b.click()}}});
 return h('div',{class:'om-search'},h('label',{for:'omSearch',class:'om-sr'},t('Mahalla qo‘shish','Добавить махаллю','Add a mahalla')),input,results);
}
function renderCompare(){
 document.title=t('Taqqoslash','Сравнение','Compare')+(C.length?': '+C.map(x=>x.row[0]).join(', '):'')+' · Ochiq Mahalla';
 setUrl({ids:tray.join(',')||null,group:group==='all'?null:group});chrome();
 const app=document.getElementById('app');
 const chips=h('div',{class:'om-chips om-chips-lg'},C.map(x=>h('span',{class:'om-chip'},h('a',{href:'/mahalla/'+x.id+'?lang='+lang},x.row[0]),h('small',null,distName(x.code)),h('button',{type:'button','aria-label':t('Olib tashlash','Убрать','Remove')+': '+x.row[0],onclick:async()=>{toggleTray(x.id);await loadSelection();renderCompare()}},'×'))));
 const peers=C.length?C[0].row[9].filter(p=>p&&!tray.includes(String(p[0]))):[];
 const head=h('section',{class:'om-hero'},h('h1',null,t('Mahallalarni taqqoslash','Сравнение махаллей','Compare mahallas')),
  h('p',{class:'om-lead'},t('To‘rttagacha mahallani barcha ko‘rsatkichlar bo‘yicha yonma-yon solishtiring. Har bir qatorda eng yuqori va eng past qiymat belgilangan, oxirgi ustunda esa respublika medianasi berilgan.','Сопоставительный анализ до четырёх махаллей по всем показателям. В каждой строке отмечены наибольшее и наименьшее значения; в последнем столбце приведена медиана по стране.','Comparative analysis of up to four mahallas across all indicators. Each row marks the highest and lowest values; the final column gives the national median.')));
 const picker=h('section',{class:'om-panel om-picker'},chips,searchBox(),
  peers.length&&tray.length<MAX?h('div',{class:'om-peers-row'},h('span',null,t('O‘xshash mahallalar:','Похожие махалли:','Similar mahallas:')),peers.map(p=>h('button',{type:'button',class:'om-btn om-btn-sm',onclick:async()=>{toggleTray(String(p[0]));await loadSelection();renderCompare()}},'+ '+p[2],h('small',null,' · '+distName(p[3]))))):null,
  h('div',{class:'om-filters'},h('button',{type:'button',class:'om-btn',onclick:e=>share(e.currentTarget),disabled:!C.length},t('Havolani ulashish','Поделиться ссылкой','Share link')),
   h('button',{type:'button',class:'om-btn',disabled:!C.length,onclick:csvCompare},'CSV'),
   C.length?h('a',{class:'om-btn',href:'/xarita?'+new URLSearchParams({lang,m:C[0].id})},t('Xaritada','На карте','On the map')):null,
   C.length?h('button',{type:'button',class:'om-btn',onclick:async()=>{tray=[];saveTray();C=[];renderCompare()}},t('Tozalash','Очистить','Clear')):null));
 if(!C.length){app.replaceChildren(head,picker,h('p',{class:'om-fine om-empty'},t('Mahalla qo‘shing yoki “Erta ogohlantirish” ro‘yxatidan tanlang.','Добавьте махаллю или выберите из списка «Раннее предупреждение».','Add a mahalla, or select from the early-warning list.')));return}
 const tabs=h('div',{class:'om-seg om-seg-wrap',role:'group','aria-label':t('Bo‘lim','Раздел','Section')},GROUPS.map(([k,lab])=>h('button',{type:'button','aria-pressed':String(group===k),onclick:()=>{group=k;renderCompare()}},pick(lab))));
 const rows=[];
 M.indicators.forEach((ind,i)=>{if(ind.hidden||group!=='all'&&ind.group!==group)return;
  const vals=C.map(x=>x.row[1][i]),ok=vals.filter(v=>v!=null);
  const scales=new Set(C.map(x=>x.row[4])),mixed=ind.stratified&&scales.size>1;
  const same=ok.length>1&&ok.every(v=>v===ok[0]);
  const hi=ok.length>1&&!same&&!mixed?Math.max(...ok):null,lo=ok.length>1&&!same&&!mixed?Math.min(...ok):null;
  const s=ind.stratified?(mixed?null:String(C[0].row[4])):'all',nat=s?M.dist[i+'|'+s+'|N']:null;
  rows.push(h('tr',null,
   h('th',{scope:'row'},h('span',{class:'om-ind'},pick(ind.label),info(ind.key,pick(ind.label))),h('span',{class:'om-ind-meta'},badge(badgeKind(ind)),' ',tx(ind,'period')),
    mixed?h('span',{class:'om-warnline'},t('20 m va 100 m aniqlikdagi baholarni bevosita solishtirib bo‘lmaydi','Выборки 20 м и 100 м — не сравнивать напрямую','20 m and 100 m samples — do not compare directly')):null,
    h('details',{class:'om-source'},h('summary',null,t('Manba va cheklovlar','Источник и ограничения','Source & limitations')),h('p',null,pick(ind.caveat)),h('p',null,tx(ind,'limitations')),h('p',null,t('Qoida: ','Правило: ','Rule: ')+tx(ind,'rule')),h('p',{class:'om-tech',translate:'no'},ind.archive+' / '+ind.member))),
   ...C.map((x,j)=>{const v=vals[j],p=x.row[8][i],st=x.row[2][i];
    return h('td',{class:v!=null&&v===hi?'is-hi':v!=null&&v===lo?'is-lo':''},h('strong',null,v==null?'—':fmt(v,ind.unit)),
     v==null?h('small',null,st===2?t('Sifat talabiga javob bermaydi','Не прошло проверку качества','Not eligible'):t('Ma’lumot yo‘q','Нет данных','No data')):null,
     v!=null&&p!=null&&ind.group!=='district'?h('small',null,t(`${p}-persentil`,`${p}-й процентиль`,`${ordEn(p)} pct.`)):null,
     ind.stratified?h('small',null,x.row[4]+' m'):null,
     v!=null&&v===hi?h('span',{class:'om-sr'},t('eng yuqori','наибольшее','highest')):null,v!=null&&v===lo?h('span',{class:'om-sr'},t('eng past','наименьшее','lowest')):null)}),
   h('td',{class:'om-nat'},nat?fmt(nat[2],ind.unit):'—',nat?h('small',null,'n='+num(nat[5],0)):null)))});
 const sigRow=h('tr',{class:'om-sigrow'},h('th',{scope:'row'},h('span',{class:'om-ind'},t('Erta ogohlantirish signallari','Сигналы раннего предупреждения','Early-warning signals')),h('span',{class:'om-ind-meta'},badge('experimental'))),
  ...C.map(x=>h('td',null,dots(x.row[7]))),h('td',{class:'om-nat'},'—'));
 const table=h('table',{class:'om-table om-compare'},
  h('thead',null,h('tr',null,h('th',{scope:'col'},t('Ko‘rsatkich','Показатель','Indicator')),...C.map(x=>h('th',{scope:'col'},h('a',{href:'/mahalla/'+x.id+'?lang='+lang},x.row[0]),h('small',null,distName(x.code)+' · '+regName(x.code)))),h('th',{scope:'col'},t('Respublika medianasi','Медиана по стране','National median')))),
  h('tbody',null,sigRow,rows));
 app.replaceChildren(head,picker,h('section',{class:'om-panel'},tabs,h('div',{class:'om-scroll'},table),
  h('p',{class:'om-fine'},t('Belgilar: ▲ — eng yuqori, ▼ — eng past qiymat. Ular yaxshi-yomonni emas, faqat o‘rinni bildiradi. Tuman ko‘rsatkichlari tumandagi barcha mahallalar uchun bir xil.','Обозначения: ▲ наибольшее, ▼ наименьшее значение; они указывают на порядок, а не на оценку. Районные показатели одинаковы для всех махаллей района.','Symbols: ▲ highest, ▼ lowest value; they indicate rank order, not a normative judgement. District indicators are identical for all mahallas within a district.'))));
}
function csvCompare(){
 const rows=[['indicator','unit','period',...C.map(x=>x.row[0]+' ('+x.id+')'),'national_median']];
 M.indicators.forEach((ind,i)=>{const s=ind.stratified?String(C[0].row[4]):'all',nat=M.dist[i+'|'+s+'|N'];rows.push([pick(ind.label),ind.unit,ind.period,...C.map(x=>x.row[1][i]),nat?nat[2]:''])});
 download('ochiq-mahalla_compare_'+C.map(x=>x.id).join('-')+'.csv',rows);
}

// ================= methodology =================
const SRC_ORDER=['siat','wpp2024','ghsl','worldpop','era5','chirps','modis','landsat','sentinel2','terraclimate','merra2','cmip6','aqueduct','jrcflood','osm','soato','hisob','pq49','who_gho','undesa','project'];
function methodEntry(key,label,kind){const G=window.OMG;if(!G||!G.has(key))return null;
 return h('article',{class:'om-def',id:key},h('h3',null,label,' ',badge(kind)),h('dl',null,G.body(key,lang)))}
function renderMethod(){
 document.title=t('Metodologiya','Методология','Methodology')+' · Ochiq Mahalla';chrome();setUrl({});
 const G=window.OMG,app=document.getElementById('app');
 const groups=[['demo',t('Aholi','Население','Population')],['kids',t('Bog‘chalar','Детские сады','Kindergartens')],['services',t('Xizmatlarga yetib borish','Доступность услуг','Access to services')],['env',t('Harorat va o‘simlik','Температура и растительность','Heat & vegetation')],['climate',t('Iqlim va suv','Климат и вода','Climate & water')],['hazard',t('Xavf omillari','Факторы риска','Hazards')],['district',t('Tuman iqtisodiyoti','Экономика района','District economy')],['tuman',t('Tuman profillari (rasmiy)','Профили районов (официально)','District profiles (official)')],['future',t('2035 ssenariylari','Сценарии 2035','2035 scenarios')],['warning',t('Erta ogohlantirish','Раннее предупреждение','Early warning')]];
 const byGroup={};const add=(g,key,label,kind)=>{(byGroup[g]=byGroup[g]||[]).push([key,label,kind])};
 add('demo','wp_pop',t('Aholi soni, 2015–2035','Население, 2015–2035','Population, 2015–2035'),'model');
 add('demo','wp_density',t('Aholi zichligi','Плотность населения','Population density'),'model');
 M.indicators.forEach(ind=>add(ind.group==='alt'?'env':ind.group,ind.key,pick(ind.label),badgeKind(ind)));
 add('climate','rain_mm',t('Yillik yog‘in, 2021–2025','Годовые осадки, 2021–2025','Annual rainfall, 2021–2025'),'model');
 add('kids','kg_children',t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'),'model');
 add('kids','kg_coverage',t('Maktabgacha ta’lim bilan qamrab olish','Охват дошкольным образованием','Preschool coverage'),'official');
 add('kids','kg_points',t('Xaritadagi bog‘chalar','Детские сады на карте','Mapped kindergartens'),'experimental');
 add('services','health_access',t('Birlamchi tibbiy yordam muassasasigacha piyoda','Пешком до первичной медпомощи','Walking to primary health care'),'model');
 add('services','health_map',t('Xaritadagi tibbiyot nuqtalarining rasmiy songa nisbati','Точки медпомощи на карте к официальному числу','Mapped primary-care points as a share of the official count'),'experimental');
 add('services','edu_school',t('Maktabga piyoda yo‘l (7–13 yosh)','Пешком до школы (7–13 лет)','Walking to school (age 7–13)'),'model');
 add('district','ogir_district',t('“Og‘ir” toifadagi tumanlar (2026)','Районы категории «тяжёлые» (2026)','Districts classified as “difficult” (2026)'),'official');
 Object.entries(DL).forEach(([k,v])=>{if(v[1].startsWith('d_')&&!(byGroup.tuman||[]).some(x=>x[0]===v[1]))add('tuman',v[1],pick(v[2]),'official')});
 add('warning','signals',t('Beshta ogohlantirish signali','Пять сигналов скрининга','Five screening signals'),'experimental');
 const toc=h('nav',{class:'om-toc','aria-label':t('Mundarija','Содержание','Contents')},h('a',{href:'#population'},t('Aholi soni: qaysi manbadan','Население: порядок источников','Population sources')),groups.filter(([g])=>byGroup[g]).map(([g,lab])=>h('a',{href:'#g-'+g},lab)),h('a',{href:'#sources'},t('Manbalar','Источники','Sources')),h('a',{href:'#limits'},t('Cheklovlar','Ограничения','Limitations')));
 const evid=h('section',{class:'om-panel',id:'evidence'},h('h2',null,t('Ma’lumot turlari (belgilar)','Типы данных (метки)','Evidence types (badges)')),
  h('ul',{class:'om-evid'},['official','allocated','satellite','model','scenario','experimental'].map(k=>h('li',null,badge(k),' ',pick(G.evidence[k])))));
 const sections=groups.filter(([g])=>byGroup[g]).map(([g,lab])=>h('section',{class:'om-panel',id:'g-'+g},h('h2',null,lab),h('div',{class:'om-defs'},byGroup[g].map(([k,l,kind])=>methodEntry(k,l,kind)))));
 const sources=h('section',{class:'om-panel',id:'sources'},h('h2',null,t('Manbalar','Источники','Sources')),
  h('ul',{class:'om-srclist'},SRC_ORDER.map(k=>h('li',null,h('a',{class:'om-cite',href:G.sources[k][1],target:'_blank',rel:'noopener'},G.sources[k][0])))),
  h('p',{class:'om-fine'},t('Har bir ko‘rsatkich kartasida manba arxivi va uning SHA-256 nazorat yig‘indisi berilgan (“Manba va cheklovlar” bo‘limi).','В карточке каждого показателя указаны архив и контрольная сумма SHA-256 («Источник и ограничения»).','Each indicator card lists the source archive and its SHA-256 checksum (“Source & limitations”).')));
 const popRule=h('section',{class:'om-panel',id:'population'},h('h2',null,t('Aholi soni: qaysi manba qachon','Численность населения: какой источник когда','Population: which source, when')),
  h('ol',{class:'om-limits'},
   h('li',null,h('strong',null,t('Avvalo — rasmiy statistika. ','Сначала официальная статистика. ','Official statistics first. ')),t('Respublika, viloyat, tuman va shahar aholisi O‘zbekiston Statistika agentligi ma’lumotlaridan olinadi (SIAT, 246-to‘plam, doimiy aholi, 1-yanvar holatiga). Hozircha 2010–{{OY}}-yillar uchun e’lon qilingan.','Население страны, регионов, районов и городов — Агентство статистики Узбекистана (SIAT, набор 246, постоянное население на 1 января) за каждый опубликованный год: сейчас 2010–{{OY}}.','Population of the country, regions, districts and cities comes from the Statistics Agency of Uzbekistan (SIAT dataset 246, permanent population on 1 January) for every published year, currently 2010–{{OY}}.')),
   h('li',null,h('strong',null,t('So‘ng — xalqaro prognoz. ','Затем международный прогноз. ','Then an international projection. ')),t('{{OY1}}–2035-yillar: respublika aholisi {{OY}}-yilgi rasmiy ko‘rsatkichdan boshlab BMTning “World Population Prospects 2024” (o‘rta variant) o‘sish sur’ati bo‘yicha hisoblanadi. Tumanlarning ulushi {{TY}}–{{OY}}-yillardagi rasmiy tendensiya bo‘yicha davom ettiriladi va respublika jamiga moslanadi; viloyat aholisi — tumanlar yig‘indisi.','{{OY1}}–2035: итог по стране продлевается от официального значения {{OY}} г. по темпам роста «World Population Prospects 2024» ООН (средний вариант). Районы продолжают официальную тенденцию своей доли за {{TY}}–{{OY}} гг. и согласуются с итогом страны; регионы — сумма районов.','{{OY1}}–2035: the national total is carried forward from the official {{OY}} figure along the growth path of the UN World Population Prospects 2024 (medium variant). Districts continue their official {{TY}}–{{OY}} share trend and are scaled to the national total; regions are the sum of their districts.')),
   h('li',null,h('strong',null,t('Mahallalar. ','Махалли. ','Mahallas. ')),t('Statistika agentligi aholi sonini mahallalar bo‘yicha e’lon qilmaydi. Shuning uchun har bir tumanning rasmiy (yoki prognoz) aholisi mahallalarga aholining xaritadagi joylashuviga qarab taqsimlanadi; mahallalar yig‘indisi doimo tuman jamiga teng. GHSL sun’iy yo‘ldosh bahosi alohida ko‘rsatiladi va belgi bilan ajratilgan.','Агентство статистики не публикует население по махаллям. Поэтому официальный (или прогнозный) итог каждого района распределяется по махаллям по картированному расселению; сумма махаллей всегда равна итогу района. Спутниковая оценка GHSL показывается отдельно, с пометкой.','The Statistics Agency does not publish population by mahalla, so each district’s official (or projected) total is allocated to its mahallas by mapped settlement; mahallas always add up to the district total. The GHSL satellite estimate is shown separately and labelled.')),
   h('li',null,h('strong',null,t('Bolalar (3–5 yosh). ','Дети (3–5 лет). ','Children aged 3–5. ')),t('Tumandagi rasmiy bolalar soni (SIAT, 2838-to‘plam) ham shu usulda taqsimlanadi. Taqqoslash uchun WorldPop va GHSL asosidagi taqsimotlar ham hisoblanadi; ular orasidagi farq noaniqlik oralig‘i sifatida ko‘rsatiladi. Usulni butun tuman bo‘yicha qo‘llab bo‘lmagan joylarda vazni yo‘q mahallalarga rasmiy jamiga mos ulush beriladi.','Официальное число по району (SIAT, набор 2838) распределяется тем же способом. Для сравнения рассчитываются распределения по WorldPop и GHSL; разброс между ними показан как мера неопределённости. Если метод нельзя было рассчитать для всего района, махаллям без веса присваивается их доля по официальному итогу.','The district’s official count (SIAT dataset 2838) is allocated the same way. For comparison, allocations based on WorldPop and GHSL are also computed; the range between them is shown as a measure of uncertainty. Where a method could not be computed for a whole district, it is completed by giving mahallas without a weight their official-total share.'))),
  h('p',{class:'om-fine'},t('Fayllar: ','Файлы: ','Files: '),h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/blob/main/population.py',target:'_blank',rel:'noopener'},'population.py'),', ',h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/tree/main/research/projections',target:'_blank',rel:'noopener'},'research/projections')));
 const limits=h('section',{class:'om-panel',id:'limits'},h('h2',null,t('Asosiy cheklovlar','Главные ограничения','Key limitations')),
  h('ul',{class:'om-limits'},[
   mcText(),
   t('Chegaralar tekshiruvi: 660 juft poligon bir-birini kamida 5% ga qoplaydi (993 mahalla, ~10%); 172 juftda bir poligon deyarli butunlay ikkinchisining ichida. Bunday joylarda aholi va boshqa yig‘indilar ikki marta hisoblanadi. Tegishli pasportlarda ogohlantirish bor; tuzatish ishlari davom etmoqda.','Проверка границ: 660 пар полигонов перекрываются не менее чем на 5% (993 махалли, ~10%); в 172 парах один полигон почти целиком внутри другого. Там население и другие суммы учитываются дважды. В паспортах есть предупреждение; исправление — на этапе исследования.','Boundary check: 660 pairs of polygons overlap by 5% or more (993 mahallas, ~10%); in 172 pairs one polygon lies almost entirely inside the other. There, population and other totals are counted twice. Affected passports carry a warning; the fix belongs in the research pipeline.'),
   t('Mahallalar bo‘yicha rasmiy aholi soni e’lon qilinmaydi: mahalla ko‘rsatkichlari alohida hisob emas, balki tumanning rasmiy jamini taqsimlash natijasi.','Официальная численность по махаллям не публикуется: показатели махаллей — распределение официального итога района, а не отдельный учёт.','Official population is not published at mahalla level: mahalla figures distribute the official district total and are not a separate count.'),
   t('Ikkala aholi modeli ham tumanlar bo‘yicha rasmiy ma’lumotdan farq qiladi: GHSL tumanlarning 70 foizida ±25% oralig‘ida (Toshkentning ko‘p qavatli uylar ko‘p bo‘lgan janubiy tumanlarida 3–5 baravar ko‘p), WorldPop esa atigi 30 foizida. Shuning uchun yillik qator va bog‘cha bahosi tumanning rasmiy jamiga bog‘langan.','Обе модели населения расходятся с официальными итогами районов: GHSL в пределах ±25% в 70% районов (в новых многоэтажных южных районах Ташкента завышение в 3–5 раз), WorldPop — лишь в 30%. Поэтому годовой ряд и оценка по детсадам привязаны к официальным итогам районов.','Both population models diverge from official district totals: GHSL is within ±25% in 70% of districts (3–5 times too high in Tashkent’s new high-rise southern districts), WorldPop in only 30%. The annual series and the kindergarten estimate are therefore anchored to official district totals.'),
   t('Tuman ko‘rsatkichlari (ishsizlik, ish haqi va boshqalar) tumandagi barcha mahallalar uchun bir xil.','Районные показатели (безработица, зарплата и т.д.) одинаковы для всех махаллей района.','District indicators (unemployment, wages, etc.) are the same for every mahalla in the district.'),
   t('Iqlim ma’lumotlari yirik kataklar (5–50 km) bo‘yicha olingan, shuning uchun mahalla ichidagi farqlarni ko‘rsatmaydi.','Климатические данные — на крупной сетке (5–50 км), внутримахаллинские различия не видны.','Climate data are on coarse grids (5–50 km) and cannot show differences within a mahalla.'),
   t('Xizmatlargacha piyoda masofa faqat muassasalar xaritasi tekshirilgan joylarda ko‘rsatiladi. Maktablar: Giga ro‘yxati (10 438 ta); bolalarning kamida 80 foizi uchun yo‘l topilgan {{EDU_N}} mahalla. Birlamchi tibbiy yordam: faqat rasmiy ambulator muassasalarning kamida 80 foizi xaritada bor tumanlarda. Bog‘cha, shifoxona va jamoat transporti bekatlarigacha masofa ko‘rsatilmaydi: xarita to‘liq emas yoki uni tekshirish uchun rasmiy ma’lumot yo‘q. Yo‘l ma’lumotlarini avval tekshirish kerak bo‘lgan hududlar: Qashqadaryo, Jizzax, Sirdaryo.','Пешая доступность показывается только там, где карта учреждений проверена. Школы: список Giga (10 438), {{EDU_N}} махалли, где маршрут найден не менее чем для 80% детей. Первичная медпомощь: только в районах, где на карте не менее 80% официальных амбулаторных учреждений. Расстояния до детских садов, больниц и остановок не показываются: карта неполна или нет официального учёта для её проверки. Регионы, где дорожные данные нужно проверить в первую очередь: Кашкадарья, Джизак, Сырдарья.','Walking access is shown only where the facility map has been checked. Schools: the Giga list (10,438), in the {{EDU_N_EN}} mahallas where at least 80% of children could be routed. Primary health care: only in districts whose map holds at least 80% of the official outpatient facilities. Distances to kindergartens, hospitals and public-transport stops are not shown: the map is incomplete or there is no official count to check it against. Regions where road data need review first: Qashqadaryo, Jizzax, Sirdaryo.'),
   t('Tibbiy yordamgacha masofa: OpenStreetMap’da {{PC_N}} ta birlamchi tibbiy yordam nuqtasi bor, Statistika agentligi esa {{OUT_N}} ta ambulator muassasani hisobga olgan ({{OUT_Y}}). Tumanlar medianasida rasmiy muassasalarning atigi ~{{PC_MED}} foizi xaritada, faqat {{PC_80}} ta tumanda 80 foizdan ko‘p. Shuning uchun masofa faqat shu tumanlarda ko‘rsatiladi; shifoxonalar bo‘yicha natija berilmaydi.','Расстояние до медпомощи: в OpenStreetMap {{PC_N}} точек первичной помощи, а Агентство статистики учитывает {{OUT_N}} амбулаторных учреждений ({{OUT_Y}}). В медианном районе на карте ~{{PC_MED}}% официальных учреждений, лишь в {{PC_80}} районах — больше 80%. Поэтому расстояние до медпомощи показывается только там; по больницам результат не показывается.','Distance to health care: OpenStreetMap has {{PC_N_EN}} primary-care points, while the Statistics Agency counts {{OUT_N_EN}} outpatient facilities ({{OUT_Y}}). The median district has about {{PC_MED}}% of its official facilities on the map and only {{PC_80}} districts exceed 80%, so distance to health care is shown only there; hospital results are not shown.'),
   t('Muassasalar ro‘yxati (OpenStreetMap) to‘liq emas; xizmatlargacha masofa ko‘rsatkichi tajriba tariqasida berilgan.','Перечень учреждений (OpenStreetMap) неполный; доступность услуг — экспериментальная.','Facility lists (OpenStreetMap) are incomplete; service access is experimental.'),
   t('Signallar — tekshirish kerak bo‘lgan joylar ro‘yxati; ular xavf ehtimoli yoki reyting emas.','Сигналы — список для проверки, а не вероятность риска или рейтинг.','Signals are a shortlist to check, not a risk probability or ranking.')].map(x=>h('li',null,x))),
  h('p',{class:'om-fine'},t('Yangilanishlar: har bir yangilanish avtomatik tekshiruvdan va qo‘lda ko‘rib chiqishdan o‘tadi.','Обновления: каждое обновление данных проходит автоматизированную проверку и экспертный просмотр.','Updates: each data refresh is subject to automated validation checks and manual review.'),' ',h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/blob/main/PIPELINE.md',target:'_blank',rel:'noopener'},'PIPELINE.md')));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Metodologiya va ko‘rsatkichlar','Методология и показатели','Methodology and indicators')),
  h('p',{class:'om-lead'},t('Har bir ko‘rsatkich: ta’rifi, hisoblash usuli, nima uchun kerakligi, xalqaro standartlarga muvofiqligi va manbasi.','Определение каждого показателя, метод расчёта, область применения, соответствие международным стандартам и источник данных.','For each indicator: definition, method of calculation, intended use, correspondence with international standards, and data source.'))),
  h('div',{class:'om-doc'},toc,h('div',{class:'om-doc-body'},evid,popRule,...sections,sources,limits)));
 if(location.hash){const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(el){el.classList.add('is-target');setTimeout(()=>el.scrollIntoView({block:'start'}),0)}}
}

// ================= kindergartens =================
let K=null,KPTS=null,kSel=null,kRegion='';
async function loadKids(){
 const [k,b64]=await Promise.all([get('/assets/atlas/kids.json'),fetch('/assets/preschools.b64').then(r=>r.text())]);
 const bytes=Uint8Array.from(atob(b64.trim()),c=>c.charCodeAt(0));
 KPTS=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());K=k;
}
const km=(a,b,c,d)=>{const r=Math.PI/180,x=(d-b)*r*Math.cos((a+c)/2*r),y=(c-a)*r;return 6371*Math.hypot(x,y)};
function stat(n,label,sub){return h('div',{class:'om-stat'},h('strong',null,n),h('span',null,label),sub?h('small',null,sub):null)}
function renderKids(){
 document.title=t('Bog‘chalar','Детские сады','Kindergartens')+' · Ochiq Mahalla';chrome();setUrl({m:kSel,region:kRegion||null});
 const app=document.getElementById('app'),src=h('a',{href:window.OMG.sources.hisob[1],target:'_blank',rel:'noopener'},t('Hisob palatasi, 2027-yil budjeti loyihasi bo‘yicha xulosa (UzDaily, 04.12.2026)','Счётная палата, заключение по проекту бюджета 2027 (UzDaily, 04.12.2026)','Accounts Chamber, opinion on the draft 2027 budget (UzDaily, 04.12.2026)'));
 const stats=h('div',{class:'om-stats'},
  stat('1,7 '+t('mln','млн','mn'),t('bola navbatda','детей в очереди','children waiting'),t('1,2 mln — 3 yoshgacha, 507 ming — 3–7 yosh','1,2 млн — до 3 лет, 507 тыс. — 3–7 лет','1.2 mn under 3, 507,000 aged 3–7')),
  stat('73,5%',t('qamrab olish, 3–7 yosh (2026-yil, 9 oy)','охват 3–7 лет (9 мес. 2026)','coverage, ages 3–7 (9 months 2026)'),t('2026-yil maqsadi — 78%','цель на 2026 г. — 78%','2026 target: 78%')),
  stat('68 / 208',t('tuman va shaharda ko‘rsatkich o‘rtachadan past','районов и городов ниже среднего','districts and cities below average'),null),
  stat('37 091',t('maktabgacha tashkilot','дошкольных организаций','preschool organisations'),t('7 225 davlat · 29 866 nodavlat','7 225 гос. · 29 866 негос.','7,225 state · 29,866 non-state')));
 const gauge=h('div',{class:'om-gauge',role:'img','aria-label':'73,5% / 78%'},h('span',{class:'om-gauge-fill',style:'width:73.5%'}),h('span',{class:'om-gauge-target',style:'left:78%'},h('small',null,t('maqsad 78%','цель 78%','target 78%'))));
 const low=[['Ko‘kdala tumani',43.8],['Namangan',47.1],['Urgut tumani',48.2],[t('Respublika','Страна','Uzbekistan'),73.5]];
 const lowBars=h('ol',{class:'om-bars om-bars-static'},low.map(([n,v])=>h('li',null,h('div',{class:'om-barrow'},h('span',{class:'om-bar-label'},n),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill'+(v>70?' is-nat':''),style:`width:${v}%`})),h('span',{class:'om-bar-value'},String(v).replace('.',lang==='en'?'.':',')+'%')))));
 const over=h('div',{class:'om-over'},h('div',{class:'om-over-bar'},h('span',{class:'om-over-cap',style:`width:${100*90/317}%`},'90'),h('span',{class:'om-over-extra'},'+227')),
  h('p',null,t('Andijon tumanidagi 26-son bog‘cha: 90 o‘ringa 317 bola — sig‘imdan 3,5 baravar ko‘p.','Детский сад №26 Андижанского района: 317 детей на 90 мест — в 3,5 раза больше вместимости.','Kindergarten No. 26, Andijan district: 317 children in 90 places — 3.5 times its capacity.')));
 const national=h('section',{class:'om-panel'},h('div',{class:'om-panel-head'},h('h2',null,t('Mamlakat bo‘yicha holat','Ситуация по стране','The national picture'),info('kg_coverage',t('Qamrab olish','Охват','Coverage'))),h('p',null,src)),
  stats,h('div',{class:'om-kids-grid'},h('div',null,h('h3',null,t('Qamrab olish va maqsad','Охват и цель','Coverage vs target')),gauge,h('h3',null,t('Qamrab olish eng past hududlar','Самый низкий охват','Lowest coverage')),lowBars),
   h('div',null,h('h3',null,t('Bog‘chalar sig‘imidan ortiq to‘lishi: bir misol','Перегрузка: один пример','Overcrowding: one example')),over,
    h('p',{class:'om-fine'},t('Hisob palatasi: yangi o‘rinlarni rejalashtirishda navbatda turgan bolalar soni hisobga olinmagan.','Счётная палата: при планировании новых мест очередь не учитывалась.','Accounts Chamber: queues were not considered when new places were planned.')))));
 // Mahalla level
 const rows=NAMES.map((r,i)=>[r,K.rows[i]]);
 const regionSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onchange:e=>{kRegion=e.target.value;renderKids()}},h('option',{value:''},t('Barcha hududlar','Все регионы','All regions')),Object.entries(M.regions).sort((a,b)=>a[1].localeCompare(b[1],loc())).map(([k,n])=>h('option',{value:k,selected:kRegion===k},n)));
 const flagged=K.rows.filter(k=>k[4]).length;
 const top=rows.filter(([r,k])=>k[0]!=null&&!k[4]&&(!kRegion||M.districts[r[2]][1]===kRegion)).sort((a,b)=>b[1][0]-a[1][0]).slice(0,15);
 const maxC=top.length?top[0][1][0]:1;
 const topList=h('ol',{class:'om-bars om-bars-static'},top.map(([r,k])=>h('li',null,h('button',{type:'button',class:'om-barrow',onclick:()=>{kSel=r[0];renderKids();document.getElementById('kSel').scrollIntoView({behavior:'smooth',block:'start'})}},
  h('span',{class:'om-bar-label'},r[1],h('small',null,distName(r[2]))),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill is-kids',style:`width:${(100*k[0]/maxC).toFixed(1)}%`})),h('span',{class:'om-bar-value'},'≈'+num(k[0],0))))));
 let detail=h('p',{class:'om-fine'},t('Mahallani qidiring yoki ro‘yxatdan tanlang.','Найдите махаллю или выберите её из списка.','Search for a mahalla or select one from the list.'));
 if(kSel&&BYID.has(kSel)){const idx=NAMES.findIndex(r=>r[0]===kSel),r=NAMES[idx],k=K.rows[idx];
  const near=KPTS.map(p=>[km(k[2],k[3],p[0],p[1]),p]).sort((a,b)=>a[0]-b[0]).slice(0,5);
  detail=h('div',{class:'om-kdetail'},h('h3',null,h('a',{href:'/mahalla/'+r[0]+'?lang='+lang},r[1]),h('small',null,distName(r[2])+' · '+regName(r[2]))),
   k[4]?h('p',{class:'om-warnline'},t('Diqqat: bu poligonda aholi juda ko‘p (25 000+) — chegarada xato bo‘lishi mumkin, baho ishonchsiz.','Внимание: население полигона очень большое (25 000+) — вероятна ошибка границ, оценка ненадёжна.','Warning: this polygon’s population is very large (25,000+) — likely a boundary error; the estimate is unreliable.')):null,
   h('div',{class:'om-stats om-stats-sm'},stat('≈'+num(k[0]??0,0),t('3–5 yoshli bola','детей 3–5 лет','children aged 3–5'),[badge('model'),k[5]!=null?h('span',{class:'om-range'},' · ',t(`${k[7]} xil usul bo‘yicha oraliq: ${num(k[5],0)}–${num(k[6],0)}`,`разброс по ${k[7]} методам: ${num(k[5],0)}–${num(k[6],0)}`,`range across ${k[7]} methods: ${num(k[5],0)}–${num(k[6],0)}`)):null])),
   h('h4',null,t('OpenStreetMap’dagi eng yaqin bog‘chalar. Xaritada bog‘chalarning atigi ~6 foizi bor, yaqinroq bog‘cha bo‘lishi mumkin','Ближайшие детские сады в OpenStreetMap — на карте ~6% садов, ближе могут быть другие','Nearest kindergartens on OpenStreetMap — the map holds ~6% of kindergartens; closer ones may exist'),info('kg_points',t('Xaritadagi bog‘chalar','Сады на карте','Mapped kindergartens'))),
   h('ul',{class:'om-near'},near.map(([d,p])=>h('li',null,h('span',null,p[3]||p[5]||t('Nomsiz','Без названия','Unnamed')),h('b',null,num(d,1)+' km')))),
   h('div',{class:'om-filters'},h('a',{class:'om-btn om-btn-primary',href:'/xarita?lang='+lang+'&layer=kg_children&m='+r[0]},t('Xaritada ko‘rish','Показать на карте','Show on map')),h('a',{class:'om-btn',href:'/mahalla/'+r[0]+'?lang='+lang},t('Pasport','Паспорт','Passport'))))}
 const search=h('div',{class:'om-search'},h('input',{type:'search',id:'kSearch',autocomplete:'off',placeholder:t('Mahalla nomi…','Название махалли…','Mahalla name…'),'aria-label':t('Mahalla qidirish','Поиск махалли','Search mahalla'),
  oninput:e=>{const q=norm(e.target.value.trim()),res=document.getElementById('kRes');res.replaceChildren();if(q.length<2)return;const hits=NAMES.filter(r=>norm(r[1]).includes(q)).slice(0,8);
   res.replaceChildren(...hits.map(r=>h('button',{type:'button',onclick:()=>{kSel=r[0];renderKids()}},h('strong',null,r[1]),h('span',null,distName(r[2])+' · '+regName(r[2])))))}}),h('div',{class:'om-results',id:'kRes'}));
 const local=h('section',{class:'om-panel',id:'kSel'},h('div',{class:'om-panel-head'},h('h2',null,t('Mahallalar bo‘yicha ehtiyoj','Спрос на уровне махалли','Demand at mahalla level'),info('kg_children',t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'))),
   h('p',null,t(`3–5 yoshli bolalar: tumanlar bo‘yicha rasmiy son (SIAT, {{KY}}; jami ${num(K.total,0)}) mahallalarga aholi ulushiga qarab taqsimlangan. Bu — ehtiyoj; mavjud o‘rinlar soni mahallalar bo‘yicha e’lon qilinmagan.`,`Дети 3–5 лет: официальное число по районам (SIAT, {{KY}}; всего ${num(K.total,0)}), распределено по махаллям по доле населения. Это спрос; предложение (места) по махаллям не опубликовано.`,`Children aged 3–5: official district counts (SIAT, {{KY}}; ${num(K.total,0)} in total), allocated to mahallas by population share. This is demand; supply (places) is not published by mahalla.`))),
  h('div',{class:'om-kids-grid'},h('div',null,h('div',{class:'om-filters'},regionSel),h('h3',null,t('Eng ko‘p bolali 15 mahalla','15 махаллей с наибольшим числом детей','15 mahallas with the most children')),topList,h('p',{class:'om-fine'},t(`Aholisi 25 000 dan ortiq ${flagged} ta poligon ro‘yxatga kiritilmagan: bitta mahalla uchun bu ehtimoldan yiroq.`,`${flagged} полигонов с населением свыше 25 000 исключены: маловероятно для одной махалли.`,`${flagged} polygons above 25,000 residents are left out: implausible for a single mahalla.`))),h('div',null,search,detail)));
 const need=h('section',{class:'om-panel om-need'},h('h2',null,t('Mahallalar bo‘yicha bog‘chalar to‘lib ketishini o‘lchash uchun kerakli ma’lumotlar','Данные, необходимые для оценки перегрузки на уровне махалли','Data required to measure overcrowding at mahalla level')),
  h('ul',null,[t('Har bir bog‘chaning manzili, loyiha sig‘imi va amalda qatnayotgan bolalar soni (Maktabgacha va maktab ta’limi vazirligi).','Адрес, проектная вместимость и фактическое число детей каждого сада (Министерство дошкольного и школьного образования).','Each kindergarten’s address, design capacity and actual enrolment (Ministry of Preschool and School Education).'),
   t('Navbatda turgan bolalar soni — mahalla yoki tuman bo‘yicha.','Число детей в очереди по махаллям или районам.','Children in the queue by mahalla or district.'),
   t('Tuman yoki hudud bo‘yicha o‘rinlar soni (SIAT hozircha o‘rinlarni bolalar soniga teng ko‘rsatadi).','Число мест по районам или регионам (SIAT пока показывает места равными числу детей).','Places by district or region (SIAT currently reports places equal to enrolment).')].map(x=>h('li',null,x))),
  h('p',{class:'om-fine'},t('Diqqat: SIAT so‘nggi yil uchun hududlardagi o‘rinlar sonini bolalar soniga teng ko‘rsatgan, shuning uchun bog‘chalar qanchalik to‘lganini hisoblab bo‘lmaydi.','Внимание: SIAT за последний год показывает число мест равным числу детей во всех регионах, поэтому загрузку по нему рассчитать нельзя.','Note: for the latest year SIAT reports places equal to enrolment in every region, so utilisation cannot be computed from it.')));
 // Official regional coverage (SIAT 767), 2025, against the 78% target; national trend since 2012.
 const regs=Object.entries(K.regions).map(([k,d])=>[k,d.coverage[d.coverage.length-1]]).sort((a,b)=>a[1]-b[1]);
 const natNow=K.national[K.national.length-1];
 const regBars=h('ol',{class:'om-bars om-bars-static om-cov'},regs.map(([k,v])=>h('li',null,h('button',{type:'button',class:'om-barrow',onclick:()=>{kRegion=k;renderKids();document.getElementById('kSel').scrollIntoView({behavior:'smooth',block:'start'})}},
  h('span',{class:'om-bar-label'},M.regions[k]),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill'+(v<natNow?' is-low':' is-nat'),style:`width:${v}%`}),h('span',{class:'om-bar-target',style:'left:78%'})),h('span',{class:'om-bar-value'},num(v,1)+'%')))));
 const yrs=K.years,nat=K.national,W2=320,H2=90,px=j=>8+(W2-16)*j/(yrs.length-1),py=v=>H2-14-(H2-28)*v/100;
 const trend=h('figure',{class:'om-trend'},(()=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox',`0 0 ${W2} ${H2}`);s.setAttribute('role','img');s.setAttribute('aria-label',`${yrs[0]}: ${nat[0]}% → ${yrs.at(-1)}: ${natNow}%`);
   s.innerHTML=`<line x1="8" x2="${W2-8}" y1="${py(78)}" y2="${py(78)}" stroke="#c24e14" stroke-dasharray="4 3"/><polyline fill="none" stroke="#0F5A4A" stroke-width="2.5" points="${nat.map((v,j)=>v==null?'':px(j)+','+py(v)).join(' ')}"/><circle cx="${px(yrs.length-1)}" cy="${py(natNow)}" r="4" fill="#0F5A4A"/><text x="8" y="${H2-2}" font-size="10" fill="#55665F">${yrs[0]}: ${num(nat[0],1)}%</text><text x="${W2-8}" y="${H2-2}" font-size="10" fill="#55665F" text-anchor="end">${yrs.at(-1)}: ${num(natNow,1)}%</text>`;return s})(),
  h('figcaption',null,t('Respublika bo‘yicha qamrab olish, 2012–2025 (SIAT). Uzuq chiziq — 78% maqsad.','Охват по стране, 2012–2025 (SIAT). Пунктир — цель 78%.','National coverage, 2012–2025 (SIAT). Dashed line: 78% target.')));
 const regional=h('section',{class:'om-panel'},h('div',{class:'om-panel-head'},h('h2',null,t('Hududlar bo‘yicha qamrab olish, 2025','Охват по регионам, 2025','Coverage by region, 2025'),info('kg_coverage',t('Qamrab olish','Охват','Coverage'))),
   h('p',null,h('a',{href:'https://siat.stat.uz/',target:'_blank',rel:'noopener'},t('SIAT, Statistika agentligi (767-to‘plam)','SIAT, Агентство статистики (набор 767)','SIAT, Statistics Committee (dataset 767)')),' · ',t('3–7 yoshli bolalar ulushi, %','доля детей 3–7 лет, %','share of children aged 3–7, %'))),
  h('div',{class:'om-kids-grid'},h('div',null,regBars,h('p',{class:'om-fine'},t('Qizil chiziq — 2026-yil maqsadi (78%). Hududni bossangiz, mahallalar ro‘yxatida faqat shu hudud qoladi.','Красная черта — цель 2026 г. (78%). Нажмите на регион, чтобы отфильтровать список махаллей.','The red mark is the 2026 target (78%). Click a region to filter the mahalla list.'))),
   h('div',null,trend,h('p',{class:'om-fine'},t('SIAT 2025-yil uchun barcha hududlarda o‘rinlar sonini bolalar soniga teng ko‘rsatgan, shuning uchun rasmiy ma’lumotlardan bog‘chalar qanchalik to‘lganini hisoblab bo‘lmaydi.','SIAT за 2025 г. показывает число мест равным числу детей во всех регионах, поэтому загрузку по официальным данным рассчитать нельзя.','For 2025 SIAT reports places equal to enrolment in every region, so utilisation cannot be computed from official data.')))));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Maktabgacha ta’lim: o‘rinlar yetishmovchiligi','Дошкольное образование: дефицит мест','Pre-school education: the capacity gap')),
  h('p',{class:'om-lead'},t('Navbatda turgan bolalar, qamrab olishdagi hududiy farqlar va mahallalar bo‘yicha ehtiyoj. Rasmiy ko‘rsatkichlar manbasi bilan berilgan; mahalla qiymatlari — model bahosi.','Численность детей в очереди, региональные различия в уровне охвата и спрос на уровне махалли. Официальные показатели приводятся с источниками; значения по махаллям являются модельными оценками.','The number of children awaiting places, regional differences in enrolment coverage and demand at mahalla level. Official figures are cited with sources; mahalla-level values are model estimates.'))),
  national,regional,local,need);
}


// ================= home =================
// Home-page notice on the vintage of mahalla boundaries (numbers from mahalla_count.json when loaded).
function boundaryNotice(){const y=MC?MC.year:2026,py=MC?MC.prev_year:2025,a=MC?num(MC.series[String(py)],0):'9 452',b=MC?num(MC.national,0):'8 994',n=num(M.mahallas,0);
 return h('details',{class:'om-home-notice',role:'note'},h('summary',null,t(`Xaritadagi ${n} ta mahalla ${py}-yilgi birlashtirishdan oldingi chegaralarda; rasmiy son ${y}-yilda ${b} ta (SIAT).`,`На карте ${n} махаллей в границах до укрупнения ${py} г.; официальное число в ${y} г. — ${b} (SIAT).`,`The map shows ${n} mahallas within their pre-${py} consolidation boundaries; the official count for ${y} is ${b} (SIAT).`),' ',h('span',null,t('Batafsil','Подробнее','Details'))),
  h('p',null,t(`Xaritadagi ${n} ta mahalla chegarasi ${py}-yilda mahallalar birlashtirilishidan oldingi holatda. Rasmiy ma’lumotlarga ko‘ra, mahallalar soni ${py}-yilda ${a} ta, ${y}-yilda ${b} ta bo‘lgan (SIAT). Viloyat kengashlarining e’lon qilingan qarorlari bo‘yicha birlashtirilgan mahallalar xaritada va pasportlarda qaysi mahallaga qo‘shilgani bilan belgilangan. Qarorlari hali kiritilmagan hududlarda mahalla eski nomi va chegarasi bilan ko‘rinishi mumkin. Rasmiy son har hafta yangilanadi.`,
   `Границы ${n} махаллей на карте отражают состояние до укрупнения махаллей в ${py} г. По официальным данным, число махаллей составило ${a} в ${py} г. и ${b} в ${y} г. (SIAT). Махалли, объединённые по опубликованным решениям областных Кенгашей, отмечены на карте и в паспортах с указанием махалли-правопреемника. В регионах, решения по которым ещё не внесены, махалля может отображаться под прежним названием и в прежних границах. Официальное число обновляется еженедельно.`,
   `The ${n} mahalla boundaries on the map reflect the situation before the ${py} consolidation of mahallas. According to official statistics, the number of mahallas was ${a} in ${py} and ${b} in ${y} (SIAT). Mahallas merged under published regional council decisions are labelled on the map and in the passports with the mahalla they joined. In regions whose decisions have not yet been incorporated, a mahalla may still appear under its former name and boundary. The official count is refreshed weekly.`)),
  h('a',{href:'/metodologiya?lang='+lang+'#limits'},t('Batafsil: metodologiya va cheklovlar','Подробнее: методология и ограничения','Details: methodology and limitations')))}
// Design principles (shown on the home and About pages; enforced by size checks in smoke.py).
const PRINCIPLES=[
 ['open',['Ochiq kirish','Открытый доступ','Open access'],['Ro‘yxatdan o‘tish yoki tizimga kirish shart emas; barcha sahifalar va fayllar ochiq.','Регистрация и вход не требуются; все страницы и выгрузки общедоступны.','No login or registration; every page and download is public.']],
 ['fast',['Sekin internetda ham tez','Быстро даже при медленном интернете','Fast on slow connections'],['Ma’lumotlar oldindan siqilgan va keshlanadi; aksariyat sahifalar 350 KB dan kam yuklanadi.','Данные заранее сжаты и кэшируются; большинство страниц загружают менее 350 КБ.','Data are pre-compressed and cached; most pages transfer less than 350 KB.']],
 ['mobile',['Telefonda qulay xarita','Карта для мобильных устройств','Mobile-friendly maps'],['Xarita, pasportlar va tuman sahifalari telefonda ham, sensorli ekranda ham ishlaydi.','Карта, паспорта и профили районов работают на экране телефона и с сенсорным управлением.','The map, passports and district profiles work on phone screens with touch controls.']],
 ['light',['Yengil chegaralar, ma’lumot kerak bo‘lganda yuklanadi','Облегчённые границы, загрузка по запросу','Lightweight boundaries, data on demand'],['Chegaralar ko‘rsatish uchun soddalashtirilgan; batafsil chegara va ko‘rsatkichlar faqat kerak bo‘lganda yuklanadi.','Границы упрощены для отображения; детальная геометрия и показатели загружаются только при необходимости.','Boundaries are simplified for display; detailed geometry and indicators load only when needed.']],
 ['share',['Ulashish uchun havolalar','Ссылки для обмена','Shareable links'],['Har bir mahalla, tuman, xarita ko‘rinishi va taqqoslashning o‘z havolasi va QR-kodi bor.','У каждой махалли, района, вида карты и сравнения есть собственная ссылка и QR-код.','Every mahalla, district, map view and comparison has its own link and QR code.']],
 ['instant',['Raqamlar darhol ko‘rinadi','Показатели сразу','Indicators at once'],['Asosiy raqamlar sahifa ochilishi bilan ko‘rinadi; hech qanday so‘rov yoki shakl to‘ldirish shart emas.','Ключевые показатели видны сразу при открытии страницы; запросы и формы не нужны.','Key figures appear on first view; no queries or forms are needed.']],
 ['transparent',['Ochiq manba va usullar','Прозрачные источники и методология','Transparent sources and methods'],['Har bir raqam manbasi, davri va turi bilan beriladi; metodologiya va dastur kodi ochiq.','Каждая цифра — с источником, периодом и типом данных; методология и код открыты.','Every figure shows its source, period and evidence type; the methodology and code are public.']],
 ['global',['O‘zbekistonda ham, xorijda ham ochiladi','Доступно в Узбекистане и за рубежом','Accessible in Uzbekistan and abroad'],['Shriftlar saytning o‘zida saqlanadi, tashqi xizmatlarga deyarli bog‘liq emas; xaritaning fon qatlami yuklanmasa ham chegaralar va ko‘rsatkichlar ishlayveradi.','Шрифты размещены на самом сайте, зависимость от внешних сервисов минимальна; границы и показатели работают даже без фоновой подложки карты.','Fonts are self-hosted and third-party dependencies are minimal; boundaries and indicators work even if the background map tiles do not load.']]];
function principles(compact){return h('section',{class:'om-principles'+(compact?' is-compact':''),id:'principles'},
 h('h2',null,t('Loyiha tamoyillari','Принципы проекта','Design principles')),
 h('ul',null,PRINCIPLES.map(([k,title,text])=>h('li',null,h('strong',null,pick(title)),h('span',null,pick(text))))))}
// What the site is for, who it helps, and how to read its numbers: for first-time visitors.
function purposeSection(){
 const L=p=>{const [u,hs]=p.split('#');return u+(u.includes('?')?'&':'?')+'lang='+lang+(hs?'#'+hs:'')};
 const who=(k,title,text,links)=>h('div',{class:'om-who'},h('h3',null,title),h('p',null,text),h('ul',{class:'om-home-links'},links.map(([u,l])=>h('li',null,h('a',{href:L(u)},l)))));
 const read=(mark,title,text)=>h('div',{class:'om-read'+(mark?'':' is-plain')},mark?h('div',{class:'om-read-mark','aria-hidden':'true'},mark):null,h('div',null,h('strong',null,title),h('p',null,text)));
 const strip=h('span',{class:'om-read-strip'},h('i',{class:'om-read-box'}),h('i',{class:'om-read-med'}),h('i',{class:'om-read-dot'}));
 const bar=h('span',{class:'om-read-bar'},h('i'));
 return h('section',{class:'om-purpose'},
  h('div',{class:'om-purpose-head'},h('h2',null,t('Bu sayt nima uchun?','Для чего этот сайт?','What is this site for?')),
   h('p',null,t('Ochiq Mahalla O‘zbekistondagi 9 mingdan ortiq mahalla haqidagi tarqoq ma’lumotlarni bir joyga jamlaydi: aholi, maktab va bog‘chalargacha masofa, issiqlik, qurg‘oqchilik, chang va boshqa xavflar. Har bir mahalla tuman, hudud va butun mamlakat bilan solishtiriladi — shunda qaysi jihat yaxshi, qaysi biri e’tibor talab qilishi ko‘rinadi. Sayt bepul, ro‘yxatdan o‘tish shart emas.','Ochiq Mahalla собирает в одном месте разрозненные данные о более чем 9 тысячах махаллей Узбекистана: население, доступность школ и детских садов, жара, засуха, пыль и другие риски. Каждая махалля сравнивается с районом, регионом и страной — так видно, что в порядке, а что требует внимания. Сайт бесплатный, регистрация не нужна.','Ochiq Mahalla brings scattered data on more than 9,000 mahallas in Uzbekistan into one place: population, access to schools and kindergartens, heat, drought, dust and other risks. Each mahalla is compared with its district, its region and the whole country, so you can see what is going well and what needs attention. The site is free and needs no registration.'))),
  h('div',{class:'om-who-grid'},
   who('kids',t('Aholi va mahalla faollari','Жители и активисты махалли','Residents and mahalla activists'),t('Mahallangiz raqamlarini ko‘ring, qo‘shni mahallalar bilan solishtiring va pasportni fuqarolar yig‘iniga olib boring.','Посмотрите цифры своей махалли, сравните с соседями и возьмите паспорт на собрание.','See your mahalla’s figures, compare it with its neighbours and take the profile to a community meeting.'),[['/mahalla',t('Mahallamni topish','Найти свою махаллю','Find my mahalla')],['/taqqoslash',t('Taqqoslash','Сравнить','Compare')]]),
   who('tuman',t('Hokimliklar va mahalla raislari','Хокимияты и председатели махаллей','Local government and mahalla chairs'),t('Maktab, bog‘cha, suv yoki issiqlik bo‘yicha qaysi mahallalarga birinchi navbatda e’tibor berish kerakligini aniqlang.','Определите, каким махаллям в первую очередь нужно внимание по школам, детсадам, воде или жаре.','See which mahallas need attention first on schools, kindergartens, water or heat.'),[['/hudud',t('Hududlar va tumanlar','Регионы и районы','Regions and districts')],['/ogohlantirish',t('Erta ogohlantirish','Раннее предупреждение','Early warning')]]),
   who('method',t('Tadqiqotchilar va jurnalistlar','Исследователи и журналисты','Researchers and journalists'),t('Ma’lumotlarni manbasi va hisoblash usuli bilan yuklab oling, iqtibos keltiring va o‘zingiz tahlil qiling.','Скачайте данные с источниками и методикой, цитируйте и проводите свой анализ.','Download the data with sources and methods, cite it and run your own analysis.'),[['/yuklash',t('Ochiq ma’lumotlar','Открытые данные','Open data')],['/metodologiya',t('Metodologiya','Методология','Methodology')]]),
   who('map',t('Xalqaro tashkilotlar va dasturlar','Международные организации и программы','International organisations and programmes'),t('Dala tashrifi uchun mahallalarni saralang yoki loyihalaringiz ro‘yxatini yuklab, qamrovdagi bo‘shliqlarni ko‘ring.','Отберите махалли для выезда или загрузите список своих проектов и посмотрите пробелы в охвате.','Shortlist mahallas for field visits, or upload your project list to see gaps in coverage.'),[['/saralash',t('Saralash','Отбор','Shortlist')],['/loyiham',t('Loyihamni xaritaga tushirish','Мой проект на карте','Map my project')],['/hamkorlik',t('Pilot loyiha haqida bog‘lanish','Связаться о пилотном проекте','Get in touch about a pilot')]])),
  h('div',{class:'om-purpose-more'},h('a',{class:'om-btn om-btn-primary',href:L('/mahalla/52')},t('Namunaviy pasportni ko‘rish →','Посмотреть пример паспорта →','See an example profile →')),
   h('span',null,t('Mavzular:','Темы:','Topics:')),h('ul',{class:'om-home-links'},[['/maktablar',t('Maktablar','Школы','Schools')],['/bogchalar',t('Bog‘chalar','Детские сады','Kindergartens')],['/tibbiyot',t('Tibbiy xizmatlar','Медицинские услуги','Healthcare')],['/xarita',t('Mamlakat xaritasi','Национальная карта','National map')]].map(([u,l])=>h('li',null,h('a',{href:L(u)},l))))),
  h('div',{class:'om-read-wrap'},h('h2',null,t('Raqamlarni qanday tushunish kerak','Как читать цифры','How to read the numbers')),
   h('div',{class:'om-read-grid'},
    read(strip,t('Mediana — “odatiy” mahalla','Медиана — «типичная» махалля','Median: the typical mahalla'),t('Respublika medianasi — mamlakatdagi barcha mahallalar kichigidan kattasiga qarab tizilganda o‘rtada turgan qiymat: mahallalarning yarmida undan yuqori, yarmida past. Mahallangiz (nuqta) medianadan (chiziq) yuqori yoki past bo‘lishi o‘z-o‘zidan yaxshi ham, yomon ham emas — bu ko‘rsatkich nimani o‘lchashiga bog‘liq.','Медиана по стране — значение посередине, если выстроить все махалли по порядку: половина выше, половина ниже. Если ваша махалля (точка) выше или ниже медианы (черта), это само по себе ни хорошо, ни плохо — всё зависит от того, что измеряет показатель.','The national median is the value in the middle when all mahallas are lined up: half are above it and half below. Your mahalla (the dot) being above or below the median (the line) is not good or bad in itself; it depends on what the indicator measures.')),
    read(bar,t('Qulaydan noqulaygacha','Шкала «благоприятно — неблагоприятно»','Favourable to unfavourable'),t('Issiqroq, quruqroq, changliroq yoki ko‘kalamzorlashtirish kamroq bo‘lsa — noqulay. Mahalla mamlakatdagi eng noqulay 20 foiz qatorida bo‘lsa, “E’tibor talab qiladi” ro‘yxatiga tushadi; eng qulay 20 foiz qatorida bo‘lsa — “Kuchli tomonlar”ga.','Жарче, суше, пыльнее или меньше зелени — это неблагоприятно. Если махалля входит в 20% наименее благоприятных по стране, она попадает в список «Требует внимания»; 20% наиболее благоприятных — в «Сильные стороны».','Hotter, drier, dustier or less green counts as unfavourable. A mahalla in the least favourable 20% of the country appears under “Needs attention”; the most favourable 20% under “Strengths”.')),
    read(h('span',{class:'om-read-badges'},badge('official'),badge('satellite'),badge('model')),t('Raqam qayerdan olingan','Тип каждой цифры','What kind of number it is'),t('Rasmiy — Statistika agentligi ma’lumoti. Sun’iy yo‘ldosh — kosmosdan o‘lchangan. Model — bir nechta manba asosida hisoblangan baho. Ssenariy — kelajak haqidagi taxmin. Belgi raqamga qanchalik ishonish mumkinligini ko‘rsatadi.','Официальные — Агентство статистики. Спутник — измерено из космоса. Модель — оценка, рассчитанная по нескольким источникам. Сценарий — предположение о будущем. Метка показывает, насколько точна цифра.','Official: the Statistics Agency. Satellite: measured from space. Model: an estimate calculated from several sources. Scenario: an assumption about the future. The label tells you how firm a number is.')),
    read(null,t('Iqlim xavfi va bardoshlilik','Климатические риски и устойчивость','Climate risk and resilience'),t('Mahalla issiqlik, qurg‘oqchilik va suv tanqisligiga qanchalik duch kelishini ko‘rsatadi: harorat 35°C dan oshgan kunlar, yog‘in, suv yetishmovchiligi, ko‘kalamzor maydon va 2035-yilgacha ssenariylar.','Показывает, насколько махалля подвержена жаре, засухе и нехватке воды: дни выше 35°C, осадки, дефицит воды, зелёный покров и сценарии до 2035 г.','Shows how exposed a mahalla is to heat, drought and water shortage: days above 35°C, rainfall, water deficit, green cover and scenarios to 2035.')),
    read(null,t('Erta ogohlantirish signali','Сигнал раннего предупреждения','Early-warning signal'),t('Bir joyda bir nechta ekologik muammo belgisi to‘planganini bildiradi. Bu xavf bashorati yoki baho emas — joyida tekshirib ko‘rish kerak degan ishora.','Означает, что в одном месте сошлись несколько признаков экологической нагрузки. Это не прогноз и не оценка — это знак, что стоит проверить на месте.','Means several signs of environmental pressure coincide in one place. It is not a forecast or a rating, but a prompt to check on the ground.')),
    read(null,t('Taxminiy raqamlar','Оценочные цифры','Estimated figures'),t('Mahallalar bo‘yicha rasmiy statistika e’lon qilinmaydi, shuning uchun aholi soni kabi raqamlar tumanning rasmiy ko‘rsatkichini mahallalarga taqsimlash yo‘li bilan hisoblanadi. Ular rejalashtirish uchun yaxshi mo‘ljal, lekin aniq hisob emas.','Официальная статистика на уровне махалли не публикуется, поэтому население и подобные цифры получены распределением официального итога района по махаллям. Это хороший ориентир для планирования, но не точный учёт.','Official statistics are not published at mahalla level, so figures such as population come from sharing the district’s official total among its mahallas. They are a good guide for planning, not an exact count.'))),
   h('p',{class:'om-read-more'},h('a',{class:'om-btn',href:L('/qollanma')},t('To‘liq qo‘llanma: atamalar va savollar →','Полное руководство: термины и вопросы →','Full guide: terms and questions →')))));
}
function renderHome(){
 document.title='Ochiq Mahalla — '+t('O‘zbekiston mahallalari haqida ochiq ma’lumotlar','открытые данные махаллей Узбекистана','open data on Uzbekistan’s mahallas');chrome();setUrl({});
 const app=document.getElementById('app');
 const go=id=>{location.href='/mahalla/'+id+'?lang='+lang};
 // 1) Search by name
 const results=h('div',{class:'om-results',id:'homeMatches'});
 let index;
 function close(){results.replaceChildren();input.setAttribute('aria-expanded','false')}
 async function search(){
  close();
  const q=norm(input.value.trim());
  if(q.length<2)return;
  try{await ensureNames()}catch{if(document.activeElement!==input||norm(input.value.trim())!==q)return;results.replaceChildren(h('p',{role:'status'},t('Qidiruvni qayta urinib ko‘ring','Повторите поиск','Try searching again')));return}
  if(document.activeElement!==input||norm(input.value.trim())!==q)return;
  const entry=([id,name,c])=>({id,name,c,key:id?norm(name):UZS.place(name),area:UZS.place((id?distName(c)+' ':'')+regName(c))});
  index??=Object.entries(M.districts).map(([c,d])=>entry([null,d[0],c])).concat(NAMES.map(entry));
  const words=q.split(/\s+/),hits=[];
  for(const r of index){
   if(!words.some(w=>r.key.includes(w))||!words.every(w=>r.key.includes(w)||r.area.includes(w)))continue;
   const score=!r.id&&r.c.startsWith('1735')&&window.KAA&&[r.name,KAA.display(r.name)].some(n=>norm(n.split(' ')[0])===q)?(r.c==='1735401'?-2:-1):r.key===q?0:r.key.startsWith(q+' ')?1:r.key.includes(q)?2:3;
   hits.push({r,score})
  }
  hits.sort((a,b)=>a.score-b.score);
  function show(n){
   results.replaceChildren(...hits.slice(0,n).map(({r})=>h('a',{href:(r.id?'/mahalla/'+r.id:'/tuman/'+encodeURIComponent(r.c))+'?lang='+lang},
    h('strong',null,r.name),h('span',null,(r.id?distName(r.c)+' · ':'')+regName(r.c)))));
   if(!hits.length)results.append(h('p',{class:'om-fine',role:'status'},t('Topilmadi','Не найдено','No matches')));
   if(hits.length>n)results.append(h('button',{type:'button',onclick:()=>{show(n+20);results.children[n].focus()}},t('Yana ko‘rsatish','Показать ещё','Show more')+' ('+hits.length+')'));
  }
  show(8);results.scrollTop=0;input.setAttribute('aria-expanded','true')
 }
 const input=h('input',{type:'search',id:'homeSearch',autocomplete:'off','aria-controls':'homeMatches','aria-expanded':'false',
  onclick:()=>{if(!results.childElementCount)search()},onfocus:()=>{if(!results.childElementCount)search()},oninput:search});
 function keys(e){
  if(e.isComposing)return;
  if(e.key==='Escape'){input.focus();close();return}
  if(e.key==='Enter'&&e.target===input){results.querySelector('a')?.click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();
  const down=e.key==='ArrowDown';
  if(e.target===input)(down?results.firstElementChild:results.lastElementChild)?.focus();
  else ((down?e.target.nextElementSibling:e.target.previousElementSibling)||input).focus()
 }
 // 2) Region → district → mahalla
 const byName=(a,b)=>a[1].localeCompare(b[1],loc());
 const opt=(v,l)=>h('option',{value:v},l);
 const mSel=h('select',{'aria-label':t('Mahalla','Махалля','Mahalla'),disabled:true,onchange:e=>{if(e.target.value)go(e.target.value)}},opt('',t('Mahalla…','Махалля…','Mahalla…')));
 const dSel=h('select',{'aria-label':t('Tuman yoki shahar','Район или город','District or city'),disabled:true,onchange:async e=>{const c=e.target.value;mSel.replaceChildren(opt('',t('Mahalla…','Махалля…','Mahalla…')));mSel.disabled=!c;if(!c)return;await ensureNames();
   mSel.append(...NAMES.filter(r=>r[2]===c).map(r=>[r[0],r[1]]).sort(byName).map(([id,n])=>opt(id,n)));mSel.focus()}},opt('',t('Tuman…','Район…','District…')));
 const rSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onfocus:()=>ensureNames(),onchange:e=>{const k=e.target.value;dSel.replaceChildren(opt('',t('Tuman…','Район…','District…')));mSel.replaceChildren(opt('',t('Mahalla…','Махалля…','Mahalla…')));mSel.disabled=true;dSel.disabled=!k;if(!k)return;
   dSel.append(...Object.entries(M.districts).filter(([,d])=>d[1]===k).map(([c,d])=>[c,d[0]]).sort(byName).map(([c,n])=>opt(c,n)));dSel.focus()}},
  opt('',t('Hudud…','Регион…','Region…')),Object.entries(M.regions).sort(byName).map(([k,n])=>opt(k,n)));
 // First screen: the question, a labelled search, the lists, and the country map beside them.
 input.setAttribute('aria-describedby','homeSearchHint');input.removeAttribute('aria-label');
 input.placeholder=t('Masalan, Gultepa Qumqo‘rg‘on','Например, Гултепа Кумкурган','e.g. Gultepa Qumqo‘rg‘on');
 const br=HERO.breaks,cls=HERO_RAMP;
 const legend=h('figcaption',{class:'om-hero-legend'},h('span',null,t('Aholi zichligi, kishi/km², 2026 (taxminiy)','Плотность населения, чел./км², 2026 (оценка)','Population density, people per km², 2026 (estimate)')),
  h('ul',null,cls.map((c,i)=>h('li',null,h('i',{style:'background:'+c}),i===0?'<'+num(br[0],0):i===4?'≥'+num(br[3],0):num(br[i-1],0)+'–'+num(br[i],0)))));
 const hero=h('section',{class:'om-home-hero','aria-labelledby':'homeQ'},
  h('div',{class:'om-home-copy'},
   h('h1',{id:'homeQ'},t('Mahallamda nimalar bor?','Что есть в моей махалле?','What’s in my mahalla?')),
   h('p',{class:'om-lead'},t('Aholi, maktablar, bog‘chalar, tibbiy xizmatlar va mahallangizdagi g‘olib loyihalarga ajratilgan mablag‘larni ko‘ring.','Узнайте о населении, школах, детских садах, медицине и суммах, выделенных на проекты вашей махалли.','Explore population, schools, preschools, healthcare and funding approved for winning projects in your mahalla.')),
   h('div',{class:'om-home-find'},
    h('label',{for:'homeSearch',class:'om-home-label'},t('Mahalla yoki tuman nomi','Название махалли или района','Mahalla or district name')),
    h('div',{class:'om-search om-home-search',onkeydown:keys,onfocusout:e=>{if(!e.currentTarget.contains(e.relatedTarget))close()}},input,results),
    h('div',{class:'om-home-geo'},h('button',{type:'button',class:'om-btn',onclick:e=>homeLocate(e.currentTarget)},t('Joylashuvim bo‘yicha topish','Найти по моему местоположению','Find by my location')),
     h('span',{id:'homeGeoStatus',role:'status','aria-live':'polite'},t('Mahallangiz nomini bilmasangiz. Joylashuv faqat brauzeringizda ishlatiladi.','Если не знаете название махалли. Местоположение используется только в браузере.','If you don’t know your mahalla’s name. Your location is used only in your browser.'))),
    h('p',{id:'homeSearchHint',class:'om-home-hint'},t('Aniqroq natija uchun tuman nomini ham yozing.','Для точного поиска добавьте название района.','Add the district name to narrow your search.'))),
   ),
  h('figure',{class:'om-home-figure'},
   h('div',{class:'om-home-map'},
    h('img',{src:'/assets/atlas/hero.svg',alt:t('O‘zbekiston mahallalari aholi zichligi bo‘yicha. Xaritani ochish','Махалли Узбекистана по плотности населения. Открыть карту','Uzbekistan’s mahallas by population density. Open the map'),width:'1000',height:'651'})),
   legend,h('a',{class:'map-launch',href:'/xarita?lang='+lang+'&layer=wp_density'},t('Xaritani ochish','Открыть карту','Explore the map')+' ↗')));
 const awards=h('section',{class:'om-panel om-bud',hidden:true});
 get('/assets/atlas/awards.json').then(a=>{
  const stat=(v,l)=>h('div',{class:'om-stat'},h('strong',null,v),h('span',null,l));
  awards.replaceChildren(h('h2',null,t('Tashabbusli budjet','Инициативный бюджет','Participatory budget')+' · '+a.first+'–'+a.last),
   h('div',{class:'om-stats'},stat(num(a.amount/1e12,2)+' '+t('trln so‘m','трлн сум','trillion UZS'),t('Mahallalarga bog‘langan loyihalarning ma’lum ajratmalari','Известные суммы по привязанным проектам','Known awards linked to mahallas')),
    stat(num(a.linked,0),t('Mahallaga bog‘langan loyihalar','Проектов с привязкой к махалле','Projects linked to mahallas')),
    stat(num(a.pending,0),t('Mahallasi aniqlanmoqda','Махалля уточняется','Awaiting mahalla match'))),
   h('p',null,t('Ajratma xarajat emas. Yuqoridan mahallangizni qidiring.','Выделенные средства не означают расходы. Найдите свою махаллю выше.','Awards show approvals, not spending. Search above for your mahalla.')),
   h('a',{class:'om-btn',href:'/investitsiya?lang='+lang},t('Investitsiya ustuvorliklarini solishtirish','Сравнить приоритеты инвестиций','Compare investment priorities')),' · ',
   h('a',{href:'/sifat?lang='+lang},t('Qamrov','Охват','Coverage')+' · '+a.districts+' '+t('tuman va shahar','района и города','districts and cities')+' · '+a.date));
  awards.hidden=false;
 }).catch(()=>awards.remove());
 function icon(i){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',['M2 9l10-6 10 6v12H2z M9 21v-7h6v7 M12 8v3 M5 12v4 M19 12v4','M8 2h8v6h6v8h-6v6H8v-6H2V8h6z','M3 21L15 9 M6 18Q0 5 21 3Q20 23 6 18Z','M2 21h20 M5 17v-4h3v4 M11 17V9h3v8 M17 17V4h3v13'][i]);
  svg.append(path);return svg
 }
 const tasks=[
  ['/maktablar',t('Maktab qancha uzoqda?','Далеко ли школа?','How far is school?')],
  ['/tibbiyot',t('Yaqinda klinika bormi?','Где рядом клиника?','Where is the nearest clinic?')],
  ['/muhit',t('Yozda qayer issiqroq?','Где жарче летом?','Where is it hotter in summer?')],
  ['/investitsiya',t('Qayerga mablag‘ kerak?','Куда направить средства?','Where could funding help?')]];
 // Home offers two ways in: the mahalla's name or the visitor's location (Dec 2026 restructure).
 app.replaceChildren(hero,boundaryNotice(),
  h('p',{class:'om-home-scope'},t('Mahalla chegaralari ochiq manbalar asosida tuzilgan, ular rasmiy kadastr chegarasi emas. ','Границы махаллей составлены по открытым источникам и не являются официальными кадастровыми границами. ','Mahalla boundaries are compiled from open sources and are not an official cadastral delineation. '),
   h('a',{href:'/metodologiya?lang='+lang+'#limits'},t('Cheklovlar →','Ограничения →','Limitations →'))));
}
// Home: air quality (PM2.5) band, from /assets/atlas/air.json (Stage 14, population-weighted by region).
let AIRH=null;
function airSection(){
 const box=h('section',{class:'om-air','aria-labelledby':'airQ'}),UG=t('mkg/m³','мкг/м³','µg/m³');
 const fill=a=>{const n=a.popw_national,yr=a.years[a.years.length-1],who=a.who,R=Object.entries(a.popw_regions).sort((x,y)=>y[1][0]-x[1][0]),mx=Math.max(...R.map(r=>r[1][0]),40);
  const live=h('div',{class:'om-air-now',role:'status','aria-live':'polite'});
  box.replaceChildren(
   h('div',{class:'om-air-copy'},
    h('h2',{id:'airQ'},t('Atmosfera havosining ifloslanish darajasi','Уровень загрязнения атмосферного воздуха','Air pollution level')),
    h('p',{class:'om-air-sub'},t('PM2.5 — diametri 2,5 mikrometrdan kichik, o‘pkaga chuqur kiradigan zarrachalar','PM2.5 — частицы диаметром меньше 2,5 микрометра, проникающие глубоко в лёгкие','PM2.5: particles smaller than 2.5 micrometres that reach deep into the lungs')),
    live,
    h('p',{class:'om-air-big'},h('strong',null,num(n[0],0)+' '+UG),' ',h('span',null,t(`— ${yr}-yilda aholi nafas olgan havodagi PM2.5 ning o‘rtacha miqdori. Bu JSST tavsiya etgan yillik me’yordan (${who} mkg/m³) ${num(n[0]/who,0)} baravar yuqori.`,`— среднее содержание PM2.5 в воздухе, которым дышали жители в ${yr} г. Это в ${num(n[0]/who,0)} раз выше годовой нормы, рекомендованной ВОЗ (${who} мкг/м³).`,`— the average PM2.5 in the air people breathed in ${yr}. That is ${num(n[0]/who,0)} times the WHO annual guideline (${who} µg/m³).`))),
    h('p',null,t(`Mamlakatning barcha mahallalarida ko‘rsatkich me’yordan yuqori. Aholining ${num(n[2],0)} foizi JSSTning eng yumshoq oraliq chegarasi (35 mkg/m³) ham oshib ketgan hududlarda yashaydi.`,`Во всех махаллях страны показатель выше нормы. ${num(n[2],0)}% жителей живут там, где превышена даже самая мягкая промежуточная цель ВОЗ (35 мкг/м³).`,`Every mahalla in the country is above the guideline. ${num(n[2],0)}% of people live where even the WHO’s loosest interim target (35 µg/m³) is exceeded.`)),
    h('div',{class:'om-air-actions'},h('a',{class:'om-btn om-btn-primary',href:'/xarita?lang='+lang+'&layer=air_pm25'},t('Mahallangizni xaritada ko‘ring','Посмотрите свою махаллю на карте','See your mahalla on the map')),
     h('button',{type:'button',class:'om-btn',onclick:()=>{const i=document.getElementById('homeSearch');i.scrollIntoView({behavior:'smooth',block:'center'});i.focus({preventScroll:true})}},t('Mahallam ko‘rsatkichini bilish','Узнать показатель своей махалли','Look up my mahalla'))),
    h('p',{class:'om-fine'},t('Yillik ko‘rsatkich — sun’iy yo‘ldosh, model va kuzatuv stansiyalari ma’lumotlari asosidagi baho (ACAG V6.GL.03, ~1 km), bevosita o‘lchov emas. Qisqa muddatli chang va tuz bo‘ronlari — masalan, Orolbo‘yida — yillik o‘rtachada sezilmasligi mumkin.','Годовой показатель — оценка по данным спутников, модели и станций наблюдения (ACAG V6.GL.03, ~1 км), а не прямое измерение. Кратковременные пыльные и солевые бури — например, в Приаралье — могут не отражаться в среднегодовом значении.','The annual figure is an estimate from satellites, a model and monitoring stations (ACAG V6.GL.03, ~1 km), not a direct measurement. Short dust and salt storms, for example near the Aral Sea, can be hidden in an annual mean.'))),
   h('figure',{class:'om-air-fig'},h('figcaption',null,t(`Hududlar bo‘yicha o‘rtacha (aholi soniga ko‘ra), ${yr}-yil · vertikal chiziq — JSST me’yori`,`Регионы, среднее с учётом численности населения, ${yr} · вертикальная линия — норма ВОЗ`,`Regions, population-weighted mean, ${yr} · vertical line: WHO guideline`)),
    h('ul',{class:'om-air-bars'},R.map(([k,v])=>h('li',null,h('span',{class:'om-air-name'},M.regions[k]||k),h('span',{class:'om-air-track'},h('i',{style:`width:${(100*v[0]/mx).toFixed(1)}%`}),h('b',{style:`left:${(100*who/mx).toFixed(1)}%`,'aria-hidden':'true'})),h('span',{class:'om-air-val'},num(v[0],1)))))));
  airNowBlock(live)};
 if(AIRH)fill(AIRH);else get('/assets/atlas/air.json').then(a=>{AIRH=a;fill(a)}).catch(()=>box.remove());
 return box}
// Current PM2.5 in the regional centres (/api/air-now?regions=1: CAMS global forecast via Open-Meteo, refreshed on the server every 30 minutes).
function airNowBlock(el){
 fetch('/api/air-now?regions=1').then(r=>r.json()).then(j=>{if(!j||!j.places)return el.remove();
  const P=j.places.filter(p=>p.pm25!=null);if(!P.length)return el.remove();
  let k=P.findIndex(p=>p.key==='toshkent_city');if(k<0)k=0;
  const UG=t('mkg/m³','мкг/м³','µg/m³'),hhmm=s=>String(s||'').slice(11,16);
  const sel=h('select',{'aria-label':t('Viloyat markazi','Областной центр','Regional centre')},P.map((p,i)=>{const o=h('option',{value:i},M.regions[p.key]||p.key);if(i===k)o.selected=true;return o}));
  const out=h('span',{class:'om-air-nowval'});
  const show=()=>{const p=P[+sel.value];
   out.replaceChildren(h('strong',null,num(p.pm25,0)+' '+UG),' ',t('Soatlik hududiy prognoz (24 soatlik o‘rtacha emas)','Часовой прогноз по территории (не среднее за сутки)','Regional hourly forecast (not a 24-hour average)'),
    p.day_max!=null?h('small',null,t(`Keyingi 24 soatda eng yuqori: ${num(p.day_max,0)}`,`Максимум в ближайшие 24 часа: ${num(p.day_max,0)}`,`Highest in the next 24 hours: ${num(p.day_max,0)}`)):null)};
  sel.addEventListener('change',show);show();
  el.replaceChildren(h('p',{class:'om-air-nowhead'},h('span',{class:'om-air-dot','aria-hidden':'true'}),t(`Hozir (Toshkent vaqti bilan ${hhmm(j.time)})`,`Сейчас (${hhmm(j.time)} по Ташкенту)`,`Now (${hhmm(j.time)} Tashkent time)`)),
   h('div',{class:'om-air-nowrow'},sel,out),
   h('small',{class:'om-air-nowsrc'},t('CAMS global prognozi (Open-Meteo orqali, ~45 km katak), har 30 daqiqada yangilanadi. Bu model bahosi; ko‘chadagi holat farq qilishi mumkin.','Глобальный прогноз CAMS (через Open-Meteo, ячейка ~45 км), обновляется каждые 30 минут. Это модельная оценка; на улице может отличаться.','CAMS global forecast (via Open-Meteo, ~45 km grid), refreshed every 30 minutes. A model estimate; street level can differ.')))}).catch(()=>el.remove())}
// Home "Find by my location": ask the browser, then hand the point to the map in sessionStorage (never in the URL or to the server).
function homeLocate(btn){const st=document.getElementById('homeGeoStatus'),say=m=>{if(st)st.textContent=m};
 if(!navigator.geolocation){say(t('Brauzeringiz joylashuvni aniqlay olmaydi.','Ваш браузер не умеет определять местоположение.','Your browser cannot determine location.'));return}
 btn.disabled=true;say(t('Joylashuv aniqlanmoqda… Brauzer ruxsat so‘rasa, “Ruxsat berish”ni bosing.','Определяем местоположение… Если браузер спросит разрешение, нажмите «Разрешить».','Finding your location… If the browser asks, choose “Allow”.'));
 navigator.geolocation.getCurrentPosition(p=>{say(t('Mahallangiz qidirilmoqda…','Ищем вашу махаллю…','Finding your mahalla…'));locateMahalla(p.coords.latitude,p.coords.longitude).then(id=>{if(id)location.href='/mahalla/'+id+'?lang='+lang;else{btn.disabled=false;say(t('Bu joy uchun mahalla topilmadi. Mahallani nomi bo‘yicha qidiring.','Махалля для этого места не найдена. Найдите её по названию.','No mahalla was found for this spot. Search by name instead.'))}}).catch(()=>{btn.disabled=false;say(t('Ma’lumotlarni yuklab bo‘lmadi. Qayta urinib ko‘ring.','Не удалось загрузить данные. Попробуйте ещё раз.','The data could not be loaded. Please try again.'))})},
  e=>{btn.disabled=false;say(e.code===1?t('Joylashuvga ruxsat berilmadi. Mahallani nomi bo‘yicha qidiring yoki brauzer sozlamalarida ruxsat bering.','Доступ к местоположению не разрешён. Найдите махаллю по названию или разрешите доступ в настройках браузера.','Location access was not allowed. Search by name, or allow it in your browser settings.'):t('Joylashuvni aniqlab bo‘lmadi. Nomi bo‘yicha qidirib ko‘ring.','Не удалось определить местоположение. Попробуйте найти махаллю по названию.','Your location could not be found. Try searching by name.'))},
  {enableHighAccuracy:true,timeout:20000,maximumAge:60000})}
// The mahalla that contains a point, found in the browser: a small district index (atlas/locate.json), then that
// district's shapes. The position never leaves the device. Outside every shape: the nearest within about 1.5 km.
async function locateMahalla(lat,lon){
 const L=await get('/assets/atlas/locate.json'),q=L.q,pad=.02;
 const cand=L.parts.filter(p=>lon>=p[0]-pad&&lon<=p[2]+pad&&lat>=p[1]-pad&&lat<=p[3]+pad);
 let best=null,bestD=Infinity;
 for(const [,,,,key,ids] of cand){
  const rows=await get('/assets/atlas/cached/'+key+'.json');
  rows.forEach(([,shape],k)=>{for(const poly of shape){let inside=false;
   poly.forEach((ring,r)=>{let x=0,y=0,pts=[];for(let j=0;j<ring.length;j+=2){x+=ring[j];y+=ring[j+1];pts.push([x/q,y/q])}
    let c=false;for(let a=0,b=pts.length-1;a<pts.length;b=a++){const [xa,ya]=pts[a],[xb,yb]=pts[b];if((ya>lat)!==(yb>lat)&&lon<(xb-xa)*(lat-ya)/(yb-ya)+xa)c=!c}
    if(r===0)inside=c;else if(c)inside=false;
    for(const [px,py] of pts){const d=Math.hypot((px-lon)*Math.cos(lat*Math.PI/180),py-lat)*111;if(d<bestD){bestD=d;best=ids[k]}}});
   if(inside){best=ids[k];bestD=0}}});
  if(bestD===0)return best}
 return bestD<1.5?best:null}
let HERO={breaks:[0,0,0,0]};
const HERO_RAMP=['#DCE6EC','#A9C6DA','#6D9FC4','#3A73A8','#1B4479'];

// Official mahalla count (SIAT 4620), refreshed weekly by .github/workflows/mahalla-count.yml.
let MC=null;
function mcText(){if(!MC)return t('Xaritada 9 471 ta mahalla poligoni bor; rasmiy soni SIAT 4620-ko‘rsatkichida. Chegaralar rasmiy emas.','На карте 9 471 полигон махаллей; официальное число — показатель SIAT 4620. Границы не официальные.','The map has 9,471 mahalla polygons; the official count is SIAT indicator 4620. Boundaries are not official.');
 const n=num(MC.national,0),y=MC.year,s=num(MC.district_sum,0),gap=MC.national-MC.district_sum,u=MC.updated||'';
 return t(`Xaritada 9 471 ta mahalla poligoni bor; SIAT ma’lumotiga ko‘ra ${y}-yilda ${n} ta mahalla mavjud (tumanlar yig‘indisi — ${s}${gap?', farq SIAT ma’lumotlari ichida':''}). Rasmiy son har hafta tekshiriladi; oxirgi yangilanish: ${u}. Chegaralar rasmiy emas.`,
  `На карте 9 471 полигон махаллей; SIAT за ${y} г. указывает ${n} махаллей (сумма по районам — ${s}${gap?', расхождение внутри SIAT':''}). Официальное число проверяется еженедельно; последнее обновление: ${u}. Границы не официальные.`,
  `The map has 9,471 mahalla polygons; SIAT reports ${n} mahallas for ${y} (districts add up to ${s}${gap?', a gap inside SIAT':''}). The official count is checked weekly; last updated ${u}. Boundaries are not official.`)}
// ================= district profiles (/tuman, /tuman/<code>) =================
// Official SIAT district series (web/atlas/districts.json, built by prepare_districts.py).
let D=null,dKey='population',dRegion='',dQuery='',dOgir=false;
const DCODE=document.body.dataset.district||'';
const DGROUPS=()=>[['people',t('Aholi','Население','Population')],['work',t('Mehnat va tadbirkorlik','Труд и бизнес','Jobs & business')],['health',t('Sog‘liqni saqlash','Здравоохранение','Health')],['living',t('Turmush sharoiti va infratuzilma','Быт и инфраструктура','Living & infrastructure')]];
// key: [group, glossary key, label, unit, comparable across areas (a rate)]
const DL={
 population:['people','d_population',['Aholi soni','Население','Population'],['kishi','чел.','people'],0],
 births_rate:['people','d_births',['Tug‘ilish darajasi','Рождаемость','Birth rate'],['ta / 1000 kishi','на 1000 чел.','per 1,000'],1],
 net_migration:['people','d_migration',['Sof migratsiya','Чистая миграция','Net migration'],['ta / 1000 kishi','на 1000 чел.','per 1,000'],1],
 age65_share:['people','d_age65',['65 va undan katta yoshdagilar ulushi','Доля 65+','Share aged 65+'],['%','%','%'],1],
 kids_3_5:['people','d_kids',['3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'],['kishi','чел.','people'],0],
 kids_7_13:['people','d_kids',['7–13 yoshli bolalar','Дети 7–13 лет','Children aged 7–13'],['kishi','чел.','people'],0],
 unemployment:['work','district_unemployment',['Ishsizlik darajasi','Уровень безработицы','Unemployment rate'],['%','%','%'],1],
 employed:['work','d_employed',['Ish bilan band aholi','Занятые','Employed'],['kishi','чел.','people'],0],
 wage:['work','district_wage',['O‘rtacha oylik ish haqi','Средняя зарплата','Average monthly wage'],['so‘m','сум','UZS'],1],
 enterprises_rate:['work','district_enterprise_density',['Faol korxonalar','Действующие предприятия','Active enterprises'],['ta / 1000 kishi','на 1000 чел.','per 1,000'],1],
 new_firms_rate:['work','d_new_firms',['Yangi tashkil etilgan korxonalar','Новые предприятия','New enterprises'],['ta / 1000 kishi','на 1000 чел.','per 1,000'],1],
 doctors_rate:['health','d_doctors',['Shifokorlar','Врачи','Physicians'],['ta / 10 000 kishi','на 10 000 чел.','per 10,000'],1],
 beds_rate:['health','d_beds',['Shifoxona o‘rinlari (koyka)','Больничные койки','Hospital beds'],['ta / 10 000 kishi','на 10 000 чел.','per 10,000'],1],
 outpatient:['health','d_outpatient',['Ambulator-poliklinika muassasalari','Поликлиники','Outpatient clinics'],['ta','ед.','clinics'],0],
 water_share:['living','district_housing_water',['Markazlashgan suv ta’minotiga ulangan uy-joylar','Жильё с водопроводом','Housing with piped water'],['%','%','%'],1],
 retail_pc:['living','d_retail',['Chakana savdo aylanmasi, aholi jon boshiga','Розничная торговля на душу','Retail trade per resident'],['so‘m','сум','UZS'],1],
 services_pc:['living','d_services',['Bozor xizmatlari, aholi jon boshiga','Рыночные услуги на душу','Market services per resident'],['so‘m','сум','UZS'],1],
 housing_rate:['living','d_housing',['Foydalanishga topshirilgan uy-joy','Ввод жилья','New housing'],['m²/kishi','м²/чел.','m²/person'],1],
 school_places:['living','d_school',['Foydalanishga topshirilgan maktab o‘rinlari','Новые места в школах','New school places'],['o‘rin','мест','places'],0],
};
const dIdx=k=>D.ind.findIndex(x=>x.key===k);
const lastYear=i=>{const s=D.national[i];for(let y=s.length-1;y>=0;y--)if(s[y]!=null)return y;return -1};
function dFmt(v,i,short){if(v==null)return '—';const ind=D.ind[i],u=pick(DL[ind.key][3]);
 if(u==='so‘m'||u==='сум'||u==='UZS'){const m=v>=1e6;return (m?num(v/1e6,2):num(v,0))+(short?(m?' '+t('mln','млн','mn'):''):' '+(m?t('mln so‘m','млн сум','mn UZS'):u))}
 const s=num(v,ind.dec);return short||u==='%'?s+(u==='%'?'%':''):s+' '+u}
const dName=c=>M.districts[c][0], dReg=c=>M.districts[c][1];
// Rank among the 205 districts in the latest year (1 = best when the direction is known, else 1 = highest).
function dRank(i,code,pool){const y=lastYear(i),ind=D.ind[i];const vals=(pool||Object.keys(D.districts)).map(c=>[c,D.districts[c].s[i][y]]).filter(x=>x[1]!=null);
 vals.sort((a,b)=>ind.dir<0?a[1]-b[1]:b[1]-a[1]);const r=vals.findIndex(x=>x[0]===code);return r<0?null:[r+1,vals.length]}
function strip(i,code){const y=lastYear(i),all=Object.entries(D.districts).map(([c,d])=>[c,d.s[i][y]]).filter(x=>x[1]!=null);
 const sorted=all.map(x=>x[1]).sort((a,b)=>a-b),q=p=>sorted[Math.min(sorted.length-1,Math.max(0,Math.round(p*(sorted.length-1))))];
 const lo=q(.02),hi=q(.98),W=300,x=v=>8+(W-16)*Math.min(1,Math.max(0,hi>lo?(v-lo)/(hi-lo):.5));const reg=dReg(code),med=q(.5);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${W} 26`);svg.setAttribute('class','om-dstrip');svg.setAttribute('role','img');
 const me=all.find(x=>x[0]===code);svg.setAttribute('aria-label',t('Barcha tumanlar orasidagi o‘rni','Положение среди всех районов','Position among all districts'));
 let s=`<line x1="8" x2="${W-8}" y1="13" y2="13" stroke="#DCE4DD" stroke-width="2"/><line x1="${x(med)}" x2="${x(med)}" y1="4" y2="22" stroke="#13302A" stroke-width="1.5"/>`;
 for(const [c,v] of all)if(c!==code)s+=`<circle cx="${x(v).toFixed(1)}" cy="13" r="${dReg(c)===reg?3.4:2.6}" fill="${dReg(c)===reg?'#3B7EA1':'#9AABA4'}" fill-opacity="${dReg(c)===reg?.85:.4}"><title>${dName(c).replace(/</g,'')}: ${dFmt(v,i)}</title></circle>`;
 if(me&&me[1]!=null)s+=`<circle cx="${x(me[1]).toFixed(1)}" cy="13" r="6" fill="#D97706" stroke="#fff" stroke-width="2"/>`;
 svg.innerHTML=s;return svg}
// Small trend chart: district (solid), region and Uzbekistan (dashed) for rates; district only for counts.
function trend(i,code,readout){const ind=D.ind[i],years=D.years,rate=DL[ind.key][4];
 const lines=[[D.districts[code].s[i],'#0F5A4A',2.4,'',t('Tuman','Район','District')]];
 if(rate){lines.push([D.regions[dReg(code)][i],'#C2410C',1.6,'5 3',t('Hudud','Регион','Region')],[D.national[i],'#6B7C75',1.6,'2 3',t('O‘zbekiston','Узбекистан','Uzbekistan')])}
 const idx=years.map((_,y)=>y).filter(y=>lines.some(l=>l[0][y]!=null));if(!idx.length)return null;
 const a=idx[0],b=idx[idx.length-1],vals=lines.flatMap(l=>l[0].slice(a,b+1)).filter(v=>v!=null);let lo=Math.min(...vals),hi=Math.max(...vals);
 if(hi===lo){hi+=1;lo-=1}const pad=(hi-lo)*.08;
 const W=300,H=110,L=4,R=4,T=8,B=18,X=y=>L+(W-L-R)*(b>a?(y-a)/(b-a):.5),Y=v=>T+(H-T-B)*(1-(v-lo+pad)/(hi-lo+2*pad));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('class','om-dtrend');svg.setAttribute('role','img');
 svg.setAttribute('aria-label',pick(DL[ind.key][2])+', '+years[a]+'–'+years[b]);
 let s='';if(lo<0&&hi>0)s+=`<line x1="${L}" x2="${W-R}" y1="${Y(0)}" y2="${Y(0)}" stroke="#C9D6CE" stroke-width="1"/>`;
 for(const [ser,col,w,dash] of lines.slice().reverse()){let d='',pen=false;for(let y=a;y<=b;y++){if(ser[y]==null){pen=false;continue}d+=(pen?'L':'M')+X(y).toFixed(1)+' '+Y(ser[y]).toFixed(1);pen=true}
  s+=`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${dash?` stroke-dasharray="${dash}"`:''}/>`}
 s+=`<text x="${L}" y="${H-3}" font-size="10" fill="#55665F">${years[a]}</text><text x="${W-R}" y="${H-3}" font-size="10" fill="#55665F" text-anchor="end">${years[b]}</text>`;
 s+=`<line class="om-dcross" x1="0" x2="0" y1="${T}" y2="${H-B}" stroke="#13302A" stroke-width="1" visibility="hidden"/>`;
 for(let k=0;k<lines.length;k++)s+=`<circle class="om-ddot" r="3.5" fill="${lines[k][1]}" stroke="#fff" stroke-width="1.5" visibility="hidden"/>`;
 s+=`<rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>`;svg.innerHTML=s;
 const cross=svg.querySelector('.om-dcross'),dots=[...svg.querySelectorAll('.om-ddot')];
 const show=y=>{if(y==null){cross.setAttribute('visibility','hidden');dots.forEach(d=>d.setAttribute('visibility','hidden'));readout.textContent=readout.dataset.def;return}
  cross.setAttribute('x1',X(y));cross.setAttribute('x2',X(y));cross.setAttribute('visibility','visible');
  lines.forEach((l,k)=>{const v=l[0][y];if(v==null){dots[k].setAttribute('visibility','hidden');return}dots[k].setAttribute('cx',X(y));dots[k].setAttribute('cy',Y(v));dots[k].setAttribute('visibility','visible')});
  readout.textContent=years[y]+': '+lines.map(l=>l[4]+' '+dFmt(l[0][y],i)).join(' · ')};
 svg.addEventListener('pointermove',e=>{const r=svg.getBoundingClientRect(),fx=(e.clientX-r.left)/r.width*W;let y=Math.round(a+(fx-L)/(W-L-R)*(b-a));y=Math.max(a,Math.min(b,y));show(y)});
 svg.addEventListener('pointerleave',()=>show(null));return svg}
function dCard(i,code){const ind=D.ind[i],[g,gk,label,unit,rate]=DL[ind.key],y=lastYear(i),s=D.districts[code].s[i],v=s[y];
 const first=s.findIndex(x=>x!=null),start=first>=0?s[first]:null;
 const soum=DL[ind.key][3][2]==='UZS',diff=rate&&!soum,ch=v!=null&&start!=null&&first<y?(diff?v-start:start?100*(v-start)/start:null):null;
 const rk=ind.review?null:dRank(i,code),rr=ind.review?null:dRank(i,code,Object.keys(D.districts).filter(c=>dReg(c)===dReg(code)));
 const readout=h('p',{class:'om-dread'});readout.dataset.def=rate?t(`Hudud: ${dFmt(D.regions[dReg(code)][i][y],i)} · O‘zbekiston: ${dFmt(D.national[i][y],i)}`,`Регион: ${dFmt(D.regions[dReg(code)][i][y],i)} · Узбекистан: ${dFmt(D.national[i][y],i)}`,`Region: ${dFmt(D.regions[dReg(code)][i][y],i)} · Uzbekistan: ${dFmt(D.national[i][y],i)}`):t('Yillik qiymatni ko‘rish uchun sichqonchani grafik ustiga olib boring.','Наведите на график — значение по годам.','Hover the chart for yearly values.');readout.textContent=readout.dataset.def;
 const chTxt=ch==null?null:(ch>0?'+':'')+(diff?num(ch,ind.dec)+(unit[0]==='%'?' '+t('f.b.','п.п.','pp'):''):num(ch,1)+'%')+' '+t(`${D.years[first]}-yildan`,`с ${D.years[first]} г.`,`since ${D.years[first]}`);
 return h('article',{class:'om-dcard'+(ind.review?' is-review':''),id:'i-'+ind.key},
  h('header',null,h('h3',null,pick(label),info(gk,pick(label))),ind.review?h('span',{class:'om-badge om-badge-experimental'},t('Tekshirilmoqda','На проверке','Under review')):h('span',{class:'om-badge om-badge-official'},pick(BADGE.official))),
  h('p',{class:'om-dval'},h('strong',null,dFmt(v,i,true)),' ',h('span',null,unit[0]==='%'?'':pick(unit)),h('small',null,y>=0?String(D.years[y]):'')),
  chTxt?h('p',{class:'om-dchange'},chTxt):null,
  trend(i,code,readout),readout,
  rk?h('div',{class:'om-drank'},h('p',null,t(`Respublikada ${rk[1]} tadan ${rk[0]}-o‘rin`,`${rk[0]}-е место из ${rk[1]} по стране`,`Rank ${rk[0]} of ${rk[1]} nationally`),rr?h('span',null,' · '+t(`hududda ${rr[1]} tadan ${rr[0]}-o‘rin`,`в регионе ${rr[0]} из ${rr[1]}`,`${rr[0]} of ${rr[1]} in region`)):null,
   h('small',null,ind.dir?t(' (1 — eng yaxshi)',' (1 — лучший)',' (1 = best)'):t(' (1 — eng yuqori)',' (1 — наибольший)',' (1 = highest)'))),strip(i,code)):h('p',{class:'om-fine'},t('Tekshirilayotgan ma’lumotlar reytingga kiritilmaydi.','Данные на проверке не ранжируются.','Data under review are not ranked.')))}
function dCsv(code){const rows=[['indicator','unit','area',...D.years]];const reg=M.regions[dReg(code)];
 D.ind.forEach((ind,i)=>{const u=DL[ind.key][3][2];rows.push([ind.key,u,dName(code),...D.districts[code].s[i]],[ind.key,u,reg,...D.regions[dReg(code)][i]],[ind.key,u,'Uzbekistan',...D.national[i]])});
 download(`ochiq-mahalla_tuman_${code}.csv`,rows)}
function mergedBlock(code,m){if(!MC)return null;const reg=dReg(code),srcs=Object.values(MC.merger_sources||{}).filter(x=>x.region===reg),y=MC.year,py=MC.prev_year,drop=m.official_prev-m.official;
 const head=h('p',null,t(`Rasmiy son: ${py}-yilda ${m.official_prev} ta, ${y}-yilda ${m.official} ta`,`Официально: ${m.official_prev} в ${py} г., ${m.official} в ${y} г.`,`Official count: ${m.official_prev} in ${py}, ${m.official} in ${y}`),
  drop>0?t(` — ${drop} ta mahalla birlashtirilgan.`,` — ${drop} махаллей объединены.`,` — ${drop} mahallas were merged.`):'.',' ',
  Math.abs(m.n-m.official_prev)<=1&&drop>0?t(`Xaritadagi ${m.n} ta poligon birlashtirishdan oldingi ro‘yxatga mos.`,`${m.n} полигонов на карте соответствуют списку до объединения.`,`The map's ${m.n} polygons match the list before the mergers.`):t(`Xaritada ${m.n} ta poligon.`,`На карте ${m.n} полигонов.`,`The map has ${m.n} polygons.`));
 const list=m.merged.length?h('ul',{class:'om-dmah'},m.merged.map(([id,nm,to,key,fz])=>h('li',null,h('a',{href:'/mahalla/'+id+'?lang='+lang},nm),h('small',null,'→ '+to.join(', ')+(fz?' *':''))))):null;
 const src=srcs.length?h('p',{class:'om-fine'},t('Manba: ','Источник: ','Source: '),srcs.map((x,j)=>[j?'; ':'',h('a',{href:x.url,target:'_blank',rel:'noopener'},x.body+', '+x.number+', '+x.date)]),m.merged.some(r=>r[4])?t(' · * nomi yozilishiga qarab moslashtirilgan',' · * сопоставлено по написанию',' · * matched by spelling'):''):
  drop>0?h('p',{class:'om-fine'},t('Bu hudud bo‘yicha birlashtirish qarori hali kiritilmagan, shuning uchun qaysi poligonlar eskirgani belgilanmagan.','Решение об объединении по этому региону ещё не внесено, поэтому устаревшие полигоны не отмечены.','The merger decision for this region has not been added yet, so the outdated polygons are not marked.')):null;
 return h('div',{class:'om-dmerged'},h('h3',{class:'om-h3'},t('Birlashtirilgan mahallalar','Объединённые махалли','Merged mahallas')),head,list,src)}
// Indicator groups: the first is open, the rest fold away with their indicator names listed, so a page leads
// with what most visitors need. Opening a group from the contents bar or a #g- link unfolds it.
function groupSections(cardFn,key){return DGROUPS().map(([g,lab],k)=>{const inds=D.ind.map((ind,i)=>[ind,i]).filter(([ind])=>DL[ind.key]&&DL[ind.key][0]===g);
 return h('details',{class:'om-panel om-dgroup',id:'g-'+g,open:k===0},h('summary',null,h('h2',null,lab),h('span',null,t(`${inds.length} ta ko‘rsatkich`,`показателей: ${inds.length}`,`${inds.length} indicators`)+' · '+inds.map(([ind])=>pick(DL[ind.key][2])).slice(0,4).join(', ')+(inds.length>4?'…':''))),
  h('div',{class:'om-dgrid'},inds.map(([,i])=>cardFn(i,key))))})}
function openHash(){const id=location.hash.slice(1),el=id&&document.getElementById(id);if(el&&el.tagName==='DETAILS')el.open=true;if(el)setTimeout(()=>el.scrollIntoView({block:'start'}),0)}
addEventListener('hashchange',()=>{if(['district','region'].includes(PAGE))openHash()});
// Foreign trade (SIAT 2360/2361) section, from the lazy module trade.js; hash #trade opens it.
function tradeSlot(kind,key,name){const slot=h('div',{class:'om-tr-slot'});
 lazy('/assets/trade.js','OMTrade').then(()=>{slot.replaceWith(OMTrade.section({h,t,lang,kind,key,name}));if(location.hash==='#trade')setTimeout(()=>document.getElementById('trade')?.scrollIntoView({block:'start'}),300)}).catch(()=>slot.remove());
 return slot}
function popGrowth(name,series,proj){if(!window.OMGrowth||!D.proj)return null;const P=dIdx('population'),py=lastYear(P);
 return OMGrowth({years:[...D.years.slice(0,py+1),...D.proj.years],values:[...series.slice(0,py+1),...(proj||[])],official:D.years[py],title:t(`${name}: aholi soni, ${D.years[0]}–${D.proj.years.at(-1)}`,`${name}: население, ${D.years[0]}–${D.proj.years.at(-1)}`,`${name}: population, ${D.years[0]}–${D.proj.years.at(-1)}`),t,num,
  note:t('Manba: Statistika agentligi; prognoz BMT WPP 2024 asosida.','Источник: Агентство статистики; прогноз на основе WPP 2024 ООН.','Source: Statistics Agency; projection based on UN WPP 2024.')})}
// Every mahalla of a district with its estimated population and density, loaded when the list is opened.
function mahallaList(code){const body=h('div',{class:'om-mlist'},h('p',{class:'om-fine'},'…'));let loaded=false;
 const box=h('details',{class:'om-mlist-box',ontoggle:async e=>{if(!e.target.open||loaded)return;loaded=true;
   try{const d=await get('/assets/passport/d/'+encodeURIComponent(code.replaceAll('+','_'))+'.json');
    let rows=Object.entries(d.mahallas).map(([id,r])=>{const p=r[11]?r[11][+'{{OY}}'-2015]:null;return {id,name:r[0],pop:p,area:r[5],dens:p!=null&&r[5]?p/r[5]:null}}),key='pop';
    const q=h('input',{type:'search',placeholder:t('Mahalla nomi…','Название махалли…','Mahalla name…'),'aria-label':t('Mahalla qidirish','Поиск махалли','Search mahallas'),oninput:()=>draw()});
    const th=(k,l)=>h('th',{scope:'col'},h('button',{type:'button',class:'om-linkbtn',onclick:()=>{key=k;draw()}},l));
    const tb=h('tbody');function draw(){const f=norm(q.value.trim());const list=rows.filter(r=>!f||norm(r.name).includes(f)).sort((a,b)=>key==='name'?a.name.localeCompare(b.name,loc()):(b[key]??-1)-(a[key]??-1));
     tb.replaceChildren(...list.map(r=>h('tr',null,h('td',null,h('a',{href:'/mahalla/'+r.id+'?lang='+lang},r.name)),h('td',null,r.pop==null?'—':num(r.pop,0)),h('td',null,r.area==null?'—':num(r.area,2)),h('td',null,r.dens==null?'—':num(r.dens,0)))))}
    body.replaceChildren(q,h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,th('name',t('Mahalla','Махалля','Mahalla')),th('pop',t('Aholi, {{OY}} (taxminan)','Население, {{OY}} (оц.)','Population, {{OY}} (est.)')),th('area',t('Maydon, km²','Площадь, км²','Area, km²')),th('dens',t('Zichlik, kishi/km²','Плотность, чел./км²','Density, per km²')))),tb)));draw()}
   catch{body.replaceChildren(h('p',{class:'om-fine'},t('Yuklab bo‘lmadi.','Не удалось загрузить.','Could not load.')))}}},
  h('summary',null,t('Barcha mahallalar ro‘yxati: aholi, maydon, zichlik','Список всех махаллей: население, площадь, плотность','List of all mahallas: population, area, density')),body);
 return box}
// Growth on the map: districts of a region (with one highlighted) or the 14 regions, as columns that rise
// with population 2010-2035. Filled in once the small centres file has loaded.
let CENTRES=null;
function growthMapSlot(kind,key,hi){const slot=h('div',{class:'om-gmap-slot'});
 if(!window.OMGrowthMap||!D.proj)return slot;
 (CENTRES?Promise.resolve(CENTRES):get('/assets/atlas/centres.json').then(c=>CENTRES=c)).then(C=>{
  const P=dIdx('population'),py=lastYear(P),years=[...D.years.slice(0,py+1),...D.proj.years];
  const series=(s,pr)=>[...s.slice(0,py+1),...(pr||D.proj.years.map(()=>null))];
  const pts=kind==='region'?rDistricts(key).map(c=>({name:dName(c),lat:(C.d[c]||[])[0],lon:(C.d[c]||[])[1],values:series(D.districts[c].s[P],D.proj.districts[c]),href:'/tuman/'+c+'?lang='+lang,hi:c===hi}))
   :rKeys().map(k=>({name:M.regions[k],lat:(C.r[k]||[])[0],lon:(C.r[k]||[])[1],values:series(D.regions[k][P],D.proj.regions[k]),href:'/hudud/'+k+'?lang='+lang,hi:k===hi}));
  const title=kind==='region'?t(`${M.regions[key]}: tumanlar aholisi xaritada, ${years[0]}–${years.at(-1)}`,`${M.regions[key]}: население районов на карте, ${years[0]}–${years.at(-1)}`,`${M.regions[key]}: district populations on the map, ${years[0]}–${years.at(-1)}`)
   :t(`Hududlar aholisi xaritada, ${years[0]}–${years.at(-1)}`,`Население регионов на карте, ${years[0]}–${years.at(-1)}`,`Regional populations on the map, ${years[0]}–${years.at(-1)}`);
  const w=OMGrowthMap({title,t,num,years,official:D.years[py],points:pts,maxZoom:kind==='region'?10:6,hmax:kind==='region'?100:130});
  if(w)slot.replaceWith(w)}).catch(()=>{});
 return slot}
function renderDistrict(){
 const code=DCODE,app=document.getElementById('app');chrome();
 if(!D.districts[code]){app.replaceChildren(h('p',{class:'om-note'},t('Tuman topilmadi.','Район не найден.','District not found.')));return}
 const name=dName(code),reg=dReg(code),d=D.districts[code],m=d.m,P=dIdx('population'),py=lastYear(P),p15=D.years.indexOf(2015);
 document.title=name+' · '+t('Tuman profili','Профиль района','District profile')+' · Ochiq Mahalla';setUrl({});
 const pop=d.s[P][py],growth=d.s[P][p15]?100*(pop-d.s[P][p15])/d.s[P][p15]:null,K=dIdx('kids_3_5');
 const stats=h('div',{class:'om-dtop'},popGrowth(name,d.s[P],D.proj&&D.proj.districts[code])||'',h('div',{class:'om-stats om-dfacts'},
  h('div',{class:'om-stat'},h('strong',null,num(m.n,0)),h('span',null,t('Mahallalar (xaritada)','Махалли (на карте)','Mahallas (mapped)')),h('small',null,t(`Rasmiy (SIAT, ${MC?MC.year:''}): ${m.official}`,`Официально (SIAT, ${MC?MC.year:''}): ${m.official}`,`Official (SIAT, ${MC?MC.year:''}): ${m.official}`)),h('small',null,m.ovl?t(`${m.ovl} tasining chegarasi boshqasi bilan ustma-ust`,`у ${m.ovl} границы перекрываются`,`${m.ovl} with overlapping boundaries`):t('Ustma-ust chegaralar yo‘q','Границы без перекрытий','No boundary overlaps'))),
  m.health&&m.health[1]?h('div',{class:'om-stat'},h('strong',null,num(m.health[0],0)),h('span',null,t('ta birlamchi tibbiyot nuqtasi xaritada','точек первичной медпомощи на карте','mapped primary-care points'),info('health_map',t('Tibbiyot muassasalari xaritasi','Карта медучреждений','Health facility map'))),h('small',null,OMEv.healthCounts(t,num,{mapped:m.health[0],official:m.health[1],year:m.health[3]}).sub+' · '+OMEv.healthCounts(t,num,{mapped:m.health[0],official:m.health[1]}).ratio+(m.health[2]>100?' · '+t('100% dan ortiq — solishtirib chiqing','больше 100% — нужна сверка','above 100%: reconcile'):''),' · ',h('a',{href:'/tibbiyot?tab=official&lang='+lang+'&region='+reg},t('tumanlar bo‘yicha','по районам','by district')))):null,
  m.air?h('div',{class:'om-stat'},h('strong',null,num(m.air[0],1)+' '+t('mkg/m³','мкг/м³','µg/m³')),h('span',null,t('Havodagi PM2.5 miqdori (mahallalar bo‘yicha o‘rtacha, sun’iy yo‘ldosh bahosi)','PM2.5 в воздухе (среднее по махаллям, спутниковая оценка)','PM2.5 in the air (mean of mahallas, satellite estimate)')),h('small',null,t(`Mahallalarda ${num(m.air[1],1)}–${num(m.air[2],1)}; JSST me’yori — 5`,`В махаллях ${num(m.air[1],1)}–${num(m.air[2],1)}; норма ВОЗ — 5`,`Mahallas ${num(m.air[1],1)}–${num(m.air[2],1)}; WHO guideline 5`))):'',
  h('div',{class:'om-stat'},h('strong',null,num(m.any,0)),h('span',null,t('Signal berilgan mahallalar','Махалли с сигналами','Mahallas with signals')),h('small',null,t(`${m.multi} tasida 2 va undan ortiq signal`,`в ${m.multi} — 2+ сигнала`,`${m.multi} with 2+ signals`)))));
 const workforce=h('section',{id:'workforce',class:'lv-panel'});
 import('/assets/workforce.js').then(m=>m.show(workforce,{h,t,num,get,CODE:code})).catch(()=>workforce.remove());
 const review=h('section',{id:'review',class:'om-panel dr'},'…');
 lazy('/assets/review.js','OMReview').then(()=>OMReview({h,t,num,norm,get,lang,code,review,setUrl})).catch(e=>{
  console.error(e);review.replaceChildren(t('Taqqoslash yuklanmadi','Сравнение не загрузилось','Comparison unavailable'))
 });
 const sections=groupSections(dCard,code);
 const li=(c,l)=>h('span',null,h('i',{class:c}),l);
 const legend=h('p',{class:'om-dlegend'},li('l-d',t('Tuman','Район','District')),li('l-r',M.regions[reg]),li('l-n',t('O‘zbekiston','Узбекистан','Uzbekistan')),
  li('l-dot',t('Shu tuman','Этот район','This district')),li('l-rdot',t('Hududdagi boshqa tumanlar','Другие районы региона','Other districts in region')),li('l-ndot',t('Qolgan tumanlar','Остальные районы','All other districts')));
 const maxSig=Math.max(1,...m.sig);
 const mah=h('section',{class:'om-panel',id:'mahallas'},h('div',{class:'om-panel-head'},h('h2',null,t('Tumandagi mahallalar','Махалли района','Mahallas in the district')),h('p',null,t(`${m.n} ta mahalla · ogohlantirish signallari`,`${m.n} махаллей · сигналы скрининга`,`${m.n} mahallas · screening signals`),info('signals',t('Ogohlantirish signallari','Сигналы скрининга','Screening signals')))),
  h('ol',{class:'om-bars om-bars-static om-dsig'},M.signals.map((s,b)=>h('li',null,h('div',{class:'om-barrow'},h('span',{class:'om-bar-label'},pick(s.label)),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${(100*m.sig[b]/maxSig).toFixed(1)}%`})),h('span',{class:'om-bar-value'},num(m.sig[b],0),h('small',null,m.n?num(100*m.sig[b]/m.n,0)+'%':'')))))),
  m.top.length?h('div',null,h('h3',{class:'om-h3'},t('Signallari eng ko‘p mahallalar','Махалли с наибольшим числом сигналов','Mahallas with the most signals')),
   h('ul',{class:'om-dmah'},m.top.map(([id,nm,f])=>h('li',null,h('a',{href:'/mahalla/'+id+'?lang='+lang},nm),dots(f))))):h('p',{class:'om-fine'},t('Bu tumanda signal yo‘q.','В этом районе сигналов нет.','No signals in this district.')),
  mahallaList(code),
  mergedBlock(code,m),
  m.suspect?h('p',{class:'om-fine'},t(`${m.suspect} ta mahalla poligonida aholi haddan tashqari ko‘p chiqqan — chegarada xato bo‘lishi mumkin.`,`${m.suspect} полигонов махаллей охватывают неправдоподобно большое население — возможна ошибка границ.`,`${m.suspect} mahalla polygons hold an implausibly large population — likely a boundary error.`)):null);
 const peers=Object.keys(D.districts).filter(c=>dReg(c)===reg),W2=dIdx('wage'),U=dIdx('unemployment'),DR=dIdx('doctors_rate');
 peers.sort((a,b)=>(D.districts[b].s[P][py]||0)-(D.districts[a].s[P][py]||0));
 const peerTable=h('section',{class:'om-panel',id:'peers'},h('div',{class:'om-panel-head'},h('h2',null,t(`${M.regions[reg]}: barcha tumanlar`,`${M.regions[reg]}: все районы`,`${M.regions[reg]}: all districts`)),h('p',null,t('Ustunlarda oxirgi rasmiy yil ma’lumoti.','Столбцы — последний официальный год.','Columns show the latest official year.'))),
  h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Tuman','Район','District')),h('th',{scope:'col'},t('Aholi','Население','Population')),h('th',{scope:'col'},pick(DL.wage[2])),h('th',{scope:'col'},pick(DL.unemployment[2])),h('th',{scope:'col'},pick(DL.doctors_rate[2])+', '+pick(DL.doctors_rate[3])))),
   h('tbody',null,peers.map(c=>h('tr',{class:c===code?'is-current':null},h('td',null,c===code?h('strong',null,dName(c)):h('a',{href:'/tuman/'+c+'?lang='+lang},dName(c))),
    h('td',null,num(D.districts[c].s[P][py],0)),h('td',null,dFmt(D.districts[c].s[W2][lastYear(W2)],W2)),h('td',null,dFmt(D.districts[c].s[U][lastYear(U)],U)),h('td',null,dFmt(D.districts[c].s[DR][lastYear(DR)],DR,true))))))));
 const shareBtn=h('button',{type:'button',class:'om-btn',onclick:e=>share(e.currentTarget)},t('Ulashish','Поделиться','Share'));
 const toc=h('nav',{class:'om-toc','aria-label':t('Mundarija','Содержание','Contents')},DGROUPS().map(([g,lab])=>h('a',{href:'#g-'+g},lab)),h('a',{href:'#trade'},t('Tashqi savdo','Внешняя торговля','Foreign trade')),h('a',{href:'#mahallas'},t('Mahallalar','Махалли','Mahallas')),h('a',{href:'#peers'},t('Hududdagi tumanlar','Районы региона','Districts in region')));
 app.replaceChildren(
  h('section',{class:'om-hero'},h('p',{class:'om-crumbs'},h('a',{href:'/hudud?lang='+lang},t('Hududlar','Регионы','Regions')),' / ',h('a',{href:'/hudud/'+reg+'?lang='+lang},M.regions[reg]),' / ',h('a',{href:'/tuman?lang='+lang+'&region='+reg},t('tumanlar','районы','districts'))),
   h('h1',null,name),m.ogir?h('p',{class:'om-ogir'},h('strong',null,t('“Og‘ir” toifadagi tuman. ','Район категории «тяжёлые». ','Classified as a “difficult” district. ')),t('Tuman Prezidentning 2026-yil 5-fevraldagi PQ-49-son qarori bilan tasdiqlangan 37 ta “og‘ir” tuman ro‘yxatiga kiritilgan.','Район включён в перечень 37 «тяжёлых» районов, утверждённый постановлением Президента ПП-49 от 5 февраля 2026 г.','The district is one of the 37 “difficult” districts listed in Presidential Resolution PQ-49 of 5 February 2026.'),' ',info('ogir_district',t('“Og‘ir” toifadagi tumanlar','Районы категории «тяжёлые»','“Difficult” districts')),' ',h('a',{href:'https://lex.uz/uz/docs/-8038302',target:'_blank',rel:'noopener'},'lex.uz')):null,
   h('p',{class:'om-lead'},t('Tuman bo‘yicha rasmiy statistika (SIAT), 2010–{{OY}}: asosiy ko‘rsatkichlar dinamikasi, hudud va respublika bilan taqqoslash hamda mahallalar kesimidagi ogohlantirish signallari.','Официальная статистика района (SIAT), 2010–{{OY}}: динамика основных показателей, положение относительно региона и страны, результаты скрининга по махаллям.','Official district statistics (SIAT), 2010–{{OY}}: trends in key indicators, the district’s position relative to its region and the country, and screening results for its mahallas.')),
   h('div',{class:'om-actions'},h('a',{class:'om-btn om-btn-primary',href:'/xarita?'+new URLSearchParams({lang,layer:'wp',m:m.first||''})},t('Xaritada ochish','Открыть на карте','Open on map')),
    h('a',{class:'om-btn',href:'/investitsiya?view=district&lang='+lang+'&district='+encodeURIComponent(code)},t('Tuman investitsiya xaritasi','Инвестиционная карта района','District investment dashboard')),
    h('a',{class:'om-btn',href:'/investitsiya?report=1&lang='+lang+'&district='+encodeURIComponent(code)},t('Investitsiya hisoboti','Инвестиционный отчёт','Planning report')),h('a',{class:'om-btn',href:'#review'},t('Mahallalarni solishtirish','Сравнить махалли','Compare mahallas')),h('a',{class:'om-btn',href:'/download/pdf?'+new URLSearchParams({district:code,lang})},'PDF'),h('button',{type:'button',class:'om-btn',onclick:()=>dCsv(code)},'CSV'),shareBtn)),
  stats,workforce,review,growthMapSlot('region',reg,code),toc,legend,...sections,tradeSlot('district',code,name),mah,peerTable,
  h('p',{class:'om-fine'},t(`Manba: ${D.source}. “a+b” ko‘rinishidagi tumanlar uchun yig‘indi yoki tortilgan o‘rtacha olingan. Uy-joy va maktab o‘rinlari so‘nggi yangilanishda o‘zgargan — tekshirilmoqda.`,`Источник: ${D.source}. Для районов «a+b» — суммы или взвешенные средние. Ввод жилья и мест в школах изменились в последнем обновлении — на проверке.`,`Source: ${D.source}. For “a+b” districts, sums or weighted means. Housing and school places changed in the latest refresh and are under review.`),' ',h('a',{href:'/metodologiya?lang='+lang+'#g-tuman'},t('Metodologiya','Методология','Methodology'))));
 openHash();
}
// ================= regions (/hudud, /hudud/<key>) =================
// Official SIAT series for the 14 regions, the UN WPP 2024-based projection, and every district in the region.
function rLine(series,years,proj,projYears){const all=[...series,...(proj||[])],ys=[...years,...(projYears||[])],ok=all.filter(v=>v!=null);if(ok.length<2)return null;
 const W=300,H=86,P=8,lo=Math.min(...ok),hi=Math.max(...ok),X=j=>P+(W-2*P)*j/(all.length-1),Y=v=>H-16-(H-24)*(hi===lo?.5:(v-lo)/(hi-lo));
 const pts=(a,b)=>all.slice(a,b+1).map((v,k)=>v==null?null:`${X(a+k).toFixed(1)},${Y(v).toFixed(1)}`).filter(Boolean).join(' ');
 const NS='http://www.w3.org/2000/svg',mk=(tag,at)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(at))n.setAttribute(k,v);return n};
 const svg=mk('svg',{viewBox:`0 0 ${W} ${H}`,class:'om-rline',role:'img','aria-label':ys[0]+'–'+ys[ys.length-1]});
 svg.append(mk('polyline',{points:pts(0,series.length-1),fill:'none',stroke:'#1b64be','stroke-width':'2'}));
 if(proj&&proj.length)svg.append(mk('polyline',{points:pts(series.length-1,all.length-1),fill:'none',stroke:'#6a4ce2','stroke-width':'2','stroke-dasharray':'4 3'}));
 [0,series.length-1,all.length-1].filter((v,k,a)=>a.indexOf(v)===k).forEach(j=>{const tx=mk('text',{x:X(j),y:H-3,'text-anchor':j?(j===all.length-1?'end':'middle'):'start',class:'om-axis'});tx.textContent=ys[j];svg.append(tx)});
 return svg}
const rKeys=()=>Object.keys(M.regions).sort((a,b)=>M.regions[a].localeCompare(M.regions[b]));
const rDistricts=key=>Object.keys(D.districts).filter(c=>dReg(c)===key);
function rRank(i,key){const y=lastYear(i),ind=D.ind[i];const vals=Object.keys(D.regions).map(k=>[k,D.regions[k][i][y]]).filter(x=>x[1]!=null);
 vals.sort((a,b)=>ind.dir<0?a[1]-b[1]:b[1]-a[1]);const r=vals.findIndex(x=>x[0]===key);return r<0?null:[r+1,vals.length]}
function rCard(i,key){const ind=D.ind[i],[,gk,label,unit,rate]=DL[ind.key],y=lastYear(i),s=D.regions[key][i],v=s[y];
 const first=s.findIndex(x=>x!=null),start=first>=0?s[first]:null,soum=unit[2]==='UZS',diff=rate&&!soum;
 const ch=v!=null&&start!=null&&first<y?(diff?v-start:start?100*(v-start)/start:null):null,rk=ind.review?null:rRank(i,key);
 const pop=ind.key==='population'&&D.proj;
 return h('article',{class:'om-dcard'+(ind.review?' is-review':'')},
  h('header',null,h('h3',null,pick(label),info(gk,pick(label))),ind.review?h('span',{class:'om-badge om-badge-experimental'},t('Tekshirilmoqda','На проверке','Under review')):h('span',{class:'om-badge om-badge-official'},pick(BADGE.official))),
  h('p',{class:'om-dval'},h('strong',null,dFmt(v,i,true)),' ',h('span',null,unit[0]==='%'?'':pick(unit)),h('small',null,y>=0?String(D.years[y]):'')),
  ch==null?null:h('p',{class:'om-dchange'},(ch>0?'+':'')+(diff?num(ch,ind.dec)+(unit[0]==='%'?' '+t('f.b.','п.п.','pp'):''):num(ch,1)+'%')+' '+t(`${D.years[first]}-yildan`,`с ${D.years[first]} г.`,`since ${D.years[first]}`)),
  rLine(s.slice(first<0?0:first),D.years.slice(first<0?0:first),pop?D.proj.regions[key]:null,pop?D.proj.years:null),
  h('p',{class:'om-fine'},rate?t(`O‘zbekiston: ${dFmt(D.national[i][y],i)}`,`Узбекистан: ${dFmt(D.national[i][y],i)}`,`Uzbekistan: ${dFmt(D.national[i][y],i)}`):(pop?t('Binafsha rang: BMT WPP 2024 asosidagi prognoz, {{OY1}}–2035','Фиолетовый: прогноз на основе WPP 2024 ООН, {{OY1}}–2035','Purple: projection based on UN WPP 2024, {{OY1}}–2035'):null),
   rk?' · '+t(`hududlar orasida ${rk[1]} tadan ${rk[0]}-o‘rin`,`${rk[0]}-е место из ${rk[1]} регионов`,`rank ${rk[0]} of ${rk[1]} regions`):''))}
function rCsv(key){const rows=[['indicator','unit','area',...D.years]];
 D.ind.forEach((ind,i)=>{const u=DL[ind.key][3][2];rows.push([ind.key,u,M.regions[key],...D.regions[key][i]],[ind.key,u,'Uzbekistan',...D.national[i]])});
 if(D.proj){const P=D.proj,pad=Array(D.years.length).fill('');rows[0].push(...P.years);rows.forEach((r,k)=>{if(k)r.push(...P.years.map(()=>''))});
  rows.push(['population_projection','people (1 January; UN WPP 2024 national path)',M.regions[key],...pad,...P.regions[key]],['population_projection','people (1 January; UN WPP 2024 national path)','Uzbekistan',...pad,...P.national])}
 download(`ochiq-mahalla_hudud_${key}.csv`,rows)}
// Choose a place at any level: by name (regions, districts/cities and mahallas together), from the region →
// district/city → mahalla lists (stop at any level), or on the map. Used on /hudud.
function placeFinder(){
 const go=u=>{location.href=u+(u.includes('?')?'&':'?')+'lang='+lang};
 const TYPE={r:t('hudud','регион','region'),d:t('tuman / shahar','район / город','district / city'),m:t('mahalla','махалля','mahalla')};
 const results=h('div',{class:'om-results',role:'listbox'});
 const opt=(v,l)=>h('option',{value:v},l),byName=(a,b)=>a[1].localeCompare(b[1],loc());
 const input=h('input',{type:'search',autocomplete:'off',placeholder:t('Masalan: Urgut, Samarqand, Navbahor','Например: Ургут, Самарканд, Навбахор','e.g. Urgut, Samarqand, Navbahor'),'aria-label':t('Joy nomi','Название места','Place name'),
  onfocus:()=>ensureNames(),oninput:async e=>{const q=norm(e.target.value.trim());results.replaceChildren();if(q.length<2)return;await ensureNames();if(norm(e.target.value.trim())!==q)return;
   const R=Object.entries(M.regions).filter(([,n])=>norm(n).includes(q)).map(([k,n])=>['r',n,'/hudud/'+k,t('Hudud profili','Профиль региона','Region profile')]);
   const Dd=Object.entries(M.districts).filter(([,d])=>norm(d[0]).includes(q)).map(([c,d])=>['d',d[0],'/tuman/'+c,M.regions[d[1]]]);
   const Mm=NAMES.filter(r=>norm(r[1]).includes(q)).map(r=>['m',r[1],'/mahalla/'+r[0],distName(r[2])+' · '+regName(r[2])]);
   const all=[...R,...Dd,...Mm],show=n=>{results.replaceChildren(...all.slice(0,n).map(([k,n2,u,sub])=>h('button',{type:'button',role:'option',onclick:()=>go(u)},h('strong',null,n2,' ',h('em',{class:'om-place-type om-place-'+k},TYPE[k])),h('span',null,sub))));
    if(all.length>n)results.append(h('div',{class:'om-results-more'},h('span',null,t(`${n} / ${all.length}`,`${n} из ${all.length}`,`${n} of ${all.length}`)),' ',h('button',{type:'button',class:'om-linkbtn',onclick:()=>show(all.length)},t('hammasi','все','show all'))));
    if(!all.length)results.append(h('p',{class:'om-fine'},t('Topilmadi','Не найдено','No matches')))};show(10)},
  onkeydown:e=>{if(e.key==='Enter'){const b=results.querySelector('button[role=option]');b&&b.click()}}});
 const open=h('div',{class:'om-place-open'});
 const btn=(u,l)=>h('a',{class:'om-btn om-btn-primary',href:u+'?lang='+lang},l);
 const mSel=h('select',{'aria-label':t('Mahalla','Махалля','Mahalla'),disabled:true,onchange:e=>{if(e.target.value)go('/mahalla/'+e.target.value)}},opt('',t('Mahalla…','Махалля…','Mahalla…')));
 const dSel=h('select',{'aria-label':t('Tuman yoki shahar','Район или город','District or city'),disabled:true,onchange:async e=>{const c=e.target.value;mSel.replaceChildren(opt('',t('Mahalla…','Махалля…','Mahalla…')));mSel.disabled=!c;
   open.replaceChildren(btn('/hudud/'+rSel.value,t('Hudud profilini ochish','Открыть профиль региона','Open region profile')));if(!c)return;
   open.append(btn('/tuman/'+c,t('Tuman profilini ochish','Открыть профиль района','Open district profile')));
   await ensureNames();mSel.append(...NAMES.filter(r=>r[2]===c).map(r=>[r[0],r[1]]).sort(byName).map(([id,n])=>opt(id,n)))}},opt('',t('Tuman yoki shahar…','Район или город…','District or city…')));
 const rSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onchange:e=>{const k=e.target.value;dSel.replaceChildren(opt('',t('Tuman yoki shahar…','Район или город…','District or city…')));mSel.replaceChildren(opt('',t('Mahalla…','Махалля…','Mahalla…')));mSel.disabled=true;dSel.disabled=!k;
   open.replaceChildren(k?btn('/hudud/'+k,t('Hudud profilini ochish','Открыть профиль региона','Open region profile')):'');if(!k)return;
   dSel.append(...Object.entries(M.districts).filter(([,d])=>d[1]===k).map(([c,d])=>[c,d[0]]).sort(byName).map(([c,n])=>opt(c,n)))}},
  opt('',t('Hudud…','Регион…','Region…')),Object.entries(M.regions).sort(byName).map(([k,n])=>opt(k,n)));
 const way=(label,...kids)=>h('div',{class:'om-find-way'},h('strong',null,label),...kids);
 const or=()=>h('span',{class:'om-find-or','aria-hidden':'true'},t('yoki','или','or'));
 return h('div',{class:'om-find om-place-find'},h('h2',{class:'om-find-h'},t('Joyni tanlang: hudud, tuman, shahar yoki mahalla','Выберите место: регион, район, город или махалля','Choose a place: region, district, city or mahalla')),
  h('div',{class:'om-find-ways'},
   way(t('Nomi bo‘yicha','По названию','By name'),h('div',{class:'om-search om-home-search',onkeydown:e=>{if(e.key==='Escape')results.replaceChildren()},onfocusout:e=>{if(!e.currentTarget.contains(e.relatedTarget))setTimeout(()=>results.replaceChildren(),150)}},input,results)),or(),
   way(t('Ro‘yxatdan (istalgan bosqichda to‘xtashingiz mumkin)','Из списка (на любом уровне)','From the lists (stop at any level)'),h('div',{class:'om-find-cascade'},rSel,dSel,mSel),open),or(),
   way(t('Xaritada','На карте','On the map'),h('div',{class:'om-place-maps'},
    h('a',{class:'om-btn om-btn-lime',href:'/xarita?lang='+lang+'&level=hudud'},t('Hududlar xaritasi →','Карта регионов →','Map of regions →')),
    h('a',{class:'om-btn',href:'/xarita?lang='+lang+'&level=tuman'},t('Tumanlar xaritasi →','Карта районов →','Map of districts →'))))));
}
function renderRegions(){
 const app=document.getElementById('app');chrome();document.title=t('Hududlar','Регионы','Regions')+' · Ochiq Mahalla';
 const P=dIdx('population'),py=lastYear(P),p35=D.proj?D.proj.years.indexOf(2035):-1;
 const keys=rKeys().sort((a,b)=>(D.regions[b][P][py]||0)-(D.regions[a][P][py]||0));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Hududlar','Регионы','Regions')),
   h('div',{class:'om-actions'},h('a',{class:'om-btn',href:'/download/pdf?'+new URLSearchParams({region:'uz',lang})},t('O‘zbekiston profili (PDF)','Профиль Узбекистана (PDF)','Uzbekistan profile (PDF)'))),
   h('p',{class:'om-lead'},t('Qoraqalpog‘iston Respublikasi, 12 viloyat va Toshkent shahri: rasmiy statistika (SIAT), 2035-yilgacha aholi prognozi, tumanlar va mahallalar.','Республика Каракалпакстан, 12 областей и город Ташкент: официальная статистика (SIAT), прогноз населения до 2035 г., районы и махалли.','The Republic of Karakalpakstan, 12 regions and Tashkent city: official statistics (SIAT), population projection to 2035, districts and mahallas.'))),
  placeFinder(),
  popGrowth(t('O‘zbekiston','Узбекистан','Uzbekistan'),D.national[dIdx('population')],D.proj&&D.proj.national)||'',
  growthMapSlot('national',null,null),
  h('section',{class:'om-panel om-why-level'},h('h2',null,t('Bu bo‘limda nimalar bor','Что в этом разделе','What this section offers')),
   h('p',null,t('Hudud va tuman sahifalarida Statistika agentligining faqat shu darajada e’lon qilinadigan rasmiy ma’lumotlari jamlangan: aholi, tug‘ilish, migratsiya, ishsizlik, ish haqi, korxonalar va boshqalar — 2010-yildan buyon yillik qatorlar, reyting va PDF profil. Mahalla pasportlari esa tuman ichidagi farqlarni ko‘rsatadi. Ular bir-birini to‘ldiradi: tuman sahifasidan uning mahallalariga, mahalla sahifasidan esa tumaniga o‘tish mumkin.','На страницах регионов и районов — официальные данные Агентства статистики, которые публикуются только на этом уровне: население, рождаемость, миграция, безработица, зарплаты, предприятия и др. — годовые ряды с 2010 г., рейтинги и PDF-профили. Паспорта махаллей показывают различия внутри района. Одно дополняет другое: со страницы района можно перейти к его махаллям, а из махалли — к району.','Region and district pages hold official Statistics Agency data that is published only at that level: population, births, migration, unemployment, wages, firms and more, as annual series since 2010, with rankings and PDF profiles. Mahalla profiles show the differences inside a district. The two complement each other: from a district page you can go to its mahallas, and from a mahalla to its district.')),
   h('p',{class:'om-fine'},t('Shaharchalar rasmiy statistikada alohida birlik sifatida berilmaydi: ularni tuman tarkibidagi mahallalar orqali topish mumkin.','Посёлки городского типа не выделяются в официальной статистике отдельно: их можно найти через махалли в составе района.','Towns are not separate units in the official statistics; find them through the mahallas of their district.'))),
  h('h2',{class:'om-table-h'},t('Barcha hududlar','Все регионы','All regions')),
  h('section',{class:'om-panel'},h('div',{class:'om-scroll'},h('table',{class:'om-table'},
   h('thead',null,h('tr',null,h('th',{scope:'col'},t('Hudud','Регион','Region')),h('th',{scope:'col'},t(`Aholi, 1-yanvar ${D.years[py]}`,`Население на 1.01.${D.years[py]}`,`Population, 1 Jan ${D.years[py]}`)),h('th',{scope:'col'},t('Prognoz, 2035','Прогноз, 2035','Projection, 2035')),h('th',{scope:'col'},t('Tumanlar','Районы','Districts')),h('th',{scope:'col'},t('Mahallalar (rasmiy)','Махалли (офиц.)','Mahallas (official)')))),
   h('tbody',null,keys.map(k=>h('tr',null,h('td',null,h('a',{href:'/hudud/'+k+'?lang='+lang},M.regions[k])),h('td',null,num(D.regions[k][P][py],0)),h('td',null,p35>=0?num(D.proj.regions[k][p35],0):'—'),h('td',null,num(rDistricts(k).length,0)),h('td',null,MC&&MC.regions[k]?num(MC.regions[k][0],0):'—')))),
   h('tfoot',null,h('tr',null,h('th',{scope:'row'},t('O‘zbekiston','Узбекистан','Uzbekistan')),h('td',null,num(D.national[P][py],0)),h('td',null,p35>=0?num(D.proj.national[p35],0):'—'),h('td',null,num(Object.keys(D.districts).length,0)),h('td',null,MC?num(MC.national,0):'—')))))),
  h('p',{class:'om-fine'},t('Aholi: Statistika agentligi, 1-yanvar holatiga; prognoz — BMT WPP 2024 (o‘rta variant) asosida. ','Население: Агентство статистики, на 1 января; прогноз — на основе WPP 2024 ООН (средний вариант). ','Population: Statistics Agency, 1 January; projection based on UN WPP 2024 (medium variant). '),h('a',{href:'/metodologiya?lang='+lang+'#population'},t('Hisoblash usuli →','Метод →','Method →'))));
}
function renderRegion(){
 const key=DCODE,app=document.getElementById('app');chrome();
 if(!D.regions[key]){app.replaceChildren(h('p',{class:'om-note'},t('Hudud topilmadi.','Регион не найден.','Region not found.')));return}
 const name=M.regions[key],P=dIdx('population'),py=lastYear(P),p15=D.years.indexOf(2015),K=dIdx('kids_3_5'),s=D.regions[key];
 document.title=name+' · '+t('Hudud profili','Профиль региона','Region profile')+' · Ochiq Mahalla';setUrl({});
 const dists=rDistricts(key).sort((a,b)=>(D.districts[b].s[P][py]||0)-(D.districts[a].s[P][py]||0));
 const mapped=dists.reduce((a,c)=>a+D.districts[c].m.n,0),ogir=dists.filter(c=>D.districts[c].m.ogir).length,p35=D.proj?D.proj.years.indexOf(2035):-1;
 const pop=s[P][py],growth=s[P][p15]?100*(pop-s[P][p15])/s[P][p15]:null;
 const stats=h('div',{class:'om-dtop'},popGrowth(name,s[P],D.proj&&D.proj.regions[key])||'',h('div',{class:'om-stats om-dfacts'},
  h('div',{class:'om-stat'},h('strong',null,num(dists.length,0)),h('span',null,t('Tuman va shahar','Районы и города','Districts and cities')),h('small',null,ogir?t(`${ogir} tasi “og‘ir” toifada`,`${ogir} — категории «тяжёлые»`,`${ogir} classified “difficult”`):'')),
  h('div',{class:'om-stat'},h('strong',null,MC&&MC.regions[key]?num(MC.regions[key][0],0):'—'),h('span',null,t(`Mahallalar (rasmiy, ${MC?MC.year:''})`,`Махалли (офиц., ${MC?MC.year:''})`,`Mahallas (official, ${MC?MC.year:''})`)),h('small',null,t(`xaritada ${num(mapped,0)} ta`,`на карте ${num(mapped,0)}`,`${num(mapped,0)} mapped`)))));
 const sections=groupSections(rCard,key);
 const W2=dIdx('wage'),U=dIdx('unemployment');
 const table=h('section',{class:'om-panel',id:'districts'},h('div',{class:'om-panel-head'},h('h2',null,t('Tuman va shaharlar','Районы и города','Districts and cities')),h('p',null,t('Aholi soni bo‘yicha tartiblangan; ustunlarda oxirgi rasmiy yil ma’lumoti.','По численности населения; столбцы — последний официальный год.','Sorted by population; columns show the latest official year.'))),
  h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Tuman','Район','District')),h('th',{scope:'col'},t('Aholi','Население','Population')),h('th',{scope:'col'},t('2035-yil prognozi','Прогноз 2035','2035 projection')),h('th',{scope:'col'},t('Mahallalar','Махалли','Mahallas')),h('th',{scope:'col'},pick(DL.wage[2])),h('th',{scope:'col'},pick(DL.unemployment[2])))),
   h('tbody',null,dists.map(c=>h('tr',null,h('td',null,h('a',{href:'/tuman/'+c+'?lang='+lang},dName(c)),D.districts[c].m.ogir?h('span',{class:'om-ogir-tag'},t(' “og‘ir”',' «тяжёлый»',' “difficult”')):null),
    h('td',null,num(D.districts[c].s[P][py],0)),h('td',null,p35>=0&&D.proj.districts[c]?num(D.proj.districts[c][p35],0):'—'),h('td',null,num(D.districts[c].m.n,0)),
    h('td',null,dFmt(D.districts[c].s[W2][lastYear(W2)],W2)),h('td',null,dFmt(D.districts[c].s[U][lastYear(U)],U))))))));
 const shareBtn=h('button',{type:'button',class:'om-btn',onclick:e=>share(e.currentTarget)},t('Ulashish','Поделиться','Share'));
 app.replaceChildren(
  h('section',{class:'om-hero'},h('p',{class:'om-crumbs'},h('a',{href:'/hudud?lang='+lang},t('Hududlar','Регионы','Regions')),' / ',name),h('h1',null,name),
   h('p',{class:'om-lead'},t('Hudud bo‘yicha rasmiy statistika (SIAT), 2010–{{OY}}, 2035-yilgacha aholi prognozi, hududdagi barcha tuman va shaharlar.','Официальная статистика региона (SIAT), 2010–{{OY}}, прогноз населения до 2035 г., все районы и города региона.','Official regional statistics (SIAT), 2010–{{OY}}, a population projection to 2035, and every district and city in the region.')),
   h('div',{class:'om-actions'},h('a',{class:'om-btn om-btn-primary',href:'/xarita?'+new URLSearchParams({lang,layer:'wp',m:dists.length?D.districts[dists[0]].m.first||'':''})},t('Xaritada ochish','Открыть на карте','Open on map')),h('a',{class:'om-btn',href:'/tuman?'+new URLSearchParams({lang,region:key})},t('Tumanlarni solishtirish','Сравнить районы','Compare districts')),h('a',{class:'om-btn',href:'/download/pdf?'+new URLSearchParams({region:key,lang})},'PDF'),h('button',{type:'button',class:'om-btn',onclick:()=>rCsv(key)},'CSV'),shareBtn)),
  stats,growthMapSlot('region',key,null),h('nav',{class:'om-toc','aria-label':t('Mundarija','Содержание','Contents')},DGROUPS().map(([g,lab])=>h('a',{href:'#g-'+g},lab)),h('a',{href:'#districts'},t('Tumanlar','Районы','Districts'))),
  ...sections,tradeSlot('region',key,name),table,
  h('p',{class:'om-fine'},t(`Manba: ${D.source}. Prognoz: ${D.proj?D.proj.source:''}.`,`Источник: ${D.source}. Прогноз: ${D.proj?D.proj.source:''}.`,`Source: ${D.source}. Projection: ${D.proj?D.proj.source:''}.`),' ',h('a',{href:'/metodologiya?lang='+lang+'#population'},t('Hisoblash usuli →','Метод →','Method →'))));
 openHash();
}
// ================= open data (/yuklash) =================
let CAT=null;
function renderData(){
 const app=document.getElementById('app');chrome();document.title=t('Ochiq ma’lumotlar','Открытые данные','Open data')+' · Ochiq Mahalla';setUrl({});
 const size=b=>b>=1e6?num(b/1e6,1)+' MB':num(Math.max(1,b/1e3),0)+' KB';
 const card=d=>h('article',{class:'om-panel om-dataset'},h('h3',null,pick(d.title)),h('p',null,pick(d.description)),
  h('p',{class:'om-fine'},t(`${num(d.rows,0)} qator · ${d.columns} ustun · ${size(d.bytes)}`,`${num(d.rows,0)} строк · ${d.columns} столбцов · ${size(d.bytes)}`,`${num(d.rows,0)} rows · ${d.columns} columns · ${size(d.bytes)}`),' · ',t('Manba: ','Источник: ','Source: ')+d.source),
  h('div',{class:'om-actions'},h('a',{class:'om-btn om-btn-primary',href:d.url,download:''},'CSV'),h('code',{class:'om-sha',title:'SHA-256'},'SHA-256 '+d.sha256.slice(0,16)+'…')));
 const extra=h('section',{class:'om-panel'},h('h2',null,t('Boshqa yuklamalar','Другие загрузки','Other downloads')),
  h('ul',{class:'om-limits'},
   h('li',null,h('a',{href:'/download/xlsx?district=all'},t('Barcha mahalla pasportlari (Excel)','Все паспорта махаллей (Excel)','All mahalla passports (Excel)')),' · ',h('a',{href:'/download/csv?district=all'},'CSV'),' — ',t('28 ta ko‘rsatkich, holati, signallar, 2015–2035-yillar aholisi va ko‘rsatkichlar izohi bilan.','28 показателей, статусы, сигналы, население 2015–2035, со словарём.','28 indicators with status, signals and population 2015–2035, with an indicator sheet.')),
   h('li',null,h('a',{href:'/download/pdf?'+new URLSearchParams({region:'uz',lang})},t('O‘zbekiston profili (PDF)','Профиль Узбекистана (PDF)','Uzbekistan profile (PDF)')),' · ',h('a',{href:'/hudud?lang='+lang},t('hududlar profillari','профили регионов','region profiles')),' · ',h('a',{href:'/tuman?lang='+lang},t('tuman profillari','профили районов','district profiles'))),
   h('li',null,t('Mahalla chegaralari (GeoJSON): har bir tuman sahifasida va xaritada yuklab olish mumkin; manba — ','Границы махаллей (GeoJSON): скачиваются в профиле района и на карте; источник — ','Mahalla boundaries (GeoJSON): download from any district page or the map; source: '),h('a',{href:'https://github.com/pdlpad/SOATO',target:'_blank',rel:'noopener'},'pdlpad/SOATO'),'.'),
   h('li',null,t('Kompyuter o‘qiydigan katalog: ','Каталог для программ: ','Machine-readable catalogue: '),h('a',{href:'/api/datasets'},h('code',null,'/api/datasets')),t(' (JSON: nom, hajm, SHA-256, havola).',' (JSON: название, размер, SHA-256, ссылка).',' (JSON: name, size, SHA-256, link).'))));
 const lic=h('section',{class:'om-panel'},h('h2',null,t('Litsenziya va iqtibos','Лицензия и цитирование','Licence and citation')),
  h('p',null,t('Ma’lumotlar ','Данные распространяются по лицензии ','Data are released under '),h('a',{href:'https://creativecommons.org/licenses/by/4.0/',target:'_blank',rel:'noopener'},'CC BY 4.0'),t(' litsenziyasi asosida tarqatiladi: manbani ko‘rsatgan holda erkin foydalaning. Dastur kodi — MIT litsenziyasida.','. Используйте свободно с указанием источника. Код — MIT.',': use freely with attribution. Code: MIT.')),
  CAT?h('p',{class:'om-cite'},CAT.citation+' '+SITE+'/yuklash'):null,
  h('p',{class:'om-fine'},t('Har bir fayl saytdagi ma’lumotlarning o‘zidan tayyorlanadi; SHA-256 yig‘indisi fayl o‘zgarmaganini tekshirish uchun. Usul: ','Каждый файл собирается из тех же данных, что и сайт; SHA-256 позволяет проверить неизменность файла. Метод: ','Every file is built from the same data as the site; the SHA-256 lets you verify a file has not changed. Method: '),h('a',{href:'/metodologiya?lang='+lang},t('Metodologiya','Методология','Methodology'))));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Ochiq ma’lumotlar','Открытые данные','Open data')),
   h('p',{class:'om-lead'},t('Saytdagi barcha jadvallar CSV formatida: ro‘yxatdan o‘tishsiz, bepul, CC BY 4.0 litsenziyasi bilan.','Все таблицы сайта в формате CSV: без регистрации, бесплатно, по лицензии CC BY 4.0.','Every table on the site as CSV: no registration, free of charge, under CC BY 4.0.'))),
  CAT?h('div',{class:'om-datasets'},CAT.datasets.map(card)):h('p',{class:'om-note'},t('Katalogni yuklab bo‘lmadi.','Не удалось загрузить каталог.','The catalogue could not be loaded.')),
  extra,lic);
}
// ================= what's new (/yangiliklar) and health facility map gaps (/tibbiyot?tab=official) =================
let NEWS=null;
const NEWS_KIND={release:['Versiya','Выпуск','Release'],data:['Ma’lumotlar','Данные','Data'],method:['Usul','Метод','Method'],feature:['Yangi imkoniyat','Возможность','Feature']};
function renderNews(){
 const app=document.getElementById('app');chrome();document.title=t('Yangiliklar','Что нового','What’s new')+' · Ochiq Mahalla';setUrl({});
 const fmtDate=d=>new Date(d+'T00:00:00').toLocaleDateString(["uz-Latn-UZ","ru-RU","en-GB"][LI()],{day:'numeric',month:'long',year:'numeric'});
 const items=(NEWS||[]).map(e=>h('li',{class:'om-news-item'},h('p',{class:'om-news-meta'},h('time',{datetime:e.date},fmtDate(e.date)),' · ',h('span',{class:'om-news-kind'},pick(NEWS_KIND[e.kind]||[e.kind,e.kind,e.kind]))),
  h('h2',null,pick(e.title)),h('p',null,pick(e.text)),e.link?h('p',null,h('a',{href:e.link+(e.link.includes('?')?'&':'?')+'lang='+lang},t('Ochish →','Открыть →','Open →'))):null));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Yangiliklar','Что нового','What’s new')),
   h('p',{class:'om-lead'},t('Ma’lumotlar yangilanishi, hisoblash usulidagi o‘zgarishlar va yangi imkoniyatlar. Har bir o‘zgarish GitHub’da ochiq qayd etib boriladi.','Выпуски данных, изменения методики и новые возможности. Каждое изменение открыто фиксируется на GitHub.','Data releases, changes of method and new features. Every change is recorded openly on GitHub.'),' ',h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/commits/main',target:'_blank',rel:'noopener'},t('O‘zgarishlar tarixi →','История изменений →','Change history →')))),
  NEWS?h('ol',{class:'om-news'},items):h('p',{class:'om-note'},t('Ro‘yxatni yuklab bo‘lmadi.','Не удалось загрузить список.','The list could not be loaded.')));
}
let hmRegion='';
function renderHealthMap(){
 const app=document.getElementById('app');chrome();document.title=t('Tibbiyot muassasalari xaritasi','Карта медучреждений','Health facility map')+' · Ochiq Mahalla';setUrl({region:hmRegion||null});
 const rows=Object.keys(D.districts).map(c=>[c,D.districts[c].m.health]).filter(([,x])=>x&&x[1]).map(([c,x])=>({c,mapped:x[0],off:x[1],pct:x[2],year:x[3],gap:x[1]-x[0]}));
 const shown=rows.filter(r=>!hmRegion||dReg(r.c)===hmRegion).sort((a,b)=>b.gap-a.gap||a.pct-b.pct);
 // Headline figures follow the region filter, and say which area they describe.
 const scope=hmRegion?rows.filter(r=>dReg(r.c)===hmRegion):rows,scopeName=hmRegion?M.regions[hmRegion]:t('O‘zbekiston','Узбекистан','Uzbekistan');
 const tot=scope.reduce((a,r)=>[a[0]+r.mapped,a[1]+r.off],[0,0]),pass=scope.filter(r=>r.pct>=80).length,yrs=[...new Set(scope.map(r=>r.year).filter(Boolean))].join(', '),HC=OMEv.healthCounts(t,num,{mapped:tot[0],official:tot[1],year:yrs});
 const regSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onchange:e=>{hmRegion=e.target.value;renderHealthMap()}},h('option',{value:''},t('Barcha hududlar','Все регионы','All regions')),
  Object.keys(M.regions).sort((a,b)=>M.regions[a].localeCompare(M.regions[b])).map(k=>h('option',{value:k,selected:k===hmRegion},M.regions[k])));
 const bar=p=>h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${Math.min(100,p).toFixed(1)}%`}));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Tibbiyot muassasalari: xaritadagi nuqtalar va rasmiy son','Медучреждения: точки на карте и официальное число','Health facilities: mapped points and the official count')),
   h('p',{class:'om-lead'},t('Har bir tumanda OpenStreetMap’dagi birlamchi tibbiy yordam nuqtalari Statistika agentligi hisobidagi ambulator muassasalar soni bilan solishtiriladi. Rasmiy son xaritadagidan eng ko‘p oshadigan tumanlar ro‘yxat boshida. Bu ikki sonning solishtiruvi: qaysi muassasa xaritada borligi tekshirilmagan. Xarita to‘ldirilgan sari tibbiy yordamgacha masofa ko‘proq tumanlarda ko‘rsatiladi.','В каждом районе точки первичной медпомощи в OpenStreetMap сопоставляются с числом амбулаторных учреждений по данным Агентства статистики. Сначала районы, где официальное число больше всего превышает число точек. Это сравнение двух чисел: какие именно учреждения есть на карте, не проверялось. По мере заполнения карты расстояние до медпомощи будет показано в большем числе районов.','In every district, OpenStreetMap primary-care points are compared with the Statistics Agency’s count of outpatient facilities. Districts where the official count most exceeds the mapped points come first. This compares two counts; which facilities are on the map has not been checked. As the map is filled in, distance to health care can be shown in more districts.'))),
  h('h2',{class:'om-scope-h'},scopeName+(hmRegion?'':t(' — butun mamlakat',' — вся страна',' — whole country'))),
  h('div',{class:'om-stats'},h('div',{class:'om-stat'},h('strong',null,num(tot[0],0)),h('span',null,t('ta birlamchi tibbiyot nuqtasi xaritada','точек первичной медпомощи на карте','mapped primary-care points')),h('small',null,HC.sub)),
   h('div',{class:'om-stat'},h('strong',null,num(pass,0)),h('span',null,t('ta tumanda nuqtalar rasmiy sonning 80 foiziga yetadi','районов, где точек не меньше 80% официального числа','districts where mapped points reach 80% of the official count')),h('small',null,t(`${scope.length} tumandan`,`из ${scope.length}`,`of ${scope.length}`))),
   h('div',{class:'om-stat'},h('strong',null,HC.pct==null?'—':num(HC.pct,0)+'%'),h('span',null,t('xaritadagi nuqtalarning rasmiy songa nisbati','точки на карте к официальному числу','mapped points as a share of the official count')),h('small',null,HC.note))),
  h('section',{class:'om-panel'},h('div',{class:'om-filters'},regSel,h('a',{class:'om-btn',href:'/download/dataset/health_map_completeness.csv'},'CSV')),
   h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Tuman','Район','District')),h('th',{scope:'col'},t('Xaritadagi nuqtalar','Точки на карте','Mapped points')),h('th',{scope:'col'},t('Rasmiy son','Официальное число','Official count')),h('th',{scope:'col'},t('Farq (rasmiy − xarita)','Разница (офиц. − карта)','Difference (official − mapped)')),h('th',{scope:'col'},t('Nuqtalarning rasmiy songa nisbati','Точки к официальному числу','Mapped points as a share of the official count')))),
    h('tbody',null,shown.map(r=>h('tr',null,h('td',null,h('a',{href:'/tuman/'+r.c+'?lang='+lang},dName(r.c)),h('small',null,' '+M.regions[dReg(r.c)])),h('td',null,num(r.mapped,0)),h('td',null,num(r.off,0)),h('td',null,h('strong',null,num(r.gap,0))),
     h('td',null,h('span',{class:'om-hm'},bar(r.pct),' '+num(r.pct,0)+'%'),r.pct>100?h('small',{class:'om-warnline'},t('100% dan ortiq — solishtirib chiqing','больше 100% — нужна сверка','above 100%: reconcile')):null))))))),
  h('section',{class:'om-panel'},h('h2',null,t('Xaritani qanday to‘ldirish mumkin','Как дополнить карту','How the map can be filled in')),
   h('ul',{class:'om-limits'},
    h('li',null,t('Poliklinika, QVP va oilaviy shifokor punktlarini OpenStreetMap’ga ','Добавьте поликлиники, СВП и пункты семейного врача в OpenStreetMap с тегом ','Add polyclinics, rural health posts and family-doctor points to OpenStreetMap with the tag '),h('code',null,'amenity=clinic'),t(' (yoki ',' (или ',' (or '),h('code',null,'amenity=doctors'),t(') yorlig‘i bilan qo‘shing: ',') : ','): '),h('a',{href:'https://www.openstreetmap.org/',target:'_blank',rel:'noopener'},'openstreetmap.org'),'.'),
    h('li',null,t('Eng ishonchli yo‘l — Sog‘liqni saqlash vazirligining rasmiy manzillar ro‘yxati; u ochiq ma’lumot sifatida e’lon qilinsa, sayt undan avtomatik foydalanadi.','Самый надёжный путь — официальный реестр адресов (Минздрав); если он будет опубликован как открытые данные, сайт будет использовать его автоматически.','The most reliable route is an official address register from the Ministry of Health; if it is published as open data, the site will use it.')),
    h('li',null,t('Xarita yangilanganda hisob qayta bajariladi va natija shu sahifada ko‘rinadi.','После обновления карты расчёт перезапускается, и результат отражается на этой странице.','When the map is updated the calculation is re-run and this page updates.')))));
}
// ================= schools (/maktablar) =================
let SP=null;
function renderSchools(){
 const app=document.getElementById('app');chrome();document.title=t('Maktablar','Школы','Schools')+' · Ochiq Mahalla';setUrl({});
 if(!SP){app.replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi.','Не удалось загрузить данные.','The data could not be loaded.')));return}
 const N=SP.national,keys=Object.keys(SP.regions).sort((a,b)=>SP.regions[a].w1-SP.regions[b].w1);
 const bar=p=>h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${Math.min(100,p).toFixed(1)}%`}));
 const name=id=>BYID&&BYID.get(id)?BYID.get(id):null;
 const results=h('ul',{class:'om-school-matches',id:'schoolMatches','aria-live':'polite'});
 const search=h('input',{type:'search','aria-controls':'schoolMatches',onkeydown:e=>{if(e.key==='Escape')results.replaceChildren()},placeholder:t('Mahalla nomi…','Название махалли…','Mahalla name…'),'aria-label':t('Mahalla qidirish','Поиск махалли','Search mahallas'),
  oninput:e=>{const q=norm(e.target.value.trim());results.replaceChildren();if(q.length<2)return;
   const hits=NAMES.filter(r=>norm(r[1]).includes(q)).slice(0,8);results.append(...hits.map(r=>h('li',null,h('a',{href:'/mahalla/'+r[0]+'?lang='+lang+'#tab=schools'},r[1],h('small',null,' '+distName(r[2])+' · '+regName(r[2]))))))}});
 app.replaceChildren(
  h('section',{class:'om-hero'},h('h1',null,t('Maktablar: piyoda borish masofasi','Школы: пешая доступность','Schools: walking access')),
   h('p',{class:'om-lead'},t('7–13 yoshli bolalarning qancha qismi eng yaqin maktabdan piyoda 1 km va 2 km masofada yashaydi; mahalla hududidagi va unga yaqin maktablar. Har bir mahalla pasportida “Maktablar” bo‘limi bor.','Какая доля детей 7–13 лет живёт в пределах 1 км и 2 км пешего пути от ближайшей школы; школы на территории махалли и рядом с ней. В паспорте каждой махалли есть вкладка «Школы».','The share of children aged 7–13 living within a 1 km and 2 km walk of the nearest school, and the schools in and near each mahalla. Every mahalla passport has a Schools tab.'))),
  h('div',{class:'om-stats'},
   h('div',{class:'om-stat'},h('strong',null,num(N.w1,1)+'%'),h('span',null,t('bolalar maktabdan 1 km masofada','детей в пределах 1 км от школы','of children within 1 km of a school')),h('small',null,t(`2 km masofada: ${num(N.w2,1)}%`,`в пределах 2 км: ${num(N.w2,1)}%`,`within 2 km: ${num(N.w2,1)}%`))),
   h('div',{class:'om-stat'},h('strong',null,num(N.mean,0)+' m'),h('span',null,t('maktabga o‘rtacha piyoda yo‘l','средний пеший путь до школы','mean walking route to school'))),
   h('div',{class:'om-stat'},h('strong',null,num(N.schools,0)),h('span',null,t('davlat maktabi xaritada','государственных школ на карте','public schools mapped')),h('small',null,'Giga (UNICEF–ITU)')),
   h('div',{class:'om-stat'},h('strong',null,num(N.mahallas-N.mahallas_with,0)),h('span',null,t('mahallada o‘z maktabi yo‘q','махаллей без своей школы','mahallas with no school inside')),h('small',null,t(`${num(N.mahallas,0)} tadan`,`из ${num(N.mahallas,0)}`,`of ${num(N.mahallas,0)}`)))),
  h('section',{class:'om-panel'},h('h2',null,t('Mahallangizni toping','Найдите свою махаллю','Find your mahalla')),h('div',{class:'om-search'},search,results),
   h('p',{class:'om-fine'},t('Yoki ','Или ','Or '),h('a',{href:'/xarita?lang='+lang+'&layer=edu_school_1km'},t('xaritada ko‘ring →','посмотрите на карте →','see the map →')))),
  h('section',{class:'om-panel'},h('h2',null,t('Hududlar bo‘yicha','По регионам','By region')),
   h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Hudud','Регион','Region')),h('th',{scope:'col'},t('1 km masofada','В пределах 1 км','Within 1 km')),h('th',{scope:'col'},t('2 km masofada','В пределах 2 км','Within 2 km')),h('th',{scope:'col'},t('O‘rtacha yo‘l','Средний путь','Mean route')),h('th',{scope:'col'},t('Maktablar','Школы','Schools')),h('th',{scope:'col'},t('Maktabsiz mahallalar','Махалли без школы','Mahallas without a school')))),
    h('tbody',null,keys.map(k=>{const r=SP.regions[k];return h('tr',null,h('td',null,h('a',{href:'/hudud/'+k+'?lang='+lang},M.regions[k])),h('td',null,h('span',{class:'om-hm'},bar(r.w1),' '+num(r.w1,1)+'%')),h('td',null,num(r.w2,1)+'%'),h('td',null,num(r.mean,0)+' m'),h('td',null,num(r.schools,0)),h('td',null,num(r.mahallas_without,0)))}))))),
  h('section',{class:'om-panel'},h('h2',null,t('Maktab eng uzoq bo‘lgan mahallalar','Махалли, наиболее удалённые от школ','Mahallas farthest from a school')),
   h('p',{class:'om-fine'},t('2 km masofada yashaydigan bolalar ulushi eng past bo‘lgan 30 ta mahalla (marshrut tekshiruvidan o‘tganlari orasidan).','30 махаллей с наименьшей долей детей в пределах 2 км (прошедшие проверку маршрутов).','The 30 mahallas with the lowest share of children within 2 km (among those passing the routing check).')),
   h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Mahalla','Махалля','Mahalla')),h('th',{scope:'col'},t('2 km masofada','В пределах 2 км','Within 2 km')),h('th',{scope:'col'},t('O‘rtacha yo‘l','Средний путь','Mean route')),h('th',{scope:'col'},t('Mahalla ichidagi maktablar','Школ внутри','Schools inside')))),
    h('tbody',null,SP.low.slice(0,30).map(([id,w1,w2,mean,ins])=>{const r=name(id);return h('tr',null,h('td',null,h('a',{href:'/mahalla/'+id+'?lang='+lang+'#tab=schools'},r?r[1]:id),r?h('small',null,' '+distName(r[2])+' · '+regName(r[2])):null),h('td',null,num(w2,1)+'%'),h('td',null,num(mean/1000,1)+' km'),h('td',null,String(ins)))}))))),
  h('p',{class:'om-fine'},t('Usul: WorldPop 2026 bolalar soni (100 m), OpenStreetMap piyoda yo‘llari va Giga maktablari; natija faqat bolalarning kamida 80 foizi uchun yo‘l topilgan {{EDU_N}} mahallada ko‘rsatiladi. Xususiy maktablar ro‘yxatga kirmagan. ','Метод: число детей WorldPop 2026 (100 м), пешеходная сеть OpenStreetMap и школы Giga; результат показан для {{EDU_N}} махаллей, где маршрут найден не менее чем для 80% детей. Частные школы не включены. ','Method: WorldPop 2026 child counts (100 m), the OpenStreetMap walking network and Giga schools; results are shown for the {{EDU_N_EN}} mahallas where at least 80% of children could be routed. Private schools are not included. '),h('a',{href:'/metodologiya?lang='+lang+'#g-services'},t('Metodologiya →','Методология →','Methodology →'))));
}
function renderDistricts(){
 const app=document.getElementById('app');chrome();document.title=t('Tumanlar','Районы','Districts')+' · Ochiq Mahalla';
 const i=Math.max(0,dIdx(dKey)),ind=D.ind[i],y=lastYear(i);setUrl({k:dKey==='population'?null:dKey,region:dRegion||null,q:dQuery||null,ogir:dOgir?'1':null});
 let rows=Object.keys(D.districts).map(c=>[c,D.districts[c].s[i][y]]).filter(r=>r[1]!=null);
 rows.sort((a,b)=>ind.dir<0?a[1]-b[1]:b[1]-a[1]);rows=rows.map((r,k)=>[...r,k+1]);
 const max=Math.max(...rows.map(r=>Math.abs(r[1])))||1,nq=norm(dQuery);
 const shown=rows.filter(([c])=>(!dRegion||dReg(c)===dRegion)&&(!nq||norm(dName(c)).includes(nq))&&(!dOgir||D.districts[c].m.ogir));
 const sel=h('select',{'aria-label':t('Ko‘rsatkich','Показатель','Indicator'),onchange:e=>{dKey=e.target.value;renderDistricts()}},DGROUPS().map(([g,lab])=>h('optgroup',{label:lab},D.ind.map(x=>DL[x.key][0]===g&&!x.review?h('option',{value:x.key,selected:x.key===dKey},pick(DL[x.key][2])):null))));
 const regSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onchange:e=>{dRegion=e.target.value;renderDistricts()}},h('option',{value:''},t('Barcha hududlar','Все регионы','All regions')),Object.entries(M.regions).sort((a,b)=>a[1].localeCompare(b[1],loc())).map(([k,n])=>h('option',{value:k,selected:dRegion===k},n)));
 const search=h('input',{type:'search',value:dQuery,placeholder:t('Tuman nomi…','Название района…','District name…'),'aria-label':t('Tumanni qidirish','Поиск района','Search district'),oninput:e=>{dQuery=e.target.value;const pos=e.target.selectionStart;renderDistricts();const s=document.getElementById('dSearch');s.focus();s.setSelectionRange(pos,pos)}});search.id='dSearch';
 const list=h('ol',{class:'om-bars om-bars-static om-drank-list'},shown.map(([c,v,r])=>h('li',null,h('a',{class:'om-barrow',href:'/tuman/'+c+'?lang='+lang},h('span',{class:'om-bar-label'},h('b',null,r+'. '),dName(c),D.districts[c].m.ogir?h('em',{class:'om-ogir-tag',title:t('“Og‘ir” toifadagi tuman (PQ-49, 2026)','Район категории «тяжёлые» (ПП-49, 2026)','“Difficult” district (PQ-49, 2026)')},t('og‘ir','тяж.','difficult')):null,h('small',null,M.regions[dReg(c)])),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${Math.max(0,100*v/max).toFixed(1)}%`})),h('span',{class:'om-bar-value'},dFmt(v,i,true))))));
 app.replaceChildren(
  h('section',{class:'om-hero'},h('p',{class:'om-crumbs'},h('a',{href:'/hudud?lang='+lang},t('Hududlar profillari →','Профили регионов →','Region profiles →'))),h('h1',null,t('Tuman profillari','Профили районов','District profiles')),
   h('p',{class:'om-lead'},t(`${Object.keys(D.districts).length} ta tuman va shahar: aholi, mehnat, sog‘liqni saqlash va turmush sharoiti ko‘rsatkichlari — SIAT rasmiy ma’lumotlari, 2010-yildan. Reyting uchun ko‘rsatkichni tanlang yoki tuman profilini oching.`,`${Object.keys(D.districts).length} районов и городов: население, труд, здравоохранение и быт — официальные данные SIAT с 2010 г. Выберите показатель для ранжирования или откройте профиль района.`,`${Object.keys(D.districts).length} districts and cities: demography, labour market, health and living conditions, based on official SIAT data from 2010. Select an indicator to rank districts, or open a district profile.`))),
  MC?h('p',{class:'om-fine'},t(`Rasmiy mahallalar soni: ${num(MC.national,0)} ta (SIAT, ${MC.year}; har hafta tekshiriladi, oxirgi yangilanish ${MC.updated}).`,`Официальное число махаллей: ${num(MC.national,0)} (SIAT, ${MC.year}; проверяется еженедельно, обновлено ${MC.updated}).`,`Official number of mahallas: ${num(MC.national,0)} (SIAT, ${MC.year}; checked weekly, last updated ${MC.updated}).`)):null,
  h('section',{class:'om-panel'},h('div',{class:'om-filters'},sel,regSel,search,h('label',{class:'om-check-inline'},h('input',{type:'checkbox',checked:dOgir,onchange:e=>{dOgir=e.target.checked;renderDistricts()}}),t('Faqat “og‘ir” tumanlar (37)','Только «тяжёлые» районы (37)','“Difficult” districts only (37)')),h('button',{type:'button',class:'om-btn',onclick:()=>download(`ochiq-mahalla_tumanlar_${ind.key}_${D.years[y]}.csv`,[['rank','soato','district','region',ind.key],...shown.map(([c,v,r])=>[r,c,dName(c),M.regions[dReg(c)],v])])},'CSV')),
   h('div',{class:'om-panel-head'},h('h2',null,pick(DL[ind.key][2]),info(DL[ind.key][1],pick(DL[ind.key][2]))),h('p',null,`${D.years[y]} · ${pick(DL[ind.key][3])} · `+(ind.dir?t('1 — eng yaxshi','1 — лучший','1 = best'):t('1 — eng yuqori','1 — наибольший','1 = highest')))),
   shown.length?list:h('p',{class:'om-fine'},t('Hech narsa topilmadi.','Ничего не найдено.','Nothing found.'))),
  h('p',{class:'om-fine'},t('Manba: ','Источник: ','Source: ')+D.source+'.'));
}
// ================= about and citation (/haqida) =================
const SITE='https://ochiq-mahalla.fly.dev';
function copyBtn(text){return h('button',{type:'button',class:'om-btn om-btn-sm',onclick:async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(text);const o=b.textContent;b.textContent=t('Nusxalandi','Скопировано','Copied');setTimeout(()=>b.textContent=o,1800)}catch{prompt('',text)}}},t('Nusxalash','Копировать','Copy'))}
function contactForm(){
 const topics=[['analysis',t('Buyurtma tahlil','Специализированный анализ','Tailored analysis')],['data',t('Ma’lumotlar tanlovi','Выборка данных','Data extract')],['report',t('Hududiy hisobot','Территориальный отчёт','Territorial report')],['partnership',t('Hamkorlik','Сотрудничество','Partnership')],['error',t('Ma’lumotdagi xato','Ошибка в данных','Data error')],['other',t('Boshqa','Другое','Other')]];
 const f=(name,label,attrs,tag='input')=>h('label',{class:'om-field'},h('span',null,label),h(tag,{name,...attrs}));
 const status=h('p',{class:'om-form-status',role:'status'});
 const form=h('form',{class:'om-form',onsubmit:async e=>{e.preventDefault();const fd=Object.fromEntries(new FormData(form));fd.lang=lang;fd.page=location.pathname;
   const btn=form.querySelector('button');btn.disabled=true;status.textContent='…';
   try{const r=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fd)});const j=await r.json();
    if(j.ok){form.reset();status.textContent=t('Rahmat! Xabaringiz qabul qilindi, tez orada javob beramiz.','Спасибо. Ваше сообщение получено; мы ответим в ближайшее время.','Thank you. Your message has been received and we will reply shortly.');status.className='om-form-status ok'}
    else{status.textContent=j.error==='rate'?t('Juda ko‘p xabar yuborildi. Birozdan keyin qayta urinib ko‘ring.','Слишком много сообщений. Повторите попытку позже.','Too many messages. Please try again later.'):t('Iltimos, ismingiz, to‘g‘ri elektron pochta manzili va xabarni kiriting.','Пожалуйста, укажите имя, корректный e-mail и текст сообщения.','Please provide your name, a valid e-mail address and a message.');status.className='om-form-status err'}}
   catch{status.textContent=t('Xabarni yuborib bo‘lmadi. Iltimos, elektron pochta orqali yozing.','Не удалось отправить сообщение. Пожалуйста, напишите по e-mail.','The message could not be sent. Please write by e-mail.');status.className='om-form-status err'}
   btn.disabled=false}},
  h('div',{class:'om-form-grid'},f('name',t('Ism-familiya','Имя и фамилия','Name'),{required:true,maxlength:120,autocomplete:'name'}),f('org',t('Tashkilot','Организация','Organisation'),{maxlength:160,autocomplete:'organization'}),
   f('email',t('Elektron pochta','E-mail','E-mail'),{type:'email',required:true,maxlength:160,autocomplete:'email'}),
   h('label',{class:'om-field'},h('span',null,t('Mavzu','Тема','Topic')),h('select',{name:'topic'},topics.map(([v,l])=>h('option',{value:v},l))))),
  f('message',t('Xabar','Сообщение','Message'),{required:true,maxlength:5000,rows:5},'textarea'),
  h('input',{name:'website',tabindex:'-1',autocomplete:'off',class:'om-hp','aria-hidden':'true'}),
  h('div',{class:'om-actions'},h('button',{type:'submit',class:'om-btn om-btn-primary'},t('Yuborish','Отправить','Send')),status),
  h('p',{class:'om-fine'},t('Ma’lumotlaringizdan faqat murojaatingizga javob berish uchun foydalaniladi va ular uchinchi shaxslarga berilmaydi.','Ваши данные используются только для ответа на обращение и не передаются третьим лицам.','Your details are used only to respond to your enquiry and are not shared with third parties.')));
 return form}
function renderAbout(){
 chrome();document.title=t('Loyiha haqida va iqtibos','О проекте и цитирование','About and citation')+' · Ochiq Mahalla';setUrl({});
 const rel=M.version.split('·').pop().trim(),year=rel.slice(0,4);
 const apa=`Shukurov, S. (${year}). Ochiq Mahalla: An open data observatory for Uzbekistan’s mahallas (Data release ${rel}) [Data set and web application]. ${SITE}`;
 const bib=`@misc{shukurov_ochiq_mahalla_${year},\n  author       = {Shukurov, Sobir},\n  title        = {Ochiq Mahalla: An open data observatory for Uzbekistan's mahallas},\n  year         = {${year}},\n  note         = {Data release ${rel}. Data set and web application},\n  howpublished = {\\url{${SITE}}}\n}`;
 const page=`Shukurov, S. (${year}). [Mahalla name], [District] — Mahalla passport. In Ochiq Mahalla (Data release ${rel}). ${SITE}/mahalla/[ID]. Accessed [date].`;
 const sec=(id,title,...kids)=>h('section',{class:'om-panel om-about',id},h('h2',null,title),...kids);
 const p=(...a)=>h('p',null,t(...a));
 const li=(...a)=>h('li',null,t(...a));
 const app=document.getElementById('app');
 app.replaceChildren(
  h('section',{class:'om-hero'},h('h1',null,t('Loyiha haqida va iqtibos','О проекте и цитирование','About the project and citation')),
   h('p',{class:'om-lead'},t('Ochiq Mahalla — O‘zbekiston mahallalari bo‘yicha ochiq ma’lumotlar platformasi. Bu sahifada loyihaning maqsadi, muallifi, iqtibos keltirish tartibi, ma’lumotlar versiyalari, litsenziyalar va hamkorlik uchun aloqa ma’lumotlari berilgan.','Ochiq Mahalla — открытая обсерватория данных по махаллям Узбекистана. На этой странице изложены цели проекта, сведения об авторе, порядок цитирования, выпуски данных, лицензии и контакты для сотрудничества.','Ochiq Mahalla is an open data observatory for Uzbekistan’s mahallas. This page sets out the project’s purpose and authorship, how to cite it, the data release policy, licences and contact details for collaboration.'))),
  h('nav',{class:'om-toc'},[['purpose',t('Maqsad','Цель','Purpose')],['author',t('Muallif va hamkor','Автор и партнёр','Author and partner')],['cite',t('Iqtibos keltirish','Цитирование','How to cite')],['releases',t('Versiyalar','Выпуски','Releases')],['licence',t('Litsenziya','Лицензия','Licence')],['contact',t('Aloqa','Контакты','Contact')]].map(([id,l])=>h('a',{href:'#'+id},l))),
  sec('purpose',t('Maqsad va qamrov','Цель и охват','Purpose and scope'),
   p('Mahalla O‘zbekistonda davlat siyosati va ijtimoiy xizmatlarning asosiy hududiy bo‘g‘ini, biroq mahallalar bo‘yicha statistik ma’lumotlar juda kam. Loyiha ochiq manbalardagi ma’lumotlarni yagona va takror tekshirish mumkin bo‘lgan tizimga jamlab, mahallalar bo‘yicha dalillarga asoslangan tahlil va rejalashtirishga asos yaratishni maqsad qilgan.',
     'Махалля является базовым территориальным звеном государственной политики и социальных услуг в Узбекистане, однако статистика на уровне махалли ограничена. Проект сводит данные открытых источников в единую воспроизводимую систему, чтобы обеспечить основу для доказательного анализа и планирования на уровне махалли.',
     'The mahalla is the basic territorial unit of public policy and social service delivery in Uzbekistan, yet statistics at this level remain scarce. The project integrates open-source data into a single, reproducible framework to support evidence-based analysis and planning at mahalla level.'),
   h('ul',{class:'om-about-list'},
    li('Qamrov: xaritadagi 9 471 ta mahalla, 205 ta tuman va shahar, 14 ta hudud.','Охват: 9 471 махалля на карте, 205 районов и городов, 14 регионов.','Coverage: 9,471 mapped mahallas, 205 districts and cities, 14 regions.'),
    li('Ma’lumotlar: tumanlar bo‘yicha rasmiy aholi statistikasi (Statistika agentligi, SIAT), maktablar ro‘yxati (Giga, UNICEF–XEI), tibbiyot muassasalari va bog‘chalar (OpenStreetMap, rasmiy ro‘yxatlar), Ochiq budjet portali.','Данные: официальная статистика населения по районам (Агентство статистики, SIAT), список школ (Giga, ЮНИСЕФ–МСЭ), медучреждения и детские сады (OpenStreetMap, официальные списки), портал «Открытый бюджет».','Data: official district population statistics (Statistics Agency, SIAT), the school list (Giga, UNICEF–ITU), health facilities and kindergartens (OpenStreetMap, official lists) and the Open Budget portal.'),
    li('Usul: mahalla aholisi tumanning rasmiy aholisini mahallalarga taqsimlash yo‘li bilan baholanadi; masofalar piyoda yo‘l yoki to‘g‘ri chiziq bo‘yicha; budjet summalari tasdiqlangan ajratmalar. Har bir raqam yonida manbasi ko‘rsatiladi.','Метод: население махалли оценивается распределением официального населения района; расстояния — по пешим маршрутам или по прямой; суммы бюджета — утверждённые выделения. У каждого числа указан источник.','Method: mahalla population is estimated by allocating the official district population; distances follow walking routes or straight lines; budget amounts are approved awards. Every figure shows its source.'),
    li('Foydalanuvchilar: davlat idoralari, xalqaro tashkilotlar, tadqiqotchilar, investorlar va fuqarolik jamiyati.','Пользователи: государственные органы, международные организации, исследователи, инвесторы и гражданское общество.','Intended users: government bodies, international organisations, researchers, investors and civil society.'))),

  sec('author',t('Muallif va hamkor','Автор и партнёр','Author and partner'),
   p('Loyiha muallifi — Shukurov Sobir, Makroiqtisodiy va hududiy tadqiqotlar instituti (IMRS) bosh mutaxassisi, Toshkent.','Автор проекта — Шукуров Собир, главный специалист Института макроэкономических и региональных исследований (IMRS), Ташкент.','Author: Sobir Shukurov, Senior Specialist, Institute for Macroeconomic and Regional Studies (IMRS), Tashkent, Uzbekistan.'),
   p('Loyiha Makroiqtisodiy va hududiy tadqiqotlar instituti (IMRS) bilan hamkorlikda ishlab chiqilmoqda.','Проект реализуется в партнёрстве с Институтом макроэкономических и региональных исследований (IMRS).','The project is developed in partnership with the Institute for Macroeconomic and Regional Studies (IMRS).')),
  sec('cite',t('Iqtibos keltirish tartibi','Как цитировать','How to cite'),
   p('Ma’lumotlar yoki xaritalardan foydalanganda quyidagicha iqtibos keltiring va qaysi ma’lumotlar versiyasidan foydalanganingizni ko‘rsating.','При использовании данных или карт просим приводить следующую ссылку с указанием даты выпуска данных.','When using the data or maps, please cite the observatory as follows and state the data release used.'),
   h('div',{class:'om-cite'},h('p',null,apa),copyBtn(apa)),
   h('h3',{class:'om-h3'},'BibTeX'),h('div',{class:'om-cite'},h('pre',null,bib),copyBtn(bib)),
   h('h3',{class:'om-h3'},t('Muayyan mahalla yoki tuman sahifasi','Отдельная страница махалли или района','A specific mahalla or district page')),
   h('div',{class:'om-cite'},h('p',null,page),copyBtn(page)),
   h('p',{class:'om-fine'},t('Asosiy manbalardan (SIAT, Ochiq budjet portali, Giga va boshqalar) foydalanilganda ularga ham alohida iqtibos keltirilishi lozim.','При использовании первичных источников (SIAT, Open Budget, Giga) следует цитировать и их.','Where primary sources (SIAT, Open Budget, Giga) are used, they should be cited as well.'),' ',h('a',{href:'/metodologiya?lang='+lang+'#sources'},t('Manbalar →','Источники →','Sources →')))),
  sec('releases',t('Ma’lumotlar versiyalari','Выпуски данных','Data releases'),
   p(`Joriy versiya: ${rel}. Rasmiy mahallalar soni (SIAT) har hafta tekshiriladi; boshqa ma’lumotlar yangi manba e’lon qilinganda avtomatik tekshiruv va qo‘lda ko‘rib chiqishdan so‘ng yangilanadi. Barcha o‘zgarishlar GitHub repozitoriyasida qayd etiladi.`,`Текущий выпуск: ${rel}. Официальное число махаллей (SIAT) проверяется еженедельно; прочие данные обновляются по мере публикации источников, после автоматизированной проверки и экспертного просмотра. Все изменения фиксируются в репозитории GitHub.`,`Current release: ${rel}. The official mahalla count (SIAT) is checked weekly; other data are updated as sources publish new editions, after automated validation and manual review. All changes are recorded in the GitHub repository.`),
   h('div',{class:'om-actions'},h('a',{class:'om-btn',href:'/yuklash?lang='+lang},t('Ma’lumotlarni yuklab olish','Скачать данные','Download data')),h('a',{class:'om-btn',href:'https://github.com/Sobirbe/ochiq-mahalla',target:'_blank',rel:'noopener'},'GitHub'))),
  sec('licence',t('Litsenziya va mualliflikni ko‘rsatish','Лицензия и атрибуция','Licence and attribution'),
   h('ul',{class:'om-about-list'},
    h('li',null,t('Ishlab chiqilgan ma’lumotlar va xaritalar: ','Производные данные и карты: ','Derived data and maps: '),h('a',{href:'https://creativecommons.org/licenses/by/4.0/',target:'_blank',rel:'noopener'},'CC BY 4.0'),t(' — manbani ko‘rsatgan holda erkin foydalanish mumkin.',' — свободное использование при указании источника.',' — free to use with attribution.')),
    h('li',null,t('Dastur kodi: ','Программный код: ','Software code: '),'MIT'),
    h('li',null,t('OpenStreetMap asosidagi qatlamlar (muassasalar, yo‘llar): © OpenStreetMap ishtirokchilari, ','Слои на основе OpenStreetMap (учреждения, дорожная сеть): © участники OpenStreetMap, ','Layers derived from OpenStreetMap (facilities, road network): © OpenStreetMap contributors, '),h('a',{href:'https://opendatacommons.org/licenses/odbl/1-0/',target:'_blank',rel:'noopener'},'ODbL 1.0'),'.'),
    li('Mahalla chegaralari: pdlpad/SOATO to‘plami (CC BY 4.0); rasmiy kadastr chegarasi emas.','Границы махаллей: набор pdlpad/SOATO (CC BY 4.0); не являются официальными кадастровыми границами.','Mahalla boundaries: pdlpad/SOATO data set (CC BY 4.0); not an official cadastral delineation.'),
    li('Boshqa manbalar (SIAT, Ochiq budjet portali, Giga va boshqalar) o‘zining foydalanish shartlariga ega.','Прочие источники (SIAT, Open Budget, Giga) имеют собственные условия использования.','Other sources (SIAT, Open Budget, Giga) retain their own terms of use, listed on the methodology page.'))),
  sec('contact',t('Aloqa va hamkorlik','Контакты и сотрудничество','Contact and collaboration'),
   p('Buyurtma tahlillar, ma’lumotlar tanlovi, hududiy hisobotlar va metodologik hamkorlik bo‘yicha murojaat qilishingiz mumkin.','По вопросам специализированного анализа, выборок данных, территориальных отчётов и методологического сотрудничества просим обращаться:','For tailored analyses, data extracts, territorial reports and methodological collaboration, please contact:'),
   contactForm(),
   h('p',{class:'om-fine'},t('Yoki elektron pochta orqali: ','Или по электронной почте: ','Or by e-mail: '),h('a',{href:'mailto:s.shukurov@imrs.uz'},'s.shukurov@imrs.uz')),
   h('p',{class:'om-fine'},t('Ma’lumotlardagi xatolar va mahalla chegaralari bo‘yicha takliflarni ham shu manzilga yuborishingiz mumkin.','Сообщения об ошибках в данных и предложения по границам махаллей также можно направлять по этому адресу.','Reports of data errors and suggestions on mahalla boundaries are also welcome at this address.'))));
 openHash();
}

function indexNames(){if(!NAMES)return;BYID=new Map(NAMES.map(r=>[r[0],r]));regionTotals={};for(const r of NAMES){const k=M.districts[r[2]][1];regionTotals[k]=(regionTotals[k]||0)+1}}
let namesLoading=null;function ensureNames(){if(NAMES)return Promise.resolve();namesLoading=namesLoading||get('/assets/atlas/names.json').then(n=>{NAMES=n;indexNames()}).catch(e=>{namesLoading=null;throw e});return namesLoading}
// Programme tools (/saralash, /loyiham) live in tools.js, loaded only on those pages to keep this script small.
// The visitor guide (/qollanma) lives in guide.js, loaded only on that page.
function guide(){const run=()=>window.OMGuide({h,t,lang,chrome,setUrl,badge}).render();
 if(window.OMGuide)return run();const s=document.createElement('script');s.src='/assets/guide.js';s.onload=run;document.head.append(s)}
// The pilot workflow (/hamkorlik, /tibbiyot?tab=check, review and field-visit packs) lives in pilot.js; the shortlist uses both.
function lazy(src,name){return window[name]?Promise.resolve():new Promise((ok,err)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=err;document.head.append(s)})}
function tools(fn){const env={h,t,pick,num,loc,lang,M,NAMES,BYID,Q,chrome,setUrl,get,dName,dReg,D};
 const need=[fn==='project'||fn==='shortlist'?lazy('/assets/tools.js','OMTools'):0,fn!=='project'?lazy('/assets/pilot.js','OMPilot'):0];
 Promise.all(need).then(()=>{env.P=window.OMPilot?window.OMPilot(env):null;(fn==='project'||fn==='shortlist'?window.OMTools(env):env.P)[fn]()})}
// /imkoniyatlar: what a visitor can see here (features.js, lazy).
function features(){lazy('/assets/features.js','OMFeatures').then(()=>window.OMFeatures({h,t,pick,lang,M,chrome}).render())}
function render(){({simulator:()=>lazy('/assets/simulator.js','OMSite').then(()=>OMSite({h,t,num,lang,get,M,Q,norm,NAMES})).catch(e=>{console.error(e);document.getElementById('app').replaceChildren(t('Yuklab bo‘lmadi','Ошибка загрузки','Could not load data'))}),living:()=>lazy('/assets/living.js','OMLiving').then(()=>OMLiving.page({h,t,num,lang,get,M,Q,norm})).catch(e=>{console.error(e);document.getElementById('app').replaceChildren(t('Yuklab bo‘lmadi','Ошибка загрузки','Could not load data'))}),obudget:()=>lazy('/assets/obudget.js','OMOBudget').then(()=>OMOBudget({h,t,num,lang,get,M,chrome})).catch(e=>{console.error(e);document.getElementById('app').replaceChildren(t('Yuklab bo‘lmadi','Ошибка загрузки','Could not load data'))}),investment:()=>lazy('/assets/investment.js','OMInvestment').then(()=>OMInvestment({h,t,num,lang,get,M,Q:new URLSearchParams(location.search),norm})).catch(e=>{console.error(e);document.getElementById('app').replaceChildren(t('Yuklab bo‘lmadi','Ошибка загрузки','Could not load data'))}),care:()=>lazy('/assets/care.js','OMCare').then(()=>OMCare({h,t,lang,get,M,Q,norm,NAMES})).catch(e=>{console.error(e);document.getElementById('app').replaceChildren(t('Yuklab bo‘lmadi','Ошибка загрузки','Could not load data'))}),quality:()=>lazy('/assets/quality.js','OMQuality').then(()=>OMQuality({h,t,num,lang,get,M,chrome,Q})).catch(()=>document.getElementById('app').replaceChildren(t('Yuklab bo‘lmadi','Ошибка загрузки','Could not load data'))),guide,features,project:()=>tools('project'),shortlist:()=>tools('shortlist'),pilot:()=>tools('offer'),healthcheck:()=>tools('health'),about:renderAbout,home:renderHome,warning:renderWarning,compare:renderCompare,method:renderMethod,kids:renderKids,district:renderDistrict,districts:renderDistricts,region:renderRegion,regions:renderRegions,data:renderData,news:renderNews,healthmap:renderHealthMap,schools:renderSchools})[PAGE]()}
async function main(){
 for(const b of document.querySelectorAll('.om-lang button'))b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('om-lang',lang)}catch{}chrome();render()});
 const g=Q.get('group');if(g&&GROUPS.some(x=>x[0]===g))group=g;
 // The home page needs the 9,471 names (~70 KB) only when someone starts typing in the search box.
 [M,NAMES,W]=await Promise.all([get('/assets/passport/meta.json'),['obudget','living','investment','home','about','method','district','districts','region','regions','data','news','healthmap','shortlist','guide','pilot','features'].includes(PAGE)?Promise.resolve(null):get('/assets/atlas/names.json'),PAGE==='warning'?get('/assets/passport/warning.json'):Promise.resolve(null)]);
 indexNames();
 if(!(sig>=-1&&sig<5))sig=-1;if(region&&!M.regions[region])region='';
 chrome();
 if(PAGE==='kids'){await loadKids();kSel=Q.get('m');kRegion=M.regions[Q.get('region')]?Q.get('region'):''}
 if(PAGE==='compare')await loadSelection();
 if(['home','method','district','districts','region','regions'].includes(PAGE))MC=await get('/assets/atlas/mahalla_count.json').catch(()=>null);
 if(['district','districts','region','regions','healthmap'].includes(PAGE)){D=await get('/assets/atlas/districts.json');if(PAGE==='healthmap')hmRegion=M.regions[Q.get('region')]?Q.get('region'):'';if(PAGE==='districts'){dKey=DL[Q.get('k')]?Q.get('k'):'population';dRegion=M.regions[Q.get('region')]?Q.get('region'):'';dQuery=Q.get('q')||'';dOgir=Q.get('ogir')==='1'}}
 if(PAGE==='schools')SP=await get('/assets/atlas/schools.json').catch(()=>null);
 if(PAGE==='news')NEWS=await get('/assets/changelog.json').catch(()=>null);
 if(PAGE==='data')CAT=await get('/api/datasets').catch(()=>null);
 if(PAGE==='home')HERO=await get('/assets/atlas/hero.json').catch(()=>HERO);
 render();
 window.OMG&&addEventListener('hashchange',()=>{if(PAGE==='method')renderMethod()})
}
main().catch(err=>{console.error(err);document.getElementById('app').replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi. Iltimos, sahifani qayta yuklang.','Не удалось загрузить данные. Пожалуйста, перезагрузите страницу.','The data could not be loaded. Please reload the page.')))});
})();
