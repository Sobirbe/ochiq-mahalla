'use strict';
// Early-warning screening (/ogohlantirish) and side-by-side comparison (/taqqoslash).
// Comparison logic follows the upstream compare.html draft: same benchmarks, scale rules and limits.
(function(){
const ordEn=n=>{const v=n%100;return n+(v>=11&&v<=13?'th':['th','st','nd','rd'][n%10]||'th')};

const PAGE=document.body.dataset.page;
const LANGS=['uz','ru','en','uzc'];  // uz: Uzbek, 2026 Latin; uzc: Uzbek, Cyrillic (both converted by uzscript.js)
const Q=new URLSearchParams(location.search);
let lang=Q.get('lang');
if(!LANGS.includes(lang)){try{lang=localStorage.getItem('om-lang')}catch{}}
if(!LANGS.includes(lang))lang='uz';
if(window.UZS)UZS.watch(()=>lang);
const LI=()=>lang==='uzc'?0:LANGS.indexOf(lang), t=(uz,ru,en)=>[uz,ru,en][LI()], pick=a=>a[LI()];
const loc=()=>['uz-Latn-UZ','ru-RU','en-US'][LI()];
function h(tag,attrs,...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?'':v)}for(const c of kids.flat(Infinity))if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n}
const num=(v,d=1)=>new Intl.NumberFormat(lang==='uz'||lang==='uzc'?'ru-RU':loc(),{maximumFractionDigits:d}).format(v);
const UNITS={people:['kishi','чел.','people'],days:['kun','дн.','days'],'days/year':['kun/yil','дн./год','days/year'],'mm/year':['mm/yil','мм/год','mm/year'],index:['','',''],'per 1000':['1000 kishiga','на 1000 чел.','per 1,000'],pp:['f.b.','п.п.','pp'],C:['°C','°C','°C'],m2:['m²','м²','m²'],'ug/m3':['µg/m³','мкг/м³','µg/m³'],km:['km','км','km'],UZS:['so‘m','сум','UZS'],'%':['%','%','%'],fraction:['%','%','%'],mm:['mm','мм','mm'],m:['m','м','m']};
function fmt(v,unit){if(v==null)return '—';const x=unit==='fraction'?v*100:v;const d=['people','UZS','m2','m'].includes(unit)?0:unit==='index'?3:Math.abs(x)>=100?0:1;const u=pick(UNITS[unit]||[unit,unit,unit]);return num(x,d)+(u?' '+u:'')}
const BADGE={official:['Rasmiy','Официальные','Official'],allocated:['Rasmiy, taqsimlangan','Офиц., распределено','Official, allocated'],satellite:['Sun’iy yo‘ldosh','Спутник','Satellite'],model:['Model','Модель','Model'],scenario:['Ssenariy','Сценарий','Scenario'],experimental:['Eksperimental','Экспериментально','Experimental']};
const info=(key,label)=>window.OMG?OMG.button(key,label,lang):null;
const badge=k=>h('span',{class:'om-badge om-badge-'+k},pick(BADGE[k]));
// Official district totals (SIAT) split among mahallas: official at district level, an allocation below it.
const ALLOCATED=new Set(['population_2026_conditional']);
function badgeKind(ind){if(ALLOCATED.has(ind.key))return 'allocated';if(ind.group==='future'||ind.evidence==='climate model ensemble')return 'scenario';if(ind.evidence==='official-source district context')return 'official';if(ind.evidence==='satellite-derived')return 'satellite';return 'model'}
const get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u+' '+r.status);return r.json()});
const norm=x=>x.toLocaleLowerCase().replace(/[ʻʼ‘’'`]/g,'');

// Comparison tray shared by both pages (and kept between visits).
const MAX=4;
let tray=(()=>{const fromUrl=(Q.get('ids')||'').split(',').filter(x=>/^\d+$/.test(x));if(fromUrl.length)return [...new Set(fromUrl)].slice(0,MAX);try{return (JSON.parse(localStorage.getItem('om-compare'))||[]).filter(x=>/^\d+$/.test(x)).slice(0,MAX)}catch{return []}})();
function saveTray(){try{localStorage.setItem('om-compare',JSON.stringify(tray))}catch{}}
function toggleTray(id){const i=tray.indexOf(id);if(i>=0)tray.splice(i,1);else if(tray.length<MAX)tray.push(id);else return false;saveTray();return true}

let M,NAMES,BYID,regionTotals;
const distName=c=>M.districts[c][0], regName=c=>M.regions[M.districts[c][1]];

function chrome(){
 document.documentElement.lang=lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;
 for(const b of document.querySelectorAll('.om-lang button'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 window.OMNav&&OMNav.render({lang,t,page:PAGE,mahalla:tray[0]||null,district:DCODE&&PAGE==='district'?DCODE:null});
 document.getElementById('omFoot').replaceChildren(h('p',null,t('Tadqiqot loyihasi. Model va sun’iy yo‘ldosh baholari rasmiy mahalla statistikasining o‘rnini bosmaydi.','Исследовательский проект. Модельные и спутниковые оценки не заменяют официальную статистику махаллей.','Research project. Modelled and satellite-derived estimates do not substitute for official mahalla statistics.'),' ',h('span',null,t('Ma’lumotlar nashri','Выпуск данных','Data release')+' '+M.version.split('·').pop().trim()),' · ',h('a',{href:'/yangiliklar?lang='+lang},t('Yangiliklar','Что нового','What’s new')),' · ',h('a',{href:'/haqida?lang='+lang},t('Loyiha haqida va iqtibos','О проекте и цитирование','About and citation'))));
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
  h('p',{class:'om-fine'},t('Mutlaq soni; foiz — hududdagi barcha mahallalarga nisbatan. Hududni bosing — ro‘yxat shu hududga filtrlanadi.','Абсолютное число; процент — от всех махаллей региона. Нажмите на регион, чтобы отфильтровать список.','Absolute counts; the percentage is of all mahallas in the region. Click a region to filter the list.')));
 const rows=warnRows();
 const regionSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onchange:e=>{region=e.target.value;shownRows=25;renderWarning()}},h('option',{value:''},t('Barcha hududlar','Все регионы','All regions')),Object.entries(M.regions).sort((a,b)=>a[1].localeCompare(b[1],loc())).map(([k,n])=>h('option',{value:k,selected:region===k},n)));
 const minSel=h('select',{'aria-label':t('Signallar soni','Число сигналов','Signal count'),onchange:e=>{minCount=+e.target.value;shownRows=25;renderWarning()}},[1,2,3,4,5].map(n=>h('option',{value:n,selected:minCount===n},t(`${n}+ signal`,`${n}+ сигн.`,`${n}+ signals`))));
 const table=h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},'#'),h('th',{scope:'col'},t('Mahalla','Махалля','Mahalla')),h('th',{scope:'col'},t('Tuman · hudud','Район · регион','District · region')),h('th',{scope:'col'},t('Signallar','Сигналы','Signals')),h('th',{scope:'col'},t('Taqqoslash','Сравнить','Compare')))),
  h('tbody',null,rows.slice(0,shownRows).map((r,j)=>{const id=String(r[0]),on=tray.includes(id);return h('tr',null,h('td',null,j+1),
   h('td',null,h('a',{href:'/mahalla/'+id+'?lang='+lang},r[1])),h('td',null,distName(r[2]),h('small',null,regName(r[2]))),h('td',null,dots(r[3])),
   h('td',null,h('label',{class:'om-check'},h('input',{type:'checkbox',checked:on,disabled:!on&&tray.length>=MAX,onchange:()=>{toggleTray(id);renderWarning()}}),h('span',{class:'om-sr'},t('Taqqoslashga qo‘shish','Добавить к сравнению','Add to comparison')+': '+r[1]))))})));
 const list=h('section',{class:'om-panel',id:'omList'},
  h('div',{class:'om-panel-head'},h('h2',null,t('Eng ko‘p signal to‘plangan mahallalar','Махалли с наибольшим числом сигналов','Mahallas with the most signals')),
   h('p',null,t(`${num(rows.length,0)} ta mahalla · ${sigLabel}`,`${num(rows.length,0)} махаллей · ${sigLabel}`,`${num(rows.length,0)} mahallas · ${sigLabel}`))),
  h('div',{class:'om-filters'},regionSel,sig<0?minSel:null,
   h('a',{class:'om-btn',href:'/xarita?'+new URLSearchParams({lang,layer:sig>=0?'sig_'+M.signals[sig].key:'signals',level:region?'mahalla':'tuman'})},t('Xaritada ko‘rish','Показать на карте','Show on map')),
   h('button',{type:'button',class:'om-btn',onclick:()=>download(`ochiq-mahalla_early-warning${sig>=0?'_'+M.signals[sig].key:''}${region?'_'+region:''}.csv`,
    [['mahalla_id','mahalla','district','region','signal_count',...M.signals.map(s=>s.key)],...rows.map(r=>[r[0],r[1],distName(r[2]),regName(r[2]),bits(r[3]).length,...M.signals.map((s,b)=>r[3]&(1<<b)?1:0)])])},'CSV')),
  h('div',{class:'om-scroll'},table),
  rows.length>shownRows?h('button',{type:'button',class:'om-btn om-more',onclick:()=>{shownRows+=50;renderWarning()}},t(`Yana ko‘rsatish (${num(rows.length-shownRows,0)})`,`Показать ещё (${num(rows.length-shownRows,0)})`,`Show more (${num(rows.length-shownRows,0)})`)):null,
  !rows.length?h('p',{class:'om-fine'},t('Bu filtr bo‘yicha mahalla yo‘q.','Нет махаллей по этому фильтру.','No mahallas match this filter.')):null);
 app.replaceChildren(
  h('section',{class:'om-hero'},h('h1',null,t('Erta ogohlantirish: atrof-muhit bosimining jamlanishi','Раннее предупреждение: концентрация экологических нагрузок','Early warning: co-occurring environmental pressures')),
   h('p',{class:'om-lead'},t('Beshta skrining signali bir vaqtda bir nechta ekologik bosimga duch kelayotgan mahallalarni aniqlaydi. Natija joyida tekshirish uchun ustuvorlik ro‘yxati bo‘lib, xavf ehtimoli yoki rasmiy reyting sifatida talqin qilinmasligi kerak.','Пять сигналов скрининга выявляют махалли, подверженные одновременно нескольким экологическим нагрузкам. Результат представляет собой перечень приоритетов для проверки на месте и не должен интерпретироваться как вероятность риска или официальный рейтинг.','Five screening signals identify mahallas exposed to several environmental pressures simultaneously. The result is a list of priorities for field verification and should not be interpreted as a probability of risk or an official ranking.'))),
  cards,h('p',{class:'om-fine om-howto'},t('Signallarni hisoblash usuli','Методика расчёта сигналов','Method of calculation'),info('signals',t('Skrining signallari','Сигналы скрининга','Screening signals')),' ',h('a',{href:'/metodologiya?lang='+lang+'#signals'},t('Metodologiya →','Методология →','Methodology →'))),h('div',{class:'om-warn-grid'},bars,list));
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
const GROUPS=[['all',['Barchasi','Все','All']],['demo',['Aholi','Население','Population']],['env',['Harorat va o‘simlik','Температура и растительность','Heat & vegetation']],['climate',['Iqlim va suv','Климат и вода','Climate & water']],['hazard',['Xavf omillari','Факторы риска','Hazards']],['district',['Tuman iqtisodiyoti','Экономика района','District economy']],['future',['2035 ssenariylari','Сценарии 2035','2035 scenarios']],['alt',['20 m tanlama','Выборка 20 м','20 m sample']]];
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
  h('p',{class:'om-lead'},t('To‘rttagacha mahallani barcha ko‘rsatkichlar bo‘yicha qiyosiy tahlil qilish. Har bir qatorda eng yuqori va eng past qiymat belgilanadi; oxirgi ustunda respublika medianasi keltirilgan.','Сопоставительный анализ до четырёх махаллей по всем показателям. В каждой строке отмечены наибольшее и наименьшее значения; в последнем столбце приведена медиана по стране.','Comparative analysis of up to four mahallas across all indicators. Each row marks the highest and lowest values; the final column gives the national median.')));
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
   h('th',{scope:'row'},h('span',{class:'om-ind'},pick(ind.label),info(ind.key,pick(ind.label))),h('span',{class:'om-ind-meta'},badge(badgeKind(ind)),' ',ind.period),
    mixed?h('span',{class:'om-warnline'},t('20 m va 100 m tanlamalar — bevosita taqqoslamang','Выборки 20 м и 100 м — не сравнивать напрямую','20 m and 100 m samples — do not compare directly')):null,
    h('details',{class:'om-source'},h('summary',null,t('Manba va cheklovlar','Источник и ограничения','Source & limitations')),h('p',null,pick(ind.caveat)),h('p',null,ind.limitations),h('p',null,ind.archive+' / '+ind.member+' · '+ind.rule))),
   ...C.map((x,j)=>{const v=vals[j],p=x.row[8][i],st=x.row[2][i];
    return h('td',{class:v!=null&&v===hi?'is-hi':v!=null&&v===lo?'is-lo':''},h('strong',null,v==null?'—':fmt(v,ind.unit)),
     v==null?h('small',null,st===2?t('Sifat mezoniga mos emas','Не прошло проверку качества','Not eligible'):t('Ma’lumot yo‘q','Нет данных','No data')):null,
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
  h('p',{class:'om-fine'},t('Belgilar: ▲ eng yuqori, ▼ eng past qiymat; ular baho emas, faqat tartibni bildiradi. Tuman ko‘rsatkichlari bir tumandagi barcha mahallalar uchun bir xil.','Обозначения: ▲ наибольшее, ▼ наименьшее значение; они указывают на порядок, а не на оценку. Районные показатели одинаковы для всех махаллей района.','Symbols: ▲ highest, ▼ lowest value; they indicate rank order, not a normative judgement. District indicators are identical for all mahallas within a district.'))));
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
 add('kids','kg_coverage',t('Maktabgacha ta’lim bilan qamrov','Охват дошкольным образованием','Preschool coverage'),'official');
 add('kids','kg_points',t('Xaritadagi bog‘chalar','Детские сады на карте','Mapped kindergartens'),'experimental');
 add('services','health_access',t('Birlamchi tibbiy yordamgacha piyoda','Пешком до первичной медпомощи','Walking to primary health care'),'model');
 add('services','health_map',t('Tibbiyot xaritasi to‘liqligi','Полнота карты медучреждений','Health facility map completeness'),'experimental');
 add('services','edu_school',t('Maktabga piyoda yo‘l (7–13 yosh)','Пешком до школы (7–13 лет)','Walking to school (age 7–13)'),'model');
 add('district','ogir_district',t('“Og‘ir” toifadagi tumanlar (2026)','Районы категории «тяжёлые» (2026)','Districts classified as “difficult” (2026)'),'official');
 Object.entries(DL).forEach(([k,v])=>{if(v[1].startsWith('d_')&&!(byGroup.tuman||[]).some(x=>x[0]===v[1]))add('tuman',v[1],pick(v[2]),'official')});
 add('warning','signals',t('Beshta skrining signali','Пять сигналов скрининга','Five screening signals'),'experimental');
 const toc=h('nav',{class:'om-toc','aria-label':t('Mundarija','Содержание','Contents')},h('a',{href:'#population'},t('Aholi: manbalar tartibi','Население: порядок источников','Population sources')),groups.filter(([g])=>byGroup[g]).map(([g,lab])=>h('a',{href:'#g-'+g},lab)),h('a',{href:'#sources'},t('Manbalar','Источники','Sources')),h('a',{href:'#limits'},t('Cheklovlar','Ограничения','Limitations')));
 const evid=h('section',{class:'om-panel',id:'evidence'},h('h2',null,t('Ma’lumot turlari (belgilar)','Типы данных (метки)','Evidence types (badges)')),
  h('ul',{class:'om-evid'},['official','allocated','satellite','model','scenario','experimental'].map(k=>h('li',null,badge(k),' ',pick(G.evidence[k])))));
 const sections=groups.filter(([g])=>byGroup[g]).map(([g,lab])=>h('section',{class:'om-panel',id:'g-'+g},h('h2',null,lab),h('div',{class:'om-defs'},byGroup[g].map(([k,l,kind])=>methodEntry(k,l,kind)))));
 const sources=h('section',{class:'om-panel',id:'sources'},h('h2',null,t('Manbalar','Источники','Sources')),
  h('ul',{class:'om-srclist'},SRC_ORDER.map(k=>h('li',null,h('a',{href:G.sources[k][1],target:'_blank',rel:'noopener'},G.sources[k][0])))),
  h('p',{class:'om-fine'},t('Har bir ko‘rsatkich kartasida arxiv fayli va SHA-256 nazorat yig‘indisi ko‘rsatiladi (“Manba va cheklovlar”).','В карточке каждого показателя указаны архив и контрольная сумма SHA-256 («Источник и ограничения»).','Each indicator card lists the source archive and its SHA-256 checksum (“Source & limitations”).')));
 const popRule=h('section',{class:'om-panel',id:'population'},h('h2',null,t('Aholi soni: qaysi manba qachon','Численность населения: какой источник когда','Population: which source, when')),
  h('ol',{class:'om-limits'},
   h('li',null,h('strong',null,t('Rasmiy statistika birinchi. ','Сначала официальная статистика. ','Official statistics first. ')),t('Respublika, viloyat, tuman va shahar aholisi — O‘zbekiston Statistika agentligi (SIAT, 246-to‘plam, doimiy aholi, 1-yanvar holatiga), e’lon qilingan har bir yil uchun: hozircha 2010–2026.','Население страны, регионов, районов и городов — Агентство статистики Узбекистана (SIAT, набор 246, постоянное население на 1 января) за каждый опубликованный год: сейчас 2010–2026.','Population of the country, regions, districts and cities comes from the Statistics Agency of Uzbekistan (SIAT dataset 246, permanent population on 1 January) for every published year, currently 2010–2026.')),
   h('li',null,h('strong',null,t('Keyin xalqaro prognoz. ','Затем международный прогноз. ','Then an international projection. ')),t('2027–2035: respublika jami 2026-yilgi rasmiy ko‘rsatkichdan BMTning “World Population Prospects 2024” (o‘rta variant) o‘sish sur’ati bo‘yicha davom ettiriladi. Tumanlar 2023–2026-yillardagi rasmiy ulush tendensiyasini davom ettiradi va respublika jamiga moslashtiriladi; viloyatlar — tumanlar yig‘indisi.','2027–2035: итог по стране продлевается от официального значения 2026 г. по темпам роста «World Population Prospects 2024» ООН (средний вариант). Районы продолжают официальную тенденцию своей доли за 2023–2026 гг. и согласуются с итогом страны; регионы — сумма районов.','2027–2035: the national total is carried forward from the official 2026 figure along the growth path of the UN World Population Prospects 2024 (medium variant). Districts continue their official 2023–2026 share trend and are scaled to the national total; regions are the sum of their districts.')),
   h('li',null,h('strong',null,t('Mahallalar. ','Махалли. ','Mahallas. ')),t('Statistika agentligi mahalla bo‘yicha aholini e’lon qilmaydi. Shuning uchun har bir tumanning rasmiy (yoki prognoz) jami mahallalarga xaritadagi aholi joylashuvi bo‘yicha taqsimlanadi; mahallalar yig‘indisi doim tuman jamiga teng. GHSL sun’iy yo‘ldosh bahosi alohida, belgilangan holda ko‘rsatiladi.','Агентство статистики не публикует население по махаллям. Поэтому официальный (или прогнозный) итог каждого района распределяется по махаллям по картированному расселению; сумма махаллей всегда равна итогу района. Спутниковая оценка GHSL показывается отдельно, с пометкой.','The Statistics Agency does not publish population by mahalla, so each district’s official (or projected) total is allocated to its mahallas by mapped settlement; mahallas always add up to the district total. The GHSL satellite estimate is shown separately and labelled.')),
   h('li',null,h('strong',null,t('Bolalar (3–5 yosh). ','Дети (3–5 лет). ','Children aged 3–5. ')),t('Tumanning rasmiy soni (SIAT, 2838-to‘plam) xuddi shu usulda taqsimlanadi. Taqqoslash uchun WorldPop va GHSL asosidagi taqsimotlar ham hisoblanadi; ular orasidagi oraliq noaniqlik ko‘rsatkichi sifatida keltiriladi. Usulni butun tuman uchun hisoblab bo‘lmagan joyda vazni yo‘q mahallalarga rasmiy jami bo‘yicha ulushi beriladi.','Официальное число по району (SIAT, набор 2838) распределяется тем же способом. Для сравнения рассчитываются распределения по WorldPop и GHSL; разброс между ними показан как мера неопределённости. Если метод нельзя было рассчитать для всего района, махаллям без веса присваивается их доля по официальному итогу.','The district’s official count (SIAT dataset 2838) is allocated the same way. For comparison, allocations based on WorldPop and GHSL are also computed; the range between them is shown as a measure of uncertainty. Where a method could not be computed for a whole district, it is completed by giving mahallas without a weight their official-total share.'))),
  h('p',{class:'om-fine'},t('Fayllar: ','Файлы: ','Files: '),h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/blob/main/population.py',target:'_blank',rel:'noopener'},'population.py'),', ',h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/tree/main/research/projections',target:'_blank',rel:'noopener'},'research/projections')));
 const limits=h('section',{class:'om-panel',id:'limits'},h('h2',null,t('Asosiy cheklovlar','Главные ограничения','Key limitations')),
  h('ul',{class:'om-limits'},[
   mcText(),
   t('Chegara tekshiruvi: 660 juft poligon kamida 5% ga ustma-ust tushadi (993 mahalla, ~10%); 172 juftda bir poligon ikkinchisining deyarli to‘liq ichida. Bunday joylarda aholi va boshqa yig‘indilar ikki marta hisoblanadi. Tegishli pasportlarda ogohlantirish bor; tuzatish tadqiqot bosqichida qilinadi.','Проверка границ: 660 пар полигонов перекрываются не менее чем на 5% (993 махалли, ~10%); в 172 парах один полигон почти целиком внутри другого. Там население и другие суммы учитываются дважды. В паспортах есть предупреждение; исправление — на этапе исследования.','Boundary check: 660 pairs of polygons overlap by 5% or more (993 mahallas, ~10%); in 172 pairs one polygon lies almost entirely inside the other. There, population and other totals are counted twice. Affected passports carry a warning; the fix belongs in the research pipeline.'),
   t('Mahalla bo‘yicha rasmiy aholi soni e’lon qilinmaydi: mahalla ko‘rsatkichlari rasmiy tuman jamining taqsimotidir, alohida hisob emas.','Официальная численность по махаллям не публикуется: показатели махаллей — распределение официального итога района, а не отдельный учёт.','Official population is not published at mahalla level: mahalla figures distribute the official district total and are not a separate count.'),
   t('Ikki aholi modeli tumanlar bo‘yicha rasmiy jamidan farq qiladi: GHSL tumanlarning 70% ida ±25% ichida (Toshkentning yangi ko‘p qavatli janubiy tumanlarida 3–5 baravar ko‘p), WorldPop esa atigi 30% ida. Shuning uchun yillik qator va bog‘cha bahosi rasmiy tuman jamiga bog‘langan.','Обе модели населения расходятся с официальными итогами районов: GHSL в пределах ±25% в 70% районов (в новых многоэтажных южных районах Ташкента завышение в 3–5 раз), WorldPop — лишь в 30%. Поэтому годовой ряд и оценка по детсадам привязаны к официальным итогам районов.','Both population models diverge from official district totals: GHSL is within ±25% in 70% of districts (3–5 times too high in Tashkent’s new high-rise southern districts), WorldPop in only 30%. The annual series and the kindergarten estimate are therefore anchored to official district totals.'),
   t('Tuman ko‘rsatkichlari (ishsizlik, ish haqi va h.k.) tumandagi barcha mahallalarga bir xil beriladi.','Районные показатели (безработица, зарплата и т.д.) одинаковы для всех махаллей района.','District indicators (unemployment, wages, etc.) are the same for every mahalla in the district.'),
   t('Iqlim ma’lumotlari yirik kataklarda (5–50 km) — mahalla ichidagi farqni ko‘rsatmaydi.','Климатические данные — на крупной сетке (5–50 км), внутримахаллинские различия не видны.','Climate data are on coarse grids (5–50 km) and cannot show differences within a mahalla.'),
   t('Xizmatlarga piyoda yetish faqat muassasalar xaritasi tekshirilgan joyda ko‘rsatiladi. Maktablar: Giga ro‘yxati (10 438), bolalarning kamida 80% i uchun marshrut topilgan 8 492 mahalla. Birlamchi tibbiy yordam: faqat xaritada rasmiy ambulator muassasalarning kamida 80% i bo‘lgan tumanlarda. Bog‘cha, shifoxona va jamoat transporti bekatlari bo‘yicha masofa ko‘rsatilmaydi: xarita to‘liq emas yoki uni tekshirish uchun rasmiy hisob yo‘q. Yo‘l ma’lumotlarini avval tekshirish kerak bo‘lgan hududlar: Qashqadaryo, Jizzax, Sirdaryo.','Пешая доступность показывается только там, где карта учреждений проверена. Школы: список Giga (10 438), 8 492 махалли, где маршрут найден не менее чем для 80% детей. Первичная медпомощь: только в районах, где на карте не менее 80% официальных амбулаторных учреждений. Расстояния до детских садов, больниц и остановок не показываются: карта неполна или нет официального учёта для её проверки. Регионы, где дорожные данные нужно проверить в первую очередь: Кашкадарья, Джизак, Сырдарья.','Walking access is shown only where the facility map has been checked. Schools: the Giga list (10,438), in the 8,492 mahallas where at least 80% of children could be routed. Primary health care: only in districts whose map holds at least 80% of the official outpatient facilities. Distances to kindergartens, hospitals and public-transport stops are not shown: the map is incomplete or there is no official count to check it against. Regions where road data need review first: Qashqadaryo, Jizzax, Sirdaryo.'),
   t('Tibbiy yordamgacha masofa: OpenStreetMap’da 1 469 ta birlamchi tibbiy yordam nuqtasi bor, Statistika agentligi esa 8 912 ta ambulator muassasani hisoblaydi (2024). Tumanlar medianasida rasmiy muassasalarning ~6% i xaritada, faqat 4 ta tumanda 80% dan ko‘p. Shuning uchun tibbiy yordamgacha masofa faqat shu tumanlarda ko‘rsatiladi; shifoxonalar bo‘yicha natija ko‘rsatilmaydi.','Расстояние до медпомощи: в OpenStreetMap 1 469 точек первичной помощи, а Агентство статистики учитывает 8 912 амбулаторных учреждений (2024). В медианном районе на карте ~6% официальных учреждений, лишь в 4 районах — больше 80%. Поэтому расстояние до медпомощи показывается только там; по больницам результат не показывается.','Distance to health care: OpenStreetMap has 1,469 primary-care points, while the Statistics Agency counts 8,912 outpatient facilities (2024). The median district has about 6% of its official facilities on the map and only 4 districts exceed 80%, so distance to health care is shown only there; hospital results are not shown.'),
   t('Muassasalar ro‘yxati (OpenStreetMap) to‘liq emas; xizmatlarga yetib borish eksperimental.','Перечень учреждений (OpenStreetMap) неполный; доступность услуг — экспериментальная.','Facility lists (OpenStreetMap) are incomplete; service access is experimental.'),
   t('Signallar — tekshirish uchun ro‘yxat, xavf ehtimoli yoki reyting emas.','Сигналы — список для проверки, а не вероятность риска или рейтинг.','Signals are a shortlist to check, not a risk probability or ranking.')].map(x=>h('li',null,x))),
  h('p',{class:'om-fine'},t('Yangilanishlar: har bir ma’lumot yangilanishi avtomatik nazorat tekshiruvidan va qo‘lda ko‘rib chiqishdan o‘tadi.','Обновления: каждое обновление данных проходит автоматизированную проверку и экспертный просмотр.','Updates: each data refresh is subject to automated validation checks and manual review.'),' ',h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/blob/main/PIPELINE.md',target:'_blank',rel:'noopener'},'PIPELINE.md')));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Metodologiya va ko‘rsatkichlar','Методология и показатели','Methodology and indicators')),
  h('p',{class:'om-lead'},t('Har bir ko‘rsatkichning ta’rifi, hisoblash usuli, qo‘llanish sohasi, xalqaro standartlarga muvofiqligi va ma’lumot manbasi.','Определение каждого показателя, метод расчёта, область применения, соответствие международным стандартам и источник данных.','For each indicator: definition, method of calculation, intended use, correspondence with international standards, and data source.'))),
  toc,evid,popRule,...sections,sources,limits);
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
  stat('73,5%',t('qamrov, 3–7 yosh (2026, 9 oy)','охват 3–7 лет (9 мес. 2026)','coverage, ages 3–7 (9 months 2026)'),t('2026-yil maqsadi — 78%','цель на 2026 г. — 78%','2026 target: 78%')),
  stat('68 / 208',t('tuman va shahar o‘rtachadan past','районов и городов ниже среднего','districts and cities below average'),null),
  stat('37 091',t('maktabgacha tashkilot','дошкольных организаций','preschool organisations'),t('7 225 davlat · 29 866 nodavlat','7 225 гос. · 29 866 негос.','7,225 state · 29,866 non-state')));
 const gauge=h('div',{class:'om-gauge',role:'img','aria-label':'73,5% / 78%'},h('span',{class:'om-gauge-fill',style:'width:73.5%'}),h('span',{class:'om-gauge-target',style:'left:78%'},h('small',null,t('maqsad 78%','цель 78%','target 78%'))));
 const low=[['Ko‘kdala tumani',43.8],['Namangan',47.1],['Urgut tumani',48.2],[t('Respublika','Страна','Uzbekistan'),73.5]];
 const lowBars=h('ol',{class:'om-bars om-bars-static'},low.map(([n,v])=>h('li',null,h('div',{class:'om-barrow'},h('span',{class:'om-bar-label'},n),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill'+(v>70?' is-nat':''),style:`width:${v}%`})),h('span',{class:'om-bar-value'},String(v).replace('.',lang==='en'?'.':',')+'%')))));
 const over=h('div',{class:'om-over'},h('div',{class:'om-over-bar'},h('span',{class:'om-over-cap',style:`width:${100*90/317}%`},'90'),h('span',{class:'om-over-extra'},'+227')),
  h('p',null,t('Andijon tumanidagi 26-son bog‘cha: 90 o‘ringa 317 bola — sig‘imdan 3,5 baravar ko‘p.','Детский сад №26 Андижанского района: 317 детей на 90 мест — в 3,5 раза больше вместимости.','Kindergarten No. 26, Andijan district: 317 children in 90 places — 3.5 times its capacity.')));
 const national=h('section',{class:'om-panel'},h('div',{class:'om-panel-head'},h('h2',null,t('Mamlakat bo‘yicha holat','Ситуация по стране','The national picture'),info('kg_coverage',t('Qamrov','Охват','Coverage'))),h('p',null,src)),
  stats,h('div',{class:'om-kids-grid'},h('div',null,h('h3',null,t('Qamrov va maqsad','Охват и цель','Coverage vs target')),gauge,h('h3',null,t('Qamrovi eng past hududlar','Самый низкий охват','Lowest coverage')),lowBars),
   h('div',null,h('h3',null,t('Ortiqcha to‘lish: bitta misol','Перегрузка: один пример','Overcrowding: one example')),over,
    h('p',{class:'om-fine'},t('Hisob palatasi: yangi o‘rinlarni rejalashda navbatdagi bolalar soni hisobga olinmagan.','Счётная палата: при планировании новых мест очередь не учитывалась.','Accounts Chamber: queues were not considered when new places were planned.')))));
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
   k[4]?h('p',{class:'om-warnline'},t('Diqqat: bu poligon aholisi juda katta (25 000+) — chegara xatosi bo‘lishi mumkin, baho ishonchsiz.','Внимание: население полигона очень большое (25 000+) — вероятна ошибка границ, оценка ненадёжна.','Warning: this polygon’s population is very large (25,000+) — likely a boundary error; the estimate is unreliable.')):null,
   h('div',{class:'om-stats om-stats-sm'},stat('≈'+num(k[0]??0,0),t('3–5 yoshli bola','детей 3–5 лет','children aged 3–5'),[badge('model'),k[5]!=null?h('span',{class:'om-range'},' · ',t(`${k[7]} usul bo‘yicha oraliq: ${num(k[5],0)}–${num(k[6],0)}`,`разброс по ${k[7]} методам: ${num(k[5],0)}–${num(k[6],0)}`,`range across ${k[7]} methods: ${num(k[5],0)}–${num(k[6],0)}`)):null])),
   h('h4',null,t('OpenStreetMap’dagi eng yaqin bog‘chalar — xaritada bog‘chalarning ~6% i bor, yaqinroqlari bo‘lishi mumkin','Ближайшие детские сады в OpenStreetMap — на карте ~6% садов, ближе могут быть другие','Nearest kindergartens on OpenStreetMap — the map holds ~6% of kindergartens; closer ones may exist'),info('kg_points',t('Xaritadagi bog‘chalar','Сады на карте','Mapped kindergartens'))),
   h('ul',{class:'om-near'},near.map(([d,p])=>h('li',null,h('span',null,p[3]||p[5]||t('Nomsiz','Без названия','Unnamed')),h('b',null,num(d,1)+' km')))),
   h('div',{class:'om-filters'},h('a',{class:'om-btn om-btn-primary',href:'/xarita?lang='+lang+'&layer=kg_children&m='+r[0]},t('Xaritada ko‘rish','Показать на карте','Show on map')),h('a',{class:'om-btn',href:'/mahalla/'+r[0]+'?lang='+lang},t('Pasport','Паспорт','Passport'))))}
 const search=h('div',{class:'om-search'},h('input',{type:'search',id:'kSearch',autocomplete:'off',placeholder:t('Mahalla nomi…','Название махалли…','Mahalla name…'),'aria-label':t('Mahalla qidirish','Поиск махалли','Search mahalla'),
  oninput:e=>{const q=norm(e.target.value.trim()),res=document.getElementById('kRes');res.replaceChildren();if(q.length<2)return;const hits=NAMES.filter(r=>norm(r[1]).includes(q)).slice(0,8);
   res.replaceChildren(...hits.map(r=>h('button',{type:'button',onclick:()=>{kSel=r[0];renderKids()}},h('strong',null,r[1]),h('span',null,distName(r[2])+' · '+regName(r[2])))))}}),h('div',{class:'om-results',id:'kRes'}));
 const local=h('section',{class:'om-panel',id:'kSel'},h('div',{class:'om-panel-head'},h('h2',null,t('Mahalla darajasidagi talab','Спрос на уровне махалли','Demand at mahalla level'),info('kg_children',t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'))),
   h('p',null,t(`3–5 yoshli bolalar: tumanlar bo‘yicha rasmiy son (SIAT, 2026; jami ${num(K.total,0)}), mahallalarga aholi ulushi bo‘yicha taqsimlangan. Bu talab; taklif (o‘rinlar) mahalla bo‘yicha ochiq emas.`,`Дети 3–5 лет: официальное число по районам (SIAT, 2026; всего ${num(K.total,0)}), распределено по махаллям по доле населения. Это спрос; предложение (места) по махаллям не опубликовано.`,`Children aged 3–5: official district counts (SIAT, 2026; ${num(K.total,0)} in total), allocated to mahallas by population share. This is demand; supply (places) is not published by mahalla.`))),
  h('div',{class:'om-kids-grid'},h('div',null,h('div',{class:'om-filters'},regionSel),h('h3',null,t('Eng ko‘p bolali 15 mahalla','15 махаллей с наибольшим числом детей','15 mahallas with the most children')),topList,h('p',{class:'om-fine'},t(`Aholisi 25 000 dan oshgan ${flagged} ta poligon ro‘yxatga kiritilmagan: bitta mahalla uchun ehtimoldan yiroq.`,`${flagged} полигонов с населением свыше 25 000 исключены: маловероятно для одной махалли.`,`${flagged} polygons above 25,000 residents are left out: implausible for a single mahalla.`))),h('div',null,search,detail)));
 const need=h('section',{class:'om-panel om-need'},h('h2',null,t('Mahalla darajasida ortiqcha to‘lishni o‘lchash uchun zarur ma’lumotlar','Данные, необходимые для оценки перегрузки на уровне махалли','Data required to measure overcrowding at mahalla level')),
  h('ul',null,[t('Har bir bog‘chaning manzili, loyiha sig‘imi va haqiqiy bolalar soni (Maktabgacha va maktab ta’limi vazirligi).','Адрес, проектная вместимость и фактическое число детей каждого сада (Министерство дошкольного и школьного образования).','Each kindergarten’s address, design capacity and actual enrolment (Ministry of Preschool and School Education).'),
   t('Navbatdagi bolalar soni mahalla yoki tuman bo‘yicha.','Число детей в очереди по махаллям или районам.','Children in the queue by mahalla or district.'),
   t('Tuman yoki hudud bo‘yicha o‘rinlar soni (SIAT hozircha o‘rinlarni bolalar soniga teng ko‘rsatadi).','Число мест по районам или регионам (SIAT пока показывает места равными числу детей).','Places by district or region (SIAT currently reports places equal to enrolment).')].map(x=>h('li',null,x))),
  h('p',{class:'om-fine'},t('Diqqat: SIAT oxirgi yil uchun hududlar bo‘yicha o‘rinlar sonini bolalar soniga teng ko‘rsatadi, shuning uchun undan to‘lish darajasini hisoblab bo‘lmaydi.','Внимание: SIAT за последний год показывает число мест равным числу детей во всех регионах, поэтому загрузку по нему рассчитать нельзя.','Note: for the latest year SIAT reports places equal to enrolment in every region, so utilisation cannot be computed from it.')));
 // Official regional coverage (SIAT 767), 2025, against the 78% target; national trend since 2012.
 const regs=Object.entries(K.regions).map(([k,d])=>[k,d.coverage[d.coverage.length-1]]).sort((a,b)=>a[1]-b[1]);
 const natNow=K.national[K.national.length-1];
 const regBars=h('ol',{class:'om-bars om-bars-static om-cov'},regs.map(([k,v])=>h('li',null,h('button',{type:'button',class:'om-barrow',onclick:()=>{kRegion=k;renderKids();document.getElementById('kSel').scrollIntoView({behavior:'smooth',block:'start'})}},
  h('span',{class:'om-bar-label'},M.regions[k]),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill'+(v<natNow?' is-low':' is-nat'),style:`width:${v}%`}),h('span',{class:'om-bar-target',style:'left:78%'})),h('span',{class:'om-bar-value'},num(v,1)+'%')))));
 const yrs=K.years,nat=K.national,W2=320,H2=90,px=j=>8+(W2-16)*j/(yrs.length-1),py=v=>H2-14-(H2-28)*v/100;
 const trend=h('figure',{class:'om-trend'},(()=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox',`0 0 ${W2} ${H2}`);s.setAttribute('role','img');s.setAttribute('aria-label',`${yrs[0]}: ${nat[0]}% → ${yrs.at(-1)}: ${natNow}%`);
   s.innerHTML=`<line x1="8" x2="${W2-8}" y1="${py(78)}" y2="${py(78)}" stroke="#c24e14" stroke-dasharray="4 3"/><polyline fill="none" stroke="#0F5A4A" stroke-width="2.5" points="${nat.map((v,j)=>v==null?'':px(j)+','+py(v)).join(' ')}"/><circle cx="${px(yrs.length-1)}" cy="${py(natNow)}" r="4" fill="#0F5A4A"/><text x="8" y="${H2-2}" font-size="10" fill="#55665F">${yrs[0]}: ${num(nat[0],1)}%</text><text x="${W2-8}" y="${H2-2}" font-size="10" fill="#55665F" text-anchor="end">${yrs.at(-1)}: ${num(natNow,1)}%</text>`;return s})(),
  h('figcaption',null,t('Respublika qamrovi, 2012–2025 (SIAT). Uzuq chiziq — 78% maqsad.','Охват по стране, 2012–2025 (SIAT). Пунктир — цель 78%.','National coverage, 2012–2025 (SIAT). Dashed line: 78% target.')));
 const regional=h('section',{class:'om-panel'},h('div',{class:'om-panel-head'},h('h2',null,t('Hududlar bo‘yicha qamrov, 2025','Охват по регионам, 2025','Coverage by region, 2025'),info('kg_coverage',t('Qamrov','Охват','Coverage'))),
   h('p',null,h('a',{href:'https://siat.stat.uz/',target:'_blank',rel:'noopener'},t('SIAT, Statistika agentligi (767-to‘plam)','SIAT, Агентство статистики (набор 767)','SIAT, Statistics Committee (dataset 767)')),' · ',t('3–7 yoshli bolalar ulushi, %','доля детей 3–7 лет, %','share of children aged 3–7, %'))),
  h('div',{class:'om-kids-grid'},h('div',null,regBars,h('p',{class:'om-fine'},t('Qizil chiziq — 2026 maqsadi (78%). Hududni bosing — mahallalar ro‘yxati shu hududga filtrlanadi.','Красная черта — цель 2026 г. (78%). Нажмите на регион, чтобы отфильтровать список махаллей.','The red mark is the 2026 target (78%). Click a region to filter the mahalla list.'))),
   h('div',null,trend,h('p',{class:'om-fine'},t('SIAT 2025-yil uchun barcha hududlarda o‘rinlar sonini bolalar soniga teng ko‘rsatadi, shuning uchun rasmiy ma’lumotdan to‘lish darajasini hisoblab bo‘lmaydi.','SIAT за 2025 г. показывает число мест равным числу детей во всех регионах, поэтому загрузку по официальным данным рассчитать нельзя.','For 2025 SIAT reports places equal to enrolment in every region, so utilisation cannot be computed from official data.')))));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Maktabgacha ta’lim: o‘rinlar yetishmovchiligi','Дошкольное образование: дефицит мест','Pre-school education: the capacity gap')),
  h('p',{class:'om-lead'},t('Navbatdagi bolalar soni, qamrov darajasining hududiy farqlari va mahalla darajasidagi talab. Rasmiy ko‘rsatkichlar manbasi bilan keltirilgan; mahalla darajasidagi qiymatlar model bahosidir.','Численность детей в очереди, региональные различия в уровне охвата и спрос на уровне махалли. Официальные показатели приводятся с источниками; значения по махаллям являются модельными оценками.','The number of children awaiting places, regional differences in enrolment coverage and demand at mahalla level. Official figures are cited with sources; mahalla-level values are model estimates.'))),
  national,regional,local,need);
}


// ================= home =================
const ICON={tuman:'<path d="M4 20V10l5-4 5 4v10M14 20V6l6-2v16M3 20h18M7 13h4M7 16h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14"/>',passport:'<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 17h8"/>',kids:'<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><path d="M4 20v-4a4 4 0 0 1 8 0v4 M12 20v-4a4 4 0 0 1 8 0v4"/>',
 warn:'<path d="M12 3l10 18H2z M12 10v5 M12 18v.5"/>',compare:'<path d="M4 20V10 M10 20V4 M16 20v-8 M22 20H2"/>',method:'<path d="M5 4h11l3 3v13H5z M9 10h7 M9 14h7 M9 18h4"/>'};
const icon=k=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=ICON[k];return s};
// Home-page notice on the vintage of mahalla boundaries (numbers from mahalla_count.json when loaded).
function boundaryNotice(){const y=MC?MC.year:2026,py=MC?MC.prev_year:2025,a=MC?num(MC.series[String(py)],0):'9 452',b=MC?num(MC.national,0):'8 994',n=num(M.mahallas,0);
 return h('details',{class:'om-home-notice',role:'note'},h('summary',null,t(`Xaritada ${n} ta mahalla ${py}-yilgi birlashtirishdan oldingi chegaralarda ko‘rsatilgan; rasmiy soni ${y}-yilda ${b} ta (SIAT).`,`На карте ${n} махаллей в границах до укрупнения ${py} г.; официальное число в ${y} г. — ${b} (SIAT).`,`The map shows ${n} mahallas within their pre-${py} consolidation boundaries; the official count for ${y} is ${b} (SIAT).`),' ',h('span',null,t('Batafsil','Подробнее','Details'))),
  h('p',null,t(`Xaritadagi ${n} ta mahalla chegarasi ${py}-yilda o‘tkazilgan mahallalarni birlashtirishdan oldingi holatni aks ettiradi. Rasmiy ma’lumotlarga ko‘ra, mahallalar soni ${py}-yilda ${a} ta, ${y}-yilda ${b} ta (SIAT). Viloyat Kengashlarining e’lon qilingan qarorlari bo‘yicha birlashtirilgan mahallalar xaritada va pasportlarda qo‘shilgan mahalla nomi bilan belgilangan. Qarori hali kiritilmagan hududlarda mahalla avvalgi nomi va chegarasi bilan ko‘rsatilishi mumkin. Rasmiy son har hafta yangilanadi.`,
   `Границы ${n} махаллей на карте отражают состояние до укрупнения махаллей в ${py} г. По официальным данным, число махаллей составило ${a} в ${py} г. и ${b} в ${y} г. (SIAT). Махалли, объединённые по опубликованным решениям областных Кенгашей, отмечены на карте и в паспортах с указанием махалли-правопреемника. В регионах, решения по которым ещё не внесены, махалля может отображаться под прежним названием и в прежних границах. Официальное число обновляется еженедельно.`,
   `The ${n} mahalla boundaries on the map reflect the situation before the ${py} consolidation of mahallas. According to official statistics, the number of mahallas was ${a} in ${py} and ${b} in ${y} (SIAT). Mahallas merged under published regional council decisions are labelled on the map and in the passports with the mahalla they joined. In regions whose decisions have not yet been incorporated, a mahalla may still appear under its former name and boundary. The official count is refreshed weekly.`)),
  h('a',{href:'/metodologiya?lang='+lang+'#limits'},t('Batafsil: metodologiya va cheklovlar','Подробнее: методология и ограничения','Details: methodology and limitations')))}
// Design principles (shown on the home and About pages; enforced by size checks in smoke.py).
const PRINCIPLES=[
 ['open',['Ochiq kirish','Открытый доступ','Open access'],['Ro‘yxatdan o‘tish yoki tizimga kirish talab etilmaydi; barcha sahifa va yuklab olishlar ochiq.','Регистрация и вход не требуются; все страницы и выгрузки общедоступны.','No login or registration; every page and download is public.']],
 ['fast',['Sekin internetda ham tez','Быстро даже при медленном интернете','Fast on slow connections'],['Ma’lumotlar oldindan siqilgan va keshlanadi; ko‘pchilik sahifalar 350 KB dan kam yuklanadi.','Данные заранее сжаты и кэшируются; большинство страниц загружают менее 350 КБ.','Data are pre-compressed and cached; most pages transfer less than 350 KB.']],
 ['mobile',['Mobil qurilmalar uchun xarita','Карта для мобильных устройств','Mobile-friendly maps'],['Xarita, pasport va tuman profillari telefon ekranida va sensorli boshqaruvda ishlaydi.','Карта, паспорта и профили районов работают на экране телефона и с сенсорным управлением.','The map, passports and district profiles work on phone screens with touch controls.']],
 ['light',['Yengil chegaralar, talab bo‘yicha yuklash','Облегчённые границы, загрузка по запросу','Lightweight boundaries, data on demand'],['Chegaralar ko‘rsatish uchun soddalashtirilgan; batafsil geometriya va ko‘rsatkichlar faqat kerak bo‘lganda yuklanadi.','Границы упрощены для отображения; детальная геометрия и показатели загружаются только при необходимости.','Boundaries are simplified for display; detailed geometry and indicators load only when needed.']],
 ['share',['Ulashiladigan havolalar','Ссылки для обмена','Shareable links'],['Har bir mahalla, tuman, xarita ko‘rinishi va taqqoslash o‘z havolasi va QR-kodiga ega.','У каждой махалли, района, вида карты и сравнения есть собственная ссылка и QR-код.','Every mahalla, district, map view and comparison has its own link and QR code.']],
 ['instant',['Ko‘rsatkichlar darhol','Показатели сразу','Indicators at once'],['Asosiy raqamlar sahifa ochilishi bilan ko‘rinadi; so‘rov yoki shakl to‘ldirish shart emas.','Ключевые показатели видны сразу при открытии страницы; запросы и формы не нужны.','Key figures appear on first view; no queries or forms are needed.']],
 ['transparent',['Shaffof manba va metodologiya','Прозрачные источники и методология','Transparent sources and methods'],['Har bir raqam manbasi, davri va ma’lumot turi bilan; metodologiya va kod ochiq.','Каждая цифра — с источником, периодом и типом данных; методология и код открыты.','Every figure shows its source, period and evidence type; the methodology and code are public.']],
 ['global',['O‘zbekistonda va xorijda ochiq','Доступно в Узбекистане и за рубежом','Accessible in Uzbekistan and abroad'],['Shriftlar saytning o‘zida joylashgan, tashqi xizmatlarga bog‘liqlik minimal; xaritaning fon qatlami yuklanmasa ham chegaralar va ko‘rsatkichlar ishlaydi.','Шрифты размещены на самом сайте, зависимость от внешних сервисов минимальна; границы и показатели работают даже без фоновой подложки карты.','Fonts are self-hosted and third-party dependencies are minimal; boundaries and indicators work even if the background map tiles do not load.']]];
const PICON={open:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',fast:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',mobile:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',light:'<path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z"/>',share:'<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',instant:'<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',transparent:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',global:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'};
function principles(compact){return h('section',{class:'om-principles'+(compact?' is-compact':''),id:'principles'},
 h('h2',null,t('Loyiha tamoyillari','Принципы проекта','Design principles')),
 h('ul',null,PRINCIPLES.map(([k,title,text])=>h('li',null,(()=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=PICON[k];return s})(),h('strong',null,pick(title)),h('span',null,pick(text))))))}
function renderHome(){
 document.title='Ochiq Mahalla — '+t('O‘zbekiston mahallalari ochiq ma’lumotlari','открытые данные махаллей Узбекистана','open data on Uzbekistan’s mahallas');chrome();setUrl({});
 const app=document.getElementById('app');
 const go=id=>{location.href='/mahalla/'+id+'?lang='+lang};
 // 1) Search by name
 const results=h('div',{class:'om-results',role:'listbox'});
 const input=h('input',{type:'search',id:'homeSearch',autocomplete:'off',placeholder:t('Masalan: Navbahor','Например: Навбахор','e.g. Navbahor'),'aria-label':t('Mahalla qidirish','Поиск махалли','Search mahalla'),
  onfocus:()=>ensureNames(),oninput:async e=>{const q=norm(e.target.value.trim());results.replaceChildren();if(q.length<2)return;await ensureNames();if(norm(e.target.value.trim())!==q)return;
   const byName=NAMES.filter(r=>norm(r[1]).includes(q)),byDist=byName.length<8?NAMES.filter(r=>!byName.includes(r)&&norm(distName(r[2])).includes(q)):[];
   const all=byName.concat(byDist);
   const show=n=>{results.replaceChildren(...all.slice(0,n).map(r=>h('button',{type:'button',role:'option',onclick:()=>go(r[0])},h('strong',null,r[1]),h('span',null,distName(r[2])+' · '+regName(r[2])))));
    if(all.length>n)results.append(h('div',{class:'om-results-more'},h('span',null,t(`${n} / ${all.length} ta natija. Hudud bo‘yicha toraytiring yoki`,`Показано ${n} из ${all.length}. Уточните регион или`,`Showing ${n} of ${all.length}. Narrow by region, or`)),' ',
     h('button',{type:'button',class:'om-linkbtn',onclick:()=>show(all.length)},t('barchasini ko‘rsating','покажите все','show all'))));
    if(!all.length)results.append(h('p',{class:'om-fine'},t('Topilmadi','Не найдено','No matches')))};
   show(8)},
  onkeydown:e=>{if(e.key==='Enter'){const b=results.querySelector('button');b&&b.click()}}});
 // 2) Region → district → mahalla
 const byName=(a,b)=>a[1].localeCompare(b[1],loc());
 const opt=(v,l)=>h('option',{value:v},l);
 const mSel=h('select',{'aria-label':t('Mahalla','Махалля','Mahalla'),disabled:true,onchange:e=>{if(e.target.value)go(e.target.value)}},opt('',t('Mahalla…','Махалля…','Mahalla…')));
 const dSel=h('select',{'aria-label':t('Tuman yoki shahar','Район или город','District or city'),disabled:true,onchange:async e=>{const c=e.target.value;mSel.replaceChildren(opt('',t('Mahalla…','Махалля…','Mahalla…')));mSel.disabled=!c;if(!c)return;await ensureNames();
   mSel.append(...NAMES.filter(r=>r[2]===c).map(r=>[r[0],r[1]]).sort(byName).map(([id,n])=>opt(id,n)));mSel.focus()}},opt('',t('Tuman…','Район…','District…')));
 const rSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onfocus:()=>ensureNames(),onchange:e=>{const k=e.target.value;dSel.replaceChildren(opt('',t('Tuman…','Район…','District…')));mSel.replaceChildren(opt('',t('Mahalla…','Махалля…','Mahalla…')));mSel.disabled=true;dSel.disabled=!k;if(!k)return;
   dSel.append(...Object.entries(M.districts).filter(([,d])=>d[1]===k).map(([c,d])=>[c,d[0]]).sort(byName).map(([c,n])=>opt(c,n)));dSel.focus()}},
  opt('',t('Hudud…','Регион…','Region…')),Object.entries(M.regions).sort(byName).map(([k,n])=>opt(k,n)));
 const way=(label,...kids)=>h('div',{class:'om-find-way'},h('strong',null,label),...kids);
 const or=()=>h('span',{class:'om-find-or','aria-hidden':'true'},t('yoki','или','or'));
 const finder=h('div',{class:'om-find'},h('h2',{class:'om-find-h'},t('Mahallani toping','Найдите махаллю','Find a mahalla')),
  h('div',{class:'om-find-ways'},
   way(t('Nomi bo‘yicha qidirish','Поиск по названию','Search by name'),h('div',{class:'om-search om-home-search'},input,results)),or(),
   way(t('Hudud bo‘yicha ko‘rish','Выбор по региону','Browse by region'),h('div',{class:'om-find-cascade'},rSel,dSel,mSel)),or(),
   way(t('Xaritani o‘rganish','Исследовать карту','Explore the map'),h('a',{class:'om-btn om-btn-lime',href:'/xarita?lang='+lang},t('Xaritani ochish →','Открыть карту →','Open the map →')))));
 const br=HERO.breaks,cls=['#1f4d42','#2f6a55','#4c9468','#8fca78','#dff58e'];
 const legend=h('div',{class:'om-hero-legend'},h('span',null,t('Aholi zichligi, kishi/km²','Плотность, чел./км²','People per km²')),
  h('ul',null,cls.map((c,i)=>h('li',null,h('i',{style:'background:'+c}),i===0?'<'+num(br[0],0):i===4?'≥'+num(br[3],0):num(br[i-1],0)+'–'+num(br[i],0)))));
 const hero=h('section',{class:'om-home-hero'},
  h('div',{class:'om-home-copy'},h('p',{class:'om-kicker'},t('Ochiq ma’lumotlar observatoriyasi','Открытая обсерватория данных','Open data observatory')),
   h('h1',null,t('O‘zbekistonning har bir mahallasi haqida ochiq ma’lumot','Открытые данные о каждой махалле Узбекистана','Open data on every mahalla in Uzbekistan')),
   h('p',{class:'om-lead'},t('Mahalla — O‘zbekistondagi qo‘shnichilik jamoasi va fuqarolarning o‘zini o‘zi boshqarishining eng kichik hududiy birligi. Mahallani tanlang va uning pasportini oching: aholi va 2035-yilgacha prognoz, maktab va bog‘chalarga yetib borish, iqlim, atrof-muhit va xavf omillari — tuman, hudud va respublika bilan solishtirilgan holda.','Махалля — соседская община и наименьшая территориальная единица местного самоуправления в Узбекистане. Выберите махаллю и откройте её паспорт: население и прогноз до 2035 г., доступность школ и детских садов, климат, окружающая среда и риски — в сравнении с районом, регионом и страной.','A mahalla is a neighbourhood community, the smallest unit of local self-government in Uzbekistan. Choose a mahalla to open its profile: population and a projection to 2035, access to schools and kindergartens, climate, environment and hazards, each benchmarked against its district, region and the country.'))),
  h('a',{class:'om-home-map',href:'/xarita?lang='+lang+'&layer=wp_density',title:t('Xaritada ochish','Открыть на карте','Open on the map')},
   h('img',{src:'/assets/atlas/hero.svg',alt:t('O‘zbekiston mahallalari aholi zichligi bo‘yicha','Махалли Узбекистана по плотности населения','Uzbekistan’s mahallas by population density'),width:'1000',height:'651'}),legend),
  finder);
 // What a passport contains, with a worked example.
 const SECTIONS=[['Aholi va 2035-yilgacha prognoz','Население и прогноз до 2035 г.','Population and 2035 projection'],['Maktablar: piyoda yetib borish','Школы: пешая доступность','Schools: walking access'],['Bog‘chalar va xizmatlar','Детские сады и услуги','Kindergartens and services'],['Harorat va o‘simlik qoplami','Температура и растительность','Heat and vegetation'],['Iqlim va suv','Климат и вода','Climate and water'],['Xavf omillari','Факторы риска','Hazards'],['Tuman iqtisodiyoti (SIAT)','Экономика района (SIAT)','District economy (SIAT)'],['2035 ssenariylari','Сценарии 2035','2035 scenarios']];
 const passport=h('section',{class:'om-home-passport'},
  h('div',null,h('h2',null,t('Mahalla pasportida nimalar bor','Что содержит паспорт махалли','What a mahalla profile contains')),
   h('p',null,t('Har bir ko‘rsatkich manbasi, davri va ma’lumot turi (rasmiy, sun’iy yo‘ldosh, model yoki ssenariy) bilan beriladi. Pasportni PDF, Excel yoki CSV ko‘rinishida yuklab olish, havola yoki QR-kod orqali ulashish mumkin.','Каждый показатель приводится с источником, периодом и типом данных (официальные, спутниковые, модель или сценарий). Паспорт можно скачать в PDF, Excel или CSV и поделиться им по ссылке или QR-коду.','Every indicator shows its source, period and evidence type (official, satellite, model or scenario). Profiles can be downloaded as PDF, Excel or CSV and shared by link or QR code.')),
   h('div',{class:'om-home-actions'},h('a',{class:'om-btn om-btn-primary',href:'/mahalla/52?lang='+lang},t('Namunani ko‘rish: Yangi Vag‘ashti (Urgut) →','Посмотреть пример: Янги Вагашти (Ургут) →','See an example: Yangi Vag‘ashti (Urgut) →')))),
  h('ul',{class:'om-home-sections'},SECTIONS.map(s=>h('li',null,pick(s)))));
 const stats=h('section',{class:'om-home-stats'},[
  [num(M.mahallas,0),t('mahalla xaritada','махаллей на карте','mahallas mapped')],
  [num(Object.keys(M.districts).length,0),t('tuman va shahar','районов и городов','districts and cities')],
  [num(Object.keys(M.regions).length,0),t('hudud','регионов','regions')],
  [String(SRC_ORDER.length-1),t('ochiq ma’lumot manbasi','открытых источников данных','open data sources')]].map(([n,l])=>h('div',null,h('strong',null,n),h('span',null,l))));
 const card=(k,href,title,desc,links)=>h('div',{class:'om-home-card'},h('span',{class:'om-home-icon'},icon(k)),h('h3',null,href?h('a',{href},title):title),h('p',null,desc),links?h('ul',{class:'om-home-links'},links.map(([u,l])=>h('li',null,h('a',{href:u},l)))):null);
 const L=p=>p+(p.includes('?')?'&':'?')+'lang='+lang;
 const explore=h('section',{class:'om-home-explore'},h('h2',null,t('Boshqa yo‘llar bilan o‘rganing','Другие способы изучения','Other ways to explore')),
  h('div',{class:'om-home-cards'},
   card('map',L('/xarita'),t('Milliy xarita','Национальная карта','National map'),t('Barcha mahallalarni bitta ko‘rsatkich bo‘yicha ranglab ko‘ring va 2015–2035-yillardagi o‘zgarishni kuzating.','Раскрасьте все махалли по одному показателю и проследите изменения за 2015–2035 гг.','Colour every mahalla by one indicator and follow change from 2015 to 2035.')),
   card('tuman',L('/hudud'),t('Hududlar va tumanlar','Регионы и районы','Regions and districts'),t('14 hudud va 205 tuman bo‘yicha rasmiy SIAT statistikasi: 2010-yildan buyon dinamika va reyting.','Официальная статистика SIAT по 14 регионам и 205 районам: динамика с 2010 г. и рейтинги.','Official SIAT statistics for 14 regions and 205 districts, with trends since 2010 and rankings.')),
   card('kids',null,t('Mavzular','Темы','Topics'),t('Mamlakat miqyosidagi tahliliy sahifalar.','Аналитические страницы по всей стране.','Nationwide analytical pages.'),
    [[L('/maktablar'),t('Maktablar','Школы','Schools')],[L('/bogchalar'),t('Bog‘chalar','Детские сады','Kindergartens')],[L('/xarita?health=all'),t('Tibbiyot: xaritada topish','Медучреждения на карте','Find health facilities on the map')],[L('/tibbiyot-xaritasi'),t('Tibbiyot: xaritalash qamrovi','Полнота карты медучреждений','Health facility mapping coverage')],[L('/ogohlantirish'),t('Erta ogohlantirish','Раннее предупреждение','Early warning')],[L('/taqqoslash'),t('Mahallalarni taqqoslash','Сравнение махаллей','Compare mahallas')],[L('/saralash'),t('Dala tekshiruvi uchun saralash','Отбор махаллей для выезда','Shortlist for field visits')],[L('/loyiham'),t('Loyihamni xaritaga tushirish','Мой проект на карте','Map my project')]]),
   card('method',L('/yuklash'),t('Ochiq ma’lumotlar','Открытые данные','Open data'),t('Jadvallarni CSV, Excel va GeoJSON formatida yuklab oling (CC BY 4.0); usul va cheklovlar metodologiyada.','Скачайте таблицы в CSV, Excel и GeoJSON (CC BY 4.0); методы и ограничения — в методологии.','Download tables as CSV, Excel and GeoJSON (CC BY 4.0); methods and limitations are in the methodology.'),
    [[L('/yuklash'),t('Yuklab olish','Скачать','Downloads')],[L('/metodologiya'),t('Metodologiya','Методология','Methodology')],[L('/haqida#cite'),t('Iqtibos keltirish','Как цитировать','How to cite')]])));
 app.replaceChildren(hero,boundaryNotice(),passport,stats,explore,
  h('p',{class:'om-home-scope'},t('Mahalla chegaralari ochiq manbalardan tuzilgan va rasmiy kadastr chegarasi hisoblanmaydi. ','Границы махаллей составлены по открытым источникам и не являются официальными кадастровыми границами. ','Mahalla boundaries are compiled from open sources and are not an official cadastral delineation. '),
   h('a',{href:'/metodologiya?lang='+lang+'#limits'},t('Cheklovlar →','Ограничения →','Limitations →'))));
}
let HERO={breaks:[0,0,0,0]};

// Official mahalla count (SIAT 4620), refreshed weekly by .github/workflows/mahalla-count.yml.
let MC=null;
function mcText(){if(!MC)return t('Xaritada 9 471 ta mahalla poligoni bor; rasmiy soni SIAT 4620 ko‘rsatkichida. Chegaralar rasmiy emas.','На карте 9 471 полигон махаллей; официальное число — показатель SIAT 4620. Границы не официальные.','The map has 9,471 mahalla polygons; the official count is SIAT indicator 4620. Boundaries are not official.');
 const n=num(MC.national,0),y=MC.year,s=num(MC.district_sum,0),gap=MC.national-MC.district_sum,u=MC.updated||'';
 return t(`Xaritada 9 471 ta mahalla poligoni bor; SIAT ${y}-yil uchun ${n} ta mahallani qayd etadi (tumanlar yig‘indisi — ${s}${gap?', farq SIAT ichida':''}). Rasmiy son har hafta tekshiriladi; oxirgi yangilanish: ${u}. Chegaralar rasmiy emas.`,
  `На карте 9 471 полигон махаллей; SIAT за ${y} г. указывает ${n} махаллей (сумма по районам — ${s}${gap?', расхождение внутри SIAT':''}). Официальное число проверяется еженедельно; последнее обновление: ${u}. Границы не официальные.`,
  `The map has 9,471 mahalla polygons; SIAT reports ${n} mahallas for ${y} (districts add up to ${s}${gap?', a gap inside SIAT':''}). The official count is checked weekly; last updated ${u}. Boundaries are not official.`)}
// ================= district profiles (/tuman, /tuman/<code>) =================
// Official SIAT district series (web/atlas/districts.json, built by prepare_districts.py).
let D=null,dKey='population',dRegion='',dQuery='',dOgir=false;
const DCODE=document.body.dataset.district||'';
const DGROUPS=()=>[['people',t('Aholi','Население','Population')],['work',t('Mehnat va biznes','Труд и бизнес','Jobs & business')],['health',t('Sog‘liqni saqlash','Здравоохранение','Health')],['living',t('Turmush va infratuzilma','Быт и инфраструктура','Living & infrastructure')]];
// key: [group, glossary key, label, unit, comparable across areas (a rate)]
const DL={
 population:['people','d_population',['Aholi soni','Население','Population'],['kishi','чел.','people'],0],
 births_rate:['people','d_births',['Tug‘ilish koeffitsiyenti','Рождаемость','Birth rate'],['1000 kishiga','на 1000 чел.','per 1,000'],1],
 net_migration:['people','d_migration',['Sof migratsiya','Чистая миграция','Net migration'],['1000 kishiga','на 1000 чел.','per 1,000'],1],
 age65_share:['people','d_age65',['65+ yoshlilar ulushi','Доля 65+','Share aged 65+'],['%','%','%'],1],
 kids_3_5:['people','d_kids',['3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'],['kishi','чел.','people'],0],
 kids_7_13:['people','d_kids',['7–13 yoshli bolalar','Дети 7–13 лет','Children aged 7–13'],['kishi','чел.','people'],0],
 unemployment:['work','district_unemployment',['Ishsizlik darajasi','Уровень безработицы','Unemployment rate'],['%','%','%'],1],
 employed:['work','d_employed',['Band aholi','Занятые','Employed'],['kishi','чел.','people'],0],
 wage:['work','district_wage',['O‘rtacha oylik ish haqi','Средняя зарплата','Average monthly wage'],['so‘m','сум','UZS'],1],
 enterprises_rate:['work','district_enterprise_density',['Faol korxonalar','Действующие предприятия','Active enterprises'],['1000 kishiga','на 1000 чел.','per 1,000'],1],
 new_firms_rate:['work','d_new_firms',['Yangi korxonalar','Новые предприятия','New enterprises'],['1000 kishiga','на 1000 чел.','per 1,000'],1],
 doctors_rate:['health','d_doctors',['Shifokorlar','Врачи','Physicians'],['10 000 kishiga','на 10 000 чел.','per 10,000'],1],
 beds_rate:['health','d_beds',['Shifoxona o‘rinlari','Больничные койки','Hospital beds'],['10 000 kishiga','на 10 000 чел.','per 10,000'],1],
 outpatient:['health','d_outpatient',['Poliklinikalar','Поликлиники','Outpatient clinics'],['ta','ед.','clinics'],0],
 water_share:['living','district_housing_water',['Suv ta’minotiga ulangan uy-joy','Жильё с водопроводом','Housing with piped water'],['%','%','%'],1],
 retail_pc:['living','d_retail',['Chakana savdo, jon boshiga','Розничная торговля на душу','Retail trade per resident'],['so‘m','сум','UZS'],1],
 services_pc:['living','d_services',['Bozor xizmatlari, jon boshiga','Рыночные услуги на душу','Market services per resident'],['so‘m','сум','UZS'],1],
 housing_rate:['living','d_housing',['Yangi uy-joy','Ввод жилья','New housing'],['m²/kishi','м²/чел.','m²/person'],1],
 school_places:['living','d_school',['Yangi maktab o‘rinlari','Новые места в школах','New school places'],['o‘rin','мест','places'],0],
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
 const readout=h('p',{class:'om-dread'});readout.dataset.def=rate?t(`Hudud: ${dFmt(D.regions[dReg(code)][i][y],i)} · O‘zbekiston: ${dFmt(D.national[i][y],i)}`,`Регион: ${dFmt(D.regions[dReg(code)][i][y],i)} · Узбекистан: ${dFmt(D.national[i][y],i)}`,`Region: ${dFmt(D.regions[dReg(code)][i][y],i)} · Uzbekistan: ${dFmt(D.national[i][y],i)}`):t('Grafik ustiga olib boring — yil bo‘yicha qiymat.','Наведите на график — значение по годам.','Hover the chart for yearly values.');readout.textContent=readout.dataset.def;
 const chTxt=ch==null?null:(ch>0?'+':'')+(diff?num(ch,ind.dec)+(unit[0]==='%'?' '+t('f.b.','п.п.','pp'):''):num(ch,1)+'%')+' '+t(`${D.years[first]}-yildan`,`с ${D.years[first]} г.`,`since ${D.years[first]}`);
 return h('article',{class:'om-dcard'+(ind.review?' is-review':''),id:'i-'+ind.key},
  h('header',null,h('h3',null,pick(label),info(gk,pick(label))),ind.review?h('span',{class:'om-badge om-badge-experimental'},t('Tekshiruvda','На проверке','Under review')):h('span',{class:'om-badge om-badge-official'},pick(BADGE.official))),
  h('p',{class:'om-dval'},h('strong',null,dFmt(v,i,true)),' ',h('span',null,unit[0]==='%'?'':pick(unit)),h('small',null,y>=0?String(D.years[y]):'')),
  chTxt?h('p',{class:'om-dchange'},chTxt):null,
  trend(i,code,readout),readout,
  rk?h('div',{class:'om-drank'},h('p',null,t(`Respublikada ${rk[0]}-o‘rin / ${rk[1]}`,`${rk[0]}-е место из ${rk[1]} по стране`,`Rank ${rk[0]} of ${rk[1]} nationally`),rr?h('span',null,' · '+t(`hududda ${rr[0]} / ${rr[1]}`,`в регионе ${rr[0]} из ${rr[1]}`,`${rr[0]} of ${rr[1]} in region`)):null,
   h('small',null,ind.dir?t(' (1 — eng yaxshi)',' (1 — лучший)',' (1 = best)'):t(' (1 — eng yuqori)',' (1 — наибольший)',' (1 = highest)'))),strip(i,code)):h('p',{class:'om-fine'},t('Tekshiruvdagi ma’lumot reytingga kiritilmaydi.','Данные на проверке не ранжируются.','Data under review are not ranked.')))}
function dCsv(code){const rows=[['indicator','unit','area',...D.years]];const reg=M.regions[dReg(code)];
 D.ind.forEach((ind,i)=>{const u=DL[ind.key][3][2];rows.push([ind.key,u,dName(code),...D.districts[code].s[i]],[ind.key,u,reg,...D.regions[dReg(code)][i]],[ind.key,u,'Uzbekistan',...D.national[i]])});
 download(`ochiq-mahalla_tuman_${code}.csv`,rows)}
function mergedBlock(code,m){if(!MC)return null;const reg=dReg(code),srcs=Object.values(MC.merger_sources||{}).filter(x=>x.region===reg),y=MC.year,py=MC.prev_year,drop=m.official_prev-m.official;
 const head=h('p',null,t(`Rasmiy soni: ${py}-yilda ${m.official_prev}, ${y}-yilda ${m.official}`,`Официально: ${m.official_prev} в ${py} г., ${m.official} в ${y} г.`,`Official count: ${m.official_prev} in ${py}, ${m.official} in ${y}`),
  drop>0?t(` — ${drop} ta mahalla birlashtirilgan.`,` — ${drop} махаллей объединены.`,` — ${drop} mahallas were merged.`):'.',' ',
  Math.abs(m.n-m.official_prev)<=1&&drop>0?t(`Xaritadagi ${m.n} ta poligon birlashtirishdan oldingi ro‘yxatga mos keladi.`,`${m.n} полигонов на карте соответствуют списку до объединения.`,`The map's ${m.n} polygons match the list before the mergers.`):t(`Xaritada ${m.n} ta poligon.`,`На карте ${m.n} полигонов.`,`The map has ${m.n} polygons.`));
 const list=m.merged.length?h('ul',{class:'om-dmah'},m.merged.map(([id,nm,to,key,fz])=>h('li',null,h('a',{href:'/mahalla/'+id+'?lang='+lang},nm),h('small',null,'→ '+to.join(', ')+(fz?' *':''))))):null;
 const src=srcs.length?h('p',{class:'om-fine'},t('Manba: ','Источник: ','Source: '),srcs.map((x,j)=>[j?'; ':'',h('a',{href:x.url,target:'_blank',rel:'noopener'},x.body+', '+x.number+', '+x.date)]),m.merged.some(r=>r[4])?t(' · * nom yozilishi bo‘yicha moslashtirilgan',' · * сопоставлено по написанию',' · * matched by spelling'):''):
  drop>0?h('p',{class:'om-fine'},t('Bu hudud bo‘yicha birlashtirish qarori hali kiritilmagan, shuning uchun qaysi poligonlar eskirganini ko‘rsatib bo‘lmaydi.','Решение об объединении по этому региону ещё не внесено, поэтому устаревшие полигоны не отмечены.','The merger decision for this region has not been added yet, so the outdated polygons are not marked.')):null;
 return h('div',{class:'om-dmerged'},h('h3',{class:'om-h3'},t('Birlashtirilgan mahallalar','Объединённые махалли','Merged mahallas')),head,list,src)}
function renderDistrict(){
 const code=DCODE,app=document.getElementById('app');chrome();
 if(!D.districts[code]){app.replaceChildren(h('p',{class:'om-note'},t('Tuman topilmadi.','Район не найден.','District not found.')));return}
 const name=dName(code),reg=dReg(code),d=D.districts[code],m=d.m,P=dIdx('population'),py=lastYear(P),p15=D.years.indexOf(2015);
 document.title=name+' · '+t('Tuman profili','Профиль района','District profile')+' · Ochiq Mahalla';setUrl({});
 const pop=d.s[P][py],growth=d.s[P][p15]?100*(pop-d.s[P][p15])/d.s[P][p15]:null,K=dIdx('kids_3_5');
 const stats=h('div',{class:'om-stats'},
  h('div',{class:'om-stat'},h('strong',null,num(pop,0)),h('span',null,t(`Aholi, 1-yanvar ${D.years[py]} (rasmiy)`,`Население на 1 января ${D.years[py]} (офиц.)`,`Population, 1 January ${D.years[py]} (official)`)),h('small',null,growth==null?'':(growth>0?'+':'')+num(growth,1)+'% '+t('2015-yildan','с 2015 г.','since 2015'))),
  D.proj&&D.proj.districts[code]?h('div',{class:'om-stat'},h('strong',null,num(D.proj.districts[code][D.proj.years.indexOf(2035)],0)),h('span',null,t('Aholi prognozi, 2035','Прогноз населения, 2035','Population projection, 2035')),h('small',null,t('BMT WPP 2024 asosida','на основе WPP 2024 ООН','based on UN WPP 2024'))):null,
  h('div',{class:'om-stat'},h('strong',null,num(m.n,0)),h('span',null,t('Mahalla (xaritada)','Махалли (на карте)','Mahallas (mapped)')),h('small',null,t(`Rasmiy (SIAT, ${MC?MC.year:''}): ${m.official}`,`Официально (SIAT, ${MC?MC.year:''}): ${m.official}`,`Official (SIAT, ${MC?MC.year:''}): ${m.official}`)),h('small',null,m.ovl?t(`${m.ovl} tasining chegarasi ustma-ust`,`у ${m.ovl} границы перекрываются`,`${m.ovl} with overlapping boundaries`):t('Chegaralar ustma-ust tushmaydi','Границы без перекрытий','No boundary overlaps'))),
  h('div',{class:'om-stat'},h('strong',null,num(d.s[K][lastYear(K)],0)),h('span',null,t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5')),h('small',null,t('bog‘cha yoshidagi, rasmiy','дошкольный возраст, официально','preschool age, official'))),
  m.health&&m.health[1]?h('div',{class:'om-stat'},h('strong',null,num(m.health[2],0)+'%'),h('span',null,t('Tibbiyot xaritasi to‘liqligi','Полнота карты медучреждений','Health facility map completeness'),info('health_map',t('Tibbiyot xaritasi','Карта медучреждений','Health facility map'))),h('small',null,t(`${m.health[0]} / ${m.health[1]} rasmiy ambulator muassasa`,`${m.health[0]} из ${m.health[1]} офиц. амбулаторных учреждений`,`${m.health[0]} of ${m.health[1]} official outpatient facilities`),' · ',h('a',{href:'/tibbiyot-xaritasi?lang='+lang+'&region='+reg},t('bo‘shliqlar','пробелы','gaps')))):null,
  h('div',{class:'om-stat'},h('strong',null,num(m.any,0)),h('span',null,t('Signalli mahallalar','Махалли с сигналами','Mahallas with signals')),h('small',null,t(`${m.multi} tasida 2+ signal`,`в ${m.multi} — 2+ сигнала`,`${m.multi} with 2+ signals`))));
 const sections=DGROUPS().map(([g,lab])=>h('section',{class:'om-panel',id:'g-'+g},h('h2',null,lab),h('div',{class:'om-dgrid'},D.ind.map((ind,i)=>DL[ind.key]&&DL[ind.key][0]===g?dCard(i,code):null))));
 const li=(c,l)=>h('span',null,h('i',{class:c}),l);
 const legend=h('p',{class:'om-dlegend'},li('l-d',t('Tuman','Район','District')),li('l-r',M.regions[reg]),li('l-n',t('O‘zbekiston','Узбекистан','Uzbekistan')),
  li('l-dot',t('Shu tuman','Этот район','This district')),li('l-rdot',t('Hududdagi boshqa tumanlar','Другие районы региона','Other districts in region')),li('l-ndot',t('Qolgan tumanlar','Остальные районы','All other districts')));
 const maxSig=Math.max(1,...m.sig);
 const mah=h('section',{class:'om-panel',id:'mahallas'},h('div',{class:'om-panel-head'},h('h2',null,t('Tumandagi mahallalar','Махалли района','Mahallas in the district')),h('p',null,t(`${m.n} ta mahalla · skrining signallari`,`${m.n} махаллей · сигналы скрининга`,`${m.n} mahallas · screening signals`),info('signals',t('Skrining signallari','Сигналы скрининга','Screening signals')))),
  h('ol',{class:'om-bars om-bars-static om-dsig'},M.signals.map((s,b)=>h('li',null,h('div',{class:'om-barrow'},h('span',{class:'om-bar-label'},pick(s.label)),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${(100*m.sig[b]/maxSig).toFixed(1)}%`})),h('span',{class:'om-bar-value'},num(m.sig[b],0),h('small',null,m.n?num(100*m.sig[b]/m.n,0)+'%':'')))))),
  m.top.length?h('div',null,h('h3',{class:'om-h3'},t('Eng ko‘p signal to‘plangan mahallalar','Махалли с наибольшим числом сигналов','Mahallas with the most signals')),
   h('ul',{class:'om-dmah'},m.top.map(([id,nm,f])=>h('li',null,h('a',{href:'/mahalla/'+id+'?lang='+lang},nm),dots(f))))):h('p',{class:'om-fine'},t('Bu tumanda signal yo‘q.','В этом районе сигналов нет.','No signals in this district.')),
  mergedBlock(code,m),
  m.suspect?h('p',{class:'om-fine'},t(`${m.suspect} ta mahalla poligoni haddan tashqari katta aholini qamraydi — chegara xatosi bo‘lishi mumkin.`,`${m.suspect} полигонов махаллей охватывают неправдоподобно большое население — возможна ошибка границ.`,`${m.suspect} mahalla polygons hold an implausibly large population — likely a boundary error.`)):null);
 const peers=Object.keys(D.districts).filter(c=>dReg(c)===reg),W2=dIdx('wage'),U=dIdx('unemployment'),DR=dIdx('doctors_rate');
 peers.sort((a,b)=>(D.districts[b].s[P][py]||0)-(D.districts[a].s[P][py]||0));
 const peerTable=h('section',{class:'om-panel',id:'peers'},h('div',{class:'om-panel-head'},h('h2',null,t(`${M.regions[reg]}: barcha tumanlar`,`${M.regions[reg]}: все районы`,`${M.regions[reg]}: all districts`)),h('p',null,t('Ustunlar — oxirgi rasmiy yil.','Столбцы — последний официальный год.','Columns show the latest official year.'))),
  h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Tuman','Район','District')),h('th',{scope:'col'},t('Aholi','Население','Population')),h('th',{scope:'col'},pick(DL.wage[2])),h('th',{scope:'col'},pick(DL.unemployment[2])),h('th',{scope:'col'},pick(DL.doctors_rate[2])+', '+pick(DL.doctors_rate[3])))),
   h('tbody',null,peers.map(c=>h('tr',{class:c===code?'is-current':null},h('td',null,c===code?h('strong',null,dName(c)):h('a',{href:'/tuman/'+c+'?lang='+lang},dName(c))),
    h('td',null,num(D.districts[c].s[P][py],0)),h('td',null,dFmt(D.districts[c].s[W2][lastYear(W2)],W2)),h('td',null,dFmt(D.districts[c].s[U][lastYear(U)],U)),h('td',null,dFmt(D.districts[c].s[DR][lastYear(DR)],DR,true))))))));
 const shareBtn=h('button',{type:'button',class:'om-btn',onclick:e=>share(e.currentTarget)},t('Ulashish','Поделиться','Share'));
 const toc=h('nav',{class:'om-toc','aria-label':t('Mundarija','Содержание','Contents')},DGROUPS().map(([g,lab])=>h('a',{href:'#g-'+g},lab)),h('a',{href:'#mahallas'},t('Mahallalar','Махалли','Mahallas')),h('a',{href:'#peers'},t('Hududdagi tumanlar','Районы региона','Districts in region')));
 app.replaceChildren(
  h('section',{class:'om-hero'},h('p',{class:'om-crumbs'},h('a',{href:'/hudud?lang='+lang},t('Hududlar','Регионы','Regions')),' / ',h('a',{href:'/hudud/'+reg+'?lang='+lang},M.regions[reg]),' / ',h('a',{href:'/tuman?lang='+lang+'&region='+reg},t('tumanlar','районы','districts'))),
   h('h1',null,name),m.ogir?h('p',{class:'om-ogir'},h('strong',null,t('“Og‘ir” toifadagi tuman. ','Район категории «тяжёлые». ','Classified as a “difficult” district. ')),t('Tuman Prezidentning 2026-yil 5-fevraldagi PQ-49-son qarori bilan tasdiqlangan 37 ta “og‘ir” tumanlar ro‘yxatiga kiritilgan.','Район включён в перечень 37 «тяжёлых» районов, утверждённый постановлением Президента ПП-49 от 5 февраля 2026 г.','The district is one of the 37 “difficult” districts listed in Presidential Resolution PQ-49 of 5 February 2026.'),' ',info('ogir_district',t('“Og‘ir” toifadagi tumanlar','Районы категории «тяжёлые»','“Difficult” districts')),' ',h('a',{href:'https://lex.uz/uz/docs/-8038302',target:'_blank',rel:'noopener'},'lex.uz')):null,
   h('p',{class:'om-lead'},t('Rasmiy tuman statistikasi (SIAT), 2010–2026: asosiy ko‘rsatkichlar dinamikasi, hudud va respublika bilan qiyosiy holat hamda mahallalar kesimidagi skrining natijalari.','Официальная статистика района (SIAT), 2010–2026: динамика основных показателей, положение относительно региона и страны, результаты скрининга по махаллям.','Official district statistics (SIAT), 2010–2026: trends in key indicators, the district’s position relative to its region and the country, and screening results for its mahallas.')),
   h('div',{class:'om-actions'},h('a',{class:'om-btn om-btn-primary',href:'/xarita?'+new URLSearchParams({lang,layer:'wp',m:m.first||''})},t('Xaritada ochish','Открыть на карте','Open on map')),
    h('a',{class:'om-btn',href:'/download/pdf?'+new URLSearchParams({district:code,lang})},'PDF'),h('button',{type:'button',class:'om-btn',onclick:()=>dCsv(code)},'CSV'),shareBtn)),
  stats,toc,legend,...sections,mah,peerTable,
  h('p',{class:'om-fine'},t(`Manba: ${D.source}. Hisob-kitob: “a+b” tumanlarda yig‘indi yoki og‘irlikli o‘rtacha. Uy-joy va maktab o‘rinlari oxirgi yangilanishda o‘zgargan — tekshiruvda.`,`Источник: ${D.source}. Для районов «a+b» — суммы или взвешенные средние. Ввод жилья и мест в школах изменились в последнем обновлении — на проверке.`,`Source: ${D.source}. For “a+b” districts, sums or weighted means. Housing and school places changed in the latest refresh and are under review.`),' ',h('a',{href:'/metodologiya?lang='+lang+'#g-tuman'},t('Metodologiya','Методология','Methodology'))));
 if(location.hash){const el=document.getElementById(location.hash.slice(1));if(el)setTimeout(()=>el.scrollIntoView({block:'start'}),0)}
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
  h('header',null,h('h3',null,pick(label),info(gk,pick(label))),ind.review?h('span',{class:'om-badge om-badge-experimental'},t('Tekshiruvda','На проверке','Under review')):h('span',{class:'om-badge om-badge-official'},pick(BADGE.official))),
  h('p',{class:'om-dval'},h('strong',null,dFmt(v,i,true)),' ',h('span',null,unit[0]==='%'?'':pick(unit)),h('small',null,y>=0?String(D.years[y]):'')),
  ch==null?null:h('p',{class:'om-dchange'},(ch>0?'+':'')+(diff?num(ch,ind.dec)+(unit[0]==='%'?' '+t('f.b.','п.п.','pp'):''):num(ch,1)+'%')+' '+t(`${D.years[first]}-yildan`,`с ${D.years[first]} г.`,`since ${D.years[first]}`)),
  rLine(s.slice(first<0?0:first),D.years.slice(first<0?0:first),pop?D.proj.regions[key]:null,pop?D.proj.years:null),
  h('p',{class:'om-fine'},rate?t(`O‘zbekiston: ${dFmt(D.national[i][y],i)}`,`Узбекистан: ${dFmt(D.national[i][y],i)}`,`Uzbekistan: ${dFmt(D.national[i][y],i)}`):(pop?t('Binafsha: BMT WPP 2024 asosidagi prognoz, 2027–2035','Фиолетовый: прогноз на основе WPP 2024 ООН, 2027–2035','Purple: projection based on UN WPP 2024, 2027–2035'):null),
   rk?' · '+t(`hududlar orasida ${rk[0]}-o‘rin / ${rk[1]}`,`${rk[0]}-е место из ${rk[1]} регионов`,`rank ${rk[0]} of ${rk[1]} regions`):''))}
function rCsv(key){const rows=[['indicator','unit','area',...D.years]];
 D.ind.forEach((ind,i)=>{const u=DL[ind.key][3][2];rows.push([ind.key,u,M.regions[key],...D.regions[key][i]],[ind.key,u,'Uzbekistan',...D.national[i]])});
 if(D.proj){const P=D.proj,pad=Array(D.years.length).fill('');rows[0].push(...P.years);rows.forEach((r,k)=>{if(k)r.push(...P.years.map(()=>''))});
  rows.push(['population_projection','people (1 January; UN WPP 2024 national path)',M.regions[key],...pad,...P.regions[key]],['population_projection','people (1 January; UN WPP 2024 national path)','Uzbekistan',...pad,...P.national])}
 download(`ochiq-mahalla_hudud_${key}.csv`,rows)}
function renderRegions(){
 const app=document.getElementById('app');chrome();document.title=t('Hududlar','Регионы','Regions')+' · Ochiq Mahalla';
 const P=dIdx('population'),py=lastYear(P),p35=D.proj?D.proj.years.indexOf(2035):-1;
 const keys=rKeys().sort((a,b)=>(D.regions[b][P][py]||0)-(D.regions[a][P][py]||0));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Hududlar','Регионы','Regions')),
   h('div',{class:'om-actions'},h('a',{class:'om-btn',href:'/download/pdf?'+new URLSearchParams({region:'uz',lang})},t('O‘zbekiston profili (PDF)','Профиль Узбекистана (PDF)','Uzbekistan profile (PDF)'))),
   h('p',{class:'om-lead'},t('Qoraqalpog‘iston Respublikasi, 12 viloyat va Toshkent shahri: rasmiy statistika (SIAT), 2035-yilgacha aholi prognozi, tumanlar va mahallalar.','Республика Каракалпакстан, 12 областей и город Ташкент: официальная статистика (SIAT), прогноз населения до 2035 г., районы и махалли.','The Republic of Karakalpakstan, 12 regions and Tashkent city: official statistics (SIAT), population projection to 2035, districts and mahallas.'))),
  h('section',{class:'om-panel'},h('div',{class:'om-scroll'},h('table',{class:'om-table'},
   h('thead',null,h('tr',null,h('th',{scope:'col'},t('Hudud','Регион','Region')),h('th',{scope:'col'},t(`Aholi, 1-yanvar ${D.years[py]}`,`Население на 1.01.${D.years[py]}`,`Population, 1 Jan ${D.years[py]}`)),h('th',{scope:'col'},t('Prognoz, 2035','Прогноз, 2035','Projection, 2035')),h('th',{scope:'col'},t('Tumanlar','Районы','Districts')),h('th',{scope:'col'},t('Mahallalar (rasmiy)','Махалли (офиц.)','Mahallas (official)')))),
   h('tbody',null,keys.map(k=>h('tr',null,h('td',null,h('a',{href:'/hudud/'+k+'?lang='+lang},M.regions[k])),h('td',null,num(D.regions[k][P][py],0)),h('td',null,p35>=0?num(D.proj.regions[k][p35],0):'—'),h('td',null,num(rDistricts(k).length,0)),h('td',null,MC&&MC.regions[k]?num(MC.regions[k][0],0):'—')))),
   h('tfoot',null,h('tr',null,h('th',{scope:'row'},t('O‘zbekiston','Узбекистан','Uzbekistan')),h('td',null,num(D.national[P][py],0)),h('td',null,p35>=0?num(D.proj.national[p35],0):'—'),h('td',null,num(Object.keys(D.districts).length,0)),h('td',null,MC?num(MC.national,0):'—')))))),
  h('p',{class:'om-fine'},t('Aholi: Statistika agentligi, 1-yanvar holatiga; prognoz — BMT WPP 2024 (o‘rta variant) asosida. ','Население: Агентство статистики, на 1 января; прогноз — на основе WPP 2024 ООН (средний вариант). ','Population: Statistics Agency, 1 January; projection based on UN WPP 2024 (medium variant). '),h('a',{href:'/metodologiya?lang='+lang+'#population'},t('Usul →','Метод →','Method →'))));
}
function renderRegion(){
 const key=DCODE,app=document.getElementById('app');chrome();
 if(!D.regions[key]){app.replaceChildren(h('p',{class:'om-note'},t('Hudud topilmadi.','Регион не найден.','Region not found.')));return}
 const name=M.regions[key],P=dIdx('population'),py=lastYear(P),p15=D.years.indexOf(2015),K=dIdx('kids_3_5'),s=D.regions[key];
 document.title=name+' · '+t('Hudud profili','Профиль региона','Region profile')+' · Ochiq Mahalla';setUrl({});
 const dists=rDistricts(key).sort((a,b)=>(D.districts[b].s[P][py]||0)-(D.districts[a].s[P][py]||0));
 const mapped=dists.reduce((a,c)=>a+D.districts[c].m.n,0),ogir=dists.filter(c=>D.districts[c].m.ogir).length,p35=D.proj?D.proj.years.indexOf(2035):-1;
 const pop=s[P][py],growth=s[P][p15]?100*(pop-s[P][p15])/s[P][p15]:null;
 const stats=h('div',{class:'om-stats'},
  h('div',{class:'om-stat'},h('strong',null,num(pop,0)),h('span',null,t(`Aholi, 1-yanvar ${D.years[py]} (rasmiy)`,`Население на 1 января ${D.years[py]} (офиц.)`,`Population, 1 January ${D.years[py]} (official)`)),h('small',null,growth==null?'':(growth>0?'+':'')+num(growth,1)+'% '+t('2015-yildan','с 2015 г.','since 2015'))),
  p35>=0?h('div',{class:'om-stat'},h('strong',null,num(D.proj.regions[key][p35],0)),h('span',null,t('Aholi prognozi, 2035','Прогноз населения, 2035','Population projection, 2035')),h('small',null,t('BMT WPP 2024 asosida','на основе WPP 2024 ООН','based on UN WPP 2024'))):null,
  h('div',{class:'om-stat'},h('strong',null,num(dists.length,0)),h('span',null,t('Tuman va shahar','Районы и города','Districts and cities')),h('small',null,ogir?t(`${ogir} tasi “og‘ir” toifada`,`${ogir} — категории «тяжёлые»`,`${ogir} classified “difficult”`):'')),
  h('div',{class:'om-stat'},h('strong',null,MC&&MC.regions[key]?num(MC.regions[key][0],0):'—'),h('span',null,t(`Mahallalar (rasmiy, ${MC?MC.year:''})`,`Махалли (офиц., ${MC?MC.year:''})`,`Mahallas (official, ${MC?MC.year:''})`)),h('small',null,t(`xaritada ${num(mapped,0)}`,`на карте ${num(mapped,0)}`,`${num(mapped,0)} mapped`))),
  h('div',{class:'om-stat'},h('strong',null,num(s[K][lastYear(K)],0)),h('span',null,t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5')),h('small',null,t('rasmiy','официально','official'))));
 const sections=DGROUPS().map(([g,lab])=>h('section',{class:'om-panel',id:'g-'+g},h('h2',null,lab),h('div',{class:'om-dgrid'},D.ind.map((ind,i)=>DL[ind.key]&&DL[ind.key][0]===g?rCard(i,key):null))));
 const W2=dIdx('wage'),U=dIdx('unemployment');
 const table=h('section',{class:'om-panel',id:'districts'},h('div',{class:'om-panel-head'},h('h2',null,t('Tuman va shaharlar','Районы и города','Districts and cities')),h('p',null,t('Aholi bo‘yicha tartiblangan; ustunlar — oxirgi rasmiy yil.','По численности населения; столбцы — последний официальный год.','Sorted by population; columns show the latest official year.'))),
  h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Tuman','Район','District')),h('th',{scope:'col'},t('Aholi','Население','Population')),h('th',{scope:'col'},t('2035 prognoz','Прогноз 2035','2035 projection')),h('th',{scope:'col'},t('Mahallalar','Махалли','Mahallas')),h('th',{scope:'col'},pick(DL.wage[2])),h('th',{scope:'col'},pick(DL.unemployment[2])))),
   h('tbody',null,dists.map(c=>h('tr',null,h('td',null,h('a',{href:'/tuman/'+c+'?lang='+lang},dName(c)),D.districts[c].m.ogir?h('span',{class:'om-ogir-tag'},t(' “og‘ir”',' «тяжёлый»',' “difficult”')):null),
    h('td',null,num(D.districts[c].s[P][py],0)),h('td',null,p35>=0&&D.proj.districts[c]?num(D.proj.districts[c][p35],0):'—'),h('td',null,num(D.districts[c].m.n,0)),
    h('td',null,dFmt(D.districts[c].s[W2][lastYear(W2)],W2)),h('td',null,dFmt(D.districts[c].s[U][lastYear(U)],U))))))));
 const shareBtn=h('button',{type:'button',class:'om-btn',onclick:e=>share(e.currentTarget)},t('Ulashish','Поделиться','Share'));
 app.replaceChildren(
  h('section',{class:'om-hero'},h('p',{class:'om-crumbs'},h('a',{href:'/hudud?lang='+lang},t('Hududlar','Регионы','Regions')),' / ',name),h('h1',null,name),
   h('p',{class:'om-lead'},t('Rasmiy hudud statistikasi (SIAT), 2010–2026, 2035-yilgacha aholi prognozi, hududdagi barcha tuman va shaharlar.','Официальная статистика региона (SIAT), 2010–2026, прогноз населения до 2035 г., все районы и города региона.','Official regional statistics (SIAT), 2010–2026, a population projection to 2035, and every district and city in the region.')),
   h('div',{class:'om-actions'},h('a',{class:'om-btn om-btn-primary',href:'/xarita?'+new URLSearchParams({lang,layer:'wp',m:dists.length?D.districts[dists[0]].m.first||'':''})},t('Xaritada ochish','Открыть на карте','Open on map')),h('a',{class:'om-btn',href:'/tuman?'+new URLSearchParams({lang,region:key})},t('Tumanlarni solishtirish','Сравнить районы','Compare districts')),h('a',{class:'om-btn',href:'/download/pdf?'+new URLSearchParams({region:key,lang})},'PDF'),h('button',{type:'button',class:'om-btn',onclick:()=>rCsv(key)},'CSV'),shareBtn)),
  stats,h('nav',{class:'om-toc','aria-label':t('Mundarija','Содержание','Contents')},DGROUPS().map(([g,lab])=>h('a',{href:'#g-'+g},lab)),h('a',{href:'#districts'},t('Tumanlar','Районы','Districts'))),
  ...sections,table,
  h('p',{class:'om-fine'},t(`Manba: ${D.source}. Prognoz: ${D.proj?D.proj.source:''}.`,`Источник: ${D.source}. Прогноз: ${D.proj?D.proj.source:''}.`,`Source: ${D.source}. Projection: ${D.proj?D.proj.source:''}.`),' ',h('a',{href:'/metodologiya?lang='+lang+'#population'},t('Usul →','Метод →','Method →'))));
 if(location.hash){const el=document.getElementById(location.hash.slice(1));if(el)setTimeout(()=>el.scrollIntoView({block:'start'}),0)}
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
   h('li',null,h('a',{href:'/download/xlsx?district=all'},t('Barcha mahalla pasportlari (Excel)','Все паспорта махаллей (Excel)','All mahalla passports (Excel)')),' · ',h('a',{href:'/download/csv?district=all'},'CSV'),' — ',t('28 ko‘rsatkich, holat, signallar, aholi 2015–2035, ko‘rsatkichlar lug‘ati bilan.','28 показателей, статусы, сигналы, население 2015–2035, со словарём.','28 indicators with status, signals and population 2015–2035, with an indicator sheet.')),
   h('li',null,h('a',{href:'/download/pdf?'+new URLSearchParams({region:'uz',lang})},t('O‘zbekiston profili (PDF)','Профиль Узбекистана (PDF)','Uzbekistan profile (PDF)')),' · ',h('a',{href:'/hudud?lang='+lang},t('hududlar profillari','профили регионов','region profiles')),' · ',h('a',{href:'/tuman?lang='+lang},t('tuman profillari','профили районов','district profiles'))),
   h('li',null,t('Mahalla chegaralari (GeoJSON): har bir tuman profilida va xaritada yuklab olinadi; manba — ','Границы махаллей (GeoJSON): скачиваются в профиле района и на карте; источник — ','Mahalla boundaries (GeoJSON): download from any district page or the map; source: '),h('a',{href:'https://github.com/pdlpad/SOATO',target:'_blank',rel:'noopener'},'pdlpad/SOATO'),'.'),
   h('li',null,t('Mashina o‘qiydigan katalog: ','Каталог для программ: ','Machine-readable catalogue: '),h('a',{href:'/api/datasets'},h('code',null,'/api/datasets')),t(' (JSON: nom, hajm, SHA-256, havola).',' (JSON: название, размер, SHA-256, ссылка).',' (JSON: name, size, SHA-256, link).'))));
 const lic=h('section',{class:'om-panel'},h('h2',null,t('Litsenziya va iqtibos','Лицензия и цитирование','Licence and citation')),
  h('p',null,t('Ma’lumotlar ','Данные распространяются по лицензии ','Data are released under '),h('a',{href:'https://creativecommons.org/licenses/by/4.0/',target:'_blank',rel:'noopener'},'CC BY 4.0'),t(' litsenziyasi ostida: manbani ko‘rsatgan holda erkin foydalaning. Kod — MIT.','. Используйте свободно с указанием источника. Код — MIT.',': use freely with attribution. Code: MIT.')),
  CAT?h('p',{class:'om-cite'},CAT.citation+' '+SITE+'/yuklash'):null,
  h('p',{class:'om-fine'},t('Har bir fayl sayt bilan bir xil ma’lumotlardan yaratiladi; SHA-256 yig‘indisi faylning o‘zgarmaganini tekshirish uchun. Usul: ','Каждый файл собирается из тех же данных, что и сайт; SHA-256 позволяет проверить неизменность файла. Метод: ','Every file is built from the same data as the site; the SHA-256 lets you verify a file has not changed. Method: '),h('a',{href:'/metodologiya?lang='+lang},t('Metodologiya','Методология','Methodology'))));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Ochiq ma’lumotlar','Открытые данные','Open data')),
   h('p',{class:'om-lead'},t('Saytdagi barcha jadvallar CSV formatida: ro‘yxatdan o‘tmasdan, bepul, CC BY 4.0 litsenziyasi bilan.','Все таблицы сайта в формате CSV: без регистрации, бесплатно, по лицензии CC BY 4.0.','Every table on the site as CSV: no registration, free of charge, under CC BY 4.0.'))),
  CAT?h('div',{class:'om-datasets'},CAT.datasets.map(card)):h('p',{class:'om-note'},t('Katalogni yuklab bo‘lmadi.','Не удалось загрузить каталог.','The catalogue could not be loaded.')),
  extra,lic);
}
// ================= what's new (/yangiliklar) and health facility map gaps (/tibbiyot-xaritasi) =================
let NEWS=null;
const NEWS_KIND={release:['Nashr','Выпуск','Release'],data:['Ma’lumotlar','Данные','Data'],method:['Usul','Метод','Method'],feature:['Imkoniyat','Возможность','Feature']};
function renderNews(){
 const app=document.getElementById('app');chrome();document.title=t('Yangiliklar','Что нового','What’s new')+' · Ochiq Mahalla';setUrl({});
 const fmtDate=d=>new Date(d+'T00:00:00').toLocaleDateString(["uz-Latn-UZ","ru-RU","en-GB"][LI()],{day:'numeric',month:'long',year:'numeric'});
 const items=(NEWS||[]).map(e=>h('li',{class:'om-news-item'},h('p',{class:'om-news-meta'},h('time',{datetime:e.date},fmtDate(e.date)),' · ',h('span',{class:'om-news-kind'},pick(NEWS_KIND[e.kind]||[e.kind,e.kind,e.kind]))),
  h('h2',null,pick(e.title)),h('p',null,pick(e.text)),e.link?h('p',null,h('a',{href:e.link+(e.link.includes('?')?'&':'?')+'lang='+lang},t('Ko‘rish →','Открыть →','Open →'))):null));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Yangiliklar','Что нового','What’s new')),
   h('p',{class:'om-lead'},t('Ma’lumotlar nashrlari, usuldagi o‘zgarishlar va yangi imkoniyatlar. Har bir o‘zgarish GitHub’da ochiq qayd etiladi.','Выпуски данных, изменения методики и новые возможности. Каждое изменение открыто фиксируется на GitHub.','Data releases, changes of method and new features. Every change is recorded openly on GitHub.'),' ',h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/commits/main',target:'_blank',rel:'noopener'},t('O‘zgarishlar tarixi →','История изменений →','Change history →')))),
  NEWS?h('ol',{class:'om-news'},items):h('p',{class:'om-note'},t('Ro‘yxatni yuklab bo‘lmadi.','Не удалось загрузить список.','The list could not be loaded.')));
}
let hmRegion='';
function renderHealthMap(){
 const app=document.getElementById('app');chrome();document.title=t('Tibbiyot muassasalari xaritasi','Карта медучреждений','Health facility map')+' · Ochiq Mahalla';setUrl({region:hmRegion||null});
 const rows=Object.keys(D.districts).map(c=>[c,D.districts[c].m.health]).filter(([,x])=>x&&x[1]).map(([c,x])=>({c,mapped:x[0],off:x[1],pct:x[2],gap:Math.max(0,x[1]-x[0])}));
 const shown=rows.filter(r=>!hmRegion||dReg(r.c)===hmRegion).sort((a,b)=>b.gap-a.gap||a.pct-b.pct);
 // Headline figures follow the region filter, and say which area they describe.
 const scope=hmRegion?rows.filter(r=>dReg(r.c)===hmRegion):rows,scopeName=hmRegion?M.regions[hmRegion]:t('O‘zbekiston','Узбекистан','Uzbekistan');
 const tot=scope.reduce((a,r)=>[a[0]+Math.min(r.mapped,r.off),a[1]+r.off],[0,0]),pass=scope.filter(r=>r.pct>=80).length;
 const regSel=h('select',{'aria-label':t('Hudud','Регион','Region'),onchange:e=>{hmRegion=e.target.value;renderHealthMap()}},h('option',{value:''},t('Barcha hududlar','Все регионы','All regions')),
  Object.keys(M.regions).sort((a,b)=>M.regions[a].localeCompare(M.regions[b])).map(k=>h('option',{value:k,selected:k===hmRegion},M.regions[k])));
 const bar=p=>h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${Math.min(100,p).toFixed(1)}%`}));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Tibbiyot muassasalari xaritasining qamrovi','Полнота карты медучреждений','Health facility mapping coverage')),
   h('p',{class:'om-lead'},t('Har bir tumanda OpenStreetMap’dagi birlamchi tibbiy yordam nuqtalari Statistika agentligining ambulator muassasalar soni bilan solishtiriladi. Eng ko‘p muassasa yetishmayotgan tumanlar birinchi. Xarita to‘ldirilgan sari tibbiy yordamgacha masofa ko‘proq tumanlarda ko‘rsatiladi.','В каждом районе точки первичной медпомощи в OpenStreetMap сопоставляются с числом амбулаторных учреждений по данным Агентства статистики. Сначала районы, где не хватает больше всего учреждений. По мере заполнения карты расстояние до медпомощи будет показано в большем числе районов.','In every district, OpenStreetMap primary-care points are compared with the Statistics Agency’s count of outpatient facilities. Districts missing the most facilities come first. As the map is filled in, distance to health care can be shown in more districts.'))),
  h('h2',{class:'om-scope-h'},scopeName+(hmRegion?'':t(' — butun mamlakat',' — вся страна',' — whole country'))),
  h('div',{class:'om-stats'},h('div',{class:'om-stat'},h('strong',null,num(100*tot[0]/tot[1],0)+'%'),h('span',null,t('rasmiy muassasalar xaritada','официальных учреждений на карте','of official facilities mapped')),h('small',null,`${num(tot[0],0)} / ${num(tot[1],0)}`)),
   h('div',{class:'om-stat'},h('strong',null,num(pass,0)),h('span',null,t('tuman 80% dan yuqori','районов выше 80%','districts above 80%')),h('small',null,t(`${scope.length} tumandan`,`из ${scope.length}`,`of ${scope.length}`))),
   h('div',{class:'om-stat'},h('strong',null,num(tot[1]-tot[0],0)),h('span',null,t('xaritadagi va rasmiy son o‘rtasidagi taxminiy farq','оценочная разница между картой и официальным числом','estimated gap between mapped and official counts')),h('small',null,t('muassasalar ro‘yxati emas: OSM nuqtalari va SIAT ambulator muassasalar soni solishtiriladi','не список учреждений: сравниваются точки OSM и число амбулаторных учреждений SIAT','not a list of facilities: OSM points compared with the SIAT outpatient count')))),
  h('section',{class:'om-panel'},h('div',{class:'om-filters'},regSel,h('a',{class:'om-btn',href:'/download/dataset/health_map_completeness.csv'},'CSV')),
   h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Tuman','Район','District')),h('th',{scope:'col'},t('Xaritada','На карте','Mapped')),h('th',{scope:'col'},t('Rasmiy','Официально','Official')),h('th',{scope:'col'},t('Farq','Разница','Gap')),h('th',{scope:'col'},t('To‘liqlik','Полнота','Completeness')))),
    h('tbody',null,shown.map(r=>h('tr',null,h('td',null,h('a',{href:'/tuman/'+r.c+'?lang='+lang},dName(r.c)),h('small',null,' '+M.regions[dReg(r.c)])),h('td',null,num(r.mapped,0)),h('td',null,num(r.off,0)),h('td',null,h('strong',null,num(r.gap,0))),
     h('td',null,h('span',{class:'om-hm'},bar(r.pct),' '+num(r.pct,0)+'%')))))))),
  h('section',{class:'om-panel'},h('h2',null,t('Xaritani qanday to‘ldirish mumkin','Как дополнить карту','How the map can be filled in')),
   h('ul',{class:'om-limits'},
    h('li',null,t('Poliklinika, QVP, oilaviy shifokor punktlarini OpenStreetMap’ga ','Добавьте поликлиники, СВП и пункты семейного врача в OpenStreetMap с тегом ','Add polyclinics, rural health posts and family-doctor points to OpenStreetMap with the tag '),h('code',null,'amenity=clinic'),t(' (yoki ',' (или ',' (or '),h('code',null,'amenity=doctors'),t(') yorlig‘i bilan qo‘shing: ',') : ','): '),h('a',{href:'https://www.openstreetmap.org/',target:'_blank',rel:'noopener'},'openstreetmap.org'),'.'),
    h('li',null,t('Rasmiy manzillar ro‘yxati (Sog‘liqni saqlash vazirligi) eng ishonchli yo‘l bo‘lardi; ochiq ma’lumot sifatida e’lon qilinsa, sayt uni avtomatik ishlatadi.','Самый надёжный путь — официальный реестр адресов (Минздрав); если он будет опубликован как открытые данные, сайт будет использовать его автоматически.','The most reliable route is an official address register from the Ministry of Health; if it is published as open data, the site will use it.')),
    h('li',null,t('Xarita yangilanganda hisob-kitob qayta ishga tushiriladi va natija shu sahifada aks etadi.','После обновления карты расчёт перезапускается, и результат отражается на этой странице.','When the map is updated the calculation is re-run and this page updates.')))));
}
// ================= schools (/maktablar) =================
let SP=null;
function renderSchools(){
 const app=document.getElementById('app');chrome();document.title=t('Maktablar','Школы','Schools')+' · Ochiq Mahalla';setUrl({});
 if(!SP){app.replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi.','Не удалось загрузить данные.','The data could not be loaded.')));return}
 const N=SP.national,keys=Object.keys(SP.regions).sort((a,b)=>SP.regions[a].w1-SP.regions[b].w1);
 const bar=p=>h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${Math.min(100,p).toFixed(1)}%`}));
 const name=id=>BYID&&BYID.get(id)?BYID.get(id):null;
 const results=h('ul',{class:'om-results'});
 const search=h('input',{type:'search',class:'om-search',placeholder:t('Mahalla nomi…','Название махалли…','Mahalla name…'),'aria-label':t('Mahalla qidirish','Поиск махалли','Search mahallas'),
  oninput:e=>{const q=norm(e.target.value.trim());results.replaceChildren();if(q.length<2)return;
   const hits=NAMES.filter(r=>norm(r[1]).includes(q)).slice(0,8);results.append(...hits.map(r=>h('li',null,h('a',{href:'/mahalla/'+r[0]+'?lang='+lang+'#tab=schools'},r[1],h('small',null,' '+distName(r[2])+' · '+regName(r[2]))))))}});
 app.replaceChildren(
  h('section',{class:'om-hero'},h('h1',null,t('Maktablar: piyoda yetib borish','Школы: пешая доступность','Schools: walking access')),
   h('p',{class:'om-lead'},t('7–13 yoshli bolalarning qancha qismi eng yaqin maktabdan 1 km va 2 km piyoda yo‘l ichida yashaydi; mahalla hududidagi va unga yaqin maktablar. Har bir mahalla pasportida “Maktablar” bo‘limi bor.','Какая доля детей 7–13 лет живёт в пределах 1 км и 2 км пешего пути от ближайшей школы; школы на территории махалли и рядом с ней. В паспорте каждой махалли есть вкладка «Школы».','The share of children aged 7–13 living within a 1 km and 2 km walk of the nearest school, and the schools in and near each mahalla. Every mahalla passport has a Schools tab.'))),
  h('div',{class:'om-stats'},
   h('div',{class:'om-stat'},h('strong',null,num(N.w1,1)+'%'),h('span',null,t('bolalar maktabdan 1 km ichida','детей в пределах 1 км от школы','of children within 1 km of a school')),h('small',null,t(`2 km ichida: ${num(N.w2,1)}%`,`в пределах 2 км: ${num(N.w2,1)}%`,`within 2 km: ${num(N.w2,1)}%`))),
   h('div',{class:'om-stat'},h('strong',null,num(N.mean,0)+' m'),h('span',null,t('maktabgacha o‘rtacha piyoda yo‘l','средний пеший путь до школы','mean walking route to school'))),
   h('div',{class:'om-stat'},h('strong',null,num(N.schools,0)),h('span',null,t('davlat maktabi xaritada','государственных школ на карте','public schools mapped')),h('small',null,'Giga (UNICEF–ITU)')),
   h('div',{class:'om-stat'},h('strong',null,num(N.mahallas-N.mahallas_with,0)),h('span',null,t('mahallada o‘z maktabi yo‘q','махаллей без своей школы','mahallas with no school inside')),h('small',null,t(`${num(N.mahallas,0)} tadan`,`из ${num(N.mahallas,0)}`,`of ${num(N.mahallas,0)}`)))),
  h('section',{class:'om-panel'},h('h2',null,t('Mahallangizni toping','Найдите свою махаллю','Find your mahalla')),search,results,
   h('p',{class:'om-fine'},t('Yoki ','Или ','Or '),h('a',{href:'/xarita?lang='+lang+'&layer=edu_school_1km'},t('xaritada ko‘ring →','посмотрите на карте →','see the map →')))),
  h('section',{class:'om-panel'},h('h2',null,t('Hududlar bo‘yicha','По регионам','By region')),
   h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Hudud','Регион','Region')),h('th',{scope:'col'},t('1 km ichida','В пределах 1 км','Within 1 km')),h('th',{scope:'col'},t('2 km ichida','В пределах 2 км','Within 2 km')),h('th',{scope:'col'},t('O‘rtacha yo‘l','Средний путь','Mean route')),h('th',{scope:'col'},t('Maktablar','Школы','Schools')),h('th',{scope:'col'},t('Maktabsiz mahallalar','Махалли без школы','Mahallas without a school')))),
    h('tbody',null,keys.map(k=>{const r=SP.regions[k];return h('tr',null,h('td',null,h('a',{href:'/hudud/'+k+'?lang='+lang},M.regions[k])),h('td',null,h('span',{class:'om-hm'},bar(r.w1),' '+num(r.w1,1)+'%')),h('td',null,num(r.w2,1)+'%'),h('td',null,num(r.mean,0)+' m'),h('td',null,num(r.schools,0)),h('td',null,num(r.mahallas_without,0)))}))))),
  h('section',{class:'om-panel'},h('h2',null,t('Maktab eng uzoq bo‘lgan mahallalar','Махалли, наиболее удалённые от школ','Mahallas farthest from a school')),
   h('p',{class:'om-fine'},t('2 km ichida yashaydigan bolalar ulushi eng past bo‘lgan 30 ta mahalla (marshrut tekshiruvidan o‘tganlar).','30 махаллей с наименьшей долей детей в пределах 2 км (прошедшие проверку маршрутов).','The 30 mahallas with the lowest share of children within 2 km (among those passing the routing check).')),
   h('div',{class:'om-scroll'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',{scope:'col'},t('Mahalla','Махалля','Mahalla')),h('th',{scope:'col'},t('2 km ichida','В пределах 2 км','Within 2 km')),h('th',{scope:'col'},t('O‘rtacha yo‘l','Средний путь','Mean route')),h('th',{scope:'col'},t('Ichidagi maktablar','Школ внутри','Schools inside')))),
    h('tbody',null,SP.low.slice(0,30).map(([id,w1,w2,mean,ins])=>{const r=name(id);return h('tr',null,h('td',null,h('a',{href:'/mahalla/'+id+'?lang='+lang+'#tab=schools'},r?r[1]:id),r?h('small',null,' '+distName(r[2])+' · '+regName(r[2])):null),h('td',null,num(w2,1)+'%'),h('td',null,num(mean/1000,1)+' km'),h('td',null,String(ins)))}))))),
  h('p',{class:'om-fine'},t('Usul: WorldPop 2026 bolalar soni (100 m), OpenStreetMap piyoda tarmog‘i va Giga maktablari; natija faqat marshrut bolalarning kamida 80% i uchun topilgan 8 492 mahallada ko‘rsatiladi. Xususiy maktablar ro‘yxatda yo‘q. ','Метод: число детей WorldPop 2026 (100 м), пешеходная сеть OpenStreetMap и школы Giga; результат показан для 8 492 махаллей, где маршрут найден не менее чем для 80% детей. Частные школы не включены. ','Method: WorldPop 2026 child counts (100 m), the OpenStreetMap walking network and Giga schools; results are shown for the 8,492 mahallas where at least 80% of children could be routed. Private schools are not included. '),h('a',{href:'/metodologiya?lang='+lang+'#g-services'},t('Metodologiya →','Методология →','Methodology →'))));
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
   h('p',{class:'om-lead'},t(`${Object.keys(D.districts).length} ta tuman va shahar: aholi, mehnat, sog‘liqni saqlash va turmush ko‘rsatkichlari — rasmiy SIAT ma’lumotlari, 2010-yildan. Reyting uchun ko‘rsatkichni tanlang yoki tuman profilini oching.`,`${Object.keys(D.districts).length} районов и городов: население, труд, здравоохранение и быт — официальные данные SIAT с 2010 г. Выберите показатель для ранжирования или откройте профиль района.`,`${Object.keys(D.districts).length} districts and cities: demography, labour market, health and living conditions, based on official SIAT data from 2010. Select an indicator to rank districts, or open a district profile.`))),
  MC?h('p',{class:'om-fine'},t(`Rasmiy mahallalar soni: ${num(MC.national,0)} (SIAT, ${MC.year}; har hafta tekshiriladi, oxirgi yangilanish ${MC.updated}).`,`Официальное число махаллей: ${num(MC.national,0)} (SIAT, ${MC.year}; проверяется еженедельно, обновлено ${MC.updated}).`,`Official number of mahallas: ${num(MC.national,0)} (SIAT, ${MC.year}; checked weekly, last updated ${MC.updated}).`)):null,
  h('section',{class:'om-panel'},h('div',{class:'om-filters'},sel,regSel,search,h('label',{class:'om-check-inline'},h('input',{type:'checkbox',checked:dOgir,onchange:e=>{dOgir=e.target.checked;renderDistricts()}}),t('Faqat “og‘ir” tumanlar (37)','Только «тяжёлые» районы (37)','“Difficult” districts only (37)')),h('button',{type:'button',class:'om-btn',onclick:()=>download(`ochiq-mahalla_tumanlar_${ind.key}_${D.years[y]}.csv`,[['rank','soato','district','region',ind.key],...shown.map(([c,v,r])=>[r,c,dName(c),M.regions[dReg(c)],v])])},'CSV')),
   h('div',{class:'om-panel-head'},h('h2',null,pick(DL[ind.key][2]),info(DL[ind.key][1],pick(DL[ind.key][2]))),h('p',null,`${D.years[y]} · ${pick(DL[ind.key][3])} · `+(ind.dir?t('1 — eng yaxshi','1 — лучший','1 = best'):t('1 — eng yuqori','1 — наибольший','1 = highest')))),
   shown.length?list:h('p',{class:'om-fine'},t('Hech narsa topilmadi.','Ничего не найдено.','Nothing found.'))),
  h('p',{class:'om-fine'},t('Manba: ','Источник: ','Source: ')+D.source+'.'));
}
// ================= about and citation (/haqida) =================
const SITE='https://observatory-production-619cf493.up.railway.app';
function copyBtn(text){return h('button',{type:'button',class:'om-btn om-btn-sm',onclick:async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(text);const o=b.textContent;b.textContent=t('Nusxalandi','Скопировано','Copied');setTimeout(()=>b.textContent=o,1800)}catch{prompt('',text)}}},t('Nusxalash','Копировать','Copy'))}
function contactForm(){
 const topics=[['analysis',t('Maxsus tahlil','Специализированный анализ','Tailored analysis')],['data',t('Ma’lumotlar to‘plami','Выборка данных','Data extract')],['report',t('Hududiy hisobot','Территориальный отчёт','Territorial report')],['partnership',t('Hamkorlik','Сотрудничество','Partnership')],['error',t('Ma’lumotdagi xato','Ошибка в данных','Data error')],['other',t('Boshqa','Другое','Other')]];
 const f=(name,label,attrs,tag='input')=>h('label',{class:'om-field'},h('span',null,label),h(tag,{name,...attrs}));
 const status=h('p',{class:'om-form-status',role:'status'});
 const form=h('form',{class:'om-form',onsubmit:async e=>{e.preventDefault();const fd=Object.fromEntries(new FormData(form));fd.lang=lang;fd.page=location.pathname;
   const btn=form.querySelector('button');btn.disabled=true;status.textContent='…';
   try{const r=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fd)});const j=await r.json();
    if(j.ok){form.reset();status.textContent=t('Rahmat. Xabaringiz qabul qilindi; tez orada javob beramiz.','Спасибо. Ваше сообщение получено; мы ответим в ближайшее время.','Thank you. Your message has been received and we will reply shortly.');status.className='om-form-status ok'}
    else{status.textContent=j.error==='rate'?t('Juda ko‘p xabar yuborildi. Birozdan so‘ng qayta urinib ko‘ring.','Слишком много сообщений. Повторите попытку позже.','Too many messages. Please try again later.'):t('Iltimos, ism, to‘g‘ri e-pochta va xabarni kiriting.','Пожалуйста, укажите имя, корректный e-mail и текст сообщения.','Please provide your name, a valid e-mail address and a message.');status.className='om-form-status err'}}
   catch{status.textContent=t('Xabarni yuborib bo‘lmadi. Iltimos, e-pochta orqali yozing.','Не удалось отправить сообщение. Пожалуйста, напишите по e-mail.','The message could not be sent. Please write by e-mail.');status.className='om-form-status err'}
   btn.disabled=false}},
  h('div',{class:'om-form-grid'},f('name',t('Ism, familiya','Имя и фамилия','Name'),{required:true,maxlength:120,autocomplete:'name'}),f('org',t('Tashkilot','Организация','Organisation'),{maxlength:160,autocomplete:'organization'}),
   f('email',t('E-pochta','E-mail','E-mail'),{type:'email',required:true,maxlength:160,autocomplete:'email'}),
   h('label',{class:'om-field'},h('span',null,t('Mavzu','Тема','Topic')),h('select',{name:'topic'},topics.map(([v,l])=>h('option',{value:v},l))))),
  f('message',t('Xabar','Сообщение','Message'),{required:true,maxlength:5000,rows:5},'textarea'),
  h('input',{name:'website',tabindex:'-1',autocomplete:'off',class:'om-hp','aria-hidden':'true'}),
  h('div',{class:'om-actions'},h('button',{type:'submit',class:'om-btn om-btn-primary'},t('Yuborish','Отправить','Send')),status),
  h('p',{class:'om-fine'},t('Ma’lumotlaringiz faqat murojaatingizga javob berish uchun ishlatiladi va uchinchi shaxslarga berilmaydi.','Ваши данные используются только для ответа на обращение и не передаются третьим лицам.','Your details are used only to respond to your enquiry and are not shared with third parties.')));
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
   h('p',{class:'om-lead'},t('Ochiq Mahalla — O‘zbekiston mahallalari bo‘yicha ochiq ma’lumotlar observatoriyasi. Bu sahifada loyihaning maqsadi, muallifi, iqtibos keltirish tartibi, ma’lumotlar nashri, litsenziyalar va hamkorlik uchun aloqa ma’lumotlari keltirilgan.','Ochiq Mahalla — открытая обсерватория данных по махаллям Узбекистана. На этой странице изложены цели проекта, сведения об авторе, порядок цитирования, выпуски данных, лицензии и контакты для сотрудничества.','Ochiq Mahalla is an open data observatory for Uzbekistan’s mahallas. This page sets out the project’s purpose and authorship, how to cite it, the data release policy, licences and contact details for collaboration.'))),
  h('nav',{class:'om-toc'},[['purpose',t('Maqsad','Цель','Purpose')],['principles',t('Tamoyillar','Принципы','Principles')],['author',t('Muallif va hamkor','Автор и партнёр','Author and partner')],['cite',t('Iqtibos','Цитирование','How to cite')],['releases',t('Nashrlar','Выпуски','Releases')],['licence',t('Litsenziya','Лицензия','Licence')],['contact',t('Aloqa','Контакты','Contact')]].map(([id,l])=>h('a',{href:'#'+id},l))),
  sec('purpose',t('Maqsad va qamrov','Цель и охват','Purpose and scope'),
   p('Mahalla O‘zbekistonda davlat siyosati va ijtimoiy xizmatlarning asosiy hududiy bo‘g‘ini hisoblanadi, biroq mahalla darajasidagi statistik ma’lumotlar cheklangan. Loyiha ochiq manbalardagi ma’lumotlarni yagona, takrorlanuvchan tizimga keltirib, mahalla darajasida dalillarga asoslangan tahlil va rejalashtirish uchun asos yaratishni maqsad qiladi.',
     'Махалля является базовым территориальным звеном государственной политики и социальных услуг в Узбекистане, однако статистика на уровне махалли ограничена. Проект сводит данные открытых источников в единую воспроизводимую систему, чтобы обеспечить основу для доказательного анализа и планирования на уровне махалли.',
     'The mahalla is the basic territorial unit of public policy and social service delivery in Uzbekistan, yet statistics at this level remain scarce. The project integrates open-source data into a single, reproducible framework to support evidence-based analysis and planning at mahalla level.'),
   h('ul',{class:'om-about-list'},
    li('Qamrov: xaritadagi 9 471 ta mahalla, 205 ta tuman va shahar, 14 ta hudud.','Охват: 9 471 махалля на карте, 205 районов и городов, 14 регионов.','Coverage: 9,471 mapped mahallas, 205 districts and cities, 14 regions.'),
    li('Davr: rasmiy tuman statistikasi 2010–2026; sun’iy yo‘ldosh va iqlim ma’lumotlari 2015–2025; ssenariylar 2030–2040.','Период: официальная районная статистика 2010–2026; спутниковые и климатические данные 2015–2025; сценарии 2030–2040.','Period: official district statistics for 2010–2026; satellite and climate data for 2015–2025; scenarios for 2030–2040.'),
    li('Usul: har bir ko‘rsatkich manbasi, davri va ma’lumot turi (rasmiy, sun’iy yo‘ldosh, model, ssenariy, eksperimental) bilan belgilanadi; qayta ishlash kodi ochiq.','Метод: каждый показатель сопровождается источником, периодом и типом данных (официальные, спутниковые, модельные, сценарные, экспериментальные); код обработки открыт.','Method: each indicator is reported with its source, reference period and evidence type (official, satellite, model, scenario or experimental); the processing code is open.'),
    li('Foydalanuvchilar: davlat organlari, xalqaro tashkilotlar, tadqiqotchilar, investorlar va fuqarolik jamiyati.','Пользователи: государственные органы, международные организации, исследователи, инвесторы и гражданское общество.','Intended users: government bodies, international organisations, researchers, investors and civil society.'))),
  principles(false),
  sec('author',t('Muallif va hamkor','Автор и партнёр','Author and partner'),
   p('Loyiha muallifi — Shukurov Sobir, Makroiqtisodiy va hududiy tadqiqotlar instituti (IMRS) bosh mutaxassisi, Toshkent.','Автор проекта — Шукуров Собир, главный специалист Института макроэкономических и региональных исследований (IMRS), Ташкент.','Author: Sobir Shukurov, Senior Specialist, Institute for Macroeconomic and Regional Studies (IMRS), Tashkent, Uzbekistan.'),
   p('Loyiha Makroiqtisodiy va hududiy tadqiqotlar instituti (IMRS) bilan hamkorlikda ishlab chiqilmoqda.','Проект реализуется в партнёрстве с Институтом макроэкономических и региональных исследований (IMRS).','The project is developed in partnership with the Institute for Macroeconomic and Regional Studies (IMRS).')),
  sec('cite',t('Iqtibos keltirish tartibi','Как цитировать','How to cite'),
   p('Ma’lumotlar yoki xaritalardan foydalanilganda quyidagi iqtibosni keltiring va foydalanilgan ma’lumotlar nashri sanasini ko‘rsating.','При использовании данных или карт просим приводить следующую ссылку с указанием даты выпуска данных.','When using the data or maps, please cite the observatory as follows and state the data release used.'),
   h('div',{class:'om-cite'},h('p',null,apa),copyBtn(apa)),
   h('h3',{class:'om-h3'},'BibTeX'),h('div',{class:'om-cite'},h('pre',null,bib),copyBtn(bib)),
   h('h3',{class:'om-h3'},t('Alohida mahalla yoki tuman sahifasi','Отдельная страница махалли или района','A specific mahalla or district page')),
   h('div',{class:'om-cite'},h('p',null,page),copyBtn(page)),
   h('p',{class:'om-fine'},t('Asosiy manbalardan (SIAT, GHSL, WorldPop, ERA5-Land va boshqalar) foydalanilganda ularning o‘z iqtiboslari ham keltirilishi lozim — ro‘yxat metodologiya sahifasida.','При использовании первичных источников (SIAT, GHSL, WorldPop, ERA5-Land и др.) следует цитировать и их — перечень приведён на странице методологии.','Where primary sources (SIAT, GHSL, WorldPop, ERA5-Land and others) are used, they should be cited as well; the full list is on the methodology page.'),' ',h('a',{href:'/metodologiya?lang='+lang+'#sources'},t('Manbalar →','Источники →','Sources →')))),
  sec('releases',t('Ma’lumotlar nashrlari','Выпуски данных','Data releases'),
   p(`Joriy nashr: ${rel}. Rasmiy mahallalar soni (SIAT) har hafta tekshiriladi; boshqa ma’lumotlar yangi manba nashr etilganda, avtomatik nazorat va qo‘lda ko‘rib chiqishdan so‘ng yangilanadi. Barcha o‘zgarishlar GitHub repozitoriyasida qayd etiladi.`,`Текущий выпуск: ${rel}. Официальное число махаллей (SIAT) проверяется еженедельно; прочие данные обновляются по мере публикации источников, после автоматизированной проверки и экспертного просмотра. Все изменения фиксируются в репозитории GitHub.`,`Current release: ${rel}. The official mahalla count (SIAT) is checked weekly; other data are updated as sources publish new editions, after automated validation and manual review. All changes are recorded in the GitHub repository.`),
   h('div',{class:'om-actions'},h('a',{class:'om-btn',href:'/yuklash?lang='+lang},t('Ma’lumotlarni yuklab olish','Скачать данные','Download data')),h('a',{class:'om-btn',href:'https://github.com/Sobirbe/ochiq-mahalla',target:'_blank',rel:'noopener'},'GitHub'))),
  sec('licence',t('Litsenziya va atributsiya','Лицензия и атрибуция','Licence and attribution'),
   h('ul',{class:'om-about-list'},
    h('li',null,t('Hosila ma’lumotlar va xaritalar: ','Производные данные и карты: ','Derived data and maps: '),h('a',{href:'https://creativecommons.org/licenses/by/4.0/',target:'_blank',rel:'noopener'},'CC BY 4.0'),t(' — manbani ko‘rsatgan holda erkin foydalanish mumkin.',' — свободное использование при указании источника.',' — free to use with attribution.')),
    h('li',null,t('Dastur kodi: ','Программный код: ','Software code: '),'MIT'),
    h('li',null,t('OpenStreetMap asosidagi qatlamlar (muassasalar, yo‘l tarmog‘i): © OpenStreetMap hissadorlari, ','Слои на основе OpenStreetMap (учреждения, дорожная сеть): © участники OpenStreetMap, ','Layers derived from OpenStreetMap (facilities, road network): © OpenStreetMap contributors, '),h('a',{href:'https://opendatacommons.org/licenses/odbl/1-0/',target:'_blank',rel:'noopener'},'ODbL 1.0'),'.'),
    li('Mahalla chegaralari: pdlpad/SOATO to‘plami (CC BY 4.0); rasmiy kadastr chegarasi emas.','Границы махаллей: набор pdlpad/SOATO (CC BY 4.0); не являются официальными кадастровыми границами.','Mahalla boundaries: pdlpad/SOATO data set (CC BY 4.0); not an official cadastral delineation.'),
    li('Boshqa manbalar (SIAT, GHSL, WorldPop, Copernicus, NASA, USGS va boshqalar) o‘z foydalanish shartlariga ega; ular metodologiya sahifasida keltirilgan.','Прочие источники (SIAT, GHSL, WorldPop, Copernicus, NASA, USGS и др.) имеют собственные условия использования; они указаны на странице методологии.','Other sources (SIAT, GHSL, WorldPop, Copernicus, NASA, USGS and others) retain their own terms of use, listed on the methodology page.'))),
  sec('contact',t('Aloqa va hamkorlik','Контакты и сотрудничество','Contact and collaboration'),
   p('Maxsus tahlillar, ma’lumotlar to‘plamlari, hududiy hisobotlar va metodologik hamkorlik bo‘yicha murojaat qilishingiz mumkin.','По вопросам специализированного анализа, выборок данных, территориальных отчётов и методологического сотрудничества просим обращаться:','For tailored analyses, data extracts, territorial reports and methodological collaboration, please contact:'),
   contactForm(),
   h('p',{class:'om-fine'},t('Yoki elektron pochta orqali: ','Или по электронной почте: ','Or by e-mail: '),h('a',{href:'mailto:s.shukurov@imrs.uz'},'s.shukurov@imrs.uz')),
   h('p',{class:'om-fine'},t('Ma’lumotlardagi xatolar yoki mahalla chegaralari bo‘yicha takliflarni ham shu manzilga yuborishingiz mumkin.','Сообщения об ошибках в данных и предложения по границам махаллей также можно направлять по этому адресу.','Reports of data errors and suggestions on mahalla boundaries are also welcome at this address.'))));
 if(location.hash){const el=document.getElementById(location.hash.slice(1));if(el)setTimeout(()=>el.scrollIntoView({block:'start'}),0)}
}

function indexNames(){if(!NAMES)return;BYID=new Map(NAMES.map(r=>[r[0],r]));regionTotals={};for(const r of NAMES){const k=M.districts[r[2]][1];regionTotals[k]=(regionTotals[k]||0)+1}}
let namesLoading=null;function ensureNames(){if(NAMES)return Promise.resolve();namesLoading=namesLoading||get('/assets/atlas/names.json').then(n=>{NAMES=n;indexNames()});return namesLoading}
// ================= shortlist for field visits (/saralash) =================
// Programme teams pick regions, a walking distance and a visit budget; the page ranks assessable mahallas two
// ways (lowest share of children within reach; most children beyond it), shows where the two lists agree,
// and lists the places that could not be assessed. Settings live in the URL so a shortlist can be reproduced.
let SL=null,slMap=null;
const SL_STATE={r:(Q.get('r')||'').split(',').filter(Boolean),d:Q.get('d')==='2'?2:1,n:Math.min(50,Math.max(1,+Q.get('n')||10)),o:Q.get('o')==='count'?'count':'share',min:Math.max(0,+(Q.get('min')??50)||0)};
function slCompute(){
 const S=SL_STATE,regs=new Set(S.r),c=SL.cols,ix=k=>c.indexOf(k);
 const I={id:ix('id'),name:ix('name'),dist:ix('district'),lat:ix('lat'),lon:ix('lon'),kids:ix('children_7_13'),w1:ix('within_1km_pct'),w2:ix('within_2km_pct'),route:ix('mean_route_m'),st:ix('status'),inside:ix('schools_inside')};
 const inScope=SL.rows.filter(r=>M.districts[r[I.dist]]&&regs.has(M.districts[r[I.dist]][1]));
 const share=r=>r[S.d===2?I.w2:I.w1];
 const rows=inScope.map(r=>{const sh=share(r),kids=r[I.kids];return {id:String(r[I.id]),name:r[I.name],dist:r[I.dist],lat:r[I.lat],lon:r[I.lon],kids,share:sh,route:r[I.route],st:r[I.st],inside:r[I.inside],
  beyond:sh==null||kids==null?null:Math.round(kids*(100-sh)/100)}});
 const notAssessed=rows.filter(r=>r.st!==2||r.share==null||r.kids==null),small=rows.filter(r=>!notAssessed.includes(r)&&r.kids<S.min);
 const pool=rows.filter(r=>!notAssessed.includes(r)&&!small.includes(r));
 const byShare=pool.slice().sort((a,b)=>a.share-b.share||b.beyond-a.beyond),byCount=pool.slice().sort((a,b)=>b.beyond-a.beyond||a.share-b.share);
 const rankShare=new Map(byShare.map((r,k)=>[r.id,k+1]));
 const A=byShare.slice(0,S.n),B=byCount.slice(0,S.n),inA=new Set(A.map(r=>r.id)),inB=new Set(B.map(r=>r.id));
 return {rows,pool,notAssessed,small,A,B,inA,inB,rankShare,both:A.filter(r=>inB.has(r.id)).length};
}
function slReason(r,R){
 const S=SL_STATE,pct=Math.max(1,Math.round(100*R.rankShare.get(r.id)/R.pool.length));
 const parts=[t(`${S.d} km ichida bolalarning ${num(r.share,0)}%`,`${num(r.share,0)}% детей в пределах ${S.d} км`,`${num(r.share,0)}% of children within ${S.d} km`)+' '+t(`(tanlanganlarning eng past ${pct}%)`,`(нижние ${pct}% выбранных)`,`(lowest ${pct}% of the selection)`),
  t(`~${num(r.beyond,0)} bola ${S.d} km dan uzoqda`,`~${num(r.beyond,0)} детей дальше ${S.d} км`,`~${num(r.beyond,0)} children beyond ${S.d} km`)];
 if(r.inside===0)parts.push(t('mahalla hududida maktab yo‘q','на территории махалли нет школы','no school inside the mahalla'));
 if(r.share===0)parts.push(t('0% — model natijasi: yaqin atrofda maktab yo‘qligini joyida tasdiqlang','0% — модельный результат: проверьте на месте, что школы рядом нет','0% is a modelled result: confirm on site that no school is nearby'));
 return parts.join(' · ');
}
function slCsv(R){
 const S=SL_STATE,list=S.o==='share'?R.A:R.B,other=S.o==='share'?R.inB:R.inA;
 const esc=x=>{const s=x==null?'':String(x);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
 const head=[['# Ochiq Mahalla shortlist'],['# Regions',S.r.map(k=>M.regions[k]).join('; ')],['# Walking distance km',S.d],['# Visits',S.n],['# Priority',S.o==='share'?'lowest share within reach':'most children beyond reach'],['# Minimum children aged 7-13',S.min],
  ['# Data release',SL.release],['# Boundaries',SL.boundary+' (pre-2025 mahalla boundaries)'],['# Children 7-13',SL.sources.children],['# Access',SL.sources.access],['# Link',location.href],
  ['# Screening for field visits only: it does not establish need for funding.'],[]];
 const cols=['rank','mahalla_id','mahalla','district','region','children_7_13_est','share_within_km_pct','children_beyond_est','mean_route_m','schools_inside','also_on_other_list','reason'];
 const body=list.map((r,k)=>[k+1,r.id,r.name,dName(r.dist),M.regions[dReg(r.dist)],r.kids,r.share,r.beyond,r.route,r.inside,other.has(r.id)?'yes':'no',slReason(r,R)]);
 const na=R.notAssessed.map(r=>['','',r.name,dName(r.dist),M.regions[dReg(r.dist)],r.kids,'','','','','','not assessed: '+(r.st===1?'routing covers under 80% of children':'no estimate')]);
 const text=[...head,cols,...body,[],['# Not assessed'],...na].map(r=>r.map(esc).join(',')).join('\n');
 const a=h('a',{href:URL.createObjectURL(new Blob(['﻿'+text],{type:'text/csv'})),download:'ochiq-mahalla-shortlist.csv'});document.body.append(a);a.click();a.remove();
}
async function slDrawMap(R){
 const el=document.getElementById('slMap');if(!el)return;
 if(!window.L){await new Promise((ok,err)=>{const c=h('link',{rel:'stylesheet',href:'/assets/leaflet/leaflet.css'});document.head.append(c);const s=h('script',{src:'/assets/leaflet/leaflet.js',onload:ok,onerror:err});document.head.append(s)})}
 if(slMap)slMap.remove();
 slMap=L.map(el,{scrollWheelZoom:false});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(slMap);
 const S=SL_STATE,pts=[];const seen=new Set();
 for(const [list,mine] of [[S.o==='share'?R.A:R.B,true],[S.o==='share'?R.B:R.A,false]])for(const r of list){if(seen.has(r.id)||r.lat==null)continue;seen.add(r.id);
  const both=R.inA.has(r.id)&&R.inB.has(r.id),col=both?'#0F5A4A':mine?'#D97706':'#8A9A93';
  L.circleMarker([r.lat,r.lon],{radius:both||mine?8:6,color:'#fff',weight:2,fillColor:col,fillOpacity:mine||both?.95:.7}).bindTooltip(r.name+' · '+dName(r.dist)).on('click',()=>{location.href='/mahalla/'+r.id+'?lang='+lang+'#tab=schools'}).addTo(slMap);pts.push([r.lat,r.lon])}
 if(pts.length)slMap.fitBounds(pts,{padding:[30,30],maxZoom:11});else slMap.setView([41.3,64.5],6);
}
function renderShortlist(){
 const app=document.getElementById('app');chrome();document.title=t('Dala tekshiruvi uchun saralash','Отбор махаллей для выезда','Shortlist for field visits')+' · Ochiq Mahalla';
 if(!SL){app.replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi.','Не удалось загрузить данные.','The data could not be loaded.')));return}
 const S=SL_STATE;setUrl({r:S.r.join(',')||null,d:S.d,n:S.n,o:S.o,min:S.min});
 const upd=f=>e=>{f(e);renderShortlist()};
 const regKeys=Object.keys(M.regions).sort((a,b)=>M.regions[a].localeCompare(M.regions[b],loc()));
 const chip=k=>h('label',{class:'om-chip'+(S.r.includes(k)?' is-on':'')},h('input',{type:'checkbox',checked:S.r.includes(k),onchange:upd(e=>{S.r=e.target.checked?[...S.r,k]:S.r.filter(x=>x!==k)})}),M.regions[k]);
 const seg=(label,key,opts)=>h('div',{class:'om-sl-field'},h('span',{class:'om-sl-label'},label),h('div',{class:'om-seg',role:'group','aria-label':label},opts.map(([v,l])=>h('button',{type:'button','aria-pressed':String(S[key]===v),onclick:()=>{S[key]=v;renderShortlist()}},l))));
 const numIn=(label,key,min,max,note)=>h('label',{class:'om-sl-field'},h('span',{class:'om-sl-label'},label),h('input',{type:'number',min:String(min),max:String(max),value:String(S[key]),onchange:upd(e=>{S[key]=Math.min(max,Math.max(min,Math.round(+e.target.value||min)))})}),note?h('small',null,note):null);
 const form=h('section',{class:'om-panel om-sl-form'},
  h('div',{class:'om-sl-field om-sl-regions'},h('span',{class:'om-sl-label'},t('1. Hududlarni tanlang','1. Выберите регионы','1. Choose regions')),h('div',{class:'om-chips'},regKeys.map(chip))),
  h('div',{class:'om-sl-row'},
   seg(t('2. Piyoda masofa','2. Пешее расстояние','2. Walking distance'),'d',[[1,'1 km'],[2,'2 km']]),
   numIn(t('3. Tashriflar soni','3. Число выездов','3. Number of visits'),'n',1,50),
   seg(t('4. Ustuvorlik','4. Приоритет','4. Priority'),'o',[['share',t('Eng past ulush','Наименьшая доля','Lowest share')],['count',t('Eng ko‘p bola','Больше всего детей','Most children')]]),
   numIn(t('Kamida bola (7–13)','Минимум детей (7–13)','Minimum children (7–13)'),'min',0,2000,t('Juda kichik mahallalarni chiqarib tashlaydi','Исключает очень маленькие махалли','Leaves out very small mahallas'))));
 const hero=h('section',{class:'om-hero'},h('p',{class:'om-kicker'},t('Dasturlar uchun vosita','Инструмент для программ','Tool for programme teams')),
  h('h1',null,t('Maktabga yetib borish: dala tekshiruvi uchun mahallalarni saralash','Доступ к школам: отбор махаллей для полевой оценки','School access: shortlist mahallas for a field assessment')),
  h('p',{class:'om-lead'},t('Hududlar va tashriflar sonini tanlang. Sayt maktabgacha piyoda yo‘l bo‘yicha nomzod mahallalarni ikki mezon bilan saralaydi, har birining tanlanish sababini ko‘rsatadi va baholab bo‘lmaydigan joylarni alohida qayd etadi.','Выберите регионы и число выездов. Сайт ранжирует махалли-кандидаты по пешей доступности школ по двум критериям, объясняет причину отбора каждой и отдельно отмечает места, которые нельзя оценить.','Choose regions and the number of visits. The site ranks candidate mahallas on walking access to school by two criteria, explains why each one qualified, and lists separately the places that cannot be assessed.')));
 if(!S.r.length){app.replaceChildren(hero,form,h('p',{class:'om-sl-empty'},t('Boshlash uchun kamida bitta hududni tanlang.','Чтобы начать, выберите хотя бы один регион.','Choose at least one region to start.')),slCaveats());return}
 const R=slCompute(),primary=S.o==='share'?R.A:R.B,alt=S.o==='share'?R.B:R.A,altSet=S.o==='share'?R.inB:R.inA;
 const objName=o=>o==='share'?t(`${S.d} km ichidagi bolalar ulushi eng past`,`наименьшая доля детей в пределах ${S.d} км`,`lowest share of children within ${S.d} km`):t(`${S.d} km dan uzoqdagi bolalar soni eng ko‘p`,`больше всего детей дальше ${S.d} км`,`most children beyond ${S.d} km`);
 const table=(list,mark)=>h('div',{class:'om-scroll'},h('table',{class:'om-table om-sl-table'},
  h('thead',null,h('tr',null,['#',t('Mahalla','Махалля','Mahalla'),t(`${S.d} km ichida`,`в пределах ${S.d} км`,`Within ${S.d} km`),t('Bolalar 7–13 (taxm.)','Дети 7–13 (оц.)','Children 7–13 (est.)'),t(`${S.d} km dan uzoqda (taxm.)`,`Дальше ${S.d} км (оц.)`,`Beyond ${S.d} km (est.)`),t('Ichidagi maktablar','Школ внутри','Schools inside'),t('Nega tanlandi','Почему отобрана','Why selected')].map(x=>h('th',{scope:'col'},x)))),
  h('tbody',null,list.map((r,k)=>h('tr',{class:mark&&mark.has(r.id)?'is-both':''},h('td',null,String(k+1)),
   h('td',null,h('a',{href:'/mahalla/'+r.id+'?lang='+lang+'#tab=schools'},r.name),h('small',null,dName(r.dist)+' · '+M.regions[dReg(r.dist)]),mark&&mark.has(r.id)?h('span',{class:'om-sl-both'},t('ikkala ro‘yxatda','в обоих списках','on both lists')):null),
   h('td',null,num(r.share,0)+'%'),h('td',null,num(r.kids,0)),h('td',null,h('strong',null,num(r.beyond,0))),h('td',null,r.inside==null?'—':String(r.inside)),h('td',{class:'om-sl-why'},slReason(r,R)))))));
 const onlyP=primary.filter(r=>!altSet.has(r.id)).length;
 app.replaceChildren(hero,form,
  h('section',{class:'om-stats'},
   h('div',{class:'om-stat'},h('strong',null,num(R.rows.length,0)),h('span',null,t('mahalla tanlangan hududlarda','махаллей в выбранных регионах','mahallas in the selected regions'))),
   h('div',{class:'om-stat'},h('strong',null,num(R.pool.length,0)),h('span',null,t('baholandi va saralandi','оценены и ранжированы','assessed and ranked'))),
   h('div',{class:'om-stat'},h('strong',null,num(R.notAssessed.length,0)),h('span',null,t('baholab bo‘lmadi','не удалось оценить','could not be assessed')),h('small',null,t('marshrut qamrovi 80% dan past yoki baho yo‘q','охват маршрутами ниже 80% или нет оценки','routing coverage under 80%, or no estimate'))),
   h('div',{class:'om-stat'},h('strong',null,num(R.small.length,0)),h('span',null,t(`kamida ${S.min} bola shartiga mos emas`,`меньше ${S.min} детей`,`below ${S.min} children`)))),
  h('section',{class:'om-panel om-sl-sense'},h('h2',null,t('Mezonni almashtirsak, ro‘yxat o‘zgaradimi?','Изменится ли список при другом критерии?','Would a different priority change the list?')),
   h('p',null,t(`${S.n} ta tashrifdan ${R.both} tasi ikkala mezonda ham tanlanadi (ulush bo‘yicha ham, bola soni bo‘yicha ham). ${onlyP} tasi faqat “${objName(S.o)}” mezonida chiqadi.`,`Из ${S.n} выездов ${R.both} совпадают при обоих критериях (по доле и по числу детей). ${onlyP} попадают в список только по критерию «${objName(S.o)}».`,`${R.both} of ${S.n} visits ${R.both===1?'is':'are'} the same under both priorities (share and number of children); ${onlyP} ${onlyP===1?'appears':'appear'} only under “${objName(S.o)}”.`)),
   h('div',{class:'om-sl-meter'},h('i',{style:`width:${100*R.both/Math.max(1,S.n)}%`})),
   h('p',{class:'om-fine'},t('Kichik mahalla eng past ulushga ega bo‘lishi, katta mahallada esa uzoqda yashovchi bolalar ko‘proq bo‘lishi mumkin. Qaysi mezon muhimligini hamkorlar bilan kelishib oling.','Маленькая махалля может иметь самую низкую долю, а в большой — больше детей далеко от школы. Согласуйте приоритет с партнёрами.','A small mahalla can have the lowest share while a larger one has more children facing long walks. Agree the priority with counterparts.'))),
  h('section',{class:'om-panel'},h('div',{class:'om-sl-head'},h('h2',null,t(`Saralangan ro‘yxat: ${objName(S.o)}`,`Список: ${objName(S.o)}`,`Shortlist: ${objName(S.o)}`)),
    h('div',{class:'om-sl-actions'},h('button',{type:'button',class:'om-btn om-btn-primary',onclick:()=>slCsv(R)},t('CSV yuklab olish','Скачать CSV','Download CSV')),
     h('button',{type:'button',class:'om-btn',onclick:async e=>{try{await navigator.clipboard.writeText(location.href);e.target.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied')}catch{}}},t('Havolani nusxalash','Копировать ссылку','Copy link')))),
   h('div',{id:'slMap',class:'om-sl-map',role:'img','aria-label':t('Saralangan mahallalar xaritasi','Карта отобранных махаллей','Map of shortlisted mahallas')}),
   h('p',{class:'om-sl-legend'},h('i',{style:'background:#0F5A4A'}),t('ikkala ro‘yxatda ','в обоих списках ','on both lists '),h('i',{style:'background:#D97706'}),t('faqat shu ro‘yxatda ','только в этом списке ','this list only '),h('i',{style:'background:#8A9A93'}),t('faqat muqobil ro‘yxatda','только в альтернативном','alternative list only')),
   table(primary,altSet)),
  h('details',{class:'om-panel om-sl-alt'},h('summary',null,t(`Muqobil ro‘yxat: ${objName(S.o==='share'?'count':'share')}`,`Альтернативный список: ${objName(S.o==='share'?'count':'share')}`,`Alternative list: ${objName(S.o==='share'?'count':'share')}`)),table(alt,S.o==='share'?R.inA:R.inB)),
  h('details',{class:'om-panel om-sl-alt'},h('summary',null,t(`Baholab bo‘lmagan mahallalar (${R.notAssessed.length})`,`Махалли без оценки (${R.notAssessed.length})`,`Mahallas that could not be assessed (${R.notAssessed.length})`)),
   h('p',{class:'om-fine'},t('Bu joylar ehtiyoj yo‘qligini anglatmaydi: piyoda yo‘l tarmog‘i yoki bolalar joylashuvi yetarli darajada xaritalanmagan. Ularni joyida tekshirish yoki boshqa manbalar bilan baholash kerak.','Это не означает отсутствия потребности: пешеходная сеть или размещение детей недостаточно картированы. Их нужно проверить на месте или оценить по другим источникам.','This does not mean there is no need: the walking network or where children live is not mapped well enough. These places need checking on the ground or another source.')),
   h('ul',{class:'om-sl-na'},R.notAssessed.slice(0,300).map(r=>h('li',null,h('a',{href:'/mahalla/'+r.id+'?lang='+lang},r.name),' · '+dName(r.dist)+' · ',r.st===1?t('marshrut qamrovi 80% dan past','охват маршрутами ниже 80%','routing coverage under 80%'):t('baho yo‘q','нет оценки','no estimate'))))),
  slCaveats());
 slDrawMap(R).catch(err=>console.warn(err));
}
function slCaveats(){
 return h('section',{class:'om-panel'},h('h2',null,t('Ushbu saralash nimani ko‘rsatadi','Что показывает этот отбор','What this shortlist shows')),h('ul',{class:'om-limits'},
  h('li',null,t('Skrining: tashrif uchun asos bo‘ladi, mablag‘ ajratish uchun emas. Maktab qurish yoki kengaytirish uchun sig‘im, qabul, bino holati va mahalliy rejalar haqida qo‘shimcha ma’lumot kerak.','Скрининг: обосновывает выезд, но не финансирование. Для строительства или расширения школы нужны данные о вместимости, приёме, состоянии здания и местных планах.','Screening: it justifies a visit, not funding. Building or expanding a school needs information on capacity, enrolment, building condition and local plans.')),
  h('li',null,t('Piyoda yo‘l: Giga bazasidagi 10 438 ta davlat maktabigacha OpenStreetMap yo‘l tarmog‘i bo‘yicha; bolalar joylashuvi — WorldPop 2026 7–13 yosh.','Пешие маршруты: до 10 438 государственных школ из базы Giga по сети дорог OpenStreetMap; размещение детей — WorldPop 2026, 7–13 лет.','Walking routes: to 10,438 public schools in the Giga database along the OpenStreetMap network; where children live: WorldPop 2026, ages 7–13.')),
  h('li',null,t('0% natija model bahosi: maktab xaritada bo‘lmasligi yoki yo‘l tarmog‘i to‘liq bo‘lmasligi mumkin. Bunday mahallalarni tashrifdan oldin tekshiring.','Результат 0% — модельная оценка: школа может отсутствовать на карте или сеть дорог может быть неполной. Проверьте такие махалли до выезда.','A 0% result is a modelled estimate: a school may be missing from the map or the road network may be incomplete. Check such mahallas before the visit.')),
  h('li',null,t('Bolalar soni: tumanning rasmiy 7–13 yoshli bolalar soni (SIAT, 2026) mahallalarga aholi ulushi bo‘yicha taqsimlangan — taxminiy baho.','Число детей: официальное число детей 7–13 лет по району (SIAT, 2026), распределённое по махаллям пропорционально населению, — оценка.','Children: the district’s official count of children aged 7–13 (SIAT, 2026) allocated to mahallas by population share, so it is an estimate.')),
  h('li',null,t(`Chegaralar: 2025-yilgi birlashtirishdan oldingi mahalla chegaralari. Ma’lumotlar nashri: ${SL.release}.`,`Границы: границы махаллей до укрупнения 2025 г. Выпуск данных: ${SL.release}.`,`Boundaries: mahalla boundaries before the 2025 consolidation. Data release: ${SL.release}.`)),
  h('li',null,t('Sozlamalar havolada saqlanadi: havolani ulashsangiz, hamkor xuddi shu ro‘yxatni ko‘radi; CSV faylida mezonlar va manbalar yozilgan.','Настройки сохраняются в ссылке: партнёр по ссылке увидит тот же список; в CSV записаны критерии и источники.','Settings are kept in the link, so a partner opening it sees the same list; the CSV records the criteria and sources.'))));
}
// ================= map my project (/loyiham) =================
// A partner uploads its list of project sites (CSV or Excel). Everything happens in this browser: the file is
// never sent to the server. Rows are matched to mahallas (by an ID from an earlier export, by coordinates, or by
// name with district/region), ambiguous matches are confirmed by the user, and a coverage report lists the
// mahallas with low estimated school access where no project is recorded in this portfolio.
const PJ={showAll:false,gapN:25,file:null,head:[],raw:[],map:{},rows:[],regions:[],thr:50,demo:false};
let PJ_SL=null,PJ_SHAPES=null,pjMap=null;
const PJ_FIELDS=[['site','Loyiha / obyekt nomi','Объект проекта','Site name',/^(site|school|name|object|obyekt|maktab|nomi|loyiha|объект|школа|название)/],
 ['region','Hudud','Регион','Region',/(region|viloyat|hudud|oblast|регион|область|вилоят|ҳудуд)/],
 ['district','Tuman / shahar','Район / город','District',/(district|tuman|rayon|shahar|city|район|туман|город)/],
 ['mahalla','Mahalla','Махалля','Mahalla',/(mahalla|махалл|mfy|мфй|community|neighbourhood)/],
 ['lat','Kenglik','Широта','Latitude',/^(lat|latitude|kenglik|широта|y)$/],
 ['lon','Uzunlik','Долгота','Longitude',/^(lon|lng|long|longitude|uzunlik|долгота|x)$/],
 ['status','Holati','Статус','Status',/(status|holat|статус|stage|bosqich)/],
 ['mid','Mahalla ID','ID махалли','Mahalla ID',/^(mahalla_id|mahalla id|id махалли)$/]];
const CYR={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'s',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ў:'o',қ:'q',ғ:'g',ҳ:'h'};
// Comparable form of a place name: Latin, no apostrophes or generic words, single spaces.
function pjKey(x){let s=String(x||'').toLowerCase().replace(/[а-яёўқғҳ]/g,c=>CYR[c]??c);
 s=s.replace(/[ʻʼ‘’'`´]/g,'').replace(/[ğ]/g,'g').replace(/[ş]/g,'sh').replace(/[ç]/g,'ch').replace(/[ö]/g,'o').replace(/[ı]/g,'i');
 s=s.replace(/\b(mahallasi|mahalla|mfy|mfi|fuqarolar yigini|tumani|tuman|district|rayoni|rayon|shahri|shahar|city|viloyati|viloyat|region|respublikasi|kfy)\b/g,' ');
 return s.replace(/[^a-z0-9]+/g,' ').trim()}
// Consonant skeleton for district and region names written in Russian or older spellings (Toshkent / Ташкент → tshk).
function pjAdm(x){return pjKey(x).replace(/(skaya|skiy|skii|skoy|skoe|skogo|sky)\b/g,'').replace(/\b(oblast|oblasti|obl|gorod|g|respublika|resp)\b/g,' ').replace(/dj/g,'j').replace(/[qxh]/g,'k').replace(/[\saeiouy]+/g,'').replace(/(.)\1+/g,'$1').slice(0,4)}
function pjLev(a,b){if(Math.abs(a.length-b.length)>2)return 9;const d=Array.from({length:b.length+1},(_,j)=>j);for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=t}}return d[b.length]}
let PJ_IDX=null;
function pjIndex(){if(PJ_IDX)return PJ_IDX;const byKey=new Map(),dKey=new Map(),rKey=new Map();
 for(const r of NAMES){const k=pjKey(r[1]);if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(r)}
 for(const [c,d] of Object.entries(M.districts))dKey.set(c,pjAdm(d[0]));for(const [k,n] of Object.entries(M.regions))rKey.set(k,pjAdm(n));
 return PJ_IDX={byKey,dKey,rKey}}
const pjNum=x=>{const v=parseFloat(String(x??'').replace(',','.'));return isFinite(v)?v:null};
async function pjShapes(){if(PJ_SHAPES)return PJ_SHAPES;const S=await get('/assets/atlas/shapes.json');
 const polys=S.g.map(p=>p.map(rings=>rings.map(flat=>{const a=new Float64Array(flat.length);let x=flat[0],y=flat[1];for(let j=0;j<flat.length;j+=2){if(j){x+=flat[j];y+=flat[j+1]}a[j]=x/S.q;a[j+1]=y/S.q}return a})));
 const box=polys.map(p=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const rs of p)for(const r of rs)for(let j=0;j<r.length;j+=2){x0=Math.min(x0,r[j]);x1=Math.max(x1,r[j]);y0=Math.min(y0,r[j+1]);y1=Math.max(y1,r[j+1])}return [x0,y0,x1,y1]});
 return PJ_SHAPES={ids:S.ids.map(String),polys,box}}
function pjPoint(lon,lat){const S=PJ_SHAPES;for(let i=0;i<S.ids.length;i++){const b=S.box[i];if(lon<b[0]||lon>b[2]||lat<b[1]||lat>b[3])continue;let c=false;
 for(const rs of S.polys[i])for(const r of rs)for(let j=0,k=r.length-2;j<r.length;k=j,j+=2){const yi=r[j+1],yk=r[k+1];if((yi>lat)!==(yk>lat)&&lon<(r[k]-r[j])*(lat-yi)/(yk-yi)+r[j])c=!c}
 if(c)return S.ids[i]}return null}
function pjCand(row){
 const {byKey,dKey,rKey}=pjIndex(),mk=pjKey(row.mahalla),dk=pjAdm(row.district),rk=pjAdm(row.region);
 const okD=r=>!dk||dKey.get(r[2])===dk,okR=r=>!rk||rKey.get(M.districts[r[2]][1])===rk;
 let exact=(byKey.get(mk)||[]).filter(r=>okD(r)&&okR(r));
 if(exact.length)return {c:exact,how:'name'};
 const pool=NAMES.filter(r=>okD(r)&&okR(r)&&(dk||rk));
 const near=(pool.length?pool:NAMES).map(r=>[r,pjLev(mk,pjKey(r[1]))]).filter(x=>x[1]<=(mk.length>6?2:1)).sort((a,b)=>a[1]-b[1]).slice(0,6).map(x=>x[0]);
 return {c:near,how:'similar'};
}
async function pjMatch(){
 const m=PJ.map,needPts=m.lat!=null&&m.lon!=null&&PJ.raw.some(r=>pjNum(r[m.lat])!=null);
 if(needPts)await pjShapes();
 const ids=new Set(NAMES.map(r=>String(r[0])));
 PJ.rows=PJ.raw.map((r,k)=>{const g=f=>m[f]==null?'':String(r[m[f]]??'').trim();
  const row={n:k+1,site:g('site')||'#'+(k+1),region:g('region'),district:g('district'),mahalla:g('mahalla'),status:g('status'),src:r,match:null,how:'',state:'none',cands:[]};
  const mid=g('mid'),lat=pjNum(g('lat')),lon=pjNum(g('lon'));
  if(mid&&ids.has(mid)){row.match=mid;row.how='id';row.state='ok';return row}
  if(lat!=null&&lon!=null&&lat>37&&lat<46&&lon>55&&lon<74){const hit=pjPoint(lon,lat);if(hit){row.match=hit;row.how='coords';row.state='ok';return row}row.how='coords';row.note='outside';}
  if(row.mahalla){const {c,how}=pjCand(row);row.cands=c.map(x=>String(x[0]));
   if(c.length===1&&how==='name'){row.match=row.cands[0];row.how='name';row.state='ok'}
   else if(c.length){row.match=row.cands[0];row.how=how;row.state='check'}}
  if(!row.match)row.state='none';return row});
}
function pjParseCsv(text){const out=[];let row=[],cell='',q=false;const sep=(text.split('\n')[0].match(/;/g)||[]).length>(text.split('\n')[0].match(/,/g)||[]).length?';':',';
 for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
  else if(c==='"')q=true;else if(c===sep){row.push(cell);cell=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.some(x=>x!==''))out.push(row);row=[]}else cell+=c}
 row.push(cell);if(row.some(x=>x!==''))out.push(row);return out}
async function pjRead(file){
 let rows;
 if(/\.(xlsx|xls|ods)$/i.test(file.name)){if(!window.XLSX)await new Promise((ok,err)=>document.head.append(h('script',{src:'/assets/vendor/xlsx.full.min.js',onload:ok,onerror:err})));
  const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''})}
 else rows=pjParseCsv((await file.text()).replace(/^﻿/,''));
 rows=rows.filter(r=>r.some(x=>String(x).trim()!==''));
 PJ.head=(rows.shift()||[]).map(x=>String(x).trim());PJ.raw=rows;PJ.file=file.name;PJ.demo=false;pjAutoMap();
}
function pjAutoMap(){PJ.map={};for(const [f,,,,re] of PJ_FIELDS){const j=PJ.head.findIndex((c,j)=>re.test(c.toLowerCase().trim())&&!Object.values(PJ.map).includes(j));if(j>=0)PJ.map[f]=j}}
function pjTemplate(){const head=['site_id','site_name','region','district','mahalla','latitude','longitude','status','mahalla_id'];
 const ex=[['S-001','School No. 12','Samarqand','Urgut tumani','Yangi Vagʻashti','','','active',''],['S-002','School No. 5','Qashqadaryo','','','38.8611','65.7902','planned','']];
 pjDownload('ochiq-mahalla-portfolio-template.csv',[head,...ex])}
function pjDownload(name,rows){const esc=x=>{const s=x==null?'':String(x);return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
 const a=h('a',{href:URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(esc).join(',')).join('\n')],{type:'text/csv'})),download:name});document.body.append(a);a.click();a.remove()}
async function pjDemo(){
 // Demonstration portfolio: real place names, invented project records (labelled as a demonstration).
 const pick=(reg,step)=>NAMES.filter(r=>M.districts[r[2]][1]===reg).filter((_,k)=>k%step===0);
 const a=pick('samarqand',23),b=pick('qashqadaryo',29),rows=[];
 a.forEach((r,k)=>rows.push(['D-'+(k+1),t(`Maktab (namuna) ${k+1}`,`Школа (пример) ${k+1}`,`School (demo) ${k+1}`),'Samarqand',k%3===0?'':M.districts[r[2]][0],k%5===1?r[1].replace(/ʻ/g,"'").replace(/i$/,'iy'):r[1],'','',['active','planned','completed'][k%3],'']));
 const sl=await pjSl();const byId=new Map(sl.rows.map(r=>[String(r[0]),r]));
 b.forEach((r,k)=>{const s=byId.get(String(r[0]));rows.push(['D-'+(100+k),t(`Maktab (namuna) ${100+k}`,`Школа (пример) ${100+k}`,`School (demo) ${100+k}`),'Qashqadaryo','',k%4===0?'':r[1],s?s[3]:'',s?s[4]:'',['active','planned'][k%2],''])});
 rows.push(['D-900',t('Maktab (namuna) 900','Школа (пример) 900','School (demo) 900'),'','','Oʻrikzor','','','active','']);
 PJ.head=['site_id','site_name','region','district','mahalla','latitude','longitude','status','mahalla_id'];PJ.raw=rows;PJ.file='demo.csv';PJ.demo=true;pjAutoMap();
}
async function pjSl(){if(!PJ_SL)PJ_SL=await get('/assets/atlas/shortlist.json');return PJ_SL}
function pjNameOf(id){const r=BYID.get(id)||BYID.get(+id);return r?{name:r[1],dist:dName(r[2]),reg:M.regions[dReg(r[2])],code:r[2]}:{name:id,dist:'',reg:'',code:''}}
async function pjReport(){
 const sl=await pjSl(),c=sl.cols,ix=k=>c.indexOf(k),covered=new Map();
 for(const r of PJ.rows)if(r.match&&r.state==='ok'){if(!covered.has(r.match))covered.set(r.match,[]);covered.get(r.match).push(r)}
 const regs=new Set(PJ.regions);
 const inScope=sl.rows.filter(r=>M.districts[r[ix('district')]]&&regs.has(M.districts[r[ix('district')]][1]));
 const gaps=[],cov=[];
 for(const r of inScope){const id=String(r[ix('id')]),share=r[ix('within_1km_pct')],kids=r[ix('children_7_13')],ok=r[ix('status')]===2&&share!=null;
  const row={id,name:r[ix('name')],dist:r[ix('district')],lat:r[ix('lat')],lon:r[ix('lon')],share,kids,beyond:ok&&kids!=null?Math.round(kids*(100-share)/100):null,inside:r[ix('schools_inside')],ok};
  if(covered.has(id))cov.push(row);else if(ok&&share<PJ.thr)gaps.push(row)}
 gaps.sort((a,b)=>a.share-b.share||b.beyond-a.beyond);
 return {gaps,cov,inScope,covered}}
function renderProject(){
 const app=document.getElementById('app');chrome();document.title=t('Loyihamni xaritaga tushirish','Мой проект на карте','Map my project')+' · Ochiq Mahalla';setUrl({});
 const hero=h('section',{class:'om-hero'},h('p',{class:'om-kicker'},t('Dasturlar uchun vosita','Инструмент для программ','Tool for programme teams')),
  h('h1',null,t('Loyihamni xaritaga tushirish','Мой проект на карте','Map my project')),
  h('p',{class:'om-lead'},t('Loyiha joylari ro‘yxatini (CSV yoki Excel) yuklang: sayt har bir joyni mahallaga bog‘laydi, noaniq mosliklarni tasdiqlashingizni so‘raydi va maktabga yetib borish past, ammo portfelingizda loyiha qayd etilmagan mahallalarni ko‘rsatadi.','Загрузите список объектов проекта (CSV или Excel): сайт сопоставит каждый объект с махаллей, попросит подтвердить неоднозначные совпадения и покажет махалли с низкой доступностью школ, где в вашем портфеле нет проекта.','Upload your list of project sites (CSV or Excel). The site matches each one to a mahalla, asks you to confirm ambiguous matches, and shows the mahallas with low school access where no project is recorded in your portfolio.')),
  h('p',{class:'om-privacy'},h('strong',null,t('Maxfiylik: ','Конфиденциальность: ','Privacy: ')),t('fayl faqat brauzeringizda qayta ishlanadi va serverga yuborilmaydi. Sahifani yopsangiz, ma’lumotlar o‘chadi.','файл обрабатывается только в вашем браузере и не отправляется на сервер. После закрытия страницы данные исчезают.','the file is processed only in your browser and is never sent to the server. Closing the page clears it.')));
 const fileIn=h('input',{type:'file',accept:'.csv,.xlsx,.xls,.ods',id:'pjFile',class:'om-sr',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{await pjRead(f);await pjMatch();pjDefaultRegions();renderProject()}catch(err){console.error(err);alert(t('Faylni o‘qib bo‘lmadi','Не удалось прочитать файл','Could not read the file'))}}});
 const step1=h('section',{class:'om-panel om-pj-step'},h('h2',null,t('1. Ro‘yxatni yuklang','1. Загрузите список','1. Upload your list')),
  h('div',{class:'om-pj-drop'},fileIn,h('label',{for:'pjFile',class:'om-btn om-btn-primary'},t('Faylni tanlang (CSV, Excel)','Выберите файл (CSV, Excel)','Choose a file (CSV, Excel)')),
   h('button',{type:'button',class:'om-btn',onclick:pjTemplate},t('Shablonni yuklab olish','Скачать шаблон','Download the template')),
   h('button',{type:'button',class:'om-btn',id:'pjDemo',onclick:async()=>{await pjDemo();await pjMatch();pjDefaultRegions();renderProject()}},t('Namunada sinab ko‘rish','Попробовать на примере','Try a demonstration'))),
  h('p',{class:'om-fine'},t('Ustunlar: obyekt nomi, hudud, tuman, mahalla, kenglik/uzunlik (ixtiyoriy), holati (rejada / faol / yakunlangan). Avvalgi eksportdagi “mahalla_id” ustuni bo‘lsa, mosliklar qayta ishlatiladi.','Столбцы: объект, регион, район, махалля, широта/долгота (необязательно), статус (planned / active / completed). Если есть столбец «mahalla_id» из прошлого экспорта, сопоставления используются повторно.','Columns: site name, region, district, mahalla, latitude/longitude (optional), status (planned / active / completed). A “mahalla_id” column from an earlier export reuses those matches.')),
  PJ.file?h('p',{class:'om-pj-file'},PJ.demo?h('span',{class:'om-badge om-badge-experimental'},t('Namuna: to‘qima loyiha yozuvlari','Пример: вымышленные записи проекта','Demonstration: invented project records')):null,' ',PJ.file+' · '+t(`${PJ.raw.length} qator`,`${PJ.raw.length} строк`,`${PJ.raw.length} rows`)):null);
 if(!PJ.file){app.replaceChildren(hero,step1,pjCaveats());return}
 // column mapping
 const mapSel=f=>h('select',{onchange:async e=>{const v=e.target.value;if(v==='')delete PJ.map[f];else PJ.map[f]=+v;await pjMatch();renderProject()}},h('option',{value:''},'—'),PJ.head.map((c,j)=>h('option',{value:String(j),selected:PJ.map[f]===j},c||'#'+(j+1))));
 const step2=h('details',{class:'om-panel om-pj-step'},h('summary',null,t('Ustunlar mosligi (avtomatik aniqlandi — tekshiring)','Соответствие столбцов (определено автоматически — проверьте)','Column mapping (detected automatically, please check)')),
  h('div',{class:'om-pj-map'},PJ_FIELDS.map(([f,a,b,c])=>h('label',null,h('span',null,t(a,b,c)),mapSel(f)))));
 // matching table
 const n={ok:PJ.rows.filter(r=>r.state==='ok').length,check:PJ.rows.filter(r=>r.state==='check').length,none:PJ.rows.filter(r=>r.state==='none').length};
 const HOW={id:t('ID','ID','ID'),coords:t('koordinata','координаты','coordinates'),name:t('nom','название','name'),similar:t('o‘xshash nom','похожее название','similar name')};
 const where=id=>{const x=pjNameOf(id);return x.name+' · '+x.dist+' · '+x.reg};
 const fix=r=>{const input=h('input',{type:'search',placeholder:t('Mahalla nomi…','Название махалли…','Mahalla name…'),oninput:e=>{const q=pjKey(e.target.value);list.replaceChildren();if(q.length<2)return;
   list.append(...NAMES.filter(x=>pjKey(x[1]).includes(q)).slice(0,8).map(x=>h('button',{type:'button',onclick:()=>{r.match=String(x[0]);r.state='ok';r.how='manual';renderProject()}},x[1]+' · '+dName(x[2])+' · '+M.regions[dReg(x[2])])))}}),list=h('div',{class:'om-pj-pick'});
  return h('div',{class:'om-pj-fix'},input,list)};
 const cell=r=>r.state==='ok'?h('span',null,where(r.match)):
  r.cands.length?h('div',null,h('select',{onchange:e=>{r.match=e.target.value;renderProject()}},r.cands.map(id=>h('option',{value:id,selected:r.match===id},where(id)))),
   h('button',{type:'button',class:'om-btn om-btn-sm',onclick:()=>{r.state='ok';r.how=r.how==='similar'?'confirmed':r.how;renderProject()}},t('Tasdiqlash','Подтвердить','Confirm')),fix(r)):fix(r);
 const order={none:0,check:1,ok:2};
 const step3=h('section',{class:'om-panel om-pj-step'},h('h2',null,t('2. Mosliklarni tekshiring','2. Проверьте сопоставления','2. Check the matches')),
  h('div',{class:'om-pj-counts'},h('span',{class:'is-ok'},t(`${n.ok} bog‘landi`,`${n.ok} сопоставлено`,`${n.ok} matched`)),h('span',{class:'is-check'},t(`${n.check} tasdiqlash kerak`,`${n.check} нужно подтвердить`,`${n.check} to confirm`)),h('span',{class:'is-none'},t(`${n.none} topilmadi`,`${n.none} не найдено`,`${n.none} not found`))),
  h('p',{class:'om-fine'},t('Bir xil nomli mahallalar ko‘p (masalan, O‘rikzor): tuman va hudud ko‘rsatilmagan bo‘lsa, to‘g‘risini tanlang. Tuzatilgan mosliklar eksport faylida saqlanadi va keyingi chorakda qayta ishlatiladi.','Одноимённых махаллей много (например, Урикзор): если район и регион не указаны, выберите нужную. Исправленные сопоставления сохраняются в экспорте и используются в следующем квартале.','Many mahallas share a name (Oʻrikzor, for example): where district and region are missing, pick the right one. Corrected matches are saved in the export and reused next quarter.')),
  h('div',{class:'om-scroll'},h('table',{class:'om-table om-pj-table'},h('thead',null,h('tr',null,['#',t('Obyekt','Объект','Site'),t('Fayldagi joy','Место в файле','Location in file'),t('Mahalla','Махалля','Mahalla'),t('Usul','Метод','Method')].map(x=>h('th',{scope:'col'},x)))),
   h('tbody',null,PJ.rows.slice().sort((a,b)=>order[a.state]-order[b.state]||a.n-b.n).filter(r=>PJ.showAll||r.state!=='ok').map(r=>h('tr',{class:'is-'+r.state},h('td',null,String(r.n)),h('td',null,r.site,r.status?h('small',null,r.status):null),
    h('td',null,[r.mahalla,r.district,r.region].filter(Boolean).join(' · ')||'—',r.note==='outside'?h('small',null,t('koordinata hech bir mahalla chegarasiga tushmadi','координаты вне границ махаллей','coordinates fall outside every mapped boundary')):null),
    h('td',null,cell(r)),h('td',null,r.state==='none'?'—':HOW[r.how]||r.how)))))),
  n.ok?h('button',{type:'button',class:'om-btn om-btn-sm om-pj-more',onclick:()=>{PJ.showAll=!PJ.showAll;renderProject()}},PJ.showAll?t('Faqat tekshirilishi kerak bo‘lganlar','Только требующие проверки','Only rows that need attention'):t(`Bog‘langan ${n.ok} qatorni ham ko‘rsatish`,`Показать и ${n.ok} сопоставленных`,`Also show the ${n.ok} matched rows`)):null);
 app.replaceChildren(hero,step1,step2,step3,h('div',{id:'pjReport'}),pjCaveats());
 pjRenderReport().catch(err=>console.error(err));
}
function pjDefaultRegions(){const s=new Set();for(const r of PJ.rows)if(r.match&&r.state==='ok'){const x=pjNameOf(r.match);const k=x.code&&M.districts[x.code]?M.districts[x.code][1]:null;if(k)s.add(k)}PJ.regions=[...s]}
async function pjRenderReport(){
 const box=document.getElementById('pjReport');if(!box)return;
 const regKeys=Object.keys(M.regions).sort((a,b)=>M.regions[a].localeCompare(M.regions[b],loc()));
 const chips=h('div',{class:'om-chips'},regKeys.map(k=>h('label',{class:'om-chip'+(PJ.regions.includes(k)?' is-on':'')},h('input',{type:'checkbox',checked:PJ.regions.includes(k),onchange:e=>{PJ.regions=e.target.checked?[...PJ.regions,k]:PJ.regions.filter(x=>x!==k);pjRenderReport()}}),M.regions[k])));
 const thr=h('label',{class:'om-sl-field'},h('span',{class:'om-sl-label'},t('Maktabga yetib borish chegarasi','Порог доступности школ','School access threshold')),
  h('div',{class:'om-pj-thr'},h('input',{type:'range',min:'10',max:'90',step:'5',value:String(PJ.thr),oninput:e=>{PJ.thr=+e.target.value;e.target.nextSibling.textContent=PJ.thr+'%'},onchange:()=>pjRenderReport()}),h('strong',null,PJ.thr+'%')),
  h('small',null,t('1 km piyoda yo‘l ichidagi 7–13 yoshli bolalar ulushi shu qiymatdan past bo‘lgan mahallalar','махалли, где доля детей 7–13 лет в пределах 1 км пешком ниже этого значения','mahallas where the share of children aged 7–13 within a 1 km walk is below this value')));
 const head=h('section',{class:'om-panel om-pj-step'},h('h2',null,t('3. Qamrov va bo‘shliqlar','3. Охват и пробелы','3. Coverage and gaps')),
  h('div',{class:'om-sl-field'},h('span',{class:'om-sl-label'},t('Hududlar','Регионы','Regions')),chips),thr);
 if(!PJ.regions.length){box.replaceChildren(head);return}
 const R=await pjReport(),ver=PJ.rows.filter(r=>r.state!=='ok');
 const NOPROJ='Portfelda loyiha qayd etilmagan / No project recorded in this portfolio';
 const exportMatched=()=>{const extra=['mahalla_id','mahalla_matched_or_proposed','district_matched','region_matched','match_method','match_status'];
  pjDownload((PJ.file||'portfolio').replace(/\.[a-z]+$/i,'')+'-matched.csv',[PJ.head.filter((_,j)=>j!==PJ.map.mid).concat(extra),...PJ.rows.map(r=>{const x=r.match?pjNameOf(r.match):null;
   const ok=r.state==='ok';return r.src.filter((_,j)=>j!==PJ.map.mid).concat([ok?r.match:'',x?x.name:'',x?x.dist:'',x?x.reg:'',r.how,ok?'matched':r.state==='check'?'to confirm':'not found'])})])};
 const exportGaps=()=>{const L=[['# Ochiq Mahalla coverage report / Qamrov hisoboti'],['# Portfolio / Portfel',PJ.file+(PJ.demo?' (demonstration / namuna)':'')],['# Regions / Hududlar',PJ.regions.map(k=>M.regions[k]).join('; ')],
   ['# Criterion / Mezon','share of children aged 7-13 within a 1 km walk below '+PJ.thr+'% / 1 km ichidagi 7-13 yoshli bolalar ulushi '+PJ.thr+'% dan past'],['# Data release',PJ_SL.release],['# Boundaries',PJ_SL.boundary+' (pre-2025)'],['# Children 7-13',PJ_SL.sources.children],['# Access',PJ_SL.sources.access],
   ['# "No project recorded in this portfolio" describes the uploaded list only, not all activity in the mahalla.'],[],
   ['Mahalla','Tuman / District','Hudud / Region','1 km ichida / Within 1 km %','Bolalar 7-13 (taxm.) / Children 7-13 (est.)','1 km dan uzoqda (taxm.) / Beyond 1 km (est.)','Ichidagi maktablar (Giga) / Schools inside (Giga)','Portfel / Portfolio','mahalla_id'],
   ...R.gaps.map(r=>[r.name,dName(r.dist),M.regions[dReg(r.dist)],r.share,r.kids,r.beyond,r.inside,NOPROJ,r.id])];pjDownload('ochiq-mahalla-coverage-gaps.csv',L)};
 const table=(rows,cols)=>h('div',{class:'om-scroll'},h('table',{class:'om-table om-sl-table'},h('thead',null,h('tr',null,cols.map(c=>h('th',{scope:'col'},c[0])))),h('tbody',null,rows.map(r=>h('tr',null,cols.map(c=>h('td',null,c[1](r))))))));
 const link=r=>h('span',null,h('a',{href:'/mahalla/'+r.id+'?lang='+lang+'#tab=schools'},r.name),h('small',null,dName(r.dist)+' · '+M.regions[dReg(r.dist)]));
 box.replaceChildren(head,
  h('section',{class:'om-stats'},
   h('div',{class:'om-stat'},h('strong',null,num(R.cov.length,0)),h('span',null,t('mahallada portfelingiz bor','махаллей с вашими объектами','mahallas where you already work')),h('small',null,t(`tanlangan ${num(R.inScope.length,0)} ta mahalladan`,`из ${num(R.inScope.length,0)} в выбранных регионах`,`of ${num(R.inScope.length,0)} in the selected regions`))),
   h('div',{class:'om-stat'},h('strong',null,num(R.gaps.length,0)),h('span',null,t('ehtiyoj ehtimoli bor, portfelda loyiha yo‘q','возможная потребность, в портфеле нет проекта','possible need, no project in this portfolio')),h('small',null,t(`1 km ichida < ${PJ.thr}%`,`в пределах 1 км < ${PJ.thr}%`,`within 1 km < ${PJ.thr}%`))),
   h('div',{class:'om-stat'},h('strong',null,num(ver.length,0)),h('span',null,t('yozuvni tekshirish kerak','записей нужно проверить','records to verify')),h('small',null,t('tasdiqlanmagan yoki topilmagan','не подтверждены или не найдены','unconfirmed or not found')))),
  h('section',{class:'om-panel'},h('div',{class:'om-sl-head'},h('h2',null,t('Qamrov xaritasi','Карта охвата','Coverage map')),
    h('div',{class:'om-sl-actions'},h('button',{type:'button',class:'om-btn om-btn-primary',onclick:exportGaps},t('Bo‘shliqlar hisoboti (CSV, uz/en)','Отчёт о пробелах (CSV, uz/en)','Gap report (CSV, uz/en)')),
     h('button',{type:'button',class:'om-btn',onclick:exportMatched},t('Bog‘langan ro‘yxatni saqlash','Сохранить сопоставленный список','Save matched list')))),
   h('div',{id:'pjMap',class:'om-sl-map',role:'img','aria-label':t('Portfel qamrovi xaritasi','Карта охвата портфеля','Portfolio coverage map')}),
   h('p',{class:'om-sl-legend'},h('i',{style:'background:#1D4E89'}),t('loyiha obyekti ','объект проекта ','project site '),h('i',{style:'background:#0F5A4A'}),t('portfeldagi mahalla ','махалля с проектом ','mahalla with a project '),h('i',{style:'background:#D97706'}),t('maktabga yetib borish past — portfelda loyiha qayd etilmagan','низкая доступность школ — в портфеле нет проекта','low school access — no project recorded in this portfolio'))),
  h('section',{class:'om-panel'},h('h2',null,t(`Tekshirish uchun joylar: ${R.gaps.length}`,`Места для проверки: ${R.gaps.length}`,`Places to investigate: ${R.gaps.length}`)),
   h('p',{class:'om-fine'},t('“Portfelda loyiha qayd etilmagan” faqat yuklangan ro‘yxatga tegishli: mahallada boshqa tashkilotlar yoki davlat dasturlari ishlayotgan bo‘lishi mumkin.','«В портфеле нет проекта» относится только к загруженному списку: в махалле могут работать другие организации или госпрограммы.','“No project recorded in this portfolio” describes the uploaded list only: other organisations or government programmes may work in the mahalla.')),
   table(R.gaps.slice(0,PJ.gapN),[[t('Mahalla','Махалля','Mahalla'),link],[t('1 km ichida','В пределах 1 км','Within 1 km'),r=>num(r.share,0)+'%'],[t('Bolalar 7–13 (taxm.)','Дети 7–13 (оц.)','Children 7–13 (est.)'),r=>r.kids==null?'—':num(r.kids,0)],[t('1 km dan uzoqda (taxm.)','Дальше 1 км (оц.)','Beyond 1 km (est.)'),r=>r.beyond==null?'—':h('strong',null,num(r.beyond,0))],[t('Ichidagi maktablar','Школ внутри','Schools inside'),r=>r.inside==null?'—':String(r.inside)],[t('Portfel','Портфель','Portfolio'),()=>h('span',{class:'om-pj-none'},t('Portfelda loyiha qayd etilmagan','В портфеле нет проекта','No project recorded in this portfolio'))]]),
   R.gaps.length>PJ.gapN?h('p',{class:'om-fine'},h('button',{type:'button',class:'om-btn om-btn-sm',onclick:()=>{PJ.gapN+=50;pjRenderReport()}},t('Yana 50 tasini ko‘rsatish','Показать ещё 50','Show 50 more')),' ',t(`${num(PJ.gapN,0)} / ${num(R.gaps.length,0)} ko‘rsatildi; to‘liq ro‘yxat CSV faylida.`,`Показано ${num(PJ.gapN,0)} из ${num(R.gaps.length,0)}; полный список — в CSV.`,`Showing ${num(PJ.gapN,0)} of ${num(R.gaps.length,0)}; the full list is in the CSV.`)):null),
  h('details',{class:'om-panel om-sl-alt'},h('summary',null,t(`Portfeldagi mahallalar (${R.cov.length})`,`Махалли с объектами портфеля (${R.cov.length})`,`Mahallas in your portfolio (${R.cov.length})`)),
   table(R.cov,[[t('Mahalla','Махалля','Mahalla'),link],[t('Obyektlar','Объекты','Sites'),r=>R.covered.get(r.id).map(x=>x.site+(x.status?' ('+x.status+')':'')).join('; ')],[t('1 km ichida','В пределах 1 км','Within 1 km'),r=>r.ok?num(r.share,0)+'%':t('baho yo‘q','нет оценки','no estimate')]])));
 pjDrawMap(R).catch(err=>console.warn(err));
}
async function pjDrawMap(R){
 const el=document.getElementById('pjMap');if(!el)return;
 if(!window.L)await new Promise((ok,err)=>{document.head.append(h('link',{rel:'stylesheet',href:'/assets/leaflet/leaflet.css'}));document.head.append(h('script',{src:'/assets/leaflet/leaflet.js',onload:ok,onerror:err}))});
 if(pjMap)pjMap.remove();pjMap=L.map(el,{scrollWheelZoom:false});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(pjMap);
 const pts=[];
 for(const r of R.gaps)if(r.lat!=null){L.circleMarker([r.lat,r.lon],{radius:5,color:'#fff',weight:1,fillColor:'#D97706',fillOpacity:.85}).bindTooltip(r.name+' · '+num(r.share,0)+'% · '+t('portfelda loyiha qayd etilmagan','в портфеле нет проекта','no project recorded in this portfolio')).addTo(pjMap);pts.push([r.lat,r.lon])}
 for(const r of R.cov)if(r.lat!=null){L.circleMarker([r.lat,r.lon],{radius:7,color:'#fff',weight:2,fillColor:'#0F5A4A',fillOpacity:.95}).bindTooltip(r.name+' · '+R.covered.get(r.id).map(x=>x.site).join(', ')).addTo(pjMap);pts.push([r.lat,r.lon])}
 const m=PJ.map;for(const r of PJ.rows){const lat=pjNum(m.lat!=null?r.src[m.lat]:null),lon=pjNum(m.lon!=null?r.src[m.lon]:null);if(lat!=null&&lon!=null)L.circleMarker([lat,lon],{radius:3.5,color:'#1D4E89',weight:1,fillColor:'#1D4E89',fillOpacity:1}).bindTooltip(r.site).addTo(pjMap)}
 if(pts.length)pjMap.fitBounds(pts,{padding:[30,30],maxZoom:11});else pjMap.setView([41.3,64.5],6);
}
function pjCaveats(){return h('section',{class:'om-panel'},h('h2',null,t('Bu hisobot nimani ko‘rsatadi','Что показывает этот отчёт','What this report shows')),h('ul',{class:'om-limits'},
 h('li',null,t('Bo‘shliq — tekshirish uchun joy, ehtiyoj isboti emas. Maktabga yetib borish modeli 10 438 ta Giga maktabi va OpenStreetMap yo‘l tarmog‘iga asoslangan.','Пробел — место для проверки, а не доказательство потребности. Модель доступности основана на 10 438 школах Giga и сети дорог OpenStreetMap.','A gap is a place to investigate, not proof of need. The access model uses 10,438 Giga schools and the OpenStreetMap road network.')),
 h('li',null,t('Mosliklar: ID (avvalgi eksport), koordinata (mahalla chegarasi ichida) yoki nom (tuman va hudud bilan). O‘xshash nom bo‘yicha topilganlar tasdiqlanmaguncha hisobotga “tekshirish kerak” bo‘lib kiradi.','Сопоставление: по ID (прошлый экспорт), координатам (внутри границы махалли) или названию (с районом и регионом). Найденные по похожему названию входят в отчёт как «нужно проверить», пока не подтверждены.','Matching: by ID (from an earlier export), coordinates (inside a mahalla boundary) or name (with district and region). Matches by similar name count as “to verify” until confirmed.')),
 h('li',null,t('Chegaralar 2025-yilgi birlashtirishdan oldingi; yangi rasmiy chegaralar e’lon qilinganda mosliklarni qayta tekshiring.','Границы — до укрупнения 2025 г.; после публикации новых официальных границ сопоставления стоит перепроверить.','Boundaries predate the 2025 consolidation; re-check matches when new official boundaries are published.'))))}
function render(){({project:renderProject,shortlist:renderShortlist,about:renderAbout,home:renderHome,warning:renderWarning,compare:renderCompare,method:renderMethod,kids:renderKids,district:renderDistrict,districts:renderDistricts,region:renderRegion,regions:renderRegions,data:renderData,news:renderNews,healthmap:renderHealthMap,schools:renderSchools})[PAGE]()}
async function main(){
 for(const b of document.querySelectorAll('.om-lang button'))b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('om-lang',lang)}catch{}chrome();render()});
 const g=Q.get('group');if(g&&GROUPS.some(x=>x[0]===g))group=g;
 // The home page needs the 9,471 names (~70 KB) only when someone starts typing in the search box.
 [M,NAMES,W]=await Promise.all([get('/assets/passport/meta.json'),['home','about','method','district','districts','region','regions','data','news','healthmap','shortlist'].includes(PAGE)?Promise.resolve(null):get('/assets/atlas/names.json'),PAGE==='warning'?get('/assets/passport/warning.json'):Promise.resolve(null)]);
 indexNames();
 if(!(sig>=-1&&sig<5))sig=-1;if(region&&!M.regions[region])region='';
 chrome();
 if(PAGE==='kids'){await loadKids();kSel=Q.get('m');kRegion=M.regions[Q.get('region')]?Q.get('region'):''}
 if(PAGE==='compare')await loadSelection();
 if(['home','method','district','districts','region','regions'].includes(PAGE))MC=await get('/assets/atlas/mahalla_count.json').catch(()=>null);
 if(['district','districts','region','regions','healthmap'].includes(PAGE)){D=await get('/assets/atlas/districts.json');if(PAGE==='healthmap')hmRegion=M.regions[Q.get('region')]?Q.get('region'):'';if(PAGE==='districts'){dKey=DL[Q.get('k')]?Q.get('k'):'population';dRegion=M.regions[Q.get('region')]?Q.get('region'):'';dQuery=Q.get('q')||'';dOgir=Q.get('ogir')==='1'}}
 if(PAGE==='schools')SP=await get('/assets/atlas/schools.json').catch(()=>null);
 if(PAGE==='shortlist')SL=await get('/assets/atlas/shortlist.json').catch(()=>null);
 if(PAGE==='news')NEWS=await get('/assets/changelog.json').catch(()=>null);
 if(PAGE==='data')CAT=await get('/api/datasets').catch(()=>null);
 if(PAGE==='home')HERO=await get('/assets/atlas/hero.json').catch(()=>HERO);
 render();
 window.OMG&&addEventListener('hashchange',()=>{if(PAGE==='method')renderMethod()})
}
main().catch(err=>{console.error(err);document.getElementById('app').replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi. Iltimos, sahifani qayta yuklang.','Не удалось загрузить данные. Пожалуйста, перезагрузите страницу.','The data could not be loaded. Please reload the page.')))});
})();
