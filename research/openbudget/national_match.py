"""Open Budget nationwide: districts and mahallas matched to Ochiq Mahalla, a check per district, and the files the
site build reads.

Steps (all offline, from the collection on the openbudget-data branch, research/openbudget/national/):
 1. Districts. Open Budget district (id, title, region) -> Ochiq Mahalla district code (SOATO), by region and by
    normalised name (Cyrillic look-alike letters, apostrophes, "shaxri"/"shahri", "tumani"). Exactly one candidate
    in the same region is a verified match; anything else waits in the review list. A person can confirm a pair in
    district_map_manual.csv (who, when, why), which is applied first.
 2. Mahallas. crosswalk.match() inside every matched district (the same rules as the pilot, manual confirmations in
    crosswalk_manual.csv applied first).
 3. Check per district. A district goes live only if all of these hold:
      - the district match is verified (by name or by a person);
      - every winning project names a mahalla that is matched one-to-one (verified or confirmed by a person);
      - no official project ID appears twice, and the district has at least one listed winner;
      - where the official district envelope is published (two latest seasons): the deputies' winners add up to the
        deputies' quota (0.1 % tolerance) and the other winners stay within the general envelope plus partnership
        funds (0.5 % tolerance). Seasons with no published envelope are reported as "not available", not as passed.
    Every other district is held, with the reason, and its open items go to the review list.
 4. Files: openbudget_district_map.csv, openbudget_mahalla_crosswalk.csv (all districts),
    openbudget_district_status.csv, openbudget_review.csv and published/ (gzipped copies of the official lists the
    build reads; no personal or banking fields, which the collector never stores).

Nothing is invented: no amounts, statuses or matches are filled in. Missing values stay empty.

Usage: python3 research/openbudget/national_match.py NAMES_JSON MERGERS_JSON [NATIONAL_DIR]
       (names.json and mergers.json from a site build: web/atlas/)
"""
import csv, difflib, gzip, json, re, shutil, sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import crosswalk as CW  # noqa: E402

LOOK = str.maketrans("аоесрхуАОЕСРХКМТНВ", "aoecpxyAOECPXKMTHB")
OUT_DIR = HERE  # tests point this elsewhere
OM_DISTRICTS = HERE.parents[0] / "education_accessibility" / "district_accessibility.csv"


def dkey(s):
    """Key for a district or region title: Latin look-alikes, no apostrophes, unified kind words."""
    s = (s or "").translate(LOOK).lower()
    s = re.sub(r"[ʼʻ‘’'`ʹ]", "", s)
    s = s.replace("shaxri", "shahri").replace("shaxar", "shahar")
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r" tumani$", " t", s)
    s = re.sub(r" shahri$", " sh", s)
    return s


def rkey(s):
    s = dkey(s)
    for w in (" viloyati", " respublikasi"):
        s = s.replace(w, "")
    return s


def read_csv(p):
    if not p.exists():
        return []
    op = gzip.open if p.suffix == ".gz" else open
    with op(p, "rt", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write_csv(p, rows, fields=None):
    if not rows and not fields:
        return
    with p.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields or list(rows[0]), lineterminator="\n")
        w.writeheader(); w.writerows(rows)


def district_map(ob):
    om = {}
    for r in read_csv(OM_DISTRICTS):
        om[r["district_code"]] = (r["region"], r["district"])
    by_region = defaultdict(dict)
    for code, (reg, name) in om.items():
        by_region[rkey(reg)][dkey(name)] = (code, reg, name)
    regions = {str(r["id"]): r["title"] for r in ob["regions"]["regions"]}
    manual = {r["ob_district_id"]: r for r in read_csv(HERE / "district_map_manual.csv")}
    rows = []
    for d in sorted(ob["districts"], key=lambda d: (d["region_id"], d["title"])):
        reg = regions.get(str(d["region_id"]), "")
        base = {"ob_district_id": d["id"], "ob_district": d["title"], "ob_region_id": d["region_id"], "ob_region": reg}
        if str(d["id"]) in manual:
            m = manual[str(d["id"])]
            c = om.get(m["om_district_code"], ("", ""))
            rows.append({**base, "om_district_code": m["om_district_code"], "om_district": c[1], "om_region": c[0], "method": "manually_verified",
                         "note": f"manual: {m['verified_by']}, {m['verified_on']}; {m['note']}"})
            continue
        cand = by_region.get(rkey(reg), {})
        hit = cand.get(dkey(d["title"]))
        if hit:
            rows.append({**base, "om_district_code": hit[0], "om_district": hit[2], "om_region": hit[1], "method": "verified_name", "note": ""})
        else:
            near = difflib.get_close_matches(dkey(d["title"]), list(cand), n=1, cutoff=0.75)
            h = cand[near[0]] if near else None
            rows.append({**base, "om_district_code": h[0] if h else "", "om_district": h[2] if h else "", "om_region": h[1] if h else "",
                         "method": "probable" if h else "unmatched", "note": "spelling differs" if h else "no district of this name in the region"})
    # One Ochiq Mahalla district claimed twice is not one-to-one: hold both.
    claims = Counter(r["om_district_code"] for r in rows if r["method"] in ("verified_name", "manually_verified"))
    for r in rows:
        if r["method"] == "verified_name" and claims[r["om_district_code"]] > 1:
            r["method"], r["note"] = "ambiguous", "two Open Budget districts point to this district"
    return rows


def main(names_path, mergers_path, nat=None):
    nat = Path(nat) if nat else HERE / "national"
    names = json.loads(Path(names_path).read_text())
    mg = json.loads(Path(mergers_path).read_text())
    ob = json.loads((nat / "districts.json").read_text())
    quarters = json.loads((nat / "quarters.json").read_text())
    winners = read_csv(nat / "winners.csv")
    env = json.loads((nat / "envelope.json").read_text()) if (nat / "envelope.json").exists() else {"districts": {}, "seasons": []}

    dmap = district_map(ob)
    write_csv(OUT_DIR / "openbudget_district_map.csv", dmap)

    polys = defaultdict(list)
    for i, n, c in names:
        polys[c].append((str(i), n))
    by_d = defaultdict(list)
    for w in winners:
        by_d[str(w["district_id"])].append(w)
    manual = CW.load_manual()
    cw_all, status, review = [], [], []
    for dm in dmap:
        did, code = str(dm["ob_district_id"]), dm["om_district_code"]
        W = by_d.get(did, [])
        st = {"ob_district_id": did, "ob_district": dm["ob_district"], "ob_region": dm["ob_region"], "om_district_code": code, "om_district": dm["om_district"],
              "district_match": dm["method"], "winners": len(W), "granted_uzs": sum(int(float(w["granted_amount_uzs"])) for w in W if w["granted_amount_uzs"]),
              "projects_matched": 0, "projects_open": 0, "mahallas_to_review": 0, "duplicates": 0, "envelope": "", "status": "held", "reason": ""}
        reasons = []
        dup = [k for k, v in Counter(w["official_id"] for w in W).items() if v > 1]
        st["duplicates"] = len(dup)
        if dup:
            reasons.append(f"{len(dup)} duplicate official IDs")
        if dm["method"] not in ("verified_name", "manually_verified"):
            reasons.append("district match: " + dm["method"])
            review.append({"kind": "district", "ob_district_id": did, "ob_district": dm["ob_district"], "ob_region": dm["ob_region"], "ob_quarter_id": "",
                           "ob_title": "", "projects": len(W), "suggested_om_id": code, "suggested_om_name": dm["om_district"], "why": dm["method"] + (": " + dm["note"] if dm["note"] else "")})
            st["projects_open"] = len(W)
        else:
            rows = CW.match(quarters.get(did, []), W, polys.get(code, []), mg, manual, did, code)
            cw_all += rows
            ok = {str(r["ob_quarter_id"]) for r in rows if r["method"] in ("verified_name", "manually_verified") and r["om_mahalla_ids"] and ";" not in str(r["om_mahalla_ids"])}
            n_q = Counter(w["ob_quarter_id"] for w in W)
            st["projects_matched"] = sum(v for q, v in n_q.items() if q in ok)
            st["projects_open"] = len(W) - st["projects_matched"]
            for r in rows:
                q = str(r["ob_quarter_id"])
                if q and q not in ok and n_q.get(q):
                    st["mahallas_to_review"] += 1
                    review.append({"kind": "mahalla", "ob_district_id": did, "ob_district": dm["ob_district"], "ob_region": dm["ob_region"], "ob_quarter_id": q,
                                   "ob_title": r["ob_title"], "projects": n_q[q], "suggested_om_id": r["om_mahalla_ids"], "suggested_om_name": r["om_names"],
                                   "why": r["method"] + (": " + r["note"] if r["note"] else "")})
            if n_q.get(""):
                reasons.append(f"{n_q['']} projects name no mahalla")
            if st["projects_open"]:
                reasons.append(f"{st['projects_open']} projects in {st['mahallas_to_review']} mahallas not matched")
        # Envelope reconciliation where the official envelope is published.
        checks = []
        for season, e in (env["districts"].get(did) or {}).items():
            if not e or not e.get("totalBudgetSum"):
                checks.append(season + ": not available"); continue
            S = [w for w in W if f"{w['year']}-{w['season']}" == season]
            if any(not w["granted_amount_uzs"] for w in S):
                checks.append(season + ": granted amount missing"); reasons.append(season + " envelope: granted amount missing"); continue
            dep = sum(float(w["granted_amount_uzs"]) for w in S if w["deputy_project"] == "True")
            gen = sum(float(w["granted_amount_uzs"]) for w in S if w["deputy_project"] != "True")
            cap = (e.get("budgetSum") or 0) + (e.get("partnershipBudgetSum") or 0)
            dq = e.get("deputyBudgetSum") or 0
            good = gen <= cap * 1.005 and (abs(dep - dq) <= dq * 0.001 if dq else dep == 0)
            checks.append(f"{season}: {'ok' if good else 'MISMATCH'} (general {gen:.0f} of {cap:.0f}; deputies {dep:.0f} of {dq:.0f})")
            if not good:
                reasons.append(season + " envelope does not reconcile")
                review.append({"kind": "envelope", "ob_district_id": did, "ob_district": dm["ob_district"], "ob_region": dm["ob_region"], "ob_quarter_id": "", "ob_title": "",
                               "projects": len(S), "suggested_om_id": code, "suggested_om_name": dm["om_district"], "why": checks[-1]})
        if not W:
            reasons.append("no winning projects listed")
        st["envelope"] = "; ".join(checks) or "not available"
        st["reason"] = "; ".join(reasons)
        st["status"] = "held" if reasons else "live"
        status.append(st)

    write_csv(OUT_DIR / "openbudget_mahalla_crosswalk.csv", cw_all)
    write_csv(OUT_DIR / "openbudget_district_status.csv", status)
    write_csv(OUT_DIR / "openbudget_review.csv", sorted(review, key=lambda r: (r["ob_region"], r["ob_district"], -int(r["projects"]))),
              ["kind", "ob_district_id", "ob_district", "ob_region", "ob_quarter_id", "ob_title", "projects", "suggested_om_id", "suggested_om_name", "why"])
    pub = OUT_DIR / "published"
    pub.mkdir(exist_ok=True)
    for name in ("winners.csv", "projects.csv", "execution.csv", "monitoring.csv"):
        if (nat / name).exists():
            with (nat / name).open("rb") as f, gzip.GzipFile(pub / (name + ".gz"), "wb", mtime=0) as g:
                shutil.copyfileobj(f, g)
    for name in ("seasons.json", "envelope.json", "status.json"):
        if (nat / name).exists():
            shutil.copy(nat / name, pub / name)
    live = [s for s in status if s["status"] == "live"]
    summary = {"districts": len(status), "live": len(live), "held": len(status) - len(live), "winners": len(winners),
               "winners_live": sum(s["winners"] for s in live), "review_items": len(review),
               "district_match": dict(Counter(d["method"] for d in dmap)), "mahalla_match": dict(Counter(r["method"] for r in cw_all))}
    (pub / "summary.json").write_text(json.dumps(summary, indent=1))
    print(json.dumps(summary, indent=1))
    return summary


if __name__ == "__main__":
    main(*sys.argv[1:4])
