// Each test is independent. Unknown values never satisfy a filter.
window.OMReview=async({h,t,num,norm,get,lang,code,review,setUrl})=>{
 const data=await get('/ochiq-mahalla/assets/atlas/living/'+code.replaceAll('+','_')+'.json');
 const [n,,median]=data.funding_ref,params=new URLSearchParams(location.search);
 const pp=t(' foiz bandi',' п.п.',' pp'),money=t(' so‘m',' сум',' UZS');
 const metrics=[
  ['growth',t('Aholi o‘sishi','Рост населения','Population growth'),'%','> 0',x=>x>0],
  ['green',t('O‘simlik qoplami o‘zgarishi','Изменение растительного покрова','Vegetation cover change'),pp,'< 0',x=>x<0],
  ['built',t('Binolar maydoni o‘zgarishi','Изменение площади застройки','Building footprint change'),'%','> 0',x=>x>0],
  ['school',t('Maktab · 1 km','Школа · 1 км','School · 1 km'),'%','< 50%',x=>x<50],
  ['clinic',t('Birlamchi tibbiy yordam · 30 daq.','Амбулатория · 30 мин','Outpatient · 30 min'),'%','< 50%',x=>x<50],
  ['funds',t('Jon boshiga ajratma','На жителя','Awards per resident'),money,t('< mediana','< медианы','< median'),x=>median!=null&&x<median],
  ['school35',t('1 km dan uzoqdagi bolalar','Дети дальше 1 км','Children beyond 1 km'),'','Δ 2026–35 > 0',x=>x>0],
  ['clinic35',t('30 daqiqadan uzoqdagi aholi','Жители дальше 30 мин','Residents beyond 30 min'),'','Δ 2026–35 > 0',x=>x>0],
  ['heat35',t('Qo‘shimcha issiq kunlar','Доп. жаркие дни','Extra hot days'),'','2031–40 ≥ 25',x=>x>=25]
 ];
 const all=data.rows.map(([id,name,,v,,excluded])=>{
  const {pop,clinic,per_person}=data.review[id],award=data.overview[id][1];
  const a=data.review[id].outlook;
  const delta=j=>a?.[2][j]==null||a[0][j]==null?null:a[2][j]-a[0][j];
  return {id,name,pop,excluded,award,values:[v[8],v[3],v[5],v[9],clinic,per_person,delta(2),delta(3),v[7]]}
 });
 const rows=all.filter(r=>!r.excluded);
 const usable=(r,j)=>r.values[j]!=null&&(j!==5||median!=null);
 const match=(r,j)=>usable(r,j)&&metrics[j][4](r.values[j]);
 const active=(params.get('checks')||'').split(',');
 const buttons=metrics.map(([key,label,,test],j)=>{
  const base=rows.filter(r=>usable(r,j)).length,hits=rows.filter(r=>match(r,j)).length;
  const el=h('button',{type:'button','aria-pressed':String(base>0&&active.includes(key)),disabled:!base},
   h('span',null,label+' '+test),h('b',null,base?hits+' / '+base:t('Ma’lumot yetarli emas','Недостаточно данных','Insufficient data')));
  el.onclick=()=>{el.setAttribute('aria-pressed',String(el.getAttribute('aria-pressed')!=='true'));draw()};
  return el
 });
 const query=h('input',{type:'search',placeholder:t('Mahalla nomi','Название махалли','Mahalla name')});
 const order=h('select',null,h('option',{value:'name'},t('Nomi','Название','Name')),
  metrics.map(([key,label],j)=>h('option',{value:key},label+(j===0||j===2||j>=6?' ↓':' ↑'))));
 if(metrics.some(x=>x[0]===params.get('sort')))order.value=params.get('sort');
 const count=h('p',{'aria-live':'polite'}),list=h('div',{class:'dr-list'});
 const reset=h('button',{type:'button',class:'om-btn',onclick:()=>{buttons.forEach(b=>b.setAttribute('aria-pressed','false'));query.value='';order.value='name';draw()}},t('Tozalash','Сбросить','Reset'));
 const profile=r=>h('a',{href:'/ochiq-mahalla/mahalla/'+r.id+'?lang='+lang},r.name);
 function value(r,j){
  const x=r.values[j];
  if(x==null&&j===5)return !r.award?t('Moslik noaniq','Привязка неясна','Unverified match'):r.award[0]?t('Summa to‘liq emas','Сумма неполная','Incomplete amount'):t('Mos loyiha yo‘q','Нет привязки','No linked award');
  if(x==null)return '—';
  return (x>0&&(j<3||j>=6)?'+':'')+num(x,j>=5&&j<=7?0:2)+metrics[j][2]
 }
 function card(r){
  return h('article',null,h('div',{class:'dr-name'},profile(r),h('small',null,t('Aholi','Жители','Residents')+' ≈ '+num(r.pop,0))),
   metrics.map(([,label],j)=>h('div',{class:match(r,j)?'dr-hit':''},h('small',null,label+(j>=6&&j<=7?' · Δ 2026–35':j===8?' · 2031–40':'')),h('b',null,value(r,j)),
    j===1?h('small',null,'Sentinel-2 · '+data.series[r.id][0]+' m'):j===2?h('small',null,t('Prognoz','Прогноз','Projection')):j===5&&r.award?.[0]?h('small',null,t('Loyihalar','Проекты','Projects')+' · '+r.award[0]):null)))
 }
 function draw(limit=8){
  const filters=buttons.flatMap((b,i)=>b.getAttribute('aria-pressed')==='true'?[i]:[]);
  const text=norm(query.value.trim()),j=metrics.findIndex(x=>x[0]===order.value);
  const pool=rows.filter(r=>norm(r.name).includes(text));
  const known=pool.filter(r=>filters.every(k=>usable(r,k)));
  const result=known.filter(r=>filters.every(k=>match(r,k)));
  result.sort((a,b)=>{
   if(j>=0){
    const x=a.values[j],y=b.values[j];
    if((x==null)!==(y==null))return x==null?1:-1;
    if(x!=null&&x!==y)return (j===0||j===2||j>=6)?y-x:x-y
   }
   return a.name.localeCompare(b.name)
  });
  setUrl({checks:filters.map(k=>metrics[k][0]).join(','),sort:j<0?null:order.value});
  count.textContent=t('Natija','Результат','Matches')+' · '+result.length+' / '+known.length+' · '+t('Ma’lumot yetishmaydi','Не хватает данных','Insufficient data')+' '+(pool.length-known.length);
  list.replaceChildren(...result.slice(0,limit).map(card));
  if(!result.length)list.append(h('p',null,t('Mos mahalla topilmadi. Filtrlarni kamaytiring.','Совпадений нет. Снимите часть фильтров.','No matches. Try removing a filter.')));
  if(result.length>limit)list.append(h('button',{type:'button',class:'om-btn',onclick:()=>draw(limit+12)},t('Yana','Ещё','Show more')))
 }
 query.oninput=order.onchange=()=>draw();
 const excluded=all.filter(r=>r.excluded);
 review.replaceChildren(h('h2',null,t('Qaysi mahallalarni joyida o‘rganish kerak?','Какие махалли стоит проверить на месте?','Which mahallas need a closer look?')),
  h('p',null,t('Bir yoki bir nechta shartni tanlang. Har bir son — shartga mos mahallalar / baholangan mahallalar. Barcha tanlangan shartlar birga qo‘llanadi.','Выберите одно или несколько условий. Числа показывают совпадения из числа оценённых махаллей. Применяются все выбранные условия.','Select one or more conditions. Each count shows matches out of mahallas with usable data. Results must meet every selected condition.')),
  h('div',{class:'dr-buttons'},buttons),
  h('small',null,t('Δ — yosh tarkibi va piyoda qamrov o‘zgarmasa, chegaradan uzoqdagilar sonining o‘zgarishi. Issiq kunlar — SSP2-4.5, 1991–2020 ga nisbatan yiliga. 25 kun shartli mezon.',
   'Δ — изменение числа людей за порогом при неизменной возрастной структуре и пешей доступности. Жаркие дни за год относительно 1991–2020, SSP2-4.5. Порог 25 дней условный.',
   'Δ shows the change in people beyond walking thresholds with age shares and access held constant. Extra hot days per year compare 2031–40 with 1991–2020 under SSP2-4.5. The 25-day screen is illustrative.')),
  h('p',null,t('Jon boshiga ajratma medianasi','Медиана на жителя','Median awards per resident')+' · '+(median==null?'—':num(median,0)+money)+' · n='+n),
  h('details',null,h('summary',null,t('Hisoblash usuli va davrlar','Методика и периоды','Methods and dates')),
   h('p',null,(data.year-5)+'–'+data.year+' · '+t('Aholi bahosi. O‘simlik qoplami ekinlarni ham qamraydi (2019–20 → 2024–26). Farqning statistik ahamiyati tekshirilmagan. GHSL 2020 → 2025 — model prognozi.','Оценка населения. Растительность включает посевы (2019–20 → 2024–26). Статистическая значимость не проверялась. GHSL 2020 → 2025 — модельный прогноз.','Estimated population change. Vegetation includes crops (2019–20 → 2024–26). Changes are directional and have not been tested for statistical significance. GHSL 2020 → 2025 uses a projected endpoint.')),
   h('p',null,data.access+' · '+t('Maktab — 7–13 yoshli bolalarning piyoda qamrovi. Birlamchi tibbiy yordam — yo‘li hisoblangan aholining taxminiy qamrovi. 50% — tahlil uchun shartli chegara. Chiziq — ma’lumot yetarli emas.','Школы — пешая доступность для детей 7–13 лет. Амбулатории — модель для жителей с рассчитанным маршрутом. 50% — условный порог. Прочерк — нет оценки.','School access measures children aged 7–13 within walking distance. Outpatient access is experimental and covers residents with calculated routes. 50% is an illustrative threshold. A dash means no estimate.')),
   h('p',null,data.period.join('–')+' · '+t('Tashabbusli budjetda tasdiqlangan summalar aholi bahosiga bo‘linadi. Bu barcha xarajatlar emas. Mediana uchun summalari to‘liq kamida 10 ta mahalla kerak.','Одобренные суммы инициативного бюджета делятся на оценку населения. Это не все расходы. Для медианы нужны минимум 10 махаллей с полными суммами.','Linked participatory budget approvals divided by estimated population. These figures exclude other funding and do not measure spending. The median requires at least 10 mahallas with linked awards and complete amounts.'))),
  excluded.length>0&&h('details',null,h('summary',null,t('Chegara yoki birlashuv sababli chiqarilgan','Исключены из-за границ или объединения','Excluded for boundaries or mergers')+' · '+excluded.length),h('ul',null,excluded.map(r=>h('li',null,profile(r))))),
  h('div',{class:'dr-tools'},h('label',null,t('Qidirish','Поиск','Search'),query),h('label',null,t('Saralash','Сортировка','Sort by'),order),reset),count,list,
  h('div',{class:'lv-links'},h('a',{href:'/investitsiya?lang='+lang+'&district='+encodeURIComponent(code)},t('Investitsiya','Инвестиции','Investment scenarios')),h('a',{href:'/sifat?lang='+lang+'&d='+encodeURIComponent(code)},t('Ma’lumotlar sifati','Качество данных','Data quality'))));
 draw()
};
