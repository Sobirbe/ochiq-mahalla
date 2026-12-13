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
 const service=h('select',null,opt('school',t('Maktab','Школа','School')),opt('clinic',t('Ambulatoriya','Амбулатория','Outpatient clinic')));
 service.value=Q.get('service')==='clinic'?'clinic':'school';
 const radius=h('select',null,[1,2,3].map(x=>opt(x,x+' km')));
 if(['1','2','3'].includes(Q.get('km')))radius.value=Q.get('km');
 const mapEl=h('div',{class:'site-map'}),result=h('div',{class:'site-results','aria-live':'polite'}),place=h('h2'),notice=h('p'),legend=h('p');
 const action=(s,fn)=>h('button',{class:'om-btn',type:'button',onclick:fn},s);
 const pin=k=>action(k,()=>{active=k;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String('AB'[i]===k)))});
 const buttons=['A','B'].map(pin);
 let active='A',selected=null,points={},revision=0,requestId=0;
 const clear=action(t('Nuqtalarni o‘chirish','Убрать точки','Clear pins'),()=>{points={};buttons[0].click();draw()});
 root.replaceChildren(h('h1',null,title),
  h('p',null,t('Mahallani toping. Xaritada A joyni belgilang, keyin B ni tanlab ikkinchi joyni belgilang.','Найдите махаллю и отметьте точку A на карте. Выберите B и отметьте второе место.','Find a mahalla and tap the map to place A. Select B and tap again to compare a second site.')),
  h('div',{class:'lv-grid lv-controls'},h('div',{class:'site-search'},field(t('Mahalla','Махалля','Mahalla'),input),matches),field(t('Obyekt','Объект','Facility'),service),field(t('To‘g‘ri chiziq bo‘yicha radius','Радиус по прямой','Straight-line radius'),radius)),
  place,h('div',{class:'lv-links site-controls'},buttons,clear,action(t('Xarita markazini tanlash','Выбрать центр карты','Use map centre'),()=>setPin(map.getCenter())),
   action(t('Doiralarni ko‘rish','Показать круги','Fit circles'),()=>{
    const circles=Object.values(points).map(p=>p.toBounds(2000*Number(radius.value)));
    if(circles.length)map.fitBounds(circles.reduce((a,b)=>a.extend(b)),{padding:[12,12]})
   })),
  notice,legend,h('div',{class:'site-layout'},mapEl,result),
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
    const bits=data.getUint16(i*2,true);
    if(!bits)continue;
    const cell=[grid.north-(y*120+Math.floor(i/120)+.5)*grid.dy,grid.west+(x*120+i%120+.5)*grid.dx];
    if(distance(cell,p)>R)continue;
    const exp=bits>>10,weight=exp?(1+(bits&1023)/1024)*2**(exp-15):bits*2**-24;
    total+=weight;
    if(near.some(site=>distance(cell,site)<=R))covered+=weight;
    else if(other&&distance(cell,other)<=R)shared+=weight
   }
  }));
  return [Math.round(total),Math.round(total-covered),Math.round(shared)]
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
 function draw(){
  const token=++revision,R=+radius.value*1000,type=service.value;
  marks.clearLayers();result.replaceChildren();
  notice.textContent=t('Barcha yoshlar · taxminiy masofa, piyoda yo‘l emas. Xarita to‘liq bo‘lmasa, yangi qamrov ortiqcha baholanadi.','Все возрасты · по прямой, без расчёта маршрутов. Неполная карта завышает прирост.','All ages · straight-line proximity only. Missing facilities can inflate estimated gains.');
  legend.textContent='● '+t('Yaqindagi mavjud obyektlar','Ближайшие объекты','Mapped facilities nearby')+' · '+(type==='clinic'?'OpenStreetMap · '+t('qamrov cheklangan','неполные данные','incomplete coverage'):'Giga');
  const url=new URL(location.href);url.search=new URLSearchParams({lang,service:type,km:radius.value});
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
  if(!result.childElementCount)result.append(h('p',null,t('Nuqtani belgilang','Поставьте точку','Place a pin to estimate coverage.')));
  history.replaceState(null,'',url)
 }
 service.onchange=radius.onchange=draw;
 async function choose(r,restore=false){
  const ticket=++requestId;
  matches.replaceChildren();input.value=r[1];
  try{
   const data=await get('/assets/boundaries/'+r[2].replaceAll('+','_')+'.json');
   if(ticket!==requestId)return;
   const feature=data.features.find(f=>String(f.properties.id)===r[0]);
   area=L.geoJSON(feature,{color:'#176858',weight:2,fillOpacity:.08,interactive:false});
   bounds.clearLayers();area.addTo(bounds);map.fitBounds(area.getBounds(),{padding:[16,16],maxZoom:15});
   selected=r;place.replaceChildren(h('a',{href:'/mahalla/'+r[0]+'?lang='+lang},label(r)));points={};buttons[0].click();
   if(restore)for(const k of ['A','B']){
    const pair=(Q.get(k)||'').split(',').map(Number);
    if(pair.length===2&&pair.every(Number.isFinite)&&area.getBounds().pad(.5).contains(pair))points[k]=L.latLng(pair)
   }
   draw()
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
