"""Open Budget national collection (Tashabbusli budjet), resumable, at one request per second.

Phase 1 (lists): every season's winning initiatives nationwide (/api/v2/info/board/{id}?stage=WINNER), the
district list and every district's mahalla list (/api/v1/quarters?district_id=). About 1,000 requests.
Phase 2 (details): for each winning initiative not yet done, the detail, the execution chronology and the
monitoring visits (3 requests). Stops after --budget seconds so a run fits in a GitHub Actions job; the next run
continues from done.txt. Same allow-list as the pilot: no personal or banking fields are ever written.

Files in research/openbudget/national/ (kept on the openbudget-data branch, not on main):
  seasons.json, districts.json, quarters.json, winners.csv   (phase 1, rewritten each time phase 1 runs)
  envelope.json                                              (official district budget envelope of the two latest
                                                              seasons, /api/v2/info/statistics/board-budget-sum; used
                                                              to reconcile winners before a district is published)
  projects.csv, execution.csv, monitoring.csv                (phase 2, appended; projects in priority.txt first)
  done.txt                                                   (public IDs finished)
  raw/<utc>.jsonl.gz                                         (cleaned official responses of the run)

Usage: python3 research/openbudget/ingest.py [--lists] [--budget 17000]
"""
import argparse, csv, gzip, json, sys, time
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ingest_pilot as P  # noqa: E402  same fetcher (1 req/s, backoff, log) and allow-list

OUT = Path("research/openbudget/national")
RAW = []


def keep(name, body):
    RAW.append({"name": name, "body": P.clean(body)})


REFRESH_DAYS = 30


def replace_csv(name, rows, ids):
    """Rewrite a table with the rows of the given projects replaced by fresh ones (one copy per ID, as validate_release.py requires)."""
    p = OUT / name
    with p.open(encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        fields, kept = reader.fieldnames, [r for r in reader if r["official_id"] not in ids]
    with p.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
        w.writeheader()
        w.writerows(kept)
        w.writerows({k: r.get(k) for k in fields} for r in rows)


def write_csv(name, rows, append=False):
    if not rows:
        return
    p = OUT / name
    new = not p.exists() or not append or p.stat().st_size == 0
    with p.open("a" if append else "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        if new:
            w.writeheader()
        w.writerows(rows)


def lists(now):
    boards = P.get("/v1/boards")["boards"]
    seasons = sorted([b for b in boards if b["type"] == "INITIATIVE"], key=lambda b: (b["year"], b["season"]))
    (OUT / "seasons.json").write_text(json.dumps([{k: b.get(k) for k in ("id", "type", "year", "season", "stage", "initiatives_count", "total_amount",
                                                   "accept_start_date", "accept_end_date", "voting_start_date", "voting_end_date")} for b in seasons], ensure_ascii=False, indent=1))
    districts, off = [], 0
    while True:
        r = P.get("/v1/districts", offset=off)
        if not r or not r.get("districts"):
            break
        districts += r["districts"]; off += len(r["districts"])
        if off >= r.get("count", 0):
            break
    (OUT / "districts.json").write_text(json.dumps({"regions": P.get("/v1/regions"), "districts": districts}, ensure_ascii=False, indent=1))
    quarters = {}
    for d in districts:
        q = P.get("/v1/quarters", district_id=d["id"])
        quarters[d["id"]] = [{k: x.get(k) for k in ("id", "title", "district_id", "status", "additional_quarter_id", "updated_at")} for x in (q or {}).get("quarters", [])]
    (OUT / "quarters.json").write_text(json.dumps(quarters, ensure_ascii=False))
    win = []
    for b in seasons:
        page = 0
        while True:
            r = P.get(f"/v2/info/board/{b['id']}", stage="WINNER", page=page, size=50)
            if not r:
                break
            for x in r.get("content", []):
                win.append({"official_id": x.get("publicId"), "uuid": x.get("id"), "board_id": b["id"], "year": b["year"], "season": b["season"],
                            "region_id": x.get("regionId"), "region": x.get("regionName"), "district_id": x.get("districtId"), "district": x.get("districtName"),
                            "ob_quarter_id": x.get("quarterId"), "ob_quarter": (x.get("quarterName") or "").strip('"'), "category": x.get("categoryName"),
                            "description": (x.get("description") or "").strip(), "stage": x.get("stage"), "vote_count": x.get("voteCount"),
                            "requested_amount_uzs": x.get("requestedAmount"), "granted_amount_uzs": x.get("grantedAmount"),
                            "is_partnership": x.get("isPartnership"), "deputy_project": x.get("deputyId") is not None, "created_date": x.get("createdDate"),
                            "official_url": f"https://new.openbudget.uz/uz/initiative-budget/active-initiatives/{b['id']}/{x.get('id')}", "retrieved_at": now})
            if r.get("last", True):
                break
            page += 1
        print("season", b["year"], b["season"], "winners so far", len(win), flush=True)
    write_csv("winners.csv", win)


def envelope(now):
    """District budget envelopes (budgetSum, deputyBudgetSum, ...) of the two latest seasons: about 420 requests.
    Earlier seasons return 0 on this endpoint (seen in the pilot), so they are not requested."""
    seasons = json.loads((OUT / "seasons.json").read_text())[-2:]
    districts = json.loads((OUT / "districts.json").read_text())["districts"]
    out = {"retrieved_at": now, "seasons": [f"{b['year']}-{b['season']}" for b in seasons], "districts": {}}
    for d in districts:
        row = {}
        for b in seasons:
            r = P.get(f"/v2/info/statistics/board-budget-sum/{b['id']}", regionId=d["region_id"], districtId=d["id"])
            if r is not None:
                row[f"{b['year']}-{b['season']}"] = {k: r.get(k) for k in ("budgetSum", "debtSum", "partnershipBudgetSum", "deputyBudgetSum", "totalBudgetSum")}
        out["districts"][str(d["id"])] = row
    (OUT / "envelope.json").write_text(json.dumps(out, ensure_ascii=False))
    print("envelope districts", len(out["districts"]), flush=True)


def details(now, budget):
    t0 = time.time()
    done_p = OUT / "done.txt"
    done = set(done_p.read_text().split()) if done_p.exists() else set()
    with (OUT / "winners.csv").open(encoding="utf-8") as f:
        winners = list(csv.DictReader(f))
    todo = [r for r in winners if r["official_id"] not in done]
    # Once every winner has details, projects not yet finished are fetched again when their copy is older than
    # REFRESH_DAYS, so status, payments and monitoring visits stay current (Dec 2026). Their old rows are replaced.
    refresh = set()
    if not todo and (OUT / "projects.csv").exists():
        cutoff = (datetime.fromisoformat(now) - timedelta(days=REFRESH_DAYS)).isoformat()
        with (OUT / "projects.csv").open(encoding="utf-8") as f:
            latest = {r["official_id"]: r for r in csv.DictReader(f)}
        todo = [r for r in winners if r["official_id"] in latest and latest[r["official_id"]]["project_status"] != "FINISHED"
                and latest[r["official_id"]]["retrieved_at"] < cutoff]
        refresh = {r["official_id"] for r in todo}
        print("refreshing unfinished projects older than", REFRESH_DAYS, "days:", len(todo), flush=True)
    # priority.txt (official IDs, one per line): projects whose details are needed first, e.g. winners whose mahalla
    # is not matched yet, so their monitoring locations can place them. Written by national_match.py.
    pr = OUT / "priority.txt"
    first = set(pr.read_text().split()) if pr.exists() else set()
    todo.sort(key=lambda r: r["official_id"] not in first)
    print("to do", len(todo), "done", len(done), flush=True)
    proj, execu, moni, fin = [], [], [], []
    left = len(first & {r["official_id"] for r in todo})
    for x in todo:
        if time.time() - t0 > budget:
            break
        if left == 0 and first and fin and fin[-1] in first:
            print("priority projects done: stopping early so they are committed now", flush=True)
            break
        left -= x["official_id"] in first
        d = P.get(f"/v1/initiatives/{x['uuid']}") or {}
        if refresh and not d:
            continue  # a failed fetch must not replace the copy already held
        keep("initiative_" + x["uuid"], d)
        fs = d.get("initiative_final_sum_statistics") or {}
        proj.append({"official_id": x["official_id"], "category_id": d.get("category_id"), "type": d.get("type"), "project_status": d.get("project_status"),
                     "final_display_sum_uzs": fs.get("display_sum"), "saved_amount_uzs": fs.get("saved_amount"), "organization": d.get("organization_title"),
                     "road_length": d.get("road_length"), "latitude": d.get("latitude"), "longitude": d.get("longitude"), "address": d.get("address_title"),
                     "cancelation_reason": d.get("cancelation_reason_title"), "updated_at": d.get("updated_at"), "retrieved_at": now})
        c = P.get("/v1/chronology", public_id=x["official_id"], cache="off") or {}
        keep("chronology_" + x["official_id"], c)
        data = ((c.get("invest_object") or {}).get("data") or {})
        con, det, pay = data.get("builderContracts") or [], data.get("builderDetails") or [], data.get("builderPayments") or []
        execu.append({"official_id": x["official_id"], "invest_object_id": c.get("invest_object_id"), "contracts": len(con),
                      "contract_sum_uzs": sum(v.get("contractSumma") or 0 for v in con) if con else None,
                      "treasury_contract_uzs": sum(v.get("kaznaContractAmount") or 0 for v in det) if det else None,
                      "treasury_paid_uzs": sum(v.get("kaznaPaymentAmount") or 0 for v in det) if det else None,
                      "invoiced_completed_uzs": sum(v.get("facturaCompletedAmount") or 0 for v in det) if det else None,
                      "payments": len(pay), "payments_sum_uzs": sum(v.get("sumPay") or 0 for v in pay) if pay else None,
                      "last_payment_date": max((v.get("operDate") or v.get("docDate") or "" for v in pay), default="") or None,
                      "date_put_into_use": c.get("date_put_into_use"), "final_value_uzs": c.get("final_value"),
                      "builder": ";".join(sorted({v.get("name") or "" for v in det})) or None, "retrieved_at": now})
        m = P.get("/v1/initiatives/mobile-monitoring", limit=50, offset=0, initiative_id=x["uuid"]) or {}
        keep("monitoring_" + x["uuid"], m)
        for v in m.get("monitorings") or []:
            moni.append({"official_id": x["official_id"], "visit_id": v.get("id"), "visit_date": v.get("created_at"), "construction_status": v.get("construction_status"),
                         "current_work": v.get("current_work"), "expected_completion": v.get("expected_completion"), "issues_found": v.get("issues_found"),
                         "not_started_reason": v.get("not_started_reason"), "latitude": v.get("latitude"), "longitude": v.get("longitude")})
        fin.append(x["official_id"])
    if refresh:
        gone = set(fin)
        replace_csv("projects.csv", proj, gone); replace_csv("execution.csv", execu, gone); replace_csv("monitoring.csv", moni, gone)
    else:
        write_csv("projects.csv", proj, append=True); write_csv("execution.csv", execu, append=True); write_csv("monitoring.csv", moni, append=True)
        with done_p.open("a") as f:
            f.writelines(i + "\n" for i in fin)
    print("finished this run", len(fin), "remaining", len(todo) - len(fin), flush=True)
    return len(todo) - len(fin)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lists", action="store_true")
    ap.add_argument("--budget", type=int, default=17000)
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc).isoformat()
    t0 = time.time()
    if a.lists or not (OUT / "winners.csv").exists():
        lists(now)
    if a.lists or not (OUT / "envelope.json").exists():
        envelope(now)
    left = details(now, a.budget - (time.time() - t0))
    if RAW:
        (OUT / "raw").mkdir(exist_ok=True)
        with gzip.open(OUT / "raw" / (now[:19].replace(":", "") + ".jsonl.gz"), "wt", encoding="utf-8") as f:
            for r in RAW:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    st = {"last_run": now, "requests": len(P.LOG), "ok": sum(1 for l in P.LOG if l.get("status") == 200),
          "not_found": sum(1 for l in P.LOG if l.get("status") == 404), "errors": sum(1 for l in P.LOG if "error" in l or (l.get("status") not in (200, 404))),
          "remaining": left}
    (OUT / "status.json").write_text(json.dumps(st, indent=1))
    print(st)


if __name__ == "__main__":
    main()
