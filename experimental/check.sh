#!/usr/bin/env bash
set -euo pipefail
npm install --no-save --no-audit --no-fund --package-lock=false --ignore-scripts fake-indexeddb@6.2.4 esbuild@0.25.12 playwright-core@1.55.0
python3 experimental/build.py
node_modules/.bin/esbuild experimental/client.js --bundle --outfile=_site/builder-experimental/memory.js
python3 -m http.server 8080 --bind 127.0.0.1 --directory _site >/tmp/sn-experiment.log 2>&1 &
trap 'kill $!' EXIT
curl -fsS --retry 5 --retry-connrefused http://127.0.0.1:8080/builder-experimental/ >/dev/null
node experimental/test.cjs
