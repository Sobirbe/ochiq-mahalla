# Project progress (31 Dec 2026)

**GitHub Pages trial (branch `github-pages`, not merged; Fly.io stays the live site).** `static_site/build.sh` runs the
Dockerfile's build steps, then `static_site/export.py` writes the three pages and all passports to `_site/`;
`.github/workflows/pages.yml` publishes it to the `gh-pages` branch. Server parts replaced: weather/PM2.5 call Open-Meteo
from the browser, error reports open an e-mail, the passport PDF is laid out by `static_site/print.js` (two maps,
same wording as `pdf_passport.py`) and saved with the browser's print. No visitor statistics. Preview is `noindex`.
Open before switching: enable Pages, rebuild after data-bot updates, choose domain (then set `SITE_URL`, `PREVIEW=0`),
save Fly messages and statistics, redirect old links.

**Assessment fixes (merged in PR #158, live).** Health and kindergarten points outside
Uzbekistan are excluded (`border.py`); walking results a facility abroad could have produced are hidden until
`research/walking_access.py` is re-run with the same filter; park card and "x of y within 15 minutes" headline removed;
mahalla population shown as an estimate to the nearest 100; daily catch-up deploy for bot commits; query strings no longer
logged. Open: check school, clinic and population figures for 2–3 districts against official lists; change `ADMIN_TOKEN`.

**Phase 5.4 walking access integrated locally (not shipped; approval queue busy).**
The passport "15-minute mahalla" block now consumes the pipeline schema
(`/assets/passport/walking/meta.json` + `d/<district>.json`); the earlier
sample-data prototype (`/assets/atlas/walk15/`) is removed. Defaults applied
(reversible, owner to confirm): block hidden where no service is published;
only published services shown, count denominator = published; district
kindergarten/clinic completeness note from meta (also explaining a suppressed
service); minutes to 0.1, capped as "over 2 hours" above 120; share-of-
residents small line (computed 0% shown); modelled 5 km/h + ODbL caveat
centred; placement after the overview. Karakalpak headline/count/caveat/share
fall back to Uzbek pending native review. Full local build chain + smoke.py +
node tests pass; screenshots desktop+mobile × 5 languages plus suppressed-
clinic and no-data profiles in the programme shots54-integration folder.
Resume: one batched PR to Sobirbe/ochiq-mahalla when the approval queue is
clear, merge on green, check Fly deploy, verify live.

Pipeline detail:
`research/walking_access.py` computes national modelled walking minutes
(5 km/h, nearest mapped school/kindergarten/clinic/park-or-garden) and
within-15 resident shares offline from a Geofabrik OSM extract; outputs are
committed under `research/walking_access/` and `prepare_walking.py` folds
them into `web/passport/walking/` at Docker build time (the graph computation
never runs in the build, as with Stage 13.6/13.7). Clinic = all mapped
primary-care facilities, labelled "mapped clinics" with district completeness
(owner decision 27 Dec 2026). Kindergarten/clinic publish only in districts
with register completeness ≥25% and ≥5 mapped (27 and 29 districts; 870 and
1,375 mahallas); school/park publish nationally as "mapped" (8,549/8,548
origins). Unavailable/suppressed are null, never zero; no composite index.
Methodology and validation: `research/walking_access/README.md` and
`validation_summary.md`.

**Ochiq Mahalla 2.0 — P0 geography registry shipped as research data.**
Phase 0 PR #153 merged to main `2acebf4`, Fly deploy run #60 Success, live
verified. Canonical registry in `research/registry/` (9,471 rows, 448 lineage
edges, 172 aliases, 382 redirects, boundary classes A0/B279/C9,131/D53/E8;
validation clean). Tashkent-city +8 surplus solved on paper (8 superseded
candidates in Mirzo Ulugʻbek, 593−8=585, pending annex confirmation).
Annex transcription 27 Dec: Jizzakh 5 pairs applied; Samarkand draft −87 vs
census −63 NOT applied (adopted annex unverified); Surkhandarya draft pair
not applied; Syrdarya still no decision. Residual vs census 8,992 is +102,
explained by region in `research/mergers/reconciliation_2026.csv`, not forced.
Docs/data only; redirects/status not yet wired into passports.

**Phase 5.4 — Walking-time accessibility upgrade (added 27 Dec 2026, owner-approved).**
Inspired by Shahar Pulse (Open Data Challenge 2026) — ideas borrowed, no
code/data copied, their figures not reused. (1) Network walking times (OSM
street graph, modelled, labelled) to nearest school/kindergarten/clinic/park;
profile line and share of residents within 15 min where defensible.
(2) "Is your mahalla a 15-minute mahalla?" headline + shareable card.
(3) What-if siting and new-housing demand estimator, assumptions shown.
(4) Upload own GeoJSON/CSV points → catchment population, client-side.
Not adopted: 3D aesthetic, composite pressure index, unlabelled modelled
figures. Prototype Tashkent first, validate coverage, national rollout only
where OSM + facility coverage defensible; unavailable ≠ zero.

**Ochiq Mahalla 2.0 programme** (owner-authorised 26 Dec 2026; target public beta
2–3 Jan 2027 subject to validation): Phase 0 audit complete
(`docs/implementation/current_state_audit.md`); geography reconciliation in
`research/mergers/reconciliation_2026.csv` (census 8,992 verified, SIAT 8,994,
9,471 pre-merger polygons, decisions transcribed 8/14 regions). Branch
`feature/ochiq-mahalla-2`, one PR per coherent change; preserve current visual
simplicity, recover analytical depth selectively behind the citizen profile.
Next: missing-region merger decisions, canonical registry with lineage/aliases,
boundary classes A–E, national validation. Rollback: revert on main (redeploys).

## Earlier state (18 Dec 2026)

**Architecture:** Flask app (`app.py`) serving a JS single-page front end from `web/`; data prepared by `prepare_*.py` scripts at Docker build time; deployed on Fly.io (Frankfurt, one shared CPU). Scheduled data refreshes run from `.github/workflows/`.

**Live scope:** home (search + map), mahalla passport, About. Other pages are retired and redirect to home; their code and data stay in the repo for a future district-level site.

**Fixed 18 Dec 2026:** passport no longer has the "choose another mahalla" block; exact ranks replaced by thirds of the district; generic pre-merger boundary note on every passport; note when Open Budget records school projects but the Giga register shows no school inside the boundary (417 of 3,858 matched mahallas, 705 projects: `research/education_accessibility/school_projects_in_zero_school_mahallas.csv`); heading and summary in the HTML of home and About; mahalla names in Cyrillic in the Russian interface and capitalised.

**Still open:**
1. School register check (`research/education_accessibility/school_register_check.py`, output `school_register_check.csv`): of the 705 school projects in the 417 mahallas with no mapped school, 307 name no school number; of the 390 that do, 269 cite a school within 3 km (likely in a neighbouring mahalla, so benign), 99 cite a numbered school that exists in the district but lies farther away (Gultepa: no. 15 is 8.9 km away; check the mahalla match or the Giga coordinates), and 22 find no such number (mostly text-extraction noise). Of the 32 "far" cases whose project carries coordinates, 26 lie closer to the mahalla (median 1.1 km) than to the numbered school (median 5.0 km), which points to a missing or misplaced school in the Giga register rather than a wrong mahalla match (coordinates in Open Budget are unverified). Next step: check those 26, then the rest, against a district's official school list.
2. Mahalla population is an allocation estimate (WorldPop is unreliable in Uzbekistan, per `prepare_passports.py`).
3. PM2.5 comes from a ~45 km grid.
4. Open Budget titles are now converted to Latin on the passport (`UZS.cyrToLat`); the PDF export still prints them in Cyrillic.
5. `web/` carries about 8 MB including retired modules and `stage8.zip`; Python test coverage is thin.
6. Changes of 18 Dec were not run through `smoke.py` locally (it needs the Docker-built data); the Fly deploy runs it.

- 27 Dec 2026: facility registry extension (research/facilities/, 20,606 recreation+medical candidates, OSM+Overture, SIAT completeness) integrated into Phase 5.4 walking data; clinic gate districts 29->36, published 1,375->1,931; park median 72.7->65.1 min.
- 27 Dec 2026: data.egov 1-007-0004/1-007-0083 integrated (integrate_egov.py, CC BY-SA 4.0): +6 registry rows (20,612), 92 held (duplicates/non-clinical/invalid/address-only candidates); clinic gate delta zero. Draft MoH/Ministry of Culture data-request letters prepared for owner approval, not sent.
