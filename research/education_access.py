"""Stage 13.6: modeled school/preschool network accessibility, age-specific weights.
OpenStreetMap contributors, Geofabrik; Giga; WorldPop R2025A; pinned SOATO.
Research only. Missing destinations, roads, origins or boundaries are not absence.
"""
import os,sys,math,csv,json,hashlib,pathlib,gzip,base64,urllib.request,subprocess
from collections import defaultdict,Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timezone
import numpy as np
import rasterio
from rasterio.features import rasterize
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from shapely.geometry import shape,box
from shapely.strtree import STRtree
import osmium
from siat_update import download,parse
OUT=pathlib.Path("access_audit");OUT.mkdir(exist_ok=True)
TMP=pathlib.Path("access_inputs");TMP.mkdir(exist_ok=True)
report={"mode":"research_only","created_at":datetime.now(timezone.utc).isoformat(),"scope":"mapped-facility access, not access to all operating facilities","sources":{}}
def write(name,rows):
    with (OUT/name).open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
def checkpoint():
    (OUT/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
    print(json.dumps(report,ensure_ascii=False),flush=True)
def get(url,path,limit=250_000_000):
    sha=hashlib.sha256();size=0
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla research"}),timeout=120) as r,path.open("wb") as f:
        actual=r.geturl();stamp=r.headers.get("Last-Modified")
        while b:=r.read(1024*1024):
            size+=len(b)
            if size>limit:raise ValueError("size limit")
            sha.update(b);f.write(b)
    return dict(url=actual,sha256=sha.hexdigest(),bytes=size,last_modified=stamp)
def xyz(lon,lat):
    lon,lat=np.radians(lon),np.radians(lat)
    return 6371008.8*np.column_stack((np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)))
def arc(chord):
    return 2*6371008.8*np.arcsin(np.minimum(1.,np.asarray(chord)/(2*6371008.8)))
def load(name):
    p=pathlib.Path("web/"+name+".b64");raw=p.read_bytes()
    r=json.loads(gzip.decompress(base64.b64decode(raw)))
    a=np.asarray([[float(x[0]),float(x[1])] for x in r])
    # Existing assets use either lon/lat or lat/lon; verify dataset-wide ordering.
    if np.all((a[:,0]>=37.1)&(a[:,0]<=45.7)&(a[:,1]>=55.9)&(a[:,1]<=73.3)):a=a[:,::-1]
    assert np.all((a[:,0]>=55.9)&(a[:,0]<=73.3)&(a[:,1]>=37.1)&(a[:,1]<=45.7))
    unique=np.unique(a,axis=0)
    report["sources"][name]=dict(records=len(a),distinct_points=len(unique),sha256=hashlib.sha256(raw).hexdigest())
    return unique
sites={"school":load("giga-profiles"),"preschool":load("preschools")}
assert len(sites["school"])==10334 and len(sites["preschool"])==2223
# WorldPop: ages 3–5 = 2/4 of 1–4 + 1/5 of 5–9;
# ages 7–13 = 3/5 of 5–9 + 4/5 of 10–14.
bands=[f"uzb_{s}_{a}_2026_CN_100m_R2025A_v1.tif" for s in ("m","f") for a in ("01","05","10")]
root="https://data.worldpop.org/GIS/AgeSex_structures/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/"
road_url="https://download.geofabrik.de/asia/uzbekistan-latest.osm.pbf"
jobs=[(root+n,TMP/n) for n in bands]+[(road_url,TMP/"uzbekistan.osm.pbf")]
with ThreadPoolExecutor(max_workers=7) as pool:
    manifests=list(pool.map(lambda pair:get(*pair),jobs))
report["sources"]["worldpop"]=manifests[:-1];report["sources"]["osm_network"]=manifests[-1]
print("Downloaded all age rasters and road extract",flush=True)
# Existing pinned boundary generator.
subprocess.run([sys.executable,"prepare_boundaries.py"],check=True)
ids=[];geoms=[];district=[];names=[]
for p in sorted(pathlib.Path("web/boundaries").glob("*.json")):
    if p.name=="extents.json":continue
    for f in json.loads(p.read_text())["features"]:
        g=shape(f["geometry"]);assert g.is_valid and not g.is_empty
        ids.append(str(f["properties"]["id"]));geoms.append(g);district.append(p.stem.replace("_","+"));names.append(f["properties"]["name"])
assert len(ids)==9471==len(set(ids))
tree=STRtree(geoms)
# Construct road graph from OSM node IDs, preserving grade separation and shared junction topology.
roads=set("primary secondary tertiary unclassified residential living_street service pedestrian track footway path steps cycleway primary_link secondary_link tertiary_link road".split())
class Ways(osmium.SimpleHandler):
    def __init__(self):
        super().__init__();self.index={};self.xy=[];self.edges=[];self.nways=0;self.invalid=0
    def way(self,w):
        t=w.tags;h=t.get("highway","")
        if h not in roads or t.get("construction") or t.get("area")=="yes":return
        foot=t.get("foot","")
        if foot in ("no","private","use_sidepath") or t.get("access") in ("no","private") and foot not in ("yes","designated","permissive"):return
        if any(not n.location.valid() for n in w.nodes):self.invalid+=1;return
        self.nways+=1;seq=[]
        for n in w.nodes:
            i=self.index.get(n.ref)
            if i is None:
                i=len(self.xy);self.index[n.ref]=i;self.xy.append((n.location.lon,n.location.lat))
            seq.append(i)
        direction=t.get("oneway:foot","")
        for a,b in zip(seq,seq[1:]):
            if a==b:continue
            if direction!="-1":self.edges.append((a,b))
            if direction not in ("yes","1","true"):self.edges.append((b,a))
handler=Ways();handler.apply_file(str(TMP/"uzbekistan.osm.pbf"),locations=True,idx="flex_mem")
N=len(handler.xy);assert N>100000 and handler.nways>10000
nodes=np.asarray(handler.xy,dtype=float);edges=np.asarray(handler.edges,dtype=np.int64);ways=handler.nways;invalid=handler.invalid
del handler
edges=np.unique(edges,axis=0);node_xyz=xyz(nodes[:,0],nodes[:,1]);del nodes
a,b=edges.T;length=np.maximum(arc(np.linalg.norm(node_xyz[a]-node_xyz[b],axis=1)),.001)
assert np.isfinite(length).all()
# Reverse graph for multi-source distance TO destination, including one-way foot links.
graph=coo_matrix((length,(b,a)),shape=(N+1,N+1)).tocsr()
report["network"]={"nodes":N,"directed_edges":len(edges),"included_ways":ways,"invalid_ways_skipped":invalid,"snap_threshold_m":250,"note":"Pedestrian-tag filters; no turn restrictions, barrier node validation or crossing safety; endpoint connectors are straight-line approximations."}
del edges,a,b,length
print("Road graph built",report["network"],flush=True)
ntree=cKDTree(node_xyz)
distances={};strees={}
for k,s in sites.items():
    p=xyz(s[:,0],s[:,1]);strees[k]=cKDTree(p)
    off,ns=ntree.query(p,workers=-1);off=arc(off)
    src={}
    for d,i in zip(off,ns):
        if d<=250:src[int(i)]=min(float(d),src.get(int(i),float("inf")))
    assert src
    super_edges=coo_matrix((np.maximum(.0001,list(src.values())),(np.full(len(src),N),list(src))),shape=graph.shape).tocsr()
    distances[k]=dijkstra(graph+super_edges,indices=N)[:N]
    report["network"][k]={"destinations":len(s),"snapped_points":int((off<=250).sum()),"distinct_snap_nodes":len(src)}
    print("Destination routes",k,report["network"][k],flush=True)
del graph
# Aggregate only uniquely assigned pixel centres, hold overlapping/unassigned population separately.
# This deliberately differs from the fractional demographic calibration: no duplicate origins.
K=len(ids)
acc={k:{m:np.zeros(K+1) for m in ["weight","routed","near500","near1000","near2000","straight500","straight1000","straight2000","weighted_distance","weighted_straight","snap_fail","disconnected"]} for k in sites}
unassigned={k:dict(outside=0.,overlap=0.,missing_age_cells=0,raw_weight=0.) for k in sites}
from contextlib import ExitStack
with ExitStack() as stack:
    ds=[stack.enter_context(rasterio.open(TMP/n)) for n in bands]
    d=ds[0];assert all((s.shape,s.transform,s.crs)==(d.shape,d.transform,d.crs) for s in ds)
    assert d.crs.to_epsg()==4326
    from rasterio.windows import Window,bounds,transform
    from rasterio.enums import MergeAlg
    for y in range(0,d.height,512):
        for x in range(0,d.width,512):
            win=Window(x,y,min(512,d.width-x),min(512,d.height-y))
            ras=[s.read(1,window=win,masked=True) for s in ds]
            raw=[np.asarray(v.data,dtype=np.float64) for v in ras]
            valid=[~np.ma.getmaskarray(v)&np.isfinite(a)&(a>=0) for v,a in zip(ras,raw)]
            if not any(v.any() for v in valid):continue
            pvalid=valid[0]&valid[1]&valid[3]&valid[4]
            svalid=valid[1]&valid[2]&valid[4]&valid[5]
            pw=np.where(pvalid,.5*(raw[0]+raw[3])+.2*(raw[1]+raw[4]),0)
            sw=np.where(svalid,.6*(raw[1]+raw[4])+.8*(raw[2]+raw[5]),0)
            positive=(pw>0)|(sw>0)
            if not positive.any():continue
            transform_win=transform(win,d.transform);shp=(int(win.height),int(win.width))
            cand=tree.query(box(*bounds(win,d.transform)),predicate="intersects")
            if len(cand):
                count=rasterize([(geoms[i],1) for i in cand],out_shape=shp,transform=transform_win,fill=0,dtype="uint16",merge_alg=MergeAlg.add)
                labels=rasterize([(geoms[i],int(i)+1) for i in cand],out_shape=shp,transform=transform_win,fill=0,dtype="int32")
            else:
                count=np.zeros(shp,dtype="uint16");labels=np.zeros(shp,dtype="int32")
            yy,xx=np.where(positive&(count==1))
            for k,w,v in [("preschool",pw,pvalid),("school",sw,svalid)]:
                u=unassigned[k];u["raw_weight"]+=float(w.sum());u["outside"]+=float(w[count==0].sum());u["overlap"]+=float(w[count>1].sum());u["missing_age_cells"]+=int((np.logical_or.reduce(valid)&~v).sum())
            if not len(yy):continue
            lab=labels[yy,xx];assert np.all(lab>0)
            lon,lat=d.transform*(xx+x+.5,yy+y+.5);pos=xyz(lon,lat)
            offset,node=ntree.query(pos,workers=1);offset=arc(offset)
            for k,w in [("preschool",pw),("school",sw)]:
                weight=w[yy,xx];route=offset+distances[k][node];direct=arc(strees[k].query(pos,workers=1)[0])
                ok=(offset<=250)&np.isfinite(route)
                # Route with connector distances cannot be shorter than direct distance beyond numeric tolerance.
                assert np.all(route[ok]+.1>=direct[ok])
                arr=acc[k]
                def add(m,mask,vals=weight):arr[m][:]+=np.bincount(lab[mask],weights=vals[mask],minlength=K+1)
                all_=np.ones(len(lab),bool);add("weight",all_);add("routed",ok)
                add("snap_fail",offset>250);add("disconnected",(offset<=250)&~np.isfinite(route))
                for limit in (500,1000,2000):
                    add("near"+str(limit),ok&(route<=limit));add("straight"+str(limit),direct<=limit)
                add("weighted_distance",ok,np.where(ok,route,0)*weight);add("weighted_straight",all_,direct*weight)
        print("Processed raster row",y,flush=True)
# Join official ages 3–5 and 7–13 district totals to unique-pixel demographic weights.
# Calibrate only represented districts, but explicitly disclose coverage loss.
official={}
for k,sid in [("preschool","2838"),("school","2837")]:
    raw,url,_=download(sid);codes,years,obs,labels,digest=parse(raw,1,k)
    official[k]={c:int(float(v)) for c,t,v in obs if t=="2026"}
    report["sources"]["siat_"+k]={"url":url,"normalized_sha256":digest,"national":official[k]["1700"],"year":2026}
groups=defaultdict(list)
for i,c in enumerate(district,1):groups[c].append(i)
out=[];dsout=[];report["results"]={}
def pct(v,d):return round(100*v/d,4) if d>0 else None
for k,ar in acc.items():
    raw_total=ar["weight"].sum()
    u=unassigned[k];assert abs(raw_total+u["outside"]+u["overlap"]-u["raw_weight"])<1e-5*max(1,u["raw_weight"])
    assert np.allclose(ar["routed"]+ar["snap_fail"]+ar["disconnected"],ar["weight"],rtol=1e-8,atol=1e-6)
    assert np.all(ar["near500"]<=ar["near1000"]+1e-8) and np.all(ar["near1000"]<=ar["near2000"]+1e-8) and np.all(ar["near2000"]<=ar["routed"]+1e-8)
    for i in range(1,K+1):
        w=ar["weight"][i];r=ar["routed"][i]
        out.append(dict(mahalla_id=ids[i-1],district_code=district[i-1],mahalla=names[i-1],facility=k,raw_age_proxy_weight=round(w,6),routable_weight=round(r,6),route_coverage_pct=pct(r,w),within_500m_routed_pct=pct(ar["near500"][i],r),within_1km_routed_pct=pct(ar["near1000"][i],r),within_2km_routed_pct=pct(ar["near2000"][i],r),within_1km_all_assigned_lower_pct=pct(ar["near1000"][i],w),straight_within_1km_pct=pct(ar["straight1000"][i],w),mean_route_m=round(ar["weighted_distance"][i]/r,2) if r>0 else None,mean_straight_m=round(ar["weighted_straight"][i]/w,2) if w>0 else None,quality="no_origin_weight" if w<=0 else "low_route_coverage" if r/w<.8 else "conditional"))
    sums={m:float(a.sum()) for m,a in ar.items()}
    for c,ii in groups.items():
        w=float(ar["weight"][ii].sum());r=float(ar["routed"][ii].sum())
        target=sum(official[k][p] for p in c.split("+")) if all(p in official[k] for p in c.split("+")) else None
        dsout.append(dict(district_code=c,facility=k,official_age_group_population=target,raw_assigned_age_weight=round(w,6),route_coverage_pct=pct(r,w),within_1km_routed_pct=pct(ar["near1000"][ii].sum(),r),within_1km_all_assigned_lower_pct=pct(ar["near1000"][ii].sum(),w),straight_within_1km_pct=pct(ar["straight1000"][ii].sum(),w)))
    report["results"][k]={"age_group":"3–5" if k=="preschool" else "7–13","assigned_proxy_weight":raw_total,"unassigned":u,"positive_origin_mahallas":int((ar["weight"]>0).sum()),"mahallas_80pct_route_coverage":int(((ar["weight"]>0)&(ar["routed"]>=.8*ar["weight"])).sum()),"route_coverage_pct":pct(sums["routed"],raw_total),"within_500m_routed_pct":pct(sums["near500"],sums["routed"]),"within_1km_routed_pct":pct(sums["near1000"],sums["routed"]),"within_2km_routed_pct":pct(sums["near2000"],sums["routed"]),"within_1km_all_assigned_lower_pct":pct(sums["near1000"],raw_total),"straight_within_1km_pct":pct(sums["straight1000"],raw_total),"mean_route_m":sums["weighted_distance"]/sums["routed"] if sums["routed"] else None}
write("mahalla_accessibility.csv",out);write("district_accessibility.csv",dsout)
assert len(out)==18942 and len(dsout)==410
report["limitations"]=["Mapped destination inventory incomplete; in particular preschool points are sparse. No lack-of-service inference.","Model-based child spatial weights, reconstructed from broad age bins; accessibility shares use raw unique-cell weights, not calibrated child counts.","Pixel centres and straight-line snap connectors up to 250m, not observed household routes or verified gates.","OSM road/tag completeness and walking safety not verified; no crossing/barrier node or turn restrictions.","Unassigned and overlapping population reported, not silently allocated; district counts are context only.","Thresholds 500m/1km/2km are analytical, not legal standards.","No capacity, enrolment or waiting-list indicators. No production publication."]
report["status"]="computed_research_only";checkpoint()
