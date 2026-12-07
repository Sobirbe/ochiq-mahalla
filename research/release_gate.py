"""Stage 12.8: fail-closed, review-only release audit. Python 3.10+, standard library."""
import argparse, collections, csv, gzip, hashlib, json, math, pathlib, sys
from datetime import datetime, timezone

FILES = ["research/stage12/"+x for x in ("indicator_registry.csv","mahalla_meta.csv","research_display_wide.csv.gz","source_manifest.csv","validation_summary.json")] + ["research/stage12_4/"+x for x in ("structural_peers.csv.gz","territorial_distributions.csv.gz","validation.json")]
GEO = ["mahalla_id","name_lat","dist_code","dist_lat","reg_key","reg_lat"]
STRATA = {"sentinel_vegetation_fraction","vegetation_change","vegetation_change_fine","joint_fine_heat_vegetation"}
STATUSES = {"eligible","missing","not_eligible"}
REVIEW = "research/refresh_review.md"
def need(ok, msg):
    if not ok: raise ValueError(msg)
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def rows(path):
    op = gzip.open if path.suffix == ".gz" else open
    with op(path,"rt",encoding="utf-8-sig",newline="") as f:
        rd = csv.DictReader(f)
        need(rd.fieldnames and len(set(rd.fieldnames)) == len(rd.fieldnames), f"{path}: duplicate or empty headers")
        for r in rd:
            need(None not in r and None not in r.values(), f"{path}: malformed row")
            yield r
def unique(seq, key):
    out={}
    for r in seq:
        k=key(r)
        need(k not in out, f"duplicate key: {k}")
        out[k]=r
    return out
def number(s):
    v=float(s)
    need(math.isfinite(v), "nonfinite value")
    return v
def quant(vals,p):
    j=(len(vals)-1)*p; a=int(j)
    return vals[a]+(vals[min(a+1,len(vals)-1)]-vals[a])*(j-a)
def near(x,y):
    return math.isclose(x,y,rel_tol=1e-7,abs_tol=1e-6)
def read_release(root, legacy=False):
    paths={p:root/p for p in FILES}
    hashes={p:sha(v) for p,v in paths.items()}
    reg=unique(rows(root/FILES[0]),lambda r:r["indicator"])
    public={k for k,r in reg.items() if r["release_status"]=="conditional research display"}
    held=set(reg)-public
    need(len(public)==28 and len(held)==7 and all(reg[k]["release_status"]=="experimental / hold" for k in held),"unexpected indicator policy")
    meta=unique(rows(root/FILES[1]),lambda r:r["mahalla_id"])
    wide=unique(rows(root/FILES[2]),lambda r:r["mahalla_id"])
    source_rows=unique(rows(root/FILES[3]),lambda r:(r["archive"],r["member"],r["selection"]))
    source={}
    for s in source_rows.values():
        k=(s["archive"],s["member"])
        if k in source:
            need(all(source[k][h]==s[h] for h in ("archive_sha256","member_sha256")),"conflicting hashes for the same source member")
        source[k]=s
    for s in source.values():
        for k in ("archive_sha256","member_sha256"):
            v=s[k]; need(len(v)==64 and all(c in "0123456789abcdef" for c in v),"invalid provenance hash")
    for r in reg.values():
        need((r["archive"],r["member"]) in source and all(r[k].strip() for k in ("unit","period","evidence_class","spatial_scope","rule")) and (bool(r["limitations"].strip()) or (legacy and r["indicator"]=="vegetation_change_fine")),"incomplete indicator provenance: "+r["indicator"])
    need(len(wide)==9471 and set(wide)==set(meta),"mapped ID inventory mismatch; boundary changes need a separate migration")
    need(len({r["reg_key"] for r in wide.values()})==14 and len({r["dist_code"] for r in wide.values()})==205,"geographic inventory changed")
    expected=set(GEO)|public|{k+"__status" for k in public}
    counts=collections.Counter(); region_counts=collections.Counter()
    data={}; scales={}; areas={}; geo={}; district_defs={}
    for mid,r in wide.items():
        need(mid.isdigit() and set(r)==expected,"unexpected display schema or identifier")
        geo[mid]=tuple(r[k] for k in GEO)
        d=r["dist_code"]; g=r["reg_key"]
        need(district_defs.setdefault(d,(g,r["dist_lat"],r["reg_lat"]))==(g,r["dist_lat"],r["reg_lat"]),"inconsistent district geography")
        m=meta[mid]; scales[mid]=m["vegetation_scale_m"]; areas[mid]=number(m["area_km2"])
        need(scales[mid] in ("20","100") and areas[mid]>0 and m["repaired"] in ("0","1"),"invalid geographic metadata")
        data[mid]={}
        for k in public:
            s=r[k+"__status"]; v=r[k].strip()
            need(s in STATUSES and bool(v)==(s=="eligible"),f"{mid}/{k}: missing/status mismatch")
            x=number(v) if v else None; data[mid][k]=x
            if x is None: continue
            u=reg[k]["unit"]
            need(u!="fraction" or 0<=x<=1,f"{mid}/{k}: fraction out of range")
            need(k not in {"district_unemployment","district_housing_water","saline_crop_share"} or 0<=x<=100,f"{mid}/{k}: share out of range")
            need(u not in {"people","m2","UZS","km","ug/m3"} or x>=0,f"{mid}/{k}: negative count or amount")
            need(k!="annual_hot_days_2025" or 0<=x<=366,f"{mid}/{k}: invalid day count")
            counts[k]+=1;region_counts[(g,k)]+=1
    for k in public:
        need(counts[k]==int(reg[k]["eligible"]),f"{k}: coverage count disagrees with registry")
    # Recalculate every distribution from the candidate values. District context is deduplicated.
    groups=collections.defaultdict(list)
    for mid,r in wide.items():
        for scope,g in (("national","UZB"),("region",r["reg_key"]),("district",r["dist_code"])):
            groups[scope,g].append(mid)
    drows=unique(rows(root/FILES[6]),lambda r:(r["indicator"],r["scope"],r["geography"],r["sampling_m"]))
    expected_cells=set(); district_fields={k for k in public if reg[k]["spatial_scope"].startswith("district")}
    for k in public:
        for (scope,g),ids0 in groups.items():
            if k in district_fields and scope=="district":continue
            for scale in (("20","100") if k in STRATA else ("all",)):
                key=(k,scope,g,scale);expected_cells.add(key)
                need(key in drows,f"missing distribution {key}")
                ids=[i for i in ids0 if scale=="all" or scales[i]==scale]
                if k in district_fields:
                    distinct={}
                    for i in ids:
                        d=wide[i]["dist_code"];x=data[i][k]
                        need(d not in distinct or data[distinct[d]][k]==x,f"inconsistent inherited district value: {d}/{k}")
                        distinct[d]=i
                    ids=list(distinct.values())
                vals=sorted(data[i][k] for i in ids if data[i][k] is not None)
                dr=drows[key]
                need(int(dr["total_units"])==len(ids) and int(dr["eligible_units"])==len(vals),f"stale distribution counts {key}")
                for name,p in zip(("p10","p25","median","p75","p90"),(.1,.25,.5,.75,.9)):
                    need((not vals and not dr[name]) or (bool(vals) and near(number(dr[name]),quant(vals,p))),f"stale distribution {key}/{name}")
    need(set(drows)==expected_cells,"unexpected distribution strata")
    # Peer eligibility and distance arithmetic; nearest-neighbor optimality still requires the research rebuild.
    eligible={}
    for mid,vs in data.items():
        pop=vs["ghsl_population_2025"];built=vs["ghsl_built_surface_2025"];a=areas[mid]
        if pop is not None and built is not None and 0<=built<=a*1e6 and pop>=0:
            eligible[mid]=(math.log1p(pop/a),math.log1p(100*built/(a*1e6)),math.log(a))
    columns=[sorted(v[j] for v in eligible.values()) for j in range(3)]
    iqr=[quant(v,.75)-quant(v,.25) for v in columns];need(all(v>0 for v in iqr),"degenerate peer scaling")
    links=collections.defaultdict(dict)
    for r in rows(root/FILES[5]):
        a,b,rank=r["mahalla_id"],r["peer_id"],int(r["neighbor_order"])
        need(a in eligible and b in eligible and a!=b and rank in range(1,6) and rank not in links[a],"invalid peer key")
        dist=number(r["distance"]);calc=math.sqrt(sum(((x-y)/z)**2 for x,y,z in zip(eligible[a],eligible[b],iqr)))
        need(dist>=0 and abs(dist-calc)<=0.000006,f"stale peer distance {a}/{b}")
        links[a][rank]=(b,dist)
    need(set(links)==set(eligible),"peer eligibility mismatch")
    for a,pp in links.items():
        need(set(pp)==set(range(1,6)) and len({v[0] for v in pp.values()})==5 and all(pp[i][1]<=pp[i+1][1]+1e-6 for i in range(1,5)),f"invalid peer set {a}")
    summary=json.loads((root/FILES[4]).read_text())
    comp=json.loads((root/FILES[7]).read_text())
    need(summary["mahalla"]==len(wide) and summary["eligible_research"]==sum(counts.values()) and summary["geometry_matches"]==len(wide),"stale database summary")
    need(comp["profiles"]==len(wide) and comp["eligible_values"]==sum(counts.values()) and comp["peer_eligible"]==len(eligible) and comp["peer_links"]==sum(map(len,links.values())) and comp["distribution_cells"]==len(drows) and comp["nonempty_distribution_cells"]==sum(int(r["eligible_units"])>0 for r in drows.values()),"stale comparison summary")
    return dict(hashes=hashes,reg=reg,public=public,geo=geo,meta=meta,wide=wide,counts=counts,region_counts=region_counts,source=source,
        totals=dict(mapped_polygons=len(wide),conditional_fields=len(public),held_fields=len(held),eligible_values=sum(counts.values()),peer_eligible=len(eligible),peer_links=sum(map(len,links.values())),distribution_cells=len(drows),nonempty_distribution_cells=sum(int(r["eligible_units"])>0 for r in drows.values())))
def main():
    p=argparse.ArgumentParser();p.add_argument("--candidate",default=".");p.add_argument("--baseline",default=".");p.add_argument("--out",default="refresh_audit");a=p.parse_args()
    out=pathlib.Path(a.out);out.mkdir(parents=True,exist_ok=True)
    report=dict(checked_at=datetime.now(timezone.utc).isoformat(),mode="review_only",publication="not performed",scientific_validation="not implied")
    rc=0
    try:
        croot,broot=pathlib.Path(a.candidate),pathlib.Path(a.baseline)
        b=read_release(broot, legacy=True); c=read_release(croot)
        need(c["geo"]==b["geo"] and c["meta"]==b["meta"],"boundary, metadata or identifier migration requires separate review")
        need(c["public"]==b["public"] and set(c["reg"])==set(b["reg"]),"release policy changed")
        changed=[k for k in FILES if b["hashes"][k]!=c["hashes"][k]]
        changes={}
        for k in sorted(c["public"]):
            n=sum((r[k],r[k+"__status"])!=(b["wide"][mid][k],b["wide"][mid][k+"__status"]) for mid,r in c["wide"].items())
            changes[k]=dict(changed_slots=n,baseline_eligible=b["counts"][k],candidate_eligible=c["counts"][k],metadata_changed=c["reg"][k]!=b["reg"][k])
        report.update(status="review_required" if changed else "unchanged",totals=c["totals"],changed_files=changed,candidate_sha256=c["hashes"],baseline_sha256=b["hashes"],indicator_changes=changes,regional_coverage=[dict(region=g,indicator=k,eligible=n) for (g,k),n in sorted(c["region_counts"].items())],limitations=["Mapped polygons are not the current official administrative count.","Upstream provenance hashes are recorded, not independently re-fetched.","Peer distances are checked, not global neighbor optimality.","No field validation, new source retrieval, or publication is performed."])
        if changed:
            note=croot/REVIEW;old=broot/REVIEW
            need(note.is_file() and note.read_text().strip() and (not old.is_file() or sha(note)!=sha(old)),"changed data require an updated research/refresh_review.md")
    except Exception as exc:
        report.update(status="blocked",error=str(exc));rc=1
    (out/"audit.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    lines=["# OCHIQ MAHALLA — release gate", "",f"Status: **{report['status']}**","", "Review only; nothing was deployed.", ""]
    if "error" in report:lines.append("Blocker: "+report["error"])
    if "totals" in report:
        lines += ["| Check | Count |","|---|---:|"]+[f"| {k} | {v:,} |" for k,v in report["totals"].items()]
        lines += ["","Changed inputs: "+(", ".join(report["changed_files"]) or "none"),"", "An unchanged or review-required result is not scientific approval."]
    (out/"report.md").write_text("\n".join(lines)+"\n");print("\n".join(lines));return rc
if __name__=="__main__":sys.exit(main())
