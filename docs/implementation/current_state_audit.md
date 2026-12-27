# Ochiq Mahalla 2.0 — Phase 0.1 current-state audit

Date: 26 Dec 2026 (evening, Asia/Samarkand). Repository: github.com/Sobirbe/ochiq-mahalla,
main head 9899498 (2026-12-25, mahalla-budget data). Production: https://ochiq-mahalla.fly.dev/
(responds; latest Uzbek Latin homepage verified by text fetch).

**Method constraint (resolved):** the audit was done read-only because the local clone
failed a system execution-risk check. On 26 Dec 2026 Sobir explicitly approved running
and building the repo locally; implementation proceeds on branch
`feature/ochiq-mahalla-2`.

## Architecture (retained)

- Flask (`app.py`, ~920 lines) + vanilla JS in `web/`; no JS framework. Node build stage
  vendors Leaflet 1.9.4, SheetJS, Inter/Source Serif fonts. Python: Flask, gunicorn,
  openpyxl, reportlab, Pillow, geographiclib, shapely 2.1.2.
- Everything precomputed at Docker build from committed research exports
  (`prepare_*.py` chain, `smoke.py` build gate incl. size budgets); browser displays only.
  Gzip precompression + ETag/`?v=` asset versioning.
- Fly.io app `ochiq-mahalla`, Frankfurt, 1 shared CPU / 1 GB, min 1 machine, `/data`
  volume, `/healthz`. Every push to main deploys via `fly-deploy.yml`
  (`flyctl deploy --remote-only`, FLY_API_TOKEN secret). `railway.json` is legacy.
- Five languages: uz (2026 Latin Ö Ğ Ş Ç), uzc, kaa, ru, en (`uzscript.py`,
  `web/karakalpak.js`), hreflang/canonical/JSON-LD per passport.
- Live external calls only: Open-Meteo CAMS PM2.5 (`/api/air-now`, 30-min cache) and
  weather (`/api/weather`).
- 17–18 workflows: fly-deploy (+region move), mahalla-count (Mon, SIAT 4620 + SOATO
  watch), siat-publish (Wed), trade-refresh (quarterly), air-quality (monthly, PR),
  access-refresh (monthly OSM), openbudget discovery/pilot/national/publish,
  mahalla-fund, siat-refresh/snapshot, education-accessibility, case-trace,
  research-release-gate. Scheduled refreshes gated to start 4 Jan 2027; manual runs
  always allowed. Plausible changes auto-commit to main only if full Docker build +
  smoke pass; anomalies go to review branch + issue. This automation is retained.

## Live vs retired (important correction)

`PIPELINE.md` is stale: it describes the pre-retirement site. Authoritative sources are
`PROJECT_PROGRESS.md` (18 Dec 2026) and the `RETIRED` tuple in `app.py`.

- **Live pages (3):** `/` home (search + map), `/mahalla/<id>` passport (9,471 IDs;
  `/mahalla` index 301-redirects home), `/haqida` About. Sitemap: `/`, `/haqida`,
  passports only.
- **Retired (301 → home, language kept):** `/xarita /maktablar /bogchalar /tibbiyot*
  /ogohlantirish /taqqoslash /imkoniyatlar /qollanma /loyiham /joy /muhit
  /ochiq-byudjet /investitsiya /saralash /hamkorlik /hudud /tuman /metodologiya
  /sifat /yangiliklar /yuklash /malumotlar /citizen /planning-qr`. Handlers, JS and
  data remain in repo and are built every deploy; `KEEP_ALL_PAGES` re-enables them.
  Retirement is a routing gate, not deletion — analytical depth is recoverable
  selectively, exactly as the 2.0 programme intends.
- **Live non-page routes:** downloads (csv/xlsx/geojson/pdf, district/all/mahalla/
  region), `/api/datasets`, `/api/air-now`, `/api/weather`, `/api/contact`,
  `/api/healthcare`, `/research/<id>`, `/qr`, `/healthz`, `/robots.txt`,
  `/sitemap.xml`, token-gated `/admin`.
- **Scope narrowing** (`site_scope.py`, Dec 2026): downloads/PDF publish population
  2015–2035, children 3–5, school walking access, Open Budget awards/payments,
  mahalla-budget fund. Research indicators (climate/environment/hazards/district
  economy/early warning) withheld by default but reachable via `?scope=research` —
  a live back door to decide on in Phase 0.
- Recoverable gated functionality: national map explorer (layers, year slider, CSV),
  district/region profiles (22 SIAT datasets), ≤4-mahalla comparison, early-warning
  screening (5 signals), kindergarten demand, schools/healthcare pages, Open Budget
  national page, investment priorities, school shortlist/field pack, site simulator,
  portfolio upload matching, data-quality page, methodology/glossary, benchmarks/
  living/trade/workforce modules, district/region PDFs.

## Geography and mergers (Part III baseline)

- Map universe: **9,471 pre-merger polygons** (pdlpad/SOATO pinned revision, CC BY 4.0,
  original source unstated, not cadastral; 205 district groups / 206 SIAT codes,
  Namangan combined). 660 polygon pairs overlap ≥5% of the smaller (993 mahallas),
  172 near-containment; overlaps flagged, not repaired.
- **No historical ~9,000 consolidated dataset exists.** Official post-merger count is a
  statistic (SIAT 9,452 → 8,994; census 8,992), never a consolidated layer on the site.
- Merger engine exists and is sound for whole mergers: `research/mergers/match.py`
  (spelling-insensitive within-district name matching; ambiguous flagged, not assigned)
  + `unions.py` (union-find chains, shapely unary_union, splits across ≥2 receivers not
  drawn, figures summed/weighted, blank if any part blank). PR #34: 224 polygons
  matched (3 regions); PR #97: 369 marked merged, **279 receiving mahallas drawn from
  287 abolished, 53 splits undrawn**; PR #113: facility-geography verification,
  uncertain-boundary states. 9,471 − 287 ≈ 9,184 before splits/unmatched/missing
  regions — consolidation to ~8,992 is new work reusing these rules.
- Transcribed 2025 council decisions (lex.uz sources in `sources.csv`): **8 of 14
  regions** — Tashkent region, Andijan ×2, Fergana, Khorezm, Navoi, Bukhara,
  Kashkadarya, Namangan; `revoked.csv` records Fergana So'x reversals + Andijan
  amendment. **Missing: Karakalpakstan, Tashkent city, Jizzakh, Samarkand,
  Surkhandarya, Syrdarya.** PIPELINE.md "present so far" line is stale (3 regions).
- Internal contradiction to resolve: PIPELINE "Boundary vintage" says estimates are
  never transferred/summed to new units; `unions.py` does sum/weight them for the
  merged-mahalla comparison. One text must be corrected in the first PR.

## Official counts — independently verified 26 Dec 2026

- **Census final (15 Jan 2026, published 13 Nov 2026): 8,992 mahallas**, all 14
  regional counts published and summing exactly. Source:
  https://stat.uz/census2026/index.html (JS-rendered; figures from search-indexed text
  of that URL — live-browser confirmation still desirable). Corroboration:
  https://zamon.uz/en/2026/12/10/number-of-mahallas-in-uzbekistan-statistics-announced
- **SIAT dataset 4620: 8,994 at start-2026, 9,452 at start-2025** (−458 merger wave;
  count rose until 2025). Sole census-vs-SIAT difference: Samarkand 1,063 vs 1,065
  (revision explanation is inference, unverified). Repo copy
  `research/siat/mahallas/history.csv`: national 8,994, district sum 8,941 — a further
  53 district-sum discrepancy to document, not force.
- Owner baseline 9,471 vs SIAT 2025 9,452: **19 extra polygons** unexplained by
  official counts, concentrated in Tashkent region (+19 vs SIAT 2025) and Tashkent
  city (+8), partly offset elsewhere. Reconciliation table:
  `research/mergers/reconciliation_2026.csv` (checkpoint copy alongside this audit).
- **Unified Register of mahalla citizens' assemblies** exists in law (Cabinet
  Resolution 586, 15 Sep 2025, https://lex.uz/docs/7734400), maintained by the
  Mahallas Association in "Raqamli mahalla", full launch due 1 Dec 2025 — but framed
  as interdepartmental; **no public download/API/licence found**. It is a data-request
  target, not a download. Framework: Resolution 294 (20 May 2024,
  https://lex.uz/mact/-6931873).
- Merger decisions publish region-by-region on lex.uz/e-qaror with annexed lists
  (names, area, population, households). Located examples match the 8 transcribed
  regions; Samarkand (−63), Syrdarya (−18), Jizzakh (−5) decisions not yet located —
  almost certainly exist; Surkhandarya (−1), Tashkent city (0), Karakalpakstan (0)
  minimal/none. Do not assume absence.
- **No official public mahalla boundary dataset** (GeoJSON/shapefile/WFS/ArcGIS/API)
  found. HDX COD-AB stops at district level (CC BY-IGO). ArcGIS Central Asia GeoPortal
  has no licence — held out. Cadastre inventory (etirof.kadastr.uz) is per-mahalla
  lookup, no bulk download/licence found.
- Licences: no formal republication licence verified for stat.uz/SIAT/lex.uz content
  (attribution practice assumed; do not claim CC). Repo licence frame: site data
  CC BY 4.0, code MIT, OSM layers ODbL, SOATO CC BY 4.0, ACAG PM2.5 CC BY 4.0; other
  providers "under terms published by each provider" with no per-source text — a
  Phase 11 registry gap. Giga/Open Budget/UN WPP licences unstated in repo.

## Data pipelines (retained; limitations already honest)

- Stage 12.2 research DB: 28 conditional indicators × 9,471, masked eligible-only
  (blank ≠ 0), registry + SHA-256 manifest; 7 experimental indicators held out.
  Stage 12.4 quantiles + structural peers. Manual research release by design.
- Population: no official mahalla population exists. SIAT 246 district totals
  2010–2026 allocated by conditional-2026 shares; WorldPop shapes drift only
  (levels unreliable: 30% of districts within ±25%, 39 >2×); GHSL 2025 cross-check
  (70% within ±25%) shown as collapsed alternative; 2027–35 UN WPP 2024 projection.
  Labelled "Rasmiy, taqsimlangan". Children 3–5/7–13 similarly allocated (SIAT
  2838/2837); >25,000 mahallas flagged out of rankings.
- SIAT district stats: 26 files, weekly publish workflow with plausibility gates;
  datasets 1905/1907 review_required (badged, never ranked).
- Climate/environment: ERA5-Land, CHIRPS, MODIS, Landsat, Sentinel-2, TerraClimate,
  CMIP6 scenarios, MERRA-2 dust, flood/salinity — manual release, coarse grids,
  50% valid-area gate, no interpolation, scenarios not forecasts.
- PM2.5: annual ACAG V6.GL.03 2015–2024 ~1 km (monthly PR workflow); nowcast CAMS
  via Open-Meteo (the ~45 km grid; labelled as grid cell, not mahalla sensor).
- Schools: Giga register 10,438 points (manual updates) + OSM walking routes;
  shown only ≥80% routed (8,492 mahallas); 417 mahallas with school budget projects
  but no mapped school (705 projects; register check classified, 26 far cases point
  to missing/misplaced Giga schools). Health: OSM points vs SIAT 1362 counts,
  completeness ratios flagged where >100%.
- Open Budget: portal API, winning initiatives 2021–26 + mahalla fund 2024–26;
  exact-name-in-district matching only carries money; failing districts held with no
  figures; granted ≠ spent; losers unpublished; personal/banking fields dropped.
  Collector on `openbudget-data` branch; publication via reviewed PR.
- Tests thin (5 research test files + Node checks); main gate is `smoke.py`.

## Phase 0.2 backup/rollback + branch plan

- Production commit recorded: main 9899498 (2026-12-25). Deploy route: push to main →
  fly-deploy.yml → Docker build (prepare_* + smoke) → Fly.io. Rollback = revert commit
  on main (redeploys previous state) or Fly release rollback; data-refresh bots commit
  to main, so branch work must rebase on latest main before merge.
- Branch: `feature/ochiq-mahalla-2`, one PR per coherent change, batched writes
  (approval cards; late-evening rule: checkpoint locally, one morning decision if a
  card expires). Workflow files cannot be edited by the GitHub App — exact paste lines
  for Sobir if needed.
- Preserve: current 3-page live scope and visual identity until a change demonstrably
  improves it; historical IDs/URLs; research archives; translations; downloads;
  refresh workflows. No repo reset; selective recovery from RETIRED gate.

## Next milestones (P0 first)

1. ~~Sobir clears execution-risk blocker~~ — approved 26 Dec 2026.
2. First batched PR: this audit + reconciliation table + PIPELINE/PROJECT_PROGRESS
   corrections (stale merger coverage, unions contradiction, retired-pages description).
3. Geography: locate/transcribe Samarkand, Syrdarya, Jizzakh decisions; confirm
   Karakalpakstan/Tashkent city/Surkhandarya status; canonical registry + lineage +
   alias tables; boundary classes A–E; national validation report. Target: every
   discrepancy resolved or documented — not forced to 8,992.
4. Recover analytical depth selectively behind the simple citizen profile
   (map layers, comparison, district context) with five-language + mobile screenshots.
5. Data-request letter for Unified Register extract (owner decision).
