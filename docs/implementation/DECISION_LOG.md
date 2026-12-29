# Implementation Decision Log

## D-001 — No Git repository available
- **Related task:** TASK-001
- **Date:** 2026-12-29
- **Problem:** The workspace has no `.git` metadata, so branch, commit and file-level baseline operations cannot be performed.
- **Available alternatives:**
  1. Initialize a Git repository and create a baseline commit/tag.
  2. Preserve a file-level archive and mark Git-dependent acceptance as blocked.
  3. Add only an ignore policy and continue planning without a baseline.
- **Selected approach:** Initialize execution documents and `.gitignore`, then mark TASK-001 blocked for missing Git authorization/repository state. Do not initialize Git automatically without explicit authorization.
- **Technical justification:** Destructive or repository-structural operations may conflict with user changes; preserving existing files and avoiding an unauthorized repository initialization is safer.
- **Risks and trade-offs:** No Git rollback/checkpoint until Git is available. Planning continuity remains possible through handoff documents.
- **Consequences:** Implementation tasks depending on TASK-001 cannot be marked completed until a verified baseline exists or the user approves a file-level alternative.

## D-002 — Isolated test database without Docker
- **Related task:** TASK-002
- **Date:** 2026-12-29
- **Selected approach:** Run a second MariaDB process from the installed binaries with its own temporary data directory and port; never touch existing database services or `.env`.
- **Trade-offs:** MariaDB only (no MySQL or Redis coverage locally).

## D-003 — KV expiry is UTC
- **Related task:** TASK-002
- **Problem:** The Prisma driver adapter stores `DATETIME` values as UTC; raw SQL compared them with session-local `NOW(3)`.
- **Selected approach:** Use `UTC_TIMESTAMP(3)` in the KV SQL. No schema or data change.
- **Consequences:** Existing rows are interpreted correctly. CI must run the database in a non-UTC time zone to guard this.
