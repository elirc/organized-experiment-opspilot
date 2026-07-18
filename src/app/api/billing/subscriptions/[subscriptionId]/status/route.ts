/**
 * This file handles subscription status transitions. It is called by billing
 * admin clients and depends on `src/lib/middleware/withPermission.ts`,
 * `src/lib/validation/billingSchemas.ts`, and `src/services/billingService.ts`.
 *
 * A junior engineer often updates status directly in the repository layer and
 * skips the transition guard that belongs in the service layer.
 */

import { NextRequest } from "next/server";
import { changeSubscriptionStatusSchema } from "@/lib/validation/billingSchemas";
import { fail, ok, parseJson } from "@/lib/http/route-helpers";
import { withPermission } from "@/lib/middleware/withPermission";
import { billingService } from "@/services/billingService";

interface RouteContext {
  params: Promise<{
    subscriptionId: string;
  }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const actor = await withPermission(request, "billingWrite");
    const { subscriptionId } = await context.params;
    const input = changeSubscriptionStatusSchema.parse(await parseJson(request));
    const subscription = await billingService.changeSubscriptionStatus(actor, subscriptionId, input);
    return ok(subscription);
  } catch (error) {
    return fail(error);
  }
}
