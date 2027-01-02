// Each row represents one winner. Compute quartiles within a single year.
export function quartiles(sorted){
 if(sorted.length<5)return null;
 return [.25,.5,.75].map(p=>{
  const pos=(sorted.length-1)*p,i=Math.floor(pos);
  return sorted[i][2]+(sorted[Math.ceil(pos)][2]-sorted[i][2])*(pos-i)
 })
}
export async function mount({box,h,t,num,M,region,dist,plans,field,draw}){
 const get=async path=>{const r=await fetch('/ochiq-mahalla/assets/atlas/'+path+'.json');if(!r.ok)throw Error(path);return r.json()};
 const {groups,reviewed}=await get('benchmarks');
 const labels={
  walk:t('Piyodalar yo‘li','Пешеходные дорожки','Pedestrian routes'),
  repair:t('Maktabni ta’mirlash','Ремонт школ','School repairs'),
  expand:t('Maktabni kengaytirish','Расширение школ','School extensions'),
  water:t('Ichimlik suvi','Питьевая вода','Drinking water'),
  health:t('Tibbiyot binolarini qurish yoki ta’mirlash','Строительство или ремонт медучреждений','Health facility construction or repairs'),
  light:t('Ko‘chalarni yoritish','Уличное освещение','Street lighting'),
  green:t('Ko‘kalamzorlashtirish','Озеленение','Greening')
 };
 const opt=(value,name)=>h('option',{value},name);
 const kind=h('select',{id:'bench-kind'},Object.entries(labels).map(([k,l])=>opt(k,l)));
 const years=[...new Set(Object.values(groups).flat().map(x=>x[1]))].sort((a,b)=>b-a);
 const year=h('select',{id:'bench-year'},years.map(y=>opt(y,y)));
 const scope=h('select',{id:'bench-area'}),body=h('div',{'aria-live':'polite'});
 const money=v=>num(v/1e6,1)+' '+t('mln so‘m','млн сум','million UZS');
 function area(){
  const code=dist.value,key=region.value||M.districts[code]?.[1];
  scope.replaceChildren(opt('national',t('O‘zbekiston','Узбекистан','Uzbekistan')));
  if(key)scope.append(opt('region',M.regions[key]));
  if(code)scope.append(opt('district',M.districts[code][0]));
  scope.selectedIndex=scope.options.length-1;
  update()
 }
 function update(){
  const code=dist.value,key=region.value||M.districts[code]?.[1];
  const rows=groups[kind.value].filter(([c,y])=>y===+year.value&&(scope.value==='national'||(scope.value==='region'?M.districts[c]?.[1]===key:c===code)));
  const valid=rows.filter(x=>x[2]>0).sort((a,b)=>a[2]-b[2]),q=quartiles(valid);
  body.replaceChildren(h('p',null,t('Summasi ma’lum loyihalar','Сумма известна','Known amounts')+' · '+num(valid.length,0)+' / '+num(rows.length,0)));
  if(!q){
   body.append(h('p',null,t('Kamida beshta summa kerak. Boshqa yilni yoki kengroq hududni tanlang.','Нужно минимум пять сумм. Выберите другой год или более широкую территорию.','At least five awards are required. Try another year or wider area.')));
   return
  }
  if(valid.length<10)body.append(h('p',{class:'om-note'},t('Loyihalar kam. Natijani ehtiyotkorlik bilan talqin qiling.','Мало проектов. Интерпретируйте с осторожностью.','Small sample. Interpret with caution.')));
  body.append(h('h3',null,t('Ajratmalar medianasi','Медиана одобренных сумм','Median award')+' · '+money(q[1])),
   h('p',null,t('O‘rtadagi 50%','Средние 50%','Middle 50%')+' · '+money(q[0])+' – '+money(q[2])));
  if(['walk','repair','expand'].includes(kind.value)){
   const rounded=Math.round(q[1]/1e6);
   body.append(h('p',null,t('Medianani yaxlitlab, bitta loyiha narxi sifatida sinab ko‘ring. Qamrov foizini alohida baholang.','Попробуйте округлённую медиану для одного проекта. Охват оцените отдельно.','Try the rounded median for one project. Estimate reach separately.')),
    h('div',{class:'om-actions'},plans.map(p=>h('button',{type:'button',class:'om-btn',disabled:rounded<1,onclick:()=>{
     p.cost.value=rounded;
     p.note.textContent=[labels[kind.value],scope.selectedOptions[0].text,year.value,'Open Budget',money(q[1])].join(' · ');
     draw()
    }},p.name+' ← '+money(rounded*1e6)))))
  }
  const examples=h('details',null,h('summary',null,t('Medianaga yaqin loyihalar','Примеры около медианы','Examples near the median')));
  examples.addEventListener('toggle',()=>{
   if(!examples.open||examples.children.length>1)return;
   const start=Math.floor((valid.length-3)/2);
   for(const [c,,amount,id] of valid.slice(start,start+3)){
    const example=h('p',null,h('b',null,(M.districts[c]?.[0]||c)+' · '+money(amount)));
    examples.append(example);
    get('budget/'+c).then(d=>{
     const p=[...Object.values(d.projects).flat(),...d.unassigned].find(x=>x.id===id);
     if(!p)throw Error(id);
     example.append(h('div',null,p.text));
     if(/^https:\/\/(new\.)?openbudget\.uz\//.test(p.url))example.append(h('a',{href:p.url,target:'_blank',rel:'noopener'},'Open Budget ↗'))
    }).catch(()=>example.append(' · '+id))
   }
  });
  body.append(examples)
 }
 box.replaceChildren(h('div',{class:'sp-fields'},field(t('Loyiha turi','Вид работ','Project type'),kind),field(t('Yil','Год','Year'),year),field(t('Taqqoslash hududi','Территория сравнения','Comparison area'),scope)),
  body,h('small',null,t('Rasmiy toifa va tavsifdagi kalit so‘zlar asosida tanlandi. Bir loyiha bir nechta ishni qamrashi mumkin. Summalar o‘sha yil narxlarida. Haqiqiy xarajatlar, birlik narxi va qatnovga ta’siri noma’lum.','Отбор по категории и словам в описании. Суммы в ценах указанного года относятся ко всему проекту, включая сопутствующие работы. Фактические расходы, удельные цены и эффект неизвестны.','Matched by official category and description keywords. Nominal awards cover entire projects, including bundled work. Actual spending, unit costs and effects on travel remain unknown.'),' ',h('a',{href:'https://new.openbudget.uz/uz/initiative-budget'},'Open Budget'),' · '+t('Ko‘rib chiqilgan loyihalar','Рассмотрено проектов','Projects screened')+' · '+num(reviewed,0)));
 for(const el of [kind,year,scope])el.onchange=update;
 for(const el of [region,dist])el.addEventListener('change',area);
 area()
}
