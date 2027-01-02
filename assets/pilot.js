// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
// Pilot workflow for international organisations: the offer page (/hamkorlik), primary healthcare verification
// (/tibbiyot?tab=check), the reviewer step of the school shortlist and the field-visit pack (A4 brief, spreadsheet,
// local re-import). Loaded only on those pages by insight.js.
// Privacy: a partner's spreadsheet and the filled field forms are read in this browser tab only. They are never
// sent to the server, written to the URL, put in the enquiry form or stored in localStorage; reviewer decisions on
// the public shortlist (include/exclude/replace and the reason) are kept in localStorage so a reopened link agrees.
(function(){
const MEM={obs:{},meas:{},reg:null,regFile:'',regSynthetic:false,regDec:{},sel:null};
let HC=null,hcMap=null,hcMarks={},SLD=null;

window.OMPilot=function(env){
const {h,t,num,loc,lang,M,NAMES,BYID,Q,chrome,setUrl,get,dName,dReg}=env;
const LX={uz:0,uzc:0,ru:1,en:2};
const T=L=>(uz,ru,en)=>[uz,ru,en][LX[L]??0];
const NF=L=>v=>v==null?'—':new Intl.NumberFormat(L==='en'?'en-US':'ru-RU',{maximumFractionDigits:0}).format(v);
const today=()=>new Date().toISOString().slice(0,10);
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const hash=s=>{let x=2166136261;for(const c of s){x^=c.charCodeAt(0);x=Math.imul(x,16777619)>>>0}return x.toString(36)};
const km=(a,b,c,d)=>6371*Math.hypot((c-a)*Math.PI/180,(d-b)*Math.PI/180*Math.cos((a+c)/2*Math.PI/180));
const regName=k=>M.regions[k]||k;
const packLang=()=>lang==='en'?'en':lang==='ru'?'ru':'uz';

async function leaflet(){if(window.L)return;await new Promise((ok,err)=>{document.head.append(h('link',{rel:'stylesheet',href:'/ochiq-mahalla/assets/leaflet/leaflet.css'}));document.head.append(h('script',{src:'/ochiq-mahalla/assets/leaflet/leaflet.js',onload:ok,onerror:err}))})}
async function xlsx(){if(!window.XLSX)await new Promise((ok,err)=>document.head.append(h('script',{src:'/ochiq-mahalla/assets/vendor/xlsx.full.min.js',onload:ok,onerror:err})))}
function save(name,blob){const a=h('a',{href:URL.createObjectURL(blob),download:name});document.body.append(a);a.click();a.remove()}
function parseCsv(text){const out=[];let row=[],cell='',q=false;const first=text.split('\n')[0],sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',';
 for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
  else if(c==='"')q=true;else if(c===sep){row.push(cell);cell=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.some(x=>x!==''))out.push(row);row=[]}else cell+=c}
 row.push(cell);if(row.some(x=>x!==''))out.push(row);return out}
// Returns {sheets:{name:rows}} for xlsx/xls/ods or csv (one sheet called "csv").
async function readBook(file){
 if(/\.(xlsx|xls|ods)$/i.test(file.name)){await xlsx();const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});const sheets={};
  for(const n of wb.SheetNames)sheets[n]=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:''});return {sheets,order:wb.SheetNames}}
 return {sheets:{csv:parseCsv((await file.text()).replace(/^﻿/,''))},order:['csv']}}

// ---------------- names: Cyrillic/Latin folding, numbers and branch markers kept apart ----------------
const CY={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'s',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ў:'o',қ:'q',ғ:'g',ҳ:'h'};
const GENERIC=/\b(oilaviy|oilavi\w*|semeyn\w*|poliklin\w*|polikl\w*|shifokor\w*|punkt\w*|son|sonli|davlat|tuman\w*|rayon\w*|shahar|shahri|gorod\w*|qishloq|vrach\w*|vrachlik|qvp|svp|oshp|muassasa\w*|markaz\w*|tsentr|sentr|tibbiyot|meditsin\w*|klinik\w*|klinika)\b/g;
function nkey(s){s=String(s||'').toLowerCase().replace(/[а-яёўқғҳ]/g,c=>CY[c]??c).replace(/[ʻʼ‘’'`ʹ]/g,'');
 const nums=(s.match(/\d+/g)||[]).map(Number).join(','),branch=/filial/.test(s);
 const core=s.replace(/\d+/g,' ').replace(/filial\w*/g,' ').replace(/[^a-z\s]/g,' ').replace(GENERIC,' ').replace(/\s+/g,' ').trim();
 return {nums,branch,core,full:s.replace(/[^a-z0-9]/g,'')}}
function lev(a,b){if(a===b)return 0;const d=Array.from({length:b.length+1},(_,j)=>j);for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const q=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=q}}return d[b.length]}
const sim=(a,b)=>!a&&!b?1:1-lev(a,b)/Math.max(a.length,b.length,1);
const admKey=s=>String(s||'').toLowerCase().replace(/[а-яёўқғҳ]/g,c=>CY[c]??c).replace(/[ʻʼ‘’'`ʹ]/g,'').replace(/\b(tumani|tuman|shahri|shahar|rayon\w*|gorod|g|district|city|town)\b/g,'').replace(/[^a-z]/g,'');

// =============== healthcare type labels: source terms kept, with plain expansions ===============
function hType(r,L){const tt=T(L),n=(r.name||'').toLowerCase();
 if(r.group==='family'){
  if(/filial|филиал/.test(n))return ['branch',tt('Oilaviy poliklinika filiali','Oilaviy poliklinika filiali (филиал семейной поликлиники)','Oilaviy poliklinika filiali (branch of a family polyclinic)')];
  if(/qvp|свп|қвп|qishloq\s*v|қишлоқ\s*в|сельск/.test(n))return ['qvp',tt('QVP (qishloq vrachlik punkti)','QVP (сельский врачебный пункт)','QVP (rural doctor point)')];
  if(/shifokor\s*punkt|шифокор\s*пункт|oshp|ошп|семейн\w*\s+врач/.test(n))return ['point',tt('Oilaviy shifokor punkti','Oilaviy shifokor punkti (пункт семейного врача)','Oilaviy shifokor punkti (family doctor point)')];
  if(/poli[kc]lin|поликлин/.test(n))return ['poly',tt('Oilaviy poliklinika','Oilaviy poliklinika (семейная поликлиника)','Oilaviy poliklinika (family polyclinic)')];
  return ['family',tt('Oilaviy tibbiyot (turi aniqlanmagan)','Семейная медицина (вид не указан)','Family medicine (kind not stated)')]}
 if(r.group==='clinic')return ['clinic',tt('Klinika — turi ko‘rsatilmagan','Клиника — вид не указан','Clinic — kind not stated')];
 if(r.group==='doctors')return ['doctors',tt('Shifokor qabulxonasi — turi ko‘rsatilmagan','Врачебный кабинет — вид не указан','Doctor’s practice — kind not stated')];
 if(r.group==='specialist')return ['specialist',tt('Ixtisoslashgan klinika','Специализированная клиника','Specialist clinic')+(r.sub?' ('+r.sub+')':'')];
 return ['hospital',tt('Kasalxona','Больница','Hospital')]}
const PRIMARY=new Set(['family','clinic','doctors']);

// =============== the field-visit pack (shared by both sectors) ===============
// spec(L) => {sector, packId, title, territory, objective, release, boundary, criteria:[[k,v]], items:[{id,no,place:[reg,dist,mah],facility,kind:'field'|'desk',reason,evidence,questions[],est}], desk:[text], notes:[text]}
const OUTCOMES=L=>{const tt=T(L);return [['confirmed',tt('Joylashuv tasdiqlandi','Расположение подтверждено','Location confirmed')],['corrected',tt('Nomi yoki turi tuzatildi','Название или вид исправлены','Name or type corrected')],['moved',tt('Boshqa joyga ko‘chgan','Переехало','Moved')],['duplicate',tt('Ehtimoliy takroriy yozuv','Возможный дубликат','Possible duplicate')],['closed',tt('Yopilgani aytildi — tasdiq kerak','Сообщают о закрытии — нужно подтверждение','Reported closed — requires confirmation')],['unable',tt('Tekshirib bo‘lmadi','Проверить не удалось','Unable to verify')]]};
const SCHOOL_OUT=L=>{const tt=T(L);return [['access_issue_confirmed',tt('Maktabga yetib borish muammosi tasdiqlandi','Проблема доступа к школе подтверждена','Access issue confirmed')],['facility_missing_or_misplaced',tt('Maktab xaritada yo‘q yoki noto‘g‘ri joyda','Школы нет на карте или она не на месте','School missing or misplaced on the map')],['routing_problem',tt('Yo‘l xaritasida xato (yo‘lak, ko‘prik, kirish joyi)','Ошибка в карте путей (тропа, мост, вход)','Routing problem (path, bridge, entrance)')],['boundary_problem',tt('Chegara yoki nom mos emas','Граница или название не совпадают','Boundary or name mismatch')],['not_confirmed',tt('Muammo tasdiqlanmadi','Проблема не подтвердилась','Issue not confirmed')],['insufficient_evidence',tt('Dalil yetarli emas','Недостаточно доказательств','Insufficient evidence')]]};
const FIELD_COLS=['no','stable_id','region','district','mahalla','facility','check_type','reason','evidence','question_1','question_2','question_3','visit_date','outcome','finding','correction','follow_up','boundary_vintage','current_match','model_prediction','source_dates','field_status'];
function colLabels(L){const tt=T(L);return ['#',tt('Barqaror ID','Постоянный ID','Stable ID'),tt('Viloyat','Область','Region'),tt('Tuman','Район','District'),tt('Mahalla','Махалля','Mahalla'),tt('Muassasa','Учреждение','Facility'),tt('Tekshiruv turi','Вид проверки','Check type'),tt('Sabab','Причина','Reason'),tt('Dalil','Основание','Evidence'),tt('1-savol','Вопрос 1','Question 1'),tt('2-savol','Вопрос 2','Question 2'),tt('3-savol','Вопрос 3','Question 3'),tt('Tashrif sanasi','Дата визита','Visit date'),tt('Natija','Итог','Outcome'),tt('Topilgan holat','Что обнаружено','Finding'),tt('Tuzatish','Исправление','Correction'),tt('Keyingi qadam','Дальнейшие действия','Follow-up')]}
const MEASURES=[['prep_minutes_before',['Tayyorgarlik vaqti, vositasiz (daqiqa)','Время подготовки без инструмента (мин)','Preparation time before the tool (minutes)']],['prep_minutes_with',['Tayyorgarlik vaqti, vosita bilan (daqiqa)','Время подготовки с инструментом (мин)','Preparation time with the tool (minutes)']],['records_reviewed',['Ko‘rib chiqilgan yozuvlar','Просмотрено записей','Records reviewed']],['uncertain_resolved',['Hal qilingan noaniq moslashlar','Разрешено неясных сопоставлений','Uncertain matches resolved']],['visits_planned',['Rejalashtirilgan tashriflar','Запланировано выездов','Visits planned']],['visits_completed',['Bajarilgan tashriflar','Выполнено выездов','Visits completed']],['decisions_changed',['O‘zgargan qarorlar','Изменённые решения','Decisions changed']]];
const ANALYST=[['reconciliation',['Ro‘yxatlarni solishtirish','Сверка списков','Reconciliation']],['review',['Ko‘rib chiqish','Проверка','Review']],['translation',['Tarjima','Перевод','Translation']],['revisions',['Tuzatishlar','Доработки','Revisions']]];
const kindLabel=(k,L)=>k==='desk'?T(L)('Joyiga bormasdan tekshirish','Проверка без выезда','Desk check'):T(L)('Dala tashrifi','Выезд на место','Field visit');

function obsFor(pid,id){return (MEM.obs[pid]||{})[id]||[]}
// A desk investigation can find a data or software defect, not what a visit found: only dated field evidence changes the status.
function fieldStatus(pid,id,L){const tt=T(L),d=obsFor(pid,id).filter(o=>o.date).map(o=>o.date).sort().pop();return d?tt(`Dala dalili: ${d}`,`Полевые данные: ${d}`,`Field evidence dated ${d}`):tt('Tekshirilmagan','Не проверено','Unverified')}
function obsText(pid,id){const o=obsFor(pid,id);if(!o.length)return null;
 return h('div',{class:'om-pk-obs'},o.map(x=>h('p',null,h('strong',null,(x.date||t('sana yo‘q','без даты','no date'))+(x.outcome?' · '+x.outcome:'')),x.finding?' — '+x.finding:'',x.correction?h('span',null,' · '+t('Tuzatish: ','Исправление: ','Correction: ')+x.correction):'')),
  h('small',null,t('Dala kuzatuvi; ochiq ma’lumotlar o‘zgartirilmagan.','Полевое наблюдение; открытые данные не изменены.','Field observation; the public data are unchanged.')))}

function briefHtml(S,L){
 const tt=T(L),e=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const outs=S.sector==='health'?OUTCOMES(L):SCHOOL_OUT(L);
 const field=S.items.filter(i=>i.kind==='field'),desk=S.items.filter(i=>i.kind==='desk');
 const item=i=>`<section class="it"><h3>${i.no}. ${e(i.place.filter(Boolean).join(' → '))}${i.facility?' → '+e(i.facility):''}</h3>
<p class="id">${tt('Barqaror ID','Постоянный ID','Stable ID')}: <b>${e(i.id)}</b> · ${e(kindLabel(i.kind,L))}${i.mrank?' · '+tt('Model o‘rni','Место в модели','Model rank')+': '+i.mrank:''}</p>
<p><b>${tt('Holat','Статус','Field status')}:</b> ${e(fieldStatus(S.packId,i.id,L))}</p>${i.prediction?`<p><b>${tt('Model bahosi','Оценка модели','Model prediction')}:</b> ${e(i.prediction)}</p>`:''}${i.identity?`<p><b>${tt('Chegara va joriy nom','Граница и текущее название','Boundary and current name')}:</b> ${e(i.identity)}</p>`:''}${i.sources?`<p class="id">${tt('Manbalar','Источники','Sources')}: ${e(i.sources)}</p>`:''}
<p><b>${tt('Nega ro‘yxatda','Почему в списке','Why it is listed')}:</b> ${e(i.reason)}</p>${i.evidence?`<p><b>${tt('Dalil','Основание','Evidence')}:</b> ${e(i.evidence)}</p>`:''}${i.review?`<p><b>${tt('Ko‘rib chiquvchi','Рецензент','Reviewer')}:</b> ${e(i.review)}</p>`:''}
<ol class="q">${i.questions.map(q=>`<li>${e(q)}</li>`).join('')}</ol>
<table class="f"><tr><th>${tt('Sana','Дата','Date')}</th><td></td><th>${tt('Kim tekshirdi','Кто проверил','Checked by')}</th><td></td></tr>
<tr><th>${tt('Natija','Итог','Outcome')}</th><td colspan="3">${outs.map(o=>'☐ '+e(o[1])).join(' &nbsp; ')}</td></tr>
<tr><th>${tt('Topilgan holat','Что обнаружено','Finding')}</th><td colspan="3" class="w"></td></tr><tr><th>${tt('Tuzatish','Исправление','Correction')}</th><td colspan="3" class="w"></td></tr><tr><th>${tt('Keyingi qadam','Дальнейшие действия','Follow-up')}</th><td colspan="3" class="w"></td></tr></table></section>`;
 return `<!DOCTYPE html><html lang="${L==='uz'?'uz-Latn':L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(S.title)}</title><style>
@page{size:A4;margin:14mm 13mm}*{box-sizing:border-box}body{font:10.5pt/1.4 Georgia,'Times New Roman',serif;color:#000;background:#fff;margin:0 auto;max-width:190mm;padding:8mm 0}
h1{font-size:18pt;margin:0 0 4pt}h2{font-size:13pt;margin:14pt 0 6pt;border-bottom:1.5pt solid #000;padding-bottom:2pt}h3{font-size:11pt;margin:0 0 3pt}
.meta{width:100%;border-collapse:collapse;margin:8pt 0}.meta th,.meta td{border:0.75pt solid #000;padding:3pt 5pt;text-align:left;vertical-align:top}.meta th{width:34%;font-weight:bold}
.it{border:1pt solid #000;padding:6pt 8pt;margin:0 0 8pt;break-inside:avoid;page-break-inside:avoid}.id{font-size:9.5pt;margin:0 0 4pt}.it p{margin:2pt 0}.q{margin:4pt 0 6pt 16pt;padding:0}
.f{width:100%;border-collapse:collapse;font-size:9.5pt}.f th,.f td{border:0.75pt solid #000;padding:3pt 4pt;text-align:left;vertical-align:top}.f th{width:18%}.f td.w{height:20pt}
.note{font-size:9.5pt}.first{break-after:page;page-break-after:always}.bar{margin:0 0 10pt}.bar button{font:inherit;padding:6pt 12pt;border:1pt solid #000;background:#fff;cursor:pointer}
ul.d li{margin:2pt 0}@media print{.bar{display:none}body{padding:0}}</style></head><body>
<div class="bar"><button onclick="window.print()">${tt('Chop etish','Печать','Print')}</button></div>
<div class="first"><h1>${e(S.title)}</h1><table class="meta">
${[[tt('Soha','Сфера','Sector'),S.sectorLabel],[tt('Hudud','Территория','Territory'),S.territory],[tt('Maqsad','Цель','Objective'),S.objective],[tt('Tayyorlangan sana','Дата подготовки','Prepared'),S.prepared],[tt('Ma’lumotlar versiyasi','Выпуск данных','Source release'),S.release],[tt('Chegaralar versiyasi','Версия границ','Boundary vintage'),S.boundary],...S.criteria,[tt('Dala tashriflari soni','Число выездов','Number of visits'),field.length],[tt('Joyiga bormasdan tekshiriladiganlar','Проверки без выезда','Desk-check items'),desk.length+S.desk.length],[tt('To‘plam ID','ID пакета','Pack ID'),S.packId]].map(([k,v])=>`<tr><th>${e(k)}</th><td>${e(v)}</td></tr>`).join('')}
</table><ul class="note">${S.notes.map(n=>`<li>${e(n)}</li>`).join('')}</ul></div>
<h2>${tt('Dala tashriflari','Выезды на место','Field visits')} (${field.length})</h2>${field.length?field.map(item).join(''):`<p class="note">${e(S.noVisits||tt('Dala tashriflari rejalashtirilmagan.','Выезды не запланированы.','No field visits are planned.'))}</p>`}
${desk.length||S.desk.length?`<h2>${tt('Joyiga bormasdan tekshirish','Проверка без выезда','Desk checks')} (${desk.length+S.desk.length})</h2>${desk.map(item).join('')}${S.desk.length?`<ul class="d">${S.desk.map(d=>`<li>${e(d)}</li>`).join('')}</ul>`:''}`:''}
</body></html>`}

async function packXlsx(S,L){await xlsx();const tt=T(L),pid=S.packId;
 const about=[['key','value'],['pack_id',pid],['release_id',S.release],['sector',S.sector],['territory',S.territory],['prepared',S.prepared],['language',L],['boundary',S.boundary],...S.criteria.map(([k,v])=>['criterion: '+k,String(v)]),['visits_planned',S.items.filter(i=>i.kind==='field').length],['desk_checks',S.items.filter(i=>i.kind==='desk').length+S.desk.length],
  ['outcome_values',(S.sector==='health'?OUTCOMES(L):SCHOOL_OUT(L)).map(o=>o[0]+' = '+o[1]).join('; ')],['note',tt('Ushbu fayl brauzerda yaratilgan. To‘ldirilgan faylni xuddi shu sahifaga qayta yuklang: barqaror ID bo‘yicha biriktiriladi.','Файл создан в браузере. Заполненный файл загрузите на ту же страницу: строки привязываются по постоянному ID.','Made in the browser. Re-import the filled file on the same page: rows attach by stable ID.')]];
 const rows=[FIELD_COLS,colLabels(L).map((x,i)=>i?x:'# '+x),...S.items.map(i=>{const o=obsFor(pid,i.id).slice(-1)[0]||{};return [i.no,i.id,i.place[0],i.place[1],i.place[2]||'',i.facility||'',i.kind,i.reason,i.evidence||'',...[0,1,2].map(k=>i.questions[k]||''),o.date||'',o.outcome||'',o.finding||'',o.correction||'',o.follow_up||'',i.vintage||'',i.identity||'',i.prediction||'',i.sources||'',fieldStatus(pid,i.id,L)]}),...S.desk.map((d,k)=>['','desk-'+(k+1),'','','','','desk',d,'','','','','','','','','','','','','',''])];
 const m=MEM.meas[pid]||{};
 const meas=[['measure','value','label'],...MEASURES.map(([k,l])=>[k,m[k]===''||m[k]==null?'':+m[k],l[LX[L]]]),[],['note','',tt('Bo‘sh katak — ma’lumot yo‘q; 0 — nol. Bu natija emas, ish ko‘rsatkichlari.','Пустая ячейка — нет данных; 0 — ноль. Это показатели работы, а не результата.','Blank means not recorded; 0 means zero. These are delivery measures, not outcomes.')]];
 const an=[['task','hours','label'],...ANALYST.map(([k,l])=>[k,'',l[LX[L]]]),[],['note','',tt('Faqat ichki hisob uchun; hamkor uchun qisqacha ma’lumotga kirmaydi.','Только для внутреннего учёта; не входит в справку для партнёра.','Internal record only; not part of the partner brief.')]];
 const wb=XLSX.utils.book_new(),add=(n,r,w)=>{const ws=XLSX.utils.aoa_to_sheet(r);if(w)ws['!cols']=w.map(x=>({wch:x}));XLSX.utils.book_append_sheet(wb,ws,n)};
 add('Field form',rows,[4,16,14,18,18,22,10,50,40,36,36,36,12,16,40,30,30,28,40,30,40,18]);add('About',about,[22,70]);add('Pilot measures',meas,[22,10,48]);add('Analyst time',an,[18,10,30]);
 save(`ochiq-mahalla-${S.sector}-pack-${L}.xlsx`,new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))}

// Re-import: attaches findings to items by stable ID. Same content twice adds nothing (idempotent).
async function packImport(S,file){
 const B=await readBook(file),pid=S.packId,ff=B.sheets['Field form']||B.sheets.csv||B.sheets[B.order[0]];
 const about=Object.fromEntries((B.sheets.About||[]).map(r=>[String(r[0]||''),String(r[1]||'')]));
 const head=(ff[0]||[]).map(x=>String(x).trim()),c=k=>head.indexOf(k);
 if(c('stable_id')<0)return {error:'cols'};
 const byId=new Map(S.items.map(i=>[String(i.id),i])),res={added:0,same:0,blank:0,mis:[],releaseDiff:about.release_id&&about.release_id!==S.release?about.release_id:'',packDiff:about.pack_id&&about.pack_id!==pid?about.pack_id:''};
 const box=MEM.obs[pid]=MEM.obs[pid]||{};
 for(const r of ff.slice(1)){const g=k=>c(k)<0?'':String(r[c(k)]??'').trim();if(String(r[0]||'').startsWith('#'))continue;
  const id=g('stable_id');if(!id||id.startsWith('desk-'))continue;
  const o={date:g('visit_date'),outcome:g('outcome'),finding:g('finding'),correction:g('correction'),follow_up:g('follow_up')};
  if(!Object.values(o).some(Boolean)){res.blank++;continue}
  const it=byId.get(id);
  if(!it){res.mis.push([id,t('bu to‘plamda bunday ID yo‘q','такого ID нет в этом пакете','ID not in this pack')]);continue}
  const geo=[g('region'),g('district'),g('mahalla')],want=[it.place[0],it.place[1],it.place[2]||''];
  if(geo.some((x,k)=>x&&want[k]&&admKey(x)!==admKey(want[k]))){res.mis.push([id,t('hudud mos emas','территория не совпадает','geography does not match')+': '+geo.filter(Boolean).join(' / ')]);continue}
  const sig=JSON.stringify(o),list=box[id]=box[id]||[];
  if(list.some(x=>x.sig===sig)){res.same++;continue}
  list.push({...o,sig,file:file.name});res.added++}
 const pm=B.sheets['Pilot measures'];if(pm){const m=MEM.meas[pid]=MEM.meas[pid]||{};for(const r of pm.slice(1)){const k=String(r[0]||''),v=String(r[1]??'').trim();if(MEASURES.some(x=>x[0]===k)&&v!=='')m[k]=v}}
 return res}

let packDlg=null;
function openPack(specFn,onChange){
 if(packDlg){packDlg.close();packDlg.remove()}
 let L=packLang();const status=h('p',{class:'om-pk-status',role:'status','aria-live':'polite'});
 const S0=specFn(L),pid=S0.packId,m=MEM.meas[pid]=MEM.meas[pid]||{};if(m.visits_planned==null)m.visits_planned=String(S0.items.filter(i=>i.kind==='field').length);
 const langSeg=h('div',{class:'om-seg',role:'group','aria-label':t('To‘plam tili','Язык пакета','Pack language')},[['uz','O‘zbekcha'],['en','English'],['ru','Русский']].map(([v,l])=>h('button',{type:'button','aria-pressed':String(L===v),translate:'no',onclick:e=>{L=v;for(const b of langSeg.children)b.setAttribute('aria-pressed',String(b===e.currentTarget))}},l)));
 const close=()=>{packDlg.close();packDlg.remove();packDlg=null};
 const printView=()=>{const w=window.open(URL.createObjectURL(new Blob([briefHtml(specFn(L),L)],{type:'text/html'})),'_blank');if(!w)status.textContent=t('Yangi oyna ochilmadi: brauzer bloklagan bo‘lishi mumkin. HTML faylini yuklab oling.','Новое окно не открылось: возможно, его заблокировал браузер. Скачайте HTML-файл.','The new window did not open; the browser may have blocked it. Download the HTML file instead.')};
 const file=h('input',{type:'file',id:'omPkFile',accept:'.xlsx,.xls,.ods,.csv',onchange:async e=>{const f=e.target.files[0];if(!f)return;status.textContent='…';
  try{const r=await packImport(specFn(L),f);if(r.error){status.textContent=t('Faylda stable_id ustuni topilmadi: shu sahifadan yuklab olingan jadvalni ishlating.','В файле нет столбца stable_id: используйте таблицу, скачанную с этой страницы.','No stable_id column: use the spreadsheet downloaded from this page.');return}
   status.replaceChildren(h('strong',null,t(`${r.added} ta yangi kuzatuv biriktirildi; ${r.same} tasi avval biriktirilgan; ${r.blank} ta qator bo‘sh.`,`Привязано новых наблюдений: ${r.added}; уже были привязаны: ${r.same}; пустых строк: ${r.blank}.`,`${r.added} new observation(s) attached; ${r.same} already attached; ${r.blank} blank row(s).`)),
    r.releaseDiff?h('span',null,' '+t(`Diqqat: fayl boshqa ma’lumotlar versiyasidan (${r.releaseDiff}).`,`Внимание: файл из другого выпуска данных (${r.releaseDiff}).`,`Note: the file is from another data release (${r.releaseDiff}).`)):null,
    r.packDiff?h('span',null,' '+t('Fayl boshqa tanlov uchun tayyorlangan; faqat ID mos kelgan qatorlar biriktirildi.','Файл подготовлен для другой выборки; привязаны только строки с совпадающим ID.','The file was prepared for another selection; only rows with matching IDs were attached.')):null,
    r.mis.length?h('ul',{class:'om-pk-mis'},r.mis.map(([id,why])=>h('li',null,id+': '+why))):null);onChange&&onChange()}
  catch(err){console.warn(err);status.textContent=t('Faylni o‘qib bo‘lmadi.','Не удалось прочитать файл.','The file could not be read.')}e.target.value=''}});
 const measIn=MEASURES.map(([k,l])=>h('label',{class:'om-pk-m'},h('span',null,l[LX[lang]??0]),h('input',{type:'number',min:'0',inputmode:'numeric',value:m[k]??'',oninput:e=>{m[k]=e.target.value}})));
 packDlg=h('dialog',{class:'om-report om-pk','aria-labelledby':'omPkTitle'},h('div',{class:'om-report-form'},
  h('h2',{id:'omPkTitle'},t('Dala tashrifi to‘plami','Пакет для выезда','Field-visit pack')),
  h('p',{class:'om-report-ctx'},S0.territory+' · '+t(`${S0.items.filter(i=>i.kind==='field').length} ta tashrif, ${S0.items.filter(i=>i.kind==='desk').length+S0.desk.length} ta joyiga bormasdan tekshirish`,`выездов: ${S0.items.filter(i=>i.kind==='field').length}, проверок без выезда: ${S0.items.filter(i=>i.kind==='desk').length+S0.desk.length}`,`${S0.items.filter(i=>i.kind==='field').length} visit(s), ${S0.items.filter(i=>i.kind==='desk').length+S0.desk.length} desk check(s)`)),
  h('p',{class:'om-fine'},t('Sahifa, xarita, chop etish varag‘i va jadval bitta tanlovdan tuziladi.','Страница, карта, версия для печати и таблица строятся из одной выборки.','The page, map, print view and spreadsheet are built from the same selection.')),
  h('span',{class:'om-sl-label'},t('To‘plam tili','Язык пакета','Pack language')),langSeg,
  h('div',{class:'om-report-actions om-pk-actions'},h('button',{type:'button',class:'om-btn om-btn-primary',onclick:printView},t('A4 varaqni ochish','Открыть лист A4','Open A4 brief')),
   h('button',{type:'button',class:'om-btn',onclick:()=>{const S=specFn(L);save(`ochiq-mahalla-${S.sector}-brief-${L}.html`,new Blob([briefHtml(S,L)],{type:'text/html'}))}},t('HTML yuklab olish (internetsiz)','Скачать HTML (офлайн)','Download HTML (offline)')),
   h('button',{type:'button',class:'om-btn',onclick:()=>packXlsx(specFn(L),L).catch(err=>{console.warn(err);status.textContent=t('Jadvalni yaratib bo‘lmadi.','Не удалось создать таблицу.','The spreadsheet could not be made.')})},t('Jadval (.xlsx)','Таблица (.xlsx)','Spreadsheet (.xlsx)'))),
  h('label',{for:'omPkFile'},t('To‘ldirilgan jadvalni qayta yuklash','Загрузить заполненную таблицу','Re-import the filled spreadsheet')),file,
  h('p',{class:'om-fine'},t('Fayl faqat shu brauzer oynasida o‘qiladi: serverga, havolaga yoki murojaat shakliga yuborilmaydi. Ochiq ma’lumotlar o‘zgartirilmaydi.','Файл читается только в этой вкладке браузера: он не отправляется на сервер, в ссылку или в форму обращения. Открытые данные не изменяются.','The file is read in this browser tab only: it is not sent to the server, the link or the enquiry form. The public data are not changed.')),status,
  h('details',{class:'om-pk-meas'},h('summary',null,t('Pilot ko‘rsatkichlari (ixtiyoriy)','Показатели пилота (необязательно)','Pilot measures (optional)')),
   h('p',{class:'om-fine'},t('Bo‘sh qoldirish — “qayd etilmagan”; 0 — nol. Jadvalning “Pilot measures” varag‘iga yoziladi.','Пусто — «не записано»; 0 — ноль. Попадает на лист «Pilot measures».','Leave blank for “not recorded”; 0 means zero. Written to the “Pilot measures” sheet.')),h('div',{class:'om-pk-mgrid'},measIn)),
  h('div',{class:'om-report-actions'},h('button',{type:'button',class:'om-btn',onclick:close},t('Yopish','Закрыть','Close')))));
 packDlg.addEventListener('cancel',()=>{packDlg.remove();packDlg=null});
 document.body.append(packDlg);packDlg.showModal()}

// =============== school shortlist: criteria, review and pack (called from tools.js) ===============
const schoolKey=S=>['school',S.r.slice().sort().join('+'),S.dd.slice().sort().join('+'),S.d,S.n,S.o,S.min].join('|');
function reviewed(R,S){
 const key=schoolKey(S),rv=store.get('om-review:'+key)||{},model=S.o==='share'?R.A:R.B,byId=new Map(R.pool.map(r=>[r.id,r])),pos=new Map(R.order.map((r,k)=>[r.id,k+1]));
 const list=[],excluded=[];
 model.forEach((r,k)=>{const d=rv[r.id];
  if(d&&d.a==='replace'&&byId.get(d.by)){const y=byId.get(d.by);list.push({...y,mrank:pos.get(y.id),act:'repl',why:d.why,forId:r.id,forName:r.name});excluded.push({...r,mrank:k+1,act:'replaced',why:d.why});return}
  if(d&&d.a==='exclude'){excluded.push({...r,mrank:k+1,act:'exclude',why:d.why});return}
  list.push({...r,mrank:k+1,act:d?d.a:'',why:d?d.why:''})});
 return {key,rv,list,excluded}}
function sText(r,R,S,L){
 const tt=T(L),n=NF(L),pct=Math.max(1,Math.round(100*R.rankShare.get(r.id)/R.pool.length)),d=S.d,shr=OMEv.share(r.share,n);
 const E=OMEv.school(tt,n,{share:r.share,km:d,inside:r.inside,status:r.st,routed:r.routed,counted:r.counted});
 const why=[tt(`${d} km piyoda masofada bolalarning ${shr}i (tanlangan hududdagi eng past ${pct}% qatorida)`,`${shr} детей в пределах ${d} км пешком (нижние ${pct}% выборки)`,`${shr} of children within a ${d} km walk (lowest ${pct}% of the selection)`),
  tt(`~${n(r.beyond)} bola ${d} km dan uzoqda (taxminiy)`,`~${n(r.beyond)} детей дальше ${d} км (оценка)`,`~${n(r.beyond)} children beyond ${d} km (estimate)`)].join('; ');
 const ev=[E.why,tt(`Mahalla chegarasi ichida xaritada ${r.inside??'—'} ta maktab.`,`Школ на карте внутри границы махалли: ${r.inside??'—'}.`,`Schools mapped inside the mahalla boundary: ${r.inside??'—'}.`),
  tt(`Ulush chegaradan tashqaridagi, ${d} km ichida yetib boriladigan maktablarni ham hisoblaydi.`,`Доля учитывает и школы за границей махалли в пределах ${d} км.`,`The share also counts schools across the boundary that are reachable within ${d} km.`),
  r.route!=null?tt(`O‘rtacha yo‘l: ${n(r.route)} m.`,`Средний путь: ${n(r.route)} м.`,`Mean route: ${n(r.route)} m.`):'',OMEv.SCHOOL_LOC(tt),
  tt('Bolalar soni tuman jami sonidan aholi ulushiga ko‘ra taqsimlangan baho.','Число детей — оценка: районный итог распределён по доле населения.','Child numbers are an estimate: the district total allocated by population share.')].filter(Boolean).join(' ');
 const qs=[E.next||tt('Bu mahalla bolalari qaysi maktablarda o‘qiydi va yo‘lga qancha vaqt ketadi?','В каких школах учатся дети этой махалли и сколько времени занимает путь?','Which schools do children from this mahalla attend, and how long is the walk?'),
  tt('Bu mahalla bolalari qaysi maktablarda o‘qiydi va yo‘lga qancha vaqt ketadi?','В каких школах учатся дети этой махалли и сколько времени занимает путь?','Which schools do children from this mahalla attend, and how long is the walk?'),
  tt('Yo‘lda xavfli joy (katta yo‘l, kanal, temir yo‘l) yoki transport muammosi bormi?','Есть ли на пути опасные места (трасса, канал, железная дорога) или проблемы с транспортом?','Is there a dangerous crossing (main road, canal, railway) or a transport problem on the way?')];
 if(E.next)qs.splice(1,0);else qs.splice(1,1,tt('Qaysi ko‘cha yoki hududlardan yo‘l eng uzoq?','С каких улиц или участков путь самый долгий?','Which streets or areas have the longest walks?'));
 const I=OMEv.identity(tt,OMEv.identityFor(window.OMMergers,r.id,dReg(r.dist)));
 return {why,ev,qs:qs.slice(0,3),prediction:tt(`${d} km ichida: ${shr}; 7–13 yoshli bolalar ~${n(r.kids)}; ${d} km dan uzoqda ~${n(r.beyond)}`,`в пределах ${d} км: ${shr}; детей 7–13 ~${n(r.kids)}; дальше ${d} км ~${n(r.beyond)}`,`within ${d} km: ${shr}; children 7–13 ~${n(r.kids)}; beyond ${d} km ~${n(r.beyond)}`),
  vintage:I.vintage,identity:I.status+'. '+I.verify}}
// Mahallas left out of the ranking because most of their children live where two boundaries overlap: desk checks
// with the same fields as the ranked visits, so the boundary question reaches the district office.
function overlapItems(R,S,L,start,src){const tt=T(L),n=NF(L);
 return R.notAssessed.filter(r=>r.st===3&&r.kids!=null&&r.kids>=S.min).sort((a,b)=>b.kids-a.kids||a.id-b.id).slice(0,25).map((r,k)=>{
  const E=OMEv.school(tt,n,{status:3,counted:r.counted}),I=OMEv.identity(tt,OMEv.identityFor(window.OMMergers,r.id,dReg(r.dist)));
  return {no:start+k+1,id:r.id,place:[regName(dReg(r.dist)),dName(r.dist),r.name],facility:'',kind:'desk',
   reason:tt('Saralanmagan: ','Не ранжирована: ','Not ranked: ')+E.head,evidence:E.why+' '+tt(`Mahalla ichida xaritada ${r.inside??'—'} ta maktab.`,`Школ на карте внутри границы: ${r.inside??'—'}.`,`Schools mapped inside the boundary: ${r.inside??'—'}.`),
   questions:[E.next,I.verify,tt('Bu mahalla bolalari qaysi maktablarda o‘qiydi va yo‘lga qancha vaqt ketadi?','В каких школах учатся дети этой махалли и сколько времени занимает путь?','Which schools do children from this mahalla attend, and how long is the walk?')],
   prediction:tt(`baholanmagan: bolalarning ${n(r.counted)}% i hisobga olingan; 7–13 yoshli bolalar ~${n(r.kids)}`,`без оценки: учтено ${n(r.counted)}% детей; детей 7–13 ~${n(r.kids)}`,`not estimated: ${n(r.counted)}% of children counted; children 7–13 ~${n(r.kids)}`),
   vintage:I.vintage,identity:I.status+'. '+I.detail+' '+I.verify,sources:src,review:''}})}
function schoolSpec(ctx,L){const {R,S,SL}=ctx,tt=T(L),n=NF(L),V=reviewed(R,S),terr=S.r.map(k=>regName(k)+': '+(S.dd.filter(c=>dReg(c)===k).map(dName).join(', ')||tt('barcha tumanlar','все районы','all districts'))).join('; ');
 const src=tt(`Bolalar: SIAT 2837 (${SL.year||'—'}); yo‘llar: OpenStreetMap, ${SL.access_date||'—'}; maktablar: Giga; chegaralar: SOATO ${SL.boundary}`,`Дети: SIAT 2837 (${SL.year||'—'}); пути: OpenStreetMap, ${SL.access_date||'—'}; школы: Giga; границы: SOATO ${SL.boundary}`,`Children: SIAT 2837 (${SL.year||'—'}); paths: OpenStreetMap, ${SL.access_date||'—'}; schools: Giga; boundaries: SOATO ${SL.boundary}`);
 const items=V.list.map((r,k)=>{const x=sText(r,R,S,L);return {no:k+1,id:r.id,mrank:r.mrank,place:[regName(dReg(r.dist)),dName(r.dist),r.name],facility:'',kind:r.share===0?'desk':'field',reason:x.why,evidence:x.ev,questions:x.qs,prediction:x.prediction,vintage:x.vintage,identity:x.identity,sources:src,
  review:r.act==='repl'?tt(`“${r.forName}” o‘rniga: `,`Вместо «${r.forName}»: `,`Replaces “${r.forName}”: `)+r.why:r.why||''}});
 const pri=S.o==='share'?tt(`${S.d} km ichidagi bolalar ulushi eng past`,`наименьшая доля детей в пределах ${S.d} км`,`lowest share of children within ${S.d} km`):tt(`${S.d} km dan uzoqdagi bolalar soni eng ko‘p`,`больше всего детей дальше ${S.d} км`,`most children beyond ${S.d} km`);
 return {sector:'school',sectorLabel:tt('Ta’lim: maktabga piyoda yo‘l','Образование: пешая доступность школ','Education: walking access to school'),packId:'school-'+hash(V.key+'|'+SL.release),
  title:tt('Dala tashrifi varaqasi: maktabga uzoq yo‘l','Лист выезда: долгий путь до школы','Field-visit brief: long walks to school'),territory:terr,prepared:today(),release:SL.release_id||SL.release,boundary:tt('2025-yilgi birlashtirishdan oldingi mahalla chegaralari','Границы махаллей до укрупнения 2025 г.','Mahalla boundaries before the 2025 consolidation')+' ('+SL.boundary+')',
  objective:tt('Qaysi mahallalarda maktabga uzoq piyoda yo‘l muammosi borligini joyida tekshirish.','Проверить на месте, в каких махаллях дети ходят в школу слишком далеко.','Check on the ground which mahallas have long walks to school.'),
  criteria:[[tt('Ustuvorlik','Приоритет','Priority'),pri],[tt('Piyoda masofa chegarasi','Порог пешего расстояния','Walking threshold'),S.d+' km'],[tt('Bolalar kamida','Минимум детей','Minimum children'),S.min+' (7–13)'],[tt('Bolalar soni yili','Год численности детей','Children reference year'),(SL.year||'—')+' (SIAT 2837)'],[tt('Teng holatda','При равенстве','Ties'),tt('mahalla ID kichigi oldin','меньший ID махалли раньше','lower mahalla ID first')],[tt('Ko‘rib chiqish','Проверка','Review'),tt(`${V.excluded.length} ta chiqarildi yoki almashtirildi`,`исключено или заменено: ${V.excluded.length}`,`${V.excluded.length} excluded or replaced`)]],
  items:[...items,...overlapItems(R,S,L,items.length,src)],desk:[...(R.notAssessed.length?[tt(`${R.notAssessed.length} ta mahallani baholab bo‘lmadi — ro‘yxati va sababi saytda va CSV faylida.`,`${R.notAssessed.length} махаллей не оценены — список и причины на сайте и в CSV.`,`${R.notAssessed.length} mahalla(s) could not be assessed — listed with the reason on the site and in the CSV.`)]:[]),
],
  notes:[tt('“Taxminiy” deb belgilangan sonlar model bahosi.','Числа с пометкой «оценка» — модельные.','Figures marked “estimate” are modelled.'),tt('Bu saralash tashrif uchun asos; mablag‘ ajratish uchun emas.','Отбор обосновывает выезд, а не финансирование.','The shortlist justifies a visit, not funding.'),tt('“Joyiga bormasdan tekshirish”: 0% natijali mahallalarda avval maktab xaritada yo‘qligini tekshiring.','«Проверка без выезда»: для махаллей с 0% сначала проверьте, нет ли пропущенной на карте школы.','“Desk check”: for 0% results, first check whether a school is missing from the map.')]}}

function school(ctx){
 const {R,S,rerender}=ctx,V=reviewed(R,S),model=S.o==='share'?R.A:R.B;
 const regs=S.r.map(regName).join(', '),dists=S.dd.length?S.dd.map(dName).join(', '):t('barcha tumanlar','все районы','all districts');
 const header=h('section',{class:'om-panel om-pk-crit','aria-label':t('Tanlov mezonlari','Критерии отбора','Selection criteria')},h('dl',null,
  ...[[t('Viloyat','Область','Region'),regs],[t('Tuman','Район','District'),dists],[t('Ma’lumot yili','Год данных','Reference year'),t('bolalar 2026 (SIAT), yo‘llar 2026','дети 2026 (SIAT), маршруты 2026','children 2026 (SIAT), routes 2026')],[t('Chegara','Порог','Threshold'),S.d+' km '+t('yo‘l bo‘yicha','по дорогам','by road')],
   [t('Mezon','Критерий','Criterion'),S.o==='share'?t('ulushi eng past','наименьшая доля','lowest share'):t('uzoqdagi bolalar eng ko‘p','больше всего детей далеко','most children beyond')]].map(([k,v])=>h('div',null,h('dt',null,k),h('dd',null,v)))),
  h('p',{class:'om-fine'},h('strong',null,t('Ulushi eng past: ','Наименьшая доля: ','Lowest share: ')),t(`bolalarning eng kichik qismi ${S.d} km ichida maktabga yetadigan mahallalar birinchi — mahalla kichik bo‘lsa ham.`,`первыми идут махалли, где меньше всего детей живёт в ${S.d} км от школы, даже если махалля маленькая.`,`first come the mahallas where the smallest part of children live within ${S.d} km of a school, even if the mahalla is small.`),' ',
   h('strong',null,t('Bolalari eng ko‘p: ','Больше всего детей: ','Most children: ')),t(`${S.d} km dan uzoqda yashaydigan bolalar soni eng katta mahallalar birinchi.`,`первыми идут махалли, где больше всего детей живёт дальше ${S.d} км.`,`first come the mahallas with the largest number of children living beyond ${S.d} km.`),' ',
   h('strong',null,t('Teng holatda: ','При равенстве: ','Ties: ')),t('ikkala ko‘rsatkich teng bo‘lsa, mahalla ID raqami kichigi oldin turadi — tartib har safar bir xil.','если оба показателя равны, раньше идёт махалля с меньшим ID — порядок всегда одинаков.','if both measures are equal, the lower mahalla ID comes first, so the order is the same every time.')));
 const short=model.length<S.n?h('p',{class:'om-note',role:'note'},t(`So‘ralgan ${S.n} ta tashrifdan faqat ${model.length} tasi topildi: hududda mezonga mos baholangan mahallalar shuncha. ${R.notAssessed.length} tasini baholab bo‘lmadi, ${R.small.length} tasida bolalar ${S.min} tadan kam.`,`Запрошено ${S.n} выездов, найдено только ${model.length}: столько оценённых махаллей подходит. ${R.notAssessed.length} не оценены, в ${R.small.length} меньше ${S.min} детей.`,`You asked for ${S.n} visits; only ${model.length} assessed mahalla(s) meet the criteria here. ${R.notAssessed.length} could not be assessed and ${R.small.length} have fewer than ${S.min} children.`)):null;
 const spec=L=>schoolSpec(ctx,L),pid=spec(packLang()).packId;
 const packBtn=h('button',{type:'button',class:'om-btn',onclick:()=>openPack(spec,rerender)},t('Dala tashrifi to‘plamini tayyorlash','Подготовить пакет для выезда','Prepare field-visit pack'));
 const used=new Set([...V.list.map(r=>r.id),...model.map(r=>r.id)]),spare=R.order.filter(r=>!used.has(r.id)).slice(0,15);
 const act=(r,k)=>{const d=V.rv[r.id]||{},msg=h('small',{class:'om-pk-err',role:'alert'});
  const sel=h('select',{'aria-label':t('Qaror','Решение','Decision')+': '+r.name},[['',t('Model bo‘yicha','По модели','As modelled')],['include',t('Kiritish (tasdiqlangan)','Включить (подтверждено)','Include (confirmed)')],['exclude',t('Chiqarish','Исключить','Exclude')],['replace',t('Almashtirish','Заменить','Replace')]].map(([v,l])=>{const o=h('option',{value:v},l);if((d.a||'')===v)o.selected=true;return o}));
  const by=h('select',{'aria-label':t('O‘rniga','Замена','Replacement')},h('option',{value:''},t('— o‘rniga tanlang —','— выберите замену —','— choose a replacement —')),spare.map(y=>{const o=h('option',{value:y.id},`${R.order.indexOf(y)+1}. ${y.name} (${dName(y.dist)})`);if(d.by===y.id)o.selected=true;return o}));
  const why=h('input',{type:'text',maxlength:'200',value:d.why||'','aria-label':t('Sabab','Причина','Reason')+': '+r.name,placeholder:t('Sabab','Причина','Reason')});
  const sync=()=>{by.hidden=sel.value!=='replace'};sel.addEventListener('change',sync);sync();
  const ok=h('button',{type:'button',class:'om-btn om-btn-sm',onclick:()=>{const a=sel.value,w=why.value.trim();
   if((a==='exclude'||a==='replace')&&!w){msg.textContent=t('Sababni yozing.','Укажите причину.','Give a reason.');why.focus();return}
   if(a==='replace'&&!by.value){msg.textContent=t('O‘rniga mahallani tanlang.','Выберите махаллю на замену.','Choose a replacement.');by.focus();return}
   const rv=store.get('om-review:'+V.key)||{};if(!a&&!w)delete rv[r.id];else rv[r.id]={a,why:w,by:a==='replace'?by.value:undefined};store.set('om-review:'+V.key,rv);rerender()}},t('Saqlash','Сохранить','Save'));
  return h('div',{class:'om-pk-act'},sel,by,why,ok,msg)};
 const rows=model.map((r,k)=>{const x=sText(r,R,S,lang),d=V.rv[r.id];const shown=V.list.find(y=>y.id===r.id||y.forId===r.id);
  return h('tr',{class:d&&(d.a==='exclude'||d.a==='replace')?'is-out':''},h('td',null,String(k+1)),
   h('td',null,h('strong',null,r.name),h('small',null,dName(r.dist)+' · ID '+r.id),d&&d.a==='replace'&&shown?h('small',{class:'om-pk-tag'},t('O‘rniga: ','Замена: ','Replaced by: ')+shown.name):d&&d.a==='exclude'?h('small',{class:'om-pk-tag'},t('Chiqarilgan','Исключена','Excluded')):null),
   h('td',{class:'om-pk-q'},h('p',null,h('b',null,t('Nega chiqdi: ','Почему в списке: ','Why it appeared: ')),x.why),h('p',null,h('b',null,t('Nima sabab bo‘lishi mumkin: ','Что может объяснить: ','What could explain it: ')),x.ev),h('p',null,h('b',null,t('Nimani tekshirish kerak: ','Что проверить: ','What to verify: ')),x.qs.join(' ')),obsText(pid,r.id),shown&&shown.forId?obsText(pid,shown.id):null),
   h('td',null,act(r,k)))});
 const review=h('section',{class:'om-panel om-pk-review',id:'review'},h('h2',null,t('Ko‘rib chiqish: har bir tashrif','Проверка: каждый выезд','Review each visit')),
  h('p',{class:'om-fine'},t('Model tartibi o‘zgarmaydi; ko‘rib chiquvchi qarori va sababi alohida saqlanadi (shu brauzerda). Yuqoridagi jadval, xarita, CSV va to‘plam ko‘rib chiqilgan tartibni ko‘rsatadi.','Модельный порядок не меняется; решение рецензента и причина хранятся отдельно (в этом браузере). Таблица выше, карта, CSV и пакет показывают проверенный порядок.','The model rank does not change; the reviewer’s decision and reason are kept separately (in this browser). The table above, the map, the CSV and the pack follow the reviewed order.')),
  h('div',{class:'om-scroll'},h('table',{class:'om-table om-pk-table'},h('thead',null,h('tr',null,[t('Model o‘rni','Место в модели','Model rank'),t('Mahalla','Махалля','Mahalla'),t('Izoh','Пояснение','Explanation'),t('Qaror','Решение','Decision')].map(x=>h('th',{scope:'col'},x)))),h('tbody',null,rows))),
  h('p',{class:'om-pk-links'},packBtn,' ',h('a',{href:'/hamkorlik?lang='+lang+'&sector=school'+(S.dd.length===1?'&d='+S.dd[0]:'')+'&n='+V.list.length+'#enquiry'},t('Shu tuman bo‘yicha pilot haqida bog‘lanish','Обсудить пилот по этому району','Discuss a pilot for this district'))));
 return {rows:V.list,header,short,review,packBtn:h('button',{type:'button',class:'om-btn',onclick:()=>openPack(spec,rerender)},t('Dala tashrifi to‘plami','Пакет для выезда','Field-visit pack'))}}

// =============== pilot offer page (/hamkorlik) ===============
function offer(){
 const app=document.getElementById('app');chrome();document.title=t('Tuman bo‘yicha dala baholashini rejalashtiring','Спланируйте полевую оценку района','Plan a district field assessment')+' · Ochiq Mahalla';
 const P={sector:['school','health','both'].includes(Q.get('sector'))?Q.get('sector'):'school',d:M.districts[Q.get('d')]?Q.get('d'):'',n:Math.min(200,Math.max(1,+Q.get('n')||10)),pl:['uz','en','ru'].includes(Q.get('pl'))?Q.get('pl'):(lang==='en'?'en':'uz')};
 const ex='1706207';
 const card=(title,q,gets,href,label)=>h('article',{class:'om-panel om-pilot-card'},h('h2',null,title),h('p',{class:'om-pilot-q'},q),h('h3',null,t('Hamkor nima oladi','Что получает партнёр','What the partner receives')),h('ul',null,gets.map(g=>h('li',null,g))),h('a',{class:'om-btn om-btn-primary',href},label));
 const dOpts=()=>Object.keys(M.districts).sort((a,b)=>(regName(dReg(a))+dName(a)).localeCompare(regName(dReg(b))+dName(b),loc()));
 const status=h('div',{class:'om-pilot-status',role:'status','aria-live':'polite'});
 const f=(label,ctl)=>h('label',{class:'om-field'},h('span',null,label),ctl);
 const sector=h('select',{name:'sector'},[['school',t('Ta’lim: maktabga yo‘l','Образование: путь до школы','Education: walk to school')],['health',t('Birlamchi tibbiyot','Первичная медпомощь','Primary healthcare')],['both',t('Ikkalasi','Оба направления','Both')]].map(([v,l])=>{const o=h('option',{value:v},l);if(v===P.sector)o.selected=true;return o}));
 const dist=h('select',{name:'district'},h('option',{value:''},t('— tanlang —','— выберите —','— choose —')),dOpts().map(c=>{const o=h('option',{value:c},regName(dReg(c))+' · '+dName(c));if(c===P.d)o.selected=true;return o}));
 const n=h('input',{type:'number',name:'checks',min:'1',max:'200',value:String(P.n)});
 const pl=h('select',{name:'plang'},[['uz','O‘zbekcha'],['en','English'],['ru','Русский']].map(([v,l])=>{const o=h('option',{value:v,translate:'no'},l);if(v===P.pl)o.selected=true;return o}));
 const name=h('input',{name:'name',required:true,maxlength:'120',autocomplete:'name'}),org=h('input',{name:'org',maxlength:'160',autocomplete:'organization'}),mail=h('input',{name:'email',type:'email',required:true,maxlength:'160',autocomplete:'email'});
 const msg=h('textarea',{name:'message',rows:'4',maxlength:'3000'}),hp=h('input',{name:'website',tabindex:'-1',autocomplete:'off',class:'om-hp','aria-hidden':'true'});
 const secLabel=()=>sector.options[sector.selectedIndex].text,distLabel=()=>dist.value?regName(dReg(dist.value))+', '+dName(dist.value):t('tanlanmagan','не выбран','not chosen');
 const body=()=>[`Pilot enquiry / Pilot so'rovi`,`Sector: ${sector.value}`,`District: ${dist.value?M.regions[dReg(dist.value)]+', '+dName(dist.value)+' ('+dist.value+')':'not chosen'}`,`Field checks: ${n.value||'not stated'}`,`Preferred language: ${pl.value}`,'',msg.value.trim()].join('\n');
 const form=h('form',{class:'om-form om-pilot-form',id:'enquiry',onsubmit:e=>{e.preventDefault();if(!form.reportValidity())return;
  status.replaceChildren(h('h3',null,t('Yuborishdan oldin tekshiring','Проверьте перед отправкой','Review before sending')),
   h('dl',{class:'om-pilot-review'},[[t('Yo‘nalish','Направление','Sector'),secLabel()],[t('Tuman','Район','District'),distLabel()],[t('Tekshiruvlar soni','Число проверок','Number of checks'),n.value||'—'],[t('Til','Язык','Language'),pl.options[pl.selectedIndex].text],[t('Ism','Имя','Name'),name.value],[t('Tashkilot','Организация','Organisation'),org.value||'—'],[t('Elektron pochta','E-mail','E-mail'),mail.value],[t('Xabar','Сообщение','Message'),msg.value||'—']].map(([k,v])=>h('div',null,h('dt',null,k),h('dd',null,v)))),
   h('p',{class:'om-fine'},t('Faqat shu maydonlar yuboriladi. Siz yuklagan jadvallar va dala natijalari yuborilmaydi.','Отправляются только эти поля. Загруженные таблицы и полевые результаты не отправляются.','Only these fields are sent. Spreadsheets you loaded and field results are never included.')),
   h('div',{class:'om-report-actions'},h('button',{type:'button',class:'om-btn om-btn-primary',onclick:send},t('Yuborish','Отправить','Send')),h('button',{type:'button',class:'om-btn',onclick:()=>{status.replaceChildren();name.focus()}},t('Tahrirlash','Изменить','Edit'))));
  status.querySelector('button').focus()}},
  h('div',{class:'om-form-grid'},f(t('Yo‘nalish','Направление','Sector'),sector),f(t('Tuman','Район','District'),dist),f(t('Dala tekshiruvlari soni','Число полевых проверок','Number of field checks'),n),f(t('Afzal til','Предпочтительный язык','Preferred language'),pl),
   f(t('Ism-familiya','Имя и фамилия','Name'),name),f(t('Tashkilot','Организация','Organisation'),org),f(t('Elektron pochta','E-mail','E-mail'),mail)),f(t('Xabar (ixtiyoriy)','Сообщение (необязательно)','Message (optional)'),msg),hp,
  h('button',{type:'submit',class:'om-btn om-btn-primary'},t('Ko‘rib chiqish','Проверить','Review enquiry')));
 async function send(e){const b=e.currentTarget;b.disabled=true;
  const fd={name:name.value.trim(),org:org.value.trim(),email:mail.value.trim(),topic:'pilot',message:body(),page:location.pathname,lang,website:hp.value};
  try{const r=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fd)});const j=await r.json();
   status.replaceChildren(h('p',{class:j.ok?'om-form-status ok':'om-form-status err'},j.ok?t('Rahmat! So‘rovingiz qabul qilindi, tez orada javob beramiz.','Спасибо. Запрос получен; мы скоро ответим.','Thank you. Your enquiry has been received and we will reply shortly.'):j.error==='rate'?t('Juda ko‘p xabar. Birozdan keyin urinib ko‘ring.','Слишком много сообщений. Попробуйте позже.','Too many messages. Please try again later.'):t('Ism va to‘g‘ri elektron pochtani kiriting.','Укажите имя и корректный e-mail.','Please give your name and a valid e-mail address.')));if(j.ok)form.reset()}
  catch{status.replaceChildren(h('p',{class:'om-form-status err'},t('Yuborib bo‘lmadi. s.shukurov@imrs.uz manziliga yozing.','Не удалось отправить. Напишите на s.shukurov@imrs.uz.','The enquiry could not be sent. Please write to s.shukurov@imrs.uz.')))}
  b.disabled=false}
 app.replaceChildren(
  h('section',{class:'om-hero'},h('p',{class:'om-kicker'},t('Xalqaro tashkilotlar uchun','Для международных организаций','For international organisations')),h('h1',null,t('Tuman bo‘yicha dala baholashini rejalashtiring','Спланируйте полевую оценку района','Plan a district field assessment')),
   h('p',{class:'om-lead'},t('Tumanni tanlang, mavjud ma’lumotlarni ko‘rib chiqing va dala jamoangiz mahalliy hamkorlar bilan tekshiradigan qisqa ro‘yxat tayyorlang.','Выберите район, изучите имеющиеся данные и подготовьте короткий список, который ваша полевая команда проверит с местными партнёрами.','Choose a district, review the available evidence, and prepare a shortlist your field team can verify with local counterparts.'))),
  h('div',{class:'om-pilot-cards'},
   card(t('Maktabga yo‘l','Путь до школы','School access'),t('Uzoq piyoda yo‘lni o‘rganish uchun jamoamiz qaysi mahallalarga borishi kerak?','Какие махалли нашей команде посетить, чтобы изучить долгий путь детей в школу?','Which mahallas should our team visit to investigate long walks to school?'),
    [t('Nega tanlangani yozilgan mahallalar ro‘yxati va xarita','Список махаллей с причиной отбора и карта','A shortlist of mahallas with the reason for each, and a map'),t('Ko‘rib chiquvchi qarorlari (kiritish, chiqarish, almashtirish) sababi bilan','Решения рецензента (включить, исключить, заменить) с причинами','Reviewer decisions (include, exclude, replace) with reasons'),t('O‘zbek va ingliz tilida A4 dala varaqasi va to‘ldiriladigan jadval','Полевой лист A4 и заполняемая таблица на узбекском и английском','A printable A4 field brief and a fillable spreadsheet in Uzbek and English')],
    '/saralash?lang='+lang+'&r='+dReg(P.d||ex)+'&dd='+(P.d||ex)+'&n='+P.n,t('Ochiq ma’lumot bilan sinab ko‘rish','Попробовать на открытых данных','Try with public data')),
   card(t('Birlamchi tibbiyot','Первичная медпомощь','Primary healthcare'),t('Qaysi birlamchi tibbiyot muassasalari xaritada bor, qaysi yozuvlarni tekshirish kerak va tuman qayerda ro‘yxatni tasdiqlashga yordam berishi kerak?','Какие учреждения первичной помощи уже на карте, какие записи нужно проверить и где району стоит помочь сверить список?','Which primary healthcare locations are already mapped, which records need checking, and where should the district help us verify the facility list?'),
    [t('Xaritadagi muassasalar ro‘yxati: turi, mahallasi, manbasi va sanasi','Список учреждений на карте: вид, махалля, источник и дата','A list of mapped facilities with type, mahalla, source and date'),t('Sizning ro‘yxatingiz bilan solishtirish va tekshirish navbati','Сверка с вашим списком и очередь проверки','A reconciliation with your facility list and a verification queue'),t('Dala tashriflari va joyiga bormasdan tekshiruvlar alohida; tuman uchun savollar','Выезды и проверки без выезда отдельно; вопросы для района','Field stops and desk checks kept apart, with questions for the district')],
    '/tibbiyot?tab=check&lang='+lang+'&d='+(P.d||ex),t('Ochiq ma’lumot bilan sinab ko‘rish','Попробовать на открытых данных','Try with public data'))),
  h('section',{class:'om-panel'},h('h2',null,t('Odatiy ish hajmi','Стандартный объём работ','Standard engagement')),h('ul',{class:'om-limits'},
   [t('Bitta tuman.','Один район.','One district.'),t('Hamkorning bitta jadvali (agar bo‘lsa).','Одна таблица партнёра (если есть).','One partner spreadsheet, if available.'),t('Kelishilgan sondagi dala tekshiruvlari.','Согласованное число полевых проверок.','An agreed number of field checks.'),t('O‘zbek va ingliz tilidagi qisqa ma’lumot.','Справка на узбекском и английском.','A briefing in Uzbek and English.'),t('Bitta muhokama uchrashuvi.','Одна встреча для обсуждения.','One review meeting.'),t('Bitta tuzatish.','Одна доработка.','One revision.')].map(x=>h('li',null,x))),
   h('p',{class:'om-fine'},t('Safar xarajatlari, qo‘shimcha tumanlar va yangi ma’lumot yig‘ish alohida kelishiladi. Natijalar tashrif uchun asos bo‘ladi; ular davlat idoralari tomonidan tasdiqlangan ma’lumot emas.','Поездки, дополнительные районы и сбор новых данных согласуются отдельно. Результаты обосновывают выезд; это не данные, утверждённые государственными органами.','Travel, extra districts and new data collection are scoped separately. Results support planning a visit; they are not data approved by any government body.'))),
  h('section',{class:'om-panel'},h('h2',null,t('So‘rov yuborish','Отправить запрос','Send an enquiry')),h('p',{class:'om-fine'},t('Tanlovingiz quyida to‘ldirilgan. Yuborishdan oldin nimalar yuborilishini ko‘rasiz.','Ваш выбор уже подставлен. Перед отправкой вы увидите, что именно будет отправлено.','Your selection is filled in below. You will see exactly what is sent before sending.')),form,status,
   h('p',{class:'om-fine'},t('Umumiy savollar uchun: ','Общие вопросы: ','General questions: '),h('a',{href:'/ochiq-mahalla/haqida?lang='+lang+'#contact'},t('aloqa sahifasi','страница контактов','contact page')))));
}

// =============== primary healthcare verification (/tibbiyot?tab=check) ===============
function hcRows(){const c=HC.cols,ix=k=>c.indexOf(k);return HC._rows||(HC._rows=HC.rows.map(r=>({key:r[ix('key')],lat:r[ix('lat')],lon:r[ix('lon')],group:r[ix('group')],name:r[ix('name')],sub:r[ix('sub')],sec:r[ix('sec')],mid:r[ix('mahalla')],dist:r[ix('district')],addr:r[ix('addr')],flags:r[ix('flags')],dup:r[ix('dup_of')]})))}
function mName(id){const r=BYID&&(BYID.get(id)||BYID.get(+id));return r?r[1]:''}
function hReasons(r,L,byKey){const tt=T(L),out=[];
 if(r.group==='clinic'||r.group==='doctors')out.push(['type',tt('Turi noaniq: xaritada “klinika/shifokor” deb belgilangan, lekin oilaviy poliklinika, filial, shifokor punkti yoki xususiy klinika ekani ko‘rsatilmagan.','Вид неясен: отмечено как «клиника/врач», но не указано, семейная ли это поликлиника, филиал, пункт врача или частная клиника.','Uncertain type: tagged as a clinic or doctor, without saying whether it is a family polyclinic, branch, doctor point or private clinic.')]);
 if(!r.name)out.push(['name',tt('Nomi yozilmagan.','Название не указано.','No name recorded.')]);
 if(r.flags.includes('dup')){const o=byKey.get(r.dup);out.push(['dup',tt('Ehtimoliy takroriy yozuv: ','Возможный дубликат: ','Possible duplicate: ')+(o?(o.name||o.key)+(o?' ('+Math.round(1000*km(r.lat,r.lon,o.lat,o.lon))+' m)':''):r.dup)])}
 if(r.flags.includes('conf'))out.push(['conf',tt('Nomi bir-biriga zid: oilaviy muassasa deb nomlangan, lekin kasalxona deb belgilangan.','Противоречие: название как у семейного учреждения, но отмечено как больница.','Conflicting names: named as a family facility but tagged as a hospital.')]);
 if(r.flags.includes('out'))out.push(['out',tt('Koordinata noaniq: nuqta birorta mahalla chegarasiga tushmaydi.','Координаты под вопросом: точка не попадает ни в одну махаллю.','Uncertain coordinates: the point falls outside every mahalla boundary.')]);
 return out}
function hQuestions(r,rs,L){const tt=T(L),k=new Set(rs.map(x=>x[0])),q=[];
 if(k.has('type')||k.has('conf'))q.push(tt('Bu muassasa qaysi turga kiradi: oilaviy poliklinika, uning filiali, oilaviy shifokor punkti, QVP yoki xususiy klinika?','К какому виду относится учреждение: семейная поликлиника, её филиал, пункт семейного врача, СВП или частная клиника?','What kind of facility is this: family polyclinic, its branch, family doctor point, QVP or private clinic?'));
 if(k.has('dup'))q.push(tt('Bu ikki yozuv bitta muassasami yoki alohida binolarmi?','Это одно учреждение или отдельные здания?','Are these two records one facility or separate buildings?'));
 if(k.has('out'))q.push(tt('Muassasa aynan qaysi mahallada joylashgan?','В какой именно махалле находится учреждение?','Which mahalla is the facility actually in?'));
 if(k.has('name'))q.push(tt('Muassasaning rasmiy nomi qanday?','Каково официальное название учреждения?','What is the facility’s official name?'));
 q.push(tt('Muassasa hozir ishlayaptimi va manzili qanday?','Работает ли учреждение сейчас и каков его адрес?','Is the facility operating now, and what is its address?'));
 return q.slice(0,3)}

// Partner registry matching. Similar branches stay separate until a reviewer confirms.
const RF=[['id',/^(id|code|kod|код|registry_?id|facility_?id|reestr\w*|№)$/],['osm',/^(osm\w*|om_?id|map_?id|stable_id)$/],['name',/(name|nomi|nom|назв|наимен|muassasa)/],['type',/(type|turi|тип|vid)/],['district',/(district|tuman|район|rayon)/],['address',/(addr|manzil|адрес)/],['lat',/^(lat|latitude|kenglik|широта|y)$/],['lon',/^(lon|lng|long|longitude|uzunlik|долгота|x)$/],['status',/(status|holat|статус)/]];
function regParse(rows){const head=(rows[0]||[]).map(x=>String(x).trim()),map={};for(const [k,re] of RF){const j=head.findIndex((c,j)=>re.test(c.toLowerCase())&&!Object.values(map).includes(j));if(j>=0)map[k]=j}
 return rows.slice(1).map((r,i)=>{const g=k=>map[k]==null?'':String(r[map[k]]??'').trim(),n=x=>{const v=parseFloat(String(x).replace(',','.'));return isFinite(v)?v:null};
  return {row:i+2,id:g('id')||'row-'+(i+2),osm:g('osm'),name:g('name'),type:g('type'),district:g('district'),address:g('address'),lat:n(g('lat')),lon:n(g('lon')),status:g('status'),note:r.length>head.length?'':''}}).filter(x=>x.name||x.osm||x.lat!=null)}
function regMatch(reg,pts,code){
 const box=HC.bbox[code],dn=admKey(dName(code)),byKey=new Map(pts.map(p=>[p.key,p])),taken=new Map(),res=[];
 const keys=new Map(pts.map(p=>[p.key,nkey(p.name)]));
 for(const x of reg){const k=nkey(x.name),hasXY=x.lat!=null&&x.lon!=null;let r={x,st:'none',p:null,how:'',d:null};
  const otherDist=(x.district&&admKey(x.district)&&admKey(x.district)!==dn)||(hasXY&&box&&(x.lon<box[0]-.02||x.lon>box[2]+.02||x.lat<box[1]-.02||x.lat>box[3]+.02));
  if(otherDist){r.st='other';res.push(r);continue}
  if(x.osm&&byKey.has(x.osm)){r={...r,st:'exact',p:byKey.get(x.osm),how:'id'}}
  else{let best=null;
   for(const p of pts){const pk=keys.get(p.key);if(!PRIMARY.has(p.group)&&p.group!=='hospital')continue;
    const d=hasXY?km(x.lat,x.lon,p.lat,p.lon):null;if(d!=null&&d>2)continue;
    const named=!!(p.name&&x.name),sameNum=named&&pk.nums===k.nums,sameBr=pk.branch===k.branch,s=sim(pk.core,k.core);
    let st=null,how='';
    if(sameNum&&sameBr&&((pk.core&&pk.core===k.core)||pk.full===k.full)&&(d==null||d<=.3)){st=d==null?'possible':'exact';how=d==null?'name':'name+distance'}
    else if(sameNum&&sameBr&&s>=.75&&(d==null||d<=1)){st='possible';how=d==null?'similar name':'similar name+distance'}
    else if(d!=null&&d<=.03){st='possible';how='distance'}
    if(!st)continue;const score=(st==='exact'?2:1)+s-(d||0);if(!best||score>best.score)best={st,p,how,d,score}}
   if(best)r={...r,st:best.st,p:best.p,how:best.how,d:best.d}}
  if(r.p&&r.st==='exact'){if(taken.has(r.p.key)){r.st='possible';r.how+=' (point already matched)'}else taken.set(r.p.key,x.id)}
  if(!hasXY&&r.how!=='id'){r.st='noxy';if(r.p)r.how+=' (suggestion only)'}
  res.push(r)}
 return res}
function regSynthetic(code,pts){
 const named=pts.filter(p=>PRIMARY.has(p.group)&&p.name),dn=dName(code),rows=[['facility_id','name','type','district','address','latitude','longitude','note']];
 const syn='SYNTHETIC TEST — not a real registry';
 const shift=(p,m)=>[+(p.lat+m/111000).toFixed(6),+(p.lon).toFixed(6)];
 const lat=named.filter(p=>/[a-z]/i.test(p.name)&&nkey(p.name).core.length>3),a=named[0],b=lat.find(p=>p!==a)||named[1]||named[0],c=named.find(p=>p!==a&&p!==b);
 if(a){rows.push(['T-001',a.name,'family polyclinic',dn,'',...shift(a,8),syn]);
  const base=a.name.replace(/\s*filial\w*/i,'');rows.push(['T-002',base+' 1-filiali','branch',dn,'',...shift(a,450),syn],['T-003',base+' 2-filiali','branch',dn,'',...shift(a,-450),syn])}
 else rows.push(['T-002','Test oilaviy poliklinikasi 1-filiali','branch',dn,'','','',syn],['T-003','Test oilaviy poliklinikasi 2-filiali','branch',dn,'','','',syn]);
 if(b)rows.push(['T-004',(()=>{const s=b.name,k=Math.floor(s.length/2);return s.slice(0,k)+s.slice(k+1)})(),'family doctor point',dn,'',...shift(b,15),syn]);
 rows.push(['T-005',c?c.name:'Test oilaviy shifokor punkti',c?'':'family doctor point',dn,'','','',syn]);
 const o=hcRows().find(p=>p.dist&&p.dist!==code&&PRIMARY.has(p.group)&&p.name);if(o)rows.push(['T-006',o.name,'family polyclinic',dName(o.dist),'',o.lat,o.lon,syn]);
 return rows}

function health(){
 const app=document.getElementById('app');chrome();document.title=t('Birlamchi tibbiyot muassasalarini tekshirish','Проверка учреждений первичной помощи','Primary healthcare verification')+' · Ochiq Mahalla';
 if(!HC){app.replaceChildren(h('p',{class:'om-note'},'…'));get('/ochiq-mahalla/assets/atlas/health_check.json').then(x=>{HC=x;health()}).catch(()=>app.replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi.','Не удалось загрузить данные.','The data could not be loaded.'))));return}
 const code=M.districts[Q.get('d')]?Q.get('d'):'',reg0=code?dReg(code):(M.regions[Q.get('r')]?Q.get('r'):'');
 setUrl({d:code||null,r:code?null:reg0||null});
 const regSel=h('select',{id:'hcReg'},h('option',{value:''},t('— viloyat —','— область —','— region —')),Object.keys(M.regions).sort((a,b)=>M.regions[a].localeCompare(M.regions[b],loc())).map(k=>{const o=h('option',{value:k},M.regions[k]);if(k===reg0)o.selected=true;return o}));
 const distSel=h('select',{id:'hcDist',disabled:!reg0},h('option',{value:''},t('— tuman yoki shahar —','— район или город —','— district or city —')),Object.keys(M.districts).filter(c=>dReg(c)===reg0).sort((a,b)=>dName(a).localeCompare(dName(b),loc())).map(c=>{const o=h('option',{value:c},dName(c));if(c===code)o.selected=true;return o}));
 const go=(d,r)=>{const u=new URL(location.href);u.searchParams.delete('d');u.searchParams.delete('r');if(d)u.searchParams.set('d',d);else if(r)u.searchParams.set('r',r);history.replaceState(null,'',u);Q.delete('d');Q.delete('r');if(d)Q.set('d',d);else if(r)Q.set('r',r);MEM.reg=null;MEM.regDec={};MEM.sel=null;health()};
 regSel.addEventListener('change',()=>go('',regSel.value));distSel.addEventListener('change',()=>go(distSel.value,regSel.value));
 const hero=h('section',{class:'om-hero'},h('p',{class:'om-kicker'},t('Xalqaro tashkilotlar uchun','Для международных организаций','For international organisations')),
  h('h1',null,t('Birlamchi tibbiyot muassasalarini tekshirish','Проверка учреждений первичной медпомощи','Primary healthcare: verify the facility list')),
  h('p',{class:'om-lead'},t('Oilaviy poliklinikalar, ularning filiallari, oilaviy shifokor punktlari va QVP (qishloq vrachlik punktlari): xaritada nimalar bor, qaysi yozuvlarni tekshirish kerak va rasmiy son bilan farq qancha.','Семейные поликлиники, их филиалы, пункты семейного врача и СВП (QVP): что уже на карте, какие записи проверить и насколько это расходится с официальным числом.','Family polyclinics (oilaviy poliklinika), their branches, family doctor points (oilaviy shifokor punkti) and rural doctor points (QVP): what is mapped, which records need checking and how far the map is from the official count.')),
  h('div',{class:'om-hc-pick'},h('label',null,h('span',{class:'om-sl-label'},t('Viloyat','Область','Region')),regSel),h('label',null,h('span',{class:'om-sl-label'},t('Tuman yoki shahar','Район или город','District or city')),distSel)));
 if(!code){app.replaceChildren(hero,h('p',{class:'om-sl-empty'},t('Boshlash uchun viloyat va tumanni tanlang.','Чтобы начать, выберите область и район.','Choose a region and a district to start.')),hCaveats());return}
 const all=hcRows().filter(p=>p.dist===code),byKey=new Map(hcRows().map(p=>[p.key,p]));
 const prim=all.filter(p=>PRIMARY.has(p.group)),other=all.filter(p=>!PRIMARY.has(p.group)),cov=HC.coverage[code]||[null,null,null,null];
 const [mapped,,official,year]=cov,sparse=prim.length<3||(official&&mapped/official<.2);
 const place=`${dName(code)}, ${regName(dReg(code))}`;
 const showAll=Q.get('all')==='1';
 // C. coverage
 const diff=official!=null&&mapped!=null?official-mapped:null;
 const covSec=h('section',{class:'om-panel'},h('h2',null,t('Tuman: xaritadagi va rasmiy son','Район: точки на карте и официальное число','District: mapped and official counts'),h('small',{class:'om-pk-geo'},' · '+place)),
  h('div',{class:'om-stats'},
   h('div',{class:'om-stat'},h('strong',null,mapped??'—'),h('span',null,t('birlamchi tibbiyot nuqtasi xaritada','точек первичной помощи на карте','primary-care points mapped')),h('small',null,t('OpenStreetMap, 2026-12-07; klinika va shifokor teglari; tuman hududi','OpenStreetMap, 07.12.2026; теги клиник и врачей; территория района','OpenStreetMap, 2026-12-07; clinic and doctor tags; district territory'))),
   h('div',{class:'om-stat'},h('strong',null,official??'—'),h('span',null,t('rasmiy ambulator-poliklinika muassasasi','официальных амбулаторно-поликлинических учреждений','official ambulatory-polyclinic institutions')),h('small',null,t(`SIAT 1362-jadval, ${year||'—'}-yil; tuman hududi`,`SIAT, таблица 1362, ${year||'—'} г.; территория района`,`SIAT table 1362, ${year||'—'}; district territory`))),
   h('div',{class:'om-stat'},h('strong',null,prim.length),h('span',null,t('ta joyi ma’lum yozuv bu sahifada','записей с известным местом на этой странице','records with a location on this page')),h('small',null,t('OpenStreetMap, 2026-12-01; mahalla chegarasiga joylangan','OpenStreetMap, 01.12.2026; привязаны к махаллям','OpenStreetMap, 2026-12-01; placed in mahalla boundaries')))),
  h('p',null,diff==null?t('Rasmiy son mavjud emas.','Официального числа нет.','No official count is available.'):diff>=0?t(`Farq: ${diff}. Bu ish hajmini ko‘rsatadi — taxminan shuncha yozuvni qo‘shish yoki tekshirish kerak bo‘lishi mumkin. Bu muassasalar yo‘q degani emas.`,`Разница: ${diff}. Это объём работы — примерно столько записей может потребоваться добавить или проверить. Это не значит, что учреждений нет.`,`Difference: ${diff}. This indicates workload — about this many records may need adding or checking. It does not mean the facilities are missing.`):
   h('strong',{class:'om-pk-flag'},t(`Xaritada rasmiy sondan ${-diff} ta ko‘p. Xaritada xususiy klinikalar, filiallar yoki takroriy yozuvlar bo‘lishi mumkin — tekshiring.`,`На карте на ${-diff} больше официального числа: возможно, частные клиники, филиалы или дубликаты — проверьте.`,`The map has ${-diff} more than the official count: it may include private clinics, branches or duplicates — check.`))),
  h('p',{class:'om-fine'},t('Ta’riflar farq qiladi: rasmiy son muassasalarni sanaydi (bitta muassasaning bir nechta binosi bo‘lishi mumkin, ixtisoslashgan poliklinikalar ham kirishi mumkin); xarita esa belgilangan nuqtalarni sanaydi. Xaritada nuqta yo‘qligi muassasa yo‘qligini bildirmaydi.','Определения различаются: официальная статистика считает учреждения (у одного может быть несколько зданий, могут входить специализированные поликлиники), карта — отмеченные точки. Отсутствие точки на карте не означает отсутствия учреждения.','Definitions differ: the official count is of institutions (one may have several buildings, and specialist polyclinics may be included); the map counts tagged points. No pin on the map does not mean no facility.')));
 // A. mapped facilities
 const list=(showAll?all:prim).slice().sort((a,b)=>(a.group==='family'?0:1)-(b.group==='family'?0:1)||(a.name||'~').localeCompare(b.name||'~',loc())||a.key.localeCompare(b.key));
 const selRow=k=>{MEM.sel=k;for(const tr of document.querySelectorAll('.om-hc-a tbody tr'))tr.setAttribute('aria-selected',String(tr.dataset.k===k));hlMark(k)};
 const aSec=h('section',{class:'om-panel'},h('div',{class:'om-sl-head'},h('h2',null,t('A. Xaritadagi muassasalar','A. Учреждения на карте','A. Mapped facilities'),h('small',{class:'om-pk-geo'},' · '+place)),
   h('a',{class:'om-linkbtn',href:(()=>{const u=new URL(location.href);u.searchParams.set('all',showAll?'0':'1');return u.pathname+u.search})()},showAll?t('Faqat birlamchi tibbiyot','Только первичная помощь','Primary care only'):t('Kasalxona va ixtisoslashgan klinikalarni ham ko‘rsatish','Показать больницы и специализированные клиники','Also show hospitals and specialist clinics'))),
  h('div',{id:'hcMap',class:'om-sl-map',role:'img','aria-label':t('Tumandagi tibbiyot muassasalari xaritasi','Карта медучреждений района','Map of health facilities in the district')}),
  h('p',{class:'om-sl-legend'},h('i',{style:'background:#A3213D'}),t('oilaviy (poliklinika, filial, punkt, QVP) ','семейные (поликлиника, филиал, пункт, СВП) ','family (polyclinic, branch, point, QVP) '),h('i',{style:'background:#D97706'}),t('turi noaniq ','вид неясен ','type not stated '),h('i',{style:'background:#8A9A93'}),t('kasalxona yoki ixtisoslashgan','больница или специализированная','hospital or specialist'),' · '+t('Dorixonalar bu qatlamga kirmaydi.','Аптеки в этот слой не входят.','Pharmacies are not in this layer.')),
  list.length?h('div',{class:'om-scroll'},h('table',{class:'om-table om-hc-a'},h('thead',null,h('tr',null,[t('Nomi','Название','Name'),t('Turi','Вид','Type'),t('Mahalla','Махалля','Mahalla'),t('Manzil','Адрес','Address'),t('Manba','Источник','Source'),t('Manba sanasi / tekshirilgan','Дата источника / проверено','Source date / verified')].map(x=>h('th',{scope:'col'},x)))),
   h('tbody',null,list.map(p=>h('tr',{'data-k':p.key,'aria-selected':String(MEM.sel===p.key),tabindex:'0',onclick:()=>selRow(p.key),onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selRow(p.key)}}},
    h('td',null,p.name||h('em',null,t('nomsiz','без названия','unnamed'))),h('td',null,hType(p,lang)[1]),h('td',null,p.mid?mName(p.mid):h('em',null,t('noma’lum','неизвестно','unknown'))),h('td',null,p.addr||h('em',null,t('noma’lum','неизвестно','unknown'))),
    h('td',null,h('a',{href:'https://www.openstreetmap.org/'+({n:'node',w:'way',r:'relation'}[p.key[0]])+'/'+p.key.slice(1),rel:'noopener',target:'_blank',onclick:e=>e.stopPropagation()},'OSM '+p.key)),h('td',null,'2026-12-01 / '+t('tekshirilmagan','не проверено','not verified')))))))
  :h('p',{class:'om-sl-empty'},t('Bu tumanda birlamchi tibbiyot nuqtasi xaritaga tushirilmagan. Bu muassasa yo‘q degani emas — quyidagi reestr bilan solishtirish rejasidan foydalaning.','В этом районе на карте нет точек первичной помощи. Это не значит, что учреждений нет — используйте план сверки с реестром ниже.','No primary-care points are mapped in this district. That does not mean there are none — use the registry reconciliation plan below.')));
 // B. registry
 const pid='health-'+hash(code+'|'+HC.release+'|'+(MEM.regFile||'none'));
 const M_=MEM.reg?regMatch(MEM.reg,all,code):null;
 const ST=k=>({exact:t('Aniq mos','Точное совпадение','Exact match'),possible:t('Ehtimoliy mos','Возможное совпадение','Possible match'),none:t('Mos topilmadi','Не найдено','Unmatched'),noxy:t('Joylashuvi noaniq','Место неясно','Uncertain location'),other:t('Boshqa tuman','Другой район','Other district')})[k];
 const regIn=h('input',{type:'file',id:'hcRegFile',accept:'.csv,.xlsx,.xls,.ods',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{const B=await readBook(f);MEM.reg=regParse(B.sheets[B.order[0]]);MEM.regFile=f.name;MEM.regSynthetic=false;MEM.regDec={};health()}catch(err){console.warn(err);alertBox.textContent=t('Faylni o‘qib bo‘lmadi.','Не удалось прочитать файл.','The file could not be read.')}}});
 const alertBox=h('p',{class:'om-pk-status',role:'status'});
 const bSec=h('section',{class:'om-panel'},h('h2',null,t('B. Tekshirilishi kerak bo‘lgan yozuvlar','B. Записи, требующие проверки','B. Records requiring verification')),
  h('p',{class:'om-fine'},t('Hamkor yoki tuman reestrini (CSV yoki Excel) yuklang: nomi, turi, tuman, manzil, kenglik, uzunlik, ID ustunlari. Fayl faqat shu brauzer oynasida o‘qiladi va hech qayerga yuborilmaydi. Barqaror ID (masalan, OSM n123) bo‘lsa, birinchi u bo‘yicha moslanadi.','Загрузите реестр партнёра или района (CSV или Excel): столбцы название, вид, район, адрес, широта, долгота, ID. Файл читается только в этой вкладке и никуда не отправляется. Если есть постоянный ID (например, OSM n123), сопоставление идёт сначала по нему.','Load a partner or district registry (CSV or Excel) with name, type, district, address, latitude, longitude and ID columns. The file is read in this browser tab only and is never sent anywhere. A stable ID (such as OSM n123) is matched first.')),
  h('div',{class:'om-pk-actions'},h('label',{class:'om-btn',for:'hcRegFile'},t('Reestrni yuklash','Загрузить реестр','Load a registry')),regIn,
   h('button',{type:'button',class:'om-btn',onclick:()=>{MEM.reg=regParse(regSynthetic(code,all));MEM.regFile='synthetic-test.csv';MEM.regSynthetic=true;MEM.regDec={};health()}},t('Sintetik sinov jadvali','Синтетическая тестовая таблица','Synthetic test sheet')),
   h('button',{type:'button',class:'om-linkbtn',onclick:()=>{const rows=regSynthetic(code,all);const esc=x=>{const s=String(x??'');return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};save('synthetic-test-registry.csv',new Blob(['﻿'+rows.map(r=>r.map(esc).join(',')).join('\n')],{type:'text/csv'}))}},t('namunani yuklab olish','скачать образец','download the sample')),
   MEM.reg?h('button',{type:'button',class:'om-linkbtn',onclick:()=>{MEM.reg=null;MEM.regFile='';MEM.regDec={};health()}},t('Reestrni olib tashlash','Убрать реестр','Remove registry')):null),alertBox,
  MEM.regSynthetic?h('p',{class:'om-note'},t('SINTETIK SINOV MA’LUMOTI — haqiqiy reestr emas. Faqat moslash qoidalarini ko‘rsatish uchun.','СИНТЕТИЧЕСКИЕ ТЕСТОВЫЕ ДАННЫЕ — не реальный реестр. Только для демонстрации правил сопоставления.','SYNTHETIC TEST DATA — not a real registry. For showing the matching rules only.')):null,
  M_?h('div',{class:'om-scroll'},h('table',{class:'om-table om-hc-b'},h('thead',null,h('tr',null,[t('Reestr yozuvi','Запись реестра','Registry record'),t('Holat','Статус','Status'),t('Xaritadagi yozuv','Запись на карте','Mapped record'),t('Usul','Метод','Method'),t('Ko‘rib chiquvchi','Рецензент','Reviewer')].map(x=>h('th',{scope:'col'},x)))),
   h('tbody',null,M_.map(m=>{const dec=MEM.regDec[m.x.id];return h('tr',{class:'om-hc-st-'+m.st},h('td',null,h('strong',null,m.x.name||'—'),h('small',null,'ID '+m.x.id+(m.x.lat==null?' · '+t('koordinatasiz — xaritaga qo‘yilmaydi','без координат — на карту не ставится','no coordinates — not pinned'):''))),
    h('td',null,ST(m.st)+(dec?' · '+(dec==='same'?t('tasdiqlandi','подтверждено','confirmed'):t('alohida','отдельно','kept separate')):'')),
    h('td',null,m.p?[m.p.name||m.p.key,h('small',null,m.p.key+(m.d!=null?' · '+Math.round(1000*m.d)+' m':''))]:'—'),h('td',null,m.how||'—'),
    h('td',null,m.st==='possible'?h('div',{class:'om-pk-act'},h('button',{type:'button',class:'om-btn om-btn-sm','aria-pressed':String(dec==='same'),onclick:()=>{MEM.regDec[m.x.id]='same';health()}},t('Bir xil','То же','Same facility')),h('button',{type:'button',class:'om-btn om-btn-sm','aria-pressed':String(dec==='sep'),onclick:()=>{MEM.regDec[m.x.id]='sep';health()}},t('Alohida','Отдельно','Separate'))):''))})))):null);
 // verification queue
 const queue=[];
 if(M_){const matched=new Set();
  for(const m of M_){const dec=MEM.regDec[m.x.id];if(m.p&&(m.st==='exact'||dec==='same'))matched.add(m.p.key);
   if(m.st==='exact'||dec==='same')continue;
   const hasXY=m.x.lat!=null;let kind,why;
   if(m.st==='possible'&&dec!=='sep'){kind=hasXY?'field':'desk';why=['possible',t('Ehtimoliy mos: bir xil muassasa ekanini tasdiqlang.','Возможное совпадение: подтвердите, что это одно учреждение.','Possible match: confirm whether it is the same facility.')]}
   else if(m.st==='other'){kind='desk';why=['other',t('Boshqa tumanga tegishli ko‘rinadi: tumanini aniqlang.','Похоже, относится к другому району: уточните район.','Appears to belong to another district: confirm the district.')]}
   else if(!hasXY){kind='desk';why=['noxy',t('Koordinata yo‘q: manzil yoki joylashuvni so‘rang. Xaritaga taxminiy nuqta qo‘yilmaydi.','Нет координат: запросите адрес или место. Приблизительная точка на карту не ставится.','No coordinates: ask for the address or location. No estimated pin is placed.')]}
   else{kind='field';why=['none',t('Xaritada bu joyda topilmadi: joyida tasdiqlang.','На карте в этом месте не найдено: подтвердите на месте.','Not found on the map at this location: confirm on site.')]}
   queue.push({id:m.x.id,name:m.x.name,mid:'',kind,rs:[why],src:'reg',st:m.st,x:m.x})}
  for(const p of prim)if(!matched.has(p.key)){const rs=hReasons(p,lang,byKey);rs.push(['status',t('Reestrda yo‘q: holati noma’lum (yopilgan, xususiy yoki boshqa nom bilan bo‘lishi mumkin).','Нет в реестре: статус неизвестен (может быть закрыто, частное или под другим названием).','Not in the registry: status unknown (may be closed, private or listed under another name).')]);
   queue.push({id:p.key,name:p.name,mid:p.mid,kind:rs.some(r=>r[0]==='dup'||r[0]==='out')?'field':'desk',rs,src:'map',p})}}
 else for(const p of prim){const rs=hReasons(p,lang,byKey);if(rs.length)queue.push({id:p.key,name:p.name,mid:p.mid,kind:rs.some(r=>r[0]==='dup'||r[0]==='out')?'field':'desk',rs,src:'map',p})}
 if(sparse)for(const q of queue)q.kind='desk';  // few points: reconcile the registry first, no field visits
 const nField=queue.filter(q=>q.kind==='field').length,nDesk=queue.length-nField;
 const spec=L=>healthSpec(code,queue,sparse,cov,prim.length,pid,L,byKey);
 const qSec=h('section',{class:'om-panel'},h('div',{class:'om-sl-head'},h('h2',null,t('Tekshiruv navbati','Очередь проверки','Verification queue'),h('small',{class:'om-pk-geo'},' · '+place)),
   h('div',{class:'om-sl-actions'},h('button',{type:'button',class:'om-btn om-btn-primary',onclick:()=>openPack(spec,health)},t('Dala tashrifi to‘plamini tayyorlash','Подготовить пакет для выезда','Prepare field-visit pack')))),
  sparse?h('div',{class:'om-note'},h('p',null,h('strong',null,t('Xaritada nuqtalar juda kam.','На карте очень мало точек.','Very few points are mapped.')),' ',t('Bu tumanda dala tashriflari rejalashtirilmaydi: avval tuman reestrini so‘rab, xaritadagi yozuvlar bilan solishtirish kerak. To‘plam tuman uchun savollar ro‘yxatini beradi.','Выезды в этом районе не планируются: сначала нужно запросить реестр района и сверить с картой. Пакет содержит вопросы для района.','No field visits are planned for this district: first request the district registry and reconcile it with the map. The pack gives the questions for the district.'))):null,
  h('p',null,t(`${nField} ta dala tashrifi va ${nDesk} ta joyiga bormasdan tekshiruv.`,`Выездов: ${nField}; проверок без выезда: ${nDesk}.`,`${nField} field stop(s) and ${nDesk} desk check(s).`)),
  queue.length?h('div',{class:'om-scroll'},h('table',{class:'om-table om-pk-table'},h('thead',null,h('tr',null,['#',t('Yozuv','Запись','Record'),t('Tur','Вид','Kind'),t('Sabab','Причина','Reason'),t('Dala natijasi','Полевой итог','Field result')].map(x=>h('th',{scope:'col'},x)))),
   h('tbody',null,queue.map((q,k)=>h('tr',null,h('td',null,String(k+1)),h('td',null,h('strong',null,q.name||h('em',null,t('nomsiz','без названия','unnamed'))),h('small',null,q.id+(q.mid?' · '+mName(q.mid):''))),h('td',null,kindLabel(q.kind,lang)),h('td',null,q.rs.map(r=>h('p',{class:'om-pk-r'},r[1]))),h('td',null,obsText(pid,q.id)||'—'))))))
  :h('p',{class:'om-sl-empty'},t('Dalil bilan asoslangan tekshiruv sababi topilmadi.','Обоснованных причин для проверки не найдено.','No evidence-based reason to check was found.')),
  h('p',{class:'om-fine'},t('Barcha yozuvlarda manzil yo‘q; manzillarni tumandan so‘rash savollar ro‘yxatiga kiritilgan.','Ни у одной записи нет адреса; запрос адресов у района включён в вопросы.','Mapped records carry no address in this release; asking the district for addresses is included in the questions.')),
  h('p',null,h('a',{href:'/hamkorlik?lang='+lang+'&sector=health&d='+code+'&n='+nField+'#enquiry'},t('Shu tuman bo‘yicha pilot haqida bog‘lanish','Обсудить пилот по этому району','Discuss a pilot for this district'))));
 app.replaceChildren(hero,covSec,aSec,bSec,qSec,hCaveats());
 hcDraw(all,showAll).catch(err=>console.warn(err));
}
function healthSpec(code,queue,sparse,cov,nPrim,pid,L,byKey){const tt=T(L),place=[regName(dReg(code)),dName(code)];
 const items=queue.map((q,k)=>{const rs=q.src==='map'?hReasons(q.p,L,byKey).concat(q.rs.filter(r=>r[0]==='status').length?[['status',tt('Reestrda yo‘q: holati noma’lum.','Нет в реестре: статус неизвестен.','Not in the registry: status unknown.')]]:[]):q.rs;
  return {no:k+1,id:q.id,place:[...place,q.mid?mName(q.mid):''],facility:(q.name||tt('nomsiz','без названия','unnamed'))+(q.p?' — '+hType(q.p,L)[1]:''),kind:q.kind,reason:rs.map(r=>r[1]).join(' '),
   evidence:q.p?tt('OpenStreetMap ','OpenStreetMap ','OpenStreetMap ')+q.p.key+', 2026-12-01; '+q.p.lat+', '+q.p.lon:tt('Hamkor reestri, qator ','Реестр партнёра, строка ','Partner registry, row ')+q.x.row+(q.x.lat!=null?'; '+q.x.lat+', '+q.x.lon:''),questions:q.p?hQuestions(q.p,rs,L):[tt('Muassasaning aniq manzili va koordinatalari qanday?','Каков точный адрес и координаты учреждения?','What are the facility’s exact address and coordinates?'),tt('U qaysi turga kiradi va hozir ishlayaptimi?','К какому виду оно относится и работает ли сейчас?','What kind of facility is it, and is it operating now?')]}});
 const desk=[tt('Tumandagi barcha oilaviy poliklinikalar, filiallar, oilaviy shifokor punktlari va QVPlar ro‘yxatini ID, manzil va turi bilan so‘rang.','Запросите у района список всех семейных поликлиник, филиалов, пунктов семейного врача и СВП с ID, адресом и видом.','Ask the district for the list of all family polyclinics, branches, family doctor points and QVPs, with ID, address and kind.'),
  tt(`Rasmiy son (${cov[2]??'—'}, ${cov[3]||'—'}) qaysi muassasalarni o‘z ichiga oladi: filiallar va ixtisoslashgan poliklinikalar kiradimi?`,`Какие учреждения входят в официальное число (${cov[2]??'—'}, ${cov[3]||'—'}): учтены ли филиалы и специализированные поликлиники?`,`What does the official count (${cov[2]??'—'}, ${cov[3]||'—'}) include: are branches and specialist polyclinics counted?`),
  tt('Qaysi muassasalar yopilgan, ko‘chgan yoki birlashtirilgan?','Какие учреждения закрыты, переехали или объединены?','Which facilities have closed, moved or merged?')];
 return {sector:'health',sectorLabel:tt('Birlamchi tibbiyot','Первичная медпомощь','Primary healthcare'),packId:pid,title:sparse?tt('Reestrni solishtirish uchun qisqacha ma’lumot','Справка для сверки реестра','Registry reconciliation brief'):tt('Dala tashrifi varaqasi: birlamchi tibbiyot muassasalari','Лист выезда: учреждения первичной помощи','Field-visit brief: primary healthcare facilities'),
  territory:place.join(', '),prepared:today(),release:HC.release,boundary:tt('2025-yilgi birlashtirishdan oldingi mahalla chegaralari','Границы махаллей до укрупнения 2025 г.','Mahalla boundaries before the 2025 consolidation'),
  objective:sparse?tt('Xaritada nuqtalar kam: tuman reestrini olib, xarita bilan solishtirish. Dala tashrifi rejalashtirilmagan.','На карте мало точек: получить реестр района и сверить с картой. Выезды не запланированы.','Few points are mapped: obtain the district registry and reconcile it with the map. No field visits are planned.'):tt('Birlamchi tibbiyot yozuvlarining joylashuvi, nomi va turini tekshirish.','Проверить место, название и вид записей первичной помощи.','Verify the location, name and kind of primary-care records.'),
  criteria:[[tt('Qamrab olingan turlar','Охваченные виды','Kinds covered'),'oilaviy poliklinika, filial, oilaviy shifokor punkti, QVP; '+tt('turi ko‘rsatilmagan klinikalar','клиники без указания вида','clinics of unstated kind')],[tt('Xaritada (2026-12-07)','На карте (07.12.2026)','Mapped (2026-12-07)'),cov[0]??'—'],[tt('Rasmiy (SIAT 1362)','Официально (SIAT 1362)','Official (SIAT 1362)'),(cov[2]??'—')+' ('+(cov[3]||'—')+')'],[tt('Joyi ma’lum yozuvlar','Записей с местом','Records with a location'),nPrim],[tt('Reestr','Реестр','Registry'),MEM.reg?(MEM.regSynthetic?tt('sintetik sinov','синтетический тест','synthetic test'):tt('yuklangan (tarkibi kiritilmagan)','загружен (содержимое не включено)','loaded (contents not included)')):tt('yo‘q','нет','none')]],
  items,desk,noVisits:sparse?tt('Xaritada nuqtalar kam: avval tuman reestrini solishtiring. O‘ylab topilgan tashriflar qo‘shilmagan.','На карте мало точек: сначала сверьте реестр района. Придуманные выезды не добавлены.','Few points are mapped: reconcile the district registry first. No invented visits are added.'):null,
  notes:[tt('Xaritada nuqta yo‘qligi muassasa yo‘qligini bildirmaydi.','Отсутствие точки на карте не означает отсутствия учреждения.','No pin on the map does not mean no facility.'),tt('Dala natijalari alohida kuzatuv sifatida saqlanadi; ochiq ma’lumotlar o‘zgartirilmaydi.','Полевые итоги хранятся как отдельные наблюдения; открытые данные не меняются.','Field results are kept as separate observations; the public data are never overwritten.'),tt('“Yopilgan” degan xabar rasmiy tasdiq talab qiladi.','Сообщение о закрытии требует официального подтверждения.','A report of closure requires confirmation.')]}}
async function hcDraw(all,showAll){const el=document.getElementById('hcMap');if(!el)return;await leaflet();if(hcMap)hcMap.remove();hcMarks={};
 hcMap=L.map(el,{scrollWheelZoom:false});L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(hcMap);
 const pts=[];for(const p of all){const prim=PRIMARY.has(p.group);if(!prim&&!showAll)continue;const col=p.group==='family'?'#A3213D':prim?'#D97706':'#8A9A93';
  hcMarks[p.key]=L.circleMarker([p.lat,p.lon],{radius:prim?7:5,color:'#fff',weight:2,fillColor:col,fillOpacity:.9}).bindTooltip((p.name||'—')+' · '+hType(p,lang)[1]).addTo(hcMap);pts.push([p.lat,p.lon])}
 const b=HC.bbox[Q.get('d')];if(pts.length)hcMap.fitBounds(pts,{padding:[30,30],maxZoom:14});else if(b)hcMap.fitBounds([[b[1],b[0]],[b[3],b[2]]]);else hcMap.setView([41.3,64.5],6);
 if(MEM.sel)hlMark(MEM.sel)}
function hlMark(k){for(const [kk,m] of Object.entries(hcMarks)){m._r0=m._r0||m.options.radius;m.setStyle({weight:kk===k?4:2,color:kk===k?'#1C2526':'#fff',radius:kk===k?12:m._r0});if(kk===k)m.bringToFront()}const m=hcMarks[k];if(m&&hcMap){hcMap.panTo(m.getLatLng());m.openTooltip()}}
function hCaveats(){return h('section',{class:'om-panel'},h('h2',null,t('Cheklovlar','Ограничения','Limitations')),h('ul',{class:'om-limits'},
 h('li',null,t('Manba: OpenStreetMap ishtirokchilari (ODbL), 2026-12-01 holati. Manzil va tekshirilgan sana deyarli hech bir yozuvda yo‘q — “noma’lum” deb ko‘rsatilgan.','Источник: участники OpenStreetMap (ODbL), выгрузка 01.12.2026. Адреса и даты проверки почти нигде нет — показано «неизвестно».','Source: OpenStreetMap contributors (ODbL), extract of 2026-12-01. Almost no record has an address or verification date; these show as “unknown”.')),
 h('li',null,t('Tuman qamrovi soni boshqa (2026-12-07) holatdan va boshqa teglar to‘plamidan hisoblangan, shuning uchun sahifadagi ro‘yxatdan biroz farq qilishi mumkin.','Число охвата рассчитано по другой выгрузке (07.12.2026) и набору тегов, поэтому может немного отличаться от списка на странице.','The coverage count comes from a different extract (2026-12-07) and tag set, so it can differ slightly from the list on this page.')),
 h('li',null,t('Muassasa turi nomidan aniqlanadi (oilaviy poliklinika, filial, oilaviy shifokor punkti, QVP); nomi bo‘lmasa “turi ko‘rsatilmagan” deb qoladi.','Вид определяется по названию (семейная поликлиника, филиал, пункт семейного врача, СВП); без названия остаётся «вид не указан».','The kind is read from the name (family polyclinic, branch, family doctor point, QVP); without a name it stays “kind not stated”.')),
 h('li',null,t('Bu vosita hech qanday davlat idorasi yoki xalqaro tashkilot tomonidan tasdiqlanmagan.','Инструмент не утверждён ни государственными органами, ни международными организациями.','This tool is not endorsed or approved by any government body or international organisation.'))))}

return {offer,health,school,reviewed,openPack,_test:{nkey,regMatch,regParse,regSynthetic,packImport,briefHtml,hcRows,healthSpec,schoolSpec}};
};
})();
