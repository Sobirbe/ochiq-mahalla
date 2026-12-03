import csv
import hmac
import io
import json
import os
from pathlib import Path
from flask import Flask, Response, abort, request, send_file, send_from_directory
from openpyxl import Workbook
from PIL import Image, ImageDraw, ImageFont
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

app = Flask(__name__, static_folder=None)
data = json.loads(Path('observatory.geojson').read_text())
font = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
fields = ['id','region','name','population','employment','school_km','status']

@app.before_request
def authenticate():
    password = os.environ.get('OBS_PASSWORD','')
    if not password:
        abort(503)
    auth = request.authorization
    if not (auth and auth.type == 'basic' and auth.username == 'observatory' and hmac.compare_digest((auth.password or '').encode(),password.encode())):
        return Response(status=401, headers={'WWW-Authenticate':'Basic realm="Ochiq Mahalla", charset="UTF-8"'})

@app.after_request
def headers(response):
    response.headers.update({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'})
    return response

@app.get('/')
def home():
    return send_from_directory('web','index.html')

@app.get('/assets/<path:name>')
def assets(name):
    return send_from_directory('web',name)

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
