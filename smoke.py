"""Release checks executed in the same image that serves the application."""
import io
import json
import os
from zipfile import ZipFile
from PIL import Image
from app import app
from openpyxl import load_workbook
from secrets import token_urlsafe

client = app.test_client()
os.environ.pop('OBS_PASSWORD',None)
assert client.get('/').status_code == 503
password = token_urlsafe()
os.environ['OBS_PASSWORD'] = password
auth = ('observatory',password)
for path in ['/','/data','/assets/ui.js','/download/csv?id=DEMO-001']:
    assert client.get(path).status_code == 401
    assert client.get(path,auth=('observatory','incorrect')).status_code == 401
for path in ['/','/assets/maplibre.css','/assets/maplibre.js','/assets/ui.js','/assets/style.css']:
    assert client.get(path,auth=auth).status_code == 200
features = client.get('/data',auth=auth).json['features']
assert len(features) == len({f['properties']['id'] for f in features}) == 18
for f in features:
    assert f['properties']['status'] == 'demo'
    assert f['geometry']['coordinates'][0][0] == f['geometry']['coordinates'][0][-1]
for fmt in ['csv','pdf','geojson','xlsx','png']:
    result = client.get('/download/'+fmt+'?id=DEMO-001',auth=auth)
    assert result.status_code == 200 and 'attachment' in result.headers['Content-Disposition']
    raw = result.data
    if fmt == 'csv':
        assert len(raw.decode('utf-8-sig').splitlines()) == 2
    elif fmt == 'xlsx':
        assert load_workbook(io.BytesIO(raw)).active['A2'].value == 'DEMO-001'
    elif fmt == 'pdf':
        assert raw.startswith(b'%PDF-') and b'%%EOF' in raw
    elif fmt == 'png':
        Image.open(io.BytesIO(raw)).verify()
    else:
        assert json.loads(raw)['features'] == features[:1]
assert client.get('/download/csv',auth=auth).status_code == 400
print('Protected routes, demo geometry, assets and five export formats passed.')
