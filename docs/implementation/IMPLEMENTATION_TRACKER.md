# Implementation Tracker

## Overall Progress

- Total tasks: 43
- Completed: 13
- Under Review: 2 (TASK-012 and TASK-014, waiting for a Linux/CI run)
- In Progress: 0
- Ready: 0
- Not Started: 26
- Blocked: 0
- Deferred: 2 (TASK-030 and TASK-042)
- Overall completion: 30% (13 of 43)

Status values: **Not Started**, **Ready**, **In Progress**, **Blocked**, **Under Review**, **Completed**, **Deferred**.

## Master Task Table

| Task ID | Task Title | Stage | Priority | Dependencies | Estimated Effort | Status | Verification Result | Notes |
|---|---|---|---|---|---|---|---|---|
| TASK-001 | Establish clean source recovery point | 0 | P0 | None | S | Completed | PASS — baseline commit d731a01, tag baseline-2026-12-29 | Git initialized; sensitive env remains ignored |
| TASK-002 | Reproduce build and test baseline | 0 | P0 | TASK-001 | L | Completed | PASS — build, typecheck, API 75/75, UI 56/56 | Private MariaDB 11.5.2; `node tests/run.mjs all`; 2 product defects fixed |
| TASK-003 | Capture performance and bundle baseline | 0 | P1 | TASK-002 | M | Completed | PASS — 100/1k/10k measured | PERFORMANCE_BASELINE.md; targets proposed only; no real-browser timing |
| TASK-004 | Establish database and data backup rehearsal | 0 | P0 | TASK-001, TASK-002 | M | Completed | PASS — restore drill 10/10 | Disposable data only; BACKUP_RESTORE_CHECKLIST.md |
| TASK-005 | Create dependency remediation decision matrix | 1 | P0 | TASK-002 | M | Completed | PASS — matrix recorded | DEPENDENCY_REMEDIATION.md |
| TASK-006 | Apply staged dependency upgrades | 1 | P0 | TASK-005 | L | Completed | PASS — audit 0; build; API 75/75; UI 56/56 | 4 overrides; packaged artifacts need rebuild on Linux |
| TASK-007 | Require and validate profile revisions | 1 | P0 | TASK-002 | S | Completed | PASS — API 81/81; UI 56/56 | Missing/invalid rev now 400 `invalid` (breaking for API clients that omit rev) |
| TASK-008 | Atomic last-admin enforcement | 1 | P0 | TASK-002 | M | Completed | PASS — race reproduced before fix; API 86/86 six times, UI 56/56 | Row locks on `users` inside one transaction |
| TASK-009 | Harden setup bootstrap concurrency | 1 | P0 | TASK-002, TASK-008 | M | Completed | PASS — 4 admins before fix, exactly 1 after; API 86/86 five times, UI 56/56 | Concurrent setups queue on a `kv_store` row |
| TASK-010 | Harden security headers and HSTS policy | 1 | P1 | TASK-013 | M | Completed | PASS — config 18/18, API 92/92, UI 56/56 | HSTS opt-in; CSP unchanged (D-007); no real proxy/browser scan |
| TASK-011 | Upload decode, normalize and dimension validation | 1 | P1 | TASK-005/TASK-006, TASK-002 | L | Completed | PASS — API 102/102, UI 56/56, restore 10/10 | Upload IDs unchanged; Linux package not yet rebuilt |
| TASK-012 | Add clean-source and artifact policy | 2 | P2 | TASK-001, TASK-002 | M | Under Review | Partial — clean worktree; staged package smoke 5/5 on Windows; zip and Linux build not run | ARTIFACT_POLICY.md; nothing deleted; `make-package.sh` needs Linux x64 |
| TASK-013 | Standardize environment configuration validation | 2 | P1 | TASK-002 | M | Completed | PASS — config 17/17, API 86/86, UI 56/56 | Variable names unchanged; invalid values now stop startup |
| TASK-014 | Add CI build, type and test gates | 2 | P1 | TASK-002, TASK-004, TASK-012 | L | Under Review | Partial — tests, smoke test and audit pass locally; workflow not run | Needs a push to GitHub, and branch protection to block merges |
| TASK-015 | Define API contract and response conventions | 2 | P1 | TASK-007, TASK-013 | M | Completed | PASS — config 18/18, API 118/118, UI 56/56 | Documentation-only contracts (D-010); pagination left to TASK-022 |
| TASK-016 | Add structured application logging | 2 | P2 | TASK-013 | M | Not Started | Not run | Redaction required |
| TASK-017 | Improve migration status and recovery workflow | 3 | P1 | TASK-004, TASK-013 | L | Not Started | Not run | Preserve migration checksums |
| TASK-018 | Add index and schema justification matrix | 3 | P2 | TASK-003 | M | Not Started | Not run | Evidence-based changes only |
| TASK-019 | Standardize profile create/update transactions | 3 | P1 | TASK-007, TASK-008, TASK-015 | M | Not Started | Not run | Retain conflict response |
| TASK-020 | Add centralized API error mapping | 3 | P1 | TASK-015, TASK-016 | M | Not Started | Not run | Preserve UI error codes |
| TASK-021 | Paginate audit and user lists only if scale target requires | 3 | P2 | TASK-015, TASK-018 | M | Not Started | Not run | May remain deferred |
| TASK-022 | Implement server profile pagination, search and filters | 4 | P1 | TASK-015, TASK-018, TASK-003 | XL | Not Started | Not run | Export compatibility is critical |
| TASK-023 | Replace repeated client imports with a batch import contract | 4 | P2 | TASK-015, TASK-019, TASK-022 | L | Not Started | Not run | Document partial/all-or-nothing policy |
| TASK-024 | Upload lifecycle and orphan cleanup | 4 | P1 | TASK-011, TASK-019 | M | Not Started | Not run | Never delete referenced uploads |
| TASK-025 | Preserve and test CMS/live-revision behavior | 4 | P2 | TASK-020, TASK-002 | M | Not Started | Not run | 15-second polling preserve |
| TASK-026 | Admin/dashboard end-to-end workflow verification | 4 | P1 | TASK-007, TASK-008, TASK-022, TASK-023 | M | Not Started | Not run | Existing UI suite can be baseline |
| TASK-027 | Refactor route loading and error states | 5 | P2 | TASK-020, TASK-022 | L | Not Started | Not run | Incremental, no visual redesign |
| TASK-028 | Accessibility audit and keyboard remediation | 5 | P2 | TASK-027, TASK-026 | L | Not Started | Not run | Supports bilingual UI |
| TASK-029 | Improve responsive table/dialog behavior | 5 | P2 | TASK-027, TASK-028 | M | Not Started | Not run | Test mobile widths and themes |
| TASK-030 | Consolidate reusable UI primitives | 5 | P3 | TASK-027, TASK-028 | M | Deferred | Not run | Optional; no rewrite |
| TASK-031 | Add cache and revalidation policy | 6 | P2 | TASK-022, TASK-025 | M | Not Started | Not run | Session and setup remain no-store |
| TASK-032 | Optimize upload and static assets | 6 | P2 | TASK-011, TASK-022 | M | Not Started | Not run | Measured optimization only |
| TASK-033 | Bundle and route payload analysis | 6 | P2 | TASK-002, TASK-022 | M | Not Started | Not run | Proposed Core Web Vitals pending browser |
| TASK-034 | Add deployment backup scripts and runbook | 7 | P1 | TASK-004, TASK-017 | L | Not Started | Not run | Restore rehearsal required |
| TASK-035 | Add release health, readiness and rollback gate | 7 | P1 | TASK-017, TASK-013, TASK-014 | L | Not Started | Not run | Preserve /api/health fields |
| TASK-036 | Add monitoring and alert runbook | 7 | P2 | TASK-016, TASK-034, TASK-035 | M | Not Started | Not run | Platform-native preferred |
| TASK-037 | Add Plesk/Docker/package smoke verification | 7 | P1 | TASK-014, TASK-035 | L | Not Started | Not run | Plesk access may be unavailable |
| TASK-038 | Execute cross-browser and real-browser workflow suite | 8 | P1 | TASK-014, TASK-026, TASK-027, TASK-028, TASK-029 | L | Not Started | Not run | Real browser required |
| TASK-039 | Execute security verification suite | 8 | P0 | TASK-006 through TASK-011, TASK-017 | L | Not Started | Not run | Isolated defensive testing only |
| TASK-040 | Execute load and performance acceptance tests | 8 | P1 | TASK-022, TASK-031, TASK-033 | L | Not Started | Not run | Targets awaiting scale decisions |
| TASK-041 | Complete production readiness review and documentation | 8 | P0 | All P0/P1 and applicable P2 tasks | M | Not Started | Not run | Final evidence gate |
| TASK-042 | Add SEO metadata and public profile discoverability | 6 | P3 | TASK-022; SEO requirement approval | L | Deferred | Not run | Only if public indexing is confirmed |
| TASK-043 | Threat model, privacy and data-retention policy | 8 | P2 | TASK-024, TASK-034, TASK-041 | M | Not Started | Not run | Human/legal decisions may be required |

## Stage-Level Progress

| Stage | Total | Completed | In Progress | Ready | Blocked | Deferred | Progress |
|---|---:|---:|---:|---:|---:|---:|---:|
| Stage 0 | 4 | 4 | 0 | 0 | 0 | 0 | 100% |
| Stage 1 | 7 | 7 | 0 | 0 | 0 | 0 | 100% |
| Stage 2 | 5 | 2 | 0 | 0 | 0 | 0 | 40% (2 more under review) |
| Stage 3 | 5 | 0 | 0 | 0 | 0 | 0 | 0% |
| Stage 4 | 5 | 0 | 0 | 0 | 0 | 0 | 0% |
| Stage 5 | 4 | 0 | 0 | 0 | 0 | 1 | 0% |
| Stage 6 | 4 | 0 | 0 | 0 | 0 | 1 | 0% |
| Stage 7 | 4 | 0 | 0 | 0 | 0 | 0 | 0% |
| Stage 8 | 5 | 0 | 0 | 0 | 0 | 0 | 0% |

## Priority Summary

- P0: 10 tasks
- P1: 17 tasks
- P2: 14 tasks
- P3: 2 tasks

The P0/P1 values are planning estimates until all IDs are cross-counted in a final consistency review.

## Verification Column Guidance

- `Passed — evidence link`: automated or manual verification evidence exists.
- `Failed — blocker`: task not complete until the issue is fixed or risk accepted.
- `Not run`: no verification was performed.
- `Human blocked`: external access or decision is required.
