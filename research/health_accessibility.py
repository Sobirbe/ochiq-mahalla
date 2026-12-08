"""Stage 13.7: population-weighted walking access to mapped health facilities, research only.

Same method as Stage 13.6 (research/education_accessibility.py): WorldPop 2026 100 m population, OpenStreetMap
walking network, nearest-facility routes with a 250 m connector. Facilities are taken from the same OSM extract:
primary care = amenity clinic/doctors or healthcare clinic/doctor/centre (including family polyclinics, QVP/SVP);
hospitals = amenity/healthcare hospital. Nodes and the centre of mapped buildings (ways) are used.
"""
import os,io,sys,csv,json,gzip,base64,hashlib,math,pathlib,urllib.request,zipfile
from collections import defaultdict,Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from datetime import datetime,timezone
import numpy as np, rasterio, osmium, shapely
from rasterio.features import rasterize
from rasterio.enums import MergeAlg
from rasterio.windows import bounds as winbounds, transform as wintransform, Window
from shapely.geometry import shape,box
from shapely.strtree import STRtree
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
OUT=pathlib.Path("health_audit");OUT.mkdir(exist_ok=True)
TMP=pathlib.Path("inputs");TMP.mkdir(exist_ok=True)
R=6371008.8
LIMIT=250.
THRESH=(1000,2000,5000)
manifest={}
def download(key,url,limit=500_000_000):
    p=TMP/key;sha=hashlib.sha256();size=0
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla health accessibility research"}),timeout=90) as response,p.open("wb") as f:
        while True:
            b=response.read(1024*1024)
            if not b:break
            size+=len(b)
            if size>limit:raise ValueError("download exceeds limit")
            sha.update(b);f.write(b)
        m=dict(url=response.geturl(),bytes=size,sha256=sha.hexdigest(),last_modified=response.headers.get("Last-Modified"))
    assert size>0
    manifest[key]=m;print("Downloaded",key,size,flush=True);return p
def xyz(lon,lat):
    lo=np.radians(lon);la=np.radians(lat);cl=np.cos(la)
    return R*np.column_stack((cl*np.cos(lo),cl*np.sin(lo),np.sin(la)))
def arc(chord):
    return 2*R*np.arcsin(np.clip(np.asarray(chord)/(2*R),0,1))
def write(name,rows):
    with (OUT/name).open("w",encoding="utf-8",newline="") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
def head_ok(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url,method="HEAD",headers={"User-Agent":"OchiqMahalla"}),timeout=60) as r:return r.status==200
    except Exception as e:
        print("HEAD failed",url,e,flush=True);return False
# Total population 2026 (WorldPop Global2 R2025A, constrained 100 m). If the single total grid is not published,
# fall back to summing the age-sex grids of the same release.
POP_CANDIDATES=["https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/uzb_pop_2026_CN_100m_R2025A_v1.tif",
                "https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/uzb_pop_2026_CN_100m_R2025A_v1.0.tif"]
agesex="https://data.worldpop.org/GIS/AgeSex_structures/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/"
total=next((u for u in POP_CANDIDATES if head_ok(u)),None)
if total:
    names=["population.tif"];urls={"population.tif":total}
else:
    ages=["00","01"]+[f"{a:02d}" for a in range(5,95,5)]
    names=[];urls={}
    for a in ages:
        for sx in ("m","f"):
            u=agesex+f"uzb_{sx}_{a}_2026_CN_100m_R2025A_v1.tif"
            if a in ("00","01","05") or head_ok(u):names.append(u.rsplit("/",1)[1]);urls[names[-1]]=u
    assert len(names)>=30,names
print("Population inputs",len(names),names[:3],flush=True)
boundary_rev="57b7cf0b79360e37fc6e34567146b7955b1263f9"
requests=[(n,urls[n]) for n in names]+[("uzbekistan.osm.pbf","https://download.geofabrik.de/asia/uzbekistan-latest.osm.pbf"),("boundaries.zip",f"https://codeload.github.com/pdlpad/SOATO/zip/{boundary_rev}")]
with ThreadPoolExecutor(max_workers=5) as pool:paths=dict(zip([n for n,u in requests],pool.map(lambda item:download(*item),requests)))
(OUT/"input_manifest.json").write_text(json.dumps(manifest,indent=2))
# Use the existing project directory to verify exactly the same 9,471 spatial keys.
directory={};regnames=json.loads(pathlib.Path("web/directory/regions.json").read_text())
for i,reg in enumerate(regnames):
    for code,(district,mm) in json.loads(pathlib.Path(f"web/directory/{i}.json").read_text()).items():
        for mid,name in mm:
            assert mid not in directory
            directory[str(mid)]=(reg,code,district,name)
assert len(directory)==9471
ids=sorted(directory);ix={i:k+1 for k,i in enumerate(ids)}
geom=[None]*len(ids);repairs=0
with zipfile.ZipFile(paths["boundaries.zip"]) as z:
    for p in z.namelist():
        if "/data/polygons/" not in p or not p.endswith(".geojson"):continue
        for f in json.loads(z.read(p))["features"]:
            i=str(f["properties"]["mahalla_id"]);assert i in ix and geom[ix[i]-1] is None
            assert str(f["properties"]["district_soato"])==directory[i][1]
            g=shape(f["geometry"])
            if not g.is_valid:g=shapely.make_valid(g);repairs+=1
            assert not g.is_empty
            geom[ix[i]-1]=g
assert all(g is not None for g in geom)
st=STRtree(geom)
print("Boundary count",len(geom),"repaired",repairs,flush=True)
# OSM topology uses node identifiers, not geometric intersection of separate ways.
allowed=set("trunk primary secondary tertiary unclassified residential living_street service pedestrian track footway path steps cycleway trunk_link primary_link secondary_link tertiary_link road".split())
deny={"no","private","customers","delivery","permit","use_sidepath"}
yes={"yes","designated","permissive","official"}
class Roads(osmium.SimpleHandler):
    def __init__(self):
        super().__init__();self.nodes={};self.lon=[];self.lat=[];self.a=[];self.b=[];self.ways=0;self.skipped=0;self.blocked=set()
    def node(self,n):
        if n.tags.get("foot") in deny or (n.tags.get("access") in deny and n.tags.get("foot") not in yes):self.blocked.add(n.id)
    def way(self,w):
        tags=w.tags
        if tags.get("highway") not in allowed or tags.get("area")=="yes":return
        if tags.get("foot") in deny or (tags.get("access") in deny and tags.get("foot") not in yes):return
        if tags.get("motorroad")=="yes" and tags.get("foot") not in yes:return
        self.ways+=1;prev=None
        for n in w.nodes:
            if n.ref in self.blocked or not n.location.valid():
                prev=None;self.skipped+=1;continue
            j=self.nodes.get(n.ref)
            if j is None:
                j=len(self.lon);self.nodes[n.ref]=j;self.lon.append(n.lon);self.lat.append(n.lat)
            if prev is not None and prev!=j:self.a.append(min(prev,j));self.b.append(max(prev,j))
            prev=j
road=Roads();road.apply_file(str(paths["uzbekistan.osm.pbf"]),locations=True,idx="flex_mem")
nodes=xyz(np.array(road.lon),np.array(road.lat));N=len(nodes)
assert N>100000 and N<2**32
packed=np.unique(np.asarray(road.a,dtype=np.uint64)*np.uint64(N)+np.asarray(road.b,dtype=np.uint64))
a=(packed//N).astype(np.int32);b=(packed%N).astype(np.int32)
length=np.maximum(1e-4,arc(np.linalg.norm(nodes[a]-nodes[b],axis=1)))
graph=coo_matrix((np.r_[length,length],(np.r_[a,b],np.r_[b,a])),shape=(N,N)).tocsr()
network_info=dict(nodes=N,edges=len(a),walkable_ways=road.ways,blocked_or_invalid_way_nodes=road.skipped,explicit_blocked_nodes=len(road.blocked))
del road,packed
tree=cKDTree(nodes)
print("Network",network_info,flush=True)
class Health(osmium.SimpleHandler):
    """Health facilities: nodes, and the mean position of mapped buildings (closed ways)."""
    def __init__(self):
        super().__init__();self.pts={"primary":[],"hospital":[]}
    def kind(self,tags):
        a,hc=tags.get("amenity"),tags.get("healthcare")
        if a=="hospital" or hc=="hospital":return "hospital"
        if a in ("clinic","doctors") or hc in ("clinic","doctor","centre"):return "primary"
        return None
    def node(self,n):
        k=self.kind(n.tags)
        if k and n.location.valid():self.pts[k].append((n.lat,n.lon))
    def way(self,w):
        k=self.kind(w.tags)
        if not k:return
        ll=[(x.lat,x.lon) for x in w.nodes if x.location.valid()]
        if ll:self.pts[k].append((sum(p[0] for p in ll)/len(ll),sum(p[1] for p in ll)/len(ll)))
health=Health();health.apply_file(str(paths["uzbekistan.osm.pbf"]),locations=True,idx="flex_mem")
print("Health facility points",{k:len(v) for k,v in health.pts.items()},flush=True)
with (OUT/"facility_points.csv").open("w",encoding="utf-8",newline="") as f:
    w=csv.writer(f);w.writerow(["facility_type","lat","lon"])
    for k,v in health.pts.items():
        for la,lo in v:w.writerow([k,round(la,6),round(lo,6)])
def facility_points(kind):
    pts=[(p[1],p[0]) for p in health.pts[kind] if 37.1<=p[0]<=45.7 and 55.9<=p[1]<=73.3]  # (lon, lat), as xyz() expects
    coords=np.unique(np.round(np.array(pts),6),axis=0)
    assert len(coords)>50,(kind,len(coords))
    return coords,dict(records=len(health.pts[kind]),unique_coordinates=len(coords),
                       sha256=hashlib.sha256(coords.tobytes()).hexdigest(),source="OpenStreetMap (Geofabrik extract), amenity/healthcare tags")
fac={};route={};ftrees={}
for kind in ("primary","hospital"):
    coords,info=facility_points(kind);fxyz=xyz(coords[:,0],coords[:,1]);ftrees[kind]=cKDTree(fxyz)
    off,sn=tree.query(fxyz,workers=2);off=arc(off)
    ok=off<=LIMIT
    source={}
    for d,i in zip(off[ok],sn[ok]):source[int(i)]=min(float(d),source.get(int(i),math.inf))
    print(kind,"source nodes",len(source),"of",len(coords),flush=True)
    assert len(source)>50
    # Directed super-source with connector cost. Graph edges retain bidirectional foot travel.
    rr,cc=graph.nonzero()
    ext=coo_matrix((np.r_[graph[rr,cc].A1,np.maximum(1e-5,list(source.values()))],(np.r_[rr,np.full(len(source),N)],np.r_[cc,list(source)])),shape=(N+1,N+1)).tocsr()
    route[kind]=dijkstra(ext,directed=True,indices=N)[:N];del ext,rr,cc
    info.update(snapped_coordinate_locations=int(ok.sum()),source_nodes=len(source),reachable_network_nodes=int(np.isfinite(route[kind]).sum()),snap_limit_m=LIMIT)
    fac[kind]=info;print(kind,info,flush=True)
# Synthetic graph check with two source costs verifies shortest distance semantics.
toy=coo_matrix(([10.,10.,4.,8.],([0,1,2,2],[1,0,0,1])),shape=(3,3)).tocsr()
assert np.allclose(dijkstra(toy,directed=True,indices=2)[:2],[4.,8.])
# Weighted pixel-centre assignment; exclude all overlaps instead of arbitrarily assigning them.
# Use block windows rather than materialize the whole national raster.
K=len(ids)+1
fields=["assigned_proxy","routed_proxy","unrouted_proxy","straight_sum_m","route_sum_m"]+[f"straight_within_{t}" for t in THRESH]+[f"route_within_{t}" for t in THRESH]
totals={k:{f:np.zeros(K,dtype=np.float64) for f in fields} for k in fac}
national={k:Counter() for k in fac}
def add(k,f,l,w):
    totals[k][f]+=np.bincount(l,weights=w,minlength=K)
with ExitStack() as stack:
    ds=[stack.enter_context(rasterio.open(paths[n])) for n in names]
    ref=ds[0]
    assert all((s.crs.to_epsg(),s.shape,s.transform)==(4326,ref.shape,ref.transform) for s in ds)
    assert all(s.scales[0]==1 and s.offsets[0]==0 for s in ds)
    tiles=0
    for top in range(0,ref.height,512):
        for left in range(0,ref.width,512):
            win=Window(left,top,min(512,ref.width-left),min(512,ref.height-top))
            bands=[s.read(1,window=win,masked=True) for s in ds]
            vals=[np.asarray(v.data,dtype=np.float64) for v in bands]
            valid=[~np.ma.getmaskarray(v)&np.isfinite(x)&(x>=0) for v,x in zip(bands,vals)]
            # Total population: one grid, or the sum of all age-sex grids (every band must be valid).
            ok_all=np.logical_and.reduce(valid)
            pop=np.where(ok_all,np.sum(vals,axis=0),0.)
            child={"primary":pop,"hospital":pop}
            occupied=pop>0
            if not occupied.any():continue
            inds=st.query(box(*winbounds(win,ref.transform)),predicate="intersects")
            if len(inds):
                pairs=[(geom[i],int(i)+1) for i in inds]
                tr=wintransform(win,ref.transform)
                labels=rasterize(pairs,out_shape=occupied.shape,transform=tr,fill=0,dtype="int32")
                overlaps=rasterize([(g,1) for g,i in pairs],out_shape=occupied.shape,transform=tr,fill=0,dtype="uint16",merge_alg=MergeAlg.add)
            else:
                labels=np.zeros(occupied.shape,dtype=np.int32);overlaps=np.zeros(occupied.shape,dtype=np.uint16)
            for k,w in child.items():
                national[k]["raw_proxy"]+=float(w.sum())
                national[k]["overlap_proxy"]+=float(w[overlaps>1].sum())
                national[k]["outside_proxy"]+=float(w[overlaps==0].sum())
            rr,cc=np.where(occupied&(overlaps==1)&(labels>0))
            if not len(rr):continue
            lon=ref.transform.c+(cc+left+.5)*ref.transform.a;lat=ref.transform.f+(rr+top+.5)*ref.transform.e
            x=xyz(lon,lat);offset,node=tree.query(x,workers=2);offset=arc(offset);lab=labels[rr,cc]
            for k,ww in child.items():
                w=ww[rr,cc];straight=arc(ftrees[k].query(x,workers=2)[0]);routed=route[k][node]+offset
                ok=(offset<=LIMIT)&np.isfinite(routed)
                assert np.all(routed[ok]+.02>=straight[ok]),"Network distance below straight-line distance"
                add(k,"assigned_proxy",lab,w);add(k,"routed_proxy",lab[ok],w[ok]);add(k,"unrouted_proxy",lab[~ok],w[~ok])
                add(k,"straight_sum_m",lab,w*straight);add(k,"route_sum_m",lab[ok],w[ok]*routed[ok])
                for t in THRESH:
                    add(k,f"straight_within_{t}",lab[straight<=t],w[straight<=t])
                    near=ok&(routed<=t);add(k,f"route_within_{t}",lab[near],w[near])
            tiles+=1
            if tiles%100==0:print("Populated unique-assignment tiles",tiles,flush=True)
def metrics(k,idxs):
    s={f:float(v[idxs].sum()) for f,v in totals[k].items()}
    a=s["assigned_proxy"];r=s["routed_proxy"]
    assert abs(a-r-s["unrouted_proxy"])<=max(1e-6,a*1e-10)
    assert all(s[f"route_within_{t}"]<=s[f"straight_within_{t}"]+1e-6 for t in THRESH)
    result={**{f:round(s[f],5) for f in ("assigned_proxy","routed_proxy","unrouted_proxy")},
        "routed_share_pct":round(100*r/a,3) if a>0 else None,
        "mean_straight_m":round(s["straight_sum_m"]/a,2) if a>0 else None,
        "mean_network_m_routed":round(s["route_sum_m"]/r,2) if r>0 else None}
    for t in THRESH:
        result[f"straight_within_{t}_pct"]=round(100*s[f"straight_within_{t}"]/a,3) if a>0 else None
        result[f"network_within_{t}_routed_pct"]=round(100*s[f"route_within_{t}"]/r,3) if r>0 else None
        result[f"network_within_{t}_assigned_pct"]=round(100*s[f"route_within_{t}"]/a,3) if a>0 else None
    result["screen_status"]="eligible_research" if a>0 and r/a>=.8 else "hold_low_routing_coverage" if a>0 else "hold_no_assigned_proxy"
    return result
rows=[];districts=defaultdict(list);regions=defaultdict(list)
for i in ids:
    reg,d,dist,name=directory[i];j=ix[i];districts[(reg,d,dist)].append(j);regions[reg].append(j)
    for k in fac:rows.append(dict(mahalla_id=i,region=reg,district_code=d,district=dist,mahalla=name,facility_type=k,**metrics(k,[j])))
write("mahalla_accessibility.csv",rows)
write("district_accessibility.csv",[dict(region=r,district_code=d,district=n,facility_type=k,**metrics(k,j)) for (r,d,n),j in sorted(districts.items()) for k in fac])
write("region_accessibility.csv",[dict(region=r,facility_type=k,**metrics(k,j)) for r,j in sorted(regions.items()) for k in fac])
summary={}
for k in fac:
    m=metrics(k,np.arange(1,K));a=m["assigned_proxy"]
    assert abs(a+national[k]["overlap_proxy"]+national[k]["outside_proxy"]-national[k]["raw_proxy"])<max(.01,national[k]["raw_proxy"]*1e-8)
    summary[k]={"national":m,"raw_grid_proxy":national[k]["raw_proxy"],"overlap_excluded_proxy":national[k]["overlap_proxy"],"outside_mapped_polygons_proxy":national[k]["outside_proxy"],"status_counts":dict(Counter(r["screen_status"] for r in rows if r["facility_type"]==k))}
report=dict(checked_at=datetime.now(timezone.utc).isoformat(),boundary_revision=boundary_rev,mahallas=len(ids),district_groups=len(districts),boundary_repairs=repairs,network=network_info,facilities=fac,summary=summary,manifest=manifest,limitations=["Geofabrik OSM network and existing mapped facility points; not verified entrance positions or current operation.","Total population is the WorldPop 2026 constrained 100 m grid (raw counts), not official population.","Overlapping pixel centres and unmapped areas are excluded and quantified; no allocation to arbitrary polygons.","250m nearest node connector approximation; no crossing or sidewalk safety verification, turn restrictions, slope or actual gates; no time estimates.","Unrouted population remains explicit; assigned-share indicator counts only routed points within threshold, not a claim that others lack access.","OpenStreetMap health facility inventory is incomplete and mixes public and private providers; ownership, opening hours and services are not verified.","80% routing coverage screen is a research threshold, not a validated standard."])
(OUT/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
print(json.dumps(report,indent=2,ensure_ascii=False),flush=True)
