// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
// One site menu for every page (insight.js, atlas.js, mahalla.js call OMNav.render).
// Shared navigation for area, map, topic and planning pages.
(function(){
const SECTION={
 mahalla:'mahalla',passport:'mahalla',
 atlas:'map',
 regions:'areas',region:'areas',districts:'areas',district:'areas',
 schools:'topics',kids:'topics',simulator:'planning',living:'topics',investment:'planning',shortlist:'planning',project:'planning',care:'topics',healthmap:'topics',healthcheck:'topics',warning:'topics',compare:'mahalla',
 quality:'data',guide:'data',features:'data',data:'data',method:'data',news:'data',about:'data'};
function el(tag,attrs,...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v===true?'':v)}for(const c of kids.flat())if(c!=null&&c!==false)n.append(c.nodeType?c:String(c));return n}
function trayIds(extra){let ids=[];try{ids=(JSON.parse(localStorage.getItem('om-compare'))||[]).filter(x=>/^\d+$/.test(x))}catch{}if(extra&&!ids.includes(String(extra)))ids=[...ids.slice(-3),String(extra)];return ids}
function closeAll(except){for(const d of document.querySelectorAll('.om-dd[open]'))if(d!==except)d.open=false}
// Retain the existing page-specific language handlers and URL state.
const languageNames={uz:'O‘zbekcha',uzc:'Ўзбекча',ru:'Русский',en:'English',kaa:'Qaraqalpaqsha'};
const languageTags={uz:'uz-Latn',uzc:'uz-Cyrl',kaa:'kaa-Latn'};
const flag=k=>el('span',{class:'om-flag flag-'+k,'aria-hidden':'true'});
function initLanguages(){
 const host=document.querySelector('.om-lang');
 if(!host)return;
 host.setAttribute('translate','no');
 const trigger=el('summary'),list=el('div',{class:'om-language-list'});
 const picker=el('details',{class:'om-language'},trigger,list);
 for(const [key,name] of Object.entries(languageNames)){
  const button=host.querySelector('[data-lang="'+key+'"]');
  button.lang=languageTags[key]||key;
  button.replaceChildren(flag(key),name);
  list.append(button)
 }
 host.replaceChildren(picker);
 const close=()=>{picker.open=false;trigger.focus({preventScroll:true})};
 list.addEventListener('click',e=>{if(e.target.closest('button'))close()});
 document.addEventListener('click',e=>{if(!host.contains(e.target))picker.open=false});
 host.addEventListener('focusout',e=>{if(e.relatedTarget&&!host.contains(e.relatedTarget))picker.open=false});
 host.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&picker.open){e.stopPropagation();e.preventDefault();close();return}
  if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  e.preventDefault();picker.open=true;
  const buttons=[...list.querySelectorAll('button:not([hidden])')],i=buttons.indexOf(e.target),n=buttons.length;
  const index=e.key==='Home'?0:e.key==='End'?n-1:e.key==='ArrowDown'?(i+1)%n:i<=0?n-1:i-1;
  buttons[index].focus()
 });
 return key=>{
  if(trigger.dataset.current===key)return;
  trigger.dataset.current=key;
  trigger.lang=languageTags[key]||key;
  trigger.replaceChildren(flag(key),el('span',null,languageNames[key]));
  for(const b of list.children)b.hidden=b.dataset.lang===key
 }
}
const setLanguage=initLanguages();
if(setLanguage){
 let initial=new URLSearchParams(location.search).get('lang');
 if(!Object.hasOwn(languageNames,initial))try{initial=localStorage.getItem('om-lang')}catch{}
 setLanguage(Object.hasOwn(languageNames,initial)?initial:'uz')
}
// The healthcare page has three tabs (one address, /tibbiyot) and a shortcut to the map's health layer.
const HEALTH=['care','healthmap','healthcheck'];
function healthTabs(page,q,t,mid){
 document.getElementById('omSubnav')?.remove();
 const app=document.getElementById('app');
 if(!HEALTH.includes(page)||!app)return;
 const tab=(href,label,on)=>el('a',{href,'aria-current':on?'page':null},label);
 app.before(el('nav',{class:'om-subnav',id:'omSubnav','aria-label':t('Tibbiy xizmatlar bo‘limlari','Разделы медицинских услуг','Healthcare sections')},
  tab(q('/tibbiyot',mid?{m:mid}:null),t('Qidiruv va qamrov','Поиск и охват','Search and coverage'),page==='care'),
  tab(q('/tibbiyot',{tab:'official'}),t('Xarita va rasmiy son','Карта и официальные данные','Map vs official count'),page==='healthmap'),
  tab(q('/tibbiyot',{tab:'check'}),t('Muassasalarni tekshirish','Проверка учреждений','Facility check'),page==='healthcheck'),
  tab(q('/xarita',{health:'all',...(mid?{m:mid}:{})}),t('Xaritada ko‘rish ↗','На карте ↗','View on the map ↗'),false)))
}
let wired=false;
function wire(){if(wired)return;wired=true;
 document.addEventListener('click',e=>{if(!e.target.closest('.om-dd'))closeAll()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){const tp=document.querySelector('.om-top.is-open');if(tp&&!document.querySelector('.om-dd[open]')){tp.classList.remove('is-open');const b=document.getElementById('omMenuBtn');if(b){b.setAttribute('aria-expanded','false');b.focus()}}const o=document.querySelector('.om-dd[open]');if(o){e.stopPropagation();o.open=false;o.querySelector('summary').focus()}}});
}
// opts: {lang, t(uz,ru,en), page, mahalla (id), district (code)}
function render(opts){
 setLanguage?.(opts.lang);
 const {lang,t,page}=opts,mid=opts.mahalla||null,dcode=opts.district||null,sec=SECTION[page]||'';
 const q=(path,extra)=>path+'?'+new URLSearchParams({lang,...(extra||{})});
 const item=(href,label,active,note)=>el('a',{href,'aria-current':active?'page':null,title:note},label);
 const dd=(key,label,items)=>{
  const trigger=el('summary',null,label),menu=el('div',{class:'om-dd-menu'},items.filter(Boolean));
  const d=el('details',{class:'om-dd'+(sec===key?' is-active':'')},trigger,menu);
  d.addEventListener('toggle',()=>{
   if(!d.open)return;
   closeAll(d);
   const language=document.querySelector('.om-language');
   if(language)language.open=false;
   menu.style.removeProperty('--shift');
   if(matchMedia('(min-width:761px)').matches){
    const rect=menu.getBoundingClientRect();
    menu.style.setProperty('--shift',Math.max(10-rect.left,Math.min(0,innerWidth-rect.right-12))+'px')
   }
  });
  d.addEventListener('focusout',e=>{if(e.relatedTarget&&!d.contains(e.relatedTarget))d.open=false});
  d.addEventListener('keydown',e=>{
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
   e.preventDefault();d.open=true;
   const links=[...menu.querySelectorAll('a')],n=links.length,i=links.indexOf(e.target);
   links[e.key==='Home'?0:e.key==='End'?n-1:e.key==='ArrowDown'?(i+1)%n:i<=0?n-1:i-1].focus()
  });
  return d
 };
 const ids=trayIds(mid);
 const topics=dd('topics',t('Mavzular','Темы','Topics'),[
  item(q('/maktablar'),t('Maktablar','Школы','Schools'),page==='schools',t('Piyoda borish masofasi, 7–13 yosh','Пешая доступность, 7–13 лет','Walking access, ages 7–13')),
  item(q('/bogchalar',mid?{m:mid}:null),t('Bog‘chalar','Детские сады','Kindergartens'),page==='kids',t('Navbat, qamrab olish va ehtiyoj','Очередь, охват и спрос','Waiting lists, coverage, demand')),
  item(q('/tibbiyot'),t('Tibbiy xizmatlar','Медицинские услуги','Healthcare'),HEALTH.includes(page),t('Qidiruv, qamrov, rasmiy son va tekshiruv','Поиск, охват, официальные данные и проверка','Search, coverage, official counts and checks')),
  item(q('/ogohlantirish'),t('Erta ogohlantirish','Раннее предупреждение','Early warning'),page==='warning',t('Ekologik ogohlantirish signallari','Сигналы экологической нагрузки','Environmental pressure signals')),
  el('hr'),
  item(q('/muhit'),t('Yashash muhiti','Среда проживания','Living environment'),page==='living',t('Issiqlik, o‘simliklar va xizmatlar','Жара, растительность и услуги','Heat, vegetation and services')),
 ]);
 const planning=dd('planning',t('Investitsiya','Инвестиции','Investment'),[
  item(q('/investitsiya',{view:'district',...(dcode?{district:dcode}:{}),...(mid?{m:mid}:{})}),t('Tuman investitsiya xaritasi','Инвестиционная карта района','District investment dashboard'),page==='investment'&&location.search.includes('view=district')),
  item(q('/investitsiya',{view:'plan',...(dcode?{district:dcode}:{})}),t('Maktabga qatnov uchun budjet','Бюджет доступности школ','School access budget'),page==='investment'&&location.search.includes('view=plan')),
  item(q('/investitsiya'),t('Investitsiya ustuvorliklari','Приоритеты инвестиций','Investment priorities'),page==='investment'&&!location.search.includes('view=district')&&!location.search.includes('view=plan'),t('Aholi, xizmatlar va ajratmalar','Население, услуги и бюджет','Population, services and awards')),
  item(q('/joy'),t('Yangi obyekt joyi','Выбор места','Compare sites'),page==='simulator',t('Maktab yoki klinika','Школа или клиника','School or clinic')),
  item(q('/loyiham'),t('Loyihamni xaritaga tushirish','Мой проект на карте','Map my project'),page==='project',t('Ro‘yxatingizni yuklang: qamrov va bo‘shliqlar','Загрузите список: охват и пробелы','Upload your sites: coverage and gaps')),
  item(q('/saralash'),t('Dala tekshiruvi uchun mahallalarni saralash','Отбор махаллей для выезда','Shortlist for field visits'),page==='shortlist',t('Maktabga piyoda masofa bo‘yicha nomzodlar','Кандидаты по доступности школ','Candidates by school access')),
 ]);
 const data=dd('data',t('Ma’lumotlar','Данные','Data'),[
  item(q('/sifat'),t('Ma’lumotlar sifati','Качество данных','Data quality'),page==='quality',t('Chegaralar, aholi va budjet','Границы, население и бюджет','Boundaries, population and budget')),
  item(q('/imkoniyatlar'),t('Bu saytda nimalarni ko‘rish mumkin?','Что можно посмотреть на сайте?','What can you see on this site?'),page==='features',t('Imkoniyatlar va barcha ko‘rsatkichlar ro‘yxati','Возможности и список всех показателей','What you can do, and every indicator')),
  item(q('/qollanma'),t('Qo‘llanma: saytdan qanday foydalanish','Руководство: как пользоваться сайтом','Guide: how to use the site'),page==='guide',t('Atamalar va raqamlarni tushunish','Термины и как читать цифры','Terms and how to read the numbers')),
  item(q('/yuklash'),t('Yuklab olish','Скачать','Downloads'),page==='data',t('CSV, Excel, GeoJSON · CC BY 4.0','CSV, Excel, GeoJSON · CC BY 4.0','CSV, Excel, GeoJSON · CC BY 4.0')),
  item(q('/metodologiya'),t('Metodologiya','Методология','Methodology'),page==='method',t('Ko‘rsatkichlar, manbalar, cheklovlar','Показатели, источники, ограничения','Indicators, sources, limitations')),
  item(q('/yangiliklar'),t('Yangiliklar','Что нового','What’s new'),page==='news'),
  item(q('/haqida'),t('Loyiha haqida va iqtibos','О проекте и цитирование','About and citation'),page==='about')]);
 const nav=document.getElementById('omNav');if(!nav)return;
 nav.setAttribute('aria-label',t('Asosiy bo‘limlar','Основные разделы','Main sections'));document.documentElement.lang=lang==='kaa'?'kaa-Latn':lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;
 nav.replaceChildren(
  dd('mahalla',t('Mahalla','Махалля','Mahalla'),[
   mid&&item(q('/mahalla/'+mid),t('Mahalla pasporti','Паспорт махалли','Mahalla profile'),page==='passport'),
   item(q('/mahalla'),t('Mahallani qidirish','Поиск махалли','Find a mahalla'),page==='mahalla'),
  item(q('/taqqoslash',ids.length?{ids:ids.join(',')}:null),t('Mahallalarni taqqoslash','Сравнение махаллей','Compare mahallas'),page==='compare',t('To‘rttagacha mahallani yonma-yon solishtirish','До четырёх махаллей рядом','Up to four side by side'))]),
  // The map is the main tool: one click, no dropdown (layers are chosen on the map itself).
  el('a',{href:q('/xarita',mid?{m:mid}:null),'aria-current':sec==='map'?'page':null},t('Xarita','Карта','Map')),
  dd('areas',t('Hududlar','Регионы','Regions'),[
   dcode&&item(q('/tuman/'+dcode),t('Tuman profili','Профиль района','District profile'),page==='district'),
   item(q('/hudud'),t('Barcha hududlar','Все регионы','All regions'),page==='regions'),
   item(q('/tuman'),t('Tuman va shaharlar','Районы и города','Districts and cities'),page==='districts')]),
  topics,planning,data);
 healthTabs(page,q,t,mid);
 const tag=document.getElementById('omTagline');if(tag)tag.textContent=t('O‘zbekiston mahallalari atlasi','Атлас махаллей Узбекистана','Atlas of Uzbekistan’s mahallas');
 const sk=document.getElementById('omSkip');if(sk)sk.textContent=t('Asosiy qismga o‘tish','Перейти к содержанию','Skip to content');
 const mb=document.getElementById('omMenuBtn');
 if(mb){mb.textContent=t('Menyu','Меню','Menu');mb.setAttribute('aria-label',t('Menyu','Меню','Menu'));if(!mb.dataset.w){mb.dataset.w=1;mb.addEventListener('click',()=>{const top=mb.closest('.om-top'),o=!top.classList.contains('is-open');top.classList.toggle('is-open',o);mb.setAttribute('aria-expanded',o)})}}
 wire();
}
window.OMNav={render};
})();
