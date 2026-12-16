"""Mahalla budjeti (neighbourhood budget) for every mahalla on Open Budget, resumable, at one request per second.

For each Open Budget mahalla (quarter) it reads, from new.openbudget.uz:
  /api/v1/quarters/{id}/summary                          current balance and number of initiatives
  /api/v1/quarter-payments/portal?pay_type=03&...        income payments (income_type, finYear, sumPay)
  /api/v1/quarter-payments/portal?pay_type=01&...        spending payments (category, finYear, sumPay)
and keeps only totals per financial year (income by income type, spending by category). Payment rows carry bank
accounts, tax numbers and counterparty names: none of them is ever written; only sums and counts are.

Output (committed to main, read by prepare_budget.py):
  research/openbudget/fund/mahalla_fund.json   {"updated": ..., "quarters": {ob_quarter_id: {...}}}
  research/openbudget/fund/status.json         progress of the current pass

A full pass is about 9,000 mahallas x 3+ requests. Each run stops after --budget seconds and the next run
continues; a new pass starts when every mahalla has been refreshed (the workflow runs it weekly).

Usage: python3 research/openbudget/mahalla_fund.py [--budget 17500]
"""
import argparse, json, sys, time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ingest_pilot as P  # noqa: E402  same fetcher: 1 request/s, backoff, User-Agent

OUT = Path("research/openbudget/fund")
PAGE = 100


def districts():
    out, off = [], 0
    while True:
        r = P.get("/v1/districts", offset=off)
        if not r or not r.get("districts"):
            break
        out += r["districts"]; off += len(r["districts"])
        if off >= r.get("count", 0):
            break
    return out


def payments(pay_type, d, q):
    """All payments of one type for one mahalla, reduced to (year, kind, sum)."""
    rows, off, total = [], 0, None
    while True:
        r = P.get("/v1/quarter-payments/portal", limit=PAGE, offset=off, pay_type=pay_type,
                  region_id=d.get("region_id") or d.get("regionId") or "", district_id=d["id"], quarter_id=q)
        if r is None:
            return None, None
        total = r.get("amount", total)
        page = r.get("payments") or []
        for p in page:
            data = (p.get("event_info") or {}).get("data") or {}
            year = data.get("finYear") or (p.get("created_at") or "")[:4]
            kind = p.get("income_type") if pay_type == "03" else (p.get("category") or p.get("outcome_type"))
            try:
                amount = float(data.get("sumPay") or 0)
            except (TypeError, ValueError):
                amount = 0.0
            rows.append((str(year), kind or "OTHER", amount))
        off += len(page)
        if not page or off >= (r.get("count") or 0):
            break
    return rows, total


def sums(rows):
    by_year, by_kind = defaultdict(float), defaultdict(float)
    for year, kind, amount in rows:
        by_year[year] += amount
        by_kind[kind] += amount
    return {k: round(v) for k, v in sorted(by_year.items())}, {k: round(v) for k, v in sorted(by_kind.items())}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--budget", type=int, default=17500, help="seconds before the run stops")
    a = ap.parse_args()
    start = time.time()
    OUT.mkdir(parents=True, exist_ok=True)
    store_p, status_p = OUT / "mahalla_fund.json", OUT / "status.json"
    store = json.loads(store_p.read_text()) if store_p.exists() else {"quarters": {}}
    status = json.loads(status_p.read_text()) if status_p.exists() else {}
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")

    # A finished pass is repeated after seven days; until then a run has nothing to do.
    if not status.get("todo") and status.get("pass_finished"):
        age = datetime.now(timezone.utc) - datetime.fromisoformat(status["pass_finished"])
        if age.days < 7:
            print("pass finished", status["pass_finished"], "- next pass after 7 days", flush=True)
            return
    # The mahalla list of every district: refreshed at the start of each pass (about 210 requests).
    if not status.get("todo"):
        todo = []
        for d in districts():
            r = P.get("/v1/quarters", district_id=d["id"]) or {}
            for q in r.get("quarters", []):
                todo.append([d["id"], d.get("region_id") or d.get("regionId"), q["id"], q.get("title"), q.get("status")])
        status = {"pass_started": now, "todo": todo, "done": 0, "failed": 0}
        print("new pass:", len(todo), "mahallas", flush=True)

    while status["todo"] and time.time() - start < a.budget:
        did, rid, qid, title, qstatus = status["todo"][0]
        d = {"id": did, "region_id": rid}
        summary = P.get(f"/v1/quarters/{qid}/summary") or {}
        inc_rows, inc_total = payments("03", d, qid)
        exp_rows, exp_total = payments("01", d, qid)
        if inc_rows is None or exp_rows is None:
            status["failed"] += 1
            status["todo"].append(status["todo"].pop(0))  # retry at the end of the pass
            if status["failed"] > 500:
                break
            continue
        inc_y, inc_k = sums(inc_rows)
        exp_y, exp_k = sums(exp_rows)
        store["quarters"][str(qid)] = {
            "title": title, "district": did, "status": qstatus,
            "balance": summary.get("current_balance"), "initiatives": summary.get("initiative_count"),
            "income": {"total": inc_total, "n": len(inc_rows), "by_year": inc_y, "by_type": inc_k},
            "spending": {"total": exp_total, "n": len(exp_rows), "by_year": exp_y, "by_category": exp_k},
            "retrieved": now}
        status["todo"].pop(0)
        status["done"] += 1
        if status["done"] % 100 == 0:
            store["updated"] = now
            store_p.write_text(json.dumps(store, ensure_ascii=False, separators=(",", ":")))
            status_p.write_text(json.dumps(status, ensure_ascii=False))
            print("done", status["done"], "left", len(status["todo"]), flush=True)

    if not status["todo"]:
        status["pass_finished"] = now
    store["updated"] = now
    store_p.write_text(json.dumps(store, ensure_ascii=False, separators=(",", ":")))
    status_p.write_text(json.dumps(status, ensure_ascii=False))
    print("stopped: done", status["done"], "left", len(status["todo"]), "failed", status["failed"], flush=True)


if __name__ == "__main__":
    main()
