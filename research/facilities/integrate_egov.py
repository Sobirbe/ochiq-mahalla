#!/usr/bin/env python3
"""Integrate data.egov.uz datasets 1-007-0004 + 1-007-0083 into facility registry.

0004: MoH subordinate organizations, 78 rows with lat/lon (1 invalid: lat==lon).
0083: List of clinics in Tashkent, 79 rows, name+address only, no coordinates.
Licence: CC BY-SA 4.0 (data.egov.uz portal terms, link required) — carried per row.
Personal fields in 0004 (chief names, TIN, e-mail, phone) are NOT copied.
Dedup vs registry medical rows: normalised-name match OR within 100 m.
Non-clinical subordinate bodies (ministry HQ, journals, colleges, library,
museum, trucking) are held in egov_held.csv, not added as medical facilities.
Address-only unmatched 0083 rows held as candidate_unverified, no invented coords.
Run sandboxed when reading the downloaded CSVs (external files).
"""
import csv, json, math, re, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

REPO = Path("/home/hatch/workspace/ochiq-mahalla-54")
FAC = REPO/"research/facilities"
F1, F2 = Path(sys.argv[1]), Path(sys.argv[2])
SRC1 = "data.egov.uz dataset 1-007-0004 (MoH subordinate organizations)"
SRC2 = "data.egov.uz dataset 1-007-0083 (List of clinics in Tashkent)"
LIC = "CC BY-SA 4.0 (https://data.egov.uz)"

def norm(s):
    s = unicodedata.normalize("NFKC", (s or "")).lower()
    s = s.replace("ʻ","'").replace("ʼ","'").replace("`","'").replace("’","'")
    return re.sub(r"\s+"," ",re.sub(r"[^a-zа-яё0-9' ]"," ",s)).strip()

def hav(a,b,c,d):
    p=math.radians
    x=math.sin(p(c-a)/2)**2+math.cos(p(a))*math.cos(p(c))*math.sin(p(d-b)/2)**2
    return 2*6371000*math.asin(math.sqrt(x))

NONCLINICAL = ["ministry","mishistry","journal","newspaper","library","museum",
    "trucking","college","pensiou","pension","attestation","advanced education",
    "development of medical education","development of doctors"]
def classify(name):
    n = name.lower()
    if any(k in n for k in NONCLINICAL): return None
    if "sanitary" in n or "sanitar" in n: return ("other_medical","sanitary_epidemiology")
    if "sanatorium" in n or "sanator" in n: return ("hospital","sanatorium")
    if any(k in n for k in ["perinatal","surgery","surgey","urology","allergy",
        "microsurgery","traumatology","orthop","hematology","hemotology",
        "angioneurology","folk medicine","aids","maternity","mental"]):
        return ("hospital","specialized_centre")
    if "centre" in n or "center" in n or "centeer" in n:
        return ("hospital","specialized_centre")
    return ("other_medical","official_organization")

# registry
parts = sorted(FAC.glob("facility_registry_part*.csv"))
reg = []
for p in parts: reg += list(csv.DictReader(open(p,encoding="utf-8")))
fields = list(reg[0].keys())
med = [r for r in reg if r["domain"]=="medical"]
by_norm = {}
for r in med:
    for nm in (r["name"],r["name_uz"],r["name_ru"],r["name_en"]):
        n = norm(nm)
        if len(n)>=6: by_norm.setdefault(n,[]).append(r["facility_id"])
grid = defaultdict(list)
for r in med:
    try: grid[(round(float(r["lat"]),2),round(float(r["lon"]),2))].append(r)
    except ValueError: pass
def nearest_med(lat,lon):
    best=(1e18,None)
    for dlat in (-0.01,0,0.01):
        for dlon in (-0.01,0,0.01):
            for r in grid.get((round(lat,2)+dlat,round(lon,2)+dlon),[]):
                d=hav(lat,lon,float(r["lat"]),float(r["lon"]))
                if d<best[0]: best=(d,r["facility_id"])
    return best

# mahalla polygons
meta = json.loads((REPO/"web/passport/meta.json").read_text())
mahallas={}
for code,(dname,region,_i) in sorted(meta["districts"].items()):
    fc=json.loads((REPO/f"web/boundaries/{code.replace('+','_')}.json").read_text())
    for f in fc["features"]:
        mid=str(f["properties"]["id"]); g=shape(f["geometry"])
        if not g.is_valid: g=g.buffer(0)
        mahallas[mid]=dict(id=mid,name=f["properties"]["name"],district_code=code,
                           district=dname,region=region,geom=g)
ids=sorted(mahallas,key=lambda x:int(x)); tree=STRtree([mahallas[i]["geom"] for i in ids])
def locate(lat,lon):
    hits=tree.query(Point(lon,lat),predicate="within")
    if not len(hits): return "","","","","0"
    ms=[mahallas[ids[int(h)]] for h in hits]
    m=min(ms,key=lambda x:x["geom"].area)
    return m["region"],m["district_code"],m["district"],m["id"],str(len(ms))

rows1=list(csv.DictReader(open(F1,encoding="utf-8-sig")))
rows2=list(csv.DictReader(open(F2,encoding="utf-8-sig")))
added=[]; held=[]; seen=set()
stats=Counter()
for r in rows1:
    name=(r["NAME  OF ORGANIZATIONS"] or "").strip()
    try: lat=float(r["Latitude"]); lon=float(r["Longitude"])
    except ValueError: lat=lon=None
    valid = lat is not None and 37.0<lat<45.7 and 55.9<lon<73.2
    cls = classify(name)
    base=dict(name=name,address=(r["ADRESS"] or "").strip(),source=SRC1)
    if not valid:
        held.append({**base,"status":"held_invalid_coordinates","lat":r["Latitude"],"lon":r["Longitude"]}); stats["0004_invalid_coords"]+=1; continue
    if cls is None:
        held.append({**base,"status":"held_non_clinical","lat":lat,"lon":lon}); stats["0004_non_clinical"]+=1; continue
    n=norm(name)
    if n in seen:
        held.append({**base,"status":"held_duplicate_within_dataset","lat":lat,"lon":lon}); stats["0004_dup_in_dataset"]+=1; continue
    seen.add(n)
    hit=by_norm.get(n)
    if not hit and len(n)>=10:
        for rn,rids in by_norm.items():
            if n in rn or rn in n: hit=rids; break
    dist,nid=nearest_med(lat,lon)
    if hit or dist<=100:
        held.append({**base,"status":"held_duplicate_registry","lat":lat,"lon":lon,
                     "match":(hit or [nid])[0],"distance_m":round(dist)}); stats["0004_dup_registry"]+=1; continue
    region,dcode,dname,mid,matches=locate(lat,lon)
    added.append({k:"" for k in fields} | dict(
        facility_id=f"egov:1-007-0004/{r['№']}",domain="medical",category=cls[0],
        subcategory=cls[1],name=name,lat=lat,lon=lon,geometry_type="Point",
        coord_reliability="official_point",region=region,district_code=dcode,
        district=dname,mahalla_id=mid,mahalla_name=mahallas[mid]["name"] if mid else "",
        mahalla_matches=matches,source=SRC1,licence=LIC,source_ref="1-007-0004",
        verification_date="2026-12-27",status="candidate",
        flags="address: "+(r["ADRESS"] or "").strip()))
    stats["0004_added"]+=1

for r in rows2:
    name=(r["Name of the clinic"] or "").strip(); n=norm(name)
    hit=by_norm.get(n)
    if not hit and len(n)>=10:
        for rn,rids in by_norm.items():
            if n in rn or rn in n: hit=rids; break
    if hit:
        stats["0083_matched_existing"]+=1; continue
    # also match against just-added egov rows
    if any(norm(a["name"])==n or (len(n)>=10 and (n in norm(a["name"]) or norm(a["name"]) in n)) for a in added):
        stats["0083_matched_egov_added"]+=1; continue
    cls=classify(name) or ("hospital","specialized_centre")
    held.append(dict(name=name,address=(r["Address"] or "").strip(),source=SRC2,
                     status="candidate_unverified",category=cls[0],lat="",lon=""))
    stats["0083_candidate_unverified"]+=1

# append added to last part
last=parts[-1]
with open(last,"a",newline="",encoding="utf-8") as f:
    w=csv.DictWriter(f,fieldnames=fields); w.writerows(added)
with open(FAC/"egov_held.csv","w",newline="",encoding="utf-8") as f:
    hf=["name","address","source","status","category","lat","lon","match","distance_m"]
    w=csv.DictWriter(f,fieldnames=hf,extrasaction="ignore"); w.writeheader(); w.writerows(held)

# refresh summary + district counts
allrows=reg+added
summ=json.loads((FAC/"registry_summary.json").read_text())
summ["total"]=len(allrows)
summ["by_domain"]=dict(Counter(r["domain"] for r in allrows))
summ["by_category"]=dict(Counter(r["category"] for r in allrows))
summ["assigned_mahalla"]=sum(1 for r in allrows if r["mahalla_id"])
summ["egov_1_007_0004_added"]=stats["0004_added"]
summ["egov_held"]=len(held)
(FAC/"registry_summary.json").write_text(json.dumps(summ,ensure_ascii=False,indent=1))
# district counts: keep original wide format, increment added rows only
dcp=FAC/"district_facility_counts.csv"
drows=list(csv.DictReader(open(dcp,encoding="utf-8"))); df=list(drows[0])
by={r["district_code"]:r for r in drows}
for a in added:
    if a["district_code"] in by and a["category"] in df:
        by[a["district_code"]][a["category"]]=str(int(by[a["district_code"]][a["category"]])+1)
with open(dcp,"w",newline="",encoding="utf-8") as f:
    w=csv.DictWriter(f,fieldnames=df); w.writeheader(); w.writerows(drows)
print(json.dumps(dict(stats),indent=1))
print("added categories:",dict(Counter(a["category"] for a in added)))
print("added assigned mahalla:",sum(1 for a in added if a["mahalla_id"]),"/",len(added))
for a in added: print("ADD",a["category"],a["name"],"|",a["district"],a["mahalla_name"])
