"""Offline tests for research/access_refresh.py: python3 research/test_access_refresh.py

Builds stand-in study outputs from the files in use (the full mahalla tables are not kept in the repository),
then checks that an identical run publishes nothing and that implausible runs are held."""
import csv
import json
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import access_refresh as AR  # noqa: E402

results = []


def outputs(tmp, school=None, health=None, edu_report=None, points=None):
    e, h = tmp / "edu_out", tmp / "health_out"
    for d, src in ((e, AR.EDU), (h, AR.HEALTH)):
        d.mkdir(parents=True, exist_ok=True)
        for name in AR.COPY:
            shutil.copy(src / name, d / name)
    s = AR.rows(AR.EDU / "mahalla_school_access.csv")
    s = [dict(r, facility_type="school") for r in s] + [dict(r, facility_type="preschool") for r in s]
    AR.write(e / "mahalla_accessibility.csv", AR.EDU_COLS + ["facility_type"], school(s) if school else s)
    hr = AR.rows(AR.HEALTH / "mahalla_health_access.csv")
    AR.write(h / "mahalla_accessibility.csv", AR.HEALTH_COLS, health(hr) if health else hr)
    pts = AR.rows(AR.HEALTH / "facility_points.csv")
    AR.write(h / "facility_points.csv", ["facility_type", "lat", "lon"], points(pts) if points else pts)
    if edu_report:
        rep = json.loads((e / "report.json").read_text())
        edu_report(rep)
        (e / "report.json").write_text(json.dumps(rep))
    return e, h


def case(name, expect_problems, **kw):
    with tempfile.TemporaryDirectory() as t:
        e, h = outputs(Path(t), **kw)
        problems, notes, _ = AR.check(e, h)
    ok = bool(problems) == expect_problems
    results.append(ok)
    print(("ok  " if ok else "FAIL"), name, "->", problems[:2] or notes[:1])


def drop_eligible(share):
    def f(rows):
        n = 0
        for r in rows:
            if r["facility_type"] == "school" and r["screen_status"] == "eligible_research" and n < share * 8492:
                r["screen_status"] = "hold_low_routing_coverage"
                n += 1
        return rows
    return f


def bump(rep):
    rep["summary"]["school"]["national"]["network_within_1000_routed_pct"] += 5


case("identical results", False)
case("2% fewer mahallas shown", False, school=drop_eligible(0.02))
case("10% fewer mahallas shown", True, school=drop_eligible(0.10))
case("a mahalla missing", True, school=lambda r: r[1:])
case("national share jumps 5 points", True, edu_report=bump)
case("school list changed", True, edu_report=lambda r: r["facilities"]["school"].__setitem__("records", 10500))
case("primary-care points -30%", True, points=lambda p: [x for i, x in enumerate(p) if x["facility_type"] != "primary" or i % 3])
case("more primary-care points", False, points=lambda p: p + [x for x in p if x["facility_type"] == "primary"][:100])

# Publishing an identical run changes no file in the repository.
with tempfile.TemporaryDirectory() as t:
    e, h = outputs(Path(t))
    keep = {p: p.read_bytes() for d in (AR.EDU, AR.HEALTH) for p in d.iterdir() if p.is_file()}
    code = AR.main(["x", str(e), str(h)])
    same = all(p.read_bytes() == b for p, b in keep.items())
    for p, b in keep.items():
        p.write_bytes(b)
    results.append(code == 0 and same)
    print(("ok  " if code == 0 and same else "FAIL"), "identical run publishes nothing -> exit", code)

print(f"\n{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
