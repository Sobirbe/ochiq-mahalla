"""Fetch official SIAT CSVs into a review-only, reproducible snapshot."""
import csv, hashlib, io, json, re, time, urllib.request, sys
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

# Approved Stage 6 reference: id, name, unit multiplier, rows, first/last year,
# SHA256 of sorted normalized Code,year,value lines (not raw CSV bytes).
BASELINE = """1191,age_65_plus,1,221,2010,2026,9384e2122eec8cc29ac0132e56cae54ea98091f37da34536d40b33b71317e808
1362,outpatient,1,223,2010,2025,a32e2cd2aeedd205c8bc6d8f5bab420c8dc9d17e05843bb7af095738ca34f37b
1409,preschools,1,15,1991,2025,7b25820e58cc8471ae874c11b11125f2980ab1adcb179f19139d973c59a0ef83
1413,preschool_enrolment,1,15,2010,2025,62c61ea4b45f74873324470ab414ae331b066dc0d3c7e35271eed9ccfa8d5451
1418,hospitals,1,223,2010,2025,753db3324d7f4e94546e5d2dd80232ce80e721417e6d9cea393c69c6961a6b8c
1420,preschool_places,1,15,2010,2025,332140f3d48a1dda0556a86e41d7a5ccf01bd5677cecdf68e25ccfbc2437b19e
1432,hospital_beds,1000,223,2010,2025,f895d991b00dcabc16f78e93208895a94e6ea34b4f859ac1e3d70362a94645c4
1440,pupils,1,15,2010,2025,95378d393683473727f1b024e5f7e21e9af30e2313373cc7dd39e8f34a868b13
1875,unemployment_pct,1,221,2010,2025,7956cc0d8faaf18fdefb7e5fc34f48098df77888d09f46c08a8cdf8b825ba19a
1905,housing_m2,1000,221,2010,2025,e7c074a69022a9017bdfeb035ece81b12093f3835ea6d323ac3308b8c93d3ccc
1907,new_school_places,1000,221,2010,2025,62c67abafd0339e21180640903ce1d565d9733300041d5bd12c526496751845c
223,births,1,221,2010,2025,29ff71d6e4f3909753c633a572abed42ebad175e45799441c30650498ac63546
238,arrivals,1,222,2010,2025,2383a8fa47749f9dabb1820cc017dbb96b31afc12d22df0b32dd2fd192b47130
239,departures,1,221,2010,2025,c0bdb859e958ae70d315ee7d1df691df48ce6d867e816b1df0f9237c84466280
246,population,1000,221,2010,2026,e1dc9b58d33948c081cbf2c877ca56e8602a7ddca4d8e04d314c5256f0132724
256,active_enterprises,1,222,2010,2026,5fcda2a54b0a4dab38189cecf41cc6d6a0a99713d45f3e564f82facb22902d3c
259,new_enterprises,1,222,2010,2025,f92e6f6409248d51ac066c077912455d018fdd80f005e7ced3608fa7b5099b46
2631,water_housing_pct,1,221,2010,2025,a4ddb99d9e1db8e1c394e83a003dd96292ff2e8080af946ada4c758e67e07a6b
2706,retail_pc_uzs,1000,221,2010,2025,a4999242a9f35a198fdb62f90ccd8c1f1aae72005a2f0c0d6b4929f76caa8739
2837,age_7_13,1,221,2010,2026,0fc2293b773bf2acfd2f700cceb5f986f601bd1b5501ad26fe684c6fae41c654
2838,age_3_5,1,221,2010,2026,74316a4e3219c53c9e52afeeec7579a7cb37be57ccd101568f6a4a735c96a437
2846,doctors,1,223,2010,2025,c197a8d78040ddc35416e76e39206d0176534d27266150796f38ad32fd14cce6
3414,services_pc_uzs,1000,221,2020,2025,b3649eb0735cba195d3fefe1c11a450e44732268cb958514596454048c5df35e
3495,poverty_pct,1,15,2021,2025,ab629ff86019f4d16438e5fc112e7ed35744456908591455945546fb14bf4bf7
500,wage_uzs,1,221,2017,2025,7c0ef4d138c1bc907476c598487b7af7885a4b11b0d273dc578635f26c34a2b3
554,labour_force,1000,221,2010,2025,e08513d794f7c6c71baece5e4c0181f057b5674441cc9be7c3126e40f48a7dd5
567,employed,1000,221,2010,2025,86b7f24a0d03170dae810c0ec405b2d90f5790de3dd799b94607f10ad911d2a3
724,teachers,1,15,2010,2025,8a40859594f1f758575365c14a98542758960b060ea2bc2c6b914f04007dfc79
767,preschool_coverage_pct,1,15,2012,2025,6cb45e041ef8472d82477d4a9027901262fb1dae11d3a5b042276afae914efe6
829,schools,1,15,2000,2025,6a0b009191e8b244323d2053fe69a7ace86256b67d687077917072fff82dcbb6"""
LABELS = ["Code", "Klassifikator", "Klassifikator_ru", "Klassifikator_en", "Klassifikator_uzc"]
def parse(raw, multiplier, name):
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    fields = reader.fieldnames or []
    years = sorted(y for y in fields if re.fullmatch(r"(19|20)\d{2}", y))
    if len(fields) != len(set(fields)) or not years or not set(LABELS).issubset(fields):
        raise ValueError("Missing/duplicate columns or annual years")
    seen, observations, labels = set(), [], {}
    for row in reader:
        if None in row or any(v is None for v in row.values()):
            raise ValueError("Malformed CSV row")
        code = row["Code"].strip()
        if not re.fullmatch(r"\d{4}|\d{7}|\d{10}", code) or code in seen:
            raise ValueError("Invalid or duplicate territory code: "+code)
        seen.add(code)
        labels[code] = [row[k] for k in LABELS[1:]]
        for year in years:
            value = row[year].strip()
            if not value:
                raise ValueError("Missing observation: "+code+"/"+year)
            v = Decimal(value) * multiplier
            if not v.is_finite() or v < 0 or (name.endswith("_pct") and v > 100):
                raise ValueError("Out-of-range observation: "+code+"/"+year)
            observations.append((code, year, format(v.normalize(), "f") if v else "0"))
    if "1700" not in seen or not observations:
        raise ValueError("No national row or observations")
    observations.sort()
    digest = hashlib.sha256("".join(",".join(x)+"\n" for x in observations).encode()).hexdigest()
    return seen, years, observations, labels, digest
def download(i):
    errors=[]
    for host in ("api.siat.stat.uz", "siat.stat.uz"):
        url=f"https://{host}/media/uploads/sdmx/sdmx_data_{i}.csv"
        for attempt in range(2):
            try:
                request=urllib.request.Request(url, headers={"User-Agent":"OchiqMahalla-SIAT-Research/1.0","Cache-Control":"no-cache"})
                with urllib.request.urlopen(request, timeout=25) as response:
                    raw=response.read(10_000_001)
                    if len(raw)>10_000_000 or not raw: raise ValueError("Empty or oversized file")
                    return raw, response.geturl(), dict(response.headers)
            except Exception as exc:
                errors.append(str(exc))
                time.sleep(1)
    raise RuntimeError("; ".join(errors))
def run():
    import argparse
    p=argparse.ArgumentParser()
    p.add_argument("--out", default="siat_snapshot")
    p.add_argument("--local", help="Offline directory of original SIAT CSVs")
    p.add_argument("--ids", nargs="+")
    args=p.parse_args()
    out=Path(args.out); (out/"raw").mkdir(parents=True,exist_ok=True)
    results=[]; full=[]; maps={}
    for i,name,mult,rows,first,last,baseline in csv.reader(BASELINE.splitlines()):
        if args.ids and i not in args.ids: continue
        item={"siat_id":i,"indicator":name,"reference_sha256":baseline,"multiplier":int(mult)}
        try:
            if args.local:
                raw=(Path(args.local)/f"sdmx_data_{i}.csv").read_bytes(); url="offline fixture"; headers={}
            else:
                raw,url,headers=download(i)
            (out/"raw"/f"sdmx_data_{i}.csv").write_bytes(raw)
            item.update(source=url,raw_sha256=hashlib.sha256(raw).hexdigest(),last_modified=headers.get("Last-Modified"),etag=headers.get("ETag"))
            codes,years,obs,labels,digest=parse(raw,int(mult),name)
            flags=[]
            if len(codes)!=int(rows): flags.append("territorial row count changed")
            if years[0]!=first or years[-1]<last or len(years)!=int(years[-1])-int(years[0])+1: flags.append("historical coverage changed or nonconsecutive")
            if years[-1]>last: flags.append("new annual period")
            if len([c for c in codes if len(c)==4 and c!="1700"])!=14: flags.append("regional inventory changed")
            item.update(rows=len(codes),first_year=years[0],last_year=years[-1],observations=len(obs),normalized_sha256=digest,flags=flags,status="unchanged" if digest==baseline and not flags else "review_required")
            maps[name]={(c,y):v for c,y,v in obs}
            for c,y,v in obs:
                level="national" if c=="1700" else "region" if len(c)==4 else "district_city" if len(c)==7 else "subdivision"
                full.append([i,name,c,*labels[c],level,y,v])
        except Exception as exc:
            item.update(status="failed",error=str(exc))
        results.append(item)
    alerts=[]
    if "preschool_places" in maps and "preschool_enrolment" in maps:
        a,b=maps["preschool_places"],maps["preschool_enrolment"]
        latest=max(y for c,y in a)
        keys=[(c,y) for c,y in a if len(c)==4 and c!="1700" and y==latest and (c,y) in b]
        if len(keys)==14 and all(a[k]==b[k] for k in keys):
            alerts.append("Preschool capacity equals enrolment in every region for "+latest+"; utilisation remains suspended.")
    with (out/"candidate_long.csv").open("w",encoding="utf-8",newline="") as f:
        w=csv.writer(f); w.writerow(["siat_id","indicator",*LABELS,"level","year","value"]);w.writerows(full)
    report={"checked_at":datetime.now(timezone.utc).isoformat(),"mode":"review_only","datasets":results,"alerts":alerts}
    (out/"manifest.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    lines=["# SIAT update audit","","No approved research data are overwritten.","","| ID | Indicator | Status | Latest year | Flags/error |","|---|---|---|---|---|"]
    for r in results:
        note="; ".join(r.get("flags",[])) or r.get("error","")
        lines.append("| "+" | ".join([r["siat_id"],r["indicator"],r["status"],r.get("last_year","—"),note.replace("|","/").replace("\n"," ")])+" |")
    lines.extend(["","## Cross-dataset alerts",*(alerts or ["No alert triggered among successfully retrieved datasets."])])
    (out/"report.md").write_text("\n".join(lines)+"\n",encoding="utf-8")
    print("\n".join(lines))
    return 1 if any(r["status"]=="failed" for r in results) else 0
if __name__=="__main__":
    sys.exit(run())
