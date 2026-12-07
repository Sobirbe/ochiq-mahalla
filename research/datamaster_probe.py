import urllib.request, urllib.parse, re, json, pathlib, hashlib
from html.parser import HTMLParser
from collections import Counter
BASE="https://edcenters.datamaster.uz/"
class Page(HTMLParser):
    def __init__(self):super().__init__();self.scripts=[];self.inline=[];self.in_script=False;self.links=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="script":
            self.in_script=True
            if a.get("src"):self.scripts.append(a["src"])
        if tag=="a" and a.get("href"):self.links.append(a["href"])
    def handle_endtag(self,tag):
        if tag=="script":self.in_script=False
    def handle_data(self,d):
        if self.in_script:self.inline.append(d)
def fetch(url):
    req=urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla research public data audit/1.0"})
    with urllib.request.urlopen(req,timeout=25) as r:
        if urllib.parse.urlsplit(r.url).hostname!="edcenters.datamaster.uz":raise ValueError("external redirect")
        raw=r.read(150_000_001)
        if len(raw)>150_000_000:raise ValueError("size limit")
        return raw,r.headers.get("Content-Type")
out=pathlib.Path("probe");out.mkdir(exist_ok=True)
report={"source":BASE,"mode":"one-time read-only public frontend inspection","assets":[]}
try:
    raw,ct=fetch(BASE);p=Page();p.feed(raw.decode("utf-8"))
    report.update(html_bytes=len(raw),html_sha256=hashlib.sha256(raw).hexdigest())
    code=list(p.inline)
    for s in p.scripts:
        u=urllib.parse.urljoin(BASE,s)
        if urllib.parse.urlsplit(u).hostname!="edcenters.datamaster.uz":continue
        b,ct=fetch(u);code.append(b.decode("utf-8"));report["assets"].append({"url":u,"bytes":len(b),"content_type":ct})
    candidates=set()
    for c in code:
        for v in re.findall(r"""(?:fetch|axios\.get)\s*\(\s*['"]([^'"]+)['"]""",c):
            if not any(x in v for x in ("{","}")):candidates.add(v)
        for v in re.findall(r"""['"]([^'"\s]{1,150}\.(?:json|geojson|csv)(?:\?[^'"\s]*)?)['"]""",c):
            candidates.add(v)
    candidates.update(v for v in p.links if re.search(r"\.(json|csv|geojson)(\?|$)",v))
    report["candidates"]=[]
    def structure(x):
        if isinstance(x,list):
            return {"kind":"list","count":len(x),"fields":sorted({k for r in x[:100] if isinstance(r,dict) for k in r})}
        if isinstance(x,dict):return {k:structure(v) for k,v in x.items() if isinstance(v,(dict,list)) and not re.search(r"\d{7,}",k)}
        return type(x).__name__
    for v in sorted(candidates)[:12]:
        u=urllib.parse.urljoin(BASE,v)
        if urllib.parse.urlsplit(u).hostname!="edcenters.datamaster.uz":continue
        if urllib.parse.urlsplit(u).query:continue
        try:
            b,ct=fetch(u);entry={"url":u,"bytes":len(b),"content_type":ct,"sha256":hashlib.sha256(b).hexdigest()}
            try:
                x=json.loads(b);entry["structure"]=structure(x)
                def inspect(x):
                    if isinstance(x,list) and x and isinstance(x[0],dict):
                        keys={k for r in x[:100] for k in r}
                        for key in ("document_id","documentId","doc_id"):
                            if key in keys:
                                freq=Counter(str(r.get(key)) for r in x)
                                entry["document_type_counts"]={k:v for k,v in freq.items() if k.isdigit() and len(k)<6}
                                break
                    elif isinstance(x,dict):
                        for v in x.values():
                            if isinstance(v,(list,dict)):inspect(v)
                inspect(x)
            except (UnicodeError,ValueError):pass
            report["candidates"].append(entry)
        except Exception as e:report["candidates"].append({"url":u,"error":type(e).__name__+": "+str(e)})
except Exception as e:report["error"]=type(e).__name__+": "+str(e)

# Stage 13.1: institution registry audit; only district aggregates leave the runner.
import csv
from collections import defaultdict
try:
    u=next(e["url"] for e in report["candidates"] if e.get("structure",{}).get("centers"))
    raw,_=fetch(u); source_hash=hashlib.sha256(raw).hexdigest()
    x=json.loads(raw); centers=x["centers"]; geo=x.get("centers_geo",{})
    fam=[r for r in centers if str(r.get("doc_id"))=="374"]
    def present(v):return v is not None and str(v).strip() not in ("","[]","{}","null","None","0")
    def status(r):
        s=str(r.get("status","")).strip()
        return s if len(s)<40 else "other"
    def group(r):return tuple(str(r.get(k) or "Unknown") for k in ("region_id","region_uz","sub_region_id","sub_region_uz"))
    groups=defaultdict(list)
    for r in fam:groups[group(r)].append(r)
    def key(r):
        # Entity grouping is not a count of distinct premises.
        if present(r.get("tin")):return ("tin",str(r["tin"]))
        if present(r.get("pin")):return ("pin",str(r["pin"]))
        return ("registry",str(r.get("register_id") or r.get("uuid")))
    def stats(rr):
        c=Counter(status(r) for r in rr)
        return {"records":len(rr),"distinct_entity_keys":len({key(r) for r in rr}),"with_activity_address":sum(present(r.get("activity_address_uz")) or present(r.get("activity_address_ru")) for r in rr),"status_counts":dict(c)}
    report["family_preschools"]={"source_sha256":source_hash,"national":stats(fam),"district_groups":len(groups),"geocode_container_type":type(geo).__name__,"geocode_entries":len(geo),"geocode_value_types":dict(Counter(type(v).__name__ for v in (geo.values() if isinstance(geo,dict) else geo)))}
    if isinstance(geo,dict):
        sample=next(iter(geo.values()),None)
        if isinstance(sample,dict):report["family_preschools"]["geocode_fields"]=list(sample)
        if isinstance(sample,list):report["family_preschools"]["geocode_array_length"]=len(sample)
        # Match only identifiers internally; never export them.
        matches={}
        for k in ("uuid","register_id","register_number","tin","pin"):
            matches[k]=sum(present(r.get(k)) and str(r.get(k)) in geo for r in fam)
        report["family_preschools"]["geocode_key_match_counts"]=matches
    with (out/"family_preschool_district_counts.csv").open("w",encoding="utf-8",newline="") as stream:
        w=csv.writer(stream);w.writerow(["region_id","region","district_id","district","registry_records","distinct_entity_keys","with_activity_address","status_counts_json"])
        for g,rr in sorted(groups.items()):
            s=stats(rr);w.writerow([*g,s["records"],s["distinct_entity_keys"],s["with_activity_address"],json.dumps(s["status_counts"],ensure_ascii=False)])
    regions=defaultdict(list)
    for r in fam:regions[group(r)[:2]].append(r)
    report["family_preschools"]["region_counts"]=[dict(region=k[1],**stats(rr)) for k,rr in sorted(regions.items())]
except Exception as e:report["family_analysis_error"]=type(e).__name__+": "+str(e)

(out/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
print(json.dumps(report,indent=2,ensure_ascii=False))
