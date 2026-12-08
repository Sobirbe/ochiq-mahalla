"""Ranked review list of overlapping mahalla polygons (review.csv) and a per-district summary
(districts.csv), built from overlaps.json. Needs shapely; run from the repository root after the build."""
import json,glob,re,unicodedata,csv
from shapely.geometry import shape
from shapely.validation import make_valid
B=''  # run from the repository root after the site build
m=json.load(open(B+'web/passport/meta.json'));v=json.load(open(B+'web/atlas/values.json'))
keys=[i['key'] for i in m['indicators']]
gh=dict(zip(v['ids'],v['ind'][keys.index('ghsl_population_2025')]))
geo,dist={},{}
for p in glob.glob(B+'web/boundaries/*.json'):
    if p.endswith('extents.json'):continue
    d=p.split('/')[-1][:-5].replace('_','+')
    for f in json.load(open(p))['features']:
        g=shape(f['geometry']);g=g if g.is_valid else make_valid(g)
        geo[str(f['properties']['id'])]=(g,f['properties']['name'],f['properties'].get('area_km2'));dist[str(f['properties']['id'])]=d
def norm(s):
    s=unicodedata.normalize('NFKD',s or '').lower()
    s=re.sub(r"[ʻʼ‘’'`\.\-]",'',s);s=re.sub(r'\b(mfy|ofy|qfy|mahallasi|mahalla)\b','',s);s=re.sub(r'\(.*?\)','',s)
    return re.sub(r'\s+',' ',s).strip()
pairs=json.load(open('research/boundary_audit/overlaps.json'))
rows=[]
for share,a,b in pairs:
    ga,na,aa=geo[a];gb,nb,ab=geo[b]
    if ga.area<gb.area:a,b,ga,gb,na,nb,aa,ab=b,a,gb,ga,nb,na,ab,aa  # a = larger polygon
    inter=ga.intersection(gb).area
    da,db=dist[a],dist[b];ra,rb=m['districts'][da][1],m['districts'][db][1]
    same_name=norm(na)==norm(nb) and norm(na)!=''
    kind='Takroriy (bir xil nom)' if same_name and share>=0.9 else 'Ichma-ich (≥90%)' if share>=0.9 else 'Qisman (50–90%)' if share>=0.5 else 'Chekka (5–50%)'
    scope='Boshqa hudud' if ra!=rb else 'Boshqa tuman' if da!=db else 'Bir tuman'
    score=(3 if ra!=rb else 2 if da!=db else 0)+(3 if share>=0.9 else 2 if share>=0.5 else 0)+(2 if same_name else 0)
    pri='1 — yuqori' if score>=5 else '2 — o‘rta' if score>=3 else '3 — past'
    action={'Takroriy (bir xil nom)':'Bir xil nomli ikki poligon: bittasi eski/nusxa bo‘lishi mumkin — SOATO ro‘yxatidan haqiqiysini aniqlang.',
            'Ichma-ich (≥90%)':'Kichik poligon kattasining ichida: katta poligon eski (birlashtirilgan yoki OFY) chegara bo‘lishi mumkin.',
            'Qisman (50–90%)':'Katta ustma-ustlik: chegaralar chizig‘ini solishtiring.',
            'Chekka (5–50%)':'Chegara chizig‘i siljigan bo‘lishi mumkin.'}[kind]
    if ra!=rb: action+=' Hududlar har xil — qaysi hududga tegishliligini tekshiring.'
    elif da!=db: action+=' Tumanlar har xil — tuman tegishliligini tekshiring.'
    rows.append({'Ustuvorlik':pri,'Turi':kind,'Doira':scope,'Kichik poligonning ustma-ust ulushi, %':round(share*100),
      'Katta poligonning ustma-ust ulushi, %':round(100*inter/ga.area),
      'A (katta) ID':a,'A nomi':na,'A tumani':m['districts'][da][0],'A hududi':m['regions'][ra],'A maydoni, km²':round(aa or 0,2),'A aholisi (GHSL)':round(gh.get(a) or 0),
      'B (kichik) ID':b,'B nomi':nb,'B tumani':m['districts'][db][0],'B hududi':m['regions'][rb],'B maydoni, km²':round(ab or 0,2),'B aholisi (GHSL)':round(gh.get(b) or 0),
      'Tavsiya etilgan tekshiruv':action,'Qaror':'','Izoh':''})
rows.sort(key=lambda r:(r['Ustuvorlik'],-r['Kichik poligonning ustma-ust ulushi, %'],-(r['A aholisi (GHSL)']+r['B aholisi (GHSL)'])))
with open('research/boundary_audit/review.csv','w',newline='',encoding='utf-8-sig') as f:
    w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
from collections import Counter
print(len(rows),Counter(r['Ustuvorlik'] for r in rows),Counter(r['Turi'] for r in rows),Counter(r['Doira'] for r in rows))
# district summary
cnt=Counter(dist.values());inv=Counter()
for r in rows:
    for k in ('A tumani','B tumani'):pass
ids_inv=set(x for p in pairs for x in p[1:])
for i in ids_inv:inv[dist[i]]+=1
summ=[]
for d,n in cnt.items():
    summ.append({'Tuman':m['districts'][d][0],'Hudud':m['regions'][m['districts'][d][1]],'SOATO kodi':d,'Xaritadagi poligonlar':n,'Ustma-ust tushgan poligonlar':inv.get(d,0),'Ulushi, %':round(100*inv.get(d,0)/n,1)})
summ.sort(key=lambda r:(-r['Ustma-ust tushgan poligonlar'],r['Tuman']))
with open('research/boundary_audit/districts.csv','w',newline='',encoding='utf-8-sig') as f:
    w=csv.DictWriter(f,fieldnames=list(summ[0]));w.writeheader();w.writerows(summ)
print(summ[:6])
