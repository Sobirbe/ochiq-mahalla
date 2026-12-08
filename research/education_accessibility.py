"""Stage 13.6: age-weighted accessibility to mapped education points, research only."""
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
OUT=pathlib.Path("accessibility_audit");OUT.mkdir(exist_ok=True)
TMP=pathlib.Path("inputs");TMP.mkdir(exist_ok=True)
R=6371008.8
LIMIT=250.
THRESH=(500,1000,2000)
SNAP=os.environ.get("SNAP","segment")  # facility connector: nearest road segment (default) or nearest node
manifest={}
def download(key,url,limit=500_000_000):
    p=TMP/key;sha=hashlib.sha256();size=0
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla education accessibility research"}),timeout=90) as response,p.open("wb") as f:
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
root="https://data.worldpop.org/GIS/AgeSex_structures/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/"
names=[f"uzb_{s}_{a}_2026_CN_100m_R2025A_v1.tif" for a in ("01","05","10") for s in ("m","f")]
boundary_rev="57b7cf0b79360e37fc6e34567146b7955b1263f9"
requests=[(n,root+n) for n in names]+[("uzbekistan.osm.pbf","https://download.geofabrik.de/asia/uzbekistan-latest.osm.pbf"),("boundaries.zip",f"https://codeload.github.com/pdlpad/SOATO/zip/{boundary_rev}")]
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
def facility_points(name):
    p=pathlib.Path("web/"+name+".b64");raw=p.read_bytes()
    records=json.loads(gzip.decompress(base64.b64decode(raw)))
    pts=[]
    for r in records:
        x,y=float(r[0]),float(r[1])
        if 37.1<=x<=45.7 and 55.9<=y<=73.3:pts.append((y,x))
        elif 55.9<=x<=73.3 and 37.1<=y<=45.7:pts.append((x,y))
        else:raise ValueError("Invalid coordinate")
    coords=np.unique(np.array(pts),axis=0)
    assert len(coords)>1000
    return coords,dict(records=len(records),unique_coordinates=len(coords),sha256=hashlib.sha256(raw).hexdigest())
fac={};route={};ftrees={}
for kind,name in [("school","giga-profiles"),("preschool","preschools")]:
    coords,info=facility_points(name);fxyz=xyz(coords[:,0],coords[:,1]);ftrees[kind]=cKDTree(fxyz)
    source={}
    if SNAP=="segment":
        # Connect each facility to the nearest point on a road segment as well as the nearest node (Stage 13.6b): look at the segments
        # around the 12 nearest nodes; both segment ends become sources, costed by the perpendicular connector
        # plus the distance along the segment. Facilities without a segment within LIMIT fall back to nodes.
        dk,nk=tree.query(fxyz,k=12,workers=2);ip,ix_=graph.indptr,graph.indices
        off=np.full(len(fxyz),np.inf)
        for f in range(len(fxyz)):
            P=fxyz[f];best=None
            for nd in nk[f]:
                A=nodes[nd]
                for nb in ix_[ip[nd]:ip[nd+1]]:
                    AB=nodes[nb]-A;L2=float(AB@AB)
                    t=0. if L2==0 else min(1.,max(0.,float((P-A)@AB)/L2));d=float(np.linalg.norm(P-(A+t*AB)))
                    if best is None or d<best[0]:best=(d,int(nd),int(nb),t,math.sqrt(L2))
            if best is None:
                d=float(arc(dk[f][0]));best=(d,int(nk[f][0]),int(nk[f][0]),0.,0.)
            d,a_,b_,t,L=best;off[f]=d
            if d<=LIMIT:
                source[a_]=min(d+t*L,source.get(a_,math.inf));source[b_]=min(d+(1-t)*L,source.get(b_,math.inf))
        # Keep the nearest-node connector as well: walking straight from that node is also valid, so a school
        # is never farther than under the node method.
        on,sn=tree.query(fxyz,workers=2);on=arc(on)
        for d,i in zip(on,sn):
            if d<=LIMIT:source[int(i)]=min(float(d),source.get(int(i),math.inf))
        off=np.minimum(off,on)
        ok=off<=LIMIT
    else:
        off,sn=tree.query(fxyz,workers=2);off=arc(off)
        ok=off<=LIMIT
        for d,i in zip(off[ok],sn[ok]):source[int(i)]=min(float(d),source.get(int(i),math.inf))
    assert len(source)>1000
    # Directed super-source with connector cost. Graph edges retain bidirectional foot travel.
    rr,cc=graph.nonzero()
    ext=coo_matrix((np.r_[graph[rr,cc].A1,np.maximum(1e-5,list(source.values()))],(np.r_[rr,np.full(len(source),N)],np.r_[cc,list(source)])),shape=(N+1,N+1)).tocsr()
    route[kind]=dijkstra(ext,directed=True,indices=N)[:N];del ext,rr,cc
    info.update(snapped_coordinate_locations=int(ok.sum()),source_nodes=len(source),reachable_network_nodes=int(np.isfinite(route[kind]).sum()),snap_limit_m=LIMIT,snap_method=SNAP)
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
            preschool_valid=np.logical_and.reduce(valid[:4]);school_valid=np.logical_and.reduce(valid[2:])
            # Age 3–5: 2/4 of ages 1–4 + 1/5 of ages 5–9.
            # Age 7–13: 3/5 of ages 5–9 + 4/5 of ages 10–14.
            child={"preschool":np.where(preschool_valid,.5*(vals[0]+vals[1])+.2*(vals[2]+vals[3]),0.),
                   "school":np.where(school_valid,.6*(vals[2]+vals[3])+.8*(vals[4]+vals[5]),0.)}
            occupied=(child["preschool"]>0)|(child["school"]>0)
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
report=dict(checked_at=datetime.now(timezone.utc).isoformat(),boundary_revision=boundary_rev,mahallas=len(ids),district_groups=len(districts),boundary_repairs=repairs,network=network_info,facilities=fac,summary=summary,manifest=manifest,limitations=["Geofabrik OSM network and existing mapped facility points; not verified entrance positions or current operation.","School age 7–13 and preschool age 3–5 are reconstructed WorldPop proxies, assuming uniform distribution within age bands; accessibility shares weighted by raw grid counts, not official child counts.","Overlapping pixel centres and unmapped areas are excluded and quantified; no allocation to arbitrary polygons.","250m nearest node connector approximation; no crossing or sidewalk safety verification, turn restrictions, slope or actual gates; no time estimates.","Unrouted population remains explicit; assigned-share indicator counts only routed points within threshold, not a claim that others lack access.","Incomplete kindergarten point inventory; family registration text matches and private candidates excluded. No verified shortage rankings or production publication.","80% routing coverage screen is a research threshold, not a validated standard."])
(OUT/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
print(json.dumps(report,indent=2,ensure_ascii=False),flush=True)
