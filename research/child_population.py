"""Stage 13.3: district-constrained preschool-age population estimates, research only."""
import csv,gzip,base64,json,hashlib,urllib.request,pathlib,math,statistics,re,sys,subprocess
from collections import defaultdict
from decimal import Decimal
from datetime import datetime,timezone
from siat_update import download,parse
OUT=pathlib.Path("child_population_audit");OUT.mkdir(exist_ok=True)
def write(name,rows,fields):
    with (OUT/name).open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(rows)
def fetch(url,path,limit=250_000_000):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla research"}),timeout=90) as r:
        with path.open("wb") as f:
            size=0;sha=hashlib.sha256()
            while True:
                b=r.read(1024*1024)
                if not b:break
                size+=len(b)
                if size>limit:raise ValueError("download size limit")
                f.write(b);sha.update(b)
    return {"url":url,"bytes":size,"sha256":sha.hexdigest()}
raw,url,_=download("2838")
codes,years,obs,labels,digest=parse(raw,1,"age_3_5")
assert "2026" in years
official={c:int(Decimal(v)) for c,y,v in obs if y=="2026"}
groups=defaultdict(list)
with gzip.open("research/stage12/research_display_wide.csv.gz","rt",encoding="utf-8") as f:
    rows=list(csv.DictReader(f))
assert len(rows)==9471 and len({r["mahalla_id"] for r in rows})==9471
history=json.loads(gzip.decompress(base64.b64decode(pathlib.Path("web/mahalla-history.b64").read_text())))
def weight(v):
    if v in ("",None):return None
    x=float(v);return x if math.isfinite(x) and x>=0 else None
for r in rows:groups[r["dist_code"]].append(r)
assert len(groups)==205
report={"checked_at":datetime.now(timezone.utc).isoformat(),"mode":"research_only","SIAT":{"url":url,"year":2026,"age":"3–5","sha256":hashlib.sha256(raw).hexdigest(),"normalized_sha256":digest,"national":official["1700"]},"inputs":{p:hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest() for p in ("research/stage12/research_display_wide.csv.gz","web/mahalla-history.b64")},"models":{}}
def allocate(key,weights):
    estimates={};summaries=[]
    for d,rr in sorted(groups.items()):
        parts=d.split("+")
        target=sum(official[c] for c in parts) if all(c in official for c in parts) else None
        ids=[r["mahalla_id"] for r in rr];ws=[weights.get(i) for i in ids]
        # Never silently redistribute missing weights to observed mahallas.
        complete=all(w is not None for w in ws)
        total=sum(w for w in ws if w is not None)
        ok=target is not None and complete and total>0
        if ok:
            exact=[target*w/total for w in ws]
            ints=[math.floor(x) for x in exact]
            remainder=target-sum(ints)
            for i in sorted(range(len(ids)),key=lambda i:(-(exact[i]-ints[i]),ids[i]))[:remainder]:ints[i]+=1
            assert sum(ints)==target
            estimates.update(zip(ids,ints))
        summaries.append(dict(model=key,district=d,mahallas=len(ids),missing_weights=sum(w is None for w in ws),official_children=target,raw_weight=total,allocated=sum(estimates[i] for i in ids) if ok else None,status="calibrated" if ok else "held"))
    report["models"][key]={"mahallas":len(estimates),"district_groups":sum(r["status"]=="calibrated" for r in summaries),"children_allocated":sum(estimates.values()),"held_groups":[r["district"] for r in summaries if r["status"]=="held"]}
    return estimates,summaries
# Alternatives are age-neutral allocations, not age-specific evidence.
weights={
 "worldpop_total_2026":{r["mahalla_id"]:weight((history.get(r["mahalla_id"]) or [None]*16)[11]) for r in rows},
 "soato_conditional_2026":{r["mahalla_id"]:weight(r["population_2026_conditional"]) for r in rows},
 "ghsl_total_2025":{r["mahalla_id"]:weight(r["ghsl_population_2025"]) for r in rows}}
results={};summary=[]
for k,w in weights.items():
    results[k],ss=allocate(k,w);summary+=ss
def save():
    keys=list(results)
    fields=["mahalla_id","name_lat","dist_code","reg_key",*keys,"alternative_min","alternative_max"]
    output=[]
    for r in rows:
        i=r["mahalla_id"]; vals={k:results[k].get(i) for k in keys};alt=[v for k,v in vals.items() if k!="worldpop_age_2026" and v is not None]
        output.append({**{k:r[k] for k in fields[:4]},**vals,"alternative_min":min(alt) if len(alt)>1 else None,"alternative_max":max(alt) if len(alt)>1 else None})
    write("mahalla_child_estimates.csv",output,fields)
    write("district_calibration.csv",summary,list(summary[0]))
    common=[r for r in output if all(r[k] is not None for k in keys)]
    report["all_model_overlap"]={"mahallas":len(common),"median_range_children":statistics.median(max(r[k] for k in keys)-min(r[k] for k in keys) for r in common) if common else None}
    report["limitations"]=["SIAT 2026 official 3–5 counts are district totals, not mahalla counts.","Age-specific WorldPop proxy uses half of ages 1–4 plus one fifth of ages 5–9; assumes uniform within-band ages, not direct age-3–5 data.","Calibration matches district totals by construction; model ranges are not confidence intervals.","Combined Namangan group preserves its two official district totals; no fabricated separate boundaries.","Missing weights hold an entire district in that model; no silent zero substitution.","Mapped boundary inventory differs from current official administrative count. No public release or supply-demand conclusions."]
    (OUT/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
    print(json.dumps(report,indent=2,ensure_ascii=False),flush=True)
save()
try:
    import rasterio,numpy as np,geopandas as gpd
    from exactextract import exact_extract
    # Verify the individual asset locations from the published directory indexes.
    root="https://data.worldpop.org/GIS/AgeSex_structures/Global_2015_2030/R2025A/2026/UZB/v1/100m/"
    names=[f"uzb_{s}_{a}_2026_CN_100m_R2025A_v1.tif" for s in ("m","f") for a in ("01","05")]
    temp=pathlib.Path("worldpop_inputs");temp.mkdir(exist_ok=True)
    manifest=[]
    for name in names:
        ok=False;errors=[]
        for folder in ("constrained/",""):
            try:
                m=fetch(root+folder+name,temp/name)
                with rasterio.open(temp/name) as ds:
                    assert ds.count==1 and ds.crs.to_epsg()==4326
                    assert abs(ds.transform.a-1/1200)<1e-8 and abs(ds.transform.e+1/1200)<1e-8
                manifest.append(m);ok=True;break
            except Exception as e:errors.append(str(e))
        if not ok:raise RuntimeError(name+": "+"; ".join(errors))
        print("Verified raster",name,flush=True)
    report["worldpop_rasters"]=manifest
    # Reuse precisely the pinned SOATO boundary source and ID check used by production.
    subprocess.run([sys.executable,"prepare_boundaries.py"],check=True)
    frames=[]
    for path in pathlib.Path("web/boundaries").glob("*.json"):
        if path.name=="extents.json":continue
        g=gpd.read_file(path)[["id","geometry"]];frames.append(g)
    import pandas as pd
    shapes=gpd.GeoDataFrame(pd.concat(frames,ignore_index=True),crs=4326)
    shapes["id"]=shapes["id"].astype(str)
    assert len(shapes)==9471 and set(shapes.id)=={r["mahalla_id"] for r in rows}
    invalid=~shapes.geometry.is_valid;report["boundary_repairs_for_extraction"]=int(invalid.sum())
    shapes.loc[invalid,"geometry"]=shapes.loc[invalid,"geometry"].make_valid()
    # Extract fractional pixel counts directly; nodata is not a measured zero.
    sums={}
    for name in names:
        result=exact_extract(str(temp/name),shapes,["sum","count"],include_cols=["id"],output="pandas")
        sums[name]={str(r.id):(float(r["sum"]) if pd.notna(r["sum"]) and r["count"]>0 else None) for _,r in result.iterrows()}
        print("Fractional aggregation",name,flush=True)
    age={}
    for i in shapes.id:
        v=[sums[n].get(i) for n in names]
        age[i]=.5*(v[0]+v[2])+.2*(v[1]+v[3]) if all(x is not None and math.isfinite(x) and x>=0 for x in v) else None
    results["worldpop_age_2026"],ss=allocate("worldpop_age_2026",age);summary+=ss
    write("raw_age_weights.csv",[dict(mahalla_id=i,worldpop_age_3_5_proxy=v) for i,v in sorted(age.items())],["mahalla_id","worldpop_age_3_5_proxy"])
    report["age_specific_status"]="computed"
except Exception as e:
    report["age_specific_status"]="blocked"
    report["age_specific_error"]=type(e).__name__+": "+str(e)
save()
