"""Keep the site's official SIAT statistics up to date (weekly, .github/workflows/siat-publish.yml).

The site reads every SIAT district/region file from research/siat/current/raw. For each file there, this
script downloads the current version from SIAT and compares it with the one in use:

  unchanged                       -> nothing happens
  plausible change                -> the file is replaced (the workflow then rebuilds the whole site in Docker,
                                     including smoke.py, before committing; Railway deploys the commit)
  anything unusual                -> the new file is kept in research/siat/pending/ and reported for review;
                                     the site keeps the file in use

A change is plausible when:
  * the territory codes are the same (no region or district added or lost);
  * every year in use is still there, with at most two new consecutive years added at the end;
  * all values are numbers >= 0 (percentages <= 100); the national row of a new year has a value;
  * revisions to years already in use: the national value moves by at most 5%, and outside the last two
    years in use at most 5% of cells change (SIAT routinely revises the latest year or two);
  * a new year's national value is within +-50% of the year before.

Exit codes: 0 nothing new, 10 published, 20 held for review only, 30 published and held, 1 every download failed.
Offline use: python3 research/siat_publish.py --local DIR (DIR holds sdmx_data_<id>.csv files).
"""
import argparse
import csv
import hashlib
import io
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE / "siat"
PCT = {"1875", "2631", "767", "3495"}           # percentage datasets
NAT_REVISION = 0.05
CELL_SHARE = 0.05
NEW_YEAR_JUMP = 0.5
LABELS = ("Code", "Klassifikator")


def table(raw):
    """{code: {year: str value}}, sorted year list. Raises ValueError on a malformed file."""
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    fields = reader.fieldnames or []
    if not set(LABELS) <= set(fields) or len(fields) != len(set(fields)):
        raise ValueError("missing or duplicate columns")
    years = sorted(f for f in fields if f.strip().isdigit() and len(f.strip()) == 4)
    if not years:
        raise ValueError("no annual columns")
    rows = {}
    for r in reader:
        if None in r:
            raise ValueError("malformed row")
        code = (r["Code"] or "").strip()
        if not code or code in rows:
            raise ValueError("empty or duplicate territory code " + code)
        rows[code] = {y: (r[y] or "").strip() for y in years}
    if "1700" not in rows:
        raise ValueError("no national row")
    return rows, years


def num(v):
    return None if v in ("", "-", "…", "...") else float(v.replace(",", "."))


def compare(ds, old_raw, new_raw):
    """(verdict, notes): verdict is 'unchanged', 'publish' or 'review'."""
    try:
        old, oy = table(old_raw)
        new, ny = table(new_raw)
    except ValueError as exc:
        return "review", ["unreadable file: " + str(exc)]
    notes, problems = [], []
    if set(old) != set(new):
        added, lost = sorted(set(new) - set(old)), sorted(set(old) - set(new))
        problems.append(f"territory codes changed (added {added[:5]}, lost {lost[:5]})")
    missing = [y for y in oy if y not in ny]
    if missing:
        problems.append("years dropped: " + ", ".join(missing))
    extra = [y for y in ny if y not in oy]
    if extra:
        expect = [str(int(oy[-1]) + k) for k in range(1, len(extra) + 1)]
        if extra != expect or len(extra) > 2:
            problems.append("unexpected new years: " + ", ".join(extra))
        else:
            notes.append("new year(s): " + ", ".join(extra))
    # Values
    for code, row in new.items():
        for y, v in row.items():
            try:
                x = num(v)
            except ValueError:
                problems.append(f"not a number: {code}/{y}={v!r}")
                continue
            if x is not None and (x < 0 or (ds in PCT and x > 100)):
                problems.append(f"out of range: {code}/{y}={v}")
    if problems:
        return "review", problems[:8]
    # Revisions to years in use
    common = [y for y in oy if y in ny]
    recent = set(common[-2:])
    changed = older = 0
    for code in old:
        for y in common:
            a, b = num(old[code][y]), num(new[code][y])
            if a == b:
                continue
            if a is None and b is not None:
                continue                      # a gap filled in
            if b is None:
                problems.append(f"value removed: {code}/{y}")
                continue
            changed += 1
            if y not in recent:
                older += 1
    cells = max(1, len(old) * max(1, len(common) - 2))
    if older > CELL_SHARE * cells:
        problems.append(f"{older} revised cells in older years (more than {CELL_SHARE:.0%})")
    for y in common:
        a, b = num(old["1700"][y]), num(new["1700"][y])
        if a and b is not None and abs(b - a) > NAT_REVISION * abs(a):
            problems.append(f"national {y} revised by {100 * (b - a) / a:+.1f}%")
    if changed:
        notes.append(f"{changed} revised values" + (f" ({older} before {min(recent)})" if older else ""))
    prev = ny[ny.index(extra[0]) - 1] if extra else None
    for y in extra:
        a, b = num(new["1700"][prev]), num(new["1700"][y])
        if b is None:
            problems.append(f"no national value for {y}")
        elif a and abs(b - a) > NEW_YEAR_JUMP * abs(a):
            problems.append(f"national {y} differs from {prev} by {100 * (b - a) / a:+.0f}%")
        prev = y
    if problems:
        return "review", problems[:8]
    if not notes:
        return "unchanged", []
    return "publish", notes


def download(ds):
    sys.path.insert(0, str(HERE))
    import siat_update
    raw, url, headers = siat_update.download(ds)
    return raw


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--local", help="directory with candidate sdmx_data_<id>.csv files (offline)")
    ap.add_argument("--root", default=str(ROOT), help="research/siat (for tests)")
    args = ap.parse_args()
    root = Path(args.root)
    cur, pend = root / "current" / "raw", root / "pending"
    ids = sorted((p.stem.split("_")[-1] for p in cur.glob("sdmx_data_*.csv")), key=int)
    today = datetime.now(timezone.utc).date().isoformat()
    published, held, failed, rows = [], [], [], []
    for ds in ids:
        path = cur / f"sdmx_data_{ds}.csv"
        try:
            new = (Path(args.local) / path.name).read_bytes() if args.local else download(ds)
        except Exception as exc:  # network or missing file: keep the file in use
            failed.append(ds)
            rows.append((ds, "failed", str(exc)[:120]))
            continue
        verdict, notes = compare(ds, path.read_bytes(), new)
        rows.append((ds, verdict, "; ".join(notes)))
        if verdict == "publish":
            path.write_bytes(new)
            published.append((ds, notes))
        elif verdict == "review":
            pend.mkdir(parents=True, exist_ok=True)
            (pend / path.name).write_bytes(new)
            held.append((ds, notes))
    if published:
        meta_path = root / "current" / "published.json"
        meta = json.loads(meta_path.read_text()) if meta_path.exists() else {"datasets": {}}
        meta["published"] = today
        for ds, notes in published:
            raw = (cur / f"sdmx_data_{ds}.csv").read_bytes()
            _, years = table(raw)
            meta["datasets"][ds] = {"updated": today, "last_year": int(years[-1]),
                                    "sha256": hashlib.sha256(raw).hexdigest(), "change": "; ".join(notes)}
        meta_path.write_text(json.dumps(meta, indent=1, sort_keys=True) + "\n")
        hist = root / "current" / "history.csv"
        new_file = not hist.exists()
        with hist.open("a", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            if new_file:
                w.writerow(["date", "dataset", "change"])
            for ds, notes in published:
                w.writerow([today, ds, "; ".join(notes)])
    title = ("SIAT statistics updated: " + ", ".join(d for d, _ in published) if published
             else "SIAT statistics: changes held for review" if held else "SIAT statistics: no change")
    print(title + "\n")
    print("| Dataset | Result | Notes |\n|---|---|---|")
    for ds, verdict, note in rows:
        print(f"| {ds} | {verdict} | {note.replace('|', '/')} |")
    if held:
        print("\nHeld for review (new files in research/siat/pending/): " + ", ".join(d for d, _ in held))
    if failed and len(failed) == len(ids):
        return 1
    return (10 if published else 0) + (20 if held else 0)


if __name__ == "__main__":
    sys.exit(main())
