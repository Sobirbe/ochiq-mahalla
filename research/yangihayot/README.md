January 1 OSM snapshots for 2024–26. Fixed Yangihayot SOATO 1726292 boundaries and WorldPop 2025 R2025A v1 population. Output has one district row and 30 mahalla rows per year. Assigned population is model weight, not an official count. Population-cell centres with ambiguous or missing district-map assignment are excluded. Distances use a bidirectional mapped walking graph projected to UTM 42N, 250 m maximum vertex connectors for origins and destinations, and shortest path to a school point or representative polygon point. Invalid school geometries with no representative point are skipped. No school admissions, capacity or entrance verification. Bounds include a surrounding buffer for cross-border routes. Changes can reflect mapper activity.

From project root, prepare the Stage 8 boundaries and place the fixed WorldPop grid at the root. With GDAL, NumPy, SciPy and pyproj installed, run:

```sh
mkdir -p pilot
sed 's/^attributes=name,barrier,highway/attributes=amenity,name,barrier,highway/' /usr/share/gdal/osmconf.ini >pilot/osm.ini
for yr in 24 25 26; do
  ogr2ogr --config OSM_CONFIG_FILE pilot/osm.ini -f GPKG -spat 69.06 41.06 69.43 41.35 pilot/$yr.gpkg uzbekistan-${yr}0101.osm.pbf points lines multipolygons
done
python3 research/yangihayot/run.py
```
