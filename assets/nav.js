// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
// One site menu for every page (insight.js, atlas.js, mahalla.js call OMNav.render).
// Shared navigation for area, map, topic and planning pages.
(function(){
const SECTION={
 mahalla:'mahalla',passport:'mahalla',compare:'mahalla',home:'mahalla',
 schools:'mahalla',kids:'mahalla',living:'mahalla',care:'mahalla',healthmap:'mahalla',healthcheck:'mahalla',warning:'mahalla',
 atlas:'map',
 obudget:'budget',investment:'data',
 regions:'data',region:'data',districts:'data',district:'data',simulator:'data',shortlist:'data',project:'data',pilot:'data',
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
// Pages that moved to the district project: links to them are taken out of what remains.
const RETIRED=/^\/(xarita|maktablar|bog‘chalar|bogchalar|tibbiyot|ogohlantirish|taqqoslash|imkoniyatlar|qollanma|loyiham|joy|muhit|ochiq-byudjet|investitsiya|saralash|hamkorlik|hudud|tuman|metodologiya|sifat|yangiliklar|yuklash|malumotlar|citizen|mahalla\/?$)(\/|$|\?|#)/;
function prune(root){for(const a of root.querySelectorAll?root.querySelectorAll('a[href]'):[]){let u;try{u=new URL(a.getAttribute('href'),location.origin)}catch{continue}
 const b=window.OM_BASE||'',path=b&&u.pathname.startsWith(b+'/')?u.pathname.slice(b.length):u.pathname;
 if(u.origin!==location.origin||!RETIRED.test(path))continue;
 const txt=a.textContent.trim();if(/[→↗]$/.test(txt)||!txt||a.classList.contains('om-btn')){const p=a.parentElement;a.remove();if(p&&!p.textContent.replace(/[\s·|,]/g,'')&&!p.querySelector('img,svg,input,select,button'))p.remove()}
 else a.replaceWith(document.createTextNode(a.textContent))}}
let pruning=false;
function pruneLinks(){prune(document.body);if(pruning)return;pruning=true;
 new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1){if(n.matches?.('a[href]')){const w=document.createElement('div');prune(n.parentElement||w)}else prune(n)}}).observe(document.body,{childList:true,subtree:true})}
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
 // Four sections (Dec 2026 restructure): Mahalla, Xarita, Ochiq byudjet, Ma'lumotlar.
 // Topic pages stay reachable under Mahalla until they become tabs of the passport.
 const mahalla=dd('mahalla',t('Mahalla','Махалля','Mahalla'),[
  mid&&item(q('/ochiq-mahalla/mahalla/'+mid),t('Mahalla pasporti','Паспорт махалли','Mahalla profile'),page==='passport'),
  item(q('/ochiq-mahalla/mahalla'),t('Mahallani qidirish','Поиск махалли','Find a mahalla'),page==='mahalla'),
  item(q('/taqqoslash',ids.length?{ids:ids.join(',')}:null),t('Mahallalarni taqqoslash','Сравнение махаллей','Compare mahallas'),page==='compare'),
  el('hr'),
  item(q('/maktablar'),t('Maktablar','Школы','Schools'),page==='schools'),
  item(q('/bogchalar',mid?{m:mid}:null),t('Bog‘chalar','Детские сады','Kindergartens'),page==='kids'),
  item(q('/tibbiyot'),t('Tibbiy xizmatlar','Медицинские услуги','Healthcare'),HEALTH.includes(page))]);
 // Open Budget is one plain page; the investment analysis tools moved under Data → for partners.
 const budget=el('a',{href:q('/ochiq-byudjet'),'aria-current':sec==='budget'?'page':null},t('Ochiq byudjet','Открытый бюджет','Open Budget'));
 const data=dd('data',t('Ma’lumotlar','Данные','Data'),[
  item(q('/yuklash'),t('Yuklab olish','Скачать','Downloads'),page==='data'),
  item(q('/metodologiya'),t('Metodologiya','Методология','Methodology'),page==='method'),
  item(q('/sifat'),t('Ma’lumotlar sifati','Качество данных','Data quality'),page==='quality'),
  item(q('/qollanma'),t('Saytdan foydalanish','Как пользоваться сайтом','How to use the site'),page==='guide'||page==='features'),
  item(q('/yangiliklar'),t('Yangiliklar','Что нового','What’s new'),page==='news'),
  item(q('/ochiq-mahalla/haqida'),t('Loyiha haqida','О проекте','About'),page==='about'),
  el('hr'),
  item(q('/hudud'),t('Hudud va tuman statistikasi','Статистика регионов и районов','Region and district statistics'),['regions','region','districts','district'].includes(page)),
  item(q('/hamkorlik'),t('Hamkorlar uchun','Для партнёров','For partners'),['pilot','project','shortlist','simulator'].includes(page)),
  item(q('/investitsiya'),t('Investitsiya tahlili (hamkorlar uchun)','Анализ инвестиций (для партнёров)','Investment analysis (for partners)'),page==='investment')]);
 const nav=document.getElementById('omNav');if(!nav)return;
 nav.setAttribute('aria-label',t('Asosiy bo‘limlar','Основные разделы','Main sections'));document.documentElement.lang=lang==='kaa'?'kaa-Latn':lang==='uzc'?'uz-Cyrl':lang==='uz'?'uz-Latn':lang;
 // Three pages (Dec 2026): home with the passport behind it, and the about page.
 nav.replaceChildren(
  el('a',{href:q('/ochiq-mahalla/'),'aria-current':['home','passport','mahalla'].includes(page)?'page':null},t('Mahalla','Махалля','Mahalla')),
  el('a',{href:q('/ochiq-mahalla/haqida'),'aria-current':page==='about'?'page':null},t('Loyiha haqida','О проекте','About')));
 document.getElementById('omBottombar')?.remove();
 pruneLinks();
 healthTabs(page,q,t,mid);
 const tag=document.getElementById('omTagline');if(tag)tag.textContent=t('O‘zbekiston mahallalari atlasi','Атлас махаллей Узбекистана','Atlas of Uzbekistan’s mahallas');
 const sk=document.getElementById('omSkip');if(sk)sk.textContent=t('Asosiy qismga o‘tish','Перейти к содержанию','Skip to content');
 const mb=document.getElementById('omMenuBtn');
 if(mb){mb.textContent=t('Menyu','Меню','Menu');mb.setAttribute('aria-label',t('Menyu','Меню','Menu'));if(!mb.dataset.w){mb.dataset.w=1;mb.addEventListener('click',()=>{const top=mb.closest('.om-top'),o=!top.classList.contains('is-open');top.classList.toggle('is-open',o);mb.setAttribute('aria-expanded',o)})}}
 wire();
}
window.OMNav={render};
})();

// One footer for every page (Dec 2026 review): research note, data release, sources, about.
window.OMFooter=function(h,t,lang,version){
 return h('div',{class:'om-foot-compact'},
  h('p',null,t('Bu tadqiqot loyihasi. Mahalla raqamlari tumanlar bo‘yicha rasmiy ma’lumotlardan olingan baho bo‘lib, rasmiy mahalla statistikasi o‘rnini bosmaydi.','Исследовательский проект. Цифры по махаллям — оценки на основе официальных данных районов; они не заменяют официальную статистику махаллей.','Research project. Mahalla figures are estimates derived from official district data; they do not substitute for official mahalla statistics.')),
  h('p',null,h('span',null,t('Ma’lumotlar versiyasi','Выпуск данных','Data release')+' '+String(version||'').split('·').pop().trim()),' · ',
   h('span',null,t('Manbalar: ','Источники: ','Sources: ')+'SIAT, '+t('BMT WPP 2024','WPP 2024 ООН','UN WPP 2024')+', Giga (UNICEF–ITU), OpenStreetMap, '+t('Ochiq budjet portali','портал «Открытый бюджет»','Open Budget portal')+', pdlpad/SOATO'),' · ',
   h('a',{href:'/ochiq-mahalla/haqida?lang='+lang},t('Loyiha haqida va iqtibos','О проекте и цитирование','About and citation'))))};
