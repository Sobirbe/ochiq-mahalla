"""Generate deterministic fictional WGS84 features for the prototype."""
import json
from pathlib import Path
features = []
for region, lon, lat in [('Toshkent',69.25,41.30),('Samarqand',66.97,39.65),('Farg‘ona',71.78,40.38)]:
    for i, name in enumerate(['Chinor','Nihol','Navro‘z','Bahor','Gulzor','Zarafshon']):
        n = len(features)
        x, y = lon + i%3*.014, lat + i//3*.010
        ring = [[round(x+dx,5),round(y+dy,5)] for dx,dy in [(0,0),(.014,0),(.016,.010),(.002,.010),(0,0)]]
        features.append(dict(type='Feature',geometry=dict(type='Polygon',coordinates=[ring]),properties=dict(id=f'DEMO-{n+1:03}',region=region,name=name,status='demo',population=2100+n*151,employment=50+(n*7)%39,school_km=round(.4+(n*3%17)/10,1))))
Path('observatory.geojson').write_text(json.dumps(dict(type='FeatureCollection',features=features), ensure_ascii=False))
