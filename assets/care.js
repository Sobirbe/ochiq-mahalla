// Shared by the healthcare page and the services tab. All names are rendered as text.
(()=>{
let snapshot,previous;
const load=get=>snapshot||(snapshot=get('/api/healthcare').catch(e=>{snapshot=null;throw e}));
function labels(t){return {
 OShP:t('Oilaviy shifokor punkti (OShP)','Пункт семейного врача','Family doctor post'),
 OP:t('Oilaviy poliklinika (OP)','Семейная поликлиника','Family polyclinic'),
 MTP:t('Mahalla tibbiyot punkti','Медпункт махалли','Mahalla medical post'),
 outpatient:t('Poliklinika yoki tibbiy qabul punkti','Амбулатория','Outpatient site'),
 clinic:t('Klinika','Клиника','Clinic'),
 hospital:t('Shifoxona','Больница','Hospital'),
 other:t('Boshqa nuqtalar','Другие объекты','Other mapped sites'),
 QVP:t('Qishloq vrachlik punkti (QVP, eski nom)','Старое название СВП','Legacy QVP name'),
 TTB:t('Tibbiyot birlashmasi','Медобъединение','Medical association')
}}
const title=t=>t('Tibbiy xizmatlardan foydalanish imkoniyati','Доступность медицинских услуг','Healthcare accessibility');
const caution=t=>t('Faoliyati tasdiqlanmagan. Nuqta yo‘qligi xizmat yo‘qligini anglatmaydi.','Работа не подтверждена. Отсутствие точки не означает отсутствие услуг.','Operation unconfirmed. Missing points do not imply missing services.');
const explanation=t=>t('Piyoda 4 km/soat, 15 / 30 / 60 daqiqa. Yo‘li hisoblangan aholi orasida xaritadagi tibbiyot muassasasiga yetish ulushi','Пешком 4 км/ч, 15 / 30 / 60 минут. Доля населения с маршрутом до нанесённой амбулаторной точки в пределах времени','Walking at 4 km/h for 15 / 30 / 60 minutes. Share of routed population reaching a mapped outpatient point');
const info=(t,a)=>a?explanation(t)+' · '+a.slice(0,3).join('% / ')+'% · '+t('Yo‘l qamrovi','Охват маршрутами','Routing coverage')+' '+a[3]+'% · WorldPop 2026 / OSM':t('Yo‘l vaqtini baholash uchun ma’lumot yetarli emas.','Недостаточно данных для оценки времени в пути.','Insufficient evidence to show travel times.');
window.OMCareProfile=({h,t,lang,get,ID,c,kmDist})=>{
 const url='/tibbiyot?lang='+lang+'&m='+ID,box=h('div'),card=h('article',{class:'om-card'},h('h3',null,h('a',{href:url},title(t))),h('p',null,caution(t)),box);
 load(get).then(({sites,access,geography})=>{
  const eligible=sites.filter(r=>r[5]&&!['QVP','TTB'].includes(r[2]));
  const inside=eligible.filter(r=>r[5]===ID);
  const related=eligible.filter(r=>{
   const g=geography.issues[r[0]];
   return g?.state==='merged'&&g.candidates[0]===ID
  });
  const near=c?eligible.filter(r=>r[5]!==ID&&!related.includes(r)).map(r=>[r,kmDist(c,[r[4],r[3]])]).sort((a,b)=>a[1]-b[1]).slice(0,3):[];
  const link=r=>h('a',{href:url+'&site='+r[0]},r[1]||labels(t)[r[2]]||r[2]);
  box.replaceChildren(h('p',null,info(t,access[ID])),h('strong',null,t('Xaritadagi chegara ichida','В границах карты','Inside the mapped boundary')+' · '+inside.length),h('ul',null,inside.map(r=>h('li',null,link(r)))),
  related.length>0&&h('section',{class:'care-merged'},h('strong',null,t('Qo‘shilgan hududdagi obyektlar','Объекты на присоединённой территории','Sites on merged territory')+' · '+related.length),
   h('ul',null,related.map(r=>h('li',null,link(r),' · ',h('a',{href:geography.issues[r[0]].url,translate:'no'},geography.issues[r[0]].decision))))),
  h('strong',null,t('+ Tashqarida, markazdan to‘g‘ri masofa','+ За границей, от центра по прямой','+ Outside, straight line from centre')),h('ul',null,near.map(([r,d])=>h('li',null,'+ ',link(r),' · '+d.toFixed(1)+' km'))));
 }).catch(()=>box.textContent=info(t));
 return card;
};
window.OMCare=async({h,t,lang,get,M,Q,norm,NAMES})=>{
 const {sites,access,stats,geography}=await load(get);
 const {issues,counts}=geography;
 const reasons={
  single:t('Bitta chegara','Одна граница','Single mapped boundary'),
  flagged:t('Chegara tekshirilmoqda','Граница на проверке','Boundary flagged for review'),
  multiple:t('Bir nechta chegara','Пересечение границ','Overlapping boundaries'),
  outside:t('Chegaralardan tashqarida','Вне границ','Outside mapped boundaries'),
  review:t('Tekshirish kerak','Нужна проверка','Needs review'),
  merged:t('Qo‘shilgan hudud','Присоединённая территория','Merged territory'),
  split:t('Bir necha voris mahalla','Несколько преемников','Multiple receiving mahallas'),
  unknown:t('Voris mahalla aniqlanmagan','Преемник не определён','Receiving mahalla unresolved')
 };
 const state=r=>issues[r[0]]?.state||'single';
 previous?.remove();
 const names=new Map(NAMES.map(([id,n,d])=>[id,[n,d]])),D=M.districts,R=M.regions;
 const region=d=>R[D[d]?.[1]],loc=r=>names.get(r[5])||[],lab=labels(t),kind=r=>lab[r[2]]?r[2]:'other';
 const colors={outpatient:'#125c55',clinic:'#2d5183',OShP:'#00675c',OP:'#20549e',MTP:'#69368d',hospital:'#992349',other:'#455969',QVP:'#725526',TTB:'#744535'};
 const all=t('Barcha hududlar','Все регионы','All regions'),any=t('Barcha tumanlar','Все районы','All districts');
 const opt=(v,s)=>h('option',{value:v},s),reg=h('select',{'aria-label':all},opt('',all),Object.keys(R).sort().map(k=>opt(k,R[k]))),dist=h('select',{'aria-label':any});
 const status=h('select',{'aria-label':t('Chegara holati','Статус границы','Boundary status')},
  opt('',t('Barcha chegaralar','Все границы','All boundary statuses')),
  Object.keys(reasons).filter(k=>counts[k]).map(k=>opt(k,reasons[k]+' · '+counts[k])));
 const query=t('Mahalla yoki muassasa','Махалля или учреждение','Mahalla or facility');
 const input=h('input',{type:'search',placeholder:query,'aria-label':query}),results=h('div'),count=h('p'),table=h('div',{style:'overflow:auto'}),canvas=h('div',{class:'care-map',style:'height:clamp(320px,55vh,620px);isolation:isolate'}),selection=h('section',{class:'care-selection',hidden:true,'aria-live':'polite'});
 const checks=Object.keys(lab).map(k=>h('input',{type:'checkbox',value:k,checked:!['TTB','QVP'].includes(k)}));
 const walk=h('select',{'aria-label':t('Piyoda','Пешком','Walking')},opt('',t('Piyoda · tajriba','Пешком · модель','Walking scenario')),Object.keys(stats).filter(d=>NAMES.some(([m,,code])=>code===d&&access[m])).map(d=>opt(d,D[d][0])));
 const legend=h('p');
 const root=document.getElementById('app'),ext=(url,s)=>h('a',{href:url,target:'_blank',rel:'noopener noreferrer'},s);
 root.classList.add('care-page');
 root.replaceChildren(h('h1',null,title(t)),h('details',{class:'care-intro'},h('summary',null,t('Ma’lumot haqida','О данных','About the data')),h('p',null,caution(t),' · 12.12.2026 · ',ext('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors · ODbL'))),
 h('section',{class:'om-card'},h('div',{style:'display:flex;flex-wrap:wrap;gap:8px'},input,reg,dist,status),h('small',null,t('Masalan, oilaviy poliklinika, OShP, QVP yoki tuman nomini kiriting. QVP eski nom bo‘lib, muassasa hozir ishlayotganini tasdiqlamaydi.','Поиск по названию, району, OShP или СВП. СВП — старое обозначение, работа не подтверждена.','Search by name, district, OShP or QVP. Legacy QVP names do not confirm current operation.')),results,
 h('div',{style:'display:flex;flex-wrap:wrap;gap:10px;margin-top:14px'},checks.map(el=>h('label',{style:'color:'+colors[el.value]},el,' '+lab[el.value]))),count,canvas,selection,h('details',{class:'care-advanced'},h('summary',null,t('Piyoda yo‘l tahlili','Анализ пеших маршрутов','Walking analysis')),walk,legend)),
 h('p',{class:'care-research-links'},h('a',{href:'/xarita?layer=health_map&lang='+lang},t('Ma’lumot bo‘shliqlari','Пробелы данных','Mapping gaps')),' · ',h('a',{href:'/tibbiyot?tab=official&lang='+lang},t('Rasmiy sonlar','Официальные данные','Official comparison'))),
 h('details',{class:'care-coverage om-research'},h('summary',null,t('Hudud bo‘yicha qamrov · batafsil','Охват по территории · подробнее','Geographic coverage · details')),h('p',null,t('B — nomi va manzili mos. Faqat chegarasi aniq nuqtalar. Jadval tur filtridan mustaqil.','B — совпадают название и адрес. Только однозначные границы. Таблица не зависит от типа.','B means name and address agree. Table includes all types with unambiguous boundaries.')),h('div',{class:'care-coverage-scroll',tabindex:'0',role:'region','aria-label':t('Hududlar jadvali','Таблица территорий','Geographic coverage table')},table)));
 for(const e of [reg,dist,input,status])e.style.cssText='max-width:100%;padding:9px;font:inherit';
 const map=previous=L.map(canvas,{touchZoom:true,dragging:true,zoomControl:false}).setView([41.4,64.6],5),group=L.layerGroup().addTo(map);
 L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:16,maxZoom:18,attribution:'© Esri, HERE, Garmin, © OpenStreetMap'}).addTo(map);
 L.control.zoom({position:'bottomright'}).addTo(map);
 const xy=r=>[r[3],r[4]],label=r=>r[1]||lab[kind(r)],place=d=>d?D[d][0]+' · '+region(d):'';
 function popup(r){
  const [i,n,k,y,x,m,address,b,date,old]=r,[mn,d]=loc(r);
  const issue=issues[i];
  const evidence=issue&&h('div',{class:'care-evidence'},h('b',null,reasons[issue.state]),
   issue.candidates.map(id=>h('div',null,h('a',{href:'/ochiq-mahalla/mahalla/'+id+'?lang='+lang},names.get(id)[0]+' · '+place(names.get(id)[1])))),
   issue.url&&ext(issue.url,h('span',{translate:'no'},issue.decision)));
  const src='https://www.openstreetmap.org/'+({n:'node',w:'way',r:'relation'})[i[0]]+'/'+i.slice(1);
  return h('div',null,h('strong',null,label(r)),h('div',null,lab[kind(r)],' · ',k),m?h('a',{href:'/ochiq-mahalla/mahalla/'+m+'?lang='+lang},mn+' · '+place(d)):t('Chegara noaniq','Граница неясна','Boundary unresolved'),
  evidence,h('div',null,address),old?h('div',null,t('Avval','Ранее','Formerly'),' · ',old):null,
  h('p',null,b?t('B · Manzil mos','B · Адрес совпадает','B · Address matches'):t('Joy tasdiqlanmagan','Место не проверено','Location unverified'),' · ',t('Faoliyati noma’lum','Работа неизвестна','Operation unknown')),
  ext(src,'OpenStreetMap · '+date),' · ',ext('https://yandex.uz/maps/?pt='+x+','+y+'&z=17','Yandex'),
  ['QVP','TTB'].includes(k)?null:h('p',null,ext('https://www.openstreetmap.org/directions?to='+y+'%2C'+x,t('Yo‘lni tekshirish','Проверить маршрут','Check route externally'))));
 }
 let visible=[];
 function showFacility(r){
  if(!matchMedia('(max-width:760px)').matches){L.popup({maxWidth:300,maxHeight:240}).setLatLng(xy(r)).setContent(popup(r)).openOn(map);return}
  map.closePopup();selection.hidden=false;
  const [i,n,k,y,x,m,address,b,date,old]=r,[mn,d]=loc(r);
  selection.replaceChildren(h('div',{class:'care-selection-head'},h('strong',null,label(r)),h('button',{type:'button','aria-label':t('Yopish','Закрыть','Close'),onclick:()=>{selection.hidden=true;selection.replaceChildren()}},'×')),
   h('p',null,lab[kind(r)],m?' · '+mn+' · '+place(d):''),address?h('p',null,address):null,
   h('small',null,b?t('Manzil mos. Faoliyati noma’lum.','Адрес совпадает. Работа неизвестна.','Address matches. Operation unknown.'):t('Joy va faoliyat tasdiqlanmagan.','Место и работа не подтверждены.','Location and operation unverified.')),
   h('div',{class:'care-selection-links'},ext('https://www.openstreetmap.org/?mlat='+y+'&mlon='+x+'#map=17/'+y+'/'+x,'OpenStreetMap'),ext('https://yandex.uz/maps/?pt='+x+','+y+'&z=17','Yandex')),
   h('details',null,h('summary',null,t('Batafsil ma’lumot','Подробнее','Details')),popup(r)));
 }
 function focus(r){map.setView(xy(r),16,{animate:false});showFacility(r)}
 function draw(){
  group.clearLayers();const grid=new Map(),z=map.getZoom();
  for(const r of visible){
   if(!map.getBounds().pad(.15).contains(xy(r)))continue;
   const p=map.project(xy(r)),key=z>=16?r[0]:Math.floor(p.x/48)+'_'+Math.floor(p.y/48);
   if(!grid.has(key))grid.set(key,[]);grid.get(key).push(r)
  }
  for(const rows of grid.values()){
   const r=rows[0],multi=rows.length>1,k=kind(r),color=multi?'#21364b':colors[k],text=multi?rows.length:({outpatient:'P',clinic:'K',other:'●',hospital:'H',QVP:'◇',TTB:'T',OP:'OP',MTP:'M',OShP:'O'})[k];
   const icon=L.divIcon({className:'om-care-dot',iconSize:[34,34],html:'<span style="display:grid;place-items:center;height:100%;border-radius:50%;border:2px solid white;color:white;font:bold 12px sans-serif;background:'+color+'">'+text+'</span>'});
   const bounds=L.latLngBounds(rows.map(xy)),marker=L.marker(multi?bounds.getCenter():xy(r),{icon,title:multi?String(text):label(r)}).addTo(group);
   if(multi)marker.on('click',()=>map.fitBounds(bounds,{maxZoom:16}));else marker.on('click',()=>showFacility(r))
  }
 }
 let layer;
 walk.onchange=async()=>{
  const code=walk.value;
  if(layer)map.removeLayer(layer);
  legend.textContent='';
  if(!code)return;
  reg.value=D[code][1];districts();dist.value=code;input.value='';refresh();
  try{
   const data=await get('/ochiq-mahalla/assets/boundaries/'+code.replaceAll('+','_')+'.json');
   if(code!==walk.value)return;
   legend.textContent=t('30 daqiqada yetish · jigarrang <50%, sariq 50–79%, yashil ≥80%, kulrang — noaniq. Nuqtalar soni rasmiy sondan ortiq.','За 30 минут · коричневый <50%, жёлтый 50–79%, зелёный ≥80%, серый — нет оценки. Точек больше официального числа.','Within 30 min · brown <50%, yellow 50–79%, teal ≥80%, grey unavailable. Mapped counts exceed official counts.')+' '+explanation(t);
   layer=L.geoJSON(data,{style:f=>{
    const a=access[f.properties.id];
    return {color:'#364552',weight:1,fillOpacity:.62,fillColor:!a?'#bbb':a[1]<50?'#a24921':a[1]<80?'#ffcd57':'#19786b'}
   },onEachFeature:(f,l)=>{const m=String(f.properties.id);l.bindPopup(()=>h('div',null,h('strong',null,names.get(m)?.[0]),h('p',null,info(t,access[m]))))}}).addTo(map);
   map.stop();map.fitBounds(layer.getBounds(),{animate:false});
  }catch(e){legend.textContent=info(t)}
 };
 function resetLayer(){walk.value='';walk.onchange()}
 function districts(){dist.replaceChildren(opt('',any),Object.keys(D).filter(d=>!reg.value||D[d][1]===reg.value).sort().map(d=>opt(d,D[d][0])))}
 const aliases={
  OP:'oilaviy poliklinika семейная поликлиника family polyclinic',
  OShP:'oilaviy shifokor punkti пункт семейного врача family doctor post',
  QVP:'qishloq vrachlik punkti qishloq vrach punkti свп сельский врачебный пункт',
  MTP:'mahalla tibbiyot punkti',QOP:'qishloq oilaviy poliklinikasi',MKTP:'ko‘p tarmoqli poliklinika',
  FAP:'feldsher akusherlik punkti',outpatient:'ambulatoriya амбулатория outpatient',
  clinic:'klinika клиника clinic',hospital:'shifoxona kasalxona больница hospital'
 };
 const searchIndex=new Map(sites.map(r=>{
  const areas=[loc(r),...(issues[r[0]]?.candidates||[]).map(id=>names.get(id))];
  const primary=['OP','OShP','MTP','QOP','MKTP','FAP','outpatient','clinic'].includes(r[2]);
  const text=norm([label(r),r[6],lab[kind(r)],aliases[r[2]],primary?'birlamchi tibbiy yordam':'',...areas.flatMap(([n,d])=>[n,place(d)])].join(' '));
  const code=norm(r[2]);
  const legacy=code===norm('QVP')||[norm('QVP'),norm('СВП')].some(k=>norm(label(r)).includes(k));
  return [r,{areas,text:legacy?text+' '+norm(aliases.QVP+' QVP'):text,code}]
 }));
 const words=q=>q.split(/\s+/).filter(Boolean);
 input.value=Q.get('q')||'';
 function enableLegacy(){
  const q=norm(input.value);
  if(words(q).includes(norm('QVP'))||words(q).includes(norm('СВП'))||q.includes(norm('qishloq vrach')))
   checks.find(e=>e.value==='QVP').checked=true
 }
 enableLegacy();
 function refresh(){
  map.closePopup();selection.hidden=true;selection.replaceChildren();
  const ok=d=>dist.value?d===dist.value:!reg.value||D[d]?.[1]===reg.value,q=norm(input.value.trim()),types=checks.filter(e=>e.checked).map(e=>e.value);
  const terms=words(q),op=norm('OP');
  visible=sites.filter(r=>{
   if(!types.includes(kind(r))||(status.value&&state(r)!==status.value))return false;
   const {areas,text,code}=searchIndex.get(r);
   return areas.some(a=>ok(a[1]))&&terms.every(w=>w===code||(w!==op&&text.includes(w)))
  });
  const matches=q?NAMES.filter(([m,n,d])=>ok(d)&&norm(n).includes(q)).slice(0,5):[];
  results.replaceChildren(...matches.map(([m,n,d])=>h('p',null,h('a',{href:'/ochiq-mahalla/mahalla/'+m+'?lang='+lang+'#tab=services'},n+' · '+place(d)),' — ',info(t,access[m]))),
  ...((q||status.value)?visible.slice(0,8).map(r=>h('button',{type:'button',onclick:()=>focus(r)},label(r)+' · '+(loc(r)[0]||r[0]))):[]));
  count.textContent=t('Xaritadagi yozuvlar','Объекты на карте','Mapped records')+' · '+visible.length+' · '+t('Filtrdagi chegara sonlari mamlakat bo‘yicha. Taxminiy mosliklar jadvalga kirmaydi.','Числа в фильтре границ даны по стране. Возможные совпадения исключены из таблицы.','Boundary filter counts are nationwide. Candidate matches are excluded from the table.');
  if(visible.length)map.fitBounds(visible.map(xy),{padding:[24,24],maxZoom:15,animate:false});draw();
  const sums={};
  for(const [d,a] of Object.entries(stats))if(ok(d)){
   const key=reg.value||dist.value?D[d][0]+' · '+d:region(d),s=sums[key]??=[0,0,0,0];
   s.forEach((v,j)=>s[j]+=a[j])
  }
  table.replaceChildren(h('table',null,h('thead',null,h('tr',null,[t('Hudud','Регион','Area'),t('Nuqtalar','Точки','Points'),t('Nuqtali mahallalar','С точками','With points'),t('Mahallalar','Махалли','Mahallas'),'B'].map(v=>h('th',null,v)))),h('tbody',null,Object.entries(sums).sort().map(([k,a])=>h('tr',null,[k,...a].map(v=>h('td',null,String(v))))))));
 }
 map.on('moveend',draw);reg.onchange=()=>{resetLayer();districts();refresh()};dist.onchange=()=>{resetLayer();refresh()};input.oninput=()=>{enableLegacy();refresh()};status.onchange=refresh;checks.forEach(e=>e.onchange=refresh);
 const m=Q.get('m'),r=sites.find(s=>s[0]===Q.get('site'));
 if(names.has(m)&&!r)reg.value=D[names.get(m)[1]][1];
 if(r){const cb=checks.find(e=>e.value===kind(r));if(cb)cb.checked=true}
 districts();if(reg.value)dist.value=names.get(m)[1];refresh();if(r&&visible.includes(r))focus(r);
};
})();
