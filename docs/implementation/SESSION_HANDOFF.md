# Development Session Handoff

## Session Information
- Session ID: 2026-12-29-002
- Last Updated: 2026-12-30
- Current Branch: master
- Last Verified Commit: 1bbcbbe (all CI jobs passed, run 52613283939)
- Current Stage: Stage 2 — Architecture and Project Restructuring
- Overall Progress: 14 of 43 tasks completed, 1 under review

## Project State
- Build: PASS (shared, API, web)
- Tests (final run): config 18/18, API 118/118, UI 56/56, restore drill 10/10, web typecheck PASS, `npm audit` 0
- Database: no schema migration added
- Deployment: nothing was deployed. `release/` and the root deployment copy still hold the OLD code and
  dependencies. The new package is the `package` artifact of the CI run (kept 14 days).

## Task Status (TASK-001 to TASK-015)
- Completed: 001–013, 015
- Under Review: 014 (branch protection not set)

## Behavior Changes To Announce
- `PUT /api/profiles/{id}` requires `rev`.
- Invalid settings now stop startup instead of being replaced by defaults.
- Uploaded images are re-encoded; corrupt or oversized images are refused.

## Outstanding Problems
- Remote: https://github.com/Sayklim/Industry-Profile (PUBLIC; the owner accepted the exposure on 2026-12-30).
- `master` has no branch protection.
- The local `source/release/` holds Windows binaries from a trial packaging run: do not deploy it.
- Transitive dependencies of the package are not locked (ARTIFACT_POLICY.md).
- CSP still allows `unsafe-inline` (D-007).
- Not tested: real browsers, reverse proxy, Docker, Plesk, systemd.
- `sharp` needs x86-64-v2 and a recent glibc on the target server (D-008).
- `server/`, stale `node_modules.*` folders, `source/source.zip` and old release bundles are still on disk.
- `EXECUTION_PROTOCOL.md`, named in the instructions, does not exist; the conventions of this folder were used.

## Next Execution Steps
1. Require the CI checks in branch protection for `master` (repository owner).
2. Then TASK-014 can be marked Completed.
3. Download the `package` artifact of the latest CI run and check it on the target server. Back up the database
   and `data/uploads` before replacing the old version.
4. Next in the backlog: TASK-016 (not started; this run was limited to TASK-015).

## Resume Instructions
Tests need a disposable database: `TEST_DATABASE_URL=mysql://user:password@127.0.0.1:3306/name_test`,
then `npm run build` and `node tests/run.mjs all` in `source/`. Do not use the existing `.env`.
