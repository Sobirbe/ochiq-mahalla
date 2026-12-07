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
(out/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
print(json.dumps(report,indent=2,ensure_ascii=False))
