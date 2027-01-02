// Planning scenarios, not a composite score. All monetary figures are linked awards.
window.OMInvestment=async({h,t,num,lang,get,M,Q,norm})=>{
 const [data,budget]=await Promise.all(['investment','awards'].map(k=>get('/ochiq-mahalla/assets/atlas/'+k+'.json')));
 const root=document.getElementById('app'),D=M.districts,R=M.regions,rows=data.rows;
 const focus=rows.find(x=>x[0]===Q.get('m')),district=x=>D[x[2]],place=x=>district(x)[0]+' · '+R[district(x)[1]];
 if(Q.get('report')==='1')return (await import('/ochiq-mahalla/assets/planning.js')).report({h,t,num,lang,get,M,Q,focus,root,data,budget});
 document.title=t('Investitsiya ustuvorliklari','Приоритеты инвестиций','Investment priorities')+' · Ochiq Mahalla';
 const option=(v,l)=>h('option',{value:v},l),select=(k,items)=>{const el=h('select',{id:'inv-'+k},items.map(x=>option(...x)));el.value=Q.get(k)||'';if(el.selectedIndex<0)el.selectedIndex=0;return el};
 const field=(l,el)=>h('label',null,l,el),all=t('Barchasi','Все','All');
 const region=select('region',[['',all],...Object.keys(R).sort().map(k=>[k,R[k]])]),dist=select('district',[]);
 if(focus)region.value=district(focus)[1];
 function districts(d){
  dist.replaceChildren(option('',all),...Object.keys(D).filter(k=>!region.value||D[k][1]===region.value).sort((a,b)=>D[a][0].localeCompare(D[b][0])).map(k=>option(k,D[k][0])));
  dist.value=d||'';if(dist.selectedIndex<0)dist.selectedIndex=0
 }
 districts(focus?.[2]||Q.get('district'));
 if(Q.get('view')==='plan'){
  const {show}=await import('/ochiq-mahalla/assets/school-plan.js');
  return show({root,h,t,num,lang,M,Q,data,region,dist,districts,field})
 }
 const plan=h('a',{class:'om-btn'},t('Maktabga qatnov uchun budjetni rejalashtirish','Бюджет доступности школ','Plan a school access budget')+' →');
 const level=select('level',[['mahallas',t('Mahallalar','Махалли','Mahallas')],['districts',t('Tuman va shaharlar','Районы и города','Districts and cities')],['regions',t('Hududlar','Регионы','Regions')]]);
 const service=select('service',[['school',t('Maktab · 7–13 yosh','Школа · 7–13 лет','School · ages 7–13')],['clinic',t('Poliklinika yoki tibbiyot punkti · tajriba','Амбулатории · модель','Outpatient · experimental')]]);
 const limit=select('limit',[]),isClinic=()=>service.value==='clinic';
 function limits(v){
  const values=isClinic()?['15','30','60']:['1','2'];
  limit.replaceChildren(...values.map(k=>option(k,k+' '+(isClinic()?t('daqiqa','мин','min'):'km'))));
  limit.value=values.includes(v)?v:isClinic()?'30':'1'
 }
 limits(Q.get('limit'));
 const boardTitle=t('Tuman investitsiya xaritasi','Инвестиционная карта района','District investment dashboard');
 if(Q.get('view')==='district'){
  const {dashboard}=await import('/ochiq-mahalla/assets/district-investment.js');
  return dashboard({root,boardTitle,h,t,num,lang,get,M,Q,norm,data,budget,region,dist,districts,service,limit,limits,field})
 }
 const board=h('a',{class:'om-btn om-btn-primary'},boardTitle+' →');
 const growth=t('Aholi o‘sishi','Рост населения','Population growth'),gap=t('Tanlangan masofa yoki vaqtdan oshganlar','За порогом','Beyond threshold');
 const order=select('order',[['count',gap+' · '+t('soni','число','count')],['share',gap+' · %'],['growth',growth],['population',t('Aholi','Население','Population')],['review',t('Baholanmaganlar','Без оценки','Unassessed only')]]);
 const query=h('input',{type:'search',value:Q.get('q')||'',placeholder:t('Mahalla nomi','Название махалли','Mahalla name')});
 const pending=t('Moslik tasdiqlanmagan','Привязка не подтверждена','Match unverified');
 const funding=select('funding',[['all',all],['linked',t('G‘olib loyiha bor','Есть проект-победитель','Has linked winner')],['unknown',t('Mos loyiha topilmadi','Нет привязанных проектов','No linked winner')],['pending',pending]]);
 const scenario=select('reach',[['25','25%'],['50','50%'],['75','75%'],['100','100%']]);
 const panel=h('div'),meta=h('div'),notice=h('p',{class:'om-note'}),summary=h('div',{class:'inv-summary'}),results=h('div');
 const integer=v=>v==null?'—':num(v,0),pct=v=>v==null?'—':num(v,1)+'%';
 const method=h('details',{class:'om-research'},h('summary',null,t('Hisoblash usuli va manbalar','Методика и источники','Methods and sources')),
 h('p',null,t('Aholi bahosi × yo‘li hisoblanganlar ulushi × ular orasida chegaradan uzoqdagilar ulushi. Kamida 80% yo‘l qamrovi talab qilinadi. Mahalla baholari yaxlitlanib jamlanadi.','Оценка населения × доля с маршрутом × доля за порогом среди них. Охват маршрутов от 80%. Складываются округлённые оценки махаллей.','Estimated population × share with calculated routes × share beyond the threshold among those routed. Requires at least 80% route coverage. Totals sum rounded mahalla estimates.')),
 h('p',null,t('Chegarasi ustma-ust tushgan, birlashgan yoki yo‘l ma’lumoti yetarli bo‘lmagan mahallalar saralanmaydi. Aholi tuman ma’lumotidan taqsimlangan.','Не ранжируются пересекающиеся и объединённые территории и районы с недостаточными данными маршрутов. Население распределено из районных данных.','Overlapping boundaries, merger predecessors and insufficient route data are excluded from comparisons. Population is allocated from district statistics.')),
 h('p',null,t('Ajratmalar — bog‘langan g‘olib loyihalarning ma’lum summalari. Xarajatlar va barcha davlat investitsiyalari bu yerda aks etmaydi.','Указаны известные суммы по привязанным проектам-победителям, без оценки расходов и прочих госинвестиций.','Known awards on linked winning projects only. These figures do not measure spending or all public investment.'),' ',budget.first+'–'+budget.last+' · Open Budget '+budget.date+' · SIAT / Giga / OSM / WorldPop · '+data.access_date),
 h('a',{href:'/sifat?lang='+lang},t('Ma’lumotlar sifati','Качество данных','Data quality')));
 const {comparisons}=await import('/ochiq-mahalla/assets/site-model.js');
 const filters=[
  ['all',all],
  ['high',t('Qatnovi uzoq aholi soni tuman medianasidan yuqori','Число жителей за порогом выше медианы района','Above district median walking gap')],
  ['above',t('Sohaga jon boshiga ajratma yuqori','Выше медианы на жителя','Higher sector awards per resident')],
  ['below',t('Sohaga jon boshiga ajratma past','Ниже медианы на жителя','Lower sector awards per resident')],
  ['equal',t('Ajratma medianaga teng','На уровне медианы','At the sector median')],
  ['check',t('Sohada mos loyiha topilmadi','Нет привязанной победы в отрасли','No linked sector winner')],
  ['uncertain',t('Ajratmani taqqoslab bo‘lmaydi','Средства несопоставимы','Funding comparison unavailable')],
  ['low',t('Barcha sohalar bo‘yicha jon boshiga ajratma past, qatnovi uzoq aholi soni yuqori','Выше медианы, меньше средств на жителя по всем отраслям','Above median gap, lower all-sector awards per resident')],
  ['repeat',t('Sohada kamida ikkita g‘olib loyiha','От двух побед в отрасли','Two or more sector wins')],
  ['empty',t('Hech bir sohada loyiha topilmadi','Нет побед в любой отрасли','No linked winner in any sector')]
 ];
 const cases=filters.slice(2,7);
 const screen=select('screen',filters.map(([key,label])=>[key,cases.some(([k])=>k===key)?filters[1][1]+' · '+label:label]));
 const audit=h('section',{class:'om-panel inv-audit'});
 const buttons=h('div',{class:'audit-options'});
 audit.append(h('h2',null,t('Qatnov qiyin bo‘lgan mahallalarga qancha mablag‘ ajratilgan?','Сколько выделено махаллям с долгим пешим маршрутом?','How do approved amounts compare where walks are longer?')),
  h('p',null,t('Tanlangan masofa yoki vaqtdan uzoqda yashovchilar soni tuman medianasidan yuqori bo‘lgan mahallalar. Tanlangan soha bo‘yicha jon boshiga ajratmalarni solishtiring.','Здесь число людей за выбранным порогом выше медианы района. Сравните одобренные суммы на жителя в выбранной отрасли.','These mahallas have more people beyond the selected walking threshold than the district median. Compare approved amounts per resident in the selected sector.')),
  buttons,
  h('small',null,'Open Budget · '+budget.first+'–'+budget.last+' · '+t('Summalar xarajatni yoki loyiha samarasini ko‘rsatmaydi. Mos loyiha topilmasa ham, boshqa mablag‘lar bo‘lishi mumkin.','Одобрение не подтверждает расходы или эффект. Возможны другие источники финансирования.','Approvals alone cannot establish spending or impact. Other financing may exist.')),
  h('details',null,h('summary',null,t('Qaysi mahallalar solishtirildi?','Какие махалли сравниваются?','Which mahallas are compared?')),
   h('p',null,t('Har bir tumanda qatnov bo‘yicha kamida uchta baho kerak. Ajratmalar medianasi uchun shu sohada g‘olib loyihalari tasdiqlangan, barcha summalari va aholi soni ma’lum kamida uchta mahalla kerak. Hisobda hudud va nom bo‘yicha tanlov saqlanadi.','Для каждой медианы нужны минимум три махалли района. Для отраслевой медианы учитываются только подтверждённые победители с полными суммами и известным населением. Счётчики учитывают территорию и поиск.','Each district median requires at least three eligible mahallas. The funding median uses confirmed sector winners with complete amounts divided by local population. Counts follow area and name filters.')),
   h('p',null,t('Maktab uchun 7–13 yoshli bolalar, tibbiyot uchun barcha aholi hisobga olinadi. Avval loyiha maqsadi, bajarilgan ishlar va qatnovdagi o‘zgarishlarni tekshiring.','Для школ учитываются дети 7–13 лет, для медицины — все жители. Проверьте цель, исполнение и изменение маршрутов.','Walk estimates cover ages 7–13 for schools and all residents for healthcare. Check project scope, completion and before-and-after routes.'))));
 const guide=h('details',{class:'inv-row'},h('summary',null,t('Ehtiyoj va ajratmalar qanday solishtiriladi?','Как сравниваются потребности и средства?','How are needs and awards compared?')),
  h('p',null,t('Tanlangan masofadan yoki vaqtdan uzoqda yashovchilar soni tumandagi baholangan mahallalar medianasidan oshsa, ehtiyoj yuqori deb belgilanadi. Qidiruv va saralash medianani o‘zgartirmaydi. Har bir taqqoslash uchun kamida uchta mahalla kerak.',
  'Повышенная потребность означает, что число людей за выбранным порогом выше медианы оценённых махаллей района. Поиск не меняет базу. Для каждой медианы нужно не менее трёх наблюдений.',
  'Above median means more people beyond the selected walk threshold than the district median. Each median needs at least three eligible mahallas and ignores search and other filters.')),
  h('p',null,'Open Budget · '+budget.first+'–'+budget.last+' · '+t(
  'G‘olib loyihalar summasi '+data.year+'-yilgi aholi soniga bo‘lindi. Barcha sohalar bo‘yicha jon boshiga ajratma medianasi faqat loyihalari tasdiqlangan va barcha summalari ma’lum mahallalar asosida hisoblandi. Loyiha topilmagani mablag‘ ajratilmaganini anglatmaydi.',
  'Сумма победивших проектов делится на население за '+data.year+' год. Для медианы по всем отраслям берутся только махалли с подтверждёнными победами и полными суммами. Отсутствие привязки не исключает финансирования.',
  'Cumulative awards divided by '+data.year+' population. The all-sector median includes only verified winners with complete amounts. Missing links do not rule out funding.')),
  h('small',null,t('Bu joyida o‘rganish uchun dastlabki tanlov. Ajratma haqiqiy xarajatni ko‘rsatmaydi.','Отбор для проверки на месте. Суммы не подтверждают расходы.','For field review only. Awards do not establish spending or inequity.')));
 const cache=new Map();
 function load(url){
  if(!cache.has(url))cache.set(url,get(url).catch(e=>{cache.delete(url);throw e}));
  return cache.get(url)
 }
 const money=v=>v==null?'—':integer(Math.round(v))+' '+t('so‘m','сум','UZS');
 const per=t('Jon boshiga · barcha sohalar','На жителя · все отрасли','Per resident · all sectors');
 const sectorPer=t('Jon boshiga · tanlangan soha','На жителя · отрасль','Per resident · selected sector');
 const typical=t('Tuman medianasi','Медиана района','District median');
 root.replaceChildren(h('style',null,`
 #inv-controls,.inv-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:14px;margin:16px 0}
 #inv-controls label{display:grid;gap:5px;font-size:14px;align-content:end}
 #inv-controls :is(select,input){min-width:0;width:100%;font:inherit;color:inherit;border:1px solid #aba99e;background:#fffefa;padding:10px;border-radius:4px}
 .inv-summary strong{display:block;font-size:26px;color:#185c53}
 .inv-summary div{padding:12px;border-top:3px solid #24786d;background:#faf9f4}
 .inv-row{margin:12px 0;padding:16px;background:#fffdf8;border:1px solid #dad6c9;border-radius:5px;overflow-wrap:anywhere}
 .inv-row h3{margin:0 0 6px}.inv-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));margin:16px 0}
 .inv-grid b{display:block;font-size:18px}.inv-row summary{cursor:pointer;color:#784035}
 .inv-local{border-top:1px solid #dad6c9;padding:12px 0;margin-top:10px}.inv-local strong{color:#185c53}.inv-evidence[open]{padding:12px;background:#eff5ef}
 .inv-row meter{display:block;width:100%;height:13px}.inv-row small{display:block;margin:4px 0}
 `),h('h1',null,t('Investitsiya ustuvorliklari','Приоритеты инвестиций','Investment priorities')),
 h('p',{class:'om-lead'},t('Qayerda xizmatga yetib borish qiyin? Joyiga chiqishdan oldin aholi o‘sishi va avvalgi ajratmalarni solishtiring.','Где труднее добраться до услуг? Сопоставьте рост населения и прошлые ассигнования перед выездом.','Where is access difficult? Compare population growth and earlier awards to plan field visits.')),
 h('section',{class:'om-panel',id:'inv-controls'},
 field(t('Taqqoslash','Сравнить','Compare'),level),field(t('Xizmat','Услуга','Service'),service),field(t('Piyoda','Пешком','Walk threshold'),limit),field(t('Hudud','Регион','Region'),region),field(t('Tuman yoki shahar','Район или город','District or city'),dist),field(t('Qidiruv','Поиск','Search'),query),
 h('details',{class:'inv-more',open:[funding,screen,order,scenario].some(el=>el.selectedIndex>0)},
 h('summary',null,t('Ajratmalar, saralash va qamrov','Финансирование, сортировка и охват','Funding, sorting and reach')),
 h('div',null,field(t('Sohadagi loyihalar','Проекты отрасли','Sector awards'),funding),field(t('Ehtiyoj va ajratmalar','Потребности и средства','Needs and awards'),screen),field(t('Saralash','Сортировка','Sort by'),order),field(t('Qamrab olish farazi','Гипотеза охвата','Assumed reach'),scenario)))),
 audit,board,plan,guide,notice,summary,method,panel,meta,results);
 const stat=(l,v)=>h('div',null,l,h('strong',null,v));
 const award=([n,k,v])=>n?(v==null?'—':integer(v)+' '+t('so‘m','сум','UZS'))+' ('+k+'/'+n+')':t('Mos loyiha topilmadi','Нет привязанных проектов','No linked project');
 let page=0;
 function draw(){
  const grouped=level.value!=='mahallas';
  for(const o of order.options)o.disabled=grouped&&!['count','share'].includes(o.value);
  if(order.selectedOptions[0]?.disabled)order.value='count';
  const clinic=isClinic(),q=norm(query.value.trim()),factor=Number(scenario.value)/100;
  const facts=comparisons(data,clinic,limit.selectedIndex);
  const params=new URLSearchParams({lang,screen:screen.value,level:level.value,funding:funding.value,service:service.value,limit:limit.value,order:order.value,reach:scenario.value});
  if(region.value)params.set('region',region.value);if(dist.value)params.set('district',dist.value);if(q)params.set('q',query.value);
  if(focus&&dist.value===focus[2])params.set('m',focus[0]);
  const view=new URLSearchParams({view:'district',lang,service:service.value,limit:limit.value});
  for(const k of ['region','district','m'])if(params.has(k))view.set(k,params.get(k));
  board.href='?'+view;
  plan.href='?'+new URLSearchParams({lang,view:'plan',region:region.value,district:dist.value,km:clinic?'1':limit.value});
  history.replaceState(null,'','?'+params);
  const area=rows.filter(r=>(!region.value||district(r)[1]===region.value)&&(!dist.value||r[2]===dist.value)&&(!q||norm(r[1]).includes(q)));
  const counts={high:0};
  for(const r of area){
   const f=facts.get(r[0]);
   if(!f.high)continue;
   counts.high++;
   for(const [key] of cases)if(f[key])counts[key]=(counts[key]||0)+1
  }
  buttons.replaceChildren(...filters.slice(1,7).map(([key,label])=>{
   const active=screen.value===key&&funding.value==='all'&&!grouped&&order.value!=='review';
   return h('button',{type:'button','aria-pressed':String(active),onclick:()=>{
    level.value='mahallas';funding.value='all';order.value='count';screen.value=active?'all':key;
    reset();buttons.querySelectorAll('button')[filters.findIndex(([k])=>k===key)-1].focus({preventScroll:true})
   }},h('b',null,integer(counts[key]||0)),key==='high'?t('Jami','Всего','Total'):label)
  }));
  const pool=area.filter(r=>(screen.value==='all'||facts.get(r[0])[screen.value])&&(funding.value==='all'||funding.value===(!r[13]?'pending':r[clinic?10:9][0]?'linked':'unknown'))).map(r=>{
   const access=r[clinic?7:6]?.[limit.selectedIndex],share=access==null?null:100-access;
   const counts=data.priority[r[0]][clinic?1:0];
   return {r,share,mapped:counts?.[0],count:counts?.[limit.selectedIndex+1]??null}
  });
  const valid=pool.filter(x=>x.count!=null),excluded=pool.length-valid.length;
  const key=x=>order.value==='growth'?x.r[4]??-Infinity:order.value==='population'?x.r[3]:order.value==='share'?x.share:x.count;
  const list=order.value==='review'?pool.filter(x=>x.count==null):valid.sort((a,b)=>key(b)-key(a)||b.count-a.count||a.r[0].localeCompare(b.r[0]));
  const total=valid.reduce((s,x)=>s+x.count,0);
  notice.textContent=(clinic?t('Faqat xaritadagi birlamchi tibbiyot muassasalari, 4 km/soat. Faoliyati va ma’lumot to‘liqligi tasdiqlanmagan.','Только нанесённые амбулатории, 4 км/ч. Работа и полнота данных не подтверждены.','Mapped outpatient points at 4 km/h. Operation and completeness are unverified.'):t('7–13 yoshdagi bolalar uchun maktabgacha piyoda yo‘l bahosi.','Оценка пути до школы для детей 7–13 лет.','Estimated school walks for children aged 7–13.'))+' '+t('Faraziy qamrov natija kafolati emas.','Сценарий охвата не гарантирует результата.','Assumed reach is a scenario, not a predicted impact.');
  if(clinic){
   const coverage=integer([...facts.values()].filter(f=>f.count!=null).length)+' / '+integer(rows.length);
   notice.textContent+=' '+t('Respublika bo‘yicha baholangan mahallalar','Охват по стране','National coverage')+' · '+coverage
  }
  summary.replaceChildren(stat(t('Baholangan','Оценено','Assessed'),integer(valid.length)+' / '+integer(pool.length)),stat(t('Baholanmagan','Без оценки','Unassessed'),integer(excluded)),stat(gap,valid.length?'≈ '+integer(total):'—'),stat(t('Faraziy qamrov','Сценарий охвата','Scenario reach')+' · '+scenario.value+'%',valid.length?'≈ '+integer(Math.round(total*factor)):'—'));
  if(order.value==='review')summary.replaceChildren(stat(t('Baholanmagan','Без оценки','Unassessed'),integer(excluded)+' / '+integer(pool.length)));
  if(funding.value==='unknown')notice.textContent+=' '+t('Mos loyiha topilmasa ham boshqa mablag‘ bo‘lishi mumkin.','Отсутствие привязки не означает отсутствие финансирования.','Missing links do not establish a lack of funding.');
  if(grouped){
   panel.replaceChildren();meta.replaceChildren();
   const regional=level.value==='regions',groups=new Map();
   for(const {r,count,mapped} of pool){
    const code=regional?district(r)[1]:r[2];
    if(!groups.has(code))groups.set(code,{code,total:0,n:0,gap:0,base:0,verified:0,years:{}});
    const g=groups.get(code);
    g.total++;
    if(count==null)continue;
    g.n++;g.gap+=count;g.base+=mapped;
    if(!r[13])continue;
    g.verified++;
    for(const [k,v] of Object.entries(data.priority[r[0]][2])){
     if(k[0]!== (clinic?'c':'s'))continue;
     const a=g.years[k.slice(1)]??=[0,0,0];
     v.forEach((x,i)=>a[i]+=x)
    }
   }
   const score=g=>!g.n?-1:order.value==='share'?g.gap/g.base:g.gap;
   const sorted=[...groups.values()].sort((a,b)=>score(b)-score(a)||b.n-a.n);
   const sector=t('Sohaga ajratilgan','По сектору','Sector approvals');
   panel.append(h('p',null,t('Faqat baholangan mahallalar. Foiz yo‘li hisoblanganlar orasida. Qamrov turlicha bo‘lsa, jami sonlarni ehtiyotkorlik bilan solishtiring. Ajratmalar yonida summasi ma’lum loyihalar / jami loyihalar ko‘rsatilgan.',
    'Только оценённые махалли. Доля среди жителей с маршрутом. При разном охвате сравнивайте суммы осторожно. В скобках проекты с известной суммой / все проекты.',
    'Counts and approvals cover assessed mahallas only. Percentages use people with calculated routes. Uneven coverage limits comparisons. Parentheses show projects with known amounts / linked projects.')));
   const size=15;
   const step=(n,label)=>h('button',{class:'om-btn',disabled:n<0||n*size>=sorted.length,onclick:()=>{page=n;draw();meta.scrollIntoView()}},label);
   meta.replaceChildren(step(page-1,'←'),' '+(sorted.length?page+1:0)+' / '+Math.ceil(sorted.length/size)+' ',step(page+1,'→'));
   results.replaceChildren(...sorted.slice(page*size,page*size+size).map(g=>{
    const next=new URLSearchParams(params);
    next.delete('m');next.set('level',regional?'districts':'mahallas');
    next.set('region',regional?g.code:D[g.code][1]);
    if(!regional)next.set('district',g.code);
    const title=regional?R[g.code]:D[g.code][0]+' · '+R[D[g.code][1]];
    const years=Object.keys(g.years).sort().reverse(),sum=[0,0,0];
    years.forEach(y=>g.years[y].forEach((x,i)=>sum[i]+=x));
    if(!sum[1])sum[2]=null;
    return h('article',{class:'inv-row'},h('h3',null,h('a',{href:'?'+next},title+' →')),
     !regional&&h('a',{href:'?'+new URLSearchParams({view:'district',lang,district:g.code,service:service.value,limit:limit.value})},boardTitle),
     h('div',{class:'inv-grid'},
      stat(t('Baholangan mahallalar','Оценено махаллей','Mahallas assessed'),g.n+' / '+g.total),
      stat(gap,g.n?'≈ '+integer(g.gap)+' · '+pct(100*g.gap/g.base):'—'),
      stat(t('Yo‘li hisoblangan','С маршрутом','With routes'),g.n?'≈ '+integer(g.base):'—'),
      stat(t('Faraziy qamrov','Сценарий охвата','Scenario reach')+' · '+scenario.value+'%',g.n?'≈ '+integer(Math.round(g.gap*factor)):'—')),
     g.n>0&&h('small',null,t('Budjetga bog‘langan mahallalar','Сопоставлено с бюджетом','Verified budget matches')+' · '+g.verified+' / '+g.n),
     g.n>0&&h('details',null,h('summary',null,sector+' · '+budget.first+'–'+budget.last+' · '+(g.verified?award(sum):pending)),
      years.map(y=>{const [n,k,v]=g.years[y];return h('p',null,y+' · '+award([n,k,k?v:null]))})))
   }));
   if(!sorted.length)results.append(t('Natija yo‘q','Нет результатов','No results'));
   return
  }
  function evidence(r){
   const [id,,code,,change]=r,f=facts.get(id);
   const body=h('div'),p=x=>h('p',null,x);
   const details=h('details',{class:'inv-evidence'},h('summary',null,t('Joyida nimani tekshirish kerak? Yaqin mahallalar bilan solishtirish','Что проверить на месте? Сравнить с соседями','Field checks and nearby comparisons')),body);
   if(f.count>0)body.append(p(clinic?t('Avval poliklinika va tibbiyot punktlarining manzillari va ish vaqtini aniqlang. Qatnov qiyin bo‘lgan joylarda sayyor qabul imkoniyatini o‘rganing.','Уточните адреса и часы приёма. Рассмотрите выездной приём.','Verify clinic locations and hours, then assess mobile visits for hard-to-reach areas.'):
    t('Maktabga qatnov yo‘llari, smenalar va bo‘sh o‘rinlarni tekshiring.','Проверьте маршруты, смены и свободные места в школах.','Check school routes, shifts and available places.')));
   if(f.above)body.append(p(t('Ajratma yo‘lni qisqartirishga mo‘ljallanganmi? Ishlar tugagan sanani qatnov bahosi bilan solishtiring.','Была ли цель сократить путь? Сверьте дату завершения с датой оценки.','Was the project meant to shorten journeys? Check completion against the assessment date.')));
   if(f.check||f.low||f.below)body.append(p(t('Taklif kiritishdan oldin boshqa dasturlar hisobidan ajratilgan mablag‘larni ham tekshiring.','До подачи заявки проверьте другие источники средств.','Check other funding programmes before proposing a project.')));
   const file=code.replaceAll('+','_')+'.json';
   const unavailable=t('Ma’lumot yetarli emas','Недостаточно данных','Insufficient data');
   async function environment(){
    const d=await load('/ochiq-mahalla/assets/atlas/living/'+file),row=d.rows.find(x=>x[0]===id);
    if(!row||row[5])return;
    const v=row[3],out=d.review[id]?.outlook;
    if(out?.[0]?.[2]!=null&&out[2]?.[2]>out[0][2]&&change>0)
     body.append(p(t('Maktabdan 1 km dan uzoqda yashaydigan bolalar soni oshishi mumkin. Qo‘shimcha sinfxonalarga ehtiyojni baholang.','Число детей дальше 1 км от школы может вырасти. Оцените потребность в классах.','More children may live beyond a 1 km school walk. Assess classroom needs.')+' 2026 → 2035 · '+integer(out[0][2])+' → '+integer(out[2][2])));
    if(v[3]<0&&v[7]>0)body.append(p(t('Yozgi o‘simlik qoplami kamaygan. Issiq kunlar ko‘payishi kutilmoqda. Bekatlar va maktab yo‘llarida soya yetarliligini tekshiring.','Летом растительности стало меньше. Ожидается больше жарких дней. Проверьте тень у остановок и на пути в школу.','Summer vegetation declined and more hot days are projected. Check shade at stops and on school routes.')+' 2019–20 → 2024–26 · '+num(v[3],1)+' '+t('foiz bandi','п. п.','pp')+' · ≥35°C · 2031–40 / 1991–2020 · +'+num(v[7],1)+' '+t('kun/yil','дн./год','days/year')));
    if(v[5]>0&&change>0)body.append(p(t('Aholi soni va binolar egallagan maydon bahosi oshgan. Suv va elektr tarmoqlarining quvvatini tekshiring.','Население и расчётная площадь застройки выросли. Проверьте мощности водо- и электроснабжения.','Population and estimated building footprint grew. Check water and power capacity.')+' GHSL 2020–25 · +'+pct(v[5])));
   }
   async function staffing(){
    const {areas,rates}=await load('/ochiq-mahalla/assets/workforce.json');
    for(const key of code.split('+')){
     const a=areas[key],ref=rates[key.slice(0,4)]?.[a?.year];
     if(a?.doctors==null||!a.population||!ref)continue;
     const rate=a.doctors*10000/a.population;
     body.append(p(a.name+' · '+a.year+' · '+t('Har 10 ming aholiga shifokorlar soni','Врачей на 10 тыс.','Doctors per 10,000')+' ≈ '+num(rate,1)+' · '+t('Hudud','Регион','Region')+' '+num(ref,1)+(rate<ref?' — '+t('Ish yuklamasi va bo‘sh ish o‘rinlarini tekshiring. Bu raqam mahallada shifokor yetishmasligini tasdiqlamaydi.','Проверьте нагрузку и вакансии. Дефицит в махалле не установлен.','Check workloads and vacancies. This cannot establish a mahalla shortage.') :'')))
    }
   }
   async function nearby(){
    const {features}=await load('/ochiq-mahalla/assets/boundaries/lo/'+file);
    const points=new Map();
    for(const {properties,geometry} of features){
     if(!geometry)continue;
     let w=180,e=-180,s=90,n=-90;
     for(const [x,y] of geometry.coordinates.flat(geometry.type==='Polygon'?1:2)){
      w=Math.min(x,w);e=Math.max(x,e);s=Math.min(s,y);n=Math.max(n,y)
     }
     if(e>=w)points.set(String(properties.id),[(w+e)/2,(s+n)/2])
    }
    if(!points.has(id))return;
    const [x,y]=points.get(id),dist=k=>{const [a,b]=points.get(k);return Math.hypot((x-a)*Math.cos(y*Math.PI/180),y-b)};
    const peers=rows.filter(a=>a[2]===code&&!a[12]&&a!==r&&points.has(a[0])).sort((a,b)=>dist(a[0])-dist(b[0])).slice(0,3);
    body.append(h('b',null,t('Tumandagi yaqin mahallalar · chegaralarni qamragan to‘rtburchak markazlari bo‘yicha','Ближайшие в районе по центрам габаритных прямоугольников','Nearby in district by boundary box centres')),h('small',null,gap+' · '+per+' · '+sectorPer));
    if(!peers.length)body.append(unavailable);
    for(const [k,name] of [r,...peers]){
     const a=facts.get(k),q=new URLSearchParams(params);
     q.set('m',k);q.set('district',code);for(const key of ['screen','funding','q','order'])q.delete(key);
     body.append(h('p',null,k===id?h('b',null,name):h('a',{href:'?'+q},name),' · '+integer(a.count)+' · '+money(a.rate)+' · '+money(a.sector)))
    }
   }
   details.addEventListener('toggle',()=>{
    if(!details.open||details.dataset.loaded)return;
    details.dataset.loaded='1';
    for(const run of [environment,staffing,nearby])run().catch(()=>body.append(p(unavailable)))
   });
   body.append(h('a',{href:'?report=1&lang='+lang+'&m='+id+'&service='+service.value+'&km='+(clinic?1:limit.value)},t('Investitsiya taklifi va manbalar','Источники и отчёт','Proposal and sources')));
   return details
  }
  function card({r,share,count},pin=false){
   const [id,name,,pop,change]=r,[heat,flood]=r[11];
   const f=facts.get(id);
   const line=(l,v)=>h('div',null,l,h('b',null,v));
   return h('article',{class:'inv-row'},h('h3',null,pin?t('Tanlangan · ','Выбрано · ','Selected · '):'',h('a',{href:'/ochiq-mahalla/mahalla/'+id+'?lang='+lang},name)),h('small',null,place(r)),
    h('a',{href:'/joy?lang='+lang+'&m='+id+'&service='+(clinic?'clinic':'school')+'&auto=1&km='+(clinic?1:limit.value)},t('Xaritada joylarni solishtirish →','Сравнить места на карте →','Compare sites on map →')),
    count==null?h('p',null,r[12]===1?t('Chegaralar kesishadi','Пересечение границ','Boundary overlap'):r[12]===2?t('Birlashgan mahalla','Объединённая махалля','Merger predecessor'):t('Baholash uchun ma’lumot yetarli emas','Недостаточно данных','Insufficient data for this service')):
    h('div',{class:'inv-grid'},line(gap,'≈ '+integer(count)+' · '+pct(share)),line(t('Faraziy qamrov','Сценарий охвата','Scenario reach'),'≈ '+integer(Math.round(count*factor))),line(t('Aholi','Население','Population')+' '+data.year,integer(pop)),line((data.year-5)+'–'+data.year+' · '+growth,pct(change))),
    count==null?null:h('meter',{min:0,max:100,value:share,'aria-label':gap}),
    h('p',null,t('Sohaga ajratilgan','По сектору','Sector awards'),' · ',r[13]?award(r[clinic?10:9]):pending),
    h('small',null,t('Barcha sohalar','Все отрасли','All sectors'),' · ',r[13]?award(r[8]):pending,' · ',t('summa ma’lum / jami loyihalar','с известной суммой / всего','known amounts / projects')),
    !r[12]&&h('section',{class:'inv-local'},
     h('strong',null,filters.filter(([k])=>f[k]).map(a=>a[1]).join(' · ')),
     h('div',{class:'inv-grid'},line(gap+' · '+typical,f.mid==null?'—':num(f.mid,1)),line(per,money(f.rate)),line(per+' · '+typical,money(f.funded)),line(sectorPer,money(f.sector)),line(sectorPer+' · '+typical+' (n='+f.sectorN+')',money(f.sectorMid))),
     h('small',null,'Open Budget · '+budget.first+'–'+budget.last+' · '+t('Chiziq hisoblash uchun ma’lumot yetarli emasligini bildiradi.','Прочерк означает недостаток данных.','A dash means insufficient data.')),
     evidence(r)),
    h('details',null,h('summary',null,t('Iqlimni tekshirish','Проверка климата','Climate checks')),
      h('p',null,t('2025-yilda ≥35°C kunlar','Дней ≥35°C в 2025 г.','Days ≥35°C in 2025'),' · ',integer(heat)),
      h('p',null,t('Ikki suv toshqini modeli kesishgan hududdagi aholi','Население в зоне совпадения двух моделей затопления','Population in overlapping flood models'),' · ',integer(flood)),
      h('a',{href:'/muhit?m='+id+'&lang='+lang},t('Yashash muhiti va tuman medianasi','Среда и медиана района','Environment and district medians'))));
  }
  const selected=pool.find(x=>x.r===focus&&(order.value!=='review'||x.count==null));
  panel.replaceChildren(...(selected?[card(selected,true)]:[]));
  const items=list.filter(x=>x!==selected),size=15;
  const step=(n,label)=>h('button',{class:'om-btn',disabled:n<0||n*size>=items.length,onclick:()=>{page=n;draw();meta.scrollIntoView()}},label);
  meta.replaceChildren(step(page-1,'← '+t('Oldingi','Назад','Previous')),' '+(items.length?page+1:0)+' / '+Math.ceil(items.length/size)+' ',step(page+1,t('Keyingi','Далее','Next')+' →'));
  results.replaceChildren(...items.slice(page*size,(page+1)*size).map(x=>card(x)));
  if(!list.length)results.append(h('p',null,t('Natija yo‘q. Hududni yoki saralash usulini o‘zgartiring.','Нет результатов. Измените территорию или сортировку.','No results. Change the area or sorting option.')))
 }
 const reset=()=>{page=0;draw()};
 region.onchange=()=>{districts();reset()};service.onchange=()=>{limits();reset()};level.onchange=()=>{
  if(level.value==='regions'){region.value='';districts()}
  else if(level.value==='districts'){if(dist.value)region.value=D[dist.value][1];districts()}
  reset()
 };
 screen.onchange=funding.onchange=limit.onchange=order.onchange=dist.onchange=scenario.onchange=query.oninput=reset;draw()
};
