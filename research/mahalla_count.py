"""Check SIAT dataset 4620 (official number of mahallas by district) and update the site's copy.

Usage: python3 research/mahalla_count.py <downloaded.csv>   (run by .github/workflows/mahalla-count.yml)

Compares a fresh download with research/siat/mahallas/sdmx_data_4620.csv and decides:
  exit 0   unchanged (nothing written)
  exit 10  changed and plausible: the file and history.csv are updated, safe to publish
  exit 20  changed but needs a person: nothing is written to the tracked copy; the new file is
           kept as research/siat/mahallas/pending_4620.csv for review
  exit 1   the download is not a usable SIAT table (nothing written)
A Markdown report goes to stdout (the workflow puts it in the commit, issue and job summary).
"""
import csv
import hashlib
import io
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path("research/siat/mahallas")
CURRENT = HERE / "sdmx_data_4620.csv"
HISTORY = HERE / "history.csv"
MAX_NATIONAL_CHANGE = 0.08     # a larger jump in the national total goes to review
MAX_DISTRICT_CHANGE = 0.35     # so does a district whose count moves by more than 35% (and > 5)


def parse(text):
    rows = list(csv.DictReader(io.StringIO(text.lstrip("﻿"))))
    if not rows or "Code" not in rows[0]:
        raise ValueError("no Code column")
    years = sorted(int(c) for c in rows[0] if c.strip().isdigit())
    data = {}
    for r in rows:
        vals = {}
        for y in years:
            v = (r.get(str(y)) or "").strip()
            if v not in ("", "-"):
                vals[y] = float(v)
        data[r["Code"].strip()] = {"name": r.get("Klassifikator", ""), "v": vals}
    if "1700" not in data or not data["1700"]["v"]:
        raise ValueError("no national row")
    return years, data


def latest(data):
    return max(data["1700"]["v"])


def summary(data):
    y = latest(data)
    national = data["1700"]["v"][y]
    districts = {c: d["v"].get(y) for c, d in data.items() if len(c) == 7}
    return y, national, districts


def site_districts():
    meta = json.loads(Path("web/passport/meta.json").read_text()) if Path("web/passport/meta.json").exists() else None
    if meta:
        return [c for k in meta["districts"] for c in k.split("+")]
    return None


def main(path):
    raw = Path(path).read_bytes()
    try:
        years, new = parse(raw.decode("utf-8"))
    except Exception as e:  # noqa: BLE001
        print(f"## Mahalla count check\n\nThe download is not a usable SIAT table: {e}.")
        return 1
    _, old = parse(CURRENT.read_text(encoding="utf-8"))
    if {c: d["v"] for c, d in new.items()} == {c: d["v"] for c, d in old.items()}:
        y, n, _ = summary(new)
        print(f"## Mahalla count check\n\nNo change: SIAT 4620 still reports {n:,.0f} mahallas for {y}.")
        return 0

    oy, on, od = summary(old)
    ny, nn, nd = summary(new)
    problems, lines = [], []
    if ny < oy:
        problems.append(f"latest year went back from {oy} to {ny}")
    base = old["1700"]["v"].get(ny, on)
    if abs(nn - base) > MAX_NATIONAL_CHANGE * base:
        problems.append(f"national total moved {base:,.0f} → {nn:,.0f} (more than {MAX_NATIONAL_CHANGE:.0%})")
    missing = [c for c in (site_districts() or [c for c, v in od.items() if v is not None]) if nd.get(c) is None]
    if missing:
        problems.append(f"{len(missing)} site districts have no value in {ny}: {', '.join(missing[:10])}")
    for c, v in sorted(nd.items()):
        was = old.get(c, {}).get("v", {}).get(ny, od.get(c))
        if v is None or was == v:
            continue
        name = new[c]["name"]
        lines.append(f"| {c} | {name} | {'—' if was is None else f'{was:,.0f}'} | {v:,.0f} |")
        if was and abs(v - was) > 5 and abs(v - was) > MAX_DISTRICT_CHANGE * was:
            problems.append(f"{name} ({c}) moved {was:,.0f} → {v:,.0f}")
    new_codes = sorted(set(nd) - set(od))
    district_sum = sum(v for v in nd.values() if v)

    report = [f"## Mahalla count check ({datetime.now(timezone.utc):%Y-%m-%d})", "",
              f"SIAT 4620 changed. National total for {ny}: **{nn:,.0f}** (before: {on:,.0f} for {oy}). "
              f"District rows add up to {district_sum:,.0f}.", ""]
    if new_codes:
        report.append(f"New district codes in SIAT: {', '.join(new_codes)}.\n")
    if lines:
        report += ["| SOATO | District | Before | Now |", "|---|---|---|---|", *lines[:80], ""]
        if len(lines) > 80:
            report.append(f"…and {len(lines) - 80} more.\n")
    if problems:
        report += ["**Needs review before publishing:**", *[f"- {p}" for p in problems]]
        (HERE / "pending_4620.csv").write_bytes(raw)
        print("\n".join(report))
        return 20

    CURRENT.write_bytes(raw)
    new_row = not HISTORY.exists()
    with HISTORY.open("a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if new_row:
            w.writerow(["updated_utc", "year", "national", "district_sum", "sha256"])
        w.writerow([datetime.now(timezone.utc).strftime("%Y-%m-%d"), ny, int(nn), int(district_sum), hashlib.sha256(raw).hexdigest()])
    report.append("Published automatically: every check passed.")
    print("\n".join(report))
    return 10


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
