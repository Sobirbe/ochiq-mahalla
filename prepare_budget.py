"""Tashabbusli budjet (Open Budget) files for the mahalla profile: web/atlas/budget/coverage.json and one file per
collected district, web/atlas/budget/<district>.json.

Input: research/openbudget/pilot/ (official records of winning initiatives, execution chronology, monitoring
visits; see research/openbudget/OPENBUDGET_DATA_DICTIONARY.md) and research/openbudget/openbudget_mahalla_crosswalk.csv.
Only crosswalk rows with method "verified_name" attach projects to a mahalla; every other project of the district
is kept in "unassigned" with the reason, so district figures still add up. Amounts stay in so'm as published;
missing values stay null. Nothing is invented: no coordinates, shares or statuses beyond the official fields.
"""
import csv
import json
from collections import defaultdict
from pathlib import Path

SRC = Path("research/openbudget")
OUT = Path("web/atlas/budget")
# Official category id -> plain category (the official title is kept beside it).
CAT = {11: "roads", 9: "lighting", 12: "water", 20: "electricity", 18: "gas", 2: "schools", 1: "preschools", 19: "preschools",
       3: "education_other", 4: "education_other", 17: "education_other", 6: "health", 5: "sports", 7: "playgrounds",
       8: "recreation", 15: "landscaping", 10: "drainage", 13: "community", 14: "cemeteries", 16: "other"}
VERIFIED = ("verified_name", "manually_verified")  # crosswalk methods that may carry money
# Pilot coverage: Open Budget district id -> Ochiq Mahalla district code.
PILOT = {"197": "1727265"}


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


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    projects = load("pilot/projects.csv")
    if not projects:
        (OUT / "coverage.json").write_text(json.dumps({"districts": {}}))
        print("budget: no data")
        return
    ex = {r["official_id"]: r for r in load("pilot/execution.csv")}
    mon = defaultdict(list)
    for r in load("pilot/monitoring.csv"):
        mon[r["official_id"]].append(r)
    cw = {r["ob_quarter_id"]: r for r in load("openbudget_mahalla_crosswalk.csv") if r["ob_quarter_id"]}
    polys = [r for r in load("openbudget_mahalla_crosswalk.csv") if r["method"] == "polygon_without_ob_quarter"]
    seasons = json.loads((SRC / "pilot/seasons.json").read_text())
    log = json.loads((SRC / "pilot/fetch_log.json").read_text())
    coverage = {}
    for ob_d, code in PILOT.items():
        mah, unassigned = defaultdict(list), []
        for p in (x for x in projects if x["district_id"] == ob_d):
            e, m = ex.get(p["official_id"], {}), sorted(mon.get(p["official_id"], []), key=lambda v: v["visit_date"] or "")
            last = m[-1] if m else None
            rec = {"id": p["official_id"], "y": int(p["year"]), "s": int(p["season"]), "cat": CAT.get(num(p["category_id"]) or 0, "other"), "cat_o": p["category"],
                   "text": p["description"], "votes": num(p["vote_count"]), "req": num(p["requested_amount_uzs"]), "grant": num(p["granted_amount_uzs"]),
                   "status": p["project_status"] or None, "deputy": p["deputy_project"] == "True", "partner": p["is_partnership"] == "True",
                   "contract": num(e.get("contract_sum_uzs")), "paid": num(e.get("treasury_paid_uzs")), "payments": num(e.get("payments_sum_uzs")),
                   "last_pay": e.get("last_payment_date") or None, "in_use": e.get("date_put_into_use") or None, "chron": bool(e.get("invest_object_id")),
                   "mon": {"n": len(m), "date": (last["visit_date"] or "")[:10], "status": last["construction_status"], "expected": last["expected_completion"] or None} if last else None,
                   "org": p["organization"] or None, "q": p["ob_quarter"], "url": p["official_url"]}
            c = cw.get(p["ob_quarter_id"])
            if c and c["method"] in VERIFIED and c["om_mahalla_ids"] and ";" not in c["om_mahalla_ids"]:
                mah[c["om_mahalla_ids"]].append(rec)
            else:
                rec["why"] = (c["method"] if c else "unmatched") + (": " + c["om_names"] if c and c["om_names"] else "")
                unassigned.append(rec)
        link = {}
        for q, c in cw.items():
            if c["om_district_code"] == code and c["om_mahalla_ids"]:
                for i in c["om_mahalla_ids"].split(";"):
                    link[i] = {"ob": int(q), "title": c["ob_title"], "m": c["method"], "note": c["note"]}
        for c in polys:
            if c["om_district_code"] == code:
                link[c["om_mahalla_ids"]] = {"ob": None, "title": None, "m": "none", "note": c["note"]}
        env = {f"{s['year']}-{s['season']}": s["district_totals"] for s in seasons if s["district_totals"] and s["district_totals"].get("totalBudgetSum")}
        (OUT / f"{code}.json").write_text(json.dumps({"code": code, "ob_district": int(ob_d), "link": link, "projects": mah, "unassigned": unassigned, "envelope": env},
                                                     ensure_ascii=False, separators=(",", ":")))
        coverage[code] = {"seasons": [f"{s['year']}-{s['season']}" for s in seasons], "first": min(s["year"] for s in seasons), "last": max(s["year"] for s in seasons),
                          "retrieved": log["retrieved_at"][:10], "scope": "pilot", "winners": sum(len(v) for v in mah.values()) + len(unassigned),
                          "matched": sum(len(v) for v in mah.values())}
    (OUT / "coverage.json").write_text(json.dumps({"districts": coverage, "source": "https://new.openbudget.uz/uz/initiative-budget",
                                                   "publisher": "O‘zbekiston Respublikasi Iqtisodiyot va moliya vazirligi — Ochiq budjet portali"},
                                                  ensure_ascii=False, separators=(",", ":")))
    print("budget:", {k: (v["winners"], v["matched"]) for k, v in coverage.items()})


if __name__ == "__main__":
    main()
