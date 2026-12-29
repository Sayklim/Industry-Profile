# Implementation Task Backlog

Status values use: Not Started, Ready, In Progress, Blocked, Under Review, Completed.

## Stage 0 — Preparation and Baseline

### TASK-001 — Establish clean source recovery point

- **Stage:** 0 — Preparation and Baseline
- **Priority:** P0
- **Related Audit Findings:** ARCH-001, OPS-001
- **Status:** Completed

**Objective:** Create a recoverable baseline for all subsequent work without modifying application behavior.

**Current Problem:** The workspace contains generated releases, stale dependency folders and no evidence of a release snapshot created specifically for this implementation.

**Proposed Solution:** Confirm version-control status, identify untracked credentials/artifacts, create a baseline commit/tag and export a database/data backup procedure before source changes.

**Implementation Steps:**
1. Inspect Git status and `.gitignore`.
2. Confirm `.env` and uploaded/data secrets are not tracked.
3. Create a release branch and baseline tag.
4. Document the build and test commands in a temporary baseline record.
5. Do not delete source, release or stale folders in this task.

**Affected Files and Modules:** Repository root; `.gitignore` if present; `.env`; `data/`; `source/`; `PROJECT_AUDIT_REPORT.md`.

**New Files or Components:** No application files; optional baseline verification record.

**Dependencies:** None.

**Estimated Effort:** S

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve all existing source and data. Never commit `.env` or setup keys.

**Acceptance Criteria:** Baseline commit/tag exists, untracked sensitive files are identified, and rollback to the baseline is possible.

**Testing Requirements:** Verify `git status`, a clean worktree/expected untracked list and successful baseline build.

**Rollback Strategy:** Delete or move the branch/tag only; no application source or data should be changed.

**Definition of Done:** Baseline is recorded and the repository recovery point is documented.

### TASK-002 — Reproduce build and test baseline

- **Stage:** 0 — Preparation and Baseline
- **Priority:** P0
- **Related Audit Findings:** DEP-002; testing gaps in the audit
- **Status:** Completed

**Objective:** Record a reproducible baseline build and test result.

**Current Problem:** The full build passed only with a valid build-time `DATABASE_URL`; API/UI suites were not run during the audit.

**Proposed Solution:** Prepare an isolated test environment and run all existing typechecks, build, API and UI suites.

**Implementation Steps:**
1. Define a non-production build `DATABASE_URL` for Prisma client generation.
2. Start a disposable MySQL/MariaDB and Redis or use the database-backed KV fallback.
3. Seed an empty database for the API suite.
4. Run frontend and backend typechecks.
5. Run `npm run build` and both test suites.
6. Record exact pass/fail and environment versions.

**Affected Files and Modules:** `source/package.json`; `source/apps/api/package.json`; `source/apps/web/package.json`; `source/tests/`.

**New Files or Components:** Baseline test log outside application source or in CI artifacts.

**Dependencies:** TASK-001.

**Estimated Effort:** L

**Implementation Risk:** High

**Compatibility Considerations:** Tests require a fresh database and must not run against production data.

**Acceptance Criteria:** A clean build passes; API/UI suite baseline pass/fail is recorded; environment details are documented.

**Testing Requirements:** Existing 75 API checks and 56 JSDOM checks plus both typechecks.

**Rollback Strategy:** Stop disposable services and discard the test database.

**Definition of Done:** Baseline verification evidence is attached to the tracker.

### TASK-003 — Capture performance and bundle baseline

- **Stage:** 0 — Preparation and Baseline
- **Priority:** P1
- **Related Audit Findings:** PERF-001
- **Status:** Completed

**Objective:** Create a measurable baseline for profile API payload, build size and representative page load.

**Current Problem:** No payload, database or real-browser performance targets are recorded.

**Proposed Solution:** Measure existing API response size, build route assets and representative page load in a local or staging environment.

**Implementation Steps:**
1. Create 100, 1,000 and 10,000 profile fixtures in the test database.
2. Measure `GET /api/profiles` response bytes and response time.
3. Record static export route/JS size from Next build output.
4. Record representative browser timing where a browser test environment is available.
5. Label targets as proposed until real production telemetry exists.

**Affected Files and Modules:** `source/apps/api/src/docs/profiles.controller.ts`; `source/apps/web/lib/store.tsx`; test scripts.

**New Files or Components:** Performance script or benchmark report.

**Dependencies:** TASK-002.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Fixtures must be isolated and reversible.

**Acceptance Criteria:** Baseline payload/time/build-size values are recorded for the three profile volumes.

**Testing Requirements:** Reproducible benchmark command and a data fixture reset procedure.

**Rollback Strategy:** Delete benchmark fixtures and scripts if not retained.

**Definition of Done:** Performance baseline and proposed targets are documented in the implementation tracker.

### TASK-004 — Establish database and data backup rehearsal

- **Stage:** 0 — Preparation and Baseline
- **Priority:** P0
- **Related Audit Findings:** OPS-001
- **Status:** Completed

**Objective:** Ensure a restorable state exists before database or security changes.

**Current Problem:** Deployment docs recommend backup but no rehearsed procedure or restore evidence exists.

**Proposed Solution:** Add an internal backup checklist and prove database plus `data/` restore in a disposable environment.

**Implementation Steps:**
1. Export a disposable test database with `mysqldump` or equivalent.
2. Archive the test `data/` directory.
3. Recreate a clean database and upload directory.
4. Restore and verify profile/upload/session-independent baseline data.
5. Record restore time and required credentials placeholders only.

**Affected Files and Modules:** `prisma/`; `data/`; `deploy/`; `INSTALL-en.md`; `INSTALL-am.md`.

**New Files or Components:** Optional `deploy/backup/` scripts after approval.

**Dependencies:** TASK-001, TASK-002.

**Estimated Effort:** M

**Implementation Risk:** High

**Compatibility Considerations:** Backups must exclude secrets or store them in approved secret locations.

**Acceptance Criteria:** Database and data restore complete successfully in the disposable environment and verification results are recorded.

**Testing Requirements:** Restore smoke test and list/count/upload checks.

**Rollback Strategy:** Recreate disposable environment; preserve original baseline.

**Definition of Done:** Restore rehearsal passes and is documented.

## Stage 1 — Critical Fixes and Security

### TASK-005 — Create dependency remediation decision matrix

- **Stage:** 1 — Critical Fixes and Security
- **Priority:** P0
- **Related Audit Finding:** SEC-001
- **Status:** Completed

**Objective:** Select the lowest-risk dependency remediation path.

**Current Problem:** `npm audit` reports Prisma/mysql2, Effect ReDoS and ExcelJS/unzipper advisories.

**Proposed Solution:** Evaluate patched Prisma/ExcelJS compatibility without forcing an unknown breaking upgrade.

**Implementation Steps:**
1. Capture exact direct and transitive dependency versions.
2. Identify patched releases compatible with Node/TypeScript/Nest constraints.
3. Test Prisma 7/patch and ExcelJS upgrade candidates separately.
4. Document breaking changes and migration requirements.
5. Choose a staged upgrade or justified exception.

**Affected Files and Modules:** `source/package.json`; `source/package-lock.json`; workspace package files; Prisma and ExcelJS usage.

**New Files or Components:** Dependency upgrade matrix and verification report.

**Dependencies:** TASK-002.

**Estimated Effort:** M

**Implementation Risk:** High

**Compatibility Considerations:** Preserve Prisma schema output, Excel/XLSX export and API test behavior.

**Acceptance Criteria:** A documented approved upgrade set exists and no unsupported major upgrade is applied without testing.

**Testing Requirements:** Build and API/UI suite in the isolated environment for each candidate.

**Rollback Strategy:** Restore lockfiles and package manifests through Git.

**Definition of Done:** Dependency decision is accepted and reproducible.

### TASK-006 — Apply staged dependency upgrades

- **Stage:** 1 — Critical Fixes and Security
- **Priority:** P0
- **Related Audit Finding:** SEC-001
- **Status:** Completed

**Objective:** Remove or justify production dependency advisories.

**Current Problem:** Known high/moderate findings remain in production dependencies.

**Proposed Solution:** Apply only the approved upgrade set in separate, reversible commits or one staged change set.

**Implementation Steps:**
1. Update package manifests and lockfiles.
2. Regenerate Prisma client and rerun backend compile.
3. Rerun CSV/XLSX/export and import tests.
4. Run the API/UI suites.
5. Run production audit and resolve or document residual findings.

**Affected Files and Modules:** `source/package*.json`; Prisma imports; ExcelJS implementation; generated Prisma client output.

**New Files or Components:** None unless a dependency replacement requires a small adapter.

**Dependencies:** TASK-005.

**Estimated Effort:** L

**Implementation Risk:** High

**Compatibility Considerations:** Preserve Node >=22.12, Nest 12, Prisma schema, static export and Linux binaries.

**Acceptance Criteria:** Build and existing suites pass; no unaccepted high audit findings remain.

**Testing Requirements:** Full build, typechecks, API/UI tests, dependency audit and export/import smoke tests.

**Rollback Strategy:** Revert manifests/lockfiles and regenerate the prior Prisma client.

**Definition of Done:** Dependency remediation is verified and recorded.

### TASK-007 — Require and validate profile revisions

- **Stage:** 1 — Critical Fixes and Security
- **Priority:** P0
- **Related Audit Finding:** SEC-002
- **Status:** Completed

**Objective:** Prevent profile updates that omit or provide an invalid revision.

**Current Problem:** `PUT /api/profiles/:id` bypasses conflict handling when `rev` is missing or null.

**Proposed Solution:** Add a strict integer revision DTO/condition and use 409 for stale revisions and 400 for malformed/missing revisions.

**Implementation Steps:**
1. Update `ProfileDto` or add an update-specific DTO in `docs.dto.ts`.
2. Require `rev` for profile updates.
3. Validate integer and positive value with validation pipe rules.
4. Preserve conditional `updateMany` revision guard.
5. Add stale/missing/malformed tests to the API suite.

**Affected Files and Modules:** `source/apps/api/src/docs/profiles.controller.ts`; `source/apps/api/src/docs/docs.dto.ts`; `source/apps/web/components/profile-form.tsx`; update callers.

**New Files or Components:** Update profile DTO or explicit validation code.

**Dependencies:** TASK-002.

**Estimated Effort:** S

**Implementation Risk:** Medium

**Compatibility Considerations:** Existing UI sends `rev`; direct API clients must now supply it.

**Acceptance Criteria:** Missing/null/non-integer/negative revisions fail; stale revisions return 409; current revisions update and increment once.

**Testing Requirements:** Add API tests and concurrency tests for two simultaneous updates.

**Rollback Strategy:** Revert controller/DTO and test changes together.

**Definition of Done:** Revision contract is enforced and documented in OpenAPI.

### TASK-008 — Atomic last-admin enforcement

- **Stage:** 1 — Critical Fixes and Security
- **Priority:** P0
- **Related Audit Finding:** SEC-003
- **Status:** Completed

**Objective:** Guarantee at least one active admin after demotion/deletion operations.

**Current Problem:** Count and update/delete are separate operations.

**Proposed Solution:** Use a Prisma transaction with database row locking or a serializable transaction for role/delete changes and active-admin count checks.

**Implementation Steps:**
1. Implement a focused user/admin invariant service.
2. Wrap count and update/delete in one transaction.
3. Serialize conflicting last-admin operations.
4. Return `last_admin` consistently.
5. Add concurrent request tests.

**Affected Files and Modules:** `source/apps/api/src/users/users.controller.ts`; `source/apps/api/src/common/prisma.service.ts`; Prisma schema if an invariant table/index is needed.

**New Files or Components:** Optional `users/admin-invariant.service.ts`.

**Dependencies:** TASK-002.

**Estimated Effort:** M

**Implementation Risk:** High

**Compatibility Considerations:** Keep existing role, disable and delete behavior and audit actions.

**Acceptance Criteria:** Concurrent demotion/deletion attempts cannot remove the final active admin; all successful operations audit once.

**Testing Requirements:** Two concurrent last-admin tests plus demotion/deletion/disable tests.

**Rollback Strategy:** Revert service/controller changes and retain existing count guard temporarily.

**Definition of Done:** Transactional invariant passes integration/concurrency tests.

### TASK-009 — Harden setup bootstrap concurrency

- **Stage:** 1 — Critical Fixes and Security
- **Priority:** P0
- **Related Audit Findings:** setup bootstrap recommendations; SEC-003 pattern
- **Status:** Completed

**Objective:** Make first-admin creation safe under concurrent setup requests.

**Current Problem:** Setup checks database count and key file, then creates in a transaction, but key-file deletion and creation are not coordinated across processes.

**Proposed Solution:** Use database transaction plus application lock/key-file ownership rules and ensure only one setup admin can be created.

**Implementation Steps:**
1. Inspect setup lifecycle in `SetupController`.
2. Add a short process/database lock or transaction recheck before key deletion.
3. Keep key file permissions and setup-key audit behavior.
4. Remove key file only after a successful committed transaction.
5. Add concurrent setup test with two requests.

**Affected Files and Modules:** `source/apps/api/src/setup/setup.controller.ts`; setup key file path; audit service.

**New Files or Components:** Optional setup lock service.

**Dependencies:** TASK-002, TASK-008.

**Estimated Effort:** M

**Implementation Risk:** High

**Compatibility Considerations:** Preserve setup UI, setup key location and no-default-password behavior.

**Acceptance Criteria:** Exactly one concurrent setup request succeeds and the key is removed after commit.

**Testing Requirements:** Concurrent setup API test and first-run UI test.

**Rollback Strategy:** Revert setup transaction/lock changes if second setup behavior is not stable.

**Definition of Done:** Concurrent setup is deterministic and tested.

### TASK-010 — Harden security headers and HSTS policy

- **Stage:** 1 — Critical Fixes and Security
- **Priority:** P1
- **Related Audit Finding:** SEC-005
- **Status:** Completed

**Objective:** Improve deployable security headers without breaking static assets or proxies.

**Current Problem:** HSTS is disabled and CSP permits unsafe-inline script/style.

**Proposed Solution:** Add environment-gated HSTS and CSP profile, retain same-origin static export compatibility and add basic modern headers.

**Implementation Steps:**
1. Document supported HTTPS/HSTS deployment assumptions.
2. Add env validation for HSTS only on confirmed HTTPS hosts.
3. Add Referrer-Policy and Permissions-Policy where compatible.
4. Stage CSP nonce migration if inline script usage can be removed safely.
5. Verify browser behavior with Plesk/Docker proxy profiles.

**Affected Files and Modules:** `source/apps/api/src/main.ts`; `source/apps/api/src/config.ts`; proxy directives; `.env.example`.

**New Files or Components:** Security header configuration helper.

**Dependencies:** TASK-013 (configuration) preferably, TASK-002 for baseline.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve static pages, ExcelJS browser loading and Swagger if enabled.

**Acceptance Criteria:** No CSP violations in existing workflows; headers pass deployment scan; HSTS is enabled only in verified HTTPS mode.

**Testing Requirements:** Header tests, browser smoke tests and proxy HTTPS tests.

**Rollback Strategy:** Revert env/header helper and restore baseline directives.

**Definition of Done:** Security header configuration is documented and verified.

### TASK-011 — Upload decode, normalize and dimension validation

- **Stage:** 1 — Critical Fixes and Security
- **Priority:** P1
- **Related Audit Finding:** SEC-004
- **Status:** Completed

**Objective:** Reject malformed images and normalize valid uploads safely.

**Current Problem:** Uploads are signature-checked but not decoded, normalized or dimension-limited.

**Proposed Solution:** Add a maintained image decoding/re-encoding library or a compatible system capability after compatibility research.

**Implementation Steps:**
1. Define maximum file size, pixel count and width/height limits.
2. Decode and validate actual format for PNG/JPEG/WebP.
3. Strip metadata and re-encode before storage.
4. Preserve fixed MIME and `X-Content-Type-Options` behavior.
5. Add malformed/polyglot fixture tests.

**Affected Files and Modules:** `source/apps/api/src/uploads/uploads.controller.ts`; upload configuration; `.env.example`; package files.

**New Files or Components:** `uploads/image.service.ts` and small image fixtures.

**Dependencies:** TASK-005 or TASK-006; TASK-002.

**Estimated Effort:** L

**Implementation Risk:** High

**Compatibility Considerations:** Preserve existing upload IDs and profile logo fields.

**Acceptance Criteria:** Valid supported images pass; truncated/polyglot/decompression-bomb fixtures fail; dimensions and pixel limits are enforced.

**Testing Requirements:** Upload API fixtures, image serving checks and memory/size tests.

**Rollback Strategy:** Restore previous signature check and keep no database schema change.

**Definition of Done:** Image processing passes configured limits and is documented.

## Stage 2 — Architecture and Project Restructuring

### TASK-012 — Add clean-source and artifact policy

- **Stage:** 2 — Architecture and Project Restructuring
- **Priority:** P2
- **Related Audit Finding:** ARCH-001
- **Status:** Under Review (package build not yet run on Linux)

**Objective:** Eliminate ambiguity about canonical source and generated artifacts.

**Current Problem:** Release copies, package-check copies, server build and old dependency folders coexist.

**Proposed Solution:** Add ignore rules and package/release policy; remove stale directories only after a verified list exists.

**Implementation Steps:**
1. Classify each top-level/generated folder as source, artifact or stale.
2. Add `.gitignore` entries for build outputs and stale dependency snapshots.
3. Remove only files confirmed stale and not required for package distribution.
4. Preserve one release process and release directory convention.
5. Verify packaging script produces reproducible artifacts.

**Affected Files and Modules:** Repository root; `.gitignore`; `source/scripts/make-package.sh`; `release/`; `server/`.

**New Files or Components:** `.gitignore` if absent; release policy documentation.

**Dependencies:** TASK-001, TASK-002.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Do not delete current deployment bundles until package tests pass.

**Acceptance Criteria:** One canonical source tree is clear; stale folders are ignored or removed; package build succeeds.

**Testing Requirements:** Package smoke test and clean-worktree check.

**Rollback Strategy:** Restore removed directories from baseline tag if required.

**Definition of Done:** Artifact policy is documented and repository layout is verified.

### TASK-013 — Standardize environment configuration validation

- **Stage:** 2 — Architecture and Project Restructuring
- **Priority:** P1
- **Related Audit Findings:** DEP-002; OPS-001
- **Status:** Completed

**Objective:** Fail clearly for invalid or unsafe environment configuration.

**Current Problem:** Environment values are parsed ad hoc and build-time versus runtime requirements are not separated.

**Proposed Solution:** Add startup validation for required database, host, cookie and security settings while keeping existing defaults.

**Implementation Steps:**
1. Inventory all environment variables in `config.ts` and `.env.example`.
2. Define required/runtime/build-time groups.
3. Add clear startup errors for invalid booleans/URLs.
4. Protect production unsafe defaults such as HSTS misconfiguration.
5. Update installation docs.

**Affected Files and Modules:** `source/apps/api/src/config.ts`; `.env.example`; root and Docker env examples; `main.ts`.

**New Files or Components:** `source/apps/api/src/common/config-validation.ts` optional.

**Dependencies:** TASK-002.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve Plesk, Docker and systemd variable names and defaults.

**Acceptance Criteria:** Invalid/missing required runtime config fails with actionable messages; valid existing deployments start unchanged.

**Testing Requirements:** Unit tests for config parsing and startup smoke tests for Plesk/Docker/systemd values.

**Rollback Strategy:** Revert config validation; retain `.env.example` updates if compatible.

**Definition of Done:** Environment contract is validated and documented.

### TASK-014 — Add CI build, type and test gates

- **Stage:** 2 — Architecture and Project Restructuring
- **Priority:** P1
- **Related Audit Findings:** Missing CI/CD gap; DEP-002
- **Status:** Under Review (workflow not yet run on a CI server)

**Objective:** Prevent regressions through reproducible automated verification.

**Current Problem:** No CI workflow is present and tests require external isolated databases.

**Proposed Solution:** Add CI configuration for install, build, typecheck, audit and disposable database API/UI tests.

**Implementation Steps:**
1. Define CI service matrix for MariaDB/MySQL and optional Redis.
2. Use a build-time placeholder `DATABASE_URL` and separate runtime test database.
3. Run shared/API/web typechecks and build.
4. Run API/UI suites in clean databases.
5. Run production dependency audit and package smoke test.

**Affected Files and Modules:** Repository root; `source/package.json`; `source/tests/`; Docker deploy assets.

**New Files or Components:** CI workflow files under an agreed CI folder or `.github/workflows` if GitHub Actions is used.

**Dependencies:** TASK-002, TASK-004, TASK-012.

**Estimated Effort:** L

**Implementation Risk:** Medium

**Compatibility Considerations:** No production credentials in CI; generated artifacts are not committed.

**Acceptance Criteria:** Pull-request CI runs reproducibly and blocks failing build/tests/audit changes.

**Testing Requirements:** CI workflow executes API/UI suites and build; dependency audit gate is separate from optional exceptions.

**Rollback Strategy:** Disable workflow without reverting source; no production deployment changes.

**Definition of Done:** CI gate is reproducible and documented.

### TASK-015 — Define API contract and response conventions

- **Stage:** 2 — Architecture and Project Restructuring
- **Priority:** P1
- **Related Audit Finding:** API consistency in the audit missing functionalities
- **Status:** Completed

**Objective:** Standardize API DTOs, pagination and error semantics without breaking existing clients.

**Current Problem:** Controllers mix raw `any` bodies and response shapes and pagination is absent.

**Proposed Solution:** Add explicit update DTOs and list response types incrementally while retaining machine-readable errors.

**Implementation Steps:**
1. Inventory public routes and response fields.
2. Define list/detail/error conventions in Nest DTOs.
3. Add profile update DTO and pagination DTO only after design approval.
4. Snapshot OpenAPI before changes and compare after.
5. Add compatibility tests for existing field names and `error` codes.

**Affected Files and Modules:** `source/apps/api/src/docs/docs.dto.ts`; auth DTO; user/controller DTOs; `main.ts` Swagger setup.

**New Files or Components:** Focused pagination and error DTOs.

**Dependencies:** TASK-007, TASK-013.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve existing endpoint URLs and `error` codes used by the web client.

**Acceptance Criteria:** OpenAPI documents explicit update/list contracts and existing web/API tests pass.

**Testing Requirements:** DTO validation tests and OpenAPI route assertions.

**Rollback Strategy:** Revert DTO additions while preserving runtime values.

**Definition of Done:** API conventions are documented and validated.

### TASK-016 — Add structured application logging

- **Stage:** 2 — Architecture and Project Restructuring
- **Priority:** P2
- **Related Audit Findings:** Missing observability and log retention
- **Status:** Not Started

**Objective:** Improve troubleshooting while avoiding sensitive data exposure.

**Current Problem:** Nest/console logging is limited and unstructured.

**Proposed Solution:** Add structured request/action logs with correlation IDs and exclude secrets/passwords/tokens.

**Implementation Steps:**
1. Define log fields and redaction rules.
2. Add request correlation middleware if practical.
3. Keep existing Nest Logger categories.
4. Add database/store failure and migration startup logs.
5. Document log location and retention for systemd/Docker/Plesk.

**Affected Files and Modules:** `source/apps/api/src/main.ts`; audit/error filter; deployment configs.

**New Files or Components:** Logging utility/configuration.

**Dependencies:** TASK-013.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Do not log passwords, setup keys or session cookies.

**Acceptance Criteria:** Request/action logs include correlation and safe context; no sensitive values appear in tests.

**Testing Requirements:** Unit/log capture tests and deployment smoke logs.

**Rollback Strategy:** Remove middleware/formatter and retain current Nest Logger.

**Definition of Done:** Structured logging is active and documented.

## Stage 3 — Database and Backend Improvement

### TASK-017 — Improve migration status and recovery workflow

- **Stage:** 3 — Database and Backend Improvement
- **Priority:** P1
- **Related Audit Finding:** DB-001
- **Status:** Not Started

**Objective:** Detect and recover from migration failures safely.

**Current Problem:** SQL migrations run sequentially and an interrupted migration leaves startup/manual recovery work.

**Proposed Solution:** Improve migration state handling and offer a separate CLI recovery/status workflow; prefer transactions where MySQL/MariaDB supports them.

**Implementation Steps:**
1. Add a migration preflight/status command.
2. Record failed migrations and exact applied steps.
3. Add checksum and interrupted-row handling.
4. Document manual database recovery and safe retry.
5. Where practical, deploy migrations before application traffic.

**Affected Files and Modules:** `source/apps/api/src/migrate.ts`; `source/apps/api/src/cli.ts`; `prisma/migrations/`; `main.ts` auto-migrate path.

**New Files or Components:** Migration status/repair command options.

**Dependencies:** TASK-004, TASK-013.

**Estimated Effort:** L

**Implementation Risk:** High

**Compatibility Considerations:** Preserve `_prisma_migrations` table and existing migration names/checksums.

**Acceptance Criteria:** Interrupted/failing migration produces an unambiguous status and does not silently mark itself complete; status/recovery CLI tests pass.

**Testing Requirements:** Inject failures mid-migration and verify database state/recovery.

**Rollback Strategy:** Restore database from baseline backup and remove in-progress migration row according to runbook.

**Definition of Done:** Migration failure is observable and recoverable with rehearsed steps.

### TASK-018 — Add index and schema justification matrix

- **Stage:** 3 — Database and Backend Improvement
- **Priority:** P2
- **Related Audit Finding:** PERF-001; database design gaps
- **Status:** Not Started

**Objective:** Decide whether schema/index additions are needed without speculative normalization.

**Current Problem:** Profile JSON is flexible, but search fields and dashboard data lack measured query plans.

**Proposed Solution:** Profile representative queries and add indexes/mirrored fields only for proven bottlenecks.

**Implementation Steps:**
1. Capture `EXPLAIN` plans for list/search/filter queries.
2. Identify low-selectivity/full-scan patterns.
3. Document each proposed index/migration.
4. Add only backward-compatible migrations.
5. Retest query plans and data size.

**Affected Files and Modules:** `prisma/schema.prisma`; migrations; profile controller; site/news queries.

**New Files or Components:** No required new application module.

**Dependencies:** TASK-003, TASK-022 may inform but is not strictly required.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** No JSON schema reset or existing data rewrite.

**Acceptance Criteria:** Query plan report identifies actual bottlenecks and any new index has a measurable improvement.

**Testing Requirements:** 10k/100k fixture query benchmarks and migration smoke tests.

**Rollback Strategy:** Drop reversible indexes through migration or revert migration if unused.

**Definition of Done:** Schema/index changes are evidence-based and documented.

### TASK-019 — Standardize profile create/update transactions

- **Stage:** 3 — Database and Backend Improvement
- **Priority:** P1
- **Related Audit Finding:** SEC-002; data integrity gaps
- **Status:** Not Started

**Objective:** Make profile writes and revision/audit updates consistent.

**Current Problem:** Revision update, audit bump and audit log are separate operations.

**Proposed Solution:** Wrap profile mutation and audit/revision updates in one database transaction where race and rollback requirements justify it.

**Implementation Steps:**
1. Keep revision conditional update and conflict detection.
2. Add transaction for profile update/create/delete and audit bump/log.
3. Preserve client conflict details.
4. Keep audit logging failures from hiding server mutations according to a documented policy.
5. Add integration tests for partial failure.

**Affected Files and Modules:** `source/apps/api/src/docs/profiles.controller.ts`; `source/apps/api/src/common/audit.service.ts`; Prisma service.

**New Files or Components:** Focused profile mutation service.

**Dependencies:** TASK-007, TASK-008, TASK-015.

**Estimated Effort:** M

**Implementation Risk:** High

**Compatibility Considerations:** Preserve revision and audit behavior and existing response fields.

**Acceptance Criteria:** Profile/audit/revision state cannot diverge under tested write failure; stale writes remain 409.

**Testing Requirements:** Database transaction failure injection and existing API suite.

**Rollback Strategy:** Revert service transaction wrapper and restore direct controller calls.

**Definition of Done:** Profile mutation integrity is tested.

### TASK-020 — Add centralized API error mapping

- **Stage:** 3 — Database and Backend Improvement
- **Priority:** P1
- **Related Audit Finding:** Error handling improvement section
- **Status:** Not Started

**Objective:** Ensure API errors are consistent and do not leak internal details.

**Current Problem:** The global filter has a short code system but unknown HTTP exceptions and validation details vary.

**Proposed Solution:** Expand the existing `ApiError`/`ErrorFilter` system rather than introducing a new framework.

**Implementation Steps:**
1. Inventory existing `error` codes used in frontend text mapping.
2. Define validation, conflict, auth and server error shapes.
3. Add safe sanitization for unexpected exceptions.
4. Include request correlation if TASK-016 is complete.
5. Update tests for 400/401/403/409/429/500.

**Affected Files and Modules:** `source/apps/api/src/common/errors.ts`; controllers; frontend `lib/errtext.ts` and `lib/api.ts`.

**New Files or Components:** No required framework dependency.

**Dependencies:** TASK-015, TASK-016.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve existing machine codes and UI translations.

**Acceptance Criteria:** Public error responses are stable, sanitized and covered by tests.

**Testing Requirements:** API filter tests and frontend error-text smoke tests.

**Rollback Strategy:** Restore previous filter and response mapping.

**Definition of Done:** Error contract passes test suite and is documented.

### TASK-021 — Paginate audit and user lists only if scale target requires

- **Stage:** 3 — Database and Backend Improvement
- **Priority:** P2
- **Related Audit Finding:** Audit/user pagination improvement; operational scale
- **Status:** Not Started

**Objective:** Prevent large audit/user endpoints from becoming unbounded.

**Current Problem:** Audit endpoint clamps to 1000 but still has no cursor; user list returns all users.

**Proposed Solution:** Add cursor/offset pagination to audit and optionally users if load measurements show risk.

**Implementation Steps:**
1. Confirm expected user/audit volume.
2. Add stable page and cursor parameters.
3. Add indexed audit ordering and bounded user response.
4. Update admin UI only if API shape changes.
5. Preserve current default limit behavior.

**Affected Files and Modules:** `source/apps/api/src/users/users.controller.ts`; `source/apps/web/app/log/page.tsx`; `source/apps/web/app/users/page.tsx`; audit schema.

**New Files or Components:** Pagination DTOs and UI controls.

**Dependencies:** TASK-015, TASK-018.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Existing default `/api/audit?limit=...` behavior should remain unless explicitly changed.

**Acceptance Criteria:** User/audit endpoint has measurable bounded response and UI navigation works.

**Testing Requirements:** API pagination and UI tests.

**Rollback Strategy:** Revert endpoint/UI pagination and retain current list behavior.

**Definition of Done:** Pagination is complete if activated, otherwise a documented deferral is recorded.

## Stage 4 — Full-Stack Integration and Dynamic Functionality

### TASK-022 — Implement server profile pagination, search and filters

- **Stage:** 4 — Full-Stack Integration and Dynamic Functionality
- **Priority:** P1
- **Related Audit Finding:** PERF-001
- **Status:** Not Started

**Objective:** Replace unbounded profile listing with server-side search/filter/pagination.

**Current Problem:** The API returns every profile and the browser performs filtering/sorting.

**Proposed Solution:** Add paginated list parameters and projected list fields while retaining `GET /api/profiles/:id` for full details.

**Implementation Steps:**
1. Define query parameters for page/cursor, search, sector, region, size and sort.
2. Add a projected list Prisma query and stable ordering.
3. Keep backward compatibility for existing unpaginated clients during migration.
4. Update store/directory/dashboard to consume the paginated result.
5. Add loading/cached refresh behavior.

**Affected Files and Modules:** `source/apps/api/src/docs/profiles.controller.ts`; `source/apps/web/lib/store.tsx`; `source/apps/web/app/directory/page.tsx`; `source/apps/web/app/dashboard/page.tsx`; `source/apps/web/app/page.tsx`.

**New Files or Components:** Profile list DTO/query helper and optional frontend hook.

**Dependencies:** TASK-015, TASK-018, TASK-003.

**Estimated Effort:** XL

**Implementation Risk:** High

**Compatibility Considerations:** Existing export/import workflows require access to the complete filtered set or an explicit export endpoint.

**Acceptance Criteria:** 10k profile list is bounded and filtered server-side; existing search/filter/sort/export behavior passes; API/UI suites pass.

**Testing Requirements:** API pagination/filter tests, UI workflow tests and payload/load benchmarks.

**Rollback Strategy:** Revert frontend use and controller route parameters, restore full list endpoint; no schema changes if the phase is reversible.

**Definition of Done:** Pagination and search are live in API/UI and measured against baseline targets.

### TASK-023 — Replace repeated client imports with a batch import contract

- **Stage:** 4 — Full-Stack Integration and Dynamic Functionality
- **Priority:** P2
- **Related Audit Finding:** Missing stable bulk import endpoint
- **Status:** Not Started

**Objective:** Make CSV/Excel import deterministic, bounded and server-validated.

**Current Problem:** The UI sends profile creates one by one and preview/edit state is browser-heavy.

**Proposed Solution:** Add an explicit batch preview/import endpoint with row results and a maximum batch size, preserving the existing UI preview.

**Implementation Steps:**
1. Define batch request and response DTOs.
2. Add server-side per-row validation and duplicate detection.
3. Insert successful rows transactionally or by documented batch policy.
4. Return row-level errors and created IDs.
5. Update import page to use the batch endpoint.

**Affected Files and Modules:** `source/apps/api/src/docs/profiles.controller.ts`; `source/apps/web/app/import/page.tsx`; shared import/profile rules.

**New Files or Components:** `profiles/import.service.ts`; import DTOs and integration tests.

**Dependencies:** TASK-015, TASK-019, TASK-022.

**Estimated Effort:** L

**Implementation Risk:** High

**Compatibility Considerations:** Preserve preview, duplicate warning and partial-row behavior only if it remains intentional.

**Acceptance Criteria:** Batch endpoint enforces limits and row validation; UI preview/import uses it; partial or all-or-nothing behavior is documented.

**Testing Requirements:** API batch fixtures and UI import tests for success/error/duplicate rows.

**Rollback Strategy:** Restore repeated client profile POSTs and disable batch endpoint.

**Definition of Done:** Batch import has stable API and UI behavior.

### TASK-024 — Upload lifecycle and orphan cleanup

- **Stage:** 4 — Full-Stack Integration and Dynamic Functionality
- **Priority:** P1
- **Related Audit Finding:** Missing upload orphan lifecycle
- **Status:** Not Started

**Objective:** Prevent unreferenced upload growth and remove stale files safely.

**Current Problem:** Upload records/files remain after failed or deleted profile operations and no cleanup policy exists.

**Proposed Solution:** Add reference-aware cleanup for deleted profiles or scheduled orphan cleanup with grace periods.

**Implementation Steps:**
1. Identify whether profiles reference uploads through JSON logo/product fields.
2. Define grace period and cleanup command/job.
3. Delete upload database record and file only after final reference checks.
4. Expose admin-safe orphan report/cleanup.
5. Add tests for orphan and referenced uploads.

**Affected Files and Modules:** `source/apps/api/src/uploads/uploads.controller.ts`; `source/apps/api/src/docs/profiles.controller.ts`; `data/uploads/`; shared profile rules.

**New Files or Components:** Upload lifecycle service and CLI cleanup command.

**Dependencies:** TASK-011, TASK-019.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Never delete active profile logo or image referenced by JSON.

**Acceptance Criteria:** Orphan cleanup removes only unreferenced expired uploads; referenced uploads remain.

**Testing Requirements:** Create/delete profile and upload fixtures and verify file/database state.

**Rollback Strategy:** Disable scheduled cleanup and restore manual-only upload handling.

**Definition of Done:** Upload lifecycle policy and command are implemented and documented.

### TASK-025 — Preserve and test CMS/live-revision behavior

- **Stage:** 4 — Full-Stack Integration and Dynamic Functionality
- **Priority:** P2
- **Related Audit Finding:** Existing functionality completeness
- **Status:** Not Started

**Objective:** Add explicit regression coverage for CMS, news and revision polling.

**Current Problem:** These features are implemented but are spread across controllers/store/polling with limited explicit contract tests.

**Proposed Solution:** Add focused integration tests and stabilize response contracts.

**Implementation Steps:**
1. Document `/api/site`, `/api/news` and `/api/rev` behavior.
2. Add API tests for public/draft/news and revision counters.
3. Verify frontend reload only affected collections.
4. Add polling backoff/error behavior.
5. Preserve existing CMS and live refresh behavior.

**Affected Files and Modules:** `source/apps/api/src/docs/site.controller.ts`; `source/apps/api/src/docs/news.controller.ts`; `source/apps/api/src/common/audit.service.ts`; `source/apps/web/lib/store.tsx`.

**New Files or Components:** Focused API/unit tests.

**Dependencies:** TASK-020; TASK-002 baseline.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve 15-second polling and public/news draft visibility.

**Acceptance Criteria:** CMS/news/revision contracts pass isolated API/UI tests and polling handles API failure safely.

**Testing Requirements:** API suite additions and JSDOM reload smoke tests.

**Rollback Strategy:** Revert test/polling improvements; keep controller behavior unchanged.

**Definition of Done:** Live content behavior is covered and stable.

### TASK-026 — Admin/dashboard end-to-end workflow verification

- **Stage:** 4 — Full-Stack Integration and Dynamic Functionality
- **Priority:** P1
- **Related Audit Finding:** Dynamic functionality and admin completeness
- **Status:** Not Started

**Objective:** Validate complete admin CRUD and role workflows as executable acceptance tests.

**Current Problem:** Existing tests cover many workflows but no post-change master acceptance run is documented.

**Proposed Solution:** Add an admin workflow suite or document existing suite as the acceptance suite.

**Implementation Steps:**
1. Create a user/role/CMS/news/audit workflow sequence.
2. Verify last active admin and forced password change rules.
3. Verify profile create/edit/delete and import workflows.
4. Record pass/fail in CI artifacts.
5. Retain existing UI suite as the browser-level baseline.

**Affected Files and Modules:** `source/tests/api.test.mjs`; `source/tests/ui.test.cjs`; user/admin/CMS/profile pages/controllers.

**New Files or Components:** Optional acceptance runner script.

**Dependencies:** TASK-007, TASK-008, TASK-022, TASK-023.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve role behavior and existing Amharic UI messages.

**Acceptance Criteria:** One command executes full admin workflow and reports pass/fail reproducibly.

**Testing Requirements:** Existing API/UI suites plus new critical invariant tests.

**Rollback Strategy:** No source rollback except test changes if acceptance suite fails due to environment.

**Definition of Done:** Admin acceptance suite passes in CI/staging.

## Stage 5 — Frontend and UI/UX Improvement

### TASK-027 — Refactor route loading and error states

- **Stage:** 5 — Frontend and UI/UX Improvement
- **Priority:** P2
- **Related Audit Finding:** UI/UX loading/error state gap
- **Status:** Not Started

**Objective:** Provide consistent loading, error, empty and retry states across routes.

**Current Problem:** Several routes rely on provider state and some silent catches.

**Proposed Solution:** Introduce shared route-state components and explicit provider error flags.

**Implementation Steps:**
1. Inventory route states in all pages.
2. Add shared loading/error/empty components.
3. Replace silent load catches where user action is required.
4. Preserve Amharic/English text and existing visual system.
5. Add UI tests for error/empty states.

**Affected Files and Modules:** `source/apps/web/app/*`; `source/apps/web/components/bits.tsx`; `source/apps/web/lib/store.tsx`.

**New Files or Components:** Shared state components and route state hooks.

**Dependencies:** TASK-020, TASK-022.

**Estimated Effort:** L

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve static export and navigation behavior.

**Acceptance Criteria:** Representative routes show loading/error/empty states and retry behavior passes UI tests.

**Testing Requirements:** JSDOM and real-browser smoke tests.

**Rollback Strategy:** Revert shared component adoption route by route.

**Definition of Done:** Route-state consistency is reviewed and tested.

### TASK-028 — Accessibility audit and keyboard remediation

- **Stage:** 5 — Frontend and UI/UX Improvement
- **Priority:** P2
- **Related Audit Finding:** UI/UX accessibility gap
- **Status:** Not Started

**Objective:** Improve keyboard, screen-reader and focus behavior.

**Current Problem:** No complete real-browser accessibility verification is evidenced.

**Proposed Solution:** Use automated axe-style checks plus manual keyboard review, without replacing current components.

**Implementation Steps:**
1. Define WCAG target and supported browsers.
2. Run automated accessibility checks on representative routes.
3. Fix labels, focus, dialog and tab semantics.
4. Verify Amharic and English layouts.
5. Document unresolved risk items.

**Affected Files and Modules:** `source/apps/web/app/*`; `source/apps/web/components/*`; `globals.css`.

**New Files or Components:** Accessibility test setup and fixture data.

**Dependencies:** TASK-027, TASK-026.

**Estimated Effort:** L

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve existing visual design and role/tab behavior.

**Acceptance Criteria:** No serious/critical automated violations on representative routes; keyboard flows pass for login/setup/profile/admin.

**Testing Requirements:** Automated accessibility tool and manual keyboard/screen-reader checklist.

**Rollback Strategy:** Revert individual component changes that cause regressions.

**Definition of Done:** Accessibility acceptance report is recorded.

### TASK-029 — Improve responsive table/dialog behavior

- **Stage:** 5 — Frontend and UI/UX Improvement
- **Priority:** P2
- **Related Audit Finding:** UI/UX and responsive design
- **Status:** Not Started

**Objective:** Confirm and improve mobile usability for tables, dialogs and forms.

**Current Problem:** CSS is extensive and mobile table behavior is custom; no real cross-browser verification exists.

**Proposed Solution:** Add component-level responsive tests and fix only demonstrated layout issues.

**Implementation Steps:**
1. Define supported mobile widths and browsers.
2. Test tables/forms/dialogs at representative widths.
3. Fix horizontal overflow, focus, sticky actions and touch targets.
4. Verify dark/light themes.
5. Add real-browser snapshots or assertions.

**Affected Files and Modules:** `source/apps/web/app/globals.css`; table/form/dialog components.

**New Files or Components:** Browser test configuration and screenshots.

**Dependencies:** TASK-027, TASK-028.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve existing CSS brand tokens and bilingual font sizing.

**Acceptance Criteria:** Representative workflows fit supported widths and contain no broken sticky/dialog/table behavior.

**Testing Requirements:** Browser viewport tests and manual review.

**Rollback Strategy:** Revert specific CSS/component changes.

**Definition of Done:** Responsive acceptance checklist passes.

### TASK-030 — Consolidate reusable UI primitives

- **Stage:** 5 — Frontend and UI/UX Improvement
- **Priority:** P3
- **Related Audit Finding:** Maintainability and component consistency
- **Status:** Deferred

**Objective:** Reduce repeated JSX/CSS patterns without rewriting the frontend.

**Current Problem:** Shared bits and per-page components cover much of the UI, but small repeated patterns remain.

**Proposed Solution:** Extract only demonstrated repeated primitives such as loading, confirmation and field wrappers.

**Implementation Steps:**
1. Measure repeated components and regressions.
2. Extract one primitive at a time.
3. Preserve existing CSS classes and behavior.
4. Use shared primitives in new routes first.
5. Add component tests where practical.

**Affected Files and Modules:** `source/apps/web/components/`; `source/apps/web/app/`.

**New Files or Components:** Optional `components/state.tsx` and form primitives.

**Dependencies:** TASK-027, TASK-028.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Do not change visual design or navigation.

**Acceptance Criteria:** Reuse is measurable and existing UI suites pass.

**Testing Requirements:** Frontend typecheck and UI suite.

**Rollback Strategy:** Stop extraction and revert individual component wrappers.

**Definition of Done:** One or more high-value primitives are reused without regressions.

## Stage 6 — Performance and Optimization

### TASK-031 — Add cache and revalidation policy

- **Stage:** 6 — Performance and Optimization
- **Priority:** P2
- **Related Audit Finding:** Performance/caching gaps
- **Status:** Not Started

**Objective:** Reduce unnecessary profile/site/news requests while preserving live updates.

**Current Problem:** API responses are mostly `no-store`; polling is always client-driven and profiles load in one bundle.

**Proposed Solution:** Add collection-specific cache/revalidation only for safe public reads and retain revision polling.

**Implementation Steps:**
1. Identify public and private cache-safe endpoints.
2. Set HTTP cache headers for public static and profile responses.
3. Preserve `no-store` for sessions, revisions and authenticated admin data.
4. Update polling after 15-second intervals with backoff.
5. Verify proxy/CDN behavior.

**Affected Files and Modules:** `source/apps/api/src/main.ts`; profile/site/news/misc controllers; frontend store.

**New Files or Components:** Cache policy helper or constants.

**Dependencies:** TASK-022, TASK-025.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Never cache authenticated private data or setup/session responses.

**Acceptance Criteria:** Public profile/site/news reads use documented cache policy; private/session endpoints remain no-store.

**Testing Requirements:** Header tests, polling tests and proxy cache checks.

**Rollback Strategy:** Restore no-store middleware or remove cache headers.

**Definition of Done:** Cache policy passes data-visibility and freshness tests.

### TASK-032 — Optimize upload and static assets

- **Stage:** 6 — Performance and Optimization
- **Priority:** P2
- **Related Audit Finding:** Asset/image optimization
- **Status:** Not Started

**Objective:** Reduce image payload and static export size.

**Current Problem:** Next images are unoptimized and uploads are normalized only at a future stage.

**Proposed Solution:** Normalize and serve responsive variants if measured need exists; retain fixed single image first.

**Implementation Steps:**
1. Measure upload and static asset sizes.
2. Add normalized output formats/dimensions as part of upload processing.
3. Use existing upload ID and MIME behavior.
4. Confirm static fonts and JS payload sizes.
5. Lazy-load optional ExcelJS only when export/import is used.

**Affected Files and Modules:** `next.config.ts`; upload controller; directory/profile cards; `lib/files.ts`.

**New Files or Components:** Optional image variants metadata fields.

**Dependencies:** TASK-011, TASK-022.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Existing profile logo IDs must continue to serve.

**Acceptance Criteria:** Representative assets are smaller or equal; no broken image or export behavior.

**Testing Requirements:** Image upload/serving tests and bundle size report.

**Rollback Strategy:** Disable variant generation and retain original normalized image.

**Definition of Done:** Measured asset optimization meets agreed target or is deferred by evidence.

### TASK-033 — Bundle and route payload analysis

- **Stage:** 6 — Performance and Optimization
- **Priority:** P2
- **Related Audit Finding:** Bundle/performance gap
- **Status:** Not Started

**Objective:** Avoid unnecessary JavaScript and network payload growth.

**Current Problem:** ExcelJS is dynamically loaded, but no route bundle baseline or code split review exists beyond Next build.

**Proposed Solution:** Analyze route bundles and dependencies, then remove or lazy-load only confirmed overhead.

**Implementation Steps:**
1. Capture Next route and chunk sizes.
2. Identify oversized dependencies and route imports.
3. Convert only confirmed optional dependencies to dynamic imports.
4. Retest static export and Plesk serving.
5. Record Lighthouse/Core Web Vitals in a real browser if available.

**Affected Files and Modules:** `source/apps/web/`; `next.config.ts`; `source/apps/web/lib/files.ts`.

**New Files or Components:** Bundle analysis script/report.

**Dependencies:** TASK-002, TASK-022.

**Estimated Effort:** M

**Implementation Risk:** Low

**Compatibility Considerations:** Preserve CSV/XLSX export and static route output.

**Acceptance Criteria:** Bundle report is recorded and no route exceeds an agreed target or a documented exception.

**Testing Requirements:** Build, route bundle smoke tests and real-browser performance test.

**Rollback Strategy:** Revert dynamic import or bundle configuration changes.

**Definition of Done:** Bundle results are reviewed and optimization decisions are traceable.

## Stage 7 — Installation, Deployment and Operations

### TASK-034 — Add deployment backup scripts and runbook

- **Stage:** 7 — Installation, Deployment and Operations
- **Priority:** P1
- **Related Audit Finding:** OPS-001
- **Status:** Not Started

**Objective:** Automate and document database/data backup and restore.

**Current Problem:** Backup instructions exist but no script/runbook/restore test is integrated.

**Proposed Solution:** Add deployment-neutral scripts and platform-specific examples without introducing a backup SaaS dependency.

**Implementation Steps:**
1. Add database dump and `data/` archive scripts for Docker/systemd paths.
2. Add checksum and retention options.
3. Document restore order and `.env` secret handling.
4. Schedule backups through operator tooling.
5. Rehearse restore to a clean environment.

**Affected Files and Modules:** `deploy/`; `INSTALL-en.md`; `INSTALL-am.md`; data and Prisma directories.

**New Files or Components:** `deploy/backup/` scripts and runbook.

**Dependencies:** TASK-004, TASK-017.

**Estimated Effort:** L

**Implementation Risk:** High

**Compatibility Considerations:** Do not expose database credentials in process output or generated archives.

**Acceptance Criteria:** Clean restore passes in a disposable environment and scripts support the documented deployment routes.

**Testing Requirements:** Backup, checksum, restore and upload verification tests.

**Rollback Strategy:** Disable scheduled jobs and preserve manual backup instructions.

**Definition of Done:** Backup/restore procedure is rehearsed and documented.

### TASK-035 — Add release health, readiness and rollback gate

- **Stage:** 7 — Installation, Deployment and Operations
- **Priority:** P1
- **Related Audit Finding:** OPS-001; deployment reliability gaps
- **Status:** Not Started

**Objective:** Prevent traffic from continuing to an unhealthy or partially migrated release.

**Current Problem:** `/api/health` exists, but Docker/systemd/Plesk have no comprehensive release gate or readiness separation.

**Proposed Solution:** Add migration preflight plus startup/health/readiness documentation and deployment checks.

**Implementation Steps:**
1. Separate liveness and database/store readiness if needed.
2. Add package smoke check command.
3. Add preflight migration command to deployment scripts.
4. Add Docker healthcheck if compatible.
5. Document rollback package and restart procedure.

**Affected Files and Modules:** `source/apps/api/src/docs/misc.controller.ts`; `deploy/docker/docker-compose.yml`; `deploy/industry-directory.service`; `deploy/install.sh`; CLI.

**New Files or Components:** Readiness check script or CLI option.

**Dependencies:** TASK-017, TASK-013, TASK-014.

**Estimated Effort:** L

**Implementation Risk:** High

**Compatibility Considerations:** Preserve `/api/health` response fields and Plesk local app proxy.

**Acceptance Criteria:** Unready database/store returns 503; Docker/systemd/Plesk release procedure verifies health and retains rollback instructions.

**Testing Requirements:** Health tests and controlled start/failure/recovery rehearsal.

**Rollback Strategy:** Restore prior package and database backup when migration is incompatible.

**Definition of Done:** Release gate is tested and operational.

### TASK-036 — Add monitoring and alert runbook

- **Stage:** 7 — Installation, Deployment and Operations
- **Priority:** P2
- **Related Audit Finding:** Missing metrics/log aggregation/alerting
- **Status:** Not Started

**Objective:** Provide actionable health and operational alerting for database/store/service failures.

**Current Problem:** `/api/health` and logs exist but no alert thresholds or runbook are documented.

**Proposed Solution:** Document minimal Prometheus/host/Plesk or platform-native monitoring options without requiring a heavy framework.

**Implementation Steps:**
1. Inventory available deployment monitoring surfaces.
2. Define alerts for service down, DB/store unhealthy and disk/log growth.
3. Add structured log/health test artifacts.
4. Document on-call response and escalation.
5. Add backup freshness and migration failure alerts if platform supports them.

**Affected Files and Modules:** `source/apps/api/src/docs/misc.controller.ts`; `source/apps/api/src/common/kv.ts`; deploy docs.

**New Files or Components:** Monitoring runbook and optional config samples.

**Dependencies:** TASK-016, TASK-034, TASK-035.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Keep the application usable without optional monitoring integration.

**Acceptance Criteria:** Health and log signals are mapped to documented alerts and runbook actions.

**Testing Requirements:** Simulate DB/store/service failure and verify detection procedure.

**Rollback Strategy:** Disable optional alert integration without changing app behavior.

**Definition of Done:** Monitoring runbook is approved and smoke-tested.

### TASK-037 — Add Plesk/Docker/package smoke verification

- **Stage:** 7 — Installation, Deployment and Operations
- **Priority:** P1
- **Related Audit Finding:** Plesk not real-tested; Docker route reliability
- **Status:** Not Started

**Objective:** Verify packaged and deployed forms of the application.

**Current Problem:** Deployment routes are documented but Plesk is explicitly not real-tested in the audit.

**Proposed Solution:** Create release smoke scripts and execute in Docker/systemd and Plesk where access exists.

**Implementation Steps:**
1. Build a fresh release package.
2. Start Docker and/or systemd route with disposable DB/Redis.
3. Verify setup, login, public profile, upload and health endpoints.
4. Test Plesk proxy/cookies if access is available.
5. Record environmental differences.

**Affected Files and Modules:** `source/scripts/make-package.sh`; deploy assets; release package; app startup files.

**New Files or Components:** Package smoke script and deployment checklist.

**Dependencies:** TASK-014, TASK-035.

**Estimated Effort:** L

**Implementation Risk:** High

**Compatibility Considerations:** No Windows Plesk-specific claim until real testing exists.

**Acceptance Criteria:** Package smoke passes in Docker/systemd; Plesk status is verified or explicitly blocked by environment access.

**Testing Requirements:** Fresh database setup, login, public CRUD, upload, health and proxy/cookie checks.

**Rollback Strategy:** Retain previous package as known-good and stop/restart prior release.

**Definition of Done:** Deployment smoke evidence is complete for each available route.

## Stage 8 — Final Testing and Production Readiness

### TASK-038 — Execute cross-browser and real-Browser workflow suite

- **Stage:** 8 — Final Testing and Production Readiness
- **Priority:** P1
- **Related Audit Finding:** Real-browser/cross-browser gap
- **Status:** Not Started

**Objective:** Verify workflows in real browsers and mobile viewports.

**Current Problem:** JSDOM tests do not prove browser rendering or real interaction behavior.

**Proposed Solution:** Add browser automation for representative workflows after CI baseline is stable.

**Implementation Steps:**
1. Select a practical browser test stack supported by the project environment.
2. Automate setup, login, directory, profile create/edit/conflict, admin and import workflows.
3. Test Chromium and at least one secondary browser if available.
4. Test supported mobile widths.
5. Archive traces/screenshots for failures.

**Affected Files and Modules:** `source/tests/`; frontend pages and components; CI workflow.

**New Files or Components:** Browser test suite and fixtures.

**Dependencies:** TASK-014, TASK-026, TASK-027, TASK-028, TASK-029.

**Estimated Effort:** L

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve JSDOM suite and static export behavior.

**Acceptance Criteria:** Representative workflows pass in real supported browsers and viewports.

**Testing Requirements:** Browser automation, accessibility and screenshot review.

**Rollback Strategy:** Disable browser suite in CI only if environment issue is isolated; do not mark functional release complete.

**Definition of Done:** Browser acceptance evidence is complete.

### TASK-039 — Execute security verification suite

- **Stage:** 8 — Final Testing and Production Readiness
- **Priority:** P0
- **Related Audit Finding:** Security gaps
- **Status:** Not Started

**Objective:** Verify authentication, authorization, CSRF, origin, upload and session controls.

**Current Problem:** Security controls exist but need post-remediation verification and no live intrusion testing is requested.

**Proposed Solution:** Extend automated defensive tests and dependency/header audits.

**Implementation Steps:**
1. Add missing revision, last-admin, setup race and upload fixtures.
2. Verify all unsafe routes require CSRF/origin.
3. Verify role behavior and must-change restrictions.
4. Run dependency and security-header audits.
5. Document no-live-intrusion test scope.

**Affected Files and Modules:** `source/tests/api.test.mjs`; auth/role/upload/profile controllers; CI.

**New Files or Components:** Security test fixtures and report.

**Dependencies:** TASK-006 through TASK-011, TASK-017.

**Estimated Effort:** L

**Implementation Risk:** Medium

**Compatibility Considerations:** Tests run only in isolated environments.

**Acceptance Criteria:** Security suite passes; no high dependency findings remain; stale/missing revision and last-admin races are rejected safely.

**Testing Requirements:** API security suite, audit, header scan and upload fixture tests.

**Rollback Strategy:** Disable the specific failing test only if it is false-positive; never deploy with unresolved security finding.

**Definition of Done:** Security verification report is complete.

### TASK-040 — Execute load and performance acceptance tests

- **Stage:** 8 — Final Testing and Production Readiness
- **Priority:** P1
- **Related Audit Finding:** PERF-001; performance baseline gaps
- **Status:** Not Started

**Objective:** Validate pagination and API response targets at expected directory scale.

**Current Problem:** No load or Core Web Vitals baseline was measured.

**Proposed Solution:** Use isolated fixtures and document targets based on agreed profile count/concurrency.

**Implementation Steps:**
1. Confirm expected profile count and concurrent users.
2. Run 10k/100k fixture benchmarks.
3. Run API and browser load tests.
4. Verify p95 response and payload targets.
5. Recheck Core Web Vitals where real browser tooling is available.

**Affected Files and Modules:** Profile API/store/directory; test infrastructure; deployment environment.

**New Files or Components:** Load-test scripts/report.

**Dependencies:** TASK-022, TASK-031, TASK-033.

**Estimated Effort:** L

**Implementation Risk:** Medium

**Compatibility Considerations:** Test against disposable data only.

**Acceptance Criteria:** API and browser metrics meet approved targets or variance is explicitly accepted.

**Testing Requirements:** API load, database query, bundle and browser performance tests.

**Rollback Strategy:** Disable optional caching/index changes; retain API compatibility.

**Definition of Done:** Performance report and target approval are complete.

### TASK-041 — Complete production readiness review and documentation

- **Stage:** 8 — Final Testing and Production Readiness
- **Priority:** P0
- **Related Audit Finding:** Overall production readiness verdict
- **Status:** Not Started

**Objective:** Conduct final release gate and publish an evidence-based go/no-go report.

**Current Problem:** The audit found a complete feature set but unresolved security, scale, backup and verification gaps.

**Proposed Solution:** Complete all P0/P1 tasks or document accepted risk, then run a final readiness checklist.

**Implementation Steps:**
1. Verify task tracker and traceability are complete.
2. Run build, API, UI, security and package checks.
3. Verify backups, migration, health and rollback evidence.
4. Update README and bilingual installation/operations docs.
5. Publish go/no-go decision and unresolved risks.

**Affected Files and Modules:** `README.md`; `INSTALL-en.md`; `INSTALL-am.md`; planning docs; CI/release artifacts.

**New Files or Components:** Final release checklist/report.

**Dependencies:** All P0/P1 tasks and applicable P2 tasks.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Preserve existing feature behavior and deployment routes.

**Acceptance Criteria:** All P0 tasks complete, no unaccepted P1 blocker remains, backup/rollback evidence exists and documentation matches deployed behavior.

**Testing Requirements:** Final build, full tests, security audit, package smoke and restore drill.

**Rollback Strategy:** Withhold production release; revert to known-good package/database snapshot if already deployed.

**Definition of Done:** Production readiness decision is recorded with evidence.

## Optional Deferrals

- SEO route metadata, sitemap and JSON-LD: defer until public indexing is confirmed.
- Full UI component library rewrite: defer unless accessibility or maintainability measurements justify it.
- External search infrastructure: defer until pagination/query load testing exceeds MySQL/MariaDB targets.
- API SDK generation: defer unless third-party integration becomes a requirement.

## SEO and Governance Tasks

### TASK-042 — Add SEO metadata and public profile discoverability

- **Stage:** 6 — Performance and Optimization
- **Priority:** P3
- **Related Audit Finding:** SEO-001
- **Status:** Deferred

**Objective:** Improve discoverability only if public profile indexing is confirmed as a business requirement.

**Current Problem:** Static pages have generic metadata and no sitemap, robots, canonical URL or profile JSON-LD.

**Proposed Solution:** Add robots/sitemap and route metadata first. Convert profile detail pages to crawlable routes only if SSR/pre-generation is approved.

**Implementation Steps:**
1. Confirm that public profile indexing is required.
2. Add global robots/sitemap/canonical metadata.
3. Generate unique profile metadata for public, crawlable detail routes.
4. Add JSON-LD only after fields and privacy are approved.
5. Verify in HTML and search tooling.

**Affected Files and Modules:** `source/apps/web/app/layout.tsx`; profile route; `next.config.ts`; Nest static serving; public profile API.

**New Files or Components:** `app/robots.ts`, `app/sitemap.ts` or equivalent static export files if supported; profile metadata helper.

**Dependencies:** TASK-022; human confirmation of public SEO requirement.

**Estimated Effort:** L

**Implementation Risk:** Medium

**Compatibility Considerations:** Public/privacy settings and static export must remain consistent.

**Acceptance Criteria:** Sitemap/robots and approved profile metadata are present; no private profile data is exposed through crawlable routes.

**Testing Requirements:** Static HTML metadata checks and sitemap URL smoke tests.

**Rollback Strategy:** Remove sitemap/profile metadata files and revert layout metadata changes.

**Definition of Done:** SEO implementation is complete or formally deferred with rationale.

### TASK-043 — Threat model, privacy and data-retention policy

- **Stage:** 8 — Final Testing and Production Readiness
- **Priority:** P2
- **Related Audit Finding:** Missing threat model, privacy, license and retention controls
- **Status:** Not Started

**Objective:** Document ownership and risk decisions for sensitive user/profile/upload/audit data.

**Current Problem:** The audit found no evidenced threat model, data-retention policy or privacy/license package.

**Proposed Solution:** Add concise policy/runbook documents and configure retention only where a human-approved value exists.

**Implementation Steps:**
1. Identify personal and public data fields.
2. Document trust boundaries and deletion/backup behavior.
3. Approve audit-log and setup/upload retention periods.
4. Add license/third-party notice review if required.
5. Link policy documents to release checklist.

**Affected Files and Modules:** `README.md`; `INSTALL-*.md`; audit/upload/user data models; planning docs.

**New Files or Components:** `docs/SECURITY.md`, `docs/DATA_RETENTION.md` or equivalent planning documents if approved.

**Dependencies:** TASK-024, TASK-034, TASK-041.

**Estimated Effort:** M

**Implementation Risk:** Medium

**Compatibility Considerations:** Do not alter deletion behavior without product/legal approval.

**Acceptance Criteria:** Threat boundaries and retention owners are documented; no sensitive fields lack an identified policy.

**Testing Requirements:** Policy review, sample deletion/backup behavior and release checklist link verification.

**Rollback Strategy:** Revert only policy/documentation changes; do not alter production data retrospectively.

**Definition of Done:** Human policy decisions are documented and release gate references them.
