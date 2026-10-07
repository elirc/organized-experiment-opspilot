# Load-Bearing Files

## src/lib/permissions/policy.ts
- What it does: Defines the RBAC matrix and exposes `assertPermission()`.
- What calls it: `src/lib/middleware/withPermission.ts`, `src/services/billingService.ts`, `src/services/onboardingService.ts`.
- What it calls: `src/lib/errors.ts`.
- What would break or become insecure if this file were wrong: Unauthorized roles could read financial or HR data or execute admin-only job controls.
- What a junior engineer would likely miswrite here: Inline one-off role checks instead of keeping permissions as named capabilities.

## src/lib/auth/session.ts
- What it does: Resolves the current session cookie into an `AuthenticatedActor`.
- What calls it: `src/lib/middleware/withAuth.ts`.
- What it calls: `src/lib/auth/cookies.ts`, `src/repositories/authRepository.ts`.
- What would break or become insecure if this file were wrong: Requests could impersonate users, continue using expired sessions, or ignore role changes.
- What a junior engineer would likely miswrite here: Trusting raw cookie content instead of looking up a server-stored session.

## src/services/billingService.ts
- What it does: Owns billing reads, invoice creation, and subscription transitions.
- What calls it: `src/app/api/billing/accounts/route.ts`, `src/app/api/billing/invoices/route.ts`, `src/app/api/billing/subscriptions/[subscriptionId]/status/route.ts`.
- What it calls: `src/lib/permissions/policy.ts`, `src/lib/state/subscriptionTransitions.ts`, `src/repositories/billingRepository.ts`, `src/repositories/auditLogRepository.ts`, `src/repositories/jobRepository.ts`.
- What would break or become insecure if this file were wrong: Financial state changes could skip audit logs, accept invalid transitions, or expose data to the wrong roles.
- What a junior engineer would likely miswrite here: Treating a status change as a direct repository update with no domain rules or side effects.

## src/services/onboardingService.ts
- What it does: Owns onboarding profile creation, task transitions, stage advancement, and self-service ownership checks.
- What calls it: `src/app/api/onboarding/employees/route.ts`, `src/app/api/onboarding/tasks/[taskId]/complete/route.ts`.
- What it calls: `src/lib/permissions/policy.ts`, `src/lib/state/onboardingTransitions.ts`, `src/repositories/onboardingRepository.ts`, `src/repositories/jobRepository.ts`, `src/repositories/auditLogRepository.ts`.
- What would break or become insecure if this file were wrong: Employees could mutate other employees' tasks or the workflow could advance into impossible states.
- What a junior engineer would likely miswrite here: Checking only role and forgetting record ownership.

## src/repositories/onboardingRepository.ts
- What it does: Issues employee-profile, task, and equipment queries through Prisma.
- What calls it: `src/services/onboardingService.ts`.
- What it calls: `src/lib/db.ts`.
- What would break or become insecure if this file were wrong: Self-service reads could leak another employee's onboarding record.
- What a junior engineer would likely miswrite here: Omitting the `userId` filter for employee-scoped reads.

## src/lib/state/subscriptionTransitions.ts
- What it does: Encodes the allowed subscription lifecycle graph.
- What calls it: `src/services/billingService.ts`, `tests/subscription-transition.test.ts`.
- What it calls: `src/lib/errors.ts`.
- What would break or become insecure if this file were wrong: Canceled or financially final states could be reactivated incorrectly.
- What a junior engineer would likely miswrite here: Modeling states as strings with no transition map.

## src/repositories/jobRepository.ts
- What it does: Persists pending/running/succeeded/failed job state.
- What calls it: `src/services/billingService.ts`, `src/services/onboardingService.ts`, `src/services/jobService.ts`.
- What it calls: `src/lib/db.ts`.
- What would break or become insecure if this file were wrong: Operators would lose visibility into async work, retries, and failure handling. (Precision: there are no retries to lose — see the correction section below.)
- What a junior engineer would likely miswrite here: Triggering async work directly and never persisting execution state.

## prisma/schema.prisma
- What it does: Defines the relational model, lifecycle enums, and cross-domain relationships.
- What calls it: `src/lib/db.ts`, repository files, `prisma/seed.ts`.
- What it calls: Nothing in application code; it is the input to Prisma code generation.
- What would break or become insecure if this file were wrong: Application rules would drift from data constraints, especially around role and status enum values.
- What a junior engineer would likely miswrite here: Leaving lifecycle states unmodeled as enums and relying on unvalidated text columns.

---

## Files the list above leaves out, but that carry real weight

### src/app/api/internal/jobs/run-pending/route.ts
- What it does: 27 lines; the only route that does not use `withPermission()`. It resolves an optional actor (`:18-19`), validates `limit` (`:20`), reads the `x-internal-job-secret` header (`:21`) and delegates to `jobService.runPending()`.
- Why it is load-bearing: it is the one place where an unauthenticated caller can trigger work (with the secret). The `.catch(() => null)` on line 19 is deliberate — it lets a cron caller that happens to carry a stale cookie still use the secret path.
- What a junior engineer would likely miswrite here: falling back to "no auth" when `JOB_RUN_SECRET` is unset. This code does not: with the variable unset, `secret !== undefined` is true for every header value (scratch check K11).

### src/services/jobService.ts
- What it does: authorizes the caller (`:23-27`), lists pending jobs (`:29`), and for each one marks it running, writes an audit row, and marks the outcome (`:31-52`).
- What would break if wrong: this is where at-least-once vs exactly-once is decided — and today it is neither reliably: overlapping runs execute a job twice, and a crash mid-loop strands jobs in `RUNNING`.
- Verified: double execution reproduced in a scratch model (K12); failed jobs never re-selected (K13).

### src/lib/state/onboardingTransitions.ts
- What it does: task-status table (`:12-17`) and the stage derivation (`:25-44`).
- What would break if wrong: stage drives what an operator believes about a new hire's readiness. The derivation is one-step and only invoked from `completeTask()`, which is why a profile can be stranded (K5, K15).

### src/lib/http/route-helpers.ts
- What it does: `parseJson()` (`:14-20`) turns malformed JSON into a 400; `fail()` (`:26-64`) is the single error-to-HTTP mapper.
- What would break if wrong: every client-visible status code goes through it. It currently has no branch for Prisma errors, so constraint violations become 500s.

### src/app/api/auth/session/route.ts
- What it does: login (`POST`, `:17-39`) and logout (`DELETE`, `:41-48`).
- What would become insecure if wrong: it already is, slightly — logout leaves the server-side session valid (auth Finding P1).

### src/lib/demo/mockData.ts and the three workspace components
- Why they matter for a reader: every page silently falls back to this data on any API failure (`BillingWorkspace.tsx:27-28`, `OnboardingWorkspace.tsx:17`, `JobsPanel.tsx:17`). If you are debugging with the UI, you may be looking at mock data.

## Corrections to the entries above

- `src/lib/permissions/policy.ts` — "What calls it" also includes `src/services/jobService.ts` (lines 18 and 24).
- `src/services/onboardingService.ts` — the risk "Employees could mutate other employees' tasks" is guarded. The unguarded risks are different: employees can complete tasks owned by other *roles* on their own profile; non-employee roles can complete any task; and the temporary password at line 32 is shared by every new hire.
- `src/services/billingService.ts` — in addition to the listed risks: the status update, audit write and job enqueue are three separate writes (`:49-68`), and the validated cancellation `reason` is not persisted.
- `src/repositories/jobRepository.ts` — "Persists pending/running/succeeded/failed job state" is accurate; "retries" (in the risk line) is not something this repository supports. `markRunning()` (`:38-48`) is the line that would need a `status: "PENDING"` condition to become a claim.

## Blast-radius exercise

**Goal:** rank files by how much damage a one-line mistake could do. **Check:** for each, write the single-line change that would cause the worst outcome, then compare.
- `src/lib/permissions/policy.ts:22` — add `"EMPLOYEE"` to `billingRead` → every employee reads every customer's billing data.
- `src/repositories/onboardingRepository.ts:15` — change `"EMPLOYEE"` to any other role name → employees list every profile.
- `src/services/onboardingService.ts:77` — drop the `actor.role === "EMPLOYEE" &&` clause → *every* non-owner, including HR, is blocked (fails closed, a usability bug rather than a leak).
- `src/services/jobService.ts:25` — change `||` to `&&` → `!secret && secret !== env` is true only when the header is missing, so a missing header is still rejected but *any* non-empty header, right or wrong, is accepted.
- `src/lib/state/subscriptionTransitions.ts:18` — add `"ACTIVE"` to `CANCELED` → cancelled subscriptions can be revived, the exact case `tests/subscription-transition.test.ts` guards.
