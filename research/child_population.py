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
    from concurrent.futures import ThreadPoolExecutor
    from contextlib import ExitStack
    from exactextract.raster import RasterioRasterSource
    from rasterio.windows import Window
    from shapely.geometry import box
    # Download independently; inspect actual raster masks, align all grids and
    # verify source totals before treating any missing cell as structural zero.
    root="https://data.worldpop.org/GIS/AgeSex_structures/Global_2015_2030/R2025A/2026/UZB/v1/100m/"
    names=[f"uzb_{s}_{a}_2026_CN_100m_R2025A_v1.tif" for s in ("m","f") for a in ("01","05")]
    total_name="uzb_pop_2026_CN_100m_R2025A_v1.tif"
    total_root="https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2026/UZB/v1/100m/"
    temp=pathlib.Path("worldpop_inputs");temp.mkdir(exist_ok=True)
    def acquire(name):
        errors=[]
        for folder in ("constrained/",""):
            try:
                m=fetch((total_root if name==total_name else root)+folder+name,temp/name)
                with rasterio.open(temp/name) as ds:
                    assert ds.count==1 and ds.crs.to_epsg()==4326
                    assert abs(ds.transform.a-1/1200)<1e-8 and abs(ds.transform.e+1/1200)<1e-8
                    m.update(shape=list(ds.shape),bounds=list(ds.bounds),transform=list(ds.transform),dtype=ds.dtypes[0],nodata=str(ds.nodata),mask_flags=[str(v) for v in ds.mask_flag_enums[0]],scale=ds.scales[0],offset=ds.offsets[0])
                print("Verified raster",name,json.dumps(m),flush=True)
                return m
            except Exception as e:errors.append(type(e).__name__+": "+str(e))
        raise RuntimeError(name+": "+"; ".join(errors))
    with ThreadPoolExecutor(max_workers=5) as pool:manifest=list(pool.map(acquire,names+[total_name]))
    report["worldpop_rasters"]=manifest
    # Construct an aligned, explicitly masked count raster using actual data
    # values, not implicit backend nodata handling. Never turn unknown into zero.
    diagnostics={n:dict(valid_cells=0,masked_cells=0,invalid_unmasked=0,positive_cells=0,sum=0.) for n in names+[total_name]}
    joint=dict(total_valid_cells=0,total_positive_cells=0,missing_age_on_positive_total=0,total_pop_without_age=0.,total_pop_with_age=0.,proxy_sum=0.,inconsistent_age_gt_total=0,age_valid_outside_total=0)
    with ExitStack() as stack:
        ds=[stack.enter_context(rasterio.open(temp/n)) for n in names+[total_name]]
        t=ds[-1];assert all((s.shape,s.transform,s.crs)==(t.shape,t.transform,t.crs) for s in ds),"WorldPop grids differ; no resampling of counts"
        profile=t.profile.copy();profile.update(dtype="float32",nodata=-9999.,compress="deflate",tiled=True,blockxsize=512,blockysize=512,count=1)
        paths={k:temp/(k+".tif") for k in ("proxy","total_valid","missing_population","age_support")}
        dest={k:stack.enter_context(rasterio.open(p,"w",**profile)) for k,p in paths.items()}
        for _,win in dest["proxy"].block_windows(1):
            arrays=[];valid=[]
            for name,s in zip(names+[total_name],ds):
                a=s.read(1,window=win,masked=True)
                v=np.asarray(a.data,dtype=np.float64)*s.scales[0]+s.offsets[0]
                mask=np.ma.getmaskarray(a)
                good=~mask & np.isfinite(v) & (v>=0)
                d=diagnostics[name];d["valid_cells"]+=int(good.sum());d["masked_cells"]+=int(mask.sum());d["invalid_unmasked"]+=int((~mask&~good).sum());d["positive_cells"]+=int((good&(v>0)).sum());d["sum"]+=float(v[good].sum())
                arrays.append(v);valid.append(good)
            tv=arrays[-1];tgood=valid[-1]
            allage=np.logical_and.reduce(valid[:4])
            positive=tgood&(tv>0)
            support=tgood & (allage | (tv==0))
            joint["total_valid_cells"]+=int(tgood.sum());joint["total_positive_cells"]+=int(positive.sum())
            joint["missing_age_on_positive_total"]+=int((positive&~allage).sum())
            joint["total_pop_without_age"]+=float(tv[positive&~allage].sum())
            joint["total_pop_with_age"]+=float(tv[positive&allage].sum())
            joint["age_valid_outside_total"]+=int((allage&~tgood).sum())
            proxy=.5*(arrays[0]+arrays[2])+.2*(arrays[1]+arrays[3])
            # The modeled ages must not exceed the all-age count beyond floating tolerance.
            joint["inconsistent_age_gt_total"]+=int((tgood&allage&(proxy>tv+1e-3+tv*1e-5)).sum())
            proxy=np.where(support,np.where(tv==0,0.,proxy),-9999.)
            joint["proxy_sum"]+=float(proxy[support].sum())
            dest["proxy"].write(proxy.astype("float32"),1,window=win)
            dest["total_valid"].write(np.where(tgood,tv,-9999.).astype("float32"),1,window=win)
            dest["missing_population"].write(np.where(tgood,np.where(allage,0.,tv),-9999.).astype("float32"),1,window=win)
            dest["age_support"].write(np.where(tgood,support.astype(float),-9999.).astype("float32"),1,window=win)
    report["raster_value_diagnostics"]=diagnostics;report["joint_grid_diagnostics"]=joint
    print("Raster value audit",json.dumps({"bands":diagnostics,"joint":joint}),flush=True)
    assert all(d["invalid_unmasked"]==0 for d in diagnostics.values()),"Unmasked negative/nonfinite data; do not reinterpret without source confirmation"
    assert all(d["positive_cells"]>1000 and d["sum"]>10000 for d in diagnostics.values()),"Raster not plausible national population counts"
    assert joint["inconsistent_age_gt_total"]==0,"Age proxy exceeds all-age count; check source compatibility"
    assert joint["proxy_sum"]>100000,"Implausibly sparse national child proxy"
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
    # Explicit Rasterio adapter (rather than auto-selected GDAL backend).
    # Use synthetic two-cell fractional sum as a unit test before national extraction.
    from exactextract.raster import NumPyRasterSource
    test=gpd.GeoDataFrame({"mahalla_key":["mahalla_test_A","mahalla_test_B"],"geometry":[box(.5,0,1.5,1),box(0,0,1,1)]},crs=4326,index=[101,202])
    toy=NumPyRasterSource(np.array([[10.,20.]]),xmin=0,ymin=0,xmax=2,ymax=1,srs_wkt=shapes.crs.to_wkt())
    check=exact_extract(toy,test,["sum","count"],include_cols=["mahalla_key"],output="pandas").set_index("mahalla_key")
    assert set(check.index)=={"mahalla_test_A","mahalla_test_B"},"Feature key round trip failed"
    assert abs(float(check.loc["mahalla_test_A","sum"])-15.)<1e-8 and abs(float(check.loc["mahalla_test_A","count"])-1.)<1e-8 and abs(float(check.loc["mahalla_test_B","sum"])-10.)<1e-8,"Synthetic extraction failed"
    report["synthetic_feature_key_and_fractional_test"]="passed"
    print("Synthetic feature key and fractional test passed",flush=True)
    # exactextract JSONFeature reserves id for the top-level feature/index, not its properties.
    # Use an unambiguous property key and verify the exact set and uniqueness on every extraction.
    shapes=shapes.rename(columns={"id":"mahalla_key"})
    def aggregate(path,sh):
        with rasterio.open(path) as src:
            result=exact_extract(RasterioRasterSource(src),sh,["sum","count"],include_cols=["mahalla_key"],output="pandas",strategy="raster-sequential")
        assert len(result)==len(sh) and result["mahalla_key"].is_unique and set(result["mahalla_key"].astype(str))==set(sh["mahalla_key"]),f"Mahalla key mismatch: {path.name}"
        vals={}
        for i,s,c in zip(result["mahalla_key"],result["sum"],result["count"]):
            vals[str(i)]=(float(s) if pd.notna(s) and math.isfinite(s) and s>=0 and c>0 else None,float(c))
        return vals
    stats={k:aggregate(p,shapes) for k,p in paths.items()}
    extraction={}
    for k,v in stats.items():
        good=[x[0] for x in v.values() if x[0] is not None]
        extraction[k]={"valid_mahallas":len(good),"positive_mahallas":sum(x>0 for x in good),"sum":sum(good)}
    report["extraction_diagnostics"]=extraction
    print("Extraction audit",json.dumps(extraction),flush=True)
    # Independent small-window crosscheck using exact intersection against native pixels.
    sampled=0;max_error=0.;checks=[]
    with rasterio.open(paths["proxy"]) as src:
        for _,row in shapes.sort_values("mahalla_key").iterrows():
            i=row["mahalla_key"];v=stats["proxy"][i][0]
            if v is None or v<=0:continue
            from rasterio.windows import from_bounds
            x=from_bounds(*row.geometry.bounds,transform=src.transform)
            l=max(0,math.floor(x.col_off));t=max(0,math.floor(x.row_off));r=min(src.width,math.ceil(x.col_off+x.width));b=min(src.height,math.ceil(x.row_off+x.height))
            if (r-l)*(b-t)>2500 or min(r-l,b-t)<=0:continue
            a=src.read(1,window=Window(l,t,r-l,b-t),masked=True);manual=0.
            for yy,xx in zip(*np.where(~np.ma.getmaskarray(a))):
                west,north=src.transform*(l+int(xx),t+int(yy));east,south=src.transform*(l+int(xx)+1,t+int(yy)+1)
                cell=box(west,south,east,north)
                manual+=float(a[yy,xx])*row.geometry.intersection(cell).area/cell.area
            err=abs(manual-v);max_error=max(max_error,err);checks.append({"mahalla_id":i,"manual_sum":manual,"exactextract_sum":v,"absolute_error":err})
            assert err<=1e-3+1e-5*abs(manual),"Independent fractional-cell extraction mismatch"
            sampled+=1
            if sampled==20:break
    report["independent_fractional_checks"]={"n":sampled,"max_absolute_error":max_error,"checks":checks}
    assert sampled>=10,"Too few independently checked inhabited polygons"
    # Require complete age coverage of positive modeled population (tiny floating tolerance).
    # Empty/nodata-only polygons are held, not zero; measured modeled zeros remain valid.
    age={};quality=[]
    for i in shapes.mahalla_key:
        p,pc=stats["proxy"][i];t,tc=stats["total_valid"][i];m,mc=stats["missing_population"][i]
        if p is None or t is None or m is None or tc<=0:status="no_valid_support"
        elif m>1e-5+1e-8*t:status="missing_age_on_populated_cells"
        elif p>t+1e-3+1e-5*t:status="inconsistent_age_total"
        else:status="eligible"
        age[i]=p if status=="eligible" else None
        quality.append(dict(mahalla_id=i,worldpop_age_3_5_proxy=age[i],raw_proxy=p,raw_total_population=t,missing_age_population=m,valid_total_cell_equivalents=tc,valid_proxy_cell_equivalents=pc,status=status))
    from collections import Counter
    report["age_weight_quality"]=dict(Counter(r["status"] for r in quality))
    write("raw_age_weights.csv",quality,list(quality[0]))
    results["worldpop_age_2026"],ss=allocate("worldpop_age_2026",age);summary+=ss
    report["age_specific_status"]="computed" if report["models"]["worldpop_age_2026"]["district_groups"]>0 else "blocked_no_complete_districts"
    report["age_specific_gate"]="passed" if report["models"]["worldpop_age_2026"]["mahallas"]>=.9*len(rows) else "hold_below_90pct"
except Exception as e:
    report["age_specific_status"]="blocked"
    report["age_specific_error"]=type(e).__name__+": "+str(e)
    import traceback
    traceback.print_exc()
save()
if report.get("age_specific_gate")!="passed":sys.exit("Age-specific research gate did not pass; outputs held for review")
