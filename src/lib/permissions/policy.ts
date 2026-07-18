/**
 * This file centralizes role-to-permission policy. It is called by
 * `src/lib/middleware/withPermission.ts`, domain services in `src/services/*`,
 * and tests in `tests/auth-permission.test.ts`.
 *
 * A junior engineer often hardcodes role checks directly in route files, which
 * makes the authorization story impossible to review systematically.
 */

import { AuthorizationError } from "@/lib/errors";
import type { AppRole, AuthenticatedActor } from "@/types/auth";

export const permissions = {
  authLogin: [
    "PLATFORM_ADMIN",
    "BILLING_MANAGER",
    "BILLING_ANALYST",
    "HR_MANAGER",
    "IT_SUPPORT",
    "EMPLOYEE",
  ],
  billingRead: ["PLATFORM_ADMIN", "BILLING_MANAGER", "BILLING_ANALYST"],
  billingWrite: ["PLATFORM_ADMIN", "BILLING_MANAGER"],
  onboardingRead: ["PLATFORM_ADMIN", "HR_MANAGER", "IT_SUPPORT", "EMPLOYEE"],
  onboardingWrite: ["PLATFORM_ADMIN", "HR_MANAGER"],
  onboardingTaskComplete: ["PLATFORM_ADMIN", "HR_MANAGER", "EMPLOYEE", "IT_SUPPORT"],
  jobsRun: ["PLATFORM_ADMIN"],
  jobsRead: ["PLATFORM_ADMIN", "HR_MANAGER", "BILLING_MANAGER"],
} as const satisfies Record<string, readonly AppRole[]>;

export type AppPermission = keyof typeof permissions;

export function hasPermission(role: AppRole, permission: AppPermission) {
  return permissions[permission].includes(role);
}

export function assertPermission(actor: AuthenticatedActor, permission: AppPermission) {
  if (!hasPermission(actor.role, permission)) {
    // ⚠️ SENIOR NOTE: permission checks are capability-based instead of
    // route-based so the same business action can be reused safely from new
    // entry points without inventing new ad-hoc role logic each time.
    throw new AuthorizationError(
      `${actor.role} cannot perform ${permission}. Check src/lib/permissions/policy.ts.`,
    );
  }
}
