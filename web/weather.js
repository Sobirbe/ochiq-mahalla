// Only the displayed polygon's centre is used. Never request the visitor's location.
window.OMWeather=({h,t,num,fact,point})=>{
 const title=t('Hozirgi ob-havo','Погода сейчас','Current weather');
 const box=h('div',{class:'om-weather',role:'status','aria-live':'polite'},fact(title,'…'));
 const source=()=>h('a',{href:'https://open-meteo.com/',target:'_blank',rel:'noopener'},'Open-Meteo');
 function condition(c){
  if(!Number.isInteger(c))return '';
  if(c===0)return t('Ochiq','Ясно','Clear');
  if(c===1)return t('Asosan ochiq','Преимущественно ясно','Mostly clear');
  if(c===2)return t('Qisman bulutli','Переменная облачность','Partly cloudy');
  if(c===3)return t('Bulutli','Пасмурно','Overcast');
  if([45,48].includes(c))return t('Tuman','Туман','Fog');
  if([56,57,66,67].includes(c))return t('Muzli yomg‘ir','Ледяной дождь','Freezing rain');
  if([51,53,55].includes(c))return t('Mayda yomg‘ir','Морось','Drizzle');
  if([61,63,65,80,81,82].includes(c))return t('Yomg‘ir','Дождь','Rain');
  if([71,73,75,77,85,86].includes(c))return t('Qor','Снег','Snow');
  if([95,96,99].includes(c))return t('Momaqaldiroq','Гроза','Thunderstorm');
  return '';
 }
 const degrees=n=>num(Math.round(n)||0,0)+' °C';
 async function update(attempt=0){
  if(!box.isConnected)return;
  const c=point();
  if(!c&&attempt<40){setTimeout(()=>update(attempt+1),300);return}
  let delay=900000;
  try{
   if(!c)throw Error();
   const res=await fetch('/api/weather?lat='+c[1].toFixed(2)+'&lon='+c[0].toFixed(2));
   const x=await res.json();
   if(!res.ok||!Number.isFinite(x.temperature)||!x.time)throw Error();
   const feels=Number.isFinite(x.feels)?t('His etilishi','Ощущается как','Feels like')+' '+degrees(x.feels):'';
   box.replaceChildren(fact(title+' · '+x.time.slice(11,16),degrees(x.temperature),
    [[condition(x.code),feels].filter(Boolean).join(' · '),h('br'),source()]));
  }catch{
   delay=60000;
   box.replaceChildren(fact(title,'—',[t('Ma’lumot yo‘q','Нет данных','Unavailable'),h('br'),source()]));
  }
  if(box.isConnected)setTimeout(()=>update(),delay)
 }
 setTimeout(()=>update(),0);
 return box
};
