'use strict';
// Ochiq byudjet (/ochiq-byudjet): a plain national page for ordinary visitors.
// How much was awarded, for what, and where: year → sector → region → district → mahalla (passport).
// Data: /assets/atlas/budget/summary.json and per-district files written by prepare_budget.py.
window.OMOBudget=function({h,t,num,lang,get,M,chrome}){
 const app=document.getElementById('app');chrome();
 document.title=t('Ochiq byudjet','Открытый бюджет','Open Budget')+' · Ochiq Mahalla';
 const CAT={roads:['Ichki yo‘llar','Внутренние дороги','Internal roads'],lighting:['Ko‘cha yoritgichlari','Уличное освещение','Street lighting'],water:['Ichimlik suvi va oqava','Питьевая вода и канализация','Water and sewerage'],electricity:['Elektr ta’minoti','Электроснабжение','Electricity'],gas:['Gaz ta’minoti','Газоснабжение','Gas'],schools:['Maktablar','Школы','Schools'],preschools:['Bog‘chalar','Детские сады','Preschools'],education_other:['Boshqa ta’lim','Другое образование','Other education'],health:['Tibbiyot','Медицина','Health'],sports:['Sport','Спорт','Sports'],playgrounds:['Bolalar maydonchalari','Детские площадки','Playgrounds'],recreation:['Dam olish joylari','Места отдыха','Recreation'],landscaping:['Obodonlashtirish','Благоустройство','Landscaping'],drainage:['Ariq va zovurlar','Арыки и дренаж','Drainage'],community:['Mahalla guzari','Гузар','Community space'],cemeteries:['Qabristonlar','Кладбища','Cemeteries'],other:['Boshqa','Другое','Other']};
 const pick=a=>t(a[0],a[1],a[2]);
 const money=v=>v>=1e12?num(v/1e12,1)+' '+t('trln so‘m','трлн сум','trn UZS'):v>=1e9?num(v/1e9,1)+' '+t('mlrd so‘m','млрд сум','bn UZS'):num(v/1e6,0)+' '+t('mln so‘m','млн сум','mn UZS');
 const bars=(rows,max)=>h('ol',{class:'ob-bars'},rows.map(([label,n,v,href])=>h('li',null,
  href?h('a',{href},label):h('span',null,label),
  h('span',{class:'ob-track'},h('i',{style:'width:'+(100*v/max).toFixed(1)+'%'})),
  h('strong',null,money(v)),h('small',null,num(n,0)+' '+t('loyiha','проект.','projects')))));
 app.replaceChildren(h('p',{class:'om-loading'},'…'));
 get('/ochiq-mahalla/assets/atlas/budget/summary.json').then(S=>{
  const Y=Object.entries(S.years),total=Y.reduce((a,[,v])=>a+v[1],0),count=Y.reduce((a,[,v])=>a+v[0],0);
  const mahallas=Object.values(S.districts).reduce((a,d)=>a+d[4],0);
  const first=Y[0][0],last=Y[Y.length-1][0];
  const regionBox=h('div',{class:'ob-drill'}),districtBox=h('div',{class:'ob-drill'});
  const showDistrict=async code=>{
   const d=S.districts[code];districtBox.replaceChildren(h('p',{class:'om-loading'},'…'));
   const [B,N]=await Promise.all([get('/ochiq-mahalla/assets/atlas/budget/'+code+'.json'),get('/ochiq-mahalla/assets/atlas/names.json')]);
   const name=Object.fromEntries(N.filter(r=>r[2]===code||r[2]===code.split('+')[0]).map(r=>[r[0],r[1]]));
   const rows=Object.entries(B.projects).filter(([,p])=>p.length).map(([id,p])=>[name[id]||id,p.length,p.reduce((a,x)=>a+(x.grant||0),0),'/ochiq-mahalla/mahalla/'+id+'?lang='+lang+'#tab=budget']).sort((a,b)=>b[2]-a[2]);
   districtBox.replaceChildren(h('h3',null,d[0]+' · '+t('mahallalar','махалли','mahallas')),
    rows.length?bars(rows,rows[0][2]):h('p',null,t('Mahallaga bog‘langan loyiha topilmadi.','Проектов, привязанных к махаллям, не найдено.','No projects linked to mahallas.')),
    h('p',{class:'om-meta'},t('Mahalla nomini bosing — uning pasportida loyihalar ro‘yxati ochiladi.','Нажмите на махаллю, чтобы открыть список её проектов.','Click a mahalla to open its project list.')));
   districtBox.scrollIntoView({behavior:'smooth',block:'start'})};
  const showRegion=key=>{
   const rows=Object.entries(S.districts).filter(([,d])=>d[1]===key).map(([c,d])=>[c,d]).sort((a,b)=>b[1][3]-a[1][3]);
   regionBox.replaceChildren(h('h3',null,M.regions[key]+' · '+t('tumanlar va shaharlar','районы и города','districts and cities')),
    h('ol',{class:'ob-bars'},rows.map(([c,d])=>h('li',null,h('button',{type:'button',class:'ob-link',onclick:()=>showDistrict(c)},d[0]),
     h('span',{class:'ob-track'},h('i',{style:'width:'+(100*d[3]/rows[0][1][3]).toFixed(1)+'%'})),h('strong',null,money(d[3])),h('small',null,num(d[2],0)+' '+t('loyiha','проект.','projects'))))));
   districtBox.replaceChildren();regionBox.scrollIntoView({behavior:'smooth',block:'start'})};
  const R=Object.entries(S.regions).sort((a,b)=>b[1][1]-a[1][1]);
  const F=S.fund||{},FY=Object.entries(F.income_by_year||{});
  app.replaceChildren(
   h('section',{class:'ob-hero'},
    h('p',{class:'om-kicker'},t('Ochiq byudjet','Открытый бюджет','Open Budget')),
    h('h1',null,t('Aholi tanlagan loyihalarga qancha mablag‘ ajratildi?','Сколько средств выделено на проекты, выбранные жителями?','How much went to projects that residents chose?')),
    h('p',{class:'om-lead'},t('Tashabbusli budjetda aholi o‘z mahallasi uchun loyiha taklif qiladi va ovoz beradi; g‘olib loyihalarga davlat budjetidan mablag‘ ajratiladi.','В инициативном бюджете жители предлагают проекты для своей махалли и голосуют; победители получают бюджетные средства.','In the participatory budget, residents propose projects for their mahalla and vote; the winners receive public funds.')),
    h('div',{class:'ob-kpis'},
     h('div',null,h('strong',null,money(total)),h('span',null,t(`ajratilgan, ${first}–${last}`,`выделено, ${first}–${last}`,`awarded, ${first}–${last}`))),
     h('div',null,h('strong',null,num(count,0)),h('span',null,t('g‘olib loyiha','проектов-победителей','winning projects'))),
     h('div',null,h('strong',null,num(mahallas,0)),h('span',null,t('mahallada loyiha bor','махаллей с проектами','mahallas with projects'))))),
   h('section',{class:'ob-sec'},h('h2',null,t('Yillar bo‘yicha','По годам','By year')),bars(Y.map(([y,v])=>[y,v[0],v[1]]),Math.max(...Y.map(([,v])=>v[1])))),
   h('section',{class:'ob-sec'},h('h2',null,t('Nimaga ajratilmoqda','На что выделяются средства','What the money is for')),
    bars(Object.entries(S.cats).slice(0,8).map(([k,v])=>[pick(CAT[k]||CAT.other),v[0],v[1]]),Object.values(S.cats)[0][1])),
   h('section',{class:'ob-sec'},h('h2',null,t('Hududingizni tanlang','Выберите свой регион','Choose your region')),
    h('ol',{class:'ob-bars'},R.map(([k,v])=>h('li',null,h('button',{type:'button',class:'ob-link',onclick:()=>showRegion(k)},M.regions[k]||k),
     h('span',{class:'ob-track'},h('i',{style:'width:'+(100*v[1]/R[0][1][1]).toFixed(1)+'%'})),h('strong',null,money(v[1])),h('small',null,num(v[0],0)+' '+t('loyiha','проект.','projects'))))),
    regionBox,districtBox),
   h('section',{class:'ob-sec'},h('h2',null,t('Mahalla budjeti','Бюджет махалли','Mahalla budget')),
    h('p',null,t('Har bir mahallaning o‘z budjeti bor: unga soliq tushumlarining bir qismi kelib tushadi va mahalla ehtiyojlariga sarflanadi.','У каждой махалли есть свой бюджет: в него поступает часть налогов, и он расходуется на нужды махалли.','Each mahalla has its own budget: it receives part of the tax revenue and spends it on local needs.')),
    F.mahallas?h('div',null,
     h('div',{class:'ob-kpis'},h('div',null,h('strong',null,num(F.mahallas,0)),h('span',null,t('mahalla ma’lumoti yig‘ildi','махаллей с данными','mahallas with data'))),
      h('div',null,h('strong',null,money(F.balance)),h('span',null,t('joriy qoldiq, jami','текущий остаток, всего','current balance, total')))),
     FY.length?bars(FY.map(([y,v])=>[y+' · '+t('soliq tushumlari','налоговые поступления','tax income'),0,v]),Math.max(...FY.map(([,v])=>v))):'',
     h('p',{class:'om-meta'},t('Yangilangan: ','Обновлено: ','Updated: ')+F.updated+'. '+t('Har mahallaning ko‘rsatkichi uning pasportida.','Данные каждой махалли — в её паспорте.','Each mahalla’s figures are in its passport.'))):
     h('p',{class:'om-notice'},t('Mahalla budjeti ma’lumotlari Ochiq budjet portalidan yig‘ilmoqda va har hafta yangilanadi.','Данные о бюджетах махаллей собираются с портала «Открытый бюджет» и обновляются еженедельно.','Mahalla budget data is being collected from the Open Budget portal and is refreshed weekly.'))),
   h('p',{class:'om-meta ob-src'},t('Manba: Ochiq budjet portali (openbudget.uz). Summa — tasdiqlangan ajratma, sarflangan mablag‘ emas. ','Источник: портал «Открытый бюджет». Суммы — утверждённые выделения, а не расходы. ','Source: Open Budget portal (openbudget.uz). Amounts are approved awards, not spending. '),
    h('a',{href:'https://openbudget.uz',rel:'noopener'},'openbudget.uz ↗')));
 }).catch(()=>app.replaceChildren(h('p',{class:'om-note'},t('Ma’lumotlarni yuklab bo‘lmadi.','Не удалось загрузить данные.','The data could not be loaded.'))));
};
