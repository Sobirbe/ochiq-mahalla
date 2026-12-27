# Facility registry extension — parks/recreation + medical (27 Dec 2026)

Collected at Sobir's request to fix Phase 5.4 gaps (park median 72.7 min from
sparse mapped parks; clinic published only 1,375 mahallas / 29 districts).

## What was collected
- **OSM extended extraction** (`osm/`): 13,622 recreation + 5,646 medical
  candidates from Geofabrik Uzbekistan extract 2026-12-26, incl. relations
  (227), playgrounds (1,041), sports grounds/pitches (8,759), stadiums (358),
  pharmacies (2,391), dentists (454), laboratories (45). Park+garden = 912
  (879 previously used + 27 relations + 6 access-denied).
- **Overture Places 2026-12-16** (`overture/`): 1,985 health/recreation POIs in
  Uzbekistan bbox; 1,338 not duplicating an OSM facility within 100 m were
  added as `candidate_unverified`; 647 duplicates held in
  `overture_duplicates_held.csv`. Per-row licence: CDLA-Permissive-2.0
  (Meta/Microsoft/PinMeTo), Apache-2.0 (Foursquare).
- **Official counts** (`official/`): SIAT 1362 outpatient by district
  (8,912 in 2025), SIAT 1418 hospitals by district (1,987 in 2025; series
  break 2024), SIAT 3955 parks of culture & recreation by region (161 in
  2025 — narrow official definition, not comparable with OSM park count).
- **Registry** (`facility_registry_part1.csv` + `facility_registry_part2.csv` (split for push size; concatenate for full registry)): 20,606 rows, stable id
  (`osm:<ref>` / `overture:<id>`), taxonomy, coordinates + reliability,
  region/district/mahalla by point-in-polygon (19,542 assigned; overlaps
  smallest polygon wins, match count recorded), source + licence +
  verification date. `district_facility_counts.csv`,
  `completeness_by_district.csv`, `registry_summary.json`.

## Definitions
- Recreation: park, garden, playground, sports ground (pitch), stadium,
  sports centre, pool, cultural (theatre/cinema/arts/community centre),
  other (attraction, nature reserve, recreation ground, village green, zoo…).
  Named natural wood/beach flagged separately, never counted as park.
  Access-restricted kept and flagged; excluded from walking seeds.
- Medical: hospital, clinic (incl. doctors/specialist), family-polyclinic
  hint and rural-medical-post hint (name/speciality evidence only, labelled),
  pharmacy, dentist, laboratory, other. Pharmacies/dentists/labs are separate
  layers, never primary care.
- Walking "park" line enriched definition: park + garden + playground +
  recreation ground + village green + common (public access), seeded at
  boundary where polygon geometry exists, else representative point.
- Walking "clinic" = all mapped clinics (owner decision) + registry clinic
  points not within 100 m of the previous cleaned register.

## Honest limits
- No current official national point register with coordinates exists
  (verified 27 Dec 2026). MoH master register is closed. data.egov.uz
  checked 27 Dec 2026 (browser): 1-007-0004 = 78 MoH subordinate
  organizations WITH lat/lon (77 valid, 1 lat==lon error), republic-level
  centres, not comprehensive clinics; 1-007-0083 "List of clinics in
  Tashkent" = 79 rows name+address, no coordinates. Licence CC BY-SA 4.0
  (portal terms, link https://data.egov.uz required), carried per row.
  Integrated via integrate_egov.py: 6 non-duplicate rows added (5 hospital,
  1 other_medical; registry 20,606 -> 20,612), 56 duplicates of existing
  registry points held, 14 non-clinical bodies held, 1 invalid-coordinate
  row held; 0083: 59 already in registry by name, 20 address-only held as
  candidate_unverified in egov_held.csv (no invented coordinates).
  Personal fields (chief names, TIN, e-mail, phone) not copied.
  Clinic walking seeds unchanged (no clinic-category additions): published
  1,931 mahallas / 36 gate districts / median 11.8 min, delta zero.
  2GIS/Yandex POI republication prohibited — held.
- Mapped clinic completeness: median district 6.6% of SIAT outpatient count;
  national mapped clinic/family/rural 1,646 vs 8,912 official. The gap is
  mapping, not absence of care. Missing ≠ zero; suppressed districts stay
  suppressed under the ≥25% + ≥5 gate.
- Overture points are commercial POI, unverified; status candidate_unverified.
- OSM: © OpenStreetMap contributors, ODbL 1.0 — attribution required;
  publishing the OSM-derived facility database triggers share-alike.
- Next official leads: Ministry of Culture addressed park lists under
  Cabinet Resolution 235 (17.04.2025); MoH facility-register request
  (draft letters prepared, not sent); licence-register bulk extract
  for private clinics.
