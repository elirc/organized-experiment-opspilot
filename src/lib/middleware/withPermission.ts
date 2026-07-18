/**
 * This file provides a reusable permission guard after authentication. It is
 * called by route handlers and by selected service functions that want a
 * second line of defense around sensitive actions.
 *
 * A junior engineer often performs role checks only in the UI, which is not an
 * authorization layer at all because API callers can bypass the frontend.
 */

import type { NextRequest } from "next/server";
import { assertPermission, type AppPermission } from "@/lib/permissions/policy";
import { withAuth } from "@/lib/middleware/withAuth";

export async function withPermission(request: NextRequest, permission: AppPermission) {
  const actor = await withAuth(request);
  // ⚠️ SENIOR NOTE: permission checks happen after actor resolution so policies
  // can evolve around capabilities instead of raw request metadata.
  assertPermission(actor, permission);
  return actor;
}
