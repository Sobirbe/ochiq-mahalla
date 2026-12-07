"""Stage 13.5: source-separated education facility inventory audit; research only."""
import base64,gzip,json,csv,io,hashlib,urllib.request,math,pathlib,zipfile,re,unicodedata
from collections import Counter,defaultdict
from siat_update import download,parse
OUT=pathlib.Path("inventory_audit");OUT.mkdir(exist_ok=True)
report={"scope":"facility locations and registration categories only; no capacity, enrolment, queues","sources":{}}
def get(url,limit=100_000_000):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla public research"}),timeout=35) as r:
        data=r.read(limit+1)
        if len(data)>limit or not data:raise ValueError("invalid response size")
        return data,{"url":r.geturl(),"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),"content_type":r.headers.get("Content-Type")}
def norm(s):
    return re.sub(r"[^a-zа-яёўқғҳ0-9]+"," ",unicodedata.normalize("NFKC",str(s or "")).lower()).strip()
def valid(lon,lat):
    try:return 55.9<=float(lon)<=73.3 and 37.1<=float(lat)<=45.7
    except (TypeError,ValueError):return False
def write(name,rows):
    if not rows:return
    with (OUT/name).open("w",encoding="utf-8",newline="") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
for name in ("giga-profiles","preschools"):
    p=pathlib.Path("web/"+name+".b64");r=json.loads(gzip.decompress(base64.b64decode(p.read_bytes())))
    assert isinstance(r,list)
    coords=[]
    # Existing school profile uses [lat,lon,name,...]; validate both orders instead of guessing.
    for row in r:
        if not isinstance(row,list) or len(row)<2:continue
        if valid(row[1],row[0]):coords.append((float(row[1]),float(row[0])))
        elif valid(row[0],row[1]):coords.append((float(row[0]),float(row[1])))
    report["sources"][name]={"source":"existing project asset","sha256":hashlib.sha256(p.read_bytes()).hexdigest(),"records":len(r),"row_types":dict(Counter(type(x).__name__ for x in r)),"row_lengths":dict(Counter(len(x) for x in r if isinstance(x,list))),"valid_bbox_coordinates_first_two_fields":len(coords),"unique_coordinates":len(set(coords)),"note":"Bounding-box plausibility is not field verification; co-location does not prove duplication."}
    print(name,report["sources"][name],flush=True)
with zipfile.ZipFile("web/stage8.zip") as z:
    report["stage8_archive_members"]=[x for x in z.namelist() if re.search(r"facilit|school|preschool|accessib",x,re.I)]
# Compare official organization counts only as context, never as feature completeness rates.
for i,label in [("1409","official_preschools"),("829","official_schools"),("2837","official_children_age_7_13")]:
    try:
        raw,url,_=download(i);codes,years,obs,labels,digest=parse(raw,1,label)
        y=max(years);national=next(int(float(v)) for c,t,v in obs if c=="1700" and t==y)
        report["sources"][label]={"url":url,"year":y,"national":national,"territorial_rows":len(codes),"sha256":hashlib.sha256(raw).hexdigest(),"normalized_sha256":digest}
        write(label+".csv",[dict(code=c,year=t,territory=labels[c][0],value=v) for c,t,v in obs if t==y])
    except Exception as e:report["sources"][label]={"error":type(e).__name__+": "+str(e)}
# Historical government register: use explicitly published exports, not an access workaround.
historic=[]
for ext in ("json","csv"):
    url=f"https://olddata.gov.uz/uz/convert/download/14115?ext={ext}"
    try:
        raw,m=get(url);rows=None
        if ext=="json":
            x=json.loads(raw)
            if isinstance(x,list):rows=x
            elif isinstance(x,dict):
                options=[v for v in x.values() if isinstance(v,list) and v and isinstance(v[0],dict)]
                if options:rows=max(options,key=len)
        else:
            for encoding in ("utf-8-sig","cp1251"):
                try:
                    s=raw.decode(encoding)
                    dialect=csv.Sniffer().sniff(s[:10000],delimiters=",;\t")
                    rows=list(csv.DictReader(io.StringIO(s),dialect=dialect));break
                except Exception:continue
        if not rows or not isinstance(rows[0],dict):raise ValueError("no structured registry")
        cols=list(rows[0])
        def col(code,words):
            hit=[k for k in cols if k.lower()==code.lower() or any(w in k.lower() for w in words)]
            if len(hit)!=1:raise ValueError("ambiguous column "+code+":"+str(hit))
            return hit[0]
        c=[col("G1",["region","регион","худуд"]),col("G2",["district","район","туман"]),col("G3",["name","наименование","номи"]),col("G4",["address","адрес","манзил"]),col("G5",["longitude","долгота","узунлик"]),col("G6",["latitude","широта","кенглик"])]
        for r in rows:
            lon,lat=r.get(c[4]),r.get(c[5])
            if valid(lon,lat):historic.append(dict(region=r.get(c[0]),district=r.get(c[1]),facility_name=r.get(c[2]),longitude=float(lon),latitude=float(lat),source_year=2020,status="historical_not_currently_verified"))
        m.update(records=len(rows),valid_coordinates=len(historic),unique_coordinates=len({(r["longitude"],r["latitude"]) for r in historic}),source_date="2020-12-24",columns=cols)
        report["sources"]["historical_public_preschools"]=m
        # Only historical public institutional coordinates, no address or personal details.
        write("historical_public_preschool_candidates.csv",historic)
        break
    except Exception as e:report["sources"]["historical_public_preschools_"+ext]={"url":url,"error":type(e).__name__+": "+str(e)}
# Other private education licensing category 4409 is broad, not a preschool class.
# Count explicitly preschool-named organizations only as candidates, not confirmed establishments.
try:
    base="https://edcenters.datamaster.uz/"
    html,_=get(base,2_000_000);path=re.search(r"""['"](data\.[a-f0-9]+\.json)['"]""",html.decode())
    assert path
    raw,m=get(base+path[1]);data=json.loads(raw);rr=data["centers"]
    active=[r for r in rr if str(r.get("doc_id"))=="4409" and r.get("status")=="ACTIVE"]
    terms=re.compile(r"maktabgacha|bog.ch[ao]|bolalar bog|kindergarten|preschool|pre school|дошкольн|детский сад|детсад|ясли",re.I)
    candidates=[r for r in active if terms.search(str(r.get("name") or "")) or terms.search(str(r.get("org_uz") or ""))]
    regions=Counter(str(r.get("region_uz") or "Unknown") for r in candidates)
    m.update(all_category_records=sum(str(r.get("doc_id"))=="4409" for r in rr),active_category_records=len(active),explicit_preschool_name_candidates=len(candidates),region_counts=dict(regions),note="Name-based screen only; not a verified preschool classification, distinct premises, or proof of operation. No personal information or residential addresses exported.")
    report["sources"]["other_private_license_screen"]=m
    write("other_private_preschool_candidate_regions.csv",[dict(region=k,active_name_screen_records=v) for k,v in sorted(regions.items())])
except Exception as e:report["sources"]["other_private_license_screen"]={"error":type(e).__name__+": "+str(e)}
report["release_status"]="research_only"
report["limitations"]=["Separate source vintages and record units; never sum unlike inventories as unique establishments.","Historical public sites are not current verified facilities.","Family preschool text matches are not coordinates.","No absence or shortage inference from missing points.","No public deployment; no capacity/enrolment/queue data collected."]
(OUT/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2),flush=True)
