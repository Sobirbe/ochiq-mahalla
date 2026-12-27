#!/usr/bin/env python3
"""Ochiq Mahalla 2.0 P0 prototype: canonical registry, lineage, aliases, redirects.

Reads only committed repo data (clone path via OM_REPO, default ~/workspace/ochiq-mahalla-2):
  web/atlas/names.json, web/atlas/mergers.json, web/atlas/unions.json,
  web/passport/meta.json, research/mergers/reconciliation_2026.csv,
  research/openbudget/openbudget_mahalla_crosswalk.csv,
  research/boundary_audit/overlaps.json
Writes CSVs + validation_report.json next to this script. No network, no GitHub.

Integrity rules baked in: missing != zero (blank shares), reconstructed union
geometry is never labelled official, counts are reported against the census
8,992 with the residual explained, never forced. No ethnicity fields.
Karakalpak names are copied as-is from polygons, never invented.
"""
import csv, json, os, re
from collections import Counter, defaultdict
from pathlib import Path

REPO = Path(os.environ.get("OM_REPO", Path.home() / "workspace/ochiq-mahalla-2"))
OUT = Path(__file__).resolve().parent

names = json.load(open(REPO / "web/atlas/names.json"))          # [id, name, district_code]
meta = json.load(open(REPO / "web/passport/meta.json"))
mg = json.load(open(REPO / "web/atlas/mergers.json"))           # abolished -> receivers
unions = json.load(open(REPO / "web/atlas/unions.json"))["unions"]
overlaps = json.load(open(REPO / "research/boundary_audit/overlaps.json"))
recon = list(csv.DictReader(open(REPO / "research/mergers/reconciliation_2026.csv", encoding="utf-8")))
ob = list(csv.DictReader(open(REPO / "research/openbudget/openbudget_mahalla_crosswalk.csv", encoding="utf-8")))

district = {c: (v[0], v[1]) for c, v in meta["districts"].items()}   # code -> (name, region_key)
poly = {str(i): (n, c) for i, n, c in names}
abolished = set(mg["ids"])                                            # 369 matched abolished
into_raw = mg["into_ids"]  # predecessor -> [successor ids or None for unmapped receivers]
into = {k: [x for x in v if x] for k, v in into_raw.items()}
splits = {k: v for k, v in into_raw.items() if len(v) > 1}            # 53 undrawn splits (unions.py definition; incl. partly-unmapped)
union_receivers = set(unions)                                         # 279 drawn unions
union_members = {m for u in unions.values() for m in u["from"]}       # 287 abolished drawn
ambiguous = set(mg["ambiguous"])                                      # 4 polygons, match not assigned

# Tashkent-city audit result (see tashkent_city_audit.md): 8 superseded polygons,
# all in Mirzo Ulug'bek (78 polygons vs 70 official; other 11 districts exact).
# predecessor -> (successor, evidence_class, note)
TASHKENT_SURPLUS = {
    "2602001": ("2602072", "E2+E3", "OB current Geologlar (former Tarakkiyot); Geologlar polygon 97.8% inside it; Jasorat also overlaps 76.3% - split not asserted"),
    "2602002": ("2602082", "E2+E3", "no OB quarter; OB Gulzorobod (former Gulzor-1); 95.0% overlap of smaller"),
    "2602004": ("2602071", "E2+E3", "same-name duplicate; OB Alisherobod located to 2602071, this polygon has no OB quarter; 98.1% overlap"),
    "2602006": ("2602078", "E2+E3+E4", "same-name duplicate Pastki yuz/Pastkiyuz, one OB quarter for the pair; 98.9% inside 2602078; later ID vintage kept - weakest of the 8, count unaffected if reversed"),
    "2602008": ("2602081", "E2+E3", "OB current Sarbon (former Gulbog); 97.1% overlap of smaller"),
    "2602010": ("2602070", "E2+E3", "OB current Ijodkor (former Barkamol); Ijodkor 98.5% inside Barkamol but much smaller area - remainder unaccounted, possible split"),
    "2602011": ("2602080", "E2+E3", "OB current Ko'hna Mevazor (former Mevazor); 89.8% overlap of smaller"),
    "2602012": ("2602079", "E2+E3", "OB current Temuriylar (former Amir Temur); 98.2% overlap of smaller"),
}
# Regions whose 2025 decision is transcribed (sources.csv): non-abolished = presumed current.
TRANSCRIBED = {"toshkent_region", "andijon", "fargona", "xorazm", "navoiy", "buxoro", "qashqadaryo", "namangan"}
# No-change research conclusion (research_notes_missing_regions.md).
NO_CHANGE = {"qoraqalpogiston", "toshkent_city"}

def canon(legacy_id):  # stable, encodes neither name nor district; never reused
    return f"om-{legacy_id}"

# ---- registry.csv: one row per polygon entity (9,471) ----
# Boundary classes: A official exact-boundary geometry (none proven yet);
# B reconstructed union of whole predecessors (labelled reconstructed, not official);
# C historical polygon, no known change; D split/partial - successor known, dividing
# line unknown, current geometry not drawable; E superseded/duplicate, retained for
# lineage only, not current geography.
rows = []
for pid, (name, code) in sorted(poly.items(), key=lambda kv: int(kv[0])):
    dname, region = district[code]
    if pid in TASHKENT_SURPLUS:
        status, bclass, basis = "superseded_candidate", "E", "Tashkent-city audit: " + TASHKENT_SURPLUS[pid][1]
    elif pid in abolished and pid in splits:
        status, bclass, basis = "abolished_split_2025", "D", "decision transcribed; split line unknown, not drawn"
    elif pid in abolished:
        status, bclass, basis = "abolished_merged_2025", "C", "decision transcribed; polygon is pre-merger geometry"
    elif pid in union_receivers:
        status, bclass, basis = "presumed_current_2026", "B", "reconstructed union of whole predecessors (unions.py); not official geometry"
    elif pid in ambiguous:
        status, bclass, basis = "unknown_ambiguous_match", "C", "name matches 2 polygons in decision; not assigned (match.py)"
    elif region in TRANSCRIBED or region in NO_CHANGE:
        status, bclass, basis = "presumed_current_2026", "C", "not named abolished in transcribed decision" if region in TRANSCRIBED else "no 2025 change found in research; carry-over"
    else:
        status, bclass, basis = "unknown_pending_decision", "C", "2025 decision not yet transcribed for this region; current status unverified"
    rows.append({
        "mahalla_id": canon(pid), "legacy_polygon_id": pid, "name_polygon": name,
        "district_code": code, "district_name": dname, "region_key": region,
        "status": status, "boundary_class": bclass, "status_basis": basis,
        "valid_from": "", "valid_to": "2025" if status.startswith("abolished") else "",
        "geometry_source": "pdlpad/SOATO pinned revision (historical, not cadastral)" if bclass != "B"
                           else "unary_union of predecessor polygons (reconstructed)",
    })

# ---- lineage.csv: many-to-many predecessor -> successor edges ----
lineage = []
for pred, raw in sorted(into_raw.items(), key=lambda kv: int(kv[0])):
    src, entry = mg["ids"][pred][1], mg["ids"][pred][2]
    for s in raw:
        if not s:
            lineage.append([canon(pred), "", "split_part_to_unmapped_receiver" if len(raw) > 1 else "merged_into_unmapped_receiver",
                            src, entry, "E1", "no", "", "receiver named in decision but not matched to a polygon; successor entity pending"])
            continue
        rel = "split_part_to" if len(raw) > 1 else "merged_into"
        drawn = "yes" if pred in union_members else "no"
        note = "share unknown - blank, never estimated" if len(raw) > 1 else \
               ("drawn as reconstructed union" if drawn == "yes" else "whole merger not drawn (receiver/cross-district check in unions.py)")
        lineage.append([canon(pred), canon(s), rel, src, entry, "E1", drawn, "", note])
for pred, (succ, ev, note) in sorted(TASHKENT_SURPLUS.items()):
    lineage.append([canon(pred), canon(succ), "superseded_by_candidate", "tashkent_city_audit_2026", "", ev,
                    "no", "", note + "; pending 2023-24 district boundary annex confirmation"])
for pid, (nm, src, entry) in sorted(mg["ambiguous"].items()):
    lineage.append([canon(pid), "", "ambiguous_match_unresolved", src, entry, "E1", "no", "",
                    f"decision names '{nm}' matching 2 polygons; identity not assigned"])

# ---- aliases.csv: former names from Open Budget titles "Current (Former)" ----
aliases = []
for r in ob:
    m = re.match(r"^(.+?)\s*\((.+)\)\s*$", r["ob_title"] or "")
    ids = [x for x in r["om_mahalla_ids"].split(";") if x]
    if m and ids:
        for pid in ids:  # ambiguous pairs: alias recorded on both, flagged by method
            aliases.append([canon(pid), m.group(2).strip("“”\""), "former_name_openbudget",
                            "openbudget_crosswalk_2026-12-07", r["method"],
                            f"OB current title: {r['ob_title']}"])
# Renamed-current-name aliases established by the Tashkent audit / crosswalk.
aliases.append([canon("2606049"), "Chilonzor-Oqtepa", "current_name_openbudget",
                "openbudget_crosswalk_2026-12-07", "located",
                "polygon name Oq-tepa; OB quarter 7531 Chilonzor-Oqtepa; draft KQL-1937/23 flagged in research notes; count unaffected"])
aliases.append([canon("2603038"), "Abdurahmon Jomiy", "current_name_candidate_openbudget",
                "openbudget_crosswalk_2026-12-07", "unmatched_ob_quarter",
                "polygon Jomiy has no OB quarter; OB quarter 7638 Abdurahmon Jomiy unmatched in same district; alias candidate, not asserted"])

# ---- redirects.csv: successor redirects for old IDs/URLs ----
redirects = []
for pred, raw in sorted(into_raw.items(), key=lambda kv: int(kv[0])):
    succs = [x for x in raw if x]
    if len(raw) == 1 and succs:
        redirects.append([canon(pred), canon(succs[0]), "301", "whole merger: redirect to successor passport"])
    elif len(raw) > 1:
        redirects.append([canon(pred), ";".join(canon(s) for s in succs), "200_disambiguation",
                          "split: no single successor; serve disambiguation page, do not guess a target"
                          + ("; one receiver still unmapped" if len(succs) < len(raw) else "")])
    else:
        redirects.append([canon(pred), "", "410_pending", "receiver unmapped; keep historical page with merger notice until successor entity exists"])
for pred, (succ, ev, note) in sorted(TASHKENT_SURPLUS.items()):
    redirects.append([canon(pred), canon(succ), "301_candidate",
                      "superseded duplicate candidate; enable only after annex confirmation"])

def write_csv(fname, header, data):
    with open(OUT / fname, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(header); w.writerows(data)
    print(fname, len(data))

write_csv("registry.csv", list(rows[0].keys()), [list(r.values()) for r in rows])
write_csv("lineage.csv", ["predecessor_id", "successor_id", "relation", "source_key", "source_entry",
                          "evidence_class", "geometry_drawn", "share_of_predecessor", "note"], lineage)
write_csv("aliases.csv", ["mahalla_id", "alias_name", "alias_type", "source", "match_method", "note"], aliases)
write_csv("redirects.csv", ["old_id", "successor_ids", "action", "note"], redirects)

# ---- validation ----
ids = [r["mahalla_id"] for r in rows]
legacy = [r["legacy_polygon_id"] for r in rows]
known = set(ids)
orphans = [e for e in lineage if e[0] not in known or (e[1] and e[1] not in known)]
graph = defaultdict(list)
for e in lineage:
    if e[1] and e[2] in ("merged_into", "split_part_to", "superseded_by_candidate"):
        graph[e[0]].append(e[1])
cycles, WHITE, GREY, BLACK = [], 0, 1, 2
color = defaultdict(int)
def dfs(u, stack):
    color[u] = GREY
    for v in graph.get(u, []):
        if color[v] == GREY: cycles.append(stack + [v])
        elif color[v] == WHITE: dfs(v, stack + [v])
    color[u] = BLACK
for u in list(graph):
    if color[u] == WHITE: dfs(u, [u])
self_loops = [e for e in lineage if e[0] == e[1] and e[1]]

region_key_by_recon = {"Samarkand": "samarqand", "Fergana": "fargona", "Tashkent region": "toshkent_region",
    "Andijan": "andijon", "Kashkadarya": "qashqadaryo", "Namangan": "namangan", "Surkhandarya": "surxondaryo",
    "Tashkent city": "toshkent_city", "Bukhara": "buxoro", "Khorezm": "xorazm", "Karakalpakstan": "qoraqalpogiston",
    "Navoi": "navoiy", "Jizzakh": "jizzax", "Syrdarya": "sirdaryo"}
by_region = []
for r in recon:
    if r["region"] == "TOTAL": continue
    key = region_key_by_recon[r["region"]]
    reg = [x for x in rows if x["region_key"] == key]
    current = sum(1 for x in reg if x["status"] == "presumed_current_2026")
    unknown = sum(1 for x in reg if x["status"].startswith("unknown"))
    by_region.append({"region": r["region"], "polygons": len(reg), "presumed_current": current,
                      "unknown_status": unknown, "census_2026": int(r["census_2026_01_15"]),
                      "siat_2025": int(r["siat_2025"]),
                      "gap_presumed_plus_unknown_minus_census": current + unknown - int(r["census_2026_01_15"]),
                      "decision_transcribed": r["merger_decision_transcribed"]})

report = {
    "registry_rows": len(rows),
    "duplicate_mahalla_ids": len(ids) - len(set(ids)),
    "duplicate_legacy_ids": len(legacy) - len(set(legacy)),
    "status_counts": dict(Counter(r["status"] for r in rows)),
    "boundary_class_counts": dict(Counter(r["boundary_class"] for r in rows)),
    "lineage_edges": len(lineage),
    "lineage_orphan_endpoints": len(orphans),
    "lineage_self_loops": len(self_loops),
    "successor_cycles": cycles,
    "abolished_matched": len(abolished),
    "splits_undrawn": len(splits),
    "unions_drawn_receivers": len(union_receivers),
    "abolished_in_drawn_unions": len(union_members),
    "abolished_not_drawn": len(abolished - union_members),
    "aliases": len(aliases), "redirects": len(redirects),
    "overlap_pairs_ge5pct_smaller": len(overlaps),
    "overlap_pairs_ge50pct": sum(1 for x in overlaps if x[0] >= 0.5),
    "overlap_pairs_ge90pct": sum(1 for x in overlaps if x[0] >= 0.9),
    "overlap_pairs_ge99pct": sum(1 for x in overlaps if x[0] >= 0.99),
    "tashkent_city": {"polygons": 593, "surplus_candidates": len(TASHKENT_SURPLUS),
                      "after_removing_candidates": 593 - len(TASHKENT_SURPLUS), "official": 585},
    "national_bridge": {
        "polygons": len(rows), "minus_abolished_matched": len(abolished),
        "minus_tashkent_surplus_candidates": len(TASHKENT_SURPLUS),
        "equals_presumed_plus_unknown": len(rows) - len(abolished) - len(TASHKENT_SURPLUS),
        "census_2026": 8992,
        "residual_not_forced": len(rows) - len(abolished) - len(TASHKENT_SURPLUS) - 8992,
        "residual_explanation": "by-region gaps sum to 102: untranscribed regions +88 (Samarkand +63, Syrdarya +18, "
                                "Jizzakh +6 incl. +1 baseline surplus, Surkhandarya +1) and transcribed regions +14 "
                                "(Tashkent region +14 baseline surplus net of matched abolitions, partly offset by "
                                "Fergana -2/Kashkadarya -3 where receivers are unmapped); not forced to 8,992"},
    "by_region": by_region,
}
json.dump(report, open(OUT / "validation_report.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps(report, ensure_ascii=False, indent=1))
