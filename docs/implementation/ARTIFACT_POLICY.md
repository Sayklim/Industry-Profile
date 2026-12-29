# Source and artifact policy (TASK-012)

**`source/` is the only canonical source.** Make changes there.

| Path | Class | Tracked in Git | Rule |
|---|---|---|---|
| `source/` | Canonical source | Yes | Edit here |
| `source/**/{dist,out,.next,node_modules}`, `source/apps/api/src/generated/` | Build output | No | Recreated by `npm ci` and `npm run build` |
| `source/node_modules.{final,old,retry}-*`, `source/source.zip` | Stale leftovers | No | Safe candidates for removal; not removed |
| `source/release/` | Package output | No | Written by `source/scripts/make-package.sh` |
| Root `app.cjs`, `package*.json`, `prisma*`, `dist/`, `web/`, `INSTALL-*.md` | Snapshot of an installed 1.0.0 package | Partly | Do not edit; outdated compared with `source/` |
| `release/`, `industry-directory-node.zip` | Old release bundles | No | Keep until a new package passes its smoke test |
| `server/` | Earlier plain-JavaScript implementation | Yes (sources) | Legacy; receives none of the `source/` fixes; do not deploy without review |
| `data/`, `.env` | Runtime data and secrets | No | Never commit |

## Release process (one only)

On Linux x64, from `source/`: `npm ci`, then `bash scripts/make-package.sh`. The zip is written to
`source/release/`. CI runs the same script and boots the result (see `.github/workflows/ci.yml`).

Reproducibility limit: the script pins direct dependencies to the lockfile versions and applies the same
overrides, but `npm install` resolves transitive dependencies afresh, so two builds made at different
times can differ.

## CI

`.github/workflows/ci.yml` builds and tests on MariaDB 11.4 and MySQL 8.4, repeats the API checks with
Redis, runs the restore drill, audits production dependencies in a separate job, and boots the unzipped
package on Node 22. It has not yet run on a CI server. The page checks need Node 22.22.2+ or 24.15+
(a requirement of the `jsdom` test tool, not of the application).

Nothing was deleted. Removing the stale folders, old bundles or `server/` needs the owner's decision.
