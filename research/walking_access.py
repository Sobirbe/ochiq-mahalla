"""Phase 5.4: national walking-time accessibility to mapped services (offline, quarterly).

Modelled network walking minutes at an assumed 5 km/h from each mahalla's
population-weighted point to the nearest mapped school / kindergarten / clinic /
park-or-garden, plus the share of the mahalla's (grid) residents within 15 minutes.
Method follows Stage 13.6/13.7 (Geofabrik OSM walking graph, 250 m connectors,
WorldPop grid, unrouted population kept in the denominator) with two changes:
origins and grid cells may connect to any graph node within 250 m (not only the
single nearest node, which can sit in a disconnected courtyard component), and
parks/gardens are seeded along their boundary, not only at their centroid.

This is NOT part of the Docker build: it needs the ~127 MB Geofabrik extract and
the built web artifacts (web/boundaries, web/passport, web/grid,
web/atlas/health_check.json), so it runs offline about quarterly and commits its
outputs to research/walking_access/, exactly as Stage 13.6/13.7 do.
prepare_walking.py (standard library only) turns those committed CSVs into the
per-district JSON the site serves, applying the publication gates below.

Publication gates (applied in prepare_walking.py; this script records the
computed values plus the gate outcome for every mahalla, so suppressed values
stay auditable in research but are never served):
  * register completeness (kindergarten, clinic): a district publishes only when
    mapped facilities inside it are at least 25% of the official count and at
    least 5 facilities are mapped. At completeness c, if unmapped facilities
    were spread like mapped ones, nearest-facility distance is inflated by
    about 1/sqrt(c); 25% caps that inflation at about 2x. Below it, minutes
    mostly measure mapping gaps. Clinic denominator: SIAT 1362 outpatient
    facilities by district. Kindergarten denominator: SIAT 1409 is published
    only by region, so the district denominator is estimated as the region's
    official count times the district's share of the region's children aged
    3-5 (SIAT 2838) and labelled estimated wherever it is shown.
  * school (Giga register) and park/garden (OSM) have no official count in the
    repo to gate against; they publish nationally, labelled "mapped", with the
    register caveat. No completeness figure is invented for them.
  * resident share: at least 80% of the mahalla's assigned grid population
    must route, and at least 50% of its counted grid population must lie in
    cells belonging to this polygon alone (the rest is boundary overlap).
    Unrouted residents stay in the denominator. Blank means unavailable,
    never zero; a computed 0% share is a real result and stays 0.

Clinic means ALL mapped primary-care facilities (health_check groups family +
clinic + doctors, duplicates and sanitary/veterinary points removed), labelled
"mapped clinics" with the district completeness shown (owner decision,
27 Dec 2026). No composite index is produced.

Usage (from the repo root, after a local build so web/ artifacts exist):
  python research/walking_access.py --pbf /path/to/uzbekistan-latest.osm.pbf \
      [--built-root .] [--repo-root .] [--out research/walking_access]
Needs numpy + shapely (programme venv). OpenStreetMap data: (c) OpenStreetMap
contributors, ODbL 1.0; attribution required wherever results are shown.
"""
import argparse, base64, csv, gzip, hashlib, heapq, json, math, re, struct, time, zlib
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point, Polygon, shape
from shapely.ops import nearest_points
from shapely.strtree import STRtree

T0 = time.time()
SPEED_M_PER_MIN = 5000 / 60          # assumed 5 km/h, stated wherever shown
LIMIT_M = 250.0                      # connector limit, as Stage 13.6/13.7
COMPLETENESS_MIN_PCT = 25.0          # register gate, see docstring
MAPPED_MIN = 5                       # stability floor for the register gate
ROUTED_MIN_PCT = 80.0                # resident-share screen, as Stage 13.6/13.7
COUNTED_MIN_PCT = 50.0               # boundary-overlap screen for the share
SERVICES = ["school", "kindergarten", "clinic", "park"]
GATED = {"kindergarten", "clinic"}   # services with an official denominator

ap = argparse.ArgumentParser()
ap.add_argument("--pbf", required=True)
ap.add_argument("--built-root", default=".")
ap.add_argument("--repo-root", default=".")
ap.add_argument("--out", default="research/walking_access")
args = ap.parse_args()
BUILT, REPO, OUT = Path(args.built_root), Path(args.repo_root), Path(args.out)
OUT.mkdir(parents=True, exist_ok=True)
timing = {}

def log(*a):
    print(f"[{time.time()-T0:7.1f}s]", *a, flush=True)

def hav_m(lat1, lon1, lat2, lon2):
    q = math.pi / 180
    a = math.sin((lat2-lat1)*q/2)**2 + math.cos(lat1*q)*math.cos(lat2*q)*math.sin((lon2-lon1)*q/2)**2
    return 6371008.8 * 2 * math.asin(min(1.0, math.sqrt(a)))

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()

manifest = {}
def record_input(key, path, note):
    p = Path(path)
    manifest[key] = dict(path=str(p), bytes=p.stat().st_size, sha256=sha256(p), note=note)

# ---------- mahallas, districts, allocated population ----------
meta = json.loads((BUILT / "web/passport/meta.json").read_text())
cond_i = [i["key"] for i in meta["indicators"]].index("population_2026_conditional")
mahallas = {}   # id -> dict
for code, (dname, region, _idx) in sorted(meta["districts"].items()):
    fc = json.loads((BUILT / f"web/boundaries/{code.replace('+', '_')}.json").read_text())
    passport = json.loads((BUILT / f"web/passport/d/{code.replace('+', '_')}.json").read_text())["mahallas"]
    for f in fc["features"]:
        mid = str(f["properties"]["id"])
        g = shape(f["geometry"])
        if not g.is_valid:
            g = g.buffer(0)
        mahallas[mid] = dict(id=mid, name=f["properties"]["name"], district_code=code,
                             district=dname, region=region, geom=g,
                             pop2026=passport[mid][1][cond_i])
ids = sorted(mahallas, key=lambda x: int(x))
id_index = {mid: i for i, mid in enumerate(ids)}
assert len(ids) == 9471 and len(meta["districts"]) == 205, (len(ids), len(meta["districts"]))
poly_tree = STRtree([mahallas[i]["geom"] for i in ids])
log("mahallas", len(ids), "districts", len(meta["districts"]))

def locate(lat, lon):
    """(mahalla_id, district_code, region) of the first polygon containing the point, else Nones."""
    hits = poly_tree.query(Point(lon, lat), predicate="within")
    if not len(hits):
        return None, None, None
    m = mahallas[ids[int(hits[0])]]
    return m["id"], m["district_code"], m["region"]

# ---------- facility registers (committed / built files) ----------
def load_b64(name):
    return json.loads(gzip.decompress(base64.b64decode((REPO / f"web/{name}.b64").read_text())))

facilities = {}   # service -> list of (lat, lon, name); park is filled from the PBF below
facilities["school"] = [(float(r[1]), float(r[0]), r[2] or "") for r in load_b64("giga-profiles")]
facilities["kindergarten"] = [(float(r[0]), float(r[1]), r[3] or r[5] or "") for r in load_b64("preschools")]
NOT_CARE = re.compile(r"сэс|ses\b|санэпид|sanepid|ветерин|veterin", re.I)
hc = json.loads((BUILT / "web/atlas/health_check.json").read_text())
k = {c: i for i, c in enumerate(hc["cols"])}
facilities["clinic"] = [(float(r[k["lat"]]), float(r[k["lon"]]), r[k["name"]] or "")
                        for r in hc["rows"]
                        if not r[k["dup_of"]] and r[k["lat"]] is not None
                        and r[k["group"]] in ("family", "clinic", "doctors")
                        and not NOT_CARE.search(r[k["name"]] or "")]
for svc in ("school", "kindergarten", "clinic"):
    seen, dedup = set(), []
    for lat, lon, name in facilities[svc]:
        key = (round(lat, 6), round(lon, 6))
        if key not in seen:
            seen.add(key); dedup.append((lat, lon, name))
    facilities[svc] = dedup
    log(svc, "register points", len(dedup))

# ENRICHED (27 Dec 2026 facility collection): registry clinic points not within 100 m of existing
_reg=[r for part in sorted((REPO/"research/facilities").glob("facility_registry_part*.csv")) for r in csv.DictReader(open(part,encoding="utf-8"))]
def _near(pts,lat,lon):
    return any(abs(la-lat)<0.002 and abs(lo-lon)<0.002 and hav_m(lat,lon,la,lo)<=100 for la,lo,_n in pts)
_added=0
for r in _reg:
    if r["category"] in ("clinic","family_polyclinic_hint","rural_medical_post_hint") and r["access_restricted"] not in ("1","true","True"):
        la,lo=float(r["lat"]),float(r["lon"])
        if not _near(facilities["clinic"],la,lo):
            facilities["clinic"].append((la,lo,r["name"])); _added+=1
log("clinic enriched added",_added,"total",len(facilities["clinic"]))
record_input("giga_profiles", REPO / "web/giga-profiles.b64", "Giga school points")
record_input("preschools", REPO / "web/preschools.b64", "OSM kindergarten points")
record_input("health_check", BUILT / "web/atlas/health_check.json",
             f"cleaned OSM health points, release {hc.get('release')}")
record_input("passport_meta", BUILT / "web/passport/meta.json", "districts, regions, allocated population")
record_input("grid_meta", BUILT / "web/grid/meta.json", "WorldPop 2026 total grid, ~200 m cells")

# ---------- official denominators for the register gate ----------
def siat(dataset):
    with open(REPO / f"research/siat/current/raw/sdmx_data_{dataset}.csv", encoding="utf-8-sig") as f:
        return {r["Code"]: r for r in csv.DictReader(f)}

def latest_year(rows):
    return max(y for y in rows["1700"] if y.isdigit() and rows["1700"][y].strip())

clinic_off_rows, kg_off_rows, kids_rows = siat(1362), siat(1409), siat(2838)
clinic_year, kg_year, kids_year = latest_year(clinic_off_rows), latest_year(kg_off_rows), latest_year(kids_rows)
prefix_region = {}
for code, (_n, region, _i) in meta["districts"].items():
    prefix_region[code[:4]] = region
region_kg_official = {prefix_region[c]: float(r[kg_year]) for c, r in kg_off_rows.items() if c in prefix_region}
district_kids, region_kids = {}, Counter()
for code, (_n, region, _i) in meta["districts"].items():
    v = sum(float(kids_rows[c][kids_year]) for c in code.split("+")
            if c in kids_rows and kids_rows[c][kids_year].strip())
    district_kids[code] = v
    region_kids[region] += v
official = {}   # (service, district_code) -> (value|None, kind)
for code, (_n, region, _i) in meta["districts"].items():
    parts = [clinic_off_rows[c][clinic_year] for c in code.split("+")
             if c in clinic_off_rows and clinic_off_rows[c][clinic_year].strip()]
    official[("clinic", code)] = (sum(float(x) for x in parts) if parts else None, "official_siat_1362")
    est = (region_kg_official[region] * district_kids[code] / region_kids[region]
           if region in region_kg_official and region_kids[region] else None)
    official[("kindergarten", code)] = (est, "estimated_region_siat_1409_x_kids_share_siat_2838")
    official[("school", code)] = (None, "no_official_count_in_repo")
    official[("park", code)] = (None, "no_official_count_in_repo")
for ds in (1362, 1409, 2838):
    record_input(f"siat_{ds}", REPO / f"research/siat/current/raw/sdmx_data_{ds}.csv",
                 f"official denominator input, latest year used per dataset")
log("official years clinic", clinic_year, "kindergarten", kg_year, "kids", kids_year)

# ---------- minimal OSM PBF reader (two passes; no osmium in the venv) ----------
def read_varint(buf, pos):
    result = shift = 0
    while True:
        b = buf[pos]; pos += 1
        result |= (b & 0x7F) << shift
        if not b & 0x80:
            return result, pos
        shift += 7

def fields(buf):
    pos, n = 0, len(buf)
    while pos < n:
        key, pos = read_varint(buf, pos)
        no, wire = key >> 3, key & 7
        if wire == 0:
            val, pos = read_varint(buf, pos); yield no, wire, val
        elif wire == 2:
            ln, pos = read_varint(buf, pos); yield no, wire, buf[pos:pos+ln]; pos += ln
        elif wire == 5:
            yield no, wire, buf[pos:pos+4]; pos += 4
        elif wire == 1:
            yield no, wire, buf[pos:pos+8]; pos += 8
        else:
            raise ValueError(f"wire type {wire}")

def packed_sint(buf):
    out, pos, n, cur = [], 0, len(buf), 0
    while pos < n:
        v, pos = read_varint(buf, pos)
        cur += (v >> 1) ^ -(v & 1)
        out.append(cur)
    return out

def packed_uint(buf):
    out, pos, n = [], 0, len(buf)
    while pos < n:
        v, pos = read_varint(buf, pos); out.append(v)
    return out

ALLOWED_HW = set("trunk primary secondary tertiary unclassified residential living_street service "
                 "pedestrian track footway path steps cycleway trunk_link primary_link secondary_link "
                 "tertiary_link road".split())
DENY = {"no", "private", "customers", "delivery", "permit", "use_sidepath"}
YES = {"yes", "designated", "permissive", "official"}
TAG_KEYS = {"highway", "foot", "access", "motorroad", "area", "leisure", "name"}

def iter_blocks(data):
    pos = 0
    while pos < len(data):
        hlen = struct.unpack(">I", data[pos:pos+4])[0]; pos += 4
        header = dict((no, val) for no, wire, val in fields(data[pos:pos+hlen])); pos += hlen
        btype = header[1].decode(); dsize = header[3]
        blob = dict((no, val) for no, wire, val in fields(data[pos:pos+dsize])); pos += dsize
        if btype != "OSMData":
            continue
        raw = zlib.decompress(blob[3]) if 3 in blob else blob[1]
        strings, groups, gran, latoff, lonoff = [], [], 100, 0, 0
        for no, wire, val in fields(raw):
            if no == 1:
                strings = [v.decode("utf-8", "replace") for n2, w2, v in fields(val) if n2 == 1]
            elif no == 2:
                groups.append(val)
            elif no == 17: gran = val
            elif no == 18: latoff = (val >> 1) ^ -(val & 1)
            elif no == 19: lonoff = (val >> 1) ^ -(val & 1)
        yield strings, groups, gran, latoff, lonoff

def dense_nodes(gval):
    dids = dlats = dlons = kv = None
    for no, wire, val in fields(gval):
        if no == 1: dids = packed_sint(val)
        elif no == 8: dlats = packed_sint(val)
        elif no == 9: dlons = packed_sint(val)
        elif no == 10: kv = packed_uint(val)
    return dids, dlats, dlons, kv

def node_tags(kv, strings, key_idx):
    """node index -> {key: value} for TAG_KEYS only, from DenseNodes keys_vals."""
    tag_at = {}
    if kv:
        i, node_i = 0, 0
        while i < len(kv):
            if kv[i] == 0:
                node_i += 1; i += 1; continue
            kk, vv = kv[i], kv[i+1]; i += 2
            if kk in key_idx:
                tag_at.setdefault(node_i, {})[key_idx[kk]] = strings[vv]
    return tag_at

pbf_path = Path(args.pbf)
record_input("osm_pbf", pbf_path, "Geofabrik Uzbekistan extract, ODbL; walking graph + park/garden")
data = pbf_path.read_bytes()
log("pbf bytes", len(data))

# Pass 1: walkable segments (node-id pairs), park/garden ways and nodes.
t = time.time()
segments = []            # (osm_id_a, osm_id_b)
park_ways = []           # (refs, name, leisure)
park_nodes = []          # (osm_id, name, leisure) - coordinates resolved in pass 2
stats = Counter()
for strings, groups, gran, latoff, lonoff in iter_blocks(data):
    key_idx = {i: s for i, s in enumerate(strings) if s in TAG_KEYS}
    for grp in groups:
        for gno, gwire, gval in fields(grp):
            if gno == 2:  # DenseNodes: only tagged leisure nodes matter in pass 1
                dids, dlats, dlons, kv = dense_nodes(gval)
                stats["dense_nodes"] += len(dids)
                for j, tg in node_tags(kv, strings, key_idx).items():
                    if tg.get("leisure") in ("park", "garden") and tg.get("access") not in DENY:
                        park_nodes.append((dids[j], tg.get("name", ""), tg["leisure"]))
            elif gno == 1:  # plain Node (rare)
                nid = None; keys = vals = []
                for no, wire, val in fields(gval):
                    if no == 1: nid = (val >> 1) ^ -(val & 1)
                    elif no == 2: keys = packed_uint(val)
                    elif no == 3: vals = packed_uint(val)
                tg = {strings[a]: strings[b] for a, b in zip(keys, vals) if a in key_idx}
                if tg.get("leisure") in ("park", "garden") and tg.get("access") not in DENY:
                    park_nodes.append((nid, tg.get("name", ""), tg["leisure"]))
            elif gno == 3:  # Way
                keys = vals = refs = None
                for no, wire, val in fields(gval):
                    if no == 2: keys = packed_uint(val)
                    elif no == 3: vals = packed_uint(val)
                    elif no == 8: refs = packed_sint(val)
                stats["ways"] += 1
                tg = {strings[a]: strings[b] for a, b in zip(keys or [], vals or []) if a in key_idx}
                if tg.get("leisure") in ("park", "garden") and tg.get("access") not in DENY and refs:
                    park_ways.append((refs, tg.get("name", ""), tg["leisure"]))
                if tg.get("highway") not in ALLOWED_HW or tg.get("area") == "yes":
                    continue
                if tg.get("foot") in DENY or (tg.get("access") in DENY and tg.get("foot") not in YES):
                    continue
                if tg.get("motorroad") == "yes" and tg.get("foot") not in YES:
                    continue
                stats["walkable_ways"] += 1
                prev = None
                for r in refs or []:
                    if prev is not None and prev != r:
                        segments.append((prev, r))
                    prev = r
timing["pbf_pass1_s"] = round(time.time() - t, 1)
log("pass1", dict(stats), "segments", len(segments), "park/garden ways", len(park_ways),
    "park/garden nodes", len(park_nodes), timing)

# Pass 2: coordinates + blocked flag for referenced nodes only.
t = time.time()
referenced = set()
for a, b in segments:
    referenced.add(a); referenced.add(b)
for refs, _n, _l in park_ways:
    referenced.update(refs)
for nid, _n, _l in park_nodes:
    referenced.add(nid)
coords_by_id, blocked = {}, set()
for strings, groups, gran, latoff, lonoff in iter_blocks(data):
    key_idx = {i: s for i, s in enumerate(strings) if s in TAG_KEYS}
    for grp in groups:
        for gno, gwire, gval in fields(grp):
            if gno == 2:
                dids, dlats, dlons, kv = dense_nodes(gval)
                tag_at = node_tags(kv, strings, key_idx)
                for j, nid in enumerate(dids):
                    if nid not in referenced:
                        continue
                    coords_by_id[nid] = (1e-9 * (latoff + gran * dlats[j]),
                                         1e-9 * (lonoff + gran * dlons[j]))
                    tg = tag_at.get(j)
                    if tg and (tg.get("foot") in DENY
                               or (tg.get("access") in DENY and tg.get("foot") not in YES)):
                        blocked.add(nid)
            elif gno == 1:
                nid = nlat = nlon = None; keys = vals = []
                for no, wire, val in fields(gval):
                    if no == 1: nid = (val >> 1) ^ -(val & 1)
                    elif no == 2: keys = packed_uint(val)
                    elif no == 3: vals = packed_uint(val)
                    elif no == 8: nlat = (val >> 1) ^ -(val & 1)
                    elif no == 9: nlon = (val >> 1) ^ -(val & 1)
                if nid in referenced:
                    coords_by_id[nid] = (1e-9 * (latoff + gran * nlat), 1e-9 * (lonoff + gran * nlon))
                    tg = {strings[a]: strings[b] for a, b in zip(keys, vals) if a in key_idx}
                    if tg.get("foot") in DENY or (tg.get("access") in DENY and tg.get("foot") not in YES):
                        blocked.add(nid)
del data
timing["pbf_pass2_s"] = round(time.time() - t, 1)
log("pass2 referenced", len(referenced), "coords", len(coords_by_id), "blocked", len(blocked), timing)

# ---------- graph (CSR) ----------
t = time.time()
graph_ids = sorted({x for s in segments for x in s if x in coords_by_id and x not in blocked})
index = {nid: i for i, nid in enumerate(graph_ids)}
lat_arr = np.array([coords_by_id[n][0] for n in graph_ids])
lon_arr = np.array([coords_by_id[n][1] for n in graph_ids])
ea, eb = [], []
for a, b in segments:
    ia, ib = index.get(a), index.get(b)
    if ia is None or ib is None or ia == ib:
        continue
    ea.append(ia); eb.append(ib)
del segments
ea = np.array(ea, dtype=np.int64); eb = np.array(eb, dtype=np.int64)
# dedupe undirected edges (parallel ways over the same segment pair)
lo, hi = np.minimum(ea, eb), np.maximum(ea, eb)
key = lo * len(graph_ids) + hi
key = np.unique(key)
lo, hi = key // len(graph_ids), key % len(graph_ids)
q = math.pi / 180
dlat = (lat_arr[hi] - lat_arr[lo]) * q
dlon = (lon_arr[hi] - lon_arr[lo]) * q
hav = np.sin(dlat/2)**2 + np.cos(lat_arr[lo]*q) * np.cos(lat_arr[hi]*q) * np.sin(dlon/2)**2
ew = 6371008.8 * 2 * np.arcsin(np.minimum(1.0, np.sqrt(hav)))
src = np.concatenate([lo, hi]); dst = np.concatenate([hi, lo]); wgt = np.concatenate([ew, ew])
order = np.argsort(src, kind="stable")
src, dst, wgt = src[order], dst[order], wgt[order]
indptr = np.zeros(len(graph_ids) + 1, dtype=np.int64)
np.cumsum(np.bincount(src, minlength=len(graph_ids)), out=indptr[1:])
dst_list, wgt_list, indptr_list = dst.tolist(), wgt.tolist(), indptr.tolist()
n_nodes, n_edges = len(graph_ids), len(lo)
timing["graph_build_s"] = round(time.time() - t, 1)
log("graph nodes", n_nodes, "edges", n_edges, timing)

# components (union-find over undirected edges)
parent = list(range(n_nodes))
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]; x = parent[x]
    return x
for a, b in zip(lo.tolist(), hi.tolist()):
    ra, rb = find(a), find(b)
    if ra != rb:
        parent[ra] = rb
comp_sizes = Counter(find(i) for i in range(n_nodes))
largest_comp = comp_sizes.most_common(1)[0][1]
log("components", len(comp_sizes), "largest share %", round(100 * largest_comp / n_nodes, 2))
del parent, lo, hi, ea, eb, src, order

node_tree = STRtree([Point(lon, lat) for lat, lon in zip(lat_arr.tolist(), lon_arr.tolist())])
log("node tree built")

def snap_point(lat, lon):
    """Facility snap: nearest node + nearest point on its incident segments (Stage 13.6b idea).
    Returns (list of (node, connector_m) within LIMIT_M, nearest connector distance)."""
    i = int(node_tree.nearest(Point(lon, lat)))
    best = [(i, hav_m(lat, lon, lat_arr[i], lon_arr[i]))]
    kx = 6371008.8 * q * math.cos(lat * q); ky = 6371008.8 * q
    px, py = lon * kx, lat * ky
    ax, ay = lon_arr[i] * kx, lat_arr[i] * ky
    for e in range(indptr_list[i], indptr_list[i+1]):
        nb, w = dst_list[e], wgt_list[e]
        bx, by = lon_arr[nb] * kx, lat_arr[nb] * ky
        dx, dy = bx - ax, by - ay; L2 = dx*dx + dy*dy
        tt = 0.0 if L2 == 0 else min(1.0, max(0.0, ((px-ax)*dx + (py-ay)*dy) / L2))
        d = math.hypot(px - (ax + tt*dx), py - (ay + tt*dy))
        best.append((i, d + tt * w)); best.append((nb, d + (1 - tt) * w))
    out = {}
    for node_i, d in best:
        if d <= LIMIT_M:
            out[node_i] = min(d, out.get(node_i, math.inf))
    return sorted(out.items()), min(d for _, d in best)

# park/garden facilities: boundary geometry (ways) or point (nodes)
park_fac = []   # dict(name, leisure, geom, lat, lon) - geom is boundary LineString or Point
for refs, name, leisure in park_ways:
    pts = [coords_by_id[r] for r in refs if r in coords_by_id]
    if len(pts) < 2:
        continue
    ring = [(lon, lat) for lat, lon in pts]
    if len(ring) >= 4 and ring[0] == ring[-1]:
        poly = Polygon(ring)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if poly.is_empty or poly.geom_type not in ("Polygon", "MultiPolygon"):
            continue
        geom = poly.boundary
        cent = poly.centroid
    else:
        geom = LineString(ring)
        cent = geom.centroid
    park_fac.append(dict(name=name, leisure=leisure, geom=geom, lat=cent.y, lon=cent.x))
for nid, name, leisure in park_nodes:
    if nid in coords_by_id:
        lat, lon = coords_by_id[nid]
        park_fac.append(dict(name=name, leisure=leisure, geom=Point(lon, lat), lat=lat, lon=lon))
del park_ways, park_nodes, coords_by_id, referenced

# ENRICHED park/recreation: park/garden/playground/recreation-ground points not within 100 m
_padded=0
for r in _reg:
    if r["category"] in ("park","garden","playground") or (r["category"]=="other_recreation" and r["subcategory"] in ("recreation_ground","village_green","common")):
        if r["access_restricted"] in ("1","true","True"): continue
        la,lo=float(r["lat"]),float(r["lon"])
        if any(abs(p["lat"]-la)<0.002 and abs(p["lon"]-lo)<0.002 and hav_m(la,lo,p["lat"],p["lon"])<=100 for p in park_fac): continue
        park_fac.append(dict(name=r["name"],leisure=r["category"],geom=Point(lo,la),lat=la,lon=lo)); _padded+=1
log("park enriched added",_padded,"total",len(park_fac))
facilities["park"] = [(p["lat"], p["lon"], p["name"]) for p in park_fac]
log("park/garden facilities", len(park_fac),
    Counter(p["leisure"] for p in park_fac),
    "named", sum(1 for p in park_fac if p["name"]))

def park_sources():
    """Seed every graph node within LIMIT_M of a park/garden boundary with its
    distance to the boundary (entering the green space), labelled by facility."""
    sources = {}
    deg = LIMIT_M / 100000.0   # ~250 m in degrees, slightly generous; exact filter below
    geoms = [p["geom"] for p in park_fac]
    pairs = node_tree.query(geoms, predicate="dwithin", distance=deg)
    # pairs: [facility indices, node indices]
    snapped = set()
    for fi, ni in zip(pairs[0].tolist(), pairs[1].tolist()):
        p = park_fac[fi]
        near = nearest_points(p["geom"], Point(lon_arr[ni], lat_arr[ni]))[0]
        d = hav_m(lat_arr[ni], lon_arr[ni], near.y, near.x)
        if d > LIMIT_M:
            continue
        snapped.add(fi)
        if ni not in sources or d < sources[ni][0]:
            sources[ni] = (d, fi)
    return sources, len(snapped)

def dijkstra(sources):
    dist = [math.inf] * n_nodes
    label = [-1] * n_nodes
    heap = []
    for node_i, (c, fi) in sources.items():
        if c < dist[node_i]:
            dist[node_i] = c; label[node_i] = fi; heapq.heappush(heap, (c, node_i))
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue
        for e in range(indptr_list[u], indptr_list[u+1]):
            v = dst_list[e]; nd = d + wgt_list[e]
            if nd < dist[v] - 1e-9:
                dist[v] = nd; label[v] = label[u]; heapq.heappush(heap, (nd, v))
    return np.array(dist), np.array(label, dtype=np.int64)

route, snap_info = {}, {}
for svc in SERVICES:
    t = time.time()
    if svc == "park":
        sources, snapped = park_sources()
        snap_info[svc] = dict(facilities=len(park_fac), snapped_within_250m=snapped,
                              snap_failed=len(park_fac) - snapped, source_nodes=len(sources),
                              snap_basis="graph nodes within 250 m of park/garden boundary")
    else:
        sources, snapped, snap_dists = {}, 0, []
        for fi, (lat, lon, _name) in enumerate(facilities[svc]):
            srcs, nearest_d = snap_point(lat, lon)
            snap_dists.append(nearest_d)
            if srcs:
                snapped += 1
                for node_i, c in srcs:
                    if node_i not in sources or c < sources[node_i][0]:
                        sources[node_i] = (c, fi)
        snap_info[svc] = dict(facilities=len(facilities[svc]), snapped_within_250m=snapped,
                              snap_failed=len(facilities[svc]) - snapped,
                              median_snap_m=round(float(np.median(snap_dists)), 1),
                              source_nodes=len(sources))
    dist, label = dijkstra(sources)
    route[svc] = (dist, label)
    snap_info[svc]["reachable_nodes"] = int(np.isfinite(dist).sum())
    snap_info[svc]["reachable_share_pct"] = round(100 * float(np.isfinite(dist).mean()), 2)
    timing[f"dijkstra_{svc}_s"] = round(time.time() - t, 1)
    log(svc, snap_info[svc], timing[f"dijkstra_{svc}_s"], "s")
    assert snap_info[svc]["snapped_within_250m"] > 0, (svc, "no facilities snapped - coordinate order bug?")

# ---------- population grid cells (web/grid: WorldPop 2026 total, ~200 m) ----------
t = time.time()
gmeta = json.loads((BUILT / "web/grid/meta.json").read_text())
west, north, dx, dy = gmeta["west"], gmeta["north"], gmeta["dx"], gmeta["dy"]
cell_lat, cell_lon, cell_pop = [], [], []
for tile in gmeta["tiles"]:
    tx, ty = (int(x) for x in tile.split("_"))
    arr = np.frombuffer((BUILT / f"web/grid/{tile}.bin").read_bytes(), dtype="<f2").reshape(120, 120).astype(np.float64)
    rows, cols = np.where(arr > 0)
    cell_lon.append(west + (tx * 120 + cols + 0.5) * dx)
    cell_lat.append(north - (ty * 120 + rows + 0.5) * dy)
    cell_pop.append(arr[rows, cols])
cell_lat = np.concatenate(cell_lat); cell_lon = np.concatenate(cell_lon); cell_pop = np.concatenate(cell_pop)
log("occupied grid cells", len(cell_pop), "grid pop", round(float(cell_pop.sum())))

# assign cells to mahallas: unique polygon only; overlaps excluded but counted per mahalla
cell_points = [Point(lon, lat) for lat, lon in zip(cell_lat.tolist(), cell_lon.tolist())]
pairs = poly_tree.query(cell_points, predicate="within")   # [cell idx, mahalla idx]
hits_per_cell = np.bincount(pairs[0], minlength=len(cell_pop))
cell_mahalla = np.full(len(cell_pop), -1, dtype=np.int64)
unique_mask = hits_per_cell[pairs[0]] == 1
cell_mahalla[pairs[0][unique_mask]] = pairs[1][unique_mask]
overlap_pop_by_mahalla = np.zeros(len(ids))
overlap_pairs = pairs[:, hits_per_cell[pairs[0]] > 1]
np.add.at(overlap_pop_by_mahalla, overlap_pairs[1], cell_pop[overlap_pairs[0]])
assigned = cell_mahalla >= 0
grid_info = dict(cells=len(cell_pop), grid_pop=round(float(cell_pop.sum())),
                 assigned_cells=int(assigned.sum()), assigned_pop=round(float(cell_pop[assigned].sum())),
                 overlap_excluded_pop=round(float(cell_pop[hits_per_cell > 1].sum())),
                 outside_polygons_pop=round(float(cell_pop[hits_per_cell == 0].sum())))
log("grid assignment", grid_info)
assert grid_info["assigned_pop"] > 0, "no grid population assigned - coordinate order bug?"
del cell_points, pairs, overlap_pairs

# ---------- origins: population-weighted point, centroid fallback ----------
origin_lat = np.zeros(len(ids)); origin_lon = np.zeros(len(ids)); origin_kind = []
grid_pop_m = np.bincount(cell_mahalla[assigned], weights=cell_pop[assigned], minlength=len(ids))
grid_cells_m = np.bincount(cell_mahalla[assigned], minlength=len(ids))
wlat = np.bincount(cell_mahalla[assigned], weights=cell_pop[assigned] * cell_lat[assigned], minlength=len(ids))
wlon = np.bincount(cell_mahalla[assigned], weights=cell_pop[assigned] * cell_lon[assigned], minlength=len(ids))
for i, mid in enumerate(ids):
    if grid_pop_m[i] > 0:
        origin_lat[i] = wlat[i] / grid_pop_m[i]; origin_lon[i] = wlon[i] / grid_pop_m[i]
        origin_kind.append("population_weighted_grid")
    else:
        g = mahallas[mid]["geom"]
        c = g.centroid if g.contains(g.centroid) else g.representative_point()
        origin_lat[i], origin_lon[i] = c.y, c.x
        origin_kind.append("polygon_centroid_fallback")
counted_share = np.where(grid_pop_m + overlap_pop_by_mahalla > 0,
                         100 * grid_pop_m / np.maximum(grid_pop_m + overlap_pop_by_mahalla, 1e-9), np.nan)
log("origins centroid fallback", origin_kind.count("polygon_centroid_fallback"))
timing["grid_assign_s"] = round(time.time() - t, 1)

# ---------- connect points (origins + assigned cells) to any node within 250 m ----------
def point_routes(plat, plon):
    """Per service: best (connector + network) metres and facility label per point.
    Chunked dwithin pairs against the node tree; exact haversine filter."""
    best = {svc: np.full(len(plat), math.inf) for svc in SERVICES}
    best_label = {svc: np.full(len(plat), -1, dtype=np.int64) for svc in SERVICES}
    deg = LIMIT_M / 100000.0
    CH = 50000
    for start in range(0, len(plat), CH):
        pts = [Point(lon, lat) for lat, lon in zip(plat[start:start+CH].tolist(), plon[start:start+CH].tolist())]
        pairs = node_tree.query(pts, predicate="dwithin", distance=deg)
        if not pairs.shape[1]:
            continue
        pi, ni = pairs[0], pairs[1]
        dlat = (lat_arr[ni] - plat[start + pi]) * q
        dlon = (lon_arr[ni] - plon[start + pi]) * q
        hav = np.sin(dlat/2)**2 + np.cos(plat[start + pi]*q) * np.cos(lat_arr[ni]*q) * np.sin(dlon/2)**2
        conn = 6371008.8 * 2 * np.arcsin(np.minimum(1.0, np.sqrt(hav)))
        keep = conn <= LIMIT_M
        pi, ni, conn = pi[keep], ni[keep], conn[keep]
        for svc in SERVICES:
            dist, label = route[svc]
            cand = conn + dist[ni]
            cur = best[svc][start:start+CH]
            np.minimum.at(cur, pi, cand)
            # facility label of the winning candidate (recompute winners only)
            win = cand <= cur[pi] + 1e-9
            lab = best_label[svc][start:start+CH]
            lab[pi[win]] = label[ni[win]]
    return best, best_label

t = time.time()
origin_best, origin_label = point_routes(origin_lat, origin_lon)
timing["origin_route_s"] = round(time.time() - t, 1)
log("origins routed", {svc: int(np.isfinite(origin_best[svc]).sum()) for svc in SERVICES}, timing)

t = time.time()
cell_best, _ = point_routes(cell_lat[assigned], cell_lon[assigned])
timing["cell_route_s"] = round(time.time() - t, 1)
log("cells routed", {svc: int(np.isfinite(cell_best[svc]).sum()) for svc in SERVICES},
    "of", int(assigned.sum()), timing)

# ---------- register completeness per district ----------
mapped_inside = Counter()   # (service, district_code) -> points inside district polygons
for svc in SERVICES:
    for lat, lon, _name in facilities[svc]:
        _mid, code, _region = locate(lat, lon)
        if code:
            mapped_inside[(svc, code)] += 1
completeness, register_gate = {}, {}
for svc in SERVICES:
    for code in meta["districts"]:
        off, _kind = official[(svc, code)]
        mapped = mapped_inside[(svc, code)]
        comp = round(100 * mapped / off, 1) if off else None
        completeness[(svc, code)] = comp
        if svc in GATED:
            register_gate[(svc, code)] = ("pass" if comp is not None and comp >= COMPLETENESS_MIN_PCT
                                          and mapped >= MAPPED_MIN else "suppress")
        else:
            register_gate[(svc, code)] = "no_official_gate"
log("register gate pass districts",
    {svc: sum(1 for c in meta["districts"] if register_gate[(svc, c)] == "pass") for svc in SERVICES})

# ---------- per-mahalla aggregation ----------
cell_mahalla_assigned = cell_mahalla[assigned]
cell_pop_assigned = cell_pop[assigned]
order_cells = np.argsort(cell_mahalla_assigned, kind="stable")
sorted_m = cell_mahalla_assigned[order_cells]
bounds = np.searchsorted(sorted_m, np.arange(len(ids) + 1))

def wmedian(vals, weights):
    o = np.argsort(vals)
    v, w = vals[o], weights[o]
    return float(v[np.searchsorted(np.cumsum(w), 0.5 * w.sum())])

rows = []
for i, mid in enumerate(ids):
    m = mahallas[mid]
    cis = order_cells[bounds[i]:bounds[i+1]]
    row = dict(mahalla_id=mid, name=m["name"], district_code=m["district_code"],
               district=m["district"], region=m["region"],
               origin_kind=origin_kind[i], origin_lat=round(float(origin_lat[i]), 6),
               origin_lon=round(float(origin_lon[i]), 6),
               allocated_pop_2026=round(m["pop2026"]) if m["pop2026"] is not None else "",
               grid_pop_assigned=round(float(grid_pop_m[i])),
               grid_cells=int(grid_cells_m[i]),
               grid_counted_share_pct=round(float(counted_share[i]), 1) if np.isfinite(counted_share[i]) else "")
    for svc in SERVICES:
        gate = register_gate[(svc, m["district_code"])]
        omin = origin_best[svc][i] / SPEED_M_PER_MIN
        fi = int(origin_label[svc][i])
        row[f"{svc}_origin_min"] = round(float(omin), 1) if np.isfinite(omin) else ""
        row[f"{svc}_origin_facility"] = facilities[svc][fi][2] if fi >= 0 and np.isfinite(omin) else ""
        if gate == "suppress":
            row[f"{svc}_origin_status"] = "suppressed_register"
        elif np.isfinite(omin):
            row[f"{svc}_origin_status"] = "published"
        else:
            row[f"{svc}_origin_status"] = "unavailable_no_route"
        if len(cis) and grid_pop_m[i] > 0:
            mins = cell_best[svc][cis] / SPEED_M_PER_MIN
            w = cell_pop_assigned[cis]
            routed = np.isfinite(mins)
            routed_pop = float(w[routed].sum())
            within15 = float(w[routed & (mins <= 15)].sum())
            row[f"{svc}_routed_share_pct"] = round(100 * routed_pop / grid_pop_m[i], 1)
            row[f"{svc}_within15_pct"] = round(100 * within15 / grid_pop_m[i], 2)
            row[f"{svc}_mean_min_routed"] = round(float((mins[routed] * w[routed]).sum() / routed_pop), 1) if routed_pop else ""
            row[f"{svc}_median_min_routed"] = round(wmedian(mins[routed], w[routed]), 1) if routed_pop else ""
        else:
            row[f"{svc}_routed_share_pct"] = row[f"{svc}_within15_pct"] = ""
            row[f"{svc}_mean_min_routed"] = row[f"{svc}_median_min_routed"] = ""
        if gate == "suppress":
            row[f"{svc}_share_status"] = "suppressed_register"
        elif row[f"{svc}_within15_pct"] == "":
            row[f"{svc}_share_status"] = "unavailable_no_grid"
        elif row[f"{svc}_routed_share_pct"] < ROUTED_MIN_PCT:
            row[f"{svc}_share_status"] = "suppressed_routed"
        elif row["grid_counted_share_pct"] != "" and row["grid_counted_share_pct"] < COUNTED_MIN_PCT:
            row[f"{svc}_share_status"] = "suppressed_overlap"
        else:
            row[f"{svc}_share_status"] = "published"
    rows.append(row)

with open(OUT / "mahalla_walking.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
log("wrote mahalla_walking.csv", len(rows))

# ---------- district aggregation (calibrated to allocated population) ----------
district_rows = []
for code, (dname, region, _idx) in sorted(meta["districts"].items()):
    drows = [r for r in rows if r["district_code"] == code]
    alloc_total = sum(r["allocated_pop_2026"] for r in drows if r["allocated_pop_2026"] != "")
    drow = dict(district_code=code, district=dname, region=region, mahallas=len(drows),
                allocated_pop_2026=alloc_total)
    for svc in SERVICES:
        off, kind = official[(svc, code)]
        drow[f"{svc}_mapped_inside"] = mapped_inside[(svc, code)]
        drow[f"{svc}_official"] = round(off) if off is not None else ""
        drow[f"{svc}_official_kind"] = kind
        drow[f"{svc}_completeness_pct"] = completeness[(svc, code)] if completeness[(svc, code)] is not None else ""
        drow[f"{svc}_register_gate"] = register_gate[(svc, code)]
        pub_origin = [r[f"{svc}_origin_min"] for r in drows if r[f"{svc}_origin_status"] == "published"]
        drow[f"{svc}_origin_published_mahallas"] = len(pub_origin)
        drow[f"{svc}_origin_median_min"] = round(float(np.median(pub_origin)), 1) if pub_origin else ""
        pub_share = [r for r in drows if r[f"{svc}_share_status"] == "published"
                     and r["allocated_pop_2026"] != ""]
        covered = sum(r["allocated_pop_2026"] for r in pub_share)
        coverage = round(100 * covered / alloc_total, 1) if alloc_total else ""
        drow[f"{svc}_share_published_mahallas"] = len(pub_share)
        drow[f"{svc}_within15_coverage_pct"] = coverage
        # district share is the allocated-population-weighted mean of mahalla shares
        # (grid cells calibrated to allocated mahalla population); shown only at >=80% coverage
        drow[f"{svc}_within15_pct"] = (
            round(sum(r["allocated_pop_2026"] * r[f"{svc}_within15_pct"] for r in pub_share) / covered, 1)
            if covered and coverage != "" and coverage >= 80 else "")
    district_rows.append(drow)

with open(OUT / "district_walking.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(district_rows[0])); w.writeheader(); w.writerows(district_rows)
log("wrote district_walking.csv", len(district_rows))

# ---------- validation + report ----------
def status_counts(svc, kind, subset):
    return dict(Counter(r[f"{svc}_{kind}_status"] for r in subset))

coverage = {}
for svc in SERVICES:
    coverage[svc] = dict(
        origin=status_counts(svc, "origin", rows),
        share=status_counts(svc, "share", rows),
        districts_register_pass=sum(1 for c in meta["districts"]
                                    if register_gate[(svc, c)] in ("pass", "no_official_gate")),
        by_region={region: dict(
            origin_published=sum(1 for r in rows if r["region"] == region
                                 and r[f"{svc}_origin_status"] == "published"),
            share_published=sum(1 for r in rows if r["region"] == region
                                and r[f"{svc}_share_status"] == "published"),
            mahallas=sum(1 for r in rows if r["region"] == region))
            for region in sorted(meta["regions"])})
    pub = [r[f"{svc}_origin_min"] for r in rows if r[f"{svc}_origin_status"] == "published"]
    coverage[svc]["origin_min_published"] = dict(
        n=len(pub), median=round(float(np.median(pub)), 1),
        p90=round(float(np.quantile(pub, 0.9)), 1), max=round(max(pub), 1),
        share_le15_pct=round(100 * sum(1 for v in pub if v <= 15) / len(pub), 1)) if pub else {}

# comparison with Stage 13.6 (school mean route) and 13.7 (primary-care mean route)
comparison = {}
for svc, path, filt in [
        ("school", REPO / "research/education_accessibility/mahalla_school_access.csv", None),
        ("clinic", REPO / "research/health_accessibility/mahalla_health_access.csv",
         lambda r: r["facility_type"] == "primary")]:
    if not path.exists():
        continue
    with open(path, encoding="utf-8") as f:
        old = {r["mahalla_id"]: r for r in csv.DictReader(f) if filt is None or filt(r)}
    pairs = [(r[f"{svc}_mean_min_routed"] * SPEED_M_PER_MIN, float(old[r["mahalla_id"]]["mean_network_m_routed"]))
             for r in rows if r[f"{svc}_mean_min_routed"] != ""
             and old.get(r["mahalla_id"], {}).get("mean_network_m_routed") not in ("", None)]
    if len(pairs) > 10:
        a = np.array([p[0] for p in pairs]); b = np.array([p[1] for p in pairs])
        comparison[svc] = dict(n=len(pairs), correlation=round(float(np.corrcoef(a, b)[0, 1]), 3),
                               median_new_m=round(float(np.median(a))), median_stage13_m=round(float(np.median(b))),
                               median_abs_diff_m=round(float(np.median(np.abs(a - b)))))

# spot checks: prototype Tashkent cases + extremes among published
def find(name_part, district_part=""):
    hits = [r for r in rows if name_part.lower() in r["name"].lower()
            and district_part.lower() in r["district"].lower()]
    return hits[0] if hits else None

spot = {}
for key, name_part, district_part in [("movarounnahr_mirobod", "Movarounnahr", "Mirobod"),
                                     ("jaloir_yangihayot", "Jaloir", "Yangihayot"),
                                     ("ulugbek_mirzo_ulugbek", "Ulugʻbek", "Mirzo")]:
    r = find(name_part, district_part)
    if r:
        spot[key] = {kk: r[kk] for kk in r if kk in ("mahalla_id", "name", "district", "region")
                     or kk.endswith(("_origin_min", "_origin_status", "_within15_pct", "_share_status"))}

zero_checks = {}
for svc in SERVICES:
    zero_checks[svc] = dict(
        origin_min_zero=sum(1 for r in rows if r[f"{svc}_origin_min"] == 0.0),
        within15_zero_published=sum(1 for r in rows if r[f"{svc}_within15_pct"] == 0.0
                                    and r[f"{svc}_share_status"] == "published"),
        within15_blank=sum(1 for r in rows if r[f"{svc}_within15_pct"] == ""),
        origin_blank=sum(1 for r in rows if r[f"{svc}_origin_min"] == ""))

report = dict(
    generated="Phase 5.4 walking access, national run",
    method=dict(speed_kmh=5, connector_limit_m=LIMIT_M,
                completeness_min_pct=COMPLETENESS_MIN_PCT, mapped_min=MAPPED_MIN,
                routed_min_pct=ROUTED_MIN_PCT, counted_min_pct=COUNTED_MIN_PCT,
                clinic_definition="all mapped clinics (cleaned primary care + facility-registry clinic points, 27 Dec 2026), "
                                  "labelled mapped clinics with district completeness",
                park_definition="park/garden/playground/recreation ground (OSM + facility registry incl. relations), access-restricted excluded, "
                                "seeded along boundary where polygon geometry exists, else representative point",
                official_years=dict(clinic_siat_1362=int(clinic_year),
                                    kindergarten_siat_1409=int(kg_year), kids_siat_2838=int(kids_year))),
    graph=dict(nodes=n_nodes, edges=n_edges, components=len(comp_sizes),
               largest_component_share_pct=round(100 * largest_comp / n_nodes, 2),
               walkable_ways=stats["walkable_ways"], blocked_nodes=len(blocked)),
    grid=grid_info,
    facilities={svc: dict(register_points=len(facilities[svc]),
                          mapped_inside_polygons=sum(mapped_inside[(svc, c)] for c in meta["districts"]))
                for svc in SERVICES},
    snap=snap_info, coverage=coverage, comparison_stage13=comparison,
    spot_checks=spot, zero_checks=zero_checks, timing_s=timing,
    attribution="OpenStreetMap contributors (ODbL 1.0) for street network, kindergarten, clinic "
                "and park/garden points; Giga school points; WorldPop 2026 grid; SIAT official counts.")
(OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
(OUT / "input_manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1))
log("wrote report.json + input_manifest.json")

# human-readable validation summary (regenerated each run; README.md is the methodology)
lines = ["# Phase 5.4 walking access — validation summary (generated)",
         "",
         "Modelled minutes at an assumed 5 km/h to the nearest **mapped** facility.",
         "Blank = unavailable, never zero. No composite index.",
         f"Graph: {n_nodes:,} nodes, {n_edges:,} edges, largest component "
         f"{report['graph']['largest_component_share_pct']}% of nodes. "
         f"Grid: {grid_info['assigned_pop']:,} assigned grid population, "
         f"{grid_info['overlap_excluded_pop']:,} overlap-excluded, "
         f"{grid_info['outside_polygons_pop']:,} outside polygons.",
         "",
         "| Service | Register points | Origin published | Origin suppressed (register) | "
         "Origin unavailable | Share published | Share suppressed (register/routed/overlap) | "
         "Share unavailable | Median origin min (published) | Origins ≤15 min % |",
         "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
for svc in SERVICES:
    c = coverage[svc]
    lines.append(
        f"| {svc} | {len(facilities[svc]):,} | {c['origin'].get('published',0):,} | "
        f"{c['origin'].get('suppressed_register',0):,} | {c['origin'].get('unavailable_no_route',0):,} | "
        f"{c['share'].get('published',0):,} | "
        f"{c['share'].get('suppressed_register',0):,}/{c['share'].get('suppressed_routed',0):,}/"
        f"{c['share'].get('suppressed_overlap',0):,} | {c['share'].get('unavailable_no_grid',0):,} | "
        f"{c['origin_min_published'].get('median','')} | {c['origin_min_published'].get('share_le15_pct','')} |")
lines += ["", "## Published mahallas by region (origin / share)", "",
          "| Region | Mahallas | " + " | ".join(SERVICES) + " |",
          "|---|---:|" + "---:|" * len(SERVICES)]
for region in sorted(meta["regions"]):
    cells = []
    for svc in SERVICES:
        b = coverage[svc]["by_region"][region]
        cells.append(f"{b['origin_published']:,}/{b['share_published']:,}")
    lines.append(f"| {meta['regions'][region]} | {coverage['school']['by_region'][region]['mahallas']:,} | "
                 + " | ".join(cells) + " |")
lines += ["", "## Comparison with Stage 13.6/13.7 mean route (metres)", ""]
for svc, cmp_ in comparison.items():
    lines.append(f"- {svc}: n={cmp_['n']:,}, r={cmp_['correlation']}, median new {cmp_['median_new_m']} m "
                 f"vs Stage 13 {cmp_['median_stage13_m']} m, median |diff| {cmp_['median_abs_diff_m']} m. "
                 "Differences reflect the newer extract, candidate connectors and (clinic) the "
                 "cleaned health-points register.")
lines += ["", "## Spot checks", ""]
for key, s in spot.items():
    lines.append(f"- {key}: {s['name']} ({s['district']}) — " + "; ".join(
        f"{svc} origin {s[f'{svc}_origin_min']} min [{s[f'{svc}_origin_status']}], "
        f"within15 {s[f'{svc}_within15_pct']}% [{s[f'{svc}_share_status']}]" for svc in SERVICES))
lines += ["", "## Zero / blank checks", ""]
for svc in SERVICES:
    z = zero_checks[svc]
    lines.append(f"- {svc}: origin minutes exactly 0.0 in {z['origin_min_zero']} mahallas (rounding of a "
                 f"sub-5 m route; UI should show <1 min), published within-15 share exactly 0% in "
                 f"{z['within15_zero_published']} mahallas (computed result, kept as 0), "
                 f"blank origin {z['origin_blank']:,}, blank share {z['within15_blank']:,}.")
lines += ["", "Attribution: © OpenStreetMap contributors, ODbL 1.0 (network, kindergarten, clinic, "
          "park/garden); Giga school points; WorldPop 2026; SIAT official counts.", ""]
(OUT / "validation_summary.md").write_text("\n".join(lines), encoding="utf-8")
log("wrote validation_summary.md; total", round(time.time() - T0, 1), "s")
