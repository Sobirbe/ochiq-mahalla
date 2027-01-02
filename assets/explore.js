'use strict';
// Home-page map that walks Uzbekistan → region → district → mahalla (Dec 2026 redesign).
// Light by design: region and district outlines (atlas/outlines.json, ~80 KB gzipped) load with the map; a
// district's mahalla shapes (atlas/cached/<key>.json, ~5 KB) and the names list (~70 KB) load on first click.
// Leaflet is fetched only when the map comes near the screen, so the home page itself stays small.
// OMExplore.mount(element, {t, lang, num}).
(function(){
const ACCENT='#A3213D',INK='#1C2526';
let leafletP=null;
function leaflet(){
 return leafletP??=new Promise((ok,fail)=>{
  if(window.L)return ok(window.L);
  const css=document.createElement('link');css.rel='stylesheet';css.href='/ochiq-mahalla/assets/leaflet/leaflet.css';document.head.append(css);
  const js=document.createElement('script');js.src='/ochiq-mahalla/assets/leaflet/leaflet.js';js.onload=()=>ok(window.L);js.onerror=()=>{leafletP=null;fail(Error('leaflet'))};document.head.append(js)})}
const get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
function el(tag,attrs,...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v)}for(const c of kids.flat())if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n}
const latlngs=g=>g.map(r=>r.map(([x,y])=>[y,x]));

function mount(root,o){
 const {t,lang}=o,num=o.num||(v=>String(v));
 const crumbs=el('nav',{class:'om-ex-crumbs','aria-label':t('Xaritadagi joy','Место на карте','Place on the map')});
 const box=el('div',{class:'om-explore-map',role:'application','aria-label':t('Mahallalar xaritasi: hududni, keyin tumanni, keyin mahallani bosing','Карта махаллей: выберите регион, затем район, затем махаллю','Mahalla map: choose a region, then a district, then a mahalla')});
 const hint=el('p',{class:'om-ex-hint',role:'status','aria-live':'polite'},t('Hududni bosing.','Выберите регион.','Choose a region.'));
 const side=el('div',{class:'om-ex-list'});
 root.replaceChildren(crumbs,el('div',{class:'om-ex-body'},box,side),hint);
 let map,O,NAMES,layer,tip,level='country',cur={};
 const say=m=>{hint.textContent=m};
 function crumb(){
  const parts=[[t('O‘zbekiston','Узбекистан','Uzbekistan'),()=>country()]];
  if(cur.r)parts.push([cur.r.n,()=>region(cur.r)]);
  if(cur.d)parts.push([cur.d.n,null]);
  crumbs.replaceChildren(...parts.flatMap(([label,go],i)=>[i?el('span',{'aria-hidden':'true'},' › '):'',
   go&&i<parts.length-1?el('button',{type:'button',onclick:go},label):el('strong',{'aria-current':'location'},label)]));
 }
 function list(items,label,go){
  side.scrollTop=0;side.replaceChildren(el('h3',null,label),el('ul',null,items.map(x=>el('li',null,el('button',{type:'button',onclick:()=>go(x)},el('span',null,x.label),x.meta?el('small',null,x.meta):null))))) }
 function draw(features,style,hover,click,tipText){
  if(layer)layer.remove();
  layer=L.layerGroup().addTo(map);
  for(const f of features){
   const poly=L.polygon(f.g,style(f)).addTo(layer);
   poly.on('mouseover',()=>{poly.setStyle(hover);poly.bringToFront();if(tipText)poly.bindTooltip(tipText(f),{sticky:true,className:'om-ex-tip'}).openTooltip()});
   poly.on('mouseout',()=>poly.setStyle(style(f)));
   poly.on('click',e=>{L.DomEvent.stop(e);click(f,poly)});
  }
 }
 const base={color:'#2F4A63',weight:1.4,fillColor:'#7C9BB8',fillOpacity:.2},hot={weight:2.8,color:ACCENT,fillColor:ACCENT,fillOpacity:.28};
 const mcount=n=>t(`${num(n,0)} ta mahalla`,`махаллей: ${num(n,0)}`,`${num(n,0)} mahallas`);
 function country(){
  level='country';cur={};crumb();
  draw(O.regions.map(r=>({...r,g:r.g.map(x=>latlngs([x]))})),()=>base,hot,r=>region(O.regions.find(x=>x.k===r.k)),r=>r.n+' · '+mcount(r.m));
  map.fitBounds(layer.getLayers().reduce((b,l)=>b.extend(l.getBounds()),L.latLngBounds([])),{padding:[8,8]});
  list(O.regions.slice().sort((a,b)=>a.n.localeCompare(b.n)).map(r=>({...r,label:r.n,meta:mcount(r.m)})),t('Hududlar','Регионы','Regions'),region);
  say(t('Hududni bosing yoki ro‘yxatdan tanlang.','Выберите регион на карте или в списке.','Choose a region on the map or from the list.'));
 }
 function region(r){
  level='region';cur={r};crumb();
  const ds=O.districts.filter(d=>d.r===r.k);
  draw(ds.map(d=>({...d,g:d.g.map(x=>latlngs([x]))})),()=>base,hot,d=>district(O.districts.find(x=>x.c===d.c)),d=>d.n+' · '+mcount(d.m));
  map.flyToBounds(layer.getLayers().reduce((b,l)=>b.extend(l.getBounds()),L.latLngBounds([])),{padding:[10,10],duration:.5});
  list(ds.slice().sort((a,b)=>a.n.localeCompare(b.n)).map(d=>({...d,label:d.n,meta:mcount(d.m)})),t('Tumanlar va shaharlar','Районы и города','Districts and cities'),district);
  say(t('Tumanni bosing.','Выберите район.','Choose a district.'));
 }
 async function district(d){
  level='district';cur={r:O.regions.find(x=>x.k===d.r),d};crumb();
  say(t('Mahallalar yuklanmoqda…','Загружаем махалли…','Loading mahallas…'));
  try{
   const [rows,names,q]=await Promise.all([get('/ochiq-mahalla/assets/atlas/cached/'+d.k+'.json'),NAMES||(NAMES=get('/ochiq-mahalla/assets/atlas/names.json')),10000]);
   if(cur.d!==d)return;
   const nm=await names,feats=rows.map(([i,shape])=>({id:nm[i][0],n:nm[i][1],g:shape.map(poly=>poly.map(ring=>{let x=0,y=0;const out=[];for(let j=0;j<ring.length;j+=2){x+=ring[j];y+=ring[j+1];out.push([y/q,x/q])}return out}))}));
   draw(feats,()=>({...base,fillOpacity:.1,weight:1}),hot,(f,poly)=>open(f,poly),f=>f.n);
   map.flyToBounds(layer.getLayers().reduce((b,l)=>b.extend(l.getBounds()),L.latLngBounds([])),{padding:[10,10],duration:.5});
   list(feats.slice().sort((a,b)=>a.n.localeCompare(b.n)).map(f=>({...f,label:f.n})),t('Mahallalar','Махалли','Mahallas'),f=>{location.href=href(f)});
   say(t('Mahallani bosing — uning sahifasi ochiladi.','Нажмите на махаллю, чтобы открыть её страницу.','Click a mahalla to open its page.'));
  }catch{say(t('Mahallalarni yuklab bo‘lmadi. Qayta urinib ko‘ring.','Не удалось загрузить махалли. Попробуйте ещё раз.','Mahallas could not be loaded. Please try again.'))}
 }
 const href=f=>'/ochiq-mahalla/mahalla/'+encodeURIComponent(f.id)+'?lang='+lang;
 function open(f,poly){
  if(tip)tip.remove();
  tip=L.popup({className:'om-ex-pop',closeButton:true,autoPan:true}).setLatLng(poly.getCenter())
   .setContent(el('div',null,el('strong',null,f.n),el('a',{class:'om-btn om-btn-primary',href:href(f)},t('Mahalla sahifasini ochish →','Открыть страницу махалли →','Open the mahalla page →')))).openOn(map);
 }
 const start=async()=>{
  try{const [Lf,o]=await Promise.all([leaflet(),get('/ochiq-mahalla/assets/atlas/outlines.json')]);O=o;if(window.OMPlaces){for(const r of O.regions)r.n=OMPlaces.region(r.k,r.n,lang);for(const d of O.districts)d.n=OMPlaces.district(d.c,d.n,lang)}
   map=Lf.map(box,{zoomSnap:.25,scrollWheelZoom:false,minZoom:5,maxZoom:17,attributionControl:true});
   Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap · pdlpad/SOATO'}).addTo(map);
   map.on('focus click',()=>map.scrollWheelZoom.enable());
   country();
  }catch{say(t('Xaritani yuklab bo‘lmadi. Mahallani nomi bo‘yicha qidiring.','Карта не загрузилась. Найдите махаллю по названию.','The map could not be loaded. Search for the mahalla by name.'))}};
 if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();start()}},{rootMargin:'300px'});io.observe(root)}else start();
}
// The passport's question icons (24×24 line drawings), for the home page's preview of what each page answers.
const ICON={school:'<path d="M3 10.5 12 5l9 5.5"/><path d="M5 10v9h14v-9"/><path d="M10 19v-4.5h4V19"/><path d="M12 5V2.5h3"/>',
 health:'<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
 kids:'<circle cx="12" cy="6.5" r="2.5"/><path d="M7 21v-5l-2-3 4-3h6l4 3-2 3v5"/><path d="M10 21v-4h4v4"/>',
 ballot:'<path d="M4 11h16v9H4z"/><path d="M8 11V4h8v7"/><path d="m10 7.5 1.5 1.5L14 6.5"/><path d="M9 15h6"/>',
 fund:'<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 10v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4"/><path d="M5 14v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4"/>',
 people:'<circle cx="9" cy="8" r="3"/><path d="M3.5 20c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.6c3 .1 5 2.2 5 5.4"/>'};
function icon(name){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=ICON[name];return s}
window.OMExplore={mount,icon};
})();
