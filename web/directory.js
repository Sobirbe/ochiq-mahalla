(async()=>{
const by=id=>document.getElementById(id);
const words={uz:['Hududiy ma’lumotnoma','Hudud','Tuman yoki shahar','Mahalla','Tanlang','8-bosqich tadqiqot ma’lumotlari. Aholi soni — model bahosi. Tuman va hudud ko‘rsatkichlari tegishli darajada talqin qilinadi. Mahallalar xaritasini ochish uchun tumanni tanlang.','Barcha tadqiqot ma’lumotlarini yuklab olish (CSV, ZIP)'],en:['Territorial directory','Region','District or city','Mahalla','Select','Stage 8 research data. Population figures are model estimates. District and regional fields describe their respective territories. Choose a district to explore its mapped mahallas.','Download all Stage 8 records (CSV, ZIP)'],ru:['Территориальный справочник','Регион','Район или город','Махалля','Выберите','Исследовательские данные этапа 8. Численность населения оценена моделью. Районные и региональные показатели относятся к соответствующим территориям. Выберите район, чтобы открыть карту махаллей.','Скачать все записи этапа 8 (CSV, ZIP)']};
const selects=[],labels=[];
for(let i=0;i<3;i++){let l=document.createElement('label'),s=document.createElement('select'),n=document.createElement('span');l.append(n,s);by('territories').append(l);selects.push(s);labels.push(n)}
const [r,d,m]=selects;
const clear=s=>{s.replaceChildren(new Option('',''));s.disabled=true};
selects.forEach(clear);
function translate(){by('demoTitle').textContent=({uz:'Namoyish vositalari · sun’iy ma’lumotlar',ru:'Демонстрационные инструменты · синтетические данные',en:'Demonstration tools · synthetic data'})[by('lang').value];let w=words[by('lang').value];by('directoryTitle').textContent=w[0];by('directoryNote').textContent=w[5];by('rawDownload').textContent=w[6];labels.forEach((l,i)=>{l.textContent=w[i+1];selects[i].options[0].text=w[4]})}
translate();by('lang').addEventListener('change',translate);
async function get(url){let resp=await fetch(url);if(!resp.ok)throw Error(resp.status);return resp.json()}
const names=await get('/assets/directory/regions.json');names.forEach((n,i)=>r.add(new Option(n,i)));r.disabled=false;
let groups={},version=0,geoVersion=0,map,polygons,activeRow;
const layers=new Map();
if(!map){map=L.map('researchMap');L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);map.attributionControl.addAttribution('<a href="https://github.com/pdlpad/SOATO">SOATO</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>')}
const overview=()=>map.fitBounds([[37.1,55.9],[45.7,73.2]],{animate:false});overview();
function clearMap(){geoVersion++;activeRow=null;layers.clear();if(polygons)polygons.remove();overview();by('researchStats').hidden=true}
function showStats(row){
 activeRow=row;const box=by('researchStats');box.replaceChildren();box.hidden=false;
 const title=document.createElement('b');title.textContent=row.name_latn+' · '+row.district_latn;box.append(title);
 const grid=document.createElement('div');grid.className='values';box.append(grid);
 const lang=by('lang').value;
 const labels={uz:['Aholi bahosi (2026)','Maktabgacha o‘rtacha yo‘l (m)','Maktabga marshrut qamrovi (%)'],en:['Estimated population (2026)','Mean route to school (m)','School routing coverage (%)'],ru:['Оценка населения (2026)','Средний путь до школы (м)','Охват маршрутизации до школ (%)']}[lang];
 ['conditional_calibrated_pop_2026','stage8_school_mean_route_m','stage8_school_routable_pct'].forEach((key,i)=>{const a=document.createElement('article'),b=document.createElement('strong');a.textContent=labels[i];b.textContent=row[key]&&Number.isFinite(+row[key])?new Intl.NumberFormat(lang,{maximumFractionDigits:i===2?1:0}).format(+row[key]):'—';a.append(b);grid.append(a)});
}
by('lang').addEventListener('change',()=>{if(activeRow)showStats(activeRow)});
function focusArea(){if(!polygons)return;polygons.eachLayer(layer=>polygons.resetStyle(layer));const layer=layers.get(m.value);if(!layer)return;layer.setStyle({color:'#b65109',weight:4,fillColor:'#edb960',fillOpacity:.6});layer.bringToFront();map.fitBounds(layer.getBounds(),{paddingTopLeft:[25,25],paddingBottomRight:[25,175],maxZoom:17,animate:false})}
async function loadArea(code){const token=geoVersion;const collection=await get('/assets/boundaries/'+encodeURIComponent(code.replaceAll('+','_'))+'.json');if(token!==geoVersion)return;
 by('researchAtlas').hidden=false;
 
 map.invalidateSize();polygons=L.geoJSON(collection,{style:()=>({color:'#226749',weight:2,fillOpacity:.24}),onEachFeature:(feature,layer)=>{layers.set(feature.properties.id,layer);const label=document.createElement('span');label.textContent=feature.properties.name;layer.bindTooltip(label);layer.on('click',()=>{m.value=feature.properties.id;m.onchange()})}}).addTo(map);map.fitBounds(polygons.getBounds(),{padding:[18,18],animate:false});focusArea()
}

r.onchange=async()=>{let v=++version;clearMap();clear(d);clear(m);by('record').hidden=true;translate();if(!r.value)return;let rows=await get('/assets/directory/'+r.value+'.json');if(v!==version)return;groups=rows;Object.entries(groups).sort((a,b)=>a[1][0].localeCompare(b[1][0],'uz')).forEach(([k,[n]])=>d.add(new Option(n,k)));d.disabled=false};
d.onchange=()=>{version++;clearMap();clear(m);by('record').hidden=true;translate();if(!d.value)return;groups[d.value][1].sort((a,b)=>a[1].localeCompare(b[1],'uz')).forEach(([k,n])=>m.add(new Option(n,k)));m.disabled=false;loadArea(d.value)};
m.onchange=async()=>{let v=++version;activeRow=null;by('researchStats').hidden=true;by('record').hidden=true;focusArea();if(!m.value)return;let row=await get('/research/'+encodeURIComponent(m.value));if(v!==version)return;showStats(row);by('recordName').textContent=[row.region_latn,row.district_latn,row.name_latn].join(' › ');let list=by('rawFields');list.replaceChildren();Object.entries(row).forEach(([k,val])=>{let term=document.createElement('dt'),value=document.createElement('dd');term.textContent=k;value.textContent=val||'—';term.style.overflowWrap='anywhere';list.append(term,value)});by('record').hidden=false;by('record').open=false};
})();