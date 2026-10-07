# Auth And Permissions

Auth flow:

- Login input is validated in `src/lib/validation/authSchemas.ts` by `loginSchema`.
- Credentials are checked in `src/services/authService.ts` inside `login()`.
- User lookup and session creation happen in `src/repositories/authRepository.ts` through `findUserForLogin()` and `createSession()`.
- The session cookie name and security flags are defined in `src/lib/auth/cookies.ts`.
- Session resolution for later requests happens in `src/lib/auth/session.ts` inside `resolveActorFromRequest()`.

Permission enforcement:

- The role matrix is centralized in `src/lib/permissions/policy.ts` in `permissions`, `hasPermission()`, and `assertPermission()`.
- API routes call `src/lib/middleware/withPermission.ts`, which first authenticates through `src/lib/middleware/withAuth.ts` and then calls `assertPermission()`.
- Billing routes enforce billing permissions in:
  `src/app/api/billing/accounts/route.ts`
  `src/app/api/billing/invoices/route.ts`
  `src/app/api/billing/subscriptions/[subscriptionId]/status/route.ts`
- Onboarding routes enforce onboarding permissions in:
  `src/app/api/onboarding/employees/route.ts`
  `src/app/api/onboarding/tasks/[taskId]/complete/route.ts`
- Internal job routes enforce operational permissions in:
  `src/app/api/internal/jobs/route.ts`
  `src/app/api/internal/jobs/run-pending/route.ts`
  (Precision: `run-pending` does **not** use `withPermission()`. It calls `withAuth()` only when the request carries any cookie, swallows auth failures into `actor = null` (`src/app/api/internal/jobs/run-pending/route.ts:18-19`), and leaves the decision to `jobService.runPending()` (`src/services/jobService.ts:23-27`): an actor must have `jobsRun`; no actor must present the `x-internal-job-secret` header matching `JOB_RUN_SECRET`.)

Why permission checks appear in both middleware and services:

- The first check happens at the route boundary in `src/lib/middleware/withPermission.ts` so unauthorized requests are rejected before business logic runs.
- Sensitive services such as `src/services/billingService.ts` and `src/services/onboardingService.ts` call `assertPermission()` again near the top of their methods so the service layer stays safe if another caller is added later.

Ownership and data isolation:

- This project does not implement multi-tenancy in v1. The app is modeled as one company operating one internal tool.
- Ownership scoping still exists for employee self-service reads. The scoping logic lives in `src/repositories/onboardingRepository.ts` inside `buildEmployeeProfileAccessWhere()`.
- `listEmployeeProfilesForActor()` in `src/repositories/onboardingRepository.ts` uses that helper before issuing the Prisma query, which prevents an `EMPLOYEE` actor from listing another employee's onboarding profile.
- Task mutation ownership is enforced in `src/services/onboardingService.ts` inside `completeTask()`, where the service compares `task.employeeProfile.userId` to `actor.userId` before allowing self-service updates. (Scope of that check: it runs only when `actor.role === "EMPLOYEE"` (`onboardingService.ts:77`). `HR_MANAGER`, `IT_SUPPORT` and `PLATFORM_ADMIN` can change any task. And `OnboardingTask.ownerRole` (`prisma/schema.prisma:206`) is never compared with the actor's role anywhere, so an employee can complete their own HR-owned "Approve access package" task — see Finding P2.)

What would change to add multi-tenancy later:

1. Add `tenantId` to tenant-owned models in `prisma/schema.prisma`, especially `Account`, `Subscription`, `Invoice`, `UsageRecord`, `Discount`, `EmployeeProfile`, `OnboardingTask`, `EquipmentRequest`, `BackgroundJob`, and `AuditLog`.
2. Resolve `tenantId` in `src/lib/auth/session.ts` and include it on `AuthenticatedActor` in `src/types/auth.ts`.
3. Require tenant-aware query helpers in repository files, especially `src/repositories/billingRepository.ts` and `src/repositories/onboardingRepository.ts`.
4. Separate platform roles from tenant roles in `src/lib/permissions/policy.ts` so a platform admin and a tenant admin do not share the same authority model.

---

## Permission matrix (from `src/lib/permissions/policy.ts:13-29`)

| Permission | PLATFORM_ADMIN | BILLING_MANAGER | BILLING_ANALYST | HR_MANAGER | IT_SUPPORT | EMPLOYEE | Used by |
|---|---|---|---|---|---|---|---|
| `authLogin` | yes | yes | yes | yes | yes | yes | **nothing** — no code calls `assertPermission(..., "authLogin")` |
| `billingRead` | yes | yes | yes | — | — | — | `GET /api/billing/accounts`, `GET /api/billing/invoices` |
| `billingWrite` | yes | yes | — | — | — | — | `POST /api/billing/invoices`, `PATCH .../subscriptions/[id]/status` |
| `onboardingRead` | yes | — | — | yes | yes | yes | `GET /api/onboarding/employees` |
| `onboardingWrite` | yes | — | — | yes | — | — | `POST /api/onboarding/employees` |
| `onboardingTaskComplete` | yes | — | — | yes | yes | yes | `PATCH /api/onboarding/tasks/[taskId]/complete` |
| `jobsRun` | yes | — | — | — | — | — | `POST /api/internal/jobs/run-pending` (actor branch) |
| `jobsRead` | yes | yes | — | yes | — | — | `GET /api/internal/jobs` |

Sample cells were asserted in a scratch test (check K10 in `docs/learning/testing-rationale.md`).

Things the matrix makes visible:
- `jobsRead` returns *all* recent jobs (`src/repositories/jobRepository.ts:70-75`), including their `payloadJson`. An `HR_MANAGER` can therefore see `GENERATE_USAGE_REPORT` payloads (`accountId`, `subscriptionId`) from billing, and a `BILLING_MANAGER` can see `SEND_WELCOME_EMAIL` payloads (`employeeProfileId`, `userId`) from HR. Minor, but it crosses the two bounded contexts the README keeps separate.
- `BILLING_ANALYST` can see accounts and invoices but not the jobs those writes enqueue.
- `IT_SUPPORT` can read every employee profile (not scoped — only `EMPLOYEE` is scoped, `src/repositories/onboardingRepository.ts:14-22`) and complete any task.

## How a request becomes an actor (line by line)

1. **Login.** `POST /api/auth/session` (`src/app/api/auth/session/route.ts:17-39`) accepts JSON *or* form data (lines 19-23 — the login page posts a plain HTML form, `src/app/login/page.tsx:14`). `loginSchema` requires a valid email and an 8+ character password (`src/lib/validation/authSchemas.ts:12-17`).
2. **Credential check.** `authService.login()` (`src/services/authService.ts:16-43`) uses `bcrypt.compare`; unknown email and wrong password produce the same message (lines 20 and 26).
3. **Session row.** `authRepository.createSession()` (`src/repositories/authRepository.ts:28-43`) stores a 24-byte random hex token with a fixed 14-day expiry (line 33).
4. **Cookie.** Set with `httpOnly`, `sameSite: "lax"`, `secure` only in production, `path: "/"` (`src/lib/auth/cookies.ts:12-17`) and `expires` = the row's `expiresAt` (`session/route.ts:30-33`). The response is JSON with status 201; when the HTML form is used, the browser simply displays that JSON — there is no redirect.
5. **Resolution.** `resolveActorFromRequest()` (`src/lib/auth/session.ts:15-32`) reads the cookie and calls `findActorBySessionToken()`, which filters `expiresAt > now` in the query itself (`authRepository.ts:46-52`) and selects only actor fields (no password hash, lines 53-64). Missing cookie and unknown/expired token both throw `AuthenticationError` → 401.
6. **Role is live.** The role comes from the `User` row on every request, so a role change takes effect on the next call (the SENIOR NOTE at `session.ts:28-30` is accurate).
7. **Permission.** `withPermission()` (`src/lib/middleware/withPermission.ts:14-20`) = `withAuth()` + `assertPermission()`. Because every route calls it *inside* its `try` block (e.g. `src/app/api/billing/accounts/route.ts:18-19`), both 401 and 403 errors reach `fail()` (`src/lib/http/route-helpers.ts:40-53`) and are returned as JSON with the right status.

## Findings

**P1 — Logout does not revoke the session.** `DELETE /api/auth/session` (`src/app/api/auth/session/route.ts:41-48`) only overwrites the cookie with an empty, already-expired value. It never deletes the `Session` row, and no repository function deletes sessions. A copied token keeps working for the rest of its 14 days. The schema's SENIOR NOTE (`prisma/schema.prisma:100-101`) argues that expiry belongs in durable storage "so revocation ... rules do not depend on trusting client-side" state — but there is no revocation path that uses it.

**P2 — Task `ownerRole` is decorative.** `OnboardingTask.ownerRole` is written when tasks are created (`src/repositories/onboardingRepository.ts:73, 80, 87`) and displayed in the UI, but `completeTask()` never reads it. Consequences: (a) an `EMPLOYEE` can mark their own "Approve access package" (`ownerRole: HR_MANAGER`) as `COMPLETED` and, together with their own offer-packet task, advance their profile to `ORIENTATION` without HR; (b) `IT_SUPPORT` can complete any employee's "Sign offer packet". Both reproduced in a scratch model of `completeTask()` (checks K6, K7). Fix shape: after the ownership check at `onboardingService.ts:77-79`, require `actor.role === task.ownerRole || actor.role === "PLATFORM_ADMIN"` (HR may also deserve an override).

**P3 — Every new hire gets the same password.** `createEmployeeProfile()` hashes the literal `"TempWelcome123!"` for every new user (`src/services/onboardingService.ts:32`). Anyone who has read this repository — or any new hire who learns a colleague's email — can log in as any newly created employee until they change it, and there is no password-change endpoint in the codebase. There is also no "must change password" flag in the `User` model (`prisma/schema.prisma:83-94`). Fix shape: generate a random one-time token and deliver it through the welcome-email job instead.

**P4 — Demo credentials are pre-filled in the login form.** `src/app/login/page.tsx:21` and `:30` default the inputs to `admin@opspilot.dev` / `ChangeMe123!`, which is also the seed default (`prisma/seed.ts:18`, overridable with `DEMO_PASSWORD`). Fine for a learning repo; worth a deploy-time guard if the app were ever exposed.

**P5 — The job-runner secret is compared with `!==`.** `src/services/jobService.ts:25` uses a plain string comparison rather than a constant-time one. Low risk at this scale, but it is the only shared-secret check in the app. Positive notes from the same branch (scratch check K11): an empty header is rejected, and if `JOB_RUN_SECRET` is unset no header value can match.

**P6 — Billing data has no isolation beyond role.** By design (single company), `billingRead` sees every account and invoice (`src/repositories/billingRepository.ts:15-39`, `:92-99`). The multi-tenancy plan above is the right shape; note that `Invoice.subscriptionId` (`prisma/schema.prisma:163`) has no relation or foreign key, so nothing ensures an invoice's subscription belongs to the same account — tenant scoping would need that relation first.

## Exercises

1. **Goal:** see why 403s here *are* JSON. **Check:** in `src/app/api/billing/accounts/route.ts`, find the line that can throw `AuthorizationError` and the `catch` that handles it. Which helper converts it, and at which line is the status chosen? (Answer: line 19 inside the `try` at 18; `fail()` sets `error.statusCode` at `route-helpers.ts:51`.)
2. **Goal:** reproduce P1 mentally. **Check:** list every code path that deletes a `Session` row. (Answer: none; only the cascade at `prisma/schema.prisma:104` when a `User` is deleted, and there is no user-delete path either.)
3. **Goal:** fix P2 minimally. **Check:** write the one condition that, inserted after `onboardingService.ts:79`, makes scratch checks K6 and K7 fail (i.e. the bad behaviour stops) while K4 and K8 still pass.
4. **Goal:** reason about the job runner's two auth modes. **Check:** what does a `PLATFORM_ADMIN` browser session with an *expired* cookie get from `POST /api/internal/jobs/run-pending` without the secret header? (Answer: `withAuth` fails, the `.catch` turns it into `actor = null`, and the secret check throws `AuthorizationError` → 403 with "Internal job runner secret is invalid." — not a 401.)
