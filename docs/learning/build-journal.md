# Build Journal

## Stage 1
Built: Project framing, architecture direction, and the initial stack choice.
Decision: Use a single Next.js application with REST route handlers, Prisma, Zod, and React Query.
Why: The goal of this repo is to make request boundaries, auth, and service/repository separation easy to read rather than optimize only for typing convenience.

## Stage 2
Built: Core schema and shared types in `prisma/schema.prisma`, `src/types/auth.ts`, and `src/types/domain.ts`.
Decision: Model lifecycle states as enums in the schema and TS literals in application code.
Why: Billing and onboarding workflows both depend on explicit status transitions that should not be represented as free-form strings.

## Stage 3
Built: Auth, permissions, route helpers, and validation boundaries in `src/lib/auth/*`, `src/lib/middleware/*`, `src/lib/permissions/policy.ts`, and `src/lib/validation/*`.
Decision: Centralize permissions as named capabilities instead of route-specific role checks.
Why: It keeps the RBAC story reviewable and reusable across both product domains.

## Stage 4
Built: Service and repository layers for billing, onboarding, jobs, and audit logging in `src/services/*` and `src/repositories/*`.
Decision: Keep workflow rules in services and lifecycle maps in `src/lib/state/*`.
Why: Repositories should persist data, while services should decide whether a business operation is allowed.

## Stage 5
Built: Admin-facing pages, client hooks, and operational dashboards in `src/app/*`, `src/components/*`, and `src/hooks/*`.
Decision: Use React Query hooks even in a learning-first repo so data flow remains explicit from UI to HTTP boundary.
Why: The code should teach how real CRUD frontends talk to protected APIs.

## Stage 6
Built: Tests and docs in `tests/*`, `docs/architecture/*`, and `docs/learning/*`.
Decision: Keep tests narrow and failure-oriented rather than broad and setup-heavy.
Why: The most educational tests here are the ones that prove auth, validation, transition, and scoping boundaries.

## Major Decisions

### Decision 1: REST route handlers vs tRPC
Why it matters: The entire learning value of the repo depends on whether request boundaries are obvious.
Options:
- REST route handlers: explicit HTTP seams, easy route-by-route flow tracing, more boilerplate.
- tRPC: great type sharing and developer speed, but less visible request boundaries for a learner.
Choice: REST route handlers in `src/app/api/**/route.ts`.
Why this option won: The project is teaching backend product engineering, so it is more valuable to show the auth, validation, and service handoff clearly than to minimize code volume.
What engineers notice differently:
- Junior: sees more boilerplate and may want to collapse it.
- Mid-level: notices the easier testing and clearer debugging path.
- Senior: cares that audits and incident response can trace exactly where money and HR mutations entered the system.

### Decision 2: Prisma vs Drizzle
Why it matters: The repository layer has to stay readable while modeling many relations and enums.
Options:
- Prisma: expressive relation querying, mature client ergonomics, strong teaching readability.
- Drizzle: SQL-forward and explicit, but more verbose for the nested relational shapes this project uses.
Choice: Prisma through `src/lib/db.ts` and `src/repositories/*`.
Why this option won: The domain has enough relational richness that Prisma keeps the examples compact while preserving intent.
What engineers notice differently:
- Junior: values the easier query API.
- Mid-level: notices how it reduces repetition in repository code.
- Senior: thinks about connection strategy and migration discipline, which is why `src/lib/db.ts` includes the singleton note.

### Decision 3: Single-company RBAC vs full multi-tenancy
Why it matters: Tenant scoping changes almost every auth and repository decision.
Options:
- Single-company app with explicit roles and ownership rules.
- Full multi-tenant platform with tenant-aware auth and every query scoped by `tenantId`.
Choice: Single-company RBAC in v1, documented future multi-tenancy steps in `docs/architecture/auth-and-permissions.md`.
Why this option won: Billing admin plus employee onboarding is already a rich learning surface. Adding multi-tenancy here would dilute the core lessons and create a lot of plumbing noise.
What engineers notice differently:
- Junior: may think multi-tenancy sounds automatically more senior.
- Mid-level: notices the extra repository and auth complexity it introduces.
- Senior: asks whether tenant isolation is truly a product requirement before accepting that cost.

### Decision 4: Inline async work vs persisted background jobs
Why it matters: Onboarding emails, equipment provisioning, and billing reporting should not depend on the original user request staying open.
Options:
- Inline execution inside services.
- Persisted background jobs with a runner.
Choice: Persisted jobs in `prisma/schema.prisma`, `src/repositories/jobRepository.ts`, and `src/services/jobService.ts`.
Why this option won: It makes retryability, observability, and operator control explicit while staying small enough for a learning repo.
What engineers notice differently:
- Junior: may see this as extra complexity over direct function calls.
- Mid-level: notices the improvement in reliability and operational visibility.
- Senior: thinks about idempotency and outbox patterns once the job volume grows.

## PR Slices

### Slice 1
Purpose: Establish the data model and shared domain vocabulary.
Novel logic files:
- `prisma/schema.prisma`
- `src/types/auth.ts`
- `src/types/domain.ts`
Reviewer focus:
- `prisma/schema.prisma`: verify enum lifecycle coverage and relations around `Subscription`, `EmployeeProfile`, and `BackgroundJob`.
- `src/types/domain.ts`: verify literals stay aligned with the schema enums.
What a stronger reviewer would flag: Enum drift between Prisma and TypeScript that looks harmless now but breaks transition guards later.

### Slice 2
Purpose: Add auth, session resolution, permissions, and validation boundaries.
Novel logic files:
- `src/lib/auth/session.ts`
- `src/lib/middleware/withPermission.ts`
- `src/lib/permissions/policy.ts`
- `src/lib/validation/authSchemas.ts`
- `src/lib/validation/billingSchemas.ts`
- `src/lib/validation/onboardingSchemas.ts`
Reviewer focus:
- `src/lib/auth/session.ts`: verify expired sessions are rejected and the actor is loaded from durable state.
- `src/lib/permissions/policy.ts`: verify named permissions map cleanly to the product roles.
- `src/lib/validation/billingSchemas.ts`: verify cancellation-specific refinement logic.
What a stronger reviewer would flag: Route-only auth with no reusable service-level safety net.

### Slice 3
Purpose: Implement billing repositories and services.
Novel logic files:
- `src/repositories/billingRepository.ts`
- `src/repositories/auditLogRepository.ts`
- `src/services/billingService.ts`
- `src/lib/state/subscriptionTransitions.ts`
Reviewer focus:
- `src/services/billingService.ts`: verify transition validation happens before persistence and audit logging happens after sensitive writes.
- `src/lib/state/subscriptionTransitions.ts`: verify allowed transitions match the intended billing lifecycle.
- `src/repositories/billingRepository.ts`: verify query shape includes enough context for operator screens without overfetching.
What a stronger reviewer would flag: Treating status changes as mechanical updates with no downstream business meaning.

### Slice 4
Purpose: Implement onboarding repositories and services with ownership-aware access.
Novel logic files:
- `src/repositories/onboardingRepository.ts`
- `src/services/onboardingService.ts`
- `src/lib/state/onboardingTransitions.ts`
Reviewer focus:
- `src/repositories/onboardingRepository.ts`: verify employee self-service reads are scoped by `userId`.
- `src/services/onboardingService.ts`: verify employee task completion checks record ownership, not just role.
- `src/lib/state/onboardingTransitions.ts`: verify stage advancement only happens when required tasks are complete.
What a stronger reviewer would flag: An `EMPLOYEE` role check that forgets per-record ownership.

### Slice 5
Purpose: Add async jobs, UI hooks, and operational screens.
Novel logic files:
- `src/repositories/jobRepository.ts`
- `src/services/jobService.ts`
- `src/hooks/useBillingAccounts.ts`
- `src/hooks/useEmployeeProfiles.ts`
- `src/hooks/useJobs.ts`
- `src/components/billing/BillingWorkspace.tsx`
- `src/components/onboarding/OnboardingWorkspace.tsx`
- `src/components/jobs/JobsPanel.tsx`
Reviewer focus:
- `src/services/jobService.ts`: verify authorization paths for actor-driven and secret-driven execution.
- `src/hooks/useJobs.ts`: verify mutations invalidate the correct query key.
- `src/components/billing/BillingWorkspace.tsx`: verify UI stays presentational and does not absorb business logic.
What a stronger reviewer would flag: Letting job execution happen only from the UI with no internal route or persisted job state.

## Stage 7 — Post-hoc code review (2026-10)

This stage was not part of the original build. It records what happened when each slice's "Reviewer focus" list was actually checked against the finished code, line by line. Scratch-check IDs (K1–K15) refer to the dependency-free checks described in `docs/learning/testing-rationale.md`.

### Decision 4 revisited — "retryability, observability, and operator control"
The persisted-job choice delivers observability (jobs are rows you can list) and operator control (a run button and a secret-protected route). It does not deliver retryability: `FAILED` jobs are never re-selected and `availableAt` is never moved (`src/repositories/jobRepository.ts:25-36`, `:60-68`; K13). The "Senior" line in that decision — "thinks about idempotency and outbox patterns once the job volume grows" — applies already at volume two: two overlapping runs double-execute (K12).

### Slice 1 review — data model
- Verified: TypeScript literals in `src/types/domain.ts:10-37` match the Prisma enums value-for-value (checked by reading both files), so the enum-drift concern is not present today.
- Missed: several modelled concepts have no code at all — `UsageRecord`, `Discount`, `EquipmentRequest` transitions, `AccountState` transitions, `OnboardingStage.BLOCKED` (details in `docs/architecture/domain-model.md`).
- Missed: `Invoice.subscriptionId` has no relation (`prisma/schema.prisma:163`).
- Missed: there is no `prisma/migrations/` directory, and `prisma/seed.ts` is not re-runnable (it `create`s the account and profile at lines 66 and 97).

### Slice 2 review — auth, permissions, validation
- Verified: expired sessions are rejected in the query itself (`src/repositories/authRepository.ts:49-51`); the actor is loaded from durable state on every request.
- Verified: the cancellation-reason refinement works as a validator (`src/lib/validation/billingSchemas.ts:24-33`).
- Missed: logout does not delete the session row (`src/app/api/auth/session/route.ts:41-48`).
- Missed: the validated cancellation reason is never stored, so the refinement protects an audit artifact that does not exist.
- Missed: the `authLogin` permission is defined but never checked.

### Slice 3 review — billing
- Verified: transition validation happens before persistence (`src/services/billingService.ts:47` then `:49`); audit logging happens after the write (`:55-61`).
- Missed: the three writes are not atomic, and the update is unconditional, so concurrent status changes both succeed against the same "from" state.
- Missed: `cancelAtPeriodEnd` is reset to `false` on every status change that omits it (`src/repositories/billingRepository.ts:60`).
- Missed: invoice creation accepts `discountCents > subtotalCents` (negative total, K14) and any initial status, including `PAID` with no `paidAt`.

### Slice 4 review — onboarding
- Verified: employee reads are scoped by `userId` (K9); employee task updates check record ownership, not just role (K8).
- Verified only partly: "stage advancement only happens when required tasks are complete" is true, but advancement can also *fail* to happen when it should — four of six completion orders strand the profile in `ORIENTATION` (K5, K15).
- Missed: `ownerRole` is never enforced (K6, K7) — the stronger-reviewer flag for this slice ("an `EMPLOYEE` role check that forgets per-record ownership") has a sibling the slice did not name: a role check that forgets *per-task role ownership*.
- Missed: every new hire receives the same temporary password (`src/services/onboardingService.ts:32`).

### Slice 5 review — jobs and UI
- Verified: both authorization paths (actor and secret) behave as intended, including when `JOB_RUN_SECRET` is unset (K11). `useRunJobs()` invalidates `["background-jobs"]`, the same key `useJobs()` uses (`src/hooks/useJobs.ts:41`, `:52`).
- Verified: `BillingWorkspace` stays presentational.
- Missed: the components replace any failed query with mock data, so the UI cannot show auth or server errors; the run button is never disabled, which makes the double-execution race easy to hit from the UI.

### What I would change first, in order
1. Make `markRunning()` a conditional claim and skip jobs whose claim count is 0; add a retry rule for `FAILED` jobs with `attempts < N` and a reset for stale `RUNNING` rows.
2. Enforce `ownerRole` in `completeTask()`, and make stage derivation loop until stable.
3. Delete the `Session` row on logout.
4. Replace the constant temporary password with a per-user random token delivered by the welcome-email job.
5. Wrap each multi-write service method in `prisma.$transaction`, and map Prisma `P2002`/`P2003`/`P2025` to 409/400/404 in `fail()`.
6. Add the missing cross-field invoice rules and persist the cancellation reason.
