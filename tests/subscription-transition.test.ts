import { describe, expect, it } from "vitest";
import { assertSubscriptionTransition } from "@/lib/state/subscriptionTransitions";

describe("subscription transitions", () => {
  it("rejects reactivating a canceled subscription", () => {
    // This test matters because subscription state machines are easy places for
    // support-side "quick fixes" to silently corrupt billing history.
    expect(() => assertSubscriptionTransition("CANCELED", "ACTIVE")).toThrowError(
      /cannot move from canceled to active/i,
    );
  });
});
