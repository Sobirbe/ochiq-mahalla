// District files keep the profile independent of the nationwide explorer.
window.OMLiving=(()=>{
 const cache=new Map();
 function load(get,code=''){
  const path='/assets/atlas/living'+(code?'/'+code.replaceAll('+','_'):'')+'.json';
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
   return h('section',{class:'lv-panel'},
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
     h('a',{href:'/mahalla/'+id+'?lang='+lang+'#tab=sources',onclick:e=>{if(document.body.dataset.mahalla){e.preventDefault();document.querySelector('.om-tabcards a[href="#tab=sources"]')?.click();document.querySelector('.om-body')?.scrollIntoView()}}},t('Manbalar','Источники','Sources'))),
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
   tile(t('Eng yaqin ambulatoriya','Ближайшая амбулатория','Nearest mapped outpatient site'),site?'≈ '+num(site[1],2)+' km':'—',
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
 function mount(opts){
  const {h,t,get,CODE,ID,lang}=opts,el=h('div',null);
  load(get,CODE).then(data=>{
   const row=data.rows.find(r=>r[0]===ID);
   el.replaceChildren(glance(opts,data,row),view(opts,data).panel(row))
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
      h('a',{href:'/mahalla/'+r[0]+'?lang='+lang},t('Mahalla →','Профиль →','Profile →')))),
    matches.length>n&&h('button',{class:'om-btn',onclick:()=>draw(n+16)},t('Yana','Ещё','Show more')))
  }
  for(const el of [input,select,district])el.oninput=()=>draw();
  document.title=title+' · Ochiq Mahalla';
  root.replaceChildren(h('h1',null,title),focus&&h('div',null,h('h2',null,h('a',{href:'/mahalla/'+focus[0]+'?lang='+lang},focus[1]),' · '+place(focus)),local.panel(focus)),
   h('p',null,t('2025-yil yozi · yer yuzasi harorati va o‘simlik qoplami (ekinlar ham kiradi). Filtrlar joyida tekshirish uchun. 25 kunlik chegara shartli.','Лето 2025 · температура поверхности и растительный покров с посевами. Фильтры помогают выбрать места для проверки. Порог 25 дней условный.','Summer 2025 · ground temperature and vegetation cover including crops. Filters suggest field checks. The 25-day cutoff is illustrative.')),
   h('div',{class:'lv-links'},['heat_green','growth_walk'].map((key,i)=>h('a',{href:'/xarita?lang='+lang+'&layer='+key},rules[i*2][0]+' · '+t('Xarita','Карта','Map')+' →'))),
   h('div',{class:'lv-grid lv-controls'},field(t('Mahalla','Махалля','Mahalla'),input),field(t('Tuman','Район','District'),district),field(t('Nimani tekshiramiz?','Что проверить?','What to check'),select)),list);
  draw()
 }
 function shortcuts({h,t}){
  const items=[
   ['.lv-panel',t('Yashash muhiti','Среда','Environment')],
   ['.om-bud',t('Budjet','Бюджет','Budget')],
   ['schools',t('Maktab','Школы','Schools')],
   ['kids',t('Bog‘cha','Детсады','Preschools')],
   ['services',t('Tibbiyot','Медицина','Healthcare')],
   ['sources',t('Manbalar','Источники','Sources')]];
  return h('nav',{class:'lv-jump'},items.map(([key,label])=>h('button',{type:'button',onclick:()=>{
   const tab=!key.startsWith('.');
   if(tab)document.querySelector('.om-tabcards a[href="#tab='+key+'"]')?.click();
   const el=document.querySelector(tab?'.om-body':key);
   if(el){el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView()}
  }},label)))
 }
 return {mount,page,shortcuts}
})();
