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
let populationYear=2026, environmentYear=2025;
const pilotRows={"2612001":{"2024":[1317.4,35.869,96.788],"2025":[1317.4,35.869,96.788],"2026":[1462.9,26.508,98.337]},"2612002":{"2024":[564,92.766,100],"2025":[571.5,100,100],"2026":[560.1,100,100]},"2612003":{"2024":[487.3,100,100],"2025":[485.3,100,100],"2026":[532.1,100,100]},"2612004":{"2024":[642.3,94.616,100],"2025":[555.9,96.546,100],"2026":[562.5,100,100]},"2612005":{"2024":[554,100,100],"2025":[578.5,100,100],"2026":[457.2,100,100]},"2612006":{"2024":[972,53.153,100],"2025":[1003.5,48.88,100],"2026":[929.2,60.125,100]},"2612007":{"2024":[701.1,93.414,100],"2025":[699.9,93.414,100],"2026":[762.8,86.075,100]},"2612008":{"2024":[885.6,62.243,99.158],"2025":[837.3,76.355,100],"2026":[800.8,85.563,100]},"2612009":{"2024":[943.7,66.351,96.761],"2025":[951.5,66.046,96.228],"2026":[932.3,65.17,96.825]},"2612010":{"2024":[580.2,100,100],"2025":[555.6,100,100],"2026":[571.1,100,91.685]},"2612011":{"2024":[504.2,97.452,100],"2025":[519.4,97.452,100],"2026":[539.9,94.828,100]},"2612012":{"2024":[541.8,95.647,100],"2025":[507.1,97.502,100],"2026":[431.1,100,100]},"2612013":{"2024":[1035.1,43.309,100],"2025":[1017.8,43.309,100],"2026":[961.6,60.763,100]},"2612014":{"2024":[495.9,100,100],"2025":[499.3,100,100],"2026":[502.2,100,100]},"2612015":{"2024":[1196.1,42.759,100],"2025":[1032.9,49.153,98.579],"2026":[865.5,70.984,100]},"2612016":{"2024":[1045.7,34.605,100],"2025":[893.4,64.276,100],"2026":[817.5,94.011,100]},"2612017":{"2024":[697.3,95.665,100],"2025":[699.6,95.665,100],"2026":[487.9,95.658,98.329]},"2612018":{"2024":[871.6,63.399,92.384],"2025":[907.6,63.673,93.652],"2026":[973.4,57.688,93.73]},"2612019":{"2024":[507.7,100,100],"2025":[503.7,100,100],"2026":[452.2,100,100]},"2612020":{"2024":[484.6,100,100],"2025":[496.1,98.878,100],"2026":[687.3,95.047,100]},"2612021":{"2024":[1276.9,31.368,80.463],"2025":[1226.6,31.577,79.932],"2026":[1283.5,25.351,83.868]},"2612022":{"2024":[2299.8,0.124,98.799],"2025":[2300.2,0.124,98.799],"2026":[2335.4,0.124,98.794]},"2612023":{"2024":[1095.2,53.74,99.927],"2025":[1094.1,53.824,99.77],"2026":[1054.7,54.439,99.694]},"2612024":{"2024":[2574.8,0.781,100],"2025":[2524.6,0.592,99.714],"2026":[2488.9,0.593,99.584]},"2612025":{"2024":[2855.8,0,96.152],"2025":[2847.1,0,96.152],"2026":[3073.6,0,99.28]},"2612034":{"2024":[2008.3,19.649,96.918],"2025":[2093.9,16.907,96.929],"2026":[1052.2,47.942,97.657]},"2612035":{"2024":[479.7,100,100],"2025":[488.5,100,100],"2026":[469.7,100,100]},"2612036":{"2024":[1849.9,12.582,92.6],"2025":[1811.7,15.18,93.683],"2026":[1848.5,13.148,96.882]},"2612037":{"2024":[943.3,54.555,100],"2025":[948.4,53.541,100],"2026":[947,59.04,100]},"2612038":{"2024":[1300.5,27.024,94.48],"2025":[1446.8,16.038,96.425],"2026":[1306.3,26.86,98.484]}};
let pilotYear=2026;
function renderProfile(row){
 const locale=by('lang').value;
 const pick=(uz,ru,en)=>({uz,ru,en})[locale];
 const root=by('researchProfile');root.replaceChildren();root.hidden=false;
 function element(tag,value){const el=document.createElement(tag);el.textContent=value;return el}
 root.append(element('h2',pick('Mahalla pasporti','Паспорт махалли','Mahalla profile')+' · '+row.name_latn));
 function yearControl(title,years,current,change){
 const label=element('label',title+' '), select=element('select','');
 for(const y of years)select.add(new Option(String(y),String(y),false,y===current));
 select.onchange=()=>{change(Number(select.value));showStats(row);by('researchProfile').querySelector('[data-year="'+title+'"]').focus({preventScroll:true})};
 select.dataset.year=title;label.append(select);root.append(label);
 }
 function group(title,note,metrics){
   const section=element('div','');section.className='profileGroup';section.append(element('h3',title),element('p',note));
   const grid=element('div','');grid.className='profileMeasures';
   for(const [key,label,unit,digits] of metrics){
     const raw=row[key];const present=raw!=null&&String(raw).trim()!==''&&Number.isFinite(Number(raw));
     const card=element('article',label);
     card.append(element('strong',present?new Intl.NumberFormat(locale,{maximumFractionDigits:digits}).format(Number(raw))+(unit?' '+unit:''):pick('Ma’lumot yo‘q','Нет данных','Unavailable')));
     grid.append(card);
   }section.append(grid);root.append(section);
 }
 yearControl(pick('Aholi ma’lumotlari yili','Год оценки населения','Population year'),[2025,2026],populationYear,y=>populationYear=y);
 group(pick('Aholi','Население','Population'),pick('Mahalla aholisi tuman jami bo‘yicha kalibrlangan model orqali baholangan.','Численность оценена моделью, согласованной с районным итогом.','Model estimates are calibrated to district population totals.'),[
 ['conditional_calibrated_pop_'+populationYear,pick('Aholi soni','Численность населения','Estimated residents')+' ('+populationYear+')','',0],
 ...(populationYear===2026?[['estimated_age_7_13_2026_soato_share',pick('7–13 yoshdagi bolalar (2026)','Дети 7–13 лет (2026)','Children aged 7–13 (2026)'),'',0]]:[])]);
 const route=pick('8-bosqich hisob-kitobi. ','Расчёт этапа 8. ','Stage 8 snapshot. ')+pick('Masofa yo‘l tarmog‘i bo‘yicha hisoblangan. Qamrov marshrut hisoblash mumkin bo‘lgan aholi ulushini bildiradi.','Расстояние рассчитано по дорожной сети. Охват показывает долю населения, для которой удалось построить маршрут.','Distances follow the mapped network. Coverage is the share of assigned population for which a route could be calculated.');
 const dist=pick('O‘rtacha yo‘l masofasi','Средняя длина маршрута','Mean route distance'),coverage=pick('Marshrut qamrovi','Охват маршрутизации','Routing coverage');
 group(pick('Maktabga borish','Доступ к школе','School access'),route,[['stage8_school_mean_route_m',dist,'m',0],['stage8_school_routable_pct',coverage,'%',1]]);
 if(pilotRows[row.mahalla_id]){
 const info=pilotRows[row.mahalla_id][pilotYear];
 yearControl(pick('Yanvar oyidagi maktabga borish sharoiti','Доступ к школам в январе','January school access'),[2024,2025,2026],pilotYear,y=>pilotYear=y);
 const pilot=element('div','');pilot.className='profileGroup';
 pilot.append(element('h3',pick('Yangihayot tajriba hisobi','Пилотный расчёт по Янгиҳаётскому району','Yangihayot pilot')+' · '+pilotYear),element('p',pick('Har yili bir xil 2025-yil aholi taqsimoti qo‘llangan. Natija xaritadagi maktab va yo‘llarga bog‘liq.','Для всех лет использовано распределение населения 2025 года. Оценка зависит от нанесённых на карту школ и дорог.','Every January uses the same 2025 population grid. Results depend on mapped schools and roads.')));
 const cards=element('div','');cards.className='profileMeasures';[dist,pick('Marshruti aniqlangan aholining 1 km ichidagi ulushi','В пределах 1 км среди жителей с маршрутом','Within 1 km among routable residents'),coverage].forEach((label,i)=>{const card=element('article',label);card.append(element('strong',new Intl.NumberFormat(locale,{maximumFractionDigits:i?1:0}).format(info[i])+(i?' %':' m')));cards.append(card)});pilot.append(cards);root.append(pilot);
 }
 const audit=element('div','');audit.className='profileGroup';
 audit.append(element('h3',pick('Maktablar ro‘yxatining to‘liqligi','Полнота перечня школ','School inventory completeness')));
 audit.append(element('p',pick('Tasdiqlanmagan. Marshrut qamrovi yo‘l hisoblangan aholi ulushini bildiradi. Maktablar ro‘yxatining to‘liqligi alohida tekshiriladi.','Не подтверждена. Охват маршрутизации показывает долю жителей, для которых рассчитан путь. Полнота перечня школ проверяется отдельно.','Unverified. Routing coverage measures the share of residents with a calculated route. Inventory completeness requires matching mapped campuses to a dated register.')));
 if(String(row.district_soato)==='1710229'){
 audit.append(element('p',pick('Koson tumani bo‘yicha dekabr auditida 18 ta xarita obyekti qayd etilgan. Vazirlik ma’lumotnomasida 102 ta maktab keltirilgan. 5-, 15-, 30- va 59-maktablar raqami bo‘yicha mos keladi; joylashuvi qo‘shimcha tekshiruv talab qiladi.','Декабрьский аудит выявил 18 объектов на карте Косонского района. В справочнике министерства указаны 102 школы. Для школ № 5, 15, 30 и 59 совпадают номера; координаты требуют проверки.','The December audit found 18 mapped school features across Koson district. The Ministry directory lists 102 schools. Schools 5, 15, 30 and 59 have candidate matches by number; campus coordinates still require verification.')));
 const link=element('a',pick('Maktablarga biriktirilgan mikrohududlar · 16.01.2026','Школьные микроучастки · 16.01.2026','Official school catchments · 16 Jan 2026'));link.href='https://lex.uz/pdffile/8073987';audit.append(link);
 }
 root.append(audit);
 group(pick('Tibbiy xizmatga borish','Доступ к медицинской помощи','Healthcare access'),route,[['stage8_healthcare_mean_route_m',dist,'m',0],['stage8_healthcare_routable_pct',coverage,'%',1]]);
 yearControl(pick('Atrof-muhit ma’lumotlari yili','Год экологических данных','Environmental year'),[2021,2022,2023,2024,2025],environmentYear,y=>environmentYear=y);
 group(pick('Atrof-muhit','Окружающая среда','Environment'),String(environmentYear),[
 ['rain_mm_'+environmentYear,pick('Yog‘in miqdori','Количество осадков','Precipitation'),'mm',1],['ndvi_'+environmentYear,pick('O‘simlik qoplami indeksi (NDVI)','Индекс растительности (NDVI)','Vegetation index (NDVI)'),'','3']]);
}

function showStats(row){renderProfile(row);
 activeRow=row;const box=by('researchStats');box.replaceChildren();box.hidden=false;
 const title=document.createElement('b');title.textContent=row.name_latn+' · '+row.district_latn;box.append(title);
 const grid=document.createElement('div');grid.className='values';box.append(grid);
 const lang=by('lang').value;
 const labels={uz:['Aholi bahosi (2026)','Maktabgacha o‘rtacha yo‘l (m)','Maktabga marshrut qamrovi (%)'],en:['Estimated population (2026)','Mean route to school (m)','School routing coverage (%)'],ru:['Оценка населения (2026)','Средний путь до школы (м)','Охват маршрутизации до школ (%)']}[lang];
 ['conditional_calibrated_pop_'+populationYear,'stage8_school_mean_route_m','stage8_school_routable_pct'].forEach((key,i)=>{const a=document.createElement('article'),b=document.createElement('strong');a.textContent=i===0?labels[i].replace('2026',populationYear):labels[i];b.textContent=row[key]&&Number.isFinite(+row[key])?new Intl.NumberFormat(lang,{maximumFractionDigits:i===2?1:0}).format(+row[key]):'—';a.append(b);grid.append(a)});
}
by('lang').addEventListener('change',()=>{if(activeRow)showStats(activeRow)});
function focusArea(){if(!polygons)return;polygons.eachLayer(layer=>polygons.resetStyle(layer));const layer=layers.get(m.value);if(!layer)return;layer.setStyle({color:'#b65109',weight:4,fillColor:'#edb960',fillOpacity:.6});layer.bringToFront();map.fitBounds(layer.getBounds(),{paddingTopLeft:[25,25],paddingBottomRight:[25,175],maxZoom:17,animate:false})}
async function loadArea(code){const token=geoVersion;const collection=await get('/assets/boundaries/'+encodeURIComponent(code.replaceAll('+','_'))+'.json');if(token!==geoVersion)return;
 by('researchAtlas').hidden=false;
 
 map.invalidateSize();polygons=L.geoJSON(collection,{style:()=>({color:'#226749',weight:2,fillOpacity:.24}),onEachFeature:(feature,layer)=>{layers.set(feature.properties.id,layer);const label=document.createElement('span');label.textContent=feature.properties.name;layer.bindTooltip(label);layer.on('click',()=>{m.value=feature.properties.id;m.onchange()})}}).addTo(map);map.fitBounds(polygons.getBounds(),{padding:[18,18],animate:false});focusArea()
}

r.onchange=async()=>{let v=++version;clearMap();clear(d);clear(m);by('record').hidden=true;by('researchProfile').hidden=true;translate();if(!r.value)return;let rows=await get('/assets/directory/'+r.value+'.json');if(v!==version)return;groups=rows;Object.entries(groups).sort((a,b)=>a[1][0].localeCompare(b[1][0],'uz')).forEach(([k,[n]])=>d.add(new Option(n,k)));d.disabled=false};
d.onchange=()=>{version++;clearMap();clear(m);by('record').hidden=true;by('researchProfile').hidden=true;translate();if(!d.value)return;groups[d.value][1].sort((a,b)=>a[1].localeCompare(b[1],'uz')).forEach(([k,n])=>m.add(new Option(n,k)));m.disabled=false;loadArea(d.value)};
m.onchange=async()=>{let v=++version;activeRow=null;by('researchStats').hidden=true;by('record').hidden=true;by('researchProfile').hidden=true;focusArea();if(!m.value)return;let row=await get('/research/'+encodeURIComponent(m.value));if(v!==version)return;showStats(row);by('recordName').textContent=[row.region_latn,row.district_latn,row.name_latn].join(' › ');let list=by('rawFields');list.replaceChildren();Object.entries(row).forEach(([k,val])=>{let term=document.createElement('dt'),value=document.createElement('dd');term.textContent=k;value.textContent=val||'—';term.style.overflowWrap='anywhere';list.append(term,value)});by('record').hidden=false;by('record').open=false};
})();