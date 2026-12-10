"""Stage 14: satellite-derived fine particulate matter (PM2.5) for every mahalla, research use.

Source: Washington University in St. Louis, Atmospheric Composition Analysis Group (ACAG), satellite-derived surface
PM2.5, annual means on a 0.01-degree grid (CC BY 4.0), V6.GL.03 (CNN), the single newest version, from the AWS Open Data bucket satpmdata.
Boundaries: pdlpad/SOATO at the same revision as the rest of the project.
For each mahalla and year: mean of the grid cells whose centres fall inside the boundary; a mahalla too small to
contain a cell centre takes the cell under its representative point (flagged). Nothing is interpolated.
Outputs (research/air_quality/): mahalla_pm25.csv, report.json, bucket_listing.txt
"""
import io, json, re, sys, zipfile, hashlib, urllib.request, urllib.parse, xml.etree.ElementTree as ET, os, time
from pathlib import Path
import numpy as np, shapely
from shapely.geometry import shape
import netCDF4

OUT = Path('research/air_quality'); OUT.mkdir(parents=True, exist_ok=True)
TMP = Path('inputs'); TMP.mkdir(exist_ok=True)
BUCKET = 'https://satpmdata.s3.amazonaws.com'  # AWS Open Data registry entry 'SatPM2.5' (us-east-1)
REV = '57b7cf0b79360e37fc6e34567146b7955b1263f9'
BOX = (55.8, 37.0, 73.3, 45.7)  # lon0, lat0, lon1, lat1
FIRST = int(os.environ.get('FIRST_YEAR', '2015'))
PREFIX = os.environ.get('PM_PREFIX', 'V6GL03/CNNPM25/Annual/GL/')

def get(url, timeout=300):
    for k in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'OchiqMahalla air quality research'}), timeout=timeout)
        except Exception as e:
            print('retry', k, url, e, flush=True); time.sleep(5 * (k + 1))
    raise RuntimeError(url)

# 1. list the bucket
keys, token = [], None
while True:
    q = {'list-type': '2', 'max-keys': '1000'}
    if token: q['continuation-token'] = token
    root = ET.fromstring(get(BUCKET + '/?' + urllib.parse.urlencode(q)).read())
    ns = {'s': root.tag.split('}')[0].strip('{')}
    for c in root.findall('s:Contents', ns):
        keys.append((c.find('s:Key', ns).text, int(c.find('s:Size', ns).text)))
    t = root.find('s:NextContinuationToken', ns)
    if t is None or not t.text: break
    token = t.text
(OUT / 'bucket_listing.txt').write_text('\n'.join(f'{s}\t{k}' for k, s in keys))
print('bucket objects', len(keys), flush=True)
# annual, fine-resolution, global NetCDF files: a 12-month span YYYY01-YYYY12 and not the 0.1-degree product
annual = {}
for k, s in keys:
    # one consistent product only (V6.GL.03 CNN, global, 0.01 degree): mixing versions would invent trends
    if not k.startswith(PREFIX) or not k.endswith('.nc'): continue
    m = re.search(r'((?:19|20)\d\d)01[-_]((?:19|20)\d\d)12', k)
    if not m or m.group(1) != m.group(2): continue
    y = int(m.group(1))
    ver = 3 if re.search(r'GL\.?0?3', k) else 2
    if y >= FIRST and (y not in annual or (ver, s) > annual[y][2:]): annual[y] = (k, s, ver, s)
print('annual files', {y: annual[y] for y in sorted(annual)}, flush=True)
assert annual, 'no annual 0.01-degree files found; see bucket_listing.txt'

# 2. boundaries
z = zipfile.ZipFile(io.BytesIO(get(f'https://codeload.github.com/pdlpad/SOATO/zip/{REV}').read()))
ids, geom = [], []
for p in z.namelist():
    if '/data/polygons/' in p and p.endswith('.geojson'):
        for f in json.loads(z.read(p))['features']:
            g = shape(f['geometry'])
            if not g.is_valid: g = shapely.make_valid(g)
            ids.append(str(f['properties']['mahalla_id'])); geom.append(g)
print('mahallas', len(ids), flush=True)

# 3. per year
res, manifest, small = {i: {} for i in ids}, {}, set()
for y in sorted(annual):
    key, size = annual[y][:2]
    path = TMP / f'{y}.nc'
    sha = hashlib.sha256()
    with get(BUCKET + '/' + urllib.parse.quote(key), timeout=900) as r, path.open('wb') as fo:
        while True:
            b = r.read(1 << 22)
            if not b: break
            sha.update(b); fo.write(b)
    manifest[y] = dict(key=key, bytes=path.stat().st_size, sha256=sha.hexdigest())
    ds = netCDF4.Dataset(path)
    latn = next(n for n in ds.variables if n.lower() in ('lat', 'latitude'))
    lonn = next(n for n in ds.variables if n.lower() in ('lon', 'longitude'))
    var = next(n for n, v in ds.variables.items() if v.ndim == 2 and 'pm' in n.lower()) if any('pm' in n.lower() for n in ds.variables) else next(n for n, v in ds.variables.items() if v.ndim == 2)
    lat, lon = ds.variables[latn][:].astype('f8'), ds.variables[lonn][:].astype('f8')
    iy = np.where((lat >= BOX[1]) & (lat <= BOX[3]))[0]; ix = np.where((lon >= BOX[0]) & (lon <= BOX[2]))[0]
    v = ds.variables[var]
    dims = v.dimensions
    sub = v[iy.min():iy.max() + 1, ix.min():ix.max() + 1] if dims[0] == latn else v[ix.min():ix.max() + 1, iy.min():iy.max() + 1].T
    sub = np.ma.filled(sub.astype('f8'), np.nan)
    la, lo = lat[iy.min():iy.max() + 1], lon[ix.min():ix.max() + 1]
    manifest[y].update(variable=var, units=getattr(v, 'units', ''), grid=[float(la[1] - la[0]), float(lo[1] - lo[0])])
    ds.close(); path.unlink()
    LO, LA = np.meshgrid(lo, la)
    for i, g in zip(ids, geom):
        x0, y0, x1, y1 = g.bounds
        sel = (LA >= y0) & (LA <= y1) & (LO >= x0) & (LO <= x1)
        xs, ys, vs = LO[sel], LA[sel], sub[sel]
        inside = shapely.contains_xy(g, xs, ys) if xs.size else np.array([], bool)
        vals = vs[inside]; vals = vals[np.isfinite(vals)]
        if vals.size:
            res[i][y] = round(float(vals.mean()), 2)
        else:
            p = g.representative_point()
            a, b = np.abs(la - p.y).argmin(), np.abs(lo - p.x).argmin()
            if np.isfinite(sub[a, b]): res[i][y] = round(float(sub[a, b]), 2); small.add(i)
    print('year', y, 'done', sum(1 for i in ids if y in res[i]), flush=True)

years = sorted(annual)
with (OUT / 'mahalla_pm25.csv').open('w') as f:
    f.write('mahalla_id,' + ','.join(f'pm25_{y}' for y in years) + ',single_cell\n')
    for i in sorted(ids):
        f.write(i + ',' + ','.join('' if y not in res[i] else str(res[i][y]) for y in years) + ',' + ('1' if i in small else '0') + '\n')
last = [res[i][years[-1]] for i in ids if years[-1] in res[i]]
(OUT / 'report.json').write_text(json.dumps(dict(source='ACAG satellite-derived surface PM2.5 V6.GL.03 (Shen et al.), annual mean, 0.01 degree (CC BY 4.0)', prefix=PREFIX, bucket=BUCKET,
    boundary_revision=REV, years=years, files=manifest, mahallas=len(ids), single_cell=len(small),
    summary=dict(year=years[-1], median=float(np.median(last)), p10=float(np.percentile(last, 10)), p90=float(np.percentile(last, 90)), above_who_5=int(sum(1 for x in last if x > 5)))), indent=1))
print('done', json.loads((OUT / 'report.json').read_text())['summary'], flush=True)
