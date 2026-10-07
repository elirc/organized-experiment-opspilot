# Domain Model

```mermaid
erDiagram
  User ||--o{ Session : owns
  User ||--o| EmployeeProfile : has
  User ||--o{ AuditLog : authors

  Account ||--o{ Subscription : contains
  Account ||--o{ Invoice : bills
  Account ||--o{ UsageRecord : tracks
  Account ||--o{ Discount : applies
  BillingPlan ||--o{ Subscription : prices
  BillingPlan ||--o{ Account : default_for

  EmployeeProfile ||--o{ OnboardingTask : tracks
  EmployeeProfile ||--o{ EquipmentRequest : requests

  BackgroundJob }o--|| AuditLog : produces
```

Diagram note (2026-10 review): the last line is conceptual, not a schema relation. `BackgroundJob` (`prisma/schema.prisma:224-235`) and `AuditLog` (`:237-246`) have no foreign key between them; the job runner writes an `AuditLog` row whose `entityType` is `"BackgroundJob"` and whose `entityId` is the job id as a plain string (`src/services/jobService.ts:37-43`). Likewise `Invoice.subscriptionId` (`:163`) is a bare string with no relation, so it is absent from the diagram for a reason.

Entities, schema source, and owning service:

- `User` lives in `prisma/schema.prisma`; auth logic is primarily owned by `src/services/authService.ts`.
- `Session` lives in `prisma/schema.prisma`; session issuance and lookup are owned by `src/services/authService.ts` and `src/lib/auth/session.ts`.
- `Account` lives in `prisma/schema.prisma`; account-facing billing reads are owned by `src/services/billingService.ts`.
- `BillingPlan` lives in `prisma/schema.prisma`; it is referenced by `src/services/billingService.ts` through `src/repositories/billingRepository.ts`.
- `Subscription` lives in `prisma/schema.prisma`; lifecycle rules are owned by `src/services/billingService.ts` and `src/lib/state/subscriptionTransitions.ts`.
- `UsageRecord` lives in `prisma/schema.prisma`; follow-on reporting work is triggered by `src/services/billingService.ts` through `src/repositories/jobRepository.ts`. (Correction: no code reads or writes `UsageRecord`. The `GENERATE_USAGE_REPORT` job enqueued at `billingService.ts:63-68` carries only `accountId` and `subscriptionId`, and the job runner's only action is an audit-log write (`jobService.ts:37-43`). The model exists in the schema only.)
- `Invoice` lives in `prisma/schema.prisma`; creation rules are owned by `src/services/billingService.ts`.
- `Discount` lives in `prisma/schema.prisma`; it is modeled for future billing adjustments and would extend `src/services/billingService.ts`.
- `EmployeeProfile` lives in `prisma/schema.prisma`; onboarding lifecycle logic is owned by `src/services/onboardingService.ts`.
- `OnboardingTask` lives in `prisma/schema.prisma`; task transition rules are owned by `src/services/onboardingService.ts` and `src/lib/state/onboardingTransitions.ts`.
- `EquipmentRequest` lives in `prisma/schema.prisma`; equipment-triggered async work is owned by `src/services/onboardingService.ts`. (Correction: equipment requests are created as `REQUESTED` (`src/repositories/onboardingRepository.ts:94-100`) and never change status — no code moves them to `APPROVED`, `FULFILLED` or `REJECTED`, and `fulfilledAt` is never set. The `PROVISION_EQUIPMENT` job is triggered by completing the task titled "Prepare laptop" (`onboardingService.ts:111-116`), not by any `EquipmentRequest` event.)
- `BackgroundJob` lives in `prisma/schema.prisma`; processing is owned by `src/services/jobService.ts`.
- `AuditLog` lives in `prisma/schema.prisma`; writes are owned by `src/repositories/auditLogRepository.ts` and invoked from service files.

---

## Model-by-model: what the code actually does with each table

Line numbers refer to `prisma/schema.prisma` unless another file is named.

| Model | Lines | Written by | Read by | Notes |
|---|---|---|---|---|
| `User` | 83-94 | `onboardingRepository.createUserForEmployee()` (`onboardingRepository.ts:137-150`), seed | `authRepository` (login, actor lookup) | `email @unique`. No password-change or deactivation path. |
| `Session` | 96-105 | `authRepository.createSession()` | `authRepository.findActorBySessionToken()` | `sessionToken @unique` (98). Never deleted by app code (logout leaves it). |
| `Account` | 107-120 | seed only | `billingRepository.listAccounts()` | `state` enum exists but no code changes it. `planId` is the "default plan" link. |
| `BillingPlan` | 122-132 | seed only | included in account listing | `basePriceCents`, `includedSeats`, `includedUsageUnits` are never used in any calculation. |
| `Subscription` | 134-149 | `billingRepository.updateSubscriptionStatus()`, seed | `findSubscriptionById()`, latest one per account in listing | The only model with a code-enforced state machine on writes. `currentPeriodStart/End` never advance. |
| `UsageRecord` | 151-158 | nothing | nothing | Schema-only. |
| `Invoice` | 160-174 | `billingRepository.createInvoice()` | `listInvoices()`, latest per account in listing | `totalCents` computed as `subtotal - discount` (`billingRepository.ts:82`), can be negative (scratch check K14). No state machine: created directly in any status, never transitioned afterwards. `subscriptionId` has no FK. |
| `Discount` | 176-183 | nothing | nothing | Schema-only; `discountCents` on invoices is a free number, not derived from `Discount`. |
| `EmployeeProfile` | 185-200 | `createEmployeeProfile()`, `updateEmployeeStage()` | `listEmployeeProfilesForActor()`, `findTaskById()` include | `userId @unique` (187) — one profile per user. |
| `OnboardingTask` | 202-212 | created with profile; `updateTaskStatus()` | as above | `ownerRole` (206) stored but never enforced. |
| `EquipmentRequest` | 214-222 | created with profile | included in listing | Never transitioned. |
| `BackgroundJob` | 224-235 | `jobRepository` | `jobRepository` | `payloadJson` is a `String`, not `Json`, so every consumer must `JSON.parse` (and malformed payloads fail at `jobService.ts:35`). |
| `AuditLog` | 237-246 | `auditLogRepository.create()` | **nothing** — there is no read path or UI | Append-only by convention (no update/delete function), not by database constraint. |

## Lifecycles: modelled vs enforced

| Enum | Values (`schema.prisma`) | Transition rules in code | Values code never produces |
|---|---|---|---|
| `SubscriptionStatus` | 34-40 | `src/lib/state/subscriptionTransitions.ts:13-19`, enforced at `billingService.ts:47` | — (all reachable via the PATCH route) |
| `TaskStatus` | 56-61 | `src/lib/state/onboardingTransitions.ts:12-17`, enforced at `onboardingService.ts:81` | — |
| `OnboardingStage` | 49-54 | `deriveNextOnboardingStage()` (`onboardingTransitions.ts:25-44`) | `BLOCKED` (scratch check K3) |
| `InvoiceStatus` | 42-47 | **none** — chosen at creation, never changed | — (any can be set at creation, including `PAID` with `paidAt = null`) |
| `AccountState` | 27-32 | **none** | all changes (only seed sets it) |
| `EquipmentRequestStatus` | 63-68 | **none** | `APPROVED`, `FULFILLED`, `REJECTED` |
| `JobStatus` | 70-75 | implicit in `jobRepository.ts` | — (but `FAILED` and stale `RUNNING` are terminal in practice) |

Subscription state graph as implemented (9 allowed edges, verified by scratch check K1):

```
DRAFT    -> TRIALING | ACTIVE | CANCELED
TRIALING -> ACTIVE | CANCELED
ACTIVE   -> PAST_DUE | CANCELED
PAST_DUE -> ACTIVE | CANCELED
CANCELED -> (nothing; terminal)
Same-state requests (e.g. ACTIVE -> ACTIVE) are rejected with 409.
```

Onboarding stage progression as implemented:

```
PREBOARDING --(all PREBOARDING-tagged tasks complete, checked on a task update)--> ORIENTATION
ORIENTATION --(all ORIENTATION-tagged tasks complete, checked on a task update)--> ENABLED
BLOCKED: defined, never entered, never exited
```

The phrase "checked on a task update" is the important part: progression is evaluated only inside `completeTask()` for the stage the profile is in at that moment. That is why completing an ORIENTATION task early can strand a profile (see `docs/architecture/request-lifecycle.md`, Trace C).

## Seed behaviour

`prisma/seed.ts` upserts the three users and the plan (lines 21-64) but **creates** the account (line 66) and the employee profile (line 97). Running `db:seed` a second time therefore inserts a duplicate "Northwind Labs" account and then fails on `EmployeeProfile.userId @unique` (`schema.prisma:187`). Reset the database before re-seeding. Note also that the seeded profile has only two tasks — the seed omits the "Approve access package" task that `createEmployeeProfile()` creates — so seeded and API-created profiles progress differently.

## Exercises

1. **Goal:** separate modelled from implemented. **Check:** for each of `UsageRecord`, `Discount`, `EquipmentRequest.status`, `AccountState`, find one line of `src/` that writes it. (Answer: none outside the initial create in `onboardingRepository.ts:94-100` for equipment.)
2. **Goal:** design an invoice state machine. **Check:** using `subscriptionTransitions.ts` as the template, write the allowed-transition table for `InvoiceStatus` and name the service method and route that would need to exist to use it.
3. **Goal:** predict the seeded profile's progression. **Check:** with the seed's two tasks (`prisma/seed.ts:108-121`), which single task completion moves the profile to `ORIENTATION`, and does completing "Prepare laptop" first strand it? (Answer: completing "Sign offer packet"; yes, the same stranding applies.)
