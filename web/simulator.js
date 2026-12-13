// Compare independent alternatives using the same population surface and baseline.
window.OMSite=async({h,t,num,lang,get,M,Q,norm,NAMES})=>{
 const [grid,schools,care]=await Promise.all(['grid/meta','atlas/schools','atlas/outpatient'].map(x=>get('/assets/'+x+'.json')));
 const root=document.getElementById('app'),tiles=new Set(grid.tiles),cache=new Map();
 const sites={school:schools.pts.map(p=>[p[1],p[0],p[5]]),clinic:care.map(p=>p.slice(0,3))};
 const label=r=>r[1]+' · '+M.districts[r[2]][0]+' · '+M.regions[M.districts[r[2]][1]];
 const index=NAMES.map(r=>[r,norm(label(r))]);
 const title=t('Yangi obyekt uchun joy tanlash','Сравнить места для нового объекта','Compare proposed sites');
 document.title=title+' · Ochiq Mahalla';
 const field=(s,x)=>h('label',null,s,x),opt=(v,s)=>h('option',{value:v},s);
 const input=h('input',{type:'search',placeholder:'Gultepa',autocomplete:'off'}),matches=h('div',{class:'site-matches'});
 const service=h('select',null,opt('school',t('Maktab','Школа','School')),opt('clinic',t('Poliklinika yoki tibbiyot punkti','Амбулатория','Outpatient clinic')));
 service.value=Q.get('service')==='clinic'?'clinic':'school';
 const radius=h('select',null,[1,2,3].map(x=>opt(x,x+' km')));
 if(['1','2','3'].includes(Q.get('km')))radius.value=Q.get('km');
 const mapEl=h('div',{class:'site-map'}),result=h('div',{class:'site-results','aria-live':'polite'}),place=h('h2'),notice=h('p'),legend=h('p');
 const action=(s,fn)=>h('button',{class:'om-btn',type:'button',onclick:fn},s);
 const pin=k=>action(k,()=>{active=k;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String('AB'[i]===k)))});
 const buttons=['A','B'].map(pin);
 let active='A',selected=null,points={},revision=0,requestId=0;
 const clear=action(t('Nuqtalarni o‘chirish','Убрать точки','Clear pins'),()=>{points={};buttons[0].click();draw()});
 const local=h('section',{id:'site-local','aria-live':'polite'});
 const automatic=action(t('Qamrovni oshiradigan joylarni topish','Подобрать точки для расширения охвата','Find sites to expand coverage'),suggest);
 root.replaceChildren(h('h1',null,title),
  h('p',null,t('Mahallani toping. Joylarni avtomatik tanlang yoki xaritada A joyni belgilang, keyin B ni tanlab ikkinchi joyni belgilang.','Выберите автоматический подбор или отметьте точку A на карте. Выберите B и отметьте второе место.','Find a mahalla. Use the automatic search or tap the map to place A. Select B and tap again to compare a second site.')),
  h('div',{class:'lv-grid lv-controls'},h('div',{class:'site-search'},field(t('Mahalla','Махалля','Mahalla'),input),matches),field(t('Obyekt','Объект','Facility'),service),field(t('To‘g‘ri chiziq bo‘yicha radius','Радиус по прямой','Straight-line radius'),radius)),
  place,h('div',{class:'lv-links site-controls'},automatic,buttons,clear,action(t('Xarita markazini tanlash','Выбрать центр карты','Use map centre'),()=>setPin(map.getCenter())),
   action(t('Doiralarni ko‘rish','Показать круги','Fit circles'),()=>{
    const circles=Object.values(points).map(p=>p.toBounds(2000*Number(radius.value)));
    if(circles.length)map.fitBounds(circles.reduce((a,b)=>a.extend(b)),{padding:[12,12]})
   })),
  notice,local,legend,h('div',{class:'site-layout'},mapEl,result),
  h('details',{class:'lv-more'},h('summary',null,t('Hisoblash usuli va cheklovlar','Метод и ограничения','Method and limitations')),
   h('p',null,t('WorldPop 2026 · 100 m li 2×2 kataklar yig‘indisi. Markazi doira ichidagi kataklar barcha yoshlar va qo‘shni mahallalarni ham qamraydi. Har bir variant alohida.','WorldPop 2026 · сумма блоков 2×2 ячеек по 100 м. Учитываются центры ячеек в круге, все возрасты и соседние махалли. Варианты независимы.','WorldPop 2026 · groups of 2×2 nominal 100 m cells. Counts include all ages and neighbouring mahallas when cell centres fall in the circle. A and B are independent alternatives.')),
   h('p',null,t('Har bir katak uchun shu radiusda mavjud obyekt qidiriladi. Xarita to‘liq bo‘lmasa, yangi qamrov oshirib baholanadi. Yo‘llar, to‘siqlar, sig‘im va chegaradan o‘tish hisobga olinmagan.','Для каждой ячейки ищем объект в том же радиусе. Пробелы карты завышают прирост. Дороги, преграды, вместимость и границы не учтены.','Each cell is checked for an existing facility within the same radius. Missing sites inflate estimated gains. Roads, barriers, capacity and border crossings are ignored.')),
   h('a',{href:'https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/'},'WorldPop R2025A · 2026'), ' · Giga · © OpenStreetMap'));
 buttons[0].click();
 const map=L.map(mapEl,{preferCanvas:true}).setView([41.3,64.5],5);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(map);
 const bounds=L.layerGroup().addTo(map),marks=L.layerGroup().addTo(map);
 const colors={A:'#a11c45',B:'#254fc3'};
 const distance=(a,b)=>map.distance(a,b);
 function tile(key){
  if(!cache.has(key))cache.set(key,fetch('/assets/grid/'+key+'.bin').then(async r=>{
   if(!r.ok)throw Error(key);
   const buf=await r.arrayBuffer();
   if(buf.byteLength!==28800)throw Error(key);
   return new DataView(buf)
  }).catch(e=>{cache.delete(key);throw e}));
  return cache.get(key)
 }
 const centre=(x,y,i)=>[grid.north-(y*120+Math.floor(i/120)+.5)*grid.dy,grid.west+(x*120+i%120+.5)*grid.dx];
 function population(data,i){
  const bits=data.getUint16(i*2,true),exp=bits>>10;
  if(exp>=31)throw Error('Invalid population cell');
  return exp?(1+(bits&1023)/1024)*2**(exp-15):bits*2**-24
 }
 async function estimate(p,R,near,other){
  const cx=(p.lng-grid.west)/grid.dx,cy=(grid.north-p.lat)/grid.dy;
  const keys=[];
  // 30 cells on either side exceeds 3 km anywhere in Uzbekistan.
  for(let x=Math.floor((cx-30)/120);x<=Math.floor((cx+30)/120);x++)
   for(let y=Math.floor((cy-30)/120);y<=Math.floor((cy+30)/120);y++)
    if(tiles.has(x+'_'+y))keys.push([x,y]);
  let total=0,covered=0,shared=0;
  await Promise.all(keys.map(async([x,y])=>{
   const data=await tile(x+'_'+y);
   for(let i=0;i<14400;i++){
    const cell=centre(x,y,i),weight=population(data,i);
    if(!weight||distance(cell,p)>R)continue;
    total+=weight;
    if(near.some(site=>distance(cell,site)<=R))covered+=weight;
    else if(other&&distance(cell,other)<=R)shared+=weight
   }
  }));
  return [Math.round(total),Math.round(total-covered),Math.round(shared)]
 }
 // Only count WorldPop cell centres in the selected polygon, including holes and islands.
 function inside([y,x],polygons){
  return polygons.some(rings=>{
   let hit=false;
   for(const ring of rings){
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
     const [a,b]=ring[i],[c,d]=ring[j];
     if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))hit=!hit
    }
   }
   return hit
  })
 }
 let geometry,investment;
 async function suggest(){
  if(!selected)return input.focus();
  points={};draw(true);
  const token=++revision,type=service.value,R=+radius.value*1000;
  const stale=()=>revision!==token;
  const unavailable=t('Mahalla bo‘yicha hisoblash uchun ma’lumot yetarli emas.','Недостаточно данных для расчёта по махалле.','Insufficient data for a local estimate.');
  local.replaceChildren(t('Aholi joylashuvi o‘rganilmoqda…','Идёт расчёт…','Checking population locations…'));
  try{
   investment??=get('/assets/atlas/investment.json').catch(e=>{investment=null;throw e});
   const rows=(await investment).rows;
   if(stale())return;
   const row=rows.find(r=>r[0]===selected[0]);
   if(!row||row[12]||!row[3])return local.replaceChildren(unavailable);
   const box=area.getBounds(),polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
   const col=x=>Math.floor((x-grid.west)/(grid.dx*120)),line=y=>Math.floor((grid.north-y)/(grid.dy*120));
   const keys=[];
   for(let x=col(box.getWest());x<=col(box.getEast());x++)
    for(let y=line(box.getNorth());y<=line(box.getSouth());y++)
     if(tiles.has(x+'_'+y))keys.push([x,y]);
   if(keys.length>36)return local.replaceChildren(t('Hudud juda katta. Nuqtalarni qo‘lda tanlang.','Большая территория. Укажите точки вручную.','Area too large for automatic search. Place pins manually.'));
   const cells=[];
   for(const [x,y] of keys){
    const data=await tile(x+'_'+y);
    if(stale())return;
    for(let i=0;i<14400;i++){
     const w=population(data,i);
     if(!w)continue;
     const p=centre(x,y,i);
     if(!box.contains(p)||!inside(p,polys))continue;
     cells.push({p,w})
    }
   }
   const sum=list=>list.reduce((n,c)=>n+c.w,0);
   const total=sum(cells);
   if(total<1)return local.replaceChildren(unavailable);
   const nearby=sites[type].filter(([y,x])=>y>=box.getSouth()-.06&&y<=box.getNorth()+.06&&x>=box.getWest()-.09&&x<=box.getEast()+.09);
   const outside=cells.filter(c=>!nearby.some(s=>distance(s,c.p)<=R));
   // Use the same baseline guard as the manual simulator for each candidate.
   const possible=cells.filter(c=>nearby.some(s=>distance(s,c.p)<=2*R));
   if(!possible.length&&type==='clinic'&&care.length){
    const centre=box.getCenter();
    const [y,x,name,id]=care.reduce((a,b)=>distance(centre,a.slice(0,2))<=distance(centre,b.slice(0,2))?a:b);
    const target=L.latLng(y,x);
    const title=name||service.selectedOptions[0].textContent;
    L.circleMarker(target,{radius:8,color:'#165f51',fillOpacity:1}).bindTooltip(h('span',null,title),{permanent:true,direction:'top'}).addTo(marks);
    map.fitBounds(L.latLngBounds(box.getSouthWest(),box.getNorthEast()).extend(target),{padding:[42,42]});
    local.replaceChildren(h('p',null,t('Yaqin atrofda hisoblash uchun yetarli ma’lumot yo‘q. Hisobga kiritilgan muassasalar orasida mahalla xaritasining markaziga eng yaqini','Недостаточно данных для расчёта. Ближайшая точка к центру карты махалли','Insufficient data for an estimate. Closest site in the model to the mahalla map centre')),
     h('a',{href:'/tibbiyot?lang='+lang+'&site='+encodeURIComponent(id)},title),' · '+num(distance(centre,target)/1000,1)+' km · '+t('to‘g‘ri chiziq bo‘yicha','по прямой','straight line'));
    return
   }
   if(!possible.length)return local.replaceChildren(t('Yaqin atrofdagi mavjud obyektlar xaritada topilmadi. Qo‘shimcha qamrovni hisoblab bo‘lmaydi.','Нет нанесённых объектов рядом. Прирост не оценён.','No nearby mapped facilities to establish a baseline. Additional reach withheld.'));
   const sample=Math.min(160,possible.length);
   const candidates=Array.from({length:sample},(_,i)=>{
    const [y,x]=possible[Math.floor((i+.5)*possible.length/sample)].p;
    return L.latLng(+y.toFixed(6),+x.toFixed(6))
   });
   async function best(pool){
    let winner=null,gain=0;
    for(let i=0;i<candidates.length;i++){
     if(i%16===0){await new Promise(resolve=>setTimeout(resolve,0));if(stale())return}
     const p=candidates[i],value=sum(pool.filter(c=>distance(c.p,p)<=R));
     if(value>gain){winner=p;gain=value}
    }
    return winner
   }
   const A=await best(outside);
   if(stale())return;
   const rest=A?outside.filter(c=>distance(c.p,A)>R):outside;
   const B=rest.length&&A?await best(rest):null;
   if(stale())return;
   const remaining=B?rest.filter(c=>distance(c.p,B)>R):rest;
   points=A?(B?{A,B}:{A}):{};
   draw(true);
   const n=sum(outside),a=n-sum(rest),both=n-sum(remaining);
   const metric=(name,value)=>h('div',{class:'lv-cell'},name,h('strong',null,'≈ '+num(value,0)));
   local.replaceChildren(h('h3',null,row[1]+' · '+t('Faqat shu mahalla aholisi','Только жители этой махалли','Selected mahalla residents only')+' · '+radius.value+' km'),
    h('div',{class:'lv-grid'},
     metric(t('Hozir radiusdan tashqarida','Сейчас вне радиуса','Outside radius today'),n),
     metric(t('A bilan qo‘shimcha qamrov','Новый охват A','Newly reached by A'),a),
     B&&metric(t('B yana qamrab oladi','Дополнительно B','Extra reach from B'),both-a),
     metric(t('Radiusdan tashqarida qoladi','Останутся вне радиуса','Still outside radius'),n-both)),
    A?h('p',null,t('Jami qo‘shimcha qamrov','Общий прирост','Total additional reach')+' ≈ '+num(both,0)+' / '+num(total,0)+' · '+t('barcha yoshlar','все возрасты','all ages')):
     h('p',null,t('Tekshirilgan joylarda qo‘shimcha qamrov aniqlanmadi.','Проверенные точки не увеличивают охват.','No gain found at the tested sites.')),
    Math.abs(total-row[3])/row[3]>.2&&h('p',{class:'om-note'},t('Ikki manbadagi aholi soni 20 foizdan ko‘proq farq qiladi. Natija dastlabki baho. Joyida tekshirish zarur.','Расхождение с профилем превышает 20%. Оценка предварительная, нужна проверка на месте.','Grid population differs from the profile by over 20%. Treat counts as preliminary and verify locally.')),
    A&&type==='school'&&row[5]>0&&h('p',null,t('7–13 yoshdagi bolalar mahalla aholisi orasida bir tekis taqsimlangan deb olinsa, qo‘shimcha qamrov','При равномерной доле детей 7–13 лет дополнительный охват','Estimated additional children aged 7–13 assuming a uniform age share')+' ≈ '+num(both*row[5]/row[3],0)+' · '+num(100*row[5]/row[3],1)+'%'),
    B&&h('p',null,t('Faqat B tanlansa','Только B без A','B as a standalone site')+' ≈ '+num(sum(outside.filter(c=>distance(c.p,B)<=R)),0)),
    h('small',null,t('Hisobda WorldPop kataklaridagi aholi soni ishlatildi. Mahalla profilidagi aholi bahosi','Использована сетка WorldPop. Оценка населения в профиле','Counts use WorldPop grid cells. Separate profile population estimate')+' · '+num(row[3],0)),h('br'),
    h('small',null,t('Tekshirilgan nuqtalar','Проверено точек','Sites tested')+' · '+sample+' / '+possible.length+' · WorldPop 2026'),
    A&&h('p',null,t('A eng ko‘p aholini qamrab olgan variant. B faqat A dan tashqarida qolganlar uchun tanlanadi. Aholi yashaydigan kataklardan mavjud obyektgacha masofa ikki radiusdan oshmaganlari tanlab tekshirildi. Yer ajratish imkoniyati va piyoda yo‘llarni joyida tekshiring.',
     'A даёт наибольший прирост среди проверенных точек. B выбирается для оставшихся жителей. Выборка из населённых ячеек в пределах двух радиусов от нанесённых объектов. Проверьте землю и маршруты на месте.',
     'A maximises reach among tested locations. B targets residents still outside A. We sample inhabited cell centres within two radii of mapped facilities. Check land availability and walking routes on site.')),
    type==='clinic'&&h('b',null,t('Xarita to‘liq bo‘lmasligi mumkin. Shifokorlar soni va qabul vaqtini tekshiring.','Карта может быть неполной. Проверьте штат и часы приёма.','Mapping may be incomplete. Verify staffing and opening hours.')),
    h('h3',null,t('Quyida qo‘shni mahallalar aholisi ham hisobga olinadi','Ниже учтены и соседние махалли','Results below include neighbouring mahallas')));
  }catch{if(!stale())local.replaceChildren(unavailable)}
 }
 function setPin(p){
  if(!selected)return input.focus();
  if(!area.getBounds().pad(.5).contains(p)){
   notice.textContent=t('Tanlangan hududga yaqinroq joyni tanlang.','Выберите место ближе к махалле.','Choose a point closer to the selected mahalla.');return
  }
  points[active]=L.latLng(+p.lat.toFixed(6),+p.lng.toFixed(6));draw()
 }
 map.on('click',e=>setPin(e.latlng));
 let area;
 function draw(auto=false){
  if(auto!==true)local.replaceChildren();
  automatic.disabled=!selected;
  const token=++revision,R=+radius.value*1000,type=service.value;
  marks.clearLayers();result.replaceChildren();
  notice.textContent=t('Barcha yoshlar · taxminiy masofa, piyoda yo‘l emas. Xarita to‘liq bo‘lmasa, yangi qamrov ortiqcha baholanadi.','Все возрасты · по прямой, без расчёта маршрутов. Неполная карта завышает прирост.','All ages · straight-line proximity only. Missing facilities can inflate estimated gains.');
  legend.textContent='● '+t('Yaqindagi mavjud obyektlar','Ближайшие объекты','Mapped facilities nearby')+' · '+(type==='clinic'?'OpenStreetMap · '+t('qamrov cheklangan','неполные данные','incomplete coverage'):'Giga');
  const url=new URL(location.href);url.search=new URLSearchParams({lang,service:type,km:radius.value});
  if(auto===true)url.searchParams.set('auto','1');
  if(selected)url.searchParams.set('m',selected[0]);
  const estimates={};
  function compare(){
   if(!estimates.A||!estimates.B)return;
   const [a,b]=[estimates.A,estimates.B];
   const panel=h('section',{class:'lv-cell site-comparison',style:'grid-column:1/-1;background:#e2efea'});
   result.prepend(panel);
   if(!a.valid||!b.valid){
    panel.append(t('Ikkala joy uchun ham aholi va mavjud obyektlar haqida ma’lumot kerak.','Для сравнения нужны данные о жителях и объектах для обеих точек.','Both sites need population and nearby facility data for comparison.'));
    return
   }
   const shared=Math.min(a.shared,a.gain,b.gain);
   const both=a.gain+b.gain-shared;
   const line=(label,n)=>h('div',null,label+' ≈ ',h('b',null,num(n,0)));
   const delta=Math.abs(a.gain-b.gain);
   panel.append(h('b',null,t('Qo‘shimcha qamrov · barcha yoshlar','Дополнительный охват · все возрасты','Additional reach · all ages')),
    h('strong',null,'A + B ≈ '+num(both,0)),
    h('div',null,delta?(a.gain>b.gain?'A':'B')+' · '+t('ko‘proq aholi','больше жителей','more residents')+' ≈ '+num(delta,0):
     t('Ikkala variant teng','Одинаковый охват','Equal estimated reach')),
    line('A',a.gain),line('B',b.gain),
    line(t('Faqat A','Только A','A only'),a.gain-shared),
    line(t('Faqat B','Только B','B only'),b.gain-shared),
    line(t('Ikkalasiga ham yaqin','Рядом с обеими точками','Near both'),shared),
    h('small',null,t('Umumiy qism bir marta hisoblanadi. Qo‘shni mahallalar ham kiradi. Sig‘im va piyoda yo‘llar hisobga olinmaydi.',
     'Пересечение учтено один раз. Включены соседние махалли. Вместимость и пешие маршруты не учтены.',
     'Overlapping areas count once. Includes neighbouring mahallas. Capacity and walking routes are excluded.')))
  }
  const drawn=new Set();
  for(const key of ['A','B']){
   const p=points[key];if(!p)continue;
   url.searchParams.set(key,p.lat.toFixed(6)+','+p.lng.toFixed(6));
   const near=sites[type].filter(s=>distance(p,s)<=2*R);
   for(const site of near)if(!drawn.has(site)){
    drawn.add(site);
    L.circleMarker(site,{radius:5,color:'#fff',weight:1,fillColor:'#163f39',fillOpacity:1}).bindTooltip(h('span',null,site[2]||service.selectedOptions[0].textContent)).addTo(marks)
   }
   L.circle(p,{radius:R,color:colors[key],weight:2,fillOpacity:.08,interactive:false}).addTo(marks);
   L.circleMarker(p,{radius:7,color:colors[key],fillOpacity:1,interactive:false}).bindTooltip(key,{permanent:true,direction:'top'}).addTo(marks);
   const card=h('article',{class:'lv-cell',style:'border-top:4px solid '+colors[key]},key+' …');result.append(card);
   estimate(p,R,near,key==="A"?points.B:null).then(([total,gain,shared])=>{
    if(token!==revision)return;
    estimates[key]={gain,shared,valid:total>0&&near.length>0};
    compare();
    if(!near.length){
     card.replaceChildren(h('b',null,key+' · '+p.lat.toFixed(5)+', '+p.lng.toFixed(5)),
      h('strong',null,total?'≈ '+num(total,0):'—'),
      h('span',null,t('Doiradagi aholi','Жители в круге','Residents inside circle')),
      h('p',null,t('Ikki radius ichida obyekt xaritada topilmadi. Qo‘shimcha qamrov hisoblanmadi.','В пределах двух радиусов объекты не нанесены. Прирост не рассчитан.','No facility mapped within twice the radius. Additional coverage withheld.')));
     return
    }
    card.replaceChildren(h('b',null,key+' · '+p.lat.toFixed(5)+', '+p.lng.toFixed(5)),
     total?h('strong',null,'≈ '+num(gain,0)):null,
     total?t('Shu radiusda mavjud obyekt bo‘lmagan aholi','Жители без объекта в таком радиусе','Residents without a mapped facility this close'):t('Kataklarda aholi aniqlanmadi','Население в ячейках не выявлено','No populated cells detected'),
     total>0&&h('p',null,t('Doiradagi aholi','В круге','Inside circle')+' ≈ '+num(total,0),h('br'),t('Mavjud obyekt yaqinida','Уже рядом с объектом','Already near a facility')+' ≈ '+num(total-gain,0)))
   }).catch(()=>{if(token===revision)card.textContent=t('Ma’lumot yuklanmadi','Данные не загрузились','Grid unavailable')})
  }
  if(auto!==true&&!result.childElementCount)result.append(h('p',null,t('Nuqtani belgilang','Поставьте точку','Place a pin to estimate coverage.')));
  history.replaceState(null,'',url)
 }
 service.onchange=radius.onchange=()=>new URL(location.href).searchParams.has('auto')?suggest():draw();
 async function choose(r,restore=false){
  const ticket=++requestId;
  revision++;
  selected=null;points={};automatic.disabled=true;local.replaceChildren();result.replaceChildren();marks.clearLayers();bounds.clearLayers();place.replaceChildren();
  matches.replaceChildren();input.value=r[1];
  try{
   const data=await get('/assets/boundaries/'+r[2].replaceAll('+','_')+'.json');
   if(ticket!==requestId)return;
   const feature=data.features.find(f=>String(f.properties.id)===r[0]);
   geometry=feature.geometry;
   area=L.geoJSON(feature,{color:'#176858',weight:2,fillOpacity:.08,interactive:false});
   bounds.clearLayers();area.addTo(bounds);map.fitBounds(area.getBounds(),{padding:[16,16],maxZoom:15});
   selected=r;place.replaceChildren(h('a',{href:'/mahalla/'+r[0]+'?lang='+lang},label(r)));points={};buttons[0].click();
   if(restore)for(const k of ['A','B']){
    const pair=(Q.get(k)||'').split(',').map(Number);
    if(pair.length===2&&pair.every(Number.isFinite)&&area.getBounds().pad(.5).contains(pair))points[k]=L.latLng(pair)
   }
   draw();
   if(restore&&Q.get('auto')==='1')await suggest()
  }catch{notice.textContent=t('Chegara yuklanmadi','Граница недоступна','Boundary unavailable')}
 }
 input.oninput=()=>{
  const words=norm(input.value.trim()).split(/\s+/);
  const found=input.value.trim()?index.filter(([,s])=>words.every(w=>s.includes(w))).slice(0,30):[];
  matches.replaceChildren(...found.map(([r])=>action(label(r),()=>choose(r))));
  if(!found.length&&input.value.trim())matches.textContent=t('Topilmadi','Нет результатов','No results')
 };
 input.onkeydown=e=>{if(e.key==='Escape')matches.replaceChildren();if(e.key==='Enter')matches.querySelector('button')?.click()};
 const initial=NAMES.find(x=>x[0]===Q.get('m'));
 if(initial)await choose(initial,true);else draw()
};
