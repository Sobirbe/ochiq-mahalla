import csv
from html import escape
import io
import json
import mimetypes
from pathlib import Path
from flask import Flask, abort, request, send_file, send_from_directory
from werkzeug.security import safe_join
from openpyxl import Workbook
from PIL import Image, ImageDraw, ImageFont
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

app = Flask(__name__, static_folder=None)
data = json.loads(Path('observatory.geojson').read_text())
font = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
fields = ['id','region','name','population','employment','school_km','status']

@app.after_request
def headers(response):
    response.headers.update({'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'strict-origin-when-cross-origin'})
    # Static files change only on deploy: let browsers keep them and revalidate by ETag (cheap 304s).
    # Pages and generated downloads stay uncached.
    if request.path.startswith('/assets/') and response.status_code in (200, 304):
        response.headers['Cache-Control'] = 'public, no-cache'
    else:
        response.headers['Cache-Control'] = 'private, no-store'
    return response

@app.get('/')
def home():
    if request.args.get('view') == '1':
        region = request.args.get('region', '')
        names = json.loads(Path('web/directory/regions.json').read_text())
        parts = ['Ochiq Mahalla']
        if region in map(str, range(len(names))):
            parts.insert(0, names[int(region)])
            groups = json.loads(Path(f'web/directory/{region}.json').read_text())
            district = groups.get(request.args.get('district'))
            if district:
                parts.insert(0, district[0])
                mahalla = dict(district[1]).get(request.args.get('mahalla'))
                if mahalla:
                    parts.insert(0, mahalla)
        pin = request.args.get('pin', '')
        if pin and len(parts) >= 3:
            if pin.startswith('school|'):
                from base64 import b64decode
                from gzip import decompress
                schools = json.loads(decompress(b64decode(Path('web/giga-profiles.b64').read_bytes())))
                fields = pin.split('|', 3)
                if len(fields) == 4:
                    name = next((row[2] for row in schools if row[2] == fields[3]
                                 and str(row[0]) == fields[2] and str(row[1]) == fields[1]), None)
                    if name:
                        parts.insert(0, name)
            else:
                health = json.loads(Path('web/national-health.json').read_text())
                row = next((item for item in health if item[2] == pin), None)
                if row:
                    lang_index = {'uz': 6, 'ru': 7, 'en': 8}.get(request.args.get('lang'), 6)
                    name = row[lang_index] or row[5]
                    if name:
                        parts.insert(0, name)
        title = escape(' · '.join(parts))
        html = Path('web/index.html').read_text()
        return html.replace('<title>Ochiq Mahalla</title>', f'<title>{title}</title><meta property="og:title" content="{title}">')
    return send_from_directory('web','index.html')

@app.get('/assets/<path:name>')
def assets(name):
    # The image build stores gzip copies of large text assets next to the originals.
    compressed = safe_join('web', name + '.gz')
    if request.accept_encodings['gzip'] and compressed and Path(compressed).is_file():
        response = send_from_directory('web', name + '.gz', mimetype=mimetypes.guess_type(name)[0] or 'application/octet-stream')
        response.headers['Content-Encoding'] = 'gzip'
        response.vary.add('Accept-Encoding')
        return response
    response = send_from_directory('web', name)
    response.vary.add('Accept-Encoding')
    return response

@app.get('/healthz')
def healthz():
    return {'status': 'ok', 'features': len(data['features'])}

@app.get('/data')
def dataset():
    return data

@app.get('/download/<fmt>')
def export(fmt):
    ids = set(request.args.getlist('id'))
    features = [f for f in data['features'] if f['properties']['id'] in ids]
    if not features:
        abort(400)
    rows = [[f['properties'][key] for key in fields] for f in features]
    out = io.BytesIO()
    if fmt == 'geojson':
        out.write(json.dumps(dict(type='FeatureCollection',features=features),ensure_ascii=False).encode())
    elif fmt == 'csv':
        s = io.StringIO()
        csv.writer(s).writerows([fields,*rows])
        out.write(s.getvalue().encode('utf-8-sig'))
    elif fmt == 'xlsx':
        book = Workbook()
        sheet = book.active
        sheet.title = 'DEMO'
        for row in [fields,*rows]:
            sheet.append(row)
        book.save(out)
    elif fmt in ('pdf','png'):
        lines = ['Ochiq Mahalla  /  DEMO','Synthetic indicators  |  Population · Employment (%) · School distance (km)','']
        lines += [f'{r[0]}   {r[1]} / {r[2]}     {r[3]:,}   ·   {r[4]}%   ·   {r[5]} km' for r in rows]
        if fmt == 'pdf':
            pdfmetrics.registerFont(TTFont('Observatory',font))
            pdf = Canvas(out)
            for i,line in enumerate(lines):
                if i and i%32 == 0:
                    pdf.showPage()
                pdf.setFont('Observatory',11)
                pdf.drawString(35,800-23*(i%32),line)
            pdf.save()
        else:
            img = Image.new('RGB',(1150,70+38*len(lines)),'#f5f8f4')
            draw = ImageDraw.Draw(img)
            face = ImageFont.truetype(font,22)
            for i,line in enumerate(lines):
                draw.text((32,24+i*38),line,font=face,fill='#133e39')
            img.save(out,'PNG')
    else:
        abort(404)
    out.seek(0)
    return send_file(out,as_attachment=True,download_name='ochiq-mahalla-demo.'+fmt,mimetype='application/octet-stream')

@app.get('/research/<identifier>')
def research_record(identifier):
    from zipfile import ZipFile
    with ZipFile('web/stage8.zip') as archive, archive.open('stage8_mahalla_context.csv') as binary:
        rows = csv.DictReader(io.TextIOWrapper(binary, encoding='utf-8-sig'))
        for row in rows:
            if row['mahalla_id'] == identifier:
                return row
    abort(404)

@app.get('/view-qr')
def view_qr():
    from reportlab.graphics.barcode import createBarcodeDrawing
    if request.args.get('view') != '1' or len(request.query_string) > 1400:
        abort(400)
    target = request.url_root + '?' + request.query_string.decode('ascii')
    qr = createBarcodeDrawing('QR', value=target, width=110, height=110)
    return app.response_class(qr.asString('svg'), mimetype='image/svg+xml')
