# Stage 13.6: walking access to schools for children aged 7–13

Produced by `research/education_accessibility.py` (GitHub Actions run 48057338751, 8 December 2026; Stage 13.6b connects each school to the nearest road segment as well as the nearest node). Inputs and
their SHA-256 hashes are in `input_manifest.json`; the run summary and limitations are in `report.json`.

- `mahalla_school_access.csv`: school rows of the full `mahalla_accessibility.csv` (3.4 MB; SHA-256
  `f353dbd19a8c8ee41992d614ae9c2255da7a1b663ce3b4d85136f6e7c52562d7`), key columns only.
- `district_accessibility.csv`, `region_accessibility.csv`: schools and preschools, unchanged.

Method in brief: WorldPop 2026 age-sex grids give a 100 m proxy for children aged 7–13; each occupied cell is
joined to the nearest node of the OpenStreetMap walking network (Geofabrik) within 250 m and routed to the nearest
mapped school (10,438 Giga school records). Each school is connected to the network at the nearest point of a road
segment and at the nearest node, whichever gives the shorter route (Stage 13.6b). Against the node-only run
(48015313708) the national share of children within 1 km rises from 47.8% to 49.7%; no mahalla's figure falls. Shares are of routed children; a mahalla is shown only when at least 80% of its
child proxy could be routed (`screen_status = eligible_research`, 8,492 mahallas).

On the site: share of children aged 7–13 within 1 km and 2 km of a mapped school by walking route, and the mean
route, on passports and as a map layer (research badge). Preschool results are not shown: OpenStreetMap maps about
2,200 of roughly 37,000 kindergartens, and the stage itself marks them as not for publication.

`schools_inside.py` / `schools_inside.csv`: number of Giga school points inside each mahalla's own boundary
(6,985 mahallas contain at least one). This answers a different question from the walking-route share and is shown
next to it on passports.
