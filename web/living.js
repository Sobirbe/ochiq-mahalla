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
   t('Qurilgan maydon qanday o‘zgardi?','Как изменилась площадь застройки?','How did built-up area change?'),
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
   'GHSL · 2020 → 2025',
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
   const [id,,code,v,,excluded,flags]=r,q=data.refs[code],link='?lang='+lang+'&m='+id;
   const unit=[' °C','%',days,pp,'%','%','',days,'%','%'];
   const fmt=(x,i)=>x==null?'—':num(x,i===6?0:2)+unit[i];
   function metric(i){
    const x=v[i],med=excluded?null:q[i][2];
    return h('div',{class:'lv-cell'},h('b',null,labels[i]),h('strong',null,fmt(x,i)),
     h('span',null,t('Tuman medianasi','Медиана района','District median')+' '+fmt(med,i)+(med==null?'':' · n='+q[i][0])),
     h('small',null,notes[i]),data.keys[i]&&h('a',{href:'/xarita'+link+'&layer='+data.keys[i]},t('Xaritada →','На карте →','Map →')))
   }
   return h('section',{class:'lv-panel'},
    h('h2',null,title),h('div',{class:'lv-grid'},[0,1,2].map(metric)),
    excluded?h('p',null,t('Chegara yoki birlashuv sababli taqqoslash yo‘q.','Сравнение отключено из-за границ или объединения.','Comparison withheld due to boundary overlap or merger.')):
    flags.length>0&&h('div',{class:'lv-actions'},h('h3',null,t('Nimani tekshirish kerak?','Что проверить?','What needs a closer look?')),flags.map(k=>{
      const [name,action,tests]=rules[k];
      return h('details',null,h('summary',null,name+' · '+action),tests.map(([i,p])=>h('p',null,labels[i]+' · '+fmt(v[i],i)+[' > 0',' < P25 ',' ≥ 25',' > P75 '][p]+(p%2?num(q[i][p],4)+unit[i]:''))))
    })),
    h('details',{class:'lv-more'},h('summary',null,t('O‘zgarishlar, suv toshqini, kelajak va hisoblash usuli','Изменения, паводки, сценарии и методика','Changes, flooding, future heat and methods')),
     h('div',{class:'lv-grid'},[3,4,5,6,7,8,9].map(metric)),
     h('p',null,t('Kamida 10 ta yaroqli mahalla. P25 va P75 — quyi va yuqori chorak chegaralari. Chiziq — ma’lumot yetarli emas.','Минимум 10 пригодных махаллей. P25 и P75 — границы нижней и верхней четверти. Прочерк означает нехватку данных.','Each district comparison needs 10 eligible values. The median is the middle value. P25 and P75 mark the bottom and top quarters. A dash means insufficient data.')),
     h('a',{href:'/mahalla/'+id+'?lang='+lang+'#tab=sources',onclick:e=>{if(document.body.dataset.mahalla){e.preventDefault();document.querySelector('.om-tabcards a[href="#tab=sources"]')?.click();document.querySelector('.om-body')?.scrollIntoView()}}},t('Manbalar','Источники','Sources'))),
    h('div',{class:'lv-links'},h('a',{href:'/muhit?lang='+lang+'&district='+encodeURIComponent(code)},t('Tumanni solishtirish','Сравнить в районе','Compare district')),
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
  const {h,t,num,get,Q,lang,M,norm}=opts,data=await load(get),{panel,title,rules}=view(opts,data);
  const root=document.getElementById('app'),rows=data.rows,D=M.districts;
  const place=r=>D[r[2]][0]+' · '+M.regions[D[r[2]][1]],focus=rows.find(r=>r[0]===Q.get('m'));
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
  root.replaceChildren(h('h1',null,title),focus&&h('div',null,h('h2',null,h('a',{href:'/mahalla/'+focus[0]+'?lang='+lang},focus[1]),' · '+place(focus)),panel(focus)),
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
