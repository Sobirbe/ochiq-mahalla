"""Build atlas points from an Uzbekistan OSM PBF. Run with GDAL's Python."""
import json
import re
import sys
from collections import Counter
from pathlib import Path
from osgeo import ogr

points = {}
family = re.compile(r'oilaviy\s+(?:poli[kc]lin|shifokor)|оилавий\s+(?:поликлин|шифокор)|семейн\w*\s+(?:врач|поликлин)|sha[ńñ]araql[iı]q\s+poliklin|qishloq\s+v[i]?rach|қишлоқ\s+врач|сельск\w*\s+врач|\b(?:qvp|oshp|свп|қвп|ошп)\b', re.I)
# Named facilities reviewed against existing markers in the 2026-12-01 extract.
reviewed_buildings = {'172587376','964686062','1083992766','884816304'}
campus_name = None
specialist = {'dentist','physiotherapist','psychotherapist','rehabilitation','dialysis','midwife','podiatrist','optometrist','audiologist','speech_therapist'}
for layer_name in ['points','multipolygons']:
    ds = ogr.Open(sys.argv[1])
    ds.ExecuteSQL('SET interest_layers = '+layer_name)
    layer = ds.GetLayerByName(layer_name)
    for f in layer:
        tags = dict(re.findall(r'"([^"]+)"=>"([^"]*)"',f['other_tags'] or ''))
        if layer_name == 'multipolygons':
            tags['amenity'] = f['amenity']
        if tags.get('disused') == 'yes' or tags.get('abandoned') == 'yes':
            continue
        kind = tags.get('healthcare')
        amenity = tags.get('amenity')
        service = kind or amenity
        name = f['name'] or tags.get('name:uz') or tags.get('name:ru') or ''
        spec = tags.get('healthcare:speciality','')
        named_family = bool(family.search(' '.join([name,tags.get('name:uz',''),tags.get('name:ru','')])))
        secondary = None
        if layer_name=='multipolygons' and f['osm_way_id'] in reviewed_buildings and named_family:
            if f['osm_way_id']=='884816304':
                # Named building inside the already mapped hospital grounds.
                campus_name = name
                continue
            group = 'family'
        elif named_family and 'hospital' in (kind,amenity):
            group, secondary = 'family', 'hospital'
        elif 'hospital' in (kind,amenity): group = 'hospital'
        elif service in specialist or amenity == 'dentist': group = 'specialist'
        elif kind in ('clinic','doctor','doctors','centre','center','health_centre','health_center') or amenity in ('clinic','doctors'):
            specs = set(spec.lower().split(';')) if spec else set()
            if named_family or specs & {'general','family_medicine','general_practice'}: group = 'family'
            elif specs and specs.isdisjoint({'yes','no','unknown','multiple'}): group = 'specialist'
            elif 'doctors' in (amenity,kind) or kind=='doctor': group = 'doctors'
            else: group = 'clinic'
        else: continue
        geom = f.GetGeometryRef()
        if geom is None or geom.IsEmpty(): continue
        p = geom if layer_name=='points' else geom.PointOnSurface()
        if layer_name=='points': key='n'+str(f['osm_id'])
        elif f['osm_way_id']: key='w'+str(f['osm_way_id'])
        else: key='r'+str(f['osm_id'])
        points[key]=[round(p.GetY(),6),round(p.GetX(),6),group,name,spec or (service if service in specialist else ''),key]
        if secondary:
            points[key].append(secondary)
if campus_name and 'w885035784' in points:
    campus = points['w885035784']
    if campus[2]=='hospital' and not campus[3]:
        campus[2:4]=['family', campus_name]
        campus.append('hospital')
rows=list(points.values())
Path(sys.argv[2]).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')))
print(len(rows),Counter(r[2] for r in rows))
