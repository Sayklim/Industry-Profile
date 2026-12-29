# Improvement Plan

## Executive Summary

This plan converts the existing Industry Directory into a production-ready application incrementally. The existing Next.js 16 static export, NestJS 12 API, Prisma 7/MySQL-MariaDB persistence, Redis/database KV fallback and shared validation package are retained. No rewrite is planned.

The original audit is directionally useful, but several recommendations require correction or deferral:

- The dependency issue is confirmed and is a P0 release blocker.
- The missing profile revision condition is confirmed and must be fixed before further API work.
- Last-admin protection is partially confirmed: there is a guard, but it is non-transactional.
- Full profile pagination is confirmed as a P1 scalability issue, not an immediate defect for a small dataset.
- Migration rollback should focus on pre-start deployment migrations and recovery, not an untested application-level transaction rewrite.
- Upload re-encoding is a strong P1/P2 hardening improvement, but not a reason to replace NestJS or add a framework.
- SEO improvements are P2/P3 unless public indexing is a stated business requirement.
- Adding search infrastructure or SSR is deferred unless pagination/load testing demonstrates a need.

## Current Project Assessment

### Verified strengths

- The monorepo has clear frontend, backend and shared packages.
- Server-side roles, CSRF/origin protection, Argon2 password hashing and session invalidation are implemented.
- Profiles use optimistic revision checks.
- Shared validation rules reduce frontend/backend drift.
- The API and JSDOM suites cover a broad set of workflows.
- Build and backend/frontend TypeScript verification pass.
- Plesk, systemd and Docker deployment assets exist.

### Verified gaps

- Production dependency audit reports 7 findings: 6 high and 1 moderate.
- `PUT /api/profiles/:id` does not require `rev`.
- Last-admin count/change operations are not atomic.
- Setup creation includes a transaction, but setup-key file operations are outside database transactions.
- Profile listing is unbounded and directory filtering occurs entirely in the browser.
- Migration statements execute sequentially without a complete rollback mechanism.
- Uploads are signature-tested but not decoded/re-encoded.
- HSTS is disabled, and CSP uses unsafe-inline directives.
- Swagger is enabled by default.
- The static export provides generic metadata and no sitemap/profile metadata.
- CI, automatic backups, restore drills and production observability are not evidenced.

## Target Architecture

### 1. Project Structure

Preserve the npm workspace layout. Incrementally add tests and operational folders rather than reorganizing by a complete rewrite.

```text
docs/implementation/
deploy/
  backup/                  # scripts/configuration for backup and restore
  monitoring/              # health and alert configuration guidance
source/apps/api/src/
  auth/
  common/
  docs/
  setup/
  uploads/
  users/
source/apps/api/test/       # integration/unit tests when split out
source/apps/web/
  app/
  components/
  lib/
source/apps/web/test/
source/packages/shared/src/
source/tests/
```

Stale `release/`, `server/build/` and old `node_modules.*` snapshots must remain excluded from normal source changes until cleanup can be verified. The active source of truth remains `source/` and root deployment files.

### 2. Frontend Architecture

**Current implementation:** App Router pages use a single context provider for session, data, CMS, filters and drafts. Filtering and sorting occur in the browser.

**Limitation:** Global state grows with profile data and is tightly coupled to every page. Server pagination would require a controlled transition.

**Proposed improvement:** Preserve the provider, add a dedicated API client/query layer and split large page state into small hooks/components only where measured. Introduce route-specific loading/error/empty states and server-paginated profile requests.

**Benefits:** Lower bundle coupling, predictable loading and smaller API payloads.

**Trade-offs:** Pagination changes URL/state behavior and can require cache/refetch coordination. No state library or SSR framework is required.

**Migration:** Add paginated API fields behind a compatibility `GET /api/profiles` response, then migrate directory/dashboard to it while retaining the existing full-profile detail endpoint.

### 3. Backend and API Architecture

**Current implementation:** Domain-specific NestJS controllers with global guards and a shared Prisma service.

**Limitation:** Controllers contain some data-access and business logic; profile responses contain a full JSON record even for list operations.

**Proposed improvement:** Retain controllers and modules, extract only high-risk or growing logic into services (profile pagination, admin invariants, migration status, upload processing). Standardize error responses and add explicit DTOs to unsafe endpoints.

**Benefits:** Easier testing and safer API evolution.

**Trade-offs:** Avoid broad module rewrites that have no measurable benefit.

**Migration:** Add focused services after baseline tests; preserve endpoint URLs and machine-readable `error` codes.

### 4. Database Design and Data Management

**Current implementation:** Prisma schema has relational user/admin tables and JSON medium-text fields for profiles, news and site documents. Searchable profile fields are mirrored in columns.

**Limitation:** JSON data is hard to query and constrain; content migrations are custom SQL; profile listing has no pagination.

**Proposed improvement:** Preserve the schema for compatibility. Add indexes only after query profiling. Do not normalize all JSON immediately. Use transactions for invariant-sensitive operations and staged SQL migration workflows.

**Benefits:** Lower migration risk and better query control.

**Trade-offs:** JSON remains schema-flexible but cannot fully enforce nested constraints in SQL.

**Migration:** Introduce only backward-compatible migrations and a tested migration status/rollback procedure.

### 5. Authentication and Authorization

**Current implementation:** Argon2, random HttpOnly SID, hashed session keys, CSRF, origin checks, session generation invalidation and role ranks.

**Limitation:** Last-admin invariants are not atomic; setup key race and public OpenAPI exposure need hardening.

**Proposed improvement:** Keep the current session model. Add transactional last-admin changes, setup transaction/locking, password-policy configuration validation and security configuration gates.

**Benefits:** Stronger authorization invariants and safer bootstrap/recovery.

**Risks:** Transactions may require retry handling and may increase lock duration slightly.

**Migration:** Changes require API tests and concurrency tests; no cookie/session format replacement is needed.

### 6. Security and Data Protection

**Current implementation:** Helmet, CSP, origin/CSRF checks and server validation.

**Limitation:** Dependency advisories, permissive CSP/HSTS, signature-only uploads and public Swagger.

**Proposed improvement:** Upgrade dependencies deliberately, decode/re-encode uploads, enforce size/dimension limits, enable HSTS behind verified HTTPS and make OpenAPI exposure configurable. Add security headers policy.

**Trade-offs:** CSP/HSTS may break hosting proxies if misconfigured. Security changes must be staged and verified by deployment profile.

### 7. Dynamic Content and Administration

Preserve CMS, news, users, audit log and profile dashboard features. Improve bulk operations and audit pagination only if dataset targets justify it. No separate CMS framework or external admin service is recommended.

### 8. UI/UX and Accessibility

Preserve the existing visual system and bilingual tokens. Improve reusable form/dialog/table components, route-level states and keyboard/focus behavior incrementally. Automated accessibility testing will be added rather than replacing the CSS design system.

### 9. Performance

Target server pagination and projected list payloads first. Add HTTP cache/revalidation and image normalization only after list/load tests establish benefit. Retain static export and avoid SSR unless SEO/business indexing requires it.

### 10. Configuration and Operations

Standardize `.env` validation and deployment-specific settings. `.env` must remain outside source control. Add health/readiness separation, structured logs, backup scripts and a known-good update/rollback procedure.

### 11. Testing and Quality

Retain 75 API checks and 56 JSDOM checks. Add unit and integration tests for revisions, last-admin concurrency, migrations, uploads and pagination. Add Playwright or browser automation only after the JSDOM suite can run reproducibly in CI.

### 12. Installation and Deployment

Preserve Plesk, systemd and Docker routes. Add package smoke tests and migration preflight checks. Migration execution should happen from a separate deployment step where practical rather than from every application process's startup path.

### 13. Documentation

Preserve bilingual install docs and add an operations runbook, migration policy, backup/restore drill, release checklist and environment variable reference.

## Prioritized Implementation Plan

### P0 — Critical

- Resolve dependency advisory findings with staged compatibility testing.
- Require and validate profile revision values.
- Make last-admin changes atomic.
- Make setup bootstrap safe under concurrent first-start activity.
- Establish baseline test/build environment and release backups.

### P1 — High

- Improve migration preflight/recovery.
- Implement server-side profile pagination/search/filters.
- Harden upload processing and orphan lifecycle.
- Add transactional data operations where invariants exist.
- Standardize errors and configuration validation.
- Add CI and package smoke tests.
- Add backup/restore procedures and deployment health gates.

### P2 — Medium

- Add bulk import server contract.
- Add audit/user pagination and metrics if datasets require it.
- Harden CSP/HSTS and deployment defaults.
- Improve observability and log retention.
- Improve UI loading/error/empty states and accessibility automation.
- Add caching and image optimization.
- Clean stale/generated artifacts safely.

### P3 — Low

- Full profile SEO route metadata and sitemap.
- Dashboard and bundle micro-optimization beyond measured bottlenecks.
- Optional API SDK/OpenAPI snapshot generation.

## Execution Stages

1. **Stage 0 — Preparation and Baseline**
2. **Stage 1 — Critical Fixes and Security**
3. **Stage 2 — Architecture and Project Restructuring**
4. **Stage 3 — Database and Backend Improvement**
5. **Stage 4 — Full-Stack Integration and Dynamic Functionality**
6. **Stage 5 — Frontend and UI/UX Improvement**
7. **Stage 6 — Performance and Optimization**
8. **Stage 7 — Installation, Deployment and Operations**
9. **Stage 8 — Final Testing and Production Readiness**

Testing is embedded in every stage. Stages may overlap only when tasks do not write shared files or alter the same database contract simultaneously.

## Effort Summary

Effort is expressed as person-days for one experienced full-stack engineer, plus DevOps review for deployment tasks:

| Category | Estimated Range |
|---|---:|
| Stage 0 | 3–5 person-days |
| Stage 1 | 8–15 person-days |
| Stage 2 | 5–9 person-days |
| Stage 3 | 7–12 person-days |
| Stage 4 | 8–14 person-days |
| Stage 5 | 5–9 person-days |
| Stage 6 | 4–8 person-days |
| Stage 7 | 7–12 person-days |
| Stage 8 | 7–12 person-days |
| **Total range** | **54–96 person-days** |

A 2-engineer implementation can run in approximately 5–9 weeks, subject to dependency access and a real Plesk/Docker test environment. The estimate excludes a complete UI redesign or framework migration.

## Recommended Execution Order

1. Create recovery and baseline test environment (TASK-001 through TASK-004).
2. Fix revision, last-admin and setup invariants (TASK-007 through TASK-009).
3. Establish dependency upgrade decision and staged compatibility test (TASK-005 and TASK-006).
4. Add migration recovery and configuration validation (TASK-017 and TASK-013).
5. Implement pagination before large-scale performance work (TASK-022).
6. Implement upload hardening and bulk import (TASK-023 through TASK-024).
7. Add CI, backups and deployment gates (TASK-014, TASK-032 through TASK-034).
8. Complete browser/accessibility/performance/UAT verification (TASK-035 through TASK-039).

## Risk Management

Key risks are dependency incompatibility, database migration partial failure, concurrent administrative changes, profile API contract regressions and deployment proxy/cookie differences. These risks are managed by staging, compatibility tests, transactions, feature flags where practical, backups and rollback rehearsals.

## Quality Gates

- Full source build passes after a clean install.
- Existing API/UI suites pass at every security/backend integration gate.
- No unresolved unaccepted high dependency finding.
- Missing/stale profile revisions and last-admin races pass tests.
- Migration failure/recovery is demonstrably safe.
- Package smoke test succeeds in at least Docker/systemd and, when available, Plesk.
- Backup and restore is rehearsed successfully.
- No accessibility or browser regression is accepted without documented risk approval.

## Stage Quality Gates

| Stage | Gate Before Proceeding |
|---|---|
| Stage 0 | Baseline build/tests/backup evidence exists; no production data used |
| Stage 1 | P0/P1 security fixes pass isolated tests; dependency audit accepted; no critical invariant regression |
| Stage 2 | Build/type/CI/config checks pass; API contracts remain compatible |
| Stage 3 | Migration and transaction tests pass; database integrity is preserved |
| Stage 4 | Existing API/UI suites pass; pagination/import/admin workflows preserve behavior |
| Stage 5 | Accessibility, responsive and route-state acceptance passes |
| Stage 6 | Measured performance or bundle improvement meets approved target or is explicitly deferred |
| Stage 7 | Backup/restore, health, package smoke and rollback checks pass |
| Stage 8 | Security, browser, load and UAT evidence is complete; go/no-go decision recorded |

## Overall Quality Requirements

- A clean checkout build succeeds using documented environment variables.
- Existing API and JSDOM suites pass in the isolated baseline environment.
- No P0 task remains unverified.
- No unaccepted high dependency finding remains.
- Database migration and restore rollback are rehearsed.
- No sensitive values are exposed in logs, audit output or planning files.
- Every task status and verification result is recorded in the tracker.

## Production Readiness Requirements

A controlled production launch requires:

1. P0 findings resolved and verified.
2. API/UI suites passing in isolated environments.
3. CI/release gate in place.
4. Tested backups and rollback procedure.
5. Verified secure headers and HTTPS proxy configuration.
6. Paginated profile API and load target met for the actual directory size.
7. No unresolved data integrity or dependency risks.
8. Operational health/logging and owner/response procedures documented.

## Human Decisions Required

- Confirm whether public search-engine indexing of individual profiles is a business requirement.
- Confirm expected maximum profile count and peak concurrent users for load targets.
- Provide approved Plesk and Docker test environments.
- Confirm data-retention period for audit logs and deleted upload files.
- Confirm whether HSTS can be enabled for all domains/subdomains.
- Approve the dependency upgrade scope and acceptable downgrade/upgrade risk.
