# Industry directory (የኢንዱስትሪ ማውጫ): installation guide

Version 1.0.0 · Next.js 16.5 + React 19.3 + Tailwind CSS 4.3 · NestJS 12.7 · MySQL/MariaDB with Prisma ORM 7.10 · Redis (optional)

This zip holds a ready-to-run app: one Node.js program serves the web pages and the REST API. Nothing has to be built on the server.

## What you need

| | Minimum | Tested here |
|---|---|---|
| Linux server (x64) | glibc 2.28 or newer (AlmaLinux/Rocky 8+, Ubuntu 20.04+, Debian 11+) | Ubuntu 24.04 |
| Node.js | 22.12 or newer (24 or 26 LTS recommended) | 22.24, 26.15 |
| Database | MySQL 8.0+ or MariaDB 10.6+, utf8mb4 | MariaDB 10.11 and 11.8, MySQL 8.4 |
| Redis | optional; without it, sign-in sessions are kept in the database | Redis 7.0 and 8.12 |

Windows Plesk servers are not covered (the bundled password library is built for Linux).

## Which route to take

| Route | Needs | Best when |
|---|---|---|
| **A. Plesk Node.js extension** | the Node.js extension on your subscription; no SSH or root | normal Plesk hosting with Node.js |
| **B. System service + Plesk proxy** | root SSH on the server | your own VPS with Plesk; you also want Redis |
| **C. Docker** | Plesk Docker extension, or any server with Docker; root SSH recommended | you want the app, database and Redis together |

Shared hosting without Node.js cannot run this app.

## Before you start (all routes)

1. **Database.** In Plesk: *Websites & Domains > Databases > Add Database*. Note the database name, user, password and host (usually `localhost`). Route C brings its own database instead.
2. **Database address.** Write it as one line: `mysql://USER:PASSWORD@127.0.0.1:3306/DATABASE`. If the password has `@ # / : ? %` in it, write those as `%40 %23 %2F %3A %3F %25`, or pick a password with letters and digits only.
3. **Data folder.** Uploaded logos and the first-run setup key are kept in `DATA_DIR` (default `data/` inside the app folder). Back it up together with the database.

---

## Route A: Plesk Node.js extension (no root)

Not yet tried on a real Plesk server; the steps follow Plesk's own documentation, and the same files were tested with plain Node.js.

1. *Files*: upload `industry-directory-node-1.0.0.zip` to your domain's home folder (next to `httpdocs`, not inside it) and choose *Extract*. You get a folder `industry-directory-node`.
2. *Websites & Domains > (domain) > Node.js > Enable Node.js*, then set:
   - **Node.js version**: 22 or newer
   - **Application root**: `/industry-directory-node`
   - **Document root**: `/industry-directory-node/public` (an empty folder, so every request goes to the app)
   - **Application mode**: production
   - **Application startup file**: `app.cjs` (Plesk's Passenger starts apps with `require()`; this small file starts the ES-module app)
3. **Settings**: either open `industry-directory-node/.env.example` in the File Manager, fill it in and save it as `.env`, or add the same names under *Custom environment variables*. You need at least `DATABASE_URL`. Leave `REDIS_URL` empty unless your host gives you Redis.
4. You don't need *NPM install*: `node_modules` is in the zip. (If you press it, it reinstalls the same versions from the internet.)
5. Press **Restart App**, then open `https://your-domain/`. The app creates its tables by itself and sends you to the setup page.
6. **First admin**: in the File Manager open `industry-directory-node/data/setup-key.txt`, copy the key into the setup page, and choose the admin's username and password. There is no default password. The key file disappears once the admin exists.
7. *SSL/TLS Certificates*: turn on a Let's Encrypt certificate and HTTPS redirect.

Passenger may run more than one copy of the app; that is fine, because sessions live in the database or Redis.

## Route B: system service and Plesk proxy (root SSH)

1. **Node.js**: Plesk's Node.js extension already has Node in `/opt/plesk/node/<version>/bin/node`. Or install Node.js 24/26 LTS from your distribution or NodeSource. Check: `node -v`.
2. **Redis** (recommended here): `apt install redis-server` (Debian/Ubuntu) or `dnf install redis` (Alma/Rocky). In its config (`/etc/redis/redis.conf` or `/etc/redis.conf`) keep `bind 127.0.0.1 ::1` and add `requirepass A-LONG-PASSWORD`. Then `systemctl enable --now redis-server` (on Alma/Rocky the service is `redis`).
3. Unzip and install:
   ```
   unzip industry-directory-node-1.0.0.zip && cd industry-directory-node
   sudo bash deploy/install.sh
   ```
   This copies the app to `/opt/industry-directory`, makes a system user `industry`, and installs the `industry-directory` service. Your `.env` and `data/` are kept on updates.
4. Edit `/opt/industry-directory/.env`: `DATABASE_URL`, `REDIS_URL=redis://:A-LONG-PASSWORD@127.0.0.1:6379`, `PORT=3000`.
5. `sudo systemctl start industry-directory` and check `journalctl -u industry-directory -e` for "Listening on".
6. In Plesk: *Websites & Domains > (domain) > Apache & nginx Settings > Additional directives for HTTPS*: paste `deploy/plesk-apache-directives.txt` (nginx-only domains: `deploy/plesk-nginx-directives.txt`).
7. Open `https://your-domain/` and create the admin with the key from `/opt/industry-directory/data/setup-key.txt`.

## Route C: Docker (app + MariaDB + Redis)

The compose file uses the official `node:26`, `mariadb:11.8` and `redis:8` images and mounts the unzipped app read-only, so no image is built.

1. Unzip the package on the server, then:
   ```
   cd industry-directory-node/deploy/docker
   cp .env.example .env      # set the three passwords (letters and digits only)
   docker compose up -d
   ```
   Redis is not reachable from outside; the app listens only on `127.0.0.1:3000` (`APP_PORT`).
2. Plesk: *Websites & Domains > (domain) > Docker Proxy Rules > Add Rule*: URL `/`, container `industry-directory-app-1`, port `3000`. Without Plesk, use the proxy lines in `deploy/plesk-nginx-directives.txt`.
3. Setup key: `docker compose exec app cat /data/setup-key.txt`.

Plesk's *Docker > Stacks* can also start a compose file, but I am not sure how it resolves the relative path `../..` to the app folder. If the app container finds no files, replace `../..` with the full path of the `industry-directory-node` folder, or start it over SSH as above.

---

## After installing

- **Users and roles**: the admin adds users under the person icon > *Users*. New users get a temporary password, shown once, and must change it at first sign-in.
  - Admin: everything, including delete, the content page and users.
  - Editor: add and edit companies, import from Excel; cannot delete.
  - Viewer: view only. Visitors who are not signed in are viewers too, unless `PUBLIC_READ=false`.
- **Sample data**: set `SEED_ON_FIRST_START=true` before the first start to load the 3 test companies and the home text from the claude.ai page (logos not included). Or export companies to Excel from the claude.ai page and use *Import from Excel* here.
- **API**: `/api/docs` (Swagger UI) and `/api/openapi.json`. Turn them off with `OPENAPI_DOCS=false`.
- **Backups**: the database (Plesk *Databases > Export dump*, or `mysqldump`) and the data folder.

## Updating

Replace the program files (`dist`, `web`, `prisma`, `node_modules`, `app.cjs`, `package*.json`) with the new zip's, keep `.env` and `data/`, and restart. New database changes are applied at start (`AUTO_MIGRATE=true`). Route B: run `sudo bash deploy/install.sh` from the new folder.

## Commands (SSH, in the app folder)

| Command | What it does |
|---|---|
| `node dist/cli.js check` | tests the database and Redis settings |
| `node dist/cli.js migrate` | creates or updates the tables (also done at start) |
| `node dist/cli.js seed` | loads the sample data into an empty database |
| `node dist/cli.js create-admin <user> "<Full name>"` | adds an admin with a temporary password (if you are locked out) |
| `node dist/cli.js reset-password <user>` | gives a user a new temporary password |

## Security built in

Passwords are hashed with argon2id; there are no default passwords. Sessions use a random HttpOnly cookie (SameSite=Lax, Secure over HTTPS), end after 2 idle hours or 12 hours, and end on all devices after a password change, reset, role change or when an account is disabled. Every change needs a CSRF token and a same-site origin. Sign-in is limited to 5 wrong tries per user and 20 per address in 15 minutes, plus request limits. Roles are checked on the server for every request. Images are checked by content and served with a fixed type. Every change is written to a change log (*Change log* in the person menu).

## Troubleshooting

- **"Could not connect to the database"**: check `DATABASE_URL`, and that the user has rights on the database. With MySQL 8 on another server, add `?ssl=true`.
- **Setup page says an admin already exists**: sign in, or use `create-admin` over SSH.
- **Signed out after every request behind a proxy**: keep `TRUST_PROXY=1` and the `X-Forwarded-Proto` line in the proxy directives.
- **Plesk shows "require() of ES Module is not supported"**: the startup file must be `app.cjs`, not `dist/main.js`.
