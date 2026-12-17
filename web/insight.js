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
 document.getElementById('omFoot').replaceChildren(window.OMFooter(h,t,lang,M.version));
}
function setUrl(params){const u=new URL(location.href);u.searchParams.set('lang',lang);for(const [k,v] of Object.entries(params))v==null||v===''?u.searchParams.delete(k):u.searchParams.set(k,v);history.replaceState(null,'',u.toString().replace(/%2C/g,','))}
function download(name,rows){const text='﻿'+rows.map(r=>r.map(c=>{c=c==null?'':String(c);return /[",\n;]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(',')).join('\n');
 const a=h('a',{href:URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),download:name});document.body.append(a);a.click();a.remove()}
async function share(btn){const url=location.href;try{if(navigator.share){await navigator.share({title:document.title,url});return}await navigator.clipboard.writeText(url);const old=btn.textContent;btn.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied');setTimeout(()=>btn.textContent=old,2000)}catch{prompt(t('Havola','Ссылка','Link'),url)}}

// ================= early warning =================
let W,sig=Q.has('signal')?+Q.get('signal'):-1,region=Q.get('region')||'',minCount=+Q.get('min')||1,shownRows=25;
const bits=f=>[0,1,2,3,4].filter(b=>f&(1<<b));
// ================= home =================
// Home-page notice on the vintage of mahalla boundaries (numbers from mahalla_count.json when loaded).
function openHash(){const id=location.hash.slice(1),el=id&&document.getElementById(id);if(el&&el.tagName==='DETAILS')el.open=true;if(el)setTimeout(()=>el.scrollIntoView({block:'start'}),0)}
function boundaryNotice(){const y=MC?MC.year:2026,py=MC?MC.prev_year:2025,a=MC?num(MC.series[String(py)],0):'9 452',b=MC?num(MC.national,0):'8 994',n=num(M.mahallas,0);
 return h('details',{class:'om-home-notice',role:'note'},h('summary',null,t(`Xaritadagi ${n} ta mahalla ${py}-yilgi birlashtirishdan oldingi chegaralarda; rasmiy son ${y}-yilda ${b} ta (SIAT).`,`На карте ${n} махаллей в границах до укрупнения ${py} г.; официальное число в ${y} г. — ${b} (SIAT).`,`The map shows ${n} mahallas within their pre-${py} consolidation boundaries; the official count for ${y} is ${b} (SIAT).`),' ',h('span',null,t('Batafsil','Подробнее','Details'))),
  h('p',null,t(`Xaritadagi ${n} ta mahalla chegarasi ${py}-yilda mahallalar birlashtirilishidan oldingi holatda. Rasmiy ma’lumotlarga ko‘ra, mahallalar soni ${py}-yilda ${a} ta, ${y}-yilda ${b} ta bo‘lgan (SIAT). Viloyat kengashlarining e’lon qilingan qarorlari bo‘yicha birlashtirilgan mahallalar xaritada va pasportlarda qaysi mahallaga qo‘shilgani bilan belgilangan. Qarorlari hali kiritilmagan hududlarda mahalla eski nomi va chegarasi bilan ko‘rinishi mumkin. Rasmiy son har hafta yangilanadi.`,
   `Границы ${n} махаллей на карте отражают состояние до укрупнения махаллей в ${py} г. По официальным данным, число махаллей составило ${a} в ${py} г. и ${b} в ${y} г. (SIAT). Махалли, объединённые по опубликованным решениям областных Кенгашей, отмечены на карте и в паспортах с указанием махалли-правопреемника. В регионах, решения по которым ещё не внесены, махалля может отображаться под прежним названием и в прежних границах. Официальное число обновляется еженедельно.`,
   `The ${n} mahalla boundaries on the map reflect the situation before the ${py} consolidation of mahallas. According to official statistics, the number of mahallas was ${a} in ${py} and ${b} in ${y} (SIAT). Mahallas merged under published regional council decisions are labelled on the map and in the passports with the mahalla they joined. In regions whose decisions have not yet been incorporated, a mahalla may still appear under its former name and boundary. The official count is refreshed weekly.`)),
  h('a',{href:'/haqida?lang='+lang},t('Loyiha haqida va manbalar →','О проекте и источниках →','About the project and sources →')))}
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
// What the site is for, who it helps, and how to read its numbers: for first-time visitors.
function renderHome(){
 document.title='Ochiq Mahalla — '+t('O‘zbekiston mahallalari haqida ochiq ma’lumotlar','открытые данные махаллей Узбекистана','open data on Uzbekistan’s mahallas');chrome();setUrl({});
 const app=document.getElementById('app');
 const go=id=>{location.href='/mahalla/'+id+'?lang='+lang};
 // 1) Search by name
 const results=h('div',{class:'om-results',id:'homeMatches'});
 let index;
 function close(){results.replaceChildren();input.setAttribute('aria-expanded','false')}
 // Search (Dec 2026 review): districts and regions are places to look inside, not pages of their own. Choosing one
 // lists its mahallas; many name matches are grouped by region, with region chips to narrow the list.
 let scope=null,regionPick=null,rerendering=false;
 const coll=new Intl.Collator(loc());
 function scopeChip(){return h('div',{class:'om-scope'},h('span',null,t('Qidiruv joyi: ','Поиск в: ','Searching in: '),h('strong',null,scope.label)),
  h('button',{type:'button','aria-label':t('Butun mamlakat bo‘yicha qidirish','Искать по всей стране','Search the whole country'),onclick:()=>{scope=null;regionPick=null;search();input.focus()}},'×'))}
 async function search(){
  close();
  const q=norm(input.value.trim());
  if(q.length<2&&!scope)return;
  try{await ensureNames()}catch{if(document.activeElement!==input||norm(input.value.trim())!==q)return;results.replaceChildren(h('p',{role:'status'},t('Qidiruvni qayta urinib ko‘ring','Повторите поиск','Try searching again')));return}
  if(norm(input.value.trim())!==q)return;
  // Region and district names match in Uzbek, Russian and English (OMPlaces); shown names follow the current language.
  const AR=k=>window.OMPlaces?OMPlaces.allRegion(k,M.regions[k]):M.regions[k],AD=c=>window.OMPlaces?OMPlaces.allDistrict(c,M.districts[c][0]):M.districts[c][0];
  const entry=([id,name,c])=>{const o={id,c,key:id?norm(name):UZS.place(AD(c)),area:UZS.place((id?AD(c)+' ':'')+AR(M.districts[c][1])),reg:M.districts[c][1]};
   if(id)o.name=name;else Object.defineProperty(o,'name',{get:()=>M.districts[c][0]});return o};
  index??=Object.keys(M.regions).map(k=>({region:k,get name(){return M.regions[k]},key:UZS.place(AR(k)),area:''}))
   .concat(Object.keys(M.districts).map(c=>entry([null,null,c])),NAMES.map(entry));
  const words=q?q.split(/\s+/):[],inScope=r=>!scope||(scope.region?r.reg===scope.region:r.c===scope.c);
  let places=[],hits=[];
  for(const r of index){
   if(r.id){
    if(!inScope(r))continue;
    if(words.length&&(!words.some(w=>r.key.includes(w))||!words.every(w=>r.key.includes(w)||r.area.includes(w))))continue;
    hits.push({r,score:!words.length?0:r.key===q?0:r.key.startsWith(q+' ')||r.key.startsWith(q)?1:r.key.includes(q)?2:3});
   }else if(!scope&&words.length&&words.every(w=>r.key.includes(w))){
    const sc=r.key===q||r.key.split(' ')[0]===q?0:r.key.startsWith(q)?1:2;
    if(r.region||sc<2)places.push({r,score:sc+(r.region?0:.5)});
   }
  }
  places.sort((a,b)=>a.score-b.score||coll.compare(a.r.name,b.r.name));places=places.slice(0,4);
  // Same score: alphabetical by region, district and name (not by statistical code).
  hits.sort((a,b)=>a.score-b.score||coll.compare(regName(a.r.c),regName(b.r.c))||coll.compare(distName(a.r.c),distName(b.r.c))||coll.compare(a.r.name,b.r.name));
  const regions=[...new Set(hits.map(x=>x.r.reg))];
  if(regionPick&&!regions.includes(regionPick))regionPick=null;
  const count=k=>hits.filter(x=>x.r.reg===k).length;
  function placeRow({r}){const label=r.region?r.name:r.name+' · '+regName(r.c),n=r.region?NAMES.filter(x=>M.districts[x[2]][1]===r.region).length:NAMES.filter(x=>x[2]===r.c).length;
   return h('button',{type:'button',class:'om-place',onclick:()=>{scope=r.region?{region:r.region,label}:{c:r.c,label};regionPick=null;input.value='';search();input.focus()}},
    h('strong',null,r.name),h('span',null,(r.region?t('Hudud · ','Регион · ','Region · '):regName(r.c)+' · ')+t(`${num(n,0)} ta mahalla — ro‘yxatni ochish`,`махаллей: ${num(n,0)} — открыть список`,`${num(n,0)} mahallas: open the list`)))}
  function mahallaRow({r}){return h('a',{href:'/mahalla/'+r.id+'?lang='+lang},h('strong',null,r.name),h('span',null,distName(r.c)+' · '+regName(r.c)))}
  function show(n){
   const shown=regionPick?hits.filter(x=>x.r.reg===regionPick):hits,out=[];
   if(scope)out.push(scopeChip());
   if(places.length)out.push(h('p',{class:'om-results-head'},t('Hudud va tumanlar','Регионы и районы','Regions and districts')),...places.map(placeRow));
   if(regions.length>1&&hits.length>8)out.push(h('div',{class:'om-chips',role:'group','aria-label':t('Hudud bo‘yicha saralash','Фильтр по региону','Filter by region')},
    h('button',{type:'button','aria-pressed':String(!regionPick),onclick:()=>{regionPick=null;show(8)}},t('Hammasi','Все','All')+' '+num(hits.length,0)),
    ...regions.sort((x,y)=>coll.compare(M.regions[x],M.regions[y])).map(k=>h('button',{type:'button','aria-pressed':String(regionPick===k),onclick:()=>{regionPick=k;show(8)}},M.regions[k]+' '+num(count(k),0)))));
   if(shown.length&&places.length)out.push(h('p',{class:'om-results-head'},t('Mahallalar','Махалли','Mahallas')));
   out.push(...shown.slice(0,n).map(mahallaRow));
   if(!shown.length&&!places.length)out.push(h('p',{class:'om-fine',role:'status'},t('Topilmadi. Tuman nomini ham yozib ko‘ring.','Не найдено. Попробуйте добавить район.','No matches. Try adding the district.')));
   if(shown.length>n)out.push(h('button',{type:'button',class:'om-more-hits',onclick:()=>{show(n+30)}},t(`Yana ko‘rsatish (${num(shown.length-n,0)})`,`Показать ещё (${num(shown.length-n,0)})`,`Show more (${num(shown.length-n,0)})`)));
   rerendering=true;const had=results.contains(document.activeElement)?document.activeElement.textContent:null;results.replaceChildren(...out);
   if(had!=null)([...results.querySelectorAll('button')].find(b=>b.textContent===had)||input).focus();
   setTimeout(()=>{rerendering=false},0);
  }
  show(scope&&!words.length?400:8);results.scrollTop=0;input.setAttribute('aria-expanded','true')
 }
 const input=h('input',{type:'search',id:'homeSearch',autocomplete:'off','aria-controls':'homeMatches','aria-expanded':'false',
  onclick:()=>{if(!results.childElementCount)search()},onfocus:()=>{if(!results.childElementCount)search()},oninput:search});
 function keys(e){
  if(e.isComposing)return;
  if(e.key==='Escape'){input.focus();close();return}
  if(e.key==='Enter'&&e.target===input){results.querySelector('a,.om-place')?.click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();
  const down=e.key==='ArrowDown',items=[...results.querySelectorAll('a,button')],i=items.indexOf(e.target);
  if(e.target===input)(down?items[0]:items[items.length-1])?.focus();
  else (items[i+(down?1:-1)]||input).focus()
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
    h('div',{class:'om-search om-home-search',onkeydown:keys,onfocusout:e=>{if(!rerendering&&!e.currentTarget.contains(e.relatedTarget))close()}},input,results),
    h('div',{class:'om-home-geo'},h('button',{type:'button',class:'om-btn',onclick:e=>homeLocate(e.currentTarget)},t('Joylashuvim bo‘yicha topish','Найти по моему местоположению','Find by my location')),
     h('span',{id:'homeGeoStatus',role:'status','aria-live':'polite'},t('Mahallangiz nomini bilmasangiz. Joylashuv faqat brauzeringizda ishlatiladi.','Если не знаете название махалли. Местоположение используется только в браузере.','If you don’t know your mahalla’s name. Your location is used only in your browser.'))),
    h('p',{id:'homeSearchHint',class:'om-home-hint'},t('Aniqroq natija uchun tuman nomini ham yozing.','Для точного поиска добавьте название района.','Add the district name to narrow your search.'))),
   ),
  h('figure',{class:'om-home-figure om-explore',id:'homeExplore'},
   h('figcaption',null,t('Xaritada toping: hudud › tuman › mahalla','Найдите на карте: регион › район › махалля','Find it on the map: region › district › mahalla')),
   h('div',{class:'om-ex-mount'})));
 const awards=h('section',{class:'om-panel om-bud',hidden:true});
 get('/assets/atlas/awards.json').then(a=>{
  const stat=(v,l)=>h('div',{class:'om-stat'},h('strong',null,v),h('span',null,l));
  awards.replaceChildren(h('h2',null,t('Tashabbusli budjet','Инициативный бюджет','Participatory budget')+' · '+a.first+'–'+a.last),
   h('div',{class:'om-stats'},stat(num(a.amount/1e12,2)+' '+t('trln so‘m','трлн сум','trillion UZS'),t('Mahallalarga bog‘langan loyihalarning ma’lum ajratmalari','Известные суммы по привязанным проектам','Known awards linked to mahallas')),
    stat(num(a.linked,0),t('Mahallaga bog‘langan loyihalar','Проектов с привязкой к махалле','Projects linked to mahallas')),
    stat(num(a.pending,0),t('Mahallasi aniqlanmoqda','Махалля уточняется','Awaiting mahalla match'))),
   h('p',null,t('Ajratma xarajat emas. Yuqoridan mahallangizni qidiring.','Выделенные средства не означают расходы. Найдите свою махаллю выше.','Awards show approvals, not spending. Search above for your mahalla.')),
   h('p',{class:'om-meta'},t('Qamrov','Охват','Coverage')+' · '+a.districts+' '+t('tuman va shahar','района и города','districts and cities')+' · '+a.date));
  awards.hidden=false;
 }).catch(()=>awards.remove());
 // What every mahalla page answers: the passport's question bars, as a preview for first-time visitors.
 const QH=[['school','#C62828',t('Eng yaqin maktab qayerda?','Где ближайшая школа?','Where is the nearest school?'),t('Mahalla ichidagi va eng yaqin maktablar, piyoda yo‘l','Школы в махалле и ближайшие, пеший маршрут','Schools inside and nearby, with walking routes')],
  ['health','#1E7A5A',t('Eng yaqin sog‘liqni saqlash muassasasi qayerda?','Где ближайшее медучреждение?','Where is the nearest health facility?'),t('Oilaviy poliklinika, shifokorlik punkti, poliklinika, shifoxona','Семейная поликлиника, врачебный пункт, поликлиника, больница','Family clinics, doctor’s posts, polyclinics, hospitals')],
  ['kids','#6A4CE2',t('Bog‘cha yoshidagi bolalar qancha?','Сколько детей дошкольного возраста?','How many pre-school children?'),t('3–5 yoshli bolalar soni va hududdagi bog‘cha qamrovi','Дети 3–5 лет и охват детсадами в регионе','Children aged 3–5 and regional pre-school coverage')],
  ['ballot','#B5651D',t('Tashabbusli budjetda qanday natija bor?','Каковы итоги в Инициативном бюджете?','How has the mahalla done in the participatory budget?'),t('G‘olib loyihalar, ajratilgan mablag‘ va bajarilish holati','Проекты-победители, выделенные суммы и статус','Winning projects, amounts awarded and progress')],
  ['fund','#8A6D1F',t('Mahalla budjetiga qancha tushgan?','Сколько поступило в бюджет махалли?','What has the mahalla budget received?'),t('Tushum, xarajat va qoldiq — Ochiq budjet portalidan','Поступления, расходы и остаток — с портала «Открытый бюджет»','Income, spending and balance from the Open Budget portal')]];
 const ask=h('section',{class:'om-home-ask','aria-labelledby':'homeAskH'},
  h('h2',{id:'homeAskH'},t('Har bir mahalla sahifasi shu savollarga javob beradi','Страница каждой махалли отвечает на эти вопросы','Every mahalla page answers these questions')),
  h('div',{class:'om-home-asks'},QH.map(([ic,c,q,sub])=>h('button',{type:'button',class:'om-home-askq',onclick:()=>{const i=document.getElementById('homeSearch');i.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>i.focus(),350)}},
   h('span',{class:'om-q-icon',style:'--c:'+c},window.OMExplore?OMExplore.icon(ic):''),h('span',null,h('strong',null,q),h('small',null,sub))))),
  h('p',{class:'om-meta'},t('Avval mahallangizni toping: nomi, joylashuvingiz yoki xarita orqali.','Сначала найдите свою махаллю: по названию, местоположению или на карте.','First find your mahalla: by name, by your location, or on the map.')));
 // Home offers two ways in: the mahalla's name or the visitor's location (Dec 2026 restructure).
 app.replaceChildren(hero,ask,awards,boundaryNotice(),
  h('p',{class:'om-home-scope'},t('Mahalla chegaralari ochiq manbalar asosida tuzilgan, ular rasmiy kadastr chegarasi emas. ','Границы махаллей составлены по открытым источникам и не являются официальными кадастровыми границами. ','Mahalla boundaries are compiled from open sources and are not an official cadastral delineation. '),
   h('a',{href:'/haqida?lang='+lang},t('Cheklovlar →','Ограничения →','Limitations →'))));
 const mount=document.querySelector('#homeExplore .om-ex-mount');if(mount&&window.OMExplore)OMExplore.mount(mount,{t,lang,num});
}
// Home: air quality (PM2.5) band, from /assets/atlas/air.json (Stage 14, population-weighted by region).
let AIRH=null;
// Current PM2.5 in the regional centres (/api/air-now?regions=1: CAMS global forecast via Open-Meteo, refreshed on the server every 30 minutes).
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
// Rank among the 205 districts in the latest year (1 = best when the direction is known, else 1 = highest).
// Small trend chart: district (solid), region and Uzbekistan (dashed) for rates; district only for counts.
// Indicator groups: the first is open, the rest fold away with their indicator names listed, so a page leads
// with what most visitors need. Opening a group from the contents bar or a #g- link unfolds it.
// Foreign trade (SIAT 2360/2361) section, from the lazy module trade.js; hash #trade opens it.
// Every mahalla of a district with its estimated population and density, loaded when the list is opened.
// ================= regions (/hudud, /hudud/<key>) =================
// Official SIAT series for the 14 regions, the UN WPP 2024-based projection, and every district in the region.
// Choose a place at any level: by name (regions, districts/cities and mahallas together), from the region →
// district/city → mahalla lists (stop at any level), or on the map. Used on /hudud.
const SITE='https://ochiq-mahalla.fly.dev';
// The button sits inside the citation block, which the alphabet converter skips: convert its label here.
function copyBtn(text){const lab=x=>window.UZS&&(lang==='uz'||lang==='uzc')?UZS.convert(x,lang):x;return h('button',{type:'button',class:'om-btn om-btn-sm',onclick:async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(text);const o=b.textContent;b.textContent=lab(t('Nusxalandi','Скопировано','Copied'));setTimeout(()=>b.textContent=o,1800)}catch{prompt('',text)}}},lab(t('Nusxalash','Копировать','Copy')))}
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
   h('p',{class:'om-fine'},t('Asosiy manbalardan (SIAT, Ochiq budjet portali, Giga va boshqalar) foydalanilganda ularga ham alohida iqtibos keltirilishi lozim.','При использовании первичных источников (SIAT, Open Budget, Giga) следует цитировать и их.','Where primary sources (SIAT, Open Budget, Giga) are used, they should be cited as well.'))),
  sec('releases',t('Ma’lumotlar versiyalari','Выпуски данных','Data releases'),
   p(`Joriy versiya: ${rel}. Rasmiy mahallalar soni (SIAT) har hafta tekshiriladi; boshqa ma’lumotlar yangi manba e’lon qilinganda avtomatik tekshiruv va qo‘lda ko‘rib chiqishdan so‘ng yangilanadi. Barcha o‘zgarishlar GitHub repozitoriyasida qayd etiladi.`,`Текущий выпуск: ${rel}. Официальное число махаллей (SIAT) проверяется еженедельно; прочие данные обновляются по мере публикации источников, после автоматизированной проверки и экспертного просмотра. Все изменения фиксируются в репозитории GitHub.`,`Current release: ${rel}. The official mahalla count (SIAT) is checked weekly; other data are updated as sources publish new editions, after automated validation and manual review. All changes are recorded in the GitHub repository.`),
   h('div',{class:'om-actions'},h('a',{class:'om-btn',href:'/yuklash?lang='+lang},t('Ma’lumotlarni yuklab olish','Скачать данные','Download data')),h('a',{class:'om-btn',href:'https://github.com/Sobirbe/ochiq-mahalla',target:'_blank',rel:'noopener'},'GitHub'))),
  sec('licence',t('Litsenziya va mualliflikni ko‘rsatish','Лицензия и атрибуция','Licence and attribution'),
   h('ul',{class:'om-about-list'},
    h('li',null,t('Ishlab chiqilgan ma’lumotlar va xaritalar: ','Производные данные и карты: ','Derived data and maps: '),h('a',{href:'https://creativecommons.org/licenses/by/4.0/',target:'_blank',rel:'noopener'},'CC BY 4.0'),t(' — manbani ko‘rsatgan holda erkin foydalanish mumkin.',' — свободное использование при указании источника.',' — free to use with attribution.')),
    h('li',null,t('Dastur kodi: ','Программный код: ','Software code: '),'MIT'),
    h('li',null,t('OpenStreetMap asosidagi qatlamlar (muassasalar, yo‘llar): © OpenStreetMap ishtirokchilari, ','Слои на основе OpenStreetMap (учреждения, дорожная сеть): © участники OpenStreetMap, ','Layers derived from OpenStreetMap (facilities, road network): © OpenStreetMap contributors, '),h('a',{href:'https://opendatacommons.org/licenses/odbl/1-0/',target:'_blank',rel:'noopener'},'ODbL 1.0'),'.'),
    li('Mahalla chegaralari: pdlpad/SOATO to‘plami (CC BY 4.0). To‘plam muallifi chegaralarning asl manbasini ko‘rsatmagan. Bu rasmiy kadastr chegaralari emas.','Границы махаллей: набор pdlpad/SOATO (CC BY 4.0). Автор набора не указывает исходный источник границ. Это не официальные кадастровые границы.','Mahalla boundaries: pdlpad/SOATO data set (CC BY 4.0). Its author does not state the original source of the boundaries. These are not official cadastral boundaries.'),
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
// The pilot workflow (/hamkorlik, /tibbiyot?tab=check, review and field-visit packs) lives in pilot.js; the shortlist uses both.
function lazy(src,name){return window[name]?Promise.resolve():new Promise((ok,err)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=err;document.head.append(s)})}
// /imkoniyatlar: what a visitor can see here (features.js, lazy).
function render(){(PAGE==='about'?renderAbout:renderHome)()}
async function main(){
 for(const b of document.querySelectorAll('.om-lang button'))b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('om-lang',lang)}catch{}chrome();render()});
 // The home page needs the 9,471 names (~70 KB) only when someone starts typing in the search box.
 const early=PAGE==='home'?[get('/assets/atlas/mahalla_count.json').catch(()=>null),get('/assets/atlas/hero.json').catch(()=>null)]:null;  // home: fetched alongside meta.json
 [M,NAMES,W]=await Promise.all([get('/assets/passport/meta.json'),['obudget','living','investment','home','about','method','district','districts','region','regions','data','news','healthmap','shortlist','guide','pilot','features'].includes(PAGE)?Promise.resolve(null):get('/assets/atlas/names.json'),PAGE==='warning'?get('/assets/passport/warning.json'):Promise.resolve(null)]);window.OMPlaces&&OMPlaces.wrap(M,()=>lang);
 indexNames();
 if(!(sig>=-1&&sig<5))sig=-1;if(region&&!M.regions[region])region='';
 chrome();
 if(early){MC=await early[0];HERO=(await early[1])||HERO}
 render();
}
main().catch(err=>{console.error(err);document.getElementById('app').replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi. Iltimos, sahifani qayta yuklang.','Не удалось загрузить данные. Пожалуйста, перезагрузите страницу.','The data could not be loaded. Please reload the page.')))});
})();
