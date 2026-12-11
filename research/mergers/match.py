"""Match mahallas named in merger decisions to map polygons.

Input: research/mergers/<region>_<year>.csv (entry, district, mahalla, receiving_mahalla), transcribed
from the regional council decision listed in research/mergers/sources.csv.
Output: web/atlas/mergers.json {mahalla_id: [receiving names, source key, entry]} for every polygon whose
district and name match a mahalla that the decision abolished or merged away, plus a match report.
Names are compared after transliteration-insensitive normalisation; a name that matches several polygons
in one district is reported and not flagged.
"""
import csv
import difflib
import json
import re
import sys
from pathlib import Path

HERE = Path("research/mergers")
OUT = Path("web/atlas")

CYR = dict(zip("абвгдеёжзийклмнопрстуфхцчшщъыьэюяўқғҳ",
               ["a","b","v","g","d","e","yo","j","z","i","y","k","l","m","n","o","p","r","s","t","u","f","x","ts","ch","sh","sh","","i","","e","yu","ya","o","q","g","h"]))


def norm(s):
    """Spelling-insensitive key: Latin/Cyrillic, old and new Latin (o'/u, q/k, h/x), doubled letters."""
    s = s.lower()
    for a in "ʻʼ‘’`ʹ":
        s = s.replace(a, "'")
    s = "".join(CYR.get(c, c) for c in s)
    s = re.sub(r"\b(mfy|mahalla(si)?|fuqarolar|yig'ini)\b", " ", s)
    s = re.sub(r"(shahri|shahar|tumani|tuman)\b", " ", s)
    s = re.sub(r"\b(sh)\b", " ", s)
    s = s.replace("o'", "u").replace("g'", "g").replace("'", "").replace("-", " ").replace(".", " ")
    s = s.replace("ch", "c").replace("sh", "$").replace("kh", "x").replace("h", "x").replace("q", "k")
    s = s.replace("yo", "e").replace("ts", "s")
    s = re.sub(r"(.)\1", r"\1", s)
    return re.sub(r"\s+", "", s)


def dnorm(s):
    """District names keep their kind: Ohangaron shahri and Ohangaron tumani are different districts."""
    kind = "s" if re.search(r"(shahri|shahar|shaxri|shaxar)\b", s.lower()) else "t"  # not "Shahrisabz tumani"
    return norm(s) + "#" + kind


def main():
    meta = json.loads(Path("web/passport/meta.json").read_text())
    names = json.loads((OUT / "names.json").read_text())
    sources = {r["key"]: r for r in csv.DictReader(open(HERE / "sources.csv", encoding="utf-8"))}
    by_region_district = {}
    for code, d in meta["districts"].items():
        for part in d[0].split(";"):  # combined districts ("Namangan shahri; Namangan tumani") answer to each name
            by_region_district.setdefault(d[1], {})[dnorm(part.strip())] = code
    polys = {}
    for mid, name, code in names:
        polys.setdefault(code, {}).setdefault(norm(name), []).append(str(mid))
    out, report, receiving, ambiguous, into_ids = {}, [], {}, {}, {}
    # Entries a later decision withdrew (research/mergers/revoked.csv names the decision): those mahallas stay.
    rv = HERE / "revoked.csv"
    revoked = {(r["key"], r["entry"]) for r in csv.DictReader(open(rv, encoding="utf-8"))} if rv.exists() else set()
    for key, src in sources.items():
        rows = [r for r in csv.DictReader(open(HERE / f"{key}.csv", encoding="utf-8")) if (key, r["entry"]) not in revoked]
        districts = by_region_district[src["region"]]
        gone = {}
        for r in rows:
            code = districts.get(dnorm(r["district"]))
            if not code:
                report.append(f"{key}: district not found: {r['district']}")
                continue
            gone.setdefault((code, r["mahalla"]), {"to": [], "entry": r["entry"]})["to"].append(r["receiving_mahalla"])
        hit = miss = amb = 0
        pid_of = {}
        for (code, name), g in gone.items():
            ids = polys.get(code, {}).get(norm(name), [])
            fuzzy = False
            if not ids:
                near = difflib.get_close_matches(norm(name), list(polys.get(code, {})), n=2, cutoff=0.8)
                if len(near) == 1 and len(polys[code][near[0]]) == 1 and near[0][:3] == norm(name)[:3]:
                    ids, fuzzy = polys[code][near[0]], True
            m = re.match(r"^\s*([^\W\d_])[\w']?\.\s*([^\W\d_]\.\s*)?(.+)$", name)
            if not ids and m:  # "M.Jalil" -> "Muso Jalil", "G'.G'ulom" -> "G'ofur G'ulom"
                first, last = norm(m.group(1)), norm(m.group(3))
                cand = [k for k in polys.get(code, {}) if k.endswith(last) and k.startswith(first) and len(polys[code][k]) == 1]
                if len(cand) == 1:
                    ids, fuzzy = polys[code][cand[0]], True
            if len(ids) == 1:
                out[ids[0]] = [sorted(set(g["to"])), key, g["entry"], int(fuzzy)]
                pid_of[(code, name)] = ids[0]
                if fuzzy:
                    report.append(f"{key}: {name} ({meta['districts'][code][0]}) matched by spelling: {ids[0]}")
                hit += 1
            elif len(ids) > 1:
                amb += 1
                for i in ids:
                    ambiguous[i] = [name, key, g["entry"]]
                report.append(f"{key}: {name} ({meta['districts'][code][0]}) matches {len(ids)} polygons: {', '.join(ids)}")
            else:
                miss += 1
                near = difflib.get_close_matches(norm(name), list(polys.get(code, {})), n=2, cutoff=0.8)
                report.append(f"{key}: {name} ({meta['districts'][code][0]}) not on the map" + (f" (close: {', '.join(near)})" if near else ""))
        # Receiving mahallas, by the same name key within the district (a name match: confirm with the district).
        into = {}
        for (code, name), g in gone.items():
            for to in g["to"]:
                into.setdefault((code, to), []).append(name)
        rhit = 0
        for (code, to), names_from in into.items():
            ids = polys.get(code, {}).get(norm(to), [])
            if len(ids) == 1:
                receiving.setdefault(ids[0], [[], key])[0].extend(sorted(set(names_from)))
                rhit += 1
            elif len(ids) > 1:
                for i in ids:
                    ambiguous.setdefault(i, [to, key, ""])
        # Map ID of each receiving mahalla, per merged mahalla (only where both sides are on the map, one-to-one).
        for (code, name), g in gone.items():
            if (code, name) in pid_of:
                tos = [polys.get(code, {}).get(norm(t), []) for t in sorted(set(g["to"]))]
                into_ids[pid_of[(code, name)]] = [t[0] if len(t) == 1 else None for t in tos]
        report.insert(0, f"{key}: {len(gone)} mahallas named, {hit} matched, {amb} ambiguous, {miss} not on the map; {rhit} of {len(into)} receiving mahallas matched")
    (OUT / "mergers.json").write_text(json.dumps({"sources": sources, "ids": out, "receiving": receiving, "ambiguous": ambiguous, "into_ids": into_ids},
                                                 ensure_ascii=False, separators=(",", ":")))
    return report


if __name__ == "__main__":
    print("\n".join(main()))
