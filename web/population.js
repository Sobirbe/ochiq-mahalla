(async()=>{
const el=id=>document.getElementById(id);
const lang=el('lang'),region=el('region'),district=el('district'),mahalla=el('mahalla'),year=el('year');
const initial=new URLSearchParams(location.search).get('lang');if(['uz','ru','en'].includes(initial))lang.value=initial;
const tr=(uz,ru,en)=>({uz,ru,en})[lang.value], idx=()=>['uz','ru','en'].indexOf(lang.value);
const get=async path=>{const r=await fetch('/assets/'+path);if(!r.ok)throw Error(r.status);return r};
const [official,[groups,anchors],history]=await Promise.all([get('population.json').then(r=>r.json()),get('population-anchors.json').then(r=>r.json()),get('mahalla-history.b64').then(async r=>new Response(new Blob([Uint8Array.from(atob(await r.text()),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).json())]);
const map=L.map('geo',{scrollWheelZoom:false});L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(map);
const bars=L.layerGroup().addTo(map);let timer,rows=[],scale=1;
year.value=2025;
function options(s,items,label){const old=s.value;s.setAttribute('aria-label',label);s.replaceChildren(new Option(label,''));for(const r of items)s.add(new Option(r.name,r.id));s.value=items.some(r=>r.id===old)?old:''}
function refresh(fit){
 const units=official.map(r=>({id:r.c,name:r.n[idx()],v:r.v,p:groups[r.c]}));
 options(region,units.filter(r=>r.id.length===4&&r.id!=='1700'),tr('Barcha hududlar','Все регионы','All regions'));
 const districts=units.filter(r=>r.id.length===7&&region.value&&r.id.startsWith(region.value));
 options(district,districts,tr('Barcha tuman va shaharlar','Все районы и города','All districts and cities'));district.disabled=!region.value;
 const combined=['1714401','1714212'].includes(district.value);
 const key=combined?'1714401_1714212':district.value;
 const local=Object.entries(anchors).filter(([,a])=>a[3]===key).map(([id,a])=>({id,name:a[2],p:a,v:history[id]}));
 options(mahalla,local,tr('Barcha mahallalar','Все махалли','All mahallas'));mahalla.disabled=!district.value;
 rows=district.value?(mahalla.value?local.filter(r=>r.id===mahalla.value):local):region.value?districts:units.filter(r=>r.id.length===4&&r.id!=='1700');
 scale=Math.max(1,...rows.map(r=>Math.max(0,...r.v)));
 const prev=Number(year.value);year.min=district.value?2015:2016;year.max=district.value?2030:2026;year.value=Math.max(+year.min,Math.min(+year.max,prev));
 const positions=rows.filter(r=>r.p).map(r=>[r.p[1],r.p[0]]);
 if(fit&&positions.length)map.fitBounds(L.latLngBounds(positions),{padding:[45,65],maxZoom:mahalla.value?15:11});
 el('note').textContent=(district.value?'WorldPop':'SIAT')+' · '+tr('Ustun balandligi aholi sonini bildiradi. Aniq son uchun ustunni bosing.','Высота столбца показывает численность населения. Нажмите для просмотра значения.','Bar height shows population. Select a bar for the exact count.')+(combined?' · '+tr('Namangan shahri va tumani uchun umumiy mahallalar qatlami','Общий слой махаллей города и района Намангана','Shared mahalla layer for Namangan city and district'):'');
 draw();
}
function draw(){
 const y=Number(year.value),i=y-Number(year.min),format=new Intl.NumberFormat(lang.value),projected=district.value&&y>=2026;
 el('stamp').textContent=y+(projected?' · '+tr('Prognoz','Прогноз','Projection'):'');
 bars.clearLayers();el('choices').replaceChildren();
 const level=mahalla.value?mahalla:district.value?district:region;
 const selected=level.value?level.selectedOptions[0].text:tr('O‘zbekiston','Узбекистан','Uzbekistan');
 el('summary').textContent=selected;
 for(const r of rows){
  const v=r.v[i],prev=r.v[i-1],label=r.name+' · '+(v==null?'—':format.format(v))+(v!=null&&prev!=null?' ('+(v-prev>0?'+':'')+format.format(v-prev)+')':'');
  const btn=document.createElement('button');btn.textContent=label;el('choices').append(btn);
  const inspect=()=>{el('summary').textContent=label;if(r.p)map.panTo([r.p[1],r.p[0]])};
  btn.onclick=inspect;
  if(!r.p||v==null)continue;
  const bar=document.createElement('i');bar.style.height=Math.max(2,52*v/scale)+'px';bar.style.background=projected?'#764899':'#136352';
  const marker=L.marker([r.p[1],r.p[0]],{icon:L.divIcon({className:'popbar',html:bar,iconSize:[18,54],iconAnchor:[9,54]}),title:label,alt:label}).addTo(bars);
  const tip=document.createElement('span');tip.textContent=label;marker.bindTooltip(tip);marker.on('click',inspect);
 }
 el('play').textContent=timer?tr('Pauza','Пауза','Pause'):tr('Ijro','Пуск','Play');
}
function translate(){document.documentElement.lang=lang.value;el('title').textContent=tr('Aholi sonining yillar bo‘yicha o‘zgarishi','Динамика численности населения','Population change over time');el('listTitle').textContent=tr('Barcha qiymatlar','Все значения','All values');year.setAttribute('aria-label',tr('Yil','Год','Year'));refresh(true)}
region.onchange=()=>{district.value='';mahalla.value='';refresh(true)};district.onchange=()=>{mahalla.value='';refresh(true)};mahalla.onchange=()=>refresh(true);year.oninput=draw;lang.onchange=translate;
el('play').onclick=()=>{if(timer){clearInterval(timer);timer=null}else{if(year.value===year.max)year.value=year.min;timer=setInterval(()=>{year.value=+year.value+1;if(year.value===year.max){clearInterval(timer);timer=null}draw()},900)}draw()};
year.min=2016;year.max=2026;year.value=2025;translate()
})().catch(()=>{document.getElementById('summary').textContent='Ma’lumot yuklanmadi / Ошибка загрузки / Could not load population data'});