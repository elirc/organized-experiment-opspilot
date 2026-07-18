/**
 * This file owns audit-log writes for sensitive mutations. It is called by
 * the service layer in `src/services/*` and persists records through
 * `src/lib/db.ts`.
 *
 * A junior engineer often logs only successes and misses the sensitive action
 * metadata needed to reconstruct who changed a financial or HR record.
 */

import { prisma } from "@/lib/db";

interface AuditEntry {
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}

export const auditLogRepository = {
  create(entry: AuditEntry) {
    return prisma.auditLog.create({
      data: {
        actorUserId: entry.actorUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        summary: entry.summary,
      },
    });
  },
};

// ⚠️ SENIOR NOTE: audit writes stay append-only here; editing or deleting audit
// history from the same repository would undercut its forensic value.
