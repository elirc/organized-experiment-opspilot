/**
 * This file owns subscription lifecycle transition rules. It is called by
 * `src/services/billingService.ts` and tested by
 * `tests/subscription-transition.test.ts`.
 *
 * A junior engineer often treats any enum value change as valid and forgets
 * that lifecycle states are domain rules, not just database strings.
 */

import { ConflictError } from "@/lib/errors";
import type { SubscriptionStatus } from "@/types/domain";

const allowedTransitions: Record<SubscriptionStatus, SubscriptionStatus[]> = {
  DRAFT: ["TRIALING", "ACTIVE", "CANCELED"],
  TRIALING: ["ACTIVE", "CANCELED"],
  ACTIVE: ["PAST_DUE", "CANCELED"],
  PAST_DUE: ["ACTIVE", "CANCELED"],
  CANCELED: [],
};

export function assertSubscriptionTransition(
  currentStatus: SubscriptionStatus,
  nextStatus: SubscriptionStatus,
) {
  if (!allowedTransitions[currentStatus].includes(nextStatus)) {
    // ⚠️ SENIOR NOTE: this guard exists before the repository write so canceled
    // subscriptions do not become accidentally "recoverable" through direct status edits.
    throw new ConflictError(
      `Subscription cannot move from ${currentStatus} to ${nextStatus}.`,
    );
  }
}
