/**
 * This file provides a named, reusable authentication guard for API routes.
 * It is called by route handlers in `src/app/api/**/route.ts` and delegates
 * session lookup to `src/lib/auth/session.ts`.
 *
 * A junior engineer often mixes auth with request parsing, which makes it much
 * harder to test rejection paths independently.
 */

import type { NextRequest } from "next/server";
import { resolveActorFromRequest } from "@/lib/auth/session";

export async function withAuth(request: NextRequest) {
  // ⚠️ SENIOR NOTE: keeping auth as a named helper makes rejection paths easy
  // to test and prevents route files from inventing their own session logic.
  return resolveActorFromRequest(request);
}
