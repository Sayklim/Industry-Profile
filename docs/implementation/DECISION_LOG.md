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

## D-004 — Dependency remediation with overrides
- **Related task:** TASK-005/006
- **Selected approach:** npm `overrides` for `effect`, `mysql2`, `unzipper`, `uuid`, copied into the packaged `package.json`. The web app imports the ExcelJS browser bundle.
- **Trade-offs:** Overrides must be reviewed when the parent packages are upgraded. See DEPENDENCY_REMEDIATION.md.

## D-005 — Profile revision is mandatory
- **Related task:** TASK-007
- **Selected approach:** 400 `invalid` when `rev` is absent or not a positive integer. The shipped web app already sends it.

## D-006 — Serialization of admin changes and setup
- **Related tasks:** TASK-008, TASK-009
- **Selected approach:** Admin edits and deletes lock all `users` rows (`FOR UPDATE`, fixed order). Setup, where there is no user row yet, locks one `kv_store` row. No schema change.
- **Trade-offs:** User-table writes wait during an admin edit; negligible at this user count.

## D-007 — HSTS opt-in, CSP unchanged
- **Related task:** TASK-010
- **Selected approach:** HSTS only when `HSTS_MAX_AGE` > 0, without `includeSubDomains` or `preload`. CSP keeps `unsafe-inline`.
- **Technical justification:** Browsers remember HSTS, so it must be an operator choice. The static Next.js export relies on inline scripts and cannot use per-request nonces.
- **Consequences:** Removing `unsafe-inline` remains open (build-time hashes are one option).

## D-008 — Image normalization with sharp
- **Related task:** TASK-011
- **Selected approach:** `sharp` (already in the lockfile through Next.js), same output format, fixed limits in code. Files with appended content are accepted and the content is dropped, not rejected, because some cameras append data.
- **Risks:** A second native dependency. The Linux package must be built on Linux x64; sharp's prebuilt binaries need a CPU with x86-64-v2 and a reasonably current glibc (check the target server).

## D-009 — CI on GitHub Actions
- **Related task:** TASK-014
- **Selected approach:** GitHub Actions, the backlog's suggested default (no remote is configured, so no other system is implied). Throwaway databases without passwords, read-only token, no secrets, nothing deployed or published.
- **Consequences:** Move the steps if the project is hosted elsewhere. Actions are referenced by major version tag; pin them to commit hashes if required by policy.

## D-010 — API contracts are documentation only
- **Related task:** TASK-015
- **Decision (approved by the owner, 2026-12-29):** Describe update, list and error contracts in OpenAPI without validating requests against the new classes. Leave pagination to TASK-022.
- **Consequences:** Unknown fields keep being dropped as before. The classes can drift from the code; API tests check the routes and the main schemas.
