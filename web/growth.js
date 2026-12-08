'use strict';
// Animated population growth for a mahalla, district, region or the country.
// Bars rise year by year (official years solid, projected years hatched) while a circle whose area follows the
// population grows beside a running counter. Plays once when it scrolls into view; Play replays it and the
// slider scrubs. With reduced motion the final state is shown at once.
(function(){
const NS='http://www.w3.org/2000/svg';
const S=(tag,a,...kids)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(a||{}))n.setAttribute(k,v);n.append(...kids);return n};
const E=(tag,a,...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(a||{})){if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v)}n.append(...kids.filter(x=>x!=null));return n};
const still=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
// opts: {years, values, official (last official year), title, t(uz,ru,en), num(v,d), place}
window.OMGrowth=function(o){
 const pts=o.years.map((y,i)=>[y,o.values[i]]).filter(p=>p[1]!=null&&isFinite(p[1]));
 if(pts.length<3)return null;
 const t=o.t,num=o.num,W=640,H=200,PAD=22,n=pts.length,bw=(W-PAD)/n,max=Math.max(...pts.map(p=>p[1]))*1.04;
 const first=pts[0],off=pts.filter(p=>p[0]<=o.official).at(-1)||pts[0],last=pts.at(-1);
 const defs=S('defs',null,S('pattern',{id:'omgHatch',width:'6',height:'6',patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'},S('rect',{width:'6',height:'6',fill:'#E7F0E4'}),S('line',{x1:'0',y1:'0',x2:'0',y2:'6',stroke:'#7FB08F','stroke-width':'3'})));
 const bars=pts.map(([y,v],i)=>{const h=v/max*(H-PAD),x=PAD+i*bw+bw*.12;
  const r=S('rect',{x:x.toFixed(1),y:String(H),width:(bw*.76).toFixed(1),height:'0',rx:'2',fill:y>o.official?'url(#omgHatch)':'#1F6B57',class:'omg-bar'});r.dataset.h=h.toFixed(1);
  r.append(S('title',null,y+': '+num(v,0)));return r});
 const ticks=pts.map(([y],i)=>i===0||i===n-1||y===o.official||(y%5===0&&Math.abs(y-o.official)>1)?S('text',{x:(PAD+i*bw+bw/2).toFixed(1),y:String(H+14),'text-anchor':'middle',class:'omg-tick'},String(y)):null).filter(Boolean);
 const split=pts.findIndex(p=>p[0]>o.official);
 const divider=split>0?S('g',null,S('line',{x1:(PAD+split*bw).toFixed(1),x2:(PAD+split*bw).toFixed(1),y1:'4',y2:String(H),class:'omg-split'}),S('text',{x:(PAD+split*bw+4).toFixed(1),y:'14',class:'omg-split-t'},t('Prognoz →','Прогноз →','Projection →'))):null;
 const svg=S('svg',{viewBox:`0 0 ${W} ${H+20}`,class:'omg-svg',role:'img','aria-label':o.title},defs,...bars,...ticks,divider||'');
 const ball=E('div',{class:'omg-ball'}),year=E('strong',{class:'omg-year'}),val=E('strong',{class:'omg-val'}),tag=E('span',{class:'omg-tag'}),delta=E('small',{class:'omg-delta'});
 const slider=E('input',{type:'range',min:'0',max:String(n-1),value:String(n-1),'aria-label':t('Yil','Год','Year'),class:'omg-slider'});
 const play=E('button',{type:'button',class:'om-btn om-btn-sm omg-play'},'▶ '+t('Ijro etish','Воспроизвести','Play'));
 const live=E('div',{class:'omg-now','aria-live':'polite'},year,val,tag,delta);
 const box=E('section',{class:'omg'},E('div',{class:'omg-head'},E('h2',null,o.title),play),
  E('div',{class:'omg-body'},E('div',{class:'omg-side'},E('div',{class:'omg-ballbox'},ball),live),E('div',{class:'omg-chart'},svg,slider)),
  E('p',{class:'omg-note'},t(`${first[0]}–${o.official}: rasmiy ma’lumot; ${o.official+1}–${last[0]}: prognoz (chiziqli to‘ldirilgan ustunlar).`,`${first[0]}–${o.official}: официальные данные; ${o.official+1}–${last[0]}: прогноз (заштрихованные столбцы).`,`${first[0]}–${o.official}: official data; ${o.official+1}–${last[0]}: projection (hatched bars).`)+(o.note?' '+o.note:'')));
 function show(k){
  bars.forEach((b,i)=>{const h=i<=k?+b.dataset.h:0;b.setAttribute('y',(H-h).toFixed(1));b.setAttribute('height',h.toFixed(1));b.classList.toggle('is-now',i===k)});
  const [y,v]=pts[k];year.textContent=String(y);val.textContent=num(v,0);
  tag.textContent=y>o.official?t('prognoz','прогноз','projection'):t('rasmiy','официально','official');tag.className='omg-tag'+(y>o.official?' is-proj':'');
  const d=100*(v/first[1]-1);delta.textContent=k?((d>=0?'+':'')+num(d,1)+'% '+t(`${first[0]}-yildan`,`с ${first[0]} г.`,`since ${first[0]}`)):'';
  const s=Math.sqrt(v/max);ball.style.transform=`scale(${(0.25+0.75*s).toFixed(3)})`;ball.classList.toggle('is-proj',y>o.official);
  slider.value=String(k)}
 let timer=null;
 function stop(){clearInterval(timer);timer=null;play.textContent='▶ '+t('Ijro etish','Воспроизвести','Play')}
 function run(){stop();let k=0;show(0);play.textContent='❚❚ '+t('To‘xtatish','Пауза','Pause');timer=setInterval(()=>{k++;if(k>=n){stop();return}show(k)},Math.max(120,4200/n))}
 play.addEventListener('click',()=>timer?stop():run());
 slider.addEventListener('input',()=>{stop();show(+slider.value)});
 show(n-1);
 if(!still()&&'IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();run()}},{threshold:.4});requestAnimationFrame(()=>io.observe(box))}
 return box;
};
})();
// Growth on the map: a column stands on each district (or region) and rises with its population year by year;
// its width also grows with the square root of population, so larger places look heavier as well as taller.
// The highlighted place is drawn in orange. Clicking a column opens that place.
// opts: {title, t, num, years, official, points:[{name, lat, lon, values, href, hi}]}
(function(){
const E=(tag,a,...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(a||{})){if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v)}n.append(...kids.filter(x=>x!=null));return n};
const leaflet=()=>window.L?Promise.resolve():new Promise((ok,err)=>{document.head.append(E('link',{rel:'stylesheet',href:'/assets/leaflet/leaflet.css'}));document.head.append(E('script',{src:'/assets/leaflet/leaflet.js',onload:ok,onerror:err}))});
window.OMGrowthMap=function(o){
 const t=o.t,num=o.num,ys=o.years,n=ys.length,pts=o.points.filter(p=>p.lat!=null&&p.values.some(v=>v!=null));
 if(pts.length<2)return null;
 const max=Math.max(...pts.flatMap(p=>p.values.filter(v=>v!=null))),HMAX=o.hmax||110;
 const mapEl=E('div',{class:'omgm-map',role:'img','aria-label':o.title});
 const year=E('strong',{class:'omgm-year'}),tag=E('span',{class:'omg-tag'}),hiVal=E('span',{class:'omgm-hi'});
 const slider=E('input',{type:'range',min:'0',max:String(n-1),value:String(n-1),'aria-label':t('Yil','Год','Year'),class:'omg-slider'});
 const play=E('button',{type:'button',class:'om-btn om-btn-sm omg-play'},'▶ '+t('Ijro etish','Воспроизвести','Play'));
 const box=E('section',{class:'omg omgm'},E('div',{class:'omg-head'},E('h2',null,o.title),play),
  E('div',{class:'omgm-bar-top'},year,tag,hiVal),mapEl,slider,
  E('p',{class:'omg-note'},t('Ustun balandligi — aholi soni, kengligi ham u bilan birga o‘sadi. Ustunni bosib, joy sahifasini oching.','Высота столбца — численность населения, ширина растёт вместе с ней. Нажмите на столбец, чтобы открыть страницу места.','Column height shows population, and its width grows with it. Click a column to open that place.')+' '+(o.note||'')));
 const cols=[];let k=n-1,timer=null;
 function show(i){k=i;const y=ys[i],proj=y>o.official;year.textContent=String(y);tag.textContent=proj?t('prognoz','прогноз','projection'):t('rasmiy','официально','official');tag.className='omg-tag'+(proj?' is-proj':'');
  for(const c of cols){const v=c.p.values[i];const r=v==null?0:v/max;c.bar.style.height=(r*HMAX).toFixed(1)+'px';c.bar.style.width=(6+11*Math.sqrt(r)).toFixed(1)+'px';c.bar.classList.toggle('is-proj',proj);c.val.textContent=v==null?'':num(v,0)}
  const hi=pts.find(p=>p.hi);hiVal.textContent=hi&&hi.values[i]!=null?hi.name+': '+num(hi.values[i],0):'';slider.value=String(i)}
 function stop(){clearInterval(timer);timer=null;play.textContent='▶ '+t('Ijro etish','Воспроизвести','Play')}
 function run(){stop();let i=0;show(0);play.textContent='❚❚ '+t('To‘xtatish','Пауза','Pause');timer=setInterval(()=>{i++;if(i>=n){stop();return}show(i)},Math.max(140,4500/n))}
 play.addEventListener('click',()=>timer?stop():run());slider.addEventListener('input',()=>{stop();show(+slider.value)});
 leaflet().then(()=>{
  const map=L.map(mapEl,{scrollWheelZoom:false,zoomControl:true,attributionControl:true});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:14,attribution:'© OpenStreetMap',opacity:.55}).addTo(map);
  for(const p of pts.slice().sort((a,b)=>b.lat-a.lat)){
   const bar=E('i',{class:'omgm-col'+(p.hi?' is-hi':'')}),val=E('b',{class:'omgm-val'});
   const html=E('div',{class:'omgm-pin'+(p.hi?' is-hi':'')},val,bar,E('span',{class:'omgm-name'},p.name));
   const m=L.marker([p.lat,p.lon],{icon:L.divIcon({className:'omgm-icon',html,iconSize:[0,0],iconAnchor:[0,0]}),title:p.name,zIndexOffset:p.hi?1000:0,keyboard:true}).addTo(map);
   if(p.href)m.on('click',()=>{location.href=p.href});
   cols.push({p,bar,val})}
  map.fitBounds(pts.map(p=>[p.lat,p.lon]),{padding:[40,40],maxZoom:o.maxZoom||9});
  show(n-1);
  const still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!still&&'IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();run()}},{threshold:.4});io.observe(box)}
 }).catch(()=>{mapEl.textContent=t('Xaritani yuklab bo‘lmadi.','Не удалось загрузить карту.','The map could not be loaded.')});
 return box;
};
})();
