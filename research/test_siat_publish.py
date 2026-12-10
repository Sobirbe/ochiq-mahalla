"""Offline tests for research/siat_publish.py: python3 research/test_siat_publish.py"""
import csv
import io
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import siat_publish as SP  # noqa: E402

SRC = HERE / "siat" / "current" / "raw"


def read(ds):
    raw = (SRC / f"sdmx_data_{ds}.csv").read_bytes()
    rows = list(csv.reader(io.StringIO(raw.decode("utf-8-sig"))))
    return rows


def write(rows):
    out = io.StringIO()
    csv.writer(out, lineterminator="\n").writerows(rows)
    return ("﻿" + out.getvalue()).encode("utf-8")


def add_year(rows, factor=1.01, nat=None):
    head = rows[0]
    last = head[-1]
    out = [head + [str(int(last) + 1)]]
    for r in rows[1:]:
        v = r[-1]
        nv = "" if v == "" else f"{float(v) * factor:.1f}"
        if nat is not None and r[0] == "1700":
            nv = nat
        out.append(r + [nv])
    return out


def edit(rows, code, year, value):
    i = rows[0].index(year)
    out = [list(r) for r in rows]
    for r in out[1:]:
        if r[0] == code:
            r[i] = value
    return out


ORIG = SRC.joinpath("sdmx_data_246.csv").read_bytes()
P = read(246)
cases = []


def case(name, new, expect, ds="246", old=ORIG):
    verdict, notes = SP.compare(ds, old, new)
    ok = verdict == expect
    cases.append(ok)
    print(("ok  " if ok else "FAIL"), name, "->", verdict, notes[:2])


case("identical file", ORIG, "unchanged")
case("new year, +1%", write(add_year(P)), "publish")
case("new year, national +80%", write(add_year(P, nat="70000.0")), "review")
case("new year, national empty", write(add_year(P, nat="")), "review")
case("latest year revised slightly", write(edit(P, "1735", "2026", "2150.0")), "publish")
case("national revised 10%", write(edit(P, "1700", "2025", "42150.0")), "review")
case("negative value", write(edit(P, "1735", "2020", "-5")), "review")
case("text value", write(edit(P, "1735", "2020", "n/a")), "review")
case("district lost", write([r for r in P if r[0] != P[-1][0]]), "review")
case("year dropped", write([r[:5] + r[6:] for r in P]), "review")
case("two years ahead", write(add_year(add_year(P))), "publish")
case("year gap", write([P[0] + ["2028"]] + [r + [r[-1]] for r in P[1:]]), "review")
case("many old cells revised", write([P[0]] + [[c if j < 5 or not c else str(float(c) + 1) for j, c in enumerate(r)] for r in P[1:]]), "review")
case("not a CSV", b"<html>maintenance</html>", "review")
U = read(1875)
case("percentage above 100", write(edit(U, "1735", "2021", "120")), "review", ds="1875",
     old=SRC.joinpath("sdmx_data_1875.csv").read_bytes())

# End to end: a temporary research/siat with one published and one held file.
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp) / "siat"
    shutil.copytree(HERE / "siat" / "current", root / "current")
    cand = Path(tmp) / "cand"
    shutil.copytree(SRC, cand)
    (cand / "sdmx_data_246.csv").write_bytes(write(add_year(P)))
    (cand / "sdmx_data_223.csv").write_bytes(write(edit(read(223), "1700", "2024", "1.0")))
    r = subprocess.run([sys.executable, str(HERE / "siat_publish.py"), "--root", str(root), "--local", str(cand)],
                       capture_output=True, text=True)
    ok = (r.returncode == 30 and (root / "current/raw/sdmx_data_246.csv").read_bytes() == (cand / "sdmx_data_246.csv").read_bytes()
          and (root / "pending/sdmx_data_223.csv").exists()
          and (root / "current/raw/sdmx_data_223.csv").read_bytes() == (SRC / "sdmx_data_223.csv").read_bytes()
          and (root / "current/published.json").exists() and (root / "current/history.csv").exists())
    cases.append(ok)
    print(("ok  " if ok else "FAIL"), "end to end: publish 246, hold 223 -> exit", r.returncode)

print(f"\n{sum(cases)}/{len(cases)} passed")
sys.exit(0 if all(cases) else 1)
