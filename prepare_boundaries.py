"""Build district map files from the same pinned SOATO revision as Stage 8."""
import csv
import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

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
            feature["properties"]={"id":key,"name":row["name_latn"]}
        assert len(districts)==1
        name=districts.pop().replace("+","_")
        (out/(name+".json")).write_text(json.dumps({"type":"FeatureCollection","features":features},ensure_ascii=False,separators=(",",":")))
assert seen==rows.keys()
print(f"Matched {len(seen)} research records to unique boundary IDs.")

# Place each bar inside a mapped polygon. For larger territories choose
# the member point nearest the mean of its mahalla anchor coordinates.
from shapely.geometry import shape
from statistics import mean
anchors = {}
groups = {}
def central(points):
    x, y = map(mean, zip(*points))
    return min(points, key=lambda p: ((p[0]-x)*0.78)**2+(p[1]-y)**2)
for path in sorted(out.glob("*.json")):
    members = []
    for f in json.loads(path.read_text())["features"]:
        geom = shape(f["geometry"])
        point = geom.representative_point()
        coords = [round(point.x,6), round(point.y,6)]
        key = f["properties"]["id"]
        anchors[key] = [*coords, f["properties"]["name"], path.stem]
        members.append(coords)
    groups[path.stem] = central(members)
regions = {k[:4] for k in groups}
for region in regions:
    groups[region] = central([p for k,p in groups.items() if len(k)>4 and k.startswith(region)])
# The two SIAT series share a boundary file. Use the school coordinate
# nearest the median location of each separately labeled Giga admin2 group.
groups["1714401"] = [71.67343,40.994854]
groups["1714212"] = [71.62069,40.96051]
Path("web/population-anchors.json").write_text(json.dumps([groups,anchors],ensure_ascii=False,separators=(",",":")))
