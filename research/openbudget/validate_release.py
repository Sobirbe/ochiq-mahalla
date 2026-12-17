"""Read only data from the collector. Verify the release before publishing any files."""
import csv
import gzip
import json
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from pathlib import Path

def require(ok, message):
    if not ok:
        raise ValueError(message)

def index(rows, table):
    result = {}
    for r in rows:
        key = (r['official_id'], r['visit_id']) if table=='monitoring' else (r['official_id'],)
        require(all(key) and None not in r and None not in r.values(), f'{table}: malformed record')
        require(key not in result or r == result[key], f'{table}: conflicting ID {key}')
        for name, value in r.items():
            if name.endswith('_uzs') and value:
                amount = Decimal(value)
                require(amount.is_finite(), f'{table}: invalid amount {key}')
                # The portal reports overspending after procurement as a negative final sum equal to the (signed)
                # saving (7 of 24,816 projects, Dec 2026); any other negative amount is still an error.
                if name=='final_display_sum_uzs' and amount<0:
                    require(value==r.get('saved_amount_uzs'), f'{table}: negative final sum {key}')
                elif name not in ('saved_amount_uzs','requested_amount_uzs'):
                    require(amount>=0, f'{table}: negative amount {key}')
        result[key] = r
    return result

def snapshot(folder, packed):
    def read(table):
        name = folder/(table+'.csv'+('.gz' if packed else ''))
        with (gzip.open if packed else open)(name,'rt',encoding='utf-8',newline='') as f:
            return index(csv.DictReader(f), table)
    data = {k:read(k) for k in ('winners','projects','execution','monitoring')}
    w = data['winners']
    require(w and len({v['uuid'] for v in w.values() if v['uuid']})==len(w),'Duplicate or missing winner UUID')
    require(data['projects'].keys()==data['execution'].keys()<=w.keys(),'Unpaired or orphaned project details')
    require(all((k[0],) in data['projects'] for k in data['monitoring']),'Orphaned monitoring visit')
    return data

def stamp(s):
    d = datetime.fromisoformat(s)
    require(d.tzinfo is not None, 'Missing timezone')
    return d.astimezone(timezone.utc)

def compare(old, new):
    for table, records in old.items():
        require(records.keys()<=new[table].keys(), f'{table}: record loss')
        for k, row in records.items():
            # Projects still unfinished in the published copy are refreshed by the collector (ingest.py, REFRESH_DAYS):
            # their status, payments and figures may change. Finished projects and everything else stay fixed.
            if table in ('projects','execution') and old['projects'].get(k[:1],{}).get('project_status')!='FINISHED':
                continue
            fields = ('uuid','district_id','ob_quarter_id','board_id','year','season','granted_amount_uzs','official_url') if table=='winners' else row.keys()-{'retrieved_at'}
            require(all(row[f]==new[table][k][f] for f in fields),f'{table}: changed historical record {k} needs review')
    for k in new['projects'].keys()-old['projects'].keys():
        require(new['projects'][k]['category_id'], f'Missing new project detail {k}')
    for k,r in new['winners'].items():
        if k not in old['winners']:
            require(Decimal(r['granted_amount_uzs'] or '0')>0, f'Missing award {k}')
            require(r['official_url']==f"https://new.openbudget.uz/uz/initiative-budget/active-initiatives/{r['board_id']}/{r['uuid']}", 'Unexpected project URL')

def promote(root, nat, web):
    import national_match
    pub = root/'published'
    status = json.loads((nat/'status.json').read_text())
    prior = json.loads((pub/'status.json').read_text())
    now = datetime.now(timezone.utc)
    run = stamp(status['last_run'])
    require(stamp(prior['last_run'])<=run<=now and now-run<timedelta(days=3),'Stale or future collector run')
    require(status['errors']==0 and status['not_found']==0 and status['requests']==status['ok'],'Collector errors or missing responses. Review required.')
    old, new = snapshot(pub,True), snapshot(nat,False)
    compare(old,new)
    dates = [stamp(r['retrieved_at']) for r in new['winners'].values()]
    require(min(dates)>=max(now-timedelta(days=10),max(stamp(r['retrieved_at']) for r in old['winners'].values())) and max(dates)<=run,'Winner lists stale or out of sequence')
    require(len({d.date() for d in dates})==1, 'Mixed winner list dates')
    for name in ('seasons','envelope'):
        before,after = [json.loads((p/(name+'.json')).read_text()) for p in (pub,nat)]
        if name=='seasons':
            require({s['id'] for s in before}<={s['id'] for s in after},'Lost season')
        else:
            require(before['districts'].keys()<=after['districts'].keys(),'Envelope coverage dropped')
    def rows(name):
        with (root/('openbudget_'+name+'.csv')).open() as f:
            return list(csv.DictReader(f))
    def districts():
        return {r['ob_district_id']:(r['om_district_code'],r['envelope_over']) for r in rows('district_status')}
    def links():
        return {(r['ob_district_id'],r['ob_quarter_id']):r['om_mahalla_ids'] for r in rows('mahalla_crosswalk')
                if r['method'] in ('verified_name','located','manually_verified')}
    previous,verified = districts(),links()
    report = national_match.main(web/'atlas/names.json',web/'atlas/mergers.json',nat)
    require(not report['held'] and report['winners_live']==len(new['winners']), 'District checks failed')
    current,matched = districts(),links()
    require(previous==current,'District or budget envelope change needs review')
    require(verified.items()<=matched.items(),'Existing verified links changed')
    print('Verified candidate:', {k:len(v) for k,v in new.items()})

if __name__=='__main__':
    import sys
    promote(Path(__file__).resolve().parent,Path(sys.argv[1]),Path(sys.argv[2]))
