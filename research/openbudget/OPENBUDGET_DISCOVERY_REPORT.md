# Open Budget: source discovery report (Stage 1)

Verified 10 December 2026. Method: `research/openbudget/discover.py` opens public pages of new.openbudget.uz in a
headless browser (GitHub Actions) and records the data requests the portal itself makes. No login, voting or form
submission. Response samples are redacted before storage (`discovery/`). The endpoint inventory, with parameters,
response keys and example requests, is in `openbudget_verified_endpoints.json`.

## Findings

- **No authentication.** The new portal (Nuxt app) reads a public JSON API under `https://new.openbudget.uz/api/v1/`
  and `/api/v2/`.
- **robots.txt** allows everything (`User-Agent: * / Disallow:`).
- **No terms or rate limits.** No published API documentation, reuse terms or rate limits were found. The legal
  documents section lists laws and decrees, not data terms. Collection therefore runs at one request per second,
  with backoff, and stores only what the portal shows any visitor.
- **Seasons (`/api/v1/boards`).** 12 Tashabbusli budjet seasons: 2021-1, 2022-1, 2022-2, 2023-0 (special, 569
  initiatives), 2023-1, 2023-2, 2024-1, 2024-2, 2025-1, 2025-2, 2026-1 and 2026-2. Together they hold 436,704
  initiatives and 26,991.4 bn so'm. There are also separate programmes: Mening yo'lim (2022, 2023), Mening bog'im
  (2024–2026, 2027 in preparation), Mening bog'cham (2024) and Mening maktabim (board 5, 2026/27).
- **Initiatives (`/api/v2/info/board/{season}`).** Filtered by `stage=WINNER`, `regionId` and `districtId`, with
  pagination by `page` and `size`. Each record gives:
  - public ID;
  - the mahalla (`quarterId`, `quarterName`), district and region;
  - category and description;
  - votes;
  - **requested** and **granted** amount in so'm.

  Example: season 2026-1, Toshkent tumani (`regionId=14&districtId=197`), 15 winners. Their granted total is 23,224,000,000 so'm, equal to
  `board-budget-sum/53?regionId=14&districtId=197` (`totalBudgetSum` 23,224,000,000).
- **Detail (`/api/v1/initiatives/{id}`).** Project status, type, organisation, road length, latitude/longitude,
  final-sum statistics (saved amount), cancellation reason and council decision. *Contains the author's name, which
  is never stored.*
- **Execution (`/api/v1/chronology?public_id=`).** Investment object, builder and designer contracts (amount,
  dates), treasury contract and **payment** amounts, invoices, individual payments and the date put into use. This
  is the source for "approved / contracted / paid". *It contains PINFL and bank accounts, which are never stored.*
- **Field monitoring (`/api/v1/initiatives/mobile-monitoring?initiative_id=`).** Official visits with construction
  status, current work, expected completion, issues found and the visit's GPS point. The GPS point is a
  *monitoring location*, not a verified project geometry.
- **Mahalla budjeti.** Two sources:
  - `/api/v1/quarters?district_id=` lists the mahallas with Open Budget's IDs (63 in Toshkent tumani).
  - `/api/v1/quarters/{id}/summary` and `/api/v1/quarter-payments/portal` give each mahalla's fund balance and its
    income and expense transactions.
  
  This stream is kept separate from Tashabbusli budjet. Transactions carry bank details, so only aggregates would
  be used.

## Gaps and limits

1. **Non-winning initiatives.** Submitted, eligible and not-selected initiatives were not exposed by any request
   observed so far. The season statistics give national counts by stage (all, passed, not passed, winners), but no
   mahalla-level list was found. The moderation-results page did not load a list through its filters in the
   headless browser. Until a public list is observed, "unfunded demand" indicators cannot be built. No stage value
   other than `WINNER` will be guessed.
2. **Historical mahalla identity.** Records name the mahalla as it was at submission. `quarterId` must be matched
   to Ochiq Mahalla's pre-2025 polygons (see the crosswalk), and the 2025 mergers mean some older records belong to
   mahallas that no longer exist.
3. **Old portal.** old.openbudget.uz was not examined. The new portal already lists seasons from 2021.
4. **District bulletins.** gov.uz district pages publish quarterly Tashabbusli financing reports (often Google
   Drive files). They are a possible cross-check, not a machine-readable source.
5. **Reuse terms.** No explicit open-data licence was found for the API. A short letter to the Ministry of Economy
   and Finance should confirm reuse and ask for a bulk export (`OPENBUDGET_INTEGRATION_PLAN.md`).
