import json,glob,collections,shapely as s,csv,gzip,re,math,os
allowed={'clinic','doctors','hospital','pharmacy','dentist','nursing_home','health_post','healthcare','health_centre','ambulance_station'}
from pathlib import Path
root=Path('../..')
def read(p):return json.loads(Path(p).read_bytes())
def write(n,v):Path('pack/'+n).write_text(json.dumps(v,ensure_ascii=False,allow_nan=False,separators=(',',':')))
names={i:(n,d) for i,n,d in read(root/'web/atlas/names.json')}
meta=read(root/'web/passport/meta.json')
ov=read(root/'web/atlas/overlaps.json')
polys={}
for f in sorted((root/'web/boundaries').glob('[0-9]*.json')):
 for x in read(f)['features']:
  g=s.geometry.shape(x['geometry']);polys[str(x['properties']['id'])]=g if g.is_valid else s.make_valid(g)
assert set(polys)==set(names)
ids=list(polys);tree=s.STRtree(list(polys.values()))
old={i[5]:i[2] for i in read(root/'web/health-points.json')}
def point(y,x,p):
 if not (37<=y<=46 and 55<=x<=74):return {'type':'Feature','geometry':None,'properties':dict(p,placement='no_usable_coordinate')}
 matches=sorted(ids[k] for k in tree.query(s.Point(x,y),predicate='intersects'))
 p.update(placement='multiple' if len(matches)>1 else 'outside' if not matches else 'flagged_boundary' if matches[0] in ov else 'single',polygon_ids=matches)
 if len(matches)==1:
  i=matches[0];n,d=names[i];dn,r,_=meta['districts'][d]
  p.update(mahalla_id=i,mahalla=n,district_code=d,district=dn,region=meta['regions'][r])
 return {'type':'Feature','geometry':{'type':'Point','coordinates':[x,y]},'properties':p}
def store(n,l):
 print(n,len(l),collections.Counter(f['properties']['placement'] for f in l))
 write(n+'.geojson',{'type':'FeatureCollection','features':l})
family=re.compile(r'oilaviy|оилавий|семейн|qishloq vrach|сельск\w* врач|\b(oshp|qvp|свп|қвп|ошп|фап)\b',re.I)
osm=[];extra=[];excluded=[]
for i,(y,x,date,t) in sorted(read('extract.json').items()):
 a=t.get('amenity','');k=t.get('healthcare','');n=t.get('name') or t.get('name:uz') or t.get('name:ru','')
 tag={a,k}
 if (not (a in allowed or k) and (t.get('public_transport') or t.get('highway') or t.get('railway') or t.get('barrier') or t.get('entrance') or a in {'restaurant','university','bicycle_parking','school'})) or 'veterinary' in a or re.search(r'ветерин|veterinar|ветаптека',n,re.I) or k=='no' or any(t.get(z)=='yes' for z in ('disused','abandoned','demolished','construction')):excluded.append(i);continue
 if 'pharmacy' in tag or t.get('shop')=='pharmacy':cat='pharmacy'
 elif t.get('emergency')=='ambulance_station' or 'ambulance_station' in tag:cat='ambulance'
 elif 'hospital' in tag:cat='hospital'
 elif 'dentist' in tag:cat='dentistry'
 elif tag & {'clinic','doctor','doctors','centre','polyclinic','health_centre','health_post'}:cat='outpatient'
 elif k or a=='nursing_home':cat=k or a
 else:cat='review_only'
 address=t.get('addr:full') or ' '.join(t[z] for z in ('addr:city','addr:street','addr:housenumber') if t.get(z))
 code={'n':'node','w':'way','r':'relation'}[i[0]]
 row=point(y,x,dict(id=i,name=n,category=cat,family_name_hint=bool(family.search(n)),speciality=t.get('healthcare:speciality',''),address=address,street=t.get('addr:street',''),ownership=t.get('operator:type',''),amenity=a,healthcare=k,building=t.get('building',''),source_edit=date,previous_layer=old.get(i),url='https://www.openstreetmap.org/'+code+'/'+i[1:]))
 (extra if cat=='review_only' else osm).append(row)
def xy(f):
 x,y=f['geometry']['coordinates'];return s.Point(x*85000,y*111000)
lookup=s.STRtree([xy(f) for f in osm])
def near(row,limit):
 if not row['geometry']:return []
 p=xy(row)
 return sorted((round(p.distance(lookup.geometries[k])),osm[k]['properties']['id']) for k in lookup.query(p,predicate='dwithin',distance=limit))
for z in osm:
 p=z['properties'];p['nearby_25m']=[i for _,i in near(z,25) if i!=p['id']]
store('OSM_health',osm);store('OSM_review_only',extra)
detail={r['official_id']:r for r in csv.DictReader(gzip.open(root/'research/openbudget/published/projects.csv.gz','rt'))}
leads=[]
for f in sorted((root/'web/atlas/budget').glob('[0-9]*.json')):
 b=read(f)
 for mid,v in [*b['projects'].items(),(None,b['unassigned'])]:
  for p in v:
   if p['cat']!='health':continue
   d=detail.get(p['id'],{})
   r=point(float(d.get('latitude') or 0),float(d.get('longitude') or 0),dict(id=p['id'],project_mahalla=mid,project_district=b['code'],organization=d.get('organization',''),address=d.get('address',''),year=p['y'],url=p['url']))
   r['properties']['nearby_osm_100m']=near(r,100);leads.append(r)
store('OpenBudget_project_leads',leads)
by=collections.defaultdict(list)
for r in osm:
 p=r['properties']
 if 'mahalla_id' in p:by[p['mahalla_id']].append(p['id'])
write('mahalla_index.json',[dict(id=i,name=n,district=d,overlap=i in ov,osm_ids=by[i])for i,(n,d) in names.items()])
print('categories',collections.Counter(x['properties']['category']for x in osm),'excluded',len(excluded))
print('mahallas',sum(bool(x) for x in by.values()),'regions',len(set(x['properties'].get('region') for x in osm)-{None}),'districts',len(set(x['properties'].get('district_code')for x in osm)-{None}))
print('new',collections.Counter(x['properties']['category'] for x in osm if not x['properties']['previous_layer']))
print('names',sum(bool(x['properties']['name']) for x in osm),'address',sum(bool(x['properties']['address'])for x in osm),'near',sum(bool(x['properties']['nearby_25m'])for x in osm))
print('org',sum(bool(x['properties']['organization']) for x in leads))
