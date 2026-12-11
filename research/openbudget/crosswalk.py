"""Open Budget mahallas (quarters) → Ochiq Mahalla polygons, within one district (pilot).

Matching, in order, always inside the same district (never by name alone):
  manually_verified  confirmed by a person (research/openbudget/crosswalk_manual.csv: who, when, why); applied first
  verified_name   exact match after spelling normalisation (Latin/Cyrillic, apostrophes, o'/u, q/k, h/x, MFY suffixes)
                  to exactly one polygon of the district
  merged_into     the Open Budget mahalla receives polygons that a 2025 council decision merged into it
                  (research/mergers): listed with the predecessor polygons, which keep their historical IDs
  probable        one close spelling (similarity >= 0.85, same first three letters); needs manual review
  ambiguous       the name fits several polygons
  unmatched       no polygon fits
Only verified_name and manually_verified rows may carry mahalla-level money on the site; the others stay in the review list.

Usage: python3 research/openbudget/crosswalk.py NAMES_JSON MERGERS_JSON OB_DISTRICT_ID OM_DISTRICT_CODE
       (names.json and mergers.json from a site build: web/atlas/)
"""
import csv, difflib, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mergers"))
from match import norm as _norm  # noqa: E402  spelling key of the merger matcher


KAA = str.maketrans({"ı": "i", "ә": "a", "Ә": "a", "ө": "o", "Ө": "o", "ү": "u", "Ү": "u", "ң": "n", "Ң": "n", "қ": "q", "ғ": "g", "ѕ": "q", "Ѕ": "q", "á": "a", "Á": "a", "ǵ": "g", "Ǵ": "g", "ó": "o", "Ó": "o", "ú": "u", "Ú": "u", "ń": "n", "Ń": "n"})  # also Karakalpak Latin  # ѕ: қ in some Karakalpak titles


def norm(s):
    """Open Budget titles are Cyrillic: write ў as u (Latin o' becomes u in the shared key), Karakalpak letters as
    their Uzbek ones, drop the kind words of village and auls (OFY, QFY, "nomli"), then the shared key."""
    s = s.replace("ў", "u").replace("Ў", "U").translate(KAA).replace('"', " ").replace("«", " ").replace("»", " ")
    s = re.sub(r"(?i)\b(ofy|qfy|ovul fuqarolar yig.ini|nomli|м\.?\s?ф\.?\s?й\.?|m\.f\.y\.?)(?=\s|$)", " ", s)
    s = re.sub(r"(?i)w", "u", s)  # Karakalpak Latin w = Uzbek o'/u
    return _norm(s)


def initials(title, name):
    """"Алишер Навоий" and "A.Navoiy": the same last name, and the map name's initials are the first letters of the
    other words. Only ever offered for review, never matched automatically."""
    t = [w for w in re.split(r"[\s.]+", title) if w]
    n = [w for w in re.split(r"[\s.]+", name) if w]
    if len(t) < 2 or len(n) < 2 or norm(t[-1]) != norm(n[-1]):
        return False
    ini = [norm(w)[:1] for w in t[:-1]]
    return all(len(w.rstrip(".")) <= 2 for w in n[:-1]) and [norm(w)[:1] for w in n[:-1]] == ini


def keys(title):
    """A title and, for "Name (Other name)", each of its two names: either may be the one on the map."""
    m = re.match(r"^(.*?)\s*\(([^)]*)\)\s*$", title or "")
    return [norm(title)] if not m else [norm(m.group(1)), norm(m.group(2))]

HERE = Path(__file__).resolve().parent


def load_manual():
    mp = HERE / "crosswalk_manual.csv"
    if not mp.exists():
        return {}
    with mp.open(encoding="utf-8") as f:
        return {r["ob_quarter_id"]: r for r in csv.DictReader(f)}


def match(quarters, history, polys, mg, manual, ob_district, om_code):
    """Crosswalk rows for one district. quarters: today's Open Budget mahallas of the district; history: project rows
    (ob_quarter_id, ob_quarter, year, season) that may name mahallas missing from today's list; polys: [(id, name)] of
    the Ochiq Mahalla district."""
    quarters = [dict(q) for q in quarters]
    current = {str(q["id"]) for q in quarters}
    for r in history:
        if r["ob_quarter_id"] and r["ob_quarter_id"] not in current:
            current.add(r["ob_quarter_id"])
            quarters.append({"id": int(r["ob_quarter_id"]), "title": r["ob_quarter"], "status": "HISTORICAL (named by a " + str(r["year"]) + "-" + str(r["season"]) + " project)"})
    key = {}
    for i, n in polys:
        key.setdefault(norm(n), []).append((i, n))
    receivers = {}  # receiving polygon -> predecessor polygons merged into it (by the 2025 decision)
    pids = {i for i, _ in polys}
    for pid, row in mg["ids"].items():
        if pid in pids:
            for to in row[0]:
                for i, n in key.get(norm(to), []):
                    receivers.setdefault(i, []).append(pid)
    rows = []
    for q in sorted(quarters, key=lambda q: q["title"]):
        ks = keys(q["title"])
        k = ks[0]
        if str(q["id"]) in manual:
            mr = manual[str(q["id"])]
            rows.append({"ob_quarter_id": q["id"], "ob_title": q["title"], "ob_district_id": ob_district, "ob_status": q.get("status"),
                         "om_district_code": om_code, "om_mahalla_ids": mr["om_mahalla_id"], "om_names": mr["om_name"], "method": "manually_verified",
                         "confidence": "high", "valid_for": "Open Budget list of " + (q.get("updated_at") or "")[:10],
                         "verification": f"manual: {mr['verified_by']}, {mr['verified_on']}", "note": mr["note"]})
            continue
        hits = [key[x] for x in ks if x in key]
        hit = hits[0] if len(hits) == 1 or (hits and all(h == hits[0] for h in hits)) else ([i for h in hits for i in h] if hits else [])
        method, conf, ids, note = "unmatched", "none", [], ""
        if len(hit) == 1:
            method, conf, ids = "verified_name", "high", [hit[0][0]]
            if hit[0][0] in receivers:
                note = "2025 merger: predecessors " + ",".join(receivers[hit[0][0]]) + " keep their own historical IDs"
        elif len(hit) > 1:
            method, conf, ids = "ambiguous", "low", [i for i, _ in hit]
        else:
            near = difflib.get_close_matches(k, list(key), n=2, cutoff=0.8)
            if len(near) == 1 and near[0][:3] == k[:3] and len(key[near[0]]) == 1:
                method, conf, ids, note = "probable", "medium", [key[near[0]][0][0]], "spelling differs: " + key[near[0]][0][1]
            else:
                ini = [(i, n) for i, n in polys if initials(q["title"], n)]
                if len(ini) == 1:
                    method, conf, ids, note = "probable", "medium", [ini[0][0]], "initials: " + ini[0][1]
        rows.append({"ob_quarter_id": q["id"], "ob_title": q["title"], "ob_district_id": ob_district, "ob_status": q.get("status"),
                     "om_district_code": om_code, "om_mahalla_ids": ";".join(ids),
                     "om_names": ";".join(n for i, n in polys if i in ids), "method": method, "confidence": conf,
                     "valid_for": "Open Budget list of " + (q.get("updated_at") or "")[:10], "verification": "automatic" if method != "verified_name" else "automatic, exact",
                     "note": note})
    # One polygon claimed by two Open Budget mahallas is not a verified one-to-one match: demote both to ambiguous.
    from collections import Counter
    claims = Counter(r["om_mahalla_ids"] for r in rows if r["method"] == "verified_name")
    for r in rows:
        if r["method"] == "verified_name" and claims[r["om_mahalla_ids"]] > 1:
            r["method"], r["confidence"], r["verification"], r["note"] = "ambiguous", "low", "automatic", "two Open Budget mahallas share this name"
    used = {i for r in rows for i in str(r["om_mahalla_ids"]).split(";") if i}
    for i, n in polys:
        if i not in used:
            gone = mg["ids"].get(i)
            rows.append({"ob_quarter_id": "", "ob_title": "", "ob_district_id": ob_district, "ob_status": "", "om_district_code": om_code,
                         "om_mahalla_ids": i, "om_names": n, "method": "polygon_without_ob_quarter", "confidence": "",
                         "valid_for": "", "verification": "",
                         "note": ("merged in 2025 into " + ", ".join(gone[0])) if gone else "no Open Budget quarter of this name"})
    return rows


def main(names_path, mergers_path, ob_district, om_code):
    """Pilot (one district) from research/openbudget/pilot/."""
    names = json.loads(Path(names_path).read_text())
    mg = json.loads(Path(mergers_path).read_text())
    quarters = json.loads((HERE / "pilot" / "quarters.json").read_text())["quarters"]
    with (HERE / "pilot" / "projects.csv").open(encoding="utf-8") as f:
        history = list(csv.DictReader(f))
    polys = [(str(i), n) for i, n, c in names if c == om_code]
    rows = match(quarters, history, polys, mg, load_manual(), ob_district, om_code)
    out = HERE / "openbudget_mahalla_crosswalk.csv"
    with out.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n"); w.writeheader(); w.writerows(rows)
    from collections import Counter
    c = Counter(r["method"] for r in rows)
    print(dict(c), "OM polygons", len(polys))
    return c


if __name__ == "__main__":
    main(*sys.argv[1:5])
