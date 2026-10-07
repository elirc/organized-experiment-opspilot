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
Also see: `src/repositories/jobRepository.ts` for status persistence ~~and retries~~. (Correction: there are no retries. `listPending()` selects only `PENDING` rows (`jobRepository.ts:27-30`); `markFailed()` sets `FAILED` and nothing ever sets it back. `attempts` is incremented but never compared with a limit.)
Risk if wrong: Async work becomes invisible, non-retriable, and tightly coupled to request latency.

## Ownership-based data isolation
Where to look: `src/repositories/onboardingRepository.ts` - `buildEmployeeProfileAccessWhere()` scopes employee self-service reads by `userId`.
Also see: `src/services/onboardingService.ts` for the task mutation ownership check in `completeTask()`.
Risk if wrong: One employee can read or mutate another employee's onboarding data.

## Multi-tenancy deferred by design
Where to look: `docs/architecture/auth-and-permissions.md` - section `What would change to add multi-tenancy later`.
Also see: `src/types/auth.ts` and repository files for where `tenantId` would slot into actor and query shapes.
Risk if wrong: A future tenant rollout becomes a rewrite instead of an incremental hardening step.

---

## Each concept as it actually appears in this code

The entries above point to files. This section records the specific mechanism you will find, its exact boundary, and the gap a reviewer should notice. Line numbers were verified against the source.

### Defence-in-depth permission checks
- **Mechanism.** Every route calls `withPermission()` and every service method calls `assertPermission()` again (`billingService.ts:25, 30, 39, 77`; `onboardingService.ts:25, 30, 69`; `jobService.ts:18, 24`). This is real and consistent — it is why `tests/auth-permission.test.ts` can test the service directly.
- **Boundary.** It checks *capability*, not *record*. Record-level rules exist only for `EMPLOYEE` on onboarding (`onboardingRepository.ts:14-22`, `onboardingService.ts:77-79`).
- **Gap.** `authLogin` (`policy.ts:14-21`) is defined and never asserted. `reportingService.getOverview()` (`src/services/reportingService.ts:11-29`) has no permission check at all — harmless only because nothing imports it.

### Typed errors at the HTTP boundary
- **Mechanism.** `AppError` subclasses carry `statusCode` and `code` (`src/lib/errors.ts:10-48`); `fail()` maps `ZodError` → 400 and `AppError` → its status (`route-helpers.ts:26-53`).
- **Gap.** Prisma errors (unique, foreign key, record-not-found) fall through to the generic 500 (`:55-63`), and `fail()` does not log anything, so the original error is lost unless the framework logs it.

### State machines as lookup tables
- **Mechanism.** Two tables: subscriptions (`subscriptionTransitions.ts:13-19`) and tasks (`onboardingTransitions.ts:12-17`), each with an assert function that throws `ConflictError`. Neither allows same-state transitions, so idempotent "set status to X" calls fail with 409 on the second try (scratch checks K1, K2).
- **Derived state.** Onboarding *stage* is derived from tasks, not edited directly (`deriveNextOnboardingStage()`, `onboardingTransitions.ts:25-44`). Good idea; the implementation only evaluates one step at a time, which strands profiles (`docs/learning/flow-traces.md` Flow 8).
- **Gap.** Invoices, accounts and equipment requests have status enums but no transition code at all (`docs/architecture/domain-model.md`).

### Validation with business refinements
- **Mechanism.** zod schemas with domain rules: cancellation requires a reason (`billingSchemas.ts:24-33`); start date must be at least tomorrow (`onboardingSchemas.ts:20-25`); 1–5 equipment items (`:28`); job batch `limit` capped at 50 (`jobSchemas.ts:15`).
- **Gap.** Cross-field money rules are missing (`discountCents` vs `subtotalCents`, `periodEnd` vs `periodStart`, `dueDate` vs period), and the cancellation reason is validated then discarded.

### Persisted background jobs
- **Mechanism.** A `BackgroundJob` table with status, `availableAt`, `attempts`, `lastError` (`schema.prisma:224-235`); producers call `jobRepository.enqueue()` after their main write (`billingService.ts:63-68`, `onboardingService.ts:48-51`, `:111-116`); a runner drains them (`jobService.ts:22-57`).
- **What it is not.** Not an outbox: the enqueue is a separate write after the business write, so a crash in between loses the job (the SENIOR NOTE at `billingService.ts:70-72` says this). Not a queue with claims: concurrent runners double-process (scratch check K12). Not retried. And the "work" is a single audit write (`jobService.ts:37-43`).

### Audit logging
- **Mechanism.** One `create()` function (`auditLogRepository.ts:20-32`); no update or delete function exists, which is what "append-only" means here.
- **Gaps.** No read path — nobody can view the audit log through the app. Audit writes are not atomic with the change they describe. The job runner writes `actorUserId: actor?.userId` (`jobService.ts:38`), so secret-driven runs produce audit rows with no actor.

### Ownership-based isolation
- **Mechanism.** `buildEmployeeProfileAccessWhere()` returns `{ userId }` for `EMPLOYEE` and `undefined` for everyone else (`onboardingRepository.ts:14-22`). Prisma treats `where: undefined` as "no filter".
- **Boundary.** It is applied to the list query only. The single-task lookup (`findTaskById()`, `:39-51`) is unscoped by design and the service checks ownership afterwards.

### Session-based auth with a live role lookup
- **Mechanism.** Opaque random token in an `httpOnly` cookie, looked up per request with the expiry check in the `where` clause (`authRepository.ts:45-64`).
- **Gap.** No server-side logout (auth Finding P1); no session cleanup; fixed 14-day lifetime with no sliding renewal.

## Concept check ladder

1. **Goal:** distinguish capability checks from record checks. **Check:** for each of the seven mutating API operations, say whether a record-level rule exists. (Only task completion, and only for `EMPLOYEE`.)
2. **Goal:** distinguish "persisted job" from "reliable job". **Check:** list three properties a reliable queue needs (atomic claim, retry with back-off, stale-lock recovery) and point to the line in `jobRepository.ts` where each would go.
3. **Goal:** see derived state's failure mode. **Check:** explain in two sentences why deriving stage from tasks is better than editing it directly, and why *this* derivation can still get stuck.
