"""Lightweight district boundaries for the passport locator map and the map's selected-mahalla outline.

web/boundaries/<code>.json keeps full precision (GeoJSON downloads, PDF). This writes
web/boundaries/lo/<code>.json: Douglas-Peucker simplification (~8 m tolerance) and 5-decimal coordinates
(~1 m), which is visually identical at locator-map scale and about a tenth of the size.
"""
import json
from pathlib import Path

SRC, OUT = Path("web/boundaries"), Path("web/boundaries/lo")
TOL = 0.00008  # degrees, ~8 m


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        norm = (dx * dx + dy * dy) ** 0.5 or 1e-12
        best, idx = 0.0, None
        for i in range(a + 1, b):
            x, y = pts[i]
            d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / norm
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]


def ring(r):
    # A closed ring starts and ends at the same point, which gives Douglas-Peucker no baseline:
    # split it at the vertex farthest from the start and simplify both halves.
    x0, y0 = r[0]
    far = max(range(len(r)), key=lambda i: (r[i][0] - x0) ** 2 + (r[i][1] - y0) ** 2)
    s = dp(r[: far + 1], TOL)[:-1] + dp(r[far:], TOL) if 0 < far < len(r) - 1 else dp(r, TOL)
    if len(s) < 4:  # keep tiny rings valid
        s = r[:: max(1, len(r) // 4)] + [r[0]]
    return [[round(x, 5), round(y, 5)] for x, y in s]


def geom(g):
    if g["type"] == "Polygon":
        return {"type": "Polygon", "coordinates": [ring(r) for r in g["coordinates"]]}
    if g["type"] == "MultiPolygon":
        return {"type": "MultiPolygon", "coordinates": [[ring(r) for r in p] for p in g["coordinates"]]}
    return g


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    before = after = 0
    for f in sorted(SRC.glob("1*.json")):
        fc = json.loads(f.read_text())
        fc["features"] = [dict(x, geometry=geom(x["geometry"])) for x in fc["features"]]
        text = json.dumps(fc, ensure_ascii=False, separators=(",", ":"))
        (OUT / f.name).write_text(text)
        before += f.stat().st_size
        after += len(text.encode())
    print(f"lite boundaries: {before // 1024} KB -> {after // 1024} KB")


if __name__ == "__main__":
    main()
