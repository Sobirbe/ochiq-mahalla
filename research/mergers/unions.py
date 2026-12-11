"""Mahallas as they are after the 2025 mergers: one shape and one set of figures per merged mahalla.

Reads web/atlas/mergers.json (research/mergers/match.py), the map polygons (web/boundaries/<district>.json) and the
passport figures (web/passport/d/<district>.json); writes
  web/atlas/unions.json        receiving mahalla id -> {"from": [merged-in ids], "v": [figures], "f": [flags], ...}
  web/boundaries/u/<district>.json   the union outline of each merged mahalla (GeoJSON, simplified)

Only whole mergers are drawn: a mahalla that a decision merged entirely into one neighbour that is on the map. Chains
(A into B, B into C) form one shape. A mahalla split between two or more neighbours is not drawn, because the decisions
do not give the line it was split along; its passport says where its parts went.

Figures of the merged mahalla, from the figures of its parts (the map's polygons):
  - people and built area (unit "people", "m2"): added up;
  - population and built-up change (%): weighted by the parts' population / built area;
  - district figures (inherited by every mahalla): unchanged;
  - all other figures (temperatures, vegetation, climate, hazards, distances, shares of area): weighted by the parts'
    area, as they are averages over the ground.
A figure is left empty if any part lacks it: no gaps are filled. Flags (e.g. low coverage) carry over from any part.
"""
import json, sys
from collections import defaultdict
from pathlib import Path

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

WEB = Path("web")


def find(parent, x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x


def rnd(o):
    if isinstance(o, float):
        return round(o, 5)
    if isinstance(o, (list, tuple)):
        return [rnd(x) for x in o]
    return o


def main():
    mg = json.loads((WEB / "atlas/mergers.json").read_text())
    meta = json.loads((WEB / "passport/meta.json").read_text())
    core = json.loads((WEB / "atlas/core.json").read_text())
    code_of = dict(zip(core["ids"], core["dist"]))
    area_of = dict(zip(core["ids"], core["area"]))
    inds = meta["indicators"]
    gone = set(mg["ids"])
    parent = {}
    for pid, tos in mg.get("into_ids", {}).items():
        if len(tos) != 1 or not tos[0] or code_of.get(tos[0]) != code_of.get(pid):
            continue  # split, receiver not on the map, or across districts: not drawn
        for x in (pid, tos[0]):
            parent.setdefault(x, x)
        parent[find(parent, pid)] = find(parent, tos[0])
    groups = defaultdict(list)
    for x in parent:
        groups[find(parent, x)].append(x)
    # The merged mahalla keeps the id (and name) of its member that the decisions did not abolish.
    unions = {}
    for members in groups.values():
        keep = [m for m in members if m not in gone]
        if len(keep) != 1:
            continue  # every member abolished (or two survivors): leave it to the review
        unions[keep[0]] = sorted(m for m in members if m != keep[0])
    pp = {}
    for code in {code_of[k] for k in unions}:
        pp.update(json.loads((WEB / f"passport/d/{code.replace('+', '_')}.json").read_text())["mahallas"])
    out, shapes = {}, defaultdict(list)
    geo_cache = {}
    for keep, frm in sorted(unions.items()):
        members = [keep] + frm
        rows = [pp.get(m) for m in members]
        if any(r is None for r in rows):
            continue
        vals = [r[1] for r in rows]
        flags = [r[2] for r in rows]
        area = [area_of.get(m) or 0 for m in members]
        pop_i = next(i for i, x in enumerate(inds) if x["key"] == "ghsl_population_2025")
        built_i = next(i for i, x in enumerate(inds) if x["key"] == "ghsl_built_surface_2025")
        v = []
        for i, ind in enumerate(inds):
            col = [x[i] for x in vals]
            if "district" in ind["scope"]:
                v.append(col[0]); continue
            if any(c is None for c in col):
                v.append(None); continue
            if ind["unit"] in ("people", "m2"):
                v.append(sum(col)); continue
            w = [x[pop_i] for x in vals] if ind["key"] == "ghsl_population_change" else \
                [x[built_i] for x in vals] if ind["key"] == "ghsl_built_change" else area
            if any(x is None for x in w) or not sum(w):
                v.append(None); continue
            v.append(sum(c * x for c, x in zip(col, w)) / sum(w))
        f = [max(x[i] for x in flags) for i in range(len(inds))]
        code = code_of[keep]
        if code not in geo_cache:
            fc = json.loads((WEB / f"boundaries/{code.replace('+', '_')}.json").read_text())
            geo_cache[code] = {str(x["properties"]["id"]): shape(x["geometry"]) for x in fc["features"]}
        g = unary_union([geo_cache[code][m].buffer(0) for m in members if m in geo_cache[code]]).simplify(0.0001, preserve_topology=True)
        out[keep] = {"from": frm, "names": [pp[m][0] for m in frm], "area": round(sum(area), 3), "v": rnd(v), "f": f, "src": mg["ids"][frm[0]][1]}
        shapes[code].append({"type": "Feature", "properties": {"id": keep, "name": pp[keep][0], "from": frm}, "geometry": rnd(mapping(g))})
    (WEB / "atlas/unions.json").write_text(json.dumps({"rule": "sum: people, m2; weighted by population/built: change %; district: inherited; else area-weighted",
                                                        "unions": out}, ensure_ascii=False, separators=(",", ":")))
    (WEB / "boundaries/u").mkdir(exist_ok=True)
    for code, feats in shapes.items():
        (WEB / f"boundaries/u/{code.replace('+', '_')}.json").write_text(json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False, separators=(",", ":")))
    split = sum(1 for t in mg.get("into_ids", {}).values() if len(t) > 1)
    print(f"unions: {len(out)} merged mahallas drawn from {sum(len(x['from']) for x in out.values())} abolished ones; {split} splits not drawn")


if __name__ == "__main__":
    sys.exit(main())
