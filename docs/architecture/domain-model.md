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

Entities, schema source, and owning service:

- `User` lives in `prisma/schema.prisma`; auth logic is primarily owned by `src/services/authService.ts`.
- `Session` lives in `prisma/schema.prisma`; session issuance and lookup are owned by `src/services/authService.ts` and `src/lib/auth/session.ts`.
- `Account` lives in `prisma/schema.prisma`; account-facing billing reads are owned by `src/services/billingService.ts`.
- `BillingPlan` lives in `prisma/schema.prisma`; it is referenced by `src/services/billingService.ts` through `src/repositories/billingRepository.ts`.
- `Subscription` lives in `prisma/schema.prisma`; lifecycle rules are owned by `src/services/billingService.ts` and `src/lib/state/subscriptionTransitions.ts`.
- `UsageRecord` lives in `prisma/schema.prisma`; follow-on reporting work is triggered by `src/services/billingService.ts` through `src/repositories/jobRepository.ts`.
- `Invoice` lives in `prisma/schema.prisma`; creation rules are owned by `src/services/billingService.ts`.
- `Discount` lives in `prisma/schema.prisma`; it is modeled for future billing adjustments and would extend `src/services/billingService.ts`.
- `EmployeeProfile` lives in `prisma/schema.prisma`; onboarding lifecycle logic is owned by `src/services/onboardingService.ts`.
- `OnboardingTask` lives in `prisma/schema.prisma`; task transition rules are owned by `src/services/onboardingService.ts` and `src/lib/state/onboardingTransitions.ts`.
- `EquipmentRequest` lives in `prisma/schema.prisma`; equipment-triggered async work is owned by `src/services/onboardingService.ts`.
- `BackgroundJob` lives in `prisma/schema.prisma`; processing is owned by `src/services/jobService.ts`.
- `AuditLog` lives in `prisma/schema.prisma`; writes are owned by `src/repositories/auditLogRepository.ts` and invoked from service files.
