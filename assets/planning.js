// All counts below retain the profile screens for boundaries, routing and budget matches.
export async function report({h,t,num,lang,get,M,Q,focus,root,data,budget}){
 const code=focus?.[2]||Q.get('district'),D=M.districts;
 if((Q.has('m')&&!focus)||!Object.hasOwn(D,code))return root.replaceChildren(t('Hudud topilmadi','Территория не найдена','Area unavailable'));
 const [d,staff]=await Promise.all([get('/ochiq-mahalla/assets/atlas/living/'+code.replaceAll('+','_')+'.json'),import('/ochiq-mahalla/assets/workforce.js')]);
 const title=t('Mahalliy investitsiya ehtiyojlari to‘g‘risida ma’lumotnoma','Инвестиционный отчёт','Local investment report');
 const territory=focus?t(focus[1]+' mahallasi','Махалля '+focus[1],focus[1]+' mahalla'):D[code][0];
 const context=[focus&&D[code][0],M.regions[D[code][1]]].filter(Boolean).join(' · ');
 const name=territory+' · '+context;
 document.title=name+' · '+title;
 const areas=d.rows.filter(r=>!focus||r[0]===focus[0]);
 const rows=areas.filter(r=>!r[5]&&d.review[r[0]].outlook);
 const fmt=x=>num(x,0),link=(href,label)=>h('a',{href},label);
 const profile='/ochiq-mahalla/mahalla/'+focus?.[0]+'?lang='+lang,dist='/tuman/'+encodeURIComponent(code)+'?lang='+lang;
 const service=Q.get('service')==='clinic'?'clinic':'school',km=['1','2','3'].includes(Q.get('km'))?Q.get('km'):'1';
 const ref=focus?{m:focus[0],service,km}:{district:code};
 const qr='/planning-qr?'+new URLSearchParams({lang,...ref});
 const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tashkent'}).format(new Date()).replaceAll('/','.');
 const heading=h('header',null,
  h('div',{class:'letterhead'},
   h('div',null,h('div',{class:'mast'},'Ochiq Mahalla'),
    h('small',null,t('Tahliliy ma’lumotnoma','Аналитическая записка','Planning brief')+'   /   '+date+'   /   ID '+(focus?.[0]||code)),
    h('h1',null,territory),h('b',null,context)),
   h('a',{class:'verify',href:'/investitsiya?'+new URLSearchParams({report:1,lang,...ref})},
    h('img',{src:qr,width:100,height:100,alt:'QR'}),t('Asl sahifani ochish','Открыть источник','Open live report'))),
  h('nav',{class:'lv-links'},link(focus?profile:dist,t('Hudud sahifasiga qaytish','Вернуться','Back to profile')),
   h('button',{type:'button',class:'om-btn',onclick:()=>window.print()},t('Chop etish','Печать','Print report'))));
 const figure=h('figure',{id:'territory-map',style:'margin:18px 0;break-inside:avoid'},h('figcaption',null,name));
 const mapReady=import('/ochiq-mahalla/assets/report-map.js').then(m=>m.prepare({figure,code,focus,h,t,get,name})).catch(()=>null);
 const workforce=h('section',{class:'lv-panel'});
 await staff.show(workforce,{h,t,num,get,CODE:code});
 const sheet=h('article',{id:'planning',translate:lang==='uz'?'no':null},h('style',null,`
 #planning{max-width:none;margin:0;overflow-wrap:anywhere}
 #planning table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
 #planning th,#planning td{padding:9px 4px;text-align:right;border-bottom:1px solid #bad1ca}
 #planning th:first-child{text-align:left;width:44%}
 #planning section{margin:18px 0;padding:16px;border-left:4px solid #24786d;background:#f4f8f5}
 #planning h2{font-size:1.22em;margin:0 0 8px}
 #planning small{display:block}
 @media(max-width:520px){#planning table{font-size:12px}#planning section{padding:9px}#planning th:first-child{width:37%}}
 @media print{body>*:not(#app),#planning nav{display:none!important}#app,#planning{max-width:none;margin:0;padding:0;font-size:10pt}#planning section{break-inside:avoid;background:white;margin:10px 0;padding:8px}#planning h1{font-size:18pt}}
 #planning{background:white;padding:clamp(12px,4vw,46px);color:#193538;box-shadow:0 4px 28px #1232;border-radius:8px;line-height:1.5}
 #planning .letterhead{display:flex;align-items:center;justify-content:space-between;border-top:5px solid #11524e;border-bottom:2px solid #b48a45;padding:14px 0;gap:10px}
 #planning .mast{color:#11625c;text-transform:uppercase;letter-spacing:.14em;font-weight:750}
 #planning .verify{display:grid;justify-items:center;text-align:center;font-size:11px;color:#11524e;flex-shrink:0;max-width:110px}
 #planning .verify img{max-width:100%;height:auto}
 #planning .letterhead h1{margin:10px 0 3px;line-height:1.12;font-size:clamp(24px,4vw,38px)}
 #planning .intro{font:1.12em/1.5 Georgia,serif;margin:16px 0}
 #planning section{border-left:0;border-top:2px solid #20746b;background:white;padding:12px 0}
 #planning section h2{font-family:Georgia,serif;color:#104f4a;margin:0 0 8px}
 #planning small{color:#425b61;line-height:1.4}
 #planning thead th{background:#e1efec;color:#104f4a}
 #planning .lv-cell{background:#eff6f4}
 #planning .folio{border-bottom:1px solid #b48a45;padding-bottom:6px;font-weight:600;color:#155850}
 #planning .signoff{font-size:.85em;border-top:1px solid #b48a45;padding:10px 0}
 @media(max-width:500px){#planning .verify{max-width:80px}#planning .mast{font-size:12px}}
 @page{size:A4;margin:13mm 15mm}
 @media print{
 #planning{padding:0;box-shadow:none;font:10pt/1.32 Georgia,serif;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 #planning .letterhead{padding:6px 0}#planning .letterhead h1{font-size:21pt}#planning .verify img{width:24mm}
 #planning .intro{font-size:11pt;margin:10px 0}
 #planning .folio{break-before:page}
 #planning #territory-map .rm-paper svg{max-height:72mm}
 #planning #territory-map{margin:8px 0!important}
 #planning section{margin:9px 0;padding:8px 0}
 #planning p,#planning ol,#planning h3{margin:5px 0}
 #planning th,#planning td{padding:5px}
 #planning small{font-size:8.5pt}
 #planning details{display:none}
 #planning .lv-cell{padding:6px;font-size:9pt}
 #planning .lv-cell strong{font-size:14pt}
 }
 `),heading,figure);
 const mount=await mapReady;
 function display(){
  sheet.append(h('footer',{class:'signoff'},t('Ochiq Mahalla ochiq ma’lumotlar asosida tayyorlagan mustaqil tahlil. QR-kod orqali sahifadagi so‘nggi ma’lumotlarni tekshirishingiz mumkin.','Независимый анализ Ochiq Mahalla. QR-код открывает обновляемую страницу.','Independent analysis by Ochiq Mahalla. Scan the QR code to check the current online figures.')));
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
 const labels=[t('Aholi','Жители','Residents'),t('7–13 yosh','Дети 7–13 лет','Children aged 7–13'),t('Eng yaqin maktabga yetish uchun 1 km dan ortiq yo‘l yuradigan bolalar','Дети дальше 1 км от школы','Children beyond a 1 km school walk'),t('Birlamchi tibbiyot muassasasiga piyoda 30 daqiqadan ko‘proq vaqtda yetib boradigan aholi','Более 30 мин до амбулатории','Residents beyond a 30-minute outpatient walk')];
 const path=r=>d.review[r[0]].outlook;
 const samples=labels.map((_,i)=>rows.filter(r=>path(r).every(y=>y[i]!=null)));
 const total=(i,y)=>samples[i].reduce((s,r)=>s+path(r)[y][i],0);
 const intro=h('div',{class:'intro'},h('b',null,t('Aholining ijtimoiy xizmatlarga bo‘lgan ehtiyoji to‘g‘risida','О доступности социальных услуг','Local service needs')));
 if(samples[2].length){
  const now=fmt(total(2,0)),later=fmt(total(2,2));
  intro.append(h('p',null,t(
   `Hisob-kitoblarga ko‘ra, ${focus?'mahallada':samples[2].length+' ta mahallada jami'} 7–13 yoshdagi qariyb ${now} nafar bola eng yaqin maktabga piyoda borishi uchun bir kilometrdan ortiq yo‘l bosishi kerak. Hozirgi sharoit saqlansa, 2035-yilda bu ko‘rsatkich ${later} nafarni tashkil etishi mumkin.`,
   `По оценке, около ${now} детей 7–13 лет живут дальше километра ходьбы от школы. При неизменной доступности к 2035 году их может быть ${later}.`,
   `An estimated ${now} children aged 7–13 live more than a kilometre’s walk from school. With access unchanged, that figure could reach ${later} in 2035.`)))
 }
 sheet.insertBefore(intro,figure);
 sheet.append(section(t('Aholi va xizmatlar','Население и услуги','Population and service access'),
  h('small',null,t('Qavsda hisobga olingan mahallalar soni va jami mahallalar soni berilgan. Chiziq ma’lumot yetishmasligini bildiradi.','В скобках оценённые махалли / всего. Прочерк означает отсутствие оценки.','Parentheses show mahallas assessed / total. A dash means no estimate.')),
  h('table',null,h('thead',null,h('tr',null,['≈',2026,2030,2035].map(y=>h('th',null,y)))),
   h('tbody',null,labels.map((label,i)=>h('tr',null,h('th',{scope:'row'},label,h('small',null,'('+coverage(samples[i].length)+')')),
    [0,1,2].map(y=>h('td',null,samples[i].length?fmt(total(i,y)):'—')))))),
  h('p',null,t('2026-yilgi raqamlar hisob-kitob asosida olingan. Kelgusi yillar uchun aholining yosh tarkibi va xizmatlarga piyoda yetib borish imkoniyati o‘zgarmaydi deb faraz qilingan.',
   '2026 — оценка. В 2030 и 2035 годах доли возрастных групп и пешая доступность фиксированы. Только рассчитанные маршруты.',
   '2026 is estimated. The 2030 and 2035 scenarios hold age shares and walking access constant. Distance counts include only modelled routes.')),
  h('small',null,'SIAT 246, 2837 · UN WPP 2024 · '+t('Maktab yo‘llari','Школьные маршруты','School routes')+' · '+data.access_date)));
 sheet.append(h('div',{class:'folio'},name+' · '+date),workforce);
 const observed=rows.filter(r=>r[3][3]!=null&&r[3][5]!=null);
 const pressure=observed.filter(r=>r[3][3]<0&&r[3][5]>0);
 const hot=rows.filter(r=>r[3][7]!=null);
 const median=hot.map(r=>r[3][7]).sort((a,b)=>a-b);
 const m=median.length;
 const environmental=section(t('Yashil qoplama, qurilish va yozgi issiq','Растительность, застройка и жара','Vegetation, buildings and summer heat'));
 if(focus){
  const [before,after,oldArea,newArea]=d.series[focus[0]].at(-1);
  const pct=x=>num(x,1)+t(' foiz','%','%');
  if(before!=null&&after!=null)environmental.append(h('p',null,t(
   `Sun’iy yo‘ldosh tasvirlariga ko‘ra, 2019–2020-yillarning yoz oylarida kuzatuv nuqtalarining ${pct(before)}ida, 2024–2026-yillarning yoz oylarida esa ${pct(after)}ida o‘simliklar aniqlangan. Ekinlar ham hisobga olingan. Shu sababli bu raqamlardan qancha daraxt kesilgani yoki ekilganini aniqlab bo‘lmaydi.`,
   `Доля точек с растительностью летом составила ${pct(before)} в 2019–2020 гг. и ${pct(after)} в 2024–2026 гг. Посевы тоже учитываются. По этим данным нельзя судить о числе деревьев.`,
   `Vegetation covered ${pct(before)} of sampled locations in summer 2019–20 and ${pct(after)} in 2024–26. Crops count too, so this cannot establish how many trees were lost or planted.`)));
  if(oldArea!=null&&newArea!=null){
   const from=num(oldArea/10000,2),to=num(newArea/10000,2);
   environmental.append(h('p',null,t(
    `Hisob-kitoblarga ko‘ra, 2020-yilda binolar taxminan ${from} gektar yerni egallagan. Modelda 2025-yil uchun bu ko‘rsatkich ${to} gektar deb baholangan. Yangi qurilgan binolar soni haqida xulosa chiqarish uchun kadastr ma’lumotlari zarur.`,
    `Площадь земли под зданиями в 2020 году оценена в ${from} га. Модельный прогноз на 2025 год — ${to} га. Количество новых зданий следует проверить по кадастру.`,
    `Buildings occupied an estimated ${from} hectares in 2020. The model projected ${to} hectares for 2025. Check cadastral records for actual construction.`)))
  }
 }else if(observed.length)environmental.append(h('p',null,t(
  `Ma’lumot mavjud bo‘lgan ${observed.length} ta mahalladan ${pressure.length} tasida yozgi o‘simlik qoplami kamaygan va model bo‘yicha binolar egallagan maydon kengaygan. Bunga qurilish sabab bo‘lganini aniqlash uchun sug‘orish va ekin turlaridagi o‘zgarishlarni ham o‘rganish lozim.`,
  `В ${pressure.length} из ${observed.length} махаллей уменьшился летний растительный покров и модель показала рост площади застройки. Проверьте также полив и смену культур.`,
  `${pressure.length} of ${observed.length} assessed mahallas showed less summer vegetation alongside projected building expansion. Check irrigation and crop changes before attributing the loss to construction.`)));
 if(m){
  const heat=(median[(m-1)>>1]+median[m>>1])/2,days=num(Math.abs(heat),1);
  environmental.append(h('p',null,t(
   `2031–2040-yillarda havo harorati 35 °C va undan yuqori bo‘ladigan kunlar soni 1991–2020-yillarga nisbatan yiliga o‘rtacha ${days} kunga ${heat<0?'kamayishi':'ko‘payishi'} mumkin. ${heat>0?'Maktabga borish yo‘llari va bekatlarda soyali joylar yetarliligini tekshirish tavsiya etiladi.':''}`,
   `В 2031–2040 гг. дней с температурой от 35 °C может быть на ${days} в год ${heat<0?'меньше':'больше'}, чем в 1991–2020 гг. Проверьте затенение остановок и маршрутов до школ.`,
   `In 2031–40, temperatures could reach 35°C on about ${days} ${heat<0?'fewer':'more'} days per year than in 1991–2020. Check shade at stops and along school routes.`)));
  if(!focus)environmental.append(h('small',null,t(`Issiq kunlar bo‘yicha ${m} ta mahalla bahosining medianasi olindi.`,`Медиана по ${m} махаллям.`,`Median across ${m} mahallas.`)))
 }
 if(environmental.childElementCount===1)environmental.append(t('Baholash uchun ma’lumot yetarli emas.','Недостаточно данных.','Insufficient data.'));
 environmental.append(h('small',null,'Sentinel-2 · 2019–20 / 2024–26 · GHSL · 2020–25 · CMIP6 SSP2-4.5'));
 sheet.append(environmental);
 const ids=new Set(rows.map(r=>r[0]));
 const matched=data.rows.filter(r=>ids.has(r[0])&&r[13]);
 function awards(i,label){
  const [n,known,cost]=matched.reduce((a,r)=>a.map((x,j)=>x+(r[i][j]??0)),[0,0,0]);
  return h('p',null,label+' · '+(!matched.length?'—':!n?t('Hududga tegishli loyiha aniqlanmadi','Нет привязанных проектов','No linked award'):
   (known?fmt(cost)+' '+t('so‘m','сум','UZS'):'—')+' ('+known+' / '+n+')'))
 }
 sheet.append(section('Open Budget · '+budget.first+'–'+budget.last,
  h('small',null,t('Loyihalar reyestri bilan solishtirilgan mahallalar','Надёжная привязка','Verified mahalla matches')+' · '+coverage(matched.length)),
  awards(8,t('Barcha sohalar','Все отрасли','All sectors')),awards(9,t('Maktablar','Школы','Schools')),awards(10,t('Tibbiyot','Здравоохранение','Healthcare')),
  h('small',null,t('Qavsda summasi ma’lum bo‘lgan loyihalar soni va jami loyihalar soni keltirilgan. Mablag‘ ajratilishi ishlar yakunlanganini anglatmaydi.',
   'В скобках проекты с известной суммой / всего. Одобрение не подтверждает исполнение.',
   'Only known approvals are summed. Parentheses show amounts known / linked projects. Delivery and spending require separate verification.'))));
 const check=section(t('Joyida o‘rganish bo‘yicha tavsiyalar','Что проверить на месте','What to check locally'));
 for(const j of [2,3]){
  const top=samples[j].filter(r=>path(r)[0][j]>0).sort((a,b)=>path(b)[0][j]-path(a)[0][j]).slice(0,3);
  if(!top.length)continue;
  check.append(h('b',null,labels[j]+' · 2026'),
   h('ol',null,top.map(r=>h('li',null,link('/ochiq-mahalla/mahalla/'+r[0]+'?lang='+lang+'#assessment',r[1]),' ≈ '+fmt(path(r)[0][j])))),
   h('p',null,j===2?t('Maktabga qatnov yo‘llari, piyodalar o‘tish joylari, dars smenalari va mavjud bo‘sh o‘rinlarni o‘rganish tavsiya etiladi.','Проверьте маршруты, переходы, смены и свободные места.','Check routes, crossings, shifts and spare seats.'):
   t('Birlamchi tibbiyot muassasasiga qatnov yo‘llari va bemorlarni qabul qilish jadvalini o‘rganish lozim.','Уточните часы приёма и маршруты.','Verify opening hours and routes.')))
 }
 check.append(h('p',null,t('Shifokorlarga bo‘lgan ehtiyojni aniqlash uchun ish jadvali, bo‘sh ish o‘rinlari va kunlik bemorlar sonini birgalikda tahlil qilish lozim.','Уточните графики врачей, вакансии и поток пациентов.','Check physician schedules, vacancies and patient volumes.')),
  !focus?h('small',null,t('Har bir xizmat bo‘yicha belgilangan masofa yoki vaqt chegarasidan tashqarida yashovchilar soni eng ko‘p bo‘lgan uchtagacha mahalla ko‘rsatilgan.','До трёх махаллей с наибольшим числом людей за порогом по каждой услуге.','Up to three mahallas per service by estimated number beyond the threshold.')):'',
  h('nav',{class:'lv-links'},link(dist+'#review',t('Mahallalarni solishtirish','Сравнить махалли','Compare mahallas')),
   link('/investitsiya?lang='+lang+'&district='+encodeURIComponent(code),t('Ssenariylar','Сценарии','Scenarios'))));
 sheet.append(check);
 if(focus){
  const proposal=h('div',{id:'proposal'},h('div',{class:'folio'},name+' · '+date));
  sheet.append(proposal);
  try{
   const {build}=await import('/ochiq-mahalla/assets/proposal.js');
   await build({proposal,focus,service,km,lang,h,t,num,get,data,budget,section,link})
  }catch(e){
   console.error(e);
   proposal.append(h('p',null,t('Joylashuvni baholab bo‘lmadi. Ma’lumotlarni joyida tekshirish lozim.','Оценка размещения недоступна.','Site assessment unavailable. Verify locally.')))
  }
 }
 display()
}
