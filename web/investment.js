// Planning scenarios, not a composite score. All monetary figures are linked awards.
window.OMInvestment=async({h,t,num,lang,get,M,Q,norm})=>{
 const [data,budget]=await Promise.all(['investment','awards'].map(k=>get('/assets/atlas/'+k+'.json')));
 const root=document.getElementById('app'),D=M.districts,R=M.regions,rows=data.rows;
 const focus=rows.find(x=>x[0]===Q.get('m')),district=x=>D[x[2]],place=x=>district(x)[0]+' · '+R[district(x)[1]];
 if(Q.get('report')==='1')return (await import('/assets/planning.js')).report({h,t,num,lang,get,M,Q,focus,root,data,budget});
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
 const level=select('level',[['mahallas',t('Mahallalar','Махалли','Mahallas')],['districts',t('Tuman va shaharlar','Районы и города','Districts and cities')],['regions',t('Hududlar','Регионы','Regions')]]);
 const service=select('service',[['school',t('Maktab · 7–13 yosh','Школа · 7–13 лет','School · ages 7–13')],['clinic',t('Ambulatoriya · tajriba','Амбулатории · модель','Outpatient · experimental')]]);
 const limit=select('limit',[]),isClinic=()=>service.value==='clinic';
 function limits(v){
  const values=isClinic()?['15','30','60']:['1','2'];
  limit.replaceChildren(...values.map(k=>option(k,k+' '+(isClinic()?t('daqiqa','мин','min'):'km'))));
  limit.value=values.includes(v)?v:isClinic()?'30':'1'
 }
 limits(Q.get('limit'));
 const growth=t('Aholi o‘sishi','Рост населения','Population growth'),gap=t('Chegaradan uzoqda','За порогом','Beyond threshold');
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
 root.replaceChildren(h('style',null,`
 #inv-controls,.inv-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:14px;margin:16px 0}
 #inv-controls label{display:grid;gap:5px;font-size:14px;align-content:end}
 #inv-controls :is(select,input){min-width:0;width:100%;font:inherit;color:inherit;border:1px solid #aba99e;background:#fffefa;padding:10px;border-radius:4px}
 .inv-summary strong{display:block;font-size:26px;color:#185c53}
 .inv-summary div{padding:12px;border-top:3px solid #24786d;background:#faf9f4}
 .inv-row{margin:12px 0;padding:16px;background:#fffdf8;border:1px solid #dad6c9;border-radius:5px;overflow-wrap:anywhere}
 .inv-row h3{margin:0 0 6px}.inv-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));margin:16px 0}
 .inv-grid b{display:block;font-size:18px}.inv-row summary{cursor:pointer;color:#784035}
 .inv-row meter{display:block;width:100%;height:13px}.inv-row small{display:block;margin:4px 0}
 `),h('h1',null,t('Investitsiya ustuvorliklari','Приоритеты инвестиций','Investment priorities')),
 h('p',{class:'om-lead'},t('Qayerda xizmatga yetib borish qiyin? Joyiga chiqishdan oldin aholi o‘sishi va avvalgi ajratmalarni solishtiring.','Где труднее добраться до услуг? Сопоставьте рост населения и прошлые ассигнования перед выездом.','Where is access difficult? Compare population growth and earlier awards to plan field visits.')),
 h('section',{class:'om-panel',id:'inv-controls'},
 field(t('Taqqoslash','Сравнить','Compare'),level),field(t('Xizmat','Услуга','Service'),service),field(t('Piyoda','Пешком','Walk threshold'),limit),field(t('Hudud','Регион','Region'),region),field(t('Tuman yoki shahar','Район или город','District or city'),dist),field(t('Qidiruv','Поиск','Search'),query),field(t('Sohadagi loyihalar','Проекты отрасли','Sector awards'),funding),field(t('Saralash','Сортировка','Sort by'),order),field(t('Qamrab olish farazi','Гипотеза охвата','Assumed reach'),scenario)),
 notice,summary,method,panel,meta,results);
 const stat=(l,v)=>h('div',null,l,h('strong',null,v));
 const award=([n,k,v])=>n?(v==null?'—':integer(v)+' '+t('so‘m','сум','UZS'))+' ('+k+'/'+n+')':t('Mos loyiha topilmadi','Нет привязанных проектов','No linked project');
 let page=0;
 function draw(){
  const grouped=level.value!=='mahallas';
  for(const o of order.options)o.disabled=grouped&&!['count','share'].includes(o.value);
  if(order.selectedOptions[0]?.disabled)order.value='count';
  const clinic=isClinic(),q=norm(query.value.trim()),factor=Number(scenario.value)/100;
  const params=new URLSearchParams({lang,level:level.value,funding:funding.value,service:service.value,limit:limit.value,order:order.value,reach:scenario.value});
  if(region.value)params.set('region',region.value);if(dist.value)params.set('district',dist.value);if(q)params.set('q',query.value);
  if(focus&&dist.value===focus[2])params.set('m',focus[0]);
  history.replaceState(null,'','?'+params);
  const pool=rows.filter(r=>(funding.value==='all'||funding.value===(!r[13]?'pending':r[clinic?10:9][0]?'linked':'unknown'))&&(!region.value||district(r)[1]===region.value)&&(!dist.value||r[2]===dist.value)&&(!q||norm(r[1]).includes(q))).map(r=>{
   const access=r[clinic?7:6]?.[limit.selectedIndex],share=access==null?null:100-access;
   const counts=data.priority[r[0]][clinic?1:0];
   return {r,share,mapped:counts?.[0],count:counts?.[limit.selectedIndex+1]??null}
  });
  const valid=pool.filter(x=>x.count!=null),excluded=pool.length-valid.length;
  const key=x=>order.value==='growth'?x.r[4]??-Infinity:order.value==='population'?x.r[3]:order.value==='share'?x.share:x.count;
  const list=order.value==='review'?pool.filter(x=>x.count==null):valid.sort((a,b)=>key(b)-key(a)||b.count-a.count||a.r[0].localeCompare(b.r[0]));
  const total=valid.reduce((s,x)=>s+x.count,0);
  notice.textContent=(clinic?t('Faqat xaritadagi ambulatoriya nuqtalari, 4 km/soat. Faoliyati va ma’lumot to‘liqligi tasdiqlanmagan.','Только нанесённые амбулатории, 4 км/ч. Работа и полнота данных не подтверждены.','Mapped outpatient points at 4 km/h. Operation and completeness are unverified.'):t('7–13 yoshdagi bolalar uchun maktabgacha piyoda yo‘l bahosi.','Оценка пути до школы для детей 7–13 лет.','Estimated school walks for children aged 7–13.'))+' '+t('Faraziy qamrov natija kafolati emas.','Сценарий охвата не гарантирует результата.','Assumed reach is a scenario, not a predicted impact.');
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
  function card({r,share,count},pin=false){
   const [id,name,,pop,change]=r,[heat,flood]=r[11];
   const line=(l,v)=>h('div',null,l,h('b',null,v));
   return h('article',{class:'inv-row'},h('h3',null,pin?t('Tanlangan · ','Выбрано · ','Selected · '):'',h('a',{href:'/mahalla/'+id+'?lang='+lang},name)),h('small',null,place(r)),
    h('a',{href:'/joy?lang='+lang+'&m='+id+'&service='+(clinic?'clinic':'school')},t('Xaritada joy tanlash →','Выбрать место на карте →','Test a location →')),
    count==null?h('p',null,r[12]===1?t('Chegaralar kesishadi','Пересечение границ','Boundary overlap'):r[12]===2?t('Birlashgan mahalla','Объединённая махалля','Merger predecessor'):t('Baholash uchun ma’lumot yetarli emas','Недостаточно данных','Insufficient data for this service')):
    h('div',{class:'inv-grid'},line(gap,'≈ '+integer(count)+' · '+pct(share)),line(t('Faraziy qamrov','Сценарий охвата','Scenario reach'),'≈ '+integer(Math.round(count*factor))),line(t('Aholi','Население','Population')+' '+data.year,integer(pop)),line((data.year-5)+'–'+data.year+' · '+growth,pct(change))),
    count==null?null:h('meter',{min:0,max:100,value:share,'aria-label':gap}),
    h('p',null,t('Sohaga ajratilgan','По сектору','Sector awards'),' · ',r[13]?award(r[clinic?10:9]):pending),
    h('small',null,t('Barcha sohalar','Все отрасли','All sectors'),' · ',r[13]?award(r[8]):pending,' · ',t('summa ma’lum / jami loyihalar','с известной суммой / всего','known amounts / projects')),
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
 funding.onchange=limit.onchange=order.onchange=dist.onchange=scenario.onchange=query.oninput=reset;draw()
};
