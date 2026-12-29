# Backup and Restore Checklist (TASK-004)

A backup is **two things taken together**: the database and the data folder (`DATA_DIR`, default `data/`). Take both before any upgrade or database change.

## Back up

1. Database first, then files (an image uploaded in between is then an extra file, never a missing one):
   - `mariadb-dump --single-transaction --default-character-set=utf8mb4 --result-file=database.sql -u <user> -p <database>` (MySQL: `mysqldump`, same options), or Plesk *Databases > Export dump*.
2. Copy the whole data folder, keeping permissions.
3. Keep `.env` in a separate protected location. It holds credentials; never store it in the repository.
4. The dump contains password hashes and session rows. Store it with restricted access.

## Restore

1. Stop the application.
2. Create an **empty** `utf8mb4` database and import: `mariadb --default-character-set=utf8mb4 -u <user> -p <database> < database.sql`.
3. Restore the data folder and give it back to the application user.
4. Point `DATABASE_URL` and `DATA_DIR` at the restored copies and start.
5. Check `/api/health`, sign in, open a profile with a logo.
6. To invalidate sessions that were in the backup, empty `kv_store` (or flush the Redis prefix).

## Rehearsal

`node tests/run.mjs restore` in `source/` (set `TEST_DATABASE_URL`, and `MARIADB_BIN` if the tools are not on `PATH`). It backs up a disposable database and data folder, restores them elsewhere and verifies row counts, table checksums, file hashes, sign-in, a profile and an image.

Last run 2026-12-29: 10 passed, 0 failed (MariaDB 11.5.2, Windows). Not rehearsed: MySQL 8, Plesk's export tool, production-sized data.
