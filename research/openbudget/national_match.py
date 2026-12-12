"""Open Budget nationwide: districts and mahallas matched to Ochiq Mahalla, a check per district, and the files the
site build reads.

Steps (all offline, from the collection on the openbudget-data branch, research/openbudget/national/):
 1. Districts. Open Budget district (id, title, region) -> Ochiq Mahalla district code (SOATO), by region and by
    normalised name (Cyrillic look-alike letters, apostrophes, "shaxri"/"shahri", "tumani"). Exactly one candidate
    in the same region is a verified match; anything else waits in the review list. A person can confirm a pair in
    district_map_manual.csv (who, when, why), which is applied first.
 2. Mahallas. crosswalk.match() inside every matched district (the same rules as the pilot, manual confirmations in
    crosswalk_manual.csv applied first).
 3. Check per district. A district is published unless its own match is not verified (by name, by its mahallas
    or by a person), an official project ID repeats with different contents (identical repeats from overlapping
    list pages count once), or it lists no winner. Two further checks are reported with it and do not hold it back
    (decision of the project lead, 2026-12-11):
      - a winning project whose mahalla is not matched one-to-one is listed as "not linked", with no money on any
        mahalla;
      - where the official envelope is published (two latest seasons), the general winners are compared with the
        general envelope plus partnership funds and the deputies' winners with their quota (both ceilings, 0.5 % and
        0.1 % tolerance); an overshoot is shown on the profile with its size. Seasons with no published envelope are
        reported as "not available".
    Open items go to the review list.
 4. Files: openbudget_district_map.csv, openbudget_mahalla_crosswalk.csv (all districts),
    openbudget_district_status.csv, openbudget_review.csv and published/ (gzipped copies of the official lists the
    build reads; no personal or banking fields, which the collector never stores).

Nothing is invented: no amounts, statuses or matches are filled in. Missing values stay empty.

Usage: python3 research/openbudget/national_match.py NAMES_JSON MERGERS_JSON [NATIONAL_DIR]
       (names.json and mergers.json from a site build: web/atlas/)
"""
import csv, difflib, gzip, json, re, shutil, sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import crosswalk as CW  # noqa: E402

LOOK = str.maketrans("аоесрхуАОЕСРХКМТНВ", "aoecpxyAOECPXKMTHB")
OUT_DIR = HERE  # tests point this elsewhere
OM_DISTRICTS = HERE.parents[0] / "education_accessibility" / "district_accessibility.csv"


CYR = {"а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "yo", "ж": "j", "з": "z", "и": "i", "й": "y", "к": "k",
       "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "x", "ц": "ts",
       "ч": "ch", "ш": "sh", "щ": "sh", "ъ": "", "ь": "", "э": "e", "ю": "yu", "я": "ya", "ў": "oʻ", "қ": "q", "ғ": "gʻ", "ҳ": "h"}


def latin(s):
    """Uzbek Cyrillic title -> Latin; a mostly Latin title only gets its Cyrillic look-alike letters replaced."""
    s = s or ""
    cyr = sum(1 for ch in s if "\u0400" <= ch <= "\u04ff")
    lat = sum(1 for ch in s if "a" <= ch.lower() <= "z")
    if cyr <= lat:
        return s.translate(LOOK)
    return "".join(CYR.get(ch, CYR.get(ch.lower(), ch)) for ch in s)


def dkey(s):
    """Key for a district or region title: Latin script, no apostrophes, unified kind words."""
    s = latin(s).lower()
    s = re.sub(r"[ʼʻ‘’'`ʹ]", "", s)
    s = s.replace("shaxri", "shahri").replace("shaxar", "shahar")
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r" tumani$", " t", s)
    s = s.replace("shahri", "shahri")
    s = re.sub(r" shahri$", " sh", s)
    return s


def rkey(s):
    s = dkey(s)
    for w in (" viloyati", " respublikasi"):
        s = s.replace(w, "")
    return s


def read_csv(p):
    if not p.exists():
        return []
    op = gzip.open if p.suffix == ".gz" else open
    with op(p, "rt", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write_csv(p, rows, fields=None):
    if not rows and not fields:
        return
    with p.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields or list(rows[0]), lineterminator="\n")
        w.writeheader(); w.writerows(rows)


REGION = {"qoraqalpogiston": "qoraqalpogiston", "andijon": "andijon", "buxoro": "buxoro", "jizzax": "jizzax", "qashqadaryo": "qashqadaryo",
          "navoiy": "navoiy", "namangan": "namangan", "samarqand": "samarqand", "surxondaryo": "surxondaryo", "sirdaryo": "sirdaryo",
          "toshkent": "toshkent_region", "toshkent sh": "toshkent_city", "fargona": "fargona", "xorazm": "xorazm"}


def dname(s):
    """Spelling-insensitive district key that keeps the kind (city or district)."""
    s = latin(s)
    return CW.norm(s) + ("#s" if re.search(r"(?i)(shahri|shahar|shaxri|shaxar)\b", s) else "#t")


def evidence(quarters, names):
    """Share of an Open Budget district's mahallas whose name matches a map polygon of a candidate district exactly."""
    keys = {CW.norm(n) for _, n in names}
    qs = [q for q in quarters if q.get("title")]
    if not qs:
        return 0.0
    return sum(1 for q in qs if any(k in keys for k in CW.keys(q["title"]))) / len(qs)


def district_map(ob, meta, quarters, polys):
    """Open Budget district -> Ochiq Mahalla district. A unique name match in the same region is a match (the share of
    its mahallas found by exact name is recorded; every mahalla is still matched on its own). Without one, a district
    whose mahallas clearly sit in one map district (at least 60 %, and 25 points ahead of the next) is matched by its
    mahallas: this covers spelling variants and districts created after the map (they map to the district they were
    carved from). Several Open Budget districts may map to one map district; the map's combined districts (e.g.
    Namangan shahri; Namangan tumani) are one district on the map."""
    by_region = defaultdict(dict)
    for code, (name, reg, _) in meta.items():
        for part in name.split(";"):
            by_region[reg][dname(part.strip())] = code
    regions = {str(r["id"]): r["title"] for r in ob["regions"]["regions"]}
    manual = {r["ob_district_id"]: r for r in read_csv(HERE / "district_map_manual.csv")}
    rows = []
    for d in sorted(ob["districts"], key=lambda d: (d["region_id"], d["title"])):
        reg = regions.get(str(d["region_id"]), "")
        slug = REGION.get(rkey(reg), "")
        base = {"ob_district_id": d["id"], "ob_district": d["title"], "ob_region_id": d["region_id"], "ob_region": reg}
        q = quarters.get(str(d["id"]), [])
        if str(d["id"]) in manual:
            m = manual[str(d["id"])]
            rows.append({**base, "om_district_code": m["om_district_code"], "om_district": meta.get(m["om_district_code"], [""])[0], "method": "manually_verified",
                         "mahalla_share": "", "note": f"manual: {m['verified_by']}, {m['verified_on']}; {m['note']}"})
            continue
        codes = [c for c, v in meta.items() if v[1] == slug]
        share = sorted(((evidence(q, polys.get(c, [])), c) for c in codes), reverse=True)
        best, second = (share + [(0, ""), (0, "")])[:2]
        named = by_region.get(slug, {}).get(dname(d["title"]))
        # SOATO 1735218, https://stat.uz/uploads/docs/SOATO%20enkbc.pdf#page=119
        # Qonliko‘l (portal) / Qanliko‘l (atlas). Never expand this spelling rule nationally.
        if (not named and slug == "qoraqalpogiston" and str(d["id"]) == "13"
                and d["title"].strip() == "Қонликўл тумани"
                and by_region[slug].get(dname("Qanliko‘l tumani")) == "1735218"
                and best[1] == "1735218" and best[0] >= .5 and best[0] > second[0]):
            rows.append({**base, "om_district_code": best[1], "om_district": meta[best[1]][0],
                         "method": "verified_name", "mahalla_share": f"{best[0]:.2f}",
                         "note": "Qonliko‘l / Qanliko‘l alias. SOATO 1735218, stat.uz SOATO table p.119. Individual quarters matched separately."})
            continue
        if named:
            sh = dict((c, v) for v, c in share).get(named, 0)
            rows.append({**base, "om_district_code": named, "om_district": meta[named][0], "method": "verified_name", "mahalla_share": f"{sh:.2f}",
                         "note": "" if sh >= 0.5 or not q else "few mahalla names match (spelling); each mahalla is checked on its own"})
        elif best[0] >= 0.6 and best[0] - second[0] >= 0.25:
            rows.append({**base, "om_district_code": best[1], "om_district": meta[best[1]][0], "method": "verified_by_mahallas", "mahalla_share": f"{best[0]:.2f}",
                         "note": "name differs; its mahallas are in this district"})
        else:
            rows.append({**base, "om_district_code": best[1] if best[0] else "", "om_district": meta[best[1]][0] if best[0] else "", "method": "unmatched",
                         "mahalla_share": f"{best[0]:.2f}", "note": "no district of this name, and its mahallas do not point to one district"})
    return rows


DOK = ("verified_name", "verified_by_mahallas", "manually_verified")


def points(nat):
    """Project locations: monitoring visits (recorded on site) and the portal's project point, where not 0,0.
    The pilot's records count too. official_id -> [(lon, lat)]."""
    pts = defaultdict(list)
    for src in (nat / "monitoring.csv", HERE / "pilot" / "monitoring.csv", nat / "projects.csv", HERE / "pilot" / "projects.csv"):
        for r in read_csv(src):
            try:
                x, y = float(r.get("longitude") or 0), float(r.get("latitude") or 0)
            except ValueError:
                continue
            if 55 < x < 74 and 37 < y < 46:  # inside Uzbekistan's bounding box; 0,0 and swapped pairs drop out
                pts[r["official_id"]].append((x, y))
    return pts


def locate(rows_by, dmap, by_d, polys, bdir, nat):
    """Place Open Budget mahallas that no name matches by where their projects are.

    Only the map mahallas of the Open Budget district's own map district are considered: a point elsewhere does not
    vote. Each located project votes once, for the map mahalla holding most of its points. An Open Budget mahalla is
    placed ("located") when at least two thirds of its located projects vote for one map mahalla that no Open Budget
    mahalla is matched to yet. Checked on the pilot: the voted mahalla was the name-verified one for 26 of 29 Open
    Budget mahallas, and each of the 3 misses was a neighbour that already had its own match, which the "not matched
    yet" condition rules out."""
    from shapely.geometry import Point, shape
    from shapely.strtree import STRtree
    geo = {}
    for f in bdir.glob("*.json"):
        if f.name == "extents.json":
            continue
        for ft in json.loads(f.read_text())["features"]:
            geo[str(ft["properties"]["id"])] = shape(ft["geometry"])
    pts = points(nat)
    ok_m = ("verified_name", "manually_verified")
    code_of = {str(d["ob_district_id"]): d["om_district_code"] for d in dmap}
    taken = defaultdict(set)
    for did, rs in rows_by.items():
        for r in rs:
            if r["method"] in ok_m:
                taken[code_of[did]].update(str(r["om_mahalla_ids"]).split(";"))
    picks = defaultdict(list)
    for did, rs in rows_by.items():
        code = code_of[did]
        cand = [i for i, _ in polys.get(code, []) if i in geo]
        if not cand:
            continue
        tree = STRtree([geo[i] for i in cand])
        for r in rs:
            if r["method"] in ok_m or not r["ob_quarter_id"]:
                continue
            votes, n = Counter(), 0
            for w in by_d.get(did, []):
                if str(w["ob_quarter_id"]) != str(r["ob_quarter_id"]):
                    continue
                hit = Counter(cand[k] for x, y in pts.get(w["official_id"], []) for k in tree.query(Point(x, y), predicate="within"))
                if hit:
                    n += 1
                    votes[hit.most_common(1)[0][0]] += 1
            if not n:
                continue
            top, k = votes.most_common(1)[0]
            if k / n >= 2 / 3 and top not in taken[code]:
                picks[(code, top)].append((r, k, n))
    names = {i: n for v in polys.values() for i, n in v}
    for (code, top), rs in picks.items():
        if len(rs) > 1:  # two Open Budget mahallas located in one map mahalla: left for review
            continue
        r, k, n = rs[0]
        r["note"] = (r["note"] + "; " if r["note"] else "") + f"was {r['method']}"
        r.update({"om_mahalla_ids": top, "om_names": names.get(top, ""), "method": "located", "confidence": "medium",
                  "verification": f"project locations: {k} of {n} located projects in this mahalla"})


def main(names_path, mergers_path, nat=None, meta_path=None, boundaries=None):
    nat = Path(nat) if nat else HERE / "national"
    meta = json.loads(Path(meta_path or Path(names_path).parents[1] / "passport" / "meta.json").read_text())["districts"]
    names = json.loads(Path(names_path).read_text())
    mg = json.loads(Path(mergers_path).read_text())
    ob = json.loads((nat / "districts.json").read_text())
    quarters = json.loads((nat / "quarters.json").read_text())
    winners, seen, exact_dups = [], set(), 0
    for w in read_csv(nat / "winners.csv"):  # the same record listed twice (list pages overlap) counts once
        k = tuple(w.items())
        if k in seen:
            exact_dups += 1; continue
        seen.add(k); winners.append(w)
    env = json.loads((nat / "envelope.json").read_text()) if (nat / "envelope.json").exists() else {"districts": {}, "seasons": []}

    polys = defaultdict(list)
    for i, n, c in names:
        polys[c].append((str(i), n))
    for code in meta:  # combined map districts ("1714401+1714212") hold the polygons of each part
        if "+" in code:
            for part in code.split("+"):
                polys[code] += polys.get(part, [])
    dmap = district_map(ob, meta, quarters, polys)
    write_csv(OUT_DIR / "openbudget_district_map.csv", dmap)
    by_d = defaultdict(list)
    for w in winners:
        by_d[str(w["district_id"])].append(w)
    manual = CW.load_manual()
    rows_by = {}
    for dm in dmap:
        if dm["method"] in DOK:
            did = str(dm["ob_district_id"])
            rows_by[did] = [r for r in CW.match(quarters.get(did, []), by_d.get(did, []), polys.get(dm["om_district_code"], []), mg, manual, did, dm["om_district_code"])
                            if r["method"] != "polygon_without_ob_quarter"]
    # A polygon claimed by Open Budget mahallas of two districts is not one-to-one either.
    claims = Counter(r["om_mahalla_ids"] for rs in rows_by.values() for r in rs if r["method"] == "verified_name")
    for rs in rows_by.values():
        for r in rs:
            if r["method"] == "verified_name" and claims[r["om_mahalla_ids"]] > 1:
                r["method"], r["confidence"], r["verification"], r["note"] = "ambiguous", "low", "automatic", "claimed by two Open Budget mahallas"
    bdir = Path(boundaries) if boundaries else Path(names_path).parents[1] / "boundaries"
    if bdir.exists():
        locate(rows_by, dmap, by_d, polys, bdir, nat)
    # A confirmed spelling alone cannot put a winner on another district's profile.
    for dm in dmap:
        allowed = {i for i, _ in polys.get(dm["om_district_code"], [])}
        for r in rows_by.get(str(dm["ob_district_id"]), []):
            if r["method"] in ("verified_name", "manually_verified", "located") and str(r["om_mahalla_ids"]) not in allowed:
                r.update(method="district_conflict", confidence="low", note="Mapped ID outside this district. Review historical boundaries.")
    cw_all, status, review = [], [], []
    for code in sorted({dm["om_district_code"] for dm in dmap if dm["method"] in DOK}):
        dids = [str(dm["ob_district_id"]) for dm in dmap if dm["om_district_code"] == code and dm["method"] in DOK]
        used = {i for d in dids for r in rows_by[d] for i in str(r["om_mahalla_ids"]).split(";") if i}
        for i, n in polys.get(code, []):
            if i not in used:
                gone = mg["ids"].get(i)
                cw_all.append({"ob_quarter_id": "", "ob_title": "", "ob_district_id": dids[0], "ob_status": "", "om_district_code": code, "om_mahalla_ids": i,
                               "om_names": n, "method": "polygon_without_ob_quarter", "confidence": "", "valid_for": "", "verification": "",
                               "note": ("merged in 2025 into " + ", ".join(gone[0])) if gone else "no Open Budget quarter of this name"})
    for dm in dmap:
        did, code = str(dm["ob_district_id"]), dm["om_district_code"]
        W = by_d.get(did, [])
        st = {"ob_district_id": did, "ob_district": dm["ob_district"], "ob_region": dm["ob_region"], "om_district_code": code, "om_district": dm["om_district"],
              "district_match": dm["method"], "winners": len(W), "granted_uzs": sum(int(float(w["granted_amount_uzs"])) for w in W if w["granted_amount_uzs"]),
              "projects_matched": 0, "projects_open": 0, "mahallas_to_review": 0, "duplicates": 0, "envelope": "", "envelope_over": "", "status": "held", "reason": "", "notes": ""}
        reasons, notes = [], []
        dup = [k for k, v in Counter(w["official_id"] for w in W).items() if v > 1]
        st["duplicates"] = len(dup)
        if dup:
            reasons.append(f"{len(dup)} duplicate official IDs")
        if dm["method"] not in DOK:
            reasons.append("district match: " + dm["method"])
            review.append({"kind": "district", "ob_district_id": did, "ob_district": dm["ob_district"], "ob_region": dm["ob_region"], "ob_quarter_id": "",
                           "ob_title": "", "projects": len(W), "suggested_om_id": code, "suggested_om_name": dm["om_district"], "why": dm["method"] + (": " + dm["note"] if dm["note"] else "")})
            st["projects_open"] = len(W)
        else:
            rows = rows_by[did]
            cw_all += rows
            ok = {str(r["ob_quarter_id"]) for r in rows if r["method"] in ("verified_name", "manually_verified", "located") and r["om_mahalla_ids"] and ";" not in str(r["om_mahalla_ids"])}
            n_q = Counter(w["ob_quarter_id"] for w in W)
            st["projects_matched"] = sum(v for q, v in n_q.items() if q in ok)
            st["projects_open"] = len(W) - st["projects_matched"]
            for r in rows:
                q = str(r["ob_quarter_id"])
                if q and q not in ok and n_q.get(q):
                    st["mahallas_to_review"] += 1
                    review.append({"kind": "mahalla", "ob_district_id": did, "ob_district": dm["ob_district"], "ob_region": dm["ob_region"], "ob_quarter_id": q,
                                   "ob_title": r["ob_title"], "projects": n_q[q], "suggested_om_id": r["om_mahalla_ids"], "suggested_om_name": r["om_names"],
                                   "why": r["method"] + (": " + r["note"] if r["note"] else "")})
            if n_q.get(""):
                notes.append(f"{n_q['']} projects name no mahalla")
            if st["projects_open"]:
                notes.append(f"{st['projects_open']} projects in {st['mahallas_to_review']} mahallas not matched (shown as not linked)")
        # Envelope reconciliation where the official envelope is published.
        checks = []
        for season, e in (env["districts"].get(did) or {}).items():
            if not e or not e.get("totalBudgetSum"):
                checks.append(season + ": not available"); continue
            S = [w for w in W if f"{w['year']}-{w['season']}" == season]
            if any(not w["granted_amount_uzs"] for w in S):
                checks.append(season + ": granted amount missing"); continue
            dep = sum(float(w["granted_amount_uzs"]) for w in S if w["deputy_project"] == "True")
            gen = sum(float(w["granted_amount_uzs"]) for w in S if w["deputy_project"] != "True")
            cap = (e.get("budgetSum") or 0) + (e.get("partnershipBudgetSum") or 0)
            dq = e.get("deputyBudgetSum") or 0
            good = gen <= cap * 1.005 and dep <= dq * 1.001
            checks.append(f"{season}: {'ok' if good else 'MISMATCH'} (general {gen:.0f} of {cap:.0f}; deputies {dep:.0f} of {dq:.0f})")
            if not good:
                notes.append(season + " winners above the published envelope")
                st["envelope_over"] = (st.get("envelope_over") or "") + f"{season}:{(gen / cap - 1) * 100 if cap else 0:.1f};"
                review.append({"kind": "envelope", "ob_district_id": did, "ob_district": dm["ob_district"], "ob_region": dm["ob_region"], "ob_quarter_id": "", "ob_title": "",
                               "projects": len(S), "suggested_om_id": code, "suggested_om_name": dm["om_district"], "why": checks[-1]})
        if not W:
            reasons.append("no winning projects listed")
        st["envelope"] = "; ".join(checks) or "not available"
        st["reason"] = "; ".join(reasons)
        st["notes"] = "; ".join(notes)
        st["status"] = "held" if reasons else "live"
        status.append(st)

    open_q = {(r["ob_district_id"], str(r["ob_quarter_id"])) for r in cw_all if r["ob_quarter_id"] and r["method"] not in ("verified_name", "manually_verified", "located")}
    (OUT_DIR / "openbudget_priority.txt").write_text("".join(w["official_id"] + "\n" for w in winners if (str(w["district_id"]), str(w["ob_quarter_id"])) in open_q))
    # A map district is published only when every Open Budget district mapped to it passed.
    held_codes = {s["om_district_code"] for s in status if s["status"] != "live"}
    for s in status:
        s["map_district_status"] = "live" if s["om_district_code"] and s["om_district_code"] not in held_codes else "held"
    write_csv(OUT_DIR / "openbudget_mahalla_crosswalk.csv", cw_all)
    write_csv(OUT_DIR / "openbudget_district_status.csv", status)
    write_csv(OUT_DIR / "openbudget_review.csv", sorted(review, key=lambda r: (r["ob_region"], r["ob_district"], -int(r["projects"]))),
              ["kind", "ob_district_id", "ob_district", "ob_region", "ob_quarter_id", "ob_title", "projects", "suggested_om_id", "suggested_om_name", "why"])
    pub = OUT_DIR / "published"
    pub.mkdir(exist_ok=True)
    for name in ("winners.csv", "projects.csv", "execution.csv", "monitoring.csv"):
        if (nat / name).exists():
            with (nat / name).open("rb") as f, gzip.GzipFile(pub / (name + ".gz"), "wb", mtime=0) as g:
                shutil.copyfileobj(f, g)
    for name in ("seasons.json", "envelope.json", "status.json"):
        if (nat / name).exists():
            shutil.copy(nat / name, pub / name)
    live = [s for s in status if s["map_district_status"] == "live"]
    summary = {"exact_duplicates_dropped": exact_dups, "districts": len(status), "live": len(live), "held": len(status) - len(live),
               "map_districts_live": len({s["om_district_code"] for s in live}), "winners": len(winners),
               "winners_live": sum(s["winners"] for s in live), "review_items": len(review),
               "district_match": dict(Counter(d["method"] for d in dmap)), "mahalla_match": dict(Counter(r["method"] for r in cw_all))}
    (pub / "summary.json").write_text(json.dumps(summary, indent=1))
    print(json.dumps(summary, indent=1))
    return summary


if __name__ == "__main__":
    main(*sys.argv[1:4])
