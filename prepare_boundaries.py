"""Build district map files from the same pinned SOATO revision as Stage 8."""
import csv
import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

from geographiclib.geodesic import Geodesic
from math import isfinite

def ring_area(ring):
    polygon = Geodesic.WGS84.Polygon()
    for lon, lat, *_ in ring:
        polygon.AddPoint(lat, lon)
    return abs(polygon.Compute()[2])

def area_km2(geometry):
    parts = geometry["coordinates"]
    if geometry["type"] == "Polygon":
        parts = [parts]
    area = sum(ring_area(part[0]) - sum(map(ring_area, part[1:])) for part in parts) / 1_000_000
    assert isfinite(area) and area > 0
    return area

REV = "57b7cf0b79360e37fc6e34567146b7955b1263f9"
url = f"https://codeload.github.com/pdlpad/SOATO/zip/{REV}"
source = sys.argv[1] if len(sys.argv)>1 else io.BytesIO(urllib.request.urlopen(url,timeout=120).read())
records = sys.argv[2] if len(sys.argv)>2 else "web/stage8.zip"
if records.endswith(".csv"):
    stream = open(records,encoding="utf-8-sig")
else:
    release = zipfile.ZipFile(records)
    stream = io.TextIOWrapper(release.open("stage8_mahalla_context.csv"),encoding="utf-8-sig")
with stream:
    rows = {r["mahalla_id"]:r for r in csv.DictReader(stream)}
out = Path("web/boundaries")
out.mkdir(exist_ok=True)
seen = set()
with zipfile.ZipFile(source) as archive:
    for path in archive.namelist():
        if "/data/polygons/" not in path or not path.endswith(".geojson"):
            continue
        features=json.loads(archive.read(path))["features"]
        districts=set()
        for feature in features:
            props=feature["properties"]
            key=str(props["mahalla_id"])
            row=rows[key]
            assert key not in seen and str(props["district_soato"])==row["district_soato"]
            assert feature["geometry"]["type"] in ("Polygon","MultiPolygon") and feature["geometry"]["coordinates"]
            seen.add(key)
            districts.add(row["district_soato"])
            feature["properties"]={"id":key,"name":row["name_latn"],"area_km2":area_km2(feature["geometry"])}
        assert len(districts)==1
        name=districts.pop().replace("+","_")
        (out/(name+".json")).write_text(json.dumps({"type":"FeatureCollection","features":features},ensure_ascii=False,separators=(",",":")))
assert seen==rows.keys()
print(f"Matched {len(seen)} research records to unique boundary IDs.")

# District extents narrow a national map click to candidate boundary files.
extents = []
for region_index in range(14):
    groups = json.loads(Path(f"web/directory/{region_index}.json").read_text())
    for code in groups:
        path = out / (code.replace("+", "_") + ".json")
        features = json.loads(path.read_text())["features"]
        west, south, east, north = 180, 90, -180, -90
        for feature in features:
            geometry = feature["geometry"]
            polygons = geometry["coordinates"]
            if geometry["type"] == "Polygon":
                polygons = [polygons]
            for polygon in polygons:
                for x, y, *_ in polygon[0]:
                    west, south = min(west, x), min(south, y)
                    east, north = max(east, x), max(north, y)
        extents.append([region_index, code, west, south, east, north])
(out / "extents.json").write_text(json.dumps(extents,separators=(",",":")))
