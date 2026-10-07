# Architecture Overview

OpsPilot combines two bounded contexts in one Next.js application:

- Billing administration for plans, subscriptions, invoices, discounts, and account lifecycle work
- Employee onboarding operations for new-hire profiles, tasks, equipment requests, and approvals-by-role

Top-level folders and how they relate:

- `src/app/*` contains Next.js pages such as `src/app/billing/page.tsx` and `src/app/onboarding/page.tsx`.
- `src/app/api/**/route.ts` contains REST entry points like `src/app/api/billing/accounts/route.ts` and `src/app/api/onboarding/employees/route.ts`.
- `src/lib/middleware/*` contains reusable auth/permission guards, especially `src/lib/middleware/withAuth.ts` and `src/lib/middleware/withPermission.ts`.
- `src/lib/validation/*` contains Zod request boundaries like `src/lib/validation/billingSchemas.ts` and `src/lib/validation/onboardingSchemas.ts`.
- `src/services/*` contains business rules and state transitions such as `src/services/billingService.ts` and `src/services/onboardingService.ts`.
- `src/repositories/*` contains Prisma-backed data access like `src/repositories/billingRepository.ts` and `src/repositories/onboardingRepository.ts`.
- `src/lib/state/*` contains explicit lifecycle rules in `src/lib/state/subscriptionTransitions.ts` and `src/lib/state/onboardingTransitions.ts`.
- `prisma/schema.prisma` models the relational database.
- `docs/architecture/*` explains system structure and request movement.
- `docs/learning/*` explains how to read the codebase like an engineer joining the team.

Folder relationship summary:

1. A route handler in `src/app/api/**/route.ts` receives the HTTP request.
2. It authenticates or authorizes through `src/lib/middleware/*`.
3. It validates input through `src/lib/validation/*`.
4. It calls a service in `src/services/*`.
5. The service enforces domain rules and delegates persistence to `src/repositories/*`.
6. The repository uses Prisma from `src/lib/db.ts`, which maps to `prisma/schema.prisma`.

(Order note: steps 2 and 3 are in the order most routes use — `withPermission()` first, then the zod `parse()`; see e.g. `src/app/api/billing/invoices/route.ts:28-29`. The login route has no step 2.)

---

## Claimed vs. implemented — one-page summary

Each row was checked by reading the cited lines; "scratch check" means pure logic copied into a scratch file and run with `node --test` (details and results in `docs/learning/testing-rationale.md`).

| Property | Status | Evidence |
|---|---|---|
| Every API route except login/logout requires a session | Implemented | `withPermission()` in each route; `run-pending` uses its own actor-or-secret rule (`src/app/api/internal/jobs/run-pending/route.ts:18-22`) |
| 401/403 returned as structured JSON | Implemented | guard runs inside each route's `try`; `fail()` at `src/lib/http/route-helpers.ts:40-53` |
| Role changes take effect immediately | Implemented | actor re-read from DB per request (`src/repositories/authRepository.ts:45-79`) |
| Logout revokes the session | **Not implemented** | `DELETE` only clears the cookie (`src/app/api/auth/session/route.ts:41-48`) |
| Employee reads scoped to self | Implemented | `src/repositories/onboardingRepository.ts:14-22` (scratch check K9) |
| Employee writes scoped to self | Implemented | `src/services/onboardingService.ts:77-79` (K8) |
| Task owner role ("approvals-by-role") enforced | **Not implemented** | `ownerRole` never read in `completeTask()` (K6, K7) |
| Subscription state machine | Implemented, not race-safe | `billingService.ts:47` then an unconditional update |
| Onboarding stage always reaches `ENABLED` when all tasks are done | **Not implemented** | four of six completion orders strand the profile in `ORIENTATION` (K5, K15) |
| Invoice amounts consistent | **Not implemented** | discount may exceed subtotal; no period-order check (K14) |
| Background jobs claimed atomically | **Not implemented** | `markRunning()` has no status condition (K12) |
| Background jobs retried | **Not implemented** | `FAILED` never re-selected; `availableAt` never moved (K13) |
| Jobs perform real side effects | **No** — simulated | the only action is an audit write (`src/services/jobService.ts:37-43`) |
| Multi-step writes atomic | **Not implemented** | no `prisma.$transaction` anywhere in `src/` |
| New-hire credentials unique | **Not implemented** | constant temporary password (`onboardingService.ts:32`) |
| UI surfaces API errors | **Not implemented** | components fall back to mock data on any error (`src/components/billing/BillingWorkspace.tsx:27-28`, `src/components/jobs/JobsPanel.tsx:17`, `src/components/onboarding/OnboardingWorkspace.tsx:17`) |

## What the UI actually covers

The pages are thin shells around three client components. Of the seven API operations that change data, only two have a UI control: the login form (`src/app/login/page.tsx:14`) and "Run Pending Jobs" (`src/components/jobs/JobsPanel.tsx:31-37`). Logout, subscription status changes, invoice creation, employee creation and task completion are API-only. The dashboard numbers on `/` come from `mockOverview` (`src/app/page.tsx:10`), not from the database; `src/services/reportingService.ts`, which would compute them, is not imported anywhere. When the API returns an error — including 401 for a logged-out visitor — `BillingWorkspace`, `OnboardingWorkspace` and `JobsPanel` render the demo data from `src/lib/demo/mockData.ts` as if it were real. That is deliberate for a code-reading repo (the header of `mockData.ts` says so) but it means the UI cannot be used to verify auth behaviour.

## Where to go next

- `docs/architecture/request-lifecycle.md` — line-numbered traces A–E and findings R1–R3.
- `docs/architecture/auth-and-permissions.md` — permission matrix and findings P1–P6.
- `docs/architecture/domain-model.md` — which tables and states the code actually uses.
- `docs/learning/guided-reading-path.md` — reading order plus a Goal/Check exercise ladder.
