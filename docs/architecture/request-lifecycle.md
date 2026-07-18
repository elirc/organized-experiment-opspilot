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
5. `src/services/jobService.ts` - `runPending()` authorizes the caller, claims pending jobs, writes audit entries, and marks outcomes.
6. `src/repositories/jobRepository.ts` - `listPending()`, `markRunning()`, `markSucceeded()`, and `markFailed()` persist job state.
7. Returns `200` with `{ data: { processed } }`

Request: Employee tries to read billing accounts without permission
1. `src/hooks/useBillingAccounts.ts` - fires `GET /api/billing/accounts`.
2. `src/app/api/billing/accounts/route.ts` - receives the request and calls `withPermission(request, "billingRead")`.
3. `src/lib/middleware/withPermission.ts` - authenticates via `withAuth()` and then calls `assertPermission()`.
4. `src/lib/permissions/policy.ts` - `assertPermission()` throws because `EMPLOYEE` is not allowed to perform `billingRead`.
5. `src/lib/http/route-helpers.ts` - `fail()` translates the `AuthorizationError` into a JSON response.
6. Returns `403` with `{ error: { code: "FORBIDDEN", message } }`
