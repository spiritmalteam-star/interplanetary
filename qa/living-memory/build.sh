#!/usr/bin/env bash
# Builds the Living Memory test page (the real component + engine, without the rest of the site) into /tmp/lt-harness.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p /tmp/lt-harness
npx esbuild qa/living-memory/entry.tsx --bundle --format=esm --outfile=/tmp/lt-harness/app.js --alias:@=./src --jsx=automatic --define:process.env.NODE_ENV='"production"' --minify --log-level=warning
npx esbuild qa/living-memory/cycles.tsx --bundle --format=esm --outfile=/tmp/lt-harness/cycles.js --alias:@=./src --jsx=automatic --define:process.env.NODE_ENV='"production"' --minify --log-level=warning
python3 - <<'PY'
s = open("src/app/globals.css").read()
i = s.index("/*  LIVING TIMELINES (Akashic, 2026-12-16)"); i = s.rindex("/* ----", 0, i)
open("/tmp/lt-harness/lt.css", "w").write(s[i:])
PY
cp qa/living-memory/index.html /tmp/lt-harness/index.html
sed 's#app.js#cycles.js#' qa/living-memory/index.html > /tmp/lt-harness/cycles.html
echo "built — serve with: (cd /tmp/lt-harness && python3 -m http.server 8765)"
