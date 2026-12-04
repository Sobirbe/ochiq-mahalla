"""Koson pilot. Run from project root with the population raster, school CSV and boundaries.\nExtract roads first with ogr2ogr -oo CONFIG_FILE=pilot/osm.ini -spat 65.34 38.81 66.19 39.54 /tmp/koson.gpkg upload/uzbekistan-260101.osm.pbf lines -where \"highway IS NOT NULL\"\n"""
import csv, glob, json, re
from osgeo import gdal, ogr
import numpy as np
from pyproj import Transformer
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

roads=set('primary secondary tertiary unclassified residential living_street service pedestrian track footway path steps cycleway primary_link secondary_link tertiary_link'.split())
project=Transformer.from_crs(4326,32641,always_xy=True)
geom=ogr.Open('web/boundaries/1710229.json')
layer=geom.GetLayer()
bounds=layer.GetExtent()
r=gdal.Open(glob.glob('uzb_pop_2025*.tif')[0])
g=r.GetGeoTransform()
x0=int((bounds[0]-g[0])/g[1]);y0=int((bounds[3]-g[3])/g[5])
width=int((bounds[1]-g[0])/g[1])-x0+2;height=int((bounds[2]-g[3])/g[5])-y0+2
pop=r.ReadAsArray(x0,y0,width,height)
mask=gdal.GetDriverByName('MEM').Create('',width,height,1,gdal.GDT_Int32)
mask.SetGeoTransform((g[0]+x0*g[1],g[1],0,g[3]+y0*g[5],0,g[5]));mask.SetProjection(r.GetProjection())
gdal.RasterizeLayer(mask,[1],layer,burn_values=[1],options=['MERGE_ALG=ADD'])
unique=mask.ReadAsArray()==1
mask.GetRasterBand(1).Fill(0);layer.ResetReading()
gdal.RasterizeLayer(mask,[1],layer,options=['ATTRIBUTE=id'])
ids=mask.ReadAsArray()
rr,cc=np.where(unique&(ids>0)&(pop>0)&np.isfinite(pop))
weights=pop[rr,cc].astype(float); labels=ids[rr,cc]
xy=np.column_stack(project.transform(g[0]+(cc+x0+.5)*g[1],g[3]+(rr+y0+.5)*g[5]))
names={int(f['id']):f['name'] for f in layer}
out=[]
for yr in (26,):
 db=ogr.Open('/tmp/koson.gpkg')
 coords={};edges=set()
 for f in db.GetLayerByName('lines'):
  if f['highway'] not in roads:continue
  tags=f['other_tags'] or ''
  if re.search('"foot"=>"(?:no|private)"',tags) or (re.search('"access"=>"(?:no|private)"',tags) and not re.search('"foot"=>"(?:yes|designated|permissive)"',tags)):continue
  points=f.GetGeometryRef().GetPoints();seq=[coords.setdefault(p[:2],len(coords)) for p in points]
  edges.update((min(a,b),max(a,b)) for a,b in zip(seq,seq[1:]) if a!=b)
 nodes=np.column_stack(project.transform(*np.array(list(coords)).T));tree=cKDTree(nodes)
 sites=[]
 with open('upload/uzbekistan_giga_schools.csv',encoding='utf-8-sig') as school_file:
  for row in csv.DictReader(school_file):
   x,y=float(row['longitude']),float(row['latitude'])
   if 65.34<=x<=66.19 and 38.81<=y<=39.54:sites.append((x,y))
 off,sn=tree.query(np.column_stack(project.transform(*np.array(sites).T)))
 sources={}
 for distance,node in zip(off,sn):
  if distance<=250:sources[node]=min(distance,sources.get(node,np.inf))
 a,b=np.array(list(edges)).T;length=np.linalg.norm(nodes[a]-nodes[b],axis=1);n=len(nodes)
 graph=coo_matrix((np.r_[length,length,np.maximum(1e-8,list(sources.values()))],(np.r_[a,b,np.full(len(sources),n)],np.r_[b,a,list(sources)])),shape=(n+1,n+1)).tocsr()
 distance=dijkstra(graph,indices=n);offset,node=tree.query(xy);route=distance[node]+offset;ok=(offset<=250)&np.isfinite(route)
 for key,name in [(0,'Koson tumani'),*sorted(names.items())]:
  take=labels==key if key else np.ones(len(labels),bool);den=weights[take].sum();valid=ok&take;reach=weights[valid].sum();near=weights[valid&(route<=1000)].sum()
  def pct(a,b):return round(100*a/b,3) if b else ''
  out.append(dict(year=2000+yr,mahalla_id=key or '',name=name,assigned=round(den,3),routed=round(reach,3),coverage_pct=pct(reach,den),within_1km_routed_pct=pct(near,reach),within_1km_assigned_lower_pct=pct(near,den),mean_m=round(np.average(route[valid],weights=weights[valid]),1) if reach else ''))
 print(yr,out[-len(names)-1],flush=True)
with open('/tmp/koson.csv','w') as f:
 w=csv.DictWriter(f,fieldnames=out[0]);w.writeheader();w.writerows(out)
