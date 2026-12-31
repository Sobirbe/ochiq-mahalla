FROM node:22-alpine AS assets
WORKDIR /build
RUN npm install --ignore-scripts leaflet@1.9.4 xlsx@0.18.5 @fontsource/inter@5 @fontsource/source-serif-4@5 \
 && mkdir fonts && cp node_modules/@fontsource/inter/files/inter-*-[4-7]00-normal.woff2 node_modules/@fontsource/source-serif-4/files/source-serif-4-*-[467]00-normal.woff2 node_modules/@fontsource/source-serif-4/files/source-serif-4-*-400-italic.woff2 fonts/
FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# Build order (Dec 2026): data first, page code last. The slow data steps (boundaries ~5 min, nearby facilities
# ~2.5 min) depend only on data files and their own scripts, so an edit to a .js/.css/.html file or to app.py /
# pdf_*.py reuses them from the build cache and only the last few steps run again.
# Data files in web/ (everything except .js, .css and .html). Add any new data file type or folder here too.
COPY web/*.json web/*.b64 web/*.zip web/*.png web/
COPY web/care web/care
COPY web/directory web/directory
COPY border.py ./
COPY research/border research/border
COPY research/site_grid.py research/site_grid.py
COPY research/site_grid research/site_grid
RUN python research/site_grid.py --unpack
COPY --from=assets /build/node_modules/leaflet/dist/ web/leaflet/
# SheetJS (Apache-2.0) reads partners' Excel files in the browser on /loyiham; loaded only on that page.
COPY --from=assets /build/node_modules/xlsx/dist/xlsx.full.min.js web/vendor/xlsx.full.min.js
COPY --from=assets /build/fonts/ web/fonts/
COPY prepare_boundaries.py ./
RUN python prepare_boundaries.py
COPY prepare_lite.py .
RUN python prepare_lite.py
# Digital passports and early-warning signals from the Stage 12.2 research database export.
COPY research/stage12 research/stage12
COPY research/stage12_4 research/stage12_4
COPY research/siat/current research/siat/current
COPY research/siat/mahallas research/siat/mahallas
COPY research/boundary_audit/overlaps.json research/boundary_audit/overlaps.json
COPY research/projections research/projections
COPY research/education_accessibility research/education_accessibility
COPY research/health_accessibility research/health_accessibility
COPY research/air_quality/mahalla_pm25.csv research/air_quality/report.json research/air_quality/
COPY research/siat/trade research/siat/trade
COPY research/walking_access research/walking_access
COPY population.py access_status.py prepare_passports.py ./
RUN python prepare_passports.py
# Phase 5.4 walking access: committed research CSVs only; the OSM graph computation
# (research/walking_access.py) runs offline quarterly, never in this build.
COPY research/facilities research/facilities
COPY prepare_walking.py .
RUN python prepare_walking.py
# National map explorer: simplified mahalla shapes and every layer as aligned arrays.
COPY research/kids_models research/kids_models
COPY prepare_atlas.py .
RUN python prepare_atlas.py
COPY research/mergers research/mergers
COPY research/official research/official
RUN python research/mergers/match.py > research/mergers/match_report.txt
RUN python research/mergers/unions.py >> research/mergers/match_report.txt
COPY prepare_districts.py .
RUN python prepare_districts.py
COPY prepare_schools.py .
RUN python prepare_schools.py
COPY prepare_shortlist.py .
RUN python prepare_shortlist.py
COPY prepare_air.py .
RUN python prepare_air.py
COPY prepare_trade.py .
RUN python prepare_trade.py
COPY prepare_health_check.py .
RUN python prepare_health_check.py
# Open Budget: the national files (published/, district status) once checked; the pilot before that.
COPY research/openbudget research/openbudget
COPY prepare_budget.py .
RUN python prepare_budget.py
COPY prepare_benchmarks.py .
RUN python prepare_benchmarks.py
COPY prepare_quality.py .
RUN python prepare_quality.py
COPY prepare_care_geography.py .
RUN python prepare_care_geography.py
COPY research/history_pairs.json.gz research/history_pairs.json.gz
COPY prepare_living.py .
RUN python prepare_living.py
COPY prepare_map_cache.py .
RUN python prepare_map_cache.py
# Per-district nearby facilities for the passport and region/district outlines for the home map.
COPY prepare_nearby.py .
RUN python prepare_nearby.py
# ---- page code and the web app (changes often; everything below is quick) ----
COPY web/*.js web/*.css web/*.html web/
RUN python prepare_map_cache.py --tag
COPY prepare_years.py .
RUN python prepare_years.py
COPY app.py stats.py site_scope.py pdf_passport.py pdf_district.py pdf_region.py datasets.py uzscript.py ./
# Pre-compress large text assets once at build time; app.py serves the .gz copy to browsers that accept gzip.
RUN find web -type f \( -name '*.json' -o -name '*.js' -o -name '*.css' -o -name '*.b64' -o -name '*.html' -o -name '*.svg' \) -size +2k -exec gzip -9 -k -n {} +
COPY smoke.py .
RUN python smoke.py
CMD ["sh","-c","exec gunicorn --bind 0.0.0.0:${PORT:-8080} --workers ${WEB_CONCURRENCY:-2} --threads 4 --timeout 60 --access-logfile - --access-logformat '%(h)s %(t)s \"%(m)s %(U)s\" %(s)s %(b)s %(M)sms' app:app"]
