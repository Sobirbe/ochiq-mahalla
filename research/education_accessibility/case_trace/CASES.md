# School-access cases reviewed on 10 December 2026

Desk investigation. It does not establish what a field visit would find. Field status for every case: **Unverified**.

The reported observations came from the live site on 10 December 2026, data release 2026-12-07. They were reproduced
against the same release before any change was made: Toshkent viloyati, 1 km, 10 visits, lowest share, minimum 50
children gave 1,044 mahallas, 984 ranked, 41 not assessed and 19 below the threshold, with 3 of 10 candidates on both
lists. Cell-level traces come from `research/school_case_trace.py`, run in GitHub Actions on the OpenStreetMap
extract of 10 December 2026. `<id>.json` holds the per-case detail and `README.md` the summary table.

| Stable ID | Mahalla, district | Study result (1 km) | What the trace shows | Kind of result |
|---|---|---|---|---|
| 2722047 | Chigʻatoy, Toshkent tumani | 0.000% (routed 96.0%) | 272 occupied cells. The nearest occupied cell is 1,046 m in a straight line from any mapped school, so no cell lies within 1 km. Nearest schools: No. 27 (760 m beyond the boundary) and No. 316 (893 m). | Measured zero. No mapped school inside the boundary. |
| 2722040 | Oltin tepa, Toshkent tumani | 0.000% (routed 100%) | The nearest school is No. 12, 2.0 km beyond the boundary. Every cell is at least 2.7 km away in a straight line; the mean walking route is 4.7–5.1 km. | Measured zero. No mapped school inside. |
| 2722031 | Oqtosh, Toshkent tumani | 0.000% (routed 99.6%) | 2.3% of the child proxy is within 1 km in a straight line, but routes from those cells are longer than 1 km (median detour 1.49×). Nearest school: No. 28, 560 m beyond the boundary. | Measured zero by route. Worth checking whether a direct footpath to No. 28 exists. |
| 2715023 | Samarqand, Yangiyoʻl tumani | 0.000% (routed 98.2%) | 98.4% of its child proxy (462 of 469) lies in cells it shares with Said ota (2715056): the polygon is 97.1% inside Said ota's. The study leaves such cells out, so the 0% rested on 15 peripheral cells (about 7 children), all at least 1.2 km from school No. 30. School No. 30 is mapped inside, connected 25 m from a road segment. | Unreliable estimate, not a zero. The regional council decision VII-9-85-10-0-K/25 of 3 July 2025 merged Samarqand into Said ota. |

Routes may end at any school, inside or outside the boundary: the study routes to the nearest of all 10,438 Giga
schools. No school entrance is verified. Every school is a Giga coordinate, connected to the walking network by
an assumed connector of up to 250 m. For Oltin tepa the trace and the study differ slightly (routed share 98.2%
against 100%) because the trace used the 10 December extract and the study the 8 December one.

## Defects found and corrected

1. **Boundary-overlap exclusion was not checked.** The 80% routing check counted only the residents the study
   kept. 993 mahallas belong to overlapping pairs; for 657 of them under 80% of the child proxy is counted
   (`research/education_accessibility/overlap_exclusion.csv`). New status 3, "under 80% of the residents counted"
   (`access_status.py`), now applies to schools and primary care:
   - Schools: 8,492 → 7,988 mahallas shown nationally (504 held).
   - Primary care: 192 → 182 mahallas shown (504 held by the same rule; distances were already limited to districts
     whose map reaches 80% of the official count).
2. **Small shares displayed as 0%.** Shares were rounded to one decimal before display and ranking, so 3 mahallas
   with 0 < share < 0.05% were stored as 0.0, and 22 with share under 0.5% displayed as "0%". Shares now keep the
   study's 3 decimals, and display uses "<1%".
3. **The health headline used a capped sum.** "1,440 mapped" was the sum of min(mapped, official) per district. The
   page now shows the true count, 1,457 points inside district boundaries (1,469 in the study, 12 outside every
   boundary), with the official 8,823 (SIAT 1362, 2025) underneath, and labels the 17% figure as a ratio of counts.
4. **District statistics in mahalla strengths and weaknesses.** Their percentiles were already computed once per
   district, but the profile listed them among mahalla weak and strong points as "least favourable 2% of
   mahallas". They are now shown apart, ranked among districts (e.g. Urgut enterprise density 5.1 per 1,000: least
   favourable 2% of 204 districts).

## Shortlist before and after (Toshkent viloyati, 1 km, 10 visits, minimum 50)

Previous release `Stage 12.2 database v0.1 · Stage 12.3 passport · 2026-12-07`; new release id
`2026-12-07 · access 2026-12-08 · rule v2`.

|  | Before | After |
|---|---|---|
| Mahallas in territory | 1,044 | 1,044 |
| Ranked | 984 | 881 |
| Not assessed | 41 (33 no estimate, 8 routing) | 150 (33, 8, 109 boundary overlap) |
| Below 50 children | 19 | 13 (6 now counted as overlap) |
| On both lists | 3 of 10 | 3 of 10 |

Lowest share, positions before → after:
- Unchanged: Chigʻatoy 1 → 1, Oltin tepa 2 → 2, Oqtosh 3 → 3, Gʻishkoʻprik 4 → 4.
- Moved up: Kushkundi 7 → 5, Istiqbol 9 → 6, Kora burik 10 → 7.
- New: Diydor 8, Gultepa 9, Zarbdor 10.
- Left the list: Kuxinur (was 5, 14.8% counted), Uch chinor (was 6, 51.4% counted) and Samarqand (was 8, 1.6% counted). All three now carry status 3.

Most children beyond 1 km: the same ten mahallas in the same order.

## Questions only the district office or a visit can answer

- Chigʻatoy, Oltin tepa, Oqtosh: which schools do the children attend, how long is the walk, and is a school,
  branch or footpath missing from the map? For Oqtosh, is there a direct path to school No. 28?
- Samarqand: confirm that the current unit is Said ota and where its boundary runs. Confirm whether school No. 30
  serves the former Samarqand area.
- Uch chinor, Kuxinur and the other status-3 mahallas: which of the two overlapping polygons is current.
