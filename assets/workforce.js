// Administrative snapshots only. Each component of a combined map area stays separate.
let cache;
export async function show(root,{h,t,num,get,CODE}){
 cache??=get('/ochiq-mahalla/assets/workforce.json').catch(e=>{cache=null;throw e});
 const {areas,sources,rates}=await cache;
 const link=(href,label)=>h('a',{href,target:'_blank',rel:'noopener'},label);
 const title=t('Hududdagi tibbiyot xodimlari','Врачи района или города','Doctors in the district or city');
 const rate=t('Har 10 ming aholiga to‘g‘ri keladigan shifokorlar soni','Врачей на 10 тыс. жителей','Doctors per 10,000 residents');
 const cell=(name,value,detail)=>h('div',{class:'lv-cell'},h('b',null,name),h('strong',null,value),h('small',null,detail));
 const precision=n=>n===1?t('Kishi','Человек','Persons'):t(n+' kishigacha yaxlitlangan','Шаг округления · '+n,'Rounding increment · '+n);
 const count=(n,step)=>(step>1?'≈ ':'')+num(n,0);
 const keys=CODE.split('+'),region=CODE.slice(0,4);
 function area(k){
  const a=areas[k];
  if(!a)return null;
  const date=a.date.endsWith('year-end')?a.year+' '+t('yil oxiri','конец года','year-end'):a.date;
  return h('article',null,h('h3',null,a.name+' · '+date),
   a.doctors==null?h('p',null,t('Mahalliy raqamlar tekshirilmoqda.','Местные данные проверяются.','Local staffing figures withheld for verification.')):
   h('div',{class:'lv-grid'},
    cell(t('Barcha shifokorlar','Все врачи','Doctors · all specialties'),count(a.doctors,a.step),precision(a.step)),
    cell(rate,'≈ '+num(a.doctors*10000/a.population,1),t('Aholi','Население','Residents')+' ≈ '+num(a.population,0)+' · 01.01.'+(a.year+1)),
    cell(t('O‘rta tibbiyot xodimlari','Средний медперсонал','Mid-level medical staff'),count(a.staff,a.staffStep),precision(a.staffStep)+' · '+t('Hamshiralar va boshqa o‘rta tibbiyot xodimlari','Включает и другие профессии помимо медсестёр','Includes nurses and other occupations'))),
   h('p',null,'SIAT · '+a.year+' · '+rate+' · '+t('Hudud','Регион','Region')+' '+num(rates[region][a.year])+' · '+t('O‘zbekiston','Узбекистан','Uzbekistan')+' '+num(rates['1700'][a.year])))
 }
 const [doc,staff]=sources[region];
 root.replaceChildren(h('h2',null,title),
  h('small',null,t('Bu mahalla bo‘yicha alohida hisob emas. Ish yuklamasi va bo‘sh ish o‘rinlari noma’lum.',
   'Данные по району или городу. Нагрузка и число вакансий неизвестны.',
   'District or city totals only. Mahalla staffing, workloads and vacancies are unknown.')),
  ...keys.map(area).filter(Boolean),
  h('details',null,h('summary',null,t('Hisoblash, manbalar va hududiy tarix','Методика, источники и динамика по региону','Calculation, sources and regional history')),
   h('p',null,t('Shifokorlar soni × 10 000 / 1-yanvardagi aholi. Yaxlitlash va boshqa tumanlardan kelgan bemorlar taqqoslashga ta’sir qiladi. Bu kadrlar tanqisligi o‘lchovi emas.',
   'Число врачей × 10 000 / население на 1 января. Округление и пациенты из других районов ограничивают сравнение. Дефицит кадров не измеряется.',
   'Local rate = reported doctors × 10,000 / January population. Rounding and cross-district referrals limit comparisons. Density alone cannot establish a shortage.')),
   h('div',{class:'lv-links'},link(doc,t('Shifokorlar','Врачи','Doctors')),staff!==doc&&link(staff,t('O‘rta tibbiyot xodimlari','Средний персонал','Mid-level staff')),
    link('https://siat.stat.uz/data/246/','SIAT 246'),link('https://siat.stat.uz/data/3193/','SIAT 3193'),
    link('https://gov.uz/oz/ssv/news/view/107069',t('SSV · 01.01.2025','Минздрав · 01.01.2025','Health Ministry · 01.01.2025'))),
   h('table',{style:'width:100%'},h('caption',null,rate+' · SIAT 3193'),
    h('thead',null,h('tr',null,[t('Yil','Год','Year'),t('Hudud','Регион','Region'),t('O‘zbekiston','Узбекистан','Uzbekistan')].map(x=>h('th',null,x)))),
    h('tbody',null,Object.keys(rates[region]).reverse().map(y=>h('tr',null,h('th',{scope:'row'},y),h('td',null,num(rates[region][y])),h('td',null,num(rates['1700'][y]))))))));
 if(location.hash==='#workforce'&&root.isConnected)root.scrollIntoView()
}
