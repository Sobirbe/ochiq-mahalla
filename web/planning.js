// All counts below retain the profile screens for boundaries, routing and budget matches.
export async function report({h,t,num,lang,get,M,Q,focus,root,data,budget}){
 const code=focus?.[2]||Q.get('district'),D=M.districts;
 if((Q.has('m')&&!focus)||!Object.hasOwn(D,code))return root.replaceChildren(t('Hudud topilmadi','Территория не найдена','Area unavailable'));
 const [d,staff]=await Promise.all([get('/assets/atlas/living/'+code.replaceAll('+','_')+'.json'),import('/assets/workforce.js')]);
 const title=t('Investitsiya hisoboti','Инвестиционный отчёт','Local investment report');
 const territory=focus?t(focus[1]+' mahallasi','Махалля '+focus[1],focus[1]+' mahalla'):D[code][0];
 const context=[focus&&D[code][0],M.regions[D[code][1]]].filter(Boolean).join(' · ');
 const name=territory+' · '+context;
 document.title=name+' · '+title;
 const areas=d.rows.filter(r=>!focus||r[0]===focus[0]);
 const rows=areas.filter(r=>!r[5]&&d.review[r[0]].outlook);
 const fmt=x=>num(x,0),link=(href,label)=>h('a',{href},label);
 const profile='/mahalla/'+focus?.[0]+'?lang='+lang,dist='/tuman/'+encodeURIComponent(code)+'?lang='+lang;
 const heading=h('header',null,h('small',null,'Ochiq Mahalla · '+title),h('h1',null,territory),h('b',null,context),
  h('nav',{class:'lv-links'},link(focus?profile:dist,t('Sahifaga qaytish','Вернуться','Back to profile')),
   h('button',{type:'button',class:'om-btn',onclick:()=>window.print()},t('Chop etish','Печать','Print report'))));
 const figure=h('figure',{id:'territory-map',style:'margin:18px 0;break-inside:avoid'},h('figcaption',null,name));
 const mapReady=import('/assets/report-map.js').then(m=>m.prepare({figure,code,focus,h,t,get,name})).catch(()=>null);
 const workforce=h('section',{class:'lv-panel'});
 await staff.show(workforce,{h,t,num,get,CODE:code});
 const sheet=h('article',{id:'planning'},h('style',null,`
 #planning{max-width:960px;margin:auto;overflow-wrap:anywhere}
 #planning table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
 #planning th,#planning td{padding:9px 4px;text-align:right;border-bottom:1px solid #bad1ca}
 #planning th:first-child{text-align:left;width:44%}
 #planning section{margin:18px 0;padding:16px;border-left:4px solid #24786d;background:#f4f8f5}
 #planning h2{font-size:1.22em;margin:0 0 8px}
 #planning small{display:block}
 @media(max-width:520px){#planning table{font-size:12px}#planning section{padding:9px}#planning th:first-child{width:37%}}
 @media print{body>*:not(#app),#planning nav{display:none!important}#app,#planning{max-width:none;margin:0;padding:0;font-size:10pt}#planning section{break-inside:avoid;background:white;margin:10px 0;padding:8px}#planning h1{font-size:18pt}}
 `),heading,figure);
 const mount=await mapReady;
 function display(){
  root.replaceChildren(sheet);
  try{if(mount){mount();return}}catch(e){console.error(e)}
  figure.append(link(focus?profile:dist,t('Xaritani sahifada ochish','Карта на странице','View map on profile')))
 }
 const section=(label,...kids)=>h('section',null,h('h2',null,label),...kids);
 if(!rows.length){
  sheet.append(h('p',null,t('Chegaralar yoki birlashuv sababli mahalliy baho berilmadi.','Оценка недоступна из-за границ или объединения.','Local estimates withheld for boundary or merger checks.')),workforce);
  return display()
 }
 const coverage=n=>n+' / '+areas.length;
 const labels=[t('Aholi','Жители','Residents'),t('7–13 yosh','Дети 7–13 лет','Children aged 7–13'),t('Maktabdan 1 km dan uzoqdagi bolalar','Дети дальше 1 км от школы','Children beyond a 1 km school walk'),t('Ambulatoriyadan 30 daqiqadan uzoqdagi aholi','Более 30 мин до амбулатории','Residents beyond a 30-minute outpatient walk')];
 const path=r=>d.review[r[0]].outlook;
 const samples=labels.map((_,i)=>rows.filter(r=>path(r).every(y=>y[i]!=null)));
 const total=(i,y)=>samples[i].reduce((s,r)=>s+path(r)[y][i],0);
 sheet.append(section(t('Aholi va xizmatlar','Население и услуги','Population and service access'),
  h('small',null,t('Qavsda baholangan mahallalar / jami. Chiziq — baho yo‘q.','В скобках оценённые махалли / всего. Прочерк означает отсутствие оценки.','Parentheses show mahallas assessed / total. A dash means no estimate.')),
  h('table',null,h('thead',null,h('tr',null,['≈',2026,2030,2035].map(y=>h('th',null,y)))),
   h('tbody',null,labels.map((label,i)=>h('tr',null,h('th',{scope:'row'},label,h('small',null,'('+coverage(samples[i].length)+')')),
    [0,1,2].map(y=>h('td',null,samples[i].length?fmt(total(i,y)):'—')))))),
  h('p',null,t('2026 — baho. 2030 va 2035 — yosh tarkibi va piyoda qamrov o‘zgarmagan ssenariy. Faqat hisoblangan yo‘llar.',
   '2026 — оценка. В 2030 и 2035 годах доли возрастных групп и пешая доступность фиксированы. Только рассчитанные маршруты.',
   '2026 is estimated. The 2030 and 2035 scenarios hold age shares and walking access constant. Distance counts include only modelled routes.')),
  h('small',null,'SIAT 246, 2837 · UN WPP 2024 · '+t('Maktab yo‘llari','Школьные маршруты','School routes')+' · '+data.access_date)));
 sheet.append(workforce);
 const observed=rows.filter(r=>r[3][3]!=null&&r[3][5]!=null);
 const pressure=observed.filter(r=>r[3][3]<0&&r[3][5]>0);
 const hot=rows.filter(r=>r[3][7]!=null);
 const median=hot.map(r=>r[3][7]).sort((a,b)=>a-b);
 const m=median.length;
 sheet.append(section(t('Atrof-muhit','Окружающая среда','Environment'),
  focus?h('p',null,'Sentinel-2 · 2019–20 → 2024–26 · '+t('O‘simlik qoplami','Растительный покров','Vegetation change')+' '+(rows[0][3][3]==null?'—':num(rows[0][3][3],2)+t(' foiz bandi',' п.п.',' pp'))+' · GHSL 2020–25 · '+t('Binolar maydoni prognozi','Прогноз площади застройки','Projected footprint change')+' '+(rows[0][3][5]==null?'—':num(rows[0][3][5],2)+'%')):
  h('p',null,t('O‘simlik kamaygan va binolar maydoni oshishi kutilgan mahallalar','Снижение растительности и прогноз роста застройки','Mahallas with declining vegetation and projected footprint growth')+' · '+(observed.length?pressure.length+' / '+observed.length:'—')+' · Sentinel-2 2019–20 → 2024–26 · GHSL 2020–25'),
  h('p',null,t('Qo‘shimcha issiq kunlar, yillik mediana','Дополнительные жаркие дни в год, медиана','Median extra hot days per year')+' · '+(m?num((median[(m-1)>>1]+median[m>>1])/2,1):'—')+' ('+coverage(m)+') · SSP2-4.5 · 2031–40 / 1991–2020'),
  pressure.length>0&&h('p',null,t('Ekin almashinuvi va maktab yo‘llaridagi soyani tekshiring.','Проверьте севооборот и тень на школьных маршрутах.','Check crop rotation and shade on school routes before attributing vegetation loss to development.'))));
 const ids=new Set(rows.map(r=>r[0]));
 const matched=data.rows.filter(r=>ids.has(r[0])&&r[13]);
 function awards(i,label){
  const [n,known,cost]=matched.reduce((a,r)=>a.map((x,j)=>x+(r[i][j]??0)),[0,0,0]);
  return h('p',null,label+' · '+(!matched.length?'—':!n?t('Mos loyiha topilmadi','Нет привязанных проектов','No linked award'):
   (known?fmt(cost)+' '+t('so‘m','сум','UZS'):'—')+' ('+known+' / '+n+')'))
 }
 sheet.append(section('Open Budget · '+budget.first+'–'+budget.last,
  h('small',null,t('Ishonchli moslik','Надёжная привязка','Verified mahalla matches')+' · '+coverage(matched.length)),
  awards(8,t('Barcha sohalar','Все отрасли','All sectors')),awards(9,t('Maktablar','Школы','Schools')),awards(10,t('Tibbiyot','Здравоохранение','Healthcare')),
  h('small',null,t('Qavsda summasi ma’lum / jami loyihalar. Ajratma ijroni tasdiqlamaydi.',
   'В скобках проекты с известной суммой / всего. Одобрение не подтверждает исполнение.',
   'Only known approvals are summed. Parentheses show amounts known / linked projects. Delivery and spending require separate verification.'))));
 const check=section(t('Joyida tekshirish','Что проверить на месте','What to check locally'));
 for(const j of [2,3]){
  const top=samples[j].filter(r=>path(r)[0][j]>0).sort((a,b)=>path(b)[0][j]-path(a)[0][j]).slice(0,3);
  if(!top.length)continue;
  check.append(h('b',null,labels[j]+' · 2026'),
   h('ol',null,top.map(r=>h('li',null,link('/mahalla/'+r[0]+'?lang='+lang+'#assessment',r[1]),' ≈ '+fmt(path(r)[0][j])))),
   h('p',null,j===2?t('Yo‘llar, o‘tish joylari, smenalar va bo‘sh o‘rinlarni tekshiring.','Проверьте маршруты, переходы, смены и свободные места.','Check routes, crossings, shifts and spare seats.'):
   t('Qabul vaqti va amaldagi yo‘llarni tekshiring.','Уточните часы приёма и маршруты.','Verify opening hours and routes.')))
 }
 check.append(h('p',null,t('Shifokorlar navbatchiligi, vakant o‘rinlar va bemorlar oqimini aniqlang.','Уточните графики врачей, вакансии и поток пациентов.','Check physician schedules, vacancies and patient volumes.')),
  !focus?h('small',null,t('Har bir xizmat uchun eng katta hisoblangan uzilish bo‘yicha uchta mahallagacha.','До трёх махаллей с наибольшим числом людей за порогом по каждой услуге.','Up to three mahallas per service by estimated number beyond the threshold.')):'',
  h('nav',{class:'lv-links'},link(dist+'#review',t('Mahallalarni solishtirish','Сравнить махалли','Compare mahallas')),
   link('/investitsiya?lang='+lang+'&district='+encodeURIComponent(code),t('Ssenariylar','Сценарии','Scenarios'))));
 sheet.append(check);
 display()
}
