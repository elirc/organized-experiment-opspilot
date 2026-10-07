# Guided Reading Path

## Step 1 - src/app/api/billing/accounts/route.ts
**Why read this:** It is a clean example of the request boundary for a protected REST endpoint.
**What to look for:** The sequence from `withPermission()` to Zod parsing to `billingService.listAccounts()`.
**What to trace:** Called by `src/hooks/useBillingAccounts.ts`; calls `src/lib/middleware/withPermission.ts`, `src/lib/validation/billingSchemas.ts`, and `src/services/billingService.ts`.
**What a junior would likely miss:** Query strings need validation too, not just JSON bodies.

## Step 2 - src/lib/middleware/withPermission.ts
**Why read this:** It shows how authorization is centralized instead of scattered across pages.
**What to look for:** The handoff from `withAuth()` to `assertPermission()`.
**What to trace:** Called by multiple route files under `src/app/api/**`; calls `src/lib/middleware/withAuth.ts` and `src/lib/permissions/policy.ts`.
**What a junior would likely miss:** UI visibility rules are not a substitute for API authorization.

## Step 3 - src/lib/auth/session.ts
**Why read this:** It explains how an incoming request becomes an `AuthenticatedActor`.
**What to look for:** Cookie lookup and the repository round-trip in `resolveActorFromRequest()`.
**What to trace:** Called by `src/lib/middleware/withAuth.ts`; calls `src/repositories/authRepository.ts`.
**What a junior would likely miss:** Session lookup needs to re-read roles so permission changes apply immediately.

## Step 4 - src/lib/permissions/policy.ts
**Why read this:** It is the source of truth for RBAC.
**What to look for:** The `permissions` map and `assertPermission()` function.
**What to trace:** Called by `src/lib/middleware/withPermission.ts`, `src/services/billingService.ts`, and `src/services/onboardingService.ts`.
**What a junior would likely miss:** Service-layer permission checks still matter even after route-level guards exist.

## Step 5 - src/services/billingService.ts
**Why read this:** It shows where billing rules live outside the route layer.
**What to look for:** `changeSubscriptionStatus()` and how it combines permission checks, transition rules, audit logging, and job enqueueing.
**What to trace:** Called by billing route files; calls `src/lib/state/subscriptionTransitions.ts`, `src/repositories/billingRepository.ts`, `src/repositories/auditLogRepository.ts`, and `src/repositories/jobRepository.ts`.
**What a junior would likely miss:** A status update can trigger side effects and audit requirements, not just a row change.

## Step 6 - src/lib/state/subscriptionTransitions.ts
**Why read this:** It isolates the billing lifecycle state machine.
**What to look for:** `allowedTransitions` and `assertSubscriptionTransition()`.
**What to trace:** Called by `src/services/billingService.ts`; tested by `tests/subscription-transition.test.ts`.
**What a junior would likely miss:** Invalid lifecycle moves should fail before any repository write starts.

## Step 7 - src/repositories/billingRepository.ts
**Why read this:** It shows the repository pattern with billing-specific Prisma queries.
**What to look for:** Query shape decisions in `listAccounts()` and status persistence in `updateSubscriptionStatus()`.
**What to trace:** Called by `src/services/billingService.ts`; calls `src/lib/db.ts`.
**What a junior would likely miss:** Query includes and ordering are part of API behavior, not just performance tuning.

## Step 8 - src/services/onboardingService.ts
**Why read this:** It contains the most workflow-heavy business logic in the project.
**What to look for:** Employee ownership checks in `completeTask()` and profile creation in `createEmployeeProfile()`.
**What to trace:** Called by onboarding route files; calls `src/lib/state/onboardingTransitions.ts`, `src/repositories/onboardingRepository.ts`, `src/repositories/jobRepository.ts`, and `src/repositories/auditLogRepository.ts`.
**What a junior would likely miss:** Self-service workflows still require server-side ownership checks after auth passes. (What a senior would also notice: the ownership check at line 77 covers *which profile*, but nothing checks *which role owns the task* — `ownerRole` is never read. And line 32 gives every new hire the same password.)

## Step 9 - src/repositories/onboardingRepository.ts
**Why read this:** It demonstrates data isolation and workflow-oriented persistence.
**What to look for:** `buildEmployeeProfileAccessWhere()` and how it scopes employee reads.
**What to trace:** Called by `src/services/onboardingService.ts`; calls `src/lib/db.ts`.
**What a junior would likely miss:** Read scoping is a security feature, not just a convenience filter.

## Step 10 - src/lib/state/onboardingTransitions.ts
**Why read this:** It keeps workflow progression separate from CRUD code.
**What to look for:** `assertTaskTransition()` and `deriveNextOnboardingStage()`.
**What to trace:** Called by `src/services/onboardingService.ts`.
**What a junior would likely miss:** Task status and employee stage are related but not identical lifecycle concepts. (Because they are separate, they can disagree: a profile can end with every task `COMPLETED` while its stage is still `ORIENTATION`, since stage is only re-derived one step at a time inside `completeTask()`.)

## Step 11 - src/services/jobService.ts
**Why read this:** It shows a small but realistic async-work boundary.
**What to look for:** `runPending()` and the split between caller authorization, job claiming, and success/failure marking.
**What to trace:** Called by `src/app/api/internal/jobs/run-pending/route.ts`; calls `src/repositories/jobRepository.ts` and `src/repositories/auditLogRepository.ts`.
**What a junior would likely miss:** Retriable work needs persisted state, not just `setTimeout` or in-request execution. (And persisted state alone does not make work retriable or exactly-once: this runner never retries `FAILED` jobs and does not claim jobs atomically — `src/repositories/jobRepository.ts:25-48`. See `docs/learning/flow-traces.md` Flow 7.)

## Step 12 - prisma/schema.prisma
**Why read this:** It is the ground truth for the application's data model.
**What to look for:** Enum lifecycle states and the relationships connecting billing, onboarding, auth, jobs, and audit logs.
**What to trace:** Used by `src/lib/db.ts`, all repository files, and `prisma/seed.ts`.
**What a junior would likely miss:** Good application boundaries start with good schema boundaries.

---

## Scope note (honesty cap)

These docs were expanded in October 2026 under a request for roughly 5–7× more material. The codebase is small — about 2,900 lines of TypeScript, TSX and Prisma, of which the service and repository logic is under 800 lines — and much of the schema (`UsageRecord`, `Discount`, most status enums) has no code behind it to trace. Every addition here is tied to a line that was read, a check that was run, or a finding with file:line evidence. Going further would have meant restating the same lines or adding generic billing/HR material not grounded in this code, so the expansion stops at roughly 3× the original word count. That is a deliberate cap, not an omission.

## Exercise ladder (Goal + Check)

Each rung builds on the steps above. "Run" means the check was executed with `node --test` against pure logic copied from the source into a scratch file during the review, with the recorded result; "Read" means it is answered by reading the cited lines. Nothing here needs `npm install` or a database.

### Rung 1 — The request boundary (Steps 1–2) — Read
**Goal:** know exactly where a 401 or 403 is produced and how it reaches the client.
**Check:** in `src/app/api/billing/accounts/route.ts`, identify the line that can throw (19), the `try` that contains it (18), and the mapper that sets the status (`src/lib/http/route-helpers.ts:51`). Then name the one route that does *not* use `withPermission()` and explain what it does instead (`src/app/api/internal/jobs/run-pending/route.ts:18-22`).

### Rung 2 — Sessions (Step 3) — Read
**Goal:** know a session's full life.
**Check:** list where a session is created (`authRepository.ts:28-43`), where expiry is enforced (`:49-51`), and where it is destroyed. (There is no such place — logout clears only the cookie, `src/app/api/auth/session/route.ts:41-48`.)

### Rung 3 — The permission grid (Step 4) — Run
**Goal:** answer "can role X do Y?" from the policy alone.
**Check:** fill the 6×8 grid from `src/lib/permissions/policy.ts:13-29`, then verify four cells: `EMPLOYEE`/`billingRead`, `BILLING_ANALYST`/`jobsRead`, `IT_SUPPORT`/`onboardingWrite`, `HR_MANAGER`/`jobsRun`.
**Result during review:** all four are `false`; `PLATFORM_ADMIN` holds all 8 permissions (K10, pass). Bonus: find the permission that no code ever asserts (`authLogin`).

### Rung 4 — The subscription state machine (Steps 5–6) — Run
**Goal:** know every legal subscription move.
**Check:** enumerate all 25 `(from, to)` pairs through the copied `assertSubscriptionTransition()`. How many pass, and does re-sending the current status succeed?
**Result during review:** 9 pass; no self-loops, so re-sending the current status is a 409; `CANCELED` is terminal (K1, pass).

### Rung 5 — What a status change also does (Steps 5, 7) — Read
**Goal:** see the side effects of `PATCH .../status`.
**Check:** starting at `src/services/billingService.ts:34`, list every write in order and say which ones would survive a crash after the first. Then find the field that is reset on every call (`billingRepository.ts:60`) and the validated input that is dropped (`reason`).

### Rung 6 — Read scoping (Step 9) — Run
**Goal:** know who sees which onboarding profiles.
**Check:** call the copied `buildEmployeeProfileAccessWhere()` for each of the six roles.
**Result during review:** only `EMPLOYEE` gets a filter (`{ userId }`); the other roles get `undefined`, which Prisma treats as "no filter" (K9, pass).

### Rung 7 — Write ownership (Step 8) — Run (modelled)
**Goal:** find the gap between "own profile" and "own task".
**Check:** in a model of `completeTask()` (`onboardingService.ts:64-101`) with the three default tasks (`onboardingRepository.ts:69-93`), try: an employee completing someone else's task; an employee completing their own HR-owned task; IT completing someone else's employee-owned task.
**Result during review:** rejected (K8); allowed (K6); allowed (K7). All three assertions pass, i.e. the gaps are real.

### Rung 8 — Task transitions (Step 10) — Run
**Goal:** know every legal task move.
**Check:** enumerate all 16 pairs through the copied `assertTaskTransition()`.
**Result during review:** 6 pass; `COMPLETED` is terminal; no task can be reopened (K2, pass — after fixing a list-ordering mistake in the scratch test itself).

### Rung 9 — Stage derivation, exhaustively (Step 10) — Run (modelled)
**Goal:** prove or disprove "a profile with every task done is `ENABLED`".
**Check:** run all six orders of completing the three default tasks through the `completeTask()` model.
**Result during review:** disproved. Only the two orders that complete "Prepare laptop" last reach `ENABLED`; the other four end in `ORIENTATION` with every task `COMPLETED` (K15, pass). `BLOCKED` is never produced (K3).

### Rung 10 — Job runner auth (Step 11) — Run
**Goal:** know when the secret path is used.
**Check:** evaluate the copied branch at `jobService.ts:23-27` for: no actor + correct secret; no actor + empty secret; no actor + any secret with `JOB_RUN_SECRET` unset; an `HR_MANAGER` actor + correct secret.
**Result during review:** pass; fail; fail; fail (K11). The last one surprises people: a logged-in non-admin cannot fall back to the secret.

### Rung 11 — Job runner concurrency (Step 11) — Run (modelled)
**Goal:** see why `markRunning()` is not a claim.
**Check:** start two runners at once over one `PENDING` job in a model that follows `jobService.ts:29-52` and `jobRepository.ts:25-48`.
**Result during review:** the job is executed twice and `attempts` is 2 (K12, pass). A `FAILED` job is never selected (K13, pass).

### Rung 12 — Schema vs code (Step 12) — Read
**Goal:** separate what is modelled from what is implemented.
**Check:** for every model in `prisma/schema.prisma`, find one writer and one reader in `src/`. Which models have neither? (`UsageRecord`, `Discount`.) Which have a writer but no reader? (`AuditLog`.) Compare with the table in `docs/architecture/domain-model.md`.

### Rung 13 — Capstone — Read
**Goal:** prioritise fixes like a reviewer.
**Check:** rank auth findings P1–P3, the stranded-stage bug, and the job double-execution by (harm, likelihood, size of fix). Compare with "What I would change first" in `docs/learning/build-journal.md` Stage 7 and defend any difference.
