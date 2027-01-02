// District files keep the profile independent of the nationwide explorer.
window.OMLiving=(()=>{
 const cache=new Map();
 function load(get,code=''){
  const path='/ochiq-mahalla/assets/atlas/living'+(code?'/'+code.replaceAll('+','_'):'')+'.json';
  if(!cache.has(path))cache.set(path,get(path).catch(e=>{cache.delete(path);throw e}));
  return cache.get(path)
 }
 function view({h,t,num,lang},data){
  const title=t('Yashash muhiti','Среда проживания','Living environment');
  const days=t(' kun',' дн.',' days'),pp=t(' foiz bandi',' п.п.',' pp');
  const labels=[
   t('Yozda yer yuzasi qanchalik issiq?','Как нагревается поверхность летом?','How hot was the ground in summer?'),
   t('Qancha yer o‘simlik bilan qoplangan?','Какая часть земли покрыта растительностью?','How much land had vegetation?'),
   t('Havo necha kun 35 °C ga yetgan?','Сколько дней было от 35 °C?','How many days reached 35 °C?'),
   t('O‘simlik qoplami qanday o‘zgardi?','Как изменился растительный покров?','How did vegetation cover change?'),
   t('Yog‘in odatdagidan farq qildimi?','Как осадки отличались от нормы?','How did rainfall compare with normal?'),
   t('Model bo‘yicha qurilgan maydon o‘zgarishi','Изменение площади застройки по модели','Modelled change in built-up area'),
   t('Ikki suv toshqini modeli kesishgan hududdagi aholi','Жители в зоне пересечения двух моделей паводка','Estimated residents in both flood zones'),
   t('Yiliga qancha qo‘shimcha issiq kun bo‘lishi mumkin?','Сколько жарких дней может добавиться в год?','How many extra hot days per year are projected?'),
   t('Aholi o‘zgarishi','Изменение населения','Population change'),
   t('Maktabgacha 1 km yo‘l · 7–13 yosh','В пределах 1 км пешком от школы · 7–13 лет','Within 1 km walk of school · ages 7–13')];
  const notes=[
   'Landsat · 2025 · '+t('Yer yuzasi, havo emas','Поверхность, не воздух','Surface, distinct from air temperature'),
   'Sentinel · 2025 · '+t('Ekinlar ham kiradi','Включая посевы','Includes crops, even where there is no shade'),
   '2025 · '+t('Hududiy hisob','Оценка по сетке','Gridded estimate'),
   '2019–20 → 2024–26 · '+t('Foiz bandi','Процентные пункты','Percentage points'),
   '2025 / 1991–2020 · '+t('Suv ta’minotini bildirmaydi','Не измеряет водоснабжение','Water supply measured separately'),
   'GHSL · 2020 → 2025 · '+t('Prognoz','Прогноз','Projection'),
   'RP100 · GHSL 2025 · '+t('Model, qayd etilgan zarar emas','Модель, не фактический ущерб','Modelled overlap, no observed loss implied'),
   'SSP2-4.5 · 2031–40 / 1991–2020 · '+t('Ssenariy','Сценарий','Scenario'),
   (data.year-5)+' → '+data.year,'≈ '+data.access];
  const rules=[
   [t('Issiq va kam o‘simlik','Жарко и мало зелени','Hotter ground and less vegetation'),t('Maktab va bekatlarda soyani tekshiring.','Проверьте тень у школ и остановок.','Check shade at schools and bus stops.'),[[0,3],[1,1]]],
   [t('O‘simlik qoplami kamaygan','Сокращение растительности','Vegetation loss'),t('Ekin almashinuvi va qurilishni tekshiring.','Проверьте смену культур и застройку.','Check crop rotation and construction before attributing the loss.'),[[3,1],[3,0]]],
   [t('Aholi o‘sishi va maktabga uzoq yo‘l','Рост населения и дальний путь в школу','Population growth and limited school access'),t('Maktab sig‘imi va yo‘llarni tekshiring.','Уточните вместимость школ и маршруты.','Check school capacity and walking routes.'),[[8,3],[8,0],[9,1]]],
   [t('Maktabga yetish va budjet','Доступ к школам и бюджет','School access and funding'),t('Bog‘langan maktab loyihasi topilmadi. Boshqa mablag‘larni tekshiring.','Нет привязанных школьных проектов. Проверьте другие источники средств.','No linked school awards. Check other funding and unmatched records.'),[[9,1]]],
   [t('SSP2-4.5 · ≥25 qo‘shimcha issiq kun','SSP2-4.5 · ≥25 дополнительных жарких дней','SSP2-4.5 · ≥25 extra hot days'),t('Jamoat binolarini sovitish imkoniyatini baholang.','Оцените охлаждение общественных зданий.','Review cooling in public buildings.'),[[7,2]]]];
  function panel(r){
   const [id,,code,v,,excluded,flags]=r,q=data.refs[code+'/'+data.series[id][0]],link='?lang='+lang+'&m='+id;
   const unit=[' °C','%',days,pp,'%','%','',days,'%','%'];
   const fmt=(x,i)=>x==null?'—':num(x,i===6?0:2)+unit[i];
   function historyPanel(){
    const [scale,hot,green,pair]=data.series[id],years=data.years;
    const source=(url,label)=>h('a',{href:url,target:'_blank',rel:'noopener noreferrer'},label);
    const atlas=(key,y)=>'/xarita'+link+'&layer='+key+(y?'&year='+y:'');
    const heading=t('Mahallada nima o‘zgardi?','Что изменилось в махалле?','What changed in this mahalla?');
    function change(i){
     const x=v[i],veg=i===3;
     const direction=x==null?'—':x>0?'↑':x<0?'↓':'≈';
     const caption=x==null?t('Ma’lumot yetarli emas','Недостаточно данных','Insufficient data'):
      x>0?t('Ko‘paygan','Увеличение','Increase'):x<0?t('Kamaygan','Уменьшение','Decrease'):t('Yaxlitlanganda farq yo‘q','После округления без изменений','No difference after rounding');
     return h('article',{class:'lv-cell'},
      h('b',null,veg?t('O‘simlik qoplami','Растительный покров','Vegetation cover'):t('Binolar egallagan maydon · model','Площадь застройки · модель','Building footprint · model')),
      h('strong',{class:veg&&x<0?'hist-down':''},direction+' '+(x==null?'':fmt(Math.abs(x),i))),
      h('span',null,caption),
      x!=null&&h('b',null,veg?num(pair[0],2)+'% → '+num(pair[1],2)+'%':num(pair[2],0)+' → '+num(pair[3],0)+' m²'),
      h('small',null,veg?'Sentinel-2 · '+scale+' m · 2019–20 → 2024–26':notes[i]),
      h('a',{href:atlas(veg?'green_periods':'built_periods')},t('Davrlarni xaritada solishtirish →','Сравнить периоды на карте →','Compare periods on map →')))
    }
    const slider=h('input',{type:'range',min:0,max:years.length-1,value:years.length-1,step:1,'aria-label':t('Yil','Год','Year')});
    const boxes=h('div',{class:'hist-pair','aria-live':'polite'}),output=h('output');
    function annual(values,k){
     const pos=+slider.value,val=values[pos],key=k?'annual_hot_days_2025':'modis_ndvi_2025';
     const format=x=>x==null?'—':num(x,k?1:4)+(k?days:'');
     const delta=pos&&val!=null&&values[0]!=null?val-values[0]:null;
     return h('article',{class:'lv-cell'},h('b',null,k?t('Havo ≥35 °C · ERA5-Land','Воздух ≥35 °C · ERA5-Land','Air ≥35 °C · ERA5-Land'):t('Yozgi yashillik · MODIS NDVI','Летняя зелёность · MODIS NDVI','Summer greenness · MODIS NDVI')),
      h('strong',null,format(val)),
      h('small',null,delta==null?(pos?t('Taqqoslab bo‘lmaydi','Нет сравнения','Comparison unavailable'):t('Boshlang‘ich yil','Базовый год','Baseline year')):years[0]+' → '+years[pos]+' · '+(delta>0?'+':'')+format(delta)),
      h('a',{href:atlas(key,years[pos])},t('Xaritada','На карте','Map')+' · '+years[pos]+' →'))
    }
    function update(){
     output.textContent=years[slider.value];slider.setAttribute('aria-valuetext',output.textContent);
     boxes.replaceChildren(annual(green,0),annual(hot,1))
    }
    slider.oninput=update;update();
    return h('details',{class:'hist-panel',open:document.body.dataset.page==='living'},h('summary',null,heading+' · '+t('Yillar bo‘yicha','По годам','Explore years')),
     h('div',{class:'hist-pair'},change(3),change(5)),
     h('p',null,t('Strelka faqat farq yo‘nalishini bildiradi. Ekinlar ham kiradi. 2025-yilgi qurilish bahosi — prognoz.','Стрелка показывает только направление разницы. Учтены посевы. Застройка на 2025 год — прогноз.','Arrows show the direction of the difference only. Vegetation includes crops. The 2025 footprint is projected.')),
     h('div',{class:'hist-year'},years[0],slider,years.at(-1),output),boxes,
     h('small',null,t('Besh yil barqaror tendensiyani isbotlamaydi. Chiziq — ma’lumot yetarli emas.','Пять лет не доказывают устойчивую тенденцию. Прочерк — недостаточно данных.','Five years do not establish a long-term trend. A dash means insufficient data.')),
     h('details',{class:'hist-method'},h('summary',null,t('Qanday o‘lchanadi?','Как это измеряется?','How is this measured?')),
      h('p',null,t('Mahalla chegarasidagi o‘simlik deb tasniflangan namunalar ulushi. Keyingi yozlar ulushidan avvalgi yozlar ulushi ayriladi. Masalan, 40% → 35% = −5 foiz bandi. Hosil, sug‘orish va yog‘in ham ta’sir qiladi.','Доля проб внутри махалли с растительностью. Из доли за поздние летние периоды вычитают раннюю. Например, 40% → 35% = −5 п.п. Влияют урожай, полив и осадки.','Vegetated samples as a share of valid samples inside the mahalla. Subtract the earlier summer share from the later one. For example, 40% → 35% is −5 percentage points. Harvests, irrigation and rainfall can affect the result.')),
      h('p',null,t('Sentinel-2 · iyun–avgust. Bulutlar chiqarilgach, kamida 3 ta kuzatuvning median NDVI qiymati ≥ 0,30 bo‘lsa, namuna yashil hisoblanadi. 2019–20 ning ikkala yili va 2024–26 ning kamida ikki yilida yaroqli namunalar solishtiriladi.','Sentinel-2 · июнь–август. После фильтрации облаков берётся медиана NDVI минимум трёх наблюдений. Порог зелени ≥ 0,30. Сопоставляются точки с данными за оба года 2019–20 и минимум два года из 2024–26.','Sentinel-2 · June–August. After cloud filtering, a sample counts as green if its median NDVI across at least three observations is ≥ 0.30. The same locations must have valid data in both 2019–20 summers and at least two of 2024–26.')),
      h('p',null,t('0,30 — loyiha mezoni. Strelkalar statistik ahamiyatni yoki daraxtlar sonini bildirmaydi.','0,30 — порог проекта. Стрелки не показывают статистическую значимость или число деревьев.','0.30 is a project threshold. Arrows do not establish statistical significance or a change in tree counts.')),
      h('p',null,t('Tuman medianasi bir xil qadamdagi kamida 10 ta yaroqli mahalladan hisoblanadi.','Медиана района рассчитана минимум по 10 пригодным махаллям с тем же шагом выборки.','The cover comparison uses the middle value of at least 10 eligible mahallas in this district sampled at the same spacing.')+' · '+scale+' m'),
      h('p',null,t('NDVI = (yaqin infraqizil − qizil) / (yaqin infraqizil + qizil). Yozgi indeks −1 dan +1 gacha; bu maydon ulushi emas.','NDVI = (ближний ИК − красный) / (ближний ИК + красный). Летний индекс от −1 до +1 не равен доле площади.','NDVI = (near-infrared − red) / (near-infrared + red). The summer index ranges from −1 to +1 and measures spectral greenness separately from cover percentage.')),
      h('p',null,t('Yillik qatorlarda hududning kamida 50% qismi bo‘yicha yaroqli baho talab qilinadi. Issiq kunlar hududiy model asosida hisoblanadi.','Для годовых рядов требуется не менее 50% пригодной площади. Жаркие дни оценены по сетке модели.','Annual values require valid estimates over at least 50% of the polygon. Hot days are gridded estimates.')),
      h('p',null,t('GHSL kataklaridagi binolar egallagan maydon (m²) yig‘iladi. Bu qurilgan binolar soni yoki qavatlar maydoni emas.','Суммируется площадь оснований зданий в ячейках GHSL (м²). Число зданий и площадь этажей неизвестны.','GHSL estimates ground area occupied by buildings (m²). We allocate each grid cell uniformly across 8 × 8 subcells to approximate the mahalla boundary. It cannot tell us how many buildings were completed or how much floor space was added.')+' (2025 − 2020) / 2020 × 100%'),
      h('div',{class:'lv-links'},source('https://knowledge-hub-gda.esa.int/eo_capability/vegetation-indices/','ESA · Sentinel-2'),
       source('https://science.nasa.gov/earth/earth-observatory/measuring-vegetation-ndvi-evi/','NASA · NDVI'),
       source('https://human-settlement.emergency.copernicus.eu/ghs_buS2023.php','JRC · GHS-BUILT-S'))))
   }
   function metric(i){
    const x=v[i],med=excluded?null:q[i][2];
    return h('div',{class:'lv-cell'},h('b',null,labels[i]),h('strong',null,fmt(x,i)),
     h('span',null,t('Tuman medianasi','Медиана района','District median')+' '+fmt(med,i)+(med==null?'':' · n='+q[i][0])),
     h('small',null,notes[i]+([1,3].includes(i)?' · '+data.series[id][0]+' m':'')),data.keys[i]&&h('a',{href:'/xarita'+link+'&layer='+data.keys[i]},t('Xaritada →','На карте →','Map →')))
   }
   return h('section',{class:'lv-panel lv-environment'},
    h('h2',null,title),h('div',{class:'lv-grid'},[0,1,2].map(metric)),
    historyPanel(),
    excluded?h('p',null,t('Chegara yoki birlashuv sababli taqqoslash yo‘q.','Сравнение отключено из-за границ или объединения.','Comparison withheld due to boundary overlap or merger.')):
    flags.length>0&&h('div',{class:'lv-actions'},h('h3',null,t('Nimani tekshirish kerak?','Что проверить?','What needs a closer look?')),flags.map(k=>{
      const [name,action,tests]=rules[k];
      return h('details',null,h('summary',null,name+' · '+action),tests.map(([i,p])=>h('p',null,labels[i]+' · '+fmt(v[i],i)+[' > 0',' < P25 ',' ≥ 25',' > P75 '][p]+(p%2?num(q[i][p],4)+unit[i]:''))))
    })),
    h('details',{class:'lv-more'},h('summary',null,t('O‘zgarishlar, suv toshqini, kelajak va hisoblash usuli','Изменения, паводки, сценарии и методика','Changes, flooding, future heat and methods')),
     h('div',{class:'lv-grid'},[3,4,5,6,7,8,9].map(metric)),
     h('p',null,t('Kamida 10 ta yaroqli mahalla. P25 va P75 — quyi va yuqori chorak chegaralari. Chiziq — ma’lumot yetarli emas.','Минимум 10 пригодных махаллей. P25 и P75 — границы нижней и верхней четверти. Прочерк означает нехватку данных.','Each district comparison needs 10 eligible values. The median is the middle value. P25 and P75 mark the bottom and top quarters. A dash means insufficient data.')),
     h('a',{href:'/ochiq-mahalla/mahalla/'+id+'?lang='+lang+'#tab=sources',onclick:e=>{if(document.body.dataset.mahalla){e.preventDefault();document.querySelector('.om-tabcards a[href="#tab=sources"]')?.click();document.querySelector('.om-body')?.scrollIntoView()}}},t('Manbalar','Источники','Sources'))),
    h('div',{class:'lv-links'},h('a',{href:'/tuman/'+encodeURIComponent(code)+'?lang='+lang+'#review'},t('Tumanni solishtirish','Сравнить в районе','Compare district')),
     h('a',{href:'/joy'+link},t('Yangi obyekt joyi','Выбор места','Compare sites')),h('a',{href:'/investitsiya'+link},t('Xizmatlar va budjet','Услуги и бюджет','Services and funding'))))
  }
  return {panel,title,rules}
 }
 function glance({h,t,num,lang,ID},data,r){
  const [site,budget]=data.overview[ID],walk=r[3][9];
  const tile=(name,value,detail,href)=>h('a',{class:'lv-cell',href},h('b',null,name+' →'),h('strong',null,value),h('small',null,detail));
  const na=t('Yetarli ma’lumot yo‘q','Недостаточно данных','Insufficient data');
  const period=data.period.filter(Boolean).join('–');
  const amount=budget?.[2];
  const cards=h('section',{class:'lv-grid lv-glance'},
   tile(t('Maktabga piyoda','Пешком до школы','School access'),walk==null?'—':num(walk,1)+'%',
    walk==null?na:t('7–13 yosh · 1 km ichida','7–13 лет · в пределах 1 км','Ages 7–13 within 1 km on foot')+' · '+data.access,'#tab=schools'),
   tile(t('Eng yaqin birlamchi tibbiyot muassasasi','Ближайшая амбулатория','Nearest mapped outpatient site'),site?'≈ '+num(site[1],2)+' km':'—',
    site?[site[2],t('Markazdan to‘g‘ri chiziqda · xarita to‘liq emas','По прямой от центра · карта неполная','Straight line from centre · incomplete map')].filter(Boolean).join(' · '):na,
    '/tibbiyot?lang='+lang+'&m='+ID+(site?'&site='+encodeURIComponent(site[0]):'')),
   tile(t('Tashabbusli budjet','Инициативный бюджет','Participatory budget'),amount==null?'—':num(amount,0)+' '+t('so‘m','сум','UZS'),
    !budget?t('Moslik tasdiqlanmagan','Привязка не подтверждена','Match unverified'):period+' · '+(!budget[0]?t('Mos loyiha topilmadi','Нет привязанных проектов','No linked award'):
    t('Summasi ma’lum ajratmalar','Решения с известной суммой','Approvals with known amounts')+' '+budget[1]+'/'+budget[0]),'#omBudH'));
  cards.firstChild.onclick=e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey)return;
   e.preventDefault();document.querySelector('.om-tabcards a[href="#tab=schools"]')?.click();
   document.querySelector('.om-body')?.scrollIntoView()
  };
  return cards
 }
 function sector({h,t,num,id,code,cat},COV,DATA,CATS,ST){
  const cov=COV?.districts?.[code],d=DATA[code];
  const box=h('div',{class:'lv-cell sector-projects'});
  if(!COV||cov&&!d&&cov.scope!=='held'&&!COV.error)return null;
  if(!d||!['live','pilot'].includes(cov.scope)||!['verified_name','manually_verified','located'].includes(d.link[id]?.m)){
   box.append(t('Loyihalarni ishonchli solishtirib bo‘lmaydi.','Надёжное сопоставление проектов недоступно.','Reliable project matching unavailable.'));
   return box
  }
  const projects=(d.projects[id]||[]).filter(p=>p.cat===cat).sort((a,b)=>b.y-a.y||b.s-a.s);
  box.append(h('b',null,'Open Budget · '+t(...CATS[cat])+' · '+cov.first+'–'+cov.last));
  if(!projects.length){
   box.append(t('Bu yo‘nalishda bog‘langan g‘olib loyiha topilmadi. Boshqa mablag‘lar bo‘lishi mumkin.','Нет привязанных победителей в этой категории. Возможны другие источники.','No linked awards in this category. Other funding may exist.'));
   return box
  }
  const questions={
   schools:['Bu ishlar maktabgacha piyoda yo‘lni qisqartiradimi?','Сократят ли работы пеший путь до школы?','Would the work shorten the walk to school?'],
   health:['Loyiha aholiga birlamchi tibbiy yordam olishni osonlashtiradimi?','Станет ли амбулаторная помощь ближе?','Would this bring outpatient care closer?'],
   landscaping:['Loyiha o‘simlik kamaygan joylarni qamraydimi?','Охватывает ли проект места сокращения растительности?','Does the project cover areas where vegetation declined?']
  };
  box.append(h('b',null,t(...questions[cat])),h('small',null,t('Faqat soha mos. Natija tekshirilmagan.','Совпадает только отрасль. Эффект не проверен.','Sector match only. Impact is unverified.')));
  for(const p of projects){
   const status=ST[p.status]?t(...ST[p.status]):t('Holat noma’lum','Статус неизвестен','Status unknown');
   const item=h('details',null,h('summary',null,p.y+' · '+(p.grant==null?t('Summa noma’lum','Сумма неизвестна','Amount unknown'):num(p.grant,0)+' '+t('so‘m','сум','UZS'))+' · '+status),
    h('p',null,p.text||p.org||p.cat_o),h('a',{href:p.url,target:'_blank',rel:'noopener'},t('Rasmiy loyiha','Официальная карточка','Official project')+' № '+p.id));
   box.append(item)
  }
  box.append(h('small',null,t('G‘oliblar ro‘yxati','Список победителей','Award list')+' · '+cov.retrieved+' · '+t('Ajratma va qayd etilgan holat. Amaldagi holatni tekshiring.','Указаны одобренные суммы и статус из записи. Проверьте текущий статус.','Approved amounts and recorded statuses. Verify current progress.')));
  return box
 }
 // Compare only modelled walking gaps. Each denominator is different.
 function priorities({h,t,num,lang},data,[id,,code,v,,,flags]){
  const {school_gap,clinic_gap}=data.review[id];
  const groups=[
   [school_gap,t('Maktabgacha 1 km dan uzoq yo‘l','До школы более 1 км','Over 1 km to school'),t('7–13 yoshli bolalar','Дети 7–13 лет','Children aged 7–13')],
   [clinic_gap,t('Tibbiyot punktigacha 30 daqiqadan ortiq yo‘l','До медпункта более 30 минут','Over 30 minutes to primary care'),t('Aholi','Жители','Residents')]
  ];
  const available=groups.filter(([g])=>Number.isFinite(g?.[1]));
  const output=h('div',{class:'need-grid','aria-live':'polite'});
  const choice=h('select',{onchange:draw},[25,50,75].map(n=>h('option',{value:n},n+'%')));
  function draw(){
   const share=Number(choice.value)/100;
   const values=groups.map(([g])=>Number.isFinite(g?.[1])?Math.round(g[1]*share):null);
   output.replaceChildren(...groups.map(([g,title,who],i)=>{
    const higher=available.length===2&&values[i]>values[1-i];
    return h('article',{class:higher?'need-high':''},h('b',null,title),
     values[i]==null?h('p',null,t('Yo‘l haqida ma’lumot yetarli emas.','Недостаточно данных о маршрутах.','Insufficient route data.')):
      [h('p',null,who+' · ≈ '+num(g[1],0)),
       h('strong',null,'≈ '+num(values[i],0)+' '+t('kishi','чел.','people')),
       h('small',null,t('Yo‘li qisqarishi mumkin','Путь может сократиться','Could have a shorter walk')),
       higher&&h('b',null,t('Bu farazda ko‘proq odam qamrab olinadi','При этом условии охват больше','Higher reach under this assumption'))])
   }))
  }
  draw();
  const award=data.overview[id][1];
  const grants=!award?t('Loyihalarning mahallaga aloqasi aniqlanmagan','Привязка не подтверждена','Project matching unverified'):
   !award[0]?t('Mos g‘olib loyiha topilmadi','Нет привязанных победителей','No linked winners'):
   t('G‘olib loyihalar','Проекты-победители','Winning projects')+' · '+num(award[0],0)+' · '+
   (award[2]==null?t('Summa noma’lum','Сумма неизвестна','Amount unknown'):num(award[2],0)+' '+t('so‘m','сум','UZS'))+
   ' ('+t('summasi ma’lum','с известной суммой','known amounts')+' '+award[1]+'/'+award[0]+')';
  return h('div',{class:'need-plan'},
   h('h3',null,t('Kimlarning piyoda yo‘lini qisqartirish mumkin?','Кому можно сократить пеший путь?','Whose walk could be shortened?')),
   available.length>0&&h('label',null,t('Uzoqda yashovchilarning qancha qismini qamrab olish mumkin deb hisoblaysiz?','Какую долю живущих дальше порога удастся охватить?','What share of those beyond each threshold could an improvement reach?'),' ',choice),
   output,
   h('small',null,t('Hisoblash usuli — belgilangan masofa yoki vaqtdan uzoqda yashovchilar soni tanlangan foizga ko‘paytiriladi.','Расчёт — число живущих за пределами порога умножается на выбранную долю.','Calculation uses the estimated count beyond each walking threshold multiplied by your selected share.'),' '),
   h('small',null,t('Bu taxminiy hisob. Bolalar ham aholi tarkibiga kiradi. Sonlarni qo‘shmang. Xarajatlar va shifokorlar mavjudligi hisobga olinmagan.','Это сценарий. Дети входят в число жителей. Не складывайте оценки. Затраты и наличие врачей не учтены.','These scenarios overlap because residents include children. Do not add the estimates. Costs and doctor availability are unknown.')),
   h('p',null,h('b',null,'Open Budget · '+data.period.filter(Boolean).join('–')),' · ',grants,' · ',
    t('Ajratilgan mablag‘ning qancha qismi sarflanganini alohida tekshiring.','Расходы нужно проверять отдельно.','Check actual spending separately.'),' ',
    h('a',{href:'#omBudH'},t('Loyihalarni ko‘rish','Смотреть проекты','Review projects'))),
   flags.includes(0)&&h('p',null,t('Yer yuzasi issiq, o‘simlik qoplami siyrak. Maktab yo‘llari va bekatlarda soya yetarliligini tekshiring.','Поверхность горячее, зелени меньше. Проверьте тень у остановок и на пути в школу.','Hotter ground and less vegetation. Check shade at bus stops and on school routes.')),
   v[3]<=-0.01&&h('p',null,t('2019–2020 va 2024–2026 yillar solishtirilganda o‘simlik bilan qoplangan maydon ulushi kamaygan. Ekin almashinuvi va sug‘orishni tekshiring.','Доля растительного покрова снизилась между 2019–2020 и 2024–2026 годами. Проверьте севооборот и полив.','Vegetation cover fell between 2019–2020 and 2024–2026. Check crop rotation and irrigation.'),' (−',num(-v[3],2),t(' foiz bandi',' п.п.',' pp'),')'),
   h('a',{class:'om-btn',href:'/investitsiya?'+new URLSearchParams({lang,m:id,district:code,view:'district'})},t('Tumandagi mahallalar bilan solishtirish','Сравнить с махаллями района','Compare across the district')+' →'))
 }
 function assessment(opts,data,row){
  const {h,t,num,lang}=opts,[id,,code,v,,excluded]=row;
  const root=h('section',{class:'lv-panel',id:'assessment'},h('h2',null,t('Mahallamning ustuvor ehtiyojlari','Приоритеты моей махалли','My mahalla’s priorities')));
  if(excluded){
   root.append(t('Chegaralar yoki birlashuv aniqlashtirilgach baholanadi.','Оценка отложена до уточнения границ или объединения.','Assessment withheld pending boundary or merger checks.'));
   return root
  }
  root.append(priorities(opts,data,row));
  const {clinic,per_person:fund}=data.review[id], [n,,median]=data.funding_ref;
  const school=v[9],green=v[3],built=v[5],growth=v[8],award=data.overview[id][1];
  const unknown=t('Ma’lumot yetarli emas','Недостаточно данных','Insufficient data');
  const pct=x=>x==null?'—':num(x,2)+'%';
  const money=x=>num(x,0)+' '+t('so‘m','сум','UZS');
  function gap(values,children){
   if(!values)return null;
   const [base,beyond,unknownRoutes]=values;
   return h('div',{class:'lv-cell'},
    h('b',null,children?t('1 km dan uzoqda · 7–13 yosh','Дальше 1 км · 7–13 лет','Ages 7–13 beyond 1 km'):t('30 daqiqadan uzoqda · aholi','Свыше 30 минут · жители','Residents beyond 30 minutes')),
    h('strong',null,'≈ '+num(beyond,0)),
    h('small',null,t('Jami taxminan','Всего около','Estimated total')+' '+num(base,0)+' · '+t('Yo‘li noma’lum','Без маршрута','Route unknown')+' ≈ '+num(unknownRoutes,0)))
  }
  const {school_gap,clinic_gap}=data.review[id];
  if(school_gap||clinic_gap){
   root.append(h('div',{class:'lv-grid'},gap(school_gap,true),gap(clinic_gap,false)),
    h('details',null,h('summary',null,t('Bu sonlar qanday hisoblangan?','Как рассчитаны эти числа?','How are these counts estimated?')),
     school_gap&&h('p',null,t('SIAT 2837 bo‘yicha tumandagi 7–13 yoshli bolalar soni mahallaning 2026-yilgi taxminiy aholi ulushiga ko‘ra taqsimlanadi.','Число детей 7–13 лет в районе по SIAT 2837 распределено по доле махалли в оценке населения района на 2026 год.','The district total for ages 7–13 (SIAT 2837) is allocated by the mahalla’s share of estimated 2026 district population.')),
     clinic_gap&&h('p',null,t('Tibbiy xizmat qamrovini hisoblashda 2026-yilgi aholi bahosi va xaritadagi punktlar ishlatiladi.','Для амбулаторий использованы оценка населения на 2026 год и нанесённые на карту пункты.','Outpatient estimates use the 2026 population estimate and mapped facilities.')),
     h('p',null,t('Jami son × piyoda yo‘li hisoblanganlar ulushi × ular orasida chegaradan uzoqdagilar ulushi. Kamida 80% uchun yo‘l zarur. Natija yaxlitlangan. Bu loyihadan foyda oluvchilar soni emas.','Общее число × доля с пешим маршрутом × доля за порогом среди них. Нужно покрытие от 80%. Результат округлён. Число будущих получателей услуг неизвестно.','Total × share with walking routes × share beyond the threshold among those routed. At least 80% route coverage is required. Counts are rounded. Actual beneficiaries depend on the proposed project.'))))
  }
  const rows=[];
  function add(cat,title,test,evidence,action){
   const status=test==null?unknown:test?t('Tekshirish kerak','Проверить','Review locally'):t('Mezonga tushmadi','Условие не выполнено','Condition not met');
   rows.push([test,h('details',{class:'lv-actions',open:test===true},
    h('summary',null,title+' · '+status),h('div',null,evidence),test&&h('p',null,action),
    cat&&window.OMBudget?.sector?.(sector,{h,t,num,id,code,cat}))])
  }
  add('schools',t('Maktab','Школа','School access'),school==null?null:school<50,
   t('1 km piyoda masofadagi 7–13 yoshli bolalar','Дети 7–13 лет в пределах 1 км пешком','Children aged 7–13 within a 1 km walk')+' · '+pct(school)+' · '+data.access+
   ' · '+t('Aholi o‘zgarishi','Изменение населения','Population change')+' '+(data.year-5)+'–'+data.year+' · '+pct(growth),
   t('Yangi maktab taklifidan oldin yo‘llar, xavfsiz o‘tish joylari va bo‘sh o‘rinlarni tekshiring.','До предложения новой школы проверьте маршруты, переходы и свободные места.','Check walking routes, crossings and available seats before proposing a new school.'));
  add('landscaping',t('O‘simlik qoplami','Растительный покров','Vegetation cover'),green==null?null:green<0,
   'Sentinel-2 · 2019–20 → 2024–26 · '+(green==null?'—':num(green,2)+t(' foiz bandi',' п.п.',' pp'))+
   ' · '+t('Binolar maydoni prognozi','Прогноз изменения площади застройки','Projected footprint change')+' 2020–25 · '+pct(built),
   t('Ekinlar va sug‘orishdagi o‘zgarishlarni aniqlang. Maktab yo‘llarida soya yetarlimi?','Проверьте изменения посевов и полива. Достаточно ли тени по пути в школу?','Check for changes in crops and irrigation. Is there enough shade on school routes?'));
  add('health',t('Birlamchi tibbiy yordam','Амбулатория','Outpatient access'),clinic==null?null:clinic<50,
   t('Yo‘li hisoblangan aholidan 30 daqiqada piyoda yetadiganlar','Доля жителей с рассчитанным маршрутом в пределах 30 минут пешком','Residents within a 30-minute walk among those with modelled routes')+' · '+pct(clinic),
   t('Qabul vaqti, yo‘llar va xaritada yo‘q punktlarni tekshiring.','Проверьте часы приёма, маршруты и отсутствующие на карте пункты.','Verify opening hours, walking routes and facilities missing from the map.'));
  add(null,t('Tashabbusli budjet','Инициативный бюджет','Participatory budget'),fund==null||median==null?null:fund<median,
   [data.period.filter(Boolean).join('–'),fund==null?(!award?unknown:!award[0]?t('Mos loyiha topilmadi','Нет привязанных проектов','No linked awards'):unknown):
    t('Jon boshiga tasdiqlangan','Одобрено на жителя','Approved per resident')+' '+money(fund),
    t('Tuman medianasi','Медиана района','District median')+' '+(median==null?'—':money(median))+' (n='+n+')'].filter(Boolean).join(' · '),
   t('Ajratma medianadan past. Loyiha ijrosi va boshqa mablag‘larni tekshiring.','Сумма ниже медианы. Проверьте исполнение проектов и другие источники средств.','Below median. Check project delivery and other funding sources before concluding there is a shortfall.'));
  root.append(h('small',null,t('Joyida tekshirish mezonlari — piyoda qamrov 50% dan kam, o‘simlik ulushi kamaygan yoki ajratma tuman medianasidan past.','Условия проверки — пешая доступность ниже 50%, снижение доли растительности или сумма ниже медианы района.','Review triggers are walking coverage below 50%, any decline in vegetation cover or approvals below the district median.')),
   ...rows.sort(([a],[b])=>(b??-1)-(a??-1)).map(x=>x[1]),
   h('p',null,t('Bu dastlabki baho. Kichik farqlar tasodifiy bo‘lishi mumkin. Mediana uchun summalari to‘liq kamida 10 ta mahalla kerak. Ajratma haqiqiy xarajatni ko‘rsatmaydi.','Оценка предварительная. Малые различия могут быть случайными. Для медианы нужны полные суммы минимум по 10 махаллям. Одобрение не подтверждает расходы.','These are screening rules. Small changes may reflect noise. The median requires at least 10 mahallas with complete linked amounts. Approvals do not establish spending.')),
   h('div',{class:'lv-links'},h('a',{href:'/tuman/'+encodeURIComponent(code)+'?lang='+lang+'#review'},t('Tumanni solishtirish','Сравнить в районе','Compare district')),h('a',{href:'/joy?lang='+lang+'&m='+id},t('Joylarni solishtirish','Сравнить места','Compare sites'))));
  return root
 }
 function ahead({h,t,num,lang},data,[id,,code,v]){
  const a=data.review[id].outlook;
  if(!a)return null;
  const labels=[t('Aholi','Жители','Residents'),t('7–13 yosh','7–13 лет','Ages 7–13'),
   t('Maktabdan 1 km dan uzoqdagi bolalar','Дети дальше 1 км от школы','Children beyond 1 km from school'),
   t('Birlamchi tibbiyot muassasasidan 30 daqiqadan uzoqdagi aholi','Жители дальше 30 минут от амбулатории','Residents beyond 30 minutes from outpatient care')];
  const fmt=n=>n==null?'—':num(n,0);
  const change=a[2][1]-a[0][1];
  return h('section',{class:'lv-panel',id:'outlook'},
   h('h2',null,t('2035-yilda talab qanday o‘zgarishi mumkin?','Как может измениться спрос к 2035 году?','How could demand change by 2035?')),
   h('p',null,labels[1]+' · 2026 → 2035 · '+(change>0?'+':'')+fmt(change)+' · '+t('Maktab sig‘imi va smenalarni tekshiring.','Проверьте вместимость школ и сменность.','Check available seats and shifts.')),
   h('div',{class:'future-grid'},[2026,2030,2035].map((year,i)=>h('div',{class:'lv-cell'},
    h('b',null,year+' · '+(i?t('Ssenariy','Сценарий','Scenario'):t('Baho','Оценка','Estimate'))),
    labels.map((label,j)=>h('div',null,h('span',null,label),h('b',null,fmt(a[i][j]))))))),
   h('p',null,t('Yosh tarkibi va piyoda yo‘l qamrovi o‘zgarmasa. Faqat yo‘li hisoblanganlar uchun masofa baholangan. Chiziq — ma’lumot yetarli emas.',
    'При неизменной возрастной структуре и пешей доступности. Расстояние оценено только для рассчитанных маршрутов. Прочерк означает нехватку данных.',
    'Assumes unchanged age shares and walking access. Distance counts include only modelled routes. A dash means insufficient data.')),
   h('details',null,h('summary',null,t('Hisoblash va cheklovlar','Расчёт и ограничения','Assumptions and limits')),
    h('p',null,t('SIAT 246 va BMT WPP 2024 o‘rta ssenariysi. Tumanning mamlakat aholisidagi 2023–26 ulush tendensiyasi davom etadi. Mahalla ulushi o‘zgarmaydi.',
     'SIAT 246 и средний сценарий ООН WPP 2024. Тренд доли района за 2023–26 годы продлён, доля махалли в районе постоянна.',
     'SIAT 246 anchors national growth to 2026. The UN WPP 2024 medium path sets national totals. District shares follow 2023–26 trends scaled to those totals. Each mahalla keeps its district share.')),
    h('p',null,t('SIAT 2837 bo‘yicha 7–13 yoshdagilar ulushi saqlanadi. Bu zarur o‘rinlar yoki bemorlar soni emas.',
     'Доля детей 7–13 лет по SIAT 2837 постоянна. Оценки не определяют дефицит мест или число пациентов.',
     'The 2026 share aged 7–13 from SIAT 2837 stays fixed. Enrolment, spare seats and patient visits are unknown. Local migration or new services could change these estimates.')),
    h('a',{href:'https://population.un.org/wpp/'},'UN WPP 2024')),
   h('div',{class:'lv-links'},h('a',{href:'/tuman/'+encodeURIComponent(code)+'?lang='+lang+'&sort=school35#review'},t('2035 · tumanda solishtirish','2035 · сравнить в районе','2035 · compare across district'))))
 }
 function mount(opts){
  const {h,t,get,CODE,ID,lang}=opts,el=h('div',null);
  load(get,CODE).then(data=>{
   const row=data.rows.find(r=>r[0]===ID);
   const workforce=h('section',{id:'workforce',class:'lv-panel'});
   import('/ochiq-mahalla/assets/workforce.js').then(m=>m.show(workforce,opts)).catch(()=>workforce.remove());
   el.replaceChildren(glance(opts,data,row),assessment(opts,data,row),workforce,ahead(opts,data,row),view(opts,data).panel(row))
  }).catch(()=>el.replaceChildren(h('a',{href:'/muhit?lang='+lang+'&m='+ID},t('Yashash muhiti','Среда проживания','Living environment'))));
  return el
 }
 async function page(opts){
  const {h,t,num,get,Q,lang,M,norm}=opts,data=await load(get),{title,rules}=view(opts,data);
  const root=document.getElementById('app'),rows=data.rows,D=M.districts;
  const place=r=>D[r[2]][0]+' · '+M.regions[D[r[2]][1]],focus=rows.find(r=>r[0]===Q.get('m'));
  const local=focus?view(opts,await load(get,focus[2])):null;
  const all=t('Barchasi','Все','All'),option=(v,s)=>h('option',{value:v},s);
  const input=h('input',{type:'search',placeholder:'Gultepa'}),select=h('select',null,option('',all),rules.map(([s],i)=>option(i,s)));
  const district=h('select',null,option('',all),Object.keys(data.refs).sort((a,b)=>D[a][0].localeCompare(D[b][0])).map(k=>option(k,D[k][0]+' · '+M.regions[D[k][1]])));
  district.value=Q.get('district')||'';
  const list=h('div',null),field=(s,x)=>h('label',null,s,x);
  const index=rows.map(r=>[norm(r[1]+' '+place(r)),r]);
  function draw(n=16){
   const words=norm(input.value).split(/\s+/);
   const matches=index.filter(([s,r])=>(!district.value||district.value===r[2])&&(select.value===''||r[6].includes(+select.value))&&words.every(w=>s.includes(w)));
   list.replaceChildren(h('p',null,t('Mahallalar','Махалли','Mahallas')+' · '+num(matches.length,0)),
    ...matches.slice(0,n).map(([,r])=>h('article',{class:'lv-row'},
      h('div',null,h('a',{href:'/muhit?lang='+lang+'&m='+r[0]},r[1]),h('small',null,place(r))),
      h('span',null,r[3][0]==null?'—':num(r[3][0])+' °C',' · ',r[3][1]==null?'—':num(r[3][1])+'%'),
      h('a',{href:'/ochiq-mahalla/mahalla/'+r[0]+'?lang='+lang},t('Mahalla →','Профиль →','Profile →')))),
    matches.length>n&&h('button',{class:'om-btn',onclick:()=>draw(n+16)},t('Yana','Ещё','Show more')))
  }
  for(const el of [input,select,district])el.oninput=()=>draw();
  document.title=title+' · Ochiq Mahalla';
  root.replaceChildren(h('h1',null,title),focus&&h('div',null,h('h2',null,h('a',{href:'/ochiq-mahalla/mahalla/'+focus[0]+'?lang='+lang},focus[1]),' · '+place(focus)),local.panel(focus)),
   h('p',null,t('2025-yil yozi · yer yuzasi harorati va o‘simlik qoplami (ekinlar ham kiradi). Filtrlar joyida tekshirish uchun. 25 kunlik chegara shartli.','Лето 2025 · температура поверхности и растительный покров с посевами. Фильтры помогают выбрать места для проверки. Порог 25 дней условный.','Summer 2025 · ground temperature and vegetation cover including crops. Filters suggest field checks. The 25-day cutoff is illustrative.')),
   h('div',{class:'lv-links'},['heat_green','growth_walk'].map((key,i)=>h('a',{href:'/xarita?lang='+lang+'&layer='+key},rules[i*2][0]+' · '+t('Xarita','Карта','Map')+' →'))),
   h('div',{class:'lv-grid lv-controls'},field(t('Mahalla','Махалля','Mahalla'),input),field(t('Tuman','Район','District'),district),field(t('Nimani tekshiramiz?','Что проверить?','What to check'),select)),list);
  draw()
 }
 function shortcuts({h,t}){
  const items=[
   ['#assessment',t('Ustuvor ehtiyojlar','Приоритеты','Priorities')],
   ['.lv-environment',t('Yashash muhiti','Среда','Environment')],
   ['.om-bud',t('Budjet','Бюджет','Budget')],
   ['schools',t('Maktab','Школы','Schools')],
   ['kids',t('Bog‘cha','Детсады','Preschools')],
   ['services',t('Tibbiyot','Медицина','Healthcare')],
   ['sources',t('Manbalar','Источники','Sources')]];
  const menu=h('details',{class:'om-compact lv-sections'},h('summary',null,t('Mahalla bo‘limlari','Разделы махалли','Profile sections')),h('nav',{class:'lv-jump'},items.map(([key,label])=>h('button',{type:'button',onclick:()=>{
   menu.open=false;
   const tab=!/^[.#]/.test(key);
   if(tab)document.querySelector('.om-tabcards a[href="#tab='+key+'"]')?.click();
   const el=document.querySelector(tab?'.om-body':key);
   if(el){el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView()}
  }},label))));
  return menu
 }
 return {mount,page,shortcuts}
})();
