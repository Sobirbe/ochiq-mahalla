# Open Budget integration: plan and status

Status as of 10 December 2026: **Stages 0–2 done** (platform audit, source discovery, Toshkent tumani pilot).
Nothing is on the public site yet. Financial figures will be published only after the pilot is reviewed.

## Stage 0: how the platform works (constraints for the design)

- **Stack.** Flask with static JSON built in Docker (`prepare_*.py`), vanilla JS and Leaflet (not MapLibre), and
  Railway hosting. There is no database server. Data lives as versioned files in the repository; the build turns
  them into small JSON files per district.
- **Shared selection.** Pages share the selection through the URL (`/mahalla/<id>`, `/xarita?m=`, `/tuman/<code>`).
  A mahalla page loads its district file (`/assets/passport/d/<code>.json`), so an Open Budget file per district
  (`/assets/budget/d/<code>.json`) follows the same pattern. Search, map click, region→district→mahalla and shared
  links all land on the same ID, which satisfies "no second search".
- **Scheduled refreshes** already exist for SIAT, trade, the mahalla count and walking access. Each uses GitHub
  Actions with a check, a full build gate, then commit or review. Open Budget joins the same pattern.
- **Stable IDs.** IDs are historical polygon IDs (boundary list before the 2025 mergers), and the merger crosswalk
  already exists (`research/mergers`). Open Budget names mahallas with its own `quarterId`, and historical seasons
  name mahallas that were later merged.

## Stage 1: discovery (see OPENBUDGET_DISCOVERY_REPORT.md)

The public portal API provides the following:
- **Seasons:** all 12 Tashabbusli seasons from 2021.
- **Winning initiatives:** requested and granted amounts, votes, category and the mahalla's `quarterId`.
- **Project detail.**
- **Execution chronology:** contracts, treasury payments, invoices and the date put into use.
- **Official monitoring visits.**
- **The mahalla list per district.**
- **Mahalla budjeti:** balances and transactions per mahalla.

Not found: a mahalla-level list of non-winning initiatives (submitted, eligible, not selected).

## Stage 2: pilot (Toshkent viloyati, Toshkent tumani)

`ingest_pilot.py` made 335 requests at one per second, with 0 errors other than 22 × 404 for projects without a
published chronology.

**Projects**
- 103 winning projects across the 12 seasons, 127,629,644,985 so'm granted.
- No duplicates.

**Crosswalk** (`openbudget_mahalla_crosswalk.csv`)
- 63 current Open Budget mahallas, plus 2 historical ones named by older projects.
- 63 match by exact name within the district.
- 1 probable match (Ғишт кўприк → gʻishkoʻprik).
- 1 unmatched (Алишер Навоий; A.Navoiy is likely), which carries 3 projects.
- 100 of 103 projects attach to a verified mahalla. The other 3 stay out of mahalla totals until reviewed.
- Two 2021 and 2023 projects name mahallas merged in 2025 (Эъзоз, Фаровон). They stay on those historical polygons
  and are not moved to the merged unit.
- Test case: O‘rikzor (Open Budget 9493 ↔ 2722072) has no winning project in any season. Whether it took part in
  voting is unknown, because the losing initiatives are not available. The site must say exactly that, not "no
  funding".

**Execution data**
- Project status is known for 81 of 103 projects: 68 finished, 10 under construction, 2 in design, 1 not started.
- Chronology exists for 81 projects; 78 have recorded payments.
- 306 official monitoring visits.

**Reconciliation** (2026 seasons)
- The deputy-project portion equals the official `deputyBudgetSum` exactly.
- The general winners used 94.7% (2026-1) and 93.8% (2026-2) of the district's allocation envelope (`budgetSum`).
- The envelope is a ceiling, not the amount granted, so the site will show both, labelled.
- For seasons before 2026 the official district totals endpoint returns 0, so those seasons rely on the
  project-level sums.

## Next stages (proposed)

| Stage | Scope | Depends on |
|---|---|---|
| 3 | Ingestion for all districts: winners of the 12 seasons, then detail, chronology and monitoring. About 26,000 projects; detail requests about 80,000 at one per second, spread over several days in Actions. Crosswalk for all 205 districts with a manual review list. | Decision on load / letter to the Ministry (below) |
| 4 | Mahalla profile summary "Tashabbusli budjet — mahallangizga ajratilgan mablag‘lar" plus a full investment page, synced with search, map and links; per-district JSON; distinct states: no winning project, data unavailable, match unverified, execution unavailable, source unavailable | Pilot review |
| 5–6 | National and regional observatory pages, map layers (approved financing, per resident, winners, completion), sector filter | Stage 3 |
| 7 | Comparisons and indicators (per resident vs district median, completion by cohort, execution coverage, seasons without a win). Unfunded-demand indicators only if losing-initiative lists become available | Stage 3; demand data |
| 8 | Weekly refresh during seasons, monthly otherwise, with the same check → build → commit/review gate; recent-updates list | Stage 3 |
| 9 | Review from the perspectives in the brief | All |

## Letter to request (Ministry of Economy and Finance, Open Budget portal)

Ask for:
1. Confirmation that reusing the public portal data with attribution is permitted.
2. A machine-readable export of all Tashabbusli budjet initiatives for every season and stage (including not
   selected): public ID, season, stage, region/district/quarter IDs, category, requested and granted amount, votes,
   project status, and contract and payment totals.
3. The quarter ID history (renamings and mergers).
4. Any rate limits.

This would replace most of Stage 3's requests and fill the demand gap.
