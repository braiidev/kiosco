#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

for f in config.js js/app.js js/lib/*.js; do
  node --input-type=module --check < "$f" || { echo "SYNTAX FAIL: $f"; exit 1; }
done

for id in topbar clock date weather gear engine search-input rail dots overlay backdrop; do
  grep -q "id=\"$id\"" index.html || { echo "MISSING #$id"; exit 1; }
done

for id in colors type space buttons fields panels icons; do
  grep -q "id=\"$id\"" styleguide.html || { echo "MISSING styleguide #$id"; exit 1; }
done

test -f manifest.webmanifest || { echo "MISSING manifest.webmanifest"; exit 1; }
test -f sw.js || { echo "MISSING sw.js"; exit 1; }
grep -q 'rel="manifest"' index.html || { echo "MISSING manifest link"; exit 1; }
python3 -m json.tool manifest.webmanifest > /dev/null || { echo "MANIFEST INVALID"; exit 1; }
for f in js/lib/*.js; do
  grep -q "./$f" sw.js || { echo "SW MISSING: $f"; exit 1; }
done

echo "SMOKE PASS"
