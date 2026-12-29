# Development Session Handoff

## Session Information
- Session ID: 2026-12-29-002
- Last Updated: 2026-12-29
- Current Branch: master
- Last Verified Commit: abbc63a (TASK-015), followed by a documentation-only commit
- Current Stage: Stage 2 — Architecture and Project Restructuring
- Overall Progress: 13 of 43 tasks completed, 2 under review

## Project State
- Build: PASS (shared, API, web)
- Tests (final run): config 18/18, API 118/118, UI 56/56, restore drill 10/10, web typecheck PASS, `npm audit` 0
- Database: no schema migration added
- Deployment: nothing was deployed. `release/` and the root deployment copy still hold the OLD code and
  dependencies until a new package is built on Linux x64.

## Task Status (TASK-001 to TASK-015)
- Completed: 001–011, 013, 015
- Under Review: 012 (package build not run), 014 (CI workflow not run)

## Behavior Changes To Announce
- `PUT /api/profiles/{id}` requires `rev`.
- Invalid settings now stop startup instead of being replaced by defaults.
- Uploaded images are re-encoded; corrupt or oversized images are refused.

## Outstanding Problems
- Remote: https://github.com/Sayklim/Industry-Profile (PUBLIC; the owner accepted the exposure on 2026-12-30).
- CI run 52613283939: tests and audit passed. Branch protection is not yet confirmed.
- CI warns that `actions/checkout@v4` and `actions/setup-node@v4` target the deprecated Node 20.
- `make-package.sh` has not run on Linux. On Windows (Git Bash) it passed every step before `zip`, which is missing,
  and the staged folder passed the smoke test. `source/release/` holds Windows binaries: do not deploy it.
- Transitive dependencies of the package are not locked (ARTIFACT_POLICY.md).
- CSP still allows `unsafe-inline` (D-007).
- Not tested: real browsers, reverse proxy, Docker, Plesk, systemd.
- `sharp` needs x86-64-v2 and a recent glibc on the target server (D-008).
- `server/`, stale `node_modules.*` folders, `source/source.zip` and old release bundles are still on disk.
- `EXECUTION_PROTOCOL.md`, named in the instructions, does not exist; the conventions of this folder were used.

## Next Execution Steps
1. Require the CI checks in branch protection for `master` (repository owner).
2. Download the `package` artifact of the CI run (built on Linux x64, kept 14 days) and check it on the target
   server before replacing the old one.
3. Then TASK-012 and TASK-014 can be marked Completed.
4. Next in the backlog: TASK-016 (not started; this run was limited to TASK-015).

## Resume Instructions
Tests need a disposable database: `TEST_DATABASE_URL=mysql://user:password@127.0.0.1:3306/name_test`,
then `npm run build` and `node tests/run.mjs all` in `source/`. Do not use the existing `.env`.
