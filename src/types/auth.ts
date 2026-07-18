/**
 * This file defines the actor/session types shared across route handlers,
 * middleware, repositories, and services. It is imported by
 * `src/lib/auth/session.ts`, `src/lib/permissions/policy.ts`, and the domain
 * services in `src/services/*`.
 *
 * A junior engineer often redefines "current user" types in multiple places,
 * which makes permission checks drift silently over time.
 */

export const appRoles = [
  "PLATFORM_ADMIN",
  "BILLING_MANAGER",
  "BILLING_ANALYST",
  "HR_MANAGER",
  "IT_SUPPORT",
  "EMPLOYEE",
] as const;

export type AppRole = (typeof appRoles)[number];

export interface AuthenticatedActor {
  userId: string;
  email: string;
  fullName: string;
  role: AppRole;
  sessionId: string;
}
