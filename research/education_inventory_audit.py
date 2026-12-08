import pathlib,json,base64,gzip,csv,hashlib,urllib.request,re,math
from collections import Counter,defaultdict
O=pathlib.Path("inventory_audit");O.mkdir(exist_ok=True)
def load(p):
    b=pathlib.Path(p).read_bytes();return json.loads(gzip.decompress(base64.b64decode(b))),hashlib.sha256(b).hexdigest()
school,sha=load("web/giga-profiles.b64")
kg,ksha=load("web/preschools.b64")
report={"commit_inventory":"existing website assets","giga":{"sha256":sha,"rows":len(school),"row_lengths":dict(Counter(len(r) for r in school))},"osm_preschools":{"sha256":ksha,"rows":len(kg),"row_lengths":dict(Counter(len(r) for r in kg))}}
# Public school layer: coordinates and school names only. No individual contacts.
def coord(r,lon_first=False):
    try:
        lat,lon=(float(r[1]),float(r[0])) if lon_first else (float(r[0]),float(r[1]))
        return math.isfinite(lat) and math.isfinite(lon) and 37<=lat<=46 and 55<=lon<=74
    except (TypeError,ValueError,IndexError):return False
report["giga"]["valid_coordinate_records"]=sum(coord(r,True) for r in school)
report["giga"]["unique_coordinate_pairs"]=len({(float(r[0]),float(r[1])) for r in school if coord(r,True)})
assert report["giga"]["valid_coordinate_records"]>10000,"Giga coordinate schema validation failed"
report["osm_preschools"]["valid_coordinate_records"]=sum(coord(r) for r in kg)
report["osm_preschools"]["unique_coordinate_pairs"]=len({(float(r[0]),float(r[1])) for r in kg if coord(r)})
with (O/"giga_school_public_points.csv").open("w",newline="",encoding="utf-8") as f:
    w=csv.writer(f);w.writerow(["source_row","lat","lon","school_name"])
    for i,r in enumerate(school):
        if coord(r,True):w.writerow([i,float(r[1]),float(r[0]),str(r[2] or "")])
# Verify document category labels, without collecting identifiers or addresses.
try:
    base="https://edcenters.datamaster.uz/"
    def fetch(url):
        with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"OchiqMahalla public inventory audit"}),timeout=50) as r:return r.read(150_000_001)
    html=fetch(base).decode();asset=re.search(r"""['"](data\.[a-f0-9]+\.json)['"]""",html)[1]
    raw=fetch(base+asset);assert len(raw)<=150_000_000
    data=json.loads(raw)
    groups=defaultdict(list)
    for r in data["centers"]:groups[str(r.get("doc_id"))].append(r)
    cats=[]
    for key,rr in sorted(groups.items()):
        # Document labels are classification data; never output names of licensees.
        labels=Counter(str(r.get("doc_en") or r.get("doc_uz") or "") for r in rr)
        cats.append({"doc_id":key,"document_label":labels.most_common(1)[0][0],"records":len(rr),"active":sum(r.get("status")=="ACTIVE" for r in rr)})
    report["datamaster"]={"sha256":hashlib.sha256(raw).hexdigest(),"document_categories":cats,"note":"Mixed education licenses cannot be assigned to preschool without subtype evidence."}
except Exception as e:report["datamaster_error"]=type(e).__name__+": "+str(e)
(O/"inventory_report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
