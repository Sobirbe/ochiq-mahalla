// One equal-cost project per residence area per plan. Never pool alternative plans.
export function allocate(rows,priority,km,budget,cost,share,spread=false){
 if(![km,budget,cost,share].every(Number.isSafeInteger)||![1,2].includes(km)||budget<0||cost<1||share<1||share>100)throw RangeError('Invalid school plan');
 const seen=new Set(),eligible=[];
 let assessed=0;
 for(const r of rows){
  const id=r[0],gap=priority[id]?.[0]?.[km];
  if(seen.has(id)||r[12]||!Number.isSafeInteger(gap)||gap<0)continue;
  seen.add(id);assessed++;
  const reach=Math.round(gap*share/100);
  if(reach)eligible.push({r,gap,reach})
 }
 eligible.sort((a,b)=>b.gap-a.gap||a.r[0].localeCompare(b.r[0]));
 if(spread){
  const used=new Map();
  for(const x of eligible){
   x.round=used.get(x.r[2])||0;used.set(x.r[2],x.round+1)
  }
  // Stable sort retains largest gaps first within each round.
  eligible.sort((a,b)=>a.round-b.round)
 }
 const picks=eligible.slice(0,Math.floor(budget/cost)),spent=picks.length*cost;
 return {assessed,picks,spent,left:budget-spent,reach:picks.reduce((s,x)=>s+x.reach,0),districtCount:new Set(picks.map(x=>x.r[2])).size}
}

export function show({root,h,t,num,lang,M,Q,data,region,dist,districts,field}){
 const title=t('Maktabga qatnovni yaxshilash','Как улучшить доступ к школам','Planning better school access');
 document.title=title+' · Ochiq Mahalla';
 const fmt=x=>num(x,0),unit=t('mln so‘m','млн сум','million UZS');
 const input=(id,v,max,min=1)=>h('input',{id,type:'number',min,max,step:1,required:true,value:Q.get(id)??v});
 const total=input('budget',10000,100000000,0);
 const km=h('select',{id:'km'},[1,2].map(n=>h('option',{value:n},n+' km')));
 km.value=Q.get('km')==='2'?'2':'1';
 const output=h('div',{class:'sp-results'}),status=h('p',{role:'status'});
 const controls=h('div',{class:'sp-fields'},field(t('Jami budjet','Общий бюджет','Total budget')+' · '+unit,total),
  field(t('Maktabgacha piyoda masofa','Пешком до школы','Walking threshold'),km),
  field(t('Hudud','Регион','Region'),region),field(t('Tuman yoki shahar','Район или город','District or city'),dist));
 const plans=['A','B'].map((letter,i)=>{
  const cost=input('cost'+letter,i?2000:1000,100000000),share=input('share'+letter,i?50:25,100);
  const strategy=h('select',{id:'strategy'+letter},h('option',{value:'reach'},t('Ko‘proq bolani qamrab olish','Максимум детей','Reach the most children')),h('option',{value:'spread'},t('Tumanlarga navbat bilan','По очереди между районами','Take turns across districts')));
  strategy.value=Q.get(strategy.id)==='spread'?'spread':'reach';
  const name=t('Reja','План','Plan')+' '+letter;
  const box=h('section',{class:'om-panel'},h('h2',null,name),h('div',{class:'sp-fields'},
   field(t('Bitta loyiha narxi','Цена проекта','Cost per project')+' · '+unit,cost),
   field(t('Uzoqdan qatnaydigan bolalar qamrovi','Охват детей за порогом','Share of children beyond threshold reached')+' (%)',share),
   field(t('Tanlash usuli','Отбор','Selection'),strategy)));
  const note=h('small',{role:'status'});
  cost.addEventListener('input',()=>{note.textContent=''});
  box.append(note);
  return {cost,share,strategy,box,name,note}
 });
 const source=h('a',{class:'om-btn'},t('Qatnov va ajratmalarni tekshirish','Проверить доступ и финансирование','Review access and funding'));
 const box=h('div',null,'…');
 const historyPanel=h('details',{class:'om-panel sp-history'},h('summary',null,t('Open Budget loyihalariga qancha mablag‘ ajratilgan?','Какие суммы одобрены в Open Budget?','Compare historical Open Budget awards')),box);
 historyPanel.addEventListener('toggle',()=>{
  if(historyPanel.open)import('/ochiq-mahalla/assets/benchmarks.js').then(m=>m.mount({box,h,t,num,M,region,dist,plans,field,draw})).catch(()=>{box.textContent=t('Ma’lumot yuklanmadi.','Данные не загружены.','Data unavailable.')})
 },{once:true});
 const form=h('div',null,h('div',{class:'sp-pair'},plans.map(p=>p.box)));
 root.replaceChildren(h('h1',null,title),h('p',{class:'om-lead'},t('Ajratilgan budjet doirasida 7–13 yoshli nechta bolaning maktabga yo‘lini qisqartirish mumkin?','Для скольких детей 7–13 лет можно сократить путь в школу в рамках бюджета?','How many children aged 7–13 could have a shorter walk to school within this budget?')),
  h('p',{class:'om-note'},t('Dastlabki narxlar va qamrov foizlari misol uchun berilgan. Mahalliy smetaga qarab o‘zgartiring. Ikki reja muqobil, natijalarni qo‘shmang.','Цены и охват даны для примера. Введите местные оценки. Планы альтернативные, результаты не суммируются.','Example costs and reach percentages are hypothetical. Replace them with local estimates. These plans are alternatives. Do not add their results.')),
  controls,historyPanel,form,status,output,source,
  h('details',{class:'om-research'},h('summary',null,t('Hisoblash usuli va cheklovlar','Методика и ограничения','Method and limitations')),
   h('p',null,t('Har bir rejada bitta mahallaga ko‘pi bilan bitta loyiha ajratiladi. Loyiha narxi bir xil. Masofadan uzoqda yashovchi bolalar soni qamrov foiziga ko‘paytiriladi va yaxlitlanadi. Avval bunday bolalar eng ko‘p mahallalar tanlanadi. Navbat usulida har bir tumandan bittadan mahalla tanlanib, keyin navbat takrorlanadi.','В каждом плане не более одного проекта одинаковой стоимости на махаллю. Число детей за порогом умножается на долю охвата и округляется. Отбор идёт по убыванию числа детей. При чередовании выбирается одна махалля на район за каждый круг.','Each plan allows one equal-cost project per mahalla. Multiply the estimated children beyond the threshold by the assumed share and round per mahalla. Largest gaps go first. Taking turns selects one mahalla per district per round, largest gaps first within each round.')),
   h('p',null,t('Bolalar soni tuman ma’lumotidan aholi ulushiga qarab hisoblangan. Yo‘li noma’lum bolalar, chegaralari ustma-ust tushgan yoki birlashgan mahallalar chiqarib tashlangan. Yo‘llar, maktab sig‘imi, qo‘shni hududlarga ta’sir va avvalgi loyihalarni joyida tekshiring.','Число детей оценено по доле населения района. Не учтены неизвестные маршруты, пересечения границ и прежние единицы после слияния. Проверьте маршруты, вместимость, влияние на соседей и прошлые проекты.','Children are estimated from district age totals and population shares. Unknown routes, overlapping boundaries and merger predecessors are excluded. Verify routes, school capacity, cross-boundary effects and prior projects locally.'),' · ',data.access_date)));
 function draw(){
  output.replaceChildren();
  const params=new URLSearchParams({lang,view:'plan'});
  for(const el of [total,km,region,dist,...form.querySelectorAll('input,select')]){
   if(!el.validity.valid){
    status.textContent=t('Belgilangan oraliqda butun son kiriting.','Введите целое число в указанном диапазоне.','Enter a whole number in range.')+' '+el.min+'–'+el.max;
    return
   }
   if(el.value)params.set(el.id.replace(/^inv-/,''),el.value)
  }
  history.replaceState(null,'','?'+params);
  source.href='?'+new URLSearchParams({lang,region:region.value,district:dist.value,limit:km.value,service:'school'});
  const rows=data.rows.filter(r=>(!dist.value||dist.value===r[2])&&(!region.value||M.districts[r[2]][1]===region.value));
  const results=plans.map(p=>allocate(rows,data.priority,+km.value,+total.value,+p.cost.value,+p.share.value,p.strategy.value==='spread'));
  status.textContent=t('Baholangan mahallalar','Оценено махаллей','Assessed mahallas')+' · '+fmt(results[0].assessed)+' / '+fmt(rows.length);
  const max=Math.max(1,...results.map(x=>x.reach));
  results.forEach(({picks,spent,left,reach,districtCount,assessed},i)=>{
   const list=h('ol'),more=h('button',{type:'button',class:'om-btn'},t('Yana ko‘rsatish','Показать ещё','Show more'));
   let n=0;
   function append(){
    for(const {r,gap,reach} of picks.slice(n,n+10)){
     const [name,key]=M.districts[r[2]];
     list.append(h('li',null,h('a',{href:'/ochiq-mahalla/mahalla/'+r[0]+'?lang='+lang},r[1]),' · '+name+' · '+M.regions[key],
      h('div',null,t('Uzoqdan qatnaydiganlar','За порогом','Beyond threshold')+' ≈ '+fmt(gap)+' · ',h('b',null,t('Qamrov','Охват','Reach')+' ≈ '+fmt(reach)))));n++
    }
    more.hidden=n>=picks.length
   }
   more.onclick=append;append();
   output.append(h('section',{class:'om-panel'},h('h2',null,plans[i].name+' · '+(assessed?'≈ '+fmt(reach)+' '+t('bola','детей','children'):'—')),
    h('small',null,fmt(+plans[i].cost.value)+' '+unit+' × '+fmt(picks.length)+' · '+plans[i].share.value+'% · '+plans[i].strategy.selectedOptions[0].text),
    assessed>0&&h('meter',{max,value:reach,'aria-label':plans[i].name}),
    h('p',null,t('Loyihalar','Проекты','Projects')+' · '+fmt(picks.length)+' · '+t('Tuman va shaharlar','Районы и города','Districts and cities')+' · '+fmt(districtCount)),
    h('div',null,t('Rejadagi xarajat','Плановые расходы','Planned cost')+' · '+fmt(spent)+' '+unit),
    h('div',null,t('Qoldiq','Остаток','Remaining')+' · '+fmt(left)+' '+unit),
    picks.length?h('p',null,t('Bir bolaga','На ребёнка','Per child')+' ≈ '+fmt(spent*1e6/reach)+' '+t('so‘m','сум','UZS')):
     h('p',null,!assessed?t('Ma’lumot yetarli emas','Недостаточно данных','Insufficient data'):+total.value<+plans[i].cost.value?t('Budjet bitta loyihaga ham yetmaydi.','Бюджета не хватает на один проект.','Budget below one project cost.'):t('Qamrov yaxlitlanganda nolga teng.','Охват после округления равен нулю.','No positive reach after rounding.')),list,more))
  })
 }
 for(const group of [controls,form])group.addEventListener('input',e=>{if(e.target===region)districts();draw()});
 draw()
}
