/**
 * This file handles onboarding task status transitions. It is called by
 * onboarding clients and depends on `src/lib/validation/onboardingSchemas.ts`
 * plus `src/services/onboardingService.ts`.
 *
 * A junior engineer often names these routes as generic update endpoints and
 * loses the fact that this path represents a workflow transition.
 */

import { NextRequest } from "next/server";
import { completeTaskSchema } from "@/lib/validation/onboardingSchemas";
import { fail, ok, parseJson } from "@/lib/http/route-helpers";
import { withPermission } from "@/lib/middleware/withPermission";
import { onboardingService } from "@/services/onboardingService";

interface RouteContext {
  params: Promise<{
    taskId: string;
  }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const actor = await withPermission(request, "onboardingTaskComplete");
    const { taskId } = await context.params;
    const input = completeTaskSchema.parse(await parseJson(request));
    const result = await onboardingService.completeTask(actor, taskId, input.nextStatus);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
