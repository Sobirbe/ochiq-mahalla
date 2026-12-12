# Open Budget data dictionary (pilot files)

All amounts are in so'm as published, never rounded. An empty cell means "not published", never zero. Personal
fields (initiative authors, monitors, PINFL, bank accounts) are dropped by an allow-list when the data is collected.

## pilot/projects.csv: one row per winning initiative

| Column | Source field | Meaning |
|---|---|---|
| official_id | `publicId` | Public ID shown on the portal (stable) |
| uuid | `id` | Portal record ID (used in links) |
| board_id, year, season | board | Season of the programme (INITIATIVE = Tashabbusli budjet) |
| region_id, region, district_id, district | `regionId` … | Open Budget geography (its own IDs) |
| ob_quarter_id, ob_quarter | `quarterId`, `quarterName` | Mahalla as Open Budget recorded it at submission; mapped to Ochiq Mahalla IDs in `openbudget_mahalla_crosswalk.csv` |
| category, category_id, type | `categoryName`, detail | Official category (original text) and project type |
| description | `description` | Initiative text as submitted (original language) |
| stage | `stage` | `WINNER` for every row (only winners are listed publicly) |
| project_status | detail `project_status` | Official implementation status: FINISHED, BUILDING_PROCESS, DESIGNING_PROCESS, NOT_STARTED; empty = not published |
| vote_count | `voteCount` | Votes received; may come from outside the mahalla |
| requested_amount_uzs | `requestedAmount` | Amount asked for (**not** funding) |
| granted_amount_uzs | `grantedAmount` | Amount granted to the winning project (approved financing) |
| final_display_sum_uzs, saved_amount_uzs | detail `initiative_final_sum_statistics` | Final figures after procurement, as the portal reports them |
| is_partnership, deputy_project | `isPartnership`, `deputyId` | Partnership mechanism; project funded from the deputies' quota |
| organization, road_length | detail | Beneficiary organisation; road length for road projects |
| latitude, longitude, address | detail | Location in the portal record. Source and accuracy are not documented, so it is not treated as a verified project location |
| cancelation_reason | detail | Official cancellation reason, if any |
| created_date, updated_at, retrieved_at | — | Submission date; last change in the source; our retrieval time |
| official_url | — | Link to verify on the portal |

## pilot/execution.csv: official chronology, one row per project

| Column | Meaning |
|---|---|
| contracts, contract_sum_uzs, contract_dates | Builder contracts registered for the investment object |
| treasury_contract_uzs, treasury_paid_uzs | Contract and payment amounts in the treasury records (`kaznaContractAmount`, `kaznaPaymentAmount`) |
| invoiced_completed_uzs | Work invoiced as completed (`facturaCompletedAmount`) |
| payments, payments_sum_uzs, last_payment_date | Individual payments recorded (`builderPayments.sumPay`) |
| date_put_into_use, final_value_uzs | Commissioning date and final value, when published |
| builder | Contractor company name(s) |

Completion is never inferred from a payment or a contract. Status comes only from `project_status` and the
monitoring visits.

## pilot/monitoring.csv: official field-monitoring visits

| Column | Meaning |
|---|---|
| visit_date | When the visit was recorded |
| construction_status | NOT_STARTED, STARTED, DOCUMENTING, FINISHED (as published) |
| current_work, issues_found, not_started_reason, expected_completion | Visit notes as published |
| latitude, longitude | Where the visit was recorded: a monitoring point, not a project geometry |

## openbudget_mahalla_crosswalk.csv

| Column | Meaning |
|---|---|
| ob_quarter_id, ob_title, ob_status | Open Budget mahalla (current list, or HISTORICAL when only an older project names it) |
| om_mahalla_ids, om_names | Ochiq Mahalla polygon(s) (historical boundary IDs) |
| method, confidence | verified_name (exact within district), probable, ambiguous, unmatched, polygon_without_ob_quarter |
| note | 2025 mergers: predecessors keep their own IDs; money is never moved between historical and current units |

Only `verified_name` rows carry money at mahalla level.

### Publication checks added 2026-12-12

Snapshot c1f9fcf434fe8e262553d43b0f1dc7afcd6c58f4 from openbudget-data, committed 11 December 14:09 UTC. Winner lists unchanged. The data collector's last_run is the start of collection, not the time of payment or award. A successful collector run alone does not publish. For a new release use a clean checkout, archive only research/openbudget/national from the reviewed data branch commit, run national_match.py against the built names, mergers and boundaries, then prepare_budget.py, prepare_quality.py and the image smoke suite. Review crosswalk changes, amounts, and unresolved rows before merging. Keep raw downloads off main.

District conflicts are held at district level even for previously approved names. The homepage sums only known granted amounts on linked awards in published districts. Projects without an amount still count as winners. Remaining winners are reported separately in the coverage audit. Never equate awards with money spent.

Payment screen for public profiles: require a non-shared investment object ID, two positive payment aggregates agreeing within 0.01 UZS and no excess over the known award. Both fields come from the same portal, not independent audits. Failed comparisons are labelled for review, never interpreted as non-payment. This conservative screen can exclude genuine payments. The CSVs retain the original fields. Do not sum raw builder detail amounts across projects.
