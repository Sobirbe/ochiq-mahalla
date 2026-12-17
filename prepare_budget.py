"""Tashabbusli budjet (Open Budget) files for the mahalla profile: web/atlas/budget/coverage.json and one file per
collected district, web/atlas/budget/<district>.json.

Input, nationwide: research/openbudget/published/ (official lists of winning initiatives and, as collection proceeds,
their details, execution chronology and monitoring visits; written by research/openbudget/national_match.py) with
openbudget_district_status.csv: only districts that passed every check ("live") get a file; held districts are listed
in coverage.json with their status so the profile can say so. Before the national files exist, the pilot
(research/openbudget/pilot/, Toshkent tumani) is used. See research/openbudget/OPENBUDGET_DATA_DICTIONARY.md.
Only crosswalk rows verified by name or confirmed by a person attach projects to a mahalla; every other project of
the district is kept in "unassigned" with the reason, so district figures still add up. Amounts stay in so'm as published;
missing values stay null. Nothing is invented: no coordinates, shares or statuses beyond the official fields.
"""
import csv
from research.openbudget.validate_release import snapshot, stamp
import json
from collections import defaultdict, Counter
from pathlib import Path

SRC = Path("research/openbudget")
OUT = Path("web/atlas/budget")
# Official category id -> plain category (the official title is kept beside it).
CAT = {11: "roads", 9: "lighting", 12: "water", 20: "electricity", 18: "gas", 2: "schools", 1: "preschools", 19: "preschools",
       3: "education_other", 4: "education_other", 17: "education_other", 6: "health", 5: "sports", 7: "playgrounds",
       8: "recreation", 15: "landscaping", 10: "drainage", 13: "community", 14: "cemeteries", 16: "other"}
VERIFIED = ("verified_name", "manually_verified", "located")  # crosswalk methods that may carry money
# Pilot coverage: Open Budget district id -> Ochiq Mahalla district code.
PILOT = {"197": "1727265"}


_fund_p = Path("research/openbudget/fund/mahalla_fund.json")
_fund = json.loads(_fund_p.read_text()) if _fund_p.exists() else {}
FUND = {q: {"balance": v.get("balance"), "income": v["income"]["by_year"], "income_type": v["income"]["by_type"],
            "spending": v["spending"]["by_year"], "spend_cat": v["spending"].get("by_category") or {},
            "retrieved": v.get("retrieved", "")[:10]}
        for q, v in _fund.get("quarters", {}).items()}
FUND_UPDATED = (_fund.get("updated") or "")[:10]

def num(x):
    if x in (None, ""):
        return None
    try:
        v = float(x)
    except ValueError:
        return None
    return int(v) if v == int(v) else v


def load(name):
    p = SRC / name
    if not p.exists() or not p.stat().st_size:
        return []
    with p.open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


# Official category titles (Cyrillic, as published) -> plain category, for projects whose detail is not collected yet.
CAT_WORDS = [("мактабгача", "preschools"), ("умумтаълим", "schools"), ("бошқа таълим", "education_other"), ("соғлиқ", "health"),
             ("спорт", "sports"), ("болалар майдон", "playgrounds"), ("дам олиш", "recreation"), ("ободон", "landscaping"),
             ("ичимлик суви", "water"), ("электр", "electricity"), ("газ", "gas"), ("чироқ", "lighting"), ("йўл", "roads"),
             ("ариқ", "drainage"), ("зовур", "drainage"), ("гузар", "community"), ("қабристон", "cemeteries")]


def cat_of(cid, title):
    if num(cid) in CAT:
        return CAT[num(cid)]
    t = (title or "").lower()
    return next((k for w, k in CAT_WORDS if w in t), "other")


def load_gz(name):
    import gzip
    p = SRC / "published" / name
    if not p.exists():
        return []
    with gzip.open(p, "rt", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def record(p, d, e, m):
    """One project for the site: official list fields, plus detail/execution/monitoring when collected (None otherwise)."""
    last = m[-1] if m else None
    return {"id": p["official_id"], "y": int(p["year"]), "s": int(p["season"]), "cat": cat_of(d.get("category_id"), p["category"]), "cat_o": p["category"],
            "text": p["description"], "votes": num(p["vote_count"]), "req": max(0,num(p["requested_amount_uzs"]) or 0) or None, "grant": num(p["granted_amount_uzs"]) or None,  # a winner listed with 0 granted: amount not published, not zero
            "status": d.get("project_status") or None, "det": bool(d), "deputy": p["deputy_project"] == "True", "partner": p["is_partnership"] == "True",
            "contract": num(e.get("contract_sum_uzs")), "paid": num(e.get("treasury_paid_uzs")), "payments": num(e.get("payments_sum_uzs")),
            "last_pay": e.get("last_payment_date") or None, "in_use": e.get("date_put_into_use") or None, "chron": bool(e.get("invest_object_id")),
            "mon": {"n": len(m), "date": (last["visit_date"] or "")[:10], "status": last["construction_status"], "expected": last["expected_completion"] or None} if last else None,
            "org": d.get("organization") or None, "q": p["ob_quarter"], "url": p["official_url"]}


def build(districts, winners, details, ex, mon, cw, polys, seasons, env, retrieved, scope):
    coverage = {}
    objects = Counter(e.get("invest_object_id") for e in ex.values())
    for code, obs in districts.items():  # one map district may hold several Open Budget districts (e.g. Namangan)
        mah, unassigned = defaultdict(list), []
        for p in (x for x in winners if str(x["district_id"]) in obs):
            ob_d = str(p["district_id"])
            rec = record(p, details.get(p["official_id"], {}), ex.get(p["official_id"], {}), sorted(mon.get(p["official_id"], []), key=lambda v: v["visit_date"] or ""))
            # Builder details can include repeated totals or an object shared by several awards.
            obj = ex.get(p["official_id"], {}).get("invest_object_id")
            if rec["paid"] is not None or rec["payments"] is not None:
                if not (obj and objects[obj] == 1 and rec["grant"] and rec["paid"] is not None
                        and 0 < rec["paid"] <= rec["grant"] and rec["payments"] is not None
                        and abs(rec["paid"] - rec["payments"]) < .01):
                    rec.update(paid=None, last_pay=None, payment_review=True)
            if obj and objects[obj] > 1:
                rec["contract"] = None
            c = cw.get((ob_d, str(p["ob_quarter_id"])))
            if c and c["method"] in VERIFIED and c["om_mahalla_ids"] and ";" not in c["om_mahalla_ids"]:
                mah[c["om_mahalla_ids"]].append(rec)
            else:
                rec["why"] = (c["method"] if c else "unmatched") + (": " + c["om_names"] if c and c["om_names"] else "")
                unassigned.append(rec)
        link = {}
        for (d, q), c in cw.items():
            if d in obs and c["om_mahalla_ids"]:
                for i in c["om_mahalla_ids"].split(";"):
                    if link.get(i, {}).get("m") in VERIFIED and c["method"] not in VERIFIED:
                        continue  # a suggestion from a neighbouring Open Budget district never replaces a verified link
                    link[i] = {"ob": int(q), "title": c["ob_title"], "m": c["method"], "note": c["note"]}
        for c in polys:
            if str(c["ob_district_id"]) in obs:
                link[c["om_mahalla_ids"]] = {"ob": None, "title": None, "m": "none", "note": c["note"]}
        all_p = [r for v in mah.values() for r in v] + unassigned
        # Mahalla budjeti (research/openbudget/mahalla_fund.py): totals for the mahallas linked above, by their Open Budget ID.
        fund = {str(v["ob"]): FUND[str(v["ob"])] for v in link.values() if v.get("ob") is not None and str(v["ob"]) in FUND}
        (OUT / f"{code}.json").write_text(json.dumps({"code": code, "ob_districts": [int(o) for o in obs], "link": link, "projects": mah, "unassigned": unassigned,
                                                     "envelope": {o: env.get(o, {}) for o in obs}, "fund": fund,
                                                     "fund_updated": FUND_UPDATED}, ensure_ascii=False, separators=(",", ":")))
        coverage[code] = {"seasons": [f"{s['year']}-{s['season']}" for s in seasons], "first": min(s["year"] for s in seasons), "last": max(s["year"] for s in seasons),
                          "retrieved": retrieved, "scope": scope, "winners": len(all_p), "matched": sum(len(v) for v in mah.values()),
                          "details": sum(1 for r in all_p if r["det"])}
    return coverage


def unique_winners(records):
    """Only collapse identical awards. Conflicting identities need manual reconciliation."""
    seen = {}
    for row in records:
        key = row["official_id"]
        if not key or (key in seen and seen[key] != row):
            raise ValueError(f"Missing or conflicting winning project ID: {key}")
        seen[key] = row
    return list(seen.values())


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("*.json"):
        f.unlink()
    meta = {"source": "https://new.openbudget.uz/uz/initiative-budget",
            "publisher": "O‘zbekiston Respublikasi Iqtisodiyot va moliya vazirligi — Ochiq budjet portali"}
    cw_rows = load("openbudget_mahalla_crosswalk.csv")
    cw = {(str(r["ob_district_id"]), str(r["ob_quarter_id"])): r for r in cw_rows if r["ob_quarter_id"]}
    polys = [r for r in cw_rows if r["method"] == "polygon_without_ob_quarter"]
    status = load("openbudget_district_status.csv")
    if status and (SRC / "published" / "winners.csv.gz").exists():
        raw = list(load_gz("winners.csv.gz"))
        winners = unique_winners(raw)
        meta["duplicate_rows"] = len(raw) - len(winners)
        validated = snapshot(SRC / 'published', True)
        details = {r["official_id"]: r for r in validated['projects'].values()}
        ex = {r["official_id"]: r for r in validated["execution"].values()}
        mon = defaultdict(list)
        for r in validated["monitoring"].values():
            mon[r["official_id"]].append(r)
        # The pilot (same portal, collected first) fills details the national collector has not reached yet.
        for r in load("pilot/projects.csv"):
            details.setdefault(r["official_id"], r)
        for r in load("pilot/execution.csv"):
            ex.setdefault(r["official_id"], r)
        for r in load("pilot/monitoring.csv"):
            if r["official_id"] not in mon or not any(v.get("visit_date") == r["visit_date"] for v in mon[r["official_id"]]):
                mon[r["official_id"]].append(r)
        seasons = json.loads((SRC / "published/seasons.json").read_text())
        ep = SRC / "published/envelope.json"
        env = json.loads(ep.read_text())["districts"] if ep.exists() else {}
        st = json.loads((SRC / "published/status.json").read_text())
        award_date = min(stamp(p['retrieved_at']) for p in winners).date().isoformat()
        detail_date = max(stamp(p['retrieved_at']) for p in validated['projects'].values()).date().isoformat()
        meta['checks'] = dict(awards=award_date, details=detail_date, collected=st['last_run'][:10],
                              errors=st.get('errors'), missing=st.get('not_found'),
                              projects=len(validated['projects']), winners=len(winners))
        live = defaultdict(list)
        for s in status:
            if s.get("map_district_status", s["status"]) == "live":
                live[s["om_district_code"]].append(s["ob_district_id"])
        coverage = build(live, winners, details, ex, mon, cw, polys, seasons, env, award_date, "live")
        published = {d for districts in live.values() for d in districts}
        expected = [p for p in winners if p["district_id"] in published]
        if len(expected) != sum(c["winners"] for c in coverage.values()):
            raise ValueError("Winner counts do not reconcile with published districts")
        meta["known_grants"] = sum(num(p["granted_amount_uzs"]) or 0 for p in expected)
        for s in status:  # winners above the published envelope: shown with the district, with their size
            if s["om_district_code"] in coverage and s.get("envelope_over"):
                over = coverage[s["om_district_code"]].setdefault("over", {})
                for part in s["envelope_over"].strip(";").split(";"):
                    season, pct = part.split(":")
                    over[season] = max(over.get(season, 0), float(pct))
        for s in status:  # held districts: listed, no figures
            if s["om_district_code"] and s["om_district_code"] not in live:
                c = coverage.setdefault(s["om_district_code"], {"scope": "held", "winners": 0, "retrieved": st["last_run"][:10]})
                c["winners"] += int(s["winners"])
        meta["national"] = {"districts_live": len(live), "districts_held": len({s["om_district_code"] for s in status if s["om_district_code"] and s["om_district_code"] not in live}),
                            "details_remaining": st.get("remaining")}
    else:
        projects = load("pilot/projects.csv")
        if not projects:
            (OUT / "coverage.json").write_text(json.dumps({"districts": {}, **meta}))
            print("budget: no data")
            return
        ex = {r["official_id"]: r for r in load("pilot/execution.csv")}
        mon = defaultdict(list)
        for r in load("pilot/monitoring.csv"):
            mon[r["official_id"]].append(r)
        seasons = json.loads((SRC / "pilot/seasons.json").read_text())
        log = json.loads((SRC / "pilot/fetch_log.json").read_text())
        details = {p["official_id"]: p for p in projects}
        env = {ob: {f"{s['year']}-{s['season']}": s["district_totals"] for s in seasons if s["district_totals"] and s["district_totals"].get("totalBudgetSum")} for ob in PILOT}
        coverage = build({c: [o] for o, c in PILOT.items()}, projects, details, ex, mon, cw, polys, seasons, env, log["retrieved_at"][:10], "pilot")
    (OUT / "coverage.json").write_text(json.dumps({"districts": coverage, **meta}, ensure_ascii=False, separators=(",", ":")))
    print("budget:", {k: (v["winners"], v.get("matched")) for k, v in coverage.items()})
    summary()


def summary():
    """National page (/ochiq-byudjet): totals by year, sector, region and district, plus mahalla-budget totals."""
    meta = json.loads(Path("web/passport/meta.json").read_text())
    years, cats, regions, dists = defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0]), {}
    fund_tax, fund_bal, fund_n = defaultdict(float), 0.0, 0
    for f in sorted(OUT.glob("1*.json")):
        d = json.loads(f.read_text())
        code = d["code"]
        info = meta["districts"].get(code) or meta["districts"].get(code.split("+")[0])
        if not info:
            continue
        reg = info[1]
        projects = [p for v in d["projects"].values() for p in v] + d.get("unassigned", [])
        n, amount = len(projects), sum(p.get("grant") or 0 for p in projects)
        mahallas = len([k for k, v in d["projects"].items() if v])
        for p in projects:
            years[p["y"]][0] += 1; years[p["y"]][1] += p.get("grant") or 0
            cats[p.get("cat") or "other"][0] += 1; cats[p.get("cat") or "other"][1] += p.get("grant") or 0
        regions[reg][0] += n; regions[reg][1] += amount
        tax = 0.0
        for q in d.get("fund", {}).values():
            for y, v in (q.get("income") or {}).items():
                fund_tax[y] += v
            tax += sum((q.get("income") or {}).values())
            fund_bal += q.get("balance") or 0; fund_n += 1
        dists[code] = [info[0], reg, n, round(amount), mahallas, round(tax)]
    out = {"years": {y: [v[0], round(v[1])] for y, v in sorted(years.items())},
           "cats": {k: [v[0], round(v[1])] for k, v in sorted(cats.items(), key=lambda x: -x[1][1])},
           "regions": {k: [v[0], round(v[1])] for k, v in regions.items()}, "districts": dists,
           "fund": {"mahallas": fund_n, "balance": round(fund_bal), "income_by_year": {y: round(v) for y, v in sorted(fund_tax.items())},
                    "updated": FUND_UPDATED}}
    (OUT / "summary.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print("budget summary:", sum(v[0] for v in years.values()), "projects,", len(dists), "districts,", fund_n, "mahalla budgets")


if __name__ == "__main__":
    main()
