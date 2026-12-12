import osmium as o,json,re,shapely as s
from collections import Counter
factory=o.geom.WKBFactory()
out={}
pattern=re.compile(r"poliklin|поликлин|oilaviy shifokor|оилавий шифокор|семейн\w+ врач|qishloq vrach|сельск\w+ врач|\b(?:oshp|qvp|свп|қвп|ошп|фап|фельдшер|klinika|шифохона|shifoxona|больница|аптека|dorixona|клиника|роддом|туғруқхона|kasalxona|tug.ruqxona)\b",re.I)
allowed={'clinic','doctors','hospital','pharmacy','dentist','nursing_home','health_post','healthcare','health_centre','ambulance_station'}
for x in o.FileProcessor('uz.pbf').with_locations('flex_mem').with_areas().with_filter(o.filter.KeyFilter('name','name:uz','name:ru','amenity','healthcare','emergency','building','shop')):
 if x.is_relation() or x.is_way():continue
 t=dict(x.tags);a=t.get('amenity','');hc=t.get('healthcare','')
 if not (hc or a in allowed or t.get('emergency')=='ambulance_station' or t.get('shop')=='pharmacy' or t.get('building') in ('hospital','clinic') or pattern.search(' '.join(t.get(k,'') for k in ['name','name:uz','name:ru']))):continue
 if x.is_node():id='n'+str(x.id);lat,lon=x.location.lat,x.location.lon
 else:
  id=('w' if x.from_way() else 'r')+str(x.orig_id())
  g=s.from_wkb(bytes.fromhex(factory.create_multipolygon(x)))
  p=g.representative_point();lat,lon=p.y,p.x
 out[id]=[round(lat,6),round(lon,6),str(x.timestamp)[:10],t]
json.dump(out,open('extract.json','w'),ensure_ascii=False)
print(len(out),Counter(v[3].get('healthcare') for v in out.values()).most_common(26))
