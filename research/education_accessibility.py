"""Stage 13.6: age-weighted accessibility to mapped educational sites, research only."""
import csv,json,hashlib,urllib.request,pathlib,base64,gzip,math,subprocess,sys
from array import array
from collections import defaultdict,Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.enums import MergeAlg
from rasterio.windows import bounds as window_bounds
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
import geopandas as gpd
import pandas as pd
from shapely.geometry import box
import osmium
OUT=pathlib.Path("access_audit");OUT.mkdir(exist_ok=True)
TMP=pathlib.Path("access_inputs");TMP.mkdir(exist_ok=True)
R=6371008.8
THRESHOLDS=(500,1000,2000)
SNAP=250
report={"release_status":"research_only","model":"pedestrian-permitted OSM network, nearest-node connectors; no verified entrances","thresholds_m":THRESHOLDS,"snap_max_m":SNAP,"sources":{}}
def get(url,path,limit=300_000_000):
    sha=hashlib.sha256();size=0
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla education accessibility research"}),timeout=120) as r:
        meta={"url":r.geturl(),"last_modified":r.headers.get("Last-Modified")}
        with path.open("wb") as f:
            while True:
                b=r.read(1024*1024)
                if not b:break
                size+=len(b)
                if size>limit:raise ValueError("download too large")
                sha.update(b);f.write(b)
    if size<=0:raise ValueError("empty download")
    meta.update(bytes=size,sha256=sha.hexdigest());return meta
def write(name,rr):
    assert rr
    with (OUT/name).open("w",encoding="utf-8",newline="") as f:
        w=csv.DictWriter(f,fieldnames=list(rr[0]));w.writeheader();w.writerows(rr)
def xyz(lon,lat):
    l=np.deg2rad(lon);p=np.deg2rad(lat);c=np.cos(p)
    return np.column_stack((c*np.cos(l),c*np.sin(l),np.sin(p)))
def meters(chord):return 2*R*np.arcsin(np.clip(chord*.5,0,1))
def readasset(name):
    p=pathlib.Path("web/"+name+".b64");raw=p.read_bytes()
    r=json.loads(gzip.decompress(base64.b64decode(raw)));coords=[]
    for row in r:
        a,b=map(float,row[:2])
        if 37.1<=a<=45.7 and 55.9<=b<=73.3:coords.append((b,a))
        elif 37.1<=b<=45.7 and 55.9<=a<=73.3:coords.append((a,b))
        else:raise ValueError("facility coordinate outside country bounding box")
    unique=np.array(sorted(set(coords)))
    report["sources"][name]={"sha256":hashlib.sha256(raw).hexdigest(),"records":len(r),"distinct_coordinate_pairs":len(unique),"limitation":"coordinate plausibility only; physical operating status not verified"}
    return unique
sites={"school":readasset("giga-profiles"),"preschool":readasset("preschools")}
assert report["sources"]["giga-profiles"]["records"]==10438
assert report["sources"]["preschools"]["records"]==2223
root="https://data.worldpop.org/GIS/AgeSex_structures/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/"
names=[f"uzb_{sex}_{a}_2026_CN_100m_R2025A_v1.tif" for a in ("01","05","10") for sex in ("m","f")]
pbf=TMP/"uzbekistan.osm.pbf"
tasks=[(n,root+n,TMP/n) for n in names]+[("osm_roads","https://download.geofabrik.de/asia/uzbekistan-latest.osm.pbf",pbf)]
def acquire(t):
    name,url,path=t;m=get(url,path);print("Downloaded",name,m,flush=True);return name,m
with ThreadPoolExecutor(max_workers=4) as pool:report["sources"].update(dict(pool.map(acquire,tasks)))
# Check same four rasters as corrected Stage 13.3 run.
expected={"uzb_m_01_2026_CN_100m_R2025A_v1.tif":"8a87c0079f9d18fa950501ad009796cf3db1b3fa298a440257ecba930981e462","uzb_f_01_2026_CN_100m_R2025A_v1.tif":"501dc45a36897894519ef0ab7ec295396c31f9a01ba7394cc293121e0922d3db","uzb_m_05_2026_CN_100m_R2025A_v1.tif":"1914a1e32cbe4946b632bddf1adb549c216c9c33e438114b555d6754050cac2f","uzb_f_05_2026_CN_100m_R2025A_v1.tif":"103d3989e6478e9176d4303a1fff14cfbf6ad03157130fb210d333b3b19a0bcd"}
assert all(report["sources"][n]["sha256"]==v for n,v in expected.items()),"2026 source revision differs; review needed"
# Road topology uses OSM node references, not geometrical line crossings.
allowed=set("primary secondary tertiary unclassified residential living_street service pedestrian track footway path steps cycleway primary_link secondary_link tertiary_link road".split())
explicit_yes={"yes","designated","permissive","official"}
class Roads(osmium.SimpleHandler):
    def __init__(self):
        super().__init__();self.idx={};self.lon=array("d");self.lat=array("d");self.u=array("I");self.v=array("I");self.count=Counter();self.blocked=set()
    def node(self,n):
        if n.tags.get("foot") in ("no","private") or (n.tags.get("access") in ("no","private") and n.tags.get("foot") not in explicit_yes):self.blocked.add(n.id)
    def way(self,w):
        h=w.tags.get("highway","");foot=w.tags.get("foot","");access=w.tags.get("access","")
        if h not in allowed and not(h in ("trunk","trunk_link") and foot in explicit_yes):return
        if foot in ("no","private","use_sidepath") or (access in ("no","private","customers","delivery") and foot not in explicit_yes):return
        if w.tags.get("motorroad")=="yes" and foot not in explicit_yes:return
        if w.tags.get("area")=="yes":return
        prev=None
        for n in w.nodes:
            if n.ref in self.blocked or not n.location.valid():
                prev=None;continue
            j=self.idx.get(n.ref)
            if j is None:
                j=len(self.lon);self.idx[n.ref]=j;self.lon.append(n.lon);self.lat.append(n.lat)
            if prev is not None and prev!=j:self.u.append(min(prev,j));self.v.append(max(prev,j))
            prev=j
        self.count[h]+=1
roads=Roads();roads.apply_file(str(pbf),locations=True,idx="flex_mem")
N=len(roads.lon);assert N>100000
nodes=xyz(np.asarray(roads.lon),np.asarray(roads.lat))
keys=np.asarray(roads.u,dtype=np.uint64)*N+np.asarray(roads.v,dtype=np.uint64)
keys=np.unique(keys)
u=(keys//N).astype(np.int32);v=(keys%N).astype(np.int32)
length=np.maximum(1e-6,meters(np.linalg.norm(nodes[u]-nodes[v],axis=1)))
report["road_graph"]={"nodes":N,"unique_edges":len(u),"length_km":float(length.sum()/1000),"way_counts":dict(roads.count),"excluded_access":"explicit no/private/customer/delivery (unless foot permitted); motorways; trunk unless explicitly foot allowed; tagged blocked nodes"}
print("Graph",report["road_graph"],flush=True)
del roads,keys
tree=cKDTree(nodes);routes={};facility_trees={}
for kind,coords in sites.items():
    fx=xyz(coords[:,0],coords[:,1]);facility_trees[kind]=cKDTree(fx)
    off,sn=tree.query(fx);off=meters(off)
    good=off<=SNAP
    src={}
    for j,d in zip(sn[good],off[good]):src[int(j)]=min(float(d),src.get(int(j),math.inf))
    assert src
    a=np.fromiter(src.keys(),dtype=np.int32);b=np.fromiter(src.values(),dtype=np.float64)
    graph=coo_matrix((np.r_[length,length,np.maximum(b,1e-6)],(np.r_[u,v,np.full(len(a),N,dtype=np.int32)],np.r_[v,u,a])),shape=(N+1,N+1)).tocsr()
    routes[kind]=dijkstra(graph,directed=True,indices=N)[:-1]
    report[kind+"_network"]={"distinct_site_coordinates":len(coords),"snapped_sites":int(good.sum()),"unique_source_nodes":len(src),"reachable_network_nodes":int(np.isfinite(routes[kind]).sum()),"median_site_snap_m":float(np.median(off))}
    print(kind,report[kind+"_network"],flush=True)
    del graph
del u,v,length,nodes
# Same pinned polygon source as the demographic model.
subprocess.run([sys.executable,"prepare_boundaries.py"],check=True)
frames=[]
for i in range(14):
    directory=json.loads(pathlib.Path(f"web/directory/{i}.json").read_text())
    for code,(dn,mm) in directory.items():
        p=pathlib.Path("web/boundaries")/(code.replace("+","_")+".json")
        g=gpd.read_file(p)[["id","geometry"]];g["district_code"]=code;frames.append(g)
shapes=gpd.GeoDataFrame(pd.concat(frames,ignore_index=True),crs=4326)
shapes["id"]=shapes["id"].astype(str);assert len(shapes)==9471 and shapes["id"].is_unique
shapes=shapes.sort_values("id").reset_index(drop=True)
bad=~shapes.geometry.is_valid
shapes.loc[bad,"geometry"]=shapes.loc[bad,"geometry"].make_valid()
report["boundary_repairs"]=int(bad.sum());sindex=shapes.sindex
# Weighted counts use only unambiguously assigned pixel centers. No missing/overlapping cell is zero.
K=len(shapes);cols=["assigned","routable","distance_sum","euclid_sum"]+[f"within_{t}" for t in THRESHOLDS]+[f"euclid_{t}" for t in THRESHOLDS]
totals={k:{s:np.zeros(K+1,dtype=np.float64) for s in cols} for k in sites}
coverage={k:Counter() for k in sites}
with ExitStack() as stack:
    ras=[stack.enter_context(rasterio.open(TMP/n)) for n in names]
    ref=ras[0]
    assert ref.crs.to_epsg()==4326
    assert all((s.shape,s.transform,s.crs)==(ref.shape,ref.transform,ref.crs) for s in ras)
    for j,(_,win) in enumerate(ref.block_windows(1)):
        arr=[s.read(1,window=win,masked=True) for s in ras]
        values=[np.asarray(a.data,dtype=np.float64) for a in arr]
        good=[~np.ma.getmaskarray(a)&np.isfinite(v)&(v>=0) for a,v in zip(arr,values)]
        pgood=np.logical_and.reduce(good[:4]);sgood=np.logical_and.reduce(good[2:])
        wp=np.where(pgood,.5*(values[0]+values[1])+.2*(values[2]+values[3]),0.)
        ws=np.where(sgood,.6*(values[2]+values[3])+.8*(values[4]+values[5]),0.)
        for k,w in (("preschool",wp),("school",ws)):
            coverage[k]["national_raw_proxy"]+=float(w.sum())
        if not np.any((wp>0)|(ws>0)):continue
        bounds=window_bounds(win,ref.transform)
        ix=sindex.query(box(*bounds),predicate="intersects")
        if not len(ix):continue
        geo=shapes.geometry.iloc[ix];trans=ref.window_transform(win);shape=wp.shape
        multiplicity=rasterize(((g,1) for g in geo),out_shape=shape,transform=trans,fill=0,dtype="uint16",merge_alg=MergeAlg.add)
        ids=rasterize(((g,int(i)+1) for i,g in zip(ix,geo)),out_shape=shape,transform=trans,fill=0,dtype="int32")
        for k,w in (("preschool",wp),("school",ws)):
            coverage[k]["overlap_proxy"]+=float(w[multiplicity>1].sum())
            coverage[k]["unique_assigned_proxy"]+=float(w[multiplicity==1].sum())
        take=(multiplicity==1)&((wp>0)|(ws>0))
        if not take.any():continue
        yy,xx=np.where(take);labels=ids[take];assert labels.min()>0
        lon,lat=trans*(xx+.5,yy+.5);q=xyz(lon,lat)
        off,node=tree.query(q);off=meters(off)
        for k,w in (("preschool",wp),("school",ws)):
            weights=w[take];dist=routes[k][node]+off
            straight=meters(facility_trees[k].query(q)[0])
            ok=(off<=SNAP)&np.isfinite(dist)
            assert not np.any(dist[ok]+.01<straight[ok]),"network distance shorter than spherical lower bound"
            def acc(s,weights2):totals[k][s]+=np.bincount(labels,weights=weights2,minlength=K+1)
            acc("assigned",weights);acc("routable",weights*ok)
            acc("distance_sum",weights*np.where(ok,dist,0));acc("euclid_sum",weights*straight)
            for t in THRESHOLDS:
                acc(f"within_{t}",weights*(ok&(dist<=t)))
                acc(f"euclid_{t}",weights*(straight<=t))
        if j%500==0:print("Raster blocks",j,flush=True)
# Indicators use raw age-band reconstruction, not an official child count.
def metrics(z):
    a=z["assigned"];r=z["routable"]
    d={"assigned_age_proxy":round(a,6),"routable_age_proxy":round(r,6),"routing_coverage_pct":round(100*r/a,4) if a>0 else None,"mean_network_m_routable":round(z["distance_sum"]/r,2) if r>0 else None,"mean_straight_line_m_assigned":round(z["euclid_sum"]/a,2) if a>0 else None}
    for t in THRESHOLDS:
        d[f"network_within_{t}_pct_routable"]=round(100*z[f"within_{t}"]/r,4) if r>0 else None
        d[f"network_within_{t}_pct_assigned_lower"]=round(100*z[f"within_{t}"]/a,4) if a>0 else None
        d[f"network_within_{t}_pct_assigned_upper"]=round(100*(z[f"within_{t}"]+a-r)/a,4) if a>0 else None
        d[f"straight_within_{t}_pct_assigned"]=round(100*z[f"euclid_{t}"]/a,4) if a>0 else None
    return d
rows=[];districts=[];report["results"]={}
for k,ts in totals.items():
    for i,row in shapes.iterrows():
        z={s:float(a[i+1]) for s,a in ts.items()}
        rows.append(dict(mahalla_id=row["id"],district_code=row["district_code"],facility_type=k,**metrics(z)))
    for d,indices in shapes.groupby("district_code").indices.items():
        z={s:float(a[np.asarray(indices)+1].sum()) for s,a in ts.items()}
        districts.append(dict(district_code=d,facility_type=k,**metrics(z)))
    z={s:float(a.sum()) for s,a in ts.items()}
    assert abs(z["assigned"]-coverage[k]["unique_assigned_proxy"])<1e-5*max(1,z["assigned"])
    assert 0<=z["routable"]<=z["assigned"]+1e-5
    for t in THRESHOLDS:assert 0<=z[f"within_{t}"]<=min(z["routable"],z[f"euclid_{t}"])+1e-5
    report["results"][k]={**metrics(z),"mahallas_with_assigned_weights":int((ts["assigned"]>0).sum()),"mahallas_with_routable_weights":int((ts["routable"]>0).sum()),"raw_grid_audit":dict(coverage[k]),"unassigned_or_overlap_proxy":float(coverage[k]["national_raw_proxy"]-coverage[k]["unique_assigned_proxy"])}
assert len(rows)==2*9471 and len(districts)==2*205
write("mahalla_accessibility.csv",rows);write("district_accessibility.csv",districts)
report["limitations"]=["School population proxy = 0.6 of age 5–9 plus 0.8 of age 10–14; preschool = 0.5 of age 1–4 plus 0.2 of age 5–9. Uniform within-band assumption. Raw modeled weights, not official counts.","School Giga and OSM preschool inventories incomplete; separate source vintages. Registration-only records not used as locations.","Assigned pixels use exclusive center-in-polygon rule; overlaps and unassigned weights reported separately; no interpolation.","Nearest-node straight connectors <=250m, not confirmed paths; barriers, entrances, road safety and terrain not fully represented.","Routes may cross administrative boundaries; no capacity, enrolment or queue indicators.","Lower/upper bounds address unroutable assigned origins only, not missing facilities or modeling error. No actual absence/shortage rankings."]
(OUT/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False));print(json.dumps(report,indent=2,ensure_ascii=False),flush=True)
