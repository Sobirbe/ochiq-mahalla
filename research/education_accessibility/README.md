# Stage 13.6: walking access to schools for children aged 7–13

Produced by `research/education_accessibility.py` (GitHub Actions run 48015313708, 8 December 2026). Inputs and
their SHA-256 hashes are in `input_manifest.json`; the run summary and limitations are in `report.json`.

- `mahalla_school_access.csv`: school rows of the full `mahalla_accessibility.csv` (3.4 MB; SHA-256
  `240932a0f1497a3ff2d65db4f39c1f906e145a35e818427a52281c5202034734`), key columns only.
- `district_accessibility.csv`, `region_accessibility.csv`: schools and preschools, unchanged.

Method in brief: WorldPop 2026 age-sex grids give a 100 m proxy for children aged 7–13; each occupied cell is
joined to the nearest node of the OpenStreetMap walking network (Geofabrik) within 250 m and routed to the nearest
mapped school (10,438 OSM records). Shares are of routed children; a mahalla is shown only when at least 80% of its
child proxy could be routed (`screen_status = eligible_research`, 8,492 mahallas).

On the site: share of children aged 7–13 within 1 km and 2 km of a mapped school by walking route, and the mean
route, on passports and as a map layer (research badge). Preschool results are not shown: OpenStreetMap maps about
2,200 of roughly 37,000 kindergartens, and the stage itself marks them as not for publication.
