"""Run from the inventory folder. Only flagged pairs, never an automatic merger."""
from pathlib import Path
import gzip, json, re, math, collections, unicodedata

def dist(a,b):
    x,y=map(math.radians,a)
    u,v=map(math.radians,b)
    return 12742000*math.asin(math.sqrt(math.sin((y-v)/2)**2+math.cos(y)*math.cos(v)*math.sin((x-u)/2)**2))

def normal(n):
    return re.sub(r'[^\w]+','',unicodedata.normalize('NFKC',n).casefold())

def load(name):
    file=Path(name+'.geojson.gz')
    return json.loads(gzip.decompress(file.read_bytes()))['features']

def run():
    items=load('OSM_health')
    pairs=[]
    groups=collections.defaultdict(list)
    for f in items:
        p=f['properties']
        x,y=f['geometry']['coordinates']
        a,b=math.floor(x*100),math.floor(y*100)
        for i in range(a-1,a+2):
            for j in range(b-1,b+2):
                for z in groups[i,j]:
                    q=z['properties']
                    m=dist((x,y),z['geometry']['coordinates'])
                    same=bool(normal(p['name'])) and normal(p['name'])==normal(q['name'])
                    if m>25 and not (m<=500 and same):continue
                    reason='different_categories' if p['category']!=q['category'] else 'same_name' if same else 'proximity_only'
                    pairs.append(dict(a=q['id'],b=p['id'],metres=round(m,1),flag=reason))
        groups[a,b].append(f)
    assert len(set((v['a'],v['b'])for v in pairs))==len(pairs)
    Path('review_pairs.json').write_text(json.dumps(sorted(pairs,key=lambda v:v['metres']),indent=1))
    print(len(pairs),collections.Counter(v['flag'] for v in pairs),len({p[k] for p in pairs for k in ['a','b']}))

if __name__=='__main__':run()
