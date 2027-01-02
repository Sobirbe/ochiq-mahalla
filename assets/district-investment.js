import {comparisons} from './site-model.js';

export function dashboard({root,boardTitle,h,t,num,lang,get,M,Q,norm,data,budget,region,dist,districts,service,limit,limits,field}){
 const D=M.districts,fmt=n=>n==null?'—':num(n,0),money=t('so‘m','сум','UZS');
 const div=(cls,...kids)=>h('div',{class:cls},...kids);
 const link=(href,label)=>h('a',{href},label);
 const title=h('h1'),body=div('db-body');
 const styles=h('style',null,`
 #district-board{--ink:#134f49;--line:#d6dfd9;min-width:0;overflow-wrap:anywhere}
 #district-board h1{margin:6px 0 16px}#district-board h2{font-size:1.26rem;margin:0 0 12px}
 #district-board :is(select,input){font:inherit;color:inherit;background:#fffcf6;border:1px solid #adafa8;border-radius:5px;padding:9px;width:100%;min-width:0}
 .db-controls,.db-stats,.db-pair{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,185px),1fr));margin:16px 0}
 .db-controls label{font-size:14px;display:grid;gap:5px;min-width:0}
 .db-card,.db-stat{min-width:0;padding:16px;background:#fffdf8;border:1px solid var(--line);border-radius:8px}
 .db-stat{border-top:3px solid var(--ink);font-size:14px}.db-stat b{display:block;font:600 1.7rem Georgia;color:var(--ink);margin-top:6px}
 .db-pair{grid-template-columns:1.35fr 1fr}.db-map svg{display:block;width:100%;max-height:420px}
 .db-map path{cursor:pointer;stroke:white;stroke-width:1;vector-effect:non-scaling-stroke}
 .db-map path:is(:hover,:focus,[aria-pressed=true]){stroke:#152a33;stroke-width:2.5;outline:none}
 .db-legend,.db-links{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:14px;margin:12px 0}
 .db-legend i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:5px}
 #district-board .db-scroll{overflow:auto;max-height:66vh}#district-board table{width:100%;font-size:14px;border-collapse:collapse;font-variant-numeric:tabular-nums}
 #district-board :is(td,th){padding:10px 7px;border-bottom:1px solid var(--line);text-align:right;overflow-wrap:normal}
 #district-board :is(td,th):first-child{text-align:left}#district-board th{background:#e2eee8;position:sticky;top:0}
 #district-board button{font:inherit;cursor:pointer;color:#8f2441;text-decoration:underline;background:none;border:0;text-align:left;padding:4px}
 #district-board tr[aria-current=true]{background:#f7ead0}
 #district-board small{display:block;font-size:13px;margin:8px 0;line-height:1.5}
 .db-bar{display:grid;grid-template-columns:42px 1fr auto;gap:10px;align-items:center;font-size:13px;padding:4px 0}
 .db-bar i{height:8px;background:#237367;border-radius:2px}
 @media(max-width:760px){.db-pair{grid-template-columns:1fr}.db-stats{grid-template-columns:1fr 1fr}.db-card,.db-stat{padding:10px}}
 `);
 const choose=t('Tuman yoki shaharni tanlang','Выберите район или город','Select a district or city');
 function choices(){dist.options[0].textContent=choose}
 if(dist.value){const code=dist.value;region.value=D[code][1];districts(code)}
 choices();
 root.replaceChildren(h('div',{id:'district-board'},styles,link('?lang='+lang,'← '+t('Barcha hududlar','Все территории','All areas')),title,
  div('db-controls',field(t('Hudud','Регион','Region'),region),field(t('Tuman yoki shahar','Район или город','District or city'),dist),
   field(t('Xizmat','Услуга','Service'),service),field(t('Piyoda qatnov chegarasi','Порог пути пешком','Walk threshold'),limit)),body));
 let current=Q.get('m'),ticket=0;
 function draw(){
  const code=dist.value,clinic=service.value==='clinic',version=++ticket;
  const params=new URLSearchParams({lang,view:'district',service:service.value,limit:limit.value});
  if(region.value)params.set('region',region.value);
  if(code)params.set('district',code);
  const save=()=>history.replaceState(null,'','?'+params);
  title.textContent=code?D[code][0]+' · '+M.regions[D[code][1]]:boardTitle;
  document.title=title.textContent+' · Ochiq Mahalla';
  if(!code){
   save();
   body.replaceChildren(h('p',null,choose),div('db-controls',...Array.from(dist.options).slice(1).map(o=>link('?'+new URLSearchParams({...Object.fromEntries(params),district:o.value}),o.text+' · '+M.regions[D[o.value][1]]))));
   return
  }
  const rows=data.rows.filter(r=>r[2]===code);
  const facts=comparisons({...data,rows},clinic,limit.selectedIndex);
  const label=clinic?t('Tibbiyot muassasasiga piyoda borish vaqti','Время пешком до клиники','Walk to primary care'):t('7–13 yoshli bolalarning maktabgacha piyoda yo‘li','Путь до школы детей 7–13 лет','School walk for ages 7–13');
  const threshold=limit.selectedOptions[0].text;
  const categories=[
   ['#ab3c2e',t('Qatnov uzoq, sohada loyiha topilmadi','Нет связанной победы в отрасли','Above median, no linked sector winner')],
   ['#d88a29',t('Qatnov uzoq, jon boshiga ajratma past','Ниже медианы на жителя','Above median, lower awards per resident')],
   ['#66588b',t('Qatnovni o‘rganish kerak','Проверить маршруты','Review routes')],
   ['#418579',t('Medianadan oshmagan','Не выше медианы','At or below median')],
   ['#bcc4ca',t('Taqqoslash uchun ma’lumot kam','Недостаточно данных','Insufficient comparison data')]
  ];
  const list=rows.map(r=>{
   const f=facts.get(r[0]),verified=!r[12]&&r[13];
   const category=f.count==null||f.mid==null?4:f.check?0:f.low?1:f.high?2:3;
   return {r,f,category,verified,wins:verified?r[clinic?10:9][0]:null}
  }).sort((a,b)=>(b.f.count??-1)-(a.f.count??-1)||a.r[1].localeCompare(b.r[1]));
  const valid=list.filter(x=>x.f.count!=null),priority=list.filter(x=>x.f.check||x.f.low);
  const verified=list.filter(x=>x.verified),ref=list[0]?.f;
  const stat=(l,v)=>div('db-stat',l,h('b',null,v));
  const panel=div('db-card'),map=div('db-map'),table=div('db-scroll'),legend=div('db-legend');
  const basis=t('Belgilangan masofa yoki vaqtdan oshganlar','За порогом','Beyond threshold');
  const rate=t('Jon boshiga · barcha sohalar','На жителя · все отрасли','Per resident · all sectors');
  const sector=t('Sohadagi g‘olib loyihalar','Победы в отрасли','Sector wins');
  const headline=t('Avval qaysi mahallalarni o‘rganish kerak?','Какие махалли проверить в первую очередь?','Where should field visits start?');
  const go=x=>h('button',{type:'button',onclick:()=>select(x,true)},x.r[1]);
  const method=t('Qatnovi uzoq odamlar soni tuman medianasidan yuqori bo‘lgan mahallalar orasidan sohada g‘olib loyiha topilmagan yoki jon boshiga ajratma medianadan past bo‘lganlari tanlandi. Ro‘yxat odamlar soni bo‘yicha tartiblangan.',
   'Среди махаллей выше медианы по числу людей за порогом выбраны те, где нет привязанной победы в отрасли или сумма на жителя ниже медианы. Порядок по числу людей.',
   'Start with above-median counts of people beyond the threshold and either no linked sector winner or below-median awards per resident. Ordered by people affected.');
  const historyBox=div('db-card');
  const years=Array.from({length:budget.last-budget.first+1},(_,i)=>budget.first+i);
  const series=items=>years.map(y=>items.reduce((sum,x)=>{
   const a=data.priority[x.r[0]][2][(clinic?'c':'s')+y];
   if(a)for(let i=0;i<3;i++)sum[i]+=a[i];
   return sum
  },[0,0,0]));
  function bars(items){
   const sums=series(items),max=Math.max(1,...sums.map(v=>v[0]));
   return sums.map(([n,k,value],i)=>div('db-bar',years[i],h('i',{style:'width:'+100*n/max+'%'}),h('span',null,fmt(n)+' · '+(k?fmt(value)+' '+money:'—')+(n>k?' ('+k+'/'+n+')':''))))
  }
  const historyTitle='Open Budget · '+sector+' · '+budget.first+'–'+budget.last;
  historyBox.append(h('h2',null,historyTitle),h('small',null,t('Tasdiqlangan mahallalar','Подтверждённые привязки','Verified matches')+' · '+verified.length+' / '+list.length),
   ...(verified.length?bars(verified):['—']),h('small',null,t('Ustun uzunligi loyihalar sonini bildiradi. Faqat ma’lum summalar jamlandi. Qavsda summasi ma’lum loyihalar soni va jami loyihalar soni berilgan.',
   'Полосы показывают число побед. Суммы только известные, в скобках указано покрытие.',
   'Bars show project counts. Totals include known amounts only. Parentheses show amounts known / awards.')));
  const nodes=new Map(),tr=new Map();
  function select(x,scroll=false){
   const {r,f,category,verified,wins}=x;
   current=r[0];params.set('m',current);save();
   for(const [id,node] of nodes)node.setAttribute('aria-pressed',String(id===current));
   for(const [id,node] of tr)node.setAttribute('aria-current',String(id===current));
   panel.replaceChildren(h('h2',null,link('/ochiq-mahalla/mahalla/'+current+'?lang='+lang,r[1])),
    h('b',{style:'color:#174e45'},categories[category][1]),
    h('p',null,basis+' · '+fmt(f.count)+' / '+t('Tuman medianasi','Медиана района','District median')+' · '+numOrDash(f.mid)),
    h('p',null,rate+' · '+fmt(f.rate)+' '+money+' / '+t('Mediana','Медиана','Median')+' · '+fmt(f.funded)+' '+money),
    h('p',null,sector+' · '+fmt(wins)),
    !verified&&h('small',null,t('Hudud yoki loyiha mosligi aniqlashtirilishi kerak.','Уточните границы или привязку.','Boundary or budget match needs verification.')),
    verified&&wins>0&&h('details',null,h('summary',null,historyTitle),...bars([x])),
    f.count==null?h('p',null,t('Qatnov bo‘yicha xulosa chiqarishdan oldin xarita va yo‘llarni tekshiring.','Проверьте карту и маршруты.','Verify the map and routes before drawing conclusions.')):
    f.count>0&&h('p',null,clinic?t('Shifokorlar ish yuklamasi va qabul vaqtini tekshiring.','Проверьте нагрузку врачей и график приёма.','Check physician workloads and opening hours.'):t('Maktab sig‘imi, smenalar va qatnov xavfsizligini tekshiring.','Проверьте вместимость школы, смены и маршруты.','Check school capacity, shifts and safe routes.')),
    (clinic||limit.value!=='1')&&h('small',null,t('Taklifdagi piyoda qatnov mezoni maktab uchun 1 km, tibbiyot uchun 30 daqiqa. Joylashuv variantlari to‘g‘ri chiziq bo‘yicha baholanadi.','В предложении пороги пешком — 1 км и 30 минут. Зоны размещения по прямой.','Proposals use a 1 km school walk or a 30-minute clinic walk. Site circles use straight-line distance.')),
    div('db-links',link('?'+new URLSearchParams({report:1,m:current,lang,service:service.value,km:clinic?1:limit.value}),t('Investitsiya taklifi','Предложение','Proposal')),
    link('/joy?'+new URLSearchParams({m:current,lang,service:service.value,km:clinic?1:limit.value,auto:1}),t('Joylarni solishtirish','Сравнить места','Compare sites'))));
   if(scroll)panel.scrollIntoView({block:'nearest'})
  }
  function numOrDash(v){return v==null?'—':num(v,1)}
  const search=h('input',{type:'search',placeholder:t('Mahallani toping','Поиск махалли','Find a mahalla')});
  const options=[t('Barcha mahallalar','Все махалли','All mahallas'),t('Birinchi navbatda o‘rganish','Первоочередная проверка','First visits'),t('Qatnov baholanmagan','Без оценки маршрута','Walk unassessed'),t('Kamida ikki g‘olib loyiha','Две и более победы','Two or more sector wins'),t('Budjetga bog‘lanmagan','Привязка не подтверждена','Budget match unverified')];
  const chooseList=labels=>h('select',null,labels.map(x=>h('option',null,x)));
  const filter=chooseList(options),sort=chooseList([basis,rate+' ↑',sector+' ↓',t('Alifbo tartibi','По алфавиту','Alphabetical')]);
  const count=h('small',{'aria-live':'polite'});
  function render(){
   const q=norm(search.value.trim()),key=filter.selectedIndex;
   const items=list.filter(x=>(!q||norm(x.r[1]).includes(q))&&[true,x.f.check||x.f.low,x.f.count==null,x.f.repeat,!x.verified][key]);
   if(sort.selectedIndex)items.sort((a,b)=>[0,(a.f.rate??Infinity)-(b.f.rate??Infinity),(b.wins??-1)-(a.wins??-1),a.r[1].localeCompare(b.r[1])][sort.selectedIndex]);
   tr.clear();count.textContent=items.length+' / '+list.length;
   table.replaceChildren(h('table',null,h('thead',null,h('tr',null,[t('Mahalla','Махалля','Mahalla'),basis,sector,rate+' · '+money,t('Holat','Статус','Status')].map(a=>h('th',{scope:'col'},a)))),
    h('tbody',null,items.map(x=>{
     const line=h('tr',{'aria-current':String(current===x.r[0])},h('td',null,go(x)),h('td',null,fmt(x.f.count)),h('td',null,fmt(x.wins)),h('td',null,fmt(x.f.rate)),h('td',null,categories[x.category][1]));
     tr.set(x.r[0],line);return line
    }))));
  }
  search.oninput=filter.onchange=sort.onchange=render;
  const titleList=t('Mahallalarni solishtirish','Сравнение махаллей','Compare mahallas');
  const first=priority.length?priority:valid;
  const workforce=div('db-card');
  body.replaceChildren(div('db-links',link('/tuman/'+encodeURIComponent(code)+'?lang='+lang,t('Tuman ma’lumotlari','Профиль района','District profile')),
    link('?'+new URLSearchParams({lang,report:1,district:code}),t('Tuman hisoboti','Отчёт по району','District report')),
    link('#db-list',titleList)),
   h('b',null,label+' · '+threshold),
   div('db-stats',stat(t('Qatnovi baholangan mahallalar','Оценено махаллей','Walk assessed'),valid.length+' / '+list.length),
    stat(basis,valid.length?'≈ '+fmt(valid.reduce((n,x)=>n+x.f.count,0)):'—'),
    stat(t('Birinchi navbatda o‘rganish','Проверить в первую очередь','First visits'),ref?.mid!=null&&valid.some(x=>x.verified)?priority.length:'—'),
    stat(t('Tuman medianasi · kishi','Медиана · человек','Median · people'),numOrDash(ref?.mid))),
   clinic&&h('p',{class:'om-note'},t('Qatnov bahosi tajriba tariqasida hisoblangan. Xaritada barcha muassasalar ko‘rsatilmagan. Shifokorlar soni faqat tuman yoki shahar bo‘yicha beriladi.',
   'Оценка экспериментальная, карта неполная. Число врачей только по району или городу.','Experimental estimates with incomplete mapping. Staffing figures are for districts or cities only.')),
   div('db-card',h('h2',null,headline),
    priority.length?h('p',null,method):h('p',null,valid.length?t('Ikkala mezonga mos mahalla aniqlanmadi. Quyida qatnovi uzoq odamlar soni eng ko‘p bo‘lgan mahallalar ko‘rsatilgan.','Совпадений нет. Ниже наибольшие оценки по маршрутам.','No joint matches. Largest available walk counts are shown below.'):t('Qatnov bo‘yicha ma’lumot yetarli emas. Avval muassasalar ro‘yxati va yo‘llarni tekshirish lozim.','Недостаточно данных. Сначала проверьте учреждения и маршруты.','Insufficient route data. Verify facilities and paths first.')),
    div('db-links',first.slice(0,5).map(x=>h('span',null,go(x),' · '+fmt(x.f.count)))),
    priority.length>0&&h('button',{type:'button',onclick:()=>{
     search.value='';filter.selectedIndex=1;sort.selectedIndex=0;render();
     document.getElementById('db-list').scrollIntoView()
    }},t('To‘liq ro‘yxat','Весь список','See all first visits')+' ('+priority.length+') ↓')),
   div('db-pair',div('db-card',h('h2',null,t('Mahallani xaritadan tanlang','Выберите махаллю на карте','Select a mahalla on the map')),map,legend),panel),
   h('small',null,t('Ranglar tuman medianasidan yuqori qatnov sonini ajratib ko‘rsatadi. Har bir mediana uchun kamida uchta kuzatuv kerak. Jon boshiga ajratma barcha sohalar bo‘yicha summasi to‘liq g‘olib loyihalar asosida hisoblangan. Chiziq ma’lumot yetishmasligini bildiradi.',
    'Цвет выделяет значения выше медианы. Минимум три наблюдения. Суммы на жителя по всем отраслям только при полном покрытии побед. Прочерк означает нехватку данных.',
    'Colours distinguish above-median counts. Medians require three observations. Per-resident amounts use all sectors and verified winners with complete amounts. A dash means insufficient data.')),
   historyBox,clinic&&workforce,
   h('p',null,t('Loyiha topilmagani mablag‘ ajratilmaganini anglatmaydi. Ajratma haqiqiy xarajatni ko‘rsatmaydi.','Отсутствие привязки не исключает финансирования. Суммы не подтверждают расходы.','Missing links do not rule out funding. Awards do not establish actual spending.')+' · Open Budget · '+budget.date),
   h('section',{id:'db-list',class:'db-card'},h('h2',null,titleList),div('db-controls',field(t('Qidiruv','Поиск','Search'),search),field(t('Jadval filtri','Фильтр таблицы','Table filter'),filter),field(t('Saralash','Порядок','Order'),sort)),count,table));
  render();
  const initial=list.find(x=>x.r[0]===current)||first[0]||list[0];
  if(initial)select(initial);else save();
  if(clinic)import('./workforce.js').then(m=>m.show(workforce,{h,t,num,get,CODE:code})).catch(()=>workforce.remove());
  categories.forEach(([color,text],i)=>legend.append(h('span',null,h('i',{style:'background:'+color}),text+' · '+list.filter(x=>x.category===i).length)));
  map.textContent=t('Xarita yuklanmoqda…','Загрузка карты…','Loading map…');
  get('/ochiq-mahalla/assets/boundaries/lo/'+code.replaceAll('+','_')+'.json').then(geo=>{
   if(version!==ticket)return;
   paint(map,geo,list,nodes,()=>current,select,categories,fmt,title.textContent)
  }).catch(()=>map.textContent=t('Xarita yuklanmadi. Jadvaldan foydalaning.','Карта недоступна. Используйте таблицу.','Map unavailable. Use the table.'));
 }
 region.onchange=()=>{districts();choices();draw()};
 service.onchange=()=>{limits();draw()};
 dist.onchange=limit.onchange=draw;
 draw()
}

// Project just this district. No tile requests or nationwide geometry download.
function paint(map,geo,list,nodes,current,select,categories,fmt,label){
 const byId=new Map(list.map(x=>[x.r[0],x]));
 const features=geo.features.filter(f=>byId.has(String(f.properties.id))&&f.geometry).map(f=>({
  item:byId.get(String(f.properties.id)),rings:f.geometry.type==='Polygon'?f.geometry.coordinates:f.geometry.coordinates.flat()
 }));
 if(!features.length)throw Error('empty boundaries');
 let w=180,e=-180,s=90,n=-90;
 for(const f of features)for(const ring of f.rings)for(const [x,y] of ring){
  w=Math.min(w,x);e=Math.max(e,x);s=Math.min(s,y);n=Math.max(n,y)
 }
 const cos=Math.cos((n+s)*Math.PI/360),scale=Math.min(680/((e-w)*cos),460/(n-s));
 const point=([x,y])=>(350+(x-(w+e)/2)*cos*scale).toFixed(2)+','+(240-(y-(n+s)/2)*scale).toFixed(2);
 const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
 const image=svg('svg');image.setAttribute('viewBox','0 0 700 480');image.setAttribute('aria-label',label);
 for(const {item,rings} of features){
  const shape=svg('path'),name=svg('title'),id=item.r[0];
  const description=item.r[1]+' · '+fmt(item.f.count)+' · '+categories[item.category][1];
  name.textContent=description;shape.append(name);
  for(const [key,val] of Object.entries({d:rings.map(r=>'M'+r.map(point).join('L')+'Z').join(' '),fill:categories[item.category][0],'fill-rule':'evenodd',tabindex:0,role:'button','aria-label':description,'aria-pressed':String(id===current())}))shape.setAttribute(key,val);
  shape.onclick=()=>select(item,true);
  shape.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();select(item,true)}};
  nodes.set(id,shape);image.append(shape)
 }
 map.replaceChildren(image)
}
