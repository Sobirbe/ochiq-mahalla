# Phase 5.4: walking-time accessibility to mapped services

Modelled network walking minutes at an **assumed 5 km/h** from each mahalla's
population-weighted point to the nearest **mapped** school, kindergarten, clinic
and park/garden/playground/recreation ground, plus the share of the mahalla's residents within 15 minutes.
Owner-approved 27 Dec 2026 (inspired by Shahar Pulse; no code, data or figures
copied). Four separate lines and a count — **no composite index**, no single
yes/no verdict.

Produced offline by `research/walking_access.py` (about quarterly), committed
here, and folded into the site at Docker build time by `prepare_walking.py`,
exactly as Stage 13.6/13.7 work. The ~127 MB Geofabrik extract and the national
street graph never enter the Docker build: the build only reshapes these CSVs
(standard library) into `web/passport/walking/meta.json` +
`web/passport/walking/d/<district>.json`, served next to the passport data.
That keeps deploys fast and reproducible, and the quarterly rerun is one
documented command with hashed inputs (`input_manifest.json`).

- `mahalla_walking.csv` — one row per mahalla (9,471): origin point and kind,
  allocated 2026 population, assigned grid population, and per service the
  origin minutes, nearest mapped facility name, routed share, mean/median
  routed minutes, within-15 share, and publication status. Computed values are
  kept for suppressed rows so the gate stays auditable; `prepare_walking.py`
  nulls them before anything is served. Blank = unavailable, never zero.
- `district_walking.csv` — one row per district (205): mapped facilities inside
  the district, official count (or estimated, or blank where none exists),
  register completeness %, gate outcome, published-mahalla counts, median
  origin minutes, and the allocated-population-weighted within-15 share with
  its population coverage (shown only at ≥80% coverage).
- `report.json` — method constants, graph/grid/facility counts, coverage by
  service and region, comparison with Stage 13.6/13.7, spot checks, zero checks.
- `validation_summary.md` — the same, human-readable, regenerated each run.

## Method in brief

Street graph from the Geofabrik Uzbekistan extract (walkable highway classes
and `foot`/`access` exclusions as Stage 13.6; motorways excluded). Facilities
snap to the nearest graph node and the nearest point on its incident segments,
connector ≤250 m; parks/gardens (`leisure=park|garden`, access-denied excluded,
relations not extracted) are seeded at every graph node within 250 m of their
boundary, so a large park is reached at its edge, not its centroid. Origins and
population-grid cells may connect to any graph node within 250 m — a change
from Stage 13.6's single nearest node, which can sit in a disconnected
courtyard component and falsely mark a mahalla unrouted.

Origins are population-weighted points from the ~200 m WorldPop 2026 grid cells
uniquely inside the polygon (centroid fallback, labelled, where a mahalla has
no assigned cells). Resident shares route every assigned cell; cells in
overlapping polygons are excluded but counted (`grid_counted_share_pct`);
unrouted residents stay in the denominator. District shares weight mahalla
shares by allocated 2026 population (grid calibrated to the allocated total),
because raw WorldPop district sums range far from official totals.

Registers: schools = Giga points (`web/giga-profiles.b64`); kindergartens =
OSM points (`web/preschools.b64`, ~2,200 mapped of ~39,283 official, SIAT 1409
2025); clinics = **all mapped primary-care facilities** (cleaned health points,
groups family + clinic + doctors, duplicates and sanitary/veterinary removed),
labelled "mapped clinics" with district completeness shown — owner decision
27 Dec 2026, not family polyclinics only; parks/gardens from the same OSM
extract as the graph. Facility points are register points, not entrances. No
slope, crossings, gates, opening hours, capacity or enrolment eligibility.
15 minutes = 1,250 m of network including the connector at 5 km/h; at 4 km/h
every share would fall, so the speed is stated wherever minutes are shown.

## Publication gates

- **Register completeness (kindergarten, clinic).** A district publishes only
  when mapped facilities inside it are ≥25% of the official count **and** at
  least 5 are mapped. At completeness *c*, if unmapped facilities were spread
  like mapped ones, nearest-facility distance is inflated by about 1/√*c*; 25%
  caps that at about 2×. Below it, minutes mostly measure mapping gaps, so the
  line is suppressed and the completeness figure is shown instead. Clinic
  denominator: SIAT 1362 outpatient facilities by district. Kindergarten
  denominator: SIAT 1409 is region-only, so the district denominator is
  estimated (region official × district share of children aged 3–5, SIAT 2838)
  and labelled estimated. Completeness can exceed 100% where mapped private
  facilities outnumber the official definition; it is shown as computed, with
  that explanation, never capped silently.
- **School and park/garden** have no official count in the repo, so no
  completeness figure is invented: they publish nationally, labelled "mapped",
  with the register caveat (the Giga register has known gaps — 417 mahallas
  have Open Budget school projects but no mapped school inside).
- **Resident share** publishes only when ≥80% of assigned grid population
  routes and ≥50% of counted grid population lies in single-polygon cells.
  Origin minutes publish independently of the share screen; either can be
  available without the other, and unavailable is never shown as zero access.

## Refresh

After a local build (so `web/boundaries`, `web/passport`, `web/grid` and
`web/atlas/health_check.json` exist), with a fresh Geofabrik extract:

```
python research/walking_access.py --pbf /path/to/uzbekistan-latest.osm.pbf
python prepare_walking.py   # sanity: gates applied, counts printed
```

Needs numpy + shapely. Commit the regenerated `research/walking_access/`
files in one PR; the deploy then serves them. Quarterly is enough — monthly
churns figures without register improvement.

Licence: street network, kindergarten, clinic and park/garden data are
© OpenStreetMap contributors under **ODbL 1.0**; attribution is required
wherever the minutes/shares are shown (see `DATA_LICENSE.md`). Publishing the
produced works (minutes, shares) with attribution is fine; publishing a
derived database (the extracted graph or a facility database substantially
derived from OSM) would trigger ODbL share-alike, so neither is committed.

## Enrichment 27 Dec 2026 (facility collection)
Clinic seeds += registry clinic points not within 100 m of the cleaned
register (+351, total 1,687); park seeds += park/garden/playground/
recreation-ground/village-green points from `research/facilities/`
(+966, total 1,845; relations included via registry representative points).
Result: clinic published 1,375 -> 1,931 mahallas, gate districts 29 -> 36,
median origin 14.0 -> 11.8 min; park median 72.7 -> 65.1 min. See
`research/facilities/README.md` for sources, licences and limits.
