"""District profiles (/tuman/<code>): official SIAT district series, 2010-2026, plus a mahalla summary.

Inputs
  research/siat/current/raw/sdmx_data_<id>.csv    current SIAT files (kept up to date by research/siat_publish.py)
  web/passport/meta.json, web/passport/warning.json, web/atlas/{names,kids,overlaps}.json  (built earlier)
Output
  web/atlas/districts.json

Every indicator is rebuilt from its components, so a district that the site keys as "a+b" (two SIAT
codes merged in the boundary file) gets sums, ratios of sums or weighted means rather than an average
of rates. Datasets 1905 (housing) and 1907 (school places) were marked "review_required" by the
snapshot audit: they are kept, flagged, and never ranked.
"""
import csv
import json
from pathlib import Path

RAW = Path("research/siat/current/raw")
MAHALLAS = Path("research/siat/mahallas")
OUT = Path("web/atlas")


def _last_year(ds=246):
    """Latest year in the population file: the district series run from 2010 to it."""
    with open(RAW / f"sdmx_data_{ds}.csv", encoding="utf-8-sig") as f:
        head = next(csv.reader(f))
    return max(int(c) for c in head if c.strip().isdigit())


LAST = _last_year()
YEARS = list(range(2010, LAST + 1))

# key, kind, datasets, factor, decimals, direction (+1 higher is better, -1 lower is better, 0 neutral), review
#   sum    : factor * sum(a)
#   ratio  : factor * sum(a) / sum(b)
#   net    : factor * (sum(a) - sum(b)) / sum(c)
#   wmean  : sum(a * w) / sum(w), w = second dataset
INDICATORS = [
    ("population",       "sum",   (246,),            1000,  0, 0, False),
    ("births_rate",      "ratio", (223, 246),        1,     1, 0, False),   # per 1,000 (pop in thousands)
    ("net_migration",    "net",   (238, 239, 246),   1,     1, 1, False),   # per 1,000
    ("age65_share",      "ratio", (1191, 246),       0.1,   1, 0, False),   # % of residents
    ("kids_3_5",         "sum",   (2838,),           1,     0, 0, False),
    ("kids_7_13",        "sum",   (2837,),           1,     0, 0, False),
    ("unemployment",     "wmean", (1875, 554),       1,     1, -1, False),  # % of labour force
    ("employed",         "sum",   (567,),            1000,  0, 0, False),
    ("wage",             "wmean", (500, 567),        1,     0, 1, False),   # soum / month
    ("enterprises_rate", "ratio", (256, 246),        1,     1, 1, False),   # active per 1,000
    ("new_firms_rate",   "ratio", (259, 246),        1,     2, 1, False),   # new per 1,000
    ("doctors_rate",     "ratio", (2846, 246),       10,    1, 1, False),   # per 10,000
    ("beds_rate",        "ratio", (1432, 246),       10000, 1, 1, False),   # per 10,000 (beds in thousands)
    ("outpatient",       "sum",   (1362,),           1,     0, 0, False),
    ("water_share",      "wmean", (2631, 246),       1,     1, 1, False),   # % of dwellings
    ("retail_pc",        "wmean", (2706, 246),       1000,  0, 1, False),   # soum per resident
    ("services_pc",      "wmean", (3414, 246),       1000,  0, 1, False),   # soum per resident
    ("housing_rate",     "ratio", (1905, 246),       1,     2, 1, True),    # m2 commissioned per resident
    ("school_places",    "sum",   (1907,),           1000,  0, 0, True),
]


def load(ds):
    return load_path(RAW / f"sdmx_data_{ds}.csv")


def load_path(path, years=YEARS):
    with open(path, encoding="utf-8-sig") as f:
        rows = {r["Code"]: r for r in csv.DictReader(f)}
    out = {}
    for code, r in rows.items():
        cols = years or [int(c) for c in r if c.strip().isdigit()]
        out[code] = {y: float(r[str(y)]) for y in cols if r.get(str(y)) not in (None, "", "-")}
    return out


def compute(kind, data, factor, codes, year):
    try:
        if kind == "sum":
            return factor * sum(data[0][c][year] for c in codes)
        if kind == "ratio":
            den = sum(data[1][c][year] for c in codes)
            return factor * sum(data[0][c][year] for c in codes) / den if den else None
        if kind == "net":
            den = sum(data[2][c][year] for c in codes)
            return factor * (sum(data[0][c][year] for c in codes) - sum(data[1][c][year] for c in codes)) / den if den else None
        if kind == "wmean":
            w = [data[1][c][year] for c in codes]
            if len(codes) == 1:
                return factor * data[0][codes[0]][year]
            return factor * sum(data[0][c][year] * x for c, x in zip(codes, w)) / sum(w) if sum(w) else None
    except KeyError:
        return None


def series(codes):
    out = []
    for key, kind, ds, factor, dec, _, _ in INDICATORS:
        data = [CACHE[d] for d in ds]
        vals = [compute(kind, data, factor, codes, y) for y in YEARS]
        out.append([None if v is None else round(v, dec) if dec else round(v) for v in vals])
    return out


CACHE = {}


def _as_of():
    """Date of the newest SIAT file in use (research/siat/current/published.json, written by siat_publish.py)."""
    p = RAW.parent / "published.json"
    return json.loads(p.read_text())["published"] if p.exists() else None


def main():
    for spec in INDICATORS:
        for d in spec[2]:
            if d not in CACHE:
                CACHE[d] = load(d)
    meta = json.loads(Path("web/passport/meta.json").read_text())
    names = json.loads((OUT / "names.json").read_text())
    kids = json.loads((OUT / "kids.json").read_text())["rows"]
    overlaps = json.loads((OUT / "overlaps.json").read_text())
    flags = {str(r[0]): r[3] for r in json.loads(Path("web/passport/warning.json").read_text())}
    assert len(names) == len(kids)

    summary = {code: {"n": 0, "sig": [0] * 5, "any": 0, "multi": 0, "ovl": 0, "suspect": 0, "first": None, "top": []} for code in meta["districts"]}
    for (mid, name, code), k in zip(names, kids):
        s = summary[code]
        s["n"] += 1
        s["first"] = s["first"] or str(mid)
        f = flags.get(str(mid), 0)
        bits = [b for b in range(5) if f & (1 << b)]
        for b in bits:
            s["sig"][b] += 1
        s["any"] += bool(bits)
        s["multi"] += len(bits) >= 2
        s["ovl"] += str(mid) in overlaps
        s["suspect"] += k[4]
        if bits:
            s["top"].append([mid, name, f, len(bits)])
    for s in summary.values():
        s["top"] = [r[:3] for r in sorted(s["top"], key=lambda r: (-r[3], r[1]))[:8]]

    # Official number of mahallas per district (SIAT 4620), latest year. Kept up to date by
    # .github/workflows/mahalla-count.yml (research/mahalla_count.py); history in research/siat/mahallas.
    official = load_path(MAHALLAS / "sdmx_data_4620.csv", years=None)
    m_year = max(official["1700"])
    prev = m_year - 1
    for code, s in summary.items():
        s["official"] = round(sum(official[c][m_year] for c in code.split("+")))
        s["official_prev"] = round(sum(official[c].get(prev, 0) for c in code.split("+")))
    # Polygons whose mahalla a council decision abolished or merged away (research/mergers/match.py).
    merged = json.loads((OUT / "mergers.json").read_text()) if (OUT / "mergers.json").exists() else {"sources": {}, "ids": {}}
    name_of = {str(m): (n, c) for m, n, c in names}
    for s in summary.values():
        s["merged"] = []
    for mid, (to, key, entry, fuzzy) in merged["ids"].items():
        n, c = name_of[mid]
        summary[c]["merged"].append([mid, n, to, key, fuzzy])
    for s in summary.values():
        s["merged"].sort(key=lambda r: r[1])
    national_count = round(official["1700"][m_year])
    district_sum = sum(round(v[m_year]) for c, v in official.items() if len(c) == 7 and m_year in v)
    assert 0 < sum(s["official"] for s in summary.values()) <= district_sum <= national_count * 1.02
    history = list(csv.DictReader(open(MAHALLAS / "history.csv", encoding="utf-8")))
    region_codes = {}
    for code, d in meta["districts"].items():
        region_codes.setdefault(d[1], code[:4])
    regions_count = {}
    for key, rc in region_codes.items():
        own = round(official[rc][m_year])
        parts = sum(round(v[m_year]) for c, v in official.items() if len(c) == 7 and c[:4] == rc and m_year in v)
        regions_count[key] = [own, parts]
    (OUT / "mahalla_count.json").write_text(json.dumps({
        "source": "SIAT 4620", "year": m_year, "national": national_count, "district_sum": district_sum,
        "updated": history[-1]["updated_utc"] if history else None, "prev_year": prev,
        "merger_sources": merged["sources"],
        "series": {str(y): round(v) for y, v in sorted(official["1700"].items())},
        "regions": regions_count}, separators=(",", ":")))

    # Official "og'ir" (difficult) districts, PQ-49 of 5 February 2026 (research/official).
    import sys
    sys.path.insert(0, "research/mergers")
    from match import norm
    ogir = set()
    for r in csv.DictReader(open("research/official/ogir_tumanlar_2026.csv", encoding="utf-8")):
        hits = [c for c, d in meta["districts"].items() if d[1] == r["region"] and norm(d[0]) == norm(r["district"]) and "shah" not in d[0].lower()]
        assert len(hits) == 1, r
        ogir.add(hits[0])
    assert len(ogir) == 37
    for code, s in summary.items():
        s["ogir"] = int(code in ogir)
    (OUT / "official_flags.json").write_text(json.dumps({
        "ogir_districts": sorted(ogir),
        "ogir_source": {"number": "PQ-49", "date": "2026-02-05", "url": "https://lex.uz/uz/docs/-8038302",
                        "mahallas": 903, "districts": 37}}, separators=(",", ":")))

    region_code = {}
    for code, d in meta["districts"].items():
        region_code.setdefault(d[1], code[:4])
    districts = {code: {"s": series(code.split("+")), "m": summary[code]} for code in meta["districts"]}
    # Stage 13.7: OpenStreetMap primary-care points vs official outpatient facilities (research/health_accessibility).
    with open("research/health_accessibility/district_completeness.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            districts[r["district_code"]]["m"]["health"] = [int(r["osm_primary_care_points"]), int(float(r["official_outpatient_facilities"])) if r["official_outpatient_facilities"] else None,
                                                             float(r["primary_care_mapped_pct"]) if r["primary_care_mapped_pct"] else None,
                                                             r["official_year"] or None]  # mapped points, official count, ratio %, official year
    regions = {key: series([rc]) for key, rc in region_code.items()}
    national = series(["1700"])

    # Checks: every district has a population series; districts add up to the national total.
    pop = [d["s"][0][YEARS.index(2025)] for d in districts.values()]
    assert all(pop), "district without 2025 population"
    total = national[0][YEARS.index(2025)]
    assert abs(sum(pop) - total) < 0.01 * total, (sum(pop), total)
    assert sum(s["n"] for s in summary.values()) == len(names)
    assert len(regions) == 14

    # Population projection 2027-2035 (population.py: official to 2026, then UN WPP 2024-based).
    import population as POP
    pops = POP.build()
    PY = list(range(LAST + 1, 2036))
    proj = {"years": PY, "source": f"UN World Population Prospects 2024 (medium variant) national growth; districts follow their official {POP.TREND[0]}-{LAST} share trend",
            "national": [round(pops["1700"][y]) for y in PY],
            "regions": {k: [round(pops[rc][y]) for y in PY] for k, rc in region_code.items()},
            "districts": {c: [round(POP.code_series(pops, c)[y]) for y in PY] for c in meta["districts"]}}
    assert abs(round(pops["1700"][LAST]) - national[0][YEARS.index(LAST)]) < 1000

    (OUT / "districts.json").write_text(json.dumps({
        "source": "SIAT (stat.uz)", "as_of": _as_of(),
        "years": YEARS,
        "ind": [{"key": k, "dec": dec, "dir": dr, "review": rv, "ds": list(ds)} for k, _, ds, _, dec, dr, rv in INDICATORS],
        "national": national, "regions": regions, "districts": districts,
        "proj": proj,
    }, ensure_ascii=False, separators=(",", ":")))
    print("districts.json:", len(districts), "districts,", (OUT / "districts.json").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
