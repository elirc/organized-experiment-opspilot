/**
 * This file handles internal background-job execution. It is called by the
 * jobs UI and cron-like callers, and it depends on
 * `src/lib/validation/jobSchemas.ts` plus `src/services/jobService.ts`.
 *
 * A junior engineer often gives async runners wide-open access because they
 * feel "internal", which is how sensitive admin controls leak.
 */

import { NextRequest } from "next/server";
import { fail, ok, parseJson } from "@/lib/http/route-helpers";
import { withAuth } from "@/lib/middleware/withAuth";
import { jobService } from "@/services/jobService";
import { runPendingJobsSchema } from "@/lib/validation/jobSchemas";

export async function POST(request: NextRequest) {
  try {
    const actor =
      request.cookies.getAll().length > 0 ? await withAuth(request).catch(() => null) : null;
    const input = runPendingJobsSchema.parse(await parseJson(request));
    const secret = request.headers.get("x-internal-job-secret");
    const result = await jobService.runPending(actor, input.limit, secret);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
