/**
 * This file handles recent background-job reads for operators. It is called by
 * `src/hooks/useJobs.ts` and depends on `src/lib/middleware/withPermission.ts`
 * plus `src/services/jobService.ts`.
 *
 * A junior engineer often assumes internal observability endpoints need no RBAC
 * because they are "internal", even though they still expose sensitive state.
 */

import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/http/route-helpers";
import { withPermission } from "@/lib/middleware/withPermission";
import { jobService } from "@/services/jobService";

export async function GET(request: NextRequest) {
  try {
    const actor = await withPermission(request, "jobsRead");
    const jobs = await jobService.listRecentJobs(actor);
    return ok(jobs);
  } catch (error) {
    return fail(error);
  }
}
