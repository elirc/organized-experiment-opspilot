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

Why permission checks appear in both middleware and services:

- The first check happens at the route boundary in `src/lib/middleware/withPermission.ts` so unauthorized requests are rejected before business logic runs.
- Sensitive services such as `src/services/billingService.ts` and `src/services/onboardingService.ts` call `assertPermission()` again near the top of their methods so the service layer stays safe if another caller is added later.

Ownership and data isolation:

- This project does not implement multi-tenancy in v1. The app is modeled as one company operating one internal tool.
- Ownership scoping still exists for employee self-service reads. The scoping logic lives in `src/repositories/onboardingRepository.ts` inside `buildEmployeeProfileAccessWhere()`.
- `listEmployeeProfilesForActor()` in `src/repositories/onboardingRepository.ts` uses that helper before issuing the Prisma query, which prevents an `EMPLOYEE` actor from listing another employee's onboarding profile.
- Task mutation ownership is enforced in `src/services/onboardingService.ts` inside `completeTask()`, where the service compares `task.employeeProfile.userId` to `actor.userId` before allowing self-service updates.

What would change to add multi-tenancy later:

1. Add `tenantId` to tenant-owned models in `prisma/schema.prisma`, especially `Account`, `Subscription`, `Invoice`, `UsageRecord`, `Discount`, `EmployeeProfile`, `OnboardingTask`, `EquipmentRequest`, `BackgroundJob`, and `AuditLog`.
2. Resolve `tenantId` in `src/lib/auth/session.ts` and include it on `AuthenticatedActor` in `src/types/auth.ts`.
3. Require tenant-aware query helpers in repository files, especially `src/repositories/billingRepository.ts` and `src/repositories/onboardingRepository.ts`.
4. Separate platform roles from tenant roles in `src/lib/permissions/policy.ts` so a platform admin and a tenant admin do not share the same authority model.
