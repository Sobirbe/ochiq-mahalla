// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
(async function(){
 const box=document.querySelector('#populationTimeline');
 const response=await fetch('/ochiq-mahalla/assets/population.json');
 if(!response.ok)return;
 const rows=await response.json();
 const make=(tag)=>box.appendChild(document.createElement(tag));
 const title=make('h2'),note=make('p'),region=make('select'),area=make('select'),slide=make('input'),play=make('button'),year=make('strong'),summary=make('p'),canvas=make('div');
 slide.type='range';slide.min=2016;slide.max=2026;slide.value=2026;
 const lang=document.querySelector('#lang');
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
  const territories=area.value?[row]:rows.filter(r=>region.value?r.c.length===7&&r.c.startsWith(region.value):r.c.length===4&&r.c!=='1700');
  const maximum=Math.max(1,...territories.flatMap(r=>r.v));
  canvas.replaceChildren();
  for(const territory of territories){
   const item=document.createElement('div'),label=document.createElement('span'),count=document.createElement('strong'),track=document.createElement('div'),bar=document.createElement('div');
   item.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.2rem 1rem;padding:.38rem 0';
   label.style.overflowWrap='anywhere';
   label.textContent=territory.n[index()];
   const population=territory.v[i];
   count.textContent=population==null?missing:number.format(population);
   count.style.fontVariantNumeric='tabular-nums';
   track.style.cssText='grid-column:1/-1;height:.55rem;background:#eef3f1;border-radius:3px;overflow:hidden';
   bar.style.cssText='height:100%;background:#126356';
   bar.style.width=(100*(population??0)/maximum)+'%';
   track.append(bar);item.append(label,count,track);canvas.append(item);
  }
  play.textContent=timer?t('To‘xtatish','Пауза','Pause'):t('Ijro','Пуск','Play');
 }
 function translate(){
  title.textContent=t('Aholi sonining yillar bo‘yicha o‘zgarishi','Динамика численности населения','Population change over time');
  note.textContent=t('SIAT · Har bir qator bitta hududni ko‘rsatadi. Yil o‘zgarganda qatorlar tartibi va shkala saqlanadi.','SIAT · Каждая строка соответствует одной территории. Порядок строк и масштаб сохраняются при смене года.','SIAT · Each row shows one territory. Row order and scale stay fixed as the year changes.');
  [region,area,slide].forEach((e,i)=>e.setAttribute('aria-label',[t('Hudud','Регион','Region'),t('Tuman yoki shahar','Район или город','District or city'),t('Yil','Год','Year')][i]));
  fill();draw();
 }
 region.onchange=()=>{area.value='';fill();draw();};
 area.onchange=draw;
 slide.oninput=draw;
 play.onclick=()=>{if(timer){clearInterval(timer);timer=null;}else{if(slide.value==='2026')slide.value=2016;timer=setInterval(()=>{slide.value=Number(slide.value)+1;if(slide.value==='2026'){clearInterval(timer);timer=null;}draw();},1000);}draw();};
 lang.addEventListener('change',translate);translate();
})();
