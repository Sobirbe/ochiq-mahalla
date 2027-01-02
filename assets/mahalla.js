// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
const OY=+'2026'||2026;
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
const num=(v,d=1)=>new Intl.NumberFormat(lang==='uz'||lang==='uzc'||lang==='kaa'?'ru-RU':loc(),{maximumFractionDigits:d}).format(v);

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
const TABS=[['demo',['Aholi','Население','Population']],['schools',['Maktablar','Школы','Schools']],['kids',['Bog‘chalar','Детские сады','Kindergartens']],['services',['Tibbiyot','Медицина','Healthcare']],['budget',['Tashabbusli budjet','Инициативный бюджет','Participatory budget']]];
// One plain line under each section heading, for first-time visitors.
const WHY={demo:['Mahallada qancha odam yashaydi va soni qanday o‘zgarmoqda.','Сколько людей живёт в махалле и как меняется их число.','How many people live here and how that is changing.'],
 schools:['Bolalar maktabgacha qancha yo‘l yuradi va yaqin atrofda qaysi maktablar bor.','Сколько детям идти до школы и какие школы рядом.','How far children walk to school, and which schools are nearby.'],
 kids:['3–5 yoshli bolalar soni va hudud bo‘yicha bog‘cha qamrovi.','Число детей 3–5 лет и охват детсадами по региону.','Children aged 3–5 and regional pre-school coverage.'],
 services:['Eng yaqin oilaviy poliklinika va tibbiy punktlar.','Ближайшие семейные поликлиники и медпункты.','The nearest family clinics and health posts.'],
 budget:['Aholi ovoz bergan va davlat budjetidan mablag‘ ajratilgan loyihalar.','Проекты, за которые проголосовали жители и на которые выделены бюджетные средства.','Projects residents voted for that received public funding.']};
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
// Tashabbusli budjet (Open Budget) in the passport: total, count and a plain list of this mahalla's winning projects.
const BCAT={roads:['Ichki yo‘llar','Внутренние дороги','Internal roads'],lighting:['Ko‘cha yoritgichlari','Уличное освещение','Street lighting'],water:['Ichimlik suvi va oqava','Питьевая вода и канализация','Water and sewerage'],electricity:['Elektr ta’minoti','Электроснабжение','Electricity'],gas:['Gaz ta’minoti','Газоснабжение','Gas'],schools:['Maktablar','Школы','Schools'],preschools:['Bog‘chalar','Детские сады','Preschools'],education_other:['Boshqa ta’lim muassasalari','Другие учебные заведения','Other education'],health:['Tibbiyot muassasalari','Медучреждения','Health facilities'],sports:['Sport inshootlari','Спортивные объекты','Sports'],playgrounds:['Bolalar maydonchalari','Детские площадки','Playgrounds'],recreation:['Dam olish maskanlari','Места отдыха','Recreation'],landscaping:['Obodonlashtirish','Благоустройство','Landscaping'],drainage:['Ariq va zovurlar','Арыки и дренаж','Drainage'],community:['Mahalla guzari','Махаллинский гузар','Community space'],cemeteries:['Qabristonlar','Кладбища','Cemeteries'],other:['Boshqa','Другое','Other']};
let BUD=null,budBusy=false;
function money(v){return v>=1e12?num(v/1e12,2)+' '+t('trln so‘m','трлн сум','trn UZS'):v>=1e9?num(v/1e9,2)+' '+t('mlrd so‘m','млрд сум','bn UZS'):num(v/1e6,0)+' '+t('mln so‘m','млн сум','mn UZS')}
// Implementation status of a project (detail page of the portal) and its last monitoring visit.
const PSTAT={FINISHED:['Tugallangan','Завершён','Completed','ok'],BUILDING_PROCESS:['Amalga oshirilmoqda','Выполняется','Under way','run'],DESIGNING_PROCESS:['Loyihalanmoqda','Проектируется','Being designed','run'],NOT_STARTED:['Boshlanmagan','Не начат','Not started','no']};
// Population of a mahalla of this district in 2026 (official district total allocated), for amounts per resident.
const pop26=id=>{const r=D&&D.mahallas&&D.mahallas[id],s=r&&r[11];return s?s[11]:null};
// Mahalla population is a modelled split of the district total: show it to the nearest 100 (10 below 1,000).
const estimate=v=>v>=1000?Math.round(v/100)*100:Math.round(v/10)*10;
const perHead=(v,id)=>{const p=pop26(id);return p?v/p:null};
const sum=(a,f)=>a.reduce((x,y)=>x+(f(y)||0),0);
// Ranks rest on estimated denominators, so they are shown as a third of the district, never as an exact place.
function band(rank,n){const f=rank/n;return f<=1/3?t('yuqori uchdan birda','в верхней трети','in the top third'):f<=2/3?t('o‘rta uchdan birda','в средней трети','in the middle third'):t('quyi uchdan birda','в нижней трети','in the bottom third')}
function rankLine(v,pool,what,fmtv){if(v==null||pool.length<3)return '';
 const sorted=[...pool].sort((a,b)=>b-a),rank=sorted.findIndex(x=>x<=v)+1,med=sorted[Math.floor(sorted.length/2)];
 return h('p',{class:'om-cmpline'},t(`${what}: tumandagi ${pool.length} ta mahalla orasida ${band(rank,pool.length)} · tuman medianasi ${fmtv(med)}`,`${what}: ${band(rank,pool.length)} среди ${pool.length} махаллей района · медиана района ${fmtv(med)}`,`${what}: ${band(rank,pool.length)} of ${pool.length} mahallas in the district · district median ${fmtv(med)}`))}
const som=v=>num(v,0)+' '+t('so‘m','сум','UZS');
function simpleBudget(){
 if(!BUD){if(!budBusy){budBusy=true;get('/ochiq-mahalla/assets/atlas/budget/'+encodeURIComponent(CODE)+'.json').then(d=>{BUD=d;refill('budget')}).catch(()=>{BUD={error:true};refill('budget')})}return [h('p',{class:'om-loading'},'…')]}
 if(BUD.error)return [h('p',{class:'om-note'},t('Budjet ma’lumotlarini yuklab bo‘lmadi.','Не удалось загрузить данные бюджета.','Budget data could not be loaded.'))];
 const P=(BUD.projects||{})[ID]||[],fb=null;  // the Mahalla budget has its own question bar

 if(!P.length)return [fb,h('p',null,t('Bu mahalla uchun g‘olib loyiha topilmadi. Bu mablag‘ ajratilmaganini anglatmasligi mumkin: loyiha boshqa nom bilan qayd etilgan bo‘lishi mumkin.','Победивших проектов для этой махалли не найдено. Возможно, проект записан под другим названием.','No winning projects found for this mahalla. A project may be recorded under another name.')),
  h('p',null,h('a',{href:'https://openbudget.uz',rel:'noopener'},t('Ochiq budjet portali ↗','Портал «Открытый бюджет» ↗','Open Budget portal ↗')))];
 const total=sum(P,p=>p.grant),years=P.map(p=>p.y),y0=Math.min(...years),y1=Math.max(...years),span=y0===y1?String(y0):y0+'–'+y1;
 // Comparison with the district's mahallas linked to Open Budget (none awarded counts as 0), in total and per resident.
 const linked=Object.keys(BUD.link||{}).filter(k=>(BUD.link[k]||{}).ob!=null),tot=k=>sum((BUD.projects||{})[k]||[],p=>p.grant);
 const pool=linked.map(tot),poolHead=linked.map(k=>perHead(tot(k),k)).filter(v=>v!=null),mine=perHead(total,ID);
 // Implementation: status counts and money paid by the treasury so far (only where the portal reports it).
 const st={};for(const p of P){const k=PSTAT[p.status]?p.status:'none';st[k]=(st[k]||0)+1}
 const paidKnown=P.filter(p=>p.paid!=null&&p.grant),paid=sum(paidKnown,p=>p.paid),paidOf=sum(paidKnown,p=>p.grant);
 const stLine=['FINISHED','BUILDING_PROCESS','DESIGNING_PROCESS','NOT_STARTED','none'].filter(k=>st[k]).map(k=>st[k]+' '+(k==='none'?t('holati ko‘rsatilmagan','статус не указан','status not given'):pick(PSTAT[k]).toLowerCase())).join(' · ');
 // By year: what the mahalla received each year.
 const byY={};for(const p of P){const e=byY[p.y]||(byY[p.y]={n:0,v:0});e.n++;e.v+=p.grant||0}
 const yl=Object.keys(byY).sort(),mx=Math.max(...yl.map(y=>byY[y].v),1);
 const list=[...P].sort((a,b)=>b.y-a.y||(b.grant||0)-(a.grant||0));
 return [h('div',{class:'om-budsum'},h('strong',null,money(total)),h('span',null,t(`${P.length} ta g‘olib loyiha · ${span}`,`победивших проектов: ${P.length} · ${span}`,`${P.length} winning project${P.length===1?'':'s'} · ${span}`))),
  mine!=null?h('p',{class:'om-budhead'},h('strong',null,som(mine)),' '+t('bir aholiga (2026-yil aholisi bo‘yicha)','на жителя (по населению 2026 г.)','per resident (2026 population)')):null,
  compareLine(total,pool,t('ajratma bo‘yicha','по сумме выделений','by amount awarded')),
  rankLine(mine,poolHead,t('Bir aholiga','На жителя','Per resident'),som),
  h('p',{class:'om-budstat'},stLine+(paidOf?' · '+t(`g‘aznadan to‘langan: ${money(paid)} (${num(100*paid/paidOf,0)}%)`,`оплачено казначейством: ${money(paid)} (${num(100*paid/paidOf,0)}%)`,`paid by the treasury: ${money(paid)} (${num(100*paid/paidOf,0)}%)`):'')),
  yl.length>1?h('div',{class:'om-budyears','aria-label':t('Yillar bo‘yicha ajratma','Выделения по годам','Awards by year')},yl.map(y=>h('div',{class:'om-budyr'},h('span',null,y),h('span',{class:'om-budbar'},h('i',{style:`width:${Math.max(2,100*byY[y].v/mx)}%`})),h('span',null,byY[y].v?money(byY[y].v):'—',h('small',null,' · '+byY[y].n)))) ):null,
  h('ol',{class:'om-budlist'},list.map(p=>{const s=PSTAT[p.status];return h('li',null,h('span',{class:'om-budyear'},p.y),
   h('div',null,h('strong',null,pick(BCAT[p.cat]||BCAT.other)),h('span',null,(tx=>tx.slice(0,140)+(tx.length>140?'…':''))((lang==='ru'||lang==='uzc'||!window.UZS)?String(p.text||''):UZS.cyrToLat(p.text||''))),
    h('span',{class:'om-budmeta'},s?h('b',{class:'om-pst om-pst-'+s[3]},pick(s)):null,p.paid!=null&&p.grant?' '+t('to‘langan ','оплачено ','paid ')+money(p.paid):'',p.mon&&p.mon.date?' · '+t('oxirgi monitoring ','последний мониторинг ','last monitoring visit ')+p.mon.date:'')),
   h('span',{class:'om-budamt'},p.grant?money(p.grant):'—'),
   p.url?h('a',{href:p.url,rel:'noopener',class:'om-budlink','aria-label':t('Rasmiy sahifa','Официальная страница','Official page')},'↗'):'')})),
  h('p',{class:'om-meta'},t('Summa — tasdiqlangan ajratma; “to‘langan” — g‘aznachilik orqali o‘tgan to‘lovlar. Bir aholiga — 2026-yil aholisi bo‘yicha, barcha yillar yig‘indisi. Manba: Ochiq budjet portali (openbudget.uz).','Сумма — утверждённое выделение; «оплачено» — платежи через казначейство. На жителя — по населению 2026 г., сумма за все годы. Источник: портал «Открытый бюджет».','Amounts are approved awards; “paid” is what went through the treasury. Per resident uses the 2026 population and all years together. Source: Open Budget portal (openbudget.uz).')),fb]}
// One line: rank among the district's mahallas and the district median, for comparison.
function compareLine(v,pool,what){if(!pool.length||pool.length<3)return '';
 const sorted=[...pool].sort((a,b)=>b-a),rank=sorted.findIndex(x=>x<=v)+1,med=sorted[Math.floor(sorted.length/2)];
 return h('p',{class:'om-cmpline'},t(`Ochiq budjetda topilgan ${pool.length} ta tuman mahallasi orasida ${what} ${band(rank,pool.length)} · tuman medianasi ${money(med)}`,`${what}: ${band(rank,pool.length)} среди ${pool.length} махаллей района, найденных в «Открытом бюджете» · медиана района ${money(med)}`,`${what}: ${band(rank,pool.length)} of the ${pool.length} district mahallas found on Open Budget · district median ${money(med)}`))}
// Mahalla budjeti: this mahalla's own budget on Open Budget (balance, tax income and spending by year).
// Spending categories as the portal names them (codes of the “Mahalla budjeti” payments).
const SPENDCAT={GOV_BUILDING_EQUIPMENT:['Davlat muassasalarini jihozlash','Оснащение госучреждений','Equipment for public buildings'],GOV_BUILDING_REPAIR:['Davlat muassasalarini ta’mirlash','Ремонт госучреждений','Repair of public buildings'],LIGHTS:['Ko‘cha yoritgichlari','Уличное освещение','Street lighting'],INFRA_DEVELOPMENT:['Infratuzilmani rivojlantirish','Развитие инфраструктуры','Infrastructure development'],FAMILY_FINANCIAL_SUPPORT:['Oilalarga moddiy yordam','Материальная помощь семьям','Financial support to families'],ROAD:['Yo‘llar','Дороги','Roads'],BUILD_AND_EQUIPMENT:['Qurilish va jihozlash','Строительство и оснащение','Construction and equipment'],WATER:['Suv ta’minoti','Водоснабжение','Water supply'],GAS:['Gaz ta’minoti','Газоснабжение','Gas supply'],OTHERS:['Boshqa','Другое','Other']};
function fundBlock(){
 const ob=((BUD.link||{})[ID]||{}).ob,F=ob!=null&&(BUD.fund||{})[String(ob)];
 const head=h('h3',{class:'om-fund-h'},t('Mahalla budjeti','Бюджет махалли','Mahalla budget'));
 const why=h('p',{class:'om-psec-why'},t('Mahallaning o‘z budjeti: unga tushgan soliq tushumlari va ular nimaga sarflangani.','Собственный бюджет махалли: поступившие налоги и на что они потрачены.','The mahalla’s own budget: tax income received and what it was spent on.'));
 // No collected figures yet: show nothing rather than an empty box with a promise (Dec 2026 review).
 if(!F)return null;
 const yrs=[...new Set([...Object.keys(F.income||{}),...Object.keys(F.spending||{})])].sort().reverse();
 const tax=(F.income_type||{}).TAX,all=Object.values(F.income_type||{}).reduce((a,v)=>a+v,0);
 return h('div',{class:'om-fund'},head,why,
  h('div',{class:'om-budsum'},h('strong',null,F.balance==null?'—':money(F.balance)),h('span',null,t('joriy qoldiq','текущий остаток','current balance'))),
  compareLine(Object.values(F.income||{}).reduce((a,v)=>a+v,0),Object.values(BUD.fund||{}).map(q=>Object.values(q.income||{}).reduce((a,v)=>a+v,0)),t('jami tushum bo‘yicha','по сумме поступлений','by total income')),
  (()=>{const inc=k=>{const o=(BUD.link[k]||{}).ob,q=o!=null&&BUD.fund[String(o)];return q?Object.values(q.income||{}).reduce((a,v)=>a+v,0):null};
   const pool=Object.keys(BUD.link||{}).map(k=>{const v=inc(k);return v==null?null:perHead(v,k)}).filter(v=>v!=null),mine=perHead(inc(ID)||0,ID);
   return rankLine(mine,pool,t('Bir aholiga tushum','Поступления на жителя','Income per resident'),som)})(),
  h('table',{class:'om-fund-t'},h('thead',null,h('tr',null,h('th',null,t('Yil','Год','Year')),h('th',null,t('Tushum','Поступления','Income')),h('th',null,t('Xarajat','Расходы','Spending')))),
   h('tbody',null,yrs.map(y=>h('tr',null,h('td',null,y),h('td',null,F.income&&F.income[y]?money(F.income[y]):'—'),h('td',null,F.spending&&F.spending[y]?money(F.spending[y]):'—'))))),
  Object.keys(F.spend_cat||{}).length?h('div',{class:'om-fund-cats'},h('h4',null,t('Nimaga sarflangan (barcha yillar)','На что потрачено (все годы)','What it was spent on (all years)')),
   h('ul',null,Object.entries(F.spend_cat).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).map(([k,v])=>h('li',null,h('span',null,pick(SPENDCAT[k]||[k,k,k])),h('strong',null,money(v)))))):
   h('p',{class:'om-note'},t('Portalda bu mahalla bo‘yicha xarajatlar ko‘rsatilmagan.','На портале расходы этой махалли не указаны.','The portal shows no spending for this mahalla.')),
  h('p',{class:'om-meta'},(all&&tax!=null?t(`Tushumlarning ${num(100*tax/all,0)}% — soliq tushumlari. `,`${num(100*tax/all,0)}% поступлений — налоги. `,`${num(100*tax/all,0)}% of income is tax revenue. `):'')+t('Manba: Ochiq budjet portali, “Mahalla budjeti” bo‘limi. Yangilangan: ','Источник: портал «Открытый бюджет», раздел «Бюджет махалли». Обновлено: ','Source: Open Budget portal, “Mahalla budget”. Updated: ')+(F.retrieved||BUD.fund_updated||'—')))}
// (former budget panel loader kept below for other pages)
let budLoading=false;

// The mahalla as it is after the 2025 mergers (research/mergers/unions.py): one shape, figures of all its parts.
function unionPanel(){if(!UN)return '';const nm=(UN.names||[]).join(', ');
 if(UNK!==ID){const rn=D.mahallas[UNK]?D.mahallas[UNK][0]:UNK;return h('p',{class:'om-note om-note-merged'},t('2025-yildan bu hudud ','С 2025 г. эта территория — часть махалли ','Since 2025 this area is part of '),h('a',{href:'/ochiq-mahalla/mahalla/'+UNK+'?lang='+lang+'#union'},rn),t(' mahallasining bir qismi. Birlashgan mahalla ko‘rsatkichlari o‘sha sahifada.','. Показатели объединённой махалли — на её странице.',' mahalla. The merged mahalla\'s figures are on its page.'))}
 const r=R(),rows=M.indicators.map((ind,i)=>[ind,i]).filter(([ind,i])=>UN.v[i]!=null&&!/district/.test(ind.scope));
 return h('section',{class:'om-panel om-union',id:'union'},h('h2',null,t('Birlashgan mahalla (2025)','Объединённая махалля (2025)','Merged mahalla (2025)')),
  h('p',null,t(`Kengash qarori bilan ${nm} shu mahallaga qo‘shilgan. Xaritada birlashgan hudud uzuq chiziq bilan ko‘rsatilgan. Maydoni: ${num(UN.area,2)} km².`,`Решением совета к этой махалле присоединены: ${nm}. На карте объединённая территория показана пунктиром. Площадь: ${num(UN.area,2)} км².`,`By council decision, ${nm} was merged into this mahalla. The map shows the merged area with a dashed line. Area: ${num(UN.area,2)} km².`)),
  h('div',{class:'om-table-wrap'},h('table',{class:'om-table'},h('thead',null,h('tr',null,h('th',null,t('Ko‘rsatkich','Показатель','Indicator')),h('th',null,t('Birlashgan hudud','Объединённая','Merged area')),h('th',null,t('Eski chegara','Прежняя граница','Old boundary')))),
   h('tbody',null,rows.map(([ind,i])=>h('tr',null,h('td',null,pick(ind.label)),h('td',null,fmt(UN.v[i],ind.unit)),h('td',null,fmt(r.v[i],ind.unit))))))),
  h('p',{class:'om-fine'},t('Aholi va qurilish maydoni qismlar bo‘yicha qo‘shib hisoblangan; aholi va qurilish o‘zgarishi aholi/qurilishga, qolganlari maydonga tortilgan o‘rtacha. Biror qismda qiymat bo‘lmasa, bo‘sh qoldirilgan. Tuman ko‘rsatkichlari o‘zgarmaydi.','Население и площадь застройки сложены по частям; изменение населения и застройки взвешено по населению/застройке, прочие — по площади. Если у какой-либо части нет значения, ячейка пустая. Районные показатели не меняются.','Population and built-up area are added up over the parts; population and built-up change are weighted by population / built-up area, the rest by area. A figure missing in any part is left empty. District figures do not change.')))}
// One line for a mahalla that other mahallas were merged into in 2025: its boundary and figures here are the old ones.
function receivingNote(){if(!MG||MERGED)return null;const r=MG.receiving&&MG.receiving[ID];if(!r)return null;const src=MG.sources[r[1]]||{};
 return h('p',{class:'om-note om-note-merged'},h('strong',null,t('2025-yilgi birlashtirish: ','Объединение 2025 г.: ','2025 merger: ')),
  t(`bu mahallaga ${r[0].join(', ')} qo‘shilgan. Chegara va raqamlar birlashtirishdan oldingi holat bo‘yicha.`,`к этой махалле присоединены: ${r[0].join(', ')}. Граница и цифры — по состоянию до объединения.`,`${r[0].join(', ')} ${r[0].length>1?'were':'was'} merged into this mahalla. Boundary and figures show the situation before the merger.`),
  src.url?[' ',h('a',{href:src.url,target:'_blank',rel:'noopener'},t('Qaror ↗','Решение ↗','Decision ↗'))]:null)}
function mergedNote(){if(!MERGED)return null;const [to,key,entry,fuzzy]=MERGED.row,src=MERGED.sources[key];
 const norm=x=>(window.UZS?UZS.fold(x):String(x).toLocaleLowerCase()).replace(/[ʻʼ‘’'`\s.-]/g,'');
 const link=n=>{const hit=Object.entries(D.mahallas).find(([id,r])=>id!==ID&&norm(r[0])===norm(n));return hit?h('a',{href:'/ochiq-mahalla/mahalla/'+hit[0]+'?lang='+lang},n):n};
 return h('p',{class:'om-note om-note-merged'},h('strong',null,t('Birlashtirilgan mahalla: ','Объединённая махалля: ','Merged mahalla: ')),
  t('rasmiy qarorga ko‘ra bu mahalla tugatilib, ','по официальному решению эта махалля упразднена и присоединена к ','by an official decision this mahalla was abolished and joined to '),
  to.map((n,j)=>[j?', ':'',link(n)]),t(' mahallasiga qo‘shilgan',' ',' '),
  ' (',h('a',{href:src.url,target:'_blank',rel:'noopener'},src.body+', '+src.number+', '+src.date),t(`, ${entry}-band)`,`, п. ${entry})`,`, item ${entry})`),'. ',
  t('Xaritadagi poligon birlashtirishdan oldingi chegarani ko‘rsatadi, ko‘rsatkichlar ham eski hudud bo‘yicha.','Полигон на карте показывает границу до объединения, показатели тоже рассчитаны по старой территории.','The map polygon shows the boundary before the merger, and the indicators refer to that old area.'),
  fuzzy?' '+t('(Nomi yozilishiga qarab moslashtirilgan — tekshirib ko‘ring.)','(Сопоставлено по написанию названия — проверьте.)','(Matched by spelling of the name — please check.)'):'')}
function overlapNote(){if(!OVERLAP.length)return null;const top=OVERLAP.slice().sort((a,b)=>b[3]-a[3]);
 return h('p',{class:'om-note om-note-exp'},h('strong',null,t('Chegara haqida ogohlantirish: ','Предупреждение о границах: ','Boundary warning: ')),
  t('bu mahalla poligoni boshqa mahalla(lar) bilan ustma-ust tushadi — ','полигон махалли перекрывается с другими махаллями — ','this mahalla’s polygon overlaps other mahallas — '),
  top.slice(0,4).map((o,j)=>[j?', ':'',h('a',{href:'/ochiq-mahalla/mahalla/'+o[0]+'?lang='+lang},o[1]),' ('+o[2]+', '+o[3]+'%)']),top.length>4?' …':'',
  t('. Foiz — kichikroq poligonning qoplangan qismi. Aholi va boshqa yig‘indilar ikki marta hisoblangan bo‘lishi mumkin.','. Процент — доля меньшего полигона. Население и другие суммы могут учитываться дважды.','. The percentage is the share of the smaller polygon. Population and other totals may be counted twice.'),' ',
  h('a',{href:'/ochiq-mahalla/haqida?lang='+lang},t('Batafsil →','Подробнее →','Details →')))}
function renderChooser(){
 document.documentElement.lang=lang==='kaa'?'kaa-Latn':lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;document.title=t('Mahalla pasportlari','Паспорта махаллей','Mahalla passports')+' · Ochiq Mahalla';
 for(const b of document.querySelectorAll('.om-lang button'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 window.OMNav&&OMNav.render({lang,t,page:'mahalla'});
 const n=Object.values(M.districts).length;navEl=null;
 document.getElementById('app').replaceChildren(
  h('section',{class:'om-hero'},h('div',null,h('h1',null,t('Mahalla pasportlari','Паспорта махаллей','Mahalla passports')),
   h('p',{class:'om-facts'},t(`9 471 ta mahalla, ${n} ta tuman va shahar. Mahallani nomi bo‘yicha qidiring, hudud → tuman → mahalla tartibida tanlang yoki xaritadan bosing.`,`9 471 махалля, ${n} районов и городов. Найдите махаллю по названию, выберите по схеме регион → район → махалля или нажмите на карте.`,`9,471 mahallas in ${n} districts and cities. Search by name, choose region → district → mahalla, or click on the map.`)))),
  navigator(),
  h('p',null,h('a',{class:'om-btn',href:'/ochiq-mahalla/mahalla/52?lang='+lang},t('Namuna: Yangi Vag‘ashti (Urgut)','Пример: Янги Вагашти (Ургут)','Example: Yangi Vag‘ashti (Urgut)'))));
 document.getElementById('omFoot').replaceChildren(h('a',{href:'/ochiq-mahalla/haqida?lang='+lang},t('Loyiha haqida va iqtibos','О проекте и цитирование','About and citation')));
}
let boundaryFailed=false;
async function load(){
 if(!ID){M=await get('/ochiq-mahalla/assets/passport/meta.json');window.OMPlaces&&OMPlaces.wrap(M,()=>lang);renderChooser();return}
 loadNear();loadBudget();loadWalk15();
 [M,D]=await Promise.all([get('/ochiq-mahalla/assets/passport/meta.json'),get('/ochiq-mahalla/assets/passport/d/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json')]);window.OMPlaces&&OMPlaces.wrap(M,()=>lang);
 row=D.mahallas[ID];
 get('/ochiq-mahalla/assets/boundaries/lo/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json').then(fc=>{FC=fc;geometry=fc.features.find(f=>String(f.properties.id)===ID);boundaryFailed=!geometry;drawMap();drawBigMap();['schools','services','kids'].forEach(refill)}).catch(()=>{if(!geometry){boundaryFailed=true;if(['schools','kids','services'].includes(tab))render()}});
 get('/ochiq-mahalla/assets/atlas/overlaps.json').then(o=>{OVERLAP=o[ID]||[];if(OVERLAP.length)render()}).catch(()=>{});
 get('/ochiq-mahalla/assets/atlas/official_flags.json').then(o=>{if(o.ogir_districts.includes(CODE)){OGIR=true;render()}}).catch(()=>{});
 get('/ochiq-mahalla/assets/atlas/mergers.json').then(o=>{MG=o;if(o.ids[ID])MERGED={row:o.ids[ID],sources:o.sources};render()}).catch(()=>{});
 get('/ochiq-mahalla/assets/atlas/unions.json').then(o=>{const u=o.unions;UNK=u[ID]?ID:Object.keys(u).find(k=>u[k].from.includes(ID))||null;if(!UNK)return;UN=u[UNK];render();
  get('/ochiq-mahalla/assets/boundaries/u/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json').then(fc=>{UNG=fc.features.find(f=>f.properties.id===UNK)||null;drawMap();drawBigMap()}).catch(()=>{})}).catch(()=>{});
 render();
}
const R=()=>({name:(n=>n.charAt(0).toUpperCase()+n.slice(1))(lang==='ru'&&window.UZS?UZS.convert(String(row[0]),'uzc'):String(row[0])),v:row[1],st:row[2],hist:row[3],scale:row[4],area:row[5],repaired:row[6],flags:row[7],pct:row[8],peers:row[9],svc:row[10],wp:row[11]});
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
// Stage 14 air quality: yearly PM2.5 for this mahalla from /assets/atlas/air/<district>.json.
let AIR=null,AIRM=null,AIRP=null;
const loadAir=()=>AIRP||(AIRP=Promise.all([fetch('/ochiq-mahalla/assets/atlas/air.json').then(r=>r.json()),fetch('/ochiq-mahalla/assets/atlas/air/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json').then(r=>r.json())]).then(([a,m])=>{AIR=a;AIRM=m}).catch(()=>{AIR={error:true}}));
// Header tile: this mahalla's PM2.5 next to population, so a first visit sees it without opening a tab:
// the current value at the mahalla centre (CAMS forecast via /api/air-now, ~45 km) and the annual satellite mean.
const UGU=()=>t('mkg/m³','мкг/м³','µg/m³');
let airTimer;
// Header tile restored (Dec 2026): PM2.5 now at the mahalla centre (CAMS regional hourly forecast via /api/air-now,
// ~45 km; the server caches it 30 minutes) and the mahalla's latest annual satellite mean (ACAG V6.GL.03).
function airFact(fact){
 clearTimeout(airTimer);
 const label=t('Havodagi PM2.5','PM2.5 в воздухе','PM2.5 in the air');
 const slot=h('div',{class:'om-air-fact',role:'status','aria-live':'polite'},fact(label,'…'));
 const annual=()=>{const a=AIRM&&AIRM[ID];if(!a||!AIR||AIR.error)return null;const s=a[0],v=s[s.length-1],y=AIR.years[AIR.years.length-1];
  return v==null?null:h('small',{class:'om-air-annual'},t(`${y}-yil o‘rtachasi ${num(v,0)} ${UGU()} · JSST tavsiyasi ${AIR.who}`,`среднее за ${y} г. ${num(v,0)} ${UGU()} · рекомендация ВОЗ ${AIR.who}`,`${y} annual mean ${num(v,0)} ${UGU()} · WHO guideline ${AIR.who}`))};
 const refresh=async(tries=0)=>{
  if(!slot.isConnected&&tries>0)return;
  if(!geometry&&tries<40){airTimer=setTimeout(()=>refresh(tries+1),300);return}
  let card,delay=1800000;
  try{
   const c=centre(geometry.geometry);
   const r=await fetch(`/api/air-now?lat=${c[1].toFixed(2)}&lon=${c[0].toFixed(2)}`,{cache:'no-cache'});
   const j=await r.json(),p=j.places?.[0],time=p?.time||j.time;
   if(!r.ok||!Number.isFinite(p?.pm25)||p.pm25<0||!time)throw Error();
   const hour=time.slice(11,16),stale=j.stale||time.slice(0,13)!==new Date(Date.now()+18000000).toISOString().slice(0,13);
   if(stale)delay=300000;
   card=fact(label,num(p.pm25,0)+' '+UGU(),(stale?t('oxirgi ma’lumot ','последние данные ','last available ')+time.slice(0,10)+' ':t('hozir, ','сейчас, ','now, '))+hour+' · '+t('CAMS prognozi: ~45 km katakning qiymati, mahallaniki emas','прогноз CAMS: значение ячейки ~45 км, не самой махалли','CAMS forecast: value of a ~45 km grid cell, not this mahalla'));
  }catch{
   delay=60000;
   card=fact(label,'—',t('Hozirgi prognoz mavjud emas','Текущий прогноз недоступен','Current forecast unavailable'));
  }
  if(tries>0&&!slot.isConnected)return;
  await loadAir();const an=annual();if(an)card.append(an);
  slot.replaceChildren(card);
  airTimer=setTimeout(()=>refresh(1),delay)
 };
 airTimer=setTimeout(()=>refresh(),0);
 return slot
}

// Parent territory's foreign trade (SIAT 2360/2361) from the lazy module trade.js.
// Routing-data check (Stage 13 audit): show an access result only when routes could be computed for at
// least 80% of the mahalla's modelled population. Missing, below-check and modelled-zero are labelled apart.
const ROUTE_OK=80;
// Stage 13.6: walking route to a school for children aged 7-13 (row[12]: within 1 km, within 2 km, mean route,
// routed %, status (access_status.py), mapped schools inside, % of children counted). Wording: window.OMEv.
function eduCard(){const e=row[12];if(!e)return null;const st=e[4],E=OMEv.school(t,num,{share:e[0],km:1,inside:e[5],status:st,routed:e[3],counted:e[6]});
 return h('article',{class:'om-card om-card-wide'},h('div',{class:'om-card-head'},h('h3',null,t('Maktabga piyoda yo‘l (7–13 yoshli bolalar)','Пешком до школы (дети 7–13 лет)','Walking to school (children aged 7–13)'),info('edu_school',t('Maktabga piyoda yo‘l','Пешком до школы','Walking to school'))),badge('model')),
  st===2?[h('p',{class:'om-value'},OMEv.share(e[0],num)),h('p',{class:'om-meta'},t(`bolalarning maktabgacha piyoda yo‘li 1 km dan oshmaydi; 2 km gacha — ${OMEv.share(e[1],num)}`,`детей живут не дальше 1 км пешком от школы; до 2 км — ${OMEv.share(e[1],num)}`,`of children live within a 1 km walk of a school; within 2 km: ${OMEv.share(e[1],num)}`)),h('p',{class:'om-meta'},t('O‘rtacha yo‘l ','Средний путь ','Mean route ')+num(e[2]/1000,1)+' km'+t(' — uzoqroqda yashaydigan bolalar o‘rtachani oshiradi',' — его увеличивают дети, живущие дальше',' — pulled up by the children who live farther away')+' · '+t('yo‘l topilgan: ','маршрут найден: ','routed: ')+num(e[3])+'%')]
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
  h('p',{class:'om-legend'},t('Shifoxonalargacha masofa ko‘rsatilmaydi: xaritani tekshirish uchun shifoxonalarning rasmiy soni yo‘q.','Доступность больниц не показывается: нет официального числа больниц для проверки карты.','Hospital access is not shown: there is no official hospital count to check the map against.')))}
// Schools tab: walking-route figures (Stage 13.6), schools inside the mahalla and the nearest ones (Giga points).
const SCH_TYPE=[['umumiy o‘rta','общеобразовательная','general secondary'],['ixtisoslashtirilgan','специализированная','specialised'],['maktab-internat','школа-интернат','boarding']];
function rings(g){return !g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]}
function inRing(x,y,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
function inPoly(x,y,g){return rings(g).some(p=>inRing(x,y,p[0])&&!p.slice(1).some(hh=>inRing(x,y,hh)))}
function centre(g){let sx=0,sy=0,n=0;for(const p of rings(g))for(const [x,y] of p[0]){sx+=x;sy+=y;n++}return n?[sx/n,sy/n]:null}
const kmDist=(a,b)=>{const q=Math.PI/180;return 6371*Math.hypot((b[0]-a[0])*q*Math.cos((a[1]+b[1])/2*q),(b[1]-a[1])*q)};
function schoolLabel(p){return (p[2]!=null?t(`${p[2]}-son maktab`,`Школа № ${p[2]}`,`School No. ${p[2]}`):t('Maktab','Школа','School'))+' · '+pick(SCH_TYPE[p[3]])}
// Walking routes on the OpenStreetMap road and path network, from the mahalla centre to the nearest schools.
// Asked from the visitor's browser of the FOSSGIS routing service (routing.openstreetmap.de, foot profile);
// only the two public points are sent. The route illustrates the walk; the indicator above is the model's average
// over where children live, so the two can differ.
const ROUTES={};let routeLayer=null,routeSeq=0;
// profile 'foot' (default) or 'car': FOSSGIS serves both from OpenStreetMap roads.
async function walkRoute(c,p,profile='foot'){const k=(profile==='car'?'car:':'')+c.map(x=>x.toFixed(5)).join(',')+';'+p[0].toFixed(5)+','+p[1].toFixed(5);
 if(ROUTES[k])return ROUTES[k];
 try{const s=sessionStorage.getItem('om-rt:'+k);if(s)return ROUTES[k]=JSON.parse(s)}catch{}
 const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),9000);
 try{const r=await fetch(`https://routing.openstreetmap.de/routed-${profile}/route/v1/driving/${k.replace(/^car:/,'')}?overview=full&geometries=geojson`,{signal:ctl.signal});
  const j=await r.json();if(j.code!=='Ok'||!j.routes||!j.routes[0])return null;
  const o={km:j.routes[0].distance/1000,min:j.routes[0].duration/60,line:j.routes[0].geometry.coordinates.map(([x,y])=>[+y.toFixed(5),+x.toFixed(5)])};
  try{sessionStorage.setItem('om-rt:'+k,JSON.stringify(o))}catch{}return ROUTES[k]=o}
 catch{return null}finally{clearTimeout(tm)}}
const yrs=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
// Population series r.wp, 2015-2035: official SIAT district totals to 1 January 2026, UN WPP 2024-based
// projection after; allocated to mahallas (SIAT publishes no mahalla population).
const POPY=y=>R().wp?R().wp[y-2015]:null;
const POPNOTE=()=>t('2015–2026: Statistika agentligining tuman bo‘yicha rasmiy aholi soni (1-yanvar), mahallalarga taqsimlangan. 2027–2035 (binafsha): BMT WPP 2024 asosidagi prognoz. Mahallalar bo‘yicha rasmiy aholi soni e’lon qilinmaydi.','2015–2026: официальная численность населения района (Агентство статистики, на 1 января), распределённая по махаллям. 2027–2035 (фиолетовый): прогноз на основе WPP 2024 ООН. Официальная численность по махаллям не публикуется.','2015–2026: official district population (Statistics Agency, 1 January), allocated to mahallas. 2027–2035 (purple): projection based on UN WPP 2024. Official population is not published at mahalla level.');
// Scenario figures are shown rounded ("about 3,500 under this scenario"); the exact model value stays in the title.
function approx(v){if(v==null)return '—';const k=v>=10000?1000:v>=1000?100:10;return num(Math.round(v/k)*k,0)}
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
 const r=R(),p26=POPY(OY),dens=p26!=null&&r.area?p26/r.area:null,rk=districtRank();

 const fact=(label,value,note,big)=>h('div',{class:'om-fact'+(big?' om-fact-big':'')},h('span',null,label),h('strong',null,value),note?h('small',null,note):null);
 const rankNote=x=>x?t(`tumandagi ${x[1]} ta mahalla orasida ${band(x[0],x[1])}`,`${band(x[0],x[1])} среди ${x[1]} махаллей района`,`${band(x[0],x[1])} of ${x[1]} mahallas in the district`):null;
 return h('section',{class:'om-overview'},
  h('div',{class:'om-bigmap-wrap'},mapChips(),h('div',{id:'omBigMap',class:'om-bigmap',role:'img','aria-label':t('Mahalla va tumandagi qo‘shni mahallalar xaritasi','Карта махалли и соседних махаллей района','Map of the mahalla and neighbouring mahallas in the district')}),
   h('p',{id:'omMapNote',class:'om-map-note',role:'status','aria-live':'polite'}),h('p',{class:'om-bigmap-hint om-pieces',id:'omPieces',hidden:true})),
  h('div',{class:'om-facts-col'},
   fact(t('Taxminiy aholi soni, 2026-yil 1-yanvar','Оценка численности населения на 1 января 2026 г.','Estimated population, 1 January 2026'),p26==null?'—':'≈ '+num(estimate(p26),0),t('kishi · Statistika agentligining tuman bo‘yicha so‘nggi rasmiy aholi sonidan mahallaga taqsimlangan baho','человек · оценка: последняя официальная численность района (Агентство статистики), распределённая на махаллю','people · estimate: the Statistics Agency’s latest official district population, allocated to the mahalla'),true),
   h('div',{class:'om-facts-row'},
    fact(t('Maydoni','Площадь','Area'),r.area==null?'—':num(r.area,2)+' km²'),
    fact(t('Aholi zichligi','Плотность населения','Population density'),dens==null?'—':'≈ '+(dens<10?num(dens,1):num(estimate(dens),0)),t('kishi / km²','чел. / км²','people / km²')+(rk.dens?' · '+rankNote(rk.dens):''))),
   h('div',{class:'om-facts-row om-now'},
    window.OMWeather?OMWeather({h,t,num,fact,point:()=>geometry&&centre(geometry.geometry)}):null,
    airFact(fact))));
}
// What each section of indicators is for (shown on the section cards above the detail view).

// Indicator sections grouped by the themes development programmes screen mahallas on
// (e.g. infrastructure gaps, vulnerability, economic potential); every section stays, only the order changes.
const THEMES=[
 ['people',['Aholi va turar joy','Население и расселение','People and settlement'],['Bu yerda qancha odam yashaydi va soni qanday o‘zgarmoqda — har qanday investitsiya rejasining asosi','Сколько людей живёт и как меняется — основа любого плана инвестиций','How many people live here and how that is changing: the basis of any investment plan'],['demo']],
 ['services',['Asosiy xizmatlar','Базовые услуги','Basic services'],['Maktab, bog‘cha va tibbiyot muassasalarigacha masofa — infratuzilmadagi bo‘shliqlar','Доступ к школам, детским садам и медпомощи — пробелы инфраструктуры','Access to schools, kindergartens and health care: infrastructure gaps'],['schools','kids','services']],
 ['climate',['Iqlim xavfi va bardoshlilik','Климатические риски и устойчивость','Climate risk and resilience'],['Issiqlik, qurg‘oqchilik, yog‘in, ko‘kalamzorlik va 2035-yil ssenariylari — moslashish ehtiyoji','Жара, засуха, осадки, зелёный покров и сценарии 2035 — потребность в адаптации','Heat, drought, rainfall, green cover and 2035 scenarios: adaptation needs'],['env','climate','future']],
 ['hazards',['Atrof-muhit xavflari','Экологические угрозы','Environmental hazards'],['Chang, sho‘rlanish, suv toshqini va Orol dengizi ta’siri','Пыль, засоление, паводки и влияние Аральского моря','Dust, salinity, flooding and the Aral Sea'],['hazard']],
 ['economy',['Iqtisodiy sharoit','Экономические условия','Economic conditions'],['Ish haqi, ishsizlik, korxonalar va suv ta’minoti — tuman bo‘yicha','Зарплата, безработица, предприятия и водоснабжение — на уровне района','Wages, unemployment, firms and water supply, at district level'],['district']]];
const THEME_OF={demo:'people',schools:'services',kids:'services',services:'services',env:'climate',climate:'climate',future:'climate',hazard:'hazards',district:'economy'};

// Indicators measured against a reference (zero = normal): a value on the unfavourable side of the reference is
// never listed as a strength, however it ranks nationally, and the reference is named beside the value.
const SIGNED={rain_anomaly_2025:['1991–2020-yillar me’yoriga nisbatan','к норме 1991–2020 гг.','vs the 1991–2020 normal'],pdsi_2024:['0 — odatdagi namlik','0 — обычная влажность','0 = normal moisture'],vegetation_change:['2019–20 bilan solishtirganda','по сравнению с 2019–20','vs 2019–20']};
// District statistics as context: one value for the whole district, ranked among distinct districts (each counted
// once), never among mahallas and never used to order mahallas within a district.
// Label goes on the largest piece; pieces of at least 5% of its size lying over ~300 m away are counted as separate.
function pieces(g){const polys=g.type==='MultiPolygon'?g.coordinates:[g.coordinates];
 const ar=r=>{let a=0;for(let k=0,j=r.length-1;k<r.length;j=k++)a+=(r[j][0]+r[k][0])*(r[j][1]-r[k][1]);return Math.abs(a/2)};
 const bb=r=>r.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[1e9,1e9,-1e9,-1e9]);
 const P=polys.map(q=>({a:ar(q[0]),b:bb(q[0])})).sort((x,y)=>y.a-x.a),m=P[0];
 const gap=(u,v)=>Math.max(0,Math.max(u[0],v[0])-Math.min(u[2],v[2]),Math.max(u[1],v[1])-Math.min(u[3],v[3]));
 const far=P.slice(1).filter(q=>q.a>=.05*m.a&&gap(q.b,m.b)>.003).length;
 const r=polys.find(q=>ar(q[0])===m.a)[0];let cx=0,cy=0,A=0;for(let k=0,j=r.length-1;k<r.length;j=k++){const c=r[j][0]*r[k][1]-r[k][0]*r[j][1];A+=c;cx+=(r[j][0]+r[k][0])*c;cy+=(r[j][1]+r[k][1])*c}
 return {at:A?[cy/(3*A),cx/(3*A)]:[(m.b[1]+m.b[3])/2,(m.b[0]+m.b[2])/2],far}}
let baseMode=(()=>{try{return localStorage.getItem('om-base')==='sat'?'sat':'map'}catch{return 'map'}})();
// Boundary styles: dark lines on the street map, light lines on satellite imagery.
const bstyle=me=>me?{color:baseMode==='sat'?'#FFD23F':'#A3213D',weight:3.5,fillColor:baseMode==='sat'?'#FFD23F':'#A3213D',fillOpacity:baseMode==='sat'?.06:.12}
 :baseMode==='sat'?{color:'#FFFFFF',weight:1.6,opacity:.85,fillColor:'#FFFFFF',fillOpacity:.04}:{color:'#2F4A63',weight:1.6,opacity:.9,fillColor:'#6F8FAF',fillOpacity:.08};
function drawBigMap(){
 const el=document.getElementById('omBigMap');if(!el||!window.L||!FC)return;
 if(bigMap)bigMap.remove();
 bigMap=L.map(el,{scrollWheelZoom:false,attributionControl:true});
 const base={map:L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}),
  sat:L.layerGroup([L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:18,attribution:'Imagery © Esri, Maxar, Earthstar Geographics'}),
   L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:18,opacity:.85})])};
 base[baseMode].addTo(bigMap);
 let mine=null;
 bigCanvas=L.canvas({padding:.3,tolerance:4});  // one canvas for boundaries and facility symbols, so both get clicks
 L.geoJSON(FC,{renderer:bigCanvas,style:f=>bstyle(String(f.properties.id)===ID),
  onEachFeature:(f,l)=>{const id=String(f.properties.id);if(id===ID){mine=l;return}
   l.bindTooltip(f.properties.name||id,{sticky:true});l.on('mouseover',()=>l.setStyle({fillOpacity:.25}));l.on('mouseout',()=>l.setStyle(bstyle(false)));
   l.on('click',()=>{location.href='/ochiq-mahalla/mahalla/'+id+'?lang='+lang})}}).addTo(bigMap);
 const ul=UNG?L.geoJSON(UNG,{interactive:false,style:{color:'#1C2526',weight:2.5,dashArray:'6 5',fill:false}}).addTo(bigMap):null;
 if(mine){mine.bringToFront();const pc=pieces(geometry.geometry||geometry);
  const pe=document.getElementById('omPieces');if(pe){pe.hidden=!pc.far;pe.textContent=pc.far?t(`Chegara ${pc.far+1} ta alohida bo‘lakdan iborat: manba ma’lumotida mahallaga bir-biridan uzoq yerlar ham kiritilgan. Xato deb o‘ylasangiz, «Xato haqida xabar berish» tugmasi orqali yozing.`,`Граница состоит из ${pc.far+1} отдельных частей: в исходных данных к махалле отнесены и удалённые участки. Если это ошибка, сообщите через «Сообщить об ошибке».`,`This boundary has ${pc.far+1} separate pieces: the source data assigns land some distance away to this mahalla. If that looks wrong, use “Report an error”.`):''}bigMap.fitBounds(ul?ul.getBounds():mine.getBounds().pad(.5),{padding:[24,24],maxZoom:16})}
 addFacilityLayers();
 // Map | Satellite switch (top right). The choice is remembered on this device.
 const Switch=L.Control.extend({options:{position:'topright'},onAdd(){
  const box=L.DomUtil.create('div','om-basesw');box.setAttribute('role','group');box.setAttribute('aria-label',t('Xarita turi','Тип карты','Map type'));
  L.DomEvent.disableClickPropagation(box);L.DomEvent.disableScrollPropagation(box);
  const btn=(k,label)=>{const b=L.DomUtil.create('button','',box);b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(baseMode===k));
   b.onclick=()=>{if(baseMode===k)return;base[baseMode].remove();baseMode=k;base[k].addTo(bigMap);for(const l of Object.values(base))l.bringToBack&&l.bringToBack();
    try{localStorage.setItem('om-base',k)}catch{}for(const x of box.children)x.setAttribute('aria-pressed',String(x===b));
    bigMap.eachLayer(l=>{if(l.feature&&l.setStyle)l.setStyle(bstyle(String(l.feature.properties.id)===ID))});ul&&ul.setStyle({color:k==='sat'?'#FFF':'#1C2526'});bigMap.getContainer().classList.toggle('om-sat',k==='sat')};return b};
  btn('map',t('Xarita','Схема','Map'));btn('sat',t('Sun’iy yo‘ldosh','Спутник','Satellite'));return box}});
 new Switch().addTo(bigMap);bigMap.getContainer().classList.toggle('om-sat',baseMode==='sat');
 if(ul&&baseMode==='sat')ul.setStyle({color:'#FFF'});
 bigMap.once('focus',()=>bigMap.scrollWheelZoom.enable());el.addEventListener('click',()=>bigMap.scrollWheelZoom.enable(),{once:true});
}
function side(){
 const r=R(),available=r.st.filter(x=>x===0).length;
 return h('aside',{class:'om-side'},
  h('section',{class:'om-panel'},h('h2',null,t('O‘xshash mahallalar','Похожие махалли','Similar mahallas')),
   h('p',{class:'om-small'},t('Aholi zichligi, qurilgan maydon ulushi va hajmi bo‘yicha eng o‘xshash beshta mahalla. O‘xshashlik faqat tavsif uchun, sabab-oqibat bog‘liqligini anglatmaydi.','Пять махаллей, наиболее сходных по плотности населения, доле застройки и площади. Сходство носит описательный характер и не предполагает причинно-следственной связи.','The five mahallas most similar in population density, built-up share and area. The similarity is descriptive and does not imply a causal relationship.')),
   r.peers.length?h('ol',{class:'om-peers'},r.peers.map(([pid,dist,name,code,chg])=>h('li',null,h('a',{href:'/ochiq-mahalla/mahalla/'+pid+'?lang='+lang},h('strong',null,name),' ',h('span',null,M.districts[code][0]+' · '+M.regions[M.districts[code][1]])),h('span',{class:'om-peer-val',title:t('Aholi o‘zgarishi, 2020–2025','Изменение населения 2020–25','Population change 2020–25')},chg==null?'—':(chg>0?'+':'')+num(chg)+'%')))):h('p',null,pick(STATUS[1]))),
  h('p',{class:'om-small om-side-guide'},t(`Ma’lumoti bor: ${r.v.length} ta ko‘rsatkichdan ${available} tasi. `,`Доступно: ${available} из ${r.v.length} показателей. `,`Available: ${available} of ${r.v.length} indicators. `),h('a',{href:'/qollanma?lang='+lang+'#terms'},t('Belgilar nimani anglatadi?','Что означают метки?','What do the labels mean?'))));
}
async function share(btn){
 const url=location.origin+'/ochiq-mahalla/mahalla/'+ID+'?lang='+lang;
 try{if(navigator.share){await navigator.share({title:document.title,url});return}await navigator.clipboard.writeText(url);btn.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied')}catch{prompt(t('Havola','Ссылка','Link'),url)}
}
// Navigation between mahallas: search across the whole country, region > district > mahalla selectors,
// and previous/next within the district. The national names index (~90 KB) loads only when it is used.
let NAMES=null,namesP=null,navEl=null,navLang=null;
const nnorm=x=>UZS.fold(x).replace(/[ʻʼ‘’'`\s.,-]/g,'');
const ensureNames=()=>namesP=namesP||get('/ochiq-mahalla/assets/atlas/names.json').then(n=>NAMES=n);
const mhref=id=>'/ochiq-mahalla/mahalla/'+encodeURIComponent(id)+'?lang='+lang+(new URLSearchParams(location.search).get('view')==='citizen'?'&view=citizen':'');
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
  add(r=>String(r[0])===raw);add(r=>nnorm(r[1]).startsWith(q));add(r=>nnorm(r[1]).includes(q));add(r=>nnorm(UZS.place(window.OMPlaces?OMPlaces.allDistrict(r[2],dn(r[2])):dn(r[2]))).includes(q));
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



// ================= Question bars (Dec 2026 redesign) =================
// The passport answers a resident's questions first: one bar per question, with an icon and the short answer
// visible before it is opened. Facilities come from one small district file (web/atlas/near/<code>.json, built
// by prepare_nearby.py): the points around the district and, per mahalla, those inside and the nearest outside.
let NEAR=null,nearBusy=false,FAC={},facOn={s:false,h:false,k:false},bigCanvas=null;
const NEARM=()=>NEAR&&NEAR.m&&NEAR.m[ID];
function loadNear(){if(nearBusy)return;nearBusy=true;
 get('/ochiq-mahalla/assets/atlas/near/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json').then(d=>{NEAR=d;['schools','services','kids','demo'].forEach(refill);addFacilityLayers()})
  .catch(()=>{NEAR={error:true};['schools','services','kids'].forEach(refill)})}
function loadBudget(){if(budBusy)return;budBusy=true;
 get('/ochiq-mahalla/assets/atlas/budget/'+encodeURIComponent(CODE)+'.json').then(d=>{BUD=d;refill('budget');refill('fund');refill('schools')}).catch(()=>{BUD={error:true};refill('budget');refill('fund')})}
const HGROUP={family:[['Oilaviy poliklinika yoki QVP','Семейная поликлиника или СВП','Family clinic or rural health post'],'#1E7A5A'],
 doctors:[['Shifokorlik punkti','Врачебный пункт','Doctor’s post'],'#4E9E7E'],
 clinic:[['Poliklinika yoki klinika','Поликлиника или клиника','Polyclinic or clinic'],'#3A7DBE'],
 hospital:[['Shifoxona','Больница','Hospital'],'#1F4E8C'],
 specialist:[['Ixtisoslashgan (stomatologiya va boshqalar)','Специализированные (стоматология и др.)','Specialist (dental and other)'],'#7A7F87']};
const HORDER=['family','doctors','clinic','hospital','specialist'];
const SCHOOL_C='#C62828',KG_C='#6A4CE2';
// Line icons, 24×24, stroke = currentColor.
const ICON={
 school:'<path d="M3 10.5 12 5l9 5.5"/><path d="M5 10v9h14v-9"/><path d="M10 19v-4.5h4V19"/><path d="M12 5V2.5h3"/>',
 health:'<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
 kids:'<circle cx="12" cy="6.5" r="2.5"/><path d="M7 21v-5l-2-3 4-3h6l4 3-2 3v5"/><path d="M10 21v-4h4v4"/>',
 ballot:'<path d="M4 11h16v9H4z"/><path d="M8 11V4h8v7"/><path d="m10 7.5 1.5 1.5L14 6.5"/><path d="M9 15h6"/>',
 fund:'<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 10v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4"/><path d="M5 14v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4"/>',
 people:'<circle cx="9" cy="8" r="3"/><path d="M3.5 20c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.6c3 .1 5 2.2 5 5.4"/>',
 park:'<path d="M12 3 6.5 10h3L6 15h12l-3.5-5h3z"/><path d="M12 15v6"/>',
 map:'<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13M15 6.5v13"/>'};
function icon(name){const s=document.createElementNS(SVG,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=ICON[name];return s}
const QS=[
 ['schools','school',SCHOOL_C,['Eng yaqin maktab qayerda?','Где ближайшая школа?','Where is the nearest school?']],
 ['services','health','#1E7A5A',['Eng yaqin sog‘liqni saqlash muassasasi qayerda?','Где ближайшее медицинское учреждение?','Where is the nearest health facility?']],
 ['kids','kids',KG_C,['Bog‘cha yoshidagi bolalar qancha, bog‘chalar qayerda?','Сколько детей дошкольного возраста и где детские сады?','How many pre-school children live here, and where are the kindergartens?']],
 ['budget','ballot','#B5651D',['Mahallamiz Tashabbusli budjetda qanday natijaga erishgan?','Каковы итоги махалли в Инициативном бюджете?','How has our mahalla done in the participatory budget?']],
 ['fund','fund','#8A6D1F',['Mahalla budjetiga qancha tushgan va nimaga sarflangan?','Сколько поступило в бюджет махалли и на что потрачено?','What has the mahalla budget received, and what was it spent on?']]];
// ---------- Phase 5.4: "15-minute mahalla" block ----------
// Data: prepare_walking.py folds research/walking_access/ into /assets/passport/walking/
// meta.json (method, attribution, district completeness) + d/<district>.json
// (mahallas[id]=[origin_kind,school,kindergarten,clinic,park]; service=[origin_min|null,
// within15_pct|null,routed_pct|null,origin_status,share_status,facility]; status 0 published,
// 1 register-, 2 routed-, 3 overlap-suppressed, 4 unavailable; suppressed = null, never zero;
// a computed 0% share is real and shown). Clinic = ALL mapped clinics (Sobir, 2026-12-27),
// labelled mapped with district completeness. Defaults (reversible): block hidden where no
// service is published; count denominator = published services. Karakalpak headline/count/
// caveat/share fall back to Uzbek pending native review (not invented).
let W15=null,w15Busy=false;
function loadWalk15(){if(w15Busy||!CODE)return;w15Busy=true;
 Promise.all([get('/ochiq-mahalla/assets/passport/walking/meta.json'),
  get('/ochiq-mahalla/assets/passport/walking/d/'+encodeURIComponent(CODE.replaceAll('+','_'))+'.json')])
  .then(([meta,d])=>{W15={meta,rows:d.mahallas||{}};refillWalk15()})
  .catch(()=>{W15={error:true};refillWalk15()})}
function refillWalk15(){const el=document.getElementById('omWalk15');if(!el)return;
 const inner=walk15Inner();el.hidden=!inner;el.replaceChildren(...(inner||[]))}
const W15_SVC=[['school','school',SCHOOL_C,['Maktab','Школа','School']],
 ['kindergarten','kids',KG_C,['Xaritadagi bog‘cha','Детский сад на карте','Mapped kindergarten']],
 ['clinic','health','#1E7A5A',['Xaritadagi klinika','Клиника на карте','Mapped clinic']]];
// Parks (row[4]) are not shown: most are missing from the map, so "0% within 15 minutes" read as a fact. No
// "x of y services" headline either, until map coverage has been checked against official lists.
const W15_THR=15;
const w15num=v=>new Intl.NumberFormat(lang==='uz'||lang==='uzc'||lang==='kaa'?'ru-RU':loc(),
 {minimumFractionDigits:1,maximumFractionDigits:1}).format(v);
const w15min=v=>v>120?t('2 soatdan ko‘p','больше 2 часов','over 2 hours')
 :w15num(v)+' '+t('daqiqa','мин','min');
// Published services only: [{key,icon,colour,label,minutes,share}] in fixed order.
function walk15Services(){const r=W15&&W15.rows&&W15.rows[ID];if(!r)return null;
 const out=[];W15_SVC.forEach(([k,ic,c,lab],i)=>{const s=r[i+1];
  if(s&&s[3]===0&&s[0]!=null)out.push({key:k,ic,c,lab,minutes:s[0],
   share:s[4]===0&&s[1]!=null?s[1]:null})});
 return out.length?{originKind:r[0],services:out}:null}
// District register completeness for kindergarten/clinic, from meta: shown whether the
// service is published (how much of the register the map holds) or suppressed (why absent).
function walk15Completeness(){const d=W15&&W15.meta&&W15.meta.districts&&W15.meta.districts[CODE];
 if(!d)return null;const parts=[];
 for(const [k,lab] of [['kindergarten',['bog‘chalar','детских садов','kindergartens']],
                       ['clinic',['klinikalar','клиник','clinics']]]){
  const m=d[k];if(!m||m.completeness_pct==null)continue;
  const pct=num(m.completeness_pct,0),shown=m.register_gate==='pass';
  parts.push(shown?t(`tumanda xaritada ${pick(lab)}ning taxminan ${pct}%i belgilangan (${m.mapped_inside}/${num(m.official,0)})`,
                     `на карте отмечено около ${pct}% ${pick(lab)} района (${m.mapped_inside}/${num(m.official,0)})`,
                     `about ${pct}% of the district’s ${pick(lab)} are mapped (${m.mapped_inside}/${num(m.official,0)})`)
   :t(`${pick(lab)} ko‘rsatilmadi: tumanda xaritada ularning atigi ${pct}%i belgilangan (${m.mapped_inside}/${num(m.official,0)}), baho ishonchsiz bo‘lardi`,
      `${pick(lab)} не показаны: на карте лишь ${pct}% из них в районе (${m.mapped_inside}/${num(m.official,0)}), оценка была бы ненадёжной`,
      `${pick(lab)} not shown: only ${pct}% of the district’s are mapped (${m.mapped_inside}/${num(m.official,0)}), an estimate would mislead`))}
 if(!parts.length)return null;
 const s=parts.join('; ');return s.charAt(0).toUpperCase()+s.slice(1)+'.'}
function walk15ShareText(m){const name=R().name;
 const lines=m.services.map(s=>pick(s.lab)+' '+w15min(s.minutes)).join(' · ');
 const text=`${name}: ${t('15 daqiqalik mahallami?','Махалля 15 минут?','A 15-minute mahalla?')} ${lines}. `
  +t('Model bahosi: piyoda 5 km/soat, faqat xaritadagi klinika va bog‘chalar.','Модельная оценка: пешком 5 км/ч, только клиники и детские сады на карте.','Modelled: walking at 5 km/h, mapped clinics and kindergartens only.');
 // Share text is not DOM, so uzscript's page conversion does not reach it: convert explicitly.
 return window.UZS&&(lang==='uz'||lang==='uzc')?UZS.convert(text,lang):text}
function walk15Inner(){const m=walk15Services();if(!m)return null;
 const head=h('div',{class:'om-w15-head'},h('h2',{id:'omWalk15Head'},t('15 daqiqalik mahallami?','Махалля 15 минут?','A 15-minute mahalla?')),badge('model'));
 const url=location.origin+'/ochiq-mahalla/mahalla/'+ID+'?lang='+lang,text=walk15ShareText(m);
 const copyBtn=h('button',{type:'button',class:'om-btn',onclick:async e=>{const b=e.currentTarget;
  try{await navigator.clipboard.writeText(url);b.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied')}
  catch{prompt(t('Havola','Ссылка','Link'),url)}}},t('Havolani nusxalash','Копировать ссылку','Copy link'));
 const completeness=walk15Completeness();
 return [head,
  h('div',{class:'om-w15-grid'},m.services.map(s=>{const inside=s.minutes<=W15_THR;
   return h('div',{class:'om-w15-card '+(inside?'is-in':'is-out'),
     'aria-label':pick(s.lab)+': '+w15min(s.minutes)+', '+(inside?t('15 daqiqa ichida','в пределах 15 минут','within 15 minutes'):t('15 daqiqadan uzoq','дальше 15 минут','over 15 minutes'))},
    h('span',{class:'om-w15-lab'},h('span',{class:'om-q-icon',style:'--c:'+s.c},icon(s.ic)),pick(s.lab),
     inside?h('span',{class:'om-w15-tick','aria-hidden':'true'},'✓'):null),
    h('strong',{class:'om-w15-min'},w15min(s.minutes)),
    h('small',null,s.share!=null?t(`aholining ${num(s.share,0)}%i 15 daqiqa ichida`,`${num(s.share,0)}% жителей в пределах 15 минут`,`${num(s.share,0)}% of residents within 15 minutes`):''))})),
  completeness?h('p',{class:'om-legend om-w15-complete'},completeness):null,
  h('p',{class:'om-legend om-w15-caveat'},m.originKind===1
   ?t('Model bahosi: mahalla markazidan eng yaqin muassasagacha piyoda yo‘l, soatiga 5 km, OpenStreetMap yo‘llari bo‘yicha. Klinika va bog‘cha — faqat xaritada belgilanganlari; yaqinroq muassasa bo‘lishi mumkin. © OpenStreetMap ishtirokchilari (ODbL).','Модельная оценка: пешком от центра махалли до ближайшего учреждения, 5 км/ч, по сети OpenStreetMap. Клиники и детские сады — только отмеченные на карте; ближе может быть другое учреждение. © Участники OpenStreetMap (ODbL).','Modelled: walk from the mahalla centre to the nearest facility at 5 km/h over the OpenStreetMap network. Clinics and kindergartens are mapped ones only; a closer facility may exist. © OpenStreetMap contributors (ODbL).')
   :t('Model bahosi: aholi markazidan eng yaqin muassasagacha piyoda yo‘l, soatiga 5 km, OpenStreetMap yo‘llari bo‘yicha. Klinika va bog‘cha — faqat xaritada belgilanganlari; yaqinroq muassasa bo‘lishi mumkin. © OpenStreetMap ishtirokchilari (ODbL).','Модельная оценка: пешком от центра населения махалли до ближайшего учреждения, 5 км/ч, по сети OpenStreetMap. Клиники и детские сады — только отмеченные на карте; ближе может быть другое учреждение. © Участники OpenStreetMap (ODbL).','Modelled: walk from the mahalla’s population centre to the nearest facility at 5 km/h over the OpenStreetMap network. Clinics and kindergartens are mapped ones only; a closer facility may exist. © OpenStreetMap contributors (ODbL).')),
  h('div',{class:'om-w15-share'},
   h('a',{class:'om-btn',href:'https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(text),target:'_blank',rel:'noopener'},'Telegram'),
   h('button',{type:'button',class:'om-btn',onclick:async e=>{const b=e.currentTarget;
     try{if(navigator.share){await navigator.share({title:document.title,text,url});return}
      await navigator.clipboard.writeText(text+' '+url);b.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied')}
     catch{/* share sheet dismissed */}}},t('Ulashish','Поделиться','Share')),
   copyBtn)]}
function walk15Block(){const inner=walk15Inner();
 return h('section',{class:'om-panel om-w15',id:'omWalk15','aria-labelledby':'omWalk15Head',hidden:inner?null:true},...(inner||[]))}
const facName=p=>p[2]==='s'?(p[3]!=null?t(`${p[3]}-son maktab`,`Школа № ${p[3]}`,`School No. ${p[3]}`):t('Maktab','Школа','School')):p[2]==='h'?(p[4]||pick(HGROUP[p[3]][0])):(p[3]||t('Nomsiz bog‘cha','Детский сад без названия','Unnamed kindergarten'));
const facKind=p=>p[2]==='s'?pick(SCH_TYPE[p[4]]||SCH_TYPE[0]):p[2]==='h'?pick(HGROUP[p[3]][0]):t('bog‘cha','детский сад','kindergarten');
const kmTxt=d=>(d<10?new Intl.NumberFormat(lang==='uz'||lang==='uzc'||lang==='kaa'?'ru-RU':loc(),{minimumFractionDigits:1,maximumFractionDigits:1}).format(d):num(d,0))+' '+t('km','км','km');
const lead=(strong,rest)=>[h('strong',null,strong),rest?' · '+rest:''];
function summary(k){
 const m=NEARM(),wait=t('yuklanmoqda…','загрузка…','loading…');
 if(k==='schools'){if(!NEAR)return wait;if(!m||!m.s.length)return t('Ma’lumot yo‘q','Нет данных','No data');
  const ins=m.s.filter(x=>x[2]).length,p=NEAR.pts[m.s[0][0]];
  return ins?lead(t(`Mahalla ichida ${ins} ta maktab`,`В махалле школ: ${ins}`,`${ins} school${ins>1?'s':''} inside the mahalla`),facName(p)):lead(facName(p),kmTxt(m.s[0][1])+' '+t('masofada','отсюда','away'))}
 if(k==='services'){if(!NEAR)return wait;if(!m)return t('Ma’lumot yo‘q','Нет данных','No data');
  const care=['family','doctors','clinic','hospital'].flatMap(g=>(m.h[g]||[]).map(x=>[g,x])).sort((a,b)=>a[1][1]-b[1][1]);
  if(!care.length)return t('Yaqin atrofda xaritada muassasa yo‘q','Поблизости учреждений на карте нет','None mapped nearby');
  const [g,x]=care[0],hosp=(m.h.hospital||[])[0];
  return [h('strong',null,pick(HGROUP[g][0])+' · '+(x[2]?t('mahalla ichida','в махалле','inside the mahalla'):kmTxt(x[1]))),g!=='hospital'&&hosp?' · '+t('shifoxona ','больница ','hospital ')+kmTxt(hosp[1]):'']}
 if(k==='kids'){if(!NEAR)return wait;const kid=m&&m.kid;if(!kid||kid[0]==null)return t('Ma’lumot yo‘q','Нет данных','No data');
  return lead(t(`${num(kid[0],0)} nafar 3–5 yoshli bola`,`${num(kid[0],0)} детей 3–5 лет`,`${num(kid[0],0)} children aged 3–5`),NEAR.kgm.cov!=null?t(`hududda bog‘cha qamrovi ${num(NEAR.kgm.cov)}%`,`охват детсадами в регионе ${num(NEAR.kgm.cov)}%`,`regional pre-school coverage ${num(NEAR.kgm.cov)}%`):'')}
 if(k==='budget'){if(!BUD)return wait;if(BUD.error)return t('Yuklanmadi','Не загрузилось','Could not load');
  const P=(BUD.projects||{})[ID]||[],linked=((BUD.link||{})[ID]||{}).ob!=null;
  if(!P.length)return linked?t('G‘olib loyiha topilmadi','Победивших проектов не найдено','No winning projects found'):t('Mahalla Ochiq budjet portalida topilmadi','Махалля не найдена на портале','Mahalla not matched on the portal');
  const ys=P.map(p=>p.y),span=Math.min(...ys)===Math.max(...ys)?String(ys[0]):Math.min(...ys)+'–'+Math.max(...ys);
  return lead(t(`${P.length} ta g‘olib loyiha`,`победивших проектов: ${P.length}`,`${P.length} winning project${P.length>1?'s':''}`),money(sum(P,p=>p.grant))+' · '+span)}
 if(k==='fund'){if(!BUD)return wait;if(BUD.error)return t('Yuklanmadi','Не загрузилось','Could not load');
  const ob=((BUD.link||{})[ID]||{}).ob,F=ob!=null&&(BUD.fund||{})[String(ob)];
  if(!F)return Object.keys(BUD.fund||{}).length?t('Bu mahalla bo‘yicha ma’lumot yo‘q','Нет данных по этой махалле','No figures for this mahalla'):t('Bu tuman bo‘yicha hali yig‘ilmoqda','По этому району данные ещё собираются','Still being collected for this district');
  const ys=Object.keys(F.income||{}).sort(),y=ys[ys.length-1];
  return lead(y?t(`${y}-yil tushumi ${money(F.income[y])}`,`поступления ${y}: ${money(F.income[y])}`,`${y} income ${money(F.income[y])}`):'—',F.balance!=null?t('qoldiq ','остаток ','balance ')+money(F.balance):'')}
 if(k==='demo'){const p=POPY(OY),p0=POPY(OY-5);if(p==null)return t('Ma’lumot yo‘q','Нет данных','No data');
  const ch=p0>0?100*(p/p0-1):null;
  return lead(t(`~${num(p,0)} kishi (${OY})`,`~${num(p,0)} чел. (${OY})`,`~${num(p,0)} people (${OY})`),ch==null?'':(ch>0?'+':'')+num(ch,1)+'% '+t(`${OY-5}-yildan`,`с ${OY-5} г.`,`since ${OY-5}`))}
 return ''}
// A row of a facility list: name, kind, inside/outside, distance, and a button that shows it on the map.
function facRow(x,grouped){const p=NEAR.pts[x[0]];
 return h('li',null,h('button',{type:'button',class:'om-fac-go',onclick:()=>focusFacility(x),'aria-label':t('Xaritada ko‘rsatish: ','Показать на карте: ','Show on the map: ')+facName(p)},
   h('span',{class:'om-fac-dot',style:'background:'+(p[2]==='s'?SCHOOL_C:p[2]==='k'?KG_C:HGROUP[p[3]][1])}),
   h('span',{class:'om-fac-txt'},h('strong',null,facName(p)),(()=>{const lab=[grouped?'':facKind(p),p[2]==='h'?p[6]:''].filter(Boolean).join(' · ');return lab||x[2]?h('small',null,lab,lab&&x[2]?' · ':'',x[2]?h('em',{class:'om-in'},t('mahalla ichida','в махалле','inside the mahalla')):null):null})()),
   h('b',null,kmTxt(x[1]))))}
const facList=(rows,grouped)=>rows.length?h('ul',{class:'om-fac'},rows.map(x=>facRow(x,grouped))):h('p',{class:'om-meta'},t('Yaqin atrofda xaritada belgilanmagan.','Поблизости на карте не отмечено.','None mapped nearby.'));
const mapBtn=(k,label)=>h('button',{type:'button',class:'om-btn om-q-map',onclick:()=>focusKind(k)},icon('map'),' ',label||t('Xaritada ko‘rsatish','Показать на карте','Show on the map'));
const distNote=()=>h('p',{class:'om-legend'},t('Masofa — mahalla markazidan to‘g‘ri chiziq bo‘yicha. Muassasani bossangiz, xaritada yo‘l chiziladi: 5 km gacha piyoda, undan uzoq bo‘lsa — mashinada.','Расстояние — по прямой от центра махалли. Нажмите на учреждение, чтобы построить маршрут: до 5 км — пешком, дальше — на машине.','Distances are straight lines from the mahalla centre. Click a facility to draw the route: on foot up to 5 km, by car beyond that.'));
function qBody(k){
 if(k==='budget'){if(!BUD){loadBudget();return [h('p',{class:'om-loading'},'…')]}return simpleBudget()}
 if(k==='fund'){if(!BUD){loadBudget();return [h('p',{class:'om-loading'},'…')]}if(BUD.error)return [h('p',{class:'om-note'},t('Budjet ma’lumotlarini yuklab bo‘lmadi.','Не удалось загрузить данные бюджета.','Budget data could not be loaded.'))];
  return [fundBlock()||h('div',null,h('p',null,t('Bu mahalla uchun “Mahalla budjeti” ma’lumotlari hali yig‘ilmagan. Ochiq budjet portalidan barcha tumanlar bo‘yicha yig‘ish davom etmoqda; tayyor bo‘lgach, bu yerda tushum, xarajat va qoldiq ko‘rsatiladi.','Данные «Бюджета махалли» по этой махалле ещё не собраны. Сбор с портала «Открытый бюджет» по всем районам продолжается; когда он завершится, здесь появятся поступления, расходы и остаток.','“Mahalla budget” figures for this mahalla have not been collected yet. Collection from the Open Budget portal is continuing across all districts; income, spending and balance will appear here when ready.')),
   h('p',null,h('a',{href:'https://openbudget.uz',rel:'noopener'},t('Ochiq budjet portali ↗','Портал «Открытый бюджет» ↗','Open Budget portal ↗'))))]}
 if(k==='demo'){const r=R(),g=r.wp&&window.OMGrowth?OMGrowth({years:yrs(2015,2035),estimated:true,values:r.wp,official:OY,title:t(`${r.name}: aholi soni, 2015–2035`,`${r.name}: население, 2015–2035`,`${r.name}: population, 2015–2035`),t,num,note:t('Mahalla raqamlari tumanning rasmiy aholisini taqsimlash yo‘li bilan olingan baho.','Цифры махалли — оценка, распределённая из официального итога района.','Mahalla figures are estimates allocated from the official district total.')}):null;
  return [g||'',h('div',{class:'om-grid'},card(ki('population_2026_conditional')))]}
 if(!NEAR){loadNear();return [h('p',{class:'om-loading'},'…')]}
 const m=NEARM();if(NEAR.error||!m)return [h('p',{class:'om-note'},t('Bu mahalla uchun muassasalar ma’lumotini yuklab bo‘lmadi.','Не удалось загрузить данные об учреждениях для этой махалли.','Facility data could not be loaded for this mahalla.'))];
 if(k==='schools'){const ins=m.s.filter(x=>x[2]),out=m.s.filter(x=>!x[2]);
  return [h('div',{class:'om-q-cols'},
   h('div',null,h('h3',null,t('Mahalla hududida','На территории махалли','Inside the mahalla')+' · '+ins.length),ins.length?facList(ins):h('p',{class:'om-meta'},t('Mahalla chegarasi ichida xaritada belgilangan maktab yo‘q.','Внутри границы махалли школ на карте нет.','No mapped school inside the boundary.')),
    h('h3',null,t('Eng yaqinlari','Ближайшие','Nearest')),facList(out),distNote(),mapBtn('s')),
   h('div',null,eduCard()||'')),
   (()=>{const n=((BUD&&BUD.projects&&BUD.projects[ID])||[]).filter(p=>p.cat==='schools').length;return !ins.length&&n?h('p',{class:'om-note'},h('strong',null,t('Ma’lumotlar mos kelmasligi mumkin: ','Возможное расхождение данных: ','Possible data gap: ')),t(`Ochiq budjetda bu mahalla uchun ${n} ta maktab loyihasi qayd etilgan, ammo maktablar ro‘yxatida (Giga) mahalla ichida maktab topilmadi. Ro‘yxat to‘liq bo‘lmasligi yoki loyiha qo‘shni mahalla maktabiga tegishli bo‘lishi mumkin.`,`В «Открытом бюджете» для этой махалли записано проектов по школам: ${n}, но в реестре школ (Giga) внутри границы школ не найдено. Реестр может быть неполным, либо проект относится к школе соседней махалли.`,`Open Budget records ${n} school project${n===1?'':'s'} for this mahalla, but the school register (Giga) shows no school inside its boundary. The register may be incomplete, or the project may belong to a neighbouring mahalla's school.`)):''})(),
   h('p',{class:'om-legend'},t('Manba: Giga maktablar ro‘yxati (UNICEF–XEI), davlat umumta’lim maktablari. Xususiy maktablar kirmagan.','Источник: реестр школ Giga (ЮНИСЕФ–МСЭ), государственные общеобразовательные школы. Частные школы не включены.','Source: Giga school register (UNICEF–ITU), public schools. Private schools are not included.'))]}
 if(k==='services'){
  return [h('div',{class:'om-hgroups'},HORDER.map(g=>h('section',{class:'om-hgroup'},h('h3',null,h('span',{class:'om-fac-dot',style:'background:'+HGROUP[g][1]}),pick(HGROUP[g][0])),facList(m.h[g]||[],true)))),
   distNote(),mapBtn('h'),
   h('details',{class:'om-q-more'},h('summary',null,t('Piyoda yetib borish modeli va xarita to‘liqligi','Модель пешей доступности и полнота карты','Walking-access model and map completeness')),healthCard()||''),
   h('p',{class:'om-legend'},t(`Manba: OpenStreetMap, ${NEAR.release}. Nomlar xaritada qanday yozilgan bo‘lsa, shunday. Xarita to‘liq emas: yaqinroq muassasa bo‘lishi mumkin. Sanitariya-epidemiologiya va veterinariya muassasalari kiritilmagan.`,`Источник: OpenStreetMap, ${NEAR.release}. Названия — как на карте. Карта неполная: ближе может быть другое учреждение. СЭС и ветеринарные учреждения не включены.`,`Source: OpenStreetMap, ${NEAR.release}. Names as recorded on the map. The map is incomplete: a closer facility may exist. Sanitary-epidemiological and veterinary stations are excluded.`))]}
 if(k==='kids'){const kid=m.kid,G=NEAR.kgm;
  const box=(title,key,kindName,value,meta)=>h('article',{class:'om-card'},h('div',{class:'om-card-head'},h('h3',null,title,key?info(key,title):null),badge(kindName)),h('p',{class:'om-value'},value),meta?h('p',{class:'om-meta'},meta):null);
  return [h('div',{class:'om-grid'},
    box(t('3–5 yoshli bolalar','Дети 3–5 лет','Children aged 3–5'),'kg_children','allocated',kid&&kid[0]!=null?fmt(kid[0],'people'):'—',t(`Tuman bo‘yicha rasmiy son (SIAT, ${G.year}), aholi ulushiga qarab taqsimlangan`,`Официальное число по району (SIAT, ${G.year}), распределено по доле населения`,`Official district count (SIAT, ${G.year}), allocated by population share`)+(kid&&kid[1]!=null?' · '+t('oraliq ','разброс ','range ')+num(kid[1],0)+'–'+num(kid[2],0):'')),
    box(t(`Bog‘cha qamrovi (3–7 yosh), hudud, ${G.ey}`,`Охват детсадами (3–7 лет), регион, ${G.ey}`,`Pre-school coverage (ages 3–7), region, ${G.ey}`),'kg_coverage','official',G.cov==null?'—':num(G.cov)+'%',M.regions[region()]+' · '+t(`respublika ${num(G.nat)}%, maqsad 78% · SIAT`,`по стране ${num(G.nat)}%, цель 78% · SIAT`,`national ${num(G.nat)}%, target 78% · SIAT`))),
   kid&&kid[3]?h('p',{class:'om-note om-note-exp'},t('Diqqat: bu poligonda aholi juda ko‘p (25 000+) — baho ishonchsiz.','Внимание: население полигона очень большое (25 000+) — оценка ненадёжна.','Warning: this polygon’s population is very large (25,000+); the estimate is unreliable.')):null,
   h('h3',null,t('OpenStreetMap’da belgilangan bog‘chalar','Детские сады, отмеченные в OpenStreetMap','Kindergartens mapped in OpenStreetMap')),
   h('p',{class:'om-note om-note-exp'},t('Bu ro‘yxat to‘liq emas: OpenStreetMap’da mamlakatdagi bog‘chalarning taxminan 6 foizi bor. Shuning uchun “eng yaqin bog‘cha” deb ko‘rsatilmaydi. Rasmiy ro‘yxat Vazirlikdan olingach, to‘liq ma’lumot qo‘shiladi.','Список неполный: в OpenStreetMap отмечено лишь около 6% детских садов страны, поэтому «ближайший детсад» не указывается. Полные данные появятся после получения официального списка от министерства.','This list is incomplete: OpenStreetMap holds only about 6% of the country’s kindergartens, so no “nearest kindergarten” is claimed. Full data will be added once the official list arrives from the Ministry.')),
   facList(m.k),mapBtn('k',t('Bog‘chalarni xaritada ko‘rsatish','Показать детсады на карте','Show kindergartens on the map'))]}
 return []}
// The questions sit side by side in one row; the open one's answer fills a single panel below the row.
let openQ=null;
function questionBars(){
 return h('section',{class:'om-qs','aria-labelledby':'omQsHead'},
  h('h2',{id:'omQsHead',class:'om-qs-head'},t('Mahallangiz haqida','О вашей махалле','About this mahalla')),
  h('div',{class:'om-qrow',role:'tablist'},QS.map(([k,ic,c,q])=>h('button',{type:'button',class:'om-q',id:'q-'+k,'data-k':k,role:'tab','aria-selected':'false','aria-controls':'omQPanel',onclick:()=>toggleQ(k)},
   h('span',{class:'om-q-icon',style:'--c:'+c},icon(ic)),
   h('span',{class:'om-q-text'},h('span',{class:'om-q-title'},pick(q)),h('span',{class:'om-q-ans','data-ans':k},summary(k))),
   h('span',{class:'om-q-chev','aria-hidden':'true'})))),
  h('div',{class:'om-q-body',id:'omQPanel',role:'tabpanel',hidden:true}))}
function toggleQ(k,keep){const panel=document.getElementById('omQPanel');if(!panel)return;
 openQ=openQ===k&&!keep?null:k;
 for(const b of document.querySelectorAll('.om-qrow .om-q')){const on=b.dataset.k===openQ;b.classList.toggle('is-open',on);b.setAttribute('aria-selected',String(on))}
 if(!openQ){panel.hidden=true;delete panel.dataset.k;delete panel.dataset.filled;panel.replaceChildren();history.replaceState(null,'',location.pathname+location.search);return}
 panel.hidden=false;panel.dataset.k=openQ;panel.setAttribute('aria-labelledby','q-'+openQ);fillQ(openQ);history.replaceState(null,'','#q='+openQ)}
function fillQ(k){const b=document.querySelector('.om-q-body[data-k="'+k+'"]');if(!b)return;b.dataset.filled='1';
 b.replaceChildren(...[].concat(qBody(k)).filter(c=>c!=null&&c!==false&&c!==''))}
function refill(k){const a=document.querySelector('[data-ans="'+k+'"]');if(a)a.replaceChildren(...[].concat(summary(k)));
 const b=document.querySelector('.om-q-body[data-k="'+k+'"][data-filled]');if(b)fillQ(k)}
function openFromHash(){const k=(location.hash.match(/[#&](?:q|tab)=(\w+)/)||[])[1];if(!k||!document.getElementById('q-'+k))return;
 toggleQ(k,true);setTimeout(()=>document.querySelector('.om-qs').scrollIntoView({block:'start',behavior:'smooth'}),250)}
// ---------- facilities on the big map ----------
function addFacilityLayers(){
 if(!bigMap||!NEAR||NEAR.error)return;const m=NEARM();if(!m)return;
 for(const g of Object.values(FAC))g.remove();FAC={};
 const cv=bigCanvas,seen=new Set();
 const add=(kind,x)=>{if(seen.has(x[0]))return;seen.add(x[0]);const p=NEAR.pts[x[0]],fill=p[2]==='s'?SCHOOL_C:p[2]==='k'?KG_C:HGROUP[p[3]][1];
  const mk=OMGlyph.marker([p[0],p[1]],{renderer:cv,glyph:p[2]==='s'?'school':p[2]==='k'?'kindergarten':'health',size:x[2]?11:9,fillColor:fill})
   .bindTooltip(facName(p)+' · '+kmTxt(x[1]),{direction:'top',offset:[0,-9]}).on('click',()=>focusFacility(x,true));
  (FAC[kind]||(FAC[kind]=L.layerGroup())).addLayer(mk)};
 m.s.forEach(x=>add('s',x));HORDER.forEach(g=>(m.h[g]||[]).forEach(x=>add('h',x)));m.k.forEach(x=>add('k',x));
 for(const k of Object.keys(FAC))if(facOn[k])FAC[k].addTo(bigMap);
 syncChips()}
function syncChips(){for(const b of document.querySelectorAll('.om-chip[data-layer]'))b.setAttribute('aria-pressed',String(!!facOn[b.dataset.layer]))}
function toggleLayer(k,on){facOn[k]=on==null?!facOn[k]:on;if(FAC[k]&&bigMap){if(facOn[k])FAC[k].addTo(bigMap);else FAC[k].remove()}syncChips()}
function mapIntoView(){const el=document.getElementById('omBigMap');if(el){const r=el.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)el.scrollIntoView({block:'center',behavior:'smooth'})}}
function focusKind(k){const m=NEARM();if(!m||!bigMap)return;toggleLayer(k,true);mapIntoView();
 const rows=k==='s'?m.s:k==='k'?m.k:HORDER.flatMap(g=>m.h[g]||[]);const b=L.latLngBounds([[m.c[0],m.c[1]]]);
 if(geometry)b.extend(L.geoJSON(geometry).getBounds());rows.slice().sort((a,b)=>a[1]-b[1]).slice(0,6).forEach(x=>{const p=NEAR.pts[x[0]];b.extend([p[0],p[1]])});
 setTimeout(()=>bigMap.fitBounds(b,{padding:[30,30],maxZoom:16}),300)}
let bigRoute=null,bigRouteSeq=0;
async function focusFacility(x,fromMap){const m=NEARM(),p=NEAR.pts[x[0]];if(!bigMap||!m)return;
 toggleLayer(p[2],true);if(!fromMap)mapIntoView();
 const note=document.getElementById('omMapNote'),seq=++bigRouteSeq;
 const b=L.latLngBounds([[m.c[0],m.c[1]],[p[0],p[1]]]);setTimeout(()=>bigMap.fitBounds(b,{padding:[50,50],maxZoom:16}),fromMap?0:300);
 // Over 5 km nobody walks: the driving route and time instead of a walk (Dec 2026 rule). No straight-line figure.
 const car=x[1]>5;
 if(note)note.textContent=facName(p)+' · '+(car?t('Avtomobil yo‘li hisoblanmoqda…','Строим маршрут на машине…','Finding the driving route…'):t('Piyoda yo‘l hisoblanmoqda…','Строим пеший маршрут…','Finding the walking route…'));
 const r=await walkRoute([m.c[1],m.c[0]],[p[1],p[0]],car?'car':'foot');if(seq!==bigRouteSeq)return;
 if(bigRoute)bigRoute.remove();bigRoute=L.layerGroup().addTo(bigMap);
 L.circleMarker([m.c[0],m.c[1]],{radius:6,color:'#fff',weight:2,fillColor:'#1C2526',fillOpacity:1}).bindTooltip(t('Mahalla markazi','Центр махалли','Mahalla centre')).addTo(bigRoute);
 const osm=h('a',{href:`https://www.openstreetmap.org/directions?engine=fossgis_osrm_${car?'car':'foot'}&route=${m.c[0]}%2C${m.c[1]}%3B${p[0]}%2C${p[1]}`,target:'_blank',rel:'noopener'},t('OpenStreetMap’da ochish ↗','Открыть в OpenStreetMap ↗','Open in OpenStreetMap ↗'));
 if(!r||(!car&&r.km>Math.max(3*x[1],x[1]+2))){L.polyline([[m.c[0],m.c[1]],[p[0],p[1]]],{color:'#1C2526',weight:2,dashArray:'4 6',opacity:.7}).addTo(bigRoute);
  if(note)note.replaceChildren(h('strong',null,facName(p)),' · '+t(`taxminan ${kmTxt(x[1])} (yo‘lni chizib bo‘lmadi). `,`около ${kmTxt(x[1])} (маршрут построить не удалось). `,`about ${kmTxt(x[1])} (no route could be drawn). `),osm);return}
 L.polyline(r.line,{color:'#fff',weight:8,opacity:.9}).addTo(bigRoute);L.polyline(r.line,{color:'#1C2526',weight:4.5}).addTo(bigRoute);
 // Driving time: minutes to the nearest 5 under an hour, otherwise hours to the nearest half hour.
 const dur=mn=>mn<55?t(`${Math.max(5,Math.round(mn/5)*5)} daqiqa`,`${Math.max(5,Math.round(mn/5)*5)} мин`,`${Math.max(5,Math.round(mn/5)*5)} min`):(h2=>t(`${num(h2,1)} soat`,`${num(h2,1)} ч`,`${num(h2,1)} h`))(Math.round(mn/30)/2);
 if(note)note.replaceChildren(h('strong',null,facName(p)),' · '+(car?t(`mashinada ${kmTxt(r.km)}, taxminan ${dur(r.min)}. `,`на машине ${kmTxt(r.km)}, около ${dur(r.min)}. `,`${kmTxt(r.km)} by car, about ${dur(r.min)}. `)
  :t(`piyoda ${kmTxt(r.km)}, taxminan ${Math.round(r.min)} daqiqa. `,`пешком ${kmTxt(r.km)}, около ${Math.round(r.min)} мин. `,`${kmTxt(r.km)} on foot, about ${Math.round(r.min)} min. `)),osm)}
function mapChips(){
 const chip=(k,label,c,gl)=>h('button',{type:'button',class:'om-chip','data-layer':k,'aria-pressed':String(!!facOn[k]),onclick:()=>toggleLayer(k)},OMGlyph.icon(gl,c),' '+label);
 return h('div',{class:'om-chips',role:'group','aria-label':t('Xarita qatlamlari','Слои карты','Map layers')},
  chip('s',t('Maktablar','Школы','Schools'),SCHOOL_C,'school'),chip('h',t('Tibbiyot','Медицина','Health'),'#1E7A5A','health'),chip('k',t('Bog‘chalar (OSM)','Детсады (OSM)','Kindergartens (OSM)'),KG_C,'kindergarten'))}

function render(){
 document.documentElement.lang=lang==='kaa'?'kaa-Latn':lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;
 for(const b of document.querySelectorAll('.om-lang button'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
 window.OMNav&&OMNav.render({lang,t,page:'passport',mahalla:ID,district:CODE});
 if(!row){document.getElementById('app').replaceChildren(h('p',null,t('Mahalla topilmadi.','Махалля не найдена.','Mahalla not found.')));return}
 const r=R(),[dname,reg]=district();
 document.title=r.name+' · '+dname+' · Ochiq Mahalla';
 const app=document.getElementById('app');
 const shareBtn=h('button',{type:'button',class:'om-btn om-btn-primary',onclick:e=>share(e.currentTarget)},t('Ulashish','Поделиться','Share'));
 const dl=(fmt,label)=>window.OM_STATIC?h('button',{type:'button',class:'om-btn om-print-btn',onclick:()=>OMSheet.open(CODE,ID,lang)},'PDF'):h('a',{class:'om-btn',href:'/download/'+fmt+'?'+new URLSearchParams({district:CODE,mahalla:ID,lang})},label);
 const facts=[r.repaired?t('chegara tuzatilgan','граница исправлена','boundary repaired'):null,CODE.includes('+')?t('birlashtirilgan tumanlar guruhi','объединённая группа районов','combined district group'):null].filter(Boolean);
 app.replaceChildren(
  h('section',{class:'om-hero om-hero-center'},h('div',null,
    backLink()||'',h('nav',{class:'om-crumbs','aria-label':t('Joylashuv','Расположение','Location')},h('a',{href:'/ochiq-mahalla/?lang='+lang},t('O‘zbekiston','Узбекистан','Uzbekistan')),' › ',h('a',{href:'/hudud/'+reg+'?lang='+lang},M.regions[reg]),' › ',h('a',{href:'/tuman/'+CODE+'?lang='+lang},dname)),
    h('h1',null,r.name),h('p',{class:'om-facts'},['ID '+ID,...facts].join(' · '))),
   h('div',{class:'om-actions'},dl('pdf','PDF'),
    window.OMReport?h('button',{type:'button',class:'om-btn om-report-btn',onclick:e=>OMReport.open({place:r.name+', '+dname,id:ID,returnFocus:e.currentTarget})},t('Xato haqida xabar berish','Сообщить об ошибке','Report an error')):null,
    shareBtn)),
  overlapNote()||'',row[14]!==0?h('p',{class:'om-note'},t('Chegara noaniq. Hududiy baholarni tekshiring. Reytinglar berilmadi.','Граница требует проверки. Территориальные оценки предварительные, рейтинги скрыты.','Boundary requires review. Treat spatial estimates as provisional. Profile rankings withheld.')):'',
  overview(),
  walk15Block(),
  unionPanel(),
  OGIR?h('p',{class:'om-note om-note-ogir'},h('strong',null,t('“Og‘ir” toifadagi tuman: ','Район категории «тяжёлые»: ','“Difficult” district: ')),t('mahalla joylashgan tuman Prezidentning 2026-yil 5-fevraldagi PQ-49-son qarori bilan tasdiqlangan 37 ta “og‘ir” tuman qatoriga kiritilgan.','район, в котором расположена махалля, включён в перечень 37 «тяжёлых» районов (постановление Президента ПП-49 от 5 февраля 2026 г.).','the mahalla lies in one of the 37 “difficult” districts listed in Presidential Resolution PQ-49 of 5 February 2026.'),' ',h('a',{href:'/tuman/'+CODE+'?lang='+lang},t('Tuman profili →','Профиль района →','District profile →'))):'',
  mergedNote()||'',receivingNote()||'',
  (mergedNote()||receivingNote())?'':h('p',{class:'om-note om-note-bound'},t('Chegaralar 2025-yildagi birlashtirishlardan oldingi holatni ko‘rsatadi: bu mahalla rasmiy ro‘yxatda boshqa nom bilan yoki boshqa mahalla tarkibida bo‘lishi mumkin. Aholi soni — tuman bo‘yicha rasmiy ma’lumotdan olingan baho.','Границы показывают положение до объединений 2025 г.: официально эта махалля может числиться под другим названием или в составе другой. Население — оценка на основе официальных данных по району.','Boundaries show the situation before the 2025 mergers: officially this mahalla may carry another name or be part of another. Population is an estimate from official district figures.')),

  questionBars());
 document.getElementById('omFoot').replaceChildren(window.OMFooter(h,t,lang,M.version));
 miniMap=null;bigMap=null;drawBigMap();openFromHash();
}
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
window.addEventListener('hashchange',openFromHash);
if(!TABS.some(([k])=>k===tab))tab='demo';
load().catch(()=>{document.getElementById('app').replaceChildren(h('p',null,t('Ma’lumotlarni yuklab bo‘lmadi.','Не удалось загрузить данные.','The data could not be loaded.')))});
})();
