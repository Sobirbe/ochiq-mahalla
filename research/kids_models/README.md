# Children aged 3–5 per mahalla: three allocation methods (Stage 13.4 audit)

`mahalla_age_3_5_models.csv` — for each mahalla, the district's official count of children aged 3–5
(SIAT dataset 2838, 2026) allocated to its mahallas by three different weights:

- `soato_2026` — the conditional 2026 population (official district total allocated by settlement). **This is the figure shown on the site.**
- `worldpop_2025` — WorldPop 2025 population weights.
- `ghsl_2025` — GHSL 2025 population weights.

Each method adds up exactly to the official district total. A method is left empty ("held") for a whole
district when any of its mahallas has no weight (81 district-method pairs, mostly WorldPop; see the Stage 13.5
repair queue). The site shows the minimum–maximum across the available methods as a measure of uncertainty;
it is not a confidence interval.

**Stage 13.5 repair.** `repair.py` completes the held districts (55 WorldPop, 26 GHSL) and writes
`mahalla_age_3_5_models_repaired.csv`, which the site uses: in a held district the method is recomputed
from the GHSL 2025 or WorldPop 2025 weights; the 37 mahallas without a weight keep their SOATO-method
count, and the rest of the official district total is shared by weight. Every mahalla now has all three
methods (3,169 values completed; column `repaired`). Districts the audit computed are unchanged.

Source: Stage 13.4 audit (`stage13_4/mahalla_review.csv`), project lead, 8 December 2026.
