# Testing Rationale

## `rejects an employee who tries to read billing accounts` in `tests/auth-permission.test.ts`
This test guards the authorization boundary in [src/services/billingService.ts](/C:/Users/Owner/Desktop/zz55/src/services/billingService.ts). If the `assertPermission()` call near the top of `listAccounts()` were removed or weakened, an employee-level actor could read finance data that should stay limited to billing roles.

A more thorough production suite would also hit [src/app/api/billing/accounts/route.ts](/C:/Users/Owner/Desktop/zz55/src/app/api/billing/accounts/route.ts) end to end with an authenticated session cookie and verify the exact `403` response body.

## `rejects a start date that is already in the past` in `tests/validation-boundary.test.ts`
This test guards the Zod boundary in [src/lib/validation/onboardingSchemas.ts](/C:/Users/Owner/Desktop/zz55/src/lib/validation/onboardingSchemas.ts). Bad onboarding dates are high-cost bugs because [src/services/onboardingService.ts](/C:/Users/Owner/Desktop/zz55/src/services/onboardingService.ts) creates tasks and background jobs immediately after validation passes.

A fuller suite would add table-driven cases for malformed emails, empty equipment arrays, and timezone-edge cases around midnight.

## `rejects reactivating a canceled subscription` in `tests/subscription-transition.test.ts`
This test protects the state machine in [src/lib/state/subscriptionTransitions.ts](/C:/Users/Owner/Desktop/zz55/src/lib/state/subscriptionTransitions.ts), which is called by [src/services/billingService.ts](/C:/Users/Owner/Desktop/zz55/src/services/billingService.ts) before repository writes happen. If this rule broke, support or admin flows could mutate financially final states in ways accounting teams would not expect.

A fuller suite would cover every allowed and disallowed transition pair and verify that the API route returns `409 Conflict` when the service throws.

## `scopes employee reads to the current user id` in `tests/data-isolation.test.ts`
This test protects the owner-scoping helper in [src/repositories/onboardingRepository.ts](/C:/Users/Owner/Desktop/zz55/src/repositories/onboardingRepository.ts). The helper is small, but it is load-bearing: if that `userId` filter disappeared, [src/services/onboardingService.ts](/C:/Users/Owner/Desktop/zz55/src/services/onboardingService.ts) would still authorize employee self-service reads while returning another employee's records.

A fuller suite would seed two employees in PostgreSQL and verify that [src/app/api/onboarding/employees/route.ts](/C:/Users/Owner/Desktop/zz55/src/app/api/onboarding/employees/route.ts) only returns one profile for a self-service session.
