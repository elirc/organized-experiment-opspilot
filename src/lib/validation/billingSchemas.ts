/**
 * This file defines billing API input contracts. It is called by
 * `src/app/api/billing/**/route.ts` before requests reach
 * `src/services/billingService.ts`.
 *
 * A junior engineer often trusts UI dropdowns for billing status values and
 * forgets that API callers can bypass the frontend entirely.
 */

import { z } from "zod";
import { accountStates, invoiceStatuses, subscriptionStatuses } from "@/types/domain";

export const listAccountsQuerySchema = z.object({
  state: z.enum(accountStates).optional(),
  search: z.string().trim().min(1).optional(),
});

export const changeSubscriptionStatusSchema = z
  .object({
    nextStatus: z.enum(subscriptionStatuses),
    cancelAtPeriodEnd: z.boolean().optional(),
    reason: z.string().trim().min(10).max(240).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.nextStatus === "CANCELED" && !value.reason) {
      // We require a reason here because cancel actions tend to become support
      // and finance audit artifacts later, not just UI events.
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A cancellation reason is required when canceling a subscription.",
        path: ["reason"],
      });
    }
  });

export const createInvoiceSchema = z.object({
  accountId: z.string().cuid(),
  subscriptionId: z.string().cuid().optional(),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
  subtotalCents: z.number().int().positive(),
  discountCents: z.number().int().min(0),
  dueDate: z.coerce.date(),
  // ⚠️ SENIOR NOTE: invoice status is still validated at the boundary even
  // though the UI currently defaults to OPEN, because operators and scripts can
  // both call this endpoint directly.
  status: z.enum(invoiceStatuses).default("OPEN"),
});

export type ChangeSubscriptionStatusInput = z.infer<typeof changeSubscriptionStatusSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
