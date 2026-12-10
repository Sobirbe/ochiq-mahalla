"""Open Budget pilot ingestion: Toshkent viloyati, Toshkent tumani, every Tashabbusli budjet season.

Uses only endpoints the public portal itself calls (research/openbudget/OPENBUDGET_DISCOVERY_REPORT.md), at one
request per second with retries and backoff. Writes research/openbudget/pilot/:
  projects.csv     one row per winning initiative (official fields only; missing values stay empty)
  execution.csv    per project: contract, treasury payment and invoiced amounts from the official chronology
  monitoring.csv   per project: official field-monitoring visits (status, expected completion, GPS of the visit)
  quarters.json    the district's mahallas as Open Budget lists them (id, title)
  seasons.json     the seasons (boards) and their official district totals
  raw/             official responses with personal and banking fields removed (kept for reprocessing)
Personal data is never kept: author names, moderators, PINFL, bank accounts and similar keys are dropped
by an allow-list before anything is written.

Usage: python3 research/openbudget/ingest_pilot.py [--region 14 --district 197]
"""
import argparse, csv, hashlib, json, re, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

API = "https://new.openbudget.uz/api"
OUT = Path("research/openbudget/pilot")
UA = "OchiqMahalla/1.0 (open-data research; +https://github.com/Sobirbe/ochiq-mahalla)"
DROP = re.compile(r"author|moderator|fullname|pinfl|passport|phone|email|acc$|account|mfo|kls|absid|clinn|coinn|bank|user|manager", re.I)
LOG = []


def get(path, **params):
    url = API + path + ("?" + urllib.parse.urlencode(params) if params else "")
    for attempt in range(5):
        time.sleep(1.0)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=40) as r:
                body = json.loads(r.read().decode("utf-8"))
                LOG.append({"url": url, "status": r.status})
                return body
        except urllib.error.HTTPError as e:
            LOG.append({"url": url, "status": e.code})
            if e.code in (400, 401, 403, 404):
                return None
        except Exception as e:  # timeouts, resets: back off and retry
            LOG.append({"url": url, "error": str(e)[:120]})
        time.sleep(2 ** attempt)
    return None


def clean(x):
    if isinstance(x, dict):
        return {k: clean(v) for k, v in x.items() if not DROP.search(k)}
    if isinstance(x, list):
        return [clean(v) for v in x]
    return x


def save_raw(name, body):
    p = OUT / "raw" / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(clean(body), ensure_ascii=False, indent=1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--region", type=int, default=14)
    ap.add_argument("--district", type=int, default=197)
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc).isoformat()
    boards = get("/v1/boards")["boards"]
    seasons = sorted([b for b in boards if b["type"] == "INITIATIVE"], key=lambda b: (b["year"], b["season"]))
    quarters = get("/v1/quarters", district_id=a.district)
    (OUT / "quarters.json").write_text(json.dumps(quarters, ensure_ascii=False, indent=1))
    proj, execu, moni, seas = [], [], [], []
    for b in seasons:
        tot = get(f"/v2/info/statistics/board-budget-sum/{b['id']}", regionId=a.region, districtId=a.district)
        rows, page = [], 0
        while True:
            r = get(f"/v2/info/board/{b['id']}", regionId=a.region, districtId=a.district, stage="WINNER", page=page, size=50)
            if not r:
                break
            rows += r.get("content", [])
            if r.get("last", True):
                break
            page += 1
        seas.append({"board_id": b["id"], "year": b["year"], "season": b["season"], "stage": b["stage"],
                     "accept": [b.get("accept_start_date"), b.get("accept_end_date")], "voting": [b.get("voting_start_date"), b.get("voting_end_date")],
                     "district_totals": tot, "winners_listed": len(rows), "source": f"{API}/v2/info/board/{b['id']}?regionId={a.region}&districtId={a.district}&stage=WINNER"})
        save_raw(f"board_{b['id']}_winners.json", rows)
        for x in rows:
            d = get(f"/v1/initiatives/{x['id']}") or {}
            save_raw(f"initiative_{x['id']}.json", d)
            fs = d.get("initiative_final_sum_statistics") or {}
            proj.append({
                "official_id": x.get("publicId"), "uuid": x.get("id"), "board_id": b["id"], "year": b["year"], "season": b["season"],
                "region_id": x.get("regionId"), "region": x.get("regionName"), "district_id": x.get("districtId"), "district": x.get("districtName"),
                "ob_quarter_id": x.get("quarterId"), "ob_quarter": (x.get("quarterName") or "").strip('"'),
                "category": x.get("categoryName"), "category_id": d.get("category_id"), "type": d.get("type"),
                "description": (x.get("description") or "").strip(), "stage": x.get("stage"), "project_status": d.get("project_status"),
                "vote_count": x.get("voteCount"), "requested_amount_uzs": x.get("requestedAmount"), "granted_amount_uzs": x.get("grantedAmount"),
                "final_display_sum_uzs": fs.get("display_sum"), "saved_amount_uzs": fs.get("saved_amount"),
                "is_partnership": x.get("isPartnership"), "deputy_project": x.get("deputyId") is not None,
                "organization": d.get("organization_title"), "road_length": d.get("road_length"),
                "latitude": d.get("latitude"), "longitude": d.get("longitude"), "address": d.get("address_title"),
                "cancelation_reason": d.get("cancelation_reason_title"), "created_date": x.get("createdDate"), "updated_at": d.get("updated_at"),
                "official_url": f"https://new.openbudget.uz/uz/initiative-budget/active-initiatives/{b['id']}/{x.get('id')}", "retrieved_at": now})
            c = get("/v1/chronology", public_id=x.get("publicId"), cache="off") or {}
            save_raw(f"chronology_{x.get('publicId')}.json", c)
            data = ((c.get("invest_object") or {}).get("data") or {})
            con = data.get("builderContracts") or []
            det = data.get("builderDetails") or []
            pay = data.get("builderPayments") or []
            execu.append({"official_id": x.get("publicId"), "invest_object_id": c.get("invest_object_id"),
                          "contracts": len(con), "contract_sum_uzs": sum(v.get("contractSumma") or 0 for v in con) if con else None,
                          "contract_dates": ";".join(f"{v.get('contractBeginDate')}..{v.get('contractEndDate')}" for v in con),
                          "treasury_contract_uzs": sum(v.get("kaznaContractAmount") or 0 for v in det) if det else None,
                          "treasury_paid_uzs": sum(v.get("kaznaPaymentAmount") or 0 for v in det) if det else None,
                          "invoiced_completed_uzs": sum(v.get("facturaCompletedAmount") or 0 for v in det) if det else None,
                          "payments": len(pay), "payments_sum_uzs": sum(v.get("sumPay") or 0 for v in pay) if pay else None,
                          "last_payment_date": max((v.get("operDate") or v.get("docDate") or "" for v in pay), default="") or None,
                          "date_put_into_use": c.get("date_put_into_use"), "final_value_uzs": c.get("final_value"),
                          "builder": ";".join(sorted({v.get("name") or "" for v in det})) or None,
                          "source": f"{API}/v1/chronology?public_id={x.get('publicId')}"})
            m = get("/v1/initiatives/mobile-monitoring", limit=50, offset=0, initiative_id=x["id"]) or {}
            save_raw(f"monitoring_{x['id']}.json", m)
            for v in m.get("monitorings") or []:
                moni.append({"official_id": x.get("publicId"), "visit_id": v.get("id"), "visit_date": v.get("created_at"), "construction_status": v.get("construction_status"),
                             "current_work": v.get("current_work"), "expected_completion": v.get("expected_completion"), "issues_found": v.get("issues_found"),
                             "not_started_reason": v.get("not_started_reason"), "latitude": v.get("latitude"), "longitude": v.get("longitude")})
        print(b["year"], b["season"], "winners", len(rows), "district total", (tot or {}).get("totalBudgetSum"), flush=True)
    def write(name, rows):
        if not rows:
            (OUT / name).write_text("")
            return
        with (OUT / name).open("w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
            w.writeheader(); w.writerows(rows)
    write("projects.csv", proj); write("execution.csv", execu); write("monitoring.csv", moni)
    (OUT / "seasons.json").write_text(json.dumps(seas, ensure_ascii=False, indent=1))
    ok = sum(1 for l in LOG if l.get("status") == 200)
    (OUT / "fetch_log.json").write_text(json.dumps({"retrieved_at": now, "requests": len(LOG), "ok": ok, "failures": [l for l in LOG if l.get("status") != 200]}, ensure_ascii=False, indent=1))
    print("projects", len(proj), "requests", len(LOG), "ok", ok)


if __name__ == "__main__":
    main()
