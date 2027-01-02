// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
// Programme tools: shortlist for field visits (/saralash) and Map my project (/loyiham).
// Loaded only on those two pages by insight.js, so the script every other page downloads stays small.
// insight.js passes its helpers in `env` on each render (language and data can change between renders);
// state that must survive re-renders lives at module level below.
(function(){
const Q0=new URLSearchParams(location.search);
let SL=null,slMap=null;
let PJ_SL=null,PJ_SHAPES=null,pjMap=null;
let PJ_IDX=null;
const SL_STATE={dd:(Q0.get('dd')||'').split(',').filter(Boolean),r:(Q0.get('r')||'').split(',').filter(Boolean),d:Q0.get('d')==='2'?2:1,n:Math.min(50,Math.max(1,+Q0.get('n')||10)),o:Q0.get('o')==='count'?'count':'share',min:Math.max(0,+(Q0.get('min')??50)||0),rel:Q0.get('rel')||''};
const PJ={dists:[],visitN:10,visitBy:'share',drop:new Set(),fb:null,mins:{before:'',with:''},t0:0,showAll:false,gapN:25,file:null,head:[],raw:[],map:{},rows:[],regions:[],thr:50,demo:false};

window.OMTools=function(env){
const {h,t,pick,num,loc,lang,M,NAMES,BYID,Q,chrome,setUrl,get,dName,dReg}=env;
// ================= shortlist for field visits (/saralash) =================
// Programme teams pick regions, a walking distance and a visit budget; the page ranks assessable mahallas two
// ways (lowest share of children within reach; most children beyond it), shows where the two lists agree,
// and lists the places that could not be assessed. Settings live in the URL so a shortlist can be reproduced.
// ---- territory: regions plus, optionally, districts/cities within them (district hokims, implementing partners,
// organisations with a geographically limited mandate). Shared by the shortlist and the coverage report.
function inTerritory(code,regs,dists){const d=M.districts[code];if(!d||!regs.includes(d[1]))return false;const own=dists.filter(c=>M.districts[c]&&M.districts[c][1]===d[1]);return !own.length||own.includes(code)}
function territoryLabel(regs,dists,en){return regs.map(k=>{const own=dists.filter(c=>M.districts[c]&&M.districts[c][1]===k);const name=en?M.regions[k]:M.regions[k];
 return name+(own.length?': '+own.map(c=>dName(c)).join(', '):en?' (all districts)':' ('+t('barcha tumanlar','все районы','all districts')+')')}).join(' · ')}
function districtPicker(regs,dists,onChange){if(!regs.length)return null;
 const groups=regs.map(k=>{const codes=Object.keys(M.districts).filter(c=>M.districts[c][1]===k).sort((a,b)=>dName(a).localeCompare(dName(b),loc()));
  return h('div',{class:'om-dpick-g'},h('span',{class:'om-dpick-r'},M.regions[k]),h('div',{class:'om-chips'},codes.map(c=>h('label',{class:'om-chip om-chip-sm'+(dists.includes(c)?' is-on':'')},h('input',{type:'checkbox',checked:dists.includes(c),onchange:e=>onChange(e.target.checked?[...dists,c]:dists.filter(x=>x!==c))}),dName(c)))))});
 return h('details',{class:'om-dpick',open:dists.length>0},h('summary',null,t('Tuman yoki shaharni tanlang (ixtiyoriy)','Выбрать район или город (необязательно)','Choose districts or cities (optional)'),' · ',h('strong',null,dists.length?t(`${dists.length} ta tanlandi`,`выбрано: ${dists.length}`,`${dists.length} selected`):t('barcha tumanlar','все районы','all districts'))),
  h('p',{class:'om-fine'},t('Hech biri tanlanmasa, hududdagi barcha tumanlar hisobga olinadi.','Если ничего не выбрано, берутся все районы региона.','If none is selected, every district of the region is included.')),...groups,
  dists.length?h('button',{type:'button',class:'om-btn om-btn-sm',onclick:()=>onChange([])},t('Tanlovni tozalash','Сбросить выбор','Clear selection')):null)}
const territoryHead=(regs,dists)=>h('p',{class:'om-territory'},h('span',null,t('Hudud: ','Территория: ','Territory: ')),territoryLabel(regs,dists));
function slCompute(){
 const S=SL_STATE,regs=new Set(S.r),c=SL.cols,ix=k=>c.indexOf(k);
 const I={id:ix('id'),name:ix('name'),dist:ix('district'),lat:ix('lat'),lon:ix('lon'),kids:ix('children_7_13'),w1:ix('within_1km_pct'),w2:ix('within_2km_pct'),route:ix('mean_route_m'),st:ix('status'),inside:ix('schools_inside'),routed:ix('routed_pct'),counted:ix('counted_pct')};
 const inScope=SL.rows.filter(r=>inTerritory(r[I.dist],S.r,S.dd));
 const share=r=>r[S.d===2?I.w2:I.w1];
 const rows=inScope.map(r=>{const sh=share(r),kids=r[I.kids];return {id:String(r[I.id]),name:r[I.name],dist:r[I.dist],lat:r[I.lat],lon:r[I.lon],kids,share:sh,route:r[I.route],st:r[I.st],inside:r[I.inside],routed:I.routed<0?null:r[I.routed],counted:I.counted<0?100:r[I.counted],
  beyond:sh==null||kids==null?null:Math.round(kids*(100-sh)/100)}});
 const notAssessed=rows.filter(r=>r.st!==2||r.share==null||r.kids==null),small=rows.filter(r=>!notAssessed.includes(r)&&r.kids<S.min);
 const pool=rows.filter(r=>!notAssessed.includes(r)&&!small.includes(r));
 // Ties: the lower mahalla ID first, so the order never depends on the browser's sort.
 const byShare=pool.slice().sort((a,b)=>a.share-b.share||b.beyond-a.beyond||a.id-b.id),byCount=pool.slice().sort((a,b)=>b.beyond-a.beyond||a.share-b.share||a.id-b.id);
 const rankShare=new Map(byShare.map((r,k)=>[r.id,k+1]));
 const A=byShare.slice(0,S.n),B=byCount.slice(0,S.n),inA=new Set(A.map(r=>r.id)),inB=new Set(B.map(r=>r.id));
 return {rows,pool,notAssessed,small,A,B,inA,inB,rankShare,order:S.o==='share'?byShare:byCount,both:A.filter(r=>inB.has(r.id)).length};
}
// Why a candidate is on the list, then what the evidence says (window.OMEv: same wording as the profile and pack).
function slReason(r,R){
 const S=SL_STATE,pct=Math.max(1,Math.round(100*R.rankShare.get(r.id)/R.pool.length)),E=slEvidence(r);
 const parts=[t(`${S.d} km piyoda masofada bolalarning ${OMEv.share(r.share,num)}i`,`${OMEv.share(r.share,num)} детей в пределах ${S.d} км пешком`,`${OMEv.share(r.share,num)} of children within a ${S.d} km walk`)+' '+t(`(tanlanganlar orasida eng past ${pct}%)`,`(нижние ${pct}% выбранных)`,`(lowest ${pct}% of the selection)`),
  t(`~${num(r.beyond,0)} bola ${S.d} km dan uzoqda`,`~${num(r.beyond,0)} детей дальше ${S.d} км`,`~${num(r.beyond,0)} children beyond ${S.d} km`)];
 if(E.why)parts.push(E.why+(E.next?' '+E.next:''));
 return parts.join(' · ');
}
function slEvidence(r){return OMEv.school(t,num,{share:r.share,km:SL_STATE.d,inside:r.inside,status:r.st,routed:r.routed,counted:r.counted})}
const SL_ST=()=>({0:t('baho yo‘q','нет оценки','no estimate'),1:t('yo‘l bolalarning 80 foizidan kamrog‘i uchun topilgan','маршрут найден менее чем для 80% детей','routes for under 80% of children'),3:t('bolalarning 80 foizidan kamrog‘i hisobga olingan: chegaralar ustma-ust','учтено менее 80% детей: границы накладываются','under 80% of children counted: boundaries overlap')});
function slCsv(R){
 const S=SL_STATE,list=S.o==='share'?R.A:R.B,other=S.o==='share'?R.inB:R.inA;
 const esc=x=>{const s=x==null?'':String(x);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
 const head=[['# Ochiq Mahalla shortlist'],['# Territory',territoryLabel(S.r,S.dd,true)],['# Walking distance km',S.d],['# Visits',S.n],['# Priority',S.o==='share'?'lowest share within reach':'most children beyond reach'],['# Minimum children aged 7-13',S.min],
  ['# Data release',SL.release_id||SL.release],['# Boundaries',SL.boundary+' (mahalla list before the 2025 mergers)'],['# Reconciliation',`${R.rows.length} in territory = ${R.pool.length} ranked + ${R.notAssessed.length} not assessed + ${R.small.length} below the child minimum`],['# Children 7-13',SL.sources.children],['# Access',SL.sources.access],['# Link',location.href],
  ['# Screening for field visits only: it does not establish need for funding.'],['# Ties: lower mahalla ID first. Rows follow the reviewed order; model_rank is the unreviewed position.'],[]];
 const cols=['rank','mahalla_id','mahalla','district','region','children_7_13_est','share_within_km_pct','share_display','children_beyond_est','mean_route_m','schools_inside','routed_pct','children_counted_pct','school_location','boundary_vintage','current_match','also_on_other_list','reason','next_check','field_status','model_rank','review'];
 const loc=OMEv.SCHOOL_LOC(t),idf=r=>OMEv.identity(t,OMEv.identityFor(window.OMMergers,r.id,dReg(r.dist)));
 const body=list.map((r,k)=>{const E=slEvidence(r),idn=idf(r);return [k+1,r.id,r.name,dName(r.dist),M.regions[dReg(r.dist)],r.kids,r.share,OMEv.share(r.share,num),r.beyond,r.route,r.inside,r.routed,r.counted,loc,idn.vintage,idn.status+' — '+idn.verify,other.has(r.id)?'yes':'no',slReason(r,R),E.next||'','unverified',r.mrank||k+1,r.act==='repl'?'replaces '+r.forId+': '+r.why:r.why||'']});
 const na=R.notAssessed.map(r=>['',r.id,r.name,dName(r.dist),M.regions[dReg(r.dist)],r.kids,'','','','','',r.routed,r.counted,'','','','','not assessed: '+SL_ST()[r.st]||'no estimate']);
 const sm=R.small.map(r=>['',r.id,r.name,dName(r.dist),M.regions[dReg(r.dist)],r.kids,r.share,OMEv.share(r.share,num),'','','','','','','','','',`below the minimum of ${S.min} children`]);
 const text=[...head,cols,...body,[],['# Not assessed'],...na,[],['# Below the child minimum'],...sm].map(r=>r.map(esc).join(',')).join('\n');
 const a=h('a',{href:URL.createObjectURL(new Blob(['﻿'+text],{type:'text/csv'})),download:'ochiq-mahalla-shortlist.csv'});document.body.append(a);a.click();a.remove();
}
async function slDrawMap(R){
 const el=document.getElementById('slMap');if(!el)return;
 if(!window.L){await new Promise((ok,err)=>{const c=h('link',{rel:'stylesheet',href:'/ochiq-mahalla/assets/leaflet/leaflet.css'});document.head.append(c);const s=h('script',{src:'/ochiq-mahalla/assets/leaflet/leaflet.js',onload:ok,onerror:err});document.head.append(s)})}
 if(slMap)slMap.remove();
 slMap=L.map(el,{scrollWheelZoom:false});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(slMap);
 const S=SL_STATE,pts=[];const seen=new Set();
 for(const [list,mine] of [[S.o==='share'?R.A:R.B,true],[S.o==='share'?R.B:R.A,false]])for(const r of list){if(seen.has(r.id)||r.lat==null)continue;seen.add(r.id);
  const both=R.inA.has(r.id)&&R.inB.has(r.id),col=both?'#0F5A4A':mine?'#D97706':'#8A9A93';
  L.circleMarker([r.lat,r.lon],{radius:both||mine?8:6,color:'#fff',weight:2,fillColor:col,fillOpacity:mine||both?.95:.7}).bindTooltip(r.name+' · '+dName(r.dist)).on('click',()=>{location.href='/ochiq-mahalla/mahalla/'+r.id+'?lang='+lang+'#tab=schools'}).addTo(slMap);pts.push([r.lat,r.lon])}
 if(pts.length)slMap.fitBounds(pts,{padding:[30,30],maxZoom:11});else slMap.setView([41.3,64.5],6);
}
function renderShortlist(){
 const app=document.getElementById('app');chrome();document.title=t('Dala tekshiruvi uchun mahallalarni saralash','Отбор махаллей для выезда','Shortlist for field visits')+' · Ochiq Mahalla';
 if(!SL){app.replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi.','Не удалось загрузить данные.','The data could not be loaded.')));return}
 const S=SL_STATE;S.dd=S.dd.filter(c=>M.districts[c]&&S.r.includes(M.districts[c][1]));const relNow=SL.release_id||SL.release,relOld=S.rel&&S.rel!==relNow?S.rel:'';setUrl({dd:S.dd.join(',')||null,r:S.r.join(',')||null,d:S.d,n:S.n,o:S.o,min:S.min,rel:relNow});
 const upd=f=>e=>{f(e);renderShortlist()};
 const regKeys=Object.keys(M.regions).sort((a,b)=>M.regions[a].localeCompare(M.regions[b],loc()));
 const chip=k=>h('label',{class:'om-chip'+(S.r.includes(k)?' is-on':'')},h('input',{type:'checkbox',checked:S.r.includes(k),onchange:upd(e=>{S.r=e.target.checked?[...S.r,k]:S.r.filter(x=>x!==k)})}),M.regions[k]);
 const seg=(label,key,opts)=>h('div',{class:'om-sl-field'},h('span',{class:'om-sl-label'},label),h('div',{class:'om-seg',role:'group','aria-label':label},opts.map(([v,l])=>h('button',{type:'button','aria-pressed':String(S[key]===v),onclick:()=>{S[key]=v;renderShortlist()}},l))));
 const numIn=(label,key,min,max,note)=>h('label',{class:'om-sl-field'},h('span',{class:'om-sl-label'},label),h('input',{type:'number',min:String(min),max:String(max),value:String(S[key]),onchange:upd(e=>{S[key]=Math.min(max,Math.max(min,Math.round(+e.target.value||min)))})}),note?h('small',null,note):null);
 const form=h('section',{class:'om-panel om-sl-form'},
  h('div',{class:'om-sl-field om-sl-regions'},h('span',{class:'om-sl-label'},t('1. Hududlarni tanlang','1. Выберите регионы','1. Choose regions')),h('div',{class:'om-chips'},regKeys.map(chip)),districtPicker(S.r,S.dd,v=>{S.dd=v;renderShortlist()})),
  h('div',{class:'om-sl-row'},
   seg(t('2. Piyoda masofa','2. Пешее расстояние','2. Walking distance'),'d',[[1,'1 km'],[2,'2 km']]),
   numIn(t('3. Tashriflar soni','3. Число выездов','3. Number of visits'),'n',1,50),
   seg(t('4. Ustuvorlik','4. Приоритет','4. Priority'),'o',[['share',t('Ulushi eng past','Наименьшая доля','Lowest share')],['count',t('Bolalari eng ko‘p','Больше всего детей','Most children')]]),
   numIn(t('Bolalar soni kamida (7–13 yosh)','Минимум детей (7–13)','Minimum children (7–13)'),'min',0,2000,t('Juda kichik mahallalar hisobga olinmaydi','Исключает очень маленькие махалли','Leaves out very small mahallas'))));
 const hero=h('section',{class:'om-hero'},h('p',{class:'om-kicker'},t('Dasturlar uchun vosita','Инструмент для программ','Tool for programme teams')),
  h('h1',null,t('Maktab uzoqligi: dala tekshiruvi uchun mahallalarni saralash','Доступ к школам: отбор махаллей для полевой оценки','School access: shortlist mahallas for a field assessment')),
  h('p',{class:'om-lead'},t('Hududlar va tashriflar sonini tanlang. Sayt maktabga piyoda masofa bo‘yicha nomzod mahallalarni ikki mezon asosida saralaydi, har biri nega tanlanganini ko‘rsatadi va baholab bo‘lmaydigan joylarni alohida qayd etadi.','Выберите регионы и число выездов. Сайт ранжирует махалли-кандидаты по пешей доступности школ по двум критериям, объясняет причину отбора каждой и отдельно отмечает места, которые нельзя оценить.','Choose regions and the number of visits. The site ranks candidate mahallas on walking access to school by two criteria, explains why each one qualified, and lists separately the places that cannot be assessed.')));
 if(!S.r.length){app.replaceChildren(hero,form,h('p',{class:'om-sl-empty'},t('Boshlash uchun kamida bitta hududni tanlang.','Чтобы начать, выберите хотя бы один регион.','Choose at least one region to start.')),slCaveats());return}
 const R=slCompute(),P=env.P&&env.P.school({R,S,SL,rerender:renderShortlist});
 // Reviewer decisions (pilot.js) give the order shown in the table, map, CSV and field-visit pack.
 if(P){R[S.o==='share'?'A':'B']=P.rows;R[S.o==='share'?'inA':'inB']=new Set(P.rows.map(r=>r.id))}
 const primary=S.o==='share'?R.A:R.B,alt=S.o==='share'?R.B:R.A,altSet=S.o==='share'?R.inB:R.inA;
 const objName=o=>o==='share'?t(`${S.d} km masofadagi bolalar ulushi eng past`,`наименьшая доля детей в пределах ${S.d} км`,`lowest share of children within ${S.d} km`):t(`${S.d} km dan uzoqda yashaydigan bolalar eng ko‘p`,`больше всего детей дальше ${S.d} км`,`most children beyond ${S.d} km`);
 const table=(list,mark)=>h('div',{class:'om-scroll'},h('table',{class:'om-table om-sl-table'},
  h('thead',null,h('tr',null,['#',t('Mahalla','Махалля','Mahalla'),t(`${S.d} km masofada`,`в пределах ${S.d} км`,`Within ${S.d} km`),t('7–13 yoshli bolalar (taxminan)','Дети 7–13 (оц.)','Children 7–13 (est.)'),t(`${S.d} km dan uzoqda (taxminan)`,`Дальше ${S.d} км (оц.)`,`Beyond ${S.d} km (est.)`),t('Mahalla ichidagi maktablar','Школ внутри','Schools inside'),t('Nega tanlandi','Почему отобрана','Why selected')].map(x=>h('th',{scope:'col'},x)))),
  h('tbody',null,list.map((r,k)=>h('tr',{class:mark&&mark.has(r.id)?'is-both':''},h('td',null,String(k+1),r.mrank&&r.mrank!==k+1?h('small',null,t('model: ','модель: ','model: ')+r.mrank):null),
   h('td',null,h('a',{href:'/ochiq-mahalla/mahalla/'+r.id+'?'+new URLSearchParams({lang,from:location.pathname+location.search})+'#tab=schools'},r.name),h('small',null,dName(r.dist)+' · '+M.regions[dReg(r.dist)]+' · ID '+r.id),(x=>x.s!=='not_named'?h('small',{class:'om-sl-idn'},'⚑ '+OMEv.identity(t,x).status):null)(OMEv.identityFor(window.OMMergers,r.id,dReg(r.dist))),mark&&mark.has(r.id)?h('span',{class:'om-sl-both'},t('ikkala ro‘yxatda','в обоих списках','on both lists')):null),
   h('td',null,OMEv.share(r.share,num)),h('td',null,num(r.kids,0)),h('td',null,h('strong',null,num(r.beyond,0))),h('td',null,r.inside==null?'—':String(r.inside)),h('td',{class:'om-sl-why'},slReason(r,R)))))));
 const onlyP=primary.filter(r=>!altSet.has(r.id)).length;
 app.replaceChildren(hero,form,territoryHead(S.r,S.dd),P&&P.header||'',P&&P.short||'',
  relOld?h('p',{class:'om-note',role:'note'},t(`Bu havola boshqa ma’lumotlar versiyasi bilan yaratilgan (${relOld}). Hozirgi versiya: ${relNow}. Natijalar farq qilishi mumkin.`,`Ссылка создана для другого выпуска данных (${relOld}). Текущий выпуск: ${relNow}. Результаты могут отличаться.`,`This link was made with another data release (${relOld}). Current release: ${relNow}. Results may differ.`)):'',
  h('section',{class:'om-stats'},
   h('div',{class:'om-stat'},h('strong',null,num(R.rows.length,0)),h('span',null,t('ta mahalla tanlangan hududlarda','махаллей в выбранных регионах','mahallas in the selected regions'))),
   h('div',{class:'om-stat'},h('strong',null,num(R.pool.length,0)),h('span',null,t('tasi baholandi va saralandi','оценены и ранжированы','assessed and ranked'))),
   h('div',{class:'om-stat'},h('strong',null,num(R.notAssessed.length,0)),h('span',null,t('tasini baholab bo‘lmadi','не удалось оценить','could not be assessed')),h('small',null,[0,1,3].map(k=>[k,R.notAssessed.filter(r=>r.st===k).length]).filter(x=>x[1]).map(([k,n])=>n+': '+SL_ST()[k]).join(' · '))),
   h('div',{class:'om-stat'},h('strong',null,num(R.small.length,0)),h('span',null,t(`bolalar soni ${S.min} tadan kam`,`меньше ${S.min} детей`,`below ${S.min} children`)))),
  h('p',{class:'om-fine om-sl-recon'},t(`${num(R.rows.length,0)} = ${num(R.pool.length,0)} saralangan + ${num(R.notAssessed.length,0)} baholanmagan + ${num(R.small.length,0)} bolalar kam. Ma’lumotlar versiyasi: ${relNow}.`,`${num(R.rows.length,0)} = ${num(R.pool.length,0)} ранжировано + ${num(R.notAssessed.length,0)} без оценки + ${num(R.small.length,0)} мало детей. Выпуск данных: ${relNow}.`,`${num(R.rows.length,0)} = ${num(R.pool.length,0)} ranked + ${num(R.notAssessed.length,0)} not assessed + ${num(R.small.length,0)} below the child minimum. Data release: ${relNow}.`)),
  h('section',{class:'om-panel om-sl-sense'},h('h2',null,t('Mezonni almashtirsak, ro‘yxat o‘zgaradimi?','Изменится ли список при другом критерии?','Would a different priority change the list?')),
   h('p',null,t(`${S.n} ta tashrifdan ${R.both} tasi ikkala mezon bo‘yicha ham tanlanadi (ulush bo‘yicha ham, bolalar soni bo‘yicha ham). ${onlyP} tasi faqat “${objName(S.o)}” mezonida chiqadi.`,`Из ${S.n} выездов ${R.both} совпадают при обоих критериях (по доле и по числу детей). ${onlyP} попадают в список только по критерию «${objName(S.o)}».`,`${R.both} of ${S.n} visits ${R.both===1?'is':'are'} the same under both priorities (share and number of children); ${onlyP} ${onlyP===1?'appears':'appear'} only under “${objName(S.o)}”.`)),
   h('div',{class:'om-sl-meter'},h('i',{style:`width:${100*R.both/Math.max(1,S.n)}%`})),
   h('p',{class:'om-fine'},t('Kichik mahallada ulush eng past bo‘lishi, katta mahallada esa uzoqda yashaydigan bolalar ko‘proq bo‘lishi mumkin. Qaysi mezon muhimroq ekanini hamkorlar bilan kelishib oling.','Маленькая махалля может иметь самую низкую долю, а в большой — больше детей далеко от школы. Согласуйте приоритет с партнёрами.','A small mahalla can have the lowest share while a larger one has more children facing long walks. Agree the priority with counterparts.'))),
  h('section',{class:'om-panel'},h('div',{class:'om-sl-head'},h('h2',null,t(`Saralangan ro‘yxat: ${objName(S.o)}`,`Список: ${objName(S.o)}`,`Shortlist: ${objName(S.o)}`)),
    h('div',{class:'om-sl-actions'},h('button',{type:'button',class:'om-btn om-btn-primary',onclick:()=>slCsv(R)},t('CSV yuklab olish','Скачать CSV','Download CSV')),
     h('button',{type:'button',class:'om-btn',onclick:async e=>{try{await navigator.clipboard.writeText(location.href);e.target.textContent=t('Havola nusxalandi','Ссылка скопирована','Link copied')}catch{}}},t('Havolani nusxalash','Копировать ссылку','Copy link')),P&&P.packBtn||'')),
   h('div',{id:'slMap',class:'om-sl-map',role:'img','aria-label':t('Saralangan mahallalar xaritasi','Карта отобранных махаллей','Map of shortlisted mahallas')}),
   h('p',{class:'om-sl-legend'},h('i',{style:'background:#0F5A4A'}),t('ikkala ro‘yxatda ','в обоих списках ','on both lists '),h('i',{style:'background:#D97706'}),t('faqat shu ro‘yxatda ','только в этом списке ','this list only '),h('i',{style:'background:#8A9A93'}),t('faqat muqobil ro‘yxatda','только в альтернативном','alternative list only')),
   table(primary,altSet)),P&&P.review||'',
  h('details',{class:'om-panel om-sl-alt'},h('summary',null,t(`Muqobil ro‘yxat: ${objName(S.o==='share'?'count':'share')}`,`Альтернативный список: ${objName(S.o==='share'?'count':'share')}`,`Alternative list: ${objName(S.o==='share'?'count':'share')}`)),table(alt,S.o==='share'?R.inA:R.inB)),
  h('details',{class:'om-panel om-sl-alt'},h('summary',null,t(`Baholab bo‘lmagan mahallalar (${R.notAssessed.length})`,`Махалли без оценки (${R.notAssessed.length})`,`Mahallas that could not be assessed (${R.notAssessed.length})`)),
   h('p',{class:'om-fine'},t('Bu ehtiyoj yo‘q degani emas: piyoda yo‘llar yoki bolalarning joylashuvi xaritada yetarlicha aks etmagan. Bu joylarni borib ko‘rish yoki boshqa manbalar bilan baholash kerak.','Это не означает отсутствия потребности: пешеходная сеть или размещение детей недостаточно картированы. Их нужно проверить на месте или оценить по другим источникам.','This does not mean there is no need: the walking network or where children live is not mapped well enough. These places need checking on the ground or another source.')),
   h('ul',{class:'om-sl-na'},R.notAssessed.slice(0,300).map(r=>h('li',null,h('a',{href:'/ochiq-mahalla/mahalla/'+r.id+'?lang='+lang},r.name),' · '+dName(r.dist)+' · ',SL_ST()[r.st]||SL_ST()[0],r.st===3?` (${num(r.counted,0)}%)`:r.st===1&&r.routed!=null?` (${num(r.routed,0)}%)`:'')))),
  slCaveats());
 slDrawMap(R).catch(err=>console.warn(err));
}
function slCaveats(){
 return h('section',{class:'om-panel'},h('h2',null,t('Bu saralash nimani ko‘rsatadi','Что показывает этот отбор','What this shortlist shows')),h('ul',{class:'om-limits'},
  h('li',null,t('Dastlabki saralash: tashrif uchun asos bo‘ladi, mablag‘ ajratish uchun emas. Maktab qurish yoki kengaytirish uchun sig‘im, qabul, bino holati va mahalliy rejalar haqida qo‘shimcha ma’lumot kerak.','Скрининг: обосновывает выезд, но не финансирование. Для строительства или расширения школы нужны данные о вместимости, приёме, состоянии здания и местных планах.','Screening: it justifies a visit, not funding. Building or expanding a school needs information on capacity, enrolment, building condition and local plans.')),
  h('li',null,t('Piyoda yo‘l: Giga bazasidagi 10 438 ta davlat maktabigacha OpenStreetMap yo‘llari bo‘yicha; bolalar joylashuvi — WorldPop 2026, 7–13 yosh.','Пешие маршруты: до 10 438 государственных школ из базы Giga по сети дорог OpenStreetMap; размещение детей — WorldPop 2026, 7–13 лет.','Walking routes: to 10,438 public schools in the Giga database along the OpenStreetMap network; where children live: WorldPop 2026, ages 7–13.')),
  h('li',null,t('0% natija — model bahosi: maktab xaritada bo‘lmasligi yoki yo‘llar to‘liq belgilanmagan bo‘lishi mumkin. Bunday mahallalarni tashrifdan oldin tekshiring.','Результат 0% — модельная оценка: школа может отсутствовать на карте или сеть дорог может быть неполной. Проверьте такие махалли до выезда.','A 0% result is a modelled estimate: a school may be missing from the map or the road network may be incomplete. Check such mahallas before the visit.')),
  h('li',null,t('Bolalar soni: tumandagi 7–13 yoshli bolalarning rasmiy soni (SIAT, 2026) mahallalarga aholi ulushiga qarab taqsimlangan — taxminiy baho.','Число детей: официальное число детей 7–13 лет по району (SIAT, 2026), распределённое по махаллям пропорционально населению, — оценка.','Children: the district’s official count of children aged 7–13 (SIAT, 2026) allocated to mahallas by population share, so it is an estimate.')),
  h('li',null,t(`Chegaralar: 2025-yilgi birlashtirishdan oldingi mahalla chegaralari. Ma’lumotlar versiyasi: ${SL.release}.`,`Границы: границы махаллей до укрупнения 2025 г. Выпуск данных: ${SL.release}.`,`Boundaries: mahalla boundaries before the 2025 consolidation. Data release: ${SL.release}.`)),
  h('li',null,t('Sozlamalar havolada saqlanadi: havolani yuborsangiz, hamkoringiz xuddi shu ro‘yxatni ko‘radi; CSV faylida mezonlar va manbalar yozilgan.','Настройки сохраняются в ссылке: партнёр по ссылке увидит тот же список; в CSV записаны критерии и источники.','Settings are kept in the link, so a partner opening it sees the same list; the CSV records the criteria and sources.'))));
}
// ================= map my project (/loyiham) =================
// A partner uploads its list of project sites (CSV or Excel). Everything happens in this browser: the file is
// never sent to the server. Rows are matched to mahallas (by an ID from an earlier export, by coordinates, or by
// name with district/region), ambiguous matches are confirmed by the user, and a coverage report lists the
// mahallas with low estimated school access where no project is recorded in this portfolio.
const PJ_FIELDS=[['sid','Obyekt ID','ID объекта','Site ID',/^(site_?id|id|code|kod|код|no\.?|№|#)$/],
 ['site','Loyiha / obyekt nomi','Объект проекта','Site name',/^(site(?!_?id)|school|name|object|obyekt|maktab|nomi|loyiha|объект|школа|название)/],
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
function pjIndex(){if(PJ_IDX)return PJ_IDX;const byKey=new Map(),dKey=new Map(),rKey=new Map();
 for(const r of NAMES){const k=pjKey(r[1]);if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(r)}
 for(const [c,d] of Object.entries(M.districts))dKey.set(c,pjAdm(d[0]));for(const [k,n] of Object.entries(M.regions))rKey.set(k,pjAdm(n));
 return PJ_IDX={byKey,dKey,rKey}}
const pjNum=x=>{const v=parseFloat(String(x??'').replace(',','.'));return isFinite(v)?v:null};
async function pjShapes(){if(PJ_SHAPES)return PJ_SHAPES;const S=await get('/ochiq-mahalla/assets/atlas/shapes.json');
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
  const row={n:k+1,sid:g('sid'),site:g('site')||g('sid')||'#'+(k+1),region:g('region'),district:g('district'),mahalla:g('mahalla'),status:g('status'),src:r,match:null,how:'',state:'none',cands:[]};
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
async function pjTable(file){
 let rows;
 if(/\.(xlsx|xls|ods)$/i.test(file.name)){if(!window.XLSX)await new Promise((ok,err)=>document.head.append(h('script',{src:'/ochiq-mahalla/assets/vendor/xlsx.full.min.js',onload:ok,onerror:err})));
  const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''})}
 else rows=pjParseCsv((await file.text()).replace(/^﻿/,''));
 rows=rows.filter(r=>r.some(x=>String(x).trim()!==''));
 return {head:(rows.shift()||[]).map(x=>String(x).trim()),rows};
}
async function pjRead(file){PJ.t0=Date.now();PJ.fb=null;PJ.drop.clear();const T=await pjTable(file);PJ.head=T.head;PJ.raw=T.rows;PJ.file=file.name;PJ.demo=false;pjAutoMap()}
// Earlier list for the annual comparison: the matched file saved from this page last year (or any earlier date).
async function pjReadPrev(file){
 const T=await pjTable(file),col=n=>T.head.findIndex(c=>c.trim().toLowerCase()===n);
 const find=re=>T.head.findIndex(c=>re.test(c.toLowerCase().trim()));
 const mid=col('mahalla_id'),sid=find(PJ_FIELDS.find(f=>f[0]==='sid')[4]),site=find(PJ_FIELDS.find(f=>f[0]==='site')[4]),st=find(PJ_FIELDS.find(f=>f[0]==='status')[4]);
 if(mid<0)throw Error('no mahalla_id');
 const g=(r,j)=>j<0?'':String(r[j]??'').trim();
 PJ.prev={file:file.name,release:g(T.rows[0]||[],col('om_release')),boundary:g(T.rows[0]||[],col('om_boundary')),saved:g(T.rows[0]||[],col('om_saved')),
  rows:T.rows.map(r=>({mid:g(r,mid),sid:g(r,sid),site:g(r,site),status:pjStatus(g(r,st))}))};
}
// Status in a common form: planned / active / completed (Uzbek, Russian and English spellings).
function pjStatus(x){const k=pjKey(x);if(!k)return '';if(/(plan|reja|rej|план|loyih|pipeline|propos)/.test(k))return 'planned';if(/(complet|finish|done|yakun|tugal|zaversh|закон|closed)/.test(k))return 'completed';if(/(activ|ongoing|faol|jarayon|aktiv|deystv|implement|realiz)/.test(k))return 'active';return k}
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
 PJ.head=['site_id','site_name','region','district','mahalla','latitude','longitude','status','mahalla_id'];PJ.raw=rows;PJ.file='demo.csv';PJ.demo=true;PJ.t0=Date.now();PJ.fb=null;PJ.drop.clear();pjAutoMap();
}
async function pjSl(){if(!PJ_SL)PJ_SL=await get('/ochiq-mahalla/assets/atlas/shortlist.json');return PJ_SL}
function pjNameOf(id){const r=BYID.get(id)||BYID.get(+id);return r?{name:r[1],dist:dName(r[2]),reg:M.regions[dReg(r[2])],code:r[2]}:{name:id,dist:'',reg:'',code:''}}
async function pjReport(){
 const sl=await pjSl(),c=sl.cols,ix=k=>c.indexOf(k),covered=new Map();
 for(const r of PJ.rows)if(r.match&&r.state==='ok'){if(!covered.has(r.match))covered.set(r.match,[]);covered.get(r.match).push(r)}
 PJ.dists=PJ.dists.filter(c=>M.districts[c]&&PJ.regions.includes(M.districts[c][1]));
 const inScope=sl.rows.filter(r=>inTerritory(r[ix('district')],PJ.regions,PJ.dists));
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
  h('p',{class:'om-lead'},t('Loyiha obyektlari ro‘yxatini (CSV yoki Excel) yuklang: sayt har bir obyektni mahallaga bog‘laydi, noaniq mosliklarni tasdiqlashingizni so‘raydi va maktab uzoq, ammo portfelingizda loyiha yo‘q mahallalarni ko‘rsatadi.','Загрузите список объектов проекта (CSV или Excel): сайт сопоставит каждый объект с махаллей, попросит подтвердить неоднозначные совпадения и покажет махалли с низкой доступностью школ, где в вашем портфеле нет проекта.','Upload your list of project sites (CSV or Excel). The site matches each one to a mahalla, asks you to confirm ambiguous matches, and shows the mahallas with low school access where no project is recorded in your portfolio.')),
  h('p',{class:'om-privacy'},h('strong',null,t('Maxfiylik: ','Конфиденциальность: ','Privacy: ')),t('fayl faqat brauzeringizda ishlanadi va serverga yuborilmaydi. Sahifani yopsangiz, ma’lumotlar o‘chib ketadi.','файл обрабатывается только в вашем браузере и не отправляется на сервер. После закрытия страницы данные исчезают.','the file is processed only in your browser and is never sent to the server. Closing the page clears it.')));
 const fileIn=h('input',{type:'file',accept:'.csv,.xlsx,.xls,.ods',id:'pjFile',class:'om-sr',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{await pjRead(f);await pjMatch();pjDefaultRegions();renderProject()}catch(err){console.error(err);alert(t('Faylni o‘qib bo‘lmadi','Не удалось прочитать файл','Could not read the file'))}}});
 const step1=h('section',{class:'om-panel om-pj-step'},h('h2',null,t('1. Ro‘yxatni yuklang','1. Загрузите список','1. Upload your list')),
  h('div',{class:'om-pj-drop'},fileIn,h('label',{for:'pjFile',class:'om-btn om-btn-primary'},t('Faylni tanlang (CSV, Excel)','Выберите файл (CSV, Excel)','Choose a file (CSV, Excel)')),
   h('button',{type:'button',class:'om-btn',onclick:pjTemplate},t('Shablonni yuklab olish','Скачать шаблон','Download the template')),
   h('button',{type:'button',class:'om-btn',id:'pjDemo',onclick:async()=>{await pjDemo();await pjMatch();pjDefaultRegions();renderProject()}},t('Namuna bilan sinab ko‘rish','Попробовать на примере','Try a demonstration'))),
  h('p',{class:'om-fine'},t('Ustunlar: obyekt nomi, hudud, tuman, mahalla, kenglik/uzunlik (ixtiyoriy), holati (rejada / faol / yakunlangan). Avval eksport qilingan faylda “mahalla_id” ustuni bo‘lsa, mosliklar qayta ishlatiladi.','Столбцы: объект, регион, район, махалля, широта/долгота (необязательно), статус (planned / active / completed). Если есть столбец «mahalla_id» из прошлого экспорта, сопоставления используются повторно.','Columns: site name, region, district, mahalla, latitude/longitude (optional), status (planned / active / completed). A “mahalla_id” column from an earlier export reuses those matches.')),
  PJ.file?h('p',{class:'om-pj-file'},PJ.demo?h('span',{class:'om-badge om-badge-experimental'},t('Namuna: o‘ylab topilgan loyiha yozuvlari','Пример: вымышленные записи проекта','Demonstration: invented project records')):null,' ',PJ.file+' · '+t(`${PJ.raw.length} qator`,`${PJ.raw.length} строк`,`${PJ.raw.length} rows`)):null,
  PJ.file?h('div',{class:'om-pj-prev'},h('input',{type:'file',accept:'.csv,.xlsx,.xls,.ods',id:'pjPrev',class:'om-sr',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{await pjReadPrev(f);pjRenderReport()}catch(err){alert(t('Bu fayl shu sahifadan saqlangan bog‘langan ro‘yxat emas (mahalla_id ustuni yo‘q).','Это не сопоставленный список, сохранённый на этой странице (нет столбца mahalla_id).','This is not a matched list saved from this page (no mahalla_id column).'))}}}),
   h('label',{for:'pjPrev',class:'om-btn'},PJ.prev?t('Boshqa avvalgi ro‘yxatni tanlash','Выбрать другой прошлый список','Choose a different earlier list'):t('Avvalgi ro‘yxat bilan solishtirish (masalan, o‘tgan yilgi)','Сравнить с прошлым списком (например, прошлогодним)','Compare with an earlier list (e.g. last year’s)')),
   h('small',null,PJ.prev?PJ.prev.file+(PJ.prev.saved?' · '+t('saqlangan ','сохранён ','saved ')+PJ.prev.saved:''):t('Shu sahifadan saqlangan “bog‘langan ro‘yxat” faylini yuklang.','Загрузите файл «сопоставленный список», сохранённый на этой странице.','Upload the “matched list” file saved from this page.'))):null);
 if(!PJ.file){app.replaceChildren(hero,step1,pjCaveats());return}
 // column mapping
 const mapSel=f=>h('select',{onchange:async e=>{const v=e.target.value;if(v==='')delete PJ.map[f];else PJ.map[f]=+v;await pjMatch();renderProject()}},h('option',{value:''},'—'),PJ.head.map((c,j)=>h('option',{value:String(j),selected:PJ.map[f]===j},c||'#'+(j+1))));
 const step2=h('details',{class:'om-panel om-pj-step'},h('summary',null,t('Ustunlar mosligi (avtomatik aniqlandi — tekshirib chiqing)','Соответствие столбцов (определено автоматически — проверьте)','Column mapping (detected automatically, please check)')),
  h('div',{class:'om-pj-map'},PJ_FIELDS.map(([f,a,b,c])=>h('label',null,h('span',null,t(a,b,c)),mapSel(f)))));
 // matching table
 const n={ok:PJ.rows.filter(r=>r.state==='ok').length,check:PJ.rows.filter(r=>r.state==='check').length,none:PJ.rows.filter(r=>r.state==='none').length};
 const HOW={id:t('ID','ID','ID'),coords:t('koordinata','координаты','coordinates'),name:t('nom','название','name'),similar:t('o‘xshash nom','похожее название','similar name')};
 const where=id=>{const x=pjNameOf(id);return x.name+' · '+x.dist+' · '+x.reg};
 const fix=r=>{const input=h('input',{type:'search',placeholder:t('Mahalla nomi…','Название махалли…','Mahalla name…'),oninput:e=>{const q=pjKey(e.target.value);list.replaceChildren();if(q.length<2)return;
   list.append(...NAMES.filter(x=>pjKey(x[1]).includes(q)).slice(0,8).map(x=>h('button',{type:'button',onclick:()=>{r.match=String(x[0]);r.state='ok';r.how='manual';r.touched=true;renderProject()}},x[1]+' · '+dName(x[2])+' · '+M.regions[dReg(x[2])])))}}),list=h('div',{class:'om-pj-pick'});
  return h('div',{class:'om-pj-fix'},input,list)};
 const cell=r=>r.state==='ok'?h('span',null,where(r.match)):
  r.cands.length?h('div',null,h('select',{onchange:e=>{r.match=e.target.value;r.touched=true;renderProject()}},r.cands.map(id=>h('option',{value:id,selected:r.match===id},where(id)))),
   h('button',{type:'button',class:'om-btn om-btn-sm',onclick:()=>{r.state='ok';r.how=r.how==='similar'?'confirmed':r.how;r.touched=true;renderProject()}},t('Tasdiqlash','Подтвердить','Confirm')),fix(r)):fix(r);
 const order={none:0,check:1,ok:2};
 const step3=h('section',{class:'om-panel om-pj-step'},h('h2',null,t('2. Mosliklarni tekshiring','2. Проверьте сопоставления','2. Check the matches')),
  h('div',{class:'om-pj-counts'},h('span',{class:'is-ok'},t(`${n.ok} tasi bog‘landi`,`${n.ok} сопоставлено`,`${n.ok} matched`)),h('span',{class:'is-check'},t(`${n.check} tasini tasdiqlash kerak`,`${n.check} нужно подтвердить`,`${n.check} to confirm`)),h('span',{class:'is-none'},t(`${n.none} tasi topilmadi`,`${n.none} не найдено`,`${n.none} not found`))),
  h('p',{class:'om-fine'},t('Bir xil nomli mahallalar ko‘p (masalan, O‘rikzor): tuman va hudud ko‘rsatilmagan bo‘lsa, to‘g‘risini tanlang. Tuzatilgan mosliklar eksport faylida saqlanadi va keyingi safar qayta ishlatiladi.','Одноимённых махаллей много (например, Урикзор): если район и регион не указаны, выберите нужную. Исправленные сопоставления сохраняются в экспорте и используются в следующем квартале.','Many mahallas share a name (Oʻrikzor, for example): where district and region are missing, pick the right one. Corrected matches are saved in the export and reused next quarter.')),
  h('div',{class:'om-scroll'},h('table',{class:'om-table om-pj-table'},h('thead',null,h('tr',null,['#',t('Obyekt','Объект','Site'),t('Fayldagi manzil','Место в файле','Location in file'),t('Mahalla','Махалля','Mahalla'),t('Usul','Метод','Method')].map(x=>h('th',{scope:'col'},x)))),
   h('tbody',null,PJ.rows.slice().sort((a,b)=>order[a.state]-order[b.state]||a.n-b.n).filter(r=>PJ.showAll||r.state!=='ok').map(r=>h('tr',{class:'is-'+r.state},h('td',null,String(r.n)),h('td',null,r.site,r.status?h('small',null,r.status):null),
    h('td',null,[r.mahalla,r.district,r.region].filter(Boolean).join(' · ')||'—',r.note==='outside'?h('small',null,t('koordinata hech bir mahalla chegarasiga tushmadi','координаты вне границ махаллей','coordinates fall outside every mapped boundary')):null),
    h('td',null,cell(r)),h('td',null,r.state==='none'?'—':HOW[r.how]||r.how)))))),
  n.ok?h('button',{type:'button',class:'om-btn om-btn-sm om-pj-more',onclick:()=>{PJ.showAll=!PJ.showAll;renderProject()}},PJ.showAll?t('Faqat tekshirish kerak bo‘lganlar','Только требующие проверки','Only rows that need attention'):t(`Bog‘langan ${n.ok} ta qatorni ham ko‘rsatish`,`Показать и ${n.ok} сопоставленных`,`Also show the ${n.ok} matched rows`)):null);
 app.replaceChildren(hero,step1,step2,step3,h('div',{id:'pjReport'}),pjCaveats());
 pjRenderReport().catch(err=>console.error(err));
}
function pjDefaultRegions(){const s=new Set();for(const r of PJ.rows)if(r.match&&r.state==='ok'){const x=pjNameOf(r.match);const k=x.code&&M.districts[x.code]?M.districts[x.code][1]:null;if(k)s.add(k)}PJ.regions=[...s]}
async function pjRenderReport(){
 const box=document.getElementById('pjReport');if(!box)return;
 const regKeys=Object.keys(M.regions).sort((a,b)=>M.regions[a].localeCompare(M.regions[b],loc()));
 const chips=h('div',{class:'om-chips'},regKeys.map(k=>h('label',{class:'om-chip'+(PJ.regions.includes(k)?' is-on':'')},h('input',{type:'checkbox',checked:PJ.regions.includes(k),onchange:e=>{PJ.regions=e.target.checked?[...PJ.regions,k]:PJ.regions.filter(x=>x!==k);pjRenderReport()}}),M.regions[k])));
 const thr=h('label',{class:'om-sl-field'},h('span',{class:'om-sl-label'},t('Maktabga piyoda masofa chegarasi','Порог доступности школ','School access threshold')),
  h('div',{class:'om-pj-thr'},h('input',{type:'range',min:'10',max:'90',step:'5',value:String(PJ.thr),oninput:e=>{PJ.thr=+e.target.value;e.target.nextSibling.textContent=PJ.thr+'%'},onchange:()=>pjRenderReport()}),h('strong',null,PJ.thr+'%')),
  h('small',null,t('1 km piyoda masofada yashaydigan 7–13 yoshli bolalar ulushi shu qiymatdan past bo‘lgan mahallalar','махалли, где доля детей 7–13 лет в пределах 1 км пешком ниже этого значения','mahallas where the share of children aged 7–13 within a 1 km walk is below this value')));
 const head=h('section',{class:'om-panel om-pj-step'},h('h2',null,t('3. Qamrov va bo‘shliqlar','3. Охват и пробелы','3. Coverage and gaps')),
  h('div',{class:'om-sl-field'},h('span',{class:'om-sl-label'},t('Hududlar','Регионы','Regions')),chips,districtPicker(PJ.regions,PJ.dists,v=>{PJ.dists=v;pjRenderReport()})),thr);
 if(!PJ.regions.length){box.replaceChildren(head);return}
 const R=await pjReport(),ver=PJ.rows.filter(r=>r.state!=='ok');
 const NOPROJ='Portfelda loyiha qayd etilmagan / No project recorded in this portfolio';
 const exportMatched=()=>{const extra=['mahalla_id','mahalla_matched_or_proposed','district_matched','region_matched','match_method','match_status','om_release','om_boundary','om_saved'];
  const keep=PJ.head.map((c,j)=>j).filter(j=>j!==PJ.map.mid&&!extra.includes(PJ.head[j]));const today=new Date().toISOString().slice(0,10);
  pjDownload((PJ.file||'portfolio').replace(/(-matched)?\.[a-z]+$/i,'')+'-matched.csv',[keep.map(j=>PJ.head[j]).concat(extra),...PJ.rows.map(r=>{const x=r.match?pjNameOf(r.match):null;
   const ok=r.state==='ok';return keep.map(j=>r.src[j]).concat([ok?r.match:'',x?x.name:'',x?x.dist:'',x?x.reg:'',r.how,ok?'matched':r.state==='check'?'to confirm':'not found',PJ_SL.release,PJ_SL.boundary,today])})])};
 const exportGaps=()=>{const L=[['# Ochiq Mahalla coverage report / Qamrov hisoboti'],['# Portfolio / Portfel',PJ.file+(PJ.demo?' (demonstration / namuna)':'')],['# Territory / Hudud',territoryLabel(PJ.regions,PJ.dists,true)],
   ['# Criterion / Mezon','share of children aged 7-13 within a 1 km walk below '+PJ.thr+'% / 1 km ichidagi 7-13 yoshli bolalar ulushi '+PJ.thr+'% dan past'],['# Data release',PJ_SL.release],['# Boundaries',PJ_SL.boundary+' (pre-2025)'],['# Children 7-13',PJ_SL.sources.children],['# Access',PJ_SL.sources.access],
   ['# "No project recorded in this portfolio" describes the uploaded list only, not all activity in the mahalla.'],[],
   ['Mahalla','Tuman / District','Hudud / Region','1 km ichida / Within 1 km %','Bolalar 7-13 (taxm.) / Children 7-13 (est.)','1 km dan uzoqda (taxm.) / Beyond 1 km (est.)','Ichidagi maktablar (Giga) / Schools inside (Giga)','Portfel / Portfolio','mahalla_id'],
   ...R.gaps.map(r=>[r.name,dName(r.dist),M.regions[dReg(r.dist)],r.share,r.kids,r.beyond,r.inside,NOPROJ,r.id])];pjDownload('ochiq-mahalla-coverage-gaps.csv',L)};
 const table=(rows,cols)=>h('div',{class:'om-scroll'},h('table',{class:'om-table om-sl-table'},h('thead',null,h('tr',null,cols.map(c=>h('th',{scope:'col'},c[0])))),h('tbody',null,rows.map(r=>h('tr',null,cols.map(c=>h('td',null,c[1](r))))))));
 const link=r=>h('span',null,h('a',{href:'/ochiq-mahalla/mahalla/'+r.id+'?lang='+lang+'#tab=schools'},r.name),h('small',null,dName(r.dist)+' · '+M.regions[dReg(r.dist)]));
 box.replaceChildren(head,territoryHead(PJ.regions,PJ.dists),PJ.prev?pjChange(R):'',
  h('section',{class:'om-stats'},
   h('div',{class:'om-stat'},h('strong',null,num(R.cov.length,0)),h('span',null,t('ta mahallada portfelingizdagi loyiha bor','махаллей с вашими объектами','mahallas where you already work')),h('small',null,t(`tanlangan ${num(R.inScope.length,0)} ta mahalladan`,`из ${num(R.inScope.length,0)} в выбранных регионах`,`of ${num(R.inScope.length,0)} in the selected regions`))),
   h('div',{class:'om-stat'},h('strong',null,num(R.gaps.length,0)),h('span',null,t('ta mahallada ehtiyoj bo‘lishi mumkin, portfelda loyiha yo‘q','возможная потребность, в портфеле нет проекта','possible need, no project in this portfolio')),h('small',null,t(`1 km masofada < ${PJ.thr}%`,`в пределах 1 км < ${PJ.thr}%`,`within 1 km < ${PJ.thr}%`))),
   h('div',{class:'om-stat'},h('strong',null,num(ver.length,0)),h('span',null,t('ta yozuvni tekshirish kerak','записей нужно проверить','records to verify')),h('small',null,t('tasdiqlanmagan yoki topilmagan','не подтверждены или не найдены','unconfirmed or not found')))),
  h('section',{class:'om-panel'},h('div',{class:'om-sl-head'},h('h2',null,t('Qamrov xaritasi','Карта охвата','Coverage map')),
    h('div',{class:'om-sl-actions'},h('button',{type:'button',class:'om-btn om-btn-primary',onclick:exportGaps},t('Bo‘shliqlar hisoboti (CSV, uz/en)','Отчёт о пробелах (CSV, uz/en)','Gap report (CSV, uz/en)')),
     h('button',{type:'button',class:'om-btn',onclick:exportMatched},t('Bog‘langan ro‘yxatni saqlash','Сохранить сопоставленный список','Save matched list')))),
   h('div',{id:'pjMap',class:'om-sl-map',role:'img','aria-label':t('Portfel qamrovi xaritasi','Карта охвата портфеля','Portfolio coverage map')}),
   h('p',{class:'om-sl-legend'},h('i',{style:'background:#1D4E89'}),t('loyiha obyekti ','объект проекта ','project site '),h('i',{style:'background:#0F5A4A'}),t('portfeldagi mahalla ','махалля с проектом ','mahalla with a project '),h('i',{style:'background:#D97706'}),t('maktab uzoq — portfelda loyiha yo‘q','низкая доступность школ — в портфеле нет проекта','low school access — no project recorded in this portfolio'))),
  h('section',{class:'om-panel'},h('h2',null,t(`Tekshirish uchun joylar: ${R.gaps.length}`,`Места для проверки: ${R.gaps.length}`,`Places to investigate: ${R.gaps.length}`)),
   h('p',{class:'om-fine'},t('“Portfelda loyiha yo‘q” faqat yuklangan ro‘yxatga tegishli: mahallada boshqa tashkilotlar yoki davlat dasturlari ishlayotgan bo‘lishi mumkin.','«В портфеле нет проекта» относится только к загруженному списку: в махалле могут работать другие организации или госпрограммы.','“No project recorded in this portfolio” describes the uploaded list only: other organisations or government programmes may work in the mahalla.')),
   table(R.gaps.slice(0,PJ.gapN),[[t('Mahalla','Махалля','Mahalla'),link],[t('1 km masofada','В пределах 1 км','Within 1 km'),r=>num(r.share,0)+'%'],[t('7–13 yoshli bolalar (taxminan)','Дети 7–13 (оц.)','Children 7–13 (est.)'),r=>r.kids==null?'—':num(r.kids,0)],[t('1 km dan uzoqda (taxminan)','Дальше 1 км (оц.)','Beyond 1 km (est.)'),r=>r.beyond==null?'—':h('strong',null,num(r.beyond,0))],[t('Mahalla ichidagi maktablar','Школ внутри','Schools inside'),r=>r.inside==null?'—':String(r.inside)],[t('Portfel','Портфель','Portfolio'),()=>h('span',{class:'om-pj-none'},t('Portfelda loyiha yo‘q','В портфеле нет проекта','No project recorded in this portfolio'))]]),
   R.gaps.length>PJ.gapN?h('p',{class:'om-fine'},h('button',{type:'button',class:'om-btn om-btn-sm',onclick:()=>{PJ.gapN+=50;pjRenderReport()}},t('Yana 50 tasini ko‘rsatish','Показать ещё 50','Show 50 more')),' ',t(`${num(R.gaps.length,0)} tadan ${num(PJ.gapN,0)} tasi ko‘rsatildi; to‘liq ro‘yxat CSV faylida.`,`Показано ${num(PJ.gapN,0)} из ${num(R.gaps.length,0)}; полный список — в CSV.`,`Showing ${num(PJ.gapN,0)} of ${num(R.gaps.length,0)}; the full list is in the CSV.`)):null),
  pjPilot(R),
  h('details',{class:'om-panel om-sl-alt'},h('summary',null,t(`Portfeldagi mahallalar (${R.cov.length})`,`Махалли с объектами портфеля (${R.cov.length})`,`Mahallas in your portfolio (${R.cov.length})`)),
   table(R.cov,[[t('Mahalla','Махалля','Mahalla'),link],[t('Obyektlar','Объекты','Sites'),r=>R.covered.get(r.id).map(x=>x.site+(x.status?' ('+x.status+')':'')).join('; ')],[t('1 km masofada','В пределах 1 км','Within 1 km'),r=>r.ok?num(r.share,0)+'%':t('baho yo‘q','нет оценки','no estimate')]])));
 pjDrawMap(R).catch(err=>console.warn(err));
}

// Annual comparison between an earlier saved list and the current one. Programme changes (sites added, finished,
// moved) are kept apart from observatory changes (new data release or boundary revision).
function pjChange(R){
 const P=PJ.prev,key=r=>r.sid?'id:'+r.sid:'n:'+pjKey(r.site),known=new Set(NAMES.map(x=>String(x[0])));
 const curOk=PJ.rows.filter(r=>r.state==='ok'),curM=new Set(curOk.map(r=>r.match)),prevM=new Set(P.rows.filter(r=>r.mid).map(r=>r.mid));
 const newly=[...curM].filter(m=>!prevM.has(m)),dropped=[...prevM].filter(m=>!curM.has(m)&&known.has(m)),gone=[...prevM].filter(m=>!known.has(m));
 const prevBy=new Map(P.rows.map(r=>[key(r),r])),curBy=new Map(PJ.rows.map(r=>[key(r),r]));
 const changed=[],completed=[];for(const r of PJ.rows){const q=prevBy.get(key(r));const a=q?q.status:'',b=pjStatus(r.status);if(q&&a!==b&&b)changed.push([r,a,b]);if(b==='completed'&&a!=='completed')completed.push(r)}
 const added=PJ.rows.filter(r=>!prevBy.has(key(r))),removed=P.rows.filter(r=>!curBy.has(key(r)));
 const open=PJ.rows.filter(r=>r.state!=='ok'),carried=open.filter(r=>{const q=prevBy.get(key(r));return q&&!q.mid});
 const dataChanged=(P.release&&P.release!==PJ_SL.release)||(P.boundary&&P.boundary!==PJ_SL.boundary);
 const ST={planned:t('rejada','план','planned'),active:t('faol','активный','active'),completed:t('yakunlangan','завершён','completed')};
 const nm=id=>{const x=pjNameOf(id);return x.name+' · '+x.dist};
 const card=(n,lab,list)=>h('details',{class:'om-pj-ch'},h('summary',null,h('strong',null,num(n,0)),' ',lab),list&&list.length?h('ul',null,list.slice(0,100).map(x=>h('li',null,x))):h('p',{class:'om-fine'},'—'));
 const exportChange=()=>{const L=[['# Ochiq Mahalla annual change report / Yillik o‘zgarish hisoboti'],['# Earlier list / Avvalgi ro‘yxat',P.file+(P.saved?' ('+P.saved+')':'')],['# Current list / Joriy ro‘yxat',PJ.file],
   ['# Observatory data / Observatoriya ma’lumoti',(P.release||'?')+' → '+PJ_SL.release],['# Boundaries / Chegaralar',(P.boundary||'?')+' → '+PJ_SL.boundary],
   ['# '+(dataChanged?'Observatory data or boundaries changed between the two lists: differences in gaps can come from the data, not only the programme.':'Same observatory data and boundaries for both lists.')],[],
   ['Change / O‘zgarish','Mahalla','Tuman / District','Site / Obyekt','Before / Oldin','Now / Hozir','Cause / Sabab']];
  for(const m of newly)L.push(['newly covered / yangi qamrab olindi',...nm(m).split(' · '),'','','','programme / dastur']);
  for(const m of dropped)L.push(['no longer listed / ro‘yxatda yo‘q',...nm(m).split(' · '),'','','','programme / dastur']);
  for(const m of gone)L.push(['mahalla ID not in current boundaries / joriy chegaralarda yo‘q',m,'','','','','boundary revision / chegara o‘zgarishi']);
  for(const [r,a,b] of changed)L.push(['status / holat',r.match?pjNameOf(r.match).name:'',r.match?pjNameOf(r.match).dist:'',r.site,a,b,'programme / dastur']);
  for(const r of carried)L.push(['still unresolved / hali hal qilinmagan','','',r.site,'unresolved','unresolved','record / yozuv']);
  pjDownload('ochiq-mahalla-annual-change.csv',L)};
 return h('section',{class:'om-panel om-pj-change'},h('div',{class:'om-sl-head'},h('h2',null,t('Yillik o‘zgarish','Изменения за год','Annual change')),
   h('button',{type:'button',class:'om-btn',onclick:exportChange},t('O‘zgarishlar hisoboti (CSV, uz/en)','Отчёт об изменениях (CSV, uz/en)','Change report (CSV, uz/en)'))),
  h('p',{class:'om-fine'},P.file+(P.saved?' ('+P.saved+')':'')+' → '+PJ.file),
  dataChanged?h('p',{class:'om-note'},t('Ikki ro‘yxat orasida sayt ma’lumotlari yoki chegaralar yangilangan. Bo‘shliqlardagi farq dasturingiz tufayli emas, ma’lumotlar yangilangani sababli ham bo‘lishi mumkin.','Между двумя списками обновились данные обсерватории или границы. Разница в пробелах может объясняться обновлением данных, а не только вашей программой.','The observatory data or boundaries were updated between the two lists. Differences in gaps can come from the data update, not only from your programme.')):null,
  h('div',{class:'om-pj-chgrid'},
   card(newly.length,t('ta mahalla yangi qamrab olindi','махаллей охвачено впервые','mahallas newly covered'),newly.map(nm)),
   card(dropped.length,t('ta mahalla endi ro‘yxatda yo‘q','махаллей больше нет в списке','mahallas no longer listed'),dropped.map(nm)),
   card(completed.length,t('ta obyekt shu davrda yakunlandi','объектов завершено за период','sites completed this period'),completed.map(r=>r.site+(r.match?' · '+pjNameOf(r.match).name:''))),
   card(changed.length,t('ta obyektning holati o‘zgardi','объектов сменили статус','sites changed status'),changed.map(([r,a,b])=>r.site+': '+(ST[a]||a||'—')+' → '+(ST[b]||b))),
   card(added.length,t('ta yangi obyekt qo‘shildi','новых объектов','new sites added'),added.map(r=>r.site)),
   card(removed.length,t('ta obyekt ro‘yxatdan chiqdi','объектов удалено из списка','sites removed from the list'),removed.map(r=>r.site)),
   card(carried.length,t('ta yozuv hali hal qilinmagan','записей всё ещё не решены','records still unresolved'),carried.map(r=>r.site)),
   gone.length?card(gone.length,t('ta mahalla ID raqami joriy chegaralarda yo‘q (chegaralar o‘zgargan)','ID махалли нет в текущих границах (пересмотр границ)','mahalla IDs not in the current boundaries (boundary revision)'),gone):null));
}
// ---- pilot: narrow the places to investigate to a visit plan, take a field form out, bring it back, and measure
// what the pilot changed (visits completed, estimates confirmed or contradicted, decisions, corrections, time).
// Whole-word answers in English, Uzbek (Latin or Cyrillic) and Russian; "yo‘q" must not read as "y".
const yn=x=>String(x||'').trim().toLowerCase().replace(/[ʻʼ‘’'`]/g,''),yes=x=>/^(y|yes|ha|ҳа|да|da|1|true|✓)$/.test(yn(x)),no=x=>/^(n|no|yoq|йўқ|йук|нет|net|0|false|✗)$/.test(yn(x));
function pjDecision(x){const k=pjKey(x);if(!k)return '';if(/(include|kirit|vkluch|select|support|yes)/.test(k))return 'include';if(/(not|kerak emas|ne nuzh|drop|reject)/.test(k))return 'not_needed';if(/(more|qoshimcha|dopol|evidence|unclear)/.test(k))return 'more_evidence';return k}
function pjPlan(R){const c=PJ.visitBy==='share'?R.gaps.slice():R.gaps.slice().sort((a,b)=>(b.beyond??-1)-(a.beyond??-1)||a.share-b.share);return c.filter(r=>!PJ.drop.has(r.id)).slice(0,PJ.visitN)}
const FORM_COLS=['visit_no','mahalla_id','mahalla','district','region','within_1km_pct','children_beyond_1km_est','schools_inside_giga','why_selected','visit_date','visited','school_within_walk','route_problems','notes','decision'];
function pjPlanCsv(plan){const L=[['# Ochiq Mahalla visit plan and field form / Tashrif rejasi va dala shakli'],['# Territory / Hudud',territoryLabel(PJ.regions,PJ.dists,true)],['# Portfolio / Portfel',PJ.file+(PJ.demo?' (demonstration / namuna)':'')],['# Data release',PJ_SL.release],
 ['# Fill in after each visit / Har tashrifdan keyin to‘ldiring: visit_date (YYYY-MM-DD); visited (yes/no · ha/yo‘q); school_within_walk (yes/no/unclear) = a school children can walk to was found / bolalar piyoda boradigan maktab topildi; route_problems; notes; decision (include / not_needed / more_evidence)'],
 ['# Then upload this file on the Map my project page / Keyin faylni “Loyihamni xaritaga tushirish” sahifasiga yuklang.'],FORM_COLS,
 ...plan.map((r,k)=>[k+1,r.id,r.name,dName(r.dist),M.regions[dReg(r.dist)],r.share,r.beyond,r.inside,`${num(r.share,0)}% within 1 km; ~${num(r.beyond,0)} children beyond 1 km; no project recorded in this portfolio`,'','','','','',''])];
 pjDownload('ochiq-mahalla-visit-plan.csv',L)}
async function pjReadForm(file){const T=await pjTable(file);let rows=[T.head,...T.rows].filter(r=>!String(r[0]||'').trim().startsWith('#'));const head=(rows.shift()||[]).map(x=>String(x).trim().toLowerCase());
 const ix=k=>head.indexOf(k);if(ix('mahalla_id')<0||ix('visited')<0)throw Error('form');
 PJ.fb=rows.map(r=>{const g=k=>ix(k)<0?'':String(r[ix(k)]??'').trim();return {id:g('mahalla_id'),name:g('mahalla'),district:g('district'),date:g('visit_date'),visited:yes(g('visited')),school:yes(g('school_within_walk'))?'yes':no(g('school_within_walk'))?'no':g('school_within_walk')?'unclear':'',route:g('route_problems'),notes:g('notes'),decision:pjDecision(g('decision'))}}).filter(r=>r.id)}
function pjPilot(R){
 const plan=pjPlan(R),fb=PJ.fb,touched=PJ.rows.filter(r=>r.touched).length,session=PJ.t0?Math.max(1,Math.round((Date.now()-PJ.t0)/60000)):'';
 if(PJ.mins.with===''&&session)PJ.mins.with=String(session);
 const v=fb?fb.filter(r=>r.visited):[],conf=v.filter(r=>r.school==='no').length,contra=v.filter(r=>r.school==='yes').length,uncl=v.length-conf-contra;
 const dec=k=>v.filter(r=>r.decision===k).length,saved=PJ.mins.before!==''&&PJ.mins.with!==''?(+PJ.mins.before)-(+PJ.mins.with):null;
 const M2=[[t('Tekshirish uchun joylar','Мест для проверки','Places to investigate'),num(R.gaps.length,0)],[t('Rejalashtirilgan tashriflar','Запланировано выездов','Visits planned'),String(plan.length)],
  [t('Xodimlar tuzatgan mosliklar','Сопоставлений исправлено сотрудниками','Matches corrected by staff'),touched+' / '+PJ.rows.length],
  [t('Bajarilgan tashriflar','Выездов выполнено','Visits completed'),fb?v.length+' / '+fb.length:'—'],
  [t('Baho tasdiqlandi (maktab yo‘q)','Оценка подтвердилась (школы нет)','Estimate confirmed (no school)'),fb?String(conf):'—'],
  [t('Baho noto‘g‘ri chiqdi (maktab bor ekan)','Оценка не подтвердилась (школа есть)','Estimate contradicted (school found)'),fb?String(contra):'—'],
  [t('Qaror o‘zgardi (kerak emas yoki qo‘shimcha dalil kerak)','Решение изменилось (не нужно или нужны данные)','Decisions changed (not needed or more evidence)'),fb?String(dec('not_needed')+dec('more_evidence')):'—'],
  [t('Tejalgan vaqt','Сэкономлено времени','Time saved'),saved==null?'—':t(`${num(saved,0)} daqiqa`,`${num(saved,0)} мин`,`${num(saved,0)} min`)]];
 const report=()=>{const L=[['# Ochiq Mahalla pilot report / Pilot hisoboti'],['# Territory / Hudud',territoryLabel(PJ.regions,PJ.dists,true)],['# Portfolio / Portfel',PJ.file+(PJ.demo?' (demonstration / namuna)':'')],['# Data release',PJ_SL.release],
   ['# Minutes before (manual reconciliation and coverage map) / Oldin, daqiqa',PJ.mins.before],['# Minutes with Ochiq Mahalla / Ochiq Mahalla bilan, daqiqa',PJ.mins.with],[],['measure','value'],...M2.map(([a,b])=>[a,b]),[],
   ['mahalla_id','mahalla','district','visit_date','visited','school_within_walk','decision','route_problems','notes'],...(fb||[]).map(r=>[r.id,r.name,r.district,r.date,r.visited?'yes':'no',r.school,r.decision,r.route,r.notes])];pjDownload('ochiq-mahalla-pilot-report.csv',L)};
 const numIn=(k,label)=>h('label',{class:'om-sl-field'},h('span',{class:'om-sl-label'},label),h('input',{type:'number',min:'0',value:PJ.mins[k],onchange:e=>{PJ.mins[k]=e.target.value;pjRenderReport()}}));
 const form=h('input',{type:'file',accept:'.csv,.xlsx,.xls,.ods',id:'pjForm',class:'om-sr',onchange:async e=>{const f=e.target.files[0];if(!f)return;try{await pjReadForm(f);pjRenderReport()}catch{alert(t('Bu fayl shu sahifadan olingan tashrif rejasi emas (mahalla_id yoki visited ustuni yo‘q).','Это не план выездов с этой страницы (нет столбца mahalla_id или visited).','This is not a visit plan from this page (no mahalla_id or visited column).'))}}});
 return h('section',{class:'om-panel om-pj-step om-pilot'},h('h2',null,t('4. Pilot: tashriflar va dala tekshiruvi','4. Пилот: выезды и полевая проверка','4. Pilot: visits and field verification')),
  h('p',{class:'om-fine'},t('Tekshiriladigan joylarni tashriflar soniga qadar qisqartiring, dala shaklini yuklab oling va tashriflardan keyin to‘ldirilgan shaklni qayta yuklang — sayt pilot natijalarini hisoblab beradi.','Сократите список мест до числа выездов, скачайте полевую форму, после выездов загрузите заполненную форму — сайт посчитает итоги пилота.','Narrow the places to investigate to the visits you can make, download the field form, and after the visits upload the completed form: the site calculates the pilot results.')),
  h('div',{class:'om-sl-row'},h('label',{class:'om-sl-field'},h('span',{class:'om-sl-label'},t('Tashriflar soni','Число выездов','Number of visits')),h('input',{type:'number',min:'1',max:'50',value:String(PJ.visitN),onchange:e=>{PJ.visitN=Math.min(50,Math.max(1,+e.target.value||10));pjRenderReport()}})),
   h('div',{class:'om-sl-field'},h('span',{class:'om-sl-label'},t('Ustuvorlik','Приоритет','Priority')),h('div',{class:'om-seg'},[['share',t('Ulushi eng past','Наименьшая доля','Lowest share')],['count',t('Bolalari eng ko‘p','Больше всего детей','Most children')]].map(([k,l])=>h('button',{type:'button','aria-pressed':String(PJ.visitBy===k),onclick:()=>{PJ.visitBy=k;pjRenderReport()}},l))))),
  h('ol',{class:'om-pilot-plan'},plan.map(r=>h('li',null,h('a',{href:'/ochiq-mahalla/mahalla/'+r.id+'?lang='+lang+'#tab=schools'},r.name),h('small',null,' · '+dName(r.dist)+' · '+num(r.share,0)+'% · ~'+num(r.beyond,0)+' '+t('bola uzoqda','детей далеко','children beyond')),
   h('button',{type:'button',class:'om-linkbtn',title:t('Rejadan olib tashlash','Убрать из плана','Remove from plan'),onclick:()=>{PJ.drop.add(r.id);pjRenderReport()}},'✕')))),
  PJ.drop.size?h('button',{type:'button',class:'om-btn om-btn-sm',onclick:()=>{PJ.drop.clear();pjRenderReport()}},t(`Olib tashlanganlarni qaytarish (${PJ.drop.size})`,`Вернуть убранные (${PJ.drop.size})`,`Restore removed (${PJ.drop.size})`)):null,
  h('div',{class:'om-sl-actions'},h('button',{type:'button',class:'om-btn om-btn-primary',onclick:()=>pjPlanCsv(plan)},t('Tashrif rejasi va dala shakli (CSV)','План выездов и полевая форма (CSV)','Visit plan and field form (CSV)')),
   form,h('label',{for:'pjForm',class:'om-btn'},fb?t('Boshqa to‘ldirilgan shaklni yuklash','Загрузить другую заполненную форму','Upload another completed form'):t('To‘ldirilgan shaklni yuklash','Загрузить заполненную форму','Upload the completed form'))),
  h('div',{class:'om-sl-row om-pilot-time'},numIn('before',t('Avval: qo‘lda moslash va xarita, daqiqa','Раньше: ручное сопоставление и карта, мин','Before: manual matching and map, minutes')),numIn('with',t('Ochiq Mahalla bilan, daqiqa','С Ochiq Mahalla, мин','With Ochiq Mahalla, minutes'))),
  h('div',{class:'om-pilot-m'},M2.map(([a,b])=>h('div',null,h('strong',null,b),h('span',null,a)))),
  h('button',{type:'button',class:'om-btn',onclick:report},t('Pilot hisoboti (CSV)','Отчёт о пилоте (CSV)','Pilot report (CSV)')),
  h('p',{class:'om-fine om-pilot-contact'},t('Tashkilotingiz bilan pilot o‘tkazish uchun: ','Чтобы провести пилот с вашей организацией: ','To run a pilot with your organisation: '),
   h('a',{href:'mailto:s.shukurov@imrs.uz?subject=Ochiq%20Mahalla%20pilot'},'s.shukurov@imrs.uz'),t(' yoki ',' или ',' or '),
   h('a',{href:'/ochiq-mahalla/haqida?lang='+lang+'#contact'},t('aloqa shakli','форма обратной связи','the contact form')),'.'));
}
async function pjDrawMap(R){
 const el=document.getElementById('pjMap');if(!el)return;
 if(!window.L)await new Promise((ok,err)=>{document.head.append(h('link',{rel:'stylesheet',href:'/ochiq-mahalla/assets/leaflet/leaflet.css'}));document.head.append(h('script',{src:'/ochiq-mahalla/assets/leaflet/leaflet.js',onload:ok,onerror:err}))});
 if(pjMap)pjMap.remove();pjMap=L.map(el,{scrollWheelZoom:false});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(pjMap);
 const pts=[];
 for(const r of R.gaps)if(r.lat!=null){L.circleMarker([r.lat,r.lon],{radius:5,color:'#fff',weight:1,fillColor:'#D97706',fillOpacity:.85}).bindTooltip(r.name+' · '+num(r.share,0)+'% · '+t('portfelda loyiha qayd etilmagan','в портфеле нет проекта','no project recorded in this portfolio')).addTo(pjMap);pts.push([r.lat,r.lon])}
 for(const r of R.cov)if(r.lat!=null){L.circleMarker([r.lat,r.lon],{radius:7,color:'#fff',weight:2,fillColor:'#0F5A4A',fillOpacity:.95}).bindTooltip(r.name+' · '+R.covered.get(r.id).map(x=>x.site).join(', ')).addTo(pjMap);pts.push([r.lat,r.lon])}
 const m=PJ.map;for(const r of PJ.rows){const lat=pjNum(m.lat!=null?r.src[m.lat]:null),lon=pjNum(m.lon!=null?r.src[m.lon]:null);if(lat!=null&&lon!=null)L.circleMarker([lat,lon],{radius:3.5,color:'#1D4E89',weight:1,fillColor:'#1D4E89',fillOpacity:1}).bindTooltip(r.site).addTo(pjMap)}
 if(pts.length)pjMap.fitBounds(pts,{padding:[30,30],maxZoom:11});else pjMap.setView([41.3,64.5],6);
}
function pjCaveats(){return h('section',{class:'om-panel'},h('h2',null,t('Bu hisobot nimani ko‘rsatadi','Что показывает этот отчёт','What this report shows')),h('ul',{class:'om-limits'},
 h('li',null,t('Bo‘shliq — tekshirish kerak bo‘lgan joy, ehtiyoj isboti emas. Maktabga piyoda masofa modeli 10 438 ta Giga maktabi va OpenStreetMap yo‘llariga asoslangan.','Пробел — место для проверки, а не доказательство потребности. Модель доступности основана на 10 438 школах Giga и сети дорог OpenStreetMap.','A gap is a place to investigate, not proof of need. The access model uses 10,438 Giga schools and the OpenStreetMap road network.')),
 h('li',null,t('Moslashtirish: ID (avvalgi eksportdan), koordinata (mahalla chegarasi ichida) yoki nom (tuman va hudud bilan) bo‘yicha. O‘xshash nom bo‘yicha topilganlar tasdiqlanmaguncha hisobotga “tekshirish kerak” sifatida kiradi.','Сопоставление: по ID (прошлый экспорт), координатам (внутри границы махалли) или названию (с районом и регионом). Найденные по похожему названию входят в отчёт как «нужно проверить», пока не подтверждены.','Matching: by ID (from an earlier export), coordinates (inside a mahalla boundary) or name (with district and region). Matches by similar name count as “to verify” until confirmed.')),
 h('li',null,t('Chegaralar 2025-yilgi birlashtirishdan oldingi holatda; yangi rasmiy chegaralar e’lon qilinganda mosliklarni qayta tekshiring.','Границы — до укрупнения 2025 г.; после публикации новых официальных границ сопоставления стоит перепроверить.','Boundaries predate the 2025 consolidation; re-check matches when new official boundaries are published.'))))}

return {
 shortlist(){if(SL)return renderShortlist();Promise.all([get('/ochiq-mahalla/assets/atlas/shortlist.json'),get('/ochiq-mahalla/assets/atlas/mergers.json').catch(()=>null)]).then(([d,mg])=>{SL=d;window.OMMergers=mg;renderShortlist()},()=>renderShortlist())},
 project:renderProject};
};
})();
