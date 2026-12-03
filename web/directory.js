(async()=>{
const by=id=>document.getElementById(id);
const words={uz:['Hududiy ma’lumotnoma','Hudud','Tuman yoki shahar','Mahalla','Tanlang','8-bosqich tadqiqot ma’lumotlari. Aholi soni — model bahosi. Tuman va hudud ko‘rsatkichlari tegishli darajada talqin qilinadi. Quyidagi xarita namoyish uchun.','Barcha tadqiqot ma’lumotlarini yuklab olish (CSV, ZIP)'],en:['Territorial directory','Region','District or city','Mahalla','Select','Stage 8 research data. Population figures are model estimates. District and regional fields describe their respective territories. The map below uses demonstration data.','Download all Stage 8 records (CSV, ZIP)'],ru:['Территориальный справочник','Регион','Район или город','Махалля','Выберите','Исследовательские данные этапа 8. Численность населения оценена моделью. Районные и региональные показатели относятся к соответствующим территориям. Карта ниже демонстрационная.','Скачать все записи этапа 8 (CSV, ZIP)']};
const selects=[],labels=[];
for(let i=0;i<3;i++){let l=document.createElement('label'),s=document.createElement('select'),n=document.createElement('span');l.append(n,s);by('territories').append(l);selects.push(s);labels.push(n)}
const [r,d,m]=selects;
const clear=s=>{s.replaceChildren(new Option('',''));s.disabled=true};
selects.forEach(clear);
function translate(){let w=words[by('lang').value];by('directoryTitle').textContent=w[0];by('directoryNote').textContent=w[5];by('rawDownload').textContent=w[6];labels.forEach((l,i)=>{l.textContent=w[i+1];selects[i].options[0].text=w[4]})}
translate();by('lang').addEventListener('change',translate);
async function get(url){let resp=await fetch(url);if(!resp.ok)throw Error(resp.status);return resp.json()}
const names=await get('/assets/directory/regions.json');names.forEach((n,i)=>r.add(new Option(n,i)));r.disabled=false;
let groups={},version=0;
r.onchange=async()=>{let v=++version;clear(d);clear(m);by('record').hidden=true;translate();if(!r.value)return;let rows=await get('/assets/directory/'+r.value+'.json');if(v!==version)return;groups=rows;Object.entries(groups).sort((a,b)=>a[1][0].localeCompare(b[1][0],'uz')).forEach(([k,[n]])=>d.add(new Option(n,k)));d.disabled=false};
d.onchange=()=>{version++;clear(m);by('record').hidden=true;translate();if(!d.value)return;groups[d.value][1].sort((a,b)=>a[1].localeCompare(b[1],'uz')).forEach(([k,n])=>m.add(new Option(n,k)));m.disabled=false};
m.onchange=async()=>{let v=++version;by('record').hidden=true;if(!m.value)return;let row=await get('/research/'+encodeURIComponent(m.value));if(v!==version)return;by('recordName').textContent=[row.region_latn,row.district_latn,row.name_latn].join(' › ');let list=by('rawFields');list.replaceChildren();Object.entries(row).forEach(([k,val])=>{let term=document.createElement('dt'),value=document.createElement('dd');term.textContent=k;value.textContent=val||'—';term.style.overflowWrap='anywhere';list.append(term,value)});by('record').hidden=false;by('record').open=true};
})();