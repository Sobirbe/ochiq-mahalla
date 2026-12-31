// GitHub Pages version: there is no server, so the few requests the pages made to it are answered here.
(function(){
'use strict';
window.OM_STATIC=true;
const real=window.fetch.bind(window);
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
async function open(url){const r=await real(url);if(!r.ok)throw Error(r.status);return r.json()}
async function weather(q){
 const x=(await open('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:q.get('lat'),longitude:q.get('lon'),timezone:'Asia/Tashkent',current:'temperature_2m,weather_code,apparent_temperature'}))).current;
 // Refuse a reading older than an hour, as the server version did (Tashkent is UTC+5).
 const age=Date.now()-Date.parse(x.time+'+05:00');
 if(!(age<=3600000&&age>=-900000))return reply({error:'unavailable'},503);
 return reply({time:x.time,temperature:x.temperature_2m,feels:x.apparent_temperature,code:x.weather_code})}
async function air(q){
 const x=(await open('https://air-quality-api.open-meteo.com/v1/air-quality?'+new URLSearchParams({latitude:(+q.get('lat')).toFixed(1),longitude:(+q.get('lon')).toFixed(1),current:'pm2_5,pm10',timezone:'Asia/Tashkent',domains:'cams_global'}))).current;
 return reply({time:x.time,places:[{time:x.time,pm25:x.pm2_5,pm10:x.pm10}]})}
window.fetch=(input,init)=>{
 if(typeof input==='string'&&input.startsWith('/api/')){
  const u=new URL(input,location.origin);
  const answer=u.pathname==='/api/weather'?weather:u.pathname==='/api/air-now'?air:null;
  return answer?answer(u.searchParams).catch(()=>reply({error:'unavailable'},503)):Promise.resolve(reply({error:'unavailable'},503))}
 return real(input,init)};
})();
