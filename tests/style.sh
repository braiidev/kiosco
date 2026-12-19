#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

css="css/styles.css"
root_end=$(grep -n '^}' "$css" | head -1 | cut -d: -f1)
body=$(tail -n +"$((root_end + 1))" "$css")
fail=0

if echo "$body" | grep -nE '#[0-9a-fA-F]{3,8}'; then
  echo "STYLE FAIL: color hex fuera de :root"
  fail=1
fi

if echo "$body" | grep -nE 'border-radius:' | grep -vE 'var\(|50%'; then
  echo "STYLE FAIL: border-radius mágico (usá tokens)"
  fail=1
fi

if echo "$body" | grep -nE 'font-size:' | grep -vE 'var\('; then
  echo "STYLE FAIL: font-size fuera de la escala"
  fail=1
fi

if [ "$fail" -eq 0 ]; then echo "STYLE PASS"; fi
exit "$fail"
