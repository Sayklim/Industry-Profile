# Audit Traceability Matrix

## Validation Summary

- Confirmed: 7
- Partially Confirmed: 2
- Already Resolved: 0
- Requires Further Investigation: 4
- Not Applicable: 0

A `Requires Further Investigation` classification means the finding is plausible and has a task, but the implementation decision depends on scale, hosting access or human product/legal requirements.

## Original Named Findings

| Finding ID | Original Finding | Validation Status | Priority | Implementation Tasks | Resolution / Decision | Verification Method | Deferral / Rejection Rationale |
|---|---|---|---|---|---|---|---|
| SEC-001 | Known dependency vulnerabilities | Confirmed | P0 | TASK-005, TASK-006, TASK-039 | Staged dependency decision and upgrade; rerun audit/build/tests | `npm audit --omit=dev --audit-level=high`; full build and suites | None; the finding is a release blocker |
| SEC-002 | Profile update permits missing revision | Confirmed | P0 | TASK-007, TASK-019, TASK-039 | Require integer positive `rev`; preserve conditional update; stale 409 | API DTO tests, concurrent update tests, existing API/UI suites | None |
| SEC-003 | Last-admin check is not atomic | Confirmed | P0 | TASK-008, TASK-026, TASK-039 | Transaction/lock active-admin count and role/delete/change | Concurrent demotion/delete/disable tests | None |
| PERF-001 | Directory/CMS data load without pagination or server filtering | Partially Confirmed | P1 | TASK-003, TASK-018, TASK-022, TASK-040 | Profile list only: add server pagination/search/filter and projected fields | 10k/100k benchmarks, API/UI tests, payload tests | CMS is small and can remain in the provider; not every CMS collection needs pagination |
| DB-001 | Migration lacks rollback/recovery automation | Confirmed | P1 | TASK-017, TASK-034, TASK-035 | Improve status/checksum/recovery and deploy preflight; preserve migration table | Injected migration failure and restore drill | Full framework migration engine is not justified; custom migration remains incremental |
| SEC-004 | Upload validation is signature-only | Confirmed | P1 | TASK-011, TASK-024, TASK-032, TASK-039 | Decode/normalize, dimension/pixel limits and orphan lifecycle | Image fixtures, memory/size tests, serving tests | No external malware service until threat model requires it |
| SEC-005 | Security headers require HTTPS/HSTS hardening | Partially Confirmed | P1 | TASK-010, TASK-013, TASK-039 | Environment-gated HSTS, CSP/header review, proxy compatibility tests | Header scan, browser smoke, proxy test | HSTS enablement requires confirmed HTTPS; nonce CSP migration is staged rather than rewritten wholesale |
| DEP-002 | Build requires real-shaped DATABASE_URL | Confirmed | P1 | TASK-002, TASK-013, TASK-014 | Separate build/runtime env contract and valid CI build config | Clean build in CI without live database access for Prisma generation | Dummy database URL is build/test configuration, not a runtime secret |
| SEO-001 | Discoverability implementation incomplete | Confirmed | P3 | TASK-042 | Add robots/sitemap/profile metadata only after public indexing is confirmed | Static HTML, sitemap and route metadata tests | Deferred until human confirms public indexing and privacy requirements |
| OPS-001 | Backup/rollback incomplete | Confirmed | P0/P1 | TASK-004, TASK-034, TASK-035, TASK-037, TASK-041 | Backup scripts, restore rehearsal, health/release gate and rollback runbook | Disposable restore, migration failure and package smoke | No vendor backup framework until deployment owner chooses platform tooling |
| ARCH-001 | Duplicate release/source copies | Confirmed | P2 | TASK-001, TASK-012, TASK-037 | Classify and ignore/remove stale artifacts; keep one canonical source/release process | Clean package build and repository layout check | Release bundles are preserved until a verified replacement package exists |

## Missing or Overlooked Items in the Original Audit

| Trace Item | Validation Status | Priority | Implementation Tasks | Resolution | Verification Method | Decision |
|---|---|---|---|---|---|---|
| CI/CD pipeline and automated dependency gates | Confirmed | P1 | TASK-002, TASK-006, TASK-014, TASK-039 | Add workflow for build/type/audit/tests/package | CI fresh-run and merge gate | No CI platform is assumed until repository host is selected |
| Stable server bulk import endpoint | Confirmed | P2 | TASK-023, TASK-026 | Add bounded batch API with row-level results | API import fixtures and UI import tests | Client repeated POST remains compatibility fallback until batch tests pass |
| Upload orphan lifecycle | Confirmed | P1 | TASK-024, TASK-039 | Add grace-based cleanup and reference checks | File/database fixture tests | Scheduled cleanup should be disabled until referenced-upload logic is proven |
| Metrics/log aggregation/alerts | Confirmed | P2 | TASK-016, TASK-036 | Structured logging plus minimal deployment-native health/alerts | Simulated DB/store/service failure | No external APM/SaaS dependency proposed |
| Real cross-browser, accessibility and Core Web Vitals | Requires Further Investigation | P1/P2 | TASK-027, TASK-028, TASK-029, TASK-038, TASK-040 | Browser automation, accessibility, viewport and load review | Real-browser and accessibility evidence | Browser stack and supported browser matrix require human confirmation |
| Route-level loading/empty/error state coverage | Confirmed | P2 | TASK-025, TASK-027 | Shared route states and explicit provider error handling | JSDOM/real-browser route tests | Preserve existing visual system |
| Sitemap/robots/profile metadata | Confirmed, deferred | P3 | TASK-042 | Implement only for approved public indexing | HTML metadata and sitemap smoke tests | Not required until public SEO decision |
| Threat model/privacy/license/data retention | Requires Further Investigation | P2 | TASK-043, TASK-024, TASK-034 | Human-approved threat, retention and deletion policy | Policy review and deletion/backup behavior | Legal/business owner must approve retention and exposure |
| API audit/user pagination | Requires Further Investigation | P2 | TASK-021 | Add if measured dataset requires bounded responses | Scale fixture/API/UI tests | May remain deferred if 1000 audit/result and user counts stay small |
| Database JSON normalization | Requires Further Investigation | P2 | TASK-018, TASK-022 | Preserve JSON, index mirrored fields and normalize only proven constraints | Query plans and migration tests | Full normalization is deferred as risky/low evidence |
| External search service | Not Applicable unless requirements change | P3 | No dedicated task | No implementation planned | Query/load benchmarks | Recommend MySQL/MariaDB pagination and indexes before external search |
| Complete UI framework rewrite | Not Applicable | P3 | No dedicated task | Rejected | Existing UI suites | Existing Tailwind CSS/Next.js implementation is sufficient and maintainable for incremental work |

## Unnamed or Inferred Risks Requiring Human Confirmation

| Topic | Priority | Task(s) | Required Decision |
|---|---|---|---|
| Maximum profile count and concurrent users | P1 | TASK-003, TASK-022, TASK-040 | Establish production load target |
| Public profile SEO requirement | P3 | TASK-042 | Confirm whether individual profiles must be crawlable/indexed |
| Plesk production/test access | P1 | TASK-037 | Provide Plesk environment or explicitly accept unverified Plesk status |
| HTTPS/HSTS domain scope | P1 | TASK-010 | Confirm universal HTTPS and subdomain preload eligibility |
| Audit/upload retention | P2 | TASK-043 | Approve retention periods and deletion ownership |
| Dependency exception policy | P0 | TASK-005, TASK-006, TASK-039 | Approve upgrade or documented exception |
| Backup platform and schedule | P1 | TASK-034, TASK-036 | Choose operator-owned schedule and retention method |
