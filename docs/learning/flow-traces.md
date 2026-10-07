# Flow Traces

## Flow: Billing accounts list
1. `src/components/billing/BillingWorkspace.tsx` — render calls `useBillingAccounts()`.
2. `src/hooks/useBillingAccounts.ts` — `fetchAccounts()` fires `GET /api/billing/accounts`.
3. `src/app/api/billing/accounts/route.ts` — `GET()` handles the request.
4. `src/lib/middleware/withPermission.ts` — `withPermission()` authenticates and checks `billingRead`.
5. `src/lib/middleware/withAuth.ts` — `withAuth()` resolves the current actor.
6. `src/lib/auth/session.ts` — `resolveActorFromRequest()` loads the actor from the session cookie.
7. `src/repositories/authRepository.ts` — `findActorBySessionToken()` reads the session and user.
8. `src/lib/validation/billingSchemas.ts` — `listAccountsQuerySchema.parse()` validates filters.
9. `src/services/billingService.ts` — `listAccounts()` reasserts permission and delegates.
10. `src/repositories/billingRepository.ts` — `listAccounts()` issues the Prisma query.
11. Returns `{ data: Account[] }`.

## Flow: Subscription cancellation rejection
1. `src/app/api/billing/subscriptions/[subscriptionId]/status/route.ts` — `PATCH()` receives the mutation.
2. `src/lib/middleware/withPermission.ts` — `withPermission()` checks `billingWrite`.
3. `src/lib/validation/billingSchemas.ts` — `changeSubscriptionStatusSchema.parse()` validates `nextStatus` and `reason`.
4. `src/services/billingService.ts` — `changeSubscriptionStatus()` loads the existing subscription.
5. `src/repositories/billingRepository.ts` — `findSubscriptionById()` fetches the current record.
6. `src/lib/state/subscriptionTransitions.ts` — `assertSubscriptionTransition()` rejects an impossible move.
7. `src/lib/http/route-helpers.ts` — `fail()` converts the conflict into an HTTP response.
8. Returns `{ error: { code: "CONFLICT", message } }`.

## Flow: Create onboarding profile
1. `src/app/api/onboarding/employees/route.ts` — `POST()` receives the new-hire payload.
2. `src/lib/middleware/withPermission.ts` — `withPermission()` checks `onboardingWrite`.
3. `src/lib/validation/onboardingSchemas.ts` — `createEmployeeProfileSchema.parse()` validates the request.
4. `src/services/onboardingService.ts` — `createEmployeeProfile()` hashes the temporary password and coordinates record creation.
5. `src/repositories/onboardingRepository.ts` — `createUserForEmployee()` creates the employee user.
6. `src/repositories/onboardingRepository.ts` — `createEmployeeProfile()` creates the profile, tasks, and equipment requests.
7. `src/repositories/jobRepository.ts` — `enqueue()` stores the `SEND_WELCOME_EMAIL` job.
8. `src/repositories/auditLogRepository.ts` — `create()` writes the audit record.
9. Returns `{ data: EmployeeProfile }`.

## Flow: Employee self-service task completion
1. `src/app/api/onboarding/tasks/[taskId]/complete/route.ts` — `PATCH()` receives a task status change.
2. `src/lib/middleware/withPermission.ts` — `withPermission()` checks `onboardingTaskComplete`.
3. `src/lib/validation/onboardingSchemas.ts` — `completeTaskSchema.parse()` validates `nextStatus`.
4. `src/services/onboardingService.ts` — `completeTask()` loads the task and checks `task.employeeProfile.userId === actor.userId` for employee callers.
5. `src/repositories/onboardingRepository.ts` — `findTaskById()` returns the task plus profile context.
6. `src/lib/state/onboardingTransitions.ts` — `assertTaskTransition()` verifies the task move.
7. `src/repositories/onboardingRepository.ts` — `updateTaskStatus()` writes the task state.
8. `src/lib/state/onboardingTransitions.ts` — `deriveNextOnboardingStage()` determines whether the profile advances.
9. `src/repositories/onboardingRepository.ts` — `updateEmployeeStage()` persists stage advancement when needed.
10. `src/repositories/auditLogRepository.ts` — `create()` records the mutation.
11. Returns `{ data: { task, nextStage } }`.

## Flow: Job runner execution
1. `src/components/jobs/JobsPanel.tsx` — button click calls `runJobs.mutate(10)`.
2. `src/hooks/useJobs.ts` — `runJobs()` posts to `/api/internal/jobs/run-pending`.
3. `src/app/api/internal/jobs/run-pending/route.ts` — `POST()` parses the body and resolves auth or secret.
4. `src/lib/validation/jobSchemas.ts` — `runPendingJobsSchema.parse()` validates `limit`.
5. `src/services/jobService.ts` — `runPending()` authorizes, loads pending jobs, and iterates them.
6. `src/repositories/jobRepository.ts` — `listPending()` fetches jobs.
7. `src/repositories/jobRepository.ts` — `markRunning()` ~~claims~~ marks each job `RUNNING`. (Correction: it updates by id with no `status = "PENDING"` condition (`jobRepository.ts:38-48`), so it is not a claim; a second runner that read the same rows will process them again.)
8. `src/repositories/auditLogRepository.ts` — `create()` records execution.
9. `src/repositories/jobRepository.ts` — `markSucceeded()` or `markFailed()` persists the outcome.
10. Returns `{ data: { processed } }`.

---

## Line-numbered details and additional flows

The five flows above are the quick map. This section adds the line numbers (verified against the source), what each flow leaves out, and four more flows that matter when debugging.

### Flow 1 details — billing accounts list

- The hook: `src/hooks/useBillingAccounts.ts:14-22` (`fetch` with `cache: "no-store"`; throws on non-OK).
- The guard: `src/app/api/billing/accounts/route.ts:19` inside the `try` at `:18`.
- The filters: `:20-23` — `state` must be one of `ACTIVE | DELINQUENT | SUSPENDED | CANCELED` (`src/lib/validation/billingSchemas.ts:14`); `search` is trimmed and must be non-empty if present (`:15`). An empty `?search=` becomes `""`, which fails `min(1)` → 400.
- The query: `src/repositories/billingRepository.ts:15-39` — case-insensitive `contains` on name; includes plan, the newest subscription (`take: 1`) and the invoice with the latest due date (`take: 1`); ordered by name. `state: filters.state as never` (line 18) is a type escape hatch: it is safe only because the route validated `state` first.
- What the quick map omits: if any step fails, `BillingWorkspace.tsx:27` substitutes `mockAccounts`, so the screen looks normal.

### Flow 2 details — subscription cancellation rejection

- The reason rule: `billingSchemas.ts:24-33` rejects `CANCELED` without a 10–240 character `reason` → 400 `INVALID_INPUT`, *before* the service runs. So a "rejection" can come from two layers: zod (400) for a missing reason, or the state machine (409) for an illegal edge such as `CANCELED → CANCELED`.
- The conflict: `src/services/billingService.ts:47` → `src/lib/state/subscriptionTransitions.ts:25-31` → `ConflictError` (409, `CONFLICT`) → `fail()` at `route-helpers.ts:40-53`.
- What the quick map omits: on the *successful* cancel path, the validated `reason` is never persisted (`billingService.ts:49-61` does not pass it on).

### Flow 3 details — create onboarding profile

- Validation: `src/lib/validation/onboardingSchemas.ts:14-29`. The start-date rule (`:20-25`) compares against `startOfDay(addDays(new Date(), 1))` in the *server's* timezone.
- Writes, in order: `User` (`onboardingService.ts:33-37`), profile + 3 tasks + equipment (`:39-46`), job (`:48-51`), audit (`:53-59`). Four separate statements; none in a transaction.
- What the quick map omits: the temporary password is the same constant for every hire (`onboardingService.ts:32`), and a duplicate email surfaces as a 500 because `fail()` does not map Prisma's `P2002`.

### Flow 4 details — employee self-service task completion

- The ownership check at `onboardingService.ts:77-79` runs *after* the lookup at `:71`, which is correct (the record defines ownership) — but it is the only ownership rule. `task.ownerRole` is not checked.
- Stage evaluation at `:88-101` looks only at tasks tagged with the *current* stage. See Flow 8 below.

### Flow 5 details — job runner execution

- The button (`src/components/jobs/JobsPanel.tsx:31-37`) is never disabled, and `useRunJobs()` (`src/hooks/useJobs.ts:46-55`) does not guard against concurrent calls.
- `markFailed()` (`jobRepository.ts:60-68`) records `lastError` but not `finishedAt`, so failed jobs have no completion timestamp.

### Flow 6 (new): an employee approves their own access package

1. Employee calls `PATCH /api/onboarding/tasks/<access-task-id>/complete` with `{ "nextStatus": "COMPLETED" }`.
2. `withPermission(..., "onboardingTaskComplete")` passes — `EMPLOYEE` is in the list (`src/lib/permissions/policy.ts:26`).
3. `onboardingService.ts:77` — the task belongs to the employee's own profile, so the ownership check passes.
4. `:81` — `NOT_STARTED → COMPLETED` is allowed (`onboardingTransitions.ts:13`).
5. The task created with `ownerRole: "HR_MANAGER"` (`onboardingRepository.ts:79-84`) is now complete without HR involvement. If the employee also completes "Sign offer packet", `:88-101` moves the profile to `ORIENTATION`.
6. Audit row: `actorUserId` = the employee, summary "Moved task to COMPLETED." — the trail is honest, but nothing prevented it. Reproduced in scratch check K6.

### Flow 7 (new): the same pending job processed twice

1. An admin double-clicks "Run Pending Jobs" (or a cron call overlaps a click).
2. Both requests run `listPending(10)` (`jobRepository.ts:25-36`) and get the same `PENDING` rows.
3. Both loop: `markRunning()` (by id, unconditional), audit write, `markSucceeded()`.
4. Result: two `job.send_welcome_email.executed` audit rows for one job and `attempts = 2`. With real side effects (an actual email), the new hire would receive two welcome emails. Reproduced in scratch check K12.
5. Fix shape: claim with a conditional update — `updateMany({ where: { id, status: "PENDING" }, data: { status: "RUNNING" } })` and skip the job when the returned `count` is 0 — or select with `FOR UPDATE SKIP LOCKED` in a raw query.

### Flow 8 (new): a profile stranded in ORIENTATION

1. IT completes "Prepare laptop" early (`requiredForStage: ORIENTATION`, `onboardingRepository.ts:85-91`). Profile is `PREBOARDING`; the count at `onboardingService.ts:88-92` only looks at PREBOARDING tasks (2 remaining) → no change. A `PROVISION_EQUIPMENT` job is enqueued (`:111-116`).
2. Employee completes "Sign offer packet" → 1 PREBOARDING task remaining → no change.
3. HR completes "Approve access package" → 0 remaining → `deriveNextOnboardingStage("PREBOARDING", 0)` = `ORIENTATION` → stage written (`:99-101`).
4. Nothing re-evaluates `ORIENTATION`. All three tasks are `COMPLETED`, which has no outgoing transitions (`onboardingTransitions.ts:16`), so no future task call can trigger it either.
5. The profile shows `ORIENTATION` forever with every task done. Four of the six possible completion orders end this way (scratch checks K5, K15).
6. Fix shape: after writing a new stage, loop — recompute remaining tasks for the new stage and advance again until nothing changes.

### Flow 9 (new): logout, then reuse the old cookie

1. `DELETE /api/auth/session` (`src/app/api/auth/session/route.ts:41-48`) returns `{ data: { cleared: true } }` and an expired, empty cookie.
2. The `Session` row is untouched.
3. Any client still holding the old token value (another tab that captured it, a proxy log, a copied header) calls any API with it; `findActorBySessionToken()` (`authRepository.ts:45-79`) finds an unexpired row and returns the actor. Access continues until `expiresAt`, up to 14 days after login.

## Debugging scenarios grounded in these flows

**"The billing page shows two accounts but the database has one."** The page is showing `mockAccounts` (`src/lib/demo/mockData.ts:17-36`) because the API call failed. Check the network tab for 401 (not logged in) or 403 (role lacks `billingRead`). The UI never displays the error.

**"A new hire is stuck in ORIENTATION with every task done."** Flow 8. Confirm with the task `completedAt` timestamps: "Prepare laptop" will be earlier than the last PREBOARDING task. Recovery today requires a direct database update of `EmployeeProfile.stage`; there is no API for it.

**"A job shows RUNNING for hours."** The process died between `markRunning()` and `markSucceeded()/markFailed()` (`jobService.ts:32-51`). Nothing resets it, and `listPending()` only selects `PENDING`, so it will never run again. Reset it to `PENDING` by hand.

**"A job is FAILED and the cause is fixed, but it never reruns."** Expected: there is no retry (`jobRepository.ts:25-36` selects `PENDING` only). Set `status = PENDING` manually; `attempts` will keep counting.

**"Two audit rows for the same job."** Flow 7 — overlapping runner invocations.

**"Creating an employee returned 500 and now the same request keeps failing."** Flow 3: the first call created the `User` and then failed later; the retry fails on the unique email. Look for a `User` with role `EMPLOYEE` and no `EmployeeProfile`.

**"A cancelled subscription has no cancellation reason anywhere."** By construction — see Flow 2 details. The reason is validated and dropped.

**"Changing a subscription from ACTIVE to PAST_DUE turned off cancel-at-period-end."** `billingRepository.ts:60` writes `cancelAtPeriodEnd ?? false` on every status change; omit the field and it resets.
