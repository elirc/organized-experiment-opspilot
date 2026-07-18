/**
 * This file composes dashboard-level read models from multiple repositories.
 * It is called by `src/app/page.tsx` and keeps overview queries out of UI code.
 *
 * A junior engineer often lets dashboards fetch directly from raw repositories,
 * which causes duplication once multiple pages need the same summary shape.
 */

import { prisma } from "@/lib/db";

export const reportingService = {
  async getOverview() {
    const [accountCount, openInvoiceCount, employeeCount, pendingJobs] = await Promise.all([
      prisma.account.count(),
      prisma.invoice.count({ where: { status: "OPEN" } }),
      prisma.employeeProfile.count(),
      prisma.backgroundJob.count({ where: { status: "PENDING" } }),
    ]);

    // ⚠️ SENIOR NOTE: dashboard reads are aggregated in one service so the UI
    // does not accidentally fan out into many duplicated repository calls.
    return {
      accountCount,
      openInvoiceCount,
      employeeCount,
      pendingJobs,
    };
  },
};
