"""Keep facilities outside Uzbekistan out of "nearest facility" results (Dec 2026).

OpenStreetMap country extracts reach a little past the border, so clinics and kindergartens in neighbouring
countries were offered as the nearest ones. Border: OpenStreetMap land polygon of Uzbekistan at 10 m resolution
(@geo-maps/countries-land-10m 0.6.0, ODbL, a 2017 snapshot), exclaves included.
"""
import json
import math
from pathlib import Path

from shapely.geometry import Point, shape
from shapely.prepared import prep

# ~50 m of tolerance so that a point mapped right on the border line is not dropped.
_UZ = prep(shape(json.loads(Path(__file__).with_name('research').joinpath('border/uz_border.geojson').read_text())).buffer(0.0005))


def inside(lat, lon):
    return _UZ.contains(Point(float(lon), float(lat)))


def within_km(lat, lon, points, km):
    """True if any (lat, lon) in points lies within km of the given place (straight line)."""
    lat, lon, q = float(lat), float(lon), math.pi / 180
    return any(6371 * math.hypot((b - lon) * q * math.cos((a + lat) / 2 * q), (a - lat) * q) <= km for a, b in points)
