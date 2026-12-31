"""Phase 5.4 walking-access JSON for the passport profile (Docker build step).

Inputs (committed, produced offline about quarterly by research/walking_access.py):
  research/walking_access/mahalla_walking.csv   - modelled minutes + resident shares per mahalla
  research/walking_access/district_walking.csv  - register completeness + district aggregates
  research/walking_access/report.json           - method, gates, coverage, attribution

Outputs (generated, not committed; served like the other passport data):
  web/passport/walking/meta.json          - method, labels, status codes, district completeness
  web/passport/walking/d/<district>.json  - per-mahalla rows for one district

The heavy computation (127 MB OSM extract, national street graph) deliberately
does NOT run in the Docker build; only this standard-library reshaping does,
mirroring Stage 13.6/13.7 (research CSVs committed, prepare_*.py folds them in).

Publication gates are enforced here, not trusted from the CSV status alone:
suppressed/unavailable values are written as null, never zero. A computed 0%
resident share is a real result and stays 0. Minutes are modelled at an assumed
5 km/h to the nearest *mapped* facility and must be labelled as such, with the
district register completeness (kindergarten/clinic) shown next to them.

Row schema (meta.json repeats it for the UI):
  mahallas[<id>] = [origin_kind, school, kindergarten, clinic, park]
  each service   = [origin_min|null, within15_pct|null, routed_share_pct|null,
                    origin_status, share_status, origin_facility_name]
  origin_kind: 0 = population-weighted grid point, 1 = polygon centroid fallback
  status: 0 published, 1 suppressed (register completeness), 2 suppressed
          (routed share below 80%), 3 suppressed (boundary overlap),
          4 unavailable (no route / no grid population)
District completeness and aggregates live once in meta.json["districts"], not
repeated per mahalla. No composite index is produced; a "3 of 4 within
15 minutes" count is for the UI to derive from published origin minutes only,
with the denominator = number of published services.
"""
import base64
import csv
import gzip
import json
from collections import defaultdict
from pathlib import Path

import border

SRC = Path("research/walking_access")
OUT = Path("web/passport/walking")
(OUT / "d").mkdir(parents=True, exist_ok=True)
SERVICES = ["school", "kindergarten", "clinic", "park"]
STATUS = {"published": 0, "suppressed_register": 1, "suppressed_routed": 2,
          "suppressed_overlap": 3, "unavailable_no_route": 4, "unavailable_no_grid": 4}
LABELS = {
    "school": ["Maktab (xaritadagi)", "Школа (на карте)", "School (mapped)"],
    "kindergarten": ["Bogʻcha (xaritadagi)", "Детский сад (на карте)", "Kindergarten (mapped)"],
    "clinic": ["Klinikalar (xaritadagi)", "Клиники (на карте)", "Clinics (mapped)"],
    "park": ["Park yoki bogʻ (xaritadagi)", "Парк или сад (на карте)", "Park or garden (mapped)"],
}

report = json.loads((SRC / "report.json").read_text(encoding="utf-8"))
with open(SRC / "mahalla_walking.csv", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))
with open(SRC / "district_walking.csv", encoding="utf-8") as f:
    districts = list(csv.DictReader(f))
assert len(rows) == 9471 and len(districts) == 205, (len(rows), len(districts))

def num(v):
    return None if v == "" else float(v)

# The offline model routed to the whole OSM extract, which reaches past the border. Until it is re-run, hide a
# kindergarten or clinic result wherever a facility abroad could have produced it.
def foreign_points():
    raw = json.loads(gzip.decompress(base64.b64decode(Path("web/preschools.b64").read_text().strip())))
    kg = [(p[0], p[1]) for p in raw]
    clinic = [(p[0], p[1]) for p in json.loads(Path("web/health-points.json").read_text())
              if p[2] in ("family", "clinic", "doctors")]
    for part in sorted(Path("research/facilities").glob("facility_registry_part*.csv")):
        with open(part, encoding="utf-8") as f:
            clinic += [(float(r["lat"]), float(r["lon"])) for r in csv.DictReader(f)
                       if r["category"] in ("clinic", "family_polyclinic_hint", "rural_medical_post_hint")]
    return {svc: [p for p in pts if not border.inside(*p)] for svc, pts in (("kindergarten", kg), ("clinic", clinic))}


ABROAD = foreign_points()
# 15 minutes at 5 km/h is 1.25 km; 2 km more covers residents living away from the mahalla's population centre.
SHARE_RADIUS_KM = 3.25
hidden_abroad = {svc: 0 for svc in ABROAD}

by_district = defaultdict(dict)
published = {svc: {"origin": 0, "share": 0} for svc in SERVICES}
for r in rows:
    out = [0 if r["origin_kind"] == "population_weighted_grid" else 1]
    for svc in SERVICES:
        o_status, s_status = r[f"{svc}_origin_status"], r[f"{svc}_share_status"]
        assert o_status in STATUS and s_status in STATUS, (r["mahalla_id"], svc)
        origin = num(r[f"{svc}_origin_min"]) if o_status == "published" else None
        share = num(r[f"{svc}_within15_pct"]) if s_status == "published" else None
        routed = num(r[f"{svc}_routed_share_pct"])
        if svc in ABROAD:
            here = (r["origin_lat"], r["origin_lon"])
            # A walk is never shorter than the straight line, so the routed facility lies within this radius.
            if origin is not None and border.within_km(*here, ABROAD[svc], origin * 5 / 60):
                origin, o_status = None, "unavailable_no_route"
                hidden_abroad[svc] += 1
            if share is not None and border.within_km(*here, ABROAD[svc], SHARE_RADIUS_KM):
                share, s_status = None, "unavailable_no_route"
        if o_status == "published":
            assert origin is not None and origin >= 0
            published[svc]["origin"] += 1
        if s_status == "published":
            assert share is not None and 0 <= share <= 100 and routed is not None and routed >= 80
            published[svc]["share"] += 1
        out.append([origin, share, routed, STATUS[o_status], STATUS[s_status],
                    r[f"{svc}_origin_facility"] if o_status == "published" else ""])
    by_district[r["district_code"]][r["mahalla_id"]] = out
assert set(by_district) == {d["district_code"] for d in districts}
assert sum(len(v) for v in by_district.values()) == 9471

district_meta = {}
for d in districts:
    district_meta[d["district_code"]] = {
        svc: dict(mapped_inside=int(d[f"{svc}_mapped_inside"]),
                  official=num(d[f"{svc}_official"]),
                  official_kind=d[f"{svc}_official_kind"],
                  completeness_pct=num(d[f"{svc}_completeness_pct"]),
                  register_gate=d[f"{svc}_register_gate"],
                  origin_median_min=num(d[f"{svc}_origin_median_min"]),
                  origin_published_mahallas=int(d[f"{svc}_origin_published_mahallas"]),
                  within15_pct=num(d[f"{svc}_within15_pct"]),
                  within15_coverage_pct=num(d[f"{svc}_within15_coverage_pct"]),
                  share_published_mahallas=int(d[f"{svc}_share_published_mahallas"]))
        for svc in SERVICES}

meta = dict(
    version="Phase 5.4 walking access (modelled, mapped facilities)",
    method=report["method"],
    attribution=report["attribution"],
    services=[dict(key=svc, label=LABELS[svc]) for svc in SERVICES],
    origin_kind={"0": "population_weighted_grid", "1": "polygon_centroid_fallback"},
    status={"0": "published", "1": "suppressed_register", "2": "suppressed_routed",
            "3": "suppressed_overlap", "4": "unavailable"},
    row_schema="mahallas[id] = [origin_kind, school, kindergarten, clinic, park]; "
               "service = [origin_min|null, within15_pct|null, routed_share_pct|null, "
               "origin_status, share_status, origin_facility_name]",
    mahallas=len(rows),
    published=published,
    districts=district_meta,
)
dump = lambda obj: json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
(OUT / "meta.json").write_text(dump(meta), encoding="utf-8")
for code, mahallas in by_district.items():
    (OUT / "d" / (code.replace("+", "_") + ".json")).write_text(
        dump(dict(code=code, mahallas=mahallas)), encoding="utf-8")
print("Hidden because a facility abroad could be the nearest:", hidden_abroad)
print(f"Walking: {len(rows)} mahallas, {len(by_district)} district files; published "
      + ", ".join(f"{svc} origin {published[svc]['origin']}/share {published[svc]['share']}"
                  for svc in SERVICES))
