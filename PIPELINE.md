# GIS handoff
The build copies only the app, frontend and observatory.geojson. Run python demo.py to reproduce the demonstration release. Do not place private datasets in this public repository.
A Python or GeoPandas pipeline can join approved aggregate indicators to polygons on a unique stable ID, transform to EPSG:4326 and export a GeoJSON FeatureCollection. Each Polygon or MultiPolygon must carry id, name, region, population (people), employment (percent) and school_km (km). The demonstration edition requires status=demo. Region comparisons are unweighted sample means.
Before a research release, validate unique IDs, geometry, coverage, denominator, units, missingness and provenance. Add per-indicator vintage, source and uncertainty labels and replace the demo-only export wording before publishing approved research values.
Set OBS_PASSWORD in Railway service variables. The app fails closed without it. Login name: observatory.
