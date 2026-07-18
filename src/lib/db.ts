/**
 * This file owns Prisma client creation and global reuse. It is called by the
 * repository modules in `src/repositories/*` and depends on the generated
 * client from `prisma/schema.prisma`.
 *
 * A junior engineer often creates a new PrismaClient inside each repository
 * function, which exhausts connections quickly in development and serverless.
 */

import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

// We memoize the client in development because Next.js reloads modules often.
const prisma = global.__prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.__prisma = prisma;
}

// ⚠️ SENIOR NOTE: this singleton protects dev ergonomics, but it does not solve
// connection pooling in real serverless deployments. That still needs a pooled
// PostgreSQL strategy at the infrastructure layer.
export { prisma };
