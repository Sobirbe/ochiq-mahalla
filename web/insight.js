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
const num=(v,d=1)=>new Intl.NumberFormat(loc(),{maximumFractionDigits:d}).format(v);
const UNITS={people:['kishi','чел.','people'],days:['kun','дн.','days'],'days/year':['kun/yil','дн./год','days/year'],'mm/year':['mm/yil','мм/год','mm/year'],index:['','',''],'per 1000':['1000 kishiga','на 1000 чел.','per 1,000'],pp:['f.b.','п.п.','pp'],C:['°C','°C','°C'],m2:['m²','м²','m²'],'ug/m3':['µg/m³','мкг/м³','µg/m³'],km:['km','км','km'],UZS:['so‘m','сум','UZS'],'%':['%','%','%'],fraction:['%','%','%'],mm:['mm','мм','mm'],m:['m','м','m']};
function fmt(v,unit){if(v==null)return '—';const x=unit==='fraction'?v*100:v;const d=['people','UZS','m2','m'].includes(unit)?0:unit==='index'?3:Math.abs(x)>=100?0:1;const u=pick(UNITS[unit]||[unit,unit,unit]);return num(x,d)+(u?' '+u:'')}
const BADGE={official:['Rasmiy','Официальные','Official'],satellite:['Sun’iy yo‘ldosh','Спутник','Satellite'],model:['Model','Модель','Model'],scenario:['Ssenariy','Сценарий','Scenario'],experimental:['Eksperimental','Экспериментально','Experimental']};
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
  link('/ogohlantirish?lang='+lang,t('Erta ogohlantirish','Раннее предупреждение','Early warning'),PAGE==='warning'),
  link('/taqqoslash?'+new URLSearchParams(tray.length?{lang,ids:tray.join(',')}:{lang}),t('Taqqoslash','Сравнение','Compare'),PAGE==='compare'),
  link('/?lang='+lang,t('Ma’lumotlar','Данные','Data')));
 document.getElementById('omFoot').replaceChildren(h('p',null,t('Tadqiqot prototipi. Model va sun’iy yo‘ldosh baholari rasmiy mahalla statistikasi emas.','Исследовательский прототип. Модельные и спутниковые оценки не являются официальной статистикой махаллей.','Research prototype. Modelled and satellite estimates are not official mahalla statistics.'),' ',h('span',null,'v'+M.version)));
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
  cards,h('div',{class:'om-warn-grid'},bars,list));
 renderTray();
}
function renderTray(){
 let bar=document.getElementById('omTray');
 if(!tray.length){bar&&bar.remove();return}
 if(!bar){bar=h('aside',{id:'omTray',class:'om-tray','aria-label':t('Taqqoslash ro‘yxati','Список сравнения','Comparison list')});document.body.append(bar)}
 bar.replaceChildren(h('span',{class:'om-tray-title'},t('Taqqoslash','Сравнение','Compare')+` ${tray.length}/${MAX}`),
  h('div',{class:'om-chips'},tray.map(id=>h('span',{class:'om-chip'},BYID.get(id)?.[1]||id,h('button',{type:'button','aria-label':t('Olib tashlash','Убрать','Remove'),onclick:()=>{toggleTray(id);PAGE==='warning'?renderWarning():renderCompare()}},'×')))),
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
   h('th',{scope:'row'},h('span',{class:'om-ind'},pick(ind.label)),h('span',{class:'om-ind-meta'},badge(badgeKind(ind)),' ',ind.period),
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

async function main(){
 for(const b of document.querySelectorAll('.om-lang button'))b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('om-lang',lang)}catch{}chrome();PAGE==='warning'?renderWarning():renderCompare()});
 const g=Q.get('group');if(g&&GROUPS.some(x=>x[0]===g))group=g;
 [M,NAMES,W]=await Promise.all([get('/assets/passport/meta.json'),get('/assets/atlas/names.json'),PAGE==='warning'?get('/assets/passport/warning.json'):Promise.resolve(null)]);
 BYID=new Map(NAMES.map(r=>[r[0],r]));
 regionTotals={};for(const r of NAMES){const k=M.districts[r[2]][1];regionTotals[k]=(regionTotals[k]||0)+1}
 if(!(sig>=-1&&sig<5))sig=-1;if(region&&!M.regions[region])region='';
 chrome();
 if(PAGE==='warning')renderWarning();else{await loadSelection();renderCompare()}
}
main().catch(err=>{console.error(err);document.getElementById('app').replaceChildren(h('p',{class:'om-note'},t('Ma’lumot yuklanmadi. Sahifani yangilang.','Не удалось загрузить данные. Обновите страницу.','Data did not load. Please refresh.')))});
})();
