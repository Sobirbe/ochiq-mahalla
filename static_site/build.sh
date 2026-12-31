#!/bin/sh
# Build the static (GitHub Pages) version: the same data steps as the Dockerfile, then static_site/export.py.
# Changes files under web/, so run it in a throwaway checkout (the workflow does).
set -eu
pip install -q -r requirements.txt
npm install --no-save --ignore-scripts --silent --prefix "${TMPDIR:-/tmp}/om-assets" leaflet@1.9.4 xlsx@0.18.5 @fontsource/inter@5 @fontsource/source-serif-4@5 qrcode-generator@1.4.4
N="${TMPDIR:-/tmp}/om-assets/node_modules"
mkdir -p web/leaflet web/vendor web/fonts
cp -r "$N/leaflet/dist/." web/leaflet/
cp "$N/xlsx/dist/xlsx.full.min.js" web/vendor/
cp "$N/qrcode-generator/qrcode.js" web/vendor/
cp "$N"/@fontsource/inter/files/inter-*-[4-7]00-normal.woff2 "$N"/@fontsource/source-serif-4/files/source-serif-4-*-[467]00-normal.woff2 "$N"/@fontsource/source-serif-4/files/source-serif-4-*-400-italic.woff2 web/fonts/
# Every Python and compression step of the Dockerfile, in order (smoke.py included, so both versions pass the same checks).
grep -E '^RUN (python|find) ' Dockerfile | sed 's/^RUN //' > "${TMPDIR:-/tmp}/om-steps.sh"
sh -eu "${TMPDIR:-/tmp}/om-steps.sh"
python static_site/export.py
