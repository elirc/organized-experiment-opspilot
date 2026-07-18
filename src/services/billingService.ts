/**
 * This file owns billing business rules for account listing, invoice creation,
 * and subscription state changes. It is called by `src/app/api/billing/**`
 * route handlers and depends on `src/repositories/billingRepository.ts`,
 * `src/lib/state/subscriptionTransitions.ts`, and `src/repositories/jobRepository.ts`.
 *
 * A junior engineer often performs state validation only in the database layer,
 * which makes domain intent hard to read and easy to bypass.
 */

import { NotFoundError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions/policy";
import { assertSubscriptionTransition } from "@/lib/state/subscriptionTransitions";
import type {
  ChangeSubscriptionStatusInput,
  CreateInvoiceInput,
} from "@/lib/validation/billingSchemas";
import { auditLogRepository } from "@/repositories/auditLogRepository";
import { billingRepository } from "@/repositories/billingRepository";
import { jobRepository } from "@/repositories/jobRepository";
import type { AuthenticatedActor } from "@/types/auth";

export const billingService = {
  listAccounts(actor: AuthenticatedActor, filters: { state?: string; search?: string }) {
    assertPermission(actor, "billingRead");
    return billingRepository.listAccounts(filters);
  },

  listInvoices(actor: AuthenticatedActor) {
    assertPermission(actor, "billingRead");
    return billingRepository.listInvoices();
  },

  async changeSubscriptionStatus(
    actor: AuthenticatedActor,
    subscriptionId: string,
    input: ChangeSubscriptionStatusInput,
  ) {
    assertPermission(actor, "billingWrite");

    const subscription = await billingRepository.findSubscriptionById(subscriptionId);

    if (!subscription) {
      throw new NotFoundError("Subscription was not found.");
    }

    assertSubscriptionTransition(subscription.status, input.nextStatus);

    const updatedSubscription = await billingRepository.updateSubscriptionStatus({
      subscriptionId,
      nextStatus: input.nextStatus,
      cancelAtPeriodEnd: input.cancelAtPeriodEnd,
    });

    await auditLogRepository.create({
      actorUserId: actor.userId,
      action: "subscription.status_changed",
      entityType: "Subscription",
      entityId: updatedSubscription.id,
      summary: `Moved subscription from ${subscription.status} to ${input.nextStatus}.`,
    });

    if (input.nextStatus === "ACTIVE") {
      await jobRepository.enqueue("GENERATE_USAGE_REPORT", {
        accountId: updatedSubscription.accountId,
        subscriptionId: updatedSubscription.id,
      });
    }

    // ⚠️ SENIOR NOTE: the job enqueue happens after the write succeeds because
    // downstream reporting is derivative. If this job were financially
    // mandatory, the mutation and enqueue would need a shared transaction/outbox.
    return updatedSubscription;
  },

  async createInvoice(actor: AuthenticatedActor, input: CreateInvoiceInput) {
    assertPermission(actor, "billingWrite");

    const invoice = await billingRepository.createInvoice(input);

    await auditLogRepository.create({
      actorUserId: actor.userId,
      action: "invoice.created",
      entityType: "Invoice",
      entityId: invoice.id,
      summary: `Created invoice ${invoice.id} for ${invoice.account.name}.`,
    });

    return invoice;
  },
};
