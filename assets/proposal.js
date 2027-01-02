import {comparisons,populationModel} from './site-model.js';

// Local equirectangular projection, north up. Keep the graphic printable without tiles.
function diagram({box,polys,A,B,nearby},radius,label){
 const svg=(tag,attrs,text)=>{
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  if(text)e.textContent=text;
  return e
 };
 const c=box.getCenter(),dx=111195*Math.cos(c.lat*Math.PI/180);
 const scale=Math.min(670/(dx*(box.getEast()-box.getWest())+2*radius),228/(111195*(box.getNorth()-box.getSouth())+2*radius));
 const x=v=>360+(v-c.lng)*dx*scale,y=v=>132+(c.lat-v)*111195*scale;
 const g=svg('svg',{viewBox:'0 0 720 264',width:'100%',style:'display:block;max-height:68mm',role:'img','aria-label':label});
 g.append(svg('rect',{width:720,height:264,fill:'#f6f4eb'}));
 for(const poly of polys)g.append(svg('path',{d:poly.map(r=>'M'+r.map(([a,b])=>x(a)+','+y(b)).join('L')+'Z').join(' '),fill:'#d5e9dd',stroke:'#196150','fill-rule':'evenodd'}));
 for(const [a,b] of nearby)g.append(svg('circle',{cx:x(b),cy:y(a),r:4,fill:'#263f42',stroke:'white'}));
 for(const [p,k,color] of [[A,'A','#9d2046'],[B,'B','#214fa7']]){
  if(!p)continue;
  const cx=x(p.lng),cy=y(p.lat);
  g.append(svg('circle',{cx,cy,r:scale*radius,fill:color,'fill-opacity':.09,stroke:color,'stroke-dasharray':'5 3'}),svg('circle',{cx,cy,r:10,fill:color}),svg('text',{x:cx,y:cy+5,'text-anchor':'middle',fill:'white','font-size':15},k))
 }
 g.append(svg('text',{x:14,y:25,fill:'#183c37','font-size':17},'↑ N'));
 return g
}

export async function build({proposal,focus,service,km,lang,h,t,num,get,data,budget,section,link}){
 const [id,,code]=focus,clinic=service==='clinic',radius=1000*Number(km);
 const f=comparisons(data,clinic,clinic?1:0).get(id);
 const fmt=v=>v==null?'—':num(v,0),p=s=>h('p',null,s);
 const subject=clinic?t('Birlamchi tibbiy yordam','Первичная помощь','Primary care'):t('Maktab ta’limi','Школьное образование','School access');
 const url='/joy?'+new URLSearchParams({m:id,lang,service,km,auto:1});
 const switchTo='/investitsiya?'+new URLSearchParams({report:1,m:id,lang,service:clinic?'school':'clinic',km});
 proposal.append(h('h2',null,t('Dastlabki investitsiya taklifi','Предварительное инвестиционное предложение','Preliminary investment proposal')+' · '+subject),
  h('nav',{class:'lv-links'},link(url,t('Joylarni xaritada solishtirish','Сравнить на карте','Compare sites on map')),link(switchTo,clinic?t('Maktab bo‘yicha taklif','Школа','School proposal'):t('Tibbiyot bo‘yicha taklif','Медицина','Primary care proposal'))));
 const evidence=section(t('Taklif uchun asos','Основания','Evidence for review'));
 proposal.append(evidence);
 const units=clinic?t('Tibbiyot muassasasiga piyoda 30 daqiqadan ortiq yo‘l yuradigan aholi','Жители дальше 30 минут пешком от поликлиники','Residents beyond a 30-minute clinic walk'):t('Maktabga piyoda bir kilometrdan ortiq yo‘l yuradigan 7–13 yoshli bolalar','Дети 7–13 лет дальше 1 км пешком от школы','Children aged 7–13 beyond a 1 km school walk');
 const pair=(label,v,mid)=>h('tr',null,h('td',null,label),h('td',null,fmt(v)),h('td',null,fmt(mid)));
 evidence.append(h('table',null,h('thead',null,h('tr',null,...[t('Ko‘rsatkich','Показатель','Measure'),t('Mahalla','Махалля','Mahalla'),t('Tuman medianasi','Медиана района','District median')].map(s=>h('th',null,s)))),
  h('tbody',null,pair(units,f.count,f.mid),pair('Open Budget · '+budget.first+'–'+budget.last+' · '+t('jon boshiga, so‘m','на жителя, сум','UZS per resident'),f.rate,f.funded))),
  h('small',null,t('Barcha sohalar bo‘yicha ajratmalar 2026-yilgi aholi soniga bo‘lindi. Taqqoslashda faqat g‘olib loyihalari va summalari tasdiqlangan mahallalar qatnashdi. Chiziq ma’lumot yetishmasligini bildiradi.',
  'Суммы побед по всем отраслям на жителя за 2026 год. Медиана только по махаллям с подтверждёнными победами и полными суммами. Прочерк — недостаточно данных.',
  'All-sector awards divided by 2026 population. Funding median includes verified winners with complete amounts. A dash indicates insufficient data.')));
 if(f.high)evidence.append(p(t('Qatnovi uzoq aholi soni tuman medianasidan yuqori.','Число жителей с долгим маршрутом выше медианы района.','The number facing longer walks exceeds the district median.')));
 if(f.none||f.low)evidence.append(p((f.none?t('Ushbu sohada mahallaga bog‘langan g‘olib loyiha topilmadi.','По отрасли нет привязанной победы.','No linked sector winner was found.'):t('Jon boshiga ajratma tuman medianasidan past.','Сумма на жителя ниже медианы района.','Awards per resident are below the district median.'))+' '+t('Boshqa dasturlardan ajratilgan mablag‘larni ham tekshirish lozim.','Проверьте другие программы финансирования.','Check funding from other programmes.')));
 const [geo,model]=await Promise.all([get('/ochiq-mahalla/assets/boundaries/'+code.replaceAll('+','_')+'.json'),populationModel(get)]);
 const geometry=geo.features.find(r=>String(r.properties.id)===id)?.geometry;
 const s=geometry&&!focus[12]&&focus[3]?await model.search(geometry,service,radius):{};
 const {A,B,total,n,a,both,sample}=s;
 const next=section(t('Tavsiya etiladigan choralar','Рекомендации','Recommended action'));
 const outcome=section(t('Joylashuv variantlari','Размещение','Site options')+' · '+km+' km');
 proposal.append(outcome,next);
 if(!A){
  outcome.append(p(total?t('Tekshirilgan joylarda qo‘shimcha qamrov aniqlanmadi.','На проверенных точках прироста нет.','No additional reach at the tested locations.'):t('Ishonchli taqqoslash uchun xarita ma’lumotlari yetarli emas. Muassasalar ro‘yxati va manzillarini joyida aniqlashtirish lozim.','Недостаточно данных. Уточните список и адреса учреждений.','Insufficient map data. Verify the facility list and locations before selecting sites.')))
 }else{
  const key=t('Nuqtalar mavjud muassasalarni, doiralar taklif etilayotgan joylar atrofidagi hududni bildiradi.','Точки — существующие объекты, круги — зоны предложенных мест.','Dots mark existing facilities. Circles show proposed catchments.');
  outcome.append(diagram(s,radius,key),h('small',null,key));
  for(const [k,point,gain] of [['A',A,a],['B',B,both-a]])if(point)
   outcome.append(h('p',null,h('b',null,k+' · '+point.lat.toFixed(5)+', '+point.lng.toFixed(5)), ' · ',k==='A'?t('qo‘shimcha qamrov','дополнительный охват','new reach'):t('A ga qo‘shimcha','сверх A','additional to A'),' ≈ '+fmt(gain)));
  outcome.append(p(t('Hozir radiusdan tashqarida','Вне радиуса сейчас','Currently beyond radius')+' ≈ '+fmt(n)+' · '+t('Jami qo‘shimcha qamrov','Прирост','Total gain')+' ≈ '+fmt(both)+' · '+t('Qoladi','Останется','Remaining')+' ≈ '+fmt(n-both)));
  if(!clinic&&focus[5]>0)outcome.append(p(t('Mahalla bo‘ylab bolalar ulushi bir xil deb olinsa, shundan 7–13 yoshdagi bolalar soni','Из них детей 7–13 лет при равномерной доле','Of these, children aged 7–13 assuming uniform age share')+' ≈ '+fmt(both*focus[5]/focus[3])));
  outcome.append(h('small',null,'WorldPop 2026 · '+fmt(total)+' / '+t('mahalla profili','профиль','profile')+' '+fmt(focus[3])+' · '+t('Tekshirilgan joylar','Проверено точек','Sites tested')+' '+sample+'. '+t('Faqat mahalla ichidagi aholi hisobga olindi. Radius to‘g‘ri chiziq bo‘yicha o‘lchandi. Piyoda qatnov bilan bevosita solishtirib bo‘lmaydi.','Только жители махалли. Радиус по прямой нельзя сравнивать с пешим маршрутом.','Local residents only. Straight-line coverage cannot be compared directly with walking routes.')));
  if(Math.abs(total-focus[3])/focus[3]>.2)next.append(h('b',null,t('Aholi baholari 20 foizdan ko‘proq farq qiladi. Avvalo aholi soni va yashash joylarini aniqlashtirish zarur.','Оценки населения расходятся более чем на 20%. Уточните расселение.','Population estimates differ by over 20%. Verify residential distribution first.')));
  next.append(p(t('Ko‘rib chiqilgan joylar orasida A eng ko‘p aholini qo‘shimcha qamrab oladi. Yer ajratish imkoniyati va xavfsiz piyoda yo‘llarini tekshirish tavsiya etiladi.','Точка A даёт наибольший прирост среди проверенных мест. Проверьте участок и безопасность маршрутов.','A has the largest estimated gain among sampled sites. Verify land availability and safe walking routes.')))
 }
 next.append(p(clinic?t('Yangi bino qurishdan oldin mavjud muassasalardagi shifokorlar ish yuklamasi, bo‘sh ish o‘rinlari va sayyor qabul imkoniyatlarini baholash lozim.','Сначала оцените нагрузку врачей, вакансии и возможность выездного приёма.','Assess physician workloads, vacancies and mobile consultations before considering construction.'):t('Yangi maktab qurish xarajatlarini mavjud maktabni kengaytirish va o‘quvchilar qatnovini yaxshilash xarajatlari bilan solishtirish lozim.','Сравните затраты на новую школу, расширение действующей и организацию подвоза.','Compare the costs of a new school, expanding existing capacity and providing transport.')));
}
