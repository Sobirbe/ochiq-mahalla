#!/usr/bin/env python3
"""Extended OSM facility extraction (recreation + medical) for Uzbekistan.

Child A of the ochiq-mahalla facility-collection programme. Extracts candidate
facilities from a Geofabrik Uzbekistan PBF: nodes + ways + relations, with
representative point, geometry type and polygon area. Reuses the minimal
stdlib PBF reader pattern from research/walking_access.py (no osmium in the
venv), extended to relations and full candidate tags.

Outputs (this directory): osm_recreation.csv, osm_medical.csv, summary.json,
README.md. This is an enriched CANDIDATE set with source tags for parent
dedup/reconciliation -- not a cleaned register. Nothing is dropped for access
restrictions or lifecycle status; both are flagged instead.

Data: (c) OpenStreetMap contributors, ODbL 1.0. A facility database
substantially derived from OSM triggers ODbL share-alike if published;
attribution required wherever derived figures are shown.

Run:  venv/bin/python extract_osm_facilities.py \
        --pbf ../../phase54_inputs/uzbekistan-latest.osm.pbf
Needs: numpy + shapely (programme venv). Region/mahalla assignment and the
existing-register comparison are optional inputs with repo defaults.
"""
import argparse, csv, hashlib, json, math, re, struct, sys, time, zlib
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

from shapely.geometry import LineString, MultiLineString, MultiPolygon, Point, Polygon, shape
from shapely.ops import linemerge, polygonize, transform, unary_union
from shapely.strtree import STRtree

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("--pbf", required=True)
ap.add_argument("--outdir", default=str(HERE))
ap.add_argument("--boundaries", default=str(Path.home() / "workspace/ochiq-mahalla-54/web/boundaries"))
ap.add_argument("--passport-meta", default=str(Path.home() / "workspace/ochiq-mahalla-2/web/passport/meta.json"))
ap.add_argument("--facility-points", default=str(Path.home() / "workspace/ochiq-mahalla-54/research/health_accessibility/facility_points.csv"))
ap.add_argument("--health-check", default=str(Path.home() / "workspace/ochiq-mahalla-2/web/atlas/health_check.json"))
args = ap.parse_args()
OUT = Path(args.outdir); OUT.mkdir(parents=True, exist_ok=True)

def log(*a): print(*a, flush=True)
def hav_m(lat1, lon1, lat2, lon2):
    q = math.pi / 180
    h = math.sin((lat2-lat1)*q/2)**2 + math.cos(lat1*q)*math.cos(lat2*q)*math.sin((lon2-lon1)*q/2)**2
    return 6371008.8 * 2 * math.asin(min(1.0, math.sqrt(h)))

# ---------------------------------------------------------------- taxonomy
REC_LEISURE = {"park": "park", "garden": "garden", "playground": "playground",
               "pitch": "sports_ground", "sports_centre": "sports_centre",
               "stadium": "stadium", "swimming_pool": "pool", "water_park": "pool",
               "nature_reserve": "other_recreation", "common": "other_recreation",
               "recreation_ground": "other_recreation"}
REC_AMENITY = {"theatre": "cultural", "cinema": "cultural", "arts_centre": "cultural",
               "community_centre": "cultural"}
REC_TOURISM = {"attraction": "other_recreation", "zoo": "other_recreation",
               "aquarium": "other_recreation", "theme_park": "other_recreation"}
REC_LANDUSE = {"recreation_ground": "other_recreation", "village_green": "other_recreation"}
# landuse=cemetery deliberately excluded (task instruction).
REC_NATURAL = {"beach": "other_recreation", "wood": "other_recreation"}  # named only, flagged
MED_AMENITY = {"hospital", "clinic", "doctors", "dentist", "pharmacy", "nursing_home",
               "laboratory"}  # laboratory: small addition, category exists in taxonomy
LIFECYCLE = ("disused", "abandoned", "demolished", "construction", "proposed", "razed")
# detection: key -> set of values that make an object a candidate (None = any value)
DETECT = {"leisure": set(REC_LEISURE), "amenity": set(REC_AMENITY) | MED_AMENITY | {"social_facility"},
          "tourism": set(REC_TOURISM), "natural": set(REC_NATURAL), "landuse": set(REC_LANDUSE),
          "healthcare": None, "social_facility": None, "healthcare:speciality": None}
RESTRICTED = {"private", "no", "customers", "delivery", "permit", "residents", "members"}
# access values the Phase 5.4 park extraction excluded (walking_access.py DENY)
PARK_DENY = {"no", "private", "customers", "delivery", "permit", "use_sidepath"}

FAMILY_RE = re.compile(
    r"oilaviy\s+(?:poli[kc]lin|shifokor)|оилавий\s+(?:поликлин|шифокор)"
    r"|семейн\w*\s+(?:поликлин|врач)|sha[ńñ]araql[iı]q\s+poliklin"
    r"|oilaviy\s+shifokorlik\s+punkt|семейн\w*\s+врачебн\w*\s+пункт|\boshp\b|ошп", re.I)
RURAL_RE = re.compile(
    r"qishloq\s+(?:vrachlik|shifokorlik|tibbiyot\w*|vrach\w*)\s*(?:punkt\w*)?"
    r"|қишлоқ\s+врач|сельск\w*\s+врачебн\w*(?:\s+пункт\w*)?|\bqvp\b|қвп|свп"
    r"|awıl\s+vrach\w*|qishloq\s+vrach\w*", re.I)
POLYCLINIC_RE = re.compile(r"poli[kc]linika|поликлиник", re.I)
LAB_RE = re.compile(r"laborator|лаборатор", re.I)
DENT_RE = re.compile(r"stomatolog|стоматолог|\bdental\b|\bdentist\b", re.I)
PHARM_RE = re.compile(r"dorixona|аптек", re.I)
HOSPITAL_NAME_RE = re.compile(r"shifoxona|шифохона|больниц|tug['’`]?ruqxona|роддом|maternity", re.I)
AMBULANCE_RE = re.compile(r"tez\s+tibbiy\s+yordam|скорая|ambulance", re.I)
SANITARY_RE = re.compile(r"sanitariya|санитар|epidemiolog|эпидемиолог|\bses\b|сэс", re.I)
VET_RE = re.compile(r"veterinariya|ветеринар|hayvonlar\s+shifoxonasi", re.I)
SOCIAL_MED_VALUES = {"nursing_home", "assisted_living", "hospice", "rehabilitation",
                     "day_care", "group_home"}
SOCIAL_MED_FOR = ("mental_health", "disabled", "drug", "alcohol", "elderly", "dementia")

def names_of(tags):
    return " ".join(tags.get(k, "") for k in ("name", "name:uz", "name:ru", "name:en"))

def classify(tags):
    """-> list of (domain, category, subcategory, matched_tags, name_hint, hint_basis, flags)"""
    out, flags = [], []
    # lifecycle-prefixed variants (disused:leisure=park etc.): re-key and flag
    eff, lifecycle = dict(tags), ""
    for k, v in tags.items():
        if ":" in k:
            pre, rest = k.split(":", 1)
            if pre in LIFECYCLE and rest in DETECT and rest not in eff:
                eff[rest] = v; lifecycle = pre
    if tags.get("disused") == "yes": lifecycle = lifecycle or "disused"
    if tags.get("abandoned") == "yes": lifecycle = lifecycle or "abandoned"
    if lifecycle: flags.append("lifecycle:" + lifecycle)
    name_all = names_of(tags)

    # ---- recreation (priority order; all matches recorded) ----
    rec = []  # (priority, category, subcategory, matched)
    if eff.get("leisure") in REC_LEISURE:
        v = eff["leisure"]; rec.append((0 if v in ("park", "garden") else 3, REC_LEISURE[v], v, "leisure=" + v))
    if eff.get("amenity") in REC_AMENITY:
        v = eff["amenity"]; rec.append((4, "cultural", v, "amenity=" + v))
    if eff.get("tourism") in REC_TOURISM:
        v = eff["tourism"]; rec.append((5, "other_recreation", v, "tourism=" + v))
    if eff.get("landuse") in REC_LANDUSE:
        v = eff["landuse"]; rec.append((5, "other_recreation", v, "landuse=" + v))
    if eff.get("natural") in REC_NATURAL and name_all.strip():
        v = eff["natural"]
        rec.append((6, "other_recreation", "natural_" + v, "natural=" + v))
        flags.append("natural_named_not_park")
    if rec:
        rec.sort()
        out.append(("recreation", rec[0][1], rec[0][2], ";".join(r[3] for r in rec), "", "", list(flags)))

    # ---- medical ----
    amenity, hc = eff.get("amenity", ""), eff.get("healthcare", "")
    spec = [s.strip().lower() for s in eff.get("healthcare:speciality", "").split(";") if s.strip()]
    sf, sf_for = eff.get("social_facility", ""), eff.get("social_facility:for", "")
    matched = []
    if amenity in MED_AMENITY: matched.append("amenity=" + amenity)
    if hc: matched.append("healthcare=" + hc)
    if spec: matched.append("healthcare:speciality=" + ";".join(spec))
    social_med, social_basis = False, ""
    if amenity == "social_facility" or sf:
        if sf in SOCIAL_MED_VALUES: social_med, social_basis = True, "social_facility=" + sf
        elif any(t in sf_for for t in SOCIAL_MED_FOR):
            social_med, social_basis = True, "social_facility:for=" + sf_for
        elif re.search(r"tibbiy|shifoxona|poliklin|медицин|больниц|поликлиник", name_all, re.I):
            social_med, social_basis = True, "social_facility_name_medical_hint"
        if social_med: matched.append("amenity=social_facility" if amenity == "social_facility" else "social_facility=" + sf)
    if matched:
        mflags = list(flags)
        if SANITARY_RE.search(name_all): mflags.append("possible_sanitary_epidemiology")
        if VET_RE.search(name_all) or hc == "veterinary": mflags.append("possible_veterinary")
        if amenity == "nursing_home" or sf == "nursing_home": mflags.append("nursing_home")
        hint, basis = "", ""
        if "hospital" in (amenity, hc):
            cat, sub = "hospital", "hospital"
            if FAMILY_RE.search(name_all): hint, basis = "family_polyclinic_name_on_hospital", "name"
            if HOSPITAL_NAME_RE.search(name_all) and re.search(r"tug|роддом|maternity", name_all, re.I):
                sub = "hospital_maternity_name_hint"
        elif amenity == "pharmacy" or hc == "pharmacy":
            cat, sub = "pharmacy", "pharmacy"
        elif amenity == "dentist" or hc == "dentist" or (
                set(spec) & {"dentistry", "dentist", "orthodontics"}
                and not set(spec) & {"general", "family_medicine", "general_practice"}
                and not FAMILY_RE.search(name_all) and not RURAL_RE.search(name_all)):
            cat, sub = "dentist", "dentist"
            if amenity not in ("dentist",) and hc != "dentist": hint, basis = "dentist", "healthcare:speciality"
        elif amenity == "laboratory" or hc == "laboratory" or (
                set(spec) & {"laboratory", "medical_laboratory"}
                and not set(spec) & {"general", "family_medicine", "general_practice"}
                and not FAMILY_RE.search(name_all) and not RURAL_RE.search(name_all)):
            cat, sub = "laboratory", "laboratory"
            if hc != "laboratory" and amenity != "laboratory": hint, basis = "laboratory", "healthcare:speciality"
        elif amenity in ("clinic", "doctors") or hc in ("clinic", "doctor", "doctors", "centre",
                                                        "center", "health_centre", "health_center"):
            base_sub = {"doctors": "doctors", "doctor": "doctors"}.get(amenity or hc, "")
            if not base_sub:
                base_sub = "health_centre" if hc in ("centre", "center", "health_centre", "health_center") else "clinic"
            if FAMILY_RE.search(name_all):
                cat, sub, hint, basis = "family_polyclinic_hint", base_sub, "family_polyclinic", "name"
            elif RURAL_RE.search(name_all):
                cat, sub, hint, basis = "rural_medical_post_hint", base_sub, "rural_medical_post", "name"
            elif LAB_RE.search(name_all):
                cat, sub, hint, basis = "laboratory", base_sub, "laboratory", "name"
            elif DENT_RE.search(name_all):
                cat, sub, hint, basis = "dentist", base_sub, "dentist", "name"
            elif set(spec) & {"general", "family_medicine", "general_practice"}:
                cat, sub, hint, basis = "family_polyclinic_hint", base_sub, "family_polyclinic", "healthcare:speciality"
            else:
                cat, sub = "clinic", base_sub
                if spec and not set(spec) <= {"yes", "no", "unknown", "multiple"}:
                    sub = "clinic_specialist"; mflags.append("specialist:" + "+".join(spec))
                if POLYCLINIC_RE.search(name_all): hint, basis = "polyclinic_name", "name"
                elif HOSPITAL_NAME_RE.search(name_all): hint, basis = "hospital_name_on_clinic", "name"
                elif PHARM_RE.search(name_all): hint, basis = "pharmacy_name_on_clinic", "name"
            if AMBULANCE_RE.search(name_all): mflags.append("ambulance_name_hint")
        elif social_med or amenity == "nursing_home":
            cat = "other_medical"
            sub = sf or amenity or "social_facility"
            if social_basis: hint, basis = "social_facility_medical", social_basis
        elif hc:
            cat, sub = "other_medical", hc
            if hc in ("nurse", "midwife"): mflags.append("possible_primary_care_point")
            if FAMILY_RE.search(name_all): hint, basis = "family_polyclinic_name", "name"
            elif RURAL_RE.search(name_all): hint, basis = "rural_medical_post_name", "name"
        else:  # healthcare:speciality only
            cat, sub = "other_medical", "speciality_only"
            mflags.append("specialist:" + "+".join(spec))
        out.append(("medical", cat, sub, ";".join(matched), hint, basis, mflags))
    return out

def is_candidate(tags):
    for k, v in tags.items():
        key = k
        if ":" in k and k.split(":", 1)[0] in LIFECYCLE:
            key = k.split(":", 1)[1]
        if key in DETECT:
            allowed = DETECT[key]
            if allowed is None or v in allowed:
                # natural wood/beach: named only (checked in classify; gate here too)
                if key == "natural" and not names_of(tags).strip():
                    continue
                return True
    return False

# ------------------------------------------------- minimal OSM PBF reader
# Pattern reused from research/walking_access.py, extended to relations,
# header metadata and full candidate tags.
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

def zigzag(v): return (v >> 1) ^ -(v & 1)

def iter_blocks(data):
    """Yield (block_type, strings, groups, gran, latoff, lonoff, header_info)."""
    pos = 0
    while pos < len(data):
        hlen = struct.unpack(">I", data[pos:pos+4])[0]; pos += 4
        header = {no: val for no, wire, val in fields(data[pos:pos+hlen])}; pos += hlen
        btype = header[1].decode(); dsize = header[3]
        blob = {no: val for no, wire, val in fields(data[pos:pos+dsize])}; pos += dsize
        raw = zlib.decompress(blob[3]) if 3 in blob else blob[1]
        if btype == "OSMHeader":
            info = {}
            for no, wire, val in fields(raw):
                if no == 16: info["writingprogram"] = val.decode("utf-8", "replace")
                elif no == 17: info["source"] = val.decode("utf-8", "replace")
                elif no == 32: info["osmosis_replication_timestamp"] = val
                elif no == 33: info["osmosis_replication_sequence_number"] = val
                elif no == 34: info["osmosis_replication_base_url"] = val.decode("utf-8", "replace")
                elif no in (4, 5): info.setdefault("features", []).append(val.decode("utf-8", "replace"))
            yield btype, [], [], 100, 0, 0, info
            continue
        strings, groups, gran, latoff, lonoff = [], [], 100, 0, 0
        for no, wire, val in fields(raw):
            if no == 1:
                strings = [v.decode("utf-8", "replace") for n2, w2, v in fields(val) if n2 == 1]
            elif no == 2:
                groups.append(val)
            elif no == 17: gran = val
            elif no == 18: latoff = zigzag(val)
            elif no == 19: lonoff = zigzag(val)
        yield btype, strings, groups, gran, latoff, lonoff, None

def dense_nodes(gval):
    dids = dlats = dlons = kv = None
    for no, wire, val in fields(gval):
        if no == 1: dids = packed_sint(val)
        elif no == 8: dlats = packed_sint(val)
        elif no == 9: dlons = packed_sint(val)
        elif no == 10: kv = packed_uint(val)
    return dids, dlats, dlons, kv

def detect_key_idx(strings):
    """string-table index -> detection key (incl. lifecycle-prefixed variants)."""
    idx = {}
    for i, s in enumerate(strings):
        if s in DETECT:
            idx[i] = s
        elif ":" in s and s.split(":", 1)[0] in LIFECYCLE and s.split(":", 1)[1] in DETECT:
            idx[i] = s.split(":", 1)[1]
    return idx

def value_ok(key, val, tags_hint=None):
    allowed = DETECT[key]
    return allowed is None or val in allowed

# ------------------------------------------------------------------- passes
pbf_path = Path(args.pbf)
data = pbf_path.read_bytes()
pbf_sha = hashlib.sha256(data).hexdigest()
log("pbf", pbf_path, len(data), "bytes sha256", pbf_sha[:16])
timing, stats = {}, Counter()
header_info = {}
candidates = {}   # (osm_type, osm_id) -> dict(tags, refs|members, lat, lon)
t = time.time()
for btype, strings, groups, gran, latoff, lonoff, info in iter_blocks(data):
    if btype == "OSMHeader":
        header_info = info; continue
    det_idx = detect_key_idx(strings)
    for grp in groups:
        for gno, gwire, gval in fields(grp):
            if gno == 2:  # DenseNodes
                dids, dlats, dlons, kv = dense_nodes(gval)
                stats["dense_nodes"] += len(dids)
                if not kv:
                    continue
                # scan 1: candidate node indices (detection key + allowed value)
                cand_idx, i, node_i = set(), 0, 0
                while i < len(kv):
                    if kv[i] == 0:
                        node_i += 1; i += 1; continue
                    kk, vv = kv[i], kv[i+1]; i += 2
                    key = det_idx.get(kk)
                    if key and value_ok(key, strings[vv]):
                        cand_idx.add(node_i)
                if not cand_idx:
                    continue
                # scan 2: full tags for candidate nodes only
                tags_at, i, node_i = {}, 0, 0
                while i < len(kv):
                    if kv[i] == 0:
                        node_i += 1; i += 1; continue
                    kk, vv = kv[i], kv[i+1]; i += 2
                    if node_i in cand_idx:
                        tags_at.setdefault(node_i, {})[strings[kk]] = strings[vv]
                for j, tg in tags_at.items():
                    if is_candidate(tg) and classify(tg):
                        candidates[("node", dids[j])] = dict(
                            tags=tg, lat=1e-9*(latoff+gran*dlats[j]),
                            lon=1e-9*(lonoff+gran*dlons[j]))
            elif gno == 1:  # plain Node (rare)
                nid = nlat = nlon = None; keys = vals = []
                for no, wire, val in fields(gval):
                    if no == 1: nid = val  # int64, not zigzag
                    elif no == 2: keys = packed_uint(val)
                    elif no == 3: vals = packed_uint(val)
                    elif no == 8: nlat = zigzag(val)
                    elif no == 9: nlon = zigzag(val)
                tg = {strings[a]: strings[b] for a, b in zip(keys, vals)}
                if is_candidate(tg) and classify(tg):
                    candidates[("node", nid)] = dict(
                        tags=tg, lat=1e-9*(latoff+gran*nlat), lon=1e-9*(lonoff+gran*nlon))
            elif gno == 3:  # Way: refs parsed only for candidates
                wid = None; keys = vals = refs_raw = None
                for no, wire, val in fields(gval):
                    if no == 1: wid = val  # int64, not zigzag
                    elif no == 2: keys = packed_uint(val)
                    elif no == 3: vals = packed_uint(val)
                    elif no == 8: refs_raw = val
                stats["ways"] += 1
                if not keys:
                    continue
                if not any(k in det_idx and value_ok(det_idx[k], strings[v])
                           for k, v in zip(keys, vals or [])):
                    continue
                tg = {strings[a]: strings[b] for a, b in zip(keys, vals or [])}
                if is_candidate(tg) and classify(tg):
                    candidates[("way", wid)] = dict(
                        tags=tg, refs=packed_sint(refs_raw) if refs_raw else [])
            elif gno == 4:  # Relation
                rid = None; keys = vals = roles = memids = mtypes = None
                for no, wire, val in fields(gval):
                    if no == 1: rid = val  # int64, not zigzag
                    elif no == 2: keys = packed_uint(val)
                    elif no == 3: vals = packed_uint(val)
                    elif no == 8: roles = packed_uint(val)
                    elif no == 9: memids = packed_sint(val)
                    elif no == 10: mtypes = packed_uint(val)
                stats["relations"] += 1
                if not keys:
                    continue
                if not any(k in det_idx and value_ok(det_idx[k], strings[v])
                           for k, v in zip(keys, vals or [])):
                    continue
                tg = {strings[a]: strings[b] for a, b in zip(keys, vals or [])}
                if is_candidate(tg) and classify(tg):
                    members = []
                    for role_i, mid, mtype in zip(roles or [], memids or [], mtypes or []):
                        members.append((("node", "way", "relation")[mtype], mid,
                                        strings[role_i] if role_i < len(strings) else ""))
                    candidates[("relation", rid)] = dict(tags=tg, members=members)
timing["pass1_candidates_s"] = round(time.time() - t, 1)
log("pass1", dict(stats), "candidates", len(candidates),
    Counter(k[0] for k in candidates), timing)
if header_info.get("osmosis_replication_timestamp"):
    ts = header_info["osmosis_replication_timestamp"]
    header_info["osmosis_replication_timestamp_iso"] = datetime.fromtimestamp(
        ts, timezone.utc).isoformat()
log("pbf header", header_info)

# Pass 2 (repeat if nested relations introduce new member ways): member way
# refs + nested relation members. Dense-node groups are skipped unparsed.
member_ways = {}       # way_id -> refs (non-candidate members of candidate relations)
nested_relations = {}  # relation_id -> members
needed_ways = {mid for (typ, _), c in candidates.items() if typ == "relation"
               for mtyp, mid, _r in c["members"] if mtyp == "way"}
needed_rels = {mid for (typ, _), c in candidates.items() if typ == "relation"
               for mtyp, mid, _r in c["members"] if mtyp == "relation"}
for iteration in range(4):
    want_ways = {w for w in needed_ways if ("way", w) not in candidates and w not in member_ways}
    want_rels = {r for r in needed_rels if ("relation", r) not in candidates and r not in nested_relations}
    if not want_ways and not want_rels:
        break
    t = time.time()
    for btype, strings, groups, gran, latoff, lonoff, info in iter_blocks(data):
        if btype != "OSMData":
            continue
        for grp in groups:
            for gno, gwire, gval in fields(grp):
                if gno == 3 and want_ways:
                    wid = refs_raw = None
                    for no, wire, val in fields(gval):
                        if no == 1: wid = val  # int64, not zigzag
                        elif no == 8: refs_raw = val
                    if wid in want_ways:
                        member_ways[wid] = packed_sint(refs_raw) if refs_raw else []
                elif gno == 4 and want_rels:
                    rid = None; roles = memids = mtypes = None
                    for no, wire, val in fields(gval):
                        if no == 1: rid = val  # int64, not zigzag
                        elif no == 8: roles = packed_uint(val)
                        elif no == 9: memids = packed_sint(val)
                        elif no == 10: mtypes = packed_uint(val)
                    if rid in want_rels:
                        nested_relations[rid] = [
                            (("node", "way", "relation")[mt], mid,
                             strings[ri] if ri < len(strings) else "")
                            for ri, mid, mt in zip(roles or [], memids or [], mtypes or [])]
    timing[f"pass2_members_iter{iteration}_s"] = round(time.time() - t, 1)
    new_ways = {mid for ms in nested_relations.values() for mtyp, mid, _r in ms if mtyp == "way"}
    new_rels = {mid for ms in nested_relations.values() for mtyp, mid, _r in ms if mtyp == "relation"}
    if new_ways <= needed_ways and new_rels <= needed_rels:
        needed_ways |= new_ways; needed_rels |= new_rels; break
    needed_ways |= new_ways; needed_rels |= new_rels
log("member ways resolved", len(member_ways), "of", len(needed_ways),
    "nested relations", len(nested_relations), "of", len(needed_rels), timing)

# Pass 3: coordinates for every referenced node.
referenced = set()
for (typ, _), c in candidates.items():
    if typ == "way":
        referenced.update(c["refs"])
    elif typ == "relation":
        referenced.update(mid for mtyp, mid, _r in c["members"] if mtyp == "node")
for refs in member_ways.values():
    referenced.update(refs)
for ms in nested_relations.values():
    referenced.update(mid for mtyp, mid, _r in ms if mtyp == "node")
t = time.time(); coords = {}
for btype, strings, groups, gran, latoff, lonoff, info in iter_blocks(data):
    if btype != "OSMData":
        continue
    for grp in groups:
        for gno, gwire, gval in fields(grp):
            if gno == 2:
                dids, dlats, dlons, kv = dense_nodes(gval)
                for j, nid in enumerate(dids):
                    if nid in referenced:
                        coords[nid] = (1e-9*(latoff+gran*dlats[j]), 1e-9*(lonoff+gran*dlons[j]))
            elif gno == 1:
                nid = nlat = nlon = None
                for no, wire, val in fields(gval):
                    if no == 1: nid = val  # int64, not zigzag
                    elif no == 8: nlat = zigzag(val)
                    elif no == 9: nlon = zigzag(val)
                if nid in referenced:
                    coords[nid] = (1e-9*(latoff+gran*nlat), 1e-9*(lonoff+gran*nlon))
del data
timing["pass3_coords_s"] = round(time.time() - t, 1)
log("referenced nodes", len(referenced), "coords found", len(coords), timing)

# ----------------------------------------------------------------- geometry
def way_geom(refs):
    """(geom, n_missing_refs) for a way ref list; Polygon if closed ring."""
    pts = [coords[r] for r in refs if r in coords]  # (lat, lon)
    missing = len(refs) - len(pts)
    if len(pts) < 2:
        return (Point(pts[0][1], pts[0][0]) if pts else None), missing
    ring = [(lon, lat) for lat, lon in pts]
    if len(ring) >= 4 and ring[0] == ring[-1]:
        poly = Polygon(ring)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if not poly.is_empty and poly.geom_type in ("Polygon", "MultiPolygon"):
            return poly, missing
    return LineString(ring), missing

def member_way_refs(mid):
    if ("way", mid) in candidates:
        return candidates[("way", mid)]["refs"]
    return member_ways.get(mid)


def merge_lines(lines):
    """linemerge() rejects a bare LineString in shapely 2; wrap it."""
    g = unary_union(lines)
    if g.geom_type == "LineString":
        g = MultiLineString([g])
    return linemerge(g) if g.geom_type in ("MultiLineString", "GeometryCollection") else g

def relation_geom(members, depth=0):
    """Assemble relation geometry. Returns (geom, status, n_members, n_missing).
    Multipolygon/boundary: outer rings polygonized, inner rings subtracted.
    Other types (site etc.): union of member geometries."""
    n_missing = 0
    outer_lines, inner_lines, other_geoms = [], [], []
    for mtyp, mid, role in members:
        if mtyp == "node":
            if mid in coords:
                lat, lon = coords[mid]; other_geoms.append(Point(lon, lat))
            elif ("node", mid) in candidates:
                c = candidates[("node", mid)]; other_geoms.append(Point(c["lon"], c["lat"]))
            else:
                n_missing += 1
        elif mtyp == "way":
            refs = member_way_refs(mid)
            if refs is None:
                n_missing += 1; continue
            g, miss = way_geom(refs)
            if g is None:
                n_missing += 1; continue
            if miss: n_missing += 0  # partial ring: geometry kept, flagged by caller via status
            if role == "inner":
                inner_lines.append(g.boundary if g.geom_type in ("Polygon", "MultiPolygon") else g)
            elif role in ("outer", ""):
                outer_lines.append(g.boundary if g.geom_type in ("Polygon", "MultiPolygon") else g)
            else:
                other_geoms.append(g)
        elif mtyp == "relation" and depth < 3:
            sub = candidates.get(("relation", mid), {}).get("members") or nested_relations.get(mid)
            if sub is None:
                n_missing += 1; continue
            g, _st, _n, miss = relation_geom(sub, depth + 1)
            n_missing += miss
            if g is not None:
                (inner_lines if role == "inner" else outer_lines).append(
                    g.boundary if g.geom_type in ("Polygon", "MultiPolygon") else g)
    polys = []
    if outer_lines:
        merged = merge_lines(outer_lines)
        polys = list(polygonize(merged))
        if not polys:  # open rings (clipped / incomplete): fall back to lines
            other_geoms.append(merged)
    geom = unary_union(polys) if polys else None
    if geom is not None and inner_lines:
        inner_polys = list(polygonize(merge_lines(inner_lines)))
        if inner_polys:
            geom = geom.difference(unary_union(inner_polys))
    if other_geoms:
        geom = unary_union([geom] + other_geoms) if geom is not None else unary_union(other_geoms)
    if geom is None or geom.is_empty:
        return None, "no_geometry", len(members), n_missing
    if polys and not other_geoms:
        status = "assembled_multipolygon"
    elif polys:
        status = "multipolygon_plus_members"
    else:
        status = "member_union"
    if n_missing:
        status += "_partial_missing_members"
    return geom, status, len(members), n_missing

def area_perimeter_m(geom):
    """Approximate metric area/perimeter via local equirectangular scaling
    (error well under 1% at Uzbekistan latitudes; no pyproj in venv)."""
    if geom is None or geom.geom_type not in ("Polygon", "MultiPolygon"):
        return "", ""
    lat0 = geom.centroid.y
    kx = 6371008.8 * math.cos(math.radians(lat0)) * math.pi / 180
    ky = 6371008.8 * math.pi / 180
    scaled = transform(lambda x, y: (x * kx, y * ky), geom)
    return round(scaled.area, 1), round(scaled.length, 1)

# candidate-relation membership (for node/way duplicate flagging)
member_of = defaultdict(list)
for (typ, oid), c in candidates.items():
    if typ == "relation":
        for mtyp, mid, role in c["members"]:
            if (mtyp, mid) in candidates:
                member_of[(mtyp, mid)].append(f"relation/{oid}:{role or 'outer'}")

rows = []  # one per (object, domain)
geom_by_key = {}
for (typ, oid), c in sorted(candidates.items()):
    tags = c["tags"]
    if typ == "node":
        geom, gstatus, n_elem, n_miss = Point(c["lon"], c["lat"]), "node_point", 1, 0
    elif typ == "way":
        geom, n_miss = way_geom(c["refs"])
        gstatus = "way_polygon" if geom is not None and geom.geom_type in ("Polygon", "MultiPolygon") \
            else "way_line" if geom is not None else "no_geometry"
        if n_miss: gstatus += "_partial_missing_nodes"
        n_elem = len(c["refs"])
    else:
        geom, gstatus, n_elem, n_miss = relation_geom(c["members"])
    geom_by_key[(typ, oid)] = geom
    if geom is not None and not geom.is_empty:
        cent = geom.centroid
        rep = geom.representative_point() if geom.geom_type in ("Polygon", "MultiPolygon") else cent
        lat, lon = round(rep.y, 7), round(rep.x, 7)
        clat, clon = round(cent.y, 7), round(cent.x, 7)
        point_method = "representative_point" if geom.geom_type in ("Polygon", "MultiPolygon") \
            else "node" if typ == "node" else "centroid"
        gtype = geom.geom_type
    else:
        lat = lon = clat = clon = ""; point_method = ""; gtype = ""
    area_m2, perim_m = area_perimeter_m(geom)
    access = tags.get("access", "")
    for domain, cat, sub, matched, hint, basis, flags in classify(tags):
        rows.append(dict(
            domain=domain, category=cat, subcategory=sub, matched_tags=matched,
            name_hint=hint, hint_basis=basis,
            osm_type=typ, osm_id=oid, osm_ref=f"{typ}/{oid}",
            name=tags.get("name", ""), name_uz=tags.get("name:uz", ""),
            name_ru=tags.get("name:ru", ""), name_en=tags.get("name:en", ""),
            lat=lat, lon=lon, centroid_lat=clat, centroid_lon=clon,
            point_method=point_method, geometry_type=gtype, geometry_status=gstatus,
            area_m2=area_m2, perimeter_m=perim_m, n_elements=n_elem, n_missing=n_miss,
            access=access, access_restricted="yes" if access in RESTRICTED else "",
            fee=tags.get("fee", ""), operator=tags.get("operator", ""),
            operator_type=tags.get("operator:type", ""),
            opening_hours_present="yes" if "opening_hours" in tags else "",
            opening_hours=tags.get("opening_hours", ""),
            emergency=tags.get("emergency", ""), beds=tags.get("beds", ""),
            wheelchair=tags.get("wheelchair", ""),
            amenity=tags.get("amenity", ""), leisure=tags.get("leisure", ""),
            tourism=tags.get("tourism", ""), natural=tags.get("natural", ""),
            landuse=tags.get("landuse", ""), healthcare=tags.get("healthcare", ""),
            healthcare_speciality=tags.get("healthcare:speciality", ""),
            social_facility=tags.get("social_facility", ""),
            social_facility_for=tags.get("social_facility:for", ""),
            addr_city=tags.get("addr:city", ""), addr_street=tags.get("addr:street", ""),
            addr_housenumber=tags.get("addr:housenumber", ""),
            sport=tags.get("sport", ""), building=tags.get("building", ""),
            phone=tags.get("phone", tags.get("contact:phone", "")),
            website=tags.get("website", tags.get("contact:website", "")),
            flags=";".join(flags),
            member_of_candidate_relation=";".join(member_of.get((typ, oid), [])),
            tags_json=json.dumps(tags, ensure_ascii=False, sort_keys=True),
            _geom=geom))
log("rows", len(rows), Counter(r["domain"] for r in rows))

# ------------------------------------------- region / district / mahalla PiP
t = time.time()
region_info = {"assigned": 0, "unassigned": 0, "multi_match": 0}
try:
    meta = json.loads(Path(args.passport_meta).read_text())
    district_region = {code: (v[0], v[1]) for code, v in meta["districts"].items()}
    region_names = meta["regions"]
    polys, poly_meta = [], []
    for f in sorted(Path(args.boundaries).glob("*.json")):
        if f.name == "extents.json":
            continue
        dcode = f.stem
        fc = json.loads(f.read_text())
        for feat in fc["features"]:
            g = shape(feat["geometry"])
            if g.is_empty:
                continue
            polys.append(g)
            poly_meta.append((dcode, feat["properties"].get("id", ""),
                              feat["properties"].get("name", "")))
    tree = STRtree(polys)
    pts = [Point(r["lon"], r["lat"]) if r["lat"] != "" else Point() for r in rows]
    pairs = tree.query(pts, predicate="within")  # [row_idx, poly_idx]
    hits = defaultdict(list)
    for ri, pi in zip(pairs[0].tolist(), pairs[1].tolist()):
        hits[ri].append(pi)
    for i, r in enumerate(rows):
        cand = hits.get(i, [])
        r["mahalla_matches"] = len(cand)
        if cand:
            # overlapping polygons: smallest area wins (most specific)
            pi = min(cand, key=lambda p: polys[p].area)
            dcode, mid_, mname = poly_meta[pi]
            dname, region = district_region.get(dcode, ("", ""))
            r.update(region=region, region_name=region_names.get(region, region),
                     district_code=dcode, district_name=dname,
                     mahalla_id=mid_, mahalla_name=mname)
            region_info["assigned"] += 1
            if len(cand) > 1: region_info["multi_match"] += 1
        else:
            r.update(region="", region_name="", district_code="", district_name="",
                     mahalla_id="", mahalla_name="")
            region_info["unassigned"] += 1
    region_info["mahalla_polygons"] = len(polys)
except Exception as e:  # parent does PiP if this fails; never block extraction
    log("region assignment skipped:", repr(e))
    for r in rows:
        r.update(region="", region_name="", district_code="", district_name="",
                 mahalla_id="", mahalla_name="", mahalla_matches="")
    region_info["error"] = repr(e)
timing["region_pip_s"] = round(time.time() - t, 1)
log("region assignment", region_info, timing)

# ------------------------------------------------ duplicate candidates (flag)
def norm_name(s):
    return set(re.findall(r"[a-zа-яёўғқҳ0-9]+", s.lower())) - {"the", "va", "и"}

for domain in ("recreation", "medical"):
    drows = [r for r in rows if r["domain"] == domain and r["lat"] != ""]
    pts = [Point(r["lon"], r["lat"]) for r in drows]
    tree = STRtree(pts)
    deg = 100 / 90000.0  # ~100 m, generous; exact haversine filter below
    pairs = tree.query(pts, predicate="dwithin", distance=deg)
    nearest = {}
    for i, j in zip(pairs[0].tolist(), pairs[1].tolist()):
        if i >= j:
            continue
        a, b = drows[i], drows[j]
        if a["osm_ref"] == b["osm_ref"]:
            continue
        d = hav_m(a["lat"], a["lon"], b["lat"], b["lon"])
        if d > 100:
            continue
        for x, y in ((i, j), (j, i)):
            if x not in nearest or d < nearest[x][0]:
                nearest[x] = (d, y)
    # node/point inside another candidate's polygon (same domain)
    poly_rows = [r for r in drows if r["_geom"] is not None
                 and r["_geom"].geom_type in ("Polygon", "MultiPolygon")]
    contained_in = defaultdict(list)
    if poly_rows:
        ptree = STRtree([r["_geom"] for r in poly_rows])
        ppairs = ptree.query(pts, predicate="within")
        for i, pi in zip(ppairs[0].tolist(), ppairs[1].tolist()):
            if drows[i]["osm_ref"] != poly_rows[pi]["osm_ref"]:
                contained_in[i].append(poly_rows[pi]["osm_ref"])
    for i, r in enumerate(drows):
        if i in nearest:
            d, j = nearest[i]; o = drows[j]
            na, nb = norm_name(r["name"] or r["name_uz"] or r["name_ru"]), \
                     norm_name(o["name"] or o["name_uz"] or o["name_ru"])
            sim = ""
            if na and nb:
                sim = "yes" if len(na & nb) / max(1, min(len(na), len(nb))) >= 0.5 else "no"
            r["dup_nearest_ref"] = o["osm_ref"]; r["dup_nearest_m"] = round(d, 1)
            r["dup_nearest_category"] = o["category"]; r["dup_name_similar"] = sim
        else:
            r["dup_nearest_ref"] = ""; r["dup_nearest_m"] = ""
            r["dup_nearest_category"] = ""; r["dup_name_similar"] = ""
        r["inside_candidate_polygon"] = ";".join(sorted(set(contained_in.get(i, [])))[:5])
for r in rows:
    for k in ("dup_nearest_ref", "dup_nearest_m", "dup_nearest_category",
              "dup_name_similar", "inside_candidate_polygon"):
        r.setdefault(k, "")

# ------------------------------------------------------ existing comparison
comparison = {}
# (a) Phase 5.4 parks: leisure=park/garden, node/way only, PARK_DENY excluded -> 879
rec_rows = [r for r in rows if r["domain"] == "recreation"]
med_rows = [r for r in rows if r["domain"] == "medical"]
def is_active(r): return "lifecycle:" not in r["flags"]
park_all = [r for r in rec_rows if r["category"] in ("park", "garden")]
park_54 = [r for r in park_all if r["osm_type"] in ("node", "way")
           and r["access"] not in PARK_DENY and is_active(r)]
comparison["parks"] = dict(
    phase54_replicated_node_way_access_ok=len(park_54),
    phase54_reported=879,
    park_garden_total_all_types=len(park_all),
    park_garden_relations=sum(1 for r in park_all if r["osm_type"] == "relation"),
    park_garden_access_denied_phase54_def=sum(1 for r in park_all if r["access"] in PARK_DENY),
    park_garden_lifecycle=sum(1 for r in park_all if not is_active(r)),
    park_garden_by_category=dict(Counter(r["category"] for r in park_all)),
    recreation_total=len(rec_rows),
    recreation_beyond_park_garden=len(rec_rows) - len(park_all))

# (b) health facility_points.csv (1,469 primary + 1,156 hospital, Dec 2026):
# proximity match only -- that file has no OSM ids or names.
try:
    existing = list(csv.DictReader(open(args.facility_points)))
    epts = [Point(float(r["lon"]), float(r["lat"])) for r in existing]
    etree = STRtree(epts)
    def nearest_existing(r):
        if r["lat"] == "":
            return None, None
        j = int(etree.nearest(Point(r["lon"], r["lat"])))
        return hav_m(r["lat"], r["lon"], float(existing[j]["lat"]), float(existing[j]["lon"])), \
            existing[j]["facility_type"]
    for r in med_rows:
        d, typ = nearest_existing(r)
        r["existing_nearest_m"] = round(d, 1) if d is not None else ""
        r["existing_nearest_type"] = typ or ""
    core = [r for r in med_rows if r["category"] in
            ("hospital", "clinic", "family_polyclinic_hint", "rural_medical_post_hint")]
    def within(rs, m): return sum(1 for r in rs if r["existing_nearest_m"] != "" and r["existing_nearest_m"] <= m)
    # existing points with no extracted core medical point within 100 m
    cpts = [Point(r["lon"], r["lat"]) for r in core if r["lat"] != ""]
    ctree = STRtree(cpts)
    unmatched_existing = Counter(); unmatched_but_any = Counter()
    core_geo = [r for r in core if r["lat"] != ""]
    med_geo = [r for r in med_rows if r["lat"] != ""]
    mtree = STRtree([Point(r["lon"], r["lat"]) for r in med_geo])
    for e in existing:
        j = int(ctree.nearest(Point(float(e["lon"]), float(e["lat"]))))
        cr = core_geo[j]
        if hav_m(float(e["lat"]), float(e["lon"]), cr["lat"], cr["lon"]) > 100:
            unmatched_existing[e["facility_type"]] += 1
            k = int(mtree.nearest(Point(float(e["lon"]), float(e["lat"]))))
            mr = med_geo[k]
            if hav_m(float(e["lat"]), float(e["lon"]), mr["lat"], mr["lon"]) <= 100:
                unmatched_but_any[mr["category"]] += 1
    comparison["health_facility_points"] = dict(
        existing_counts=dict(Counter(r["facility_type"] for r in existing)),
        extracted_medical_total=len(med_rows),
        extracted_core_hospital_clinic_family_rural=len(core),
        core_within_50m_of_existing=within(core, 50),
        core_within_100m_of_existing=within(core, 100),
        core_within_250m_of_existing=within(core, 250),
        core_no_existing_within_100m=len(core) - within(core, 100),
        core_no_existing_within_100m_by_category=dict(Counter(
            r["category"] for r in core
            if r["existing_nearest_m"] == "" or r["existing_nearest_m"] > 100)),
        core_no_existing_within_100m_by_osm_type=dict(Counter(
            r["osm_type"] for r in core
            if r["existing_nearest_m"] == "" or r["existing_nearest_m"] > 100)),
        existing_no_extracted_core_within_100m=dict(unmatched_existing),
        existing_no_core_but_any_medical_within_100m_by_category=dict(unmatched_but_any),
        note="Proximity only (no ids/names in facility_points.csv, extract "
             "2026-12-07 vs this PBF); <=100 m is a match proxy, not identity. "
             "Core excludes pharmacy/dentist/laboratory/other_medical, which "
             "the old register never held.")
except Exception as e:
    comparison["health_facility_points"] = {"error": repr(e)}
    for r in med_rows:
        r.setdefault("existing_nearest_m", ""); r.setdefault("existing_nearest_type", "")
for r in rec_rows:
    r["existing_nearest_m"] = ""; r["existing_nearest_type"] = ""

# (c) cleaned health register health_check.json (OSM 2026-12-01): exact id match
try:
    hc = json.loads(Path(args.health_check).read_text())
    key_group = {row[0]: row[3] for row in hc["rows"]}
    def hc_key(r): return r["osm_type"][0] + str(r["osm_id"])
    for r in med_rows:
        r["in_health_check_register"] = key_group.get(hc_key(r), "")
    matched = [r for r in med_rows if r["in_health_check_register"]]
    comparison["health_check_register"] = dict(
        register_release=hc.get("release"), register_rows=len(hc["rows"]),
        register_by_group=dict(Counter(row[3] for row in hc["rows"])),
        extracted_ids_in_register=len(matched),
        extracted_ids_in_register_by_group=dict(Counter(r["in_health_check_register"] for r in matched)),
        extracted_medical_ids_not_in_register=len(med_rows) - len(matched),
        not_in_register_by_category=dict(Counter(
            r["category"] for r in med_rows if not r["in_health_check_register"])),
        note="Register is cleaned (duplicates/sanitary/veterinary removed, "
             "specialists separated) and from an older extract; absence here "
             "is not proof of a genuinely new facility.")
except Exception as e:
    comparison["health_check_register"] = {"error": repr(e)}
    for r in med_rows:
        r.setdefault("in_health_check_register", "")
for r in rec_rows:
    r["in_health_check_register"] = ""

# ------------------------------------------------------------------- outputs
COLS = ["domain", "category", "subcategory", "matched_tags", "name_hint", "hint_basis",
        "osm_type", "osm_id", "osm_ref", "name", "name_uz", "name_ru", "name_en",
        "lat", "lon", "centroid_lat", "centroid_lon", "point_method",
        "geometry_type", "geometry_status", "area_m2", "perimeter_m",
        "n_elements", "n_missing", "access", "access_restricted", "fee",
        "operator", "operator_type", "opening_hours_present", "opening_hours",
        "emergency", "beds", "wheelchair", "amenity", "leisure", "tourism",
        "natural", "landuse", "healthcare", "healthcare_speciality",
        "social_facility", "social_facility_for", "addr_city", "addr_street",
        "addr_housenumber", "sport", "building", "phone", "website", "flags",
        "member_of_candidate_relation", "region", "region_name", "district_code",
        "district_name", "mahalla_id", "mahalla_name", "mahalla_matches",
        "dup_nearest_ref", "dup_nearest_m", "dup_nearest_category", "dup_name_similar",
        "inside_candidate_polygon", "existing_nearest_m", "existing_nearest_type",
        "in_health_check_register", "tags_json"]

def write_csv(path, rs):
    rs = sorted(rs, key=lambda r: (r["category"], r["subcategory"], r["region"],
                                   r["name"].lower(), r["osm_ref"]))
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLS, extrasaction="ignore")
        w.writeheader()
        for r in rs:
            w.writerow(r)
    return len(rs)

n_rec = write_csv(OUT / "osm_recreation.csv", rec_rows)
n_med = write_csv(OUT / "osm_medical.csv", med_rows)

def counts(rs, *keys):
    if len(keys) == 1:
        return dict(Counter(r[keys[0]] or "(blank)" for r in rs).most_common())
    out = defaultdict(Counter)
    for r in rs:
        out[r[keys[0]] or "(blank)"][r[keys[1]] or "(blank)"] += 1
    return {k: dict(v.most_common()) for k, v in sorted(out.items())}

summary = dict(
    generated=datetime.now(timezone.utc).isoformat(),
    source=dict(pbf=str(pbf_path), bytes=pbf_path.stat().st_size, sha256=pbf_sha,
                header=header_info,
                attribution="(c) OpenStreetMap contributors, ODbL 1.0; "
                            "Geofabrik Uzbekistan extract"),
    pbf_stats=dict(stats), timing_s=timing,
    candidate_objects=len(candidates),
    candidate_objects_by_osm_type=dict(Counter(k[0] for k in candidates)),
    rows=dict(recreation=n_rec, medical=n_med),
    recreation=dict(
        by_category=counts(rec_rows, "category"),
        by_subcategory=counts(rec_rows, "subcategory"),
        by_osm_type=counts(rec_rows, "osm_type"),
        by_category_osm_type=counts(rec_rows, "category", "osm_type"),
        by_region=counts(rec_rows, "region"),
        by_region_category=counts(rec_rows, "region", "category"),
        named=sum(1 for r in rec_rows if r["name"] or r["name_uz"] or r["name_ru"]),
        access_restricted=sum(1 for r in rec_rows if r["access_restricted"] == "yes"),
        access_values=counts([r for r in rec_rows if r["access"]], "access"),
        lifecycle=sum(1 for r in rec_rows if not is_active(r)),
        no_geometry=sum(1 for r in rec_rows if r["lat"] == ""),
        geometry_status=counts(rec_rows, "geometry_status")),
    medical=dict(
        by_category=counts(med_rows, "category"),
        by_subcategory=counts(med_rows, "subcategory"),
        by_osm_type=counts(med_rows, "osm_type"),
        by_category_osm_type=counts(med_rows, "category", "osm_type"),
        by_region=counts(med_rows, "region"),
        by_region_category=counts(med_rows, "region", "category"),
        named=sum(1 for r in med_rows if r["name"] or r["name_uz"] or r["name_ru"]),
        access_restricted=sum(1 for r in med_rows if r["access_restricted"] == "yes"),
        lifecycle=sum(1 for r in med_rows if not is_active(r)),
        no_geometry=sum(1 for r in med_rows if r["lat"] == ""),
        geometry_status=counts(med_rows, "geometry_status"),
        healthcare_values=counts([r for r in med_rows if r["healthcare"]], "healthcare"),
        amenity_values=counts([r for r in med_rows if r["amenity"]], "amenity"),
        opening_hours_present=sum(1 for r in med_rows if r["opening_hours_present"] == "yes"),
        emergency_yes=sum(1 for r in med_rows if r["emergency"] == "yes"),
        beds_present=sum(1 for r in med_rows if r["beds"])),
    region_assignment=region_info,
    duplicates=dict(
        recreation_nearest_within_100m=sum(1 for r in rec_rows if r["dup_nearest_ref"]),
        medical_nearest_within_100m=sum(1 for r in med_rows if r["dup_nearest_ref"]),
        recreation_inside_candidate_polygon=sum(1 for r in rec_rows if r["inside_candidate_polygon"]),
        medical_inside_candidate_polygon=sum(1 for r in med_rows if r["inside_candidate_polygon"]),
        member_of_candidate_relation=sum(1 for r in rows if r["member_of_candidate_relation"])),
    comparison=comparison)
(OUT / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=1))

def table(d, header):
    lines = [f"| {header} | n |", "|---|---:|"]
    lines += [f"| {k} | {v:,} |" for k, v in d.items()]
    return "\n".join(lines)

readme = f"""# Extended OSM facility candidates — recreation + medical (child A)

Candidate set extracted from the Geofabrik Uzbekistan PBF for parent
dedup/reconciliation. **Not a cleaned register**: access-restricted and
lifecycle (disused/abandoned/construction…) objects are kept and flagged,
duplicates are flagged not removed, and category hints from names are
labelled as hints (`name_hint` / `hint_basis`).

- Source PBF: `{pbf_path}` ({pbf_path.stat().st_size:,} bytes, sha256 `{pbf_sha[:16]}…`)
- PBF header: {json.dumps(header_info, ensure_ascii=False)}
- Script: `extract_osm_facilities.py` (stdlib PBF reader pattern reused from
  `research/walking_access.py`, extended to relations; numpy/shapely venv)
- Outputs: `osm_recreation.csv` ({n_rec:,} rows), `osm_medical.csv` ({n_med:,} rows),
  `summary.json` (full counts incl. by-region × category)
- Licence: © OpenStreetMap contributors, **ODbL 1.0**. Attribution required
  wherever derived figures are shown; publishing a facility database
  substantially derived from OSM triggers ODbL share-alike.

## Recreation by category

{table(summary['recreation']['by_category'], 'category')}

Subcategories: {json.dumps(summary['recreation']['by_subcategory'], ensure_ascii=False)}

## Medical by category

{table(summary['medical']['by_category'], 'category')}

Subcategories: {json.dumps(summary['medical']['by_subcategory'], ensure_ascii=False)}

## Comparison with existing registers

```json
{json.dumps(comparison, ensure_ascii=False, indent=1)}
```

## Method and caveats

- Nodes + ways + relations. Way polygons are closed rings; relation geometry
  is assembled multipolygon (outer rings polygonized, inner subtracted) or,
  for site/other relations, the union of member geometries
  (`geometry_status`). `lat/lon` is the representative point for polygons
  (inside the geometry), centroid for lines, the node itself for nodes;
  centroid is always in `centroid_lat/lon`. `area_m2` uses local
  equirectangular scaling (<1% error), polygons only.
- Relations whose members are missing from the extract (border clipping,
  incomplete mapping) keep partial geometry and are flagged
  `*_partial_missing_members`; objects with no usable geometry keep a row
  with blank coordinates (`no_geometry` in summary).
- Duplicate risk is flagged, not resolved: `dup_nearest_*` (nearest
  same-domain candidate within 100 m, with name-similarity),
  `inside_candidate_polygon` (point inside another candidate's polygon —
  classic node-inside-building/grounds duplicate), and
  `member_of_candidate_relation` (way/node also tagged as part of a
  candidate relation). Campus sites (hospital grounds + buildings) will
  legitimately produce several nearby rows.
- Recreation: `natural=beach/wood` only when named, flagged
  `natural_named_not_park`, never merged into the park definition.
  `landuse=cemetery` excluded. Cultural (theatre/cinema/arts_centre/
  community_centre) is its own category. Access restrictions recorded in
  `access` / `access_restricted`; nothing excluded on access.
- Medical: pharmacies, dentists and laboratories are their own categories,
  never primary care. `family_polyclinic_hint` / `rural_medical_post_hint`
  come only from explicit name evidence (oilaviy poliklinika, OShP, QVP,
  qishloq vrachlik punkti, семейная поликлиника, сельский врачебный пункт…)
  or `healthcare:speciality=general/family_medicine/general_practice`, and
  are labelled hints. Specialist clinics stay `category=clinic`,
  `subcategory=clinic_specialist`. `amenity=nursing_home` and medical-hint
  `social_facility` are `other_medical` with the exact value in
  `subcategory`. Possible sanitary-epidemiology / veterinary points are
  flagged, not removed.
- Region/district/mahalla assigned by point-in-polygon against the site's
  mahalla boundary files (smallest polygon wins on overlap;
  `mahalla_matches` > 1 marks overlaps). Unassigned = outside all mahalla
  polygons (border areas, water, gaps), not necessarily outside Uzbekistan.
- Border-crossing objects are retained whole by the Geofabrik extract:
  a few very large nature reserves (and a handful of facilities just across
  the border) have representative points outside Uzbekistan / outside all
  mahalla polygons. Check `region` blank + very large `area_m2` before use.
  Blank region also occurs inside the country where mahalla polygons have
  gaps (e.g. a Namangan-city hospital cluster) — blank means "not assigned",
  not "outside Uzbekistan".
- `beds` is present on no extracted medical object in this extract
  (capacity/beds tagging is effectively absent); `emergency=yes` and
  `opening_hours` coverage are in summary.json.
- Completeness warning stands: official outpatient facilities were 8,912
  (2024) against ~1.5k mapped primary-care points. This extraction widens
  the candidate net (relations, doctors, health centres, name hints); it
  does not close the mapping gap, and counts must be presented as
  "mapped in OpenStreetMap", never as facility totals.
"""
(OUT / "README.md").write_text(readme)
log("wrote", OUT / "osm_recreation.csv", n_rec, OUT / "osm_medical.csv", n_med)
log(json.dumps(comparison, ensure_ascii=False, indent=1))
