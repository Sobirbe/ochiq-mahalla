FROM node:22-alpine AS assets
WORKDIR /build
RUN npm install --ignore-scripts maplibre-gl@5.6.1 leaflet@1.9.4
FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY web web
COPY --from=assets /build/node_modules/maplibre-gl/dist/maplibre-gl.js web/maplibre.js
COPY --from=assets /build/node_modules/maplibre-gl/dist/maplibre-gl.css web/maplibre.css
COPY --from=assets /build/node_modules/leaflet/dist/ web/leaflet/
COPY app.py observatory.geojson ./
COPY prepare_boundaries.py .
RUN python prepare_boundaries.py
# Pre-compress large text assets once at build time; app.py serves the .gz copy to browsers that accept gzip.
RUN find web -type f \( -name '*.json' -o -name '*.js' -o -name '*.css' -o -name '*.b64' -o -name '*.html' \) -size +2k -exec gzip -9 -k -n {} +
COPY smoke.py .
RUN python smoke.py
CMD ["sh","-c","exec gunicorn --bind 0.0.0.0:${PORT:-8080} --workers ${WEB_CONCURRENCY:-2} --threads 4 --timeout 60 --access-logfile - app:app"]
