'use strict';
window.OMQuality=async function({h,t,num,lang,get,M,chrome,Q}){
 const q=await get('/ochiq-mahalla/assets/atlas/quality.json'),app=document.getElementById('app');
 const checks=q.checks;
 function budgetStatus(){
  if(!checks)return null;
  const age=Math.floor((Date.now()-Date.parse(checks.awards+'T00:00:00Z'))/86400000);
  return h('section',{class:'om-note',id:'budget-status'},
   h('strong',null,t('E’lon qilingan ma’lumotlar · mamlakat bo‘yicha','Опубликованные данные · по стране','Published snapshot · nationwide')),
   h('p',null,t('G‘oliblar ro‘yxati','Список победителей','Award list')+' · '+checks.awards,
    age>31?' · '+t('31 kundan eski','Старше 31 дня','Over 31 days old'):''),
   h('p',null,t('Loyiha tafsilotlari · oxirgi yozuv','Детали проектов · последняя запись','Latest project detail record')+' · '+checks.details+' · '+num(checks.projects,0)+' / '+num(checks.winners,0)),
   h('p',null,t('Yig‘ish sanasi','Дата сбора','Collection run')+' · '+checks.collected+' · '+t('Xatolar','Ошибки','Errors')+' '+checks.errors+' · '+t('Topilmadi','Не найдено','Not found')+' '+checks.missing),
   h('small',null,t('Tafsilotlar qisman mavjud. Ajratma xarajatni anglatmaydi.','Детали могут быть неполными. Выделенные суммы не означают расходы.','Details may be incomplete. Awards show approvals, not spending.')))
 }
 const title=t('Ma’lumotlar sifati','Качество данных','Data quality');
 chrome();document.title=title+' · Ochiq Mahalla';
 const label=d=>M.regions[M.districts[d][1]]+' · '+M.districts[d][0];
 const codes=Object.keys(q.districts).sort((a,b)=>label(a).localeCompare(label(b)));
 const all=t('O‘zbekiston','Узбекистан','Uzbekistan');
 const sel=h('select',{style:'max-width:100%;padding:10px;font:inherit','aria-label':t('Hudud','Территория','Area')},
   h('option',{value:''},all),codes.map(d=>h('option',{value:d},label(d))));
 if(codes.includes(Q.get('d')))sel.value=Q.get('d');
 const area=h('div',{'aria-live':'polite'});
 const stat=(v,l)=>h('div',{class:'om-stat'},h('strong',null,v),h('span',null,l));
 const panel=(title,...args)=>h('section',{class:'om-panel om-bud'},h('h2',null,title),...args);
 const grid=(...items)=>h('div',{class:'om-stats'},...items);
 function show(){
  const d=sel.value,s=d?q.districts[d]:q.total;
  const pct=(a,n)=>num(a,0)+' / '+num(n,0)+(n?' · '+num(100*a/n,1)+'%':'');
  const money=v=>num(v,0)+' UZS';
  area.replaceChildren(panel(d?label(d):all,
   grid(stat(num(s.n,0),t('Xaritadagi mahallalar','Махалли на карте','Mapped mahallas')),
    stat(pct(s.overlap,s.n),t('Chegarasi ustma-ust','Пересечения границ','Flagged boundaries')),
    stat(pct(s.pop,s.n),t('Aholi bahosi','Оценка населения','Population estimates')+' · '+q.year),
    stat(num(s.late,0),t('2015-yil bazasi nol','Нулевая база 2015 г.','Zero baseline in 2015'))),
   h('p',null,t('Kichik poligonning kamida 5% qismi umumiy bo‘lsa, ikkala mahalla belgilanadi. Belgisiz chegara ham rasman tasdiqlanmagan bo‘lishi mumkin.',
    'Отмечены обе махалли, если пересечение занимает от 5% меньшего полигона. Отсутствие отметки не подтверждает границу.',
    'Both mahallas are flagged when at least 5% of the smaller polygon overlaps. An unflagged boundary may still need verification.')),
   d&&s.flags.length?h('details',null,h('summary',null,t('Chegaralarni ko‘rish','Посмотреть пересечения','Inspect flagged boundaries')),
     h('ul',null,s.flags.map(([i,n,x])=>h('li',null,h('a',{href:'/ochiq-mahalla/mahalla/'+i+'?lang='+lang},n+' · '+i),' · '+x+'%')))):null),
   panel(t('Piyoda yo‘l baholari','Оценки пешей доступности','Walking access estimates'),
    grid(stat(pct(s.school,s.n),t('Maktab','Школа','School')),stat(pct(s.health,s.n),t('Birlamchi tibbiy yordam','Первичная помощь','Primary care'))),
    h('p',null,t('Bu baho mavjud mahallalar ulushi, xizmat bilan qamrov emas.','Показана доля махаллей с оценкой, а не охват услугами.','These percentages measure availability of estimates, not the share of residents served.'))),
   panel(t('Tashabbusli budjet','Инициативный бюджет','Participatory budget'),
    s.live?[
     budgetStatus(),h('p',null,d?s.date:t('E’lon qilingan tumanlar','Опубликованные районы','Published district groups')+' · '+s.live+' / '+codes.length),
     grid(stat(pct(s.matched,s.matched+s.unmatched),t('Mahallaga bog‘langan loyihalar','Связано с махаллей','Projects matched to a mahalla')),
      stat(num(s.unmatched,0),t('Bog‘lanmagan','Без привязки','Unmatched projects')),
      stat(num(s.missing,0),t('Summa noma’lum','Сумма неизвестна','Awards missing amounts')),
      stat(num(s.compared,0),t('Qiyoslash mumkin','Доступно сравнение','Profiles with peer comparisons'))),
     h('p',null,t('Bog‘langan loyihalar','Связанные проекты','Matched awards'),' · ',money(s.assigned)),
     h('p',null,t('Bog‘lanmagan loyihalar','Проекты без привязки','Unmatched awards'),' · ',money(s.pending)),
     h('p',null,t('Faqat ma’lum summalar. To‘lovlar emas.','Только известные суммы. Это не выплаты.','Known award amounts only. Payments are tracked separately.')),
     !d?h('p',null,t('Takroriy satrlar chiqarildi','Исключены повторные записи','Duplicate rows excluded')+' · '+q.duplicates):null
    ]:h('p',null,t('Ma’lumot tekshirilmoqda','Данные проверяются','Data withheld pending review'))));
 }
 sel.onchange=()=>{history.replaceState(null,'','/sifat?lang='+lang+'&d='+encodeURIComponent(sel.value));show()};
 app.replaceChildren(h('h1',null,title),sel,area);show();
};
