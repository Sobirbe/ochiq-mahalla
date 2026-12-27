# Tashkent-city polygon audit (P0 geography, 27 Dec 2026)

Question: site has 593 Tashkent-city polygons vs official 585 (+8). Which 8?

## Per-district result: the whole surplus is in one district

Official district counts are the 2023–24 exact-boundary-decision counts in
`research_notes_missing_regions.md`; site counts from `web/atlas/names.json`.

| District | Site polygons | Official | Diff |
|---|---:|---:|---:|
| Bektemir | 18 | 18 | 0 |
| Mirobod | 39 | 39 | 0 |
| Mirzo Ulugʻbek | 78 | 70 | **+8** |
| Olmazor | 64 | 64 | 0 |
| Sirgʻali (Sergeli) | 46 | 46 | 0 |
| Uchtepa | 60 | 60 | 0 |
| Yakkasaroy | 21 | 21 | 0 |
| Yangihayot | 30 | 30 | 0 |
| Yashnobod | 67 | 67 | 0 |
| Yunusobod | 64 | 64 | 0 |
| Shayxontohur | 51 | 51 | 0 |
| Chilonzor | 55 | 55 | 0 |
| **Total** | **593** | **585** | **+8** |

Cross-check with the Open Budget crosswalk (`openbudget_mahalla_crosswalk.csv`,
list of 2026-12-07): Mirzo Ulugʻbek has 72 crosswalk rows but only **70 distinct
OB quarters** — 6 rows are ambiguous pairs (2 polygons, 1 quarter) and 2 polygons
have no OB quarter at all. 6 + 2 = 8. Every other district's OB-quarter count
equals its official count. This identifies the 8 surplus polygons exactly, as
the superseded member of each pair / the quarter-less polygon.

Evidence classes: **E1** official decision transcribed; **E2** official count +
current Open Budget list; **E3** polygon geometry overlap (shapely, share of the
smaller polygon); **E4** ID-vintage inference. No E1 evidence exists for Tashkent
city yet (no 2025 decision; 2023–24 annexes not retrieved), so all 8 are
*candidates* pending annex confirmation — documented, not deleted.

## The 8 surplus polygons (all Mirzo Ulugʻbek, district 1726269)

| Surplus polygon | Kept successor | Evidence | Reading |
|---|---|---|---|
| 2602001 Tarakkiyot (1.54 km²) | 2602072 Geologlar | E2+E3: OB "Геологлар (Тараққиёт)"; Geologlar 97.8% inside it. Jasorat (2602073) also overlaps 76.3% | Renamed/replaced; possible split into Geologlar+Jasorat **not asserted** (OB gives Jasorat's former name as Vatanparvar) |
| 2602002 Gulzor | 2602082 Gulzorobod | E2+E3: no OB quarter; OB "Гулзоробод (Гулзор-1)"; 95.0% overlap | Superseded by Gulzorobod |
| 2602004 Alisherobod | 2602071 Alisherobod | E2+E3: same-name duplicate; OB quarter located to 2602071, this polygon has none; 98.1% overlap | Duplicate polygon, older vintage |
| 2602006 Pastki yuz | 2602078 Pastkiyuz | E2+E3+E4: same-name pair, one OB quarter; 98.9% inside 2602078; 2602078 sits in the later ID batch (2602070–83) with the other current replacements | Duplicate; **weakest of the 8** — keeping 2602006 instead would not change the count |
| 2602008 Gulbog | 2602081 Sarbon | E2+E3: OB "Сарбон (Гулбоғ)"; 97.1% overlap | Renamed/replaced |
| 2602010 Barkamol (4.56 km²) | 2602070 Ijodkor (1.42 km²) | E2+E3: OB "Ижодкор (Баркамол)"; Ijodkor 98.5% inside Barkamol | Renamed/replaced, but area mismatch leaves a remainder unaccounted — possible split, flagged |
| 2602011 mevazor | 2602080 Koʻhna Mevazor | E2+E3: OB "Кўҳна Мевазор (Мевазор)"; 89.8% overlap | Renamed/replaced |
| 2602012 Amir Temur | 2602079 Temuriylar | E2+E3: OB "Темурийлар (АмирТемур)"; 98.2% overlap | Renamed/replaced |

Removing these 8: 593 − 8 = **585 = official**, and Mirzo Ulugʻbek 78 − 8 = 70.

## Alias flags (count-neutral)

- **Chilonzor Oqtepa → Chilonzor-Oqtepa**: polygon 2606049 "Oq-tepa" matches OB
  quarter 7531 "Чилонзор-Оқтепа" (located, 4/4 projects; research notes flag
  draft KQL-1937/23). Alias recorded in `aliases.csv`; Chilonzor stays 55 = 55.
- **Yunusobod Jomiy**: polygon 2603038 "Jomiy" has no OB quarter while OB
  quarter 7638 "Абдураҳмон Жомий" is unmatched in the same district — alias
  candidate recorded, not asserted. Yunusobod stays 64 = 64 either way.

## What would confirm this

The Mirzo Ulugʻbek 2023–24 exact-boundary decision annex (name list). If it
names the 70 kept mahallas, the 8 move from `superseded_candidate` to
`superseded` (boundary class E) and their 301-candidate redirects activate.
Until then they stay in the registry with status `superseded_candidate` —
retained for lineage, excluded from the current count, never silently deleted.
