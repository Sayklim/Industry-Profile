#!/bin/bash
# Builds everything and makes the install zip: dist/industry-directory-node-<version>.zip
# Run from the repository root on Linux x64 (the bundled node_modules hold Linux x64 builds of argon2).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
VER=$(node -p "require('./package.json').version")
OUT="$ROOT/release"; STAGE="$OUT/industry-directory-node"
mkdir -p "$OUT"
if [ -e "$STAGE" ]; then mv "$STAGE" "$OUT/.old-stage-$(date +%s)"; fi
mkdir -p "$STAGE"

npm run build -w @idx/shared
npm run build -w @idx/api
NEXT_TELEMETRY_DISABLED=1 npm run build -w @idx/web

# API: compiled JS, with the shared rules copied in (so the runtime needs no workspace link).
cp -a apps/api/dist "$STAGE/dist"
cp -a packages/shared/dist "$STAGE/dist/shared"
python3 - "$STAGE/dist" <<'PY'
import os, sys, re
root = sys.argv[1]
for d, _, fs in os.walk(root):
    if os.path.join(root, "shared") in d: continue
    for f in fs:
        if not f.endswith(".js"): continue
        p = os.path.join(d, f); s = open(p, encoding="utf-8").read()
        rel = os.path.relpath(os.path.join(root, "shared", "index.js"), d).replace(os.sep, "/")
        if not rel.startswith("."): rel = "./" + rel
        n = s.replace('from "@idx/shared"', 'from "%s"' % rel)
        if n != s: open(p, "w", encoding="utf-8").write(n)
PY
! grep -rq '"@idx/shared"' "$STAGE/dist" || { echo "shared import left in dist"; exit 1; }
cp -a apps/web/out "$STAGE/web"
mkdir -p "$STAGE/prisma" "$STAGE/seed" "$STAGE/data"
cp -a apps/api/prisma/schema.prisma apps/api/prisma/migrations "$STAGE/prisma/"
cp apps/api/prisma.config.ts "$STAGE/prisma.config.ts"
cp apps/api/seed/current-data.json "$STAGE/seed/"
cp app.cjs .env.example "$STAGE/"
cp -a deploy "$STAGE/deploy"
cp docs/INSTALL-am.md docs/INSTALL-en.md docs/README.md "$STAGE/" 2>/dev/null || true
touch "$STAGE/data/.keep"; mkdir -p "$STAGE/public"; touch "$STAGE/public/.keep"

# Runtime package.json: the API's dependencies at the exact versions in package-lock.json.
node - "$STAGE" <<'JS'
const fs = require("fs"), path = require("path"), stage = process.argv[2];
const lock = require("./package-lock.json"), api = require("./apps/api/package.json"), root = require("./package.json");
const ver = n => (lock.packages["apps/api/node_modules/" + n] || lock.packages["node_modules/" + n] || {}).version;
const deps = {};
for (const n of Object.keys(api.dependencies)) if (!n.startsWith("@idx/")) deps[n] = ver(n) || api.dependencies[n];
const pkg = { name: "industry-directory", version: root.version, private: true, type: "module", description: root.description,
  engines: { node: ">=22.12" }, main: "dist/main.js",
  scripts: { start: "node dist/main.js", migrate: "node dist/cli.js migrate", seed: "node dist/cli.js seed", check: "node dist/cli.js check" },
  dependencies: deps, overrides: root.overrides };
fs.writeFileSync(path.join(stage, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
JS
(cd "$STAGE" && npm install --omit=dev --no-audit --no-fund --ignore-scripts=false >/dev/null)
# Source code, so the app can be rebuilt or changed.
mkdir -p "$STAGE/source"
tar --exclude=node_modules --exclude=dist --exclude=out --exclude=.next --exclude=release --exclude=data \
    --exclude='apps/api/src/generated' --exclude='.env' -cf - package.json package-lock.json app.cjs .env.example apps packages deploy scripts tests docs 2>/dev/null | tar -xf - -C "$STAGE/source"
if [ -e "$OUT/industry-directory-node-$VER.zip" ]; then mv "$OUT/industry-directory-node-$VER.zip" "$OUT/.old-$(date +%s).zip"; fi
(cd "$OUT" && zip -qry "industry-directory-node-$VER.zip" industry-directory-node -x 'industry-directory-node/data/*' 'industry-directory-node/data/' && ls -la "industry-directory-node-$VER.zip")
