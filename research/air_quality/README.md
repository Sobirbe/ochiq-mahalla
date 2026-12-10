# Stage 14 — air quality (PM2.5) by mahalla

`pm25.py` (run by `.github/workflows/air-quality.yml`, push to `air-quality-run` or manual dispatch) reads the
ACAG satellite-derived surface PM2.5 product **V6.GL.03** (Shen et al., Washington University in St. Louis; CC BY 4.0)
from the AWS Open Data bucket `satpmdata`: annual means 2015–2024 on a 0.01° grid. All years come from the same
product version, so the series can be compared year to year.

A mahalla's value is the mean of grid cells whose centres fall inside its SOATO boundary (same revision as the rest
of the project). 1,169 small mahallas contain no cell centre and take the cell under a point inside them
(`single_cell = 1`). Nothing is interpolated.

Files: `mahalla_pm25.csv` (µg/m³ by year), `report.json` (files, checksums, grid, summary).
The site build (`prepare_air.py`) turns them into the map layer, mahalla profile series and district summaries.

Limits: an estimate from satellites, a chemical transport model and ground monitors, not a measurement. The 1 km
grid does not resolve street-level differences; neighbouring mahallas look alike. Natural dust is a large share
in Uzbekistan. WHO guideline (2021): annual mean 5 µg/m³; interim targets 35, 25, 15, 10.
