"""Run with the verified WorldPop raster path, or --unpack during Docker build."""
import hashlib
import io
import json
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

folder = Path('research/site_grid')
if sys.argv[1] == '--unpack':
    raw = b''.join(p.read_bytes() for p in sorted(folder.glob('*.part')))
    with ZipFile(io.BytesIO(raw)) as archive:
        archive.extractall('web/grid')
    sys.exit()

import numpy as np
from PIL import Image

path = Path(sys.argv[1])
source = json.loads(Path('research/health_accessibility/input_manifest.json').read_text())['population.tif']
assert hashlib.sha256(path.read_bytes()).hexdigest() == source['sha256']
Image.MAX_IMAGE_PIXELS = None
im = Image.open(path)
dx, dy, _ = im.tag_v2[33550]
west, north = im.tag_v2[33922][3:5]
buf = io.BytesIO()
tiles = []
total = 0
with ZipFile(buf, 'w') as z:
    def write(name, data):
        z.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED, compresslevel=9)
    for y in range(0,im.height,240):
        band = np.asarray(im.crop((0,y,im.width, y+240)))
        for x in range(0, im.width,240):
            a = np.maximum(band[:,x:x+240], 0)
            if not a.any():
                continue
            a = np.pad(a, ((0,0),(0,240-a.shape[1])))
            v = a.reshape(120,2,120,2).sum(axis=(1,3))
            assert v.max()<65504
            key = f'{x//240}_{y//240}'
            tiles.append(key)
            total += float(v.sum())
            write(key+'.bin', v.astype('<f2').tobytes())
    write('meta.json', json.dumps(dict(tiles=tiles,west=west,north=north,dx=2*dx,dy=2*dy,total=total)))
folder.mkdir(exist_ok=True)
for p in folder.glob('*.part'):
    p.unlink()
raw = buf.getvalue()
for n, start in enumerate(range(0,len(raw),480000)):
    (folder/f'{n:03}.part').write_bytes(raw[start:start+480000])
print(len(tiles),len(raw),total)
