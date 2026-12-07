"""Privacy-preserving mahalla address matching. No row-level outputs."""
import json, re, unicodedata, urllib.request, hashlib, pathlib, csv, time
from collections import Counter, defaultdict
OUT=pathlib.Path("probe");OUT.mkdir(exist_ok=True)
BASE="https://edcenters.datamaster.uz/"
def fetch(url,limit):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla public research audit"}),timeout=45) as r:
        raw=r.read(limit+1)
        if len(raw)>limit:raise ValueError("response exceeds limit")
        return raw
html=fetch(BASE,2_000_000).decode()
path=re.search(r"""['"](data\.[a-f0-9]+\.json)['"]""",html)
assert path,"source asset not discovered"
url=BASE+path[1];raw=fetch(url,150_000_000);payload=json.loads(raw)
# Normalize both Uzbek scripts, without conflating unrelated geographical names.
CYR=dict(zip("абвгдежзийклмнопрстуфхцчшъьэюяўқғҳёы","a b v g d e j z i y k l m n o p r s t u f x ts ch sh '' '' e yu ya o q g h yo i".split()))
CYR.update({"ў":"o","ъ":"","ь":"","ғ":"g","қ":"q","ҳ":"h","щ":"sh","ң":"ng","ә":"a","ө":"o","ү":"u","і":"i"})
def norm(s):
    s=unicodedata.normalize("NFKC",str(s or "")).lower()
    s="".join(CYR.get(c,c) for c in s)
    s=re.sub(r"['‘’ʻʼ\`´]+","",s)
    s=unicodedata.normalize("NFKD",s)
    s="".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+"," ",s).strip()
def region(s):
    s=norm(s).replace("surxandaryo","surxondaryo")
    return re.sub(r" (viloyati|respublikasi)$","",s)
def district(s):
    s=norm(s)
    s=re.sub(r" (tumani|tuman|shahri|shahar|rayoni|rayon)$","",s)
    return s
names=json.loads(pathlib.Path("web/directory/regions.json").read_text())
dirs={}; byregion=defaultdict(list); all_ids=set()
for i,r in enumerate(names):
    for code,(dn,mm) in json.loads(pathlib.Path(f"web/directory/{i}.json").read_text()).items():
        dirs[code]=(r,dn,[(str(mid),n,norm(n)) for mid,n in mm])
        byregion[region(r)].append(code)
        for mid,n in mm:
            assert str(mid) not in all_ids
            all_ids.add(str(mid))
assert len(all_ids)==9471
print("Directory checked:",len(all_ids),flush=True)
active=[r for r in payload["centers"] if str(r.get("doc_id"))=="374" and r.get("status")=="ACTIVE"]
def addr(r):
    # Use operating addresses only; never use owner registration address.
    v=r.get("activity_address_uz") or r.get("activity_address_ru") or ""
    return v if isinstance(v,str) else ""
def source_group(r):return (str(r.get("region_id") or ""),str(r.get("sub_region_id") or ""),str(r.get("region_uz") or ""),str(r.get("sub_region_uz") or ""))
groups=defaultdict(list)
for r in active:groups[source_group(r)].append(r)
cross={}; audit=[]
for g,rr in sorted(groups.items()):
    ri,di,rn,dn=g; possible=byregion.get(region(rn),[])
    # A numeric code is trusted only if its geography also agrees.
    exact=[c for c in possible if norm(dirs[c][1])==norm(dn)]
    short=[c for c in possible if district(dirs[c][1])==district(dn)]
    hit=exact if exact else short
    aliases={
        ("andijon","jalolquduq tumani"):"1703211",
        ("qashqadaryo","shahrisabz sh"):"1710405",
        ("namangan","namangan tumani"):"1714401+1714212",
        ("namangan","namangan shahri"):"1714401+1714212",
        ("samarqand","kattaqorgon shahri"):"1718406",
        ("sirdaryo","xavast tumani"):"1724235",
        ("toshkent","pskent tumani"):"1727250",
        ("xorazm","xiva sh"):"1733406",
        ("qoraqalpogiston","ellikkala tumani"):"1735250"}
    alias=aliases.get((region(rn),norm(dn)))
    if len(hit)==1:cross[g]=hit[0]
    elif alias in possible:cross[g]=alias
    audit.append([ri,di,rn,dn,len(rr),cross.get(g,""),("explicit_alias" if alias and cross.get(g)==alias and len(hit)!=1 else "unique_name") if g in cross else "unresolved"])
# Address format marker evidence. Use complete words and explicit mahalla markers.
MARK=r"(?:mfy|ofy|qfy|mahalla|mahallasi|mahalla fuqarolar yigini|ovul fuqarolar yigini|ms[gk]|mfg)"
def is_marked(a,n):
    return bool(re.search(r"(?<![a-z0-9])"+re.escape(n)+r" "+MARK+r"(?![a-z0-9])",a) or re.search(r"(?<![a-z0-9])"+MARK+r" "+re.escape(n)+r"(?![a-z0-9])",a))
# Dedupe identical active entity+operating address only when an address and entity key exist.
# No identifiers or addresses are emitted. Different premises are not collapsed.
def entity(r):
    for k in ("tin","pin","register_id","uuid"):
        v=str(r.get(k) or "").strip()
        if v and v!="0":return k,v
    return None
patterns={}
for c,(_,_,mm) in dirs.items():
    patterns[c]=[]
    for mid,n,k in mm:
        base=re.sub(r" (mfy|ofy|qfy|msg|msk|mfg)$","",k)
        variants={base}
        if c.startswith("1735"):
            variants.update([base.replace("w","o"),base.replace("w","u")])
        variants.discard("")
        if not variants:continue
        pat="(?:"+"|".join(re.escape(v) for v in sorted(variants,key=lambda v:(-len(v),v)))+")"
        patterns[c].append((mid,n,re.compile(r"(?<![a-z0-9])(?:"+pat+r" "+MARK+r"|"+MARK+r" "+pat+r")(?![a-z0-9])"),re.compile(r"(?<![a-z0-9])"+pat+r"(?![a-z0-9])") if len(base)>=4 else None))
seen=set();units=[];duplicates=0
for r in active:
    a=norm(addr(r));e=entity(r)
    k=(e,source_group(r),a)
    if e and a and k in seen:duplicates+=1;continue
    if e and a:seen.add(k)
    units.append(r)
print("Retained record units:",len(units),flush=True)
counts=Counter();regional=defaultdict(Counter);dc=defaultdict(Counter);mc=defaultdict(Counter);sensitivity=Counter()
for ix,r in enumerate(units):
    if ix%5000==0:print("Processed:",ix,flush=True)
    g=source_group(r);code=cross.get(g);a=norm(addr(r));reg=g[2] or "Unknown"
    if not a:st="no_operating_address"
    elif not code:st="district_unresolved"
    else:
        # Registration geography is a restriction, not verified operating geography.
        candidates=patterns[code]
        strict=[(mid,n) for mid,n,p,q in candidates if p.search(a)]
        loose=[(mid,n) for mid,n,p,q in candidates if q is not None and q.search(a)]
        if len(strict)==1:
            mid,n=strict[0];st="explicit_unique";mc[(code,mid,n)][st]+=1
        elif len(strict)>1:st="explicit_ambiguous"
        elif len(loose)==1:
            mid,n=loose[0];st="unmarked_unique";mc[(code,mid,n)][st]+=1
        elif loose:st="unmarked_ambiguous"
        else:st="no_name_match"
        sensitivity["explicit_unique"]+=len(strict)==1
        sensitivity["unique_loose_only"]+=not strict and len(loose)==1
    counts[st]+=1;regional[reg][st]+=1
    if code:dc[code][st]+=1
assert sum(counts.values())==len(units)
# Retain aggregate counts only, suppress 1-4 at mahalla level; missing is not zero.
# Include no row-level names, addresses, coordinates, personal or registration identifiers.
with (OUT/"district_crosswalk.csv").open("w",encoding="utf-8",newline="") as f:
    w=csv.writer(f);w.writerow(["source_region_id","source_district_id","region","district","active_records","mapped_district_code","match"]);w.writerows(audit)
states=["explicit_unique","explicit_ambiguous","unmarked_unique","unmarked_ambiguous","no_name_match","no_operating_address","district_unresolved"]
with (OUT/"district_matching.csv").open("w",encoding="utf-8",newline="") as f:
    w=csv.writer(f);w.writerow(["district_code","region","district","deduplicated_records",*states])
    for c,cc in sorted(dc.items()):w.writerow([c,*dirs[c][:2],sum(cc.values()),*[cc[s] for s in states]])
with (OUT/"mahalla_matching_aggregates.csv").open("w",encoding="utf-8",newline="") as f:
    w=csv.writer(f);w.writerow(["district_code","mahalla_id","mahalla","explicit_count_min5","unmarked_count_min5"])
    for (c,i,n),cc in sorted(mc.items()):
        if max(cc.values())>=5:w.writerow([c,i,n,*[cc[s] if cc[s]>=5 else "" for s in ("explicit_unique","unmarked_unique")]])
report=dict(source=url,sha256=hashlib.sha256(raw).hexdigest(),active_records=len(active),identical_entity_address_duplicates=duplicates,retained_record_units=len(units),source_district_groups=len(groups),crosswalk_groups=len(cross),mapped_districts=len(set(cross.values())),matched_status=dict(counts),mahallas_with_explicit_match=sum(cc["explicit_unique"]>0 for cc in mc.values()),mahallas_with_explicit_count_min5=sum(cc["explicit_unique"]>=5 for cc in mc.values()),regions={k:dict(v) for k,v in regional.items()},limitations=["Text match, not verified facility location","Registration district used to constrain matches; may differ from operating district","Unmarked matches are exploratory and not published as verified","Duplicate entity/address record removal is not confirmed establishment deduplication","No capacity, enrolment, demand or walking-access estimates","No personal identifiers, residential addresses or precise coordinates retained"])

# District demand context: the official 3–5 age group is not the full preschool-age group.
try:
    import sys
    sys.path.insert(0,str(pathlib.Path("research").resolve()))
    import siat_update
    raw_siat,siat_url,_=siat_update.download("2838")
    codes,years,obs,labels,digest=siat_update.parse(raw_siat,1,"age_3_5")
    latest=max(years)
    population={c:int(float(v)) for c,y,v in obs if y==latest}
    # Registration records and child counts are not verified capacity or coverage.
    output=[];included=set();total_records=0;total_children=0
    for c,cc in sorted(dc.items()):
        parts=c.split("+")
        if any(k not in population or population[k]<=0 for k in parts):continue
        n=sum(cc.values());p=sum(population[k] for k in parts)
        output.append([c,*dirs[c][:2],latest,p,n,round(n*1000/p,3),cc["explicit_unique"],cc["unmarked_unique"]])
        included.add(c);total_records+=n;total_children+=p
    with (OUT/"district_demographic_context.csv").open("w",encoding="utf-8",newline="") as f:
        w=csv.writer(f);w.writerow(["district_code","region","district","population_reference_year","official_children_age_3_5","deduplicated_active_registration_records","registration_records_per_1000_children_age_3_5","explicit_match_records","unmarked_match_records"]);w.writerows(output)
    report["pilot_districts"]=[dict(code=row[0],region=row[1],district=row[2],children_age_3_5=row[4],registration_records=row[5],records_per_1000=row[6],explicit_matches=row[7]) for row in output if (district(row[2]) in {"kokdala","urgut","koson","namangan","andijon"} or row[0]=="1714401+1714212")]
    report["district_demographic_context"]={"source":siat_url,"raw_sha256":hashlib.sha256(raw_siat).hexdigest(),"normalized_sha256":digest,"year":latest,"districts":len(included),"national_age_3_5":population.get("1700"),"matched_district_children":total_children,"matched_district_registration_records":total_records,"excluded_from_demographic_join":len(units)-total_records,"interpretation":"Registration-record density, not kindergarten coverage, capacity, enrollment or queue."}
except Exception as e:report["district_demographic_error"]=type(e).__name__+": "+str(e)


# Diagnose known administrative terminology without outputting addresses.
report["unresolved_district_groups"]=[dict(region=r[2],district=r[3],active_records=r[4]) for r in audit if not r[5]]
marker_vocab=("mfy","ofy","qfy","mahalla","mahallasi","mfg","msk","msg","mfj","mfq","awil","auyl","aul","ovul","qishloq","mahallesi","maxalla","maxallasi","mahalle","makhalla","makhallia","makhallya","jiyin","jiyn","jiyini","puqaralar","fuqarolar")
marker_counts=defaultdict(Counter)
for r in units:
    reg=region(source_group(r)[2])
    if reg not in {"qoraqalpogiston","namangan","samarqand","fargona"}:continue
    tokens=set(norm(addr(r)).split())
    for k in marker_vocab:
        if k in tokens:marker_counts[reg][k]+=1
report["address_marker_diagnostics"]={k:dict(v) for k,v in marker_counts.items()}

(OUT/"matching_report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
