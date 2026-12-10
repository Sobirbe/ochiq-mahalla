"""One status rule for the walking-access results (schools and primary care), used by every build step.

The studies (research/education_accessibility.py, research/health_accessibility.py) leave out any 100 m cell
that two mahalla polygons cover (research/boundary_audit), so a mahalla whose boundary largely overlaps another
is judged on a small remainder of its residents. Their own 80% check only looks at the residents they did count.
research/education_accessibility/overlap_exclusion.csv (research/school_case_trace.py --coverage) gives, for every
mahalla in an overlapping pair, the share of its child proxy (ages 7-13) and population that was counted.

Status codes (same meaning everywhere):
  0  no estimate (no residential cell assigned)
  1  routes found for under 80% of the counted residents
  2  estimate shown
  3  under 80% of the residents counted, because the rest live where this boundary overlaps another
"""
import csv
from pathlib import Path

MIN_PCT = 80.0
OVERLAP = Path("research/education_accessibility/overlap_exclusion.csv")
STUDY = {"eligible_research": 2, "hold_low_routing_coverage": 1, "hold_no_assigned_proxy": 0}


def overlap():
    """{mahalla_id (str): (child counted %, population counted %)}; mahallas without overlap are absent (100%)."""
    if not OVERLAP.exists():
        return {}
    out = {}
    with OVERLAP.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            num = lambda k: float(r[k]) if r[k] != "" else None
            out[str(r["mahalla_id"])] = (num("child_counted_pct"), num("population_counted_pct"))
    return out


def status(screen, mahalla_id, ov, kind="school"):
    """Site status from the study's screen_status and the overlap coverage. kind: 'school' or 'health'."""
    st = STUDY[screen]
    pct = ov.get(str(mahalla_id), (None, None))[0 if kind == "school" else 1]
    if st == 2 and pct is not None and pct < MIN_PCT:
        return 3
    return st


def counted(mahalla_id, ov, kind="school"):
    """Share of residents counted (100 when the boundary overlaps nothing)."""
    pct = ov.get(str(mahalla_id), (None, None))[0 if kind == "school" else 1]
    return 100.0 if pct is None else pct
