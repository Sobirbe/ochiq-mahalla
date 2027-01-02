// Screen and paper share the same local boundary and facility coordinates.
async function osm(file){
 const response=await fetch('/ochiq-mahalla/assets/'+file+'.b64');
 if(!response.ok)throw Error(file);
 const bytes=Uint8Array.from(atob((await response.text()).trim()),c=>c.charCodeAt(0));
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
export async function prepare({figure,code,focus,h,t,get,name}){
 const groups=[
  [t('Maktablar','Школы','Schools'),'#174fac','●',get('/ochiq-mahalla/assets/atlas/schools.json').then(d=>d.pts.map(p=>[p[1],p[0],p[5]||String(p[2]||'')]))],
  [t('Tibbiyot','Медицина','Healthcare'),'#ac1743','✚',get('/ochiq-mahalla/assets/care/care.json').then(d=>d.sites.map(p=>[p[3],p[4],p[1]||p[2]]))],
  ...[['preschools',t('Bog‘chalar','Детсады','Preschools'),'#8040a0','▲'],['pharmacies',t('Dorixonalar','Аптеки','Pharmacies'),'#007456','◆'],['stops',t('Bekatlar','Остановки','Transit stops'),'#995100','■']].map(([f,l,c,s])=>[l,c,s,osm(f).then(d=>d.map(p=>[p[0],p[1],p[3]]))])
 ];
 const [geo,sets]=await Promise.all([get('/ochiq-mahalla/assets/boundaries/'+code.replaceAll('+','_')+'.json'),Promise.allSettled(groups.map(g=>g[3]))]);
 const features=geo.features.filter(f=>!focus||String(f.properties.id)===focus[0]);
 if(!features.length)throw Error('No boundary');
 return ()=>{
 const canvas=h('div',{class:'rm-live','aria-label':name}),paper=h('div',{class:'rm-paper'}),legend=h('div',{class:'rm-key'});
 figure.append(h('style',null,`
 #territory-map figcaption{font-weight:700;margin-bottom:7px}
 .rm-live{height:clamp(320px,54vh,530px);isolation:isolate;border:1px solid #88aaa2;background:#edf3ee}
 .rm-key{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:14px;margin:9px 0;align-items:center}
 .rm-key label{cursor:pointer}.rm-key b{font-size:18px}.rm-paper{display:none}
 .rm-pin{font:700 17px/18px Arial;text-shadow:1px 1px white,-1px -1px white,1px -1px white,-1px 1px white;text-align:center}
 @media print{.rm-live,.rm-key input,.rm-key button{display:none!important}.rm-paper{display:block}.rm-paper svg{display:block;width:100%;max-height:90mm}.rm-key{font-size:9pt}}
 `),canvas,paper,legend);
 const map=L.map(canvas,{scrollWheelZoom:false,zoomSnap:.25,attributionControl:true});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
 const outline=L.geoJSON(features,{style:{weight:focus?3:1.2,color:'#075e54',fillOpacity:.1},onEachFeature:(f,l)=>l.bindTooltip(h('span',null,f.properties.name))}).addTo(map);
 const bounds=outline.getBounds(),frame=bounds.pad(.12);
 const fit=()=>map.fitBounds(frame,{animate:false,maxZoom:17});
 fit();L.control.scale({imperial:false}).addTo(map);
 const svg=(tag,attrs,parent)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el};
 const base=svg('svg',{viewBox:'0 0 800 385',role:'img','aria-label':name},paper);
 const west=frame.getWest(),north=frame.getNorth(),cos=Math.cos(bounds.getCenter().lat*Math.PI/180);
 const w=(frame.getEast()-west)*cos,b=north-frame.getSouth(),scale=Math.min(784/w,369/b);
 const xy=([x,y])=>[400+((x-west)*cos-w/2)*scale,192.5+(north-y-b/2)*scale];
 for(const f of features){
  const g=f.geometry,rings=g.type==='Polygon'?g.coordinates:g.coordinates.flat();
  const d=rings.map(r=>'M'+r.map(p=>xy(p).map(x=>x.toFixed(1)).join(',')).join('L')+'Z').join('');
  svg('path',{d,fill:'#daeee8','fill-rule':'evenodd',stroke:'#075e54','stroke-width':focus?2.5:1},base)
 }
 const text=(x,y,s,size,color,parent=base)=>{svg('text',{x,y,fill:color,'font-size':size,'font-weight':700,'text-anchor':'middle',stroke:'white','stroke-width':2,'paint-order':'stroke'},parent).textContent=s};
 text(774,22,'↑ N',16,'#174038');
 const km=10**Math.floor(Math.log10(130*111.2/scale)),len=km*scale/111.2;
 svg('path',{d:'M12 359v6h'+len+'v-6',stroke:'#153d38',fill:'none','stroke-width':2},base);
 text(46,381,km<1?Math.round(km*1000)+' m':km+' km',13,'#153d38');
 const polygons=features.flatMap(f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).map(rings=>{
  const box=L.latLngBounds(rings[0].map(([x,y])=>[y,x]));
  return {rings,box}
 });
 function insideRing(r,x,y){
  let value=false;
  for(let i=0,j=r.length-1;i<r.length;j=i++){
   const [a,b]=r[i],[c,d]=r[j];
   if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)value=!value
  }
  return value
 }
 const layers=[];
 groups.forEach(([label,color,symbol],i)=>{
  if(sets[i].status==='rejected'){legend.append(h('span',null,label+' —'));return}
  const layer=L.layerGroup(),print=svg('g',{},base);
  const checkbox=h('input',{type:'checkbox',checked:true});
  const toggle=()=>{if(checkbox.checked)layer.addTo(map);else map.removeLayer(layer);print.setAttribute('display',checkbox.checked?'inline':'none')};
  checkbox.onchange=toggle;layers.push([checkbox,toggle]);
  let n=0,inside=0;
  for(const [lat,lon,title] of sets[i].value){
   if(!frame.contains([lat,lon]))continue;
   n++;
   const local=polygons.some(({rings,box})=>box.contains([lat,lon])&&insideRing(rings[0],lon,lat)&&!rings.slice(1).some(r=>insideRing(r,lon,lat)));
   if(local)inside++;
   const locationLabel=local?t('Chegara ichida','В границах','Inside boundary'):t('Chegaradan tashqarida','За границей','Outside boundary');
   const marker=L.marker([lat,lon],{opacity:local?1:.55,icon:L.divIcon({className:'rm-pin',html:'<span style="color:'+color+'">'+symbol+'</span>',iconSize:[18,18]}),title:title||label});
   marker.bindPopup(h('div',null,h('b',null,title||label),h('br'),locationLabel,h('br'),label+' · '+lat.toFixed(5)+', '+lon.toFixed(5))).addTo(layer);
   if(focus&&i===0)marker.bindTooltip(h('span',null,title||label),{direction:'top'});
   const [x,y]=xy([lon,lat]);
   text(x,y+4,symbol,focus?18:12,local?color:'#788589',print);
   const number=focus&&i===0&&title?.match(/\d+/)?.[0];
   if(number)text(x,y-10,number,12,local?color:'#788589',print)
  }
  toggle();
  legend.append(h('label',null,checkbox,h('b',{style:'color:'+color},symbol),' '+label+' · '+inside+' / '+(n-inside)))
 });
 legend.append(h('button',{type:'button',class:'om-btn',onclick:()=>{layers.forEach(([c,f])=>{c.checked=true;f()});fit()}},t('Tiklash','Сбросить','Reset map')));
 figure.append(h('small',null,t('Chegara ichida / tashqarida (dastlabki xarita doirasida). Nol — xaritada belgi yo‘q.',
 'В границах / за границами на исходной карте. Ноль означает отсутствие отмеченных точек.',
 'Inside / outside the boundary in the initial frame. Zero means no mapped points.')+' · Giga · © OpenStreetMap contributors'))
 }
}
