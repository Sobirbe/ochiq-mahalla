# Phase 5.4 walking access — validation summary (generated)

Modelled minutes at an assumed 5 km/h to the nearest **mapped** facility.
Blank = unavailable, never zero. No composite index.
Graph: 4,367,370 nodes, 4,686,796 edges, largest component 97.24% of nodes. Grid: 35,804,303 assigned grid population, 956,967 overlap-excluded, 632,308 outside polygons.

| Service | Register points | Origin published | Origin suppressed (register) | Origin unavailable | Share published | Share suppressed (register/routed/overlap) | Share unavailable | Median origin min (published) | Origins ≤15 min % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| school | 10,331 | 8,549 | 0 | 922 | 8,179 | 0/915/249 | 128 | 8.4 | 81.0 |
| kindergarten | 2,223 | 870 | 8,543 | 58 | 864 | 8,543/39/12 | 13 | 5.7 | 87.1 |
| clinic | 1,687 | 1,931 | 7,402 | 138 | 1,853 | 7,402/131/57 | 28 | 11.8 | 58.1 |
| park | 1,845 | 8,548 | 0 | 923 | 8,180 | 0/914/249 | 128 | 65.1 | 21.8 |

## Published mahallas by region (origin / share)

| Region | Mahallas | school | kindergarten | clinic | park |
|---|---:|---:|---:|---:|---:|
| Andijon | 909 | 857/866 | 0/0 | 0/0 | 857/866 |
| Buxoro | 544 | 510/486 | 0/0 | 0/0 | 510/486 |
| Fargʻona | 1,062 | 1,003/965 | 26/26 | 78/69 | 1,003/965 |
| Jizzax | 310 | 255/223 | 0/0 | 30/35 | 255/223 |
| Namangan | 787 | 749/714 | 0/0 | 0/0 | 749/714 |
| Navoiy | 330 | 284/257 | 2/1 | 0/0 | 284/257 |
| Qashqadaryo | 821 | 669/557 | 0/0 | 0/0 | 668/557 |
| Qoraqalpogʻiston Respublikasi | 452 | 373/399 | 188/203 | 101/100 | 373/400 |
| Samarqand | 1,126 | 995/960 | 0/0 | 702/669 | 995/960 |
| Sirdaryo | 239 | 187/179 | 0/0 | 24/22 | 187/179 |
| Surxondaryo | 724 | 604/593 | 0/0 | 0/0 | 604/593 |
| Toshkent shahri | 593 | 591/573 | 515/497 | 561/543 | 591/573 |
| Toshkent viloyati | 1,044 | 980/929 | 99/97 | 348/327 | 980/929 |
| Xorazm | 530 | 492/478 | 40/40 | 87/88 | 492/478 |

## Comparison with Stage 13.6/13.7 mean route (metres)

- school: n=9,316, r=0.981, median new 942 m vs Stage 13 1073 m, median |diff| 132 m. Differences reflect the newer extract, candidate connectors and (clinic) the cleaned health-points register.
- clinic: n=9,316, r=0.918, median new 5333 m vs Stage 13 6019 m, median |diff| 162 m. Differences reflect the newer extract, candidate connectors and (clinic) the cleaned health-points register.

## Spot checks

- movarounnahr_mirobod: Movarounnahr (Mirobod tumani) — school origin 6.7 min [published], within15 100.0% [published]; kindergarten origin 1.5 min [published], within15 100.0% [published]; clinic origin 2.2 min [published], within15 100.0% [published]; park origin 2.3 min [published], within15 100.0% [published]
- jaloir_yangihayot: Jaloir (Yangihayot tumani) — school origin 24.3 min [published], within15 2.73% [published]; kindergarten origin 54.0 min [suppressed_register], within15 0.0% [suppressed_register]; clinic origin 105.4 min [suppressed_register], within15 0.0% [suppressed_register]; park origin 77.0 min [published], within15 0.0% [published]
- ulugbek_mirzo_ulugbek: Ulugʻbek (Mirzo Ulugʻbek tumani) — school origin 6.0 min [published], within15 80.35% [published]; kindergarten origin 6.1 min [published], within15 79.67% [published]; clinic origin 10.5 min [published], within15 59.66% [published]; park origin 3.8 min [published], within15 77.38% [published]

## Zero / blank checks

- school: origin minutes exactly 0.0 in 0 mahallas (rounding of a sub-5 m route; UI should show <1 min), published within-15 share exactly 0% in 82 mahallas (computed result, kept as 0), blank origin 922, blank share 128.
- kindergarten: origin minutes exactly 0.0 in 0 mahallas (rounding of a sub-5 m route; UI should show <1 min), published within-15 share exactly 0% in 29 mahallas (computed result, kept as 0), blank origin 923, blank share 128.
- clinic: origin minutes exactly 0.0 in 0 mahallas (rounding of a sub-5 m route; UI should show <1 min), published within-15 share exactly 0% in 391 mahallas (computed result, kept as 0), blank origin 923, blank share 128.
- park: origin minutes exactly 0.0 in 0 mahallas (rounding of a sub-5 m route; UI should show <1 min), published within-15 share exactly 0% in 5389 mahallas (computed result, kept as 0), blank origin 923, blank share 128.

Attribution: © OpenStreetMap contributors, ODbL 1.0 (network, kindergarten, clinic, park/garden); Giga school points; WorldPop 2026; SIAT official counts.
