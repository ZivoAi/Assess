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

## Integration reconciliation (PRs 5, 6, 7)
Review PR #5 MCQ key validation first, including inline webhook snapshots and assignment creation; invalid keys must never award credit. Preserve PR #6 language metadata, webhook alias, feature gate, Core acknowledgement and short-answer refusal. Reconcile overlapping types.ts, essay.ts, core-ai-contract.test.cjs and package lock rather than choosing either side wholesale. PR #7 preflight currently deliberately rejects explicit language metadata outside structured essays; after reconciliation allow ordinary essays only when ML-09's validated language contract is actually enforced. Keep unsupported short/MCQ language paths manual until validated. Preserve original Unicode evidence. Re-run all tests on combined tree, not just individual PRs.
 
## Client security acceptance matrix (Replit)
- Anonymous or expired session: deny submission, status, batch, result and moderation endpoints.
- Student A accessing student B's submission or a different school: deny even with guessed identifiers.
- Student attempts to set rubric, maxMarks, criterionAwards, language policy, teacher identity or published flag: reject or ignore and derive from trusted Core records.
- Teacher outside assigned class or revoked pilot school: deny marking, review and publication.
- Parent without verified learner relationship: deny grade access.
- Provisional marks: never return in learner/parent APIs, push notifications, caches or offline mobile storage.
- Teacher correction: validate bounds, retain original proposal and record authorised actor, timestamp, reason and version; concurrent edits must not overwrite newer approval.
- Callback replay: idempotent, authenticated and cannot overwrite teacher-approved results; acknowledge detailed contract only after durable persistence.
- Render AI feedback as untrusted text or sanitised markup on both clients. Never execute generated HTML or links automatically.
- Scan client bundles and mobile configuration for service credentials; Assess must not be publicly reachable from clients.
- Test revoked access with existing sessions and cached data, not just fresh logins.
 
Latest source checkpoint b364c9f; CI run 42 pending at time of writing. New multilingual and API privacy tests await verification. No production deployment or actual client authorization tests performed.

## Latest verified source checkpoint
Head b364c9f958a4f30a499d43413c32a3ae6ca3197f: CI run 42 passed build, 87 Jest tests across 17 suites, 12 Core contracts, 5 schema tests and isolated PostgreSQL/Redis workflow. Production audit remains failed (12 findings). Candidate run 7 passed the same 104 tests and production high-severity audit threshold (3 moderate findings remain); candidate lockfile is not committed. ESLint remains unresolved. Do not treat these results as combined PR or live client acceptance. Next agent must apply and verify candidate, fix lint, reconcile PRs 5/6/7, test combined tree, enforce Core authorization and school-directed retention, and obtain teacher marking acceptance before activation.

## Database transport release gate
Current remote PostgreSQL configuration sets rejectUnauthorized=false. Before processing real learner data, configure verified TLS with the trusted CA and hostname, or an explicitly reviewed private transport with equivalent protection. Do not expose PostgreSQL or Redis publicly. Verify certificate rejection, secret rotation and network isolation in staging. Existing connection behavior has not been changed.
