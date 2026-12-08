# Stage 13.7: walking access to health facilities, and how complete the facility map is

`research/health_accessibility.py` (GitHub Actions run 48027421344, 8 December 2026) applies the Stage 13.6 method to
health care: WorldPop 2026 total population (100 m), the OpenStreetMap walking network, and the nearest mapped
facility of two kinds, primary care (amenity clinic/doctors, healthcare clinic/doctor/centre) and hospitals.
Inputs and hashes: `input_manifest.json`; summary and limitations: `report.json`; facilities: `facility_points.csv`
(1,469 primary-care and 1,156 hospital points). Per mahalla: `mahalla_health_access.csv` (key columns of the full
3.4 MB table, SHA-256 `976f45a655f1e619…`).

**Why most results are not shown.** The Statistics Agency counts 8,912 outpatient facilities (2024); OpenStreetMap has
1,469 primary-care points. `completeness.py` compares the two by district (`district_completeness.csv`): the median
district has about 6% of its outpatient facilities on the map, and only 4 of 205 districts reach 80%. Distances to
mapped clinics would therefore mostly measure gaps in the map. The site shows:

- the map completeness of every district (district pages, map, open data);
- primary-care access only for mahallas that pass the 80% routing check in districts whose map is at least 80%
  complete;
- no hospital access, as there is no official hospital count to check the map against.

The earlier Stage 8 health-post and hospital access figures rested on the same map and are no longer shown.
