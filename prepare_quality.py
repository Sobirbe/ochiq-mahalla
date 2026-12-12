"""Check every map ID and publish reproducible district coverage and matched-award comparisons."""
import json
from pathlib import Path
from statistics import median
from math import isfinite
import population

ROOT = Path("web/atlas")
YEAR = population.OFFICIAL_LAST


def read(path):
    return json.loads(path.read_bytes())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")))


def similar(a, b):
    return all(0.5 <= x/y <= 2 for x, y in zip(a, b))


def main():
    coverage = read(ROOT / "budget/coverage.json")
    overlaps = read(ROOT / "overlaps.json")
    names = read(ROOT / "names.json")
    ids = {i: d for i, _, d in names}
    assert len(ids) == len(names) and set(overlaps) <= ids.keys()
    totals = population.build()
    seen, projects, out = set(), set(), {}
    for path in sorted(Path("web/passport/d").glob("*.json")):
        district = read(path)
        code, rows = district["code"], district["mahallas"]
        official = population.code_series(totals, code)
        c = coverage["districts"].get(code, {})
        live = c.get("scope") in ("live", "pilot")
        b = read(ROOT / f"budget/{code}.json") if live else {"projects": {}, "unassigned": []}
        awards = b["projects"]
        assert set(awards) <= set(rows), code
        linked = [p for group in awards.values() for p in group]
        other = b["unassigned"]
        assert len(linked) == c.get("matched", 0)
        assert not live or len(linked)+len(other) == c["winners"]
        for p in linked + other:
            assert p["id"] and p["id"] not in projects, p["id"]
            projects.add(p["id"])
        def amount(group):
            return sum(p["grant"] or 0 for p in group)
        stats = dict(n=len(rows), overlap=0, late=0, pop=0, school=0, health=0, compared=0,
                     live=int(live), matched=len(linked), unmatched=len(other), missing=sum(
                         p["grant"] is None for p in linked+other), assigned=amount(linked),
                     pending=amount(other), date=c.get("retrieved"), flags=[])
        samples = {}
        for i, r in rows.items():
            assert ids[i] == code and i not in seen
            seen.add(i)
            share = max((x[3] for x in overlaps.get(i, [])), default=0)
            if share:
                stats["flags"].append([i, r[0], share])
                stats["overlap"] += 1
                r[8] = [None]*len(r[8])
            r[9] = [p for p in r[9] if not share and str(p[0]) not in overlaps]
            r[14:] = [share, None]  # max overlap %, optional peer comparison
            series, edu, health = r[11:14]
            stats["school"] += int(bool(edu and edu[4] == 2))
            stats["health"] += int(bool(health and health[4] == 2 and health[7] and
                                        health[6] is not None and health[6] >= .8*health[7]))
            if not series:
                continue
            assert len(series) == 21 and all(v is None or isfinite(v) and v >= 0 for v in series)
            pop = series[YEAR-2015]
            stats["late"] += int(series[0] == 0 and any(series[1:YEAR-2014]))
            if not pop:
                continue
            stats["pop"] += 1
            if share or not r[5] or not edu or edu[4] != 2 or edu[0] is None:
                continue
            group = awards.get(i)
            if group and all(p["grant"] is not None for p in group) and b["link"][i]["m"] in (
                    "verified_name", "manually_verified", "located"):
                samples[i] = ((pop, pop/r[5]), edu[0], amount(group)/pop)
        for i, (size, access, grant) in samples.items():
            peers = [(a, g) for j, (s, a, g) in samples.items() if i != j and similar(size, s)]
            if len(peers) >= 5:
                rows[i][15] = [len(peers), access, median(a for a, _ in peers), round(grant),
                               round(median(g for _, g in peers))]
                stats["compared"] += 1
        for y in range(2015, 2036):
            total = sum((r[11][y-2015] or 0) for r in rows.values() if r[11])
            assert abs(total - official[y]) <= len(rows), (code, y)
        stats["flags"].sort(key=lambda x: -x[2])
        out[code] = stats
        write(path, district)
    assert seen == set(ids)
    if "known_grants" in coverage:
        assert abs(sum(d["assigned"]+d["pending"] for d in out.values())-coverage["known_grants"]) < 1
    sums = {k: sum(r[k] for r in out.values()) for k in stats if k not in ("date", "flags")}
    write(ROOT / "quality.json", dict(total=sums, districts=out, duplicates=coverage.get("duplicate_rows", 0),
                                     year=YEAR, pairs=sum(map(len, overlaps.values()))//2))
    if "known_grants" in coverage:
        live = [v for v in coverage["districts"].values() if v["scope"] == "live"]
        write(ROOT / "awards.json", dict(first=min(c["first"] for c in live), last=max(c["last"] for c in live),
              date=min(c["retrieved"] for c in live), linked=sums["matched"], amount=sums["assigned"],
              pending=sums["unmatched"], missing=sums["missing"], districts=sums["live"]))
    print("Quality checks:", sums)


if __name__ == "__main__":
    main()
