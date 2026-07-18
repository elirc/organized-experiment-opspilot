import { describe, expect, it } from "vitest";
import { billingService } from "@/services/billingService";
import type { AuthenticatedActor } from "@/types/auth";

describe("billing permission enforcement", () => {
  it("rejects an employee who tries to read billing accounts", () => {
    // This test matters because role drift around finance endpoints can expose
    // customer billing data to internal users who should never see it.
    const actor: AuthenticatedActor = {
      userId: "user_employee",
      email: "employee@opspilot.dev",
      fullName: "Evan Employee",
      role: "EMPLOYEE",
      sessionId: "sess_employee",
    };

    expect(() => billingService.listAccounts(actor, {})).toThrowError(
      /cannot perform billingRead/i,
    );
  });
});
