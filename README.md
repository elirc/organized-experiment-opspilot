# OpsPilot

OpsPilot is a production-style learning project that combines subscription billing administration with employee onboarding operations.

The codebase is intentionally organized around explicit backend seams:

- Route handlers in `src/app/api/**/route.ts`
- Auth and permission middleware in `src/lib/middleware/*`
- Zod request schemas in `src/lib/validation/*`
- Business logic in `src/services/*`
- Database access in `src/repositories/*`
- Prisma schema in `prisma/schema.prisma`
- Architecture and guided reading docs in `docs/**`

This repo is optimized for code reading and system design practice. The package manifest includes the runtime libraries the project expects, but they are not installed yet so the code stays lightweight for learning-first use.

To make it runnable later:

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm test
npm run dev
```

Notes for that first run (from reading the code, not from a run — nothing was installed during the 2026-10 doc review):

- There is no `prisma/migrations/` directory; `prisma migrate dev` creates the first migration from `prisma/schema.prisma`. You need a PostgreSQL `DATABASE_URL`.
- Seed with `npm run db:seed` (`tsx prisma/seed.ts`). The seed creates `admin@opspilot.dev` (PLATFORM_ADMIN), `billing@opspilot.dev` (BILLING_MANAGER) and `newhire@opspilot.dev` (EMPLOYEE), all with the password from `DEMO_PASSWORD` or `ChangeMe123!` by default. It is **not** re-runnable: the second run inserts a duplicate account and then fails on the unique `EmployeeProfile.userId`.
- Set `JOB_RUN_SECRET` if you want to call `POST /api/internal/jobs/run-pending` without a session (header `x-internal-job-secret`).
- The pages render demo data from `src/lib/demo/mockData.ts` whenever an API call fails, including when you are not logged in. Log in first (the `/login` form posts to `POST /api/auth/session`, which answers with JSON rather than redirecting), then navigate.

## What to read

- `docs/architecture/README.md` — structure, plus a one-page table of which protections the code implements and which it does not.
- `docs/learning/guided-reading-path.md` — a 12-step reading order and a Goal/Check exercise ladder.
- `docs/learning/testing-rationale.md` — what the four tests guard, why they cannot run in a fresh clone, and the dependency-free scratch checks used to verify the docs.

Known gaps worth knowing before you study the code (each is documented with file and line evidence in `docs/architecture/`): logout does not revoke sessions; onboarding task `ownerRole` is not enforced; a profile can get stuck in `ORIENTATION`; the job runner does not claim jobs atomically and never retries; new hires share one hard-coded temporary password; no multi-write operation runs in a transaction.
