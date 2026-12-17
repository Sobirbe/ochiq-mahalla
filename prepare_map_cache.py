"""Build immutable map snapshots and geographically partitioned detail files."""
import hashlib
import json
from pathlib import Path


def build(web):
    atlas = web / 'atlas'
    cache = atlas / 'cached'
    cache.mkdir(exist_ok=True)

    def publish(obj):
        raw = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()
        key = hashlib.sha256(raw).hexdigest()[:24]
        (cache / (key + '.json')).write_bytes(raw)
        return key

    def read(name):
        return json.loads((atlas / (name + '.json')).read_text())

    core, low, full = map(read, ('core', 'shapes_lo', 'shapes'))
    assert low['ids'] == full['ids'] == core['ids']
    assert low['q'] == full['q']
    groups = {}
    for i, (d, shape) in enumerate(zip(core['dist'], full['g'], strict=True)):
        groups.setdefault(d, []).append([i, shape])
    parts, locate = [], []
    for rows in groups.values():
        west, south, east, north = 180, 90, -180, -90
        for i, shape in rows:
            for polygon in shape:
                for ring in polygon:
                    x = y = 0
                    for j in range(0, len(ring), 2):
                        x += ring[j]
                        y += ring[j+1]
                        west, east = min(west, x/full['q']), max(east, x/full['q'])
                        south, north = min(south, y/full['q']), max(north, y/full['q'])
        assert west <= east and south <= north
        parts.append([west, south, east, north, publish(rows)])
        locate.append([round(west, 4), round(south, 4), round(east, 4), round(north, 4), parts[-1][4], [core['ids'][i] for i, _ in rows]])
    # Only the overview and its detail index change together. Keep optional layers separate.
    boot = publish([read('../passport/meta'), core, low, read('official_flags'), parts])
    pop = publish(read('l/wp'))
    tag = f'<link id="atlas-start" rel="preload" as="fetch" crossorigin href="/assets/atlas/cached/{boot}.json" data-wp="{pop}">'
    (atlas / 'atlas-start.tag').write_text(tag)  # added to atlas.html by `--tag` once the page files are copied (Dockerfile)
    insert_tag(web)
    # Find-by-location on the home page: district boxes, their shape file and mahalla IDs in row order (looked up in the browser).
    (atlas / 'locate.json').write_text(json.dumps({'q': full['q'], 'parts': locate}, separators=(',', ':')))
    print('Map cache:', len(parts), 'district files')


def insert_tag(web):
    page, tag = web / 'atlas.html', web / 'atlas' / 'atlas-start.tag'
    if not (page.is_file() and tag.is_file()):
        return
    html = page.read_text()
    if 'id="atlas-start"' not in html:
        page.write_text(html.replace('</title>', '</title>' + tag.read_text(), 1))


if __name__ == '__main__':
    import sys
    if '--tag' in sys.argv:
        insert_tag(Path('web'))
    else:
        build(Path('web'))
