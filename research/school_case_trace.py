"""Trace walking access to school for chosen mahallas, cell by cell (diagnostic; not part of the site build).

Reruns the Stage 13.6 method (research/education_accessibility.py) in a window around each mahalla so a
surprising result can be explained: where children live inside the boundary (WorldPop 2026 100 m cells), how
far each cell is from the nearest mapped school in a straight line (any school, inside or outside the boundary),
how far by the OpenStreetMap walking network, and how each school point was connected to the network.

Same inputs and rules as the study: the same pinned SOATO boundaries, WorldPop R2025A age bands (7-13 proxy =
3/5 of ages 5-9 + 4/5 of ages 10-14), the same walkable-way filter, the 250 m connector limit, school
connection at the nearest road segment and nearest node (whichever is shorter). Routes may end at any school,
so schools across the mahalla boundary count. Cells covered by two polygons are excluded, as in the study.

Usage: python3 research/school_case_trace.py ID [ID ...]   (writes case_trace/<id>.json and case_trace/README.md)
       python3 research/school_case_trace.py --coverage        (every mahalla in research/boundary_audit/overlaps.json:
         how much of its child proxy (ages 7-13) and population lies in cells it shares with another polygon, which
         the studies leave out; writes case_trace/overlap_exclusion.csv)
"""
import csv, gzip, base64, json, math, pathlib, sys, urllib.request, zipfile, hashlib
import numpy as np, osmium, rasterio, shapely
from rasterio.windows import from_bounds
from rasterio.features import rasterize
from shapely.geometry import shape, Point, box
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

R = 6371008.8
LIMIT = 250.
PAD = 0.07   # ~6-7 km around the mahalla: the nearest school and the network to it lie inside the window
OUT = pathlib.Path("case_trace"); OUT.mkdir(exist_ok=True)
TMP = pathlib.Path("inputs"); TMP.mkdir(exist_ok=True)
REV = "57b7cf0b79360e37fc6e34567146b7955b1263f9"
WP = "https://data.worldpop.org/GIS/AgeSex_structures/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/"
NAMES = [f"uzb_{s}_{a}_2026_CN_100m_R2025A_v1.tif" for a in ("05", "10") for s in ("m", "f")]


def get(name, url):
    p = TMP / name
    if not p.exists():
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "OchiqMahalla case trace"}), timeout=120) as r, p.open("wb") as f:
            while True:
                b = r.read(1 << 20)
                if not b:
                    break
                f.write(b)
    return p


def xyz(lon, lat):
    lo, la = np.radians(lon), np.radians(lat); cl = np.cos(la)
    return R * np.column_stack((cl * np.cos(lo), cl * np.sin(lo), np.sin(la)))


def arc(ch):
    return 2 * R * np.arcsin(np.clip(np.asarray(ch) / (2 * R), 0, 1))


def coverage():
    """Child proxy and population counted vs left out because the cell is covered by two or more polygons."""
    pairs = json.loads(pathlib.Path("research/boundary_audit/overlaps.json").read_text())
    ids = sorted({x for p in pairs for x in p[1:]}, key=int)
    paths = {n: get(n, WP + n) for n in NAMES}
    tot = "uzb_pop_2026_CN_100m_R2025A_v1.tif"
    paths[tot] = get(tot, "https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2026/UZB/v1/100m/constrained/" + tot)
    bz = get("boundaries.zip", f"https://codeload.github.com/pdlpad/SOATO/zip/{REV}")
    polys = {}
    with zipfile.ZipFile(bz) as z:
        for p in z.namelist():
            if "/data/polygons/" in p and p.endswith(".geojson"):
                for f in json.loads(z.read(p))["features"]:
                    g = shape(f["geometry"])
                    polys[str(f["properties"]["mahalla_id"])] = g if g.is_valid else shapely.make_valid(g)
    all_ids = list(polys); tree_p = shapely.STRtree([polys[i] for i in all_ids])
    src = {n: rasterio.open(p) for n, p in paths.items()}
    ref = src[NAMES[0]]
    rows = []
    for mid in ids:
        g = polys[mid]
        win = from_bounds(*g.bounds, transform=ref.transform).round_offsets().round_lengths()
        win = rasterio.windows.Window(win.col_off - 1, win.row_off - 1, win.width + 2, win.height + 2)
        tr = rasterio.windows.transform(win, ref.transform)
        def band(n):
            b = src[n].read(1, window=win, masked=True)
            return np.where(np.ma.getmaskarray(b) | ~np.isfinite(np.asarray(b.data, dtype=float)), 0., np.maximum(0., np.asarray(b.data, dtype=float)))
        v = [band(n) for n in NAMES]
        child = .6 * (v[0] + v[1]) + .8 * (v[2] + v[3]); pop = band(tot)
        near = [all_ids[i] for i in tree_p.query(g, predicate="intersects")]
        cover = rasterize([(polys[i], 1) for i in near], out_shape=child.shape, transform=tr, fill=0, dtype="uint16", merge_alg=rasterio.enums.MergeAlg.add)
        mine = rasterize([(g, 1)], out_shape=child.shape, transform=tr, fill=0, dtype="uint8") == 1
        row = [mid]
        for grid in (child, pop):
            kept, out = float(grid[mine & (cover == 1)].sum()), float(grid[mine & (cover > 1)].sum())
            row += [round(kept, 1), round(out, 1), round(100 * kept / (kept + out), 1) if kept + out > 0 else ""]
        rows.append(row)
    with (OUT / "overlap_exclusion.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["mahalla_id", "child_proxy_counted", "child_proxy_overlap_excluded", "child_counted_pct",
                    "population_counted", "population_overlap_excluded", "population_counted_pct"])
        w.writerows(rows)
    low = sum(1 for r in rows if r[3] != "" and r[3] < 80)
    (OUT / "overlap_exclusion.md").write_text(f"# Boundary-overlap exclusion\n\n{len(rows)} mahallas in overlapping pairs; {low} have under 80% of their child proxy counted.\n")
    print(len(rows), "mahallas;", low, "below 80% of child proxy counted")


def main(ids):
    paths = {n: get(n, WP + n) for n in NAMES}
    pbf = get("uzbekistan.osm.pbf", "https://download.geofabrik.de/asia/uzbekistan-latest.osm.pbf")
    bz = get("boundaries.zip", f"https://codeload.github.com/pdlpad/SOATO/zip/{REV}")
    polys, names = {}, {}
    with zipfile.ZipFile(bz) as z:
        for p in z.namelist():
            if "/data/polygons/" in p and p.endswith(".geojson"):
                for f in json.loads(z.read(p))["features"]:
                    g = shape(f["geometry"])
                    if not g.is_valid:
                        g = shapely.make_valid(g)
                    polys[str(f["properties"]["mahalla_id"])] = g
                    names[str(f["properties"]["mahalla_id"])] = f["properties"].get("mahalla_name") or f["properties"].get("name")
    all_ids = list(polys); tree_p = shapely.STRtree([polys[i] for i in all_ids])
    schools = json.loads(gzip.decompress(base64.b64decode(pathlib.Path("web/giga-profiles.b64").read_bytes())))
    sch = []
    for r in schools:
        x, y = float(r[0]), float(r[1])
        lon, lat = (x, y) if x > 50 else (y, x)
        sch.append((lon, lat, r[2]))
    bounds = [polys[i].bounds for i in ids]
    W = box(min(b[0] for b in bounds) - PAD, min(b[1] for b in bounds) - PAD, max(b[2] for b in bounds) + PAD, max(b[3] for b in bounds) + PAD)
    allowed = set("trunk primary secondary tertiary unclassified residential living_street service pedestrian track footway path steps cycleway trunk_link primary_link secondary_link tertiary_link road".split())
    deny = {"no", "private", "customers", "delivery", "permit", "use_sidepath"}; yes = {"yes", "designated", "permissive", "official"}
    x0, y0, x1, y1 = W.bounds

    class Roads(osmium.SimpleHandler):
        def __init__(s):
            super().__init__(); s.nodes = {}; s.lon = []; s.lat = []; s.a = []; s.b = []; s.blocked = set()
        def node(s, n):
            if n.tags.get("foot") in deny or (n.tags.get("access") in deny and n.tags.get("foot") not in yes):
                s.blocked.add(n.id)
        def way(s, w):
            t = w.tags
            if t.get("highway") not in allowed or t.get("area") == "yes":
                return
            if t.get("foot") in deny or (t.get("access") in deny and t.get("foot") not in yes):
                return
            if t.get("motorroad") == "yes" and t.get("foot") not in yes:
                return
            prev = None
            for n in w.nodes:
                if n.ref in s.blocked or not n.location.valid() or not (x0 <= n.lon <= x1 and y0 <= n.lat <= y1):
                    prev = None; continue
                j = s.nodes.get(n.ref)
                if j is None:
                    j = len(s.lon); s.nodes[n.ref] = j; s.lon.append(n.lon); s.lat.append(n.lat)
                if prev is not None and prev != j:
                    s.a.append(min(prev, j)); s.b.append(max(prev, j))
                prev = j
    road = Roads(); road.apply_file(str(pbf), locations=True, idx="flex_mem")
    nodes = xyz(np.array(road.lon), np.array(road.lat)); N = len(nodes)
    a, b = np.array(road.a), np.array(road.b)
    length = np.maximum(1e-4, arc(np.linalg.norm(nodes[a] - nodes[b], axis=1)))
    graph = coo_matrix((np.r_[length, length], (np.r_[a, b], np.r_[b, a])), shape=(N, N)).tocsr()
    tree = cKDTree(nodes)
    win_s = [s for s in sch if x0 <= s[0] <= x1 and y0 <= s[1] <= y1]
    sx = xyz(np.array([s[0] for s in win_s]), np.array([s[1] for s in win_s]))
    stree = cKDTree(sx)
    # Connect each school as in the study: nearest point on a segment around the 12 nearest nodes, or the nearest node.
    source, conn = {}, []
    dk, nk = tree.query(sx, k=12)
    ip, ix_ = graph.indptr, graph.indices
    for f in range(len(sx)):
        P = sx[f]; best = None
        for nd in nk[f]:
            A = nodes[nd]
            for nb in ix_[ip[nd]:ip[nd + 1]]:
                AB = nodes[nb] - A; L2 = float(AB @ AB)
                t = 0. if L2 == 0 else min(1., max(0., float((P - A) @ AB) / L2)); d = float(np.linalg.norm(P - (A + t * AB)))
                if best is None or d < best[0]:
                    best = (d, int(nd), int(nb), t, math.sqrt(L2))
        dn = float(arc(dk[f][0]))
        seg = best[0] if best else math.inf
        if best and seg <= LIMIT:
            d, a_, b_, t, L = best
            source[a_] = min(d + t * L, source.get(a_, math.inf)); source[b_] = min(d + (1 - t) * L, source.get(b_, math.inf))
        if dn <= LIMIT:
            source[int(nk[f][0])] = min(dn, source.get(int(nk[f][0]), math.inf))
        conn.append(dict(segment_m=round(seg, 1), node_m=round(dn, 1), connected=min(seg, dn) <= LIMIT))
    rr, cc = graph.nonzero()
    ext = coo_matrix((np.r_[graph[rr, cc].A1, np.maximum(1e-5, list(source.values()))], (np.r_[rr, np.full(len(source), N)], np.r_[cc, list(source)])), shape=(N + 1, N + 1)).tocsr()
    route = dijkstra(ext, directed=True, indices=N)[:N]
    report = {}
    with rasterio.open(paths[NAMES[0]]) as ref:
        for mid in ids:
            g = polys[mid]
            win = from_bounds(*g.bounds, transform=ref.transform).round_offsets().round_lengths()
            win = rasterio.windows.Window(win.col_off - 1, win.row_off - 1, win.width + 2, win.height + 2)
            vals = []
            for n in NAMES:
                with rasterio.open(paths[n]) as s:
                    band = s.read(1, window=win, masked=True)
                    vals.append(np.where(np.ma.getmaskarray(band), 0., np.asarray(band.data, dtype=float)))
            child = .6 * (vals[0] + vals[1]) + .8 * (vals[2] + vals[3])
            tr = rasterio.windows.transform(win, ref.transform)
            near = [all_ids[i] for i in tree_p.query(g, predicate="intersects")]
            cover = rasterize([(polys[i], 1) for i in near], out_shape=child.shape, transform=tr, fill=0, dtype="uint16", merge_alg=rasterio.enums.MergeAlg.add)
            mine = rasterize([(g, 1)], out_shape=child.shape, transform=tr, fill=0, dtype="uint8")
            r_, c_ = np.where((child > 0) & (mine == 1) & (cover == 1))
            w = child[r_, c_]
            lon = tr.c + (c_ + .5) * tr.a; lat = tr.f + (r_ + .5) * tr.e
            cx = xyz(lon, lat)
            straight, si = stree.query(cx); straight = arc(straight)
            off, nd = tree.query(cx); off = arc(off)
            routed = route[nd] + off
            ok = (off <= LIMIT) & np.isfinite(routed)
            W_ = float(w.sum())
            def share(mask):
                return None if W_ <= 0 else round(100 * float(w[mask].sum()) / W_, 3)
            def rshare(mask):
                d = float(w[ok].sum()); return None if d <= 0 else round(100 * float(w[ok & mask].sum()) / d, 3)
            excluded = float(child[(child > 0) & (mine == 1) & (cover > 1)].sum())
            inside = [k for k, s in enumerate(win_s) if g.contains(Point(s[0], s[1]))]
            inside_rows = []
            for k in inside:
                d_cells = arc(np.linalg.norm(cx - sx[k], axis=1)) if len(cx) else np.array([])
                within = d_cells <= 1000
                inside_rows.append(dict(name=win_s[k][2], lon=round(win_s[k][0], 6), lat=round(win_s[k][1], 6), **conn[k],
                    children_within_1km_straight=round(float(w[within].sum()), 1),
                    nearest_occupied_cell_m=round(float(d_cells.min()), 0) if len(d_cells) else None,
                    routed_m_for_those_children_median=round(float(np.median(routed[within & ok])), 0) if (within & ok).any() else None))
            nearest = sorted({int(i) for i in si}, key=lambda i: float(arc(np.linalg.norm(sx[i] - cx.mean(axis=0)))))[:3] if len(cx) else []
            wm = lambda v: round(float(np.average(v, weights=w)), 0) if W_ > 0 else None
            report[mid] = dict(
                mahalla_id=mid, name=names.get(mid), area_km2=round(g.area * 111.32 ** 2 * math.cos(math.radians(g.centroid.y)), 3),
                occupied_cells=int(len(w)), child_proxy=round(W_, 1), child_proxy_in_overlapping_cells_excluded=round(excluded, 1),
                routed_share_pct=share(ok), straight_within_1000_pct=share(straight <= 1000), straight_within_2000_pct=share(straight <= 2000),
                network_within_1000_routed_pct=rshare(routed <= 1000), network_within_2000_routed_pct=rshare(routed <= 2000),
                mean_straight_m=wm(straight), mean_routed_m=round(float(np.average(routed[ok], weights=w[ok])), 0) if ok.any() else None,
                min_straight_m=round(float(straight.min()), 0) if len(w) else None,
                detour_ratio_median=round(float(np.median(routed[ok] / np.maximum(straight[ok], 1))), 2) if ok.any() else None,
                schools_inside=inside_rows,
                nearest_schools=[dict(name=win_s[i][2], inside=bool(g.contains(Point(win_s[i][0], win_s[i][1]))), straight_to_boundary_m=round(Point(win_s[i][0], win_s[i][1]).distance(g) * 111320 * math.cos(math.radians(g.centroid.y)), 0), **conn[i]) for i in nearest])
            (OUT / f"{mid}.json").write_text(json.dumps(report[mid], ensure_ascii=False, indent=1))
    lines = ["# School access case trace", "", f"Boundaries SOATO {REV[:12]}; WorldPop R2025A 2026; OpenStreetMap (Geofabrik) extract of the run; Giga schools (web/giga-profiles.b64).", "",
             "| ID | Mahalla | Child proxy | Routed % | Straight ≤1 km % | Routed ≤1 km % | Routed ≤2 km % | Mean straight m | Mean routed m | Schools inside |", "|---|---|---|---|---|---|---|---|---|---|"]
    for mid, r in report.items():
        lines.append(f"| {mid} | {r['name']} | {r['child_proxy']} | {r['routed_share_pct']} | {r['straight_within_1000_pct']} | {r['network_within_1000_routed_pct']} | {r['network_within_2000_routed_pct']} | {r['mean_straight_m']} | {r['mean_routed_m']} | {len(r['schools_inside'])} |")
    (OUT / "README.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    coverage() if sys.argv[1:] == ["--coverage"] else main(sys.argv[1:])
