/**
 * This file owns background-job persistence. It is called by
 * `src/services/onboardingService.ts`, `src/services/billingService.ts`, and
 * `src/services/jobService.ts`.
 *
 * A junior engineer often models jobs as fire-and-forget function calls and
 * loses retryability, visibility, and auditability.
 */

import { prisma } from "@/lib/db";
import type { JobType } from "@/types/domain";

export const jobRepository = {
  enqueue(type: JobType, payload: Record<string, unknown>) {
    return prisma.backgroundJob.create({
      data: {
        type,
        status: "PENDING",
        payloadJson: JSON.stringify(payload),
        availableAt: new Date(),
      },
    });
  },

  listPending(limit: number) {
    return prisma.backgroundJob.findMany({
      where: {
        status: "PENDING",
        availableAt: { lte: new Date() },
      },
      orderBy: { createdAt: "asc" },
      // ⚠️ SENIOR NOTE: FIFO ordering is deliberate so retries and aging are
      // operator-visible instead of newer jobs leapfrogging older stuck work.
      take: limit,
    });
  },

  markRunning(jobId: string) {
    return prisma.backgroundJob.update({
      where: { id: jobId },
      data: {
        status: "RUNNING",
        attempts: {
          increment: 1,
        },
      },
    });
  },

  markSucceeded(jobId: string) {
    return prisma.backgroundJob.update({
      where: { id: jobId },
      data: {
        status: "SUCCEEDED",
        finishedAt: new Date(),
      },
    });
  },

  markFailed(jobId: string, errorMessage: string) {
    return prisma.backgroundJob.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        lastError: errorMessage,
      },
    });
  },

  listRecent() {
    return prisma.backgroundJob.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
    });
  },
};
