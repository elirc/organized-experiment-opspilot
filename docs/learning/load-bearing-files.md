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
- What would break or become insecure if this file were wrong: Operators would lose visibility into async work, retries, and failure handling.
- What a junior engineer would likely miswrite here: Triggering async work directly and never persisting execution state.

## prisma/schema.prisma
- What it does: Defines the relational model, lifecycle enums, and cross-domain relationships.
- What calls it: `src/lib/db.ts`, repository files, `prisma/seed.ts`.
- What it calls: Nothing in application code; it is the input to Prisma code generation.
- What would break or become insecure if this file were wrong: Application rules would drift from data constraints, especially around role and status enum values.
- What a junior engineer would likely miswrite here: Leaving lifecycle states unmodeled as enums and relying on unvalidated text columns.
