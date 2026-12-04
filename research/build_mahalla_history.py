"""Build fixed-boundary WorldPop histories from 2015–2030 Uzbekistan count rasters."""
from pathlib import Path
from osgeo import gdal, ogr
import base64, json, numpy as np, math, gzip
gdal.UseExceptions()
gdal.SetCacheMax(240*1024**2)
rasters=[]
for y in range(2015,2031):
 paths=[*Path('upload').glob(f'uzb_pop_{y}_CN_100m_R2025A_v1*.tif'),*Path('.').glob(f'uzb_pop_{y}_CN_100m_R2025A_v1*.tif')]
 assert len(paths)==1
 rasters.append(gdal.Open(str(paths[0])))
r=rasters[0]; g=r.GetGeoTransform()
assert all((q.GetGeoTransform(),q.GetProjection(),q.RasterXSize,q.RasterYSize)==(g,r.GetProjection(),r.RasterXSize,r.RasterYSize) for q in rasters)
data={}
for path in sorted(Path('web/boundaries').glob('*.json')):
 ds=ogr.Open(str(path));layer=ds.GetLayer(); feats=list(layer)
 for f in feats:
  shape=f.GetGeometryRef(); a,b,c,d=shape.GetEnvelope()
  x=max(0,math.floor((a-g[0])/g[1]));y=max(0,math.floor((d-g[3])/g[5]))
  w=min(r.RasterXSize,math.ceil((b-g[0])/g[1]))-x;h=min(r.RasterYSize,math.ceil((c-g[3])/g[5]))-y
  key=f['id'];assert key not in data
  data[key]=[None]*len(rasters)
  if min(w,h)<=0:continue
  mask=gdal.GetDriverByName('MEM').Create('',w,h,1,gdal.GDT_Byte)
  mask.SetGeoTransform((g[0]+x*g[1],g[1],0,g[3]+y*g[5],0,g[5]));mask.SetProjection(r.GetProjection())
  layer.SetAttributeFilter('id = '+ "'" + key + "'")
  gdal.RasterizeLayer(mask,[1],layer,burn_values=[1])
  inside=mask.ReadAsArray().astype(bool)
  if not inside.any():continue
  for i,q in enumerate(rasters):
   v=q.ReadAsArray(x,y,w,h)[inside]
   v=v[(v>=0)&np.isfinite(v)]
   if v.size:data[key][i]=round(float(v.sum(dtype=np.float64)))
assert len(data)==9471
payload=json.dumps(data,separators=(',',':')).encode()
Path('web/mahalla-history.b64').write_bytes(base64.b64encode(gzip.compress(payload,mtime=0)))
print(len(data),sum(all(v is not None for v in seq) for seq in data.values()))
