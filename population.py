"""Population by year for districts, regions and the country: official where it exists, UN-based after.

Rule (agreed with the project lead, December 2026):
  * Official first. SIAT dataset 246 (permanent population on 1 January, thousands) is used for every
    year it covers, 2010-2026, at district, city, region and national level.
  * 2027-2035: projection. The national path follows UN World Population Prospects 2024 (medium
    variant): N(y) = SIAT(2026) x UN_jan(y) / UN_jan(2026), where UN_jan(y) is the mean of the UN
    1 July values of years y-1 and y. Districts continue their 2023-2026 official share trend
    (log-linear in the share of the national total), renormalised so that districts add up to N(y);
    regions are sums of their districts.
  * Mahallas: SIAT publishes no mahalla population. Mahalla figures are the official (or projected)
    district total allocated by each mahalla's mapped share; see prepare_passports.py.
"""
import csv
import math
from pathlib import Path

SIAT = Path("research/siat/current/raw/sdmx_data_246.csv")
WPP = Path("research/projections/wpp2024_uzbekistan.csv")


def _last_year():
    with open(SIAT, encoding="utf-8-sig") as f:
        return max(int(c) for c in next(csv.reader(f)) if c.strip().isdigit())


OFFICIAL_LAST = _last_year()   # the latest year SIAT has published (2026 in December 2026)
YEARS = list(range(2010, 2036))
# Share trend over the last four official years, never before 2023 (the last district re-boundings, Ko‘kdala).
TREND = range(max(2023, OFFICIAL_LAST - 3), OFFICIAL_LAST + 1)


def _official():
    with open(SIAT, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    out = {}
    for r in rows:
        out[r["Code"]] = {y: float(r[str(y)]) * 1000 for y in range(2010, OFFICIAL_LAST + 1) if r.get(str(y))}
    return out


def _un_january():
    with open(WPP) as f:
        july = {int(r["year"]): float(r["pop_thousands_1july"]) for r in csv.DictReader(f)}
    return {y: (july[y - 1] + july[y]) / 2 for y in range(2016, 2036)}


def build():
    """{siat_code: {year: people}} for '1700', the 14 regions and 206 districts, 2010-2035.
    Years <= 2026 are official; later years are projections."""
    off = _official()
    districts = [c for c in off if len(c) == 7]
    regions = [c for c in off if len(c) == 4 and c != "1700"]
    un = _un_january()
    base = off["1700"][OFFICIAL_LAST]
    nat = {y: base * un[y] / un[OFFICIAL_LAST] for y in range(OFFICIAL_LAST + 1, 2036)}
    slope = {}
    for c in districts:
        # Districts created or re-bounded recently report zero for earlier years: trend from usable years only.
        xs = [y for y in TREND if off[c].get(y, 0) > 0]
        if len(xs) < 3:
            slope[c] = 0.0
            continue
        ys = [math.log(off[c][y] / off["1700"][y]) for y in xs]
        mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
        slope[c] = sum((x - mx) * (v - my) for x, v in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
    out = {c: dict(off[c]) for c in off}
    for y, total in nat.items():
        raw = {c: off[c][OFFICIAL_LAST] / base * math.exp(slope[c] * (y - OFFICIAL_LAST)) for c in districts}
        s = sum(raw.values())
        for c in districts:
            out[c][y] = total * raw[c] / s
        out["1700"][y] = total
    for rc in regions:
        kids = [c for c in districts if c.startswith(rc)]
        for y in nat:
            out[rc][y] = sum(out[c][y] for c in kids)
    for y in range(2010, OFFICIAL_LAST + 1):
        assert abs(sum(off[c][y] for c in districts) - off["1700"][y]) < 1000, y
    return out


def code_series(series, code):
    """Series for a site district key; 'a+b' (two SIAT codes merged in the boundary file) is summed."""
    parts = code.split("+")
    years = set.intersection(*(set(series[p]) for p in parts))
    return {y: sum(series[p][y] for p in parts) for y in sorted(years)}


if __name__ == "__main__":
    s = build()
    for y in (2025, 2026, 2027, 2030, 2035):
        print(y, round(s["1700"][y]))
