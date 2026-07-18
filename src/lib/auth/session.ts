/**
 * This file resolves the authenticated actor from the session cookie. It is
 * called by `src/lib/middleware/withAuth.ts`, which is then used by the API
 * route handlers in `src/app/api/**/route.ts`.
 *
 * A junior engineer often trusts a userId cookie directly instead of looking
 * up a server-issued session token in durable storage.
 */

import type { NextRequest } from "next/server";
import { AuthenticationError } from "@/lib/errors";
import { SESSION_COOKIE_NAME } from "@/lib/auth/cookies";
import { authRepository } from "@/repositories/authRepository";

export async function resolveActorFromRequest(request: NextRequest) {
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (!sessionToken) {
    throw new AuthenticationError("Missing session cookie.");
  }

  const actor = await authRepository.findActorBySessionToken(sessionToken);

  if (!actor) {
    throw new AuthenticationError("Session is missing or expired.");
  }

  // ⚠️ SENIOR NOTE: the auth boundary deliberately resolves the actor from the
  // database on every request so role changes take effect immediately. Caching
  // role claims in long-lived JWTs would be a subtle authorization bug here.
  return actor;
}
