"""Release checks executed in the same image that serves the application."""
import io
import json
from zipfile import ZipFile
from PIL import Image
from app import app
from openpyxl import load_workbook

client = app.test_client()
for path in ['/','/assets/maplibre.css','/assets/maplibre.js','/assets/ui.js','/assets/style.css']:
    assert client.get(path).status_code == 200
features = client.get('/data').json['features']
assert len(features) == len({f['properties']['id'] for f in features}) == 18
for f in features:
    assert f['properties']['status'] == 'demo'
    assert f['geometry']['coordinates'][0][0] == f['geometry']['coordinates'][0][-1]
for fmt in ['csv','pdf','geojson','xlsx','png']:
    result = client.get('/download/'+fmt+'?id=DEMO-001')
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
assert client.get('/download/csv').status_code == 400
print('Public routes, demo geometry, assets and five export formats passed.')
