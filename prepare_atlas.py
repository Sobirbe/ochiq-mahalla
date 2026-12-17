"""Build the national map explorer files from the district boundaries and passports.

Outputs (web/atlas/):
  shapes.json  simplified mahalla polygons, quantised to 1e-4 degrees and delta-encoded
  values.json  every map layer as one array aligned with shapes.json ids
Run after prepare_boundaries.py and prepare_passports.py. Standard library only.
"""
import csv
ROUTE_OK = 80  # % of modelled population with computable routes (Stage 13 routing-data audit)
import json
from pathlib import Path

TOL = 0.0003   # Douglas-Peucker tolerance in degrees (~30 m)
TOL_LO = 0.002  # coarse shapes drawn first on slow connections (~200 m)
Q = 10_000     # coordinate quantisation (1e-4 degrees, ~10 m)
OUT = Path("web/atlas")


def simplify(points, tol):
    """Iterative Douglas-Peucker on a closed ring; keeps first and last points."""
    if len(points) < 5:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    tol2 = tol * tol
    while stack:
        a, b = stack.pop()
        ax, ay = points[a]
        bx, by = points[b]
        dx, dy = bx - ax, by - ay
        den = dx * dx + dy * dy
        best, idx = -1.0, -1
        for i in range(a + 1, b):
            px, py = points[i]
            if den == 0:
                d = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = ((px - ax) * dx + (py - ay) * dy) / den
                t = 0 if t < 0 else 1 if t > 1 else t
                d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d > best:
                best, idx = d, i
        if best > tol2:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(points, keep) if k]


def ring_area(ring):
    return abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]))) / 2


def encode(ring):
    """Simplify, quantise, drop repeats, delta-encode. None if the ring collapses."""
    pts = simplify([(x, y) for x, y, *_ in ring], TOL)
    q = []
    for x, y in pts:
        p = (round(x * Q), round(y * Q))
        if not q or p != q[-1]:
            q.append(p)
    if len(q) > 1 and q[0] == q[-1]:
        q.pop()
    if len(q) < 3:
        # Tiny mahallas still need a visible shape: keep a quantised bounding triangle.
        xs = [round(x * Q) for x, y, *_ in ring]
        ys = [round(y * Q) for x, y, *_ in ring]
        q = [(min(xs), min(ys)), (max(xs), min(ys)), (max(xs), max(ys)), (min(xs), max(ys))]
        q = list(dict.fromkeys(q))
        if len(q) < 3:
            return None
    flat = [q[0][0], q[0][1]]
    for (x0, y0), (x1, y1) in zip(q, q[1:]):
        flat += [x1 - x0, y1 - y0]
    return flat, ring_area(q)


def shapes(tol=None):
    global TOL
    keep, TOL = TOL, tol or TOL
    try:
        return _shapes()
    finally:
        TOL = keep


def _shapes():
    ids, geoms = [], []
    for path in sorted(Path("web/boundaries").glob("*.json")):
        if path.name == "extents.json":
            continue
        for feature in json.loads(path.read_text())["features"]:
            g = feature["geometry"]
            polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
            out = []
            for poly in polys:
                outer = encode(poly[0])
                if not outer:
                    continue
                rings = [outer[0]]
                for hole in poly[1:]:
                    h = encode(hole)
                    if h and h[1] > 4:  # holes under ~0.04 km² vanish at map scale
                        rings.append(h[0])
                out.append((outer[1], rings))
            assert out, feature["properties"]["id"]
            # Keep the main part plus any part at least 2% of it: drops slivers, keeps exclaves.
            out.sort(key=lambda p: -p[0])
            out = [rings for area, rings in out if area >= out[0][0] * 0.02]
            ids.append(feature["properties"]["id"])
            geoms.append(out)
    return ids, geoms


def sig(v, digits=4):
    """Round to significant digits so the values file stays small."""
    if v is None:
        return None
    if v == 0:
        return 0
    from math import floor, log10
    r = round(v, max(0, digits - 1 - floor(log10(abs(v)))))
    return int(r) if r == int(r) and abs(r) >= 1 else r


def values(ids):
    meta = json.loads(Path("web/passport/meta.json").read_text())
    rows = {}
    for code in meta["districts"]:
        d = json.loads(Path(f"web/passport/d/{code.replace('+', '_')}.json").read_text())
        for mid, row in d["mahallas"].items():
            rows[mid] = (code, row)
    assert set(rows) == set(ids)
    n_ind = len(meta["indicators"])
    out = {"version": meta["version"], "ids": ids, "name": [], "dist": [], "area": [], "flags": [], "scale": [],
           "ind": [[] for _ in range(n_ind)], "svc": [[] for _ in meta["services"]], "svc_st": [[] for _ in meta["services"]], "edu": [[], []], "hmap": [],
           "hist": {h["key"]: [[] for _ in h["years"]] for h in meta["history"]},
           "wp": [[] for _ in range(21)]}
    hist_keys = [h["key"] for h in meta["history"]]
    for mid in ids:
        code, row = rows[mid]
        name, vals, states, hist, scale, area, repaired, flags, pct, peers, svc, wp, edu, health = row
        out["hmap"].append(health[5])  # Stage 13.7: district health-facility map completeness, %
        for k in (0, 1):  # Stage 13.6: % of children 7-13 within 1 km / 2 km of a school, only where the routing check passed
            out["edu"][k].append(None if edu[4] != 2 or edu[k] is None else round(edu[k], 2))
        out["name"].append(name)
        out["dist"].append(code)
        out["area"].append(sig(area, 3))
        out["flags"].append(flags)
        out["scale"].append(scale)
        for i, v in enumerate(vals):
            out["ind"][i].append(sig(v) if states[i] == 0 else None)
        for j, s in enumerate(svc):
            # Routing-data check (Stage 13 audit): a result is shown only when routes could be computed for
            # at least ROUTE_OK % of the mahalla's modelled population. State: 0 no estimate, 1 estimate
            # below the coverage check (hidden), 2 passed. A passed 0 is a modelled zero, not proof of absence.
            st = 0 if not s or s[1] is None or s[2] is None else (2 if s[2] >= ROUTE_OK else 1)
            out["svc_st"][j].append(st)
            out["svc"][j].append(s[1] if st == 2 else None)  # share of routable homes within the access threshold
        for k, series in zip(hist_keys, hist):
            for y, v in enumerate(series or [None] * len(out["hist"][k])):
                out["hist"][k][y].append(sig(v))
        for y in range(21):  # 2015-2035: official to 2026, projection after (population.py)
            out["wp"][y].append(round(wp[y]) if wp and wp[y] is not None else None)
    return out


def main():
    OUT.mkdir(exist_ok=True)
    ids, geoms = shapes()
    assert len(ids) == len(set(ids)) == 9471, len(ids)
    (OUT / "shapes.json").write_text(json.dumps({"q": Q, "ids": ids, "g": geoms}, separators=(",", ":")))
    print(f"shapes: {len(ids)} mahallas, {(OUT / 'shapes.json').stat().st_size / 1e6:.2f} MB")
    v = values(ids)
    hero(v, geoms)
    kid_rows = kids(v, geoms)
    v["kids"] = [r[0] for r in kid_rows]
    v["kids_flag"] = [r[4] for r in kid_rows]
    assert sum(1 for f in v["flags"] if f & 1) == 914 and sum(1 for f in v["flags"] if f & 2) == 572
    assert sum(x is not None for x in v["wp"][0]) > 9000
    (OUT / "values.json").write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")))
    # Small index for search and per-region totals on the early-warning and comparison pages.
    names = [[i, n, d] for i, n, d in zip(v["ids"], v["name"], v["dist"])]
    (OUT / "names.json").write_text(json.dumps(names, ensure_ascii=False, separators=(",", ":")))
    # Boundary overlaps (research/boundary_audit): per mahalla, the overlapping mahallas and the share
    # of the smaller polygon they share. Shown as a warning on passports and map cards.
    meta = json.loads(Path("web/passport/meta.json").read_text())
    where = {i: (n, d) for i, n, d in zip(v["ids"], v["name"], v["dist"])}
    overlaps = {}
    for share, a, b in json.loads(Path("research/boundary_audit/overlaps.json").read_text()):
        assert a in where and b in where, (a, b)
        for x, y in ((a, b), (b, a)):
            overlaps.setdefault(x, []).append([y, where[y][0], meta["districts"][where[y][1]][0], round(share * 100)])
    (OUT / "overlaps.json").write_text(json.dumps(overlaps, ensure_ascii=False, separators=(",", ":")))
    split(v, meta)
    ids_lo, geoms_lo = shapes(TOL_LO)
    assert ids_lo == ids
    (OUT / "shapes_lo.json").write_text(json.dumps({"q": Q, "ids": ids, "g": geoms_lo}, separators=(",", ":")))


def split(v, meta):
    """The map loads a small core file plus only the layer on screen (web/atlas/l/*.json).
    Annual series are stored as year-to-year differences, which compress far better."""
    dump = lambda path, obj: (OUT / path).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
    (OUT / "l").mkdir(exist_ok=True)
    dump("core.json", {k: v[k] for k in ("version", "ids", "name", "dist", "area", "flags", "kids", "kids_flag", "scale")})
    for key, col in zip((x["key"] for x in meta["indicators"]), v["ind"]):
        dump(f"l/ind_{key}.json", col)
    for key, col, st in zip(meta["services"], v["svc"], v["svc_st"]):
        dump(f"l/svc_{key}.json", col)
        dump(f"l/svcst_{key}.json", st)
    dump("l/edu_school_1km.json", v["edu"][0])
    dump("l/edu_school_2km.json", v["edu"][1])
    dump("l/health_map.json", v["hmap"])
    def delta(series):
        """Each value relative to the column's last known value (stored in full when there is none)."""
        last, out = [None] * len(series[0]), []
        for year in series:
            row = []
            for k, x in enumerate(year):
                row.append(None if x is None else x if last[k] is None else round(x - last[k], 6))
                if x is not None:
                    last[k] = x
            out.append(row)
        return out

    def undelta(d):
        last, out = [None] * len(d[0]), []
        for year in d:
            row = []
            for k, x in enumerate(year):
                val = None if x is None else x if last[k] is None else last[k] + x
                row.append(val)
                if val is not None:
                    last[k] = val
            out.append(row)
        return out

    def checked(series):
        d = delta(series)
        for got, want in zip(undelta(d), series):
            assert all((a is None) == (b is None) and (a is None or abs(a - b) < 1e-4) for a, b in zip(got, want))
        return d

    for key, series in v["hist"].items():
        dump(f"l/hist_{key}.json", checked(series))
    dump("l/wp.json", checked(v["wp"]))


def hero_raster(rasters, colours, W, H, out_w=1000):
    """The same picture as a WebP (Dec 2026 review): a 370 KB SVG with 9,000+ shapes kept the home page map blank for
    seconds on phones; the raster is a fraction of the size and is preloaded with the page. Drawn at twice the size
    and scaled down for smooth edges; transparent background."""
    from PIL import Image, ImageDraw
    k = 2 * out_w / W
    img = Image.new("RGBA", (round(W * k), round(H * k)), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for col, polys in zip(colours, rasters):
        for q in polys:
            draw.polygon([(x * k, y * k) for x, y in q], fill=col, outline=col)
    img = img.resize((out_w, round(H * out_w / W)), Image.LANCZOS)
    img.save(OUT / "hero.webp", "WEBP", quality=82, method=6)


HERO_RAMP = ["#DCE6EC", "#A9C6DA", "#6D9FC4", "#3A73A8", "#1B4479"]  # light to dark on the paper home page (same order as insight.js HERO_RAMP)


def hero(v, geoms):
    """Home page picture: every mahalla, coloured by population density (conditional 2026 estimate
    / area) in five quantile classes, one SVG path per class. Coarse on purpose (~400 m)."""
    meta = json.loads(Path("web/passport/meta.json").read_text())
    cond = v["ind"][[x["key"] for x in meta["indicators"]].index("population_2026_conditional")]
    dens = [None if c is None or not a else c / a for c, a in zip(cond, v["area"])]
    vals = sorted(d for d in dens if d is not None)
    breaks = [vals[len(vals) * k // 5] for k in range(1, 5)]
    W, lon0, lat1, kx = 1000, 55.9, 45.65, 0.755  # cos(41°) keeps shapes in proportion
    sx = W / ((73.2 - lon0) * kx)
    H = round((lat1 - 37.15) * sx)
    paths = [[] for _ in range(6)]
    rasters = [[] for _ in range(6)]
    for i, polys in enumerate(geoms):
        d = dens[i]
        c = 5 if d is None else sum(d >= b for b in breaks)
        for rings in polys:
            flat = rings[0]
            x, y, pts = flat[0], flat[1], []
            for k in range(0, len(flat), 2):
                if k:
                    x += flat[k]; y += flat[k + 1]
                pts.append(((x / Q - lon0) * kx * sx, (lat1 - y / Q) * sx))
            pts = simplify(pts, 0.6)
            q = []
            for px, py in pts:
                p = (round(px * 2) / 2, round(py * 2) / 2)
                if not q or p != q[-1]:
                    q.append(p)
            if len(q) < 3:
                continue
            seg = [f"M{q[0][0]:g} {q[0][1]:g}"] + [f"l{b[0] - a[0]:g} {b[1] - a[1]:g}" for a, b in zip(q, q[1:])]
            paths[c].append("".join(seg) + "z")
            rasters[c].append(q)
    colours = HERO_RAMP + ["#E4DFD2"]
    body = "".join(f'<path fill="{col}" stroke="{col}" d="{"".join(p)}"/>' for col, p in zip(colours, paths) if p)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" '
           f'aria-label="Map of Uzbekistan mahallas by population density">'
           f'<g stroke-width="0.3" stroke-linejoin="round">{body}</g></svg>')
    (OUT / "hero.svg").write_text(svg)
    hero_raster(rasters, colours, W, H)
    (OUT / "hero.json").write_text(json.dumps({"breaks": [round(b) for b in breaks]}))


# Official SIAT files (research/siat/current, kept up to date by research/siat_publish.py): children aged 3-5
# by district (dataset 2838, latest year) and regional preschool coverage (767), enrolment (1413) and places (1420).
SIAT = Path("research/siat/current/raw")
MODEL_YEAR = 2026  # year of the Stage 13.4 allocation models in research/kids_models
SUSPECT = 25_000


def siat(dataset):
    import csv
    with open(SIAT / f"sdmx_data_{dataset}.csv", encoding="utf-8-sig") as f:
        return {r["Code"]: r for r in csv.DictReader(f)}


def latest(rows):
    """Latest year with a value for the whole country."""
    return max(y for y in rows["1700"] if y.isdigit() and rows["1700"][y].strip())


def kids(v, geoms):
    """Kindergarten page: children aged 3-5 per mahalla = the district's official SIAT count (2026)
    x the mahalla's share of the district's conditional 2026 population; Stage 8 kindergarten
    walking access (experimental); a rough centre point. Mahallas whose conditional population is
    above SUSPECT are flagged as implausible for a single mahalla."""
    meta = json.loads(Path("web/passport/meta.json").read_text())
    pop = v["ind"][[x["key"] for x in meta["indicators"]].index("population_2026_conditional")]
    age = siat(2838)
    year = latest(age)
    district_kids = {code: sum(float(age[c][year]) for c in code.split("+")) for code in meta["districts"]}
    district_pop = {}
    for code, p in zip(v["dist"], pop):
        district_pop[code] = district_pop.get(code, 0) + (p or 0)
    j = meta["services"].index("kindergarten")
    rows = []
    for i, polys in enumerate(geoms):
        ring = polys[0][0]
        x, y, xs, ys = ring[0], ring[1], [], []
        for k in range(0, len(ring), 2):
            if k:
                x += ring[k]; y += ring[k + 1]
            xs.append(x); ys.append(y)
        lon, lat = (min(xs) + max(xs)) / 2 / Q, (min(ys) + max(ys)) / 2 / Q
        code = v["dist"][i]
        children = None if pop[i] is None or not district_pop[code] else round(district_kids[code] * pop[i] / district_pop[code])
        rows.append([children, v["svc"][j][i], round(lat, 4), round(lon, 4), int(pop[i] is not None and pop[i] > SUSPECT)])
    # Stage 13.4: the same official counts allocated by three weights (research/kids_models; held districts
    # completed by the Stage 13.5 repair, research/kids_models/repair.py). Rows get
    # [min, max, number of methods] across the available methods; the shown figure is the SOATO method.
    with open("research/kids_models/mahalla_age_3_5_models_repaired.csv", encoding="utf-8") as f:  # Stage 13.5 repair.py
        models = {int(r["mahalla_id"]): [int(r[k]) for k in ("soato_2026", "worldpop_2025", "ghsl_2025") if r[k] != ""] for r in csv.DictReader(f)}
    for i, row in enumerate(rows):
        m = models.get(int(v["ids"][i]), [])
        if int(year) != MODEL_YEAR:
            m = m[:1]  # the method range belongs to the model year; a newer official count stands alone
        assert int(year) != MODEL_YEAR or not m or row[0] is None or abs(m[0] - row[0]) <= 1, v["ids"][i]
        row += [min(m), max(m), len(m)] if len(m) > 1 else [None, None, len(m)]
        row.append(v["svc_st"][j][i])  # [8] kindergarten routing check: 0 none, 1 below, 2 passed
    national = float(age["1700"][year])
    assert abs(sum(r[0] for r in rows if r[0] is not None) - national) < 0.002 * national
    assert sum(r[4] for r in rows) < 100
    # Regional preschool coverage (% of children 3-7), enrolment and places: official SIAT series.
    region_of = {code[:4]: d[1] for code, d in meta["districts"].items()}
    cov, enr, plc = siat(767), siat(1413), siat(1420)
    years = [y for y in cov["1700"] if y.isdigit()]
    ey = min(latest(enr), latest(plc))
    series = lambda d, c: [float(d[c][y]) if d[c].get(y) else None for y in years]
    regions = {region_of[c]: {"coverage": series(cov, c), "enrolment": float(enr[c][ey]), "places": float(plc[c][ey])}
               for c in cov if len(c) == 4 and c in region_of}
    assert len(regions) == 14
    (OUT / "kids.json").write_text(json.dumps({
        "total": round(national), "age": "3-5", "year": int(year), "enrol_year": int(ey), "suspect": SUSPECT, "years": [int(y) for y in years],
        "national": series(cov, "1700"), "regions": regions, "rows": rows}, separators=(",", ":")))
    return rows


if __name__ == "__main__":
    main()
