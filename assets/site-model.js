// One population grid and the same candidate search for map and printable proposals.
export async function populationModel(get){
 const [grid,schools,care]=await Promise.all(['grid/meta','atlas/schools','atlas/outpatient'].map(x=>get('/ochiq-mahalla/assets/'+x+'.json')));
 const tiles=new Set(grid.tiles),cache=new Map();
 const sites={school:schools.pts.map(p=>[p[1],p[0],p[5]]),clinic:care.map(p=>p.slice(0,3))};
 function tile(key){
  if(!cache.has(key))cache.set(key,fetch('/ochiq-mahalla/assets/grid/'+key+'.bin').then(async r=>{
   if(!r.ok)throw Error(key);
   const buf=await r.arrayBuffer();
   if(buf.byteLength!==28800)throw Error(key);
   return new DataView(buf)
  }).catch(e=>{cache.delete(key);throw e}));
  return cache.get(key)
 }
 const centre=(x,y,i)=>[grid.north-(y*120+Math.floor(i/120)+.5)*grid.dy,grid.west+(x*120+i%120+.5)*grid.dx];
 function population(data,i){
  const bits=data.getUint16(i*2,true),exp=bits>>10;
  if(exp>=31)throw Error('Invalid population cell');
  return exp?(1+(bits&1023)/1024)*2**(exp-15):bits*2**-24
 }
 // Only count WorldPop cell centres in the selected polygon, including holes and islands.
 function inside([y,x],polygons){
  return polygons.some(rings=>{
   let hit=false;
   for(const ring of rings){
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
     const [a,b]=ring[i],[c,d]=ring[j];
     if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))hit=!hit
    }
   }
   return hit
  })
 }

 const distance=(a,b)=>L.latLng(a).distanceTo(b);
 async function search(geometry,type,R,stale=()=>false){
   const box=L.geoJSON({type:"Feature",geometry,properties:{}}).getBounds(),polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
   const col=x=>Math.floor((x-grid.west)/(grid.dx*120)),line=y=>Math.floor((grid.north-y)/(grid.dy*120));
   const keys=[];
   for(let x=col(box.getWest());x<=col(box.getEast());x++)
    for(let y=line(box.getNorth());y<=line(box.getSouth());y++)
     if(tiles.has(x+'_'+y))keys.push([x,y]);
   if(keys.length>36)return {large:true};
   const cells=[];
   for(const [x,y] of keys){
    const data=await tile(x+'_'+y);
    if(stale())return;
    for(let i=0;i<14400;i++){
     const w=population(data,i);
     if(!w)continue;
     const p=centre(x,y,i);
     if(!box.contains(p)||!inside(p,polys))continue;
     cells.push({p,w})
    }
   }
   const sum=list=>list.reduce((n,c)=>n+c.w,0);
   const total=sum(cells);
   if(total<1)return {};
   const nearby=sites[type].filter(([y,x])=>y>=box.getSouth()-.06&&y<=box.getNorth()+.06&&x>=box.getWest()-.09&&x<=box.getEast()+.09);
   const outside=cells.filter(c=>!nearby.some(s=>distance(s,c.p)<=R));
   // Use the same baseline guard as the manual simulator for each candidate.
   const possible=cells.filter(c=>nearby.some(s=>distance(s,c.p)<=2*R));
   if(!possible.length)return {missing:true,box};
   const sample=Math.min(160,possible.length);
   const candidates=Array.from({length:sample},(_,i)=>{
    const [y,x]=possible[Math.floor((i+.5)*possible.length/sample)].p;
    return L.latLng(+y.toFixed(6),+x.toFixed(6))
   });
   async function best(pool){
    let winner=null,gain=0;
    for(let i=0;i<candidates.length;i++){
     if(i%16===0){await new Promise(resolve=>setTimeout(resolve,0));if(stale())return}
     const p=candidates[i],value=sum(pool.filter(c=>distance(c.p,p)<=R));
     if(value>gain){winner=p;gain=value}
    }
    return winner
   }
   const A=await best(outside);
   if(stale())return;
   const rest=A?outside.filter(c=>distance(c.p,A)>R):outside;
   const B=rest.length&&A?await best(rest):null;
   if(stale())return;
   const remaining=B?rest.filter(c=>distance(c.p,B)>R):rest;
   const n=sum(outside),a=n-sum(rest),both=n-sum(remaining);
   return {A,B,n,a,both,total,sample,possible,remaining,outside,sum,polys,box,nearby}
 }
 return {grid,tiles,sites,care,tile,centre,population,search}
}
 // Recompute from the full district before applying search, funding or paging.
 export function comparisons(data,clinic,index){
  const rows=data.rows;
  const groups=new Map(),facts=new Map();
  const median=a=>{
   if(a.length<3)return null;
   a.sort((a,b)=>a-b);
   return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
  };
  for(const r of rows){
   const [id,,code,pop]=r,sector=r[clinic?10:9],all=r[8];
   const reliable=!r[12]&&r[13];
   const rate=([n,k,v])=>reliable&&pop>0&&n>0&&n===k&&Number.isFinite(v)?v/pop:null;
   const count=!r[12]?data.priority[id][clinic?1:0]?.[index+1]??null:null;
   const f={count,rate:rate(all),sector:rate(sector),repeat:reliable&&sector[0]>=2,none:reliable&&!sector[0],empty:reliable&&!all[0]};
   facts.set(id,f);
   if(!groups.has(code))groups.set(code,[]);
   groups.get(code).push(f)
  }
  for(const group of groups.values()){
   const mid=median(group.map(f=>f.count).filter(Number.isFinite));
   const funded=median(group.map(f=>f.rate).filter(Number.isFinite));
   const rates=group.map(f=>f.sector).filter(Number.isFinite);
   const sectorMid=median(rates);
   for(const f of group){
    f.mid=mid;f.funded=funded;
    f.high=mid!=null&&f.count>mid;
    f.sectorMid=sectorMid;f.sectorN=rates.length;
    // Disjoint categories among above-median walking gaps. Missing links never count as zero.
    f.check=f.high&&f.none;
    f.uncertain=f.high&&!f.none&&(sectorMid==null||f.sector==null);
    if(f.high&&!f.none&&!f.uncertain){
     f.above=f.sector>sectorMid;
     f.below=f.sector<sectorMid;
     f.equal=f.sector===sectorMid
    }
    f.low=f.high&&f.rate!=null&&funded!=null&&f.rate<funded
   }
  }
  return facts
 }
