#!/usr/bin/env python3
"""Facility registry extension: OSM extended extraction + Overture Places supplement.
Dedup: Overture point within 100 m of same-domain OSM facility = duplicate (held, listed).
Assign region/district/mahalla by point-in-polygon vs 9,471 mahalla polygons.
Completeness vs SIAT district outpatient (1362) / hospitals (1418), region parks (3955).
Missing != zero. OSM ODbL; Overture per-row licence carried.
"""
import csv, json, math, re
from collections import Counter, defaultdict
from pathlib import Path
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

BASE = Path.home()/"workspace/ochiq-mahalla-2-programme/facilities"
REPO = Path.home()/"workspace/ochiq-mahalla-54"

# polygons
meta = json.loads((REPO/"web/passport/meta.json").read_text())
mahallas = {}
for code,(dname,region,_i) in sorted(meta["districts"].items()):
    fc = json.loads((REPO/f"web/boundaries/{code.replace('+','_')}.json").read_text())
    for f in fc["features"]:
        mid=str(f["properties"]["id"]); g=shape(f["geometry"])
        if not g.is_valid: g=g.buffer(0)
        mahallas[mid]=dict(id=mid,name=f["properties"]["name"],district_code=code,district=dname,region=region,geom=g)
ids=sorted(mahallas,key=lambda x:int(x)); tree=STRtree([mahallas[i]["geom"] for i in ids])
def locate(lat,lon):
    hits=tree.query(Point(lon,lat),predicate="within")
    if not len(hits): return "","","","","0"
    ms=[mahallas[ids[int(h)]] for h in hits]
    m=min(ms,key=lambda x:x["geom"].area)
    return m["region"],m["district_code"],m["district"],m["id"],str(len(ms))

def hav(lat1,lon1,lat2,lon2):
    R=6371000; p=math.radians
    a=math.sin(p(lat2-lat1)/2)**2+math.cos(p(lat1))*math.cos(p(lat2))*math.sin(p(lon2-lon1)/2)**2
    return 2*R*math.asin(math.sqrt(a))

rows=[]
for fn,domain in [("osm/osm_recreation.csv","recreation"),("osm/osm_medical.csv","medical")]:
    for r in csv.DictReader(open(BASE/fn,encoding="utf-8")):
        rows.append(dict(
            facility_id=f"osm:{r['osm_ref']}", domain=domain, category=r["category"],
            subcategory=r.get("subcategory",""), name=r["name"], name_uz=r["name_uz"],
            name_ru=r["name_ru"], name_en=r["name_en"], lat=r["lat"], lon=r["lon"],
            geometry_type=r["geometry_type"], area_m2=r["area_m2"],
            coord_reliability="polygon_representative" if r["geometry_type"]!="node" else "mapped_point",
            access=r["access"], access_restricted=r["access_restricted"],
            region=r["region"], district_code=r["district_code"], district=r["district_name"],
            mahalla_id=r["mahalla_id"], mahalla_name=r["mahalla_name"],
            mahalla_matches=r["mahalla_matches"],
            source="OpenStreetMap (Geofabrik extract 2026-12-26)", licence="ODbL 1.0",
            source_ref=r["osm_ref"], verification_date="2026-12-27", status="candidate",
            flags=r["flags"]))
osm_by_domain=defaultdict(list)
for r in rows: osm_by_domain[r["domain"]].append((float(r["lat"]),float(r["lon"])))

OVT_MAP={"hospital":("medical","hospital"),"health_care":("medical","clinic"),
 "doctors_office":("medical","clinic"),"walk_in_clinic":("medical","clinic"),
 "public_health_clinic":("medical","clinic"),"pediatric_clinic":("medical","clinic"),
 "fertility_clinic":("medical","clinic"),"vision_or_eye_care_clinic":("medical","clinic"),
 "dental_clinic":("medical","dentist"),"general_dentistry":("medical","dentist"),
 "cosmetic_dentistry":("medical","dentist"),"pediatric_dentistry":("medical","dentist"),
 "pharmacy":("medical","pharmacy"),"medical_service_organization":("medical","other_medical"),
 "health_department":("medical","other_medical"),
 "park":("recreation","park"),"national_park":("recreation","other_recreation"),
 "sports_and_recreation":("recreation","sports_centre"),"stadium_arena":("recreation","stadium"),
 "soccer_stadium":("recreation","stadium"),"football_stadium":("recreation","stadium"),
 "tennis_stadium":("recreation","stadium"),"basketball_stadium":("recreation","stadium"),
 "track_stadium":("recreation","stadium"),"amusement_park":("recreation","other_recreation"),
 "water_park":("recreation","pool"),"swimming_pool":("recreation","pool"),
 "zoo":("recreation","other_recreation"),"petting_zoo":("recreation","other_recreation"),
 "botanical_garden":("recreation","garden"),"playground":("recreation","playground"),
 "skate_park":("recreation","sports_ground"),"dog_park":("recreation","park"),
 "sport_or_recreation_club":("recreation","sports_centre")}
# grid index for dedup
grid=defaultdict(list)
for dom,pts in osm_by_domain.items():
    for lat,lon in pts: grid[(dom,round(lat,2),round(lon,2))].append((lat,lon))
def nearest_osm(dom,lat,lon):
    best=1e18
    for dlat in (-0.01,0,0.01):
        for dlon in (-0.01,0,0.01):
            for la,lo in grid.get((dom,round(lat+dlat,2),round(lon+dlon,2)),[]):
                best=min(best,hav(lat,lon,la,lo))
    return best

ovt_new=ovt_dup=0; dup_rows=[]
for r in csv.DictReader(open(BASE/"overture/overture_uz_health_recreation.csv",encoding="utf-8")):
    dom,cat=OVT_MAP[r["category"]]; lat,lon=float(r["lat"]),float(r["lon"])
    d=nearest_osm(dom,lat,lon)
    if d<=100:
        ovt_dup+=1; dup_rows.append({**r,"nearest_osm_m":round(d)}); continue
    ovt_new+=1
    region,dcode,dname,mid,nmatch=locate(lat,lon)
    rows.append(dict(facility_id=f"overture:{r['id']}",domain=dom,category=cat,
        subcategory=r["category"],name=r["name"],name_uz="",name_ru="",name_en="",
        lat=lat,lon=lon,geometry_type="node",area_m2="",coord_reliability="commercial_poi_point_unverified",
        access="",access_restricted="",region=region,district_code=dcode,district=dname,
        mahalla_id=mid,mahalla_name=mahallas[mid]["name"] if mid else "",mahalla_matches=nmatch,
        source=f"Overture Places 2026-12-16 ({r['src_dataset']})",licence=r["src_license"],
        source_ref=r["id"],verification_date="2026-12-27",status="candidate_unverified",
        flags=f"overture_confidence={r['confidence']};operating_status={r['operating_status']};nearest_osm_m={round(d) if d<1e17 else ''}"))

fields=list(rows[0].keys())
with open(BASE/"facility_registry.csv","w",newline="",encoding="utf-8") as f:
    w=csv.DictWriter(f,fieldnames=fields); w.writeheader(); w.writerows(rows)
with open(BASE/"overture_duplicates_held.csv","w",newline="",encoding="utf-8") as f:
    w=csv.DictWriter(f,fieldnames=list(dup_rows[0].keys())); w.writeheader(); w.writerows(dup_rows)

# completeness vs SIAT (district codes: SIAT Klassifikator codes are SOATO; repo district_code may differ -> match by name where needed, report unmatched)
def siat(fn):
    out={}
    for r in csv.DictReader(open(BASE/"official"/fn,encoding="utf-8-sig")):
        out[r["Code"]]=(r["Klassifikator_en"],r["2025"])
    return out
outp=siat("siat_1362_outpatient_by_district.csv"); hosp=siat("siat_1418_hospitals_by_district.csv")
# repo district codes sample
repo_codes=sorted({r["district_code"] for r in rows if r["district_code"]})
summary=dict(total=len(rows),by_domain=dict(Counter(r["domain"] for r in rows)),
  by_category=dict(Counter(r["category"] for r in rows)),
  overture_new=ovt_new,overture_duplicates_held=ovt_dup,
  assigned_mahalla=sum(1 for r in rows if r["mahalla_id"]),
  repo_district_code_sample=repo_codes[:5],
  siat_outpatient_national_2025=outp.get("1700"),siat_hospitals_national_2025=hosp.get("1700"))
# district mapped counts
dc=defaultdict(Counter)
for r in rows:
    if r["district_code"]: dc[r["district_code"]][r["category"]]+=1
with open(BASE/"district_facility_counts.csv","w",newline="",encoding="utf-8") as f:
    w=csv.writer(f); w.writerow(["district_code","district","region","park","garden","playground","sports_ground","stadium","sports_centre","pool","cultural","other_recreation","hospital","clinic","family_polyclinic_hint","rural_medical_post_hint","pharmacy","dentist","laboratory","other_medical"])
    dmeta={}
    for r in rows:
        if r["district_code"]: dmeta[r["district_code"]]=(r["district"],r["region"])
    for code in sorted(dc):
        c=dc[code]; w.writerow([code,dmeta[code][0],dmeta[code][1]]+[c[k] for k in ["park","garden","playground","sports_ground","stadium","sports_centre","pool","cultural","other_recreation","hospital","clinic","family_polyclinic_hint","rural_medical_post_hint","pharmacy","dentist","laboratory","other_medical"]])
json.dump(summary,open(BASE/"registry_summary.json","w"),indent=1,ensure_ascii=False)
print(json.dumps(summary,indent=1,ensure_ascii=False))
