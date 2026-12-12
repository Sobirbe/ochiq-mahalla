# Ochiq Mahalla • Healthcare inventory • 12 December 2026

GIS users can load the GeoJSON layers directly in QGIS (WGS84 longitude, latitude).

## Interpretation
These are source records. Do not add the counts across layers or treat them as unique operating facilities. No point has been verified as an entrance, and no record establishes opening hours, capacity, staffing or catchment. Do not compute new primary-care walking estimates until identity, eligibility, coverage and routing have been checked.

## OpenStreetMap
© OpenStreetMap contributors, ODbL 1.0. https://www.openstreetmap.org/copyright
Uzbekistan extract timestamp 2026-12-11 21:21:20 UTC, MD5 62aae2ec5a47caf8cae361e69280e37c. https://download.geofabrik.de/asia/uzbekistan.html
OSM_health.geojson has 5,596 distinct object IDs. Categories follow mapping tags. Outpatient includes general clinics, specialist clinics and doctors. A family_name_hint is a text clue only. A polygon uses an interior point. The last edit date is not a field check. A blank address is unknown. Previous_layer refers to the December 1 map by exact OSM ID.
OSM_review_only.geojson holds 754 other objects such as buildings or name matches. They may be individual wards on a campus or unrelated objects and must be reviewed before use.
The nearby_25m list flags neighbours for review. Proximity is approximate using projected local distances and does not imply duplicate identity. No nearby entries were merged.

## Geography
mahalla_index.json covers all 9,471 map IDs. The project uses its pinned pre-merger SOATO boundaries. Each point was tested against full district polygon files. Single means one polygon and no known overlap flag. Flagged_boundary means one containing polygon with a known overlap elsewhere. Multiple retains all candidate IDs without choosing one. Outside has no containing polygon. A blank list means no uniquely placed record in the extract. Residents can use services outside their mahalla.

## Other sources
OpenBudget_project_leads.geojson contains 2,616 unique health award IDs from the project's 2026-12-11 published district snapshot. Only 44 have usable project coordinates. An award can concern equipment or construction. The organization may be a procuring entity. The matched project mahalla and the polygon containing the project coordinate are separate. Follow the official record links to verify. https://new.openbudget.uz/uz/initiative-budget

## Rebuild
This research branch holds gzip-compressed layers only. No production map changes. Decompress each with gzip -dk. For a refresh, prepare the project through prepare_budget.py following the Dockerfile. From research/health_inventory place a Geofabrik Uzbekistan PBF as uz.pbf, create pack/, install osmium and shapely, then run python extract.py and python build.py. Review counts and refresh provenance before publication. Directory.html and the external directory layers are separate private review materials, excluded from this branch.

## Reconciliation
Run python audit.py here to reproduce review_pairs.json from the compressed OSM inventory. The file flags pairs within 25 m or matching normalized names within 500 m. Generic names can match unrelated facilities. The categories and distances are review clues. No features have been removed. Distances use a spherical Earth with a radius of 6,371 km.

Run python scan_names.py after extract.py to generate a broad multilingual candidate list. Additional_name_leads.geojson.gz contains nine manually selected leads from this scan with their original OSM IDs. Proximity to an outpatient point does not verify identity or operation. Do not use these for routing until reviewed. External commercial directory records are excluded.
