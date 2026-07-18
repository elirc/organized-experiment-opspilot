/**
 * This file owns billing-oriented Prisma queries for accounts, subscriptions,
 * and invoices. It is called by `src/services/billingService.ts` and relies on
 * `src/lib/db.ts`.
 *
 * A junior engineer often writes billing queries directly in route handlers,
 * which couples HTTP concerns to money-related persistence logic.
 */

import { prisma } from "@/lib/db";
import type { CreateInvoiceInput } from "@/lib/validation/billingSchemas";
import type { SubscriptionStatus } from "@/types/domain";

export const billingRepository = {
  listAccounts(filters: { state?: string; search?: string }) {
    return prisma.account.findMany({
      where: {
        state: filters.state as never,
        name: filters.search
          ? {
              contains: filters.search,
              mode: "insensitive",
            }
          : undefined,
      },
      include: {
        activePlan: true,
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        invoices: {
          orderBy: { dueDate: "desc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });
  },

  findSubscriptionById(subscriptionId: string) {
    return prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: {
        account: true,
        plan: true,
      },
    });
  },

  updateSubscriptionStatus(params: {
    subscriptionId: string;
    nextStatus: SubscriptionStatus;
    cancelAtPeriodEnd?: boolean;
  }) {
    return prisma.subscription.update({
      where: { id: params.subscriptionId },
      data: {
        status: params.nextStatus,
        cancelAtPeriodEnd: params.cancelAtPeriodEnd ?? false,
        // ⚠️ SENIOR NOTE: canceledAt is derived from the target state so later
        // analytics do not depend on callers remembering to provide both fields.
        canceledAt: params.nextStatus === "CANCELED" ? new Date() : null,
      },
      include: {
        account: true,
        plan: true,
      },
    });
  },

  createInvoice(input: CreateInvoiceInput) {
    return prisma.invoice.create({
      data: {
        accountId: input.accountId,
        subscriptionId: input.subscriptionId,
        status: input.status,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        subtotalCents: input.subtotalCents,
        discountCents: input.discountCents,
        totalCents: input.subtotalCents - input.discountCents,
        dueDate: input.dueDate,
        issuedAt: input.status === "OPEN" ? new Date() : null,
      },
      include: {
        account: true,
      },
    });
  },

  listInvoices() {
    return prisma.invoice.findMany({
      include: {
        account: true,
      },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }],
    });
  },
};
