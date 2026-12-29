# Dependency Remediation Matrix (TASK-005, applied in TASK-006)

Source: `npm audit --omit=dev` on 2026-12-29: 7 findings (6 high, 1 moderate) from 4 vulnerable packages. After the change: 0 findings (with and without dev dependencies).

| Package | Was → now | Pulled in by | Advisory | Reachable here? | Decision |
|---|---|---|---|---|---|
| effect | 3.20.0 → 3.22.6 | prisma → @prisma/config | GHSA-7589-6fvf-x4pw (ReDoS) | Configuration loading only | Override, same major |
| mysql2 | 3.24.4 → 3.27.0 | prisma | GHSA-f763-mv98-7rv9 (SQL injection under NO_BACKSLASH_ESCAPES) | No: the app uses the `mariadb` driver | Override, same major |
| unzipper | 0.10.14 → 0.12.5 | exceljs | GHSA-2756-j7rr-9464 (Zip Slip) | No: only the Node streaming reader, never used | Override; see limitation |
| uuid | 8.3.2 → 11.1.1 | exceljs | GHSA-w5hq-g745-h8pq | No: exceljs uses v4 | Override (11.x still supports `require`) |

Rejected: `npm audit fix --force` (would downgrade exceljs to 1.7.0 and move Prisma to a new major).

## Related changes

- `source/scripts/make-package.sh` copies `overrides` into the runtime `package.json`.
- The web app imports `exceljs/dist/exceljs.min.js`. unzipper 0.12 references an optional AWS SDK that broke the server-side prerender bundle of the Node entry.

## Limitations

- The browser bundle of ExcelJS is prebuilt upstream; overrides do not change the code inside it.
- ExcelJS 4.4.0's Node streaming reader already failed intermittently with unzipper 0.10.14 and fails consistently with 0.12.5. The app does not use it. Do not start using it without revisiting this override.
- Remove each override once the parent package requires a patched version.
- Existing `release/` output and the packaged files in the repository root still hold the old versions until rebuilt with `npm run package` (Linux).

## Rollback

Revert the commit and run `npm ci`.
