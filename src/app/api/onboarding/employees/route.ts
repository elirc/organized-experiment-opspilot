/**
 * This file handles onboarding employee reads and writes. It is called by
 * `src/hooks/useEmployeeProfiles.ts` for GET requests and future admin clients
 * for POST requests.
 *
 * A junior engineer often forgets that the employee-facing GET path may need
 * stricter data scoping than the HR-facing GET path.
 */

import { NextRequest } from "next/server";
import { createEmployeeProfileSchema } from "@/lib/validation/onboardingSchemas";
import { fail, ok, parseJson } from "@/lib/http/route-helpers";
import { withPermission } from "@/lib/middleware/withPermission";
import { onboardingService } from "@/services/onboardingService";

export async function GET(request: NextRequest) {
  try {
    const actor = await withPermission(request, "onboardingRead");
    const employees = await onboardingService.listEmployeeProfiles(actor);
    return ok(employees);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await withPermission(request, "onboardingWrite");
    const input = createEmployeeProfileSchema.parse(await parseJson(request));
    const employeeProfile = await onboardingService.createEmployeeProfile(actor, input);
    return ok(employeeProfile, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
