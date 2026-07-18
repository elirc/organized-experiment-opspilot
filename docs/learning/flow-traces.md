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
7. `src/repositories/jobRepository.ts` — `markRunning()` claims each job.
8. `src/repositories/auditLogRepository.ts` — `create()` records execution.
9. `src/repositories/jobRepository.ts` — `markSucceeded()` or `markFailed()` persists the outcome.
10. Returns `{ data: { processed } }`.
