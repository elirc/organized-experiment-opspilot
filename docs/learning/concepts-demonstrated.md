# Concepts Demonstrated

## Service layer
Where to look: `src/services/billingService.ts` - `changeSubscriptionStatus()` owns billing rules instead of letting the route or repository decide them.
Also see: `src/services/onboardingService.ts` for workflow-heavy service logic.
Risk if wrong: Routes become fat, repositories become policy-heavy, and business rules spread across the stack.

## Repository pattern
Where to look: `src/repositories/billingRepository.ts` - `listAccounts()` and `updateSubscriptionStatus()` isolate Prisma query details.
Also see: `src/repositories/onboardingRepository.ts` for scoped read patterns.
Risk if wrong: Database access leaks into route files and becomes hard to review or refactor safely.

## Zod validation boundary
Where to look: `src/lib/validation/billingSchemas.ts` - `changeSubscriptionStatusSchema` rejects malformed or incomplete status mutations before service code runs.
Also see: `src/lib/validation/onboardingSchemas.ts` for future-date and shape validation.
Risk if wrong: Invalid data reaches service code and creates inconsistent downstream effects.

## Auth/session flow
Where to look: `src/services/authService.ts` - `login()` verifies credentials and creates the session record.
Also see: `src/lib/auth/session.ts` for request-time actor resolution.
Risk if wrong: Sessions can be forged, expired sessions may keep working, or role changes may not propagate.

## Role-based access control
Where to look: `src/lib/permissions/policy.ts` - `permissions` and `assertPermission()` define and enforce named capabilities.
Also see: `src/lib/middleware/withPermission.ts` for route-layer reuse.
Risk if wrong: Sensitive billing, HR, or jobs endpoints become readable or writable by the wrong role.

## Status or state transitions
Where to look: `src/lib/state/subscriptionTransitions.ts` - `assertSubscriptionTransition()` constrains billing lifecycle moves.
Also see: `src/lib/state/onboardingTransitions.ts` for task and stage progression.
Risk if wrong: Financially final states or workflow milestones can be mutated into impossible combinations.

## Audit logging
Where to look: `src/repositories/auditLogRepository.ts` - `create()` persists sensitive operation history.
Also see: `src/services/billingService.ts` and `src/services/onboardingService.ts` for where audit events are emitted.
Risk if wrong: Operators lose traceability for who changed money or HR-related records.

## Background job design
Where to look: `src/services/jobService.ts` - `runPending()` processes persisted jobs instead of running side effects inline in user requests.
Also see: `src/repositories/jobRepository.ts` for status persistence and retries.
Risk if wrong: Async work becomes invisible, non-retriable, and tightly coupled to request latency.

## Ownership-based data isolation
Where to look: `src/repositories/onboardingRepository.ts` - `buildEmployeeProfileAccessWhere()` scopes employee self-service reads by `userId`.
Also see: `src/services/onboardingService.ts` for the task mutation ownership check in `completeTask()`.
Risk if wrong: One employee can read or mutate another employee's onboarding data.

## Multi-tenancy deferred by design
Where to look: `docs/architecture/auth-and-permissions.md` - section `What would change to add multi-tenancy later`.
Also see: `src/types/auth.ts` and repository files for where `tenantId` would slot into actor and query shapes.
Risk if wrong: A future tenant rollout becomes a rewrite instead of an incremental hardening step.
