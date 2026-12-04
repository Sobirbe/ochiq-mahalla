(async function(){
 const box=document.querySelector('#populationTimeline');
 const response=await fetch('/assets/population.json');
 if(!response.ok)return;
 const rows=await response.json();
 const make=(tag)=>box.appendChild(document.createElement(tag));
 const title=make('h2'),note=make('p'),region=make('select'),area=make('select'),slide=make('input'),play=make('button'),year=make('strong'),summary=make('p'),canvas=make('div');
 slide.type='range';slide.min=2016;slide.max=2026;slide.value=2026;
 canvas.style.height='min(52vh,450px)';
 const map=L.map(canvas,{scrollWheelZoom:false}).setView([41.4,64.5],6);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(map);
 const markers=L.layerGroup().addTo(map),lang=document.querySelector('#lang');
 let timer=null;
 const index=()=>['uz','ru','en'].indexOf(lang.value);
 const t=(a,b,c)=>[a,b,c][index()];
 const all=()=>t('Barchasi','Все','All');
 function options(select,list,current){
  select.replaceChildren(new Option(all(),''));
  for(const row of list)select.add(new Option(row.n[index()],row.c));
  select.value=list.some(r=>r.c===current)?current:'';
 }
 function fill(){
  options(region,rows.filter(r=>r.c.length===4&&r.c!=='1700'),region.value);
  options(area,rows.filter(r=>r.c.length===7&&r.c.startsWith(region.value)),area.value);
 }
 function draw(){
  const i=Number(slide.value)-2016,number=new Intl.NumberFormat(lang.value);
  const row=rows.find(r=>r.c===(area.value||region.value||'1700'));
  const value=row.v[i],prev=row.v[i-1];
  year.textContent=' '+slide.value;
  const missing=t('Ma’lumot yo‘q','Нет данных','Unavailable');
  summary.textContent=row.n[index()]+' · '+(value?number.format(value):missing)+(prev&&value?' ('+number.format(value-prev).replace(/^(?=\d)/,'+')+' '+t('bir yilda','за год','in one year')+')':'');
  markers.clearLayers();
  for(const r of rows.filter(r=>r.p&&r.c.startsWith(region.value)&&(!area.value||area.value===r.c))){
   const v=r.v[i];if(!v)continue;
   const circle=L.circleMarker(r.p,{radius:Math.sqrt(v/1000)*0.72,color:'#126356',weight:1,fillOpacity:.58}).addTo(markers);
   const label=document.createElement('span');label.textContent=r.n[index()]+' · '+number.format(v);circle.bindTooltip(label);
   circle.on('click',()=>{region.value=r.c.slice(0,4);fill();area.value=r.c;draw();});
  }
  play.textContent=timer?t('To‘xtatish','Пауза','Pause'):t('Ijro','Пуск','Play');
 }
 function translate(){
  title.textContent=t('Aholi sonining yillar bo‘yicha o‘zgarishi','Динамика численности населения','Population change over time');
  note.textContent=t('SIAT · Doira maydoni tuman yoki shahar aholisi soniga mutanosib. Hudud chegaralari o‘zgarishi mumkin.','SIAT · Площадь круга пропорциональна населению района или города. Границы могут меняться.','SIAT · Circle area represents district or city population. Administrative boundaries can change.');
  [region,area,slide].forEach((e,i)=>e.setAttribute('aria-label',[t('Hudud','Регион','Region'),t('Tuman yoki shahar','Район или город','District or city'),t('Yil','Год','Year')][i]));
  fill();draw();
 }
 region.onchange=()=>{area.value='';fill();draw();const b=markers.getLayers().map(m=>m.getLatLng());if(b.length)map.fitBounds(L.latLngBounds(b).pad(.15),{maxZoom:9});};
 area.onchange=()=>{const r=rows.find(r=>r.c===area.value);if(r?.p)map.setView(r.p,9);draw();};
 slide.oninput=draw;
 play.onclick=()=>{if(timer){clearInterval(timer);timer=null;}else{if(slide.value==='2026')slide.value=2016;timer=setInterval(()=>{slide.value=Number(slide.value)+1;if(slide.value==='2026'){clearInterval(timer);timer=null;}draw();},1000);}draw();};
 lang.addEventListener('change',translate);translate();
})();
