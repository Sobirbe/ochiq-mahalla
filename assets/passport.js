// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
// Digital mahalla passport (Stage 12.2 database, Stage 12.3 design) and early-warning screening panel.
// Data: /assets/passport/meta.json (indicators, benchmarks, signals) and /assets/passport/d/<district>.json.
(function(){
const $=id=>document.getElementById(id);
const L3=()=>['uz','ru','en'].indexOf($('lang').value);
const tx=(uz,ru,en)=>[uz,ru,en][L3()];
const pick=arr=>arr[L3()];
const locale=()=>['uz-Latn-UZ','ru-RU','en-US'][L3()];
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const dkey=code=>code.replaceAll('+','_');
// Header link to the national map explorer, kept in the chosen language.
function atlasLink(){const a=$('atlasLink');if(!a)return;a.textContent=tx('Milliy xarita →','Национальная карта →','National map →');a.href='/xarita?lang='+$('lang').value}
document.addEventListener('DOMContentLoaded',()=>{
 // Honour ?lang= from links on the passport and map pages.
 const want=new URLSearchParams(location.search).get('lang'),sel=$('lang');
 if(sel&&['uz','ru','en'].includes(want)&&sel.value!==want)setTimeout(()=>{sel.value=want;sel.dispatchEvent(new Event('change'))},0);
 atlasLink();setTimeout(atlasLink,300);$('lang')&&$('lang').addEventListener('change',atlasLink)});
const cache=new Map();
let metaPromise=null,current=null,warningRows=null;
const meta=()=>metaPromise??=fetch('/ochiq-mahalla/assets/passport/meta.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
function district(code){if(!cache.has(code))cache.set(code,fetch('/ochiq-mahalla/assets/passport/d/'+encodeURIComponent(dkey(code))+'.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}));return cache.get(code)}

const UNITS={people:['kishi','чел.','people'],days:['kun','дн.','days'],'days/year':['kun/yil','дн./год','days/year'],'mm/year':['mm/yil','мм/год','mm/year'],index:['','',''],'per 1000':['1000 kishiga','на 1000 чел.','per 1,000'],pp:['f.b.','п.п.','pp'],C:['°C','°C','°C'],m2:['m²','м²','m²'],'ug/m3':['µg/m³','мкг/м³','µg/m³'],km:['km','км','km'],UZS:['so‘m','сум','UZS'],'%':['%','%','%'],fraction:['%','%','%'],mm:['mm','мм','mm']};
const EVIDENCE={'official-source district context':['Tuman statistikasi (rasmiy manba)','Районная статистика (официальный источник)','Official-source district context'],'gridded climate estimate':['Iqlim katakli bahosi','Климатическая оценка по сетке','Gridded climate estimate'],'satellite-derived':['Sun’iy yo‘ldosh ma’lumoti','Спутниковые данные','Satellite-derived'],'modelled estimate':['Model bahosi','Модельная оценка','Modelled estimate'],'climate model ensemble':['Iqlim modellari ansambli','Ансамбль климатических моделей','Climate model ensemble'],'modelled water balance':['Suv balansi modeli','Модель водного баланса','Modelled water balance'],'reanalysis estimate':['Reanaliz bahosi','Оценка реанализа','Reanalysis estimate'],'soil model':['Tuproq modeli','Модель почв','Soil model'],'hazard and population model':['Xavf va aholi modeli','Модель опасности и населения','Hazard and population model']};
const GROUPS={demo:['Aholi va aholi punktlari','Население и поселения','Population & settlements'],env:['Harorat va o‘simlik','Температура и растительность','Heat & vegetation'],climate:['Iqlim va suv balansi','Климат и водный баланс','Climate & water balance'],hazard:['Ekologik xavf omillari','Экологические факторы риска','Environmental hazards'],district:['Tuman ijtimoiy-iqtisodiy konteksti','Социально-экономический контекст района','District socioeconomic context'],future:['Kelajak ssenariylari (2035)','Будущие сценарии (2035)','Future scenarios (2035)'],alt:['Muqobil tahlil tanlamalari','Альтернативные выборки','Alternative analytical views']};
const STATUS=[null,['Ma’lumot yo‘q','Нет данных','Missing data'],['Sifat mezoniga mos emas / qo‘llanmaydi','Не соответствует критерию / неприменимо','Not eligible / not applicable']];

function format(v,unit){
 if(v==null)return '—';
 const value=unit==='fraction'?v*100:v,digits=['people','UZS','m2'].includes(unit)?0:unit==='index'?3:Math.abs(value)>=100?0:1;
 const u=(UNITS[unit]||[unit,unit,unit])[L3()];
 return new Intl.NumberFormat(locale(),{maximumFractionDigits:digits}).format(value)+(u?' '+u:'');
}
function benchKey(i,ind,scale,scope){return i+'|'+(ind.stratified?String(scale):'all')+'|'+scope}

function signalChips(M,flags){
 const wrap=el('div',null,'signalChips');
 const on=M.signals.map((s,b)=>[s,b]).filter(([,b])=>flags>>b&1);
 if(!on.length){wrap.append(el('span',tx('Skrining signali yo‘q','Сигналов скрининга нет','No screening signal'),'chip quiet'));return wrap}
 for(const [s] of on){const c=el('span',pick(s.label),'chip');c.title=pick(s.note);wrap.append(c)}
 return wrap;
}

function sparkline(values,years,unit){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 240 70');svg.setAttribute('class','spark');
 const ok=values.filter(v=>v!=null);
 if(!ok.length){const t=document.createElementNS(ns,'text');t.setAttribute('x',8);t.setAttribute('y',38);t.textContent=pick(STATUS[1]);svg.append(t);return svg}
 let lo=Math.min(...ok),hi=Math.max(...ok);const pad=(hi-lo)*.15||Math.abs(hi)*.1||1;lo-=pad;hi+=pad;
 const X=i=>18+i*51,Y=v=>8+44*(hi-v)/(hi-lo);
 for(let i=1;i<values.length;i++)if(values[i]!=null&&values[i-1]!=null){const l=document.createElementNS(ns,'line');Object.entries({x1:X(i-1),y1:Y(values[i-1]),x2:X(i),y2:Y(values[i])}).forEach(([k,v])=>l.setAttribute(k,v));l.setAttribute('class','sparkLine');svg.append(l)}
 values.forEach((v,i)=>{const t=document.createElementNS(ns,'text');t.setAttribute('x',X(i));t.setAttribute('y',68);t.setAttribute('text-anchor','middle');t.setAttribute('class','sparkYear');t.textContent=String(years[i]).slice(2);svg.append(t);if(v==null)return;const c=document.createElementNS(ns,'circle');c.setAttribute('cx',X(i));c.setAttribute('cy',Y(v));c.setAttribute('r',3.4);c.setAttribute('class','sparkDot');const tip=document.createElementNS(ns,'title');tip.textContent=years[i]+': '+format(v,unit);c.append(tip);svg.append(c)});
 return svg;
}

async function render(id,code){
 const root=$('researchProfile');if(!root)return;
 current={id,code};
 let M,D;
 try{[M,D]=await Promise.all([meta(),district(code)])}catch{return}
 if(current.id!==id||current.code!==code)return;
 const row=D.mahallas[id];if(!row)return;
 root.querySelector('#passport')?.remove();
 const [name,values,states,hist,scale,area,repaired,flags]=row;
 const [distName,reg]=M.districts[code];
 const sec=el('section');sec.id='passport';sec.className='passport';
 sec.append(el('h2',tx('Raqamli mahalla pasporti','Цифровой паспорт махалли','Digital mahalla passport')+' · '+name));
 sec.append(el('p',[distName,M.regions[reg],'ID '+id].join(' · '),'passportPlace'));
 const full=el('a',tx('To‘liq pasport sahifasini ochish →','Открыть полный паспорт →','Open the full passport page →'),'passportFull');full.href='/ochiq-mahalla/mahalla/'+id+'?lang='+$('lang').value;sec.append(full);
 sec.append(el('p',tx('Tadqiqot loyihasi: model va sun’iy yo‘ldosh baholari, rasmiy mahalla statistikasi emas. Har bir qiymat yonida manba, davr va dalil turi ko‘rsatilgan.','Исследовательский проект: модельные и спутниковые оценки, не официальная статистика махалли. У каждого значения указаны источник, период и тип данных.','Research project: modelled and satellite-derived estimates, not official mahalla statistics. Every value shows its source, period and evidence type.'),'passportNotice'));
 const facts=[];
 if(area!=null)facts.push(tx('Tahliliy maydon','Аналитическая площадь','Analysis area')+': '+new Intl.NumberFormat(locale(),{maximumFractionDigits:2}).format(area)+' km²');
 if(scale)facts.push(tx('O‘simlik tanlamasi','Шаг выборки растительности','Vegetation sampling')+': '+scale+' m');
 if(repaired)facts.push(tx('Chegara geometriyasi tuzatilgan','Геометрия границы исправлена','Boundary geometry repaired'));
 if(code.includes('+'))facts.push(tx('Birlashtirilgan tuman guruhi','Объединённая группа районов','Combined district group'));
 sec.append(el('p',facts.join(' · '),'passportFacts'));

 const warn=el('div',null,'passportSignals');
 warn.append(el('h3',tx('Erta ogohlantirish skriningi','Скрининг раннего предупреждения','Early-warning screening')));
 warn.append(signalChips(M,flags));
 warn.append(el('small',tx('Skrining signallari tekshiruv uchun ustuvorlikni bildiradi; xavf ehtimoli yoki reyting emas.','Сигналы указывают, что стоит проверить в первую очередь; это не вероятность риска и не рейтинг.','Signals suggest what to check first; they are not risk probabilities or rankings.')));
 sec.append(warn);

 const groups=['demo','env','climate','hazard','district','future','alt'];
 for(const g of groups){
  const idx=M.indicators.map((ind,i)=>[ind,i]).filter(([ind])=>ind.group===g);
  const box=g==='alt'?el('details'):el('div');box.className='passportGroup';
  const head=el(g==='alt'?'summary':'h3',pick(GROUPS[g]));box.append(head);
  box.append(el('p',pick(M.indicators[idx[0][1]].caveat),'groupCaveat'));
  const grid=el('div',null,'passportCards');
  for(const [ind,i] of idx){
   const card=el('article',null,'pcard');card.dataset.indicator=ind.key;
   card.append(el('h4',pick(ind.label)));
   const v=values[i];
   card.append(el('strong',v==null?pick(STATUS[states[i]]):format(v,ind.unit),v==null?'na':null));
   card.append(el('small',ind.period+' · '+pick(EVIDENCE[ind.evidence]||[ind.evidence,ind.evidence,ind.evidence])));
   const bench=el('dl',null,'bench');
   const scopes=[['D:'+code,tx('Tuman','Район','District')],['R:'+reg,tx('Hudud','Регион','Region'),],['N',tx('Respublika','Страна','Uzbekistan')]];
   for(const [scope,label] of scopes){
    if(g==='district'&&scope.startsWith('D:'))continue;
    const b=scope.startsWith('D:')?D.bench[i+'|'+(ind.stratified?String(scale):'all')]:M.bench[benchKey(i,ind,scale,scope)];
    bench.append(el('dt',label+(b?' · n='+b[1]:'')),el('dd',b?format(b[0],ind.unit):'—'));
   }
   card.append(bench);
   const src=el('details');src.append(el('summary',tx('Manba va metodika','Источник и методика','Source & method')));
   src.append(el('p',ind.archive+' / '+ind.member),el('p',ind.scope+' · '+ind.rule),el('p',ind.limitations),el('p','SHA-256 '+ind.sha256.slice(0,16)+'…'));
   card.append(src);grid.append(card);
  }
  box.append(grid);sec.append(box);
 }

 const histBox=el('div',null,'passportGroup');
 histBox.append(el('h3',tx('Yillik qatorlar, 2021–2025','Годовые ряды, 2021–2025','Annual series, 2021–2025')));
 histBox.append(el('p',tx('Kamida 50% yaroqli maydon talab qilinadi; bo‘shliqlar to‘ldirilmaydi.','Требуется не менее 50% пригодной площади; пропуски не заполняются.','Each point needs at least 50% valid area; gaps are not filled.'),'groupCaveat'));
 const hgrid=el('div',null,'passportCards');
 M.history.forEach((h,j)=>{const c=el('article',null,'pcard');c.append(el('h4',pick(h.label)),sparkline(hist[j],h.years,h.unit),el('small',h.source));hgrid.append(c)});
 histBox.append(hgrid);sec.append(histBox);

 const dl=el('div',null,'passportDownloads');
 dl.append(el('h3',tx('Yuklab olish','Скачать','Download')));
 const q=new URLSearchParams({district:code});
 for(const [fmt,label,extra] of [['csv','CSV'],['xlsx','Excel'],['geojson','GeoJSON'],['pdf',tx('Mahalla PDF','PDF махалли','Mahalla PDF'),{mahalla:id}]]){
  const a=el('a',label+(extra?'':' · '+tx('tuman','район','district')));a.href='/download/'+fmt+'?'+new URLSearchParams({...Object.fromEntries(q),...(extra||{})});dl.append(a);
 }
 for(const [fmt,label] of [['csv','CSV'],['xlsx','Excel']]){const a=el('a',label+' · '+tx('butun respublika','вся страна','all Uzbekistan'));a.href='/download/'+fmt+'?district=all';dl.append(a)}
 dl.append(el('small',tx('Bo‘sh qiymat — ma’lumot yo‘q yoki mezonga mos emas; hech qachon nol emas. 7 ta eksperimental ko‘rsatkich nashr etilmaydi.','Пустое значение — нет данных или не прошло критерий; это не ноль. 7 экспериментальных показателей не публикуются.','An empty value means missing or not eligible, never zero. Seven experimental indicators are withheld.')));
 sec.append(dl);
 sec.append(el('small','Data release '+M.version.split('·').pop().trim(),'passportVersion'));
 root.append(sec);
}

// ---------- Early-warning panel ----------
let overlay=null,panel=null;
const active=new Set([0,3]);
function drawOverlay(){
 const OM=window.OM;if(!OM||!OM.map)return;
 overlay?.remove();overlay=null;
 if(!panel||!panel.querySelector('#warnMap')?.checked||!warningRows||!OM.district)return;
 const ids=new Set(warningRows.filter(r=>r[2]===OM.district&&[...active].some(b=>r[3]>>b&1)).map(r=>String(r[0])));
 overlay=L.layerGroup();
 for(const [id,layer] of OM.layers){if(!ids.has(String(id)))continue;L.geoJSON(layer.feature,{interactive:false,style:{color:'#b3261e',weight:3,dashArray:'6 4',fill:false}}).addTo(overlay)}
 overlay.addTo(OM.map);
}
async function buildPanel(){
 const anchor=$('populationTimeline');if(!anchor)return;
 panel=el('section');panel.id='earlyWarning';anchor.before(panel);
 const M=await meta();
 warningRows=await fetch('/ochiq-mahalla/assets/passport/warning.json').then(r=>r.json());
 const title=el('h2'),intro=el('p'),controls=el('div',null,'warnControls'),regionSel=el('select'),list=el('ol',null,'warnList'),more=el('button'),mapToggle=el('label'),summary=el('p',null,'warnSummary');
 const box=el('input');box.type='checkbox';box.id='warnMap';box.checked=true;mapToggle.append(box,el('span'));
 panel.append(title,intro,controls,mapToggle,summary,list,more);
 let limit=25;
 const checks=M.signals.map((s,b)=>{const lab=el('label'),c=el('input');c.type='checkbox';c.checked=active.has(b);c.onchange=()=>{c.checked?active.add(b):active.delete(b);limit=25;draw();drawOverlay()};const span=el('span');lab.append(c,span);controls.append(lab);return [lab,span,s]});
 controls.append(regionSel);
 regionSel.onchange=()=>{limit=25;draw()};
 more.type='button';more.onclick=()=>{limit+=50;draw()};
 box.onchange=drawOverlay;
 function draw(){
  title.textContent=tx('Erta ogohlantirish: skrining signallari','Раннее предупреждение: сигналы скрининга','Early warning: screening signals');
  intro.textContent=tx('Qaysi mahallalarni birinchi navbatda joyida tekshirish kerakligini ko‘rsatadi. Signallar nisbiy chegaralarga asoslanadi; ular xavf ehtimoli, reyting yoki rasmiy baho emas.','Показывает, какие махалли стоит проверить на месте в первую очередь. Сигналы основаны на относительных порогах; это не вероятность риска, не рейтинг и не официальная оценка.','Identifies mahallas to prioritise for field verification. Signals are based on relative thresholds and do not constitute risk probabilities, rankings or official assessments.');
  mapToggle.lastChild.textContent=' '+tx('Tanlangan tumanda xaritada belgilash','Отметить на карте выбранного района','Outline on the map of the selected district');
  for(const [lab,span,s] of checks){span.textContent=' '+pick(s.label)+' · '+new Intl.NumberFormat(locale()).format(s.count);lab.title=pick(s.note)}
  const keep=regionSel.value;regionSel.replaceChildren(new Option(tx('Barcha hududlar','Все регионы','All regions'),''));
  Object.entries(M.regions).sort((a,b)=>a[1].localeCompare(b[1],'uz')).forEach(([k,n])=>regionSel.add(new Option(n,k)));regionSel.value=keep;
  const rows=warningRows.filter(r=>(!regionSel.value||M.districts[r[2]][1]===regionSel.value)&&[...active].some(b=>r[3]>>b&1))
   .map(r=>[r,[...active].filter(b=>r[3]>>b&1).length+(r[3]>>1&1?.5:0)]).sort((a,b)=>b[1]-a[1]||a[0][1].localeCompare(b[0][1],'uz')).map(x=>x[0]);
  summary.textContent=active.size?tx(`Tanlangan signallardan kamida bittasi bor mahallalar: ${rows.length}`,`Махаллей хотя бы с одним выбранным сигналом: ${rows.length}`,`Mahallas with at least one selected signal: ${rows.length}`):tx('Signal turini tanlang.','Выберите тип сигнала.','Select a signal type.');
  list.replaceChildren();
  for(const r of rows.slice(0,limit)){
   const li=el('li'),b=el('button');b.type='button';
   b.append(el('strong',r[1]),el('span',M.districts[r[2]][0]+' · '+M.regions[M.districts[r[2]][1]]));
   const chips=signalChips(M,r[3]);b.append(chips);
   b.onclick=async()=>{const OM=window.OM;if(!OM)return;await OM.chooseHit(M.districts[r[2]][2],r[2],String(r[0]));$('researchAtlas')?.scrollIntoView({behavior:'smooth',block:'start'})};
   li.append(b);list.append(li);
  }
  more.hidden=rows.length<=limit;more.textContent=tx('Yana ko‘rsatish','Показать ещё','Show more');
 }
 draw();
 $('lang').addEventListener('change',draw);
}

document.addEventListener('om:profile',e=>render(e.detail.id,e.detail.code));
document.addEventListener('om:area',()=>drawOverlay());
document.addEventListener('om:clear',()=>{overlay?.remove();overlay=null});
buildPanel().catch(()=>{});
})();
