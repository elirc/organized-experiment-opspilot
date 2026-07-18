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
