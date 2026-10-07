# Testing Rationale

(Link fix, 2026-10 review: the file links in this doc previously pointed at an absolute path on the original author's machine. They now use repo-relative paths.)

## `rejects an employee who tries to read billing accounts` in `tests/auth-permission.test.ts`
This test guards the authorization boundary in [src/services/billingService.ts](../../src/services/billingService.ts). If the `assertPermission()` call near the top of `listAccounts()` were removed or weakened, an employee-level actor could read finance data that should stay limited to billing roles.

A more thorough production suite would also hit [src/app/api/billing/accounts/route.ts](../../src/app/api/billing/accounts/route.ts) end to end with an authenticated session cookie and verify the exact `403` response body.

## `rejects a start date that is already in the past` in `tests/validation-boundary.test.ts`
This test guards the Zod boundary in [src/lib/validation/onboardingSchemas.ts](../../src/lib/validation/onboardingSchemas.ts). Bad onboarding dates are high-cost bugs because [src/services/onboardingService.ts](../../src/services/onboardingService.ts) creates tasks and background jobs immediately after validation passes.

A fuller suite would add table-driven cases for malformed emails, empty equipment arrays, and timezone-edge cases around midnight.

## `rejects reactivating a canceled subscription` in `tests/subscription-transition.test.ts`
This test protects the state machine in [src/lib/state/subscriptionTransitions.ts](../../src/lib/state/subscriptionTransitions.ts), which is called by [src/services/billingService.ts](../../src/services/billingService.ts) before repository writes happen. If this rule broke, support or admin flows could mutate financially final states in ways accounting teams would not expect.

A fuller suite would cover every allowed and disallowed transition pair and verify that the API route returns `409 Conflict` when the service throws.

## `scopes employee reads to the current user id` in `tests/data-isolation.test.ts`
This test protects the owner-scoping helper in [src/repositories/onboardingRepository.ts](../../src/repositories/onboardingRepository.ts). The helper is small, but it is load-bearing: if that `userId` filter disappeared, [src/services/onboardingService.ts](../../src/services/onboardingService.ts) would still authorize employee self-service reads while returning another employee's records.

A fuller suite would seed two employees in PostgreSQL and verify that [src/app/api/onboarding/employees/route.ts](../../src/app/api/onboarding/employees/route.ts) only returns one profile for a self-service session.

## Can the suite run in a fresh clone?

No. The four test files use `vitest` and the `@/` path alias configured in `vitest.config.ts:9-13`, and `node_modules/` is not committed (the README says dependencies are intentionally not installed). Nothing was installed for this review, so **the repo's own tests were not run**. Two of them would also need more than vitest: `tests/validation-boundary.test.ts` imports `zod` and `date-fns`; `tests/auth-permission.test.ts` imports `billingService`, which transitively imports `@/lib/db` and therefore `@prisma/client` — it needs a generated Prisma client even though the test never touches the database (the `assertPermission()` call at `src/services/billingService.ts:25` throws before any query).

## Scratch checks run for this review

To verify the claims in these docs without installing anything, the pure logic was copied verbatim (TypeScript types removed, the two error classes inlined) into a scratch `.mjs` file outside the repo and run with `node --test` on Node v22.16.0. Where a check models service code rather than copying a pure function, the model follows the service's statement order line by line; it does not model PostgreSQL.

Result: **15 pass / 0 fail** (K1–K14 in the table plus K15, which runs all six task-completion orders). (One check, K2, failed on the first run because the scratch test compared the allowed-pair list in a different order than the loop produced it; the expectation was changed to compare sorted lists. That was a bug in the scratch test, not in the repo.)

| ID | Source copied or modelled | What it checks | Result |
|---|---|---|---|
| K1 | `src/lib/state/subscriptionTransitions.ts:13-32` | all 25 status pairs | 9 allowed; no self-loops (so re-sending the current status is a `409`); `CANCELED` terminal; `PAST_DUE→ACTIVE` and `DRAFT→ACTIVE` allowed |
| K2 | `src/lib/state/onboardingTransitions.ts:12-23` | all 16 task-status pairs | 6 allowed; `COMPLETED` terminal; there is no way to reopen a completed task |
| K3 | `onboardingTransitions.ts:25-44` | can `deriveNextOnboardingStage()` produce or exit `BLOCKED`? | Neither. `BLOCKED` (`prisma/schema.prisma:53`) is unreachable through code |
| K4 | `src/services/onboardingService.ts:64-101` model + the three tasks from `src/repositories/onboardingRepository.ts:69-93` | complete offer → access → laptop | `PREBOARDING → ORIENTATION → ENABLED` as intended |
| K5 | same model | complete laptop *first*, then offer and access | **profile stuck in `ORIENTATION`**; every task is `COMPLETED`, which is terminal, so no further call can trigger re-evaluation |
| K6 | same model | an `EMPLOYEE` completes the HR-owned "Approve access package" task on their own profile | **allowed**; the employee advances themselves to `ORIENTATION` |
| K7 | same model | `IT_SUPPORT` completes another person's employee-owned "Sign offer packet" | **allowed**; ownership is only checked for the `EMPLOYEE` role |
| K8 | same model | an `EMPLOYEE` touches someone else's task | rejected 403, as documented |
| K9 | `src/repositories/onboardingRepository.ts:14-22` | scoping for every role | only `EMPLOYEE` is scoped; all other roles get `undefined` (no filter) |
| K10 | `src/lib/permissions/policy.ts:13-29` | sample cells of the grid | `EMPLOYEE` lacks `billingRead`; `BILLING_ANALYST` lacks `jobsRead`; `IT_SUPPORT` lacks `onboardingWrite`; `HR_MANAGER` lacks `jobsRun`; `PLATFORM_ADMIN` has all 8 |
| K11 | `src/services/jobService.ts:22-27` | job-runner auth branches | correct secret passes; empty secret fails; with `JOB_RUN_SECRET` unset no secret can pass; a logged-in non-admin with a correct secret still fails (actor branch wins) |
| K12 | `jobService.ts:29-52` + `src/repositories/jobRepository.ts:25-48` model | two runners started together | **the same job is executed twice** (two audit rows, `attempts = 2`) — `markRunning()` updates by id with no `status = PENDING` condition |
| K13 | same model | a `FAILED` job | never re-selected; there is no retry |
| K14 | `src/repositories/billingRepository.ts:82` arithmetic | subtotal 1000, discount 5000 | total `-4000`; `createInvoiceSchema` (`src/lib/validation/billingSchemas.ts:41-42`) has no cross-field rule to stop it (code-reading; zod itself was not run) |

What these checks do not prove: anything involving Prisma, PostgreSQL transaction isolation, or Next.js request handling. Findings that depend on those (e.g. partial writes in `createEmployeeProfile()`, unmapped Prisma errors returning 500) are code-reading conclusions.

## Tests worth adding next, in priority order

1. **Stage cannot get stuck** (catches K5). Table-driven over all 6 orders of completing the three default tasks; assert every order ends at `ENABLED`. Today only the two orders that complete "Prepare laptop" last reach `ENABLED`; the other four end at `ORIENTATION` (scratch check K15). Pure — can be written against a fake repository.
2. **Task owner role is enforced** (catches K6/K7). Assert that an `EMPLOYEE` cannot complete a task whose `ownerRole` is `HR_MANAGER`, and `IT_SUPPORT` cannot complete an `EMPLOYEE`-owned task. Today both are allowed.
3. **Job runner claims atomically** (catches K12). Needs a real database: two `runPending()` calls in `Promise.all` over one `PENDING` job; assert exactly one `job.*.executed` audit row.
4. **Logout revokes the session.** Call `DELETE /api/auth/session`, then replay the old cookie value; assert 401. Today the session row is never deleted (`src/app/api/auth/session/route.ts:41-48`), so the replay would succeed.
5. **Invoice amounts are consistent.** Assert `createInvoiceSchema` rejects `discountCents > subtotalCents` and `periodEnd < periodStart`. Today both pass.
6. **Every transition pair** for subscriptions and tasks, as table-driven tests (K1/K2 above), so any edit to the transition maps must update an explicit expectation.
7. **Route-level 403 body.** The existing `tests/auth-permission.test.ts` proves the service throws; a route test would prove `fail()` (`src/lib/http/route-helpers.ts:40-53`) turns it into `{ error: { code: "FORBIDDEN" } }` with status 403. Here the guard runs *inside* each route's `try` (e.g. `src/app/api/billing/accounts/route.ts:18-19`), so this test should pass.
