"""Foreign trade by territory: one shared refresh command for scheduled, manual and local runs.

Sources (National Statistics Committee, SIAT, annual, million current US dollars):
  2360  Export volume by region  https://siat.stat.uz/data/2360/
  2361  Import volume by region  https://siat.stat.uz/data/2361/

Usage
  python3 research/trade_refresh.py                      # check the live sources, publish if valid and changed
  python3 research/trade_refresh.py --source DIR          # same, from local copies sdmx_data_<id>.json (tests)
  python3 research/trade_refresh.py --dry-run             # check and report, write nothing
  python3 research/trade_refresh.py --restore RELEASE_ID  # point the site back to an earlier release
  python3 research/trade_refresh.py --store DIR           # another store (tests); default research/siat/trade

Store layout (research/siat/trade/)
  releases/<id>/sdmx_data_2360.json, sdmx_data_2361.json   original files as downloaded
  releases/<id>/release.json                                metadata, checksums, changes against the previous release
  releases/<id>/observations.csv                            normalized: indicator,code,year,value (published text)
  current.json        the published release (replaced atomically with os.replace)
  status.json         last attempted / successful check, outcome, latest years, warnings, recent checks
  crosswalk.csv       SIAT code -> site territory key (reviewed; see prepare_trade.py)

Observation frequency is annual. The quarterly schedule only checks the source: a check never creates
quarterly values and an unchanged source only advances "last successful check".

Exit codes: 0 published or unchanged, 1 refresh failed (nothing changed except status.json),
            20 held for review (candidate rejected by validation; nothing published).
"""
import argparse
import csv
import hashlib
import io
import json
import os
import re
import sys
import time
import urllib.request
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path

IDS = {'exp': '2360', 'imp': '2361'}
EXPECT = {  # what each table must say about itself
    'exp': dict(name=r'eksport|export', unit=r'^mln\.?\s*AQSH dollari$|million usd', period=r'annual|yillik'),
    'imp': dict(name=r'import', unit=r'^mln\.?\s*AQSH dollari$|million usd', period=r'annual|yillik'),
}
HOSTS = ('api.siat.stat.uz', 'siat.stat.uz')
MISSING = {'', '-', '–', '—', '…', '...', 'x', 'X', 'n/a', 'NA', 'null', 'None'}
LABELS = ['Klassifikator', 'Klassifikator_ru', 'Klassifikator_en', 'Klassifikator_uzc']


def now():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def http(url, tries=3, timeout=30):
    errs = []
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'OchiqMahalla-trade/1.0 (+https://github.com/Sobirbe/ochiq-mahalla)', 'Cache-Control': 'no-cache'})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read(20_000_001)
                if not raw or len(raw) > 20_000_000:
                    raise ValueError('empty or oversized response')
                return raw, dict(r.headers)
        except Exception as exc:  # bounded retries with backoff
            errs.append(f'{type(exc).__name__}: {exc}')
            time.sleep(3 * (k + 1))
    raise RuntimeError(f'{url}: ' + ' | '.join(errs))


def fetch(ind, source):
    """Return (raw bytes, headers, url) of sdmx_data_<id>.json. Raises on a failed request."""
    i = IDS[ind]
    if source != 'live':
        p = Path(source) / f'sdmx_data_{i}.json'
        if not p.exists():
            raise RuntimeError(f'{p}: not found')
        return p.read_bytes(), {}, f'file:{p}'
    errs = []
    for host in HOSTS:
        url = f'https://{host}/media/uploads/sdmx/sdmx_data_{i}.json'
        try:
            raw, hd = http(url)
            return raw, hd, url
        except Exception as exc:
            errs.append(str(exc))
    raise RuntimeError(' || '.join(errs))


def meta_value(meta, name_en):
    for m in meta:
        if (m.get('name_en') or '').strip().lower() == name_en.lower():
            return {k[6:]: (m.get(k) or '').strip() for k in m if k.startswith('value_')}
    return {}


def num_text(v):
    """Normalize a published value to canonical decimal text; None when missing. Keeps published precision."""
    if v is None:
        return None
    s = str(v).strip().replace(' ', '').replace(' ', '')
    if s in MISSING:
        return None
    if re.fullmatch(r'-?\d+,\d+', s):
        s = s.replace(',', '.')
    try:
        d = Decimal(s)
    except InvalidOperation:
        raise ValueError(f'unreadable value {v!r}')
    if not d.is_finite():
        raise ValueError(f'non-finite value {v!r}')
    return s if re.fullmatch(r'-?\d+(\.\d+)?', s) else format(d, 'f')


def parse(ind, raw):
    """Validate one table and return dict(meta, years, rows{code: labels}, obs{(code, year): text|None})."""
    doc = json.loads(raw.decode('utf-8-sig'), parse_float=str, parse_int=str)
    if not isinstance(doc, list) or not doc or 'data' not in doc[0] or 'metadata' not in doc[0]:
        raise ValueError('not a SIAT table (no metadata/data)')
    meta, data = doc[0]['metadata'], doc[0]['data']
    name = meta_value(meta, 'Indicator name')
    unit = meta_value(meta, 'Unit of measurement')
    period = meta_value(meta, 'Periodicity')
    exp = EXPECT[ind]
    problems = []
    if not re.search(exp['name'], (name.get('en', '') + ' ' + name.get('uz', '')), re.I):
        problems.append(f"indicator name is {name.get('en')!r}")
    if not (re.search(exp['unit'], unit.get('uz', ''), re.I) or re.search(exp['unit'], unit.get('en', ''), re.I)):
        problems.append(f"unit is {unit.get('en') or unit.get('uz')!r}")
    if not re.search(exp['period'], (period.get('en', '') + ' ' + period.get('uz', '')), re.I):
        problems.append(f"periodicity is {period.get('en')!r}")
    if problems:
        raise ValueError('unexpected table: ' + '; '.join(problems))
    years = sorted({k for r in data for k in r if re.fullmatch(r'(19|20)\d\d', k)})
    if not years:
        raise ValueError('no annual year columns')
    rows, obs = {}, {}
    for r in data:
        code = str(r.get('Code', '')).strip()
        if not re.fullmatch(r'\d{4}|\d{7}', code):
            raise ValueError(f'invalid territory code {code!r}')
        if code in rows:
            raise ValueError(f'duplicate territory {code}')
        rows[code] = [str(r.get(k, '')).strip() for k in LABELS]
        for y in years:
            obs[(code, y)] = num_text(r.get(y))
    if '1700' not in rows:
        raise ValueError('no national row')
    return dict(meta=dict(name=name, unit=unit, periodicity=period,
                          updated=meta_value(meta, 'Last modified date').get('en', ''),
                          note=meta_value(meta, 'Note'),
                          code=meta_value(meta, 'Indicator identification number (code)').get('en', '')),
                years=years, rows=rows, obs=obs)


def normalized(tables):
    lines = []
    for ind in ('exp', 'imp'):
        for (code, y), v in sorted(tables[ind]['obs'].items()):
            lines.append(f'{ind},{code},{y},{"" if v is None else v}')
    return lines


def load_release(store, rid):
    d = store / 'releases' / rid
    obs = {}
    with open(d / 'observations.csv') as f:
        for r in csv.DictReader(f):
            obs[(r['indicator'], r['code'], r['year'])] = r['value'] or None
    return json.loads((d / 'release.json').read_text()), obs


def compare(old, new):
    """Changes between two observation dicts {(ind, code, year): text|None}; numeric comparison ignores formatting."""
    D = lambda v: None if v is None else Decimal(v)
    ch = dict(new_years=[], late=[], revised=[], removed=[], new_territories=[], removed_territories=[])
    oy = {(k[0], k[2]) for k in old}
    ny = {(k[0], k[2]) for k in new}
    ch['new_years'] = sorted(f'{i}:{y}' for i, y in ny - oy)
    oc = {(k[0], k[1]) for k in old}
    nc = {(k[0], k[1]) for k in new}
    ch['new_territories'] = sorted(f'{i}:{c}' for i, c in nc - oc)
    ch['removed_territories'] = sorted(f'{i}:{c}' for i, c in oc - nc)
    for k, v in new.items():
        if k in old:
            a, b = D(old[k]), D(v)
            if a is None and b is not None:
                ch['late'].append([*k, v])
            elif a is not None and b is None:
                ch['removed'].append([*k, old[k]])
            elif a != b:
                ch['revised'].append([*k, old[k], v])
    for k, v in old.items():
        if k not in new and v is not None and (k[0], k[1]) in nc and (k[0], k[2]) in ny:
            ch['removed'].append([*k, v])
    return ch


def validate(tables, cur_meta, cur_obs, ch):
    """Blocking problems (hold for review) and warnings (publish, but report)."""
    block, warn = [], []
    for ind in ('exp', 'imp'):
        t = tables[ind]
        regions = [c for c in t['rows'] if len(c) == 4 and c != '1700']
        if len(regions) != 14:
            block.append(f'{IDS[ind]}: {len(regions)} regions instead of 14')
        n7 = sum(1 for c in t['rows'] if len(c) == 7)
        if n7 < 190:
            block.append(f'{IDS[ind]}: only {n7} district/city rows')
        ys = [int(y) for y in t['years']]
        if ys != list(range(ys[0], ys[-1] + 1)):
            block.append(f'{IDS[ind]}: year columns are not consecutive')
        if cur_meta:
            u0 = cur_meta['sources'][ind]['unit'].get('en')
            if u0 and u0 != t['meta']['unit'].get('en'):
                block.append(f"{IDS[ind]}: unit changed from {u0!r} to {t['meta']['unit'].get('en')!r}")
    if ch['removed'] or ch['removed_territories']:
        block.append(f"{len(ch['removed'])} previously published observations and {len(ch['removed_territories'])} territories are no longer in the source")
    if cur_obs:
        populated = sum(1 for v in cur_obs.values() if v is not None)
        big = [r for r in ch['revised'] if Decimal(r[3]) and abs(Decimal(r[4]) - Decimal(r[3])) / abs(Decimal(r[3])) > Decimal('0.5')]
        if populated and len(ch['revised']) > 0.25 * populated:
            block.append(f"{len(ch['revised'])} of {populated} observations revised (more than a quarter)")
        elif len(big) > 20:
            block.append(f'{len(big)} observations revised by more than 50%')
        if ch['revised']:
            warn.append(f"{len(ch['revised'])} historical observations revised")
    for ind, other in (('exp', 'imp'), ('imp', 'exp')):
        extra = sorted(set(tables[ind]['years']) - set(tables[other]['years']))
        if extra:
            warn.append(f"{IDS[ind]} has {', '.join(extra)}; {IDS[other]} not yet published for that year")
    return block, warn


def coverage(tables, store):
    """Coverage by year and level against crosswalk.csv (site territories)."""
    cw = list(csv.DictReader(open(store / 'crosswalk.csv'))) if (store / 'crosswalk.csv').exists() else []
    units = sorted({r['site_key'] for r in cw if r['site_key'] and r['admin_type'] in ('city', 'district')})
    by_code = {r['siat_code']: r for r in cw}
    years = sorted(set(tables['exp']['years']) | set(tables['imp']['years']))
    out = []
    for y in years:
        matched = [u for u in units if all(
            tables[i]['obs'].get((c, y)) is not None for c in u.split('+') for i in ('exp', 'imp'))]
        one = [u for u in units if u not in matched and any(
            tables[i]['obs'].get((c, y)) is not None for c in u.split('+') for i in ('exp', 'imp'))]
        unmatched = sorted(c for c in tables['exp']['rows'] if len(c) == 7 and (c not in by_code or not by_code[c]['site_key']))
        ambiguous = sorted(c for c, r in by_code.items() if r.get('status') == 'ambiguous')
        out.append(dict(year=y, level='district_city', eligible_units=len(units), matched_both=len(matched),
                        missing_one_indicator=len(one), unmatched_source_records=len(unmatched), ambiguous=len(ambiguous)))
        reg = [c for c in tables['exp']['rows'] if len(c) == 4 and c != '1700']
        out.append(dict(year=y, level='region', eligible_units=len(reg),
                        matched_both=sum(1 for c in reg if all(tables[i]['obs'].get((c, y)) is not None for i in ('exp', 'imp'))),
                        missing_one_indicator=sum(1 for c in reg if sum(tables[i]['obs'].get((c, y)) is not None for i in ('exp', 'imp')) == 1),
                        unmatched_source_records=0, ambiguous=0))
    return out


def write_json(path, obj):
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    os.replace(tmp, path)  # atomic on the same filesystem


def run(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--source', default='live')
    ap.add_argument('--store', default='research/siat/trade')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--restore')
    a = ap.parse_args(argv)
    store = Path(a.store)
    (store / 'releases').mkdir(parents=True, exist_ok=True)
    status_p, cur_p = store / 'status.json', store / 'current.json'
    status = json.loads(status_p.read_text()) if status_p.exists() else {}
    cur = json.loads(cur_p.read_text()) if cur_p.exists() else None
    t0 = now()

    def finish(outcome, code, report, extra=None):
        status.update(last_attempt=t0, outcome=outcome, **(extra or {}))
        if code == 0:
            status['last_success'] = t0
        hist = status.setdefault('checks', [])
        hist.append(dict(at=t0, outcome=outcome, release=status.get('release'), note=report[-1] if report else ''))
        del hist[:-40]
        if not a.dry_run:
            write_json(status_p, status)
        print('\n'.join(['# Foreign trade source check', '', f'- checked: {t0}', f'- outcome: **{outcome}**', *report]))
        return code

    if a.restore:
        if not (store / 'releases' / a.restore / 'release.json').exists():
            return finish('restore failed', 1, [f'- release {a.restore} not found'])
        rel = json.loads((store / 'releases' / a.restore / 'release.json').read_text())
        if not a.dry_run:
            write_json(cur_p, dict(release=a.restore, published=t0, restored_from=cur and cur['release']))
        status.update(release=a.restore, latest=rel['latest'])
        return finish('restored', 0, [f"- published release set back to {a.restore} (was {cur and cur['release']})"])

    # 1. fetch both tables; a failed request is a failed refresh, never a "partial year"
    tables, raws, report = {}, {}, []
    for ind in ('exp', 'imp'):
        try:
            raw, hd, url = fetch(ind, a.source)
        except Exception as exc:
            return finish('failed', 1, [f'- {IDS[ind]} request failed: {exc}', '- the published release is unchanged'])
        try:
            tables[ind] = parse(ind, raw)
        except Exception as exc:
            return finish('failed', 1, [f'- {IDS[ind]} response is not the expected table: {exc}', '- the published release is unchanged'])
        raws[ind] = (raw, hd, url)

    # 2-3. normalize and compare with the published release
    lines = normalized(tables)
    digest = hashlib.sha256('\n'.join(lines).encode()).hexdigest()
    new_obs = {tuple(l.split(',')[:3]): (l.split(',')[3] or None) for l in lines}
    cur_meta, cur_obs = (load_release(store, cur['release']) if cur else (None, {}))
    latest = {ind: max((y for (c, y), v in tables[ind]['obs'].items() if v is not None), default=None) for ind in ('exp', 'imp')}
    common = max((y for y in set(tables['exp']['years']) & set(tables['imp']['years'])
                  if tables['exp']['obs'].get(('1700', y)) is not None and tables['imp']['obs'].get(('1700', y)) is not None), default=None)
    latest['common'] = common
    src_updated = max(tables[i]['meta']['updated'] for i in ('exp', 'imp'))
    if cur_meta and cur_meta['normalized_sha256'] == digest:
        return finish('unchanged', 0, ['- source identical to the published release ' + cur['release'], '- latest reporting year unchanged: ' + str(cur_meta['latest'])],
                      dict(release=cur['release'], latest=cur_meta['latest'], warnings=status.get('warnings', [])))
    ch = compare(cur_obs, new_obs) if cur_meta else dict(new_years=[], late=[], revised=[], removed=[], new_territories=[], removed_territories=[])

    # 4. validate the candidate
    block, warn = validate(tables, cur_meta, cur_obs, ch)
    if cur_meta and src_updated and cur_meta.get('source_updated') and src_updated < cur_meta['source_updated']:
        block.append(f"source dated {src_updated} is older than the published release ({cur_meta['source_updated']})")
    report += [f"- {IDS[i]}: years {tables[i]['years'][0]}–{tables[i]['years'][-1]}, {len(tables[i]['rows'])} territories, latest observation {latest[i]}, source updated {tables[i]['meta']['updated']}" for i in ('exp', 'imp')]
    report += [f"- changes: {len(ch['new_years'])} new year columns, {len(ch['late'])} late observations, {len(ch['revised'])} revisions, {len(ch['new_territories'])} new territories, {len(ch['removed'])} removed observations"]
    report += [f'- warning: {w}' for w in warn]
    if block:
        report += [f'- HOLD: {b}' for b in block] + ['- nothing published; the last good release stays on the site']
        return finish('held for review', 20, report, dict(warnings=warn + block))

    # 5-6. publish: write the release directory first, then switch current.json atomically
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    rid = f'{stamp}-{digest[:10]}'
    meta = dict(release=rid, retrieved=t0, normalized_sha256=digest, source_updated=src_updated, latest=latest,
                previous=cur and cur['release'], changes=ch, warnings=warn, coverage=coverage(tables, store),
                sources={ind: dict(siat_id=IDS[ind], url=raws[ind][2], page=f'https://siat.stat.uz/data/{IDS[ind]}/',
                                   raw_sha256=hashlib.sha256(raws[ind][0]).hexdigest(), last_modified=raws[ind][1].get('Last-Modified'),
                                   etag=raws[ind][1].get('ETag'), years=tables[ind]['years'], **tables[ind]['meta']) for ind in ('exp', 'imp')},
                labels={c: tables['exp']['rows'].get(c) or tables['imp']['rows'].get(c) for c in sorted(set(tables['exp']['rows']) | set(tables['imp']['rows']))})
    if a.dry_run:
        return finish('would publish', 0, report + [f'- dry run: release {rid} not written'], dict(latest=latest))
    d = store / 'releases' / rid
    d.mkdir(parents=True, exist_ok=False)
    for ind in ('exp', 'imp'):
        (d / f'sdmx_data_{IDS[ind]}.json').write_bytes(raws[ind][0])
    with open(d / 'observations.csv', 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(['indicator', 'code', 'year', 'value'])
        for l in lines:
            w.writerow(l.split(','))
    write_json(d / 'release.json', meta)
    cov = ['# Foreign trade: coverage by year and level', '', f'Release {rid}. Eligible units: site polygons (district/city) and the 14 regions.', '',
           '| Year | Level | Eligible units | Both indicators | Only one indicator | Unmatched source records | Ambiguous |', '|---|---|---|---|---|---|---|']
    cov += [f"| {c['year']} | {c['level']} | {c['eligible_units']} | {c['matched_both']} ({100 * c['matched_both'] / max(1, c['eligible_units']):.0f}% of {c['eligible_units']}) | {c['missing_one_indicator']} | {c['unmatched_source_records']} | {c['ambiguous']} |" for c in meta['coverage']]
    (store / 'COVERAGE.md').write_text('\n'.join(cov) + '\n', encoding='utf-8')
    write_json(cur_p, dict(release=rid, published=t0))
    report += [f'- published release {rid} (previous: {cur and cur["release"]})']
    return finish('published', 0, report, dict(release=rid, latest=latest, warnings=warn, revised=len(ch['revised'])))


if __name__ == '__main__':
    sys.exit(run())
