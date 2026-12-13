# Assess pilot readiness — integration checkpoint

Scope: Assess only. Do not merge or deploy automatically. Replit owns final Core/web/mobile integration and deployment.

## Dependencies
- Preserve PR #5 MCQ validation and PR #6 multilingual changes; reconcile essay grader, types and contract tests before enabling.
- Structured grading requires ASSESS_STRUCTURED_GRADING_ENABLED and Core assessment-criteria-v1 support.
- Detailed delivery requires ASSESS_DETAILED_DELIVERY_ENABLED and Core assessment-result-v1 acknowledgement with matching submissionId, accepted=true, published=false.
- Multilingual requires ZIVO_LANGUAGE_ENABLED and assessment-language-v1 acknowledgement where applicable.
- All pilot grades are provisional; Core owns teacher approval and publication.

## Data protection acceptance gates
Core must authenticate the institution and authorised actor, derive globally unique submission/assignment/student identifiers from stored records, enforce school and class membership, and never accept learner-supplied rubrics, marks or identity overrides. Assess is a private service; no client service keys, direct endpoints or unpublished results. Test both clients against cross-school access, revoked pilot access, answer-key leakage and unauthorised publication.

Do not implement blind TTL deletion: Redis jobs contain answer snapshots; PostgreSQL assignments may be shared by multiple submissions; batch results duplicate marks; submission fingerprints protect against duplicate paid grading. Core must provide an approved retention/deletion policy and coordinate cancellation, worker quiescence, removal of queue payloads, database copies, logs and backups, and replay prevention. Never automatically replay uncertain paid work. Retention periods and legal basis are not yet approved. No deletion endpoint is claimed ready.

## Verification
Run npm ci, npm run build, npm test, npm run test:workflow with disposable PostgreSQL/Redis. No live learner data or paid models. Review existing tests for canonical batch IDs and mandatory moderation. Validate callback acknowledgement and retries, concurrent batch registration, immutable snapshots, feature flags and multilingual contracts. Tests added on this branch have not yet been executed.

## Resume
Branch feat/assess-pilot-readiness. Previous implementation checkpoint 58f3c1d. Next: minimise result API exposure, audit queue retention and recovery, add missing regression coverage, reconcile test failures, create draft PR. No production changes.

## Verification update — CI run 34
PR #7 remains draft. Head tested: 99c5a876c544a4336a510546df4216844387c238.
CI: https://github.com/ZivoAi/Assess/actions/runs/49121798005
Build, 72 Jest tests, 12 Core contract tests, 5 schema tests and isolated PostgreSQL/Redis workflow passed. This does not validate live marking quality or client authorization.
Production audit failed: 12 findings (1 critical, 5 high, 6 moderate). Resolve compatible dependency updates with a regenerated lockfile, then evaluate BullMQ/UUID major upgrades separately. Do not bypass audit. ESLint is not actually passing: missing TypeScript plugin and CI suppresses errors. Fix toolchain and remove suppression after resolving lint findings.
Next: dependency remediation, combined PR #5/#6 compatibility, structured transport and privacy coverage, final acceptance. No merge/deploy.

## Dependency candidate
Run https://github.com/ZivoAi/Assess/actions/runs/49122042689 produced artifact 16679207290 (dependency-candidate). It contains dependency-candidate.patch and production-audit.json. The patch changes only package-lock.json, from blob 05f7ed908a25a2a6ccf4c5fdd7c1cf7d6afcc1e5 to abbreviated blob 8efcf47. Candidate build and 89 tests passed; production audit reports 3 moderate, zero high/critical. Current branch lockfile still matches the original blob. Apply the exact artifact patch using git apply --check followed by git apply on the pilot branch, inspect diff, run npm ci, build, tests, workflow and production audit, then commit. Do not use --force or regenerate blindly. Direct Git access is unavailable in the current execution environment; candidate not yet applied. Remaining moderate findings: BullMQ, glob, uuid. Review separately before deployment.
