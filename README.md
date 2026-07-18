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
