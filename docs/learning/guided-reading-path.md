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
**What a junior would likely miss:** Self-service workflows still require server-side ownership checks after auth passes.

## Step 9 - src/repositories/onboardingRepository.ts
**Why read this:** It demonstrates data isolation and workflow-oriented persistence.
**What to look for:** `buildEmployeeProfileAccessWhere()` and how it scopes employee reads.
**What to trace:** Called by `src/services/onboardingService.ts`; calls `src/lib/db.ts`.
**What a junior would likely miss:** Read scoping is a security feature, not just a convenience filter.

## Step 10 - src/lib/state/onboardingTransitions.ts
**Why read this:** It keeps workflow progression separate from CRUD code.
**What to look for:** `assertTaskTransition()` and `deriveNextOnboardingStage()`.
**What to trace:** Called by `src/services/onboardingService.ts`.
**What a junior would likely miss:** Task status and employee stage are related but not identical lifecycle concepts.

## Step 11 - src/services/jobService.ts
**Why read this:** It shows a small but realistic async-work boundary.
**What to look for:** `runPending()` and the split between caller authorization, job claiming, and success/failure marking.
**What to trace:** Called by `src/app/api/internal/jobs/run-pending/route.ts`; calls `src/repositories/jobRepository.ts` and `src/repositories/auditLogRepository.ts`.
**What a junior would likely miss:** Retriable work needs persisted state, not just `setTimeout` or in-request execution.

## Step 12 - prisma/schema.prisma
**Why read this:** It is the ground truth for the application's data model.
**What to look for:** Enum lifecycle states and the relationships connecting billing, onboarding, auth, jobs, and audit logs.
**What to trace:** Used by `src/lib/db.ts`, all repository files, and `prisma/seed.ts`.
**What a junior would likely miss:** Good application boundaries start with good schema boundaries.
