# PROJECT_AUDIT_REPORT.md

Audit date: 2026-12-29
Workspace: `industry-directory-node`
Audit mode: source/configuration review and local build/security verification; no source-code changes made.

## 1. Executive Summary

The project is a complete and cohesive monorepo for an Ethiopian industry directory. It combines a Next.js static frontend, NestJS REST API, Prisma/MySQL-MariaDB persistence, Redis/database-backed sessions and operational deployment guides. The implementation demonstrates unusually strong baseline coverage: server-side role enforcement, CSRF/origin protection, Argon2 password hashing, concurrent-edit revision checks, input validation, setup-key bootstrap, audit logging, image upload restrictions, and extensive API/UI test scenarios.

The project is **not yet ready for unrestricted public production release**. The main blockers are known dependency vulnerabilities, an API update contract that allows missing revision numbers, non-transactional last-admin administration, migration recovery weakness, unbounded directory loading, and incomplete discoverability/backup/CI operational controls.

**Final verdict: Major Improvements Required.**

## 2. Current Technology Stack

- Node.js >=22.12
- Next.js 16.5.3 static export
- React 19.3.1
- TypeScript 6.0.3
- Tailwind CSS 4.3.5
- NestJS 12.7.6
- Prisma 7.10.1 and `@prisma/adapter-mariadb`
- MySQL 8+ / MariaDB 10.6+
- Redis 7/8 or database-backed KV fallback
- Argon2, Helmet, Express, ioredis
- ExcelJS for CSV/XLSX export
- Docker Compose, Plesk, systemd and Nginx/Apache deployment assets
- npm workspaces monorepo

## 3. Existing Architecture Overview

```text
Browser
  -> Static Next.js export
  -> /api/* -> NestJS controllers and global guards
             -> Prisma -> MySQL/MariaDB
             -> KvService -> Redis or kv_store
             -> DATA_DIR/uploads
```

Source layout:

- `source/apps/web`: App Router frontend and shared client state
- `source/apps/api`: NestJS API, authentication, users, uploads, content and CLI
- `source/packages/shared`: shared validation, strings, profile rules and import/export helpers
- `prisma`: schema and SQL migrations
- `tests`: API and JSDOM UI suites
- `deploy`: Docker, systemd and Plesk assets
- `release`: packaged copies and historical/package-check copies

The monorepo separation and shared package are reasonable for this scale. The NestJS process also serves the static export, intentionally keeping hosting simple.

## 4. Strengths and Working Features

1. Strong role model with server-side guards for viewer/editor/admin.
2. Password hashing and session invalidation behavior are implemented.
3. CSRF tokens and same-origin checks protect unsafe API requests.
4. Setup bootstrap requires a protected one-time key and removes it after use.
5. Profile revisions enforce optimistic concurrency.
6. Server and client share profile validation rules.
7. Profile, news, CMS lists, uploads, users, audit log and live-revision polling are implemented.
8. CSV/XLSX import and export are included.
9. Responsive CSS, dark/light mode, Amharic/English UI and reduced-motion support are included.
10. Deployment routes cover Plesk, systemd and Docker.
11. API and UI suites contain broad workflow coverage.
12. Full monorepo build succeeds with a valid build-time `DATABASE_URL`.

## 5. Critical Issues and Weaknesses

### SEC-001 — Known dependency vulnerabilities

- **Severity:** HIGH
- **Affected files:** `source/package-lock.json`, `source/package.json`, workspace dependencies
- **Problem:** `npm audit --omit=dev --audit-level=high` reports 7 vulnerabilities: 6 high and 1 moderate. Reported high findings include Prisma/mysql2 and Effect ReDoS paths and an ExcelJS dependency (`unzipper`) issue.
- **Supporting evidence:** Production audit reported `effect <=3.22.0`, `mysql2 <=3.24.6`, and `unzipper <=0.12.4`; Prisma 7.10.1 is in the dependency chain.
- **Potential impact:** Exposure to dependency advisories, including an SQL escape-mode concern and archive parsing vulnerability. Public impact depends on usage and MySQL mode, but the dependency state is not production-safe without remediation.
- **Recommended solution:** Upgrade to patched compatible releases or replace vulnerable transitive components. Validate migrations and API behavior after a staged upgrade. Do not use `npm audit fix --force` blindly because the audit proposes a breaking Prisma/ExcelJS combination.
- **Estimated effort:** 2–5 person-days, including compatibility testing.
- **Verification criteria:** `npm audit --omit=dev --audit-level=high` reports no unaccepted high findings; full API/UI suites pass against the upgraded stack.

### SEC-002 — Profile update permits a missing revision

- **Severity:** HIGH
- **Affected file:** `source/apps/api/src/docs/profiles.controller.ts`, lines 55–64
- **Problem:** The update endpoint only returns a conflict if `body.rev` is non-null and differs from `cur.rev`. If `rev` is omitted or malformed, the request proceeds and overwrites the record using `updateMany` where the revision matches the value read by the server.
- **Supporting evidence:** `const base = body?.rev; if (base != null && Number(base) !== cur.rev) throw conflict`. No required revision check exists.
- **Potential impact:** Direct API clients or omitted fields can bypass the optimistic-locking contract, allowing concurrent edits to overwrite one another through a normal API call.
- **Recommended solution:** Require an integer `rev` for existing-record updates and reject missing/invalid values with 400 or 409. Preserve the `updateMany` revision guard.
- **Estimated effort:** 0.5–1 person-day.
- **Verification criteria:** API tests cover missing, null, string, stale and current revisions; missing revisions always fail and stale/current behavior remains correct.

### SEC-003 — Last-admin check is not atomic

- **Severity:** HIGH
- **Affected file:** `source/apps/api/src/users/users.controller.ts`, lines 20–25, 47–54 and 68–73
- **Problem:** The last-admin guard performs a count followed by a separate update or delete. Concurrent requests can pass the count check before any of the changes are committed.
- **Supporting evidence:** `keepAdmin()` calls `count()` and then each handler performs `update()` or `delete()` separately.
- **Potential impact:** Two concurrent administrative operations could potentially leave no active admin or result in an inconsistent management state.
- **Recommended solution:** Execute active-admin checks and role/delete changes in a serializable database transaction or use a database-enforced invariant/lock. Add retry handling for concurrent requests.
- **Estimated effort:** 1–2 person-days.
- **Verification criteria:** Concurrency test starts two demotion/deletion requests and proves at least one is rejected and the system always retains an active admin.

### PERF-001 — Directory and CMS data are loaded without pagination or server filtering

- **Severity:** HIGH
- **Affected files:** `source/apps/api/src/docs/profiles.controller.ts`, lines 22–24; `source/apps/web/lib/store.tsx`, lines 51–72; `source/apps/web/app/directory/page.tsx`, lines 10–18
- **Problem:** `GET /api/profiles` returns every profile; the browser sorts and filters all data locally. The API has no search, pagination or projected response mode.
- **Potential impact:** Memory usage, response size and browser rendering time grow linearly. A large directory may become slow or unavailable during initial loading and repeated polling.
- **Recommended solution:** Add cursor/offset pagination, server-side search and filters, and a projected list shape. Fetch full profile detail only for profile pages. Add cache headers appropriate to public data.
- **Estimated effort:** 3–7 person-days.
- **Verification criteria:** Load test at 10k/100k records shows bounded response size and predictable latency; UI supports pagination and all existing filters.

### DB-001 — Migration execution lacks step-level rollback and recovery automation

- **Severity:** HIGH
- **Affected file:** `source/apps/api/src/migrate.ts`, lines 11–35
- **Problem:** SQL statements run sequentially. The migration row is inserted before statements execute, but the migration is not wrapped in a database transaction. A mid-migration failure leaves a non-finished row and application startup then fails with a manual recovery instruction.
- **Potential impact:** Partial schema changes, startup outages and difficult recovery during updates.
- **Recommended solution:** Wrap supported migrations in transactions where possible, record rolled-back state, provide an explicit rollback/recovery command, and run migrations independently of application startup before traffic reaches the node.
- **Estimated effort:** 2–4 person-days.
- **Verification criteria:** Injected failure in the middle of a migration leaves no partial application-visible schema, status is recoverable, and a second startup resumes safely.

### SEC-004 — Upload validation is signature-only

- **Severity:** MEDIUM
- **Affected file:** `source/apps/uploads` (actual path: `source/apps/api/src/uploads/uploads.controller.ts`, lines 8–17 and 34–39)
- **Problem:** Uploads are accepted when the first bytes match PNG, JPEG or WebP signatures. They are not decoded, dimensions are not checked, and a malicious but header-valid image may reach storage.
- **Potential impact:** Storage exhaustion through crafted/oversized decoys or decompression abuse, metadata/privacy issues and future renderer vulnerabilities.
- **Recommended solution:** Decode and re-encode images using a maintained library, enforce dimensions and pixel limits, strip metadata, verify MIME from the decoded result and consider malware scanning if the hosting threat model requires it.
- **Estimated effort:** 2–4 person-days.
- **Verification criteria:** Truncated, polyglot and decompression-bomb fixtures are rejected; valid PNG/JPEG/WebP images with configured limits are accepted and normalized.

### SEC-005 — Security headers require HTTPS/HSTS hardening

- **Severity:** MEDIUM
- **Affected files:** `source/apps/api/src/main.ts`, lines 26–36
- **Problem:** Helmet CSP is enabled, but HSTS is explicitly disabled and CSP permits `'unsafe-inline'` for scripts/styles. The CSP is also not nonce-based.
- **Potential impact:** Greater exposure to downgrade and inline-script attacks; HSTS is not enforced when direct HTTPS deployment is used.
- **Recommended solution:** Enable HSTS only after confirming HTTPS is universal. Replace unsafe-inline scripts where practical with nonce-based CSP and migrate inline-style usage carefully. Add `Referrer-Policy` and permissions policy where appropriate.
- **Estimated effort:** 2–5 person-days.
- **Verification criteria:** Security-header scan passes the deployment profile; CSP violations are eliminated; HTTPS downgrade test fails as configured.

### DEP-002 — Build requires a real-shaped environment variable

- **Severity:** MEDIUM
- **Affected file:** `prisma.config.ts`, line 6; `source/apps/api/prisma.config.ts`, line 6
- **Problem:** Initial full build failed because `DATABASE_URL` was absent. The build only passed after setting a dummy valid URL for Prisma client generation.
- **Potential impact:** CI/CD setup is not fully reproducible without host-specific environment configuration, and developers may mistake missing build environment for source failure.
- **Recommended solution:** Document a build-only configuration and use a separate Prisma generation path that does not require a live database. Validate required secrets in deployment startup rather than relying on implicit process environment.
- **Estimated effort:** 0.5–1 person-day.
- **Verification criteria:** Clean checkout build succeeds using documented CI variables, and no live database is contacted for client generation.

### SEO-001 — Discoverability implementation is incomplete

- **Severity:** MEDIUM
- **Affected files:** `source/apps/web/app/layout.tsx`, lines 14–17; `source/apps/web/app/profile/page.tsx`; `source/apps/web/next.config.ts`
- **Problem:** The app has generic metadata but no sitemap, robots configuration, per-profile metadata, canonical URLs, social metadata or structured data. Public directory profiles use query-string routes such as `/profile/?id=...` and content is loaded in the browser.
- **Potential impact:** Poor search engine indexing and weak social/profile discoverability.
- **Recommended solution:** Add robots/sitemap and route metadata generation. Where public profile indexing is required, switch to server-rendered or pre-generated detail routes and emit canonical/JSON-LD metadata.
- **Estimated effort:** 3–7 person-days.
- **Verification criteria:** Search console sees valid sitemap and profile URLs; representative profile pages expose unique title/description/canonical/JSON-LD in HTML.

### OPS-001 — Operational backup and rollback procedures are incomplete

- **Severity:** MEDIUM
- **Affected files:** `INSTALL-en.md`; `deploy/install.sh`; `source/apps/api/src/migrate.ts`
- **Problem:** Documentation instructs database/data-folder backups, but there is no automated backup, restore test, release health gate, rollback mechanism or retained migration artifact policy.
- **Potential impact:** Updates or failed migrations could leave data loss or long recovery times.
- **Recommended solution:** Add automated database/data backups, restore drills, release manifests/checksums, staged migrations and a known-good rollback package. Use health and setup checks after restart.
- **Estimated effort:** 3–5 person-days.
- **Verification criteria:** Restore to a clean environment succeeds; update/rollback is rehearsed; backup freshness and restore status are observable.

### ARCH-001 — Release and source copies create maintenance ambiguity

- **Severity:** LOW
- **Affected directories:** `release/`, `release/package-check/`, `server/build/`, `source/node_modules.old-*`, `source/node_modules.retry-*`
- **Problem:** Generated releases, duplicated source trees and old dependency folders coexist with active source.
- **Potential impact:** Developers may edit or deploy the wrong copy; searches and scans inflate noise; accidental secrets/artifacts may ship.
- **Recommended solution:** Keep generated release artifacts in a dedicated ignored output location or release system. Remove stale build/dependency snapshots from the working repository and add repository cleanup rules.
- **Estimated effort:** 0.5–2 person-days.
- **Verification criteria:** One canonical source tree exists; release packaging is reproducible from source; stale folders are absent or explicitly ignored.

## 6. Missing or Incomplete Functionalities

- Server-side profile pagination, search and filtering.
- CI/CD pipeline, automated dependency audits and build-health gates.
- Automated database backup/restore and migration rollback workflow.
- Real cross-browser, accessibility and Core Web Vitals testing.
- Sitemap, robots and per-record SEO metadata.
- Stable API bulk import endpoint; current import is repeated client-side profile creates.
- Upload orphan cleanup and durable association/delete lifecycle.
- Metrics/tracing/log aggregation and alerting; currently logging and health endpoint are basic.
- Comprehensive route-level error/empty/loading state verification in automated browser tests.
- License, threat model and privacy/data-retention policy are not evidenced.

## 7. Security and Performance Assessment

### Security strengths

- Argon2 password storage and forced password changes.
- HttpOnly session cookie, SameSite=Lax and optional Secure cookie mode.
- Session generation invalidates old sessions on privilege/password changes.
- CSRF token plus same-origin validation for unsafe methods.
- Server-side role guards on every route.
- Input whitelist/forbidUnknown/global validation and shared server-side profile validation.
- Fixed MIME and no-sniff response for uploads.
- Sign-in and IP/user lockout counters.
- Audit log and setup-key separation.

### Security gaps

- Known dependency advisories require remediation.
- Missing revision is not rejected.
- Last-admin operations need transactions/locking.
- HSTS and CSP should be hardened.
- Upload decoding/re-encoding is missing.
- Public Swagger/OpenAPI is enabled by default.
- Audit retention and log tamper protection are not documented.
- Password reset, setup and lockout operations would benefit from stronger operational alerting and abuse monitoring.

### Performance and scalability

- Static frontend export is efficient for initial shells and hosting.
- Font assets are self-hosted through Next.js build output.
- Images are unoptimized in Next config but uploads are not automatically resized.
- No server pagination and all profiles/news/CMS data are loaded by the client store.
- Polling every 15 seconds is bounded and collection-specific, but lacks backoff/status handling.
- Database indexes exist for sector, region and updatedAt, but city/name/text search is not backed by a scalable search index.
- The migration and data fallback paths are practical for a small deployment but need tuning for scale.

## 8. Recommended Project Structure

Retain the monorepo. Recommended additions:

```text
source/apps/api/src/
  modules/{auth,profiles,users,content,uploads}
  migrations/
  observability/
source/apps/web/
  app/
  components/
  lib/
  tests/
source/packages/shared/
  validation/
  dto/
  import-export/
infrastructure/
  backup/
  monitoring/
  ci/
```

Prefer incremental organization by domain rather than a rewrite. Add API contracts/OpenAPI snapshots and generated SDK/types, but do not introduce a new framework unless a measured requirement justifies it.

## 9. Recommended Technical Improvements

1. Remediate dependencies and add automated audit gates.
2. Require and validate profile revision values.
3. Make last-admin and setup transitions atomic.
4. Add profile pagination/search with stable sorting and projected fields.
5. Improve migration transaction/recovery semantics.
6. Re-encode uploads, strip metadata and enforce dimensions.
7. Harden CSP/HSTS and deployment defaults.
8. Add pagination to audit and user APIs if datasets grow.
9. Add sitemap/robots and dynamic profile metadata or SSR.
10. Add Docker health/readiness separation and automated backup/restore.
11. Introduce CI for build, tests, audit and package smoke checks.
12. Remove generated snapshots and stale dependency directories from source control.

## 10. Prioritized Implementation Roadmap

### P0 — Immediate

- Upgrade or replace vulnerable dependencies.
- Reject profile updates with missing revisions.
- Add transactional last-admin protection.
- Add dependency and build validation to CI.

### P1 — Before production scale

- Add profile pagination/search and server filtering.
- Fix migration failure/recovery semantics.
- Strengthen upload processing and cleanup.
- Add backup/restore automation and release rollback testing.

### P2 — Hardening

- Harden CSP/HSTS and OpenAPI exposure defaults.
- Add sitemap/robots and profile metadata.
- Add metrics, structured logs and alerting.
- Remove duplicate/generated source artifacts.

## 11. Production Readiness Verdict

**Major Improvements Required.**

The application is suitable for controlled pilot use and is already substantially more complete than many small business-directory implementations. However, it should not receive a production launch approval until the dependency vulnerabilities, missing revision validation, atomic administrative controls and migration recovery are resolved. Additional pagination and SEO work are required before broad public or large-data use.

# Project Scorecard

| Category | Score | Basis |
|---|---:|---|
| Architecture and Structure | 82 | Clear monorepo, shared package and separation of concerns; duplicate release artifacts reduce maintainability |
| Frontend Implementation | 80 | Complete static Next.js UI and responsive components; client-only content and lack of SEO metadata limit the score |
| Backend Implementation | 78 | Strong NestJS API and validation; missing revision, migration and concurrency weaknesses remain |
| Dynamic Functionality | 88 | Database-driven directory, CMS, news, imports, dashboard and role workflows are substantially complete |
| Database Design | 72 | Sensible schema and indexes; JSON-heavy storage, weak pagination and migration rollback reduce production maturity |
| Security | 68 | Strong baseline authentication/CSRF/RBAC controls; dependency findings and several concurrency/upload gaps remain |
| Performance | 65 | Build and static export are good; unbounded profile loading and all-client filtering are the primary risks |
| UI/UX and Accessibility | 82 | Responsive, bilingual, keyboard-oriented and state-aware; full automated accessibility/browser testing is not evidenced |
| Installation and Deployment | 78 | Excellent deployment documentation and Docker/systemd/Plesk assets; backup/rollback/CI automation is incomplete |
| Maintainability | 72 | Shared rules and test suites help; generated copies, old folders and migration recovery complexity increase maintenance cost |
| Testing and Reliability | 70 | Extensive 75 API and 56 UI checks are present, but this audit did not execute them in an isolated database environment |
| Documentation | 88 | README and bilingual installation/deployment guides are detailed; CI/restore/threat-model content is incomplete |
| Overall Production Readiness | 73 | Weighted judgment is limited by security, migration, scale and verification gaps |

## Phase 3 Verification Record

### Verified

- Frontend TypeScript typecheck: passed (`npm run typecheck -w @idx/web`).
- Backend no-output TypeScript compilation: passed (`npx tsc -p apps/api/tsconfig.json --noEmit`).
- Full monorepo build: passed after supplying a valid build-time `DATABASE_URL`.
- Next.js static build: 15 routes prerendered successfully.
- Production dependency audit: completed and reported 7 vulnerabilities (6 high, 1 moderate).
- Source/configuration architecture and deployment assets reviewed.

### Not verified in this audit

- Existing 75-check API suite was not executed against an isolated fresh database/server.
- Existing 56-check JSDOM UI suite was not executed against an isolated server.
- Real Plesk/Passenger, Docker, MySQL 8 and live Redis deployments were not launched.
- Real-browser, keyboard/accessibility and cross-browser testing were not performed.
- Core Web Vitals and load testing were not measured.
- Automated migration-failure recovery was not executed.
- Real restore/backup drills were not performed.

## Verification Criteria for Major Improvements

A future production approval should require:

1. Clean full build from a documented environment.
2. Production dependency audit with no unresolved high findings.
3. 75/75 API and 56/56 UI tests passing in isolated environments.
4. Cross-browser smoke tests and accessibility audit pass.
5. Pagination/load testing passes at agreed production data volumes.
6. Migration failure and rollback drills pass.
7. Database and upload backup/restore drills pass.
8. Last-admin concurrency and stale/missing revision tests pass.
9. CI produces reproducible artifacts and blocks regressions.

# Improvement Roadmap

## Stage 1 — Critical fixes and security

**Dependencies:** None before start, but test/database environment is required.

- Upgrade vulnerable dependencies.
- Make profile revision mandatory.
- Add transaction/locking for last-admin operations.
- Re-run API and UI suites and dependency audit.

**Expected outcome:** Known advisories are managed and concurrent editing/admin operations are safe.

**Acceptance criteria:** No unresolved unaccepted high dependency findings; missing/stale revisions and last-admin races pass tests.

## Stage 2 — Architecture and code quality

**Dependencies:** Stage 1.

- Add a migration status/recovery command.
- Separate domain modules and API contracts incrementally.
- Remove stale/generated source copies.
- Introduce CI build/type/audit/test gates.

**Expected outcome:** Reproducible builds and recoverable deployments.

**Acceptance criteria:** Clean checkout build passes; migration failure can be diagnosed/recovered; CI blocks failing builds.

## Stage 3 — Functional completeness and integration

**Dependencies:** Stage 2.

- Add server pagination/search/filter APIs.
- Improve bulk import to use a transactional server endpoint or explicit batch API.
- Add upload orphan lifecycle and retention policy.
- Strengthen audit/export capabilities.

**Expected outcome:** The application scales beyond small directory datasets and large imports are reliable.

**Acceptance criteria:** Load tests meet targets; imports are resumable/atomic according to the chosen contract; audit records remain complete.

## Stage 4 — Performance and optimization

**Dependencies:** Stages 2–3.

- Re-encode uploads, enforce dimensions and add caching/CDN policy.
- Add database search indexes or an appropriate search implementation.
- Minimize API payloads and bundle/chunk size.
- Configure polling/backoff and cache invalidation.

**Expected outcome:** Predictable response and rendering performance.

**Acceptance criteria:** Core API and Core Web Vitals targets are met under agreed traffic and dataset volumes.

## Stage 5 — UI/UX and accessibility

**Dependencies:** Stage 3.

- Conduct real-browser and mobile testing.
- Add automated accessibility checks.
- Standardize loading, empty, error and disabled states.
- Review dialogs, tables and focus management.

**Expected outcome:** A consistent accessible bilingual interface.

**Acceptance criteria:** WCAG review findings are resolved or explicitly risk-accepted; mobile and keyboard workflows pass.

## Stage 6 — Testing, documentation and deployment

**Dependencies:** Stages 1–5.

- Execute API/UI suites in clean isolated environments.
- Add backup/restore and migration rollback drills.
- Add monitoring, alerting and structured operational dashboards.
- Publish a release/rollback playbook and privacy/threat documentation.

**Expected outcome:** Repeatable operations and evidence-based release readiness.

**Acceptance criteria:** Release checklist is complete, restore succeeds, health/alert gates pass and rollback is documented and rehearsed.
