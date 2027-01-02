// GitHub Pages version of the passport PDF. There is no server, so the A4 sheet is laid out in the browser with the same
// parts and wording as pdf_passport.py (assets/printdata.json is written from it), and saved with the browser's print.
(function(){
'use strict';
const h=(tag,cls,...kids)=>{const n=document.createElement(tag);if(cls)n.className=cls;for(const k of kids.flat(Infinity))if(k!=null&&k!==false)n.append(k);return n};
const json=url=>fetch(url).then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)});
const SCHOOL_C='#C62828',KG_C='#6A4CE2',HCOL={family:'#1E7A5A',doctors:'#4E9E7E',clinic:'#3A7DBE',hospital:'#1F4E8C',specialist:'#7A7F87'};
const TILES={map:['https://tile.openstreetmap.org/{z}/{x}/{y}.png','© OpenStreetMap contributors'],
 sat:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}','Imagery © Esri, Maxar, Earthstar Geographics']};
const merc=(lon,lat,z)=>{const n=256*2**z,s=Math.sin(Math.max(-85,Math.min(85,lat))*Math.PI/180);return [(lon+180)/360*n,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n]};
const tile=url=>new Promise(done=>{const img=new Image(),t=setTimeout(()=>done(null),9000);img.crossOrigin='anonymous';
 img.onload=()=>{clearTimeout(t);done(img)};img.onerror=()=>{clearTimeout(t);done(null)};img.src=url});

function icon(g,X,Y,kind,color,size){const r=size/2;g.fillStyle=color;g.strokeStyle='#fff';g.lineWidth=.8;
 g.beginPath();g.roundRect?g.roundRect(X-r,Y-r,size,size,size*.22):g.rect(X-r,Y-r,size,size);g.fill();g.stroke();g.fillStyle='#fff';
 if(kind==='s'){g.beginPath();g.moveTo(X-r*.62,Y-r*.02);g.lineTo(X,Y-r*.62);g.lineTo(X+r*.62,Y-r*.02);g.fill();g.fillRect(X-r*.42,Y-r*.05,r*.84,r*.6)}
 else if(kind==='h'){g.fillRect(X-r*.16,Y-r*.58,r*.32,r*1.16);g.fillRect(X-r*.58,Y-r*.16,r*1.16,r*.32)}
 else{g.beginPath();g.arc(X,Y-r*.34,r*.24,0,7);g.fill();g.beginPath();g.moveTo(X-r*.42,Y+r*.6);g.lineTo(X-r*.26,Y-r*.04);g.lineTo(X+r*.26,Y-r*.04);g.lineTo(X+r*.42,Y+r*.6);g.fill()}}

// One map panel, as mahalla_map() draws it. Sizes are in points; the canvas is three times larger for sharp printing.
async function panel(kind,feats,mid,near){
 const w=255.6,hgt=300,cv=document.createElement('canvas');cv.width=w*3;cv.height=hgt*3;const g=cv.getContext('2d');g.scale(3,3);
 const polys=f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
 const extent=f=>{const p=polys(f).flatMap(x=>x[0]),x=p.map(q=>q[0]),y=p.map(q=>q[1]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]};
 const me=feats.find(f=>String(f.properties.id)===mid);if(!me)return null;
 const [lon0,lat0,lon1,lat1]=extent(me),k=Math.cos((lat0+lat1)/2*Math.PI/180),span=Math.max(lon1-lon0,(lat1-lat0)/k*(w/hgt),.012),
  cx=(lon0+lon1)/2,cy=(lat0+lat1)/2,hw=span*.62,hh=hw*k*(hgt/w),box=[cx-hw,cy-hh,cx+hw,cy+hh];
 let z=17,a,b;for(;;z--){a=merc(box[0],box[3],z);b=merc(box[2],box[1],z);if(z<=5||(b[0]-a[0]<=w*2.1&&b[1]-a[1]<=hgt*2.1))break}
 const [ox,oy]=a,scale=(b[0]-ox)/w,XY=(lon,lat)=>{const m=merc(lon,lat,z);return [(m[0]-ox)/scale,(m[1]-oy)/scale]};
 g.fillStyle='#E8E3D6';g.fillRect(0,0,w,hgt);
 const jobs=[];for(let tx=Math.floor(ox/256);tx<=Math.floor(b[0]/256);tx++)for(let ty=Math.floor(oy/256);ty<=Math.floor(b[1]/256);ty++)
  jobs.push(tile(TILES[kind][0].replace('{z}',z).replace('{x}',tx).replace('{y}',ty)).then(img=>img&&g.drawImage(img,(tx*256-ox)/scale,(ty*256-oy)/scale,256/scale+.3,256/scale+.3)));
 await Promise.all(jobs);
 const sat=kind==='sat';g.lineJoin='round';
 const seen=f=>{const e=extent(f);return e[0]<box[2]&&e[2]>box[0]&&e[1]<box[3]&&e[3]>box[1]};
 for(const f of feats.filter(seen).sort((p,q)=>(String(p.properties.id)===mid)-(String(q.properties.id)===mid))){
  const mine=String(f.properties.id)===mid;
  for(const poly of polys(f)){g.beginPath();poly[0].forEach((p,i)=>{const [X,Y]=XY(p[0],p[1]);i?g.lineTo(X,Y):g.moveTo(X,Y)});g.closePath();
   if(mine){g.globalAlpha=sat?.06:.1;g.fillStyle=sat?'#FFD23F':'#A3213D';g.fill()}
   g.globalAlpha=mine?1:.85;g.strokeStyle=mine?(sat?'#FFD23F':'#A3213D'):(sat?'#FFFFFF':'#2F4A63');g.lineWidth=mine?2.2:.7;g.stroke();g.globalAlpha=1}}
 if(near&&near.pts&&!sat){const m=(near.m||{})[mid]||{},health=Object.values(m.h||{}).flat(),
   inside=new Set([...(m.s||[]).filter(x=>x[2]),...health.filter(x=>x[2]),...(m.k||[]).filter(x=>x[2])].map(x=>x[0])),group={};
  for(const [name,rows] of Object.entries(m.h||{}))for(const x of rows)group[x[0]]=name;
  near.pts.map((p,i)=>i).sort((p,q)=>inside.has(p)-inside.has(q)).forEach(i=>{const [lat,lon,t,sub]=near.pts[i];
   if(!(box[0]<lon&&lon<box[2]&&box[1]<lat&&lat<box[3]))return;const [X,Y]=XY(lon,lat);
   icon(g,X,Y,t,t==='s'?SCHOOL_C:t==='k'?KG_C:HCOL[group[i]||sub]||'#1E7A5A',inside.has(i)?9.5:8)})}
 const att=TILES[kind][1]+' · pdlpad/SOATO';g.font='5.5px sans-serif';const tw=g.measureText(att).width+6;
 g.fillStyle='rgba(255,255,255,.85)';g.fillRect(w-tw,hgt-8,tw,8);g.fillStyle='#595959';g.textAlign='right';g.fillText(att,w-3,hgt-2.3);
 const img=new Image();img.src=cv.toDataURL('image/jpeg',.86);img.alt='';return img}

const CSS=`
#omSheet{position:fixed;inset:0;z-index:9999;overflow:auto;background:#777;padding:0 0 24px}
#omSheet .om-sheet-bar{position:sticky;top:0;display:flex;gap:10px;justify-content:center;padding:10px;background:#fff;border-bottom:1px solid #ccc}
#omSheet .om-sheet{width:523pt;margin:12px auto;padding:30pt 36pt;background:#fff;color:#121212;font:9pt/1.45 "DejaVu Sans",Inter,system-ui,sans-serif;text-align:left;border-top:6pt solid #B3261E;box-sizing:content-box}
#omSheet p{margin:0 0 4pt;max-width:none;text-align:left}
#omSheet .kick{color:#B3261E;font-weight:700}
#omSheet .name{font-size:26pt;font-weight:700;line-height:1.2}
#omSheet .muted{color:#595959}
#omSheet .small{font-size:7pt}
#omSheet .head{display:flex;justify-content:space-between;gap:10pt;border-bottom:1pt solid #121212;padding-bottom:8pt}
#omSheet .head svg{width:78pt;height:78pt;flex:none}
#omSheet .kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:10pt;margin:14pt 0 10pt}
#omSheet .kpi{border-top:1.5pt solid #121212;padding-top:3pt;font-size:7pt;color:#595959}
#omSheet .kpi b{display:block;font-size:12pt;color:#121212;margin:3pt 0;white-space:nowrap}
#omSheet .maps{display:grid;grid-template-columns:1fr 1fr;gap:12pt}
#omSheet .maps img{display:block;width:100%;height:auto;border:.6pt solid #D6D6D6;box-sizing:border-box}
#omSheet .maps strong{display:block;margin-bottom:3pt}
#omSheet .legend{display:flex;flex-wrap:wrap;gap:4pt 10pt;margin:6pt 0 3pt;font-size:7.5pt}
#omSheet .legend i{display:inline-block;width:8pt;height:8pt;border-radius:2pt;margin-right:3pt;vertical-align:-1pt}
#omSheet section{margin-top:12pt;break-inside:avoid}
#omSheet h2{font:700 12pt/1.3 "DejaVu Sans",Inter,system-ui,sans-serif;margin:0 0 5pt;padding:0;border:0;text-align:left;color:#121212}
#omSheet h2::before{content:"";display:block;width:28pt;height:3pt;background:#B3261E;margin-bottom:4pt}
#omSheet table{width:100%;border-collapse:collapse;font-size:8.5pt}
#omSheet td{border-bottom:.5pt solid #D6D6D6;padding:3pt 6pt 3pt 0;vertical-align:top;text-align:left}
#omSheet td:last-child{text-align:right;white-space:nowrap;font-weight:700;padding-right:0}
@media print{
 @page{size:A4;margin:30pt 36pt}
 html,body{background:#fff!important;margin:0!important;padding:0!important}
 body>*:not(#omSheet){display:none!important}
 #omSheet{position:static;overflow:visible;background:#fff;padding:0}
 #omSheet .om-sheet-bar{display:none!important}
 #omSheet .om-sheet{margin:0;padding:8pt 0 0;zoom:1!important}
 #omSheet *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}`;

async function open(code,mid,lang){
 if(document.getElementById('omSheet'))return;
 const li=lang==='ru'?1:lang==='en'?2:0,tr=a=>a[li],file=encodeURIComponent(code.replaceAll('+','_'));
 const oldTitle=document.title,oldScroll=document.body.style.overflow;
 const style=h('style');style.textContent=CSS;
 const close=()=>{root.remove();style.remove();document.title=oldTitle;document.body.style.overflow=oldScroll};
 const button=(label,go)=>{const b=h('button','om-btn',label);b.type='button';b.onclick=go;return b};
 const print=button(tr(['Chop etish / PDF saqlash','Печать / сохранить PDF','Print / save PDF']),()=>window.print());print.disabled=true;
 const sheet=h('div','om-sheet',h('p',null,tr(['PDF tayyorlanmoqda…','Готовим PDF…','Preparing the PDF…'])));
 const root=h('div',null,h('div','om-sheet-bar',print,button(tr(['Yopish','Закрыть','Close']),close)),sheet);root.id='omSheet';
 // On a phone the A4 preview is scaled to the screen; printing uses the full page.
 if(innerWidth<820)sheet.style.zoom=(innerWidth-12)/794;
 document.head.append(style);document.body.append(root);document.body.style.overflow='hidden';
 try{
  const [P,meta,district,kids,names,near,budget,shapes]=await Promise.all([json('/ochiq-mahalla/assets/printdata.json'),json('/ochiq-mahalla/assets/passport/meta.json'),
   json('/ochiq-mahalla/assets/passport/d/'+file+'.json'),json('/ochiq-mahalla/assets/atlas/kids.json'),json('/ochiq-mahalla/assets/atlas/names.json'),
   json('/ochiq-mahalla/assets/atlas/near/'+file+'.json').catch(()=>null),
   json('/ochiq-mahalla/assets/atlas/budget/'+encodeURIComponent(code)+'.json').catch(()=>json('/ochiq-mahalla/assets/atlas/budget/'+encodeURIComponent(code.split('+')[0])+'.json')).catch(()=>({})),
   json('/ochiq-mahalla/assets/boundaries/'+file+'.json').catch(()=>null),window.qrcode?0:script('/ochiq-mahalla/assets/vendor/qrcode.js')]);
  const T=P.T,row=district.mahallas[mid],name=String(row[0]),area=typeof row[5]==='number'?row[5]:null;
  let [dname,region]=meta.districts[code];let rname=meta.regions[region];
  const codes=code.split('+');if(li&&codes.every(c=>P.names[c]))dname=codes.map(c=>P.names[c][li]).join('; ');
  if(P.names[P.regions[region]])rname=P.names[P.regions[region]][li];
  const number=(v,d)=>{const s=v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});return li===2?s:s.replace(/,/g,' ').replace('.',',')};
  const people=v=>v==null?'—':number(v,0)+' '+['kishi','чел.','people'][li];
  const money=v=>v>=1e12?number(v/1e12,2)+' '+['trln so‘m','трлн сум','trn UZS'][li]:v>=1e9?number(v/1e9,2)+' '+['mlrd so‘m','млрд сум','bn UZS'][li]:number(v/1e6,0)+' '+['mln so‘m','млн сум','mn UZS'][li];
  const share=v=>v==null?'—':number(v,0)+'%';
  const fill=(s,o)=>s.replace(/\{(\w+)\}/g,(m,k)=>o[k]);
  const p26=(row[11]||[])[2026-2015]||null,kid=kids.rows[names.findIndex(n=>n[0]===mid)];
  const projects=((budget.projects||{})[mid]||[]).slice().sort((a,b)=>(b.y||0)-(a.y||0)||(b.grant||0)-(a.grant||0));
  const total=projects.reduce((s,p)=>s+(p.grant||0),0);
  const url=location.origin+location.pathname;
  const qr=qrcode(0,'M');qr.addData(url);qr.make();const code2=h('div');code2.innerHTML=qr.createSvgTag({cellSize:2,margin:0,scalable:true});
  const density=p26&&area?number(p26/area,p26/area<1?2:p26/area<10?1:0)+' / km²':'—';
  const kpis=[[tr(T.pop),p26==null?'—':'≈ '+people(p26>=1000?Math.round(p26/100)*100:Math.round(p26/10)*10),tr(T.popnote)],
   [tr(T.area),area?number(area,2)+' km²':'—','pdlpad/SOATO'],[tr(T.dens),density,'SIAT'],[tr(T.kids),people(kid?kid[0]:null),'SIAT'],
   [tr(T.budget),total?money(total):'—','openbudget.uz']];
  const feats=shapes&&shapes.features,maps=feats?await Promise.all([panel('map',feats,mid,near),panel('sat',feats,mid,near)]):[null,null];
  const key=(c,label)=>{const i=h('i');i.style.background=c;return h('span',null,i,label)};
  const section=(title,...body)=>h('section',null,h('h2',null,title),body);
  const p=(text,cls)=>h('p',cls,text);
  const e=row[12],hc=row[13],region_=kids.regions[region]||{},cov=(region_.coverage||[]).slice(-1)[0],nat=kids.national.slice(-1)[0];
  const health=[];if(hc&&!(hc[4]===0&&hc[0]==null)){const ok=hc[4]===2&&hc[7]&&hc[6]/hc[7]>=.8;
   health.push(p(ok?fill(tr(T.health_ok),{a:share(hc[0]),b:share(hc[1])}):fill(tr(T.health_na),{m:hc[6],o:hc[7]??'—'}),ok?null:'muted'))}
  const budgetBody=projects.length?[p(fill(tr(T.bud_line),{n:projects.length,s:money(total)})),
    h('table',null,h('tbody',null,projects.slice(0,12).map(x=>{const what=tr(P.cats[x.cat]||P.cats.other)+' — '+String(x.text||'').split(/\s+/).join(' ').trim();
     return h('tr',null,h('td',null,h('strong',null,String(x.y||''))),h('td',null,what.length>110?what.slice(0,108)+'…':what),h('td',null,x.grant?money(x.grant):'—'))})))]
   :[p(tr(T.bud_none),'muted')];
  // Replace the waiting text only once everything is ready.
  sheet.replaceChildren(
   h('div','head',h('div',null,p('Ochiq Mahalla · '+tr(T.kicker),'kick'),p(name.charAt(0).toUpperCase()+name.slice(1),'name'),p(`${dname} · ${rname} · ID ${mid}`,'muted'),p(url,'muted small')),code2.firstChild),
   h('div','kpis',kpis.map(([l,v,n])=>h('div','kpi',l,h('b',null,v),n))),
   maps[0]?h('div','maps',h('div',null,h('strong',null,tr(T.mapv)),maps[0]),h('div',null,h('strong',null,tr(T.satv)),maps[1])):'',
   h('div','legend',key(SCHOOL_C,tr(['Maktab','Школа','School'])),key(HCOL.family,tr(['Oilaviy poliklinika, QVP','Семейная поликлиника, СВП','Family clinic, rural post'])),
    key(HCOL.clinic,tr(['Poliklinika','Поликлиника','Polyclinic'])),key(HCOL.hospital,tr(['Shifoxona','Больница','Hospital'])),key(KG_C,tr(['Bog‘cha (OSM)','Детсад (OSM)','Kindergarten (OSM)']))),
   p(tr(T.maphint),'muted small'),
   section(tr(T.schools),e&&e[4]===2?p(fill(tr(T.school_line),{a:share(e[0]),b:share(e[1]),m:number(e[2]/1000,1)})):p(tr(T.school_na),'muted'),
    e&&e[5]!=null?p(fill(tr(T.inside),{n:e[5]}),'muted'):null),
   section(tr(T.kg),p(fill(tr(T.kg_line),{n:people(kid?kid[0]:null),lo:kid&&kid[5]!=null?number(kid[5],0):'—',hi:kid&&kid[6]!=null?number(kid[6],0):'—',y:kids.enrol_year,reg:rname,cov:share(cov),nat:share(nat)}))),
   section(tr(T.health),health),
   section(tr(T.budget),budgetBody),
   h('section',null,p(tr(T.sources),'muted small'),p(tr(['Ma’lumotlar versiyasi ','Выпуск данных ','Data release '])+meta.version.split('·').pop().trim(),'muted small'),p(tr(T.foot),'muted small')));
  document.title=(lang==='ru'?'Махалля '+name:li===2?name+' mahalla':name+' mahallasi');
  await Promise.all(maps.filter(Boolean).map(i=>i.decode().catch(()=>{})));
  print.disabled=false;
 }catch(err){console.error(err);sheet.replaceChildren(h('p',null,tr(['PDF tayyorlab bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.','Не удалось подготовить PDF. Проверьте интернет и повторите.','The PDF could not be prepared. Check the connection and try again.'])))}
}
window.OMSheet={open};
})();
