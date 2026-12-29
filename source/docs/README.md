# Industry directory (የኢንዱስትሪ ማውጫ), Node.js edition

**በአጭሩ (Amharic summary):** ይህ የኢንዱስትሪ ማውጫው በ Next.js (React፣ TypeScript፣ Tailwind CSS) ፊት ገጽ፣ በ NestJS REST API (OpenAPI)፣ በ MySQL/MariaDB ከ Prisma ORM ጋር እና በ Redis እንደገና የተገነባበት ስሪት ነው። የ claude.ai ገጹ ሁሉም ተግባራት (7 ደረጃ ቅጽ፣ ዳሽቦርድ፣ የይዘት አስተዳደር፣ Excel/CSV መላክና ማስገባት፣ አማርኛ/እንግሊዝኛ፣ ብርሃናማ/ጨለማ ገጽታ) አሉት፤ መግቢያና ሚናዎች (አስተዳዳሪ፣ አርታዒ፣ ተመልካች) በሰርቨሩ ላይ ይረጋገጣሉ። ለመጫን `INSTALL-am.md` ን ይመልከቱ።

## What is in the zip

```
industry-directory-node/
  app.cjs            startup file for Plesk's Node.js extension (Passenger); elsewhere: node dist/main.js
  dist/              compiled NestJS server (API + serves the web app), dist/shared = shared rules
  web/               Next.js static export (HTML, JS, CSS, fonts)
  prisma/            Prisma schema and SQL migrations (applied at start, no Prisma CLI needed)
  node_modules/      runtime packages (Linux x64), so no npm install is needed on the server
  seed/              sample data exported from the claude.ai page (3 companies, home text)
  public/            empty folder: document root for Plesk's Node.js extension
  deploy/            systemd service, install.sh, Plesk Apache/nginx directives, docker/docker-compose.yml
  .env.example       settings
  source/            full source code (monorepo) and tests
```

## Architecture

- **One Node.js process.** NestJS serves `/api/*` and the Next.js static export for every other path. This keeps Plesk hosting simple (one app, one port) and works with Passenger. Pages fetch their data from the API in the browser; nothing is rendered on the server per request.
- **Monorepo** (`source/`): `packages/shared` (strings, lists, validation, duplicate check, Excel/CSV rules, ported line by line from the original page and used by both sides), `apps/api` (NestJS), `apps/web` (Next.js App Router).
- **Data model** (Prisma, MySQL): `users`, `profiles` (record as JSON plus name, sector, region, city columns and a `rev` version number), `site` (CMS home text and lists), `news`, `uploads`, `audit_log`, `revisions` (change counters for live reload), `kv_store` (sessions when there is no Redis).
- **Redis**: sessions, sign-in counters and request limits. Without `REDIS_URL` the same data goes to the `kv_store` table, which also works with several processes.
- **Roles** are enforced by a global guard on every route: viewer < editor < admin. Delete, content and users are admin only, on the server.
- **Safe concurrent edits**: a profile save must send the `rev` it started from; a newer stored version gives `409 conflict` and the page says so instead of overwriting.
- **Server-side validation** uses the same rules as the form (required fields, phone/email/website format, E.C. year range, female ≤ total, list values).

## Versions (checked on npm, 24 Dec 2026)

| Package | Version | Note |
|---|---|---|
| next / react / react-dom | 16.5.3 / 19.3.1 | static export (`output: "export"`) |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | Brand System tokens in `@theme` |
| @nestjs/core, common, platform-express | 12.7.6 | ESM-only since v12; Express 5 |
| @nestjs/swagger / @nestjs/throttler | 12.2.0 / 6.8.0 | |
| prisma, @prisma/client, @prisma/adapter-mariadb | 7.10.1 | Prisma 8.0.1 is out, but its MySQL/MariaDB support is Early Access (Prisma docs); 7 gets fixes until June 2028 |
| typescript | 6.0.3 | TypeScript 7.1.2 is out, but Nest's CLI needs 6 and TS 7 has no compiler API yet |
| argon2 / ioredis / helmet | 0.45.3 / 6.2.0 / 9.0.0 | |
| exceljs | 4.4.0 | browser only; same library as the original page, now bundled instead of loaded from a CDN |

## Develop

```
npm install
npm run build                 # shared -> api (prisma generate + tsc) -> web (next build)
cp .env.example apps/api/.env # set DATABASE_URL
cd apps/api && node dist/cli.js migrate && WEB_DIR=../web/out node dist/main.js
```

Open http://127.0.0.1:3000/. For page work, rebuild the web app (`npm run build -w @idx/web`); the server serves `apps/web/out`.

## Tests

- `node tests/api.test.mjs <base-url> <data-dir>`: 75 API checks on a fresh database (setup key, sign-in, CSRF, origin, roles, validation, conflicts, content, news, uploads, user management, lockout, OpenAPI, health).
- `node tests/ui.test.cjs <base-url> <data-dir>` (needs `npm i jsdom`, set `JSDOM_PATH`): 56 page checks in jsdom against the running server (setup, visitor, directory, CSV/Excel export, the 7-step form, conflict message, dashboard, CMS, news, CSV import preview, users, forced password change, editor limits, delete, change log).

Run on 24 Dec 2026: API 75/75 with MariaDB 10.11 + Redis 7.0, MariaDB 10.11 without Redis, MySQL 8.4 without Redis, and the Docker route (Node 26.15, MariaDB 11.8, Redis 8.12); pages 56/56 from source and from the unzipped package. Not tested: a real Plesk server, Passenger, and a real browser (none could run in the build environment).

## Make the zip

`bash scripts/make-package.sh` (Linux x64) builds everything and writes `release/industry-directory-node-<version>.zip`.
