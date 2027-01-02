'use strict';
const langs=['uz','uzc','kaa','ru','en'],q=new URLSearchParams(location.search),sel=document.getElementById('lang');let lang=q.get('lang')||localStorage.getItem('om-lang')||'uz';if(!langs.includes(lang))lang='uz';sel.value=lang;
const labels=[
['Mahallangizni toping','Маҳаллангизни топинг','Máhálleńizdi tabıń','Найдите свою махаллю','Find your mahalla'],
['Kerakli xizmatlar va ma’lumotlar bir joyda.','Керакли хизматлар ва маълумотлар бир жойда.','Kerekli xızmetler hám maǵlıwmatlar bir jerde.','Услуги и сведения в одном месте.','Local services and information in one place.'],
['Mahalla nomi bo‘yicha qidirish','Маҳалла номи бўйича қидириш','Máhálle ataması boyınsha izlew','Поиск по названию','Search by name'],
['Joylashuv orqali topish','Жойлашув орқали топиш','Jaylasıw arqalı tabıw','Найти по местоположению','Find by location'],
['Xarita','Харита','Karta','Карта','Map'],['Maktablar','Мактаблар','Mektepler','Школы','Schools'],['Bog‘chalar','Боғчалар','Baqshalar','Детские сады','Kindergartens'],['Tibbiyot','Тиббиёт','Medicina','Медицина','Healthcare'],
['Mutaxassislar uchun · batafsil tahlil','Мутахассислар учун · батафсил таҳлил','Qánigeler ushın · tolıq analiz','Для специалистов · полный анализ','For specialists · full analysis'],
['Mustaqil axborot platformasi. Ma’lumotlar qamrovi hududga qarab farq qiladi.','Мустақил ахборот платформаси. Маълумотлар қамрови ҳудудга қараб фарқ қилади.','Ǵárezsiz maǵlıwmat platforması. Qamtıw aymaqqa qarap ózgeredi.','Независимая информационная платформа. Полнота данных зависит от территории.','Independent information platform. Coverage varies by area.'],
['Loyiha va manbalar','Лойиҳа ва манбалар','Joybar hám derekler','О проекте и источниках','About and sources'],
['Ochiq budjet · mahallani tanlang','Очиқ бюджет · маҳаллани танланг','Ashıq byudjet · máhálleni saylań','Открытый бюджет · выберите махаллю','Open Budget · choose a mahalla']];
function url(path,params={}){return path+'?'+new URLSearchParams({lang,view:'citizen',...params})}
const field=document.querySelector('#query'), results=document.querySelector('#results');
const words=(...options)=>options[langs.indexOf(lang)];
const norm=s=>UZS.fold(s).replace(/[\s.,-]/g,'');
let indexPromise,version=0;
// Show Uzbek in the 2026 Latin alphabet (and Karakalpak place names) like every other page.
if(window.UZS)UZS.watch(()=>lang);
async function read(path){
 const response=await fetch('/ochiq-mahalla/assets/'+path+'.json');
 if(!response.ok)throw Error(path);
 return response.json();
}
function index(){
 return indexPromise??=Promise.all([read('atlas/names'),read('passport/meta')]).then(([names,meta])=>
  names.map(([id,name,code])=>{
   const [district,region]=meta.districts[code]||[''];
   const area=[district,meta.regions[region]].filter(Boolean).join(' · ');
   return {id,name,area,key:norm(name),context:norm(area)};
  })).catch(error=>{indexPromise=null;throw error});
}
async function search(){
 const ticket=++version, query=norm(field.value);
 results.replaceChildren();
 if(!query)return;
 if(query.length<2){results.textContent=words('Kamida 2 ta harf kiriting','Камида 2 та ҳарф киритинг','Keminde 2 hárip kirgiziń','Введите хотя бы 2 буквы','Type at least 2 letters');return}
 results.textContent=words('Qidirilmoqda…','Қидирилмоқда…','Izlenbekte…','Поиск…','Searching…');
 try{
  const data=await index();
  if(ticket!==version)return;
  const tokens=field.value.trim().split(/\s+/).map(norm).filter(Boolean);
  const rank=r=>r.key===query?0:r.key.startsWith(query)?1:r.key.includes(query)?2:3;
  const matches=data.filter(r=>rank(r)<3||tokens.every(x=>r.key.includes(x)||r.context.includes(x))).sort((a,b)=>rank(a)-rank(b));
  results.replaceChildren();
  if(!matches.length){results.textContent=words('Topilmadi. Nomini tekshiring yoki xaritadan tanlang.','Топилмади. Номини текширинг ёки харитадан танланг.','Tabılmadı. Atamasın tekseriń.','Не найдено. Проверьте название или выберите на карте.','No match. Check the spelling or choose on the map.');return}
  let offset=0;
  function more(){
   results.querySelector('button')?.remove();
   for(const {id,name,area} of matches.slice(offset,offset+15)){
   const a=document.createElement('a'),sub=document.createElement('small');a.className='om-citizen-item';
   a.href=url('/ochiq-mahalla/mahalla/'+encodeURIComponent(id));sub.textContent=area;a.append(name,sub);results.append(a);
  }
   offset+=15;
   if(offset<matches.length){
    const btn=document.createElement('button');
    btn.textContent=words('Yana ko‘rsatish','Яна кўрсатиш','Jáne kórsetiw','Показать ещё','Show more');
    btn.onclick=more;results.append(btn);
   }
  }
  more();results.scrollTop=0;
 }catch{
  if(ticket!==version)return;
  const retry=document.createElement('button');
  retry.textContent=words('Yuklanmadi. Qayta urinish','Юкланмади. Қайта уриниш','Qayta urınıw','Ошибка загрузки. Повторить','Search unavailable. Retry');
  retry.onclick=search;results.replaceChildren(retry);
 }
}
function render(){
 document.documentElement.lang=lang;
 const set=(id,label,href)=>{const el=document.getElementById(id);el.textContent=label;if(href)el.href=href};
 const t=i=>labels[i][langs.indexOf(lang)];
 set('welcome',t(0));set('intro',words('Mahalla yoki tuman nomi','Маҳалла ёки туман номи','Máhálle yamasa rayon ataması','Название махалли или района','Mahalla or district name'));
 field.placeholder=words('Masalan, O‘rikzor','Масалан, Ўрикзор','Mısalı, O‘rikzor','Например, Ўрикзор','For example, O‘rikzor');
 set('gps',t(3),url('/xarita',{locate:'1'}));
 set('other',words('Boshqa usullar','Бошқа усуллар','Basqa usıllar','Другие способы','Other ways to find a mahalla'));
 set('find',words('Hudud bo‘yicha tanlash','Ҳудуд бўйича танлаш','Aymaq boyınsha saylaw','Выбрать по региону','Browse by region'),url('/ochiq-mahalla/mahalla'));
 set('map',t(4),url('/xarita'));set('note',t(9));set('about',t(10),'/ochiq-mahalla/haqida?lang='+lang);
 search();
}
field.addEventListener('input',search);
sel.addEventListener('change',()=>{lang=sel.value;localStorage.setItem('om-lang',lang);render()});render();
