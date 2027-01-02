// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
(async()=>{
const by=id=>document.getElementById(id);
const words={uz:['Hududiy ma’lumotnoma','Hudud','Tuman yoki shahar','Mahalla','Tanlang','Tadqiqot ma’lumotlari. Aholi soni — model bahosi. Tuman va hudud ko‘rsatkichlari tegishli darajada talqin qilinadi. Mahallalar xaritasini ochish uchun tumanni tanlang.','Barcha tadqiqot ma’lumotlarini yuklab olish (CSV, ZIP)'],en:['Territorial directory','Region','District or city','Mahalla','Select','Research data. Population figures are model estimates. District and regional fields describe their respective territories. Choose a district to explore its mapped mahallas.','Download all research records (CSV, ZIP)'],ru:['Территориальный справочник','Регион','Район или город','Махалля','Выберите','Исследовательские данные. Численность населения оценена моделью. Районные и региональные показатели относятся к соответствующим территориям. Выберите район, чтобы открыть карту махаллей.','Скачать все исследовательские записи (CSV, ZIP)']};
const selects=[],labels=[];
for(let i=0;i<3;i++){let l=document.createElement('label'),s=document.createElement('select'),n=document.createElement('span');l.append(n,s);by('territories').append(l);selects.push(s);labels.push(n)}
const [r,d,m]=selects;
const clear=s=>{s.replaceChildren(new Option('',''));s.disabled=true};
selects.forEach(clear);
let rawBytes=0;
const rawSize=()=>rawBytes?' · '+new Intl.NumberFormat(by('lang').value,{maximumFractionDigits:1}).format(rawBytes/1048576)+' '+({uz:'MB',ru:'МБ',en:'MB'})[by('lang').value]:'';
fetch('/ochiq-mahalla/assets/stage8.zip',{method:'HEAD'}).then(resp=>{rawBytes=Number(resp.headers.get('Content-Length'))||0;if(rawBytes)translate()}).catch(()=>{});
function translate(){const L=by('lang').value;document.documentElement.lang=L;by('title').textContent=({uz:'Mahallalar rivojlanishi milliy observatoriyasi',ru:'Национальная обсерватория развития махаллей',en:'National Mahalla Development Observatory'})[L];by('intro').textContent=({uz:'O‘zbekistondagi 9 471 mahalla bo‘yicha aholi, xizmatlarga yetib borish, iqlim va atrof-muhit ko‘rsatkichlari. Har bir raqam manbasi, davri va ishonchliligi bilan berilgan.',ru:'Население, доступ к услугам, климат и окружающая среда по 9 471 махалле Узбекистана. У каждой цифры указаны источник, период и надёжность.',en:'Population, access to services, climate and environment for all 9,471 mahallas of Uzbekistan, with the source, period and reliability of every figure.'})[L];let w=words[by('lang').value];by('directoryTitle').textContent=w[0];by('directoryNote').textContent=w[5];by('rawDownload').textContent=w[6]+rawSize();labels.forEach((l,i)=>{l.textContent=w[i+1];selects[i].options[0].text=w[4]})}
translate();by('lang').addEventListener('change',translate);
async function get(url){let resp=await fetch(url);if(!resp.ok)throw Error(resp.status);return resp.json()}
const names=await get('/ochiq-mahalla/assets/directory/regions.json');names.forEach((n,i)=>r.add(new Option(n,i)));r.disabled=false;
let groups={},version=0,geoVersion=0,map,polygons,activeRow;
const layers=new Map();
const historyPanel=document.createElement('section');
by('researchAtlas').before(historyPanel);
const historyTitle=document.createElement('h3'), metric=document.createElement('select'), slider=document.createElement('input'), play=document.createElement('button'), stamp=document.createElement('strong'), valueLabel=document.createElement('h2'), legend=document.createElement('p'), method=document.createElement('small');
historyPanel.append(historyTitle,metric,slider,play,stamp,valueLabel,legend,method);
historyPanel.hidden=true;
slider.type='range';slider.min='2015';slider.max='2035';slider.value='2026';
let series={},timer=null;
const tx=(uz,ru,en)=>({uz,ru,en})[by('lang').value];
const bins=[[500,2000,5000,10000],[-500,-50,50,500],[-5,-1,1,5]];
const palettes=[['#edf8e9','#bae4b3','#74c476','#31a354','#006d2c'],['#a6611a','#dfc27d','#f1f1f1','#80cdc1','#018571']];
function historyNumber(id, year=Number(slider.value)){
 const seq=series[id],i=year-2015,k=Number(metric.value);
 if(seq?.[i]==null)return null;
 if(!k)return seq[i];
 if(seq[i-1]==null || (k===2 && seq[i-1]===0))return null;
 const diff=seq[i]-seq[i-1];return k===1?diff:100*diff/seq[i-1];
}
const trend=document.createElementNS('http://www.w3.org/2000/svg','svg');
valueLabel.after(trend);
trend.setAttribute('viewBox','0 0 640 150');
trend.setAttribute('role','img');
trend.style.cssText='width:100%;max-width:800px;height:auto';
const periods=document.createElement('div');
trend.after(periods);
function drawPeriodChanges(){
 periods.replaceChildren();
 const seq=series[m.value];
 if(!seq)return;
 const nf=new Intl.NumberFormat(by('lang').value,{signDisplay:'exceptZero'});
 const pct=new Intl.NumberFormat(by('lang').value,{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
 for(const [start,end,label,color] of [
  [0,10,tx('Tarixiy o‘zgarish','Историческое изменение','Historical change'),'#175840'],
  [10,15,tx('Kutilayotgan o‘zgarish','Прогнозируемое изменение','Projected change'),'#693989']
 ]){
  const first=seq[start],last=seq[end];
  const item=document.createElement('p'),value=document.createElement('strong');
  item.append(label+' · '+(2015+start)+'–'+(2015+end)+' · ');
  value.style.color=color;
  value.textContent=first==null||last==null?tx('Ma’lumot yo‘q','Нет данных','Unavailable'):nf.format(last-first)+' '+tx('kishi','чел.','residents')+(first>0?' ('+pct.format((last-first)/first)+')':'');
  item.append(value);periods.append(item);
 }
}
function drawTrend(fmt){
 const values=Array.from({length:16},(_,i)=>historyNumber(m.value,2015+i));
 const valid=values.filter(Number.isFinite);
 trend.replaceChildren();
 trend.style.display=valid.length?'block':'none';
 if(!valid.length)return;
 const title=metric.selectedOptions[0].text+' · '+m.selectedOptions[0].text;
 trend.setAttribute('aria-label',title);
 const lo=Math.min(...valid),hi=Math.max(...valid);
 const x=i=>70+i*36,y=v=>hi===lo?65:110-(v-lo)*90/(hi-lo);
 function mark(tag,attrs,label){
  const node=document.createElementNS(trend.namespaceURI,tag);
  for(const [name,val] of Object.entries(attrs))node.setAttribute(name,val);
  if(label!=null)node.textContent=label;
  trend.append(node);return node;
 }
 mark('title',{},title);
 for(const v of new Set([lo,hi])){
  mark('line',{x1:70,x2:610,y1:y(v),y2:y(v),stroke:'#cedbd4'});
  mark('text',{x:65,y:y(v)+4,'text-anchor':'end','font-size':13},fmt.format(v));
 }
 for(let i=1;i<16;i++){
  if(values[i]==null||values[i-1]==null)continue;
  mark('line',{x1:x(i-1),x2:x(i),y1:y(values[i-1]),y2:y(values[i]),stroke:i>10?'#693989':'#175840','stroke-width':3,'stroke-dasharray':i>10?'6 4':'none'});
 }
 for(const i of [0,5,10,15])mark('text',{x:x(i),y:139,'text-anchor':'middle','font-size':14},2015+i);
 const i=Number(slider.value)-2015;
 if(values[i]!=null)mark('circle',{cx:x(i),cy:y(values[i]),r:5,fill:i>10?'#693989':'#175840',stroke:'white','stroke-width':2});
}
function historyDraw(){queueMicrotask(()=>{if(second)compare()});
 historyPanel.hidden=!d.value;
 const k=Number(metric.value),limits=bins[k],projected=Number(slider.value)>=2027;
 const period=projected?tx('Prognoz','Прогноз','Projection'):tx('Tarixiy baho','Историческая оценка','Historical estimate');
 const colors=projected?(k?['#2166ac','#92c5de','#f7f7f7','#c2a5cf','#762a83']:['#f2edf8','#dadaeb','#bcbddc','#9e9ac8','#6a51a3']):palettes[k?1:0];
 const fmt=new Intl.NumberFormat(by('lang').value,{maximumFractionDigits:k===2?1:0});
 for(const [id,layer] of layers){
  if(m.value&&id!==m.value)continue;
  const n=historyNumber(id);let idx=n==null?-1:limits.findIndex(edge=>n<edge);
  if(n!=null&&idx===-1)idx=limits.length;
  layer.setStyle({fillColor:idx<0?'#999':colors[idx],fillOpacity:.78,color:id===m.value?'#a43c08':'#537069',weight:id===m.value?5:1});
 }
 drawTrend(fmt);
 drawPeriodChanges();
 const n=historyNumber(m.value);
 stamp.textContent=' '+slider.value+' · '+period;
 stamp.style.color=projected?'#693989':'#175840';
 valueLabel.textContent=m.value?m.selectedOptions[0].text+' · '+period+' · '+(n==null?'—':(k&&n>0?'+':'')+fmt.format(n)+(k===2?' %':'')):'';
 play.textContent=timer?tx('Pauza','Пауза','Pause'):tx('Ijro','Пуск','Play');
 legend.replaceChildren();
 colors.forEach((color,i)=>{const chip=document.createElement('span');chip.style.marginRight='1em';const swatch=document.createElement('b');swatch.textContent='■ ';swatch.style.color=color;chip.append(swatch,i===0?' < '+limits[0]:i===4?' ≥ '+limits[3]:limits[i-1]+' … < '+limits[i]);legend.append(chip)});
 legend.append(tx('Kulrang: ma’lumot yo‘q','Серый: нет данных','Gray: unavailable'));
}
function historyTranslate(){
 const prev=metric.value || '1';
 historyTitle.textContent=tx('Mahalla aholisi dinamikasi','Динамика населения махаллей','Mahalla population change');
 metric.replaceChildren(new Option(tx('Yillik o‘zgarish, kishi','Изменение за год, человек','Annual change, residents'),'1'),new Option(tx('Aholi soni','Численность населения','Population'),'0'),new Option(tx('Yillik o‘sish, %','Годовой прирост, %','Annual growth, %'),'2'));
 metric.value=prev;slider.min=prev==='0'?'2015':'2016';metric.setAttribute('aria-label',historyTitle.textContent);slider.setAttribute('aria-label',tx('Yil','Год','Year'));
 method.textContent=tx('2015–2026: Statistika agentligining rasmiy tuman jami (1-yanvar) mahallalarga taqsimlangan; 2027–2035: BMT WPP 2024 asosidagi prognoz. Barcha yillar uchun bir xil chegaralar.','2015–2026: официальные итоги районов (Агентство статистики, на 1 января), распределённые по махаллям; 2027–2035: прогноз на основе WPP 2024 ООН. Единые границы для всех лет.','2015–2026: official district totals (Statistics Agency, 1 January) allocated to mahallas; 2027–2035: projection based on UN WPP 2024. Same boundaries every year.');
 historyDraw();
}
function stopHistory(){clearInterval(timer);timer=null;}
metric.onchange=()=>{slider.min=metric.value==='0'?'2015':'2016';historyDraw()};
slider.oninput=()=>{stopHistory();historyDraw()};
play.onclick=()=>{if(timer)stopHistory();else{if(slider.value===slider.max)slider.value=slider.min;timer=setInterval(()=>{slider.value=Number(slider.value)+1;if(slider.value===slider.max)stopHistory();historyDraw()},850);}historyDraw()};
by('lang').addEventListener('change',historyTranslate);
historyTranslate();
fetch('/ochiq-mahalla/assets/passport/mahalla-history.b64').then(async response=>{
 if(!response.ok)throw Error(response.status);
 const bytes=Uint8Array.from(atob(await response.text()),c=>c.charCodeAt(0));
 series=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 historyDraw();
}).catch(()=>{method.textContent=tx('Ma’lumotlarni yuklashda xato','Ошибка загрузки данных','Population series could not be loaded')});

if(!map){map=L.map('researchMap');L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);map.attributionControl.addAttribution('<a href="https://github.com/pdlpad/SOATO">SOATO</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>')}
const overview=()=>map.fitBounds([[37.1,55.9],[45.7,73.2]],{animate:false});overview();
const schoolPins=L.layerGroup().addTo(map);
const healthPins=L.layerGroup().addTo(map);
const healthPanel=document.createElement("section");healthPanel.hidden=true;by("researchAtlas").after(healthPanel);
const schoolPanel=document.createElement('section');schoolPanel.hidden=true;by('researchAtlas').after(schoolPanel);
let schoolRender;
const controls=L.control({position:'topright'});
const panel=document.createElement('div');panel.className='facility-controls';
panel.hidden=true;controls.onAdd=()=>panel;controls.addTo(map);
L.DomEvent.disableClickPropagation(panel);L.DomEvent.disableScrollPropagation(panel);
const layerRows=new Map();
function layerToggle(action,parent=panel){
 const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');
 input.type='checkbox';label.append(input,text);parent.append(label);input.onchange=()=>action(input.checked);
 return {input,text};
}
for(const group of [schoolPins,healthPins]){
 const row=layerToggle(enabled=>enabled?group.addTo(map):group.remove());row.input.checked=true;layerRows.set(group,row);
}
const familyToggle=layerToggle(enabled=>{familyOnly=enabled;focusArea()});
const printButton=document.createElement('button');printButton.type='button';panel.append(printButton);
const counts=new Map();
function updateFacilityLegend(){
 panel.hidden=!layers.size;
 for(const [group,row] of layerRows){
  const count=counts.get(group),school=group===schoolPins;
  let text=school?tx('Maktablar','Школы','Schools'):tx('Tibbiyot','Медицина','Health');
  if(count){
   text+=' · '+count[0]+' '+tx('ichkarida','внутри','inside');
   if(m.value&&(count[1]||!count[0]))text+=' · '+count[1]+' '+(school?tx('tashqarida (≤150 m)','снаружи (≤150 м)','outside (≤150 m)'):tx('eng yaqin tashqarida','ближайших снаружи','nearest outside'));
  }
  row.text.textContent=text;row.input.checked=map.hasLayer(group);
 }
 familyToggle.text.textContent=tx('Faqat OShP / QVP','Только ПСВ / СВП','Family doctor points only');familyToggle.input.checked=familyOnly;
 printButton.textContent=tx('Dala tashrifi uchun ma’lumotnoma','Справка для выезда','Field visit brief');printButton.disabled=!m.value||!counts.has(schoolPins)||!counts.has(healthPins)||!accessText;
}
function recordCount(group,inside,outside=0){counts.set(group,[inside,outside]);updateFacilityLegend()}
function refreshSchools(){
 counts.clear();updateFacilityLegend();
 refreshHealth();
 schoolPins.clearLayers();schoolPanel.replaceChildren();
 schoolPanel.hidden=!layers.size || (m.value && !layers.has(m.value));
 if(schoolPanel.hidden)return;
 const body=document.createElement('div');body.className='profileGroup';schoolPanel.append(body);
 schoolRender=m.value?displaySchools(body,m.value):displayDistrictSchools(body);
}
by('lang').addEventListener('change',refreshSchools);
function clearMap(){queueMicrotask(planningUpdate);document.dispatchEvent(new Event('om:clear'));counts.clear();panel.hidden=true;healthPins.clearLayers();healthPanel.hidden=true;schoolPanel.hidden=true;schoolPanel.replaceChildren();schoolPins.clearLayers();stopHistory();historyPanel.hidden=true;geoVersion++;activeRow=null;layers.clear();if(polygons)polygons.remove();polygons=null;overview();by('researchStats').hidden=true}
let populationYear=2026, environmentYear=2025;
const pilotRows={"2612001":{"2024":[1317.4,35.869,96.788],"2025":[1317.4,35.869,96.788],"2026":[1462.9,26.508,98.337]},"2612002":{"2024":[564,92.766,100],"2025":[571.5,100,100],"2026":[560.1,100,100]},"2612003":{"2024":[487.3,100,100],"2025":[485.3,100,100],"2026":[532.1,100,100]},"2612004":{"2024":[642.3,94.616,100],"2025":[555.9,96.546,100],"2026":[562.5,100,100]},"2612005":{"2024":[554,100,100],"2025":[578.5,100,100],"2026":[457.2,100,100]},"2612006":{"2024":[972,53.153,100],"2025":[1003.5,48.88,100],"2026":[929.2,60.125,100]},"2612007":{"2024":[701.1,93.414,100],"2025":[699.9,93.414,100],"2026":[762.8,86.075,100]},"2612008":{"2024":[885.6,62.243,99.158],"2025":[837.3,76.355,100],"2026":[800.8,85.563,100]},"2612009":{"2024":[943.7,66.351,96.761],"2025":[951.5,66.046,96.228],"2026":[932.3,65.17,96.825]},"2612010":{"2024":[580.2,100,100],"2025":[555.6,100,100],"2026":[571.1,100,91.685]},"2612011":{"2024":[504.2,97.452,100],"2025":[519.4,97.452,100],"2026":[539.9,94.828,100]},"2612012":{"2024":[541.8,95.647,100],"2025":[507.1,97.502,100],"2026":[431.1,100,100]},"2612013":{"2024":[1035.1,43.309,100],"2025":[1017.8,43.309,100],"2026":[961.6,60.763,100]},"2612014":{"2024":[495.9,100,100],"2025":[499.3,100,100],"2026":[502.2,100,100]},"2612015":{"2024":[1196.1,42.759,100],"2025":[1032.9,49.153,98.579],"2026":[865.5,70.984,100]},"2612016":{"2024":[1045.7,34.605,100],"2025":[893.4,64.276,100],"2026":[817.5,94.011,100]},"2612017":{"2024":[697.3,95.665,100],"2025":[699.6,95.665,100],"2026":[487.9,95.658,98.329]},"2612018":{"2024":[871.6,63.399,92.384],"2025":[907.6,63.673,93.652],"2026":[973.4,57.688,93.73]},"2612019":{"2024":[507.7,100,100],"2025":[503.7,100,100],"2026":[452.2,100,100]},"2612020":{"2024":[484.6,100,100],"2025":[496.1,98.878,100],"2026":[687.3,95.047,100]},"2612021":{"2024":[1276.9,31.368,80.463],"2025":[1226.6,31.577,79.932],"2026":[1283.5,25.351,83.868]},"2612022":{"2024":[2299.8,0.124,98.799],"2025":[2300.2,0.124,98.799],"2026":[2335.4,0.124,98.794]},"2612023":{"2024":[1095.2,53.74,99.927],"2025":[1094.1,53.824,99.77],"2026":[1054.7,54.439,99.694]},"2612024":{"2024":[2574.8,0.781,100],"2025":[2524.6,0.592,99.714],"2026":[2488.9,0.593,99.584]},"2612025":{"2024":[2855.8,0,96.152],"2025":[2847.1,0,96.152],"2026":[3073.6,0,99.28]},"2612034":{"2024":[2008.3,19.649,96.918],"2025":[2093.9,16.907,96.929],"2026":[1052.2,47.942,97.657]},"2612035":{"2024":[479.7,100,100],"2025":[488.5,100,100],"2026":[469.7,100,100]},"2612036":{"2024":[1849.9,12.582,92.6],"2025":[1811.7,15.18,93.683],"2026":[1848.5,13.148,96.882]},"2612037":{"2024":[943.3,54.555,100],"2025":[948.4,53.541,100],"2026":[947,59.04,100]},"2612038":{"2024":[1300.5,27.024,94.48],"2025":[1446.8,16.038,96.425],"2026":[1306.3,26.86,98.484]}};
const kosonAccess={"1008001":[1290.5,34.106,94.249],"1008002":[15988.4,0,1.02],"1008003":[1259.7,54.179,82.65],"1008004":[998.4,53.36,94.121],"1008005":[1041.6,45.419,96.866],"1008006":[1123.2,40.089,99.233],"1008007":[1326,50.106,24.548],"1008008":[913.5,60.578,99.617],"1008009":[2261.6,0,91.205],"1008010":[1146,43.152,98.467],"1008011":[1031.3,55.721,82.395],"1008012":[1222.9,43.53,90],"1008013":[967.9,55.094,99.402],"1008014":[1271.2,45.686,92.913],"1008015":[826.8,81.221,22.154],"1008016":[1451.7,46.329,89.598],"1008017":[1292.2,67.515,46.649],"1008018":[877.8,67.144,99.385],"1008019":[1602.3,12.422,89.032],"1008020":[1623.2,57.949,83.713],"1008021":[907.8,59.415,97.715],"1008022":[905.8,66.035,86.217],"1008023":[1244.9,40.966,95.821],"1008024":[1206.9,39.296,96.887],"1008025":[1589.7,41.548,79.317],"1008026":[516.4,100,100],"1008027":[824.7,71.535,99.727],"1008028":[1110.1,52.337,97.256],"1008029":[1114,51.109,98.511],"1008030":[1232.7,27.159,87.826],"1008031":[855.4,69.856,100],"1008032":[1974.4,4.16,96.004],"1008033":[3304.6,36.876,91.813],"1008034":[1411,55.225,59.382],"1008035":[541.5,100,100],"1008036":[1353.5,20.262,85.354],"1008037":[972.6,71.542,54.711],"1008038":[986.7,64.142,67.875],"1008039":[2045.2,41.66,43.901],"1008040":[1625.1,36.73,58.124],"1008041":[1170.6,70.139,64.11],"1008042":[1924.5,22.772,69.79],"1008043":[1132.6,34.83,100],"1008044":[1156.2,39.779,69.102],"1008045":[1261.8,46.311,92.597],"1008046":[1650.4,29.575,38.864],"1008047":[1208.7,45.081,89.177],"1008048":[955.9,57.621,100],"1008049":[852.9,67.86,100],"1008050":[1534.8,60.63,96.795],"1008051":[931.4,59.725,95.88],"1008052":[952.8,61.707,90.382],"1008053":[2156.3,25.904,95.467],"1008054":[883.7,59.969,100],"1008055":[10935,0,15.037],"1008056":[1077.1,42.465,94.655],"1008057":[3844,8.096,31.416],"1008058":[1244.8,45.497,87.487],"1008059":[1305.4,29.673,94.523],"1008060":[1012.4,50.217,91.538],"1008061":[845.7,67.209,86.201],"1008062":[1166.3,37.983,97.425],"1008063":[1292.1,29.583,100],"1008064":[1975.5,27.018,79.434],"1008065":[884.3,64.868,98.121],"1008066":[1247.5,31.835,97.689],"1008067":[999.9,49.949,94.29],"1008068":[1670.9,41.146,71.301],"1008069":[1031.1,55.666,97.158],"1008070":[1332.8,30.008,83.711],"1008073":[6315.3,0,13.607],"1008074":[2174.9,37.505,42.468],"1008075":[1726.6,14.177,93.937],"1008076":[1774.3,25.388,37.12],"1008077":[564.2,99.143,100],"1008081":[null,null,null]};
let pilotYear=2026;
let schoolRecords;
function fetchSchools(){
 if(!schoolRecords)schoolRecords=fetch('/ochiq-mahalla/assets/giga-profiles.b64').then(async r=>{
  if(!r.ok)throw Error(r.status);
  const bytes=Uint8Array.from(atob(await r.text()),c=>c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 }).catch(e=>{schoolRecords=null;throw e});
 return schoolRecords;
}
function insideSchoolRing(x,y,ring){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
 }
 return inside;
}
function healthBoundaryDistance([lat,lon],geometry){
 const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
 const scaleX=111320*Math.cos(lat*Math.PI/180);
 let nearest=Infinity;
 for(const rings of polygons){
  if(insideSchoolRing(lon,lat,rings[0])&&!rings.slice(1).some(h=>insideSchoolRing(lon,lat,h)))return 0;
  for(const ring of rings)for(let i=1;i<ring.length;i++){
   const [ax,ay]=ring[i-1],[bx,by]=ring[i];
   const x=(ax-lon)*scaleX,y=(ay-lat)*111132,dx=(bx-ax)*scaleX,dy=(by-ay)*111132;
   const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
   nearest=Math.min(nearest,Math.hypot(x+t*dx,y+t*dy));
  }
 }
 return nearest;
}
function includeHealthPins(bounds){
 const expanded=L.latLngBounds(bounds.getSouthWest(),bounds.getNorthEast());
 if(map.hasLayer(healthPins))healthPins.eachLayer(pin=>expanded.extend(pin.getLatLng()));
 return expanded;
}
function bindAmenityName(marker,name,permanent=false){
 const label=document.createElement('span');
 label.textContent=name;
 return marker.bindTooltip(label,{permanent,direction:'top',offset:[0,-14]});
}
let healthRows,healthRequest,familyOnly=false;
function nearestHealth(rows,layer,includeOutside=false){
 const bounds=layer.getBounds(),geometry=layer.feature.geometry;
 // Distance to the bounding box is a lower bound for the polygon distance.
 const candidates=rows.map(row=>{
  const [lat,lon]=row;
  const dx=Math.max(bounds.getWest()-lon,lon-bounds.getEast(),0)*111320*Math.cos(lat*Math.PI/180);
  const dy=Math.max(bounds.getSouth()-lat,lat-bounds.getNorth(),0)*111132;
  return {row,lower:Math.hypot(dx,dy)};
 }).sort((a,b)=>a.lower-b.lower);
 let best=Infinity,visible=[],inside=[];
 for(const {row,lower} of candidates){
  if(lower>best+0.000001)break;
  const distance=healthBoundaryDistance(row,geometry);
  if(includeOutside&&distance===0){inside.push({row,distance});continue}
  if(distance<best){visible=[];best=distance}
  if(distance===best)visible.push({row,distance});
 }
 return inside.concat(visible);
}
function refreshHealth(){
 healthPins.clearLayers();healthPanel.replaceChildren();healthPanel.hidden=true;
 if(!layers.size)return;
 if(!healthRows){
  if(!healthRequest)healthRequest=Promise.all([get('/ochiq-mahalla/assets/national-health.json'),get('/ochiq-mahalla/assets/family-points.json')]).then(([rows,points])=>{
   for(const row of rows){const details=points[row[2]];if(details){row[4]='family_point';row.push(...details)}}
   healthRows=rows;if(layers.size)focusArea();
  }).catch(()=>{healthRequest=null;healthPanel.hidden=!layers.size;healthPanel.textContent=tx('Tibbiyot xaritasi yuklanmadi','Карта медучреждений не загрузилась','Health facility map could not be loaded')});
  return;
 }
 const selected=layers.get(m.value);
 const candidates=familyOnly?healthRows.filter(row=>row[4]==='family_point'):healthRows;
 const visible=selected?nearestHealth(candidates,selected):candidates.filter(row=>
  row[3]===d.value||(!row[3]&&Array.from(layers.values()).some(layer=>layer.getBounds().contains([row[0],row[1]])&&healthBoundaryDistance(row,layer.feature.geometry)===0))
 ).map(row=>({row,distance:0}));

   healthPanel.hidden=false;
   const title=document.createElement('h3');title.textContent=tx('Tibbiyot muassasalari','Медицинские учреждения','Health facilities');
   const note=document.createElement('p');note.textContent=tx('OpenStreetMap · 01.12.2026. Xaritalangan muassasalar; masofa mahalla chegarasidan to‘g‘ri chiziq bo‘yicha.','OpenStreetMap · 01.12.2026. Нанесённые учреждения; расстояние по прямой от границы махалли.','OpenStreetMap · 1 Dec 2026. Mapped facilities; straight-line distance from the mahalla boundary.');
   recordCount(healthPins,visible.filter(x=>x.distance===0).length,visible.filter(x=>x.distance>0).length);
   healthPanel.append(title,note);
   if(!visible.length){const empty=document.createElement('p');empty.textContent=tx('Bu hududda ushbu turdagi muassasa xaritaga kiritilmagan.','В этом районе такие учреждения не нанесены.','No matching facilities mapped in this district.');healthPanel.append(empty)}
 const labels={family_point:tx('Oilaviy shifokor punkti (OShP / QVP)','Пункт семейного врача (ПСВ / СВП)','Family doctor point (OShP / QVP)'),hospital:tx('Shifoxona','Больница','Hospital'),clinic:tx('Klinika','Клиника','Clinic'),doctors:tx('Shifokor qabuli','Врачебный кабинет','Doctors’ practice')};
 for(const {row:[lat,lon,key,group,category,original,uz,ru,en,address,locality],distance} of visible){
  const mappedName=tx(uz,ru,en)||original||uz||ru;
  const name=category==='family_point'&&mappedName?labels[category]+' · '+mappedName:mappedName||labels[category];
  const location=!selected?'':distance===0?tx('Mahalla ichida','Внутри махалли','Inside mahalla'):tx('Chegaradan tashqaridagi eng yaqin xaritalangan muassasa','Ближайшее нанесённое учреждение за границей махалли','Nearest mapped facility outside the boundary')+' · ≈ '+Math.round(distance)+' m';
  const info=document.createElement('div');const label=document.createElement('strong');label.textContent=name;
  const osm=document.createElement('a');osm.href='https://www.openstreetmap.org/'+({n:'node',w:'way',r:'relation'})[key[0]]+'/'+key.slice(1);osm.textContent='© OpenStreetMap contributors';
  const yandex=document.createElement('a');yandex.href='https://yandex.uz/maps/?pt='+lon+','+lat+'&z=17';yandex.textContent=tx('Yandex Xaritalarda ochish','Открыть в Яндекс Картах','Open in Yandex Maps');
  for(const link of [osm,yandex]){link.target='_blank';link.rel='noopener noreferrer'}
  info.append(label,document.createTextNode(location?' · '+location:''),document.createElement('br'),osm,' · ',yandex);
  if(category==='family_point'){
   const addressLine=document.createElement('div');
   addressLine.textContent=address?tx('OSM manzili','Адрес в OSM','OSM address')+' · '+address:tx('Ko‘cha manzili qayd etilmagan','Уличный адрес не указан','Street address unrecorded');
   info.append(addressLine);
   if(locality){const area=document.createElement('div');area.textContent=tx('Xaritadagi hudud','Территория на карте','Mapped locality')+' · '+locality;info.append(area)}
  }
  const icon=L.divIcon({className:'health-location-pin',html:'<span style="display:grid;place-items:center;border:2px solid white;border-radius:50%;background:#075d75;color:white;font:bold 20px sans-serif;width:24px;height:24px">+</span>',iconSize:[28,28],iconAnchor:[14,14]});
  const pin=L.marker([lat,lon],{icon,zIndexOffset:1500,title:name,alt:name}).bindPopup(info.cloneNode(true)).addTo(healthPins);
  pin.shareId=key;
  bindAmenityName(pin,name);
  const button=document.createElement('button');button.type='button';button.textContent=name;button.onclick=()=>{by('researchMap').scrollIntoView({block:'center'});map.setView([lat,lon],17);pin.openPopup()};
  label.replaceWith(button);healthPanel.append(info);
 }
}
function schoolMapLinks(lat,lon){
 const links=document.createElement('span');
 const osm=document.createElement('a'),yandex=document.createElement('a');
 osm.href='https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=18/'+lat+'/'+lon;
 osm.textContent=tx('OpenStreetMap xaritasida ochish','Открыть в OpenStreetMap','Open in OpenStreetMap');
 yandex.href='https://yandex.uz/maps/?pt='+lon+','+lat+'&z=18';
 yandex.textContent=tx('Yandex Xaritalarda ochish','Открыть в Яндекс Картах','Open in Yandex Maps');
 for(const link of [osm,yandex]){link.target='_blank';link.rel='noopener noreferrer'}
 links.append(osm,' · ',yandex);return links;
}
function schoolDirections(lat,lon,name){
 const section=document.createElement('details'),heading=document.createElement('summary');
 heading.textContent=tx('Maktab kirishigacha piyoda yo‘l','Пеший маршрут ко входу в школу','Walking route to school entrance');
 const note=document.createElement('p');
 note.textContent=tx('Asosiy darvozadan kirish nazarda tutilgan. Manzil sifatida maktabning xaritadagi nuqtasi ishlatiladi.','Предполагается вход через главные ворота. Ориентиром служит точка школы на карте.','Main-gate entry is assumed. Directions use the mapped school point as the destination.');
 const link=document.createElement('a'),url=new URL('https://yandex.uz/maps/');
 url.searchParams.set('rtext','~'+lat+','+lon);url.searchParams.set('rtt','pd');
 link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
 link.textContent=tx('Yandex Xaritalarda boshlanish joyini tanlash','Выбрать точку отправления в Яндекс Картах','Choose a starting point in Yandex Maps');
 section.append(heading,note,link);
 const pilot=m.value==='2610045'&&name.match(/^(297|312)\b/);
 if(pilot&&walkData){
  for(const route of walkData.routes.filter(r=>String(r.school)===pilot[1])){
   const start=walkData.origins[route.origin];
   button(section,start+' → № '+route.school+' · '+route.metres+' m',()=>{
    routeKey=route.origin+'-'+route.school;map.closePopup();renderWalk();
    if(routeLine)map.fitBounds(routeLine.getBounds(),{padding:[30,30]});
   });
  }
 }
 section.addEventListener('toggle',()=>map.eachLayer(layer=>{if(layer instanceof L.Popup&&layer.getElement()?.contains(section))layer.update()}));
 return section;
}
async function displayDistrictSchools(container){
 try{
  const schools=await fetchSchools();
  if(!container.isConnected)return;
  const areas=Array.from(layers.values(),layer=>{
   const g=layer.feature.geometry;
   return {bounds:layer.getBounds(),polys:g.type==='Polygon'?[g.coordinates]:g.coordinates};
  });
  const districtBounds=polygons.getBounds();
  const hits=schools.filter(([x,y])=>districtBounds.contains([y,x])&&areas.some(({bounds,polys})=>
   bounds.contains([y,x])&&polys.some(rings=>insideSchoolRing(x,y,rings[0])&&!rings.slice(1).some(r=>insideSchoolRing(x,y,r)))));
  recordCount(schoolPins,hits.length);
  for(const [x,y,name] of hits){
   const label=document.createElement('span');label.textContent=name;
   const icon=L.divIcon({className:'school-location-pin',html:'<span aria-hidden="true">🏫</span>',iconSize:[30,30],iconAnchor:[15,15]});
   const popup=document.createElement('div');popup.append(label,document.createElement('br'),schoolMapLinks(y,x),schoolDirections(y,x,name));
   const pin=L.marker([y,x],{icon,title:name,alt:name}).bindPopup(popup).addTo(schoolPins);
   pin.shareId=schoolShareId(y,x,name);
   bindAmenityName(pin,name);
  }
  container.textContent=tx('Xaritadagi mahallalar ichidagi Giga maktablari','Школы Giga внутри нанесённых на карту махаллей','Giga schools inside mapped mahalla boundaries')+' · '+hits.length;
 }catch{if(container.isConnected)container.textContent=tx('Maktablar yuklanmadi','Не удалось загрузить школы','Schools could not be loaded')}
}
async function displaySchools(container,id){
 id=String(id);
 const layer=layers.get(id);
 if(!layer)return;
 const tr=tx;
 const title=document.createElement('h3');
 title.textContent=tr('Mahalladagi maktablar · Giga','Школы махалли · Giga','Schools in this mahalla · Giga');
 container.append(title);
 try{
 const schools=await fetchSchools();if(!container.isConnected||m.value!==id||layers.get(id)!==layer)return;
 schoolPins.clearLayers();
 const bounds=layer.getBounds(),g=layer.feature.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
 const hits=schools.filter(([x,y])=>bounds.contains([y,x])&&polys.some(rings=>insideSchoolRing(x,y,rings[0])&&!rings.slice(1).some(r=>insideSchoolRing(x,y,r))));
 const metrics=document.createElement('div');metrics.className='profileMeasures';
 for(const [name,value] of [[tr('Xaritadagi maktablar','Школы на карте','Mapped schools'),hits.length],[tr('Optik tolali aloqa','Оптоволокно','Fiber optic'),hits.filter(s=>s[3]==='fiber optic').length]]){
 const card=document.createElement('article'),n=document.createElement('strong');card.textContent=name;n.textContent=value;card.append(n);metrics.append(card);}
 container.append(metrics);
 const note=document.createElement('p');note.textContent=tr('Giga koordinatalari mahalla chegarasi bo‘yicha tekshirildi. Chegaralar ustma-ust tushsa, maktab ikkala hududda ko‘rinishi mumkin. Aloqa turi profil ma’lumotidan olingan.','Отбор по координатам Giga. При пересечении границ школа может отображаться в обеих махаллях. Тип связи указан по профилю.','Counted by Giga coordinates. A school in overlapping polygons may appear in both. Connection types come from the profile snapshot.');container.append(note);
 const reporting=hits.filter(s=>s[5]>0);
 const ms=reporting.map(s=>s[6]).filter(Number.isFinite).sort((a,b)=>a-b);
 const latency=ms.length?(ms[(ms.length-1)>>1]+ms[ms.length>>1])/2:null;
 const meter=document.createElement('p');
 meter.textContent=tr('2026-yil noyabr · Hisobot bergan maktablar','Ноябрь 2026 · Школы с измерениями','November 2026 · Reporting schools')+' '+reporting.length+' / '+hits.length;
 if(latency!=null)meter.textContent+=' · '+tr('Median kechikish','Медианная задержка','Median latency')+' '+new Intl.NumberFormat(by('lang').value,{maximumFractionDigits:1}).format(latency)+' ms';
 container.append(meter);
 recordCount(schoolPins,hits.length);
 let displayed=hits;
 const nearby=new Map();
 if(!hits.length){
  container.append(tr('Mahalla ichida Giga maktab nuqtasi yo‘q.','Внутри махалли нет точек школ Giga.','No Giga school point inside the boundary.'));
  const candidates=schools.filter(([x,y])=>x>=bounds.getWest()-.0021&&x<=bounds.getEast()+.0021&&y>=bounds.getSouth()-.0015&&y<=bounds.getNorth()+.0015);
  for(const school of candidates){
   const [x,y]=school,sx=111320*Math.cos(y*Math.PI/180),sy=111132;let best=Infinity;
   for(const rings of polys)for(const ring of rings)for(let i=1;i<ring.length;i++){
    const [ax,ay]=ring[i-1],[bx,by]=ring[i],dx=(bx-ax)*sx,dy=(by-ay)*sy,px=(x-ax)*sx,py=(y-ay)*sy;
    const f=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)));
    best=Math.min(best,Math.hypot(px-f*dx,py-f*dy));
   }
   if(best<=150)nearby.set(school,Math.round(best));
  }
  displayed=[...nearby.keys()].sort((a,b)=>nearby.get(a)-nearby.get(b));
  recordCount(schoolPins,0,nearby.size);
  if(!displayed.length)return;
  map.fitBounds(includeHealthPins(L.latLngBounds([bounds.getSouthWest(),bounds.getNorthEast(),...displayed.map(s=>[s[1],s[0]])])),{padding:[30,30],maxZoom:17,animate:false});
 }
 const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ul');
 details.open=true;
 summary.textContent=tr('Maktablar va aloqa turi','Школы и тип связи','Schools and connection type');
 const types={'fiber optic':tr('Optik tolali','Оптоволокно','Fiber optic'),'No':tr('Ulanish yo‘q deb ko‘rsatilgan','Указано отсутствие подключения','Reported as no connection'),'unknown':tr('Noma’lum','Неизвестно','Unknown')};
 if(nearby.size)summary.textContent=tr('Chegaradan 150 m gacha tashqaridagi maktablar','Школы в пределах 150 м за границей махалли','Schools within 150 m outside the boundary');
 for(const school of displayed){
  const [lng,lat,name,type]=school;
  const locationNote=nearby.has(school)?tr('Chegaradan tashqarida','За границей махалли','Outside boundary')+' · ≈'+nearby.get(school)+' m · ':'';
  const description=locationNote+(types[type]||type)+' · '+tr('Noyabrda hisobot berilgan kunlar','Дни с измерениями в ноябре','November reporting days')+' '+school[5]+'/30';
  const popup=document.createElement('div'),heading=document.createElement('strong'),coords=document.createElement('small');
  heading.textContent=name;coords.textContent='Giga · '+lat.toFixed(5)+', '+lng.toFixed(5);
  popup.append(heading,document.createElement('br'),description,document.createElement('br'),coords,document.createElement('br'),schoolMapLinks(lat,lng),schoolDirections(lat,lng,name));
  const icon=L.divIcon({className:'school-location-pin',html:'<span aria-hidden="true">🏫</span>',iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-15]});
  const pin=L.marker([lat,lng],{icon,title:name,alt:name}).bindPopup(popup).addTo(schoolPins);
  pin.shareId=schoolShareId(lat,lng,name);
  bindAmenityName(pin,name,hits.length===1);
  const li=document.createElement('li'),button=document.createElement('button');
  button.type='button';button.textContent=name;
  button.onclick=()=>{by('researchMap').scrollIntoView({block:'center'});map.setView([lat,lng],Math.max(map.getZoom(),16),{animate:false});pin.openPopup()};
  li.append(button,' · '+description,document.createElement('br'),schoolMapLinks(lat,lng));list.append(li);
 }
 details.append(summary,list);container.append(details);
 }catch{container.append(tr('Giga ma’lumotlarini yuklab bo‘lmadi','Не удалось загрузить данные Giga','Giga profiles could not be loaded'))}
}
function mappedArea(id){return layers.get(String(id))?.feature.properties.area_km2}
function density(row,year){
 const population=row['conditional_calibrated_pop_'+year],area=mappedArea(row.mahalla_id);
 if(population==null||String(population).trim()===''||!Number.isFinite(Number(population))||Number(population)<0||!(area>0))return null;
 return Number(population)/area;
}
function densityLabel(){return tx('Aholi zichligi','Плотность населения','Population density')+' ('+populationYear+')'}
function densityUnit(){return tx('kishi/km²','чел./км²','residents/km²')}
function areaLabel(){return tx('Mahalla maydoni (xarita bo‘yicha)','Площадь махалли по карте','Mapped mahalla area')}
function renderProfile(row){
 row={...row,mapped_area_km2:mappedArea(row.mahalla_id),population_density:density(row,populationYear)};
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
 ['mapped_area_km2',areaLabel(),'km²',3],
 ['population_density',densityLabel(),densityUnit(),1],
 ...(populationYear===2026?[['estimated_age_7_13_2026_soato_share',pick('7–13 yoshdagi bolalar (2026)','Дети 7–13 лет (2026)','Children aged 7–13 (2026)'),'',0]]:[])]);
 const route=pick('Eksperimental model. ','Экспериментальная модель. ','Experimental model. ')+pick('Masofa yo‘l tarmog‘i bo‘yicha hisoblangan. Qamrov marshrut hisoblash mumkin bo‘lgan aholi ulushini bildiradi.','Расстояние рассчитано по дорожной сети. Охват показывает долю населения, для которой удалось построить маршрут.','Distances follow the mapped network. Coverage is the share of assigned population for which a route could be calculated.');
 const dist=pick('O‘rtacha yo‘l masofasi','Средняя длина маршрута','Mean route distance'),coverage=pick('Marshrut qamrovi','Охват маршрутизации','Routing coverage');
 group(pick('Maktabga borish','Доступ к школе','School access'),route,[['stage8_school_mean_route_m',dist,'m',0],['stage8_school_routable_pct',coverage,'%',1]]);
 if(kosonAccess[row.mahalla_id]){
   const [mean,near,covered]=kosonAccess[row.mahalla_id];
   row={...row,giga_mean:mean,giga_near:near,giga_coverage:covered};
   group(pick('Giga maktablarigacha piyoda masofa','Пешая доступность школ Giga','Walking access to Giga schools'),pick('WorldPop 2025, OSM yo‘llari (2026-yil yanvar) va Giga koordinatalari. Qo‘shni mahallalardagi maktablar ham hisobga olingan.','WorldPop 2025, дороги OSM за январь 2026 года и координаты Giga. Учтены школы соседних махаллей.','WorldPop 2025, January 2026 OSM roads and undated Giga school coordinates. Routes can cross mahalla boundaries.'),[['giga_mean',dist,'m',0],['giga_near',pick('Marshruti aniqlangan aholining 1 km ichidagi ulushi','В пределах 1 км среди жителей с маршрутом','Within 1 km among routable residents'),'%',1],['giga_coverage',coverage,'%',1]]);
 }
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
 document.dispatchEvent(new CustomEvent('om:profile',{detail:{id:String(row.mahalla_id),code:String(row.district_soato)}}));
}

function showStats(row){renderProfile(row);
 activeRow=row;const box=by('researchStats');box.replaceChildren();box.hidden=false;
 const title=document.createElement('b');title.textContent=row.name_latn+' · '+row.district_latn;box.append(title);
 const grid=document.createElement('div');grid.className='values';box.append(grid);
 const lang=by('lang').value;
 const labels={uz:['Aholi bahosi (2026)','Maktabgacha o‘rtacha yo‘l (m)','Maktabga marshrut qamrovi (%)'],en:['Estimated population (2026)','Mean route to school (m)','School routing coverage (%)'],ru:['Оценка населения (2026)','Средний путь до школы (м)','Охват маршрутизации до школ (%)']}[lang];
 ['conditional_calibrated_pop_'+populationYear,'stage8_school_mean_route_m','stage8_school_routable_pct'].forEach((key,i)=>{const a=document.createElement('article'),b=document.createElement('strong');a.textContent=i===0?labels[i].replace('2026',populationYear):labels[i];b.textContent=row[key]&&Number.isFinite(+row[key])?new Intl.NumberFormat(lang,{maximumFractionDigits:i===2?1:0}).format(+row[key]):'—';a.append(b);grid.append(a)});
 const area=mappedArea(row.mahalla_id),card=document.createElement("article"),number=document.createElement("strong");card.textContent=areaLabel();number.textContent=area==null?"—":new Intl.NumberFormat(lang,{maximumFractionDigits:3}).format(area)+" km²";card.append(number);grid.insertBefore(card,grid.children[1]);
 const densityCard=document.createElement('article'),densityNumber=document.createElement('strong'),value=density(row,populationYear);
 densityCard.textContent=densityLabel();densityNumber.textContent=value==null?'—':new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(value)+' '+densityUnit();densityCard.append(densityNumber);card.after(densityCard);
}
by('lang').addEventListener('change',()=>{if(activeRow)showStats(activeRow)});
function focusArea(){queueMicrotask(planningUpdate);updateInvestmentEntry();refreshSchools();
 if(polygons){
  for(const [id,layer] of layers){
   const visible=!m.value||id===m.value;
   if(visible&&!polygons.hasLayer(layer))polygons.addLayer(layer);
   if(!visible&&polygons.hasLayer(layer))polygons.removeLayer(layer);
  }
  const selected=layers.get(m.value);
  if(selected)map.fitBounds(includeHealthPins(selected.getBounds()),{paddingTopLeft:[25,25],paddingBottomRight:[25,25],maxZoom:17,animate:false});
  else if(layers.size)map.fitBounds(polygons.getBounds(),{padding:[18,18],animate:false});
 }
 historyDraw();
}
async function loadArea(code){const token=geoVersion;const collection=await get('/ochiq-mahalla/assets/boundaries/lo/'+encodeURIComponent(code.replaceAll('+','_'))+'.json');if(token!==geoVersion)return;
 by('researchAtlas').hidden=false;
 
 map.invalidateSize();polygons=L.geoJSON(collection,{bubblingMouseEvents:false,style:()=>({color:'#226749',weight:2,fillOpacity:.24}),onEachFeature:(feature,layer)=>{layers.set(feature.properties.id,layer);const label=document.createElement('span');label.textContent=feature.properties.name;layer.bindTooltip(label);layer.on('click',()=>{m.value=feature.properties.id;m.onchange()})}}).addTo(map);focusArea();if(activeRow)showStats(activeRow);document.dispatchEvent(new CustomEvent('om:area',{detail:{code}}))
}

r.onchange=async()=>{let v=++version;clearMap();clear(d);clear(m);by('record').hidden=true;by('researchProfile').hidden=true;translate();if(!r.value)return;let rows=await get('/ochiq-mahalla/assets/directory/'+r.value+'.json');if(v!==version)return;groups=rows;Object.entries(groups).sort((a,b)=>a[1][0].localeCompare(b[1][0],'uz')).forEach(([k,[n]])=>d.add(new Option(n,k)));d.disabled=false};
d.onchange=()=>{version++;clearMap();clear(m);by('record').hidden=true;by('researchProfile').hidden=true;translate();if(!d.value)return;groups[d.value][1].sort((a,b)=>a[1].localeCompare(b[1],'uz')).forEach(([k,n])=>m.add(new Option(n,k)));m.disabled=false;return loadArea(d.value)};
m.onchange=async()=>{let v=++version;activeRow=null;by('researchStats').hidden=true;by('record').hidden=true;by('researchProfile').hidden=true;focusArea();if(!m.value)return;let row=await get('/research/'+encodeURIComponent(m.value));if(v!==version)return;showStats(row);by('recordName').textContent=[row.region_latn,row.district_latn,row.name_latn].join(' › ');let list=by('rawFields');list.replaceChildren();Object.entries(row).forEach(([k,val])=>{let term=document.createElement('dt'),value=document.createElement('dd');term.textContent=k;value.textContent=val||'—';term.style.overflowWrap='anywhere';list.append(term,value)});by('record').hidden=false;by('record').open=false};

let extentRequest,clickSerial=0;
async function chooseHit(regionId,code,id){
 r.value=String(regionId);const pending=r.onchange(),expected=version;await pending;
 if(version!==expected)return;
 d.value=code;d.onchange();m.value=id;m.onchange();
}
const investmentButton=document.createElement('button');
investmentButton.type='button';
by('directoryNote').after(investmentButton);
const investmentBrief=document.createElement('p');
investmentButton.after(investmentBrief);
function updateInvestmentEntry(){
 investmentButton.textContent=tx('Mahalliy investitsiya loyihasini ko‘rib chiqish','Изучить местный инвестиционный проект','Explore a local investment');
 investmentBrief.hidden=m.value!=='2722002' || d.value!=='1727265';
 investmentBrief.textContent=tx(
  'Bunyodkor · Maktabga qatnov. Bolalar maktabga qaysi yo‘ldan boradi? Yo‘lning qaysi qismini yaxshilash kerakligini aholi bilan aniqlang.',
  'Бунёдкор · Дорога в школу. Каким маршрутом дети ходят в школу? Уточните у жителей, какие участки пути требуют улучшения.',
  'Bunyodkor · School access. Which route do children take to school? Ask residents which sections, if any, need improvement.');
}
window.OM={map,layers,chooseHit,get district(){return d.value},get mahalla(){return m.value}};
investmentButton.onclick=async()=>{
 await chooseHit(12,'1727265','2722002');
 updateInvestmentEntry();
};
for(const control of [r,d,m,by('lang')])control.addEventListener('change',updateInvestmentEntry);
updateInvestmentEntry();

// National name search: one box over every mapped mahalla, so users need not know the district first.
const searchBox=by('mahallaSearch'),searchLabel=document.createElement('label'),searchCaption=document.createElement('span'),searchInput=document.createElement('input'),searchList=document.createElement('ul'),searchStatus=document.createElement('p');
searchInput.type='search';searchInput.autocomplete='off';searchInput.spellcheck=false;searchInput.setAttribute('aria-controls','mahallaSearchResults');
searchList.id='mahallaSearchResults';searchStatus.setAttribute('aria-live','polite');searchStatus.className='search-status';
searchLabel.append(searchCaption,searchInput);searchBox.append(searchLabel,searchStatus,searchList);searchBox.hidden=false;
const cyrillic={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'s',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ў:'o',қ:'q',ғ:'g',ҳ:'h'};
const fold=text=>text.toLowerCase().replace(/[а-яёўқғҳ]/g,c=>cyrillic[c]??c).normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/[ʻʼ‘’'`´ʹ]/g,'').replace(/\s+/g,' ').trim();
let searchIndex=null,searchLoading=null;
function loadSearchIndex(){
 searchLoading??=Promise.all(names.map((_,i)=>get('/ochiq-mahalla/assets/directory/'+i+'.json'))).then(files=>{
  searchIndex=[];
  files.forEach((file,region)=>{for(const [code,[district,rows]] of Object.entries(file))for(const [id,name] of rows)searchIndex.push({region,code,id,name,district,key:fold(name)})});
  searchIndex.sort((a,b)=>a.name.localeCompare(b.name,'uz'));
 }).catch(error=>{searchLoading=null;throw error});
 return searchLoading;
}
function searchTranslate(){
 searchCaption.textContent=tx('Mahallani nomi bo‘yicha qidirish','Поиск махалли по названию','Find a mahalla by name');
 searchInput.placeholder=tx('Masalan: Navbahor','Например: Навбахор','For example: Navbahor');
 runSearch();
}
async function runSearch(){
 const query=fold(searchInput.value);
 searchList.replaceChildren();
 if(query.length<2){searchStatus.textContent='';return}
 try{await loadSearchIndex()}catch{searchStatus.textContent=tx('Qidiruv ochilmadi.','Поиск недоступен.','Search is unavailable.');return}
 if(fold(searchInput.value)!==query)return;
 const tiers=[[],[],[],[]];
 for(const row of searchIndex){const at=row.key.indexOf(query);if(at<0)continue;tiers[row.key===query?0:at===0?1:row.key.includes(' '+query)?2:3].push(row)}
 const hits=tiers.flat(),shown=hits.slice(0,12);
 searchStatus.textContent=hits.length?tx(`${hits.length} ta mahalla topildi`,`Найдено махаллей: ${hits.length}`,`${hits.length} mahalla${hits.length===1?'':'s'} found`)+(hits.length>shown.length?tx(' · birinchi 12 tasi',' · первые 12',' · first 12 shown'):''):tx('Mos mahalla topilmadi','Совпадений нет','No matching mahallas');
 for(const hit of shown){
  const item=document.createElement('li'),button=document.createElement('button'),name=document.createElement('strong'),place=document.createElement('span');
  button.type='button';name.textContent=hit.name;place.textContent=hit.district+' · '+names[hit.region];button.append(name,place);
  button.onclick=async()=>{searchList.replaceChildren();searchStatus.textContent='';searchInput.value=hit.name;await chooseHit(hit.region,hit.code,hit.id);updateInvestmentEntry();by('researchAtlas').scrollIntoView({behavior:'smooth',block:'nearest'})};
  item.append(button);searchList.append(item);
 }
}
searchInput.addEventListener('input',runSearch);
searchInput.addEventListener('focus',()=>{loadSearchIndex().catch(()=>{})},{once:true});
searchInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();searchList.querySelector('button')?.click()}else if(event.key==='ArrowDown'){event.preventDefault();searchList.querySelector('button')?.focus()}else if(event.key==='Escape'){searchInput.value='';runSearch()}});
searchList.addEventListener('keydown',event=>{const items=[...searchList.querySelectorAll('button')],at=items.indexOf(document.activeElement);if(at<0)return;if(event.key==='ArrowDown'){event.preventDefault();items[Math.min(at+1,items.length-1)].focus()}else if(event.key==='ArrowUp'){event.preventDefault();(at?items[at-1]:searchInput).focus()}});
by('lang').addEventListener('change',searchTranslate);searchTranslate();
map.on('click',async event=>{
 const serial=++clickSerial,initialVersion=version,{lat,lng}=event.latlng;
 const popup=L.popup().setLatLng(event.latlng).setContent(tx('Mahalla qidirilmoqda…','Поиск махалли…','Finding mahalla…')).openOn(map);
 try{
  extentRequest??=get('/ochiq-mahalla/assets/boundaries/extents.json').catch(e=>{extentRequest=null;throw e});
  const candidates=(await extentRequest).filter(([,code,w,s,e,n])=>lng>=w&&lng<=e&&lat>=s&&lat<=n);
  const hits=(await Promise.all(candidates.map(async([regionId,code])=>{
   const data=await get('/ochiq-mahalla/assets/boundaries/lo/'+encodeURIComponent(code.replaceAll('+','_'))+'.json');
   return data.features.filter(f=>{
    const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    return polys.some(rings=>insideSchoolRing(lng,lat,rings[0])&&!rings.slice(1).some(ring=>insideSchoolRing(lng,lat,ring)));
   }).map(f=>[regionId,code,f.properties]);
  }))).flat();
  if(serial!==clickSerial||initialVersion!==version||!map.hasLayer(popup))return;
  const select=([rid,code,feature])=>{map.closePopup(popup);return chooseHit(rid,code,feature.id)};
  if(hits.length===1){await select(hits[0]);return}
  const content=document.createElement('div');content.textContent=hits.length?tx('Mahallani tanlang','Выберите махаллю','Choose a mahalla'):tx('Bu nuqtada mahalla chegarasi topilmadi','В этой точке махалля не найдена','No mapped mahalla at this point');
  for(const hit of hits){const b=document.createElement('button');b.textContent=hit[2].name;b.onclick=()=>select(hit);content.append(document.createElement('br'),b)}
  popup.setContent(content);
 }catch{if(map.hasLayer(popup))popup.setContent(tx('Chegaralarni yuklab bo‘lmadi','Не удалось загрузить границы','Could not load boundaries'))}
});
function schoolShareId(lat,lon,name){return ['school',lat,lon,name].join('|')}
const shareButton=document.createElement('button'),shareStatus=document.createElement('span'),linkField=document.createElement('input');
shareButton.type='button';shareStatus.setAttribute('role','status');linkField.readOnly=true;linkField.hidden=true;
investmentButton.after(shareButton,shareStatus,linkField);
function shareTranslate(){
 shareButton.textContent=tx('Bu ko‘rinishni ulashish','Поделиться видом карты','Share this view');
 linkField.setAttribute('aria-label',tx('Havola','Ссылка','Share link'));
 shareStatus.textContent='';linkField.hidden=true;
}
by('lang').addEventListener('change',shareTranslate);shareTranslate();
function markers(){return [...healthPins.getLayers(),...schoolPins.getLayers(),...accessTypes.flatMap(t=>t.group.getLayers())]}
function viewURL(){
 const url=new URL('/',location.origin),q=url.searchParams,center=map.getCenter();
 q.set('view','1');q.set('lang',by('lang').value);
 for(const [key,value] of [['region',r.value],['district',d.value],['mahalla',m.value]])if(value)q.set(key,value);
 q.set('lat',center.lat.toFixed(6));q.set('lon',center.lng.toFixed(6));q.set('zoom',map.getZoom());
 q.set('year',slider.value);q.set('metric',metric.value);
 if(familyOnly)q.set('family','1');
 const pin=markers().find(marker=>marker.isPopupOpen());
 if(pin?.shareId)q.set('pin',pin.shareId);
 if(!map.hasLayer(schoolPins))q.set('schools','0');
 if(!map.hasLayer(healthPins))q.set('health','0');
 for(const t of accessTypes)if(t.toggle.input.checked)q.set(t.key,'1');
 if(second)q.set('compare',second.id);
 if(routeKey&&m.value==='2610045')q.set('route',routeKey);
 return url;
}
shareButton.onclick=async()=>{
 const url=viewURL();
 linkField.value=url.href;linkField.hidden=false;
 try{await navigator.clipboard.writeText(url.href);shareStatus.textContent=tx(' Havola nusxalandi.',' Ссылка скопирована.',' Link copied.')}
 catch{linkField.focus();linkField.select();shareStatus.textContent=tx(' Havolani nusxalang.',' Скопируйте ссылку.',' Copy the link.')}
};
async function restoreView(q){
 const select=(control,value)=>{if(value===null||!Array.from(control.options).some(o=>o.value===value))return false;control.value=value;return true};
 if(select(by('lang'),q.get('lang')))by('lang').dispatchEvent(new Event('change'));
 for(const t of accessTypes)if(q.get(t.key)==='1'){if(extraType(t))extraLayers.open=true;t.toggle.input.checked=true;t.group.addTo(map)}
 familyOnly=q.get('family')==='1';
 if(q.get('schools')==='0')schoolPins.remove();
 if(q.get('health')==='0')healthPins.remove();
 if(select(metric,q.get('metric')))metric.onchange();
 const year=Number(q.get('year'));if(year>=Number(slider.min)&&year<=Number(slider.max))slider.value=year;
 if(select(r,q.get('region'))){
  await r.onchange();
  if(select(d,q.get('district'))){
   await d.onchange();
   if(select(m,q.get('mahalla')))await m.onchange();
   await healthRequest;await schoolRender;
  }
 }
 if(q.has('compare')){await loadSearchIndex();second=searchIndex.find(hit=>String(hit.id)===q.get('compare'));lookup.value=second?.name||''}
 routeKey=q.get('route')||'';planningUpdate();await renderAccess();
 const pin=markers().find(marker=>marker.shareId===q.get('pin'));
 if(pin)pin.openPopup();
 const lat=Number(q.get('lat')),lon=Number(q.get('lon')),zoom=Number(q.get('zoom'));
 if(['lat','lon','zoom'].every(key=>q.has(key))&&Math.abs(lat)<=85&&Math.abs(lon)<=180&&Number.isInteger(zoom)&&zoom>=0&&zoom<=19){
  map.stop();map.setView([lat,lon],zoom,{animate:false});
 }
 by('researchMap').scrollIntoView({block:'center'});
}
// Use the same SOATO names and translations as the SIAT population chart.
const briefTerritories=new Map();
get('/ochiq-mahalla/assets/population.json').then(rows=>{
 for(const row of rows)briefTerritories.set(row.c,row.n);
}).catch(()=>{ /* The directory names remain available offline. */ });
function briefLocation(){
 const lang=by('lang').value,index=['uz','ru','en'].indexOf(lang);
 const codes=d.value.split('+'),regionCode=codes[0].slice(0,4);
 const regionName=r.selectedOptions[0].text;
 const region=briefTerritories.get(regionCode)?.[index] ||
  (/viloyati|shahri|Respublikasi/i.test(regionName)?regionName:regionName+' viloyati');
 const districtNames=codes.map(code=>briefTerritories.get(code)?.[index]);
 const district=districtNames.every(Boolean)?districtNames.join(' / '):d.selectedOptions[0].text;
 const name=m.selectedOptions[0].text;
 const mahalla=tx(name+' mahallasi','махалля '+name,name+' mahalla');
 return [region,district,mahalla].join(' → ');
}
printButton.onclick=()=>printFieldBrief({
 title:tx('Dala tashrifi uchun ma’lumotnoma','Справка для выезда','Field visit brief'),
 place:briefLocation(),
 geometry:layers.get(m.value).feature.geometry,
 groups:[schoolPins,healthPins].map((group,i)=>({school:!i,shown:map.hasLayer(group),label:layerRows.get(group).text.textContent,pins:group.getLayers().map(pin=>({point:pin.getLatLng(),name:pin.options.title}))})).concat(accessTypes.filter(t=>map.hasLayer(t.group)).map(t=>({shown:true,color:t.color,symbol:t.icon,label:tx(...t.labels),pins:t.group.getLayers().map(pin=>({point:pin.getLatLng(),name:pin.options.title}))}))),
 family:familyOnly?familyToggle.text.textContent:'',
 population:series[m.value]?.[Number(slider.value)-2015],year:slider.value,area:mappedArea(m.value),
 extra:[accessText,reportText,walk.querySelector('select')?.value?walk.querySelector('p').textContent+'\n'+walk.querySelector('select').selectedOptions[0].text: null].filter(Boolean),url:viewURL(),tx
});
const planning=document.createElement('section'), tasks=document.createElement('nav');
investmentBrief.after(tasks);
by('researchAtlas').after(planning);
const compareTitle=document.createElement('h3'),lookup=document.createElement('input'),suggest=document.createElement('div'),comparison=document.createElement('div'),walk=document.createElement('div');
planning.append(compareTitle,lookup,suggest,comparison,walk);
let second=null,comparisonVersion=0,routeLine,routeKey='',walkData,reportText='';
const comparisons=new Map();
function button(parent,label,action){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;parent.append(b);return b;
}
function taskLinks(){
 tasks.replaceChildren();
 for(const [label,target] of [
  [tx('Aholi qayerda o‘zgarmoqda?','Где меняется население?','Where is population changing?'),historyPanel],
  [tx('Maktab va tibbiyotga kirish','Доступ к школам и медучреждениям','Explore access to schools and healthcare'),by('researchAtlas')],
  [tx('Dala tashrifini tayyorlash','Подготовить выезд','Prepare a field visit'),printButton]]){
  button(tasks,label,async()=>{if(!m.value)await chooseHit(11,'1726262','2610045');target.scrollIntoView({block:'center'});target.focus({preventScroll:true})});
 }
}
async function facts(hit){
 const key=hit.code+'/'+hit.id;
 if(comparisons.has(key))return comparisons.get(key);
 let layer=hit.code===d.value&&layers.get(String(hit.id));
 if(!layer){
  const collection=await get('/ochiq-mahalla/assets/boundaries/lo/'+encodeURIComponent(hit.code.replaceAll('+','_'))+'.json');
  const f=collection.features.find(x=>String(x.properties.id)===String(hit.id));
  layer=L.geoJSON(f).getLayers()[0];
 }
 const schools=await fetchSchools(),bounds=layer.getBounds(),geometry=layer.feature.geometry;
 let inside=0,near=0;
 for(const [lon,lat] of schools){
  if(lat<bounds.getSouth()-.003||lat>bounds.getNorth()+.003||lon<bounds.getWest()-.003||lon>bounds.getEast()+.003)continue;
  const metres=healthBoundaryDistance([lat,lon],geometry);
  if(metres===0)inside++;else if(metres<=150)near++;
 }
 await healthRequest;
 const points=healthRows&&nearestHealth(healthRows.filter(x=>x[4]==='family_point'),layer);
 const access=await Promise.all(accessTypes.map(t=>localFacts(t,layer).catch(()=>null)));
 const result={area:layer.feature.properties.area_km2,inside,near,points,access};
 if(points&&access.every(Boolean))comparisons.set(key,result);
 return result;
}
async function compare(){
 const v=++comparisonVersion;
 comparison.replaceChildren();reportText='';
 if(!m.value||!second)return;
 try{
 const first={id:m.value,code:d.value},other=second;
 const data=await Promise.all([facts(first),facts(other)]);
 if(v!==comparisonVersion)return;
 const year=Number(slider.value),fmt=new Intl.NumberFormat(by('lang').value,{maximumFractionDigits:2});
 const table=document.createElement('table');
 const header=table.insertRow();
 for(const name of [String(year),briefLocation(),[names[other.region],other.district,other.name].join(' → ')]){
  const th=document.createElement('th');th.textContent=name;header.append(th);
 }
 const pops=[first,other].map(x=>series[x.id]?.[year-2015]);
 const rows=[
 [year>2026?tx('Aholi prognozi','Прогноз населения','Projected population'):tx('Aholi (rasmiy tuman jami, taqsimlangan)','Население (официальный итог района, распределён)','Population (official district total, allocated)'),pops],
 [areaLabel()+' (km²)',data.map(x=>x.area)],
 [tx('Aholi zichligi','Плотность населения','Population density')+' ('+year+', '+densityUnit()+')',data.map((x,i)=>x.area>0&&pops[i]!=null?pops[i]/x.area:null)],
 [tx('Chegara ichidagi maktablar','Школы внутри границы','School pins inside'),data.map(x=>x.inside)],
 [tx('Tashqaridagi maktablar (≤150 m)','Школы снаружи (≤150 м)','School pins outside (≤150 m)'),data.map(x=>x.near)],
 [tx('Ichkaridagi OShP','ПСВ внутри границы','Family doctor points inside'),data.map(x=>x.points?.filter(p=>p.distance===0).length)],
 [tx('Eng yaqin OShP, chegaradan (m)','Ближайший ПСВ, от границы (м)','Nearest family doctor point, from boundary (m)'),data.map(x=>x.points?.length?Math.round(x.points[0].distance):null)]];
 accessTypes.forEach((t,i)=>rows.push([tx(...t.labels)+' · '+insideText(),data.map(x=>x.access[i]?.inside.length)],[tx(...t.labels)+' · '+outsideText()+' (m)',data.map(x=>x.access[i]?.outside?Math.round(x.access[i].outside.distance):null)]));
 for(const [name,vals] of rows){const tr=table.insertRow();for(const value of [name,...vals.map(x=>x==null?'—':fmt.format(x))])tr.insertCell().textContent=value}
 const note=document.createElement('p');note.textContent=tx('Giga va OSM xarita nuqtalari. 0 — xaritada topilmadi.','Точки Giga и OSM. 0 означает отсутствие нанесённых точек.','Giga and OSM mapped points. Zero means no matching pin was mapped.');
 comparison.append(table,note);reportText=Array.from(table.rows,row=>Array.from(row.cells,c=>c.textContent).join(' | ')).join('\n')+'\n'+note.textContent;
 }catch{if(v===comparisonVersion)comparison.textContent=tx('Taqqoslash yuklanmadi','Сравнение не загрузилось','Comparison unavailable')}
}
lookup.oninput=async()=>{
 const query=fold(lookup.value);suggest.replaceChildren();if(!query)return;
 try{await loadSearchIndex();if(query!==fold(lookup.value))return;
 for(const hit of searchIndex.filter(x=>String(x.id)!==m.value&&x.key.includes(query)).sort((a,b)=>Number(b.code===d.value)-Number(a.code===d.value)).slice(0,10))
 button(suggest,[names[hit.region],hit.district,hit.name].join(' → '),()=>{second=hit;lookup.value=hit.name;suggest.replaceChildren();compare()});
 }catch{suggest.textContent=tx('Qidiruv ochilmadi','Поиск недоступен','Search unavailable')}
};
function renderWalk(){
 if(routeLine){routeLine.remove();routeLine=null}walk.replaceChildren();
 if(m.value!=='2610045'||!walkData||!map.hasLayer(schoolPins))return;
 const title=document.createElement('h3'),note=document.createElement('p'),pick=document.createElement('select');
 title.textContent=tx('O‘rikzor · Maktabga piyoda yo‘l','Урикзор · Пешком к школе','O‘rikzor · Walking to school');
 note.textContent=tx('OSM ko‘chalari bo‘yicha maktab hududi yaqiniga yo‘l. Asosiy darvozadan kirish nazarda tutilgan.','Путь по улицам OSM до точки у территории школы. Предполагается вход через главные ворота.','Routes follow mapped OSM streets to a point near the school grounds. Main-gate entry is assumed.');
 pick.setAttribute('aria-label',title.textContent);
 pick.add(new Option(tx('Yo‘lni tanlang','Выберите маршрут','Choose a route'),''));
 for(const route of walkData.routes){pick.add(new Option(walkData.origins[route.origin]+' → № '+route.school+' · '+route.metres+' m',route.origin+'-'+route.school))}
 pick.value=routeKey;function draw(){if(routeLine)routeLine.remove();const route=walkData.routes.find(x=>x.origin+'-'+x.school===pick.value);routeLine=route?L.polyline(route.coords,{color:'#654296',weight:5}).addTo(map):null}
 pick.onchange=()=>{routeKey=pick.value;draw();if(routeLine)map.fitBounds(routeLine.getBounds(),{padding:[30,30]})};
 draw();walk.append(title,note,pick);
}
map.on('layerremove layeradd',event=>{if(event.layer===schoolPins)renderWalk()});
const localAccess=document.createElement('section');
planning.prepend(localAccess);
const accessTypes=[
 {key:'preschools',labels:['Bog‘chalar','Детские сады','Preschools'],icon:'◆',color:'#8b457a'},
 {key:'stops',labels:['Avtobus bekatlari','Автобусные остановки','Bus stops'],icon:'■',color:'#205c9e'},
 {key:'markets',labels:['Bozorlar','Базары и рынки','Bazaars and markets'],icon:'B',color:'#823a0b'},
 {key:'water',labels:['Ichimlik suvi nuqtalari','Точки питьевой воды','Drinking-water points'],icon:'≈',color:'#005e88'},
 {key:'pharmacies',labels:['Dorixonalar','Аптеки','Pharmacies'],icon:'℞',color:'#12603e'},
 {key:'parks',labels:['Bog‘lar','Парки','Parks'],icon:'♣',color:'#3c6110'},
 {key:'playgrounds',labels:['Bolalar maydonchalari','Детские площадки','Playgrounds'],icon:'★',color:'#883a73'},
 {key:'sports',labels:['Sport maydonlari va inshootlari','Спортплощадки и сооружения','Sports grounds and facilities'],icon:'●',color:'#6346a1'}
];
const insideText=()=>tx('chegara ichida','внутри границы','inside the boundary');
const outsideText=()=>tx('eng yaqin tashqi nuqta','ближайшая точка снаружи','nearest outside');
const accessSource=()=>tx('© OpenStreetMap · 01.12.2026. Masofa chegaradan to‘g‘ri chiziq bo‘yicha. Xarita qamrovi noma’lum.','© OpenStreetMap · 01.12.2026. Расстояние по прямой от границы. Полнота карты неизвестна.','© OpenStreetMap · 1 Dec 2026. Straight-line distance from the boundary. Map coverage is unknown.');
const extraLayers=document.createElement('details'),extraLabel=document.createElement('summary');
extraLayers.append(extraLabel);panel.append(extraLayers);
const extraType=t=>!['stops','preschools'].includes(t.key);
const accessCaveat=()=>tx('Ichimlik suvi belgisi suv sifati yoki ta’minot uzluksizligini tasdiqlamaydi. Jamoat uchun ochiqlik ayrim joylarda noma’lum.','Отметка питьевой воды не подтверждает качество или бесперебойную подачу. Общедоступность отдельных объектов неизвестна.','Water quality and reliability are unverified. Public access is unknown where no access tag is recorded.');
for(const type of accessTypes){
 type.group=L.layerGroup();type.cache=new Map();
 type.toggle=layerToggle(on=>{if(on)type.group.addTo(map);else type.group.remove();},extraType(type)?extraLayers:panel);
}
async function localFacts(type,layer){
 const id=layer.feature.properties.id;
 if(type.cache.has(id))return type.cache.get(id);
 type.loading??=fetch('/ochiq-mahalla/assets/'+type.key+'.b64').then(async response=>{
  if(!response.ok)throw Error(response.status);
  const bytes=Uint8Array.from(atob(await response.text()),c=>c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 }).catch(error=>{type.loading=null;throw error});
 const hits=nearestHealth(await type.loading,layer,true);
 const result={inside:hits.filter(h=>h.distance===0),outside:hits.find(h=>h.distance>0)};
 type.cache.set(id,result);return result;
}
let accessVersion=0,accessText='';
async function renderAccess(){
 const version=++accessVersion,layer=layers.get(m.value);
 extraLabel.textContent=tx('Qo‘shimcha obyektlar','Другие объекты','More amenities');
 localAccess.replaceChildren();accessText='';printButton.disabled=true;
 for(const t of accessTypes){
  t.group.clearLayers();t.toggle.input.disabled=!layer;t.toggle.text.textContent=tx(...t.labels);
 }
 if(!layer)return;
 const note=document.createElement('small');note.textContent=accessSource()+' '+accessCaveat();
 localAccess.append(note);
 const results=await Promise.allSettled(accessTypes.map(t=>localFacts(t,layer)));
 if(version!==accessVersion)return;
 const lines=[];
 results.forEach((result,i)=>{
  const type=accessTypes[i],title=tx(...type.labels),p=document.createElement('p');
  localAccess.insertBefore(p,note);
  if(result.status==='rejected'){p.textContent=title+' · '+tx('Ma’lumot yuklanmadi','Данные не загрузились','Data unavailable');lines.push(p.textContent);return}
  const {inside,outside}=result.value;
  const name=row=>({ru:row[5],uz:row[4],en:row[6]}[by('lang').value])||row[3]||title+' · OSM '+row[2];
  p.textContent=title+' · '+inside.length+' '+insideText();
  if(outside)p.append(' · '+outsideText()+': '+name(outside.row)+' ('+Math.round(outside.distance)+' m)');
  lines.push(p.textContent);
  for(const hit of outside?[...inside,outside]:inside){
   const [lat,lon,id]=hit.row,label=name(hit.row),desc=hit.distance?outsideText()+' · '+Math.round(hit.distance)+' m':insideText();
   const marker=L.marker([lat,lon],{title:label,icon:L.divIcon({className:'',html:'<b style="color:'+type.color+';background:white;border:1px solid;border-radius:4px;padding:2px">'+type.icon+'</b>',iconSize:[18,18]})});
   const popup=document.createElement('div');popup.append(label,document.createElement('br'),desc);
   if(extraType(type))popup.append(document.createElement('br'),tx('OSM kirish belgisi','Доступ по OSM','OSM access tag')+' · '+(hit.row[7]||tx('noma’lum','неизвестно','unknown')));
   popup.append(document.createElement('br'),schoolMapLinks(lat,lon));
   bindAmenityName(marker,label);marker.bindPopup(popup);marker.shareId=type.key+'-'+id;marker.addTo(type.group);
   if(hit===outside)button(p,tx('Xaritada ko‘rish','Показать на карте','Show on map'),()=>{
    type.toggle.input.checked=true;type.group.addTo(map);map.setView(marker.getLatLng(),16);marker.openPopup();
   });
  }
 });
 accessText=lines.concat(note.textContent).join('\n');updateFacilityLegend();
}

function planningUpdate(){
 renderAccess();
 planning.hidden=!m.value;
 compareTitle.textContent=tx('Ikki mahallani taqqoslash','Сравнить две махалли','Compare two mahallas');
 lookup.placeholder=tx('Ikkinchi mahalla nomi','Название второй махалли','Second mahalla name');lookup.setAttribute('aria-label',lookup.placeholder);
 compare();renderWalk();
}
taskLinks();planningUpdate();
by('lang').addEventListener('change',()=>{taskLinks();planningUpdate()});
get('/ochiq-mahalla/assets/orikzor-walk.json').then(data=>{walkData=data;renderWalk()}).catch(()=>{});

const shared=new URLSearchParams(location.search);
if(shared.get('view')==='1')restoreView(shared).catch(()=>{shareStatus.textContent=tx('Havola qisman ochildi.','Ссылка открыта частично.','Part of this view could not be loaded.')});
})();