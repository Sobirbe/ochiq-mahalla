// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
// Tashabbusli budjet (Open Budget) on the mahalla profile. Loaded by mahalla.js; data from /assets/atlas/budget/
// (prepare_budget.py: official records of winning initiatives, execution chronology and monitoring visits, matched to
// mahallas by research/openbudget/crosswalk.py). Distinct states: district not collected; mahalla not in the Open Budget
// list (merged); match not verified; no winning project; projects. Amounts are as published, in so'm.
(function(){
let COV=null,DATA={},loading=false;
const CATS={roads:['Ichki yo‘llar','Внутренние дороги','Internal roads'],lighting:['Ko‘cha yoritgichlari','Уличное освещение','Street lighting'],water:['Ichimlik suvi va oqava','Питьевая вода и канализация','Drinking water and sewerage'],
 electricity:['Elektr ta’minoti','Электроснабжение','Electricity supply'],gas:['Gaz ta’minoti','Газоснабжение','Gas supply'],schools:['Maktablar','Школы','Schools'],preschools:['Bog‘chalar','Детские сады','Preschools'],
 education_other:['Boshqa ta’lim muassasalari','Другие учебные заведения','Other education'],health:['Tibbiyot muassasalari','Медучреждения','Health facilities'],sports:['Sport inshootlari','Спортивные объекты','Sports facilities'],
 playgrounds:['Bolalar maydonchalari','Детские площадки','Playgrounds'],recreation:['Dam olish maskanlari','Места отдыха','Recreation'],landscaping:['Obodonlashtirish','Благоустройство','Landscaping'],
 drainage:['Ariq va zovurlar','Арыки и дренаж','Drainage and ditches'],community:['Mahalla guzari','Махаллинский гузар','Community spaces'],cemeteries:['Qabristonlar','Кладбища','Cemeteries'],other:['Boshqa','Другое','Other']};
const ST={FINISHED:['Yakunlangan','Завершён','Completed'],BUILDING_PROCESS:['Qurilish jarayonida','Идёт строительство','Under construction'],DESIGNING_PROCESS:['Loyihalash jarayonida','Проектирование','In design'],NOT_STARTED:['Boshlanmagan','Не начат','Not started']};
const MON={NOT_STARTED:['boshlanmagan','не начат','not started'],STARTED:['boshlangan','начат','started'],DOCUMENTING:['hujjatlar rasmiylashtirilmoqda','оформление документов','documents being finalised'],FINISHED:['tugallangan','завершён','finished']};
function load(code,rerender){if(loading)return;loading=true;
 fetch('/ochiq-mahalla/assets/atlas/budget/coverage.json').then(r=>r.json()).then(c=>{COV=c;if(!c.districts[code]||c.districts[code].scope==='held'){rerender();return}
  return fetch('/ochiq-mahalla/assets/atlas/budget/'+code+'.json').then(r=>r.json()).then(d=>{DATA[code]=d;rerender()})}).catch(()=>{COV={error:true};rerender()})}
window.OMBudget={sector:(render,args)=>render(args,COV,DATA,CATS,ST),panel(E){
 const {h,t,pick,num,lang,ID,CODE,D,OY,rerender}=E;
 if(!COV){load(CODE,rerender);return h('section',{class:'om-panel om-bud'},h('p',{class:'om-loading'},'…'))}
 const money=v=>v==null?'—':v>=1e12?num(v/1e12,2)+' '+t('trln so‘m','трлн сум','trn so‘m'):v>=1e9?num(v/1e9,2)+' '+t('mlrd so‘m','млрд сум','bn so‘m'):v>=1e6?num(v/1e6,1)+' '+t('mln so‘m','млн сум','mn so‘m'):num(v,0)+' '+t('so‘m','сум','so‘m');
 const exact=v=>v==null?'—':num(v,0)+' '+t('so‘m','сум','so‘m');
 const head=h('h2',null,t('Tashabbusli budjet — mahallangizga ajratilgan mablag‘lar','Инициативный бюджет — средства, выделенные махалле','Participatory budget — funding for your mahalla'));
 const portal=h('a',{href:'https://new.openbudget.uz/uz/initiative-budget',target:'_blank',rel:'noopener'},t('Rasmiy manbada tekshirish','Проверить в официальном источнике','Verify at the official source'));
 const wrap=(...x)=>h('section',{class:'om-panel om-bud','aria-labelledby':'omBudH'},head,...x);
 head.id='omBudH';
 if(COV.error)return wrap(h('p',{class:'om-note'},t('Ochiq budjet ma’lumotlarini yuklab bo‘lmadi. Keyinroq urinib ko‘ring.','Не удалось загрузить данные «Открытого бюджета». Попробуйте позже.','Open Budget data could not be loaded. Try again later.'),' ',portal));
 const cov=COV.districts[CODE],d=DATA[CODE];
 if(!cov)return wrap(h('p',null,t('Bu tuman Ochiq budjet tumanlari ro‘yxatida topilmadi yoki ma’lumotlari hali yig‘ilmagan.','Этот район не найден в списке районов «Открытого бюджета» или его данные ещё не собраны.','This district was not found in the Open Budget district list, or its data has not been collected yet.')),h('p',null,portal));
 if(cov.scope==='held')return wrap(h('p',null,t('Bu tuman ma’lumotlari yig‘ildi, lekin hali tekshiruvdan o‘tmagan (mahallalar mosligi yoki tuman jami summasi bilan solishtirish). Tekshirilgunicha summalar ko‘rsatilmaydi.','Данные района собраны, но ещё не прошли проверку (соответствие махаллей или сверка с общей суммой района). До проверки суммы не показываются.','Data for this district has been collected but has not passed checking yet (mahalla matches or reconciliation with the district total). Amounts are not shown until it is checked.')),h('p',null,portal));
 if(!d)return wrap(h('p',{class:'om-loading'},'…'));
 const L=d.link[ID]||{m:'none',note:''},period=`${cov.first}–${cov.last} (${cov.seasons.length} ${t('mavsum','сезонов','seasons')})`;
 const src=h('details',{class:'om-source'},h('summary',null,t('Manba va cheklovlar','Источник и ограничения','Source and limitations')),
  h('a',{href:'/sifat?lang='+lang+'&d='+encodeURIComponent(CODE)+'#budget-status'},t('Yig‘ish sanalari va xatolar','Даты сбора и ошибки','Collection dates and errors')),
  h('p',null,COV.publisher+'. '+t(`G‘oliblar ro‘yxati ${cov.retrieved} holatiga, ${period}.`,`Список победителей на ${cov.retrieved}, ${period}.`,`Award list as of ${cov.retrieved}, ${period}.`)),
  cov.over?h('p',null,Object.entries(cov.over).map(([se,pc])=>t(`${se} mavsumida tumandagi g‘olib loyihalar summasi e’lon qilingan tuman limitidan ${num(pc,1)}% ko‘p. Sababi ochiq ma’lumotlarda ko‘rsatilmagan.`,`В сезоне ${se} сумма проектов-победителей района на ${num(pc,1)}% больше опубликованного лимита района. Причина в открытых данных не указана.`,`In season ${se}, the district's winning projects add up to ${num(pc,1)}% more than its published limit. The open data does not say why.`)).join(' ')):null,
  cov.details!=null&&cov.details<cov.winners?h('p',null,t(`Loyiha holati, shartnoma va to‘lovlar bosqichma-bosqich yig‘ilmoqda: hozircha ${cov.details} / ${cov.winners} loyiha.`,`Статусы, договоры и платежи собираются постепенно: пока ${cov.details} из ${cov.winners} проектов.`,`Project status, contracts and payments are being collected step by step: ${cov.details} of ${cov.winners} projects so far.`)):null,
  h('p',null,t('Faqat g‘olib loyihalar ochiq e’lon qilinadi; taqdim etilgan, lekin g‘olib bo‘lmagan tashabbuslar ro‘yxati yo‘q. Mahallaga bog‘lash Ochiq Mahalla tomonidan nom bo‘yicha, tuman ichida bajarilgan.','Публикуются только проекты-победители; списка поданных, но не победивших инициатив нет. Привязку к махалле выполнил Ochiq Mahalla по названию внутри района.','Only winning projects are published; there is no list of initiatives that were submitted but did not win. Ochiq Mahalla matched them to mahallas by name within the district.')),
  h('p',null,t('Ochiq Mahalla mustaqil tahliliy sayt; rasmiy ma’lumot va ovoz berish — Ochiq budjet portalida.','Ochiq Mahalla — независимый аналитический сайт; официальные данные и голосование — на портале «Открытый бюджет».','Ochiq Mahalla is an independent analysis site; official records and voting are on the Open Budget portal.'),' ',portal));
 if(L.m==='none'){
  const merged=(L.note||'').match(/merged in 2025 into (.+)/),n=d.unassigned.length;
  return wrap(h('p',null,t('Mahalla nomi ishonchli moslashtirilmadi. Bu mablag‘ ajratilmaganini anglatmaydi.','Надёжное совпадение не найдено. Это не означает, что средств не было.','No reliable name match. Funding may still exist.')),
   merged?h('p',null,t('2025-yilda qo‘shilgan','Присоединена в 2025 году','Merged in 2025')+' · '+merged[1]):null,
   n?h('p',null,t('Tumanda mahallasi aniqlanayotgan loyihalar','Проекты района без привязки к махалле','District projects awaiting a mahalla match')+' · '+n):null,src);
 }
 if(L.m!=='verified_name'&&L.m!=='manually_verified'&&L.m!=='located'){const n=d.unassigned.filter(p=>p.q===L.title).length;
  return wrap(h('p',null,t(`Ochiq budjetdagi “${L.title}” mahallasi bilan mosligi hali tasdiqlanmagan`,`Соответствие махалле «${L.title}» в «Открытом бюджете» ещё не подтверждено`,`The match with “${L.title}” in Open Budget is not verified yet`)+(n?t(` (${n} ta g‘olib loyiha). Tekshirilgunicha summalar ko‘rsatilmaydi.`,` (${n} проектов-победителей). До проверки суммы не показываются.`,` (${n} winning projects). Amounts are not shown until it is checked.`):'.')),src)}
 const P=(d.projects[ID]||[]).slice().sort((a,b)=>b.y-a.y||b.s-a.s);
 if(!P.length)return wrap(h('p',{class:'om-bud-none'},h('strong',null,period+' · '+t('G‘olib loyiha bilan ishonchli moslik topilmadi.','Надёжная связь с победившим проектом не установлена.','No winning project confidently matched.'))),
  h('p',{class:'om-fine'},t('Bu mablag‘ ajratilmaganini yoki talab yo‘qligini anglatmaydi.','Это не доказывает отсутствие финансирования или потребности.','This does not establish zero funding or lack of need.')),
  h('p',null,h('a',{href:'https://new.openbudget.uz/uz/initiative-budget',target:'_blank',rel:'noopener'},t('Keyingi mavsumda tashabbus berish — Ochiq budjet portali','Подать инициативу в следующем сезоне — портал «Открытый бюджет»','Submit an initiative next season — Open Budget portal'))),src);
 // ---- figures for a mahalla with winning projects
 const sum=f=>P.reduce((a,p)=>a+(p[f]||0),0),grantN=P.filter(p=>p.grant!=null).length,grant=grantN?sum('grant'):null,paidN=P.filter(p=>p.paid!=null).length,paid=sum('paid');
 const by=k=>P.filter(p=>(p.status||'')===k).length,fin=by('FINISHED'),going=by('BUILDING_PROCESS')+by('DESIGNING_PROCESS'),waiting=by('NOT_STARTED'),unk=P.filter(p=>!p.status).length;
 const pop=r=>r&&r[11]?r[11][OY-2015]:null,me=pop(D.mahallas[ID]);
 const per=Object.entries(d.link).filter(([id,l])=>['verified_name','manually_verified','located'].includes(l.m)&&D.mahallas[id]?.[14]===0&&pop(D.mahallas[id])>0&&d.projects[id]?.length&&d.projects[id].every(p=>p.grant!=null)).map(([id])=>d.projects[id].reduce((a,p)=>a+p.grant,0)/pop(D.mahallas[id])).sort((a,b)=>a-b);
 const mid=Math.floor(per.length/2),med=per.length>=5?(per[mid]+per[per.length-1-mid])/2:null,mine=me>0&&grantN===P.length&&D.mahallas[ID][14]===0?grant/me:null;
 const stat=(v,l,s)=>h('div',{class:'om-stat'},h('strong',null,v),h('span',null,l),s?h('small',null,s):null);
 const last=P[0];
 const cats={};P.forEach(p=>{cats[p.cat]=(cats[p.cat]||0)+(p.grant||0)});
 const catRows=Object.entries(cats).sort((a,b)=>b[1]-a[1]);
 let fc='',fs='',fy='';
 const list=h('div');
 const draw=()=>{const rows=P.filter(p=>(!fy||fy===p.y+'-'+p.s)&&(!fc||p.cat===fc)&&(!fs||(fs==='unknown'?!p.status:p.status===fs)));
  const known=rows.filter(r=>r.grant!=null);
  list.replaceChildren(h('p',{class:'om-fine'},t(`${rows.length} ta loyiha`,`${rows.length} проектов`,`${rows.length} projects`),known.length?' · '+t('Ajratma','Выделено','Awards')+' ('+known.length+'/'+rows.length+') '+exact(known.reduce((v,r)=>v+r.grant,0)):''),...rows.map(p=>h('details',{class:'om-bud-p'},
   h('summary',null,h('span',{class:'om-bud-y'},p.y+'-'+p.s),h('span',null,pick(CATS[p.cat]||CATS.other)),h('strong',null,money(p.grant)),h('em',null,p.status?pick(ST[p.status]||[p.status,p.status,p.status]):p.det===false?t('holati hali yig‘ilmagan','статус ещё не собран','status not collected yet'):t('holati e’lon qilinmagan','статус не опубликован','status not published'))),
   h('dl',null,
    h('dt',null,t('Tashabbus matni (asl)','Текст инициативы (оригинал)','Initiative text (original)')),h('dd',{lang:'uz'},p.text||'—'),
    h('dt',null,t('Rasmiy toifa','Официальная категория','Official category')),h('dd',null,p.cat_o),
    h('dt',null,t('So‘ralgan / ajratilgan','Запрошено / выделено','Requested / granted')),h('dd',null,exact(p.req)+' / '+exact(p.grant)),
    h('dt',null,t('Shartnoma','Договор','Contract')),h('dd',null,p.contract!=null?exact(p.contract):t('Ma’lumot yo‘q','Нет данных','Unavailable')),
    h('dt',null,t('G‘aznachilik orqali to‘langan','Оплачено через казначейство','Paid through the treasury')),h('dd',null,p.paid!=null?exact(p.paid)+(p.last_pay?' ('+t('oxirgi to‘lov ','последний платёж ','last payment ')+p.last_pay.slice(0,10)+')':''):p.payment_review?t('Tekshiruvda','На проверке','Under review'):t('Ma’lumot yo‘q','Нет данных','Unavailable')),
    p.in_use?[h('dt',null,t('Foydalanishga topshirilgan','Введён в эксплуатацию','Put into use')),h('dd',null,p.in_use.slice(0,10))]:null,
    h('dt',null,t('Ovozlar','Голоса','Votes')),h('dd',null,p.votes==null?'—':num(p.votes,0),h('small',null,' '+t('(boshqa joydan ham ovoz berilgan bo‘lishi mumkin)','(голоса могли поступать не только от жителей)','(votes may come from outside the mahalla)'))),
    p.deputy?[h('dt',null,t('Moliyalashtirish','Финансирование','Funding')),h('dd',null,t('deputatlar kvotasidan','из квоты депутатов','from the deputies’ quota'))]:null,
    p.mon?[h('dt',null,t('Oxirgi rasmiy monitoring','Последний официальный мониторинг','Last official monitoring')),h('dd',null,p.mon.date+': '+pick(MON[p.mon.status]||[p.mon.status,p.mon.status,p.mon.status])+(p.mon.expected?' · '+t('kutilgan tugash: ','ожидаемое завершение: ','expected completion: ')+p.mon.expected:'')+` (${p.mon.n} ${t('ta tashrif','визитов','visits')})`)]:null,
    h('dt',null,t('Rasmiy ID','Официальный ID','Official ID')),h('dd',null,p.id,' · ',h('a',{href:p.url,target:'_blank',rel:'noopener'},t('Rasmiy manbada tekshirish','Проверить в официальном источнике','Verify at the official source')))))))};
 draw();
 const sel=(label,opts,set)=>h('label',{class:'om-sl-field'},h('span',{class:'om-sl-label'},label),h('select',{onchange:e=>{set(e.target.value);draw()}},opts.map(([v,l])=>h('option',{value:v},l))));
 return wrap(
  h('p',{class:'om-fine'},period+' · '+t('mahalla nomi Ochiq budjetdagi ','название в «Открытом бюджете»: ','name in Open Budget: ')+'“'+L.title+'”'+(L.m==='located'?t(' · loyihalar joylashuvi bo‘yicha bog‘langan',' · сопоставлено по местоположению проектов',' · matched by where its projects are'):'')),
  h('div',{class:'om-stats'},
   stat(money(grant),t('g‘olib loyihalarga ajratilgan','выделено проектам-победителям','granted to winning projects'),t('jami, ','всего, ','total, ')+period+(grantN<P.length?t(` · ${P.length-grantN} ta loyiha summasi e’lon qilinmagan`,` · у ${P.length-grantN} проектов сумма не опубликована`,` · amount not published for ${P.length-grantN} projects`):'')),
   stat(num(P.length,0),t('ta g‘olib loyiha','проектов-победителей','winning projects'),t(`${fin} yakunlangan · ${going} jarayonda · ${waiting} boshlanmagan · ${unk} holati noma’lum`,`${fin} завершено · ${going} в работе · ${waiting} не начато · ${unk} статус неизвестен`,`${fin} completed · ${going} in progress · ${waiting} not started · ${unk} status unknown`)),
   stat(paidN?money(paid):'—',t('g‘aznachilik orqali to‘langan','оплачено через казначейство','paid through the treasury'),t(`${paidN} / ${P.length} loyiha bo‘yicha to‘lovlar mos`,`платежи совпали по ${paidN} из ${P.length}`,`matched payments for ${paidN} of ${P.length} projects`)),
   mine!=null?stat(money(mine),t('bir aholiga (jami davr uchun)','на жителя (за весь период)','per resident (whole period)'),med!=null?t(`tekshirilgan mablag‘ olgan mahallalar medianasi (n=${per.length}) ${money(med)}; aholi ${OY}-yil`,`медиана по проверенным получателям (n=${per.length}) ${money(med)}; население ${OY} г.`,`screened funded mahallas, median (n=${per.length}) ${money(med)}; population ${OY}`):''):null),
  h('p',null,h('a',{href:last.url,target:'_blank',rel:'noopener'},t('So‘nggi loyiha','Последний проект','Latest project')),' · ',h('strong',null,last.y+'-'+last.s+', '+pick(CATS[last.cat]||CATS.other)+', '+money(last.grant)),' — ',last.status?pick(ST[last.status]||[last.status,last.status,last.status]):last.det===false?t('holati hali yig‘ilmagan','статус ещё не собран','status not collected yet'):t('holati e’lon qilinmagan','статус не опубликован','status not published')),
  h('p',{class:'om-fine'},t('Ajratma — tasdiqlangan summa. Faqat ikki qaydda mos kelgan to‘lovlar ko‘rsatiladi. Chiziqcha nol degani emas.','Выделено — утверждённая сумма. Показаны только совпадающие платежи из двух записей. Прочерк не означает ноль.','Awards are approved amounts. Payments appear only when two records agree. A dash does not mean zero.')),
  h('details',{class:'om-bud-more'},h('summary',null,t('Batafsil ko‘rish va tahlil qilish','Подробнее и анализ','Explore and analyse')),
   grant>0&&grantN===P.length?h('div',{class:'om-bud-cats'},h('h3',null,t('Yo‘nalishlar bo‘yicha','По направлениям','By sector')),h('ul',{class:'om-bars om-bars-static'},catRows.map(([k,v])=>h('li',null,h('span',{class:'om-bar-label'},pick(CATS[k]||CATS.other)),h('span',{class:'om-bar-track'},h('span',{class:'om-bar-fill',style:`width:${(100*v/grant).toFixed(1)}%`})),h('span',{class:'om-bar-value'},money(v)+' · '+num(100*v/grant,0)+'%'))))):h('p',{class:'om-fine'},t('Summalar to‘liq bo‘lmagani uchun sohalar ulushi hisoblanmadi.','Доли отраслей не рассчитаны из-за неполных сумм.','Sector shares are unavailable because award amounts are incomplete.')),
   h('div',{class:'om-filters'},sel(t('Mavsum','Сезон','Season'),[['',t('Hammasi','Все','All')],...Array.from(new Set(P.map(p=>p.y+'-'+p.s)),y=>[y,y])],x=>fy=x),sel(t('Yo‘nalish','Направление','Sector'),[['',t('Hammasi','Все','All')],...catRows.map(([k])=>[k,pick(CATS[k]||CATS.other)])],v=>fc=v),
    sel(t('Holati','Статус','Status'),[['',t('Hammasi','Все','All')],...Object.keys(ST).map(k=>[k,pick(ST[k])]),['unknown',t('E’lon qilinmagan','Не опубликован','Not published')]],v=>fs=v)),
   list),
  src);
}};
})();

// A descriptive comparison among funded mahallas, never a project recommendation.
window.OMPeer=function({h,t,num},r){
 if(!r[15])return '';
 const [n,a,b,f,g]=r[15];
 return h('section',{class:'om-panel om-bud'},h('h2',null,t('O‘xshash mahallalar','Сопоставимые махалли','Similar funded mahallas')+' · '+n),
  h('p',null,t('Mahalla va guruh medianasi','Махалля и медиана группы','This mahalla vs peer median')),
  h('p',null,t('1 km piyoda yo‘l ichida maktabga yeta oladigan bolalar','Дети в пределах 1 км пешком от школы','Children within a 1 km walk of school'),' · ',num(a,1)+'% / '+num(b,1)+'%'),
  h('p',null,t('Aholi jon boshiga jami ajratma','Все выделенные средства на жителя','Total awards per resident'),' · ',num(f,0)+' / '+num(g,0)+' UZS'),
  h('small',null,t('Shu tumanda aholi soni va zichligi 0,5–2 baravar, kamida 5 ta boshqa mahalla. Barcha sohalar. Sababiy bog‘liqlikni ko‘rsatmaydi.',
  'Не менее 5 других махаллей района с численностью и плотностью от 0,5 до 2 раз. Все отрасли. Причинная связь не установлена.',
  'At least five other funded mahallas in this district with half to twice the population and density. Awards cover all sectors. This comparison cannot establish impact.')));
};
