'use strict';
// Early-warning screening (/ogohlantirish) and side-by-side comparison (/taqqoslash).
// Comparison logic follows the upstream compare.html draft: same benchmarks, scale rules and limits.
(function(){
const PAGE=document.body.dataset.page;
const LANGS=['uz','ru','en'];
const Q=new URLSearchParams(location.search);
let lang=Q.get('lang');
if(!LANGS.includes(lang)){try{lang=localStorage.getItem('om-lang')}catch{}}
if(!LANGS.includes(lang))lang='uz';
const LI=()=>LANGS.indexOf(lang), t=(uz,ru,en)=>[uz,ru,en][LI()], pick=a=>a[LI()];
const loc=()=>['uz-Latn-UZ','ru-RU','en-US'][LI()];
function h(tag,attrs,...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?'':v)}for(const c of kids.flat(Infinity))if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n}
const num=(v,d=1)=>new Intl.NumberFormat(lang==='uz'?'ru-RU':loc(),{maximumFractionDigits:d}).format(v);
const UNITS={people:['kishi','чел.','people'],days:['kun','дн.','days'],'days/year':['kun/yil','дн./год','days/year'],'mm/year':['mm/yil','мм/год','mm/year'],index:['','',''],'per 1000':['1000 kishiga','на 1000 чел.','per 1,000'],pp:['f.b.','п.п.','pp'],C:['°C','°C','°C'],m2:['m²','м²','m²'],'ug/m3':['µg/m³','мкг/м³','µg/m³'],km:['km','км','km'],UZS:['so‘m','сум','UZS'],'%':['%','%','%'],fraction:['%','%','%'],mm:['mm','мм','mm'],m:['m','м','m']};
function fmt(v,unit){if(v==null)return '—';const x=unit==='fraction'?v*100:v;const d=['people','UZS','m2','m'].includes(unit)?0:unit==='index'?3:Math.abs(x)>=100?0:1;const u=pick(UNITS[unit]||[unit,unit,unit]);return num(x,d)+(u?' '+u:'')}
const BADGE={official:['Rasmiy','Официальные','Official'],satellite:['Sun’iy yo‘ldosh','Спутник','Satellite'],model:['Model','Модель','Model'],scenario:['Ssenariy','Сценарий','Scenario'],experimental:['Eksperimental','Экспериментально','Experimental']};
const info=(key,label)=>window.OMG?OMG.button(key,label,lang):null;
const badge=k=>h('span',{class:'om-badge om-badge-'+k},pick(BADGE[k]));
function badgeKind(ind){if(ind.group==='future'||ind.evidence==='climate model ensemble')return 'scenario';if(ind.evidence==='official-source district context')return 'official';if(ind.evidence==='satellite-derived')return 'satellite';return 'model'}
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
 document.documentElement.lang=lang;
 for(const b of document.querySelectorAll('.om-lang button'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 const link=(href,label,active)=>h('a',{href,'aria-current':active?'page':null},label);
 document.getElementById('omNav').replaceChildren(
  link('/xarita?lang='+lang,t('Xarita','Карта','Map')),
  link('/mahalla/'+(tray[0]||'52')+'?lang='+lang,t('Mahalla pasporti','Паспорт махалли','Mahalla passport')),
  link('/bogchalar?lang='+lang,t('Bog‘chalar','Детские сады','Kindergartens'),PAGE==='kids'),
  link('/ogohlantirish?lang='+lang,t('Erta ogohlantirish','Раннее предупреждение','Early warning'),PAGE==='warning'),
  link('/taqqoslash?'+new URLSearchParams(tray.length?{lang,ids:tray.join(',')}:{lang}),t('Taqqoslash','Сравнение','Compare'),PAGE==='compare'),
  link('/metodologiya?lang='+lang,t('Metodologiya','Методология','Methodology'),PAGE==='method'),
  link('/malumotlar?lang='+lang,t('Ma’lumotlar','Данные','Data')));
 document.getElementById('omFoot').replaceChildren(h('p',null,t('Tadqiqot prototipi. Model va sun’iy yo‘ldosh baholari rasmiy mahalla statistikasi emas.','Исследовательский прототип. Модельные и спутниковые оценки не являются официальной статистикой махаллей.','Research prototype. Modelled and satellite estimates are not official mahalla statistics.'),' ',h('span',null,M.version)));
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
  h('section',{class:'om-hero'},h('h1',null,t('Qayerni birinchi navbatda tekshirish kerak?','Что проверить в первую очередь?','Where to look first?')),
   h('p',{class:'om-lead'},t('Beshta skrining signali bir nechta ekologik bosim to‘plangan mahallalarni ko‘rsatadi. Bu joyida tekshirish uchun ustuvorlik ro‘yxati — xavf ehtimoli yoki rasmiy reyting emas.','Пять сигналов скрининга показывают махалли, где накопилось несколько экологических нагрузок. Это список приоритетов для проверки на месте, а не вероятность риска или официальный рейтинг.','Five screening signals point to mahallas where several environmental pressures coincide. This is a list of places to check on the ground, not a risk probability or an official ranking.'))),
  cards,h('p',{class:'om-fine om-howto'},t('Signallar qanday hisoblanadi?','Как рассчитаны сигналы?','How are the signals calculated?'),info('signals',t('Skrining signallari','Сигналы скрининга','Screening signals')),' ',h('a',{href:'/metodologiya?lang='+lang+'#signals'},t('Metodologiya →','Методология →','Methodology →'))),h('div',{class:'om-warn-grid'},bars,list));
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
  oninput:e=>{const q=norm(e.target.value.trim());results.replaceChildren();if(q.length<2)return;const hits=[];
   for(const r of NAMES){if(hits.length>=8)break;if(norm(r[1]).includes(q)||norm(distName(r[2])).includes(q)||r[0]===q)hits.push(r)}
   results.replaceChildren(...hits.map(r=>h('button',{type:'button',role:'option',disabled:tray.includes(r[0]),onclick:async()=>{toggleTray(r[0]);await loadSelection();renderCompare();document.getElementById('omSearch')?.focus()}},h('strong',null,r[1]),h('span',null,distName(r[2])+' · '+regName(r[2])+' · ID '+r[0]))));
   if(!hits.length)results.append(h('p',{class:'om-fine'},t('Topilmadi','Не найдено','No matches')))},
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
  h('p',{class:'om-lead'},t('To‘rttagacha mahallani yonma-yon ko‘ring. Har bir qatorda eng yuqori va eng past qiymat belgilanadi; oxirgi ustun — respublika medianasi.','Сравните до четырёх махаллей. В каждой строке отмечены наибольшее и наименьшее значения; последний столбец — медиана по стране.','See up to four mahallas side by side. Each row marks the highest and lowest value; the last column is the national median.')));
 const picker=h('section',{class:'om-panel om-picker'},chips,searchBox(),
  peers.length&&tray.length<MAX?h('div',{class:'om-peers-row'},h('span',null,t('O‘xshash mahallalar:','Похожие махалли:','Similar mahallas:')),peers.map(p=>h('button',{type:'button',class:'om-btn om-btn-sm',onclick:async()=>{toggleTray(String(p[0]));await loadSelection();renderCompare()}},'+ '+p[2],h('small',null,' · '+distName(p[3]))))):null,
  h('div',{class:'om-filters'},h('button',{type:'button',class:'om-btn',onclick:e=>share(e.currentTarget),disabled:!C.length},t('Havolani ulashish','Поделиться ссылкой','Share link')),
   h('button',{type:'button',class:'om-btn',disabled:!C.length,onclick:csvCompare},'CSV'),
   C.length?h('a',{class:'om-btn',href:'/xarita?'+new URLSearchParams({lang,m:C[0].id})},t('Xaritada','На карте','On the map')):null,
   C.length?h('button',{type:'button',class:'om-btn',onclick:async()=>{tray=[];saveTray();C=[];renderCompare()}},t('Tozalash','Очистить','Clear')):null));
 if(!C.length){app.replaceChildren(head,picker,h('p',{class:'om-fine om-empty'},t('Mahalla qo‘shing yoki “Erta ogohlantirish” ro‘yxatidan tanlang.','Добавьте махаллю или выберите из списка «Раннее предупреждение».','Add a mahalla, or pick some from the early-warning list.')));return}
 const tabs=h('div',{class:'om-seg om-seg-wrap',role:'group','aria-label':t('Bo‘lim','Раздел','Section')},GROUPS.map(([k,lab])=>h('button',{type:'button','aria-pressed':String(group===k),onclick:()=>{group=k;renderCompare()}},pick(lab))));
 const rows=[];
 M.indicators.forEach((ind,i)=>{if(group!=='all'&&ind.group!==group)return;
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
     v!=null&&p!=null&&ind.group!=='district'?h('small',null,t(`${p}-persentil`,`${p}-й процентиль`,`${p}th pct.`)):null,
     ind.stratified?h('small',null,x.row[4]+' m'):null,
     v!=null&&v===hi?h('span',{class:'om-sr'},t('eng yuqori','наибольшее','highest')):null,v!=null&&v===lo?h('span',{class:'om-sr'},t('eng past','наименьшее','lowest')):null)}),
   h('td',{class:'om-nat'},nat?fmt(nat[2],ind.unit):'—',nat?h('small',null,'n='+num(nat[5],0)):null)))});
 const sigRow=h('tr',{class:'om-sigrow'},h('th',{scope:'row'},h('span',{class:'om-ind'},t('Erta ogohlantirish signallari','Сигналы раннего предупреждения','Early-warning signals')),h('span',{class:'om-ind-meta'},badge('experimental'))),
  ...C.map(x=>h('td',null,dots(x.row[7]))),h('td',{class:'om-nat'},'—'));
 const table=h('table',{class:'om-table om-compare'},
  h('thead',null,h('tr',null,h('th',{scope:'col'},t('Ko‘rsatkich','Показатель','Indicator')),...C.map(x=>h('th',{scope:'col'},h('a',{href:'/mahalla/'+x.id+'?lang='+lang},x.row[0]),h('small',null,distName(x.code)+' · '+regName(x.code)))),h('th',{scope:'col'},t('Respublika medianasi','Медиана по стране','National median')))),
  h('tbody',null,sigRow,rows));
 app.replaceChildren(head,picker,h('section',{class:'om-panel'},tabs,h('div',{class:'om-scroll'},table),
  h('p',{class:'om-fine'},t('Belgilar: ▲ eng yuqori, ▼ eng past qiymat (yaxshi yoki yomon degani emas). Tuman ko‘rsatkichlari bir tumandagi mahallalar uchun bir xil.','Метки: ▲ наибольшее, ▼ наименьшее значение (не «хорошо» или «плохо»). Районные показатели одинаковы для махаллей одного района.','Marks: ▲ highest, ▼ lowest value (not good or bad). District indicators are identical for mahallas in the same district.'))));
}
function csvCompare(){
 const rows=[['indicator','unit','period',...C.map(x=>x.row[0]+' ('+x.id+')'),'national_median']];
 M.indicators.forEach((ind,i)=>{const s=ind.stratified?String(C[0].row[4]):'all',nat=M.dist[i+'|'+s+'|N'];rows.push([pick(ind.label),ind.unit,ind.period,...C.map(x=>x.row[1][i]),nat?nat[2]:''])});
 download('ochiq-mahalla_compare_'+C.map(x=>x.id).join('-')+'.csv',rows);
}

// ================= methodology =================
const SRC_ORDER=['siat','ghsl','worldpop','era5','chirps','modis','landsat','sentinel2','terraclimate','merra2','cmip6','aqueduct','jrcflood','osm','soato','hisob','project'];
function methodEntry(key,label,kind){const G=window.OMG;if(!G||!G.has(key))return null;
 return h('article',{class:'om-def',id:key},h('h3',null,label,' ',badge(kind)),h('dl',null,G.body(key,lang)))}
function renderMethod(){
 document.title=t('Metodologiya','Методология','Methodology')+' · Ochiq Mahalla';chrome();setUrl({});
 const G=window.OMG,app=document.getElementById('app');
 const groups=[['demo',t('Aholi','Население','Population')],['kids',t('Bog‘chalar','Детские сады','Kindergartens')],['services',t('Xizmatlarga yetib borish','Доступность услуг','Access to services')],['env',t('Harorat va o‘simlik','Температура и растительность','Heat & vegetation')],['climate',t('Iqlim va suv','Климат и вода','Climate & water')],['hazard',t('Xavf omillari','Факторы риска','Hazards')],['district',t('Tuman iqtisodiyoti','Экономика района','District economy')],['future',t('2035 ssenariylari','Сценарии 2035','2035 scenarios')],['warning',t('Erta ogohlantirish','Раннее предупреждение','Early warning')]];
 const byGroup={};const add=(g,key,label,kind)=>{(byGroup[g]=byGroup[g]||[]).push([key,label,kind])};
 add('demo','wp_pop',t('Aholi soni (WorldPop), 2015–2030','Население (WorldPop), 2015–2030','Population (WorldPop), 2015–2030'),'model');
 add('demo','wp_density',t('Aholi zichligi','Плотность населения','Population density'),'model');
 M.indicators.forEach(ind=>add(ind.group==='alt'?'env':ind.group,ind.key,pick(ind.label),badgeKind(ind)));
 add('climate','rain_mm',t('Yillik yog‘in, 2021–2025','Годовые осадки, 2021–2025','Annual rainfall, 2021–2025'),'model');
 add('kids','kg_children',t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'),'model');
 add('kids','kg_coverage',t('Maktabgacha ta’lim bilan qamrov','Охват дошкольным образованием','Preschool coverage'),'official');
 add('kids','kg_points',t('Xaritadagi bog‘chalar','Детские сады на карте','Mapped kindergartens'),'experimental');
 add('services','svc',t('Maktab, bog‘cha, tibbiy punkt, shifoxona, avtobus bekatigacha piyoda yetish','Пешая доступность школ, садов, медпунктов, больниц, остановок','Walking access to schools, kindergartens, clinics, hospitals and bus stops'),'experimental');
 add('warning','signals',t('Beshta skrining signali','Пять сигналов скрининга','Five screening signals'),'experimental');
 const toc=h('nav',{class:'om-toc','aria-label':t('Mundarija','Содержание','Contents')},groups.filter(([g])=>byGroup[g]).map(([g,lab])=>h('a',{href:'#g-'+g},lab)),h('a',{href:'#sources'},t('Manbalar','Источники','Sources')),h('a',{href:'#limits'},t('Cheklovlar','Ограничения','Limitations')));
 const evid=h('section',{class:'om-panel',id:'evidence'},h('h2',null,t('Ma’lumot turlari (belgilar)','Типы данных (метки)','Evidence types (badges)')),
  h('ul',{class:'om-evid'},['official','satellite','model','scenario','experimental'].map(k=>h('li',null,badge(k),' ',pick(G.evidence[k])))));
 const sections=groups.filter(([g])=>byGroup[g]).map(([g,lab])=>h('section',{class:'om-panel',id:'g-'+g},h('h2',null,lab),h('div',{class:'om-defs'},byGroup[g].map(([k,l,kind])=>methodEntry(k,l,kind)))));
 const sources=h('section',{class:'om-panel',id:'sources'},h('h2',null,t('Manbalar','Источники','Sources')),
  h('ul',{class:'om-srclist'},SRC_ORDER.map(k=>h('li',null,h('a',{href:G.sources[k][1],target:'_blank',rel:'noopener'},G.sources[k][0])))),
  h('p',{class:'om-fine'},t('Har bir ko‘rsatkich kartasida arxiv fayli va SHA-256 nazorat yig‘indisi ko‘rsatiladi (“Manba va cheklovlar”).','В карточке каждого показателя указаны архив и контрольная сумма SHA-256 («Источник и ограничения»).','Each indicator card lists the source archive and its SHA-256 checksum (“Source & limitations”).')));
 const limits=h('section',{class:'om-panel',id:'limits'},h('h2',null,t('Asosiy cheklovlar','Главные ограничения','Key limitations')),
  h('ul',{class:'om-limits'},[
   t('Xaritada 9 471 ta mahalla poligoni bor; SIAT 2026-yil uchun 8 994 ta mahallani qayd etadi. Chegaralar rasmiy emas.','На карте 9 471 полигон махаллей; SIAT за 2026 г. указывает 8 994 махалли. Границы не официальные.','The map has 9,471 mahalla polygons; SIAT reports 8,994 mahallas for 2026. Boundaries are not official.'),
   t('Chegara tekshiruvi: 660 juft poligon kamida 5% ga ustma-ust tushadi (993 mahalla, ~10%); 172 juftda bir poligon ikkinchisining deyarli to‘liq ichida. Bunday joylarda aholi va boshqa yig‘indilar ikki marta hisoblanadi. Tegishli pasportlarda ogohlantirish bor; tuzatish tadqiqot bosqichida qilinadi.','Проверка границ: 660 пар полигонов перекрываются не менее чем на 5% (993 махалли, ~10%); в 172 парах один полигон почти целиком внутри другого. Там население и другие суммы учитываются дважды. В паспортах есть предупреждение; исправление — на этапе исследования.','Boundary check: 660 pairs of polygons overlap by 5% or more (993 mahallas, ~10%); in 172 pairs one polygon lies almost entirely inside the other. There, population and other totals are counted twice. Affected passports carry a warning; the fix belongs in the research pipeline.'),
   t('Mahalla aholisi — model bahosi (GHSL, WorldPop), rasmiy hisob emas.','Население махалли — модельная оценка (GHSL, WorldPop), не официальный учёт.','Mahalla population is modelled (GHSL, WorldPop), not an official count.'),
   t('Ikki aholi modeli tumanlar bo‘yicha rasmiy jamidan farq qiladi: GHSL tumanlarning 70% ida ±25% ichida (Toshkentning yangi ko‘p qavatli janubiy tumanlarida 3–5 baravar ko‘p), WorldPop esa atigi 30% ida. Shuning uchun yillik qator va bog‘cha bahosi rasmiy tuman jamiga bog‘langan.','Обе модели населения расходятся с официальными итогами районов: GHSL в пределах ±25% в 70% районов (в новых многоэтажных южных районах Ташкента завышение в 3–5 раз), WorldPop — лишь в 30%. Поэтому годовой ряд и оценка по детсадам привязаны к официальным итогам районов.','Both population models diverge from official district totals: GHSL is within ±25% in 70% of districts (3–5 times too high in Tashkent’s new high-rise southern districts), WorldPop in only 30%. The annual series and the kindergarten estimate are therefore anchored to official district totals.'),
   t('Tuman ko‘rsatkichlari (ishsizlik, ish haqi va h.k.) tumandagi barcha mahallalarga bir xil beriladi.','Районные показатели (безработица, зарплата и т.д.) одинаковы для всех махаллей района.','District indicators (unemployment, wages, etc.) are the same for every mahalla in the district.'),
   t('Iqlim ma’lumotlari yirik kataklarda (5–50 km) — mahalla ichidagi farqni ko‘rsatmaydi.','Климатические данные — на крупной сетке (5–50 км), внутримахаллинские различия не видны.','Climate data are on coarse grids (5–50 km) and cannot show differences within a mahalla.'),
   t('Muassasalar ro‘yxati (OpenStreetMap) to‘liq emas; xizmatlarga yetib borish eksperimental.','Перечень учреждений (OpenStreetMap) неполный; доступность услуг — экспериментальная.','Facility lists (OpenStreetMap) are incomplete; service access is experimental.'),
   t('Signallar — tekshirish uchun ro‘yxat, xavf ehtimoli yoki reyting emas.','Сигналы — список для проверки, а не вероятность риска или рейтинг.','Signals are a shortlist to check, not a risk probability or ranking.')].map(x=>h('li',null,x))),
  h('p',{class:'om-fine'},t('Yangilanish: har bir ma’lumot yangilanishi GitHub’dagi “release gate” tekshiruvidan o‘tadi va qo‘lda ko‘rib chiqiladi.','Обновление: каждое обновление данных проходит проверку «release gate» на GitHub и ручной просмотр.','Updates: every data refresh passes the GitHub release gate and a manual review.'),' ',h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla/blob/main/PIPELINE.md',target:'_blank',rel:'noopener'},'PIPELINE.md')));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Metodologiya va ko‘rsatkichlar','Методология и показатели','Methodology and indicators')),
  h('p',{class:'om-lead'},t('Har bir ko‘rsatkich nima, qanday hisoblangan, nima uchun kerak, xalqaro miqyosda qanday ishlatiladi va manbasi qayerda — qisqacha.','Коротко о каждом показателе: что это, как рассчитано, зачем нужно, как применяется в мире и откуда данные.','For every indicator, briefly: what it is, how it is calculated, what it is for, how it is used internationally, and where the data come from.'))),
  toc,evid,...sections,sources,limits);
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
 let detail=h('p',{class:'om-fine'},t('Mahallani qidiring yoki ro‘yxatdan tanlang.','Найдите махаллю или выберите из списка.','Search for a mahalla or pick one from the list.'));
 if(kSel&&BYID.has(kSel)){const idx=NAMES.findIndex(r=>r[0]===kSel),r=NAMES[idx],k=K.rows[idx];
  const near=KPTS.map(p=>[km(k[2],k[3],p[0],p[1]),p]).sort((a,b)=>a[0]-b[0]).slice(0,5);
  detail=h('div',{class:'om-kdetail'},h('h3',null,h('a',{href:'/mahalla/'+r[0]+'?lang='+lang},r[1]),h('small',null,distName(r[2])+' · '+regName(r[2]))),
   k[4]?h('p',{class:'om-warnline'},t('Diqqat: bu poligon aholisi juda katta (25 000+) — chegara xatosi bo‘lishi mumkin, baho ishonchsiz.','Внимание: население полигона очень большое (25 000+) — вероятна ошибка границ, оценка ненадёжна.','Warning: this polygon’s population is very large (25,000+) — likely a boundary error; the estimate is unreliable.')):null,
   h('div',{class:'om-stats om-stats-sm'},stat('≈'+num(k[0]??0,0),t('3–5 yoshli bola','детей 3–5 лет','children aged 3–5'),badge('model')),
    stat(k[1]==null?'—':num(k[1],0)+'%',t('uylar bog‘chagacha piyoda masofada','домов в пешей доступности сада','homes within walking distance'),badge('experimental')),
    stat(near.length?num(near[0][0],1)+' km':'—',t('eng yaqin xaritalangan bog‘chagacha','до ближайшего сада на карте','to nearest mapped kindergarten'),badge('experimental'))),
   h('h4',null,t('Yaqin xaritalangan bog‘chalar (OSM, to‘liq emas)','Ближайшие сады на карте (OSM, неполно)','Nearest mapped kindergartens (OSM, incomplete)'),info('kg_points',t('Xaritadagi bog‘chalar','Сады на карте','Mapped kindergartens'))),
   h('ul',{class:'om-near'},near.map(([d,p])=>h('li',null,h('span',null,p[3]||p[5]||t('Nomsiz','Без названия','Unnamed')),h('b',null,num(d,1)+' km')))),
   h('div',{class:'om-filters'},h('a',{class:'om-btn om-btn-primary',href:'/xarita?lang='+lang+'&layer=kg_children&m='+r[0]},t('Xaritada ko‘rish','Показать на карте','Show on map')),h('a',{class:'om-btn',href:'/mahalla/'+r[0]+'?lang='+lang},t('Pasport','Паспорт','Passport'))))}
 const search=h('div',{class:'om-search'},h('input',{type:'search',id:'kSearch',autocomplete:'off',placeholder:t('Mahalla nomi…','Название махалли…','Mahalla name…'),'aria-label':t('Mahalla qidirish','Поиск махалли','Search mahalla'),
  oninput:e=>{const q=norm(e.target.value.trim()),res=document.getElementById('kRes');res.replaceChildren();if(q.length<2)return;const hits=NAMES.filter(r=>norm(r[1]).includes(q)).slice(0,8);
   res.replaceChildren(...hits.map(r=>h('button',{type:'button',onclick:()=>{kSel=r[0];renderKids()}},h('strong',null,r[1]),h('span',null,distName(r[2])+' · '+regName(r[2])))))}}),h('div',{class:'om-results',id:'kRes'}));
 const local=h('section',{class:'om-panel',id:'kSel'},h('div',{class:'om-panel-head'},h('h2',null,t('Mahalla darajasida: talab qayerda katta?','На уровне махалли: где спрос выше?','Mahalla level: where is demand highest?'),info('kg_children',t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'))),
   h('p',null,t(`3–5 yoshli bolalar: tumanlar bo‘yicha rasmiy son (SIAT, 2026; jami ${num(K.total,0)}), mahallalarga aholi ulushi bo‘yicha taqsimlangan. Bu talab; taklif (o‘rinlar) mahalla bo‘yicha ochiq emas.`,`Дети 3–5 лет: официальное число по районам (SIAT, 2026; всего ${num(K.total,0)}), распределено по махаллям по доле населения. Это спрос; предложение (места) по махаллям не опубликовано.`,`Children aged 3–5: official district counts (SIAT, 2026; ${num(K.total,0)} in total), allocated to mahallas by population share. This is demand; supply (places) is not published by mahalla.`))),
  h('div',{class:'om-kids-grid'},h('div',null,h('div',{class:'om-filters'},regionSel),h('h3',null,t('Eng ko‘p bolali 15 mahalla','15 махаллей с наибольшим числом детей','15 mahallas with the most children')),topList,h('p',{class:'om-fine'},t(`Aholisi 25 000 dan oshgan ${flagged} ta poligon ro‘yxatga kiritilmagan: bitta mahalla uchun ehtimoldan yiroq.`,`${flagged} полигонов с населением свыше 25 000 исключены: маловероятно для одной махалли.`,`${flagged} polygons above 25,000 residents are left out: implausible for a single mahalla.`))),h('div',null,search,detail)));
 const need=h('section',{class:'om-panel om-need'},h('h2',null,t('Ortiqcha to‘lishni mahalla bo‘yicha ko‘rsatish uchun nima kerak?','Что нужно, чтобы показать перегрузку по махаллям?','What would show overcrowding mahalla by mahalla?')),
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
   h('p',null,h('a',{href:'https://siat.stat.uz/',target:'_blank',rel:'noopener'},t('SIAT, Statistika qo‘mitasi (ma’lumot to‘plami 767)','SIAT, Комитет по статистике (набор 767)','SIAT, Statistics Committee (dataset 767)')),' · ',t('3–7 yoshli bolalar ulushi, %','доля детей 3–7 лет, %','share of children aged 3–7, %'))),
  h('div',{class:'om-kids-grid'},h('div',null,regBars,h('p',{class:'om-fine'},t('Qizil chiziq — 2026 maqsadi (78%). Hududni bosing — mahallalar ro‘yxati shu hududga filtrlanadi.','Красная черта — цель 2026 г. (78%). Нажмите на регион, чтобы отфильтровать список махаллей.','The red mark is the 2026 target (78%). Click a region to filter the mahalla list.'))),
   h('div',null,trend,h('p',{class:'om-fine'},t('SIAT 2025-yil uchun barcha hududlarda o‘rinlar sonini bolalar soniga teng ko‘rsatadi, shuning uchun rasmiy ma’lumotdan to‘lish darajasini hisoblab bo‘lmaydi.','SIAT за 2025 г. показывает число мест равным числу детей во всех регионах, поэтому загрузку по официальным данным рассчитать нельзя.','For 2025 SIAT reports places equal to enrolment in every region, so utilisation cannot be computed from official data.')))));
 app.replaceChildren(h('section',{class:'om-hero'},h('h1',null,t('Bog‘chalar: joy yetishmasligi','Детские сады: нехватка мест','Kindergartens: the shortage of places')),
  h('p',{class:'om-lead'},t('Qancha bola navbatda, qamrov qayerda past va qaysi mahallalarda talab katta. Rasmiy raqamlar manbasi bilan; mahalla bahosi — model.','Сколько детей ждут места, где охват ниже и в каких махаллях спрос выше. Официальные цифры — с источником; оценки по махаллям — модель.','How many children are waiting, where coverage is lowest and which mahallas have the most demand. Official figures with sources; mahalla estimates are modelled.'))),
  national,regional,local,need);
}


// ================= home =================
const ICON={map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14"/>',passport:'<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 17h8"/>',kids:'<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><path d="M4 20v-4a4 4 0 0 1 8 0v4 M12 20v-4a4 4 0 0 1 8 0v4"/>',
 warn:'<path d="M12 3l10 18H2z M12 10v5 M12 18v.5"/>',compare:'<path d="M4 20V10 M10 20V4 M16 20v-8 M22 20H2"/>',method:'<path d="M5 4h11l3 3v13H5z M9 10h7 M9 14h7 M9 18h4"/>'};
const icon=k=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=ICON[k];return s};
function renderHome(){
 document.title='Ochiq Mahalla — '+t('O‘zbekiston mahallalari ochiq ma’lumotlari','открытые данные махаллей Узбекистана','open data on Uzbekistan’s mahallas');chrome();setUrl({});
 const app=document.getElementById('app');const W=window.OMG;
 const results=h('div',{class:'om-results',role:'listbox'});
 const go=r=>{location.href='/mahalla/'+r[0]+'?lang='+lang};
 const input=h('input',{type:'search',id:'homeSearch',autocomplete:'off',placeholder:t('Mahallangiz yoki tumaningiz nomi…','Название вашей махалли или района…','Your mahalla or district…'),'aria-label':t('Mahalla qidirish','Поиск махалли','Search mahalla'),
  oninput:e=>{const q=norm(e.target.value.trim());results.replaceChildren();if(q.length<2)return;const hits=[];
   for(const r of NAMES){if(hits.length>=8)break;if(norm(r[1]).includes(q))hits.push(r)}
   if(hits.length<8)for(const r of NAMES){if(hits.length>=8)break;if(!hits.includes(r)&&norm(distName(r[2])).includes(q))hits.push(r)}
   results.replaceChildren(...hits.map(r=>h('button',{type:'button',role:'option',onclick:()=>go(r)},h('strong',null,r[1]),h('span',null,distName(r[2])+' · '+regName(r[2])))));
   if(!hits.length)results.append(h('p',{class:'om-fine'},t('Topilmadi','Не найдено','No matches')))},
  onkeydown:e=>{if(e.key==='Enter'){const b=results.querySelector('button');b&&b.click()}}});
 const br=HERO.breaks,cls=['#1f4d42','#2f6a55','#4c9468','#8fca78','#dff58e'];
 const legend=h('div',{class:'om-hero-legend'},h('span',null,t('Aholi zichligi, kishi/km²','Плотность, чел./км²','People per km²')),
  h('ul',null,cls.map((c,i)=>h('li',null,h('i',{style:'background:'+c}),i===0?'<'+num(br[0],0):i===4?'≥'+num(br[3],0):num(br[i-1],0)+'–'+num(br[i],0)))));
 const hero=h('section',{class:'om-home-hero'},
  h('div',{class:'om-home-copy'},h('p',{class:'om-kicker'},t('9 471 mahalla · 14 hudud · ochiq ma’lumot','9 471 махалля · 14 регионов · открытые данные','9,471 mahallas · 14 regions · open data')),
   h('h1',null,t('Har bir mahalla — raqamlarda va xaritada','Каждая махалля — в цифрах и на карте','Every mahalla, in numbers and on the map')),
   h('p',{class:'om-lead'},t('Aholi, issiqlik, o‘simlik, suv, xavf omillari va xizmatlar — mahalla darajasida, manbasi va izohi bilan.','Население, жара, зелень, вода, риски и услуги — на уровне махалли, с источниками и пояснениями.','Population, heat, greenery, water, hazards and services — mahalla by mahalla, with sources and explanations.')),
   h('div',{class:'om-search om-home-search'},input,results),
   h('div',{class:'om-home-actions'},h('a',{class:'om-btn om-btn-lime',href:'/xarita?lang='+lang},t('Xaritani ochish →','Открыть карту →','Open the map →')),
    h('a',{class:'om-btn om-btn-ghost',href:'/metodologiya?lang='+lang},t('Ma’lumotlar qayerdan?','Откуда данные?','Where the data come from')))),
  h('a',{class:'om-home-map',href:'/xarita?lang='+lang+'&layer=wp_density',title:t('Xaritada ochish','Открыть на карте','Open on the map')},
   h('img',{src:'/assets/atlas/hero.svg',alt:t('O‘zbekiston mahallalari aholi zichligi bo‘yicha','Махалли Узбекистана по плотности населения','Uzbekistan’s mahallas by population density'),width:'1000',height:'651'}),legend));
 const sig=M.signals;
 const stats=h('section',{class:'om-home-stats'},[
  [num(NAMES.length,0),t('mahalla xaritada','махаллей на карте','mahallas mapped')],
  ['42',t('xarita qatlami','слоя карты','map layers')],
  [String(SRC_ORDER.length-1),t('ma’lumot manbasi','источников данных','data sources')],
  [num(sig[1].count,0),t('mahallada barqaror signal','махаллей с устойчивым сигналом','mahallas with a robust signal')],
  ['1,7 '+t('mln','млн','mn'),t('bola bog‘cha navbatida','детей в очереди в сады','children waiting for kindergarten')]].map(([n,l])=>h('div',null,h('strong',null,n),h('span',null,l))));
 const card=(k,href,title,desc,fact)=>h('a',{class:'om-home-card',href},h('span',{class:'om-home-icon'},icon(k)),h('h2',null,title),h('p',null,desc),fact?h('small',null,fact):null);
 const cards=h('section',{class:'om-home-cards'},
  card('map','/xarita?lang='+lang,t('Milliy xarita','Национальная карта','National map'),t('42 qatlam, mahalla/tuman/hudud darajasi, 2015–2030 yillar bo‘yicha o‘zgarish.','42 слоя, уровни махалли/района/региона, динамика 2015–2030.','42 layers by mahalla, district or region, with change over 2015–2030.')),
  card('passport','/mahalla/'+(tray[0]||'52')+'?lang='+lang,t('Mahalla pasporti','Паспорт махалли','Mahalla passport'),t('Bitta mahalla haqida hammasi: tuman, hudud va respublika bilan solishtirish, o‘xshash mahallalar, PDF.','Всё об одной махалле: сравнение с районом, регионом и страной, похожие махалли, PDF.','Everything on one mahalla: compared with its district, region and country, similar mahallas, PDF.')),
  card('kids','/bogchalar?lang='+lang,t('Bog‘chalar','Детские сады','Kindergartens'),t('Navbat, qamrov va qaysi mahallalarda bolalar ko‘p.','Очередь, охват и где больше всего детей.','Queues, coverage and where the children are.'),t('Qamrov 73,5% — maqsad 78%','Охват 73,5% — цель 78%','Coverage 73.5% vs 78% target')),
  card('warn','/ogohlantirish?lang='+lang,t('Erta ogohlantirish','Раннее предупреждение','Early warning'),t('Bir nechta ekologik bosim to‘plangan mahallalar — joyida tekshirish uchun.','Махалли с несколькими экологическими нагрузками — для проверки на месте.','Mahallas where several environmental pressures coincide — to check on the ground.'),t(`${num(sig[0].count,0)} mahallada kamida ikki bosim`,`${num(sig[0].count,0)} махаллей с двумя и более нагрузками`,`${num(sig[0].count,0)} mahallas with 2+ pressures`)),
  card('compare','/taqqoslash?lang='+lang,t('Taqqoslash','Сравнение','Compare'),t('To‘rttagacha mahallani yonma-yon: har bir ko‘rsatkich va respublika medianasi.','До четырёх махаллей рядом: каждый показатель и медиана по стране.','Up to four mahallas side by side, against the national median.')),
  card('method','/metodologiya?lang='+lang,t('Metodologiya','Методология','Methodology'),t('Har bir ko‘rsatkich: nima, qanday hisoblangan, xalqaro ta’rif va manba.','Каждый показатель: что это, как рассчитан, международное определение и источник.','Every indicator: what it is, how it is calculated, its international definition and source.')));
 const about=h('section',{class:'om-home-about'},
  h('div',null,h('h2',null,t('Ochiq','Открыто','Open')),h('p',null,t('Barcha ma’lumotlar ochiq manbalardan, kodi GitHub’da. Jadval, Excel va PDF yuklab olish mumkin.','Все данные из открытых источников, код на GitHub. Таблицы, Excel и PDF можно скачать.','Everything comes from open sources, with the code on GitHub. Tables, Excel and PDF are downloadable.')),h('a',{href:'https://github.com/Sobirbe/ochiq-mahalla',target:'_blank',rel:'noopener'},'GitHub →')),
  h('div',null,h('h2',null,t('Tekshiriladigan','Проверяемо','Checkable')),h('p',null,t('Har bir raqam yonida ⓘ izoh, manba va ma’lumot turi belgisi bor: rasmiy, sun’iy yo‘ldosh, model, ssenariy yoki eksperimental.','Рядом с каждым числом — пояснение ⓘ, источник и тип данных: официальные, спутник, модель, сценарий или эксперимент.','Every number has an ⓘ note, its source and an evidence badge: official, satellite, model, scenario or experimental.')),h('a',{href:'/metodologiya?lang='+lang},t('Metodologiya →','Методология →','Methodology →'))),
  h('div',null,h('h2',null,t('Tadqiqot prototipi','Исследовательский прототип','A research prototype')),h('p',null,t('Model va sun’iy yo‘ldosh baholari rasmiy mahalla statistikasi o‘rnini bosmaydi. Mahalla chegaralari rasmiy emas.','Модельные и спутниковые оценки не заменяют официальную статистику махаллей. Границы махаллей не официальные.','Modelled and satellite estimates do not replace official mahalla statistics. Mahalla boundaries are not official.')),h('a',{href:'/metodologiya?lang='+lang+'#limits'},t('Cheklovlar →','Ограничения →','Limitations →'))));
 app.replaceChildren(hero,stats,cards,about);
}
let HERO={breaks:[0,0,0,0]};

function render(){({home:renderHome,warning:renderWarning,compare:renderCompare,method:renderMethod,kids:renderKids})[PAGE]()}
async function main(){
 for(const b of document.querySelectorAll('.om-lang button'))b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('om-lang',lang)}catch{}chrome();render()});
 const g=Q.get('group');if(g&&GROUPS.some(x=>x[0]===g))group=g;
 [M,NAMES,W]=await Promise.all([get('/assets/passport/meta.json'),get('/assets/atlas/names.json'),PAGE==='warning'?get('/assets/passport/warning.json'):Promise.resolve(null)]);
 BYID=new Map(NAMES.map(r=>[r[0],r]));
 regionTotals={};for(const r of NAMES){const k=M.districts[r[2]][1];regionTotals[k]=(regionTotals[k]||0)+1}
 if(!(sig>=-1&&sig<5))sig=-1;if(region&&!M.regions[region])region='';
 chrome();
 if(PAGE==='kids'){await loadKids();kSel=Q.get('m');kRegion=M.regions[Q.get('region')]?Q.get('region'):''}
 if(PAGE==='compare')await loadSelection();
 if(PAGE==='home')HERO=await get('/assets/atlas/hero.json').catch(()=>HERO);
 render();
 window.OMG&&addEventListener('hashchange',()=>{if(PAGE==='method')renderMethod()})
}
main().catch(err=>{console.error(err);document.getElementById('app').replaceChildren(h('p',{class:'om-note'},t('Ma’lumot yuklanmadi. Sahifani yangilang.','Не удалось загрузить данные. Обновите страницу.','Data did not load. Please refresh.')))});
})();
