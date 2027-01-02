// Empty parts (null/false) are skipped, never printed as the word "null".
if(!Element.prototype.__omRC){const rc=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(...k){return rc.apply(this,k.filter(c=>c!=null&&c!==false))};Element.prototype.__omRC=1}
'use strict';
// Foreign trade (SIAT 2360 exports, 2361 imports; annual, million current US dollars) for district/city and region
// profiles and the mahalla card. Data: /assets/atlas/trade.json (prepare_trade.py). Observation frequency is annual;
// "last checked" is the quarterly source check and never moves the reporting year.
(function(){
let DATA=null,P=null;
const load=()=>P||(P=fetch('/ochiq-mahalla/assets/atlas/trade.json').then(r=>{if(!r.ok)throw Error('trade '+r.status);return r.json()}).then(d=>DATA=d));
const IX={e:0,i:1,t:2,b:3};

function env(o){
 const {h,t,lang}=o,L=lang==='kaa'||lang==='uzc'?'uz':lang;
 const loc=lang==='en'?'en-US':'ru-RU';
 const f1=v=>v==null?'—':(v<0?'−':'')+new Intl.NumberFormat(loc,{minimumFractionDigits:1,maximumFractionDigits:1}).format(Math.abs(v));
 const unitLong=()=>t('mln AQSH dollari','млн долларов США','million US dollars');
 const unit=()=>t('mln $','млн $','US$ mn');
 const dateTxt=s=>s?String(s).slice(0,10):'—';
 const lab=(names)=>names?(L==='ru'?names[1]:L==='en'?names[2]:lang==='uzc'?names[3]:names[0])||names[0]:'';
 return {h,t,lang,f1,unit,unitLong,dateTxt,lab};
}
// availability of one indicator in one year for a territory
function state(D,v,ind,k){const y=String(D.years[k]);const x=v[IX[ind]][k];if(x!=null)return 'ok';return (D.pending[ind==='e'?'exp':'imp']||[]).includes(y)?'pending':'na'}
function years(D,v){const both=[],any=[];D.years.forEach((y,k)=>{if(v[0][k]!=null&&v[1][k]!=null)both.push(k);if(v[0][k]!=null||v[1][k]!=null)any.push(k)});return {both,any}}

function chart(E,D,v,sel){
 const {h,t}=E,W=640,H=230,ml=46,mr=12,mt=12,mb=26,n=D.years.length;
 const vals=[...v[0],...v[1]].filter(x=>x!=null),mx=Math.max(1,...vals);
 const nice=(()=>{const p=Math.pow(10,Math.floor(Math.log10(mx))),c=[1,2,2.5,5,10].map(x=>x*p).find(x=>x*4>=mx);return c})();
 const top=nice*4,X=k=>ml+(W-ml-mr)*k/(n-1||1),Y=x=>mt+(H-mt-mb)*(1-x/top);
 const path=arr=>{let d='',pen=false;arr.forEach((x,k)=>{if(x==null){pen=false;return}d+=(pen?'L':'M')+X(k).toFixed(1)+' '+Y(x).toFixed(1);pen=true});return d};
 const NS='http://www.w3.org/2000/svg',s=(tag,a,...kids)=>{const el=document.createElementNS(NS,tag);for(const k in a)el.setAttribute(k,a[k]);kids.forEach(c=>el.append(c));return el};
 const g=s('svg',{viewBox:`0 0 ${W} ${H}`,class:'om-tr-chart',role:'img','aria-label':t('Eksport va import, yillar bo‘yicha (jadval quyida)','Экспорт и импорт по годам (таблица ниже)','Exports and imports by year (table below)')});
 for(let j=0;j<=4;j++){const y=Y(nice*j);g.append(s('line',{x1:ml,x2:W-mr,y1:y,y2:y,class:'om-tr-grid'}),s('text',{x:ml-6,y:y+4,'text-anchor':'end',class:'om-tr-ax'},E.f1(nice*j).replace(/[.,]0$/,'')))}
 D.years.forEach((y,k)=>{if(k%3===0||k===n-1)g.append(s('text',{x:X(k),y:H-8,'text-anchor':'middle',class:'om-tr-ax'},String(y)))});
 if(sel!=null)g.append(s('line',{x1:X(sel),x2:X(sel),y1:mt,y2:H-mb,class:'om-tr-sel'}));
 g.append(s('path',{d:path(v[0]),class:'om-tr-l om-tr-e'}),s('path',{d:path(v[1]),class:'om-tr-l om-tr-i'}));
 v[0].forEach((x,k)=>{if(x!=null&&(v[0][k-1]==null&&v[0][k+1]==null))g.append(s('circle',{cx:X(k),cy:Y(x),r:3,class:'om-tr-e-dot'}))});
 v[1].forEach((x,k)=>{if(x!=null&&(v[1][k-1]==null&&v[1][k+1]==null))g.append(s('circle',{cx:X(k),cy:Y(x),r:3,class:'om-tr-i-dot'}))});
 return h('figure',{class:'om-tr-fig'},g,h('figcaption',{class:'om-tr-key'},h('span',null,h('i',{class:'om-tr-ke'}),t('Eksport','Экспорт','Exports')),h('span',null,h('i',{class:'om-tr-ki'}),t('Import','Импорт','Imports')),h('span',null,E.unitLong()+t(', joriy narxlarda',', в текущих ценах',', current prices'))))}

function figures(E,D,v,k){
 const {h,t,f1}=E,y=D.years[k];
 const st=ind=>{const s=state(D,v,ind,k);return s==='ok'?null:s==='pending'?t('e’lon qilinishi kutilmoqda','ожидается публикация','pending'):t('ma’lumot yo‘q','нет данных','unavailable')};
 const box=(lab,ind,val,extra)=>h('div',{class:'om-tr-fig1'+(ind==='b'&&val!=null&&val<0?' is-neg':'')},h('span',null,lab),
  h('strong',null,val!=null?f1(val):(ind==='t'||ind==='b')?'—':st(ind)),val!=null?h('small',null,E.unit()):h('small',null,(ind==='t'||ind==='b')?t('eksport va import ikkalasi bo‘lganda hisoblanadi','считается, когда есть и экспорт, и импорт','computed when both exports and imports exist'):''),extra||null);
 const b=v[3][k];
 return h('div',{class:'om-tr-figs'},
  box(t('Eksport','Экспорт','Exports'),'e',v[0][k]),box(t('Import','Импорт','Imports'),'i',v[1][k]),
  box(t('Tovar aylanmasi','Товарооборот','Turnover'),'t',v[2][k]),
  box(t('Savdo balansi','Торговый баланс','Trade balance'),'b',b,b!=null?h('small',{class:'om-tr-bnote'},b<0?t('import eksportdan ko‘p','импорт больше экспорта','imports exceed exports'):b>0?t('eksport importdan ko‘p','экспорт больше импорта','exports exceed imports'):t('teng','равны','equal')):null))}

function table(E,D,v){
 const {h,t,f1}=E,cell=(ind,k)=>{const x=v[IX[ind]][k];if(x!=null)return f1(x);if(ind==='t'||ind==='b')return '—';return state(D,v,ind,k)==='pending'?t('kutilmoqda','ожидается','pending'):t('yo‘q','нет','n/a')};
 return h('details',{class:'om-tr-tablebox'},h('summary',null,t('Yillik jadval','Таблица по годам','Annual table')),
  h('div',{class:'om-scroll'},h('table',{class:'om-table om-tr-table'},h('caption',{class:'om-sr'},t('Eksport, import, tovar aylanmasi va savdo balansi, ','Экспорт, импорт, товарооборот и торговый баланс, ','Exports, imports, turnover and trade balance, ')+E.unitLong()),
   h('thead',null,h('tr',null,[t('Yil','Год','Year'),t('Eksport','Экспорт','Exports'),t('Import','Импорт','Imports'),t('Aylanma','Оборот','Turnover'),t('Balans','Баланс','Balance')].map(x=>h('th',{scope:'col'},x)))),
   h('tbody',null,D.years.map((y,k)=>h('tr',null,h('th',{scope:'row'},String(y)+(D.final_through&&y>D.final_through?'*':'')),...['e','i','t','b'].map(ind=>h('td',{class:ind==='b'&&v[3][k]<0?'is-neg':null},cell(ind,k))))).reverse()))),
  D.final_through?h('p',{class:'om-fine'},'* '+t(`Dastlabki ma’lumot: SIAT ${D.years[0]}–${D.final_through} yillar uchun yakuniy deb belgilagan.`,`Предварительные данные: окончательными SIAT считает ${D.years[0]}–${D.final_through} гг.`,`Preliminary: SIAT marks ${D.years[0]}–${D.final_through} as final.`)):null)}

function sources(E,D){const {h,t}=E;
 return h('div',{class:'om-tr-src'},
  h('p',null,h('strong',null,t('Oxirgi hisobot yili: ','Последний отчётный год: ','Latest reporting year: ')),D.latest.common||'—',(D.latest.exp!==D.latest.common||D.latest.imp!==D.latest.common)?' ('+t('eksport','экспорт','exports')+' '+(D.latest.exp||'—')+', '+t('import','импорт','imports')+' '+(D.latest.imp||'—')+')':'',
   D.final_through&&+D.latest.common>D.final_through?' — '+t('dastlabki','предварительно','preliminary'):'',' · ',
   h('strong',null,t('Oxirgi tekshiruv: ','Последняя проверка: ','Last checked: ')),E.dateTxt(D.last_success)+(D.last_checked&&D.last_checked!==D.last_success?' ('+t('urinish','попытка','attempt')+' '+E.dateTxt(D.last_checked)+')':'')),
  h('p',{class:'om-fine'},t('Manba: Milliy statistika qo‘mitasi, SIAT — ','Источник: Национальный комитет по статистике, SIAT — ','Source: National Statistics Committee, SIAT — '),
   h('a',{href:D.sources.exp.page,rel:'noopener',target:'_blank'},t('eksport (2360)','экспорт (2360)','exports (2360)')),', ',h('a',{href:D.sources.imp.page,rel:'noopener',target:'_blank'},t('import (2361)','импорт (2361)','imports (2361)')),
   '. '+t('Yillik qiymatlar, mln AQSH dollari, joriy narxlarda. Manba har chorakda tekshiriladi; tekshiruvning o‘zi hisobot yilini o‘zgartirmaydi. SIAT ba’zi tumanlar uchun ular tashkil etilishidan oldingi yillarga ham 0,0 ko‘rsatadi.','Годовые значения, млн долларов США в текущих ценах. Источник проверяется ежеквартально; сама проверка не меняет отчётный год. SIAT показывает 0,0 и за годы до образования некоторых районов.','Annual values, million US dollars at current prices. The source is checked every quarter; a check alone never changes the reporting year. SIAT also shows 0.0 for years before some districts were formed.')))}

// Full section for a district/city ('district', key = site key), a region ('region', key) or the country.
function section(o){
 const E=env(o),{h,t}=E,box=h('section',{class:'om-panel om-tr',id:'trade','aria-labelledby':'trH'},h('p',{class:'om-loading'},'…'));
 load().then(D=>{
  const u=o.kind==='region'?D.regions[o.key]:o.kind==='national'?D.national:D.districts[o.key];
  if(!u){box.replaceChildren(h('h2',{id:'trH'},t('Tashqi savdo','Внешняя торговля','Foreign trade')),h('p',{class:'om-note'},t('Bu hudud uchun SIAT ma’lumoti topilmadi.','Для этой территории данных SIAT нет.','No SIAT data for this territory.')));return}
  const v=u.v,{both,any}=years(D,v);
  let k=(()=>{const want=+(new URLSearchParams(location.search).get('tyear'));const w=D.years.indexOf(want);if(w>=0&&any.includes(w))return w;return both.length?both[both.length-1]:any[any.length-1]})();
  const nm=o.name||E.lab(u.name||(u.names&&u.names[0]));
  const sel=h('select',{id:'trYear','aria-describedby':'trYearHint'},any.slice().reverse().map(j=>{const op=h('option',{value:j},String(D.years[j])+(both.includes(j)?'':' — '+t('qisman','частично','partial')));if(j===k)op.selected=true;return op}));
  const figWrap=h('div'),chartWrap=h('div');
  const draw=()=>{figWrap.replaceChildren(figures(E,D,v,k));chartWrap.replaceChildren(chart(E,D,v,k));
   const q=new URLSearchParams(location.search);q.set('tyear',D.years[k]);history.replaceState(null,'',location.pathname+'?'+q+location.hash)};
  sel.addEventListener('change',()=>{k=+sel.value;draw()});
  box.replaceChildren(
   h('div',{class:'om-panel-head'},h('h2',{id:'trH'},t(`Tashqi savdo — ${nm}`,`Внешняя торговля — ${nm}`,`Foreign trade — ${nm}`)),
    h('p',null,o.kind==='region'?t('Hudud bo‘yicha SIAT rasmiy ko‘rsatkichi (tumanlar yig‘indisi emas).','Официальный показатель SIAT по региону (не сумма районов).','SIAT’s official regional figure (not a sum of districts).'):u.combined?t(`Xarita poligoni ikki hisobot birligini birlashtiradi: ${u.names.map(E.lab).join(' va ')}. Ko‘rsatkich — ikkalasi yig‘indisi.`,`Полигон карты объединяет две отчётные единицы: ${u.names.map(E.lab).join(' и ')}. Показатель — их сумма.`,`The map polygon combines two reporting units: ${u.names.map(E.lab).join(' and ')}. Figures are their sum.`):t(`SIAT hisobot birligi: ${nm} (MHOBT ${u.codes?u.codes.join(', '):u.code}).`,`Отчётная единица SIAT: ${nm} (СОАТО ${u.codes?u.codes.join(', '):u.code}).`,`SIAT reporting unit: ${nm} (SOATO ${u.codes?u.codes.join(', '):u.code}).`))),
   h('div',{class:'om-tr-yr'},h('label',{for:'trYear'},t('Yil','Год','Year')),sel,h('small',{id:'trYearHint'},t('Standart — eksport ham, import ham e’lon qilingan oxirgi yil.','По умолчанию — последний год, где опубликованы и экспорт, и импорт.','Default: the latest year with both exports and imports.'))),
   figWrap,chartWrap,table(E,D,v),
   u.parts?h('p',{class:'om-fine'},u.names.map((nmx,j)=>`${E.lab(nmx)}: `+t('eksport','экспорт','exports')+' '+E.f1(u.parts[j][0][k])+', '+t('import','импорт','imports')+' '+E.f1(u.parts[j][1][k])).join(' · ')):'',
   sources(E,D));
  draw();
 }).catch(()=>box.replaceChildren(h('p',{class:'om-note'},t('Tashqi savdo ma’lumotini yuklab bo‘lmadi.','Не удалось загрузить данные о внешней торговле.','Foreign trade data could not be loaded.'))));
 return box}

// Compact card on a mahalla profile: the parent reporting territory's latest common year.
function card(o){
 const E=env(o),{h,t}=E,box=h('article',{class:'om-card om-tr-card'},h('p',{class:'om-loading'},'…'));
 load().then(D=>{
  const u=D.districts[o.key];
  if(!u||u.combined){box.replaceChildren(h('div',{class:'om-card-head'},h('h3',null,t('Tashqi savdo','Внешняя торговля','Foreign trade')),h('span',{class:'om-badge'},'SIAT')),
   h('p',{class:'om-meta'},u?t(`Hisobot birligini aniqlab bo‘lmadi: mahalla poligoni ${u.names.map(E.lab).join(' va ')} birlashtirilgan hududda joylashgan.`,`Отчётную единицу установить не удалось: махалля лежит в полигоне, объединяющем ${u.names.map(E.lab).join(' и ')}.`,`The reporting territory could not be established: the mahalla lies in a polygon combining ${u.names.map(E.lab).join(' and ')}.`):t('Hisobot birligini aniqlab bo‘lmadi.','Отчётную единицу установить не удалось.','The reporting territory could not be established.')),
   h('a',{href:'/tuman/'+encodeURIComponent(o.key)+'?lang='+o.lang+'#trade'},t('Birlashtirilgan hudud ko‘rsatkichi →','Показатель объединённой территории →','Combined territory figures →')));return}
  const v=u.v,{both}=years(D,v),k=both[both.length-1],y=D.years[k],nm=E.lab(u.names[0]),city=u.level==='city';
  box.replaceChildren(h('div',{class:'om-card-head'},h('h3',null,t(`${nm} tashqi savdosi · ${y}`,`Внешняя торговля: ${nm} · ${y}`,`Foreign trade: ${nm} · ${y}`)),h('span',{class:'om-badge'},'SIAT')),
   h('p',{class:'om-meta'},city?t('Mahalla joylashgan shahar bo‘yicha rasmiy ko‘rsatkich.','Официальный показатель по городу, где находится махалля.','Official figure for the city the mahalla is in.'):t('Mahalla joylashgan tuman bo‘yicha rasmiy ko‘rsatkich.','Официальный показатель по району, где находится махалля.','Official figure for the district the mahalla is in.')),
   h('dl',{class:'om-tr-mini'},...[[t('Eksport','Экспорт','Exports'),v[0][k]],[t('Import','Импорт','Imports'),v[1][k]],[t('Aylanma','Оборот','Turnover'),v[2][k]],[t('Balans','Баланс','Balance'),v[3][k]]].map(([a,b])=>h('div',null,h('dt',null,a),h('dd',{class:b<0?'is-neg':null},E.f1(b))))),
   h('p',{class:'om-legend'},E.unitLong()+', '+t('joriy narxlarda','в текущих ценах','current prices')+'. '+t('Mahallalar bo‘yicha alohida savdo ma’lumoti yo‘q.','Отдельных данных о торговле по махаллям нет.','There are no separate trade figures for mahallas.')),
   h('a',{href:'/tuman/'+encodeURIComponent(o.key)+'?lang='+o.lang+'&tyear='+y+'#trade'},t(`${nm}: ${D.years[0]}–${D.years[D.years.length-1]} yillar →`,`${nm}: ${D.years[0]}–${D.years[D.years.length-1]} →`,`${nm}: ${D.years[0]}–${D.years[D.years.length-1]} history →`)))
 }).catch(()=>box.remove());
 return box}

window.OMTrade={load,section,card,get data(){return DATA}};
})();
