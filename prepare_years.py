"""Stamp the latest official years into the site's scripts, so every label follows the data.

The scripts carry tokens instead of fixed years:
  {{OY}}  latest year of official population (SIAT 246)          {{OY1}} the year after it (first projected year)
  {{OY5}} five years earlier (the passport's change period)       {{TY}}  first year of the district share trend
  {{KY}}  latest year of children aged 3-5 (SIAT 2838)            {{SY}}  latest year of children aged 7-13 (SIAT 2837)
and the counts of the walking-access study (kept up to date by research/access_refresh.py), uz/ru and _EN forms:
  {{EDU_N}} mahallas with school access shown   {{PC_N}} OpenStreetMap primary-care points
  {{OUT_N}} official outpatient facilities, {{OUT_Y}} their year   {{PC_MED}} median district map share (%)
  {{PC_80}} districts whose map is at least 80% complete
Run after the data steps (the years come from research/siat/current, kept up to date by research/siat_publish.py).
Fails the build if any token is left.
"""
import csv
import re
from pathlib import Path

import population as POP

RAW = Path("research/siat/current/raw")


def latest(ds):
    with open(RAW / f"sdmx_data_{ds}.csv", encoding="utf-8-sig") as f:
        rows = {r["Code"]: r for r in csv.DictReader(f)}
    return max(int(y) for y, v in rows["1700"].items() if y and y.isdigit() and v.strip())


def counts():
    from statistics import median
    with open("research/education_accessibility/mahalla_school_access.csv", encoding="utf-8") as f:
        import access_status as AS
        ov = AS.overlap()
        edu = sum(r["network_within_1000_routed_pct"] != "" and AS.status(r["screen_status"], r["mahalla_id"], ov) == 2 for r in csv.DictReader(f))
    with open("research/health_accessibility/facility_points.csv", encoding="utf-8") as f:
        pc = sum(r["facility_type"] == "primary" for r in csv.DictReader(f))
    with open("research/health_accessibility/district_completeness.csv", encoding="utf-8") as f:
        dc = list(csv.DictReader(f))
    shares = [float(r["primary_care_mapped_pct"]) for r in dc if r["primary_care_mapped_pct"]]
    out = {"EDU_N": edu, "PC_N": pc, "OUT_N": round(sum(float(r["official_outpatient_facilities"] or 0) for r in dc))}
    tokens = {k: f"{v:,}".replace(",", " ") for k, v in out.items()}
    tokens.update({k + "_EN": f"{v:,}" for k, v in out.items()})
    tokens["OUT_Y"] = max(r["official_year"] for r in dc if r["official_year"])
    tokens["PC_MED"] = round(median(shares))
    tokens["PC_80"] = sum(x >= 80 for x in shares)
    return tokens


def freshness(oy):
    """web/atlas/freshness.json: how current each automatically refreshed source is (shown on /imkoniyatlar)."""
    import json
    from email.utils import parsedate_to_datetime
    pub = json.loads((RAW.parent / "published.json").read_text())
    with open("research/siat/mahallas/history.csv", encoding="utf-8") as f:
        count = list(csv.DictReader(f))[-1]
    trade = json.loads(Path("web/atlas/trade.json").read_text())
    air = json.loads(Path("research/air_quality/report.json").read_text())
    reps = [json.loads(Path(f"research/{d}/report.json").read_text()) for d in ("education_accessibility", "health_accessibility")]
    osm = reps[0]["manifest"].get("uzbekistan.osm.pbf", {}).get("last_modified")
    out = {
        "siat": {"as_of": pub["published"], "last_year": oy},
        "count": {"as_of": count["updated_utc"], "last_year": int(count["year"])},
        "trade": {"as_of": trade["published"][:10], "last_year": int(trade["latest"]["common"]), "checked": trade["last_checked"][:10]},
        "air": {"last_year": max(int(y) for y in air["years"])},
        "access": {"as_of": min(r["checked_at"] for r in reps)[:10],
                   "osm": parsedate_to_datetime(osm).date().isoformat() if osm else None},
    }
    Path("web/atlas/freshness.json").write_text(json.dumps(out, separators=(",", ":")))
    return out


def main():
    oy = POP.OFFICIAL_LAST
    tokens = {"OY": oy, "OY1": oy + 1, "OY5": oy - 5, "TY": POP.TREND[0], "KY": latest(2838), "SY": latest(2837), **counts()}
    n = 0
    for p in sorted(Path("web").glob("*.js")):
        s = p.read_text(encoding="utf-8")
        if "{{" not in s:
            continue
        out = re.sub(r"\{\{([A-Z0-9_]+)\}\}", lambda m: str(tokens[m.group(1)]), s)
        left = re.findall(r"\{\{[A-Z0-9_]+\}\}", out)
        assert not left, (p, left)
        p.write_text(out, encoding="utf-8")
        n += 1
    print("years stamped:", tokens, "in", n, "scripts")
    print("freshness:", freshness(oy))


if __name__ == "__main__":
    main()
