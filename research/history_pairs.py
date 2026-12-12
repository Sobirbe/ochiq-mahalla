"""Regenerate the paired observations from the Stage 12 source archives supplied as a directory."""
import csv
import hashlib
import io
import gzip
import json
import sys
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).parent
manifest = list(csv.DictReader((root/'stage12/source_manifest.csv').open()))
def load(member, key):
    entry = next(x for x in manifest if x['member'].endswith(member))
    with ZipFile(Path(sys.argv[1])/entry['archive']) as archive:
        data = archive.read(entry['member'])
    assert hashlib.sha256(data).hexdigest() == entry['member_sha256']
    rows = list(csv.DictReader(io.StringIO(data.decode('utf-8-sig'))))
    result = {r[key]:r for r in rows}
    assert len(result)==len(rows)==9471
    return result

vegetation = load('mahalla_change_integrated.csv','mid')
built = load('mahalla_settlement.csv','mahalla_id')
assert vegetation.keys()==built.keys()
pairs = {}
for i,r in vegetation.items():
    pairs[i] = [round(100*float(r[k]),6) for k in ('base_green_mean','recent_green_mean')]
    pairs[i] += [round(float(built[i][k]),4) if built[i][k] else None for k in ('GHS_BUILT_S_E2020','GHS_BUILT_S_E2025')]
(root/'history_pairs.json.gz').write_bytes(gzip.compress(json.dumps(pairs,separators=(',',':')).encode(),mtime=0))
