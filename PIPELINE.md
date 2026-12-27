# Data pipeline

The Docker build turns committed research exports into the files the website serves. Nothing is computed in the browser beyond display.

| Build step | Input (committed) | Output (generated, not committed) |
|---|---|---|
| `prepare_boundaries.py` | `web/stage8.zip`, SOATO boundaries at a pinned revision | `web/boundaries/<district>.json`, `extents.json` |
| `prepare_passports.py` | `research/stage12/` (Stage 12.2 database export), `research/stage12_4/` (territorial quantiles, structural peers), `web/stage8.zip` | `web/passport/meta.json`, `web/passport/d/<district>.json`, `web/passport/warning.json`, `research_index.json`, `stage8_context.csv` |
| `prepare_walking.py` | `research/walking_access/` (Phase 5.4 modelled walking minutes/shares, computed offline quarterly by `research/walking_access.py` from a Geofabrik OSM extract — never in the Docker build) | `web/passport/walking/meta.json`, `web/passport/walking/d/<district>.json` (suppressed/unavailable as null, never zero) |
| `prepare_atlas.py` | outputs of the two steps above | `web/atlas/shapes.json` (mahalla polygons simplified at ~30 m, quantised to 1e-4°), `web/atlas/values.json` (every map layer as arrays aligned with the shapes) |
| `smoke.py` | the built image | fails the build if any check fails |

## Research database (Stage 12.2, v0.1)

`research/stage12/research_display_wide.csv.gz` is the database's public display view: 9,471 mahallas, 28 conditional indicators, values already masked to eligible observations (missing and not-eligible are blank, never zero). `indicator_registry.csv` holds unit, period, evidence class, spatial scope, eligibility rule and limitations; `source_manifest.csv` holds the source archive, member and SHA-256 of every input. The seven experimental indicators (five Stage 8 network-access measures, the OMVI score and the compound-domain count) are not in the export and are never published as verified statistics. The Stage 8 school and healthcare routes that the profile already showed remain visible but are labelled experimental.

To refresh: rebuild the Stage 12.2 database, replace the files in `research/stage12/`, and redeploy. `prepare_passports.py` asserts the eligible counts against the registry, so a mismatched export fails the build.

## Passports

Each indicator card shows the value, unit, period, evidence class, source and limitations, plus district, regional and national medians (unweighted, over eligible units; district context counted once per district; vegetation indicators compared only within the same 20 m / 100 m sampling). Annual 2021–2025 series (hot days, MODIS NDVI, rainfall) come from Stage 7 with a 50% valid-area gate and no interpolation.

## Pages

Live scope (Dec 2026): home, mahalla passport and About only. The analytical pages
described below are retired (301 to home, language kept) behind the `RETIRED` gate in
`app.py`; their handlers, JS and data remain in the repo and build every deploy, so
recovery is selective un-retiring, not a rewrite. See
`docs/implementation/current_state_audit.md` (Ochiq Mahalla 2.0 Phase 0 audit).

- `/`: home page, built around finding one mahalla: three ways to open a passport (search by name; region → district → mahalla; click on the map), what a passport contains with a worked example, four headline counts and cards for the map, regions, topics and open data. The site menu comes from `web/nav.js` on every page: Mahalla · Xarita · Hududlar · Mavzular ▾ (schools, kindergartens, health facilities, early warning, comparison) · Ma'lumotlar ▾ (downloads, methodology, news, about).
- `/malumotlar`: the earlier directory page is retired. Old links (also `/` with `view`, `region`, `district`, `mahalla` or `pin`) redirect (301) to the matching passport, district or region, otherwise to `/mahalla`.

- `/xarita`: national map explorer. The layer panel opens with eight main layers (`CORE` in `web/atlas.js`: population, density, school within 1 km, children aged 3–5, vegetation cover, hot days, district unemployment, screening signals); “All layers” shows every group, and a shared link to any other layer opens the full list. `population_2026_conditional` is not a separate map layer because it equals the 2026 year of the population layer. One layer at a time, by mahalla, district (median, or total for counts) or region. Layers with annual series (WorldPop 2015–2030, hot days, NDVI and rainfall 2021–2025) get a year slider and a value/change switch; class breaks are fixed across all years of a layer so colours stay comparable. The URL keeps layer, level, year, mode and the selected mahalla, so every view can be shared. CSV export covers the current view.
- `/bogchalar`: kindergartens. National figures from the Accounts Chamber opinion on the draft 2027 budget (cited on the page); mahalla demand = official SIAT children aged 3–5 by district (dataset 2838, 2026; snapshot `research/siat/20261207`, fetched by the manual `siat-snapshot` workflow) × the mahalla's share of the district's conditional 2026 population (`web/atlas/kids.json`; mahallas above 25,000 residents are flagged and left out of rankings); regional coverage 2012–2025 from SIAT dataset 767; mapped kindergartens from OpenStreetMap (2,223, incomplete) and Stage 8 walking access (experimental). Overcrowding per kindergarten needs facility capacity and enrolment, which are not open.
- `/metodologiya`: every indicator with what it is, how it is calculated, what it is for, its international reference and source (`web/glossary.js`, also used for the ⓘ pop-ups on every page).
- `/ogohlantirish`: the five screening signals with counts, a regional breakdown (absolute counts plus share of the region's mahallas) and a ranked, filterable list with CSV export. Ticked rows go into a comparison tray (up to four, kept in the browser).
- `/taqqoslash`: up to four mahallas side by side, with national percentiles, highest/lowest marks per row, the national median and the 20 m / 100 m vegetation-sample warning. `/assets/compare.html` forwards here.
- `/mahalla/<id>`: full passport with district, regional and national distributions (Stage 12.4), national percentiles and five structural peers.

## Early-warning screening

Five signals, none a risk probability or ranking:

1. Two or more of extra hot days, rainfall deficit and vegetation decline at the 25% adverse tail (Stage 7) — 914 mahallas.
2. The same, flagged at all of the 20%, 25% and 30% cut-offs — 572.
3. Environmental pressure plus district socioeconomic vulnerability at all three cut-offs (experimental district HIZI) — 221.
4. Summer 2025 Landsat surface temperature in the top quartile and Sentinel-2 vegetation in the bottom quartile of the 7,329 comparable mahallas (Stage 11.2B.3 reference rule) — 1,273.
5. Vegetation cover down at least 5 percentage points, summers 2019–20 vs 2024–26 (includes cropland) — 2,952.

## Downloads

`/download/{csv,xlsx,geojson}?district=<code>` and `/download/pdf?district=<code>&mahalla=<id>`; `/download/{csv,xlsx}?district=all` for the whole country. Exports carry status columns so blanks are never read as zero.

Do not place private datasets in this public repository.

## Population levels

Neither gridded model matches official district totals everywhere. Against the conditional 2026 estimate (official SIAT district totals), GHSL 2025 is within ±25% in 70% of districts (3–5 times too high in Tashkent's new high-rise southern districts, too low in the centre); the WorldPop mahalla series in `web/mahalla-history.b64` is within ±25% in only 30%, with 39 districts more than double. `prepare_passports.py` therefore anchors the yearly series: `series(y) = conditional_2026 × WorldPop(y) / WorldPop(2026)`, growth clipped to [0.25, 4], written to `web/passport/mahalla-history.b64` and used by the map, passport and directory timeline. The kindergarten estimate allocates official SIAT district counts of children aged 3–5 by the same conditional 2026 shares.

## Boundary overlaps

`research/boundary_audit/audit.py` (needs shapely; not part of the site build) checks every pair of mahalla polygons. On the pinned SOATO revision, 660 pairs overlap by at least 5% of the smaller polygon (993 mahallas); in 172 pairs one polygon lies almost entirely inside the other (for example Fozil Yo‘ldosh in Bulung‘ur contains three mahallas of Baxmal district). Research values were computed on these exact polygons, so the site flags overlaps (passport and map card, from `web/atlas/overlaps.json`) instead of changing geometry; repairs belong upstream, followed by re-extraction.

## Map loading

The map loads `web/atlas/core.json` (names, districts, areas, signals, children), coarse shapes `shapes_lo.json` (~200 m) and only the layer on screen (`web/atlas/l/*.json`; annual series stored relative to each column's last known value). Detailed shapes (`shapes.json`, ~30 m) replace the coarse ones in the background. On a simulated 1.6 Mbps link the first coloured map appears after about 5 s (previously 13 s); `values.json` is still built as a full download of every layer.

## District profiles (`/tuman`, `/tuman/<code>`)
`prepare_districts.py` builds `web/atlas/districts.json` from the SIAT files in use, `research/siat/current/raw`
(22 district datasets, 2010 to the latest published year; started from the reviewed snapshots `research/siat/20261207`
and `20261208`). Every indicator is recomputed from its
components (sums, ratios of sums, weighted means), so merged "a+b" districts are handled correctly, and
the build checks that district populations add up to the national total. Datasets 1905 (housing) and
1907 (school places) were flagged `review_required` by the snapshot audit: they are shown with an
"under review" badge and are never ranked. The file also carries a per-district mahalla summary
(screening signals, boundary overlaps, implausible polygons).

## Official mahalla count (weekly)
`.github/workflows/mahalla-count.yml` downloads SIAT dataset 4620 every Monday and runs
`research/mahalla_count.py`. No change: nothing happens. A plausible change (national total within 8%,
no district moving by more than 35%, every district still present) is committed to `main` with a report
in the commit message and logged in `research/siat/mahallas/history.csv`; Fly.io rebuilds and the
district profiles, the district index and the methodology page pick up the new count from
`web/atlas/mahalla_count.json`. Anything else goes to a `mahalla-count-review-*` branch and an issue.
The workflow can also be started by hand (Actions → "Official mahalla count" → Run workflow).

## Merged mahallas (2025 council decisions)
The map's 9,471 polygons follow the 2025 mahalla list (198 of 205 districts within ±1 of SIAT's 2025
count). In 2025 regional councils merged 458 mahallas (SIAT: 9,452 → 8,994). `research/mergers/` holds the
merger lists transcribed from the decisions (`sources.csv` names each decision and its lex.uz link) and
`match.py`, which matches every abolished mahalla to a polygon in its district by a spelling-insensitive
name key (Latin/Cyrillic, o'/u, q/k, h/x, initials). Unique matches go to `web/atlas/mergers.json`; the
passport, the map card, the district page and the district PDF mark those polygons. Ambiguous or
unmatched names are listed in the build log (`match_report.txt`). Present so far (8 of 14 regions): Tashkent region, Andijan (two decisions),
Fergana, Khorezm, Navoi, Bukhara, Kashkadarya and Namangan; `revoked.csv` records
reversals/amendments. Still missing: Samarkand, Syrdarya and Jizzakh decisions
(to locate) and Karakalpakstan, Tashkent city and Surkhandarya (status to confirm).
`reconciliation_2026.csv` reconciles census (8,992), SIAT (8,994) and polygon counts
by region; discrepancies are documented, never forced to a target total. To add a region, put its list in `research/mergers/<key>.csv` (entry, district,
mahalla, receiving_mahalla) and a line in `sources.csv`.

The weekly mahalla-count workflow also checks pdlpad/SOATO for a commit newer than the pinned boundary
revision and opens an issue if there is one; boundary changes are never applied automatically.

## Design principles (engineering commitments)
1. **Open access** — no login or registration for any page, map or download.
2. **Fast on slow connections** — pre-compressed static data (gzip at build), browser caching with ETags,
   most pages under ~350 KB transferred. `smoke.py` fails the build if key files exceed their compressed budgets.
3. **Mobile-friendly maps** — canvas renderer, touch controls, collapsible layer panel.
4. **Lightweight boundaries, data on demand** — coarse shapes first (`shapes_lo.json`); full-detail shapes
   only on fast connections or after zooming in on slow/small devices; per-layer files load when chosen;
   passports use simplified district boundaries (`web/boundaries/lo`, `prepare_lite.py`, ~6x smaller);
   the home page loads the 9,471-name index only when the search box is used.
5. **Shareable links** — every mahalla, district, map view and comparison has a stable URL (and QR code);
   `/sitemap.xml` lists them for search engines.
6. **Indicators at once** — key figures render on first view without queries or forms.
7. **Transparent sources and methods** — evidence badges, ⓘ notes, methodology page, open code.
8. **Accessible in Uzbekistan and abroad** — self-hosted fonts, no third-party scripts; boundaries and
   indicators work even if basemap tiles fail to load; public pages are indexable.

## Evidence labels

Six badges are used on the map, passports, PDFs and the methodology page: Rasmiy (official), **Rasmiy, taqsimlangan** (official district total allocated to mahallas by population share; `ALLOCATED` in `atlas.js`, `insight.js`, `mahalla.js` and `pdf_passport.py`), Sun’iy yo‘ldosh, Model, Ssenariy and Eksperimental. In the passport's population tab the official allocated figure leads; the GHSL satellite estimates sit in a collapsed “alternative estimate” block, because their count and change differ from the official series.

## Mahalla passport layout (`/mahalla/<id>`)

1. Overview: a large map of the mahalla with every other mahalla in its district (click to open theirs), and plain headline figures: population on 1 January 2026, area, density (with the rank in the district), change 2021–2026 and the 2035 projection. One line names the source.
2. Weak and strong points: each indicator with a known unfavourable direction (`DIRECTION` in `web/mahalla.js`) is placed by its national percentile; up to five in the least favourable 20% and four in the most favourable 20% are listed with the district median (national median for district-level indicators). Early-warning signals follow. Screening only, not causes.
3. Detailed indicators, unchanged in content, grouped by the themes development programmes use to select mahallas (e.g. the World Bank's second Rural Infrastructure Development Program selects mahallas on infrastructure gaps, poverty and vulnerability, and economic potential): People and settlement · Basic services · Climate risk and resilience · Environmental hazards · Economic conditions · Sources.
4. Choose another mahalla (search, region → district → mahalla, previous/next in the district).

## Automatic updates
Every source that publishes on a schedule is checked by a GitHub Actions workflow. A plausible change is rebuilt
into the whole site (Docker build, all build checks and `smoke.py`) and committed to `main` only if that build
passes; Fly.io then deploys it. Anything unusual goes to a review branch and an issue, and the site keeps what it has.

| Data | Workflow | When | Script and checks |
|---|---|---|---|
| Air pollution now (PM2.5) | — (`/api/air-now`) | every 30 min | CAMS via Open-Meteo, cached |
| Official SIAT statistics (26 files: district/region indicators, population, children 3–5 and 7–13, preschool coverage) | `siat-publish.yml` | weekly, Wednesday | `research/siat_publish.py` (tests: `research/test_siat_publish.py`) |
| Number of mahallas (SIAT 4620), SOATO boundary check | `mahalla-count.yml` | weekly, Monday | `research/mahalla_count.py` |
| Foreign trade (SIAT 2360/2361) | `trade-refresh.yml` | quarterly, 4 Jan/Apr/Jul/Oct | `research/trade_refresh.py` |
| Annual PM2.5 by mahalla (ACAG) | `air-quality.yml` | monthly, 4th | `research/air_quality/pm25.py` (opens a PR) |
| Walking access to schools and health care (OpenStreetMap) | `access-refresh.yml` | monthly, 9th | `research/access_refresh.py` (tests: `research/test_access_refresh.py`) |

Scheduled runs of these five workflows start on 4 January 2027 (a `start` job skips earlier scheduled runs;
manual runs from the Actions tab always work). First runs: mahalla count and foreign trade 4 January, air quality
4 January, SIAT statistics 6 January, walking access 9 January.

A new SIAT year flows through on its own: `population.py` takes the latest official population year (projection
starts the year after), the district series run to it, children counts use the latest year, and
`prepare_years.py` stamps those years and the walking-access counts into the page scripts (tokens such as `{{OY}}`;
`smoke.py` fails if one is left) and writes `web/atlas/freshness.json`, shown on `/imkoniyatlar`.

Not automatic, by design: the Stage 7–12 research release (satellite and climate indicators, screening signals,
2035 scenarios, the conditional 2026 mahalla population that allocates district totals), mahalla boundaries
(a newer SOATO revision opens an issue), the 2025 merger lists and the “og‘ir” district list (legal documents),
the Giga school list and the UN WPP projection. These change with a new research release or document and are
updated by hand.

## Walking-access status and boundary overlaps
The access studies leave out every 100 m cell covered by two mahalla polygons. `access_status.py` holds the one
status rule used by the passports, map, shortlist, exports and field-visit pack: 0 no estimate, 1 routes for under
80% of the counted residents, 2 shown, 3 under 80% of the residents counted because the rest live where the
boundary overlaps another polygon (`research/education_accessibility/overlap_exclusion.csv`, from
`research/school_case_trace.py --coverage`). Shares keep the study's 3 decimals; the site shows a measured zero
as "0%" and a positive share below 0.5% as "<1%". Wording for zero, small, unavailable and overlap results,
health counts and boundary identity is shared by every page (`window.OMEv` in `web/glossary.js`). Case traces for
reviewed results are in `research/education_accessibility/case_trace/` (CASES.md lists the reviewed cases and the
before/after shortlist positions).

## Boundary vintage and current identity
Polygons are the mahalla list before the 2025 mergers, with their historical IDs. `research/mergers/match.py`
matches the names in transcribed council decisions to polygons within the district: abolished mahallas (`ids`),
receiving mahallas (`receiving`) and names that fit several polygons (`ambiguous`). These are name matches, not
official matches, so profiles, shortlist rows, CSV and field-visit pack say which name to confirm with the district
office; regions without a transcribed decision show "Current administrative match needs confirmation". Passport figures always refer to the historical (pre-merger) boundary. Separately,
`research/mergers/unions.py` draws each whole-merger receiving mahalla as one union
polygon and shows a clearly labelled merged-area panel: people and built area are
summed over the parts, change percentages are population/built-weighted, other
averages are area-weighted, district figures are inherited unchanged, and any figure
missing in a part is left blank (never zero-filled). Splits across two or more
receivers are not drawn, because decisions do not give the dividing line. These are
reconstructed estimates on pre-merger polygons, not official statistics for the new
unit.

## District statistics
Indicators of the `district` group have one value per district. They are ranked among districts (each counted
once), shown on the profile in a separate "economic context" section and never in the mahalla strengths and
weaknesses; the map opens them at district level.

## Tashabbusli budjet (Open Budget)
`research/openbudget/` holds the source discovery (public portal API, `OPENBUDGET_DISCOVERY_REPORT.md`,
`openbudget_verified_endpoints.json`), the pilot collection for Toshkent tumani (`ingest_pilot.py`, `pilot/`), the
crosswalk from Open Budget mahallas (`quarterId`) to the historical polygons (`crosswalk.py`; only exact name matches
within the district carry money) and the national collection (`ingest.py`, workflow `openbudget-national.yml`,
data on the `openbudget-data` branch, one request per second, personal and banking fields never kept).
`prepare_budget.py` builds `web/atlas/budget/coverage.json` and one file per collected district; the mahalla profile
loads `web/budget.js`, which shows granted, paid, project status and monitoring for the selected mahalla, with
separate states for "district not collected", "not in the Open Budget list", "match not verified" and "no winning
project" (losing initiatives are not published, so participation is unknown).

Nationwide rollout (`national_match.py`, run on the collection from the `openbudget-data` branch, outputs committed to
main through a reviewed PR): Open Budget districts are matched to SOATO districts by region and name
(`openbudget_district_map.csv`; confirmations by a person in `district_map_manual.csv`), mahallas are matched inside
each district with the pilot rules (`crosswalk_manual.csv` for confirmations), and each district is checked: verified
district match, every winning project on a one-to-one verified mahalla, no duplicate IDs, at least one winner, and,
where the official envelope is published, deputies' winners equal to the quota and the other winners within the
general envelope. Districts that pass are "live" (`openbudget_district_status.csv`); the rest are "held" with the
reason, their open items in `openbudget_review.csv`, and the profile says the district is being checked, with no
figures. `published/` holds gzipped copies of the official lists the build reads. Project status, contracts and
payments arrive in stages as the collector works through the details; the profile says how many are collected so
far and never reads a missing status as zero. Tests: `research/test_openbudget_national.py`. `smoke.py` checks that
held districts have no figures, every live project is on a verified mahalla or listed as unassigned, and each district
file stays under 250 kB compressed. Without `published/`, the build falls back to the pilot.
