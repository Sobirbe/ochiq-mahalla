import re,osmium as o,shapely as s,json
known=json.load(open('extract.json'))
pat=re.compile(r'pol[iy][kc]l[iy]n|поликл|поли[кқ]ли|shif[oa](?:kor|xona|hona)|шифо(?:кор|хона)|[оo]ил[аa]вий|oilaviy|sh[aiá]pa[xh]ana|[cс]емейн.{0,12}врач|поликл|врачебн|tibb[iy]|тибби|меди[цс]|медпункт|медцентр|медсан|фельдшер|больниц|ambulat|амбулат|ҳамшира|qishloq vrach|do[ʻ‘’\x27]?xtir|salomatlik|саломатлик|емхана|емлеў|шифахана|емхана|емлеу|[қк]ишло[қк] врач|[қк]ишло[қк] оила|семейная пол|\b(?:[qk][vo]p|o[ .-]?sh[ .-]?p|фап|свп|овп|ошп|қвп|қоп|квп|оп|мфп|rmo|oshm)\b',re.I)
factory=o.geom.WKBFactory();out={}
for x in o.FileProcessor('uz.pbf').with_locations('flex_mem').with_areas().with_filter(o.filter.KeyFilter('name','name:uz','name:ru','name:kaa','official_name','alt_name')):
 if not (x.is_node() or x.is_area()):continue
 t=dict(x.tags)
 if any(k in t for k in ['public_transport','railway','highway','barrier','entrance','shop','abandoned:amenity','disused:amenity']) or t.get('amenity') in ['school','kindergarten','college','university','veterinary','parking','bus_station','place_of_worship']:continue
 n=' '.join(dict.fromkeys(t.get(k,'')for k in ['name','name:uz','name:ru','name:kaa','official_name','alt_name'])).strip()
 if not pat.search(n):continue
 if x.is_node():id='n'+str(x.id);lat,lon=x.location.lat,x.location.lon
 else:
  id=('w' if x.from_way() else 'r')+str(x.orig_id())
  g=s.from_wkb(bytes.fromhex(factory.create_multipolygon(x)))
  p=g.representative_point();lat,lon=p.y,p.x
 if id not in known:out[id]=[lat,lon,n,t.get('building',''),t.get('amenity',''),str(x.timestamp)[:10]]
json.dump(out,open('names.json','w'),ensure_ascii=False);print(len(out))
