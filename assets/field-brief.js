function printFieldBrief({title,place,geometry,groups,family,population,year,area,extra=[],url,tx}){
 const win=window.open('','_blank');
 if(!win)return;
 win.opener=null;
 const doc=win.document;
 doc.title=place+' · '+title;
 doc.documentElement.lang=document.documentElement.lang;
 function add(tag,text,parent=doc.body){const el=doc.createElement(tag);el.textContent=text;parent.append(el);return el}
 const style=doc.createElement('style');doc.head.append(style);
 style.textContent='@page{size:A4 portrait;margin:15mm}*{box-sizing:border-box}body{font:15px/1.4 system-ui;color:#183b31;max-width:730px;margin:20px auto;padding:0 12px}h1{font-size:23px}h2{font-size:18px}p{margin:7px 0}svg{display:block;width:100%;height:260px;background:#f4f7f5}.qr{float:right;width:95px;height:95px}footer{margin-top:15px;border-top:1px solid #aaa;padding-top:8px;font-size:12px}button{padding:8px 18px}@media print{button{display:none}body{margin:0;padding:0}svg{height:62mm}}';
 const button=add('button',tx('Chop etish','Печать','Print'));button.onclick=()=>win.print();
 const qr=doc.createElement('img');qr.className='qr';qr.alt=tx('Xarita QR-kodi','QR-код карты','Map QR code');qr.src='/view-qr'+url.search;doc.body.append(qr);
 add('h1',title);add('h2',place);
 const format=n=>Number.isFinite(n)?new Intl.NumberFormat().format(n):'—';
 add('p',tx('Maydon','Площадь','Mapped area')+' · '+format(area)+' km²');
 add('p','WorldPop · '+year+' · '+(Number(year)>2025?tx('Prognoz','Прогноз','Projection'):tx('Tarixiy aholi bahosi','Историческая оценка населения','Historical population estimate'))+' · '+format(population));
 const polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
 const coordinates=polys.flat(2),points=groups.filter(g=>g.shown).flatMap(g=>g.pins.map(p=>[p.point.lng,p.point.lat]));
 const extent=coordinates.concat(points);let west=Infinity,east=-Infinity,north=-Infinity,south=Infinity;
 for(const [x,y] of extent){west=Math.min(x,west);east=Math.max(x,east);north=Math.max(y,north);south=Math.min(y,south)}
 const ratio=Math.cos((north+south)*Math.PI/360),scale=Math.min(650/Math.max((east-west)*ratio,1e-8),245/Math.max(north-south,1e-8));
 const project=([x,y])=>[340+(x-(east+west)/2)*ratio*scale,135+((south+north)/2-y)*scale];
 const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 680 270');svg.setAttribute('aria-label',place);svg.setAttribute('role','img');doc.body.append(svg);
 function shape(tag,attrs){const el=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);svg.append(el);return el}
 for(const poly of polys)shape('path',{d:poly.map(r=>'M'+r.map(p=>project(p).join(',')).join(' L')+' Z').join(' '),fill:'#d4e9df','fill-rule':'evenodd',stroke:'#28634a','stroke-width':2});
 for(const group of groups){
  if(group.shown)for(const pin of group.pins){
   const [x,y]=project([pin.point.lng,pin.point.lat]);
   if(group.color&&!['■','◆'].includes(group.symbol)){
    const symbol=doc.createElementNS(ns,'text');symbol.setAttribute('x',x);symbol.setAttribute('y',y+4);symbol.setAttribute('fill',group.color);symbol.setAttribute('text-anchor','middle');symbol.textContent=group.symbol;svg.append(symbol);
   }else if(group.color)shape('rect',{x:x-3,y:y-3,width:6,height:6,fill:group.color,transform:group.symbol==='◆'?'rotate(45 '+x+' '+y+')':''});
   else if(group.school)shape('circle',{cx:x,cy:y,r:4,fill:'#92561f'});
   else shape('path',{d:'M'+(x-4)+','+y+'h8 M'+x+','+(y-4)+'v8',stroke:'#075d75','stroke-width':2.5});
  }
  add('p',(group.symbol?group.symbol+' ':group.school?'● ':'+ ')+group.label+(group.shown?'':' · '+tx('qatlam yashirilgan','слой скрыт','layer hidden')));
  if(group.shown&&group.pins.length)add('small',group.pins.slice(0,3).map(p=>p.name).join(' · ')+(group.pins.length>3?' …':''));
 }
 if(family)add('small',family);
 add('h2',tx('Joyida aniqlash','Вопрос для выезда','Field question'));
 add('p',tx('Aholi qaysi muassasaga, qaysi yo‘l bilan boradi? Qayerda qatnov qiyinlashadi?','Каким учреждением пользуются жители, каким маршрутом добираются и где возникают трудности?','Which facility do residents use, which route do they take, and where is access difficult?'));
 for(const text of extra){const block=add('p',text);block.style.whiteSpace='pre-line'}
 const footer=add('footer','Ochiq Mahalla · SOATO (CC BY 4.0) · Giga · © OpenStreetMap contributors (2026-12-01) · WorldPop');
 const link=add('a',tx('Interaktiv xaritani ochish','Открыть интерактивную карту','Open interactive map'),footer);link.href=url.href;
}
