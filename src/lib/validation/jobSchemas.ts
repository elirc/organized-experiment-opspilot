/**
 * This file validates the internal job runner request. It is called by
 * `src/app/api/internal/jobs/run-pending/route.ts` before the request reaches
 * `src/services/jobService.ts`.
 *
 * A junior engineer often leaves internal routes unvalidated because "only our
 * cron hits it", which turns secret-protected endpoints into brittle traps.
 */

import { z } from "zod";

export const runPendingJobsSchema = z.object({
  // ⚠️ SENIOR NOTE: the upper bound protects the job runner from turning one
  // admin click into an unbounded synchronous batch inside a single request.
  limit: z.number().int().min(1).max(50).default(10),
});
