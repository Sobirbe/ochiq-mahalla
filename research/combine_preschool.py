"""Combine pinned preschool and demographic audit artifacts, aggregate research only."""
import csv,json,pathlib,statistics,math,hashlib
P=pathlib.Path("preschool_input"); C=pathlib.Path("child_input"); O=pathlib.Path("combined_audit");O.mkdir(exist_ok=True)
def read(p):
    with p.open(encoding="utf-8-sig",newline="") as f:return list(csv.DictReader(f))
def unique(rows,k):
    out={}
    for r in rows:
        key=r[k];assert key not in out,key;out[key]=r
    return out
def n(x):
    if x in ("",None):return None
    v=float(x);assert math.isfinite(v) and v>=0;return v
def write(name,rows,fields):
    with (O/name).open("w",encoding="utf-8",newline="") as f:
        w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(rows)
pr=json.loads((P/"matching_report.json").read_text()); cr=json.loads((C/"report.json").read_text())
assert pr["sha256"]=="e3ffe0ff39fad1ad69d458b2e43fa14777850a253b8e124d078b770b348b72df"
assert pr["district_demographic_context"]["normalized_sha256"]==cr["SIAT"]["normalized_sha256"]
D=unique(read(P/"district_demographic_context.csv"),"district_code")
M=unique(read(P/"mahalla_matching_aggregates.csv"),"mahalla_id")
pop=unique(read(C/"mahalla_child_estimates.csv"),"mahalla_id")
assert len(pop)==9471
assert set(M)<=set(pop)
assert sum(int(x["official_children_age_3_5"]) for x in D.values())==pr["district_demographic_context"]["matched_district_children"]
assert sum(int(x["deduplicated_active_registration_records"]) for x in D.values())==pr["district_demographic_context"]["matched_district_registration_records"]
# Only use active, deduplicated registration records; no invented capacity.
district=[]
for code,r in D.items():
    p=int(r["official_children_age_3_5"]); a=int(r["deduplicated_active_registration_records"]); e=int(r["explicit_match_records"])
    assert 0<=e<=a and p>0
    district.append(dict(district_code=code,region=r["region"],district=r["district"],official_children_age_3_5=p,active_registration_records=a,explicit_mahalla_matches=e,records_per_1000=round(1000*a/p,3),explicit_match_pct=round(100*e/a,2) if a else None))
district.sort(key=lambda r:r["district_code"])
write("district_registration_density.csv",district,list(district[0]))
# Keep suppression. Blank explicit counts mean suppressed or unavailable, not zero.
models=["soato_conditional_2026","worldpop_total_2026","ghsl_total_2025"]
out=[]
for mid,r in pop.items():
    matched=M.get(mid)
    if matched:assert matched["district_code"]==r["dist_code"],mid
    count=n(matched["explicit_count_min5"]) if matched else None
    vals={k:n(r[k]) for k in models}
    rates={k:(round(1000*count/v,3) if count is not None and v is not None and v>0 else None) for k,v in vals.items()}
    rr=[x for x in rates.values() if x is not None]
    out.append(dict(mahalla_id=mid,mahalla=r["name_lat"],district_code=r["dist_code"],region_key=r["reg_key"],explicit_registration_records_min5=count,**vals,**{k+"_records_per_1000":v for k,v in rates.items()},rate_min=min(rr) if len(rr)>=2 else None,rate_max=max(rr) if len(rr)>=2 else None,status="partial_text_matched_registration_density" if rr else "unavailable_or_suppressed"))
write("mahalla_partial_registration_density.csv",out,list(out[0]))
age=read(C/"raw_age_weights.csv")
aw=[n(r["worldpop_age_3_5_proxy"]) for r in age]
available=[v for v in aw if v is not None]
raw_diagnostics=dict(rows=len(age),finite_weights=len(available),positive_weights=sum(x>0 for x in available),zero_weights=sum(x==0 for x in available),sum_weights=sum(available))
common=[r for r in out if all(r[k+"_records_per_1000"] is not None for k in models)]
q=[r for r in out if r["explicit_registration_records_min5"] is not None]
covered=[r for r in out if r["soato_conditional_2026_records_per_1000"] is not None]
total_p=sum(r["official_children_age_3_5"] for r in district);total_a=sum(r["active_registration_records"] for r in district)
report=dict(source_runs={"preschools":47839345104,"population":47840223345},input_sha256={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in [P/"matching_report.json",P/"district_demographic_context.csv",P/"mahalla_matching_aggregates.csv",C/"report.json",C/"mahalla_child_estimates.csv",C/"raw_age_weights.csv"]},national_children=cr["SIAT"]["national"],district_groups=len(district),district_children=total_p,district_registrations=total_a,district_combined_rate=1000*total_a/total_p,mahalla_rows=len(out),mahallas_with_unsuppressed_explicit_counts=len(q),mahallas_with_soato_rate=len(covered),mahallas_with_three_rates=len(common),median_three_model_rate_range=statistics.median(r["rate_max"]-r["rate_min"] for r in common) if common else None,age_specific_model=cr["models"]["worldpop_age_2026"],raw_age_weight_diagnostics=raw_diagnostics,pilots=[r for r in district if r["district_code"] in {"1703203","1710229","1710240","1718236","1714401+1714212"}],limitations=["Registration density is not coverage, capacity, vacancies or waiting-list demand.","District grouping uses registered administrative geography; operating address may differ.","Mahalla numerator is only explicit unique text matches and is incomplete; counts under five suppressed, no zeros inferred.","Population denominators are modeled age-neutral district allocations; ranges are not confidence intervals.","Age-specific extraction yielded no calibrated districts and is excluded.","No rankings of mahalla shortage; no facility coordinates or personal data; no publication."])
(O/"report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
print(json.dumps(report,indent=2,ensure_ascii=False))
