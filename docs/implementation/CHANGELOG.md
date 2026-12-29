# Implementation Changelog

## 2026-12-29

### TASK-001 — Establish clean source recovery point
- **Status:** Completed
- **Description:** Initialized execution tracking and protected sensitive/generated files with a root `.gitignore`.
- **Changes made:**
  - Created `.gitignore`.
  - Created implementation session handoff and execution-history documents.
- **Files created:**
  - `.gitignore`
  - `docs/implementation/SESSION_HANDOFF.md`
  - `docs/implementation/CHANGELOG.md`
  - `docs/implementation/TEST_RESULTS.md`
  - `docs/implementation/DECISION_LOG.md`
- **Files modified:**
  - `docs/implementation/IMPLEMENTATION_TRACKER.md`
- **Files removed:** None
- **Dependencies changed:** None
- **Database changes:** None
- **Compatibility considerations:** Existing `.env.example` is retained and `.env` is excluded; runtime behavior unchanged.
- **Verification outcome:** PASS — Git initialized, baseline commit d731a01 created, tag baseline-2026-12-29 created, secret `.env` excluded.
- **Commit reference:** d731a01 (baseline); follow-up planning/verification commit to be recorded separately.

## 2027-01-05

### TASK-002 — Reproduce build and test baseline
- **Status:** Blocked
- **Description:** Verified frontend/backend typechecks and the full monorepo production build. API/UI suites could not run safely because an isolated database and JSDOM are unavailable.
- **Changes made:** No application source changes.
- **Files created:** None
- **Files modified:**
  - `docs/implementation/CHANGELOG.md`
  - `docs/implementation/TEST_RESULTS.md`
  - `docs/implementation/IMPLEMENTATION_TRACKER.md`
  - `docs/implementation/TASK_BACKLOG.md`
  - `docs/implementation/SESSION_HANDOFF.md`
- **Files removed:** None
- **Dependencies changed:** None
- **Database changes:** None
- **Compatibility considerations:** Existing `.env` was not used or modified.
- **Verification outcome:** Frontend PASS; backend PASS; full build PASS; API/UI suites BLOCKED.
- **Commit reference:** To be included with the documentation checkpoint commit.

## 2026-12-29 (execution run TASK-002 to TASK-015)

Note: the 2027-01-05 heading above was mis-dated; the workstation date for this run is 2026-12-29. No `EXECUTION_PROTOCOL.md` exists in the workspace; the operating instructions of the run and the conventions of these documents are followed.

### TASK-002 — Completed
- **Baseline gap fixed:** the `web/` ignore rule had excluded `source/apps/web` from the recovery commit (commit f17b4d2, tag `baseline-2026-12-29-r2`).
- **Added:** `source/tests/run.mjs` (refuses non-local or non-`_test` databases), `jsdom` devDependency.
- **Fixed:** database KV expiry compared UTC values with local `NOW()`; in UTC+ zones this reset lockout and rate-limit counters and swept live sessions.
- **Fixed:** import accepted a file before records had loaded, so duplicates were not detected.
- **Fixed (test):** UI export path was hard-coded to `/tmp`.
- **Database changes:** None.

### TASK-003 — Completed
- Added `source/tests/bench.mjs` (`node tests/run.mjs bench`) and `PERFORMANCE_BASELINE.md`. No application changes.

### TASK-004 — Completed
- Added `source/tests/restore-drill.mjs` (`node tests/run.mjs restore`) and `BACKUP_RESTORE_CHECKLIST.md`.

### TASK-005 / TASK-006 — Completed
- npm overrides for effect, mysql2, unzipper and uuid; audit findings 7 to 0. See `DEPENDENCY_REMEDIATION.md`.
- The web app now imports the ExcelJS browser bundle explicitly.

### TASK-015 — Completed
- Added API_CONVENTIONS.md and compatibility tests for field names and error shapes.
- OpenAPI now documents the profile update body (`rev` required), response shapes and the error shape. `POST /api/profiles` is documented as 201, which is what it already returned. No runtime behavior changed.

### TASK-014 — Under review (not yet run on a CI server)
- Added a GitHub Actions workflow and a package smoke test (`node tests/run.mjs package <folder>`).

### TASK-012 — Under review (package build not yet run on Linux)
- Added ARTIFACT_POLICY.md and `.gitattributes` (LF for shell and service files).
- The generated Prisma client is no longer tracked; `npm run build` recreates it.

### TASK-011 — Completed
- Uploads are decoded and re-encoded (new dependency `sharp`): corrupt or truncated files are refused (415 `bad_image`), images over 10,000 px a side or 50 megapixels are refused (413 `too_big`), metadata and appended content are removed, camera rotation is applied, and animations keep their first frame.
- The returned `size` is that of the stored file. Images uploaded earlier are not rewritten.

### TASK-010 — Completed
- New setting `HSTS_MAX_AGE` (default 0 = off): sends `Strict-Transport-Security` on HTTPS requests only.
- All responses from the app now send `Permissions-Policy` denying camera, microphone, geolocation, payment and USB.

### TASK-013 — Completed
- **Behavior change:** invalid numbers, booleans, `KV_STORE`, `COOKIE_SECURE` or `REDIS_URL` values now stop startup with a list of problems instead of silently using a default. Empty or unset still means the default. Check existing `.env` files before upgrading.
- A malformed `DATABASE_URL` no longer prints the password in the error.

### TASK-009 — Completed
- Fixed a race in which concurrent first-run setup requests with the key could each create an admin. The password is now hashed before the transaction.

### TASK-008 — Completed
- Fixed a race in which two admins demoting or deleting each other at once could leave no active admin. The check and the write now run in one transaction with the user rows locked.

### TASK-007 — Completed
- **Behavior change:** `PUT /api/profiles/:id` requires `rev` as a positive integer; otherwise 400 `invalid`. Previously the conflict check was skipped. The web app already sends it.
