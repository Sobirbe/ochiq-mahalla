"""Monthly refresh of walking access to schools and health care (.github/workflows/access-refresh.yml).

The workflow reruns research/education_accessibility.py and research/health_accessibility.py on the latest
OpenStreetMap extract (Geofabrik); this script turns their outputs into the files the site reads and decides
whether the new results can be published:

  research/education_accessibility/  mahalla_school_access.csv (school rows, key columns), district_ and
                                      region_accessibility.csv, report.json, input_manifest.json
  research/health_accessibility/     mahalla_health_access.csv (key columns), facility_points.csv, district_ and
                                      region_accessibility.csv, report.json, input_manifest.json
  (district_completeness.csv is recomputed afterwards by completeness.py inside the built image)

Checks against the results in use (a run that fails any of them is held for review):
  * all 9,471 mahallas present, for every facility type;
  * schools: the number of mahallas shown changes by at most 5%; the national share of children within 1 km
    by at most 3 percentage points; the school list itself is fixed (Giga), so its count must not change;
  * health: mapped primary-care points fall by at most 10% (OpenStreetMap edits can remove points) and the
    national share within 2 km falls by at most 3 points (it can rise as facilities are mapped).

Usage: python3 research/access_refresh.py EDU_OUT HEALTH_OUT    (the scripts' accessibility_audit/, health_audit/)
Exit codes: 0 no change, 10 publish, 20 hold for review.
"""
import csv
import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
EDU, HEALTH = HERE / "education_accessibility", HERE / "health_accessibility"
EDU_COLS = ["mahalla_id", "routed_share_pct", "mean_network_m_routed", "network_within_1000_routed_pct",
            "network_within_2000_routed_pct", "network_within_1000_assigned_pct", "network_within_2000_assigned_pct",
            "screen_status"]
HEALTH_COLS = ["mahalla_id", "facility_type", "routed_share_pct", "mean_network_m_routed", "network_within_1000_routed_pct",
               "network_within_2000_routed_pct", "network_within_5000_routed_pct", "screen_status"]
COPY = ["district_accessibility.csv", "region_accessibility.csv", "report.json", "input_manifest.json"]


def rows(path):
    with open(path, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write(path, cols, data):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore", lineterminator="\r\n")  # the study scripts write CRLF
        w.writeheader()
        w.writerows(data)


def shown(data):
    return sum(r["screen_status"] == "eligible_research" and r["network_within_1000_routed_pct"] != "" for r in data)


def national(report, kind, key):
    return float(report["summary"][kind]["national"][key])


def check(edu_out, health_out, edu_cur=EDU, health_cur=HEALTH):
    """(problems, notes, new tables)"""
    problems, notes = [], []
    e_rows = [r for r in rows(edu_out / "mahalla_accessibility.csv") if r["facility_type"] == "school"]
    h_rows = rows(health_out / "mahalla_accessibility.csv")
    e_rep = json.loads((edu_out / "report.json").read_text())
    h_rep = json.loads((health_out / "report.json").read_text())
    e_old = json.loads((edu_cur / "report.json").read_text())
    h_old = json.loads((health_cur / "report.json").read_text())
    if len({r["mahalla_id"] for r in e_rows}) != 9471 or len(e_rows) != 9471:
        problems.append(f"schools: {len(e_rows)} mahalla rows, expected 9,471")
    kinds = sorted({r["facility_type"] for r in h_rows})
    if len(h_rows) != 9471 * len(kinds) or "primary" not in kinds:
        problems.append(f"health: {len(h_rows)} rows for {kinds}")
    if e_rep["facilities"]["school"]["records"] != e_old["facilities"]["school"]["records"]:
        problems.append("schools: the Giga school list changed")
    n_new, n_old = shown(e_rows), shown(rows(edu_cur / "mahalla_school_access.csv"))
    if abs(n_new - n_old) > 0.05 * n_old:
        problems.append(f"schools: mahallas shown {n_old} -> {n_new}")
    a, b = national(e_old, "school", "network_within_1000_routed_pct"), national(e_rep, "school", "network_within_1000_routed_pct")
    if abs(b - a) > 3:
        problems.append(f"schools: national share within 1 km {a:.1f}% -> {b:.1f}%")
    pts_new = rows(health_out / "facility_points.csv")
    pts_old = rows(health_cur / "facility_points.csv")
    pn = sum(r["facility_type"] == "primary" for r in pts_new)
    po = sum(r["facility_type"] == "primary" for r in pts_old)
    if pn < 0.9 * po:
        problems.append(f"health: primary-care points {po} -> {pn}")
    a2, b2 = national(h_old, "primary", "network_within_2000_routed_pct"), national(h_rep, "primary", "network_within_2000_routed_pct")
    if b2 < a2 - 3:
        problems.append(f"health: national share within 2 km {a2:.1f}% -> {b2:.1f}%")
    notes += [f"schools: {n_old} -> {n_new} mahallas shown; within 1 km {a:.1f}% -> {b:.1f}%",
              f"health: {po} -> {pn} primary-care points; within 2 km {a2:.1f}% -> {b2:.1f}%",
              f"OpenStreetMap extract: {e_rep['manifest'].get('uzbekistan.osm.pbf', {}).get('last_modified', '?')}"]
    return problems, notes, (e_rows, h_rows)


def main(argv):
    edu_out, health_out = Path(argv[1]), Path(argv[2])
    problems, notes, (e_rows, h_rows) = check(edu_out, health_out)
    before = {p: p.read_bytes() for d in (EDU, HEALTH) for p in d.glob("*.csv")}
    if problems:
        print("Walking access: new results held for review\n")
        print("\n".join("- " + p for p in problems + notes))
        return 20
    write(EDU / "mahalla_school_access.csv", EDU_COLS, e_rows)
    write(HEALTH / "mahalla_health_access.csv", HEALTH_COLS, h_rows)
    shutil.copy(health_out / "facility_points.csv", HEALTH / "facility_points.csv")
    for name in COPY:
        shutil.copy(edu_out / name, EDU / name)
        shutil.copy(health_out / name, HEALTH / name)
    changed = any(p.read_bytes() != b for p, b in before.items())
    print(("Walking access refreshed" if changed else "Walking access: no change") + "\n")
    print("\n".join("- " + n for n in notes))
    return 10 if changed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
