# Dependency Map

## Execution Rules

1. Complete Stage 0 before changing database/security behavior.
2. TASK-002 is the common verification baseline for implementation tasks.
3. TASK-007, TASK-008 and TASK-009 must be implemented independently or sequentially only where they share controllers.
4. P0 security work should not wait for P2 UI or SEO work.
5. TASK-022 is a high-risk integration task and should follow API contracts and data index analysis.
6. Tasks sharing `profiles.controller.ts` must be sequenced or explicitly conflict-resolved.
7. Deployment and CI tasks can run in parallel after baseline environment decisions.

## Critical Dependencies

- TASK-001 -> TASK-002 -> all baseline-dependent work.
- TASK-002 -> TASK-005 -> TASK-006 -> TASK-039.
- TASK-002 -> TASK-007 -> TASK-015 -> TASK-019/020/022.
- TASK-002 -> TASK-008 -> TASK-009/019/026.
- TASK-004 + TASK-013 -> TASK-017 -> TASK-034/035.
- TASK-022 -> TASK-023/026/031/033/040.
- TASK-011 -> TASK-024/032.
- TASK-014/035/037 feed final package verification.
- TASK-026/027/028/029 feed real-browser and accessibility work.

## Shared-File Conflict Map

| Shared Area | Tasks | Conflict Risk |
|---|---|---|
| `profiles.controller.ts` | TASK-007, 019, 022, 023, 024 | High; sequence these changes or merge via one implementation branch |
| `users.controller.ts` | TASK-008, 021 | Medium; transaction and pagination changes share the file |
| `main.ts` / `config.ts` | TASK-010, 013, 016, 020, 031, 035 | High; combine configuration/header/logging changes carefully |
| `store.tsx` | TASK-022, 025, 027, 031 | High; pagination and polling changes interact |
| `globals.css` | TASK-027, 028, 029 | Medium; visual changes can conflict |
| `source/tests/api.test.mjs` | TASK-007, 008, 009, 011, 039 | High; merge test additions intentionally |
| `package.json` / lockfiles | TASK-005, 006, 011, 014 | High; dependency work must be isolated and sequenced |
| Prisma schema/migrations | TASK-017, 018 | High; migrations must be created in stable order |
| Deployment Docker/systemd/Plesk files | TASK-034, 035, 037 | Medium; environment and health behavior differs by route |

## Parallel Work Streams

### Stream A — Security and dependencies

- TASK-005/006
- TASK-007
- TASK-008
- TASK-009
- TASK-010/013
- TASK-011

These streams share package or controller files. Assign one developer to dependency work and one to server data invariants, then merge with one integration pass.

### Stream B — Database and API

- TASK-017
- TASK-018
- TASK-015/020
- TASK-019
- TASK-022

TASK-022 should start only after profile API contract and migration/index plans are stable.

### Stream C — Frontend and UX

- TASK-027
- TASK-028
- TASK-029
- TASK-030

These tasks can proceed once API response compatibility is stable. TASK-030 is deferred.

### Stream D — Operations and CI

- TASK-001/004
- TASK-012/014
- TASK-034/035/036/037

CI and backup work can proceed independently of UI refactoring.

### Stream E — Verification

- TASK-002/003
- TASK-026
- TASK-038/039/040/041

Final verification starts only after relevant implementation gates pass.

## Mermaid Dependency Diagram

```mermaid
flowchart TD
    T001[TASK-001 Baseline] --> T002[TASK-002 Build/Test Baseline]
    T001 --> T004[TASK-004 Backup Rehearsal]
    T002 --> T003[TASK-003 Performance Baseline]
    T002 --> T005[TASK-005 Dependency Matrix]
    T005 --> T006[TASK-006 Dependency Upgrade]
    T002 --> T007[TASK-007 Profile Revision]
    T002 --> T008[TASK-008 Last Admin]
    T008 --> T009[TASK-009 Setup Concurrency]
    T002 --> T013[TASK-013 Config Validation]
    T013 --> T010[TASK-010 Security Headers]
    T005 --> T011[TASK-011 Upload Validation]

    T002 --> T012[TASK-012 Artifact Policy]
    T002 --> T014[TASK-014 CI]
    T004 --> T014
    T012 --> T014
    T007 --> T015[TASK-015 API Contracts]
    T013 --> T015
    T013 --> T016[TASK-016 Structured Logging]

    T004 --> T017[TASK-017 Migration Recovery]
    T013 --> T017
    T003 --> T018[TASK-018 Index Matrix]
    T007 --> T019[TASK-019 Profile Transactions]
    T008 --> T019
    T015 --> T019
    T015 --> T020[TASK-020 Error Mapping]
    T016 --> T020
    T015 --> T021[TASK-021 Audit/User Pagination]
    T018 --> T021

    T003 --> T022[TASK-022 Profile Pagination]
    T015 --> T022
    T018 --> T022
    T015 --> T023[TASK-023 Batch Import]
    T019 --> T023
    T022 --> T023
    T011 --> T024[TASK-024 Upload Lifecycle]
    T019 --> T024
    T020 --> T025[TASK-025 CMS/Revision Regression]
    T007 --> T026[TASK-026 Admin Workflow]
    T008 --> T026
    T022 --> T026
    T023 --> T026

    T020 --> T027[TASK-027 Route States]
    T022 --> T027
    T026 --> T028[TASK-028 Accessibility]
    T027 --> T028
    T027 --> T029[TASK-029 Responsive]
    T028 --> T029
    T027 --> T030[TASK-030 UI Primitives]
    T028 --> T030

    T022 --> T031[TASK-031 Cache]
    T025 --> T031
    T011 --> T032[TASK-032 Asset Optimization]
    T022 --> T032
    T002 --> T033[TASK-033 Bundle Analysis]
    T022 --> T033

    T004 --> T034[TASK-034 Backup Scripts]
    T017 --> T034
    T013 --> T035[TASK-035 Release Gate]
    T014 --> T035
    T017 --> T035
    T016 --> T036[TASK-036 Monitoring]
    T034 --> T036
    T035 --> T036
    T014 --> T037[TASK-037 Package Smoke]
    T035 --> T037

    T014 --> T038[TASK-038 Browser Suite]
    T026 --> T038
    T027 --> T038
    T028 --> T038
    T029 --> T038
    T006 --> T039[TASK-039 Security Suite]
    T017 --> T039
    T022 --> T040[TASK-040 Load Tests]
    T031 --> T040
    T033 --> T040
    T039 --> T041[TASK-041 Release Gate]
    T037 --> T041
    T040 --> T041
```

## Optional/Deferred Dependencies

```mermaid
flowchart TD
    T022[TASK-022 Profile Pagination] --> T042[TASK-042 SEO Metadata]
    T024[TASK-024 Upload Lifecycle] --> T043[TASK-043 Governance]
    T034[TASK-034 Backups] --> T043
    T041[TASK-041 Release Gate] --> T043
```

## Critical Implementation Path

`TASK-001 -> TASK-002 -> TASK-007/TASK-008 -> TASK-015 -> TASK-019/022 -> TASK-026 -> TASK-038 -> TASK-039/041`

The security/dependency stream can merge with this path only after TASK-006 passes compatibility tests.

## Circular Dependency Check

No circular dependencies are identified. TASK-030 depends on UI tasks but is deferred and not on the critical path. TASK-021 can be deferred without affecting profile pagination or final release.

## Human/External Dependencies

- Approved Plesk test access.
- Docker/systemd test host.
- MySQL/MariaDB and optional Redis services.
- Approved HSTS domain/HTTPS arrangement.
- Confirmed public profile SEO requirement and profile scale targets.
- Data retention and audit log policy.

## Risk Register

| Risk ID | Risk | Likelihood | Impact | Prevention | Mitigation | Recovery |
|---|---|---|---|---|---|---|
| R-01 | Dependency upgrade breaks Prisma/ExcelJS/runtime | Medium | High | Separate upgrade candidates and compatibility matrix; no force-upgrade | Stage one dependency at a time; use baseline suite | Revert manifests/lockfiles and Prisma generated client |
| R-02 | Migration partial failure or checksum mismatch | Medium | Critical | Preflight, backup, migration status and checksum checks | Stop traffic; mark status; retain migration row evidence | Restore database backup and reapply reviewed migrations |
| R-03 | Profile revision bypass or concurrent overwrite | Medium | High | Require integer rev; conditional update; concurrency tests | Reject stale/missing update; refresh conflict data | Restore affected profile from backup/audit if necessary |
| R-04 | Last-admin invariant race | Low-Medium | Critical | Database transaction/lock and concurrency tests | Reject conflicting admin operation consistently | Restore role state by CLI/transaction and retain one active admin |
| R-05 | Setup key race creates or deletes key incorrectly | Low-Medium | High | Recheck database count and lock setup creation | Audit setup failure and close setup route | Remove key file and use recovery CLI/create-admin |
| R-06 | Upload processing dependency/normalization issues | Medium | Medium-High | Research maintained library; fixture tests; limits | Fall back to signature-only mode only if explicitly risk-accepted | Remove normalized feature and restore previous upload behavior |
| R-07 | HSTS/CSP breaks static pages or proxy routes | Medium | Medium | Environment-gated policy and staged browser tests | Roll back header config for specific deployment profile | Restart app with baseline headers and proxy directives |
| R-08 | Pagination/export compatibility regression | Medium | High | Compatibility list/detail endpoints and export tests | Add transitional full-export endpoint or fallback query | Revert frontend pagination and restore full list endpoint |
| R-09 | Backup or restore procedure is unusable | Low-Medium | Critical | Rehearse before implementation gates | Automate verification and document restore order | Use operator's latest tested backup and platform snapshot |
| R-10 | CI lacks isolated database/Redis environment | Medium | High | Disposable services and no production credentials | Run suites on a dedicated staging host | Disable CI merge gate temporarily; preserve manual verification |
| R-11 | Plesk proxy/cookie behavior differs | Medium | High | Obtain real Plesk access and proxy smoke tests | Adjust TRUST_PROXY, forwarded proto and cookie settings | Restore prior proxy/environment and restart app |
| R-12 | UI/pagination changes regress existing workflows | Medium | High | Small incremental merges and existing JSDOM suite | Revert frontend route/page by route | Deploy previous static export package |
| R-13 | Large JSON profile/search query performance remains poor | Medium | Medium-High | Query/EXPLAIN baseline and profile pagination | Add measured indexes or explicit search/field normalization | Remove index migration or revert pagination query |
| R-14 | Sensitive data is exposed through SEO or logs | Low-Medium | High | Public/private metadata review and log redaction tests | Remove crawlable/private fields and redact logs | Revoke cached/sitemap/metadata; rotate exposed credentials if applicable |
| R-15 | Release cleanup deletes required artifact/data | Low | Critical | Artifact classification and backup baseline | Stop cleanup and restore from tag/backup | Restore deleted folder/data from baseline/release archive |
