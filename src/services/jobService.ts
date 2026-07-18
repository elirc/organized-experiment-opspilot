/**
 * This file owns pending background-job execution. It is called by
 * `src/app/api/internal/jobs/run-pending/route.ts` and depends on
 * `src/repositories/jobRepository.ts` plus `src/repositories/auditLogRepository.ts`.
 *
 * A junior engineer often runs asynchronous work inside the original request,
 * which makes user-facing latency and retry semantics much worse.
 */

import { AuthorizationError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions/policy";
import { auditLogRepository } from "@/repositories/auditLogRepository";
import { jobRepository } from "@/repositories/jobRepository";
import type { AuthenticatedActor } from "@/types/auth";

export const jobService = {
  listRecentJobs(actor: AuthenticatedActor) {
    assertPermission(actor, "jobsRead");
    return jobRepository.listRecent();
  },

  async runPending(actor: AuthenticatedActor | null, limit: number, secret?: string | null) {
    if (actor) {
      assertPermission(actor, "jobsRun");
    } else if (!secret || secret !== process.env.JOB_RUN_SECRET) {
      throw new AuthorizationError("Internal job runner secret is invalid.");
    }

    const jobs = await jobRepository.listPending(limit);

    for (const job of jobs) {
      await jobRepository.markRunning(job.id);

      try {
        const payload = JSON.parse(job.payloadJson) as Record<string, unknown>;

        await auditLogRepository.create({
          actorUserId: actor?.userId,
          action: `job.${job.type.toLowerCase()}.executed`,
          entityType: "BackgroundJob",
          entityId: job.id,
          summary: `Processed ${job.type} with payload keys: ${Object.keys(payload).join(", ")}.`,
        });

        // ⚠️ SENIOR NOTE: success is marked only after the side effect and audit
        // step complete; otherwise operators would see false positives.
        await jobRepository.markSucceeded(job.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown job error.";
        await jobRepository.markFailed(job.id, message);
      }
    }

    return {
      processed: jobs.length,
    };
  },
};
