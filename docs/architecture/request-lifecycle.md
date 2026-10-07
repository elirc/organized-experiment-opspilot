# Request Lifecycle

Request: Login with email and password
1. `src/app/api/auth/session/route.ts` - accepts form or JSON input and parses it.
2. `src/lib/validation/authSchemas.ts` - `loginSchema.parse()` validates the payload shape.
3. `src/services/authService.ts` - `login()` verifies the password and requests a session.
4. `src/repositories/authRepository.ts` - `findUserForLogin()` reads the user and `createSession()` writes the session row.
5. `src/lib/auth/cookies.ts` - the route uses `SESSION_COOKIE_NAME` and `sessionCookieOptions` when setting the cookie.
6. Returns `201` with `{ data: { userId, email, fullName, role, sessionId } }`

Request: Load billing accounts for the admin workspace
1. `src/hooks/useBillingAccounts.ts` - fires `GET /api/billing/accounts`.
2. `src/app/api/billing/accounts/route.ts` - receives query params and starts the billing read flow.
3. `src/lib/middleware/withPermission.ts` - authenticates via `withAuth()` and checks `billingRead`.
4. `src/lib/auth/session.ts` - `resolveActorFromRequest()` resolves the actor from the session cookie.
5. `src/lib/validation/billingSchemas.ts` - `listAccountsQuerySchema.parse()` validates query-string filters.
6. `src/services/billingService.ts` - `listAccounts()` reasserts `billingRead` and delegates to the repository.
7. `src/repositories/billingRepository.ts` - `listAccounts()` issues the Prisma query with includes for plan, subscription, and invoice context.
8. Returns `200` with `{ data: AccountWithSummary[] }`

Request: Complete an onboarding task and advance the employee stage
1. `src/app/api/onboarding/tasks/[taskId]/complete/route.ts` - receives the task transition request.
2. `src/lib/middleware/withPermission.ts` - authenticates the session and checks `onboardingTaskComplete`.
3. `src/lib/validation/onboardingSchemas.ts` - `completeTaskSchema.parse()` validates the target task status.
4. `src/services/onboardingService.ts` - `completeTask()` checks task ownership, enforces the task transition, and computes stage advancement.
5. `src/lib/state/onboardingTransitions.ts` - `assertTaskTransition()` and `deriveNextOnboardingStage()` apply workflow rules.
6. `src/repositories/onboardingRepository.ts` - `findTaskById()`, `updateTaskStatus()`, and `updateEmployeeStage()` read and write the underlying records.
7. `src/repositories/jobRepository.ts` - `enqueue()` stores follow-on async equipment work when a laptop-prep task completes.
8. Returns `200` with `{ data: { task, nextStage } }`

Request: Run pending background jobs
1. `src/components/jobs/JobsPanel.tsx` - user action calls the mutation in `useRunJobs()`.
2. `src/hooks/useJobs.ts` - fires `POST /api/internal/jobs/run-pending`.
3. `src/app/api/internal/jobs/run-pending/route.ts` - parses the JSON body and resolves either an actor or the internal secret header.
4. `src/lib/validation/jobSchemas.ts` - `runPendingJobsSchema.parse()` validates the `limit` value.
5. `src/services/jobService.ts` - `runPending()` authorizes the caller, ~~claims~~ loads pending jobs, writes audit entries, and marks outcomes. (Correction: nothing is *claimed*. `listPending()` is a plain read and `markRunning()` updates by id with no `status = "PENDING"` condition, so two concurrent runs process the same jobs — see Trace D.)
6. `src/repositories/jobRepository.ts` - `listPending()`, `markRunning()`, `markSucceeded()`, and `markFailed()` persist job state.
7. Returns `200` with `{ data: { processed } }`

Request: Employee tries to read billing accounts without permission
1. `src/hooks/useBillingAccounts.ts` - fires `GET /api/billing/accounts`.
2. `src/app/api/billing/accounts/route.ts` - receives the request and calls `withPermission(request, "billingRead")`.
3. `src/lib/middleware/withPermission.ts` - authenticates via `withAuth()` and then calls `assertPermission()`.
4. `src/lib/permissions/policy.ts` - `assertPermission()` throws because `EMPLOYEE` is not allowed to perform `billingRead`.
5. `src/lib/http/route-helpers.ts` - `fail()` translates the `AuthorizationError` into a JSON response.
6. Returns `403` with `{ error: { code: "FORBIDDEN", message } }`
7. (Added) `src/components/billing/BillingWorkspace.tsx:27-28` - the browser never shows this error. `fetchAccounts()` throws on any non-OK response (`src/hooks/useBillingAccounts.ts:16-18`), React Query leaves `data` undefined, and the component falls back to `mockAccounts`. An employee who opens `/billing` sees the demo accounts with no error message. The API boundary is correct; the UI hides it.

---

## Line-level traces (verified against the source)

The summaries above are the map. These traces pin each step to line numbers and note where the summary simplifies.

### Trace A — `POST /api/auth/session` (login) and `DELETE` (logout)

| # | Location | What happens |
|---|---|---|
| A1 | `src/app/api/auth/session/route.ts:19-23` | Content type decides the parser: JSON via `parseJson()` (invalid JSON → `ValidationBoundaryError` 400, `route-helpers.ts:14-20`) or `formData()`. |
| A2 | `session/route.ts:25` | `loginSchema.parse()` — 400 `INVALID_INPUT` with flattened issues on failure (`route-helpers.ts:27-38`). |
| A3 | `src/services/authService.ts:17-27` | User lookup + `bcrypt.compare`; both failure modes → 401 with one message. |
| A4 | `src/repositories/authRepository.ts:28-43` | Session row with random token, 14-day expiry. |
| A5 | `session/route.ts:28-33` | 201 JSON with the actor; cookie set with the row's `expiresAt`. |
| A6 | `session/route.ts:41-48` | `DELETE` clears the cookie only. The `Session` row survives (auth Finding P1). It does not check whether the caller is logged in. |

### Trace B — `PATCH /api/billing/subscriptions/[subscriptionId]/status`

| # | Location | What happens |
|---|---|---|
| B1 | `.../status/route.ts:24` | `withPermission(request, "billingWrite")` inside the `try`. |
| B2 | `.../status/route.ts:26` | `changeSubscriptionStatusSchema` (`src/lib/validation/billingSchemas.ts:18-34`): `nextStatus` from the enum; optional `cancelAtPeriodEnd`; optional `reason` 10–240 chars, **required** when `nextStatus` is `CANCELED` (lines 24-33). |
| B3 | `src/services/billingService.ts:39` | Permission asserted again (defence in depth). |
| B4 | `billingService.ts:41-45` | `findSubscriptionById()` → 404 if missing. No row lock. |
| B5 | `billingService.ts:47` | `assertSubscriptionTransition(current, next)` → 409 `CONFLICT` on an illegal edge, including a same-state request such as `ACTIVE → ACTIVE` (scratch check K1). |
| B6 | `billingService.ts:49-53` → `src/repositories/billingRepository.ts:56-69` | Unconditional `update` by id: `cancelAtPeriodEnd` becomes `input.cancelAtPeriodEnd ?? false` (line 60) — so any status change that omits the flag *clears* a previously scheduled cancel-at-period-end; `canceledAt` is set for `CANCELED` and nulled otherwise (line 63). |
| B7 | `billingService.ts:55-61` | Audit row. The validated cancellation `reason` is **not** stored — the summary only records from/to status, and `reason` is never passed to the repository. The schema comment at `billingSchemas.ts:26-27` says the reason is required because cancel actions "become support and finance audit artifacts later". |
| B8 | `billingService.ts:63-68` | On `→ ACTIVE` (including `PAST_DUE → ACTIVE`), enqueue `GENERATE_USAGE_REPORT`. |
| B9 | — | Steps B6–B8 are three separate writes with no transaction. A crash after B6 leaves a status change with no audit row and no job. The SENIOR NOTE at `billingService.ts:70-72` acknowledges this for the job; it applies equally to the audit row. |

Race: B4 reads and B6 writes without a version check. Two managers moving the same `ACTIVE` subscription to `PAST_DUE` and `CANCELED` at once both pass B5 against `ACTIVE`; the last write wins and the audit log records two transitions "from ACTIVE".

### Trace C — `PATCH /api/onboarding/tasks/[taskId]/complete`

| # | Location | What happens |
|---|---|---|
| C1 | `.../complete/route.ts:24-27` | `onboardingTaskComplete` (PLATFORM_ADMIN, HR_MANAGER, IT_SUPPORT, EMPLOYEE); body `{ nextStatus }` from the task-status enum (`onboardingSchemas.ts:31-33`). |
| C2 | `src/services/onboardingService.ts:69-75` | Permission again; `findTaskById()` includes the profile and *all* its tasks (`onboardingRepository.ts:39-51`). 404 if missing. |
| C3 | `onboardingService.ts:77-79` | Ownership check — `EMPLOYEE` only. No `ownerRole` check for anyone (auth Finding P2). |
| C4 | `onboardingService.ts:81` | `assertTaskTransition()` — `COMPLETED` is terminal (scratch check K2). |
| C5 | `onboardingService.ts:83-86` → `onboardingRepository.ts:110-126` | Update; `completedAt` set for `COMPLETED`, nulled otherwise. The returned row re-includes the profile's tasks, so the next step sees the post-update state. |
| C6 | `onboardingService.ts:88-92` | Counts tasks whose `requiredForStage` equals the **current** stage and are not complete. |
| C7 | `onboardingService.ts:94-101` | `deriveNextOnboardingStage()`; writes the new stage if it changed. Advances at most one stage per call, and only when this call happens to finish the current stage's tasks. |
| C8 | `onboardingService.ts:103-109` | Audit row. |
| C9 | `onboardingService.ts:111-116` | Enqueues `PROVISION_EQUIPMENT` when the task **title** is exactly `"Prepare laptop"` and the new status is `COMPLETED`. Matching on display text means renaming the task silently disables provisioning. |

Stuck-stage consequence of C6–C7: if "Prepare laptop" (`requiredForStage: ORIENTATION`) is completed while the profile is still `PREBOARDING`, it is not counted then; when the last PREBOARDING task later moves the profile to `ORIENTATION`, no further call ever re-evaluates, and every task is now `COMPLETED` (terminal). The profile stays in `ORIENTATION` permanently. In a scratch model, four of the six possible completion orders end this way (checks K5, K15).

### Trace D — `POST /api/internal/jobs/run-pending`

| # | Location | What happens |
|---|---|---|
| D1 | `.../run-pending/route.ts:18-19` | If the request has *any* cookie, try `withAuth()`; any failure becomes `actor = null`. |
| D2 | `.../run-pending/route.ts:20` | `runPendingJobsSchema` — `limit` 1..50, default 10 (`src/lib/validation/jobSchemas.ts:12-16`). The body must be valid JSON even when empty is intended: `parseJson()` throws 400 on an empty body. |
| D3 | `src/services/jobService.ts:23-27` | Actor → needs `jobsRun`; no actor → header must equal `JOB_RUN_SECRET`. |
| D4 | `jobService.ts:29` → `jobRepository.ts:25-36` | `PENDING` and `availableAt <= now`, oldest first, `take: limit`. Plain read. |
| D5 | `jobService.ts:32` → `jobRepository.ts:38-48` | `RUNNING`, `attempts + 1`, by id only — not a claim. |
| D6 | `jobService.ts:35-43` | Parses `payloadJson` and writes one audit row. **This audit row is the job's entire "side effect"**: no email is sent, no equipment is provisioned, no report is generated. |
| D7 | `jobService.ts:47` / `:48-51` | `SUCCEEDED` (+`finishedAt`) or `FAILED` (+`lastError`, no `finishedAt`). |

Consequences: two overlapping runs (the "Run Pending Jobs" button at `src/components/jobs/JobsPanel.tsx:33` is not disabled while pending) execute the same jobs twice (scratch check K12). A `FAILED` job is never picked up again (K13), and `availableAt` is always "now" at enqueue (`jobRepository.ts:20`) and never moved, so there is no back-off. A process crash between D5 and D7 leaves the job `RUNNING` forever — nothing resets stale `RUNNING` rows.

### Trace E — `POST /api/onboarding/employees`

| # | Location | What happens |
|---|---|---|
| E1 | `.../employees/route.ts:28-29` | `onboardingWrite`; `createEmployeeProfileSchema` (`onboardingSchemas.ts:14-29`): start date ≥ tomorrow 00:00 server time; 1–5 equipment items. |
| E2 | `onboardingService.ts:32` | Same hard-coded temporary password for every hire (auth Finding P3). |
| E3 | `onboardingService.ts:33-37` | `User` created with role `EMPLOYEE`. Duplicate email → Prisma `P2002`, which `fail()` does not map → **500**, not 409. |
| E4 | `onboardingService.ts:39-46` → `onboardingRepository.ts:53-108` | Profile with three fixed tasks and one `REQUESTED` equipment request per item. |
| E5 | `onboardingService.ts:48-59` | `SEND_WELCOME_EMAIL` job, then audit row. |
| E6 | — | E3–E5 are four independent writes. If E4 fails, a `User` with no profile remains, and re-submitting the same email now fails at E3 (500) — the request is not safely retryable. |

## Findings from the line-level review

**R1 — Unmapped Prisma errors become generic 500s.** `fail()` (`src/lib/http/route-helpers.ts:26-64`) maps `ZodError` and `AppError` only. Duplicate email (E3), an invoice for a nonexistent `accountId` (FK violation), or a subscription deleted between B4 and B6 all return `INTERNAL_SERVER_ERROR`. Clients cannot distinguish "conflict" from "server bug".

**R2 — Multi-write operations are not atomic.** No service uses `prisma.$transaction` (there is no occurrence in `src/`). Traces B9 and E6 show the concrete partial-failure states.

**R3 — Validated input is dropped.** The cancellation `reason` (B7) is required by the schema and then discarded.
