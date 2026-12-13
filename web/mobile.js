/* Reusable responsive enhancements for server-rendered and dynamically rendered views. */
(()=>{'use strict';
 const narrow=matchMedia('(max-width:760px)');
 const labels={uz:['Jadval','Manbalar va izohlar'],uzc:['Жадвал','Манбалар ва изоҳлар'],kaa:['Keste','Derekler hám túsinikler'],ru:['Таблица','Источники и пояснения'],en:['Table','Sources and notes']};
 function words(){const l=new URLSearchParams(location.search).get('lang')||document.documentElement.lang;return labels[l]||labels[l==='uz-Cyrl'?'uzc':l==='kaa-Latn'?'kaa':'uz']}
 function enhance(){
  if(!narrow.matches)return;
  const root=document.getElementById('app');if(root)for(const table of root.querySelectorAll('table')){
   if(table.closest('.om-mobile-table,.care-coverage-scroll'))continue;
   const parent=table.parentElement;
   if(parent?.classList.contains('om-table-wrap')){parent.classList.add('om-mobile-table');parent.tabIndex=0;parent.setAttribute('role','region');parent.setAttribute('aria-label',words()[0]);continue}
   const wrap=document.createElement('div');wrap.className='om-mobile-table';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',words()[0]);table.before(wrap);wrap.append(table);
  }
  const foot=document.getElementById('omFoot');if(foot&&!foot.querySelector('details,.om-foot-compact')&&foot.textContent.trim().length>140){
   const d=document.createElement('details');d.className='om-mobile-footer-details';const s=document.createElement('summary');s.textContent=words()[1];d.append(s);while(foot.firstChild)d.append(foot.firstChild);foot.append(d);
  }
 }
 let pending=false;function queue(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;enhance()})}
 new MutationObserver(queue).observe(document.body,{childList:true,subtree:true});narrow.addEventListener?.('change',queue);queue();
})();
